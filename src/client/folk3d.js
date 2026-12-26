import * as THREE from 'three';
import { P, ball, cap, merge, MATS } from './parts.js';
import { Driver } from './driver.js';
import { Human, SKIN, dressed, gloveOf } from './human.js';
import { itemModel, putOn } from './items3d.js';
import { ITEMS, fed, magFor } from '../sim/items.js';
import { havensOf } from '../sim/haven.js';
import { clamp } from '../sim/rng.js';

/*
 * Торговці й охорона безпечних зон: стоять, дихають, повертають голову до гравця; охорона цілиться туди, куди каже world.watch.
 * LOOK: одяг і зовнішність за ім'ям із HAVENS. she: без щетини, волосся зібране у вузол.
 */
export const LOOK = {
  zoya: { hair: '#6a3a22', she: 1, wear: 'sweater jeans hiking scarf' }, tolik: { hair: '#2a2420', wear: 'workjacket workpants workboots cap gloves' }, barsuk: { hair: '#a8a49a', wear: 'fieldjacket milpants boots ushanka' }, lida: { hair: '#c9a468', she: 1, wear: 'medcoat slacks shoes rubbergloves' },
  stepan: { hair: '#5a4632', wear: 'embroidered jeans kirza strawhat' }, orest: { hair: '#8f8b82', wear: 'suitjacket slacks shoes beret' },
  pavuk: { hair: '#1f1b18', wear: 'leather cargopants boots bandana' }, nina: { hair: '#2b211c', she: 1, wear: 'medcoat slacks shoes' }, hvynt: { hair: '#7a4a2a', wear: 'workjacket workpants workboots hardhat' }, mlynar: { hair: '#6d675d', wear: 'vatnyk wadded kirza cap' },
  porokh: { hair: '#3a2d22', wear: 'gorka gorkapants boots beret' }, domkrat: { hair: '#2a231d', wear: 'denim jeans workboots beanie' }, myla: { hair: '#a8582c', she: 1, wear: 'jacket cargopants hiking' }, zatvor: { hair: '#4a4038', wear: 'milcoat milpants kirza taccap' },
  yod: { hair: '#5e4c39', wear: 'medcoat milpants boots' }, halyna: { hair: '#b0aca2', she: 1, wear: 'medcoat slacks shoes scarf' }, pavlo: { hair: '#3a2a1e', wear: 'raincoat rubberpants gumboots' }, boroda: { hair: '#7a4a2a', wear: 'telnyashka jeans gumboots beanie' }, nestor: { hair: '#8f8b82', wear: 'raincoat rubberpants gumboots hunthat' },
};
const GUARDS = [
  { hair: '#2a231d', wear: 'gorka gorkapants boots platevest mask sfera gloves' }, { hair: '#3a2d22', wear: 'milcoat milpants boots chestrig beret gloves' },
  { hair: '#4a4038', wear: 'fieldjacket milpants boots platevest taccap shemagh gloves' }, { hair: '#1f1b18', wear: 'milcoat milpants boots vest helmet gloves' },
].map((l) => ({ ...l, wear: l.wear.split(' ').filter((id) => ITEMS[id]).join(' ') }));
const SKINS = [SKIN, '#c69c84', '#b3866c'], num = (id) => [...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0, wrap = (a) => ((a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI;
const BUN = {}, bun = (c) => (BUN[c] ??= merge([P('matte', ball(0.045, 3), c, [0, 0.135, 0.128], [0, 0, 0], [1, 0.95, 0.85]), P('matte', cap(0.02, 0.05), c, [0, 0.12, 0.1], [0.9, 0, 0]), ...[-1, 1].map((s) => P('matte', cap(0.012, 0.055), c, [s * 0.079, 0.075, -0.018], [0.1, 0, s * 0.12], [0.6, 1, 1]))]));
/** Де лежить автомат у спокої й біля плеча (місце, нахил, поворот, у координатах тіла), і за що його тримають: точка, вісь кулака, куди від неї зап'ясток, лікоть. */
const V = (...a) => new THREE.Vector3(...a), REST = [V(0.1, 1.1, -0.25), -0.42, 0.72], AIM = [V(0.115, 1.395, -0.32), 0, 0], M = new THREE.Matrix4(), HANDS = { R: [V(0, -0.055, 0.035), V(0, -1, 0.25), V(0.15, -0.25, 1), V(0.8, -1, 0.3)], L: [V(0, -0.012, -0.27), V(0, 0, 1), V(-0.7, -0.6, 0.5), V(-0.9, -1, 0.1)] };
/** Зброя охорони: з магазином і прицілом. */
const rifle = () => itemModel({ item: 'ak', ammo: 5, att: fed('ak') ? { mag: { item: magFor('ak'), ammo: 5, att: {} } } : {} });

export class Folk {
  /** Однаковий ключ: однакове обличчя й одяг. */
  static guise(f) { const k = num(f.id); return `${k % GUARDS.length}|${k % 3}`; }
  constructor(f) {
    const guard = f.kind === 'guard', k = num(f.id), L = guard ? GUARDS[k % GUARDS.length] : LOOK[f.id] ?? LOOK.zoya, gear = {}; for (const id of L.wear.split(' ')) gear[ITEMS[id].slots[0]] = { item: id, uid: 0, att: {}, cond: 100 };
    const face = guard ? `folk${k % 3}` : `folk-${f.id}`, base = { top: '#8f8d80', cut: 'tee', pants: '#4b4a46', shoes: '#4a3a2c', hair: L.hair, skin: SKINS[k % 3], shave: !!L.she, crowd: true, seed: k % 9, head: face };
    if (guard) { base.hair = ['#2a231d', '#4a3826', '#6a5a48'][k % 3]; } const h = (this.h = new Human(dressed(base, gear), `${face}${['body', 'legs', 'feet'].map((s) => gear[s]?.item).join()}`)); this.root = h.root; this.gear = []; this.f = f; this.k = k % 97;
    for (const it of Object.values(gear)) if (ITEMS[it.item].slots[0] !== 'hands') this.gear.push(...putOn(h, it)); h.glove(gloveOf(gear.hands)); if (L.she) { const q = new THREE.Mesh(bun(L.hair), MATS); q.castShadow = true; h.b.head.add(q); this.root.scale.set(0.93, 0.955, 0.93); } else this.root.scale.setScalar(0.98 + (k % 5) * 0.011);
    if (guard) { this.gun = rifle(); this.root.add(this.gun); h.glove(gloveOf(gear.hands), 0.85); for (const q of h.hands) q.rotation.z = 0; this.rest = Object.fromEntries(['foreL', 'handL', 'foreR', 'handR'].map((n) => [n, h.b[n].position.clone()])); } this.root.position.set(f.x, f.y, f.z); this.yaw = f.yaw; this.turn = 0; this.nod = 0; this.ready = 0; this.kick = 0;
  }
  detail(d) { const near = d < 26; if (near === this.near) return; this.near = near; for (const m of [...this.h.hands, ...this.h.shoes, this.h.headMesh]) m.castShadow = near; this.h.eyes.visible = near; }
  /** Обидві кисті на зброї: місце зброї задано, руки тягнуться до неї. */
  hold() {
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const g = this.gun, b = this.h.b;
    for (const [s, side] of [['R', 1], ['L', -1]]) {
      const [at, axis, back, pole] = HANDS[s], z = axis.clone().normalize().applyQuaternion(g.quaternion), y = back.clone().applyQuaternion(g.quaternion); y.addScaledVector(z, -y.dot(z)).normalize(); const G = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(V().crossVectors(y, z), y, z)), wrist = at.clone().applyQuaternion(g.quaternion).add(g.position).sub(V(-side * 0.028, -0.082, 0).applyQuaternion(G));
      this.reach(`arm${s}`, `fore${s}`, `hand${s}`, wrist, pole, 1); b[`hand${s}`].quaternion.copy(b[`fore${s}`].getWorldQuaternion(new THREE.Quaternion()).premultiply(this.inv).invert()).multiply(G);
    }
  }
  /** me: очі гравця; S: куди дивиться охорона, { foe, x, z }. */
  update(me, S, dt, t) {
    const { h, f } = this, b = h.b, q = Math.min(1, dt * 5), T = t + this.k * 1.7, dx = me.x - f.x, dz = me.z - f.z, d = Math.hypot(dx, dz), armed = !!this.gun, foe = armed && S?.foe != null;
    const want = foe ? Math.atan2(-(S.x - f.x), -(S.z - f.z)) : f.yaw + (armed && d > 7 ? Math.sin(T * 0.16) * 0.7 : 0); this.yaw += wrap(want - this.yaw) * Math.min(1, dt * (foe ? 7 : 1.6)); this.root.rotation.y = this.yaw;
    const off = wrap(Math.atan2(-dx, -dz) - this.yaw), see = !foe && d < 9 && Math.abs(off) < 1.9; this.turn += ((see ? clamp(off, -1.15, 1.15) : 0) - this.turn) * q; this.nod += ((see ? clamp(Math.atan2(me.y - (f.y + 1.62), Math.max(0.6, d)), -0.5, 0.4) : 0) - this.nod) * q; this.ready += ((foe ? 1 : 0) - this.ready) * Math.min(1, dt * 6); this.kick = Math.max(0, this.kick - dt * 7);
    h.alive(T, armed ? null : 0.07); const A = this.ready, B = 1 - A; b.chest.rotation.y = this.turn * 0.22; b.neck.rotation.y = b.neck.rotation.y * B * (see ? 0.3 : 1) + this.turn * 0.3; b.head.rotation.y = b.head.rotation.y * B * (see ? 0.3 : 1) + this.turn * 0.48; b.head.rotation.x += this.nod;
    if (armed) { // спокійно тримає впоперек грудей, у бою до плеча
      const g = this.gun, mix = (i) => REST[i] * B + AIM[i] * A; b.head.rotation.x -= A * 0.12; b.head.rotation.z = -A * 0.14; b.chest.rotation.y -= A * 0.25; g.position.lerpVectors(REST[0], AIM[0], A); g.position.y += Math.sin(T * 1.6) * 0.004; g.position.z += this.kick * 0.025; g.rotation.set(mix(1) + this.kick * 0.03, mix(2), 0, 'YXZ'); this.hold();
    } else { // торговець час від часу показує рукою на товар
      const g = see && d < 4.5 ? Math.max(0, Math.sin(T * 0.7)) ** 6 : 0; b.armR.rotation.x += g * 0.5; b.armR.rotation.z -= g * 0.15; b.foreR.rotation.x += g * 0.85; b.armL.rotation.x += 0.12; b.foreL.rotation.x += 0.35;
    }
  }
}

Object.assign(Folk.prototype, { aim: Driver.prototype.aim, reach: Driver.prototype.reach }); // дві кістки до точки

/** Усі, хто стоїть довкола камери. Тіла складаємо по одному, щоб не затинатися. */
export class FolkView {
  constructor(scene, map) {
    this.scene = scene; this.map = new Map(); this.range = 130; this.next = 0; const L = havensOf(map); // у меню складаємо всіх наперед: перше обличчя рахується довго
    this.wait = [...L.flatMap((h) => h.folk), ...L.flatMap((h) => Array.from({ length: h.guards }, (_, i) => ({ id: `${h.id}-g${i}`, kind: 'guard' }))).filter((f, i, l) => l.findIndex((o) => Folk.guise(o) === Folk.guise(f)) === i)].reverse();
  }
  shot(id) { const b = this.map.get(id); if (b) b.kick = 1; }
  update(world, cam, dt, t) {
    if (dt === 0 && this.wait.length) { const b = new Folk({ x: 0, y: 0, z: 0, yaw: 0, ...this.wait.pop() }); b.h.body.skeleton.dispose(); }
    const L = world.map.folk ?? [], seen = new Set(); let built = t < this.next;
    for (const f of L) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d > this.range || (f.indoors && d > 45)) continue; let b = this.map.get(f.id); if (b && b.f !== f) { this.drop(f.id); b = null; }
      if (!b) { if (built) continue; built = true; this.next = t + 0.25; b = new Folk(f); this.map.set(f.id, b); this.scene.add(b.root); b.update(cam, null, 0, t); } seen.add(f.id); b.detail(d); b.root.visible = d < 8 || (f.x - cam.x) * cam.fx + (f.z - cam.z) * cam.fz > -4; if (b.root.visible) b.update(cam, world.watch.get(f.id), dt, t);
    }
    for (const id of this.map.keys()) if (!seen.has(id)) this.drop(id);
  }
  drop(id) { const b = this.map.get(id); this.scene.remove(b.root); b.h.body.skeleton.dispose(); this.map.delete(id); }
}
