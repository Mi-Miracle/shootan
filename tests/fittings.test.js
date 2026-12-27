import test from 'node:test';
import assert from 'node:assert/strict';
import { facades, fittings, free } from '../src/client/fittings.js';
import { Builder, TEMPLATES } from '../src/sim/worldgen.js';
import { ZONE_BLOCKS } from '../src/sim/blocks.js';
import { makeRng } from '../src/sim/rng.js';
import { PROPS } from '../src/client/props3d.js';
import '../src/client/homeprops.js';
import '../src/client/fittings3d.js';

const TYPES = ['house', 'bighouse', 'shed', 'shop', 'barn', 'garage', 'barracks', 'hangar', 'panel', 'hall', 'works', 'store', 'culture', 'firehouse', 'pool', 'station'];
const make = (type, seed, rot) => { const b = new Builder(type, 100 + seed * 31, 5, 40 - seed * 17, rot), zone = ZONE_BLOCKS[type]; (zone ?? TEMPLATES[type])(b, zone ? makeRng(seed) : 'brick', zone ? {} : 'roofR', zone ? undefined : () => 0); return b.b; };
const all = TYPES.flatMap((type) => [0, 1, 2, 3].map((k) => ({ type, b: make(type, k + 1, k) })));

test('Деталі фасадів: кожна річ має модель і висить на суцільній стіні, не на вікні й не на дверях', () => {
  for (const { type, b } of all) for (const q of fittings(b)) {
    const name = q.type.split(':')[0]; assert.ok(PROPS[name], `${type}: нема моделі ${name}`);
    for (const v of [q.x, q.y, q.z, q.rot]) assert.ok(Number.isFinite(v), `${type}: ${name} без місця`);
    if (!q.S || /^(gas|steam)|birdhouse|ivy/.test(name)) continue;
    const S = facades(b)[q.S.i ?? Math.round((q.S.rot / (Math.PI / 2) - b.rot + 4) % 4)];
    assert.ok(free(S, q.u - 0.1, q.u + 0.1, q.h - 0.1, q.h + 0.1, 0), `${type}: ${name} висить у повітрі, на вікні чи дверях (u=${q.u.toFixed(2)}, y=${q.h.toFixed(2)})`);
  }
});

test('Деталі фасадів: речі на одній стіні не налазять одна на одну', () => {
  for (const { type, b } of all) { const L = fittings(b).filter((q) => q.S && !/^(gas|steam)|birdhouse|ivy/.test(q.type));
    for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (L[i].S === L[j].S) assert.ok(Math.hypot(L[i].u - L[j].u, L[i].h - L[j].h) > 0.2, `${type}: ${L[i].type} на ${L[j].type}`); }
});

test('Деталі фасадів: те саме місце завжди дає те саме, а сусідні будинки різні', () => {
  const list = (b) => fittings(b).map((q) => `${q.type} ${q.x.toFixed(2)} ${q.y.toFixed(2)} ${q.z.toFixed(2)}`).join('|'), kinds = (b) => fittings(b).map((q) => q.type).join('|');
  assert.equal(list(make('house', 2, 1)), list(make('house', 2, 1))); assert.ok(new Set([1, 2, 3, 4, 5, 6].map((s) => kinds(make('house', s, 0)))).size >= 4);
  for (const type of ['house', 'panel', 'works', 'hall', 'firehouse']) assert.ok(fittings(make(type, 1, 0)).length >= 3, type);
});
