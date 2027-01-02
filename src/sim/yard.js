import { ZONE_BLOCKS } from './blocks.js';
import { SQUADS } from './people.js';

/* Споруда господарства при таборі. Локально: загорода посередині, вулики праворуч, ворота на +z. Габарити моделей у src/client/yard3d.js. */
const W = 9, D = 7, X = -2;
ZONE_BLOCKS.yard = (b, rng, { key }, g) => {
  Object.assign(b.b, { w: 14, d: 8, h: 2, slim: true }); const x0 = X - W / 2, x1 = X + W / 2, low = (x, z) => g(x, z) - 0.03, at = (x, z) => { const [u, v] = b.rotXZ(x, z); return { x: u, z: v }; };
  for (let i = 0; i < W; i += 1.5) for (const s of [-1, 1]) { const x = x0 + 0.75 + i; if (s > 0 && i === 3) continue; b.prop('yardfence', x, s * D / 2, 0, [1.5, 1.35, 0.1], low(x, s * D / 2)); } b.prop('yardgate', x0 + 3.75, D / 2, 0, [1.5, 1.35, 0.1], low(x0 + 3.75, D / 2));
  for (let i = 0; i < 4; i++) for (const x of [x0, x1]) { const z = -D / 2 + 0.875 + i * 1.75; b.prop('yardfence:1.75', x, z, 1, [1.75, 1.35, 0.1], low(x, z)); }
  b.prop('coop', x0 + 1.6, -D / 2 + 1.1, 0, [2, 1.5, 1.2], low(x0 + 1.6, -2.4)); b.prop('trough', X + 1.2, -D / 2 + 0.8, 0, [1.8, 0.5, 0.5], low(X + 1.2, -2.7)); b.prop('haypile', x1 - 1, -D / 2 + 1, 0, null, low(x1 - 1, -2.5)); for (let i = 0; i < 3; i++) { const z = -2.4 + i * 1.7; b.prop('hive', 5.4, z, 3, [0.56, 1.15, 0.56], low(5.4, z)); }
  b.prop('rainbarrel', x0 - 0.9, 1.4, 1, [0.62, 1, 0.62], low(x0 - 0.9, 1.4));
  const A = at(x0, -D / 2), B = at(x1, D / 2), nest = at(x0 + 1.6, -D / 2 + 1.8), Y = b.b.y; b.b.yard = { key, y: Y, pen: { minX: Math.min(A.x, B.x), maxX: Math.max(A.x, B.x), minZ: Math.min(A.z, B.z), maxZ: Math.max(A.z, B.z) }, nest: { ...nest, y: Y + 0.55 }, hives: [0, 1, 2].map((i) => ({ ...at(5.4, -2.4 + i * 1.7), y: Y + 0.8 })), work: [at(X + 1.2, D / 2 + 0.9), at(4.2, -0.6), at(x0 - 0.9, 2.6), at(X - 2, D / 2 + 0.9)] };
};
/** Ставить господарство якнайближче до кожного табору, де є рівне вільне місце. */
export function placeYards({ add, onRoad, taken }, terrain, late = false) {
  for (const s of SQUADS) { if (late ? !s.yard : s.late) continue; const [X, Z] = s.old ?? [s.x, s.z]; let best = null; for (let r = 14; r < 90 && !best; r += 6) for (let i = 0; i < 16; i++) { const a = i * 0.3927 + r, x = Math.round(X + Math.cos(a) * r), z = Math.round(Z + Math.sin(a) * r), rot = i % 4, w = rot % 2 ? 8 : 14, d = rot % 2 ? 14 : 8, h = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => terrain.height(x + u * w / 2, z + v * d / 2)), k = Math.max(...h) - Math.min(...h); if (k > 0.7 || h[0] < 1.6 || onRoad(x, z, w, d, 2) || taken(x, z, w, d, 2)) continue; if (!best || k < best[3]) best = [x, z, rot, k]; } if (best) add('yard', best[0], best[1], best[2], [14, 8], { key: s.key, ...(late ? { since: 5 } : {}) }, { force: true, h: 2 }); }
}
