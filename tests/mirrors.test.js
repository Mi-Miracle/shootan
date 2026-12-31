import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, turnOf } from '../src/client/mirrors.js';
import { PRESETS, restore } from '../src/client/settings.js';

test('Дзеркала: видимі малюються по черзі, невидимі ніколи', () => {
  const L = LEVELS[2], got = []; let next = 0; for (let f = 0; f < 6; f++) { const [go, n] = turnOf([0, 2], L, f, next); next = n % 3; got.push(...go); } assert.deepEqual(got, [0, 2, 0, 2, 0, 2]);
  assert.deepEqual(turnOf([], L, 0, 1), [[], 1]); assert.deepEqual(turnOf([0, 1], LEVELS[1], 1, 0)[0], [], 'прості: через кадр'); assert.deepEqual(turnOf([0, 1, 2], LEVELS[3], 5, 1)[0].sort(), [0, 1, 2]);
});
test('Дзеркала: старе збереження налаштувань бере їх із свого набору', () => { for (const [q, P] of Object.entries(PRESETS)) { assert.ok(LEVELS[P.mirror] !== undefined); assert.equal(restore({ v: 2, quality: q }).mirror, P.mirror); } assert.equal(restore({ v: 2, quality: 'own' }).mirror, 2); });
