import { ITEMS } from './items.js';
import { allItems, takeItem } from './inventory.js';
import { wornList } from './wear.js';

/*
 * Ліхтарі й нічне бачення. beam у предмета: { lvl, power, range, angle, tint, life }: рівень, яскравість, дальність, розхил, колір, на скільки секунд вистачає батарейок.
 * nv: рівень приладу 1..3, life у nvLife. Заряд у самій речі: it.charge 0..100. Сіла батарейка: наступну бере сам, якщо є.
 */
const charge = (it) => it.charge ?? 100;
const spare = (world, p, it) => { if (!takeItem(p, 'cells', 1)) return false; it.charge = 100; world.say(p, `${ITEMS[it.item].name}: нові батарейки`); return true; };
/** Усі ліхтарі при гравцеві: на зброї в руках, на голові, у руках, у кишенях. */
export function lamps(world, p) {
  const own = world.heldItem(p)?.att, gun = own?.side && ITEMS[own.side.item].beam ? own.side : own?.under, head = wornList(p).flatMap(([, g]) => [g, ...Object.values(g.att ?? {})]).filter((a) => a && ITEMS[a.item].beam), out = [];
  if (gun && ITEMS[gun.item].beam) out.push([gun, 'gun']); for (const a of head) out.push([a, 'head']); if (p.gear.carry && ITEMS[p.gear.carry.item].beam) out.push([p.gear.carry, 'hand']);
  for (const it of allItems(p)) if (ITEMS[it.item].kind === 'gadget' && ITEMS[it.item].beam && it !== p.gear.carry) out.push([it, 'pocket']); return out;
}
/** Найяскравіший заряджений. У кишені ліхтар світить крізь пальці: слабше, ніж у руці. */
const best = (l) => l.filter(([it]) => charge(it) > 0).sort((a, b) => rank(b) - rank(a))[0] ?? null, rank = ([it, at]) => ITEMS[it.item].beam.power * (at === 'pocket' ? 0.75 : 1);
export function toggleLight(world, p) {
  if (p.flashlight) { p.flashlight = false; p.beam = null; return true; } const l = lamps(world, p); if (!l.length) { world.say(p, 'Нема чим світити: потрібен ліхтар'); return false; }
  if (!best(l) && !spare(world, p, l[0][0])) { world.say(p, 'Батарейки сіли, запасних немає'); return false; } p.flashlight = true; stepLight(world, p, 0); return true;
}
/** Прилад нічного бачення на голові. */
export const goggles = (p) => wornList(p).flatMap(([, g]) => Object.values(g.att ?? {})).filter((a) => a && ITEMS[a.item].nv).sort((a, b) => ITEMS[b.item].nv - ITEMS[a.item].nv)[0] ?? null;
export function toggleNv(world, p) {
  if (p.nv) { p.nv = false; return true; } const it = goggles(p); if (!it) { world.say(p, 'Потрібен прилад нічного бачення на шоломі'); return false; }
  if (charge(it) <= 0 && !spare(world, p, it)) { world.say(p, 'Прилад розряджений, запасних батарейок немає'); return false; } p.nv = true; return true;
}
const drain = (world, p, it, life, dt) => { it.charge = Math.max(0, charge(it) - dt / life * 100); return it.charge > 0 || spare(world, p, it); };
export function stepLight(world, p, dt) {
  if (p.flashlight) { const b = best(lamps(world, p)); if (!b || !drain(world, p, b[0], ITEMS[b[0].item].beam.life, dt) && !best(lamps(world, p))) { p.flashlight = false; p.beam = null; world.say(p, 'Світло згасло'); } else { const B = ITEMS[b[0].item].beam, c = charge(b[0]); p.beam = { power: B.power * (b[1] === 'pocket' ? 0.75 : 1) * (c < 12 ? 0.35 + c / 12 * 0.65 : 1), range: B.range, angle: B.angle, tint: B.tint, at: b[1], low: c < 5 }; } } else p.beam = null;
  if (p.nv) { const it = goggles(p); if (!it || !drain(world, p, it, ITEMS[it.item].nvLife, dt)) p.nv = false; }
}
export const chargeWord = (it) => { const c = charge(it); return c > 75 ? 'повні' : c > 40 ? 'десь половина' : c > 12 ? 'сідають' : c > 0 ? 'майже сіли' : 'сіли'; };
