import * as THREE from 'three';
import { capsule, ellipsoid, mesh, smax, smin } from './sdf.js';
import { clamp, noise2 } from '../sim/rng.js';

/*
 * Жіноче тіло: ті самі вершини чоловічого, пересунуті (кістки, одяг і жилети лишаються спільними), і зачіски.
 * Обличчя: вужча щелепа, менший ніс, без надбрівних дуг; очі й повіки на місці, інакше розійдуться з очними яблуками.
 */
const bump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** На скільки плечі вужчі: на стільки ж зсунуто й кістки рук. */
export const NARROW = 0.024;
/** vest: під твердим жилетом груди стиснуті. weights: ваги кісток із human.js, axes: осі рук і ніг. */
export function slender(src, weights, axes, vest) {
  const g = src.clone(), p = g.attributes.position, THIN = { arm: -0.17, fore: -0.15, leg: 0.02, shin: -0.09 };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x), s = x < 0 ? -1 : 1; let dx = 0, dz = 0;
    for (const [b, w] of weights(x, y)) {
      const n = b.replace(/[LR]$/, ''), A = axes[n];
      if (n === 'arm' || n === 'fore' || n === 'hand') dx -= s * NARROW * w;
      if (A) { const [a, e] = A, t = clamp(((ax - a[0]) * (e[0] - a[0]) + (y - a[1]) * (e[1] - a[1]) + (z - a[2]) * (e[2] - a[2])) / ((e[0] - a[0]) ** 2 + (e[1] - a[1]) ** 2 + (e[2] - a[2]) ** 2), 0, 1), k = THIN[n] * w * (n === 'leg' ? 1 - t * 1.6 : 1); dx += s * (ax - a[0] - (e[0] - a[0]) * t) * k; dz += (z - a[2] - (e[2] - a[2]) * t) * k; }
      else if (n === 'neck') { dx -= x * 0.14 * w; dz -= (z - 0.01) * 0.12 * w; }
      else if (n !== 'head' && n !== 'hand' && n !== 'foot') {
        const waist = bump(y, 1.13, 0.085), hip = bump(y, 0.93, 0.1), up = smooth(1.28, 1.44, y); dx += x * (hip * 0.05 - waist * 0.1 - up * 0.13) * w; dz += z * (hip * (z > 0 ? 0.12 : 0) - waist * 0.08 - up * 0.1) * w;
        if (z < 0) dz -= bump(y, 1.3 + Math.max(0, y - 1.3) * 0.2, 0.058) * bump(ax, 0.075, 0.052) * (vest ? 0.008 : 0.034) * w;
      }
    }
    p.setXYZ(i, x + dx, y, z + dz);
  }
  g.computeVertexNormals(); return g;
}
/** Очі трохи більші: і повіки, і яблука ростуть від тих самих центрів. */
const EYE = [0.0315, 0.099, -0.0735], WIDE = 0.15, eyes = (x, y, z) => { const c = Math.sign(x) * EYE[0], k = 1 + WIDE * (1 - smooth(0.017, 0.034, Math.hypot(x - c, y - EYE[1], z - EYE[2]))); return [c + (x - c) * k, EYE[1] + (y - EYE[1]) * k, EYE[2] + (z - EYE[2]) * k]; };
export function wideEyes(src) { const g = src.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...eyes(p.getX(i), p.getY(i), p.getZ(i))); return g; }
export function softFace(src) {
  const g = src.clone(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = eyes(p.getX(i), p.getY(i), p.getZ(i)), ax = Math.abs(x), low = 1 - smooth(0.0, 0.072, y), front = smooth(0.02, 0.06, -z), chin = bump(y, -0.008, 0.022) * front, nose = bump(y, 0.066, 0.02) * bump(ax, 0, 0.014) * smooth(0.088, 0.1, -z), brow = bump(y, 0.119, 0.011) * front * bump(ax, 0.026, 0.03), lips = bump(y, 0.034, 0.011) * bump(ax, 0, 0.018) * smooth(0.074, 0.084, -z), cheek = bump(y, 0.066, 0.018) * bump(ax, 0.045, 0.016) * front;
    p.setXYZ(i, x * (1 - low * 0.2) * (1 - nose * 0.24) + Math.sign(x) * cheek * 0.003, y + low * low * 0.011 + nose * 0.003, z + nose * 0.0075 + brow * 0.0026 - lips * 0.0036 + chin * 0.004);
  }
  g.computeVertexNormals(); return g;
}

const strand = (x, y, z) => noise2(Math.atan2(x, z + 0.02) * 24 + 40, y * 9 + 6, 5), oval = (x, z, rx, rz, cz) => (Math.hypot(x / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
/** Шапка волосся з прядками по боках обличчя; end: до якої висоти, back: наскільки довге ззаду. Проділ трохи збоку. */
const mane = (end, back, hat, fringe) => (x, y, z) => {
  const ax = Math.abs(x), k = strand(x, y, z), wave = Math.sin(y * 48 + ax * 20) * 0.0016;
  let d = ellipsoid(x, y, z, [0, 0.131, 0.016], hat ? [0.083, 0.094, 0.103] : [0.0865, 0.101, 0.109]);
  const low = end - (z > 0.02 ? back : 0) * (1 - clamp(ax / 0.12, 0, 1) * 0.4), side = Math.max(oval(x, z, 0.0875 + clamp(0.12 - y, 0, 0.12) * 0.09, 0.1 + clamp(0.1 - y, 0, 0.2) * 0.03, 0.02), y - 0.14, low - y); d = smin(d, side, 0.02);
  d += (k - 0.5) * 0.009 + wave; if (!hat) d += bump(x - 0.022, 0, 0.004) * smooth(0.2, 0.225, y) * 0.004 * (z < 0.05 ? 1 : 0);
  const faceEdge = 0.052 + clamp((0.09 - y) / 0.1, 0, 1) * 0.012, open = Math.max(ax - faceEdge - clamp((y - 0.1) * -0.05, 0, 0.01), y - (fringe ? 0.139 + strand(x, 0.1, z) * 0.008 : 0.176 - ax * ax * 9), z + 0.028); // обличчя відкрите
  d = smax(d, -open, 0.006); return Math.max(d, -smax(ellipsoid(x, y, z, [0, 0.127, 0.014], [0.072, 0.083, 0.092]), y - 0.13, 0.01) - 0.001, y < 0.09 ? -oval(x, z, 0.069, 0.076, 0.004) : -1);
};
/** Гладко зачесане назад: рівна лінія над чолом, скроні закрито, вуха видно. */
const sleek = (x, y, z) => { const ax = Math.abs(x), back = smooth(-0.03, 0.05, z), edge = 0.168 - ax * ax * 7 - back * 0.115, w = noise2(Math.atan2(x, y - 0.1) * 14 + 30, 4, 7); return smax(ellipsoid(x, y, z, [0, 0.129, 0.014], [0.0805, 0.0955, 0.1035]) + (w - 0.5) * 0.0036, Math.max(edge - y, -(Math.hypot(ax - 0.08, y - 0.083, z - 0.014) - 0.031)), 0.005); };
const LINE = { tail: [[0, 0.155, 0.112, 0.021], [0, 0.135, 0.15, 0.026], [0, 0.06, 0.163, 0.024], [0, -0.02, 0.152, 0.016], [0, -0.075, 0.14, 0.005]], low: [[0, 0.055, 0.092, 0.019], [0, 0.02, 0.115, 0.024], [0, -0.05, 0.118, 0.021], [0, -0.12, 0.112, 0.006]] };
const rope = (L) => (x, y, z) => { let d = 9; for (let i = 0; i < L.length - 1; i++) d = smin(d, capsule(x, y, z, L[i], L[i + 1], L[i][3], L[i + 1][3]), 0.012); return d + (noise2(x * 160 + 9, y * 12 + z * 20, 3) - 0.5) * 0.008; };
const plait = (x, y, z) => { let d = capsule(x, y, z, [0, 0.07, 0.088], [0, 0.03, 0.104], 0.018, 0.018); for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, r = 0.0175 - i * 0.00075; d = smin(d, ellipsoid(x, y, z, [s * 0.008, 0.035 - i * 0.017, 0.108 + Math.sin(i * 0.3) * 0.004], [r, 0.0165, r * 0.95]), 0.0035); } return smin(d, capsule(x, y, z, [0, -0.155, 0.108], [0, -0.19, 0.106], 0.009, 0.003), 0.004) + (noise2(x * 190, y * 90, 3) - 0.5) * 0.003; };
const knot = (x, y, z) => smin(ellipsoid(x, y, z, [0, 0.135, 0.128], [0.044, 0.042, 0.038]), capsule(x, y, z, [0, 0.12, 0.085], [0, 0.13, 0.115], 0.026, 0.026), 0.012) + Math.sin(Math.atan2(x, y - 0.135) * 3 + Math.hypot(x, y - 0.135) * 230) * 0.0022;
export const TRESS = ['tail', 'bob', 'plait', 'bun', 'long'];
/** Сітка зачіски на кістці голови; hat: під шапкою низько зібране. Базове волосся на черепі малює headGeo. */
export function tress(kind, color, hat, wild) {
  const H = new THREE.Color(color), BAND = new THREE.Color('#7a2f2c'); let f = { tail: rope(hat ? LINE.low : LINE.tail), plait, bun: hat ? (x, y, z) => knot(x, y + 0.075, z + 0.012) : knot, bob: mane(-0.005, 0, hat, 1), long: mane(-0.05, 0.09, hat) }[kind] ?? plait; if (hat && (kind === 'bob' || kind === 'long')) { const q = f; f = (x, y, z) => Math.max(q(x, y, z), y - 0.118); }
  if (!hat && !['bob', 'long'].includes(kind)) { const q = f; f = (x, y, z) => { const ax = Math.abs(x), w = strand(x, y, z); return Math.min(q(x, y, z), smin(sleek(x, y, z), smin(capsule(ax, y, z, [0.02, 0.187, -0.07], [0.066, 0.15, -0.05], 0.007, 0.0085), smin(capsule(ax, y, z, [0.066, 0.15, -0.05], [0.0785, 0.09, -0.037], 0.0085, 0.006), capsule(ax, y, z, [0.0785, 0.09, -0.037], [0.071, 0.022 + (x < 0 ? 0.014 : 0), -0.04], 0.006, 0.0014), 0.006), 0.006) + (w - 0.5) * 0.004, 0.006)); }; } // пасма біля обличчя
  if (wild) { const q = f; f = (x, y, z) => q(x, y, z) + (noise2(x * 55 + 3, y * 38 + z * 40, 8) - 0.42) * 0.016; }
  const tie = kind === 'tail' ? (hat ? 0.05 : null) : kind === 'plait' ? 0.05 : null;
  return mesh(f, [-0.125, -0.21, -0.115], [0.125, 0.245, 0.195], wild ? 0.0065 : 0.0046, (x, y, z, c) => { const n = kind === 'bob' || kind === 'long' ? strand(x, y, z) : noise2(x * 150 + 20, y * 14 + z * 22, 6); c.copy(H).multiplyScalar((wild ? 0.4 : 0.5) + n * 0.75 + noise2(x * 420, y * 50 + z * 60, 9) * 0.25); if (tie !== null && Math.abs(y - tie) < 0.007) c.copy(BAND); else if (kind === 'tail' && !hat && Math.abs(z - 0.121) < 0.006 && y > 0.12) c.copy(BAND); });
}
