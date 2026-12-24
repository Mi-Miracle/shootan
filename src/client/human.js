import * as THREE from 'three';
import { capsule, ellipsoid, mesh, rbox, smax, smin } from './sdf.js';
import { P, ball, box, cap, cyl, detailed, lathe, merge, MATS, torus } from './parts.js';
import { clamp, hash2, lerp, noise2 } from '../sim/rng.js';

/* Людина зростом ~1,78 м, дивиться в -z, стоїть у розслабленій позі: руки трохи відведені. */
const HIP = 0.93, SH = [0.175, 1.44, 0.01], EL = [0.285, 1.17, 0.03], WR = [0.36, 0.92, 0.0], KN = [0.1, 0.5, -0.01], AN = [0.105, 0.085, 0.025];
const B = { // кістки: [ім'я, батько, положення]
  hips: [null, [0, HIP, 0]], spine: ['hips', [0, 1.08, 0]], chest: ['spine', [0, 1.24, 0]], neck: ['chest', [0, 1.49, 0.01]], head: ['neck', [0, 1.57, 0]],
  armL: ['chest', [-SH[0], SH[1], SH[2]]], foreL: ['armL', [-EL[0], EL[1], EL[2]]], handL: ['foreL', [-WR[0], WR[1], WR[2]]],
  armR: ['chest', SH], foreR: ['armR', EL], handR: ['foreR', WR],
  legL: ['hips', [-0.095, 0.9, 0]], shinL: ['legL', [-KN[0], KN[1], KN[2]]], footL: ['shinL', [-AN[0], AN[1], AN[2]]],
  legR: ['hips', [0.095, 0.9, 0]], shinR: ['legR', KN], footR: ['shinR', AN],
};
export const BONES = Object.keys(B);
const m = (v, s) => [v[0] * s, v[1], v[2]];

const legs = (x, y, z, g) => { const ax = Math.abs(x); return smin(capsule(ax, y, z, [0.09, 0.9, 0], KN, 0.088 + g, 0.06 + g), smin(capsule(ax, y, z, KN, [0.1, 0.32, 0.018], 0.056 + g, 0.058 + g), capsule(ax, y, z, [0.1, 0.32, 0.018], AN, 0.056 + g, 0.04 + g * 1.3), 0.03), 0.03); };
const trunk = (x, y, z, g) => {
  let d = smin(ellipsoid(x, y, z, [0, 0.95, 0.005], [0.165 + g, 0.13 + g, 0.115 + g]), ellipsoid(x, y, z, [0, 1.12, 0], [0.142 + g, 0.17 + g, 0.1 + g]), 0.1);
  d = smin(d, ellipsoid(x, y, z, [0, 1.3, 0.005], [0.172 + g, 0.17 + g, 0.115 + g]), 0.1);
  return smin(d, capsule(Math.abs(x), y, z, [0.02, 1.45, 0.012], [0.155, 1.43, 0.012], 0.055 + g, 0.058 + g), 0.07);
};
const arms = (x, y, z, g) => { const ax = Math.abs(x); return smin(capsule(ax, y, z, SH, EL, 0.056 + g, 0.044 + g), capsule(ax, y, z, EL, WR, 0.043 + g, 0.029 + g * 1.25), 0.03); };
const fold = (x, y, z) => Math.sin(y * 62 + x * 21 + Math.sin(z * 34 + x * 9) * 2.2) * 0.0026 + (noise2(x * 21 + z * 17 + 40, y * 24 + 9, 3) - 0.5) * 0.011;

// Тіло: одяг і шкіра однією сіткою; межа між ними це різка зміна радіуса
function bodyShape(kind) {
  const long = kind !== 'tee', loose = kind === 'heavy' ? 0.024 : 0.013;
  return (x, y, z) => {
    const f = fold(x, y, z);
    let top = Math.max(trunk(x, y, z, loose) + f, 0.9 - y), sleeve = arms(x, y, z, loose * 0.95) + f;
    const ax = Math.abs(x), cut = long ? (ax - 0.335) * 0.96 - (y - 0.98) * 0.28 : (ax - 0.235) * 0.7 - (y - 1.28) * 0.7;
    top = smin(top, smax(sleeve, cut, 0.008), 0.05);
    top = smin(top, Math.max(Math.abs(Math.hypot(x, z - 0.012) - 0.066) - 0.012, Math.abs(y - 1.505 + z * 0.25) - 0.022), 0.02); // комір
    const pants = Math.max(smin(legs(x, y, z, 0.016) + f, ellipsoid(x, y, z, [0, 0.95, 0.005], [0.17, 0.12, 0.122]), 0.06), y - 1.02, 0.085 - y);
    const skin = smin(arms(x, y, z, 0), capsule(x, y, z, [0, 1.42, 0.015], [0, 1.6, 0.0], 0.062, 0.055), 0.03);
    return Math.min(top, pants, skin);
  };
}
function weights(x, y) {
  const s = x < 0 ? 'L' : 'R', ax = Math.abs(x), w = {}, blend = (a, b, t) => { t = clamp(t, 0, 1); t = t * t * (3 - 2 * t); w[a] = (w[a] ?? 0) + 1 - t; w[b] = (w[b] ?? 0) + t; };
  const armSide = (ax - 0.15) - (1.36 - y) * 0.28; // праворуч від лінії пахви
  if (y > 0.86 && armSide > -0.02 && ax > 0.15) {
    const k = clamp((armSide + 0.02) / 0.07, 0, 1), along = (1.44 - y) / 0.52;
    if (along < 0.6) { blend(`arm${s}`, `fore${s}`, (along - 0.43) / 0.17); } else blend(`fore${s}`, `hand${s}`, (along - 0.93) / 0.1);
    for (const q in w) w[q] *= k; if (k < 1) w.chest = (w.chest ?? 0) + 1 - k;
  } else if (y > 1.47) blend('chest', 'neck', (y - 1.47) / 0.06);
  else if (y > 1.15) blend('spine', 'chest', (y - 1.15) / 0.12);
  else if (y > 0.96) blend('hips', 'spine', (y - 0.98) / 0.13);
  else if (y > 0.74) { blend(`leg${s}`, 'hips', (y - 0.8 + Math.max(0, 0.05 - ax) * 2) / 0.14); }
  else if (y > 0.3) blend(`shin${s}`, `leg${s}`, (y - 0.43) / 0.14);
  else blend(`foot${s}`, `shin${s}`, (y - 0.06) / 0.05);
  return Object.entries(w).filter((e) => e[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

const headShape = (gore) => (x, y, z) => { // центр у точці кріплення голови (основа черепа)
  const ax = Math.abs(x);
  let d = smin(ellipsoid(x, y, z, [0, 0.118, 0.012], [0.077, 0.094, 0.096]), ellipsoid(x, y, z, [0, 0.055, -0.03], [0.058, 0.074, 0.066]), 0.045);
  d = smin(d, capsule(ax, y, z, [0.03, 0.007, -0.062], [0.052, 0.035, -0.002], 0.017, 0.02), 0.035); // щелепа
  d = smin(d, capsule(ax, y, z, [0.018, 0.1165, -0.0835], [0.05, 0.114, -0.062], 0.010, 0.010), 0.02); // брови
  d = smin(d, capsule(ax, y, z, [0.04, 0.07, -0.066], [0.06, 0.077, -0.035], 0.0125, 0.012), 0.022); // вилиці
  d = smax(d, -ellipsoid(ax, y, z, [0.031, 0.096, -0.0905], [0.0165, 0.0115, 0.0135]), 0.012); // очниці
  d = smin(d, smin(capsule(x, y, z, [0, 0.1, -0.083], [0, 0.066, -0.1], 0.007, 0.0095), capsule(ax, y, z, [0.009, 0.061, -0.088], [0.0095, 0.06, -0.087], 0.007), 0.01), 0.012); // ніс
  const open = gore ? 0.014 : 0.003;
  d = smin(d, capsule(ax, y, z, [0, 0.038, -0.0865], [0.018, 0.0375, -0.0785], 0.0056, 0.004), 0.008); d = smin(d, capsule(ax, y, z, [0, 0.0255 - open, -0.085], [0.017, 0.028 - open, -0.077], 0.0065, 0.004), 0.008);
  d = smax(d, -ellipsoid(x, y, z, [0, 0.033 - open / 2, -0.088], [0.019, open * 0.75 + 0.0008, gore ? 0.024 : 0.007]), 0.004);
  d = smin(d, smax(ellipsoid(ax, y, z, [0.08, 0.083, 0.008], [0.0095, 0.029, 0.018]), -ellipsoid(ax, y, z, [0.09, 0.085, 0.005], [0.008, 0.018, 0.0105]), 0.006), 0.007); // вуха
  if (gore) d += (noise2(x * 70 + 9, y * 70 + z * 40, 5) - 0.5) * 0.0045;
  return d;
};

/** Кисть: зап'ясток у нулі, пальці в -y, долоня до середини тіла. curl 0..1 згинає пальці. */
function handShape(curl, side) {
  const F = [];
  for (let i = 0; i < 4; i++) {
    const zz = -0.03 + i * 0.0195, len = [0.034, 0.038, 0.035, 0.028][i]; let a = [0, -0.088 + Math.abs(i - 1.2) * 0.004, zz], ang = 0.12 + curl * 0.75;
    for (let j = 0; j < 3; j++) { const l = len * [1, 0.72, 0.6][j], b = [a[0] - Math.sin(ang) * l * side, a[1] - Math.cos(ang) * l, a[2] + (i - 1.5) * 0.001]; F.push([a, b, 0.0092 - j * 0.0007 - (i === 3 ? 0.0012 : 0), 0.0086 - j * 0.0007 - (i === 3 ? 0.0012 : 0)]); a = b; ang += 0.18 + curl * 1.05; }
  }
  const t0 = [-0.004 * side, -0.03, -0.03], t1 = [-0.022 * side, -0.056, -0.056 + curl * 0.012], t2 = [-(0.026 + curl * 0.026) * side, -0.084, -0.058 + curl * 0.03];
  return (x, y, z) => {
    let d = smin(rbox(x, y, z, [0, -0.052, 0], [0.0145, 0.044, 0.039], 0.0135), capsule(x, y, z, [0, 0.05, 0], [0, -0.012, 0], 0.029, 0.025), 0.022), f = 9;
    for (const [a, b, r0, r1] of F) f = Math.min(f, capsule(x, y, z, a, b, r0, r1));
    d = smin(d, f, 0.01);
    return smin(d, smin(capsule(x, y, z, t0, t1, 0.0145, 0.0112), capsule(x, y, z, t1, t2, 0.011, 0.009), 0.006), 0.014);
  };
}

const cache = {}, C = (h) => new THREE.Color(h), memo = (k, f) => (cache[k] ??= f());
export const handGeo = (curl, side, tint = null, cell = 0.0042) => memo(`h${curl}${side}${tint}${cell}`, () => {
  const skin = C(tint ?? '#c08a6a'), nail = C('#d9ab92'), dark = C(tint ? '#241f1a' : '#94573f');
  return mesh(handShape(curl, side), [-0.08, -0.215, -0.09], [0.08, 0.06, 0.065], cell, (x, y, z, c) => { c.copy(skin).lerp(dark, clamp(0.12 + (noise2(y * 160, z * 130 + x * 60, 3) - 0.5) * 0.5, 0, 0.6)); if (!tint && y < -0.165 && x * side > 0) c.lerp(nail, 0.4); });
});

const LOOKS = [ // [верх, фасон, штани, волосся, шкіра]
  ['#5d4a3a', 'long', '#33363d', '#2a221b', '#8e9279'], ['#4a5a6e', 'tee', '#403a30', '#3a2d22', '#9c9480'], ['#7a6c4c', 'long', '#3a4149', '#1d1a18', '#84907d'],
  ['#74362e', 'tee', '#2c2f2b', '#5e4c39', '#a29480'], ['#4d5b41', 'heavy', '#474236', '#2d2824', '#8a9287'], ['#8a857a', 'long', '#30373f', '#6d675d', '#979480'],
];
const BLOOD = C('#3d0d09'), GRIME = C('#29231b');

function paintBody(o) {
  const top = C(o.top), pants = C(o.pants), skin = C(o.skin), belt = C('#2a1e15'), shape = bodyShape(o.cut), loose = o.cut === 'heavy' ? 0.024 : 0.013;
  return (x, y, z, c) => {
    const ax = Math.abs(x), n = noise2(x * 13 + 7, y * 13 + z * 9, o.seed), n2 = noise2(x * 48, y * 48 + z * 41, 8);
    const bare = arms(x, y, z, 0) < loose * 0.55 && ax > 0.19 || (y > 1.5 && Math.hypot(x, z - 0.01) < 0.075);
    if (bare) c.copy(skin).multiplyScalar(0.82 + n2 * 0.3); else if (y < 1.0 && ax < 0.235 && trunk(x, y, z, loose) + 0.012 > 0 && y < 0.93) c.copy(pants).multiplyScalar(0.78 + n2 * 0.4);
    else { c.copy(top).multiplyScalar(0.8 + n2 * 0.36); if (ax < 0.006 && z < 0 && o.cut !== 'tee') c.multiplyScalar(0.45); if (y < 0.935) c.copy(belt); }
    if (o.gore) {
      const b = clamp((n - 0.56) * 5 * clamp(1.35 - Math.abs(y - 1.28) * 2, 0, 1) * (z < 0.03 ? 1 : 0.35), 0, 0.92), hand = clamp((ax - 0.29) * 9, 0, 0.85) * (0.4 + n);
      c.lerp(BLOOD, Math.max(b, hand)); c.lerp(GRIME, clamp((0.5 - y) * 0.7 + (n2 - 0.6) * 0.5, 0, 0.5));
    }
    return shape;
  };
}

function skinned(o) {
  const g = mesh(bodyShape(o.cut), [-0.5, 0.05, -0.24], [0.5, 1.68, 0.24], 0.0195, paintBody(o)), n = g.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const w = weights(g.attributes.position.getX(i), g.attributes.position.getY(i)); let s = 0; for (const e of w) s += e[1]; w.forEach(([b, v], k) => { I[i * 4 + k] = BONES.indexOf(b); W[i * 4 + k] = v / s; }); }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  return g;
}

const eyeball = (color, iris) => [-1, 1].flatMap((s) => [P('matte', ball(0.0125), color, [s * 0.031, 0.096, -0.0775]), P('matte', ball(0.0062), iris, [s * 0.031, 0.0955, -0.0877], [0, 0, 0], [1, 1, 0.5]), P('matte', ball(0.003), '#0b0a09', [s * 0.031, 0.0955, -0.0903], [0, 0, 0], [1, 1, 0.5])]);
function headGeo(o) {
  const skin = C(o.skin), hair = C(o.hair), dark = C('#2b1a16'), lip = C('#6d3a34');
  const isHair = (x, y, z) => y > 0.135 + Math.max(0, -z - 0.03) * 0.75 - Math.max(0, z) * 0.95 + (noise2(x * 90, z * 90, 4) - 0.5) * 0.02;
  const base = headShape(o.gore), f = (x, y, z) => { const d = base(x, y, z); return o.hair && isHair(x, y, z) ? d - 0.0085 - noise2(x * 130 + z * 40, y * 40, 6) * 0.007 : d; };
  return mesh(f, [-0.105, -0.055, -0.135], [0.105, 0.24, 0.13], 0.0068, (x, y, z, c, nx, ny, nz) => {
    const n = noise2(x * 60 + 4, y * 60 + z * 30, 7), ax = Math.abs(x);
    if (o.hair && isHair(x, y, z)) { c.copy(hair).multiplyScalar(0.55 + noise2(x * 260, z * 60 + y * 30, 2) * 0.8); return; }
    c.copy(skin).multiplyScalar(0.84 + n * 0.3);
    const eye = Math.hypot(ax - 0.031, (y - 0.096) * 1.35) / 0.024; if (z < -0.03) c.lerp(dark, clamp(1.15 - eye, 0, o.gore ? 0.85 : 0.4));
    if (z < -0.06 && ax < 0.02 && y < 0.043 && y > (o.gore ? 0.004 : 0.02)) c.lerp(lip, 0.75);
    if (o.gore) c.lerp(BLOOD, clamp((n - 0.5) * 3 + (0.045 - y) * 12, 0, 0.9) * (z < -0.01 ? 1 : 0.2)); else if (y < 0.05 && z < 0) c.lerp(hair, 0.18);
  });
}
const boot = (color, sole) => memo(`b${color}`, () => { const a = C(color), b = C(sole); return mesh((x, y, z) => Math.max(smin(capsule(x, y, z, [0, 0.05, 0.02], [0, 0.0, 0.035], 0.05, 0.048), smin(ellipsoid(x, y, z, [0, -0.035, -0.1], [0.048, 0.044, 0.1]), rbox(x, y, z, [0, -0.045, -0.02], [0.044, 0.035, 0.09], 0.03), 0.03), 0.04), -0.083 - y), [-0.075, -0.1, -0.225], [0.075, 0.12, 0.105], 0.012, (x, y, z, c) => { c.copy(y < -0.06 ? b : a).multiplyScalar(0.8 + noise2(x * 90, z * 90 + y * 50, 2) * 0.4); if (y > -0.02 && z < -0.02 && Math.sin(z * 260) > 0.3 && Math.abs(x) < 0.02) c.lerp(b, 0.7); }); });

export const clothMat = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 'diffuseColor.rgb *= .86 + .28 * pN(vObj * vec3(420., 420., 420.));', '.0016 * pN(vObj * 70.) + .0006 * pN(vObj * 330.)');
export const skinMat = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), 'diffuseColor.rgb *= .9 + .2 * pN(vObj * 300.);', '.0005 * pN(vObj * 420.) + .0006 * pN(vObj * 120.)');

/** Скелет із сіткою. look: { top, cut, pants, hair, skin, gore, seed, shoes } */
export class Human {
  constructor(look, key) {
    const L = look; this.root = new THREE.Group(); this.b = {};
    for (const [n, [parent, p]] of Object.entries(B)) { const q = new THREE.Bone(), o = parent ? B[parent][1] : [0, 0, 0]; q.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); q.name = n; this.b[n] = q; if (parent) this.b[parent].add(q); }
    this.root.add(this.b.hips); this.hipY = HIP;
    this.body = new THREE.SkinnedMesh(memo(`body${key}`, () => skinned(L)), clothMat); this.root.add(this.body); this.root.updateMatrixWorld(true);
    this.body.bind(new THREE.Skeleton(BONES.map((n) => this.b[n]))); this.body.frustumCulled = false; this.body.castShadow = this.body.receiveShadow = true;
    const add = (geo, mat, bone) => { const q = new THREE.Mesh(geo, mat); q.castShadow = true; this.b[bone].add(q); return q; };
    this.headMesh = add(memo(`head${key}`, () => headGeo(L)), skinMat, 'head'); this.eyes = add(memo(`eye${L.gore}`, () => merge(eyeball(L.gore ? '#c7b87a' : '#e6e2da', L.gore ? '#7a2016' : '#3c4a3a'))), MATS, 'head');
    if (L.gore) add(memo('teeth', () => merge([-2, -1, 0, 1, 2].flatMap((i) => [P('matte', box(0.0052, 0.007, 0.004), '#b3a67c', [i * 0.0062, 0.0335, -0.0795 + Math.abs(i) * 0.002]), P('matte', box(0.005, 0.006, 0.004), '#a4966c', [i * 0.006, 0.0135, -0.076 + Math.abs(i) * 0.002])]))), MATS, 'head');
    this.hands = ['L', 'R'].map((s) => { const q = add(L.gore ? handGeo(0.45, s === 'L' ? -1 : 1, '#5b4a3a', 0.0066) : handGeo(0.3, s === 'L' ? -1 : 1, null, 0.0066), skinMat, `hand${s}`); q.rotation.z = s === 'L' ? -0.28 : 0.28; return q; });
    this.shoes = ['L', 'R'].map((s) => add(boot(L.shoes ?? '#2b2622', '#15130f'), clothMat, `foot${s}`));
  }
  attach(obj, bone, abs = null) { if (abs) { const o = B[bone][1]; obj.position.set(abs[0] - o[0], abs[1] - o[1], abs[2] - o[2]); } this.b[bone].add(obj); return obj; }
}

export const zombieLook = (i) => { const l = LOOKS[i % LOOKS.length]; return { top: l[0], cut: l[1], pants: l[2], hair: l[3], skin: l[4], gore: true, seed: i + 3 }; };

/* Одяг і спорядження, що сидить на кістках персонажа */
export const WEAR = {
  hoodie: { top: '#5c6470', cut: 'long' }, jacket: { top: '#5a5a3c', cut: 'heavy' }, milcoat: { top: '#4e5a3e', cut: 'heavy' },
  jeans: { pants: '#3b4a61' }, cargopants: { pants: '#565339' }, sneakers: { shoes: '#8a867e' }, boots: { shoes: '#2e2620' },
};
const pouch = (x, y, z, c, w = 0.075, h = 0.1, ry = 0) => [P('matte', box(w, h, 0.045, 0.012), c, [x, y, z], [0, ry, 0]), P('matte', box(w * 1.03, h * 0.36, 0.05, 0.012), c, [x, y + h * 0.34, z], [0, ry, 0]), P('metal', box(0.012, 0.01, 0.006), '#1b1b18', [x, y + h * 0.17, z - 0.026], [0, ry, 0])];
const shell = (key, f, min, max, cell, color) => { const a = C(color); return mesh(f, min, max, cell, (x, y, z, c) => c.copy(a).multiplyScalar(0.8 + noise2(x * 60, y * 60 + z * 50, 4) * 0.4)); };
const RIGID = {
  beanie: ['head', () => shell('beanie', (x, y, z) => Math.max(ellipsoid(x, y, z, [0, 0.128, 0.008], [0.092, 0.107, 0.11]) + Math.sin(Math.atan2(x, z) * 38) * 0.0014, 0.125 - y + z * -0.18), [-0.12, 0.05, -0.14], [0.12, 0.26, 0.14], 0.0075, '#3f4a55')],
  cap: ['head', () => shell('cap', (x, y, z) => Math.min(Math.max(ellipsoid(x, y, z, [0, 0.13, 0.008], [0.09, 0.1, 0.108]), 0.132 - y), Math.max(ellipsoid(x, y, z, [0, 0.137, -0.105], [0.075, 0.03, 0.085]), Math.abs(y - 0.137 - z * 0.12) - 0.005)), [-0.12, 0.08, -0.21], [0.12, 0.25, 0.14], 0.0065, '#46523c')],
  helmet: ['head', () => shell('helmet', (x, y, z) => { const d = ellipsoid(x, y, z, [0, 0.118, 0.012], [0.117, 0.127, 0.138]); return Math.max(Math.abs(d + 0.004) - 0.006, 0.098 - Math.max(0, Math.abs(x) - 0.06) * 0.8 - Math.max(0, z) * 0.45 + Math.max(0, -z - 0.06) * 0.6 - y); }, [-0.15, 0.0, -0.17], [0.15, 0.27, 0.18], 0.0075, '#4b553d')],
  mask: ['head', () => shell('mask', (x, y, z) => Math.max(headShape(false)(x, y, z) - 0.006, -ellipsoid(x, y, z, [0, 0.098, -0.095], [0.056, 0.017, 0.05]), -0.05 - y), [-0.12, -0.06, -0.14], [0.12, 0.24, 0.13], 0.0062, '#22242a')],
  gasmask: ['head', () => merge([P('matte', ball(0.078, 3), '#2f352c', [0, 0.065, -0.03], [0, 0, 0], [1.02, 1.2, 1.08]), ...[-1, 1].flatMap((s) => [P('metal', cyl(0.028, 0.03, 0.018, 20), '#26281f', [s * 0.034, 0.095, -0.103], [Math.PI / 2, 0, -s * 0.35]), P('glass', cyl(0.023, 0.023, 0.02, 20), '#9fb0a4', [s * 0.0345, 0.095, -0.105], [Math.PI / 2, 0, -s * 0.35])]), P('metal', cyl(0.04, 0.043, 0.055, 22), '#3b4136', [0, 0.02, -0.13], [Math.PI / 2 + 0.3, 0, 0]), P('matte', torus(0.088, 0.006, 24), '#1d1f1a', [0, 0.09, 0.0], [Math.PI / 2 - 0.2, 0, 0])])],
  platevest: ['chest', () => merge([P('matte', box(0.29, 0.33, 0.05, 0.02), '#4c523c', [0, 1.27, -0.142], [0.04, 0, 0]), P('matte', box(0.29, 0.35, 0.05, 0.02), '#4c523c', [0, 1.27, 0.14]), ...[-1, 1].flatMap((s) => [P('matte', box(0.055, 0.03, 0.25, 0.01), '#43492f', [s * 0.1, 1.475, 0]), P('matte', box(0.03, 0.16, 0.24, 0.01), '#43492f', [s * 0.175, 1.2, 0])]), ...[-0.09, 0, 0.09].flatMap((x) => pouch(x, 1.18, -0.19, '#454b36'))].map(shiftChest))],
  chestrig: ['chest', () => merge([P('matte', box(0.33, 0.14, 0.03, 0.01), '#5b5338', [0, 1.18, -0.135]), ...[-0.13, -0.045, 0.045, 0.13].flatMap((x) => pouch(x, 1.18, -0.165, '#61593d', 0.078, 0.13, x * -1.2)), ...[-1, 1].flatMap((s) => [P('matte', box(0.035, 0.3, 0.012, 0.004), '#4a432d', [s * 0.1, 1.34, -0.125], [-0.12, 0, s * 0.12]), P('matte', box(0.035, 0.02, 0.26, 0.006), '#4a432d', [s * 0.115, 1.488, 0]), P('matte', box(0.035, 0.34, 0.012, 0.004), '#4a432d', [s * 0.09, 1.32, 0.137], [0, 0, -s * 0.25])])].map(shiftChest))],
  schoolbag: ['chest', () => pack('#7b3b36', 0.27, 0.34, 0.13)], backpack: ['chest', () => pack('#4a6070', 0.31, 0.5, 0.19, true)], milpack: ['chest', () => pack('#505a3d', 0.36, 0.56, 0.22, true)],
};
const shiftChest = (g) => { g.translate(0, -B.chest[1][1], 0); return g; };
function pack(c, w, h, d, roll) {
  const k = '#22231c', y = 1.46 - h / 2, z = 0.135 + d / 2;
  return merge([P('matte', box(w, h, d, 0.045), c, [0, y, z]), P('matte', box(w * 0.8, h * 0.42, 0.07, 0.025), c, [0, y - h * 0.2, z + d / 2 + 0.015]), P('matte', box(w * 0.98, h * 0.2, d * 1.08, 0.04), c, [0, y + h * 0.43, z + 0.008]),
    ...[-1, 1].flatMap((s) => [P('matte', box(0.02, h * 0.62, 0.012), k, [s * w * 0.27, y + 0.03, z + d / 2 + 0.05]), P('metal', box(0.03, 0.02, 0.016), '#8c8c80', [s * w * 0.27, y + h * 0.05, z + d / 2 + 0.056]), P('matte', torus(0.12, 0.018, 18, Math.PI * 1.05), k, [s * 0.115, 1.35, 0.0], [0, Math.PI / 2, 0.05], [1, 1.1, 1.3]), P('matte', box(0.06, h * 0.45, d * 0.7, 0.02), c, [s * (w / 2 + 0.018), y - h * 0.16, z])]),
    ...(roll ? [P('matte', cap(0.055, w * 0.95), '#7d735a', [0, y - h / 2 - 0.045, z], [0, 0, Math.PI / 2]), P('matte', torus(0.058, 0.006), k, [w * 0.27, y - h / 2 - 0.045, z], [0, Math.PI / 2, 0]), P('matte', torus(0.058, 0.006), k, [-w * 0.27, y - h / 2 - 0.045, z], [0, Math.PI / 2, 0])] : [])].map(shiftChest));
}
export const wearBone = (id) => RIGID[id]?.[0];
export const wearGeo = (id) => memo(`w${id}`, () => RIGID[id][1]());
export const isShell = (id) => ['beanie', 'cap', 'helmet', 'mask'].includes(id);
/** Складений одяг для землі й іконок. */
export const foldedGeo = (id) => memo(`f${id}`, () => {
  const w = WEAR[id];
  if (w?.shoes) { const g = boot(w.shoes, '#15130f'), a = g.clone().translate(-0.062, 0.085, 0), b = g.clone().rotateY(0.15).translate(0.062, 0.085, 0.01); return { geo: [a, b], mat: clothMat }; }
  const c = C(w?.top ?? w?.pants ?? '#8a6f42'), glove = id === 'gloves';
  if (glove) { const g = handGeo(0.12, 1, '#94713f').clone(); return { geo: [g.clone().rotateZ(Math.PI / 2).rotateY(0.3).translate(-0.05, 0.03, -0.05), g.clone().rotateZ(Math.PI / 2).rotateY(-0.2).translate(-0.05, 0.045, 0.05)], mat: clothMat }; }
  const pants = !!w?.pants, W = pants ? 0.13 : 0.18;
  const f = (x, y, z) => { let d = 9; for (let i = 0; i < (pants ? 3 : 4); i++) d = smin(d, rbox(x + Math.sin(i * 2.3) * 0.008, y, z, [0, 0.02 + i * 0.027, Math.sin(i * 3.1) * 0.008], [W, 0.0145, 0.14], 0.013), 0.006); if (!pants) d = smin(d, Math.max(Math.abs(Math.hypot(x, (z + 0.1) * 1.2) - 0.05) - 0.012, Math.abs(y - 0.112) - 0.02), 0.02); return d + fold(x * 1.4, z * 1.3, y) * 0.8; };
  return { geo: [mesh(f, [-0.22, -0.01, -0.19], [0.22, 0.16, 0.19], 0.0085, (x, y, z, q) => { q.copy(c).multiplyScalar(0.75 + noise2(x * 55, z * 55 + y * 30, 3) * 0.45); if (Math.abs(x) < 0.004 && z < 0 && !pants) q.multiplyScalar(0.4); })], mat: clothMat };
});
export { hash2, lerp, lathe };
