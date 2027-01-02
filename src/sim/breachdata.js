import { clamp, hash2, lerp, noise2, smoothstep } from './rng.js';
import { ROOTCORE, rootRaw } from './rootdata.js';

/*
 * Розлом: портал у Зоні веде в окремий маленький світ. Тут лише дані про нього, без імпортів світу.
 * Світ лежить у тих самих координатах, але далеко за межами Зони («кишеня» 512×512 м), тому ділянки Зони, коло яких уже немає гравців, самі вивантажуються,
 * а онлайн ті, хто зайшов, і ті, хто лишився, не бачать і не чують одні одних.
 * Світів два: «Замерзле селище» (ice, тут) і «Корінь Каменя» (root, rootdata.js); який це, видно з самого місця: kindAt(x). Вхід і зворотний портал в обох на тих самих місцях.
 * Ділянка кишені: POCKET.ci + номер Розлому × 16 + 0..3 (у Корені 4..7), тож у кожного нового Розлому свої номери речей.
 */
export const HEART = 'frostheart';
export const ROOTHEART = 'rootheart', HEARTITEMS = [HEART, ROOTHEART];
export const POCKET = { x: 16128, root: 17152, z: 0, half: 256, edge: 13000, ci: 20000, R: 148 };
/** Повітря у світі Розлому: ані вітру, ані снігопаду, сніг лежить усюди. Для екрана: що бачить і чує той, хто в точці x. */
/** Який світ лежить у цій точці кишені й де його середина. */
export const kindAt = (x) => (x > (POCKET.x + POCKET.root) / 2 ? 'root' : 'ice');
export const midOf = (x) => (kindAt(x) === 'root' ? POCKET.root : POCKET.x);
export const heartItem = (kind) => (kind === 'root' ? ROOTHEART : HEART);
const STILL = { rain: 0, snowing: 0, fog: 0, wind: 0, snow: 1, film: 0, mud: 0 }, DUST = { ...STILL, snow: 0 };
export const airIn = (world, x) => (!inPocket(x) ? world.weather : kindAt(x) === 'root' ? DUST : STILL);
/** Чи точка вже не в Зоні, а у світі Розлому. */
export const inPocket = (x) => x > POCKET.edge;
export const isPocket = (ci) => ci >= POCKET.ci;
export const pocketOf = (ci) => Math.floor((ci - POCKET.ci) / 16);
export const pocketIndex = (n, x, z) => POCKET.ci + n * 16 + (kindAt(x) === 'root' ? 4 : 0) + (z >= POCKET.z ? 2 : 0) + (x >= midOf(x) ? 1 : 0);
export const pocketOrigin = (ci) => { const k = (ci - POCKET.ci) % 16; return { x: (k & 4 ? POCKET.root : POCKET.x) + (k & 1 ? 128 : -128), z: POCKET.z + (k & 2 ? 128 : -128) }; };

/** Де з'являється гість, де стоїть зворотний портал і де лежить Серце (у метрах від середини світу). */
export const ENTRY = { x: 0, z: 124 }, GATE = { x: 0, z: 131 }, CORE = { x: 0, z: -106 };
export const at = (o, kind = 'ice') => ({ x: (kind === 'root' ? POCKET.root : POCKET.x) + o.x, z: POCKET.z + o.z });
export const coreAt = (kind) => at(kind === 'root' ? ROOTCORE : CORE, kind);

// ---------- земля: така сама сітка 4 м, як у Зони, щоб ноги стояли точно на тому, що видно ----------
const N = 129, S = 4; const GRIDS = {};
function raw(x, z) {
  const r = Math.hypot(x, z), e = Math.hypot(x - CORE.x, z - CORE.z), g = Math.hypot(x - ENTRY.x, z - ENTRY.z);
  let h = 6.4 + (noise2(x / 38, z / 38, 501) - 0.5) * 2.6 + (noise2(x / 13, z / 13, 502) - 0.5) * 0.5;
  h = lerp(4.6, h, smoothstep(15, 30, e)); h = lerp(6.4, h, smoothstep(8, 20, g)); // замерзле озеро довкола Серця; рівне місце коло порталу
  for (const b of HOUSES) { const d = Math.max(Math.abs(x - b.x), Math.abs(z - b.z)); if (d < 20) h = lerp(6.2, h, smoothstep(10, 19, d)); }
  return h + smoothstep(POCKET.R - 4, 245, r) * (30 + noise2(x / 45, z / 45, 503) * 26);
}
export function pocketHeight(x, z) {
  const kind = kindAt(x), fn = kind === 'root' ? rootRaw : raw; let GRID = GRIDS[kind]; if (!GRID) { GRID = GRIDS[kind] = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) GRID[j * N + i] = fn(i * S - POCKET.half, j * S - POCKET.half); }
  const gx = clamp((x - midOf(x) + POCKET.half) / S, 0, N - 1.001), gz = clamp((z - POCKET.z + POCKET.half) / S, 0, N - 1.001), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * N + i, b = GRID[k + 1], c = GRID[k + N];
  if (fx + fz <= 1) { const a = GRID[k]; return a + (b - a) * fx + (c - a) * fz; } const d = GRID[k + N + 1]; return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

// ---------- «Замерзле селище» ----------
/** Будівлі: вид, місце, поворот, стіни, дах. */
export const HOUSES = [
  ['house', -104, 56, 1, 'wood', 'roofB'], ['house', -38, 57, 0, 'plasterW', 'roofG'], ['barn', 46, 58, 1, 'wood', 'roofR'], ['shed', 100, 54, 2, 'wood', 'roofG'],
  ['house', -106, 2, 1, 'plasterY', 'roofR'], ['barn', -76, -14, 0, 'wood', 'roofG'], ['bighouse', -24, 14, 1, 'brick', 'roofB'], ['shop', 26, -14, 0, 'plasterW', 'roofR'], ['house', 62, 12, 3, 'wood', 'roofG'], ['garage', 100, -4, 3, 'brick', 'roofB'],
  ['house', -58, -56, 2, 'wood', 'roofR'], ['house', 82, -56, 1, 'plasterW', 'roofB'],
].map(([type, x, z, rot, mat, roof]) => ({ type, x, z, rot, mat, roof }));
/** Крижані гряди: ламані, крізь які не пройти; проходи між ними складають лабіринт. */
const W1 = 84, W2 = 34, W3 = -36, W4 = -76, E0 = 150;
export const RIDGES = [
  [[-E0, W1], [-76, W1 - 3]], [[-64, W1 - 2], [52, W1 + 2]], [[64, W1], [E0, W1]], [[12, W1], [9, 62], [13, 52]], // перша гряда: два проходи
  [[-E0, W2], [-98, W2 + 2]], [[-86, W2 - 1], [78, W2 + 1]], [[90, W2], [E0, W2]], // друга: лівий прохід веде в глухий двір
  [[-50, W2], [-52, 0], [-49, W3]], [[-E0, W3], [-26, W3 - 2]], [[-14, W3], [108, W3 + 2]], [[120, W3], [E0, W3]], // третя: правий прохід теж глухий
  [[34, W3], [31, -55], [35, W4]], [[-E0, W4], [-92, W4 + 2]], [[-80, W4], [E0, W4 - 2]],
].map((l) => l.map(([x, z]) => [x, z]));
const FENCE = [[-12, 24, -12, 32], [70, 24, 86, 24], [-96, -20, -84, -20]];
/** Люди: [вигляд і поза 0..11, x, z, поворот або null: тікає від Серця]. */
export const FOLK = [
  [0, -3, -92, null], [1, 5, -90, null], [6, -8, -98, 2.4], [7, 9, -101, -2.1], [8, -6, -110, 0.9], [9, 7, -112, -0.8], // ті, хто стояв коло Серця
  [2, -40, -84, null], [0, -66, -82, null], [3, -84, -70, null], [1, -70, -64, null], [4, -40, -46, null], [2, -22, -42, null], [5, -18, -30, null], // натовп біжить із селища
  [10, -4, -6, 1.1], [11, -1.6, -5, -2], [6, 3, 4, 0.4], [3, 18, 2, null], [0, 40, 20, null], [1, 74, 26, null], [4, 84, 33, null], [5, 30, 22, null], // майдан
  [7, -108, -14, 1.8], [10, -100, 12, 2.6], [8, 92, -52, 0.3], [9, -30, 48, 3.5], [11, -28.4, 47, 0.4], [2, 20, 70, null], [3, -70, 78, null], [0, -18, 100, null], [5, 14, 108, null],
];
/** Звірі: [вид, рух, мить, x, z, поворот або null]. */
export const BEASTS = [
  ['deer', 'run', 0.18, 62, 76, null], ['deer', 'run', 0.34, 68, 92, null], ['wolf', 'run', 0.12, 84, 66, -2.2], ['wolf', 'run', 0.28, 88, 60, -2.1], ['wolf', 'attack', 0.3, 74, 72, -2.4],
  ['cow', 'eat', 0.8, -62, 12, 0.6], ['cow', 'walk', 0.4, -66, 20, 1.9], ['horse', 'run', 0.2, -92, 20, null], ['horse', 'run', 0.42, 52, -22, null],
  ['dog', 'attack', 0.25, 10, -6, 2.6], ['dog', 'run', 0.2, -20, -26, null], ['chicken', 'run', 0.1, -34, 44, null], ['chicken', 'eat', 0.4, -37, 46, 0.5], ['chicken', 'run', 0.22, -40, 45, 2], ['hare', 'run', 0.16, 30, 96, null], ['fox', 'run', 0.2, -44, 98, null], ['boar', 'run', 0.2, 112, -62, null],
];
const CARS = [[14, 20, 0], [-2, 46, 1], [70, -24, 1], [-120, 40, 0]];

const seed = (x, z, k) => hash2(Math.round(x * 7), Math.round(z * 7), k);
const away = (x, z) => Math.atan2(-(x - CORE.x), -(z - CORE.z));
let PROPS = null;
/** Усе крижане: { type, x, z, rot, r, h, dy } від середини світу. r: 0, якщо крізь річ можна пройти. box: [півширина, пів довжина] замість кола. */
export function pocketProps() {
  if (PROPS) return PROPS; const out = [], put = (type, x, z, rot, r = 0, h = 0, more = {}) => out.push({ type, x, z, rot, r, h, ...more });
  const n = Math.round(Math.PI * 2 * POCKET.R / 6.4); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, R = POCKET.R + (seed(i, 1, 4) - 0.5) * 3, x = Math.cos(a) * R, z = Math.sin(a) * R; put(`icespire:${i % 4}`, x, z, seed(x, z, 1) * 6.28, 4.3, 26); } // вінець довкола всього світу
  for (const l of RIDGES) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / 3.4)); for (let j = i > 1 ? 1 : 0; j <= k; j++) { const t = j / k, edge = Math.min(j, k - j) < 2 ? 0.25 : 1, x = lerp(a[0], b[0], t) + (seed(j, a[0], 2) - 0.5) * 1.6 * edge, z = lerp(a[1], b[1], t) + (seed(j, a[1], 3) - 0.5) * 2.4 * edge; if (Math.hypot(x, z) > POCKET.R - 2) continue; put(`icewall:${Math.floor(seed(x, z, 5) * 5)}`, x, z, seed(x, z, 6) * 6.28, 2.25, 6.5); } }
  for (const [k, x, z, yaw] of FOLK) put(`icefolk:${k}`, x, z, yaw ?? away(x, z) + (seed(x, z, 7) - 0.5) * 0.7, 0.34, 1.75);
  for (const [type, act, t, x, z, yaw] of BEASTS) put(`icebeast:${type}:${act}:${t}`, x, z, yaw ?? away(x, z) + (seed(x, z, 8) - 0.5) * 0.5, { cow: 0.8, horse: 0.8, deer: 0.6, boar: 0.5 }[type] ?? 0.3, { cow: 1.5, horse: 1.7, deer: 1.3 }[type] ?? 0.7);
  for (const [x, z, q] of CARS) put('icecar', x, z, q * Math.PI / 2, 0, 1.45, { box: q % 2 ? [2.2, 0.95] : [0.95, 2.2] });
  for (let i = 0; i < 26; i++) { const a = i * 2.399, R = 9 + (i % 5) * 2.1 + seed(i, 3, 9) * 2, x = CORE.x + Math.cos(a) * R, z = CORE.z + Math.sin(a) * R; if (z > CORE.z + 5 && Math.abs(x) < 12) continue; if (FOLK.some((f) => Math.hypot(f[1] - x, f[2] - z) < 2.4)) continue; put(`iceburst:${i % 3}`, x, z, Math.atan2(x - CORE.x, z - CORE.z), 0.75, 2.4); } // шпичаки стирчать від Серця назовні
  put('icelake', CORE.x, CORE.z, 0, 0, 0, { dy: 0.05 }); put('icealtar', CORE.x, CORE.z, 0, 0, 1.02, { box: [0.5, 0.5] });
  for (let i = 0; i < 150; i++) { const a = seed(i, 11, 11) * 6.28, R = Math.sqrt(seed(i, 12, 12)) * (POCKET.R - 9), x = Math.cos(a) * R, z = Math.sin(a) * R; if (HOUSES.some((b) => Math.hypot(b.x - x, b.z - z) < 11) || Math.hypot(x - ENTRY.x, z - ENTRY.z) < 12 || Math.hypot(x - CORE.x, z - CORE.z) < 22) continue; put(`iceshard:${i % 4}`, x, z, seed(i, 13, 13) * 6.28); } // дрібні кристали під ногами
  for (let i = 0; i < 9; i++) put(`icebird:${i % 2}`, -14 + seed(i, 21, 1) * 40, -52 + seed(i, 22, 1) * 90, 3.1 + seed(i, 23, 1), 0, 0, { dy: 6 + seed(i, 24, 1) * 7 }); // зграя застигла в польоті
  for (const [x0, z0, x1, z1] of FENCE) for (let i = 0, k = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2); i <= k; i++) put('icepost', lerp(x0, x1, i / k), lerp(z0, z1, i / k), x0 === x1 ? Math.PI / 2 : 0, 0.16, 1.1);
  return PROPS = out;
}
/** Голі дерева між будинками: { type, x, z, s, rot }. */
export function pocketTrees() {
  const all = pocketProps(), out = []; for (let i = 0; i < 260 && out.length < 74; i++) { const a = seed(i, 31, 1) * 6.28, R = Math.sqrt(seed(i, 32, 1)) * (POCKET.R - 8), x = Math.cos(a) * R, z = Math.sin(a) * R; if (HOUSES.some((b) => Math.hypot(b.x - x, b.z - z) < 12) || Math.hypot(x - ENTRY.x, z - ENTRY.z) < 14 || Math.hypot(x - CORE.x, z - CORE.z) < 27 || all.some((p) => p.r && Math.hypot(p.x - x, p.z - z) < p.r + 2.2) || all.some((p) => p.box && Math.hypot(p.x - x, p.z - z) < 4) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) continue; out.push({ type: seed(i, 33, 1) < 0.6 ? 'birch' : 'pine', x, z, s: 0.75 + seed(i, 34, 1) * 0.5, rot: seed(i, 35, 1) * 6.28 }); } return out;
}
