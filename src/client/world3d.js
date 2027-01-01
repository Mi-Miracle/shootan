import { VEHICLES } from '../sim/vehicles.js';
import * as THREE from 'three';
import { SMOKES } from '../sim/armory.js';
import { HOLD, hasHold, outOf, toHull } from '../sim/hold.js';
import { ITEMS } from '../sim/items.js';
import { P, ball, cyl, merge, MATS } from './parts.js';
import { BedView, StashView } from './garden3d.js';
import { CampView } from './campfire3d.js';
import { HobView } from './homeware3d.js';
import { clodGeo } from './clods3d.js';
import { Flame, flameMat } from './flame.js';
import { itemKey, itemModel } from './items3d.js';
import { HotSigns } from './hotsigns.js';
import { FISH } from '../sim/fishing.js';
import { smokeSize } from '../sim/blasts.js';
import { airIn } from '../sim/breachdata.js';

/* Дощ, вогнища й кинуте каміння. */
const DROPS = 2600, BOX = 26;

/** Дах над головою того, хто в житловій будці: туди дощ і сніг не малюємо. */
const vans = (world, cam) => world.vehicles.filter((v) => !VEHICLES[v.type].post || cam.y < v.y + 2.66).filter((v) => VEHICLES[v.type].house && Math.hypot(v.x - cam.x, v.z - cam.z) < 5 && cam.y > v.y + 1.5 && cam.y < v.y + 3.5).map((v) => { const x = v.x + Math.sin(v.yaw) * 1.1, z = v.z + Math.cos(v.yaw) * 1.1; return { minX: x - 2.2, maxX: x + 2.2, minZ: z - 2.2, maxZ: z + 2.2 }; }).concat(world.rides.filter((r) => hasHold(r) && Math.abs(r.x - cam.x) < 14 && Math.abs(r.z - cam.z) < 14).flatMap((r) => { const [X, Y, Z] = toHull(r, cam.x, cam.y, cam.z); return Math.abs(X) > HOLD.wall || Y < 0 || Y > HOLD.roof || Z > HOLD.z1 + 2 ? [] : [-7, -5, -3, -1, 1, 3].map((z) => { const [x, , q] = outOf(r, 0, 2, z); return { minX: x - 1.9, maxX: x + 1.9, minZ: q - 1.9, maxZ: q + 1.9 }; }); }));
/** Сигнальна ракета в небі: біла цятка в кольоровому сяйві. */
let ray = null; const halo = (c) => {
  if (!ray) { const q = document.createElement('canvas'); q.width = q.height = 64; const x = q.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.12, 'rgba(255,255,255,.8)'); g.addColorStop(0.4, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); ray = new THREE.CanvasTexture(q); }
  const g = new THREE.Group(), put = (color, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ray, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); s.scale.setScalar(k); g.add(s); }; put(c, 3.2); put('#ffffff', 0.7); return g;
};
export class World3D {
  constructor(scene, map) {
    this.scene = scene; this.map = map; this.beds = new BedView(scene); this.stashes = new StashView(scene); this.hot = new HotSigns(scene, map); this.fires = new Map(); this.stones = new Map(); this.glow = new Map(); this.pools = new Map(); this.stoneGeo = merge([P('matte', ball(0.045, 1), '#8a877f', [0, 0, 0], [0, 0, 0], [1.2, 0.8, 1])]);
    const n = DROPS, pos = new Float32Array(n * 6), g = new THREE.BufferGeometry(); this.seed = Array.from({ length: n }, () => [Math.random() * BOX, Math.random() * 14, Math.random() * BOX, 0.8 + Math.random() * 0.4]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b9c7d0', transparent: true, opacity: 0.32, depthWrite: false })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    { const F = new THREE.BufferGeometry(); F.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'), h = q.createRadialGradient(16, 16, 2, 16, 16, 15); h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = h; q.fillRect(0, 0, 32, 32); this.flakes = new THREE.Points(F, new THREE.PointsMaterial({ color: '#eef2f7', map: new THREE.CanvasTexture(c), size: 0.075, transparent: true, depthWrite: false })); this.flakes.frustumCulled = false; this.flakes.visible = false; scene.add(this.flakes); this.drift = 0; }
    this.light = new THREE.PointLight('#ff9340', 0, 17, 1.3); scene.add(this.light); // одне світло на найближче вогнище, щоб не перезбирати матеріали
  }
  /** Поплавець і волосінь того, хто рибалить. */
  angle(world, t) {
    const p = [...world.players.values()].find((q) => q.alive && q.action?.type === 'fish'), a = p?.action; if (!a) { if (this.float) this.float.visible = this.line.visible = false; if (this.prey) { this.scene.remove(this.prey); this.prey = null; } return; }
    if (!this.float) { this.float = new THREE.Mesh(merge([P('matte', ball(0.032, 2), '#c4412c', [0, 0.012, 0]), P('matte', ball(0.031, 2), '#eee7d2', [0, -0.006, 0]), P('matte', cyl(0.004, 0.004, 0.1, 8), '#c4412c', [0, 0.06, 0])]), MATS); this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(39), 3)), new THREE.LineBasicMaterial({ color: '#dfe6e4', transparent: true, opacity: 0.55 })); this.line.frustumCulled = false; this.scene.add(this.float, this.line); }
    const fight = a.fight, fly = Math.min(1, a.t / 0.55), F = 1.4 * (Math.cos(p.pitch) - 0.31 * Math.sin(p.pitch)), s = this.tip ? [this.tip.x, this.tip.y, this.tip.z] : [p.x - Math.sin(p.yaw) * F, p.y + 1.65 + 1.4 * Math.sin(p.pitch), p.z - Math.cos(p.yaw) * F]; // кінчик вудки на екрані
    const sunk = fight ? -0.1 : a.on ? -0.05 - Math.abs(Math.sin(t * 13)) * 0.07 : Math.sin(t * 1.9) * 0.012, wob = fight ? (a.hard ? 0.35 : 0.12) : a.on ? 0.05 : 0, side = Math.sin(t * (a.hard ? 5 : 1.7)) * wob, end = [a.at.x - a.dir[1] * side, sunk, a.at.z + a.dir[0] * side], f = this.float.position.set(...end.map((v, i) => s[i] + (v - s[i]) * fly)); f.y += Math.sin(fly * 3.14) * 1.1;
    this.float.rotation.set(Math.sin(t * 1.3) * 0.12 + (a.on || fight ? 0.5 : 0), 0, 0.1); this.float.visible = a.float; const sag = fight ? 0.1 * (1 - Math.min(1, fight.pull * 1.6)) : a.on ? 0.04 : 0.28;
    const P3 = this.line.geometry.attributes.position; for (let i = 0; i < 13; i++) { const k = i / 12; P3.setXYZ(i, s[0] + (f.x - s[0]) * k, s[1] + (f.y + (a.float ? 0.08 : 0) - s[1]) * k - Math.sin(k * 3.14) * sag, s[2] + (f.z - s[2]) * k); } P3.needsUpdate = true; this.line.visible = true;
    if (this.prey?.userData.id !== fight?.id) { if (this.prey) this.scene.remove(this.prey); this.prey = null; if (fight) { this.prey = itemModel({ item: fight.id, count: 1 }); this.prey.userData.id = fight.id; const [lo, hi] = FISH[fight.id].kg; this.prey.scale.setScalar(0.85 + 0.6 * Math.min(1, (fight.kg - lo) / (hi - lo))); this.scene.add(this.prey); } }
    if (this.prey) { const up = a.hard ? Math.max(0, Math.sin(t * 6)) ** 3 : 0; this.prey.position.set(f.x, -0.11 + up * 0.16, f.z); this.prey.rotation.set(0, Math.atan2(-a.dir[0], -a.dir[1]) + (a.hard ? Math.PI : 0) + Math.sin(t * (a.hard ? 17 : 7)) * 0.35, Math.PI / 2 - 0.2 + Math.sin(t * 8) * 0.25 * (a.hard ? 1 : 0.3), 'YXZ'); }
  }
  /** Підвал із лампами: світить найближча до гравця, на переході гасне одна й розгоряється друга. Повертає 0..1: наскільки ми під землею. */
  cellar(cam, dt, t) {
    const den = this.map.terrain.denAt?.(cam.x, cam.z); if (den && cam.y < den.roof + 0.1) { const V = den.void, k = Math.min(cam.x - V.minX, V.maxX - cam.x, cam.z - V.minZ, V.maxZ - cam.z); this.lamp = null; return Math.max(0, Math.min(1, k / 0.7)) * (den.sink > 2 ? 0.8 : 0.5); } // сховок без ламп
    const b = this.map.buildings.find((q) => q.lights && Math.abs(q.x - cam.x) < 14 && Math.abs(q.z - cam.z) < 14), deep = b ? Math.min(1, Math.max(0, (b.y + 4.1 - cam.y) / 1.6)) : 0; if (!deep) { this.lamp = null; return 0; }
    const d = (l) => Math.hypot(l.x - cam.x, l.z - cam.z), l = b.lights.reduce((a, q) => (d(q) < d(a) ? q : a)); if (!this.lamp) { this.lamp = l; this.glim = 0; }
    if (this.lamp !== l) { if ((this.glim -= dt * 5) <= 0) this.lamp = l; } else this.glim = Math.min(1, this.glim + dt * 3); const { x, y, z } = this.lamp; this.light.color.set('#ffc27a'); this.light.position.set(x, y, z); this.light.intensity = 15 * this.glim * deep * (0.96 + Math.sin(t * 23) * Math.sin(t * 3.1) * 0.05); return deep;
  }
  /** Сніг: пластівці, у хуртовину летять майже вбік. */
  snowfall(world, cam, dt, t) {
    const W = airIn(world, cam.x), k = W.snowing ?? 0, wind = W.wind ?? 0; this.flakes.visible = k > 0.03; if (!this.flakes.visible) return; this.drift += dt * (0.4 + wind * 9); const a = this.flakes.geometry.attributes.position.array, n = Math.floor(DROPS * Math.min(1, k * (0.7 + wind * 0.5))), wrap = (v, m) => ((v % m) + m) % m, roofs = this.map.buildings.filter((b) => b.inside && Math.abs(b.x - cam.x) < 200 && cam.x > b.inside.minX - 26 && cam.x < b.inside.maxX + 26 && cam.z > b.inside.minZ - 26 && cam.z < b.inside.maxZ + 26 && !b.deep).map((b) => b.inside).concat(vans(world, cam)), under = this.map.terrain.height(cam.x, cam.z) > cam.y;
    for (let i = 0; i < n; i++) { const s = this.seed[i], sw = Math.sin(t * 0.9 + i) * 0.35, x = cam.x - BOX / 2 + wrap(s[0] + this.drift * (0.8 + s[3] * 0.3) + sw - cam.x, BOX), z = cam.z - BOX / 2 + wrap(s[2] + this.drift * 0.4 + Math.cos(t * 0.7 + i) * 0.35 - cam.z, BOX), y = cam.y - 5 + wrap(s[1] - t * (1 + wind * 0.8) * s[3] - cam.y, 14), hid = under || roofs.some((r) => x > r.minX - 0.3 && x < r.maxX + 0.3 && z > r.minZ - 0.3 && z < r.maxZ + 0.3), o = i * 3; a[o] = x; a[o + 1] = hid ? -99 : y; a[o + 2] = z; }
    this.flakes.geometry.setDrawRange(0, n); this.flakes.geometry.attributes.position.needsUpdate = true;
  }
  update(world, cam, dt, t, fx) {
    this.hot.update(world, cam, dt);
    this.angle(world, t); this.beds.update(world, t); this.stashes.update(world);
    flameMat.uniforms.t.value = t;
    this.snowfall(world, cam, dt, t);
    // Дощ навколо камери; під дахом краплі не падають
    const k = airIn(world, cam.x).rain; this.rain.visible = k > 0.03;
    if (this.rain.visible) {
      const a = this.rain.geometry.attributes.position.array, n = Math.floor(DROPS * Math.min(1, k * 1.1)), roofs = this.map.buildings.filter((b) => b.inside && Math.hypot(b.x - cam.x, b.z - cam.z) < 32).map((b) => b.inside).concat(vans(world, cam)), wrap = (v, m) => ((v % m) + m) % m;
      for (let i = 0; i < n; i++) {
        const s = this.seed[i], x = cam.x - BOX / 2 + wrap(s[0] - cam.x, BOX), z = cam.z - BOX / 2 + wrap(s[2] - cam.z, BOX), y = cam.y - 5 + wrap(s[1] - t * 13 * s[3] - cam.y, 14), hid = roofs.some((r) => x > r.minX - 0.4 && x < r.maxX + 0.4 && z > r.minZ - 0.4 && z < r.maxZ + 0.4), o = i * 6;
        a[o] = x; a[o + 1] = hid ? -99 : y; a[o + 2] = z; a[o + 3] = x + 0.03; a[o + 4] = hid ? -99 : y + 0.42; a[o + 5] = z + 0.02;
      }
      this.rain.geometry.setDrawRange(0, n * 2); this.rain.geometry.attributes.position.needsUpdate = true; this.rain.material.opacity = 0.16 + k * 0.2;
    }
    let best = 60, lit = null; const ids = new Set();
    for (const f of world.fires) {
      if (f.car !== undefined) continue; ids.add(f.id); let m = this.fires.get(f.id);
      if (!m) { m = f.gas ? new HobView(f, itemModel, itemKey) : new CampView(f); this.scene.add(m.root); this.fires.set(f.id, m); }
      const on = f.fuel > 0, d = Math.hypot(f.x - cam.x, f.z - cam.z), hot = m.update(f, t, d < 25); if (f.gas) { if (hot && Math.random() < dt * 5) fx.smoke(f.x, f.y + 1.1, f.z, '#dfe3e2', 0.16, 1.2, 0.6, 0.2); continue; } if (hot && Math.random() < dt * 7) fx.smoke(f.x, f.y + (f.level > 2 ? 0.7 : 0.62), f.z, '#dfe3e2', 0.2, 1.4, 0.7, 0.22);
      if (on && d < best) { best = d; lit = f; } if (on && d < 60 && Math.random() < dt * 5) fx.smoke(f.x, f.y + 0.7, f.z, '#6d6a66', 0.35, 2.6, 1.1, 0.3);
    }
    for (const [id, m] of this.fires) if (!ids.has(id)) { this.scene.remove(m.root); this.fires.delete(id); }
    this.near = lit ? Math.max(0, 1 - best / 16) : 0; this.light.intensity = lit ? 13.5 * (0.85 + Math.sin(t * 13) * 0.07 + Math.sin(t * 31) * 0.08) : 0; if (lit) this.light.position.set(lit.x, lit.y + 1.15, lit.z);
    // Вогонь поза вогнищем: у руках або кинутий. Світить найближчий, якщо поруч нема багаття
    const held = [...world.players.values()].find((p) => p.alive && p.gear.carry?.lit), glow = [...(world.glow ?? [])].map((l) => ({ it: l.it, x: l.x, y: l.y + 0.35, z: l.z, d: Math.hypot(l.x - cam.x, l.z - cam.z), id: l.id })).sort((a, b) => a.d - b.d), near = held ? { it: held.gear.carry, x: held.x - Math.sin(held.yaw) * 0.5, y: held.y + 1.75, z: held.z - Math.cos(held.yaw) * 0.5, d: 0 } : glow[0]; this.light.color.set('#ff9a4a');
    if (near && best > 7 && near.d < (ITEMS[near.it.item].tint ? 160 : 60)) { const [c, k] = { flare: ['#ff3b2a', 26], lamp: ['#ffb45e', 6.5] }[near.it.item] ?? (ITEMS[near.it.item].tint ? [ITEMS[near.it.item].tint, 260] : ['#ff9a4a', 13]); this.light.color.set(c); this.light.intensity = k * (0.88 + Math.sin(t * 17) * 0.06 + Math.sin(t * 29) * 0.06); this.light.position.set(near.x, near.y, near.z); }
    const live = new Set(); for (const g of glow) { const tint = ITEMS[g.it.item].tint; if (g.d > (tint ? 900 : 90)) continue; live.add(g.id); let q = this.glow.get(g.id); if (tint) { if (!q) { q = { root: halo(tint) }; this.scene.add(q.root); this.glow.set(g.id, q); } q.root.position.set(g.x, g.y, g.z); q.root.scale.setScalar((1 + g.d / 60) * (0.9 + Math.sin(t * 31 + g.id) * 0.1)); if (g.d < 200 && Math.random() < dt * 14) fx.smoke(g.x, g.y + 0.2, g.z, tint, 0.35, 1.4, 0.3, 0.35); continue; } if (!q) { q = new Flame(...({ flare: [0.05, 0.16], lamp: [0.018, 0.06] }[g.it.item] ?? [0.07, 0.26])); q.root.children.forEach((m) => { m.renderOrder = 1; }); this.scene.add(q.root); this.glow.set(g.id, q); } q.root.position.set(g.x, g.y - (g.it.item === 'lamp' ? 0.28 : 0.31), g.z); if (Math.random() < dt * (g.it.item === 'flare' ? 9 : 2)) fx.smoke(g.x, g.y, g.z, g.it.item === 'flare' ? '#c9a09a' : '#6d6a66', 0.12, 1.6, 0.5, 0.25); }
    for (const [id, q] of this.glow) if (!live.has(id)) { this.scene.remove(q.root); this.glow.delete(id); }
    const lit2 = new Set(); for (const f of world.blazes ?? []) { // розлитий вогонь і димова завіса
      lit2.add(f.id); let q = this.pools.get(f.id); if (!q) { q = new THREE.Group(); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = f.r * 0.8 * Math.sqrt(i / 13), F = new Flame(0.34 + (i % 3) * 0.05, 0.55 + (i % 4) * 0.13), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; F.root.position.set(x, Math.max(f.y - 0.5, Math.min(f.y + 0.5, this.map.terrain.height(x, z))) - f.y > -0.45 ? Math.max(f.y, this.map.terrain.height(x, z)) - 0.04 : f.y - 0.04, z); F.root.rotation.y = i; F.root.children.forEach((m) => { m.renderOrder = 1; }); q.add(F.root); } this.scene.add(q); this.pools.set(f.id, q); }
      q.children.forEach((c, i) => c.scale.setScalar(Math.max(0.01, Math.min(1, f.t / 3 - (i % 3) * 0.12)))); const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d < 70 && Math.random() < dt * 14) { const a = Math.random() * 6.283, r = Math.random() * f.r; fx.smoke(f.x + Math.cos(a) * r, f.y + 0.9, f.z + Math.sin(a) * r, '#2f2b28', 0.5, 2.2, 1.4, 0.38); } if (d < 60) { this.light.color.set('#ff8a3a'); this.light.intensity = 15 * Math.min(1, f.t / 3) * (0.85 + Math.sin(t * 15) * 0.08 + Math.sin(t * 37) * 0.07); this.light.position.set(f.x, f.y + 1.1, f.z); }
    }
    for (const [id, q] of this.pools) if (!lit2.has(id)) { this.scene.remove(q); this.pools.delete(id); }
    for (const s of world.smokes ?? []) { const R = smokeSize(s); if (R > 0.2 && Math.random() < dt * 11 && Math.hypot(s.x - cam.x, s.z - cam.z) < 120) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.75; fx.smoke(s.x + Math.cos(a) * r, s.y + 0.4 + Math.random() * 1.7, s.z + Math.sin(a) * r, s.c && s.c !== SMOKES.smokecan[1] ? s.c : Math.random() < 0.5 ? '#d9d8d2' : '#c4c5c1', 2.1, 4.6, 0.1, 1); } }
    for (const c of world.clouds ?? []) if (Math.random() < dt * 14 && Math.hypot(c.x - cam.x, c.z - cam.z) < 90) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r * 0.8; fx.smoke(c.x + Math.cos(a) * r, c.y - 0.2 + Math.random() * 0.9, c.z + Math.sin(a) * r, Math.random() < 0.5 ? '#8fa03c' : '#6f7d2e', 1.1, 2.6, 0.12, 0.34 * Math.min(1, c.t / 3)); }
    const seen = new Set(); for (const s of world.stones) { seen.add(s.id); let m = this.stones.get(s.id); if (!m) { m = s.soil ? new THREE.Mesh(clodGeo(s.soil, s.kind === 'clod' ? 0 : 1 + s.id % 2), MATS) : new THREE.Mesh(s.kind === 'quill' ? (this.quillGeo ??= itemModel({ item: 'quill', count: 1 }).children[0].geometry) : this.stoneGeo, MATS); if (s.kind === 'quill') m.scale.setScalar(1.7); m.castShadow = true; this.scene.add(m); this.stones.set(s.id, m); } m.position.set(s.x, s.y + 0.03, s.z); if (s.kind === 'quill') { if (!s.grounded) m.rotation.set(Math.atan2(s.vy, Math.hypot(s.vx, s.vz)), Math.atan2(-s.vx, -s.vz), 0, 'YXZ'); } else if (!s.grounded) { m.rotation.x += dt * (s.kind === 'clod' ? 5 : 12); if (s.kind === 'clod' && Math.random() < dt * 40) fx.matter(s, s.soil === 'stone' ? 'concrete' : 'ground', 2); } }
    for (const [id, m] of this.stones) if (!seen.has(id)) { this.scene.remove(m); this.stones.delete(id); }
  }
}
