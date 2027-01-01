import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CAMOS, FABRICS, camoOf, fabricData, fabricOf, stamp, wornOf } from '../src/client/fabric.js';
import { ribbon, sack } from '../src/client/sewn.js';
import { P, box } from '../src/client/parts.js';
import { MODULES, WEARABLES } from '../src/sim/wear.js';
import { ITEMS } from '../src/sim/items.js';

test('Фактури: усі шари є, сходяться на краях і в середньому не міняють яскравості речі', () => {
  const { data, size, layers, mean } = fabricData(); assert.equal(layers, FABRICS.length + 2 + Math.max(...Object.values(CAMOS).map((c) => c[0])), 'матеріали, бруд і камуфляжі'); assert.equal(data.length, size * size * 4 * layers); assert.equal(mean.length, FABRICS.length);
  mean.forEach(([b, a], k) => { assert.ok(b > 0.38 && b < 0.6, `${FABRICS[k]}: яскравість ${b}`); assert.ok(a > 0.3 && a <= 1, `${FABRICS[k]}: шорсткість ${a}`); });
  const jump = (i) => { let d = 0; for (let j = 0; j < size; j++) { const at = (x) => data[(FABRICS.length * size * size + j * size + (x % size)) * 4]; d += Math.abs(at(i) - at(i + 1)); } return d / size; };
  assert.ok(jump(size - 1) < jump(100) * 1.4, 'плями мають сходитися на краю плитки: стрибок там не більший, ніж посередині');
});
test('Кожен рядок таблиці матеріалів називає справжню річ', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL('../src/client/fabric.js', import.meta.url), 'utf8'), made = src.slice(src.indexOf('const MADE'), src.indexOf('}, KIND'));
  for (const [, l] of made.matchAll(/: '([^']+)'/g)) for (const id of l.split(' ')) assert.ok(WEARABLES[id] || MODULES[id] || ITEMS[id], `немає речі ${id}`);
  for (const id of Object.keys(WEARABLES)) assert.ok(FABRICS.includes(fabricOf(id)));
});
test('Знос видно сходинками: цілу, потерту, побиту й дірану річ', () => { assert.deepEqual([undefined, 100, 60, 30, 5, 0].map((cond) => wornOf({ cond })), [0, 0, 1, 2, 3, 3]); });
test('М\'які форми не важчі за заокруглену коробку і не вилазять за її міру', () => {
  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3, g = sack(0.3, 0.34, 0.05, 0.02), b = new THREE.Box3().setFromBufferAttribute(g.attributes.position).getSize(new THREE.Vector3());
  assert.ok(tris(g) < tris(box(0.3, 0.34, 0.05, 0.02))); assert.ok(b.x < 0.32 && b.y < 0.341 && b.z < 0.06, JSON.stringify(b)); assert.ok(g.attributes.normal.array.every(Number.isFinite));
  const p = g.attributes.position, n = g.attributes.normal; let out = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i) > 0) out++; assert.equal(out, p.count, 'нормалі назовні');
  const r = ribbon([[0.1, 1.4, -0.14], [0.11, 1.49, 0], [0.1, 1.4, 0.14]], 0.05, 0.016, 8), rn = r.attributes.normal; let up = 0; for (let i = 0; i < rn.count; i++) up += rn.getY(i); assert.ok(up > 0, 'стрічка на плечі дивиться вгору');
  assert.ok(!P('matte', g, '#fff').attributes.rim); assert.equal(stamp(g, 'leather').attributes.aFab.getX(0), FABRICS.indexOf('leather'));
});
test('Камуфляж: кожен шар має всі чотири барви, жодна не забирає собі все; річ із камуфляжем справжня', async () => {
  const { data, size } = fabricData(); for (const [name, [lay]] of Object.entries(CAMOS)) { const n = [0, 0, 0, 0], o = (FABRICS.length + 1 + lay) * size * size * 4; for (let i = 0; i < size * size; i++) n[[2, 1, 0].map((k) => data[o + i * 4 + k] > 127).indexOf(true) < 0 ? 0 : 3 - [2, 1, 0].findIndex((k) => data[o + i * 4 + k] > 127)]++; n.forEach((v, k) => assert.ok(v / size / size > 0.02 && v / size / size < 0.75, `${name}: барва ${k} займає ${v / size / size}`)); }
  const src = await (await import('node:fs/promises')).readFile(new URL('../src/client/fabric.js', import.meta.url), 'utf8'), l = src.slice(src.indexOf('const PAINTED'), src.indexOf('CAMOED = ')); for (const [, t] of l.matchAll(/: '([^']+)'/g)) for (const id of t.split(' ')) { assert.ok(WEARABLES[id] || MODULES[id] || ITEMS[id], `немає речі ${id}`); assert.ok(CAMOS[camoOf(id)]); }
});
