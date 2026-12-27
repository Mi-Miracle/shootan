/*
 * Голоси, які рахуються посемплово, без браузера: зв'язки, хрип, шум видиху й рот (форманти), що плавно міняє голосну.
 * Рівне тремтіння звучить як машина, тому тут усе нерівне: кожен поштовх зв'язок має свою силу й довжину.
 * voice(вид, настрій, зерно), вид із хвостом _w: жіночий голос → Float32Array на частоті RATE. Грає їх audio.js.
 */
export const RATE = 32000;
// Голосні: частоти перших трьох резонансів
const O = [480, 820, 2350], A = [720, 1180, 2500], U = [330, 690, 2250], E = [540, 1620, 2450], X = [500, 1320, 2400], M = [270, 900, 2150];
/* f: висота, size: розмір рота (менше число, більша голова), rough: нерівність, breath: видих, wet: булькання, gain */
export const VOICES = {
  human: { f: 124, size: 1, rough: 0.28, breath: 0.35, wet: 0, gain: 0.85 },
  walker: { f: 84, size: 0.96, rough: 0.55, breath: 0.35, wet: 0.12, gain: 1 },
  runner: { f: 118, size: 1.04, rough: 0.7, breath: 0.5, wet: 0.05, gain: 1 },
  crawler: { f: 72, size: 0.98, rough: 0.75, breath: 0.75, wet: 0.3, gain: 0.85 },
  screamer: { f: 172, size: 1.14, rough: 0.5, breath: 0.6, wet: 0, gain: 0.9 },
  brute: { f: 52, size: 0.8, rough: 0.6, breath: 0.4, wet: 0.15, gain: 1.15 },
  toxic: { f: 76, size: 0.92, rough: 0.6, breath: 0.55, wet: 0.8, gain: 1 },
  shade: { f: 62, size: 0.84, rough: 0.35, breath: 1, wet: 0.35, gain: 0.8 }, leaper: { f: 150, size: 1.2, rough: 0.8, breath: 0.45, wet: 0.25, gain: 1 }, whisper: { f: 210, size: 1.1, rough: 0.15, breath: 1.1, wet: 0, gain: 0.7 }, bloat: { f: 58, size: 0.82, rough: 0.5, breath: 0.4, wet: 1, gain: 1.05 }, hurler: { f: 96, size: 0.88, rough: 0.9, breath: 0.3, wet: 0.1, gain: 1.05 },
  // Тварини: свої крики в CALLS. trem: дрижання голосу [разів за секунду, глибина]
  wolf: { f: 330, size: 1.0, rough: 0.1, breath: 0.12, wet: 0, gain: 0.9 },
  dog: { f: 300, size: 1.05, rough: 0.35, breath: 0.35, wet: 0, gain: 1 },
  fox: { f: 560, size: 1.3, rough: 0.5, breath: 0.55, wet: 0, gain: 0.85 },
  bear: { f: 58, size: 0.7, rough: 0.7, breath: 0.65, wet: 0.2, gain: 1.15 },
  boar: { f: 78, size: 0.85, rough: 0.85, breath: 0.7, wet: 0.25, gain: 1 },
  deer: { f: 118, size: 0.88, rough: 0.35, breath: 0.35, wet: 0, gain: 1 },
  moose: { f: 128, size: 0.74, rough: 0.2, breath: 0.2, wet: 0, gain: 1.05 },
  horse: { f: 420, size: 0.8, rough: 0.2, breath: 0.35, wet: 0, gain: 1 },
  cow: { f: 118, size: 0.72, rough: 0.12, breath: 0.12, wet: 0, gain: 1.05 },
  goat: { f: 300, size: 1.2, rough: 0.35, breath: 0.15, wet: 0, gain: 0.85 },
  chicken: { f: 520, size: 1.7, rough: 0.25, breath: 0.2, wet: 0, gain: 0.7 },
  hare: { f: 980, size: 1.6, rough: 0.35, breath: 0.4, wet: 0, gain: 0.6 },
  twinwolf: { f: 232, size: 0.9, rough: 0.45, breath: 0.3, wet: 0.15, gain: 1 },
  blindboar: { f: 60, size: 0.74, rough: 0.95, breath: 0.85, wet: 0.45, gain: 1.05 },
  glowdeer: { f: 178, size: 1.0, rough: 0.12, breath: 0.7, wet: 0, gain: 0.9 },
  rat: { f: 1650, size: 1.9, rough: 0.35, breath: 0.4, wet: 0.05, gain: 0.5 },
  ratwolf: { f: 760, size: 1.5, rough: 0.6, breath: 0.45, wet: 0.1, gain: 0.75 },
  humpbear: { f: 44, size: 0.6, rough: 0.85, breath: 0.7, wet: 0.4, gain: 1.2 },
  shellback: { f: 92, size: 0.7, rough: 0.9, breath: 0.9, wet: 0.6, gain: 1.15 },
  quilldog: { f: 246, size: 1.15, rough: 0.7, breath: 0.8, wet: 0.1, gain: 0.95 },
  man: { f: 112, size: 1, rough: 0.08, breath: 0.1, wet: 0, gain: 1 },
};
/* len: секунди, pitch і loud: криві [частка часу, значення], mouth: голосні по черзі, push: перевантаження */
const MOODS = {
  idle: [
    { len: [1.7, 2.6], pitch: [[0, 1.02], [0.3, 1.1], [1, 0.78]], loud: [[0, 0], [0.16, 0.7], [0.4, 1], [0.75, 0.5], [1, 0]], mouth: [M, O, U], push: 1.2 },
    { len: [1.4, 2.1], pitch: [[0, 0.86], [0.5, 1.0], [1, 0.72]], loud: [[0, 0], [0.1, 0.5], [0.3, 0.8], [0.55, 0.35], [0.7, 0.75], [1, 0]], mouth: [U, X, M], push: 1.1 },
    { len: [1.1, 1.7], pitch: [[0, 0.95], [1, 0.7]], loud: [[0, 0], [0.25, 0.8], [1, 0]], mouth: [X, O], push: 1, sigh: 1 },
    { len: [2.2, 3.4], pitch: [[0, 0.8], [0.2, 0.92], [0.5, 0.84], [0.8, 0.9], [1, 0.66]], loud: [[0, 0], [0.2, 0.55], [0.35, 0.3], [0.55, 0.9], [0.7, 0.4], [1, 0]], mouth: [M, U, O, M], push: 1.1 }, // довге мукання із закритим ротом
    { len: [0.9, 1.5], pitch: [[0, 0.7], [1, 0.62]], loud: [[0, 0], [0.12, 0.8], [0.3, 0.2], [0.42, 0.9], [0.6, 0.15], [0.75, 0.7], [1, 0]], mouth: [O, X, O], push: 1.3, rough: 0.9 }, // клекіт у горлі
    { len: [1.3, 2.0], pitch: [[0, 1.0], [0.6, 1.25], [1, 1.1]], loud: [[0, 0], [0.5, 0.75], [0.8, 1], [1, 0]], mouth: [X, E], push: 1, breath: 0.95, sigh: 1.3 }, // свистячий вдих
  ],
  angry: [
    { len: [0.7, 1.0], pitch: [[0, 1.1], [0.22, 1.7], [1, 1.05]], loud: [[0, 0], [0.09, 1], [0.6, 0.85], [1, 0]], mouth: [O, A, X], push: 2.6 },
    { len: [0.8, 1.2], pitch: [[0, 1.2], [0.4, 1.45], [0.55, 1.2], [0.7, 1.6], [1, 0.9]], loud: [[0, 0], [0.08, 0.9], [0.45, 0.6], [0.6, 1], [1, 0]], mouth: [X, E, A], push: 2.8 },
    { len: [0.55, 0.8], pitch: [[0, 1.4], [1, 0.95]], loud: [[0, 0], [0.06, 1], [0.5, 0.7], [1, 0]], mouth: [A, O], push: 2.4 },
    { len: [1.1, 1.6], pitch: [[0, 0.8], [0.35, 1.0], [0.7, 1.9], [1, 1.3]], loud: [[0, 0], [0.2, 0.55], [0.6, 0.8], [0.75, 1], [1, 0]], mouth: [O, X, A, E], push: 2.6 }, // гарчання, що зривається на крик
    { len: [0.7, 1.1], pitch: [[0, 0.75], [0.5, 0.95], [1, 0.7]], loud: [[0, 0], [0.1, 1], [0.35, 0.45], [0.5, 1], [0.75, 0.4], [1, 0]], mouth: [X, O, X], push: 2.2, rough: 0.95 },
  ],
  death: [{ len: [1.3, 1.9], pitch: [[0, 1.35], [0.2, 1.1], [1, 0.45]], loud: [[0, 0], [0.05, 1], [0.35, 0.55], [1, 0]], mouth: [A, O, U], push: 1.5, sigh: 0.8 }],
  scream: [{ len: [2.0, 2.4], pitch: [[0, 1.8], [0.18, 3.3], [0.55, 3.7], [0.8, 3.1], [1, 1.7]], loud: [[0, 0], [0.08, 0.8], [0.5, 1], [0.8, 0.8], [1, 0]], mouth: [E, A, A, X], push: 3.4 }],
  talk: [{ len: [2.2, 3.4], pitch: [[0, 1.15], [0.4, 1.0], [0.7, 1.08], [1, 0.8]], loud: [[0, 0], [0.03, 1], [0.94, 0.85], [1, 0]], mouth: [A, E, O, X, A, U, E, O, A, E, X, O], push: 1, words: true }],
};
/* Голоси тварин: idle кличе або бурчить, angry погрожує, scared тікає, death останній крик. len коротший за 0.4: коротке гавкання чи квоктання, audio.js повторює його. */
const DYING = (p) => [{ len: [0.6, 1.0], pitch: [[0, p], [0.25, p * 1.15], [1, p * 0.5]], loud: [[0, 0], [0.08, 1], [0.5, 0.5], [1, 0]], mouth: [A, O, U], push: 1.6, sigh: 0.6 }];
const HIT = [[0, 0], [0.12, 1], [0.45, 0.75], [1, 0]], SWELL = [[0, 0], [0.18, 0.7], [0.55, 1], [0.8, 0.7], [1, 0]];
const CALLS = {
  wolf: {
    idle: [{ len: [3.4, 4.8], pitch: [[0, 0.72], [0.16, 1.28], [0.3, 1.4], [0.72, 1.33], [1, 0.8]], loud: [[0, 0], [0.12, 0.5], [0.35, 1], [0.75, 0.75], [1, 0]], mouth: [M, U, O, U, U], push: 0.7, trem: [4.6, 0.02] }, { len: [2.6, 3.6], pitch: [[0, 0.8], [0.12, 1.1], [0.2, 1.5], [0.5, 1.45], [1, 0.75]], loud: [[0, 0], [0.18, 0.9], [0.5, 1], [1, 0]], mouth: [U, O, O, U], push: 0.7, trem: [5.4, 0.03] }],
    angry: [{ len: [1.0, 1.7], pitch: [[0, 0.2], [0.5, 0.25], [1, 0.19]], loud: SWELL, mouth: [X, E, X], push: 2.4, rough: 0.8, breath: 0.7 }, { len: [0.5, 0.8], pitch: [[0, 0.24], [0.4, 0.42], [1, 0.22]], loud: HIT, mouth: [X, A, X], push: 3, rough: 0.7, breath: 0.7 }],
    scared: [{ len: [0.22, 0.4], pitch: [[0, 1.7], [0.3, 2.3], [1, 1.2]], loud: HIT, mouth: [E, A], push: 1.2 }], death: DYING(1.6),
  },
  dog: {
    idle: [{ len: [0.16, 0.24], pitch: [[0, 0.9], [0.25, 1.5], [1, 0.75]], loud: HIT, mouth: [O, A, U], push: 3 }, { len: [0.2, 0.32], pitch: [[0, 0.7], [0.3, 1.15], [1, 0.6]], loud: HIT, mouth: [U, A, O], push: 3, rough: 0.55 }],
    angry: [{ len: [0.9, 1.5], pitch: [[0, 0.25], [0.6, 0.31], [1, 0.24]], loud: SWELL, mouth: [X, E, X], push: 2.4, rough: 0.8, breath: 0.7 }, { len: [0.18, 0.28], pitch: [[0, 0.8], [0.25, 1.7], [1, 0.9]], loud: HIT, mouth: [X, A, X], push: 3.4, rough: 0.6 }],
    scared: [{ len: [0.25, 0.45], pitch: [[0, 2.2], [0.3, 3.1], [1, 1.9]], loud: HIT, mouth: [M, E], push: 1, rough: 0.1, breath: 0.15 }], death: DYING(2),
  },
  fox: {
    idle: [{ len: [0.5, 0.85], pitch: [[0, 0.9], [0.3, 1.35], [0.7, 1.2], [1, 0.8]], loud: SWELL, mouth: [E, A, X], push: 2.4 }, { len: [0.14, 0.2], pitch: [[0, 1], [0.3, 1.2], [1, 0.8]], loud: HIT, mouth: [X, A], push: 2.2 }],
    scared: [{ len: [0.25, 0.4], pitch: [[0, 1.4], [0.4, 1.9], [1, 1.2]], loud: HIT, mouth: [E, X], push: 1.6 }], death: DYING(1.2),
  },
  bear: {
    idle: [{ len: [0.8, 1.4], pitch: [[0, 0.9], [0.5, 1.05], [1, 0.8]], loud: SWELL, mouth: [U, O, U], push: 1.4, breath: 0.9 }, { len: [0.4, 0.6], pitch: [[0, 0.8], [1, 0.7]], loud: HIT, mouth: [O, U], push: 1.2, breath: 1.3, sigh: 0.9 }],
    angry: [{ len: [1.6, 2.5], pitch: [[0, 0.9], [0.2, 1.8], [0.6, 1.6], [1, 0.8]], loud: [[0, 0], [0.12, 0.9], [0.5, 1], [0.8, 0.6], [1, 0]], mouth: [O, A, A, O, U], push: 3.4 }],
    scared: [{ len: [0.35, 0.6], pitch: [[0, 1.5], [1, 0.9]], loud: HIT, mouth: [O, U], push: 1.6, breath: 1.3 }], death: DYING(1.5),
  },
  boar: {
    idle: [{ len: [0.14, 0.24], pitch: [[0, 1.1], [1, 0.8]], loud: HIT, mouth: [U, X], push: 2 }, { len: [0.25, 0.4], pitch: [[0, 0.8], [0.5, 1.2], [1, 0.7]], loud: HIT, mouth: [M, O, M], push: 2 }],
    angry: [{ len: [0.6, 1.0], pitch: [[0, 1.2], [0.4, 2.4], [1, 1.1]], loud: SWELL, mouth: [O, X, O], push: 3 }],
    scared: [{ len: [0.7, 1.2], pitch: [[0, 7], [0.25, 11], [0.6, 9.5], [1, 6]], loud: HIT, mouth: [E, X, E], push: 2, rough: 0.35, breath: 0.4 }], death: DYING(8),
  },
  deer: {
    idle: [{ len: [1.6, 2.6], pitch: [[0, 0.85], [0.25, 1.5], [0.7, 1.35], [1, 0.75]], loud: SWELL, mouth: [U, O, A, O], push: 2, rough: 0.6 }, { len: [0.8, 1.3], pitch: [[0, 1.0], [0.4, 1.25], [1, 0.8]], loud: SWELL, mouth: [O, U], push: 1.5, rough: 0.5 }],
    scared: [{ len: [0.25, 0.38], pitch: [[0, 2.6], [0.25, 3.2], [1, 1.7]], loud: HIT, mouth: [A, O], push: 2.4, breath: 0.6 }], death: DYING(2.4),
  },
  moose: {
    idle: [{ len: [1.5, 2.4], pitch: [[0, 0.9], [0.3, 1.35], [0.8, 1.2], [1, 0.7]], loud: SWELL, mouth: [M, U, O, M], push: 1.1 }, { len: [0.3, 0.5], pitch: [[0, 0.8], [1, 0.65]], loud: HIT, mouth: [U, M], push: 1.4 }],
    angry: [{ len: [0.7, 1.1], pitch: [[0, 0.8], [0.4, 1.3], [1, 0.7]], loud: SWELL, mouth: [O, A, U], push: 2.8, rough: 0.6, breath: 0.8 }],
    scared: [{ len: [0.35, 0.5], pitch: [[0, 1.2], [1, 0.6]], loud: HIT, mouth: [X, U], push: 1.5, breath: 1.6, sigh: 1 }], death: DYING(1.6),
  },
  horse: {
    idle: [{ len: [1.5, 2.2], pitch: [[0, 1.3], [0.12, 2.1], [0.4, 1.8], [0.75, 1.1], [1, 0.55]], loud: [[0, 0], [0.08, 1], [0.5, 0.85], [0.8, 0.5], [1, 0]], mouth: [E, A, X, O, U], push: 1.5, trem: [9, 0.13] }, { len: [0.6, 0.9], pitch: [[0, 0.16], [1, 0.12]], loud: SWELL, mouth: [U, M, U], push: 1.2, breath: 1.4, rough: 0.8, sigh: 1 }],
    scared: [{ len: [0.9, 1.4], pitch: [[0, 1.8], [0.15, 2.7], [0.6, 2.2], [1, 1.1]], loud: HIT, mouth: [E, A, E], push: 2, trem: [11, 0.1] }], death: DYING(1.5),
  },
  cow: {
    idle: [{ len: [1.6, 2.5], pitch: [[0, 0.85], [0.3, 1.2], [0.7, 1.3], [1, 0.8]], loud: [[0, 0], [0.12, 0.45], [0.5, 1], [0.8, 0.85], [1, 0]], mouth: [M, U, O, O, U], push: 1.5 }, { len: [0.7, 1.1], pitch: [[0, 0.8], [0.5, 0.95], [1, 0.75]], loud: SWELL, mouth: [M, U, M], push: 1 }],
    scared: [{ len: [0.9, 1.4], pitch: [[0, 1.2], [0.4, 2.1], [1, 1.3]], loud: SWELL, mouth: [U, A, O], push: 2.4, rough: 0.3 }], death: DYING(1.8),
  },
  goat: {
    idle: [{ len: [0.7, 1.15], pitch: [[0, 0.95], [0.12, 1.15], [0.2, 1], [0.3, 1.16], [0.4, 0.99], [0.5, 1.14], [0.6, 0.97], [0.7, 1.1], [0.8, 0.94], [1, 0.84]], loud: [[0, 0], [0.08, 1], [0.2, 0.55], [0.3, 1], [0.4, 0.55], [0.5, 0.95], [0.6, 0.5], [0.7, 0.85], [0.85, 0.4], [1, 0]], mouth: [M, E, E, A, E], push: 1.7 }],
    scared: [{ len: [0.5, 0.8], pitch: [[0, 1.2], [0.2, 1.6], [0.35, 1.35], [0.5, 1.6], [0.7, 1.3], [1, 1]], loud: SWELL, mouth: [E, A, E], push: 2.4, rough: 0.4 }], death: DYING(1.6),
  },
  chicken: {
    idle: [{ len: [0.13, 0.18], pitch: [[0, 0.8], [0.4, 1.1], [1, 0.7]], loud: HIT, mouth: [O, U], push: 1.2 }, { len: [0.5, 0.7], pitch: [[0, 0.8], [0.3, 0.75], [0.5, 1.5], [1, 1.1]], loud: [[0, 0], [0.1, 0.5], [0.3, 0.2], [0.5, 1], [1, 0]], mouth: [O, U, A, E], push: 1.6 }],
    scared: [{ len: [0.2, 0.35], pitch: [[0, 1.3], [0.3, 2.1], [1, 1.2]], loud: HIT, mouth: [A, E], push: 2.4, rough: 0.5 }], death: DYING(1.6),
  },
  hare: { scared: [{ len: [0.35, 0.6], pitch: [[0, 0.9], [0.3, 1.3], [1, 0.9]], loud: HIT, mouth: [E, A], push: 1.8, trem: [13, 0.06] }], death: DYING(1.1) },
};
/* Мутовані звірі кричать як їхні предки, але своїм голосом. Двоголов виє у два горла: дрижання дає друге. */
const twice = (l, trem) => l.map((q) => ({ ...q, trem: q.trem ?? trem }));
Object.assign(CALLS, { rat: { idle: CALLS.hare.scared.map((q) => ({ ...q, len: [0.2, 0.28] })), angry: CALLS.hare.scared.map((q) => ({ ...q, len: [0.2, 0.34], rough: 0.5 })), scared: CALLS.hare.scared.map((q) => ({ ...q, len: [0.2, 0.3] })), death: DYING(1.6) }, twinwolf: { ...CALLS.wolf, idle: twice(CALLS.wolf.idle.map((q) => ({ ...q, trem: undefined })), [7.5, 0.09]), angry: twice(CALLS.wolf.angry, [13, 0.12]) }, blindboar: CALLS.boar, glowdeer: { ...CALLS.deer, idle: twice(CALLS.deer.idle, [3.2, 0.05]) }, ratwolf: { idle: CALLS.fox.scared, angry: CALLS.dog.angry.slice(1), scared: CALLS.dog.scared, death: DYING(1.4) }, humpbear: CALLS.bear, shellback: { ...CALLS.bear, idle: twice(CALLS.bear.idle ?? CALLS.bear.angry, [17, 0.2]), angry: twice(CALLS.bear.angry, [21, 0.24]) }, quilldog: CALLS.dog });
export const CRIES = Object.keys(CALLS);
/** Форми голосу на цей настрій: чим більше варіантів, тим менше повторів. */
const shapes = (kind, mood) => CALLS[kind]?.[mood] ?? (CALLS[kind] ? CALLS[kind].idle ?? CALLS[kind].scared : MOODS[mood] ?? MOODS.idle);
const at = (keys, t) => { let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; const [a, x] = keys[i - 1], [b, y] = keys[i], k = Math.min(1, Math.max(0, (t - a) / (b - a))); return x + (y - x) * k * k * (3 - 2 * k); };

/** Резонанс рота: смуговий фільтр, частоту якого міняють на ходу. */
function pole() {
  let y1 = 0, y2 = 0, c = 0, r = 0, g = 0;
  return { set(f, bw) { r = Math.exp(-Math.PI * bw / RATE); c = 2 * r * Math.cos(2 * Math.PI * f / RATE); g = (1 - r * r) * 0.5; }, run(x) { const y = x * g + c * y1 - r * r * y2; y2 = y1; y1 = y; return y; } };
}
export function voice(kind, mood = 'idle', seed = 1) {
  let s = (seed * 2654435761 + kind.length * 7919 + mood.length * 104729) >>> 0; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const her = kind.endsWith('_w'); if (her) kind = kind.slice(0, -2); const M0 = VOICES[kind] ?? VOICES.walker, V0 = her ? { ...M0, f: M0.f * 1.7, size: M0.size * 1.15 } : M0, l = shapes(kind, mood), m = l[(seed - 1) % l.length], beast = !!CALLS[kind], V = { ...V0, size: V0.size * (beast ? 1 : 0.9 + rnd() * 0.22), rough: m.rough ?? V0.rough * (0.75 + rnd() * 0.5), breath: m.breath ?? V0.breath * (0.6 + rnd() * 0.9) }, len = m.len[0] + rnd() * (m.len[1] - m.len[0]), n = Math.floor(len * RATE), out = new Float32Array(n), base = V.f * (beast ? 0.93 + rnd() * 0.14 : m.words ? 0.9 + rnd() * 0.2 : 0.74 + rnd() * 0.6), mouth = m.words ? m.mouth.map(() => m.mouth[Math.floor(rnd() * m.mouth.length)]) : m.mouth;
  const F = [pole(), pole(), pole(), pole()], B = pole(), W = [0, 0, 0].map(() => ({ v: rnd() - 0.5, to: rnd() - 0.5 })), gain = [1, 1.25, 0.8, 0.35];
  let ph = 0, amp = 1, stretch = 1, breath = 0, last = 0, wet = 0, wetF = 300, dc = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if (i % 64 === 0) { // повільне блукання голосу й рота
      for (const w of W) { if (rnd() < 0.05) w.to = rnd() - 0.5; w.v += (w.to - w.v) * 0.03; }
      const q = t * (mouth.length - 1), k = Math.min(mouth.length - 2, Math.floor(q)), f = m.words ? Math.min(1, (q - k) * 2.5) : q - k; for (let j = 0; j < 3; j++) { const v = (mouth[k][j] + (mouth[k + 1][j] - mouth[k][j]) * f) * V.size * (1 + W[1].v * 0.14); F[j].set(v, [95, 120, 190][j] * (1 + V.breath * 0.6)); } F[3].set(3450 * V.size, 320);
      if (V.wet && rnd() < 0.05 + V.wet * 0.06) { wet = 0.5 + rnd() * 0.5; wetF = 240 + rnd() * 260; } B.set(wetF, 70); wetF *= 1.012;
    }
    ph += base * at(m.pitch, t) * (1 + W[0].v * (beast ? 0.07 : 0.16) + (m.trem ? Math.sin(t * len * 6.283 * m.trem[0]) * m.trem[1] : 0)) * stretch / RATE;
    if (ph >= 1) { ph -= 1; amp = 1 - V.rough * rnd() ** 1.4; if (rnd() < V.rough * 0.28) amp *= 0.25; stretch = 1 + (rnd() - 0.5) * V.rough * 0.34; } // хрип: поштовхи різної сили
    const g = ph < 0.44 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.44) : ph < 0.58 ? Math.cos(Math.PI / 2 * (ph - 0.44) / 0.14) : 0, noise = rnd() * 2 - 1; breath += (noise - breath) * 0.55; const src = (g - last) * 11 * amp; last = g;
    const words = m.words ? 0.12 + 0.88 * Math.min(1, Math.max(0, Math.sin(t * len * 15 + W[2].v * 5) * 1.6 + 0.6)) * (Math.sin(t * len * 3.1 + 1) > -0.72 ? 1 : 0) : 1;
    let x = src * (m.sigh ? 1 - m.sigh * 0.55 * t : 1) + breath * V.breath * (0.1 + 0.5 * g + (m.sigh ?? 0) * 0.18), y = 0; for (let j = 0; j < 4; j++) y += F[j].run(x) * gain[j]; if (V.wet) { wet *= 0.9987; y += B.run(noise * wet) * V.wet * 2.2; }
    y = Math.tanh(y * m.push * 5) * at(m.loud, t) * words; dc += (y - dc) * 0.004; out[i] = y - dc + (y - prev) * 0.15; prev = y;
  }
  let e = 0, top = 0; for (const v of out) { e += v * v; top = Math.max(top, Math.abs(v)); } const k = Math.min(0.2 / Math.sqrt(e / n || 1), 0.95 / (top || 1)) * V.gain; for (let i = 0; i < n; i++) out[i] *= k; return out;
}
