import * as THREE from 'three';
import { P, ball, bent, box, cap, cyl, lathe, merge, profile, soften, torus } from './parts.js';
import { mix } from './carbody.js';

/*
 * Салони: у кожного авто своя доба. old: бляшана панель, круглі прилади, тонке кермо; mid: пластик дев'яностих; new: шкіра, екрани, широка консоль.
 * fitOut() ставить усе нерухоме й каже, де висять живі екрани: щиток приладів і магнітола. Що на них, малює gauges.js.
 */
const H = Math.PI / 2, CH = '#b9bbb8', BLK = '#1d1e1f', SIDES = [-1, 1];
const b = (m, w, h, d, c, p, r, bev = 0.012) => P(m, box(w, h, d, Math.min(bev, w / 2.1, h / 2.1, d / 2.1)), c, p, r);
/** dash: низ панелі, top: верх, trim: вставка (wood, metal, paint), cloth: сидіння, side: боковини сидінь, pipe: рядок, knob: ручка коробки. */
export const TRIMS = {
  niva: { era: 'old', dash: '#3d3c39', top: '#2b2a28', trim: ['metal', '#85878a'], cloth: '#6b5f4c', side: '#3a3733', pipe: '#8e8168', door: '#544c40', knob: '#1b1b1b', charm: 'pine' },
  zhiguli: { era: 'old', dash: '#33302c', top: '#262422', trim: ['wood', '#6d4526'], cloth: '#6e3f2c', side: '#4e2c20', pipe: '#93614a', door: '#5d3728', knob: 'rose', charm: 'dice' },
  zaz: { era: 'old', dash: 'paint', top: '#35332f', trim: ['metal', '#b4b6b2'], cloth: '#5c6a72', side: '#434e55', pipe: '#8b979d', door: '#4e5a61', knob: '#d8d2bd', charm: null },
  uaz: { era: 'old', dash: 'paint', top: '#2c2d27', trim: ['metal', '#6e716a'], cloth: '#4d4a35', side: '#3b3929', pipe: '#6e6a4c', door: '#474a36', knob: '#1b1b1b', charm: 'fan', levers: 3 },
  bus: { era: 'old', dash: '#4a4f50', top: '#33383a', trim: ['metal', '#8b8f8e'], cloth: '#5a4a39', side: '#40362b', pipe: '#7f6a52', door: '#535a5b', knob: '#1b1b1b', charm: 'pine', hump: true },
  volga: { era: 'old', dash: '#3a322b', top: '#28231f', trim: ['wood', '#7a4a26'], cloth: 'beads', side: '#57483a', pipe: '#8c765e', door: '#5e4f40', knob: '#e2ddca', charm: 'dice' },
  lanos: { era: 'mid', dash: '#4a4d50', top: '#35383a', trim: ['matte', '#6d7174'], cloth: '#4c535b', side: '#373c41', pipe: '#6a737c', door: '#454a4f', knob: BLK, charm: 'pine' },
  golf: { era: 'mid', dash: '#2f3032', top: '#262729', trim: ['matte', '#46484a'], cloth: 'plaid', side: '#2b2c2e', pipe: '#8c2f26', door: '#343638', knob: 'golf', charm: null },
  van: { era: 'mid', dash: '#50534f', top: '#3a3d3a', trim: ['matte', '#6b6f6a'], cloth: '#4a5560', side: '#363e46', pipe: '#66727d', door: '#4a4e4b', knob: BLK, charm: null },
  pickup: { era: 'mid', dash: '#5a5145', top: '#40392f', trim: ['wood', '#5d3b22'], cloth: '#6b6152', side: '#4f473b', pipe: '#8a7d68', door: '#5b5145', knob: BLK, charm: 'dice' },
  raptor: { era: 'new', dash: '#2e3032', top: '#232527', trim: ['metal', '#6c7074'], cloth: '#33353a', side: '#202225', pipe: '#c06a26', door: '#2b2d30', knob: 'new', glow: '#ff9a3c' },
  raptor2: { era: 'new', dash: '#2b2d31', top: '#212326', trim: ['metal', '#8b8f92'], cloth: '#4a2c22', side: '#26282b', pipe: '#d0793a', door: '#2d2f33', knob: 'new', glow: '#5cc6ff' },
  raptor3: { era: 'new', dash: '#262729', top: '#1f2022', trim: ['metal', '#3a3d41'], cloth: '#2a2b2e', side: '#6d1c17', pipe: '#d8352a', door: '#242527', knob: 'new', glow: '#ff5a48', race: true },
  rhino: { era: 'new', dash: '#2d302b', top: '#212420', trim: ['metal', '#62675f'], cloth: '#3f4434', side: '#282b26', pipe: '#8a8f5c', door: '#2c2f2a', knob: 'new', glow: '#9ad06a' },
  nomad: { era: 'new', dash: '#2b2a28', top: '#201f1e', trim: ['metal', '#74706a'], cloth: '#5a4a36', side: '#332d26', pipe: '#c8372a', door: '#2a2826', knob: 'new', glow: '#ffb45a' },
  dune: { era: 'new', dash: '#232426', top: '#1b1c1e', trim: ['metal', '#4a4e52'], cloth: '#26282c', side: '#8a3a12', pipe: '#ef6a1e', door: '#232527', knob: 'new', glow: '#ff8a3c', race: true },
  apc: { era: 'new', dash: '#2b2e28', top: '#1f211d', trim: ['metal', '#565b50'], cloth: '#40452f', side: '#282b22', pipe: '#8f8a52', door: '#33372c', knob: 'new', glow: '#7fd070' },
  apclab: { era: 'new', dash: '#4a5154', top: '#2a2f31', trim: ['metal', '#9aa4a6'], cloth: '#33505c', side: '#26363d', pipe: '#e0902a', door: '#7d8688', knob: 'new', glow: '#62d4e8' },
  coach: { era: 'mid', dash: '#494c4b', top: '#343736', trim: ['matte', '#6b6f6c'], cloth: '#3d5a63', side: '#2f4247', pipe: '#c9a04a', door: '#5a5d59', knob: BLK, charm: 'pine', hump: true },
  hybrid: { era: 'new', dash: '#3a3f44', top: '#2b2f33', trim: ['metal', '#8f979c'], cloth: '#39424b', side: '#2a3138', pipe: '#5f8fb0', door: '#363c42', knob: 'new', glow: '#58d0ff' },
  truck: { era: 'new', dash: '#2b2d2f', top: '#212325', trim: ['metal', '#7a7f82'], cloth: '#2e3034', side: '#7a3a16', pipe: '#e08a2a', door: '#292b2e', knob: 'new', glow: '#ffb04a', race: true },
  chumak: { era: 'new', dash: '#2c2a2b', top: '#212021', trim: ['wood', '#7a4a26'], cloth: '#4a3226', side: '#2a2d3a', pipe: '#e8c15a', door: '#2a2829', knob: 'new', glow: '#8fb8ff' },
};

// У кабіні мало світла: барви беремо світлішими, ніж вони здаватимуться
for (const T of Object.values(TRIMS)) for (const k of ['dash', 'top', 'cloth', 'side', 'door']) if (T[k][0] === '#') T[k] = `#${new THREE.Color(T[k]).multiplyScalar(T.era === 'new' ? 2.1 : 1.9).addScalar(0.012).getHexString()}`;

/** Крісло: подушка й спинка з валиками, рядки, підголівник. x, z: де сидять, y: верх подушки. */
function chair(T, x, y, z, floor, belt) {
  const c = ['beads', 'plaid'].includes(T.cloth) ? T.side : T.cloth, nw = T.era === 'new', W = nw ? 0.54 : T.era === 'mid' ? 0.5 : 0.48, R = nw ? 0.075 : T.era === 'mid' ? 0.06 : 0.035, tilt = 0.17, cs = Math.cos(tilt), sn = Math.sin(tilt), bh = T.era === 'old' ? 0.56 : 0.62, hinge = [y + 0.05, z + 0.24], up = (h, d) => [hinge[0] + h * cs - d * -sn * -1, hinge[1] + h * sn + d * cs];
  const l = [b('matte', W - 0.13, 0.13, 0.48, c, [x, y + 0.015, z], [0.06, 0, 0], 0.045), ...SIDES.map((s) => P('matte', cap(R, 0.36), T.side, [x + s * (W / 2 - 0.05), y + 0.035, z - 0.005], [H + 0.06, 0, 0], [1, 1, nw ? 1.05 : 0.95])), P('matte', cap(R * 0.95, W - 0.19), c, [x, y + 0.01, z - 0.22], [0, 0, H])];
  { const [by, bz] = up(bh / 2, 0.03); l.push(b('matte', W - 0.13, bh, 0.11, c, [x, by, bz], [tilt, 0, 0], 0.045), b('matte', W - 0.06, bh - 0.03, 0.05, T.side, [x, by - 0.004, bz + 0.055], [tilt, 0, 0], 0.024), ...SIDES.map((s) => P('matte', cap(R, bh - 0.2), T.side, [x + s * (W / 2 - 0.05), by - 0.02, bz - 0.015], [tilt, 0, 0]))); }
  for (let i = 1; i < 6; i++) l.push(b('matte', W - 0.17, 0.004, 0.007, T.pipe, [x, y + 0.083 - i * 0.002, z - 0.2 + i * 0.072], [0.06, 0, 0], 0.002)); for (let i = 0; i < 6; i++) { const [py, pz] = up(0.1 + i * 0.075, -0.026); l.push(b('matte', W - 0.17, 0.007, 0.004, T.pipe, [x, py, pz], [tilt, 0, 0], 0.002)); }
  if (T.cloth === 'beads') for (let i = 0; i < 11; i++) for (let k = 0; k < 6; k++) { const [py, pz] = up(0.05 + i * 0.045, -0.038), px = x - 0.13 + k * 0.052; l.push(P('wood', ball(0.017, 1), '#a9733d', [px, py, pz], [0, 0, 0], [1, 1, 0.6])); if (i < 8) l.push(P('wood', ball(0.017, 1), '#a9733d', [px, y + 0.088, z - 0.17 + i * 0.045], [0, 0, 0], [1, 0.6, 1])); }
  if (T.cloth === 'plaid') for (let i = 0; i < 5; i++) { const [py, pz] = up(bh / 2, -0.027), px = x - 0.13 + i * 0.065; l.push(b('matte', i % 2 ? 0.012 : 0.026, bh - 0.12, 0.004, i % 2 ? '#a83a2e' : '#8d9094', [px, py, pz], [tilt, 0, 0], 0.001), b('matte', i % 2 ? 0.012 : 0.026, 0.004, 0.4, i % 2 ? '#a83a2e' : '#8d9094', [px, y + 0.081, z], [0.06, 0, 0], 0.001)); }
  if (T.era !== 'old' || T.cloth === 'beads') { const [py, pz] = up(bh + 0.1, 0.03); l.push(b('matte', nw ? 0.3 : 0.25, 0.16, 0.1, nw ? T.cloth : T.side, [x, py, pz], [tilt * 0.5, 0, 0], 0.045), ...SIDES.map((s) => P('metal', cyl(0.007, 0.007, 0.12, 8), CH, [x + s * 0.05, py - 0.11, pz], [tilt, 0, 0]))); if (nw) l.push(b('matte', 0.2, 0.006, 0.004, T.pipe, [x, py - 0.02, pz - 0.051], [tilt * 0.5, 0, 0], 0.001)); }
  l.push(b('matte', W - 0.12, Math.max(0.05, y - 0.05 - floor), 0.4, BLK, [x, (y - 0.05 + floor) / 2, z]), ...SIDES.map((s) => b('metal', 0.03, 0.025, 0.52, '#6b6d6c', [x + s * 0.17, floor + 0.015, z - 0.02])), P('metal', cap(0.008, 0.16), '#7d7f7e', [x, y - 0.09, z - 0.25], [0, 0, H]));
  if (T.race) for (const s of SIDES) { const [py, pz] = up(bh - 0.1, -0.03); l.push(b('matte', 0.05, 0.36, 0.006, '#b3261c', [x + s * 0.09, py - 0.12, pz - 0.004], [tilt, 0, s * 0.05], 0.002)); }
  return l;
}
/** Решітка обдуву: кругла або прямокутна. */
const vent = (T, x, y, z, w = 0.12, h = 0.055) => (T.era === 'old' ? [P('metal', torus(0.034, 0.006, 24), T.trim[0] === 'wood' ? CH : T.trim[1], [x, y, z + 0.004]), P('matte', cyl(0.033, 0.033, 0.01, 20), '#0c0c0d', [x, y, z], [H, 0, 0]), ...[-1, 0, 1].map((i) => b('matte', 0.058 - Math.abs(i) * 0.012, 0.004, 0.012, '#4c4d4c', [x, y + i * 0.016, z + 0.006], [0.5, 0, 0], 0.001))] : [b('matte', w + 0.018, h + 0.018, 0.016, T.trim[1], [x, y, z], [0, 0, 0], 0.007), b('matte', w, h, 0.012, '#0b0b0c', [x, y, z + 0.004], [0, 0, 0], 0.004), ...[-1, 0, 1].map((i) => b('matte', w - 0.006, 0.004, 0.012, '#3b3d3f', [x, y + i * h * 0.29, z + 0.007], [0.45, 0, 0], 0.001)), b('metal', 0.014, 0.012, 0.012, T.era === 'new' ? T.glow : '#7b7d7e', [x + 0.012, y, z + 0.012], [0, 0, 0], 0.003)]);
const knob = (x, y, z, r, c = BLK, tilt = 0) => [P('matte', cyl(r * 0.88, r, 0.022, 20), c, [x, y, z + 0.011], [H + tilt, 0, 0]), b('matte', 0.003, r * 0.8, 0.003, '#e8e4d4', [x, y + r * 0.45, z + 0.0225], [tilt, 0, 0], 0.001)];

/** Кермо: осі x праворуч, y вгору, z до водія. Радіус обода 0.19: за нього тримаються руки в driver.js. */
export function wheelGeo(type) {
  const T = TRIMS[type], R = 0.19, l = [];
  if (T.era === 'old') {
    l.push(P('matte', torus(R, 0.0115, 44), type === 'zaz' ? '#d9d3be' : '#1a1a1b'), P('matte', cyl(0.036, 0.044, 0.035, 24), BLK, [0, 0, -0.004], [H, 0, 0]), P('metal', cyl(0.024, 0.026, 0.008, 24), CH, [0, 0, 0.015], [H, 0, 0]), P('metal', torus(0.105, 0.0035, 36, Math.PI * 1.1), CH, [0, 0, 0.008], [0, 0, Math.PI - 0.16]));
    for (const a of type === 'volga' || type === 'zaz' ? [0.06, Math.PI - 0.06] : [-0.12, Math.PI + 0.12, -H]) l.push(b('metal', 0.155, 0.017, 0.007, type === 'zaz' ? '#d9d3be' : '#8d8f8d', [Math.cos(a) * 0.112, Math.sin(a) * 0.112, -0.002], [0, 0, a], 0.003), ...[0.07, 0.1, 0.13].map((q) => P('matte', cyl(0.004, 0.004, 0.009, 10), '#101010', [Math.cos(a) * q, Math.sin(a) * q, -0.002], [H, 0, 0])));
    for (let i = 0; i < 12; i++) { const a = -0.35 - i * 0.223; l.push(P('matte', ball(0.0126, 1), '#121213', [Math.cos(a) * R, Math.sin(a) * R, -0.002])); } // хвилі під пальцями знизу
  } else if (T.era === 'mid') {
    l.push(P('matte', torus(R, 0.0145, 44), '#1b1c1d'), b('matte', 0.15, 0.115, 0.05, '#2b2d2f', [0, -0.012, 0.0], [0, 0, 0], 0.022), b('matte', 0.13, 0.092, 0.01, '#343638', [0, -0.012, 0.022], [0, 0, 0], 0.012), P('metal', cyl(0.013, 0.013, 0.004, 20), CH, [0, -0.008, 0.029], [H, 0, 0]));
    for (const a of [0.02, Math.PI - 0.02, -H - 0.55, -H + 0.55]) l.push(b('matte', 0.12, 0.034, 0.018, '#232526', [Math.cos(a) * 0.125, Math.sin(a) * 0.125, -0.005], [0, 0, a], 0.007));
  } else {
    l.push(P('matte', torus(R, 0.0165, 48), '#17181a'), ...[0, Math.PI].map((a) => P('matte', torus(R, 0.0172, 14, 0.8), T.cloth, [0, 0, 0], [0, 0, a - 0.4])), b('matte', 0.135, 0.105, 0.05, '#202225', [0, -0.008, 0.002], [0, 0, 0], 0.026), b('metal', 0.052, 0.022, 0.004, '#8b8f92', [0, -0.004, 0.028], [0, 0, 0], 0.002));
    for (const s of SIDES) l.push(b('matte', 0.12, 0.05, 0.02, '#202225', [s * 0.12, -0.004, -0.004], [0, 0, 0], 0.009), b('metal', 0.1, 0.006, 0.006, T.trim[1], [s * 0.128, -0.031, 0.007], [0, 0, 0], 0.002), b('matte', 0.044, 0.032, 0.006, '#303338', [s * 0.105, 0.001, 0.008], [0, 0, 0], 0.005), ...[-1, 1].flatMap((k) => [-1, 1].map((j) => b('matte', 0.012, 0.008, 0.004, k === s ? '#8f979c' : T.glow, [s * 0.105 + k * 0.011, 0.001 + j * 0.008, 0.0115], [0, 0, 0], 0.001))));
    l.push(...SIDES.map((s) => b('metal', 0.018, 0.1, 0.008, T.trim[1], [s * 0.034, -0.115, -0.002], [0, 0, s * 0.09], 0.003)), P('matte', torus(R, 0.018, 6, 0.12), T.glow, [0, 0, 0], [0, 0, H - 0.06]));
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; l.push(b('matte', 0.007, 0.0018, 0.002, T.pipe, [Math.cos(a) * (R - 0.0125), Math.sin(a) * (R - 0.0125), 0.0115], [0, 0, a + 0.4], 0.0005)); }
  }
  return merge(l);
}

/** Обшивка борту: сітка, що йде за вигином кузова й відступає всередину. low(z): нижній край. */
function lining(side, s, z0, z1, low, top, inset, color) {
  const nz = Math.max(4, Math.round((z1 - z0) / 0.07)), ny = 5, pos = [], at = (i, k) => { const z = mix(z0, z1, i / nz), y = mix(Math.min(low(z), top(z) - 0.03), top(z), k / ny), q = side(z, y); return [q[0] - s * inset, y, z]; };
  for (let i = 0; i < nz; i++) for (let k = 0; k < ny; k++) { const A = at(i, k), B = at(i + 1, k), C = at(i + 1, k + 1), D = at(i, k + 1), q = s > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]; for (const v of q) pos.push(...v); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return P('matte', g, color);
}

/** K: { type, V, S, L, c, w, dz, dy, zp, wt, cabEnd, add, to, arch }. Повертає місця живих екранів. */
export function fitOut(K) {
  const { type, V, S, L, c, w, dz, dy, zp, add, to, arch } = K, T = TRIMS[type], [sx, sy, sz] = V.seat, floor = S.sill + 0.07, seatY = sy - 0.72, old = T.era === 'old', nw = T.era === 'new', mid = T.era === 'mid', dashM = T.dash === 'paint' ? 'paint' : 'matte', dashC = T.dash === 'paint' ? '#ffffff' : T.dash, px = -sx, wide = w - (S.raid ? 0.5 : S.army ? 0.34 : 0.24), side = Math.sign(sx) || -1;
  // ---------- крісла ----------
  to('seat', ...chair(T, sx, seatY + 0.03, sz + 0.05, floor)); to('pass', ...chair(T, px, seatY + 0.03, sz + 0.05, floor));
  const back = ['beads', 'plaid'].includes(T.cloth) ? T.side : T.cloth; for (const [n, z] of S.rows.entries()) for (const s of SIDES) { // задній диван із двох половин: кожна знімається окремо
    const W = w - 0.46, u = W / 2 - 0.004, x = s * W / 4; to(`r${n + 1}${s < 0 ? 'L' : 'R'}`, b('matte', u, 0.15, 0.48, back, [x, seatY + 0.02, z], [0.05, 0, 0], 0.05), b('matte', u, 0.54, 0.13, back, [x, seatY + 0.32, z + 0.25], [0.18, 0, 0], 0.05), P('matte', cap(0.055, u - 0.12), T.side, [x, seatY + 0.045, z - 0.22], [0, 0, H]), b('matte', w / 2 - 0.304, Math.max(0.05, seatY - S.sill), 0.34, BLK, [s * (w / 4 - 0.15), (seatY + S.sill) / 2, z]), ...Array.from({ length: 5 }, (_, i) => b('matte', 0.006, 0.44, 0.006, T.pipe, [x + (i - 2) * u / 5.4, seatY + 0.34, z + 0.186], [0.18, 0, 0], 0.002)), ...(old ? [] : [b('matte', 0.24, 0.12, 0.09, T.side, [s * W * 0.27, seatY + 0.66, z + 0.33], [0.1, 0, 0], 0.04)]));
  }

  for (const [i, z] of (S.salon ?? []).entries()) for (const s of SIDES) to(`r${i + 1}${s < 0 ? 'L' : 'R'}`, ...chair(T, s * 0.69, seatY + 0.03, z, floor), b('metal', 0.36, 0.022, 0.022, CH, [s * 0.69, seatY + 0.72, z + 0.42], undefined, 0.01)); // автобус: крісла вздовж вікон із поручнями
  if (S.salon) add(...SIDES.flatMap((s) => [P('metal', cap(0.014, 4.6), '#c9a22c', [s * 0.36, c.roof(0) - 0.2, 0.3], [H, 0, 0]), ...[-0.62, 0.66].map((z) => P('metal', cap(0.014, c.roof(0) - 0.24 - floor), '#c9a22c', [s * 0.36, (c.roof(0) - 0.2 + floor) / 2, z]))]));

  if (S.hold) { // бусик: замість останнього ряду рифлена підлога з рейками й ременями під скриню й діжку
    const [h0, h1] = S.hold, m = (h0 + h1) / 2, W = w - 0.3; add(b('matte', W, 0.03, h1 - h0, '#5b5a55', [0, floor + 0.012, m], undefined, 0.004), ...Array.from({ length: 9 }, (_, i) => b('metal', 0.014, 0.008, h1 - h0 - 0.06, '#8b8d8b', [(i - 4) * W / 9.6, floor + 0.031, m], undefined, 0.002)), ...SIDES.flatMap((s) => [b('metal', 0.03, 0.03, h1 - h0 - 0.1, '#6b6e6d', [s * (W / 2 - 0.05), floor + 0.3, m], undefined, 0.006), ...[-0.35, 0.35].map((k) => P('metal', torus(0.026, 0.006, 16), CH, [s * (W / 2 - 0.075), floor + 0.3, m + k], [0, H, 0]))])); }

  // ---------- низ панелі ----------
  if (T.hump || S.split) { // кабіна над передньою віссю: без тунелю під панеллю зяяла б діра аж до переднього щита
    const y1 = dy - (old ? 0.125 : 0.15), z0 = zp + 0.02, zl = dz - 0.07, low = floor + 0.02, xw = wide - 0.02, mat = dashM === 'paint' ? 'matte' : dashM, lc = T.dash === 'paint' ? T.top : T.dash;
    add(P(mat, profile(soften([[zl, y1 + 0.02], [zl - 0.03, y1 - 0.08], [zl - 0.16, y1 - 0.24], [z0 + 0.05, low + 0.2], [z0 + 0.03, low], [z0, low], [z0, y1 + 0.02]], 0.015), xw, 0.004), lc, [0, 0, 0]));
    for (const s of SIDES) add(lining(L.side(s), s, S.F + S.bow + 0.06, S.doors[0][0] + 0.07, () => S.sill, (z) => Math.min(S.belt, c.top(z)) + 0.02, 0.07, lc)); // боковини коло ніг
    const cz = zl - 0.02, cw = 0.34, ct = y1 + 0.02, cb = Math.min(ct - 0.16, seatY + 0.1); // стояк посередині: пічка, заслінки, поличка
    add(b(mat, cw, ct - cb, 0.24, T.top, [0, (ct + cb) / 2, cz - 0.1], undefined, 0.02), b('matte', cw - 0.08, 0.09, 0.012, '#111213', [0, ct - 0.09, cz + 0.022], undefined, 0.006), ...Array.from({ length: 5 }, (_, i) => b('matte', cw - 0.1, 0.005, 0.014, '#4a4c4c', [0, ct - 0.122 + i * 0.016, cz + 0.026], [0.5, 0, 0], 0.001)), ...SIDES.flatMap((s) => knob(s * 0.13, ct - 0.09, cz + 0.024, 0.014, '#2a2c2d')));
    add(b('matte', 0.4, 0.012, 0.16, T.top, [px, y1 - 0.12, zl - 0.06], [0.08, 0, 0], 0.004), b('matte', 0.4, 0.05, 0.012, T.top, [px, y1 - 0.1, zl + 0.02], [0.08, 0, 0], 0.004), ...SIDES.map((s) => b('matte', 0.012, 0.09, 0.16, T.top, [px + s * 0.2, y1 - 0.08, zl - 0.06], undefined, 0.004)));
    add(b('matte', 0.13, 0.07, 0.01, old ? '#7d8180' : BLK, [sx + side * -0.02, y1 - 0.03, zl + 0.01], [-0.3, 0, 0], 0.004), ...[-0.04, 0, 0.04].map((x) => P('metal', cyl(0.006, 0.006, 0.006, 12), CH, [sx + side * -0.02 + x, y1 - 0.03, zl + 0.017], [H - 0.3, 0, 0]))); // запобіжники під кермом
  }

  // ---------- панель ----------
  const pr = old ? [[zp, dy + 0.045], [dz - 0.06, dy + 0.066], [dz - 0.012, dy + 0.058], [dz, dy + 0.03], [dz - 0.006, dy - 0.1], [dz - 0.03, dy - 0.135], [zp, dy - 0.12]] : mid ? [[zp, dy + 0.05], [dz - 0.07, dy + 0.07], [dz + 0.005, dy + 0.045], [dz + 0.012, dy + 0.005], [dz - 0.02, dy - 0.03], [dz - 0.01, dy - 0.11], [dz - 0.05, dy - 0.17], [zp, dy - 0.15]] : [[zp, dy + 0.05], [dz - 0.09, dy + 0.075], [dz + 0.005, dy + 0.06], [dz + 0.03, dy + 0.035], [dz + 0.022, dy + 0.004], [dz - 0.035, dy - 0.02], [dz - 0.02, dy - 0.1], [dz - 0.07, dy - 0.18], [zp, dy - 0.16]];
  add(P(dashM, profile(soften(pr, 0.02), wide, 0.006), dashC, [0, 0, 0])); // бічний профіль на всю ширину
  const face = old ? dz : mid ? dz - 0.012 : dz - 0.028, [tm, tc] = T.trim;
  if (old) add(b(tm, wide - 0.05, 0.05, 0.008, tc, [0, dy + 0.004, dz + 0.001], [0.04, 0, 0], 0.003), ...(tm === 'wood' ? [-1, 1].map((k) => b('metal', wide - 0.05, 0.004, 0.011, CH, [0, dy + 0.004 + k * 0.027, dz + 0.001], [0.04, 0, 0], 0.002)) : [])); else add(b(tm, wide - 0.06, nw ? 0.018 : 0.028, 0.012, tc, [0, dy - (nw ? 0.012 : 0.02), dz + (nw ? 0.004 : -0.006)], [nw ? 0.5 : 0.3, 0, 0], 0.005), b('matte', wide - 0.04, 0.012, 0.012, T.top, [0, dy + 0.052, dz + (nw ? 0.012 : -0.002)], [0.4, 0, 0], 0.004));
  if (nw) add(b('matte', wide - 0.1, 0.0025, 0.003, T.pipe, [0, dy + 0.047, dz + 0.0245], [0, 0, 0], 0.001)); to('ambient', b('glow', wide * 0.36, 0.003, 0.003, T.glow, [px * 0.95, dy - 0.024, dz + 0.0], [0, 0, 0], 0.001));
  // обдув
  for (const s of SIDES) add(...vent(T, s * (wide / 2 - (old ? 0.06 : 0.09)), dy + (old ? 0.004 : -0.075), old ? dz + 0.004 : face + 0.004)); if (!old) for (const s of SIDES) add(...vent(T, s * 0.068, dy + (nw ? -0.045 : 0.012), dz + (nw ? -0.012 : 0.006), 0.105, nw ? 0.032 : 0.044));
  // рукавичка й ручка над нею
  add(b('matte', 0.36, old ? 0.085 : 0.1, 0.012, old && dashM === 'paint' ? T.top : T.dash === 'paint' ? T.top : T.dash, [px, dy - (old ? 0.072 : 0.09), face + 0.002], [old ? -0.05 : -0.1, 0, 0], 0.005), b('metal', 0.045, 0.014, 0.014, CH, [px, dy - (old ? 0.044 : 0.058), face + 0.011], [0, 0, 0], 0.004)); if (['niva', 'uaz', 'bus', 'raptor', 'raptor2', 'raptor3', 'rhino', 'nomad', 'dune', 'pickup', 'truck', 'chumak', 'coach', 'apc', 'apclab'].includes(type)) add(P('metal', cap(0.01, 0.2), nw ? T.trim[1] : BLK, [px, dy + 0.03, dz + 0.045], [0, 0, H]), ...SIDES.map((s) => P('metal', cap(0.008, 0.03), BLK, [px + s * 0.1, dy + 0.03, dz + 0.025], [H, 0, 0])));

  // ---------- щиток ----------
  const cw = nw ? 0.36 : 0.33, ch = nw ? 0.135 : 0.125, cy = dy + 0.108, cz = dz + 0.016, tilt = -0.3; // площина приладів нахилена до очей
  add(b('matte', cw + 0.045, ch + 0.05, 0.09, T.top, [sx, cy - 0.012, cz - 0.055], [tilt * 0.5, 0, 0], 0.02), bent(b('matte', cw + 0.07, 0.015, 0.12, T.top, [0, 0, 0], [0.1, 0, 0], 0.007), (x, y, z) => [sx + x, cy + ch / 2 + 0.036 + y - 0.034 * Math.abs(x / (cw / 2 + 0.035)) ** 3.5, cz - 0.016 + z - 0.02 * (x / (cw / 2 + 0.035)) ** 2], 0.03), ...SIDES.map((s) => b('matte', 0.016, ch + 0.03, 0.085, T.top, [sx + s * (cw / 2 + 0.022), cy - 0.006, cz - 0.022], [0, 0, 0], 0.007)), b('matte', cw + 0.03, 0.014, 0.05, T.top, [sx, cy - ch / 2 - 0.008, cz + 0.012], [0.3, 0, 0], 0.005));
  if (nw) add(b('matte', cw - 0.08, 0.0025, 0.003, T.pipe, [sx, cy + ch / 2 + 0.034, cz + 0.045], [0, 0, 0], 0.001));

  // ---------- магнітола й консоль ----------
  const deck = nw ? { w: 0.27, h: 0.15, p: [0, dy + 0.112, dz + 0.012], tilt: -0.2, big: true } : { w: 0.126, h: 0.031, p: [0, dy - (old ? 0.062 : 0.058), face + 0.0145], tilt: -0.04 }, dx = deck.p[0], ry = deck.p[1], rz = deck.p[2];
  if (nw) { // корпус монітора: екран утоплено в рамку, усе вздовж його власної нормалі
    const cs = Math.cos(deck.tilt), sn = Math.sin(deck.tilt), M = (x, y, z) => [dx + x, ry + y * cs - z * sn, rz + y * sn + z * cs], R = [deck.tilt, 0, 0], hw = deck.w / 2, hh = deck.h / 2;
    add(b('matte', 0.292, 0.172, 0.018, '#0d0e0f', M(0, 0, -0.0096), R, 0.007), b('metal', 0.294, 0.174, 0.012, tc, M(0, 0, -0.0145), R, 0.006), ...SIDES.flatMap((s) => [b('matte', 0.0105, 0.17, 0.008, '#0d0e0f', M(s * (hw + 0.0045), 0, -0.0012), R, 0.002), b('matte', 0.29, 0.0105, 0.008, '#0d0e0f', M(0, s * (hh + 0.0045), -0.0012), R, 0.002)])); for (let i = 0; i < 6; i++) add(b('matte', 0.032, 0.012, 0.012, '#3a3d41', [(i - 2.5) * 0.038, dy - 0.083, face + 0.004], [-0.1, 0, 0], 0.003)), to('ambient', b('glow', 0.012, 0.002, 0.002, T.glow, [(i - 2.5) * 0.038, dy - 0.083, face + 0.011], [0, 0, 0], 0.0005)); add(...SIDES.flatMap((s) => [...knob(s * 0.1, dy - 0.118, face - 0.004, 0.019, '#2a2c2f'), P('metal', torus(0.02, 0.0022, 24), tc, [s * 0.1, dy - 0.118, face + 0.002])])); }
  else { add(b('matte', 0.235, 0.064, 0.02, '#121314', [dx, ry, face + 0.002], [deck.tilt, 0, 0], 0.004), b('metal', 0.237, 0.066, 0.008, '#6b6d6d', [dx, ry, face + 0.0], [deck.tilt, 0, 0], 0.003), ...SIDES.flatMap((s) => knob(s * 0.094, ry, face + 0.01, 0.014, '#8b8d8b')), ...Array.from({ length: 6 }, (_, i) => b('matte', 0.016, 0.007, 0.006, '#c9c5b6', [(i - 2.5) * 0.0205, ry - 0.0235, face + 0.0135], [0, 0, 0], 0.002)));
    const hy = ry - 0.062; add(b('matte', 0.235, 0.05, 0.016, '#262829', [dx, hy, face - 0.004], [-0.04, 0, 0], 0.004), ...(old ? [0, 1].flatMap((i) => [b('matte', 0.13, 0.005, 0.004, '#0a0a0a', [-0.03, hy + 0.011 - i * 0.02, face + 0.005], [0, 0, 0], 0.001), b('metal', 0.012, 0.014, 0.014, CH, [-0.06 + i * 0.05, hy + 0.011 - i * 0.02, face + 0.01], [0, 0, 0], 0.003)]).concat(knob(0.085, hy, face + 0.004, 0.015, '#3a3c3c')) : [-0.075, 0, 0.075].flatMap((x) => knob(x, hy, face + 0.004, 0.019, '#1b1c1d')))); }
  if (old) add(...[0, 1, 2, 3].map((i) => b('matte', 0.017, 0.024, 0.014, i === 3 ? '#8c2b20' : BLK, [sx - side * (0.21 + i * 0.0) + side * 0 + (i - 1.5) * 0.022, dy - 0.062, dz + 0.004], [0.2, 0, 0], 0.003)));
  // кермова колонка, важелі, ключ
  add(P('matte', cyl(0.036, 0.046, 0.17, 20), T.top, [sx, dy + 0.018, dz + 0.085], [H - 0.55, 0, 0]), ...SIDES.map((s) => P('matte', cap(0.0065, 0.1), BLK, [sx + s * 0.085, dy + 0.062 + (s > 0 ? 0 : 0.004), dz + 0.105], [0.1, 0, H - s * 0.2])), ...SIDES.map((s) => P('matte', cap(0.0085, 0.022), s < 0 ? '#3a3c3e' : BLK, [sx + s * 0.135, dy + 0.062 + (s > 0 ? 0.01 : 0.014), dz + 0.105], [0, 0, H - s * 0.2])), P('metal', cyl(0.011, 0.011, 0.012, 16), CH, [sx + 0.052, dy + 0.004, dz + 0.1], [0, 0, H]), b('metal', 0.022, 0.012, 0.003, '#c9a24a', [sx + 0.066, dy + 0.004, dz + 0.1], [0.4, 0, 0], 0.001), b('matte', 0.004, 0.045, 0.018, '#7a2a20', [sx + 0.075, dy - 0.026, dz + 0.1], [0.05, 0, 0.1], 0.001));
  // педалі
  for (const x of nw ? [-0.06, 0.09] : [-0.1, 0, 0.09]) { const gas = x > 0.05, pw = nw && !gas ? 0.09 : gas ? 0.042 : 0.052, ph = gas ? 0.12 : 0.058, pz = dz - 0.18; add(b('metal', 0.014, 0.2, 0.012, '#54575a', [sx + x, floor + 0.2, pz - 0.035], [-0.35, 0, 0], 0.004), b(nw ? 'metal' : 'matte', pw, ph, 0.012, nw ? '#8d9194' : '#232425', [sx + x, floor + 0.1, pz], [-0.55, 0, 0], 0.004), ...[-1, 0, 1].map((i) => b('matte', pw - 0.012, 0.005, 0.005, nw ? '#1a1b1c' : '#3d3f40', [sx + x, floor + 0.1 + i * ph * 0.28 * 0.85, pz + 0.007 + i * ph * 0.28 * 0.52], [-0.55, 0, 0], 0.001))); }

  // ---------- тунель, коробка, ручник ----------
  const tz0 = dz - 0.02, tz1 = sz + 0.28, tl = tz1 - tz0, tm2 = (tz0 + tz1) / 2;
  if (T.hump) { add(b('matte', 0.4, seatY - floor + 0.1, 0.95, '#4b4f4e', [0, (seatY + floor + 0.1) / 2, sz + 0.05], [0, 0, 0], 0.09), b('matte', 0.34, 0.012, 0.8, '#2e3130', [0, seatY + 0.103, sz + 0.05], [0, 0, 0], 0.005)); }
  else { const hTun = nw ? seatY + 0.06 - floor : old ? 0.13 : 0.17, wTun = nw ? 0.27 : 0.2; add(b('matte', wTun, hTun, tl, nw || mid ? T.dash === 'paint' ? T.top : T.dash : '#2f2c28', [0, floor + hTun / 2 - 0.02, tm2], [0, 0, 0], 0.03));
    if (nw) { const y = floor + hTun - 0.02; add(b(tm, 0.2, 0.006, 0.34, tc, [0, y, dz + 0.27], [0, 0, 0], 0.002), ...SIDES.map((s) => P('matte', cyl(0.037, 0.037, 0.006, 24), '#0b0c0d', [s * 0.046, y + 0.003, dz + 0.38], [0, 0, 0])), ...SIDES.map((s) => P('metal', torus(0.038, 0.0025, 24), '#9a9ea1', [s * 0.046, y + 0.005, dz + 0.38], [H, 0, 0])), b('matte', 0.24, 0.07, 0.28, T.cloth, [0, y + 0.03, sz + 0.13], [0, 0, 0], 0.025), b('matte', 0.2, 0.002, 0.003, T.pipe, [0, y + 0.0655, sz + 0.02], [0, 0, 0], 0.001), P('metal', cap(0.02, 0.12), tc, [0, y + 0.075, dz + 0.2], [H, 0, 0]), P('matte', cyl(0.03, 0.04, 0.05, 20), BLK, [0, y + 0.03, dz + 0.2]), ...[0, 1, 2].map((i) => b('matte', 0.026, 0.008, 0.022, '#3a3d41', [side * -0.078, y + 0.006, dz + 0.14 + i * 0.03], [0, 0, 0], 0.002))); }
    else { const y = floor + hTun - 0.03, gz = dz + 0.27; const lev = (x, z, h, kc, r = 0.011) => { add(P('metal', cyl(r * 0.7, r * 0.8, h, 10), '#8a8c8b', [x, y + h / 2, z - h * 0.08], [-0.16, 0, 0])); const ky = y + h, kz = z - h * 0.16; if (kc === 'rose') add(P('metal', ball(0.03, 3), '#c9b89a', [x, ky, kz]), P('matte', ball(0.019, 2), '#b3243a', [x, ky + 0.006, kz + 0.01], [0.3, 0.4, 0]), ...[0, 1, 2, 3, 4].map((i) => P('matte', ball(0.009, 1), '#d2465a', [x + Math.cos(i * 1.257) * 0.013, ky + 0.013 + Math.sin(i * 1.257) * 0.004, kz + 0.013 + Math.sin(i * 1.257) * 0.01]))); else if (kc === 'golf') add(P('matte', ball(0.026, 3), '#efeee6', [x, ky, kz])); else add(P('matte', ball(0.024, 3), kc, [x, ky, kz], [0, 0, 0], [1, 1.2, 1])); };
      add(P('matte', lathe([[0.062, 0], [0.052, 0.018], [0.044, 0.02], [0.04, 0.038], [0.03, 0.041], [0.026, 0.06], [0.012, 0.066]], 20), '#1a1a1b', [0, y, gz])); lev(0, gz, 0.2, T.knob); if (T.levers) { lev(0.07, gz + 0.09, 0.13, '#a33225'); lev(-0.06, gz + 0.1, 0.11, '#c8c3b2'); } if (type === 'niva') lev(0.02, gz + 0.12, 0.12, '#1b1b1b');
      add(P('metal', cap(0.011, 0.2), '#7e8180', [0.0 - side * 0.055, y + 0.06, sz + 0.08], [H - 0.28, 0, 0]), P('matte', cap(0.015, 0.08), BLK, [0.0 - side * 0.055, y + 0.085, sz + 0.0], [H - 0.28, 0, 0]), b('matte', 0.12, 0.022, 0.12, '#1b1b1c', [0.01, y + 0.012, dz + 0.13], [0, 0, 0], 0.008)); } }
  // килимки
  for (const s of SIDES) add(b('matte', 0.4, 0.012, 0.44, '#1b1c1c', [s * Math.abs(sx), floor + 0.012, dz + 0.1], [0, 0, 0], 0.005), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => b('matte', 0.35, 0.006, 0.012, '#2c2e2e', [s * Math.abs(sx), floor + 0.019, dz + 0.1 + i * 0.055], [0, 0, 0], 0.002)));

  // ---------- двері зсередини ----------
  const top = (z) => Math.min(S.belt, c.top(z)) - 0.012, low = (z) => { let y = S.sill + 0.1; for (const k of [-V.base / 2, V.base / 2]) { const f = arch ** 2 - (z - k) ** 2; if (f > 0) y = Math.max(y, V.wheelR + (S.lift ?? 0) + Math.sqrt(f) + 0.02); } return y; };
  S.doors.forEach(([z0, z1], n) => { for (const s of SIDES) {
    const put = (...l) => to(`${n ? 'rear' : 'door'}${s < 0 ? 'L' : 'R'}`, ...l), M = L.side(s), za = z0 + 0.035, zb = z1 - 0.03, x = (z, y, d) => M(z, y)[0] - s * d, ay = Math.max(seatY + 0.13, S.belt - 0.27), zm = mix(za, zb, 0.55), al = Math.min(0.42, (zb - za) * 0.5); if (zb - za < 0.3) continue;
    put(lining(M, s, za, zb, low, top, 0.062, T.door), b('matte', 0.055, 0.05, al, T.side, [x(zm, ay, 0.085), ay, zm], [0, 0, 0], 0.02), b(old ? 'metal' : 'matte', 0.012, 0.022, 0.11, old ? CH : T.trim[1], [x(za + 0.2, ay + 0.1, 0.075), ay + 0.1, za + 0.17], [0, 0, 0], 0.005), b(tm === 'paint' ? 'metal' : tm, 0.007, 0.03, zb - za - 0.14, tc, [x(zm, ay + 0.06, 0.066), ay + 0.055, (za + zb) / 2], [0, 0, 0], 0.003));
    if (nw) put(b('matte', 0.004, 0.0025, al, T.pipe, [x(zm, ay, 0.113), ay + 0.02, zm], [0, 0, 0], 0.001)); const wy = Math.max(low(zm) + 0.09, ay - 0.15), wz = zm + 0.12;
    if (old) put(P('metal', cyl(0.016, 0.018, 0.02, 16), CH, [x(wz, ay - 0.06, 0.072), ay - 0.06, wz], [0, 0, H]), b('metal', 0.008, 0.018, 0.12, CH, [x(wz, ay - 0.06, 0.086), ay - 0.045, wz - 0.05], [0.3, 0, 0], 0.004), P('matte', ball(0.014, 2), BLK, [x(wz, ay - 0.06, 0.1), ay - 0.028, wz - 0.1])); // ручка склопідіймача
    if (wy + 0.05 < ay) { const zz = za + 0.16, yy = Math.max(low(zz) + 0.1, wy); if (!old || type === 'volga') put(P('matte', cyl(0.066, 0.066, 0.012, 28), '#151617', [x(zz, yy, 0.066), yy, zz], [0, 0, H]), P('metal', torus(0.066, 0.004, 28), nw ? tc : '#3d4042', [x(zz, yy, 0.073), yy, zz], [0, H, 0]), ...[0.02, 0.04, 0.056].map((r) => P('matte', torus(r, 0.0015, 24), '#3b3e40', [x(zz, yy, 0.073), yy, zz], [0, H, 0]))); put(b('matte', 0.05, 0.08, (zb - za) * 0.4, T.side, [x(zm + 0.1, wy - 0.06, 0.08), wy - 0.04, zm + 0.06], [0, 0, 0], 0.012)); }
  } });
  // борт за дверима
  { const z0 = S.doors.at(-1)[1] + 0.02, z1 = K.cabEnd - 0.08; if (z1 - z0 > 0.12) for (const s of SIDES) add(lining(L.side(s), s, z0, z1, (z) => Math.max(low(z), S.sill + 0.1), top, 0.066, T.door)); }

  // ---------- дрібнички ----------
  const my = K.hook[0] - 0.03, mz = K.hook[1] + 0.02;
  if (T.charm === 'pine') add(P('matte', cyl(0.001, 0.001, 0.07, 4), '#d8d3c2', [0.02, my - 0.035, mz]), ...[0, 1, 2].map((i) => P('matte', new THREE.ConeGeometry(0.02 + i * 0.006, 0.03, 3), '#3d7a3a', [0.02, my - 0.075 - i * 0.017, mz], [0, 0.4, 0], [1, 1, 0.15])));
  if (T.charm === 'dice') for (const [i, h] of [[-1, 0.075], [1, 0.1]]) add(P('matte', cyl(0.001, 0.001, h, 4), '#d8d3c2', [i * 0.016, my - h / 2, mz], [0, 0, i * 0.12]), b('matte', 0.026, 0.026, 0.026, i > 0 ? '#c23a2c' : '#e9e6da', [i * 0.021, my - h - 0.012, mz], [0.3, i, 0.2], 0.005));
  if (T.charm === 'fan') { const f = [side * 0.02, dy + 0.14, dz - 0.06]; add(P('metal', cyl(0.006, 0.02, 0.08, 10), BLK, [f[0], f[1] - 0.05, f[2]]), P('metal', torus(0.05, 0.003, 26), CH, f), P('metal', torus(0.03, 0.002, 22), CH, [f[0], f[1], f[2] + 0.012]), ...[0, 1, 2].map((i) => b('matte', 0.022, 0.04, 0.003, '#7a8f8a', [f[0] + Math.sin(i * 2.09) * 0.022, f[1] + Math.cos(i * 2.09) * 0.022, f[2]], [0.3, 0, -i * 2.09], 0.001)), P('matte', cyl(0.013, 0.016, 0.03, 14), BLK, [f[0], f[1], f[2] - 0.012], [H, 0, 0])); }
  return { cluster: { w: cw, h: ch, p: [sx, cy, cz], tilt, style: T.era, glow: T.glow ?? null }, deck, rimAt: [sx, dy + 0.06, dz + 0.185] };
}
