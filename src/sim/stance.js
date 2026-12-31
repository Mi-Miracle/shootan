import { PLAYER } from './config.js';

/*
 * Лягти (p.prone, разом із p.crouched), визирнути з-за рогу (p.lean від -1 ліворуч до 1 праворуч), нахилитися вперед (p.bow 1) чи відхилитися назад (-1).
 * Виконується і на екрані гравця: без випадкового. Зсувається голова, а тулуб лишається на місці: звідти й дивляться, і стріляють (headX, headZ).
 */
export const bowReach = (bow) => (bow > 0 ? PLAYER.bow : PLAYER.recline) * bow; // на скільки метрів голова попереду
export const headX = (p) => p.x + Math.cos(p.yaw) * (p.lean ?? 0) * PLAYER.lean - Math.sin(p.yaw) * bowReach(p.bow ?? 0), headZ = (p) => p.z - Math.sin(p.yaw) * (p.lean ?? 0) * PLAYER.lean - Math.cos(p.yaw) * bowReach(p.bow ?? 0);
/** Один крок нахилу k до want. dx, dz: куди зсувається голова за want = 1, x, z: звідки. */
function tilt(world, p, k, want, x, z, dx, dz, dt) {
  const now = p[k] ?? 0; if (!want && !now) return; let to = want; if (to) { const y = p.y + (p.prone ? 0.36 : p.crouched ? 0.95 : 1.55), l = Math.hypot(dx, dz), e = (l + 0.14) / l; if (!world.map.col.clear(x, y, z, x + dx * to * e, y, z + dz * to * e)) to = 0; }
  p[k] = Math.abs(to - now) < 0.02 ? to : now + (to - now) * Math.min(1, dt * 9);
}
export function leanStep(world, p, want = 0, dt, bow = 0) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw), L = PLAYER.lean; tilt(world, p, 'lean', want, p.x, p.z, c * L, -s * L, dt);
  const q = (p.lean ?? 0) * L, R = bow < 0 ? PLAYER.recline : PLAYER.bow; tilt(world, p, 'bow', p.prone ? 0 : bow, p.x + c * q, p.z - s * q, -s * R, -c * R, dt);
}
