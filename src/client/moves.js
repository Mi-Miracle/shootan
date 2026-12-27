import { Quaternion } from 'three';

/*
 * Записані рухи людей (Quaternius, CC0; перекладає на скелет гри tools/people/motion.py): public/people/motion.bin.
 * Кліпи: idle talk fold phone walk jog sprint carry crouch low death hit struck knock dance kneel, мерців: zidle zwalk scratch.
 * speed: з якою швидкістю (м/с) треба йти, щоб стопи не ковзали. Обертання локальні, тому поверх можна додавати свої повороти: кожен кадр поза береться наново.
 */
const D = { bones: [], clips: {}, bin: null }, N = 17, S = 3 + N * 4;
export function unpackMoves(buf) { const n = new DataView(buf).getUint32(0, true); Object.assign(D, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))); D.bin = new Int16Array(buf, 4 + n, (buf.byteLength - 4 - n) >> 1); return D; }
export const clipOf = (name) => D.clips[name];

/** Поза кліпу в мить t (секунди): зсув стегон і 17 обертань у out. */
export function sample(name, t, loop, out) {
  const c = D.clips[name], f = loop ? ((t / c.len % 1 + 1) % 1) * (c.n - 1) : Math.min(1, Math.max(0, t / c.len)) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, a = c.at / 2 + i * 3, A = c.at / 2 + c.n * 3 + i * N * 4;
  for (let q = 0; q < 3; q++) out[q] = (D.bin[a + q] * (1 - k) + D.bin[a + 3 + q] * k) / 8000;
  for (let q = 0; q < N; q++) { const o = 3 + q * 4, p = A + q * 4; let l = 0; for (let j = 0; j < 4; j++) { const v = D.bin[p + j] * (1 - k) + D.bin[p + N * 4 + j] * k; out[o + j] = v; l += v * v; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) out[o + j] *= l; }
  return out;
}
/** Веде out до to на частку k (обертання найкоротшим шляхом). */
function mix(out, to, k) {
  for (let q = 0; q < 3; q++) out[q] += (to[q] - out[q]) * k;
  for (let o = 3; o < S; o += 4) { const d = out[o] * to[o] + out[o + 1] * to[o + 1] + out[o + 2] * to[o + 2] + out[o + 3] * to[o + 3] < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) { out[o + j] += (to[o + j] * d - out[o + j]) * k; l += out[o + j] ** 2; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) out[o + j] *= l; }
}
const tmp = new Float32Array(S), alt = new Float32Array(S), Q = new Quaternion(), ONE = new Quaternion(), LEGS = new Set(['hips', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR']);
/** Програвач одного тіла: новий кліп переходить із попереднього плавно. */
export class Mover {
  constructor() { this.name = null; this.at = 0; this.fade = 1; this.now = new Float32Array(S); this.from = new Float32Array(S); }
  /** Грає кліп. at: точна мить замість годинника. */
  play(name, dt, { rate = 1, loop = true, fade = 0.25, at = null, start = 0 } = {}) {
    if (name !== this.name) { this.fade = this.name ? 0 : 1; this.from.set(this.now); this.at = start; this.name = name; }
    this.at = at ?? this.at + dt * rate; this.fade = Math.min(1, this.fade + dt / fade); sample(name, this.at, loop, tmp); return this.settle();
  }
  /** Хода з будь-якою швидкістю: між кроком walk і бігом поза змішується, стопи не ковзають. pace від'ємна: задкує. */
  stroll(pace, dt, walk = 'walk', fade = 0.25) {
    const v = Math.abs(pace), a = D.clips[walk], j = D.clips.jog, c = D.clips.sprint, w = Math.min(1, Math.max(0, (v - 1.5) / 2.3)), q = Math.min(1, Math.max(0, (v - 4.8) / 1.5)), one = (k) => 1 / (k.len * k.speed), beat = v * ((1 - w) * one(a) + w * ((1 - q) * one(j) + q * one(c)));
    if (this.name !== walk) { this.fade = this.name ? 0 : 1; this.from.set(this.now); this.name = walk; this.step ??= 0; } this.step = (this.step + dt * Math.sign(pace) * Math.max(0.3, beat) + 1) % 1; this.fade = Math.min(1, this.fade + dt / fade);
    sample(walk, this.step * a.len, true, tmp); if (w > 0) mix(tmp, sample('jog', this.step * j.len, true, alt), w); if (q > 0) mix(tmp, sample('sprint', this.step * c.len, true, alt), q); return this.settle();
  }
  settle() { if (this.fade >= 1) this.now.set(tmp); else { const f = this.fade; this.now.set(this.from); mix(this.now, tmp, f * f * (3 - 2 * f)); } return this; }
  /** Ставить тіло в позу. upper: яка частка руху дістається тулубу й рукам (решта рівна стійка): хто цілиться, того не розгойдує. */
  pose(h, upper = 1) {
    const b = h.b, P = this.now, k = h.hipZ === undefined ? 1 : h.hipY / 0.93; b.hips.position.set(P[0] * k, h.hipY + P[1] * k, (h.hipZ ?? 0) + P[2] * k);
    for (let q = 0; q < N; q++) { const n = D.bones[q]; Q.fromArray(P, 3 + q * 4); if (upper < 1 && !LEGS.has(n)) Q.slerp(ONE, 1 - upper); b[n].quaternion.copy(Q); }
  }
}
