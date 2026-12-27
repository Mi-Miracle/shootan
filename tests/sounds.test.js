import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ITEMS } from '../src/sim/items.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { FILES, farOf, shotOf } from '../src/client/samples.js';
import { MOTORS, pulse, rpmFor } from '../src/client/motors.js';

test('у кожної вогнепальної зброї є запис пострілу, і всі файли на місці', () => {
  for (const [k, n] of Object.entries(FILES)) for (const f of n === 'wav' ? [`${k}.wav`] : n ? Array.from({ length: n }, (_, i) => `${k}${i}.mp3`) : [`${k}.mp3`]) assert.ok(existsSync(new URL(`../public/sounds/${f}`, import.meta.url)), f);
  for (const [id, d] of Object.entries(ITEMS)) if (/^ammo/.test(d.ammo ?? '') && !d.melee && d.kind === 'weapon') { const r = shotOf(id); assert.ok(r && FILES[r[0]] > 0, id); assert.ok(FILES[farOf(r[0])] > 0); assert.ok(r[1] > 0.4 && r[1] < 1.4 && r[2] > 0.6 && r[2] < 1.3, id); }
  for (const id of ['bow', 'crossbow', 'zhban', 'nailgun']) assert.equal(shotOf(id), null, id);
});
test('у кожного авто свій двигун: пульс замикається в кільце, не порожній і не такий, як в інших', () => {
  const seen = new Set(); for (const type of [...Object.keys(VEHICLES), 'moto', 'motorboat']) {
    const M = MOTORS[type]; assert.ok(M, type); if (M.electric) { assert.ok(VEHICLES[type].electric); continue; } const y = pulse(type); let e = 0, top = 0, jump = 0; for (let i = 0; i < y.length; i++) { e += y[i] ** 2; top = Math.max(top, Math.abs(y[i])); jump = Math.max(jump, Math.abs(y[i] - y[(i + 1) % y.length])); }
    assert.ok(top <= 0.91 && Math.sqrt(e / y.length) > 0.08, `${type}: тихо`); assert.ok(Math.abs(y[0] - y.at(-1)) <= jump, `${type}: стик клацає`); const sig = [...y.slice(100, 140)].map((v) => v.toFixed(2)).join(); assert.ok(!seen.has(sig), type); seen.add(sig); assert.ok(rpmFor(type, 1) > rpmFor(type, 0));
  }
});
