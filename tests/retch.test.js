import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { TICK, HEALTH } from '../src/sim/config.js';
import { ILLS, fallIll, stage } from '../src/sim/health.js';

const fresh = () => { const w = new World({ seed: 5 }), p = w.addPlayer(1); w.respawns = []; w.animalRespawns = []; w.storm.t = 1e9; w.weather.rain = 0; return [w, p]; };
const run = (w, s) => { const out = []; for (let i = 0; i < s / TICK; i++) { w.zombies = []; w.animals = []; w.step(TICK); out.push(...w.drainEvents().filter((e) => e.type === 'vomit')); } return out; };
const drink = (w, p, item) => { const it = w.make(item); p.gear.carry = it; w.useItem(p, it.uid); const out = run(w, 2.5); p.gear.carry = null; return out; };

test('Отруєння: перший раз нудить за кілька секунд, їжа й вода виходять', () => {
  const [w, p] = fresh(); p.food = p.water = 80; fallIll(w, p, 'poison', 60); const [e] = run(w, HEALTH.first[1] + 1); assert.ok(e && !e.blood && Number.isFinite(e.x + e.dx), 'подія з місцем'); assert.ok(p.food < 76 && p.water < 74);
});
test('Хміль: одна пляшка гріє, дві поспіль повертаються, згодом минає', () => {
  const [w, p] = fresh(); drink(w, p, 'pepperdram'); assert.ok(p.ills.drunk > 0 && p.ills.drunk < ILLS.drunk.sickAt); assert.equal(run(w, 20).length, 0); assert.match(stage(p.ills.drunk, 'drunk'), /напідпитку/);
  drink(w, p, 'pepperdram'); assert.ok(p.ills.drunk >= ILLS.drunk.sickAt); assert.ok(run(w, 12).length >= 1); p.food = p.water = 90; run(w, 400); assert.ok(!p.ills.drunk);
});
test('Перепив води: повний шлунок віддає зайве, звичайна спрага ні', () => {
  const [w, p] = fresh(); p.water = 60; assert.equal(drink(w, p, 'mineral').length, 0); assert.ok(p.water > 98);
  assert.equal(drink(w, p, 'mineral').length, 1); assert.ok(p.water < 80);
});
