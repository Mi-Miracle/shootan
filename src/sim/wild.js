import { BREAK } from './config.js';
import { hash2, makeRng } from './rng.js';

/*
 * Що росте саме: гриби, трави й суниці під деревами, ягоди на кущах, садові дерева біля хат. Усе залежить лише від місця дерева чи куща.
 * Узяте лежить у world.picked: гриб під ключем 'w<номер дерева>', ягоди 'b<номер куща>', плоди дерева просто під його номером.
 */
const pick = (u, l) => { for (const [k, w] of l) if ((u -= w) < 0) return k; return l.at(-1)[0]; };
const MUSH = { pine: [['porcini', 0.28], ['chanterelle', 0.32], ['flyagaric', 0.28], ['deathcap', 0.12]], birch: [['birchbolete', 0.42], ['porcini', 0.18], ['flyagaric', 0.22], ['deathcap', 0.18]], red: [['glowcap', 0.55], ['flyagaric', 0.45]] };
const HERBS = [['fireweed', 0.36], ['mint', 0.24], ['chamomile', 0.22], ['strawberry', 0.18]], BERRIES = [['raspberry', 0.4], ['blackberry', 0.35], ['rosehip', 0.25]];
/** Скільки дає одне місце. */
export const HARVEST = { porcini: 2, chanterelle: 4, birchbolete: 2, flyagaric: 2, deathcap: 2, glowcap: 2, fireweed: 3, mint: 3, chamomile: 3, strawberry: 6, raspberry: 7, blackberry: 7, rosehip: 5 };
/** Розкладає дари лісу по деревах і кущах щойно складеної ділянки: дереву o.wild = { item, x, y, z, key }, кущу o.berry. */
export function sowWild({ trees, bushes, buildings, terrain: T, isRoad }) {
  for (const t of trees) {
    const h = hash2(t.x, t.z, 11), a = h * 40, mush = h >= 0.06 && h < 0.17, herb = h >= 0.24 && h < 0.33; if (!mush && !herb) continue; const x = t.x + Math.cos(a) * 1.7, z = t.z + Math.sin(a) * 1.7; if (T.slope(x, z) > 0.35 || T.height(x, z) < 2 || isRoad(x, z) || buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 11)) continue;
    t.wild = { item: mush ? pick((h - 0.06) / 0.11, MUSH[t.type] ?? MUSH.pine) : t.type === 'red' ? 'fireweed' : pick((h - 0.24) / 0.09, HERBS), x, y: T.height(x, z), z, key: `w${t.brk}` };
  }
  for (const b of bushes) { const h = hash2(b.x, b.z, 13); if (h < 0.2 && T.height(b.x, b.z) > 2) b.berry = { item: pick(h / 0.2, BERRIES), x: b.x, y: b.y, z: b.z, key: `b${b.brk}` }; }
}
/** Переносить знайдене на крихкі речі: за ними гравець його й бачить. */
export function adopt(breakables, trees, bushes, base = 0) { for (const t of trees) if (t.wild) breakables[t.brk - base].wild = t.wild; for (const b of bushes) if (b.berry) breakables[b.brk - base].berry = b.berry; }
export const ORCHARD = ['appletree', 'peartree', 'cherrytree', 'plumtree'];
/** Садові дерева біля сільських хат. Кладе у props (late), як і сховища. */
export function placeOrchard({ buildings, props, terrain: T, isRoad }, near, add) {
  for (const b of buildings) {
    if (!['house', 'bighouse'].includes(b.type) || !b.inside) continue; const r = makeRng(Math.floor(hash2(b.x * 3, b.z * 3, 83) * 2 ** 31)), n = r.int(0, 3), I = b.inside;
    for (let i = 0, k = 0; i < 24 && k < n; i++) {
      const a = r.range(0, 6.28), d = r.range(8, 17), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d, y = T.height(x, z), kind = r.pick(ORCHARD), rot = r.range(0, 6.28), s = r.range(0.85, 1.15); if (y < 2 || T.slope(x, z) > 0.3 || isRoad(x, z) || isRoad(x + 2, z) || isRoad(x - 2, z) || isRoad(x, z + 2) || isRoad(x, z - 2)) continue;
      if (x > I.minX - 3 && x < I.maxX + 3 && z > I.minZ - 3 && z < I.maxZ + 3) continue; if (near(x, z, 2.2).length || buildings.some((q) => q !== b && q.inside && x > q.inside.minX - 2.6 && x < q.inside.maxX + 2.6 && z > q.inside.minZ - 2.6 && z < q.inside.maxZ + 2.6)) continue;
      const col = { cyl: true, x, z, r: 0.17, minY: y - 1, maxY: y + 3.6, mat: 'wood', tree: true }; add(col); props.push({ type: kind, x, y, z, rot, s, late: true, col }); k++;
    }
  }
}
export const isFruit = (kind) => ORCHARD.includes(kind);
for (const k of ORCHARD) BREAK[k] = { mat: 'wood', vol: 0.5, noise: 40 };
