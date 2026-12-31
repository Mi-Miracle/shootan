import * as THREE from 'three';
import { gearWord, kmh, odometer, revs, running, topSpeed } from '../sim/cabin.js';
import { levelOf } from '../sim/fluids.js';
import { VEHICLES, live } from '../sim/vehicles.js';
import { agape } from '../sim/seats.js';
import { locked } from '../sim/carlock.js';
import { CarRadio } from './carradio.js';
import { TRIMS } from './cabin3d.js';

/*
 * Живі прилади. Щиток і магнітола це два полотна: їх малюємо лише для авто, у якому сидить гравець, решта авто показує погаслий щиток свого типу.
 * Циферблат малюється один раз, далі щокадру (не частіше 20 разів за секунду) міняються тільки стрілки, цифри й лампочки.
 */
const W = 640, HH = 240, FONT = 'Bahnschrift, "Roboto Condensed", "Arial Narrow", sans-serif', TAU = Math.PI * 2;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const screenMat = (t) => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.32, metalness: 0 });
const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25, ang = (k) => A0 + (A1 - A0) * Math.max(0, Math.min(1, k));
const txt = (g, s, x, y, px, color, align = 'center', w = 500) => { g.font = `${w} ${px}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y); };
/** Розмітка шкали: major великих поділок, між ними minor малих; label(i) підпис. */
function scale(g, x, y, r, major, minor, label, ink, from = A0, to = A1, px = 21, red = 2) {
  const n = major * minor; for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n, big = i % minor === 0, q = big ? r * 0.84 : r * 0.92; g.strokeStyle = i / n > red ? '#e2432f' : ink; g.lineWidth = big ? 3.6 : 1.7; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); if (big && label) { const s = label(i / minor); if (s !== '') txt(g, s, x + Math.cos(a) * r * 0.67, y + Math.sin(a) * r * 0.67, px, i / n > red ? '#e2432f' : ink); } }
}
function needle(g, x, y, r, a, color, tail = 0.2, w = 5) { g.save(); g.translate(x, y); g.rotate(a); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 5; g.shadowOffsetY = 3; g.fillStyle = color; g.beginPath(); g.moveTo(-r * tail, -w * 0.6); g.lineTo(r, -1); g.lineTo(r, 1); g.lineTo(-r * tail, w * 0.6); g.fill(); g.restore(); g.fillStyle = '#17181a'; g.beginPath(); g.arc(x, y, Math.max(6, r * 0.13), 0, TAU); g.fill(); g.fillStyle = '#3a3c3e'; g.beginPath(); g.arc(x, y - 1, Math.max(4, r * 0.085), 0, TAU); g.fill(); }
const step = (type) => { const t = topSpeed(type); return { top: t, major: t / 20 }; };

/** Циферблат без стрілок. */
function dial(type) {
  const c = canvas(W, HH), g = c.getContext('2d'), era = TRIMS[type].era, { top, major } = step(type), cream = era === 'old' ? '#efe8cf' : '#f1f3f2';
  if (era === 'new') { g.fillStyle = '#05070a'; g.fillRect(0, 0, W, HH); return c; }
  const bg = g.createLinearGradient(0, 0, 0, HH); bg.addColorStop(0, era === 'old' ? '#2b2c2b' : '#1b1d1f'); bg.addColorStop(1, '#0e0f10'); g.fillStyle = bg; g.fillRect(0, 0, W, HH);
  const plate = (x, y, r) => { if (era === 'old') { const m = g.createLinearGradient(x - r, y - r, x + r, y + r); m.addColorStop(0, '#dcdedb'); m.addColorStop(0.5, '#6e716f'); m.addColorStop(1, '#c2c4c1'); g.fillStyle = m; g.beginPath(); g.arc(x, y, r + 7, 0, TAU); g.fill(); } g.fillStyle = era === 'old' ? '#141516' : '#111315'; g.beginPath(); g.arc(x, y, r + (era === 'old' ? 2 : 6), 0, TAU); g.fill(); };
  const big = era === 'old' ? 100 : 98, xs = 130, xt = W - 130, y = 116; plate(xs, y, big); plate(xt, y, big);
  const every = major > 8 ? 2 : 1; scale(g, xs, y, big, major, 4, (i) => (i % every ? '' : i * 20), cream); txt(g, 'км/год', xs, y + 34, 15, '#a9aa9d'); g.fillStyle = '#060707'; g.fillRect(xs - 44, y + 52, 88, 24);
  scale(g, xt, y, big, 6, 5, (i) => i, cream, A0, A1, 24, 0.8); txt(g, 'об/хв ×1000', xt, y + 36, 14, '#a9aa9d');
  // посередині: паливо й температура
  for (const [yy, a, z, n] of [[64, '0', 'П', 'бензин'], [166, 'C', 'H', 'вода']]) { if (era === 'old') plate(W / 2, yy, 42); scale(g, W / 2, yy + (era === 'old' ? 6 : 12), 40, 2, 2, null, cream, Math.PI * 1.15, Math.PI * 1.85, 14, n === 'вода' ? 0.8 : 2); txt(g, a, W / 2 - 31, yy + 19, 14, n === 'бензин' ? '#e2432f' : cream); txt(g, z, W / 2 + 31, yy + 19, 14, cream); txt(g, n, W / 2, yy + 32, 13, '#a9aa9d'); }
  return c;
}

/** Лампочки: [малюнок, колір]. Малюнок у квадраті 24×24. */
const LAMPS = {
  left: ['M10 4 2 12l8 8v-5h11V9H10z', '#53d25b'], right: ['M14 4l8 8-8 8v-5H3V9h11z', '#53d25b'], high: ['M13 5c5 0 8 3 8 7s-3 7-8 7zM3 6h7v2H3zm0 3.500h7v2H3zM3 13h7v2H3zm0 3.500h7v2H3z', '#58a6ff'], low: ['M13 5c5 0 8 3 8 7s-3 7-8 7zM3 7l7-1.500v2L3 9zm0 4 7-1v2l-7 1zm0 4 7-.500v2L3 17z', '#53d25b'],
  battery: ['M4 7h3V5h3v2h4V5h3v2h3v12H4zm2 4v2h4v-2zm8 0v2h1.200v1.200h1.600V13H18v-2h-1.200V9.800h-1.600V11z', '#ff4a36'], engine: ['M8 5h7v2h-2.500v2H16l2.500 2.500H21V18h-2.500L16 20H8l-3-3H4v2H2v-7h2v2h1V9h4.500V7H8z', '#ffae2e'], oil: ['M2 9l4-1.500 3 2.500h5l7-3 .800 1.500L16 16H7L5.500 11.500 2.500 12zM20.500 12s1.700 2.300 1.700 3.300a1.700 1.700 0 0 1-3.400 0c0-1 1.700-3.300 1.700-3.300z', '#ff4a36'], fuel: ['M5 4h9v16H5zm2 2v5h5V6zm8.500 0L19 9v8a1.500 1.500 0 0 1-3 0v-3h-1v-2h2.500v5h.500V10l-2.500-2.500z', '#ffae2e'],
  brake: ['M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 1.800a5.200 5.200 0 1 0 0 10.400 5.200 5.200 0 0 0 0-10.400zM11 8.500h2v5h-2zm0 5.800h2v1.700h-2zM3 6l1.500 1a9 9 0 0 0 0 10L3 18a11 11 0 0 1 0-12zm18 0-1.500 1a9 9 0 0 1 0 10l1.500 1a11 11 0 0 0 0-12z', '#ff4a36'], door: ['M8 3h8l2 6v9l-2 3H8l-2-3v-4l-4 3v-3l4-3.500V9zm1.500 2.500L8.300 9h7.400l-1.200-3.500z', '#ff4a36'], hot: ['M11 3h2v3h3v1.600h-3V10h3v1.600h-3v2a3.500 3.500 0 1 1-2 0zM3 18c1.500-1.400 3-1.400 4.500 0M16.500 18c1.500-1.400 3-1.400 4.500 0', '#ff4a36'], tyre: ['M7 4c-3 4-3 10 0 14v3h10v-3c3-4 3-10 0-14l-1.500 1c2.500 3.500 2.500 8.500 0 12h-7C6 13.500 6 8.500 8.500 5zm4 4h2v5h-2zm0 6h2v2h-2z', '#ffae2e'], lock: ['M7 10V7a5 5 0 0 1 10 0v3h1.500v10h-13V10zm2.200 0h5.600V7a2.800 2.800 0 0 0-5.600 0z', '#ff4a36'],
};
/** Що світиться на щитку: { назва: true }. */
export function lampsOf(v, blinkOn, park) {
  const power = live(v), run = running(v), O = v.open ?? {}, D = VEHICLES[v.type]; if (!power) return {}; const oil = !D.electric && (levelOf(v, 'oil') < 0.18 || (!run && v.driver !== null));
  return { left: blinkOn && (v.blink === 'L' || v.blink === 'H'), right: blinkOn && (v.blink === 'R' || v.blink === 'H'), high: !!v.lights && !!v.high, low: !!v.lights && !v.high, battery: !run, engine: v.hp < 45 || ['engine', 'carb', 'plug'].some((s) => v.att[s] === null), oil, fuel: v.fuel < D.tank * 0.14, brake: !!park, door: agape(v) || !!O.hood || !!O.trunk, hot: warmth(v) > 0.86, tyre: [1, 2, 3, 4].some((i) => !v.att[`wheel${i}`] || v.att[`wheel${i}`].flat), lock: locked(v) };
}
/** Стрілка температури: гріється від роботи, вище звичайного лазить у побитого авто. */
export const warmth = (v) => (!live(v) ? 0 : 0.08 + (v.heat ?? 0) * 0.44 + Math.max(0, (v.heat ?? 0) - 1) * 0.2);
const icons = {}; const iconOf = (n) => (icons[n] ??= new Path2D(LAMPS[n][0]));
function lamp(g, n, x, y, s, on) { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.fillStyle = on ? LAMPS[n][1] : '#2a2c2d'; if (on) { g.shadowColor = LAMPS[n][1]; g.shadowBlur = 9; } g.fill(iconOf(n)); g.restore(); }

/** Повний малюнок щитка. q: { speed, rpm, gear, fuel, temp, lamps, km, trip, power, hour }. */
export function drawCluster(g, type, face, q) {
  const era = TRIMS[type].era, { top } = step(type); g.drawImage(face, 0, 0);
  if (era !== 'new') {
    const big = 98, xs = 130, xt = W - 130, y = 116, nc = era === 'old' ? '#e8432c' : '#ff6a3a';
    txt(g, String(Math.floor(q.km)).padStart(6, '0'), xs, y + 65, 21, '#e9e4d0'); if (era === 'mid' && q.power) txt(g, q.clock, xt, y + 65, 20, '#8fd08a');
    lamp(g, 'left', 246, 24, 28, q.lamps.left); lamp(g, 'right', W - 246, 24, 28, q.lamps.right);
    ['battery', 'oil', 'engine', 'hot', 'low', 'high', 'brake', 'door', 'tyre', 'fuel', 'lock'].forEach((n, i) => lamp(g, n, 65 + i * 51, HH - 13, 23, q.lamps[n]));
    needle(g, W / 2, 64 + (era === 'old' ? 6 : 12), 36, Math.PI * (1.15 + 0.7 * q.fuel), nc, 0.15, 5); needle(g, W / 2, 166 + (era === 'old' ? 6 : 12), 36, Math.PI * (1.15 + 0.7 * Math.min(1, q.temp)), nc, 0.15, 5);
    needle(g, xs, y, big * 0.86, ang(q.speed / top), nc); needle(g, xt, y, big * 0.86, ang(q.rpm), nc); return;
  }
  const glow = TRIMS[type].glow, dim = '#6d7780', on = q.power; if (!on) return; const gr = g.createLinearGradient(0, 0, 0, HH); gr.addColorStop(0, '#0b1016'); gr.addColorStop(1, '#040507'); g.fillStyle = gr; g.fillRect(0, 0, W, HH);
  const arc = (x, k, red) => { const r = 92, y = 118; g.lineCap = 'butt'; g.lineWidth = 13; g.strokeStyle = '#1b2229'; g.beginPath(); g.arc(x, y, r, A0, A1); g.stroke(); g.strokeStyle = k > red ? '#ff4030' : glow; g.shadowColor = g.strokeStyle; g.shadowBlur = 14; g.beginPath(); g.arc(x, y, r, A0, ang(k)); g.stroke(); g.shadowBlur = 0; };
  arc(122, q.rpm, 0.86); arc(W - 122, q.speed / top, 2); scale(g, 122, 118, 82, 7, 2, (i) => i, '#8b949b', A0, A1, 15, 0.86); scale(g, W - 122, 118, 82, step(type).major, 2, (i) => (i % 2 ? '' : i * 20), '#8b949b', A0, A1, 13);
  txt(g, q.gear || !q.park ? q.word ?? 'N' : 'P', 122, 118, 46, '#ffffff', 'center', 600); txt(g, q.ev ? 'потужність' : 'передача', 122, 174, 13, dim); txt(g, Math.round(q.speed), W - 122, 116, 50, '#ffffff', 'center', 600); txt(g, 'км/год', W - 122, 174, 13, dim);
  txt(g, q.clock, W / 2, 62, 26, '#e8edf0'); txt(g, `${Math.floor(q.km).toLocaleString('uk-UA')} км`, W / 2, 90, 16, dim);
  for (const [i, k, n, red] of [[0, q.fuel, q.ev ? 'батарея' : 'паливо', q.fuel < 0.14], [1, Math.min(1, q.temp), 'двигун', q.temp > 0.86]]) { const yy = 118 + i * 32; txt(g, n, W / 2 - 72, yy, 14, dim, 'left'); g.fillStyle = '#1b2229'; g.fillRect(W / 2 - 16, yy - 5, 88, 10); g.fillStyle = red ? '#ff4030' : glow; g.fillRect(W / 2 - 16, yy - 5, 88 * k, 10); } txt(g, q.ev ? `${Math.round(q.fuel * 100)}%, ще ${q.range} км` : `${q.liters} л`, W / 2, 178, 16, '#cfd6da');
  lamp(g, 'left', 236, 26, 28, q.lamps.left); lamp(g, 'right', W - 236, 26, 28, q.lamps.right); ['battery', 'oil', 'engine', 'hot', 'low', 'high', 'brake', 'door', 'tyre', 'fuel', 'lock'].filter((n) => q.lamps[n]).forEach((n, i, l) => lamp(g, n, W / 2 + (i - (l.length - 1) / 2) * 34, 212, 26, true));
}
const clip = (g, s, w) => { while (s.length > 3 && g.measureText(s).width > w) s = `${s.slice(0, -2).trimEnd()}…`; return s; };
/** Екран магнітоли: рядок на старих і великий екран на нових. */
export function drawDeck(g, type, q) {
  const c = g.canvas, T = TRIMS[type]; g.fillStyle = q.power ? '#07110c' : '#0b0c0c'; g.fillRect(0, 0, c.width, c.height); if (!q.power) return; const r = q.radio;
  if (T.era !== 'new') { const ink = T.era === 'old' ? '#f0a23a' : '#79e0a4'; if (!r.on) { txt(g, q.clock, 128, 33, 38, ink); return; } txt(g, r.freq, 10, 33, 40, ink, 'left', 600); g.font = `500 21px ${FONT}`; txt(g, clip(g, r.station, 140), 246, 21, 21, ink, 'right'); for (let i = 0; i < 10; i++) { g.fillStyle = i < r.vol ? ink : '#23301f'; g.fillRect(126 + i * 12, 54 - 4 - i * 1.3, 8, 4 + i * 1.3); } return; }
  const gl = T.glow; g.fillStyle = '#0a0d11'; g.fillRect(0, 0, 512, 288); txt(g, q.clock, 22, 28, 27, '#eef2f4', 'left'); txt(g, `${q.out > 0 ? '+' : ''}${q.out}°`, 490, 28, 25, '#aab4bb', 'right'); g.fillStyle = '#1b2229'; g.fillRect(20, 52, 472, 2);
  txt(g, r.on ? r.freq : 'Радіо вимкнено', 24, 98, r.on ? 58 : 30, r.on ? '#ffffff' : '#6d7780', 'left', 600); if (r.on) { txt(g, r.unit, r.from === 'fm' ? 152 : 100, 111, 20, gl, 'left'); txt(g, r.station, 24, 146, 25, gl, 'left'); g.font = `500 20px ${FONT}`; txt(g, clip(g, r.song, 262), 24, 174, 20, '#aab4bb', 'left'); }
  if (r.from !== 'fm') { if (r.on && (r.from === 'tape' || r.from === 'tube')) { g.fillStyle = '#1b2229'; g.fillRect(24, 226, 264, 6); g.fillStyle = gl; g.fillRect(24, 226, 264 * r.done, 6); txt(g, r.time, 24, 208, 19, '#8b949b', 'left'); if (r.mix) txt(g, 'упереміш', 288, 208, 17, gl, 'right'); } else if (r.on) txt(g, r.from === 'open' ? r.time : 'Радіо ЮА', 24, 216, 19, '#8b949b', 'left'); }
  else for (let i = 0; i < 6; i++) { g.fillStyle = r.on && r.st === i ? gl : '#1b2229'; g.fillRect(24 + i * 45, 204, 39, 32); txt(g, i + 1, 43 + i * 45, 221, 19, r.on && r.st === i ? '#0a0d11' : '#8b949b'); } 
  for (let i = 0; i < 10; i++) { g.fillStyle = r.on && i < r.vol ? gl : '#1b2229'; g.fillRect(24 + i * 26.700, 256, 22, 8); }
  // схема авто: відчинене й погане світиться
  const x = 404, y = 164, bad = '#ff4030', ok = '#59636b', on = (k) => (k ? bad : ok); g.lineWidth = 4; g.lineJoin = 'round'; const line = (col, ...p) => { g.strokeStyle = col; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); g.stroke(); };
  line(ok, [-34, -24], [-28, -44], [28, -44], [34, -24]); line(on(q.parts.hood), [-34, -46], [-30, -88], [30, -88], [34, -46]); line(on(q.parts.trunk), [-34, 34], [-34, 84], [34, 84], [34, 34], [-34, 34]); line(on(q.parts.doorL), [-38, -22], [-38, 30]); line(on(q.parts.doorR), [38, -22], [38, 30]); q.parts.wheels.forEach((w, i) => { g.fillStyle = w ? bad : '#8b949b'; g.fillRect(x + (i % 2 ? 42 : -52), y + (i < 2 ? -76 : 46), 10, 28); }); g.fillStyle = q.lights ? '#ffe9a8' : '#2a3138'; g.fillRect(x - 28, y - 100, 14, 6); g.fillRect(x + 14, y - 100, 14, 6);
}

const faces = {}, idle = {}; const faceOf = (type) => (faces[type] ??= dial(type));
/** Погаслий щиток для чужих і порожніх авто. */
export function idleMats(type) {
  if (idle[type]) return idle[type]; const c = canvas(W / 2, HH / 2), g = c.getContext('2d'); g.scale(0.5, 0.5); drawCluster(g, type, faceOf(type), { speed: 0, rpm: 0, gear: 0, fuel: 0, temp: 0, lamps: {}, km: 48213, clock: '', liters: 0, power: false }); return (idle[type] = [screenMat(texture(c)), idle.deck ??= new THREE.MeshStandardMaterial({ color: '#0c0f0e', roughness: 0.25 })]);
}
/** Полотна власного авто: один комплект на гру. */
export class Gauges {
  constructor() { this.c = canvas(W, HH); this.g = this.c.getContext('2d'); this.tex = texture(this.c); this.mat = screenMat(this.tex); this.decks = {}; this.next = 0; this.s = this.r = this.f = this.t = 0; this.sig = this.dsig = ''; this.uid = null; }
  deck(type) { const n = TRIMS[type].era === 'new' ? 'big' : 'small'; return (this.decks[n] ??= (() => { const c = canvas(n === 'big' ? 512 : 256, n === 'big' ? 288 : 64), t = texture(c); return { g: c.getContext('2d'), t, mat: screenMat(t) }; })()); }
  /** hour: година доби, out: температура надворі, night 0..1. */
  update(v, hour, out, night, dt, ticks = 0, now = performance.now()) {
    const D = VEHICLES[v.type], power = live(v), R = revs(v), run = running(v), k = (s) => Math.min(1, dt * s); if (this.uid !== v.uid) { this.uid = v.uid; this.s = this.r = this.f = this.t = 0; this.sig = this.dsig = ''; }
    this.s += (kmh(v) - this.s) * k(9); this.r += (R.rpm + (run ? Math.sin(now * 0.021) * 0.004 : 0) - this.r) * k(8); this.f += ((power ? v.fuel / D.tank : 0) - this.f) * k(2.2); this.t += (warmth(v) - this.t) * k(1.2);
    const E = this.deck(v.type), lit = !!v.lights, nw = TRIMS[v.type].era === 'new'; this.mat.emissiveIntensity = !power ? 0 : nw ? 0.55 + night * 0.25 : lit ? 0.3 + night * 0.45 : 0.1; E.mat.emissiveIntensity = power ? 0.6 + night * 0.2 : 0; if (now < this.next) return; this.next = now + 50;
    const clock = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`, q = { speed: this.s, rpm: this.r, gear: R.gear, word: gearWord(v), park: v.locked, fuel: this.f, temp: this.t, lamps: lampsOf(v, Math.floor(now / 380) % 2 === 0, v.locked), km: odometer(v), clock, liters: Math.round(v.fuel), power, ev: !!D.electric, range: Math.round(v.fuel * 0.6) };
    const sig = JSON.stringify([v.type, q.speed.toFixed(1), q.rpm.toFixed(3), q.gear, q.word, q.park, q.fuel.toFixed(3), q.temp.toFixed(3), q.lamps, Math.floor(q.km), clock, q.liters, power]); if (sig !== this.sig) { this.sig = sig; drawCluster(this.g, v.type, faceOf(v.type), q); this.tex.needsUpdate = true; }
    const O = v.open ?? {}, d = { power, clock, out, radio: CarRadio.label(v, ticks), lights: lit, parts: { hood: O.hood || v.att.hood === null, trunk: O.trunk || v.att.trunk === null, doorL: v.att.doorL === null, doorR: v.att.doorR === null, wheels: [1, 2, 3, 4].map((i) => !v.att[`wheel${i}`] || !!v.att[`wheel${i}`].flat) } }, ds = v.type + JSON.stringify(d); if (ds !== this.dsig) { this.dsig = ds; drawDeck(E.g, v.type, d); E.t.needsUpdate = true; }
  }
}
