import { CAMP, GADGET } from './config.js';
import { holdsWater } from './camp.js';
import { ITEMS } from './items.js';
import { allItems } from './inventory.js';
import { stepTrap } from './fishing.js';
import { lieDown, stepSnare } from './pastimes.js';
import { lidded, startLid } from './fluids.js';
import { METERS, fieldWord, reading } from './radiation.js';
import { radWord } from './rift.js';
import { freqOf, mhz, tune, turnRadio } from './radio.js';

/*
 * Речі, з якими можна щось робити: перемикачі, ручки, крани.
 * controls(it) каже, що показати, tweak() виконує (дія gadget: { uid, do, n }).
 */
const clockOf = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.ceil(s % 60)).padStart(2, '0')}` : `${Math.ceil(s)} с`);
export const MODES = { auto: 'Черги', burst: 'По три', single: 'Одиночні' };
/** Режими вогню: автомати вміють одиночними, MP5 ще й по три. */
export const modesOf = (item) => { const d = ITEMS[item]; return d.auto ? d.modes ?? ['auto', 'single'] : null; };
export const modeOf = (it) => { const m = modesOf(it.item); return m ? m[(it.mode ?? 0) % m.length] : null; };

/** Кнопки речі: [{ do, n, name, on }]. */
export function controls(it) {
  const d = ITEMS[it.item], l = []; if (!d) return l; if (lidded(it)) l.push({ do: 'cap', name: it.lid ? 'Закрутити кришку' : 'Відкрутити кришку' });
  if (it.item === 'radio') { tune(it); l.push({ do: 'power', name: it.on ? 'Вимкнути' : 'Увімкнути', on: it.on }); if (it.on) l.push({ do: 'ch', n: -1, name: '‹ Канал' }, { do: 'ch', n: 1, name: 'Канал ›' }, { do: 'freq', n: -1, name: '− 0,1' }, { do: 'freq', n: 1, name: '+ 0,1' }, { do: 'scan', n: 1, name: 'Пошук' }, { do: 'vol', name: `Гучність ${it.vol}` }); }
  if (it.item === 'alarm') { for (const s of GADGET.alarm) l.push({ do: 'set', n: s, name: s < 60 ? `${s} с` : `${s / 60} хв`, on: it.set === s && it.wait > 0 }); if (it.wait > 0 || it.ring > 0) l.push({ do: 'off', name: 'Вимкнути' }); }
  if (METERS[it.item]) l.push({ do: 'power', name: it.on ? 'Вимкнути' : 'Увімкнути', on: it.on }); if (it.item === 'bedroll') l.push({ do: 'sleep', name: 'Розстелити й лягти спати' });
  if (it.item === 'harmonica') l.push({ do: 'play', name: 'Заграти' });
  if (it.item === 'lamp') { l.push({ do: 'light', name: it.lit ? 'Погасити' : 'Запалити', on: it.lit }); if ((it.left ?? GADGET.lamp) < GADGET.lamp * 0.8) l.push({ do: 'refuel', name: 'Долити жиру' }); }
  if (it.item === 'torch') l.push({ do: 'light', name: it.lit ? 'Погасити' : 'Запалити', on: it.lit }); if (it.item === 'flare' && !it.lit) l.push({ do: 'light', name: 'Запалити' });
  if (holdsWater(it) && (it.water > 0 || it.soup)) l.push({ do: 'empty', name: 'Вилити' }); if (it.item === 'water') l.push({ do: 'empty', name: 'Вилити' });
  for (const [i, m] of (modesOf(it.item) ?? []).entries()) l.push({ do: 'mode', n: i, name: MODES[m], on: (it.mode ?? 0) === i });
  return l;
}
/** Стан речі одним рядком. */
export function gadgetState(it) {
  if (it.item === 'radio') { tune(it); return it.on ? `канал ${it.ch + 1}, ${mhz(freqOf(it))} МГц` : 'вимкнена'; }
  if (METERS[it.item]) return it.on ? METERS[it.item].map ? 'увімкнено, екран показує плями' : 'увімкнено, клацає' : 'вимкнено';
  if (it.item === 'alarm') return it.ring > 0 ? 'дзвонить' : it.wait > 0 ? `задзвонить за ${clockOf(it.wait)}` : 'не заведено';
  if (it.item === 'lamp') return `${it.lit ? 'горить' : 'не горить'}, жиру ${Math.round((it.left ?? GADGET.lamp) / GADGET.lamp * 100)}%`;
  if (ITEMS[it.item].sparks) return `спалахів: ${it.left ?? ITEMS[it.item].sparks}`;
  return '';
}
export function tweak(world, p, it, what, n) {
  const say = (t) => world.say(p, t), click = () => world.emit({ type: 'click', player: p.id });
  if (what === 'cap') { if (p.gear.carry !== it) world.put(p, it.uid, { kind: 'gear', slot: 'carry' }); return startLid(world, p, it); }
  if (it.item === 'radio') return turnRadio(world, p, it, what, n);
  if (it.item === 'alarm') { if (what === 'set' && GADGET.alarm.includes(n)) { it.set = it.wait = n; it.ring = 0; say(`Будильник задзвонить за ${clockOf(n)}`); world.emit({ type: 'wind', player: p.id }); } else if (what === 'off') { it.wait = it.ring = 0; click(); } return; }
  if (it.item === 'harmonica' && what === 'play') { if (p.action || p.vehicle !== null) return; p.action = { type: 'play', uid: it.uid, t: 0, dur: GADGET.tune, label: 'Граю на гармошці' }; world.emit({ type: 'tune', player: p.id, x: p.x, y: p.y + 1.5, z: p.z, n: world.rng.int(0, 2) }); return world.noise(p.x, p.z, 24, p); }
  if (METERS[it.item] && what === 'power') { const M = METERS[it.item], name = ITEMS[it.item].name; it.on = !it.on; click(); return say(!it.on ? `${name}: вимкнено` : M.lvl === 1 ? `${name}: ${reading(p, it)[0][0]}` : `${name}: тут ${fieldWord(p.field)}, у тілі ${radWord(p.rad ?? 0)}${M.dust ? `, на одязі ${p.dust < 3 ? 'чисто' : `пилу ${Math.round(p.dust)}%`}` : ''}`); }
  if (it.item === 'bedroll' && what === 'sleep') return lieDown(world, p, it.uid);
  if (it.item === 'lighter' && what === 'flick') return click();
  if (what === 'light' && ITEMS[it.item].kind === 'light') return world.lightTorch(p, it);
  if (what === 'refuel' && it.item === 'lamp') { if (!world.roundsFor(p, 'fat')) return say('Потрібен жир'); world.spend(p, 'fat', 1); it.left = Math.min(GADGET.lamp, (it.left ?? GADGET.lamp) + GADGET.lamp / 3); world.tidy(p); return world.emit({ type: 'use', player: p.id, kind: 'drink' }); }
  if (what === 'empty') { if (it.item === 'water') it.item = 'bottle'; else if (holdsWater(it)) { it.water = 0; delete it.soup; it.boil = 0; } else return; it.dirty = false; return world.emit({ type: 'use', player: p.id, kind: 'drink' }); }
  if (what === 'mode') { const m = modesOf(it.item); if (!m) return; it.mode = Number.isInteger(n) && m[n] ? n : ((it.mode ?? 0) + 1) % m.length; click(); say(`${ITEMS[it.item].name}: ${MODES[m[it.mode]].toLowerCase()}`); }
}

/** Будильники й фальшфеєри живуть і в сумці, і на землі. */
export function stepGadgets(world, dt) {
  if ((world.gadgetIn = (world.gadgetIn ?? 0) - dt) > 0) return; const step = 0.25; world.gadgetIn += step; world.glow = [];
  const live = (it, x, y, z, who, gone) => {
    if (it.item === 'alarm') {
      if (it.wait > 0 && (it.wait -= step) <= 0) { it.wait = 0; it.ring = GADGET.ring; }
      if (it.ring > 0) { if (Math.floor(it.ring) !== Math.floor(it.ring - step)) { world.emit({ type: 'ring', x, y, z }); world.noise(x, z, GADGET.loud, who); } it.ring = Math.max(0, it.ring - step); }
    } else if (it.lit && gone) { it.left = (it.left ?? burnOf(it)) - step; if (it.item === 'flare' && Math.floor(it.left) % 3 === 0) world.noise(x, z, GADGET.flareSeen); if (it.left <= 0) gone(); }
  };
  for (const p of world.players.values()) if (p.alive) for (const it of allItems(p)) live(it, p.x, p.y + 1, p.z, p, null);
  for (const l of world.loot.values()) if (l.it.item === 'snare') stepSnare(world, l, step); else if (l.it.item === 'fishtrap') stepTrap(world, l, step); else if (l.it.item === 'alarm' || l.it.lit) { if (l.it.lit) world.glow.push(l); live(l.it, l.x, l.y, l.z, null, () => { if (l.it.item === 'lamp') { l.it.lit = false; l.it.left = 0; } else world.loot.delete(l.id); }); }
}
export const burnOf = (it) => ({ torch: CAMP.torch, flare: GADGET.flare, lamp: GADGET.lamp }[it.item] ?? 60);

