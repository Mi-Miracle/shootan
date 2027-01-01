// Вдача авто: кут коліс, зчеплення за класом, пробуксовка на ґрунті, ґрунтівки в Зоні
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVE, VEHICLES, makeCar, gearTop, helmAt, lockOf, rubOf, stepCar, travel } from '../src/sim/vehicles.js';
import { kmh } from '../src/sim/cabin.js';
import { ZoneMap } from '../src/sim/zone.js';

const FIELD = 0, ROAD = 1, DIRT = 2;
/** Рівне (або похиле: hill) поле, way: що під колесами. */
function track(type, way, { hill = 0, weather = {} } = {}) {
  const p = { id: 1, input: { mx: 0, mz: 0 }, hp: 100 };
  const W = { players: new Map([[1, p]]), vehicles: [], zombies: [], animals: [], weather: { rain: 0, film: 0, mud: 0, ...weather }, emit() {}, noise() {}, hurt() {}, newId: () => 1, rng: { int: () => 50, range: () => 0.3, chance: () => false }, make: (item) => ({ item, uid: 1, count: 1, att: {} }), map: { terrain: { height: (x, z) => 500 - z * hill, half: 1e6 }, isRoad: () => way > 0, wayAt: () => way, col: { near: () => [] }, soft: { near: () => [] } } };
  const v = makeCar(W, { type, x: 0, z: 0, yaw: 0 }, true); v.hp = 100; v.driver = 1; W.vehicles.push(v);
  return { v, go(s, mz = 0, mx = 0, each, jump = false) { Object.assign(p.input, { mz, mx, jump }); for (let i = 0; i < Math.round(s * 60); i++) { v.fuel = 30; stepCar(W, v, 1 / 60); each?.(); } }, until(sp) { let i = 0; while (v.speed < sp && i++ < 1800) this.go(1 / 60, 1); return i / 60; } };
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
  assert.ok(best(WEAK, (t) => hold(t, ROAD, 18)) < worst(TOP, (t) => hold(t, ROAD, 18)) * 0.95, 'поворот');
  assert.ok(worst(WEAK, (t) => track(t, ROAD).until(16.7)) > best(TOP, (t) => track(t, ROAD).until(16.7)) * 1.35, 'розгін');
  assert.ok(worst(WEAK, stop) > best(TOP, stop) * 1.1, 'гальма');
  assert.ok(best(WEAK, (t) => VEHICLES[t].max) < worst(TOP, (t) => VEHICLES[t].max));
  for (const t of WEAK) for (const o of TOP) assert.ok(DRIVE[t].play > DRIVE[o].play && DRIVE[t].quick < DRIVE[o].quick, `${t} ${o}`);
});
test('двох однакових на ходу авто немає', () => {
  const keys = Object.keys(DRIVE).map((t) => ['drive', 'grip', 'play', 'brake', 'turn', 'quick', 'tread', 'soft'].map((k) => DRIVE[t][k]).join()); assert.equal(new Set(keys).size, keys.length);
});
test('на ґрунті колеса трішки буксують, а поїхавши, чіпляються', () => {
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
/** Кут між носом і справжнім рухом, градуси. */
const slip = (v) => { const f = -(Math.sin(v.yaw) * v.vx + Math.cos(v.yaw) * v.vz), s = Math.cos(v.yaw) * v.vx - Math.sin(v.yaw) * v.vz; return Math.abs(Math.atan2(s, Math.max(0.1, f))) * 57.3; };
test('ручник зриває корму поступово, і авто вирівнюється без ривка', () => {
  for (const t of Object.keys(VEHICLES).filter((k) => VEHICLES[k].len < 5.6 && VEHICLES[k].max > 15)) for (const way of [ROAD, DIRT]) {
    const c = track(t, way); c.until(13); let was = c.v.w, jerk = 0, peak = 0, at = 0, n = 0, most = 0; const look = () => { n++; jerk = Math.max(jerk, Math.abs(c.v.w - was) * 60); was = c.v.w; if (Math.abs(c.v.w) > peak) { peak = Math.abs(c.v.w); at = n / 60; } most = Math.max(most, slip(c.v)); };
    c.go(1, 0, 1, look, true); const wide = slip(c.v); assert.ok(rubOf(c.v)[2] > 1 && c.v.ws[2] === 0 && c.v.ws[3] === 0, `${t}: задні колеса стоять`);
    assert.ok(at > 0.4, `${t} ${way}: розвернуло за ${at.toFixed(2)} с`); assert.ok(wide > 7, `${t} ${way}: корму зірвало лише на ${wide.toFixed(0)}`);
    c.go(0.25, 0, 0, look); assert.ok(slip(c.v) > wide * 0.35, `${t} ${way}: вирівнявся вмить, ${wide.toFixed(0)} і ${slip(c.v).toFixed(0)}`); c.go(3, 0.3, 0, look); assert.ok(slip(c.v) < 12, `${t} ${way}: не вирівнявся, ${slip(c.v).toFixed(0)}`); assert.ok(jerk < 18, `${t} ${way}: ривок ${jerk.toFixed(1)}`);
  }
});
test('на ручнику з вивернутими колесами корму заносить і авто розвертає', () => {
  for (const t of ['zhiguli', 'golf', 'niva', 'raptor2', 'rhino', 'dune', 'hybrid']) for (const [way, turn, wide] of [[ROAD, 90, 25], [DIRT, 61, 19]]) { const c = track(t, way); c.until(13); const y = c.v.yaw; c.go(1, 0, 1, null, true); const a = Math.abs(c.v.yaw - y) * 57.3; assert.ok(a > turn && slip(c.v) > wide, `${t} ${way}: ${a.toFixed(0)} і ${slip(c.v).toFixed(0)}`); }
});
test('авто має вагу: у поворот входить і виходить з нього не вмить, і тримає рівну дугу', () => {
  for (const t of Object.keys(VEHICLES)) {
    const c = track(t, ROAD); c.until(12); c.go(0.1, 0.3, 1); const early = Math.abs(c.v.w); c.go(1, 0.3, 1); const mid = Math.abs(c.v.w); c.go(1, 0.3, 1); const late = Math.abs(c.v.w); assert.ok(early < mid * 0.45, `${t}: ${early.toFixed(2)} з ${mid.toFixed(2)}`); assert.ok(late > mid * 0.7 && late < mid * 1.4, `${t}: дуга гуляє, ${mid.toFixed(2)} і ${late.toFixed(2)}`);
    c.go(0.1, 0, 0); assert.ok(Math.abs(c.v.w) > late * 0.4, `${t}: випрямився вмить`); c.go(1.6, 0, 0); assert.ok(Math.abs(c.v.w) < 0.12, `${t}: ${c.v.w.toFixed(2)}`);
  }
});
test('зчеплення видно за поверхнею: буксування, гальма й дуга гірші на ґрунті та мокрому', () => {
  const sum = (t, way, weather) => { const c = track(t, way, { weather }); let q = 0; c.go(4, 1, 0, () => { q += rubOf(c.v).reduce((a, b) => a + b) / 60; }); return q; }, brake = (t, way, weather) => { const c = track(t, way, { weather }); c.until(9.5); while (c.v.speed > 9) c.go(1 / 60); const z = c.v.z; for (let i = 0; i < 900 && c.v.speed > 0.4; i++) c.go(1 / 60, -1); return Math.abs(c.v.z - z); };
  for (const t of ['niva', 'zhiguli', 'volga', 'golf', 'raptor2']) {
    assert.ok(sum(t, FIELD) > sum(t, ROAD) * 1.2 + 0.1, `${t}: ${sum(t, FIELD).toFixed(1)} і ${sum(t, ROAD).toFixed(1)}`); assert.ok(sum(t, ROAD, { film: 0.9 }) >= sum(t, ROAD), t);
    const [a, d, f] = [ROAD, DIRT, FIELD].map((w) => brake(t, w)); assert.ok(a < d && d < f, `${t}: ${a.toFixed(1)}, ${d.toFixed(1)}, ${f.toFixed(1)}`); assert.ok(hold(t, FIELD, 14) < hold(t, ROAD, 14) * 0.9, `${t} дуга`);
  }
});
test('швидкість чесна: кожне авто досягає своєї найбільшої, а третя передача не їде сотню', () => {
  for (const t of Object.keys(VEHICLES)) {
    const c = track(t, ROAD); c.go(45, 1); const d = VEHICLES[t]; assert.ok(c.v.speed > d.max * 0.93 && c.v.speed < d.max * 1.04, `${t}: ${(c.v.speed * 3.6).toFixed(0)} з ${(d.max * 3.6).toFixed(0)}`); assert.ok(Math.abs(kmh(c.v) - c.v.speed * 3.6) < 0.01);
    if (!d.electric) assert.ok(gearTop(t, 3) * 3.6 < 125, `${t}: третя до ${(gearTop(t, 3) * 3.6).toFixed(0)}`);
  }
});
test('на швидкості колеса ще помітно повертаються, і авто бере дугу', () => {
  for (const t of Object.keys(VEHICLES)) {
    const c = track(t, ROAD); c.until(16.7); const y = c.v.yaw; let a = 0; for (let i = 0; i < 90; i++) { c.go(1 / 60, c.v.speed < 16.7 ? 0.5 : 0, 1); if (i === 40) a = Math.abs(c.v.steer) * 57.3; } const turned = Math.abs(c.v.yaw - y) * 57.3;
    assert.ok(a > 13, `${t}: колеса лише на ${a.toFixed(0)}`); assert.ok(turned > 40, `${t}: за півтори секунди ${turned.toFixed(0)}`);
  }
});
test('кут коліс до сотні повний, далі меншає плавно, і в повороті не стрибає', () => {
  for (const t of Object.keys(VEHICLES)) {
    assert.equal(helmAt(t, 0), lockOf(t)); assert.equal(helmAt(t, 27.7), lockOf(t), `${t}: до 100 км/год кут не ріжеться`);
    let was = lockOf(t); for (let s = 28; s <= 55; s++) { const a = helmAt(t, s); assert.ok(a <= was && was - a < lockOf(t) * 0.05, `${t}: сходинка на ${s} м/с`); was = a; } assert.ok(helmAt(t, 50) < lockOf(t) * 0.55, t);
    const c = track(t, ROAD); c.until(Math.min(24, VEHICLES[t].max * 0.8)); let n = 0, top = 0, dip = 0; c.go(1.5, 0.6, 1, () => { if (n++ > 40) { top = Math.max(top, Math.abs(c.v.steer)); dip = Math.max(dip, top - Math.abs(c.v.steer)); } }); assert.ok(dip < 0.05, `${t}: кермо смикнулось на ${(dip * 57.3).toFixed(1)}`); assert.ok(top > lockOf(t) * 0.93, `${t}: на ходу лише ${(top * 57.3).toFixed(0)}`);
  }
});
test('поворот сам не гальмує: з газом швидкість лишається, без газу спадає трохи дужче, ніж на прямій', () => {
  for (const t of Object.keys(VEHICLES)) for (const way of [ROAD, DIRT]) {
    const sp = Math.min(19.4, VEHICLES[t].max * 0.65), run = (gas, mx) => { const c = track(t, way); c.until(sp); const v0 = Math.hypot(c.v.vx, c.v.vz); c.go(2.5, gas, mx); return Math.hypot(c.v.vx, c.v.vz) / v0; };
    const on = run(1, 1), off = run(0, 1), line = run(0, 0); assert.ok(on > 0.95, `${t} ${way}: з газом лишилось ${on.toFixed(2)}`); assert.ok(line - off < 0.16, `${t} ${way}: накатом ${off.toFixed(2)}, прямо ${line.toFixed(2)}`);
  }
});
test('різкий старт зриває колеса й на асфальті, а на землі вони буксують довше', () => {
  for (const t of Object.keys(VEHICLES).filter((k) => !VEHICLES[k].electric)) { const spin = (way, gas) => { const c = track(t, way); let n = 0; c.go(3, gas, 0, () => { if (Math.max(...rubOf(c.v)) > 0.3) n++; }); return n / 60; }; const a = spin(ROAD, 1), d = spin(DIRT, 1); assert.ok(a > 0.4, `${t}: асфальт ${a.toFixed(2)}`); assert.ok(d > 0.8 && d > a, `${t}: ґрунт ${d.toFixed(2)}`); assert.ok(spin(ROAD, 0.4) < a, `${t}: рушив м'яко`); }
});
test('саме кермо авто не розганяє: у крутому повороті без газу швидкість лише спадає', () => {
  for (const t of Object.keys(VEHICLES)) for (const sp of [3, 8, 16]) { const c = track(t, ROAD); c.until(sp); let was = Math.hypot(c.v.vx, c.v.vz), up = 0; c.go(0.5, 0, 1); was = Math.hypot(c.v.vx, c.v.vz); c.go(3, 0, 1, () => { up = Math.max(up, Math.hypot(c.v.vx, c.v.vz) - was); }); assert.ok(up < 0.25, `${t} ${sp}: +${up.toFixed(2)}`); }
});
test('у повітрі авто важке: падає швидше за камінь, хилить ніс і не перекидається', () => {
  for (const t of Object.keys(VEHICLES)) {
    const c = track(t, ROAD); c.until(18); const v = c.v, z = v.z; v.y += 6; v.vy = 3; v.susp = [-1, -1, -1, -1]; let s = 0; while (v.susp.every((q) => q <= 1e-6 - travel(t).sag) && s < 300) { c.go(1 / 60); s++; }
    const free = (3 + Math.sqrt(9 + 2 * 9.8 * 6)) / 9.8; assert.ok(s / 60 < free * 0.87, `${t}: летів ${(s / 60).toFixed(2)} с із ${free.toFixed(2)}`); assert.ok(Math.abs(v.z - z) > 10, `${t}: летить уперед`); assert.ok(v.pitch < -0.08 && v.pitch > -0.6, `${t}: ніс ${(v.pitch * 57.3).toFixed(0)}`);
    let kick = 0; c.go(4, 0, 0, () => { kick = Math.max(kick, v.pitch); }); assert.ok(kick < 0.36, `${t}: після приземлення задирає на ${(kick * 57.3).toFixed(0)}`); assert.ok(Math.abs(v.pitch) < 0.05 && Math.abs(v.roll) < 0.05, `${t}: став рівно`);
  }
});
test('рульові колеса тягнуть у поворот, а не сунуть авто вперед', () => {
  for (const t of Object.keys(VEHICLES)) for (const [way, need] of [[ROAD, 80], [DIRT, 60]]) {
    const c = track(t, way), sp = Math.min(16.7, VEHICLES[t].max * 0.6); c.until(sp); const y = c.v.yaw; let side = 0; for (let i = 0; i < 90; i++) { c.go(1 / 60, c.v.speed < sp ? 1 : 0, 1); side = Math.max(side, slip(c.v)); } const a = Math.abs(c.v.yaw - y) * 57.3;
    assert.ok(a > need * (VEHICLES[t].len > 5.6 ? 0.9 : 1), `${t} ${way}: за півтори секунди лише ${a.toFixed(0)}`); assert.ok(side < 20, `${t} ${way}: корму зносить на ${side.toFixed(0)}`);
  }
});
test('задня на ходу: авто сповільнюється без ривка, стає і їде назад, рівно', () => {
  for (const t of Object.keys(VEHICLES)) for (const way of [ROAD, DIRT]) for (const man of [false, true]) {
    const c = track(t, way), sp = Math.min(16, VEHICLES[t].max * 0.6); c.until(sp); c.v.man = man; const y = c.v.yaw, v0 = c.v.speed; c.v.sel = -1; c.go(0.5, 0); const free = c.v.speed; let was = free, jolt = 0;
    c.go(12, 1, 0, () => { jolt = Math.max(jolt, Math.abs(c.v.speed - was) * 60); was = c.v.speed; });
    assert.ok(free < v0 - 0.4 && free > 0, `${t} ${way}: без газу ${v0} → ${free}`); assert.ok(c.v.speed < -1.5, `${t} ${way} ${man}: ${c.v.speed}`); assert.ok(jolt < 16.5, `${t} ${way}: ривок ${jolt.toFixed(1)}`); assert.ok(Math.abs(c.v.yaw - y) < 0.35, `${t} ${way}: крутнуло на ${c.v.yaw - y}`);
  }
});
test('на ручнику колеса лишаються вивернутими, доки не крутнеш кермо', () => {
  for (const t of Object.keys(VEHICLES)) for (const way of [ROAD, DIRT]) {
    const c = track(t, way); c.until(Math.min(14, VEHICLES[t].max * 0.6)); c.go(0.5, 0, 1); const full = lockOf(t), was = c.v.steer; let least = 9; assert.ok(Math.abs(was) > full * 0.5, t);
    c.go(1, 0, 0, () => { least = Math.min(least, Math.abs(c.v.steer)); }, true); assert.ok(Math.abs(c.v.steer - was) < 0.01 && least > Math.abs(was) - 0.01, `${t} ${way}: без керма колеса стоять, ${was} → ${c.v.steer}`);
    c.go(1, 0, 1, undefined, true); assert.ok(Math.abs(c.v.steer) > full * 0.95, `${t} ${way}: з кермом повний кут, ${c.v.steer}`);
    c.go(1.5, 0, 0); c.v.vx = c.v.vz = 0; c.go(1, 0, 0); assert.ok(Math.abs(c.v.steer) < full * 0.3, `${t} ${way}: відпустив ручник, і колеса рівні, ${c.v.steer}`);
  }
});
