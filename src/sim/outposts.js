import { SQUADS } from './people.js';
import { placeStrongholds } from './strongholds.js';
import { CARRIER, GUNSHIP, HAULER, HELI } from './config.js';

/** Майданчики гелікоптерів у плані не значаться, тож подвір'я само тримається від них осторонь. */
const PADS = [HELI, CARRIER, HAULER, GUNSHIP].flatMap((M) => M.pads.map(([x, z]) => [x, z, M.rotor + 9]));
/** Найближче рівне вільне місце до точки. */
function spot(s, [w0, d0], from, to, { onRoad, taken }, terrain, steep = 0.6) {
  for (let r = from; r < to; r += 4) { let best = null; for (let i = 0; i < 24; i++) {
    const a = i * 0.2618 + r, x = Math.round(s.x + Math.cos(a) * r), z = Math.round(s.z + Math.sin(a) * r), rot = Math.abs(s.x - x) > Math.abs(s.z - z) ? (s.x > x ? 1 : 3) : s.z > z ? 0 : 2, [w, d] = rot % 2 ? [d0, w0] : [w0, d0], h = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => terrain.height(x + u * w / 2, z + v * d / 2)), k = Math.max(...h) - Math.min(...h);
    if (k > steep || h[0] < 1.6 || PADS.some(([u, v, r]) => Math.hypot(u - x, v - z) < r + (w0 > 20 ? 10 : 0)) || onRoad(x, z, w, d, 1.5) || taken(x, z, w, d, 1.5)) continue; if (!best || k < best[3]) best = [x, z, rot, k];
  } if (best) return best; } return null;
}
/** Бункер Лісових біля лісництва, тоді великі бази. */
export function placeOutposts(kit, terrain) {
  const { add } = kit, [x, z] = SQUADS.find((s) => s.key === 'lisny').old, B = spot({ x, z }, [27, 21], 26, 110, kit, terrain, 1.6); if (B) add('bunker', B[0], B[1], B[2], [27, 20], { kind: 'bar', since: 5 }, { force: true });
  placeStrongholds(kit);
}
