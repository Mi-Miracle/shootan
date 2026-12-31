// Вдача авто: кут коліс, зчеплення за класом, пробуксовка на ґрунті, ґрунтівки в Зоні
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVE, VEHICLES, makeCar, stepCar } from '../src/sim/vehicles.js';
import { ZoneMap } from '../src/sim/zone.js';

const FIELD = 0, ROAD = 1, DIRT = 2;
/** Рівне (або похиле: hill) поле, way: що під колесами. */
function track(type, way, { hill = 0, weather = {} } = {}) {
  const p = { id: 1, input: { mx: 0, mz: 0 }, hp: 100 };
  const W = { players: new Map([[1, p]]), vehicles: [], zombies: [], animals: [], weather: { rain: 0, film: 0, mud: 0, ...weather }, emit() {}, noise() {}, hurt() {}, newId: () => 1, rng: { int: () => 50, range: () => 0.3, chance: () => false }, make: (item) => ({ item, uid: 1, count: 1, att: {} }), map: { terrain: { height: (x, z) => 500 - z * hill, half: 1e6 }, isRoad: () => way > 0, wayAt: () => way, col: { near: () => [] }, soft: { near: () => [] } } };
  const v = makeCar(W, { type, x: 0, z: 0, yaw: 0 }, true); v.hp = 100; v.driver = 1; W.vehicles.push(v);
  return { v, go(s, mz = 0, mx = 0, each) { Object.assign(p.input, { mz, mx }); for (let i = 0; i < Math.round(s * 60); i++) { v.fuel = 30; stepCar(W, v, 1 / 60); each?.(); } }, until(sp) { let i = 0; while (v.speed < sp && i++ < 1800) this.go(1 / 60, 1); return i / 60; } };
}
const TOP = ['raptor2', 'raptor3', 'rhino', 'nomad', 'dune', 'hybrid'], WEAK = Object.keys(VEHICLES).filter((k) => VEHICLES[k].cls < 2);
/** Скільки бокового прискорення тримає авто на швидкості sp. */
const hold = (type, way, sp) => { const c = track(type, way); c.until(sp); let m = 0, n = 0; c.go(1.5, 0.5, 1, () => { if (n++ > 40) m = Math.max(m, Math.abs(c.v.w) * Math.hypot(c.v.vx, c.v.vz)); }); return m; };
const stop = (type) => { const c = track(type, ROAD); c.until(12); const z = c.v.z; for (let i = 0; i < 600 && c.v.speed > 0.4; i++) c.go(1 / 60, -1); return Math.abs(c.v.z - z); };
const worst = (l, f) => Math.min(...l.map(f)), best = (l, f) => Math.max(...l.map(f));

test('колеса повертаються круто, авто розвертається на вузькій дорозі', () => {
  for (const t of Object.keys(VEHICLES)) {
    const c = track(t, ROAD); c.until(3); for (let i = 0; i < 180; i++) c.go(1 / 60, c.v.speed < 3 ? 0.4 : 0, 1); const a = Math.abs(c.v.steer), r = Math.hypot(c.v.vx, c.v.vz) / Math.abs(c.v.w);
    assert.ok(a > 0.54, `${t}: кут ${(a * 57.3).toFixed(0)}`); assert.ok(r < 9.5, `${t}: радіус ${r.toFixed(1)}`); if (VEHICLES[t].len < 5) assert.ok(a > 0.65 && r < 5, `${t}: ${(a * 57.3).toFixed(0)}, ${r.toFixed(1)}`);
  }
});
test('прості авто гірші за топові в усьому: розгін, швидкість, поворот, гальма', () => {
  assert.ok(best(WEAK, (t) => hold(t, ROAD, 11)) < worst(TOP, (t) => hold(t, ROAD, 11)) * 0.9, 'поворот');
  assert.ok(worst(WEAK, (t) => track(t, ROAD).until(11)) > best(TOP, (t) => track(t, ROAD).until(11)) * 1.4, 'розгін');
  assert.ok(worst(WEAK, stop) > best(TOP, stop) * 1.1, 'гальма');
  assert.ok(best(WEAK, (t) => VEHICLES[t].max) < worst(TOP, (t) => VEHICLES[t].max));
  for (const t of WEAK) for (const o of TOP) assert.ok(DRIVE[t].play > DRIVE[o].play && DRIVE[t].quick < DRIVE[o].quick, `${t} ${o}`);
});
test('двох однакових на ходу авто немає', () => {
  const keys = Object.keys(DRIVE).map((t) => ['drive', 'grip', 'play', 'brake', 'turn', 'quick', 'tread', 'soft'].map((k) => DRIVE[t][k]).join()); assert.equal(new Set(keys).size, keys.length);
});
test('на ґрунті колеса трішки буксують, на асфальті ні, а поїхавши, чіпляються', () => {
  for (const t of Object.keys(VEHICLES)) {
    const spin = (way) => { const c = track(t, way); let m = 0; c.go(1.2, 1, 0, () => { m = Math.max(m, c.v.spinout); }); return [m, c]; };
    for (const way of [FIELD, DIRT]) { const [m, c] = spin(way); assert.ok(m > 0.09 && c.v.speed > 1.2, `${t} ${way}: ${m.toFixed(2)}, ${c.v.speed.toFixed(1)}`); }
    if (!TOP.includes(t) && t !== 'golf' && t !== 'raptor') assert.ok(spin(ROAD)[0] < spin(FIELD)[0], t);
  }
  const c = track('niva', FIELD); c.go(14, 1); assert.ok(c.v.spinout < 0.05, 'набрав ходу');
});
test('ґрунтівка гірша за асфальт, але краща за поле', () => {
  for (const t of ['zhiguli', 'lanos', 'raptor2']) { const far = [ROAD, DIRT, FIELD].map((w) => { const c = track(t, w); c.go(10, 1); return Math.abs(c.v.z); }); assert.ok(far[0] > far[1] && far[1] > far[2], `${t} ${far.map((q) => q.toFixed(0))}`); }
});
test('пряма лишається прямою навіть із люфтом керма', () => {
  for (const t of Object.keys(VEHICLES)) for (const way of [ROAD, DIRT, FIELD]) { const c = track(t, way); c.go(10, 1); assert.ok(Math.abs(c.v.x) < Math.abs(c.v.z) * 0.03, `${t} ${way}: ${c.v.x.toFixed(1)} / ${c.v.z.toFixed(0)}`); }
});
test('на схил дороги виїздять усі, на крутий польовий лише повний привід', () => {
  const up = (t, way, hill) => { const c = track(t, way, { hill }); c.go(8, 1); return -c.v.z; };
  for (const t of Object.keys(VEHICLES)) for (const way of [ROAD, DIRT]) assert.ok(up(t, way, 0.14) > 12, `${t} ${way}: ${up(t, way, 0.14).toFixed(1)}`);
  for (const t of ['niva', 'uaz', 'pickup', ...TOP.filter((k) => DRIVE[k].drive === 'awd')]) assert.ok(up(t, FIELD, 0.3) > 8, `${t}: ${up(t, FIELD, 0.3).toFixed(1)}`);
});
test('Зона знає, де асфальт, а де ґрунтівка', () => {
  const m = new ZoneMap(), count = (x, z) => { const n = [0, 0, 0]; for (const q of m.build(m.index(x, z)).mask) n[q]++; return n; };
  const country = count(1300, 300), town = count(520, 9250); assert.ok(country[DIRT] > 200 && country[ROAD] === 0, `${country}`); assert.ok(town[ROAD] > 200, `${town}`);
});
