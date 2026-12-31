import * as THREE from 'three';
import { ITEMS } from '../sim/items.js';
import { burden } from '../sim/inventory.js';
import { GUN, itemKey, itemModel } from './items3d.js';
import { Man } from './folk3d.js';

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
class Mate extends Man {
  constructor(p) {
    const n = num(p.id), held = heldOf(p), gun = held && GUN[held.item] && ITEMS[held.item].kind === 'weapon' ? held : null;
    super({ id: n % 1e6, face: { id: p.id, name: p.name }, mate: { p, gun }, look: 0, side: null, get x() { return p.x; }, get y() { return p.y; }, get z() { return p.z; }, get yaw() { return p.sit ? p.sit.yaw : p.yaw; }, get pace() { return p.pace ?? 0; }, get vx() { return p.vx ?? 0; }, get vz() { return p.vz ?? 0; }, att: p.gear, stun: 0, tx: 0, tz: 0, get state() { return p.alive ? 'chase' : 'dead'; }, get load() { return p.act === 'reload' || p.act === 'rounds' ? 1 : 0; }, get vis() { return true; }, deadFor: 0 });
    this.p = p; this.full = keyOf(p); this.hot = 0; if (held && !gun) { const m = itemModel(held), two = !!ITEMS[held.item].melee; m.position.set(-0.03, -0.09, 0); m.rotation.set(two ? 0 : -1.4, 0, 0); this.h.b.handR.add(m); this.tool = m; }
    this.name = tag(p.name ?? ''); this.name.position.y = 2.02; this.root.add(this.name);
  }
  /** Сидить (руки між колін) або лежить на спині. */
  rest3(s, t) {
    const b = this.h.b; this.yaw = s.yaw; this.how = s.lie ? 'lie' : 'log'; if (s.lie) { const f = this.f; this.f = { x: s.x - Math.sin(s.yaw) * 0.55, y: s.y + 0.05, z: s.z - Math.cos(s.yaw) * 0.55 }; this.lie(t); this.f = f; this.name.position.y = 1.2; return; }
    this.root.position.set(s.x, s.fy, s.z); this.root.rotation.set(0, s.yaw, 0); for (const n of ['neck', 'head']) b[n].rotation.x *= 0.5; this.settle(t); b.hips.position.y = s.y - s.fy + 0.02; this.name.position.y = 1.6;
  }
  /** Лежить на животі, голова піднята, зброя перед собою; повзе, перебираючи ліктями. */
  flat(p, dt) {
    const b = this.h.b, y = p.yaw, w = (this.crawl = (this.crawl ?? 0) + (p.pace ?? 0) * dt * 5), k = Math.min(1, (p.pace ?? 0) * 2), s = Math.sin(w) * k; this.root.rotation.set(-Math.PI / 2, y, 0, 'YXZ'); this.root.position.set(p.x + Math.sin(y) * 1.45, p.y + 0.13, p.z + Math.cos(y) * 1.45); b.hips.position.y = this.h.hipY; b.hips.rotation.set(0, s * 0.12, 0); b.spine.rotation.set(0.12, 0, 0); b.chest.rotation.set(0.22, 0, 0); b.neck.rotation.set(0.5, 0, 0); b.head.rotation.set(0.45 + p.pitch * 0.5, 0, 0);
    b.legL.rotation.set(0.05, 0, -0.16 - Math.max(0, s) * 0.5); b.legR.rotation.set(0.05, 0, 0.16 + Math.max(0, -s) * 0.5); b.shinL.rotation.set(-0.08 - Math.max(0, s) * 0.8, 0, 0); b.shinR.rotation.set(-0.08 - Math.max(0, -s) * 0.8, 0, 0); b.footL.rotation.set(-1.1, 0, 0); b.footR.rotation.set(-1.1, 0, 0); this.name.position.set(0, 1.6, 0.75);
    if (p.down > 0) { b.neck.rotation.x = 0.1; b.head.rotation.set(-0.05, 0.7, 0); b.chest.rotation.x = 0.05 + s * 0.1; b.legR.rotation.z = 0.32; b.shinR.rotation.x = -0.9; b.armL.rotation.set(2.4 + s * 0.35, 0, -0.35); b.foreL.rotation.set(0.7, 0, 0); b.armR.rotation.set(0.35, 0, 0.3); b.foreR.rotation.set(1.5, 0, -0.5); if (this.gun) this.gun.visible = false; return; }
    if (this.gun) { this.gun.position.set(0.09, 1.86, 0.07); this.gun.rotation.set(Math.PI / 2 + p.pitch, 0, 0); this.hold(); } else for (const [q, i] of [['L', 1], ['R', -1]]) { b[`arm${q}`].rotation.set(2.5 + s * i * 0.3, 0, i * -0.35); b[`fore${q}`].rotation.set(0.9 - s * i * 0.3, 0, 0); }
  }
  /** Пливе: тіло похиле, руки гребуть, ноги б'ють по воді. На місці тримається майже сторч. */
  swim(p, dt, t) {
    const b = this.h.b, y = p.yaw, go = (this.wet = (this.wet ?? 0) + (Math.min(1, (p.pace ?? 0) / 0.8) - (this.wet ?? 0)) * Math.min(1, dt * 4)), a = 0.25 + go * 0.95, c = ((this.crawl = (this.crawl ?? 0) + dt * (0.45 + go * 0.4)) % 1), s = Math.sin(c * Math.PI * 2); if (this.gun) this.gun.visible = false;
    this.root.rotation.set(-a, y, 0, 'YXZ'); const l = 1.5; this.root.position.set(p.x + Math.sin(y) * Math.sin(a) * l, p.y + 1.42 - Math.cos(a) * l, p.z + Math.cos(y) * Math.sin(a) * l); b.hips.position.y = this.h.hipY; b.spine.rotation.set(0.1, 0, 0); b.chest.rotation.set(0.15, 0, 0); b.neck.rotation.set(a * 0.4, 0, 0); b.head.rotation.set(a * 0.45 + p.pitch * 0.4, 0, 0);
    for (const [q, i] of [['L', 1], ['R', -1]]) { b[`arm${q}`].rotation.set(1.9 + s * 0.75 * go, 0, i * -(0.75 - Math.cos(c * Math.PI * 2) * 0.6 * go)); b[`fore${q}`].rotation.set(0.55 - s * 0.45 * go, 0, 0); const w = Math.sin(t * (3 + go * 4) + i * Math.PI / 2); b[`leg${q}`].rotation.set(0.05 + w * 0.32, 0, i * -0.08); b[`shin${q}`].rotation.set(-0.3 - w * 0.25, 0, 0); b[`foot${q}`].rotation.set(-0.8, 0, 0); }
  }
  update(me, S, dt, t) {
    const { p, z, h } = this, b = h.b; if (!p.alive) z.deadFor += dt; this.hot = Math.max(0, this.hot - dt); if (this.kick > 0.9) this.hot = 1.2; const aim = !!this.gun && (p.ads || this.hot > 0); z.tx = p.x - Math.sin(p.yaw) * 30; z.tz = p.z - Math.cos(p.yaw) * 30; Object.defineProperty(z, 'vis', { value: aim, configurable: true });
    this.want = p.emote?.k === 'dance' && !p.sit && !p.prone ? 'dance' : null; super.update(me, S, dt, t); const d = Math.hypot(me.x - p.x, me.y - p.y, me.z - p.z), k = 0.17 + d * 0.012; this.name.visible = d < (p.down > 0 ? 160 : 90) && p.alive; this.name.material.color.set(p.down > 0 ? '#ff6a50' : '#ffffff'); this.name.scale.set(this.name.userData.k * k, k, 1); if (!p.alive) return; if (this.gun) this.gun.visible = !p.sit; if (p.sit) return this.rest3(p.sit, t); if (this.how) { this.how = undefined; this.root.rotation.set(0, p.yaw, 0); }
    const c = this.low3; this.name.position.set(0, 2.02 - c * 0.4, 0);
    if (p.swim === 1 && !aim) { this.how = 'swim'; return this.swim(p, dt, t); } if (p.prone || p.swim === 2) { this.how = 'prone'; this.flat(p, dt); if (p.swim === 2) { if (this.gun) this.gun.visible = false; for (const [s, q] of [['L', 0], ['R', Math.PI]]) { const w = Math.sin(t * 5 + q); b[`leg${s}`].rotation.x += w * 0.3; b[`shin${s}`].rotation.x = -0.25 - w * 0.25; } } return; } { const q = p.lean ?? 0; b.spine.rotation.z = -q * 0.2; b.chest.rotation.z = -q * 0.14; b.head.rotation.z = q * 0.16; }
    if (this.gun) this.gun.visible = !p.emote; if (p.emote) { this.et = (this.et ?? 0) + dt; return gesture(b, p.emote.k, this.et); } this.et = 0; if (this.sick > 0) { this.sick -= dt; const k = Math.min(1, this.sick * 3, (1.6 - this.sick) * 4), w = Math.sin((1.6 - this.sick) * 7.5) * 0.12; b.spine.rotation.x -= (0.45 + w) * k; b.chest.rotation.x -= 0.4 * k; b.head.rotation.x -= 0.25 * k; }
    if (!aim) b.head.rotation.x += p.pitch * 0.6; if (this.gun) { const A = this.ready; if (A > 0.01) { this.gun.rotation.x += p.pitch * A; this.gun.position.y += Math.sin(p.pitch) * 0.36 * A; b.chest.rotation.x += p.pitch * 0.3 * A; } this.hold(); }
    else if (this.tool) { b.armR.rotation.x = 0.3; b.foreR.rotation.x = 1.05; } if (p.mantle) { const k = Math.min(1, p.mantle.t / p.mantle.dur), up = 1 - Math.min(1, k / 0.6), kn = Math.sin(k * Math.PI); b.spine.rotation.x -= kn * 0.35; for (const [s, q] of [['L', 0], ['R', 1]]) { b[`arm${s}`].rotation.x = 0.5 + up * 2.3; b[`fore${s}`].rotation.x = 0.3 + kn * 0.5; b[`leg${s}`].rotation.x = kn * (q ? 1.5 : 0.7); b[`shin${s}`].rotation.x = -kn * (q ? 1.7 : 0.9); } } if (p.climb) for (const [s, q] of [['L', 0], ['R', Math.PI]]) { const w = Math.sin(p.y * 5 + q); b[`arm${s}`].rotation.x = 2.3 + w * 0.35; b[`fore${s}`].rotation.x = 0.5 - w * 0.3; b[`leg${s}`].rotation.x = 0.7 - w * 0.5; b[`shin${s}`].rotation.x = -1.1 + w * 0.5; }
  }
}
export class MateView {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.next = 0; }
  retch(id) { const m = this.map.get(id); if (m) m.sick = 1.6; }
  shot(id) { const m = this.map.get(id); if (m) m.kick = 1; }
  update(world, self, cam, dt, t) {
    const seen = new Set(); for (const p of world.players.values()) {
      if (p.id === self || p.x === undefined || !p.gear) continue; const d = Math.hypot(p.x - cam.x, p.z - cam.z); if (d > 260) continue; let m = this.map.get(p.id); if (m && (m.p !== p || m.full !== keyOf(p))) { if (t < this.next) { seen.add(p.id); m.update(cam, null, dt, t); continue; } this.drop(p.id); m = null; }
      if (!m) { if (t < this.next) continue; this.next = t + 0.25; m = new Mate(p); this.map.set(p.id, m); this.scene.add(m.root); } seen.add(p.id); m.detail(d); m.root.visible = !p.board && (!p.ride || p.ride.kind === 'train' || p.ride.kind === 'drezyna') && (p.vehicle === null || p.vehicle === undefined || !!p.room); if (m.root.visible) m.update(cam, null, dt, t);
    }
    for (const id of [...this.map.keys()]) if (!seen.has(id)) this.drop(id);
  }
  drop(id) { const m = this.map.get(id); this.scene.remove(m.root); m.h.body.skeleton.dispose(); m.name.material.map.dispose(); m.name.material.dispose(); this.map.delete(id); }
}
