import { hash2, lerp, noise2, smoothstep } from './rng.js';

/*
 * «Корінь Каменя»: найглибший світ за Розломом, відкривається рідко (BREACH.root). Посередині сам Корінь Першокаменя, довкола нього шматки шести епох цієї землі, вирвані Зсувами.
 * Лише дані, без імпортів світу. Складає breachland.js, правила (пам'яті, биття Кореня) у breach.js, моделі src/client/root3d.js: габарити мають збігатися.
 * Координати від середини світу; гість приходить із півдня (z > 0), як і в «Замерзлому селищі».
 */
const TAU = Math.PI * 2, R = 148, seed = (x, z, k) => hash2(Math.round(x * 7) + 9001, Math.round(z * 7), k), turn = (a, d) => [Math.sin(a) * d, Math.cos(a) * d];
/** Де лежить Серце: під Коренем, з того боку, звідки приходять. */
export const ROOTCORE = { x: 0, z: 11.5 };
/** Корінь Першокаменя: радіус, до якого не підступити. */
export const TRUNK = 8.5;
/** Епохи по колу: камінь пам'яті посередині кожної. a: напрям від Кореня (0 південь, проти годинника). text: що чує той, хто торкнувся. */
export const EPOCHS = [
  { key: 'mammoth', a: 0.72, name: 'Кам\'яна доба', text: 'Сніг, кістяна оселя, вогонь. Люди сидять колом і слухають, як гуде земля' },
  { key: 'clay', a: 1.75, name: 'Мальована глина', text: 'Жінка веде пальцем спіраль по мокрій глині. За полем пахне хлібом і димом' },
  { key: 'prince', a: 2.7, name: 'Княжий Чорнобиль', text: 'Дзвін на вежі. Хтось біжить стіною й кричить, що за річкою вогні' },
  { key: 'cossack', a: 3.58, name: 'Козацька застава', text: 'Іржуть коні, на вишці спить вартовий. До моря сім днів дороги' },
  { key: 'war', a: 4.53, name: 'Сорок третій', text: 'Окоп, мокра глина, чужа мова за дротом. Вранці наказано йти через річку' },
  { key: 'atom', a: 5.56, name: 'Вісімдесят шостий', text: 'Квітнева ніч, відчинене вікно. На дитячому майданчику ще світиться ліхтар' },
].map((e) => { const [x, z] = turn(e.a, 84); return { ...e, x, z }; });
const spin = (e, u, v) => { const s = Math.sin(e.a), c = Math.cos(e.a); return [e.x + c * u + s * v, e.z - s * u + c * v]; }; // u вбік, v від Кореня

/** Будівлі з шаблонів: [епоха, вбік, від Кореня, вид, чверть оберту, стіни, дах]. */
const HOUSE = [[2, 15, 15, 'barn', 0, 'wood', 'roofB'], [3, -14, 12, 'house', 1, 'plasterW', 'roofB'], [3, 15, 20, 'shed', 0, 'wood', 'roofB'], [4, -15, 14, 'house', 2, 'wood', 'roofB'], [5, 16, 12, 'shop', 1, 'brick', 'roofG'], [5, -16, 16, 'garage', 3, 'brick', 'roofG']];
export const ROOTHOUSES = HOUSE.map(([i, u, v, type, rot, mat, roof]) => { const [x, z] = spin(EPOCHS[i], u, v); return { type, x: Math.round(x), z: Math.round(z), rot, mat, roof }; });
/** Речі епох: [модель, вбік, від Кореня, поворот, висота, пів ширини, пів довжини (немає: колом)]. Ставляться рівно по сторонах світу, щоб коробка збігалася. */
const THINGS = {
  mammoth: [['tuskhut', -11, 8, 0, 2.6, 2.5], ['tuskhut', 10, 11, 2, 2.6, 2.5], ['oldfire', 0, 7, 0, 0.3, 0], ['menhir:0', -8, -7, 0.3, 3.2, 0.7], ['menhir:1', 7, -8, 1, 3.8, 0.75], ['menhir:2', 15, -2, 2, 2.9, 0.65], ['menhir:1', -16, -2, 2.4, 3.5, 0.75], ['menhir:0', 0, 20, 1.1, 3.4, 0.7], ['bones', -3, 13, 1, 0.5, 0], ['bones', 18, 7, 3, 0.5, 0]],
  clay: [['clayhut', -11, 9, 0, 3.4, 2.6, 3.4], ['clayhut', 12, 10, 1, 3.4, 3.4, 2.6], ['kiln', 2, 15, 0, 2, 1.25], ['bigpot:0', -4, 5, 0, 1.15, 0.45], ['bigpot:1', -5.2, 6.1, 1, 1.15, 0.45], ['bigpot:0', 6, 4, 2, 1.15, 0.45], ['bigpot:1', 3.6, 12.6, 2, 1.15, 0.45], ['clayhut', 0, 27, 0, 3.4, 2.6, 3.4], ['menhir:3', -14, -6, 0, 1.9, 0.5], ['menhir:3', 14, -6, 1, 1.9, 0.5]],
  prince: [['logwall', -9, -8, 0, 3.6, 3, 0.35], ['logwall', -15.2, -8, 0, 3.6, 3, 0.35], ['logwall', 9, -8, 0, 3.6, 3, 0.35], ['logwall', 15.2, -8, 0, 3.6, 3, 0.35], ['belltower', -13, 9, 0, 9, 1.7, 1.7], ['woodidol', 4, 6, 1, 2.6, 0.35], ['cart', 2, 15, 1, 1.4, 1.7, 1]],
  cossack: [['watchpost', 12, 3, 0, 8, 1.5, 1.5], ['cannon', -5, -5, 0, 1.1, 0.7, 1.2], ['cannon', 4, -7, 0, 1.1, 0.7, 1.2], ['gabion', -7.4, -7, 0, 1.5, 0.75], ['gabion', -2.4, -7.5, 0, 1.5, 0.75], ['gabion', 6.8, -8.6, 0, 1.5, 0.75], ['gabion', 1.5, -9, 0, 1.5, 0.75], ['cart', 2, 12, 0, 1.4, 1, 1.7], ['oldfire', -3, 7, 0, 0.3, 0]],
  war: [['bagwall', -8, -6, 0, 1.25, 1.6, 0.4], ['bagwall', -4.6, -6.4, 0, 1.25, 1.6, 0.4], ['bagwall', 8, -7, 0, 1.25, 1.6, 0.4], ['hedgehog', 0, -11, 0.4, 1.3, 0.8], ['hedgehog', 13, -10, 1.2, 1.3, 0.8], ['hedgehog', -14, -11, 2, 1.3, 0.8], ['tankhull', 12, 9, 0, 2.3, 1.55, 3.1], ['burntstove', -2, 14, 0, 3.6, 0.9, 0.9], ['hedgehog', 4, 22, 0, 1.3, 0.8]],
  atom: [['panelbit:0', -10, 5, 0, 9, 4.2, 0.2], ['panelbit:1', -14.4, 8.8, 0, 6, 0.15, 4], ['swings', 4, 3, 0, 2.2, 0], ['lamppole', 0, -6, 0, 6.5, 0.16], ['lamppole', 11, -4, 2, 6.5, 0.16], ['gondola', 6, 20, 0.5, 2.3, 1], ['phonebox', -5, -8, 0, 2.4, 0.5, 0.5], ['icecar', -2, 15, 1, 1.45, 2.2, 0.95]],
};
/** Чорне коріння між епохами: ламані від Кореня до краю з проходом, ще й сховок від його биття. */
const ARMS = EPOCHS.map((e, i) => { const b = EPOCHS[(i + 1) % 6].a + (i === 5 ? TAU : 0), a = (e.a + b) / 2; return { a, gap: i === 5 ? 0 : 58 + (i % 3) * 26 }; });

let PROPS = null;
/** Усі речі світу в тому ж вигляді, що й pocketProps у breachdata.js. */
export function rootProps() {
  if (PROPS) return PROPS; const out = [], put = (type, x, z, rot, r = 0, h = 0, more = {}) => out.push({ type, x, z, rot, r, h, ...more });
  const n = Math.round(TAU * R / 7); for (let i = 0; i < n; i++) { const [x, z] = turn(i / n * TAU, R + (seed(i, 1, 4) - 0.5) * 3); put(`rootspire:${i % 4}`, x, z, seed(x, z, 1) * TAU, 4.6, 26); }
  put('firststone', 0, 0, 0, TRUNK, 60); put('rootaltar', ROOTCORE.x, ROOTCORE.z, 0, 0, 1.02, { box: [0.55, 0.55] });
  for (const [k, { a, gap }] of ARMS.entries()) { if (!gap) continue; let side = 0; for (let d = TRUNK + 7; d < R - 4; d += 4.4) { side = Math.sin(d * 0.06 + k * 1.7) * 6 * Math.min(1, (d - TRUNK) / 30); if (Math.abs(d - gap) < 6) continue; const [x, z] = turn(a, d), X = x + Math.cos(a) * side, Z = z - Math.sin(a) * side, s = 1.25 - d / R * 0.45; put(`rootarm:${Math.floor(seed(X, Z, 5) * 4)}`, X, Z, a + Math.cos(d * 0.06 + k * 1.7) * 0.35 + (seed(X, Z, 6) - 0.5) * 0.2, 2.5, 2.7 * s); } }
  for (const [i, e] of EPOCHS.entries()) { put(`memo:${i}`, e.x, e.z, e.a + Math.PI, 0.55, 2.3, { memo: i }); for (const [type, u, v, q, h, w, l] of THINGS[e.key]) { const [x, z] = spin(e, u, v); if (l) put(type, x, z, [0, 1].includes(q) ? q * Math.PI / 2 : 0, 0, h, { box: [w, l] }); else put(type, x, z, q, w, h); } }
  for (let i = 0; i < 46; i++) { const a = i * 2.399, d = 13 + (i % 7) * 2.1, [x, z] = turn(a, d); if (Math.hypot(x - ROOTCORE.x, z - ROOTCORE.z) < 4 || (z > 0 && Math.abs(x) < 3.4)) continue; put(`rootthorn:${i % 3}`, x, z, a, 0.5, 1.9); } // паростки довкола Кореня
  for (let i = 0; i < 130; i++) { const [x, z] = turn(seed(i, 11, 11) * TAU, 18 + Math.sqrt(seed(i, 12, 12)) * (R - 30)); if (ROOTHOUSES.some((b) => Math.hypot(b.x - x, b.z - z) < 10) || Math.hypot(x, z - 124) < 10) continue; put(`rootshard:${i % 4}`, x, z, seed(i, 13, 13) * TAU); }
  for (let i = 0; i < 16; i++) { const [x, z] = turn(i / 16 * TAU + seed(i, 2, 2) * 0.3, 34 + seed(i, 3, 3) * 95); put(`epochbit:${i % 5}`, x, z, seed(i, 4, 4) * TAU, 0, 0, { dy: 17 + seed(i, 5, 5) * 26 }); } // шматки землі, що так і не впали
  return PROPS = out;
}
/** Дерева різних епох: лише по краях. */
export function rootTrees() {
  const all = rootProps(), out = []; for (let i = 0; i < 260 && out.length < 54; i++) { const [x, z] = turn(seed(i, 31, 1) * TAU, 60 + Math.sqrt(seed(i, 32, 1)) * 80); if (ROOTHOUSES.some((b) => Math.hypot(b.x - x, b.z - z) < 12) || Math.hypot(x, z - 124) < 14 || EPOCHS.some((e) => Math.hypot(e.x - x, e.z - z) < 7) || all.some((p) => p.r && Math.hypot(p.x - x, p.z - z) < p.r + 2.4) || all.some((p) => p.box && Math.hypot(p.x - x, p.z - z) < Math.max(...p.box) + 2.4) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) continue; out.push({ type: seed(i, 33, 1) < 0.5 ? 'birch' : 'pine', x, z, s: 0.75 + seed(i, 34, 1) * 0.5, rot: seed(i, 35, 1) * TAU }); } return out;
}
/** Висота землі від середини світу: чаша, посеред якої стоїть Корінь; кожна епоха на своїй рівній латці. */
export function rootRaw(x, z) {
  const r = Math.hypot(x, z); let h = 5.2 + smoothstep(12, 60, r) * 2.2 + (noise2(x / 34, z / 34, 511) - 0.5) * 3 + (noise2(x / 11, z / 11, 512) - 0.5) * 0.7;
  h = lerp(4.6, h, smoothstep(13, 26, r)); h = lerp(7, h, smoothstep(8, 20, Math.hypot(x, z - 124)));
  for (const e of EPOCHS) h = lerp(6.8 + Math.sin(e.a * 3) * 0.9, h, smoothstep(24, 37, Math.hypot(x - e.x, z - e.z)));
  return h + smoothstep(R - 4, 245, r) * (34 + noise2(x / 45, z / 45, 513) * 30);
}
