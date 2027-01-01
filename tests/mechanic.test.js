import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { VEHICLES, makeCar, slotsOf } from '../src/sim/vehicles.js';
import { chairsOf } from '../src/sim/chairs.js';
import { PARTSPOTS } from '../src/sim/partspots.js';
import { aimPart, spotOf } from '../src/sim/mechanic.js';
import { eyeOf } from '../src/sim/household.js';
import { rackFree, racksOf } from '../src/sim/racks.js';
import { seatBy } from '../src/sim/seats.js';

const map = generateWorld(), T = map.terrain; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => [];
const start = (type) => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p', { x: 0, z: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; const v = makeCar(w, { type, x: 0, z: 0, yaw: 0 }, true); w.vehicles.push(v); p.input = { mx: 0, mz: 0, yaw: 0, pitch: 0 }; w.giveOrDrop(p, w.make('toolbox')); return { w, p, v }; };
const run = (w, sec) => { for (let i = 0; i < sec * 30; i++) { w.zombies = []; w.animals = []; w.step(1 / 30); } };
/** Стати збоку від деталі й глянути їй у середину. */
const look = (p, v, slot, from) => { const B = spotOf(v.type, slot), c = [(B[0] + B[1]) / 2, (B[2] + B[3]) / 2, (B[4] + B[5]) / 2], V = VEHICLES[v.type]; [p.x, p.z] = from ?? [Math.sign(c[0] || 1) * (V.wid / 2 + 0.75), c[2]]; p.y = 5; const y = 5 + eyeOf(p), dx = c[0] - p.x, dy = 5 + c[1] - y, dz = c[2] - p.z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); p.input.yaw = p.yaw; p.input.pitch = p.pitch; return aimPart(p.world, p); };

test('Кожне авто має габарити своїх деталей, а кожне крісло гніздо', () => {
  for (const t in VEHICLES) { for (const s of ['seat', ...chairsOf(t), 'doorL', 'doorR', 'trunk']) assert.ok(PARTSPOTS[t]?.[s], `${t} ${s}`); assert.ok(slotsOf(t).includes('pass')); assert.equal(new Set(slotsOf(t)).size, slotsOf(t).length); }
});
test('Деталь під прицілом: двері, двигун під капотом, крісло; U знімає й ставить', () => {
  for (const t of ['niva', 'raptor3', 'golf', 'zaz']) {
    const { w, p, v } = start(t); p.world = w; for (const s of ['doorL', 'doorR']) assert.equal(look(p, v, s)?.slot, s, `${t} ${s}`);
    assert.notEqual(look(p, v, 'r1L')?.slot, 'r1L', 'крізь зачинені двері крісла не дістати'); v.open = { doorL: true, rearL: true }; assert.equal(look(p, v, 'r1L')?.slot, 'r1L', `${t} крісло`);
    if (t !== 'zaz') { const B = spotOf(t, 'battery'), at = [VEHICLES[t].wid / 2 + 0.4, B[4] - 0.2]; assert.notEqual(look(p, v, 'battery', at)?.slot, 'battery'); v.open.hood = true; assert.equal(look(p, v, 'battery', at)?.slot, 'battery', t); assert.equal(look(p, v, 'gen', at)?.slot, 'gen', t); }
  }
  const { w, p, v } = start('niva'); p.world = w; look(p, v, 'wheel1'); assert.notEqual(aimPart(w, p)?.slot, 'wheel1', 'колеса без U'); w.action('p', { type: 'part' }); run(w, 14); assert.ok(v.att.wheel1);
});
test('Колесо руками: E знімає в руки, E ставить назад; двері й кришки E не краде', () => {
  for (const t in VEHICLES) {
    const { w, p, v } = start(t); p.world = w; for (const slot of ['wheel1', 'wheel4']) { look(p, v, slot); const f = w.findInteract(p); assert.deepEqual([f?.kind, f?.slot], ['wheel', slot], `${t} ${slot}`); }
    const own = v.att.wheel1.uid; look(p, v, 'wheel1'); w.action('p', { type: 'interact' }); assert.ok(v.att.wheel1, 'не миттєво'); run(w, 5); assert.equal(v.att.wheel1, null, t); assert.equal(p.gear.carry?.uid, own, 'у руках, не в сумці'); for (const l of w.loot.values()) if (l.it.item === 'toolbox') { l.x = p.x + Math.sign(p.x); l.z = p.z; } // скринька випала з рук: хай лежить за спиною, не під прицілом
    look(p, v, 'wheel4'); w.action('p', { type: 'interact' }); run(w, 5); assert.ok(v.att.wheel4, 'руки зайняті'); look(p, v, 'wheel1'); w.action('p', { type: 'interact' }); run(w, 5); assert.equal(v.att.wheel1?.uid, own); assert.ok(!p.gear.carry);
    look(p, v, 'doorL'); assert.equal(w.findInteract(p)?.kind, 'car', `${t} двері`);
  }
  const { w, p, v } = start('golf'); p.world = w; v.att.wheel1 = null; look(p, v, 'wheel1'); assert.notEqual(w.findInteract(p)?.kind, 'wheel', 'без колеса в руках ставити нічого');
});
test('Знято заднє крісло: сісти нема куди, а на його місце стає діжка', () => {
  const { w, p, v } = start('niva'); p.world = w; v.open = { doorL: true }; const drum = w.make('drumbox'); assert.ok(racksOf('niva').includes('bay_r1L')); assert.equal(rackFree(v, 'bay_r1L'), false);
  look(p, v, 'r1L'); w.action('p', { type: 'part' }); run(w, 5); assert.equal(v.att.r1L, null); assert.ok(v.att.r1R && v.att.seat, 'решта крісел на місці'); assert.equal(rackFree(v, 'bay_r1L'), true); assert.notEqual(seatBy(v, 'doorL'), 'r1L');
  const chair = p.gear.carry ?? [...w.loot.values()].find((l) => l.it.item === 'seat')?.it; assert.equal(chair?.item, 'seat'); if (p.gear.carry) { p.gear.carry = null; w.dropNear(p, chair); }
  p.gear.carry = drum; w.action('p', { type: 'stow', uid: 0 }); assert.ok(w.put(p, drum.uid, { kind: 'att', owner: v.uid, slot: 'bay_r1L' }) !== false); assert.equal(v.att.bay_r1L, drum); look(p, v, 'r1L'); w.mount(p, v.uid, 'r1L'); run(w, 5); assert.equal(v.att.r1L, null, 'спершу забрати діжку');
  w.enterCar(p, v, 'r1L'); assert.equal(p.vehicle, null); const data = JSON.parse(JSON.stringify(v.att)); assert.equal(data.bay_r1L.item, 'drumbox');
});
