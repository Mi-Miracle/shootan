import { CAMP, SKILL } from './config.js';
import { relish, edge, grow } from './skills.js';
import { boilDown, boilTime, wordFor } from './cooking.js';
import { ITEMS } from './items.js';
import { idleHob, stepHob } from './household.js';
import { swallow } from './radiation.js';
import { fallIll, quaff, tipple } from './health.js';
import { buildingAt } from './senses.js';

/*
 * Вогнище: { id, uid, fire: true, x, y, z, fuel, level: 1..3, att }.
 * Рівень складають із каміння: 1 просте вогнище, 2 обкладене камінням, 3 мала піч. Решта: модулі, речі kind 'camp', які стають у гнізда att:
 * fover над вогнем, fgrate решітка, fside1 і fside2 поруч, froof навіс. Модуль сам дає гнізда: тринога для посуду, рожен і решітка для м'яса, сушарка.
 * Посуд: { water: скільки порцій, dirty, boil: секунд кипить, soup: { left, food }, cargo: їжа }.
 */
export const FIRE_LEVELS = [null,
  { name: 'Вогнище' },
  { name: 'Вогнище в камінні', build: 'Обкласти камінням', need: { stone: 6 }, time: 5, about: 'Горить довше, менше боїться дощу, готує трохи швидше' },
  { name: 'Кам\'яна піч', build: 'Скласти малу піч', need: { stone: 12 }, time: 9, about: 'Удвічі ощадливіша, гріє сильніше, готує швидше, на плиті два місця для посуду' },
];
/** Які гнізда дає модуль. n: номер бічного місця. */
const GIVES = { tripod: () => ['pot'], spit: () => ['spit1', 'spit2', 'spit3'], grill: () => ['grill1', 'grill2'], rack: (n) => [1, 2, 3].map((i) => `dry${i + (n - 1) * 3}`) };
export const FUEL = { wood: 90, stick: 60, fat: 45, paper: 25 };
export const makeFire = (world, x, y, z, fuel = CAMP.start) => { const id = world.newId(); return { id, uid: id, fire: true, x, y, z, fuel, level: 1, att: {} }; };
/** Гнізда під модулі: на печі решітка не потрібна, там плита. */
export const modSlots = (f) => (f.car !== undefined ? [] : f.gas ? ['gas'] : ['fover', ...(f.level < 3 ? ['fgrate'] : []), 'fside1', 'fside2', 'froof']);
export const foodSlots = (f) => [...(f.level > 2 ? ['pot2', 'pot3'] : ['pot4']), ...modSlots(f).flatMap((s) => (f.att[s] ? GIVES[f.att[s].item]?.(+s.at(-1) || 1) ?? [] : []))];
export const fireSlots = (f) => [...modSlots(f), ...foodSlots(f)];
export const seats = (f) => ['fside1', 'fside2'].some((s) => f.att[s]?.item === 'logseat');
export const maxFuel = (f) => CAMP.max * (f.level > 2 ? 2 : 1);
export const cookRate = (f) => [1, 1, 1.15, 1.6][f.level];
/** Скільки секунд пального йде за секунду. */
export function burnRate(world, f) {
  const rain = f.att.froof || buildingAt(world, f.x, f.z, f.y) ? 0 : world.weather.rain * [2, 2, 1, 0.6][f.level];
  return [1, 1, 0.75, 0.5][f.level] * (1 + rain);
}
/** Усе, що горить і відлякує звірів: вогнища, вогонь у руках і на землі. */
export function flames(world) {
  const out = world.fires.filter((f) => f.fuel > 0);
  for (const p of world.players.values()) if (p.alive && p.gear.carry?.lit) out.push(p);
  for (const l of world.glow ?? []) out.push(l); // кинутий смолоскип, фальшфеєр або лампа
  return out;
}

/** Смажить шматок: сире, готове, вугілля. Повертає true, коли стан змінився. */
export function roast(it, dt, done, burn) {
  it.heat = (it.heat ?? 0) + dt; const d = ITEMS[it.item];
  if (d.cooked && it.heat >= done) { it.item = d.cooked; delete it.by; return true; }
  if (!d.cooked && d.burns && it.heat >= burn) { it.item = d.burns; return true; }
  return false;
}
const pieces = (c) => (c.cargo ?? []).filter((i) => ITEMS[i.item].kind === 'food' && !ITEMS[i.item].rotten && i.item !== 'charred');
function stepPot(world, f, c, dt) {
  const say = () => world.emit({ type: 'sizzle', x: f.x, y: f.y, z: f.z });
  if (c.water > 0) {
    c.boil = (c.boil ?? 0) + dt; if (c.boil >= CAMP.boil) c.dirty = false;
    const l = c.soup ? [] : pieces(c); if (!l.length || c.boil < boilTime(l)) return;
    c.cargo = c.cargo.filter((i) => !l.includes(i)); c.water -= 1; c.boil = 0; c.soup = boilDown(l); say(); return;
  }
  for (const i of c.cargo ?? []) if (roast(i, dt, CAMP.fry, CAMP.burn)) say();
}
/** Сушарка: над вогнем швидко, без вогню нічого не відбувається. */
function dryOut(it, dt) { it.heat = (it.heat ?? 0) + dt; const d = ITEMS[it.item]; if (!d.dried || it.heat < CAMP.dry) return false; it.item = d.dried; delete it.by; it.heat = 0; return true; }
export function stepFires(world, dt) {
  for (const f of world.fires) {
    if (f.keep) f.fuel = maxFuel(f); const have = fireSlots(f); for (const [s, it] of Object.entries(f.att)) if (it && !have.includes(s)) { f.att[s] = null; world.placeLoot(it, f.x + world.rng.range(-0.8, 0.8), f.y + 0.5, f.z + world.rng.range(-0.8, 0.8)); } // модуль зняли: що на ньому було, лягає поруч
    if (f.gas) stepHob(world, f, dt); const was = f.fuel; if (!f.gas) f.fuel -= dt * burnRate(world, f); if (was > 0 && f.fuel <= 0) world.emit({ type: 'fireout', x: f.x, y: f.y, z: f.z });
    if (f.fuel <= 0) { f.fuel = f.gas ? 0 : Math.max(f.fuel, -999); continue; }
    const k = dt * cookRate(f), sizzle = () => world.emit({ type: 'sizzle', x: f.x, y: f.y, z: f.z });
    for (const [s, it] of Object.entries(f.att)) { if (!it || ITEMS[it.item].kind === 'camp' || ITEMS[it.item].gas) continue; if (ITEMS[it.item].cook || ITEMS[it.item].boils) stepPot(world, f, it, k); else if (s.startsWith('dry') ? dryOut(it, k) : roast(it, k, CAMP.roast, CAMP.burn)) sizzle(); }
  }
  world.fires = world.fires.filter((f) => f.gas ? !idleHob(world, f) : f.fuel > -300 || f.level > 1 || Object.values(f.att).some(Boolean)); // збудоване лишається
}
/** М'ясо на палиці смажиться, поки його тримають над вогнем; смолоскип догорає. */
export function stepHands(world, p, dt) {
  const it = p.gear.carry, rest = p.vehicle === null && p.pace < 0.3 && p.food > 25 && p.water > 25 && world.fires.some((q) => q.fuel > 0 && seats(q) && Math.hypot(q.x - p.x, q.z - p.z) < 3);
  if (rest) { p.hp = Math.min(100, p.hp + CAMP.rest * (p.gear.back?.att?.strap ? 2 : 1) * dt); p.stamina = Math.min(100, p.stamina + 6 * dt); }
  p.roasting = false;
  for (const g of Object.values(p.gear)) for (const c of [g, ...(g?.cargo ?? [])]) if (c?.lit && c !== it) c.lit = false; // сховав: погас
  if (!it) return;
  if (it.lit && (it.left -= dt) <= 0) { it.left = 0; it.lit = false; if (it.item !== 'lamp') { p.gear.carry = null; world.tidy(p); } world.say(p, it.item === 'lamp' ? 'У лампі скінчився жир' : `${ITEMS[it.item].name} догорів`); return; }
  if (!ITEMS[it.item].onStick) return;
  const f = world.fires.find((q) => q.fuel > 0 && Math.hypot(q.x - p.x, q.z - p.z) < CAMP.stickReach && Math.abs(q.y - p.y) < 1.2); p.roasting = !!f; if (!f) return;
  if (roast(it, dt * cookRate(f), CAMP.stick, CAMP.stickBurn)) { world.emit({ type: 'sizzle', x: f.x, y: f.y, z: f.z }); world.say(p, it.item === 'skewer' ? 'М\'ясо готове' : 'М\'ясо згоріло'); }
}

// ---------- вода й посуд ----------
export const holdsWater = (it) => ITEMS[it.item].vol ?? 0;
/** Що зараз у посуді, словами. */
export function inside(it) {
  const out = []; if (it.soup) out.push(`${wordFor(it.soup).toLowerCase()}, порцій: ${it.soup.left}`);
  if (it.water > 0) out.push(`${it.dirty ? 'брудна вода' : 'чиста вода'} ${it.water}/${holdsWater(it)}`);
  return out.join(', ') || 'порожньо';
}
/** Тепло, сили, ліки й отрута, які дає їжа чи напій. */
export function nourish(world, p, d) {
  if (d.warms) p.warmth = Math.min(100, p.warmth + d.warms); if (d.pep) { p.stamina = Math.min(100, p.stamina + d.pep); p.winded = false; } swallow(world, p, d); if (d.dose) p.rad = Math.min(100, (p.rad ?? 0) + d.dose);
  for (const [k, t] of Object.entries(d.med ?? {})) p.meds[k] = Math.min(t * 3, (p.meds[k] ?? 0) + t); if (d.toxic) fallIll(world, p, 'poison', d.toxic); if (d.booze) tipple(world, p, d.booze);
}
/** Ковток із фляги чи казана або порція юшки. false: нема чого. */
export function sip(world, p, it) {
  if (it.soup) { const S = it.soup; p.food = Math.min(100, p.food + S.food * edge(p, 'cook', 'dish')); relish(world, p); quaff(world, p, S.water ?? 10); nourish(world, p, { warms: 15, ...S }); if (--it.soup.left <= 0) delete it.soup; return true; }
  if (!(it.water > 0)) return false;
  it.water -= 1; quaff(world, p, CAMP.sip); if (it.hot > world.time) p.warmth = Math.min(100, p.warmth + CAMP.hotSip); if (it.dirty && !p.badWater && world.rng.chance(CAMP.dirty)) p.badWater = world.rng.range(25, 60); if (!it.water) it.dirty = false; return true;
}
/** Переливає воду з пляшки чи фляги в посуд. */
export function pour(from, to, now = 0) {
  const room = holdsWater(to) - (to.water ?? 0); if (room <= 0 || to.soup) return 0;
  const k = from.item === 'water' ? Math.min(room, 2) : Math.min(room, from.water ?? 0); if (!k) return 0;
  if (ITEMS[to.item].keeps) to.hot = from.boil > 0 ? now + CAMP.keeps : to.water > 0 ? to.hot : 0;
  if (from.item === 'water') from.item = 'bottle'; else { from.water -= k; if (from.dirty) to.dirty = true; if (!from.water) from.dirty = false; }
  to.water = (to.water ?? 0) + k; to.boil = 0; return k;
}
