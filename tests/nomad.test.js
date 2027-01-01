import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { DRIVE, VEHICLES, makeCar, slotsOf } from '../src/sim/vehicles.js';
import { rackFits, rackFree } from '../src/sim/racks.js';
import { hasWinch } from '../src/sim/tow.js';
import { ITEMS } from '../src/sim/items.js';
import { ZoneMap } from '../src/sim/zone.js';
import { SPEC } from '../src/client/carspecs.js';

const map = generateWorld(), T = map.terrain; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => [];
const start = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p', { x: 1.6, z: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; const v = makeCar(w, { type: 'nomad', x: 0, z: 0, yaw: 0 }, true); w.vehicles.push(v); return { w, p, v }; };

test('Кочівник: клас «Топ», середній розмір, висока посадка, лебідка', () => {
  const d = VEHICLES.nomad, S = SPEC.nomad; assert.equal(d.cls, 4); assert.ok(Math.abs(d.len - 5.3) < 0.05); assert.ok(d.len < VEHICLES.rhino.len && d.mass < VEHICLES.rhino.mass); assert.ok(hasWinch(start().v));
  assert.ok(S.sill >= SPEC.raptor2.sill, 'поріг не нижчий за «Сапсана»'); for (const o of ['raptor2', 'raptor3', 'rhino']) assert.ok(DRIVE.nomad.thirst < DRIVE[o].thirst && d.tank > VEHICLES[o].tank, o);
});
test('Скриня стає на дах окремою річчю, а запаски займають лише місце біля кабіни', () => {
  const { w, p, v } = start(); assert.ok(slotsOf('nomad').includes('spare2') && v.att.spare1 && v.att.spare2);
  for (const s of ['rack1', 'rack2']) { assert.equal(v.att[s], null, 'з майстерні дах порожній'); assert.ok(rackFree(v, s)); for (const i of ['woodchest', 'metalchest', 'ammocrate', 'drumbox', 'roofbox']) assert.ok(rackFits('nomad', s, ITEMS[i]), `${s} ${i}`); }
  const box = w.make('woodchest'); p.gear.carry = box; p.held = box.uid; w.action('p', { type: 'put', uid: box.uid, to: { kind: 'att', owner: v.uid, slot: 'rack1' } }); assert.equal(v.att.rack1?.uid, box.uid); assert.ok(!p.gear.carry);
  assert.ok(!rackFree(v, 'rack3') && !rackFree(v, 'rack4')); assert.ok(rackFree(v, 'rack5')); v.att.spare1 = v.att.spare2 = null; assert.ok(rackFree(v, 'rack3'));
});
test('Кочівники стоять у Зоні й не чіпають решти авто', () => {
  const cars = new ZoneMap().plan.cars.filter((c) => c.z < 11664), l = cars.filter((c) => c.type === 'nomad'); assert.equal(l.length, 4); assert.deepEqual(cars.slice(-18, -14), l);
});
