import { TRESS } from './women.js';
import { setLevel, steady } from './lod.js';
import { Mover, Stunt, clipOf, heading, lay, PART, twist } from './moves.js';
import { DEEDS } from './deeds.js';
import { LOADS } from './motions.js';
import { PACKS } from './wardrobe.js';
import * as THREE from 'three';
import { P, ball, cap, merge, MATS } from './parts.js';
import { PROPS, propMats } from './props3d.js';
import { Driver } from './driver.js';
import { Human, SKIN, dressed, gloveOf } from './human.js';
import { GUN, itemKey, itemModel, putOn } from './items3d.js';
import { OUTFITS } from '../sim/people.js';
import { Body } from './zombies3d.js';
import { ITEMS, fed, magFor } from '../sim/items.js';
import { havensOf } from '../sim/haven.js';
import { clamp } from '../sim/rng.js';

/*
 * Торговці й охорона безпечних зон: стоять, сидять за столами, лежать, дихають, повертають голову до гравця; охорона цілиться туди, куди каже world.watch.
 * Man: ті, що ходять Зоною (people.js), у тому самому списку, що й мешканці.
 * LOOK: одяг і зовнішність за ім'ям із HAVENS. she: жінка, tress: зачіска з women.js.
 */
export const LOOK = {
  pavuk: { hair: '#5a4a3c', wear: 'sweater leather cargopants boots' }, nina: { hair: '#2b211c', she: 1, tress: 'bun', wear: 'medcoat slacks shoes' }, porokh: { hair: '#3a2d22', wear: 'gorka gorkapants boots beret' }, hvynt: { hair: '#7a4a2a', wear: 'workjacket workpants workboots cap gloves' },
  mlynar: { hair: '#6d675d', wear: 'vatnyk wadded kirza cap' }, orest: { hair: '#8f8b82', wear: 'suitjacket slacks shoes' }, hnat: { hair: '#b0aca2', wear: 'fieldjacket milpants kirza ushanka' },
  sirnyk: { hair: '#7a4a2a', wear: 'hoodie jeans hiking beanie' }, zhuk: { hair: '#1f1b18', wear: 'denim jeans boots' }, lom: { hair: '#4a3826', wear: 'vatnyk workpants kirza' }, kulko: { hair: '#5a4632', wear: 'telnyashka cargopants workboots cap' }, sonya: { hair: '#c9a468', she: 1, tress: 'long', wear: 'sweater cargopants hiking' }, tysha: { hair: '#2a2420', wear: 'tshirt jeans workboots' },
};
/** Вояки «Дитяток-4» і науковці «Дитяток-3», кому не дали власного вигляду. */
const wearing = (l) => ({ ...l, wear: l.wear.split(' ').filter((id) => ITEMS[id]).join(' ') });
const SOLDIERS = [{ hair: '#3a2d22', wear: 'milcoat milpants boots pilotka' }, { hair: '#2a231d', wear: 'fieldjacket milpants boots taccap belt' }, { hair: '#6a5a48', wear: 'milcoat milpants kirza beret' }].map(wearing);
const ARMED = [{ hair: '#2a231d', wear: 'milcoat milpants boots platevest helmet gloves' }, { hair: '#4a3826', wear: 'fieldjacket milpants boots chestrig helmet gloves' }].map(wearing);
const LAB = [{ hair: '#3a2d22', wear: 'medcoat slacks shoes' }, { hair: '#6a5a48', wear: 'ecosuit ecopants gumboots respirator rubbergloves' }, { hair: '#5a4a3c', wear: 'medcoat jeans hiking' }].map(wearing);
Object.assign(LOOK, {
  ilona: { hair: '#8a8178', she: 1, tress: 'bun', wear: 'medcoat slacks shoes' }, savych: { hair: '#b0aca2', wear: 'medcoat slacks shoes' }, halya: { hair: '#7a4a2a', she: 1, tress: 'bun', wear: 'shirt slacks shoes' }, tymish: { hair: '#4a3826', wear: 'workjacket workpants workboots cap' },
  hai: { hair: '#a8a49a', wear: 'suitjacket slacks shoes' }, yurko: { hair: '#2b211c', wear: 'medcoat jeans sneakers' }, vira: { hair: '#c9a468', she: 1, tress: 'long', wear: 'medcoat jeans sneakers rubbergloves' }, bohdan: { hair: '#5a4a3c', wear: 'ecosuit ecopants gumboots rubbergloves' }, panas: { hair: '#6d675d', wear: 'sweater cargopants hiking' }, stepan: { hair: '#3a2d22', wear: 'tshirt trackpants sneakers' },
  lab1: { hair: '#5a3a24', she: 1, tress: 'bob', wear: 'puffer jeans hiking' }, lab2: { hair: '#7a4a2a', wear: 'hoodie cargopants hiking' }, hod2: { hair: '#2a211b', she: 1, tress: 'long', wear: 'raincoat cargopants hiking backpack' }, hod3: { hair: '#3a2d22', wear: 'hazmat rubberpants gumboots gasmask rubbergloves' }, hod4: { hair: '#4a3826', wear: 'workjacket workpants workboots cap gloves' },
  kovtun: { hair: '#6d675d', wear: 'milcoat milpants boots beret' }, oksana: { hair: '#6e3420', she: 1, tress: 'bun', wear: 'milcoat milpants boots' }, rud: { hair: '#8a4a2a', wear: 'workjacket workpants workboots gloves' }, bublyk: { hair: '#4a3826', wear: 'tshirt milpants boots' }, sych: { hair: '#8f8b82', wear: 'vatnyk milpants kirza ushanka' }, koval: { hair: '#5a4a3c', wear: 'milcoat milpants boots beret tacbelt' },
  son1: { hair: '#2a231d', wear: 'telnyashka milpants boots' }, son2: { hair: '#6a5a48', wear: 'tshirt milpants boots' }, instr: { hair: '#3a2d22', wear: 'gorka gorkapants boots beret' }, serzh: { hair: '#2a231d', wear: 'milcoat milpants boots beret tacbelt' }, kins: { hair: '#4a3826', wear: 'milcoat milpants boots beret tacbelt' }, ahod1: { hair: '#8f8b82', wear: 'milcoat milpants boots taccap' }, ahod2: { hair: '#5a4632', wear: 'workjacket milpants boots tankhelmet gloves' },
});
const GUARDS = [
  { hair: '#2a231d', wear: 'gorka gorkapants boots platevest mask sfera gloves' }, { hair: '#3a2d22', wear: 'milcoat milpants boots chestrig beret gloves' },
  { hair: '#4a4038', wear: 'fieldjacket milpants boots platevest taccap shemagh gloves' }, { hair: '#1f1b18', wear: 'milcoat milpants boots vest helmet gloves' },
].map((l) => ({ ...l, wear: l.wear.split(' ').filter((id) => ITEMS[id]).join(' ') }));
const SKINS = [SKIN, '#c69c84', '#b3866c'], num = (id) => [...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0, wrap = (a) => ((a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI;
/** Де лежить автомат у спокої й біля плеча (місце, нахил, поворот, у координатах тіла), і за що його тримають: точка, вісь кулака, куди від неї зап'ясток, лікоть. */
const SLUNG = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.55, Math.PI / 2, 'YXZ')), Q = new THREE.Quaternion(), V = (...a) => new THREE.Vector3(...a), REST = [V(0.1, 1.1, -0.25), -0.42, 0.72], AIM = [V(0.115, 1.395, -0.32), 0, 0], M = new THREE.Matrix4(), C = new THREE.Vector3(), CHEST = V(0, 1.24, 0), HANDS = { R: [V(0, -0.055, 0.035), V(0, -1, 0.25), V(0.15, -0.25, 1), V(0.8, -1, 0.3)], L: [V(0, -0.012, -0.27), V(0, 0, 1), V(-0.7, -0.6, 0.5), V(-0.9, -1, 0.1)] };
/** Зброя охорони: з магазином і прицілом. */
const rifle = () => itemModel({ item: 'ak', ammo: 5, att: fed('ak') ? { mag: { item: magFor('ak'), ammo: 5, att: {} } } : {} });

/** Людина Зони в одязі свого загону: той самий вигляд, що й речі на ній. hair під спільне обличчя з тим самим номером. */
const HERS = ['#2a211b', '#5a3a24', '#8a6a42', '#6e3420'], HAIR = ['#2a231d', '#4a3826', '#6a5a48'], outfit = (side, i) => ({ face: i % 3, hair: HAIR[i % 3], wear: OUTFITS[side][i].join(' ') });
/** Руки на зброї: місця хвату з GUN, пістолет тримають обома руками перед собою. */
const holdOf = (id) => { const G = GUN[id], pocket = G.hip[2] > -0.45 && G.L[2] > 0; return { pocket, load: LOADS[id]?.mag?.at ?? [0, -0.05, G.L[2] * 0.4], hands: { R: [V(G.R[0], G.R[1] - 0.012, G.R[2] - 0.015), ...HANDS.R.slice(1)], L: pocket ? [V(G.R[0] - 0.03, G.R[1] - 0.022, G.R[2] - 0.02), V(0.4, -1, 0.3), V(-0.75, -0.3, 0.9), V(-0.9, -1, 0.2)] : [V(G.L[0], G.L[1] - 0.012, G.L[2]), ...HANDS.L.slice(1)] }, low: pocket ? [V(0.12, 1.02, -0.3), -0.75, 0.35] : REST, up: pocket ? [V(0.05, 1.44, -0.52), 0, 0] : AIM }; };

export class Folk {
  /** Однаковий ключ: однакове обличчя й одяг. */
  static guise(f) { const k = num(f.id); return `${k % GUARDS.length}|${k % 3}`; }
  constructor(f) {
    const guard = f.kind === 'guard', k = num(f.id), arms = guard || !!f.armed, pool = f.armed ? ARMED : { soldier: SOLDIERS, scientist: LAB }[f.kind], L = guard ? GUARDS[k % GUARDS.length] : f.look ?? LOOK[f.id] ?? (pool ? pool[k % pool.length] : LOOK.sirnyk), gear = {}; if (f.gear) { for (const s of ['head', 'face', 'under', 'body', 'vest', 'legs', 'feet', 'waist', 'back', 'hands']) if (f.gear[s]) gear[s] = f.gear[s]; } else for (const id of L.wear.split(' ')) gear[ITEMS[id].slots[0]] = { item: id, uid: 0, att: {}, cond: 100 };
    gear.body ??= gear.under; delete gear.under; if (!gear.body) delete gear.body; // під курткою сорочки не видно
    const face = guard ? `folk${k % 3}` : L.face !== undefined ? `folk${L.face}` : `folk-${f.id}`, base = { top: '#8f8d80', cut: 'tee', pants: '#4b4a46', shoes: '#4a3a2c', hair: L.hair, skin: SKINS[k % 3], she: !!L.she, tress: L.tress ?? TRESS[k % TRESS.length], crowd: true, seed: k % 9, head: face };
    if (guard) { base.hair = ['#2a231d', '#4a3826', '#6a5a48'][k % 3]; } const h = (this.h = new Human(dressed(base, gear), `${face}${['body', 'legs', 'feet'].map((s) => gear[s]?.item).join()}`)); this.root = h.root; this.gear = []; this.f = f; this.k = k % 97;
    for (const it of Object.values(gear)) if (it !== gear.hands) this.gear.push(...putOn(h, it)); h.glove(gloveOf(gear.hands), f.gun || arms ? 'g0.0165' : 0.3, gear.hands); if (!L.she) this.root.scale.setScalar(0.98 + (k % 5) * 0.011);
    if (arms || f.gun) { Object.assign(this, f.gun ? holdOf(f.gun.item) : { hands: HANDS, low: REST, up: AIM }); this.behind = gear.back ? 0.19 + (PACKS[gear.back.item]?.[2] ?? 0.13) : 0.17; this.gun = f.gun ? itemModel(f.gun) : rifle(); this.root.add(this.gun); h.glove(gloveOf(gear.hands), 0.85, gear.hands); for (const q of h.hands) q.rotation.z = 0; } this.rest = Object.fromEntries(['foreL', 'handL', 'foreR', 'handR', 'shinL', 'footL', 'shinR', 'footR'].map((n) => [n, h.b[n].position.clone()])); this.pose(f.pose); this.root.position.set(f.x, f.y, f.z); this.yaw = f.yaw; this.turn = 0; this.nod = 0; this.ready = 0; this.kick = 0;
  }
  /** Сидить, лежить чи стоїть. Ноги згинаються до підлоги, гітара лягає на коліна. */
  pose(k) {
    this.how = k; if (k === 'guitar') { const g = (this.lute = new THREE.Mesh(PROPS.guitar(), propMats)); g.castShadow = true; g.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2 - 0.22)); g.position.set(0.1, 0.7, -0.24); this.root.add(g); }
  }
  /** Поза того, хто не стоїть. d: чи близько камера, тоді рухаємо й руки. */
  settle(T) {
    const { b } = this.h, k = this.how, low = k === 'sit' ? 0.565 : 0.47, lean = k === 'log' ? 0.42 : k === 'guitar' ? 0.16 : 0.1; b.hips.position.set(0, low, 0.06); b.hips.rotation.set(0, 0, 0); b.spine.rotation.set(-lean * 0.5, 0, 0); b.chest.rotation.x -= lean * 0.5; b.head.rotation.x += lean * 0.7;
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const w = k === 'sit' ? 0.12 : 0.17;
    for (const [s, q] of [['L', -1], ['R', 1]]) {
      const out = k === 'sit' ? (q < 0 ? 0.06 : -0.04) : q < 0 ? -0.08 : 0.06; this.reach(`leg${s}`, `shin${s}`, `foot${s}`, V(q * w, 0.085, -0.4 + out), V(q * 0.16, 1, -0.6), -1); b[`shin${s}`].getWorldQuaternion(Q).premultiply(this.inv).invert(); b[`foot${s}`].quaternion.copy(Q);
      let to, back, pole = V(q * 0.9, -0.8, 0.5), axis; // зап'ясток, куди від кулака передпліччя, лікоть
      if (k === 'sit') { const tap = q > 0 ? Math.max(0, Math.sin(T * 0.6)) ** 8 * 0.05 : 0; to = V(q * 0.17, 0.875 + tap, -0.4 - (q > 0 ? 0.04 : 0)); back = V(q * 0.45, 0.12, 1); axis = V(-q, 0, 0.35); }
      else if (k === 'log') { to = V(q * 0.06, 0.63 + Math.sin(T * 1.6) * 0.004, -0.4); back = V(q * 0.8, 0.25, 0.8); axis = V(0, 1, 0.1); }
      else { const str = Math.sin(T * 5.2) * 0.035; to = q > 0 ? V(0.2, 0.82 + str, -0.31) : V(-0.42 + Math.sin(T * 0.9) * 0.05, 0.86, -0.27); back = q > 0 ? V(0.9, 0.5, 0.35) : V(-0.35, -0.9, 0.5); axis = q > 0 ? V(0.3, 1, 0) : V(0.9, 0.3, 0.1); }
      this.reach(`arm${s}`, `fore${s}`, `hand${s}`, to, pole, 1); const y = back.normalize(), z = axis.addScaledVector(y, -y.dot(axis)).normalize(), G = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(V().crossVectors(y, z), y, z)); b[`fore${s}`].getWorldQuaternion(Q).premultiply(this.inv).invert(); b[`hand${s}`].quaternion.copy(Q).multiply(G);
    }
  }
  lie(T) { // на спині, голова на подушці, рука на животі
    const { b } = this.h; this.root.position.set(this.f.x - Math.sin(this.yaw) * 0.86, this.f.y + 0.13, this.f.z - Math.cos(this.yaw) * 0.86); this.root.rotation.set(Math.PI / 2, this.yaw, 0, 'YXZ'); b.neck.rotation.set(-0.2, 0, 0); b.head.rotation.set(-0.12 + Math.sin(T * 0.5) * 0.02, 0.25, 0); b.chest.rotation.set(Math.sin(T * 1.1) * 0.02, 0, 0); b.hips.rotation.set(0, 0, 0); b.spine.rotation.set(0, 0, 0); b.legR.rotation.set(0, 0, 0.04); b.legL.rotation.set(0, 0, -0.04); for (const n of ['shinL', 'shinR', 'footL', 'footR']) b[n].rotation.set(0, 0, 0); b.hips.position.set(0, this.h.hipY, 0); b.armL.rotation.set(0.08, 0, 0.05); b.foreL.rotation.set(0.15, 0, 0); b.handL.rotation.set(0, 0, 0); this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); this.reach('armR', 'foreR', 'handR', V(0.03, 1.12, -0.165 - Math.sin(T * 1.1) * 0.004), V(1, -0.6, 0.6), 1); b.handR.rotation.set(0, 0, 0); if (this.h.lids) this.h.lids.visible = true;
  }
  detail(d) { setLevel(this.root, (this.lv = steady(d, this.lv))); const near = d < 26; if (near === this.near) return; this.near = near; for (const m of [...this.h.hands, ...this.h.shoes, this.h.headMesh]) m.castShadow = near; this.h.eyes.visible = near; }
  /** Обидві кисті на зброї: місце зброї задано, руки тягнуться до неї. */
  hold() {
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const g = this.gun, b = this.h.b;
    for (const [s, side] of [['R', 1], ['L', -1]]) {
      const [grip, axis, back, pole] = this.hands[s], at = side < 0 && this.feed > 0.01 ? this.refill(grip) : grip, z = axis.clone().normalize().applyQuaternion(g.quaternion), y = back.clone().applyQuaternion(g.quaternion); y.addScaledVector(z, -y.dot(z)).normalize(); const G = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(V().crossVectors(y, z), y, z)), wrist = at.clone().applyQuaternion(g.quaternion).add(g.position).sub(V(-side * 0.028, -0.082, 0).applyQuaternion(G));
      this.reach(`arm${s}`, `fore${s}`, `hand${s}`, wrist, pole, 1); b[`hand${s}`].quaternion.copy(b[`fore${s}`].getWorldQuaternion(new THREE.Quaternion()).premultiply(this.inv).invert()).multiply(G);
    }
  }
  /** Ліва кисть міняє магазин: від цівки до нього, вниз до підсумка, назад і до затвора. */
  refill(grip) {
    const m = V(...this.load), belt = V(-0.1, m.y - 0.26, 0.12), c = (this.feedT / 2.1) % 1, e = (a, b) => { const k = clamp((c - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }; return grip.clone().lerp(V().copy(grip).lerp(m, e(0, 0.18)).lerp(belt, e(0.24, 0.42)).lerp(m, e(0.5, 0.68)).lerp(grip, e(0.78, 0.98)), this.feed);
  }
  /** Руки потрібні для іншого: довга зброя за спиною, коротка в кобурі. */
  sling() {
    const g = this.gun; g.visible = !this.pocket; if (this.pocket) return; this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const c = this.h.b.chest; g.position.copy(this.root.worldToLocal(c.localToWorld(V(0.06, 0, this.behind)))); g.quaternion.copy(c.getWorldQuaternion(new THREE.Quaternion()).premultiply(this.inv)).multiply(SLUNG);
  }
  /** Кисті зайняті: порпаються перед грудьми або несуть їжу до рота. k: частка. */
  busy(how, T, k) {
    const { b } = this.h; this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const c = this.root.worldToLocal(b.chest.getWorldPosition(V())), H = this.root.worldToLocal(b.head.getWorldPosition(V())), bite = Math.max(0, Math.sin(T * 2.6)) ** 0.6; b.head.rotation.x -= how === 'mouth' ? -0.1 * bite * k : 0.32 * k;
    for (const [s, q] of [['L', -1], ['R', 1]]) {
      const a = T * 6 + (q > 0 ? 0 : 2.2), to = V(c.x + q * 0.075 + Math.cos(a) * 0.02, c.y - 0.1 + Math.sin(a) * 0.025, c.z - 0.3); if (how === 'mouth') { if (q < 0) continue; to.set(c.x + 0.13, c.y + 0.02, c.z - 0.32).lerp(V(H.x + 0.07, H.y - 0.06, H.z - 0.19), bite); }
      this.reach(`arm${s}`, `fore${s}`, `hand${s}`, this.root.worldToLocal(b[`hand${s}`].getWorldPosition(V())).lerp(to, k), V(q * 0.8, -1, 0.35), 1); b[`hand${s}`].quaternion.slerp(Q.setFromAxisAngle(V(0, 1, 0), q * 0.7), k);
    }
  }
  /** Коротка дія поверх решти: удар, кидок, кивок. */
  stunt(s, fast = false) { this.trick = s; this.quick = fast; }
  /** me: очі гравця; S: куди дивиться охорона, { foe, x, z }. */
  update(me, S, dt, t) {
    const { h, f } = this, b = h.b, q = Math.min(1, dt * 5), T = t + this.k * 1.7, dx = me.x - f.x, dz = me.z - f.z, d = Math.hypot(dx, dz), armed = !!this.gun, foe = armed && (S?.foe != null || (f.aims && !S));
    if (f.walk) { const P = this.root.position, e = Math.min(1, dt * 12); if (Math.hypot(f.x - P.x, f.z - P.z) > 3) P.set(f.x, f.y, f.z); else P.set(P.x + (f.x - P.x) * e, P.y + (f.y - P.y) * e, P.z + (f.z - P.z) * e); }
    const want = foe && S ? Math.atan2(-(S.x - f.x), -(S.z - f.z)) : f.yaw + (armed && d > 7 && !f.gear && !f.walk && !f.aims ? Math.sin(T * 0.16) * 0.7 : 0); this.yaw += wrap(want - this.yaw) * Math.min(1, dt * (foe ? 7 : f.man ? 6 : f.walk ? 4 : 1.6)); this.root.rotation.y = this.yaw;
    const off = wrap(Math.atan2(-dx, -dz) - this.yaw), see = !foe && !f.gear && !f.deed && d < 9 && Math.abs(off) < 1.9; this.turn += ((see ? clamp(off, -1.15, 1.15) : 0) - this.turn) * q; this.nod += ((see ? clamp(Math.atan2(me.y - (f.y + 1.62), Math.max(0.6, d)), -0.5, 0.4) : 0) - this.nod) * q; this.ready += ((foe ? 1 : 0) - this.ready) * Math.min(1, dt * 6); this.kick = Math.max(0, this.kick - dt * 7);
    if (this.how === 'lie') return this.lie(T); const A = this.ready, B = 1 - A, still = this.lute || this.how === 'sit' || this.how === 'log'; h.alive(T, armed ? null : 0.07); if (!still) this.stance(dt, T, see && d < 4.5); else b.chest.rotation.y = b.chest.rotation.z = 0; /* хто сидить, у того позу грудей ніхто не вертає: без цього поворот накопичується, і людина крутиться дзиґою */ const free = B * (see ? 0.3 : 1); b.chest.rotation.y = b.chest.rotation.y * B + this.turn * 0.22; b.neck.rotation.y = b.neck.rotation.y * free + this.turn * 0.3; b.head.rotation.y = b.head.rotation.y * free + this.turn * 0.48; b.head.rotation.x += this.nod;
    if (armed && this.off) this.sling(); else if (armed) { // спокійно тримає впоперек грудей, у бою до плеча
      const g = this.gun, R = this.low, U = this.up; g.visible = true; const mix = (i) => R[i] * B + U[i] * A; b.head.rotation.x -= A * 0.12; b.head.rotation.z = -A * 0.14; b.chest.rotation.y -= A * 0.25; g.position.lerpVectors(R[0], U[0], A); g.position.y += Math.sin(T * 1.6) * 0.004; g.position.z += this.kick * 0.025; g.rotation.set(mix(1) + this.kick * 0.03, mix(2), 0, 'YXZ'); this.root.updateMatrixWorld(true); g.position.add(this.root.worldToLocal(b.chest.getWorldPosition(C)).sub(CHEST)); this.hold(); // зброя йде за грудьми
    } else if (still) { this.settle(T); this.chat = (this.chat ?? 0) + ((see && d < 4 && !this.lute ? 1 : 0) - (this.chat ?? 0)) * Math.min(1, dt * 3); if (this.chat > 0.02) lay(h, 'chat', T, this.chat * 0.9, { loop: true, part: PART.arms }); }
  }
  /** Чим зайнятий той, хто стоїть: розмовляє з гравцем, склав руки або переминається; охорона просто дихає. */
  stance(dt, T, talk) {
    if (this.f.walk) return this.stroll(dt, T);
    const m = (this.moves ??= new Mover()), k = this.k % 5, n = this.gun ? 'idle' : talk ? 'talk' : k === 1 || k === 3 ? 'fold' : k === 4 && Math.sin(T * 0.05) > 0.5 ? 'phone' : 'idle'; m.play(n, dt, { fade: 0.5, start: this.k % 9 * 0.27, rate: 0.9 }).pose(this.h, this.gun ? 0.5 * (1 - this.ready) : 1); if (this.trick && !this.trick.step(this.h, dt)) this.trick = null;
  }
  /** Ходить базою: крокує, а на зупинці робить свою справу. */
  stroll(dt, T) {
    const f = this.f, m = (this.moves ??= new Mover()), go = f.pace > 0.1, W = go ? null : DEEDS[f.deed]; if (go) m.stroll(f.pace, dt); else if (W?.clip) m.play(W.clip, dt, { span: W.span, loop: !W.span, fade: 0.4, rate: 0.8 }); else m.play('idle', dt, { fade: 0.4, start: this.k % 7 * 0.3 });
    this.off = !!W; m.pose(this.h, this.gun && !this.off ? 0.7 * (1 - this.ready) : 1); this.hands3 = (this.hands3 ?? 0) + ((W?.hands ? 1 : 0) - (this.hands3 ?? 0)) * Math.min(1, dt * 5); if (this.hands3 > 0.02) this.busy('work', T, this.hands3);
  }
}

/** Кидок гранати чи каменя: річ уже летить, тож замах короткий. */
export const hurl = () => Object.assign(new Stunt('throw', { from: 0.2, hit: 0.4, when: 0.1, rate: 1.3 }), { free: true });
Object.assign(Folk.prototype, { aim: Driver.prototype.aim, reach: Driver.prototype.reach }); // дві кістки до точки

/** Людина, що ходить: ноги крокують, руки тримають зброю, у бою цілиться, а мертва лежить, як усі. */
/** z.mate: друг онлайн (mates3d.js), у нього справжні речі. */
export class Man extends Folk {
  constructor(z) {
    const f = z.face, M = z.mate, o = M ? { id: f.id, kind: 'man', name: f.name, man: z, look: M?.p.she ? { she: 1, tress: 'bob', face: z.id % 3, hair: HAIR[z.id % 3], wear: '' } : { face: z.id % 3, hair: HAIR[z.id % 3], wear: '' }, gear: M.p.gear, gun: M.gun, get x() { return z.x; }, get y() { return z.y; }, get z() { return z.z; }, get yaw() { return z.yaw; } } : { id: f.id, kind: 'man', name: f.name, man: z, look: z.she ? { ...outfit(z.side, z.look), she: 1, hair: HERS[z.id % HERS.length], tress: TRESS[z.id % TRESS.length] } : outfit(z.side, z.look), gun: { item: z.gun, uid: 0, ammo: 5, att: fed(z.gun) ? { mag: { item: magFor(z.gun), ammo: 5, att: {} } } : {} }, get x() { return z.x; }, get y() { return z.y; }, get z() { return z.z; }, get yaw() { return z.yaw; } };
    super(o); this.z = z; this.phase = z.id; this.wear = worn(z); this.fat = 0; this.tilt = ((z.id * 7) % 10) / 10 - 0.5; this.way = 1; if (z.side === 'echo') this.fade();
  }
  /** Відлунята: напівпривиди, крізь них видно, зброї в руках немає. */
  fade() { const made = new Map(), thin = (m) => { if (!made.has(m)) { const q = m.clone(); Object.assign(q, { transparent: true, opacity: 0.42, depthWrite: true, onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey }); q.emissive?.set('#5f86a8'); if (q.emissiveIntensity !== undefined) q.emissiveIntensity = 0.55; made.set(m, q); } return made.get(m); }; this.root.traverse((o) => { if (o.material) { o.material = Array.isArray(o.material) ? o.material.map(thin) : thin(o.material); o.castShadow = false; } }); if (this.gun) this.gun.visible = false; }
  update(me, S, dt, t) {
    const z = this.z, P = this.root.position, b = this.h.b, q = Math.min(1, dt * 18); if (Math.hypot(z.x - P.x, z.z - P.z) > 4) P.set(z.x, z.y, z.z); else P.set(P.x + (z.x - P.x) * q, P.y + (z.y - P.y) * q, P.z + (z.z - P.z) * q);
    if (z.state === 'dead') { this.gun.visible = false; this.root.rotation.y = this.yaw; if (this.h.lids) this.h.lids.visible = true; return Body.prototype.stride.call(this, z, dt, t); }
    const fight = z.state === 'chase' && z.load <= 0; super.update(me, fight && z.vis ? { foe: 1, x: z.tx, z: z.tz } : null, dt, t); if (fight && z.vis) this.yaw += wrap(z.yaw - this.yaw) * Math.min(1, dt * 9);
    if (z.stun > (this.stun ?? 0) + 0.05 && !this.trick) this.stunt(new Stunt(z.id + Math.round(t * 7) & 1 ? 'hit' : 'struck', { dur: 0.5, rate: 0.8, legs: 0.6 })); this.stun = z.stun; if (this.gun && !this.off && this.feed > 0.01) { this.gun.rotation.z = (0.35 + Math.sin(t * 5) * 0.05) * this.feed; this.hold(); }
  }
  /** Іде куди завгодно, стрибає, працює, сидить навпочіпки. want: кліп на замовлення (жест друга). */
  stance(dt, T) {
    const z = this.z, M = z.mate?.p, m = (this.moves ??= new Mover()), low = M ? M.crouched : z.low, go = z.pace > 0.15, W = DEEDS[M ? M.deed : z.deed], e = Math.min(1, dt * 9), ease = (k, v, q = e) => { this[k] = (this[k] ?? 0) + (v - (this[k] ?? 0)) * q; return this[k]; };
    const { turn, way } = heading(go ? z.vx : 0, go ? z.vz : 0, this.yaw), clip = W?.clip && (!go || W.walk) ? W : null; ease('low3', low && !clip ? 1 : 0); ease('turnL', this.want || clip ? 0 : turn, Math.min(1, dt * 7));
    const air = M && M.grounded === false && !M.climb && !M.mantle && !M.swim && !M.ride && !(M.down > 0); if (air) this.drop3 = (this.drop3 ?? 0) + dt; else { if (this.drop3 > 0.35 && !this.trick) this.stunt(new Stunt('land', { from: 0.1, rate: 1.7, dur: this.drop3 > 0.8 ? 0.6 : 0.4 })); this.drop3 = 0; }
    if (M?.swim && !(M.down > 0)) { const lie = M.swim === 2 || M.pace > 0.35; m.play(lie ? 'swim' : 'tread', dt, { fade: 0.6, rate: lie ? 0.6 + Math.min(1, z.pace / 2) * 0.7 : 1 }); } else if (M?.mantle) m.play('climb', dt, { at: Math.min(1, M.mantle.t / M.mantle.dur) * clipOf('climb').len, loop: false, fade: 0.12 }); else if (this.want) m.play(this.want, dt); else if (clip) m.play(clip.clip, dt, { span: clip.span, loop: !clip.span, fade: 0.35, rate: clip.walk ? Math.min(2.2, z.pace / clipOf('push').speed) : clip.rate ?? 1 }); else if (this.drop3 > 0.12) m.play('leap', dt, { loop: false, start: 0.42, fade: 0.14 });
    else if (low) { if (go) m.play('crouch', dt, { rate: way * Math.min(2.4, z.pace / clipOf('crouch').speed) }); else m.play('low', dt, { start: z.id % 5 * 0.5 }); } else if (go) m.stroll(z.pace * way, dt); else m.play('idle', dt, { fade: 0.3, start: z.id % 7 * 0.3 });
    this.off = !!clip || !!this.want || !!W?.hands || !!M?.mantle || !!M?.emote || !!this.trick?.free; m.pose(this.h, this.gun && !this.off && !(this.drop3 > 0.12) ? (low ? 0.25 : 0.7) * (1 - this.ready) : 1); if (this.low3 > 0.01) this.h.b.hips.position.z -= this.low3 * 0.2; if (Math.abs(this.turnL) > 0.01) twist(this.h, this.turnL);
    if (this.trick && !this.trick.step(this.h, dt, go ? 0 : 1)) this.trick = null; const load = z.load > 0 || W?.gun; ease('feed', load ? 1 : 0, Math.min(1, dt * 6)); this.feedT = load ? (this.feedT ?? 0) + dt : this.feed < 0.05 ? 0 : this.feedT; if (W?.hands) this.how3 = W.hands; if (ease('hands3', W?.hands ? 1 : 0, Math.min(1, dt * 6)) > 0.02) this.busy(this.how3, T, this.hands3);
  }
  detail(d) { super.detail(d); this.h.body.castShadow = d < 70; for (const q of this.gear) q.visible = d < 95; }
}
const worn = (z) => Object.values(z.att).map((a) => (a ? itemKey(a) : '')).join();

/** Усі, хто стоїть довкола камери. Тіла складаємо по одному, щоб не затинатися. */
export class FolkView {
  constructor(scene, map) {
    this.scene = scene; this.map = new Map(); this.range = 130; this.near = 190; this.next = 0; const L = havensOf(map); // у меню складаємо всіх наперед: перше обличчя рахується довго
    this.wait = [...L.flatMap((h) => [...h.folk, ...(h.walks ?? []).filter((w) => w.kind !== 'guard').map(({ id, kind, name, armed }) => ({ id, kind, name, armed }))]), ...L.flatMap((h) => Array.from({ length: h.watch.length }, (_, i) => ({ id: `${h.id}-g${i}`, kind: 'guard' }))).filter((f, i, l) => l.findIndex((o) => Folk.guise(o) === Folk.guise(f)) === i), ...Object.entries(OUTFITS).flatMap(([side, l]) => l.map((_, i) => ({ id: `warm${side}${i}`, kind: 'man', look: outfit(side, i) })))].reverse();
  }
  shot(id) { const b = this.map.get(id); if (b) b.kick = 1; }
  toss(id) { this.map.get(id)?.stunt(hurl()); }
  /** Торговець погоджується чи відмовляє. */
  sign(id, ok) { const b = this.map.get(id); if (b && !b.how) b.stunt(new Stunt(ok ? 'yes' : 'nope', { rate: 1.3, fall: 0.4, legs: 0 })); }
  update(world, cam, dt, t) {
    if (dt === 0 && this.wait.length) { const b = new Folk({ x: 0, y: 0, z: 0, yaw: 0, ...this.wait.pop() }); b.h.body.skeleton.dispose(); }
    const seen = new Set(); let built = t < this.next;
    for (const z of world.zombies) {
      if (!z.side) continue; const id = z.face.id, d = Math.hypot(z.x - cam.x, z.z - cam.z); if (d > this.near) continue; let b = this.map.get(id); if (b && (b.z !== z || b.wear !== worn(z))) { this.drop(id); b = null; }
      if (!b) { if (built) continue; built = true; this.next = t + 0.12; b = new Man(z); this.map.set(id, b); this.scene.add(b.root); if (z.state === 'dead') b.update(cam, null, 1, t); } seen.add(id); b.detail(d); b.root.visible = d < 8 || (z.x - cam.x) * cam.fx + (z.z - cam.z) * cam.fz > -4; if (b.root.visible) b.update(cam, null, dt, t);
    }
    const L = world.map.folk ?? [];
    for (const f of L) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d > this.range || (f.indoors && d > 45)) continue; let b = this.map.get(f.id); if (b && b.f !== f) { this.drop(f.id); b = null; }
      if (!b) { if (built) continue; built = true; this.next = t + 0.25; b = new Folk(f); this.map.set(f.id, b); this.scene.add(b.root); b.update(cam, null, 0, t); } seen.add(f.id); b.detail(d); b.root.visible = d < 8 || (f.x - cam.x) * cam.fx + (f.z - cam.z) * cam.fz > -4; if (b.root.visible) b.update(cam, world.watch.get(f.id), dt, t);
    }
    for (const id of this.map.keys()) if (!seen.has(id)) this.drop(id);
  }
  drop(id) { const b = this.map.get(id); this.scene.remove(b.root); b.h.body.skeleton.dispose(); this.map.delete(id); }
}
