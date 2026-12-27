import * as THREE from 'three';
import { TOW } from '../sim/config.js';
import { VEHICLES } from '../sim/vehicles.js';
import { hasWinch } from '../sim/tow.js';
import { MATS, P, box, cyl, merge, torus } from './parts.js';

/*
 * Троси між авто й трос лебідки (sim/tow.js): труба з провисанням, гак на кінці; котушка лебідки на передньому бампері авто класу «Топ».
 * Кінці беруться з моделей на екрані, а не зі світу: онлайн моделі йдуть плавно між знімками.
 */
const N = 14, V = () => new THREE.Vector3(), H = Math.PI / 2;
const hookGeo = () => merge([P('metal', torus(0.05, 0.013, 20), '#b04a2a', [0, 0, 0], [0, H, 0]), P('metal', cyl(0.016, 0.02, 0.09, 10), '#8b9092', [0, 0.08, 0])]);
const drumGeo = () => merge([P('metal', box(0.62, 0.13, 0.12, 0.02), '#1c1d1f', [0, 0, 0]), P('metal', cyl(0.045, 0.045, 0.36, 16), '#8f9496', [0, 0.005, -0.06], [0, 0, H]), ...[-0.13, -0.09, -0.05, -0.01, 0.03, 0.07, 0.11].map((x) => P('metal', torus(0.047, 0.008, 18), '#a7acad', [x, 0.005, -0.06], [0, H, 0])), ...[-1, 1].flatMap((s) => [P('metal', cyl(0.06, 0.06, 0.07, 16), '#2a2c2e', [s * 0.22, 0.005, -0.06], [0, 0, H]), P('metal', cyl(0.012, 0.012, 0.1, 8), '#c3c7c8', [s * 0.08, 0, -0.125])]), P('metal', torus(0.03, 0.008, 14), '#b04a2a', [0, -0.02, -0.15], [0.5, 0, 0])]);
export class TowView {
  constructor(scene, map) { this.scene = scene; this.map = map; this.lines = new Map(); this.drums = new Map(); this.mats = { rope: new THREE.MeshStandardMaterial({ color: '#c07322', roughness: 0.95 }), winch: new THREE.MeshStandardMaterial({ color: '#8d9293', roughness: 0.45, metalness: 0.7 }) }; }
  end(cars, v, end, out) { const d = VEHICLES[v.type], m = cars.get(v.uid); out.set(0, TOW.height * d.wheelR, end * (d.len / 2 + 0.04)); if (m) { m.root.updateMatrixWorld(); return m.root.localToWorld(out); } const s = Math.sin(v.yaw), c = Math.cos(v.yaw), z = out.z; return out.set(v.x + z * s, v.y + out.y, v.z + z * c); }
  /** Провисання: зайва довжина йде вниз, але не під землю. */
  draw(key, kind, a, b, len) {
    let o = this.lines.get(key); if (!o) { const g = new THREE.BufferGeometry(), R = 6; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * R * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((N + 1) * R * 3), 3)); const ix = []; for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const p = i * R + j, q = i * R + (j + 1) % R; ix.push(p, q, p + R, q, q + R, p + R); } g.setIndex(ix); o = { mesh: new THREE.Mesh(g, this.mats[kind]), hook: new THREE.Mesh(hookGeo(), MATS) }; o.mesh.frustumCulled = false; o.mesh.castShadow = true; this.scene.add(o.mesh, o.hook); this.lines.set(key, o); }
    o.seen = true; const d = a.distanceTo(b), slack = Math.max(0, len - d), sag = Math.min(1.4, Math.sqrt(slack * d) * 0.55 + 0.015 * d), r = kind === 'rope' ? 0.016 : 0.0075, P0 = o.mesh.geometry.attributes.position, N0 = o.mesh.geometry.attributes.normal, dir = V().subVectors(b, a).normalize(), side = V().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), up = V().crossVectors(side, dir);
    for (let i = 0; i <= N; i++) { const t = i / N, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = Math.max(this.map.terrain.height(x, z) + r, a.y + (b.y - a.y) * t - 4 * sag * t * (1 - t)); for (let j = 0; j < 6; j++) { const q = j / 6 * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), nx = side.x * c + up.x * s, ny = side.y * c + up.y * s, nz = side.z * c + up.z * s, k = i * 6 + j; P0.setXYZ(k, x + nx * r, y + ny * r, z + nz * r); N0.setXYZ(k, nx, ny, nz); } }
    P0.needsUpdate = N0.needsUpdate = true; o.hook.position.copy(b); o.hook.lookAt(a); o.hook.rotateX(H);
  }
  update(w, cam, cars, me, at, aim) {
    for (const o of this.lines.values()) o.seen = false; const A = V(), B = V(), used = new Set();
    for (const v of w.vehicles) {
      if (Math.hypot(v.x - cam.x, v.z - cam.z) > 160) continue; const m = cars.get(v.uid); if (m && hasWinch(v)) { used.add(v.uid); let g = this.drums.get(v.uid); if (!g || g.parent !== m.body) { g?.removeFromParent(); g = new THREE.Mesh(this.drum ??= drumGeo(), MATS); const d = VEHICLES[v.type]; g.position.set(0, TOW.height * d.wheelR, -d.len / 2 - 0.02); m.body.add(g); this.drums.set(v.uid, g); } }
      if (v.rope) { const o = w.vehicles.find((q) => q.uid === v.rope.to); if (o) this.draw(`r${v.uid}`, 'rope', this.end(cars, v, v.rope.end, A), this.end(cars, o, v.rope.at, B), v.rope.len); }
      if (v.winch) { const W = v.winch, o = W.to === null ? null : w.vehicles.find((q) => q.uid === W.to); if (W.to === null || o) { this.end(cars, v, -1, A); if (o) this.end(cars, o, W.at, B); else B.set(W.x, W.y, W.z); this.draw(`w${v.uid}`, 'winch', A, B, W.len); } }
    }
    for (const p of w.players.values()) if (p.line) { const v = w.vehicles.find((q) => q.uid === p.line.uid); if (!v) continue; const own = p.id === me.id, P1 = own ? at : p, yaw = own ? aim : p.yaw, s = Math.sin(yaw), c = Math.cos(yaw); this.end(cars, v, p.line.end, A); B.set(P1.x - s * 0.42 + c * 0.2, P1.y + 1.02, P1.z - c * 0.42 - s * 0.2); this.draw(`p${p.id}`, p.line.kind, A, B, A.distanceTo(B) + 0.4); }
    for (const [k, o] of this.lines) if (!o.seen) { this.scene.remove(o.mesh, o.hook); o.mesh.geometry.dispose(); this.lines.delete(k); } for (const [k, g] of this.drums) if (!used.has(k)) { g.removeFromParent(); this.drums.delete(k); }
  }
}
