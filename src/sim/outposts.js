import { ZONE_BLOCKS } from './blocks.js';
import { SQUADS } from './people.js';
import { CARRIER, GUNSHIP, HAULER, HELI } from './config.js';

/* Подвір'я бази фракції: прапор, дошка оголошень, спільна скриня (b.vault), мішки з піском. Габарити моделей у src/client/faction3d.js. Ставиться в самому кінці плану, у старих збереженнях (dug < 5) ці ділянки складаються наново. */
ZONE_BLOCKS.outpost = (b, rng, { side }, g) => {
  Object.assign(b.b, { w: 9, d: 5, h: 2, slim: true }); const low = (x, z) => g(x, z) - 0.02, at = (x, z) => { const [u, v] = b.rotXZ(x, z); return { x: u, z: v }; };
  b.prop(`fflag:${side}`, -3.4, -1.2, 0, [0.16, 6.4, 0.16], low(-3.4, -1.2)); b.prop(`fboard:${side}`, -0.6, -1.5, 0, [1.9, 2, 0.14], low(-0.6, -1.5)); b.prop(`fvault:${side}`, 2.7, -1.3, 0, [1.5, 0.82, 0.8], low(2.7, -1.3));
  b.prop('sandbags', -3.1, 1.9, 0, [2.6, 0.95, 0.6], low(-3.1, 1.9)); b.prop('sandbags', 3.1, 1.9, 0, [2.6, 0.95, 0.6], low(3.1, 1.9)); b.prop('bench', -0.6, 0.1, 0, [1.5, 0.45, 0.45], low(-0.6, 0.1));
  b.b.vault = { side, ...at(2.7, -1.3), y: low(2.7, -1.3) };
};
/** Майданчики гелікоптерів у плані не значаться, тож подвір'я само тримається від них осторонь. */
const PADS = [HELI, CARRIER, HAULER, GUNSHIP].flatMap((M) => M.pads.map(([x, z]) => [x, z, M.rotor + 9]));
/** Найближче рівне вільне місце до точки. */
function spot(s, [w0, d0], from, to, { onRoad, taken }, terrain, steep = 0.6) {
  for (let r = from; r < to; r += 4) { let best = null; for (let i = 0; i < 24; i++) {
    const a = i * 0.2618 + r, x = Math.round(s.x + Math.cos(a) * r), z = Math.round(s.z + Math.sin(a) * r), rot = Math.abs(s.x - x) > Math.abs(s.z - z) ? (s.x > x ? 1 : 3) : s.z > z ? 0 : 2, [w, d] = rot % 2 ? [d0, w0] : [w0, d0], h = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => terrain.height(x + u * w / 2, z + v * d / 2)), k = Math.max(...h) - Math.min(...h);
    if (k > steep || h[0] < 1.6 || PADS.some(([u, v, r]) => Math.hypot(u - x, v - z) < r + (w0 > 20 ? 10 : 0)) || onRoad(x, z, w, d, 1.5) || taken(x, z, w, d, 1.5)) continue; if (!best || k < best[3]) best = [x, z, rot, k];
  } if (best) return best; } return null;
}
export function placeOutposts({ add, onRoad, taken }, terrain) {
  const F = { onRoad, taken }, l = SQUADS.find((s) => s.key === 'lisny'), B = spot(l, [27, 21], 26, 110, F, terrain, 1.6); if (B) add('bunker', B[0], B[1], B[2], [27, 20], { kind: 'bar', since: 5 }, { force: true });
  for (const s of SQUADS) if (s.boss) { const q = spot(s, [9, 5], 9, 80, F, terrain); if (q) add('outpost', q[0], q[1], q[2], [9, 5], { key: s.key, side: s.side, since: 5 }, { force: true, h: 2 }); }
}
