import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { FLUID, PLAYER, TICK } from '../src/sim/config.js';
import { levelOf, portAt, portPlan, usePump } from '../src/sim/fluids.js';
import { PORTS, VEHICLES, carTrouble, cooled, makeCar, toWorld } from '../src/sim/vehicles.js';

const map = new ZoneMap();
function yard(type = 'niva') { const w = new World({ map, seed: 7 }), p = w.addPlayer(1); w.life.visit(900, 8200); w.happen.next = w.storm.t = 1e9; Object.assign(p, { x: 900, z: 8200, y: map.terrain.height(900, 8200) + 0.05, vehicle: null, cheat: { god: true } }); const v = makeCar(w, { type, x: 902, z: 8200, yaw: 0 }, true); w.vehicles = [v]; for (let i = 0; i < 20; i++) step(w); return [w, p, v]; }
function step(w, n = 1) { for (let i = 0; i < n; i++) { w.zombies = []; w.animals = []; w.step(TICK); } }
const wait = (w, s) => step(w, Math.ceil(s / TICK));
/** Крутить двигун швидко: самі лише чверті секунди. */
async function rev(w, v, s, gas = 1) { const { stepFluids } = await import('../src/sim/fluids.js'); for (let i = 0; i < s * 4; i++) { v.throttle = gas; stepFluids(w, v, 0.25); } }

let aim = null; const e = (w) => { look(...aim); w.action(1, { type: 'interact' }); }; // крок світу вертає погляд до вводу
/** Стає біля горловини й дивиться на неї. */
function look(w, p, v, what) { aim = [w, p, v, what]; const [px, , pz] = PORTS[v.type][what], D = VEHICLES[v.type], side = what === 'fuel', [x, z] = side ? toWorld(v, D.wid / 2 + 0.6, pz) : toWorld(v, px, Math.sign(pz) * (D.len / 2 + 0.45)); Object.assign(p, { x, z, y: map.terrain.height(x, z) + 0.05, vx: 0, vz: 0 }); const [a, b, c] = portAt(v, what), dx = a - x, dz = c - z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(b - p.y - PLAYER.eye, Math.hypot(dx, dz)); return w.findInteract(p); }
/** Уся робота: кришка, кришка каністри, лити до кінця. */
function pour(w, p, v, what) { const f = look(w, p, v, what); assert.equal(f?.what, what, JSON.stringify(f?.kind)); for (let i = 0; i < 3; i++) { e(w); for (let k = 0; k < 900 && p.action; k++) { step(w); } } }

test('Вода й мастило: їзда їх витрачає, але на довгу дорогу вистачає', async () => {
  const [w, p, v] = yard(); w.enterCar(p, v); await rev(w, v, 600); assert.ok(levelOf(v, 'oil') < 0.9 && levelOf(v, 'oil') > 0.7); assert.ok(levelOf(v, 'water') > 0.8); assert.ok(v.heat > 0.95 && v.heat <= 1.001, `${v.heat}`); assert.ok(!v.boiled); const oil = v.oil; v.cut = true; await rev(w, v, 60, 0); assert.equal(v.oil, oil, 'заглушений не витрачає'); assert.ok(v.heat < 1);
});
test('Без води двигун закипає й глухне, вода його рятує', async () => {
  const [w, p, v] = yard(); v.water = 0; const hp = v.hp; w.enterCar(p, v); await rev(w, v, 30); w.drainEvents(); await rev(w, v, 130); assert.ok(v.boiled); assert.match(carTrouble(v), /закипів/); assert.ok(v.hp < hp); const ev = w.drainEvents(); assert.ok(ev.some((e) => e.type === 'boil')); assert.ok(ev.some((e) => e.type === 'say' && /перегрів/.test(e.text ?? '')));
  w.leaveCar(p); step(w, 3); const can = w.make('watercan', 1); can.water = 20; p.gear.carry = can; assert.notEqual(look(w, p, v, 'water')?.kind, 'port', 'капот зачинено'); v.open = { hood: true }; pour(w, p, v, 'water'); assert.ok(levelOf(v, 'water') > 0.99, `${v.water}`); assert.ok(can.water < 20 && can.water > 0); await rev(w, v, 120); assert.ok(!v.boiled); assert.equal(carTrouble(v), null);
});
test('Мастило: спершу кришка двигуна, далі кришка каністри; скільки встиг, стільки й налив', async () => {
  const [w, p, v] = yard(); v.oil = 0; v.open = { hood: true }; const hp = v.hp; w.enterCar(p, v); await rev(w, v, 40); assert.ok(v.hp < hp - 5); w.leaveCar(p); step(w, 3); const can = w.make('motoroil'); p.gear.carry = can; look(w, p, v, 'oil');
  assert.equal(portPlan(p, v, 'oil').do, 'cap'); e(w); wait(w, FLUID.cap + 0.1); assert.ok(v.cap.oil); assert.equal(portPlan(p, v, 'oil').do, 'lid'); assert.equal(levelOf(v, 'oil'), 0); e(w); wait(w, FLUID.lid + 0.1); assert.ok(can.lid); assert.equal(portPlan(p, v, 'oil').do, 'pour'); e(w); wait(w, 2); const half = v.oil; assert.ok(half > 0.1 && half < 0.6, `${half}`); w.action(1, { type: 'holster' }); step(w, 2); assert.equal(p.action, null); assert.equal(v.oil, half); assert.ok(!can.lid, 'у сумці закрилася'); assert.ok(can.left < 4 && can.left > 2);
  w.takeItem(p, w.locate(p, can.uid)); p.gear.carry = can; for (const g of Object.values(p.gear)) if (g?.cargo) g.cargo = g.cargo.filter((q) => q !== can); look(w, p, v, 'oil'); e(w); wait(w, 1.1); e(w); wait(w, 6); assert.ok(v.oil > 0.9 || p.gear.carry === null); assert.equal(can.left, v.oil < 1 ? 0 : can.left);
  p.gear.carry = null; look(w, p, v, 'oil'); assert.match(portPlan(p, v, 'oil').text, /Закрутити/); w.action(1, { type: 'cap', uid: v.uid, what: 'oil' }); wait(w, FLUID.cap + 0.1); assert.ok(!v.cap.oil);
});
test('Пальне: у бак збоку, каністра ділиться, порожню наповнює колонка; відкрита кришка вихлюпує', async () => {
  const [w, p, v] = yard(); v.fuel = 30; const can = w.make('jerrycan'); p.gear.carry = can; pour(w, p, v, 'fuel'); assert.equal(v.fuel, 42); assert.ok(Math.abs(can.left - 8) < 0.05, `${can.left}`); v.fuel = 0; look(w, p, v, 'fuel'); e(w); wait(w, 5); assert.ok(Math.abs(v.fuel - 8) < 0.1); assert.equal(p.gear.carry, can, 'порожня каністра лишається'); assert.equal(can.left, 0); assert.match(portPlan(p, v, 'fuel').sub, /порожньо/);
  can.lid = true; usePump(w, p, [v]); assert.equal(can.left, 20); v.cap = {}; usePump(w, p, [v]); assert.ok(v.fuel < 9, 'кришку закручено'); v.cap = { fuel: true }; usePump(w, p, [v]); assert.equal(v.fuel, 42);
  w.enterCar(p, v); w.drainEvents(); v.speed = 10; await rev(w, v, 60); assert.ok(v.fuel < 41); assert.ok(w.drainEvents().some((q) => q.type === 'say' && /кришку бака/.test(q.text)));
});
test('Горловини: у кожного авто до всіх можна дотягтися, і видно їх лише зі свого боку', () => {
  for (const type of Object.keys(VEHICLES)) { const [w, p, v] = yard(type); v.open = { hood: true }; for (const what of ['water', 'oil', 'fuel']) { if (what === 'water' && !cooled(type)) { assert.ok(!PORTS[type].water); continue; } if (what === 'oil' && VEHICLES[type].electric) { assert.ok(!PORTS[type].oil); continue; } assert.equal(look(w, p, v, what)?.what, what, `${type}: ${what}`); } v.open = {}; if (VEHICLES[type].hood && PORTS[type].oil) assert.notEqual(look(w, p, v, 'oil')?.kind, 'port'); v.alarm = { on: true, owner: 9 }; assert.notEqual(look(w, p, v, 'fuel')?.kind, 'port', 'чуже замкнене'); }
});
test('«Запорожцю» вода не потрібна, а старе збереження без рівнів їде', async () => { const [w, p, v] = yard('zaz'); assert.ok(!cooled('zaz')); v.water = 0; w.enterCar(p, v); await rev(w, v, 400); assert.ok(!v.boiled); delete v.water; delete v.oil; assert.equal(carTrouble(v), null); await rev(w, v, 5); assert.ok(v.oil > 0.7); });
test('Акумулятор: видно під капотом, знімається в руки й стає назад', () => {
  for (const type of Object.keys(VEHICLES)) { if (!VEHICLES[type].hood) continue; const [w, p, v] = yard(type); v.open = { [VEHICLES[type].rear ? 'trunk' : 'hood']: true }; assert.equal(look(w, p, v, 'battery')?.what, 'battery', type); v.open = {}; assert.notEqual(look(w, p, v, 'battery')?.kind, 'port', `${type}: зачинено`); }
  const [w, p, v] = yard(); v.open = { hood: true }; const it = v.att.battery; it.charge = 0.4; p.gear.carry = null; look(w, p, v, 'battery'); assert.match(portPlan(p, v, 'battery').sub, /40%/); e(w); wait(w, FLUID.clamp + 0.1); assert.equal(v.att.battery, null); assert.equal(p.gear.carry, it); assert.match(carTrouble(v), /акумулятора/);
  look(w, p, v, 'battery'); e(w); wait(w, FLUID.clamp + 0.1); assert.equal(v.att.battery, it); assert.equal(p.gear.carry, null); assert.equal(carTrouble(v), null); w.action(1, { type: 'cap', uid: v.uid, what: 'battery' }); wait(w, 2); assert.equal(v.att.battery, it);
});
test('Електричну Тихоню заряджають: дріт (wires.test.js), акумулятор у руках, заправка', async () => {
  const [w, p, v] = yard('hybrid'), T = VEHICLES.hybrid.tank; v.fuel = 5; assert.equal(look(w, p, v, 'fuel')?.kind, 'port'); assert.equal(portPlan(p, v, 'fuel', w).do, 'none', 'розетки немає'); const b = w.make('battery'); b.charge = 1; p.gear.carry = b; look(w, p, v, 'fuel'); e(w); assert.ok(Math.abs(v.fuel - 5 - T * FLUID.pass) < 0.5, `${v.fuel}`); assert.ok(b.charge < 0.06); p.gear.carry = null;
  const { stepFluids } = await import('../src/sim/fluids.js'); v.plug = true; const f = v.fuel; stepFluids(w, v, 1); assert.equal(v.fuel, f, 'без струму не заряджається'); w.loot.clear(); const hp = v.hp; v.water = 0; v.oil = 0; w.enterCar(p, v); await rev(w, v, 200); assert.ok(!v.boiled && v.hp === hp, 'ні води, ні мастила не треба'); v.cut = false; const g = v.fuel; w.setInput(1, { mz: 1 }); step(w, 400); assert.ok(v.fuel < g, `їзда бере заряд: ${v.speed}`);
});
test('Колії лишаються на багнюці й не лишаються на дорозі чи снігу', async () => {
  const { rutOf, Press } = await import('../src/client/press.js'); const [w, , v] = yard(); w.weather.mud = 0; const dry = rutOf(w, v); w.weather.mud = 1; const wet = rutOf(w, v); assert.ok(wet.k > 0 && wet.life > (dry?.life ?? 0)); w.weather.snow = 1; assert.equal(rutOf(w, v), null); w.weather.snow = 0; const P = new Press(); P.update(w, { x: v.x, z: v.z }, 1); assert.ok(P.cells.size > 50); P.update(w, { x: v.x + 500, z: v.z }, 3); assert.ok(P.cells.size < 50, 'далекі клітинки забуто');
});
