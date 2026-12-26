/*
 * Музика для автомагнітоли: пісні складає й грає код, без файлів і без браузера.
 * Пісня це номер станції й номер у її списку; той самий номер завжди дає ту саму мелодію. render() рахує звук порціями, щоб гра не завмирала.
 */
export const TUNE_RATE = 22050;
const TAU = Math.PI * 2, rngOf = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], HUT = [0, 2, 3, 6, 7, 9, 10]; // HUT: гуцульський лад, із підвищеним четвертим
/** Списки станцій. key: тон (MIDI), prog: ступені акордів по тактах. */
export const SONGS = {
  folk: [
    { name: 'Ой, за Прип\'яттю туман', by: 'Гурт «Криничка»', bpm: 126, key: 57, scale: HUT, prog: [0, 0, 3, 0, 0, 6, 4, 0], seed: 11 },
    { name: 'Гармонь діда Панаса', by: 'Троїсті музики', bpm: 138, key: 55, scale: MAJ, prog: [0, 4, 0, 0, 3, 0, 4, 0], seed: 24 },
    { name: 'Чорна бузина', by: 'Сестри Гай', bpm: 104, key: 52, scale: MIN, prog: [0, 3, 4, 0, 5, 3, 4, 0], seed: 37 },
  ],
  synth: [
    { name: 'Неон над градирнею', by: 'Електрон-4', bpm: 104, key: 45, scale: MIN, prog: [0, 5, 2, 6], seed: 41 },
    { name: 'Нічна зміна', by: 'Осцилограф', bpm: 96, key: 48, scale: DOR, prog: [0, 3, 6, 3], seed: 52 },
    { name: 'Траса без кінця', by: 'Полярис', bpm: 116, key: 43, scale: MIN, prog: [0, 6, 5, 6], seed: 63 },
  ],
  rock: [
    { name: 'Іржа', by: 'Бетон', bpm: 132, key: 40, scale: MIN, prog: [0, 0, 5, 6], seed: 71 },
    { name: 'Останній блокпост', by: 'Четвертий поверх', bpm: 152, key: 42, scale: MIN, prog: [0, 3, 5, 4], seed: 82 },
    { name: 'Сірий дощ', by: 'Гільза', bpm: 88, key: 38, scale: MIN, prog: [0, 5, 3, 6], seed: 93 },
  ],
  dance: [
    { name: 'Мала з Полісся', by: 'Діджей Дозиметр', bpm: 134, key: 45, scale: MIN, prog: [0, 5, 6, 4], seed: 101 },
    { name: 'Качай, Бусику', by: 'МС Каністра', bpm: 142, key: 47, scale: HUT, prog: [0, 0, 6, 4], seed: 112 },
    { name: 'Дискотека в сільраді', by: 'Гліцерин', bpm: 128, key: 50, scale: MAJ, prog: [5, 3, 0, 4], seed: 123 },
  ],
  quiet: [
    { name: 'Чай на підвіконні', by: 'Тихо', bpm: 76, key: 50, scale: DOR, prog: [0, 3, 1, 4], seed: 131 },
    { name: 'Порожня квартира', by: 'Кімната 47', bpm: 70, key: 48, scale: MAJ, prog: [5, 1, 4, 0], seed: 142 },
    { name: 'Сніг у вересні', by: 'Тихо', bpm: 80, key: 45, scale: MIN, prog: [0, 5, 2, 4], seed: 153 },
  ],
};
const BARS = 32, hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const songLength = (q) => BARS * 4 * 60 / q.bpm;
/** Що зараз в ефірі: у всіх гравців та сама пісня з того самого місця. now: секунди. */
export function onAir(id, now) {
  const l = SONGS[id]; if (!l) return null; let t = now % l.reduce((a, q) => a + songLength(q), 0); for (let i = 0; i < l.length; i++) { const d = songLength(l[i]); if (t < d) return { i, song: l[i], at: t, left: d - t }; t -= d; } return { i: 0, song: l[0], at: 0, left: 1 };
}

/** Мелодія на чотири такти: ритм із заготовок, на сильних долях звуки акорду, між ними кроки. Ступені ладу. */
function phrase(rnd, prog, dense) {
  const R = dense ? [[0, 1, 2, 3, 4, 6], [0, 2, 3, 4, 5, 6, 7], [0, 1, 2, 4, 6], [0, 2, 4, 5, 6]] : [[0, 3, 4, 6], [0, 2, 4], [0, 3, 6], [0, 4, 6]], a = R[Math.floor(rnd() * R.length)], b = R[Math.floor(rnd() * R.length)], out = []; let last = 4 + Math.floor(rnd() * 3);
  for (let bar = 0; bar < 4; bar++) { const pat = bar % 2 ? b : a, root = prog[bar % prog.length]; pat.forEach((s, i) => { if (s % 4 === 0) { const c = [0, 2, 4, 7, 9].map((q) => q + root - (root > 4 ? 7 : 0)).sort((x, y) => Math.abs(x - last) - Math.abs(y - last)); last = c[Math.floor(rnd() ** 2 * 2.6)]; } else last += rnd() < 0.5 ? 1 : -1; last = Math.max(0, Math.min(11, last)); if (bar === 3 && i === pat.length - 1) last = root - (root > 4 ? 7 : 0) + 7; out.push([bar * 8 + s, (pat[i + 1] ?? 8) - s, last]); }); }
  return out;
}

/** Ноти й удари пісні: [початок, тривалість, інструмент, частота, гучність]. */
export function score(id, q) {
  const rnd = rngOf(q.seed), e8 = 30 / q.bpm, N = [], S = q.scale, deg = (d, o = 0) => hz(q.key + o * 12 + S[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)), n = (t, d, ins, f, v) => N.push([t * e8, d * e8, ins, f, v]), chord = (r, o) => [0, 2, 4].map((k) => deg(r + k, o));
  const A = phrase(rnd, q.prog, id === 'folk' || id === 'dance'), B = phrase(rnd, q.prog.slice(4).concat(q.prog).slice(0, 4), id !== 'quiet' && id !== 'rock'), arp = [0, 2, 4, 7, 4, 2, 4, 9].map((x) => (rnd() < 0.25 ? x + 2 : x));
  for (let bar = 0; bar < BARS; bar++) {
    const t = bar * 8, r0 = q.prog[bar % q.prog.length], r = r0 > 4 ? r0 - 7 : r0, part = Math.floor(bar / 4), full = part % 4 >= 2, intro = part === 0, fill = bar % 8 === 7;
    const mel = (ins, o, v) => { if (intro && id !== 'folk') return; for (const [s, d, k] of (part % 4 >= 2 ? B : A)) if (Math.floor(s / 8) === bar % 4) n(t + s % 8, d * 0.92, ins, deg(k, o), v); };
    if (id === 'folk') {
      mel('reed', 1, 0.2); if (full) mel('fiddle', 2, 0.07);
      for (const s of [0, 4]) { n(t + s, 1.6, 'tuba', deg(s ? r + 4 : r, -1), 0.34); n(t + s, 1, 'drum', 0, 0.42); } for (const s of [2, 6]) { for (const f of chord(r, 1)) n(t + s, 0.9, 'reed', f, 0.06); n(t + s, 0.5, 'tamb', 0, 0.2); } if (full) for (const s of [1, 3, 5, 7]) n(t + s, 0.3, 'tamb', 0, 0.09); if (fill) for (const s of [4, 5, 6, 7]) n(t + s, 0.6, 'drum', 0, 0.3);
    } else if (id === 'synth') {
      for (let s = 0; s < 8; s++) n(t + s, 0.85, 'sbass', deg(r, s % 4 === 3 ? 0 : -1), 0.24); for (const f of chord(r, 1)) n(t, 8, 'pad', f, 0.05); for (let s = 0; s < 16; s++) if (!intro || s % 2) n(t + s / 2, 0.45, 'pluck', deg(r + arp[s % 8], 2), full ? 0.07 : 0.05); mel('lead', 2, 0.12);
      if (!intro) { for (const s of [0, 4]) n(t + s, 1, 'kick', 0, 0.6); for (const s of [2, 6]) n(t + s, 1, 'gsnare', 0, 0.36); for (let s = 0; s < 8; s++) n(t + s, 0.3, 'hat', 0, s % 2 ? 0.1 : 0.05); if (fill) for (const [i, s] of [5, 6, 6.5, 7, 7.5].entries()) n(t + s, 0.8, 'tom', 190 - i * 24, 0.35); }
    } else if (id === 'rock') {
      const riff = full ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1.5, 2, 4, 5.5, 6]; for (const s of riff) n(t + s, full ? 0.98 : 0.8, full && s % 4 === 0 ? 'gtr' : 'mute', deg(r, 0), 0.2); if (full) n(t, 7.8, 'gtr', deg(r, 1), 0.09); for (let s = 0; s < 8; s++) n(t + s, 0.9, 'bass', deg(r, -1), 0.26); if (part % 2) mel('lead2', 2, 0.1); else if (full) mel('lead2', 1, 0.08);
      for (const s of full ? [0, 3, 4, 5] : [0, 4, 5]) n(t + s, 1, 'kick', 0, 0.6); for (const s of [2, 6]) n(t + s, 1, 'snare', 0, 0.5); for (let s = 0; s < 8; s += full ? 1 : 1) n(t + s, 0.4, 'hat', 0, 0.11); if (bar % 4 === 0) n(t, 5, 'crash', 0, 0.3); if (fill) for (const s of [4, 4.5, 5, 6, 6.5, 7, 7.5]) n(t + s, 0.7, s < 6 ? 'snare' : 'tom', 150, 0.36);
    } else if (id === 'dance') {
      for (const s of [0, 2, 4, 6]) { if (!(fill && s === 6)) n(t + s, 1, 'kick', 0, 0.75); n(t + s + 1, 0.8, 'sbass', deg(r, -1), 0.36); n(t + s + 1, 0.35, 'hat', 0, 0.18); } for (const s of [2, 6]) if (!intro) n(t + s, 0.8, 'clap', 0, 0.4); for (const s of full ? [0, 1.5, 3, 4, 5.5, 7] : [1, 3, 5, 7]) for (const f of chord(r, 1)) n(t + s, 0.6, 'stab', f, 0.07); mel('lead', full ? 2 : 1, 0.15); if (fill) for (let s = 0; s < 8; s++) n(t + 4 + s / 2, 0.3, 'snare', 0, 0.12 + s * 0.035);
    } else {
      for (const k of [0, 2, 4, 6]) { n(t + k * 0.06, 3.7, 'keys', deg(r + k, 1), 0.085); n(t + 4 + k * 0.04, 3.4, 'keys', deg(r + k, 1), 0.06); } n(t, 3, 'bass', deg(r, -1), 0.28); n(t + 5, 2, 'bass', deg(r + 4, -1), 0.2); mel('bell', 2, 0.1);
      if (!intro) { for (const s of [0, 4.7]) n(t + s, 1, 'kick', 0, 0.42); for (const s of [2, 6]) n(t + s + 0.06, 1, 'brush', 0, 0.22); for (const s of [0, 1.2, 2, 3.2, 4, 5.2, 6, 7.2]) n(t + s, 0.25, 'hat', 0, 0.05); }
    }
  }
  return N;
}

const saw = (p) => 2 * (p - Math.floor(p + 0.5)), sq = (p) => (p - Math.floor(p) < 0.5 ? 1 : -1), tri = (p) => 1 - 4 * Math.abs(p - Math.floor(p) - 0.5), sin = (p) => Math.sin(TAU * p);
/** Голоси. (t: секунд від початку, d: тривалість, f: частота, w: пам'ять ноти, rnd) => зразок. */
const V = {
  reed: (t, d, f, w) => { const e = Math.min(1, t * 28) * Math.min(1, Math.max(0, d - t) * 26), y = saw(f * t) + saw(f * 1.006 * t + 0.3) + sq(f * 0.997 * t) * 0.5; w.a = (w.a ?? 0) + (y - (w.a ?? 0)) * 0.34; return w.a * e * (0.92 + 0.08 * sin(5.6 * t)) * 0.6; },
  fiddle: (t, d, f, w) => { const e = Math.min(1, t * 14) * Math.min(1, Math.max(0, d - t) * 18); w.p = (w.p ?? 0) + f * (1 + 0.006 * Math.min(1, t * 4) * sin(6.1 * t)) / TUNE_RATE; w.a = (w.a ?? 0) + (saw(w.p) - (w.a ?? 0)) * 0.5; return w.a * e; },
  tuba: (t, d, f) => { const e = Math.min(1, t * 60) * Math.exp(-t * 3.2); return (sin(f * t) + 0.45 * sin(f * 2 * t) + 0.2 * sin(f * 3 * t)) * e; },
  sbass: (t, d, f, w) => { const e = Math.min(1, t * 200) * Math.min(1, Math.max(0, d - t) * 60), k = 0.05 + 0.25 * Math.exp(-t * 14); w.a = (w.a ?? 0) + (saw(f * t) + sq(f * 0.5 * t) * 0.6 - (w.a ?? 0)) * k; w.b = (w.b ?? 0) + (w.a - (w.b ?? 0)) * (k + 0.1); return w.b * e * 1.3; },
  bass: (t, d, f) => Math.min(1, t * 120) * Math.min(1, Math.max(0, d - t) * 40) * (tri(f * t) + 0.35 * sin(f * 2 * t) * Math.exp(-t * 7)) * Math.exp(-t * 0.9),
  pad: (t, d, f, w) => { const e = Math.min(1, t * 2.6) * Math.min(1, Math.max(0, d + 0.25 - t) * 4), y = saw(f * t) + saw(f * 1.005 * t + 0.2) + saw(f * 0.994 * t + 0.6); w.a = (w.a ?? 0) + (y - (w.a ?? 0)) * (0.12 + 0.05 * sin(0.4 * t)); return w.a * e; },
  pluck: (t, d, f, w) => { w.a = (w.a ?? 0) + (sq(f * t) - (w.a ?? 0)) * (0.1 + 0.5 * Math.exp(-t * 18)); return w.a * Math.exp(-t * 7); },
  stab: (t, d, f, w) => { w.a = (w.a ?? 0) + (saw(f * t) + saw(f * 1.008 * t) - (w.a ?? 0)) * (0.12 + 0.5 * Math.exp(-t * 16)); return w.a * Math.min(1, t * 300) * Math.exp(-t * 6); },
  lead: (t, d, f, w) => { const e = Math.min(1, t * 70) * Math.min(1, Math.max(0, d - t) * 30); w.p = (w.p ?? 0) + f * (1 + 0.007 * Math.min(1, Math.max(0, t - 0.15) * 5) * sin(5.4 * t)) / TUNE_RATE; w.a = (w.a ?? 0) + (sq(w.p) * 0.6 + saw(w.p * 1.004) * 0.6 - (w.a ?? 0)) * 0.38; return w.a * e; },
  lead2: (t, d, f, w) => { const e = Math.min(1, t * 60) * Math.min(1, Math.max(0, d - t) * 30); w.p = (w.p ?? 0) + f * (1 + 0.01 * Math.min(1, t * 3) * sin(5.8 * t)) / TUNE_RATE; w.a = (w.a ?? 0) + (Math.tanh(3.5 * (saw(w.p) + 0.3 * sin(w.p * 2))) - (w.a ?? 0)) * 0.42; return w.a * e; },
  gtr: (t, d, f, w) => { const e = Math.min(1, t * 200) * Math.min(1, Math.max(0, d - t) * 30) * Math.exp(-t * 0.5), y = Math.tanh(4.2 * (saw(f * t) + saw(f * 1.498 * t + 0.2) + 0.7 * saw(f * 2.003 * t))); w.a = (w.a ?? 0) + (y - (w.a ?? 0)) * 0.4; w.b = (w.b ?? 0) + (w.a - (w.b ?? 0)) * 0.55; return w.b * e; },
  mute: (t, d, f, w) => { const e = Math.min(1, t * 250) * Math.exp(-t * 11), y = Math.tanh(4 * (saw(f * t) + saw(f * 1.498 * t))); w.a = (w.a ?? 0) + (y - (w.a ?? 0)) * (0.14 + 0.3 * Math.exp(-t * 26)); return w.a * e * 1.5; },
  keys: (t, d, f) => Math.min(1, t * 90) * Math.exp(-t * 1.5) * Math.min(1, Math.max(0, d - t) * 8) * Math.sin(TAU * f * t + 1.1 * Math.exp(-t * 5) * sin(f * 2 * t)) * (0.85 + 0.15 * sin(3.7 * t)),
  bell: (t, d, f) => Math.min(1, t * 200) * Math.exp(-t * 3) * (Math.sin(TAU * f * t + 0.9 * Math.exp(-t * 9) * sin(f * 3.01 * t))),
  kick: (t) => Math.exp(-t * 11) * Math.sin(TAU * (47 * t + 9 * (1 - Math.exp(-t * 30)) / 3)) * 1.2,
  drum: (t) => Math.exp(-t * 9) * Math.sin(TAU * (62 * t + 2.2 * (1 - Math.exp(-t * 26)))),
  tom: (t, d, f) => Math.exp(-t * 8) * Math.sin(TAU * (f * t + 1.6 * (1 - Math.exp(-t * 22)))),
  snare: (t, d, f, w, r) => Math.exp(-t * 17) * ((r() * 2 - 1) * 0.8 + 0.5 * sin(185 * t)),
  gsnare: (t, d, f, w, r) => (t < 0.17 ? Math.exp(-t * 5) : Math.exp(-0.85 - (t - 0.17) * 45)) * ((r() * 2 - 1) * 0.75 + 0.5 * sin(178 * t) * Math.exp(-t * 20)),
  clap: (t, d, f, w, r) => { const k = t < 0.03 ? Math.abs(sin(t * 34)) : Math.exp(-(t - 0.03) * 20), x = r() * 2 - 1; w.a = (w.a ?? 0) + (x - (w.a ?? 0)) * 0.55; return (x - w.a * 0.7) * k; },
  brush: (t, d, f, w, r) => { w.a = (w.a ?? 0) + (r() * 2 - 1 - (w.a ?? 0)) * 0.4; return w.a * Math.exp(-t * 15) * 1.4; },
  hat: (t, d, f, w, r) => { const x = r() * 2 - 1, y = x - (w.a ?? 0); w.a = x; return y * Math.exp(-t * 55); },
  tamb: (t, d, f, w, r) => { const x = r() * 2 - 1, y = x - (w.a ?? 0); w.a = x; return y * Math.exp(-t * 30) * (0.7 + 0.3 * sin(38 * t)); },
  crash: (t, d, f, w, r) => { const x = r() * 2 - 1, y = x - (w.a ?? 0); w.a = x; return y * Math.exp(-t * 3) * 0.6; },
};
const RING = { kick: 0.4, drum: 0.45, tom: 0.45, snare: 0.28, gsnare: 0.28, clap: 0.28, brush: 0.3, hat: 0.09, tamb: 0.17, crash: 1.4, pluck: 0.5, stab: 0.5, mute: 0.35, bell: 1.2, tuba: 0.7 };

/** Рахує пісню порціями: генератор віддає частку готового, а наприкінці Float32Array. */
export function* render(id, i) {
  const q = SONGS[id][i], R = TUNE_RATE, len = Math.floor(songLength(q) * R), out = new Float32Array(len), rnd = rngOf(q.seed + 7), N = score(id, q); let done = 0, work = 0;
  for (const [t0, d, ins, f, v] of N) {
    const fn = V[ins], a = Math.floor(t0 * R), L = Math.floor((RING[ins] ?? d + (ins === 'pad' ? 0.25 : 0.04)) * R), w = {}; for (let k = 0; k < L; k++) out[(a + k) % len] += fn(k / R, d, f, w, rnd) * v; // хвіст останньої ноти лягає на початок: пісня замикається
    done++; if ((work += L) > 12000) { work = 0; yield done / N.length * 0.9; }
  }
  // Відлуння, стискання й тепло дешевого динаміка
  const beat = Math.floor(60 / q.bpm * R * 0.75), wet = { folk: 0.1, synth: 0.3, rock: 0.14, dance: 0.2, quiet: 0.26 }[id]; let peak = 0;
  for (let k = 0; k < len; k++) { if (k >= beat) out[k] += out[k - beat] * wet; const x = Math.tanh(out[k] * 1.25); out[k] = x; if (x > peak) peak = x; else if (-x > peak) peak = -x; if (k % 60000 === 0) yield 0.9 + k / len * 0.1; }
  const g = 0.85 / (peak || 1); for (let k = 0; k < len; k++) out[k] *= g; return out;
}
