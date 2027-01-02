import { GATE, at, inPocket, kindAt } from './breachdata.js';
import { EPOCHS } from './rootdata.js';
import { ITEMS } from './items.js';
import { earOf } from './tune.js';
import { charged, riftsNear } from './rift.js';

/*
 * Сканери Сердець: прилади, які ловлять відлуння Першокаменя. Працюють у руках, пішки.
 * hear: за скільки метрів чують; arrow: показує напрям; map: мінікарта зі стежкою й зсувами довкола (traps метрів).
 * Просто неба ведуть до відкритого Розлому (Серце за ним) або до Серця, яке хтось кинув; усередині до самого Серця, а коли його вже підібрали, ті, що з екраном, показують вихід.
 * p.hum 0..1: як часто пищить; p.scan: що малює екран (client/scanner.js); стежку (scanpath.js) рахує сам екран.
 */
export const SCANNERS = {
  cricket: { lvl: 1, hear: 700 }, vane: { lvl: 2, hear: 1600, arrow: true }, helm: { lvl: 3, hear: 3200, arrow: true, map: true, traps: 80 },
};
/** Чим стали детектори артефактів у старих збереженнях. */
export const GONE_SCAN = { tuner: 'cricket', beeper: 'cricket', seeker: 'vane', oracle: 'helm', tossbolt: 'nails' };
const beats = (i) => !!i && (!!ITEMS[i.item]?.heart || (i.cargo ?? []).some(beats) || Object.values(i.att ?? {}).some(beats));
/** Куди веде сканер із цього місця: { x, z, kind: 'heart' | 'gate' | 'exit', d } або null. */
export function goalOf(world, p) {
  const B = world.breach, inside = inPocket(p.x), l = [], add = (o, kind) => l.push({ x: o.x, z: o.z, kind, d: Math.hypot(o.x - p.x, o.z - p.z) });
  for (const q of world.loot.values()) if (inPocket(q.x) === inside && beats(q.it)) add(q, 'heart');
  for (const z of world.zombies) if (z.state === 'dead' && inPocket(z.x) === inside && beats(z)) add(z, 'heart');
  if (!inside && B?.phase === 'open') add(B, 'gate'); if (inside && !l.length && B?.kind === 'root' && B.phase === 'open') EPOCHS.forEach((e, i) => { if (!(B.lit >> i & 1)) add(at(e, 'root'), 'memo'); }); if (inside && !l.length) add(at(GATE, kindAt(p.x)), 'exit');
  return l.sort((a, b) => a.d - b.d)[0] ?? null;
}
/** Чверть секунди роботи сканера в руках. */
export function listen(world, p) {
  p.hum = 0; p.scan = null; const D = earOf(p.gear.carry); if (!D || p.vehicle !== null) return;
  let g = goalOf(world, p); if (g && (g.d > D.hear || (g.kind === 'exit' && !D.arrow))) g = null; if (g) p.hum = Math.max(0.02, 1 - Math.sqrt(g.d / D.hear)); if (!D.arrow) return;
  p.scan = { heart: true, goal: g && { x: g.x, z: g.z, kind: g.kind }, hear: D.hear, list: D.map ? riftsNear(world, p.x, p.z, D.traps).map((a) => ({ x: a.x, z: a.z, r: a.r, kind: a.kind, still: charged(world, a) })) : [] };
}
