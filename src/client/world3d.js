import * as THREE from 'three';
import { P, ball, cyl, merge, MATS } from './parts.js';
import { BedView, StashView } from './garden3d.js';
import { CampView } from './campfire3d.js';
import { Flame, flameMat } from './flame.js';
import { itemModel } from './items3d.js';
import { HotSigns } from './hotsigns.js';
import { FISH } from '../sim/fishing.js';

/* Дощ, вогнища й кинуте каміння. */
const DROPS = 2600, BOX = 26;

export class World3D {
  constructor(scene, map) {
    this.scene = scene; this.map = map; this.beds = new BedView(scene); this.stashes = new StashView(scene); this.hot = new HotSigns(scene, map); this.fires = new Map(); this.stones = new Map(); this.glow = new Map(); this.stoneGeo = merge([P('matte', ball(0.045, 1), '#8a877f', [0, 0, 0], [0, 0, 0], [1.2, 0.8, 1])]);
    const n = DROPS, pos = new Float32Array(n * 6), g = new THREE.BufferGeometry(); this.seed = Array.from({ length: n }, () => [Math.random() * BOX, Math.random() * 14, Math.random() * BOX, 0.8 + Math.random() * 0.4]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b9c7d0', transparent: true, opacity: 0.32, depthWrite: false })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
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
  update(world, cam, dt, t, fx) {
    this.hot.update(world, cam, dt);
    this.angle(world, t); this.beds.update(world, t); this.stashes.update(world);
    flameMat.uniforms.t.value = t;
    // Дощ навколо камери; під дахом краплі не падають
    const k = world.weather.rain; this.rain.visible = k > 0.03;
    if (this.rain.visible) {
      const a = this.rain.geometry.attributes.position.array, n = Math.floor(DROPS * Math.min(1, k * 1.1)), roofs = this.map.buildings.filter((b) => b.inside && Math.hypot(b.x - cam.x, b.z - cam.z) < 32).map((b) => b.inside), wrap = (v, m) => ((v % m) + m) % m;
      for (let i = 0; i < n; i++) {
        const s = this.seed[i], x = cam.x - BOX / 2 + wrap(s[0] - cam.x, BOX), z = cam.z - BOX / 2 + wrap(s[2] - cam.z, BOX), y = cam.y - 5 + wrap(s[1] - t * 13 * s[3] - cam.y, 14), hid = roofs.some((r) => x > r.minX - 0.4 && x < r.maxX + 0.4 && z > r.minZ - 0.4 && z < r.maxZ + 0.4), o = i * 6;
        a[o] = x; a[o + 1] = hid ? -99 : y; a[o + 2] = z; a[o + 3] = x + 0.03; a[o + 4] = hid ? -99 : y + 0.42; a[o + 5] = z + 0.02;
      }
      this.rain.geometry.setDrawRange(0, n * 2); this.rain.geometry.attributes.position.needsUpdate = true; this.rain.material.opacity = 0.16 + k * 0.2;
    }
    let best = 60, lit = null; const ids = new Set();
    for (const f of world.fires) {
      ids.add(f.id); let m = this.fires.get(f.id);
      if (!m) { m = new CampView(f); this.scene.add(m.root); this.fires.set(f.id, m); }
      const on = f.fuel > 0, d = Math.hypot(f.x - cam.x, f.z - cam.z), hot = m.update(f, t, d < 25); if (hot && Math.random() < dt * 7) fx.smoke(f.x, f.y + (f.level > 2 ? 0.7 : 0.62), f.z, '#dfe3e2', 0.2, 1.4, 0.7, 0.22);
      if (on && d < best) { best = d; lit = f; } if (on && d < 60 && Math.random() < dt * 5) fx.smoke(f.x, f.y + 0.7, f.z, '#6d6a66', 0.35, 2.6, 1.1, 0.3);
    }
    for (const [id, m] of this.fires) if (!ids.has(id)) { this.scene.remove(m.root); this.fires.delete(id); }
    this.near = lit ? Math.max(0, 1 - best / 16) : 0; this.light.intensity = lit ? 13.5 * (0.85 + Math.sin(t * 13) * 0.07 + Math.sin(t * 31) * 0.08) : 0; if (lit) this.light.position.set(lit.x, lit.y + 1.15, lit.z);
    // Вогонь поза вогнищем: у руках або кинутий. Світить найближчий, якщо поруч нема багаття
    const held = [...world.players.values()].find((p) => p.alive && p.gear.carry?.lit), glow = [...(world.glow ?? [])].map((l) => ({ it: l.it, x: l.x, y: l.y + 0.35, z: l.z, d: Math.hypot(l.x - cam.x, l.z - cam.z), id: l.id })).sort((a, b) => a.d - b.d), near = held ? { it: held.gear.carry, x: held.x - Math.sin(held.yaw) * 0.5, y: held.y + 1.75, z: held.z - Math.cos(held.yaw) * 0.5, d: 0 } : glow[0]; this.light.color.set('#ff9a4a');
    if (near && best > 7 && near.d < 60) { const [c, k] = { flare: ['#ff3b2a', 26], lamp: ['#ffb45e', 6.5] }[near.it.item] ?? ['#ff9a4a', 13]; this.light.color.set(c); this.light.intensity = k * (0.88 + Math.sin(t * 17) * 0.06 + Math.sin(t * 29) * 0.06); this.light.position.set(near.x, near.y, near.z); }
    const live = new Set(); for (const g of glow) { if (g.d > 90) continue; live.add(g.id); let q = this.glow.get(g.id); if (!q) { q = new Flame(...({ flare: [0.05, 0.16], lamp: [0.018, 0.06] }[g.it.item] ?? [0.07, 0.26])); q.root.children.forEach((m) => { m.renderOrder = 1; }); this.scene.add(q.root); this.glow.set(g.id, q); } q.root.position.set(g.x, g.y - (g.it.item === 'lamp' ? 0.28 : 0.31), g.z); if (Math.random() < dt * (g.it.item === 'flare' ? 9 : 2)) fx.smoke(g.x, g.y, g.z, g.it.item === 'flare' ? '#c9a09a' : '#6d6a66', 0.12, 1.6, 0.5, 0.25); }
    for (const [id, q] of this.glow) if (!live.has(id)) { this.scene.remove(q.root); this.glow.delete(id); }
    for (const c of world.clouds ?? []) if (Math.random() < dt * 14 && Math.hypot(c.x - cam.x, c.z - cam.z) < 90) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r * 0.8; fx.smoke(c.x + Math.cos(a) * r, c.y - 0.2 + Math.random() * 0.9, c.z + Math.sin(a) * r, Math.random() < 0.5 ? '#8fa03c' : '#6f7d2e', 1.1, 2.6, 0.12, 0.34 * Math.min(1, c.t / 3)); }
    const seen = new Set(); for (const s of world.stones) { seen.add(s.id); let m = this.stones.get(s.id); if (!m) { m = new THREE.Mesh(s.kind === 'quill' ? (this.quillGeo ??= itemModel({ item: 'quill', count: 1 }).children[0].geometry) : this.stoneGeo, MATS); if (s.kind === 'quill') m.scale.setScalar(1.7); m.castShadow = true; this.scene.add(m); this.stones.set(s.id, m); } m.position.set(s.x, s.y + 0.03, s.z); if (s.kind === 'quill') { if (!s.grounded) m.rotation.set(Math.atan2(s.vy, Math.hypot(s.vx, s.vz)), Math.atan2(-s.vx, -s.vz), 0, 'YXZ'); } else if (!s.grounded) m.rotation.x += dt * 12; }
    for (const [id, m] of this.stones) if (!seen.has(id)) { this.scene.remove(m); this.stones.delete(id); }
  }
}
