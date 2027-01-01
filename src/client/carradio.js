import { WAVES, deckOf, onTape, radioRange, srcOf } from '../sim/cabin.js';
import { CABIN } from '../sim/config.js';
import { VEHICLES, live } from '../sim/vehicles.js';
import { Sound } from './audio.js';
import { MEDIA, askMedia, standBy, titleOf } from './media.js';
import { at as here, serverAt } from './net.js';
import { streamOf } from './openmusic.js';
import { TUBE, hasPage, tubeWord } from './tube.js';
import { SONGS, TUNE_RATE, onAir, render } from './tunes.js';

/*
 * Автомагнітоли й сигнали всіх авто поблизу. Пісні рахує tunes.worker.js ще в меню (warm), справжні станції весь час тримає сервер (standBy), а в авто гравця запис чи потік грає й тоді, коли магнітолу вимкнено, лише без звуку (idle). Тож кнопка тільки вмикає й вимикає звук.
 * Що грає, залежить лише від годинника, тож у всіх гравців те саме. Теку й справжні станції (media.js) грає звичайний <audio>, пропущений крізь той самий кузов.
 */
const WAIL = 420, MOST = 3, KEEP = 10, NEAR = 12, RETRY = 3000, TONES = { niva: [392, 0], zaz: [440, 0], uaz: [330, 0], zhiguli: [415, 0], bus: [349, 0], volga: [330, 415], lanos: [392, 494], golf: [415, 523], van: [349, 440], pickup: [311, 392], raptor: [277, 349], raptor2: [185, 233], raptor3: [294, 370], rhino: [165, 208], nomad: [233, 294], dune: [349, 415], coach: [262, 330], hybrid: [440, 554], truck: [147, 185], chumak: [139, 175], apc: [131, 165], apclab: [156, 196] };
/** Яким доходить до вуха звук із салону: k гучність 0..1, cut до якої частоти чути, pan бік. ear: { x, z, yaw }, wall: чи є між ними стіна. */
export function heard(ear, v, range, inside, open, wall = false) {
  const dx = v.x - ear.x, dz = v.z - ear.z, d = Math.hypot(dx, dz); if (inside) return { k: 1, cut: 9000, pan: 0 };
  return { k: Sound.fall(d, range) * (wall ? 0.6 : 1), cut: Math.max(260, (open ? 6500 : 900) / (1 + d / 45)) * (wall ? 0.4 : 1), pan: d < 0.6 ? 0 : 0.85 * (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d };
}
const now = () => Date.now() / 1000, mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, DECKS = new Map(); // DECKS: чи справді звучить кожне авто поблизу
export class CarRadio {
  constructor(sound) { this.sound = sound; this.decks = new Map(); this.horns = new Map(); this.wails = new Map(); this.tapes = new Map(); this.job = null; this.asked = new Set(); this.warmIn = 0; try { this.worker = Object.assign(new Worker(new URL('./tunes.worker.js', import.meta.url), { type: 'module' }), { onmessage: ({ data: { key, pcm } }) => { this.asked.delete(key); this.keep(key, pcm); }, onerror: () => { this.worker = null; this.asked.clear(); } }); } catch { this.worker = null; } }
  /** Готовий запис пісні або null, доки рахується. */
  tape(id, i) {
    const key = `${id}${i}`, T = this.tapes.get(key); if (T) { this.tapes.delete(key); this.tapes.set(key, T); return T; } if (this.worker) { if (!this.asked.has(key)) { this.asked.add(key); this.worker.postMessage({ key, id, i }); } } else if (!this.job) this.job = { key, gen: render(id, i) }; return null;
  }
  /** Авто гравця: те, у якому він сидить, або найближче з живим акумулятором. */
  own(world, inside) { const e = this.sound.ear ?? { x: 1e9, z: 1e9 }; let best = null, far = NEAR; for (const v of world.vehicles) { if (!live(v)) continue; const d = v.uid === inside ? -1 : Math.hypot(v.x - e.x, v.z - e.z); if (d < far) { far = d; best = v; } } return best; }
  /** Рахуємо, що зараз грає на кожній хвилі, спершу на вибраній, а тоді наступні пісні. mode: які справжні станції тримати напоготові. */
  warm(v, dt) {
    if ((this.warmIn -= dt) > 0) return; this.warmIn = 0.3; const r = v && deckOf(v); standBy(this.mode ?? 'all', r && srcOf(r) === 'net' ? r.net ?? 0 : null); if (!this.worker || this.asked.size) return; const st = r && WAVES[r.st].id, ids = Object.keys(SONGS).sort((a, b) => (b === st) - (a === st));
    for (const ahead of [0, 40]) for (const id of ids) { const a = onAir(id, now() + ahead); if (a && !this.tapes.has(`${id}${a.i}`)) { this.tape(id, a.i); return; } }
  }
  keep(key, pcm) { const buf = new AudioBuffer({ numberOfChannels: 1, length: pcm.length, sampleRate: TUNE_RATE }); buf.copyToChannel(pcm, 0); this.tapes.set(key, buf); while (this.tapes.size > KEEP) this.tapes.delete(this.tapes.keys().next().value); }
  cook() {
    if (!this.job) return; const t0 = performance.now(); let s; do s = this.job.gen.next(); while (!s.done && performance.now() - t0 < 5); if (!s.done) return;
    this.keep(this.job.key, s.value); this.job = null;
  }
  hear(v, range, inside, open) { const S = this.sound, e = S.ear ?? v, d = Math.hypot(v.x - e.x, v.z - e.z); return heard(e, v, range, inside, open, !inside && d > 3 && !!S.wall?.({ x: v.x, y: v.y, z: v.z })); }
  /** Гучність, бік і глухість: у салоні чисто, надворі крізь кузов лишаються самі баси. */
  place(o, v, range, inside, vol, open) {
    const t = this.sound.ctx.currentTime, h = this.hear(v, range, inside, open);
    o.g.gain.setTargetAtTime(vol * h.k * (inside ? 1 : 1.2), t, 0.08); o.f.frequency.setTargetAtTime(h.cut, t, 0.1); o.p.pan.setTargetAtTime(h.pan, t, 0.08);
  }
  /** Запис із теки або потік станції. Файл тримаємо в ногу з рештою: розійшлося більш як на дві секунди, підганяємо. */
  file(o, url, at) {
    if (o.url !== url) { this.unplug(o); const el = Object.assign(document.createElement('video'), { playsInline: true }), g = this.sound.ctx.createGain(), src = this.sound.ctx.createMediaElementSource(el); g.gain.value = 0.75; src.connect(g).connect(o.f); Object.assign(o, { url, el, g2: g, bad: 0, sought: performance.now() }); if (serverAt()) el.crossOrigin = 'anonymous'; el.src = here(url); el.preload = 'auto'; const go = () => el.play().catch(() => {}); el.onloadedmetadata = () => { if (at !== null && Number.isFinite(o.want) && (o.want > 6 || !url.startsWith('/open/'))) el.currentTime = Math.min(o.want, el.duration || 0); go(); }; el.onerror = () => { o.bad = performance.now(); }; go(); }
    const el = o.el; o.want = at; if (o.bad && performance.now() - o.bad > RETRY) { o.url = null; return false; }
    if (el.paused && !el.ended && !o.bad && performance.now() - (o.woke ?? 0) > 1000) { o.woke = performance.now(); el.play().catch(() => {}); } // браузер міг приспати звук, поки вікно було без фокуса
    if (at === null && el.ended) { o.url = null; return false; }
    if (at !== null && el.readyState > 0 && !el.seeking && !o.bad) { const far = url.startsWith('/open/'), t = performance.now(); if (Math.abs(el.currentTime - at) > (far ? 6 : 2) && (!far || t - o.sought > 8000) && at < (el.duration || 0) - 0.5) { el.currentTime = at; o.sought = t; } } // з інтернету перемотка триває секунди: якби доганяти щокадру, пісня не заграла б ніколи
    return !o.bad && !el.paused && el.readyState > 2;
  }
  /** На скільки секунд запис випередив світ, поки той стояв у меню. */
  lull(o, r, dt) { const k = `${r.t0},${r.tr},${r.mix}`; if (o.of !== k) { o.of = k; o.lull = 0; } return (o.lull += dt); }
  unplug(o) { if (!o.el) return; const el = o.el; el.onerror = el.onloadedmetadata = null; el.pause(); el.remove(); el.removeAttribute('src'); el.load(); o.g2.disconnect(); o.el = o.url = null; o.bad = 0; }
  chain(bus = 'radio') { const c = this.sound.ctx, g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 900; f.connect(g).connect(p).connect(this.sound.buses[bus].in); return { g, f, p }; }
  stop(o) { const t = this.sound.ctx.currentTime; o.g.gain.setTargetAtTime(0, t, 0.04); for (const s of [o.src, o.air, ...(o.osc ?? [])]) s?.stop(t + 0.3); setTimeout(() => { this.unplug(o); o.p.disconnect(); }, 300); }
  /** inside: номер авто, у салоні якого вухо. on: чи почато гру: у меню музика грає далі. still: світ стоїть, а запис із теки ні. */
  update(world, inside, on, dt = 0, still = false) {
    const S = this.sound, c = S.ctx, mine = on ? this.own(world, inside) : null; this.warm(mine, dt); if (!c) return; this.cook(); if (on && c.state === 'suspended') c.resume(); const e = S.ear, near = [];
    if (on) for (const v of world.vehicles) { const r = radioRange(v), d = Math.hypot(v.x - e.x, v.z - e.z); if (r && (d < r || v.uid === inside)) near.push([v, r, v.uid === inside ? -1 : d / r]); } near.sort((a, b) => a[2] - b[2]); near.length = Math.min(MOST, near.length); if (mine && !near.some(([v]) => v === mine) && near.length < MOST) near.push([mine, 0, 0]); // idle: грає без звуку
    for (const [uid, o] of this.decks) if (!near.some(([v]) => v.uid === uid)) { this.stop(o); this.decks.delete(uid); }
    for (const [v, range] of near) {
      const r = deckOf(v), from = srcOf(r), id = WAVES[r.st].id, air = from === 'fm' ? onAir(id, now()) : null, key = from !== 'fm' ? from : air ? `${id}${air.i}` : id; let o = this.decks.get(v.uid); if (from !== 'fm') askMedia();
      if (!o) { this.decks.set(v.uid, (o = this.chain())); o.air = c.createBufferSource(); o.air.buffer = S.noise; o.air.loop = true; o.hiss = c.createGain(); o.hiss.gain.value = 0; o.air.connect(o.hiss).connect(o.f); o.air.start(); }
      if (o.key !== key) { o.src?.stop(c.currentTime + 0.02); o.src = null; o.key = key; if (from === 'fm' || from === 'tube') this.unplug(o); } const buf = air && !o.src ? this.tape(id, air.i) : null, T = from === 'tape' || from === 'open' ? onTape(r, from === 'open' ? r.q ?? [] : MEDIA.tracks, (world.ticks ?? 0) + this.lull(o, r, still ? dt : 0)) : null;
      if (buf) { o.src = c.createBufferSource(); o.src.buffer = buf; o.src.connect(o.f); o.src.start(0, Math.min(buf.duration - 0.05, air.at)); }
      const sounds = from === 'tape' ? !!T && this.file(o, `/music/${T.i}`, T.at) : from === 'open' ? !!T && this.file(o, streamOf(r.q[T.i].id), T.at) : from === 'net' ? (r.net ?? 0) < MEDIA.stations.length && this.file(o, `/radio/${r.net ?? 0}`, null) : !!o.src; if ((from === 'tape' || from === 'open') && !T) this.unplug(o); DECKS.set(v.uid, { film: from === 'tape' && o.el?.videoWidth > 0 ? o.el : null, sounds, bad: !!o.bad, lull: o.lull ?? 0 });
      o.hiss.gain.setTargetAtTime(from === 'tape' || from === 'open' || from === 'tube' ? 0 : sounds ? 0.004 : air || from === 'net' ? 0.06 : 0.02, c.currentTime, 0.05);
      this.place(o, v, range || 1, v.uid === inside, range ? 0.05 + 0.5 * (r.vol / 10) ** 1.5 : 0, range > (CABIN.near + r.vol * CABIN.loud) * 0.9);
    }
    // Сигнали: тон тримається, доки натиснуто
    for (const v of world.vehicles) { const go = on && v.horn && Math.hypot(v.x - e.x, v.z - e.z) < 260; let o = this.horns.get(v.uid); if (!go) { if (o) { this.stop(o); this.horns.delete(v.uid); } continue; }
      if (!o) { this.horns.set(v.uid, (o = this.chain('cars'))); o.osc = (TONES[v.type] ?? [370, 466]).filter(Boolean).flatMap((f) => [f, f * 1.007]).map((f) => { const q = c.createOscillator(), g = c.createGain(); q.type = VEHICLES[v.type].mass > 1900 ? 'sawtooth' : 'square'; q.frequency.setValueAtTime(f * 0.94, c.currentTime); q.frequency.setTargetAtTime(f, c.currentTime, 0.02); g.gain.value = 0.3; q.connect(g).connect(o.f); q.start(); return q; }); }
      this.place(o, v, 260, v.uid === inside, 0.32, true); if (v.uid === inside) o.f.frequency.setTargetAtTime(2200, c.currentTime, 0.02); }
    // Сирена поліцейського авто: висота то повільно пливе, то дрібно тремтить, у всіх однаково за годинником
    for (const v of world.vehicles) {
      const go = on && v.beacon > 1 && Math.hypot(v.x - e.x, v.z - e.z) < WAIL; let o = this.wails.get(v.uid); if (!go) { if (o) { this.stop(o); this.wails.delete(v.uid); } continue; }
      if (!o) { this.wails.set(v.uid, (o = this.chain('cars'))); o.osc = [1, 1.005].map((k) => { const q = c.createOscillator(), g = c.createGain(); q.type = k > 1 ? 'triangle' : 'square'; q.frequency.value = 700 * k; g.gain.value = k > 1 ? 0.3 : 0.12; q.connect(g).connect(o.f); q.start(); return q; }); }
      const t = now(), fast = t % 12 > 8, k = fast ? (t * 5.5) % 1 : 0.5 - 0.5 * Math.cos(t * Math.PI * 2 / 4), f = 620 + 780 * (fast ? 1 - Math.abs(2 * k - 1) : k); for (const q of o.osc) q.frequency.setTargetAtTime(f, c.currentTime, 0.03);
      this.place(o, v, WAIL, v.uid === inside, 0.2, true); if (v.uid === inside) o.f.frequency.setTargetAtTime(2600, c.currentTime, 0.02);
    }
    for (const uid of this.wails.keys()) if (!world.vehicles.some((v) => v.uid === uid)) { this.stop(this.wails.get(uid)); this.wails.delete(uid); }
    for (const uid of this.horns.keys()) if (!world.vehicles.some((v) => v.uid === uid)) { this.stop(this.horns.get(uid)); this.horns.delete(uid); }
  }
  /** Картинка запису, який грає в авто, або null. */
  static film(uid) { return DECKS.get(uid)?.film ?? null; }
  /** Що написати на екрані магнітоли. ticks: годинник світу. */
  static label(v, ticks = 0) {
    const r = deckOf(v), from = srcOf(r), on = r.on && live(v), L = { from, on, vol: r.vol, st: r.st, mix: !!r.mix, unit: 'FM' }, D = DECKS.get(v.uid);
    if (from === 'tape') { if (on) askMedia(); const T = onTape(r, MEDIA.tracks, ticks + (D?.lull ?? 0)), t = T && MEDIA.tracks[T.i]; return { ...L, film: on && !!D?.film, unit: `з ${MEDIA.tracks.length}`, freq: T ? String(T.i + 1).padStart(2, '0') : '--', station: 'Тека', st: T?.i ?? -1, k: T?.k, song: t ? t.name : 'Порожньо: поклади файли в теку music біля гри', time: t ? `${mmss(T.at)}${t.len ? ` / ${mmss(t.len)}` : ''}` : '', done: t?.len ? Math.round(T.at / t.len * 100) / 100 : 0 }; }
    if (from === 'open') { const q = r.q ?? [], T = onTape(r, q, ticks + (D?.lull ?? 0)), t = T && q[T.i]; return { ...L, unit: `з ${q.length}`, freq: T ? String(T.i + 1).padStart(2, '0') : '--', station: 'Вільна музика', st: T?.i ?? -1, k: T?.k, id: t?.id ?? null, song: !t ? 'Вибери пісню в меню авто' : on && D?.bad ? 'Пісня не вантажиться: перевір інтернет або вибери іншу' : on && D && !D.sounds ? 'Завантажую пісню...' : t.name, time: t ? `${mmss(T.at)} / ${mmss(t.len)}` : '', done: t ? Math.round(T.at / t.len * 100) / 100 : 0 }; }
    if (from === 'tube') { const i = TUBE.list.findIndex((q) => q.id === r.vid), same = on && TUBE.state !== 'off'; return { ...L, unit: 'ролик', freq: i < 0 ? '--' : String(i + 1).padStart(2, '0'), station: TUBE.music && hasPage() ? 'Ютуб Мюзік' : 'Ютуб', st: i, vid: r.vid ?? null, song: on && TUBE.cast ? 'Вкладка твого браузера' : !r.vid ? (hasPage() ? tubeWord() || 'Вибери ролик у меню авто' : 'Встав посилання на ролик у меню авто') : (same && (tubeWord() || TUBE.name)) || TUBE.list[i]?.name || 'Ролик', time: same && TUBE.len > 0 ? `${mmss(TUBE.at)} / ${mmss(TUBE.len)}` : '', done: same && TUBE.len > 0 ? Math.round(TUBE.at / TUBE.len * 100) / 100 : 0 }; }
    if (from === 'net') { if (on) askMedia(); const n = Math.min(r.net ?? 0, Math.max(0, MEDIA.stations.length - 1)), s = MEDIA.stations[n]; return { ...L, unit: 'WEB', freq: s ? String(n + 1).padStart(2, '0') : '--', station: s?.name ?? 'Станцій немає', st: s ? n : -1, song: !s ? 'Додай їх у music/stations.txt' : !on ? '' : D?.bad ? 'Станція не відповідає: перевір інтернет або вибери іншу' : !D?.sounds ? 'Ловлю хвилю...' : titleOf(n) || 'У прямому ефірі' }; }
    const w = WAVES[r.st], a = onAir(w.id, now()); return { ...L, freq: (w.f / 10).toFixed(1).replace('.', ','), station: w.name, song: a ? `${a.song.name}, ${a.song.by}` : 'Новини, погода, попередження' };
  }
}
