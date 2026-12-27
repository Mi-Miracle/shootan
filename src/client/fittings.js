import { hash2 } from '../sim/rng.js';

/*
 * Що висить на стінах справжніх будинків: номер, лічильник, лампа над дверима, газова труба, антена, кондиціонери, сушарки з білизною, пожежний щит, вентилятори, гучномовець.
 * Тут лише розкладка, без three: fittings(b) → [{ type, x, y, z, rot, s }]; моделі у fittings3d.js. Нічого з цього не має колізій, тому виступає недалеко або висить угорі.
 * Місце мусить бути вільне: під річчю суцільна стіна, поруч немає вікна, дверей, балкона, драбини чи іншої речі (це перевіряє tests/fittings.test.js).
 */
const TURN = [[1, 0], [0, 1], [-1, 0], [0, -1]], HOME = ['house', 'bighouse'], PLANT = ['works', 'turbines', 'reactor', 'hangar', 'garage', 'firehouse'], PUBLIC = ['hall', 'culture', 'store', 'pool', 'station', 'shop', 'firehouse', 'barracks'], SKIP = /^(cellar|bunker|den|dugout|pohrib|ruincellar|drywell|heatwell|tunnel|lab|ruin|unfinished|sarcophagus|church|containers|ship)/;
const TOOLS = ['scythe', 'trough', 'bowsaw', 'garlic', 'wallladder', 'lifebelt'];

/** Чотири боки споруди: суцільні ділянки стіни, вікна й усе, що заважає. u іде вздовж стіни, коли дивитися на неї знадвору, зліва направо. */
export function facades(b) {
  if (!b.w || !b.d) return []; const [c, s] = TURN[b.rot], t = b.slim ? 0.15 : 0.1, X = b.w / 2 + t, Z = b.d / 2 + t, loc = (x, z) => { const a = x - b.x, e = z - b.z; return [a * c - e * s, a * s + e * c]; };
  const F = [{ half: X, edge: Z, uo: (x, z) => [x, z] }, { half: Z, edge: X, uo: (x, z) => [-z, x] }, { half: X, edge: Z, uo: (x, z) => [-x, -z] }, { half: Z, edge: X, uo: (x, z) => [z, -x] }], back = [(u, o) => [u, Z + o], (u, o) => [X + o, -u], (u, o) => [-u, -Z - o], (u, o) => [-X - o, u]];
  F.forEach((S, i) => {
    Object.assign(S, { wall: [], stop: [], panes: [], doors: [], rot: (b.rot + i) * Math.PI / 2, at: (u, y, o) => { const [x, z] = back[i](u, o); return [b.x + x * c + z * s, b.y + y, b.z + z * c - x * s]; } });
    for (const q of b.boxes) { if (q.inner) continue; const A = S.uo(...loc(q.minX, q.minZ)), B = S.uo(...loc(q.maxX, q.maxZ)), u0 = Math.min(A[0], B[0]), u1 = Math.max(A[0], B[0]), o0 = Math.min(A[1], B[1]) - S.edge, o1 = Math.max(A[1], B[1]) - S.edge, r = [u0, u1, q.minY - b.y, q.maxY - b.y]; if (Math.abs(o1) < 0.06 && !q.ghost && q.mat !== 'hidden') S.wall.push(r); else if (o1 > 0.06 && o0 < 1.2 && r[3] > 0.15) S.stop.push(r); }
    for (const p of b.panes) { const [u, o] = S.uo(...loc(p.x, p.z)); if (Math.abs(o + t - S.edge) < 0.12) S.panes.push({ u, y: p.y - b.y, w: p.w, h: p.h }); }
    for (const d of b.doors) { const [u, o] = S.uo(...loc(d.ox, d.oz)); if (o > S.edge - 0.3 && Math.abs(u) < S.half) S.doors.push(u); }
    for (const p of b.props) { const [u, o] = S.uo(...loc(p.x, p.z)); if (o < S.edge - 0.12 || o > S.edge + 1.5) continue; const [k, a] = p.type.split(':'), y = p.y - b.y, L = /sign/.test(k) ? Math.max(2.2, (a?.length ?? 8) * 0.25) : k === 'mural' ? 7 : 0.6, h = /^(ladder|downpipe)$/.test(k) ? [-0.2, +a + 0.6] : k === 'mural' ? [-7, 7] : k === 'ivy' ? [-2.5, 0.3] : [-0.4, 2.2]; S.stop.push([u - L, u + L, y + h[0], y + h[1]]); }
  }); return F;
}
const hit = (r, u0, u1, y0, y1) => r[0] < u1 && r[1] > u0 && r[2] < y1 && r[3] > y0;
/** Чи вільна ділянка стіни. pad: відступ від вікон, м. */
export function free(S, u0, u1, y0, y1, pad = 0.12) {
  if (u0 < -S.half + 0.05 || u1 > S.half - 0.05 || S.stop.some((r) => hit(r, u0, u1, y0, y1)) || S.panes.some((p) => hit([p.u - p.w / 2 - pad, p.u + p.w / 2 + pad, p.y - p.h / 2 - pad, p.y + p.h / 2 + pad], u0, u1, y0, y1)) || S.doors.some((d) => hit([d - 0.75, d + 0.75, 0, 2.25], u0, u1, y0, y1))) return false;
  const nu = Math.max(1, Math.ceil((u1 - u0) / 0.45)), ny = Math.max(1, Math.ceil((y1 - y0) / 0.6)), near = S.wall.filter((r) => hit(r, u0, u1, y0, y1)); for (let i = 0; i <= nu; i++) for (let j = 0; j <= ny; j++) { const u = u0 + (u1 - u0) * i / nu, y = y0 + (y1 - y0) * j / ny; if (!near.some((r) => u >= r[0] - 0.01 && u <= r[1] + 0.01 && y >= r[2] - 0.01 && y <= r[3] + 0.01)) return false; } return true;
}

/** size: ширина, низ і верх від точки кріплення. */
const SIZE = { houseno: [0.46, -0.16, 0.16], meterbox: [0.4, -0.35, 0.9], doorlamp: [0.24, -0.2, 0.2], entrylamp: [0.3, -0.12, 0.12], entryno: [0.7, -0.1, 0.1], intercom: [0.16, -0.14, 0.14], plaque: [0.66, -0.24, 0.24], hours: [0.4, -0.26, 0.26], horn: [0.5, -0.3, 0.3], flood: [0.5, -0.2, 0.3], fireshield: [1.5, -0.7, 0.75], cabinet: [0.9, -0.75, 0.7], walfan: [0.95, -0.48, 0.48], acunit: [0.86, -0.36, 0.34], dish: [0.8, -0.4, 0.45], drying: [1.7, -0.95, 0.1], scythe: [1.6, -0.45, 0.35], trough: [0.62, -0.62, 0.5], bowsaw: [1.3, -0.25, 0.25], garlic: [0.5, -0.65, 0.05], wallladder: [3, -0.25, 0.25], lifebelt: [0.75, -0.36, 0.36], birdhouse: [0.3, -0.3, 0.3], gasbox: [0.55, -0.4, 0.4] };
export function fittings(b) {
  if (SKIP.test(b.type) || b.den || b.deep || b.mound || b.fence || !b.boxes?.length) return []; const F = facades(b); if (!F.length || !F.some((S) => S.wall.length)) return []; const out = [], h = (k) => hash2(Math.round(b.x * 3) + k * 7, Math.round(b.z * 3) - k, 77), top = b.h ?? Math.max(...F.flatMap((S) => S.wall.map((r) => r[3]))), home = HOME.includes(b.type), plant = PLANT.includes(b.type);
  const add = (S, type, u, y, o = 0, s = null) => { const [x, Y, z] = S.at(u, y, o); out.push({ type, x, y: Y, z, rot: S.rot, s, S, u, h: y }); };
  /** Вішає річ на перше вільне з місць [[u, y]…]. Зайняте запам'ятовує. */
  const hang = (S, type, spots, pad = 0.12) => { const [w, lo, hi] = SIZE[type.split(':')[0]]; for (const [u, y] of spots) if (free(S, u - w / 2, u + w / 2, y + lo, y + hi, pad)) { add(S, type, u, y); S.stop.push([u - w / 2 - 0.08, u + w / 2 + 0.08, y + lo - 0.05, y + hi + 0.05]); return true; } return false; };
  const across = (S, y, k, n = 7) => Array.from({ length: n }, (_, i) => [((h(k + i) - 0.5) * 2) * (S.half - 0.6), y]), front = F.find((S) => S.doors.length) ?? F[0], others = F.filter((S) => S !== front), shut = home ? 0.62 : 0.15; // shut: віконниці хат
  /** Труба вздовж стіни на висоті y, зі стояком від землі. kind: gas жовта газова, steam у теплоізоляції. */
  const line = (S, kind, y, low, r) => {
    const a = -S.half + 0.45, e = S.half - 0.4; let end = a; for (let u = a + 1; u <= e + 1e-6; u += 0.5) { if (!free(S, a, Math.min(u, e), y - 0.08, y + 0.08, 0.03)) break; end = Math.min(u, e); } if (end - a < 1.6 || !free(S, a - 0.1, a + 0.1, low, y, 0.05)) return false;
    add(S, `${kind}up`, a, low, r, [1, y - low, 1]); add(S, `${kind}run`, a, y, r, [end - a, 1, 1]); add(S, `${kind}knee`, a, y, r); add(S, `${kind}end`, end, y, r); for (let u = a + 0.9; u < end; u += kind === 'gas' ? 1.7 : 3) add(S, `${kind}clip`, u, y, r); S.stop.push([a - 0.15, end + 0.1, y - 0.12, y + 0.12], [a - 0.15, a + 0.15, low, y]); return true;
  };

  if (home || b.type === 'shed' || b.type === 'barn') {
    const d = front.doors[0] ?? 0, side = h(1) > 0.5 ? 1 : -1; if (home) {
      hang(front, `houseno:${1 + Math.floor(h(2) * 24)}`, [[d + side * 1.35, 2.0], [d - side * 1.35, 2.0], [front.half - 0.6, 2.1], [-front.half + 0.6, 2.1]], shut); hang(front, 'doorlamp', [[d + 0.92, 2.1], [d - 0.92, 2.1]], shut); hang(front, 'meterbox', [[d - side * 1.1, 1.5], [d + side * 1.1, 1.5], [-front.half + 0.7, 1.5], [front.half - 0.7, 1.5]], shut);
      if (h(3) > 0.35) { const S = others.find((q) => line(q, 'gas', top - 0.24, 1.0, 0.09)); if (S) add(S, 'gasbox', -S.half + 0.45, 0.8, 0); }
      const r = b.roofs[0]; if (r && h(4) > 0.3) { const along = r.w >= r.d, k = (h(5) > 0.5 ? 1 : -1) * (along ? r.w : r.d) * 0.3, [c, s] = TURN[b.rot], x = along ? k : 0, z = along ? 0 : k; if (!b.props.some((p) => p.type === 'chimney' && Math.hypot(p.x - (b.x + x * c + z * s), p.z - (b.z + z * c - x * s)) < 1)) out.push({ type: 'tvmast', x: b.x + x * c + z * s, y: b.y + r.y + r.h - 0.2, z: b.z + z * c - x * s, rot: h(6) * 6.28, s: null }); }
      if (r && h(7) > 0.45) { const S = F[(r.w >= r.d ? 1 : 0) + (h(8) > 0.5 ? 2 : 0)]; add(S, 'birdhouse', 1.05, r.y + 0.36, 0.01); }
    }
    const n = home ? 2 + Math.floor(h(9) * 2) : 2, start = Math.floor(h(10) * TOOLS.length); for (let i = 0; i < n; i++) { const T = TOOLS[(start + i) % TOOLS.length]; for (const S of [...others, front]) if (hang(S, T, across(S, T === 'garlic' ? 2.2 : T === 'wallladder' ? 0.95 : 1.6, 20 + i * 9), home ? 0.55 : 0.15)) break; }
    if (h(11) > 0.5) for (const S of others) if (free(S, S.half - 1.7, S.half - 0.5, 0.45, Math.min(2.5, top - 0.3), shut)) { add(S, 'ivy', S.half - 1.1, 2.5, 0.02); break; }
    return out;
  }

  const lit = (S, y) => S.doors.forEach((d, i) => { if (i < 6) hang(S, plant ? 'flood' : 'entrylamp', [[d, y], [d + 1.4, y], [d - 1.4, y]]); }), PUB = PUBLIC.includes(b.type);
  if (b.type === 'panel') {
    front.doors.forEach((d, i) => { hang(front, `entryno:${i + 1}`, [[d, 2.42]]); hang(front, 'entrylamp', [[d + 0.62, 2.42], [d - 0.62, 2.42]]); }); const rear = F[(F.indexOf(front) + 2) % 4]; if (line(rear, 'gas', 2.93, 1, 0.1)) add(rear, 'gasbox', -rear.half + 0.45, 0.8, 0);
    for (const S of [front, rear]) hang(S, `houseno:${1 + Math.floor(h(2) * 24)}`, [[-S.half + 0.7, 2.6], [S.half - 0.7, 2.6]]);
  } else { lit(front, plant ? Math.min(top - 0.5, 4.75) : 2.65); if (PUB && front.doors.length) { const d = front.doors[0]; hang(front, b.type === 'shop' || b.type === 'store' ? 'hours' : `plaque:${Math.floor(h(12) * 3)}`, [[d + 1.28, 1.7], [d - 1.28, 1.7], [d + 1.6, 1.7], [d - 1.6, 1.7], [d + 2.1, 1.7], [d - 2.1, 1.7], [d + 2.8, 1.7], [d - 2.8, 1.7]]); } }
  // Квартири й кабінети: кондиціонери, тарілки, сушарки під вікнами
  if (b.type === 'panel' || b.type === 'hall' || b.type === 'shop' || b.type === 'store') F.forEach((S, i) => S.panes.forEach((p, j) => {
    const q = hash2(Math.round(p.u * 5) + j, Math.round(p.y * 5) + Math.round(b.x) + i, 31); if (p.w > 2.6 || p.y < 1) return; const e = p.w / 2, y = p.y - p.h / 2;
    if (q < 0.1) hang(S, 'acunit', [[p.u + e + 0.62, y + 0.1], [p.u - e - 0.62, y + 0.1], [p.u, y - 0.5]]); else if (q < 0.17) hang(S, 'dish', [[p.u + e + 0.6, y + 0.5], [p.u - e - 0.6, y + 0.5]]); else if (q < 0.29 && b.type === 'panel' && p.y > 3.5) hang(S, `drying:${Math.floor(q * 100) % 3}`, [[p.u, y - 0.12]], 0.02);
  }));
  if (b.type === 'shop') for (const S of others) if (hang(S, 'acunit', across(S, 2.45, 40))) break;
  // Цехи, гаражі, ангари: щит із лопатою й відром, електрошафа, вентилятори, труби
  if (plant || b.type === 'barracks') {
    for (const [i, T] of ['cabinet', 'fireshield'].entries()) for (const S of i ? [front, ...others] : [...others, front]) if (hang(S, T, across(S, 1.45, 50 + i * 9, 9))) break;
    if (b.type !== 'garage' && b.type !== 'barracks') { const L = [...others].sort((p, q) => q.half - p.half), y = top > 6 ? Math.min(top - 1.1, 5.6) : top - 0.55; L.some((S) => line(S, 'steam', y, 0.1, 0.32) || line(S, 'steam', 3.1, 0.1, 0.32)); for (const S of L) for (let i = 0; i < Math.min(5, Math.floor(S.half / 6) + 1); i++) hang(S, 'walfan', across(S, Math.min(top - 1.3, 3.4), 70 + i * 5 + S.rot, 3)); }
  }
  if (b.type === 'garage') for (const [i, T] of ['bowsaw', 'lifebelt'].entries()) for (const S of others) if (hang(S, T, across(S, 1.7, 90 + i * 6))) break;
  if ((plant || PUB) && b.type !== 'garage' && b.type !== 'shop' && h(13) > 0.25) hang(front, 'horn', across(front, Math.min(top - 0.5, 4.3), 95));
  return out;
}
