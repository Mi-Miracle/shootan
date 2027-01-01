import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { RIDES, dismount, makeRide, mount, nearbyRides, rideSpots, useRide } from '../src/sim/rides.js';

const map = new ZoneMap(), press = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
const start = (x, z) => { const w = new World({ map, seed: 5 }); const p = w.addPlayer('a', { x, z }); p.x = x; p.z = z; p.y = map.terrain.height(x, z); w.life.visit(x, z); w.zombies = []; w.animals = []; return [w, p]; };
const ride = (w, p, kind, x, z, yaw = 0) => { const r = makeRide(w, { kind, x, z, yaw }); r.hp = RIDES[kind].hp; r.fuel = RIDES[kind].tank ?? 0; w.rides.push(r); mount(w, p, r); return r; };
const go = (w, p, sec, I) => { p.input = { ...press, ...I }; for (let i = 0; i < sec * 30; i++) w.movePlayer(p, p.input, 1 / 30); };
/** Рівне порожнє місце й напрям, куди можна розігнатися; або глибока вода. */
function spotOf(wet) { const T = map.terrain; for (let i = 0; i < 40000; i++) { const x = Math.sin(i * 12.9) * 9000, z = Math.cos(i * 7.7) * 9000, yaw = (i % 8) * 0.785; let ok = true; for (let d = -10; d < 130 && ok; d += 5) { const X = x - Math.sin(yaw) * d, Z = z - Math.cos(yaw) * d, h = T.height(X, Z); ok = wet ? h < -0.8 : h > 1 && Math.abs(h - T.height(x, z)) < (d < 60 ? 0.8 : 2); } if (!ok) continue; map.focus([{ x, z }], 99); let clear = true; for (let d = 0; d < 110 && clear; d += 2) clear = !map.col.near(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, 2).some((c) => !c.over); if (!clear) continue; for (let d = -20; d < 200; d += 2) for (const c of map.col.near(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, 3)) if (c.over) c.gone = true; /* каміння й сміття з дороги прибрано */ return { x, z, yaw }; } return null; }

test('Велосипед і мотоцикл: розганяються, гальмують, повертають у свій бік', () => {
  const S = spotOf(false); assert.ok(S); const [w, p] = start(S.x, S.z);
  const b = ride(w, p, 'bicycle', S.x, S.z, S.yaw); go(w, p, 5, { mz: 1 }); const slow = p.ride.v; assert.ok(slow > 3.5 && slow < 7, `велосипед ${slow}`); go(w, p, 2, { jump: true }); assert.ok(Math.abs(p.ride.v) < 0.5); const y0 = p.ride.yaw; go(w, p, 2, { mz: 1, mx: 1 }); assert.ok(p.ride.yaw < y0 - 0.3, 'праворуч'); assert.ok(p.ride.lean < 0); dismount(w, p); assert.equal(p.ride, undefined); assert.ok(Math.hypot(p.x - b.x, p.z - b.z) < 2.5);
  p.x = S.x; p.z = S.z; const m = ride(w, p, 'moto', S.x, S.z, S.yaw); go(w, p, 5, { mz: 1 }); assert.ok(p.ride.v > slow * 1.6, `мотоцикл ${p.ride.v}`); assert.ok(m.fuel < RIDES.moto.tank); assert.ok(Math.hypot(m.x - S.x, m.z - S.z) > 40); m.fuel = 0; const v = p.ride.v; go(w, p, 1, { mz: 1 }); assert.ok(p.ride.v < v, 'без пального не тягне');
});
test('Удар об стіну на швидкості викидає з сідла', () => {
  const S = spotOf(false), [w, p] = start(S.x, S.z), r = ride(w, p, 'moto', S.x, S.z, S.yaw), c = { x: S.x - Math.sin(S.yaw) * 60, z: S.z - Math.cos(S.yaw) * 60 }; const h = map.terrain.height(c.x, c.z), wall = { cyl: true, x: c.x, z: c.z, r: 6, minY: h - 3, maxY: h + 6 }; map.col.addBox ? map.col.addBox(wall) : map.col.add(wall); go(w, p, 9, { mz: 1 }); assert.equal(p.ride, undefined); assert.ok(p.hp < 100); assert.ok(r.hp < RIDES.moto.hp); wall.gone = true;
});
test('Човен пливе водою, на берег не виїде, пасажир їде разом', () => {
  const S = spotOf(true); assert.ok(S); const [w, p] = start(S.x, S.z), r = ride(w, p, 'motorboat', S.x, S.z, S.yaw), q = w.addPlayer('b', {}); q.x = r.x; q.z = r.z; mount(w, q, r); assert.equal(q.ride.seat, 1); go(w, p, 6, { mz: 1 }); w.movePlayer(q, press, 1 / 30); assert.ok(Math.hypot(r.x - S.x, r.z - S.z) > 25); assert.equal(r.y, 0); assert.ok(Math.hypot(q.x - r.x, q.z - r.z) < 2); go(w, p, 400, { mz: 1 }); assert.ok(map.terrain.height(r.x, r.z) < -0.3);
});
test('Багажник, збереження й пальне', () => {
  const S = spotOf(false), [w, p] = start(S.x, S.z), r = ride(w, p, 'moto', S.x, S.z); dismount(w, p); assert.ok(nearbyRides(w, p).includes(r)); assert.ok(w.nearbyBoxes(p).includes(r)); const it = w.make('beans'); r.cargo.push(Object.assign(it, { x: 0, y: 0 })); assert.equal(w.locate(p, it.uid)?.it, it); r.fuel = 1; p.gear.carry = w.make('jerrycan'); useRide(w, p, r); assert.ok(r.fuel > 12); mount(w, p, r); const d = JSON.parse(JSON.stringify(w.save())), n = new World({ map, seed: 5 }); assert.ok(n.load(d)); const s = n.rides.find((k) => k.uid === r.uid); assert.equal(s.cargo.length, 1); assert.equal([...n.players.values()][0].ride, undefined);
});
test('По Зоні стоять велосипеди, мотоцикли й човни', () => {
  const n = { trailer: 0, bicycle: 0, moto: 0, rowboat: 0, motorboat: 0 }, seen = new Map(), m = new ZoneMap(); for (const p of m.places.filter((_, i) => i % 5 === 0)) { m.focus([{ x: p.x, z: p.z }], 99); for (const ch of m.chunks.values()) seen.set(ch.ci, ch); }
  for (const ch of seen.values()) for (const s of rideSpots(m, ch, m.cfg.seed)) { n[s.kind]++; assert.deepEqual(rideSpots(m, ch, m.cfg.seed)[0] !== undefined, true); }
  for (let ci = 0; ci < m.n * m.n; ci += 3) { const O = m.origin(ci); if (m.terrain.height(O.x, O.z) < 0.5) for (const s of rideSpots(m, { ci, x: O.x, z: O.z, buildings: [] }, m.cfg.seed)) { n[s.kind]++; assert.ok(m.terrain.height(s.x, s.z) < -0.4); } }
  assert.ok(n.bicycle > 1 && n.moto > 0 && n.rowboat > 2 && n.motorboat > 0 && n.trailer > 0, JSON.stringify(n));
});
