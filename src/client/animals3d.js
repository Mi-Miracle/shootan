import { setLevel, steady } from './lod.js';
import * as THREE from 'three';
import { P, cyl, merge } from './parts.js';
import { SPECIES } from '../sim/animals.js';
import { ANIMALS } from '../sim/config.js';
import { clamp, lerp } from '../sim/rng.js';
import { Trotter, breed, hide } from './herd.js';

/** Який готовий звір стоїть за видом: олениць більше, ніж оленів; серед курей трапляється півень. */
const guise = (type, seed) => (type === 'deer' && seed > 0.45 ? 'doe' : type === 'chicken' && seed > 0.82 ? 'rooster' : type);
/** Роги, борідка й дзвоник кози. */
const goatee = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }); let horns = null;
function crest() {
  horns ??= merge([...[-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => { const a = i / 8; return P('matte', cyl(0.024 * (1 - a * 0.75), 0.028 * (1 - a * 0.72), 0.05, 9), i % 2 ? '#5c5244' : '#6e6350', [s * (0.045 + a * a * 0.05), 0.11 + Math.sin(a * 1.9) * 0.2, 0.02 + a * 0.24], [0.35 + a * 1.35, 0, -s * 0.12]); })), ...Array.from({ length: 7 }, (_, i) => P('matte', cyl(0.004, 0.012, 0.13, 6), '#d9d2c2', [(i - 3) * 0.008, -0.12, -0.19 + (i % 3) * 0.012], [Math.PI + 0.12, 0, (i - 3) * 0.05]))]); const m = new THREE.Mesh(horns, goatee); m.castShadow = true; return m;
}
/** Готовий звір із public/animals. */
class Animal {
  constructor(type, name, seed = 0) {
    const M = breed(name); this.type = type; this.M = M; this.root = new THREE.Group(); this.b = {}; const at = {}, list = M.bones.map(({ n, up, at: p }) => { const b = new THREE.Bone(), o = up ? at[up] : [0, 0, 0]; at[n] = p; b.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); this.b[n] = b; (up ? this.b[up] : this.root).add(b); return b; });
    this.home = list[0].position.clone(); this.list = list; this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(list); for (const { g, m, mat } of hide(name)) { const q = new THREE.SkinnedMesh(g, m); q.castShadow = mat !== 'eye'; q.receiveShadow = true; q.frustumCulled = false; this.root.add(q); q.bind(this.skeleton); }
    if (type === 'goat') this.b.head.add(crest(seed)); this.go = new Trotter(name); this.look = 0; this.lift = 0; this.side = null;
  }
  dispose() { this.skeleton.dispose(); }
  pose(a, dt, t) {
    const S = SPECIES[a.type], G = this.go, C = this.M.clips, dead = a.state === 'dead', b = this.b;
    if (dead) G.play('die', dt, { loop: false, fade: 0.12, at: a.dead }); else if (a.bite > 0 && C.attack) G.play('attack', dt, { loop: false, fade: 0.08, at: (0.35 - a.bite) * 1.25 + 0.12 });
    else if (a.pace > 0.12) G.stride(a.pace / (S.size ?? 1), dt); else if (a.bend) G.play('eat', dt, { fade: 0.7, start: a.seed * 3 }); else G.play('idle', dt, { fade: 0.4, start: a.seed * 9 });
    const P = G.now; this.list[0].position.set(this.home.x + P[0], this.home.y + P[1], this.home.z + P[2]); for (let q = 0; q < this.list.length; q++) this.list[q].quaternion.fromArray(P, 3 + q * 4);
    this.root.scale.x = Math.abs(this.root.scale.x) * (dead && a.seed > 0.5 ? -1 : 1); if (dead) return;
    // Поверх руху: озирається, насторожившись, піднімає голову
    const run = clamp((a.pace - S.walk * 1.6) / (S.run * 0.6), 0, 1), k = Math.min(1, dt * 4); this.look += ((a.bend || a.state === 'attack' ? 0 : Math.sin(t * 0.6 + a.seed * 20) * Math.sin(t * 0.23 + a.seed * 7) * 0.75 * (1 - run)) - this.look) * k; this.lift += ((a.state === 'alert' ? 0.2 : 0) - this.lift) * k;
    for (const [n, w] of [['neck1', 0.35], ['neck2', 0.35], ['head', 0.5]]) if (b[n]) { b[n].quaternion.premultiply(Q.setFromAxisAngle(UPWARD, this.look * w)); if (n === 'neck1') b[n].quaternion.premultiply(Q.setFromAxisAngle(ASIDE, this.lift)); if (n === 'head') b[n].quaternion.premultiply(Q.setFromAxisAngle(ASIDE, -this.lift)); }
    if (a.type === 'shellback') { // розмах перед ривком, а після нього роззявлена паща
      const to = (k, v) => (this[k] = lerp(this[k] ?? 0, v, Math.min(1, dt * 7))), gape = to('gape', a.gasp > 0 ? 1 : a.wind > 0 ? 0.6 : 0), low = to('low', a.wind > 0 ? 1 : 0), pant = Math.sin(t * 9) * gape * 0.08;
      b.jaw.quaternion.premultiply(Q.setFromAxisAngle(ASIDE, -0.75 * gape - pant)); b.neck1.quaternion.premultiply(Q.setFromAxisAngle(ASIDE, 0.35 * gape - 0.3 * low)); b.chest.quaternion.premultiply(Q.setFromAxisAngle(ASIDE, pant * 0.4 - 0.12 * low));
    }
    if (b.head_b) { const w = Math.sin(t * 0.8 + a.seed * 11) * 0.3 * (1 - run), v = a.bite > 0 ? 0 : 1; b.neck2_b.quaternion.premultiply(Q.setFromAxisAngle(UPWARD, w * v)); b.head_b.quaternion.premultiply(Q.setFromAxisAngle(ASIDE, Math.sin(t * 1.1 + 2) * 0.16 * v)); } // друга голова озирається сама
    for (const [n, o] of [['earL', 0], ['earR', 2]]) if (b[n]) b[n].quaternion.multiply(Q.setFromAxisAngle(ASIDE, Math.max(0, Math.sin(t * 1.7 + a.seed * 30 + o) - 0.93) * 4 * Math.sin(t * 40)));
  }
}
const Q = new THREE.Quaternion(), UPWARD = new THREE.Vector3(0, 1, 0), ASIDE = new THREE.Vector3(1, 0, 0);

/** Модель звіра. */
export const makeAnimal = (type, seed = 0) => new Animal(type, guise(type, seed), seed);

export class AnimalView {
  constructor(scene) { this.scene = scene; this.map = new Map(); for (const t of [...Object.keys(SPECIES), 'doe', 'rooster']) hide(t); }
  update(world, cam, dt, t) {
    const seen = new Set();
    for (const a of world.animals) {
      const d = Math.hypot(a.x - cam.x, a.z - cam.z); if (d > (a.type === 'hare' || a.type === 'chicken' ? 80 : 170)) continue;
      seen.add(a.id); let m = this.map.get(a.id); if (!m) { m = makeAnimal(a.type, a.seed); m.root.position.set(a.x, a.y, a.z); m.yaw = a.yaw; m.root.scale.setScalar((0.94 + a.seed * 0.12) * (SPECIES[a.type].size ?? 1)); this.map.set(a.id, m); this.scene.add(m.root); }
      const P0 = m.root.position, k = Math.min(1, dt * 18); P0.set(lerp(P0.x, a.x, k), lerp(P0.y, a.y, k), lerp(P0.z, a.z, k)); m.yaw += (((a.yaw - m.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI) * Math.min(1, dt * 12); m.root.rotation.y = m.yaw; setLevel(m.root, (m.lv = steady(d, m.lv))); m.root.visible = d < 12 || (a.x - cam.x) * (cam.fx ?? 0) + (a.z - cam.z) * (cam.fz ?? 0) > -d * 0.3; if (m.root.visible || a.state === 'dead') m.pose(a, dt, t);
      if (a.state === 'dead' && a.dead > ANIMALS.carcass - 10) P0.y -= (a.dead - ANIMALS.carcass + 10) * 0.05;
    }
    for (const [id, m] of this.map) if (!seen.has(id)) { this.scene.remove(m.root); m.dispose(); this.map.delete(id); }
  }
}
