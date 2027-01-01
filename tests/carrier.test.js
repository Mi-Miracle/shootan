import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { CARRIER, HELI } from '../src/sim/config.js';
import { PLACES, RIDES, makeRide } from '../src/sim/rides.js';
import { FORM, STAND, aimHeli, blastHeli, boardHeli, cabinWord, heliPort, mounted, outOf, shootHeli, stepHelis, swivel } from '../src/sim/heli.js';
import { SALON } from '../src/sim/salon.js';
const C0 = SALON.carrier, MOUNT = { at: C0.gun[1] }, ROOM = [-C0.wide(0), C0.wide(0), C0.z0, C0.z1];

const KEY = { mx: 0, mz: 0, yaw: 0, pitch: 0 };
/** Рівне поле, «Хрущ» посередині, гравець на місці seat. */
function crew(seat = 0, kind = 'carrier') {
  const w = new World({ seed: 7 }), p = w.addPlayer('я'); w.zombies.length = w.animals.length = w.vehicles.length = 0; w.cheats = true; w.weather.wind = 0;
  let at = [0, 0]; for (let i = 0; i < 4000; i++) { const x = (i % 63) * 4 - 126, z = Math.floor(i / 63) * 4 - 126; if (w.map.terrain.height(x, z) > 1 && !w.map.col.near(x, z, 13).length && Math.abs(w.map.terrain.height(x + 2, z) - w.map.terrain.height(x - 2, z)) < 0.3) { at = [x, z]; break; } }
  const r = makeRide(w, { kind, x: at[0], z: at[1], yaw: 0 }); Object.assign(r, { hp: 100, eng: 100, rot: 100, fuel: 100, beltL: 200, beltR: 200 }); w.rides.push(r); join({ w, r }, p, seat); return { w, p, r };
}
const join = ({ w, r }, p, seat) => { Object.assign(p, { x: r.x + (seat % 2 ? 1.9 : -1.9), y: r.y, z: r.z }); boardHeli(w, p, r, seat); spin({ w, p }, 1.3); return p; };
function spin({ w, p }, s, keys = {}, each) { for (let i = 0; i < s * 60; i++) { w.weather.wind = 0; p.food = p.water = 100; w.setInput(p.id, { ...KEY, yaw: p.yaw, pitch: p.pitch, ...keys }); w.step(1 / 60); each?.(); } }
const climb = (c, s = 6) => { c.w.action(c.p.id, { type: 'heli', do: 'engine' }); spin(c, 13); spin(c, s, { jump: true }); };
const local = (r, p) => { const dx = p.x - r.x, dz = p.z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw); return [dx * c - dz * s, dx * s + dz * c]; };

test('«Хрущ»: повільніший і важчий на поворот за «Бабку», але міцніший', () => {
  const run = (kind) => { const c = crew(0, kind); climb(c, 5); const a = c.p.ride.yaw; spin(c, 1.5, { mx: 1 }); const turn = a - c.p.ride.yaw; spin(c, 16, { mz: 1, jump: true }); return { turn, v: c.p.ride.v }; }, B = run('heli'), C = run('carrier');
  assert.ok(C.v > 20 && C.v < B.v * 0.95, `хід ${C.v} проти ${B.v}`); assert.ok(C.turn > 0.2 && C.turn < B.turn * 0.75, `поворот ${C.turn} проти ${B.turn}`);
  const hit = (kind) => { const { w, r } = crew(0, kind); for (let i = 0; i < 8; i++) shootHeli(w, r, 40, false); blastHeli(w, r, 40); return r; }; assert.ok(hit('carrier').hp > hit('heli').hp + 15); assert.ok(hit('carrier').eng > hit('heli').eng + 15);
});
test('«Хрущ»: дванадцять місць, і всі різні', () => { assert.equal(PLACES.carrier.length, RIDES.carrier.seats); assert.equal(new Set(PLACES.carrier.map(String)).size, 12); });
test('«Хрущ»: крізь бокові двері заходять у салон і ходять ним, стіни тримають', () => {
  const { w, p, r } = crew(0); w.action(p.id, { type: 'interact', hold: true }); spin({ w, p }, 1.3); assert.ok(!p.ride); Object.assign(p, { x: r.x - 2.1, z: r.z + 0.1, y: r.y }); const f = aimHeli(w, p, p.y + 1.6, 1, -0.05, 0); assert.equal(f.seat, 2); p.yaw = -Math.PI / 2; p.pitch = -0.05; w.setInput(p.id, { ...KEY, yaw: p.yaw, pitch: p.pitch });
  w.action(p.id, { type: 'interact' }); assert.ok(r.doorL && !p.ride, 'коротке E лише відсуває двері'); w.action(p.id, { type: 'interact', hold: true }); assert.equal(p.ride?.seat, STAND); spin({ w, p }, 1.3);
  for (const keys of [{ mz: 1 }, { mx: 1 }, { mz: -1 }]) { spin({ w, p }, 2, { ...keys, yaw: 0 }); const [x, z] = local(r, p); assert.ok(x >= ROOM[0] - 0.01 && x <= ROOM[1] + 0.01 && z >= ROOM[2] - 0.01 && z <= ROOM[3] + 0.01, `${x} ${z}`); } assert.ok(local(r, p)[1] > 1);
  p.ride.wx = -0.6; p.ride.wz = 0.2; spin({ w, p }, 1.5, { mx: -1, yaw: 0 }); assert.ok(!p.ride, 'крізь відчинені двері виходить на землю'); assert.ok(local(r, p)[0] < -1.3);
});
test('«Хрущ»: у польоті той, хто ходить, лишається в салоні, а стрибає лише Пробілом', () => {
  const c = crew(0), { w, p, r } = c, q = join(c, w.addPlayer('друг'), STAND); r.doorR = true; climb(c, 8); spin(c, 3, { mz: 1, mx: 0.5 }); const A = [q.ride.wx, q.ride.wz]; spin(c, 3, { mz: 1, mx: -0.5 }); assert.deepEqual([q.ride.wx, q.ride.wz], A, 'машина рухається, він стоїть на місці'); const [x, z] = local(r, q); assert.ok(Math.hypot(x - A[0], z - A[1]) < 0.02);
  q.ride.wx = 0.6; q.ride.wz = 0.2; for (let i = 0; i < 90; i++) { w.setInput(q.id, { ...KEY, mx: 1, yaw: r.yaw }); w.step(1 / 60); } assert.ok(q.ride?.edge, 'стоїть на порозі'); w.setInput(q.id, { ...KEY, mx: 1, yaw: r.yaw, jump: true }); w.step(1 / 60); assert.ok(!q.ride && q.y > w.map.terrain.height(q.x, q.z) + 5, 'вистрибнув у повітрі');
});
test('«Хрущ»: дивиться на крісло, E садить, ще раз E піднімає', () => {
  const { w, p, r } = crew(STAND); Object.assign(p.ride, { wx: 0, wz: 0.6 }); p.yaw = r.yaw + Math.PI + 0.25; p.pitch = -0.5; spin({ w, p }, 0.1); assert.equal(cabinWord(w, p, r)[0], 'сісти'); w.action(p.id, { type: 'interact' }); assert.ok(p.ride.seat >= 8 && p.ride.seat < 12, `${p.ride.seat}`); w.action(p.id, { type: 'interact' }); assert.ok(p.ride.seat >= STAND);
});
test('«Хрущ»: бортовий кулемет стріляє лише крізь відчинені двері й у межах турелі', () => {
  const c = crew(3), { w, p, r } = c; p.yaw = -Math.PI / 2; p.pitch = -0.1; assert.equal(mounted(p), 1); spin(c, 0.5, { fire: true }); assert.equal(r.beltR, 200, 'зачинені двері'); spin(c, 0.1); w.action(p.id, { type: 'interact' }); assert.ok(r.doorR); const seen = []; spin(c, 1, { fire: true }, () => seen.push(...w.events.filter((e) => e.type === 'shot' && e.mount))); const n = 200 - r.beltR; assert.ok(n >= 9 && n <= 14, `пострілів ${n}`);
  const [x, , z] = outOf(r, ...MOUNT.at); assert.ok(seen.length && seen.every((e) => e.x > x + 0.5 && Math.abs(e.z - z) < 0.2), 'куля летить із дула назовні'); spin(c, 0.1); p.yaw = Math.PI / 2; const b = r.beltR; spin(c, 0.5, { fire: true }); assert.equal(r.beltR, b, 'крізь власний салон не стріляє'); assert.ok(Math.abs(swivel(r, 1, 0, 1)[0]) <= CARRIER.gun.arc);
});
test('«Хрущ»: кулемет гріється, стрічку поповнюють із вантажу машини', () => {
  const c = crew(2), { w, p, r } = c; r.doorL = true; p.yaw = Math.PI / 2; p.pitch = -0.1; spin(c, 9, { fire: true }); assert.ok(p.ride.boil || r.beltL > 120, 'довга черга спиняє'); r.beltL = 10; p.ride.boil = false; spin(c, 2); r.cargo.push(w.make('ammo762', 120)); w.action(p.id, { type: 'reload' }); assert.equal(p.action?.type, 'belt'); spin(c, CARRIER.gun.load + 0.3); assert.equal(r.beltL, 130); assert.ok(!r.cargo.some((q) => q.item === 'ammo762'));
  const B = w.make('woodchest'); B.cargo.push(w.make('ammo762', 30)); r.cargo.push(B); r.beltL = 1; p.ride.hot = 0; p.ride.boil = false; spin(c, 1, { fire: true }); assert.equal(p.action?.type, 'belt', 'порожня стрічка береться з багажника сама, і зі скрині'); spin(c, CARRIER.gun.load); assert.ok(r.beltL >= 25 && !B.cargo.length, `${r.beltL}`);
});
test('«Хрущ»: із власної зброї стріляють із салону крізь відчинені двері, а з кабіни ні', () => {
  const { w, p, r } = crew(STAND); Object.assign(p.ride, { wx: 0, wz: 0.3 }); assert.match(heliPort(w, p, 1, 0, 0).wait, /відсунь/); r.doorR = true; const q = heliPort(w, p, 1, 0, 0); assert.ok(!q.wait && q.at[0] > r.x + 1.1); assert.ok(heliPort(w, p, 0, 0, -1).wait); const d = crew(1); assert.match(heliPort(d.w, d.p, 1, 0, 0).wait, /салон/);
});
test('«Хрущ»: збереження посеред польоту, стрічки й двері на місці', () => {
  const c = crew(0), { w, p, r } = c; climb(c, 6); r.beltL = 77; r.doorR = true; const d = JSON.parse(JSON.stringify(w.save())), n = new World({ seed: 7 }); assert.ok(n.load(d)); const q = [...n.players.values()][0], R = n.rides.find((o) => o.kind === 'carrier'); assert.equal(q.ride?.kind, 'carrier'); assert.equal(R.beltL, 77); assert.ok(R.doorR); spin({ w: n, p: q }, 3); assert.ok(!q.ride.down && q.alive);
});
test('«Хрущ» онлайн: друг ходить салоном, поки інший веде', async () => {
  const { Host } = await import('../src/net/host.js'), { Replica } = await import('../src/net/replica.js'), { ZoneMap } = await import('../src/sim/zone.js'), { TICK } = await import('../src/sim/config.js'), host = new Host({ map: new ZoneMap() }), W = host.world, all = []; let wires = [], now = 0; W.happen.next = W.storm.t = 1e9;
  const add = (name) => { const g = {}, post = (fn, s) => wires.push([now + 4, fn, s]); g.c = host.connect((s) => post((q) => g.r.receive(q), s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => post((q) => host.receive(g.c, q), s), who: { name, token: `${name}-token-0123456789` } }); all.push(g); return g; };
  const run = (sec, A = {}, B = {}) => { for (let i = 0; i < sec / TICK; i++) { now++; const due = wires.filter((q) => q[0] <= now); wires = wires.filter((q) => q[0] > now); for (const [, fn, s] of due) fn(s); host.step(); all.forEach((g, k) => { g.r.send({ ...KEY, ...(k ? B : A) }); g.r.update(TICK); }); } };
  add('Пілот'); add('Друг'); run(1.5); const [a, b] = all.map((g) => W.players.get(g.r.id)), q = HELI.pads[0], r = makeRide(W, { kind: 'carrier', x: q[0], z: q[1] - 30, yaw: 0 }); Object.assign(r, { hp: 100, eng: 100, rot: 100, fuel: 200 }); W.rides.push(r); for (const p of [a, b]) Object.assign(p, { x: r.x - 2, y: r.y, z: r.z, cheat: { god: true } }); boardHeli(W, a, r, 0); boardHeli(W, b, r, STAND); run(2.5); assert.equal(all[1].r.me.ride?.seat, STAND);
  all[0].r.act({ type: 'heli', do: 'engine' }); run(14); run(6, { jump: true }); run(4, { mz: 1 }, { mz: 1 }); const S = b.ride, M = all[1].r.me.ride; assert.ok(!r.down && S, 'летять удвох'); assert.ok(S.wz < -1, `дійшов до кулеметів ${S.wz}`); assert.ok(Math.hypot(M.wx - S.wx, M.wz - S.wz) < 0.25, `на екрані там само: ${M.wz} і ${S.wz}`); assert.ok(Math.hypot(b.x - r.x, b.z - r.z) < 1.6);
});
test('«Хрущ»: майданчики у військових місцях, рівні, вільні, поява рідкісна', async () => {
  const { ZoneMap } = await import('../src/sim/zone.js'), map = new ZoneMap(), need = CARRIER.rotor + 1.5; for (const [x, z] of CARRIER.pads) { map.focus([{ x, z }], 99); for (const c of map.col.near(x, z, need)) { const px = c.cyl ? c.x : Math.max(c.minX, Math.min(c.maxX, x)), pz = c.cyl ? c.z : Math.max(c.minZ, Math.min(c.maxZ, z)); assert.ok(c.maxY < map.terrain.height(x, z) + 0.6 || Math.hypot(px - x, pz - z) - (c.cyl ? c.r : 0) > need, `біля ${x},${z} стоїть ${JSON.stringify([px, pz, c.maxY, c.mat])}`); } for (const [a, b] of [[4, 0], [-4, 0], [0, 6], [0, -6]]) assert.ok(Math.abs(map.terrain.height(x + a, z + b) - map.terrain.height(x, z)) < 0.25); assert.ok(HELI.pads.every((q) => Math.hypot(q[0] - x, q[1] - z) > 22)); }
  const [x, z] = CARRIER.pads[0]; let n = 0; const tries = 400, rolls = (i) => { let s = (i * 9301 + 49297) % 233280; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
  for (let i = 0; i < tries; i++) { const R = rolls(i); R(); R(); const w = { rides: [], vehicles: [], pads: undefined, time: 10, map, weather: { wind: 0 }, players: new Map([[1, { id: 1, x: x + 60, z }]]), newId: () => 1, farFromPlayers: () => true, rng: { next: R, range: (a, b) => a + (b - a) * R(), int: (a, b) => a + Math.floor(R() * (b - a + 1)), chance: (q) => R() < q, pick: (l) => l[0] } }; stepHelis(w, 1); if (w.rides.some((r) => r.kind === 'carrier')) n++; w.padIn = 0; const k = w.rides.length; stepHelis(w, 1); assert.equal(w.rides.length, k, 'кидок лише раз'); }
  assert.ok(n > tries * 0.2 && n < tries * 0.5, `з'явився ${n} із ${tries}`);
});
test('«Хрущ»: габарити збігаються з місцями', () => { const [X, Y0, Y1] = FORM.carrier.box; for (const [x, y] of PLACES.carrier) { assert.ok(Math.abs(x) < X); assert.ok(y + RIDES.carrier.eye > Y0 && y + RIDES.carrier.eye < Y1); } });
