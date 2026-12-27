import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Trotter, breed, herdPose, hide, unpackHerd } from '../src/client/herd.js';
import { makeAnimal } from '../src/client/animals3d.js';
import { SPECIES } from '../src/sim/animals.js';

const b = readFileSync(new URL('../public/animals/animals.bin', import.meta.url)), D = unpackHerd(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), READY = Object.keys(D.models), kind = (n) => ({ doe: 'deer', rooster: 'chicken' })[n] ?? n;
test('готові звірі: сітки цілі, кістки на місці, усі звичайні види є', () => {
  for (const [n, S] of Object.entries(SPECIES)) assert.ok(breed(n), n);
  for (const n of READY) { const M = breed(n); M.bones.forEach((q, i) => assert.ok(!q.up || M.bones.findIndex((p) => p.n === q.up) < i, `${n}.${q.n}`)); for (const c of ['walk', 'run', 'idle', 'eat', 'die']) assert.ok(M.clips[c], `${n}: ${c}`); if (SPECIES[kind(n)].bite) assert.ok(M.clips.attack, n);
    for (const { g } of hide(n)) { const p = g.attributes.position, w = g.attributes.skinWeight, k = g.attributes.skinIndex, x = g.index.array; for (let i = 0; i < x.length; i++) assert.ok(x[i] < p.count, n); for (let i = 0; i < p.count; i++) { assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 0.01, n); assert.ok(Math.max(k.getX(i), k.getY(i), k.getZ(i), k.getW(i)) < M.bones.length, n); } } }
});
/** Найнижча й найвища точка шкури в позі. */
function span(m) { m.root.updateMatrixWorld(true); const v = new THREE.Vector3(); let lo = 9, hi = -9; for (const q of m.root.children) if (q.isSkinnedMesh) { q.skeleton.update(); for (let i = 0; i < q.geometry.attributes.position.count; i += 9) { q.getVertexPosition(i, v); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } } return [lo, hi]; }
test('рухи звірів: петлі сходяться, ноги не провалюються, мертвий лежить', () => {
  for (const n of READY) {
    const M = breed(n), S = SPECIES[kind(n)], N = 3 + M.bones.length * 4, A = new Float32Array(N), B = new Float32Array(N), m = makeAnimal(kind(n), { doe: 0.8, rooster: 0.9 }[n] ?? 0.1);
    for (const c of ['walk', 'trot', 'run', 'idle', 'eat']) if (M.clips[c]) { herdPose(M, c, 0, false, A); herdPose(M, c, M.clips[c].len, false, B); for (let q = 3; q < N; q += 4) assert.ok(Math.abs(A[q] * B[q] + A[q + 1] * B[q + 1] + A[q + 2] * B[q + 2] + A[q + 3] * B[q + 3]) > 0.985, `${n}.${c}: петля рветься на ${M.bones[(q - 3) / 4].n}`); }
    for (const [c, k] of Object.entries(M.clips)) { let lo = 9, hi; for (let i = 0; i <= 8; i++) { m.go.name = null; m.go.play(c, 0, { at: (k.len * i) / 8, loop: false }); const P = m.go.now; assert.ok(P.every(Number.isFinite), `${n}.${c}`); m.list[0].position.set(m.home.x + P[0], m.home.y + P[1], m.home.z + P[2]); m.list.forEach((q, j) => q.quaternion.fromArray(P, 3 + j * 4)); const s = span(m); lo = Math.min(lo, s[0]); hi = s[1]; } if (process.env.SHOW) console.log(n, c, (lo / S.h).toFixed(3), (hi / S.h).toFixed(2)); assert.ok(lo > -0.047 * S.h || (['shellback', 'hare'].includes(n) && c === 'die'), // язик чи вухо мертвого лягає в траву
      `${n}.${c}: ${lo.toFixed(3)} під землею`); if (c === 'die') assert.ok(hi < S.h * (n === 'moose' ? 0.95 : 0.72), `${n}: мертвий стоїть (${hi})`); }
  }
});
test('хода звірів плавна від спокою до бігу', () => {
  for (const n of ['wolf', 'deer', 'horse', 'hare']) { const G = new Trotter(n), S = SPECIES[n], old = new Float32Array(G.now.length); for (let k = 0; k < 420; k++) { const v = Math.min(S.run, Math.max(0, k - 40) * 0.03); if (v > 0.12) G.stride(v, 1 / 60); else G.play('idle', 1 / 60); if (k) for (let q = 3; q < old.length; q += 4) { const d = Math.abs(G.now[q] * old[q] + G.now[q + 1] * old[q + 1] + G.now[q + 2] * old[q + 2] + G.now[q + 3] * old[q + 3]); assert.ok(d > (n === 'hare' ? 0.7 : 0.9), `${n}, кадр ${k}, ${G.M.bones[(q - 3) / 4].n}: ${d}`); } old.set(G.now); } }
});
