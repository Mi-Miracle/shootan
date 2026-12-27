import { knows } from './sundries.js';
import { airAt } from './season.js';
import { deed } from './journal.js';
import { GARDEN, SKILL } from './config.js';
import { can, grow } from './skills.js';
import { ITEMS } from './items.js';
import { allItems } from './inventory.js';
import { holdsWater } from './camp.js';
import { buildingAt } from './senses.js';
import { clamp } from './rng.js';

/*
 * Город. Грядка: { id, x, y, z, yaw, wet: 0..1, t: година останнього підрахунку, plots: [{ crop, k: 0..1 дозрівання, fed } або null] }.
 * Росте за ігровим часом, тож і поки спиш; дощ поливає, суха земля ростить учетверо повільніше.
 */
/** hours: ігрових годин до врожаю; n: скільки дасть; seed: насіння, яке лишається. */
export const CROPS = {
  potato: { name: 'картопля', hours: 13, n: [3, 6] }, onion: { name: 'цибуля', hours: 9, n: [3, 5] }, carrot: { name: 'морква', hours: 10, n: [3, 5], seed: 'seedcarrot' }, beet: { name: 'буряк', hours: 11, n: [2, 4], seed: 'seedbeet' }, cabbage: { name: 'капуста', hours: 15, n: [1, 2], seed: 'seedcabbage' },
  tomato: { name: 'помідори', hours: 14, n: [4, 7], seed: 'seedtomato' }, cucumber: { name: 'огірки', hours: 9, n: [4, 7], seed: 'seedcucumber' }, pumpkin: { name: 'гарбуз', hours: 18, n: [1, 2], seed: 'seedpumpkin' }, corn: { name: 'кукурудза', hours: 16, n: [2, 4] }, wheat: { name: 'пшениця', hours: 12, n: [5, 9] },
};
export const PLOTS = 4;
export const plotAt = (b, i) => { const u = (i - (PLOTS - 1) / 2) * GARDEN.gap; return [b.x + Math.cos(b.yaw) * u, b.z - Math.sin(b.yaw) * u]; };
/** Місце під грядку перед гравцем, або null. */
export function bedSpot(world, p) {
  const T = world.map.terrain, x = p.x - Math.sin(p.yaw) * 1.7, z = p.z - Math.cos(p.yaw) * 1.7, y = T.height(x, z), b = { x, y, z, yaw: p.yaw }; if (y < 1.2 || Math.abs(y - p.y) > 1 || T.slope(x, z) > 0.32 || buildingAt(world, x, z)) return null;
  const solid = (px, pz, r) => world.map.col.near(px, pz, r).some((c) => c.maxY > y + 0.1 && (c.cyl ? Math.hypot(c.x - px, c.z - pz) < c.r + r : px > c.minX - r && px < c.maxX + r && pz > c.minZ - r && pz < c.maxZ + r)); for (let i = 0; i < PLOTS; i++) { const [px, pz] = plotAt(b, i); if (world.map.isRoad(px, pz) || solid(px, pz, 0.35)) return null; }
  return world.beds.some((o) => Math.hypot(o.x - x, o.z - z) < 2.3) || world.fires.some((f) => Math.hypot(f.x - x, f.z - z) < 2) ? null : b;
}
export function digBed(world, p, at) { const b = { id: world.newId(), ...at, wet: 0.35, t: world.time, plots: Array(PLOTS).fill(null) }; world.beds.push(b); world.giveOrDrop(p, world.make('worm', world.rng.int(2, 5))); world.say(p, 'Грядка готова. Під дерном знайшлися черв\'яки'); return b; }

/** Рахує, скільки виросло від минулого разу. */
export function growBeds(world) {
  for (const b of world.beds) {
    const h = clamp(world.time - b.t, 0, 48); if (h < 0.01) continue; b.t = world.time; const rain = world.weather.rain, warm = clamp((airAt(world) - 1) / 7, 0, 1), wetFor = rain > 0.15 ? h : Math.min(h, b.wet * GARDEN.dry), part = h ? wetFor / h : 0;
    for (const q of b.plots) if (q && q.k < 1) q.k = Math.min(1, q.k + h / CROPS[q.crop].hours * warm * (part + (1 - part) * GARDEN.thirsty) * (q.fed ? GARDEN.fed : 1)); b.wet = clamp(b.wet - h / GARDEN.dry + (rain > 0.15 ? h * rain * 1.5 : 0), 0, 1);
  }
}
const seedOf = (p) => { const c = p.gear.carry; return c && ITEMS[c.item].seed ? c : [...allItems(p)].filter((i) => ITEMS[i.item].seed).sort((a, b) => (ITEMS[b.item].kind === 'seed') - (ITEMS[a.item].kind === 'seed'))[0] ?? null; };
export const jugOf = (p) => [p.gear.carry, ...allItems(p)].find((i) => i && !i.soup && (i.item === 'water' || (holdsWater(i) && i.water > 0))) ?? null;
/** Що зараз робитиме E біля цього місця: { do, text }. */
export function plotAction(p, bed, i, frozen = false) {
  const q = bed.plots[i], feed = p.gear.carry?.item === 'compost'; if (q?.k >= 1) return { do: 'reap', text: `Зібрати: ${CROPS[q.crop].name}` };
  if (!q) { const s = seedOf(p); return s ? { do: 'sow', text: `Посадити: ${CROPS[ITEMS[s.item].seed].name}`, it: s } : { do: null, text: 'Порожнє місце: потрібне насіння', why: 'Потрібне насіння, картопля, цибуля, кукурудза або колоски' }; }
  if (feed && !q.fed) return { do: 'feed', text: 'Удобрити' }; const grown = `${CROPS[q.crop].name}, ${q.k < 0.2 ? 'щойно зійшла' : q.k < 0.55 ? 'росте' : q.k < 0.85 ? 'вже велика' : 'майже дозріла'}`, name = grown[0].toUpperCase() + grown.slice(1);
  if (frozen) return { do: null, text: `${name}. Мерзла земля`, why: 'На морозі нічого не росте' }; if (bed.wet < 0.7) return jugOf(p) ? { do: 'water', text: `Полити: ${name.toLowerCase()}` } : { do: null, text: `${name}. ${bed.wet < 0.08 ? 'Земля суха' : 'Час полити'}`, why: 'Принеси води у пляшці, флязі чи казані' }; return { do: null, text: `${name}. Земля волога`, why: 'Росте. Полий, коли земля підсохне' };
}
const LABEL = { sow: ['Саджаю', 2], water: ['Поливаю', 1.6], feed: ['Удобрюю', 1.6], reap: ['Збираю врожай', 2.4] };
export function tend(world, p, { bed, i }) {
  const a = plotAction(p, bed, i, airAt(world) < 1); if (!a.do) { world.say(p, a.why); return; } p.action = { type: 'tend', bed: bed.id, i, do: a.do, t: 0, dur: LABEL[a.do][1], label: LABEL[a.do][0] }; const [x, z] = plotAt(bed, i); world.emit({ type: a.do === 'water' ? 'watering' : 'rustle', x, y: bed.y + 0.1, z, kind: 'bush' });
}
export function finishTend(world, p, { bed: id, i, do: what }) {
  const bed = world.beds.find((b) => b.id === id); if (!bed || Math.hypot(bed.x - p.x, bed.z - p.z) > 4.5) return; growBeds(world); const a = plotAction(p, bed, i); if (a.do !== what) return; const q = bed.plots[i], r = world.rng;
  if (what === 'sow') { const it = a.it; if (it.count > 1) it.count--; else world.detach(p, world.locate(p, it.uid)); bed.plots[i] = { crop: ITEMS[it.item].seed, k: 0.02 }; }
  else if (what === 'feed') { const c = p.gear.carry; if (--c.count <= 0) p.gear.carry = null; for (const o of bed.plots) if (o) o.fed = true; world.say(p, 'Грядку удобрено: виросте швидше'); }
  else if (what === 'water') { const j = jugOf(p); if (j.item === 'water') j.item = 'bottle'; else if (--j.water <= 0) { j.water = 0; j.dirty = false; } bed.wet = Math.min(1, bed.wet + GARDEN.jug); }
  else { const C = CROPS[q.crop], n = (r.int(...C.n) + (q.fed ? 1 : 0) + (knows(p, 'garden') ? 1 : 0)) * (can(p, 'harvest') ? 2 : 1); bed.plots[i] = null; for (let left = n; left > 0;) { const k = Math.min(left, ITEMS[q.crop].stack ?? 1); world.giveOrDrop(p, world.make(q.crop, k)); left -= k; } if (C.seed && r.chance(0.85)) world.giveOrDrop(p, world.make(C.seed, r.int(1, 3))); deed(world, p, 'reap'); grow(world, p, 'gather', SKILL.xp.reap); world.say(p, `Урожай: ${C.name}, ${n} шт.`); world.emit({ type: 'pickup', player: p.id }); }
  world.tidy(p);
}
