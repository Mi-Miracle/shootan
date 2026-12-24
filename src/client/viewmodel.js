import * as THREE from 'three';
import { box, cap, merge, part, vertexMat } from './parts.js';
import { GUN, itemGeo, itemMat } from './items3d.js';
import { ITEMS } from '../sim/items.js';
import { lerp } from '../sim/rng.js';

const HIP = { pistol: [0.17, -0.17, -0.42], shotgun: [0.18, -0.19, -0.3], rifle: [0.18, -0.19, -0.28], ak: [0.18, -0.2, -0.33], axe: [0.3, -0.25, -0.5] };
const ADS_Z = { pistol: -0.42, shotgun: -0.2, rifle: -0.17, ak: -0.2 };
// Ліва рука тримає цівку: [x, y, z] відносно зброї
const LEFT = { pistol: [-0.02, -0.07, 0.02], shotgun: [0, -0.045, -0.26], rifle: [0, -0.055, -0.34], ak: [0, -0.035, -0.28], axe: null };

const SLEEVE = '#4b5240', SKIN = '#b98d6c';
const arm = () => merge([part(cap(0.048, 0.36), SLEEVE, 0, -0.03, 0.3, Math.PI / 2), part(box(0.075, 0.05, 0.1), SKIN, 0, 0, 0.02), part(box(0.078, 0.035, 0.045), SKIN, 0, 0.022, -0.03, 0.5)]);

/** Руки й зброя в окремій сцені, щоб не застрягали у стінах. */
export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
    this.hemi = new THREE.HemisphereLight('#fff', '#665', 1); this.sun = new THREE.DirectionalLight('#fff', 1); this.scene.add(this.hemi, this.sun);
    this.flash = new THREE.PointLight('#ffb765', 0, 3); this.scene.add(this.flash);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.gun = new THREE.Mesh(new THREE.BufferGeometry(), itemMat); this.pivot.add(this.gun);
    const m = vertexMat(), g = arm(); this.R = new THREE.Mesh(g, m); this.L = new THREE.Mesh(g, m); this.pivot.add(this.R, this.L);
    this.muzzle = new THREE.Group(); const fm = new THREE.MeshBasicMaterial({ color: '#ffd890', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 5, 1, true), fm); c.rotation.set(-Math.PI / 2, i * 1.05, 0); c.position.z = -0.09; this.muzzle.add(c); }
    this.gun.add(this.muzzle);
    this.id = undefined; this.kick = 0; this.swing = 1; this.ads = 0; this.sway = [0, 0]; this.draw = 0; this.fl = 0; this.bob = 0;
  }
  set(id) {
    if (this.id === id) return;
    this.id = id; this.draw = 0; this.swing = 1;
    const gun = id && ITEMS[id].kind === 'weapon' ? id : null; this.kind = gun ?? (id ? 'item' : 'fists');
    this.gun.visible = !!id; if (id) this.gun.geometry = itemGeo(id);
    if (GUN[gun]) this.muzzle.position.set(0, 0.03, GUN[gun].muzzle);
  }
  shot(kick) { this.kick = Math.min(1.5, this.kick + 0.45 + kick * 0.13); this.fl = 0.05; this.muzzle.rotation.z = Math.random() * 6; }
  melee() { this.swing = 0; this.side = -(this.side ?? 1); }

  update(dt, me, look, light, aspect) {
    const gun = GUN[this.kind], wantAds = gun && look.ads && !me.action ? 1 : 0;
    this.ads += (wantAds - this.ads) * Math.min(1, dt * 13); this.kick = lerp(this.kick, 0, Math.min(1, dt * 10)); this.swing = Math.min(1, this.swing + dt * 2.6); this.draw = Math.min(1, this.draw + dt * 3.6); this.fl -= dt;
    this.sway[0] = lerp(this.sway[0], Math.max(-1, Math.min(1, look.dx * 0.02)), Math.min(1, dt * 9)); this.sway[1] = lerp(this.sway[1], Math.max(-1, Math.min(1, look.dy * 0.02)), Math.min(1, dt * 9));
    const pace = me.grounded ? me.pace : 0; this.bob += dt * (pace > 5 ? 11.5 : pace > 0.3 ? 8 : 1.4);
    const free = 1 - this.ads * 0.88, amp = (pace > 5 ? 0.028 : pace > 0.3 ? 0.011 : 0.0025) * free, bx = Math.cos(this.bob) * amp, by = -Math.abs(Math.sin(this.bob)) * amp;
    const hip = HIP[this.kind] ?? [0.2, -0.2, -0.42], a = this.ads, P = this.pivot;
    const run = pace > 5 && !a ? 1 : 0; this.run = lerp(this.run ?? 0, run, Math.min(1, dt * 7));
    P.position.set(lerp(hip[0], 0, a) + bx - this.sway[0] * 0.03 * free, lerp(hip[1], gun ? -gun.sight : hip[1], a) + by + this.sway[1] * 0.025 * free - (1 - this.draw) ** 2 * 0.35, lerp(hip[2], ADS_Z[this.kind] ?? hip[2], a) + this.kick * 0.055);
    P.rotation.set(this.kick * 0.07 * (1 - a * 0.7) - (1 - this.draw) * 0.7 - this.run * 0.25, this.run * 0.5 + this.sway[0] * 0.05 * free, this.sway[0] * 0.06 * free);

    let left = LEFT[this.kind];
    this.gun.rotation.set(0, 0, 0); this.gun.position.set(0, 0, 0);
    this.R.position.set(0, -0.075, 0.07); this.R.rotation.set(0.35, -0.12, 0);
    if (this.kind === 'axe') {
      this.gun.rotation.set(-0.35, 0, 0.1); this.gun.position.y = 0.16; this.R.position.set(0, -0.02, 0.04);
      const s = this.swing; if (s < 1) { const f = s < 0.22 ? s / 0.22 : 1 - (s - 0.22) / 0.78; P.rotation.x += s < 0.1 ? 0.3 : -1.25 * f; P.rotation.y += 0.55 * f; P.position.z -= 0.18 * f; P.position.x -= 0.14 * f; }
    } else if (this.kind === 'item') {
      this.gun.position.set(0, -0.03, -0.03); this.gun.rotation.y = 0.5; this.R.position.set(0, -0.045, 0.05);
    } else if (this.kind === 'fists') {
      left = [-0.4, 0, 0]; this.R.position.set(0, 0, 0);
      const s = this.swing; if (s < 1) { const f = Math.sin(Math.min(1, s * 1.9) * Math.PI) * 0.3, h = this.side > 0 ? this.R : this.L; if (h === this.L) left = [-0.3, 0.06, -f]; else h.position.set(-0.1 * f * 3, 0.06, -f); }
    }
    this.L.visible = !!left;
    if (left) { this.L.position.set(left[0], left[1], left[2]); this.L.rotation.set(0.3, this.kind === 'fists' ? 0.12 : 0.55, 0); }
    if (me.action) {
      const f = me.action.t / me.action.dur, up = Math.sin(Math.min(1, f) * Math.PI);
      if (me.action.type === 'reload') { P.rotation.x += Math.min(1, up * 3) * 0.32; P.rotation.z += Math.min(1, up * 3) * 0.35; P.position.y -= Math.min(1, up * 3) * 0.05; const m = Math.sin(f * Math.PI * 3); this.L.position.y -= Math.abs(m) * 0.16; this.L.position.z += Math.abs(m) * 0.1; }
      else { P.position.y -= Math.min(1, up * 4) * 0.4; }
    }
    this.muzzle.visible = this.fl > 0; this.flash.intensity = this.fl > 0 ? 3 : 0; this.flash.position.set(0.1, 0, -0.9);
    this.hemi.color.copy(light.hemi.color); this.hemi.intensity = light.hemi.intensity * 1.05 + (me.flashlight ? 0.35 : 0); this.sun.color.copy(light.sun.color); this.sun.intensity = light.sun.intensity * 0.6; this.sun.position.set(0.6, 1, 0.5);
    this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
  }
}
