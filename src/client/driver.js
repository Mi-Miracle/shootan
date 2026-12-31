import * as THREE from 'three';
import { RIM, VEHICLES } from '../sim/vehicles.js';
import { Human, SKIN, dressed, gloveOf } from './human.js';
import { itemKey, putOn } from './items3d.js';

/*
 * Тіло водія в кабіні: сидить на сидінні, руки тримають кермо й перехоплюють його, права нога на газі або гальмі.
 * Той самий одяг, що й на гравцеві. Зсередини голову сховано, бо там камера.
 */
const BASE = { top: '#8f8d80', cut: 'tee', pants: '#4b4a46', hair: '#3a2a1e', skin: SKIN, seed: 1, shoes: '#b98566' }, WORN = ['head', 'face', 'under', 'body', 'vest', 'legs', 'feet'];
const V = () => new THREE.Vector3(), a = V(), t = V(), d = V(), e = V(), n = V(), x = V(), z = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), GRIP = 0.028; // GRIP: від осі кисті до осі обода
export class Driver {
  constructor(p) {
    this.key = Driver.key(p); const g = p.gear, h = (this.h = new Human({ ...dressed(p.she ? { ...BASE, she: 1, tress: 'bob' } : BASE, g), head: 'doll' }, `p${[g.body ?? g.under, g.legs, g.feet].map((q) => q?.item ?? '').join()}`)); this.root = h.root; this.gas = 0; this.brake = 0; this.turn = 0;
    for (const s of WORN) if (g[s] && !(s === 'under' && g.body)) putOn(h, g[s]); h.glove(gloveOf(g.hands), 0.85); for (const q of h.hands) q.rotation.z = 0; const b = h.b; this.rest = Object.fromEntries(['foreL', 'handL', 'foreR', 'handR', 'shinL', 'footL', 'shinR', 'footR'].map((k) => [k, b[k].position.clone()]));
  }
  static key(p) { return WORN.concat('hands').map((s) => (p.gear[s] ? itemKey(p.gear[s]) : '')).join('|') + (p.she ? 'w' : ''); }
  /** Повертає кістку так, щоб її продовження йшло вздовж dir, а вісь згину дивилася вздовж hinge (координати тіла). */
  aim(bone, rest, dir, hinge) {
    const y = e.copy(dir).negate().normalize(); x.copy(hinge).addScaledVector(y, -hinge.dot(y)).normalize(); z.crossVectors(x, y); M.makeBasis(x, y, z); Q.setFromRotationMatrix(M);
    Q2.setFromUnitVectors(n.copy(rest).normalize(), a.set(0, -1, 0)); Q.multiply(Q2); bone.parent.getWorldQuaternion(Q2).premultiply(this.inv).invert(); bone.quaternion.copy(Q2.multiply(Q)); bone.updateMatrixWorld(true);
  }
  /** Дві кістки до точки (координати тіла); pole: куди випирає лікоть чи коліно. */
  reach(up, low, end, to, pole, flex) {
    const b = this.h.b, A = this.rest[low], L = this.rest[end], l1 = A.length(), l2 = L.length(), S = this.root.worldToLocal(b[up].getWorldPosition(V())), dir = t.copy(to).sub(S), far = Math.min(dir.length(), (l1 + l2) * 0.995), u = dir.normalize().clone(), k = (l1 * l1 + far * far - l2 * l2) / (2 * far), w = Math.sqrt(Math.max(0, l1 * l1 - k * k));
    const P = d.copy(pole).addScaledVector(u, -pole.dot(u)).normalize(), E = S.clone().addScaledVector(u, k).addScaledVector(P, w), T = S.clone().addScaledVector(u, far), d1 = E.clone().sub(S), d2 = T.sub(E), hinge = V().crossVectors(d1, d2).multiplyScalar(flex);
    this.aim(b[up], A, d1, hinge); this.aim(b[low], L, d2, hinge);
  }
  /** Стоїть у проході чи йде ним (pace): ноги на підлозі трохи нарізно, права рука тримається за поручень, ліва висить. */
  stand_(m, sx, sy, sz, pace, dt) {
    const b = this.h.b, go = (this.go = (this.go ?? 0) + (Math.min(1, pace / 1.2) - (this.go ?? 0)) * Math.min(1, dt * 8)), w = (this.stepT = (this.stepT ?? 0) + pace * dt * 4.2); for (const [s, side] of [['L', -1], ['R', 1]]) { this.reach(`leg${s}`, `shin${s}`, `foot${s}`, V().set(sx + side * 0.13, m.floor + 0.09 + Math.max(0, Math.cos(w) * side) * 0.1 * go, sz + 0.1 + side * (0.07 + Math.sin(w) * 0.2 * go)), V().set(side * 0.1, 0, -1), -1); b[`foot${s}`].quaternion.identity(); }
    this.reach('armR', 'foreR', 'handR', V().set(sx + 0.34, sy + 0.12, sz - 0.26), V().set(1, -0.6, 0.1), 1); b.handR.quaternion.identity(); this.reach('armL', 'foreL', 'handL', V().set(sx - 0.27, sy - 0.8, sz + 0.06), V().set(-0.6, 0, 1), 1); b.handL.quaternion.identity();
  }
  rest_(m, sx, sy, sz) {
    const b = this.h.b, knee = sy - 0.62;
    for (const [s, side] of [['L', -1], ['R', 1]]) {
      this.reach(`leg${s}`, `shin${s}`, `foot${s}`, V().set(sx + side * 0.11, m.floor + 0.1, sz - 0.56), V().set(side * 0.12, 1, -0.5), -1); b[`shin${s}`].getWorldQuaternion(Q2).premultiply(this.inv).invert(); b[`foot${s}`].quaternion.copy(Q2).multiply(Q.setFromAxisAngle(a.set(1, 0, 0), 0.05));
      this.reach(`arm${s}`, `fore${s}`, `hand${s}`, V().set(sx + side * 0.12, knee + 0.1, sz - 0.26), V().set(side * 0.8, -0.8, 0.5), 1); b[`hand${s}`].quaternion.set(0.1, 0, 0, 1).normalize();
    }
  }
  /** Сідає чи встає. B з boarding(): ближча до авто нога заходить перша, дальня остання; руки йдуть на кермо або на коліна. */
  board(v, m, inside, B) {
    const b = this.h.b, { eye: E, k, at, S, side, turn } = B, ez = (q) => { const w = Math.max(0, Math.min(1, q)); return w * w * (3 - 2 * w); }, dip = Math.sin(Math.PI * k), c = Math.cos(turn), n0 = Math.sin(turn), G = at[1], mixed = (p, q, w) => p.map((o, i) => o + (q[i] - o) * w);
    this.root.position.set(E[0], 0, E[2]); this.root.rotation.set(0, turn, 0); this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const loc = ([X, Y, Z]) => { const p = X - E[0], q = Z - E[2]; return V().set(p * c - q * n0, Y, p * n0 + q * c); };
    b.hips.rotation.set(0.2 * k - dip * 0.42, 0, 0); b.spine.rotation.set(-0.06 - dip * 0.12, 0, 0); b.chest.rotation.set(-0.1 * k, 0, 0); b.neck.rotation.set(0.04 + dip * 0.2, 0, 0); b.head.rotation.set(-0.08 + dip * 0.15, 0, 0); b.head.scale.setScalar(inside ? 0.001 : 1); b.hips.position.set(0, 0, 0); this.root.updateMatrixWorld(true);
    b.neck.getWorldPosition(a); this.root.worldToLocal(a); b.hips.position.set(-a.x, E[1] - 0.17 - a.y - (inside ? 0.05 : 0), 0.1 - a.z + (inside ? 0.06 : 0)); this.root.updateMatrixWorld(true);
    for (const [s, q] of [['L', -1], ['R', 1]]) {
      const near = q !== side, w = near ? ez(k / 0.5) : ez((k - 0.42) / 0.5), foot = mixed([at[0] + q * 0.11, G + 0.1, at[2] + (near ? -0.12 : 0.05)], [S[0] + q * 0.11, m.floor + 0.12, S[2] - 0.56], w); foot[1] += Math.sin(Math.PI * w) * 0.2; this.reach(`leg${s}`, `shin${s}`, `foot${s}`, loc(foot), V().set(q * 0.1, 0.15 + w * 0.85, -1 + w * 0.5), -1); b[`shin${s}`].getWorldQuaternion(Q2).premultiply(this.inv).invert(); b[`foot${s}`].quaternion.copy(Q2);
      const h = ez(near ? k / 0.6 : (k - 0.3) / 0.7), drives = S === undefined ? false : B.drives, rim = m.rim.position, end = drives ? [rim.x + q * 0.19, rim.y, rim.z + 0.05] : [S[0] + q * 0.12, S[1] - 0.52, S[2] - 0.26]; this.reach(`arm${s}`, `fore${s}`, `hand${s}`, V().set(q * 0.27, E[1] - 0.82, -0.08).lerp(loc(end), h), V().set(q * 0.8, -0.8, 0.5), 1);
    }
  }
  /** m: модель авто, inside: дивимося з кабіни. */
  /** ride: очі пасажира [x, y, z]; він сидить спокійно, руки на колінах. */
  update(v, m, inside, dt, ride = null, stand = false, pace = 0) {
    const D = VEHICLES[v.type], b = this.h.b, [sx, sy, sz] = ride ?? D.seat, k = Math.min(1, dt * 9), fwd = v.speed >= -0.5; this.gas += ((v.throttle > 0 === fwd && v.throttle !== 0 ? 1 : 0) - this.gas) * k; this.brake += ((v.throttle !== 0 && v.throttle > 0 !== fwd) || v.locked ? k * (1 - this.brake) : -this.brake * k); this.turn += (v.steer - this.turn) * Math.min(1, dt * 14);
    this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(this.inv ??= new THREE.Quaternion()).invert(); const lean = -this.turn * 0.09;
    b.hips.rotation.set(0.2, 0, 0); b.spine.rotation.set(-0.06, 0, lean); b.chest.rotation.set(-0.1, -this.turn * 0.08, lean); b.neck.rotation.set(0.04, 0, -lean); b.head.rotation.set(-0.08, -this.turn * 0.35, -lean * 0.6); b.head.scale.setScalar(inside ? 0.001 : 1);
    b.hips.position.set(0, 0, 0); this.root.updateMatrixWorld(true); // очі мають потрапити туди, де камера, зсередини тіло трохи позаду
    b.neck.getWorldPosition(a); this.root.worldToLocal(a); b.hips.position.set(sx - a.x, sy - 0.17 - a.y - (inside ? 0.05 : 0), sz + 0.1 - a.z + (inside ? 0.06 : 0)); this.root.updateMatrixWorld(true);
    if (ride && stand) return this.stand_(m, sx, sy, sz, pace, dt); if (ride) return this.rest_(m, sx, sy, sz);
    // Кисті на ободі: повертаються з кермом, далеко за півоберту перехоплюють
    const spin = -this.turn * RIM, hold = Math.max(-0.95, Math.min(0.95, spin)), R = m.rim.position;
    for (const [s, side] of [['L', -1], ['R', 1]]) {
      const g = (side < 0 ? Math.PI - 0.32 : 0.32) + hold, X = Math.cos(g) * 0.19, Y = Math.sin(g) * 0.19, c = Math.cos(-0.55), q = Math.sin(-0.55), at = V().set(R.x + X, R.y + Y * c, R.z + Y * q);
      // Обід лежить у кулаку: вісь кулака вздовж дотичної, зап'ясток позаду обода, з боку водія
      const T = V().set(-Math.sin(g) * side, Math.cos(g) * side * c, Math.cos(g) * side * q), W = V().set(side * 0.12, -0.42, 0.9), Zh = T.negate(); W.addScaledVector(Zh, -W.dot(Zh) * 0.62).normalize(); Zh.addScaledVector(W, -Zh.dot(W)).normalize(); const Xh = V().crossVectors(W, Zh), G = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(Xh, W, Zh)), wrist = at.sub(V().set(-side * GRIP, -0.082, 0).applyQuaternion(G));
      this.reach(`arm${s}`, `fore${s}`, `hand${s}`, wrist, V().set(side * 0.75, -1, 0.25), 1); b[`fore${s}`].getWorldQuaternion(Q2).premultiply(this.inv).invert(); b[`hand${s}`].quaternion.copy(Q2).multiply(G);
    }
    const floor = m.floor, pz = sz - 0.72;
    for (const [s, X, Y, Z] of [['L', sx - 0.15, 0.13, 0.06], ['R', sx + 0.09 - this.brake * 0.11, 0.15 - this.gas * 0.02, -this.gas * 0.05 - this.brake * 0.04]]) { this.reach(`leg${s}`, `shin${s}`, `foot${s}`, V().set(X, floor + Y, pz + Z), V().set(s === 'L' ? -0.12 : 0.1, 1, -0.5), -1); b[`shin${s}`].getWorldQuaternion(Q2).premultiply(this.inv).invert(); b[`foot${s}`].quaternion.copy(Q2).multiply(Q.setFromAxisAngle(a.set(1, 0, 0), 0.5 - (s === 'R' ? this.gas * 0.18 + this.brake * 0.15 : 0))); }
  }
}
