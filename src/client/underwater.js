import * as THREE from 'three';
import { drained, poolLevel, surfaceAt } from '../sim/water.js';
import { ITEMS } from '../sim/items.js';
import { lungOf } from '../sim/dive.js';
import { waterMaterial } from './scenery.js';

/*
 * Вода під землею й погляд з-під води. Дзеркала затоплених місць (b.pools) стоять на рівні, який рахує water.js, і їдуть униз, коли працюють насоси.
 * wet: 0..1 наскільки камера під водою (бере sky: туман і барви); бульбашки, каламуть перед очима без маски, подих.
 */
const CLEAR = (me) => !!me.gear.face && (ITEMS[me.gear.face.item].dive || ['gasmask', 'hosemask', 'panomask', 'rebreather'].includes(me.gear.face.item));
export class WaterView {
  constructor(scene, time, hud) {
    this.scene = scene; this.mat = waterMaterial(time); this.mat.side = THREE.DoubleSide; this.pools = new Map(); this.wet = 0; this.next = 0; this.was = 0; this.hud = hud;
    const N = 60, g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 3).fill(-999); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.bub = new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfe6e6', size: 0.035, transparent: true, opacity: 0.6, depthWrite: false })); this.bub.frustumCulled = false; this.b = Array.from({ length: N }, () => ({ t: 0 })); this.i = 0; scene.add(this.bub);
  }
  /** Повертає 0..1: чи очі під водою. */
  update(world, me, cam, dt, sound, live) {
    const seen = new Set(); for (const b of world.map.buildings) for (const [i, q] of (b.pools ?? []).entries()) { const k = `${b.x}|${b.z}|${i}`; seen.add(k); let m = this.pools.get(k); if (!m) { m = new THREE.Mesh(new THREE.PlaneGeometry(q.maxX - q.minX, q.maxZ - q.minZ).rotateX(-Math.PI / 2), this.mat); m.position.set((q.minX + q.maxX) / 2, q.hi, (q.minZ + q.maxZ) / 2); m.renderOrder = 2; this.scene.add(m); this.pools.set(k, m); } m.position.y = poolLevel(world, b, q); m.visible = Math.hypot(m.position.x - cam.x, m.position.z - cam.z) < 90; m.busy = drained(world, b.lab); }
    for (const [k, m] of this.pools) if (!seen.has(k)) { this.scene.remove(m); m.geometry.dispose(); this.pools.delete(k); }
    const top = surfaceAt(world, cam.x, cam.z, cam.y - 0.6), under = live && cam.y < top + 0.02 && (me.swim > 0 || cam.y < 0) ? 1 : 0; this.top = top; this.wet += (under - this.wet) * Math.min(1, dt * 14); if (Math.abs(under - this.wet) < 0.01) this.wet = under;
    if (under !== this.was) { this.was = under; if (live) sound.dip(!!under); } this.clear = CLEAR(me);
    if (under && live && (this.next -= dt) < 0) { const t = lungOf(me); this.next = t ? 3.1 : me.breath < 30 ? 0.7 : 2.2; sound.bubbles(t ? 1 : 0.6); const n = t ? 14 : 5; for (let i = 0; i < n; i++) this.puff(cam); }
    for (const [i, q] of this.b.entries()) { if (q.t <= 0) continue; q.t -= dt; q.y += dt * (0.7 + q.s); q.x += Math.sin(q.t * 9 + i) * dt * 0.12; if (q.y > top || q.t <= 0) { q.t = 0; q.y = -999; } this.pos.set([q.x, q.y, q.z], i * 3); } this.bub.geometry.attributes.position.needsUpdate = true;
    this.hud.dive(this.wet, this.clear, me); return this.wet;
  }
  puff(cam) { const q = this.b[this.i = (this.i + 1) % this.b.length], a = Math.random() * 6.28, r = Math.random() * 0.16, yaw = cam.yaw ?? 0; Object.assign(q, { x: cam.x - Math.sin(yaw) * 0.45 + Math.cos(a) * r, y: cam.y - 0.12 - Math.random() * 0.12, z: cam.z - Math.cos(yaw) * 0.45 + Math.sin(a) * r, t: 3 + Math.random() * 2, s: Math.random() * 0.5 }); }
}
