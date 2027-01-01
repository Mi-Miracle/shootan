/*
 * Голос гелікоптера: хлопки лопатей (кільце з восьми ударів, швидкість іде за обертами), свист турбіни й шум повітря. Чути на RANGE метрів: здалеку лишається глухе гупання.
 */
import { RIDES } from '../sim/rides.js';
const HZ = 22050, BEAT = 24, RANGE = 1100; // BEAT: ударів за секунду на повних обертах
/** Вісім ударів лопатей у кільці. Без браузера. */
export function chop(seed = 7) {
  const per = Math.round(HZ / BEAT), n = per * 8, y = new Float32Array(n); let s = seed, lp = 0, top = 0; const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
  for (let k = 0; k < 8; k++) { const amp = 0.86 + rnd() * 0.28, len = per * 2; for (let i = 0; i < len; i++) { const t = i / HZ, a = Math.min(1, t * 260); lp += (rnd() * 2 - 1 - lp) * 0.22; y[(k * per + i) % n] += amp * a * (Math.exp(-t * 52) * Math.sin(2 * Math.PI * (78 - t * 300) * t) + 0.5 * Math.exp(-t * 90) * Math.sin(2 * Math.PI * 161 * t) + lp * (0.9 * Math.exp(-t * 60) + 0.16)); } }
  for (const v of y) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) y[i] *= 0.9 / top; return y;
}
export class Rotors {
  constructor(sound) { this.sound = sound; this.on = new Map(); this.n = 0; }
  make() {
    const S = this.sound, c = S.ctx, g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(), b = (this.tape ??= (() => { const d = chop(), q = c.createBuffer(1, d.length, HZ); q.copyToChannel(d, 0); return q; })()), s = c.createBufferSource(), w = [1, 1.498].map((k) => { const o = c.createOscillator(), a = c.createGain(); o.type = 'triangle'; a.gain.value = 0; o.connect(a).connect(f); o.start(); return [o, a, k]; });
    g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 800; f.Q.value = 0.5; s.buffer = b; s.loop = true; s.connect(f); s.start(); f.connect(g).connect(p).connect(S.buses.cars.in); return { g, f, p, s, w };
  }
  /** mine: машина гравця, inside: вухо в кабіні, ear: де камера. */
  update(world, mine, inside, ear, on) {
    if (!this.sound.ctx) return; this.n++; const c = this.sound.ctx, t = c.currentTime, yaw = this.sound.ear.yaw;
    if (on) for (const r of world.rides) {
      if (!RIDES[r.kind].air || !(r.rpm > 0.04)) continue; const dx = r.x - ear.x, dz = r.z - ear.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, r.y + 2 - ear.y); if (d > RANGE) continue; let o = this.on.get(r.uid); if (!o) this.on.set(r.uid, (o = this.make())); o.seen = this.n; const k = r.rpm, own = r === mine, near = own && inside, fall = this.sound.constructor.fall(d, RANGE), load = 0.75 + Math.min(0.5, Math.abs(r.coll ?? 0.5) * 0.4) + Math.min(0.25, Math.hypot(r.vx ?? 0, r.vz ?? 0) / 160);
      const big = r.kind !== 'heli', huge = r.kind === 'hauler', quick = r.kind === 'gunship' ? 1.16 : 1; o.s.playbackRate.setTargetAtTime(Math.max(0.1, k * (huge ? 0.6 : big ? 0.74 * quick : 1)), t, 0.08); o.g.gain.setTargetAtTime((near ? 0.34 : own ? 0.5 : 0.95 * fall) * k * load * (huge ? 1.45 : big ? 1.25 : 1), t, 0.1); o.f.frequency.setTargetAtTime(near ? 620 : Math.max(150, 3400 / (1 + d / 70)), t, 0.12); o.p.pan.setTargetAtTime(near || flat < 2 ? 0 : 0.8 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / flat, t, 0.1);
      for (const [q, a, m] of o.w) { q.frequency.setTargetAtTime((240 + 1900 * m * k ** 0.8) * (huge ? 0.66 : big ? 0.8 : 1), t, 0.2); a.gain.setTargetAtTime(r.on || k > 0.5 ? (near ? 0.05 : 0.035) * k / m : 0, t, 0.2); }
    }
    for (const [id, o] of this.on) if (o.seen !== this.n) { o.g.gain.setTargetAtTime(0, t, 0.15); for (const s of [o.s, ...o.w.map((q) => q[0])]) s.stop(t + 1); setTimeout(() => o.p.disconnect(), 1200); this.on.delete(id); }
  }
}
