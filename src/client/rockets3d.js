import * as THREE from 'three';
import { ROCKETS } from '../sim/config.js';
import { advance } from '../sim/rockets.js';
import { MATS, P, cyl, merge } from './parts.js';

/*
 * Ракети «Ґедзя» в польоті: подія volley каже, звідки й куди пущено, далі екран веде ракету тим самим кроком advance, що й сервер.
 * Ракета зникає, коли приходить вибух (boom), коли впирається в щось на мапі або догоріла. За нею лишається димна смуга, що тане.
 */
const H = Math.PI / 2, LAST = 1.7, HAZE = 0.6, Z = new THREE.Vector3(0, 0, -1), D = new THREE.Vector3(), A = new THREE.Vector3();
let geo = null, tail = null;
const shape = () => (geo ??= merge([P('metal', cyl(0.035, 0.035, 0.95, 10), '#4e5a3a', [0, 0, 0], [H, 0, 0]), P('metal', cyl(0.004, 0.035, 0.16, 10), '#c9a545', [0, 0, -0.55], [-H, 0, 0]), ...[0, 1, 2, 3].map((i) => P('metal', cyl(0.002, 0.002, 0.14, 4), '#2a2d2b', [Math.cos(i * H) * 0.07, Math.sin(i * H) * 0.07, 0.42], [0, 0, i * H + H])), P('glow', cyl(0.03, 0.05, 0.2, 8), '#ffd27a', [0, 0, 0.57], [H, 0, 0])]));
/** Смуга диму вздовж -z: біля ракети вузька, далі ширша. */
const trail = () => (tail ??= new THREE.CylinderGeometry(0.1, 0.34, 1, 7, 1, true).rotateX(-H).translate(0, 0, 0.5));
/** Дим: краї смуги м'які, бо прозорість іде від кута до погляду. */
const smoke = () => { const m = new THREE.MeshLambertMaterial({ color: '#c4c0b5', transparent: true, opacity: HAZE, depthWrite: false }); m.customProgramCacheKey = () => 'rocket-smoke'; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.1);\n#include <opaque_fragment>'); }; return m; };
export class RocketView {
  constructor(scene, map, fx) { Object.assign(this, { scene, map, fx, list: [] }); }
  launch(e) {
    const m = new THREE.Mesh(shape(), MATS), s = new THREE.Mesh(trail(), smoke()); this.scene.add(m, s);
    this.list.push({ m, s, q: { x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, t: 0 }, from: new THREE.Vector3(e.x, e.y, e.z), left: LAST, fly: true }); this.place(this.list.at(-1)); const v = Math.hypot(e.vx, e.vy, e.vz); this.fx.flare(e, 0.07); for (let i = 1; i < 4; i++) this.fx.smoke(e.x - e.vx / v * i * 0.8, e.y - e.vy / v * i * 0.8, e.z - e.vz / v * i * 0.8, i < 2 ? '#ffd9a0' : '#c9c5ba', 0.3, 0.7, 0.3, 0.45);
  }
  place(o) { const q = o.q; D.set(q.vx, q.vy, q.vz).normalize(); o.m.position.set(q.x, q.y, q.z); o.m.quaternion.setFromUnitVectors(Z, D); A.set(q.x, q.y, q.z).sub(o.from); const l = Math.max(0.01, A.length()); o.s.position.copy(o.m.position); if (l > 0.05) o.s.quaternion.setFromUnitVectors(Z, A.divideScalar(l)); o.s.scale.z = l; }
  /** Вибух: та ракета, що найближче, долетіла. */
  hit(e) { let best = null, far = 40; for (const o of this.list) if (o.fly) { const d = Math.hypot(o.q.x - e.x, o.q.y - e.y, o.q.z - e.z); if (d < far) { far = d; best = o; } } if (best) { Object.assign(best.q, { x: e.x, y: e.y, z: e.z }); this.place(best); this.end(best); } }
  end(o) { o.fly = false; this.scene.remove(o.m); }
  update(dt) {
    for (const o of this.list) {
      if (o.fly) { const q = o.q, v = Math.hypot(q.vx, q.vy, q.vz), h = this.map.col.raycast(q.x, q.y, q.z, q.vx / v, q.vy / v, q.vz / v, v * dt); if ((h && h.t < v * dt) || q.t > ROCKETS.fuse) this.end(o); else { advance(q, dt); this.place(o); } }
      else { o.left -= dt; } o.s.material.opacity = HAZE * Math.max(0, o.left / LAST); const w = 1 + (LAST - o.left) * 0.9; o.s.scale.x = o.s.scale.y = w;
    }
    this.list = this.list.filter((o) => { if (o.left > 0) return true; this.scene.remove(o.s); o.s.material.dispose(); return false; });
  }
}
