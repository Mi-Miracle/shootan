import { doorOpen, doorsOf, seatOf } from './seats.js';
import { VEHICLES, toWorld } from './vehicles.js';

/*
 * Стрільба з авто: пасажир сидить і стріляє крізь отвір: опущене скло (дія car, win), відчинені чи зняті двері, вибите скло. Водій тримає кермо.
 * Куля вилітає там, де лінія погляду виходить із кабіни, тому власний кузов їй не заважає, а в залізо чи ціле скло стріляти не можна.
 */
/** Авто, з якого цей гравець може стріляти, або null. */
export function gunner(world, p) { const v = p.vehicle === null || p.board ? null : world.carOf(p); return v && v.driver !== p.id ? v : null; }
/** Чи зайняті руки кермом чи посадкою: зброю не перезарядити. */
export const steering = (world, p) => p.vehicle !== null && !gunner(world, p);
/** Куди виходить погляд: { at: точка пострілу, wait: чому стріляти не можна }. (dx, dy, dz) напрям у світі. */
export function portOf(v, p, dx, dy, dz) {
  const V = VEHICLES[v.type], [ex, ey, ez] = seatOf(v.type, p.seat).at, c = Math.cos(v.yaw), s = Math.sin(v.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, W = V.wid / 2, [z0, z1] = V.cabin, G = v.wear?.glass ?? {};
  let t = Infinity, side = null; const out = (k, name) => { if (k > 0 && k < t) { t = k; side = name; } }; if (Math.abs(lx) > 1e-6) out(((lx > 0 ? W : -W) - ex) / lx, lx > 0 ? 'right' : 'left'); if (Math.abs(lz) > 1e-6) out(((lz > 0 ? z1 : z0) - ez) / lz, lz > 0 ? 'rear' : 'front'); if (Math.abs(dy) > 1e-6) out(((dy > 0 ? V.h : V.belt - 0.25) - ey) / dy, dy > 0 ? 'roof' : 'floor');
  const y = ey + dy * t, z = ez + lz * t, k = t + 0.12, [X, Z] = toWorld(v, ex + lx * k, ez + lz * k), at = [X, v.y + ey + dy * k, Z], leaf = side === 'left' || side === 'right' ? doorsOf(v.type).filter((d) => d.endsWith(side === 'left' ? 'L' : 'R')) : [], d = leaf.length > 1 && z > (V.seat[2] + 0.35) ? leaf[1] : leaf[0];
  if (d && doorOpen(v, d)) return { at }; if (side === 'floor' || side === 'roof' || y < V.belt - 0.04) return { at, wait: 'Кузов заважає: цілься у вікно' }; if (G[side]) return { at };
  if (d) return v.open?.win ? { at } : { at, wait: 'Спершу опусти скло: Alt, «Вікна»' }; return { at, wait: side === 'front' ? 'Лобове скло ціле: стріляй у бокове вікно' : 'Заднє скло ціле: стріляй у бокове вікно' };
}
