import { RATE, voice } from './voices.js';

// Усі звуки синтезуються на льоту, без файлів.
export class Sound {
  constructor() { this.voices = {}; this.ctx = null; this.volume = 0.7; this.ear = { x: 0, y: 0, z: 0, yaw: 0 }; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.out = c.createGain(); this.out.gain.value = this.volume; const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.gust = this.loop(380, 0.03); this.rain = this.loop(2600, 0); this.fire = this.loop(620, 0); this.skid = this.loop(1500, 0); this.skid.f.type = 'bandpass'; this.skid.f.Q.value = 5; this.crickets = c.createGain(); this.crickets.gain.value = 0;
    const o = c.createOscillator(), am = c.createOscillator(), ag = c.createGain(); o.frequency.value = 4300; am.type = 'square'; am.frequency.value = 17; ag.gain.value = 0; am.connect(ag.gain); o.connect(ag).connect(this.crickets).connect(this.out); o.start(); am.start();
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.value = v; }
  loop(freq, vol) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(this.out); s.start(); return { f, g };
  }
  ambience(t, night, rain = 0, roof = false, fire = 0, skid = 0) {
    if (this.ctx) { const n = this.ctx.currentTime; this.rain.g.gain.setTargetAtTime(rain * (roof ? 0.05 : 0.085), n, 0.4); this.rain.f.frequency.setTargetAtTime(roof ? 900 : 3200, n, 0.3); this.fire.g.gain.setTargetAtTime(fire * 0.11, n, 0.2); this.skid.g.gain.setTargetAtTime(skid * 0.4, n, 0.06); if (fire > 0.1 && Math.random() < fire * 0.09) this.hiss(0.03, 3500, 0.12 * fire, { type: 'bandpass', q: 2 }); }
    if (!this.ctx) return; const n = this.ctx.currentTime, w = 0.5 + 0.3 * Math.sin(t * 0.21) + 0.2 * Math.sin(t * 0.47);
    this.gust.g.gain.setTargetAtTime(0.02 + w * 0.045, n, 0.5); this.gust.f.frequency.setTargetAtTime(260 + w * 320, n, 0.5); this.crickets.gain.setTargetAtTime(night * 0.004, n, 1);
  }
  dest(pos, range = 60) {
    if (!pos) return this.out; if (this.keen) range *= 1.6; // активні навушники
    const e = this.ear, dx = pos.x - e.x, dz = pos.z - e.z, d = Math.hypot(dx, dz), g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    g.gain.value = Math.max(0, 1 - d / range) ** 1.6; p.pan.value = d < 0.5 ? 0 : 0.8 * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d; g.connect(p).connect(this.out); return g;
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
    o.connect(lp).connect(g).connect(this.dest(pos, range)); o.start(t); o.stop(t + dur);
  }
  shot(item, quiet, pos) {
    if (item === 'crossbow') { this.tone(0.12, 210, 70, 0.3, { pos }); this.hiss(0.09, 1500, 0.2, { type: 'bandpass', end: 500, pos }); return; }
    if (quiet) { this.hiss(0.14, 1900, 0.26, { end: 260, pos }); this.tone(0.07, 120, 60, 0.2, { pos }); this.click(0.03, 0.12); return; }
    const [dur, f, v] = { mp5: [0.22, 3500, 0.5], svd: [0.7, 3100, 0.95], pistol: [0.28, 3800, 0.55], shotgun: [0.6, 2400, 0.95], rifle: [0.75, 3000, 0.95], ak: [0.32, 3200, 0.65], aksu: [0.34, 3700, 0.72], tt: [0.3, 4100, 0.6], cobalt: [0.34, 3400, 0.6], ppsh: [0.2, 3700, 0.52], borz: [0.22, 2900, 0.5], pump: [0.6, 2300, 0.95], sawnoff: [0.55, 2900, 1], pipegun: [0.55, 2000, 0.95], pipeshot: [0.65, 2000, 0.95], akm: [0.38, 2800, 0.74], sks: [0.42, 2900, 0.8], saiga: [0.55, 2400, 0.95], uzi: [0.22, 3600, 0.52], glock: [0.26, 4000, 0.55], mosincut: [0.8, 3300, 1] }[item] ?? [0.3, 3000, 0.6];
    this.hiss(dur, f, v, { end: 160 }); this.hiss(0.05, 6000, v * 0.5, { type: 'highpass' }); this.tone(dur * 0.5, 150, 42, v * 0.9); this.hiss(1.5, 700, v * 0.13, { end: 120, delay: 0.09 });
    if (item === 'rifle' || item === 'mosincut') { this.click(0.5); this.click(0.85); } if (item === 'pump') { this.click(0.3, 0.24); this.click(0.48, 0.26); }
  }
  click(delay = 0, v = 0.16) { this.hiss(0.035, 2600, v, { type: 'bandpass', q: 3, delay }); }
  reload(dur) { this.click(0.1); this.click(dur * 0.35); this.click(dur * 0.7, 0.2); this.click(dur * 0.92, 0.24); }
  vomit() { this.tone(0.5, 170, 80, 0.3, { type: 'sawtooth', trem: 23 }); this.hiss(0.5, 900, 0.22, { type: 'bandpass', q: 1.2, end: 350, delay: 0.12 }); this.hiss(0.35, 1500, 0.14, { end: 400, delay: 0.5 }); }
  swing() { this.hiss(0.2, 500, 0.16, { type: 'bandpass', end: 1500, q: 1.4 }); }
  hit(pos) { this.hiss(0.12, 900, 0.4, { end: 180, pos }); this.tone(0.1, 130, 60, 0.35, { pos }); }
  step(surface, loud) { const [f, v] = { wood: [420, 0.2], water: [1200, 0.18], grass: [1500, 0.075], road: [800, 0.1] }[surface]; this.hiss(surface === 'water' ? 0.25 : 0.09, f * (0.85 + Math.random() * 0.3), v * loud, { type: surface === 'grass' ? 'bandpass' : 'lowpass', end: f * 0.5 }); if (surface === 'wood') this.tone(0.07, 110, 70, 0.14 * loud); }
  /** Голос із voices.js: кілька варіантів на вид і настрій, рахуються раз. Далекий голос глухіший. */
  speak(kind, mood, id = 0, vol = 0.5, { pos, range = 48, band = null, delay = 0 } = {}) {
    const c = this.ctx; if (!c || (this.talking ?? 0) > 6) return; if (pos && Math.hypot(pos.x - this.ear.x, pos.z - this.ear.z) > range * 1.6) return;
    const n = mood === 'idle' ? 5 : 4, v = Math.floor(Math.random() * n), key = `${kind}${mood}${v}`; let b = this.voices[key];
    if (!b) { const d = voice(kind, mood, v + 1); b = this.voices[key] = c.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); }
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), k = pos ? Math.min(1, Math.hypot(pos.x - this.ear.x, pos.z - this.ear.z) / range) : 0; s.buffer = b; s.playbackRate.value = 0.93 + ((id * 0.618) % 1) * 0.14; // у кожного свій голос
    f.type = band ? 'bandpass' : 'lowpass'; f.frequency.value = band ?? 7000 - 5600 * k ** 0.6; f.Q.value = band ? 0.8 : 0.4; g.gain.value = vol; s.connect(f).connect(g).connect(this.dest(pos, range)); this.talking = (this.talking ?? 0) + 1; s.onended = () => this.talking--; s.start(c.currentTime + delay); return b.duration;
  }
  growl(pos, angry, kind = 'walker', id = 0) { this.speak(kind, angry ? 'angry' : 'idle', id, angry ? 0.95 : 0.6, { pos, range: kind === 'brute' ? 62 : 48 }); }
  dying(pos, kind = 'walker', id = 0) { this.speak(kind, 'death', id, 0.75, { pos, range: 40 }); }
  /** Крикун кличе решту. */
  scream(pos, id = 0) { this.speak('screamer', 'scream', id, 1.5, { pos, range: 130 }); this.hiss(1.8, 2600, 0.09, { type: 'bandpass', q: 1.2, end: 1500, pos, range: 120 }); }
  /** Щабель драбини під ногою. */
  rung(loud = 1) { this.tone(0.16, 520 + Math.random() * 130, 430, 0.045 * loud, { type: 'triangle' }); this.hiss(0.05, 1900, 0.07 * loud, { type: 'bandpass', q: 2 }); this.tone(0.06, 120, 80, 0.09 * loud); }
  /** Голоси тварин. */
  animal(kind, pos, scared) {
    const o = (r, x = {}) => ({ pos, range: r, ...x });
    if (kind === 'wolf') { if (scared) { this.tone(0.3, 420, 260, 0.3, o(60, { type: 'triangle' })); return; } this.tone(2.4, 290, 430, 0.3, o(120, { type: 'triangle', trem: 5 })); this.tone(1.6, 430, 250, 0.22, o(120, { type: 'triangle', delay: 2.1 })); }
    else if (kind === 'deer') { this.tone(scared ? 0.35 : 0.9, scared ? 380 : 210, scared ? 260 : 150, 0.32, o(80, { type: 'sawtooth', trem: 22 })); }
    else if (kind === 'boar') for (let i = 0; i < (scared ? 2 : 3); i++) { this.tone(0.18, scared ? 330 : 105, scared ? 210 : 75, 0.36, o(50, { type: 'sawtooth', trem: 37, delay: i * 0.27 })); this.hiss(0.16, 500, 0.15, o(50, { type: 'bandpass', delay: i * 0.27 })); }
    else if (kind === 'dog') for (let i = 0; i < (scared ? 2 : 3); i++) { this.tone(0.13, scared ? 760 : 430, scared ? 520 : 230, 0.4, o(75, { type: 'sawtooth', delay: i * 0.31 })); this.hiss(0.09, 1300, 0.25, o(75, { type: 'bandpass', delay: i * 0.31 })); }
    else if (kind === 'bear') { this.tone(scared ? 0.7 : 1.7, scared ? 150 : 95, 58, 0.6, o(100, { type: 'sawtooth', trem: 27 })); this.hiss(1.3, 420, 0.3, o(100, { type: 'bandpass', end: 190 })); }
    else if (kind === 'moose') this.tone(1.2, scared ? 230 : 160, scared ? 150 : 105, 0.42, o(95, { type: 'sawtooth', trem: 12 }));
    else if (kind === 'horse') { this.tone(1.1, scared ? 1050 : 820, 330, 0.26, o(95, { type: 'sawtooth', trem: 15 })); this.hiss(0.4, 900, 0.18, o(60, { type: 'bandpass', delay: 1.1 })); }
    else if (kind === 'fox') for (let i = 0; i < 2; i++) this.tone(0.22, 880, 620, 0.22, o(55, { type: 'sawtooth', trem: 33, delay: i * 0.4 }));
    else if (kind === 'cow') this.tone(1.5, scared ? 190 : 135, scared ? 150 : 108, 0.42, o(90, { type: 'sawtooth', trem: 6 }));
    else if (kind === 'chicken') for (let i = 0; i < (scared ? 6 : 3); i++) this.tone(0.09, scared ? 900 : 560, scared ? 620 : 700, 0.16, o(35, { type: 'square', delay: i * (scared ? 0.11 : 0.22) }));
    else if (scared) this.tone(0.2, 1300, 900, 0.14, o(30));
  }
  bite(pos) { this.tone(0.35, 180, 90, 0.5, { type: 'sawtooth', trem: 40, pos }); this.hiss(0.12, 1800, 0.35, { end: 300, pos }); }
  stone(pos, k) { this.hiss(0.05, 2300, 0.5 * k, { type: 'bandpass', q: 2, pos, range: 45 }); this.tone(0.05, 420, 200, 0.3 * k, { pos, range: 45 }); }
  cough() { for (const d of [0, 0.32]) { this.hiss(0.16, 900, 0.32, { type: 'bandpass', end: 380, delay: d }); this.tone(0.13, 190, 120, 0.2, { type: 'sawtooth', delay: d }); } }
  sizzle(pos) { this.hiss(2.8, 5200, 0.13, { type: 'highpass', pos, range: 25 }); }
  hurt() { this.hiss(0.16, 500, 0.45, { end: 120 }); this.tone(0.25, 190, 110, 0.3, { type: 'triangle' }); }
  use(kind) { if (kind === 'drink') for (let i = 0; i < 4; i++) this.tone(0.12, 220, 330, 0.12, { delay: i * 0.35 }); else if (kind === 'food') for (let i = 0; i < 4; i++) this.hiss(0.08, 1500, 0.12, { type: 'bandpass', delay: i * 0.3 }); else for (let i = 0; i < 3; i++) this.hiss(0.25, 2600, 0.06, { type: 'bandpass', delay: i * 0.5 }); }
  /** Двигун власної машини: оберти ростуть зі швидкістю, кожна «передача» скидає тон. */
  engine(on, speed = 0, gas = 0, type = 'niva') {
    const c = this.ctx; if (!c) return;
    if (!this.eng) { const f = c.createBiquadFilter(), g = c.createGain(), a = c.createOscillator(), b = c.createOscillator(), n = c.createBufferSource(), ng = c.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; n.buffer = this.noise; n.loop = true; ng.gain.value = 0.25; a.connect(f); b.connect(f); n.connect(ng).connect(f); f.connect(g).connect(this.out); a.start(); b.start(); n.start(); this.eng = { f, g, a, b }; }
    const e = this.eng, t = c.currentTime, s = Math.abs(speed), gear = Math.min(3, Math.floor(s / 6.5)), rpm = on ? 0.28 + (s - gear * 6.5) / 6.5 * 0.55 + gear * 0.06 + Math.abs(gas) * 0.12 : 0.15, base = { niva: 62, volga: 54, bus: 48, zhiguli: 60, lanos: 72, pickup: 46, van: 50, zaz: 66 }[type] * (0.6 + rpm * 1.5);
    e.a.frequency.setTargetAtTime(base, t, 0.08); e.b.frequency.setTargetAtTime(base * 0.502, t, 0.08); e.f.frequency.setTargetAtTime(170 + rpm * 520 + Math.abs(gas) * 260, t, 0.08); e.g.gain.setTargetAtTime(on ? 0.075 + Math.abs(gas) * 0.055 : 0, t, on ? 0.12 : 0.25);
  }
  starter() { for (let i = 0; i < 4; i++) this.tone(0.13, 95, 70, 0.22, { type: 'sawtooth', delay: i * 0.14 }); }
  crash(pos, k) { const v = Math.min(0.9, 0.25 + k * 0.05); this.hiss(0.35, 2600, v, { end: 200, pos }); this.tone(0.25, 110, 45, v, { type: 'square', pos }); this.hiss(0.6, 5200, v * 0.35, { type: 'highpass', delay: 0.05, pos }); }
  /** Звук руйнування за матеріалом. */
  break(pos, mat, k = 1) {
    const o = { pos, range: 90 };
    if (mat === 'glass') { for (let i = 0; i < 9; i++) this.tone(0.12 + Math.random() * 0.15, 600 + Math.random() * 300, 500, 0.05 * k, { ...o, delay: i * 0.035 }); this.hiss(0.09, 6500, 0.5 * k, { type: 'highpass', ...o }); for (let i = 0; i < 6; i++) this.hiss(0.05, 4200 + Math.random() * 4000, 0.22 * k, { type: 'bandpass', q: 9, delay: 0.05 + Math.random() * 0.45, ...o }); }
    else if (mat === 'wood') { this.hiss(0.07, 1700, 0.7 * k, { type: 'bandpass', q: 1.6, ...o }); this.tone(0.14, 210, 90, 0.4 * k, { type: 'square', ...o }); for (let i = 0; i < 4; i++) this.hiss(0.05, 900 + Math.random() * 1100, 0.35 * k, { type: 'bandpass', q: 4, delay: 0.05 + Math.random() * 0.35, ...o }); }
    else if (mat === 'metal') { this.hiss(0.25, 3200, 0.5 * k, { type: 'bandpass', q: 5, end: 1400, ...o }); this.tone(0.5, 310, 250, 0.3 * k, { type: 'square', trem: 43, ...o }); for (let i = 1; i < 4; i++) this.tone(0.18, 420 - i * 50, 300, 0.2 * k / i, { type: 'square', delay: i * 0.19, ...o }); }
    else { this.hiss(0.5, 1300, 0.6 * k, { end: 130, ...o }); this.tone(0.35, 85, 38, 0.5 * k, o); if (mat === 'concrete') for (let i = 0; i < 5; i++) this.hiss(0.08, 700 + Math.random() * 700, 0.3 * k, { type: 'bandpass', q: 2, delay: 0.1 + Math.random() * 0.6, ...o }); }
  }
  thud(pos) { this.tone(0.4, 75, 32, 0.8, { pos, range: 110 }); this.hiss(0.7, 900, 0.45, { end: 160, pos, range: 110 }); }
  pop(pos) { this.hiss(0.05, 2400, 0.8, { end: 300, pos }); this.hiss(1.3, 5200, 0.14, { type: 'highpass', end: 2500, delay: 0.04, pos }); }
  horn(pos) { for (const f of [370, 466]) this.tone(0.65, f, f, 0.32, { type: 'square', pos, range: 120 }); }
  door(pos) { this.hiss(0.1, 700, 0.4, { end: 150, pos }); this.click(0.06, 0.2); }
  paper() { for (let i = 0; i < 5; i++) this.hiss(0.09 + Math.random() * 0.08, 2600 + Math.random() * 2200, 0.13, { type: 'bandpass', q: 0.8, delay: i * 0.1 + Math.random() * 0.05 }); }
  /** Передача рації: клацання тангенти й голос крізь вузьку смугу. id: станція, k: чистота. */
  transmit(id, k = 1, vol = 2) {
    if (!this.ctx) return; const v = [0.4, 0.75, 1.1][vol - 1]; this.click(0, 0.16 * v);
    if (id === 'music') return this.song(0.09 * v * k);
    if (id === 'numbers') for (let i = 0; i < 5; i++) this.tone(0.16, [660, 660, 880, 660, 550][i], [660, 660, 880, 660, 550][i], 0.09 * v * k, { delay: 0.25 + i * 0.24 });
    const d = this.speak('man', 'talk', { weather: 1, army: 2, stalkers: 3, rescue: 4, numbers: 5 }[id] ?? 0, 0.55 * v * k, { band: 1350, delay: id === 'numbers' ? 1.6 : 0.25 }) ?? 2; this.hiss(d + 0.4, 2100, 0.05 * v * (1.6 - k), { type: 'bandpass', q: 0.8, end: 1700 }); this.click(d + (id === 'numbers' ? 1.8 : 0.45), 0.16 * v);
  }
  /** Проста мелодія: одна нота за раз, крізь динамік або гармошку. */
  song(v, n = 0, pos = null) {
    const S = [[[0, 1], [3, 1], [7, 1.5], [5, 0.5], [3, 1], [2, 1], [0, 2]], [[7, 0.5], [7, 0.5], [8, 1], [7, 1], [3, 1], [5, 0.5], [3, 0.5], [0, 2]], [[0, 0.5], [2, 0.5], [3, 1], [0, 1], [7, 1], [5, 0.5], [3, 0.5], [2, 2]]][n % 3]; let t = 0.15;
    for (const [k, l] of S) { const f = 392 * 2 ** (k / 12), d = l * 0.42; for (const [q, w] of [[1, 1], [2.003, 0.35], [1.497, 0.18]]) this.tone(d * 1.25, f * q, f * q * 0.998, v * w, { type: 'triangle', delay: t, pos, range: 60 }); this.hiss(d, f * 2, v * 0.1, { type: 'bandpass', q: 3, delay: t, pos, range: 60 }); t += d; }
  }
  /** Тихе шипіння ввімкненої рації. a: p.air або null. */
  air(a) { if (!this.ctx) return; const g = this.radioHum ??= Object.assign(this.loop(1900, 0), {}); g.f.type = 'bandpass'; g.g.gain.setTargetAtTime(a ? [0.004, 0.009, 0.016][a.vol - 1] * (1.35 - a.k) * (a.quiet ? 0.7 : 1) : 0, this.ctx.currentTime, 0.1); }
  ring(pos) { for (let i = 0; i < 9; i++) for (const f of [2050, 2710]) this.tone(0.09, f, f * 0.995, 0.5, { delay: i * 0.055, pos, range: 95, top: 6000 }); }
  wind() { for (let i = 0; i < 7; i++) this.click(i * 0.075, 0.07 + (i % 2) * 0.04); }
  flick() { this.hiss(0.05, 5200, 0.18, { type: 'highpass' }); this.click(0.02, 0.1); }
  pickup() { this.hiss(0.1, 1100, 0.14, { type: 'bandpass', end: 600 }); }
  heart() { this.tone(0.13, 62, 45, 0.5); this.tone(0.13, 55, 40, 0.35, { delay: 0.2 }); }
}
