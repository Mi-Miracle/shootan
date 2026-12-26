import { ALARM } from './config.js';
import { hush, stepCabin } from './cabin.js';
import { allItems, takeItem } from './inventory.js';
import { VEHICLES, carDistance, carTrouble, toLocal } from './vehicles.js';

/*
 * Замок із сигналізацією (річ caralarm), ключ-брелок (keyfob, it.car: номер авто), кришки, вікна й запуск двигуна здалеку.
 * v.alarm: { on, owner }: on замкнено. Чужому замкнене авто не відчинити: enterCar і nearbyCars питають barred(). Свої: господар і той, хто має брелок.
 * v.siren: скільки ще кричить, v.flash: блимає поворотами, v.idle: скільки ще крутиться двигун без водія, v.open: { hood, trunk, win } що відчинено.
 * Дія car: { do, uid }: uid авто з брелка; без uid те, у якому сидиш чи біля якого стоїш. Дорогі авто з remote у VEHICLES заводяться з брелка.
 */
export const fobFor = (p, v) => { for (const it of allItems(p)) if (it.item === 'keyfob' && it.car === v.uid) return it; return null; };
export const ownCar = (p, v) => !!p && (v.alarm?.owner === p.id || !!fobFor(p, v));
const driverDoor = (v) => (VEHICLES[v.type].seat[0] < 0 ? 'doorL' : 'doorR');
/** Чи тримає замок: потрібен акумулятор і двері на місці. */
export const locked = (v) => !!v.alarm?.on && v.att.battery !== null && v.att[driverDoor(v)] !== null;
export const barred = (p, v) => locked(v) && p.vehicle !== v.uid && !ownCar(p, v);
/** Авто, якими гравець може керувати здалеку: { v, d, ok }. ok: брелок дістає. */
export function fobCars(world, p) {
  const l = []; for (const v of world.vehicles) { if (!v.alarm) continue; const d = carDistance(v, p.x, p.z), fob = fobFor(p, v); if (fob || (v.alarm.owner === p.id && d < ALARM.near)) l.push({ v, d, ok: d < (fob ? ALARM.range : ALARM.near) }); } return l.sort((a, b) => a.d - b.d);
}
/** Яка кришка перед гравцем, що стоїть біля авто: hood, trunk або null, якщо він збоку. */
export function lidAt(v, x, z) {
  const d = VEHICLES[v.type], [lx, lz] = toLocal(v, x, z); if (Math.abs(lz) < d.len / 2 - 0.15 || Math.abs(lx) > d.wid / 2 + 0.25) return null; const front = lz < 0, s = front === !d.rear ? 'hood' : 'trunk'; return v.att[s] && (s !== 'hood' || d.hood) ? s : null;
}
/** Частка неба крізь салон: зачинене авто береже краще. */
export const cabinSky = (v) => ALARM.sky[v.open?.win || v.att.doorL === null || v.att.doorR === null || Object.values(v.wear.glass).some(Boolean) ? 1 : 0];
export const airy = (v) => !!v.open?.win;

const at = (v, more) => ({ x: v.x, y: v.y + 0.9, z: v.z, ...more });
/** Сирена: чує вся околиця, а господар дізнається, де б він не був. */
export function trip(world, v, p = null) {
  if (!v.alarm || v.att.battery === null) return; const fresh = !(v.siren > 0); v.siren = ALARM.siren; if (!fresh) return; world.emit({ type: 'siren', ...at(v) }); world.noise(v.x, v.z, ALARM.noise, p);
  for (const o of world.players.values()) if (o !== p && ownCar(o, v)) { world.say(o, `Сигналізація: ${VEHICLES[v.type].name}, ${Math.round(Math.hypot(o.x - v.x, o.z - v.z))} м`); world.emit({ type: 'geiger', player: o.id }); }
}
/** Удар або влучання в замкнене авто. */
export const jolt = (world, v, by) => { if (locked(v) && !(by?.gear && ownCar(by, v))) trip(world, v, by?.gear ? by : null); };

/** Кришка: відчинити чи зачинити. */
function lid(world, v, s) { const O = (v.open ??= {}); if (!v.att[s]) return false; if (O[s]) delete O[s]; else O[s] = true; world.emit({ type: 'lid', ...at(v), part: s, open: !!O[s], big: true }); world.noise(v.x, v.z, 9); return true; }
export function useLid(world, p, v, s) { if (barred(p, v)) { world.say(p, 'Замкнено'); return trip(world, v, p); } if (lid(world, v, s) && s === 'trunk' && v.open.trunk) world.emit({ type: 'boot', player: p.id, uid: v.uid }); }

/** Набір із замком поставлено на авто: перший раз додає брелок, далі ще один. */
export function fitAlarm(world, p, v) {
  if (v.alarm) { world.say(p, 'Тут уже стоїть сигналізація'); return false; } if (!v.att.battery) { world.say(p, 'Сигналізації потрібен акумулятор'); return false; } if (v.att[driverDoor(v)] === null) { world.say(p, 'Спершу постав двері водія'); return false; }
  v.alarm = { on: false, owner: p.id }; giveFob(world, p, v); v.flash = 1; world.emit({ type: 'chirp', ...at(v), n: 2 }); world.say(p, `${VEHICLES[v.type].name}: замок стоїть, брелок твій. Візьми його в руки й тисни ЛКМ`); return true;
}
export function giveFob(world, p, v) { const it = world.make('keyfob'); it.car = v.uid; it.tag = VEHICLES[v.type].name; world.giveOrDrop(p, it); return it; }

/** Чому двигун не заведеться здалеку, або null. */
export const remoteTrouble = (v) => (!VEHICLES[v.type].remote ? 'Це авто заводять лише ключем із місця водія' : v.driver !== null ? 'За кермом хтось сидить' : carTrouble(v));

export function carAct(world, p, a) {
  const mine = world.carOf(p), say = (t) => world.say(p, t); let v = null, far = false;
  if (a.uid === undefined || a.uid === null) v = mine ?? (['lock'].includes(a.do) ? fobCars(world, p).find((q) => q.ok)?.v : world.nearbyCars(p)[0]) ?? null; else v = world.vehicles.find((q) => q.uid === a.uid) ?? null;
  if (!v) { if (a.do === 'lock') say(fobCars(world, p).length ? 'Брелок не дістає до авто' : 'Немає авто з твоїм замком поруч'); return; }
  const name = VEHICLES[v.type].name, d = carDistance(v, p.x, p.z), fob = fobFor(p, v), sits = v === mine, hand = sits || (d < 1.9 && Math.abs(p.y - v.y) < 2 && !barred(p, v)); // рукою: вікна й кришки свого чи незамкненого
  if (!hand) { if (!v.alarm || !ownCar(p, v)) return; far = true; if (d > (fob ? ALARM.range : ALARM.near)) return say(fob ? `${name}: ${Math.round(d)} м, брелок не дістає` : 'Потрібен ключ-брелок'); if (v.att.battery === null) return say(`${name}: не відповідає, немає акумулятора`); }
  const chirp = (n) => { v.flash = n * 0.5; world.emit({ type: 'chirp', ...at(v), n }); }, own = v.alarm && (ownCar(p, v) || sits), idle = far && fob; if (idle) world.emit({ type: 'click', player: p.id });
  switch (a.do) {
    case 'lock': {
      if (!own) return say('На цьому авто немає твого замка'); if (v.siren > 0) { v.siren = 0; chirp(1); return say(`${name}: сирену вимкнено`); }
      if (!v.alarm.on && !sits && v.driver !== null) return say('За кермом хтось сидить'); if (!v.alarm.on && v.att[driverDoor(v)] === null) return say('Без дверей водія не замкнути');
      v.alarm.on = !v.alarm.on; if (v.alarm.on && v.open) v.open = {}; if (v.alarm.on && !sits) hush(v); chirp(v.alarm.on ? 1 : 2); say(`${name}: ${v.alarm.on ? 'замкнено, вікна й кришки зачинено' : 'відімкнено'}`); return;
    }
    case 'win': { if (v.att.doorL === null && v.att.doorR === null) return say('Немає дверей із вікнами'); if (v.att.battery === null) return say('Склопідіймачам потрібен акумулятор'); const O = (v.open ??= {}); if (O.win) delete O.win; else O.win = true; world.emit({ type: 'window', ...at(v), open: !!O.win }); if (far) chirp(1); return; }
    case 'hood': case 'trunk': if (a.do === 'hood' && !VEHICLES[v.type].hood) return say('Двигун у цього авто під сидінням'); if (Math.abs(v.speed) > 1) return say('Спершу зупинись'); if (!lid(world, v, a.do)) say(a.do === 'hood' ? 'Капота немає' : 'Кришки немає'); else if (far) v.flash = 0.5; return;
    case 'find': if (!own) return; v.flash = 3; world.emit({ type: 'chirp', ...at(v), n: 3, loud: true }); world.noise(v.x, v.z, ALARM.find, p); return say(`${name}: ${Math.round(d)} м`);
    case 'panic': if (!own) return; if (v.siren > 0) { v.siren = 0; chirp(1); } else trip(world, v, p); return;
    case 'engine': {
      if (!own) return; if (v.idle > 0) { v.idle = 0; world.emit({ type: 'stall', ...at(v) }); return say(`${name}: двигун заглушено`); }
      const bad = remoteTrouble(v); if (bad) return say(`${name}: ${bad.replace(/^./, (c) => c.toLowerCase())}`); v.idle = ALARM.idle; v.flash = 1; world.emit({ type: 'start', ...at(v), kind: v.type }); world.noise(v.x, v.z, 30, p); return say(`${name}: двигун працює, салон гріється`);
    }
    case 'spare': if (!own || d > 1.9 && !sits) return say('Підійди до авто'); if (world.roundsFor(p, 'circuit') < 1 || world.roundsFor(p, 'cells') < 1) return say('На ще один брелок потрібні електронна плата й батарейка'); world.spend(p, 'circuit', 1); world.spend(p, 'cells', 1); world.tidy(p); giveFob(world, p, v); return say('Ще один брелок готовий: можна віддати другові');
    case 'strip': if (v.alarm?.owner !== p.id || !hand) return; delete v.alarm; v.siren = v.idle = 0; if (fob) takeItem(p, 'keyfob', 1, (it) => it.car === v.uid); world.giveOrDrop(p, world.make('caralarm')); world.tidy(p); return say('Сигналізацію знято');
  }
}

/** Сирени, блимання, прогрів двигуна, кришки, що зачиняються на ходу. */
export function stepCars(world, dt) {
  if ((world.alarmIn = (world.alarmIn ?? 0) - dt) > 0) return; const step = 0.25; world.alarmIn += step;
  for (const v of world.vehicles) {
    stepCabin(world, v, step); if (v.flash > 0) v.flash = Math.max(0, v.flash - step);
    if (v.siren > 0) { const was = v.siren; v.siren = v.att.battery === null ? 0 : Math.max(0, was - step); if (Math.floor(was / 3) !== Math.floor(v.siren / 3)) world.noise(v.x, v.z, ALARM.noise); }
    if (v.idle > 0) { const was = v.idle; v.idle = Math.max(0, was - step); v.fuel = Math.max(0, v.fuel - ALARM.burn * step); if (v.driver !== null) v.idle = 0; else if (!v.idle || carTrouble(v)) { v.idle = 0; world.emit({ type: 'stall', ...at(v) }); } else if (Math.floor(was) !== Math.floor(v.idle)) world.noise(v.x, v.z, 14); v.heat = Math.min(1, (v.heat ?? 0) + step / 60); }
    else if (v.heat > 0) v.heat = v.driver !== null ? Math.min(1, v.heat + step / 90) : Math.max(0, v.heat - step / 240);
    if (v.open && Math.abs(v.speed) > ALARM.shut) for (const s of ['hood', 'trunk']) if (v.open[s]) lid(world, v, s);
  }
}
