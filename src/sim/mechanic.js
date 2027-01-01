import { chairName, isChair } from './chairs.js';
import { ATT, ITEMS, partFor } from './items.js';
import { PARTSPOTS } from './partspots.js';
import { bedSpares, inBoot, spareClash } from './racks.js';
import { barred, rattle } from './carlock.js';
import { aimCar, doorOpen, doorsOf } from './seats.js';
import { VEHICLES, carDistance, mountTrouble, slotsOf, toLocal } from './vehicles.js';
import { eyeOf } from './household.js';
import { HANDS } from './config.js';
import { deft } from './sundries.js';
import { ease } from './skills.js';

/*
 * Деталь авто під прицілом: навівся, натиснув U, і її знято (або поставлено, коли гніздо порожнє, а деталь у руках, сумці чи поруч).
 * Колеса й запаски окремо: їх знімають і ставлять руками через E (aimWheel, useWheel).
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
      if (isWheel(slot)) continue; const B = spotOf(v.type, slot); if (!B) continue;
      if (['hood', 'trunk', 'doorL', 'doorR'].includes(slot)) { if (v.att[slot]) { if (look?.part === slot || (look?.door === slot && !look.seat)) add(slot, LIDS[slot] && v.open?.[slot] ? REACH : box(o, d, B, 0.05) ?? 1.6, 0); } else add(slot, box(o, d, B, 0), 0.4); continue; }
      if (BAY.includes(slot) && !(slot === 'battery' && V.rear ? front : bay)) continue; if (isChair(slot) && !salon) continue;
      add(slot, box(o, d, B, 0.03), BAY.includes(slot) ? -0.6 + size(B) * 2 : isChair(slot) ? -0.3 : 0); // у моторному відсіку дрібніше важить більше за двигун, на якому воно висить
    }
  } return best;
}
/** Колеса міняють руками через E, без клавіші U: зняв з осі чи з кузова в руки, приніс, поставив на порожнє місце. */
export const isWheel = (slot) => /^(wheel|spare)\d?$/.test(slot);
const wheelInHands = (p) => (ITEMS[p.gear.carry?.item]?.att === 'wheel' ? p.gear.carry : null);
/** Чи затуляє запаску борт, ляда або кабіна, доки промінь дійде до неї. Відчинена ляда теж рахується: крізь її проріз E має зачиняти. */
function hidden(v, o, d, t) {
  const V = VEHICLES[v.type], W = V.wid / 2, L = V.len / 2, cab = V.cabin[1];
  for (let k = 0; k < t; k += 0.04) { const x = Math.abs(o[0] + d[0] * k), y = o[1] + d[1] * k, z = o[2] + d[2] * k; if (x > W || Math.abs(z) > L || y < 0.1 || y > V.h) continue; if (z < cab ? true : y < V.belt - 0.04 && (x > W - 0.16 || z > L - 0.12)) return true; } return false;
}
/** Запаску в багажнику беруть ззаду крізь підняту ляду, ту, що висить на борту, з цього ж боку. */
const covered = (v, o, d, t) => { const S = bedSpares(v.type); return S.boot ? inBoot(v, o, d) : S.flank ? o[0] > S.spare1[0] : hidden(v, o, d, t); };
/** Колесо чи запаска під прицілом: { v, slot, it }; порожнє місце (it: null) лише з колесом у руках. */
export function aimWheel(world, p, eye, dx, dy, dz) {
  if (p.vehicle !== null || p.ride || p.down > 0) return null; const mine = wheelInHands(p); let best = null, near = REACH;
  for (const v of world.vehicles) {
    if (Math.abs(v.x - p.x) > 7 || Math.abs(v.z - p.z) > 7) continue; const V = VEHICLES[v.type], [ox, oz] = toLocal(v, p.x, p.z), c = Math.cos(v.yaw), s = Math.sin(v.yaw), o = [ox, eye - v.y, oz], d = [dx * c - dz * s, dy, dx * s + dz * c];
    for (const slot of slotsOf(v.type)) {
      if (!isWheel(slot) || (!v.att[slot] && !mine)) continue; const B = spotOf(v.type, slot); if (!B) continue; let t = null;
      if (slot.startsWith('wheel')) { // на осі: дивитися збоку, у коло самого колеса
        const k = Math.sign(B[0] + B[1]), x = k * V.wid / 2, R = V.wheelR; if (ox * k < V.wid / 2 - 0.05 || d[0] * k >= -1e-6) continue; const q = Math.max(0, (x - ox) / d[0]); if (Math.hypot(o[1] + d[1] * q - R, oz + d[2] * q - (B[4] + B[5]) / 2) < R + 0.02) t = q;
      } else { if (V.rear && !v.open?.trunk && v.att.trunk) continue; if (!v.att[slot] && spareClash(v, slot)) continue; t = box(o, d, B, 0.02); if (t !== null && slot !== 'spare' && covered(v, o, d, t)) t = null; }
      if (t !== null && t < near) { near = t; best = { v, slot, it: v.att[slot] ?? null }; }
    }
  } return best;
}
/** Чому зараз не можна, або null. */
function wheelTrouble(p, v, slot) { const it = v.att[slot], mine = wheelInHands(p); return it && p.gear.carry ? (mine ? 'Спершу зніми це колесо: поклади те, що в руках (G)' : 'Руки зайняті: поклади ношу (G)') : mountTrouble(v, slot, ITEMS[it?.item ?? 'wheel'], !it); }
/** E по колесу: зняти в руки або поставити з рук. */
export function useWheel(world, p, f) {
  const v = f.ref, it = v.att[f.slot], own = it ?? wheelInHands(p); if (p.action || !own) return; if (barred(p, v)) return rattle(world, p, v); const bad = wheelTrouble(p, v, f.slot); if (bad) return world.say(p, bad);
  world.hold(p, null); const hub = f.slot.startsWith('wheel'); p.action = { type: 'wheel', car: v.uid, slot: f.slot, part: own.uid, putting: !it, t: 0, dur: (hub ? it ? HANDS.wheelOff : HANDS.wheelOn : HANDS.spare) * deft(p, 'auto') * ease(p, 'repair', 'wrench'), label: it ? hub ? 'Знімаю колесо' : 'Беру запаску' : hub ? 'Ставлю колесо' : 'Кладу запаску' }; world.emit({ type: 'use', player: p.id, kind: 'service' });
}
export function finishWheel(world, p, { car, slot, part, putting }) {
  const v = world.nearbyCars(p).find((c) => c.uid === car), it = putting ? wheelInHands(p) : v?.att[slot]; if (!v || it?.uid !== part || wheelTrouble(p, v, slot)) return;
  if (putting) { p.gear.carry = null; v.att[slot] = it; } else { v.att[slot] = null; p.gear.carry = it; } p.from = null; delete v.wear.off[slot]; v.settled = false; world.tidy(p); world.emit({ type: 'mount', x: v.x, y: v.y, z: v.z });
}
export function wheelWord(p, f) {
  const it = f.ref.att[f.slot], own = it ?? wheelInHands(p), hub = f.slot.startsWith('wheel'), flat = own?.flat ? ' (пробите)' : '', bad = wheelTrouble(p, f.ref, f.slot);
  return `${it ? hub ? `Зняти колесо${flat}` : `Взяти запаску${flat}` : hub ? `Поставити колесо${flat}` : `Покласти колесо в запас${flat}`}${bad ? `. ${bad}` : ''}`;
}
/** U: зняти деталь під прицілом або поставити на порожнє місце. */
export function usePart(world, p) {
  const f = aimPart(world, p); if (!f) return world.say(p, 'Глянь на деталь: двері, кришку, крісло чи те, що під капотом'); if (barred(p, f.v)) return rattle(world, p, f.v);
  if (!f.it) return world.mount(p, f.v.uid, f.slot); world.action(p.id, { type: 'take', uid: f.it.uid });
}
/** Підказка: { name, on: ставити чи знімати, bad: чому поки не можна }. */
export function partWord(world, p, f) {
  const it = f.it ?? world.partNear(p, f.slot), d = ITEMS[it?.item ?? partFor(f.slot)], bad = mountTrouble(f.v, f.slot, d, !f.it) ?? (d.mount && !world.toolsNear(p) ? 'потрібен набір інструментів' : null); return { name: partName(f.v.type, f.slot), on: !f.it, bad };
}
