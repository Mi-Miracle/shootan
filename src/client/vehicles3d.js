import * as THREE from 'three';
import { VEHICLES } from '../sim/vehicles.js';
import { lerp } from '../sim/rng.js';
import { MATS, detailed, P, ball, bent, box, cap, carPaint, cyl, lathe, merge, profile, torus } from './parts.js';
import { itemGeo, wheelParts } from './items3d.js';
import { letters } from './props3d.js';

const H = Math.PI / 2, CH = '#b9bbb8', DK = '#1c1d1e', IN = '#3a332a', PALETTE = ['#7a2f26', '#3f5d3c', '#c2bba6', '#365a78', '#a88a3e', '#5b6a63', '#8d9492'];
const b = (m, w, h, d, c, p, r, bev = 0.012) => P(m, box(w, h, d, Math.min(bev, w / 2.1, h / 2.1, d / 2.1)), c, p, r);
const arch = (zc, r, y0, R) => { const a0 = Math.asin(Math.max(-1, (y0 - r) / R)); return Array.from({ length: 13 }, (_, i) => { const a = a0 + (Math.PI - 2 * a0) * i / 12; return [zc + Math.cos(a) * R, r + Math.sin(a) * R]; }); };
const slab = (m, z0, y0, z1, y1, w, t, c) => P(m, box(w, Math.hypot(z1 - z0, y1 - y0), t), c, [0, (y0 + y1) / 2, (z0 + z1) / 2], [Math.atan2(z1 - z0, y1 - y0), 0, 0]);

/*
 * Контури збоку [z, y], ніс у -z. F/R: передній і задній край; hood: верх капота спереду;
 * ws: низ лобового скла, wt: верх; rt: кінець даху; rb: низ заднього скла; belt: підвіконня; windows: бокові вікна.
 */
const SHAPE = {
  niva: { F: -1.82, R: 1.82, sill: 0.36, hood: 0.9, belt: 0.99, ws: -0.66, wt: -0.2, roof: 1.6, rt: 1.42, rb: 1.76, in: 0.2, deck: null, windows: [[[-0.44, 1.05], [0.42, 1.05], [0.42, 1.49], [-0.12, 1.49]], [[0.54, 1.05], [1.42, 1.05], [1.24, 1.49], [0.54, 1.49]]], doors: [[-0.62, 0.48]], rear: 1 },
  volga: { F: -2.32, R: 2.32, sill: 0.32, hood: 0.84, belt: 0.93, ws: -0.72, wt: -0.14, roof: 1.45, rt: 1.0, rb: 1.5, in: 0.24, deck: 0.9, windows: [[[-0.46, 0.99], [0.3, 0.99], [0.3, 1.34], [-0.04, 1.34]], [[0.4, 0.99], [1.1, 0.99], [0.92, 1.34], [0.4, 1.34]]], doors: [[-0.66, 0.35], [0.35, 1.22]], rear: 1 },
  bus: { F: -2.12, R: 2.15, sill: 0.42, hood: 1.0, belt: 1.32, ws: -2.04, wt: -1.78, roof: 2.03, rt: 2.02, rb: 2.12, in: 0.13, deck: null, windows: [[[-1.8, 1.38], [-0.88, 1.38], [-0.88, 1.84], [-1.62, 1.84]], [[-0.6, 1.4], [0.06, 1.4], [0.06, 1.82], [-0.6, 1.82]], [[0.26, 1.4], [0.96, 1.4], [0.96, 1.82], [0.26, 1.82]], [[1.14, 1.4], [1.86, 1.4], [1.86, 1.82], [1.14, 1.82]]], doors: [[-1.92, -0.76], [0.12, 1.1]], rear: 1 },
};
/** Шибка: uv від краю до краю, щоб шейдер знав, де рама. */
const pane = (g, side) => { g.computeBoundingBox(); const a = side === 'front' || side === 'rear' ? 'x' : 'z', { min, max } = g.boundingBox, p = g.attributes.position, u = g.attributes.uv, get = a === 'x' ? (i) => p.getX(i) : (i) => p.getZ(i); for (let i = 0; i < p.count; i++) u.setXY(i, (get(i) - min[a]) / (max[a] - min[a]), (p.getY(i) - min.y) / (max.y - min.y)); g.userData.part = side; return g; };
const cache = {}, clamp01 = (v) => Math.max(0, Math.min(1, v)), seatTop = (y) => y - 0.02;
function build(type) {
  if (cache[type]) return cache[type];
  const V = VEHICLES[type], S = SHAPE[type], w = V.wid, hw = w / 2, ax = V.base / 2, r = V.wheelR, bus = type === 'bus', A = r + 0.075, out = [], glass = [], to = (part, ...list) => { for (const g of list) { g.userData.part = part; out.push(g); } }, fw = bus ? S.F + 0.24 : S.ws + 0.12;
  const narrow = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.max(0, p.getY(i) - S.belt); p.setX(i, p.getX(i) * (1 - k * S.in)); } return g; };
  const under = [...arch(ax, r, S.sill, A), ...arch(-ax, r, S.sill, A)];
  const line = [[S.F, S.sill + 0.06], [S.F - 0.0, S.hood - 0.09], [S.F + 0.06, S.hood], [S.ws, S.belt], [S.wt, S.roof - 0.03], [S.wt + 0.12, S.roof], [S.rt - 0.12, S.roof], [S.rt, S.roof - 0.04], [S.rb, S.belt], ...(S.deck ? [[S.R - 0.1, S.deck], [S.R, S.deck - 0.08]] : [[S.R, S.belt - 0.06]]), [S.R, S.sill + 0.06], [S.R - 0.06, S.sill]];
  // Боковини з вирізами під вікна й колеса
  for (const s of [-1, 1]) {
    out.push(narrow(P('paint', profile([...line, ...under, [S.F + 0.06, S.sill]], 0.05, 0.016, S.windows), '#fff', [s * (hw - 0.025), 0, 0])));
    for (const q of S.windows) { glass.push(pane(narrow(P('glass', profile(q, 0.006, 0), '#c5d6d4', [s * (hw - 0.03), 0, 0])), s < 0 ? 'left' : 'right')); q.forEach((a, i) => { const e = q[(i + 1) % q.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]); out.push(narrow(P('matte', box(0.012, l + 0.02, 0.02), DK, [s * (hw - 0.002), (a[1] + e[1]) / 2, (a[0] + e[0]) / 2], [Math.atan2(e[0] - a[0], e[1] - a[1]), 0, 0]))); }); }
    for (const [z0, z1] of S.doors) { for (const z of [z0, z1]) { const y1 = S.belt; out.push(b('matte', 0.006, y1 - S.sill - 0.08, 0.011, '#0d0e0e', [s * (hw + 0.0005), (y1 + S.sill + 0.05) / 2, z])); } out.push(b('metal', 0.03, 0.022, 0.13, CH, [s * (hw + 0.014), S.belt - 0.12, z1 - 0.14])); }
    if (!bus) out.push(b('metal', 0.012, 0.018, S.R - S.F - 0.2, CH, [s * (hw + 0.004), S.belt - 0.2, 0])); else out.push(b('metal', 0.014, 0.02, S.R - S.F - 0.12, '#8a8d8a', [s * (hw + 0.004), S.belt - 0.06, 0]));
    to(s < 0 ? 'mirrorL' : 'mirrorR', b('metal', 0.145, 0.095, 0.004, '#c3d0d4', [s * (hw + 0.16), S.belt + 0.1, S.windows[0][0][0] + 0.06], [0, s * 0.15, 0], 0.001), P('metal', cap(0.008, 0.14), DK, [s * (hw + 0.05), S.belt + 0.04, S.windows[0][0][0] + 0.06], [0, 0, -s * 1.1]), b('matte', 0.17, 0.12, 0.035, DK, [s * (hw + 0.16), S.belt + 0.1, S.windows[0][0][0] + 0.04], [0, s * 0.15, 0], 0.03));
    for (const z of [-ax, ax]) out.push(P('matte', new THREE.TorusGeometry(A + 0.004, 0.017, 8, 28, Math.PI * 0.98), DK, [s * (hw - 0.004), r, z], [0, H, 0])); // окантовка арок
  }
  const inner = w - 0.09, chop = (pts) => profile(pts, inner, 0.02);
  // Моторний відсік, підлога, дах, корма
  if (bus) out.push(P('paint', chop([[S.F + 0.01, S.sill + 0.04], [S.F + 0.01, S.hood - 0.09], [S.F + 0.07, S.hood + 0.008], [fw, S.hood + 0.02], [fw, S.belt - 0.04], [fw, S.sill]]), '#fff'));
  else { // підкапотний простір: передня панель, бризковики над колесами, щит, мотор і сам капот
    const nose = S.F + 0.1, lid = S.hood - 0.11, wide = inner / 2 - 0.47;
    out.push(P('paint', chop([[S.F + 0.01, S.sill + 0.04], [S.F + 0.01, S.hood - 0.09], [S.F + 0.06, S.hood - 0.012], [nose, S.hood - 0.016], [nose, S.sill]]), '#fff'));
    out.push(P('paint', chop([[S.ws - 0.05, S.belt - 0.03], [S.ws, S.belt + 0.01], [fw, S.belt - 0.04], [fw, S.sill], [S.ws - 0.02, S.sill]]), '#fff'));
    for (const s of [-1, 1]) out.push(P('matte', profile([[nose - 0.02, S.sill + 0.03], [nose - 0.02, lid], [S.ws + 0.01, lid + 0.03], [S.ws + 0.01, S.sill], ...arch(-ax, r, S.sill, A + 0.02).filter(([z]) => z < S.ws - 0.02)], wide, 0.006), '#4a4b47', [s * (0.47 + wide / 2), 0, 0]));
    out.push(...engine(nose, S.ws, S.sill, S.hood)); to('battery', b('matte', 0.19, 0.17, 0.25, '#1b2430', [0.62, lid + 0.02, S.ws - 0.28]), b('matte', 0.192, 0.02, 0.252, '#2f6a9a', [0.62, lid + 0.07, S.ws - 0.28]), ...[-0.08, 0.08].map((z) => P('metal', cyl(0.012, 0.012, 0.03, 10), CH, [0.62, lid + 0.115, S.ws - 0.28 + z])));
    to('hood', P('paint', profile([[S.F + 0.07, S.hood + 0.008], [S.ws - 0.03, S.belt + 0.012], [S.ws - 0.03, S.belt - 0.012], [S.F + 0.07, S.hood - 0.016]], inner - 0.008, 0.006), '#fff'), ...[-0.4, 0, 0.4].map((x) => { const q = slab('matte', S.F + 0.2, S.hood - 0.02, S.ws - 0.2, S.belt - 0.025, 0.05, 0.02, '#5a5b57'); q.translate(x, 0, 0); return q; }));
  }
  if (bus) out.push(P('paint', profile([[S.F + 0.01, S.hood - 0.02], [S.ws + 0.01, S.belt + 0.05], [S.ws + 0.06, S.belt + 0.05], [S.F + 0.08, S.hood - 0.02]], inner, 0.01), '#fff'));
  if (S.deck) out.push(P('paint', chop([[S.rb - 0.3, S.sill], [S.rb - 0.3, S.belt - 0.02], [S.rb, S.belt + 0.01], [S.R - 0.1, S.deck + 0.01], [S.R - 0.01, S.deck - 0.08], [S.R - 0.01, S.sill + 0.05], ...arch(ax, r, S.sill, A + 0.02)]), '#fff'));
  else { out.push(b('paint', inner, S.belt - S.sill - 0.02, 0.05, '#fff', [0, (S.belt + S.sill) / 2, S.R - 0.03])); out.push(b('matte', 0.008, S.belt - S.sill - 0.1, 0.01, DK, [bus ? 0 : hw - 0.16, (S.belt + S.sill) / 2, S.R + 0.002])); }
  for (const s of [-1, 1]) for (const z of S.deck ? [] : [ax]) out.push(b('matte', 0.24, 0.42, A * 2, IN, [s * (hw - 0.17), 0.55, z], [0, 0, 0], 0.08));
  out.push(b('matte', w - 0.14, 0.06, (S.deck ? S.rb : S.R) - fw, '#25211c', [0, S.sill + 0.04, ((S.deck ? S.rb - 0.2 : S.R) + fw) / 2]));
  const arc = (t) => [lerp(S.wt + 0.0, S.rt, t), S.roof - 0.015 + Math.sin(t * Math.PI) * 0.035];
  out.push(narrow(P('paint', profile([...Array.from({ length: 11 }, (_, i) => arc(i / 10)), ...Array.from({ length: 11 }, (_, i) => { const [z, y] = arc(1 - i / 10); return [z, y - 0.045]; })], w - 0.05, 0.012), '#fff')));
  glass.push(pane(narrow(slab('glass', S.ws + 0.02, S.belt + 0.01, S.wt + 0.01, S.roof - 0.045, w - 0.14, 0.006, '#c5d6d4')), 'front'), pane(narrow(slab('glass', S.rb - 0.01, S.belt + 0.01, S.rt - 0.01, S.roof - 0.05, w - 0.14, 0.006, '#c5d6d4')), 'rear'));
  for (const [z0, y0, z1, y1] of [[S.ws + 0.012, S.belt + 0.005, S.wt, S.roof - 0.04], [S.rb, S.belt, S.rt, S.roof - 0.045]]) { for (const s of [-1, 1]) { const q = slab('paint', z0, y0, z1, y1, 0.06, 0.03, '#fff'); q.translate(s * (hw - 0.06), 0, 0); out.push(narrow(q)); } const l = b('matte', w - 0.12, 0.022, 0.03, DK, [0, y0 + 0.012, z0]); out.push(l); }
  if (bus) { out.push(narrow(slab('paint', S.ws + 0.0, S.belt, S.wt, S.roof - 0.03, 0.05, 0.03, '#fff'))); }
  // Перед
  const zF = S.F - 0.005, yL = S.hood - (bus ? 0.12 : 0.2), xL = hw - (bus ? 0.28 : 0.22);
  if (bus) { for (const s of [-1, 1]) out.push(P('metal', cyl(0.115, 0.115, 0.05, 26), CH, [s * xL, yL, zF], [H, 0, 0])); for (let i = 0; i < 5; i++) out.push(b('matte', 0.62, 0.022, 0.02, DK, [0, yL - 0.12 + i * 0.05, zF])); }
  else { out.push(b('matte', w - 0.7, 0.2, 0.03, DK, [0, yL, zF])); const nB = type === 'volga' ? 22 : 7; for (let i = 0; i < nB; i++) out.push(type === 'volga' ? b('metal', 0.016, 0.2, 0.02, CH, [(i / (nB - 1) - 0.5) * (w - 0.76), yL, zF - 0.012]) : b('metal', w - 0.72, 0.01, 0.02, '#6d706f', [0, yL - 0.09 + i * 0.03, zF - 0.012])); for (const s of [-1, 1]) out.push(P('metal', cyl(0.108, 0.108, 0.05, 26), CH, [s * xL, yL, zF], [H, 0, 0])); }
  to('bumperF', b('metal', w + 0.02, 0.11, 0.09, bus ? '#4d5254' : CH, [0, S.sill + 0.1, S.F - 0.06], [0, 0, 0], 0.03), b('matte', w - 0.1, 0.022, 0.012, DK, [0, S.sill + 0.1, S.F - 0.105]), ...[-1, 1].map((s) => P('metal', torus(0.03, 0.009, 16), '#8a2a1c', [s * 0.42, S.sill + 0.0, S.F - 0.07], [0, H, 0])));
  to('bumperR', b('metal', w + 0.02, 0.11, 0.09, bus ? '#4d5254' : CH, [0, S.sill + 0.1, S.R + 0.06], [0, 0, 0], 0.03));
  for (const [z, ry] of [[S.F - 0.112, Math.PI], [S.R + 0.112, 0]]) { const bp = ry ? 'bumperF' : 'bumperR'; to(bp, b('matte', 0.5, 0.11, 0.008, '#d9d6c8', [0, S.sill + 0.1, z]), ...[-0.2, 0.2].map((x) => P('metal', cyl(0.006, 0.006, 0.012, 8), DK, [x, S.sill + 0.14, z], [H, 0, 0]))); const n = { niva: 'ВХ 2217', volga: 'АА 1970', bus: 'СК 0469' }[type]; to(bp, ...letters(n, 0.07, '#1b1c1e', [0, S.sill + 0.05, 0.0]).map((g) => g.rotateY(ry).translate(0, 0, z + (ry ? -0.0 : 0.0)))); }
  for (const s of [-1, 1]) { out.push(b('matte', 0.1, 0.05, 0.02, '#c77a22', [s * xL, yL - 0.17, zF])); out.push(b('matte', 0.07, bus ? 0.2 : 0.17, 0.025, '#7a1a14', [s * (hw - 0.12), S.belt - 0.27, S.R + 0.006]), b('matte', 0.07, 0.06, 0.027, '#c77a22', [s * (hw - 0.12), S.belt - 0.14, S.R + 0.006])); }
  if (type === 'niva') out.push(b('metal', 1.2, 0.03, 0.03, DK, [0, S.roof + 0.09, 0.2]), b('metal', 1.2, 0.03, 0.03, DK, [0, S.roof + 0.09, 0.95]), ...[-0.55, 0, 0.55].map((x) => b('metal', 0.025, 0.025, 1.0, DK, [x, S.roof + 0.1, 0.58])), ...[-0.55, 0.55].flatMap((x) => [0.2, 0.95].map((z) => b('metal', 0.025, 0.09, 0.025, DK, [x, S.roof + 0.05, z]))));
  out.push(P('metal', cyl(0.025, 0.025, 0.4, 12), RU, [hw - 0.4, S.sill - 0.03, S.R - 0.1], [H, 0, 0]), ...[-ax, ax].map((z) => P('metal', cyl(0.045, 0.045, V.track, 10), DK, [0, r, z], [0, 0, H])), ...[-ax, ax].flatMap((z) => [-1, 1].map((s) => P('metal', cyl(0.12, 0.12, 0.06, 18), '#5d4a38', [s * (V.track / 2 - 0.08), r, z], [0, 0, H]))));
  if (!bus) for (const s of [-0.32, 0.2]) out.push(P('metal', cap(0.005, 0.42), DK, [s, S.belt + 0.05, S.ws + 0.0], [0.6, 0, 1.25]));
  // Салон
  const [sx, sy, sz] = V.seat, seatY = sy - 0.72, seat = (x, z) => [b('matte', 0.5, 0.16, 0.5, IN, [x, seatY + 0.02, z], [0.05, 0, 0], 0.05), b('matte', 0.48, 0.58, 0.13, IN, [x, seatY + 0.34, z + 0.27], [0.16, 0, 0], 0.05), b('matte', 0.4, seatY - S.sill, 0.4, DK, [x, (seatY + S.sill) / 2, z])], dz = sz - 0.62, dy = sy - 0.36;
  out.push(...seat(sx, sz + 0.05), ...seat(-sx, sz + 0.05)); if (type !== 'bus') out.push(b('matte', w - 0.5, 0.16, 0.5, IN, [0, seatY, 1.0 - (type === 'niva' ? 0.1 : 0)], [0, 0, 0], 0.05), b('matte', w - 0.5, 0.5, 0.13, IN, [0, seatY + 0.3, 1.25 - (type === 'niva' ? 0.1 : 0)], [0.18, 0, 0], 0.05)); else for (const s of [-1, 1]) out.push(b('matte', 0.4, 0.12, 1.9, IN, [s * 0.66, 0.92, 0.7], [0, 0, 0], 0.04));
  out.push(b('matte', w - 0.16, 0.24, 0.3, '#2a2722', [0, dy - 0.02, dz - 0.16], [0.1, 0, 0], 0.05), b('matte', 0.34, 0.12, 0.02, '#0e0f10', [sx, dy + 0.06, dz + 0.012], [-0.4, 0, 0]), ...[-0.08, 0.08].map((x) => P('matte', cyl(0.045, 0.045, 0.012, 20), '#d6d1bd', [sx + x, dy + 0.065, dz + 0.023], [H - 0.4, 0, 0])), ...[-0.08, 0.08].map((x) => P('matte', cyl(0.036, 0.036, 0.013, 20), '#17191a', [sx + x, dy + 0.065, dz + 0.0235], [H - 0.4, 0, 0])), ...[-0.08, 0.08].map((x) => b('matte', 0.004, 0.034, 0.002, '#e0532f', [sx + x - 0.008, dy + 0.071, dz + 0.029], [-0.4, 0, 0.6])), P('metal', cap(0.012, 0.28), DK, [0, S.sill + 0.24, dz + 0.25], [-0.2, 0, 0]), P('matte', ball(0.028), DK, [0, S.sill + 0.4, dz + 0.22]));
  // ---------- дрібніші деталі ----------
  const along = (z) => (z < S.ws ? lerp(S.hood + 0.008, S.belt + 0.01, clamp01((z - S.F - 0.06) / (S.ws - S.F - 0.06))) : S.belt), strip = (m, x, z0, z1, wd, dy, c) => { const q = slab(m, z0, along(z0) + dy, z1, along(z1) + dy, wd, 0.008, c); q.translate(x, 0, 0); return q; };
  for (const s of [-1, 1]) {
    const o = s * (hw + 0.003), wz = S.windows, f0 = S.windows[0];
    out.push(P('metal', cap(0.007, S.rt - S.wt - 0.1), DK, [s * (hw - 0.05) * (1 - (S.roof - S.belt) * S.in), S.roof - 0.02, (S.rt + S.wt) / 2], [H, 0, 0])); // водостік
    for (const z of [-ax, ax]) out.push(b('matte', 0.17, 0.2, 0.012, '#141414', [s * (V.track / 2), r * 0.72, z + A + 0.03], [0.12, 0, 0]), b('metal', 0.05, 0.035, 1.0, '#33302b', [s * (V.track / 2 - 0.2), r + 0.05, z]), b('metal', 0.045, 0.012, 0.9, '#46403a', [s * (V.track / 2 - 0.2), r + 0.015, z]), P('metal', cyl(0.028, 0.028, 0.3, 10), '#54504a', [s * (V.track / 2 - 0.27), r + 0.14, z + 0.06], [0.2, 0, s * 0.25]));
    for (const [, z1] of S.doors) out.push(b('matte', 0.006, 0.05, 0.17, '#141515', [o, S.belt - 0.12, z1 - 0.14]), P('metal', cyl(0.008, 0.008, 0.01, 12), CH, [s * (hw + 0.004), S.belt - 0.18, z1 - 0.09], [0, 0, H]), ...[0.18, 0.42].map((y) => P('metal', cyl(0.011, 0.011, 0.06, 10), DK, [s * (hw - 0.004), S.sill + y, S.doors[0][0] + 0.004])));
    out.push(b('matte', 0.012, 0.05, S.R - S.F - A * 4.6, '#1b1c1c', [o, S.sill + 0.03, 0]), P('matte', cyl(0.022, 0.022, 0.012, 14), '#c77a22', [o, S.belt - 0.27, -ax - A - 0.08], [0, 0, H])); // поріг, повторювач
    if (!bus) out.push(narrow(b('matte', 0.012, f0[2][1] - f0[1][1], 0.016, DK, [s * (hw - 0.006), (f0[2][1] + f0[1][1]) / 2, f0[0][0] + 0.32]))); else for (const y of [0.62, 0.68]) out.push(b('paint', 0.012, 0.014, S.R - S.F - 0.5, '#fff', [s * (hw + 0.002), y + 0.42, 0.05]));
    if (!bus) to('hood', strip('matte', s * (hw - 0.13), S.F + 0.08, S.ws - 0.05, 0.009, 0.004, '#0e0f0f'));
    out.push(P('metal', torus(0.112, 0.011, 30), CH, [s * xL, yL, zF - 0.024]), P('metal', cyl(0.1, 0.03, 0.03, 26), '#d9dbd6', [s * xL, yL, zF - 0.005], [H, 0, 0]), P('matte', cyl(0.028, 0.028, 0.02, 14), '#e8c979', [s * (xL - (bus ? 0.02 : 0.1)), S.sill + 0.24, zF - 0.01], [H, 0, 0]));
    to('bumperF', b('metal', 0.05, 0.13, 0.05, DK, [s * (hw - 0.36), S.sill + 0.1, S.F - 0.1], undefined, 0.012)); to('bumperR', b('metal', 0.05, 0.13, 0.05, DK, [s * (hw - 0.36), S.sill + 0.1, S.R + 0.1], undefined, 0.012));
    out.push(P('matte', cyl(0.024, 0.024, 0.01, 14), '#a8201a', [s * (hw - 0.3), S.sill + 0.23, S.R + 0.01], [H, 0, 0]), b('metal', 0.086, bus ? 0.34 : 0.31, 0.016, CH, [s * (hw - 0.12), S.belt - 0.22, S.R + 0.0]));
    out.push(b('metal', 0.07, 0.07, S.R - S.F - 0.5, '#2a2825', [s * 0.36, S.sill - 0.03, 0]), b('matte', 0.02, S.belt - S.sill - 0.2, (S.doors[0][1] - S.doors[0][0]) * 0.9, '#4a4034', [s * (hw - 0.065), (S.belt + S.sill) / 2 + 0.05, (S.doors[0][0] + S.doors[0][1]) / 2]), P('metal', cap(0.007, 0.1), CH, [s * (hw - 0.09), S.belt - 0.13, S.doors[0][0] + 0.55], [H, 0, 0]), P('metal', cyl(0.02, 0.02, 0.02, 12), DK, [s * (hw - 0.085), S.belt - 0.3, S.doors[0][0] + 0.45], [0, 0, H]), b('matte', 0.05, 0.05, 0.3, IN, [s * (hw - 0.09), S.belt - 0.24, S.doors[0][0] + 0.75], undefined, 0.015));
    if (wz.length > 2) out.push(b('metal', 0.02, 0.02, 1.0, DK, [s * (hw + 0.012), S.belt - 0.35, 0.62])); // напрямна зсувних дверей
  }
  out.push(P('metal', cyl(0.055, 0.055, 0.012, 20), CH, [hw + 0.004, S.belt - 0.3, ax + A + 0.1], [0, 0, H]), P('metal', cyl(0.04, 0.04, 0.02, 20), '#77797a', [hw + 0.006, S.belt - 0.3, ax + A + 0.1], [0, 0, H]));
  if (!bus) { out.push(b('matte', w - 0.34, 0.008, 0.07, '#0f1010', [0, S.belt + 0.016, S.ws - 0.0], [0.05, 0, 0])); to('hood', strip('paint', 0, S.F + 0.14, S.ws - 0.16, type === 'volga' ? 0.07 : 0.34, 0.012, '#fff'), b('matte', w - 0.28, 0.008, 0.012, '#0e0f0f', [0, S.hood + 0.008, S.F + 0.1])); if (type === 'volga') to('hood', strip('metal', 0, S.F + 0.12, S.ws - 0.2, 0.012, 0.024, CH), P('metal', ball(0.022), CH, [0, S.hood + 0.03, S.F + 0.1], [0, 0, 0], [0.6, 1, 2])); else for (let i = 0; i < 5; i++) to('hood', b('matte', 0.2, 0.007, 0.018, '#0d0d0d', [0.32, along(-0.95) + 0.014, -1.0 + i * 0.035])); }
  if (S.deck) out.push(b('matte', w - 0.3, 0.008, 0.012, '#0e0f0f', [0, S.deck + 0.012, S.R - 0.11]), ...[-1, 1].map((s) => slab('matte', S.rb + 0.05, S.belt + 0.012, S.R - 0.12, S.deck + 0.012, 0.009, 0.008, '#0e0f0f').translate(s * (hw - 0.15), 0, 0)), b('metal', 0.14, 0.03, 0.03, CH, [0, S.deck - 0.11, S.R + 0.01]));
  else out.push(b('metal', 0.12, 0.03, 0.035, CH, [bus ? 0.1 : 0, S.belt - 0.14, S.R + 0.014]), ...[-0.42, 0.42].map((x) => b('metal', 0.06, 0.05, 0.03, DK, [x, S.belt - 0.02, S.R + 0.01])));
  to('bumperR', b('metal', 0.16, 0.02, 0.03, DK, [0, S.sill + 0.17, S.R + 0.115])); out.push(P('metal', cyl(0.05, 0.05, S.R - S.F - 1.4, 12), '#3a3632', [0.05, r, 0.1], [H, 0, 0]), ...[-ax, ax].map((z) => P('metal', ball(0.13), '#35312c', [0.05, r, z])), b('metal', 0.32, 0.24, 0.6, '#2d2b28', [0, S.sill, -ax + 0.75], undefined, 0.05), b('metal', 0.5, 0.16, 0.6, '#3b3731', [-0.3, S.sill - 0.02, ax - 0.85], undefined, 0.04), P('metal', cyl(0.03, 0.03, 2.2, 10), RU, [hw - 0.42, S.sill - 0.05, 0.1], [H, 0, 0]), P('metal', cyl(0.075, 0.075, 0.55, 14), RU, [hw - 0.42, S.sill - 0.05, 0.6], [H, 0, 0]));
  out.push(P('metal', cyl(0.003, 0.004, 0.75, 6), DK, [-hw + 0.13, S.belt + 0.42, S.ws - 0.12], [0.18, 0, 0]));
  { const [px, py, pz] = V.seat, z = pz - 0.62, y = py - 0.36; // салон
    out.push(P('metal', cyl(0.024, 0.03, 0.4, 12), DK, [px, y - 0.05, z - 0.02], [-1.02, 0, 0]), ...[-1, 1].flatMap((s) => [b('matte', 0.27, 0.15, 0.09, IN, [s * px, seatTop(py), pz + 0.42], [0.1, 0, 0], 0.04), P('metal', cyl(0.007, 0.007, 0.12, 8), CH, [s * px - 0.05, seatTop(py) - 0.1, pz + 0.42]), P('metal', cyl(0.007, 0.007, 0.12, 8), CH, [s * px + 0.05, seatTop(py) - 0.1, pz + 0.42]), ...[-0.12, 0, 0.12].map((x) => b('matte', 0.006, 0.42, 0.012, '#29241d', [s * px + x, py - 0.38, pz + 0.255], [0.16, 0, 0])), b('matte', 0.36, 0.012, 0.13, '#4b4438', [s * px, S.roof - 0.09, S.wt + 0.09], [0.25, 0, 0])]),
      ...[-0.09, 0, 0.09].map((x) => b('metal', 0.045, 0.07, 0.01, '#4b4d4e', [px + x, S.sill + 0.17, z - 0.18], [-0.5, 0, 0])), b('matte', 0.24, 0.11, 0.02, '#17181a', [0, y - 0.03, z + 0.0], [0.1, 0, 0]), b('matte', 0.16, 0.022, 0.006, '#7d8c62', [0, y - 0.01, z + 0.012], [0.1, 0, 0]), ...[-0.095, 0.095].map((x) => P('metal', cyl(0.012, 0.012, 0.02, 14), CH, [x, y - 0.045, z + 0.014], [H, 0, 0])), b('matte', 0.38, 0.13, 0.012, '#38342c', [-px, y - 0.03, z - 0.004], [0.1, 0, 0]), b('metal', 0.05, 0.014, 0.012, CH, [-px, y + 0.015, z + 0.004]),
      b('matte', 0.24, 0.065, 0.02, '#111212', [0, S.roof - 0.15, S.wt + 0.02], [0.2, 0, 0], 0.01), b('metal', 0.225, 0.052, 0.004, '#aebabb', [0, S.roof - 0.15, S.wt + 0.032], [0.2, 0, 0]), P('metal', cap(0.012, 0.22), DK, [px > 0 ? 0.12 : -0.12, S.sill + 0.2, pz + 0.1], [1.2, 0, 0]), b('matte', w - 0.2, 0.012, S.rt - S.wt - 0.15, '#6d6552', [0, S.roof - 0.05, (S.rt + S.wt) / 2])); }
  if (type === 'niva') out.push(...wheelParts(r * 0.95, 0.18).map((g) => { const m = g.userData.m; g.rotateZ(H).translate(-0.24, S.roof + 0.21, 0.58); g.userData.m = m; return g; }), b('metal', 0.34, 0.17, 0.44, '#4a5238', [0.33, S.roof + 0.2, 0.6], undefined, 0.03), b('matte', 0.03, 0.19, 0.46, '#2a261d', [0.33, S.roof + 0.2, 0.6]));
  if (bus) out.push(b('metal', 0.7, 0.05, 0.7, '#9a9d98', [0, S.roof + 0.04, -0.5], undefined, 0.02), b('metal', 0.5, 0.03, 0.5, DK, [0, S.roof + 0.035, 1.0], undefined, 0.01), ...[-0.62, -0.44].map((x) => P('metal', cap(0.012, 1.35), DK, [x, 1.35, S.R + 0.07])), ...[0, 1, 2, 3, 4].map((i) => P('metal', cap(0.009, 0.18), DK, [-0.53, 0.8 + i * 0.27, S.R + 0.07], [0, 0, H])));
  // Форма кузова: опуклі борти, звужені ніс і корма, вигнуті дах і капот
  const half = V.len / 2, bend = (x, y, z) => {
    const u = Math.min(1.1, Math.abs(x) / hw), e = clamp01((Math.abs(z) / half - 0.62) / 0.38), tuck = y < S.belt ? ((S.belt - 0.16 - y) / 0.6) ** 2 * 0.055 : 0;
    const crease = Math.exp(-(((y - S.belt + (bus ? 0.28 : 0.1)) / 0.1) ** 2)) * 0.01, wd = Math.hypot(Math.abs(z) - ax, y - r) - A, flare = u > 0.93 && y > S.sill - 0.02 ? 0.022 * Math.exp(-((Math.max(0, wd) / 0.13) ** 2)) : 0; // злам на боці й роздуті арки
    const nx = x * (1 - tuck - e * e * (bus ? 0.035 : 0.065) + (u > 0.5 ? crease : 0)) + Math.sign(x) * flare, top = clamp01((y - S.hood + 0.1) / 0.12);
    return [nx, y + top * (1 - u * u) * (bus ? 0.05 : 0.032), z - Math.sign(z) * e * u * u * (bus ? 0.05 : 0.1)];
  };
  const thin = (g) => { g.computeBoundingBox(); const { min, max } = g.boundingBox; return max.x - min.x < 0.05 && Math.abs(max.x) > hw * 0.9; }; // тонкі накладки на бортах мають повторювати їхній вигин
  for (const list of [out, glass]) list.forEach((g, i) => { list[i] = bent(g, bend, g.userData.m === 'paint' ? 0.22 : g.userData.m === 'glass' ? 0.28 : thin(g) ? 0.24 : 0.5); });
  const lamp = (s) => bent(merge([P('matte', ball(0.095, 3), '#fff', [s * xL, yL, zF - 0.012], [0, 0, 0], [1, 1, 0.42]), ...[-0.05, -0.025, 0, 0.025, 0.05].map((x) => b('matte', 0.004, 0.17 * Math.sqrt(1 - (x / 0.095) ** 2), 0.006, '#aab0ae', [s * xL + x, yL, zF - 0.05 + x * x * 3]))]), bend), tail = (s) => bent(merge([P('matte', box(0.072, 0.09, 0.03), '#fff', [s * (hw - 0.12), S.belt - 0.29, S.R + 0.008])]), bend);
  const names = [...new Set(out.map((g) => g.userData.part))], part = Object.fromEntries(names.map((n) => [n ?? 'body', merge(out.filter((g) => g.userData.part === n))])), panes = Object.fromEntries(['front', 'rear', 'left', 'right'].map((n) => [n, merge(glass.filter((g) => g.userData.part === n))]));
  const rim = merge([P('matte', torus(0.19, 0.0135, 30), '#17181a'), ...[0.5, 2.64, H * 3].map((a) => b('metal', 0.17, 0.02, 0.012, '#3b3d3e', [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], [0, 0, a])), P('matte', cyl(0.045, 0.05, 0.03, 18), '#17181a', [0, 0, 0], [H, 0, 0])]);
  return (cache[type] = { part, panes, lampL: lamp(-1), lampR: lamp(1), tailL: tail(-1), tailR: tail(1), hinge: [0, S.belt, S.ws - 0.03], rim, rimAt: [sx, dy + 0.06, dz + 0.17], wheel: merge(wheelParts(r, 0.2)), spare: null, lampAt: [xL, yL, zF] });
}
const RU = '#5d3a26';
const GL = { color: '#a9c0bd', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide };
const glassMat = new THREE.MeshStandardMaterial(GL);
/** Залишки гартованого скла: зубці по краю рами. */
const shardMat = detailed(new THREE.MeshStandardMaterial({ ...GL, opacity: 0.5 }), 'float eg = min(min(vEdge.x, 1. - vEdge.x), min(vEdge.y * .6, (1. - vEdge.y) * 1.6)); if (eg > .015 + .085 * pow(pN(vec3(vEdge * vec2(17., 13.), 3.)), 2.)) discard; diffuseColor.rgb *= 1.25;');
{ const old = shardMat.onBeforeCompile; shardMat.onBeforeCompile = (s) => { old(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vEdge;'); }; }
/** Лобове скло: від кожного удару розходиться павутиння тріщин. */
const webMat = (web) => detailed(new THREE.MeshStandardMaterial({ ...GL, opacity: 0.22 }), `float ck = 0., fr = 0.; for (int i = 0; i < 8; i++) { vec3 h = uWeb[i]; if (h.z <= 0.) continue; vec2 q = (vObj.xy - h.xy) * vec2(1., 1.25); float d = length(q), R = .16 + .5 * h.z, a = atan(q.y, q.x) + (pN(vec3(vObj.xy * 11., h.x * 9.)) - .5) * .28, n = 5. + 3. * h.z, f = exp(-d * d / (R * R));
  float ray = abs(fract(a * n / 3.14159 + h.x * 7.) - .5) * 3.14159 / n * d, ring = abs(fract(d * 17. + floor(a * n / 3.14159) * .37 + h.y * 5.) - .5) / 17.; float px = .0011 + fwidth(d) * .6; ck = max(ck, (smoothstep(px, 0., ray) * step(d, R * 1.5) + smoothstep(px, 0., ring) * step(d, R * .62) * .8) * (.35 + f)); fr = max(fr, smoothstep(.075 * h.z + .012, 0., d)); }
  ck = clamp(ck, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .97, .96), max(ck, fr * .8)); diffuseColor.a = max(diffuseColor.a, max(ck * .85, fr * .75));`, null, { uWeb: { value: web, type: 'vec3', size: 8 } });
const lampOff = new THREE.MeshStandardMaterial({ color: '#cfd2c8', roughness: 0.12, metalness: 0.3, vertexColors: true }), lampOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.6), toneMapped: false }), lampDead = new THREE.MeshStandardMaterial({ color: '#2b2b29', roughness: 0.5, metalness: 0.6 }), tailOff = new THREE.MeshStandardMaterial({ color: '#7a1a14', roughness: 0.3 }), tailOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.25, 0.12), toneMapped: false });
const holeGeo = merge([P('matte', new THREE.CircleGeometry(0.0085, 10), '#050505', [0, 0, 0.0022]), P('metal', new THREE.RingGeometry(0.008, 0.017, 12), '#a3a39c', [0, 0, 0.0016])]);

/** Мотор під капотом: блок, кришка клапанів, фільтр, радіатор, патрубки, дроти. */
function engine(z0, z1, sill, hood) {
  const z = (z0 + z1) / 2 + 0.08, y = hood - 0.3, AL = '#8f9088', IR = '#3c3a36', RB = '#141414';
  return [b('matte', 0.94, 0.03, z1 - z0, '#262522', [0, sill + 0.06, (z0 + z1) / 2]), b('metal', 0.3, 0.3, 0.52, IR, [0, y - 0.04, z], undefined, 0.02), b('metal', 0.22, 0.075, 0.5, AL, [0.02, y + 0.145, z], undefined, 0.02), ...Array.from({ length: 7 }, (_, i) => b('metal', 0.2, 0.01, 0.012, '#6f7069', [0.02, y + 0.186, z - 0.2 + i * 0.066])), P('metal', cyl(0.026, 0.026, 0.025, 14), RB, [0.05, y + 0.195, z + 0.17]),
    P('matte', cyl(0.13, 0.13, 0.07, 26), '#22282c', [-0.24, y + 0.18, z + 0.02]), P('metal', cyl(0.135, 0.135, 0.008, 26), '#b06a24', [-0.24, y + 0.218, z + 0.02]), P('metal', cyl(0.012, 0.012, 0.03, 8), CH, [-0.24, y + 0.23, z + 0.02]), b('metal', 0.12, 0.1, 0.12, AL, [-0.22, y + 0.08, z + 0.02], undefined, 0.02),
    ...[-0.18, -0.06, 0.06, 0.18].flatMap((k) => [P('matte', cap(0.007, 0.14), '#7a1d16', [0.17, y + 0.12, z + k], [0, 0, 0.7]), P('metal', cyl(0.028, 0.028, 0.16, 12), '#5a4032', [0.19, y - 0.02, z + k], [0, 0, 0.9])]), P('metal', cyl(0.035, 0.035, 0.5, 12), '#4d382c', [0.27, y - 0.07, z], [H, 0, 0]),
    b('metal', 0.62, 0.34, 0.045, '#23262a', [0, y + 0.0, z0 + 0.045], undefined, 0.01), ...Array.from({ length: 12 }, (_, i) => b('metal', 0.58, 0.006, 0.05, '#4a4f55', [0, y - 0.14 + i * 0.025, z0 + 0.047])), b('metal', 0.64, 0.045, 0.06, '#6d6e66', [0, y + 0.18, z0 + 0.045], undefined, 0.012), P('metal', cyl(0.024, 0.024, 0.03, 14), CH, [0.18, y + 0.21, z0 + 0.045]), ...[0, 1, 2, 3].map((i) => b('matte', 0.05, 0.16, 0.008, '#b8932c', [Math.sin(i * H) * 0.09, y + 0.02 + Math.cos(i * H) * 0.09, z0 + 0.12], [0, 0.4, -i * H])), P('metal', cyl(0.035, 0.035, 0.06, 14), IR, [0, y + 0.02, z0 + 0.13], [H, 0, 0]),
    P('matte', torus(0.1, 0.022, 16, 1.8), RB, [0.14, y + 0.11, z0 + 0.15], [0, H, 0.2]), P('matte', torus(0.12, 0.02, 16, 2.2), RB, [-0.2, y + 0.02, z0 + 0.15], [0, H, 0]), P('matte', torus(0.085, 0.009, 24), RB, [0.1, y - 0.02, z - 0.28], [0, 0, 0], [1.4, 1.2, 1]), P('metal', cyl(0.05, 0.05, 0.13, 16), AL, [0.24, y + 0.0, z - 0.2], [H, 0, 0]),
    b('matte', 0.14, 0.16, 0.16, '#cfd3cb', [-0.62, hood - 0.1, z1 - 0.2], undefined, 0.02), P('matte', cyl(0.02, 0.02, 0.02, 12), '#2b5fa0', [-0.62, hood - 0.01, z1 - 0.2]), P('metal', cyl(0.055, 0.055, 0.12, 18), '#1d1e1f', [-0.4, y + 0.14, z1 - 0.07], [H, 0, 0]), P('matte', cap(0.006, 0.6), '#a02a1e', [0.4, y + 0.14, z + 0.06], [H, 0, 0.1]), P('matte', cap(0.006, 0.55), RB, [0.43, y + 0.13, z + 0.04], [H, 0, -0.05])];
}

/** Вм'ятини: зсуває вершини копії за списком dents і перераховує нормалі. aWear: наскільки здерто фарбу. */
const T0 = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), A0 = [0, 0, 0], A1 = [0, 0, 0], A2 = [0, 0, 0];
function shift(D, x, y, z, o) {
  let X = x, Y = y, Z = z, wear = 0;
  for (const [cx, cy, cz, ix, iz, deep, r] of D) {
    const dx = x - cx, dy = y - cy, dz = z - cz, along = dx * ix + dz * iz, lat = dz * ix - dx * iz, L = 0.5 + deep, far = (lat * lat) / (r * r) + (dy * dy) / ((r + 0.3) ** 2) + (along * along) / (L * L); if (far > 4.2) continue; const e = Math.exp(-far) - 0.015;
    const crumple = Math.sin(lat * 13 + dy * 7 + cx * 5) * Math.sin(along * 17 + dy * 11 + cz * 3), k = deep * e * (1 + 0.32 * crumple);
    X += ix * k; Z += iz * k; Y += deep * e * 0.2 * Math.sin(along * 15 + lat * 4) - deep * e * 0.06; wear = Math.max(wear, e * deep * 3.2);
  }
  o[0] = X; o[1] = Y; o[2] = Z; return wear;
}
/** old: попередня зім'ята копія цієї ж деталі, її перезаписуємо. */
function dented(base, D, old) {
  const g = old ?? base.clone(); if (old) for (const k of ['position', 'normal']) { g.attributes[k].array.set(base.attributes[k].array); g.attributes[k].needsUpdate = true; }
  const p = g.attributes.position, n = g.attributes.normal, w = old ? g.attributes.aWear.array.fill(0) : new Float32Array(p.count), E = 0.004;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); w[i] = shift(D, x, y, z, A0); if (!w[i]) continue;
    T0.fromBufferAttribute(n, i); T1.set(Math.abs(T0.y) > 0.8 ? 1 : 0, Math.abs(T0.y) > 0.8 ? 0 : 1, 0).cross(T0).normalize(); T2.crossVectors(T0, T1);
    shift(D, x + T1.x * E, y + T1.y * E, z + T1.z * E, A1); shift(D, x + T2.x * E, y + T2.y * E, z + T2.z * E, A2);
    T1.set(A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]); T2.set(A2[0] - A0[0], A2[1] - A0[1], A2[2] - A0[2]); T1.cross(T2).normalize();
    p.setXYZ(i, A0[0], A0[1], A0[2]); n.setXYZ(i, T1.x, T1.y, T1.z);
  }
  if (old) g.attributes.aWear.needsUpdate = true; else g.setAttribute('aWear', new THREE.BufferAttribute(w, 1)); g.computeBoundingSphere(); return g;
}

const OFF = ['bumperF', 'bumperR', 'hood', 'mirrorL', 'mirrorR'];
export function carModel(v) {
  const G = build(v.type), V = VEHICLES[v.type], root = new THREE.Group(), body = new THREE.Group(), color = PALETTE[Math.floor(v.color * PALETTE.length) % PALETTE.length]; root.rotation.order = 'YXZ'; root.add(body);
  const paint = carPaint(color, 0.16 + (v.color * 13 % 1) * 0.12), M = [...MATS]; M[5] = paint;
  const add = (g, m, sh = true, at = body) => { const q = new THREE.Mesh(g, m); q.castShadow = sh; q.receiveShadow = true; q.userData.base = g; at.add(q); return q; };
  const part = {}, web = Array.from({ length: 8 }, () => new THREE.Vector3()), panes = {}, skin = [];
  for (const [n, g] of Object.entries(G.part)) { // деталі на власних осях, щоб могли відвиснути
    const pivot = new THREE.Group(), q = add(g, M, true, pivot), c = n === 'hood' ? G.hinge : g.boundingBox.getCenter(new THREE.Vector3()).toArray(); if (n.startsWith('bumper')) c[0] = V.wid / 2 - 0.2;
    pivot.position.set(...c); q.position.set(-c[0], -c[1], -c[2]); body.add(pivot); part[n] = pivot; pivot.mesh = q; pivot.home = c; skin.push(q);
  }
  const wind = webMat(web); for (const [n, g] of Object.entries(G.panes)) { const q = panes[n] = add(g, n === 'front' ? wind : glassMat, false); q.renderOrder = 2; skin.push(q); }
  const lamps = [add(G.lampL, lampOff, false), add(G.lampR, lampOff, false)], tail = [add(G.tailL, tailOff, false), add(G.tailR, tailOff, false)]; skin.push(...lamps, ...tail);
  const rim = new THREE.Group(); rim.position.set(...G.rimAt); rim.rotation.x = -0.55; rim.add(new THREE.Mesh(G.rim, MATS)); body.add(rim);
  const holes = new THREE.InstancedMesh(holeGeo, MATS, 24); holes.count = 0; holes.frustumCulled = false; body.add(holes);
  const wheels = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => { const g = new THREE.Group(), q = new THREE.Mesh(G.wheel, MATS); q.castShadow = true; g.position.set(x * V.track / 2, V.wheelR, z * V.base / 2); g.add(q); root.add(g); return g; });
  return { root, body, part, panes, web, lamps, tail, rim, wheels, holes, skin, paint, lampAt: G.lampAt, marks: new Map(), sig: '', bumps: '[]' };
}
const ray = new THREE.Raycaster(), QT = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1);
/** Приводить модель до стану v.wear. Важке робить лише тоді, коли з'явилися нові пошкодження. */
export function applyWear(m, v) {
  const W = v.wear; if (!W) return;
  const bumps = JSON.stringify(W.dents), sig = bumps + JSON.stringify([W.web, W.holes, W.glass, W.off, !!v.att.battery]); if (sig === m.sig) return; m.sig = sig;
  if (bumps !== m.bumps) { m.bumps = bumps; for (const q of m.skin) { const base = q.userData.base, old = q.geometry === base ? null : q.geometry; if (W.dents.length) q.geometry = dented(base, W.dents, old); else { old?.dispose(); q.geometry = base; } } }
  for (const n of OFF) { const q = m.part[n]; if (!q) continue; const s = W.off[n] ?? 0; q.visible = s < 2; q.rotation.set(n === 'hood' && s ? 0.3 : 0, n === 'hood' && s ? 0.03 : 0, n.startsWith('bumper') && s ? 0.13 : 0); }
  if (m.part.battery) m.part.battery.visible = !!v.att.battery;
  W.web.concat(Array(8).fill([0, 0, 0])).slice(0, 8).forEach((h, i) => m.web[i].set(...h));
  for (const [n, q] of Object.entries(m.panes)) if (n !== 'front' || W.glass.front) q.material = W.glass[n] ? shardMat : glassMat; else q.material = m.wind ??= q.material;
  // Сліди куль кладемо на справжню поверхню кузова
  let k = 0; const target = m.part.body.mesh, was = target.matrixWorld.clone(); target.matrixWorld.identity();
  const marks = new Map(); for (const h0 of W.holes) { const [x, y, z, sx, sz] = h0, key = h0.join(), ready = m.marks.get(key); if (ready) { marks.set(key, ready); m.holes.setMatrixAt(k++, ready); continue; } ray.set(T0.set(x + sx * 0.25, y, z + sz * 0.25), T1.set(-sx, 0, -sz)); ray.far = 0.8; const h = ray.intersectObject(target, false)[0]; if (!h) continue; const at = new THREE.Matrix4().compose(h.point, QT.setFromUnitVectors(FWD, h.face.normal), ONE); marks.set(key, at); m.holes.setMatrixAt(k++, at); }
  m.marks = marks;
  target.matrixWorld.copy(was); m.holes.count = k; m.holes.instanceMatrix.needsUpdate = true;
}

export class CarView {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.light = new THREE.SpotLight('#fff0cc', 0, 90, 0.52, 0.6, 0.7); scene.add(this.light, this.light.target); for (const t of Object.keys(VEHICLES)) build(t); }
  update(world, cam, dt, pos = null, mineUid = null, inside = false) {
    let lit = null, best = 80;
    for (const v of world.vehicles) {
      let m = this.map.get(v.uid); if (m && m.type !== v.type) { this.drop(m); m = null; }
      if (!m) { m = carModel(v); m.type = v.type; this.map.set(v.uid, m); this.scene.add(m.root); }
      const d = Math.hypot(v.x - cam.x, v.z - cam.z); m.root.visible = d < 260; if (!m.root.visible) continue;
      const V = VEHICLES[v.type], mine = v.uid === mineUid, P0 = mine && pos ? pos : v, W = v.wear; applyWear(m, v);
      m.root.position.set(P0.x, P0.y, P0.z); m.root.rotation.set(v.pitch, v.yaw, v.roll);
      m.body.position.y = v.driver !== null && v.fuel > 0 ? Math.sin(performance.now() * 0.09) * 0.0016 : 0; // дрижання двигуна
      for (const [n, q] of Object.entries(m.panes)) q.visible = !(mine && inside) || !!W.glass[n] || (n === 'front' && W.web.length > 0); // з місця водія видно лише тріщини й уламки
      if (W.off.hood === 1) m.part.hood.rotation.x = 0.27 + Math.min(0.12, Math.abs(v.speed) * 0.008) + Math.sin(performance.now() * 0.02) * Math.min(0.03, Math.abs(v.speed) * 0.003);
      for (const [n, k] of [['bumperF', 1], ['bumperR', -1]]) if (W.off[n] === 1) m.part[n].rotation.z = 0.13 + Math.sin(performance.now() * 0.013 * k) * Math.min(0.04, Math.abs(v.speed) * 0.004);
      m.wheels.forEach((w, i) => { const t = v.att[`wheel${i + 1}`]; w.visible = !!t; w.position.y = V.wheelR + Math.max(-0.085, Math.min(0.13, v.susp?.[i] ?? 0)) - (t?.flat ? 0.065 : 0); w.rotation.set(i > 1 && v.locked ? 0 : -v.spin, 0, t?.flat ? 0.05 * (i % 2 ? 1 : -1) : 0); w.rotation.order = 'YZX'; if (i < 2) w.rotation.y = -v.steer; });
      m.rim.rotation.z = -v.steer * 2.6; m.lamps.forEach((q, i) => { q.material = W.off[i ? 'lampR' : 'lampL'] ? lampDead : v.lights ? lampOn : lampOff; }); m.tail.forEach((q, i) => { q.material = W.off[i ? 'tailR' : 'tailL'] ? lampDead : v.lights || (mine && v.throttle < 0) ? tailOn : tailOff; });
      m.beam = v.lights ? (W.off.lampL ? 0 : 1) + (W.off.lampR ? 0 : 1) : 0; m.beamX = m.beam === 1 ? (W.off.lampL ? 0.6 : -0.6) : 0;
      if (m.beam && d < best) { best = mine ? -1 : d; lit = m; }
    }
    this.light.intensity = lit ? 17 * lit.beam : 0; if (lit) { lit.root.updateMatrixWorld(); this.light.position.copy(lit.root.localToWorld(new THREE.Vector3(lit.beamX, lit.lampAt[1] + 0.05, lit.lampAt[2] - 0.05))); this.light.target.position.copy(lit.root.localToWorld(new THREE.Vector3(lit.beamX, lit.lampAt[1] - 1.1, lit.lampAt[2] - 16))); }
  }
  /** Копія деталі для уламка, що відлетів: геометрія з центром у нулі та її матеріали. */
  scrap(uid, name) { const m = this.map.get(uid), q = m?.part[name]?.mesh; if (!q) return null; const g = q.geometry.clone().center(); return { geo: g, mat: q.material }; }
  drop(m) { this.scene.remove(m.root); for (const q of m.skin) if (q.geometry !== q.userData.base) q.geometry.dispose(); m.paint.dispose(); }
  get(uid) { return this.map.get(uid); }
  clear() { for (const m of this.map.values()) this.drop(m); this.map.clear(); }
}
/** Іржавий кістяк для декорацій. */
export const wreckGeo = () => { const g = build('volga').part.body.clone(); g.translate(0, -0.2, 0); return g; };
export const wreckMats = () => { const M = [...MATS]; M[5] = carPaint('#6e6a5c', 0.62); return M; };
export { itemGeo };
