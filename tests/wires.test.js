import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { TICK, WIRE } from '../src/sim/config.js';
import { makeCar, VEHICLES } from '../src/sim/vehicles.js';
import { portAt, portPlan } from '../src/sim/fluids.js';
import { coldBy } from '../src/sim/household.js';
import { lit, razeFort } from '../src/sim/base.js';
import { openStore } from '../src/sim/boxes.js';
import { fedBy, grid, plugAt, wiresOf } from '../src/sim/wires.js';
import { ITEMS } from '../src/sim/items.js';
import { RECIPES } from '../src/sim/recipes.js';
import { price } from '../src/sim/trade.js';

// Рівне порожнє поле: рахуємо лише дроти, без купин і дерев
const zone = new ZoneMap(), map = generateWorld(), T = map.terrain; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col = new map.col.constructor(T); map.soft.near = () => [];
/** Гравець посеред поля й дім на ньому. */
function field(m = map, x = 0, z = 0, y = 5) {
  const w = new World({ map: m, seed: 7 }), p = w.addPlayer(1); w.life?.visit(x, z);
  w.storm.t = 1e9; w.zombies = []; w.animals = []; w.vehicles = []; w.loot.clear(); p.cheat = { god: true, ghost: true }; p.gear.carry = null; p.held = null; w.homes.push({ id: w.newId(), owner: 1, mates: [], names: {}, name: 'Дім', unit: false, rects: [{ minX: x - 9, maxX: x + 9, minZ: z - 9, maxZ: z + 9 }], y0: y - 2, y1: y + 9, x, y, z, at: { x, y, z, yaw: 0 } });
  const add = (kind, dx, dz, more = {}) => { const f = { id: w.newId(), home: w.homes[0].id, kind, x: x + dx, y: y, z: z + dz, rot: 0, ...(kind === 'gen' ? { fuel: 20, on: true } : {}), ...more }; w.forts.push(f); return f; }; return { w, p, x, y, z, add };
}
const step = (w, n = 1) => { for (let i = 0; i < n; i++) { w.zombies = []; w.animals = []; w.step(TICK); } };
const go = (w, p, x, z) => { Object.assign(p, { x, z, y: map.terrain.height(x, z) + 0.02, vx: 0, vy: 0, vz: 0, grounded: true, action: null }); };
const look = (w, p, q) => { const eye = p.y + 1.6, dx = q[0] - p.x, dy = q[1] - eye, dz = q[2] - p.z; w.setInput(1, { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), mx: 0, mz: 0 }); p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); return w.findInteract(p); };
const e = (w) => w.action(1, { type: 'interact' }), mid = (f) => [f.x, f.y + { gen: 0.36, strip: 0.04, fridge: 0.5, charger: 0.12 }[f.kind], f.z];
/** Іде туди пішки, крок за кроком. */
const walk = (w, p, x, z) => { const X = p.x, Z = p.z, n = Math.ceil(Math.hypot(x - X, z - Z) / 0.3); for (let i = 1; i <= n; i++) { go(w, p, X + (x - X) * i / n, Z + (z - Z) * i / n); step(w); } };
function join(w, p, a, b) { p.gear.carry = w.make('cable'); go(w, p, a.x + 0.9, a.z + 0.9); assert.equal(look(w, p, mid(a))?.do, 'start'); e(w); assert.ok(p.wire); walk(w, p, b.x + 0.9, b.z + 0.9); assert.equal(look(w, p, mid(b))?.do, 'join'); e(w); }

test('Без дроту струму нема, з дротом є; вийняв вилку, і дріт знову в руках', () => {
  const { w, p, add } = field(), g = add('gen', 0, 0), c = add('charger', 5, 0); c.bat = w.make('battery', 1, { charge: 0.2 }); assert.ok(!fedBy(w, `f${c.id}`), 'поруч, але не ввімкнено'); join(w, p, g, c); assert.equal(w.wires.length, 1); assert.equal(p.gear.carry, null); assert.equal(p.wire, null); assert.ok(fedBy(w, `f${c.id}`)); g.on = false; assert.ok(!fedBy(w, `f${c.id}`)); g.on = true;
  const q = plugAt(w, `f${c.id}`); const f = look(w, p, q); assert.equal(f?.do, 'pull'); e(w); assert.equal(w.wires.length, 0); assert.equal(p.gear.carry?.item, 'cable'); assert.equal(p.wire.key, `f${g.id}`); assert.ok(!fedBy(w, `f${c.id}`)); assert.equal(look(w, p, mid(c)).do, 'join'); e(w); assert.ok(fedBy(w, `f${c.id}`));
  p.gear.carry = w.make('pot'); look(w, p, q); e(w); assert.equal(w.wires.length, 1, 'руки зайняті'); const v = JSON.parse(JSON.stringify(w.save())), w2 = new World({ map, seed: 7 }); assert.ok(w2.load(v)); assert.equal(w2.wires.length, 1); assert.ok(fedBy(w2, `f${c.id}`));
});
test('Довжина скінченна; сховав дріт у сумку, і вилка відпала', () => {
  const { w, p, add } = field(), g = add('gen', 0, 0); p.gear.carry = w.make('cable'); go(w, p, g.x + 0.9, g.z); look(w, p, mid(g)); e(w); assert.ok(p.wire); walk(w, p, g.x + WIRE.len - 3, g.z); assert.ok(p.wire); walk(w, p, g.x + WIRE.len + 2, g.z); assert.equal(p.wire, null); assert.equal(p.gear.carry?.item, 'cable', 'дріт лишився');
  go(w, p, g.x + 0.9, g.z); look(w, p, mid(g)); e(w); assert.ok(p.wire); p.gear.carry = null; step(w); assert.equal(p.wire, null);
});
test('Розетковий блок розводить струм далі, вимикач діє, забагато всього глушить генератор', () => {
  const { w, p, add } = field(), g = add('gen', 0, 0), s = add('strip', 4, 0), l = add('bulb', 6, 2, { foot: [0, 0, 0] }), c = add('charger', 4, 4), fr = add('fridge', 7, -3); l.foot = [l.x, l.y + 0.3, l.z]; l.y += 2.4; join(w, p, g, s); const put = (a, b) => w.wires.push({ id: w.newId(), a: `f${a.id}`, b: `f${b.id}`, at: {}, pts: [], len: 20 }); put(s, l); put(s, c); put(l, fr); assert.ok(lit(w, l)); assert.ok(fedBy(w, `f${fr.id}`), 'крізь лампу далі');
  go(w, p, s.x + 0.8, s.z + 0.8); p.gear.carry = null; assert.equal(look(w, p, [s.x + 0.2, s.y + 0.04, s.z])?.kind, 'fort'); e(w); assert.ok(s.off && !lit(w, l) && !fedBy(w, `f${fr.id}`)); e(w); assert.ok(lit(w, l));
  c.bat = w.make('battery', 1, { charge: 0 }); step(w, 40); assert.ok(g.on, 'звичайні прилади тягне'); const cars = [0, 1].map((i) => { const v = makeCar(w, { type: 'hybrid', x: s.x + 3 + i * 3, z: s.z + 6, yaw: 0 }, true); v.fuel = 5; w.vehicles.push(v); w.wires.push({ id: w.newId(), a: `f${s.id}`, b: `v${v.uid}`, at: {}, pts: [], len: 30 }); return v; }); const over = []; grid(w, over); assert.equal(over[0], g); step(w, 40); assert.ok(!g.on, 'перевантажено'); assert.ok(cars.every((v) => !v.plug));
});
test('Тихоня заряджається лише дротом; поїхав, і кабель вирвало', () => {
  const { w, p, x, z, add } = field(), g = add('gen', 0, 0), v = makeCar(w, { type: 'hybrid', x: x + 6, z: z + 1, yaw: 0 }, true); v.fuel = 5; w.vehicles.push(v); step(w, 60); const f0 = v.fuel; step(w, 120); assert.ok(v.fuel <= f0 && !v.plug, 'генератор поруч сам не заряджає');
  p.gear.carry = w.make('cable'); go(w, p, g.x + 0.9, g.z + 0.9); look(w, p, mid(g)); e(w); const q = portAt(v, 'fuel'), s = Math.sin(v.yaw), c = Math.cos(v.yaw), side = Math.sign((q[0] - v.x) * c - (q[2] - v.z) * s); go(w, p, q[0] + c * side * 0.9, q[2] - s * side * 0.9); step(w); assert.ok(p.wire, 'дріт дістає'); const f = look(w, p, q); assert.equal(f?.do, 'join'); e(w); assert.equal(w.wires.length, 1); step(w, 120); assert.ok(v.plug && v.fuel > f0, `${v.fuel}`); assert.ok(v.cap.fuel); assert.match(portPlan(p, v, 'fuel', w).sub, /Заряджається/);
  v.fuel = VEHICLES.hybrid.tank; step(w, 40); assert.ok(!v.plug); w.loot.clear(); v.x += 30; v.y = map.terrain.height(v.x, v.z); step(w, 2); assert.equal(w.wires.length, 0); assert.ok([...w.loot.values()].some((l) => l.it.item === 'cable')); assert.ok(!v.cap.fuel);
});
test('Дріт огинає стіни, розібране вертає дріт, старе збереження лишається зі світлом', () => {
  const { w, p, x, z, add } = field(), g = add('gen', 0, 0), wall = { minX: x + 2.5, maxX: x + 2.8, minZ: z - 3, maxZ: z + 2, minY: -50, maxY: 500, mat: 'brick' }; map.col.add(wall); p.gear.carry = w.make('cable'); go(w, p, x + 0.9, z + 0.9); look(w, p, mid(g)); e(w); walk(w, p, x + 1.5, z + 2.6); walk(w, p, x + 3.6, z + 2.6); walk(w, p, x + 4, z - 1); assert.ok(p.wire.pts.length > 1, 'є кут'); const c = add('charger', 4.6, -1.6); assert.equal(look(w, p, mid(c))?.do, 'join'); e(w); const W = w.wires[0], l = [...W.pts]; for (let i = 1; i < l.length; i++) assert.ok(map.col.clear(l[i - 1][0], l[i - 1][1] + 0.1, l[i - 1][2], l[i][0], l[i][1] + 0.1, l[i][2]), 'крізь стіну не йде'); wall.gone = true;
  w.loot.clear(); razeFort(w, p, c.id); assert.equal(w.wires.length, 0); assert.ok([...w.loot.values()].some((q) => q.it.item === 'cable')); const b = add('bulb', 2, 2); b.y += 2.4; const v = JSON.parse(JSON.stringify(w.save())); delete v.wires; const w2 = new World({ map, seed: 7 }); assert.ok(w2.load(v)); assert.ok(lit(w2, w2.forts.find((f) => f.kind === 'bulb'))); step(w2, 5); assert.equal(w2.wires.length, 1);
});
test('Холодильник із мапи теж вмикають дротом', () => {
  const H = zone.places.find((q) => q.kind === 'village'), { w, p } = field(zone, H.x, H.z, zone.terrain.height(H.x, H.z)); let ok = false; for (const o of Object.values(zone.breakables)) { if (ok || o.kind !== 'fridge' || o.ruin) continue; for (let a = 0; a < 6.2 && !ok; a += 0.5) { Object.assign(p, { x: o.x + Math.sin(a) * 1.1, y: o.y + 0.02, z: o.z + Math.cos(a) * 1.1 }); p.gear.carry = w.make('cable'); const f = look(w, p, [o.x, o.y + 0.7, o.z]); if (f?.key !== `b${o.id}`) continue; const g = { id: w.newId(), home: w.homes[0].id, kind: 'gen', x: p.x, y: p.y, z: p.z, rot: 0, fuel: 9, on: true }; w.forts.push(g); p.wire = { key: `f${g.id}`, pts: [[p.x, p.y, p.z]] }; look(w, p, [o.x, o.y + 0.7, o.z]); const spot = { ...f, do: 'join' }; w.action(1, { type: 'interact' }); assert.ok(spot); ok = wiresOf(w, `b${o.id}`).length === 1; if (ok) { const b = openStore(w, o); assert.equal(coldBy(w, b), 'gen'); w.broken.add(o.id); step(w); assert.equal(w.wires.length, 0, 'розбили, дріт відпав'); w.broken.delete(o.id); } } } assert.ok(ok);
});
test('Дріт і блок: рецепт, ціна, лут', () => { for (const id of ['cable', 'powerstrip']) { assert.ok(ITEMS[id]); assert.ok(RECIPES[id]); assert.ok(price(id) > 0); } });
