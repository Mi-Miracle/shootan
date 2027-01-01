import { revs, running } from '../sim/cabin.js';

/*
 * Голоси двигунів. Кожен складають два шари: пульс вихлопу (pulse: спалахи циліндрів у трубі, рахує код, тому в кожного авто свій такт) і справжній запис двигуна (petrol або diesel із samples.js).
 * Обидва йдуть зі швидкістю обертів; газ відкриває верхи. MOTORS: cyl циліндрів, red найбільші оберти за хвилину, base запис, pipe тон труби в Гц, rough нерівність такту, gain гучність, rec частка запису, turbo свист турбіни.
 * Нове авто потребує запису.
 */
export const MOTORS = {
  zaz: { cyl: 4, red: 4600, pipe: 210, rough: 0.5, gain: 0.9, rec: 0.35, uneven: 0.22 }, niva: { cyl: 4, red: 5400, pipe: 165, rough: 0.28, gain: 0.95, rec: 0.6 }, zhiguli: { cyl: 4, red: 5800, pipe: 178, rough: 0.24, gain: 0.9, rec: 0.6 }, volga: { cyl: 4, red: 4700, pipe: 128, rough: 0.2, gain: 0.85, rec: 0.6 },
  uaz: { cyl: 4, red: 4200, pipe: 120, rough: 0.4, gain: 1.05, rec: 0.55 }, bus: { cyl: 4, red: 4200, pipe: 132, rough: 0.42, gain: 1.05, rec: 0.5 }, lanos: { cyl: 4, red: 6000, pipe: 198, rough: 0.12, gain: 0.75, rec: 0.55 }, golf: { cyl: 4, red: 6500, pipe: 186, rough: 0.1, gain: 0.8, rec: 0.6 },
  pickup: { cyl: 4, red: 4300, pipe: 118, rough: 0.35, gain: 1, rec: 0.55, base: 'diesel', turbo: 0.3 }, van: { cyl: 4, red: 4300, pipe: 126, rough: 0.32, gain: 0.95, rec: 0.6, base: 'diesel', turbo: 0.35 }, coach: { cyl: 4, red: 3300, pipe: 96, rough: 0.34, gain: 1.1, rec: 0.75, base: 'diesel', turbo: 0.4 }, truck: { cyl: 6, red: 2500, pipe: 74, rough: 0.3, gain: 1.3, rec: 0.85, base: 'diesel', turbo: 0.9 }, chumak: { cyl: 8, red: 2400, pipe: 68, rough: 0.26, gain: 1.35, rec: 0.85, base: 'diesel', turbo: 1 },
  apc: { cyl: 8, red: 2600, pipe: 62, rough: 0.28, gain: 1.4, rec: 0.85, base: 'diesel', turbo: 1 }, apclab: { cyl: 6, red: 2500, pipe: 70, rough: 0.22, gain: 1.25, rec: 0.85, base: 'diesel', turbo: 0.9 },
  raptor: { cyl: 6, red: 5600, pipe: 104, rough: 0.16, gain: 1.05, rec: 0.55, turbo: 0.35 }, raptor2: { cyl: 8, red: 6000, pipe: 88, rough: 0.3, gain: 1.15, rec: 0.5, uneven: 0.3, turbo: 0.6 }, raptor3: { cyl: 8, red: 7200, pipe: 122, rough: 0.2, gain: 1.15, rec: 0.45, uneven: 0.2, pops: true }, rhino: { cyl: 8, red: 3900, pipe: 80, rough: 0.3, gain: 1.25, rec: 0.7, base: 'diesel', turbo: 0.75 }, nomad: { cyl: 6, red: 4400, pipe: 98, rough: 0.24, gain: 1.05, rec: 0.6, base: 'diesel', turbo: 0.55 }, dune: { cyl: 6, red: 7600, pipe: 134, rough: 0.24, gain: 1.2, rec: 0.42, turbo: 0.7, pops: true },
  hybrid: { electric: true, gain: 0.5 }, moto: { cyl: 1, red: 6400, pipe: 240, rough: 0.3, gain: 0.85, rec: 0.12 }, motorboat: { cyl: 2, red: 5200, pipe: 170, rough: 0.35, gain: 0.95, rec: 0.25 },
};
const REF = 1500, CYCLES = 8, HZ = 22050, mod = (a, n) => ((a % n) + n) % n;
/** Вісім робочих циклів двигуна на 1500 об/хв, що замикаються в кільце. */
export function pulse(type) {
  const M = MOTORS[type], n = Math.round(HZ * 120 / REF) * CYCLES, y = new Float32Array(n), per = n / CYCLES / M.cyl; let s = 0; for (const c of type) s = (s * 31 + c.charCodeAt(0)) | 0; const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
  const own = Array.from({ length: M.cyl }, () => [1 + (rnd() - 0.5) * M.rough * 1.4, 1 + (rnd() - 0.5) * 0.1]);
  for (let k = 0; k < CYCLES * M.cyl; k++) {
    const [amp, tune] = own[k % M.cyl], off = (k % 2 ? M.uneven ?? 0 : 0) * per * 0.5, at = Math.round(k * per + off + (rnd() - 0.5) * M.rough * per * 0.05), a = amp * (1 + (rnd() - 0.5) * M.rough * 0.8), f = M.pipe * tune, len = Math.min(n, Math.round(HZ * 0.11)); let lp = 0;
    for (let i = 0; i < len; i++) { const t = i / HZ, w = Math.PI * 2 * t; lp += (rnd() * 2 - 1 - lp) * 0.4; y[mod(at + i, n)] += a * (Math.exp(-t * 46) * Math.sin(w * f) + 0.55 * Math.exp(-t * 85) * Math.sin(w * f * 2.36 + 0.4) + 0.28 * Math.exp(-t * 150) * Math.sin(w * f * 5.1) + Math.exp(-t * 120) * lp * (0.5 + M.rough)); }
  }
  let mean = 0, top = 0; for (const v of y) mean += v / n; for (let i = 0; i < n; i++) { y[i] = Math.tanh((y[i] - mean) * 1.3); top = Math.max(top, Math.abs(y[i])); } for (let i = 0; i < n; i++) y[i] *= 0.9 / top; return y;
}
/** Обертів за хвилину з частки 0..1. */
export const rpmFor = (type, k) => Math.max(['truck', 'chumak', 'apc', 'apclab'].includes(type) ? 620 : 780, MOTORS[type].red * k);
const BASE = { petrol: 43, diesel: 60 }; // скільки спалахів за секунду в самому записі

export class Motors {
  constructor(sound) { this.sound = sound; this.on = new Map(); this.tapes = {}; }
  make(type) {
    const S = this.sound, c = S.ctx, M = MOTORS[type], g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(), o = { type, g, f, p, src: [], t: 0 }; g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 500; f.connect(g).connect(p).connect(S.buses.cars.in);
    if (M.electric) { o.whine = [1, 2.01, 5.4].map((k, i) => { const q = c.createOscillator(), a = c.createGain(); q.type = i ? 'sine' : 'triangle'; a.gain.value = [0.5, 0.22, 0.07][i]; q.connect(a).connect(f); q.start(); o.src.push(q); return [q, k]; }); return o; }
    const tape = (this.tapes[type] ??= (() => { const d = pulse(type), b = c.createBuffer(1, d.length, HZ); b.copyToChannel(d, 0); return b; })()), add = (b, v) => { const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.loop = true; a.gain.value = v; s.connect(a).connect(f); s.start(0, Math.random() * b.duration); o.src.push(s); return s; };
    o.pulse = add(tape, 0.75); this.tapeOf(o, M, add); if (M.turbo) { const q = c.createOscillator(), a = c.createGain(); a.gain.value = 0; q.connect(a).connect(g); q.start(); o.src.push(q); o.turbo = [q, a]; } o.add = add; return o;
  }
  tapeOf(o, M, add) { const b = this.sound.samples.buf[M.base ?? 'petrol']; if (b) o.rec = add(b, M.rec); }
  stop(o) { const t = this.sound.ctx.currentTime; o.g.gain.setTargetAtTime(0, t, 0.09); for (const s of o.src) s.stop(t + 0.6); setTimeout(() => o.p.disconnect(), 800); }
  /** k: оберти 0..1, gas -1..1, speed м/с; pos: null у салоні. */
  tune(id, type, k, gas, speed, pos) {
    let o = this.on.get(id); if (o && o.type !== type) { this.stop(o); o = null; } if (!o) this.on.set(id, (o = this.make(type))); o.seen = this.tick; const S = this.sound, c = S.ctx, t = c.currentTime, M = MOTORS[type], pull = Math.abs(gas ?? 0);
    if (!M.electric && !o.rec) this.tapeOf(o, M, o.add);
    if (M.electric) { const v = Math.abs(speed), h = 92 + v * 31; for (const [q, m] of o.whine) q.frequency.setTargetAtTime(h * m, t, 0.07); }
    else { const r = rpmFor(type, k), fire = r / 120 * M.cyl; o.pulse.playbackRate.setTargetAtTime(r / REF, t, 0.05); o.rec?.playbackRate.setTargetAtTime(Math.min(3.6, Math.max(0.45, fire / BASE[M.base ?? 'petrol'])), t, 0.05); if (o.turbo) { o.turbo[0].frequency.setTargetAtTime(2100 + k * 5200, t, 0.25); o.turbo[1].gain.setTargetAtTime(M.turbo * k * (0.2 + pull * 0.8) * 0.035, t, 0.3); } if (M.pops && o.pull > 0.5 && pull < 0.1 && k > 0.5) o.pop = 0.7; o.pull = pull; if (o.pop > 0 && Math.random() < 0.18) { o.pop -= 0.12; S.hiss(0.05, 900, 0.4, { end: 200, pos: pos ?? undefined, range: 120 }); } }
    const open = M.electric ? 2600 : 420 + k * 1500 + pull * 1700, loud = M.gain * (M.electric ? 0.03 + Math.min(1, Math.abs(speed) / 20) * 0.05 + pull * 0.04 : 0.05 + k * 0.045 + pull * 0.05);
    if (!pos) { o.g.gain.setTargetAtTime(loud, t, 0.07); o.f.frequency.setTargetAtTime(open * 0.72, t, 0.06); o.p.pan.setTargetAtTime(0, t, 0.05); return; }
    const e = S.ear, dx = pos.x - e.x, dz = pos.z - e.z, d = Math.hypot(dx, dz), wall = d > 3 && S.wall?.(pos) ? 1 : 0, range = M.electric ? 28 : 150; o.g.gain.setTargetAtTime(loud * 1.5 * S.constructor.fall(d, range) * (wall ? 0.5 : 1), t, 0.08); o.f.frequency.setTargetAtTime(Math.max(200, open * 1.5 / (1 + d / 40)) * (wall ? 0.45 : 1), t, 0.1); o.p.pan.setTargetAtTime(d < 0.6 ? 0 : 0.85 * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d, t, 0.08);
  }
  /** Раз на кадр. mine: авто, у салоні якого вухо; ride: мотоцикл чи човен під гравцем { kind, k, gas, speed }. */
  update(world, mine, ride, on) {
    if (!this.sound.ctx) return; this.tick = (this.tick ?? 0) + 1; const e = this.sound.ear;
    if (on) {
      const near = world.vehicles.filter(running).map((v) => [v, v === mine ? 0 : Math.hypot(v.x - e.x, v.z - e.z)]).filter((q) => q[1] < 150).sort((a, b) => a[1] - b[1]).slice(0, 5); for (const [v] of near) this.tune(v.uid, v.type, revs(v).rpm, v.throttle, v.speed, v === mine ? null : { x: v.x, y: v.y + 0.8, z: v.z });
      if (ride && MOTORS[ride.kind]) this.tune('ride', ride.kind, ride.k, ride.gas, ride.speed, null);
      let n = 0; for (const r of world.rides) if (r.on && MOTORS[r.kind] && r.uid !== ride?.uid && Math.hypot(r.x - e.x, r.z - e.z) < 120 && n++ < 3) this.tune(`r${r.uid}`, r.kind, 0.18 + Math.abs(r.v ?? 0) / 40, 0.3, r.v ?? 0, { x: r.x, y: r.y + 0.5, z: r.z });
    }
    for (const [id, o] of this.on) if (o.seen !== this.tick) { this.stop(o); this.on.delete(id); }
  }
}
