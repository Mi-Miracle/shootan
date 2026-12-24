import * as THREE from 'three';
import { ball, box, cap, merge, part, vertexMat } from './parts.js';
import { clamp, lerp } from '../sim/rng.js';

const SKIN = ['#8b9378', '#9a9682', '#7f8a78', '#a0937c', '#868f86', '#93907a'];
const TOP = ['#5b4a3e', '#4d5a66', '#6b5f45', '#6a3b35', '#4b5a43', '#77736a'], PANTS = ['#2f3238', '#3d372e', '#363c44', '#2c2f2a', '#45403a', '#333a30'];
const HAIR = ['#2b231c', '#3b2f25', '#1f1c1a', '#5a4b3a', '#2f2a26', '#6b665c'], BLOOD = '#571a14';
const mat = vertexMat(), sets = [];

function parts(i) {
  if (sets[i]) return sets[i];
  const s = SKIN[i], t = TOP[i], p = PANTS[i];
  return (sets[i] = {
    torso: merge([part(cap(0.17, 0.3), t, 0, 0.3, 0, 0, 0, 0, 1.12, 1, 0.74), part(box(0.3, 0.16, 0.2), p, 0, 0.0, 0), part(ball(0.075, 1), BLOOD, 0.05, 0.4, -0.108, 0.1, 0, 0.5, 1, 1.3, 0.28), part(ball(0.05, 1), BLOOD, -0.05, 0.27, -0.112, 0, 0, 0, 1, 1.5, 0.28), part(cap(0.05, 0.06), s, 0, 0.59, 0)]),
    head: merge([part(ball(0.125, 2), s, 0, 0.1, 0, 0, 0, 0, 0.88, 1.12, 1), part(ball(0.13, 2), HAIR[i], 0, 0.15, 0.025, 0, 0, 0, 0.9, 0.86, 0.95), part(ball(0.027, 1), '#2a211d', -0.044, 0.1, -0.1), part(ball(0.027, 1), '#2a211d', 0.044, 0.1, -0.1), part(ball(0.008, 1), '#a8472c', -0.044, 0.098, -0.124), part(ball(0.008, 1), '#a8472c', 0.044, 0.098, -0.124), part(box(0.12, 0.014, 0.03), HAIR[i], 0, 0.137, -0.108),
      part(ball(0.036, 1), '#240b08', 0, 0.022, -0.094, 0, 0, 0, 1, 0.75, 0.6), part(ball(0.03, 1), BLOOD, 0.012, -0.012, -0.085, 0, 0, 0, 1, 1.4, 0.6), part(box(0.022, 0.04, 0.03), s, 0, 0.07, -0.128)]),
    arm: merge([part(cap(0.052, 0.2), t, 0, -0.14, 0), part(cap(0.041, 0.2), s, 0, -0.4, 0), part(box(0.05, 0.1, 0.075), s, 0, -0.56, 0), part(box(0.052, 0.06, 0.077), BLOOD, 0, -0.6, 0)]),
    thigh: merge([part(cap(0.078, 0.26), p, 0, -0.2, 0)]),
    shin: merge([part(cap(0.06, 0.26), p, 0, -0.2, 0), part(box(0.1, 0.08, 0.25), '#211d1a', 0, -0.41, -0.045)]),
  });
}

class Body {
  constructor(z) {
    const g = parts(z.look), mk = (geo, parent, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.castShadow = true; parent.add(m); return m; };
    this.root = new THREE.Group(); this.hip = new THREE.Group(); this.root.add(this.hip);
    this.torso = mk(g.torso, this.hip, 0, 0, 0); this.head = mk(g.head, this.torso, 0, 0.62, 0);
    this.armL = mk(g.arm, this.torso, -0.235, 0.5, 0); this.armR = mk(g.arm, this.torso, 0.235, 0.5, 0);
    this.legL = mk(g.thigh, this.hip, -0.09, -0.04, 0); this.legR = mk(g.thigh, this.hip, 0.09, -0.04, 0);
    this.shinL = mk(g.shin, this.legL, 0, -0.4, 0); this.shinR = mk(g.shin, this.legR, 0, -0.4, 0);
    this.phase = z.id * 1.7; this.chase = 0; this.yaw = z.yaw; this.root.position.set(z.x, z.y, z.z); this.scale = 0.96 + (z.id % 7) * 0.012;
  }
  update(z, dt, t) {
    const k = Math.min(1, dt * 18), P = this.root.position;
    if (Math.hypot(z.x - P.x, z.z - P.z) > 4) P.set(z.x, z.y, z.z); else P.set(lerp(P.x, z.x, k), lerp(P.y, z.y, k), lerp(P.z, z.z, k));
    this.yaw += (((z.yaw - this.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI) * k; this.root.rotation.y = this.yaw; this.root.scale.setScalar(this.scale);
    if (z.state === 'dead') {
      const f = clamp(z.deadFor / 0.65, 0, 1), e = f * f, back = z.id % 2 ? 1 : -1;
      this.hip.rotation.x = back * e * 1.5; this.hip.position.y = lerp(0.9, 0.13, e); this.torso.rotation.x = back * Math.sin(f * 3.14) * -0.4;
      for (const [m, s] of [[this.armL, -1], [this.armR, 1]]) { m.rotation.x = lerp(m.rotation.x, back * -0.3, f * 0.2); m.rotation.z = lerp(m.rotation.z, s * 0.9, f * 0.2); }
      this.legL.rotation.x *= 0.95; this.legR.rotation.x *= 0.95; this.shinL.rotation.x *= 0.95; this.shinR.rotation.x *= 0.95;
      if (z.deadFor > 52) this.hip.position.y -= (z.deadFor - 52) * 0.05;
      return;
    }
    const run = clamp((z.pace - 1) / 3.5, 0, 1), amp = clamp(z.pace / 1.2, 0, 1) * lerp(0.35, 0.85, run);
    this.phase += dt * lerp(4.2, 11, run) * (z.pace > 0.15 ? 1 : 0); this.chase += ((z.state === 'chase' ? 1 : 0) - this.chase) * Math.min(1, dt * 5);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), w = Math.sin(t * 1.3 + z.id);
    this.hip.position.y = 0.9 - 0.03 - Math.abs(c) * amp * 0.05; this.hip.rotation.x = 0;
    this.legL.rotation.x = s * amp; this.legR.rotation.x = -s * amp;
    this.shinL.rotation.x = -Math.max(0, c) * amp * 1.3 - 0.06; this.shinR.rotation.x = -Math.max(0, -c) * amp * 1.3 - 0.06;
    this.torso.rotation.set(-0.1 - run * 0.14, s * amp * 0.16, w * 0.05 + 0.04); this.head.rotation.set(0.1 + run * 0.12, w * 0.15, 0.14 + w * 0.08);
    const hit = z.attack > 0 ? Math.sin((1 - z.attack / 0.42) * Math.PI) : 0, reach = this.chase * 1.25;
    this.armL.rotation.set(reach + s * -amp * 0.35 + hit * 0.9, 0, -0.1 + this.chase * 0.1); this.armR.rotation.set(reach * 0.85 + s * amp * 0.35 + hit * 1.2, 0, 0.1 - this.chase * 0.1);
    if (z.stun > 0) this.torso.rotation.x += 0.3;
  }
}

export class ZombieView {
  constructor(scene) { this.scene = scene; this.map = new Map(); }
  update(world, cam, dt, t) {
    const seen = new Set();
    for (const z of world.zombies) {
      if (Math.hypot(z.x - cam.x, z.z - cam.z) > 165) continue;
      seen.add(z.id);
      let b = this.map.get(z.id);
      if (!b) { b = new Body(z); this.map.set(z.id, b); this.scene.add(b.root); }
      b.update(z, dt, t);
    }
    for (const [id, b] of this.map) if (!seen.has(id)) { this.scene.remove(b.root); this.map.delete(id); }
  }
}
