import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { TICK, WAR } from '../src/sim/config.js';
import { BOSSES, SIDES, SQUADS, folkBy, muster } from '../src/sim/people.js';
import { atlasOf, campOf, dispatch, garrison, rumour, stepWar, take } from '../src/sim/war.js';
import { rankOf } from '../src/sim/union.js';
import { offers } from '../src/sim/tasks.js';
import { broadcast } from '../src/sim/radio.js';

const map = new ZoneMap(), fresh = (x = 0, z = 0) => { const w = new World({ map, seed: 7 }), p = w.addPlayer('a'); w.storm.t = 1e9; w.happen.next = 1e9; Object.assign(p, { x, z, y: 60, cheat: { god: true, ghost: true, fly: true } }); return [w, p]; };

test('Війна: далекі загони ходять мапою, б\'ються й міняють господарів таборів', () => {
  const [w] = fresh(11000, 11000), W = w.war, from = new Map(W.groups.map((g) => [g.id, [g.x, g.z]])), A = atlasOf(map); assert.equal(W.groups.length, Object.values(WAR.groups).reduce((s, n) => s + n)); let moved = 0;
  for (let i = 0; i < 5400; i++) { w.time += 0.0067; stepWar(w, 1); } for (const g of W.groups) { const f = from.get(g.id); if (f && Math.hypot(g.x - f[0], g.z - f[1]) > 400) moved++; assert.ok(A.dry(g.x, g.z) || g.path, 'загін стоїть у воді'); }
  assert.ok(moved > 30, `зрушило ${moved}`); assert.ok(W.news.length > 3); const taken = SQUADS.filter((s) => campOf(w, s.key).side !== s.side); assert.ok(taken.length, 'жоден табір не змінив господаря'); for (const s of SQUADS) if (s.boss) assert.equal(campOf(w, s.key).side, s.side, 'ватажка не виб\'ють без гравця');
  const v = new World({ map, seed: 7 }); v.load(JSON.parse(JSON.stringify(w.save()))); assert.deepEqual(v.war.camps, W.camps); assert.equal(v.war.groups.length, W.groups.length); assert.deepEqual(v.camps, w.camps);
});
test('Війна: шлях через паркан веде у ворота', () => {
  const s = SQUADS.find((q) => q.key === 'atp'), [w] = fresh(s.x + 60, s.z + 95); for (let i = 0; i < 60; i++) w.step(TICK); w.war.camps.atp = { side: null, n: 0, t: w.time }; w.zombies = []; w.war.groups = [{ id: 999, side: 'order', n: 2, x: s.x - 115, z: s.z + 20, goal: 'raid', to: 'atp', path: [[s.x, s.z]], stay: 0, luck: 0 }]; w.war.id = 1000;
  let best = 1e9; for (let i = 0; i < 60 * 230 && best > 9; i++) { w.step(TICK); w.zombies = w.zombies.filter((z) => z.side === 'order'); for (const z of w.zombies) best = Math.min(best, Math.hypot(z.x - s.x, z.z - s.z)); } assert.ok(best <= 9, `спинився за ${best.toFixed(0)} м`);
});
test('Війна: загін штурмує табір на очах і займає його', () => {
  const s = SQUADS.find((q) => q.key === 'ferma'), [w] = fresh(s.x + 60, s.z + 95); for (let i = 0; i < 60; i++) w.step(TICK); w.war.groups = []; const g = dispatch(w, 'order', 'ferma', { x: s.x - 145, z: s.z + 8 }); g.n = 6; let low = 0, shots = 0;
  for (let i = 0; i < 60 * 170 && campOf(w, 'ferma').side !== 'order'; i++) { w.zombies = w.zombies.filter((z) => z.side); w.step(TICK); for (const e of w.drainEvents()) if (e.type === 'shot') shots++; if (w.zombies.some((z) => z.low)) low++; }
  assert.ok(shots > 10, `пострілів ${shots}`); assert.ok(low > 60, 'ніхто не присідав за сховком'); assert.ok(w.zombies.some((z) => z.state === 'dead'));
});
test('Війна: вступ, платня, звання, спільний штурм і чутки', () => {
  const b = BOSSES.find((q) => q.side === 'order'), [w, p] = fresh(b.x, b.z); for (let i = 0; i < 60; i++) w.step(TICK); if (!folkBy(w, b.id)) muster(w, SQUADS.find((q) => q.boss?.id === b.id), 0); const f = folkBy(w, b.id); assert.ok(f, 'ватажка немає на місці'); Object.assign(p, { x: f.x + 1, z: f.z, y: f.y, cheat: { god: true } }); const act = (a) => w.action('a', { type: 'union', with: b.id, ...a });
  act({ do: 'join' }); assert.equal(p.union, null); p.rep = { order: 60 }; p.intro = { order: 1 }; act({ do: 'join' }); assert.equal(p.union.side, 'order'); assert.ok(p.rep.free < 0); act({ do: 'pay' }); assert.ok(![...Object.values(p.gear)].some((i) => i?.item === 'coupon')); w.time += 24; act({ do: 'pay' }); assert.equal(p.union.paid, Math.floor(w.time / 24));
  const t = offers(w, p, f).find((q) => q.kind === 'raid'); assert.ok(t); assert.ok(SIDES.order.foes.includes(campOf(w, t.squad).side)); const n = w.war.groups.length; w.action('a', { type: 'task', do: 'take', with: b.id, id: t.id }); assert.equal(w.war.groups.length, n + 1); take(w, t.squad, 'order', 3); assert.equal(p.tasks.find((q) => q.id === t.id).got, 1); w.action('a', { type: 'task', do: 'finish', with: b.id, id: t.id }); assert.equal(p.union.done, 1); p.union.done = 99; assert.equal(rankOf(p), 4);
  let heard = 0; for (let i = 0; i < 30; i++) if (rumour(w, p)) heard++; assert.ok(heard > 10); assert.ok(broadcast(w, p, 'stalkers')); assert.ok(garrison(w, SQUADS.find((q) => q.key === t.squad)) > 0); act({ do: 'leave' }); assert.equal(p.union, null);
});
