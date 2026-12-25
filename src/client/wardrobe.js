import * as THREE from 'three';
import { capsule, ellipsoid, mesh, rbox, smax, smin } from './sdf.js';
import { P, ball, box, cap, cyl, merge, torus } from './parts.js';
import { clamp, noise2 } from '../sim/rng.js';
import { headShape, trunk } from './human.js';

/*
 * Вигляд гардероба (числа речей у sim/wear.js).
 * WEAR: що фарбує й кроїть тіло. top/pants/shoes: колір; cut: крій верху, leg: крій штанів, boot: вид взуття (human.js); tp/pp: візерунок [назва, кольори].
 * RIGID: тверде на кістках. PACKS: габарити рюкзаків [ширина, висота, глибина].
 */
const FLORA = ['flora', '#3f4a2c', '#6d6a45', '#2b2a20'], PIXEL = ['pixel', '#5b6146', '#7c7a5c', '#3c3f30'], MULTI = ['multi', '#7a7050', '#5a5f3e', '#94886a'], SNOW = ['pixel', '#d9dcd9', '#b4bab8', '#8c9492'], GORKA = ['gorka', '#7a7a52', '#4a4d36'];
export const WEAR = {
  tshirt: { top: '#8c2f2b', cut: 'tee' }, telnyashka: { top: '#d5d6d0', cut: 'long', tp: ['stripe', '#2c4466'] }, shirt: { top: '#8a3a30', cut: 'long', tp: ['plaid', '#2b2c30', '#c9b68c'] }, sweater: { top: '#7b6a4c', cut: 'plain', tp: ['knit', '#d3c6a2', '#5a3a30'] },
  hoodie: { top: '#5c6470', cut: 'hood' }, tracktop: { top: '#20283a', cut: 'plain', tp: ['track', '#d8dad6'] }, denim: { top: '#42597a', cut: 'long', tp: ['denim', '#c39a4f'] }, leather: { top: '#2b2422', cut: 'long', tp: ['shine', '#4a3f3a'] }, puffer: { top: '#8c4a22', cut: 'puffer' },
  raincoat: { top: '#c2a12c', cut: 'coat' }, medcoat: { top: '#d6dad6', cut: 'coat', tp: ['cross', '#a5322a'] }, workjacket: { top: '#c2551b', cut: 'heavy', tp: ['hivis', '#c9ccc2'] }, vatnyk: { top: '#4a4d45', cut: 'heavy', tp: ['quilt'] }, jacket: { top: '#5a5a3c', cut: 'heavy' },
  hazmat: { top: '#b3a23a', cut: 'coat', tp: ['tape', '#2e3126'] }, milcoat: { top: '#4e5a3e', cut: 'heavy', tp: FLORA }, ubacs: { top: '#6b664a', cut: 'plain', tp: ['ubacs', ...MULTI.slice(1)] }, fieldjacket: { top: '#5d6040', cut: 'heavy' }, gorka: { top: '#7a7a52', cut: 'hood', tp: GORKA },
  winterparka: { top: '#d9dcd9', cut: 'puffer', tp: SNOW }, ghillie: { top: '#59602f', cut: 'ghillie', tp: ['leaves', '#3d4a22', '#7d7440', '#5b4a2c'] }, softshell: { top: '#4a4d44', cut: 'hood', tp: ['panel', '#2b2d2a'] },
  shorts: { pants: '#7a6f52', leg: 'shorts' }, jeans: { pants: '#3b4a61', leg: 'slim', pp: ['denim', '#b38f4c'] }, slacks: { pants: '#2c2d32', leg: 'slim' }, trackpants: { pants: '#20283a', leg: 'wide', pp: ['track', '#d8dad6'] }, workpants: { pants: '#2f4260', leg: 'cargo', pp: ['hivis', '#c9ccc2'] }, leatherpants: { pants: '#241f1d', leg: 'slim', pp: ['shine', '#453a35'] },
  wadded: { pants: '#4d4a40', leg: 'wide', pp: ['quilt'] }, cargopants: { pants: '#565339', leg: 'cargo' }, rubberpants: { pants: '#3a4236', leg: 'wide', pp: ['shine', '#5a6452'] }, milpants: { pants: '#4e5a3e', leg: 'cargo', pp: FLORA }, gorkapants: { pants: '#7a7a52', leg: 'wide', pp: GORKA }, winterpants: { pants: '#d9dcd9', leg: 'wide', pp: SNOW }, combatpants: { pants: '#7a7050', leg: 'cargo', pp: MULTI },
  shoes: { shoes: '#1d1715', boot: 'low' }, sneakers: { shoes: '#8a867e', boot: 'low', sole: '#d8d4c8' }, gumboots: { shoes: '#2c4434', boot: 'high' }, valenky: { shoes: '#6b665f', boot: 'high', sole: '#1c1a18' }, hiking: { shoes: '#6a4a2c', boot: 'mid', sole: '#26241f' }, workboots: { shoes: '#8f6330', boot: 'mid', sole: '#2a2420' }, kirza: { shoes: '#1c1a18', boot: 'high' },
  boots: { shoes: '#2e2620', boot: 'mid' }, winterboots: { shoes: '#4c4638', boot: 'mid', sole: '#1d1c1a' }, tacshoes: { shoes: '#5a5644', boot: 'low', sole: '#2b2b26' }, assaultboots: { shoes: '#73684a', boot: 'mid', sole: '#2b2820' },
};
export const GLOVES = { gloves: '#94713f', woolgloves: '#5a2f36', mittens: '#6a5138', rubbergloves: '#6f9db0', leathergloves: '#33241c', tacgloves: '#4d4c3a', armorgloves: '#23252a' };
export const PACKS = { sling: [0.26, 0.2, 0.1], sack: [0.3, 0.42, 0.2], schoolbag: [0.27, 0.34, 0.13], sportbag: [0.5, 0.24, 0.22], medpack: [0.31, 0.42, 0.18], huntpack: [0.32, 0.46, 0.2], backpack: [0.31, 0.5, 0.19], milpack: [0.36, 0.56, 0.22], assaultpack: [0.3, 0.42, 0.18], raidpack: [0.36, 0.58, 0.24], expedition: [0.36, 0.72, 0.25] };

const COL = {}, K = (h) => (COL[h] ??= new THREE.Color(h));
/** Фарбує точку візерунком. ax: відстань від осі тіла. */
export function pattern(t, x, y, z, c) {
  if (!t) return; const [k, a, b, d] = t, ax = Math.abs(x), n = (s, o) => noise2(x * s + o, y * s + z * s * 0.8 + o * 2, 5);
  if (k === 'flora') { if (n(9, 3) > 0.52) c.copy(K(b)); if (n(11, 17) > 0.6) c.copy(K(a)); if (n(15, 31) > 0.66) c.copy(K(d)); }
  else if (k === 'pixel') { const q = 0.022, X = Math.round(x / q) * q, Y = Math.round(y / q) * q, Z = Math.round(z / q) * q, m = (s, o) => noise2(X * s + o, Y * s + Z * s + o, 5); if (m(12, 3) > 0.5) c.copy(K(b)); if (m(14, 17) > 0.58) c.copy(K(a)); if (m(20, 31) > 0.68) c.copy(K(d)); }
  else if (k === 'multi') { c.lerp(K(b), clamp((n(7, 5) - 0.42) * 6, 0, 0.9)); c.lerp(K(d), clamp((n(12, 21) - 0.6) * 9, 0, 0.8)); if (n(22, 41) > 0.7) c.lerp(K('#463c2a'), 0.8); }
  else if (k === 'stripe') { if (((y % 0.044) + 0.044) % 0.044 < 0.021) c.copy(K(a)); }
  else if (k === 'plaid') { const s = (v) => (((v % 0.075) + 0.075) % 0.075) / 0.075, u = s(x + 0.02), v = s(y); if (u < 0.36) c.lerp(K(a), 0.55); if (v < 0.36) c.lerp(K(a), 0.55); if (Math.abs(u - 0.7) < 0.09 || Math.abs(v - 0.7) < 0.09) c.lerp(K(b), 0.5); }
  else if (k === 'knit') { if (Math.abs(y - 1.3) < 0.055) c.copy(K((Math.sin(x * 130) * 0.018 + y - 1.3) > 0 ? a : b)); if (y < 0.99) c.multiplyScalar(0.8); if (Math.sin(x * 260) > 0.4) c.multiplyScalar(0.88); }
  else if (k === 'track') { const side = y > 1.05 ? Math.abs(z - 0.01) : Math.abs(z), out = y > 1.05 ? ax > 0.19 : ax > 0.12; if (out && (side < 0.007 || Math.abs(side - 0.022) < 0.007)) c.copy(K(a)); if (y > 1.05 && ax < 0.19 && y > 1.36) c.lerp(K(a), Math.abs(y - 1.365) < 0.009 ? 1 : 0); }
  else if (k === 'denim') { c.multiplyScalar(0.9 + n(5, 9) * 0.35); if ((Math.abs(ax - 0.04) < 0.004 && z < 0 && y > 1.1) || Math.abs(y - 1.372) < 0.005 || (y < 0.9 && Math.abs(z) < 0.006)) c.lerp(K(a), 0.55); }
  else if (k === 'shine') c.lerp(K(a), clamp((n(16, 7) - 0.45) * 2.2, 0, 0.7));
  else if (k === 'quilt') { if (((x + 0.5) % 0.05) < 0.011) c.multiplyScalar(0.62); }
  else if (k === 'hivis') { if (y > 1.05 ? Math.abs(y - 1.13) < 0.021 || Math.abs(y - 1.25) < 0.021 : Math.abs(y - 0.3) < 0.021 || Math.abs(y - 0.38) < 0.015) c.copy(K(a)); }
  else if (k === 'cross') { const X = ax > 0.19 ? 9 : x + 0.083, Y = y - 1.32; if (z < 0 && ((Math.abs(X) < 0.009 && Math.abs(Y) < 0.026) || (Math.abs(Y) < 0.009 && Math.abs(X) < 0.026))) c.copy(K(a)); }
  else if (k === 'tape') { if (Math.abs(y - 1.0) < 0.018 || (ax < 0.012 && z < 0 && y > 0.9)) c.copy(K(a)); }
  else if (k === 'gorka') { if (y > 1.05 ? y > 1.35 || (ax > 0.24 && y < 1.2 && y > 1.09) : Math.abs(y - 0.5) < 0.12 && z < 0.02) c.copy(K(b)); }
  else if (k === 'panel') { if (y > 1.36 || (ax > 0.115 && ax < 0.19 && y < 1.3)) c.copy(K(a)); }
  else if (k === 'ubacs') { if (ax > 0.17 || y > 1.4) pattern(['multi', a, b, d], x, y, z, c.copy(K(a))); }
  else if (k === 'leaves') { const q = n(34, 11); c.copy(K(q > 0.62 ? b : q > 0.5 ? a : q > 0.4 ? d : a)); c.multiplyScalar(0.7 + n(80, 3) * 0.7); }
}

const C = (h) => new THREE.Color(h), H = Math.PI / 2;
/** Гладка форма одним кольором або з візерунком; paint(x, y, z, c) додає своє. */
const shell = (f, min, max, cell, color, paint) => { const a = C(color); return mesh(f, min, max, cell, (x, y, z, c) => { c.copy(a); paint?.(x, y, z, c); c.multiplyScalar(0.8 + noise2(x * 60, y * 60 + z * 50, 4) * 0.4); }); };
const CHEST = 1.24, down = (g) => { g.translate(0, -CHEST, 0); return g; }, both = (f) => [-1, 1].flatMap(f);
const cloth = (...g) => g.map((q) => [q, 'cloth']), hard = (parts) => [merge(parts), 'mats'];

// ---------- шоломи й шапки (нуль: основа черепа, обличчя в -z) ----------
const HB = [[-0.17, -0.07, -0.2], [0.17, 0.29, 0.19]];
const bowl = (c, r, cut, thick = 0.006) => (x, y, z) => Math.max(Math.abs(ellipsoid(x, y, z, c, r) + 0.004) - thick, cut(Math.abs(x), z) - y);
/** Форми касок: з них роблять і саму каску, і чохол поверх неї. */
const HELM = {
  helmet: bowl([0, 0.118, 0.012], [0.117, 0.127, 0.138], (ax, z) => 0.098 - Math.max(0, ax - 0.06) * 0.8 - Math.max(0, z) * 0.45 + Math.max(0, -z - 0.06) * 0.6),
  kevlar: bowl([0, 0.12, 0.012], [0.121, 0.129, 0.142], (ax, z) => 0.108 - clamp((ax - 0.05) / 0.05, 0, 1) * 0.052 * clamp((z + 0.07) / 0.05, 0, 1) - Math.max(0, z) * 0.35),
  opscore: bowl([0, 0.122, 0.012], [0.117, 0.125, 0.138], (ax, z) => 0.118 - clamp((z - 0.03) / 0.06, 0, 1) * 0.055 - clamp((ax - 0.05) / 0.05, 0, 1) * 0.004),
  altyn: bowl([0, 0.105, 0.008], [0.132, 0.147, 0.152], (ax, z) => 0.105 - clamp((z + 0.085) / 0.05, 0, 1) * 0.125, 0.009),
};
const strap = (c = '#24241e') => both((s) => [P('matte', box(0.014, 0.12, 0.004), c, [s * 0.083, 0.045, -0.018], [0.35, 0, s * 0.12]), P('matte', box(0.014, 0.075, 0.004), c, [s * 0.045, -0.018, -0.055], [0.9, 0, s * 0.9])]);
const fur = (x, y, z) => (noise2(x * 130, y * 130 + z * 120, 3) - 0.5) * 0.012;
const cone = (r, c) => P('metal', cyl(r, r * 1.08, 0.05, 20), c);
const jar = (x, y, z, ry, c = '#3b4136', r = 0.04) => [P('metal', cyl(r, r * 1.07, 0.05, 22), c, [x, y, z], [H, 0, -ry]), P('matte', cyl(r * 0.7, r * 0.7, 0.054, 18), '#191b16', [x, y, z], [H, 0, -ry])];
const lens = (s, x = 0.034, r = 0.028) => [P('metal', cyl(r, r + 0.002, 0.018, 20), '#26281f', [s * x, 0.095, -0.103], [H, 0, -s * 0.35]), P('glass', cyl(r - 0.005, r - 0.005, 0.02, 20), '#9fb0a4', [s * (x + 0.0005), 0.095, -0.105], [H, 0, -s * 0.35])];

// ---------- жилети й рюкзаки (у метрах фігури) ----------
const pouch = (x, y, z, c, w = 0.075, h = 0.1, ry = 0) => [P('matte', box(w, h, 0.045, 0.012), c, [x, y, z], [0, ry, 0]), P('matte', box(w * 1.03, h * 0.36, 0.05, 0.012), c, [x, y + h * 0.34, z], [0, ry, 0]), P('metal', box(0.012, 0.01, 0.006), '#1b1b18', [x, y + h * 0.17, z - 0.026], [0, ry, 0])];
/** Бронежилет: дві плити, плечі, боки, рядки строп для підсумків. */
function armor(c, dark, { w = 0.29, h = 0.33, t = 0.05, y = 1.27, sides = 0.16, molle = 3, bib = 0 } = {}) {
  return [P('matte', box(w, h, t, 0.02), c, [0, y, -0.142], [0.04, 0, 0]), P('matte', box(w, h + 0.02, t, 0.02), c, [0, y, 0.14]),
    ...both((s) => [P('matte', box(0.055, 0.03, 0.25, 0.01), dark, [s * 0.1, 1.475, 0]), ...(sides ? [P('matte', box(0.03, sides, 0.24, 0.01), dark, [s * 0.175, 1.19, 0])] : [P('matte', box(0.02, 0.035, 0.26, 0.004), dark, [s * 0.17, 1.17, 0])]), ...(bib ? [P('matte', box(0.085, 0.09, 0.2, 0.025), c, [s * 0.205, 1.41, 0.005], [0, 0, -s * 0.55])] : [])]),
    ...Array.from({ length: molle }, (_, i) => [P('matte', box(w * 0.92, 0.014, 0.006, 0.002), dark, [0, y - h * 0.36 + i * 0.045, -0.142 - t / 2 - 0.004], [0.04, 0, 0]), P('matte', box(w * 0.92, 0.014, 0.006, 0.002), dark, [0, y - h * 0.3 + i * 0.07, 0.14 + t / 2 + 0.002])]).flat()];
}
/** М'який жилет за формою тулуба. */
const vestShape = (g = 0.036, low = 0.99) => (x, y, z) => { const ax = Math.abs(x), d = trunk(x, y, z, g); return Math.max(Math.abs(d + 0.006) - 0.009, low - y, y - 1.475, -(Math.hypot((ax - 0.2) * 1.5, y - 1.38) - 0.105), z < 0 ? Math.min(0.03 + Math.max(0, y - 1.25) * 0.28 - ax, 9) : -1, Math.hypot(x, (y - 1.5) * 0.8) < 0.09 && z < 0 ? 0.01 : -1); };
const soft = (color, paint, g, low) => down(shell(vestShape(g, low), [-0.24, 0.94, -0.22], [0.24, 1.5, 0.22], 0.0125, color, paint));
const yoke = (c) => both((s) => [P('matte', box(0.035, 0.3, 0.012, 0.004), c, [s * 0.1, 1.34, -0.125], [-0.12, 0, s * 0.12]), P('matte', box(0.035, 0.02, 0.26, 0.006), c, [s * 0.115, 1.488, 0]), P('matte', box(0.035, 0.34, 0.012, 0.004), c, [s * 0.09, 1.32, 0.137], [0, 0, -s * 0.25])]);
const straps = (c = '#22231c') => both((s) => [P('matte', torus(0.13, 0.017, 22, Math.PI * 1.1), c, [s * 0.108, 1.345, -0.004], [0, H, 0.05], [1.28, 1.17, 1.5])]);
/** Рюкзак: корпус, клапан, кишеня, лямки. o: molle (рядки строп), lid2, bottom (нижнє відділення), mark (хрест), side. */
function pack(id, c, o = {}) {
  const [w, h, d] = PACKS[id], k = o.dark ?? '#22231c', y = 1.46 - h / 2 + (o.up ?? 0), z = 0.135 + d / 2, back = z + d / 2;
  return [P('matte', box(w, h, d, 0.045), c, [0, y, z]), P('matte', box(w * 0.98, h * 0.2, d * 1.08, 0.04), c, [0, y + h * 0.43, z + 0.008]), ...(o.plain ? [] : [P('matte', box(w * 0.8, h * 0.42, 0.07, 0.025), o.pocket ?? c, [0, y - h * 0.2, back + 0.015])]), ...straps(k),
    ...both((s) => [P('matte', box(0.02, h * 0.62, 0.012), k, [s * w * 0.27, y + 0.03, back + (o.plain ? 0.004 : 0.05)]), P('metal', box(0.03, 0.02, 0.016), '#8c8c80', [s * w * 0.27, y + h * 0.05, back + (o.plain ? 0.012 : 0.056)]), ...(o.side === false ? [] : [P('matte', box(0.06, h * 0.45, d * 0.7, 0.02), o.pocket ?? c, [s * (w / 2 + 0.018), y - h * 0.16, z])])]),
    ...(o.molle ? Array.from({ length: o.molle }, (_, i) => P('matte', box(w * 0.78, 0.013, 0.006, 0.002), k, [0, y - h * 0.36 + i * 0.045, back + 0.052])) : []), ...(o.bottom ? [P('matte', box(w * 1.02, h * 0.2, d * 1.05, 0.04), o.bottom, [0, y - h * 0.41, z])] : []),
    ...(o.frame ? both((s) => [P('metal', cyl(0.008, 0.008, h * 0.95, 10), '#8d9296', [s * w * 0.42, y + 0.06, 0.13])]) : []), ...(o.mark ? [P('matte', box(0.03, 0.11, 0.004), '#e8e6de', [0, y - h * 0.16, back + 0.052]), P('matte', box(0.11, 0.03, 0.004), '#e8e6de', [0, y - h * 0.16, back + 0.0525])] : [])].map(down);
}
const strapAcross = (c) => P('matte', torus(0.2, 0.014, 30), c, [0.02, 1.26, 0.0], [0.05, 0.12, 0.75], [0.95, 1.35, 0.12]);

export const RIGID = {
  beanie: ['head', () => cloth(shell((x, y, z) => Math.max(ellipsoid(x, y, z, [0, 0.128, 0.008], [0.092, 0.107, 0.11]) + Math.sin(Math.atan2(x, z) * 38) * 0.0014, 0.125 - y + z * -0.18), [-0.12, 0.05, -0.14], [0.12, 0.26, 0.14], 0.0075, '#3f4a55'))],
  cap: ['head', () => cloth(shell((x, y, z) => Math.min(Math.max(ellipsoid(x, y, z, [0, 0.13, 0.008], [0.09, 0.1, 0.108]), 0.132 - y), Math.max(ellipsoid(x, y, z, [0, 0.137, -0.105], [0.075, 0.03, 0.085]), Math.abs(y - 0.137 - z * 0.12) - 0.005)), [-0.12, 0.08, -0.21], [0.12, 0.25, 0.14], 0.0065, '#46523c'))],
  bandana: ['head', () => cloth(shell((x, y, z) => Math.min(Math.max(ellipsoid(x, y, z, [0, 0.13, 0.01], [0.085, 0.098, 0.105]), 0.128 - z * 0.2 - y), capsule(Math.abs(x), y, z, [0.005, 0.1, 0.112], [0.03, 0.045, 0.125], 0.009, 0.014)), [-0.11, 0.02, -0.13], [0.11, 0.25, 0.155], 0.0068, '#7a2622', (x, y, z, c) => { if (noise2(x * 60, y * 60 + z * 60, 2) > 0.66) c.set('#d8cdb4'); }))],
  panama: ['head', () => cloth(shell((x, y, z) => Math.min(Math.max(ellipsoid(x, y, z, [0, 0.13, 0.008], [0.094, 0.1, 0.112]), 0.13 - y), Math.max(Math.hypot(x, (z - 0.005) * 0.86) - 0.158, Math.abs(y - 0.142 + Math.hypot(x, z) * 0.2 + Math.sin(Math.atan2(x, z) * 3) * 0.007) - 0.0055)), [-0.18, 0.08, -0.2], [0.18, 0.25, 0.21], 0.0075, '#5b5e40', (x, y, z, c) => pattern(FLORA, x * 1.6, y * 1.6, z * 1.6, c)))],
  ushanka: ['head', () => cloth(shell((x, y, z) => { const ax = Math.abs(x), top = Math.max(ellipsoid(x, y, z, [0, 0.14, 0.008], [0.098, 0.112, 0.116]), 0.13 - y), band = Math.max(Math.abs(ellipsoid(x, y, z, [0, 0.155, 0.006], [0.112, 0.15, 0.13]) + 0.006) - 0.011, Math.abs(y - 0.158) - 0.036 - (ax > 0.07 ? 0.016 : 0)); return Math.min(top, band + fur(x, y, z), capsule(ax, y, z, [0.1, 0.06, 0.015], [0.102, 0.15, 0.012], 0.02, 0.02) + fur(x, y, z)); }, HB[0], HB[1], 0.0078, '#4c5140', (x, y, z, c) => { const ax = Math.abs(x); if (y < 0.195 && (Math.hypot(x, z) > 0.1 || ax > 0.088)) c.set('#6a5a46').multiplyScalar(0.7 + noise2(x * 200, y * 200 + z * 180, 2) * 0.7); }), P('metal', cyl(0.014, 0.014, 0.004, 5), '#b3271e', [0, 0.17, -0.138], [H, 0, 0]))],
  beret: ['head', () => cloth(shell((x, y, z) => Math.min(Math.max(ellipsoid(x, y, z, [0, 0.13, 0.008], [0.089, 0.1, 0.108]), Math.abs(y - 0.148) - 0.016), ellipsoid(x - 0.018, y + x * 0.35, z, [0, 0.185, 0.006], [0.122, 0.034, 0.13])), [-0.16, 0.1, -0.15], [0.17, 0.27, 0.16], 0.0068, '#2f5d86', (x, y, z, c) => { if (y + x * 0.1 < 0.158) c.set('#16181a'); }), P('metal', cyl(0.013, 0.013, 0.005, 16), '#c9a545', [0.04, 0.178, -0.121], [H, 0, -0.3]))],
  hardhat: ['head', () => [...cloth(shell((x, y, z) => { const d = ellipsoid(x, y, z, [0, 0.13, 0.008], [0.11, 0.113, 0.132]) - (Math.abs(x) < 0.013 || Math.abs(Math.abs(x) - 0.04) < 0.007 ? 0.004 : 0); return Math.min(Math.max(Math.abs(d) - 0.005, 0.135 - y), Math.max(Math.hypot(x, (z + 0.02) * 0.82) - 0.128, Math.abs(y - 0.137) - 0.0045, z - 0.13)); }, HB[0], HB[1], 0.0072, '#d9871c')), hard(strap())]],
  motohelmet: ['head', () => [...cloth(shell((x, y, z) => { const d = ellipsoid(x, y, z, [0, 0.1, 0.0], [0.125, 0.152, 0.148]), hole = Math.max(Math.abs(y - 0.1) - 0.043, z + 0.035); return smax(Math.max(Math.abs(d + 0.006) - 0.01, -0.03 - y), -hole, 0.008); }, [-0.15, -0.06, -0.18], [0.15, 0.28, 0.17], 0.0075, '#22242a', (x, y, z, c) => { if (Math.abs(Math.abs(x) - 0.03) < 0.011 && y > 0.14) c.set('#c22a20'); })), hard([P('glass', ball(0.1, 3), '#1c2226', [0, 0.1, -0.004], [0, 0, 0], [1.19, 0.5, 1.38])])]],
  tankhelmet: ['head', () => [...cloth(shell((x, y, z) => { const ax = Math.abs(x), rib = Math.abs(((x + 0.5) % 0.042) - 0.021) < 0.011 && y > 0.12 ? 0.009 : 0; return Math.max(Math.min(ellipsoid(x, y, z, [0, 0.122, 0.01], [0.093, 0.107, 0.112]) - rib, capsule(ax, y, z, [0.083, 0.09, 0.008], [0.092, 0.09, 0.008], 0.036, 0.034)), Math.max(0.135 - y, -z - 0.03) > 0 && z < -0.03 ? 0.135 - y : -1, -0.02 - y); }, HB[0], HB[1], 0.0075, '#2a241f')), hard([...strap('#1f1a16'), ...both((s) => [P('matte', cyl(0.028, 0.03, 0.018, 18), '#15130f', [s * 0.126, 0.09, 0.008], [0, 0, H])])])]],
  helmet: ['head', () => [...cloth(shell(HELM.helmet, HB[0], HB[1], 0.0075, '#4b553d')), hard(strap())]],
  kevlar: ['head', () => [...cloth(shell(HELM.kevlar, HB[0], HB[1], 0.0072, '#5b5d49')), hard([...strap(), P('matte', box(0.05, 0.022, 0.012, 0.004), '#3a3c30', [0, 0.185, -0.117], [-0.45, 0, 0])])]],
  opscore: ['head', () => [...cloth(shell(HELM.opscore, HB[0], HB[1], 0.0068, '#6d654b')), hard([...strap('#2b2a22'), P('metal', box(0.045, 0.05, 0.012, 0.004), '#1c1d1b', [0, 0.188, -0.118], [-0.5, 0, 0]), ...both((s) => [P('matte', box(0.012, 0.018, 0.12, 0.004), '#23241f', [s * 0.116, 0.143, 0.012], [0.12, 0, s * 0.18]), P('matte', box(0.004, 0.045, 0.06, 0.002), '#4a4534', [s * 0.099, 0.195, 0.03], [0, 0, s * 0.75]), P('matte', box(0.03, 0.007, 0.07, 0.003), '#23241f', [s * 0.03, 0.247, 0.0])])])]],
  altyn: ['head', () => [...cloth(shell(HELM.altyn, HB[0], [0.17, 0.29, 0.19], 0.0078, '#39423a')), hard([P('metal', box(0.18, 0.016, 0.02, 0.005), '#23282a', [0, 0.178, -0.127], [-0.35, 0, 0]), ...both((s) => [P('metal', cyl(0.018, 0.018, 0.02, 16), '#23282a', [s * 0.132, 0.13, -0.045], [0, 0, H])]), P('matte', box(0.012, 0.02, 0.05, 0.004), '#23282a', [0.03, 0.247, 0.02])])]],
  // ---------- обличчя ----------
  mask: ['head', () => cloth(shell((x, y, z) => Math.max(headShape(false)(x, y, z) - 0.006, -ellipsoid(x, y, z, [0, 0.098, -0.095], [0.056, 0.017, 0.05]), -0.05 - y), [-0.12, -0.06, -0.14], [0.12, 0.24, 0.13], 0.0062, '#22242a'))],
  scarf: ['head', () => cloth(shell((x, y, z) => Math.min(...[-0.05, -0.02, 0.008].map((h, i) => Math.hypot(Math.hypot(x, (z - 0.012) * 0.95) - 0.083 - i * 0.002, y - h - z * 0.25 - Math.sin(Math.atan2(x, z) * 2 + i) * 0.006) - 0.02), rbox(x + 0.045, y, z, [0, -0.13, -0.115], [0.034, 0.08, 0.009], 0.008)) + Math.sin(y * 420) * 0.0007, [-0.14, -0.22, -0.16], [0.14, 0.07, 0.15], 0.0085, '#7d2f2c', (x, y, z, c) => { if (y < -0.1 && Math.sin(y * 110) > 0.2) c.set('#c8b88e'); }))],
  shemagh: ['head', () => cloth(shell((x, y, z) => Math.max(smin(headShape(false)(x, y, z) - 0.012, Math.hypot(Math.hypot(x, z - 0.01) - 0.078, (y + 0.035) * 0.8) - 0.03, 0.03) + Math.sin(y * 150 + x * 40) * 0.0022, y - 0.075 - Math.max(0, z) * 0.5, -0.1 - y), [-0.14, -0.1, -0.15], [0.14, 0.14, 0.15], 0.0075, '#8a7f5c', (x, y, z, c) => { if (Math.sin((x + y) * 210) * Math.sin((x - y) * 210) > 0.25) c.set('#2c2b26'); }))],
  respirator: ['head', () => [hard([P('matte', ball(0.04, 3), '#5a6068', [0, 0.034, -0.082], [0.15, 0, 0], [1.05, 1.0, 0.95]), ...both((s) => [P('matte', cyl(0.027, 0.029, 0.02, 20), '#a84f86', [s * 0.043, 0.022, -0.098], [H, 0, -s * 0.7]), P('matte', box(0.005, 0.012, 0.13), '#22242a', [s * 0.074, 0.05, -0.02], [-0.25, s * 0.12, 0])])])]],
  gasmask: ['head', () => [hard([P('matte', ball(0.078, 3), '#2f352c', [0, 0.065, -0.03], [0, 0, 0], [1.02, 1.2, 1.08]), ...both((s) => lens(s)), ...jar(0, 0.02, -0.13, 0), P('matte', torus(0.088, 0.006, 24), '#1d1f1a', [0, 0.09, 0.0], [H - 0.2, 0, 0])])]],
  panomask: ['head', () => [hard([P('matte', ball(0.08, 3), '#1c1e1d', [0, 0.066, -0.028], [0, 0, 0], [1.02, 1.22, 1.06]), P('glass', ball(0.072, 3), '#8fa3a0', [0, 0.092, -0.046], [0, 0, 0], [1.04, 0.62, 0.98]), P('matte', cyl(0.022, 0.026, 0.03, 18), '#2a2d2b', [0, 0.018, -0.112], [H + 0.2, 0, 0]), P('matte', torus(0.09, 0.006, 24), '#141514', [0, 0.095, 0], [H - 0.2, 0, 0])])]],
  warmask: ['head', () => cloth(shell((x, y, z) => { const ax = Math.abs(x), d = headShape(false)(x, y, z); return Math.max(Math.abs(d - 0.013) - 0.004, z + 0.012, y - 0.155, -0.022 - y, -rbox(ax, y, z, [0.034, 0.1, -0.09], [0.021, 0.0105, 0.05], 0.007), -Math.max(Math.abs(((y + 0.5) % 0.011) - 0.0055) - 0.0022, ax - 0.02, Math.abs(y - 0.03) - 0.018)); }, [-0.12, -0.04, -0.15], [0.12, 0.17, 0.0], 0.0052, '#33362f'))],
  // ---------- жилети ----------
  hivis: ['chest', () => cloth(soft('#c7d62a', (x, y, z, c) => { if (Math.abs(y - 1.08) < 0.022 || Math.abs(y - 1.2) < 0.022 || (Math.abs(Math.abs(x) - 0.1) < 0.02 && y > 1.2)) c.set('#d3d6d2'); }))],
  fishvest: ['chest', () => [...cloth(soft('#7a7350')), hard([[-0.1, 1.33, 0.07, 0.07], [0.1, 1.33, 0.07, 0.07], [-0.1, 1.23, 0.08, 0.07], [0.1, 1.23, 0.08, 0.07]].flatMap(([x, y, w, h]) => pouch(x, y, -0.158, '#6c6545', w, h, x * -1.2)).map(down))]],
  belt: ['chest', () => [hard([P('matte', torus(0.17, 0.02, 32), '#4b4a32', [0, 1.0, 0], [H, 0, 0], [1.02, 0.82, 1.3]), P('metal', box(0.05, 0.045, 0.012, 0.003), '#b79a50', [0, 1.0, -0.163]), ...both((s) => [P('matte', box(0.03, 0.44, 0.008, 0.003), '#4b4a32', [s * 0.095, 1.24, -0.13], [-0.03, 0, s * 0.03]), P('matte', box(0.03, 0.014, 0.25, 0.004), '#4b4a32', [s * 0.1, 1.485, 0]), P('matte', box(0.03, 0.46, 0.008, 0.003), '#4b4a32', [s * 0.055, 1.25, 0.135], [0, 0, -s * 0.18])])].map(down))]],
  chestrig: ['chest', () => [hard([P('matte', box(0.33, 0.14, 0.03, 0.01), '#5b5338', [0, 1.18, -0.135]), ...[-0.13, -0.045, 0.045, 0.13].flatMap((x) => pouch(x, 1.18, -0.165, '#61593d', 0.078, 0.13, x * -1.2)), ...yoke('#4a432d')].map(down))]],
  smersh: ['chest', () => [hard([P('matte', torus(0.17, 0.022, 32), '#3f4630', [0, 1.02, 0], [H, 0, 0], [1.03, 0.84, 2]), ...[-0.15, 0.15].flatMap((x) => pouch(x, 1.04, -0.12, '#4a5238', 0.085, 0.15, x * -5)), ...both((s) => [P('matte', box(0.06, 0.2, 0.014, 0.006), '#4a5238', [s * 0.1, 1.36, -0.128], [-0.1, 0, s * 0.08])]), ...yoke('#3a4029'), P('matte', box(0.24, 0.11, 0.09, 0.03), '#4a5238', [0, 1.04, 0.17])].map(down))]],
  policevest: ['chest', () => [hard([...armor('#1d2330', '#161a24', { w: 0.3, h: 0.36, t: 0.035, y: 1.26, sides: 0.2, molle: 0 }), P('matte', box(0.17, 0.042, 0.004), '#d9dcd8', [0, 1.375, -0.164], [0.04, 0, 0]), P('matte', box(0.21, 0.055, 0.004), '#d9dcd8', [0, 1.35, 0.159])].map(down))]],
  platevest: ['chest', () => [hard([...armor('#4c523c', '#43492f', { molle: 0 }), ...[-0.09, 0, 0.09].flatMap((x) => pouch(x, 1.18, -0.19, '#454b36'))].map(down))]],
  carrier: ['chest', () => [hard([...armor('#6f674b', '#575039', { w: 0.27, h: 0.32, t: 0.045, sides: 0.09, molle: 4 }), P('matte', box(0.1, 0.045, 0.004), '#403c2c', [0, 1.39, -0.166], [0.04, 0, 0])].map(down))]],
  assaultvest: ['chest', () => [hard([...armor('#33382d', '#262a22', { w: 0.31, h: 0.38, t: 0.065, y: 1.255, sides: 0.22, molle: 4, bib: 1 })].map(down))]],
  // ---------- спина ----------
  sling: ['chest', () => [hard([strapAcross('#3a3128'), ...[P('matte', box(0.26, 0.2, 0.09, 0.03), '#6a5238', [-0.1, 0.98, 0.15], [0, -0.35, 0]), P('matte', box(0.265, 0.11, 0.1, 0.03), '#5c4630', [-0.1, 1.035, 0.153], [0, -0.35, 0]), P('metal', box(0.03, 0.025, 0.01), '#b79a50', [-0.118, 0.985, 0.206], [0, -0.35, 0])]].map(down))]],
  sack: ['chest', () => [hard([P('matte', cap(0.13, 0.17), '#6b6a48', [0, 1.24, 0.235], [0, 0, 0], [1.15, 1.1, 0.78]), P('matte', torus(0.045, 0.013, 18), '#4a432d', [0, 1.45, 0.23], [H, 0, 0]), P('matte', ball(0.05, 2), '#6b6a48', [0, 1.475, 0.23], [0, 0, 0], [1.2, 0.7, 1]), ...straps('#4a432d')].map(down))]],
  sportbag: ['chest', () => [hard([P('matte', cap(0.115, 0.26), '#1f2a44', [0, 1.2, 0.26], [0, 0, H]), P('matte', torus(0.117, 0.012, 24), '#c9ccc8', [0.1, 1.2, 0.26], [0, H, 0]), P('matte', torus(0.117, 0.012, 24), '#c9ccc8', [-0.1, 1.2, 0.26], [0, H, 0]), ...straps('#20242a')].map(down))]],
  schoolbag: ['chest', () => [hard(pack('schoolbag', '#7b3b36', { side: false }))]], medpack: ['chest', () => [hard(pack('medpack', '#a32a22', { mark: true, dark: '#2a2a2a', side: true }))]], huntpack: ['chest', () => [hard(pack('huntpack', '#5d5a36', { pocket: '#7a5a34', dark: '#3f2f1e' }))]],
  backpack: ['chest', () => [hard(pack('backpack', '#4a6070'))]], milpack: ['chest', () => [hard(pack('milpack', '#505a3d'))]], assaultpack: ['chest', () => [hard(pack('assaultpack', '#6f674b', { molle: 4, side: false, dark: '#403c2c' }))]],
  raidpack: ['chest', () => [hard(pack('raidpack', '#4a4f3b', { molle: 5, dark: '#2a2d22', bottom: '#40452f' }))]], expedition: ['chest', () => [hard(pack('expedition', '#2f5a63', { up: 0.12, frame: true, pocket: '#d08a24', bottom: '#26343a', dark: '#1c2326' }))]],
};
/** Чохол на шолом: та сама форма, трохи більша. */
export const coverGeo = (id) => HELM[id] && shell((x, y, z) => HELM[id](x, y, z) - 0.0045, HB[0], HB[1], 0.0075, FLORA[1], (x, y, z, c) => { c.set('#56603c'); pattern(FLORA, x * 1.7, y * 1.7, z * 1.7, c); });
/** Дощовий чохол на рюкзак. */
export const rainGeo = (id) => { const [w, h, d] = PACKS[id] ?? PACKS.milpack, up = id === 'expedition' ? 0.12 : 0; return merge([P('matte', box(w + 0.05, h + 0.03, d + 0.07, 0.06), '#5b6a3a', [0, 1.46 - h / 2 + up, 0.15 + d / 2 + 0.018])].map(down)); };

// ---------- модулі ----------
const plate = (c, edge, t) => [P('matte', box(0.25, 0.3, t, Math.min(0.012, t * 0.45)), c, [0, 0.15, 0]), P('matte', box(0.2, 0.012, t + 0.002, 0.003), edge, [0, 0.22, 0]), P('matte', box(0.06, 0.05, t + 0.003, 0.002), edge, [0.075, 0.07, 0])];
const pad = (c, k = 1) => [P('matte', ball(0.062 * k, 3), c, [0, 0, -0.004], [0, 0, 0], [1, 1.25, 0.55]), P('matte', ball(0.045 * k, 3), '#1d1e1b', [0, 0, -0.018 * k], [0, 0, 0], [1, 1.25, 0.6]), P('matte', torus(0.058 * k, 0.007, 20), '#26271f', [0, 0.035 * k, 0.05 * k], [H, 0, 0]), P('matte', torus(0.055 * k, 0.007, 20), '#26271f', [0, -0.035 * k, 0.05 * k], [H, 0, 0])];
const at = (l, x, y = 0, z = 0) => l.map((g) => g.translate(x, y, z)), pair = (f, w) => () => [...at(f(), -w), ...at(f(), w)];
const PADS = { elbowpads: () => pad('#4d4c3a', 0.8), kneepads: () => pad('#4d4c3a', 1.05), shinguards: () => [P('matte', cyl(0.066, 0.052, 0.24, 20, 1), '#30332e', [0, 0, 0.03], [0, 0, 0], [1, 1, 1]), P('matte', box(0.05, 0.2, 0.012, 0.005), '#43473d', [0, 0, -0.035])] };
export const padGeo = (id) => merge(PADS[id]());
const patch = (f) => [P('matte', box(0.07, 0.048, 0.004, 0.0015), '#23241f', [0, 0, 0]), ...f];
const tubeOf = (r, l, c) => P('matte', cyl(r, r, l, 24), c, [0, 0, 0], [0, 0, H]);
export const GEAR_MODELS = {
  steelplate: () => plate('#6b6f70', '#4a4d4e', 0.014), ceramic: () => plate('#2c302a', '#c9c4a4', 0.026), softplate: () => plate('#22304a', '#8b93a2', 0.018),
  collar: () => [P('matte', torus(0.1, 0.03, 28, Math.PI * 1.45), '#33382d', [0, 0, 0], [H, 0, H - Math.PI * 0.725 + Math.PI], [1, 1, 1.5])], groin: () => [P('matte', box(0.19, 0.2, 0.024, 0.01), '#33382d', [0, -0.1, 0]), P('matte', box(0.13, 0.07, 0.022, 0.01), '#33382d', [0, -0.215, 0]), ...[0, 1, 2].map((i) => P('matte', box(0.17, 0.012, 0.004), '#23261f', [0, -0.05 - i * 0.04, -0.014]))],
  visor: () => [P('glass', new THREE.CylinderGeometry(0.128, 0.122, 0.12, 36, 1, true, Math.PI * 0.66, Math.PI * 0.68), '#9db0ab', [0, 0, 0.11]), P('metal', new THREE.TorusGeometry(0.128, 0.006, 8, 30, Math.PI * 0.7), '#23282a', [0, 0.06, 0.11], [-H, 0, Math.PI * 0.15])],
  goggles: () => [P('matte', box(0.15, 0.062, 0.03, 0.014), '#2b2c26', [0, 0, 0.006]), P('glass', box(0.134, 0.046, 0.034, 0.014), '#b98a3a', [0, 0, 0.0]), ...both((s) => [P('matte', box(0.004, 0.024, 0.13), '#3a3b31', [s * 0.086, 0.006, 0.075], [0, s * 0.12, 0])])],
  headlamp: () => [P('matte', box(0.05, 0.034, 0.028, 0.007), '#23262a', [0, 0, 0]), P('metal', cyl(0.014, 0.016, 0.014, 20), '#8d9296', [0, 0, -0.018], [H, 0, 0]), P('glass', cyl(0.012, 0.012, 0.004, 18), '#fff3c4', [0, 0, -0.025], [H, 0, 0]), P('matte', box(0.02, 0.012, 0.006), '#c2551b', [0, 0.021, 0])],
  nvg: () => [...both((s) => [P('matte', cyl(0.017, 0.019, 0.075, 20), '#1d1f1e', [s * 0.031, -0.035, -0.03], [H, 0, 0]), P('metal', cyl(0.021, 0.021, 0.014, 20), '#2c2f2d', [s * 0.031, -0.035, -0.066], [H, 0, 0]), P('glass', cyl(0.016, 0.016, 0.003, 18), '#3f8f66', [s * 0.031, -0.035, -0.074], [H, 0, 0])]), P('matte', box(0.045, 0.02, 0.03, 0.005), '#1d1f1e', [0, -0.018, -0.02]), P('metal', box(0.018, 0.05, 0.014, 0.003), '#2c2f2d', [0, 0.008, -0.004], [0.4, 0, 0])],
  headset: () => [...both((s) => [P('matte', ball(0.036, 3), '#4d4c3a', [s * 0.1, 0, 0], [0, 0, 0], [0.62, 1.2, 0.95]), P('matte', torus(0.03, 0.009, 20), '#181917', [s * 0.087, 0, 0], [0, H, 0], [0.9, 1.2, 1])]), P('matte', cyl(0.002, 0.002, 0.07, 8), '#181917', [-0.09, -0.03, -0.045], [1.1, 0, 0.25]), P('matte', ball(0.007, 2), '#181917', [-0.08, -0.045, -0.078]), P('matte', torus(0.104, 0.006, 24, Math.PI), '#181917', [0, 0.02, 0.0], [0.5, 0, 0])],
  helmetcover: () => [P('matte', ball(0.1, 3), '#56603c', [0, 0.045, 0], [0, 0, 0], [1, 0.5, 1.15]), P('matte', ball(0.045, 2), '#2f3423', [0.05, 0.075, 0.03], [0, 0, 0], [1, 0.4, 0.8]), P('matte', ball(0.04, 2), '#736d46', [-0.04, 0.08, -0.03], [0, 0, 0], [1.1, 0.4, 0.9]), P('matte', torus(0.1, 0.006, 28), '#34382a', [0, 0.02, 0], [H, 0, 0], [1, 1.15, 1])],
  filter: () => [P('metal', cyl(0.043, 0.046, 0.06, 28), '#4b533d', [0, 0.03, 0]), P('metal', cyl(0.047, 0.047, 0.008, 28), '#383e2e', [0, 0.01, 0]), P('metal', cyl(0.047, 0.047, 0.008, 28), '#383e2e', [0, 0.05, 0]), P('metal', cyl(0.018, 0.018, 0.014, 20), '#8d9296', [0, 0.066, 0])],
  fleece: () => [0, 1, 2].map((i) => P('matte', box(0.26 - i * 0.006, 0.026, 0.18, 0.012), ['#7a3b34', '#84433b', '#7a3b34'][i], [0, 0.014 + i * 0.024, 0])), membrane: () => [0, 1].map((i) => P('matte', box(0.26, 0.014, 0.18, 0.006), ['#3a5a72', '#46697f'][i], [0, 0.008 + i * 0.014, 0])),
  flagpatch: () => patch([P('matte', box(0.062, 0.02, 0.005), '#2f6fc0', [0, 0.01, 0]), P('matte', box(0.062, 0.02, 0.005), '#e8c21e', [0, -0.01, 0])]), medpatch: () => patch([P('matte', box(0.062, 0.04, 0.005), '#d9dad4'), P('matte', box(0.01, 0.03, 0.006), '#b3271e'), P('matte', box(0.03, 0.01, 0.006), '#b3271e')]),
  elbowpads: pair(PADS.elbowpads, 0.07), kneepads: pair(PADS.kneepads, 0.085), shinguards: pair(PADS.shinguards, 0.085),
  liners: () => both((s) => [P('matte', box(0.075, 0.018, 0.13, 0.008), '#8a7a5a', [s * 0.05, 0.01, 0]), P('matte', box(0.026, 0.016, 0.06, 0.007), '#8a7a5a', [s * 0.095, 0.01, 0.01], [0, s * 0.5, 0])]), knuckles: () => both((s) => [0, 1, 2, 3].map((i) => P('matte', ball(0.013, 2), '#23252a', [s * 0.05 + (i - 1.5) * 0.02, 0.008, Math.abs(i - 1.5) * 0.004], [0, 0, 0], [0.85, 0.6, 1.2]))),
  insoles: () => both((s) => [P('matte', box(0.07, 0.008, 0.15, 0.004), '#3a78a0', [s * 0.045, 0.004, -0.02]), P('matte', cyl(0.035, 0.035, 0.008, 24), '#3a78a0', [s * 0.045, 0.004, 0.055]), P('matte', cyl(0.038, 0.038, 0.008, 24), '#3a78a0', [s * 0.045, 0.004, -0.095])]), woolsoles: () => both((s) => [P('matte', box(0.072, 0.014, 0.15, 0.006), '#b8a98a', [s * 0.045, 0.007, -0.02]), P('matte', cyl(0.036, 0.036, 0.014, 24), '#b8a98a', [s * 0.045, 0.007, 0.055]), P('matte', cyl(0.04, 0.04, 0.014, 24), '#b8a98a', [s * 0.045, 0.007, -0.095])]),
  bedroll: () => [tubeOf(0.056, 0.36, '#7d735a'), ...both((s) => [P('matte', torus(0.058, 0.006, 24), '#22231c', [s * 0.1, 0, 0], [0, H, 0])]), ...both((s) => [P('matte', torus(0.034, 0.004, 20), '#5c543f', [s * 0.181, 0, 0], [0, H, 0]), P('matte', torus(0.016, 0.004, 16), '#5c543f', [s * 0.181, 0, 0], [0, H, 0])])],
  raincover: () => [P('matte', ball(0.06, 3), '#5b6a3a', [0, 0.035, 0], [0, 0, 0], [1.25, 0.62, 0.9]), P('matte', torus(0.03, 0.005, 18), '#2e361f', [0, 0.066, 0], [H, 0, 0])],
  sewkit: () => [P('matte', box(0.1, 0.03, 0.075, 0.008), '#7a2f3a', [0, 0.015, 0]), ...[['#d9d4c4', -0.028], ['#26282c', 0], ['#4e5a3e', 0.028]].map(([c, x]) => P('matte', cyl(0.011, 0.011, 0.024, 16), c, [x, 0.041, 0.01], [H, 0, 0])), P('metal', cyl(0.0009, 0.0009, 0.055, 6), '#c9ced2', [0, 0.034, -0.02], [0, 0, H])],
  armorkit: () => [P('matte', box(0.2, 0.07, 0.15, 0.01), '#3a4136', [0, 0.035, 0]), P('matte', box(0.14, 0.012, 0.1, 0.004), '#8d9296', [0, 0.075, 0]), P('metal', box(0.02, 0.012, 0.11, 0.003), '#4a4d50', [0.05, 0.086, 0], [0, 0.4, 0]), P('matte', torus(0.022, 0.008, 18), '#23241f', [-0.045, 0.087, 0.01], [H, 0, 0])],
};
