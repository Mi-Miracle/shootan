import * as THREE from 'three';
import { capsule, ellipsoid, mesh, rbox, smax, smin } from './sdf.js';
import { P, ball, box, cap, cyl, detailed, lathe, merge, mergeGeometries, MATS, torus } from './parts.js';
import { clamp, hash2, lerp, noise2 } from '../sim/rng.js';
import { NARROW, slender } from './women.js';
import { GLOVES, RIGID, WEAR, camoAt, pattern } from './wardrobe.js';
import { Fit } from './fit.js';
import { camoOf, SOIL, clothOf, fabricOf, gearMats, stamp, wornOf } from './fabric.js';
import { bumpMap, clothMap, eyeCell, faceMap, hairMap, handJoints, heads, partGeo } from './people.js';

/*
 * Людина зростом ~1,78 м, дивиться в -z, стоїть у розслабленій позі: руки трохи відведені.
 * Тіло, одяг, обличчя, волосся й кисті: готові сітки з people.js (public/people, збирає tools/people/bake.py), тут вони фарбуються і збираються докупи.
 * Формулами лишилося те, чого там немає: каптур, поли плаща, маскхалат, мірки тулуба й голови для жилетів і масок.
 */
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
/** Штани: яка сітка, наскільки ширші. */
const LEGS = { slim: ['slim', 0], pants: ['pants', 0], cargo: ['cargo', 0.002], wide: ['cargo', 0.009], shorts: ['shorts', 0.002] };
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
 * curl рядком: 'g0.015' охоплює круглий держак такого радіуса (пальці лягають на нього, великий назустріч), 't0.015' так само, але вказівний на спуску.
 */
export const PALM = 0.0145; // від осі кисті до поверхні долоні
function graspBones(how) {
  const r = +how.slice(1), cx = -PALM - r, cy = -0.082, F = [], gap = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = clamp(((cx - a[0]) * x + (cy - a[1]) * y) / (x * x + y * y), 0, 1); return Math.hypot(a[0] + x * t - cx, a[1] + y * t - cy); };
  for (let i = 0; i < 4; i++) {
    const len = [0.0375, 0.0415, 0.0385, 0.0305][i], w = [0.0088, 0.0091, 0.0086, 0.0077][i], joints = [], free = how[0] === 't' && i === 0 ? [0.2, 0.62, 1.0] : null; let a = [0, [-0.0835, -0.088, -0.0855, -0.079][i], [-0.0285, -0.0095, 0.0095, 0.0272][i]], ang = -0.15;
    for (let j = 0; j < 3; j++) {
      const l = len * [1, 0.68, 0.53][j], end = (q) => [a[0] - Math.sin(q) * l, a[1] - Math.cos(q) * l, a[2]], from = ang, fit = r + w * [1, 0.93, 0.85][j] * 0.94;
      if (free) ang = free[j]; else for (let q = from; q <= from + [1.5, 1.75, 1.3][j]; q += 0.02) { const b = end(q); if (gap(a, b) < fit || (j && b[0] > -0.02)) break; ang = q; }
      const b = end(ang); joints.push([a, b, w * [1, 0.93, 0.85][j], w * [0.93, 0.85, 0.74][j], ang]); a = b;
    }
    F.push(joints);
  }
  // великий палець обходить держак з іншого боку, поруч із вказівним
  const R = r + 0.0095, t1 = [-0.019, -0.05, -0.044], at = (f, z) => [cx + Math.cos(f) * R, cy + Math.sin(f) * R, z], f1 = Math.atan2(t1[1] - cy, t1[0] - cx), arc = (l) => 2 * Math.asin(Math.min(0.95, l / 2 / R)), f2 = f1 + arc(0.034), f3 = f2 + arc(0.024);
  return { F, t: [[-0.005, -0.02, -0.024], t1, at(f2, -0.053), at(f3, -0.05)] };
}
function handBones(curl, side) {
  if (typeof curl === 'string') return graspBones(curl);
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

const cache = {}, C = (h) => new THREE.Color(h), memo = (k, f) => (cache[k] ??= f());
/** Наскільки точка сховалася в западині: 0 відкрита, 1 глибоко. n: нормаль, r: на якій відстані дивитися. */
const pit = (f, x, y, z, nx, ny, nz, r) => clamp(1 - f(x + nx * r, y + ny * r, z + nz * r) / r, 0, 1);
export const SKIN = '#bf9279';
/** Поворот, що веде напрям a в b. */
const Q0 = new THREE.Quaternion(), V0 = new THREE.Vector3(), V1 = new THREE.Vector3();
/** Кисть: справжня сітка, кожну фалангу поставлено на своє місце з handBones. tint: рукавичка, skin: колір шкіри. */
export const handGeo = (curl, side, tint = null, cell = 0, skin = SKIN) => memo(`h${curl}${side}${tint ?? skin}`, () => {
  const src = partGeo('hand'), g = src.clone(), p = g.attributes.position, nr = g.attributes.normal, S = src.attributes.position.array, N = src.attributes.normal.array, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, { F, t } = handBones(curl, 1), J = handJoints(), M = [new THREE.Matrix4()];
  const goal = [[t[0], t[1]], [t[1], t[2]], [t[2], t[3]], ...F.flatMap((j) => j.map((q) => [q[0], q[1]]))];
  goal.forEach(([a, b], i) => { const [h, e] = J[i]; V0.set(e[0] - h[0], e[1] - h[1], e[2] - h[2]); V1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const k = V1.length() / V0.length(), u = V0.clone().normalize(), m = new THREE.Matrix4().makeRotationFromQuaternion(Q0.setFromUnitVectors(u, V1.normalize())), s = k - 1, z = new THREE.Matrix4().set(1 + s * u.x * u.x, s * u.x * u.y, s * u.x * u.z, 0, s * u.y * u.x, 1 + s * u.y * u.y, s * u.y * u.z, 0, s * u.z * u.x, s * u.z * u.y, 1 + s * u.z * u.z, 0, 0, 0, 0, 1); M.push(m.multiply(z).multiply(new THREE.Matrix4().makeTranslation(-h[0], -h[1], -h[2])).premultiply(new THREE.Matrix4().makeTranslation(...a))); });
  const c = C(tint ?? skin), col = g.attributes.color, dark = C('#1f1b17');
  for (let i = 0; i < p.count; i++) {
    let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0; const a = S[i * 3], b = S[i * 3 + 1], d = S[i * 3 + 2], e = N[i * 3], f = N[i * 3 + 1], h = N[i * 3 + 2];
    for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; const m = M[I[i * 4 + k]].elements; x += w * (m[0] * a + m[4] * b + m[8] * d + m[12]); y += w * (m[1] * a + m[5] * b + m[9] * d + m[13]); z += w * (m[2] * a + m[6] * b + m[10] * d + m[14]); nx += w * (m[0] * e + m[4] * f + m[8] * h); ny += w * (m[1] * e + m[5] * f + m[9] * h); nz += w * (m[2] * e + m[6] * f + m[10] * h); }
    const l = Math.hypot(nx, ny, nz) || 1, fat = tint ? 0.0022 : 0; p.setXYZ(i, (x + (nx / l) * fat) * side, y + (ny / l) * fat, z + (nz / l) * fat); nr.setXYZ(i, (nx / l) * side, ny / l, nz / l); const q = tint ? 0.8 + noise2(y * 190, z * 160 + x * 90, 3) * 0.35 : 1; col.setXYZ(i, c.r * q, c.g * q, c.b * q); if (tint && Math.abs(b + 0.012) < 0.004) col.setXYZ(i, dark.r, dark.g, dark.b);
  }
  if (tint) g.attributes.uv.array.fill(0); if (side < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const q = x[i]; x[i] = x[i + 1]; x[i + 1] = q; } }
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.userData.seams = true; return stamp(g, 'cotton', 0, SOIL.feet);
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
  const ax = Math.abs(x), n = noise2(x * 13 + 7, y * 13 + z * 9, o.seed) * 0.72 + noise2(x * 41 + 3, y * 37 + z * 33, o.seed) * 0.28, b = clamp((n - 0.56) * 5 * clamp(1.35 - Math.abs(y - 1.28) * 2, 0, 1) * (z < 0.03 ? 1 : 0.35), 0, 0.92), hand = clamp((ax - 0.29) * 9, 0, 0.85) * (0.4 + n);
  c.lerp(BLOOD, Math.max(b, hand)); c.lerp(GRIME, clamp((0.5 - y) * 0.7 + (n2 - 0.6) * 0.5, 0, 0.5));
};
/** Фарба верху: колір, візерунок, бруд. bare: це шкіра. */
function paintUpper(o, bare) {
  const top = C(o.top), skin = C(o.skin), K = cutFor(o.cut);
  return (x, y, z, c) => {
    const n2 = noise2(x * 48, y * 48 + z * 41, 8);
    if (bare) c.copy(skin); else { c.copy(top); pattern(o.tp, x, y, z, c); c.multiplyScalar(0.9 + n2 * 0.16); if (K.puff && Math.abs(Math.sin(y * 58)) < 0.25) c.multiplyScalar(0.7); }
    if (o.gore) soilBody(o, x, y, z, c, n2);
  };
}
const shaft = (o) => (o.boot === 'high' ? 0.36 : o.boot === 'mid' ? 0.2 : 0);
function paintLower(o, bare) {
  const pants = C(o.pants), skin = C(o.skin), shoe = C(o.shoes ?? '#2b2622'), sole = C('#1b1815'), high = shaft(o);
  return (x, y, z, c) => {
    const ax = Math.abs(x), n2 = noise2(x * 48, y * 48 + z * 41, 8);
    if (y < high && !bare) { c.copy(shoe).multiplyScalar(0.82 + n2 * 0.34); if (o.boot === 'mid' && z < 0 && Math.abs(ax - 0.103) < 0.022 && Math.sin(y * 330) > 0.2) c.lerp(sole, 0.7); }
    else if (bare) c.copy(y < Math.max(high, 0.13) ? shoe : skin);
    else { c.copy(pants); pattern(o.pp, x, y, z, c); c.multiplyScalar(0.9 + n2 * 0.16); }
    if (o.gore) soilBody(o, x, y, z, c, n2);
  };
}

/** Крій верху з готових сіток: [сітка, наскільки надута, що домалювати формулами]. */
const TOPS = { bare: [null, 0], tee: ['tee', 0], long: ['long', 0], plain: ['plain', 0], heavy: ['heavy', 0], suit: ['suit', 0], hood: ['plain', 0.008, 'hood'], puffer: ['heavy', 0.012, 'hood'], coat: ['long', 0.007, 'skirt'], ghillie: [null, 0, 'all'] };
/** Домальоване формулами: каптур, поли, маскхалат. Рахується раз на крій. */
const extra = (kind, cut) => memo(`extra${kind}${cut}`, () => {
  const K = cutFor(cut), full = kind === 'all' ? upperShape(cut) : null, f = kind === 'hood' ? (x, y, z) => Math.max(ellipsoid(x, y, z, [0, 1.475, 0.105], [0.115, 0.075, 0.062]) + fold(x, y, z) * 0.5, -ellipsoid(x, y, z, [0, 1.535, 0.085], [0.075, 0.05, 0.05]))
    : kind === 'skirt' ? (x, y, z) => { const r = (Math.hypot(x / (0.205 + (1 - y) * 0.09), z / (0.158 + (1 - y) * 0.1)) - 1) * 0.15 + fold(x, y, z) * 0.8; return Math.max(r, y - 1.05, K.skirt - y); } : full;
  const g = mesh(f, [-0.5, 0.6, -0.27], [0.5, 1.68, 0.27], kind === 'all' ? 0.0165 : 0.014, () => {}), n = g.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const w = weights(g.attributes.position.getX(i), g.attributes.position.getY(i)); let s = 0; for (const e of w) s += e[1]; w.forEach(([b, v], k) => { I[i * 4 + k] = BONES.indexOf(b); W[i * 4 + k] = v / s; }); }
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1)); return g;
});
/** Ділить довгі ребра, доки всі не коротші за L: дрібному візерунку треба густіших вершин. */
export function tessellate(src, L) {
  const A = Object.entries(src.attributes).map(([k, a]) => [k, a.itemSize, Array.from(a.array), a.array.constructor]), P = A.find((a) => a[0] === 'position')[2], W = A.find((a) => a[0] === 'skinWeight'), I = A.find((a) => a[0] === 'skinIndex'); let idx = Array.from(src.index.array);
  for (let pass = 0; pass < 4; pass++) {
    const mid = new Map(), out = [], cut = (a, b) => {
      if (Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) < L) return -1; const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (mid.has(k)) return mid.get(k); const v = P.length / 3;
      for (const [n, s, d] of A) if (n !== 'skinIndex' && n !== 'skinWeight') for (let c = 0; c < s; c++) d.push((d[a * s + c] + d[b * s + c]) / 2);
      const w = {}; for (const q of [a, b]) for (let c = 0; c < 4; c++) if (W[2][q * 4 + c]) w[I[2][q * 4 + c]] = (w[I[2][q * 4 + c]] ?? 0) + W[2][q * 4 + c]; const e = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = e.reduce((x, y) => x + y[1], 0); for (let c = 0; c < 4; c++) { I[2].push(+(e[c]?.[0] ?? 0)); W[2].push((e[c]?.[1] ?? 0) / sum); } mid.set(k, v); return v;
    };
    for (let i = 0; i < idx.length; i += 3) {
      let [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], x = cut(a, b), y = cut(b, c), z = cut(c, a); const n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) { out.push(a, b, c); continue; } if (n === 3) { out.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; }
      while (n === 1 ? x < 0 : z >= 0) [a, b, c, x, y, z] = [b, c, a, y, z, x]; if (n === 1) out.push(a, x, c, x, b, c); else out.push(a, x, c, x, y, c, x, b, y);
    }
    if (out.length === idx.length) break; idx = out;
  }
  const g = new THREE.BufferGeometry(); for (const [k, s, d, T] of A) g.setAttribute(k, new THREE.BufferAttribute(new T(d), s)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g;
}
const bodyOf = (o) => (o.fat ? 'b' : o.she ? 'f' : 'm');
/** Рахує крої наперед, щоб не затинатися посеред гри. */
export const warmCuts = (looks) => { for (const o of looks) { const T = TOPS[o.cut]; if (T?.[2]) extra(T[2], o.cut); } };
function skinned(o) {
  const s = bodyOf(o), [top, puff, more] = TOPS[o.cut] ?? TOPS.long, [low, wide] = LEGS[o.leg] ?? LEGS.pants, high = shaft(o), c = new THREE.Color(), out = [];
  const FINE = new Set(['shine', 'denim', 'camo', 'ubacs', 'quilt', 'yoke', 'panel', 'leaves']), fine = (name, t) => (t && !FINE.has(t[0]) ? memo(`fine${name}`, () => tessellate(partGeo(name), 0.0125)) : partGeo(name));
  const add = (src, paint, bend, kind = 'skin', zone = 0, camo = '') => { const g = src.clone(), p = g.attributes.position, n = g.attributes.normal, col = g.attributes.color; for (let i = 0; i < p.count; i++) { paint(p.getX(i), p.getY(i), p.getZ(i), c); col.setXYZ(i, c.r, c.g, c.b); bend?.(p, n, i); } stamp(g, kind, zone, kind === 'skin' ? null : zone ? SOIL.legs : SOIL.top, camo); out.push(g); };
  const swell = (k, wave) => (p, n, i) => { const y = p.getY(i), d = k + 0.007 * clamp((1.06 - y) / 0.06, 0, 1) + (wave ? Math.abs(Math.sin(y * 58)) * 0.007 - 0.003 : 0); p.setXYZ(i, p.getX(i) + n.getX(i) * d, y + n.getY(i) * d * 0.4, p.getZ(i) + n.getZ(i) * d); };
  if (top) add(fine(`${s}.${top}`, o.tp), paintUpper(o), swell(puff, cutFor(o.cut).puff), o.tf ?? 'cotton', 0, camoAt(o.tp)); if (o.cut !== 'ghillie') add(partGeo(top ? `${s}.${top}.skin` : `${s}.bare`), paintUpper(o, true), top ? (p, n, i) => { const x = p.getX(i), y = p.getY(i), d = -0.013 * clamp((0.24 - Math.abs(x)) / 0.05, 0, 1) * clamp(((Math.abs(x) > 0.1 ? 1.53 : 1.475) - y) / 0.03, 0, 1); p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); } : null);
  if (more) { const g = extra(more, o.cut); add(o.fat ? fatten(g, null) : o.she ? slender(g, weights, AXES, o.vest) : g, paintUpper(o), null, o.tf ?? 'cotton', 0, camoAt(o.tp)); }
  add(fine(`${s}.${low}`, o.pp ?? (high ? ['boot'] : null)), paintLower(o), (p, n, i) => { // халяви: штани заправлено, гомілка обтягнута; пояс ховається під верх
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > 0.86) { const d = -0.014 * clamp((y - 0.86) / 0.06, 0, 1); p.setXYZ(i, x + n.getX(i) * d, y, z + n.getZ(i) * d); return; } if (y > high + 0.05 || !high) { if (wide && y < 0.86) { const d = wide * clamp((0.86 - y) * 6, 0, 1); p.setXYZ(i, x + n.getX(i) * d, y, z + n.getZ(i) * d); } return; }
    const sd = x < 0 ? -1 : 1, t = clamp((y - AN[1]) / (KN[1] - AN[1]), 0, 1), ax = sd * lerp(AN[0], KN[0], t), az = lerp(AN[2], KN[2], t) + 0.012 * bump(y, 0.32, 0.14), l = Math.hypot(x - ax, z - az) || 1, R = lerp(0.056, 0.07, clamp((y - 0.1) / 0.2, 0, 1)) + (y > high ? 0.012 : y > high - 0.025 ? 0.005 : 0), r = y > high ? Math.max(l, R) : R; p.setXYZ(i, ax + ((x - ax) / l) * r, y, az + ((z - az) / l) * r);
  }, (x, y) => (y < high ? o.sf ?? 'leather' : o.lf ?? 'cotton'), 1, high && camoAt(o.pp) ? (x, y) => (y < high ? '' : camoAt(o.pp)) : camoAt(o.pp));
  if (low === 'shorts') add(partGeo(`${s}.shorts.skin`), paintLower(o, true)); const g = mergeGeometries(out);
  if (o.vest) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), k = clamp((y - 1.02) / 0.06, 0, 1) * clamp((1.48 - y) / 0.05, 0, 1) * clamp((0.2 - Math.abs(p.getX(i))) / 0.03, 0, 1), m = 0.1; if (k && Math.abs(z) > m) p.setZ(i, lerp(z, Math.sign(z) * (m + (Math.abs(z) - m) * 0.3), k)); } } // під жилетом одяг притиснуто
  return g;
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
// Лінія волосся: чоло, скроні, бакенбарди, потилиця
const hairline = (x, y, z) => { const ax = Math.abs(x), s = (a, b) => { const t = clamp((z - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; return y - lerp(lerp(0.174 - (noise2(x * 70 + 9, 3, 2) - 0.5) * 0.012 + Math.max(0, 0.02 - Math.abs(ax - 0.052)) * 0.35, 0.09, s(-0.052, -0.02)), 0.05, s(0.015, 0.06)) - (Math.hypot(ax - 0.08, y - 0.088, z - 0.012) < 0.036 ? 0.05 : 0); };
/** Коротка борода з вусами: більше за нуль там, де росте; губи й щоки вільні. */
const beardline = (x, y, z) => {
  const ax = Math.abs(x), t = clamp((z + 0.078) / 0.07, 0, 1), top = 0.0465 + t * t * 0.034 - Math.max(0, 0.02 - ax) * 0.12, lips = (Math.hypot(ax / 0.0235, (y - 0.0345) / 0.0088) - 1) * 0.0088, bare = Math.hypot(ax - 0.0265, (y - 0.0235) * 0.8) - 0.0055; // боки під губою проріджені
  return Math.min(top - y, y + 0.03, 0.012 - z, lips, Math.max(bare, -0.001) + 0.0012, ax < 0.004 && y > 0.04 ? 0.0012 : 1);
};
/** Обличчя: справжня сітка й шкіра, поверх фарба: тон, тінь волосся на черепі, щетина, у зомбі синці й кров. */
function headGeo(o, name) {
  const g = partGeo(name).clone(), p = g.attributes.position, col = g.attributes.color, n = g.userData.meta.skin, skin = C(o.skin), hair = C(o.hair ?? '#3a2d22'), shade = skin.clone().multiplyScalar(0.45), c = new THREE.Color(), soft = (dx, dy) => clamp(1 - Math.hypot(dx, dy), 0, 1), cut = hash2(o.seed ?? 1, 5, 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - B.head[1][1], z = p.getZ(i), ax = Math.abs(x); if (i >= n) { c.setRGB(1, 1, 1); if (o.gore) c.set('#8a7748'); col.setXYZ(i, c.r, c.g, c.b); continue; } c.copy(skin);
    if (o.hair) { const k = clamp((hairline(x, y, z) + 0.004) / 0.014, 0, 1); if (y > 0.02) c.lerp(hair, k * (o.hat ? 0.9 : 0.7)); }
    if (!o.gore && o.hair && !o.shave && !o.she && cut > 0.35) { const b = beardline(x, y, z); c.lerp(hair, clamp((b + 0.004) / 0.008, 0, 1) * 0.3); }
    if (o.gore) { const m = noise2(x * 26 + 4, y * 26 + z * 18, o.seed ?? 7), q = noise2(x * 45 + 4, y * 45 + z * 30, 7); c.lerp(shade, clamp((m - 0.5) * 1.8, 0, 0.55) + soft((ax - EYE[0]) / 0.026, (y - EYE[1]) / 0.02) * (z < -0.04 ? 0.75 : 0)); c.lerp(BLOOD, clamp((q - 0.62) * 4 + soft(ax / 0.036, (y - 0.02) / 0.05) * 1.5, 0, 0.9) * (z < -0.03 ? 1 : 0.15)); }
    col.setXYZ(i, c.r, c.g, c.b);
  }
  return g;
}
const eyeGeo = (name, look, tone) => memo(`eye${name}${look}${tone}`, () => { const g = partGeo(`${name}.eyes`).clone(), u = g.attributes.uv, [a, b, w, h] = eyeCell(look), c = C(tone), col = g.attributes.color; for (let i = 0; i < u.count; i++) { u.setXY(i, a + u.getX(i) * w, b + u.getY(i) * h); col.setXYZ(i, c.r, c.g, c.b); } return g; });
/** Брови, вії й зачіска однією сіткою. Під шапкою лишається тільки те, що нижче краю. */
function hairGeo(o, s, i, style) {
  const tone = C(o.hair ?? '#4a3a2c').multiplyScalar(2.2), dark = C('#17120f').multiplyScalar(2), out = []; { const g = partGeo(`${s}.brow${i}`).clone(), col = g.attributes.color, u = g.attributes.uv; for (let k = 0; k < u.count; k++) { const c = u.getY(k) > 0.833 ? dark : tone; col.setXYZ(k, c.r * 0.8, c.g * 0.8, c.b * 0.8); } out.push(g); }
  if (o.hair && style) {
    const g = partGeo(`${s}.${style}`).clone(), p = g.attributes.position, col = g.attributes.color; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), q = (o.gore ? 0.55 : 0.8) + noise2(x * 60, z * 60 + y * 20, 4) * 0.4; col.setXYZ(k, tone.r * q, tone.g * q, tone.b * q); if (o.gore) p.setXYZ(k, x + (noise2(y * 50, z * 50, 2) - 0.5) * 0.012, y, z + (noise2(x * 50, y * 50, 6) - 0.5) * 0.012); }
    if (o.hat) { const L = B.head[1][1] + 0.1, x = g.index.array, keep = []; for (let k = 0; k < x.length; k += 3) if (Math.min(p.getY(x[k]), p.getY(x[k + 1]), p.getY(x[k + 2])) < L + 0.03 && (o.she || Math.min(p.getZ(x[k]), p.getZ(x[k + 1]), p.getZ(x[k + 2])) > -0.05)) keep.push(x[k], x[k + 1], x[k + 2]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); for (let k = 0; k < p.count; k++) { const q = 1 - clamp((p.getY(k) - L + 0.02) / 0.05, 0, 1) * 0.13; p.setX(k, p.getX(k) * q); p.setZ(k, (p.getZ(k) - 0.01) * q + 0.01); } } if (g.index.count) out.push(g);
  }
  return mergeGeometries(out);
}
const STYLE = { tail: 'ponytail01', bob: 'bob02', plait: 'braid01', bun: 'rehmanpolanski', long: 'long01' }, num = (t) => [...String(t)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Черевик на кістці стопи: права нога, side -1 дзеркалить. Кеди й тапки з білою підошвою це shoes04, решта шкіряні. */
export const boot = (color, sole, kind = 'mid', side = 1, s = 'm') => memo(`b${color}${sole}${kind}${side}${s}`, () => {
  const a = C(color), b = C(sole), sport = kind === 'low' && b.getHSL({}).l > 0.4, g = partGeo(`${s}.${sport ? 'shoes04' : 'shoes01'}`).clone(), p = g.attributes.position, n = g.attributes.normal, col = g.attributes.color, fat = kind === 'low' ? 0 : 0.004;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), c = y < -0.062 ? b : a, q = 0.85 + noise2(p.getX(i) * 60, p.getZ(i) * 60 + y * 40, 4) * 0.3; col.setXYZ(i, c.r * q, c.g * q, c.b * q); const t = kind === 'low' && y > 0.03 ? 0.62 : 1; p.setXYZ(i, (p.getX(i) + n.getX(i) * fat) * side * t, t < 1 ? 0.03 + (y - 0.03) * 0.4 : y, (p.getZ(i) + n.getZ(i) * fat) * t); // халяву низького взуття ховає холоша
     n.setX(i, n.getX(i) * side); }
  if (side < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const q = x[i]; x[i] = x[i + 1]; x[i + 1] = q; } } g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.userData.seams = true; return g;
});

// Тканина: clothOf() у fabric.js
export const clothMat = clothOf('cotton', 1);
export const skinMat = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, map: clothMap }), 'diffuseColor.rgb *= 1.9 + .2 * pN(vObj * 300.);', '.00012 * pN(vObj * 420.)');
export const faceMat = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, map: faceMap }), 'diffuseColor.rgb *= 1.92 + .16 * pN(vObj * 300.);', '.0001 * pN(vObj * 620.)');
const eyeMat = detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, map: faceMap }), 'diffuseColor.rgb *= 2.;'), hairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, map: hairMap, alphaTest: 0.38, side: THREE.DoubleSide });
/** Копія матеріалу з іншим відтінком: шейдер переходить разом із ним. */
export const tinted = (m, c) => { const q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; q.color.set(c); return q; };

/** Скелет із сіткою. look: { top, cut, pants, hair, skin, gore, seed, shoes, fat, shave: без щетини, crowd: грубша сітка для тих, на кого не дивляться впритул } */
export class Human {
  constructor(look, key) {
    const L = look; this.look = L; this.root = new THREE.Group(); this.b = {};
    for (const [n, [parent, p]] of Object.entries(B)) { const q = new THREE.Bone(), o = parent ? B[parent][1] : [0, 0, 0]; q.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); q.name = n; this.b[n] = q; if (parent) this.b[parent].add(q); }
    this.root.add(this.b.hips); this.hipY = HIP; if (L.she && !L.fat) { this.b.armL.position.x += NARROW; this.b.armR.position.x -= NARROW; }
    const s = bodyOf(L), id = num(L.head ?? key), all = heads(s, L.gore), face = all[id % all.length], name = `${s}.head${face}`; this.she = !!L.she && !L.fat; this.root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(BONES.map((n) => this.b[n]));
    const wear = (geo, mat) => { geo.userData.seams = true; const q = new THREE.SkinnedMesh(geo, mat); this.root.add(q); q.bind(skeleton); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; return q; }, add = (geo, mat, bone) => { const q = new THREE.Mesh(geo, mat); q.castShadow = true; this.b[bone].add(q); return q; };
    const tone = `${L.skin}${L.hair}${L.seed}${!!L.shave}`, style = this.she ? STYLE[L.tress ?? 'plait'] : L.hair ? `short0${1 + (id >>> 3) % (L.hat ? 2 : 4)}` : null;
    this.body = wear(memo(`${s}${key}${L.skin}${L.vest ? 'v' : ''}`, () => skinned(L)), clothOf('cotton', ...(L.worn ?? [2, 2, 2]))); this.headMesh = wear(memo(`${name}${tone}`, () => headGeo(L, name)), faceMat); this.hair = wear(memo(`hair${name}${style}${tone}${!!L.hat}`, () => hairGeo(L, s, face, style)), hairMat); this.eyes = wear(eyeGeo(name, L.gore ? 'ice' : ['brown', 'blue', 'green', 'grey', 'darkbrown'][id % 5], L.gore ? '#cfc79c' : '#f4f1ec'), eyeMat); this.eyes.castShadow = this.hair.receiveShadow = false;
    if (this.she) this.root.scale.set(0.94, 0.955, 0.94);
    if (!L.gore) { this.lids = add(memo(`lids${L.skin}`, () => merge([-1, 1].map((q) => P('matte', ball(ER * 1.12, 3), C(L.skin).multiplyScalar(0.86).getStyle(), [q * EYE[0], EYE[1], EYE[2]])))), MATS, 'head'); this.lids.visible = false; } // повіки, якими кліпають
    this.tone = L.gore ? '#'.concat(C(L.skin).lerp(BLOOD, 0.35).multiplyScalar(0.6).getHexString()) : L.skin; this.hands = ['L', 'R'].map((q) => { const o = add(handGeo(L.gore ? 0.45 : 0.3, q === 'L' ? -1 : 1, null, 0, this.tone), skinMat, `hand${q}`); o.rotation.z = q === 'L' ? -0.28 : 0.28; return o; });
    this.shoes = ['L', 'R'].map((q) => add(boot(L.shoes ?? '#2b2622', L.sole ?? '#15130f', L.boot ?? 'low', q === 'L' ? -1 : 1, s), clothOf(L.sf ?? 'leather', L.worn?.[2] ?? 2), `foot${q}`));
  }
  /** Живе тіло стоїть не нерухомо: дихає, переносить вагу, кліпає, роззирається. arms: чи вільні руки (їх поза вже задана). */
  alive(t, arms = null) {
    const b = this.b, breath = Math.sin(t * 1.6), sway = Math.sin(t * 0.42), look = Math.sin(t * 0.31) * 0.16 + Math.sin(t * 0.83 + 1) * 0.07;
    b.chest.rotation.x = breath * 0.014; b.spine.rotation.z = sway * 0.018; b.hips.rotation.z = -sway * 0.02; b.hips.position.x = sway * 0.012; b.legL.rotation.z = b.legR.rotation.z = sway * 0.02; b.head.rotation.set(breath * 0.01 + Math.sin(t * 0.57) * 0.035, look, -sway * 0.02); b.neck.rotation.y = look * 0.4;
    if (arms) for (const [s, q] of [['L', 1], ['R', -1]]) { b[`arm${s}`].rotation.set(arms + breath * 0.012, 0, q * (0.06 + breath * 0.006)); b[`fore${s}`].rotation.x = 0.2 + Math.sin(t * 0.7 + q) * 0.03; }
    if (this.lids) this.lids.visible = (t * 0.27 + Math.sin(t * 0.13)) % 1 < 0.035;
  }
  /** Рукавички: та сама кисть, пофарбована. */
  glove(color, curl = 0.3, it = this.mitt) { this.mitt = it; if (color || curl !== 0.3) this.hands.forEach((q, i) => { q.geometry = handGeo(curl, i ? 1 : -1, color, 0, this.tone); q.material = color ? clothOf(fabricOf(it?.item, 'leather'), wornOf(it)) : skinMat; }); }
  attach(obj, bone, abs = null) { if (abs) { const o = B[bone][1]; obj.position.set(abs[0] - o[0], abs[1] - o[1], abs[2] - o[2]); } this.b[bone].add(obj); return obj; }
}

export const zombieLook = (i, fat = false) => { const l = LOOKS[i % LOOKS.length]; return { top: l[0], cut: l[1], pants: l[2], hair: l[3], skin: l[4], gore: true, seed: i + 3, fat }; };

/** На якій кістці сидить тверда річ; undefined: це тканина, вона фарбує саме тіло. */
export const wearBone = (id) => RIGID[id]?.[0];
const SNUG = new Set(['beanie', 'cap', 'bandana', 'panama', 'beret', 'tankhelmet', 'mask', 'strawhat', 'hunthat', 'taccap']); // сидять поверх волосся
const CHEST_Y = 1.24;
/** Мірка тіла h у його одязі: один раз на тіло й крій. Огрядного не міряємо: zombies3d.js розтягує на ньому звичайну річ. */
export function fitOf(h) {
  if (!h || h.look.fat || !h.body?.geometry?.attributes.skinIndex) return memo('fit', () => { let g; try { g = partGeo('m.plain').clone(); } catch { g = mesh((x, y, z) => trunk(x, y, z, 0.012), [-0.25, 0.85, -0.22], [0.25, 1.62, 0.22], 0.02, () => {}); } return new Fit([[g, 0]], ''); });
  const L = h.look, k = `${h.she ? 'f' : 'm'}${L.cut}${L.vest ? 'v' : ''}`; return memo(`fit${k}`, () => new Fit([[h.body.geometry, 0]], k));
}
/** Мірка разом із жилетом id: рюкзак сідає вже поверх нього. */
export const fitOver = (F, id) => (wearBone(id) === 'chest' ? memo(`fit${F.key}+${id}`, () => F.over(rigid(id, F).map(([g]) => [g, CHEST_Y]), id)) : F);
const rigid = (id, F) => memo(`w${id}${F?.key ?? ''}`, () => { const l = RIGID[id][1](F); l.pack = F?.pack ?? 0; return l; });
export function wearMesh(id, level = 0, F = null) {
  // річ на кістці: група сіток; F: мірка тіла, на яке її вдягають (лише для грудей і спини)
  if (wearBone(id) === 'chest') F ??= fitOf(null); else F = null;
  const hardKind = fabricOf(id, 'cordura'), soft = fabricOf(id); // ремінці шолома й обвіс пластикові
  const g = new THREE.Group(); const L = rigid(id, F), camo = camoOf(id); g.userData.pack = L.pack; for (const [geo, mat] of L) { const q = new THREE.Mesh(geo, mat === 'cloth' ? clothOf(soft, level, level, level, camo) : gearMats(hardKind === 'shell' ? 'rubber' : hardKind, level, camo)); q.castShadow = true; g.add(q); } if (SNUG.has(id)) { g.scale.set(1.085, 1.15, 1.085); g.position.y = -0.0135; } return g;
}
/** Вигляд тіла з того, що вдягнено. base: що під одягом. */
export const dressed = (base, gear) => { const look = { ...base }; const on = [gear.body ?? gear.under, gear.legs, gear.feet]; for (const g of on) Object.assign(look, WEAR[g?.item]); look.worn = on.map((g) => (g ? wornOf(g) : base.gore ? 2 : 1)); ['tf', 'lf', 'sf'].forEach((k, i) => { look[k] = fabricOf(on[i]?.item, i > 1 ? 'leather' : 'cotton'); }); look.hat = !!gear.head; look.vest = gear.vest?.item; return look; };
export const gloveOf = (it) => (it ? GLOVES[it.item] ?? '#94713f' : null);
/** Складений одяг для землі й іконок. */
export const foldedGeo = (id) => memo(`f${id}`, () => {
  const w = WEAR[id], short = w?.leg === 'shorts' || w?.cut === 'tee';
  if (w?.shoes) { const g = boot(w.shoes, w.sole ?? '#15130f', w.boot), a = g.clone().translate(-0.062, 0.085, 0), b = g.clone().rotateY(0.15).translate(0.062, 0.085, 0.01); return { geo: [a, b], mat: 'leather' }; }
  const c = C(w?.top ?? w?.pants ?? '#8a6f42'), glove = GLOVES[id];
  if (glove) { const g = handGeo(0.12, 1, glove).clone(); return { geo: [g.clone().rotateZ(Math.PI / 2).rotateY(0.3).translate(-0.05, 0.03, -0.05), g.clone().rotateZ(Math.PI / 2).rotateY(-0.2).translate(-0.05, 0.045, 0.05)], mat: 'leather' }; }
  const pants = !!w?.pants, W = pants ? 0.13 : 0.18;
  const f = (x, y, z) => { let d = 9; for (let i = 0; i < (pants ? 3 : 4) - (short ? 1 : 0) + (w?.cut === 'puffer' ? 1 : 0); i++) d = smin(d, rbox(x + Math.sin(i * 2.3) * 0.008, y, z, [0, 0.02 + i * 0.027, Math.sin(i * 3.1) * 0.008], [W, 0.0145, 0.14], 0.013), 0.006); if (!pants) d = smin(d, Math.max(Math.abs(Math.hypot(x, (z + 0.1) * 1.2) - 0.05) - 0.012, Math.abs(y - (short ? 0.085 : 0.112)) - 0.02), 0.02); return d + fold(x * 1.4, z * 1.3, y) * 0.8; };
  return { geo: [mesh(f, [-0.22, -0.01, -0.19], [0.22, 0.19, 0.19], 0.0085, (x, y, z, q) => { q.copy(c); pattern(pants ? w.pp : w?.tp, x * 1.05, pants ? 0.62 + z * 1.6 : 1.27 - z * 1.05, pants ? y : -0.09, q); q.multiplyScalar(0.75 + noise2(x * 55, z * 55 + y * 30, 3) * 0.45); if (Math.abs(x) < 0.004 && z < 0 && !pants) q.multiplyScalar(0.4); })], mat: 'cotton' };
});
export { WEAR, hash2, lerp, lathe };
