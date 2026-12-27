import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ghoul, ghoulGeo, unpackGhouls, Ghoul } from '../src/client/ghouls.js';
import { BONES } from '../src/client/human.js';
import { KINDS } from '../src/sim/zombies.js';

const at = (f) => new URL(`../public/${f}`, import.meta.url), b = readFileSync(at('mutants/mutants.bin')), D = unpackGhouls(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
test('готові мутанти: усі види є, сітки й ваги цілі, фактури й автори на місці', () => {
  const who = readFileSync(at('mutants/LICENSE.txt'), 'utf8');
  for (const k of ['shade', 'leaper', 'whisper', 'bloat', 'hurler']) {
    assert.ok(KINDS[k]?.mutant && ghoul(k), k); assert.ok(who.includes(k), `автор ${k}`); for (const n of BONES) assert.ok(D.models[k].joints[n].every(Number.isFinite), `${k}.${n}`); assert.ok(existsSync(at(`mutants/${k}.webp`)) && (!ghoul(k).normal || existsSync(at(`mutants/${k}_n.webp`))), `фактура ${k}`);
    const g = ghoulGeo(k), p = g.attributes.position, w = g.attributes.skinWeight, i = g.attributes.skinIndex; assert.ok(g.index.array.every((v) => v < p.count), k); for (let v = 0; v < p.count; v += 7) { assert.ok(Math.abs(w.getX(v) + w.getY(v) + w.getZ(v) + w.getW(v) - 1) < 0.01, k); assert.ok(Math.max(i.getX(v), i.getY(v), i.getZ(v), i.getW(v)) < BONES.length, k); } }
});
test('готовий мутант стає на землю в будь-якій позі, і поправка не накопичується', () => {
  for (const k of ['shade', 'leaper', 'bloat']) { const h = new Ghoul(k), y0 = h.b.hips.position.y, x0 = h.b.hips.rotation.x; h.b.legL.rotation.x = 0.6; h.b.legR.rotation.x = 0.9; for (let i = 0; i < 20; i++) { h.free(); h.plant(1, k === 'leaper'); const L = h.low(); assert.ok(Math.abs(Math.min(L.f[0], L.h[0])) < 0.002, `${k}: ${L.f} ${L.h}`); } h.free(); assert.ok(Math.abs(h.b.hips.position.y - y0) < 1e-6 && Math.abs(h.b.hips.rotation.x - x0) < 1e-6, k); }
});
test('фактури будинків: кожна названа в textures.js лежить у public/walls разом із рельєфом і джерелом', () => {
  const T = readFileSync(new URL('../src/client/textures.js', import.meta.url), 'utf8').match(/const PHOTO = \{[\s\S]*?\n\}/)[0], F = new Set([...T.matchAll(/\['(\w+)'/g)].map((m) => m[1])); assert.ok(F.size > 10); for (const f of F) assert.ok(existsSync(at(`walls/${f}.webp`)) && existsSync(at(`walls/${f}_n.webp`)), f); assert.ok(existsSync(at('walls/LICENSE.txt')));
});
