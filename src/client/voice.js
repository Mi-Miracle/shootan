import { DOWN, FRAME, MARK, NEAR, RADIO, RATE, UP, BYTES, loudness, squeeze, unfold, numOf } from '../net/voice.js';
import { VOICE } from '../sim/config.js';
import { Sound } from './audio.js';

/*
 * Голос онлайн: мікрофон → шматки по 40 мс → сервер; чужі шматки → динаміки з гучністю за відстанню або крізь «рацію».
 * Режим opts.voice: 'hold' (чути, поки клавішу затиснуто), 'open' (мікрофон слухає весь час), 'off'. Коротке натискання клавіші голосу міняє hold і open. Рація завжди лише поки тримаєш.
 * Мікрофон браузер дає лише на https або localhost: на звичайній http-адресі друг чує всіх, але сам не говорить.
 */
const TAP = 'registerProcessor("tap", class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(1024); this.n = 0; } process(i) { const c = i[0][0]; if (c) for (let k = 0; k < c.length; k++) { this.b[this.n++] = c[k]; if (this.n === 1024) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; } });';
export class Voice {
  constructor(sound, say) { this.sound = sound; this.say = say; this.mode = 'hold'; this.volume = 1; this.keys = { near: false, radio: false }; this.state = 'none'; this.at = 0; this.onMode = null; this.lines = new Map(); this.seq = 0; this.code = { v: 0, i: 0 }; this.level = 0; this.hang = 0; this.on = 0; this.box = new Float32Array(FRAME); this.n = 0; this.pos = 0; this.sum = 0; this.cnt = 0; }
  get allowed() { return !!navigator.mediaDevices?.getUserMedia; }
  /** Просить мікрофон. Перший раз браузер питає дозволу. */
  async open() {
    if (this.state !== 'none' && this.state !== 'denied') return; if (!this.allowed) { this.state = 'http'; return; } this.state = 'asking';
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); const c = (this.mic = new AudioContext()), url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); await c.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      const src = c.createMediaStreamSource(this.stream), node = new AudioWorkletNode(c, 'tap', { numberOfOutputs: 0 }); src.connect(node); node.port.onmessage = (e) => this.take(e.data, c.sampleRate); this.stream.getAudioTracks()[0].onended = () => { this.close(); }; this.state = 'ready';
    } catch (e) { this.close(); this.state = e.name === 'NotFoundError' ? 'none!' : 'denied'; }
  }
  close() { for (const t of this.stream?.getTracks() ?? []) t.stop(); this.mic?.close().catch(() => {}); this.mic = this.stream = null; this.state = 'none'; }
  why() { return { http: 'Мікрофон працює лише за адресою https. Попроси в того, хто тримає сервер, інтернет-адресу (trycloudflare)', denied: 'Браузер не дає мікрофон: дозволь його біля рядка адреси', 'none!': 'Мікрофона не знайдено', asking: 'Чекаю на дозвіл браузера' }[this.state] ?? null; }
  /** Клавіша голосу. what: near | radio. */
  key(what, down, me) {
    if (!down) { const tap = this.keys[what] && what === 'near' && performance.now() - this.at < VOICE.tap; if (what === 'radio' && this.keys.radio) this.sound.peep(false); this.keys[what] = false; if (tap) this.toggle(); return; } if (what === 'near' && this.mode === 'off') { this.say('Голос вимкнено в меню'); return; } if (what === 'radio' && !me.air) { this.say('Спершу ввімкни рацію у її вікні'); return; }
    if (what === 'radio' && !this.keys.radio) this.sound.peep(true); this.at = performance.now(); this.keys[what] = true; if (this.state !== 'ready') { this.open().then(() => { const w = this.why(); if (w) this.say(w); }); } else if (this.mic.state === 'suspended') this.mic.resume();
  }
  toggle() { this.mode = this.mode === 'open' ? 'hold' : 'open'; this.hang = 0; this.onMode?.(this.mode); this.sound.click(0, 0.12); this.say(this.mode === 'open' ? 'Мікрофон слухає весь час' : 'Мікрофон лише поки тримаєш клавішу'); }
  release() { if (this.keys.radio) this.sound.peep(false); this.keys.near = this.keys.radio = false; }
  /** Звук із мікрофона: середнє до 16 кГц, шматок за шматком. */
  take(b, rate) {
    const step = rate / RATE; for (let i = 0; i < b.length; i++) { this.sum += b[i]; this.cnt++; if (++this.pos < step) continue; this.pos -= step; this.box[this.n++] = this.sum / this.cnt; this.sum = this.cnt = 0; if (this.n === FRAME) { this.n = 0; this.frame(this.box); } }
  }
  frame(pcm) {
    const l = loudness(pcm); this.level = l; this.hang = l > VOICE.gate ? 12 : this.hang - 1; const me = this.me, near = this.keys.near || (this.mode === 'open' && this.hang > 0), radio = this.keys.radio && !!me?.air; if (!this.send || !me?.alive || (!near && !radio)) { this.on = 0; return; }
    const o = new Uint8Array(UP + BYTES); o[0] = MARK; o[1] = NEAR | (radio ? RADIO : 0); this.seq = this.seq + 1 & 65535; o[2] = this.seq & 255; o[3] = this.seq >> 8; squeeze(pcm, this.code, o, UP); this.send(o); this.on = radio ? 2 : 1;
  }

  // ---------- чужі голоси ----------
  line(id, how) {
    const c = this.sound.ctx, key = `${id}/${how === NEAR ? 'near' : 'radio'}`; let L = this.lines.get(key); if (L) return L; const g = c.createGain(), p = c.createStereoPanner(), lo = c.createBiquadFilter(), into = c.createGain(); g.gain.value = 0; lo.type = 'lowpass'; lo.frequency.value = 7000; L = { id, how, g, p, lo, into, next: 0, last: 0, heard: 0 };
    if (how === NEAR) into.connect(lo); else { const hi = c.createBiquadFilter(), bite = c.createWaveShaper(), curve = new Float32Array(257); for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i / 128 - 1) * 2.6) * 0.62; bite.curve = curve; hi.type = 'highpass'; hi.frequency.value = 420; lo.frequency.value = 2700; into.connect(hi).connect(bite).connect(lo); L.hiss = c.createGain(); L.hiss.gain.value = 0; L.air = c.createBufferSource(); L.air.buffer = this.sound.noise; L.air.loop = true; L.air.connect(L.hiss).connect(hi); L.air.start(); }
    lo.connect(g).connect(p).connect(this.sound.out); this.lines.set(key, L); return L;
  }
  receive(data) {
    const b = new Uint8Array(data), c = this.sound.ctx; if (!c || b.length !== DOWN + BYTES || b[0] !== MARK) return; const id = b[4] | b[5] << 8, L = this.line(id, b[1]), now = c.currentTime, seq = b[2] | b[3] << 8; if (L.heard && now - L.heard < 1 && (seq - L.seq & 65535) > 32768) return;
    const fresh = L.next < now + 0.01; if (fresh) L.next = now + VOICE.lag; else if (L.next > now + 0.7) return; L.seq = seq; L.how = b[1]; L.k = b[6] / 255; L.via = b[7] | b[8] << 8; L.heard = now;
    const x = unfold(b, DOWN), n = Math.round(c.sampleRate * FRAME / RATE), buf = c.createBuffer(1, n, c.sampleRate), o = buf.getChannelData(0), s = FRAME / n; if (fresh) L.last = 0; for (let i = 0; i < n; i++) { const q = i * s, j = Math.floor(q), a = j ? x[j - 1] : L.last; o[i] = a + (x[j] - a) * (q - j); } L.last = x[FRAME - 1];
    const src = c.createBufferSource(); src.buffer = buf; src.connect(L.into); src.start(L.next); L.next += n / c.sampleRate;
  }
  /** Кадр: гучність за відстанню, стіни, бік. Повертає, хто зараз говорить: [{ name, radio }]. */
  update(world, me, who) {
    this.me = me; const c = this.sound.ctx, out = []; if (!c) return out; const e = this.sound.ear, now = c.currentTime, name = (id) => who.find((q) => numOf(q.id) === id)?.name ?? 'Хтось', at = (id) => { for (const p of world.players.values()) if (p !== me && numOf(p.id) === id && p.x !== undefined) return p; return null; };
    for (const [key, L] of this.lines) {
      const live = L.next > now, near = L.how === NEAR; if (!live && now - L.heard > 1.2) { L.air?.stop(); L.p.disconnect(); this.lines.delete(key); continue; } if (live && L.heard) out.push({ name: name(L.id), radio: !near });
      const src = near ? at(L.id) : L.how === RADIO ? null : at(L.via); let v = this.volume * (near ? 1.5 : 1.15), pan = 0, top = near ? 7000 : 2700; if (src) { const dx = src.x - e.x, dz = src.z - e.z, d = Math.hypot(dx, dz), wall = d > 2 && this.sound.wall?.({ x: src.x, y: src.y, z: src.z }), shut = near && (src.vehicle ?? null) !== (me.vehicle ?? null); v *= Sound.fall(d, near ? VOICE.near : VOICE.over) * (wall ? 0.5 : 1) * (shut ? 0.55 : 1); top *= (wall || shut ? 0.2 : 1) / (1 + d / 60); pan = d < 0.6 ? 0 : 0.85 * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d; } else if (near || L.how !== RADIO) v = 0; else v *= [0.45, 0.8, 1.2][(me.air?.vol ?? 2) - 1];
      // Писк на початку й наприкінці розмови. Чверть секунди тиші ще не кінець: то могла затнутися мережа
      if (!near) { if (live && !L.talk) { L.talk = true; this.sound.peep(true, 0.1 * v); } else if (L.talk && now - L.next > 0.25) { L.talk = false; this.sound.peep(false, 0.1 * v); } }
      L.g.gain.setTargetAtTime(live ? v : 0, now, 0.04); L.lo.frequency.setTargetAtTime(Math.max(420, top), now, 0.08); L.p.pan.setTargetAtTime(pan, now, 0.06); L.hiss?.gain.setTargetAtTime(live ? 0.02 + (1 - L.k) * 0.32 : 0, now, 0.03);
    } return out;
  }
}
