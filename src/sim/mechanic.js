import { chairName, isChair } from './chairs.js';
import { ATT, ITEMS, partFor } from './items.js';
import { PARTSPOTS } from './partspots.js';
import { spareClash } from './racks.js';
import { barred, rattle } from './carlock.js';
import { aimCar, doorOpen, doorsOf } from './seats.js';
import { VEHICLES, carDistance, mountTrouble, slotsOf, toLocal } from './vehicles.js';
import { eyeOf } from './household.js';

/*
 * Деталь авто під прицілом: навівся, натиснув U, і її знято (або поставлено, коли гніздо порожнє, а деталь у руках, сумці чи поруч).
 * Що видно, те й знімається: двигун і все коло нього лише з відчиненою чи знятою кришкою, крісла крізь відчинені або зняті двері (чи кришку ззаду, коли немає кузова). Час, інструменти й порядок робіт ті самі, що й у вікні речей (wrench у world.js).
 */
const REACH = 2.7, BAY = ['engine', 'carb', 'gen', 'rad', 'battery', 'plug'];
const LIDS = { hood: 'Капот', trunk: 'Багажник' };
/** Скільки до ящика [x0, x1, y0, y1, z0, z1] уздовж променя, або null. */
function box(o, d, B, pad) {
  let t0 = 0, t1 = REACH; for (let i = 0; i < 3; i++) { const lo = B[i * 2] - pad, hi = B[i * 2 + 1] + pad; if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) return null; continue; } const a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) return null; } return t0;
}
const size = (B) => (B[1] - B[0]) * (B[3] - B[2]) * (B[5] - B[4]);
/** Де стоїть деталь. Свічки на моделі не видно: вони спереду зверху на двигуні. */
export function spotOf(type, slot) {
  const V = VEHICLES[type]; if (slot.startsWith('wheel')) { const i = +slot[5] - 1, x = (i % 2 ? 1 : -1) * V.track / 2, z = (i < 2 ? -1 : 1) * V.base / 2, R = V.wheelR; return [x - 0.16, x + 0.16, 0, R * 2, z - R, z + R]; }
  const P = PARTSPOTS[type]; if (slot === 'plug' && P.engine) { const E = P.engine; return [E[0] - 0.04, E[0] + 0.12, E[3] - 0.14, E[3] + 0.02, E[4], E[4] + 0.2]; } return P[slot] ?? null;
}
/** Назва гнізда для підказки. */
export const partName = (type, slot) => (isChair(slot) ? chairName(slot) : slot === 'hood' && VEHICLES[type].rear ? 'Кришка двигуна' : LIDS[slot] ?? ATT[slot]);
/** Деталь, на яку дивиться гравець: { v, slot, it }, it: null для порожнього гнізда, під яке є деталь; або null. */
export function aimPart(world, p) {
  if (p.vehicle !== null || p.ride || p.down > 0) return null; const eye = p.y + eyeOf(p), cp = Math.cos(p.pitch), dx = -Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cp; let best = null, score = Infinity;
  for (const v of world.vehicles) {
    if (Math.abs(v.x - p.x) > 7 || Math.abs(v.z - p.z) > 7 || carDistance(v, p.x, p.z) > 2) continue; const V = VEHICLES[v.type], [ox, oz] = toLocal(v, p.x, p.z), c = Math.cos(v.yaw), s = Math.sin(v.yaw), o = [ox, eye - v.y, oz], d = [dx * c - dz * s, dy, dx * s + dz * c], look = aimCar(v, p.x, eye, p.z, dx, dy, dz, REACH);
    const opened = (q) => !v.att[q] || !!v.open?.[q], bay = V.hood ? opened('hood') : false, front = opened(V.rear ? 'trunk' : 'hood'), side = ox < 0 ? 'L' : 'R', salon = doorsOf(v.type).some((q) => q.endsWith(side) && doorOpen(v, q)) && Math.abs(ox) > V.wid / 2 - 0.1 || (v.raw && true);
    const add = (slot, t, bias) => { if (t === null || t + bias >= score) return; const it = v.att[slot]; if (!it && !world.partNear(p, slot)) return; score = t + bias; best = { v, slot, it: it ?? null }; };
    for (const slot of slotsOf(v.type)) {
      const B = spotOf(v.type, slot); if (!B) continue; const wheel = slot.startsWith('wheel');
      if (['hood', 'trunk', 'doorL', 'doorR'].includes(slot)) { if (v.att[slot]) { if (look?.part === slot || (look?.door === slot && !look.seat)) add(slot, LIDS[slot] && v.open?.[slot] ? REACH : box(o, d, B, 0.05) ?? 1.6, 0); } else add(slot, box(o, d, B, 0), 0.4); continue; }
      if (BAY.includes(slot) && !(slot === 'battery' && V.rear ? front : bay)) continue; if (slot === 'spare' && V.rear && !front) continue; if (!v.att[slot] && spareClash(v, slot)) continue; if (isChair(slot) && !salon) continue;
      add(slot, box(o, d, B, wheel ? 0.02 : 0.03), wheel ? -0.12 : BAY.includes(slot) ? -0.6 + size(B) * 2 : isChair(slot) ? -0.3 : 0); // у моторному відсіку дрібніше важить більше за двигун, на якому воно висить
    }
  } return best;
}
/** Ціле колесо в руках, а під прицілом пробите: міняються місцями. */
const swaps = (p, f) => { const c = p.gear.carry; return !!f.it?.flat && c?.item === f.it.item && !c.flat; };
function changeWheel(world, p, f) {
  const { v, slot, it } = f, bad = mountTrouble(v, slot, ITEMS[it.item], false); if (bad) return world.say(p, bad);
  v.att[slot] = p.gear.carry; p.gear.carry = it; p.from = null; if (p.held === v.att[slot].uid) p.held = it.uid; v.settled = false; world.say(p, 'Колесо замінено, пробите в руках'); world.emit({ type: 'mount', x: v.x, y: v.y, z: v.z });
}
/** U: зняти деталь під прицілом або поставити на порожнє місце. */
export function usePart(world, p) {
  const f = aimPart(world, p); if (!f) return world.say(p, 'Глянь на деталь: колесо, двері, кришку, крісло чи те, що під капотом'); if (barred(p, f.v)) return rattle(world, p, f.v);
  if (!f.it) return world.mount(p, f.v.uid, f.slot); if (swaps(p, f)) return changeWheel(world, p, f); world.action(p.id, { type: 'take', uid: f.it.uid });
}
/** Підказка: { name, on: зняти чи поставити, bad: чому поки не можна }. */
export function partWord(world, p, f) {
  const it = f.it ?? world.partNear(p, f.slot), d = ITEMS[it?.item ?? partFor(f.slot)], bad = mountTrouble(f.v, f.slot, d, !f.it) ?? (d.mount && !world.toolsNear(p) ? 'потрібен набір інструментів' : null); return { name: partName(f.v.type, f.slot), on: !f.it, swap: swaps(p, f), bad };
}
