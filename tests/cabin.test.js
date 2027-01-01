import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { CABIN, TICK } from '../src/sim/config.js';
import { WAVES, deckOf, odometer, radioRange, revs, running, topSpeed } from '../src/sim/cabin.js';
import { fitAlarm } from '../src/sim/carlock.js';
import { VEHICLES, makeCar } from '../src/sim/vehicles.js';
import { makeZombie } from '../src/sim/zombies.js';
import { Host } from '../src/net/host.js';
import { Replica } from '../src/net/replica.js';
import { SONGS, TUNE_RATE, onAir, render, songLength } from '../src/client/tunes.js';

const map = new ZoneMap(), I0 = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
function drive(type = 'niva') {
  const w = new World({ map, seed: 7 }), p = w.addPlayer(1), q = w.addPlayer(2); w.life.visit(900, 8200); for (const o of [p, q]) Object.assign(o, { x: 900, z: 8200, y: map.terrain.height(900, 8200) + 0.05, vx: 0, vy: 0, vz: 0, grounded: true, vehicle: null, cheat: { god: true } });
  w.happen.next = 1e9; w.storm.t = 1e9; const v = makeCar(w, { type, x: 904, z: 8200, yaw: 0 }, true); w.vehicles = [v]; w.enterCar(p, v); assert.equal(p.vehicle, v.uid); w.drainEvents(); return [w, p, q, v];
}
const run = (w, s) => { for (let i = 0; i < s / TICK; i++) { w.zombies = w.zombies.filter((z) => z.mine); w.animals = []; w.step(TICK); } }, cab = (w, what, more = {}, id = 1) => w.action(id, { type: 'cabin', do: what, ...more });

test('Салон: світло, повороти, двигун і магнітола слухаються лише водія', () => {
  const [w, p, q, v] = drive(); cab(w, 'lights', { n: 1 }, 2); cab(w, 'radio', { what: 'power' }, 2); assert.ok(!v.lights && !v.radio, 'пішому зась');
  for (const [on, high] of [[true, false], [true, true], [false, false]]) { w.action(1, { type: 'light' }); assert.deepEqual([v.lights, !!v.high], [on, high]); }
  cab(w, 'blink', { n: 'R' }); assert.equal(v.blink, 'R'); v.park = false; v.steer = 0.3; run(w, 0.3); v.steer = 0.3; w.players.get(1).input = { ...I0 }; run(w, 3); assert.equal(v.blink, null, 'після повороту гасне сам'); v.park = true; cab(w, 'blink', { n: 'H' }); run(w, 2); assert.equal(v.blink, 'H'); cab(w, 'blink', { n: 'junk' }); assert.equal(v.blink, 'H');
  cab(w, 'radio', { what: 'st', n: 99 }); assert.equal(v.radio.st, WAVES.length - 1); cab(w, 'radio', { what: 'step', n: 1 }); assert.equal(v.radio.st, 0); cab(w, 'radio', { what: 'vol', n: 1e9 }); assert.equal(v.radio.vol, 10); cab(w, 'radio', { what: 'vol', n: 'x' }); assert.equal(v.radio.vol, 1);
  assert.ok(running(v)); cab(w, 'engine'); assert.ok(!running(v)); assert.equal(revs(v).rpm, 0); const x = v.x, z = v.z, fuel = v.fuel; p.input = { ...I0, mz: 1 }; run(w, 2); assert.ok(Math.hypot(v.x - x, v.z - z) < 0.5, 'заглушене не їде'); assert.equal(v.fuel, fuel); cab(w, 'engine'); run(w, 3); assert.ok(Math.hypot(v.x - x, v.z - z) > 3, 'заведене їде');
  assert.ok(revs(v).rpm > 0.1 && revs(v).gear > 0); const km = odometer(v); run(w, 12); assert.ok(odometer(v) > km, 'одометр крутиться');
});
test('Салон: без акумулятора нічого не світить і не грає', () => {
  const [w, p, , v] = drive(); cab(w, 'lights', { n: 2 }); cab(w, 'radio', { what: 'power' }); cab(w, 'dome'); assert.ok(radioRange(v) > 0); v.att.battery = null; run(w, 0.6); assert.ok(!v.lights && !v.high && !v.dome && !v.radio.on); w.drainEvents(); cab(w, 'radio', { what: 'power' }); cab(w, 'horn', { n: 1 }); assert.ok(!v.radio.on && !v.horn); assert.ok(w.drainEvents().some((e) => e.type === 'say' && e.player === p.id));
});
test('Сигнал: тримається, доки натиснуто, сам не довше за межу, і кличе зомбі', () => {
  const [w, , , v] = drive(), z = makeZombie(w, v.x + 70, v.z); z.mine = true; z.state = 'idle'; w.zombies = [z]; const d = Math.hypot(z.x - v.x, z.z - v.z); cab(w, 'horn', { n: 1 }); assert.ok(v.horn); run(w, 1); assert.ok(v.horn); cab(w, 'horn', { n: 0 }); assert.ok(!v.horn); cab(w, 'horn', { n: 1 }); run(w, CABIN.horn + 0.6); assert.ok(!v.horn, 'залиплу клавішу відпускає'); assert.ok(z.state !== 'idle' || Math.hypot(z.x - v.x, z.z - v.z) < d - 1, 'зомбі почув'); cab(w, 'horn', { n: 1 }); w.leaveCar(w.players.get(1)); assert.ok(!v.horn);
});
test('Магнітола: гучність і вікна міняють відстань, грає й без водія, замок її не вимикає', () => {
  const [w, p, , v] = drive(); cab(w, 'radio', { what: 'st', n: 2 }); cab(w, 'radio', { what: 'vol', n: 2 }); const low = radioRange(v); cab(w, 'radio', { what: 'vol', n: 10 }); const shut = radioRange(v); w.action(1, { type: 'car', do: 'win' }); const open = radioRange(v); assert.ok(low < shut && shut < open); assert.ok(open > 100, 'на повну чути далеко');
  const noises = []; w.noise = (x, z, r) => noises.push(r); w.leaveCar(p); run(w, 3.2); assert.ok(v.radio.on, 'грає далі'); assert.ok(noises.filter((r) => Math.abs(r - open * CABIN.lure) < 1).length >= 2, 'зомбі чують'); fitAlarm(w, p, v); w.action(1, { type: 'car', do: 'lock', uid: v.uid }); assert.ok(v.alarm.on && v.radio.on, 'замкнене авто грає далі');
});
test('Вісті Зони: диктор говорить про погоду й небезпеку', () => {
  const [w, , , v] = drive(); cab(w, 'radio', { what: 'st', n: 0 }); const l = []; for (let i = 0; i < 4; i++) { run(w, CABIN.news); l.push(...w.drainEvents().filter((e) => e.type === 'carnews')); } assert.ok(l.length >= 3); assert.ok(l.every((e) => e.uid === v.uid && e.text.length > 5 && e.range > 0));
});
test('Пісні: у кожній станції кілька, ефір спільний, звук без вад', () => {
  for (const s of WAVES) if (s.id !== 'news') assert.ok(SONGS[s.id].length >= 3, s.id); const a = onAir('rock', 1e9), b = onAir('rock', 1e9); assert.deepEqual(a, b); assert.ok(a.at < songLength(a.song)); assert.equal(onAir('news', 5), null); assert.equal(onAir('rock', 1e9 + a.left + 0.1).i, (a.i + 1) % 3);
  for (const id of Object.keys(SONGS)) { const g = render(id, 0); let s; do s = g.next(); while (!s.done); const o = s.value; assert.equal(o.length, Math.floor(songLength(SONGS[id][0]) * TUNE_RATE)); let sum = 0, peak = 0, quiet = 0; for (let i = 0; i < o.length; i++) { sum += o[i] * o[i]; peak = Math.max(peak, Math.abs(o[i])); } assert.ok(peak <= 0.86 && peak > 0.8, `${id} ${peak}`); const rms = Math.sqrt(sum / o.length); assert.ok(rms > 0.08 && rms < 0.45, `${id} ${rms}`); for (let k = 0; k + TUNE_RATE * 2 < o.length; k += TUNE_RATE * 2) { let e = 0; for (let i = 0; i < TUNE_RATE * 2; i += 7) e += Math.abs(o[k + i]); if (e < 20) quiet++; } assert.equal(quiet, 0, `${id}: провал тиші`); }
});
test('Спідометр кожного авто має запас над його швидкістю', () => { for (const [t, d] of Object.entries(VEHICLES)) assert.ok(topSpeed(t) > d.max * 3.6 && topSpeed(t) < d.max * 3.6 * 1.6, t); });
test('Онлайн: друг чує радіо й сигнал авто, а службові лічильники не йдуть', () => {
  const host = new Host({ map }), W = host.world, wires = []; W.happen.next = 1e9; W.storm.t = 1e9;
  const join = (name) => { const g = {}; g.c = host.connect((s) => wires.push(() => g.r.receive(s))); g.r = new Replica({ map: new ZoneMap(), send: (s) => wires.push(() => host.receive(g.c, s)), who: { name, token: `${name}-token-0123456789`, key: '' } }); return g; }, a = join('Оля'), b = join('Тарас');
  const go = (sec) => { for (let i = 0; i < sec / TICK; i++) { for (const f of wires.splice(0)) f(); W.zombies = []; host.step(); for (const g of [a, b]) { g.r.send(I0); g.r.update(TICK); } } }; go(0.5); const A = W.players.get(a.r.id), B = W.players.get(b.r.id); A.cheat = B.cheat = { god: true, ghost: true }; const v = W.vehicles.find((q) => q.starter === a.r.id); Object.assign(A, { x: v.x, z: v.z }); Object.assign(B, { x: v.x + 12, z: v.z + 4, y: map.terrain.height(v.x + 12, v.z + 4) + 0.1 }); W.enterCar(A, v); go(0.5);
  a.r.act({ type: 'cabin', do: 'radio', what: 'st', n: 3 }); a.r.act({ type: 'cabin', do: 'radio', what: 'vol', n: 8 }); a.r.act({ type: 'cabin', do: 'horn', n: 1 }); go(0.8); const s = b.r.world.vehicles.find((q) => q.uid === v.uid); assert.ok(s); assert.ok(s.horn); assert.equal(s.radio.st, 3); assert.equal(deckOf(s).vol, 8); assert.ok(radioRange(s) > 40); for (const k of ['hornT', 'radioT', 'odo', 'newsT', 'blinkT']) assert.equal(s[k], undefined, k); a.r.act({ type: 'cabin', do: 'horn', n: 0 }); go(0.5); assert.ok(!b.r.world.vehicles.find((q) => q.uid === v.uid).horn); b.r.act({ type: 'cabin', do: 'radio', what: 'power' }); go(0.4); assert.ok(v.radio.on, 'з чужого місця не вимкнути');
});
