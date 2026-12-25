import * as THREE from 'three';
import { P, lathe, merge } from './parts.js';
import { GUN, OPTIC_LINE, itemKey, itemModel } from './items3d.js';
import { WEAR, clothMat, handGeo, skinMat } from './human.js';
import { ITEMS } from '../sim/items.js';
import { bulky } from '../sim/inventory.js';
import { clamp, lerp } from '../sim/rng.js';

const H = Math.PI / 2, sleeves = {}, sleeve = (c) => (sleeves[c] ??= merge([P('matte', lathe([[0.036, -0.005], [0.041, 0.0], [0.043, 0.02], [0.04, 0.035], [0.046, 0.07], [0.047, 0.1], [0.05, 0.13], [0.049, 0.17], [0.056, 0.22], [0.056, 0.28], [0.062, 0.36], [0.066, 0.5]], 24), c)]));
/** Ставить кисть: arm це напрямок передпліччя від зап'ястка, palm куди дивиться долоня. */
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
function orient(o, side, arm, palm) { Y.set(...arm).normalize(); X.set(...palm).multiplyScalar(-side); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }

/* Як тримати річ: wrap у кулаку, tray на долоні, handle за ручку, hug обома руками. turn: поворот моделі, щоб довга сторона стала вздовж кулака. */
const PALM = 0.0145, UP = { turn: [-H, 0, 0] }, HOLD = {
  water: ['wrap', { up: 0.05 }], cola: ['wrap'], stew: ['wrap'], beans: ['wrap'], pills: ['wrap'], grip: ['wrap'], gunlight: ['wrap', UP], silencer: ['wrap', UP], scope: ['wrap', UP], bigmag: ['wrap'], stock: ['wrap', UP], splint: ['wrap', { ...UP, up: 0.15 }],
  apple: ['tray', { ball: true }], ...Object.fromEntries(['reddot', 'brake', 'ammo9', 'ammo12', 'ammo762', 'ammo545', 'chocolate', 'bandage', 'rawmeat', 'meat', 'matches', 'cleankit', 'plug', 'gloves'].map((k) => [k, ['tray']])),
  medkit: ['handle'], toolbox: ['handle'], battery: ['handle'], jerrycan: ['handle', { turn: [0, H, 0] }],
  schoolbag: ['hug', { low: -0.05 }], backpack: ['hug', { low: -0.1 }], milpack: ['hug', { low: -0.1 }], chestrig: ['hug', { low: 0.3 }], wood: ['hug', { low: 0.3, near: 0 }], scrap: ['hug', { low: 0.25, near: 0 }],
  door: ['hug', { turn: [0, H, 0], tilt: 0.95 }], hood: ['hug', { tilt: 0.95 }], trunk: ['hug', { tilt: 0.95 }], wheel: ['hug', { tilt: 0.9 }],
};
/** Руки й зброя в окремій сцені, щоб не застрягали у стінах. */
export class ViewModel {
  constructor(env) {
    this.scene = new THREE.Scene(); this.scene.environment = env; this.cam = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
    this.hemi = new THREE.HemisphereLight('#fff', '#665', 1); this.sun = new THREE.DirectionalLight('#fff', 1); this.scene.add(this.hemi, this.sun);
    this.flash = new THREE.PointLight('#ffb765', 0, 3); this.scene.add(this.flash);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot); this.gun = new THREE.Group(); this.pivot.add(this.gun);
    [this.L, this.R] = [-1, 1].map((s) => { const g = new THREE.Group(), h = new THREE.Mesh(handGeo(0.75, s), skinMat), c = new THREE.Mesh(sleeve('#5c6470'), clothMat); c.position.y = 0.035; g.add(h, c); g.userData = { h, c, s }; this.pivot.add(g); return g; });
    this.muzzle = new THREE.Group(); const fm = new THREE.MeshBasicMaterial({ color: '#ffd890', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 5, 1, true), fm); c.rotation.set(-Math.PI / 2, i * 1.05, 0); c.position.z = -0.08; this.muzzle.add(c); }
    this.pivot.add(this.muzzle);
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 16), new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false, depthWrite: false })); this.pivot.add(this.dot);
    this.models = {}; this.kick = 0; this.swing = 1; this.ads = 0; this.sway = [0, 0]; this.draw = 0; this.fl = 0; this.bob = 0; this.run = 0; this.kind = 'fists'; this.gear = '';
  }
  set(it, gear) {
    const g = `${gear.body?.item}|${gear.hands?.item}`;
    if (g !== this.gear) { this.gear = g; for (const h of [this.L, this.R]) { h.userData.c.geometry = sleeve(WEAR[gear.body?.item]?.top ?? '#c08a6a'); h.userData.tint = gear.hands ? '#94713f' : null; h.userData.curl = null; } }
    const key = it ? itemKey(it) : null; if (key === this.key) return;
    this.key = key; this.draw = 0; this.swing = 1; this.gun.clear(); this.kind = it ? (ITEMS[it.item].kind === 'weapon' ? it.item : it === gear.carry && bulky(it) ? 'carry' : 'item') : 'fists'; this.def = it ? ITEMS[it.item] : null; this.loot = !!it && it === gear.carry; this.att = it?.att ?? {};
    this.hold = null; if (it) { const m = (this.models[key] ??= itemModel(it)); m.removeFromParent(); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); this.gun.add(m); if (this.kind === 'bat' || this.kind === 'axe') m.position.y = 0.2; if (this.kind === 'item' || this.kind === 'carry') this.grab(it, m); }
    const G = GUN[this.kind]; this.tip = G ? G.muzzle[1] - (this.att.muzzle?.item === 'silencer' ? 0.17 : 0.07) : 0; if (G) this.muzzle.position.set(0, G.muzzle[0], this.tip);
    this.sight = G ? (this.att.optic ? G.optic[0] + OPTIC_LINE[this.att.optic.item] : G.sight) : 0; this.scope = this.att.optic?.item === 'scope'; this.dot.visible = this.att.optic?.item === 'reddot'; if (this.dot.visible) this.dot.position.set(0, this.sight, G.optic[1] - 0.05);
  }
  /** Зводить річ і кисті: де торкається долоня і як річ повернуто. Рахується раз, коли річ береться до рук. */
  grab(it, m) {
    const big = this.kind === 'carry', [type, o = {}] = HOLD[it.item] ?? ['hug'], pose = big && type !== 'handle' ? 'hug' : type, { gun, L, R } = this, V = (...a) => new THREE.Vector3(...a);
    for (const g of [this.pivot, gun]) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); } this.pivot.updateMatrixWorld(true); // міряти від нуля, а не там, де руки були щойно
    if (o.turn) m.rotation.set(...o.turn); this.pivot.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(V()), s = bb.getSize(V()), k = Math.min(1, (big ? 0.56 : { wrap: 0.32, tray: 0.2, handle: 0.36, hug: 0.34 }[pose]) / Math.max(s.x, s.y, s.z)); s.multiplyScalar(k); m.scale.setScalar(k); m.position.copy(c).multiplyScalar(-k);
    gun.position.set(0, 0, 0); gun.rotation.set(0, 0, 0); R.position.set(0, 0, 0); L.position.set(0, 0, 0);
    const basis = (up, back) => { const y = up.normalize(), z = back.addScaledVector(y, -back.dot(y)).normalize(); gun.quaternion.setFromRotationMatrix(M.makeBasis(V().crossVectors(y, z), y, z)); }, palm = (h, x, y, z = 0) => V(x, y, z).applyQuaternion(h.quaternion), at = (g) => ({ p: g.position.clone(), q: g.quaternion.clone() });
    const H0 = { hip: big ? [0, -0.3, -0.8] : { wrap: [0.17, -0.17, -0.44], tray: [0.16, -0.2, -0.4], handle: [0.13, -0.11, -0.52], hug: [0, -0.2, -0.56] }[pose], curl: 0.4 };
    if (pose === 'wrap') { // циліндр у кулаку: пальці обходять його з далекого боку
      const r = Math.min(s.x, s.z) / 2; orient(R, 1, [0.42, -0.2, 0.88], [-1, 0, 0]); basis(palm(R, 0, 0, -1), V(o.yaw ?? 0, 0, 1)); gun.position.copy(palm(R, -PALM - r, -0.082, 0)).addScaledVector(V(0, 1, 0).applyQuaternion(gun.quaternion), s.y * (o.up ?? 0)); H0.curl = Math.round(clamp((0.028 / (r + 0.009) - 0.18) / 1.05, 0.1, 0.95) * 20) / 20;
    } else if (pose === 'tray') { // на відкритій долоні
      orient(R, 1, [0.34, -0.36, 0.87], [-0.12, 1, 0]); basis(palm(R, -1, 0, 0), palm(R, 0, 1, 0)); gun.position.copy(palm(R, -PALM - s.y / 2 - (o.ball ? -0.004 : 0.002), o.ball ? -0.088 : -0.078, 0)); H0.curl = o.ball ? 0.4 : 0.1;
    } else if (pose === 'handle') { // висить на ручці
      orient(R, 1, [0.62, -0.42, 0.66], [0, -1, -0.2]); gun.rotation.set(0, 0.5, 0); gun.position.copy(palm(R, -PALM - 0.008, -0.09, 0)); gun.position.y -= s.y / 2 - (o.bar ?? 0.012) * k; H0.curl = 0.95;
    } else { // обома руками з боків, пальці під дном
      gun.rotation.set(o.tilt ?? 0.22, 0, 0); this.pivot.updateMatrixWorld(true); const ray = new THREE.Raycaster();
      for (const [h, e] of [[L, -1], [R, 1]]) {
        const from = V(e * 2, -s.y * (o.low ?? 0.15), s.z * (o.near ?? 0.12)).applyEuler(gun.rotation); from.x = e * 2; ray.set(from, V(-e, 0, 0)); const hit = ray.intersectObject(m, true)[0], x = hit && hit.point.x * e > s.x * 0.12 ? hit.point.x : e * s.x / 2;
        orient(h, e, [e * 0.3, -0.42, 0.86], [-e * 0.94, 0.34, 0]); h.position.set(x, from.y, from.z).sub(palm(h, -e * PALM, -0.088, 0));
      }
      H0.L = at(L); H0.curl = 0.25;
    }
    H0.R = at(R); H0.gun = at(gun); this.hold = H0;
  }
  /** Кисті тримають справжні щаблі драбини l: ліва парні, права непарні. cam: камера гри, тож місце на екрані збігається. */
  rungs(l, cam) {
    const step = l.step ?? 0.31, last = l.rungs ?? 1e6, y0 = l.r0 ?? l.y0 + 0.28, tx = l.nz, tz = -l.nx, u = (cam.position.y + 0.42 - y0) / step, Q = cam.quaternion.clone().invert(), w = new THREE.Vector3(), dir = (x, y, z) => w.set(x, y, z).applyQuaternion(Q).toArray();
    this.pivot.position.set(0, 0, 0); this.pivot.rotation.set(0, 0, 0); this.cam.fov = cam.fov;
    for (const [h, s] of [[this.L, -1], [this.R, 1]]) {
      const odd = s > 0 ? 1 : 0, top = last - 1 - ((last - 1 - odd) & 1), i = Math.floor((u - odd) / 2) * 2 + odd, f = (u - i) / 2, a = clamp(i - 2, odd, top), b = clamp(i, odd, top), m = clamp(f / 0.3, 0, 1), e = m * m * (3 - 2 * m), out = a === b ? 0 : Math.sin(m * Math.PI) * 0.09, side = s * 0.13;
      orient(h, s, dir(tx * s * 0.22 + l.nx * 0.5, -0.84, tz * s * 0.22 + l.nz * 0.5), dir(-l.nx, 0, -l.nz)); this.curl(h, a !== b && m > 0.1 && m < 0.85 ? 0.35 : 0.9); h.visible = true;
      w.set(l.x + tx * side + l.nx * out, y0 + lerp(a, b, e) * step, l.z + tz * side + l.nz * out).sub(cam.position).applyQuaternion(Q); h.position.copy(w).sub(new THREE.Vector3(-s * (PALM + 0.013), -0.09, 0).applyQuaternion(h.quaternion));
    }
  }
  shot(kick) { this.kick = Math.min(1.5, this.kick + 0.35 + kick * 0.13); this.fl = this.att.muzzle?.item === 'silencer' ? 0 : 0.05; this.muzzle.rotation.z = Math.random() * 6; }
  melee() { this.swing = 0; this.side = -(this.side ?? 1); }
  curl(h, v) { const u = h.userData; if (u.curl === v) return; u.curl = v; u.h.geometry = handGeo(v, u.s, u.tint ?? null); u.h.material = u.tint ? clothMat : skinMat; }

  update(dt, me, look, light, aspect) {
    const G = GUN[this.kind], use = me.action?.type === 'use', wantAds = G && look.ads && !me.action ? 1 : 0;
    this.ads += (wantAds - this.ads) * Math.min(1, dt * 12); this.kick = lerp(this.kick, 0, Math.min(1, dt * 10)); this.swing = Math.min(1, this.swing + dt * (this.kind === 'knife' ? 3.2 : 2.3)); this.draw = Math.min(1, this.draw + dt * 3.4); this.fl -= dt;
    this.sway[0] = lerp(this.sway[0], clamp(look.dx * 0.02, -1, 1), Math.min(1, dt * 9)); this.sway[1] = lerp(this.sway[1], clamp(look.dy * 0.02, -1, 1), Math.min(1, dt * 9));
    const pace = me.grounded ? me.pace : 0; this.bob += dt * (pace > 5 ? 11.5 : pace > 0.3 ? 8 : 1.4);
    const a = this.ads, free = 1 - a * 0.9, amp = (pace > 5 ? 0.024 : pace > 0.3 ? 0.01 : 0.0022) * free, bx = Math.cos(this.bob) * amp, by = -Math.abs(Math.sin(this.bob)) * amp, P0 = this.pivot, L = this.L, R = this.R;
    const hip = G?.hip ?? { knife: [0.17, -0.17, -0.36], bat: [0.2, -0.24, -0.42], axe: [0.2, -0.24, -0.42], item: this.hold?.hip, carry: this.hold?.hip }[this.kind] ?? [0, -0.2, -0.36];
    this.run = lerp(this.run, pace > 5 && !a && !me.action ? 1 : 0, Math.min(1, dt * 7)); const S = this.sway, dr = (1 - this.draw) ** 2;
    P0.position.set(lerp(hip[0], 0, a) + bx - S[0] * 0.025 * free, lerp(hip[1], G ? -this.sight : hip[1], a) + by + S[1] * 0.02 * free - dr * 0.35, lerp(hip[2], G?.ads ?? hip[2], a) + this.kick * 0.045);
    P0.rotation.set(this.kick * 0.06 * (1 - a * 0.75) - dr * 0.8 - this.run * 0.22, (G ? 0.035 * (1 - a) : 0) + this.run * 0.5 + S[0] * 0.05 * free, S[0] * 0.06 * free);
    this.gun.position.set(0, 0, 0); this.gun.rotation.set(0, 0, 0);

    if (G) {
      this.curl(R, 0.85); this.curl(L, this.kind === 'pistol' ? 0.8 : 0.62); R.position.set(G.R[0] + 0.021, G.R[1] - 0.004, G.R[2] + 0.088); orient(R, 1, [0.22, -0.42, 0.88], [-1, 0.05, 0.05]); L.visible = R.visible = true;
      const grip = this.att.under?.item === 'grip', pistol = this.kind === 'pistol'; let l = grip ? [-0.02, G.under[0] - 0.055, G.under[1] + 0.085] : pistol ? [-0.04, G.L[1] - 0.03, G.L[2] + 0.062] : [G.L[0] - 0.036, G.L[1] - 0.048, G.L[2] + 0.072], arm = grip ? [-0.35, -0.5, 0.8] : pistol ? [-0.3, -0.5, 0.82] : [-0.42, -0.42, 0.8], palm = grip || pistol ? [1, 0.1, 0] : [0.55, 1, 0.15];
      if (me.action?.type === 'reload' || me.action?.type === 'unjam') { // магазин: вниз, пауза, назад
        const f = clamp(me.action.t / me.action.dur, 0, 1), up = Math.min(1, Math.sin(f * Math.PI) * 3), d = Math.sin(clamp((f - 0.12) / 0.62, 0, 1) * Math.PI), m = [-0.02, -0.12, -0.06];
        P0.rotation.x += up * 0.22; P0.rotation.z += up * 0.42; P0.position.y -= up * 0.03; P0.position.x -= up * 0.04; l = l.map((v, i) => lerp(v, m[i], up)); l[1] -= d * 0.24; l[2] += d * 0.12; arm = [-0.5, -0.75, 0.45]; if (f > 0.84) R.position.x += Math.sin((f - 0.84) / 0.16 * Math.PI) * 0.01;
      }
      L.position.set(...l); orient(L, -1, arm, palm);
    } else if (this.kind === 'fists') {
      this.curl(R, 1); this.curl(L, 1); L.visible = R.visible = true; const f = this.swing < 1 ? Math.sin(Math.min(1, this.swing * 1.7) * Math.PI) : 0, r = this.side > 0 ? f : 0, l = this.side > 0 ? 0 : f;
      R.position.set(0.2 - r * 0.16, -0.01 + r * 0.1, -r * 0.3 + 0.06); L.position.set(-0.2 + l * 0.16, -0.01 + l * 0.1, -l * 0.3 + 0.06); orient(R, 1, [0.35, -0.55, 0.75], [-0.8, 0.0, 0.3]); orient(L, -1, [-0.35, -0.55, 0.75], [0.8, 0.0, 0.3]);
    } else if (this.hold) { // річ і кисті вже зведено в grab(): рухаються разом
      const h = this.hold; for (const [o, k] of [[this.gun, h.gun], [R, h.R], [L, h.L]]) if (k) { o.position.copy(k.p); o.quaternion.copy(k.q); } this.curl(R, h.curl); if (h.L) this.curl(L, h.curl); R.visible = true; L.visible = !!h.L;
      if (use) { const f = me.action.t / me.action.dur, up = Math.min(1, Math.sin(f * Math.PI) * 2.6), eat = ['food', 'drink'].includes(this.def.kind); if (!h.L) P0.position.x -= up * 0.1; P0.position.y += up * (eat ? 0.1 : 0.03) + Math.sin(me.action.t * 9) * 0.006 * up; P0.position.z += up * (eat ? 0.1 : 0.02); P0.rotation.x += eat ? up * (this.def.kind === 'drink' ? 0.75 : 0.22) : Math.sin(me.action.t * 6) * 0.12 * up; }
    } else { // ніж, бита, сокира
      this.curl(R, 0.95); const two = this.kind !== 'knife'; L.visible = two && this.swing >= 1; R.visible = true; this.gun.position.set(0, 0, two ? 0 : -0.07); R.position.set(0.024, two ? 0.0 : 0.0, 0.085 - (two ? 0 : 0.0)); orient(R, 1, [0.25, -0.5, 0.82], [-1, 0, 0]);
      if (!two) { orient(R, 1, [0.35, -0.16, 0.92], [-1, 0, 0]); this.gun.rotation.set(0.95, 0.12, 0); this.gun.position.set(-PALM - 0.012, -0.082, 0).applyQuaternion(R.quaternion).add(R.position).sub(X.set(0, 0, 0.062).applyQuaternion(this.gun.quaternion)); } // руків'я лежить упоперек долоні
      if (two) { this.curl(L, 0.95); L.position.set(-0.024, -0.09, 0.085); orient(L, -1, [-0.55, -0.5, 0.75], [1, 0, 0]); P0.rotation.x += 0.15; P0.rotation.z += 0.22; }
      const s = this.swing; if (s < 1) { const wind = Math.min(1, s / 0.14), hit = clamp((s - 0.1) / 0.22, 0, 1), back = clamp((s - 0.4) / 0.6, 0, 1), f = hit * (1 - back) * (1 - back); if (two) { P0.rotation.x += wind * 0.45 * (1 - hit) - f * 1.55; P0.rotation.y += f * 0.75 - wind * (1 - hit) * 0.25; P0.rotation.z += f * 0.75; P0.position.x -= f * 0.24; P0.position.z -= f * 0.16; P0.position.y += wind * (1 - hit) * 0.1; } else { P0.position.z -= f * 0.26; P0.position.x -= f * 0.15; P0.position.y += f * 0.07; P0.rotation.y += f * 0.35; P0.rotation.z += f * 0.7; } }
    }
    this.muzzle.visible = this.fl > 0; this.flash.intensity = this.fl > 0 ? 3 : 0; this.flash.position.set(0.1, 0, -0.9); this.scene.environmentIntensity = light.env; this.pivot.visible = !(this.scope && a > 0.82);
    this.hemi.color.copy(light.hemi.color); this.hemi.intensity = light.hemi.intensity * 0.85 + (me.flashlight ? 0.35 : 0); this.sun.color.copy(light.sun.color); this.sun.intensity = light.sun.intensity * 0.7; this.sun.position.set(0.6, 1, 0.5);
    this.cam.fov = 58; if (me.climb && look.cam && this.kind === 'fists') this.rungs(me.climb, look.cam);
    this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
  }
}
