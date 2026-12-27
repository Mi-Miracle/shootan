import { running } from './cabin.js';
import { barred } from './carlock.js';
import { holdsWater } from './camp.js';
import { FLUID } from './config.js';
import { ITEMS } from './items.js';
import { allItems } from './inventory.js';
import { powered } from './household.js';
import { PORTS, VEHICLES, carDistance, carTrouble, chargeOf, cooled, frontLid, toLocal, toWorld } from './vehicles.js';

/*
 * Вода, мастило й пальне в авто: v.water і v.oil, частка 0..1 (старе збереження їх не має: вважаємо майже повними), v.fuel у літрах.
 * v.heat: 0 холодний, 1 робочий, вище FLUID.hot перегрів, на FLUID.boil закипає й глухне (v.boiled).
 * Ллють прямо в горловину (PORTS у vehicles.js), на яку дивляться (battery це акумулятор: його знімають і ставлять): спершу кришка на авто (v.cap), далі кришка каністри (it.lid), тоді можна лити з того, що в руках.
 * Електромобіль (electric у VEHICLES) ні води, ні мастила не має: v.plug кабель у розетці, струм дає генератор поруч (powered), заправка заряджає одразу, акумулятор із рук віддає свій заряд.
 * Воду ллють будь-яку: із фляги, каністри для води, пляшки або антифриз. «Січовику» вода не потрібна: його студить повітря.
 */
export const levelOf = (v, what) => (what === 'fuel' ? v.fuel / VEHICLES[v.type].tank : v[what] ?? 0.8);
export const litres = (v, what) => (what === 'fuel' ? VEHICLES[v.type].tank : FLUID[what] * (0.55 + VEHICLES[v.type].mass / 2600));
const setLevel = (v, what, k) => { if (what === 'fuel') v.fuel = k * litres(v, what); else v[what] = k; };
/** Скільки літрів цього в речі. */
export function inside(it, what) { const d = ITEMS[it.item]; if (d.fluid === what) return it.left ?? d.litres; if (what !== 'water' || it.soup) return 0; return it.item === 'water' ? FLUID.bottle : (holdsWater(it) ? (it.water ?? 0) * FLUID.unit : 0); }
/** Каністри й банки з власною кришкою. */
export const lidded = (it) => !!it && (!!ITEMS[it.item].fluid || it.item === 'watercan');
const suits = (it, what) => !!it && (ITEMS[it.item].fluid === what || (what === 'water' && !it.soup && (it.item === 'water' || holdsWater(it))));

const NAME = { water: 'радіатора', oil: 'двигуна', fuel: 'бака' }, WHAT = { water: 'воду', oil: 'мастило', fuel: 'пальне' }, FULL = { water: 'Води повно', oil: 'Мастила повно', fuel: 'Бак повний' };
const NEED = { water: 'воду чи антифриз', oil: 'моторне мастило', fuel: 'каністру пального' }, LEVEL = { water: 'Охолодження', oil: 'Мастило', fuel: 'Бак' };
/** Чи можна дістатися горловини: деталь на місці, а капот відчинено або знято. */
export function reachable(v, what) {
  if (!PORTS[v.type][what] || (what === 'water' && v.att.rad === null) || (what === 'oil' && v.att.engine === null)) return false;
  const lid = what === 'battery' ? frontLid(v.type) : 'hood'; return what === 'fuel' || !VEHICLES[v.type].hood || !v.att[lid] || !!v.open?.[lid] || v.wear?.off?.[lid] === 2;
}
export const portAt = (v, what) => { const [x, y, z] = PORTS[v.type][what], [wx, wz] = toWorld(v, x, z); return [wx, v.y + y - z * (v.pitch ?? 0) + x * (v.roll ?? 0), wz]; };
/** Горловина, на яку дивиться гравець: { kind: 'port', ref: авто, what } або null. */
export function aimPort(world, p, eye, dx, dy, dz) {
  let best = null, score = 1; for (const v of world.vehicles) {
    if (Math.abs(v.x - p.x) > 5 || Math.abs(v.z - p.z) > 5 || Math.abs(v.y - p.y) > 2 || v.driver !== null || Math.abs(v.speed) > 0.5 || barred(p, v) || carDistance(v, p.x, p.z) > 1.85 || world.foreign(p, v)) continue; const [lx, lz] = toLocal(v, p.x, p.z);
    for (const what of ['water', 'oil', 'fuel', 'battery']) {
      if (!reachable(v, what)) continue; const q = PORTS[v.type][what]; if (what === 'fuel' && lx < q[0] - 0.1) continue; if (what !== 'fuel' && !VEHICLES[v.type].hood && lz > q[2] + 0.1) continue; // лючок видно лише зі свого боку
      const [x, y, z] = portAt(v, what), X = x - p.x, Y = y - eye, Z = z - p.z, t = X * dx + Y * dy + Z * dz, off = Math.hypot(X - dx * t, Y - dy * t, Z - dz * t) / FLUID.aim; if (t > 0 && t < FLUID.reach && off < score) { score = off; best = { kind: 'port', ref: v, what }; }
    }
  } return best;
}
/** Що зробить E на горловині: { do: 'cap' | 'lid' | 'pour', text, sub }. Клієнт бере звідси підказку. */
export const electric = (v) => !!VEHICLES[v.type].electric;
/** Чи дістане кабель до струму. */
export const socket = (world, v) => powered(world, v.x, v.y, v.z);
export function portPlan(p, v, what, world) {
  if (electric(v) && what === 'fuel') {
    const sub = `Заряд ${amount(v, what)}`, c = p.gear.carry; if (v.plug) return { do: 'unplug', text: 'Вийняти зарядний кабель', sub }; if (v.fuel > VEHICLES[v.type].tank * 0.995) return { do: 'none', text: 'Зарядний порт', sub: 'Батарея повна' };
    if (c?.item === 'battery' && (c.charge ?? 1) > 0.05) return { do: 'pass', text: 'Віддати заряд акумулятора', sub }; return socket(world, v) ? { do: 'plug', text: 'Увімкнути в розетку', sub } : { do: 'none', text: 'Зарядний порт', sub: `${sub}. Потрібен генератор поруч, заправка або акумулятор у руках` };
  }
  if (p.action?.type === 'fluid') return { do: 'stop', text: 'Досить лити' }; if (what === 'battery') return p.action ? { do: 'none', text: 'Акумулятор' } : v.att.battery ? { do: 'take', text: 'Зняти акумулятор', sub: `Заряд ${Math.round(chargeOf(v) * 100)}%` } : [...allItems(p)].some((i) => i.item === 'battery') ? { do: 'fit', text: 'Поставити акумулятор' } : { do: 'none', text: 'Порожнє місце під акумулятор', sub: 'потрібен акумулятор: у руках або в сумці' };
  const c = p.gear.carry, close = { do: 'cap', text: `Закрутити кришку ${NAME[what]}` }; if (!v.cap?.[what]) return { do: 'cap', text: `Відкрутити кришку ${NAME[what]}`, sub: `${LEVEL[what]}: ${amount(v, what)}` };
  if (!suits(c, what)) return { ...close, sub: `щоб долити, візьми в руки ${NEED[what]}` }; if (levelOf(v, what) > 0.985) return { ...close, sub: FULL[what].toLowerCase() };
  const name = ITEMS[c.item].name; if (inside(c, what) <= 0) return { ...close, sub: `${name}: порожньо` }; if (lidded(c) && !c.lid) return { do: 'lid', text: `Відкрутити кришку: ${name}`, hold: true };
  return { do: 'pour', text: `Лити ${WHAT[what]}: ${name}`, hold: true };
}
const amount = (v, what) => (what === 'fuel' && !electric(v) ? `${Math.round(v.fuel)} з ${VEHICLES[v.type].tank} л` : `${Math.round(levelOf(v, what) * 100)}%`);

/** Крутить кришку каністри, яку тримають у руках. */
export function startLid(world, p, it) { if (p.action || p.vehicle !== null || p.gear.carry !== it || !lidded(it)) return; world.hold(p, null); p.action = { type: 'lid', uid: it.uid, t: 0, dur: FLUID.lid, label: `${it.lid ? 'Закручую' : 'Відкручую'} кришку: ${ITEMS[it.item].name}` }; world.emit({ type: 'screw', player: p.id }); }
export function finishLid(world, p, a) { const it = p.gear.carry; if (it?.uid !== a.uid) return; if (it.lid) { delete it.lid; p.uncapped = null; } else { it.lid = true; p.uncapped = it.uid; } world.emit({ type: 'click', player: p.id }); }
/** Прибрана з рук каністра закривається сама: хлюпати в сумці вона не має. */
export function shutLid(world, p) { if (!p.uncapped || p.gear.carry?.uid === p.uncapped) return; const f = world.locate(p, p.uncapped); if (f) delete f.it.lid; p.uncapped = null; }
export function startCap(world, p, v, what) { if (p.action || p.vehicle !== null || !reachable(v, what)) return; const open = !!v.cap?.[what]; p.action = { type: 'cap', car: v.uid, what, t: 0, dur: FLUID.cap, label: `${open ? 'Закручую' : 'Відкручую'} кришку ${NAME[what]}` }; world.emit({ type: 'screw', player: p.id }); }
const carFor = (world, p, a) => world.nearbyCars(p).find((v) => v.uid === a.car && v.driver === null && reachable(v, a.what));
export function finishCap(world, p, a) { const v = carFor(world, p, a); if (!v) return; const C = { ...v.cap }; if (C[a.what]) delete C[a.what]; else C[a.what] = true; v.cap = C; world.emit({ type: 'click', player: p.id }); }
/** E, ЛКМ із каністрою або затримане E (only: 'cap') на горловині. */
export function usePort(world, p, v, what, only = null) {
  if (p.action?.type === 'fluid') p.action = null; else if (!p.action) work(world, p, v, what, only);
}
function work(world, p, v, what, only) {
  const plan = only === 'cap' && !(what === 'fuel' && electric(v)) ? { do: 'cap' } : portPlan(p, v, what, world), flap = (on) => { v.cap = { ...v.cap }; if (on) v.cap.fuel = true; else delete v.cap.fuel; world.emit({ type: 'click', player: p.id }); };
  if (plan.do === 'plug') { v.plug = true; flap(true); return world.say(p, 'Заряджається'); } if (plan.do === 'unplug') { v.plug = false; flap(false); return world.say(p, plan.sub); }
  if (plan.do === 'pass') { const c = p.gear.carry, V = VEHICLES[v.type]; v.fuel = Math.min(V.tank, v.fuel + V.tank * FLUID.pass * (c.charge ?? 1)); c.charge = 0; world.emit({ type: 'use', player: p.id, kind: 'service' }); return world.say(p, `Заряд ${amount(v, what)}, акумулятор сів`); }
  if (plan.do === 'none') return world.say(p, plan.sub ?? plan.text); if (plan.do === 'take' || plan.do === 'fit') { world.hold(p, null); p.action = { type: 'cells', car: v.uid, what, on: plan.do === 'fit', t: 0, dur: FLUID.clamp, label: plan.do === 'fit' ? 'Ставлю акумулятор' : 'Знімаю клеми й акумулятор' }; return world.emit({ type: 'screw', player: p.id }); } if (plan.do === 'cap') return startCap(world, p, v, what); if (plan.do === 'lid') return startLid(world, p, p.gear.carry);
  const it = p.gear.carry, n = Math.min(inside(it, what) * (it.item === 'water' ? it.count : 1), (1 - levelOf(v, what)) * litres(v, what)); world.hold(p, null); p.action = { type: 'fluid', car: v.uid, what, uid: it.uid, item: it.item, t: 0, dur: Math.max(1, n / FLUID.rate[what]) + FLUID.tilt, label: `Лию ${WHAT[what]}: ${ITEMS[it.item].name}` };
}
/** Акумулятор під капотом: зняти в руки або поставити той, що з собою (спершу з рук). */
export function finishCells(world, p, a) {
  const v = carFor(world, p, a); if (!v) return; const own = v.att.battery; if (a.on) { const it = own ? null : p.gear.carry?.item === 'battery' ? p.gear.carry : [...allItems(p)].find((i) => i.item === 'battery'); if (!it) return; world.detach(p, world.locate(p, it.uid)); v.att.battery = it; world.say(p, carTrouble(v) ?? `Акумулятор на місці, заряд ${Math.round(chargeOf(v) * 100)}%`); }
  else { if (!own) return; v.att.battery = null; v.idle = 0; if (p.gear.carry) world.giveOrDrop(p, own); else p.gear.carry = own; }
  world.tidy(p); world.emit({ type: 'mount', x: v.x, y: v.y, z: v.z });
}
/** Ллється цівкою: скільки встиг, стільки й налив. */
export function stepPour(world, p, dt) {
  const a = p.action, it = p.gear.carry, v = carFor(world, p, a), stop = () => { p.action = null; if (v) world.say(p, `${LEVEL[a.what]}: ${amount(v, a.what)}`); world.tidy(p); }; if (!v || it?.uid !== a.uid || !v.cap?.[a.what] || (lidded(it) && !it.lid)) return stop();
  a.t += dt; if (a.t < FLUID.tilt * 0.6) return; if ((a.gulp = (a.gulp ?? 0) - dt) < 0) { a.gulp = 0.55; const [x, y, z] = portAt(v, a.what); world.emit({ type: 'glug', x, y, z, what: a.what }); }
  const cap = litres(v, a.what), room = (1 - levelOf(v, a.what)) * cap, d = ITEMS[it.item]; let n = Math.min(dt * FLUID.rate[a.what], room);
  if (d.fluid) { const have = inside(it, a.what); n = Math.min(n, have); it.left = have - n < 0.02 ? 0 : have - n; }
  else if ((a.cup ?? 0) < n - 1e-9) { // пляшка чи фляга віддає порціями
    if (!(inside(it, a.what) > 0)) return stop(); a.cup = (a.cup ?? 0) + (it.item === 'water' ? FLUID.bottle : FLUID.unit);
    if (it.item !== 'water') { if (!--it.water) delete it.dirty; } else if (it.count > 1) { it.count--; world.giveOrDrop(p, world.make('bottle')); } else { it.item = 'bottle'; delete it.dirty; a.last = true; }
  }
  if (!d.fluid) a.cup -= n; setLevel(v, a.what, Math.min(1, levelOf(v, a.what) + n / cap)); if (a.what === 'water' && v.heat > 1) v.heat = Math.max(0.9, v.heat - n / cap * 1.2); if (v.boiled && v.heat < FLUID.cool) v.boiled = false;
  if (levelOf(v, a.what) > 0.9995) { setLevel(v, a.what, 1); return stop(); } if (d.fluid ? it.left > 0 : a.cup > 1e-6 || inside(it, a.what) > 0) return; stop();
  if (d.fluid && !d.refill) { world.detach(p, { it, where: { kind: 'gear', slot: 'carry' } }); world.tidy(p); }
}
/** Колонка: спершу каністра з відкритою кришкою в руках, далі авто з відкрученою кришкою бака. */
export function usePump(world, p, near) {
  const c = p.gear.carry, say = (t) => world.say(p, t), done = () => world.emit({ type: 'use', player: p.id, kind: 'service' });
  if (ITEMS[c?.item]?.fluid === 'fuel' && inside(c, 'fuel') < ITEMS[c.item].litres - 0.1) { if (!c.lid) return startLid(world, p, c); c.left = ITEMS[c.item].litres; say(`${ITEMS[c.item].name}: повна`); return done(); }
  const v = near[0]; if (!v) return say('Під\'їдь автомобілем до колонки'); if (electric(v)) { v.fuel = VEHICLES[v.type].tank; say('Швидка зарядка: батарея повна'); return done(); } const open = near.find((q) => q.cap?.fuel); if (!open) return say('Спершу відкрути кришку бака: вона на борту авто'); open.fuel = VEHICLES[open.type].tank; say(`Повний бак: ${open.fuel} л`); done();
}

/** Чверть секунди роботи двигуна: витрата, нагрів, перегрів. Лише на сервері. */
export function stepFluids(world, v, step) {
  if (electric(v)) {
    const tank = VEHICLES[v.type].tank; v.heat = 0; v.boiled = false; if (!v.plug) return; const stop = v.driver !== null && Math.abs(v.speed) > 0.5; if (!stop && socket(world, v)) v.fuel = Math.min(tank, v.fuel + tank * step / FLUID.plug);
    if (stop || v.fuel >= tank) { v.plug = false; if (v.cap) { v.cap = { ...v.cap }; delete v.cap.fuel; } } return;
  }
  const run = running(v), wet = cooled(v.type), who = world.players.get(v.driver), F = FLUID, water = wet ? levelOf(v, 'water') : 1, oil = levelOf(v, 'oil'), C = v.cap ?? {}, tell = (k, on, text) => { const m = (v.told ??= {}); if (on && !m[k] && who) world.say(who, text); m[k] = on; };
  if (!run) { if (v.heat > 0) v.heat = Math.max(0, v.heat - step / (v.heat > 1 ? F.calm : 240)); if (v.boiled && v.heat < F.cool) v.boiled = false; return; }
  const load = 0.35 + Math.abs(v.throttle ?? 0) * 0.65, hurt = v.hp < 40 ? F.leak : 1; if (v.driver !== null || v.idle > 0) { v.oil = Math.max(0, oil - step * load * hurt * (C.oil ? F.spill : 1) / F.oilLife); if (wet) v.water = Math.max(0, water - step * load * hurt * (C.water ? F.spill : 1) * (v.heat > F.hot ? 5 : 1) / F.waterLife); if (C.fuel && Math.abs(v.speed) > 3) v.fuel = Math.max(0, v.fuel - step * F.splash); }
  tell('cap', Object.keys(C).length > 0, `Не закручено кришку ${Object.keys(C).map((k) => NAME[k]).join(' і ')}: вихлюпується`);
  const goal = 1 + Math.max(0, F.low - water) / F.low * 1.1 + Math.max(0, 0.12 - oil) / 0.12 * 0.45 + (v.hp < 25 ? 0.22 : 0), h = v.heat ?? 0; v.heat = h < goal ? Math.min(goal, h + step * (h < 1 ? 1 / 70 : load / F.rise)) : Math.max(goal, h - step / F.calm);
  if (oil < F.dry) v.hp = Math.max(0, v.hp - step * load * F.wear * (1 - oil / F.dry)); tell('oil', oil < F.dry * 1.5, 'Замало мастила: двигун зношується'); tell('hot', v.heat > F.hot, water < F.low ? 'Двигун перегрівається: долий води' : 'Двигун перегрівається');
  if (v.heat < F.boil) return; v.boiled = true; v.idle = 0; v.hp = Math.max(0, v.hp - F.harm); v.throttle = 0; world.emit({ type: 'boil', x: v.x, y: v.y + 0.8, z: v.z, uid: v.uid }); world.noise(v.x, v.z, 30); if (who) world.say(who, 'Двигун закипів і заглух. Дай охолонути й долий води');
}
