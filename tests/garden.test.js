import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { generateZone } from '../src/sim/zone.js';
import { ITEMS } from '../src/sim/items.js';
import { FORAGE, GARDEN } from '../src/sim/config.js';
import { CROPS, PLOTS, bedSpot, growBeds, plotAction, plotAt } from '../src/sim/garden.js';
import { HARVEST, ORCHARD, isFruit } from '../src/sim/wild.js';
import { boilDown, dishOf } from '../src/sim/cooking.js';
import { BENCHES, craftTime } from '../src/sim/benches.js';
import { FOODS } from '../src/sim/foods.js';
import { RECIPES } from '../src/sim/recipes.js';
import { sip } from '../src/sim/camp.js';
import { STASHES } from '../src/sim/stash.js';
import { DEEDS, GOALS, deed } from '../src/sim/journal.js';
import { allItems } from '../src/sim/inventory.js';

const map = generateWorld(), T = map.terrain;
/** Гравець на рівному полі, де є місце для грядки. */
function field() {
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.zombies = []; w.animals = []; w.fires = []; w.loot.clear(); w.weather = { rain: 0, to: 0, next: 1e9 }; for (const s of ['back', 'carry']) p.gear[s] = null; p.gear.back = w.make('milpack');
  p.yaw = 0; for (let x = -300; x < 300; x += 7) for (let z = -300; z < 300; z += 7) { Object.assign(p, { x, z, y: T.height(x, z), vx: 0, vy: 0, vz: 0, held: null }); if (bedSpot(w, p)) return [w, p]; } throw new Error('нема поля');
}
const run = (w, sec) => { for (let i = 0; i < sec * 60; i++) { w.zombies = []; w.animals = []; w.step(); } };
const has = (w, p, id) => [p.gear.carry, ...allItems(p), ...[...w.loot.values()].map((l) => l.it)].filter((i, k, a) => i?.item === id && a.indexOf(i) === k).reduce((n, i) => n + (i.count ?? 1), 0);
const give = (w, p, id, n = 1) => { for (let left = n; left > 0;) { const k = Math.min(left, ITEMS[id].stack ?? 1); w.dropNear(p, w.make(id, k)); left -= k; } };
/** Повертає погляд на точку й тисне E. */
const use = (w, p, x, y, z, sec = 3) => { const dx = x - p.x, dz = z - p.z; w.setInput('p', { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(y - (p.y + 1.62), Math.hypot(dx, dz)) }); w.step(); w.action('p', { type: 'interact' }); run(w, sec); };
const craft = (w, p, id) => { w.action('p', { type: 'craft', id }); run(w, RECIPES[id].time + 0.5); };
const tend = (w, p, b, i, sec) => { const [x, z] = plotAt(b, i); use(w, p, x, b.y + 0.15, z, sec); };

test('город: скопати, посадити, полити, дочекатися й зібрати', () => {
  const [w, p] = field(); craft(w, p, 'bed'); assert.equal(w.beds.length, 0, 'без лопати не копаємо'); give(w, p, 'shovel'); craft(w, p, 'bed'); assert.equal(w.beds.length, 1); assert.ok(has(w, p, 'worm') > 0, 'черв\'яки');
  w.loot.clear(); const b = w.beds[0]; w.stow(p, w.make('seedcarrot', 2)); tend(w, p, b, 1); assert.equal(b.plots[1]?.crop, 'carrot'); assert.equal(has(w, p, 'seedcarrot'), 1);
  b.wet = 0; w.stow(p, w.make('water')); assert.equal(plotAction(p, b, 1).do, 'water'); tend(w, p, b, 1); assert.ok(b.wet > 0.4); assert.equal(has(w, p, 'bottle'), 1, 'пляшка лишилася');
  b.plots[1].k = 1; tend(w, p, b, 1, 3.5); assert.equal(b.plots[1], null); assert.ok(has(w, p, 'carrot') >= CROPS.carrot.n[0]);
});
test('город: полите росте швидше за сухе, добриво допомагає, дощ поливає', () => {
  const grow = (wet, fed, rain = 0) => { const w = { time: 6, weather: { rain }, beds: [{ wet, t: 0, plots: [{ crop: 'pumpkin', k: 0, fed }, null, null, null] }] }; growBeds(w); return w.beds[0]; }, k = (...a) => grow(...a).plots[0].k;
  assert.ok(k(1) > k(0) * 3); assert.ok(k(1, true) > k(1) * 1.3); assert.ok(k(0, false, 1) > k(0) * 3); assert.ok(grow(0, false, 1).wet > 0.5); assert.ok(grow(1).wet < 1);
  for (const [id, C] of Object.entries(CROPS)) { assert.ok(ITEMS[id] && C.hours > 0, id); assert.ok(C.seed ? ITEMS[C.seed].seed === id : ITEMS[id].seed === id, `${id}: чим сіяти`); }
});
test('город: грядки переживають збереження', () => {
  const [w, p] = field(); give(w, p, 'digstick'); craft(w, p, 'bed'); assert.equal(w.beds.length, 1, 'копачка теж копає'); w.beds[0].plots[2] = { crop: 'beet', k: 0.4 }; const w2 = new World({ map, seed: 9 }); assert.ok(w2.load(JSON.parse(JSON.stringify(w.save())))); assert.equal(w2.beds.length, 1); assert.equal(w2.beds[0].plots.length, PLOTS); assert.equal(w2.beds[0].plots[2].crop, 'beet');
  const old = JSON.parse(JSON.stringify(w.save())); delete old.beds; assert.ok(w2.load(old)); assert.deepEqual(w2.beds, []);
});
test('ліс: гриби, ягоди й плоди збираються і згодом виростають знову', () => {
  const near = (o, d) => { for (let a = 0; a < 6.28; a += 0.4) { const x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (!map.col.near(x, z, 0.5).length && Math.abs(T.height(x, z) - o.y) < 0.4) return [x, z]; } return null; };
  const [w, p] = field(), stand = (o, d) => { const q = near(o, d); if (!q) return false; Object.assign(p, { x: q[0], z: q[1], y: T.height(...q), vx: 0, vy: 0, vz: 0 }); return true; };
  const tree = map.trees.find((t) => t.wild?.item === 'porcini' && stand(t.wild, 1.1)), m = tree.wild; use(w, p, m.x, m.y + 0.12, m.z); assert.ok(has(w, p, 'porcini') >= HARVEST.porcini - 1); assert.ok(w.bare(m.key)); w.time += 24 * 3; assert.ok(!w.bare(m.key), 'виріс новий');
  const bush = map.bushes.find((b) => b.berry && stand(b, 1.2)).berry; use(w, p, bush.x, bush.y + 0.7, bush.z); assert.ok(has(w, p, bush.item) >= HARVEST[bush.item] - 1, bush.item);
  const o = Object.values(map.breakables).find((q) => isFruit(q.kind) && stand(q, 1.2)), F = FORAGE[o.kind]; const n0 = has(w, p, F.item); use(w, p, o.x, o.y + 1.6, o.z); assert.equal(has(w, p, F.item) - n0, F.n); for (const k of ORCHARD) assert.ok(ITEMS[FORAGE[k].item].food, k);
});
test('ліс: у Зоні все на тих самих місцях для того самого зерна', () => {
  const a = generateZone(), b = generateZone(), v = a.places.find((q) => q.kind === 'village'), ci = a.index(v.x, v.z), brief = (c) => JSON.stringify([c.trees.map((t) => t.wild ?? 0), c.bushes.map((t) => t.berry ?? 0), c.props.filter((q) => isFruit(q.type)).map((q) => [q.type, q.x, q.z])]); assert.equal(brief(a.build(ci)), brief(b.build(ci)));
  let n = 0; for (const q of a.places.filter((o) => o.kind === 'village').slice(0, 5)) { const c = a.build(a.index(q.x, q.z)); for (const o of c.props) if (isFruit(o.type)) { n++; assert.ok(!c.mask[Math.floor(o.z - c.z0) * 256 + Math.floor(o.x - c.x0)], 'дерево на дорозі'); } } assert.ok(n > 15, `садових дерев ${n}`);
});
test('казан: з різного виходить різне', () => {
  const l = (...i) => i.map((item) => ({ item, count: 2 })), name = (...i) => dishOf(l(...i)).name;
  assert.equal(name('coffee'), 'Кава'); assert.equal(name('mint', 'sugar'), 'Трав\'яний чай'); assert.equal(name('driedfruit'), 'Узвар'); assert.equal(name('cherry', 'sugar'), 'Компот'); assert.equal(name('beet', 'cabbage', 'meat'), 'Борщ'); assert.equal(name('buckwheat', 'stew'), 'Каша з м\'ясом'); assert.equal(name('fish', 'potato'), 'Рибна юшка'); assert.equal(name('porcini'), 'Грибна юшка'); assert.equal(name('potato', 'carrot'), 'Овочева юшка');
  assert.ok(boilDown(l('porcini', 'deathcap')).toxic > 0, 'бліда поганка труїть і юшку'); assert.ok(!boilDown(l('porcini')).toxic); assert.ok(boilDown(l('beet', 'cabbage', 'meat')).food > 0);
  const [w, p] = field(), pot = w.make('pot'); pot.soup = boilDown(l('coffee')); const n = pot.soup.left; p.stamina = 10; sip(w, p, pot); assert.ok(p.meds.pep > 0, 'кава бадьорить'); assert.equal(pot.soup?.left ?? 0, n - 1);
});
test('столи: особливі рецепти лише біля них, свої йдуть удвічі швидше', () => {
  const [w, p] = field(); for (const [i, n] of Object.entries(RECIPES.ration.need)) give(w, p, i, n); run(w, 0.5); craft(w, p, 'ration'); assert.equal(has(w, p, 'ration'), 0, 'без стола ні');
  give(w, p, 'cooktable'); run(w, 0.5); assert.ok(p.benches.includes('cook')); assert.equal(craftTime(p, RECIPES.ration), RECIPES.ration.time / 2); assert.equal(craftTime(p, RECIPES.batch12), RECIPES.batch12.time); craft(w, p, 'ration'); assert.equal(has(w, p, 'ration'), 1);
  for (const [id, R] of Object.entries(RECIPES)) if (R.bench) assert.ok(BENCHES[R.bench], id); for (const b of Object.keys(BENCHES)) assert.ok(Object.values(ITEMS).some((I) => I.bench === b) && Object.values(RECIPES).some((R) => R.bench === b), `${b}: стіл і рецепт`);
});
test('консервація: банка й вода йдуть у діло, пляшка повертається', () => {
  const [w, p] = field(); for (const [i, n] of Object.entries(RECIPES.compoteapple.need)) give(w, p, i, n); run(w, 0.3); craft(w, p, 'compoteapple'); assert.equal(has(w, p, 'compote'), 0, 'треба вогню');
  for (const [i, n] of Object.entries({ matches: 1, wood: 3 })) give(w, p, i, n); run(w, 0.3); craft(w, p, 'fire'); assert.equal(w.fires.length, 1); craft(w, p, 'compoteapple'); assert.equal(has(w, p, 'compote'), 1); assert.equal(has(w, p, 'jar'), 0); assert.equal(has(w, p, 'bottle'), 1);
});
test('їжа: кожна має назву, вагу й щось дає або на щось іде', () => {
  const used = new Set(Object.values(RECIPES).flatMap((R) => [...Object.keys(R.need), R.tool, R.with])); used.add('compost').add('digstick'); for (const [id, F] of Object.entries(FOODS)) { assert.ok(F.name && F.size, id); assert.ok(F.food || F.water || F.seed || F.brew || F.cooked || F.dried || F.med || F.toxic || used.has(id), `${id}: ні до чого`); }
  const [w, p] = field(); p.gear.carry = w.make('deathcap'); w.action('p', { type: 'use', uid: p.gear.carry.uid }); run(w, 4); assert.ok(p.ills && JSON.stringify(p.ills) !== '{}' || p.hp < 100, 'поганка шкодить'); assert.ok(GARDEN.gap > 0);
});
test('схованки: записка показує місце, лопата дістає, журнал пам\'ятає', () => {
  const [w, p] = field(); w.stow(p, w.make('stashnote')); const note = [...allItems(p)].find((i) => i.item === 'stashnote'); w.action('p', { type: 'use', uid: note.uid }); assert.equal(p.stashes.length, 1); assert.equal(has(w, p, 'stashnote'), 0);
  const s = p.stashes[0]; assert.ok(T.height(s.x, s.z) > 2); Object.assign(p, { x: s.x + 1.2, z: s.z, y: T.height(s.x + 1.2, s.z), vx: 0, vz: 0 }); use(w, p, s.x, T.height(s.x, s.z) + 0.1, s.z, 1); assert.equal(p.action, null, 'без лопати ні'); w.stow(p, w.make('digstick')); use(w, p, s.x, T.height(s.x, s.z) + 0.1, s.z, 7);
  assert.equal(p.stashes.length, 0); for (const [i, n] of STASHES[s.kind].give) assert.ok(has(w, p, i) >= n, i); assert.equal(p.deeds.stash, 1); assert.ok(p.goals.some((g) => g.name === 'Чужа таємниця'));
  const w2 = new World({ map, seed: 9 }); assert.ok(w2.load(JSON.parse(JSON.stringify(w.save())))); assert.equal(w2.players.get('p').deeds.stash, 1); for (const S of Object.values(STASHES)) for (const [i] of S.give) assert.ok(ITEMS[i], i);
});
test('журнал: віха дається один раз, відстань рахується', () => {
  const [w, p] = field(); deed(w, p, 'fish'); deed(w, p, 'fish'); assert.equal(p.goals.length, 1); w.setInput('p', { mz: 1, yaw: 0 }); run(w, 2); assert.ok(p.deeds.walk > 1); for (const [k] of GOALS) assert.ok(DEEDS[k], k);
});
