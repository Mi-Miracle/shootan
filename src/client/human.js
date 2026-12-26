import * as THREE from 'three';
import { capsule, ellipsoid, mesh, rbox, smax, smin } from './sdf.js';
import { P, ball, box, cap, cyl, detailed, lathe, merge, mergeGeometries, MATS, torus } from './parts.js';
import { clamp, hash2, lerp, noise2 } from '../sim/rng.js';
import { NARROW, slender, softFace, tress, wideEyes } from './women.js';
import { GLOVES, RIGID, WEAR, pattern } from './wardrobe.js';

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
export const trunk = (x, y, z, g) => {
  let d = smin(ellipsoid(x, y, z, [0, 0.95, 0.005], [0.165 + g, 0.13 + g, 0.115 + g]), ellipsoid(x, y, z, [0, 1.12, 0], [0.142 + g, 0.17 + g, 0.1 + g]), 0.1);
  d = smin(d, ellipsoid(x, y, z, [0, 1.3, 0.005], [0.157 + g, 0.17 + g, 0.112 + g]), 0.1);
  d = smin(d, ellipsoid(Math.abs(x), y, z, [0.075, 1.335, -0.066], [0.075 + g, 0.06 + g, 0.045 + g]), 0.05); // груди
  d = smin(d, capsule(Math.abs(x), y, z, [0.045, 1.5, 0.02], [0.13, 1.45, 0.015], 0.02 + g * 0.5, 0.03 + g * 0.5), 0.05); // трапеції
  return smin(d, capsule(Math.abs(x), y, z, [0.02, 1.455, 0.012], [0.15, 1.42, 0.012], 0.052 + g, 0.05 + g), 0.07);
};
const arms = (x, y, z, g) => { const ax = Math.abs(x); return smin(capsule(ax, y, z, SH, EL, 0.056 + g, 0.044 + g), capsule(ax, y, z, EL, WR, 0.043 + g, 0.029 + g * 1.25), 0.03); };
const fold = (x, y, z) => { // складки збираються біля ліктів, пояса й колін
  const ax = Math.abs(x), g = (d, k) => Math.exp(-d * d * k), at = 0.25 + g(Math.hypot(ax - EL[0], y - EL[1]), 180) + g(y - 1.0, 260) * 0.9 + g(y - 0.5, 160) + g(y - 0.14, 380) * 1.2 + g(Math.hypot(ax - 0.17, y - 1.36), 150) * 0.7;
  return Math.sin(y * 105 + ax * 60 + Math.sin(z * 30 + x * 11) * 2) * 0.0032 * at + (noise2(x * 12 + z * 11 + 40, y * 13 + 9, 3) - 0.5) * 0.007;
};

const cutOf = (ax, y, long) => (long ? (ax - 0.343) * 0.287 - (y - 0.972) * 0.958 : (ax - 0.235) * 0.377 - (y - 1.27) * 0.926);
/* Крій верху. g: наскільки вільний, long: довгі рукави, pk: кишені (1 нагрудні, 2 ще й бічні), hood: каптур за спиною, skirt: до якої висоти поли, puff: стьобані валики, shag: кудлатий. */
const CUTS = {
  bare: { g: 0.0025 },  tee: { g: 0.013 }, long: { g: 0.013, long: 1, pk: 1 }, plain: { g: 0.014, long: 1 }, heavy: { g: 0.024, long: 1, pk: 2 }, hood: { g: 0.02, long: 1, hood: 1, pouch: 1 },
  puffer: { g: 0.034, long: 1, puff: 1, hood: 1 }, coat: { g: 0.022, long: 1, skirt: 0.64, hood: 0 }, ghillie: { g: 0.034, long: 1, shag: 1, hood: 1, skirt: 0.7 },
};
const cutFor = (k) => CUTS[k] ?? CUTS.long;
/** Верх і шкіра рук та шиї. Штани окремою сіткою: так крої поєднуються без нового обрахунку. */
function upperShape(kind) {
  const K = cutFor(kind), long = !!K.long, loose = K.g;
  return (x, y, z) => {
    const ax = Math.abs(x), f = fold(x, y, z) + (K.puff ? Math.abs(Math.sin(y * 58)) * -0.009 + 0.004 : 0) + (K.shag ? (noise2(x * 46 + 3, y * 30 + z * 44, 6) - 0.5) * 0.045 : 0);
    let top = Math.max(trunk(x, y, z, loose) + f, 0.925 - y), sleeve = arms(x, y, z, loose * 0.95) + f;
    const cut = cutOf(ax, y, long); if (long && cut > -0.035) sleeve -= 0.0035; // манжет
    top = smin(top, smax(sleeve, cut, 0.008), 0.05);
    if (K.skirt) top = smin(top, Math.max((Math.hypot(x / (0.2 + (1 - y) * 0.09), z / (0.15 + (1 - y) * 0.1)) - 1) * 0.15 + f * 0.8, y - 1.02, K.skirt - y + (K.shag ? noise2(x * 40, z * 40, 2) * 0.05 : 0)), 0.03);
    if (long) {
      const pk = (cx, cy, hx, hy) => Math.max(Math.abs(ax - cx) - hx, Math.abs(y - cy) - hy), a = Math.min(K.pk ? pk(0.083, 1.315, 0.043, 0.05) : 9, K.pk === 2 ? pk(0.095, 1.04, 0.055, 0.062) : 9);
      if (z < 0 && a < 0.004) top -= 0.0055 * clamp((0.004 - a) / 0.004, 0, 1) + (a < 0 && (y > 1.335 || (y < 1.1 && y > 1.07)) ? 0.0045 : 0); // кишені з клапанами
      if (K.pouch && z < 0 && y < 1.12 && y > 0.97 && ax < 0.115 - Math.max(0, y - 1.05) * 0.6) top -= 0.006;
      if (y < 0.945 && !K.skirt) top -= 0.004;
    }
    top = smin(top, Math.max(Math.abs(Math.hypot(x, z - 0.012) - (long ? 0.071 : 0.069)) - 0.0085, Math.abs(y - (long ? 1.512 : 1.49) + z * 0.3) - (long ? 0.026 : 0.012), long ? 0.012 - ax + Math.max(0, z + 0.02) * 4 : -1), 0.012); // комір, спереду розстебнутий
    if (K.hood) top = smin(top, Math.max(ellipsoid(x, y, z, [0, 1.475, 0.105], [0.115, 0.075, 0.062]) + f * 0.5, -ellipsoid(x, y, z, [0, 1.535, 0.085], [0.075, 0.05, 0.05])), 0.03);
    return Math.min(top, smin(arms(x, y, z, 0), capsule(x, y, z, [0, 1.42, 0.015], [0, 1.6, 0.004], 0.064, 0.059), 0.03));
  };
}
const LEGS = { slim: 0.011, pants: 0.016, cargo: 0.018, wide: 0.026, shorts: 0.02 };
/** Штани. high: до якої висоти ногу ховає взуття (халява). */
function lowerShape(kind, boot) {
  const g = LEGS[kind] ?? 0.016, high = boot === 'high' ? 0.36 : boot === 'mid' ? 0.2 : 0;
  return (x, y, z) => {
    const ax = Math.abs(x), f = fold(x, y, z); let d = smin(legs(x, y, z, g) + f, ellipsoid(x, y, z, [0, 0.95, 0.005], [0.17, 0.12, 0.122]), 0.06);
    if (kind === 'cargo') { const p = Math.max(Math.abs(y - 0.66) - 0.075, Math.abs(z) - 0.062, 0.125 - ax); if (p < 0.004) d -= 0.011 * clamp((0.004 - p) / 0.008, 0, 1) + (p < 0 && y > 0.7 ? 0.004 : 0); }
    if (kind === 'shorts') d = Math.min(Math.max(d, 0.53 - y), legs(x, y, z, 0));
    if (high) d = Math.min(Math.max(d - (Math.abs(y - high) < 0.035 ? 0.004 : 0), high - 0.02 - y), Math.max(legs(x, y, z, boot === 'high' ? 0.02 : 0.013) - (y > high - 0.022 ? 0.004 : 0), y - high)); // штани заправлено в халяви
    return Math.max(d, y - 1.02, 0.085 - y);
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

/* Голова: центр у точці кріплення (основа черепа), очі на половині висоти, все симетрично. */
const EYE = [0.0315, 0.099, -0.0735], ER = 0.0122;
/** Розріз повік: у живих верхня повіка спокійно прикриває край райдужки, у зомбі око витріщене. */
const lidSlit = (lx, ly, gore) => { const w = Math.max(0, 1 - (lx / (gore ? 0.0128 : 0.0138)) ** 2), m = ly + 0.0008 - lx * 0.07; return gore ? Math.abs(m + 0.0002) - 0.005 * w : m > 0 ? m - 0.0036 * w ** 0.7 : -m - 0.0036 * w; };
export const headShape = (gore) => (x, y, z) => {
  const ax = Math.abs(x), e = (c, r) => ellipsoid(ax, y, z, c, r), k = (a, b, r0, r1) => capsule(ax, y, z, a, b, r0, r1);
  let d = smin(ellipsoid(x, y, z, [0, 0.128, 0.014], [0.0755, 0.0885, 0.095]), ellipsoid(x, y, z, [0, 0.128, -0.038], [0.062, 0.062, 0.051]), 0.04); // череп і лоб
  d = smin(d, ellipsoid(x, y, z, [0, 0.062, -0.034], [0.053, 0.064, 0.052]), 0.045); // обличчя
  d = smin(d, k([0.0, -0.009, -0.069], [0.011, -0.007, -0.066], 0.0145, 0.013), 0.034); // підборіддя
  d = smin(d, k([0.014, 0.001, -0.06], [0.0435, 0.037, 0.0], 0.0105, 0.012), 0.04); d = smin(d, ellipsoid(x, y, z, [0, 0.036, -0.024], [0.0495, 0.046, 0.056]), 0.03); // щелепа
  d = smin(d, k([0.043, 0.069, -0.062], [0.063, 0.08, -0.03], 0.0105, 0.01), 0.026); // вилиці
  d = smin(d, k([0.011, 0.1175, -0.0865], [0.047, 0.1185, -0.0675], 0.0062, 0.0056), 0.016); // надбрівна дуга
  d = smax(d, -e([0.031, 0.099, -0.0925], [0.0185, 0.0125, 0.0155]), 0.014); // западина ока
  // Повіки: тонка сфера навколо ока з мигдалеподібним розрізом
  const lx = ax - EYE[0], ly = y - EYE[1], slit = lidSlit(lx, ly, gore);
  d = smin(d, smax(Math.hypot(lx, ly, z - EYE[2]) - ER - 0.0021, -Math.max(slit, z - EYE[2]), 0.0014), 0.004);
  d = Math.max(d, -Math.max(Math.hypot(lx, ly, z - EYE[2]) - ER - 0.0003, slit, z - EYE[2] - 0.004));
  // Ніс: перенісся, спинка, кінчик, крила, ніздрі
  let n = smin(k([0, 0.108, -0.0845], [0, 0.068, -0.1015], 0.0056, 0.0074), e([0, 0.0635, -0.1025], [0.0085, 0.0075, 0.0085]), 0.008);
  n = smin(n, e([0.0098, 0.0605, -0.0905], [0.0065, 0.0066, 0.009]), 0.006); d = smin(d, n, 0.011);
  d = smax(d, -e([0.0056, 0.0545, -0.0975], [0.0026, 0.003, 0.0045]), 0.002);
  d = smax(d, -k([0, 0.052, -0.0935], [0, 0.0465, -0.0925], 0.0022, 0.0026), 0.004); // жолобок
  // Губи
  const gap = gore ? 0.012 : 0; d = smin(d, k([0.003, 0.0392, -0.0865], [0.0205, 0.0348, -0.0765], 0.0044, 0.0022), 0.006); d = smin(d, k([0, 0.0298 - gap, -0.085], [0.018, 0.0332 - gap, -0.0765], 0.0056, 0.0024), 0.006);
  d = gore ? smax(d, -ellipsoid(x, y, z, [0, 0.029, -0.086], [0.0185, 0.0085, 0.024]), 0.004) : smax(d, -(Math.max(Math.abs(y - 0.0347 - ax * 0.012) - 0.0007, ax - 0.0225, z + 0.074)), 0.0018);
  d = smax(d, -e([0, 0.0165 - gap * 0.6, -0.0885], [0.014, 0.0035, 0.006]), 0.008); // під губою
  // Вуха
  const ez = z - ax * 0.35 + 0.0265, ear = smax(smax(ellipsoid(ax, y, ez, [0.079, 0.088, 0.012], [0.0105, 0.0315, 0.019]), -ellipsoid(ax, y, ez, [0.0895, 0.0905, 0.0095], [0.0085, 0.0225, 0.0125]), 0.004), -9, 0.001); d = smin(d, smin(ear, e([0.0745, 0.086, -0.004], [0.004, 0.0055, 0.004]), 0.004), 0.006);
  if (gore) d += (noise2(x * 60 + 9, y * 60 + z * 40, 5) - 0.5) * 0.004;
  return d;
};

/*
 * Кисть: зап'ясток у нулі, пальці в -y, долоня до середини тіла, вказівний спереду (-z). curl 0..1 згинає пальці:
 * мізинець завжди трохи більше за вказівний, у розслабленій кисті пальці розходяться, у кулаку сходяться.
 */
function handBones(curl, side) {
  const loose = clamp(1 - curl * 1.4, 0, 1), F = [];
  for (let i = 0; i < 4; i++) {
    const len = [0.0375, 0.0415, 0.0385, 0.0305][i], w = [0.0088, 0.0091, 0.0086, 0.0077][i], own = clamp(curl + [-0.05, 0, 0.05, 0.1][i] * loose, 0, 1.4), fan = [-0.13, -0.02, 0.07, 0.19][i] * loose, joints = [];
    let a = [0, [-0.0835, -0.088, -0.0855, -0.079][i], [-0.0285, -0.0095, 0.0095, 0.0272][i]], ang = 0.12 + own * 0.75;
    for (let j = 0; j < 3; j++) { const l = len * [1, 0.68, 0.53][j], c = Math.cos(ang), b = [a[0] - Math.sin(ang) * l * side, a[1] - c * l, a[2] + fan * l * Math.max(0.2, c)], r = w * [1, 0.93, 0.85][j]; joints.push([a, b, r, w * [0.93, 0.85, 0.74][j], ang]); a = b; ang += [0.2 + own * 1.03, 0.1 + own * 0.98][j] ?? 0; }
    F.push(joints);
  }
  const t = [[-0.005 * side, -0.02, -0.024], [-0.017 * side, -0.05, -0.05 + curl * 0.008], [-(0.024 + curl * 0.02) * side, -0.078, -0.06 + curl * 0.024], [-(0.029 + curl * 0.029) * side, -0.099 + curl * 0.012, -0.061 + curl * 0.038]];
  if (curl > 1.05) { t[1] = [-0.026 * side, -0.052, -0.047]; t[2] = [-0.05 * side, -0.074, -0.037]; t[3] = [-0.053 * side, -0.088, -0.012]; } // справжній кулак: великий палець лягає поверх інших
  return { F, t };
}
function handShape(curl, side) {
  const { F, t } = handBones(curl, side), segs = F.flat();
  return (x, y, z) => {
    const back = x * side; let d = smin(rbox(x, y, z, [0, -0.056, 0], [0.0125, 0.036, 0.0365 - clamp((-0.03 - y) * -0.25, 0, 0.012)], 0.0115), ellipsoid(x, y, z, [0, -0.02, 0], [0.0165, 0.035, 0.0275]), 0.02);
    d = smin(d, ellipsoid(x, y, z, [0, 0.006, 0], [0.0215, 0.042, 0.0275]), 0.02); // зап'ясток плаский, як справжній
    d = smin(d, ellipsoid(x, y, z, [-0.0065 * side, -0.044, 0.0225], [0.0105, 0.033, 0.0135]), 0.012); // м'яз мізинця
    let f = 9; for (const [a, b, r0, r1] of segs) f = Math.min(f, capsule(x, y, z, a, b, r0, r1));
    if (back > -0.002) for (const j of F) { const k = j[0][0]; d = smin(d, capsule(x, y, z, [0.0035 * side, k[1] + 0.045, k[2] * 0.55], [0.0055 * side, k[1] + 0.004, k[2]], 0.0062, 0.0072), 0.007); } // сухожилля й кісточки
    d = smin(d, f, 0.0085);
    const thumb = Math.min(capsule(x, y, z, t[1], t[2], 0.0108, 0.0095), capsule(x, y, z, t[2], t[3], 0.0097, 0.0077));
    return smin(d, smin(capsule(x, y, z, t[0], t[1], 0.0155, 0.0115), thumb, 0.006), 0.013);
  };
}

const cache = {}, C = (h) => new THREE.Color(h), memo = (k, f) => (cache[k] ??= f());
/** Наскільки точка сховалася в западині: 0 відкрита, 1 глибоко. n: нормаль, r: на якій відстані дивитися. */
const pit = (f, x, y, z, nx, ny, nz, r) => clamp(1 - f(x + nx * r, y + ny * r, z + nz * r) / r, 0, 1);
export const SKIN = '#bf9279';
export const handGeo = (curl, side, tint = null, cell = 0.0034) => memo(`h${curl}${side}${tint}${cell}`, () => {
  const skin = C(tint ?? SKIN), nail = C('#dcb7a4'), warm = C('#b5705a'), dark = C(tint ? '#241f1a' : '#6d3f2e'), f = handShape(curl, side), { F, t } = handBones(curl, side);
  // нігті: зверху на останній фаланзі
  const nails = tint ? [] : [...F.map((j) => { const [a, b, , r, ang] = j[2], c = Math.cos(ang), s = Math.sin(ang); return { p: [b[0] + side * c * r * 0.9 + (a[0] - b[0]) * 0.12, b[1] - s * r * 0.9 + (a[1] - b[1]) * 0.12, b[2]], along: [-s * side, -c, 0], w: r }; }), { p: [t[3][0] * 0.98 + 0.001 * side, t[3][1] - 0.002, t[3][2] - 0.0072], along: [0, -1, 0], w: 0.0082 }], knuckles = F.flatMap((j) => [j[0][0], j[1][0], j[2][0]]);
  return mesh(f, [-0.085, -0.215, -0.09], [0.085, 0.075, 0.065], cell, (x, y, z, c, nx, ny, nz) => {
    c.copy(skin).multiplyScalar(0.94 + noise2(y * 190, z * 160 + x * 90, 3) * 0.12); const top = nx * side > 0.1;
    if (!tint) { let k = 9; for (const q of knuckles) k = Math.min(k, Math.hypot(x - q[0], y - q[1], z - q[2])); if (top) c.lerp(warm, clamp(1 - (k - 0.007) / 0.006, 0, 1) * 0.26); else c.lerp(warm, 0.1); }
    c.lerp(dark, pit(f, x, y, z, nx, ny, nz, 0.009) * (tint ? 0.75 : 0.62));
    for (const n of nails) { const dx = x - n.p[0], dy = y - n.p[1], dz = z - n.p[2], l = dx * n.along[0] + dy * n.along[1], s = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - l * l)), e = Math.max(Math.abs(l) / (n.w * 0.98), s / (n.w * 0.72)); if (e < 1) c.lerp(nail, 0.85); else if (e < 1.35) c.lerp(dark, 0.22); }
  });
});

const LOOKS = [ // [верх, фасон, штани, волосся, шкіра]
  ['#5d4a3a', 'long', '#33363d', '#2a221b', '#8e9279'], ['#4a5a6e', 'tee', '#403a30', '#3a2d22', '#9c9480'], ['#7a6c4c', 'long', '#3a4149', '#1d1a18', '#84907d'],
  ['#74362e', 'tee', '#2c2f2b', '#5e4c39', '#a29480'], ['#4d5b41', 'heavy', '#474236', '#2d2824', '#8a9287'], ['#8a857a', 'long', '#30373f', '#6d675d', '#979480'],
  // 6 худі, 7 куртка, 8 кітель (кольори як у WEAR), 9 робітник, 10 медик, 11 захисний костюм; див. FITS і JOBS у sim/zombies.js
  ['#5c6470', 'long', '#3b4a61', '#33271d', '#979a82'], ['#5a5a3c', 'heavy', '#565339', '#40332a', '#8f9079'], ['#4e5a3e', 'heavy', '#565339', '#221d19', '#858f7a'],
  ['#a8551f', 'heavy', '#3a4149', '#2a231d', '#9a927d'], ['#c4c6bf', 'long', '#7f959b', '#5a4a3a', '#a09c88'], ['#b3a23a', 'heavy', '#a89838', '#2a231d', '#8d9470'],
];
export const LOOK_COUNT = LOOKS.length;
const BLOOD = C('#3d0d09'), GRIME = C('#29231b');

const soilBody = (o, x, y, z, c, n2) => {
  const ax = Math.abs(x), n = noise2(x * 13 + 7, y * 13 + z * 9, o.seed), b = clamp((n - 0.56) * 5 * clamp(1.35 - Math.abs(y - 1.28) * 2, 0, 1) * (z < 0.03 ? 1 : 0.35), 0, 0.92), hand = clamp((ax - 0.29) * 9, 0, 0.85) * (0.4 + n);
  c.lerp(BLOOD, Math.max(b, hand)); c.lerp(GRIME, clamp((0.5 - y) * 0.7 + (n2 - 0.6) * 0.5, 0, 0.5));
};
function paintUpper(o) {
  const top = C(o.top), skin = C(o.skin), K = cutFor(o.cut), long = !!K.long;
  return (x, y, z, c) => {
    const ax = Math.abs(x), n2 = noise2(x * 48, y * 48 + z * 41, 8), bare = (y > 0.86 && ax > (K.skirt ? 0.27 : 0.2) && cutOf(ax, y, long) > -0.002) || (y > 1.455 && Math.hypot(x, z - 0.012) < 0.0655);
    if (bare) c.copy(skin).multiplyScalar(0.9 + n2 * 0.14);
    else {
      c.copy(top); pattern(o.tp, x, y, z, c); c.multiplyScalar(0.86 + n2 * 0.2);
      if (long && !K.shag && o.cut !== 'plain' && ax < 0.01 && z < 0) c.multiplyScalar(ax < 0.005 ? 0.4 : 0.8); if (K.pk && z < 0 && Math.abs(ax - 0.083) < 0.045 && Math.abs(y - 1.332) < 0.007) c.multiplyScalar(0.62);
      if (K.puff && Math.abs(Math.sin(y * 58)) < 0.25) c.multiplyScalar(0.7);
    }
    if (o.gore) soilBody(o, x, y, z, c, n2);
  };
}
function paintLower(o) {
  const pants = C(o.pants), skin = C(o.skin), shoe = C(o.shoes ?? '#2b2622'), sole = C('#1b1815'), high = o.boot === 'high' ? 0.36 : o.boot === 'mid' ? 0.2 : 0;
  return (x, y, z, c) => {
    const ax = Math.abs(x), n2 = noise2(x * 48, y * 48 + z * 41, 8);
    if (y < high) { c.copy(shoe).multiplyScalar(0.82 + n2 * 0.34); if (o.boot === 'mid' && z < 0 && Math.abs(ax - 0.103) < 0.022 && Math.sin(y * 330) > 0.2) c.lerp(sole, 0.7); }
    else if (o.leg === 'shorts' && y < 0.535) c.copy(skin).multiplyScalar(0.9 + n2 * 0.14);
    else { c.copy(pants); pattern(o.pp, x, y, z, c); c.multiplyScalar(0.86 + n2 * 0.22); if (y < 0.9 && Math.abs(z) < 0.012 && ax > 0.12) c.multiplyScalar(0.72); } // бічний шов
    if (o.gore) soilBody(o, x, y, z, c, n2);
  };
}

/** Сітка з вагами кісток рахується раз на крій, фарбується щоразу наново. */
const bodyPart = (key, f, min, max, cell) => memo(`${key}|${cell}`, () => {
  const g = mesh(f, min, max, cell, () => {}), n = g.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const w = weights(g.attributes.position.getX(i), g.attributes.position.getY(i)); let s = 0; for (const e of w) s += e[1]; w.forEach(([b, v], k) => { I[i * 4 + k] = BONES.indexOf(b); W[i * 4 + k] = v / s; }); }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g;
});
const parts = (o) => { const cell = o.gore || o.crowd ? 0.0165 : 0.0125, cut = CUTS[o.cut] ? o.cut : 'long', leg = LEGS[o.leg] ? o.leg : 'pants', boot = o.boot === 'high' || o.boot === 'mid' ? o.boot : ''; return [bodyPart(`up${cut}`, upperShape(cut), [-0.5, 0.6, -0.24], [0.5, 1.68, 0.24], cell), bodyPart(`low${leg}${boot}`, lowerShape(leg, boot), [-0.27, 0.05, -0.2], [0.27, 1.06, 0.2], cell)]; };
/** Рахує крої наперед, щоб не затинатися посеред гри. */
export const warmCuts = (looks) => { for (const o of looks) parts(o); };
function skinned(o) {
  const G = parts(o), c = new THREE.Color(); const l = G.map((src, i) => { const g = src.clone(), p = g.attributes.position, col = g.attributes.color, paint = (i ? paintLower : paintUpper)(o); for (let k = 0; k < p.count; k++) { paint(p.getX(k), p.getY(k), p.getZ(k), c); col.setXYZ(k, c.r, c.g, c.b); } return g; });
  return mergeGeometries(l);
}

/* Огрядне тіло: ті самі вершини, розсунуті від хребта й кісток. Так руки не зростаються з животом, а сітка рахується раз. */
const bump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2)), AXES = { arm: [SH, EL], fore: [EL, WR], leg: [[0.09, 0.9, 0], KN], shin: [KN, AN] }, FLESH = { arm: 0.05, fore: 0.032, leg: 0.062, shin: 0.032 };
function fatten(src, skin) {
  const g = src.clone(), p = g.attributes.position, col = g.attributes.color, C0 = C(skin), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = x < 0 ? -1 : 1, ax = Math.abs(x); let dx = 0, dy = 0, dz = 0;
    for (const [b, w] of weights(x, y)) {
      const n = b.replace(/[LR]$/, ''), A = AXES[n];
      if (A) { // кінцівка товщає довкола своєї осі, до зап'ястка й кісточки тонша
        const [a, e] = A, t = clamp(((ax - a[0]) * (e[0] - a[0]) + (y - a[1]) * (e[1] - a[1]) + (z - a[2]) * (e[2] - a[2])) / ((e[0] - a[0]) ** 2 + (e[1] - a[1]) ** 2 + (e[2] - a[2]) ** 2), 0, 1), rx = ax - lerp(a[0], e[0], t), rz = z - lerp(a[2], e[2], t), l = Math.hypot(rx, rz) || 1, k = FLESH[n] * (n === 'fore' || n === 'shin' ? 1 - t * 0.65 : 1) * w;
        dx += s * (rx / l) * k; dz += (rz / l) * k;
      } else if (b === 'neck') { const l = Math.hypot(x, z) || 1; dx += (x / l) * 0.026 * w; dz += (z / l) * 0.026 * w; }
      else if (n === 'hips' || n === 'spine' || n === 'chest') {
        const belly = bump(y, 1.07, 0.17), l = Math.hypot(x, z * 1.4) || 1, front = clamp(-z / l, 0, 1), up = 1 - clamp((y - 1.36) / 0.1, 0, 1);
        dx += (x / l) * (0.05 + belly * 0.12) * up * w; dz += (z / l) * (0.045 + belly * 0.1) * up * w - front * (belly * 0.17 + bump(y, 1.32, 0.07) * bump(ax, 0.085, 0.06) * 0.035) * w; dy -= front * belly * 0.055 * w;
      }
    }
    if (skin && z < 0 && y > 0.945 && y < 1.0 + 0.02 * Math.cos(x * 14) && ax < 0.2 && ax < 0.13 + -z) { c.copy(C0).multiplyScalar(0.8 + noise2(x * 30, y * 30, 6) * 0.25); col.setXYZ(i, c.r, c.g, c.b); } // сорочка не сходиться на пузі
    p.setXYZ(i, x + dx, y + dy, z + dz);
  }
  g.computeVertexNormals(); return g;
}
/** Щоки, друге підборіддя й товста потилиця. */
function fattenHead(src) {
  const g = src.clone(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = 1 - clamp((y - 0.03) / 0.09, 0, 1), k = low * low * (3 - 2 * low), nose = clamp((-z - 0.075) / 0.02, 0, 1), chin = bump(y, -0.012, 0.03) * clamp(-z / 0.05, 0, 1); p.setXYZ(i, x * (1 + 0.42 * k * (1 - nose * 0.6)), y - chin * 0.012, z * (1 + 0.12 * k * (1 - nose)) - chin * 0.012); }
  g.computeVertexNormals(); return g;
}

const eyeball = (color, iris, wild) => [-1, 1].flatMap((s) => { const [x, y, z] = [s * EYE[0], EYE[1], EYE[2]]; return [P('glass', ball(ER * 1.012, 3), '#ffffff', [x, y, z]), P('matte', ball(ER, 3), color, [x, y, z]), ...(wild ? [P('matte', ball(0.0062, 3), '#1a1614', [x, y, z - 0.00655]), P('matte', ball(0.0057, 3), iris, [x, y, z - 0.00712]), P('matte', ball(0.0027, 2), '#060505', [x, y, z - 0.0104])] : [P('matte', ball(0.008, 3), '#241d18', [x, y, z - 0.00535]), P('matte', ball(0.0075, 3), iris, [x, y, z - 0.00585]), P('matte', ball(0.0029, 2), '#060505', [x, y, z - 0.011])])]; });
// Лінія волосся: чоло, скроні, бакенбарди, потилиця
const hairline = (x, y, z) => { const ax = Math.abs(x), s = (a, b) => { const t = clamp((z - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; return y - lerp(lerp(0.174 - (noise2(x * 70 + 9, 3, 2) - 0.5) * 0.012 + Math.max(0, 0.02 - Math.abs(ax - 0.052)) * 0.35, 0.09, s(-0.052, -0.02)), 0.05, s(0.015, 0.06)) - (Math.hypot(ax - 0.08, y - 0.088, z - 0.012) < 0.036 ? 0.05 : 0); };
/** Коротка борода з вусами: більше за нуль там, де росте; губи й щоки вільні. */
const beardline = (x, y, z) => {
  const ax = Math.abs(x), t = clamp((z + 0.078) / 0.07, 0, 1), top = 0.0465 + t * t * 0.034 - Math.max(0, 0.02 - ax) * 0.12, lips = (Math.hypot(ax / 0.0235, (y - 0.0345) / 0.0088) - 1) * 0.0088, bare = Math.hypot(ax - 0.0265, (y - 0.0235) * 0.8) - 0.0055; // боки під губою проріджені
  return Math.min(top - y, y + 0.03, 0.012 - z, lips, Math.max(bare, -0.001) + 0.0012, ax < 0.004 && y > 0.04 ? 0.0012 : 1);
};
function headGeo(o) {
  const skin = C(o.skin), hair = C(o.hair), lip = skin.clone().lerp(C(o.she ? '#a82f3c' : '#8a3a35'), o.gore ? 0.7 : o.she ? 0.7 : 0.42), red = skin.clone().lerp(C('#b5523f'), 0.3), shade = skin.clone().multiplyScalar(0.62), deep = skin.clone().multiplyScalar(0.42).lerp(C('#5a2a1e'), 0.35), base = headShape(o.gore);
  const strand = (x, y, z) => noise2(Math.atan2(x, z + 0.02) * 26, y * 22 + z * 14, 4), edge = (x, y, z) => hairline(x, y, z) + (strand(x, y, z) - 0.5) * 0.011;
  const lock = (x, y, z) => noise2(x * 78 + Math.sin(z * 40) * 0.6 + 20, z * 13 + y * 9, 6), brow = (ax, y) => { const by = 0.1185 - Math.max(0, ax - 0.034) * 0.3 + Math.max(0, 0.034 - ax) * 0.02, w = (o.she ? 0.0031 : 0.0046) * clamp((ax - 0.01) / 0.006, 0, 1) * clamp((0.054 - ax) / 0.02, 0, 1); return w > 0 ? clamp((w - Math.abs(y - by)) / 0.002, 0, 1) : 0; };
  const f = (x, y, z) => { const d = base(x, y, z), h = o.hair ? edge(x, y, z) : -1; if (o.gore || !o.hair) return h > 0 ? d - Math.min(0.004 + clamp((y - 0.14) / 0.07, 0, 1) * 0.0095, h * 0.6) * (0.72 + strand(x, y, z) * 0.55) : d;
    if (h > 0 && o.she) return d - Math.min(0.0045 + clamp((y - 0.135) / 0.06, 0, 1) * (o.hat ? 0 : 0.0055), h * 0.6) * (0.85 + lock(x, y, z) * 0.28); // гладко зачесане
    if (h > 0) return d - Math.min(0.0035 + clamp((y - 0.135) / 0.06, 0, 1) * (o.hat ? 0 : 0.013 + clamp((-z - 0.02) / 0.06, 0, 1) * 0.007), h * 0.75) * (0.55 + lock(x, y, z) * 0.8); // зачесане назад, пасмами
    const g = o.shave || o.she ? 0 : beardline(x, y, z); if (g > 0) return d - Math.min(0.0042, g * 0.55) * (0.6 + strand(x * 1.7, y, z * 1.7) * 0.7);
    return d - brow(Math.abs(x), y) * (z < -0.05 ? 0.0016 : 0); };
  return mesh(f, [-0.105, -0.055, -0.13], [0.105, 0.245, 0.13], o.gore ? 0.0052 : o.crowd ? 0.0038 : 0.0028, (x, y, z, c, nx, ny, nz) => {
    const ax = Math.abs(x), n = noise2(x * 45 + 4, y * 45 + z * 30, 7), lx = ax - EYE[0], ly = y - EYE[1], front = z < -0.045, soft = (dx, dy) => clamp(1 - Math.hypot(dx, dy), 0, 1);
    const cover = o.hair ? edge(x, y, z) : -1; if (cover > 0.004) { c.copy(hair).multiplyScalar(o.gore ? 0.5 + strand(x * 2.1, y, z * 2.1) * 0.95 : 0.42 + lock(x, y, z) * 0.75 + noise2(x * 420, z * 50 + y * 40, 9) * 0.35); return; }
    c.copy(skin).multiplyScalar(0.95 + n * 0.1);
    c.lerp(red, soft((ax - 0.043) / 0.03, (y - 0.065) / 0.025) * 0.55 + (z < -0.094 ? 0.3 : 0) + (ax > 0.077 ? 0.45 : 0)); if (!o.gore) c.lerp(deep, pit(base, x, y, z, nx, ny, nz, 0.011) * 0.5); // щоки, кінчик носа, вуха
    if (front) {
      c.lerp(shade, soft(lx / 0.022, (ly - 0.001) / 0.013) * (o.gore ? 1 : 0.45));
      const slit = lidSlit(lx, ly, o.gore); if (Math.abs(lx) < 0.0135 && slit < 0.0019 && ly > -0.0012) c.multiplyScalar(o.she ? 0.2 : 0.32); // вії
      const by = 0.1185 + Math.min(0, 0.024 - Math.abs(ax - 0.027)) * 0.18 + (ax - 0.02) * 0.06, bw = 0.0036 * clamp((ax - 0.009) / 0.006, 0, 1) * clamp((0.053 - ax) / 0.018, 0, 1); if (o.hair && bw > 0 && o.gore) c.lerp(hair, clamp((bw - Math.abs(y - by)) / 0.0022 + 0.35, 0, 1) * 0.85); else if (o.hair) c.lerp(hair, brow(ax, y) * (0.7 + noise2(x * 500, y * 160, 3) * 0.3)); // брови
      if (ax < 0.0215 && z < -0.071) { const up = y > 0.0347 ? (o.she ? 0.0455 : 0.0436) - ax * 0.24 - Math.max(0, 0.003 - ax) * 0.5 : (o.she ? 0.0222 : 0.0243) - (o.gore ? 0.012 : 0) + ax * ax * 14; if (y > 0.0347 ? y < up : y > up) c.lerp(lip, 0.9); if (Math.abs(y - 0.0347 - ax * 0.012) < 0.0013 && !o.gore) c.multiplyScalar(0.55); }
      if (Math.hypot(ax - 0.0056, (y - 0.055) * 0.8) < 0.0026 && z < -0.09) c.multiplyScalar(0.45);
    }
    if (cover > -0.004) c.lerp(hair, clamp((cover + 0.004) / 0.009, 0, 1) * 0.85); // край волосся не різкий
    if (o.gore) { const m = noise2(x * 26 + 4, y * 26 + z * 18, o.seed ?? 7); c.lerp(shade, clamp((m - 0.5) * 1.6, 0, 0.5)); c.lerp(BLOOD, clamp((n - 0.62) * 4 + soft(ax / 0.034, (y - 0.018) / 0.045) * 1.6, 0, 0.92) * (z < -0.02 ? 1 : 0.15)); }
    else if (o.hair && !o.shave && !o.she) { const g = beardline(x, y, z) + (strand(x * 1.7, y, z * 1.7) - 0.5) * 0.004; if (g > -0.004) c.lerp(hair.clone().multiplyScalar(0.55 + strand(x * 2.6, y * 1.4, z * 2.6) * 0.85), clamp((g + 0.003) / 0.005, 0, 1) * 0.9); }
  });
}
export const boot = (color, sole, kind = 'mid') => memo(`b${color}${sole}${kind}`, () => {
  const a = C(color), b = C(sole), low = kind === 'low', top = low ? 0.0 : 0.07;
  return mesh((x, y, z) => Math.max(smin(capsule(x, y, z, [0, 0.05, 0.02], [0, 0.0, 0.035], low ? 0.042 : 0.05, 0.048), smin(ellipsoid(x, y, z, [0, -0.035, -0.1], [0.048, low ? 0.038 : 0.044, 0.1]), rbox(x, y, z, [0, -0.045, -0.02], [0.044, 0.035, 0.09], 0.03), 0.03), 0.04), -0.083 - y, y - top - 0.03), [-0.075, -0.1, -0.225], [0.075, 0.12, 0.105], 0.012, (x, y, z, c) => { c.copy(y < -0.06 ? b : a).multiplyScalar(0.8 + noise2(x * 90, z * 90 + y * 50, 2) * 0.4); if (kind !== 'high' && y > -0.02 && z < -0.02 && Math.sin(z * 260) > 0.3 && Math.abs(x) < 0.02) c.lerp(b, 0.7); if (low && y > -0.052 && Math.abs(z + 0.01) < 0.02 && Math.abs(Math.sin(z * 190)) > 0.7) c.lerp(b, 0.6); });
});

export const clothMat = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 'diffuseColor.rgb *= .86 + .28 * pN(vObj * vec3(420., 420., 420.));', '.0016 * pN(vObj * 70.) + .0006 * pN(vObj * 330.)');
export const skinMat = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), 'diffuseColor.rgb *= .9 + .2 * pN(vObj * 300.);', '.00022 * pN(vObj * 420.) + .0002 * pN(vObj * 120.)');

/** Скелет із сіткою. look: { top, cut, pants, hair, skin, gore, seed, shoes, fat, shave: без щетини, crowd: грубша сітка для тих, на кого не дивляться впритул } */
export class Human {
  constructor(look, key) {
    const L = look; this.root = new THREE.Group(); this.b = {};
    for (const [n, [parent, p]] of Object.entries(B)) { const q = new THREE.Bone(), o = parent ? B[parent][1] : [0, 0, 0]; q.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); q.name = n; this.b[n] = q; if (parent) this.b[parent].add(q); }
    this.root.add(this.b.hips); this.hipY = HIP; if (L.she && !L.fat) { this.b.armL.position.x += NARROW; this.b.armR.position.x -= NARROW; }
    const thin = memo(`body${key}`, () => skinned(L)); this.she = !!L.she && !L.fat; this.body = new THREE.SkinnedMesh(this.she ? memo(`she${key}${L.vest ? 'v' : ''}`, () => slender(thin, weights, AXES, L.vest)) : L.fat ? memo(`fat${key}`, () => fatten(thin, L.cut === 'long' || L.cut === 'tee' ? L.skin : null)) : thin, clothMat); this.root.add(this.body); this.root.updateMatrixWorld(true);
    this.body.bind(new THREE.Skeleton(BONES.map((n) => this.b[n]))); this.body.frustumCulled = false; this.body.castShadow = this.body.receiveShadow = true;
    const add = (geo, mat, bone) => { const q = new THREE.Mesh(geo, mat); q.castShadow = true; this.b[bone].add(q); return q; };
    const headKey = (this.she ? 'w' : '') + (L.head ?? key) + (this.she ? L.hair : '') + (L.hat && !L.gore ? 'hat' : ''), face = memo(`head${headKey}`, () => headGeo(L)); this.headMesh = add(L.fat ? memo(`jowl${headKey}`, () => fattenHead(face)) : this.she ? memo(`soft${headKey}`, () => softFace(face)) : face, skinMat, 'head'); if (this.she) { this.tress = add(memo(`tress${L.tress}${L.hair}${!!L.hat}${!!L.gore}`, () => tress(L.tress ?? 'plait', L.hair, !!L.hat, !!L.gore)), skinMat, 'head'); this.root.scale.set(0.94, 0.955, 0.94); this.b.head.scale.setScalar(1.05); } this.eyes = add(memo(`eye${L.gore}${this.she}`, () => (this.she ? wideEyes : (g) => g)(merge(eyeball(L.gore ? '#c9bd8c' : '#cfc8bd', L.gore ? '#8a8a70' : this.she ? '#5d7350' : '#4f6670', L.gore)))), MATS, 'head');
    if (!L.gore) { this.lids = add(memo(`lids${L.skin}${this.she}`, () => (this.she ? wideEyes : (g) => g)(merge([-1, 1].map((s) => P('matte', ball(ER * 1.1, 3), C(L.skin).multiplyScalar(0.86).getStyle(), [s * EYE[0], EYE[1], EYE[2]]))))), MATS, 'head'); this.lids.visible = false; } // повіки, якими кліпають
    if (L.gore) add(memo('teeth', () => merge([-2, -1, 0, 1, 2].flatMap((i) => [P('matte', box(0.0052, 0.007, 0.004), '#b3a67c', [i * 0.0062, 0.0345, -0.0785 + Math.abs(i) * 0.0022]), P('matte', box(0.005, 0.006, 0.004), '#a4966c', [i * 0.006, 0.0205, -0.076 + Math.abs(i) * 0.0022])]))), MATS, 'head');
    this.hands = ['L', 'R'].map((s) => { const q = add(L.gore ? handGeo(0.45, s === 'L' ? -1 : 1, '#5b4a3a', 0.0066) : handGeo(0.3, s === 'L' ? -1 : 1, null, 0.0066), skinMat, `hand${s}`); q.rotation.z = s === 'L' ? -0.28 : 0.28; return q; });
    this.shoes = ['L', 'R'].map((s) => add(boot(L.shoes ?? '#2b2622', L.sole ?? '#15130f', L.boot), clothMat, `foot${s}`));
  }
  /** Живе тіло стоїть не нерухомо: дихає, переносить вагу, кліпає, роззирається. arms: чи вільні руки (їх поза вже задана). */
  alive(t, arms = null) {
    const b = this.b, breath = Math.sin(t * 1.6), sway = Math.sin(t * 0.42), look = Math.sin(t * 0.31) * 0.16 + Math.sin(t * 0.83 + 1) * 0.07;
    b.chest.rotation.x = breath * 0.014; b.spine.rotation.z = sway * 0.018; b.hips.rotation.z = -sway * 0.02; b.hips.position.x = sway * 0.012; b.legL.rotation.z = b.legR.rotation.z = sway * 0.02; b.head.rotation.set(breath * 0.01 + Math.sin(t * 0.57) * 0.035, look, -sway * 0.02); b.neck.rotation.y = look * 0.4;
    if (arms) for (const [s, q] of [['L', 1], ['R', -1]]) { b[`arm${s}`].rotation.set(arms + breath * 0.012, 0, q * (0.06 + breath * 0.006)); b[`fore${s}`].rotation.x = 0.2 + Math.sin(t * 0.7 + q) * 0.03; }
    if (this.lids) this.lids.visible = (t * 0.27 + Math.sin(t * 0.13)) % 1 < 0.035;
  }
  /** Рукавички: та сама кисть, пофарбована. */
  glove(color, curl = 0.3) { if (color || curl !== 0.3) this.hands.forEach((q, i) => { q.geometry = handGeo(curl, i ? 1 : -1, color, 0.0055); q.material = color ? clothMat : skinMat; }); }
  attach(obj, bone, abs = null) { if (abs) { const o = B[bone][1]; obj.position.set(abs[0] - o[0], abs[1] - o[1], abs[2] - o[2]); } this.b[bone].add(obj); return obj; }
}

export const zombieLook = (i, fat = false) => { const l = LOOKS[i % LOOKS.length]; return { top: l[0], cut: l[1], pants: l[2], hair: l[3], skin: l[4], gore: true, seed: i + 3, fat }; };

/** На якій кістці сидить тверда річ; undefined: це тканина, вона фарбує саме тіло. */
export const wearBone = (id) => RIGID[id]?.[0];
const SNUG = new Set(['beanie', 'cap', 'bandana', 'panama', 'beret', 'tankhelmet', 'mask', 'strawhat', 'hunthat', 'taccap']); // сидять поверх волосся
/** Річ на кістці: група сіток. */
export function wearMesh(id) {
  const g = new THREE.Group(); for (const [geo, mat] of memo(`w${id}`, () => RIGID[id][1]())) { const q = new THREE.Mesh(geo, mat === 'cloth' ? clothMat : MATS); q.castShadow = true; g.add(q); } if (SNUG.has(id)) { g.scale.set(1.085, 1.15, 1.085); g.position.y = -0.0135; } return g;
}
/** Вигляд тіла з того, що вдягнено. base: що під одягом. */
export const dressed = (base, gear) => { const look = { ...base }; for (const s of ['body', 'legs', 'feet']) Object.assign(look, WEAR[gear[s]?.item]); look.hat = !!gear.head; look.vest = !!gear.vest; return look; };
export const gloveOf = (it) => (it ? GLOVES[it.item] ?? '#94713f' : null);
/** Складений одяг для землі й іконок. */
export const foldedGeo = (id) => memo(`f${id}`, () => {
  const w = WEAR[id], short = w?.leg === 'shorts' || w?.cut === 'tee';
  if (w?.shoes) { const g = boot(w.shoes, w.sole ?? '#15130f', w.boot), a = g.clone().translate(-0.062, 0.085, 0), b = g.clone().rotateY(0.15).translate(0.062, 0.085, 0.01); return { geo: [a, b], mat: clothMat }; }
  const c = C(w?.top ?? w?.pants ?? '#8a6f42'), glove = GLOVES[id];
  if (glove) { const g = handGeo(0.12, 1, glove).clone(); return { geo: [g.clone().rotateZ(Math.PI / 2).rotateY(0.3).translate(-0.05, 0.03, -0.05), g.clone().rotateZ(Math.PI / 2).rotateY(-0.2).translate(-0.05, 0.045, 0.05)], mat: clothMat }; }
  const pants = !!w?.pants, W = pants ? 0.13 : 0.18;
  const f = (x, y, z) => { let d = 9; for (let i = 0; i < (pants ? 3 : 4) - (short ? 1 : 0) + (w?.cut === 'puffer' ? 1 : 0); i++) d = smin(d, rbox(x + Math.sin(i * 2.3) * 0.008, y, z, [0, 0.02 + i * 0.027, Math.sin(i * 3.1) * 0.008], [W, 0.0145, 0.14], 0.013), 0.006); if (!pants) d = smin(d, Math.max(Math.abs(Math.hypot(x, (z + 0.1) * 1.2) - 0.05) - 0.012, Math.abs(y - (short ? 0.085 : 0.112)) - 0.02), 0.02); return d + fold(x * 1.4, z * 1.3, y) * 0.8; };
  return { geo: [mesh(f, [-0.22, -0.01, -0.19], [0.22, 0.19, 0.19], 0.0085, (x, y, z, q) => { q.copy(c); pattern(pants ? w.pp : w?.tp, x * 1.05, pants ? 0.62 + z * 1.6 : 1.27 - z * 1.05, pants ? y : -0.09, q); q.multiplyScalar(0.75 + noise2(x * 55, z * 55 + y * 30, 3) * 0.45); if (Math.abs(x) < 0.004 && z < 0 && !pants) q.multiplyScalar(0.4); })], mat: clothMat };
});
export { WEAR, hash2, lerp, lathe };
