import * as THREE from 'three';
import { Human, LOOK_COUNT, WEAR, clothMat, dressed, gloveOf, handGeo, faceMat, skinMat, tinted, warmCuts, wearBone, wearMesh, zombieLook } from './human.js';
import { GLOVES, RIGID } from './wardrobe.js';
import { itemKey, putOn } from './items3d.js';
import { TRESS } from './women.js';
import { setLevel, steady } from './lod.js';
import { Mover, clipOf } from './moves.js';

import { Ghoul, ghoul } from './ghouls.js';
import { MUT, ghost, mutate } from './mutants3d.js';
import { KINDS } from '../sim/zombies.js';
import { ZOMBIE } from '../sim/config.js';
import { clamp, lerp } from '../sim/rng.js';

const SICK = [tinted(faceMat, '#b7cc8c'), tinted(clothMat, '#c3cfa0'), tinted(skinMat, '#b7cc8c')], PALE = tinted(faceMat, '#f1e6f2');
const SIZE = { brute: [1.14, 1.12, 1.14], runner: [0.9, 1.01, 0.9], screamer: [0.92, 1.03, 0.92] };
/** Що видно на зомбі: змінилося, коли з тіла щось зняли. */
const wearKey = (z) => Object.values(z.att).map((a) => (a ? itemKey(a) : '')).join() + (z.risen ? '!' : '');
export class Body {
  constructor(z) {
    this.wear = wearKey(z); this.gear = []; this.limp = 0; if (MUT[z.kind]) { this.fat = MUT[z.kind].look.fat ?? 0; this.h = ghoul(z.kind) ? new Ghoul(z.kind, MUT[z.kind].skin) : new Human({ ...MUT[z.kind].look, head: `m${z.kind}` }, `m${z.kind}`); if (this.h.ready) this.fat = 0; this.h.glove(null); this.mut = mutate(this, z.kind); this.tilt = ((z.id * 7) % 10) / 10 - 0.5; this.near = null; this.phase = z.id * 1.7; this.chase = 0; this.yaw = z.yaw; this.root = this.h.root; this.root.position.set(z.x, z.y, z.z); this.root.scale.set(...(this.h.ready ? [1, 1, 1] : this.mut.size)).multiplyScalar(0.97 + (z.id % 5) * 0.015); this.ghost = (v) => ghost(this, v); return; } const calm = z.body && !z.risen, i = z.look % LOOK_COUNT, base = { ...(calm ? { top: '#8f8d80', cut: 'tee', pants: '#4b4a46', shoes: '#4a3a2c', hair: '#4a3826', skin: '#c9a78f', seed: i } : zombieLook(i, (this.fat = z.kind === 'brute' ? 1 : 0) === 1)), ...(z.she ? { she: 1, tress: TRESS[z.id % 5] } : {}) }, A = z.att, under = z.clothed ? { ...base, ...(A.body ? {} : { top: '#8a867a', cut: 'tee' }), ...(A.legs ? {} : { pants: '#4b4d50', leg: 'shorts' }) } : base;
    const own = ['body', 'legs', 'feet'].map((s) => (A[s] ?? (s === 'body' ? A.under : null))?.item ?? (z.clothed ? '-' : '')).join(); this.fat ??= 0; this.h = new Human({ ...dressed(under, A), head: calm ? 'folk0' : `z${i}` }, `${calm ? 'dead' : 'z'}${i}${own}`); this.h.glove(gloveOf(A.hands), undefined, A.hands); this.root = this.h.root; if (this.fat) for (const q of this.h.hands) q.scale.set(1.3, 1.08, 1.25); if (this.fat) this.h.b.head.scale.setScalar(1.1);
    this.phase = z.id * 1.7; this.chase = 0; this.yaw = z.yaw; this.root.position.set(z.x, z.y, z.z); this.root.scale.multiply(new THREE.Vector3(...(SIZE[z.kind] ?? [1, 1, 1]))).multiplyScalar(0.96 + (z.id % 7) * 0.013);
    if (z.kind === 'toxic') { this.h.headMesh.material = SICK[0]; this.h.body.material = SICK[1]; for (const q of this.h.hands) q.material = SICK[2]; } else if (z.kind === 'screamer') this.h.headMesh.material = PALE;
    this.gear = []; for (const s of ['head', 'face', 'body', 'vest', 'legs', 'feet', 'back']) { const it = A[s] ?? (s === 'body' ? A.under : null); if (!it) continue; const l = putOn(this.h, it); if (this.fat && wearBone(it.item)) { const q = l[0]; if (s === 'vest') { q.scale.set(1.45, 1.05, 1.72); q.position.y += 0.05; q.rotation.x = -0.12; } else if (s === 'back') q.position.z += 0.07; } this.gear.push(...l); } this.limp = (z.id % 3) * 0.13; this.tilt = ((z.id * 7) % 10) / 10 - 0.5; this.near = null;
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
    if (this.h.ready) { this.h.free(); this.bare(z, dt, t); const air = z.leap > 0 && !(z.windup > 0); if (z.state !== 'dead') this.h.plant(air ? 0 : this.mut.own ? 0.85 : 0.5, this.mut.own && !air); return; } this.bare(z, dt, t);
  }
  bare(z, dt, t) {
    if (this.mut?.own) return this.mut.pose(this, z, dt, t); if (this.mut && z.state !== 'dead') { this.stride(z, dt, t); return this.mut.pose(this, z, dt, t); } if (z.state === 'dead') { this.ghost?.(z.veil ?? 0); if (this.h.halo) this.h.halo.visible = false; } this.stride(z, dt, t);
  }
  stride(z, dt, t) {
    const b = this.h.b, m = (this.moves ??= new Mover()), human = z.kind === 'human', T = t + z.id * 1.37;
    if (KINDS[z.kind].low) return this.crawl(z, dt, t);
    if (this.getup > 0) { this.getup -= dt; m.play('rise', dt, { loop: false, fade: 0.01, rate: 0.95 }).pose(this.h); return; }
    if (z.state === 'dead') { // падає навзнак: одразу або спершу похитнувшись
      const n = z.id % 3 ? 'death' : 'knock', late = z.deadFor > 1 && m.name !== n; m.play(n, dt, { at: z.deadFor * (n === 'knock' ? 0.85 : 1.15), loop: false, fade: late ? 0.001 : 0.18 }).pose(this.h); const e = clamp(z.deadFor / 1.2, 0, 1), s = this.tilt * e;
      b.head.rotation.y += s * 0.9; b.armL.rotation.z -= 0.25 * e * (s + 0.5); b.armR.rotation.z += 0.3 * e * (0.5 - s); b.legR.rotation.z += 0.12 * e; b.hips.position.y += this.fat * 0.07 * e; if (z.deadFor > ZOMBIE.corpseTime - 8) b.hips.position.y -= (z.deadFor - ZOMBIE.corpseTime + 8) * 0.05; return;
    }
    const run = clamp((z.pace - 1.5) / 2.3, 0, 1), go = z.pace > 0.15, C = (this.chase += ((z.state === 'chase' ? 1 : 0) - this.chase) * Math.min(1, dt * 5)), w = Math.sin(T * 1.3), w2 = Math.sin(T * 0.7), limp = this.limp * (1 - run);
    if (!human && !go && C < 0.3 && (this.itch ?? 0) <= 0 && Math.sin(T * 0.23) > 0.985) this.itch = clipOf('scratch').len; this.itch = go || C > 0.3 ? 0 : Math.max(0, (this.itch ?? 0) - dt);
    if (go) m.stroll(z.pace, dt, 'zwalk'); else if (this.itch > 0) m.play('scratch', dt, { loop: false }); else m.play('zidle', dt, { rate: 0.75, fade: 0.4, start: z.id % 7 * 0.2 }); m.pose(this.h);
    if (limp) { const s = Math.max(0, Math.sin((m.step ?? 0) * 6.283)) * (go ? 1 : 0); b.hips.position.y -= s * limp * 0.07; b.spine.rotation.z += s * limp * 0.35; b.shinR.rotation.x *= 1 - limp * 0.7; } if (this.fat) { b.legL.rotation.z -= 0.09; b.legR.rotation.z += 0.09; b.armL.rotation.z -= 0.3; b.armR.rotation.z += 0.3; b.spine.rotation.x += 0.12; }
    const A = (this.alert = lerp(this.alert ?? 0, z.state === 'alert' ? 1 : 0, Math.min(1, dt * 6))); b.spine.rotation.z += this.tilt * 0.14 + w * 0.03; b.neck.rotation.x += A * 0.3; b.neck.rotation.y += Math.sin(t * 1.9 + z.id) * 0.4 * A; b.head.rotation.z += this.tilt * 0.45 + w * 0.08 + C * Math.sin(t * 9 + z.id) * 0.04; b.head.rotation.y += w2 * 0.22 * (1 - C);
    b.spine.rotation.x += C * 0.16; b.chest.rotation.x += C * 0.1; b.neck.rotation.x += C * 0.24; b.head.rotation.x += C * 0.22; // женеться: голова підведена, дивиться на жертву
    const hurt = z.stun > 0 ? 1 : 0; this.hurt = lerp(this.hurt ?? 0, hurt, Math.min(1, dt * (hurt ? 22 : 7))); if (this.hurt > 0.01) { const q = this.hurt; b.spine.rotation.x += q * 0.4; b.chest.rotation.y += q * this.tilt * 1.2; b.head.rotation.x += q * 0.35; b.armL.rotation.z -= q * 0.35; b.armR.rotation.z += q * 0.35; }
    if (z.dazed) { b.neck.rotation.set(0.35, 0, 0); b.head.rotation.set(0.6 + Math.sin(t * 0.6 + z.id) * 0.05, Math.sin(t * 0.35 + z.id) * 0.12, 0); b.spine.rotation.x *= 0.3; b.chest.rotation.x *= 0.3; b.armL.rotation.set(0.05, 0, -0.12); b.armR.rotation.set(0.05, 0, 0.12); b.foreL.rotation.set(0.15, 0, 0); b.foreR.rotation.set(0.15, 0, 0); return; } // заграва зачарувала
    if (z.screamIn > 18.7) { b.head.rotation.x = 0.75; b.chest.rotation.x = 0.22; b.armL.rotation.set(-0.35, 0, -0.75); b.armR.rotation.set(-0.35, 0, 0.75); b.foreL.rotation.set(0.5, 0, 0); b.foreR.rotation.set(0.5, 0, 0); return; } // закинув голову й кричить
    // Женеться: руки тягнуться вперед, у бігу їх розхитує сам рух; удар зверху донизу
    const hit = z.attack > 0 ? Math.sin((1 - z.attack / 0.42) * Math.PI) : 0, K = C * (1 - run * 0.55); if (K + hit > 0.01) {
      const side = z.id & 1 ? 1 : -1, to = (q, x, zz, v) => { const o = b[q].rotation; o.set(o.x + (x - o.x) * v, o.y * (1 - v), o.z + (zz - o.z) * v); }, V = Math.max(K, hit); b.spine.rotation.y += hit * side * 0.35; b.spine.rotation.x -= hit * 0.18; 
      for (const [s, i] of [['L', -1], ['R', 1]]) { const lead = i === side ? 1 : 0.6; to(`arm${s}`, 1.32 + this.tilt * i * 0.35 + w * 0.08 * i + hit * 0.75 * lead, i * (0.02 + this.fat * 0.3), V); to(`fore${s}`, 0.42 - w2 * 0.12 * i - hit * 0.25, 0, V); to(`hand${s}`, -0.4 + hit * 0.5, 0, V); }
    }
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
      seen.add(z.id); let b = this.map.get(z.id); const up = b && z.risen && !b.wear.endsWith('!'); if (b && b.wear !== wearKey(z)) { this.drop(b); b = null; }
      if (!b) { b = new Body(z); if (up) b.getup = 1.55; this.map.set(z.id, b); this.scene.add(b.root); if (z.state === 'dead') b.update(z, 1, t); }
      // Позаду камери далеких не анімуємо
      b.root.visible = d < 6 || (z.x - cam.x) * cam.fx + (z.z - cam.z) * cam.fz > -d * 0.25 || d < 60; b.detail(d); if (b.root.visible) b.update(z, dt, t);
    }
    for (const [id, b] of this.map) if (!seen.has(id)) { this.drop(b); this.map.delete(id); }
  }
  drop(b) { this.scene.remove(b.root); b.h.body.skeleton.dispose(); }
}
