import { levels, setLevel, steady } from './lod.js';
import { airAt } from '../sim/season.js';
import * as THREE from 'three';
import { ITEMS } from '../sim/items.js';
import { LEAVES, inside as inside_, seatsOf, sitter, spotOf } from '../sim/seats.js';
import { DRIVE, PORTS, RIM, VEHICLES, live, slotsOf, travel } from '../sim/vehicles.js';
import { BODY_MATS, MATS, detailed, P, ball, box, cap, carPaint, cyl, lathe, merge, profile, torus } from './parts.js';
import { bead, clamp, grid, loft, mix, oval, rect, round, shell, skin, sweep, trace, wall } from './carbody.js';
import { SPEC, carColor } from './carspecs.js';
import { topPaint } from './airbrush.js';
import { lookOf } from '../sim/paints.js';
import { itemGeo, itemKey, itemModel } from './items3d.js';
import { bayOf, chairsOf, isChair } from '../sim/chairs.js';
import { PARTSPOTS } from '../sim/partspots.js';
import { GUNRACKS, RACKS, bedSpares, placesOf, rackFits } from '../sim/racks.js';
import { Driver } from './driver.js';
import { boarding } from './boarding.js';
import { TRIMS, fitOut, wheelGeo } from './cabin3d.js';
import { Gauges, idleMats } from './gauges.js';
import { letters } from './props3d.js';
import { CampRoom, buildHouse, roomPlan } from './camper3d.js';
import { buildApc } from './apc3d.js';

const H = Math.PI / 2, CH = '#b9bbb8', DK = '#1c1d1e', IN = '#3a332a';
const b = (m, w, h, d, c, p, r, bev = 0.012) => P(m, box(w, h, d, Math.min(bev, w / 2.1, h / 2.1, d / 2.1)), c, p, r);
const arch = (zc, r, y0, R, n = 20) => { const a0 = Math.asin(Math.max(-1, (y0 - r) / R)); return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (Math.PI - 2 * a0) * i / n; return [zc + Math.cos(a) * R, r + Math.sin(a) * R]; }); };
const slab = (m, z0, y0, z1, y1, w, t, c) => P(m, box(w, Math.hypot(z1 - z0, y1 - y0), t), c, [0, (y0 + y1) / 2, (z0 + z1) / 2], [Math.atan2(z1 - z0, y1 - y0), 0, 0]);
/** Шибка: uv від краю до краю, щоб шейдер знав, де рама. */
const pane = (g, side) => { g.computeBoundingBox(); const a = side === 'front' || side === 'rear' ? 'x' : 'z', { min, max } = g.boundingBox, p = g.attributes.position, u = g.attributes.uv, get = a === 'x' ? (i) => p.getX(i) : (i) => p.getZ(i); for (let i = 0; i < p.count; i++) u.setXY(i, (get(i) - min[a]) / (max[a] - min[a]), (p.getY(i) - min.y) / (max.y - min.y)); g.userData.part = side; return g; };
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)), flipX = (l) => l.map(([x, y]) => [-x, y]);
const cache = {}, RUB = '#121313', TRIM = '#4a4034';

/** Колесо за стилем: штамп з ковпаком, проста шина чи литий диск. Вісь обертання вздовж x. */
function wheelOf(style, r, w) {
  const t = w / 2, q = r * (style === 'alloy' ? 0.67 : style === 'raid' ? 0.56 : 0.63), out = [], both = (f) => [-1, 1].flatMap(f), ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2)).flat();
  const tread = [-0.62, -0.2, 0.2, 0.62].flatMap((k) => [[r, t * (k - 0.05)], [r - 0.008, t * (k - 0.035)], [r - 0.008, t * (k + 0.035)], [r, t * (k + 0.05)]]);
  out.push(P('matte', lathe([[q, -t * 0.78], [q * 1.06, -t * 0.93], [mix(q, r, 0.5), -t * 1.02], [r * 0.955, -t * 0.93], [r * 0.99, -t * 0.8], ...tread, [r * 0.99, t * 0.8], [r * 0.955, t * 0.93], [mix(q, r, 0.5), t * 1.02], [q * 1.06, t * 0.93], [q, t * 0.78]], 44), '#1b1b1a', [0, 0, 0], [0, 0, H]));
  out.push(P('metal', lathe([[q * 0.94, -t * 0.5], [q * 0.97, -t * 0.82], [q * 1.03, -t * 0.88], [q * 1.03, -t * 0.8], [q * 0.98, -t * 0.4], [q * 0.98, t * 0.4], [q * 1.03, t * 0.8], [q * 1.03, t * 0.88], [q * 0.97, t * 0.82], [q * 0.94, t * 0.5]], 40), style === 'race' || style === 'trek' ? '#3a3d40' : style === 'raid' ? '#e4571b' : '#b4b5b0', [0, 0, 0], [0, 0, H]), P('metal', lathe([[q * 0.93, t * 0.5], [q * 0.9, 0], [q * 0.93, -t * 0.5]], 32), '#4a4b49', [0, 0, 0], [0, 0, H]));
  if (style === 'alloy') { // п'ять подвійних спиць, за ними гальмівний диск
    out.push(P('metal', cyl(q * 0.7, q * 0.7, w * 0.12, 32), '#5d5a55', [0, 0, 0], [0, 0, H]), P('metal', cyl(q * 0.27, q * 0.27, w * 0.72, 24), '#b9bbb8', [0, 0, 0], [0, 0, H]));
    out.push(...both((s) => ring(5, (a) => [-0.13, 0.13].map((d) => P('metal', box(w * 0.1, q * 0.84, q * 0.135, 0.008), '#b9bbb8', [s * t * 0.7, Math.cos(a + d * 0.8) * q * 0.56, Math.sin(a + d * 0.8) * q * 0.56], [a + d * 1.5, 0, 0]))).concat(ring(5, (a) => P('metal', cyl(0.009, 0.009, 0.012, 6), '#55564f', [s * t * 0.76, Math.cos(a + 0.63) * q * 0.17, Math.sin(a + 0.63) * q * 0.17], [0, 0, H])), P('metal', cyl(q * 0.1, q * 0.1, 0.008, 18), '#2c2d2f', [s * t * 0.76, 0, 0], [0, 0, H]))));
    return out;
  }
  const chrome = style === 'cap';
  if (style === 'steel' || style === 'offroad' || style === 'beadlock' || style === 'race' || style === 'trek' || style === 'raid') out.push(...ring(28, (a) => [-1, 1].map((s) => P('matte', new THREE.BoxGeometry(w * 0.44, 0.02, r * 0.13), '#141413', [s * w * 0.25, Math.cos(a + s * 0.055) * (r - 0.006), Math.sin(a + s * 0.055) * (r - 0.006)], [a + s * 0.055, s * 0.32, 0])))); // ґрунтозачепи
  if (style === 'race') { // темне лиття: шість пар тонких спиць, за ними диск і супорт
    out.push(P('metal', cyl(q * 0.72, q * 0.72, w * 0.1, 32), '#5a5753', [0, 0, 0], [0, 0, H]), P('metal', cyl(q * 0.24, q * 0.24, w * 0.76, 24), '#26282a', [0, 0, 0], [0, 0, H]), P('metal', box(w * 0.3, q * 0.4, q * 0.24, 0.01), '#a5281c', [0, q * 0.5, q * 0.3], [0.5, 0, 0]));
    out.push(...both((s) => [P('metal', lathe([[q * 0.88, 0.7], [q * 0.9, 0.86], [q * 1.02, 0.88], [q * 1.02, 0.76]].map(([x, y]) => [x, y * t]), 40), '#34373a', [0, 0, 0], [0, 0, -s * H]), ...ring(6, (a) => [-1, 1].flatMap((d) => [P('metal', box(w * 0.11, q * 0.72, q * 0.095, 0.008), '#2d3033', [s * t * 0.72, Math.cos(a + d * 0.17) * q * 0.58, Math.sin(a + d * 0.17) * q * 0.58], [a + d * 0.29, 0, 0]), P('metal', box(w * 0.02, q * 0.62, q * 0.03, 0.003), '#6b7175', [s * t * 0.845, Math.cos(a + d * 0.17) * q * 0.6, Math.sin(a + d * 0.17) * q * 0.6], [a + d * 0.29, 0, 0])])), ...ring(6, (a) => P('metal', cyl(0.009, 0.009, 0.014, 6), '#8d9194', [s * t * 0.8, Math.cos(a + 0.52) * q * 0.16, Math.sin(a + 0.52) * q * 0.16], [0, 0, H]))]));
    return out;
  }
  if (style === 'trek') { // графітове лиття на вісім широких спиць
    out.push(P('metal', cyl(q * 0.7, q * 0.7, w * 0.1, 32), '#5a5753', [0, 0, 0], [0, 0, H]), P('metal', cyl(q * 0.26, q * 0.26, w * 0.74, 24), '#2a2c2e', [0, 0, 0], [0, 0, H]));
    out.push(...both((s) => [P('metal', lathe([[q * 0.88, 0.7], [q * 0.9, 0.86], [q * 1.03, 0.88], [q * 1.03, 0.76]].map(([x, y]) => [x, y * t]), 40), '#5b6063', [0, 0, 0], [0, 0, -s * H]), ...ring(8, (a) => [P('metal', box(w * 0.12, q * 0.72, q * 0.2, 0.012), '#34383b', [s * t * 0.72, Math.cos(a) * q * 0.58, Math.sin(a) * q * 0.58], [a, 0, 0]), P('metal', cyl(0.008, 0.008, 0.012, 6), '#9a9d9a', [s * t * 0.86, Math.cos(a) * q * 0.86, Math.sin(a) * q * 0.86], [0, 0, H])]), P('metal', cyl(q * 0.13, q * 0.15, w * 0.1, 22), '#17191a', [s * t * 0.8, 0, 0], [0, 0, -s * H]), ...ring(6, (a) => P('metal', cyl(0.009, 0.009, 0.014, 6), '#8d9194', [s * t * 0.77, Math.cos(a) * q * 0.2, Math.sin(a) * q * 0.2], [0, 0, H]))]));
    return out;
  }
  if (style === 'raid') { // яскравий диск на вісім здвоєних променів, кільце на болтах, за ним диск гальма
    const HOT = '#e4571b'; out.push(P('metal', cyl(q * 0.74, q * 0.74, w * 0.1, 32), '#5a5753', [0, 0, 0], [0, 0, H]), P('metal', cyl(q * 0.26, q * 0.26, w * 0.7, 24), '#26282a', [0, 0, 0], [0, 0, H]));
    out.push(...both((s) => [P('metal', lathe([[q * 0.86, 0.62], [q * 0.88, 0.84], [q * 1.05, 0.88], [q * 1.05, 0.74]].map(([x, y]) => [x, y * t]), 44), HOT, [0, 0, 0], [0, 0, -s * H]), ...ring(24, (a) => P('metal', cyl(0.007, 0.007, 0.01, 6), '#d5d8d6', [s * t * 0.89, Math.cos(a) * q * 0.965, Math.sin(a) * q * 0.965], [0, 0, H])), ...ring(8, (a) => [-1, 1].map((e) => P('metal', box(w * 0.1, q * 0.7, q * 0.09, 0.008), HOT, [s * t * 0.64, Math.cos(a + e * 0.12) * q * 0.56, Math.sin(a + e * 0.12) * q * 0.56], [a + e * 0.2, 0, 0]))), P('metal', cyl(q * 0.2, q * 0.24, w * 0.12, 24), '#1c1e20', [s * t * 0.68, 0, 0], [0, 0, -s * H]), P('metal', cyl(q * 0.09, q * 0.09, w * 0.14, 6), '#c9a24a', [s * t * 0.74, 0, 0], [0, 0, H])]));
    return out;
  }
  if (style === 'beadlock') { // темний диск на шість лап і кільце, що тримає борт шини на болтах
    out.push(P('metal', cyl(q * 0.66, q * 0.66, w * 0.12, 32), '#4d4a46', [0, 0, 0], [0, 0, H]), P('metal', cyl(q * 0.3, q * 0.3, w * 0.78, 24), '#2c2e30', [0, 0, 0], [0, 0, H]));
    out.push(...both((s) => [P('metal', lathe([[q * 0.9, 0.74], [q * 0.9, 0.86], [q * 1.05, 0.88], [q * 1.05, 0.76]].map(([x, y]) => [x, y * t]), 40), '#7d8184', [0, 0, 0], [0, 0, -s * H]), ...ring(24, (a) => P('metal', cyl(0.007, 0.007, 0.01, 6), '#c9ccc9', [s * t * 0.89, Math.cos(a) * q * 0.975, Math.sin(a) * q * 0.975], [0, 0, H])), ...ring(6, (a) => P('metal', box(w * 0.12, q * 0.74, q * 0.24, 0.012), '#2f3234', [s * t * 0.72, Math.cos(a) * q * 0.58, Math.sin(a) * q * 0.58], [a, 0, 0])), ...ring(6, (a) => P('metal', box(w * 0.04, q * 0.5, q * 0.07, 0.006), '#8d9194', [s * t * 0.86, Math.cos(a) * q * 0.62, Math.sin(a) * q * 0.62], [a, 0, 0])), ...ring(6, (a) => P('metal', cyl(0.009, 0.009, 0.014, 6), '#9a9d9a', [s * t * 0.8, Math.cos(a + 0.52) * q * 0.2, Math.sin(a + 0.52) * q * 0.2], [0, 0, H]))]));
    return out;
  }
  out.push(...both((s) => [P('metal', lathe([[0.001, 0.5], [q * 0.3, 0.5], [q * 0.42, 0.34], [q * 0.62, 0.42], [q * 0.8, 0.62], [q * 0.95, 0.5]].map(([x, y]) => [x, y * t * 1.05]), 36), '#a4a59e', [0, 0, 0], [0, 0, -s * H]), P('metal', lathe([[q * 0.3, 0.52], [q * 0.42, 0.36], [q * 0.62, 0.44], [q * 0.8, 0.64]].map(([x, y]) => [x, y * t * 1.05]).reverse(), 36), '#a4a59e', [0, 0, 0], [0, 0, -s * H]),
    ...ring(chrome ? 10 : 12, (a) => P('matte', cyl(q * 0.055, q * 0.055, 0.01, 12), '#0c0c0c', [s * t * 0.56, Math.cos(a) * q * 0.7, Math.sin(a) * q * 0.7], [0, 0, H], [chrome ? 1 : 1.6, 1, 1])), ...(chrome ? [P('metal', ball(q * 0.56, 4), '#d2d4d1', [s * t * 0.5, 0, 0], [0, 0, 0], [0.32, 1, 1]), P('metal', torus(q * 0.55, 0.006, 32), '#8f918d', [s * t * 0.56, 0, 0], [0, H, 0]), P('metal', cyl(q * 0.16, q * 0.16, 0.012, 20), '#7a1d16', [s * (t * 0.5 + q * 0.18), 0, 0], [0, 0, H])] : [P('metal', ball(q * 0.24, 3), '#8b8d89', [s * t * 0.52, 0, 0], [0, 0, 0], [0.6, 1, 1]), ...ring(4, (a) => P('metal', cyl(0.009, 0.009, 0.016, 6), '#6b6c66', [s * t * 0.56, Math.cos(a + 0.4) * q * 0.34, Math.sin(a + 0.4) * q * 0.34], [0, 0, H]))])]));
  return out;
}

/** Лебідка в бампері: щоки приварені до нього, між ними барабан із тросом, спереду ролики й гак. zb: перед бампера, y: вісь барабана. */
const winchOf = (zb, y) => { const z = zb - 0.075; return [b('metal', 0.6, 0.014, 0.2, '#1c1d1f', [0, y - 0.066, zb - 0.05], undefined, 0.004), ...[-1, 1].flatMap((s) => [b('metal', 0.014, 0.135, 0.2, '#1c1d1f', [s * 0.3, y, zb - 0.05], undefined, 0.004), P('metal', cyl(0.056, 0.056, 0.115, 20), s < 0 ? '#2a2c2e' : '#34373a', [s * 0.235, y, z], [0, 0, H]), P('metal', torus(0.057, 0.005, 20), '#0f1011', [s * 0.18, y, z], [0, H, 0]), P('metal', cyl(0.012, 0.012, 0.1, 10), '#c3c7c8', [s * 0.09, y, zb - 0.155])]), P('metal', cyl(0.036, 0.036, 0.36, 18), '#8f9496', [0, y, z], [0, 0, H]), ...span(-0.155, 0.155, 13).map((x) => P('metal', torus(0.039, 0.007, 16), '#a7acad', [x, y, z], [0, H, 0])), ...[-0.045, 0.045].map((d) => P('metal', cyl(0.009, 0.009, 0.2, 10), '#c3c7c8', [0, y + d, zb - 0.155], [0, 0, H])), P('metal', torus(0.028, 0.008, 16), '#b04a2a', [0, y - 0.012, zb - 0.185], [0.4, 0, 0])]; };
function build(type) {
  if (cache[type]) return cache[type]; if (SPEC[type].plates) { const V = VEHICLES[type], S = { ...SPEC[type], belt: V.belt }; cache[type] = buildApc(type, { V, S, fitOut, wheelOf, wheelGeo, pane, mirrors: {}, chassis: undercarriage(type, V, S, 1.3, S.sill) }); check(type, cache[type].ports); return cache[type]; }
  const V = VEHICLES[type], S = { ...SPEC[type], belt: VEHICLES[type].belt }, B = shell(S, V), { c, L, U, hw, ax, r, A } = B, w = V.wid, out = [], glass = [], SIDES = [-1, 1];
  const LID = S.F < 0 && V.rear ? 'trunk' : 'hood', BACK = V.rear ? 'hood' : 'trunk'; // що відкривається спереду й ззаду
  const GRIT = S.wheel === 'offroad' || S.wheel === 'beadlock' || S.wheel === 'race' || S.wheel === 'trek' || S.wheel === 'raid';
  const ports = {}, mirrors = {}; let zone = 'body'; const add = (...l) => { for (const g of l) { g.userData.part = zone; out.push(g); } }, to = (part, ...l) => { for (const g of l) { g.userData.part = part; out.push(g); } };
  const gwAt = (y, z) => S.bowG * (c.gw(y) / hw) ** 2, zf = (y) => c.front(y) + gwAt(y), zr = (y) => c.rear(y) - gwAt(y) * 0.6, yRoof = S.gw.at(-1)[0], y0 = S.front[0][0], roofY = Math.max(...S.roof.map((q) => q[1])) + S.crownR; // y0: де кабіна виростає з кузова
  const wt = c.front(yRoof), rt = c.rear(yRoof), ws = c.front(S.belt), rb = c.rear(S.belt), hr = c.front(c.top(ws)) - 0.045, open = !!V.hood, base = open ? hr : S.F + 0.24, CR = S.chrome ? CH : DK;
  const cabEdge = S.bed ? S.bed[0] : S.R;

  // ---------- низ кузова: борти, верх плечей, передок, корма ----------
  const e = 0.3 * S.rc, sideTop = (z) => c.top(z) - 0.22 * S.rs, nz = (y) => S.F + c.nose(y) + S.bow + e, tz = (y) => S.R - c.tail(y) - S.bow - e, ys = span(S.sill, 1, 6).map((t, i) => i / 6);
  // Стовпчики борту: рівномірно вздовж кузова, густіше над колесами, де низ іде по арці
  const a0 = Math.asin(clamp((r - S.sill) / A, -1, 1)), foot = (z) => { let y = S.sill; for (const k of [-ax, ax]) { const d = A * A - (z - k) ** 2; if (d > 0) y = Math.max(y, r + Math.sqrt(d)); } return y; };
  const arcs = [-ax, ax].map((k) => span(Math.PI + a0, -a0, 16).map((t) => [k + Math.cos(t) * A, Math.max(S.sill, r + Math.sin(t) * A)])), run = (a, q) => span(a, q, Math.max(2, Math.ceil((q - a) / 0.11))).slice(1, -1).map((z) => [z, foot(z)]);
  const zl = nz(0.6), zr1 = tz(0.6), cols = [[zl, S.sill], ...run(zl, arcs[0][0][0]), ...arcs[0], ...run(arcs[0].at(-1)[0], arcs[1][0][0]), ...arcs[1], ...run(arcs[1].at(-1)[0], zr1), [zr1, S.sill]].map(([z, y]) => [z, y, sideTop(z)]), sideLine = grid(cols, r + A + 0.012, (i, y) => (i === 0 ? nz(y) - zl : i === cols.length - 1 ? tz(y) - zr1 : 0));
  const lineTop = (z) => Math.min(S.belt - 0.03, c.top(z) - S.rs - 0.035), lineEnd = Math.min(rb, cabEdge) - 0.06; // не вище за сам борт: інакше обшивка вивертається всередину салону
  const liner = [...span(lineTop(base + 0.02), S.sill, 3).map((y) => [base + 0.02, y]).reverse(), ...span(base + 0.02, lineEnd, 14).slice(1).map((z) => [z, lineTop(z)]), [lineEnd, S.sill], ...(ax + A < rb ? arch(ax, r, S.sill, A + 0.02) : []), ...(-ax - A > base ? arch(-ax, r, S.sill, A + 0.02) : [])];
  const zN = S.F + S.rc * 0.3, wN = (y) => B.wide(y, zN) - 0.01 * S.rc, wT = (y) => B.wide(y, S.R - S.rc * 0.3) - 0.01 * S.rc, yN = c.top(S.F + S.rs) - 0.15 * S.rs, yT = c.top(S.R - S.rs) - 0.15 * S.rs;
  const face = (wide, y1, y00, crown, half) => { const l = ys.map((t) => { const y = mix(y00, y1, t); return [wide(y), y]; }), k = l.at(-1)[0], e2 = (k / half) ** 2; return [...l, ...span(k, -k, 12).slice(1, -1).map((x) => [x, y1 + crown * (e2 - (x / half) ** 2)]), ...flipX(l).reverse()]; };
  const LP = S.lamp, lampPoly = (s) => { const q = LP.r ? rect(LP.x, LP.y, LP.w, LP.h, LP.r) : oval(LP.x, LP.y, LP.w, LP.h, 28, LP.p ?? 2); return q.map(([x, y]) => [s * x, y + (LP.tilt ?? 0) * (x - LP.x)]); }, GR = S.grille, gr = S.race ? round([[-1, 0.28], [-0.84, 1], [0.84, 1], [1, 0.28], [0.86, -1], [-0.86, -1]].map(([x, y]) => [x * GR.w / 2, GR.y + y * GR.h / 2]), 0.045) : rect(GR.x, GR.y, GR.w, GR.h, GR.r ?? 0.015);
  for (const s of SIDES) { add(skin(L.side(s), sideLine)); add(skin(L.side(s), liner, [], { color: TRIM, m: 'matte', off: -0.05, flip: true, tol: 0.006 })); }
  add(skin(L.front, face(wN, yN, S.sill, S.crown, hw), [lampPoly(-1), lampPoly(1), gr]), skin(L.rear, face(wT, yT, S.sill, S.crown, hw)));
  const corner = (d, R) => (d >= R ? 0 : R - Math.sqrt(Math.max(0, R * R - (R - Math.max(0, d)) ** 2))); // наскільки кут радіуса R зрізає край на глибині d
  const yA = c.top(S.F), yB = c.top(S.R), wTop = (z) => B.wide(c.top(z) - S.rs * 0.6, z) - 0.15 * S.rs - corner(Math.min(z - S.F - c.nose(yA), S.R - c.tail(yB) - z) - S.bow * 0.7 + 0.35 * S.rc, S.rc);
  /** Контур верху: боки за w(z), передній і задній краї вигнуті, як ніс і корма. */
  const cap2 = (a, q, w, f0, f1, half) => { const xa = w(a), xq = w(q), n = 26, r0 = span(a, q, n).map((z) => [w(z), z]), F = span(-xa, xa, 14).slice(1, -1).map((x) => [x, a + f0 * ((x / half) ** 2 - (xa / half) ** 2)]), K = span(xq, -xq, 14).slice(1, -1).map((x) => [x, q - f1 * ((x / half) ** 2 - (xq / half) ** 2)]); return [...F, ...r0, ...K, ...flipX(r0).reverse()]; };
  const zA = S.F + c.nose(yA) + 0.15 * S.rs + S.bow * 0.75, zB = S.R - c.tail(yB) - 0.15 * S.rs - S.bow * 0.75, cut = [];
  const inX = () => c.gw(S.belt) - 0.05, hf = S.F + (S.hoodF ?? 0), hx = (z) => c.plan(z) - S.hoodIn - Math.max(0, S.F + S.rc + 0.05 - z) * 0.35, back = (x, d) => hr + d + S.bowG * (x / hw) ** 2, lidLine = (d) => { const l = span(hf - d + S.bow * 0, hr, 14).map((z) => [hx(z) + d, z]), k = hx(hr) + d; return round([...flipX(l).slice(0, -1).reverse(), ...l.slice(0, -1), ...span(k, -k, 8).map((x) => [x, back(x, d)])].map((p) => [...p, 0]), 0); };
  // Капот повторює вигин носа: передній край зсунуто назад на краях
  const bowed = (l) => l.map(([x, z]) => [x, z + (z < hf + 0.5 ? S.bow * (x / hw) ** 2 * clamp((hf + 0.5 - z) / 0.5) : 0)]);
  const zc0 = Math.max(ws, S.F + 0.1) + 0.025, zc1 = Math.min(rb, S.R - 0.06) - 0.07; const kb = Math.min(inX(), wTop(zc1 - 0.05) - 0.03); cut.push([[-inX(), zc0 + gwAt(S.belt)], [0, zc0], [inX(), zc0 + gwAt(S.belt)], [inX(), zc1 - 0.4], [kb, zc1 - 0.05], [-kb, zc1 - 0.05], [-inX(), zc1 - 0.4]]);
  if (open) cut.push(bowed(lidLine(0.004)));
  if (S.bed) { // верх лише до кузова; далі борти й задня ляда мають власну товщину: від внутрішньої стінки через полицю до зовнішнього боку
    const [a, q] = S.bed, k = hw - (S.raid ? 0.27 : 0.18), xq = wTop(q), ek = (wT(yT) / hw) ** 2, lip = (p) => [[p[0], p[1] - 0.05, p[2], ...p.slice(3)], p]; add(skin(L.top, cap2(zA, a, wTop, S.bow, 0, hw), cut));
    for (const s of SIDES) add(loft(span(a - 0.01, q, 18).map((z) => [...lip(L.top(s * k, z)), ...span(k, wTop(z), 7).slice(1).map((x) => L.top(s * x, z)), L.side(s)(z, sideTop(z)), L.side(s)(z, sideTop(z) - 0.02)])));
    add(loft(span(-xq, xq, 26).map((x) => { const ze = Math.max(q + 0.01, zB - S.bow * ((x / hw) ** 2 - (xq / hw) ** 2) - S.bow * (xq / hw) ** 2), y = yT + S.crown * (ek - (x / hw) ** 2); return [...lip(L.top(x, q - 0.012)), ...span(q - 0.012, ze, 6).slice(1).map((z) => L.top(x, z)), L.rear(x, y), L.rear(x, y - 0.02)]; })));
    if (!S.raid) for (const s of SIDES) { // кут між бортом і лядою накриває пластиковий ковпак із загнутими донизу краями
      const top = c.top(q) + 0.012, pts = round([[k - 0.035, q - 0.17, 0], [wTop(q - 0.17) + 0.012, q - 0.17, 0], [wTop(q - 0.05) + 0.004, zB + 0.012, Math.min(0.09, S.rc * 0.5)], [k - 0.12, zB + 0.03, 0], [k - 0.12, q - 0.035, 0], [k - 0.035, q - 0.035, 0.03]], 0.02), shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(s * x, -z)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 6 }); g.rotateX(-H).translate(0, top - 0.075, 0); add(P('matte', g, '#1b1c1d', [0, 0, 0]));
    }
  } else add(skin(L.top, cap2(zA, zB, wTop, S.bow, S.bow, hw), cut));

  // ---------- кабіна: боковини з вікнами, рамки скла, дах ----------
  const yt = (z) => c.roof(z) - 0.24 * S.rr, g = 0.2 * S.rg, yF = c.roof(wt) - 0.02, yR = c.roof(rt) - 0.02, cf = span(y0, yF, 6).map((y) => [zf(y) + g, Math.min(y, yt(zf(y) + g))]), cr = span(y0, yR, 6).map((y) => [zr(y) - g, Math.min(y, yt(zr(y) - g))]).reverse();
  const cabin = [...cf, ...span(cf.at(-1)[0], cr[0][0], 16).slice(1, -1).map((z) => [z, yt(z)]), ...cr], sash = S.belt + 0.035, header = (z) => c.roof(z) - S.head;
  const windows = S.glass.map(([a, q]) => { // межі вікна: підвіконня, стійки, край даху
    const L0 = (y) => Math.max(a, zf(y) + S.rg * 0.5 + 0.055), R0 = (y) => Math.min(q, zr(y) - S.rg * 0.5 - 0.06), tl = L0(header(L0(yRoof - 0.1))), tr = R0(header(R0(yRoof - 0.1))), sharp = 0.035;
    const lefty = L0(sash) !== a || tl !== a, mids = span(tl, tr, 6).slice(1, -1).map((z) => [z, header(z), 0]); return round([[L0(sash), sash], ...(lefty ? [[L0(mix(sash, header(tl), 0.5)), mix(sash, header(tl), 0.5), 0]] : []), [tl, header(tl)], ...mids, [tr, header(tr)], [R0(mix(sash, header(tr), 0.5)), mix(sash, header(tr), 0.5), 0], [R0(sash), sash]], sharp);
  });
  const seal = (map, poly, wd = 0.02) => bead(trace(map, poly, { closed: true, step: 0.06 }), wd, 0.006, S.chrome ? '#b9bbb8' : RUB, S.chrome ? 'metal' : 'matte', { closed: true }), reveal = (map, poly) => wall(trace(map, poly, { closed: true, step: 0.09 }), 0, -0.032, RUB);
  /** Обшивка йде рівно за бортом: на ребрі даху (і стійок, де воно гостре) бере напрям із плаского місця поруч, інакше її край мнеться. */
  const even = (M) => (z, y) => { const y1 = Math.min(y, yt(z) - S.rr * 0.9 - 0.01), k = S.rg < 0.06 ? S.rg + 0.03 : 0, a = zf(y1) + k, q = zr(y1) - k, n = M(k && a < q ? clamp(z, a, q) : z, y1); return [...M(z, y).slice(0, 3), ...n.slice(3)]; };
  for (const s of SIDES) {
    const M = U.side(s); const tent = S.tent ? [{ color: S.tent, m: 'matte' }] : []; add(skin(M, cabin, windows, ...tent), skin(even(M), cabin, windows, { color: '#6d6552', m: 'matte', off: -0.032, flip: true, tol: 0.006 }));
    for (const q of windows) { glass.push(pane(skin(M, q, [], { color: '#c5d6d4', m: 'glass', off: -0.009, tol: 0.003 }), s < 0 ? 'left' : 'right')); add(seal(M, q), reveal(M, q)); }
  }
  const stay = (g) => { g.userData.stay = true; return g; }; // стеля й рамки скла лишаються на кузові, двері їх із собою не забирають
  const frame = (map, rows, yTop, side) => {
    const half = (y) => c.gw(y) - 0.2 * S.rg, line = face(half, yTop, y0, S.crownR, S.gw.at(-1)[1]), m = S.rg * 0.55 + 0.055, a = S.belt + 0.035, q = yTop - rows, win = round([[c.gw(a) - m, a], [c.gw((a + q) / 2) - m, (a + q) / 2, 0], [c.gw(q) - m, q], [m - c.gw(q), q], [m - c.gw((a + q) / 2), (a + q) / 2, 0], [m - c.gw(a), a]], 0.045);
    add(skin(map, line, [win], ...(S.tent && side === 'rear' ? [{ color: S.tent, m: 'matte' }] : [])), stay(skin(map, line, [win], { color: '#6d6552', m: 'matte', off: -0.03, flip: true, tol: 0.006 })), seal(map, win, 0.026), reveal(map, win)); glass.push(pane(skin(map, win, [], { color: '#c5d6d4', m: 'glass', off: -0.008, tol: 0.003 }), side)); return win;
  };
  const wind = frame(U.front, S.rr * 0.35 + 0.02, yF, 'front'); frame(U.rear, S.rr * 0.35 + 0.03, yR, 'rear');
  const ra = c.front(yF - 0.4 * S.rr) + S.bowG * 0.4 + 0.005, rz = c.rear(yR - 0.4 * S.rr) - S.bowG * 0.25 - 0.005, wR = (z) => c.gw(yt(z)) - 0.12 * S.rr - corner(Math.min(z - ra, rz - z) + 0.012 + 0.2 * S.rg, S.rg), roofLine = cap2(ra, rz, wR, S.bowG, S.bowG * 0.6, hw);
  add(skin(U.top, roofLine, [], ...(S.tent ? [{ color: S.tent, m: 'matte' }] : [])), stay(skin(U.top, roofLine, [], { color: '#7a725e', m: 'matte', off: -0.032, flip: true, tol: 0.006 })));

  // ---------- шви, молдинги, накладки ----------
  const seam = (map, line, closed = false, wd = 0.0065) => { const t = trace(map, line, { closed, step: 0.06 }); if (t.length > 1) add(bead(t, wd, 0.0022, '#070707', 'matte', { closed, segs: 2 })); };
  const clear = (z, y) => { for (const k of [-ax, ax]) { const R = A + 0.045, d = R * R - (y - r) ** 2; if (d > 0 && Math.abs(z - k) < Math.sqrt(d)) return z < k ? k - Math.sqrt(d) : k + Math.sqrt(d); } return z; };
  for (const s of SIDES) {
    const M = L.side(s), N = U.side(s), low = S.sill + 0.075;
    for (const lane of [-ax, ax]) { add(bead(trace(M, arch(lane, r, S.sill + 0.005, A + 0.008, 24)), 0.03, 0.009, GRIT ? '#1f2021' : '#fff', GRIT ? 'matte' : 'paint'), liningOf(s, lane)); }
    for (const [a, q] of S.doors) {
      const top = c.top(a) - S.rs * 0.6, d = span(top, low + 0.05, 8), zq = (z) => (y) => clear(z, y); seam(M, [...d.map((y) => [zq(a)(y), y]), ...span(zq(a)(low) + 0.03, zq(q)(low) - 0.03, 24).map((z) => { let y = low; for (const k of [-ax, ax]) { const f = (A + 0.045) ** 2 - (z - k) ** 2; if (f > 0) y = Math.max(y, r + Math.sqrt(f)); } return [z, y]; }), ...d.reverse().map((y) => [zq(q)(y), y])]);
      const hi = (z) => c.roof(z) - S.rr * 0.42, p = span(S.belt + 0.012, yRoof - 0.12, 6), F = (y) => Math.max(a, zf(y) + S.rg * 0.5 + 0.018), G = (y) => Math.min(q, zr(y) - S.rg * 0.5 - 0.02), tl = F(hi(F(yRoof))), tr = G(hi(G(yRoof)));
      seam(N, [...p.filter((y) => y < hi(tl)).map((y) => [F(y), y]), ...span(tl, tr, 8).map((z) => [z, hi(z)]), ...p.filter((y) => y < hi(tr)).reverse().map((y) => [G(y), y])]);
      const hz = q - 0.13, hy = c.top(q) - 0.115, h = M(hz, hy); add(b('matte', 0.006, 0.055, 0.17, '#0d0e0e', [h[0], hy, hz]), S.handle === 'body' ? b('paint', 0.024, 0.026, 0.14, '#fff', [h[0] + s * 0.012, hy + 0.008, hz], undefined, 0.01) : b(S.handle === CH || S.chrome ? 'metal' : 'matte', 0.024, 0.022, 0.13, S.handle, [h[0] + s * 0.013, hy + 0.008, hz], undefined, 0.009), P('metal', cyl(0.009, 0.009, 0.008, 14), CH, [M(hz + 0.03, hy - 0.06)[0] + s * 0.002, hy - 0.06, hz + 0.03], [0, 0, H]));
    }
    for (const [y, wd, h, color, m] of S.trim) for (const [a, q] of [[S.F + S.bow + S.rc + 0.02, -ax - 0.04], [-ax + 0.04, ax - 0.04], [ax + 0.04, S.R - S.bow - S.rc - 0.02]]) { const d = Math.max(0, (A + 0.05) ** 2 - (y - r) ** 2) ** 0.5, z2 = a > S.F + S.rc + S.bow + 0.03 ? a - 0.04 + d : a, z3 = q < S.R - S.bow - S.rc - 0.03 ? q + 0.04 - d : q; if (z3 - z2 > 0.42) add(bead(trace(M, [[z2, y], [z3, y]]), wd, h, color, m)); }
    add(bead(trace(M, [[-ax + A + 0.04, S.sill + 0.02], [ax - A - 0.04, S.sill + 0.02]]), 0.05, 0.012, '#191a1a')); // поріг
    add(bead(trace(M, [[Math.max(zf(S.belt), S.F + 0.2) + 0.05, Math.min(S.home ? 9 : c.top(0), S.split ? c.top(ws) : 9) - S.rs * 0.32], [zr(S.belt) - 0.05, c.top(rb) - S.rs * 0.32]]), 0.016, 0.006, CR, S.chrome ? 'metal' : 'matte')); // край скла
    add(bead(trace(N, span(cf.at(-1)[0] + 0.03, cr[0][0] - 0.03, 12).map((z) => [z, c.roof(z) - S.rr * 0.2])), 0.012, 0.007, S.chrome ? CH : DK, S.chrome ? 'metal' : 'matte')); // водостік
    const q = M(-ax - A - 0.1, S.belt - 0.3); if (S.lamp.w < 0.25 && !S.trek && !S.raid) add(P('matte', ball(0.022), '#c77a22', [q[0], S.belt - 0.3, -ax - A - 0.1], [0, 0, 0], [0.5, 0.8, 1.3]));
    if (S.rail) { add(bead(trace(M, [[0.96, c.top(1) - 0.2], [2.05, c.top(1) - 0.2]]), 0.03, 0.004, '#0b0b0b'), bead(trace(M, [[0.96, c.top(1) - 0.2], [2.05, c.top(1) - 0.2]]), 0.008, 0.007, '#8d8f8c', 'metal')); seam(M, [[1.02, S.sill + 0.12], [1.02, 1.0]].map(([z, y]) => [clear(z, y), y])); }
    // дзеркало на ніжці
    const mz = Math.max(S.glass[0][0], zf(S.belt + 0.05) + 0.1) + 0.1, k = N(mz, S.belt + 0.05), mx = Math.abs(k[0]) + 0.13, my = S.belt + 0.11, turnIn = s < 0 ? 0.2 : -0.42; /* обличчям до водія: праве дзеркало далі, тож повернуте дужче */ mirrors[s < 0 ? 'L' : 'R'] = { on: s < 0 ? 'mirrorL' : 'mirrorR', p: [s * mx + Math.sin(turnIn) * 0.0342, my, mz - 0.003 + Math.cos(turnIn) * 0.0372], yaw: turnIn, near: 0.05 }; to(s < 0 ? 'mirrorL' : 'mirrorR', b('metal', 0.155, 0.1, 0.004, '#c3d0d4', [s * mx + Math.sin(turnIn) * 0.034, my, mz - 0.003 + Math.cos(turnIn) * 0.034], [0, turnIn, 0], 0.001), b(S.handle === 'body' ? 'paint' : S.chrome ? 'metal' : 'matte', 0.188, 0.134, 0.065, S.handle === 'body' ? '#fff' : S.chrome ? CH : DK, [s * mx, my, mz - 0.003], [0, turnIn, 0], 0.015), b('matte', 0.15, 0.03, 0.05, DK, [s * (mx - 0.1), my - 0.055, mz], [0, 0, s * 0.35], 0.012));
  }
  function liningOf(s, z) { const x = s * (hw - (S.raid ? 0.17 : 0.03) - 0.17), g = new THREE.CylinderGeometry(A + 0.01, A + 0.01, 0.34, 26, 1, true, 0, Math.PI), q = P('matte', g, '#171716', [x, r, z], [0, 0, H]), n = q.attributes.normal, p = q.attributes.position; for (let i = 0; i < n.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...a); } for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, (r - p.getY(i)) / A, (z - p.getZ(i)) / A); return q; }

  // ---------- капот і моторний відсік ----------
  const motor = (z0, z1, top) => { const y = top - 0.3; ports.oil = [0.05, y + 0.195, (z0 + z1) / 2 + 0.25]; if (!V.rear) ports.water = [0.18, y + 0.247, neckZ(z0, z1)]; for (const [n, l] of Object.entries((V.electric ? drive : engine)(z0, z1, S.sill, top, !V.rear))) if (n === 'bay') zone = 'inner', add(...l); else to(n, ...l); };
  /** Акумулятор у ніші моторного відсіку, біля щита: корпус, планка, клеми й дроти. Знятий: лишається порожня полиця. */
  const accumulator = (lid) => {
    const cx = 0.6, y = shelf(lid), z = hr - 0.145, W = 0.23, D2 = 0.15, h = Math.min(0.145, c.top(z) - y - 0.075), pole = (s) => [cx + s * 0.085, y + h, z + 0.045]; ports.battery = [cx, y + h * 0.8, z];
    add(b('metal', W + 0.03, 0.012, D2 + 0.03, '#2a2b2c', [cx, y + 0.004, z]), b('metal', W + 0.03, 0.03, 0.006, '#2a2b2c', [cx, y + 0.016, z - D2 / 2 - 0.012]));
    to('battery', b('matte', W, h, D2, '#1c1e21', [cx, y + 0.012 + h / 2, z], undefined, 0.008), b('matte', W + 0.006, 0.026, D2 + 0.006, '#2b2e33', [cx, y + h - 0.004, z], undefined, 0.006), b('matte', W * 0.62, 0.002, 0.05, '#e3b92c', [cx, y + h + 0.0125, z - 0.032]), b('matte', W * 0.5, 0.0008, 0.012, '#1b1a16', [cx, y + h + 0.0142, z - 0.032]), b('matte', W * 0.66, h * 0.46, 0.002, '#e3b92c', [cx, y + h * 0.5, z - D2 / 2 - 0.001]), b('matte', W * 0.5, h * 0.12, 0.002, '#1b1a16', [cx, y + h * 0.52, z - D2 / 2 - 0.0022]),
      ...[-1, 1].flatMap((s) => { const [px, py, pz] = pole(s), c = s < 0 ? '#b3261e' : '#1a1b1d'; return [P('metal', cyl(0.009, 0.011, 0.028, 14), '#b9b7ae', [px, py + 0.018, pz]), b('metal', 0.034, 0.014, 0.034, '#a8a69c', [px, py + 0.017, pz], undefined, 0.004), b('matte', 0.044, 0.02, 0.04, c, [px, py + 0.031, pz], undefined, 0.006), P('matte', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[px, py + 0.03, pz], [px - s * 0.02, py + 0.055, pz + 0.035], [px - 0.05, py + 0.01, pz + 0.05], [s < 0 ? 0.44 : 0.5, y + 0.05, pz + 0.045]].map((q) => new THREE.Vector3(...q))), 14, 0.0075, 8), c)]; }),
      b('metal', W + 0.02, 0.008, 0.018, '#8b8d88', [cx, y + h + 0.018, z + 0.008]), ...[-1, 1].map((s) => P('metal', cyl(0.004, 0.004, h, 8), '#8b8d88', [cx + s * (W / 2 + 0.012), y + h / 2, z + 0.008])));
  };
  const shelf = (lid) => Math.max(lid - 0.175, ...arch(-ax, r, S.sill, A + 0.02).filter(([z]) => z > hr - 0.24 && z < hr).map(([, y]) => y + 0.005));
  if (open) {
    const line = bowed(lidLine(-0.0035)), rim = trace(L.top, line, { closed: true, step: 0.08 }), lid = c.top(S.F + 0.3) - 0.05, wide = hw - (S.raid ? 0.36 : S.army || S.trek ? 0.19 : 0.12) - 0.47;
    to(LID, skin(L.top, line), wall(rim, 0, -0.02, '#fff', 'paint'), skin(L.top, line, [], { color: '#4d4e4a', m: 'matte', off: -0.016, flip: true, tol: 0.006 }), ...[-0.35, 0, 0.35].map((x) => bead(trace(L.top, [[x * 0.8, hf + 0.14], [x * 1.1, hr - 0.12]], { off: -0.03 }), 0.05, 0.014, '#5a5b57')));
    zone = 'inner'; const n0 = S.F + S.bow + 0.1, tall = lid - 0.03 - S.sill; add(b('matte', 2 * (hw - (S.raid ? 0.42 : 0.2)), 0.07, 0.05, '#3c3d3a', [0, lid - (S.raid ? 0.12 : 0.05), n0]), b('matte', 2 * (hw - (S.raid ? 0.42 : 0.2)), tall * 0.5, 0.04, '#262622', [0, S.sill + tall * 0.25, n0]), b('matte', 2 * (hw - (S.raid ? 0.24 : S.trek ? 0.17 : 0.09)), c.top(hr) - S.sill - 0.05, 0.03, '#3a3b37', [0, (c.top(hr) + S.sill) / 2 - 0.02, hr + 0.045]));
    const n1 = Math.min(S.raid ? -ax - A - 0.05 : 9, Math.max(n0, S.F + S.bow * 0.6 + S.rc * 0.9)); const nook = shelf(lid); for (const s of SIDES) add(P('matte', profile([[n1, S.sill + 0.03], [n1, S.raid ? c.top(n1) - 0.2 : lid - 0.03], ...(s > 0 ? [[hr - 0.36, lid - 0.02], [hr - 0.3, nook], [hr + 0.03, nook]] : [[hr + 0.03, Math.min(c.top(hr) - 0.06, lid + 0.02)]]), [hr + 0.03, S.sill], ...arch(-ax, r, S.sill, A + 0.02).filter(([z]) => z < hr && z > n1)], wide, 0.006), '#4a4b47', [s * (0.47 + wide / 2), 0, 0]));
    const eh = Math.min(c.top(n0), c.top(hr)); if (V.rear) add(b('matte', 0.94, 0.03, hr - n0, '#262522', [0, S.sill + 0.06, (n0 + hr) / 2])), to('spare', ...wheelOf('steel', 0.27, 0.15).map((g) => { const m = g.userData.m; g.rotateZ(H).rotateX(-0.25).translate(-0.12, S.sill + 0.2, (n0 + hr) / 2 - 0.05); g.userData.m = m; return g; })); else motor(n0 - 0.02, hr + 0.02, eh - 0.01); accumulator(lid);
    zone = 'body'; seam(L.top, bowed(lidLine(0.0035)), true, 0.006); add(skin(L.top, [...span(-1, 1, 10).map((t) => [t * (hx(hr) - 0.02), back(t * hx(hr), 0.012)]), ...span(1, -1, 10).map((t) => [t * (hx(hr) - 0.02), back(t * hx(hr), 0.06)])], [], { color: '#111212', m: 'matte', off: 0.003 }));
    if (type === 'volga') to('hood', bead(trace(L.top, [[0, hf + 0.05], [0, hr - 0.08]]), 0.016, 0.012, CH, 'metal'), P('metal', ball(0.022), CH, [0, B.lid(0, hf + 0.05) + 0.02, hf + 0.05], [0, 0, 0], [0.6, 1, 2]));
    if (type === 'niva') for (const s of SIDES) to('hood', ...span(0, 0.12, 4).map((d) => bead(trace(L.top, [[s * 0.22, hr - 0.32 + d], [s * 0.42, hr - 0.32 + d]]), 0.014, 0.001, '#0d0d0d', 'matte', { segs: 2 })));
  } else { const [fy, fw, fh] = S.flap ?? [0.83, 0.86, 0.3]; seam(L.front, rect(0, fy, fw, fh, 0.03), true); add(b('matte', w - 0.5, 0.5, 0.03, '#2a2722', [0, S.sill + 0.35, S.F + 0.12])); }
  const kIn = Math.min(...S.tails.map((q) => q[0] - q[2] / 2)) - 0.03, zone2 = { lines: null }; // знімна кришка ззаду: між ліхтарями
  if (S.trunk) {
    const k = wTop(S.trunk + 0.25) - 0.06, a = S.trunk, q = S.R - 0.09, low = S.bumper.y + S.bumper.h / 2 + 0.06, jamb = [[-kIn, q], [-k, q - 0.02], [-k, a], [k, a], [k, q - 0.02], [kIn, q]]; seam(L.top, jamb); seam(L.rear, [[-kIn, yT], [-kIn, low], [kIn, low], [kIn, yT]]);
    zone2.at = (x, y, z) => z > a - 0.1 && y > low - 0.1; zone2.cut = [(x, y, z) => z - a, (x, y) => y - low, ...SIDES.map((s) => (x, y, z) => (z < q || y > yT + 0.03 ? k : kIn) - s * x)];
    const d = S.R - 0.13 - rb, zb = rb + 0.02 + d / 2, h = c.top(a) - S.sill - 0.08; zone = 'inner'; add(...SIDES.map((s) => b('matte', 0.02, h, d + 0.1, '#33302a', [s * (hw - 0.1), S.sill + h / 2, zb])), b('matte', w - 0.24, h * 0.8, 0.02, '#33302a', [0, S.sill + h * 0.4, S.R - 0.14]), b('matte', w - 0.22, 0.02, d + 0.1, '#26231f', [0, S.sill + 0.09, zb]));
    if (V.rear) { motor(rb + 0.05, S.R - 0.12, c.top(1.5) - 0.02); zone = 'body'; for (let i = 0; i < 9; i++) add(bead(trace(L.top, [[-0.42, a + 0.1 + i * 0.032], [0.42, a + 0.1 + i * 0.032]]), 0.016, 0.004, '#17181a', 'matte', { segs: 2 })); }
    zone = 'body'; add(wall(trace(L.top, jamb), 0, -0.035, '#fff', 'paint', false), wall(trace(L.rear, [[-kIn, yT], [-kIn, low], [kIn, low], [kIn, yT]]), 0, -0.035, '#fff', 'paint', false));
  }
  if (S.ears) for (const s of SIDES) { // повітрозабірники над задніми колесами
    const M = L.side(s), y = 0.755, za = 1.0, zb = 1.5, q = M(za, y); add(P('paint', profile([[za, y - 0.075], [za, y + 0.06], [zb, y + 0.03], [zb, y - 0.045]], 0.1, 0.03), '#fff', [q[0] + s * 0.005, 0, 0], [0, 0, 0]), b('matte', 0.05, 0.1, 0.012, '#0b0c0c', [q[0] + s * 0.027, y - 0.006, za - 0.004]), ...[0, 1, 2].map((i) => b('metal', 0.052, 0.006, 0.014, CH, [q[0] + s * 0.027, y - 0.032 + i * 0.026, za - 0.006])));
  }
  if (S.hatch) { // задні двері: одна велика або дві стулки
    const k = kIn, kt = c.gw(yR) - S.rg * 0.4 - 0.03, lowY = S.bumper.y + S.bumper.h / 2 + 0.03; seam(L.rear, [[-k, yT - 0.005], [-k, lowY], [k, lowY], [k, yT - 0.005]]); zone2.at = (x, y, z) => z > c.rear(y) - (y > S.belt ? 0.14 : 0.3); zone2.cut = [(x, y) => y - lowY, (x, y) => yR - 0.03 - y, ...SIDES.map((s) => (x, y) => (y > S.belt ? mix(c.gw(S.belt) - 0.05, kt, (y - S.belt) / (yR - S.belt)) : k) - s * x)]; add(wall(trace(L.rear, [[-k, yT - 0.005], [-k, lowY], [k, lowY], [k, yT - 0.005]]), 0, -0.05, '#fff', 'paint', false)); seam(U.rear, [[-c.gw(S.belt) + 0.05, S.belt + 0.01], [-kt, yR - 0.03], [kt, yR - 0.03], [c.gw(S.belt) - 0.05, S.belt + 0.01]]);
    if (S.hatch === 'split') { seam(L.rear, [[0, lowY], [0, yT]]); add(b('matte', 0.05, 0.5, 0.012, '#6d6552', [0, S.belt + 0.3, c.rear(S.belt + 0.3) + 0.0])); }
  }

  // ---------- решітка, фари, ліхтарі ----------
  const cup = (map, poly, deep, scale, color, m, floor = color) => { const n = poly.length, cx = poly.reduce((s, q) => s + q[0], 0) / n, cy = poly.reduce((s, q) => s + q[1], 0) / n, a = trace(map, poly, { closed: true, step: 9 }), z = Math.max(...a.map((q) => q[2])) + deep, q = poly.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale, z, 0, 0, -1]), at = (p) => new THREE.Vector3(p[0], p[1], p[2]), pos = []; a.forEach((p, i) => { const j = (i + 1) % n; pos.push(at(p), at(a[j]), at(q[i]), at(a[j]), at(q[j]), at(q[i])); }); const G = new THREE.BufferGeometry().setFromPoints(pos), G2 = G.clone(); G.computeVertexNormals(); { const p = G2.attributes.position; for (let i = 0; i < p.count; i += 3) { const v = at([p.getX(i), p.getY(i), p.getZ(i)]); p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, v.x, v.y, v.z); } G2.computeVertexNormals(); } return [P(m, G, color), P(m, G2, color), skin((x, y) => [x, y, z, 0, 0, -1], q.map((p) => [p[0], p[1]]), [], { color: floor, m, edge: 0.4 })]; };
  add(...cup(L.front, gr, 0.05, 0.97, '#0b0c0c', 'matte')); const FR = GR.frame === 'body' ? '#fff' : GR.frame; add(bead(trace(L.front, gr, { closed: true }), 0.022, 0.012, FR, FR === DK || FR === '#1d1e1f' ? 'matte' : 'metal', { closed: true }));
  for (let i = 0; i < GR.bars; i++) { const t = (i + 0.5) / GR.bars - 0.5, line = GR.dir === 'v' ? [[t * GR.w * 0.98, GR.y - GR.h / 2 + 0.008], [t * GR.w * 0.98, GR.y + GR.h / 2 - 0.008]] : [[-GR.w / 2 + 0.012, GR.y + t * GR.h], [GR.w / 2 - 0.012, GR.y + t * GR.h]], body = GR.color === 'body'; add(bead(trace(L.front, line, { off: -0.018 }), GR.dir === 'v' ? 0.009 : GR.fat ? 0.034 : 0.014, GR.dir === 'v' ? 0.008 : 0.012, body ? '#fff' : GR.color, body ? 'paint' : GR.color === CH || GR.color === '#c3c5c2' ? 'metal' : 'matte', { segs: 3 })); }
  if (type === 'niva' || S.bed || type === 'lanos' || type === 'zhiguli' || S.dot) if (!S.badge) { const q = L.front(0, GR.y); add(P('metal', ball(0.05, 3), type === 'zhiguli' ? '#1d1e1f' : CH, [0, GR.y, q[2] - 0.004], [0, 0, 0], [1.2, 0.72, 0.22])); }
  if (S.badge) { // напис замість емблеми, три бурштинові вогники й лопатка на капоті
    const q = L.front(0, GR.y), z = q[2] - 0.012, text = (t, size, c, p, ry, fine) => letters(t, size, c, [0, 0, 0], 'matte', fine).map((g) => { const m = g.userData.m; g.rotateY(ry).translate(...p); g.userData.m = m; return g; });
    if (S.race) racing(text, z);
    else if (S.army) army(text, z);
    else if (S.trek) trek(text, z);
    else if (S.raid) raid(text, z);
    else if (!S.modern) add(b('matte', 1.12, 0.15, 0.02, '#1d1f20', [0, GR.y, z + 0.008]), ...text(S.badge, 0.13, '#c9cbc8', [0, GR.y - 0.065, z - 0.012], Math.PI), ...[-0.12, 0, 0.12].map((x) => b('matte', 0.055, 0.02, 0.012, '#e08a2a', [x, GR.y + 0.128, z - 0.004])), ...text(S.badge, 0.13, '#17181a', [0, 1.04, L.rear(0, 1.1)[2] + 0.004], 0));
    else { // решітка з косих комірок, світлові дужки, чорна смуга на відкидному борту, гаки й подвійний вихлоп
      const mesh = (k) => span(-0.78, 0.78, 16).flatMap((u) => { const pts = span(-1, 1, 7).map((t) => [u * 1.0 + k * t * 0.17, GR.y + t * (GR.h / 2 - 0.012)]).filter(([x]) => Math.abs(x) < GR.w / 2 - 0.012); return pts.length > 1 ? [bead(trace(L.front, pts, { off: -0.024 }), 0.009, 0.01, '#2a2c2e', 'matte', { segs: 2 })] : []; });
      add(...mesh(1), ...mesh(-1), b('matte', 0.86, 0.15, 0.03, '#17191a', [0, GR.y, z + 0.008], undefined, 0.012), ...text(S.badge, 0.12, '#d5d7d4', [0, GR.y - 0.06, z - 0.016], Math.PI), ...[-0.16, 0, 0.16].map((x) => b('glass', 0.07, 0.018, 0.012, '#f0922e', [x, GR.y + 0.135, z - 0.002])));
      for (const s of SIDES) {
        const X = (x) => s * x; add(bead(trace(L.front, [[X(0.92), 1.225], [X(0.695), 1.225], [X(0.695), 0.985], [X(0.92), 0.985]]), 0.026, 0.016, '#f3f6f4', 'glass'), skin(L.front, rect(s * 0.81, 1.04, 0.2, 0.075, 0.012), [], { color: '#111213', m: 'matte', off: 0.003 }), bead(trace(L.front, [[X(0.73), 1.035], [X(0.9), 1.035]]), 0.018, 0.01, '#f0922e', 'glass'));
        const nz = S.F - S.bumper.d; add(P('metal', torus(0.045, 0.014, 18), '#c2491d', [s * 0.52, 0.66, nz + 0.0], [0, H, 0]), b('matte', 0.09, 0.09, 0.08, '#101112', [s * 0.52, 0.72, nz + 0.05], undefined, 0.01), ...[0.65, 0.74].map((x) => b('glass', 0.075, 0.045, 0.05, '#eef2f0', [s * x, 0.745, nz + 0.03], undefined, 0.008)));
        add(...[0, 0.09].map((d) => P('metal', cyl(0.036, 0.036, 0.16, 18), '#8d908e', [s * (0.52 + d), 0.6, S.R + 0.06], [H, 0, 0])), ...[0, 0.09].map((d) => P('matte', cyl(0.028, 0.028, 0.005, 16), '#0a0a0a', [s * (0.52 + d), 0.6, S.R + 0.142], [H, 0, 0])));
        for (let i = 0; i < 3; i++) add(b('matte', 0.02, 0.035, 0.24 - i * 0.03, '#0f1011', [L.side(s)(-1.5, 1.2 - i * 0.055)[0] + s * 0.004, 1.2 - i * 0.055, -1.3 + i * 0.012], undefined, 0.006));
        if (open) to(LID, bead(trace(L.top, [[s * 0.34, -2.5], [s * 0.3, -1.65]]), 0.05, 0.02, '#fff', 'paint'));
      }
      add(skin(L.rear, rect(0, 1.24, 1.5, 0.17, 0.02), [], { color: '#141516', m: 'matte', off: 0.005 }), ...text(S.badge, 0.12, '#c9ccc9', [0, 1.185, L.rear(0, 1.24)[2] + 0.012], 0));
      if (open) to(LID, b('matte', 0.46, 0.022, 0.3, '#111213', [0, B.lid(0, -2.05) + 0.006, -2.05], [0.03, 0, 0], 0.01), ...[0, 1, 2, 3].map((i) => b('matte', 0.42, 0.012, 0.03, '#2b2d2f', [0, B.lid(0, -2.05) + 0.02, -2.15 + i * 0.066], [0.5, 0, 0], 0.004)));
    }
    if (!S.army && !S.trek && !S.raid) for (const s of SIDES) { const M = L.side(s), p = M(1.0, 1.06); if (!S.modern && !S.race) add(b('matte', 0.02, 0.11, 0.3, '#17181a', [M(-1.55, 1.12)[0] + s * 0.002, 1.12, -1.32], undefined, 0.008));
      add(sweep(span(-ax + A + 0.14, ax - A - 0.14, 6).map((k) => [M(k, S.sill)[0] + s * 0.04, k, s, 0]), S.sill - 0.02, [[-0.07, -0.02], [0.05, -0.02], [0.07, 0], [0.05, 0.02], [-0.07, 0.02]], '#141516', 'matte')); // підніжка
      for (const lane of [-ax, ax]) add(bead(trace(M, arch(lane, r, S.sill + 0.005, A + 0.035, 24)), S.modern ? 0.1 : 0.085, S.modern ? 0.034 : 0.026, '#191a1b', 'matte')); }
    if (open && !S.modern && !S.race && !S.army && !S.trek && !S.raid) to(LID, bead(trace(L.top, [[-0.2, -2.1], [-0.2, -1.62]]), 0.12, 0.018, '#151617'), bead(trace(L.top, [[0.2, -2.1], [0.2, -1.62]]), 0.12, 0.018, '#151617'));
    if (!S.army && !S.trek && !S.raid) add(b('metal', 0.9, 0.05, 0.3, '#8f9392', [0, S.sill - 0.08, S.F + 0.2], [0.5, 0, 0])); // захист знизу
  }
  /** Броньований: квадратні арки, накладні плити на болтах, труби порогів, кенгурятник, ліхтарі рядком на даху, дуга над кузовом і тримачі зброї на задньому склі. */
  function army(text, z) {
    const DARK = '#1b1d1e', STEEL = '#33373a', plate = (map, poly, off = 0.016) => add(skin(map, poly, [], { off }), wall(trace(map, poly, { closed: true, step: 0.08 }), 0, off, '#fff', 'paint')), bolt = (p, axis) => P('metal', cyl(0.011, 0.011, 0.012, 6), '#6e7372', p, axis === 'x' ? [0, 0, H] : axis === 'z' ? [H, 0, 0] : [0, 0, 0]);
    const slabOf = (pts, hole, x0, x1, s, k, m, c) => { const sh = new THREE.Shape(pts.map(([a, y]) => new THREE.Vector2(-a, y))); if (hole) sh.holes.push(new THREE.Path(hole.map(([a, y]) => new THREE.Vector2(-a, y)))); const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false }); g.rotateY(H).translate(s < 0 ? -x1 : x0, 0, k); return P(m, g, c, [0, 0, 0]); };
    const outer = [[-0.7, 0.47], [-0.66, 0.9], [-0.5, 1.085], [0.5, 1.085], [0.66, 0.9], [0.7, 0.47]], inner = [[0.6, 0.47], [0.57, 0.85], [0.44, 1.005], [-0.44, 1.005], [-0.57, 0.85], [-0.6, 0.47]];
    for (const s of SIDES) {
      const M = L.side(s);
      for (const lane of [-ax, ax]) { // квадратна винесена арка: чорна вставка ховає круглий проріз кузова, поверх іде броньований козирок
        const round0 = arch(0, r, 0.475, A - 0.01, 22); add(slabOf([...inner.slice().reverse(), ...round0], null, 0.9, 0.975, s, lane, 'matte', '#131415'), slabOf([...outer, ...inner], null, 0.9, hw, s, lane, 'matte', DARK));
        for (const [a, y] of [[-0.655, 0.6], [-0.64, 0.82], [-0.52, 1.02], [-0.2, 1.045], [0.2, 1.045], [0.52, 1.02], [0.64, 0.82], [0.655, 0.6]]) add(bolt([s * (hw + 0.004), y, lane + a], 'x'));
      }
      for (const poly of [[[-0.93, 0.66], [-0.93, 0.97], [-0.88, 1.0], [-0.26, 1.0], [-0.22, 0.96], [-0.22, 0.66]], [[-0.1, 0.66], [-0.1, 0.96], [-0.06, 1.0], [0.66, 1.0], [0.74, 0.96], [0.74, 0.66]], [[-1.17, 1.13], [-1.05, 1.24], [-0.28, 1.245], [-0.22, 1.2], [-0.22, 1.06], [-1.11, 1.06]], [[-0.1, 1.06], [-0.1, 1.2], [-0.05, 1.25], [0.6, 1.25], [0.78, 1.17], [0.78, 1.06]], [[1.08, 1.13], [1.08, 1.23], [2.38, 1.23], [2.46, 1.17], [2.46, 1.13]]]) { plate(M, poly); for (const [a, y] of poly) { const mx = poly.reduce((q, p) => q + p[0], 0) / poly.length, my = poly.reduce((q, p) => q + p[1], 0) / poly.length, q = M(a + Math.sign(mx - a) * 0.035, y + Math.sign(my - y) * 0.028); add(bolt([q[0] + s * 0.018, q[1], q[2]], 'x')); } }
      const x0 = s * (hw - 0.055), z0 = -ax + 0.78, z1 = ax - 0.78; add(pipe([[s * 0.8, 0.5, z0 - 0.06], [x0, 0.44, z0 + 0.03], [x0, 0.44, z1 - 0.03], [s * 0.8, 0.5, z1 + 0.06]], 0.042, 0.08), ...span(z0 + 0.25, z1 - 0.25, 2).map((q) => P('metal', cyl(0.025, 0.025, 0.26, 12), STEEL, [s * 0.88, 0.465, q], [0, 0, s * 1.35])), ...[-0.62, 0.42].map((q) => b('matte', 0.09, 0.012, 0.42, '#2a2c2d', [x0, 0.488, q], undefined, 0.004))); // труба-поріг
      to('bumperF', P('metal', torus(0.042, 0.013, 18), '#7d2a1c', [s * 0.44, 0.6, S.F - S.bumper.d - 0.02], [0, H, 0]));
      add(P('metal', cyl(0.045, 0.045, 0.16, 18), '#4d5052', [s * 0.62, 0.5, S.R + 0.03], [H, 0, 0]));
      // гострі ребра на капоті й жалюзі
      if (open) to(LID, bead(trace(L.top, [[s * 0.3, -2.4], [s * 0.42, -1.6]]), 0.045, 0.018, '#fff', 'paint'), ...[0, 1, 2, 3, 4].map((i) => b('matte', 0.17, 0.01, 0.026, '#101112', [s * 0.6, B.lid(0.6, -2.02 + i * 0.05) + 0.008, -2.02 + i * 0.05], [0.4, 0, 0], 0.003)));
    }
    // шноркель уздовж правої стійки
    add(pipe([[0.8, 1.17, -1.88], [0.965, 1.23, -1.84], [0.965, 1.27, -1.5], [0.885, 1.8, -1.03], [0.875, 1.9, -0.98]], 0.036, 0.1), b('matte', 0.1, 0.1, 0.1, DARK, [0.875, 1.93, -0.98], undefined, 0.012), b('matte', 0.08, 0.075, 0.006, '#3a3d3f', [0.875, 1.93, -1.032]));
    // бампер-кенгурятник: коробчаста рама перед решіткою, крила під фарами
    { const zb = S.F - S.bumper.d, zg = zb - 0.012, bar = (p, R = 0.03) => pipe(p, R, 0.05); to('bumperF', bar([[-0.56, 0.62, zb + 0.01], [-0.56, 1.06, zg], [-0.46, 1.2, zg + 0.02], [0.46, 1.2, zg + 0.02], [0.56, 1.06, zg], [0.56, 0.62, zb + 0.01]], 0.034), bar([[-0.54, 0.85, zg], [0.54, 0.85, zg]], 0.02), ...SIDES.map((s) => bar([[s * 0.22, 0.79, zg], [s * 0.22, 1.19, zg + 0.02]], 0.02)), ...SIDES.map((s) => bar([[s * 0.55, 1.13, zg + 0.01], [s * 0.86, 1.13, zb + 0.09], [s * 0.93, 1.0, zb + 0.13], [s * 0.93, 0.84, zb + 0.13], [s * 0.88, 0.72, zb + 0.11]], 0.022)), ...SIDES.map((s) => b('metal', 0.018, 0.34, 0.12, STEEL, [s * 0.56, 0.72, zb + 0.05], undefined, 0.004)), ...SIDES.map((s) => b('matte', 0.3, 0.16, 0.05, '#1d2021', [s * 0.79, 0.665, zb + 0.045], [0, -s * 0.2, 0], 0.012))); }
    to('bumperF', ...text(S.badge, 0.075, '#8f9691', [0, 1.075, S.F - S.bumper.d - 0.028], Math.PI)); to('bumperF', b('matte', 0.62, 0.1, 0.012, '#141617', [0, 1.105, S.F - S.bumper.d - 0.012], undefined, 0.004));
    // рамка на даху: лише прямокутні фари, жодних місць під скрині
    { const yr = c.roof(0) + S.crownR, z0 = wt + 0.1, X = 0.7, h = 0.045, n = 6; S.high = []; add(pipe([[-X, yr + h, 0.72], [-X, yr + h, z0], [X, yr + h, z0], [X, yr + h, 0.72], [-X, yr + h, 0.72], [-X, yr + h, 0.6]], 0.015, 0.06), ...SIDES.flatMap((s) => [z0 + 0.08, -0.1, 0.66].map((q) => b('matte', 0.05, h, 0.06, DARK, [s * X, yr + h / 2 - 0.004, q], undefined, 0.004))));
      for (let i = 0; i < n; i++) { const x = mix(-0.6, 0.6, i / (n - 1)), y = yr + 0.066; add(b('matte', 0.205, 0.105, 0.085, '#131516', [x, y, z0 - 0.03], undefined, 0.01), b('metal', 0.03, 0.03, 0.05, STEEL, [x, yr + 0.012, z0 + 0.02])); S.high.push(b('matte', 0.178, 0.08, 0.012, '#ffffff', [x, y, z0 - 0.074], undefined, 0.004)); } }
    // дуга з труб над кузовом: дві рами, поздовжні труби, розкоси
    { const rail = (s, q) => [s * 0.875, L.top(s * 0.875, q)[1] + 0.008, q], T = 1.955, z1 = 1.16, z2 = 2.3, X = 0.74, F1 = 0.034; add(...[z1, z2].flatMap((q) => [pipe([rail(-1, q), [-X, T, q], [X, T, q], rail(1, q)], F1, 0.12), ...SIDES.flatMap((s) => [b('matte', 0.11, 0.016, 0.15, '#101112', rail(s, q), undefined, 0.005), ...[-0.05, 0.05].map((e) => bolt([s * 0.875, rail(s, q)[1] + 0.013, q + e]))])]), ...SIDES.map((s) => pipe([[s * (X - 0.03), T, z1], [s * (X - 0.03), T, z2]], 0.028)), pipe([[-X, T, (z1 + z2) / 2], [X, T, (z1 + z2) / 2]], 0.024), ...SIDES.map((s) => pipe([[s * 0.76, T - 0.09, z1 + 0.02], rail(s, z2 - 0.16)], 0.022))); }
    plate(L.rear, [[-0.62, 0.9], [-0.62, 1.16], [-0.56, 1.22], [0.56, 1.22], [0.62, 1.16], [0.62, 0.9]]); add(...text(S.badge, 0.115, DARK, [0, 1.0, L.rear(0, 1.06)[2] + 0.02], 0));
    add(b('metal', 1.0, 0.03, 0.42, '#54585a', [0, S.sill - 0.03, S.F + 0.2], [0.35, 0, 0], 0.006)); // захист знизу
  }
  /** Експедиційний: широкі накладки арок, пороги з червоними вставками, кенгурятник, багажник на даху з рядом фар. */
  function trek(text, z) {
    const DARK = '#1a1c1d', STEEL = '#3a3e41', RED = '#c8281e', zb = S.F - S.bumper.d, bolt = (p) => P('metal', cyl(0.014, 0.014, 0.012, 8), '#8b9092', p, [0, 0, H]);
    add(b('matte', 0.8, 0.11, 0.03, '#191b1c', [0, GR.y, z + 0.014], undefined, 0.014), ...text(S.badge, 0.085, '#c4c8c6', [0, GR.y - 0.042, z - 0.008], Math.PI));
    for (const s of SIDES) {
      const M = L.side(s), X = (x) => s * x;
      for (const lane of [-ax, ax]) { const R = A + 0.07; add(bead(trace(M, arch(lane, r, S.sill + 0.005, R, 30)), 0.17, 0.05, DARK, 'matte')); for (const t of span(0.12, 0.88, 8)) { const g = Math.PI * t, q = M(lane + Math.cos(g) * (R + 0.03), r + Math.sin(g) * (R + 0.03)); add(bolt([q[0] + s * 0.044, q[1], q[2]])); } }
      // поріг-підніжка: широка дошка на кронштейнах, червоні вставки зверху й збоку
      const z0 = -ax + A + 0.2, z1 = ax - A - 0.2, xo = hw + 0.045, y = S.sill - 0.06, len = z1 - z0, mid = (z0 + z1) / 2;
      add(b('matte', 0.2, 0.05, len, DARK, [s * (xo - 0.1), y, mid], undefined, 0.018), ...span(z0 + 0.12, z1 - 0.12, 3).map((q) => b('metal', 0.26, 0.03, 0.05, STEEL, [s * (xo - 0.24), y + 0.012, q], [0, 0, s * 0.16], 0.004)));
      for (const q of [mix(z0, z1, 0.25), mix(z0, z1, 0.75)]) add(b('matte', 0.012, 0.022, len * 0.36, RED, [s * xo, y + 0.002, q], undefined, 0.004), b('matte', 0.1, 0.01, len * 0.36, '#2a2d2f', [s * (xo - 0.085), y + 0.027, q], undefined, 0.003), ...[-0.036, 0.036].map((e) => b('matte', 0.012, 0.012, len * 0.34, RED, [s * (xo - 0.085 + e), y + 0.03, q], undefined, 0.003)));
      // світлова дужка довкола лінзи
      add(P('metal', torus(0.058, 0.009, 26), '#aeb4b7', [X(LP.x), LP.y, L.front(X(LP.x), LP.y)[2] + 0.012]), b('glass', 0.11, 0.014, 0.012, '#f0922e', [X(LP.x), LP.y - 0.08, L.front(X(LP.x), LP.y - 0.08)[2] + 0.002], undefined, 0.004));
      // протитуманні, гаки, глушник
      to('bumperF', P('matte', cyl(0.05, 0.055, 0.04, 22), '#0d0e0f', [X(0.68), S.bumper.y, zb + 0.045], [H, 0, 0]), P('glass', ball(0.04, 3), '#f5f1df', [X(0.68), S.bumper.y, zb + 0.028], [0, 0, 0], [1, 1, 0.4]), P('metal', torus(0.04, 0.013, 18), RED, [X(0.42), S.bumper.y - 0.15, zb + 0.01], [0, H, 0]));
      to('bumperR', P('metal', torus(0.04, 0.013, 18), RED, [X(0.42), S.bumper.y - 0.15, S.R + S.bumper.d - 0.01], [0, H, 0]));
      if (open) to(LID, bead(trace(L.top, [[s * 0.36, -2.1], [s * 0.42, -1.42]]), 0.06, 0.016, '#fff', 'paint'));
    }
    add(P('metal', cyl(0.042, 0.042, 0.18, 18), '#7f8482', [0.55, 0.6, S.R + 0.03], [H, 0, 0]), P('matte', cyl(0.033, 0.033, 0.005, 16), '#0a0a0a', [0.55, 0.6, S.R + 0.122], [H, 0, 0]));
    // кенгурятник: одна висока дуга з плавними плечима, поперечка й дужки перед фарами
    { const zg = zb - 0.03, top = GR.y + GR.h / 2 + 0.07, y0 = S.bumper.y + 0.02; to('bumperF', pipe([[-0.5, y0 - 0.1, zb + 0.03], [-0.52, y0 + 0.06, zg - 0.01], [-0.5, top - 0.03, zg], [-0.34, top + 0.03, zg + 0.03], [0.34, top + 0.03, zg + 0.03], [0.5, top - 0.03, zg], [0.52, y0 + 0.06, zg - 0.01], [0.5, y0 - 0.1, zb + 0.03]], 0.034, 0.12), pipe([[-0.51, GR.y - GR.h / 2 - 0.03, zg], [0.51, GR.y - GR.h / 2 - 0.03, zg]], 0.022),
      ...SIDES.map((s) => pipe([[s * 0.5, top - 0.05, zg + 0.005], [s * 0.74, top - 0.03, zb + 0.09], [s * 0.88, LP.y, zb + 0.2], [s * 0.8, y0 + 0.1, zb + 0.12]], 0.021, 0.12)), ...SIDES.map((s) => b('metal', 0.016, 0.2, 0.09, STEEL, [s * 0.5, y0 - 0.02, zb + 0.01], undefined, 0.004))); }
    add(b('metal', 1.0, 0.03, 0.4, '#8f9496', [0, S.sill - 0.05, S.F + 0.17], [0.4, 0, 0], 0.008)); // захист знизу
    // багажник на даху: рама у два яруси, настил із планок (на нього стають скрині), спереду ряд фар
    { const [, , , y] = RACKS[type][0], z0 = wt + 0.03, z1 = 1.24, X1 = 0.71, h = y + 0.115, feet = [wt + 0.18, 0.2, 0.78], ring = (yy, R) => pipe([[0, yy, z0], [X1, yy, z0], [X1, yy, z1], [-X1, yy, z1], [-X1, yy, z0], [0, yy, z0]], R, 0.1);
      add(ring(y - 0.012, 0.018), ring(h, 0.015), ...span(z0 + 0.09, z1 - 0.09, 10).map((q) => b('metal', X1 * 2, 0.014, 0.05, '#2a2d2f', [0, y - 0.008, q], undefined, 0.004)), ...[-0.4, 0.4].map((x) => b('metal', 0.035, 0.02, z1 - z0, '#212325', [x, y - 0.024, (z0 + z1) / 2], undefined, 0.004)),
        ...SIDES.flatMap((s) => [z0 + 0.1, 0.02, 0.4, 0.8, z1 - 0.1].map((q) => P('matte', cyl(0.01, 0.01, 0.12, 10), DARK, [s * X1, (y + h) / 2, q]))), ...[-0.45, 0, 0.45].map((x) => P('matte', cyl(0.01, 0.01, 0.12, 10), DARK, [x, (y + h) / 2, z1])),
        ...SIDES.flatMap((s) => feet.map((q) => { const p = U.top(s * 0.6, q)[1]; return b('matte', 0.05, y - p + 0.012, 0.09, DARK, [s * 0.6, (p + y) / 2 - 0.012, q], undefined, 0.008); })));
      S.high = []; for (const x of span(-0.54, 0.54, 5)) { const ly = y + 0.055; add(b('matte', 0.19, 0.12, 0.07, '#131516', [x, ly, z0 - 0.05], undefined, 0.022)); S.high.push(b('matte', 0.16, 0.09, 0.012, '#ffffff', [x, ly, z0 - 0.087], undefined, 0.005)); } }
    // велика назва, витиснена просто в ляді, в колір кузова
    add(...text(S.badge, 0.17, '#101112', [0.007, 1.013, L.rear(0, 1.1)[2] + 0.002], 0, 4), ...text(S.badge, 0.17, '#fff', [0, 1.02, L.rear(0, 1.1)[2] + 0.014], 0, 4).map((g) => { g.userData.m = 'paint'; return g; }));
    // дуга-вітрило: широка балка від даху до борту, під нею трикутне вікно, за кабіною поперечина
    { const yb = c.top(1.6) + 0.012, yt = 1.955, xb = hw - 0.12, X = (y) => mix(xb, 0.72, clamp((y - yb) / (yt - yb))), sail = (poly, holes, wd, color, dx = 0) => SIDES.map((s) => { const sh = new THREE.Shape(poly.map((q) => new THREE.Vector2(...q))); for (const h of holes) sh.holes.push(new THREE.Path(h.map((q) => new THREE.Vector2(...q)))); const g = new THREE.ExtrudeGeometry(sh, { depth: wd - 0.016, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }).toNonIndexed(), P0 = g.attributes.position; for (let i = 0; i < P0.count; i++) { const z = P0.getX(i), y = P0.getY(i), k = P0.getZ(i); P0.setXYZ(i, s * (X(y) + dx) + (k - wd / 2) * (s < 0 ? 1 : 1), y, z); } { const l = P0.array; for (let i = 0; i < l.length; i += 9) for (let j = 0; j < 3; j++) { const t = l[i + 3 + j]; l[i + 3 + j] = l[i + 6 + j]; l[i + 6 + j] = t; } } P0.needsUpdate = true; g.computeVertexNormals(); return P('matte', g, color); });
      add(...sail([[0.965, yb], [0.94, yt - 0.06], [0.98, yt], [1.2, yt], [2.3, yb + 0.07], [2.36, yb]], [[[1.36, yb + 0.05], [1.98, yb + 0.05], [1.27, yt - 0.13], [1.2, yt - 0.15]]], 0.075, DARK), ...sail([[1.04, yb + 0.1], [1.03, yb + 0.33], [1.17, yb + 0.33], [1.27, yb + 0.1]], [], 0.01, '#2c2f31', 0.042),
        ...[0, 1, 2, 3].flatMap((i) => sail([[1.055, yb + 0.13 + i * 0.05], [1.053, yb + 0.15 + i * 0.05], [1.21 - i * 0.018, yb + 0.15 + i * 0.05], [1.222 - i * 0.018, yb + 0.13 + i * 0.05]], [], 0.02, i ? '#70777a' : RED, 0.042)),
        b('matte', 1.46, 0.07, 0.12, DARK, [0, yt - 0.03, 1.08], undefined, 0.02)); }
    // задній бампер: рубані кути вищі за середину, ніша з отворами, сходинка
    { const y = S.bumper.y, zr = S.R + S.bumper.d; to('bumperR', ...SIDES.flatMap((s) => [b('matte', 0.32, 0.33, 0.28, DARK, [s * 0.775, y + 0.025, zr - 0.115], [0, s * 0.16, 0], 0.03), b('matte', 0.2, 0.15, 0.02, '#0c0d0e', [s * 0.775, y + 0.04, zr + 0.024], [0, s * 0.16, 0], 0.008), ...[-0.06, -0.02, 0.02, 0.06].flatMap((x) => [0.01, 0.055, 0.1].map((d) => P('metal', cyl(0.011, 0.011, 0.008, 6), '#4a4f52', [s * 0.775 + x, y - 0.015 + d, zr + 0.035 - s * x * 0.16], [H, 0, 0])))]), b('metal', 0.9, 0.012, 0.09, '#3a3e41', [0, y + S.bumper.h / 2 + 0.004, zr - 0.05], undefined, 0.004)); }
  }
  /** Ралі-рейдовий: довгий захист знизу, низький кенгурятник, забірник і фари на даху, труби від даху до крил довкола ніші із запаскою. */
  function raid(text, z) {
    const DARK = '#191b1c', STEEL = '#3a3e41', HOT = '#e4571b', zb = S.F - S.bumper.d, [ba, bq] = S.bed;
    add(...text(S.badge, 0.075, '#c4c8c6', [0, GR.y - 0.034, z - 0.012], Math.PI));
    for (const s of SIDES) {
      const M = L.side(s), X = (x) => s * x;
      for (const lane of [-ax, ax]) add(bead(trace(M, arch(lane, r, S.sill + 0.005, A + 0.02, 30)), 0.05, 0.02, DARK, 'matte')); // кант арки
      add(b('matte', 0.09, 0.08, 2 * (ax - A) - 0.16, DARK, [s * (M(0, S.sill + 0.04)[0] * s + 0.015), S.sill + 0.02, 0], undefined, 0.03), b('metal', 0.012, 0.018, 2 * (ax - A) - 0.4, HOT, [s * (M(0, S.sill + 0.04)[0] * s + 0.062), S.sill + 0.03, 0], undefined, 0.004)); // поріг
      const vent = [[0.6, 1.06], [0.72, 1.17], [0.9, 1.2], [0.8, 1.06]]; add(skin(M, vent, [], { color: '#0c0d0e', m: 'matte', off: 0.003 }), bead(trace(M, vent, { closed: true, step: 0.04 }), 0.018, 0.012, DARK, 'matte', { closed: true }), ...[0.72, 0.8].map((q) => bead(trace(M, [[q - 0.04, 1.075], [q + 0.03, 1.17]]), 0.012, 0.01, STEEL, 'matte'))); // забірник за дверима
      add(bead(trace(L.front, [[X(LP.x - 0.15), LP.y - 0.065], [X(LP.x + 0.14), LP.y - 0.025]]), 0.014, 0.009, '#f3f6f4', 'glass')); // денне світло
      if (open) to(LID, ...[0, 1, 2, 3].map((i) => b('matte', 0.26, 0.012, 0.03, '#101112', [s * 0.4, B.lid(0.4, -1.62 + i * 0.07) + 0.008, -1.62 + i * 0.07], [0.4, 0, 0], 0.003))); // жалюзі капота
      // труби: від даху вниз до крил, упоперек за кабіною
      const at = (x, q) => { const p = L.top(X(x), q); return [p[0], p[1] + 0.01, q]; }, up = U.top(X(0.5), 0.42), hook = [X(0.5), up[1] + 0.03, 0.42]; add(pipe([hook, [X(0.62), up[1] - 0.07, 0.78], at(0.86, bq - 0.06)], 0.032, 0.16), b('matte', 0.11, 0.016, 0.13, '#101112', at(0.86, bq - 0.06), undefined, 0.005), b('matte', 0.08, 0.05, 0.1, '#101112', [X(0.5), up[1] + 0.01, 0.42], undefined, 0.012));
      to('bumperF', P('metal', torus(0.04, 0.013, 18), HOT, [X(0.46), S.bumper.y - 0.13, zb + 0.02], [0, H, 0])); to('bumperR', P('metal', torus(0.04, 0.013, 18), HOT, [X(0.42), S.bumper.y - 0.12, S.R + S.bumper.d - 0.05], [0, H, 0]));
      add(P('metal', cyl(0.045, 0.045, 0.2, 20), '#7f8482', [X(0.36), S.sill + 0.1, S.R - 0.04], [H, 0, 0]), P('matte', cyl(0.036, 0.036, 0.005, 16), '#0a0a0a', [X(0.36), S.sill + 0.1, S.R + 0.062], [H, 0, 0]));
    }
    { const yt = U.top(0.62, 0.62)[1] - 0.05, zt = c.rear(yt) + 0.09; add(pipe([[-0.6, yt, zt], [0.6, yt, zt]], 0.026)); }
    // забірник повітря на даху й чотири фари обабіч
    { const yr = (q) => U.top(0, q)[1], z0 = 0.02, z1 = 0.6; add(P('paint', profile([[z0, yr(z0) - 0.02], [z0 - 0.02, yr(z0) + 0.12], [z0 + 0.14, yr(z0) + 0.135], [z1, yr(z1) + 0.02], [z1, yr(z1) - 0.03]], 0.4, 0.02), '#fff', [0, 0, 0]), b('matte', 0.34, 0.085, 0.02, '#08090a', [0, yr(z0) + 0.055, z0 - 0.022], [-0.14, 0, 0], 0.008), ...[-0.08, 0, 0.08].map((x) => b('matte', 0.01, 0.08, 0.02, STEEL, [x, yr(z0) + 0.055, z0 - 0.028], [-0.14, 0, 0], 0.002)));
      S.high = []; for (const x of [-0.46, -0.31, 0.31, 0.46]) { const p = U.top(x, 0.0), y = p[1] + 0.065; add(P('matte', cyl(0.07, 0.05, 0.08, 24), '#141617', [x, y, 0.0], [-H, 0, 0]), P('metal', torus(0.068, 0.007, 24), STEEL, [x, y, -0.042]), b('matte', 0.024, 0.06, 0.03, '#101112', [x, p[1] + 0.015, 0.0], undefined, 0.006)); S.high.push(P('matte', ball(0.062, 3), '#ffffff', [x, y, -0.036], [0, 0, 0], [1, 1, 0.28])); } }
    // кенгурятник: низька дуга перед решіткою з крилами під фарами
    { const zg = zb - 0.035, y0 = S.bumper.y, top = GR.y + GR.h / 2 + 0.09; to('bumperF', pipe([[-0.42, y0 - 0.1, zb + 0.03], [-0.44, y0 + 0.05, zg], [-0.4, top - 0.04, zg + 0.02], [-0.28, top, zg + 0.04], [0.28, top, zg + 0.04], [0.4, top - 0.04, zg + 0.02], [0.44, y0 + 0.05, zg], [0.42, y0 - 0.1, zb + 0.03]], 0.032, 0.12), pipe([[-0.43, GR.y - GR.h / 2 - 0.02, zg + 0.01], [0.43, GR.y - GR.h / 2 - 0.02, zg + 0.01]], 0.02), ...SIDES.flatMap((s) => [pipe([[s * 0.42, GR.y, zg + 0.01], [s * 0.7, LP.y - 0.1, zb + 0.1], [s * 0.86, LP.y - 0.12, zb + 0.28]], 0.022, 0.1), b('metal', 0.016, 0.2, 0.1, STEEL, [s * 0.42, y0 - 0.02, zb + 0.02], undefined, 0.004)])); }
    // захист знизу: вигнутий лист від бампера під двигун
    to('bumperF', P('metal', profile([[zb + 0.03, S.bumper.y - 0.1], [zb + 0.05, S.bumper.y - 0.08], [S.F + 0.5, S.sill - 0.06], [S.F + 0.5, S.sill - 0.08], [zb + 0.16, S.bumper.y - 0.2]], 1.0, 0.008), '#a9adae', [0, 0, 0]));
    // корма: чорна смуга з назвою, невеликий спойлер
    add(skin(L.rear, rect(0, 1.16, 1.3, 0.13, 0.02), [], { color: DARK, m: 'matte', off: 0.005 }), ...text(S.badge, 0.09, '#c9ccc9', [0, 1.117, L.rear(0, 1.16)[2] + 0.012], 0), b('matte', 1.5, 0.02, 0.16, DARK, [0, c.top(S.R) + 0.06, S.R - 0.12], [0.16, 0, 0], 0.008), ...[-0.55, 0.55].map((x) => b('matte', 0.02, 0.08, 0.12, DARK, [x, c.top(S.R) + 0.02, S.R - 0.13], undefined, 0.004)));
  }
  function pipe(pts, R, bend = 0.09, color = '#17191b') { // рівні відрізки труби з круглими згинами
      const p = pts.map((q) => new THREE.Vector3(...q)), W = new THREE.CurvePath(); let from = p[0]; for (let i = 1; i < p.length; i++) { const last = i === p.length - 1, a = p[i - 1], q = p[i], nx = p[i + 1], cutL = last ? 0 : Math.min(bend, a.distanceTo(q) * 0.45, q.distanceTo(nx) * 0.45), e = q.clone().add(a.clone().sub(q).setLength(cutL || 1e-6)); W.add(new THREE.LineCurve3(from, e)); if (!last) { from = q.clone().add(nx.clone().sub(q).setLength(cutL)); W.add(new THREE.QuadraticBezierCurve3(e, q, from)); } }
      return P('matte', new THREE.TubeGeometry(W, pts.length * 14, R, 12), color);
  }
  /** Гоночний: стільники й літери в решітці, смуги з кантом, штрихи біля фар, захист, гаки, дуга над кузовом. */
  function racing(text, z) {
    const Q = S.lift ?? 0, RED = '#c8281e', INK = '#17191b', film = (map, poly, color = INK, off = 0.003) => skin(map, poly, [], { color, m: 'matte', off, tol: 0.0015 }), hem = (map, poly) => bead(trace(map, poly, { closed: true, step: 0.05, off: 0.002 }), 0.011, 0.0018, RED, 'matte', { closed: true, segs: 2 });
    add(bead(trace(L.front, gr, { closed: true, step: 0.05 }), 0.055, 0.03, '#3a3d40', 'metal', { closed: true })); // товста рамка
    for (const s of SIDES) for (let i = 0; i < 5; i++) for (let j = -3; j <= 3; j++) { const x = 0.33 + i * 0.045, y = GR.y + (j + (i % 2) / 2) * 0.05; if (Math.abs(y - GR.y) < GR.h / 2 - 0.03 && Math.abs(y - GR.y) > 0.075 && x < 0.5) add(P('matte', torus(0.021, 0.0035, 6), '#3a3d40', [s * x, y, L.front(s * x, y)[2] + 0.02])); }
    add(b('matte', 0.98, 0.016, 0.02, '#2c2f31', [0, GR.y + 0.085, z + 0.03]), b('matte', 0.98, 0.016, 0.02, '#2c2f31', [0, GR.y - 0.085, z + 0.03]), ...[-0.24, 0, 0.24].flatMap((x) => [0.145, -0.145].map((y) => b('metal', 0.19, 0.03, 0.02, '#4a4e52', [x, GR.y + y, z + 0.012], undefined, 0.006))), ...text(S.badge, 0.155, '#8b9196', [0, GR.y - 0.077, z - 0.004], Math.PI), ...text(S.badge, 0.155, '#3f4347', [0, GR.y - 0.08, z + 0.004], Math.PI));
    for (const s of SIDES) {
      const X = (x) => s * x, M = L.side(s), nzB = S.F - S.bumper.d;
      add(bead(trace(L.front, [[X(0.605), 0.932 + Q], [X(0.83), 0.958 + Q], [X(0.835), 1.12 + Q]]), 0.014, 0.009, '#f3f6f4', 'glass'), ...[0.665, 0.77].flatMap((x) => { const y = Q + 1.035 + (x - 0.718) * 0.12, zl = L.front(X(x), y)[2]; return [P('metal', torus(0.043, 0.008, 22), '#aeb4b7', [X(x), y, zl + 0.022]), P('glass', ball(0.038, 3), '#eef3f4', [X(x), y, zl + 0.03], [0, 0, 0], [1, 1, 0.5])]; })); // світлодіодна дужка
      for (let i = 0; i < 6; i++) add(film(M, [[S.F + 0.2, 0.985 + Q + i * 0.026], [S.F + 0.31 + i * 0.012, 0.985 + Q + i * 0.026], [S.F + 0.31 + i * 0.012, 0.998 + Q + i * 0.026], [S.F + 0.2, 0.998 + Q + i * 0.026]])); // штрихи за фарою
      add(b('matte', 0.02, 0.07, 0.2, '#17181a', [M(-1.0, 1.13 + Q)[0] + s * 0.003, 1.13 + Q, -1.06], [0.5, 0, 0], 0.008), b('matte', 0.022, 0.012, 0.15, '#4a4e52', [M(-1.0, 1.13 + Q)[0] + s * 0.005, 1.13 + Q, -1.06], [0.5, 0, 0], 0.004)); // зябра
      to('bumperF', b('matte', 0.25, 0.12, 0.05, '#101213', [X(0.68), 0.725 + Q, nzB + 0.04], [0, -s * 0.12, 0], 0.02), P('metal', cyl(0.034, 0.034, 0.03, 20), '#c9cecd', [X(0.7), 0.725 + Q, nzB + 0.01], [H, 0, 0]), P('glass', ball(0.03, 3), '#f5f8f6', [X(0.7), 0.725 + Q, nzB], [0, 0, 0], [1, 1, 0.4]), b('matte', 0.13, 0.08, 0.05, '#0d0e0f', [X(0.33), 0.565 + Q, nzB + 0.055], [-0.35, 0, 0], 0.012), P('metal', cap(0.017, 0.075), RED, [X(0.33), 0.55 + Q, nzB + 0.02], [0, 0, H]));
      add(...[0, 0.1].map((k) => P('metal', cyl(0.038, 0.038, 0.16, 18), '#7f8482', [X(0.5 + k), 0.6 + Q, S.R + 0.05], [H, 0, 0])), ...[0, 0.1].map((k) => P('matte', cyl(0.03, 0.03, 0.005, 16), '#0a0a0a', [X(0.5 + k), 0.6 + Q, S.R + 0.132], [H, 0, 0])));
    }
    to('bumperF', P('metal', profile([[S.F - S.bumper.d + 0.0, 0.64 + Q], [S.F - S.bumper.d + 0.02, 0.655 + Q], [S.F + 0.32, 0.47 + Q], [S.F + 0.3, 0.455 + Q], [S.F - S.bumper.d + 0.06, 0.53 + Q]], 1.12, 0.008), '#b4b8b9', [0, 0, 0]), ...[-0.2, 0, 0.2].map((x) => b('metal', 0.05, 0.012, 0.3, '#94999b', [x, 0.545 + Q, S.F + 0.06], [0.42, 0, 0], 0.004)), b('matte', 0.86, 0.055, 0.03, '#0d0e0f', [0, 0.645 + Q, S.F - S.bumper.d + 0.02], undefined, 0.01)); // срібний захист
    const [ba] = S.bed, bt = c.top(1.5), rx = hw - 0.125, V3 = (l) => l.map((p) => new THREE.Vector3(...p)), foot = (s, z) => { const q = L.top(s * rx, z); return [b('matte', 0.1, 0.014, 0.13, '#101112', [q[0], q[1] + 0.012, z], undefined, 0.006), ...[-0.045, 0.045].map((d) => P('metal', cyl(0.009, 0.009, 0.012, 6), '#8d9194', [q[0], q[1] + 0.023, z + d]))]; }, onRail = (s, z) => [s * rx, L.top(s * rx, z)[1] + 0.01, z];
    // дуга в кузові: стоїть рівно вздовж задньої стінки кабіни, підпірки прямі до бортів
    const back0 = (y) => zr(y) + 0.085, top = Math.min(c.roof(rt) + 0.03, bt + 0.56), low = Math.max(ba + 0.06, back0(bt + 0.02)), f1 = low + 0.7, tx = 0.66, lean = (y) => mix(low, back0(top), (y - bt) / (top - bt));
    add(...SIDES.flatMap((s) => [...foot(s, low), ...foot(s, f1)]), pipe([onRail(-1, low), [-tx, top, lean(top)], [tx, top, lean(top)], onRail(1, low)], 0.038, 0.14), ...SIDES.map((s) => pipe([[s * mix(rx, tx, 0.86), mix(bt, top, 0.86), lean(mix(bt, top, 0.86))], onRail(s, f1)], 0.03)), pipe([[-mix(rx, tx, 0.42), mix(bt, top, 0.42), lean(mix(bt, top, 0.42))], [mix(rx, tx, 0.42), mix(bt, top, 0.42), lean(mix(bt, top, 0.42))]], 0.022));
    // кенгурятник: дуга перед решіткою, кільця довкола фар, усе кріпиться до бампера
    { const y0 = S.bumper.y, zb = S.F - S.bumper.d, zg = zb - 0.045, gt = GR.y + GR.h / 2 + 0.05, lt = LP.y + LP.h / 2 + 0.06, lb = LP.y - LP.h / 2 - 0.05, zs = zb + 0.1;
      to('bumperF', pipe([[-0.47, y0 - 0.12, zb + 0.02], [-0.47, y0 - 0.02, zg - 0.03], [-0.5, gt - 0.05, zg], [-0.4, gt, zg + 0.02], [0.4, gt, zg + 0.02], [0.5, gt - 0.05, zg], [0.47, y0 - 0.02, zg - 0.03], [0.47, y0 - 0.12, zb + 0.02]], 0.034, 0.1), pipe([[-0.485, GR.y - GR.h / 2 - 0.0, zg - 0.01], [0.485, GR.y - GR.h / 2 - 0.0, zg - 0.01]], 0.022),
        ...SIDES.flatMap((s) => [pipe([[s * 0.5, lt, zg + 0.01], [s * 0.84, lt - 0.015, zs + 0.02], [s * 0.905, LP.y, zs + 0.1], [s * 0.86, lb, zs + 0.02], [s * 0.485, lb, zg]], 0.023, 0.08), pipe([[s * 0.8, lb, zs - 0.02], [s * 0.8, y0 + 0.06, zs + 0.03]], 0.02), b('matte', 0.014, 0.2, 0.09, '#101112', [s * 0.47, y0 - 0.03, zb - 0.02], undefined, 0.004), P('metal', torus(0.034, 0.011, 16), RED, [s * 0.47, y0 - 0.15, zb - 0.03], [0, H, 0])])); }
    // рамка на даху з фарами
    { const zf0 = wt + 0.14, zf1 = rt - 0.12, X = 0.56, up = (x, z) => U.top(x, z)[1], h = 0.075, at = (x, z) => [x, up(x, z) + h, z], mid = (zf0 + zf1) / 2, yb = Math.max(up(0, zf0), up(0, zf0 + 0.05)) + 0.045;
      add(...SIDES.map((s) => pipe([at(s * X, zf0), at(s * X, mid), at(s * X, zf1)], 0.018, 0.05)), ...[zf0, mix(zf0, zf1, 0.68), zf1].map((z) => pipe([at(-X, z), [0, up(0, z) + 0.052, z], at(X, z)], 0.015, 0.3)), ...SIDES.flatMap((s) => [zf0 + 0.05, mid, zf1 - 0.05].map((z) => b('matte', 0.05, h + 0.012, 0.045, '#101112', [s * X, up(s * X, z) + h / 2 - 0.006, z], undefined, 0.006))));
      const at4 = span(-0.42, 0.42, 4), ly = yb + 0.065; S.high = []; add(pipe([[-0.6, up(X, zf0) + h, zf0], [-0.56, ly - 0.075, zf0 - 0.02], [0.56, ly - 0.075, zf0 - 0.02], [0.6, up(X, zf0) + h, zf0]], 0.014, 0.04));
      for (const x of at4) { add(P('matte', cyl(0.082, 0.06, 0.075, 26), '#141617', [x, ly, zf0 - 0.012], [-H, 0, 0]), P('metal', torus(0.08, 0.008, 26), '#33373a', [x, ly, zf0 - 0.052]), b('matte', 0.024, 0.06, 0.03, '#101112', [x, ly - 0.07, zf0 - 0.01], undefined, 0.006)); S.high.push(P('matte', ball(0.074, 3), '#ffffff', [x, ly, zf0 - 0.048], [0, 0, 0], [1, 1, 0.28])); } }
    add(P('matte', cyl(0.004, 0.007, 0.26, 8), '#0e0f10', [0, c.roof(rz - 0.16) + 0.16, rz - 0.1], [0.42, 0, 0]), b('matte', 0.05, 0.03, 0.08, '#0e0f10', [0, c.roof(rz - 0.16) + 0.05, rz - 0.15], undefined, 0.01));
    add(skin(L.rear, rect(0, 1.17 + Q, 1.3, 0.16, 0.02), [], { color: '#17191b', m: 'matte', off: 0.005 }), ...text(S.badge, 0.12, '#c9ccc9', [0, 1.112 + Q, L.rear(0, 1.17 + Q)[2] + 0.012], 0));
  }
  const lampOf = (s) => { const q = lampPoly(s); return merge([...cup(L.front, q, 0.055, S.race ? 0.8 : 0.55, S.race ? '#2a2d30' : '#e4e7e4', S.race ? 'metal' : 'matte'), P('matte', ball(0.024), '#fff', [s * LP.x, LP.y, L.front(s * LP.x, LP.y)[2] + 0.035])]); };
  for (const s of SIDES) {
    const q = lampPoly(s); add(...(S.race ? [] : [skin(L.front, q, [], { color: '#dfe6e6', m: 'glass', off: 0.002 })]), bead(trace(L.front, q, { closed: true, step: 0.03 }), LP.ring || S.chrome ? 0.02 : 0.012, LP.ring ? 0.02 : 0.009, S.chrome || LP.ring || type === 'niva' ? CH : DK, S.chrome || LP.ring || type === 'niva' ? 'metal' : 'matte', { closed: true }));
    if (!S.race) for (const x of span(-0.36, 0.36, 5)) { const h = LP.h * (LP.r ? 0.44 : 0.46 * Math.sqrt(1 - (x * 2) ** 2)), X = LP.x + x * LP.w, dy = (LP.tilt ?? 0) * x * LP.w; add(bead(trace(L.front, [[s * X, LP.y + dy - h], [s * X, LP.y + dy + h]], { off: -0.004 }), 0.003, 0.002, '#cdd3d2', 'glass', { segs: 2 })); }
    for (const [x, y, wd, h] of S.signal) if (y < yN - 0.02) add(skin(L.front, rect(s * x, y, wd, h, 0.012), [], { color: '#c77a22', m: 'matte', off: 0.008 }), wall(trace(L.front, rect(s * x, y, wd, h, 0.012), { closed: true }), 0, 0.008, '#7a4a16'));
    for (const [x, y, wd, h, color] of S.tails) { const p = rect(s * x, y, wd, h, 0.012); if (color !== 'red') add(skin(L.rear, p, [], { color, m: 'matte', off: 0.012 }), wall(trace(L.rear, p, { closed: true }), 0, 0.012, color)); }
    const [x, y, wd] = S.tails[0], ty = S.tails.filter((q) => q[0] === x), lo = Math.min(...ty.map((q) => q[1] - q[3] / 2)), hi = Math.max(...ty.map((q) => q[1] + q[3] / 2)), xs = S.tails.flatMap((q) => [q[0] - q[2] / 2, q[0] + q[2] / 2]), xl = Math.min(...xs), xh = Math.max(...xs); add(bead(trace(L.rear, rect(s * (xl + xh) / 2, (lo + hi) / 2, xh - xl + 0.008, hi - lo + 0.008, 0.016), { closed: true, step: 0.04 }), 0.016, 0.014, S.chrome ? CH : DK, S.chrome ? 'metal' : 'matte', { closed: true }));
  }
  const tailOf = (s) => merge(S.tails.filter((q) => q[4] === 'red').flatMap(([x, y, wd, h]) => { const p = rect(s * x, y, wd, h, 0.012); return [skin(L.rear, p, [], { m: 'matte', off: 0.012 }), wall(trace(L.rear, p, { closed: true }), 0, 0.012, '#fff'), ...span(-0.35, 0.35, 5).map((t) => bead(trace(L.rear, [[s * x - wd * 0.46, y + t * h], [s * x + wd * 0.46, y + t * h]], { off: 0.012 }), 0.006, 0.002, '#d8b0a8', 'matte', { segs: 2 }))]; }));

  // ---------- бампери ----------
  const BP = S.bumper, path = (front) => { const y = BP.y, M = front ? L.front : L.rear, k = (front ? wN(y) : wT(y)) - 0.01, end = front ? nz(y) : tz(y), dir = front ? 1 : -1, mid = span(-k, k, 14).map((x) => M(x, y)), side = (s) => span(end + dir * 0.03, front ? Math.min(end + BP.wrap, -ax - A - 0.03) : Math.max(end - BP.wrap, ax + A + 0.03), 5).map((z) => L.side(s)(z, y)), l = [...side(-1).reverse(), ...mid, ...side(1)]; return l.map((q) => { const n = Math.hypot(q[3], q[5]) || 1; return [q[0], q[2], q[3] / n, q[5] / n]; }); };
  const d = BP.d, h = BP.h / 2, soft = BP.h > 0.18, sec = soft ? [[-0.03, -h], [d * 0.55, -h], [d * 0.9, -h * 0.72], [d, -h * 0.2], [d, h * 0.45], [d * 0.8, h * 0.82], [d * 0.4, h], [-0.03, h]] : [[0.012, -h], [d * 0.7, -h * 0.94], [d * 0.95, -h * 0.6], [d, 0], [d * 0.95, h * 0.6], [d * 0.7, h * 0.94], [0.012, h], [0.012, h * 0.7], [d * 0.55, h * 0.5], [d * 0.55, -h * 0.5], [0.012, -h * 0.7]];
  for (const front of [true, false]) {
    const n = front ? 'bumperF' : 'bumperR', dir = front ? -1 : 1, p = path(front), zb = p[Math.floor(p.length / 2)][1] + dir * d, body = BP.color === 'body', shift = (k) => p.map(([x, z, a, q]) => [x + a * k, z + q * k, a, q]);
    to(n, sweep(p, BP.y, sec, body ? '#fff' : BP.color, body ? 'paint' : BP.h > 0.18 ? 'matte' : 'metal'), ...SIDES.map((s) => b('metal', 0.05, 0.06, 0.12, '#2b2a28', [s * 0.45, BP.y, zb - dir * (d + 0.03)])));
    if (BP.strip || soft) to(n, sweep(shift(d - 0.004), BP.y + (soft ? h * 0.12 : 0), [[0, -0.018], [0.012, -0.014], [0.012, 0.014], [0, 0.018]], '#17181a', 'matte'));
    if (BP.cap) for (const q of [p.slice(0, 6), p.slice(-6)]) to(n, sweep(q, BP.y, sec.map(([o, y]) => [o > 0.02 ? o + 0.007 : o, y * 1.1]), BP.cap, 'matte')); // гумові ікла на кутах
    if (BP.horns) for (const s of SIDES) to(n, b('metal', 0.05, 0.17, 0.05, CH, [s * 0.38, BP.y + 0.01, zb], undefined, 0.02));
    if (BP.intake && front) to(n, ...[0, 1, 2].map((i) => b('matte', 0.72, 0.016, 0.012, '#08090a', [0, BP.y - h * 0.3 - i * 0.026, zb - 0.0])), ...SIDES.map((s) => P('matte', cyl(0.045, 0.045, 0.02, 22), '#0b0c0c', [s * 0.52, BP.y - h * 0.35, zb + 0.034], [H, 0, 0])), ...SIDES.map((s) => P('metal', ball(0.036, 3), '#c9cecd', [s * 0.52, BP.y - h * 0.35, zb + 0.03], [0, 0, 0], [1, 1, 0.5])));
    if (BP.guard && front) to(n, ...SIDES.map((s) => P('metal', cap(0.03, 0.42), '#1c1d1e', [s * 0.33, BP.y + 0.14, zb - 0.045])), ...[0.3, 0.02].map((y) => P('metal', cap(0.03, y > 0.1 ? 0.66 : 1.0), '#1c1d1e', [0, BP.y + y + 0.05, zb - 0.045], [0, 0, H])));
    if (front && V.cls === 4) to(n, ...winchOf(zb, BP.y - h * 0.62));
    if (type === 'niva' && front) to(n, ...SIDES.map((s) => P('metal', torus(0.03, 0.009, 16), '#8a2a1c', [s * 0.42, BP.y - 0.1, zb + 0.02], [0, H, 0])));
    const onTail = !front && S.trunk && 0, py = BP.y + (front && V.cls === 4 ? 0.042 : soft ? -0.012 : 0), pz = zb + dir * 0.008, ry = front ? Math.PI : 0; to(n, b('matte', 0.52, 0.114, 0.008, '#e3e1d6', [0, py, pz + dir * 0.003]), b('matte', 0.535, 0.128, 0.006, '#141515', [0, py, pz]), ...[-0.2, 0.2].map((x) => P('metal', cyl(0.006, 0.006, 0.012, 8), DK, [x, py + 0.042, pz + dir * 0.004], [H, 0, 0])), ...letters(S.plate, 0.07, '#1b1c1e', [0, py - 0.05, 0]).map((q) => { const m = q.userData.m; q.rotateY(ry).translate(0, 0, pz + dir * 0.0075); q.userData.m = m; return q; }));
  }

  // ---------- кузов пікапа ----------
  if (S.bed) {
    const [a, q, fl] = S.bed, k = hw - (S.raid ? 0.26 : 0.17), t = c.top(1.5), len = q - a, mz = (a + q) / 2, IN2 = '#2a2b2c', box = Math.min(k - 0.2, V.track / 2 - S.width / 2 - 0.14); // box: внутрішній край кожуха над колесом, за ним стоять пружини
    add(b('matte', 2 * k, 0.03, len, IN2, [0, fl, mz]), ...span(-k + 0.09, k - 0.09, 9).map((x) => b('matte', 0.05, 0.012, len - 0.02, '#363839', [x, fl + 0.02, mz])), ...SIDES.flatMap((s) => [b('paint', 0.02, t - fl - 0.05, len, '#fff', [s * k, (t + fl) / 2 - 0.025, mz]), ...(S.lift ? [b('matte', 0.012, r + A - fl + 0.03, A * 2, '#1d1c1a', [s * (k + 0.018), (r + A + fl) / 2, ax])] : []), ...(r + A > fl ? [b('matte', k - box, r + A - fl + 0.02, A * 1.9, '#232425', [s * (k + box) / 2, (r + A + fl) / 2, ax], undefined, 0.05)] : []), ...(S.raid ? [] : [bead(trace(L.top, [[s * (k + 0.045), a], [s * (k + 0.05), S.bed[1] - 0.02]]), 0.085, 0.012, '#1b1c1d')])]), b('paint', 2 * k, t - fl, 0.02, '#fff', [0, (t + fl) / 2, a]), b('paint', 2 * k, t - fl, 0.02, '#fff', [0, (t + fl) / 2, q]));
    if (!S.raid) for (const s of SIDES) seam(L.side(s), [[a - 0.05, S.sill + 0.05], [a - 0.05, c.top(a) - 0.02]], false, 0.02); const gx = S.gate ?? 0.66, gy = fl - 0.04; seam(L.rear, [[-gx, yT], [-gx, gy], [gx, gy], [gx, yT]]); zone2.at = (x, y, z) => z > q - 0.03; zone2.cut = [(x, y) => y - gy, (x) => gx - x, (x) => gx + x]; add(b('matte', 0.2, 0.05, 0.02, '#141515', [0, t - (S.badge ? 0.06 : 0.14), S.R - 0.0], undefined, 0.008));
    const hz = a + 0.12; if (S.hoop !== false) add(...SIDES.flatMap((s) => { const at = (z) => [s * (k + 0.045), L.top(s * (k + 0.045), z)[1], z], rod = (p, e, R) => P('metal', new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...p), new THREE.Vector3(...e)), 1, R, 14), '#1c1d1e'), plate = (z) => b('matte', 0.09, 0.016, 0.12, '#101112', [at(z)[0], at(z)[1] + 0.01, z], undefined, 0.006); return [rod(at(hz), [s * 0.585, t + 0.5, hz], 0.032), rod(at(hz + 0.62), [s * 0.61, t + 0.44, hz + 0.02], 0.026), plate(hz), plate(hz + 0.62)]; }), P('metal', cap(0.032, 1.14), '#1c1d1e', [0, t + 0.5, hz], [0, 0, H]), ...SIDES.map((s) => P('metal', cyl(0.07, 0.07, 0.05, 22), '#26282a', [s * 0.3, t + 0.58, hz - 0.02], [H, 0, 0])), ...SIDES.map((s) => P('matte', cyl(0.06, 0.06, 0.01, 22), '#d6dbd8', [s * 0.3, t + 0.58, hz - 0.05], [H, 0, 0])));
  }

  // ---------- низ: підлога, рама, підвіска, вихлоп ----------
  zone = 'inner'; const [, , sz0] = V.seat, tr0 = V.track, fEnd = Math.min(S.R - 0.1, S.bed ? S.R - 0.1 : 9); add(b('matte', V.track - S.width - 0.14, 0.06, cabEdge - base - 0.1, '#25211c', [0, S.sill + 0.04, (cabEdge + base) / 2]), b('matte', w - (S.raid ? 0.42 : 0.2), 0.06, 2 * (ax - A), '#25211c', [0, S.sill + 0.04, 0]));
  if (sz0 - 0.95 < -ax + A) { // водій сидить над передніми колесами: підлога, щит і надколісники, щоб під ногами не світилася земля
    // xo, z0: край полиці над колесом, щоб не стирчала крізь крило й фару
    const xi = tr0 / 2 - S.width / 2 - 0.05, z0 = Math.max(-ax - A - 0.02, S.F + 0.2), z1 = -ax + A + 0.02, xo = Math.min(hw - 0.05, ...[z0, z1].map((z) => L.side(1)(z, S.raid ? Math.min(r + A, c.top(z) - 0.16) : r + A + 0.02)[0] - 0.025)), f0 = Math.max(S.F + 0.14, sz0 - 1.02), h = Math.min(r + A + 0.02, S.raid ? c.top(z0) - 0.12 : 9) - S.sill; add(b('matte', 2 * xi, 0.03, sz0 - f0 + 0.3, '#25211c', [0, S.sill + 0.055, (sz0 + 0.3 + f0) / 2]), b('matte', w - 0.24, V.seat[1] - 0.5 - S.sill, 0.03, '#26241f', [0, (V.seat[1] - 0.5 + S.sill) / 2, f0]));
    if (!open) add(b('matte', w - 0.2, S.belt - S.sill - (S.home ? 0.2 : 0), 0.03, '#26241f', [0, (S.belt + S.sill) / 2 - (S.home ? 0.1 : 0), S.F + 0.17]), ...SIDES.map((s) => b('matte', 0.03, S.belt - S.sill - (S.home ? 0.3 : 0.14), base - S.F + 0.04, '#26241f', [s * Math.min(hw - 0.09, c.plan(S.F) - S.rc * 0.55 - c.nose(S.sill) * 0.7 - (S.home ? 0.15 : 0)), (S.belt + S.sill) / 2 - 0.05, (base + S.F) / 2 + 0.08])));
    for (const s of SIDES) add(b('matte', 0.03, h, z1 - z0, '#2b2721', [s * xi, S.sill + h / 2, (z0 + z1) / 2]), b('matte', xo - xi, 0.03, z1 - z0, '#2b2721', [s * (xo + xi) / 2, S.sill + h, (z0 + z1) / 2]), ...(f0 < -ax - A ? [b('matte', hw - xi - 0.06, 0.03, -ax - A - f0, '#25211c', [s * (hw - 0.06 + xi) / 2, S.sill + 0.055, (f0 - ax - A) / 2])] : []));
  }
  if (S.bed) add(b('matte', 0.9, 0.05, fEnd - cabEdge, '#1d1c1a', [0, S.sill + 0.06, (fEnd + cabEdge) / 2]), b('matte', 2 * c.gw(S.belt) - 0.12, S.belt - S.sill - 0.05, 0.03, TRIM, [0, (S.belt + S.sill) / 2 - 0.02, rb - 0.06]));
  else if (!S.home) { const zs = S.trunk ? rb - 0.1 : S.R - 0.14; (S.trunk ? add : (g) => to('trunk', g))(b('matte', w - 0.2 - (S.trunk ? 0 : S.rc * 1.5), S.belt - S.sill - 0.1, 0.03, TRIM, [0, (S.belt + S.sill) / 2, zs])); if (S.trunk) add(b('matte', w - 0.22, 0.02, zs - S.rows[0] - 0.3, '#3a342a', [0, S.belt - 0.05, (zs + S.rows[0] + 0.3) / 2]), b('matte', w - 0.3, 0.05, S.R - rb, '#1d1c1a', [0, S.sill + 0.04, (S.R + rb) / 2 - 0.05])); }
  for (const s of SIDES) { const xi = V.track / 2 - S.width / 2 - 0.06, xo = hw - 0.06; const up = 0; add(b('matte', 0.03, r + A + up - S.sill, A * 2 + 0.05, S.bed ? '#1d1c1a' : IN, [s * xi, (r + A + up + S.sill) / 2, ax])); if (!S.bed) add(b('matte', xo - xi, 0.05, A * 2 + 0.05, IN, [s * (xi + xo) / 2, r + A + 0.03, ax], undefined, 0.02)); }
  const tr = V.track; if (!S.raid) add(P('metal', cyl(0.025, 0.025, 0.4, 12), RU, [hw - 0.4, S.sill - 0.03, S.R - 0.12], [H, 0, 0]));
  const flapB = V.wheelR * 0.46, flapH = S.sill + 0.06 - flapB; // бризковик висить від днища (планка) майже до землі, хоч який високий поріг
  for (const s of SIDES) for (const z of [-ax, ax]) add(b('matte', S.width + 0.03, flapH, 0.012, '#141414', [s * tr / 2, flapB + flapH / 2, z + A + 0.035 + flapH * 0.05], [-0.1, 0, 0]), b('metal', S.width + 0.05, 0.022, 0.03, '#2b2a28', [s * tr / 2, S.sill + 0.03, z + A + 0.03]));
  const chassis = undercarriage(type, V, S, r + A - 0.03, S.sill);
  add(...SIDES.map((s) => b('metal', 0.07, 0.07, S.R - S.F - 0.5, '#2a2825', [s * 0.36, S.sill - 0.03, 0])), P('metal', cyl(0.05, 0.05, S.R - S.F - 1.4, 12), '#3a3632', [0.05, r, 0.1], [H, 0, 0]), b('metal', 0.32, 0.24, 0.6, '#2d2b28', [0, S.sill, -ax + 0.75], undefined, 0.05), b('metal', 0.5, 0.16, 0.6, '#3b3731', [-0.3, S.sill - 0.02, ax - 0.85], undefined, 0.04), P('metal', cyl(0.03, 0.03, 2.2, 10), RU, [hw - 0.42, S.sill - 0.05, 0.1], [H, 0, 0]), P('metal', cyl(0.075, 0.075, 0.55, 14), RU, [hw - 0.42, S.sill - 0.05, 0.6], [H, 0, 0]));
  zone = 'body';

  // ---------- двірники, антена, речі на даху ----------
  { const [xa, ya] = [c.gw(S.belt) - 0.2, S.belt + 0.05]; for (const x of S.F + 0.3 > ws ? [-0.42, 0.2] : [-xa + 0.12, 0.02]) add(bead(trace(U.front, [[x, ya - 0.01], [x + 0.5, ya + 0.035]], { off: 0.012 }), 0.012, 0.01, '#101111'), bead(trace(U.front, [[x + 0.12, ya - 0.03], [x + 0.26, ya + 0.012]], { off: 0.02 }), 0.012, 0.008, '#1b1c1d')); const q = U.top(-0.4, wt + 0.18); if (!S.trek) add(P('metal', cyl(0.002, 0.004, 0.5, 6), DK, [-0.4, q[1] + 0.22, wt + 0.3], [0.5, 0, 0])); }
  if (S.rack) add(...[0.1, 1.0].map((z) => b('metal', 1.2, 0.03, 0.03, DK, [0, roofY + 0.07, z])), ...[-0.55, 0, 0.55].map((x) => b('metal', 0.025, 0.025, 1.0, DK, [x, roofY + 0.08, 0.55])), ...[-0.55, 0.55].flatMap((x) => [0.1, 1.0].map((z) => b('metal', 0.025, 0.11, 0.025, DK, [x, roofY + 0.02, z]))));
  if (S.spare) { const z = S.R + 0.15; to('spare', ...wheelOf('offroad', r * 0.96, 0.2).map((g) => { const m = g.userData.m; g.rotateY(H).translate(0.12, 1.14, z); g.userData.m = m; return g; })); to('trunk', b('metal', 0.3, 0.12, 0.09, DK, [0.12, 1.14, S.R + 0.02])); }
  if (S.ladder) add(b('metal', 0.7, 0.05, 0.7, '#9a9d98', [0, roofY + 0.0, -0.5], undefined, 0.02), b('metal', 0.5, 0.03, 0.5, DK, [0, roofY, 1.0], undefined, 0.01), ...[-0.62, -0.44].map((x) => P('metal', cap(0.012, 1.35), DK, [x, 1.35, S.R + 0.06])), ...[0, 1, 2, 3, 4].map((i) => P('metal', cap(0.009, 0.18), DK, [-0.53, 0.8 + i * 0.27, S.R + 0.06], [0, 0, H])));
  if (S.hatch || S.trunk) { const y = S.hatch ? S.belt - 0.14 : yT - 0.1, q = L.rear(0.1, y); add(b('metal', 0.14, 0.028, 0.03, S.chrome ? CH : DK, [0, y, q[2] + 0.008], undefined, 0.008)); }

  if (S.split) { // вантажівка: козирок над склом, прожектори на даху, дуга перед решіткою, підніжки
    const yv = c.roof(wt + 0.1), q = U.front(0, yv - 0.05)[2], up = U.top(0, wt + 0.3)[1], zb = S.F - S.bumper.d; zone = 'body';
    add(b('matte', 2 * c.gw(yRoof) - 0.1, 0.02, 0.34, '#1a1c1e', [0, yv + 0.0, q - 0.08], [0.28, 0, 0], 0.008), ...SIDES.map((s) => b('matte', 0.02, 0.12, 0.24, '#1a1c1e', [s * (c.gw(yRoof) - 0.06), yv - 0.03, q - 0.03], [0.28, 0, 0], 0.008)));
    add(P('metal', cap(0.024, 1.7), '#1d1f21', [0, up + 0.07, wt + 0.3], [0, 0, H]), ...[-0.66, -0.24, 0.24, 0.66].flatMap((x) => [P('matte', cyl(0.1, 0.08, 0.09, 26), '#1d1f21', [x, up + 0.15, wt + 0.26], [H, 0, 0]), P('glass', cyl(0.088, 0.088, 0.012, 26), '#f3f6ef', [x, up + 0.15, wt + 0.21], [H, 0, 0]), b('metal', 0.03, 0.12, 0.03, '#2b2d2f', [x, up + 0.05, wt + 0.3])]));
    to('bumperF', ...[1.16, 1.4].map((y) => P('metal', cap(0.028, y < 1.3 ? 1.5 : 1.2), '#1c1e20', [0, y, zb - 0.03], [0, 0, H])), ...SIDES.map((s) => P('metal', cap(0.028, 0.46), '#1c1e20', [s * 0.62, 1.2, zb - 0.02])), b('metal', 1.5, 0.03, 0.34, '#8f9496', [0, S.bumper.y - 0.2, S.F + 0.05], [0.45, 0, 0], 0.01));
    for (const s of SIDES) add(b('metal', 0.16, 0.05, 0.4, '#2a2c2e', [s * (hw - 0.17), S.sill + 0.0, -ax - A - 0.24], undefined, 0.012), P('metal', cyl(0.3, 0.3, 1.1, 28), '#a9adae', [s * (hw - 0.36), S.sill - 0.12, 0.05], [H, 0, 0]), ...[-0.3, 0.3].map((d) => P('metal', cyl(0.306, 0.306, 0.05, 28), '#3a3c3e', [s * (hw - 0.36), S.sill - 0.12, 0.05 + d], [H, 0, 0])));
  }
  if (S.sign) { const y = c.roof(wt) - 0.1, q = U.front(0, y); add(b('matte', 1.3, 0.17, 0.04, '#0d0e0f', [0, y, q[2] - 0.012], [-0.3, 0, 0], 0.012), ...letters(S.sign, 0.075, '#f0a52a', [0, 0, 0]).map((g) => { const m = g.userData.m; g.rotateY(Math.PI).rotateX(-0.3).translate(0, y - 0.035, q[2] - 0.028); g.userData.m = m; return g; })); } // маршрут

  // ---------- салон ----------
  zone = 'inner'; const [sx, sy, sz] = V.seat, dz = sz - 0.62, dy = sy - 0.36, zp = Math.max(dz - 0.34, zf(S.belt) + 0.08);
  if (S.benches) for (const s of SIDES) for (const [i, z] of [0.225, 1.175].entries()) to(`r${i + 1}${s < 0 ? 'L' : 'R'}`, b('matte', 0.4, 0.12, 0.94, IN, [s * 0.66, 0.92, z], undefined, 0.04), b('matte', 0.05, 0.3, 0.94, IN, [s * 0.84, 1.14, z], undefined, 0.02), ...[-0.36, 0.36].flatMap((k) => [b('metal', 0.03, 0.86 - S.sill - 0.07, 0.03, '#3a3d3c', [s * 0.52, (0.86 + S.sill + 0.07) / 2, z + k]), b('metal', 0.03, 0.86 - S.sill - 0.07, 0.03, '#3a3d3c', [s * 0.8, (0.86 + S.sill + 0.07) / 2, z + k])])); // лави вздовж бортів: кожна з двох половин
  const hook0 = c.roof(wt + 0.1) - 0.15, hookZ = Math.min(wt + 0.12, c.front(hook0) + 0.08), ceil = Math.min(...[-0.15, 0, 0.15].flatMap((x) => [0, 0.06].map((d) => U.top(x, hookZ + d)[1]))) - 0.034, hookY = Math.min(hook0, ceil - 0.06), /* не врізається в стелю */ toward = Math.atan2(sx, sz - hookZ) * 0.5, ahead = (d) => [Math.sin(toward) * Math.cos(0.12) * d, hookY - Math.sin(0.12) * d, hookZ + Math.cos(toward) * Math.cos(0.12) * d]; // салонне дзеркало: під верхом лобового скла, обличчям до водія
  const FIT = fitOut({ type, V, S, L, c, w, dz, dy, zp, wt, add, to, arch: A + 0.045, hook: [hookY, hookZ], cabEnd: S.bed ? S.bed[0] : Math.min(rb, S.R - 0.2) });
  { // верх панелі тягнеться до самого скла, а підвіконня закриває верх дверей
    const zd = Math.max(dz - 0.11, zf(S.belt) + 0.09), yd = dy + 0.06, k = c.gw(S.belt) - 0.03 - (open ? 0 : S.rg * 0.5), z = (x) => c.front(S.belt) + S.bowG * (x / hw) ** 2 + 0.012, shelf = [...span(-k, k, 12).map((x) => [x, z(x)]), [k, zd], [-k, zd]], flat = (x, q) => [x, mix(Math.max(S.belt + 0.028, B.lid(x, z(x)) + 0.014), yd, clamp((q - z(x)) / (zd - z(x)))), q, 0, 1, 0];
    add(skin(flat, shelf, [], { color: TRIMS[type].top, m: 'matte', edge: 0.3 }));
    const zs = span(zf(S.belt) + S.rg * 0.9 + 0.11, zr(S.belt) - S.rg * 0.9 - 0.1, 10), sill = [[-0.035, -0.085], [0.045, -0.085], [0.045, 0.034], [0.01, 0.045], [-0.025, 0.034], [-0.035, 0.01]];
    zone = 'body'; for (const s of SIDES) add(sweep(zs.map((q) => [s * (c.gw(S.belt) - 0.045), q, -s, 0]), S.belt, sill, TRIMS[type].top, 'matte')); zone = 'inner';
  }
  const look = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, toward, 0, 'YXZ'))).toArray().slice(0, 3); // спершу нахил, тоді поворот: верхній край рамки лишається рівним, як і в живого скла
  mirrors.C = { on: 'inner', p: ahead(0.0152), tilt: 0.12, yaw: toward, near: S.split || S.home ? 0.3 : Math.max(0.3, sz - hookZ + 0.2) }; // ближче за сидіння салонне дзеркало не показує: там тіло гравця
  add(...SIDES.map((s) => b('matte', 0.36, 0.014, 0.13, '#6a6353', [s * sx, c.roof(wt + 0.15) - 0.07, wt + 0.2], [0.25, 0, 0], 0.006)), b('matte', 0.24, 0.065, 0.02, '#111212', [0, hookY, hookZ], look, 0.01), b('metal', 0.225, 0.052, 0.004, '#aebabb', ahead(0.012), look), P('metal', cyl(0.006, 0.006, Math.max(0.09, ceil - hookY), 8), '#111212', [0, hookY + 0.01 + Math.max(0.09, ceil - hookY) / 2, hookZ - 0.012]));

  // ---------- знімні двері й задня кришка: вирізаємо їх із готового кузова ----------
  S.doors.forEach(([da, dq], row) => { const low = S.sill + 0.075, R2 = A + 0.045, hi = (z) => c.roof(z) - S.rr * 0.42;
    /* вище й нижче підвіконня край дверей іде по-різному: ріжемо двічі, щоб трикутники на межі не тягли за собою скалок */
    const high = [(x, y) => y - S.belt, (x, y, z) => z - Math.max(da, zf(y) + S.rg * 0.5 + 0.018), (x, y, z) => Math.min(dq, zr(y) - S.rg * 0.5 - 0.02) - z, (x, y, z) => hi(z) - y], deep = [(x, y) => S.belt - y, (x, y, z) => z - da, (x, y, z) => dq - z, (x, y) => y - low, (x, y, z) => hi(z) - y, (x, y, z) => Math.hypot(z + ax, y - r) - R2, (x, y, z) => Math.hypot(z - ax, y - r) - R2];
    for (const s of SIDES) {
      const M = L.side(s), top = c.top(da) - S.rs * 0.6, line = [...span(top, low, 6).map((y) => [clear(da, y), y]), ...span(da, dq, 10).slice(1, -1).map((z) => { let y = low; for (const k of [-ax, ax]) { const f = R2 ** 2 - (z - k) ** 2; if (f > 0) y = Math.max(y, r + Math.sqrt(f)); } return [z, y]; }), ...span(low, top, 6).map((y) => [clear(dq, y), y])];
      for (const cut of [high, deep]) carve(out, `${row ? 'rear' : 'door'}${s < 0 ? 'L' : 'R'}`, (x, y, z) => s * x > (y > S.belt ? c.gw(y) - (y < S.belt + 0.09 ? 0.2 : 0.13) : Math.min(hw, c.gw(S.belt)) - 0.2), cut); add(wall(trace(M, line), 0, -0.047, '#fff', 'paint', false));
    }
    for (const g of glass) if (g.userData.part === 'left' || g.userData.part === 'right') { g.computeBoundingBox(); const z = (g.boundingBox.min.z + g.boundingBox.max.z) / 2; if (z > da && z < dq) g.userData.part += row ? 'B' : 'D'; }
  });
  if (zone2.cut && !S.home) carve(out, BACK, zone2.at, zone2.cut);
  if (S.split) { // проміжок між кабіною й кузовом: вирізаємо обшивку, ставимо стінки, запаску й випуск
    const [g0, g1] = S.split, h = c.top(g1) - S.sill; carve(out, 'gap', (x, y, z) => z > g0 - 0.3 && z < g1 + 0.3, [(x, y, z) => z - g0, (x, y, z) => g1 - z, (x, y) => y - S.sill + 0.02]); carve(out, 'gap', (x, y, z) => y > S.belt && z > g0 - 0.3 && z < g1 + 0.3, [(x, y) => y - S.belt - 0.05, (x, y, z) => z - c.rear(y) - 0.02, (x, y, z) => g1 - z]); for (let i = out.length - 1; i >= 0; i--) if (out[i].userData.part === 'gap') out.splice(i, 1);
    zone = 'body'; add(b('paint', w - 0.07, c.top(g0) - S.sill - 0.04, 0.03, '#fff', [0, (c.top(g0) + S.sill) / 2, g0 - 0.01], undefined, 0.01), b('paint', w - 0.07, h - 0.03, 0.03, '#fff', [0, S.sill + h / 2, g1 + 0.01], undefined, 0.01), b('metal', 0.9, 0.1, g1 - g0 + 0.2, '#26282a', [0, S.sill + 0.02, (g0 + g1) / 2]),
      P('metal', cyl(0.06, 0.06, 1.7, 20), '#8d9092', [-0.98, S.sill + 0.95, (g0 + g1) / 2]), P('matte', cyl(0.09, 0.09, 0.8, 20), '#2a2c2e', [-0.98, S.sill + 0.75, (g0 + g1) / 2]), P('metal', cyl(0.062, 0.05, 0.16, 20), '#5f6264', [-0.98, S.sill + 1.86, (g0 + g1) / 2 + 0.03], [0.5, 0, 0]));
  }
  if (S.home) buildHouse(roomPlan(type), add, to, (z) => { zone = z; }, wheelOf(S.wheel, r * 0.92, 0.24)); else if (S.split) to('spare', ...wheelOf(S.wheel, r * 0.92, 0.24).map((g) => { const m = g.userData.m; g.rotateY(H).translate(0.3, S.sill + r * 0.92 + 0.12, (S.split[0] + S.split[1]) / 2 + 0.01); g.userData.m = m; return g; }));
  if (GUNRACKS[type] && !S.home) { const G = Object.values(GUNRACKS[type]), lo = Math.min(...G.map((g) => g[1])) - 0.13, hi = Math.max(...G.map((g) => g[1])) + 0.1, boot = bedSpares(type)?.boot, at = boot ? () => G[0][2] - 0.1 : (y) => zr(y) + 0.02, DARK = '#15171a'; // тримачі зброї на задньому склі чи за диваном: дві рейки з гачками
    for (const s of SIDES) { add(slab('metal', at(lo), lo, at(hi), hi, 0.03, 0.014, DARK).translate(s * 0.34, 0, 0)); for (const [, y, q] of G) add(b('matte', 0.035, 0.018, q - at(y) + 0.05, DARK, [s * 0.34, y - 0.065, (q + at(y)) / 2 + 0.03]), b('matte', 0.035, 0.05, 0.014, '#7d2a1c', [s * 0.34, y - 0.045, q + 0.05])); } }
  { const Z = bedSpares(type), R = V.wheelR + 0.014, W = S.width, RED = '#c8281e'; if (Z) for (const n of ['spare1', 'spare2'].filter((k) => Z[k])) { // запаски в кузові: сторч поруч за кабіною, кожну тримає червоний ремінь через протектор
    const [x, y, q] = Z[n], pull = (g) => { const m = g.userData.m; g.translate(x, y, q); g.userData.m = m; return g; }, band = (wd, k, color, dx = 0) => Array.from({ length: 22 }, (_, i) => { const a = mix(-1.95, 1.95, i / 21); return b('matte', wd, 0.012, R * 0.2, color, [x + dx, y + Math.cos(a) * (R + k), q + Math.sin(a) * (R + k)], [a, 0, 0], 0.002); });
    if (Z.tilt !== undefined) { to(n, ...wheelOf(S.wheel, V.wheelR, W).map((g) => { const m = g.userData.m; g.rotateZ(H).rotateX(Z.tilt).translate(x, y, q); g.userData.m = m; return g; }), P('metal', cyl(0.05, 0.05, 0.03, 12), '#6e7372', [x, y + W * 0.4, q])); continue; } // лежить у ніші чи в багажнику
    to(n, ...wheelOf(S.wheel, V.wheelR, W).map(pull), ...band(W * 0.46, 0, RED), ...band(W * 0.12, 0.005, '#1b1c1d'), b('metal', W * 0.52, 0.05, 0.02, '#2c2f31', [x, y + Math.cos(1.25) * (R + 0.012), q + Math.sin(1.25) * (R + 0.012)], [1.25 - H, 0, 0], 0.006),
      ...[-1, 1].map((e) => b('matte', W * 0.8, 0.07, 0.07, '#1b1c1d', [x, y - V.wheelR * 0.93, q + e * V.wheelR * 0.5], [e * 0.45, 0, 0], 0.008))); } }
  for (const g of out) if (!g.boundingBox) g.computeBoundingBox();
  const names = [...new Set(out.map((g) => g.userData.part))], part = Object.fromEntries(names.map((n) => [n, merge(out.filter((g) => g.userData.part === n))])), panes = Object.fromEntries(['front', 'rear', 'left', 'right', 'leftD', 'rightD', 'leftB', 'rightB'].filter((n) => glass.some((g) => g.userData.part === n)).map((n) => [n, merge(glass.filter((g) => g.userData.part === n))]));
  const rim = wheelGeo(type);
  const lean = {}; { const tilt = (map, a, q) => { const [p0, p1, p2] = [map(a, q), map(a + 0.04, q), map(a, q + 0.04)].map((k) => new THREE.Vector3(k[0], k[1], k[2])), n = p1.sub(p0).cross(p2.sub(p0)).normalize(); return n; }, turn = (n, out) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.dot(out) < 0 ? n.negate() : n); const z = S.neck ? S.neck[0] : (V.rear ? -1 : 1) * Math.min(ax + A + 0.15, (V.rear ? -S.F : S.R) - S.bow - S.rc - 0.13), y = S.neck ? S.neck[1] : c.top(z) - (S.rail ? 0.36 : 0.21); ports.fuel = [L.side(1)(z, y)[0], y, z]; lean.fuel = turn(tilt(L.side(1), z, y), new THREE.Vector3(1, 0, 0)); if (!open) { const py = S.portY ?? 1.12; ports.water = [0.3, py, L.front(0.3, py)[2]]; ports.oil = [-0.3, py, L.front(-0.3, py)[2]]; for (const [k, x] of [['water', 0.3], ['oil', -0.3]]) lean[k] = turn(tilt(L.front, x, S.portY ?? 1.12), new THREE.Vector3(0, 0, -1)); } }
  if (import.meta.env?.DEV) setTimeout(() => { const B = partBoxes(type); for (const [k, o] of Object.entries(B)) if (!k.startsWith('wheel') && o.some((q, i) => Math.abs(q - (PARTSPOTS[type]?.[k]?.[i] ?? 9)) > 0.03)) { console.warn('LOG', type, k, 'partspots.js не збігається з моделлю:', JSON.stringify(B)); break; } });
  if (import.meta.env?.DEV) for (const k of Object.keys(ports)) if (Math.hypot(...ports[k].map((q, i) => q - (PORTS[type][k]?.[i] ?? 9))) > 0.02) console.warn('LOG', type, k, 'PORTS не збігається з моделлю:', ports[k].map((q) => +q.toFixed(3)));
  return (cache[type] = { mirrors, run: chassis, roofAt: [0, U.top(0, mix(wt, rt, 0.42))[1], mix(wt, rt, 0.42)], ports, lean, whole: () => merge(out.filter((g) => ['body', 'inner', 'doorL', 'doorR', 'rearL', 'rearR', 'seat', 'spare', 'spare1', 'spare2', BACK].includes(g.userData.part) || isChair(g.userData.part))), part, panes, lampL: lampOf(-1), lampR: lampOf(1), high: S.high ? merge(S.high) : null, tailL: tailOf(-1), tailR: tailOf(1), lid: LID, back: BACK, bed: !!S.bed, hatch: !S.trunk && !S.bed, lidded: open, hinge: [0, c.top(hr) + 0.01, hr], rim, rimAt: FIT.rimAt, screens: [FIT.cluster, FIT.deck], wheel: merge(wheelOf(S.wheel, V.wheelR, S.width)), lampAt: [LP.x, LP.y, L.front(LP.x, LP.y)[2]],
    bars: Object.fromEntries((RACKS[type] ?? []).filter(([, name]) => name.startsWith('Дах') && !S.rack).map(([slot, , , y, z]) => [slot, merge([-0.17, 0.17].flatMap((d) => { const k = c.gw(yRoof) - 0.06; return [b('metal', 2 * k + 0.06, 0.025, 0.04, DK, [0, y - 0.014, z + d]), ...SIDES.map((q) => b('metal', 0.05, y - roofY + 0.05, 0.05, DK, [q * k, (y + roofY) / 2 - 0.03, z + d]))]; }))])) });
}
const RU = '#5d3a26';
const GL = { color: '#a9c0bd', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide };
const glassMat = new THREE.MeshStandardMaterial(GL);
/** Скло очима того, хто в салоні: легкий відтінок і світлий верхній край, за яким видно, як шибка йде вниз. */
const innerGlass = new THREE.MeshStandardMaterial({ ...GL, color: '#8fb3a8', opacity: 0.2, roughness: 0.15 }), rimGlass = new THREE.MeshStandardMaterial({ color: '#a8d6c6', roughness: 0.25, transparent: true, opacity: 0.85, emissive: '#3c6256', emissiveIntensity: 0.35 }), brims = new Map();
/** Верхній край шибки: верхня опукла межа її точок уздовж авто. */
function brim(geo) {
  let g = brims.get(geo.uuid); if (g) return g; const P = geo.attributes.position, all = Array.from({ length: P.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i)).sort((a, b) => a.z - b.z || a.y - b.y), hull = [];
  for (const q of all) { while (hull.length > 1) { const a = hull.at(-2), b = hull.at(-1); if ((b.z - a.z) * (q.y - a.y) - (b.y - a.y) * (q.z - a.z) >= -1e-7) hull.pop(); else break; } hull.push(q); }
  const pts = hull.filter((q, i) => !i || q.distanceTo(hull[i - 1]) > 0.004); g = pts.length > 1 ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), pts.length * 6, 0.0035, 5) : new THREE.BufferGeometry(); brims.set(geo.uuid, g); return g;
}
/** Залишки гартованого скла: зубці по краю рами. */
const shardMat = detailed(new THREE.MeshStandardMaterial({ ...GL, opacity: 0.5 }), 'float eg = min(min(vEdge.x, 1. - vEdge.x), min(vEdge.y * .6, (1. - vEdge.y) * 1.6)); if (eg > .015 + .085 * pow(pN(vec3(vEdge * vec2(17., 13.), 3.)), 2.)) discard; diffuseColor.rgb *= 1.25;');
{ const old = shardMat.onBeforeCompile; shardMat.onBeforeCompile = (s) => { old(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vEdge;'); }; }
/** Лобове скло: від кожного удару розходиться павутиння тріщин. */
const webMat = (web) => detailed(new THREE.MeshStandardMaterial({ ...GL, opacity: 0.22 }), `float ck = 0., fr = 0.; for (int i = 0; i < 8; i++) { vec3 h = uWeb[i]; if (h.z <= 0.) continue; vec2 q = (vObj.xy - h.xy) * vec2(1., 1.25); float d = length(q), R = .16 + .5 * h.z, a = atan(q.y, q.x) + (pN(vec3(vObj.xy * 11., h.x * 9.)) - .5) * .28, n = 5. + 3. * h.z, f = exp(-d * d / (R * R));
  float ray = abs(fract(a * n / 3.14159 + h.x * 7.) - .5) * 3.14159 / n * d, ring = abs(fract(d * 17. + floor(a * n / 3.14159) * .37 + h.y * 5.) - .5) / 17.; float px = .0011 + fwidth(d) * .6; ck = max(ck, (smoothstep(px, 0., ray) * step(d, R * 1.5) + smoothstep(px, 0., ring) * step(d, R * .62) * .8) * (.35 + f)); fr = max(fr, smoothstep(.075 * h.z + .012, 0., d)); }
  ck = clamp(ck, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .97, .96), max(ck, fr * .8)); diffuseColor.a = max(diffuseColor.a, max(ck * .85, fr * .75));`, null, { uWeb: { value: web, type: 'vec3', size: 8 } });
const blinkOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 1.7, 0.1), toneMapped: false });
const lampOff = new THREE.MeshStandardMaterial({ color: '#cfd2c8', roughness: 0.12, metalness: 0.3, vertexColors: true }), lampOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.6), toneMapped: false }), lampDead = new THREE.MeshStandardMaterial({ color: '#2b2b29', roughness: 0.5, metalness: 0.6 }), tailOff = new THREE.MeshStandardMaterial({ color: '#7a1a14', roughness: 0.3 }), tailOn = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.25, 0.12), toneMapped: false });
const holeGeo = merge([P('matte', new THREE.CircleGeometry(0.0085, 10), '#050505', [0, 0, 0.0022]), P('metal', new THREE.RingGeometry(0.008, 0.017, 12), '#a3a39c', [0, 0, 0.0016])]);

/** Відрізає від деталей кузова шматок, де всі cut(x, y, z) > 0, і віддає його новій деталі. at: які трикутники взагалі розглядати. */
function carve(out, name, at, cut) {
  const K = [['position', 3, 0], ['normal', 3, 3], ['uv', 2, 6], ['color', 3, 8]]; // назва, розмір, місце у вершині
  for (const g0 of [...out]) {
    if (g0.userData.part !== 'body' || (g0.userData.stay && /^(door|rear)[LR]$/.test(name))) continue; const g = g0.index ? g0.toNonIndexed() : g0, src = K.map(([k]) => g.attributes[k].array), n = g.attributes.position.count, P0 = src[0], hits = [];
    for (let i = 0; i < n; i += 3) { // спершу дешево шукаємо трикутники, яких розріз узагалі торкається
      const j = i * 3; if (!at((P0[j] + P0[j + 3] + P0[j + 6]) / 3, (P0[j + 1] + P0[j + 4] + P0[j + 7]) / 3, (P0[j + 2] + P0[j + 5] + P0[j + 8]) / 3)) continue;
      if (cut.every((f) => f(P0[j], P0[j + 1], P0[j + 2]) >= 0 || f(P0[j + 3], P0[j + 4], P0[j + 5]) >= 0 || f(P0[j + 6], P0[j + 7], P0[j + 8]) >= 0)) hits.push(i);
    }
    if (!hits.length) continue;
    const vert = (i) => { const v = []; K.forEach(([, s], a) => { for (let k = 0; k < s; k++) v.push(src[a][i * s + k]); }); return v; }, fan = (list, poly) => { for (let i = 1; i < poly.length - 1; i++) list.push(poly[0], poly[i], poly[i + 1]); }, rest = [], took = [];
    for (const i of hits) {
      let poly = [vert(i), vert(i + 1), vert(i + 2)];
      for (const f of cut) {
        const d = poly.map((v) => f(v[0], v[1], v[2])); if (d.every((q) => q >= 0)) continue; const ins = [], outs = [];
        poly.forEach((v, a) => { const e = (a + 1) % poly.length, w = poly[e]; (d[a] >= 0 ? ins : outs).push(v); if ((d[a] >= 0) !== (d[e] >= 0)) { const t = d[a] / (d[a] - d[e]), m = v.map((q, k) => q + (w[k] - q) * t); ins.push(m); outs.push(m); } });
        fan(rest, outs); poly = ins; if (poly.length < 3) break;
      }
      fan(took, poly);
    }
    const make = (part, whole, l) => { // whole: чи переносити й незачеплені трикутники
      const q = new THREE.BufferGeometry(), kept = whole ? n - hits.length * 3 : 0; if (!kept && !l.length) return;
      K.forEach(([k, s, o], a) => { const A = new Float32Array((kept + l.length) * s); let w = 0; if (whole) { let from = 0; for (const h of [...hits, n]) { if (h > from) { A.set(src[a].subarray(from * s, h * s), w); w += (h - from) * s; } from = h + 3; } } for (const v of l) for (let e = 0; e < s; e++) A[w++] = v[o + e]; q.setAttribute(k, new THREE.BufferAttribute(A, s)); });
      q.userData = { ...g0.userData, part }; out.push(q);
    };
    out.splice(out.indexOf(g0), 1); make('body', true, rest); make(name, false, took);
  }
}

/** Де горловина радіатора: трохи глибше за передок, щоб її було видно стоячи перед авто. */
const neckZ = (z0, z1) => z0 + clamp(((z1 - z0) / 2 - 0.22) * 0.55, 0.17, 0.27);
/** Під капотом електромобіля: перетворювач струму з ребрами, помаранчеві силові дроти й сам двигун нижче. */
function drive(z0, z1, sill, hood) {
  const z = (z0 + z1) / 2 + 0.06, y = hood - 0.3, AL = '#9a9c98', OR = '#d8641c';
  return { bay: [b('matte', 0.94, 0.03, z1 - z0, '#262522', [0, sill + 0.06, (z0 + z1) / 2]), b('matte', 0.92, 0.05, 0.16, '#1b1c1d', [0, y + 0.1, z1 - 0.1], undefined, 0.02)],
    engine: [b('metal', 0.46, 0.13, 0.36, AL, [0, y + 0.1, z], undefined, 0.018), ...Array.from({ length: 9 }, (_, i) => b('metal', 0.4, 0.014, 0.012, '#7d807c', [0, y + 0.171, z - 0.14 + i * 0.035])), b('matte', 0.15, 0.004, 0.07, '#e2b32a', [0.12, y + 0.1805, z + 0.06]), P('metal', cyl(0.14, 0.14, 0.4, 26), '#6f7271', [0, y - 0.13, z], [0, 0, H]), ...[-0.12, 0, 0.12].map((k) => P('metal', torus(0.142, 0.008, 28), '#565958', [k, y - 0.13, z], [0, H, 0])), ...[-0.1, 0, 0.1].map((k) => P('matte', torus(0.09, 0.013, 18, Math.PI), OR, [-0.24, y + 0.06, z + k], [0, 0, H])), P('matte', cap(0.014, 0.42), OR, [0.31, y + 0.12, z], [H, 0, 0.12])] };
}
/** Мотор під капотом: блок, кришка клапанів, фільтр, радіатор, патрубки, дроти. */
function engine(z0, z1, sill, hood, water) {
  const z = (z0 + z1) / 2 + 0.08, y = hood - 0.3, AL = '#8f9088', IR = '#3c3a36', RB = '#141414';
  return { bay: [b('matte', 0.94, 0.03, z1 - z0, '#262522', [0, sill + 0.06, (z0 + z1) / 2]), ...(water ? [b('matte', 0.14, 0.16, 0.16, '#cfd3cb', [-0.62, hood - 0.1, z1 - 0.2], undefined, 0.02), P('matte', cyl(0.02, 0.02, 0.02, 12), '#2b5fa0', [-0.62, hood - 0.01, z1 - 0.2]), P('metal', cyl(0.055, 0.055, 0.12, 18), '#1d1e1f', [-0.4, y + 0.14, z1 - 0.07], [H, 0, 0])] : [])],
  engine: [b('metal', 0.3, 0.3, 0.52, IR, [0, y - 0.04, z], undefined, 0.02), b('metal', 0.22, 0.075, 0.5, AL, [0.02, y + 0.145, z], undefined, 0.02), ...Array.from({ length: 7 }, (_, i) => b('metal', 0.2, 0.01, 0.012, '#6f7069', [0.02, y + 0.186, z - 0.2 + i * 0.066])),
    ...[-0.18, -0.06, 0.06, 0.18].flatMap((k) => [P('matte', cap(0.007, 0.14), '#7a1d16', [0.17, y + 0.12, z + k], [0, 0, 0.7]), P('metal', cyl(0.028, 0.028, 0.16, 12), '#5a4032', [0.19, y - 0.02, z + k], [0, 0, 0.9])]), P('metal', cyl(0.035, 0.035, 0.5, 12), '#4d382c', [0.27, y - 0.07, z], [H, 0, 0]),
    ...[0, 1, 2, 3].map((i) => b('matte', 0.05, 0.16, 0.008, '#b8932c', [Math.sin(i * H) * 0.09, y + 0.02 + Math.cos(i * H) * 0.09, z - 0.3], [0, 0.4, -i * H])), P('metal', cyl(0.035, 0.035, 0.06, 14), IR, [0, y + 0.02, z - 0.29], [H, 0, 0]),
    ...(water ? [] : [P('metal', cyl(0.17, 0.19, 0.14, 26), '#5d6062', [0, y + 0.04, z - 0.33], [H, 0, 0]), ...[-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, i) => b('metal', 0.16, 0.012, 0.36, AL, [s * 0.2, y - 0.02 + i * 0.026, z], [0, 0, s * 0.5]))) ])],
  carb: [P('matte', cyl(0.13, 0.13, 0.07, 26), '#22282c', [-0.24, y + 0.18, z + 0.02]), P('metal', cyl(0.135, 0.135, 0.008, 26), '#b06a24', [-0.24, y + 0.218, z + 0.02]), P('metal', cyl(0.012, 0.012, 0.03, 8), CH, [-0.24, y + 0.23, z + 0.02]), b('metal', 0.12, 0.1, 0.12, AL, [-0.22, y + 0.08, z + 0.02], undefined, 0.02)],
  gen: [P('matte', torus(0.085, 0.009, 24), RB, [0.1, y - 0.02, z - 0.28], [0, 0, 0], [1.4, 1.2, 1]), P('metal', cyl(0.05, 0.05, 0.13, 16), AL, [0.24, y + 0.0, z - 0.2], [H, 0, 0]), P('metal', cyl(0.036, 0.036, 0.02, 16), DK, [0.24, y, z - 0.275], [H, 0, 0]), ...(water ? [P('matte', cap(0.006, 0.6), '#a02a1e', [0.4, y + 0.14, z + 0.06], [H, 0, 0.1]), P('matte', cap(0.006, 0.55), RB, [0.43, y + 0.13, z + 0.04], [H, 0, -0.05])] : [])],
  ...(water ? { rad: [b('metal', 0.62, 0.34, 0.045, '#23262a', [0, y + 0.0, z0 + 0.045], undefined, 0.01), ...Array.from({ length: 12 }, (_, i) => b('metal', 0.58, 0.006, 0.05, '#4a4f55', [0, y - 0.14 + i * 0.025, z0 + 0.047])), b('metal', 0.64, 0.045, 0.06, '#6d6e66', [0, y + 0.18, z0 + 0.045], undefined, 0.012), b('metal', 0.13, 0.075, neckZ(z0, z1) - z0, '#6d6e66', [0.18, y + 0.195, (neckZ(z0, z1) + z0) / 2 + 0.06], undefined, 0.018),
    P('matte', torus(0.1, 0.022, 16, 1.8), RB, [0.14, y + 0.11, z0 + 0.15], [0, H, 0.2]), P('matte', torus(0.12, 0.02, 16, 2.2), RB, [-0.2, y + 0.02, z0 + 0.15], [0, H, 0])] } : {}) };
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

/** Горловини: дірка з комірцем і кришка поруч. flap: пофарбований лючок на борту, що відкидається. Вісь угору, нуль на поверхні. */
const NECKS = {}, neckGeo = (what, flap) => (NECKS[what + flap] ??= (() => {
  const r = what === 'water' ? 0.024 : 0.028, c = { water: CH, oil: '#141414', fuel: '#1a1b1c' }[what], ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2)), low = flap ? -0.012 : 0;
  const hole = [P('metal', lathe([[r * 0.8, -0.03], [r * 0.8, 0.012], [r, 0.012], [r, -0.03]].map(([x, y]) => [x, y + low + 0.004]), 28), '#8d8f8c'), P('matte', new THREE.CircleGeometry(r * 0.82, 24), '#030303', [0, low + 0.006, 0], [-H, 0, 0]), ...(flap ? [P('matte', new THREE.CircleGeometry(0.066, 36), '#1a1b1b', [0, 0.0025, 0], [-H, 0, 0]), P('matte', torus(0.067, 0.003, 40), '#070707', [0, 0.002, 0], [H, 0, 0])] : [])];
  const lid = [P(what === 'water' ? 'metal' : 'matte', cyl(r * 1.12, r * 1.2, 0.02, 28), c, [0, 0.022, 0]), ...ring(what === 'water' ? 2 : 10, (a) => b(what === 'water' ? 'metal' : 'matte', what === 'water' ? 0.02 : 0.005, 0.018, 0.012, c, [Math.cos(a) * r * 1.2, 0.022, Math.sin(a) * r * 1.2], [0, -a, 0], 0.002)), ...(what === 'oil' ? [P('matte', new THREE.CircleGeometry(r * 0.5, 20), '#d9a02a', [0, 0.0325, 0], [-H, 0, 0])] : [])];
  return { hole: merge(hole), lid: merge(lid), flap: flap && merge([P('paint', cyl(0.066, 0.066, 0.005, 40), '#fff', [0, 0.005, 0]), P('matte', cyl(0.063, 0.063, 0.002, 36), '#2b2c2c', [0, 0.0015, 0])]) };
})());
/** Кришки за v.cap: лючок відкидається, кришка лягає поруч. bay: чи видно моторний відсік. */
export function showCaps(m, v, bay, dt = 9) {
  for (const [what, c] of Object.entries(m.caps)) {
    const on = what === 'fuel' || c.flap ? true : bay && v.att[what === 'water' ? 'rad' : 'engine'] !== null; c.g.visible = on; if (!on) continue; c.k += clamp((v.cap?.[what] ? 1 : 0) - c.k, -dt * 2.4, dt * 2.4); const e = c.k * c.k * (3 - 2 * c.k);
    if (c.flap) { c.flap.rotation.z = -e * 1.95; c.lid.visible = c.k < 0.5 && c.k > 0.02; } else { c.lid.position.set(e * 0.075, Math.sin(e * Math.PI) * 0.05 - e * 0.008, 0); c.lid.rotation.y = e * 4; }
  }
}

const G_HATCH = new Set(Object.keys(SPEC).filter((t) => !SPEC[t].trunk && !SPEC[t].bed));
const NOCAST = new Set(['inner', 'seat', 'ambient', 'engine', 'carb', 'gen', 'rad', 'battery', 'mirrorL', 'mirrorR']); // усе це ховається в тіні самого кузова
const OFF = ['bumperF', 'bumperR', 'hood', 'trunk', 'mirrorL', 'mirrorR'], PANELS = ['hood', 'trunk', 'doorL', 'doorR'], SKINS = [...PANELS, 'rearL', 'rearR'], GLASS = { doorL: 'leftD', doorR: 'rightD', rearL: 'leftB', rearR: 'rightB' }, UNDER = ['engine', 'carb', 'gen', 'rad', 'battery'];
/** Ходова під кузовом, що справді рухається: мости, важелі, пружини й амортизатори. top: до чого кріпиться стійка вгорі. */
/** Бронетранспортери: чи збігаються горловини й деталі з симуляцією. */
function check(type, ports) {
  if (!import.meta.env?.DEV) return; for (const k of Object.keys(ports)) if (Math.hypot(...ports[k].map((q, i) => q - (PORTS[type][k]?.[i] ?? 9))) > 0.02) console.warn('LOG', type, k, 'PORTS не збігається з моделлю:', ports[k].map((q) => +q.toFixed(3)));
  setTimeout(() => { const B = partBoxes(type); for (const [k, o] of Object.entries(B)) if (!k.startsWith('wheel') && o.some((q, i) => Math.abs(q - (PARTSPOTS[type]?.[k]?.[i] ?? 9)) > 0.03)) { console.warn('LOG', type, k, 'partspots.js не збігається з моделлю:', JSON.stringify(B)); break; } });
}
function undercarriage(type, V, S, top, sill) {
  const D = DRIVE[type], tr = V.track, x = tr / 2 - S.width / 2 - 0.045, long = !!S.lift, H = Math.PI / 2, R = long ? 0.05 : 0.055, pts = Array.from({ length: 71 }, (_, i) => new THREE.Vector3(Math.cos(i / 10 * Math.PI * 2) * R, i / 70, Math.sin(i / 10 * Math.PI * 2) * R));
  const axle = (driven) => merge([P('metal', cyl(0.042, 0.042, tr, 10), '#2b2927', [0, 0, 0], [0, 0, H]), ...[-1, 1].map((s) => P('metal', cyl(0.12, 0.12, 0.06, 18), '#5d4a38', [s * (tr / 2 - 0.08), 0, 0], [0, 0, H])), ...(driven ? [P('metal', ball(0.13), '#35312c', [0.05, 0, 0])] : []), ...[-1, 1].map((s) => b('metal', 0.09, 0.03, long ? 0.34 : 0.12, '#37342f', [s * x, 0.045, 0]))]);
  return { x, top, y: V.wheelR, coils: long ? [-0.13, 0.13] : [0.02], arm: [S.lift ? 0.4 : 0.38, sill - 0.05, long ? 0.95 : 0.6], axle: [axle(D.drive !== 'rwd'), axle(D.drive !== 'fwd')],
    spring: merge([P('metal', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 98, 0.0095, 6), long ? '#c8281e' : '#4a4642')]), rod: merge([P('metal', cyl(0.014, 0.014, 1, 8).translate(0, 0.5, 0), '#c9ccce')]),
    sleeve: merge([P('metal', cyl(0.032, 0.032, 0.2, 12), long ? '#b9912f' : '#54504a', [0, -0.1, 0]), P('metal', cyl(0.062, 0.062, 0.014, 14), '#2b2e31', [0, -0.005, 0]), ...(long ? [P('metal', cyl(0.024, 0.024, 0.18, 10), '#b9912f', [0, -0.11, 0.085])] : [])]), seat: merge([P('metal', cyl(0.062, 0.062, 0.014, 14), '#2b2e31')]), bar: merge([P('metal', cyl(0.024, 0.024, 1, 8).translate(0, 0.5, 0), long ? '#a3231b' : '#33302b')]) };
}
const UP = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3();
/** Ставить деталь висотою 1 між двома точками. */
const stretch = (q, x0, y0, z0, x1, y1, z1) => { way.set(x1 - x0, y1 - y0, z1 - z0); const l = Math.max(0.02, way.length()); q.position.set(x0, y0, z0); q.scale.set(1, l, 1); q.quaternion.setFromUnitVectors(UP, way.divideScalar(l)); };
/** Рухає ходову за колесами: міст хилиться, важелі ходять, пружини стискаються. */
export function moveGear(m) {
  if (m.still) return; // бронетранспортер: підвіска схована в корпусі
  const R = m.run, g = R.G; m.wheels.forEach((w, i) => { const s = i % 2 ? 1 : -1, z = w.position.z, y = w.position.y, W = R.legs[i], k = i < 2 ? 1 : -1; W.g.visible = w.visible; W.coils.forEach((c, n) => { const at = z + g.coils[n], y0 = y + 0.065, y1 = Math.max(y0 + 0.08, g.top); c.spring.position.set(s * g.x, y0, at); c.spring.scale.y = y1 - y0; c.seat.position.set(s * g.x, y0, at); c.rod.position.set(s * g.x, y0, at); c.rod.scale.y = Math.max(0.05, y1 - y0 - 0.02); }); stretch(W.bar, s * g.arm[0], g.arm[1], z + k * g.arm[2], s * (g.x - 0.03), y, z); });
  R.axles.forEach((q, i) => { const a = m.wheels[i * 2], c = m.wheels[i * 2 + 1]; q.position.set(0, (a.position.y + c.position.y) / 2, a.position.z); q.rotation.z = Math.atan2(c.position.y - a.position.y, c.position.x - a.position.x); });
}
export function carModel(v) {
  const G = build(v.type), V = VEHICLES[v.type], root = new THREE.Group(), body = new THREE.Group(), color = carColor(v.raw ? ['raw', 0] : [v.type, v.color]); root.rotation.order = 'YXZ'; root.add(body);
  const look = lookOf(v), rust = v.raw ? 0.42 : 0.16 + (v.color * 13 % 1) * 0.12, paint = look ? topPaint(v.type, look, rust) : carPaint(color, rust), M = [...BODY_MATS]; M[5] = paint;
  const add = (g, m, sh = true, at = body) => { const q = new THREE.Mesh(g, m); q.castShadow = sh; q.receiveShadow = true; q.userData.base = g; at.add(q); return q; };
  const part = {}, web = Array.from({ length: 8 }, () => new THREE.Vector3()), panes = {}, skin = [];
  for (const [n, g] of Object.entries(G.part)) { // деталі на власних осях, щоб могли відвиснути
    const pivot = new THREE.Group(), q = add(g, M, true, pivot), B = g.boundingBox, c = n === G.lid && G.lidded ? G.hinge : /^(door|rear)[LR]$/.test(n) ? [n.endsWith('L') ? B.min.x + 0.06 : B.max.x - 0.06, 0, B.min.z + 0.03] : n === G.back && SPEC[v.type].home ? [B.min.x, 0, B.max.z] : n === G.back ? [0, G.bed ? B.min.y + 0.02 : B.max.y - 0.02, G.bed ? (B.min.z + B.max.z) / 2 : B.min.z + 0.02] : B.getCenter(new THREE.Vector3()).toArray(); if (n.startsWith('bumper')) c[0] = V.wid / 2 - 0.2;
    pivot.position.set(...c); q.position.set(-c[0], -c[1], -c[2]); body.add(pivot); part[n] = pivot; pivot.mesh = q; pivot.home = c; if (n.startsWith('mirror')) q.userData.stiff = true; else skin.push(q); if (NOCAST.has(n) || isChair(n)) q.castShadow = false;
  }
  if (part.spare && SPEC[v.type].spare) { const T = part.trunk, q = part.spare; q.position.set(...q.home.map((k, i) => k - T.home[i])); T.add(q); } // запаска на задніх дверях відчиняється разом із ними
  const wind = webMat(web); for (const [n, g] of Object.entries(G.panes)) { const with_ = n === 'rear' && G.hatch && !SPEC[v.type].home ? part[G.back] : part[Object.keys(GLASS).find((d) => GLASS[d] === n)] ?? null, q = panes[n] = add(g, n === 'front' ? wind : glassMat, false, with_ ?? body); if (with_) { q.position.set(...with_.home.map((k) => -k)); q.userData.y = q.position.y; } q.renderOrder = 2; skin.push(q); }
  const lamps = [add(G.lampL, lampOff, false), add(G.lampR, lampOff, false)], tail = [add(G.tailL, tailOff, false), add(G.tailR, tailOff, false)]; const high = G.high ? add(G.high, lampOff, false) : null; skin.push(...lamps, ...tail, ...(high ? [high] : []));
  const rim = new THREE.Group(); rim.position.set(...G.rimAt); rim.rotation.x = -0.55; rim.add(new THREE.Mesh(G.rim, MATS)); body.add(rim);
  const screens = G.screens.map((q, i) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), idleMats(v.type)[i]); o.position.set(...q.p); o.rotation.x = q.tilt; body.add(o); return o; });
  const holes = new THREE.InstancedMesh(holeGeo, MATS, 24); holes.count = 0; holes.frustumCulled = false; body.add(holes);
  const wheels = [[-1, -1], [1, -1], [-1, 1], [1, 1], ...(V.mid ?? []).flatMap((z) => [[-1, z / V.base * 2], [1, z / V.base * 2]])].map(([x, z]) => { const g = new THREE.Group(), q = new THREE.Mesh(G.wheel, MATS); q.castShadow = true; g.position.set(x * V.track / 2, V.wheelR, z * V.base / 2); g.add(q); root.add(g); return g; });
  const gear = new THREE.Group(), run = { G: G.run, g: gear, axles: [], legs: [] }, piece = (g, at) => { const q = new THREE.Mesh(g, MATS); q.castShadow = false; q.receiveShadow = true; at.add(q); return q; }; body.add(gear); G.run.axle.forEach((g) => run.axles.push(piece(g, gear)));
  wheels.forEach((w, i) => { const g = new THREE.Group(), s = i % 2 ? 1 : -1; gear.add(g); run.legs.push({ g, bar: piece(G.run.bar, g), coils: G.run.coils.map((dz) => { const c = { spring: piece(G.run.spring, g), rod: piece(G.run.rod, g), seat: piece(G.run.seat, g) }, top = piece(G.run.sleeve, g); top.position.set(s * G.run.x, G.run.top, w.position.z + dz); if (dz < 0) top.rotation.y = Math.PI; return c; }) }); });
  const caps = {}; for (const [what, at] of Object.entries(PORTS[v.type])) { const flap = what === 'fuel' || !V.hood, N = neckGeo(what, flap), g = new THREE.Group(), c = caps[what] = { g, k: v.cap?.[what] ? 1 : 0 }; g.position.set(...at); if (G.lean[what]) g.quaternion.copy(G.lean[what]); g.add(new THREE.Mesh(N.hole, MATS), c.lid = new THREE.Mesh(N.lid, MATS)); if (flap) { c.flap = new THREE.Group(); const q = new THREE.Mesh(N.flap, M); c.flap.position.x = -0.07; q.position.x = 0.07; c.flap.add(q); g.add(c.flap); } body.add(g); }
  const camp = SPEC[v.type].home && !v.raw ? (G.Room ? new G.Room(roomPlan(v.type), v) : new CampRoom(roomPlan(v.type))) : null; if (G.Room) gear.visible = false; if (camp) { body.add(camp.root); camp.update(v, 9, true, M); }
  return { mirrors: G.mirrors, camp, mats: M, look: v.raw ? null : sign(look), rust, own: color, root, body, caps, part, panes, web, screens, lamps, high, tail, rim, wheels, turn: wheels.map(() => 0), still: !!G.Room, run, holes, skin, paint, lampAt: G.lampAt, floor: SPEC[v.type].deck ?? SPEC[v.type].sill + 0.07, lid: G.lid, back: G.back, bed: G.bed, swing: { hood: 0, trunk: 0, win: 0, doorL: 0, doorR: 0, rearL: 0, rearR: 0 }, men: {}, travel: travel(v.type), dyes: {}, gone: {}, marks: new Map(), sig: '', bumps: '[]' };
}
/** Блимавки на дах: синя ліворуч, червона праворуч, посередині гучномовець. */
const barGeo = {}; const lightbar = () => (barGeo.base ??= merge([b('matte', 1.06, 0.035, 0.2, '#191b1d', [0, 0.03, 0], undefined, 0.012), b('matte', 0.2, 0.075, 0.18, '#26292c', [0, 0.075, 0], undefined, 0.02), ...[0, 1, 2, 3].map((i) => b('matte', 0.15, 0.006, 0.004, '#0b0c0d', [0, 0.05 + i * 0.016, -0.092])), ...[-1, 1].map((s) => b('metal', 0.05, 0.05, 0.12, '#3a3d40', [s * 0.42, 0.002, 0], undefined, 0.01))]), barGeo.L ??= b('matte', 0.4, 0.09, 0.185, '#ffffff', [-0.315, 0.09, 0], undefined, 0.032), barGeo.R ??= b('matte', 0.4, 0.09, 0.185, '#ffffff', [0.315, 0.09, 0], undefined, 0.032), barGeo);
const flare = (off, on) => [new THREE.MeshStandardMaterial({ color: off, roughness: 0.12, metalness: 0.1 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(...on), toneMapped: false })], BLUE = flare('#0d2a86', [0.25, 0.9, 7]), REDL = flare('#8a1210', [7, 0.3, 0.2]);
/** Показує блимавки, коли авто поліцейське: по два спалахи з кожного боку. Повертає колір спалаху для світла довкола. */
export function beacon(m, v) {
  const on = m.look?.endsWith('|police'); if (!on) { if (m.bar) m.bar.g.visible = false; return null; }
  if (!m.bar) { const G = lightbar(), g = new THREE.Group(), q = [new THREE.Mesh(G.base, MATS), new THREE.Mesh(G.L, BLUE[0]), new THREE.Mesh(G.R, REDL[0])]; q[0].castShadow = true; g.add(...q); g.position.set(...build(v.type).roofAt); m.body.add(g); m.bar = { g, L: q[1], R: q[2] }; }
  m.bar.g.visible = true; const t = performance.now() / 90 % 12, L = v.beacon && (t < 1.4 || (t > 2.4 && t < 4)), R = v.beacon && ((t > 6 && t < 7.4) || (t > 8.4 && t < 10)); m.bar.L.material = BLUE[L ? 1 : 0]; m.bar.R.material = REDL[R ? 1 : 0]; return L ? '#2a5cff' : R ? '#ff2a1c' : null;
}
const sign = (look) => (look ? `${look.c}|${look.art}` : '');
/** Перефарбовує модель, якщо вигляд змінився. look: { c, art } або null: заводський колір. Голий каркас не чіпає. */
export function relook(m, type, look) {
  const k = sign(look); if (m.look === null || m.look === k) return; const old = m.mats[5]; m.look = k; m.paint = m.mats[5] = look ? topPaint(type, look, m.rust) : carPaint(m.own, m.rust); old.dispose();
}
const ray = new THREE.Raycaster(), QT = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1);
/** Ставить авто рівень деталей k. Зім'яті копії кожного рівня лишаються в запасі, щоб на межі відстаней нічого не рахувати знову. */
function detailCar(m, k) {
  if (m.lod === k) return; let whole = true; const D = m.dents;
  for (const q of m.skin) { const u = q.userData; u.full ??= u.base; const L = k ? levels(u.full) : [u.full]; if (!L) { whole = false; continue; } const base = L[k]; if (base === u.base) continue; if (q.geometry !== u.base) (u.kept ??= new Map()).set(u.base, q.geometry); u.base = base; const kept = u.kept?.get(base); u.kept?.delete(base); q.geometry = kept ?? (D?.length ? dented(base, D) : base); }
  for (const w of m.wheels) setLevel(w, k); for (const s of Object.values(m.racks ?? {})) setLevel(s.g, k); m.lod = whole ? k : -1;
}
const forget = (q) => { for (const g of q.userData.kept?.values() ?? []) g.dispose(); q.userData.kept?.clear(); };
/** Приводить модель до стану v.wear. Важке робить лише тоді, коли з'явилися нові пошкодження. */
export function applyWear(m, v) {
  const W = v.wear; if (!W) return;
  const bumps = JSON.stringify(W.dents), sig = bumps + JSON.stringify([W.web, W.holes, W.glass, W.off, Object.entries(v.att).map(([s, a]) => [s, !!a, a?.dye])]); if (sig === m.sig) return; m.sig = sig;
  if (bumps !== m.bumps) { m.bumps = bumps; m.dents = W.dents; for (const q of m.skin) { forget(q); const base = q.userData.base, old = q.geometry === base ? null : q.geometry; if (W.dents.length) q.geometry = dented(base, W.dents, old); else { old?.dispose(); q.geometry = base; } } }
  for (const n of ['mirrorL', 'mirrorR']) { const q = m.part[n]; if (!q) continue; const [x, y, z] = q.home; shift(W.dents, x, y, z, A0); q.mesh.position.set(A0[0] - 2 * x, A0[1] - 2 * y, A0[2] - 2 * z); } // дзеркало їде за бортом ціле, не гнеться: інакше живе скло стоїть криво в рамці
  const none = (n) => v.att[n] === null; m.gone = { leftD: none('doorL'), rightD: none('doorR'), rear: none('trunk') && !SPEC[v.type].trunk && !SPEC[v.type].bed };
  for (const n of [...PANELS, ...UNDER, 'seat', ...chairsOf(v.type), 'spare', 'spare1', 'spare2']) { const q = m.part[n]; if (!q) continue; q.visible = !none(n); const dye = String(v.att[n]?.dye ?? ''); if (PANELS.includes(n) && m.dyes[n] !== dye && (dye || m.dyes[n])) { m.dyes[n] = dye; m.spare?.[n]?.dispose(); if (dye) { const M = [...MATS]; M[5] = carPaint(carColor(v.att[n].dye), 0.24); (m.spare ??= {})[n] = M[5]; q.mesh.material = M; } else q.mesh.material = m.part.body.mesh.material; } }
  for (const n of OFF) { const q = m.part[n]; if (!q) continue; const s = W.off[n] ?? 0, lid = n === m.lid; q.visible = s < 2 && !none(n === 'mirrorL' ? 'doorL' : n === 'mirrorR' ? 'doorR' : n); q.rotation.set(lid && s ? 0.3 : 0, lid && s ? 0.03 : 0, n.startsWith('bumper') && s ? 0.13 : 0); }
  for (const [n, q] of Object.entries(m.panes)) q.visible = !m.gone[n] && !v.raw; for (const q of [...m.lamps, ...m.tail]) q.visible = !v.raw;
  W.web.concat(Array(8).fill([0, 0, 0])).slice(0, 8).forEach((h, i) => m.web[i].set(...h));
  for (const [n, q] of Object.entries(m.panes)) if (n !== 'front' || W.glass.front) q.material = W.glass[n.replace(/[DB]$/, '')] ? shardMat : glassMat; else q.material = m.wind ??= q.material;
  // Сліди куль кладемо на справжню поверхню кузова
  let k = 0;
  const skins = ['body', ...SKINS].map((n) => m.part[n]).filter((q) => q?.visible).map((q) => q.mesh), kept = skins.map((q) => q.matrixWorld.clone()); for (const q of skins) q.matrixWorld.identity(); const holey = JSON.stringify(m.gone) + skins.length; if (holey !== m.holey) { m.marks.clear(); m.holey = holey; }
  const marks = new Map(); for (const h0 of W.holes) { const [x, y, z, sx, sz] = h0, key = h0.join(), ready = m.marks.get(key); if (ready) { marks.set(key, ready); m.holes.setMatrixAt(k++, ready); continue; } ray.set(T0.set(x + sx * 0.25, y, z + sz * 0.25), T1.set(-sx, 0, -sz)); ray.far = 0.8; const h = ray.intersectObjects(skins, false)[0]; if (!h) continue; const at = new THREE.Matrix4().compose(h.point, QT.setFromUnitVectors(FWD, h.face.normal), ONE); marks.set(key, at); m.holes.setMatrixAt(k++, at); }
  m.marks = marks;
  skins.forEach((q, i) => q.matrixWorld.copy(kept[i])); m.holes.count = k; m.holes.instanceMatrix.needsUpdate = true;
}

/** Бічні шибки зсередини й знадвору. */
export function insideGlass(m, W, on) {
  for (const n of ['leftD', 'rightD', 'leftB', 'rightB']) { const q = m.panes[n]; if (!q || W.glass[n.slice(0, -1)]) { if (q?.brim) q.brim.visible = false; continue; } q.material = on ? innerGlass : glassMat; if (on && !q.brim) q.add((q.brim = new THREE.Mesh(brim(q.userData.base ?? q.geometry), rimGlass))); if (q.brim) q.brim.visible = on; }
}
/** Кришки й вікна за m.swing (0 зачинено, 1 відчинено): передня кришка на завісах біля скла, ляда вгору, борт пікапа вниз, шибки в двері. */
export function swingOpen(m, v) {
  const A = m.swing, W = v.wear;
  for (const n of ['hood', 'trunk']) { const q = m.part[n]; if (!q || W.off[n]) continue; const e = A[n] * A[n] * (3 - 2 * A[n]); if (n === m.back && SPEC[v.type].home) { q.rotation.y = -e * 1.85; continue; } q.rotation.x = n === m.lid ? e * 0.98 : m.bed ? e * 1.5 : -e * (G_HATCH.has(v.type) ? 1.25 : 1.05); }
  for (const [d, n] of Object.entries(GLASS)) {
    const q = m.part[d], g = m.panes[n], e = A[d] * A[d] * (3 - 2 * A[d]), s = d.endsWith('L') ? -1 : 1; if (q) q.rotation.y = s * e * 1.12; // дверцята на передніх завісах
    if (g) { const B = g.geometry.boundingBox ?? (g.geometry.computeBoundingBox(), g.geometry.boundingBox), down = A.win * A.win * (3 - 2 * A.win); g.position.y = (g.userData.y ?? 0) - Math.min(0.6, B.max.y - B.min.y + 0.02) * down; if (down > 0.98) g.visible = false; }
  }
  if (m.part.mirrorL) for (const [n, d, s] of [['mirrorL', 'doorL', -1], ['mirrorR', 'doorR', 1]]) { const q = m.part[n], h = m.part[d]; if (!q || !h) continue; const a = h.rotation.y, x = q.home[0] - h.home[0], z = q.home[2] - h.home[2]; q.position.set(h.home[0] + x * Math.cos(a) + z * Math.sin(a), q.home[1], h.home[2] - x * Math.sin(a) + z * Math.cos(a)); q.rotation.y = a; }
}
/** Скрині, ящики й діжки на багажних місцях. Модель міняється, лише коли міняється те, що стоїть. */
export function stock(m, v) {
  for (const [slot, , X, Y, Z] of placesOf(v.type)) {
    const it = v.att[slot], key = it ? itemKey(it) : '', old = (m.racks ??= {})[slot]; if ((old?.key ?? '') === key) continue; if (old) m.body.remove(old.g); delete m.racks[slot]; if (!it) continue;
    const c = bayOf(slot), h = c && m.part[c]?.home, [x, y, z] = h ? [Math.sign(h[0]) * Math.max(0.36, Math.abs(h[0])), m.floor + 0.01, h[2] - 0.02] : [X, Y, Z], g = new THREE.Group(), q = itemModel(it); q.position.set(x, y, z); q.rotation.y = rackFits(v.type, slot, ITEMS[it.item]) === 'along' ? (x < 0 ? -H : H) : 0; g.add(q); const bars = build(v.type).bars[slot]; if (bars) { const e = new THREE.Mesh(bars, MATS); e.castShadow = true; g.add(e); } m.body.add(g); m.racks[slot] = { key, g };
  }
}
const BOX = new THREE.Box3();
/** Зброя на задньому склі: висить упоперек, видна всім. */
export function hangGuns(m, v) {
  for (const [slot, [x, y, z]] of Object.entries(GUNRACKS[v.type] ?? {})) {
    const it = v.att[slot], key = it ? itemKey(it) : '', old = (m.racks ??= {})[slot]; if ((old?.key ?? '') === key) continue; if (old) m.body.remove(old.g); delete m.racks[slot]; if (!it) continue;
    const g = new THREE.Group(), q = itemModel(it), along = !!SPEC[v.type].home; q.rotation.y = along ? 0 : H; BOX.setFromObject(q); if (along) q.position.set(x, y, z - (BOX.min.z + BOX.max.z) / 2); else q.position.set(x - (BOX.min.x + BOX.max.x) / 2, y, z); g.add(q); m.body.add(g); m.racks[slot] = { key, g };
  }
}
/** Стоячий пасажир плавно йде туди, де він тепер у проході. */
function walkTo(o, to, dt) { const at = (o.at ??= [...to]), k = Math.min(1, dt * 14); for (let i = 0; i < 3; i++) at[i] += (to[i] - at[i]) * k; return at; }
/** Хто саме зараз сідає на це місце. */
function comer(world, v, id) { for (const p of world.players.values()) if (p.board && !p.board.out && p.board.car === v.uid && p.board.seat === id && p.alive) return p; return null; }
export class CarView {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.gauges = new Gauges(); this.dome = new THREE.PointLight('#ffe2b0', 0, 3.2, 1.2); scene.add(this.dome); this.light = new THREE.SpotLight('#fff0cc', 0, 90, 0.52, 0.6, 0.7); scene.add(this.light, this.light.target); for (const t of Object.keys(VEHICLES)) build(t); }
  update(world, cam, dt, pos = null, mineUid = null, inside = false, self = null) {
    let lit = null, best = 80, glow = null, near = 40, flash = null, flashNear = 90, tone = '';
    for (const v of world.vehicles) {
      let m = this.map.get(v.uid); if (m && (m.type !== v.type || m.raw !== !!v.raw)) { this.drop(m); m = null; }
      if (!m && Math.hypot(v.x - cam.x, v.z - cam.z) > 300) continue; // на великій мапі авто десятки: моделі лише для ближніх
      if (!m) { m = carModel(v); m.type = v.type; m.raw = !!v.raw; this.map.set(v.uid, m); this.scene.add(m.root); }
      const d = Math.hypot(v.x - cam.x, v.z - cam.z); m.root.visible = d < 260; if (!m.root.visible) continue;
      const V = VEHICLES[v.type], look = this.trial?.uid === v.uid && this.trial.c ? this.trial : lookOf(v); relook(m, v.type, look); { const c = beacon(m, v); if (c && d < flashNear) { flashNear = d; flash = m; tone = c; } } const mine = v.uid === mineUid, P0 = mine && pos ? pos : v, W = v.wear; detailCar(m, (m.lv = steady(Math.max(0, d - V.len / 2), m.lv))); applyWear(m, v); if (d < 120) { stock(m, v); hangGuns(m, v); } m.part.inner.visible = d < 55; for (const o of m.screens) o.visible = d < 55 && !v.raw; if (m.part.ambient) m.part.ambient.visible = d < 30 && inside_(v) && live(v); { const live = mine && !v.raw, I = idleMats(v.type); if (live) this.gauges.update(v, world.hour, Math.round(airAt(world)), world.nightness(), dt, world.ticks); m.screens[0].material = live ? this.gauges.mat : I[0]; m.screens[1].material = live ? this.gauges.deck(v.type).mat : I[1]; } if (v.dome && (mine || d < near)) { near = mine ? -1 : d; glow = m; } if (v.house?.light && !mine && d < Math.min(near, 14)) { near = d; glow = m; } m.room = !!v.house?.light && !v.dome; for (const s of ['seat', ...chairsOf(v.type)]) if (m.part[s]) m.part[s].visible = d < 55 && v.att[s] !== null; const A = m.swing, O = v.open ?? {}; for (const k of ['hood', 'trunk', 'win', ...LEAVES]) A[k] += clamp((O[k] ? 1 : 0) - A[k], -dt * (k === 'win' ? 0.55 : 2.6), dt * (k === 'win' ? 0.55 : 2.4)); const bay = d < 40 && !(v.att.hood && !W.off.hood && A.hood < 0.02); for (const n of UNDER) if (m.part[n]) m.part[n].visible = v.att[n] !== null && (n === 'battery' && m.lid === 'trunk' ? d < 40 && !(v.att.trunk && !W.off.trunk && A.trunk < 0.02) : bay); // здалеку салону не видно, а мотор лише без капота
      for (const c of Object.values(m.caps)) c.g.visible = false; if (d < 45) showCaps(m, v, bay, dt);
      m.root.position.set(P0.x, P0.y, P0.z); m.root.rotation.set(v.pitch, v.yaw, v.roll);
      m.body.position.y = (v.driver !== null || v.idle > 0) && v.fuel > 0 ? Math.sin(performance.now() * 0.09) * 0.0016 : 0; // дрижання двигуна
      for (const [n, q] of Object.entries(m.panes)) q.visible = !m.gone[n] && !v.raw && (!(mine && inside) || /[DB]$/.test(n) || !!W.glass[n] || (n === 'front' && W.web.length > 0)); // лобове й заднє з салону не видно, доки цілі: видно лише тріщини й уламки
      insideGlass(m, W, mine && inside); if (m.camp) { m.camp.update(v, dt, d < 40, m.mats); m.camp.cook(d < 40 ? world.fires.find((f) => f.car === v.uid) : null, performance.now() / 1000); }
      if (W.off[m.lid] === 1 && m.part[m.lid]) m.part[m.lid].rotation.x = 0.27 + Math.min(0.12, Math.abs(v.speed) * 0.008) + Math.sin(performance.now() * 0.02) * Math.min(0.03, Math.abs(v.speed) * 0.003);
      swingOpen(m, v);
      for (const [n, k] of [['bumperF', 1], ['bumperR', -1]]) if (W.off[n] === 1) m.part[n].rotation.z = 0.13 + Math.sin(performance.now() * 0.013 * k) * Math.min(0.04, Math.abs(v.speed) * 0.004);
      m.wheels.forEach((w, i) => { const t = v.att[`wheel${i % 4 + 1}`]; w.visible = !!t; w.position.y = V.wheelR + Math.max(-m.travel.sag, Math.min(m.travel.stop, v.susp?.[i] ?? 0)) - (t?.flat ? 0.065 : 0); m.turn[i] = (m.turn[i] - (v.ws?.[i % 4] ?? v.speed) / V.wheelR * dt) % 6.2832; w.rotation.set(m.turn[i], 0, t?.flat ? 0.05 * (i % 2 ? 1 : -1) : 0); w.rotation.order = 'YZX'; if (i < 2) w.rotation.y = -v.steer; else if (i === 4 || i === 5) w.rotation.y = -v.steer * 0.6; }); m.run.g.visible = d < 45 && !m.still; if (d < 45) moveGear(m);
      m.rim.rotation.z = -v.steer * RIM; for (const seat of seatsOf(v.type)) { const who = d < 90 ? (world.players.get(sitter(v, seat.id)) ?? comer(world, v, seat.id)) : null, old = m.men[seat.id]; if (who) { let o = old; if (o?.key !== Driver.key(who)) { if (o) m.body.remove(o.root); o = m.men[seat.id] = new Driver(who); m.body.add(o.root); } m.root.updateMatrixWorld(true); if (who.board?.car === v.uid) { const B = boarding(who, v, dt); B.drives = seat.id === 'seat'; o.board(v, m, inside && who.id === self, B); } else o.update(v, m, mine && inside && who.id === self, dt, seat.id === 'seat' ? null : seat.stand ? walkTo(o, spotOf(v, who), dt) : seat.at, !!seat.stand, who.pace ?? 0); } else if (old) { m.body.remove(old.root); delete m.men[seat.id]; } } m.lamps.forEach((q, i) => { q.material = W.off[i ? 'lampR' : 'lampL'] ? lampDead : v.lights ? lampOn : lampOff; }); m.tail.forEach((q, i) => { q.material = W.off[i ? 'tailR' : 'tailL'] ? lampDead : v.lights || v.brake ? tailOn : tailOff; }); if ((v.flash > 0 || v.siren > 0) && Math.floor(performance.now() / 260) % 2 === 0) { m.lamps.forEach((q, i) => { if (!W.off[i ? 'lampR' : 'lampL']) q.material = blinkOn; }); m.tail.forEach((q, i) => { if (!W.off[i ? 'tailR' : 'tailL']) q.material = blinkOn; }); }
      if (v.blink && Math.floor(performance.now() / 380) % 2 === 0) for (const i of v.blink === 'H' ? [0, 1] : [v.blink === 'L' ? 0 : 1]) { if (!W.off[i ? 'lampR' : 'lampL']) m.lamps[i].material = blinkOn; if (!W.off[i ? 'tailR' : 'tailL']) m.tail[i].material = blinkOn; }
      if (m.high) m.high.material = v.lights && v.high ? lampOn : lampOff;
      m.beam = v.lights ? (W.off.lampL ? 0 : 1) + (W.off.lampR ? 0 : 1) : 0; m.beamX = m.beam === 1 ? (W.off.lampL ? 0.6 : -0.6) : 0;
      if (m.beam && d < best) { best = mine ? -1 : d; lit = m; m.far = !!v.high; }
    }
    this.dome.intensity = glow ? 1.6 : flash ? 26 : 0; this.dome.distance = glow ? 3.2 : 26; this.dome.color.set(glow ? '#ffe2b0' : tone || '#ffe2b0'); if (flash && !glow) { const [, y, z] = build(flash.type).roofAt; this.dome.position.copy(flash.root.localToWorld(new THREE.Vector3(0, y + 0.45, z))); } if (glow) { glow.root.updateMatrixWorld(); const [x, y, z] = VEHICLES[glow.type].seat, H0 = glow.room; if (H0) { this.dome.intensity = 5; this.dome.distance = 6; } this.dome.position.copy(glow.root.localToWorld(H0 ? new THREE.Vector3(0, glow.still ? 2.35 : 3.2, 0.9) : new THREE.Vector3(x * 0.1, y + 0.16, z + 0.12))); }
    this.light.intensity = lit ? (lit.far ? (lit.high ? 46 : 34) : 17) * lit.beam : 0; this.light.distance = lit?.far ? 170 : 90; this.light.angle = lit?.far ? 0.4 : 0.52; if (lit) { lit.root.updateMatrixWorld(); this.light.position.copy(lit.root.localToWorld(new THREE.Vector3(lit.beamX, lit.lampAt[1] + 0.05, lit.lampAt[2] - 0.05))); this.light.target.position.copy(lit.root.localToWorld(new THREE.Vector3(lit.beamX, lit.lampAt[1] - (lit.far ? 0.45 : 1.1), lit.lampAt[2] - 16))); }
  }
  /** Копія деталі для уламка, що відлетів: геометрія з центром у нулі та її матеріали. */
  scrap(uid, name) { const m = this.map.get(uid), q = m?.part[name]?.mesh; if (!q) return null; const g = q.geometry.clone().center(); return { geo: g, mat: q.material }; }
  drop(m) { this.scene.remove(m.root); for (const q of m.skin) forget(q); for (const q of m.skin) if (q.geometry !== q.userData.base) q.geometry.dispose(); m.paint.dispose(); for (const q of Object.values(m.spare ?? {})) q.dispose(); }
  get(uid) { return this.map.get(uid); }
  clear() { for (const m of this.map.values()) this.drop(m); this.map.clear(); }
}
/** Іржавий кістяк для декорацій. */
export const wreckGeo = () => { const g = build('volga').whole(); g.translate(0, -0.2, 0); return g; };
export const wreckMats = () => { const M = [...MATS]; M[5] = carPaint('#6e6a5c', 0.62); return M; };
export { itemGeo };
/** Габарити деталей моделі для src/sim/partspots.js: { деталь: [x0, x1, y0, y1, z0, z1] }. Звіряє dev/gallery.html?v=cars, перезаписує tools/partspots.mjs. */
export function partBoxes(type) {
  const G = build(type), out = {}; for (const n of slotsOf(type)) { const g = G.part[n]; if (!g) continue; g.computeBoundingBox(); const { min: a, max: b } = g.boundingBox; out[n] = [a.x, b.x, a.y, b.y, a.z, b.z].map((v) => Math.round(v * 100) / 100); } return out;
}
