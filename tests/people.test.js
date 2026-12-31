import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handJoints, heads, partGeo, unpack } from '../src/client/people.js';
import { Mover, clipOf, sample, unpackMoves } from '../src/client/moves.js';

const load = (f) => { const b = readFileSync(new URL(`../public/people/${f}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const D = unpack(load('people.bin')), M = unpackMoves(load('motion.bin'));
test('готові тіла: кожна частина ціла, ваги кісток дають одиницю', () => {
  for (const name of Object.keys(D.parts)) {
    const g = partGeo(name), p = g.attributes.position, w = g.attributes.skinWeight, k = g.attributes.skinIndex, x = g.index.array; assert.ok(p.count > 20 && x.length % 3 === 0, name);
    for (let i = 0; i < x.length; i++) assert.ok(x[i] < p.count, name);
    for (let i = 0; i < p.count; i += 7) { assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 0.02, name); assert.ok(Math.max(k.getX(i), k.getY(i), k.getZ(i), k.getW(i)) < 17, name); assert.ok(Math.abs(p.getX(i)) < 1.2 && p.getY(i) > -0.4 && p.getY(i) < 2, name); }
  }
  for (const s of ['m', 'f', 'b']) { for (const q of ['tee', 'long', 'plain', 'heavy', 'suit', 'slim', 'pants', 'cargo', 'shorts', 'bare', 'legs', 'shoes01', 'shoes04']) assert.ok(D.parts[`${s}.${q}`], `${s}.${q}`); assert.ok(heads(s, false).length && heads(s, true).length, s); } assert.ok(handJoints());
});
test('записані рухи: цілі, петлі сходяться, ноги на землі', () => {
  const a = new Float32Array(71), b = new Float32Array(71); assert.equal(M.bones.length, 17);
  for (const [n, c] of Object.entries(M.clips)) { for (let t = 0; t <= c.len; t += 0.05) { sample(n, t, false, a); assert.ok(a.every(Number.isFinite), n); assert.ok(a[1] > -0.95 && a[1] < (n === 'climb' ? 0.2 : 0.1), `${n}: стегна ${a[1]}`); } }
  for (const n of ['idle', 'walk', 'jog', 'sprint', 'crouch', 'zwalk', 'zidle', 'dance', 'swim', 'tread', 'chat', 'torch']) { sample(n, 0, false, a); sample(n, clipOf(n).len, false, b); for (let q = 3; q < 71; q += 4) { const d = Math.abs(a[q] * b[q] + a[q + 1] * b[q + 1] + a[q + 2] * b[q + 2] + a[q + 3] * b[q + 3]); assert.ok(d > 0.97, `${n}: петля рветься (${d})`); } }
});
test('рухи переходять плавно, без стрибків між кроком, бігом і спокоєм', () => {
  const m = new Mover(), old = new Float32Array(71); for (let k = 0; k < 300; k++) { const pace = k < 60 ? 0 : Math.min(6.5, (k - 60) * 0.05); if (pace) m.stroll(pace, 1 / 60); else m.play('idle', 1 / 60); if (k) for (let q = 3; q < 71; q += 4) { const d = Math.abs(m.now[q] * old[q] + m.now[q + 1] * old[q + 1] + m.now[q + 2] * old[q + 2] + m.now[q + 3] * old[q + 3]); assert.ok(d > 0.96, `кадр ${k}, кістка ${M.bones[(q - 3) / 4]}: ${d}`); } old.set(m.now); }
  m.stroll(-1, 0.016); assert.ok(m.now.every(Number.isFinite));
});
