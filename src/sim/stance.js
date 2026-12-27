import { PLAYER } from './config.js';

/*
 * Лягти (p.prone, разом із p.crouched) і визирнути з-за рогу (p.lean від -1 ліворуч до 1 праворуч). Виконується і на екрані гравця: без випадкового.
 * Голова зсувається вбік, а тулуб лишається за рогом: звідти й дивляться, і стріляють (headX, headZ).
 */
export const headX = (p) => p.x + Math.cos(p.yaw) * (p.lean ?? 0) * PLAYER.lean, headZ = (p) => p.z - Math.sin(p.yaw) * (p.lean ?? 0) * PLAYER.lean;
export function leanStep(world, p, want = 0, dt) {
  const now = p.lean ?? 0; if (!want && !now) return; let to = want; if (to) { const y = p.y + (p.prone ? 0.36 : p.crouched ? 0.95 : 1.55), c = Math.cos(p.yaw), s = -Math.sin(p.yaw), D = PLAYER.lean + 0.14; if (!world.map.col.clear(p.x, y, p.z, p.x + c * to * D, y, p.z + s * to * D)) to = 0; }
  p.lean = Math.abs(to - now) < 0.02 ? to : now + (to - now) * Math.min(1, dt * 9);
}
