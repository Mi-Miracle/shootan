import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { ZoneMap } from '../src/sim/zone.js';
import { VEHICLES, makeCar, toWorld } from '../src/sim/vehicles.js';
import { ITEMS } from '../src/sim/items.js';
import { ARTS, lookOf } from '../src/sim/paints.js';
import { GUNRACKS, RACKS, rackFits } from '../src/sim/racks.js';
import { BENCHES, benchesAt } from '../src/sim/benches.js';
import { eyeOf } from '../src/sim/household.js';
import { feltTemp } from '../src/sim/survival.js';
import { openSky } from '../src/sim/storm.js';
import { exposure } from '../src/sim/senses.js';
import { CAMPER, TICK } from '../src/sim/config.js';
import { outOf, roomOf, roomPort, roomWord, stoveOf } from '../src/sim/camper.js';

const map = generateWorld(), T0 = map.terrain; T0.height = T0.floor = () => 5; T0.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => [];
const R = roomOf({ type: 'chumak' });
function start(yaw = 0.7) {
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p', { x: 6, z: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; const v = makeCar(w, { type: 'chumak', x: 0, z: 0, yaw }, true); w.vehicles.push(v); run(w, 0.6); const [x, z] = toWorld(v, -0.6, 5.1); Object.assign(p, { x, z, y: map.terrain.height(x, z), grounded: true }); return { w, p, v };
}
const run = (w, sec, I = {}) => { for (let i = 0; i < sec * 60; i++) { w.zombies = w.keep ?? []; w.animals = []; for (const p of w.players.values()) p.input = { ...p.input, mx: 0, mz: 0, jump: false, crouch: false, sprint: false, fire: false, ...I, yaw: I.yaw ?? p.yaw, pitch: I.pitch ?? p.pitch }; w.step(1 / 60); } };
/** Погляд у точку будки (в осях авто, y від землі). */
function aim(p, v, to) { const t = outOf(v, ...to), dx = t[0] - p.x, dy = t[1] - p.y - eyeOf(p), dz = t[2] - p.z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); p.input = { ...p.input, yaw: p.yaw, pitch: p.pitch }; }
const use = (w, hold = false) => w.action('p', { type: 'interact', hold }), mid = (B) => [(B[0] + B[1]) / 2, R.floor + (B[2] + B[3]) / 2, (B[4] + B[5]) / 2];
const enter = (S) => { aim(S.p, S.v, [-0.61, 2.4, 3.7]); use(S.w); use(S.w); assert.ok(S.p.room, 'зайшов'); run(S.w, 0.1); return S; };
/** Стає в проході біля z і дивиться на річ. */
function at(S, id, stand) { const T = R.things[id], W = R.windows[id], c = T ? mid(T.box) : W ? [W.side * R.x, R.floor + (W.y0 + W.y1) / 2, (W.z0 + W.z1) / 2] : id === 'hatch' ? [0, 3.4, R.hatch.z] : [-0.61, 2.4, 3.66]; S.p.room.x = stand?.[0] ?? -0.05; S.p.room.z = stand?.[1] ?? Math.max(0, Math.min(3.2, c[2])); run(S.w, 0.03); aim(S.p, S.v, c); return S.w.findInteract(S.p)?.id; }

test('Чумак: топ, лебідка, власний малюнок, чотири в Зоні в кінці списку', () => {
  const V = VEHICLES.chumak; assert.equal(V.cls, 4); assert.ok(V.remote && V.house && ARTS.milky); const looks = new Set(); for (let uid = 1; uid < 30; uid++) looks.add(lookOf({ type: 'chumak', uid, color: uid * 0.034 % 1 }).art); assert.ok(looks.has('milky'));
  const cars = new ZoneMap().plan.cars.filter((c) => c.z < 11664), l = cars.filter((c) => c.type === 'chumak'); assert.equal(l.length, 4); assert.equal(cars.indexOf(l[3]) - cars.indexOf(l[0]), 3); assert.equal(RACKS.chumak.length, 3); assert.equal(Object.keys(GUNRACKS.chumak).length, 3); for (const [s] of RACKS.chumak) assert.ok(rackFits('chumak', s, ITEMS.woodchest), s);
});
test('Нерухоме в будці не налазить одне на одне, прохід вільний', () => {
  const l = Object.entries(R.things).filter(([, T]) => T.solid || T.store); for (const [a, A] of l) for (const [b, B] of l) if (a < b) assert.ok([0, 2, 4].some((k) => A.box[k + 1] <= B.box[k] + 1e-6 || B.box[k + 1] <= A.box[k] + 1e-6), `${a} і ${b}`); for (const [n, T] of l) assert.ok(T.box[0] >= -R.x - 1e-6 && T.box[1] <= R.x + 1e-6 && T.box[4] >= R.z0 - 1e-6 && T.box[5] <= R.z1 + 1e-6 && T.box[3] <= R.ceil - R.floor, n);
  for (const [n, W] of Object.entries(R.windows)) for (const [t, T] of l) if ((T.box[0] + T.box[1]) / 2 * W.side > 0.3) assert.ok(T.box[5] <= W.z0 + 0.02 || T.box[4] >= W.z1 - 0.02 || T.box[3] <= W.y0 || T.box[2] >= W.y1, `${t} затуляє ${n}`);
});
test('E відчиняє двері, заводить усередину; прохід до ліжка й назад на землю', () => {
  const S = start(), { w, p, v } = S; aim(p, v, [-0.61, 2.4, 3.7]); assert.deepEqual([w.findInteract(p)?.kind, w.findInteract(p)?.id], ['camper', 'door']); use(w); assert.ok(v.open.trunk && !p.room); use(w); assert.ok(p.room && p.vehicle === v.uid); assert.equal(v.driver, null);
  aim(p, v, [-0.1, 2.9, -5]); run(w, 0.5, { mz: 1, mx: 0.4 }); aim(p, v, [0, 2.9, -5]); run(w, 4, { mz: 1 }); assert.ok(p.room.z < 0.1 && p.room.z > R.things.bed.box[5], `${p.room.z}`); assert.ok(p.y - v.y > 1.4); aim(p, v, [0, 2.9, 9]); run(w, 1.4, { mz: 1 }); aim(p, v, [-0.61, 2.9, 4.2]); run(w, 4, { mz: 1 }); assert.ok(!p.room && p.vehicle === null, JSON.stringify(p.room)); run(w, 0.6); assert.ok(p.grounded && p.hp > 95); assert.ok(!Object.keys(v.riders ?? {}).length);
});
test('Зачинені двері не випускають; меблі тверді', () => {
  const S = enter(start()), { w, p, v } = S; at(S, 'door', [-0.2, 3.1]); use(w); assert.ok(!v.open.trunk); aim(p, v, [-0.61, 2.9, 9]); run(w, 2, { mz: 1 }); assert.ok(p.room && p.room.z < R.z1); for (let k = 0; k < 24; k++) { p.yaw = k * 0.9; run(w, 0.4, { mz: 1, yaw: p.yaw }); for (const [n, T] of Object.entries(R.things)) if (T.solid) assert.ok(!(p.room.x > T.box[0] + 0.02 && p.room.x < T.box[1] - 0.02 && p.room.z > T.box[4] + 0.02 && p.room.z < T.box[5] - 0.02), n); }
});
test('Усе в будці під прицілом', () => {
  const S = enter(start()); for (const id of [...Object.keys(R.things), ...Object.keys(R.windows), 'door']) { const stand = { bed: [0.1, 0], winL1: [0.1, 0], winR1: [0, 0], lamp: [0, 1.6], door: [-0.2, 3] }[id]; assert.equal(at(S, id, stand), id, id); assert.ok(roomWord(S.w, S.p, S.w.findInteract(S.p)), id); }
});
test('Сховища, скриня й зброя: лише свої, з рук і в руки', () => {
  const S = enter(start()), { w, p, v } = S; for (const id of ['fridge', 'cup1', 'cup2', 'med']) { at(S, id); w.drainEvents(); use(w); assert.equal(w.drainEvents().find((e) => e.type === 'open')?.uid, v.house.store[id].uid); } const it = w.make('bandage'), F = v.house.store.fridge; p.gear.carry = it; w.action('p', { type: 'put', uid: it.uid, to: { kind: 'cargo', owner: F.uid, x: 0, y: 0 } }); assert.equal(F.cargo[0]?.uid, it.uid);
  const box = p.gear.carry = w.make('woodchest'); assert.equal(at(S, 'rack1'), 'rack1'); use(w); assert.equal(v.att.rack1?.uid, box.uid); use(w, true); assert.equal(p.gear.carry?.uid, box.uid); assert.equal(v.att.rack1, null); use(w); const g = p.gear.carry = w.make('ak'); at(S, 'gun2'); use(w); assert.equal(v.att.gun2?.uid, g.uid); assert.ok(!p.gear.carry); use(w); assert.equal(w.heldItem(p)?.uid, g.uid); assert.equal(v.att.gun2, null);
});
test('Стіл годиться для будь-якої роботи', () => { const S = enter(start()); assert.deepEqual(new Set(benchesAt(S.w, S.p)), new Set(Object.keys(BENCHES))); at(S, 'table'); S.w.drainEvents(); use(S.w); assert.ok(S.w.drainEvents().some((e) => e.type === 'craftdesk')); });
test('Струм: плита, холодильник, обігрівач; генератор п\'є пальне й заряджає', () => {
  const S = enter(start()), { w, p, v } = S, h = v.house; h.power = 0; v.powerAt = 0; run(w, 0.5); at(S, 'heater'); use(w); assert.ok(!h.heat); at(S, 'stove'); use(w); assert.ok(!stoveOf(w, v)?.on); at(S, 'power'); use(w); assert.ok(h.gen); const f0 = v.fuel; run(w, 20); assert.ok(h.power > 0.02 && v.fuel < f0, `${h.power}`); at(S, 'heater'); const c0 = feltTemp(w, p); use(w); assert.ok(h.heat); assert.ok(feltTemp(w, p) > c0 + 8); at(S, 'stove'); use(w); const F = stoveOf(w, v); assert.ok(F.on); run(w, 0.5); assert.ok(F.fuel > 0);
  const pot = p.gear.carry = w.make('pot'); pot.water = 3; pot.dirty = true; use(w); assert.ok(Object.values(F.att).some((q) => q?.uid === pot.uid), JSON.stringify(F.att)); at(S, 'power'); use(w); assert.ok(!h.gen); h.power = 0.01; v.powerAt = 0.001; run(w, 3); assert.equal(h.power, 0); assert.ok(!h.heat); assert.equal(F.fuel > 1, false, 'без струму холоне');
});
test('Умивальник: напитися, набрати, долити чистої', () => {
  const S = enter(start()), { w, p, v } = S, h = v.house; h.water = 5; p.water = 40; at(S, 'sink'); use(w); assert.ok(p.water > 50 && h.water < 5); const c = p.gear.carry = w.make('canteen'); c.water = 0; run(w, 1); at(S, 'sink'); use(w); assert.ok(c.water > 0 && !c.dirty); run(w, 1); const n = h.water, k = c.water; h.water = 0; at(S, 'sink'); use(w); assert.equal(h.water, k); assert.equal(c.water, 0); h.water = 0; run(w, 1); use(w); assert.ok(n >= 0 && h.water === 0);
});
test('Ліжко: лягти, заснути, встати', () => { const S = enter(start()), { w, p } = S; w.time = 23; at(S, 'bed', [0.1, 0]); use(w); assert.ok(p.room.lie); use(w); assert.equal(p.action?.type, 'sleep'); p.action = null; run(w, 0.2, { mz: 1 }); assert.ok(!p.room.lie && p.room.z > R.things.bed.box[5]); });
test('Люк: стати, вилізти на дах, залізти назад', () => {
  const S = enter(start()), { w, p, v } = S; assert.equal(at(S, 'hatch', [0, 1.7]), 'hatch'); use(w); assert.ok(p.room.up && v.house.hatch); run(w, 0.1); assert.ok(p.y + eyeOf(p) > v.y + R.out.y1 + 0.2, 'голова над дахом'); assert.equal(openSky(w, p), 1); run(w, 0.05, { jump: true }); assert.ok(!p.room && p.vehicle === null); run(w, 0.8); assert.ok(Math.abs(p.y - v.y - 3.5) < 0.12, `на даху ${p.y - v.y}`); run(w, 0.4); assert.ok(!v.house.hatch, 'люк зачинився'); aim(p, v, [0, 3.5, 2]); assert.equal(w.findInteract(p)?.id, 'hatch'); use(w); assert.ok(p.room);
});
test('Стрільба: крізь вікно, двері й з люка; стіна й жалюзі не пускають', () => {
  const S = enter(start(0)), { w, p, v } = S; Object.assign(p.room, { x: 0, z: 0.4 }); run(w, 0.05); const e = eyeOf(p) + R.floor, dir = (to) => { const d = [to[0] - p.room.x, to[1] - e, to[2] - p.room.z], l = Math.hypot(...d); return d.map((q) => q / l); }, W = R.windows.winR2, win = dir([R.x + 0.08, R.floor + (W.y0 + W.y1) / 2, 0.43]); assert.ok(!roomPort(v, p, ...win).wait); v.house.shut.winR2 = true; assert.ok(roomPort(v, p, ...win).wait); assert.ok(roomPort(v, p, 0, 0, -1).wait); assert.ok(!roomPort(v, p, ...dir([-0.6, 2.6, 3.72])).wait); p.room.up = true; assert.ok(!roomPort(v, p, 1, 0.1, 0).wait);
  delete p.room.up; delete v.house.shut.winR2; const g = w.make('ak'); g.ammo = 5; g.att.mag = w.make('magak', { ammo: 5 }); p.gear.primary = g; p.held = g.uid; aim(p, v, [R.x + 0.08, R.floor + (W.y0 + W.y1) / 2, 0.43]); w.drainEvents(); run(w, 0.6, { fire: true, raised: true }); assert.ok(w.drainEvents().some((q) => q.type === 'shot'), 'постріл');
});
test('Зомбі знадвору б\'є стіну, а не гравця; крізь відчинені двері дістає; жалюзі ховають', () => {
  const S = enter(start(0)), { w, p, v } = S, hp = p.hp, z = { x: 0, z: 0 }; [z.x, z.z] = toWorld(v, 1.8, 1); w.hurt(p, 20, 'zombie', false, z); assert.equal(p.hp, hp); p.room.z = 3.3; p.room.x = -0.6; [z.x, z.z] = toWorld(v, -0.6, 4.4); w.hurt(p, 20, 'zombie', false, z); assert.ok(p.hp < hp); const e0 = exposure(w, p); delete v.open.trunk; for (const k of Object.keys(R.windows)) v.house.shut[k] = true; assert.ok(exposure(w, p) < e0); assert.ok(openSky(w, p) <= CAMPER.sky + 1e-9);
});
test('Авто їде з пасажиром у будці; збереження пам\'ятає місце', () => {
  const S = enter(start(0)), { w, p, v } = S, q = w.addPlayer('q', { x: 3, z: 0 }); w.enterCar(q, v); assert.equal(v.driver, 'q'); assert.ok(p.room); const x = p.x, z = p.z; v.fuel = 100; for (let i = 0; i < 240; i++) { w.zombies = []; w.animals = []; q.input = { ...q.input, mz: 1, mx: 0 }; w.step(1 / 60); } assert.ok(Math.hypot(p.x - x, p.z - z) > 2, 'поїхав'); const [ox, oy, oz] = outOf(v, p.room.x, R.floor, p.room.z); assert.ok(Math.hypot(p.x - ox, p.y - oy, p.z - oz) < 0.3);
  w.leaveCar(q); const save = JSON.parse(JSON.stringify(w.save())), u = new World({ map, seed: 5 }); u.load(save); const r = u.players.get('p'); assert.ok(r.room && r.vehicle === v.uid); assert.ok(u.vehicles.find((k) => k.uid === v.uid).house.store.fridge);
});
test('Онлайн: друг у будці ходить рівно, водій бачить його, речі з холодильника доходять', async () => {
  const { Host } = await import('../src/net/host.js'), { Replica } = await import('../src/net/replica.js'), I0 = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false }, zone = new ZoneMap(), host = new Host({ map: zone }), W = host.world, wires = []; let now = 0; W.happen.next = 1e9; W.storm.t = 1e9;
  const join = (name) => { const g = {}, post = (fn, s) => wires.push([now + 4, fn, s]); g.c = host.connect((s) => post((q) => g.r.receive(q), s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => post((q) => host.receive(g.c, q), s), who: { name, token: `${name}-token-0123456789` } }); return g; }, all = [join('Оля'), join('Тарас')];
  const go = (sec, f = () => I0) => { for (let i = 0; i < sec / TICK; i++) { now++; while (wires.length && wires[0][0] <= now) { const [, fn, s] = wires.shift(); fn(s); } W.zombies = []; host.step(); all.forEach((g, k) => { g.r.send(f(k, g)); g.r.update(TICK); }); } }; go(0.6); const [a, b] = all, A = W.players.get(a.r.id), B = W.players.get(b.r.id); for (const p of [A, B]) p.cheat = { god: true, ghost: true };
  const v = makeCar(W, { type: 'chumak', x: A.x + 6, z: A.z, yaw: 0 }, true); W.vehicles.push(v); v.open = { trunk: true }; go(0.6); const { goInside } = await import('../src/sim/camper.js'); goInside(W, A, v); W.enterCar(B, v); v.park = false; go(0.5); assert.ok(a.r.me.room, 'у будці'); assert.ok(b.r.world.players.get(a.r.id)?.room, 'друг це бачить'); let off = 0;
  go(1.2, (k) => ({ ...I0, yaw: k ? 0 : -0.35, mz: k ? 0 : 1 })); go(0.5); off = Math.hypot(a.r.me.room.x - A.room.x, a.r.me.room.z - A.room.z); assert.ok(A.room.z < 3 && off < 0.02, `розбіжність ${JSON.stringify([a.r.me.room, A.room, a.r.base.room, a.r.pending.length, v.yaw, a.r.world.vehicles.find((q) => q.uid === v.uid)?.yaw, a.r.me.yaw, A.yaw])}`); const it = W.make('bandage'); A.gear.carry = it; a.r.act({ type: 'put', uid: it.uid, to: { kind: 'cargo', owner: v.house.store.fridge.uid, x: 0, y: 0 } }); go(0.5); assert.equal(b.r.world.vehicles.find((q) => q.uid === v.uid).house.store.fridge.cargo[0]?.uid, it.uid); assert.ok(!a.r.me.gear.carry);
});
