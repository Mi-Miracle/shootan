import * as THREE from 'three';
import { MATS, P, box, cyl, merge, profile, torus } from './parts.js';
import { PROPS } from './props3d.js';
import { LAYOUT, SPOTS, WAGONS, trackOf } from '../sim/railline.js';

/*
 * Залізниця: мотодрезина, мотовоз, платформа й критий вагон, полустанки (габарити з WAGONS у src/sim/railline.js). Ніс моделі дивиться в -z, нуль на головці рейки.
 * TrainView веде їх по колії: між знімками сервера рухає сам, тому вагони йдуть рівно.
 */
const H = Math.PI / 2, S2 = [-1, 1], DK = '#23262a', ST = '#6f7479', RUST = '#6a4028', b = (m, w, h, d, c, p, r, bev = 0.012) => P(m, box(w, h, d, bev), c, p, r), n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).flat();
const PAINT = { free: ['#46603a', '#c9b36a'], order: ['#3d4a55', '#b9bfc2'], bandit: ['#5c3a2c', '#1f1f1f'], loner: ['#7a5a26', '#d8cfae'] };
/** Візок рами: осі, букси, ресори, буфери й зчеп. Колеса окремо, бо крутяться. */
const frame = (l, w, c, deck) => [b('metal', w - 0.35, 0.22, l - 0.3, c, [0, deck - 0.24, 0]), ...S2.flatMap((s) => [b('metal', 0.1, 0.26, l - 0.2, DK, [s * (w / 2 - 0.12), deck - 0.24, 0]), b('metal', w - 0.1, 0.3, 0.12, DK, [0, deck - 0.26, s * (l / 2 - 0.06)]), ...S2.flatMap((q) => [P('metal', cyl(0.07, 0.07, 0.26, 14), ST, [q * 0.8, deck - 0.24, s * (l / 2 + 0.12)], [H, 0, 0]), P('metal', cyl(0.17, 0.17, 0.05, 22), ST, [q * 0.8, deck - 0.24, s * (l / 2 + 0.26)], [H, 0, 0])]), b('metal', 0.1, 0.1, 0.4, RUST, [0, deck - 0.3, s * (l / 2 + 0.16)])]), ];
const axles = (l) => (l > 6 ? [-l * 0.36, -l * 0.36 + 1.5, l * 0.36 - 1.5, l * 0.36] : [-l * 0.3, l * 0.3]);
const boxes = (l, w) => axles(l).flatMap((z) => S2.flatMap((s) => [b('metal', 0.16, 0.24, 0.26, DK, [s * (w / 2 - 0.28), 0.42, z]), ...n(3, (i) => b('metal', 0.07, 0.025, 0.72 - i * 0.16, RUST, [s * (w / 2 - 0.28), 0.6 + i * 0.03, z], undefined, 0.004))]));
const wheel = () => [...S2.flatMap((s) => [P('metal', cyl(0.42, 0.42, 0.12, 30), '#4a3c33', [s * 0.76, 0, 0], [0, 0, H]), P('metal', cyl(0.46, 0.46, 0.03, 30), ST, [s * 0.69, 0, 0], [0, 0, H]), ...n(6, (i) => b('metal', 0.13, 0.09, 0.26, '#33302c', [s * 0.77, Math.sin(i * 1.047) * 0.2, Math.cos(i * 1.047) * 0.2], [-i * 1.047, 0, 0], 0.004))]), P('metal', cyl(0.07, 0.07, 1.5, 12), DK, [0, 0, 0], [0, 0, H])];
const planks = (l, w, y, c = '#5f5140') => n(Math.round(l / 0.24), (i) => b('wood', w, 0.05, 0.225, i % 3 ? c : '#54483a', [0, y - 0.025, -l / 2 + 0.12 + i * 0.24], undefined, 0.004));
const lampOn = (x, y, z) => [P('metal', cyl(0.15, 0.12, 0.16, 20), DK, [x, y, z + 0.08], [H, 0, 0]), P('metal', torus(0.15, 0.014, 22), ST, [x, y, z], [0, 0, 0])];
const rail = (x0, z0, x1, z1, y, h = 0.9, c = ST) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), k = Math.max(1, Math.round(L / 1.1)); return [...[h, h * 0.52].map((q) => P('metal', cyl(0.02, 0.02, L, 8), c, [(x0 + x1) / 2, y + q, (z0 + z1) / 2], [H, 0, -a])), ...n(k + 1, (i) => P('metal', cyl(0.018, 0.018, h, 8), c, [x0 + (x1 - x0) * i / k, y + h / 2, z0 + (z1 - z0) * i / k]))]; };
const bags = (x, z, k, y, turn = 0) => n(3, (r) => n(k - (r > 1 ? 1 : 0), (i) => { const u = (i - (k - 1) / 2 + (r % 2) * 0.4 - (r > 1 ? 0 : 0.2)) * 0.52; return P('matte', box(0.5, 0.17, 0.27, 0.07), ['#8a7d58', '#7d724f', '#938664'][(i + r) % 3], [x + (turn ? 0 : u), y + 0.09 + r * 0.155, z + (turn ? u : 0)], [0.03 * (i % 2), turn ? H : 0, 0]); }));
const MAKE = {
  drez([c, c2]) {
    const y = WAGONS.drez.deck; return [...frame(5.4, 2.5, c, y), ...boxes(5.4, 2.5), ...planks(5.3, 2.35, y),
      b('paint', 2.3, 0.75, 0.1, c, [0, y + 0.38, -2.5]), b('paint', 2.3, 0.09, 0.12, c2, [0, y + 0.62, -2.52]), ...S2.flatMap((s) => [b('paint', 0.07, 0.75, 1.9, c, [s * 1.13, y + 0.38, -1.6]), b('metal', 0.06, 1.25, 0.06, c, [s * 1.12, y + 1.37, -2.48]), b('metal', 0.06, 1.25, 0.06, c, [s * 1.12, y + 1.37, -0.7]), ...lampOn(s * 0.75, y + 0.42, -2.62)]), b('glass', 2.16, 0.8, 0.02, '#7e938f', [0, y + 1.3, -2.48], undefined, 0), b('metal', 0.05, 0.82, 0.05, DK, [0, y + 1.3, -2.48]), b('paint', 2.55, 0.07, 2.2, c, [0, y + 2.02, -1.6], [0.02, 0, 0], 0.03), b('paint', 0.9, 0.62, 0.8, c, [-0.45, y + 0.31, -1.95], undefined, 0.05), ...n(5, (i) => b('metal', 0.012, 0.36, 0.05, DK, [0.01, y + 0.33, -2.24 + i * 0.13], undefined, 0)), P('metal', cyl(0.035, 0.035, 1.75, 12), RUST, [-0.95, y + 0.95, -2.2]), P('metal', cyl(0.05, 0.05, 0.16, 12), DK, [-0.95, y + 1.9, -2.2]),
      b('matte', 0.5, 0.1, 0.45, '#3b3128', [0.5, y + 0.5, -1.05], undefined, 0.03), P('metal', cyl(0.05, 0.08, 0.46, 12), DK, [0.5, y + 0.23, -1.05]), P('metal', torus(0.17, 0.014, 24), DK, [0.5, y + 0.86, -1.9], [-1, 0, 0]), P('metal', cyl(0.025, 0.025, 0.5, 8), ST, [0.5, y + 0.64, -2.06], [0.5, 0, 0]), ...S2.map((s) => P('metal', cyl(0.014, 0.014, 0.55, 8), ST, [0.5 + s * 0.3, y + 0.3, -1.75], [0.25, 0, 0])),
      ...rail(-1.18, -0.6, -1.18, 2.6, y), ...rail(1.18, -0.6, 1.18, 2.6, y), ...rail(-1.18, 2.6, -0.45, 2.6, y), ...rail(0.45, 2.6, 1.18, 2.6, y), b('wood', 0.62, 0.46, 1, '#5d5a38', [-0.72, y + 0.23, 0.2], undefined, 0.02), b('metal', 0.64, 0.05, 1.02, '#3d4028', [-0.72, y + 0.46, 0.2]), P('metal', cyl(0.26, 0.26, 0.8, 24), RUST, [0.8, y + 0.4, 0.15])];
  },
  loco([c, c2]) {
    const y = WAGONS.loco.deck; return [...frame(7, 2.7, DK, y), ...boxes(7, 2.7), b('metal', 2.66, 0.05, 6.9, '#3a3d40', [0, y - 0.02, 0]), b('paint', 1.7, 1.35, 3.5, c, [0, y + 0.68, -1.55], undefined, 0.09), b('paint', 1.72, 0.13, 3.52, c2, [0, y + 0.95, -1.55]), b('metal', 1.3, 0.8, 0.05, DK, [0, y + 0.62, -3.31]), ...n(9, (i) => b('metal', 1.26, 0.03, 0.05, ST, [0, y + 0.28 + i * 0.085, -3.34], [0.5, 0, 0], 0)), ...S2.flatMap((s) => [...lampOn(s * 0.6, y + 1.16, -3.4), ...n(4, (i) => b('paint', 0.03, 0.85, 0.72, c, [s * 0.86, y + 0.52, -2.85 + i * 0.86], undefined, 0.012)), ...n(4, (i) => n(4, (k) => b('metal', 0.02, 0.03, 0.5, DK, [s * 0.885, y + 0.35 + k * 0.1, -2.85 + i * 0.86], undefined, 0))), ...rail(s * 1.28, -3.35, s * 1.28, 0.1, y), b('metal', 0.5, 0.05, 0.32, DK, [s * 1.2, 0.42, 1.05]), b('metal', 0.5, 0.05, 0.32, DK, [s * 1.2, 0.8, 1.05])]), P('metal', cyl(0.09, 0.11, 0.75, 16), RUST, [0.35, y + 1.65, -2.1]), P('metal', cyl(0.16, 0.16, 0.5, 16), DK, [-0.35, y + 1.5, -1.4]),
      ...S2.flatMap((s) => [b('paint', 0.07, 1.05, 2.4, c, [s * 1.3, y + 0.52, 1.75]), b('paint', 2.6, 1.05, 0.07, c, [0, y + 0.52, 1.75 + s * 1.2]), b('glass', 0.02, 0.72, 1.9, '#7e938f', [s * 1.3, y + 1.44, 1.75], undefined, 0), b('glass', 2.2, 0.72, 0.02, '#7e938f', [0, y + 1.44, 1.75 + s * 1.2], undefined, 0), ...S2.map((q) => b('paint', 0.12, 1, 0.12, c, [s * 1.27, y + 1.45, 1.75 + q * 1.17])), b('paint', 0.08, 0.08, 2.4, c2, [s * 1.31, y + 1.04, 1.75])]), b('paint', 2.85, 0.1, 2.75, c, [0, y + 1.95, 1.75], undefined, 0.045), b('paint', 0.5, 0.18, 0.5, c, [0, y + 2.05, 1.75], undefined, 0.04), ...S2.map((s) => P('metal', cyl(0.03, 0.09, 0.4, 14), '#a58a42', [s * 0.12 + 0.6, y + 2.12, 0.6], [H, 0, 0])), b('metal', 1.7, 0.5, 0.35, '#2f3437', [0, y + 0.75, 0.85]), b('matte', 0.5, 0.1, 0.45, '#3b3128', [0.55, y + 0.55, 1.75], undefined, 0.03), P('metal', cyl(0.05, 0.09, 0.5, 12), DK, [0.55, y + 0.26, 1.75])];
  },
  flat([c]) {
    const y = WAGONS.flat.deck; return [...frame(9.4, 2.7, c, y), ...boxes(9.4, 2.7), ...planks(9.3, 2.6, y), ...S2.flatMap((s) => [...bags(0, s * 4.4, 5, y), ...bags(s * 1.12, s * 3.3, 3, y, 1), ...bags(-s * 1.12, s * 3.6, 2, y, 1), ...n(4, (i) => b('metal', 0.06, 0.5, 0.08, DK, [s * 1.3, y + 0.1, -2.1 + i * 1.4]))]), b('wood', 0.98, 0.42, 0.44, '#4c5a34', [-0.75, y + 0.21, -2.5], [0, 0.1, 0], 0.02), b('wood', 0.98, 0.42, 0.44, '#556239', [-0.72, y + 0.63, -2.48], [0, -0.06, 0], 0.02), b('wood', 0.9, 0.7, 0.9, '#6d5a3c', [0.72, y + 0.35, -2.3], [0, 0.2, 0], 0.02), P('metal', cyl(0.29, 0.29, 0.9, 26), '#3d4a55', [0.8, y + 0.45, 3]), b('wood', 2, 0.07, 0.34, '#6b5a40', [0, y + 0.44, 2.75])];
  },
  van([c]) {
    const y = WAGONS.van.deck, l = 8.6, w = 2.7, arc = Array.from({ length: 9 }, (_, i) => { const a = -1 + i / 4; return [a * (w / 2 + 0.06), 2.12 + (1 - a * a) * 0.32]; });
    return [...frame(l, w, DK, y), ...boxes(l, w), ...S2.flatMap((s) => [...n(24, (i) => { const z = -l / 2 + 0.18 + i * 0.358; return b('wood', 0.06, 2.1, 0.35, ['#6a4632', '#5f3f2d', '#714b35'][i % 3], [s * (w / 2 - 0.03), y + 1.05, z], undefined, 0.006); }), ...n(7, (i) => b('wood', 0.37, 2.1, 0.06, ['#6a4632', '#5f3f2d', '#714b35'][i % 3], [-w / 2 + 0.24 + i * 0.37, y + 1.05, s * (l / 2 - 0.03)], undefined, 0.006)), b('wood', 0.07, 1.95, 1.9, '#5a3b2a', [s * (w / 2 + 0.05), y + 1, 0.2]), ...[-0.7, 1.1].map((z) => b('metal', 0.03, 1.95, 0.08, DK, [s * (w / 2 + 0.1), y + 1, z])), b('metal', 0.05, 0.07, 4.4, DK, [s * (w / 2 + 0.08), y + 2.02, 1.1]), b('metal', 0.05, 0.18, 0.1, ST, [s * (w / 2 + 0.11), y + 0.95, 1.05]), ...[-l / 2 + 0.05, -2.2, 2.4, l / 2 - 0.05].map((z) => b('metal', 0.05, 2.1, 0.09, RUST, [s * (w / 2 + 0.02), y + 1.05, z])), b('glass', 0.02, 0.28, 0.6, '#2a2f30', [s * (w / 2 + 0.02), y + 1.75, -3.2])]), P('metal', profile([...arc, [w / 2 + 0.06, 2.06], [-w / 2 - 0.06, 2.06]], l + 0.24, 0.01), '#54585a', [0, y, 0], [0, H, 0]), ...n(9, (i) => b('metal', w + 0.1, 0.03, 0.05, '#474b4d', [0, y + 2.14, -4.1 + i * 1.02], undefined, 0)), b('paint', 0.02, 0.5, 1.1, c, [w / 2 + 0.01, y + 1.3, -3.2])];
  },
};
const plate = (y) => [b('metal', 0.08, 2, 0.08, ST, [-0.9, y, 0]), b('metal', 0.08, 2, 0.08, ST, [0.9, y, 0]), b('paint', 2, 0.42, 0.05, '#2c4a5e', [0, y + 0.75, 0]), b('paint', 1.88, 0.3, 0.055, '#d9d4c2', [0, y + 0.75, 0]), ...n(9, (i) => b('matte', 0.1 + (i % 3) * 0.02, 0.15, 0.06, '#23303a', [-0.72 + i * 0.18, y + 0.75, 0], undefined, 0))];
Object.assign(PROPS, {
  haltshed: () => merge([...n(17, (i) => b('wood', 0.24, 2.3, 0.05, i % 4 ? '#6b5c48' : '#574a3a', [-1.95 + i * 0.244, 1.15, -0.75], [0, 0, 0.004 * Math.sin(i * 9)], 0.004)), ...S2.flatMap((s) => [b('wood', 0.1, 2.35, 0.1, '#4d4133', [s * 1.98, 1.17, 0.75]), ...n(6, (i) => b('wood', 0.05, 2.2, 0.23, i % 2 ? '#665744' : '#5b4e3d', [s * 2, 1.1, -0.65 + i * 0.244], undefined, 0.004))]), ...n(8, (i) => b('metal', 0.6, 0.04, 2.2, i % 3 ? '#5f5147' : RUST, [-2.05 + i * 0.585, 2.42 + (i % 2) * 0.012, 0.1], [0.09, 0, 0.02 * (i % 2)], 0.004)), b('paint', 0.8, 0.55, 0.02, '#cfc7ae', [0.9, 1.5, -0.71], [0, 0, 0.03], 0)]),
  haltsign: () => merge([...plate(1), P('metal', cyl(0.05, 0.06, 3.6, 12), '#4d5458', [1.5, 1.8, 0]), b('metal', 0.5, 0.05, 0.05, '#4d5458', [1.3, 3.55, 0]), P('metal', cyl(0.05, 0.2, 0.16, 18), '#3c4347', [1.08, 3.48, 0]), P('glass', cyl(0.07, 0.07, 0.08, 14), '#d8d2b4', [1.08, 3.38, 0])]),
});
export const HALT_PROPS = ['haltshed', 'haltsign'];

const cache = new Map(), geo = (k, f) => cache.get(k) ?? cache.set(k, merge(f())).get(k);
/** Один вагон: група з носом у -z. */
export function wagon(kind, side) {
  const g = new THREE.Group(), m = new THREE.Mesh(geo(kind + side, () => MAKE[kind](PAINT[side] ?? PAINT.loner)), MATS), l = WAGONS[kind].l; m.castShadow = m.receiveShadow = true; g.add(m); g.userData.wheels = axles(l).map((z) => { const w = new THREE.Mesh(geo('axle', wheel), MATS); w.position.set(0, 0.46, z); w.castShadow = true; g.add(w); return w; });
  if (kind === 'drez' || kind === 'loco') g.userData.lens = S2.map((s) => { const q = new THREE.Mesh(cache.lens ??= new THREE.CircleGeometry(0.135, 20).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#5c5a50', toneMapped: false })); q.position.set(s * (kind === 'drez' ? 0.75 : 0.6), WAGONS[kind].deck + (kind === 'drez' ? 0.42 : 1.16), kind === 'drez' ? -2.63 : -3.41); g.add(q); return q; });
  return g;
}
const E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3();
export class TrainView {
  constructor(scene, map) { this.scene = scene; this.map = map; this.items = new Map(); this.lamp = new THREE.SpotLight('#ffeccb', 0, 110, 0.4, 0.6, 1); scene.add(this.lamp, this.lamp.target); }
  get(uid) { return this.items.get(uid); }
  /** Очі пасажира у світі. */
  eye(o, seat, h, out) { const [i, x, z] = SPOTS[o.kind][Math.max(0, seat - 1)], c = o.cars[i]; c.updateMatrixWorld(true); return c.localToWorld(out.set(x, WAGONS[o.names[i]].deck + h, z)); }
  update(w, cam, dt, dark, fx, reach = 900) {
    const K = trackOf(this.map), seen = new Set(); let lit = null, ld = 220; if (K) for (const t of w.trains ?? []) {
      const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d > reach) continue; seen.add(t.uid); let o = this.items.get(t.uid); if (o && o.side !== t.side) { this.drop(t.uid); o = null; }
      if (!o) { o = { kind: t.kind, side: t.side, names: LAYOUT[t.kind].map(([, c]) => c), s: t.s, cars: LAYOUT[t.kind].map(([, c]) => wagon(c, t.side)), smoke: 0, shake: 0, clack: 0 }; for (const g of o.cars) this.scene.add(g); this.items.set(t.uid, o); }
      const was = o.s; o.s += t.v * dt; const off = t.s - o.s; o.s = Math.abs(off) > 12 ? t.s : o.s + off * Math.min(1, dt * 3); const run = o.s - was; o.v = t.v; o.on = t.on;
      for (const [i, g] of o.cars.entries()) { const c = K.pose(o.s - LAYOUT[t.kind][i][0], WAGONS[o.names[i]].l), r = Math.sin(o.s * 0.5 + i) * 0.004 * Math.min(1, Math.abs(t.v) / 6); g.position.set(c.x, c.y, c.z); g.rotation.copy(E.set(c.pitch, c.yaw, r)); for (const q of g.userData.wheels) q.rotation.x -= run / 0.46; if (g.userData.lens) for (const q of g.userData.lens) q.material.color.set(t.on && dark > 0.35 ? '#fff3d6' : '#5c5a50'); }
      o.yaw = o.cars[SPOTS[t.kind][0][0]].rotation.y; if (t.on && d < 260 && (o.smoke -= dt) < 0) { o.smoke = t.v ? 0.22 : 0.6; const drez = t.kind === 'drezyna', p = o.cars[0].localToWorld(V.set(drez ? -0.95 : 0.35, drez ? 3.05 : 3.3, drez ? -2.2 : -2.1)); fx?.exhaust?.(p, t.v); }
      if (t.hp <= 0 && d < 260 && (o.smoke -= dt) < 0) { o.smoke = 0.18; const p = o.cars[0].localToWorld(V.set((Math.random() - 0.5) * 1.2, 1.8, -1 + Math.random())); fx?.exhaust?.(p, 0, true); } if (t.on && d < ld && dark > 0.35) { ld = d; lit = o; }
    }
    this.lamp.intensity = lit ? 90 : 0; if (lit) { const g = lit.cars[0]; g.updateMatrixWorld(true); g.localToWorld(this.lamp.position.set(0, 2, -3.5)); g.localToWorld(this.lamp.target.position.set(0, 0, -30)); this.lamp.target.updateMatrixWorld(); } for (const id of [...this.items.keys()]) if (!seen.has(id)) this.drop(id);
  }
  drop(id) { for (const g of this.items.get(id).cars) this.scene.remove(g); this.items.delete(id); }
}
