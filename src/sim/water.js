import { LABS, TUNNEL } from './config.js';

/*
 * Де вода. Просто неба її дзеркало завжди на y = 0 (річки, стави, море), а в підземеллях стоять свої затоплені місця: b.pools [{ minX, maxX, minZ, maxZ, hi, lo }].
 * hi: рівень, коли насоси мертві; lo: коли є струм і воду відкачано. Рівень рахується з часу рубильника, нічого не зберігається, тому в усіх гравців він однаковий.
 */
/** 0 повно води, 1 відкачано: насоси тягнуть воду спершу, а перед самим кінцем струму вона вертається. */
export function drained(world, key) { const on = world.labs?.[key]?.on ?? 0, now = world.time; if (on <= now) return 0; const D = TUNNEL.drain; return Math.max(0, Math.min(1, (now - (on - LABS.power)) / D, (on - now) / D)); }
export const poolLevel = (world, b, q) => q.hi + (q.lo - q.hi) * drained(world, b.lab);
/** Рівень води над точкою або -Infinity, коли тут води бути не може. */
export function surfaceAt(world, x, z, y) {
  const m = world.map; if (!m.terrain.denAt?.(x, z)) return 0; const b = m.buildingAt(x, z, y); if (!b?.deep) return y < 0 ? 0 : -Infinity;
  for (const q of b.pools ?? []) if (x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ) return poolLevel(world, b, q); return -Infinity;
}
