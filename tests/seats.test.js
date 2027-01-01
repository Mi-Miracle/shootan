import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BATTERY } from '../src/sim/config.js';
import { cabinAct, running } from '../src/sim/cabin.js';
import { havensOf } from '../src/sim/haven.js';
import { LEAVES, aimCar, board, doorsOf, exitDoor, seatsOf } from '../src/sim/seats.js';
import { gearTop, VEHICLES, carTrouble, chargeOf, makeCar, toWorld } from '../src/sim/vehicles.js';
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
const use = (w, p, hold = false) => w.action(p.id, { type: 'interact', hold }), run = (w, s) => { for (let i = 0; i < s * 20; i++) w.step(0.05); };

test('Двері й сидіння збігаються з кузовом', () => {
  for (const t of Object.keys(VEHICLES)) { const S = SPEC[t], l = seatsOf(t).filter((q) => !q.stand); assert.equal(doorsOf(t).length, S.doors.length * 2, t); assert.equal(l.length, 2 + (S.benches ? 4 : (S.salon ?? S.rows).length * 2), t); assert.ok(new Set(l.map((q) => q.id)).size === l.length); for (const q of l) assert.ok(LEAVES.includes(exitDoor({ type: t }, q.id))); if (!S.benches) for (const [i, z] of S.rows.entries()) assert.ok(Math.abs(l.find((q) => q.id === `r${i + 1}L`).at[2] - z) < 0.1, t); }
});
test('Коротке E відчиняє двері, довге сідає на сидіння під прицілом, двигун сам не заводиться', () => {
  for (const type of Object.keys(VEHICLES)) {
    const [w, p, q, v] = yard(type), V = VEHICLES[type]; for (const s of seatsOf(type)) { const side = s.at[0] < 0 ? -1 : 1, d = exitDoor(v, s.id), who = s.id === 'seat' ? p : q, walks = type === 'coach' && d.startsWith('rear'); if (walks) continue; v.riders = {}; v.driver = null; v.idle = 0; v.open = {}; const mid = (d.startsWith('rear') ? SPEC[type].doors[1] : SPEC[type].doors[0]).reduce((a, b) => a + b) / 2;
      stand(w, who, v, side, mid); look(who, v, [side * V.wid / 2, ['truck', 'chumak', 'apc', 'apclab'].includes(type) ? V.wheelR * 2 + 0.1 : 0.8, mid]); let f = w.findInteract(who); assert.equal(f?.door, d, `${type} ${s.id}`); assert.ok(!f.seat); use(w, who); assert.ok(v.open[d], 'двері відчинено'); assert.equal(who.vehicle, null, 'ще надворі');
      look(who, v, [s.at[0], s.at[1] - 0.5, s.at[2] + 0.1]); f = w.findInteract(who); assert.equal(f?.seat, s.id, `${type} ${s.id}: ${JSON.stringify({ d: f?.door, s: f?.seat, p: f?.part })}`); use(w, who, true); assert.equal(who.vehicle, null, 'сідає не вмить'); run(w, 1); assert.equal(who.vehicle, v.uid); assert.equal(who.seat, s.id); assert.equal(s.id === 'seat' ? v.driver : v.riders[s.id], who.id); assert.ok(!running(v), 'двигун мовчить');
      run(w, 0.5); assert.ok(v.open[d], 'двері чекають на E'); use(w, who); assert.ok(!v.open[d] && who.vehicle === v.uid, 'E зачинило двері'); w.leaveCar(who); assert.equal(who.vehicle, null); assert.ok(v.driver === null && !Object.keys(v.riders).length); }
  }
});
test('Під прицілом саме та деталь, на яку дивишся', () => {
  for (const type of Object.keys(VEHICLES)) {
    const [w, p, , v] = yard(type), V = VEHICLES[type], D = SPEC[type].doors, L = V.len / 2, front = V.rear ? 'trunk' : 'hood', back = V.rear ? 'hood' : 'trunk', at = (side, z, to) => { stand(w, p, v, side, z); look(p, v, to); const f = w.findInteract(p); return f?.kind === 'car' ? f : {}; };
    for (const side of [-1, 1]) D.forEach(([a, b], i) => { const n = `${i ? 'rear' : 'door'}${side < 0 ? 'L' : 'R'}`; for (const [z, to] of [[a + 0.1, a + 0.12], [b - 0.1, b - 0.12], [a - 0.4, a + 0.12], [b + 0.4, b - 0.12]]) assert.equal(at(side, z, [side * V.wid / 2, V.post ? 2 : V.belt * 0.7, to]).door, n, `${type} ${n} ${to}`); });
    if (V.hood) { assert.equal(at(-1, V.cabin[0] - 0.5, [0, V.belt, V.cabin[0] - 0.45]).part, front, `${type}: капот збоку`); const [x, z] = toWorld(v, 0.4, -L - 0.8); Object.assign(p, { x, z }); look(p, v, [0.2, V.belt - 0.1, -L]); assert.equal(w.findInteract(p).part, front, `${type}: капот спереду`); }
    { const [x, z] = toWorld(v, 0.5, L + 0.8); Object.assign(p, { x, z }); look(p, v, [type === 'uaz' ? -0.55 : 0.2, V.belt - 0.1, L]); assert.equal(w.findInteract(p).part, v.att[back] === undefined || V.house ? undefined : back, `${type}: ззаду`); if (!V.house && v.att[back] && back === 'trunk') { use(w, p); assert.ok(v.open.trunk); assert.ok(!w.drainEvents().some((e) => e.type === 'boot'), 'інвентар сам не відкривається'); look(p, v, [type === 'uaz' ? -0.55 : 0.1, V.belt - 0.1, L]); use(w, p); assert.ok(!v.open.trunk, `${type}: зачинив`); } }
    const [x, z] = toWorld(v, -V.wid / 2 - 0.8, 0); Object.assign(p, { x, z }); look(p, v, [-V.wid * 2, 1, 0]); assert.equal(w.findInteract(p)?.kind, undefined, 'спиною до авто');
  }
});
test('Маршрутка: пасажир заходить у прохід, тоді сідає в крісло, на яке дивиться', () => {
  const [w, p, q, v] = yard('coach'), [a, b] = SPEC.coach.doors[1]; for (const o of [p, q]) { stand(w, o, v, 1, (a + b) / 2); look(o, v, [1, 1.2, (a + b) / 2]); use(w, o, true); run(w, 1.1); } assert.match(p.seat, /^stand/); assert.match(q.seat, /^stand/); assert.notEqual(p.seat, q.seat);
  const s = seatsOf('coach').find((o) => o.id === 'r3L'), me = seatsOf('coach').find((o) => o.id === p.seat).at, X = s.at[0] - me[0], Y = s.at[1] - 0.55 - me[1], Z = s.at[2] + 0.05 - me[2]; w.setInput(1, { yaw: v.yaw + Math.atan2(-X, -Z), pitch: Math.atan2(Y, Math.hypot(X, Z)) }); run(w, 0.1); assert.equal(w.findInteract(p).seat, 'r3L'); use(w, p); assert.equal(p.seat, 'r3L'); assert.equal(v.riders.r3L, 1); assert.equal(Object.keys(v.riders).length, 2); use(w, p, true); run(w, 1.1); assert.equal(p.vehicle, null);
});
test('Пасажир їде разом, водій лишається за кермом', () => {
  const [w, p, q, v] = yard('lanos'); w.enterCar(p, v); w.enterCar(q, v, 'pass'); assert.equal(v.driver, 1); assert.equal(v.riders.pass, 2); w.setInput(1, { mz: 1, yaw: 0, pitch: 0 }); w.setInput(2, { yaw: 1, pitch: 0 }); run(w, 2); assert.ok(Math.abs(v.speed) > 1); assert.equal(q.x, v.x); w.leaveCar(q); assert.equal(v.driver, 1, 'вийшов лише пасажир'); assert.ok(q.vehicle === null && p.vehicle === v.uid); const s = JSON.parse(JSON.stringify(w.save())); assert.ok(!s.vehicles[0].riders);
});
test('Двигун не глухне, коли водій вийшов; акумулятор сідає й заряджається', () => {
  const [w, p, , v] = yard('niva'); v.att.battery.charge = 0.5; w.enterCar(p, v); assert.ok(chargeOf(v) < 0.5, 'стартер узяв своє'); w.leaveCar(p); assert.ok(running(v)); const c = chargeOf(v), f = v.fuel; run(w, 6); assert.ok(running(v) && chargeOf(v) > c && v.fuel < f); w.drainEvents(); w.enterCar(p, v); assert.ok(w.drainEvents().find((e) => e.type === 'enter').ran, 'вдруге не заводить');
  cabinAct(w, p, { do: 'engine' }); assert.ok(!running(v)); w.leaveCar(p); assert.ok(!running(v), 'заглушив сам: стоїть тихо'); w.enterCar(p, v); cabinAct(w, p, { do: 'engine' }); cabinAct(w, p, { do: 'lights', n: 2 }); const l = chargeOf(v); run(w, 6); assert.ok(chargeOf(v) < l, 'світло садить'); v.att.battery.charge = BATTERY.low / 2; assert.match(carTrouble(v), /Акумулятор сів/); w.leaveCar(p); w.enterCar(p, v); assert.ok(!running(v));
});
test('Двері самі не зачиняються: ні за тим, хто вийшов, ні на ходу', () => {
  const [w, p, , v] = yard('raptor2'); w.enterCar(p, v); use(w, p); assert.ok(v.open.doorL && p.vehicle === v.uid && !p.board); use(w, p); assert.ok(!v.open.doorL, 'коротке E зачиняє'); use(w, p, true); assert.ok(p.board.out && p.vehicle === v.uid); run(w, 1.1); assert.equal(p.vehicle, null); assert.equal(p.board, null); run(w, 4); assert.ok(v.open.doorL, 'так і стоять відчинені');
  w.enterCar(p, v); w.setInput(1, { mz: 1, yaw: 0, pitch: 0 }); run(w, 1.5); assert.ok(v.speed > 2); assert.ok(v.open.doorL, 'і на ходу'); use(w, p); assert.ok(!v.open.doorL); use(w, p); assert.ok(v.open.doorL, 'E відчиняє й зачиняє на ходу');
});
test('На ходу: довге E відчиняє двері, ще одне це стрибок, а авто котиться далі', () => {
  const [w, p, , v] = yard('raptor2'); w.enterCar(p, v); w.setInput(1, { mz: 1, yaw: 0, pitch: 0 }); run(w, 0.8); assert.ok(v.speed > 2); use(w, p, true); assert.ok(p.vehicle === v.uid && !p.board && v.open.doorL, 'спершу двері'); use(w, p, true); assert.ok(p.board.fast); run(w, 0.65); assert.equal(p.vehicle, null, 'стрибнув'); const s = v.speed; assert.ok(s > 1.5, 'авто не стало'); run(w, 0.5); assert.ok(v.speed > s * 0.6, 'котиться'); run(w, 30); assert.ok(Math.abs(v.speed) < 0.5, 'і спиняється');
});
test('Ручна коробка: Shift вища, Ctrl нижча, кожна передача має свою межу', () => {
  const [w, p, , v] = yard('volga'), sh = (n) => cabinAct(w, p, { do: 'shift', n }); w.enterCar(p, v); sh(1); assert.equal(v.sel, 1, 'автомат сам веде вперед'); cabinAct(w, p, { do: 'gearbox', n: 1 }); w.setInput(1, { mz: 1, yaw: 0, pitch: 0 }); run(w, 4); assert.equal(v.gear, 1); const one = v.speed; assert.ok(one < VEHICLES.volga.max * 0.3, `перша не тягне далі: ${one}`);
  sh(1); run(w, 3); assert.equal(v.gear, 2); assert.ok(v.speed > one * 1.3); const top = v.speed; sh(-1); assert.equal(v.sel, 1, 'нижча вмикається й на швидкості'); run(w, 1); assert.ok(v.speed < top - 1.5, `і гальмує двигуном: ${top} → ${v.speed}`); sh(1); const press = (mz, s) => { w.setInput(1, { mz, yaw: 0, pitch: 0 }); run(w, s); };
  press(-1, 6); assert.ok(v.sel === 2 && Math.abs(v.speed) < 0.1, `S лише гальмує, і передача лишається: ${v.sel}, ${v.speed}`); press(0, 2); assert.equal(v.sel, 2, 'сама не скидається');
  sh(-1); sh(-1); assert.ok(v.neut); press(1, 1); assert.ok(Math.abs(v.speed) < 0.3, 'нейтраль'); sh(-1); assert.ok(v.sel === -1 && !v.neut); press(1, 3); const slow = -v.speed; assert.ok(slow > 2 && slow < gearTop('volga', -1) * 1.05, `перша задня: ${slow}`);
  sh(-1); assert.equal(v.sel, -2); press(1, 5); assert.ok(-v.speed > slow * 1.3 && -v.speed < gearTop('volga', -2) * 1.05, `друга задня: ${v.speed}`); sh(-1); assert.equal(v.sel, -2); press(-1, 5); assert.ok(Math.abs(v.speed) < 0.1 && v.sel === -2, 'S спиняє й на задній');
  sh(1); sh(1); sh(1); press(1, 3); assert.equal(v.gear, 1); for (let i = 0; i < 9; i++) sh(1); assert.equal(v.sel, 4);
});
test('Автомат: S лише гальмує, задній хід вмикають рукою, і в електромобіля теж', () => {
  for (const t of ['volga', 'hybrid']) {
    const [w, p, , v] = yard(t), sh = (n) => cabinAct(w, p, { do: 'shift', n }), press = (mz, s) => { w.setInput(1, { mz, yaw: 0, pitch: 0 }); run(w, s); }; w.enterCar(p, v);
    press(1, 2); assert.ok(v.speed > 3, t); const at = v.speed; sh(-1); assert.ok(v.neut); sh(-1); assert.ok(!v.neut && v.sel === -1, `${t}: задня вмикається й на ходу`); press(1, 0.8); assert.ok(v.speed < at - 0.5, `${t}: задня на ходу гальмує ${at} ${v.speed}`); press(1, 5); assert.ok(v.speed < -2, `${t}: і везе назад ${v.speed}`); sh(1); sh(1); assert.equal(v.sel, 1); press(1, 7); assert.ok(v.speed > 2, `${t}: і знову вперед ${v.speed}`); press(-1, 5); assert.ok(Math.abs(v.speed) < 0.1 && at > 0, `${t}: ${v.speed}`);
    sh(-1); sh(-1); press(1, 3); assert.ok(v.speed < -2 && v.gear < 0, `${t}: назад ${v.speed}`); press(-1, 4); assert.ok(Math.abs(v.speed) < 0.1, `${t}: ${v.speed}`); sh(1); sh(1); press(1, 2); assert.ok(v.speed > 2, t);
  }
});
test('Поки сідає, авто можуть зайняти або зачинити: тоді лишається надворі', () => {
  const [w, p, q, v] = yard('golf'); v.open = { doorL: true }; board(w, p, v, 'seat', 'doorL'); run(w, 0.3); w.setInput(1, { mz: 1 }); const x = p.x; run(w, 0.2); assert.ok(Math.abs(p.x - x) < 0.05, 'ноги зайняті'); w.enterCar(q, v); run(w, 1); assert.equal(p.vehicle, null); assert.equal(p.board, null);
  w.leaveCar(q); v.open = { doorL: true }; board(w, p, v, 'seat', 'doorL'); v.open = {}; run(w, 1.2); assert.equal(p.vehicle, null);
});
test('Після смерті гравець там, де починав гру', () => {
  const w = new World({ map, seed: 4 }), S = havensOf(map)[0].start, p = w.addPlayer(1, S); Object.assign(p, { x: 900, z: 8200 }); w.kill(p, 'fall'); w.action(1, { type: 'respawn' }); assert.ok(p.alive); assert.equal(p.x, S.x); assert.equal(p.z, S.z);
});
test('Пасажир стріляє крізь відчинене вікно, а водій і крізь залізо ні', async () => {
  const { gunner, portOf } = await import('../src/sim/gunport.js'), { makeZombie } = await import('../src/sim/zombies.js');
  const [w, p, , v] = yard('golf'); w.setInput(1, {}); w.zombies = []; w.animals = []; const gun = w.make('ak'); gun.att.mag ??= w.make('magak'); gun.ammo = 30; p.gear.shoulder = gun; w.enterCar(p, v, 'pass', true); assert.equal(gunner(w, p), v); w.hold(p, gun.uid);
  const shots = []; const emit = w.emit.bind(w); w.emit = (e) => { if (e.type === 'shot') shots.push(e); return emit(e); }; const fire = (yaw, pitch = -0.02) => { w.setInput(1, { yaw, pitch }); w.step(); p.cool = 0; w.setInput(1, { yaw, pitch, fire: true, ads: true }); w.step(); w.setInput(1, { yaw, pitch }); w.step(); };
  const right = v.yaw - Math.PI / 2; fire(right); assert.equal(shots.length, 0, 'скло ціле'); v.open = { win: true }; const [x, z] = toWorld(v, 12, 0.1); const foe = makeZombie(w, x, z); w.zombies = [foe]; fire(right, Math.atan2(foe.y + 1.1 - (p.y + 1.15), 12)); assert.equal(shots.length, 1); assert.ok(foe.hp < 100, 'влучив у того, хто за вікном'); assert.equal(v.wear.holes.length, 0, 'своє авто ціле');
  fire(right, -0.8); assert.equal(shots.length, 1, 'у двері не стріляє'); fire(v.yaw); assert.equal(shots.length, 1, 'лобове ціле'); v.wear.glass.front = 1; fire(v.yaw); assert.equal(shots.length, 2);
  gun.ammo = 3; p.action = null; w.action(1, { type: 'eject' }); assert.equal(p.action?.type, 'eject', 'пасажир може перезарядити'); p.action = null; w.leaveCar(p); w.enterCar(p, v, 'seat', true); assert.equal(gunner(w, p), null); w.hold(p, gun.uid); fire(right); assert.equal(shots.length, 2, 'водій не стріляє');
  assert.ok(portOf(v, { ...p, seat: 'pass' }, 0, 1, 0).wait);
});
