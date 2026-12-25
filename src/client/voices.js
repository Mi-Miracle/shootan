/*
 * Голоси, які рахуються посемплово, без браузера: зв'язки, хрип, шум видиху й рот (форманти), що плавно міняє голосну.
 * Рівне тремтіння звучить як машина, тому тут усе нерівне: кожен поштовх зв'язок має свою силу й довжину.
 * voice(вид, настрій, зерно) → Float32Array на частоті RATE. Грає їх audio.js.
 */
export const RATE = 32000;
// Голосні: частоти перших трьох резонансів
const O = [480, 820, 2350], A = [720, 1180, 2500], U = [330, 690, 2250], E = [540, 1620, 2450], X = [500, 1320, 2400], M = [270, 900, 2150];
/* f: висота, size: розмір рота (менше число, більша голова), rough: нерівність, breath: видих, wet: булькання, gain */
export const VOICES = {
  walker: { f: 84, size: 0.96, rough: 0.55, breath: 0.35, wet: 0.12, gain: 1 },
  runner: { f: 118, size: 1.04, rough: 0.7, breath: 0.5, wet: 0.05, gain: 1 },
  crawler: { f: 72, size: 0.98, rough: 0.75, breath: 0.75, wet: 0.3, gain: 0.85 },
  screamer: { f: 172, size: 1.14, rough: 0.5, breath: 0.6, wet: 0, gain: 0.9 },
  brute: { f: 52, size: 0.8, rough: 0.6, breath: 0.4, wet: 0.15, gain: 1.15 },
  toxic: { f: 76, size: 0.92, rough: 0.6, breath: 0.55, wet: 0.8, gain: 1 },
  man: { f: 112, size: 1, rough: 0.08, breath: 0.1, wet: 0, gain: 1 },
};
/* len: секунди, pitch і loud: криві [частка часу, значення], mouth: голосні по черзі, push: перевантаження */
const MOODS = {
  idle: [
    { len: [1.7, 2.6], pitch: [[0, 1.02], [0.3, 1.1], [1, 0.78]], loud: [[0, 0], [0.16, 0.7], [0.4, 1], [0.75, 0.5], [1, 0]], mouth: [M, O, U], push: 1.2 },
    { len: [1.4, 2.1], pitch: [[0, 0.86], [0.5, 1.0], [1, 0.72]], loud: [[0, 0], [0.1, 0.5], [0.3, 0.8], [0.55, 0.35], [0.7, 0.75], [1, 0]], mouth: [U, X, M], push: 1.1 },
    { len: [1.1, 1.7], pitch: [[0, 0.95], [1, 0.7]], loud: [[0, 0], [0.25, 0.8], [1, 0]], mouth: [X, O], push: 1, sigh: 1 },
  ],
  angry: [
    { len: [0.7, 1.0], pitch: [[0, 1.1], [0.22, 1.7], [1, 1.05]], loud: [[0, 0], [0.09, 1], [0.6, 0.85], [1, 0]], mouth: [O, A, X], push: 2.6 },
    { len: [0.8, 1.2], pitch: [[0, 1.2], [0.4, 1.45], [0.55, 1.2], [0.7, 1.6], [1, 0.9]], loud: [[0, 0], [0.08, 0.9], [0.45, 0.6], [0.6, 1], [1, 0]], mouth: [X, E, A], push: 2.8 },
    { len: [0.55, 0.8], pitch: [[0, 1.4], [1, 0.95]], loud: [[0, 0], [0.06, 1], [0.5, 0.7], [1, 0]], mouth: [A, O], push: 2.4 },
  ],
  death: [{ len: [1.3, 1.9], pitch: [[0, 1.35], [0.2, 1.1], [1, 0.45]], loud: [[0, 0], [0.05, 1], [0.35, 0.55], [1, 0]], mouth: [A, O, U], push: 1.5, sigh: 0.8 }],
  scream: [{ len: [2.0, 2.4], pitch: [[0, 1.8], [0.18, 3.3], [0.55, 3.7], [0.8, 3.1], [1, 1.7]], loud: [[0, 0], [0.08, 0.8], [0.5, 1], [0.8, 0.8], [1, 0]], mouth: [E, A, A, X], push: 3.4 }],
  talk: [{ len: [2.2, 3.4], pitch: [[0, 1.15], [0.4, 1.0], [0.7, 1.08], [1, 0.8]], loud: [[0, 0], [0.03, 1], [0.94, 0.85], [1, 0]], mouth: [A, E, O, X, A, U, E, O, A, E, X, O], push: 1, words: true }],
};
const at = (keys, t) => { let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; const [a, x] = keys[i - 1], [b, y] = keys[i], k = Math.min(1, Math.max(0, (t - a) / (b - a))); return x + (y - x) * k * k * (3 - 2 * k); };

/** Резонанс рота: смуговий фільтр, частоту якого міняють на ходу. */
function pole() {
  let y1 = 0, y2 = 0, c = 0, r = 0, g = 0;
  return { set(f, bw) { r = Math.exp(-Math.PI * bw / RATE); c = 2 * r * Math.cos(2 * Math.PI * f / RATE); g = (1 - r * r) * 0.5; }, run(x) { const y = x * g + c * y1 - r * r * y2; y2 = y1; y1 = y; return y; } };
}
export function voice(kind, mood = 'idle', seed = 1) {
  let s = (seed * 2654435761 + kind.length * 7919 + mood.length * 104729) >>> 0; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const V = VOICES[kind] ?? VOICES.walker, l = MOODS[mood], m = l[Math.floor(rnd() * l.length)], len = m.len[0] + rnd() * (m.len[1] - m.len[0]), n = Math.floor(len * RATE), out = new Float32Array(n), base = V.f * (0.9 + rnd() * 0.2), mouth = m.words ? m.mouth.map(() => m.mouth[Math.floor(rnd() * m.mouth.length)]) : m.mouth;
  const F = [pole(), pole(), pole(), pole()], B = pole(), W = [0, 0, 0].map(() => ({ v: rnd() - 0.5, to: rnd() - 0.5 })), gain = [1, 1.25, 0.8, 0.35];
  let ph = 0, amp = 1, stretch = 1, breath = 0, last = 0, wet = 0, wetF = 300, dc = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if (i % 64 === 0) { // повільне блукання голосу й рота
      for (const w of W) { if (rnd() < 0.05) w.to = rnd() - 0.5; w.v += (w.to - w.v) * 0.03; }
      const q = t * (mouth.length - 1), k = Math.min(mouth.length - 2, Math.floor(q)), f = m.words ? Math.min(1, (q - k) * 2.5) : q - k; for (let j = 0; j < 3; j++) { const v = (mouth[k][j] + (mouth[k + 1][j] - mouth[k][j]) * f) * V.size * (1 + W[1].v * 0.14); F[j].set(v, [95, 120, 190][j] * (1 + V.breath * 0.6)); } F[3].set(3450 * V.size, 320);
      if (V.wet && rnd() < 0.05 + V.wet * 0.06) { wet = 0.5 + rnd() * 0.5; wetF = 240 + rnd() * 260; } B.set(wetF, 70); wetF *= 1.012;
    }
    ph += base * at(m.pitch, t) * (1 + W[0].v * 0.16) * stretch / RATE;
    if (ph >= 1) { ph -= 1; amp = 1 - V.rough * rnd() ** 1.4; if (rnd() < V.rough * 0.28) amp *= 0.25; stretch = 1 + (rnd() - 0.5) * V.rough * 0.34; } // хрип: поштовхи різної сили
    const g = ph < 0.44 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.44) : ph < 0.58 ? Math.cos(Math.PI / 2 * (ph - 0.44) / 0.14) : 0, noise = rnd() * 2 - 1; breath += (noise - breath) * 0.55; const src = (g - last) * 11 * amp; last = g;
    const words = m.words ? 0.12 + 0.88 * Math.min(1, Math.max(0, Math.sin(t * len * 15 + W[2].v * 5) * 1.6 + 0.6)) * (Math.sin(t * len * 3.1 + 1) > -0.72 ? 1 : 0) : 1;
    let x = src * (m.sigh ? 1 - m.sigh * 0.55 * t : 1) + breath * V.breath * (0.1 + 0.5 * g + (m.sigh ?? 0) * 0.18), y = 0; for (let j = 0; j < 4; j++) y += F[j].run(x) * gain[j]; if (V.wet) { wet *= 0.9987; y += B.run(noise * wet) * V.wet * 2.2; }
    y = Math.tanh(y * m.push * 5) * at(m.loud, t) * words; dc += (y - dc) * 0.004; out[i] = y - dc + (y - prev) * 0.15; prev = y;
  }
  let e = 0, top = 0; for (const v of out) { e += v * v; top = Math.max(top, Math.abs(v)); } const k = Math.min(0.2 / Math.sqrt(e / n || 1), 0.95 / (top || 1)) * V.gain; for (let i = 0; i < n; i++) out[i] *= k; return out;
}
