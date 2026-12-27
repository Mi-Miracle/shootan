import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { TICK, YEAR } from '../src/sim/config.js';
import { SEASONS, airAt, haze, seasonAt, turnTo, yearDay } from '../src/sim/season.js';
import { setWeather, stepWeather, strike } from '../src/sim/weather.js';
import { surface } from '../src/sim/vehicles.js';
import { exposure } from '../src/sim/senses.js';
import { feltTemp } from '../src/sim/survival.js';

const fresh = () => { const w = new World({ seed: 5 }), p = w.addPlayer('a'); w.storm.t = 1e9; w.happen.next = 1e9; w.zombies = []; w.animals = []; return [w, p]; }, pass = (w, s) => { for (let i = 0; i < s * 4; i++) stepWeather(w, 0.25); };
test('Пори року: рік по колу, узимку мороз і голі дерева, навесні зелено', () => {
  const [w] = fresh(); assert.equal(seasonAt(w).id, 'summer'); w.time = 13; const T = {}; for (const id of Object.keys(SEASONS)) { turnTo(w, id); assert.equal(seasonAt(w).id, id); T[id] = airAt(w); } assert.ok(T.winter < -2 && T.summer > 12 && T.autumn < T.summer); turnTo(w, 'winter'); assert.equal(seasonAt(w).bare, 1); assert.equal(seasonAt(w).autumn, 0);
  let last = seasonAt(w); for (let i = 0; i < YEAR.days * 24; i++) { w.time++; const S = seasonAt(w); assert.ok(Math.abs(S.temp - last.temp) < 1 && Math.abs(S.bare - last.bare) < 0.1 && Math.abs(S.autumn - last.autumn) < 0.1, `стрибок на дні ${yearDay(w)}`); last = S; }
});
test('Погода: на морозі замість дощу сніг, він лягає й тане', () => {
  const [w, p] = fresh(); w.time = 13; turnTo(w, 'winter'); w.weather.snow = 0; w.weather.kind = 'rain'; Object.assign(w.weather, { to: 1, next: 1e9 }); pass(w, 150); assert.ok(w.weather.snowing > 0.9 && w.weather.rain < 0.05); assert.ok(w.weather.snow > 0.5, `сніг ${w.weather.snow}`); assert.ok(w.frozen && w.bare('w1')); assert.ok(feltTemp(w, p) < 5);
  const v = { type: 'golf', x: p.x, z: p.z }, cold = surface(w, v).mu; turnTo(w, 'summer'); w.weather.snow = 0.6; Object.assign(w.weather, { to: 0, fall: 0, next: 1e9 }); assert.ok(surface(w, v).mu > 0); pass(w, 400); assert.equal(w.weather.snow, 0); w.weather.mud = w.weather.film = 0; assert.ok(surface(w, v).mu > cold);
});
test('Погода: туман ховає, гроза б\'є, збереження пам\'ятає', () => {
  const [w, p] = fresh(); w.time = 13; const clear = exposure(w, p); setWeather(w.weather, 'fog', w.rng); w.weather.next = 1e9; pass(w, 80); assert.ok(haze(w.weather) > 0.3); assert.ok(exposure(w, p) < clear * 0.85);
  setWeather(w.weather, 'thunder', w.rng); w.weather.next = 1e9; w.drainEvents(); pass(w, 120); const b = w.drainEvents().filter((e) => e.type === 'bolt'); assert.ok(b.length >= 3 && b.every((e) => e.far)); const n = w.broken.size, hit = strike(w, true); assert.ok(hit); if (hit.tree) { assert.equal(w.broken.size, n + 1); assert.ok(w.blazes.length); }
  turnTo(w, 'winter'); const v = new World({ seed: 5 }); v.load(JSON.parse(JSON.stringify(w.save()))); assert.equal(seasonAt(v).id, 'winter'); for (let i = 0; i < 60; i++) v.step(TICK);
  const seen = new Set(), r = fresh()[0]; for (let i = 0; i < 40000; i++) { stepWeather(r, 1); seen.add(r.weather.kind); r.time += 1 / 150; } for (const k of ['clear', 'rain', 'thunder', 'fog', 'wind', 'blizzard']) assert.ok(seen.has(k), k);
});
