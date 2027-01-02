import * as THREE from 'three';
import { FACTIONS } from '../sim/factions.js';
import { POINTS } from '../sim/config.js';
import { MARK } from './faction3d.js';
import { HAPPEN_PROPS } from './happen3d.js';
import { P, box, cyl, merge } from './parts.js';
import { propMats } from './props3d.js';

/* Спірна точка: щогла з прапором хазяїна (поки беруть, прапор іде вгору й униз), ящик, розламана земля довкола й коло кілочків. Правила в sim/points.js. */
const R = (i) => { const v = Math.sin(i * 91.7) * 43758.5453; return v - Math.floor(v); }, b = (m, w, h, d, c, p, r, bev = 0.006) => P(m, box(w, h, d, bev), c, p, r), SOIL = { seam: ['#4b5a5c', '#5f7a80', '#39464a'], drop: ['#54483a', '#473d32', '#63584a'], cache: ['#6b675e', '#5a564e', '#7a766c'] };
const ground = (kind) => { const C = SOIL[kind], out = []; for (let i = 0; i < 26; i++) { const a = R(i) * 6.283, d = 1.1 + R(i + 40) * 2.3, s = 0.16 + R(i + 80) * 0.3 * (1.5 - d / 4); out.push(b(kind === 'cache' ? 'matte' : 'matte', s * 1.7, s * 0.9, s * 1.3, C[i % 3], [Math.cos(a) * d, s * 0.22, Math.sin(a) * d], [R(i + 7) - 0.5, a, R(i + 9) - 0.5], s * 0.2)); } return out; };
const pole = () => [P('metal', cyl(0.04, 0.06, 6, 12), '#7d8080', [1.6, 3, 0]), P('metal', cyl(0.07, 0.07, 0.06, 12), '#33312c', [1.6, 6.02, 0]), b('matte', 0.5, 0.2, 0.5, '#5a5041', [1.6, 0.06, 0])];
const stakes = () => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.283; return [P('wood', cyl(0.025, 0.03, 0.9, 6), '#7a6648', [Math.cos(a) * POINTS.ring, 0.3, Math.sin(a) * POINTS.ring]), b('matte', 0.02, 0.12, 0.2, '#b5462e', [Math.cos(a) * POINTS.ring, 0.68, Math.sin(a) * POINTS.ring + 0.1], undefined, 0)]; }).flat();
const GEO = {}, geo = (k, f) => (GEO[k] ??= f()), flag = (side) => geo(`f:${side}`, () => merge([b('matte', 1.5, 0.95, 0.014, FACTIONS[side].color, [0.78, 0, 0], undefined, 0), ...(MARK[side] ?? []).map(([x, y, w, h, t]) => b('matte', w * 1.2, h * 1.2, 0.022, '#e9e2cf', [0.78 + x * 1.2, y * 1.2, 0], [0, 0, t], 0))]));
const mesh = (g) => { const m = new THREE.Mesh(g, propMats); m.castShadow = m.receiveShadow = true; return m; };

export class PointView {
  constructor(scene, map) { this.scene = scene; this.map = map; this.live = new Map(); }
  build(q) {
    const root = new THREE.Group(), T = this.map.terrain; root.position.set(q.x, q.y, q.z); root.add(mesh(geo(`g:${q.kind}`, () => merge([...ground(q.kind), ...pole()]))), mesh(geo('crate', HAPPEN_PROPS.evcrate)));
    const ring = mesh(stakesOn(q, T)); ring.castShadow = false; root.add(ring); const v = { root, ring, flag: new THREE.Group(), side: undefined, y: 1.4 }; v.flag.position.set(1.64, 1.4, 0); root.add(v.flag); this.scene.add(root); this.live.set(q.id, v); return v;
  }
  update(world, cam, dt, t) {
    const ids = new Set(); for (const q of world.points ?? []) {
      if (Math.hypot(q.x - cam.x, q.z - cam.z) > 420) continue; ids.add(q.id); const v = this.live.get(q.id) ?? this.build(q);
      const show = q.side ?? (q.by && q.k > 0.05 ? q.by : null); if (v.side !== show) { v.side = show; v.flag.clear(); if (show) v.flag.add(mesh(flag(show))); }
      const want = q.side ? 5.4 - (q.by ? q.k : 0) * 4 : 1.4 + q.k * 4; v.y += (want - v.y) * Math.min(1, dt * 1.5); v.flag.position.y = v.y; v.flag.rotation.y = 0.5 + Math.sin(t * 0.7 + q.x) * 0.25 + Math.sin(t * 2.3) * 0.06;
    }
    for (const [id, v] of this.live) if (!ids.has(id)) { this.scene.remove(v.root); v.ring.geometry.dispose(); this.live.delete(id); }
  }
}
/** Кілочки стоять на землі кожен на своїй висоті. */
function stakesOn(q, T) { return merge(stakes().map((p, i) => { const a = Math.floor(i / 2) / 12 * 6.283, y = T.height(q.x + Math.cos(a) * POINTS.ring, q.z + Math.sin(a) * POINTS.ring) - q.y; p.translate(0, y, 0); return p; })); }
