import * as THREE from 'three';
import { MATS, P, ball, box, cyl, merge, torus } from './parts.js';
import { spotsNear } from '../sim/radiation.js';
import { buildingAt } from '../sim/senses.js';
import { hash2 } from '../sim/rng.js';

/*
 * Гарячі плями на землі: посередині те, що фонить (іржава бочка або купа брухту), по краю знаки, які хтось колись поставив.
 * Знаки є не біля кожної плями й не з усіх боків, тож дозиметр усе одно потрібен. Без колізій. Плями рахує spotsNear у sim/radiation.js.
 */
const FAR = 130, H = Math.PI / 2, RUST = ['#6b3f26', '#7d5233', '#4e3222'];
const trefoil = (y, z) => [P('matte', cyl(0.02, 0.02, 0.004, 14), '#1b1b18', [0, y, z], [H, 0, 0]), ...[0, 1, 2].map((i) => P('matte', new THREE.CylinderGeometry(0.085, 0.085, 0.003, 10, 1, false, i * 2.094 - 0.52 + Math.PI, 1.047), '#1b1b18', [0, y, z], [H, 0, 0]))];
const MODELS = {
  sign: () => [P('metal', cyl(0.018, 0.02, 1.35, 8), '#5d5a50', [0, 0.6, 0]), P('matte', new THREE.CylinderGeometry(0.25, 0.25, 0.008, 3), '#d6ad1e', [0, 1.18, -0.022], [H, Math.PI, 0]), P('matte', new THREE.CylinderGeometry(0.265, 0.265, 0.006, 3), '#26231c', [0, 1.18, -0.02], [H, Math.PI, 0]), ...trefoil(1.165, -0.028), P('metal', ball(0.008, 1), '#8a4a2a', [0, 1.33, -0.028])],
  barrel: () => [P('metal', cyl(0.29, 0.29, 0.86, 26), RUST[0], [0, 0.24, 0], [1.2, 0, 0.12]), ...[-0.28, 0, 0.28].map((k) => P('metal', torus(0.293, 0.012, 26), RUST[1], [0, 0.24 + k * 0.36, k * 0.93], [1.2 - H, 0, 0.12])), P('matte', box(0.2, 0.02, 0.2, 0.002), '#c79a1e', [0.02, 0.5, -0.1], [0.35, 0, 0.12]), P('matte', ball(0.5, 2), '#3a3323', [0.1, -0.03, -0.55], [0, 0.4, 0], [1.3, 0.09, 1]), P('glow', ball(0.07, 2), '#8aa24a', [0.05, 0.03, -0.62], [0, 0, 0], [2.4, 0.22, 1.5])],
  scrap: () => [...Array.from({ length: 9 }, (_, i) => P('metal', box(0.25 + (i % 3) * 0.2, 0.03, 0.18 + (i % 4) * 0.11, 0.004), RUST[i % 3], [Math.cos(i * 2.4) * 0.12 * Math.sqrt(i), 0.05 + (8 - i) * 0.018, Math.sin(i * 2.4) * 0.14 * Math.sqrt(i)], [Math.sin(i) * 0.5, i * 1.3, Math.cos(i * 2) * 0.45])), P('metal', cyl(0.05, 0.05, 1.1, 14), RUST[1], [0.15, 0.2, 0.05], [1.3, 0.7, 0]), P('metal', torus(0.2, 0.03, 20), RUST[2], [-0.28, 0.2, -0.12], [0.6, 0.3, 0]), P('glow', ball(0.04, 1), '#8aa24a', [-0.05, 0.14, 0.1], [0, 0, 0], [1.6, 0.6, 1])],
};
const memo = {}, geo = (k) => (memo[k] ??= merge(MODELS[k]()));

export class HotSigns {
  constructor(scene, map) { this.scene = scene; this.map = map; this.live = new Map(); this.next = 0; }
  update(world, cam, dt) {
    if ((this.next -= dt) > 0) return; this.next = 0.6; const seen = new Set();
    for (const s of spotsNear(this.map, cam.x, cam.z, FAR)) {
      seen.add(s.id); if (this.live.has(s.id)) continue;
      const g = new THREE.Group(), h = (k) => hash2(Math.round(s.x * 3) + k, Math.round(s.z * 3) - k * 7, 31), put = (k, x, z, yaw, lean = 0) => { if (buildingAt(world, x, z) || this.map.isRoad?.(x, z)) return; const q = new THREE.Mesh(geo(k), MATS), y = this.map.terrain.height(x, z); if (y < 0.2) return; q.position.set(x, y, z); q.rotation.set(lean, yaw, lean * 0.7, 'YXZ'); q.castShadow = q.receiveShadow = true; g.add(q); };
      put(h(1) > 0.5 ? 'barrel' : 'scrap', s.x, s.z, h(2) * 6.28); if (h(3) < 0.72) for (let i = 0; i < 4; i++) if (h(10 + i) < 0.72) { const a = i * 1.571 + h(20 + i) * 0.9, R = s.r * 1.18; put('sign', s.x + Math.sin(a) * R, s.z + Math.cos(a) * R, a + Math.PI, (h(30 + i) - 0.5) * 0.4); } // знак дивиться назовні
      this.live.set(s.id, g); this.scene.add(g);
    }
    for (const [id, g] of this.live) if (!seen.has(id)) { this.scene.remove(g); this.live.delete(id); }
  }
}
