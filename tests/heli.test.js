import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { HELI } from '../src/sim/config.js';
import { RIDES, makeRide } from '../src/sim/rides.js';
import { aimHeli, boardHeli, fly, heliPort, under } from '../src/sim/heli.js';

const KEY = { mx: 0, mz: 0, yaw: 0, pitch: 0 };
/** Малий світ, гравець за ручкою на рівному відкритому місці. */
function crew(seat = 0) {
  const w = new World({ seed: 7 }), p = w.addPlayer('я'); w.zombies.length = w.animals.length = 0; w.cheats = true; w.weather.wind = 0;
  let at = [0, 0]; for (let i = 0; i < 4000; i++) { const x = (i % 63) * 4 - 126, z = Math.floor(i / 63) * 4 - 126; if (w.map.terrain.height(x, z) > 1 && !w.map.col.near(x, z, 12).length && Math.abs(w.map.terrain.height(x + 2, z) - w.map.terrain.height(x - 2, z)) < 0.3) { at = [x, z]; break; } }
  const r = makeRide(w, { kind: 'heli', x: at[0], z: at[1], yaw: 0 }); Object.assign(r, { hp: 100, fuel: 100, pad: undefined }); w.rides.push(r); w.vehicles.length = 0; p.x = r.x - 1.6; p.z = r.z; p.y = r.y; boardHeli(w, p, r, seat); spin({ w, p }, 1.2); return { w, p, r };
}
function spin({ w, p }, s, keys = {}, each) { for (let i = 0; i < s * 60; i++) { w.weather.wind = w.wantWind ?? 0; p.hunger = p.water = 100; w.setInput(p.id, { ...KEY, ...keys }); w.step(1 / 60); each?.(); } }
/** Завести й піднятися. */
const climb = (c, s = 6) => { c.w.action(c.p.id, { type: 'heli', do: 'engine' }); spin(c, 9); spin(c, s, { jump: true }); };

test('Гелікоптер: двигун спершу розкручує гвинт, тоді машина злітає', () => {
  const c = crew(), { w, p } = c, y0 = p.ride.y; w.action(p.id, { type: 'heli', do: 'engine' }); spin(c, 3, { jump: true }); assert.ok(p.ride.down, 'не злітає з холодним гвинтом'); assert.ok(p.ride.rpm > 0.2 && p.ride.rpm < 0.6);
  spin(c, 9, { jump: true }); assert.ok(!p.ride.down && p.ride.y > y0 + 12, `висота ${p.ride.y - y0}`);
});
test('Гелікоптер: зависає на вітрі, тримає висоту на швидкості, повертає', () => {
  const c = crew(), { w, p } = c; climb(c); w.action(p.id, { type: 'heli', do: 'hover' }); w.wantWind = 0.8; spin(c, 5); const S = p.ride, [x, y, z] = [S.x, S.y, S.z]; spin(c, 15); assert.ok(Math.hypot(p.ride.x - x, p.ride.z - z) < 1.5 && Math.abs(p.ride.y - y) < 0.5, 'стоїть на місці');
  w.wantWind = 0; spin(c, 4, { jump: true }); spin(c, 5); const h = p.ride.y; spin(c, 7, { mz: 1 }); assert.equal(p.ride.hover, false); assert.ok(p.ride.v > 18, `швидкість ${p.ride.v}`); assert.ok(Math.abs(p.ride.y - h) < 2, `висота пливе на ${p.ride.y - h}`);
  const a = p.ride.yaw; spin(c, 2, { mz: 1, mx: 1 }); assert.ok(p.ride.yaw < a - 0.5 && p.ride.lean < -0.1, 'D повертає праворуч з креном');
});
test('Гелікоптер: м’яка посадка сама гасить хід, падіння розбиває', () => {
  const c = crew(), { w, p, r } = c; climb(c, 4); spin(c, 2, { mz: 1 }); let worst = 0; spin(c, 40, { sink: true }, () => { if (p.ride && !p.ride.down) worst = Math.min(0, p.ride.vy); }); assert.ok(p.ride.down, 'сів'); assert.equal(r.hp, 100); assert.equal(p.hp, 100); assert.ok(worst > -HELI.soft);
  const d = crew(); climb(d, 8); d.p.ride.run = false; d.p.ride.rpm = 0; d.r.rot = 0; spin(d, 9); assert.equal(d.r.hp, 0, 'розбилось'); assert.ok(d.p.hp < 40 || d.p.down > 0, 'екіпаж дістав');
});
test('Гелікоптер: відмова двигуна, сідає на обертах', () => {
  const c = crew(), { p, r } = c; climb(c, 9); r.eng = 0; let t = 0; for (; t < 60 && !p.ride?.down; t += 0.1) { const h = p.ride.y - under(c.w, p.ride); spin(c, 0.1, h < 7 ? { jump: true } : { sink: true }); } assert.ok(p.hp > 60 && r.hp > 40, `живий ${p.hp}, машина ${r.hp}, ${t} с`);
});
test('Гелікоптер: вийшов із зависанням, машина висить, доки є пальне', () => {
  const c = crew(), { w, p, r } = c; climb(c, 2); w.action(p.id, { type: 'interact', hold: true }); assert.ok(p.ride, 'без зависання не випускає');
  w.action(p.id, { type: 'heli', do: 'hover' }); spin(c, 5); p.cheat = { god: true }; w.action(p.id, { type: 'interact', hold: true }); assert.ok(r.frontL && !p.ride.go, 'у повітрі спершу лише двері'); w.action(p.id, { type: 'interact', hold: true }); spin(c, 0.7); assert.ok(!p.ride); const y = r.y; r.fuel = 1; spin(c, 5); assert.ok(Math.abs(r.y - y) < 0.6 && !r.down, `висить сама ${r.y - y} ${r.down} ${r.fuel} ${r.run} ${r.rpm}`); spin(c, 40); assert.ok(r.down && r.fuel === 0, 'скінчилось пальне, впала');
});
test('Гелікоптер: заграва чи куля вбиває пілота, машина падає', () => {
  const c = crew(), { w, p, r } = c; climb(c, 6); w.hurt(p, 999, 'sky', true); assert.ok(!p.alive && !p.ride); assert.ok(!r.hover && !r.down); spin(c, 14); assert.equal(r.hp, 0); assert.ok(Math.abs(p.y - w.map.terrain.height(p.x, p.z)) < 1.5, 'тіло на землі');
});
test('Гелікоптер: ззаду стріляють лише крізь відсунуті двері свого боку', () => {
  const { w, p, r } = crew(2); assert.match(heliPort(w, p, -1, 0, 0).wait, /відсунь/); w.action(p.id, { type: 'interact' }); assert.ok(r.doorL); assert.ok(!heliPort(w, p, -1, 0, 0).wait); assert.match(heliPort(w, p, 1, 0, 0).wait, /свого боку/);
  w.action(p.id, { type: 'heli', do: 'seat' }); assert.equal(p.ride.seat, 3); assert.match(heliPort(w, p, 1, 0, 0).wait, /відсунь/);
});
test('Гелікоптер: наведення на двері, пальне й ремонт руками', () => {
  const { w, p, r } = crew(); w.action(p.id, { type: 'interact', hold: true }); spin({ w, p }, 1.2); assert.ok(!p.ride && r.frontL); p.x = r.x - 1.8; p.z = r.z + 0.6; p.y = r.y; const f = aimHeli(w, p, p.y + 1.6, 1, -0.1, 0); assert.equal(f.seat, 2);
  r.eng = 20; p.gear.carry = w.make('toolbox'); p.yaw = -Math.PI / 2; p.pitch = -0.1; w.setInput(p.id, { ...KEY, yaw: p.yaw, pitch: -0.1 }); w.action(p.id, { type: 'interact' }); assert.equal(r.eng, 100);
  r.fuel = 50; p.gear.carry = w.make('jerrycan'); w.action(p.id, { type: 'interact' }); assert.ok(r.fuel > 55, `баки ${r.fuel}`); assert.ok(r.fuel <= RIDES.heli.tank);
});
test('Гелікоптер: збереження посеред польоту', () => {
  const c = crew(), { w, p } = c; climb(c, 5); const y = p.ride.y, d = JSON.parse(JSON.stringify(w.save())), n = new World({ seed: 7 }); assert.ok(n.load(d)); const q = [...n.players.values()][0]; assert.equal(q.ride?.kind, 'heli'); assert.ok(q.ride.hover); spin({ w: n, p: q }, 4); assert.ok(Math.abs(q.ride.y - y) < 5 && Math.abs(q.ride.vy) < 0.5 && !q.ride.down, `${q.ride.y - y}`);
});
test('Гелікоптер: екран гравця рахує той самий політ', () => {
  const a = crew(), b = crew(); climb(a, 3); climb(b, 3); b.p.ride.pitch = a.p.ride.pitch; b.w.replica = true; for (let i = 0; i < 300; i++) { const I = { mx: 0.3, mz: 1, lean: 0, jump: i % 90 < 30, sink: false }; fly(a.w, a.p.ride, a.r, I, 1 / 60); fly(b.w, b.p.ride, b.r, I, 1 / 60); } assert.ok(Math.hypot(a.p.ride.x - b.p.ride.x, a.p.ride.y - b.p.ride.y, a.p.ride.z - b.p.ride.z) < 0.5);
});
test('Гелікоптер онлайн: пілот веде на своєму екрані, пасажир летить разом, після обриву машина висить', async () => {
  const { Host } = await import('../src/net/host.js'), { Replica } = await import('../src/net/replica.js'), { ZoneMap } = await import('../src/sim/zone.js'), { TICK } = await import('../src/sim/config.js'), map = new ZoneMap(), host = new Host({ map }), W = host.world, all = []; let wires = [], now = 0, off = 0; W.happen.next = W.storm.t = 1e9;
  const join = (name) => { const g = {}, post = (fn, s) => wires.push([now + 4, fn, s]); g.c = host.connect((s) => post((q) => g.r.receive(q), s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => post((q) => host.receive(g.c, q), s), who: { name, token: `${name}-token-0123456789` } }); all.push(g); return g; };
  const run = (sec, I = {}) => { for (let i = 0; i < sec / TICK; i++) { now++; const due = wires.filter((q) => q[0] <= now); wires = wires.filter((q) => q[0] > now); for (const [, fn, s] of due) fn(s); host.step(); all.forEach((g, k) => { g.r.send({ ...KEY, ...(k ? {} : I) }); g.r.update(TICK); if (!k) off = Math.max(off, Math.hypot(g.r.off.x, g.r.off.z)); }); } };
  const a = join('Оля'), b = join('Тарас'); run(0.5); W.zombies = []; const [A, B] = [a, b].map((g) => W.players.get(g.r.id)), [X, Z] = HELI.pads[0]; for (const p of [A, B]) { p.cheat = { god: true, ghost: true }; Object.assign(p, { x: X + 20, z: Z + 20, y: map.terrain.height(X + 20, Z + 20), on: null }); } run(3); W.zombies = [];
  const r = W.rides.find((q) => q.pad === 0); assert.ok(r, 'на майданчику стоїть гелікоптер'); assert.ok(r.fuel >= 20 && r.eng >= 45); Object.assign(r, { eng: 100, rot: 100, fuel: 100 }); boardHeli(W, A, r, 0); boardHeli(W, B, r, 2); run(1.5); assert.equal(a.r.me.ride?.kind, 'heli'); a.r.act({ type: 'heli', do: 'engine' }); run(9); off = 0; run(7, { jump: true }); run(5, { mz: 1, mx: 0.2 });
  assert.ok(r.v > 12, `летить ${r.v}`); assert.ok(off < 1, `виправлення ${off}`); assert.ok(Math.hypot(a.r.me.x - A.x, a.r.me.y - A.y, a.r.me.z - A.z) < 4, 'екран пілота поруч із сервером'); assert.ok(Math.hypot(B.x - A.x, B.z - A.z) < 2, 'пасажир у кабіні'); const seen = b.r.world.rides.find((q) => q.uid === r.uid); assert.ok(Math.hypot(seen.x - r.x, seen.z - r.z) < 6 && seen.rpm > 0.9);
  host.leave(a.c); all.shift(); run(9); assert.ok(r.hover && !r.down && B.ride?.uid === r.uid, 'висить із пасажиром'); assert.ok(Math.hypot(r.vx, r.vz) < 1.5);
});
test('Гелікоптер: майданчики рівні й вільні, звук лопатей без тріску', async () => {
  const { ZoneMap } = await import('../src/sim/zone.js'), { chop } = await import('../src/client/rotor.js'), m = new ZoneMap(); for (const [x, z] of HELI.pads) { m.focus([{ x, z }], 99); const h = m.terrain.height(x, z); assert.ok(h > 1); for (let i = 0; i < 24; i++) assert.ok(Math.abs(m.terrain.height(x + Math.cos(i) * 6, z + Math.sin(i) * 6) - h) < 0.06, `${x}:${z}`); assert.equal(m.col.near(x, z, 7).filter((c) => c.maxY > h + 0.4 && Math.hypot((c.x ?? (c.minX + c.maxX) / 2) - x, (c.z ?? (c.minZ + c.maxZ) / 2) - z) < 7).length, 0); assert.ok(!m.isRoad(x, z)); }
  const y = chop(); assert.ok(y.every((v) => Math.abs(v) <= 0.91) && Math.abs(y[0] - y.at(-1)) < 0.35);
});
test('Гелікоптер: передні двері як в авто, сідають і встають не вмить', () => {
  const { w, p, r } = crew(); w.action(p.id, { type: 'interact', hold: true }); assert.equal(p.ride.go, 'out'); spin({ w, p }, 1.2); w.action(p.id, { type: 'interact' }); p.x = r.x - 1.7; p.z = r.z - 0.6; p.y = r.y; r.frontL = false; const look = { yaw: -Math.PI / 2, pitch: -0.15 }; Object.assign(p, look); w.setInput(p.id, { ...KEY, ...look });
  const f = aimHeli(w, p, p.y + 1.6, 1, -0.1, 0); assert.equal(f.seat, 0); w.action(p.id, { type: 'interact' }); assert.ok(r.frontL && !p.ride, 'коротке E лише відчиняє'); w.action(p.id, { type: 'interact' }); assert.ok(!r.frontL);
  w.action(p.id, { type: 'interact', hold: true }); assert.ok(r.frontL && p.ride.go === 'in'); w.action(p.id, { type: 'heli', do: 'engine' }); assert.ok(!p.ride.run, 'ще не сів'); spin({ w, p }, 1.2); assert.ok(!p.ride.go); w.action(p.id, { type: 'heli', do: 'engine' }); assert.ok(p.ride.run);
});
test('Гелікоптер: Z і C хилять убік, миша тягне ручку плавно', async () => {
  const { packInput, readInput } = await import('../src/net/wire.js'); assert.equal(readInput(packInput({ ...KEY, lean: 0.35 })).lean, 0.35); assert.equal(readInput(packInput({ ...KEY, lean: -1 })).lean, -1);
  const half = crew(), full = crew(); for (const [c, lean] of [[half, 0.4], [full, 1]]) { climb(c, 5); spin(c, 3, { lean }); assert.ok(c.p.ride.lean < -0.05); } assert.ok(half.p.ride.lean > full.p.ride.lean + 0.1, 'слабше тягне, менше хилить'); const S = full.p.ride; assert.ok(S.vx * Math.cos(S.yaw) - S.vz * Math.sin(S.yaw) > 4, 'їде праворуч');
});

test('Гелікоптери: у повороті на повному ходу не сиплються, Пробіл піднімає, навіть побиті', () => {
  const { w } = crew(), T = w.map.terrain, I = { mx: 1, mz: 1, lean: 0, jump: false, sink: false }; T.height = T.floor = () => 5; w.map.col.near = () => []; w.emit = () => {};
  for (const kind of ['heli', 'carrier', 'hauler', 'gunship']) for (const [eng, rot] of [[100, 100], [50, 50]]) for (const alt of [null, 150]) {
    const r = makeRide(w, { kind, x: 0, z: 0, yaw: 0 }); Object.assign(r, { hp: 100, eng, rot, fuel: 1e5, y: 150, run: true, rpm: 1, down: false, alt, stab: true }); const go = (s, q) => { for (let i = 0; i < s * 60; i++) fly(w, r, r, { ...I, ...q }, 1 / 60); };
    go(12, { mx: 0 }); go(8, {}); go(5, { mx: -1, lean: 1 }); assert.ok(Math.abs(r.y - 150) < 1, `${kind} ${eng}: ${r.y}`); go(8, { jump: true }); assert.ok(r.y > 160, `${kind} ${eng} Пробіл: ${r.y}`); if (alt) { const y = r.y; go(6, { mx: 0 }); assert.ok(Math.abs(r.y - y) < 4 && Math.abs(r.y - r.alt) < 0.3, 'лишає нову висоту'); }
  }
});
test('Гелікоптер: утримання висоти переходить пагорб і не залежить від зависання', () => {
  const c = crew(), { w, p } = c, T = w.map.terrain, act = (k) => w.action(p.id, { type: 'heli', do: k }); T.height = T.floor = (x, z) => 5 + 60 * Math.exp(-(((z + 500) / 90) ** 2)); T.half = 1e4; w.map.col.near = () => []; Object.assign(p.ride, { x: 0, z: 0, y: 5 }); climb(c, 6); spin(c, 3);
  act('hover'); assert.equal(p.ride.alt, null); act('alt'); assert.ok(p.ride.hover && p.ride.alt !== null, 'H не знімає зависання'); const y = p.ride.alt; assert.ok(y < 60); let low = 99, top = 0; spin(c, 22, { mz: 1 }, () => { low = Math.min(low, p.ride.y - T.height(p.ride.x, p.ride.z)); top = Math.max(top, p.ride.y); });
  assert.ok(p.ride.z < -700 && low > 5, `над пагорбом ${low}`); assert.ok(top > 65); spin(c, 12, { mz: 1 }); assert.ok(Math.abs(p.ride.y - y) < 1, `вернувся ${p.ride.y} ${y}`); assert.ok(!p.ride.hover && p.ride.alt !== null);
});
