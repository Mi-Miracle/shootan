import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { makeCar, VEHICLES } from '../src/sim/vehicles.js';
import { makeRide } from '../src/sim/rides.js';
import { TOW } from '../src/sim/config.js';
import { bumper, hasWinch, hookSpot, ropeOn, runWinch, tongue, towSpot, useTow, useTrailer } from '../src/sim/tow.js';

// Рівне порожнє поле: рахуємо лише троси, без купин і дерев
const map = generateWorld(), T = map.terrain, extra = [], S = { x: 0, z: 0 }; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => extra; map.soft.near = () => [];
const press = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
const start = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('a', { x: S.x, z: S.z }); p.x = S.x; p.z = S.z; p.y = T.height(S.x, S.z); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; return [w, p]; };
const car = (w, type, x, z, yaw = 0) => { const v = makeCar(w, { type, x, z, yaw }, true); v.hp = 100; v.fuel = VEHICLES[type].tank; w.vehicles.push(v); return v; };
const run = (w, sec, each) => { for (let i = 0; i < sec * 60; i++) { w.zombies = []; w.animals = []; each?.(i / 60); w.step(1 / 60); } };
const sit = (w, p, v) => { w.enterCar(p, v); p.input = { ...press }; };
/** Дивитися на бампер збоку-спереду. */
const look = (w, p, v, end) => { const [x, y, z] = bumper(v, end), k = end; p.x = x; p.z = z + k * 1.3; p.y = T.height(p.x, p.z); const eye = p.y + 1.6, dy = y - eye - 0.05, l = Math.hypot(1.3 + 0.1, dy); return towSpot(w, p, eye, 0, dy / l, -k * 1.4 / l); };

test('Трос: зачепити обома кінцями, потягти, відчепити', () => {
  const [w, p] = start(), a = car(w, 'uaz', S.x, S.z), b = car(w, 'zhiguli', S.x, S.z + 8.5); p.gear.carry = w.make('towrope');
  let f = look(w, p, a, 1); assert.equal(f?.do, 'start'); useTow(w, p, f); assert.equal(p.line.uid, a.uid); f = look(w, p, b, -1); assert.equal(f?.do, 'join'); assert.equal(f.ref, b); useTow(w, p, f); assert.equal(p.line, null); assert.equal(p.gear.carry, null); assert.equal(a.rope.to, b.uid); assert.equal(ropeOn(w, b, -1)[0], a);
  sit(w, p, a); const z0 = b.z; run(w, 9, (t) => { p.input = { ...press, mz: t < 7 ? 0.6 : 0 }; }); assert.ok(a.rope, 'трос цілий'); assert.ok(z0 - b.z > 12, `авто їде слідом: ${z0 - b.z}`); const d = Math.hypot(bumper(a, 1)[0] - bumper(b, -1)[0], bumper(a, 1)[2] - bumper(b, -1)[2]); assert.ok(d < TOW.rope + 0.6, `не розтягнувся: ${d}`);
  run(w, 4, () => { p.input = { ...press, jump: true }; }); w.leaveCar(p); p.gear.carry = null; a.z -= 2; f = look(w, p, b, -1); assert.equal(f?.do, 'untie'); useTow(w, p, f); assert.equal(a.rope, undefined); assert.ok(JSON.stringify([p.gear, [...(w.loot.values?.() ?? w.loot)]]).includes('towrope'), 'трос повернувся');
});
test('Ривок із розгону рве трос', () => {
  const [w, p] = start(), a = car(w, 'raptor', S.x, S.z), b = car(w, 'truck', S.x, S.z + 11); b.hp = 100; a.rope = { end: 1, to: b.uid, at: -1, len: 30 }; sit(w, p, a); run(w, 8, () => { p.input = { ...press, mz: 1 }; }); assert.equal(a.rope, undefined, 'порвався');
});
test('Лебідка: лише клас «Топ», тягне авто до дерева й підтягує інше', () => {
  const [w, p] = start(), a = car(w, 'raptor2', S.x, S.z), n = car(w, 'niva', S.x + 30, S.z); assert.ok(hasWinch(a) && !hasWinch(n)); let f = look(w, p, a, -1); assert.equal(f?.do, 'pull'); useTow(w, p, f); assert.equal(p.line.kind, 'winch');
  const y = T.height(S.x, S.z - 16), tree = { cyl: true, x: S.x, z: S.z - 16, r: 0.3, minY: y - 1, maxY: y + 8, mat: 'wood' }; extra.push(tree); p.x = S.x; p.z = S.z - 14.6; p.y = T.height(p.x, p.z); w.step(1 / 60); assert.ok(p.line, 'троса вистачає'); f = towSpot(w, p, p.y + 1.6, 0, -0.35, -0.93); assert.equal(f?.do, 'anchor'); useTow(w, p, f); assert.equal(a.winch.to, null); p.x = S.x + 8;
  const z0 = a.z; runWinch(w, p, a, -1); run(w, 9); assert.ok(z0 - a.z > 3.5, `підтяглося: ${z0 - a.z}`); assert.ok(a.att.battery.charge < 1); runWinch(w, p, a, 1); assert.equal(a.winch.run, 1); runWinch(w, p, a, 1); assert.equal(a.winch.run, 0); extra.length = 0;
  delete a.winch; n.x = S.x; n.z = a.z - 14; n.y = T.height(n.x, n.z); n.yaw = Math.PI; n.settled = false; const z1 = n.z, z2 = a.z; a.winch = { to: n.uid, at: -1, len: 10, run: -1 }; run(w, 8); assert.ok(n.z - z1 > 3, `друге авто поїхало: ${n.z - z1}`); assert.ok(Math.abs(a.z - z2) < 1.5, `своє стоїть: ${a.z - z2}`);
});
test('Гак троса на висоті бампера з моделі, а не над землею', () => {
  // у «Топ» перед це гак лебідки, тож може сидіти інакше, ніж зад; жодна точка не висить над колесами
  for (const t in VEHICLES) { const d = VEHICLES[t]; for (const end of [-1, 1]) { const [, y, z] = hookSpot(t, end); assert.ok(y > 0.2 && y < d.h, `${t} гак на висоті ${y}`); assert.ok(Math.abs(z) > d.base / 2, `${t} гак між осями`); assert.ok(Math.abs(z) < d.len / 2 + 0.45, `${t} гак за кузовом: ${z}`); } }
});

test('Авто можна штовхнути ззаду, а на ручнику ні', () => {
  const [w, p] = start(), v = car(w, 'niva', S.x, S.z); v.park = false; v.settled = false; const d = VEHICLES.niva;
  p.x = S.x; p.z = S.z - (d.len / 2 + 0.3); p.y = T.height(p.x, p.z); p.yaw = Math.PI; p.stamina = 100; // стоїть позаду, обличчям уперед (до +z)
  const z0 = v.z; run(w, 2, () => { p.input = { ...press, mz: 1, yaw: Math.PI }; p.yaw = Math.PI; }); assert.ok(v.z - z0 > 0.3, `не зрушили: ${(v.z - z0).toFixed(2)}`);
  const u = car(w, 'niva', S.x + 20, S.z); u.park = true; u.settled = false; p.x = S.x + 20; p.z = S.z - (d.len / 2 + 0.3); p.y = T.height(p.x, p.z); p.yaw = Math.PI; p.stamina = 100;
  const z1 = u.z; run(w, 2, () => { p.input = { ...press, mz: 1, yaw: Math.PI }; p.yaw = Math.PI; }); assert.ok(Math.abs(u.z - z1) < 0.15, `ручник не тримає: ${(u.z - z1).toFixed(2)}`);
});

test('Причіп: котиться руками, чіпляється, їде слідом і здає назад, речі лишаються', () => {
  const [w, p] = start(), r = makeRide(w, { kind: 'trailer', x: S.x, z: S.z + 6, yaw: 0 }); w.rides.push(r); const [tx, tz] = tongue(r); p.x = tx; p.z = tz; useTrailer(w, p, r); assert.equal(p.cart, r.uid); p.input = { ...press, mz: 1 }; const z0 = r.z; run(w, 2); assert.ok(z0 - r.z > 1, 'котиться');
  const a = car(w, 'niva', p.x, p.z - 3.2); p.input = { ...press }; useTrailer(w, p, r); assert.equal(r.hitch, a.uid); assert.equal(p.cart, null); r.cargo.push(Object.assign(w.make('beans'), { x: 0, y: 0 })); sit(w, p, a); run(w, 5, () => { p.input = { ...press, mz: 1 }; }); const h = bumper(a, 1), [x, z] = tongue(r); assert.ok(Math.hypot(h[0] - x, h[2] - z) < 0.15, `дишло на фаркопі: ${Math.hypot(h[0] - x, h[2] - z)}`); assert.ok(a.speed > 4 && a.lug > 200);
  run(w, 3, () => { p.input = { ...press, jump: true }; }); run(w, 3, () => { p.input = { ...press, mz: -0.6, mx: 0.3 }; }); const k = Math.atan2(Math.sin(r.yaw - a.yaw), Math.cos(r.yaw - a.yaw)); assert.ok(Math.abs(k) <= TOW.fold + 0.05, `злам ${k}`); assert.ok(Number.isFinite(r.x + r.z)); assert.equal(r.cargo.length, 1); run(w, 2, () => { p.input = { ...press, jump: true }; }); w.leaveCar(p); useTrailer(w, p, r); assert.equal(r.hitch, null); run(w, 0.1); assert.equal(a.lug, 0);
});
