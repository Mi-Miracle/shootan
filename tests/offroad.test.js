import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { CLEAR, VEHICLES, makeCar, stepCar } from '../src/sim/vehicles.js';
import { OFFROAD, TRASH } from '../src/sim/offroad.js';
import { SPEC } from '../src/client/carspecs.js';

const map = new ZoneMap(), T = map.terrain;
const some = [1500, 2250, 3333, 4100, 5210, 6007, 7100, 8000].map((ci) => map.build(ci));

test('Бездоріжжя: каміння, пеньки, повалені дерева, ями й горби є на мапі й щоразу ті самі', () => {
  const sum = (f) => some.reduce((a, c) => a + f(c), 0), of = (t) => sum((c) => c.litter.filter((l) => l[0] === t).length), d = some.flatMap((c) => T.dentsIn(c.ci));
  console.log(some.map((c) => [c.ci, c.stones.length, c.litter.length, T.dentsIn(c.ci).length].join('/')).join(' '));
  assert.ok(sum((c) => c.stones.length) > 200 && of('stump') > 40 && of('log') > 15 && of('deadfall') > 30); for (const k in TRASH) assert.ok(of(k) > 2, k); assert.ok(of('bough') > 60); assert.ok(d.filter(([q]) => q.h > 0).length > 40 && d.filter(([q]) => q.h < 0).length > 40);
  const c = map.build(2250); assert.deepEqual([c.stones, c.litter], [some[1].stones, some[1].litter]); assert.equal(c.breakables.length, some[1].breakables.length);
});
test('Бездоріжжя: дороги й двори вільні, земля під речами своя', () => {
  for (const c of some) {
    for (const o of [...c.stones, ...c.litter.map(([, x, y, z]) => ({ x, y, z }))]) { const i = Math.floor(o.z - c.z0) * 256 + Math.floor(o.x - c.x0); assert.ok(!c.mask[i], 'на дорозі'); assert.ok(Math.abs(o.y - T.height(o.x, o.z)) < 0.2); }
    for (const [d] of T.dentsIn(c.ci)) { assert.ok(Math.abs(T.height(d.x, d.z) - T.height(d.x, d.z, true) - d.h) < 1e-6); for (let a = 0; a < 6.28; a += 0.5) { const x = d.x + Math.cos(a) * d.r, z = d.z + Math.sin(a) * d.r; assert.ok(!c.mask[Math.floor(z - c.z0) * 256 + Math.floor(x - c.x0)]); assert.ok(Math.abs(T.bump(x, z)) < 1e-6, 'край рівний'); } }
  }
  for (const s of map.plan.structs) if (T.bump(s.x, s.z)) assert.fail(`${s.type} у ямі`);
});
/** Рівне поле з однією перешкодою попереду. */
const field = (type, c, bump = () => 0) => {
  const hits = [], p = { id: 1, input: { mx: 0, mz: 1 }, hp: 100 }, cs = c ? [].concat(c) : [], W = { players: new Map([[1, p]]), vehicles: [], zombies: [], animals: [], weather: { rain: 0, film: 0, mud: 0 }, emit(e) { if (e.type === 'crash') hits.push(e.hit); }, noise() {}, hurt(q, n) { q.hp -= n; }, newId: () => 1, rng: { int: () => 50, range: () => 0.3, chance: () => false }, make: (item) => ({ item, uid: 1, count: 1, att: {} }), map: { terrain: { height: (x, z) => 1 + bump(x, z), half: 1e6 }, isRoad: () => false, col: { near: (x, z, r) => cs.filter((o) => Math.hypot(o.x - x, o.z - z) < r + o.r) }, soft: { near: () => [] } } };
  const v = makeCar(W, { type, x: 0, z: 0, yaw: 0 }, true); v.driver = 1; v.hp = 100; W.vehicles.push(v); let top = 0; for (let i = 0; i < 540; i++) { v.fuel = 30; p.input.mz = v.speed < 9 ? 1 : 0; stepCar(W, v, 1 / 60); top = Math.max(top, v.susp[0], v.susp[1]); } return { v, hits, p, top };
};
const bar = (h, r = 0.25, z = -25) => Array.from({ length: 61 }, (_, i) => ({ cyl: true, x: (i - 30) * 0.5, z, r, minY: 0, maxY: 1 + h, mat: 'wood', over: true, h }));
test('Авто переїжджає те, що нижче за кліренс, без удару, а вище його спиняє', () => {
  for (const t in VEHICLES) {
    assert.ok(Math.abs(SPEC[t].sill - 0.05 - CLEAR[t]) < 0.006, `${t}: кліренс ${CLEAR[t]}, пороги ${SPEC[t].sill}`);
    const a = field(t, bar(Math.min(0.6, CLEAR[t] - 0.02))); assert.ok(a.v.z < -33, `${t} не переїхав ${a.v.z}`); assert.equal(a.hits.length, 0, `${t} ударився`); assert.ok(a.v.hp === 100 && a.p.hp === 100 && Number.isFinite(a.v.y) && Math.abs(a.v.pitch) < 0.7 && Math.abs(a.v.roll) < 0.5, t); assert.ok(a.top > 0.03, `${t}: колесо не піднялось`);
    const b = field(t, bar(Math.max(CLEAR[t], 0.4) + 0.1)); assert.ok(b.v.z > -25 && b.hits.length > 0, `${t} проїхав крізь ${b.v.z}`);
  }
  const low = field('golf', bar(0.38)); assert.ok(low.v.z < -27 && low.hits.length > 0 && Math.max(...low.hits) < 4 && low.v.hp > 97, `чиркає дном ${low.v.z} ${low.hits} ${low.v.hp}`);
});
test('Ями й горби авто проходить цілим', () => {
  for (const t in VEHICLES) for (const h of [OFFROAD.up[1], -OFFROAD.down[1]]) { const a = field(t, null, (x, z) => { const q = Math.hypot(x, z + 25) / 3; return q < 1 ? h * (1 - q * q) ** 2 * (1 + 0.8 * q * q) : 0; }); assert.ok(a.v.z < -45 && a.v.hp > 99 && a.p.hp === 100, `${t} ${h}: ${a.v.z} ${a.v.hp}`); }
});
test('Бездоріжжя: давнє збереження стає на нову землю', () => {
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p'), [d] = some.flatMap((c) => T.dentsIn(c.ci).map(([q]) => q)).filter((q) => q.h > 0.5); w.life.visit(d.x, d.z); Object.assign(p, { x: d.x, z: d.z, y: T.height(d.x, d.z, true) });
  const s = JSON.parse(JSON.stringify(w.save())); s.hills = 1; const n = new World({ map, seed: 5 }); assert.ok(n.load(s)); const q = n.players.get('p'); assert.ok(Math.abs(q.y - T.height(q.x, q.z)) < 0.05); assert.equal(n.save().hills, 2);
});
