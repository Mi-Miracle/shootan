import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { partGeo, unpack } from '../src/client/people.js';
import { Fit, onSeat } from '../src/client/fit.js';
import { RIGID, PACKS } from '../src/client/wardrobe.js';
import { WEARABLES } from '../src/sim/wear.js';

const b = readFileSync(new URL('../public/people/people.bin', import.meta.url)); unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const BODIES = ['m.tee', 'm.plain', 'm.heavy', 'f.tee', 'f.heavy'].map((n) => [n, new Fit([[partGeo(n), 0]], n)]);
/** Найвища точка тіла над (x, z) і найдальша назад на (x, y). */
const verts = (n, f) => { const p = partGeo(n).attributes.position; let m = -9; for (let i = 0; i < p.count; i++) m = Math.max(m, f(p.getX(i), p.getY(i), p.getZ(i))); return m; };

test('Лямка йде понад плечем: не тоне в одязі й не висить над ним', () => {
  for (const [n, F] of BODIES) for (const s of [-1, 1]) {
    const p = F.brace(s * 0.108, 0.055, 0.014, -1, 1.4).attributes.position; let top = -9, x = 0; for (let i = 0; i < p.count; i++) { if (p.getY(i) > top) { top = p.getY(i); } x += p.getX(i) / p.count; }
    const body = verts(n, (X, y) => (Math.abs(X - s * 0.108) < 0.028 ? y : -9)); assert.ok(top > body + 0.004 && top < body + 0.035, `${n}: лямка ${top}, плече ${body}`); assert.ok(Math.abs(x - s * 0.108) < 0.01);
  }
});
test('Плита й рюкзак торкаються тіла, а не висять за ним', () => {
  for (const [n, F] of BODIES) for (const f of [-1, 1]) { const S = F.seat(f, 0.29, 0.33, 1.27), far = verts(n, (x, y, z) => (Math.abs(x) < 0.145 && Math.abs(y - 1.27) < 0.165 ? z * f - onSeat(S, x, y)[2] * f : -9)); assert.ok(Math.abs(far) < 0.002, `${n} ${f}: зазор ${far}`); }
  for (const [n, F] of BODIES) for (const id of Object.keys(PACKS).filter((k) => RIGID[k] && !['sling', 'scuba', 'sack'].includes(k))) { RIGID[id][1](F); const back = verts(n, (x, y, z) => (Math.abs(x) < 0.12 && y > 1.1 && y < 1.45 ? z : -9)), face = 0.135 + F.pack; assert.ok(Math.abs(face - back) < 0.025, `${id} на ${n}: рюкзак ${face}, спина ${back}`); }
});
test('Кожен жилет і рюкзак складається на будь-якому тілі, без дірок у числах', () => {
  for (const [n, F] of BODIES) for (const id of Object.keys(RIGID).filter((k) => RIGID[k][0] === 'chest')) for (const [g] of RIGID[id][1](F)) { const p = g.attributes.position; assert.ok(p.count > 20 && p.array.every(Number.isFinite), `${id} на ${n}`); g.computeBoundingBox(); assert.ok(g.boundingBox.max.y < 0.55 && g.boundingBox.min.y > -0.5 && g.boundingBox.min.z > -0.35 && g.boundingBox.max.z < 0.6 && g.boundingBox.max.x < 0.36, `${id} на ${n}: ${JSON.stringify(g.boundingBox)}`); }
  for (const id of Object.keys(WEARABLES)) if (['vest', 'back'].includes(WEARABLES[id].slots[0])) assert.ok(RIGID[id], id);
});
