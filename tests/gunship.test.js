import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { CARRIER, GUNSHIP, HAULER, HELI, ROCKETS } from '../src/sim/config.js';
import { PLACES, RIDES, makeRide } from '../src/sim/rides.js';
import { STAND, aimHeli, boardHeli, heliPort, mounted, outOf, stepHelis } from '../src/sim/heli.js';
import { SALON } from '../src/sim/salon.js';
import { bearing, landing } from '../src/sim/rockets.js';

const KEY = { mx: 0, mz: 0, yaw: 0, pitch: 0 }, S0 = SALON.gunship;
/** Рівне поле, «Ґедзь» посередині, гравець на місці seat. */
function crew(seat = 0, kind = 'gunship') {
  const w = new World({ seed: 7 }), p = w.addPlayer('я'); w.zombies.length = w.animals.length = w.vehicles.length = 0; w.cheats = true; w.weather.wind = 0;
  let at = [0, 0]; for (let i = 0; i < 4000; i++) { const x = (i % 63) * 4 - 126, z = Math.floor(i / 63) * 4 - 126; if (w.map.terrain.height(x, z) > 1 && !w.map.col.near(x, z, 13).length && Math.abs(w.map.terrain.height(x + 2, z) - w.map.terrain.height(x - 2, z)) < 0.3) { at = [x, z]; break; } }
  const r = makeRide(w, { kind, x: at[0], z: at[1], yaw: 0 }); Object.assign(r, { hp: 100, eng: 100, rot: 100, fuel: 100, beltL: 200, beltR: 200, rockL: 0, rockR: 0 }); r.cargo = []; w.rides.push(r); join({ w, r }, p, seat); return { w, p, r };
}
const join = ({ w, r }, p, seat) => { Object.assign(p, { x: r.x + (seat % 2 ? 1.9 : -1.9), y: r.y, z: r.z }); boardHeli(w, p, r, seat); spin({ w, p }, 1.3); return p; };
function spin({ w, p }, s, keys = {}, each) { for (let i = 0; i < s * 60; i++) { w.weather.wind = 0; p.food = p.water = 100; w.setInput(p.id, { ...KEY, yaw: p.yaw, pitch: p.pitch, ...keys }); w.step(1 / 60); each?.(); } }
const climb = (c, s = 6) => { c.w.action(c.p.id, { type: 'heli', do: 'engine' }); spin(c, 11.5); spin(c, s, { jump: true }); };
const local = (r, p) => { const dx = p.x - r.x, dz = p.z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw); return [dx * c - dz * s, dx * s + dz * c]; };

test('«Ґедзь»: швидший і моторніший за «Хрущ», дванадцять різних місць', () => {
  const run = (kind) => { const c = crew(0, kind); climb(c, 5); const a = c.p.ride.yaw; spin(c, 1.5, { mx: 1 }); const turn = a - c.p.ride.yaw; spin(c, 14, { mz: 1, jump: true }); return { turn, v: c.p.ride.v }; }, C = run('carrier'), G = run('gunship');
  assert.ok(G.v > C.v, `хід ${G.v} проти ${C.v}`); assert.ok(G.turn > C.turn, `поворот ${G.turn} проти ${C.turn}`); assert.equal(PLACES.gunship.length, RIDES.gunship.seats); assert.equal(new Set(PLACES.gunship.map(String)).size, 12);
});
test('«Ґедзь»: крізь розсувні двері заходять, ходять між кріслами й виходять', () => {
  const { w, p, r } = crew(0); w.action(p.id, { type: 'interact', hold: true }); spin({ w, p }, 1.3); assert.ok(!p.ride, 'пілот виходить крізь ті самі двері'); const mid = (S0.exit[-1][0] + S0.exit[-1][1]) / 2; r.doorL = false; Object.assign(p, { x: r.x - 2.1, z: r.z + mid, y: r.y }); p.yaw = -Math.PI / 2; p.pitch = -0.05; w.setInput(p.id, { ...KEY, yaw: p.yaw, pitch: p.pitch }); assert.ok(aimHeli(w, p, p.y + 1.6, 1, -0.05, 0));
  w.action(p.id, { type: 'interact' }); assert.ok(r.doorL && !p.ride, 'коротке E лише відсуває двері'); w.action(p.id, { type: 'interact', hold: true }); assert.equal(p.ride?.seat, STAND); spin({ w, p }, 1.3);
  for (const keys of [{ mz: 1 }, { mx: 1 }, { mz: -1 }]) { spin({ w, p }, 3, { ...keys, yaw: 0 }); const [x, z] = local(r, p); assert.ok(Math.abs(x) <= S0.wide(z) + 0.02 && z >= S0.z0 - 0.01 && z <= S0.z1 + 0.01, `${x} ${z}`); } assert.ok(local(r, p)[1] > 1.5, 'прохід іде до задньої стінки');
  p.ride.wx = -0.6; p.ride.wz = mid; spin({ w, p }, 1.5, { mx: -1, yaw: 0 }); assert.ok(!p.ride, 'крізь відчинені двері виходить на землю');
});
test('«Ґедзь»: кулемет висувається за дверима, ховається з ними й до того не стріляє', () => {
  const c = crew(3), { w, p, r } = c; p.yaw = -Math.PI / 2; p.pitch = -0.1; assert.equal(mounted(p), 1); spin(c, 0.5, { fire: true }); assert.equal(r.beltR, 200, 'зачинені двері'); spin(c, 0.1); w.action(p.id, { type: 'interact' }); assert.ok(r.doorR); spin(c, S0.arms * 0.6, { fire: true }); assert.ok(r.armR > 0.3 && r.armR < 1); assert.equal(r.beltR, 200, 'ще висувається');
  spin(c, S0.arms); assert.equal(r.armR, 1); const seen = []; spin(c, 1, { fire: true }, () => seen.push(...w.events.filter((e) => e.type === 'shot' && e.mount))); assert.ok(200 - r.beltR >= 9, `${r.beltR}`); const [x, , z] = outOf(r, ...S0.gun[1]); assert.ok(seen.length && seen.every((e) => e.x > x + 0.5 && Math.abs(e.z - z) < 0.2), 'куля летить із дула назовні');
  w.action(p.id, { type: 'interact' }); assert.ok(!r.doorR); spin(c, S0.arms + 0.3); assert.equal(r.armR, 0, 'сховався'); const d = crew(STAND); Object.assign(d.p.ride, { wx: 0, wz: -1.1 }); assert.match(heliPort(d.w, d.p, 1, 0, 0).wait, /відсунь/);
});
test('«Ґедзь»: ракети заряджають на землі з багажника, зі скрині й з речей', () => {
  const c = crew(0), { w, p, r } = c, box = w.make('woodchest'); w.action(p.id, { type: 'heli', do: 'ramp' }); assert.ok(!p.action, 'нема чого заряджати'); box.cargo.push(w.make('airrocket', 4)); r.cargo.push(w.make('airrocket', 3), box); w.action(p.id, { type: 'heli', do: 'ramp' }); assert.equal(p.action?.type, 'pods'); spin(c, 1.5 + 7 * ROCKETS.load + 0.3);
  assert.equal(r.rockL + r.rockR, 7); assert.ok(Math.abs(r.rockL - r.rockR) <= 1); assert.ok(!r.cargo.some((q) => q.item === 'airrocket') && !box.cargo.length); climb(c, 2); r.cargo.push(w.make('airrocket', 2)); w.action(p.id, { type: 'heli', do: 'ramp' }); assert.ok(!p.action, 'у повітрі не заряджають');
});
test('«Ґедзь»: ракети летять туди, куди показує кільце, по черзі з обох блоків, і б\'ють', () => {
  const c = crew(0), { w, p, r } = c; climb(c, 5); r.rockL = r.rockR = 3; p.yaw = p.ride.yaw; p.pitch = -0.3; spin(c, 0.05); assert.ok(landing(w, p).hit, 'земля внизу'); const all = new Set(), ear = () => { for (const e of w.events) all.add(e); }, of = (k) => [...all].filter((e) => e.type === k);
  spin(c, 1, {}, ear); assert.equal(of('volley').length, 0, 'без ЛКМ не стріляють'); p.yaw = p.ride.yaw; spin(c, 0.05); const aim = landing(w, p); spin(c, 0.4, { fire: true }, ear); spin(c, 4, {}, ear); const sides = of('volley').map((e) => e.side), booms = of('boom'); assert.deepEqual(sides, [-1, 1]); assert.equal(r.rockL + r.rockR, 4); assert.equal(booms.length, 2);
  for (const e of booms) assert.ok(Math.hypot(e.x - aim.x, e.z - aim.z) < 9, `повз кільце на ${Math.hypot(e.x - aim.x, e.z - aim.z)}`); assert.ok(r.hp > 90 && p.alive, 'власну машину не б\'є'); const [a, b, off] = bearing(p.ride, p.ride.yaw + 1, 0); assert.ok(Math.abs(a) <= ROCKETS.side && b <= ROCKETS.up && off > 0.5, 'убік блоки майже не повертаються');
});
test('«Ґедзь»: збереження посеред польоту тримає ракети, стрічки й двері', () => {
  const c = crew(0), { w, r } = c; climb(c, 5); Object.assign(r, { rockL: 5, rockR: 4, beltL: 77, doorR: true }); const d = JSON.parse(JSON.stringify(w.save())), n = new World({ seed: 7 }); assert.ok(n.load(d)); const q = [...n.players.values()][0], R = n.rides.find((o) => o.kind === 'gunship'); assert.deepEqual([R.rockL, R.rockR, R.beltL, R.doorR], [5, 4, 77, true]); spin({ w: n, p: q }, 3); assert.ok(q.ride && !q.ride.down && q.alive); assert.equal(R.armR, 1);
});
test('«Ґедзь» онлайн: залп бачать обидва, стан доходить другові', async () => {
  const { Host } = await import('../src/net/host.js'), { Replica } = await import('../src/net/replica.js'), { ZoneMap } = await import('../src/sim/zone.js'), { TICK } = await import('../src/sim/config.js'), host = new Host({ map: new ZoneMap() }), W = host.world, all = []; let wires = [], now = 0; W.happen.next = W.storm.t = 1e9; const seen = [new Set(), new Set()];
  const add = (name) => { const g = {}, post = (fn, s) => wires.push([now + 4, fn, s]); g.c = host.connect((s) => post((q) => g.r.receive(q), s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => post((q) => host.receive(g.c, q), s), who: { name, token: `${name}-token-0123456789` } }); all.push(g); };
  const run = (sec, A = {}, B = {}) => { for (let i = 0; i < sec / TICK; i++) { now++; const due = wires.filter((q) => q[0] <= now); wires = wires.filter((q) => q[0] > now); for (const [, fn, s] of due) fn(s); host.step(); all.forEach((g, k) => { g.r.send({ ...KEY, ...(k ? B : A) }); for (const e of g.r.update(TICK) ?? []) if (e.type === 'volley') seen[k].add(e); }); } };
  add('Пілот'); add('Друг'); run(1.5); const [a, b] = all.map((g) => W.players.get(g.r.id)), q = HELI.pads[0], r = makeRide(W, { kind: 'gunship', x: q[0], z: q[1] - 30, yaw: 0 }); Object.assign(r, { hp: 100, eng: 100, rot: 100, fuel: 200, rockL: 4, rockR: 4, doorR: true }); W.rides.push(r); for (const p of [a, b]) Object.assign(p, { x: r.x - 2, y: r.y, z: r.z, cheat: { god: true } }); boardHeli(W, a, r, 0); boardHeli(W, b, r, 3); run(2.5);
  all[0].r.act({ type: 'heli', do: 'engine' }); run(12); run(5, { jump: true }); run(0.4, { fire: true }); run(1); assert.ok(r.rockL + r.rockR <= 6); assert.ok(seen[0].size >= 2 && seen[1].size >= 2, `${seen.map((q) => q.size)}`); const R = all[1].r.world.rides.find((o) => o.uid === r.uid); assert.equal(R.rockL + R.rockR, r.rockL + r.rockR); assert.equal(R.armR, 1);
});
test('«Ґедзь»: майданчики рівні, вільні й окремі, один на всю Зону і не щоразу', async () => {
  const { ZoneMap } = await import('../src/sim/zone.js'), map = new ZoneMap(), need = GUNSHIP.rotor + 1.5, others = [...HELI.pads, ...CARRIER.pads, ...HAULER.pads]; for (const [x, z] of GUNSHIP.pads) { map.focus([{ x, z }], 99); const h = map.terrain.height(x, z); for (const c of map.col.near(x, z, need)) { const px = c.cyl ? c.x : Math.max(c.minX, Math.min(c.maxX, x)), pz = c.cyl ? c.z : Math.max(c.minZ, Math.min(c.maxZ, z)); assert.ok(c.maxY < h + 0.6 || Math.hypot(px - x, pz - z) - (c.cyl ? c.r : 0) > need, `біля ${x},${z} стоїть ${c.mat}`); } for (const [a, b] of [[4, 0], [-4, 0], [0, 7], [0, -7]]) assert.ok(Math.abs(map.terrain.height(x + a, z + b) - h) < 0.25); assert.ok(others.every((q) => Math.hypot(q[0] - x, q[1] - z) > 22)); }
  const [x, z] = GUNSHIP.pads[0]; let n = 0; const tries = 300; for (let i = 0; i < tries; i++) { let s = (i * 9301 + 49297) % 233280; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280); R(); R(); const w = { rides: [], vehicles: [], time: 10, map, weather: { wind: 0 }, players: new Map([[1, { id: 1, x: x + 60, z }]]), newId: () => 1, farFromPlayers: () => true, emit() {}, rng: { next: R, range: (a, b) => a + R() * (b - a), int: (a, b) => a + Math.floor(R() * (b - a + 1)), chance: (k) => R() < k, pick: (l) => l[Math.floor(R() * l.length)] } }; stepHelis(w, 0.05); n += w.rides.filter((r) => r.kind === 'gunship').length; }
  assert.ok(n > tries * 0.15 && n < tries * 0.45, `${n} із ${tries}`);
});
