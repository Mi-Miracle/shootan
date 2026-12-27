import * as THREE from 'three';
import { P, ball, merge } from './parts.js';

/*
 * Уламки: лише вигляд, на гру не впливають. Дерево, метал і гума розлітаються шматками самої моделі,
 * бетон, пісок і сіно сиплються грудками з пилом, скло дрібними кубиками, дерева й стовпи падають цілими.
 */
const FEEL = { // bounce: відскок, spin: обертання, up: підкидання, drag: тертя
  wood: { bounce: 0.28, spin: 7, up: 2.6, drag: 3.5 }, metal: { bounce: 0.38, spin: 9, up: 2.2, drag: 2 }, rubber: { bounce: 0.6, spin: 6, up: 2.4, drag: 1.2 },
  concrete: { bounce: 0.12, spin: 4, up: 1.3, drag: 6 }, sand: { bounce: 0, spin: 2, up: 1, drag: 9 }, hay: { bounce: 0.05, spin: 3, up: 1.8, drag: 5 },
};
const LUMP = { concrete: ['#8b8a83', '#75736c', 0.15], sand: ['#8d7d58', '#b39c68', 0.14], hay: ['#ab8d45', '#c2a558', 0.16] }, MAX = 150, LIFE = 45;
const smooth = (x) => x * x * (3 - 2 * x);

/** Ділить модель на шматки за клітинками простору. Кожен шматок має центр у нулі та зберігає матеріали. */
const pieces = new WeakMap();
function split(geo) {
  if (pieces.has(geo)) return pieces.get(geo);
  geo.computeBoundingBox(); const { min } = geo.boundingBox, size = geo.boundingBox.getSize(new THREE.Vector3()), n = ['x', 'y', 'z'].map((a) => Math.max(1, Math.min(4, Math.round(size[a] / Math.max(0.28, Math.max(size.x, size.y, size.z) / 4))))), p = geo.attributes.position, cells = new Map(), at = geo.index ? (i) => geo.index.getX(i) : (i) => i, count = geo.index?.count ?? p.count;
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count, materialIndex: 0 }];
  for (const g of groups) for (let i = g.start; i < g.start + g.count; i += 3) {
    const c = ['x', 'y', 'z'].map((a, k) => { const get = a === 'x' ? 'getX' : a === 'y' ? 'getY' : 'getZ', m = (p[get](at(i)) + p[get](at(i + 1)) + p[get](at(i + 2))) / 3; return Math.min(n[k] - 1, Math.max(0, Math.floor((m - min[a]) / (size[a] || 1) * n[k]))); }).join();
    if (!cells.has(c)) cells.set(c, new Map()); const by = cells.get(c); if (!by.has(g.materialIndex)) by.set(g.materialIndex, []); by.get(g.materialIndex).push(at(i), at(i + 1), at(i + 2));
  }
  const out = [];
  for (const by of cells.values()) {
    const total = [...by.values()].reduce((s, l) => s + l.length, 0), g = new THREE.BufferGeometry(); if (total < 18) continue;
    for (const k of ['position', 'normal', 'uv', 'color']) { const src = geo.attributes[k]; if (!src) continue; const a = new Float32Array(total * src.itemSize); let o = 0; for (const l of by.values()) for (const i of l) for (let q = 0; q < src.itemSize; q++) a[o++] = src.array[i * src.itemSize + q]; g.setAttribute(k, new THREE.BufferAttribute(a, src.itemSize)); }
    let s = 0; for (const [m, l] of by) { g.addGroup(s, l.length, m); s += l.length; }
    g.computeBoundingBox(); const center = g.boundingBox.getCenter(new THREE.Vector3()), half = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5); g.translate(-center.x, -center.y, -center.z); out.push({ geo: g, center, thin: Math.min(half.x, half.y, half.z) });
  }
  pieces.set(geo, out); return out;
}

export class Debris {
  constructor(scene, map, fx) {
    this.scene = scene; this.map = map; this.fx = fx; this.list = []; this.falls = []; this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3();
    this.lumps = Object.fromEntries(Object.entries(LUMP).map(([k, [a, b]]) => [k, [a, b].map((c, i) => merge([P('matte', ball(1, 1), c, [0, 0, 0], [i, i * 2, 0], [1.2, 0.75, 0.95])]))]));
  }
  body(geo, mat, x, y, z, quat, scale, mode, vx, vy, vz, thin = 0.03) {
    const m = new THREE.Mesh(geo, mat), F = FEEL[mode] ?? FEEL.wood; m.position.set(x, y, z); if (quat) m.quaternion.copy(quat); if (scale) m.scale.copy(scale); m.castShadow = m.receiveShadow = true; this.scene.add(m);
    const r = () => Math.random() - 0.5; this.list.push({ m, F, vx, vy, vz, ax: new THREE.Vector3(r(), r(), r()).normalize(), w: F.spin * (0.4 + Math.random()), thin, life: LIFE * (0.7 + Math.random() * 0.5), base: m.scale.clone(), rest: false });
    while (this.list.length > MAX) this.scene.remove(this.list.shift().m);
  }
  /** look: [{ geo, mat, m }] зі scenery, e: подія break. */
  smash(look, e) {
    const { mat, dx, dz, power } = e, F = FEEL[mat] ?? FEEL.wood, push = Math.min(9, power * 0.55), r = () => Math.random() - 0.5;
    if (e.kind === 'tree' || e.kind === 'pole') { this.topple(look, e); this.fx.matter({ ...e, y: e.y + 0.4 }, 'wood', 26); return; }
    this.fx.matter({ ...e, y: e.y + 0.4 }, e.kind === 'bush' ? 'leaf' : mat, mat === 'glass' ? 70 : 24, push);
    if (mat === 'glass' || e.kind === 'bush') return;
    if (LUMP[mat]) {
      const size = LUMP[mat][2], box = new THREE.Box3(); for (const l of look) { l.geo.computeBoundingBox(); box.union(l.geo.boundingBox.clone().applyMatrix4(l.m)); } if (box.isEmpty()) return; const s = box.getSize(new THREE.Vector3()), n = Math.min(26, 8 + s.x * s.y * s.z * 7);
      for (let i = 0; i < n; i++) { const k = size * (0.5 + Math.random() * 1.1); this.body(this.lumps[mat][i % 2], look[0].mat, box.min.x + Math.random() * s.x, box.min.y + Math.random() * s.y, box.min.z + Math.random() * s.z, this.q.random(), this.s.set(k, k, k), mat, dx * push * Math.random() + r() * 2, Math.random() * F.up, dz * push * Math.random() + r() * 2, k * 0.6); }
      for (let i = 0; i < 6; i++) this.fx.smoke(e.x + r() * 1.5, e.y + Math.random() * 1.4, e.z + r() * 1.5, mat === 'hay' ? '#b09a5c' : '#9c978b', 0.9, 2.4, 0.35, 0.5); return;
    }
    // Штахетини, дошки, меблі: або цілі дрібні деталі, або шматки моделі
    for (const l of look) for (const c of look.length > 4 ? [{ geo: l.geo, center: null, thin: 0.03 }] : split(l.geo)) {
      if (Math.random() < 0.12) continue; l.m.decompose(this.v, this.q, this.s); const at = c.center ? c.center.clone().applyMatrix4(l.m) : this.v.clone();
      this.body(c.geo, l.mat, at.x, at.y + (c.center ? 0 : 0.02), at.z, this.q, this.s, mat, dx * push * (0.4 + Math.random() * 0.8) + r() * 2.2, F.up * Math.random(), dz * push * (0.4 + Math.random() * 0.8) + r() * 2.2, c.thin * 0.8);
    }
  }
  /** Деталь, що відлетіла від авто. */
  scrap(s, e) { if (!s) return; const r = () => Math.random() - 0.5; this.body(s.geo, s.mat, e.x, e.y, e.z, null, null, 'metal', (e.vx ?? 0) * 0.5 + r() * 3, 1.5 + Math.random() * 2, (e.vz ?? 0) * 0.5 + r() * 3, 0.06); }
  topple(look, e) {
    if (!look.length) return; const g = new THREE.Group(), l = Math.hypot(e.dx, e.dz) || 1; look[0].m.decompose(this.v, this.q, this.s); g.position.copy(this.v); g.position.y += 0.25;
    for (const q of look) { const m = new THREE.Mesh(q.geo, q.mat); m.castShadow = m.receiveShadow = true; m.quaternion.copy(this.q); m.scale.copy(this.s); m.position.y = -0.25; g.add(m); }
    const ax = new THREE.Vector3(e.dz / l, 0, -e.dx / l), T = this.map.terrain, h = 5 * this.s.y, drop = T.height(e.x + e.dx / l * h, e.z + e.dz / l * h) - g.position.y; // лягає за схилом
    this.scene.add(g); this.falls.push({ g, ax, a: 0.03, w: 0.12 + Math.min(1, e.power * 0.05), end: Math.PI / 2 - Math.atan2(drop + 0.15, h), dir: [e.dx / l, e.dz / l], h, hits: 0, tree: e.kind === 'tree' });
    while (this.falls.length > 16) this.scene.remove(this.falls.shift().g);
  }
  update(dt, sound) {
    const T = this.map.terrain;
    for (const f of this.falls) if (f.hits < 3) {
      f.w += Math.sin(Math.max(0.05, f.a)) * 2.1 * dt; f.a += f.w * dt;
      if (f.a >= f.end) { f.a = f.end; if (!f.hits) { const p = f.g.position; sound?.topple({ x: p.x, z: p.z }); for (let i = 1; i < 7; i++) { const x = p.x + f.dir[0] * i * f.h / 5, z = p.z + f.dir[1] * i * f.h / 5; this.fx.smoke(x, T.height(x, z) + 0.2, z, '#8f8468', 0.8, 1.8, 0.4, 0.4); if (f.tree) this.fx.matter({ x, y: T.height(x, z) + 0.6, z }, 'leaf', 10); } } f.hits++; f.w *= -0.16; }
      f.g.quaternion.setFromAxisAngle(f.ax, -f.a);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], p = b.m.position; b.life -= dt; if (b.life <= 0) { this.scene.remove(b.m); this.list.splice(i, 1); continue; }
      if (b.life < 1.5) b.m.scale.copy(b.base).multiplyScalar(smooth(b.life / 1.5)); if (b.rest) continue;
      b.vy -= 13 * dt; p.x += b.vx * dt; p.y += b.vy * dt; p.z += b.vz * dt; b.m.quaternion.premultiply(this.q.setFromAxisAngle(b.ax, b.w * dt));
      let g = T.floor(p.x, p.z, p.y); for (const c of this.map.col.near(p.x, p.z, 0.05)) if (!c.cyl && c.maxY < p.y + 0.35 && p.x > c.minX && p.x < c.maxX && p.z > c.minZ && p.z < c.maxZ) g = Math.max(g, c.maxY);
      g += b.thin; if (p.y > g) continue;
      p.y = g; const k = Math.exp(-b.F.drag * dt * 3); b.vx *= k; b.vz *= k; b.w *= 0.55; if (b.vy < -1.2) b.vy *= -b.F.bounce; else { b.vy = 0; b.lay = (b.lay ?? 0) + dt; }
      // Довгі шматки лягають пласко
      if (b.lay > 0) { this.v.set(0, 1, 0); const box = b.m.geometry.boundingBox ?? (b.m.geometry.computeBoundingBox(), b.m.geometry.boundingBox), s = box.getSize(this.s), n = s.x < s.y && s.x < s.z ? new THREE.Vector3(1, 0, 0) : s.y < s.z ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1); n.applyQuaternion(b.m.quaternion); if (n.y < 0) n.negate(); this.q.setFromUnitVectors(n, this.v); b.m.quaternion.premultiply(new THREE.Quaternion().slerp(this.q, Math.min(1, dt * 9))); }
      if (b.lay > 0.7 && Math.hypot(b.vx, b.vz) < 0.15) b.rest = true;
    }
  }
  clear() { for (const b of this.list) this.scene.remove(b.m); for (const f of this.falls) this.scene.remove(f.g); this.list = []; this.falls = []; }
}
