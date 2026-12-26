import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('Екран: кожен id трапляється в коді один раз, інакше кнопки одного вікна читають поля іншого', () => {
  const dir = new URL('../src/client/', import.meta.url), seen = new Map();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) for (const [, id] of readFileSync(new URL(f, dir), 'utf8').matchAll(/[\s]id="([\w-]+)"/g)) seen.set(id, [...(seen.get(id) ?? []), f]);
  const TURNS = ['cont', 'r-log']; // різні вигляди того самого місця, разом на екрані не бувають
  const twice = [...seen].filter(([id, l]) => l.length > 1 && !TURNS.includes(id)).map(([id, l]) => `${id}: ${l.join(', ')}`); assert.deepEqual(twice, []);
});
