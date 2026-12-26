import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { FLUID, TICK } from '../src/sim/config.js';
import { levelOf } from '../src/sim/fluids.js';
import { carTrouble, cooled, makeCar } from '../src/sim/vehicles.js';

const map = new ZoneMap();
function yard(type = 'niva') { const w = new World({ map, seed: 7 }), p = w.addPlayer(1); w.life.visit(900, 8200); w.happen.next = w.storm.t = 1e9; Object.assign(p, { x: 900, z: 8200, y: map.terrain.height(900, 8200) + 0.05, vehicle: null, cheat: { god: true } }); const v = makeCar(w, { type, x: 902, z: 8200, yaw: 0 }, true); w.vehicles = [v]; for (let i = 0; i < 20; i++) step(w); return [w, p, v]; }
function step(w, n = 1) { for (let i = 0; i < n; i++) { w.zombies = []; w.animals = []; w.step(TICK); } }
const wait = (w, s) => step(w, Math.ceil(s / TICK));
/** Крутить двигун швидко: самі лише чверті секунди. */
async function rev(w, v, s, gas = 1) { const { stepFluids } = await import('../src/sim/fluids.js'); for (let i = 0; i < s * 4; i++) { v.throttle = gas; stepFluids(w, v, 0.25); } }

test('Вода й мастило: їзда їх витрачає, але на довгу дорогу вистачає', async () => {
  const [w, p, v] = yard(); w.enterCar(p, v); await rev(w, v, 600); assert.ok(levelOf(v, 'oil') < 0.9 && levelOf(v, 'oil') > 0.7); assert.ok(levelOf(v, 'water') > 0.8); assert.ok(v.heat > 0.95 && v.heat <= 1.001, `${v.heat}`); assert.ok(!v.boiled); const oil = v.oil; v.cut = true; await rev(w, v, 60, 0); assert.equal(v.oil, oil, 'заглушений не витрачає'); assert.ok(v.heat < 1);
});
test('Без води двигун закипає й глухне, вода його рятує', async () => {
  const [w, p, v] = yard(); v.water = 0; const hp = v.hp; w.enterCar(p, v); await rev(w, v, 30); w.drainEvents(); await rev(w, v, 130); assert.ok(v.boiled); assert.match(carTrouble(v), /закипів/); assert.ok(v.hp < hp); const ev = w.drainEvents(); assert.ok(ev.some((e) => e.type === 'boil')); assert.ok(ev.some((e) => e.type === 'say' && /перегрів/.test(e.text ?? '')));
  w.leaveCar(p); w.giveOrDrop(p, w.make('watercan', 1, { water: 20 })); w.action(1, { type: 'fluid', uid: v.uid, what: 'water' }); assert.equal(p.action?.type, 'fluid'); assert.ok(v.open.hood, 'капот відчинено'); wait(w, FLUID.time + 0.2); assert.ok(levelOf(v, 'water') > 0.95, `${v.water}`); const can = [...Object.values(p.gear), ...Object.values(p.gear).flatMap((g) => g?.cargo ?? []), ...w.nearbyLoot(p).map((l) => l.it)].find((i) => i?.item === 'watercan'); assert.ok(can.water < 20 && can.water > 0); await rev(w, v, 120); assert.ok(!v.boiled); assert.equal(carTrouble(v), null);
});
test('Мастило: без нього двигун зношується, каністра ділиться на кілька разів', async () => {
  const [w, p, v] = yard(); v.oil = 0; const hp = v.hp; w.enterCar(p, v); await rev(w, v, 40); assert.ok(v.hp < hp - 5); w.leaveCar(p); w.action(1, { type: 'fluid', uid: v.uid, what: 'oil' }); assert.equal(p.action, null, 'нема чим'); w.giveOrDrop(p, w.make('motoroil')); v.oil = 0.6; w.action(1, { type: 'fluid', uid: v.uid, what: 'oil' }); wait(w, FLUID.time + 0.2); assert.equal(levelOf(v, 'oil'), 1); v.oil = 0; w.action(1, { type: 'fluid', uid: v.uid, what: 'oil' }); wait(w, FLUID.time + 0.2); assert.ok(v.oil > 0.3 && v.oil < 1); w.action(1, { type: 'fluid', uid: v.uid, what: 'oil' }); assert.equal(p.action, null, 'скінчилося');
});
test('«Запорожцю» вода не потрібна, а старе збереження без рівнів їде', async () => { const [w, p, v] = yard('zaz'); assert.ok(!cooled('zaz')); v.water = 0; w.enterCar(p, v); await rev(w, v, 400); assert.ok(!v.boiled); delete v.water; delete v.oil; assert.equal(carTrouble(v), null); await rev(w, v, 5); assert.ok(v.oil > 0.7); });
