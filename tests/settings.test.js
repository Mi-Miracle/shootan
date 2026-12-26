import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GFX, Governor, ITEMS_OF, PRESETS, SHADOWS, change, reset, restore, show } from '../src/client/settings.js';

test('Налаштування: звичні значення дозволені, набори повні й теж дозволені', () => {
  const ok = (s, v) => (s.type === 'flag' ? typeof v === 'boolean' : s.type === 'pick' ? s.opts.some(([q]) => q === v) : v >= s.min && v <= s.max);
  assert.equal(new Set(ITEMS_OF.map((s) => s.k)).size, ITEMS_OF.length, 'кожне має свій ключ');
  for (const s of ITEMS_OF) { assert.ok(ok(s, s.def), s.k); if (s.type === 'range') assert.ok(show(s, s.def).length > 0); }
  for (const [n, P] of Object.entries(PRESETS)) { assert.deepEqual(Object.keys(P).sort(), [...GFX].sort(), n); for (const k of GFX) assert.ok(ok(ITEMS_OF.find((s) => s.k === k), P[k]), `${n}: ${k}`); assert.ok(P.shadow === 0 || SHADOWS[P.shadow]); }
});
test('Налаштування: старе збереження не губиться, зіпсоване лагодиться', () => {
  const o = restore({ quality: 'low', sens: 1.4, volume: 0.3, voice: 'open', voices: 1.5, keys: { KeyE: 'KeyF' } }); assert.equal(o.quality, 'low'); assert.equal(o.shadow, PRESETS.low.shadow); assert.equal(o.sens, 1.4); assert.equal(o.volume, 0.3); assert.equal(o.voice, 'open'); assert.deepEqual(o.keys, { KeyE: 'KeyF' });
  const bad = restore({ v: 2, quality: 'mid', fov: 'широко', sens: 900, shadow: 77, bloom: 1, keys: null }); assert.equal(bad.fov, 72); assert.equal(bad.sens, 1); assert.equal(bad.shadow, 2); assert.equal(bad.bloom, true); assert.deepEqual(bad.keys, {});
  assert.equal(restore(null).quality, 'mid'); const mine = change(restore(null), 'shadow', 0); assert.deepEqual(restore(JSON.parse(JSON.stringify(mine))), mine);
});
test('Налаштування: окрема графіка робить набір своїм, а набір міняє все одразу', () => {
  const o = restore(null); change(o, 'fov', 80); assert.equal(o.quality, 'mid'); change(o, 'grass', 0.2); assert.equal(o.quality, 'own'); change(o, 'quality', 'ultra'); assert.equal(o.grass, PRESETS.ultra.grass); assert.equal(o.fov, 80, 'кут огляду набір не чіпає');
  assert.equal(change(restore(null), 'quality', 'mid', 1.5).scale, 0.65); change(o, 'volume', 0.1); reset(o, 'snd'); assert.equal(o.volume, 0.7); assert.equal(o.quality, 'ultra'); reset(o, 'gfx'); assert.equal(o.quality, 'mid'); assert.equal(o.fov, 72);
});
test('Плавність: чіткість падає, коли кадрів бракує, і вертається, коли їх досить', () => {
  const g = new Governor(), run = (fps, s) => { for (let i = 0; i < fps * s; i++) g.step(1 / fps, 60); }; run(60, 5); assert.equal(g.k, 1); run(35, 5); const low = g.k; assert.ok(low < 0.8 && low >= 0.5); run(20, 30); assert.equal(g.k, 0.5); run(60, 60); assert.equal(g.k, 1); g.k = 0.6; assert.equal(g.step(1 / 60, 0), true); assert.equal(g.k, 1);
});
