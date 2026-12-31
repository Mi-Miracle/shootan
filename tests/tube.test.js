import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cabinAct, deckOf, hush, onTape, radioRange, stepCabin, wideDeck } from '../src/sim/cabin.js';
import { VEHICLES, makeCar } from '../src/sim/vehicles.js';
import { World } from '../src/sim/world.js';
import { generateZone } from '../src/sim/zone.js';
import { LIST, dropList, newList, songsFrom, toggleSong } from '../src/client/openmusic.js';
import { TRIMS } from '../src/client/cabin3d.js';
import { TUBE, dropTube, keepTube, nextTube, tubeId, tubeLink, warp, whoseTube } from '../src/client/tube.js';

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
test('Вийшов і відійшов: наступний ролик ставить лише той, хто його ввімкнув; замкнене авто грає далі', () => {
  const w = new World({ map: generateZone(), seed: 2 }), p = w.addPlayer(1), q = w.addPlayer(2), v = makeCar(w, { type: 'raptor', x: 900, z: 8200, yaw: 0 }, true), two = 'ccccccccccc'; w.vehicles = [v]; w.enterCar(p, v, 'pass', true); cabinAct(w, p, { do: 'radio', what: 'tube', id: ID }); w.leaveCar(p); p.x += 900;
  cabinAct(w, q, { do: 'radio', what: 'tube', id: two, uid: v.uid }); assert.equal(v.radio.vid, ID, 'чужий здалеку не керує'); cabinAct(w, p, { do: 'radio', what: 'power', uid: v.uid }); assert.ok(v.radio.on); cabinAct(w, p, { do: 'radio', what: 'tube', id: two, uid: v.uid }); assert.equal(v.radio.vid, two); hush(v, false); assert.ok(v.radio.on, 'замкнули: музика лишилась'); hush(v); assert.ok(!v.radio.on);
});
test('Чий ролик у вухах: своє авто, те саме здалеку, а тоді найближче', () => {
  const a = { uid: 1, d: 5, range: 40, vid: ID }, b = { uid: 2, d: 30, range: 40, vid: ID }, far = { uid: 3, d: 500, range: 40, vid: ID };
  assert.equal(whoseTube([a, b], 2, 1), 2); assert.equal(whoseTube([a, b], null, null), 1); assert.equal(whoseTube([a, b], null, 2), 2); assert.equal(whoseTube([far], null, 3), 3, 'відійшов: не вимикається'); assert.equal(whoseTube([], null, 3), 3); assert.equal(whoseTube([a, far], null, 3), 1); assert.equal(whoseTube([far], null, null), null); assert.equal(whoseTube([{ ...a, vid: null }], null, null), null);
});
test('Черга вільної музики лежить у магнітолі й приймає лише справжні пісні', () => {
  const w = new World({ map: generateZone(), seed: 2 }), p = w.addPlayer(1), v = makeCar(w, { type: 'raptor', x: 900, z: 8200, yaw: 0 }, true); w.vehicles = [v]; w.enterCar(p, v, 'pass', true); const put = (list, n = 0) => cabinAct(w, p, { do: 'radio', what: 'open', list, n });
  put('x'); put([{ id: '../x', name: 'a' }]); assert.ok(!v.radio?.q); const l = songsFrom({ data: [{ id: 'D7KyD', title: 'Пісня', duration: 61.4, user: { name: 'Гурт' } }, { id: 'abc12', title: 'Б', duration: 30 }, { id: 'zzz99', title: 'Платна', duration: 9, is_stream_gated: true }, { id: '<b>', title: 'x', duration: 5 }] }); assert.deepEqual(l, [{ id: 'D7KyD', name: 'Гурт - Пісня', len: 61 }, { id: 'abc12', name: 'Б', len: 30 }]);
  put(l, 1); assert.deepEqual([v.radio.src, v.radio.tr, v.radio.q.length], [4, 1, 2]); assert.equal(onTape(v.radio, v.radio.q, v.radio.t0 + 35).i, 0, 'далі по колу'); cabinAct(w, p, { do: 'radio', what: 'song', n: 99 }); assert.equal(v.radio.tr, 1); put(Array(99).fill(l[0])); assert.equal(v.radio.q.length, 40);
  const i = newList('Дорога'); assert.ok(toggleSong(i, l[0])); assert.equal(LIST.all[i].list.length, 1); assert.ok(!toggleSong(i, l[0])); dropList(i); assert.equal(LIST.all.length, i);
});
test('Ютуб лише в «Потужних» і «Топ», і саме там є екран', () => {
  for (const type of Object.keys(VEHICLES)) assert.equal(wideDeck({ type }), TRIMS[type].era === 'new', type);
  const w = new World({ map: generateZone(), seed: 2 }), p = w.addPlayer(1), v = makeCar(w, { type: 'niva', x: 900, z: 8200, yaw: 0 }, true); w.vehicles = [v]; w.enterCar(p, v, 'pass', true); cabinAct(w, p, { do: 'radio', what: 'tube', id: ID }); cabinAct(w, p, { do: 'radio', what: 'src', n: 3 }); assert.notEqual(v.radio?.src, 3);
  cabinAct(w, p, { do: 'radio', what: 'src', n: 4 }); assert.equal(v.radio.src, 4); v.radio = { on: true, src: 3, vid: ID, st: 1, vol: 4 }; stepCabin(w, v, 0.25); assert.deepEqual([v.radio.src, v.radio.on], [0, false], 'старе збереження');
});
test('Посилання з браузера: ролик, перелік, Мюзік; чужі сайти ні', () => {
  assert.deepEqual(tubeLink(`https://www.youtube.com/watch?v=${ID}&list=PLabc_1-2&index=3`), { id: ID, list: 'PLabc_1-2', music: false }); assert.deepEqual(tubeLink('https://music.youtube.com/playlist?list=RDx12'), { id: null, list: 'RDx12', music: true }); assert.deepEqual(tubeLink(`youtu.be/${ID}`), { id: ID, list: null, music: false });
  for (const s of ['', 'пісня', ID, 'https://youtube.com/', `https://youtube.com.evil.org/watch?v=${ID}`, 'https://www.youtube.com/playlist?list=%22%3E', 'javascript:1']) assert.equal(tubeLink(s), null, s);
});
