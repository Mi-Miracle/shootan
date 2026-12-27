import * as THREE from 'three';
import { hash2 } from '../sim/rng.js';

/* Блювота: струмінь із рота, що ллється кількома поштовхами, і калюжа там, куди він падає. З кров'ю темніша й червона. */
const N = 40, RING = [0, 0.3, 0.55, 0.75, 0.9, 1], STAY = 150, MOST = 14, TIME = 1.25;
const TONE = { sick: ['#857a48', '#92855a', '#756a3e'], gore: ['#3d1a12', '#4d2a1b', '#2c110c'] }, rand = (n, k) => hash2(n * 17 + 5, k * 11 + 2, 23);
export class Spew {
  constructor(scene, map, fx) { this.scene = scene; this.map = map; this.fx = fx; this.flows = []; this.all = []; this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); }
  /** e: подія vomit; mouth(): де зараз рот і куди він дивиться { x, y, z, dx, dz }. */
  start(e, mouth) { this.flows.push({ e, mouth, t: 0, done: false, drip: 0 }); }
  puddle(e, x, z) {
    const T = this.map.terrain, g0 = T.floor(x, z, e.y + 0.5), flat = e.y - g0 > 0.12, y = flat ? e.y : g0, seed = Math.floor(x * 9 + z * 5), v = [], c = [], ix = [], q = new THREE.Color(), tones = TONE[e.blood ? 'gore' : 'sick'], w = (j, r) => 0.25 * (0.88 + r * (0.16 * Math.sin(j / N * 6.283 * 2 + seed) + 0.07 * Math.sin(j / N * 6.283 * 3 + seed * 2) + 0.05 * Math.sin(j / N * 6.283 * 7 + seed * 3)));
    RING.forEach((r, i) => { for (let j = 0; j < N; j++) { const a = j / N * 6.283, d = r * w(j, r), px = Math.cos(a) * d * 1.25, pz = Math.sin(a) * d; v.push(px, (flat ? 0 : T.floor(x + px, z + pz, y + 0.5) - y) + 0.004 + 0.006 * (1 - r * r) * (0.85 + rand(seed + i, j) * 0.3), pz); q.set(tones[Math.floor(rand(seed + j, i + 9) * 3)]).multiplyScalar(0.85 + rand(seed + j, i + 30) * 0.3); c.push(q.r, q.g, q.b); if (i) { const o = (i - 1) * N + j, k = (i - 1) * N + (j + 1) % N; ix.push(o, k, o + N, k, k + N, o + N); } } });
    for (let n = 0; n < 11; n++) { const a = rand(seed, n + 80) * 6.283, d = 0.27 + rand(seed, n + 90) * 0.24, s = 0.012 + rand(seed, n + 100) * 0.028, px = Math.cos(a) * d * 1.25, pz = Math.sin(a) * d, py = (flat ? 0 : T.floor(x + px, z + pz, y + 0.5) - y) + 0.005, o = v.length / 3; q.set(tones[n % 3]); for (let j = 0; j < 9; j++) { const b = j * 0.785; v.push(px + (j < 8 ? Math.cos(b) * s : 0), py + (j < 8 ? 0 : 0.003), pz + (j < 8 ? Math.sin(b) * s : 0)); c.push(q.r, q.g, q.b); if (j < 8) ix.push(o + 8, o + (j + 1) % 8, o + j); } } // бризки
    for (let n = 0; n < 16; n++) { const a = rand(seed, n + 50) * 6.283, d = 0.05 + rand(seed, n + 60) * 0.34, s = 0.005 + rand(seed, n + 70) * 0.009, px = Math.cos(a) * d, pz = Math.sin(a) * d, py = (flat ? 0 : T.floor(x + px, z + pz, y + 0.5) - y) + 0.008, o = v.length / 3; q.set(n % 3 ? '#94804e' : tones[2]); for (const [ax, ay, az] of [[0, 0.6, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]]) { v.push(px + ax * s, py + ay * s, pz + az * s); c.push(q.r, q.g, q.b); } ix.push(o, o + 2, o + 1, o, o + 3, o + 2, o, o + 4, o + 3, o, o + 1, o + 4); } // шматочки
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const l = Math.hypot(n.getX(i) * 0.25, 1, n.getZ(i) * 0.25); n.setXYZ(i, n.getX(i) * 0.25 / l, 1 / l, n.getZ(i) * 0.25 / l); } } // рідина майже пласка
    const m = new THREE.Mesh(g, this.mat); m.position.set(x, y, z); m.scale.set(0.2, 1, 0.2); m.receiveShadow = true; this.scene.add(m); this.all.push({ m, t: 0 }); if (this.all.length > MOST) this.drop(this.all.shift());
  }
  drop(p) { this.scene.remove(p.m); p.m.geometry.dispose(); }
  update(dt) {
    for (const f of this.flows) {
      f.t += dt; const k = Math.max(0, Math.sin(f.t / TIME * Math.PI * 3)) * (1 - f.t / TIME * 0.5), o = f.mouth(); // три поштовхи, кожен слабший
      if (k > 0.15) { f.drip += dt * 170 * k; const n = Math.min(12, Math.floor(f.drip)); f.drip -= n; if (n) this.fx.matter({ x: o.x + o.dx * 0.1, y: o.y, z: o.z + o.dz * 0.1, vx: o.dx * 2.6 * k, vz: o.dz * 2.6 * k }, f.e.blood ? 'gore' : 'vomit', n); }
      if (!f.done && f.t > 0.42) { f.done = true; if (!f.e.car) this.puddle(f.e, o.x + o.dx * 0.75, o.z + o.dz * 0.75); }
    }
    this.flows = this.flows.filter((f) => f.t < TIME);
    for (const p of this.all) { p.t += dt; const k = p.t < 1 ? 0.2 + 0.8 * Math.sqrt(p.t) : p.t > STAY ? Math.max(0.01, 1 - (p.t - STAY) / 8) : 1; p.m.scale.set(k, 1, k); } while (this.all[0]?.t > STAY + 8) this.drop(this.all.shift());
  }
}
