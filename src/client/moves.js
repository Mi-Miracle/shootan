import { Quaternion, Vector3 } from 'three';

/*
 * Записані рухи людей (Quaternius, CC0; перекладає на скелет гри tools/people/motion.py): public/people/motion.bin.
 * Кліпи: idle talk fold phone walk jog sprint carry crouch low death hit struck knock dance kneel, мерців: zidle zwalk scratch;
 * стрибок leap land, вода swim tread, руки: chat torch high open reap sow pour push, бій: jab cross hook slash sweep chop heavy throw, решта: climb rise yes nope.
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
const sway = (t, [a, b]) => { if (t < b) return t; const l = b - a, k = (t - b) % (2 * l); return k < l ? b - k : a + k - l; };
const ARMS = new Set(['spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR']), RIGHT = new Set(['armR', 'foreR', 'handR']), REST = new Set([...ARMS].filter((n) => /arm|fore|hand/.test(n)));
export const PART = { up: ARMS, right: RIGHT, arms: REST };
/** Кладе кліп поверх уже поставленої пози на частку w. legs: скільки з того дістається ногам і стегнам. part: лише ці кістки. */
export function lay(h, name, t, w, { legs = 0, loop = false, part = null } = {}) {
  sample(name, t, loop, alt); const b = h.b, k = h.hipZ === undefined ? 1 : h.hipY / 0.93, on = part ?? ARMS;
  for (let q = 0; q < N; q++) { const n = D.bones[q], v = on.has(n) ? w : part ? 0 : w * legs; if (v > 0) b[n].quaternion.slerp(Q.fromArray(alt, 3 + q * 4), v); }
  if (!part && legs) { const v = w * legs, p = b.hips.position; p.x += (alt[0] * k - p.x) * v; p.y += (h.hipY + alt[1] * k - p.y) * v; p.z += ((h.hipZ ?? 0) + alt[2] * k - p.z) * v; }
}
/** Повзання: скільки радіан циклу на метр шляху, щоб кисть на землі не ковзала. Те саме у власних руках і в тілі друга. */
export const CRAWL = 8;
const Y = new Vector3(0, 1, 0);
/** Повертає ноги в бік руху, а груди лишає там, куди дивиться людина. */
export function twist(h, a) { const b = h.b; b.hips.quaternion.premultiply(Q.setFromAxisAngle(Y, a)); b.spine.quaternion.premultiply(Q.setFromAxisAngle(Y, -a / 2)); b.chest.quaternion.premultiply(Q); }
/** Куди йде тіло відносно погляду: { turn: поворот ніг, way: 1 уперед, -1 задкує }. */
export function heading(vx, vz, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw), f = -vx * s - vz * c, r = vx * c - vz * s; if (f * f + r * r < 0.02) return { turn: 0, way: 1 }; const a = Math.atan2(r, f), back = Math.abs(a) > 1.75; return { turn: -(back ? a - Math.sign(a) * Math.PI : a), way: back ? -1 : 1 };
}
/** Коротка дія поверх решти рухів (удар, кидок, поштовх від кулі). from і hit: відрізок кліпу до влучання, when: коли воно стається в грі. */
export class Stunt {
  constructor(name, { from = 0, hit = 0, when = 0, rate = 1, dur = null, fall = 0.22, part = null, legs = 1 } = {}) { Object.assign(this, { name, from, hit, when, rate, fall, part, legs, t: 0, dur: dur ?? when + (clipOf(name).len - (when ? hit : from)) / rate }); }
  /** still: 0 іде, 1 стоїть (тоді працюють і ноги). Повертає false, коли скінчилося. */
  step(h, dt, still = 1) {
    this.t += dt; const { t, when, dur } = this; if (t >= dur) return false; const at = when && t < when ? this.from + (this.hit - this.from) * (t / when) : when ? this.hit + (t - when) * this.rate : this.from + t * this.rate, c = clipOf(this.name).len; this.w = Math.min(1, t / 0.09, (dur - t) / this.fall); lay(h, this.name, this.name === 'chop' ? at % c : Math.min(at, c), this.w, { legs: still * this.legs, part: this.part }); return true;
  }
}
/** Удар за хватом зброї: який кліп і яка мить у ньому влучає. n чергує сторони. */
const BLOWS = { fists: [['jab', 0, 0.31], ['cross', 0, 0.37]], knife: [['cross', 0, 0.37], ['slash', 0, 0.23]], one: [['slash', 0, 0.23], ['sweep', 0, 0.25]], two: [['chop', 0.62, 1.12], ['sweep', 0, 0.25]] };
export function blow(grip, hard, n, long) { const l = BLOWS[grip] ?? BLOWS.fists, [name, from, hit] = hard ? grip === 'fists' ? ['hook', 0, 0.26] : ['heavy', 0, 0.45] : l[n % l.length]; return new Stunt(name, { from, hit, when: long * 0.28, dur: Math.max(0.5, long * 0.95) }); }

/** Програвач одного тіла: новий кліп переходить із попереднього плавно. */
export class Mover {
  constructor() { this.name = null; this.at = 0; this.fade = 1; this.now = new Float32Array(S); this.from = new Float32Array(S); }
  /** Грає кліп. at: точна мить замість годинника. */
  play(name, dt, { rate = 1, loop = true, fade = 0.25, at = null, start = 0, span = null } = {}) { // span: дійшовши до кінця відрізка, ходить ним туди й назад
    if (name !== this.name) { this.fade = this.name ? 0 : 1; this.from.set(this.now); this.at = start; this.name = name; }
    this.at = at ?? this.at + dt * rate; this.fade = Math.min(1, this.fade + dt / fade); sample(name, span ? sway(this.at, span) : this.at, loop, tmp); return this.settle();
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
