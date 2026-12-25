import { CAMP } from './config.js';
import { ITEMS } from './items.js';
import { buildingAt } from './senses.js';

/*
 * Вогнище: { id, uid, fire: true, x, y, z, fuel, up: { ring, spit, stove, roof, log }, att: { pot, pot2, spit1… } }.
 * Моди дають гнізда: на рожен чіпляють м'ясо, на піч і рогатини ставлять посуд.
 * Посуд: { water: скільки порцій, dirty, boil: секунд кипить, soup: { left, food }, cargo: їжа }.
 */
export const FIRE_MODS = {
  ring: { name: 'Обкласти камінням', done: 'Кам\'яне коло', need: { stone: 6 }, time: 5, about: 'Горить довше, менше боїться дощу' },
  spit: { name: 'Поставити рожен', done: 'Рогатини з рожном', need: { stick: 3 }, time: 4, about: 'Три шматки м\'яса водночас і гак для казана' },
  stove: { name: 'Скласти піч', done: 'Кам\'яна піч', need: { stone: 12 }, after: 'ring', time: 9, about: 'Вдвічі ощадливіша, гріє сильніше, готує швидше, дві конфорки' },
  roof: { name: 'Зробити навіс', done: 'Навіс', need: { stick: 5 }, time: 6, about: 'Дощ не гасить вогонь' },
  log: { name: 'Прикотити колоду', done: 'Колода', need: { wood: 2 }, time: 3, about: 'Відпочинок біля вогню швидше відновлює здоров\'я' },
};
export const FUEL = { wood: 90, stick: 60, fat: 45 };
export const makeFire = (world, x, y, z, fuel = CAMP.start) => { const id = world.newId(); return { id, uid: id, fire: true, x, y, z, fuel, up: {}, att: {} }; };
export const fireSlots = (f) => [...(f.up.spit ? ['spit1', 'spit2', 'spit3'] : []), ...(f.up.spit || f.up.stove ? ['pot'] : []), ...(f.up.stove ? ['pot2'] : [])];
export const maxFuel = (f) => CAMP.max * (f.up.stove ? 2 : 1);
export const cookRate = (f) => (f.up.stove ? 1.6 : f.up.ring ? 1.15 : 1);
/** Скільки секунд пального йде за секунду. */
export function burnRate(world, f) {
  const rain = f.up.roof || buildingAt(world, f.x, f.z) ? 0 : world.weather.rain * 2 * (f.up.stove ? 0.3 : f.up.ring ? 0.5 : 1);
  return (f.up.stove ? 0.5 : f.up.ring ? 0.75 : 1) * (1 + rain);
}
/** Усе, що горить і відлякує звірів: вогнища й смолоскипи в руках. */
export function flames(world) {
  const out = world.fires.filter((f) => f.fuel > 0);
  for (const p of world.players.values()) if (p.alive && p.gear.carry?.lit) out.push(p);
  return out;
}

/** Смажить шматок: сире, готове, вугілля. Повертає true, коли стан змінився. */
export function roast(it, dt, done, burn) {
  it.heat = (it.heat ?? 0) + dt; const d = ITEMS[it.item];
  if (d.cooked && it.heat >= done) { it.item = d.cooked; return true; }
  if (!d.cooked && d.burns && it.heat >= burn) { it.item = d.burns; return true; }
  return false;
}
const pieces = (c) => c.cargo.filter((i) => ITEMS[i.item].kind === 'food' && !ITEMS[i.item].rotten && i.item !== 'charred');
function stepPot(world, f, c, dt) {
  const say = () => world.emit({ type: 'sizzle', x: f.x, y: f.y, z: f.z });
  if (c.water > 0) {
    c.boil = (c.boil ?? 0) + dt; if (c.boil >= CAMP.boil) c.dirty = false;
    const l = c.soup ? [] : pieces(c); if (!l.length || c.boil < CAMP.soup) return;
    let n = 0, food = 0; for (const i of l) { const d = ITEMS[i.item]; n += i.count; food += (ITEMS[d.cooked] ?? d).food * i.count; }
    c.cargo = c.cargo.filter((i) => !l.includes(i)); c.water -= 1; c.boil = 0; c.soup = { left: n, food: Math.round(food * CAMP.rich / n) }; say(); return;
  }
  for (const i of c.cargo) if (roast(i, dt, CAMP.fry, CAMP.burn)) say();
}
export function stepFires(world, dt) {
  for (const f of world.fires) {
    const was = f.fuel; f.fuel -= dt * burnRate(world, f); if (was > 0 && f.fuel <= 0) world.emit({ type: 'fireout', x: f.x, y: f.y, z: f.z });
    if (f.fuel <= 0) { f.fuel = Math.max(f.fuel, -999); continue; }
    const k = dt * cookRate(f);
    for (const [s, it] of Object.entries(f.att)) if (it) { if (s.startsWith('pot')) stepPot(world, f, it, k); else if (roast(it, k, CAMP.roast, CAMP.burn)) world.emit({ type: 'sizzle', x: f.x, y: f.y, z: f.z }); }
  }
  world.fires = world.fires.filter((f) => f.fuel > -300 || Object.keys(f.up).length); // збудоване лишається
}
/** М'ясо на палиці смажиться, поки його тримають над вогнем; смолоскип догорає. */
export function stepHands(world, p, dt) {
  const it = p.gear.carry, rest = p.vehicle === null && p.pace < 0.3 && p.food > 25 && p.water > 25 && world.fires.some((q) => q.fuel > 0 && q.up.log && Math.hypot(q.x - p.x, q.z - p.z) < 3);
  if (rest) { p.hp = Math.min(100, p.hp + CAMP.rest * (p.gear.back?.att?.strap ? 2 : 1) * dt); p.stamina = Math.min(100, p.stamina + 6 * dt); }
  p.roasting = false;
  for (const g of Object.values(p.gear)) for (const c of [g, ...(g?.cargo ?? [])]) if (c?.lit && c !== it) c.lit = false; // сховав: погас
  if (!it) return;
  if (it.lit && (it.left -= dt) <= 0) { p.gear.carry = null; world.tidy(p); world.say(p, 'Смолоскип догорів'); return; }
  if (!ITEMS[it.item].onStick) return;
  const f = world.fires.find((q) => q.fuel > 0 && Math.hypot(q.x - p.x, q.z - p.z) < CAMP.stickReach && Math.abs(q.y - p.y) < 1.2); p.roasting = !!f; if (!f) return;
  if (roast(it, dt * cookRate(f), CAMP.stick, CAMP.stickBurn)) { world.emit({ type: 'sizzle', x: f.x, y: f.y, z: f.z }); world.say(p, it.item === 'skewer' ? 'М\'ясо готове' : 'М\'ясо згоріло'); }
}

// ---------- вода й посуд ----------
export const holdsWater = (it) => ITEMS[it.item].vol ?? 0;
/** Що зараз у посуді, словами. */
export function inside(it) {
  const out = []; if (it.soup) out.push(`юшка, порцій: ${it.soup.left}`);
  if (it.water > 0) out.push(`${it.dirty ? 'брудна вода' : 'чиста вода'} ${it.water}/${holdsWater(it)}`);
  return out.join(', ') || 'порожньо';
}
/** Ковток із фляги чи казана або порція юшки. false: нема чого. */
export function sip(world, p, it) {
  if (it.soup) { p.food = Math.min(100, p.food + it.soup.food); p.water = Math.min(100, p.water + 10); p.warmth = Math.min(100, p.warmth + 15); if (--it.soup.left <= 0) delete it.soup; return true; }
  if (!(it.water > 0)) return false;
  it.water -= 1; p.water = Math.min(100, p.water + CAMP.sip); if (it.dirty && !p.badWater && world.rng.chance(CAMP.dirty)) p.badWater = world.rng.range(25, 60); if (!it.water) it.dirty = false; return true;
}
/** Переливає воду з пляшки чи фляги в посуд. */
export function pour(from, to) {
  const room = holdsWater(to) - (to.water ?? 0); if (room <= 0 || to.soup) return 0;
  const k = from.item === 'water' ? Math.min(room, 2) : Math.min(room, from.water ?? 0); if (!k) return 0;
  if (from.item === 'water') from.item = 'bottle'; else { from.water -= k; if (from.dirty) to.dirty = true; if (!from.water) from.dirty = false; }
  to.water = (to.water ?? 0) + k; to.boil = 0; return k;
}

// ---------- рація ----------
const SIDES = ['на північ', 'на північний схід', 'на схід', 'на південний схід', 'на південь', 'на південний захід', 'на захід', 'на північний захід'];
export const sideOf = (dx, dz) => SIDES[Math.round((Math.atan2(dx, -dz) / (Math.PI * 2) + 1) * 8) % 8];
/** Передача: погода, найближча орда, місця довкола. */
export function broadcast(world, p) {
  const l = [], w = world.weather, horde = world.zombies.filter((z) => z.pack && z.state !== 'dead' && Math.hypot(z.x - p.x, z.z - p.z) < 400).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], round = (d) => (d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} км` : `${Math.max(50, Math.round(d / 50) * 50)} м`);
  if (horde) l.push(`Увага всім: орда ${sideOf(horde.x - p.x, horde.z - p.z)}, близько ${round(Math.hypot(horde.x - p.x, horde.z - p.z))}`);
  l.push(w.to > w.rain + 0.1 ? 'Прогноз: дощ сильнішає' : w.rain > 0.1 ? `Прогноз: дощ ущухне десь за ${Math.max(1, Math.round(w.next / 60))} год` : w.next < 150 ? `Прогноз: за ${Math.max(1, Math.round(w.next / 60))} год може задощити` : 'Прогноз: найближчим часом сухо');
  const near = world.map.places.filter((q) => q.name).map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z)]).filter(([q, d]) => d > q.r).sort((a, b) => a[1] - b[1]).slice(0, 3); if (near.length) { const [q, d] = world.rng.pick(near); l.push(`Хтось на частоті: ${q.name}, ${sideOf(q.x - p.x, q.z - p.z)}, ${round(d)}`); }
  p.heard = ((p.heard ?? -1) + 1) % l.length; return l[p.heard];
}
export function stepRadio(world, p, dt, radio) {
  if (!radio) { p.radioIn = 4; return; }
  if ((p.radioIn = (p.radioIn ?? 4) - dt) > 0) return;
  p.radioIn = world.rng.range(...CAMP.radio); world.emit({ type: 'radio', player: p.id, text: broadcast(world, p) }); world.noise(p.x, p.z, 6, p);
}
