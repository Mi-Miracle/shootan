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
    if (it) { const m = (this.models[key] ??= itemModel(it)); m.removeFromParent(); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); if (this.kind === 'bat' || this.kind === 'axe') m.position.y = 0.2; if (this.kind === 'item' || this.kind === 'carry') { const big = this.kind === 'carry'; if (it.item === 'door') m.rotation.set(0, H, 0); const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3()), k = Math.min(1, (big ? 0.46 : 0.26) / Math.max(s.x, s.y, s.z)); m.scale.setScalar(k); m.position.copy(c).multiplyScalar(-k); if (!big) m.position.x -= Math.min(0.05, s.x * k / 2) - 0.01; else this.wide = s.x * k / 2; } this.gun.add(m); }
    const G = GUN[this.kind]; this.tip = G ? G.muzzle[1] - (this.att.muzzle?.item === 'silencer' ? 0.17 : 0.07) : 0; if (G) this.muzzle.position.set(0, G.muzzle[0], this.tip);
    this.sight = G ? (this.att.optic ? G.optic[0] + OPTIC_LINE[this.att.optic.item] : G.sight) : 0; this.scope = this.att.optic?.item === 'scope'; this.dot.visible = this.att.optic?.item === 'reddot'; if (this.dot.visible) this.dot.position.set(0, this.sight, G.optic[1] - 0.05);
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
    const hip = G?.hip ?? { knife: [0.17, -0.17, -0.36], bat: [0.2, -0.24, -0.42], axe: [0.2, -0.24, -0.42], item: this.loot ? [0.17, -0.2, -0.56] : [0.13, -0.17, -0.38], carry: [0, -0.4, -0.74] }[this.kind] ?? [0, -0.2, -0.36];
    this.run = lerp(this.run, pace > 5 && !a && !me.action ? 1 : 0, Math.min(1, dt * 7)); const S = this.sway, dr = (1 - this.draw) ** 2;
    P0.position.set(lerp(hip[0], 0, a) + bx - S[0] * 0.025 * free, lerp(hip[1], G ? -this.sight : hip[1], a) + by + S[1] * 0.02 * free - dr * 0.35, lerp(hip[2], G?.ads ?? hip[2], a) + this.kick * 0.045);
    P0.rotation.set(this.kick * 0.06 * (1 - a * 0.75) - dr * 0.8 - this.run * 0.22, (G ? 0.035 * (1 - a) : 0) + this.run * 0.5 + S[0] * 0.05 * free, S[0] * 0.06 * free);
    this.gun.position.set(0, 0, 0); this.gun.rotation.set(0, 0, 0);

    if (G) {
      this.curl(R, 0.85); this.curl(L, 0.62); R.position.set(G.R[0] + 0.021, G.R[1] - 0.004, G.R[2] + 0.088); orient(R, 1, [0.22, -0.42, 0.88], [-1, 0.05, 0.05]); L.visible = R.visible = true;
      const grip = this.att.under?.item === 'grip', pistol = this.kind === 'pistol'; let l = grip ? [-0.02, G.under[0] - 0.055, G.under[1] + 0.085] : pistol ? [-0.024, G.L[1] - 0.012, G.L[2] + 0.075] : [G.L[0] - 0.036, G.L[1] - 0.048, G.L[2] + 0.072], arm = grip ? [-0.35, -0.5, 0.8] : pistol ? [-0.5, -0.4, 0.78] : [-0.42, -0.42, 0.8], palm = grip || pistol ? [1, 0.1, 0] : [0.55, 1, 0.15];
      if (me.action?.type === 'reload' || me.action?.type === 'unjam') { // магазин: вниз, пауза, назад
        const f = clamp(me.action.t / me.action.dur, 0, 1), up = Math.min(1, Math.sin(f * Math.PI) * 3), d = Math.sin(clamp((f - 0.12) / 0.62, 0, 1) * Math.PI), m = [-0.02, -0.12, -0.06];
        P0.rotation.x += up * 0.22; P0.rotation.z += up * 0.42; P0.position.y -= up * 0.03; P0.position.x -= up * 0.04; l = l.map((v, i) => lerp(v, m[i], up)); l[1] -= d * 0.24; l[2] += d * 0.12; arm = [-0.5, -0.75, 0.45]; if (f > 0.84) R.position.x += Math.sin((f - 0.84) / 0.16 * Math.PI) * 0.01;
      }
      L.position.set(...l); orient(L, -1, arm, palm);
    } else if (this.kind === 'fists' && me.climb) { // руки по черзі перехоплюють щаблі: рука стоїть на місці, поки тіло йде вгору
      this.curl(R, 0.9); this.curl(L, 0.9); L.visible = R.visible = true; for (const [h, s] of [[L, -1], [R, 1]]) { const c = me.y / 0.62 + (s > 0 ? 0.5 : 0), f = c - Math.floor(c), k = f < 0.72 ? 1 - f / 0.72 : (f - 0.72) / 0.28; h.position.set(s * 0.15, -0.08 + k * 0.3, f < 0.72 ? -0.1 : -0.1 + Math.sin((f - 0.72) / 0.28 * Math.PI) * 0.06); orient(h, s, [s * 0.18, -0.85, 0.45], [0, -0.15, -1]); }
    } else if (this.kind === 'fists') {
      this.curl(R, 1); this.curl(L, 1); L.visible = R.visible = true; const f = this.swing < 1 ? Math.sin(Math.min(1, this.swing * 1.7) * Math.PI) : 0, r = this.side > 0 ? f : 0, l = this.side > 0 ? 0 : f;
      R.position.set(0.2 - r * 0.16, -0.01 + r * 0.1, -r * 0.3 + 0.06); L.position.set(-0.2 + l * 0.16, -0.01 + l * 0.1, -l * 0.3 + 0.06); orient(R, 1, [0.35, -0.55, 0.75], [-0.8, 0.0, 0.3]); orient(L, -1, [-0.35, -0.55, 0.75], [0.8, 0.0, 0.3]);
    } else if (this.kind === 'carry') { // велика деталь в обох руках
      this.curl(R, 0.5); this.curl(L, 0.5); L.visible = R.visible = true; this.gun.rotation.x = 0.25; for (const [h, s] of [[L, -1], [R, 1]]) { h.position.set(s * (this.wide + 0.015), -0.05, 0.14); orient(h, s, [s * 0.35, -0.35, 0.85], [-s, 0.35, 0]); }
    } else if (this.kind === 'item') {
      this.curl(R, 0.55); L.visible = false; R.visible = true; R.position.set(0.035, -0.01, 0.085); orient(R, 1, [0.35, -0.5, 0.8], [-1, 0.1, 0]); if (this.loot && !use) { this.gun.rotation.set(0.12, 0.35, 0); }
      if (use) { const f = me.action.t / me.action.dur, up = Math.min(1, Math.sin(f * Math.PI) * 2.6), eat = ['food', 'drink'].includes(this.def.kind); P0.position.x -= up * 0.1; P0.position.y += up * (eat ? 0.1 : 0.03) + Math.sin(me.action.t * 9) * 0.006 * up; P0.position.z += up * (eat ? 0.13 : 0.02); this.gun.rotation.x = eat ? up * (this.def.kind === 'drink' ? 1.25 : 0.3) : Math.sin(me.action.t * 6) * 0.25 * up; }
    } else { // ніж, бита, сокира
      this.curl(R, 0.95); const two = this.kind !== 'knife'; L.visible = two && this.swing >= 1; R.visible = true; this.gun.position.set(0, 0, two ? 0 : -0.07); R.position.set(0.024, two ? 0.0 : 0.0, 0.085 - (two ? 0 : 0.0)); orient(R, 1, [0.25, -0.5, 0.82], [-1, 0, 0]);
      if (two) { this.curl(L, 0.95); L.position.set(-0.024, -0.09, 0.085); orient(L, -1, [-0.55, -0.5, 0.75], [1, 0, 0]); P0.rotation.x += 0.15; P0.rotation.z += 0.22; }
      const s = this.swing; if (s < 1) { const wind = Math.min(1, s / 0.14), hit = clamp((s - 0.1) / 0.22, 0, 1), back = clamp((s - 0.4) / 0.6, 0, 1), f = hit * (1 - back) * (1 - back); if (two) { P0.rotation.x += wind * 0.45 * (1 - hit) - f * 1.55; P0.rotation.y += f * 0.75 - wind * (1 - hit) * 0.25; P0.rotation.z += f * 0.75; P0.position.x -= f * 0.24; P0.position.z -= f * 0.16; P0.position.y += wind * (1 - hit) * 0.1; } else { P0.position.z -= f * 0.26; P0.position.x -= f * 0.15; P0.position.y += f * 0.07; P0.rotation.y += f * 0.35; P0.rotation.z += f * 0.7; } }
    }
    this.muzzle.visible = this.fl > 0; this.flash.intensity = this.fl > 0 ? 3 : 0; this.flash.position.set(0.1, 0, -0.9); this.scene.environmentIntensity = light.env; this.pivot.visible = !(this.scope && a > 0.82);
    this.hemi.color.copy(light.hemi.color); this.hemi.intensity = light.hemi.intensity * 0.85 + (me.flashlight ? 0.35 : 0); this.sun.color.copy(light.sun.color); this.sun.intensity = light.sun.intensity * 0.7; this.sun.position.set(0.6, 1, 0.5);
    this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
  }
}
