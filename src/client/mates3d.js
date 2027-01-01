import * as THREE from 'three';
import { ITEMS } from '../sim/items.js';
import { bulky, burden } from '../sim/inventory.js';
import { gloveOf } from './human.js';
import { GUN, itemKey, itemModel } from './items3d.js';
import { Man, hurl } from './folk3d.js';
import { CRAWL, PART, blow, lay } from './moves.js';

/* Друзі онлайн: те саме тіло, що в людей Зони, але в справжніх речах гравця. У руках те, що він тримає; ім'я над головою. */
const num = (id) => [...String(id)].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0;
const heldOf = (p) => Object.values(p.gear).find((i) => i && i.uid === p.held) ?? burden(p) ?? null, keyOf = (p) => Object.entries(p.gear).map(([s, i]) => (i ? s + itemKey(i) : '')).join() + p.held + p.she;
function tag(name) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), F = '600 34px Georgia, serif'; g.font = F; c.width = Math.ceil(g.measureText(name).width) + 24; c.height = 48; g.font = F; g.textBaseline = 'middle'; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,10,8,.8)'; g.fillStyle = '#ece3cc'; g.strokeText(name, 12, 25); g.fillText(name, 12, 25);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.userData.k = c.width / c.height; return s;
}
/** Жест тілом. Руки: x уперед угору, z від тіла (ліва від'ємна). */
function gesture(b, k, t) {
  if (k === 'dance') return; // танець записаний: moves.js
  const arm = (s, x, z, fore, y = 0) => { b[`arm${s}`].rotation.set(x, y, s === 'R' ? z : -z); b[`fore${s}`].rotation.set(fore, 0, 0); b[`hand${s}`].rotation.set(0, 0, 0); }, low = (s) => arm(s, 0.03, -0.06, 0.2), w = Math.sin(t * 9); low('L'); low('R');
  if (k === 'wave') { arm('R', 2.5, 0.25 + w * 0.3, 0.5); } else if (k === 'point') arm('R', 1.5, 0, 0.05); else if (k === 'come') arm('R', 1.35, 0.1, 0.5 + (Math.sin(t * 6) * 0.5 + 0.5) * 1.3); else if (k === 'halt') arm('R', 1.5, 0.05, 0.35);
  else if (k === 'nod') b.head.rotation.x -= Math.max(0, Math.sin(t * 8)) * 0.35; else if (k === 'nope') b.head.rotation.y = Math.sin(t * 8) * 0.5; else if (k === 'clap') { const c = Math.abs(Math.sin(t * 8)) * 0.3; arm('L', 0.8, c - 0.2, 1.2); arm('R', 0.8, c - 0.2, 1.2); }
  else if (k === 'salute') arm('R', 1.25, 1.1, 2.2); else if (k === 'hands') { arm('L', 2.75, 0.35, 0.25); arm('R', 2.75, 0.35, 0.25); }
}
/** Долоня на землі, коли тіло лежить: осі кореня тіла, y уздовж тіла до голови. */
const FLAT = Object.fromEntries([['L', -1], ['R', 1]].map(([n, q]) => { const Y = new THREE.Vector3(q * 0.1, -1, 0).normalize(), X = new THREE.Vector3(0, 0, q); return [n, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)))]; }));
class Mate extends Man {
  constructor(p) {
    const n = num(p.id), held = heldOf(p), gun = held && GUN[held.item] && ITEMS[held.item].kind === 'weapon' ? held : null;
    super({ id: n % 1e6, face: { id: p.id, name: p.name }, mate: { p, gun }, look: 0, side: null, get x() { return p.x; }, get y() { return p.y; }, get z() { return p.z; }, get yaw() { return p.sit ? p.sit.yaw : p.bench ? p.bench.yaw : p.yaw; }, get pace() { return p.pace ?? 0; }, get vx() { return p.vx ?? 0; }, get vz() { return p.vz ?? 0; }, att: p.gear, stun: 0, tx: 0, tz: 0, get state() { return p.alive ? 'chase' : 'dead'; }, get load() { return p.act === 'reload' || p.act === 'rounds' ? 1 : 0; }, get vis() { return true; }, deadFor: 0 });
    this.p = p; this.full = keyOf(p); this.hot = 0; this.held = held; if (held && !gun && bulky(held)) { const m = itemModel(held), box = new THREE.Box3().setFromObject(m), s = box.getSize(new THREE.Vector3()), g = (this.big = new THREE.Group()); m.position.sub(box.getCenter(new THREE.Vector3())); g.add(m); g.scale.setScalar(Math.min(1, 0.7 / Math.max(s.x, s.y, s.z))); g.position.set(0, 1.02, -0.34 - Math.min(0.2, s.z / 2 * g.scale.x)); this.root.add(g); } else if (held && !gun) { const m = itemModel(held), two = !!ITEMS[held.item].melee; m.position.set(-0.03, -0.09, 0); m.rotation.set(two ? -1.85 : -1.4, 0, 0); this.h.b.handR.add(m); if (two) this.fist(0.9); this.tool = m; }
    this.name = tag(p.name ?? ''); this.name.position.y = 2.02; this.root.add(this.name);
  }
  fist(curl) { this.h.glove(gloveOf(this.p.gear.hands), curl, this.p.gear.hands); }
  /** Сидить (руки між колін) або лежить на спині. */
  rest3(s, t) {
    const b = this.h.b; this.yaw = s.yaw; this.how = s.lie ? 'lie' : 'log'; if (s.lie) { const f = this.f; this.f = { x: s.x - Math.sin(s.yaw) * 0.55, y: s.y + 0.05, z: s.z - Math.cos(s.yaw) * 0.55 }; this.lie(t); this.f = f; this.name.position.y = 1.2; return; }
    this.root.position.set(s.x, s.fy, s.z); this.root.rotation.set(0, s.yaw, 0); for (const n of ['neck', 'head']) b[n].rotation.x *= 0.5; this.settle(t); b.hips.position.y = s.y - s.fy + 0.02; this.name.position.y = 1.6;
  }
  /** Лежить на животі, голова піднята, зброя перед собою; повзе: ліва рука з правим коліном, тоді навпаки. */
  flat(p, dt) {
    const b = this.h.b, y = p.yaw, down = p.down > 0, k = (this.creep = (this.creep ?? 0) + (Math.min(1, (p.pace ?? 0) * 2.2) - (this.creep ?? 0)) * Math.min(1, dt * 7)), w = (this.crawl = (this.crawl ?? 0) + (p.pace ?? 0) * dt * CRAWL), s = Math.sin(w) * k;
    this.root.rotation.set(-Math.PI / 2, y, 0, 'YXZ'); this.root.position.set(p.x + Math.sin(y) * 1.45, p.y + 0.13 + Math.abs(Math.cos(w)) * 0.025 * k, p.z + Math.cos(y) * 1.45); b.hips.position.set(s * 0.03, this.h.hipY, 0); b.hips.rotation.set(0, s * 0.16, s * 0.13); b.spine.rotation.set(0.12, 0, -s * 0.14); b.chest.rotation.set(0.22, -s * 0.14, -s * 0.12); b.neck.rotation.set(0.5, 0, 0); b.head.rotation.set(0.45 + p.pitch * 0.5, 0, s * 0.1); this.name.position.set(0, 1.6, 0.75);
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const at = (o) => this.root.worldToLocal(o.getWorldPosition(new THREE.Vector3())), mix = (a, c, f) => a + (c - a) * f, ease = (f) => f * f * (3 - 2 * f);
    const cycle = (off) => { const c = (((w / (2 * Math.PI) + off) % 1) + 1) % 1; return c < 0.6 ? [c / 0.6, 0] : [1 - ease((c - 0.6) / 0.4), Math.sin((c - 0.6) / 0.4 * Math.PI)]; }; // [скільки відштовхнувся, підняв]
    for (const [n, q] of [['L', -1], ['R', 1]]) { // коліно йде вбік і вгору, стопа впирається й випрямляє ногу
      const [push, lift] = cycle(q > 0 ? 0.5 : 0), a = at(b[`leg${n}`]), lame = down && q > 0, f = lame ? 0 : k, bent = 1 - push; this.reach(`leg${n}`, `shin${n}`, `foot${n}`, new THREE.Vector3(a.x + q * mix(0.1, 0.12 + bent * 0.2, f), a.y - mix(0.83, 0.84 - bent * 0.4, f), -0.045 + lift * 0.05 * f), new THREE.Vector3(q, 0.35, -0.12), -1); b[`foot${n}`].rotation.set(-1.1, 0, 0);
    }
    if (down) { b.neck.rotation.x = 0.1; b.head.rotation.set(-0.05, 0.7, 0); b.chest.rotation.x = 0.05 + s * 0.1; b.armL.rotation.set(2.4 + s * 0.35, 0, -0.35); b.foreL.rotation.set(0.7, 0, 0); b.armR.rotation.set(0.35, 0, 0.3); b.foreR.rotation.set(1.5, 0, -0.5); if (this.gun) this.gun.visible = false; return; }
    const paw = (n, q) => { const [pull, lift] = cycle(q > 0 ? 0 : 0.5), a = at(b[`arm${n}`]); this.reach(`arm${n}`, `fore${n}`, `hand${n}`, new THREE.Vector3(a.x + q * mix(0.02, 0.02 + pull * 0.06, k), a.y + mix(0.32, 0.44 - pull * 0.38, k), -0.1 + lift * 0.1 * k), new THREE.Vector3(q, -0.25, -0.1), 1); const G = FLAT[n]; b[`hand${n}`].quaternion.copy(b[`fore${n}`].getWorldQuaternion(new THREE.Quaternion()).premultiply(this.inv).invert()).multiply(G); };
    if (!this.gun) { paw('L', -1); paw('R', 1); return; } const c = k * (p.ads ? 0 : 1); this.gun.position.set(0.09 + s * 0.02, 1.86 + Math.cos(w) * 0.05 * c, 0.07 - 0.02 * c); this.gun.rotation.set(Math.PI / 2 + p.pitch * (1 - c), 0, -0.35 * c); this.hold();
    if (c > 0.02) { const l = ['armL', 'foreL', 'handL'].map((n) => b[n]), was = l.map((o) => o.quaternion.clone()); this.root.updateMatrixWorld(true); paw('L', -1); l.forEach((o, i) => { const to = o.quaternion.clone(); o.quaternion.copy(was[i]).slerp(to, c); }); } // ліва гребе, права несе зброю
  }
  /** Пливе: на місці стоїть у воді сторч, у русі лягає на воду; під водою тягнеться туди, куди дивиться. */
  swim(p, dt) {
    const deep = p.swim === 2, go = (this.wet = (this.wet ?? 0) + ((deep || p.pace > 0.35 ? 1 : 0) - (this.wet ?? 0)) * Math.min(1, dt * 3)), y = p.yaw, a = deep ? p.pitch : 0; if (this.gun) this.gun.visible = false;
    this.moves.pose(this.h); const mid = deep ? 0.7 : 1.2, l = 0.55 * go, up = go + 0.02; // up: де стегна над коренем лежачого тіла
    this.root.rotation.set(a, y, 0, 'YXZ'); const Y0 = deep ? p.y + mid - Math.cos(a) * up - Math.sin(a) * l : p.y + (mid - 1.32) * (1 - go) + (mid - 1) * go, b0 = l * Math.cos(a) - Math.sin(a) * up * (deep ? 1 : 0); this.root.position.set(p.x + Math.sin(y) * b0, Y0, p.z + Math.cos(y) * b0); this.h.b.head.rotation.x += p.pitch * 0.3; this.name.position.y = 1.4 + (1 - go) * 0.5;
  }
  update(me, S, dt, t) {
    const { p, z, h } = this, b = h.b; if (!p.alive) z.deadFor += dt; this.hot = Math.max(0, this.hot - dt); if (this.kick > 0.9) this.hot = 1.2; const aim = !!this.gun && (p.ads || this.hot > 0); z.tx = p.x - Math.sin(p.yaw) * 30; z.tz = p.z - Math.cos(p.yaw) * 30; Object.defineProperty(z, 'vis', { value: aim, configurable: true });
    this.want = p.emote?.k === 'dance' && !p.sit && !p.prone ? 'dance' : null; super.update(me, S, dt, t); const d = Math.hypot(me.x - p.x, me.y - p.y, me.z - p.z), k = 0.17 + d * 0.012; this.name.visible = d < (p.down > 0 ? 160 : 90) && p.alive; this.name.material.color.set(p.down > 0 ? '#ff6a50' : '#ffffff'); this.name.scale.set(this.name.userData.k * k, k, 1); if (!p.alive) return; if (this.gun) this.gun.visible = !p.sit && !p.bench; if (p.sit || p.bench) return this.rest3(p.sit ?? p.bench, t); if (this.how) { this.how = undefined; this.root.rotation.set(0, p.yaw, 0); }
    if (this.bare && !this.trick) { this.bare = false; this.fist(0.3); } const c = this.low3; this.name.position.set(0, 2.02 - c * 0.4, 0);
    if (p.swim && !aim && !(p.down > 0)) { this.how = 'swim'; return this.swim(p, dt); } if (p.prone || p.swim === 2) { this.how = 'prone'; this.flat(p, dt); if (p.swim === 2) { if (this.gun) this.gun.visible = false; for (const [s, q] of [['L', 0], ['R', Math.PI]]) { const w = Math.sin(t * 5 + q); b[`leg${s}`].rotation.x += w * 0.3; b[`shin${s}`].rotation.x = -0.25 - w * 0.25; } } return; } { const f = p.bow ?? 0; if (f) { b.spine.rotation.x -= f * 0.3; b.chest.rotation.x -= f * 0.22; b.neck.rotation.x += f * 0.2; b.head.rotation.x += f * 0.26; } const q = p.lean ?? 0; b.spine.rotation.z = -q * 0.2; b.chest.rotation.z = -q * 0.14; b.head.rotation.z = q * 0.16; }
    if (p.emote) { this.et = (this.et ?? 0) + dt; return gesture(b, p.emote.k, this.et); } this.et = 0; if (this.sick > 0) { this.sick -= dt; const k = Math.min(1, this.sick * 3, (1.6 - this.sick) * 4), w = Math.sin((1.6 - this.sick) * 7.5) * 0.12; b.spine.rotation.x -= (0.45 + w) * k; b.chest.rotation.x -= 0.4 * k; b.head.rotation.x -= 0.25 * k; }
    if (!aim) b.head.rotation.x += p.pitch * 0.6; if (this.gun) { const A = this.off ? 0 : this.ready; if (A > 0.01) { this.gun.rotation.x += p.pitch * A; this.gun.position.y += Math.sin(p.pitch) * 0.36 * A; b.chest.rotation.x += p.pitch * 0.3 * A; } if (!this.off) this.hold(); }
    else if (this.big) { lay(h, 'carry', t, 1, { loop: true, part: PART.arms }); this.big.position.y = 1.02 - this.low3 * 0.42; } else if (this.tool) { const it = this.held, w = 1 - Math.max(this.trick?.w ?? 0, this.hands3 ?? 0, this.off ? 1 : 0); if (it.lit) lay(h, 'torch', t, w, { loop: true, part: PART.right }); else { b.armR.rotation.x += (0.3 - b.armR.rotation.x) * w; b.foreR.rotation.x += (1.05 - b.foreR.rotation.x) * w; } } if (p.cart) lay(h, 'carry', t, 1, { loop: true, part: PART.arms }); if (p.climb) for (const [s, q] of [['L', 0], ['R', Math.PI]]) { const w = Math.sin(p.y * 5 + q); b[`arm${s}`].rotation.x = 2.3 + w * 0.35; b[`fore${s}`].rotation.x = 0.5 - w * 0.3; b[`leg${s}`].rotation.x = 0.7 - w * 0.5; b[`shin${s}`].rotation.x = -1.1 + w * 0.5; }
  }
}
/** Друг у кріслі десанту чи за пультом бронетранспортера: сидить лицем до проходу або до екрана. */
const bench = (world, p) => { const v = world.carOf(p); return v && { x: p.x, y: p.y + 0.5, z: p.z, fy: p.y, yaw: v.yaw + (p.room.post || p.room.x > 0 ? Math.PI / 2 : -Math.PI / 2) }; };
export class MateView {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.next = 0; }
  retch(id) { const m = this.map.get(id); if (m) m.sick = 1.6; }
  shot(id) { const m = this.map.get(id); if (m) m.kick = 1; }
  strike(e) { const m = this.map.get(e.player); if (!m) return; if (e.item === 'fists' && !m.gun && !m.tool) { m.fist(1); m.bare = true; } m.stunt(blow(e.item === 'fists' ? 'fists' : ITEMS[e.item]?.grip, e.hard, (m.blows = (m.blows ?? -1) + 1), e.long)); }
  toss(id) { this.map.get(id)?.stunt(hurl()); }
  update(world, self, cam, dt, t) {
    const seen = new Set(); for (const p of world.players.values()) {
      if (p.id === self || p.x === undefined || !p.gear) continue; const d = Math.hypot(p.x - cam.x, p.z - cam.z); if (d > 260) continue; let m = this.map.get(p.id); if (m && (m.p !== p || m.full !== keyOf(p))) { if (t < this.next) { seen.add(p.id); m.update(cam, null, dt, t); continue; } this.drop(p.id); m = null; }
      if (!m) { if (t < this.next) continue; this.next = t + 0.25; m = new Mate(p); this.map.set(p.id, m); this.scene.add(m.root); } seen.add(p.id); m.detail(d); m.root.visible = !p.board && (!p.ride || p.ride.kind === 'train' || p.ride.kind === 'drezyna') && (p.vehicle === null || p.vehicle === undefined || !!p.room); p.bench = p.room?.sit || p.room?.post ? bench(world, p) : null; if (m.root.visible) m.update(cam, null, dt, t);
    }
    for (const id of [...this.map.keys()]) if (!seen.has(id)) this.drop(id);
  }
  drop(id) { const m = this.map.get(id); this.scene.remove(m.root); m.h.body.skeleton.dispose(); m.name.material.map.dispose(); m.name.material.dispose(); this.map.delete(id); }
}
