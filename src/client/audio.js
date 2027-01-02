import { ARMORY_SHOTS } from './armory-moves.js';
import { Motors } from './motors.js';
import { FAR, Samples, farOf, shotOf } from './samples.js';
import { RATE, voice } from './voices.js';

// Постріли, двигуни, двері авто, стартер і шини мають справжні записи (samples.js), решта звуків синтезується на льоту.
/** Види звуків з окремою гучністю. OF: який метод до якого виду належить, решта це fx. Вид береться від найпершого виклику: клацання під час перезарядки це зброя. */
export const BUSES = ['guns', 'beasts', 'steps', 'fx', 'cars', 'radio', 'amb', 'ui'];
const OF = { guns: ['shot', 'reload', 'boom'], beasts: ['speak', 'growl', 'dying', 'scream', 'animal', 'bite', 'whisper'], steps: ['step', 'rung', 'haul'], cars: ['toot', 'clatter', 'carDoor', 'road', 'thud', 'starter', 'idle', 'wail', 'chirp', 'clank', 'twang', 'glide', 'crash', 'bang'], radio: ['peep', 'transmit', 'air', 'song'], amb: ['thunder', 'ambience', 'rifts', 'howl', 'surge', 'crickets', 'plane', 'wind', 'zap', 'flare', 'fold', 'settle', 'bubbles', 'breach', 'cross', 'rend'], ui: ['click', 'paper', 'pickup', 'key', 'code', 'coins', 'flick'] };
export class Sound {
  constructor() { this.voices = {}; this.samples = new Samples(); this.motors = new Motors(this); this.mix = {}; this.cat = null; this.ctx = null; this.volume = 0.7; this.ear = { x: 0, y: 0, z: 0, yaw: 0 }; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext()); this.samples.load(c);
    // Стискач лише ловить пострілові піки. Якщо він тисне все підряд, близьке й далеке звучать однаково гучно
    this.out = c.createGain(); this.out.gain.value = this.volume; const comp = c.createDynamicsCompressor(), pre = c.createGain(); comp.threshold.value = -15; comp.ratio.value = 6; comp.knee.value = 10; pre.gain.value = 1.7; this.out.connect(pre).connect(comp); this.comp = comp; this.pre = pre; this.end = c.createGain(); comp.connect(this.end).connect(c.destination);
    const ir = c.createBuffer(2, c.sampleRate * 1.7, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); let y = 0; for (let i = 0; i < q.length; i++) { const t = i / c.sampleRate; y += (Math.random() * 2 - 1 - y) * (0.35 * Math.exp(-t * 2) + 0.04); q[i] = y * Math.exp(-t * 3.6) * Math.min(1, t * 40); } } // відлуння лісу й будинків
    this.echo = c.createConvolver(); this.echo.buffer = ir; this.echo.connect(this.out); this.buses = {}; for (const k of BUSES) { const B = this.buses[k] = { in: c.createGain(), send: c.createGain() }; B.in.connect(this.out); B.send.connect(this.echo); } this.setMix(this.mix); this.cat = 'amb';
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.gust = this.loop(380, 0.03); this.rain = this.loop(2600, 0); this.fire = this.loop(620, 0); this.skid = this.loop(1500, 0); this.skid.f.type = 'bandpass'; this.skid.f.Q.value = 5; this.chirpIn = 3;
    this.cat = null;
  }
  /** Тривалий тон за назвою: гучність і висота пливуть до нових. vol 0 його глушить. */
  hum(name, freq, vol, type = 'sine') {
    const c = this.ctx; if (!c) return; this.hums ??= {}; let h = this.hums[name]; if (!h) { if (!vol) return; const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = o2.type = type; f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(this.to); o.start(); o2.start(); h = this.hums[name] = { o, o2, g }; }
    const t = c.currentTime; h.o.frequency.setTargetAtTime(freq, t, 0.08); h.o2.frequency.setTargetAtTime(freq * 1.006 + 1.5, t, 0.08); h.g.gain.setTargetAtTime(vol, t, 0.12);
  }
  /** Зсуви довкола, сканер у руках, дозиметр і заграва. near: { frost, static, hush, lift } 0..1; geiger: клацань за секунду, null: вимкнений. */
  rifts(near, geiger, storm, dt, hushed, beep = null) {
    if (!this.ctx) return; const T = performance.now() / 1000; this.hum('frost', 1180 + Math.sin(T * 0.7) * 60, near.frost ** 2 * 0.012); this.hum('static', 100 + Math.sin(T * 11) * 2, near.static ** 2 * 0.035, 'sawtooth'); this.hum('lift', 66 + Math.sin(T * 1.7) * 9, near.lift ** 2 * 0.09, 'triangle'); this.hum('burn', 74 + Math.sin(T * 5.3) * 6, near.burn ** 2 * 0.06, 'sawtooth'); this.hum('press', 31 + Math.sin(T * 0.8) * 2, near.press ** 2 * 0.16, 'square'); this.hum('echo', 620 + Math.sin(T * 0.43) * 190, near.echo ** 2 * 0.014, 'triangle'); if (Math.random() < near.acid * dt * 7) this.tone(0.09, 160 + Math.random() * 180, 420, 0.09 * near.acid, { top: 1200 });
    if (beep) { this.beepIn = (this.beepIn ?? 0) - dt; if (this.beepIn <= 0) { this.beepIn = 1.9 - beep.k * 1.8; this.tone(0.05, beep.f, beep.f, 0.05 + beep.k * 0.05, { type: 'square', top: 5000 }); } }
    this.hum('storm', 46 + Math.sin(T * 0.9) * 5, storm * 0.16, 'sawtooth'); this.hum('storm2', 233 + Math.sin(T * 0.31) * 31, storm ** 2 * 0.03, 'triangle');
    if (Math.random() < near.static * dt * 9) this.hiss(0.03, 5200, 0.1 * near.static, { type: 'highpass' }); if (geiger !== null && Math.random() < geiger * dt) this.hiss(0.007, 3600, 0.16, { type: 'bandpass', q: 1.4 }); if (storm > 0.5 && Math.random() < dt * 0.35) this.hiss(2.6, 240, 0.4 * storm, { end: 70 });
    if (this.hushed !== hushed) { this.hushed = hushed; this.out.gain.setTargetAtTime(this.volume * (hushed ? 0.1 : 1), this.ctx.currentTime, 0.25); }
  }
  /** Радіометр попереджає: три короткі сигнали. */
  /** Брелок у кишені: авто кличе. */
  pager() { for (let i = 0; i < 4; i++) this.tone(0.075, i % 2 ? 2950 : 2500, i % 2 ? 2950 : 2500, 0.075, { type: 'square', top: 7000, delay: i * 0.12 }); }
  alarm3() { for (let i = 0; i < 3; i++) this.tone(0.09, 2350, 2350, 0.09, { type: 'square', top: 6000, delay: i * 0.15 }); }
  /** Подих у протигазі: вдих крізь фільтр, клапан, видих. k: наскільки важко дихати. */
  mask(k, dt, pace) { if (!this.ctx || !k) { this.breathIn = 0.4; return; } if ((this.breathIn -= dt * (1 + pace * 0.22)) > 0) return; this.breathOut = !this.breathOut; this.breathIn = this.breathOut ? 1.9 : 1.5; if (this.breathOut) this.hiss(1.0, 620, 0.05 + k * 0.05, { type: 'bandpass', q: 0.9, end: 380 }); else { this.hiss(0.9, 1500, 0.035 + k * 0.05, { type: 'bandpass', q: 1.6, end: 2300 }); this.hiss(0.03, 900, 0.07, { type: 'bandpass', q: 3 }); } }
  /** Шептун у голові: гул і обривки шепоту то ліворуч, то праворуч. */
  whisper(k, dt) { if (!this.ctx) return; const T = performance.now() / 1000; this.hum('psy', 41 + Math.sin(T * 1.9) * 7, k * 0.12, 'sawtooth'); this.hum('psy2', 1730 + Math.sin(T * 3.1) * 260, k * k * 0.012); if (Math.random() < k * dt * 7) { const a = Math.random() * 6.283, e = this.ear; this.hiss(0.12 + Math.random() * 0.3, 1600 + Math.random() * 2600, 0.24 * k, { type: 'bandpass', q: 5, end: 900 + Math.random() * 2500, pos: { x: e.x + Math.cos(a) * 2, z: e.z + Math.sin(a) * 2 }, range: 12 }); } }
  /** Розряд сухого грому. */
  zap(pos) { this.hiss(0.05, 7000, 0.8, { type: 'highpass', pos, range: 90 }); this.hiss(0.35, 2600, 0.6, { type: 'bandpass', q: 0.8, end: 300, pos, range: 110 }); this.tone(0.3, 140, 50, 0.5, { type: 'sawtooth', trem: 60, pos, range: 90 }); }
  /** Жар-яма: стовп полум'я. */
  flare(pos) { this.hiss(1.4, 700, 0.9, { q: 0.5, end: 160, pos, range: 90 }); this.hiss(0.18, 2600, 0.5, { type: 'bandpass', pos, range: 80 }); this.tone(0.5, 90, 38, 0.5, { pos, range: 90 }); }
  fizzle(pos) { this.hiss(0.6, 5200, 0.22, { type: 'highpass', pos, range: 18 }); }
  /** Луна: той самий звук тричі, щоразу далі. */
  fold(pos) { for (let i = 0; i < 3; i++) this.tone(0.5, 760 - i * 120, 190, 0.16 / (i + 1), { type: 'triangle', delay: i * 0.16, top: 3000, pos: i ? pos : undefined, range: 60 }); this.hiss(0.5, 400, 0.4, { type: 'bandpass', end: 3800 }); }
  /** Гул Розлому поблизу (near 0..1) і тиша його світу (inside): лише далекий дзвін криги, зрідка тріск. end: світ розпадається. */
  /** Земля гуде: довге низьке наростання (Корінь Каменя). */
  quake(dur, k) { this.tone(dur, 34, 52, 0.5 * k, { type: 'sawtooth', trem: 7, top: 190 }); this.hiss(dur, 120, 0.55 * k, { end: 260 }); }
  breach(near, inside, end, dt) {
    if (!this.ctx) return; const T = performance.now() / 1000; this.hum('breach', 52 + Math.sin(T * 0.6) * 4, near ** 1.5 * 0.11, 'triangle'); this.hum('breach2', 417 + Math.sin(T * 0.23) * 22, near ** 2 * 0.014); this.hum('icehush', 1310 + Math.sin(T * 0.11) * 40, inside ? 0.0035 : 0); this.hum('icelow', 38, inside ? (end ? 0.12 : 0.04) : 0, 'triangle');
    if (inside && Math.random() < dt * (end ? 1.6 : 0.09)) { const f = 1400 + Math.random() * 1900; this.hiss(0.05, f * 1.6, end ? 0.5 : 0.16, { type: 'bandpass', q: 3 }); this.tone(0.9, f, f * 0.55, end ? 0.07 : 0.03, { type: 'triangle', top: 5200 }); if (end) this.tone(1.4, 74, 31, 0.35, { type: 'triangle' }); }
  }
  /** Хтось пройшов крізь Розлом; pos порожній: це сам гравець. */
  cross(pos = null) { const o = { pos, range: 70 }; this.tone(0.8, 190, 1150, 0.2, { type: 'triangle', top: 4200, ...o }); this.tone(1.3, 64, 30, 0.5, { type: 'triangle', ...o }); this.hiss(0.9, 5200, 0.34, { type: 'bandpass', end: 700, ...o }); for (let i = 0; i < 4; i++) this.tone(0.5, 1700 + i * 430, 1300 + i * 300, 0.05, { delay: 0.25 + i * 0.09, top: 6000, ...o }); }
  /** Розлом відкрився чи зімкнувся: далекий розкол повітря. near 0..1. */
  rend(near, shut = false) { const v = 0.12 + near * 0.6; this.tone(shut ? 1.1 : 2.4, shut ? 160 : 48, shut ? 26 : 120, v, { type: 'triangle' }); this.hiss(shut ? 0.7 : 1.8, shut ? 3200 : 500, v * 0.7, { type: 'bandpass', end: shut ? 90 : 2600 }); for (let i = 0; i < 5; i++) this.tone(0.6, 2100 - i * 260, 900, v * 0.14, { delay: 0.1 + i * 0.07, top: 6000 }); }
  /** Зсув ущух. */
  settle(kind, pos) { this.tone(0.7, { frost: 900, hush: 60, lift: 220, press: 48, acid: 300, echo: 640 }[kind] ?? 200, 40, 0.3, { type: 'triangle', top: 2500, pos, range: 60 }); this.hiss(0.6, kind === 'frost' ? 6000 : 700, 0.4, { type: 'bandpass', end: 200, pos, range: 60 }); }
  /**
   * Ревуни перед загравою: кожен набирає висоту, тримає й спадає, один за одним не в лад. list: [[x, z]…], k: гучність 0..1 (0 змовкають), dull: 1 надворі, менше під дахом і під землею.
   * Чути їх по всій Зоні: зблизька оглушливо, за десяток кілометрів лише далеке виття, і доходить воно із запізненням.
   */
  howl(list, k, dull = 1) {
    const c = this.ctx; if (!c) return; if (!(k > 0)) { if (this.howls) { for (const h of this.howls) { h.g.gain.setTargetAtTime(0, c.currentTime, 0.9); for (const o of h.o) o.stop(c.currentTime + 6); } this.howls = null; } return; }
    const T = c.currentTime, e = this.ear; this.howls ??= list.map(() => { const o = [c.createOscillator(), c.createOscillator()], f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(), B = this.buses.amb; o[0].type = 'sawtooth'; o[1].type = 'square'; f.type = 'lowpass'; g.gain.value = 0; w.gain.value = 0.9; for (const q of o) { q.frequency.value = 90; q.connect(f); q.start(); } f.connect(g).connect(p); p.connect(B.in); p.connect(w).connect(B.send); return { o, f, g, p, at: T }; });
    list.forEach(([x, z], i) => {
      const h = this.howls[i], dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), t = T - h.at - Math.min(7, d / 1500) - i * 2.3; if (t < 0) return; const c0 = t % 13, up = c0 < 4 ? (c0 / 4) ** 0.6 : c0 < 7.5 ? 1 : Math.max(0, 1 - (c0 - 7.5) / 5.5) ** 1.3, hz = (118 + up * 322) * (1 + i * 0.017);
      h.o[0].frequency.setTargetAtTime(hz, T, 0.07); h.o[1].frequency.setTargetAtTime(hz * 1.335, T, 0.07); h.f.frequency.setTargetAtTime((420 + 3600 / (1 + d / 260)) * (0.35 + 0.65 * dull), T, 0.2);
      h.g.gain.setTargetAtTime(k * (0.35 + 0.65 * dull) * (0.25 + up * 0.75) * (0.022 + 0.2 / (1 + (d / 170) ** 1.2)), T, 0.12); h.p.pan.setTargetAtTime(d < 1 ? 0 : 0.8 * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d, T, 0.1);
    });
  }
  /** Удар заграви: глухий поштовх, гуркіт, що котиться обрієм, і дзвін у вухах. Під дахом глухіше. */
  /** Грім: звук іде 340 м/с, поруч тріск, здалеку довгий гуркіт. */
  thunder(d, indoors = false) { const late = Math.min(9, d / 340), k = Math.max(0.12, 1 - d / 2900) * (indoors ? 0.55 : 1); if (d < 420) { this.hiss(0.22, 5200, 0.9 * k, { end: 700, delay: late }); this.hiss(0.9, 1600, 0.8 * k, { end: 90, delay: late + 0.05 }); } for (let i = 0; i < 4; i++) this.hiss(1.8 + i * 1.1, 260 - i * 40, 0.75 * k / (1 + i * 0.4), { end: 45, delay: late + 0.1 + i * (0.5 + d / 3000) }); this.tone(2.6, 52, 24, 0.5 * k, { type: 'triangle', trem: 9, delay: late + 0.08 }); }
  surge(k, indoors = false) { const v = k * (indoors ? 0.5 : 1); this.tone(1.6, 72, 20, 0.9 * v); this.tone(3.4, 41, 27, 0.6 * v, { type: 'triangle', trem: 7 }); this.hiss(0.5, indoors ? 500 : 2600, 0.8 * v, { end: 90 }); this.hiss(5.5, indoors ? 170 : 420, 0.55 * v, { end: 50, delay: 0.25 }); if (!indoors) this.tone(3.8, 3950, 3920, 0.05 * k, { top: 6000, delay: 0.3 }); }
  /** Літак проходить високо над головою. */
  plane(pos) { for (let i = 0; i < 14; i++) { const k = Math.sin((i + 0.5) / 14 * Math.PI) * 0.34, o = { delay: i * 0.9, pos, range: 1500 }; this.tone(1.3, 74 - i * 0.9, 73 - i * 0.9, k, { type: 'sawtooth', top: 420, trem: 11, ...o }); this.hiss(1.4, 520 - i * 14, k * 0.7, o); } }
  /** Голова пірнула чи виринула. */
  dip(under) { this.hiss(under ? 0.5 : 0.7, under ? 900 : 1800, 0.45, { type: 'bandpass', q: 0.6, end: under ? 180 : 700 }); if (!under) this.hiss(0.55, 1400, 0.3, { type: 'bandpass', q: 0.9, delay: 0.35, end: 600 }); }
  /** Видих під водою: булькання. */
  bubbles(k = 1) { const n = Math.round(9 * k) + 3; if (k > 0.9) this.hiss(0.9, 2400, 0.09, { type: 'bandpass', q: 1.4, end: 3000 }); for (let i = 0; i < n; i++) this.tone(0.06 + Math.random() * 0.05, 190 + Math.random() * 260, 420 + Math.random() * 500, 0.07, { delay: (k > 0.9 ? 1 : 0) + i * 0.055 + Math.random() * 0.05 }); }
  splash(pos, k = 1) { this.hiss(0.28 * k, 1500, 0.3 * k, { type: 'bandpass', q: 0.7, end: 500, pos, range: 40 }); for (let i = 0; i < 3; i++) this.tone(0.07, 500 + Math.random() * 500, 900, 0.05 * k, { delay: 0.06 + i * 0.07, pos, range: 30 }); }
  /** Вихід для звуку поточного виду: у кожного виду своя гучність. */
  get to() { return this.buses[this.cat ?? 'fx'].in; }
  /** Навушники на голові глушать постріли й вибухи, решту чути як завжди. */
  set muff(k) { if (k === (this.muffled ?? 0)) return; this.muffled = k; if (this.mix) this.setMix(this.mix); }
  /** m: { вид з BUSES: гучність, night: рівніша гучність, mono }. */
  setMix(m) {
    this.mix = m; if (!this.ctx) return; for (const k of BUSES) for (const q of ['in', 'send']) this.buses[k][q].gain.value = (m[k] ?? 1) * (k === 'guns' ? 1 - (this.muffled ?? 0) : 1);
    this.comp.threshold.value = m.night ? -38 : -15; this.comp.ratio.value = m.night ? 12 : 6; this.pre.gain.value = m.night ? 2.6 : 1.7; this.end.gain.value = m.night ? 0.75 : 1; this.end.channelCount = m.mono ? 1 : 2; this.end.channelCountMode = m.mono ? 'explicit' : 'max';
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.value = v; }
  loop(freq, vol) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(this.to); s.start(); return { f, g };
  }
  ambience(t, night, rain = 0, roof = false, fire = 0, skid = 0, gale = 0.2) {
    if (this.ctx) { const n = this.ctx.currentTime; this.rain.g.gain.setTargetAtTime(rain * (roof ? 0.05 : 0.085), n, 0.4); this.rain.f.frequency.setTargetAtTime(roof ? 900 : 3200, n, 0.3); this.fire.g.gain.setTargetAtTime(fire * 0.11, n, 0.2); this.skid.g.gain.setTargetAtTime(skid * 0.4, n, 0.06); if (fire > 0.1 && Math.random() < fire * 0.09) this.hiss(0.03, 3500, 0.12 * fire, { type: 'bandpass', q: 2 }); }
    if (!this.ctx) return; const n = this.ctx.currentTime, w = 0.5 + 0.3 * Math.sin(t * 0.21) + 0.2 * Math.sin(t * 0.47);
    this.gust.g.gain.setTargetAtTime((gale < 0 ? 0 : 0.012 + w * 0.045 + gale * gale * (0.1 + w * 0.1)) * (roof ? 0.5 : 1), n, 0.5); this.gust.f.frequency.setTargetAtTime(240 + w * 320 + Math.max(0, gale) * 380, n, 0.5); this.crickets(night * (1 - Math.min(1, rain * 2)) * (roof ? 0.35 : 1), t);
  }
  /** Цвіркуни: окремі, кожен зі свого місця в траві, з довгими паузами. Рівний тон тут звучав би як писк у вухах. */
  crickets(k, t) {
    const dt = Math.min(0.2, Math.max(0, t - (this.chirpAt ?? t))); this.chirpAt = t; if (k < 0.25 || (this.chirpIn -= dt) > 0) return; this.chirpIn = 1.6 + Math.random() * 5; const c = this.ctx, a = Math.random() * 6.283, d = 6 + Math.random() * 16, f = 3300 + Math.random() * 700, out = this.dest({ x: this.ear.x + Math.cos(a) * d, z: this.ear.z + Math.sin(a) * d }, 30), n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n * 3; i++) { const at = c.currentTime + Math.floor(i / 3) * 0.19 + (i % 3) * 0.03, o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * (1 - (i % 3) * 0.012); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.05 * k, at + 0.006); g.gain.linearRampToValueAtTime(0, at + 0.024); o.connect(g).connect(out); o.start(at); o.stop(at + 0.03); }
  }
  /** Смерть і нове життя: старі тони, відлуння зсувів і дзвін у вухах не тягнуться далі. */
  calm() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const h of Object.values(this.hums ?? {})) { h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, 0.05); } for (const [o, g] of this.tones ?? []) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.05); o.stop(t + 0.3); } catch { /* уже змовк */ } } this.tones?.clear(); this.beepIn = 0; this.skid.g.gain.setTargetAtTime(0, t, 0.05); this.engine(false); this.road(0, true, 0, 0, false); }
  /** Скільки гучності лишається на відстані d: поруч повна, далі спадає як у житті, а біля межі чутності зникає зовсім. */
  static fall(d, range) { return d >= range ? 0 : (1 - (d / range) ** 2) / (1 + Math.max(0, d - 1.5) / (range * 0.075)); }
  /** Вихід для звуку в точці світу: гучність, бік, повітря глушить верхи, стіна глушить усе, далекий звук більше чути відлунням. */
  dest(pos, range = 60) {
    if (!pos) return this.to; if (this.keen) range *= 1.6; // активні навушники
    const c = this.ctx, e = this.ear, dx = pos.x - e.x, dz = pos.z - e.z, d = Math.hypot(dx, dz), wall = d > 2 && this.wall?.(pos) ? 1 : 0, g = c.createGain(), p = c.createStereoPanner(), air = c.createBiquadFilter(), far = c.createGain(), k = Math.min(1, d / range);
    g.gain.value = Sound.fall(d, range) * (wall ? 0.5 : 1); air.type = 'lowpass'; air.Q.value = 0.3; air.frequency.value = Math.max(320, 15000 / (1 + d / 9)) * (wall ? 0.28 : 1); far.gain.value = 0.12 + k * 1.5 + wall * 0.3;
    p.pan.value = d < 0.5 ? 0 : 0.85 * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d; g.connect(air); const B = this.buses[this.cat ?? 'fx']; air.connect(p).connect(B.in); air.connect(far).connect(B.send); return g;
  }
  hiss(dur, freq, vol, { type = 'lowpass', end = freq, q = 0.7, delay = 0, pos, range } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(this.dest(pos, range)); s.start(t, Math.random() * 1.2); s.stop(t + dur);
  }
  tone(dur, f0, f1, vol, { type = 'sine', delay = 0, pos, range, trem = 0, top = 900 } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); lp.type = 'lowpass'; lp.frequency.value = top;
    if (trem) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = trem; lg.gain.value = f0 * 0.22; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); }
    g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.08, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(lp).connect(g).connect(this.dest(pos, range)); o.start(t); o.stop(t + dur); if (dur + delay > 0.7) { const k = [o, g]; (this.tones ??= new Set()).add(k); o.onended = () => this.tones.delete(k); }
  }
  /** Запис із samples.js; false, якщо його ще немає. top: верхня межа частот. */
  play(name, vol = 1, { rate = 1, pos, range, delay = 0, top = 0 } = {}) {
    const c = this.ctx, b = c && this.samples.pick(name); if (!b) return false; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; if (top) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = top; s.connect(f).connect(g); } else s.connect(g); g.connect(this.dest(pos, range)); s.start(c.currentTime + delay); return true;
  }
  shot(item, quiet, pos) {
    if (item === 'xbow') { this.tone(0.12, 210, 70, 0.3, { pos }); this.hiss(0.09, 1500, 0.2, { type: 'bandpass', end: 500, pos }); return; }
    const R = shotOf(item), jig = 0.97 + Math.random() * 0.06, away = pos ? Math.hypot(pos.x - this.ear.x, pos.z - this.ear.z) : 0, bang = !R ? false : quiet ? this.play('small', R[1] * 0.2, { rate: 0.78 * jig, top: 1100, pos, range: 90 }) : away > FAR ? this.play(farOf(R[0]), R[1] * 2.2, { rate: R[2] * jig, pos, range: 700, delay: Math.min(2, (away - FAR) / 340) }) : this.play(R[0], R[1] * 1.8, { rate: R[2] * jig, pos, range: 420 });
    if (bang) { if (quiet) this.click(0.03, 0.14); else if (!pos) this.tone(0.16, 120, 40, R[1] * 0.35); if (!pos) this.cycle(item); return; }
    if (quiet) { this.hiss(0.14, 1900, 0.26, { end: 260, pos }); this.tone(0.07, 120, 60, 0.2, { pos }); this.click(0.03, 0.12); return; }
    const [dur, f, v] = { mp5: [0.22, 3500, 0.5], svd: [0.7, 3100, 0.95], pistol: [0.28, 3800, 0.55], shotgun: [0.6, 2400, 0.95], rifle: [0.75, 3000, 0.95], ak: [0.32, 3200, 0.65], aksu: [0.34, 3700, 0.72], tt: [0.3, 4100, 0.6], pump: [0.6, 2300, 0.95], sawnoff: [0.55, 2900, 1], akm: [0.38, 2800, 0.74], sks: [0.42, 2900, 0.8], saiga: [0.55, 2400, 0.95], glock: [0.26, 4000, 0.55], ...ARMORY_SHOTS }[item] ?? [0.3, 3000, 0.6];
    const o = pos ? { pos, range: 320 } : {}; // чужий постріл чути звідти, де стріляють
    this.hiss(dur, f, v, { end: 160, ...o }); this.hiss(0.05, 6000, v * 0.5, { type: 'highpass', ...o }); this.tone(dur * 0.5, 150, 42, v * 0.9, o); this.hiss(1.5, 700, v * 0.13, { end: 120, delay: 0.09, ...o });
    this.cycle(item);
  }
  /** Затвор, який пересмикують рукою після пострілу. */
  cycle(item) {
    const pump = ['pump', 'win1200', 'mossberg'].includes(item), knob = ['rifle', 'm700'].includes(item); if (pump && this.play('rack', 0.4, { delay: 0.3 })) return; if (item === 'step' && this.play('rack', 0.36, { delay: 0.26, rate: 1.15 })) return; if ((knob || item === 'berkut' || item === 'alligator') && this.play('bolt', 0.3, { delay: 0.5, rate: 0.9 })) return;
    if (item === 'step') { this.click(0.26, 0.24); this.click(0.42, 0.26); } if (knob) { this.click(0.5); this.click(0.85); } if (pump) { this.click(0.3, 0.24); this.click(0.48, 0.26); }
  }
  coins() { [0, 0.05, 0.11, 0.19].forEach((d, i) => this.tone(0.09, 2500 + i * 340, 2300 + i * 300, 0.06, { type: 'triangle', delay: d, top: 7000 })); this.hiss(0.12, 3000, 0.1, { type: 'bandpass', q: 0.8, delay: 0.02 }); }
  /** Писк рації: натиснули кнопку (два тони вгору) або відпустили (один нижчий). */
  peep(down, v = 0.1) { const o = { type: 'triangle', top: 4200 }; this.click(0, v); if (down) { this.tone(0.07, 1250, 1250, v, o); this.tone(0.1, 1750, 1750, v, { ...o, delay: 0.075 }); } else this.tone(0.11, 980, 980, v, o); }
  click(delay = 0, v = 0.16) { this.hiss(0.035, 2600, v, { type: 'bandpass', q: 3, delay }); }
  /** how: mag магазин, eject лише вийняти, slide пістолет; решта клацає. */
  reload(dur, how) {
    if (how && this.play('mag_out', 0.5, { delay: 0.1 })) { if (how !== 'eject') { this.play('mag_in', 0.55, { delay: dur * 0.62 }); this.play(how === 'slide' ? 'slide' : 'bolt', 0.45, { delay: Math.max(dur * 0.8, dur - 0.45) }); } return; } this.click(0.1); this.click(dur * 0.35); this.click(dur * 0.7, 0.2); this.click(dur * 0.92, 0.24); }
  /** Три поштовхи (як у spew.js), тоді плескіт об землю. */
  vomit(pos, she) {
    const f = she ? 1.6 : 1, at = { pos, range: 32 };
    [0, 0.42, 0.84].forEach((d, i) => { const v = 1 - i * 0.25; this.tone(0.36, 165 * f, 78 * f, 0.34 * v, { type: 'sawtooth', trem: 23, delay: d, ...at }); this.hiss(0.34, 950, 0.26 * v, { type: 'bandpass', q: 1.2, end: 340, delay: d + 0.05, ...at }); this.hiss(0.26, 1700, 0.17 * v, { end: 420, delay: d + 0.38, ...at }); });
  }
  swing(hard) { this.hiss(hard ? 0.34 : 0.2, hard ? 300 : 500, hard ? 0.24 : 0.16, { type: 'bandpass', end: 1500, q: 1.4 }); }
  hit(pos) { this.hiss(0.12, 900, 0.4, { end: 180, pos }); this.tone(0.1, 130, 60, 0.35, { pos }); }
  step(surface, loud) { const [f, v] = { wood: [420, 0.2], water: [1200, 0.18], grass: [1500, 0.075], road: [800, 0.1], snow: [2300, 0.13] }[surface]; this.hiss(surface === 'water' ? 0.25 : 0.09, f * (0.85 + Math.random() * 0.3), v * loud, { type: surface === 'grass' || surface === 'snow' ? 'bandpass' : 'lowpass', end: f * 0.5 }); if (surface === 'wood') this.tone(0.07, 110, 70, 0.14 * loud); }
  /** Голос із voices.js: варіанти рахуються раз. У кожного (id) свої улюблені звуки й свій тон, тож двоє поруч не зливаються. */
  speak(kind, mood, id = 0, vol = 0.5, { pos, range = 48, band = null, delay = 0, free = false } = {}) {
    const c = this.ctx; if (!c) return; const d = pos ? Math.hypot(pos.x - this.ear.x, pos.z - this.ear.z) : 0; if (d > range * (this.keen ? 1.6 : 1)) return;
    if ((this.talking ?? 0) > (d < 8 ? 12 : 6)) return; // далекі мовчать, коли поруч уже галас
    const n = mood === 'idle' ? 12 : mood === 'talk' ? 4 : 10, v = free || Math.random() < 0.25 ? Math.floor(Math.random() * n) : Math.floor((id * 7 + Math.floor(Math.random() * 3) * 5) % n), b = this.sample(kind, mood, v), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = (band ? 0.93 + ((id * 0.618) % 1) * 0.14 : 0.84 + ((id * 0.618) % 1) * 0.32) * (0.96 + Math.random() * 0.08);
    g.gain.value = vol; if (band) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = band; f.Q.value = 0.8; s.connect(f).connect(g); } else s.connect(g); g.connect(this.dest(pos, range)); this.talking = (this.talking ?? 0) + 1; s.onended = () => this.talking--; s.start(c.currentTime + delay); return b.duration;
  }
  sample(kind, mood, v) { const key = `${kind}${mood}${v}`; let b = this.voices[key]; if (!b) { const d = voice(kind, mood, v + 1); b = this.voices[key] = this.ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); } return b; }
  /** Бурмотіння чути зблизька, лють далі, здоровань гуде найдалі. */
  growl(pos, angry, kind = 'walker', id = 0) { const big = { brute: 1.35, crawler: 0.75, screamer: 1.1 }[kind.replace('_w', '')] ?? 1; this.speak(kind, angry ? 'angry' : 'idle', id, (angry ? 1.6 : 1.1) * (0.8 + Math.random() * 0.4), { pos, range: (angry ? 44 : 24) * big }); }
  dying(pos, kind = 'walker', id = 0) { this.speak(kind, 'death', id, 0.9, { pos, range: 34 }); }
  /** Крикун кличе решту. */
  scream(pos, id = 0) { this.speak('screamer', 'scream', id, 2, { pos, range: 130 }); this.hiss(1.8, 2600, 0.09, { type: 'bandpass', q: 1.2, end: 1500, pos, range: 120 }); }
  /** Щабель драбини під ногою. */
  /** Підтягнувся на руках: шурхіт одягу, долоні об край, поштовх черевиком. */
  haul(up = 1, pos = null) { const o = { pos, range: 22 }; this.hiss(0.05, 900, 0.16, { type: 'bandpass', q: 1.2, ...o }); this.hiss(0.32 + up * 0.12, 1500, 0.07, { type: 'bandpass', q: 0.7, end: 700, delay: 0.06, ...o }); this.tone(0.07, 105, 70, 0.16, { delay: 0.16 + up * 0.16, ...o }); this.hiss(0.09, 520, 0.13, { type: 'bandpass', q: 0.9, delay: 0.18 + up * 0.16, ...o }); }
  rung(loud = 1) { this.tone(0.16, 520 + Math.random() * 130, 430, 0.045 * loud, { type: 'triangle' }); this.hiss(0.05, 1900, 0.07 * loud, { type: 'bandpass', q: 2 }); this.tone(0.06, 120, 80, 0.09 * loud); }
  /** Голоси тварин: на скільки метрів чути, гучність і скільки разів повторює короткий звук у спокої, від люті, з переляку. */
  static BEASTS = { wolf: [150, 1, 1, 2, 2], dog: [80, 1.1, 4, 3, 2], fox: [60, 0.8, 2, 1, 2], bear: [90, 1.3, 1, 1, 3], boar: [45, 1, 5, 2, 1], deer: [80, 1.1, 1, 1, 3], moose: [90, 1.2, 1, 2, 1], horse: [95, 1.1, 1, 1, 1], cow: [90, 1.1, 1, 1, 1], chicken: [32, 0.6, 5, 1, 5], hare: [30, 0.7, 1, 1, 1] };
  animal(kind, pos, scared, mood = scared ? 'scared' : 'idle', id = 0) {
    const [range, vol, ...times] = Sound.BEASTS[kind] ?? Sound.BEASTS.dog, far = { idle: 1, angry: 0.6, scared: 0.75, death: 0.6 }[mood]; if (kind === 'hare' && mood === 'idle') return; if (!this.ctx) return;
    let t = 0; const v = Math.floor(Math.random() * 6), d0 = this.sample(kind, mood, v).duration, n = d0 > 0.5 || mood === 'death' ? 1 : Math.max(1, Math.round(times[{ idle: 0, angry: 1, scared: 2 }[mood] ?? 0] * (0.6 + Math.random() * 0.8)));
    for (let i = 0; i < n; i++) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.sample(kind, mood, i ? v + 2 * (Math.floor(Math.random() * 3)) : v); s.playbackRate.value = (0.9 + ((id * 0.618) % 1) * 0.2) * (0.96 + Math.random() * 0.08); g.gain.value = vol * (0.75 + Math.random() * 0.35); s.connect(g).connect(this.dest(pos, range * far)); s.start(this.ctx.currentTime + t); t += d0 + 0.06 + Math.random() * (mood === 'scared' ? 0.1 : 0.28); }
  }
  /** Зомбі гатить по кузову. */
  bang(pos, k = 1) { const o = { pos, range: 55 }, f = 70 + Math.random() * 40; this.tone(0.28, f * 1.6, f * 0.7, 0.75 * k, { type: 'triangle', ...o }); this.hiss(0.16, 520 + Math.random() * 300, 0.6 * k, { type: 'bandpass', q: 1.4, end: 180, ...o }); this.tone(0.5, 230 + Math.random() * 90, 205, 0.16 * k, { type: 'square', trem: 37, top: 1300, ...o }); this.hiss(0.09, 2600, 0.12 * k, { type: 'bandpass', q: 5, delay: 0.03, ...o }); }
  /** Вибух: глухий удар, рев і відлуння; петарда лише ляскає. */
  boom(pos, big) { const o = { pos, range: big ? 260 : 110 }; if (!big) { this.hiss(0.09, 5200, 0.95, { end: 500, ...o }); this.tone(0.09, 260, 70, 0.6, o); this.hiss(0.7, 900, 0.14, { end: 200, delay: 0.07, ...o }); return; } this.tone(0.9, 96, 24, 1, o); this.hiss(0.09, 5200, 1, { ...o }); this.hiss(1.5, 1500, 1, { end: 60, ...o }); this.hiss(3.2, 420, 0.4, { end: 50, delay: 0.16, ...o }); for (let i = 0; i < 6; i++) this.hiss(0.05, 1800 + i * 260, 0.12, { type: 'bandpass', q: 2, delay: 0.5 + i * 0.13, ...o }); }
  bite(pos) { this.tone(0.35, 180, 90, 0.5, { type: 'sawtooth', trem: 40, pos }); this.hiss(0.12, 1800, 0.35, { end: 300, pos }); }
  stone(pos, k) { this.hiss(0.05, 2300, 0.5 * k, { type: 'bandpass', q: 2, pos, range: 45 }); this.tone(0.05, 420, 200, 0.3 * k, { pos, range: 45 }); }
  cough() { for (const d of [0, 0.32]) { this.hiss(0.16, 900, 0.32, { type: 'bandpass', end: 380, delay: d }); this.tone(0.13, 190, 120, 0.2, { type: 'sawtooth', delay: d }); } }
  sizzle(pos) { this.hiss(2.8, 5200, 0.13, { type: 'highpass', pos, range: 25 }); }
  hurt() { this.hiss(0.16, 500, 0.45, { end: 120 }); this.tone(0.25, 190, 110, 0.3, { type: 'triangle' }); }
  use(kind) { if (kind === 'drink') for (let i = 0; i < 4; i++) this.tone(0.12, 220, 330, 0.12, { delay: i * 0.35 }); else if (kind === 'food') for (let i = 0; i < 4; i++) this.hiss(0.08, 1500, 0.12, { type: 'bandpass', delay: i * 0.3 }); else for (let i = 0; i < 3; i++) this.hiss(0.25, 2600, 0.06, { type: 'bandpass', delay: i * 0.5 }); }
  /** Дорога під колесами: шум шин і вітер ростуть зі швидкістю, асфальт шипить, ґрунт гуркоче, гума верещить на межі зчеплення. inside: у салоні глухіше. */
  road(speed, paved, squeal, film, inside, dig = 0) { // dig: колеса гребуть землю
    const c = this.ctx; if (!c) return; if (!this.tyres) { if (!speed) return; const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = o2.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 5; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(this.to); o.start(); o2.start(); this.tyres = { roll: this.loop(300, 0), wind: this.loop(900, 0), dig: this.loop(1500, 0), o, o2, f, g }; }
    if (!this.tyres.cry && this.samples.buf.skid) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.samples.buf.skid; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.to); s.start(); this.tyres.cry = { s, g }; this.tyres.g.gain.setTargetAtTime(0, c.currentTime, 0.05); }
    const T = this.tyres, t = c.currentTime, k = Math.min(1, speed / 30); T.dig.g.gain.setTargetAtTime(Math.min(1, dig) * (inside ? 0.13 : 0.2) * (0.75 + Math.random() * 0.5), t, 0.04); T.dig.f.frequency.setTargetAtTime(900 + Math.random() * 900, t, 0.05); const cry = paved ? squeal * (1 - film * 0.75) : 0; T.roll.g.gain.setTargetAtTime(k ** 0.8 * (paved ? 0.12 : 0.24) * (inside ? 1 : 0.8), t, 0.1); T.roll.f.frequency.setTargetAtTime((paved ? 240 + film * 900 : 150) + k * (paved ? 520 : 260), t, 0.12); T.wind.g.gain.setTargetAtTime(k * k * (inside ? 0.09 : 0.14), t, 0.2); T.wind.f.frequency.setTargetAtTime(500 + k * 1100, t, 0.2);
    if (T.cry) { T.cry.s.playbackRate.setTargetAtTime(0.82 + Math.min(1, speed / 26) * 0.3, t, 0.1); T.cry.g.gain.setTargetAtTime(cry * (inside ? 0.2 : 0.32), t, 0.05); return; }
    const f = 620 + Math.min(1, speed / 20) * 260 + Math.random() * 40; T.o.frequency.setTargetAtTime(f, t, 0.05); T.o2.frequency.setTargetAtTime(f * 1.07, t, 0.05); T.f.frequency.setTargetAtTime(f * 1.5, t, 0.05); T.g.gain.setTargetAtTime(cry * (inside ? 0.05 : 0.08), t, 0.05);
  }
  /** Колесо вскочило у вибоїну: глухий удар у підвіску. */
  thud(k) { this.tone(0.11, 74 + Math.random() * 18, 38, Math.min(0.5, 0.14 + k * 0.3), { type: 'sine' }); this.hiss(0.07, 240, Math.min(0.35, k * 0.25), { type: 'bandpass', q: 0.8 }); }
  starter(pos) { if (this.play('starter', 0.55, { pos, range: 60 })) return; for (let i = 0; i < 4; i++) this.tone(0.13, 95, 70, 0.22, { type: 'sawtooth', delay: i * 0.14, pos, range: 60 }); }
  /** Двигун на холостих: один такт, main.js повторює. */
  toot(pos, kind, n = 2) { const f = kind === 'train' ? [311, 370, 466] : [440, 554]; for (let i = 0; i < n; i++) for (const q of f) this.tone(i === n - 1 ? 0.75 : 0.32, q, q * 0.985, 0.13, { type: 'sawtooth', pos, range: 420, top: 1700, delay: i * 0.45 }); }
  clatter(pos, v) { for (const d of [0, 0.09]) { this.hiss(0.05, 1500, 0.13 + v * 0.008, { type: 'bandpass', q: 1.3, end: 700, pos, range: 60, delay: d }); this.tone(0.07, 120, 70, 0.16, { type: 'triangle', pos, range: 60, delay: d }); } }
  idle(pos, type) { const f = { drezyna: 58, train: 33, raptor: 44, raptor2: 40, raptor3: 56, rhino: 37, nomad: 42, dune: 52, hybrid: 82, truck: 34, chumak: 32, apc: 30, apclab: 33, gen: 64, moto: 90, motorboat: 76 }[type] ?? 60; this.tone(0.17, f, f * 0.94, 0.2, { type: 'sawtooth', pos, range: 45, top: 320 }); this.hiss(0.15, 190, 0.1, { type: 'bandpass', end: 140, pos, range: 30 }); }
  /** Сирена сигналізації, півтакту: два тони, далі виття вгору. */
  wail(pos, n) { const k = Math.floor(n / 24) % 3, i = n % 4, f = k === 0 ? (i < 2 ? 1180 : 860) : k === 1 ? 760 + (n % 8) * 95 : (i % 2 ? 1420 : 1420); if (k === 2 && i % 2) return; this.tone(0.14, f, k === 1 ? f + 90 : f, 0.16, { type: 'square', pos, range: 220, top: 3400 }); }
  /** Авто відгукується на брелок. */
  clank(pos) { this.tone(0.16, 1240, 880, 0.12, { type: 'triangle', pos, range: 30 }); this.tone(0.1, 2350, 1900, 0.05, { type: 'square', pos, range: 25, top: 4200, delay: 0.03 }); this.hiss(0.07, 1800, 0.22, { type: 'bandpass', q: 1.5, pos, range: 30 }); }
  twang(pos) { this.tone(0.7, 420, 90, 0.3, { type: 'sawtooth', pos, range: 90, top: 1600 }); this.hiss(0.12, 2600, 0.5, { type: 'bandpass', q: 1, pos, range: 90 }); }
  chirp(pos, n = 1, loud = false) { for (let i = 0; i < n; i++) this.tone(0.07, 1950, 2250, loud ? 0.3 : 0.16, { type: 'square', pos, range: loud ? 160 : 90, top: 5200, delay: i * (loud ? 0.35 : 0.16) }); this.hiss(0.05, 900, 0.25, { type: 'bandpass', q: 2, pos, range: 25, delay: 0.03 }); }
  /** Склопідіймач. */
  glide(pos) { this.tone(1.8, 210, 178, 0.035, { type: 'sawtooth', pos, range: 14, top: 900 }); this.hiss(1.8, 1300, 0.05, { type: 'bandpass', q: 2, end: 1000, pos, range: 14 }); this.hiss(0.05, 300, 0.2, { pos, range: 18, delay: 0.9 }); }
  /** Кнопка кодового замка й відповідь: прийнято чи ні. */
  key(pos) { this.tone(0.06, 1480, 1480, 0.05, { type: 'square', top: 3600, pos }); }
  code(ok) { if (ok) [0, 0.09].forEach((d, i) => this.tone(0.09, 1320 + i * 440, 1320 + i * 440, 0.06, { type: 'square', top: 4200, delay: d })); else this.tone(0.32, 210, 190, 0.09, { type: 'square', top: 1400 }); if (ok) this.hiss(0.05, 1300, 0.25, { type: 'bandpass', q: 3, delay: 0.2 }); }
  /** Охоронний пристрій не пускає: тріск поля. */
  buzz(pos, loud = false) { this.tone(loud ? 1.2 : 0.35, 118, 104, loud ? 0.3 : 0.16, { type: 'sawtooth', trem: 47, pos, range: loud ? 70 : 25, top: 1500 }); this.hiss(0.2, 3600, 0.1, { type: 'bandpass', q: 1.5, end: 1800, pos, range: 20 }); }
  crash(pos, k) { const v = Math.min(0.9, 0.25 + k * 0.05); this.hiss(0.35, 2600, v, { end: 200, pos }); this.tone(0.25, 110, 45, v, { type: 'square', pos }); this.hiss(0.6, 5200, v * 0.35, { type: 'highpass', delay: 0.05, pos }); }
  /** Звук руйнування за матеріалом. */
  break(pos, mat, k = 1) {
    const o = { pos, range: 90 };
    if (mat === 'glass') { for (let i = 0; i < 9; i++) this.tone(0.12 + Math.random() * 0.15, 600 + Math.random() * 300, 500, 0.05 * k, { ...o, delay: i * 0.035 }); this.hiss(0.09, 6500, 0.5 * k, { type: 'highpass', ...o }); for (let i = 0; i < 6; i++) this.hiss(0.05, 4200 + Math.random() * 4000, 0.22 * k, { type: 'bandpass', q: 9, delay: 0.05 + Math.random() * 0.45, ...o }); }
    else if (mat === 'wood') { this.hiss(0.07, 1700, 0.7 * k, { type: 'bandpass', q: 1.6, ...o }); this.tone(0.14, 210, 90, 0.4 * k, { type: 'square', ...o }); for (let i = 0; i < 4; i++) this.hiss(0.05, 900 + Math.random() * 1100, 0.35 * k, { type: 'bandpass', q: 4, delay: 0.05 + Math.random() * 0.35, ...o }); }
    else if (mat === 'metal') { this.hiss(0.25, 3200, 0.5 * k, { type: 'bandpass', q: 5, end: 1400, ...o }); this.tone(0.5, 310, 250, 0.3 * k, { type: 'square', trem: 43, ...o }); for (let i = 1; i < 4; i++) this.tone(0.18, 420 - i * 50, 300, 0.2 * k / i, { type: 'square', delay: i * 0.19, ...o }); }
    else { this.hiss(0.5, 1300, 0.6 * k, { end: 130, ...o }); this.tone(0.35, 85, 38, 0.5 * k, o); if (mat === 'concrete') for (let i = 0; i < 5; i++) this.hiss(0.08, 700 + Math.random() * 700, 0.3 * k, { type: 'bandpass', q: 2, delay: 0.1 + Math.random() * 0.6, ...o }); }
  }
  /** Щось велике впало на землю. */
  topple(pos) { this.tone(0.4, 75, 32, 0.8, { pos, range: 110 }); this.hiss(0.7, 900, 0.45, { end: 160, pos, range: 110 }); }
  pop(pos) { this.hiss(0.05, 2400, 0.8, { end: 300, pos }); this.hiss(1.3, 5200, 0.14, { type: 'highpass', end: 2500, delay: 0.04, pos }); }
  /** Дверцята, шухляда або віко: дерево рипить, залізо брязкає. */
  open(pos, mat = 'wood', big = false) {
    if (mat === 'metal' || mat === 'steel') { this.hiss(0.035, 2600, 0.25, { type: 'bandpass', q: 3, pos, range: 30 }); this.tone(0.25, big ? 90 : 240, big ? 70 : 190, 0.12, { type: 'triangle', pos, range: 30 }); this.hiss(big ? 0.9 : 0.22, big ? 420 : 900, 0.16, { type: 'bandpass', q: 3, end: big ? 260 : 1300, pos, range: 30 }); } else { for (let i = 0; i < 5; i++) this.tone(0.07, 320 + i * 38 + Math.random() * 30, 300 + i * 45, 0.035, { type: 'sawtooth', delay: i * 0.055, pos, range: 25 }); this.hiss(0.12, 500, 0.16, { end: 200, delay: 0.3, pos, range: 25 }); }
  }
  /** Кран чи колонка: тече або лише гуде в сухих трубах. */
  /** Кришка: скрегіт різьби. */
  screw() { for (let i = 0; i < 3; i++) this.hiss(0.17, 1500 + i * 160, 0.12, { type: 'bandpass', q: 5, end: 2300, delay: 0.12 + i * 0.36 }); }
  /** Один ковток каністри: мастило гусне нижче, пальне хлюпає дзвінкіше. */
  glug(pos, what) { const f = { water: 230, oil: 130, fuel: 270 }[what] ?? 220; this.tone(0.14, f, f * 1.7, 0.13, { pos, range: 22 }); this.tone(0.1, f * 1.3, f * 2, 0.07, { delay: 0.2, pos, range: 22 }); this.hiss(0.5, what === 'oil' ? 700 : 1700, 0.07, { type: 'bandpass', q: 0.9, end: what === 'oil' ? 500 : 2200, pos, range: 22 }); }
  tap(pos, kind) {
    if (kind === 'dry') { this.tone(0.7, 95, 60, 0.13, { type: 'sawtooth', pos, range: 25 }); this.hiss(0.6, 500, 0.1, { type: 'bandpass', q: 4, end: 180, pos, range: 25 }); return; }
    this.hiss(1.7, 1700, 0.2, { type: 'bandpass', q: 0.8, end: 2300, delay: 0.1, pos, range: 25 }); for (let i = 0; i < 9; i++) this.tone(0.05, 500 + Math.random() * 700, 900 + Math.random() * 500, 0.03, { delay: 0.2 + i * 0.17, pos, range: 25 });
  }
  /** Дверцята авто. */
  carDoor(pos, open) { if (!this.play(open ? 'door_open' : 'door_shut', open ? 0.55 : 0.8, { pos, range: 45, rate: 0.94 + Math.random() * 0.1 })) { if (open) { this.click(0, 0.14); this.hiss(0.2, 700, 0.14, { type: 'bandpass', q: 3, end: 1100, pos, range: 25 }); } else this.door(pos); } }
  door(pos) { this.hiss(0.1, 700, 0.4, { end: 150, pos }); this.click(0.06, 0.2); }
  paper() { for (let i = 0; i < 5; i++) this.hiss(0.09 + Math.random() * 0.08, 2600 + Math.random() * 2200, 0.13, { type: 'bandpass', q: 0.8, delay: i * 0.1 + Math.random() * 0.05 }); }
  /** Передача рації: клацання тангенти й голос крізь вузьку смугу. id: станція, k: чистота. */
  transmit(id, k = 1, vol = 2) {
    if (!this.ctx) return; const v = [0.4, 0.75, 1.1][vol - 1]; this.click(0, 0.16 * v);
    if (id === 'sos') for (let i = 0; i < 4; i++) this.tone(0.22, i % 2 ? 760 : 1020, i % 2 ? 760 : 1020, 0.12 * v, { delay: 0.1 + i * 0.24, type: 'square', top: 2600 });
    if (id === 'numbers') for (let i = 0; i < 5; i++) this.tone(0.16, [660, 660, 880, 660, 550][i], [660, 660, 880, 660, 550][i], 0.09 * v * k, { delay: 0.25 + i * 0.24 });
    const d = this.speak('man', 'talk', { weather: 1, army: 2, stalkers: 3, rescue: 4, numbers: 5, sos: 6 }[id] ?? 0, 0.55 * v * k, { band: 1350, delay: id === 'numbers' ? 1.6 : id === 'sos' ? 1.15 : 0.25 }) ?? 2; this.hiss(d + 0.4, 2100, 0.05 * v * (1.6 - k), { type: 'bandpass', q: 0.8, end: 1700 }); this.click(d + (id === 'numbers' ? 1.8 : 0.45), 0.16 * v);
  }
  /** Проста мелодія: одна нота за раз, крізь динамік або гармошку. */
  song(v, n = 0, pos = null) {
    const S = [[[0, 1], [3, 1], [7, 1.5], [5, 0.5], [3, 1], [2, 1], [0, 2]], [[7, 0.5], [7, 0.5], [8, 1], [7, 1], [3, 1], [5, 0.5], [3, 0.5], [0, 2]], [[0, 0.5], [2, 0.5], [3, 1], [0, 1], [7, 1], [5, 0.5], [3, 0.5], [2, 2]]][n % 3]; let t = 0.15;
    for (const [k, l] of S) { const f = 392 * 2 ** (k / 12), d = l * 0.42; for (const [q, w] of [[1, 1], [2.003, 0.35], [1.497, 0.18]]) this.tone(d * 1.25, f * q, f * q * 0.998, v * w, { type: 'triangle', delay: t, pos, range: 60 }); this.hiss(d, f * 2, v * 0.1, { type: 'bandpass', q: 3, delay: t, pos, range: 60 }); t += d; }
  }
  /** Тихе шипіння ввімкненої рації. a: p.air або null. */
  air(a) { if (!this.ctx) return; const g = this.radioHum ??= Object.assign(this.loop(1900, 0), {}); g.f.type = 'bandpass'; g.g.gain.setTargetAtTime(a ? [0.004, 0.009, 0.016][a.vol - 1] * (a.id ? 1.35 - a.k : 0.12) * (a.quiet ? 0.7 : 1) : 0, this.ctx.currentTime, 0.1); }
  ring(pos) { for (let i = 0; i < 9; i++) for (const f of [2050, 2710]) this.tone(0.09, f, f * 0.995, 0.5, { delay: i * 0.055, pos, range: 95, top: 6000 }); }
  wind() { for (let i = 0; i < 7; i++) this.click(i * 0.075, 0.07 + (i % 2) * 0.04); }
  flick() { this.hiss(0.05, 5200, 0.18, { type: 'highpass' }); this.click(0.02, 0.1); }
  pickup() { this.hiss(0.1, 1100, 0.14, { type: 'bandpass', end: 600 }); }
  heart() { this.tone(0.13, 62, 45, 0.5); this.tone(0.13, 55, 40, 0.35, { delay: 0.2 }); }
}
for (const [cat, list] of Object.entries(OF)) for (const n of list) {
  const f = Sound.prototype[n]; Sound.prototype[n] = function (...a) { const was = this.cat; this.cat ??= n === 'speak' && a[4]?.band ? 'radio' : cat; try { return f.apply(this, a); } finally { this.cat = was; } };
}
