import { GUARD } from '../sim/config.js';
import { kin } from '../sim/guard.js';
import * as THREE from 'three';
import { lit } from '../sim/base.js';
import { P, ball, box, cyl, merge, torus } from './parts.js';
import { propMats } from './props3d.js';
import { WINDOWS } from '../sim/config.js';
import { HOMEWARE, genset, standStove } from './homeware3d.js';
import { stripGeo } from './wires3d.js';
import { itemModel } from './items3d.js';

/* Власний дім на екрані: скриня, дошки на вікнах, двері, ворота, генератор, лампи, побутові речі (моделі в homeware3d.js). Правила в sim/base.js. Світло: сталі два PointLight на найближчі лампи, щоб матеріали не перезбиралися. */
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
/** Дошки на одній стулці вікна: від завіс (x = 0) до середини вікна, з обох боків скла: знадвору з поперечками, зсередини вужчі, щоб видно було раму й ручку. o: у який бік по z двір. */
function boards(w, h, seed, o) {
  const k = Math.max(3, Math.round(h / 0.2)), q = h / k; return merge([...n(k, (i) => { const a = Math.sin(seed * 3.1 + i * 2.7) * 0.02, y = (i + 0.5) * q, c = W[(i * 3 + seed + 8) % 4]; return [b('wood', w - 0.01 - Math.abs(Math.sin(seed + i)) * 0.015, q - 0.012, 0.022, c, [w / 2, y, o * 0.042], [0, 0, a], 0.003), ...[0.16, 0.84].map((u) => nail(w * u, y, o * 0.079))]; }), ...n(k, (i) => { const c = W[(i * 5 + seed + 9) % 4], y = (i + 0.5) * q, m = w - 0.17, l = i && i < k - 1 ? q - 0.014 : q - 0.05; return [b('wood', m, l, 0.02, c, [w / 2 - 0.005, y + (i ? i < k - 1 ? 0 : -0.02 : 0.02), -o * 0.04], [0, 0, Math.cos(seed * 2.3 + i) * 0.012], 0.003), ...[0.12, 0.88].map((u) => nail(0.08 + m * u, y, -o * 0.052))]; }), ...[0.16, 0.84].map((u) => b('wood', 0.09, h - 0.1, 0.022, W[1], [w * u, h / 2, o * 0.064], undefined, 0.003)), b('wood', Math.hypot(w * 0.6, h * 0.8), 0.08, 0.018, W[3], [w / 2, h / 2, o * 0.062], [0, 0, Math.atan2(h * 0.8, w * 0.6)], 0.003)]);
}
const FIXED = {
  /** Велика дорожня скриня: дошки, залізні пасмуги, замок, ручки. */
  chest: () => merge([...n(4, (i) => b('wood', 0.98, 0.105, 0.56, W[i], [0, 0.09 + i * 0.108, 0], undefined, 0.006)), ...n(7, (i) => { const a = -H + (i + 0.5) * Math.PI / 7; return b('wood', 0.98, 0.135, 0.026, W[(i * 3) % 4], [0, 0.475 + Math.cos(a) * 0.13, Math.sin(a) * 0.265], [a + H, 0, 0], 0.003); }), ...[-0.34, 0.34].flatMap((x) => [b('metal', 0.05, 0.45, 0.575, DK, [x, 0.25, 0], undefined, 0.004), ...n(7, (i) => { const a = -H + (i + 0.5) * Math.PI / 7; return b('metal', 0.05, 0.14, 0.012, DK, [x, 0.48 + Math.cos(a) * 0.14, Math.sin(a) * 0.278], [a + H, 0, 0]); })]), b('metal', 0.11, 0.13, 0.03, '#8d8468', [0, 0.43, 0.292], undefined, 0.006), P('metal', torus(0.03, 0.007, 16, Math.PI), IR, [0, 0.365, 0.306], [0, 0, Math.PI]), b('metal', 0.075, 0.07, 0.03, '#a58c4a', [0, 0.335, 0.308], undefined, 0.006), ...[-1, 1].map((s) => P('metal', torus(0.075, 0.011, 16, Math.PI), IR, [s * 0.505, 0.33, 0], [0, H, Math.PI]))]),
  gen: () => merge(genset()), stove: () => merge(standStove()), fridge: () => merge(HOMEWARE.minifridge()), charger: () => merge(HOMEWARE.charger()), strip: stripGeo,
  /** Охоронний пристрій: польова тринога, зелений ящик із приладом, антена й дріт у землю. */
  ward: () => merge([...[0, 1, 2].map((i) => { const a = i * Math.PI * 2 / 3 + 0.5; return P('metal', cyl(0.014, 0.018, 0.78, 10), DK, [Math.cos(a) * 0.15, 0.36, Math.sin(a) * 0.15], [Math.sin(a) * 0.4, 0, -Math.cos(a) * -0.4]); }), ...[0, 1, 2].map((i) => { const a = i * Math.PI * 2 / 3 + 0.5; return P('matte', cyl(0.035, 0.04, 0.02, 14), '#1c1c1d', [Math.cos(a) * 0.29, 0.01, Math.sin(a) * 0.29]); }), P('metal', cyl(0.05, 0.05, 0.05, 18), DK, [0, 0.71, 0]),
    b('metal', 0.36, 0.3, 0.22, '#4c5638', [0, 0.88, 0], undefined, 0.016), b('metal', 0.37, 0.02, 0.23, '#3b442c', [0, 0.985, 0], undefined, 0.004), b('matte', 0.25, 0.17, 0.012, '#23261f', [-0.035, 0.885, 0.112], undefined, 0.006), b('matte', 0.13, 0.05, 0.006, '#93a56a', [-0.085, 0.94, 0.12], undefined, 0.003), ...n(12, (i) => b('matte', 0.022, 0.017, 0.01, '#c9c3ae', [0.018 + (i % 3) * 0.03, 0.945 - Math.floor(i / 3) * 0.026, 0.121], undefined, 0.002)), ...[0, 1].map((i) => P('metal', cyl(0.013, 0.013, 0.02, 14), '#8d8f8a', [-0.115 + i * 0.05, 0.86, 0.122], [H, 0, 0])), P('metal', cyl(0.017, 0.017, 0.02, 16), '#8f3a24', [0.14, 0.82, 0.115], [H, 0, 0]),
    ...[-1, 1].flatMap((s) => [b('metal', 0.012, 0.04, 0.05, DK, [s * 0.186, 0.93, 0]), P('metal', torus(0.035, 0.005, 14, Math.PI), IR, [s * 0.19, 0.95, 0], [0, H, 0])]), ...n(5, (i) => b('matte', 0.004, 0.012, 0.13, '#23261f', [0.182, 0.8 + i * 0.022, 0])),
    P('metal', cyl(0.004, 0.007, 0.62, 8), '#a9aaa4', [-0.13, 1.33, -0.05]), P('metal', ball(0.011, 2), '#a9aaa4', [-0.13, 1.645, -0.05]), P('matte', cyl(0.016, 0.02, 0.05, 12), '#1c1c1d', [-0.13, 1.02, -0.05]), P('metal', cyl(0.07, 0.012, 0.035, 20), '#8d8f8a', [0.1, 1.07, -0.03], [0.5, 0, 0]), P('metal', cyl(0.008, 0.008, 0.08, 8), DK, [0.1, 1.03, -0.03]), P('matte', cyl(0.007, 0.007, 0.86, 8), '#1c1c1d', [0.03, 0.42, -0.12], [0.06, 0, 0.03])]),
  bulb: () => merge([P('matte', cyl(0.035, 0.045, 0.03, 14), '#d8d2c4', [0, -0.015, 0]), P('matte', cyl(0.005, 0.005, 0.32, 6), '#d8d2c4', [0, -0.18, 0]), P('matte', cyl(0.018, 0.021, 0.06, 12), '#1f2022', [0, -0.36, 0])]),
};
/** Коробка кодового замка: дванадцять кнопок, віконце, антивандальна рамка. */
const keypad = () => merge([b('metal', 0.1, 0.165, 0.03, '#5c605e', [0, 0, 0], undefined, 0.007), b('matte', 0.084, 0.148, 0.008, '#212425', [0, 0, 0.014], undefined, 0.004), b('matte', 0.06, 0.02, 0.004, '#7f9a5c', [0, 0.055, 0.019], undefined, 0.002), ...n(12, (i) => b('metal', 0.018, 0.015, 0.008, '#c9c8bf', [-0.024 + (i % 3) * 0.024, 0.026 - Math.floor(i / 3) * 0.0215, 0.02], undefined, 0.003)), ...[-1, 1].flatMap((s) => [-1, 1].map((q) => P('metal', cyl(0.004, 0.004, 0.004, 8), IR, [s * 0.042, q * 0.074, 0.017], [H, 0, 0])))]);
const LED = new THREE.SphereGeometry(0.011, 10, 8), GREEN = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 0.6), toneMapped: false }), RED = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.35, 0.2), toneMapped: false }), DARK = new THREE.MeshStandardMaterial({ color: '#33302b', roughness: 0.4 });
const stake = () => merge([P('metal', cyl(0.012, 0.016, 0.62, 8), '#77796f', [0, 0.2, 0]), P('matte', cyl(0.026, 0.026, 0.07, 14), '#2a2c29', [0, 0.53, 0]), P('matte', cyl(0.03, 0.03, 0.012, 14), '#c08a2c', [0, 0.572, 0])]), CAP = new THREE.SphereGeometry(0.018, 10, 8).translate(0, 0.585, 0);
const OFF = new THREE.MeshStandardMaterial({ color: '#cfc9b4', roughness: 0.2, metalness: 0.1 }), ON = new THREE.MeshBasicMaterial({ color: '#ffe6b0', toneMapped: false }), GLASS = new THREE.SphereGeometry(0.034, 16, 12).scale(1, 1.2, 1).translate(0, -0.425, 0), GEO = {};
const mesh = (key, make) => { const m = new THREE.Mesh(GEO[key] ??= make(), propMats); m.castShadow = m.receiveShadow = true; return m; };

export class BaseView {
  constructor(scene) { this.scene = scene; this.live = new Map(); this.hum = 0; this.rings = new Map(); this.lights = [0, 1].map(() => { const l = new THREE.PointLight('#ffc98a', 0, 11, 1.4); scene.add(l); return l; }); }
  build(f) {
    const root = new THREE.Group(), v = { root, a: f.open ? 1 : 0 }, w = f.w?.toFixed(2), h = f.h?.toFixed(2); root.position.set(f.x, f.y, f.z); root.rotation.y = f.rot;
    if (f.kind === 'door' || f.kind === 'gate') {
      const two = f.kind === 'gate', in_ = two ? 0.11 : 0.07, L = (f.w - in_ * 2) / (two ? 2 : 1) - 0.01, T = f.h - (two ? 0.05 : 0.09); root.add(mesh(`j${two}${w}${h}`, () => (two ? post : jamb)(f.w, f.h)));
      v.leaves = (two ? [1, -1] : [1]).map((s) => { const m = mesh(`l${two}${s}${w}${h}`, () => leaf(L, T, s, two)); m.position.set(-s * (f.w / 2 - in_), 0.015, 0); m.userData.s = s; root.add(m); return m; });
    } else if (f.kind === 'boards') v.shut = [-1, 1].map((s) => { const o = s * (f.inn ?? 1), m = mesh(`b${w}${h}${f.id % 5}${o}${s}`, () => boards(f.w / 2 - 0.045, f.h, f.id % 5 + s, o)); m.position.x = s * (f.w / 2 - 0.041); m.userData.s = s; root.add(m); return m; }); else { root.add((v.body = mesh(f.kind, FIXED[f.kind]))); if (f.kind === 'strip') { v.pilot = new THREE.Mesh(LED, DARK); v.pilot.position.set(0.203, 0.058, 0); v.pilot.scale.setScalar(0.7); root.add(v.pilot); } if (f.kind === 'ward') { v.led = new THREE.Mesh(LED, GREEN); v.led.position.set(0.14, 0.945, 0.12); root.add(v.led); } if (f.kind === 'bulb') { v.glass = new THREE.Mesh(GLASS, OFF); root.add(v.glass); } }
    this.scene.add(root); this.live.set(f.id, v); return v;
  }
  /** Коробка коду на дверях чи скрині: з'являється разом із замком. */
  pad(v, f) {
    if (v.locks) { for (const q of v.locks) q.removeFromParent(); v.locks = null; } if (!f.lock || f.kind === 'ward') return; v.locks = [];
    const put = (at, x, y, z, ry = 0) => { const m = mesh('keypad', keypad), l = new THREE.Mesh(LED, RED); m.position.set(x, y, z); m.rotation.y = ry; l.position.set(0.034, 0.055, 0.02); l.scale.setScalar(0.6); m.add(l); at.add(m); v.locks.push(m); };
    if (v.leaves) { const m = v.leaves[0], s = m.userData.s, L = f.w / v.leaves.length - 0.12, g = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox); for (const [z, r] of [[g.max.z + 0.005, 0], [g.min.z - 0.005, Math.PI]]) put(m, s * L * 0.82, Math.min(1.28, f.h * 0.6), f.kind === 'gate' ? z : Math.sign(z) * Math.min(Math.abs(z), 0.045), r); } else put(v.root, 0.17, 0.34, 0.31);
  }
  /** Кілочки з вогниками вздовж межі: видно, де починається приватне. */
  ring(world, h, own) {
    const out = [], m = GUARD.ring; for (const r of h.rects) { const X = [r.minX - m, r.maxX + m], Z = [r.minZ - m, r.maxZ + m], w = X[1] - X[0], d = Z[1] - Z[0]; for (const [a, len, f] of [[0, w, (k) => [X[0] + k * w, Z[0]]], [1, d, (k) => [X[1], Z[0] + k * d]], [2, w, (k) => [X[1] - k * w, Z[1]]], [3, d, (k) => [X[0], Z[1] - k * d]]]) { const q = Math.max(1, Math.round(len / 2.6)); for (let i = 0; i < q; i++) { const [x, z] = f(i / q), y = world.map.terrain.height(x, z); if (world.map.isRoad(x, z) || h.rects.some((o) => o !== r && x > o.minX - m + 0.1 && x < o.maxX + m - 0.1 && z > o.minZ - m + 0.1 && z < o.maxZ + m - 0.1) || world.map.buildingAt?.(x, z)) continue; out.push([x, y, z, a]); } } }
    const g = new THREE.Group(), post = new THREE.InstancedMesh(GEO.stake ??= stake(), propMats, out.length), tip = new THREE.InstancedMesh(CAP, own ? GREEN : RED, out.length), M = new THREE.Matrix4(); post.castShadow = true; out.forEach(([x, y, z], i) => { M.makeTranslation(x - h.x, y - h.y, z - h.z); post.setMatrixAt(i, M); tip.setMatrixAt(i, M); }); g.position.set(h.x, h.y, h.z); g.add(post, tip); post.frustumCulled = tip.frustumCulled = false; this.scene.add(g); return { g, tip, post };
  }
  wards(world, cam, t, me) {
    const seen = new Set(); for (const f of world.forts) { if (f.kind !== 'ward' || Math.hypot(f.x - cam.x, f.z - cam.z) > 110) continue; const h = world.homes.find((q) => q.id === f.home); if (!h || h.unit) continue; const own = kin(h, me), key = `${f.id}|${own}|${h.rects.length}`; seen.add(key); const r = this.rings.get(key) ?? this.rings.set(key, this.ring(world, h, own)).get(key); r.tip.visible = (t + h.id) % 2.4 < 2.2; }
    for (const [k, r] of this.rings) if (!seen.has(k)) { this.scene.remove(r.g); r.post.dispose(); r.tip.dispose(); this.rings.delete(k); }
  }
  update(world, cam, dt, t, fx, sound, me = { id: null }) {
    this.wards(world, cam, t, me);
    const ids = new Set(), on = []; this.hum -= dt; const tick = this.hum < 0; if (tick) this.hum = 0.085;
    for (const f of world.forts) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d > 160) continue; ids.add(f.id); const v = this.live.get(f.id) ?? this.build(f);
      if (v.shut) { v.a = f.open ? Math.min(1, v.a + dt * 2.6) : Math.max(0, v.a - dt * 3.2); const k = v.a * v.a * (3 - 2 * v.a); for (const m of v.shut) m.rotation.y = (m.userData.s > 0 ? Math.PI : 0) + m.userData.s * (f.inn ?? 1) * k * WINDOWS.swing; }
      if (v.leaves) { v.a += ((f.open ? 1 : 0) - v.a) * Math.min(1, dt * 7); for (const m of v.leaves) m.rotation.y = v.a * 1.75 * (f.side ?? 1) * m.userData.s; }
      if (v.lock !== !!f.lock) { v.lock = !!f.lock; this.pad(v, f); } if (v.led) v.led.material = t % 1.6 < 0.2 ? DARK : f.lock ? GREEN : RED; if (v.locks) for (const q of v.locks) q.children[0].material = f.lock === 'new' ? t % 0.8 < 0.4 ? DARK : GREEN : f.open && f.kind !== 'chest' ? GREEN : RED;
      if (v.pilot) v.pilot.material = !f.off && lit(world, f) ? RED : DARK;
      if (v.glass) { const l = lit(world, f); v.glass.material = l ? ON : OFF; if (l) on.push([d + Math.abs(f.y - cam.y - 1) * 3, f]); }
      if (f.kind === 'charger' && v.had !== !!f.bat) { v.had = !!f.bat; if (v.bat) { v.root.remove(v.bat); v.bat = null; } if (f.bat) { v.bat = itemModel({ item: 'battery', att: {} }); v.bat.position.set(0.3, 0, 0.02); v.root.add(v.bat); } }
      if (f.kind === 'gen') { v.body.position.set(f.on ? Math.sin(t * 91) * 0.0025 : 0, f.on ? Math.abs(Math.sin(t * 73)) * 0.003 : 0, 0); if (f.on && d < 34 && tick) { const p = { x: f.x, y: f.y + 0.4, z: f.z }; sound.hiss(0.09, 150 + Math.random() * 40, 0.22, { type: 'bandpass', end: 105, pos: p, range: 32 }); if (Math.random() < 0.12) fx.smoke(f.x, f.y + 0.4, f.z, '#8b8c8d', 0.12, 1.2, 0.5, 0.16); } }
    }
    on.sort((a, c) => a[0] - c[0]); this.lights.forEach((l, i) => { const f = on[i]?.[1]; if (f) l.position.set(f.x, f.y - 0.48, f.z); l.intensity += ((f ? 9 * (0.97 + Math.sin(t * 31) * 0.02) : 0) - l.intensity) * Math.min(1, dt * 9); });
    for (const [id, v] of this.live) if (!ids.has(id)) { this.scene.remove(v.root); this.live.delete(id); }
  }
}
