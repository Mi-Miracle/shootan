import { PERIMETER, ZONE } from './geography.js';
import { denHash, denKind, DENS } from './dens.js';
import { ZONE_BLOCKS } from './blocks.js';
import { hash2 } from './rng.js';

/*
 * Периметр Зони: бетонна стіна заввишки з п'ятиповерхівку, а назовні від неї звичайний паркан із плит. На півдні між ними подвір'я КПП «Дитятки»:
 * ззаду ворота у великій стіні (єдиний прохід), спереду шлагбаум. Числа PERIMETER у geography.js.
 * Стіна ділиться на ділянки мапи (споруда greatwall), кожна плита стоїть на своїй землі. Де лінію перетинає дорога чи колія, там зачинені сталеві ворота, над річкою ґрати.
 */
const H = Math.PI / 2; // поворот
const { high, wall, fence, yard } = PERIMETER, S = ZONE.chunk, HALF = ZONE.size / 2, PANE = 6;
/** Прохід у великій стіні на КПП: середина, ширина, висота. */
export const GATE = { x: -1054, w: 12, h: 7 };
/** Шлагбаум КПП: середина проїзду в паркані з плит. */
export const BOOM = { x: -1100, w: 12 };
const KPP = [-1078, 11718];

/** Лінії однакового штибу: стіна (k = wall) чи паркан (fence). axis: уздовж якої осі йде, at: стала координата, out: куди «назовні». */
const ring = ({ side, south }) => [{ axis: 'x', at: -side, from: -side, to: side, out: -1 }, { axis: 'x', at: south, from: -side, to: side, out: 1 }, { axis: 'z', at: -side, from: -side, to: south, out: -1 }, { axis: 'z', at: side, from: -side, to: south, out: 1 }];
const WALL = ring(wall), FENCE = ring(fence);

/** Чи тут вирубано: уздовж стіни й паркану дерева не ростуть, інакше через них перелізли б. */
export function cleared(x, z) {
  if (z > fence.south && z < fence.south + 46 && x > yard[0] && x < yard[1]) return true; // перед шлагбаумом місце проглядається
  const ax = Math.abs(x), s = z < 0 ? -z : 0, m = 8; if (ax < wall.side - m && s < wall.side - m && z < wall.south - m) return false; if (ax > fence.side + 4 || s > fence.side + 4 || z > fence.south + 4) return false;
  if (ax > wall.side - m || s > wall.side - m) return true; return z < wall.south + 12 || z > fence.south - 4 || (x > yard[0] - 3 && x < yard[1] + 3);
}
/** Ділянки, через які йде периметр: там після появи стіни номери речей зсунулися. */
export const ringCells = (map) => { const out = new Set(); for (const L of [...WALL, ...FENCE]) for (let v = L.from; v <= L.to; v += 64) out.add(L.axis === 'x' ? map.index(v, L.at) : map.index(L.at, v)); return out; };
/** Шматки стіни для далекого краєвиду: { x, z, axis, len }. */
export function wallLine(step = 32) { const out = []; for (const L of WALL) for (let v = L.from, e; v < L.to; v = e) { e = Math.min(L.to, (Math.floor(v / step + 1e-6) + 1) * step); const len = e - v, m = v + len / 2; if (len < 0.5) continue; out.push(L.axis === 'x' ? { x: m, z: L.at, axis: 'x', len } : { x: L.at, z: m, axis: 'z', len }); } return out; }

/** Де дороги й колія перетинають лінію: [місце вздовж неї, вид]. */
function crossings(L, roads) {
  const out = [], [u, v] = L.axis === 'x' ? [0, 1] : [1, 0];
  for (const r of roads) if (!r.street) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; if ((a[v] - L.at) * (b[v] - L.at) > 0 || a[v] === b[v]) continue; const at = a[u] + (b[u] - a[u]) * (L.at - a[v]) / (b[v] - a[v]); if (at > L.from + 8 && at < L.to - 8 && !out.some((q) => Math.abs(q[0] - at) < 14)) out.push([at, r.kind]); }
  return out;
}

/** Ставить увесь периметр. P: готовий план, з якого прибираємо те, що опинилось на лінії. */
export function placePerimeter(kit, P, terrain) {
  const inYard = (o, m = 2) => o.x > yard[0] - m && o.x < yard[1] + m && o.z > wall.south - m && o.z < fence.south + m, onLine = (o, r) => WALL.some((L) => { const [u, v] = L.axis === 'x' ? [o.x, o.z] : [o.z, o.x]; return Math.abs(v - L.at) < r && u > L.from - r && u < L.to + r; });
  const clean = (list, f) => { for (let i = list.length - 1; i >= 0; i--) if (f(list[i])) list.splice(i, 1); };
  clean(P.structs, (o) => inYard(o) || (o.type !== 'bridge' && o.type !== 'sunken' && onLine(o, 2 + Math.max(o.w, o.d) / 2))); clean(P.props, (o) => inYard(o, 30) || onLine(o, 2)); clean(P.wrecks, (o) => inYard(o) || onLine(o, 4)); clean(P.pads, (o) => inYard(o)); clean(P.mines, (o) => inYard(o, 30) || onLine(o, 4)); clean(P.fences, (o) => inYard(o)); clean(P.wells, (o) => inYard(o) || onLine(o, 3)); clean(P.cars, (o) => onLine(o, 4));
  for (const L of WALL) {
    const gates = crossings(L, P.roads).map(([at, kind]) => (L.out > 0 && L.axis === 'x' && Math.abs(at - GATE.x) < 30 ? { at: GATE.x, w: GATE.w, h: GATE.h, open: true } : { at, w: kind === 'rail' ? 8 : 9, h: 6 }));
    for (let c = Math.floor((L.from + HALF) / S) * S - HALF; c < L.to; c += S) { const a = Math.max(c, L.from), b = Math.min(c + S, L.to), m = (a + b) / 2, own = gates.filter((g) => g.at + g.w / 2 > a && g.at - g.w / 2 < b).map((g) => ({ ...g, at: g.at - m })); kit.add('greatwall', L.axis === 'x' ? m : L.at, L.axis === 'x' ? L.at : m, 0, L.axis === 'x' ? [b - a, 1.8] : [1.8, b - a], { axis: L.axis, len: b - a, out: L.out, gates: own }, { force: true, h: high }); }
  }
  // Паркан із плит: у проїздах стулки, над водою дротом
  const slabs = (axis, at, from, to) => { const n = Math.max(1, Math.round((to - from) / 52)); for (let i = 0; i < n; i++) { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n, m = (a + b) / 2, f = axis === 'x' ? [a, at, b, at] : [at, a, at, b]; if (terrain.at(axis === 'x' ? m : at, axis === 'x' ? at : m) > 0.5) P.fences.push({ x: axis === 'x' ? m : at, z: axis === 'x' ? at : m, a: [...f, 2.6, 'concrete'] }); } };
  for (const L of FENCE) { let cur = L.from; for (const [at] of crossings(L, P.roads).sort((a, b) => a[0] - b[0])) { const main = L.axis === 'x' && L.out > 0 && Math.abs(at - BOOM.x) < 30, g = main ? BOOM.x : at, w = main ? BOOM.w : 9; slabs(L.axis, L.at, cur, g - w / 2); cur = g + w / 2; if (!main) kit.add('slabgate', L.axis === 'x' ? g : L.at, L.axis === 'x' ? L.at : g, L.axis === 'x' ? 0 : 1, [9, 0.6], {}, { force: true, h: 3 }); } slabs(L.axis, L.at, cur, L.to); }
  for (const x of yard) slabs('z', x, wall.south + 1, fence.south);
  checkpoint(kit, P);
  // Південний ряд сховків лишився за парканом: такі самі стоять і по цей бік
  for (const s of P.structs.filter((o) => DENS[o.type] && o.z > wall.south && o.z < fence.south + 120 && Math.abs(o.x) < wall.side - 60)) for (let i = 0; i < 24; i++) { const x = Math.round(s.x + Math.cos(i * 2.4) * i * 5), z = Math.round(wall.south - 46 - (i % 5) * 9), m = ((x + HALF) % S + S) % S, y = [[0, 0], [-6, -6], [6, 6], [-6, 6], [6, -6]].map(([u, v]) => terrain.at(x + u, z + v)), lo = Math.min(...y); if (Math.min(m, S - m) < 10 || lo < 2.2 || Math.max(...y) - lo > 1.1 || P.onRoad(x, z, 14, 14, 2) || Math.hypot(x - GATE.x, z - wall.south) < 110) continue; const t = denKind(denHash(x, z), lo > 4.4, false); if (lo >= DENS[t].need && kit.add(t, x, z, i % 4, [DENS[t].w, DENS[t].d], {}, { h: 3.4, gap: 2 })) break; }
}

/** Подвір'я КПП: шлагбаум із будками, навіс для огляду над дорогою, казарма, ангар, вишки по кутах, світло. */
function checkpoint({ add, prop, car, pad, hall }, P) {
  const [X, Z] = KPP, o = (t, x, z, r = 0, size = [4, 4], opt = {}, h = 4) => add(t, X + x, Z + z, r, size, opt, { force: true, h }); pad(X, Z, 140, 100);
  o('kppboom', BOOM.x - X, fence.south - Z - 1.5, 0, [30, 10]); o('kppcanopy', 2, 0, 0, [30, 12], {}, 6); hall(X - 60, Z - 22, 1, 'post', 2, 5, 'panel'); o('hangar', 58, -24, 3, [12, 18]); o('garage', 62, 14, 3, [6.4, 8], { mat: 'brick', roof: 'roofG' }); o('garage', 62, 21, 3, [6.4, 8], { mat: 'brick', roof: 'roofG' });
  for (const s of [-1, 1]) o('watchtower', s * 68, 47, 0, [3, 3]); o('btr', 36, -40, 1, [4.4, 7.4]); o('truck', -32, 30, 0, [3, 9.4], { kind: 1 }); o('containers', 38, 42, 0, [11.3, 10], { n: 3 }); o('camp', -52, 26, 0, [10, 10]);
  for (const [x, z, q] of [[-36, 44, 0], [-30, 44, 0], [3, 44, 0], [9, 44, 0], [-20, -44, 1], [40, -46, 1]]) o('bags', x, z, q, [3, 1]); for (const [x, z] of [[-46, 46], [22, 46], [-46, -46], [60, -46], [-14, -18], [22, 18]]) prop('floodmast', X + x, Z + z, Math.atan2(-x, -z), 0.16, 9);
  for (const [x, z] of [[-29, 47], [-29, 36], [-29, 25], [-10, 47], [-10, 36], [-20, 10], [-20, -10], [19, 10], [20, -10], [16, -30], [34, -30]]) prop('jersey', X + x, Z + z, H, 1.1, 0.85); // смуги, що ведуть від шлагбаума до навісу й до воріт
  for (const [x, z, k] of [[-58, 8, 'crate'], [-56.6, 8.3, 'crate'], [-57.4, 10, 'crate'], [44, 2, 'crate'], [45.4, 2.2, 'crate'], [50, -6, 'dumpster'], [-40, -24, 'dumpster']]) prop(k, X + x, Z + z, hash2(x, z, 4) * 0.5, 0.7, 1); for (const z of [-30, -24, -18]) prop('bench', X - 49, Z + z, H, 0.4, 0.45); o('tentbig', -60, 0, 1, [9, 6]); o('tentbig', -60, -8, 1, [9, 6]);
  prop('flagpole', X - 42, Z + 2, 0, 0.1, 8); prop('radsign', X - 2, Z - 47, 0, 0.08, 2); for (const [x, z] of [[-33, 62], [-16, 62], [-36, 68], [-12, 68]]) prop('hedgehog', X + x, Z + z, hash2(x, z, 3) * 3, 0.6, 1.1); for (const [x, z] of [[30, 30], [31, 30.4], [-74, 6], [52, 30]]) prop('barrel', X + x, Z + z, 0, 0.3, 0.9);
  o('townsign', -46, 78, 0, [4, 1], { text: 'ДИТЯТКИ' }); car('uaz', X + 44, Z + 18, 1.5, { ready: false });
}

// ---------- споруди ----------
const hid = (b, x, y, z, w, h, d, stuff = 'metal') => { const o = b.box(x, y, z, w, h, d, 'hidden'); o.stuff = stuff; return o; };
/** Ділянка великої стіни. Локально йде вздовж осі axis; height(x, z): земля відносно b.b.y. */
ZONE_BLOCKS.greatwall = (b, rng, { axis, len, out, gates = [] }, height) => {
  const X = axis === 'x', at = (u, v) => (X ? [u, v] : [v, u]), g = (u, v = 0) => height(...at(u, v)), sea = -b.b.y, q = X ? 0 : 1, half = len / 2; b.b.w = X ? len : 1.8; b.b.d = X ? 1.8 : len; b.b.h = high;
  const block = (a, c, y0, y1, t, mat, ghost = false, v = 0) => { if (c - a < 0.02 || y1 - y0 < 0.02) return null; const [x, z] = at((a + c) / 2, v); return b.box(x, y0, z, X ? c - a : t, y1 - y0, X ? t : c - a, mat, ghost); }, put = (type, u, v, y, turn = 0) => { const [x, z] = at(u, v); b.prop(type, x, z, (q + turn) % 4, null, y); };
  const cuts = new Set([-half, half]); for (let u = -half + PANE; u < half - 1; u += PANE) if (!gates.some((o) => Math.abs(u - o.at) < o.w / 2 + 1.5)) cuts.add(u); for (const o of gates) for (const s of [-1, 1]) cuts.add(Math.max(-half, Math.min(half, o.at + s * o.w / 2))); const L = [...cuts].sort((a, c) => a - c), side = (s) => (s > 0 ? 0 : 2); // s: бік уздовж нормалі, модель лицем туди
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1], c = L[i], m = (a + c) / 2, w = c - a; if (w < 0.05) continue; const E = [a, m, c].flatMap((u) => [g(u, -0.8), g(u, 0.8)]), lo = Math.min(...E), mid = E.reduce((s, v) => s + v, 0) / 6, gate = gates.find((o) => Math.abs(m - o.at) < o.w / 2), wet = lo - sea < 0.3, top = Math.round((Math.max(mid, sea + 0.5) + high) * 2) / 2;
    if (gate) { block(a, c, lo + gate.h, top, 0.9, 'concrete'); if (!gate.open) { const H = Math.ceil(gate.h + mid - lo + 0.4); put(`steelgate:${w.toFixed(1)}:${H}`, m, 0, lo - 0.3); const [x, z] = at(m, 0); hid(b, x, lo - 0.5, z, X ? w : 0.3, gate.h + 0.6, X ? 0.3 : w); } block(a - 0.3, c + 0.3, lo + gate.h - 0.1, lo + gate.h + 0.7, 1.3, 'concrete'); }
    else if (wet) { const y = sea + 2.6, H = Math.min(16, Math.ceil(y - lo + 0.5)); block(a, c, y, top, 0.9, 'concrete'); block(a, a + 1.2, lo - 1, y + 0.05, 1.3, 'concrete'); const [x, z] = at(m, 0); hid(b, x, y - H, z, X ? w : 0.16, H, X ? 0.16 : w); put(`watergrate:${w.toFixed(1)}:${H}`, m, 0, y - H); }
    else { block(a, c, lo - 1.4, top, 0.9, 'concrete'); block(a, c, lo - 1.4, lo + 1.1 + mid - lo, 1.5, 'concrete'); }
    const base = Math.max(mid, sea + 2.6); for (const y of [4.2, 7.4, 10.6, 13.8]) if (!(gate && y < gate.h + 1)) block(a, c, base + y, base + y + 0.09, 0.94, 'tar', true); // шви між поясами плит
    block(a - 0.36, a + 0.36, (wet || gate ? top - 6 : lo - 1), top + 0.25, 1.3, 'concrete', true); block(a, c, top, top + 0.3, 1.5, 'concrete'); put(`wallwire:${w.toFixed(1)}`, m, 0, top + 0.3, side(out)); const n = Math.round((b.b.x + b.b.z + m) / PANE);
    if (w > 5 && n % 4 === 0) { put('walllamp', m, -out * 0.47, top - 1.1, side(-out)); put('walllamp', m, out * 0.47, top - 1.1, side(out)); } if (w > 5 && !wet && !gate && n % 8 === 3) for (const s of [-1, 1]) put('wallsign', m, s * 0.77, g(m, s) + 2.2, side(s)); if (w > 5 && !wet && !gate && n % 21 === 5) { put('wallpost', m, 0, top + 0.3, side(-out)); }
  }
  block(half - 0.36, half, sea > g(half) ? sea + 2.6 : g(half) - 1, g(half) + high, 1.3, 'concrete', true);
  for (const o of gates) if (o.open) { // головний прохід: два пілони, важка балка з написом, відсувна стулка збоку
    const y = Math.min(g(o.at - 8), g(o.at + 8)) - 1; for (const s of [-1, 1]) { block(o.at + s * (o.w / 2 + 2) - 2, o.at + s * (o.w / 2 + 2) + 2, y, y + high + 3.2, 4.4, 'concrete'); block(o.at + s * (o.w / 2 + 2) - 2.2, o.at + s * (o.w / 2 + 2) + 2.2, y + high + 3.2, y + high + 3.6, 4.9, 'concrete', true); put('wallpost', o.at + s * (o.w / 2 + 2), 0, y + high + 3.6, 0); for (const k of [-1, 1]) { put('hazard:1:3', o.at + s * (o.w / 2 + 0.6), k * 2.215, y + 1.2, side(k)); put('walllamp', o.at + s * (o.w / 2 + 2), k * 2.22, y + 8.6, side(k)); } }
    block(o.at - o.w / 2, o.at + o.w / 2, y + 1 + o.h, y + high + 1, 3.2, 'concrete'); put('hazard:12:0.6', o.at, 1.62, y + 1 + o.h, 0); put('hazard:12:0.6', o.at, -1.62, y + 1 + o.h, 2); put('gatesign:ЗОНА ВІДЧУЖЕННЯ', o.at, 1.66, y + 11.2, 0); put('gatesign:КПП ДИТЯТКИ', o.at, -1.66, y + 11.2, 2);
    const [x, z] = at(o.at + o.w + 4.4, -2.75); b.prop(`steelgate:${o.w.toFixed(1)}:7`, x, z, 0, null, g(o.at + o.w + 4, -3) + 0.08); hid(b, x, y, z, o.w, 8, 0.3);
  }
};
/** Зачинені стулки в паркані з плит: дорога далі закрита. */
ZONE_BLOCKS.slabgate = (b) => { Object.assign(b.b, { w: 9, d: 0.6, h: 3 }); b.prop('steelgate:9.0:3', 0, 0, 0, null, -0.3); hid(b, 0, -0.6, 0, 9, 3.3, 0.24); };
/** В'їзд: шлагбаум (піднімається сам, коли хтось під'їжджає: boom у village3d.js) і дві будки вартових. */
ZONE_BLOCKS.kppboom = (b, rng, { w = BOOM.w } = {}) => {
  Object.assign(b.b, { w: 30, d: 10, h: 3 }); const [x, z] = b.rotXZ(0, 0); b.b.boom = { x, z, y: b.b.y, w, rot: b.b.rot }; b.prop('boompost', -w / 2 + 0.2, 0, 0, [0.4, 1.1, 0.4], 0); b.prop('boomrest', w / 2 - 0.2, 0, 0, [0.2, 1, 0.2], 0);
  for (const s of [-1, 1]) { booth(b, s * 9, -3.4, s > 0 ? 3 : 1); for (const k of [0, 1]) b.prop('jersey', s * 6.6, -3 - k * 2.3, 1, [2.2, 0.85, 0.6], 0); } for (const s of [-1, 1]) b.prop('sandbags', s * 11.5, 3.6, 0, [2.6, 0.95, 0.6], 0); b.prop('stopsign', 7.2, 3, 0, [0.1, 2.4, 0.1], 0); b.b.posts = [];
};
/** Будка вартового 2.6 × 2.6: вікна з трьох боків, двері в бік q. */
function booth(b, x, z, q) {
  b.box(x, -0.5, z, 2.8, 0.6, 2.8, 'concrete'); b.box(x, 2.5, z, 3.2, 0.16, 3.2, 'roofG'); const D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  D.forEach(([nx, nz], i) => { const wide = nz !== 0, fx = x + nx * 1.25, fz = z + nz * 1.25, seg = (u, w, y, h, mat = 'plasterW') => b.box(fx + (wide ? u : 0), y, fz + (wide ? 0 : u), wide ? w : 0.12, h, wide ? 0.12 : w, mat); if (i === q) { seg(-0.9, 0.82, 0.1, 2.4); seg(0.9, 0.82, 0.1, 2.4); seg(0, 1, 2.15, 0.35); return; } seg(0, 2.6, 0.1, 0.9); seg(0, 2.6, 2.1, 0.4); for (const u of [-1.2, 1.2]) seg(u, 0.2, 1, 1.1); const [px, pz] = b.rotXZ(fx, fz); b.b.panes.push({ x: px, y: b.b.y + 1.55, z: pz, w: 2.2, h: 1.1, rot: b.b.rot * Math.PI / 2 + (wide ? 0 : Math.PI / 2) }); });
  const [nx, nz] = D[q]; b.prop('chair', x - nx * 0.4, z - nz * 0.4, q); b.prop('radio', x - nx * 0.95, z - nz * 0.95, q, null, 1); b.loot('military', x + 0.5, 0.12, z + 0.5);
}
/** Навіс над дорогою: тут оглядають машини. Дорога йде навскоси, тому проїзд широкий. */
ZONE_BLOCKS.kppcanopy = (b) => {
  Object.assign(b.b, { w: 30, d: 12, h: 6 }); b.box(0, 5.2, 0, 27, 0.5, 11, 'trim'); b.box(0, 5.12, 0, 26.6, 0.09, 10.6, 'metal'); for (const s of [-1, 1]) for (const z of [-4.6, 4.6]) { b.box(s * 11.6, -0.6, z, 0.9, 1.2, 0.9, 'concrete'); b.box(s * 11.6, 0, z, 0.34, 5.2, 0.34, 'metal'); }
  for (const s of [-1, 1]) { booth(b, s * 11.6, 0, s > 0 ? 3 : 1); b.prop('sign:КОНТРОЛЬ', s * 6.4, 5.72, 0, null, 5.3); for (const z of [-3, 0, 3]) b.prop('canopylamp', s * 5, z, 0, null, 5.06); b.prop('bench', s * 8.8, 4.4, 0, [1.5, 0.45, 0.5], 0); } b.prop('plaintable', 8.6, -3.4, 0, [1.3, 0.79, 0.8], 0); b.prop('portal', -8.4, -4, 0, null, 0); b.loot('medical', 8.6, 0.9, -3.4);
};
