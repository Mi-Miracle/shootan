import { setLevel, steady } from './lod.js';
import * as THREE from 'three';
import { SPECIES } from '../sim/animals.js';
import { ANIMALS } from '../sim/config.js';
import { clamp, lerp, noise2 } from '../sim/rng.js';
import { P, ball, box, cyl, detailed, merge, MATS } from './parts.js';
import { capsule, ellipsoid, mesh, smax, smin } from './sdf.js';
import { Trotter, breed, hide } from './herd.js';

/*
 * Тварини: одна сітка з формул відстані на скелеті. Морда в -z, нуль на землі.
 * neck: основа шиї, head: потилиця, nose: кінчик морди [y, z]; f/b: передні й задні ноги [x, y стегна, z, y коліна, z коліна, z стопи].
 */
const FORM = {
  deer: { cell: 0.021, chest: [0.98, -0.36, 0.165, 0.225, 0.26], belly: [0.99, 0.03, 0.155, 0.19, 0.34], rump: [1.0, 0.4, 0.16, 0.205, 0.24], neck: [1.1, -0.52, 0.115], head: [1.5, -0.8, 0.08], nose: [1.43, -1.07, 0.036], f: [0.1, 0.9, -0.4, 0.48, -0.41, -0.4, 0.07, 0.03, 0.022], b: [0.1, 0.92, 0.42, 0.5, 0.5, 0.43, 0.098, 0.034, 0.023], ear: [0.14, 0.055, 1], tail: [1.08, 0.61, 0.98, 0.68, 0.035], coat: ['#7d5534', '#b79468', '#e2d6bd'], hoof: 1 },
  boar: { cell: 0.021, chest: [0.57, -0.28, 0.2, 0.29, 0.31], belly: [0.54, 0.05, 0.19, 0.24, 0.34], rump: [0.52, 0.34, 0.17, 0.215, 0.22], neck: [0.6, -0.44, 0.19], head: [0.56, -0.62, 0.135], nose: [0.4, -0.95, 0.052], f: [0.12, 0.45, -0.3, 0.24, -0.3, -0.3, 0.085, 0.042, 0.032], b: [0.11, 0.45, 0.33, 0.25, 0.4, 0.34, 0.1, 0.042, 0.032], ear: [0.1, 0.05, 0.7], tail: [0.6, 0.53, 0.42, 0.58, 0.012], coat: ['#3a3029', '#564738', '#2a231e'], hoof: 1, mane: 1 },
  wolf: { cell: 0.0165, chest: [0.6, -0.26, 0.13, 0.195, 0.22], belly: [0.62, 0.03, 0.11, 0.145, 0.28], rump: [0.61, 0.3, 0.115, 0.155, 0.18], neck: [0.68, -0.38, 0.115], head: [0.82, -0.55, 0.085], nose: [0.765, -0.8, 0.032], f: [0.08, 0.54, -0.28, 0.3, -0.27, -0.29, 0.06, 0.032, 0.026], b: [0.08, 0.56, 0.3, 0.32, 0.4, 0.33, 0.078, 0.034, 0.026], ear: [0.09, 0.04, 0.35], tail: [0.63, 0.44, 0.36, 0.7, 0.048], coat: ['#6f6b64', '#a79d8c', '#d3cbbb'], mane: 0.5 },
  dog: { cell: 0.0155, chest: [0.5, -0.22, 0.11, 0.16, 0.19], belly: [0.52, 0.03, 0.092, 0.115, 0.24], rump: [0.51, 0.26, 0.1, 0.13, 0.155], neck: [0.57, -0.32, 0.085], head: [0.7, -0.45, 0.076], nose: [0.65, -0.65, 0.03], f: [0.07, 0.45, -0.24, 0.25, -0.23, -0.25, 0.05, 0.027, 0.023], b: [0.07, 0.47, 0.26, 0.27, 0.34, 0.28, 0.065, 0.029, 0.023], ear: [0.075, 0.034, 0.9], tail: [0.55, 0.38, 0.72, 0.55, 0.024], coat: ['#7a5630', '#2c241d', '#b59a76'] },
  fox: { cell: 0.012, chest: [0.34, -0.17, 0.068, 0.1, 0.13], belly: [0.35, 0.02, 0.063, 0.08, 0.17], rump: [0.345, 0.18, 0.068, 0.09, 0.11], neck: [0.39, -0.23, 0.06], head: [0.47, -0.32, 0.056], nose: [0.43, -0.48, 0.017], f: [0.045, 0.3, -0.18, 0.16, -0.175, -0.19, 0.032, 0.018, 0.015], b: [0.045, 0.31, 0.18, 0.18, 0.24, 0.2, 0.043, 0.019, 0.015], ear: [0.078, 0.033, 0.25], tail: [0.36, 0.26, 0.2, 0.6, 0.05], coat: ['#a4521f', '#c4702f', '#e6ddcd'], mane: 0.4 },
  bear: { cell: 0.028, chest: [0.82, -0.42, 0.26, 0.33, 0.4], belly: [0.78, 0.05, 0.27, 0.31, 0.46], rump: [0.8, 0.5, 0.26, 0.33, 0.34], neck: [0.9, -0.68, 0.22], head: [0.99, -0.98, 0.165], nose: [0.85, -1.33, 0.058], f: [0.17, 0.68, -0.46, 0.34, -0.46, -0.48, 0.135, 0.088, 0.078], b: [0.17, 0.7, 0.54, 0.36, 0.6, 0.52, 0.16, 0.092, 0.08], ear: [0.08, 0.055, 0.8], tail: [0.92, 0.8, 0.84, 0.86, 0.05], coat: ['#40291a', '#5f4228', '#2a1e17'], mane: 0.6 },
  moose: { cell: 0.027, chest: [1.43, -0.45, 0.22, 0.33, 0.36], belly: [1.4, 0.05, 0.21, 0.27, 0.46], rump: [1.4, 0.52, 0.21, 0.28, 0.32], neck: [1.55, -0.68, 0.17], head: [1.74, -1.0, 0.118], nose: [1.45, -1.44, 0.092], f: [0.14, 1.27, -0.5, 0.68, -0.5, -0.5, 0.1, 0.045, 0.034], b: [0.14, 1.3, 0.55, 0.72, 0.66, 0.56, 0.135, 0.048, 0.036], ear: [0.17, 0.055, 1.1], tail: [1.5, 0.82, 1.4, 0.87, 0.035], coat: ['#3b2b20', '#54402e', '#8f8068'], hoof: 1, mane: 0.6 },
  horse: { cell: 0.026, chest: [1.08, -0.45, 0.205, 0.28, 0.34], belly: [1.05, 0.05, 0.215, 0.27, 0.46], rump: [1.09, 0.52, 0.215, 0.275, 0.32], neck: [1.2, -0.64, 0.155], head: [1.58, -0.95, 0.105], nose: [1.24, -1.28, 0.062], f: [0.12, 0.96, -0.5, 0.5, -0.5, -0.5, 0.095, 0.042, 0.035], b: [0.12, 1.0, 0.55, 0.54, 0.65, 0.57, 0.13, 0.046, 0.036], ear: [0.105, 0.036, 0.25], tail: [1.22, 0.82, 0.55, 0.96, 0.045], coat: ['#a3763f', '#bd9358', '#e3d3ae'], hoof: 1 },
  hare: { cell: 0.0095, chest: [0.15, -0.09, 0.055, 0.07, 0.085], belly: [0.16, 0.0, 0.06, 0.078, 0.11], rump: [0.155, 0.09, 0.07, 0.09, 0.095], neck: [0.19, -0.13, 0.042], head: [0.235, -0.165, 0.04], nose: [0.215, -0.225, 0.018], f: [0.03, 0.12, -0.1, 0.06, -0.1, -0.12, 0.022, 0.013, 0.011], b: [0.045, 0.13, 0.1, 0.05, 0.16, 0.06, 0.045, 0.017, 0.014], ear: [0.125, 0.019, 0.12], tail: [0.18, 0.18, 0.19, 0.2, 0.024], coat: ['#8a7354', '#b5a184', '#e9e2d2'] },
  cow: { cell: 0.027, chest: [1.02, -0.45, 0.25, 0.34, 0.38], belly: [0.98, 0.05, 0.285, 0.34, 0.48], rump: [1.04, 0.55, 0.245, 0.3, 0.3], neck: [1.14, -0.72, 0.18], head: [1.33, -1.0, 0.125], nose: [1.14, -1.32, 0.078], f: [0.15, 0.85, -0.5, 0.42, -0.5, -0.5, 0.105, 0.055, 0.042], b: [0.16, 0.9, 0.58, 0.46, 0.67, 0.6, 0.14, 0.06, 0.044], ear: [0.15, 0.055, 1.5], tail: [1.2, 0.83, 0.55, 0.88, 0.022], coat: ['#d9d3c6', '#3a2c24', '#e8e2d6'], hoof: 1 },
};
/** Та сама тварина, у k разів більша, з власними поправками. */
const grow = (F, k, o) => ({ ...Object.fromEntries(Object.entries(F).map(([n, v]) => [n, n === 'cell' ? v * k : Array.isArray(v) && n !== 'coat' ? v.map((q, i) => (n === 'ear' && i === 2 ? q : q * k)) : v])), ...o });
/*
 * Мутовані звірі. like: чиї звички й барви за основу; twin: [поворот голів убік, зсув] для двох голів; hump: горб [y, z, rx, ry, rz];
 * sore: скільки облізлої шкіри (0..1), blind: без очей, bone: колір наростів чи рогів, що світяться.
 */
Object.assign(FORM, {
  twinwolf: grow(FORM.wolf, 1.13, { like: 'wolf', twin: [0.44, 0.07], sore: 0.5, chest: [0.68, -0.28, 0.185, 0.225, 0.25], coat: ['#4b4642', '#77695c', '#a3968a'] }),
  blindboar: grow(FORM.boar, 1.14, { like: 'boar', blind: true, sore: 0.7, hump: [0.98, -0.22, 0.17, 0.16, 0.36], coat: ['#4d3d35', '#6e5447', '#3a2c26'] }),
  glowdeer: { ...FORM.deer, like: 'deer', sore: 0.12, coat: ['#6d7468', '#9aa392', '#d3dacb'] },
  ratwolf: { cell: 0.012, chest: [0.25, -0.14, 0.075, 0.095, 0.13], belly: [0.26, 0.02, 0.085, 0.1, 0.19], rump: [0.265, 0.17, 0.09, 0.11, 0.13], neck: [0.29, -0.2, 0.065], head: [0.33, -0.31, 0.064], nose: [0.275, -0.52, 0.017], f: [0.055, 0.2, -0.16, 0.1, -0.155, -0.18, 0.032, 0.018, 0.017], b: [0.065, 0.22, 0.16, 0.13, 0.24, 0.17, 0.052, 0.02, 0.018], ear: [0.055, 0.045, 0.75], tail: [0.27, 0.27, 0.07, 0.72, 0.017], coat: ['#4a4038', '#6d5c50', '#a07a70'], like: 'rat', sore: 0.55, mane: 0.5 },
  humpbear: grow(FORM.bear, 1.13, { like: 'bear', sore: 0.65, hump: [1.32, -0.3, 0.3, 0.3, 0.42], head: [1.02, -1.1, 0.185], nose: [0.84, -1.46, 0.064], coat: ['#33261f', '#53402f', '#211a16'] }),
  quilldog: grow(FORM.dog, 1.06, { like: 'dog', sore: 0.3, hump: [0.62, -0.16, 0.1, 0.09, 0.2], coat: ['#54493c', '#2a2620', '#8d7f69'], mane: 0.4 }),
});
const memo = {}, C = (c) => new THREE.Color(c);

function shape(F) {
  const { chest, belly, rump, neck, head, nose, f, b, ear, tail, twin, hump } = F, [cs, sn] = twin ? [Math.cos(twin[0]), Math.sin(twin[0])] : [1, 0], leg = (x, y, z, [lx, y0, z0, y1, z1, z2, r0, r1, r2]) => {
    const ax = Math.abs(x); return Math.min(smin(capsule(ax, y, z, [lx * 0.85, y0, z0], [lx, y1, z1], r0, r1), capsule(ax, y, z, [lx, y1, z1], [lx, r2 * 1.8, z2], r1 * 0.95, r2), r1 * 0.8), ellipsoid(ax, y, z, [lx, r2 * 0.9, z2 - r2 * 0.5], [r2 * 1.25, r2 * 1.05, r2 * 1.7]));
  };
  const e = (x, y, z, [cy, cz, rx, ry, rz]) => ellipsoid(x, y, z, [0, cy, cz], [rx, ry, rz]), K = belly[2];
  /** Шия з головою, приєднані до тіла d. */
  const skull = (d, x, y, z) => {
    d = smin(d, capsule(x, y, z, [0, neck[0], neck[1]], [0, head[0], head[1]], neck[2], head[2] * 0.82), K * 0.6);
    let h = smin(ellipsoid(x, y, z, [0, head[0], head[1]], [head[2] * 0.86, head[2] * 1.05, head[2] * 1.15]), capsule(x, y, z, [0, head[0] * 0.72 + nose[0] * 0.28, head[1] * 0.72 + nose[1] * 0.28], [0, nose[0], nose[1]], head[2] * 0.62, nose[2]), head[2] * 0.6);
    const ax = Math.abs(x), ez = lerp(head[1], nose[1], 0.3), ey = lerp(head[0], nose[0], 0.3) + head[2] * 0.42;
    h = smin(h, capsule(ax, y, z, [head[2] * 0.4, ey + head[2] * 0.2, ez + head[2] * 0.2], [head[2] * 0.62, ey + head[2] * 0.12, ez - head[2] * 0.05], head[2] * 0.16), head[2] * 0.3); // надбрівʼя
    h = smax(h, -ellipsoid(ax, y, z, [nose[2] * 0.5, nose[0] + nose[2] * 0.3, nose[1] - nose[2] * 0.95], [nose[2] * 0.22, nose[2] * 0.3, nose[2] * 0.4]), nose[2] * 0.2); // ніздрі
    const my = lerp(head[0], nose[0], 0.8) - nose[2] * 0.42; h = smax(h, -Math.max(Math.abs(y - my - (z - nose[1]) * -0.1) - nose[2] * 0.07, z - lerp(head[1], nose[1], 0.55), -(h + nose[2] * 0.22)), nose[2] * 0.12);
    d = smin(d, h, head[2] * 0.5);
    const a = [head[2] * 0.55, head[0] + head[2] * 0.75, head[1] + head[2] * 0.35], [el, er, es] = ear, tip = [a[0] + el * Math.min(1, es) * 0.85, a[1] + el * (es > 1.2 ? 0.05 : 1 - es * 0.45), a[2] + el * 0.25];
    const back = capsule(ax, y, z, a, [(a[0] + tip[0]) / 2, (a[1] + tip[1]) / 2, (a[2] + tip[2]) / 2], er * 0.5, er * 0.62), top = capsule(ax, y, z, [(a[0] + tip[0]) / 2, (a[1] + tip[1]) / 2, (a[2] + tip[2]) / 2], tip, er * 0.62, er * 0.16);
    d = smin(d, smax(Math.min(back, top), -capsule(ax, y, z, [a[0] + er * 0.1, a[1] + er * 0.4, a[2] - er * 0.65], [tip[0], tip[1], tip[2] - er * 0.55], er * 0.42, er * 0.1), er * 0.2), er * 0.35);
    return d;
  };
  return (x, y, z) => {
    let d = smin(smin(e(x, y, z, chest), e(x, y, z, belly), K * 0.9), e(x, y, z, rump), K * 0.9); if (hump) d = smin(d, e(x, y, z, hump), K * 0.6);
    if (twin) { const px = Math.abs(x) - twin[1], pz = z - neck[1]; d = skull(d, px * cs + pz * sn, y, pz * cs - px * sn + neck[1]); } else d = skull(d, x, y, z);
    d = smin(d, smin(leg(x, y, z, f), leg(x, y, z, b), 0.01), K * 0.45);
    d = smin(d, capsule(x, y, z, [0, tail[0], tail[1]], [0, tail[2], tail[3]], tail[4], tail[4] * 0.8), tail[4] * 0.8);
    if (F.coat[0] === '#a3763f') d = smin(d, capsule(x * 1.8, y, z, [0, neck[0] + 0.17, neck[1] + 0.12], [0, head[0] + 0.12, head[1] + 0.09], 0.05, 0.045), 0.03); // стояча грива
    if (F.coat[0] === '#3b2b20') d = smin(smin(d, ellipsoid(x, y, z, [0, chest[0] + 0.28, chest[1] - 0.02], [0.07, 0.14, 0.3]), 0.14), capsule(x, y, z, [0, head[0] - 0.12, head[1] - 0.02], [0, head[0] - 0.36, head[1] + 0.03], 0.045, 0.018), 0.06); // горб і борідка лося
    if (F.hoof === 1 && F.mane === 1) d = smin(d, ellipsoid(x, y, z, [0, chest[0] + chest[3] * 0.85, chest[1] + 0.05], [0.05, 0.1, 0.36]), 0.12);
    return d + (noise2(x * 2 / K + z * 2.6 / K, y * 2.4 / K + 7, 3) - 0.5) * F.cell * (F.mane ? 0.9 : 0.4);
  };
}
function paint(F, type) {
  const sore = F.sore ?? 0, flesh = C('#6b423b'), pale = C('#8c7667');
  const [A, B2, U] = F.coat.map(C), dark = C('#1a1613'), nose = C(type === 'boar' ? '#6a4a40' : type === 'cow' ? '#a87f72' : type === 'horse' ? '#4a3f38' : '#1f1a18'), hoof = C('#221c17');
  const nz = (z) => z < -0.2;
  return (x, y, z, c, nx, ny) => {
    const n = noise2(x * 40 + z * 18, y * 40 + z * 30, 5), big = noise2(x * 4.2 + 3 + z * 2.6, y * 3.4 + z * 1.4, 9), low = clamp((F.belly[0] - F.belly[3] * 0.45 - y) / (F.belly[3] * 0.5), 0, 1) * clamp(-ny * 1.4 + 0.2, 0, 1);
    if (type === 'cow') c.copy(big > 0.52 ? B2 : A); else c.copy(A).lerp(B2, clamp(big * 0.5 + (type === 'wolf' ? clamp((F.rump[0] + 0.02 - y) * 5, 0, 0.8) : 0.05), 0, 1)).lerp(U, low * 0.8);
    if (type === 'deer') { if (z > 0.55 && y > 0.8) c.lerp(U, 0.8); if (z < -0.7 && y < F.head[0] - 0.02) c.lerp(U, 0.35); }
    if (type === 'hare' && z > 0.15 && y > 0.15) c.lerp(U, 0.8);
    if (type === 'wolf' && z < -0.6 && y < 0.78) c.lerp(U, 0.6);
    if (type === 'fox') { if (z > 0.48) c.copy(U); else if (z < -0.36 && y < 0.445) c.lerp(U, 0.85); else if (z < -0.12 && y < 0.36 && nz(z)) c.lerp(U, 0.7); }
    if (type === 'dog' && (z < -0.56 || (y < 0.42 && y > 0.3))) c.lerp(U, 0.5); if (type === 'moose' && y < 0.95) c.lerp(U, clamp((0.95 - y) * 3, 0, 0.85));
    if (type === 'horse') { const nk = clamp((z - F.neck[1]) / (F.head[1] - F.neck[1]), -0.4, 1.3); if (z < -0.5 && y > F.neck[0] + (F.head[0] - F.neck[0]) * nk + 0.135 && Math.abs(x) < 0.045) c.lerp(dark, 0.9); if (z > 0.86) c.lerp(dark, 0.85); if (z < -1.14) c.lerp(U, 0.7); if (Math.abs(x) < 0.025 && y > 1.28 && z > -0.5) c.lerp(dark, 0.6); }
    if (sore) { const s1 = noise2(x * 9 + z * 5 + 11, y * 9 + z * 6, 21); const T = 0.78 - sore * 0.26; c.lerp(pale, clamp((s1 - T) * 9, 0, 0.75)); c.lerp(flesh, clamp((s1 - T - 0.09) * 9, 0, 0.8)); if (type === 'rat' && (z > F.tail[1] + 0.03 || z < F.nose[1] + 0.09)) c.lerp(pale, 0.8); } // облізла шкіра й виразки
    if (y < F.f[3] * 0.8) c.lerp(dark, { deer: 0.35, boar: 0.35, horse: 0.8, fox: 0.85, bear: 0.3 }[type] ?? 0.05); if (F.hoof && y < F.f[8] * 1.7) c.copy(hoof);
    if (z < F.nose[1] - F.nose[2] * 0.35) c.copy(nose);
    c.multiplyScalar(0.72 + n * 0.5);
  };
}
const fur = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 'diffuseColor.rgb *= .72 + .5 * pN(vec3(vObj.x * 190., vObj.y * 150., vObj.z * 38.));', '.003 * pN(vec3(vObj.x * 190., vObj.y * 150., vObj.z * 38.))');

/** Точка на шкурі: летимо з p напрямком d, доки не торкнемося тіла. */
const onSkin = (f, p, d) => { const q = [...p]; for (let i = 0; i < 40; i++) { const l = f(...q); if (l < 0.002) break; for (let k = 0; k < 3; k++) q[k] += d[k] * l * 0.75; } return q; };
/** Нарости на тулубі: голки, світні плями, пласти на хребті. */
function growths(type, F, form) {
  const out = [], Y = F.belly[0], up = new THREE.Vector3(0, 1, 0);
  if (type === 'quilldog') for (let i = 0; i < 74; i++) {
    const k = (i * 0.618) % 1, z = -0.34 + k * 0.58, a = ((i * 0.377) % 1 - 0.5) * 2.5, d = [Math.sin(a), Math.cos(a), 0], p = onSkin(form, [d[0] * 0.5, Y + d[1] * 0.5, z], [-d[0], -d[1], 0]), dir = new THREE.Vector3(d[0] * 0.75, d[1] * 0.72, 0.62 + k * 0.3).normalize(), len = 0.12 + ((i * 0.271) % 1) * 0.1 - Math.abs(a) * 0.03, at = (t) => new THREE.Vector3(...p).addScaledVector(dir, len * t).toArray(), Q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    for (const [t0, t1, r0, r1, c] of [[-0.1, 0.62, 0.0042, 0.0036, '#2a231c'], [0.6, 1, 0.0036, 0.0004, '#e2d8bc']]) { const g = cyl(r1, r0, len * (t1 - t0), 5); g.applyQuaternion(Q); out.push(P('matte', g, c, at((t0 + t1) / 2))); }
  }
  if (type === 'glowdeer') for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, z = -0.5 + ((i * 0.618) % 1) * 1.05, a = 0.35 + ((i * 0.377) % 1) * 1.1, p = onSkin(form, [s * Math.sin(a) * 0.7, Y + Math.cos(a) * 0.7, z], [-s * Math.sin(a), -Math.cos(a), 0]); out.push(P('glow', ball(0.0085 + (i % 4) * 0.0032, 2), '#a9dc72', p, [0, 0, 0], [0.55, 0.9, 1.1])); }
  if (type === 'blindboar' || type === 'humpbear') { const big = type === 'humpbear', n = big ? 26 : 17; for (let i = 0; i < n; i++) { const k = i / (n - 1), z = lerp(big ? -0.62 : -0.44, big ? 0.35 : 0.3, k), x = (((i * 0.618) % 1) - 0.5) * (big ? 0.42 : 0.26), p = onSkin(form, [x, 2, z], [0, -1, 0]); out.push(P('matte', ball((big ? 0.058 : 0.043) * (1.15 - Math.abs(k - 0.4) * 0.7), 1), ['#6d5a48', '#4c3d31', '#87735a'][i % 3], p, [i, i * 2, 0], [1, 0.55, 1.15])); if (big && i % 4 === 1) out.push(P('glow', ball(0.017, 2), '#d8a04a', [p[0] + 0.05, p[1] + 0.012, p[2]], [0, 0, 0], [1, 0.6, 1])); } }
  return out.length ? merge(out).translate(0, -Y, 0) : null;
}

const BONES = ['body', 'neck', 'head', 'fl', 'fl2', 'fr', 'fr2', 'bl', 'bl2', 'br', 'br2', 'tail'];
function build(type) {
  if (memo[type]) return memo[type];
  const F = FORM[type], kind = F.like ?? type, S = SPECIES[type], [fx, fy, fz, ky, kz] = F.f, [bx, by, bz, hy, hz] = F.b;
  const at = { body: [0, F.belly[0], 0], neck: [0, F.neck[0], F.neck[1]], head: [0, F.head[0], F.head[1]], fl: [-fx, fy, fz], fl2: [-fx, ky, kz], fr: [fx, fy, fz], fr2: [fx, ky, kz], bl: [-bx, by, bz], bl2: [-bx, hy, hz], br: [bx, by, bz], br2: [bx, hy, hz], tail: [0, F.tail[0], F.tail[1]] };
  const W = Math.max(F.chest[2] + 0.1, F.head[2] + F.ear[0] + 0.05) + (F.twin ? 0.22 : 0), form = shape(F), g = mesh(form, [-W, -0.02, F.nose[1] - 0.08], [W, Math.max(F.head[0] + F.head[2] + F.ear[0] + 0.06, F.hump ? F.hump[0] + F.hump[3] + 0.05 : 0), Math.max(F.rump[1] + F.rump[4], F.tail[3]) + 0.09], F.cell, paint(F, kind));
  const q = g.attributes.position, n = q.count, I = new Uint16Array(n * 4), WT = new Float32Array(n * 4), id = (b) => BONES.indexOf(b);
  for (let i = 0; i < n; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), s = x < 0 ? 'l' : 'r', w = {}, put = (a, b, t) => { t = clamp(t, 0, 1); w[a] = (w[a] ?? 0) + 1 - t; w[b] = (w[b] ?? 0) + t; };
    const front = z < (fz + bz) / 2, [, ly, , ky2, , , r0, r1] = front ? F.f : F.b, L = (front ? 'f' : 'b') + s, dn = (z - F.neck[1]) * (F.head[1] - F.neck[1]) + (y - F.neck[0]) * (F.head[0] - F.neck[0]), nl = (F.head[1] - F.neck[1]) ** 2 + (F.head[0] - F.neck[0]) ** 2, t = dn / nl;
    if (t > 0 && y > F.f[1] * 0.8 && z < F.neck[1] + F.neck[2]) { if (t < 0.75) put('body', 'neck', t / 0.35); else put('neck', 'head', (t - 0.75) / 0.25); }
    else if (z > F.tail[1] + F.tail[4] * 0.5 && y > Math.min(by * 0.55, F.tail[2] - F.tail[4] * 2) && Math.abs(x) < F.tail[4] * 1.7) put('body', 'tail', 1);
    else if (y < ly) { if (y > ky2 + r1) { const lz = lerp(front ? F.f[2] : F.b[2], front ? F.f[4] : F.b[4], clamp((ly - y) / (ly - ky2), 0, 1)), low = F.belly[0] - F.belly[3] * 1.06; put('body', L, clamp((ly - y) / (r0 * 1.5), 0, 1) * (y < low ? 1 : clamp((r0 * 1.7 - Math.abs(z - lz)) / (r0 * 0.6), 0, 1) * clamp((Math.abs(x) - (front ? F.f[0] : F.b[0]) + r0 * 1.3) / (r0 * 0.6), 0, 1))); } else put(L, `${L}2`, (ky2 + r1 - y) / (r1 * 2)); } else put('body', 'body', 0);
    Object.entries(w).filter((e) => e[1] > 0).slice(0, 4).forEach(([b, v], k) => { I[i * 4 + k] = id(b); WT[i * 4 + k] = v; });
    const sum = WT[i * 4] + WT[i * 4 + 1] + WT[i * 4 + 2] + WT[i * 4 + 3]; for (let k = 0; k < 4; k++) WT[i * 4 + k] /= sum || 1;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(WT, 4));
  // Очі, роги, ікла
  const H = F.head, N = F.nose, ez = lerp(H[1], N[1], 0.3), ey = lerp(H[0], N[0], 0.3) + H[2] * 0.42, ex = [], r = H[2] * (type === 'hare' ? 0.2 : kind === 'rat' ? 0.16 : 0.13), glows = type === 'glowdeer';
  for (const s of [-1, 1]) {
    if (F.blind) ex.push(P('matte', ball(r * 1.5, 2), '#7d4a40', [s * H[2] * 0.62, ey, ez], [0, 0, 0], [0.5, 0.45, 1.3])); else ex.push(P('glass', ball(r * 1.06), '#201812', [s * H[2] * 0.6, ey, ez]), P('matte', ball(r), F.sore ? (kind === 'deer' ? '#dff7b0' : '#c9a23a') : kind === 'wolf' ? '#a8761e' : '#1a100a', [s * H[2] * 0.6, ey, ez]), P('matte', ball(r * 0.45), '#050403', [s * (H[2] * 0.6 + r * 0.68), ey, ez - r * 0.25]));
    if (kind === 'deer') { const B = [[0.03, 1.56, -0.76], [0.13, 1.74, -0.68], [0.24, 1.96, -0.7], [0.25, 2.15, -0.84]], limb = (a, b2, r0, r1) => { const A = new THREE.Vector3(a[0] * s, a[1], a[2]), E = new THREE.Vector3(b2[0] * s, b2[1], b2[2]), d = E.clone().sub(A), c = cyl(r1, r0, d.length(), 9); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); ex.push(P(glows ? 'glow' : 'matte', c, glows ? '#8fbf62' : '#8c7350', A.add(E).multiplyScalar(0.5).toArray()), P(glows ? 'glow' : 'matte', ball(r1 * (glows ? 1.5 : 1.04), 1), glows ? '#d8ff9a' : '#a99068', E.toArray())); }; limb(B[0], B[1], 0.021, 0.018); limb(B[1], B[2], 0.018, 0.013); limb(B[2], B[3], 0.013, 0.005); limb(B[0], [0.07, 1.66, -0.93], 0.014, 0.004); limb(B[1], [0.15, 1.83, -0.88], 0.013, 0.004); limb(B[2], [0.33, 2.1, -0.6], 0.011, 0.004); if (glows) { limb(B[1], [0.02, 1.95, -0.56], 0.013, 0.004); limb(B[2], [0.12, 2.17, -0.62], 0.011, 0.004); limb(B[2], [0.4, 1.9, -0.82], 0.01, 0.003); } }
    if (type === 'moose') { const at = (x, y, z) => [s * x, y, z]; ex.push(P('matte', cyl(0.026, 0.03, 0.24, 10), '#7d6647', at(0.17, 1.86, -0.93), [0, 0, -s * 1.25]), P('matte', ball(0.17, 3), '#8c7552', at(0.42, 1.99, -0.88), [0.25, 0, s * 0.42], [1.2, 0.16, 1]));
      for (let i = 0; i < 7; i++) { const a = -1.5 + i * 0.5; ex.push(P('matte', new THREE.ConeGeometry(0.021, 0.17, 8), '#a9926b', at(0.42 + Math.cos(a) * 0.23, 2.04 + Math.cos(a) * 0.09, -0.88 + Math.sin(a) * 0.19), [Math.sin(a) * 1.1, 0, -s * Math.cos(a) * 0.95])); } }
    if (kind === 'boar') { const k = F.blind ? 1.14 : 1; ex.push(P('matte', new THREE.ConeGeometry(0.014 * k * k, 0.1 * k * k * k, 9), '#ddd3b8', [s * 0.062 * k, 0.415 * k, -0.84 * k], [-0.25, 0, -s * 0.45])); if (F.blind) ex.push(P('matte', new THREE.ConeGeometry(0.012, 0.085, 8), '#c9bd9c', [s * 0.092, 0.5, -0.86], [-0.5, 0, -s * 0.7])); }
    if (kind === 'rat') ex.push(P('matte', box(0.0085, 0.03, 0.006, 0.002), '#d9c27a', [s * 0.0055, 0.25, -0.519], [0.15, 0, 0]));
    if (type === 'cow') ex.push(P('matte', new THREE.ConeGeometry(0.028, 0.2, 10), '#cbbd9c', [s * 0.15, 1.52, -0.93], [0.25, 0, -s * 0.75]));
  }
  if (F.twin) { const side = (k) => ex.map((q) => q.clone().translate(0, 0, -F.neck[1]).rotateY(-k * F.twin[0]).translate(k * F.twin[1], 0, F.neck[1])); return (memo[type] = { g, at, extra: merge([...side(1), ...side(-1)]).translate(0, -H[0], -H[1]), udder: null, F, S }); }
  const grown = growths(type, F, form); if (F.blind) for (let i = 0; i < 15; i++) { const a = i * 2.4, q = 0.026 * Math.sqrt(i), hit = onSkin(form, [Math.cos(a) * q, 0.95, lerp(H[1], N[1], 0.12) + Math.sin(a) * q * 1.6], [0, -1, 0]); ex.push(P('matte', ball(0.036 - i * 0.0011, 1), ['#8a775c', '#5d4b3a', '#a08c6c'][i % 3], hit, [i, a, 0], [1, 0.62, 1])); }
  if (type === 'cow') ex.push(P('matte', ball(0.13), '#c79a8c', [0, 0.66, 0.42], [0, 0, 0], [1, 0.72, 1.1]), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => P('matte', cyl(0.016, 0.012, 0.07, 8), '#b98577', [s * 0.05, 0.56, 0.42 + k * 0.06]))));
  const extra = merge(ex.slice(0, type === 'cow' ? -5 : undefined)).translate(0, -H[0], -H[1]), udder = type === 'cow' ? merge(ex.slice(-5)).translate(0, -F.belly[0], 0) : grown;
  return (memo[type] = { g, at, extra, udder, F, S });
}
const PARENT = { neck: 'body', head: 'neck', fl2: 'fl', fr2: 'fr', bl2: 'bl', br2: 'br' };

function chickenGeo() {
  return memo.hen ??= (() => {
    const A = C('#a5562c'), W = C('#d9a05c'), D = C('#2b2422'), R = C('#b3241c'), skin = (x, y, z) => { let d = smin(ellipsoid(x, y, z, [0, 0.2, 0.01], [0.075, 0.08, 0.11]), capsule(x, y, z, [0, 0.23, -0.07], [0, 0.345, -0.1], 0.047, 0.027), 0.05); d = smin(d, ellipsoid(x, y, z, [0, 0.36, -0.107], [0.026, 0.028, 0.031]), 0.02); d = smin(d, ellipsoid(x, y, z, [0, 0.275, 0.12], [0.026, 0.085, 0.05]), 0.05); d = smin(d, ellipsoid(Math.abs(x), y, z, [0.07, 0.2, 0.015], [0.018, 0.052, 0.085]), 0.008); return d + (noise2(x * 90 + z * 60, y * 90, 3) - 0.5) * 0.006; };
    const g = mesh(skin, [-0.12, 0.09, -0.17], [0.12, 0.41, 0.2], 0.0085, (x, y, z, c) => { const n = noise2(x * 110 + z * 60, y * 110, 4); c.copy(A).lerp(W, clamp((y - 0.24) * 4 * (z < 0 ? 1 : 0), 0, 0.7)); if (z > 0.1 && y > 0.24) c.lerp(D, 0.85); c.multiplyScalar(0.62 + n * 0.75); });
    const ex = merge([P('matte', new THREE.ConeGeometry(0.0095, 0.03, 7), '#d3a13a', [0, 0.355, -0.148], [-Math.PI / 2, 0, 0]), ...[0, 1, 2, 3].map((i) => P('matte', ball(0.0095, 1), R, [0, 0.392 - Math.abs(i - 1.2) * 0.004, -0.128 + i * 0.013], [0, 0, 0], [0.35, 1.3, 0.8])), P('matte', ball(0.009, 1), R, [0, 0.33, -0.134], [0, 0, 0], [0.6, 1.5, 0.6]), ...[-1, 1].map((s) => P('matte', ball(0.0045, 1), '#120c08', [s * 0.024, 0.366, -0.116]))]);
    const leg = merge([P('matte', cyl(0.006, 0.0055, 0.13, 6), '#c39334', [0, -0.065, 0]), ...[-0.5, 0, 0.5, Math.PI].map((a) => P('matte', cyl(0.004, 0.0025, 0.045, 5), '#c39334', [-Math.sin(a) * 0.02, -0.13, -Math.cos(a) * 0.02], [-Math.PI / 2, a, 0, 'YXZ']))]);
    return { g, ex, leg };
  })();
}

/** Який готовий звір стоїть за видом: олениць більше, ніж оленів; серед курей трапляється півень. */
const guise = (type, seed) => (type === 'deer' && seed > 0.45 ? 'doe' : type === 'chicken' && seed > 0.82 ? 'rooster' : type);
/** Готовий звір із public/animals. */
class Ready {
  constructor(type, name) {
    const M = breed(name); this.type = type; this.M = M; this.root = new THREE.Group(); this.b = {}; const at = {}, list = M.bones.map(({ n, up, at: p }) => { const b = new THREE.Bone(), o = up ? at[up] : [0, 0, 0]; at[n] = p; b.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); this.b[n] = b; (up ? this.b[up] : this.root).add(b); return b; });
    this.home = list[0].position.clone(); this.list = list; this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(list); for (const { g, m, mat } of hide(name)) { const q = new THREE.SkinnedMesh(g, m); q.castShadow = mat !== 'eye'; q.receiveShadow = true; q.frustumCulled = false; this.root.add(q); q.bind(this.skeleton); }
    this.go = new Trotter(name); this.look = 0; this.lift = 0; this.side = null;
  }
  dispose() { this.skeleton.dispose(); }
  pose(a, dt, t) {
    const S = SPECIES[a.type], G = this.go, C = this.M.clips, dead = a.state === 'dead', b = this.b;
    if (dead) G.play('die', dt, { loop: false, fade: 0.12, at: a.dead }); else if (a.bite > 0 && C.attack) G.play('attack', dt, { loop: false, fade: 0.08, at: (0.35 - a.bite) * 1.25 + 0.12 });
    else if (a.pace > 0.12) G.stride(a.pace, dt); else if (a.bend) G.play('eat', dt, { fade: 0.7, start: a.seed * 3 }); else G.play('idle', dt, { fade: 0.4, start: a.seed * 9 });
    const P = G.now; this.list[0].position.set(this.home.x + P[0], this.home.y + P[1], this.home.z + P[2]); for (let q = 0; q < this.list.length; q++) this.list[q].quaternion.fromArray(P, 3 + q * 4);
    this.root.scale.x = Math.abs(this.root.scale.x) * (dead && a.seed > 0.5 ? -1 : 1); if (dead) return;
    // Поверх руху: озирається, насторожившись, піднімає голову
    const run = clamp((a.pace - S.walk * 1.6) / (S.run * 0.6), 0, 1), k = Math.min(1, dt * 4); this.look += ((a.bend || a.state === 'attack' ? 0 : Math.sin(t * 0.6 + a.seed * 20) * Math.sin(t * 0.23 + a.seed * 7) * 0.75 * (1 - run)) - this.look) * k; this.lift += ((a.state === 'alert' ? 0.2 : 0) - this.lift) * k;
    for (const [n, w] of [['neck1', 0.35], ['neck2', 0.35], ['head', 0.5]]) if (b[n]) { b[n].quaternion.premultiply(Q.setFromAxisAngle(UPWARD, this.look * w)); if (n === 'neck1') b[n].quaternion.premultiply(Q.setFromAxisAngle(ASIDE, this.lift)); if (n === 'head') b[n].quaternion.premultiply(Q.setFromAxisAngle(ASIDE, -this.lift)); }
    for (const [n, o] of [['earL', 0], ['earR', 2]]) if (b[n]) b[n].quaternion.multiply(Q.setFromAxisAngle(ASIDE, Math.max(0, Math.sin(t * 1.7 + a.seed * 30 + o) - 0.93) * 4 * Math.sin(t * 40)));
  }
}
const Q = new THREE.Quaternion(), UPWARD = new THREE.Vector3(0, 1, 0), ASIDE = new THREE.Vector3(1, 0, 0);

/** Модель звіра: готова, якщо така є, інакше складена кодом (мутанти). */
export const makeAnimal = (type, seed = 0) => { const n = guise(type, seed); return breed(n) ? new Ready(type, n) : new AnimalModel(type); };

export class AnimalModel {
  constructor(type) {
    this.type = type; this.root = new THREE.Group(); this.phase = Math.random() * 6; const mk = (g, m, to) => { const q = new THREE.Mesh(g, m); q.castShadow = true; to.add(q); return q; };
    if (type === 'chicken') { const H = chickenGeo(); this.body = new THREE.Group(); this.root.add(this.body); mk(H.g, fur, this.body); mk(H.ex, MATS, this.body); this.legs = [-1, 1].map((s) => { const q = mk(H.leg, MATS, this.root); q.position.set(s * 0.032, 0.135, 0.01); return q; }); return; }
    const M = build(type); this.M = M; this.b = {};
    for (const n of BONES) { const b = new THREE.Bone(), o = PARENT[n] ? M.at[PARENT[n]] : n === 'body' ? [0, 0, 0] : M.at.body, p = M.at[n]; b.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); this.b[n] = b; if (n !== 'body') this.b[PARENT[n] ?? 'body'].add(b); }
    this.root.add(this.b.body); this.skin = new THREE.SkinnedMesh(M.g, fur); this.skin.castShadow = this.skin.receiveShadow = true; this.skin.frustumCulled = false; this.root.add(this.skin); this.root.updateMatrixWorld(true); this.skin.bind(new THREE.Skeleton(BONES.map((n) => this.b[n])));
    mk(M.extra, MATS, this.b.head); if (M.udder) mk(M.udder, MATS, this.b.body);
  }
  dispose() { this.skin?.skeleton.dispose(); }
  pose(a, dt, t) {
    const S = SPECIES[a.type], dead = a.state === 'dead', fall = dead ? clamp(a.dead / 0.6, 0, 1) ** 2 : 0, side = a.seed > 0.5 ? 1 : -1, run = clamp((a.pace - S.walk * 1.6) / (S.run * 0.6), 0, 1), amp = clamp(a.pace / Math.max(0.3, S.walk), 0, 1) * lerp(0.38, 0.85, run), big = S.h;
    this.phase += dt * (a.pace > 0.1 ? lerp(5.2, 15, run) / Math.sqrt(big / 0.9) : 0); const s = (o) => Math.sin(this.phase + o);
    if (a.type === 'chicken') { this.body.position.y = dead ? lerp(0, -0.1, fall) : Math.abs(s(0)) * amp * 0.012; this.body.rotation.set(dead ? 0 : a.bend * (Math.sin(t * 3 + a.seed * 9) > 0.1 ? -0.85 : -0.1), 0, dead ? fall * 1.5 * side : s(0) * amp * 0.09); this.body.position.z = 0; this.legs.forEach((q, i) => { q.rotation.x = dead ? 0.9 : s(i * Math.PI) * amp; q.visible = !dead; }); return; }
    const b = this.b, k = Math.min(1, dt * 6), to = (q, x, y = 0, z = 0) => { q.rotation.x += (x - q.rotation.x) * k; q.rotation.y += (y - q.rotation.y) * k; q.rotation.z += (z - q.rotation.z) * k; }, M = this.M;
    b.body.rotation.z = fall * 1.48 * side; b.body.position.y = lerp(M.at.body[1] + (run ? Math.max(0, s(0.6)) * 0.13 * run * big : Math.abs(s(0)) * 0.012), M.F.belly[2] * 0.92, fall); b.body.rotation.x = dead ? 0 : s(0.3) * 0.1 * run;
    if (dead) { for (const [n, x] of [['fl', 0.35], ['fr', 0.1], ['bl', -0.3], ['br', -0.05]]) { to(b[n], x); to(b[`${n}2`], n[0] === 'f' ? -0.3 : 0.35); } to(b.neck, -0.25, 0, 0); to(b.head, -0.2, 0, -side * 0.15); return; }
    // Крок навхрест, галоп парами
    const ph = { fl: lerp(0, 0, run), fr: lerp(Math.PI, 0.55, run), bl: lerp(Math.PI, 2.7, run), br: lerp(0, 3.2, run) };
    for (const n in ph) { const v = s(ph[n]), c = Math.cos(this.phase + ph[n]); b[n].rotation.x = v * amp; b[`${n}2`].rotation.x = n[0] === 'f' ? -Math.max(0, c) * amp * 1.35 : Math.max(0, c) * amp * 1.1 - Math.max(0, v) * 0.2 * amp; }
    const graze = a.bend ? { deer: -1.75, cow: -1.15, boar: -0.35, hare: -0.35, moose: -0.75, horse: -1.35, fox: -0.5 }[M.F.like ?? a.type] ?? 0 : 0, alert = a.state === 'alert' ? 1 : 0, look = Math.sin(t * 0.6 + a.seed * 20) * 0.3 * (1 - run) * (a.bend ? 0.3 : 1), bite = a.bite > 0 ? Math.sin((1 - a.bite / 0.35) * Math.PI) : 0;
    to(b.neck, graze + alert * 0.22 - run * 0.3 - (a.state === 'attack' ? 0.18 : 0), look); b.neck.rotation.x += bite * 0.3; to(b.head, (a.bend ? 0.55 + Math.sin(t * 5 + a.seed * 9) * 0.07 : 0) + run * 0.2, look * 0.7);
    to(b.tail, ['wolf', 'fox', 'dog', 'rat'].includes(M.F.like ?? a.type) ? run * 0.9 : 0, Math.sin(t * (a.type === 'cow' ? 2 : 4) + a.seed * 9) * 0.35);
  }
}

export class AnimalView {
  constructor(scene) { this.scene = scene; this.map = new Map(); for (const t of Object.keys(FORM)) if (breed(t)) hide(t); else build(t); for (const t of ['doe', 'rooster']) if (breed(t)) hide(t); }
  update(world, cam, dt, t) {
    const seen = new Set();
    for (const a of world.animals) {
      const d = Math.hypot(a.x - cam.x, a.z - cam.z); if (d > (a.type === 'hare' || a.type === 'chicken' ? 80 : 170)) continue;
      seen.add(a.id); let m = this.map.get(a.id); if (!m) { m = makeAnimal(a.type, a.seed); m.root.position.set(a.x, a.y, a.z); m.yaw = a.yaw; m.root.scale.setScalar(0.94 + a.seed * 0.12); this.map.set(a.id, m); this.scene.add(m.root); }
      const P0 = m.root.position, k = Math.min(1, dt * 18); P0.set(lerp(P0.x, a.x, k), lerp(P0.y, a.y, k), lerp(P0.z, a.z, k)); m.yaw += (((a.yaw - m.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI) * Math.min(1, dt * 12); m.root.rotation.y = m.yaw; setLevel(m.root, (m.lv = steady(d, m.lv))); m.root.visible = d < 12 || (a.x - cam.x) * (cam.fx ?? 0) + (a.z - cam.z) * (cam.fz ?? 0) > -d * 0.3; if (m.root.visible || a.state === 'dead') m.pose(a, dt, t);
      if (a.state === 'dead' && a.dead > ANIMALS.carcass - 10) P0.y -= (a.dead - ANIMALS.carcass + 10) * 0.05;
    }
    for (const [id, m] of this.map) if (!seen.has(id)) { this.scene.remove(m.root); m.dispose(); this.map.delete(id); }
  }
}
