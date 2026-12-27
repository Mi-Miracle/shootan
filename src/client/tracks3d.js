import * as THREE from 'three';
import { buildingAt } from '../sim/senses.js';

/* Сліди на снігу: відбитки ніг людей, зомбі й звірів і колії авто. Лише те, що пройшло на очах; старі поволі засипає. Плоскі картки лежать трохи над землею. */
const MAX = 1400, FAR = 60, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), N3 = new THREE.Vector3(), TW = new THREE.Quaternion();
const print = (paint) => { const c = document.createElement('canvas'); c.width = 32; c.height = 64; paint(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const oval = (g, x, y, a, b, k) => { g.fillStyle = `rgba(62,74,96,${k})`; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
const PRINTS = { foot: (g) => { oval(g, 16, 20, 9, 16, 0.75); oval(g, 16, 50, 7, 10, 0.75); }, paw: (g) => { oval(g, 16, 40, 9, 9, 0.8); for (const [x, y] of [[6, 24], [13, 17], [20, 17], [27, 24]]) oval(g, x, y, 3.4, 5, 0.8); }, tyre: (g) => { g.fillStyle = 'rgba(66,78,100,.62)'; g.fillRect(4, 0, 24, 64); g.fillStyle = 'rgba(40,50,70,.5)'; for (let i = 0; i < 8; i++) { g.fillRect(6, i * 8, 8, 3); g.fillRect(18, i * 8 + 4, 8, 3); } } };

export class Tracks {
  constructor(scene, map) {
    this.map = map; this.last = new Map(); const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.sets = Object.fromEntries(Object.entries(PRINTS).map(([k, f]) => { const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map: print(f), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), k === 'tyre' ? MAX : MAX / 2); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.visible = false; im.renderOrder = 1; scene.add(im); return [k, { im, n: 0, at: [] }]; }));
  }
  put(kind, x, z, yaw, w, l) {
    const T = this.map.terrain, Y = T.height(x, z), s = this.sets[kind], i = s.n++ % s.im.instanceMatrix.count, e = 0.4; N3.set(T.height(x - e, z) - T.height(x + e, z), 2 * e, T.height(x, z - e) - T.height(x, z + e)).normalize();
    Q.setFromUnitVectors(UP, N3).multiply(TW.setFromAxisAngle(UP, yaw)); s.im.setMatrixAt(i, M4.compose(P.set(x, Y + 0.025, z), Q, S.set(w, 1, l))); s.im.count = Math.min(s.n, s.im.instanceMatrix.count); s.im.instanceMatrix.needsUpdate = true;
  }
  walk(id, o, kind, gait, w, l, wide) {
    const a = this.last.get(id); if (!a) { this.last.set(id, { x: o.x, z: o.z, s: 1 }); return; } const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz); if (d < gait) return; const on = d < 4 && Math.abs(o.y - this.map.terrain.height(o.x, o.z)) < 0.25 && o.y > 0.1 && !buildingAt({ map: this.map }, o.x, o.z); a.x = o.x; a.z = o.z; a.s = -a.s; if (!on) return;
    const yaw = Math.atan2(-dx, -dz); this.put(kind, o.x + Math.cos(yaw) * a.s * wide, o.z - Math.sin(yaw) * a.s * wide, yaw, w, l);
  }
  update(world, cam) {
    const snow = world.weather.snow ?? 0, on = snow > 0.22; for (const s of Object.values(this.sets)) { s.im.visible = on; s.im.material.opacity = Math.min(1, snow * 1.3); if (!on) s.n = s.im.count = 0; } if (!on) { this.last.clear(); return; } const near = (o) => Math.abs(o.x - cam.x) < FAR && Math.abs(o.z - cam.z) < FAR;
    for (const p of world.players.values()) if (p.alive && p.vehicle === null && !p.ride && p.grounded !== false && near(p)) this.walk(`p${p.id}`, p, 'foot', p.pace > 5 ? 1.15 : 0.72, 0.15, 0.36, 0.1);
    for (const z of world.zombies) if (z.state !== 'dead' && near(z)) this.walk(`z${z.id}`, z, 'foot', 0.68, 0.16, 0.37, 0.12); for (const a of world.animals) if (a.state !== 'dead' && near(a)) this.walk(`a${a.id}`, a, 'paw', 0.4, 0.11, 0.15, 0.1);
    for (const v of world.vehicles) if (near(v) && Math.abs(v.speed) > 0.4 && v.y < this.map.terrain.height(v.x, v.z) + 0.6) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), a = this.last.get(`v${v.uid}`); if (a && Math.hypot(v.x - a.x, v.z - a.z) < 0.55) continue; this.last.set(`v${v.uid}`, { x: v.x, z: v.z }); for (const k of [-0.72, 0.72]) this.put('tyre', v.x + c * k + s * 1.2, v.z - s * k + c * 1.2, v.yaw, 0.22, 0.62); }
    for (const r of world.rides) if (r.v && !/boat/.test(r.kind) && near(r)) { const k = `r${r.uid}`, a = this.last.get(k); if (a && Math.hypot(r.x - a.x, r.z - a.z) < 0.55) continue; this.last.set(k, { x: r.x, z: r.z }); this.put('tyre', r.x, r.z, r.yaw, r.kind === 'moto' ? 0.13 : 0.06, 0.62); }
    if (this.last.size > 400) this.last.clear();
  }
}
/** Блискавка: ламана лінія від хмари до землі на чверть секунди. */
export class BoltView {
  constructor(scene) { this.mat = new THREE.MeshBasicMaterial({ color: '#e8ecff', transparent: true, fog: false, side: THREE.DoubleSide, depthWrite: false }); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.t = 0; }
  strike(x, y, z, cam) {
    const D = Math.hypot(x - cam.x, z - cam.z), k = D > 900 ? 900 / D : 1, X = cam.x + (x - cam.x) * k, Z = cam.z + (z - cam.z) * k, W = Math.max(0.12, D * k * 0.0022), sx = (z - cam.z) / (D || 1), sz = -(x - cam.x) / (D || 1), v = [], ix = [], H = 320 * k + 60;
    const line = (px, py, dx, len, w, deep) => { let a = px, h = py; const n = Math.ceil(len / 16); for (let i = 0; i < n && h > y; i++) { const na = a + (Math.random() - 0.5) * 16 + dx * 8, nh = Math.max(y, h - 16), o = v.length / 3; v.push(X + sx * (a - w), h, Z + sz * (a - w), X + sx * (a + w), h, Z + sz * (a + w), X + sx * (na - w), nh, Z + sz * (na - w), X + sx * (na + w), nh, Z + sz * (na + w)); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); a = na; h = nh; if (deep && Math.random() < 0.22) line(a, h, Math.random() < 0.5 ? -1.4 : 1.4, 60 + Math.random() * 70, w * 0.5, false); } return a; };
    const end = line(0, y + H, 0, H + 20, W, true), g = new THREE.BufferGeometry(); for (let i = 0; i < v.length; i += 3) { const h = (v[i + 1] - y) / H; v[i] -= sx * end * (1 - h); v[i + 2] -= sz * end * (1 - h); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setIndex(ix); this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.visible = true; this.t = 0.28;
  }
  update(dt) { if (this.t <= 0) return; this.t -= dt; this.mat.opacity = this.t > 0.16 || (this.t > 0.05 && this.t < 0.11) ? 1 : 0.15; if (this.t <= 0) this.mesh.visible = false; }
}
