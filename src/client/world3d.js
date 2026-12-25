import * as THREE from 'three';
import { P, ball, merge, MATS } from './parts.js';
import { CampView } from './campfire3d.js';
import { flameMat } from './flame.js';

/* Дощ, вогнища й кинуте каміння. */
const DROPS = 2600, BOX = 26;

export class World3D {
  constructor(scene, map) {
    this.scene = scene; this.map = map; this.fires = new Map(); this.stones = new Map(); this.stoneGeo = merge([P('matte', ball(0.045, 1), '#8a877f', [0, 0, 0], [0, 0, 0], [1.2, 0.8, 1])]);
    const n = DROPS, pos = new Float32Array(n * 6), g = new THREE.BufferGeometry(); this.seed = Array.from({ length: n }, () => [Math.random() * BOX, Math.random() * 14, Math.random() * BOX, 0.8 + Math.random() * 0.4]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b9c7d0', transparent: true, opacity: 0.32, depthWrite: false })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    this.light = new THREE.PointLight('#ff9340', 0, 17, 1.3); scene.add(this.light); // одне світло на найближче вогнище, щоб не перезбирати матеріали
  }
  update(world, cam, dt, t, fx) {
    flameMat.uniforms.t.value = t;
    // Дощ навколо камери; під дахом краплі не падають
    const k = world.weather.rain; this.rain.visible = k > 0.03;
    if (this.rain.visible) {
      const a = this.rain.geometry.attributes.position.array, n = Math.floor(DROPS * Math.min(1, k * 1.1)), roofs = this.map.buildings.filter((b) => b.inside && Math.hypot(b.x - cam.x, b.z - cam.z) < 32).map((b) => b.inside), wrap = (v, m) => ((v % m) + m) % m;
      for (let i = 0; i < n; i++) {
        const s = this.seed[i], x = cam.x - BOX / 2 + wrap(s[0] - cam.x, BOX), z = cam.z - BOX / 2 + wrap(s[2] - cam.z, BOX), y = cam.y - 5 + wrap(s[1] - t * 13 * s[3] - cam.y, 14), hid = roofs.some((r) => x > r.minX - 0.4 && x < r.maxX + 0.4 && z > r.minZ - 0.4 && z < r.maxZ + 0.4), o = i * 6;
        a[o] = x; a[o + 1] = hid ? -99 : y; a[o + 2] = z; a[o + 3] = x + 0.03; a[o + 4] = hid ? -99 : y + 0.42; a[o + 5] = z + 0.02;
      }
      this.rain.geometry.setDrawRange(0, n * 2); this.rain.geometry.attributes.position.needsUpdate = true; this.rain.material.opacity = 0.16 + k * 0.2;
    }
    let best = 60, lit = null; const ids = new Set();
    for (const f of world.fires) {
      ids.add(f.id); let m = this.fires.get(f.id);
      if (!m) { m = new CampView(f); this.scene.add(m.root); this.fires.set(f.id, m); }
      const on = f.fuel > 0, d = Math.hypot(f.x - cam.x, f.z - cam.z), hot = m.update(f, t, d < 25); if (hot && Math.random() < dt * 7) fx.smoke(f.x, f.y + (f.up.stove ? 0.7 : 0.62), f.z, '#dfe3e2', 0.2, 1.4, 0.7, 0.22);
      if (on && d < best) { best = d; lit = f; } if (on && d < 60 && Math.random() < dt * 5) fx.smoke(f.x, f.y + 0.7, f.z, '#6d6a66', 0.35, 2.6, 1.1, 0.3);
    }
    for (const [id, m] of this.fires) if (!ids.has(id)) { this.scene.remove(m.root); this.fires.delete(id); }
    this.near = lit ? Math.max(0, 1 - best / 16) : 0; this.light.intensity = lit ? 13.5 * (0.85 + Math.sin(t * 13) * 0.07 + Math.sin(t * 31) * 0.08) : 0; if (lit) this.light.position.set(lit.x, lit.y + 1.15, lit.z);
    const torch = [...world.players.values()].find((p) => p.alive && p.gear.carry?.lit); if (torch && best > 7) { this.light.intensity = 13 * (0.88 + Math.sin(t * 17) * 0.06 + Math.sin(t * 29) * 0.06); this.light.position.set(torch.x - Math.sin(torch.yaw) * 0.5, torch.y + 1.75, torch.z - Math.cos(torch.yaw) * 0.5); }
    const seen = new Set(); for (const s of world.stones) { seen.add(s.id); let m = this.stones.get(s.id); if (!m) { m = new THREE.Mesh(this.stoneGeo, MATS); m.castShadow = true; this.scene.add(m); this.stones.set(s.id, m); } m.position.set(s.x, s.y + 0.03, s.z); if (!s.grounded) m.rotation.x += dt * 12; }
    for (const [id, m] of this.stones) if (!seen.has(id)) { this.scene.remove(m); this.stones.delete(id); }
  }
}
