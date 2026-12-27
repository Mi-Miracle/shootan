import { ZONE_BLOCKS } from './blocks.js';
import { LINES, trackOf } from './railline.js';

// ---------- полустанки ----------
ZONE_BLOCKS.halt = (b, rng, { side }) => { // колія за +z від помосту
  Object.assign(b.b, { w: 13, d: 5, h: 3, slim: true }); b.box(0, 0, 0.6, 12, 0.95, 3, 'concrete'); for (const s of [-1, 1]) b.box(s * 6.5, 0, 0.6, 1, 0.48, 2.2, 'concrete'); const Y = 0.95;
  b.prop('haltshed', -3.2, 0, 0, null, Y); b.box(-3.2, Y, -0.75, 4, 2.3, 0.12, 'hidden').stuff = 'wood'; b.prop('haltsign', 3.4, -0.7, 0, null, Y); b.prop('bench', -3.2, -0.3, 0, [1.5, 0.45, 0.45], Y);
  b.prop('sandbags', 4.6, 1.2, 0, [1.8, 0.8, 0.6], Y); b.prop('drum', 1.2, -0.4, 0, [0.6, 0.94, 0.6], Y); b.prop('crate', 0, -0.35, 0, [0.9, 0.9, 0.9], Y); b.loot(side === 'order' || side === 'free' ? 'soldier' : 'garage', -3.6, Y + 0.02, 0.6); b.loot('kitchen', 2.3, Y + 0.02, 0.2); b.loot('garage', -1.4, Y + 0.02, 0.9);
};
/** Ставить поміст збоку від колії біля кожної зупинки. */
export function placeHalts({ add, onRoad, taken }, map) {
  const K = trackOf(map); for (const L of LINES) for (const [x, z] of L.stops) { const s = K.near(x, z); let done = false; for (const d of [0, 25, -25, 50, -50, 80, -80, 120, -120]) { const [X, Z, dx, dz] = K.at(s + d), l = Math.hypot(dx, dz), alongX = Math.abs(dx) > Math.abs(dz); if (Math.min(Math.abs(dx), Math.abs(dz)) / l > 0.24) continue; for (const q of [1, -1]) for (const off of [5, 5.6, 6.3]) { if (done) break; const cx = X + (alongX ? 0 : q * off), cz = Z + (alongX ? q * off : 0), rot = alongX ? (q > 0 ? 2 : 0) : q > 0 ? 3 : 1, [w, e] = alongX ? [14, 4.4] : [4.4, 14], h = [[0, 0], [w / 2, 0], [-w / 2, 0], [0, e / 2], [0, -e / 2]].map(([u, v]) => map.terrain.height(cx + u, cz + v)); if (Math.max(...h) - Math.min(...h) > 0.9 || h[0] < 1.5 || taken(cx, cz, w, e, 1)) continue; let gap = 9; for (let u = -9; u <= 9; u++) { const [a, b] = K.at(s + d + u); gap = Math.min(gap, Math.hypot(Math.max(0, Math.abs(a - cx) - w / 2), Math.max(0, Math.abs(b - cz) - e / 2))); } if (gap < 1.7) continue; add('halt', Math.round(cx * 2) / 2, Math.round(cz * 2) / 2, rot, [14, 4.4], { side: L.side }, { force: true, h: 4 }); done = true; } if (done) break; } }
}
