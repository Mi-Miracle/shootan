import * as THREE from 'three';
import { Human, LOOK_COUNT, WEAR, clothMat, dressed, gloveOf, handGeo, skinMat, warmCuts, wearBone, wearMesh, zombieLook } from './human.js';
import { GLOVES, RIGID } from './wardrobe.js';
import { itemKey, putOn } from './items3d.js';
import { TRESS } from './women.js';
import { setLevel, steady } from './lod.js';

import { MUT, ghost, mutate } from './mutants3d.js';
import { KINDS } from '../sim/zombies.js';
import { ZOMBIE } from '../sim/config.js';
import { clamp, lerp } from '../sim/rng.js';

const tint = (m, c) => { const q = m.clone(); q.color.set(c); return q; }, SICK = [tint(skinMat, '#b7cc8c'), tint(clothMat, '#c3cfa0')], PALE = tint(skinMat, '#f1e6f2');
const SIZE = { brute: [1.14, 1.12, 1.14], runner: [0.9, 1.01, 0.9], screamer: [0.92, 1.03, 0.92] };
/** Що видно на зомбі: змінилося, коли з тіла щось зняли. */
const wearKey = (z) => Object.values(z.att).map((a) => (a ? itemKey(a) : '')).join();
export class Body {
  constructor(z) {
    this.wear = wearKey(z); this.gear = []; this.limp = 0; if (MUT[z.kind]) { this.fat = MUT[z.kind].look.fat ?? 0; this.h = new Human({ ...MUT[z.kind].look, head: `m${z.kind}` }, `m${z.kind}`); this.h.glove(null); this.mut = mutate(this, z.kind); this.tilt = ((z.id * 7) % 10) / 10 - 0.5; this.near = null; this.phase = z.id * 1.7; this.chase = 0; this.yaw = z.yaw; this.root = this.h.root; this.root.position.set(z.x, z.y, z.z); this.root.scale.set(...this.mut.size).multiplyScalar(0.97 + (z.id % 5) * 0.015); this.ghost = (v) => ghost(this, v); return; } const i = z.look % LOOK_COUNT, base = { ...zombieLook(i, (this.fat = z.kind === 'brute' ? 1 : 0) === 1), ...(z.she ? { she: 1, tress: TRESS[z.id % 5] } : {}) }, A = z.att, under = z.clothed ? { ...base, ...(A.body ? {} : { top: '#8a867a', cut: 'tee' }), ...(A.legs ? {} : { pants: '#4b4d50', leg: 'shorts' }) } : base;
    const own = ['body', 'legs', 'feet'].map((s) => A[s]?.item ?? (z.clothed ? '-' : '')).join(); this.h = new Human({ ...dressed(under, A), head: `z${i}` }, `z${i}${own}`); this.h.glove(gloveOf(A.hands)); this.root = this.h.root; if (this.fat) for (const q of this.h.hands) q.scale.set(1.3, 1.08, 1.25); if (this.fat) this.h.b.head.scale.setScalar(1.1);
    this.phase = z.id * 1.7; this.chase = 0; this.yaw = z.yaw; this.root.position.set(z.x, z.y, z.z); this.root.scale.multiply(new THREE.Vector3(...(SIZE[z.kind] ?? [1, 1, 1]))).multiplyScalar(0.96 + (z.id % 7) * 0.013);
    if (z.kind === 'toxic') { this.h.headMesh.material = SICK[0]; this.h.body.material = SICK[1]; for (const q of this.h.hands) q.material = SICK[0]; } else if (z.kind === 'screamer') this.h.headMesh.material = PALE;
    this.gear = []; for (const s of ['head', 'face', 'body', 'vest', 'legs', 'feet', 'back']) { const it = A[s]; if (!it) continue; const l = putOn(this.h, it); if (this.fat && wearBone(it.item)) { const q = l[0]; if (s === 'vest') { q.scale.set(1.45, 1.05, 1.72); q.position.y += 0.05; q.rotation.x = -0.12; } else if (s === 'back') q.position.z += 0.07; } this.gear.push(...l); } this.limp = (z.id % 3) * 0.13; this.tilt = ((z.id * 7) % 10) / 10 - 0.5; this.near = null;
  }
  detail(d) { // дрібниці видно лише зблизька
    setLevel(this.root, (this.lv = steady(d, this.lv)));
    const near = d < 28, shadow = d < 60 && !this.faded; if (this.extra) for (const q of this.extra) q.visible = d < 90; for (const q of this.gear) q.visible = d < 90; if (near === this.near && shadow === this.sh) return; this.near = near; this.sh = shadow;
    for (const m of [...this.h.hands, this.h.eyes]) m.visible = near || d < 45; this.h.body.castShadow = shadow; this.h.headMesh.castShadow = near; for (const m of [...this.h.hands, ...this.h.shoes]) m.castShadow = near;
  }
  update(z, dt, t) {
    const k = Math.min(1, dt * 18), P = this.root.position, b = this.h.b, HY = this.h.hipY;
    if (Math.hypot(z.x - P.x, z.z - P.z) > 4) P.set(z.x, z.y, z.z); else P.set(lerp(P.x, z.x, k), lerp(P.y, z.y, k), lerp(P.z, z.z, k));
    this.yaw += (((z.yaw - this.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI) * k; this.root.rotation.y = this.yaw;
    if (this.mut?.own) return this.mut.pose(this, z, dt, t); if (this.mut && z.state !== 'dead') { this.stride(z, dt, t); return this.mut.pose(this, z, dt, t); } if (z.state === 'dead') { this.ghost?.(z.veil ?? 0); if (this.h.halo) this.h.halo.visible = false; } this.stride(z, dt, t);
  }
  stride(z, dt, t) {
    const b = this.h.b, HY = this.h.hipY;
    if (KINDS[z.kind].low) return this.crawl(z, dt, t);
    if (z.state === 'dead') {
      const f = clamp(z.deadFor / 0.75, 0, 1), e = f * f, back = z.id % 2 ? 1 : -1, r = Math.min(1, dt * 7), s = this.tilt;
      b.hips.rotation.set(back * e * 1.52, 0, s * 0.3 * e); b.hips.position.y = lerp(HY, 0.14 + this.fat * (back > 0 ? 0.05 : 0.14), e);
      const to = (q, x, y, zz) => { q.rotation.x = lerp(q.rotation.x, x, r); q.rotation.y = lerp(q.rotation.y, y, r); q.rotation.z = lerp(q.rotation.z, zz, r); };
      to(b.spine, 0, s * 0.3, 0); to(b.chest, 0, s * 0.4, 0); to(b.neck, 0, s, 0); to(b.head, back * -0.15, s * 0.8, 0.1); to(b.armL, back * -0.1, 0, -0.75 - s); to(b.armR, back * -0.15, 0, 0.5 - s); to(b.foreL, 0.5, 0, 0); to(b.foreR, 0.9, 0, 0);
      to(b.legL, back * -0.08, 0, -0.18); to(b.legR, back * -0.05 + 0.35, 0, 0.25); to(b.shinL, -0.1, 0, 0); to(b.shinR, -0.75, 0, 0);
      if (z.deadFor > ZOMBIE.corpseTime - 8) b.hips.position.y -= (z.deadFor - ZOMBIE.corpseTime + 8) * 0.05;
      return;
    }
    const run = clamp((z.pace - 1) / 3.5, 0, 1), amp = clamp(z.pace / 1.2, 0, 1) * lerp(0.36, 0.82, run), limp = this.limp * (1 - run * 0.7);
    this.phase += dt * lerp(4.0, 10.5, run) * (z.pace > 0.15 ? 1 : 0); this.chase += ((z.state === 'chase' ? 1 : 0) - this.chase) * Math.min(1, dt * 5);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), w = Math.sin(t * 1.3 + z.id), w2 = Math.sin(t * 0.7 + z.id * 2), C = this.chase, stun = z.stun > 0 ? 1 : 0;
    const legF = (v) => v * amp * (v > 0 ? 1.0 : 0.75), knee = (v) => -Math.max(0, v) * amp * 1.45 - 0.1 - run * 0.15;
    b.hips.position.y = HY - 0.02 - Math.abs(s) * amp * 0.07 - limp * Math.max(0, s) * 0.12; b.hips.rotation.set(-0.04 - run * 0.08, s * amp * 0.14, c * amp * (0.05 + this.fat * 0.1) + limp * s * 0.25);
    b.legL.rotation.set(legF(s) + 0.06, 0, -0.1 * this.fat); b.legR.rotation.set(legF(-s) * (1 - limp) + 0.06, 0, 0.1 * this.fat); b.shinL.rotation.x = knee(c); b.shinR.rotation.x = knee(-c) * (1 - limp * 1.6); b.footL.rotation.x = -b.legL.rotation.x * 0.4 - b.shinL.rotation.x * 0.45; b.footR.rotation.x = -b.legR.rotation.x * 0.4 - b.shinR.rotation.x * 0.45;
    b.spine.rotation.set(-0.12 - run * 0.14 - C * 0.05 + stun * 0.35, -s * amp * 0.13, w * 0.04 + this.tilt * 0.12); b.chest.rotation.set(-0.12 - run * 0.08, -s * amp * 0.16 + w2 * 0.05, this.tilt * 0.12);
    const A = (this.alert = lerp(this.alert ?? 0, z.state === 'alert' ? 1 : 0, Math.min(1, dt * 6))); b.neck.rotation.set(0.08 - 0.1 * C + A * 0.16, Math.sin(t * 1.9 + z.id) * 0.35 * A, 0); b.head.rotation.set(0.12 + run * 0.12 + C * 0.1, w2 * 0.25 * (1 - C), this.tilt * 0.5 + w * 0.1 + (C ? Math.sin(t * 9 + z.id) * 0.04 : 0));
    if (z.dazed) { b.neck.rotation.set(0.35, 0, 0); b.head.rotation.set(0.6 + Math.sin(t * 0.6 + z.id) * 0.05, Math.sin(t * 0.35 + z.id) * 0.12, 0); b.armL.rotation.set(0.05, 0, -0.12); b.armR.rotation.set(0.05, 0, 0.12); b.foreL.rotation.set(0.15, 0, 0); b.foreR.rotation.set(0.15, 0, 0); return; } // заграва зачарувала
    if (z.screamIn > 18.7) { b.head.rotation.x = 0.75; b.chest.rotation.x = 0.22; b.armL.rotation.set(-0.35, 0, -0.75); b.armR.rotation.set(-0.35, 0, 0.75); b.foreL.rotation.set(0.5, 0, 0); b.foreR.rotation.set(0.5, 0, 0); return; } // закинув голову й кричить
    const hit = z.attack > 0 ? Math.sin((1 - z.attack / 0.42) * Math.PI) : 0;
    b.armL.rotation.set(0.12 + C * 1.15 - s * amp * 0.45 + hit * 0.55, 0, 0.1 - C * 0.12 - this.fat * 0.36); b.armR.rotation.set(0.12 + C * 0.9 + s * amp * 0.45 + hit * 0.95, 0, -0.1 + C * 0.12 + this.fat * 0.36);
    b.foreL.rotation.set(0.35 + C * (0.2 + w * 0.12) - hit * 0.3, 0, 0); b.foreR.rotation.set(0.3 + C * (0.45 - w * 0.15) - hit * 0.5, 0, 0); b.handL.rotation.set(-0.25 * C + 0.2, 0, 0); b.handR.rotation.set(-0.3 * C + 0.25, 0, 0);
  }
  /** Повзун лежить на животі й підтягується руками, ноги волочаться. */
  crawl(z, dt, t) {
    const b = this.h.b, dead = z.state === 'dead', q = Math.min(1, dt * 7), to = (o, x, y = 0, zz = 0) => { o.rotation.x += (x - o.rotation.x) * q; o.rotation.y += (y - o.rotation.y) * q; o.rotation.z += (zz - o.rotation.z) * q; };
    this.phase += dt * (z.pace > 0.1 ? 3 + z.pace * 1.6 : 0); const s = Math.sin(this.phase), c = Math.cos(this.phase), hit = z.attack > 0 ? Math.sin((1 - z.attack / ZOMBIE.windup) * Math.PI) : 0, up = dead ? 0 : 1;
    b.hips.position.y = 0.15 - (dead && z.deadFor > ZOMBIE.corpseTime - 8 ? (z.deadFor - ZOMBIE.corpseTime + 8) * 0.05 : 0); to(b.hips, -1.5, 0, s * 0.1 * up); to(b.spine, 0.1 * up, 0, s * 0.12 * up); to(b.chest, 0.2 * up, 0, s * 0.1 * up); to(b.neck, 0.45 * up, 0, 0); to(b.head, 0.5 * up, dead ? 0.9 : Math.sin(t * 1.3 + z.id) * 0.25);
    to(b.armL, 2.2 + (s * 0.55 + hit * 0.5) * up, 0, -0.35); to(b.armR, 2.2 - s * 0.55 * up + hit * 0.7, 0, 0.35); to(b.foreL, 0.35 + Math.max(0, -c) * 0.8 * up); to(b.foreR, 0.35 + Math.max(0, c) * 0.8 * up); to(b.handL, 0.3); to(b.handR, 0.3);
    to(b.legL, -0.03, 0, -0.1 + s * 0.05); to(b.legR, 0.02, 0, 0.16); to(b.shinL, -0.05); to(b.shinR, -0.3 * (z.id % 3)); to(b.footL, -0.9); to(b.footR, -0.9);
  }
}

export class ZombieView {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.range = 150; for (let i = 0; i < LOOK_COUNT; i++) new Human(zombieLook(i), `z${i}`); warmCuts(Object.values(WEAR).map((w) => ({ cut: 'tee', leg: 'pants', ...w, gore: true }))); this.wait = [...Object.keys(RIGID).map((id) => () => wearMesh(id)), ...new Set(Object.values(GLOVES))].map((f) => (typeof f === 'string' ? () => { handGeo(0.3, -1, f, 0.0066); handGeo(0.3, 1, f, 0.0066); } : f)); }
  update(world, cam, dt, t) {
    if (dt === 0) this.wait.pop()?.(); // у меню потроху готуємо шоломи й рюкзаки, щоб не затинатися в грі
    const seen = new Set();
    for (const z of world.zombies) {
      if (z.side) continue; // живих людей малює folk3d.js
      const d = Math.hypot(z.x - cam.x, z.z - cam.z); if (d > this.range) continue;
      seen.add(z.id); let b = this.map.get(z.id); if (b && b.wear !== wearKey(z)) { this.drop(b); b = null; }
      if (!b) { b = new Body(z); this.map.set(z.id, b); this.scene.add(b.root); if (z.state === 'dead') b.update(z, 1, t); }
      // Позаду камери далеких не анімуємо
      b.root.visible = d < 6 || (z.x - cam.x) * cam.fx + (z.z - cam.z) * cam.fz > -d * 0.25 || d < 60; b.detail(d); if (b.root.visible) b.update(z, dt, t);
    }
    for (const [id, b] of this.map) if (!seen.has(id)) { this.drop(b); this.map.delete(id); }
  }
  drop(b) { this.scene.remove(b.root); b.h.body.skeleton.dispose(); }
}
