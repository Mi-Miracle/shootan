import test from 'node:test';
import assert from 'node:assert/strict';
const store = new Map(); let cap = Infinity; globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { if (v.length > cap) throw new Error('quota'); store.set(k, String(v)); }, removeItem: (k) => store.delete(k) };
const { ZoneMap } = await import('../src/sim/zone.js'), { LocalConnection } = await import('../src/client/connection.js'), { SLOTS, about, free, list, wipe } = await import('../src/client/saves.js'), { seasonAt } = await import('../src/sim/season.js');
const map = new ZoneMap();

test('Кілька збережень: кожна гра окрема, старе єдине збереження стає грою 1', () => {
  const c = new LocalConnection(map); c.save(); assert.equal(store.size, 0, 'поки гру не почато, нічого не пишемо'); assert.ok(c.fresh('Перша')); c.me.hunger = 41; c.save(); const old = store.get('shutan-zone-4'); store.clear(); store.set('shutan-zone-4', old); assert.equal(list()[0].name, 'Гра 1'); assert.ok(LocalConnection.hasSave());
  assert.ok(c.fresh('Зимова', 1, 'winter')); assert.equal(c.slot, 2); assert.equal(seasonAt(c.world).id, 'winter'); c.me.hunger = 77; c.played = 4000; c.save(); assert.equal(list().length, 2); const w = list().find((s) => s.n === 2); assert.equal(w.name, 'Зимова'); assert.equal(w.she, 1); assert.match(about(w), /День 1, зима.*1 год 6 хв/);
  c.open(list().find((s) => s.n === 1)); assert.equal(Math.round(c.me.hunger), 41); c.save(); c.open(list().find((s) => s.n === 2)); assert.equal(Math.round(c.me.hunger), 77); assert.equal(c.me.she, 1); assert.equal(seasonAt(c.world).id, 'winter');
});
test('Місця скінчилися: нова гра нічого не стирає; стерте звільняє місце; повне сховище не псує старе', () => {
  const c = new LocalConnection(map); while (free()) { assert.ok(c.fresh('')); c.save(); } assert.equal(list().length, SLOTS); const was = [...store]; assert.equal(c.fresh('Ще'), false); assert.deepEqual([...store], was); wipe(3); assert.equal(free(), 3); assert.equal(list().length, SLOTS - 1);
  c.open(list().find((s) => s.n === 1)); const txt = store.get('shutan-zone-4'); cap = 10; c.save(); assert.ok(c.full); assert.equal(store.get('shutan-zone-4'), txt); cap = Infinity; c.save(); assert.ok(!c.full);
});
