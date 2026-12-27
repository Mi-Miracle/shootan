import { ZONE_BLOCKS } from './blocks.js';
import { hash2 } from './rng.js';

/*
 * Те, що лежить на дні річок і ставка: затоплені човни, вантажівки, скинуті ящики. Де саме, вирішує placeSunk із зерна (наприкінці плану Зони). Над частиною гойдається буй, решту треба шукати.
 * Моделі: src/client/sunk3d.js (габарити мають збігатися). Дно під річкою близько п'яти метрів.
 */
export const SUNK = { cell: 700, tries: 9, deep: -3.4, share: 0.62, buoy: 0.45 };
const goods = (b, rng, list) => { for (const [t, x, z, y = 0.08] of list) if (rng.chance(0.8)) b.loot(t, x, y, z); };
const box = (b, type, x, z, r = 0, y = 0) => b.prop(type, x, z, r, { chest: [0.98, 0.62, 0.56], ammobox: [0.98, 0.42, 0.44], safe: [0.62, 1.1, 0.58], drum: [0.6, 0.94, 0.6] }[type], y);
ZONE_BLOCKS.sunken = (b, rng, { kind, buoy }, g) => {
  Object.assign(b.b, { w: 7, d: 9, h: 3, slim: true }); const low = (x, z) => g(x, z) - 0.05;
  if (kind === 'boat') { b.prop('sunkboat', 0, 0, 0, null, low(0, 0)); for (const s of [-1, 1]) b.box(s * 1.15, low(0, 0), 0.2, 0.16, 1.05, 5.6, 'hidden').stuff = 'metal'; b.box(0, low(0, 0), 3, 2.2, 1.05, 0.16, 'hidden').stuff = 'metal'; box(b, 'ammobox', 0.4, 2.2, 0, low(0, 2) + 0.12); box(b, 'chest', -0.4, -1.2, 0, low(0, -1) + 0.12); goods(b, rng, [['military', 0.3, 0.6, 0.25], ['hunter', -0.4, 1.4, 0.25], ['medical', 2.2, -1.5, low(2.2, -1.5) + 0.1]]); }
  else if (kind === 'truck') { b.prop('sunktruck', 0, 0, 0, [2.3, 1.7, 5.6], low(0, 0)); box(b, 'ammobox', 2.4, 1.2, 1, low(2.4, 1.2)); box(b, 'drum', -2.2, 2.4, 0, low(-2.2, 2.4)); box(b, rng.chance(0.5) ? 'safe' : 'chest', 0.6, 4, 2, low(0.6, 4)); goods(b, rng, [['military', 2.3, -1.4, low(2.3, -1.4) + 0.1], ['garage', -2.2, -0.6, low(-2.2, -0.6) + 0.1], ['soldier', 1.6, 3.4, low(1.6, 3.4) + 0.1]]); }
  else { b.prop('sunkcargo', 0, 0, 0, [2.2, 1.3, 2.2], low(0, 0)); box(b, 'ammobox', 1.9, 0.8, 1, low(1.9, 0.8)); box(b, 'chest', -1.9, -0.5, 1, low(-1.9, -0.5)); goods(b, rng, [['military', 0.6, 2, low(0.6, 2) + 0.1], ['lab', -1.2, 1.9, low(-1.2, 1.9) + 0.1], ['medical', 1.6, -1.6, low(1.6, -1.6) + 0.1]]); }
  if (buoy) b.prop('sunkbuoy', 1.6, -2, 0, null, -b.b.y);
};
export function placeSunk({ add, onRoad, taken }, terrain, cfg) {
  const H = cfg.size / 2, C = SUNK.cell, bits = new Map(), at = (x, z) => { const i = Math.floor(x / 512), j = Math.floor(z / 512), k = `${i}|${j}`; let F = bits.get(k); if (!F) bits.set(k, F = terrain.feats(i * 512, j * 512, i * 512 + 512, j * 512 + 512)); return terrain.at(x, z, F); };
  for (let j = 0; j * C < cfg.size; j++) for (let i = 0; i * C < cfg.size; i++) {
    const h = (k) => hash2(i * 7 + k, j * 11 - k, 911); if (h(0) > SUNK.share) continue;
    for (let t = 0; t < SUNK.tries; t++) { const x = Math.round(i * C - H + 40 + h(t * 2 + 1) * (C - 80)), z = Math.round(j * C - H + 40 + h(t * 2 + 2) * (C - 80)); if (Math.max(Math.abs(x), Math.abs(z)) > H - 160 || at(x, z) > SUNK.deep || [[5, 0], [-5, 0], [0, 6], [0, -6]].some(([u, v]) => at(x + u, z + v) > SUNK.deep) || onRoad(x, z, 14, 14) || taken(x, z, 10, 12)) continue; add('sunken', x, z, Math.floor(h(40) * 4), [7, 9], { kind: ['boat', 'truck', 'cargo'][Math.floor(h(41) * 3)], buoy: h(42) < SUNK.buoy }, { force: true, h: 2 }); break; }
  }
}
