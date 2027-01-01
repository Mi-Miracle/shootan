import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { ZoneMap } from '../src/sim/zone.js';
import { VEHICLES, makeCar, toWorld } from '../src/sim/vehicles.js';
import { ITEMS } from '../src/sim/items.js';
import { eyeOf } from '../src/sim/household.js';
import { openSky } from '../src/sim/storm.js';
import { gifts, lullOf, nestsNear } from '../src/sim/rift.js';
import { value } from '../src/sim/trade.js';
import { APC, TICK } from '../src/sim/config.js';
import { outOf, roomOf, roomWord } from '../src/sim/camper.js';
import { inward, muzzleOf, postEye, shieldOf, wanted } from '../src/sim/apc.js';

const map = generateWorld(), T0 = map.terrain; T0.height = T0.floor = () => 5; T0.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => []; map.col.raycast = (x, y, z, dx, dy, dz, max) => (dy < 0 && (5 - y) / dy < max ? { t: (5 - y) / dy, kind: 'dirt', nx: 0, ny: 1, nz: 0 } : null); map.soft.raycast = () => null;
const run = (w, sec, I = {}) => { for (let i = 0; i < sec * 60; i++) { w.zombies = w.keep ?? []; w.animals = []; for (const p of w.players.values()) p.input = { ...p.input, mx: 0, mz: 0, jump: false, crouch: false, sprint: false, fire: false, ...I, yaw: I.yaw ?? p.yaw, pitch: I.pitch ?? p.pitch }; w.step(1 / 60); } };
function start(type = 'apc', yaw = 0.7) {
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p', { x: 9, z: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; w.loot.clear(); const v = makeCar(w, { type, x: 0, z: 0, yaw }, true); w.vehicles.push(v); run(w, 0.8); const [x, z] = toWorld(v, 0, 5.1); Object.assign(p, { x, z, y: 5, grounded: true }); return { w, p, v, R: roomOf(v) };
}
const look = (p, d) => { const l = Math.hypot(...d); p.yaw = Math.atan2(-d[0], -d[2]); p.pitch = Math.asin(d[1] / l); p.input = { ...p.input, yaw: p.yaw, pitch: p.pitch }; };
const aim = (p, v, to) => { const t = outOf(v, ...to); look(p, [t[0] - p.x, t[1] - p.y - eyeOf(p), t[2] - p.z]); };
const use = (w, hold = false) => w.action('p', { type: 'interact', hold });
const enter = (S) => { aim(S.p, S.v, [0, 1.7, 3.9]); use(S.w); use(S.w); assert.ok(S.p.room, 'зайшов ззаду'); run(S.w, 0.1); return S; };
/** Стає біля речі й дивиться на неї. */
function at(S, id, stand) { const T = S.R.things[id], W = S.R.windows[id], f = S.R.floor, c = T ? [(T.box[0] + T.box[1]) / 2, f + (T.box[2] + T.box[3]) / 2, (T.box[4] + T.box[5]) / 2] : W ? [W.side * S.R.wall, f + (W.y0 + W.y1) / 2, (W.z0 + W.z1) / 2] : id === 'hatch' ? [0, 2.62, S.R.hatch.z] : [0, 1.8, 3.72]; S.p.room.x = stand?.[0] ?? 0; S.p.room.z = stand?.[1] ?? Math.max(-0.1, Math.min(3.2, c[2])); run(S.w, 0.03); aim(S.p, S.v, c); return S.w.findInteract(S.p)?.id; }
const post = (S) => { assert.equal(at(S, 'console', [0, -0.5]), 'console'); use(S.w); assert.ok(S.p.room.post, 'за пультом'); run(S.w, 0.05); return S; };

test('Обидва БТР: топ, брелок, стоять у Зоні після решти авто', () => {
  const cars = new ZoneMap().plan.cars.filter((c) => c.z < 11664); for (const t of ['apc', 'apclab']) { const V = VEHICLES[t]; assert.ok(V.cls === 4 && V.remote && V.armor > 2 && V.mid.length === 2); assert.equal(cars.filter((c) => c.type === t).length, 3, t); } assert.ok(cars.slice(-6).every((c) => c.type.startsWith('apc')));
});
test('Нерухоме у відсіках не налазить одне на одне і не затуляє вікон', () => {
  for (const type of ['apc', 'apclab']) { const R = roomOf({ type }), l = Object.entries(R.things).filter(([, T]) => T.solid || T.store); for (const [a, A] of l) for (const [b, B] of l) if (a < b) assert.ok([0, 2, 4].some((k) => A.box[k + 1] <= B.box[k] + 1e-6 || B.box[k + 1] <= A.box[k] + 1e-6), `${type}: ${a} і ${b}`);
    for (const [n, T] of l) assert.ok(Math.max(-T.box[0], T.box[1]) <= R.wall && T.box[4] >= R.z0 - 1e-6 && T.box[5] <= R.z1 + 1e-6 && T.box[3] <= R.ceil - R.floor, n); for (const [n, W] of Object.entries(R.windows)) for (const [t, T] of l) if ((T.box[0] + T.box[1]) / 2 * W.side > 0.3) assert.ok(T.box[5] <= W.z0 + 0.02 || T.box[4] >= W.z1 - 0.02 || T.box[3] <= W.y0 + 0.02 || T.box[2] >= W.y1, `${type}: ${t} затуляє ${n}`); }
});
for (const type of ['apc', 'apclab']) test(`${type}: усе у відсіку під прицілом і має підказку; прохід вільний`, () => {
  const S = enter(start(type)), { w, p, v, R } = S; for (const id of [...Object.keys(R.things), ...Object.keys(R.windows), 'door', 'hatch']) { const stand = { hatch: [0, 2.3], passL: [0, -0.6], passR: [0, -0.6], console: [0, -0.5], lamp: [0, 2], tubes: [0.1, 2.5] }[id]; assert.equal(at(S, id, stand), id, id); assert.ok(roomWord(w, p, w.findInteract(p)), id); }
  p.room.x = 0; p.room.z = 3.3; aim(p, v, [0, 2.4, -5]); run(w, 3.5, { mz: 1 }); assert.ok(p.room.z < -0.8, `${p.room.z}`);
});
test('Крісла: вісім у десанті, сісти, встати ходою; двоє на одне не сядуть', () => {
  const S = enter(start()), { w, p, R } = S; assert.equal(Object.values(R.things).filter((T) => T.sit).length, 8); at(S, 'sitL2'); use(w); assert.equal(p.room.sit, 'sitL2'); const q = w.addPlayer('q', { x: 9, z: 1 }); q.vehicle = S.v.uid; q.room = { x: 0, z: 1 }; S.v.riders.roomq = 'q'; const c = R.things.sitL2.box; aim(q, S.v, [-0.8, R.floor + 0.6, (c[4] + c[5]) / 2]); w.action('q', { type: 'interact' }); assert.ok(!q.room.sit); run(w, 0.3, { mz: 1 }); assert.ok(!p.room.sit && p.room.x > -0.5);
});
test('З відсіку в кабіну й назад, не виходячи надвір; їде й возить', () => {
  const S = enter(start()), { w, p, v } = S; at(S, 'passL', [-0.3, -0.7]); use(w); assert.equal(v.driver, 'p'); assert.ok(!p.room && p.seat === 'seat'); aim(p, v, [-0.5, 2, -9]); assert.equal(w.findInteract(p).seat, null); p.yaw = p.input.yaw = v.yaw + Math.PI; p.pitch = p.input.pitch = 0; assert.equal(w.findInteract(p).seat, 'room'); use(w); assert.ok(p.room && v.driver === null); at(S, 'passL', [-0.3, -0.7]); use(w); assert.equal(v.driver, 'p');
  v.cut = false; v.park = false; const x = v.x, z = v.z; run(w, 6, { mz: 1 }); assert.ok(Math.hypot(v.x - x, v.z - z) > 15, `проїхав ${Math.hypot(v.x - x, v.z - z)}`); assert.ok(v.susp.length === 8 && v.susp.every((q) => Math.abs(q) < 0.3), JSON.stringify(v.susp)); assert.ok(Math.abs(v.pitch) < 0.1 && Math.abs(v.roll) < 0.05);
});
test('Вісім коліс стоять рівно й на горбі під середніми осями', () => {
  const S = start('apc', 0), { w, v } = S; assert.ok(Math.abs(v.y - 5) < 0.12, `${v.y}`); assert.ok(Math.abs(v.pitch) < 0.01); const keep = T0.height; T0.height = T0.floor = (x, z) => 5 + 0.18 * Math.max(0, 1 - Math.abs(z + 0.95) / 0.8); v.settled = false; v.led = true; run(w, 2); T0.height = T0.floor = keep; assert.ok(v.susp[4] > v.susp[0] + 0.03 && v.susp[5] > v.susp[1] + 0.03, JSON.stringify(v.susp)); assert.ok(Math.abs(v.roll) < 0.01);
});
test('Башта: повертається не вмить, стріляє чергою, жере стрічку, гріється, заряджається', () => {
  const S = post(enter(start())), { w, p, v } = S; const e = postEye(v), t = [e[0] + 40, 6, e[2] + 12]; const yaw0 = v.tur[0]; look(p, [t[0] - e[0], t[1] - e[1], t[2] - e[2]]); run(w, 0.1); assert.ok(Math.abs(v.tur[0] - yaw0) < 0.3, 'довертається'); run(w, 2.5); const W = wanted(v, p.yaw, p.pitch); assert.ok(Math.hypot(v.tur[0] - W[0], v.tur[1] - W[1]) < 0.01); const m = muzzleOf(v), a = Math.atan2(-(m[0] - v.x), -(m[2] - v.z)); assert.ok(Number.isFinite(a));
  const n = v.belt; w.drainEvents(); run(w, 1.5, { fire: true }); const ev = w.drainEvents(), shots = ev.filter((q) => q.type === 'shot' && q.turret === v.uid); assert.ok(shots.length >= 5 && v.belt === n - shots.length, `${shots.length}`); assert.ok(ev.some((q) => q.type === 'boom' && q.kind === 'shell23'), 'розрив'); run(w, 9, { fire: true }); assert.ok(v.boil || v.hot > 0.4); v.belt = 2; v.hot = 0; v.boil = false; run(w, 1.5, { fire: true }); assert.equal(v.belt, 0);
  v.cargo.push(Object.assign(w.make('shell23', 20), { x: 0, y: 0 })); w.action('p', { type: 'reload' }); assert.equal(p.action?.type, 'shells'); run(w, APC.gun.load + 0.5); assert.ok(v.belt >= 20, `${v.belt}`);
});
test('Гармата ранить ціль біля розриву, а своїх у машині ні', () => {
  const S = post(enter(start())), { w, p, v } = S; look(p, [30, -1.6, 0]); run(w, 2.5); w.drainEvents(); run(w, 0.5, { fire: true }); const b = w.drainEvents().find((q) => q.type === 'boom'); assert.ok(b && b.x > v.x + 8, JSON.stringify(b)); assert.equal(p.hp, 100);
});
test('Димова завіса: залп трьох, касети пустіють, заряджають ізсередини', () => {
  const S = post(enter(start())), { w, p, v } = S; w.action('p', { type: 'smoke' }); assert.equal(w.smokes.length, 3); assert.equal(v.tubes, 3); w.action('p', { type: 'smoke' }); assert.equal(v.tubes, 3, 'не частіше'); run(w, 1.5); w.action('p', { type: 'smoke' }); assert.equal(v.tubes, 0); assert.ok(w.smokes.every((s) => Math.hypot(s.x - v.x, s.z - v.z) > 3.5)); use(w); assert.ok(!p.room.post);
  p.gear.carry = null; w.stow(p, w.make('smokecan', 1), true, false); at(S, 'tubes', [0.1, 2.5]); use(w); run(w, 2); assert.ok(v.tubes === 1, `${v.tubes}`);
});
test('Гармата й касети заряджаються з багажника самі, і зі скрині в ньому теж', () => {
  const S = post(enter(start())), { w, p, v } = S, B = w.make('woodchest'); look(p, [30, 0.5, 0]); run(w, 3); B.cargo.push(w.make('shell23', 20)); v.cargo.push(B, w.make('shell23', 20)); v.belt = 1; v.hot = 0; run(w, 1, { fire: true }); assert.equal(p.action?.type, 'shells', 'сама, без нового натискання'); run(w, APC.gun.load + 0.2); assert.ok(v.belt >= 38 && v.belt <= 40, `${v.belt}`); assert.equal(B.cargo.length, 0); assert.ok(!v.cargo.some((i) => i.item === 'shell23'));
  v.tubes = 0; v.cargo.push(w.make('smokecan', 2), w.make('smokered', 2)); w.action('p', { type: 'smoke' }); assert.equal(p.action?.type, 'tube'); run(w, APC.smoke.load * 3 + 0.3); assert.equal(v.tubes, 3); assert.equal(v.cargo.filter((i) => i !== B).reduce((n, i) => n + i.count, 0), 1);
});
/** Ставить машину поруч зі справжнім зсувом зі знахідкою. */
function nearRift() {
  const S = start('apclab', 0), { w, v } = S; w.storm.t = 1e9; const road = map.isRoad; map.isRoad = () => false; try { for (let n = 0; n < 40; n++) { w.storm.n = n; w.riftCache = null; const a = nestsNear(w, 0, 0, 1000, true).flatMap((q) => q.list).find((q) => q.find && !ITEMS[q.find.item].rare); if (!a) continue; w.ticks += lullOf(w, a) + 0.01; w.spent?.clear(); v.y = 5; v.x = a.find.x - 3.4; v.z = a.find.z + 0.2; const [px, pz] = toWorld(v, 0, 5.1); S.p.x = px; S.p.z = pz; run(w, 0.5); return { ...S, a }; } } finally { map.isRoad = road; } return null;
}
test('Маніпулятор бере артефакт зі зсуву, не виходячи: у сейф, довше з живого', () => {
  const S = nearRift(); assert.ok(S, 'є зсув зі знахідкою'); post(enter(S)); const { w, p, v, a } = S; const go = () => { const e = postEye(v); look(p, [a.find.x - e[0], 5 - e[1], a.find.z - e[2]]); }; go(); run(w, 4); assert.ok(p.spot?.ok, JSON.stringify([p.spot, v.arm, inward(v, a.find.x - v.x, 0, a.find.z - v.z)])); const hp = p.hp; run(w, 0.3, { fire: true }); assert.equal(p.action?.type, 'grab'); run(w, 0.2); assert.ok(!p.action, 'відпустив: кинув'); run(w, 0.6); run(w, APC.arm.grab + 1, { fire: true });
  const V = v.house.store.vault; assert.equal(V.cargo.length, 1); assert.equal(V.cargo[0].item, a.find.item); assert.ok(w.riftTaken.has(a.id)); assert.equal(p.hp, hp); run(w, 0.5, { fire: true }); assert.equal(V.cargo.length, 1, 'двічі не бере');
  use(w); assert.ok(!p.room.post && v.arm === null); at(S, 'lab'); use(w); assert.equal(p.action?.type, 'study'); run(w, APC.lab.time + 1); assert.ok(V.cargo[0].studied);
});
test('Сейф лише для артефактів; вивчений шкодить слабше й коштує дорожче', () => {
  const S = enter(start('apclab')), { w, p, v } = S, V = v.house.store.vault; const b = p.gear.carry = w.make('bandage'); at(S, 'vault'); w.action('p', { type: 'put', uid: b.uid, to: { kind: 'cargo', owner: V.uid, x: 0, y: 0 } }); assert.equal(V.cargo.length, 0); const raw = Object.keys(ITEMS).find((k) => ITEMS[k].kind === 'find' && ITEMS[k].raw), f = p.gear.carry = w.make(raw), g = gifts(p).rad, c = value(f); f.studied = true; assert.ok(Math.abs(gifts(p).rad - g / 2) < 1e-6); assert.ok(value(f) > c * 1.5); w.action('p', { type: 'put', uid: f.uid, to: { kind: 'cargo', owner: V.uid, x: 0, y: 0 } }); assert.equal(V.cargo.length, 1);
});
test('Захист: зачинена лабораторія не пускає ні променів, ні заграви; відчинені двері пускають', () => {
  const S = enter(start('apclab')), { w, p, v } = S; delete v.open.trunk; run(w, 0.1); assert.ok(shieldOf(w, p) < 0.1); assert.equal(openSky(w, p), 0); v.open.trunk = true; assert.equal(shieldOf(w, p), 0.5); assert.ok(VEHICLES.apclab.shield < VEHICLES.apc.shield); const C = start('chumak'); C.p.vehicle = C.v.uid; assert.equal(shieldOf(C.w, C.p), 0.5);
});
test('Сіла батарея: пульт мовчить; збереження тримає башту, касети й сейф', () => {
  const S = enter(start()), { w, p, v } = S; v.house.power = 0; v.powerAt = 0; at(S, 'console', [0, -0.5]); use(w); assert.ok(!p.room.post); v.belt = 17; const u = new World({ map, seed: 5 }); u.load(JSON.parse(JSON.stringify(w.save()))); const q = u.vehicles.find((k) => k.uid === v.uid); assert.equal(q.belt, 17); assert.equal(q.susp.length, 8);
});
test('Онлайн: навідник і водій у різних людей, друг бачить башту й постріл', async () => {
  const { Host } = await import('../src/net/host.js'), { Replica } = await import('../src/net/replica.js'), { goInside } = await import('../src/sim/camper.js'), I0 = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false }, host = new Host({ map: new ZoneMap() }), W = host.world, wires = []; let now = 0; W.happen.next = 1e9; W.storm.t = 1e9;
  const join = (name) => { const g = {}, send = (fn, s) => wires.push([now + 4, fn, s]); g.c = host.connect((s) => send((q) => g.r.receive(q), s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => send((q) => host.receive(g.c, q), s), who: { name, token: `${name}-token-0123456789` } }); return g; }, all = [join('Оля'), join('Тарас')], ev = [[], []];
  const go = (sec, f = () => I0) => { for (let i = 0; i < sec / TICK; i++) { now++; while (wires.length && wires[0][0] <= now) { const [, fn, s] = wires.shift(); fn(s); } W.zombies = []; host.step(); all.forEach((g, k) => { g.r.send(f(k, g)); ev[k].push(...(g.r.update(TICK) ?? [])); }); } };
  go(0.6); const [a, b] = all, A = W.players.get(a.r.id), B = W.players.get(b.r.id); for (const p of [A, B]) { p.cheat = { god: true, ghost: true }; p.haven = null; } const [X, Z] = [A.x + 700, A.z - 900]; for (const p of [A, B]) Object.assign(p, { x: X + 6, z: Z, y: W.map.terrain.height(X + 6, Z) });
  const v = makeCar(W, { type: 'apc', x: X, z: Z, yaw: 0 }, true); W.vehicles.push(v); go(0.6); goInside(W, A, v); W.enterCar(B, v); A.room = { x: -0.2, z: -0.62, post: true }; go(0.6); assert.ok(a.r.me.room?.post); go(3, (k) => ({ ...I0, yaw: k ? 0 : 1, pitch: k ? 0 : 0.3, fire: !k })); const q = b.r.world.vehicles.find((c) => c.uid === v.uid); assert.ok(Math.abs(q.tur[0] - v.tur[0]) < 0.05 && Math.abs(v.tur[0] - 1) < 0.15, JSON.stringify([q.tur, v.tur])); assert.ok(ev[1].some((e) => e.type === 'shot' && e.turret === v.uid));
});
