// «Бархан»: ралі-рейдова баггі. Запаски в бокових виїмках, двоє людей, найдовший хід підвіски.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { DRIVE, VEHICLES, makeCar, slotsOf, travel } from '../src/sim/vehicles.js';
import { bedSpares, rackFits, rackFree } from '../src/sim/racks.js';
import { ARTS, lookOf } from '../src/sim/paints.js';
import { chairsOf } from '../src/sim/chairs.js';
import { hasWinch } from '../src/sim/tow.js';
import { ITEMS } from '../src/sim/items.js';
import { ZoneMap } from '../src/sim/zone.js';
import { SPEC } from '../src/client/carspecs.js';

const map = generateWorld(), T = map.terrain; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => [];
const start = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p', { x: 1.6, z: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; const v = makeCar(w, { type: 'dune', x: 0, z: 0, yaw: 0 }, true); w.vehicles.push(v); return { w, p, v }; };
const TOP = Object.keys(VEHICLES).filter((k) => VEHICLES[k].cls === 4 && DRIVE[k].ride?.deep);

test('«Бархан»: клас «Топ», лебідка, двоє місць, низький', () => {
  assert.equal(VEHICLES.dune.cls, 4); assert.ok(hasWinch(start().v)); assert.deepEqual(chairsOf('dune'), ['pass']);
  for (const k of ['raptor2', 'raptor3', 'rhino', 'nomad']) assert.ok(VEHICLES.dune.h < VEHICLES[k].h, k);
});
test('«Бархан»: найдовший хід підвіски, і колесо на повному ході не дістає крила', () => {
  for (const k of TOP) if (k !== 'dune') assert.ok(travel('dune').stop > travel(k).stop && DRIVE.dune.ride.eat < DRIVE[k].ride.eat, k);
  assert.ok(travel('dune').stop <= SPEC.dune.lift + SPEC.dune.gap);
});
test('«Бархан»: запаски в бокових виїмках, не зачіпають заднього колеса на повному ході, скриня стає під панель разом із ними', () => {
  const { w, p, v } = start(), V = VEHICLES.dune, r = V.wheelR, S = slotsOf('dune'), Z = bedSpares('dune'); assert.ok(S.includes('spare1') && S.includes('spare2')); assert.ok(v.att.spare1 && v.att.spare2);
  for (const n of ['spare1', 'spare2']) { const [x, y, z] = Z[n]; assert.ok(Math.hypot(V.base / 2 - z, y - r - travel('dune').stop) > 2 * r, n); assert.ok(z - r > VEHICLES.dune.seat[2] + 0.45 && Math.abs(x) + SPEC.dune.width / 2 < V.wid / 2, n); }
  const box = w.make('woodchest'); p.gear.carry = box; p.held = box.uid; assert.ok(rackFits('dune', 'rack1', ITEMS.woodchest) && rackFree(v, 'rack1')); w.action('p', { type: 'put', uid: box.uid, to: { kind: 'att', owner: v.uid, slot: 'rack1' } }); assert.equal(v.att.rack1?.uid, box.uid);
});
test('«Бархан»: завжди у своїй лівреї, стоїть у Зоні останнім у списку авто', () => {
  assert.ok(ARTS.raid); for (let uid = 1; uid < 12; uid++) assert.equal(lookOf({ type: 'dune', uid, color: uid * 0.09 }).art, 'raid');
  const cars = new ZoneMap().plan.cars, l = cars.filter((c) => c.type === 'dune'); assert.equal(l.length, 4); assert.deepEqual(cars.slice(-4), l);
});
