import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BATTERY } from '../src/sim/config.js';
import { cabinAct, running } from '../src/sim/cabin.js';
import { havensOf } from '../src/sim/haven.js';
import { LEAVES, aimSide, board, doorsOf, exitDoor, seatsOf } from '../src/sim/seats.js';
import { VEHICLES, carTrouble, chargeOf, makeCar, toWorld } from '../src/sim/vehicles.js';
import { World } from '../src/sim/world.js';
import { generateZone } from '../src/sim/zone.js';
import { SPEC } from '../src/client/carspecs.js';

const map = generateZone();
function yard(type = 'volga') {
  const w = new World({ map, seed: 3 }), p = w.addPlayer(1), q = w.addPlayer(2); w.life.visit(900, 8200); w.happen.next = 1e9; w.storm.t = 1e9; const v = makeCar(w, { type, x: 904, z: 8200, yaw: 0.4 }, true); w.vehicles = [v]; w.zombies = []; for (const o of [p, q]) stand(w, o, v, -1, 0); return [w, p, q, v];
}
function stand(w, p, v, side, lz) { const V = VEHICLES[v.type], [x, z] = toWorld(v, side * (V.wid / 2 + 0.75), lz); Object.assign(p, { x, z, y: map.terrain.height(x, z), vehicle: null }); }
/** Поглянути на точку в координатах авто. */
function look(p, v, [lx, ly, lz]) { const [x, z] = toWorld(v, lx, lz), dx = x - p.x, dz = z - p.z, dy = v.y + ly - p.y - 1.65; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }
const use = (w, p) => w.action(p.id, { type: 'interact' }), run = (w, s) => { for (let i = 0; i < s * 20; i++) w.step(0.05); };

test('Двері й сидіння збігаються з кузовом', () => {
  for (const t of Object.keys(VEHICLES)) { const S = SPEC[t], l = seatsOf(t); assert.equal(doorsOf(t).length, S.doors.length * 2, t); assert.equal(l.length, 2 + (S.benches ? 4 : (S.salon ?? S.rows).length * 2), t); assert.ok(new Set(l.map((q) => q.id)).size === l.length); for (const q of l) assert.ok(LEAVES.includes(exitDoor({ type: t }, q.id))); if (!S.benches) for (const [i, z] of S.rows.entries()) assert.ok(Math.abs(l.find((q) => q.id === `r${i + 1}L`).at[2] - z) < 0.1, t); }
});
test('Щоб сісти: відчинити двері, тоді глянути на сидіння', () => {
  for (const type of Object.keys(VEHICLES)) {
    const [w, p, q, v] = yard(type); for (const s of seatsOf(type)) { const side = s.at[0] < 0 ? -1 : 1, d = exitDoor(v, s.id), who = s.id === 'seat' ? p : q; v.riders = {}; v.driver = null; v.idle = 0; v.open = {}; const mid = (d.startsWith('rear') ? SPEC[type].doors[1] : SPEC[type].doors[0]).reduce((a, b) => a + b) / 2;
      stand(w, who, v, side, mid); look(who, v, [side * VEHICLES[type].wid / 2, 0.8, mid]); let f = w.findInteract(who); assert.equal(f?.door, d, `${type} ${s.id}`); assert.ok(!f.seat); use(w, who); assert.ok(v.open[d], 'двері відчинено'); assert.equal(who.vehicle, null, 'ще надворі');
      look(who, v, [s.at[0], s.at[1] - 0.6, s.at[2] + 0.1]); f = w.findInteract(who); assert.equal(f?.seat, s.id, `${type} ${s.id}: ${JSON.stringify({ d: f?.door, s: f?.seat })}`); use(w, who); assert.equal(who.vehicle, null, 'сідає не вмить'); run(w, 1); assert.equal(who.vehicle, v.uid); assert.equal(who.seat, s.id); run(w, 0.8); assert.equal(s.id === 'seat' ? v.driver : v.riders[s.id], who.id); assert.ok(!v.open[d], 'двері за собою'); w.leaveCar(who); assert.equal(who.vehicle, null); assert.ok(v.driver === null && !Object.keys(v.riders).length); }
  }
});
test('Пасажир їде разом, водій лишається за кермом', () => {
  const [w, p, q, v] = yard('lanos'); w.enterCar(p, v); w.enterCar(q, v, 'pass'); assert.equal(v.driver, 1); assert.equal(v.riders.pass, 2); w.setInput(1, { mz: 1, yaw: 0, pitch: 0 }); w.setInput(2, { yaw: 1, pitch: 0 }); run(w, 2); assert.ok(Math.abs(v.speed) > 1); assert.equal(q.x, v.x); w.leaveCar(q); assert.equal(v.driver, 1, 'вийшов лише пасажир'); assert.ok(q.vehicle === null && p.vehicle === v.uid); const s = JSON.parse(JSON.stringify(w.save())); assert.ok(!s.vehicles[0].riders);
});
test('Двигун не глухне, коли водій вийшов; акумулятор сідає й заряджається', () => {
  const [w, p, , v] = yard('niva'); v.att.battery.charge = 0.5; w.enterCar(p, v); assert.ok(chargeOf(v) < 0.5, 'стартер узяв своє'); w.leaveCar(p); assert.ok(running(v)); const c = chargeOf(v), f = v.fuel; run(w, 6); assert.ok(running(v) && chargeOf(v) > c && v.fuel < f); w.drainEvents(); w.enterCar(p, v); assert.ok(w.drainEvents().find((e) => e.type === 'enter').ran, 'вдруге не заводить');
  cabinAct(w, p, { do: 'engine' }); assert.ok(!running(v)); w.leaveCar(p); assert.ok(!running(v), 'заглушив сам: стоїть тихо'); w.enterCar(p, v); cabinAct(w, p, { do: 'engine' }); cabinAct(w, p, { do: 'lights', n: 2 }); const l = chargeOf(v); run(w, 6); assert.ok(chargeOf(v) < l, 'світло садить'); v.att.battery.charge = BATTERY.low / 2; assert.match(carTrouble(v), /Акумулятор сів/); w.leaveCar(p); w.enterCar(p, v); assert.ok(!running(v));
});
test('Вихід: зачинені двері спершу відчиняються, на ходу лише стрибок', () => {
  const [w, p, , v] = yard('raptor2'); w.enterCar(p, v); use(w, p); assert.ok(v.open.doorL && p.vehicle === v.uid && !p.board); use(w, p); assert.ok(p.board.out && p.vehicle === v.uid); run(w, 1.1); assert.equal(p.vehicle, null); assert.equal(p.board, null); run(w, 2); assert.ok(!v.open.doorL, 'зачинилися самі');
  w.enterCar(p, v); w.setInput(1, { mz: 1, yaw: 0, pitch: 0 }); run(w, 1.5); assert.ok(v.speed > 2); use(w, p); assert.equal(p.vehicle, v.uid, 'на ходу перепитує'); use(w, p); assert.equal(p.vehicle, null, 'стрибнув');
});
test('Поки сідає, авто можуть зайняти або зачинити: тоді лишається надворі', () => {
  const [w, p, q, v] = yard('golf'); v.open = { doorL: true }; board(w, p, v, 'seat', 'doorL'); run(w, 0.3); w.setInput(1, { mz: 1 }); const x = p.x; run(w, 0.2); assert.ok(Math.abs(p.x - x) < 0.05, 'ноги зайняті'); w.enterCar(q, v); run(w, 1); assert.equal(p.vehicle, null); assert.equal(p.board, null);
  w.leaveCar(q); v.open = { doorL: true }; board(w, p, v, 'seat', 'doorL'); v.open = {}; run(w, 1.2); assert.equal(p.vehicle, null);
});
test('Після смерті гравець там, де починав гру', () => {
  const w = new World({ map, seed: 4 }), S = havensOf(map)[0].start, p = w.addPlayer(1, S); Object.assign(p, { x: 900, z: 8200 }); w.kill(p, 'fall'); w.action(1, { type: 'respawn' }); assert.ok(p.alive); assert.equal(p.x, S.x); assert.equal(p.z, S.z);
});
