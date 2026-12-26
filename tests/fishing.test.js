import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { ITEMS } from '../src/sim/items.js';
import { FISH, strength, weigh, whoBites } from '../src/sim/fishing.js';
import { allItems } from '../src/sim/inventory.js';
import { makeRng } from '../src/sim/rng.js';

const map = generateWorld();
/** Гравець на березі, дивиться на море, вудка в руках. */
function shore(rod = 'spinrod') {
  const w = new World({ map, seed: 5 }); w.addPlayer('p'); const p = [...w.players.values()][0], T = map.terrain; w.zombies = []; w.animals = []; w.fires = []; let at; for (let x = 0; x < 600 && !at; x += 0.5) if (T.height(x, 0) < 0.1) at = x - 1;
  Object.assign(p, { x: at, z: 0, y: T.height(at, 0), vx: 0, vz: 0, held: null }); p.gear.back = w.make('raidpack'); p.gear.carry = w.make(rod); w.setInput('p', { yaw: -Math.PI / 2, pitch: -0.7 }); for (let i = 0; i < 12; i++) w.step(); return [w, p];
}
const step = (w, n = 1) => { for (let i = 0; i < n; i++) w.step(); };
/** Доводить до боротьби з рибою id вагою kg. */
function hook(w, p, id, kg) { w.action('p', { type: 'interact' }); assert.equal(p.action?.type, 'fish', 'закинуто'); p.action.bite = 0; step(w, 2); assert.ok(p.action.on, 'клює'); p.action.who = id; w.action('p', { type: 'interact' }); assert.ok(p.action.fight); p.action.fight.kg = kg; }
/** Грає вміло: відпускає, коли риба рветься чи натяг високий. */
function play(w, p, smart = true) { for (let i = 0; i < 4000 && p.action; i++) { const f = p.action.fight; w.setInput('p', { yaw: -Math.PI / 2, pitch: -0.7, fire: !smart || (!p.action.hard && f.pull < 0.8) }); w.step(); } w.setInput('p', { yaw: -Math.PI / 2, pitch: -0.7 }); }
const got = (w, p, id) => [...allItems(p), ...[...w.loot.values()].map((l) => l.it)].find((i) => i.item === id);

test('риболовля: дрібну рибу витягнути просто, снасть зношується', () => {
  const [w, p] = shore(), rod = p.gear.carry; assert.ok(rod.att.line && rod.att.hook, 'вудка вже зі снастю'); hook(w, p, 'goby', 0.3); play(w, p); assert.ok(got(w, p, 'goby')); assert.ok(rod.att.line.cond < 100); assert.equal(p.catches.goby.kg, 0.3);
});
test('риболовля: велика риба дається терплячому, а силою рве волосінь', () => {
  let ok = 0, snapped = 0; for (let i = 0; i < 6; i++) { const [w, p] = shore(); w.rng = makeRng(40 + i); hook(w, p, 'seabass', 3); play(w, p); if (got(w, p, 'seabass')) ok++; }
  for (let i = 0; i < 6; i++) { const [w, p] = shore(); w.rng = makeRng(40 + i); hook(w, p, 'seabass', 5); play(w, p, false); if (!p.gear.carry.att.hook && !got(w, p, 'seabass')) snapped++; } assert.ok(ok >= 5, `витягнуто ${ok} з 6`); assert.ok(snapped >= 5, `обривів ${snapped} з 6`);
});
test('риболовля: без снасті не закинеш, снасть із сумки чіпляється сама', () => {
  const [w, p] = shore('rod'), rod = p.gear.carry; rod.att.line = null; w.action('p', { type: 'interact' }); assert.equal(p.action, null); w.stow(p, w.make('braidline')); w.stow(p, w.make('bobber', 2)); step(w, 12); w.action('p', { type: 'interact' }); assert.equal(rod.att.line.item, 'braidline'); assert.equal(rod.att.float.item, 'bobber'); assert.ok(strength(rod) <= ITEMS.rod.test);
});
test('риболовля: садок на березі приймає улов, а решту речей ні', () => {
  const [w, p] = shore(), net = w.make('keepnet'); w.placeLoot(net, p.x - 1, p.y + 0.2, p.z); hook(w, p, 'mullet', 0.8); play(w, p); assert.equal(net.cargo[0]?.item, 'mullet'); const apple = w.make('apple'); w.stow(p, apple); w.action('p', { type: 'move', uid: apple.uid, to: { kind: 'cargo', owner: net.uid, x: 3, y: 3, r: 0 } }); assert.ok(!net.cargo.some((i) => i.item === 'apple'));
});
test('риболовля: верша ловить сама', () => {
  const [w, p] = shore(); p.gear.carry = null; const it = w.make('fishtrap'); w.stow(p, it); w.useItem(p, it.uid); const l = [...w.loot.values()].find((q) => q.it === it); assert.ok(l, 'стоїть у воді'); it.set = 0.2; for (let i = 0; i < 40; i++) w.step(); assert.ok(it.catch, 'щось спіймала'); it.catch = ['goby']; w.takeItem(p, w.locate(p, it.uid) ?? { it, where: { kind: 'ground', loot: l } }); assert.ok(got(w, p, 'goby'));
});
test('риба: у морі й річці різна, наживка вирішує, вага в межах', () => {
  const [w] = shore(), rng = makeRng(3); for (let i = 0; i < 300; i++) { const id = whoBites(w, 'worm', 1); assert.ok(FISH[id].sea, id); const kg = weigh(rng, id, 1.5); assert.ok(kg >= FISH[id].kg[0] && kg <= FISH[id].kg[1]); }
  const river = { ...w, rng, map: { zone: true }, storm: w.storm, hour: 7 }, n = {}; for (let i = 0; i < 400; i++) { const id = whoBites(river, 'lure', 1.5); n[id] = (n[id] ?? 0) + 1; assert.ok(!FISH[id].sea); } assert.ok(n.pike > 150 && !n.fish); for (const id of Object.keys(FISH)) assert.ok(ITEMS[id].fish, id);
});
test('старе збереження: вудка без гнізд дістає снасть', () => { const [w, p] = shore('rod'); delete p.gear.carry.att; const d = JSON.parse(JSON.stringify(w.save())), w2 = new World({ map, seed: 5 }); assert.ok(w2.load(d)); assert.ok([...w2.players.values()][0].gear.carry.att.line); });
