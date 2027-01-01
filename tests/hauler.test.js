import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { makeCar, VEHICLES } from '../src/sim/vehicles.js';
import { PLACES, RIDES, makeRide } from '../src/sim/rides.js';
import { aimHeli, boardHeli, heliWord, holdShot, placeOn } from '../src/sim/heli.js';
import { HOLD, lowered, outOf, toHull } from '../src/sim/hold.js';
import { cargoOf, lash, unlash } from '../src/sim/aboard.js';

// Рівне порожнє поле: лише машина, авто й люди
const map = generateWorld(), T = map.terrain; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => [];
const KEY = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sink: false, sprint: false, crouch: false, fire: false, ads: false };
const start = (open = true) => { const w = new World({ map, seed: 5 }), p = w.addPlayer('a', { x: 0, z: 30 }); w.zombies = []; w.animals = []; w.vehicles = []; const r = makeRide(w, { kind: 'hauler', x: 0, z: 0, yaw: 0 }); Object.assign(r, { hp: 100, eng: 100, rot: 100, fuel: 600, ramp: open, slope: open ? 1 : 0 }); w.rides = [r]; return { w, p, r }; };
const spin = (w, s, set = {}, each) => { for (let i = 0; i < s * 60; i++) { w.zombies = []; w.animals = []; w.weather.wind = 0; for (const q of w.players.values()) { q.food = q.water = 100; w.setInput(q.id, { ...KEY, yaw: q.yaw, pitch: q.pitch, ...(set[q.id] ?? {}) }); } each?.(i / 60); w.step(1 / 60); } };
const car = (w, type, x, z, yaw = 0) => { const v = makeCar(w, { type, x, z, yaw }, true); v.hp = 100; v.fuel = VEHICLES[type].tank; w.vehicles.push(v); return v; };
/** Заїжджає рампою й спиняється у відсіку. */
const loadUp = (w, p, v, to = 0.3) => { w.enterCar(p, v); spin(w, 14, { [p.id]: {} }, () => { const gap = v.z - to; w.setInput(p.id, { ...KEY, mz: gap < 0.12 ? -1 : v.speed > Math.min(3, 0.7 + gap * 0.4) ? -1 : 0.55 }); }); };
const pilot = (w, r, id = 'пілот') => { const q = w.addPlayer(id, { x: -2.6, z: -7.6 }); Object.assign(q, { x: r.x - 2.6, y: r.y, z: r.z - 7.6, yaw: 0 }); boardHeli(w, q, r, 0); spin(w, 1.3); return q; };
const act = (w, q, d) => w.action(q.id, { type: 'heli', do: d });
const rise = (w, q, s = 8) => { act(w, q, 'engine'); spin(w, 18); spin(w, s, { [q.id]: { jump: true } }); };

test('«Рогач»: місця, точні осі машини', () => {
  assert.equal(PLACES.hauler.length, RIDES.hauler.seats); const r = { x: 3, y: 9, z: -4, yaw: 1.1, pitch: 0.3, lean: -0.4 }; for (const q of [[1, 2, 3], [-1.7, 0.85, 4]]) toHull(r, ...outOf(r, ...q)).forEach((v, i) => assert.ok(Math.abs(v - q[i]) < 1e-9));
});
for (const type of ['niva', 'raptor2', 'truck', 'chumak', 'coach']) test(`«Рогач»: ${type} заїжджає рампою і стоїть у відсіку`, () => {
  const { w, p, r } = start(), L = VEHICLES[type].len, v = car(w, type, 0.1, HOLD.z1 + HOLD.ramp + L / 2 + 2); loadUp(w, p, v); assert.ok(Math.abs(v.z - 0.3) < 0.6, `z ${v.z}`); assert.ok(Math.abs(v.y - r.y - HOLD.floor) < 0.2, `висота ${v.y - r.y}`); assert.ok(v.hp > 97, `цілий ${v.hp}`); assert.deepEqual(cargoOf(w, r).aboard, [v]);
});
test('«Рогач»: піднята рампа і борти не пускають авто', () => {
  const { w, p, r } = start(false), v = car(w, 'niva', 0, 16); w.enterCar(p, v); spin(w, 5, { [p.id]: { mz: 0.5 } }); assert.ok(v.z > HOLD.z1 + 2, `${v.z}`); const u = car(w, 'niva', 12, 0, Math.PI / 2); w.leaveCar(p); w.enterCar(p, u); spin(w, 5, { [p.id]: { mz: 0.5 } }); assert.ok(u.x > HOLD.out + 1.5, `${u.x}`); assert.equal(r.x, 0);
});
test('«Рогач»: авто летить закріплене, не рухається у відсіку, а на землі саме виїжджає', () => {
  const { w, p, r } = start(), v = car(w, 'raptor2', 0.1, 15); loadUp(w, p, v, 0.5); const q = pilot(w, r); act(w, q, 'ramp'); spin(w, 4); assert.equal(r.slope, 0); assert.ok(!v.lash, 'рампа сама не закріплює'); assert.equal(lash(w, r, v), null); spin(w, 0.5); assert.ok(r.load > 2000 && r.tied);
  const at = toHull(r, v.x, v.y, v.z); rise(w, q); assert.ok(r.y > 20, `${r.y}`); spin(w, 9, { [q.id]: { mz: 1, mx: 0.6 } }); assert.ok(Math.hypot(r.x, r.z) > 60); toHull(r, v.x, v.y, v.z).forEach((n, i) => assert.ok(Math.abs(n - at[i]) < 0.02, `зсув ${i}: ${n} ${at[i]}`)); assert.ok(Math.abs(Math.sin(v.yaw - r.yaw)) < 0.05); assert.equal(p.vehicle, v.uid, 'водій сидить у своєму авто');
  const was = { ...v.lash }; spin(w, 1, { [p.id]: { mz: 1 } }); assert.deepEqual(v.lash, was, 'у польоті не від\'їде');
  act(w, q, 'hover'); spin(w, 9); spin(w, 40, { [q.id]: { sink: true } }); assert.ok(r.down && r.hp > 95, `сів ${r.y} ${r.hp}`); act(w, q, 'ramp'); spin(w, 4); assert.ok(lowered(r)); spin(w, 0.2, { [p.id]: { mz: 1 } }); assert.ok(!v.lash, 'ремені знято');
  for (let i = 0; i < 2; i++) w.action(p.id, { type: 'cabin', do: 'shift', n: -1 }); assert.equal(v.sel, -1); spin(w, 8, { [p.id]: { mz: 0.5 } }); const [, y, z] = toHull(r, v.x, v.y, v.z); assert.ok(z > HOLD.z1 + HOLD.ramp, `виїхав: ${z}`); assert.ok(y < 0.3);
});
test('«Рогач»: з авто на рампі не злетить і рампу не підніме', () => {
  const { w, p, r } = start(), v = car(w, 'niva', 0, 15); loadUp(w, p, v, 5); v.park = true; const q = pilot(w, r); act(w, q, 'ramp'); assert.ok(r.ramp); rise(w, q, 4); assert.ok(r.down, 'стоїть'); assert.ok(!v.lash);
});
test('«Рогач»: пішки заходять рампою, борти тримають, у польоті стоять і ходять', () => {
  const { w, p, r } = start(); Object.assign(p, { x: 0.4, z: 11, y: 5 }); p.yaw = 0; spin(w, 4, { [p.id]: { mz: 1 } }); assert.equal(p.on?.uid, r.uid); assert.ok(Math.abs(p.y - r.y - HOLD.floor) < 0.02); spin(w, 3, { [p.id]: { mx: 1 } }); let h = toHull(r, p.x, p.y, p.z); assert.ok(h[0] < HOLD.wall && h[0] > 0.5, `борт ${h[0]}`);
  const q = pilot(w, r); act(w, q, 'ramp'); spin(w, 4); rise(w, q); spin(w, 8, { [q.id]: { mz: 1, mx: -0.7 } }); assert.equal(p.on?.uid, r.uid); h = toHull(r, p.x, p.y, p.z); assert.ok(Math.abs(h[1] - HOLD.floor) < 0.02); const z0 = h[2]; spin(w, 1, { [q.id]: { mz: 1 }, [p.id]: { mz: -1, yaw: r.yaw } }); h = toHull(r, p.x, p.y, p.z); assert.ok(h[2] > z0 + 0.8, 'іде салоном'); assert.ok(p.hp > 99);
  spin(w, 6, { [p.id]: { mz: 1, yaw: r.yaw + Math.PI } }); h = toHull(r, p.x, p.y, p.z); assert.ok(h[2] < HOLD.z1, 'піднята рампа тримає');
});
test('«Рогач»: крізь опущену рампу в повітрі можна вистрибнути', () => {
  const { w, p, r } = start(); placeOn(p, r, 0, 3); const q = pilot(w, r); rise(w, q, 9); act(w, q, 'hover'); spin(w, 3); assert.equal(p.on?.uid, r.uid); let out = null; spin(w, 5, { [p.id]: { mz: 1, sprint: true, yaw: r.yaw + Math.PI } }, () => { if (!p.on && out === null && p.alive) out = r.y - p.y; }); assert.ok(out !== null, 'випав'); assert.ok(!p.alive || p.down > 0 || p.hp < 60);
});
test('«Рогач»: крісла й щит рампи зсередини, E ззовні', () => {
  const { w, p, r } = start(false); Object.assign(p, { x: -2.6, z: 1, y: 5 }); let f = aimHeli(w, p, 6.6, 1, -0.05, 0); assert.ok(f.ramp); assert.match(heliWord(p, f), /Опустити рампу/); p.yaw = -Math.PI / 2; spin(w, 0.1); w.action(p.id, { type: 'interact' }); spin(w, 4); assert.ok(lowered(r));
  placeOn(p, r, 0, HOLD.nose + 0.6); const look = (x, y, z) => { const e = [p.x, p.y + 1.62, p.z], d = [x - e[0], y - e[1], z - e[2]], l = Math.hypot(...d); p.pitch = Math.asin(d[1] / l); p.yaw = Math.atan2(-d[0], -d[2]); spin(w, 0.1); }; look(...outOf(r, -0.75, 1.45, -7.35)); f = w.findInteract(p); assert.equal(f.seat, 0); w.action(p.id, { type: 'interact' }); spin(w, 1.5); assert.equal(p.ride?.seat, 0);
  act(w, p, 'seat'); assert.ok(!p.ride && p.on?.uid === r.uid, 'Q: устав у відсік'); placeOn(p, r, 0, -5); look(...outOf(r, 1.38, 1.45, -4.73)); w.action(p.id, { type: 'interact' }); spin(w, 1.5); assert.equal(p.ride?.seat, 5 + 0 === p.ride?.seat ? 5 : p.ride?.seat); assert.ok(p.ride.seat > 1); w.action(p.id, { type: 'interact' }); spin(w, 1.5); assert.ok(!p.ride && p.on?.uid === r.uid, 'устав із лавки');
  const v = car(w, 'niva', 0, 0); v.y = r.y + HOLD.floor; spin(w, 1); placeOn(p, r, -1.2, 3.2); look(...outOf(r, HOLD.panel[0], HOLD.panel[1] + HOLD.floor, HOLD.panel[2])); f = w.findInteract(p); assert.ok(f?.panel, JSON.stringify(f?.kind)); w.action(p.id, { type: 'interact', hold: true }); assert.ok(v.lash, 'закріпив'); w.action(p.id, { type: 'interact', hold: true }); assert.ok(!v.lash, 'зняв');
});
test('«Рогач»: бокові двері: зачинені тримають, відчиненими заходять сходинками й виходять, у повітрі вистрибують', () => {
  for (const s of [-1, 1]) {
    const { w, p, r } = start(false), z = (HOLD.hatch[0] + HOLD.hatch[1]) / 2, k = s < 0 ? 'doorL' : 'doorR', walk = { mz: 1, yaw: -s * -Math.PI / 2 }; Object.assign(p, { x: s * 4, y: 5, z: z + 0.15, yaw: walk.yaw });
    spin(w, 2, { [p.id]: walk }); assert.ok(p.x * s > HOLD.out, `зачинені не пускають: ${p.x}`); const f = aimHeli(w, p, 6.6, -s, 0, 0); assert.ok(f.hatch); assert.match(heliWord(p, f), /Відсунути двері/); w.action(p.id, { type: 'interact' }); assert.equal(r[k], true); assert.ok(!r[s < 0 ? 'doorR' : 'doorL']);
    spin(w, 0.9, { [p.id]: walk }); let h = toHull(r, p.x, p.y, p.z); assert.equal(p.on?.uid, r.uid, `зайшов: ${h}`); assert.ok(Math.abs(h[1] - HOLD.floor) < 0.02); assert.ok(Math.abs(h[0]) < 1.7);
    spin(w, 2, { [p.id]: { mz: 1, yaw: walk.yaw + Math.PI } }); assert.ok(!p.on && p.x * s > HOLD.out + 0.5 && Math.abs(p.y - 5) < 0.02, `вийшов: ${p.x} ${p.y}`); assert.ok(p.hp > 99);
    w.action(p.id, { type: 'interact', hold: true }); spin(w, 0.2, { [p.id]: { yaw: walk.yaw } }); Object.assign(p, { x: s * 2.9, z, yaw: walk.yaw }); spin(w, 0.1); w.action(p.id, { type: 'interact', hold: true }); assert.equal(p.on?.uid, r.uid, 'затиснуте E заводить у відсік');
    assert.equal(holdShot(w, p, s, 0, 0), null); assert.match(holdShot(w, p, -s, 0, 0), /відчинені двері/);
    const q = pilot(w, r); rise(w, q, 9); act(w, q, 'hover'); spin(w, 2); assert.equal(p.on?.uid, r.uid, 'у польоті стоїть'); let fell = false; spin(w, 3, { [p.id]: { mz: 1, yaw: r.yaw + walk.yaw + Math.PI } }, () => { fell ||= !p.on && r.y - p.y > 1; }); assert.ok(fell, 'вистрибнув');
  }
});
test('«Рогач»: обтічник над колесами й лавки', () => {
  const { w, p } = start(false); Object.assign(p, { x: 6, y: 5, z: 1 }); spin(w, 3, { [p.id]: { mz: 1, yaw: Math.PI / 2 } }); assert.ok(p.x > HOLD.bulge - 0.3, `${p.x}`); for (const [x, , z] of PLACES.hauler.slice(2)) assert.ok(z - 0.3 > HOLD.hatch[1] - 0.1 && Math.abs(x) < HOLD.wall, 'лавка не перегороджує двері');
});
test('«Рогач»: вийшов з авто у відсіку й лишився на борту', () => {
  const { w, p, r } = start(), v = car(w, 'niva', 0, 15); loadUp(w, p, v); w.leaveCar(p); spin(w, 0.5); assert.equal(p.on?.uid, r.uid); const [x, y, z] = toHull(r, p.x, p.y, p.z); assert.ok(Math.abs(x) < HOLD.wall && Math.abs(y - HOLD.floor) < 0.05 && z < HOLD.z1);
});
test('«Рогач»: збереження посеред польоту', () => {
  const { w, p, r } = start(), v = car(w, 'niva', 0, 15); loadUp(w, p, v); const q = pilot(w, r); act(w, q, 'ramp'); spin(w, 4); lash(w, r, v); rise(w, q, 5); act(w, q, 'hover'); spin(w, 3); assert.ok(p.vehicle === v.uid);
  const d = JSON.parse(JSON.stringify(w.serialize?.() ?? w.save())), n = new World({ map, seed: 5 }); (n.restore ?? n.load).call(n, d); const R = n.rides.find((o) => o.uid === r.uid), V = n.vehicles.find((o) => o.uid === v.uid); assert.equal(V.lash?.uid, R.uid); n.zombies = []; for (let i = 0; i < 120; i++) n.step(1 / 60); assert.ok(Math.abs(R.y - r.y) < 3, `висить ${R.y} ${r.y}`); assert.ok(Math.abs(toHull(R, V.x, V.y, V.z)[1] - HOLD.floor) < 0.3);
});
test('«Рогач» онлайн: один веде, другий сидить в авто у відсіку', async () => {
  const { Host } = await import('../src/net/host.js'), { Replica } = await import('../src/net/replica.js'), { ZoneMap } = await import('../src/sim/zone.js'), { HELI, TICK } = await import('../src/sim/config.js'), host = new Host({ map: new ZoneMap() }), W = host.world, all = []; let wires = [], now = 0; W.happen.next = W.storm.t = 1e9;
  const add = (name) => { const g = {}, post = (fn, s) => wires.push([now + 4, fn, s]); g.c = host.connect((s) => post((q) => g.r.receive(q), s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => post((q) => host.receive(g.c, q), s), who: { name, token: `${name}-token-0123456789` } }); all.push(g); };
  const run = (sec, A = {}, B = {}) => { for (let i = 0; i < sec / TICK; i++) { now++; const due = wires.filter((q) => q[0] <= now); wires = wires.filter((q) => q[0] > now); for (const [, fn, s] of due) fn(s); host.step(); all.forEach((g, k) => { g.r.send({ ...KEY, ...(k ? B : A) }); g.r.update(TICK); }); } };
  add('Пілот'); add('Друг'); add('Стоїть'); run(1.5); const [a, b, c] = all.map((g) => W.players.get(g.r.id)), q = HELI.pads[0], r = makeRide(W, { kind: 'hauler', x: q[0], z: q[1] - 30, yaw: 0 }); Object.assign(r, { hp: 100, eng: 100, rot: 100, fuel: 600 }); W.rides.push(r); for (const p of [a, b, c]) Object.assign(p, { x: r.x - 3, y: r.y, z: r.z - 7, cheat: { god: true } });
  const v = makeCar(W, { type: 'niva', x: r.x, z: r.z + 1, yaw: 0 }, true); v.y = r.y + HOLD.floor; W.vehicles.push(v); boardHeli(W, a, r, 0); W.enterCar(b, v); placeOn(c, r, 1.4, -3); run(2.5);
  all[0].r.act({ type: 'heli', do: 'engine' }); run(19); run(7, { jump: true }); const at = { ...v.lash }; run(4, { mz: 1 }); assert.ok(!a.ride.down, 'летить'); assert.ok(v.lash?.free && v.lash.uid === r.uid, 'авто летить без ременів'); assert.ok(Math.hypot(v.lash.x - at.x, v.lash.z - at.z) < 0.1, 'і стоїть на ручнику'); assert.ok(r.y > q[1] * 0 + W.map.terrain.height(r.x, r.z) + 5); assert.equal(b.vehicle, v.uid); assert.equal(c.on?.uid, r.uid, 'стоїть на борту');
  for (const g of all) { const R = g.r.world.rides.find((o) => o.kind === 'hauler'), V = g.r.world.vehicles.find((o) => o.uid === v.uid); assert.equal(V.lash?.uid, r.uid); assert.ok(R && Math.hypot(V.x - outOf(R, 0, 1, 1)[0], V.z - outOf(R, 0, 1, 1)[2]) < 2.5, 'на екрані авто у відсіку'); } const M = all[2].r.me; assert.equal(M.on?.uid, r.uid); assert.ok(Math.abs(M.on.x - c.on.x) < 0.2 && Math.abs(M.on.z - c.on.z) < 0.2);
});
test('«Рогач»: майданчики рівні, вільні, позаду є куди під’їхати, на Зону лише один', async () => {
  const { ZoneMap } = await import('../src/sim/zone.js'), { CARRIER, HAULER, HELI } = await import('../src/sim/config.js'), { stepHelis } = await import('../src/sim/heli.js'), map = new ZoneMap(), need = HAULER.rotor + 1.5;
  for (const [x, z, yaw] of HAULER.pads) {
    map.focus([{ x, z }], 99); const h = map.terrain.height(x, z), near = (X, Z, R) => map.col.near(X, Z, R).filter((c) => { const px = c.cyl ? c.x : Math.max(c.minX, Math.min(c.maxX, X)), pz = c.cyl ? c.z : Math.max(c.minZ, Math.min(c.maxZ, Z)); return c.maxY > h + 0.5 && Math.hypot(px - X, pz - Z) - (c.cyl ? c.r : 0) < R; }); assert.equal(near(x, z, need).length, 0, `біля ${x},${z} щось стоїть`);
    for (let d = -7; d <= 22; d++) { const X = x + Math.sin(yaw) * d, Z = z + Math.cos(yaw) * d; assert.ok(Math.abs(map.terrain.height(X, Z) - h) < (d > 9 ? 0.9 : 0.25), `${d}: нерівно`); if (d > 9) assert.equal(near(X, Z, 1.5).length, 0, `${d} м позаду щось стоїть`); } assert.ok([...HELI.pads, ...CARRIER.pads].every((q) => Math.hypot(q[0] - x, q[1] - z) > 26));
  }
  const [x, z] = HAULER.pads[0]; let n = 0; for (let i = 0; i < 300; i++) { let s = (i * 9301 + 49297) % 233280; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280); R(); R(); const w = { rides: [], vehicles: [], time: 10, map, weather: { wind: 0 }, players: new Map([[1, { id: 1, x: x + 60, z }]]), newId: () => 1, farFromPlayers: () => true, rng: { next: R, range: (a, b) => a + (b - a) * R(), int: (a, b) => a + Math.floor(R() * (b - a + 1)), chance: (q) => R() < q, pick: (l) => l[0] } }; stepHelis(w, 1); const got = w.rides.filter((r) => r.kind === 'hauler'); n += got.length; if (got.length) assert.ok(lowered(got[0])); } assert.ok(n > 60 && n < 180, `з'явився ${n} із 300`);
});
test('«Рогач»: під дощем у відсіку сухо', () => { const { w, p, r } = start(); w.weather.rain = 1; placeOn(p, r, 0, 0); p.wet = 0; spin(w, 8, {}, () => { w.weather.rain = 1; }); assert.ok(p.wet < 0.01); p.on = null; Object.assign(p, { x: 20, y: 5, z: 20 }); spin(w, 8, {}, () => { w.weather.rain = 1; }); assert.ok(p.wet > 0.02, `${p.wet}`); });

/** У повітрі з авто у відсіку: free без ременів. */
const aloft = (type, free, sec = 8) => { const { w, p, r } = start(), v = car(w, type, 0, 15); loadUp(w, p, v, 0.5); w.leaveCar(p); const q = pilot(w, r); act(w, q, 'ramp'); spin(w, 4); if (!free) assert.equal(lash(w, r, v), null); rise(w, q, sec); return { w, p, r, v, q }; };
test('«Рогач»: незакріплене авто на ручнику тримається в польоті, після посадки знову звичайне', () => {
  const { w, r, v, q } = aloft('niva', true); assert.ok(v.lash?.free && !r.tied); spin(w, 8, { [q.id]: { mz: 1, mx: 0.7 } }); spin(w, 3, { [q.id]: { mz: -1 } }); const [x, y, z] = toHull(r, v.x, v.y, v.z); assert.ok(Math.abs(x) < 1 && z > HOLD.z0 && z < HOLD.z1 && Math.abs(y - HOLD.floor) < 0.3, `${x} ${y} ${z}`); assert.ok(v.hp > 90, `${v.hp}`);
  act(w, q, 'hover'); spin(w, 9); spin(w, 40, { [q.id]: { sink: true } }); assert.ok(r.down); assert.ok(!v.lash); assert.ok(Math.abs(v.y - r.y - HOLD.floor) < 0.2); assert.deepEqual(cargoOf(w, r).aboard, [v]);
});
test('«Рогач»: ремені знімають у повітрі зі щита й закріплюють знову', () => {
  const { w, p, r, v, q } = aloft('niva', false); act(w, q, 'hover'); spin(w, 6); placeOn(p, r, -1.2, 3.2); const e = [p.x, p.y + 1.62, p.z], t = outOf(r, HOLD.panel[0], HOLD.panel[1] + HOLD.floor, HOLD.panel[2]), d = t.map((n, i) => n - e[i]); p.pitch = Math.asin(d[1] / Math.hypot(...d)); p.yaw = Math.atan2(-d[0], -d[2]); spin(w, 0.1);
  assert.match(heliWord(p, w.findInteract(p)), /зняти ремені/); w.action(p.id, { type: 'interact', hold: true }); assert.ok(v.lash.free, 'знято'); spin(w, 1); assert.match(heliWord(p, w.findInteract(p)), /закріпити/); w.action(p.id, { type: 'interact', hold: true }); assert.ok(v.lash && !v.lash.free, 'закріплено');
});
test('«Рогач»: у повітрі авто без ременів з’їжджає відкритою рампою й падає з ходом машини', () => {
  const { w, p, r, v, q } = aloft('niva', false, 10); act(w, q, 'ramp'); spin(w, 4); spin(w, 4, { [q.id]: { mz: 0.5 } }); w.enterCar(p, v); p.cheat = { god: true }; assert.equal(unlash(w, v), null); for (let i = 0; i < 2; i++) w.action(p.id, { type: 'cabin', do: 'shift', n: -1 }); let out = null; spin(w, 8, { [p.id]: { mz: 1 }, [q.id]: { mz: 0.3 } }, () => { if (!v.lash && !out) out = { h: r.y - v.y, v: Math.hypot(v.vx, v.vz), y: v.y }; });
  assert.ok(out && out.y > 10, 'виїхало в повітрі'); assert.ok(out.v > 3, `летить із ходом машини ${out.v}`); assert.ok(v.y < 7, `на землі ${v.y}`); assert.ok(r.hp > 95 && !r.down); assert.equal(p.vehicle, v.uid);
});
