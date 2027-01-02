import assert from 'node:assert/strict';
import test from 'node:test';
import { HIRE, POINTS, TUNE } from '../src/sim/config.js';
import { openPoints, pointWord, sitesOf, stepPoints } from '../src/sim/points.js';
import { stepWar, hireList, hireOut } from '../src/sim/war.js';
import { foeOf, makePerson } from '../src/sim/people.js';
import { earOf, tunable, tuneTrouble } from '../src/sim/tune.js';
import { services } from '../src/sim/trade.js';
import { SQUADS, muster } from '../src/sim/people.js';
const give = (w, p, id, n) => w.giveOrDrop(p, w.make(id, n));
import { countItem } from '../src/sim/inventory.js';
import { wornStats } from '../src/sim/wear.js';
import { ITEMS } from '../src/sim/items.js';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';

const map = new ZoneMap(), fresh = (x = 0, z = 0) => { const w = new World({ map, seed: 7 }), p = w.addPlayer('a'); w.storm.t = 1e9; w.happen.next = 1e9; Object.assign(p, { x, z, y: map.terrain.height(x, z) }); p.cheat = { god: true, ghost: true }; return [w, p]; };
const member = (p, side, done = 0) => { p.union = { side, since: 0, paid: 0, done }; };

test('Точки: після кожної заграви нові, на рівному місці, однакові для зерна', () => {
  const T = map.terrain; for (let n = 1; n < 9; n++) { const l = sitesOf(map, n); assert.equal(l.length, POINTS.count, `заграва ${n}`); assert.deepEqual(l, sitesOf(map, n)); for (const q of l) { assert.ok(Math.abs(T.height(q.x + 5, q.z) - q.y) < 1.7 && q.y > 1.9, q.name); assert.ok(!map.plan.onRoad(q.x, q.z, 3, 3, 0)); } }
});
test('Точки: гравець фракції бере, ворог заважає, ящик поповнюється', () => {
  const [w, p] = fresh(); w.storm.n = 1; w.storm.phase = 'calm'; const said = []; stepPoints(w, 1, (t) => said.push(t)); assert.equal(w.points.length, 3); assert.ok(said.length >= 3); const q = w.points[0], box = w.boxes.get(`pt:${q.id}`); assert.ok(box.cargo.length);
  w.war.groups = []; w.life.visit(q.x, q.z); w.zombies = []; Object.assign(p, { x: q.x, z: q.z + 3, y: q.y }); for (let i = 0; i < 200; i++) stepPoints(w, 1, () => {}); assert.equal(q.side, null, 'без фракції не бере'); assert.match(pointWord(w, p).hint, /фракції/);
  member(p, 'order'); const foe = makePerson(w, 'bandit', q.x + 2, q.z); w.zombies = [foe]; for (let i = 0; i < 200; i++) stepPoints(w, 1, () => {}); assert.equal(q.side, null, 'ворог стоїть поруч'); w.zombies = [];
  const was = countItem(p, 'coupon'); let t = 0; while (!q.side && t < 400) { stepPoints(w, POINTS.every, () => {}); t++; } assert.equal(q.side, 'order'); assert.ok(t * POINTS.every > POINTS.take * 0.7 && t * POINTS.every < POINTS.take * 1.2, `${t}`); assert.equal(countItem(p, 'coupon') - was, POINTS.pay[0]);
  const n = JSON.stringify(box.cargo); w.time += POINTS.gift * 2.1; stepPoints(w, 1, () => {}); stepPoints(w, 1, () => {}); assert.notEqual(JSON.stringify(box.cargo), n, 'ящик поповнено'); assert.match(pointWord(w, p).hint, /наша/);
  const v = new World({ map, seed: 7 }); v.addPlayer('a'); v.load(JSON.parse(JSON.stringify(w.save()))); assert.deepEqual(v.points, w.points); assert.ok(v.boxes.get(`pt:${q.id}`), 'ящик у збереженні'); w.storm.n = 2; stepPoints(w, 1, () => {}); assert.ok(!w.boxes.has(`pt:${q.id}`), 'старі точки зникли');
});
test('Точки: загони самі йдуть за ними, б\'ються й міняють господарів', () => {
  const [w] = fresh(11000, 11000); w.storm.n = 3; w.storm.phase = 'calm'; stepPoints(w, 1, () => {}); const owners = new Set(); let going = 0; for (let i = 0; i < 4000; i++) { w.time += 0.0067; stepWar(w, 1); stepPoints(w, 1, () => {}); going = Math.max(going, w.war.groups.filter((g) => g.goal === 'point').length); for (const q of w.points) if (q.side) owners.add(`${q.id}${q.side}`); }
  assert.ok(going >= 3, `ішло ${going}`); assert.ok(owners.size >= 2, `господарів ${owners.size}`); assert.ok(w.war.groups.length < 110);
});
test('Найманці «Меридіана»: боти наймають самі, гравець за звання й купони, свій «Меридіан» не чіпають', () => {
  const [w, p] = fresh(11000, 11000); for (let i = 0; i < 3000; i++) { w.time += 0.0067; stepWar(w, 1); } const l = w.war.groups.filter((g) => g.hired); assert.ok(l.length > 0 && l.length <= HIRE.bots, `${l.length}`);
  w.storm.n = 1; openPoints(w); member(p, 'merid'); const list = hireList(w); assert.equal(list.length, 3); const g = hireOut(w, p, list[0]); assert.equal(g.hired, 'merid'); for (let i = 0; i < 400 && g.goal !== 'point'; i++) { w.time += 0.0067; stepWar(w, 1); } assert.equal(g.goal, 'point'); assert.equal(g.to, list[0].job);
  const man = makePerson(w, 'bandit', p.x + 5, p.z); man.squad = { foes: new Set(), group: g }; assert.ok(!foeOf(man, p), 'найманий ворон не стріляє у свого наймача'); man.squad.group = { side: 'bandit' }; assert.ok(foeOf(man, p));
});
test('Інститут: сканери чують далі, костюми щільніші, рівні за званням', () => {
  const [w, p] = fresh(); const it = w.make('vane'); assert.ok(tunable('vane') && tunable('ecosuit') && !tunable('cap')); assert.match(tuneTrouble(p, it, null), /не довіряє/); p.rep = { inst: TUNE.rep }; assert.equal(tuneTrouble(p, it, null), null); it.up = 1; assert.match(tuneTrouble(p, it, 'x'), /вступи/); member(p, 'inst'); assert.match(tuneTrouble(p, it, 'x'), /звання/); member(p, 'inst', 999); assert.match(tuneTrouble(p, it, null), /знахідка/); assert.equal(tuneTrouble(p, it, 'x'), null); it.up = 3; assert.ok(tuneTrouble(p, it, 'x')); assert.ok(earOf(it).hear > earOf(w.make('vane')).hear * 1.5);
  p.gear.body = w.make('liquidcoat'); const a = wornStats(p); p.gear.body.up = 3; const b = wornStats(p); assert.ok(b.seal > a.seal && b.lead > a.lead); assert.ok(ITEMS.liquidcoat.set);
});
test('Коморники: в Інституті поліпшують сканер за купони й знахідку, у «Меридіані» наймають загін, решта цього не робить', () => {
  const at = (side) => { const s = SQUADS.find((q) => q.boss && q.side === side), [w, p] = fresh(s.x, s.z + 3); w.storm.n = 1; openPoints(w); w.life.visit(s.x, s.z); for (let i = 0; i < 20; i++) w.step(1 / 30); if (!w.zombies.some((z) => z.squad?.key === s.key)) muster(w, { kind: 'camp', ...s }, 0); const k = w.zombies.find((z) => z.squad?.key === s.key && z.face?.kind === 'quarter'); assert.ok(k, side); p.gear.back = w.make('raidpack'); p.rep = { [side]: 60 }; member(p, side, 999); Object.assign(p, { x: k.x + 0.8, z: k.z, y: k.y }); for (let i = 0; i < 9; i++) give(w, p, 'coupon', 500); return [w, p, k.face]; };
  { const [w, p, f] = at('inst'); p.gear.carry = w.make('vane'); give(w, p, 'frostbead', 1); const it = () => services(w, p, f).find((q) => q.id === 'tune' && q.item === 'vane'); const deal = () => { const s = it(), had = countItem(p, 'coupon'); assert.equal(s.off, null); w.action('a', { type: 'trade', with: f.id, service: 'tune', uid: s.uid }); assert.equal(had - countItem(p, 'coupon'), s.cost); }; deal(); assert.equal(countItem(p, 'frostbead'), 1); deal(); assert.equal(countItem(p, 'frostbead'), 0, 'другий рівень забрав знахідку'); assert.match(it().off, /знахідка/); assert.match(it().note, /Рівень 3/); }
  { const [w, p, f] = at('merid'), l = services(w, p, f).filter((q) => q.id === 'hire'), n = w.war.groups.length, had = countItem(p, 'coupon'); assert.equal(l.length, 3); w.action('a', { type: 'trade', with: f.id, service: 'hire', uid: l[1].uid }); assert.equal(w.war.groups.length, n + 1); assert.equal(w.war.groups.at(-1).job, w.points[1].id); assert.equal(had - countItem(p, 'coupon'), HIRE.cost); assert.match(services(w, p, f).find((q) => q.id === 'hire').off, /Наступний/); }
  { const [w, p, f] = at('liq'); p.gear.carry = w.make('vane'); assert.ok(!services(w, p, f).some((q) => ['hire', 'tune'].includes(q.id))); }
});
