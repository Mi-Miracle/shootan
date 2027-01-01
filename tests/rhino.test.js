import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { DRIVE, VEHICLES, bareFrame, makeCar, mountTrouble, slotsOf } from '../src/sim/vehicles.js';
import { spotOf } from '../src/sim/mechanic.js';
import { eyeOf } from '../src/sim/household.js';
import { SPEC } from '../src/client/carspecs.js';
import { DECKS } from '../src/sim/decks.js';
import { GUNRACKS, RACKS, bedSpares, rackFits, rackFree } from '../src/sim/racks.js';
import { hitCar, plated } from '../src/sim/damage.js';
import { ITEMS } from '../src/sim/items.js';
import { ZoneMap } from '../src/sim/zone.js';
import { lookOf } from '../src/sim/paints.js';

const map = generateWorld(), T = map.terrain; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => [];
const start = (type) => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p', { x: 0, z: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; const v = makeCar(w, { type, x: 0, z: 0, yaw: 0 }, true); w.vehicles.push(v); p.world = w; w.giveOrDrop(p, w.make('toolbox')); for (const l of w.loot.values()) l.x -= 1.2; return { w, p, v }; }; // ящик падає навмання: хай не лежить під прицілом
const run = (w, sec) => { for (let i = 0; i < sec * 30; i++) { w.zombies = []; w.animals = []; w.step(1 / 30); } };
const face = (p, x, z, c) => { Object.assign(p, { x, z, y: 5 }); const y = 5 + eyeOf(p), dx = c[0] - x, dy = 5 + c[1] - y, dz = c[2] - z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); p.input = { mx: 0, mz: 0, yaw: p.yaw, pitch: p.pitch }; };
const mid = (type, slot) => { const B = spotOf(type, slot); return [(B[0] + B[1]) / 2, (B[2] + B[3]) / 2, (B[4] + B[5]) / 2]; };

test('Носоріг: клас «Топ», розміри з плану, важчий і повільніший за інші пікапи', () => {
  const d = VEHICLES.rhino; assert.equal(d.cls, 4); assert.ok(Math.abs(d.len - 5.5) < 0.05 && Math.abs(d.wid - 2.1) < 0.05 && Math.abs(d.h - 2) < 0.05); assert.ok(Math.abs(d.wheelR * 2 - 0.9) < 0.01);
  for (const o of ['raptor2', 'raptor3']) { assert.ok(d.mass > VEHICLES[o].mass && d.max < VEHICLES[o].max); assert.ok(DRIVE.rhino.thirst > DRIVE[o].thirst); }
  const looks = new Set(Array.from({ length: 30 }, (_, i) => { const l = lookOf({ type: 'rhino', color: i / 30 }); return `${l.c} ${l.art}`; })); assert.deepEqual([...looks].sort(), ['olive forest', 'olive none', 'sand desert']);
});
test('Дві запаски возить пікап класу «Топ», нижчі по одній', () => {
  for (const t in VEHICLES) assert.equal(slotsOf(t).includes('spare2'), ['raptor2', 'raptor3', 'rhino', 'nomad'].includes(t), t); for (const t of ['pickup', 'raptor']) assert.ok(slotsOf(t).includes('spare1'), t);
});
for (const type of ['pickup', 'raptor', 'raptor2', 'raptor3', 'rhino', 'nomad']) test(`${type}: запаску зняти з кузова й поставити замість пробитого колеса`, () => {
  const { w, p, v } = start(type), V = VEHICLES[type], S = slotsOf(type).includes('spare2') ? 'spare2' : 'spare1', X = (V.wid / 2 + 0.45) * (S === 'spare2' ? 1 : -1), top = v.att[S].uid; v.att.wheel1.flat = true; const c = mid(type, S);
  face(p, X, c[2], c); assert.equal(w.findInteract(p)?.slot, S); w.action('p', { type: 'interact' }); run(w, 3); assert.equal(v.att[S], null, 'знято');
  const fresh = p.gear.carry, old = v.att.wheel1, hub = () => { face(p, -V.wid / 2 - 0.75, -V.base / 2, mid(type, 'wheel1')); w.action('p', { type: 'interact' }); run(w, 5); }; assert.equal(fresh?.uid, top, 'запаска в руках');
  hub(); assert.equal(v.att.wheel1, old, 'з ношею в руках не зняти'); p.gear.carry = null; hub(); assert.equal(v.att.wheel1, null); assert.equal(p.gear.carry, old, 'пробите в руках'); // запаску поклали поруч
  p.gear.carry = fresh; hub(); assert.equal(v.att.wheel1.uid, top, 'стало ціле'); p.gear.carry = old;
  face(p, X, c[2], c); w.action('p', { type: 'interact' }); run(w, 3); assert.equal(v.att[S], old, 'пробите назад у кузов');
});
test('Запаски стоять сторч поруч за кабіною: не крізь підлогу, борти, одна одну й скриню на краю', () => {
  for (const type of ['pickup', 'raptor', 'raptor2', 'raptor3', 'rhino', 'nomad']) { const Z = bedSpares(type), S = SPEC[type], r = VEHICLES[type].wheelR, h = S.width / 2, [z0, z1, floor] = DECKS[type].bed, a = Z.spare1, b = Z.spare2 ?? [-a[0], a[1], a[2]];
    assert.deepEqual([-a[0], a[1], a[2]], b, type); assert.ok(b[0] - a[0] > S.width && b[0] + h < VEHICLES[type].wid / 2 - 0.2, `${type}: борти`); assert.ok(b[1] - r >= floor && b[1] - r < floor + 0.05, `${type}: підлога`); assert.ok(b[2] - r >= z0 - 0.01, `${type}: кабіна`);
    const edge = RACKS[type].find((q) => q[1].startsWith('Кузов, край')); assert.ok(edge[4] - edge[7] / 2 >= b[2] + r - 0.02 && edge[4] + edge[7] / 2 <= z1 + 0.01, `${type}: край`); assert.ok(rackFree(start(type).v, edge[0]), type); assert.ok(rackFits(type, edge[0], ITEMS.woodchest), type); }
});
test('Запаска й скриня не стоять на одному місці', () => {
  for (const type of ['pickup', 'raptor', 'raptor2', 'raptor3', 'rhino', 'nomad']) { const { w, v } = start(type), S = bedSpares(type); for (const s of S.clash.spare1) assert.ok(!rackFree(v, s)); v.att.spare1 = null; if (S.spare2) v.att.spare2 = null; for (const s of S.clash.spare1) assert.ok(rackFree(v, s)); v.att[S.clash.spare1[0]] = w.make('woodchest'); assert.ok(mountTrouble(v, 'spare1', {}, true)); }
});
test('Старе збереження: «Сапсан» без запасок не дістає дармових коліс і лишає скрині', () => {
  const { w, v } = start('raptor2'); delete v.att.spare1; delete v.att.spare2; v.att.rack1 = w.make('woodchest'); const data = JSON.parse(JSON.stringify(w.save())), u = new World({ map, seed: 5 }); u.load(data); const n = u.vehicles.find((q) => q.type === 'raptor2'); assert.equal(n.att.spare1, null); assert.equal(n.att.spare2, null); assert.equal(n.att.rack1?.item, 'woodchest');
});
test('Зброя на задньому склі: повісити з рук і взяти в руки, замкнене авто не віддає', () => {
  const { w, p, v } = start('rhino'), c = GUNRACKS.rhino.gun1, ak = w.make('ak'); p.gear.carry = ak; p.held = ak.uid; ak.ammo = 7;
  face(p, 1.5, 2.2, c); const f = w.findInteract(p); assert.equal(f?.kind, 'gunrack'); w.action('p', { type: 'interact' }); assert.equal(v.att[f.slot]?.uid, ak.uid); assert.ok(!p.gear.carry);
  assert.equal(v.att[f.slot].ammo, 7); v.alarm = { on: true, owner: 'x' }; w.action('p', { type: 'interact' }); const kept = v.att[f.slot]?.uid; v.alarm = null; assert.equal(kept, ak.uid, 'замкнене');
  w.action('p', { type: 'interact' }); assert.equal(v.att[f.slot], null); assert.equal(p.held, ak.uid, 'у руках');
  face(p, 0, -4, c); assert.notEqual(w.findInteract(p)?.kind, 'gunrack', 'крізь кабіну не дістати');
  const knife = w.make('knife'); p.gear.carry = knife; p.held = knife.uid; face(p, 1.5, 2.2, c); assert.notEqual(w.findInteract(p)?.kind, 'gunrack');
});
test('Броня: скло й кузов тримають довше, пасажирів прикрито, доки скло ціле', () => {
  const shots = (type) => { const { w, v } = start(type); let n = 0; while (!v.wear.glass.left && n < 200) { hitCar(w, v, -VEHICLES[type].wid / 2, 5 + VEHICLES[type].belt + 0.15, 0.2, ITEMS.ak, null); n++; } return n; };
  const a = shots('rhino'), b = shots('raptor3'); assert.ok(a >= 8 && a < 60, `${a}`); assert.ok(b >= 2 && b <= 8 && a > b * 3, `${b}`);
  const { v } = start('rhino'); assert.ok(plated(v, -10, 0)); v.open = { doorL: true }; assert.ok(!plated(v, -10, 0)); assert.ok(plated(v, 10, 0)); v.wear.glass.right = 1; assert.ok(!plated(v, 10, 0)); assert.ok(!plated(start('raptor3').v, 10, 0));
  const q = start('rhino').v; bareFrame(q); assert.equal(q.att.spare1, null);
});
test('У «Носорога» п’ять можливих місць у Зоні', () => {
  const l = new ZoneMap().plan.cars.filter((c) => c.z < 11664 && c.type === 'rhino'); assert.deepEqual(l.map((c) => c.rare), [0, 1, 2, 3, 4]);
});
