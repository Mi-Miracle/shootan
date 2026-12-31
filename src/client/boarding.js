import { SEATS } from '../sim/config.js';
import { exitAt, seatOf, spotOf } from '../sim/seats.js';
import { VEHICLES, toLocal } from '../sim/vehicles.js';

/*
 * Як гравець сідає в авто й устає: де очі й куди повернуте тіло в кожну мить. Камера гравця (main.js) і тіло (driver.js) беруть одне й те саме.
 * Усе в координатах авто; k: 0 стоїть надворі, 1 сидить. Очі пірнають під верх прорізу. Час рахує екран сам, сервер каже лише «почав».
 */
const ease = (t) => t * t * (3 - 2 * t), sat = (v) => Math.max(0, Math.min(1, v));
const clocks = new Map();
/** Скільки вже минуло для цього гравця (0..1) і звідки він почав. */
function clock(p, v, dt) {
  let c = clocks.get(p.id); const b = p.board; if (!c || c.car !== b.car || c.out !== b.out || c.seat !== b.seat || b.t < c.last - 0.3) { const s = { at: b.out ? spotOf(v, p) : seatOf(v.type, b.seat).at }, side = s.at[0] < 0 ? -1 : 1; clocks.set(p.id, (c = { car: b.car, seat: b.seat, out: b.out, t: 0, side, S: s.at, at: b.out ? [side * (VEHICLES[v.type].wid / 2 + 0.55), 0, exitAt(v, b.seat)] : (([x, z]) => [x, p.y - v.y, z])(toLocal(v, p.x, p.z)) })); }
  c.last = b.t; c.t += dt; return c;
}
export const settle = (id) => clocks.delete(id);
/** { eye: [x, y, z], turn: куди дивиться тіло відносно авто, k, at: де стоїть, S: очі на сидінні, side: -1 лівий борт }. dt = 0: лише глянути. */
export function boarding(p, v, dt = 0) {
  const c = clock(p, v, dt), q = sat(c.t / (p.board?.fast ? SEATS.jump : SEATS.time)), k = c.out ? 1 - q : q, u = ease(k), { S, at, side } = c, V = VEHICLES[v.type], M = [side * (V.wid / 2 - 0.12), Math.min(S[1] + 0.02, V.h - 0.22), (exitAt(v, c.seat) + S[2]) / 2], O = [at[0], at[1] + 1.65, at[2]];
  return { eye: O.map((o, i) => { const m = 2 * M[i] - (o + S[i]) / 2; return o * (1 - u) ** 2 + 2 * m * u * (1 - u) + S[i] * u * u; }), turn: (c.out ? -1.15 : 0.95) * side * (1 - ease(sat(k * 1.15))), k, at, S, side, out: c.out };
}
