import { clamp } from './rng.js';

/*
 * Колія, вагони й полустанки: лише геометрія, однакова для симуляції, екрана й мапи (рух і екіпажі в railway.js). Габарити мають збігатися з src/client/railway3d.js.
 */
/** Вагони: довжина, ширина, висота перешкоди, настил. */
export const WAGONS = { drez: { l: 5.4, w: 2.5, h: 1.05, deck: 1.05 }, loco: { l: 7, w: 2.7, h: 3.3, deck: 1.25 }, flat: { l: 9.4, w: 2.7, h: 1.25, deck: 1.25 }, van: { l: 8.6, w: 2.7, h: 3.4, deck: 1.25 } };
export const CONSIST = { drezyna: ['drez'], train: ['loco', 'flat', 'van'] };
/** Відрізки: [x, z] точки приблизно, на колію їх кладе trackOf. */
export const LINES = [
  { id: 'west', kind: 'drezyna', side: 'free', stops: [[-11700, -7590], [-9700, -7530], [-7520, -7484]] },
  { id: 'mid', kind: 'train', side: 'order', stops: [[-6560, -7490], [-3900, -7760], [-700, -9850]] },
  { id: 'east', kind: 'drezyna', side: 'bandit', stops: [[600, -10000], [3400, -10240], [6100, -10325]] },
  { id: 'far', kind: 'drezyna', side: 'loner', stops: [[6700, -10345], [9300, -10420], [11700, -10480]] },
];
class Track {
  constructor(map) {
    this.T = map.terrain; this.pts = map.roads.find((r) => r.kind === 'rail' && !r.street).pts; this.acc = [0]; for (let i = 1; i < this.pts.length; i++) this.acc.push(this.acc[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1])); this.len = this.acc.at(-1);
  }
  /** Точка колії: x, z і напрям. */
  at(s) { s = clamp(s, 0.01, this.len - 0.01); let a = 0, b = this.acc.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.acc[m] <= s) a = m; else b = m; } const k = (s - this.acc[a]) / (this.acc[b] - this.acc[a]), [x0, z0] = this.pts[a], [x1, z1] = this.pts[b]; return [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, x1 - x0, z1 - z0]; }
  near(x, z) { let best = 0, d = Infinity; for (let i = 0; i < this.pts.length; i++) { const q = Math.hypot(this.pts[i][0] - x, this.pts[i][1] - z); if (q < d) { d = q; best = i; } } return this.acc[best]; }
  /** Вагон завдовжки l із серединою на s: стоїть на двох візках. */
  pose(s, l) { const g = l * 0.33, [ax, az] = this.at(s + g), [bx, bz] = this.at(s - g), ay = this.T.height(ax, az), by = this.T.height(bx, bz), L = Math.hypot(ax - bx, az - bz) || 1; return { x: (ax + bx) / 2, y: (ay + by) / 2 + 0.28, z: (az + bz) / 2, yaw: Math.atan2(-(ax - bx) / L, -(az - bz) / L), pitch: Math.atan2(ay - by, L) }; }
}
const tracks = new WeakMap();
export const trackOf = (map) => tracks.get(map) ?? tracks.set(map, map.zone ? new Track(map) : null).get(map);
/** Середини вагонів відносно першого: [зсув назад, вид]. */
export const layout = (kind) => { let d = 0; return CONSIST[kind].map((c, i, l) => { if (i) d += (WAGONS[l[i - 1]].l + WAGONS[c].l) / 2 + 0.8; return [d, c]; }); };
export const LAYOUT = Object.fromEntries(Object.keys(CONSIST).map((k) => [k, layout(k)]));
/** Повна довжина: від середини першого вагона до хвоста. */
export const tail = (kind) => { const [d, c] = LAYOUT[kind].at(-1); return d + WAGONS[c].l / 2; };
export const carsOf = (map, t, s = t.s) => LAYOUT[t.kind].map(([d, c]) => ({ kind: c, ...trackOf(map).pose(s - d, WAGONS[c].l) }));
export const spot = (c, x, z) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); return [c.x + x * q + z * s, c.y - 0.28 + WAGONS[c.kind].deck - Math.sin(c.pitch) * z, c.z - x * s + z * q]; };
/** Місця для пасажирів: вагон, вбік, уздовж. Номер у грі на один більший: нульове тримає машиніст. */
export const SPOTS = { drezyna: [[0, 0, 1.3], [0, 0.1, 2.3]], train: [[1, 0, -1.6], [1, -0.4, 0.4], [1, 0.4, 1.9]] };
export const seatAt = (map, t, seat, s = t.s) => { const [i, x, z] = SPOTS[t.kind][Math.max(0, seat - 1)], [d, c] = LAYOUT[t.kind][i]; return spot({ kind: c, ...trackOf(map).pose(s - d, WAGONS[c].l) }, x, z); };

// ---------- перешкода ----------
/** Випихає тіло з вагонів; повертає вагон, якого торкнулося. Виконується і в гравця онлайн. */
export function pushFromTrain(map, t, b, rad) {
  if (Math.abs(t.x - b.x) > 40 || Math.abs(t.z - b.z) > 40) return null; let hit = null; for (const c of carsOf(map, t)) { const W = WAGONS[c.kind], dx = b.x - c.x, dz = b.z - c.z, s = Math.sin(c.yaw), q = Math.cos(c.yaw), lx = dx * q - dz * s, lz = dx * s + dz * q, hx = W.w / 2 + rad, hz = W.l / 2 + rad; if (Math.abs(lx) >= hx || Math.abs(lz) >= hz || b.y > c.y + W.h || b.y + 1.7 < c.y) continue; const px = hx - Math.abs(lx), pz = hz - Math.abs(lz), X = px < pz ? Math.sign(lx || 1) * hx : lx, Z = px < pz ? lz : Math.sign(lz || 1) * hz; b.x = c.x + X * q + Z * s; b.z = c.z - X * s + Z * q; hit = c; } return hit;
}
/** На якій відстані від тіла найближчий вагон. */
export const trainGap = (map, t, p) => carsOf(map, t).reduce((m, c) => { const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), q = Math.cos(c.yaw), W = WAGONS[c.kind]; return Math.min(m, Math.hypot(Math.max(0, Math.abs(dx * q - dz * s) - W.w / 2), Math.max(0, Math.abs(dx * s + dz * q) - W.l / 2))); }, Infinity);

