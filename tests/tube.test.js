import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cabinAct, deckOf, radioRange } from '../src/sim/cabin.js';
import { makeCar } from '../src/sim/vehicles.js';
import { World } from '../src/sim/world.js';
import { generateZone } from '../src/sim/zone.js';
import { TUBE, dropTube, keepTube, nextTube, tubeId, warp } from '../src/client/tube.js';

const ID = 'aB3_-9xYz01';
test('Номер ролика дістається з будь-якого посилання, а чуже не проходить', () => {
  for (const s of [ID, `https://www.youtube.com/watch?v=${ID}&t=5s`, `youtu.be/${ID}?si=x`, `https://youtube.com/shorts/${ID}`, `https://m.youtube.com/live/${ID}?feature=share`, `https://music.youtube.com/watch?v=${ID}&list=A`, ` https://www.youtube-nocookie.com/embed/${ID} `]) assert.equal(tubeId(s), ID, s);
  for (const s of ['', null, 'https://example.com/watch?v=' + ID, 'https://youtube.com.evil.org/watch?v=' + ID, 'javascript:alert(1)', `https://youtu.be/${ID}"><script>`, 'https://www.youtube.com/@channel']) assert.equal(tubeId(s), null, String(s));
});
test('Перелік роликів: без повторів, перемикання по колу', () => {
  keepTube(ID, 'Перша'); keepTube(ID); keepTube('bbbbbbbbbbb'); assert.equal(TUBE.list.length, 2); assert.equal(TUBE.list[0].name, 'Перша'); assert.equal(nextTube(ID), 'bbbbbbbbbbb'); assert.equal(nextTube('bbbbbbbbbbb'), ID); assert.equal(nextTube(ID, -1), 'bbbbbbbbbbb'); assert.equal(nextTube('ccccccccccc'), ID); dropTube(ID); dropTube('bbbbbbbbbbb'); assert.equal(nextTube(ID), ID);
});
test('Рамка лягає кутами на кути монітора', () => {
  const q = [[100, 50], [420, 80], [400, 300], [90, 240]], m = warp(640, 360, q), at = (x, y) => { const w = m[3] * x + m[7] * y + m[15]; return [(m[0] * x + m[4] * y + m[12]) / w, (m[1] * x + m[5] * y + m[13]) / w]; };
  [[0, 0], [640, 0], [640, 360], [0, 360]].forEach(([x, y], i) => at(x, y).forEach((v, k) => assert.ok(Math.abs(v - q[i][k]) < 1e-6)));
});
test('Магнітола грає ролик: лише справжній номер, а коли всі вийшли, вона грає далі', () => {
  const w = new World({ map: generateZone(), seed: 2 }), p = w.addPlayer(1), v = makeCar(w, { type: 'raptor', x: 900, z: 8200, yaw: 0 }, true); w.vehicles = [v]; w.enterCar(p, v, 'pass', true); const put = (id) => cabinAct(w, p, { do: 'radio', what: 'tube', id });
  put('<script>'); put(5); put(null); assert.ok(!v.radio?.vid); put(ID); assert.deepEqual([v.radio.src, v.radio.vid, v.radio.on], [3, ID, true]); assert.ok(radioRange(v) > 0); w.leaveCar(p); for (let i = 0; i < 60; i++) w.step(0.05); assert.ok(v.radio.on && v.radio.src === 3, 'вийшли: не вимкнулась'); w.enterCar(p, v, 'pass', true); cabinAct(w, p, { do: 'radio', what: 'src', n: 0 }); assert.ok(radioRange(v) > 0); assert.equal(deckOf(v).vid, ID, 'пам\'ятає ролик');
});
