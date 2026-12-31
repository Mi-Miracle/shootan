import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { VEHICLES, makeCar, toLocal, toWorld } from '../src/sim/vehicles.js';
import { DECKS, carTop } from '../src/sim/decks.js';
import { HOLDS, lash, lashTrouble, looseTrouble, outward, unlash } from '../src/sim/aboard.js';
import { makeRide } from '../src/sim/rides.js';
import { seatsOf } from '../src/sim/seats.js';

// Рівне порожнє поле
const map = generateWorld(), T = map.terrain, walls = [], G = 5; let hill = () => 0; T.height = T.floor = (x, z) => G + hill(x, z); T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => walls; map.soft.near = () => []; map.ladders = [];
const press = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
const start = () => { walls.length = 0; hill = () => 0; const w = new World({ map, seed: 5 }), p = w.addPlayer('a', { x: 0, z: 0 }), d = w.addPlayer('b', { x: 40, z: 0 }); for (const q of [p, d]) Object.assign(q, { y: G, grounded: true, vx: 0, vy: 0, vz: 0 }); w.vehicles = []; w.rides = []; w.happen.next = 1e9; w.storm.t = 1e9; return [w, p, d]; };
const car = (w, type, x = 0, z = 0, yaw = 0) => { const v = makeCar(w, { type, x, z, yaw }, true); v.y = T.height(x, z); w.vehicles.push(v); return v; };
const run = (w, sec, inputs = {}, each = () => {}) => { for (let i = 0; i < Math.round(sec * 60); i++) { w.zombies = []; w.animals = []; for (const [id, I] of Object.entries(inputs)) w.setInput(id, { ...press, yaw: w.players.get(id).yaw, ...(typeof I === 'function' ? I(i / 60) : I) }); w.step(1 / 60); each(i / 60); } };
const put = (w, p, v, lx, lz) => { [p.x, p.z] = toWorld(v, lx, lz); p.y = carTop(v, p.x, p.z) + 0.05; p.vx = p.vy = p.vz = 0; p.grounded = false; run(w, 0.3, { a: {} }); assert.equal(p.on?.uid, v.uid); };

test('Кузов і дах: стоїть на місці, хоч як водій їде, крутить і гальмує', () => {
  for (const [type, z] of [['pickup', 1.7], ['truck', 1.5], ['raptor3', 1.8], ['coach', 1], ['chumak', 2], ['niva', 0.4]]) {
    const [w, p, d] = start(), v = car(w, type); hill = (x, q) => Math.sin(q * 0.08) * 0.8; v.y = T.height(0, 0); run(w, 0.5); put(w, p, v, 0.1, z); w.enterCar(d, v); v.fuel = 50; const at = toLocal(v, p.x, p.z); let top = 0, off = 0, high = 0, turn = 0, yaw = v.yaw;
    run(w, 14, { a: {}, b: (t) => ({ mz: t < 10 ? 1 : -1, mx: t > 5 && t < 9 ? 1 : 0 }) }, () => { top = Math.max(top, Math.abs(v.speed)); const [x, q] = toLocal(v, p.x, p.z); off = Math.max(off, Math.hypot(x - at[0], q - at[1])); high = Math.max(high, Math.abs(p.y - carTop(v, p.x, p.z))); turn = Math.max(turn, Math.abs(v.yaw - yaw)); });
    assert.ok(top > 8, `${type}: розігнався ${top}`); assert.ok(turn > 1, `${type}: повернув ${turn}`); assert.ok(off < 0.05, `${type}: зсунуло на ${off}`); assert.ok(high < 0.06, `${type}: висить ${high}`); assert.equal(p.hp, 100);
  }
});
test('На ходу ходить кузовом і стрибає на місці; зістрибнув, то котиться й забивається', () => {
  const [w, p, d] = start(), v = car(w, 'truck'); run(w, 0.4); put(w, p, v, 0, 2.6); w.enterCar(d, v); const go = { mz: 1 }; run(w, 5, { a: {}, b: go }); assert.ok(v.speed > 9); const z0 = toLocal(v, p.x, p.z)[1]; run(w, 0.6, { a: () => ({ yaw: v.yaw, mz: 1 }), b: go }); const z1 = toLocal(v, p.x, p.z)[1]; assert.ok(z0 - z1 > 0.8 && z0 - z1 < 3, `пройшов уперед ${z0 - z1}`); assert.ok(p.pace < 4, `${p.pace}`);
  run(w, 0.2, { a: {}, b: go }); const a = toLocal(v, p.x, p.z); let up = 0; run(w, 1.2, { a: (t) => ({ jump: t < 0.05 }), b: go }, () => { up = Math.max(up, p.y - carTop(v, p.x, p.z)); }); const b = toLocal(v, p.x, p.z); assert.ok(up > 0.4, `підстрибнув ${up}`); assert.ok(p.grounded && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.15, 'приземлився там само');
  run(w, 2.5, { a: (t) => ({ yaw: v.yaw + Math.PI / 2, mz: 1, jump: t % 0.9 < 0.1 }), b: go }); assert.equal(p.on, null); assert.ok(Math.abs(p.y - G) < 0.05, `на землі ${p.y - G}`); assert.ok(p.hp < 95, `забився ${p.hp}`); assert.ok(Math.hypot(p.x - v.x, p.z - v.z) > 5);
});
test('На ходу з кузова на кабіну: лізе разом з авто', () => {
  const [w, p, d] = start(), v = car(w, 'truck'); run(w, 0.4); put(w, p, v, 0.3, -0.7); w.enterCar(d, v); const go = { mz: 1 }; run(w, 4, { a: {}, b: go }); run(w, 1.6, { a: (t) => ({ yaw: v.yaw, mz: t < 1 ? 1 : 0, jump: t > 0.3 && t < 0.5 }), b: go }); assert.ok(p.on && !p.mantle, 'на авто'); assert.ok(p.y - v.y > 2.4, `на даху кабіни ${p.y - v.y}`);
});
test('Причіп везе того, хто в ньому стоїть', () => {
  const [w, p, d] = start(), v = car(w, 'pickup'), r = makeRide(w, { kind: 'trailer', x: 0, z: 4.7, yaw: 0 }); w.rides.push(r); r.hitch = v.uid; run(w, 0.4); Object.assign(p, { x: r.x, z: r.z, y: r.y + 0.7, grounded: false }); run(w, 0.4, { a: {} }); assert.equal(p.on?.k, 'r'); w.enterCar(d, v); run(w, 6, { a: {}, b: (t) => ({ mz: 1, mx: t > 4 ? 0.5 : 0 }) }); assert.ok(Math.abs(r.v) > 6, `${r.v}`); assert.ok(Math.hypot(p.x - r.x, p.z - r.z) < 0.4 && Math.abs(p.y - r.y - 0.55) < 0.05);
});
test('Автобус: пасажир ходить проходом, сідає й устає, крізь крісла не йде', () => {
  const [w, p, d] = start(), v = car(w, 'coach'); w.enterCar(d, v); w.enterCar(p, v, 'stand1'); const aim = (dx, dz) => ({ yaw: v.yaw + Math.atan2(-dx, -dz), mz: 1 }), go = { mz: 0.6 }; run(w, 2, { a: {}, b: go }); run(w, 4, { a: () => aim(0, 1), b: go }); assert.ok(p.vehicle === v.uid && p.aisle.z > 2.2 && p.aisle.z < 2.8, JSON.stringify(p.aisle)); run(w, 1, { a: () => aim(1, 0), b: go }); assert.ok(Math.abs(p.aisle.x) < 0.25, 'не крізь крісло'); run(w, 5, { a: () => aim(0, -1), b: go }); assert.ok(p.aisle.z < -1, `${p.aisle.z}`); assert.match(p.seat, /^stand/);
  v.driver = null; const s = seatsOf('coach').find((q) => q.id === 'r2L'); w.leaveCar(p); w.enterCar(p, v, s.id); assert.equal(p.seat, 'r2L'); run(w, 0.4, { a: () => aim(1, 0) }); assert.match(p.seat, /^stand/); assert.ok(!v.riders.r2L); assert.ok(Math.abs(p.aisle.z - s.at[2]) < 0.6, `${p.aisle.z}`);
});
test('Вантаж: закріплене авто їде з носієм, розкріпити лише на землі з опущеною рампою', () => {
  HOLDS.truck = { box: [-1.25, 1.25, -1.2, 3.4, DECKS.truck.bed[2]], ramp: 'trunk' }; const [w, p, d] = start(), v = car(w, 'truck'), z = car(w, 'zaz'); run(w, 0.4); assert.ok(lashTrouble(w, v, z)); [z.x, z.z] = toWorld(v, 0, 1.1); z.y = v.y + DECKS.truck.bed[2]; z.vx = z.vz = z.speed = 0; z.yaw = v.yaw + Math.PI; assert.equal(lash(w, v, z), null); assert.ok(lashTrouble(w, v, z));
  put(w, p, z, 0, 0); w.enterCar(d, v); let off = 0; run(w, 9, { a: {}, b: (t) => ({ mz: 1, mx: t > 4 ? 1 : 0 }) }, () => { const [x, y, q] = outward(v, z.lash); off = Math.max(off, Math.hypot(z.x - x, z.y - y, z.z - q)); }); assert.ok(v.speed > 6, `${v.speed}`); assert.ok(off < 0.02, `${off}`); assert.equal(p.on.uid, z.uid, 'стоїть на закріпленому авто'); assert.equal(z.hp, z.hp0 ?? z.hp); assert.match(looseTrouble(w, z), /землі/);
  const o = JSON.parse(JSON.stringify(w.save())).vehicles.find((q) => q.uid === z.uid); assert.equal(o.lash.uid, v.uid, 'збережено'); w.leaveCar(d); v.vx = v.vz = v.speed = 0; run(w, 3); v.vx = v.vz = 0; delete v.open?.trunk; if (v.att.trunk !== null) { assert.match(looseTrouble(w, z), /рамп/); (v.open ??= {}).trunk = true; } assert.equal(unlash(w, z), null); assert.ok(!z.lash); delete HOLDS.truck;
});
