import * as THREE from 'three';
import { lit } from '../sim/base.js';
import { P, ball, box, cyl, merge, torus } from './parts.js';
import { propMats } from './props3d.js';

/* Власний дім на екрані: скриня, дошки на вікнах, двері, ворота, генератор, лампи. Правила в sim/base.js. Світло: сталі два PointLight на найближчі лампи, щоб матеріали не перезбиралися. */
const H = Math.PI / 2, W = ['#8a6f4d', '#7c6243', '#947857', '#86694a'], DK = '#2a2b2d', IR = '#5d5c58', n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).flat(), b = (m, w, h, d, c, p, r, bev = 0) => P(m, box(w, h, d, bev), c, p, r);
const nail = (x, y, z) => P('metal', cyl(0.008, 0.008, 0.01, 6), IR, [x, y, z], [H, 0, 0]);
/** Полотно з дощок від x=0 праворуч: ширина w, висота h; s: з якого боку завіси. */
function leaf(w, h, s, metal) {
  const k = Math.max(3, Math.round(w / 0.16)), q = w / k, c = (x) => s * x;
  return merge([...n(k, (i) => b(metal && i % 2 ? 'metal' : 'wood', q - 0.008, h - 0.02 - (i % 3) * 0.006, 0.034, metal && i % 2 ? '#5b625b' : W[(i * 7) % 4], [c(q * (i + 0.5)), h / 2, 0], undefined, 0.004)), ...[0.16, 0.84].flatMap((v) => [b('wood', w - 0.06, 0.12, 0.028, W[1], [c(w / 2), h * v, -0.03]), b('metal', Math.min(0.5, w * 0.5), 0.045, 0.008, DK, [c(Math.min(0.25, w * 0.25)), h * v, 0.022]), P('metal', cyl(0.016, 0.016, 0.13, 10), DK, [c(0.012), h * v, 0.024]), ...n(3, (i) => nail(c(0.08 + i * 0.13), h * v, 0.028))]),
    b('wood', Math.hypot(w - 0.2, h * 0.62), 0.1, 0.026, W[3], [c(w / 2), h / 2, -0.031], [0, 0, s * Math.atan2(h * 0.62, w - 0.2)]), ...[-1, 1].flatMap((z) => [b('metal', 0.045, 0.19, 0.008, IR, [c(w - 0.09), 1.02, z * 0.024 - (z < 0 ? 0.02 : 0)]), P('metal', torus(0.045, 0.008, 14, Math.PI), '#8b8a80', [c(w - 0.09), 1.02, z * 0.03 - (z < 0 ? 0.02 : 0)], [0, z > 0 ? 0 : Math.PI, -H])])]);
}
const jamb = (w, h) => merge([...[-1, 1].map((s) => b('wood', 0.07, h, 0.15, W[1], [s * (w / 2 - 0.035), h / 2, 0], undefined, 0.006)), b('wood', w, 0.07, 0.15, W[1], [0, h - 0.035, 0], undefined, 0.006)]);
const post = (w, h) => merge([...[-1, 1].flatMap((s) => [P('metal', cyl(0.055, 0.055, h + 0.1, 14), '#575a55', [s * (w / 2 - 0.05), h / 2, 0]), P('metal', ball(0.06, 2), DK, [s * (w / 2 - 0.05), h + 0.06, 0])])]);
/** Дошки навхрест на вікні, трохи врізнобіч. */
function boards(w, h, seed) {
  const k = Math.max(3, Math.round(h / 0.21)); return merge([...n(k, (i) => { const a = Math.sin(seed * 3.1 + i * 2.7) * 0.045, y = (i + 0.5) * h / k; return [-1, 1].flatMap((s) => [b('wood', w + 0.24, 0.165, 0.024, W[(i + (s > 0 ? 2 : 0)) % 4], [Math.sin(seed + i) * 0.03, y, s * 0.085], [0, 0, a], 0.003), nail(-w / 2 - 0.05, y, s * 0.099), nail(w / 2 + 0.05, y, s * 0.099)]); }), b('wood', Math.hypot(w, h) * 0.98, 0.14, 0.024, W[0], [0, h / 2, 0.112], [0, 0, Math.atan2(h, w)], 0.003)]);
}
const FIXED = {
  /** Велика дорожня скриня: дошки, залізні пасмуги, замок, ручки. */
  chest: () => merge([...n(4, (i) => b('wood', 0.98, 0.105, 0.56, W[i], [0, 0.09 + i * 0.108, 0], undefined, 0.006)), ...n(7, (i) => { const a = -H + (i + 0.5) * Math.PI / 7; return b('wood', 0.98, 0.135, 0.026, W[(i * 3) % 4], [0, 0.475 + Math.cos(a) * 0.13, Math.sin(a) * 0.265], [a + H, 0, 0], 0.003); }), ...[-0.34, 0.34].flatMap((x) => [b('metal', 0.05, 0.45, 0.575, DK, [x, 0.25, 0], undefined, 0.004), ...n(7, (i) => { const a = -H + (i + 0.5) * Math.PI / 7; return b('metal', 0.05, 0.14, 0.012, DK, [x, 0.48 + Math.cos(a) * 0.14, Math.sin(a) * 0.278], [a + H, 0, 0]); })]), b('metal', 0.11, 0.13, 0.03, '#8d8468', [0, 0.43, 0.292], undefined, 0.006), P('metal', torus(0.03, 0.007, 16, Math.PI), IR, [0, 0.365, 0.306], [0, 0, Math.PI]), b('metal', 0.075, 0.07, 0.03, '#a58c4a', [0, 0.335, 0.308], undefined, 0.006), ...[-1, 1].map((s) => P('metal', torus(0.075, 0.011, 16, Math.PI), IR, [s * 0.505, 0.33, 0], [0, H, Math.PI]))]),
  /** Генератор: трубна рама, бак, двигун із ребрами, щиток, глушник. */
  gen: () => merge([...[-1, 1].flatMap((s) => [P('metal', cyl(0.016, 0.016, 0.62, 10), DK, [s * 0.33, 0.34, 0.24]), P('metal', cyl(0.016, 0.016, 0.62, 10), DK, [s * 0.33, 0.34, -0.24]), P('metal', cyl(0.016, 0.016, 0.5, 10), DK, [s * 0.33, 0.65, 0], [H, 0, 0]), P('metal', cyl(0.016, 0.016, 0.5, 10), DK, [s * 0.33, 0.05, 0], [H, 0, 0]), P('metal', cyl(0.016, 0.016, 0.68, 10), DK, [0, 0.65, s * 0.24], [0, 0, H]), P('metal', cyl(0.016, 0.016, 0.68, 10), DK, [0, 0.05, s * 0.24], [0, 0, H]), P('matte', cyl(0.035, 0.035, 0.03, 12), '#1a1a1b', [s * 0.3, 0.015, 0.22])]),
    b('metal', 0.56, 0.16, 0.4, '#8f3a24', [0, 0.56, 0], undefined, 0.035), P('metal', cyl(0.04, 0.04, 0.03, 16), DK, [-0.12, 0.655, 0]), P('metal', cyl(0.13, 0.13, 0.26, 20), '#6a6c6b', [0.15, 0.26, 0], [0, 0, H]), ...n(6, (i) => P('metal', cyl(0.145, 0.145, 0.008, 20), '#83857f', [0.05 + i * 0.04, 0.26, 0], [0, 0, H])), b('metal', 0.24, 0.27, 0.25, '#54575a', [-0.13, 0.25, 0], undefined, 0.02), ...n(6, (i) => b('metal', 0.25, 0.007, 0.27, '#777a7b', [-0.13, 0.17 + i * 0.032, 0])), P('metal', cyl(0.05, 0.05, 0.24, 14), '#6e4a33', [-0.12, 0.3, -0.185], [0, 0, H]), P('metal', cyl(0.07, 0.07, 0.05, 18), '#3a3b3d', [-0.28, 0.27, 0.02], [0, 0, H]), b('matte', 0.045, 0.025, 0.03, '#1a1a1b', [-0.31, 0.33, 0.06]), b('matte', 0.26, 0.17, 0.05, '#25282b', [0.14, 0.33, 0.215], undefined, 0.008), ...[0.08, 0.17].flatMap((x) => [P('matte', cyl(0.028, 0.028, 0.012, 16), '#cfcab8', [x, 0.32, 0.244], [H, 0, 0]), ...[-1, 1].map((s) => P('matte', cyl(0.004, 0.004, 0.014, 6), DK, [x + s * 0.01, 0.32, 0.246], [H, 0, 0]))]), P('metal', cyl(0.018, 0.018, 0.01, 14), '#d8d2bd', [0.235, 0.34, 0.243], [H, 0, 0])]),
  bulb: () => merge([P('matte', cyl(0.035, 0.045, 0.03, 14), '#d8d2c4', [0, -0.015, 0]), P('matte', cyl(0.005, 0.005, 0.32, 6), '#d8d2c4', [0, -0.18, 0]), P('matte', cyl(0.018, 0.021, 0.06, 12), '#1f2022', [0, -0.36, 0])]),
};
const OFF = new THREE.MeshStandardMaterial({ color: '#cfc9b4', roughness: 0.2, metalness: 0.1 }), ON = new THREE.MeshBasicMaterial({ color: '#ffe6b0', toneMapped: false }), GLASS = new THREE.SphereGeometry(0.034, 16, 12).scale(1, 1.2, 1).translate(0, -0.425, 0), GEO = {};
const mesh = (key, make) => { const m = new THREE.Mesh(GEO[key] ??= make(), propMats); m.castShadow = m.receiveShadow = true; return m; };

export class BaseView {
  constructor(scene) { this.scene = scene; this.live = new Map(); this.hum = 0; this.lights = [0, 1].map(() => { const l = new THREE.PointLight('#ffc98a', 0, 11, 1.4); scene.add(l); return l; }); }
  build(f) {
    const root = new THREE.Group(), v = { root, a: f.open ? 1 : 0 }, w = f.w?.toFixed(2), h = f.h?.toFixed(2); root.position.set(f.x, f.y, f.z); root.rotation.y = f.rot;
    if (f.kind === 'door' || f.kind === 'gate') {
      const two = f.kind === 'gate', in_ = two ? 0.11 : 0.07, L = (f.w - in_ * 2) / (two ? 2 : 1) - 0.01, T = f.h - (two ? 0.05 : 0.09); root.add(mesh(`j${two}${w}${h}`, () => (two ? post : jamb)(f.w, f.h)));
      v.leaves = (two ? [1, -1] : [1]).map((s) => { const m = mesh(`l${two}${s}${w}${h}`, () => leaf(L, T, s, two)); m.position.set(-s * (f.w / 2 - in_), 0.015, 0); m.userData.s = s; root.add(m); return m; });
    } else if (f.kind === 'boards') root.add(mesh(`b${w}${h}${f.id % 5}`, () => boards(f.w, f.h, f.id % 5))); else { root.add((v.body = mesh(f.kind, FIXED[f.kind]))); if (f.kind === 'bulb') { v.glass = new THREE.Mesh(GLASS, OFF); root.add(v.glass); } }
    this.scene.add(root); this.live.set(f.id, v); return v;
  }
  update(world, cam, dt, t, fx, sound) {
    const ids = new Set(), on = []; this.hum -= dt; const tick = this.hum < 0; if (tick) this.hum = 0.085;
    for (const f of world.forts) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d > 160) continue; ids.add(f.id); const v = this.live.get(f.id) ?? this.build(f);
      if (v.leaves) { v.a += ((f.open ? 1 : 0) - v.a) * Math.min(1, dt * 7); for (const m of v.leaves) m.rotation.y = v.a * 1.75 * (f.side ?? 1) * m.userData.s; }
      if (v.glass) { const l = lit(world, f); v.glass.material = l ? ON : OFF; if (l) on.push([d + Math.abs(f.y - cam.y - 1) * 3, f]); }
      if (f.kind === 'gen') { v.body.position.set(f.on ? Math.sin(t * 91) * 0.0025 : 0, f.on ? Math.abs(Math.sin(t * 73)) * 0.003 : 0, 0); if (f.on && d < 34 && tick) { const p = { x: f.x, y: f.y + 0.4, z: f.z }; sound.hiss(0.09, 150 + Math.random() * 40, 0.22, { type: 'bandpass', end: 105, pos: p, range: 32 }); if (Math.random() < 0.12) fx.smoke(f.x, f.y + 0.4, f.z, '#8b8c8d', 0.12, 1.2, 0.5, 0.16); } }
    }
    on.sort((a, c) => a[0] - c[0]); this.lights.forEach((l, i) => { const f = on[i]?.[1]; if (f) l.position.set(f.x, f.y - 0.48, f.z); l.intensity += ((f ? 9 * (0.97 + Math.sin(t * 31) * 0.02) : 0) - l.intensity) * Math.min(1, dt * 9); });
    for (const [id, v] of this.live) if (!ids.has(id)) { this.scene.remove(v.root); this.live.delete(id); }
  }
}
