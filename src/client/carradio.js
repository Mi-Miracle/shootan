import { WAVES, deckOf, radioRange } from '../sim/cabin.js';
import { CABIN } from '../sim/config.js';
import { VEHICLES } from '../sim/vehicles.js';
import { Sound } from './audio.js';
import { TUNE_RATE, onAir, render } from './tunes.js';

/*
 * Автомагнітоли й сигнали всіх авто поблизу. Пісню рахуємо порціями між кадрами, доти чути шум налаштування; готові лежать у пам'яті.
 * Що грає, залежить лише від годинника, тож у всіх гравців те саме.
 */
const MOST = 3, KEEP = 5, TONES = { niva: [392, 0], zaz: [440, 0], uaz: [330, 0], zhiguli: [415, 0], bus: [349, 0], volga: [330, 415], lanos: [392, 494], golf: [415, 523], van: [349, 440], pickup: [311, 392], raptor: [277, 349], raptor2: [185, 233], raptor3: [294, 370] };
const now = () => Date.now() / 1000;
export class CarRadio {
  constructor(sound) { this.sound = sound; this.decks = new Map(); this.horns = new Map(); this.tapes = new Map(); this.job = null; }
  /** Готовий запис пісні або null, доки рахується. */
  tape(id, i) {
    const key = `${id}${i}`, T = this.tapes.get(key); if (T) { this.tapes.delete(key); this.tapes.set(key, T); return T; } if (!this.job) this.job = { key, gen: render(id, i) }; return null;
  }
  cook() {
    if (!this.job) return; const t0 = performance.now(); let s; do s = this.job.gen.next(); while (!s.done && performance.now() - t0 < 5); if (!s.done) return;
    const buf = this.sound.ctx.createBuffer(1, s.value.length, TUNE_RATE); buf.copyToChannel(s.value, 0); this.tapes.set(this.job.key, buf); this.job = null; while (this.tapes.size > KEEP) this.tapes.delete(this.tapes.keys().next().value);
  }
  /** Гучність, бік і глухість: у салоні чисто, надворі крізь кузов лишаються самі баси. */
  place(o, v, range, inside, vol, open) {
    const e = this.sound.ear, dx = v.x - e.x, dz = v.z - e.z, d = Math.hypot(dx, dz), t = this.sound.ctx.currentTime, wall = !inside && d > 3 && this.sound.wall?.({ x: v.x, y: v.y, z: v.z }) ? 1 : 0;
    o.g.gain.setTargetAtTime(inside ? vol : vol * 1.2 * Sound.fall(d, range) * (wall ? 0.6 : 1), t, 0.08); o.f.frequency.setTargetAtTime(inside ? 9000 : Math.max(260, (open ? 6500 : 900) / (1 + d / 45)) * (wall ? 0.4 : 1), t, 0.1); o.p.pan.setTargetAtTime(inside || d < 0.6 ? 0 : 0.85 * (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d, t, 0.08);
  }
  chain() { const c = this.sound.ctx, g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 900; f.connect(g).connect(p).connect(this.sound.out); return { g, f, p }; }
  stop(o) { const t = this.sound.ctx.currentTime; o.g.gain.setTargetAtTime(0, t, 0.04); for (const s of [o.src, o.air, ...(o.osc ?? [])]) s?.stop(t + 0.3); setTimeout(() => o.p.disconnect(), 600); }
  /** inside: номер авто, у салоні якого вухо. on: чи грає гра. */
  update(world, inside, on) {
    const S = this.sound, c = S.ctx; if (!c) return; this.cook(); const e = S.ear, near = [];
    if (on) for (const v of world.vehicles) { const r = radioRange(v), d = Math.hypot(v.x - e.x, v.z - e.z); if (r && (d < r || v.uid === inside)) near.push([v, r, v.uid === inside ? -1 : d / r]); } near.sort((a, b) => a[2] - b[2]); near.length = Math.min(MOST, near.length);
    for (const [uid, o] of this.decks) if (!near.some(([v]) => v.uid === uid)) { this.stop(o); this.decks.delete(uid); }
    for (const [v, range] of near) {
      const r = deckOf(v), id = WAVES[r.st].id, air = onAir(id, now()), key = air ? `${id}${air.i}` : id; let o = this.decks.get(v.uid);
      if (!o) { this.decks.set(v.uid, (o = this.chain())); o.air = c.createBufferSource(); o.air.buffer = S.noise; o.air.loop = true; o.hiss = c.createGain(); o.hiss.gain.value = 0; o.air.connect(o.hiss).connect(o.f); o.air.start(); }
      if (o.key !== key) { o.src?.stop(c.currentTime + 0.02); o.src = null; o.key = key; } const buf = air && !o.src ? this.tape(id, air.i) : null;
      if (buf) { o.src = c.createBufferSource(); o.src.buffer = buf; o.src.connect(o.f); o.src.start(0, Math.min(buf.duration - 0.05, air.at)); } o.hiss.gain.setTargetAtTime(o.src ? 0.004 : air ? 0.09 : 0.02, c.currentTime, 0.05);
      this.place(o, v, range, v.uid === inside, 0.05 + 0.5 * (r.vol / 10) ** 1.5, range > (CABIN.near + r.vol * CABIN.loud) * 0.9);
    }
    // Сигнали: тон тримається, доки натиснуто
    for (const v of world.vehicles) { const go = on && v.horn && Math.hypot(v.x - e.x, v.z - e.z) < 260; let o = this.horns.get(v.uid); if (!go) { if (o) { this.stop(o); this.horns.delete(v.uid); } continue; }
      if (!o) { this.horns.set(v.uid, (o = this.chain())); o.osc = (TONES[v.type] ?? [370, 466]).filter(Boolean).flatMap((f) => [f, f * 1.007]).map((f) => { const q = c.createOscillator(), g = c.createGain(); q.type = VEHICLES[v.type].mass > 1900 ? 'sawtooth' : 'square'; q.frequency.setValueAtTime(f * 0.94, c.currentTime); q.frequency.setTargetAtTime(f, c.currentTime, 0.02); g.gain.value = 0.3; q.connect(g).connect(o.f); q.start(); return q; }); }
      this.place(o, v, 260, v.uid === inside, 0.32, true); if (v.uid === inside) o.f.frequency.setTargetAtTime(2200, c.currentTime, 0.02); }
    for (const uid of this.horns.keys()) if (!world.vehicles.some((v) => v.uid === uid)) { this.stop(this.horns.get(uid)); this.horns.delete(uid); }
  }
  /** Що написати на екрані магнітоли. */
  static label(v) { const r = deckOf(v), w = WAVES[r.st], a = onAir(w.id, now()); return { freq: (w.f / 10).toFixed(1).replace('.', ','), station: w.name, song: a ? `${a.song.name}, ${a.song.by}` : 'Новини, погода, попередження', on: r.on && v.att.battery !== null, vol: r.vol, st: r.st }; }
}
