import { YARD } from './config.js';
import { SQUADS, addRep, foeOf } from './people.js';
import { makeAnimal } from './animals.js';
import { ITEMS } from './items.js';
import { allItems } from './inventory.js';
import { clamp, hash2 } from './rng.js';

/*
 * Господарство в таборах угруповань: загорода з козами й курми, кубло, вулики, бочка на дощівку (споруда yard, ставить її placeYards з yard.js). Доглядають його люди табору, і він їх годує: ціле господарство поповнює залогу.
 * world.yards: ключ табору → { hen, goat: скільки живих, egg, milk, honey: що назбиралося, water, t }. Далеко від гравців це лише числа, поблизу в загороді з'являються звірі (a.pen: ключ).
 * Знайомим (PEOPLE: ставлення від YARD.trust) можна брати потроху, чужих спершу попереджають, потім стріляють. Порожній табір нічийний.
 */
const near = (o, p, r) => Math.abs(o.x - p.x) < r && Math.abs(o.z - p.z) < r;
export const yardOf = (world, key) => world.map.buildings.find((b) => b.yard?.key === key)?.yard ?? null;
const start = (s, seed) => ({ hen: 3 + Math.floor(hash2(s.x, s.z, seed) * 4), goat: 1 + Math.floor(hash2(s.z, s.x, seed) * 2.4), egg: 2, milk: 1, honey: 1, bred: 0 });
const full = (s, seed) => start(s, seed);
/** Скільки господарство додало за h годин. */
export function growYard(world, Y, s, side, h) {
  const F = full(s, world.map.cfg.seed); Y.egg = Math.min(YARD.eggs * Math.max(1, Y.hen), Y.egg + Y.hen * YARD.lay * h); Y.milk = Math.min(Y.goat * 2, Y.milk + Y.goat * YARD.milk * h); Y.honey = Math.min(YARD.honey, Y.honey + YARD.bees * h);
  if (side && (Y.bred += h) > YARD.breed) { Y.bred = 0; if (Y.hen < F.hen) Y.hen++; else if (Y.goat < F.goat) Y.goat++; const c = world.war?.camps[s.key]; if (c && c.n < s.n && Y.hen + Y.goat >= 3) c.n++; } // ситий табір набирає людей
}
export function stepYards(world, dt) {
  if (world.replica || !world.life || (world.yardIn = (world.yardIn ?? 0) - dt) > 0) return; world.yardIn = 0.5; world.yards ??= {}; const h = world.time - (world.yardAt ?? world.time); world.yardAt = world.time;
  for (const s of SQUADS) {
    const Y = (world.yards[s.key] ??= start(s, world.map.cfg.seed)), side = world.war?.camps[s.key]?.side ?? null; if (h > 0) growYard(world, Y, s, side, h); const c = s.old ? { x: s.old[0], z: s.old[1] } : s, close = [...world.players.values()].some((p) => near(c, p, YARD.show)), B = close && yardOf(world, s.key); if (!B) continue;
    for (const type of ['chicken', 'goat']) { const l = world.animals.filter((a) => a.pen === s.key && a.type === type && a.state !== 'dead'), want = Y[type === 'goat' ? 'goat' : 'hen']; for (let i = l.length; i < want; i++) { const x = world.rng.range(B.pen.minX + 0.8, B.pen.maxX - 0.8), z = world.rng.range(B.pen.minZ + 0.8, B.pen.maxZ - 0.8); world.animals.push(Object.assign(makeAnimal(world, type, x, z), { pen: s.key, box: B.pen, y: B.y, homeX: (B.pen.minX + B.pen.maxX) / 2, homeZ: (B.pen.minZ + B.pen.maxZ) / 2 })); } }
  }
}
/** Худоба не виходить із загороди. */
export function penned(a) { const b = a.box; a.x = clamp(a.x, b.minX + 0.35, b.maxX - 0.35); a.z = clamp(a.z, b.minZ + 0.35, b.maxZ - 0.35); if (Math.abs(a.tx - a.homeX) > (b.maxX - b.minX) / 2 - 0.5 || Math.abs(a.tz - a.homeZ) > (b.maxZ - b.minZ) / 2 - 0.5) { a.tx = clamp(a.tx, b.minX + 0.7, b.maxX - 0.7); a.tz = clamp(a.tz, b.minZ + 0.7, b.maxZ - 0.7); } }

// ---------- чуже ----------
/** Чи можна цьому гравцеві брати. */
export const allowed = (world, key, p) => { const side = world.war ? world.war.camps[key]?.side : world.camps?.[key]; return !side || p.union?.side === side || (p.rep?.[side] ?? 0) >= YARD.trust; };
/** Взяв чи вбив чуже на очах у табору. */
function caught(world, key, p, n) {
  if (allowed(world, key, p) && n < 10) return false; const side = world.war?.camps[key]?.side; if (!side) return false; const men = world.zombies.filter((z) => z.side === side && z.state !== 'dead' && Math.hypot(z.x - p.x, z.z - p.z) < 45 && world.map.col.clear(z.x, z.y + 1.5, z.z, p.x, p.y + 1.1, p.z)); if (!men.length) return false;
  addRep(p, side, -n); const z = men[0]; if (n < 10 && !(p.warned?.[key] > world.time - 12)) { p.warned = { ...p.warned, [key]: world.time }; world.say(p, `${z.name}: руки геть від нашого! Ще раз, і стріляю`); return true; } if (z.squad) z.squad.foes.add(p.id); for (const q of men) if (foeOf(q, p) && q.state !== 'chase') Object.assign(q, { state: 'chase', target: p.id, foe: null, lost: 0, tx: p.x, tz: p.z, ready: 0, aware: 1, cool: 0.6 }); world.say(p, `${z.name}: злодій!`); return true;
}
/** Худобину вбито. */
export function lostBeast(world, a, by) { const Y = world.yards?.[a.pen]; if (Y) Y[a.type === 'goat' ? 'goat' : 'hen'] = Math.max(0, Y[a.type === 'goat' ? 'goat' : 'hen'] - 1); if (by?.gear) caught(world, a.pen, by, YARD.kill); }

// ---------- руки ----------
const JAR = { milk: 'bottle', honey: 'jar' }, has = (p, item) => [...allItems(p)].some((i) => i.item === item);
/** Що зробить E: { text, do } або { text, why }. f: { key, what: egg | milk | honey }. */
export function yardAction(world, p, { key, what }) {
  const Y = world.yards?.[key], n = Math.floor(Y?.[what] ?? 0), own = allowed(world, key, p) ? '' : ' (чуже)';
  if (what === 'egg') return n ? { text: `Зібрати яйця${own}`, do: true } : { text: 'Кубло порожнє', why: 'Кури ще не знеслися' };
  if (!n) return what === 'milk' ? { text: 'Козу вже видоєно', why: 'Козу вже видоєно, прийди згодом' } : { text: 'Вулик порожній', why: 'Меду ще немає' }; if (!has(p, JAR[what])) return what === 'milk' ? { text: 'Подоїти козу: потрібна порожня пляшка', why: 'Немає порожньої пляшки' } : { text: 'Узяти мед: потрібна банка', why: 'Немає порожньої банки' };
  return what === 'milk' ? { text: `Подоїти козу${own}`, do: true } : { text: `Узяти мед${own}`, do: true };
}
export function useYard(world, p, f) {
  const a = yardAction(world, p, f); if (!a.do) return world.say(p, a.why); p.action = { type: 'yard', key: f.key, what: f.what, t: 0, dur: YARD.time[f.what], label: { egg: 'Збираю яйця', milk: 'Дою козу', honey: 'Виймаю стільники' }[f.what] }; world.emit({ type: 'rustle', x: p.x, y: p.y + 0.5, z: p.z });
}
export function finishYard(world, p, { key, what }) {
  const Y = world.yards?.[key]; if (!Y || !yardAction(world, p, { key, what }).do) return; const n = what === 'egg' ? Math.min(YARD.hand, Math.floor(Y.egg)) : 1; Y[what] -= n; if (JAR[what]) world.spend(p, JAR[what], 1, false); world.pour(p, { egg: 'egg', milk: 'milk', honey: 'honey' }[what], n); world.say(p, `${ITEMS[{ egg: 'egg', milk: 'milk', honey: 'honey' }[what]].name}: +${n}`);
  if (what === 'honey' && !p.gear.face && !(p.gear.carry?.lit)) { world.hurt(p, YARD.sting, 'bees'); world.say(p, 'Бджоли покусали. Прикрий обличчя або візьми смолоскип'); } caught(world, key, p, YARD.theft);
}
/** Куди людині табору піти попорати худобу: біля корита, кубла чи вуликів. */
export function chorePlace(world, z) { const B = z.squad?.kind === 'camp' && yardOf(world, z.squad.key); if (!B || Math.hypot(B.work[0].x - z.squad.x, B.work[0].z - z.squad.z) > 75) return null; return world.rng.pick(B.work); }
