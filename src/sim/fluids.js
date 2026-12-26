import { running } from './cabin.js';
import { holdsWater } from './camp.js';
import { FLUID } from './config.js';
import { allItems } from './inventory.js';
import { ITEMS } from './items.js';
import { VEHICLES, cooled } from './vehicles.js';

/*
 * Вода й мастило в авто: v.water і v.oil, частка 0..1 (старе збереження їх не має: вважаємо майже повними). v.heat: 0 холодний, 1 робочий, вище FLUID.hot перегрів, на FLUID.boil закипає й глухне (v.boiled).
 * Воду ллють будь-яку: із фляги, каністри для води, пляшки або антифриз. «Запорожцю» вода не потрібна: його студить повітря.
 */
export const levelOf = (v, what) => v[what] ?? 0.8;
export const litres = (v, what) => FLUID[what] * (0.55 + VEHICLES[v.type].mass / 2600);
/** Скільки літрів цього в речі: { l, one: літрів в одиниці, left: чи ділиться }. */
function inside(it, what) { const d = ITEMS[it.item]; if (d.fluid === what) return it.left ?? d.litres; if (what !== 'water' || it.soup) return 0; return it.item === 'water' ? FLUID.bottle : (holdsWater(it) ? (it.water ?? 0) * FLUID.unit : 0); }
/** Що з наявного залити: те, що в руках, далі звичайна вода, далі антифриз. Дивимось у речах і в багажнику. */
export function fluidFor(p, v, what) {
  const l = [...new Set([p.gear.carry, ...allItems(p), ...v.cargo].filter(Boolean))].filter((it) => inside(it, what) > 0.05); const rank = (it) => (it === p.gear.carry ? 0 : ITEMS[it.item].fluid ? 3 : it.dirty ? 1 : holdsWater(it) ? 1.5 : 2); return l.sort((a, b) => rank(a) - rank(b) || inside(b, what) - inside(a, what))[0] ?? null;
}
/** Чому зараз не залити, або null. */
export function fluidTrouble(p, v, what) {
  if (what === 'water' && !cooled(v.type)) return 'Цей двигун охолоджує повітря: води не треба'; if (what === 'water' ? v.att.rad === null : v.att.engine === null) return what === 'water' ? 'Немає радіатора: лити нікуди' : 'Немає двигуна: лити нікуди';
  if (p.vehicle !== null) return 'Спершу вийди з авто'; if (Math.abs(v.speed) > 0.5) return 'Спершу зупини авто'; if (levelOf(v, what) > 0.97) return what === 'water' ? 'Води повно' : 'Мастила повно';
  return fluidFor(p, v, what) ? null : what === 'water' ? 'Потрібна вода у фляжці чи каністрі або антифриз' : 'Потрібна каністра моторного мастила';
}
/** Дія fluid: { uid: авто, what: 'water' | 'oil', it: з чого }. Відчиняє капот і ллє. */
export function startPour(world, p, uid, what, from = null) {
  if (p.action || !['water', 'oil'].includes(what)) return; const v = world.nearbyCars(p).find((c) => c.uid === uid); if (!v) return world.say(p, 'Підійди до автомобіля'); const bad = fluidTrouble(p, v, what); if (bad) return world.say(p, bad);
  const own = from && [p.gear.carry, ...allItems(p), ...v.cargo].find((q) => q?.uid === from), it = own && inside(own, what) > 0.05 ? own : fluidFor(p, v, what); if (VEHICLES[v.type].hood && v.att.hood && !v.open?.hood) { (v.open ??= {}).hood = true; world.emit({ type: 'lid', x: v.x, y: v.y + 0.9, z: v.z, part: 'hood', open: true, big: true }); }
  world.hold(p, null); p.action = { type: 'fluid', car: uid, what, uid: it.uid, item: it.item, t: 0, dur: FLUID.time, label: `${what === 'water' ? 'Заливаю в радіатор' : 'Заливаю в двигун'}: ${ITEMS[it.item].name}` }; world.emit({ type: 'use', player: p.id, kind: 'drink' });
}
export function finishPour(world, p, a) {
  const v = world.nearbyCars(p).find((c) => c.uid === a.car); if (!v || fluidTrouble(p, v, a.what)) return; const it = [p.gear.carry, ...allItems(p), ...v.cargo].find((q) => q?.uid === a.uid); if (!it) return;
  const cap = litres(v, a.what), have = inside(it, a.what), n = Math.min(have, (1 - levelOf(v, a.what)) * cap); if (n <= 0) return; v[a.what] = Math.min(1, levelOf(v, a.what) + n / cap); if (a.what === 'water' && v.heat > 1) v.heat = Math.max(0.9, v.heat - n / cap * 1.2); if (v.boiled && v.heat < FLUID.cool) v.boiled = false;
  if (ITEMS[it.item].fluid) { it.left = Math.round((have - n) * 100) / 100; if (it.left <= 0.05) world.detach(p, world.locate(p, it.uid)); } else if (it.item === 'water') { if (!--it.count) world.detach(p, world.locate(p, it.uid)); world.giveOrDrop(p, world.make('bottle')); } else { it.water = Math.max(0, it.water - Math.ceil(n / FLUID.unit - 0.05)); if (!it.water) delete it.dirty; }
  world.tidy(p); world.say(p, `${a.what === 'water' ? 'Охолодження' : 'Мастило'}: ${Math.round(v[a.what] * 100)}%`);
}

/** Чверть секунди роботи двигуна: витрата, нагрів, перегрів. Лише на сервері. */
export function stepFluids(world, v, step) {
  const run = running(v), wet = cooled(v.type), who = world.players.get(v.driver), F = FLUID, water = wet ? levelOf(v, 'water') : 1, oil = levelOf(v, 'oil'), tell = (k, on, text) => { const m = (v.told ??= {}); if (on && !m[k] && who) world.say(who, text); m[k] = on; };
  if (!run) { if (v.heat > 0) v.heat = Math.max(0, v.heat - step / (v.heat > 1 ? F.calm : 240)); if (v.boiled && v.heat < F.cool) v.boiled = false; return; }
  const load = 0.35 + Math.abs(v.throttle ?? 0) * 0.65, hurt = v.hp < 40 ? F.leak : 1; if (v.driver !== null || v.idle > 0) { v.oil = Math.max(0, oil - step * load * hurt / F.oilLife); if (wet) v.water = Math.max(0, water - step * load * hurt * (v.heat > F.hot ? 5 : 1) / F.waterLife); }
  const goal = 1 + Math.max(0, F.low - water) / F.low * 1.1 + Math.max(0, 0.12 - oil) / 0.12 * 0.45 + (v.hp < 25 ? 0.22 : 0), h = v.heat ?? 0; v.heat = h < goal ? Math.min(goal, h + step * (h < 1 ? 1 / 70 : load / F.rise)) : Math.max(goal, h - step / F.calm);
  if (oil < F.dry) v.hp = Math.max(0, v.hp - step * load * F.wear * (1 - oil / F.dry)); tell('oil', oil < F.dry * 1.5, 'Замало мастила: двигун зношується'); tell('hot', v.heat > F.hot, water < F.low ? 'Двигун перегрівається: долий води' : 'Двигун перегрівається');
  if (v.heat < F.boil) return; v.boiled = true; v.idle = 0; v.hp = Math.max(0, v.hp - F.harm); v.throttle = 0; world.emit({ type: 'boil', x: v.x, y: v.y + 0.8, z: v.z, uid: v.uid }); world.noise(v.x, v.z, 30); if (who) world.say(who, 'Двигун закипів і заглух. Дай охолонути й долий води');
}
