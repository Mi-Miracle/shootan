import * as THREE from 'three';
import { flightAt } from '../sim/happenings.js';
import { P, ball, box, cyl, merge } from './parts.js';
import { propMats } from './props3d.js';
import { propGeo } from './scenery.js';

/* Випадкові події на екрані: що летить, що лежить, стовп диму здалеку. Самі правила в sim/happenings.js. */
const H = Math.PI / 2, GR = '#4a5136', DK = '#24262a', CLOTH = '#c9c1a6', n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).flat(), b = (m, w, h, d, c, p, r, bev = 0) => P(m, box(w, h, d, bev), c, p, r);
const rod = (a, c, r, col) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...c).sub(A), l = d.length(); return P('matte', cyl(r, r, l, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), col, a.map((v, i) => (v + c[i]) / 2)); };
export const HAPPEN_PROPS = {
  /** Військовий ящик: дошки, окуття, замки, ручки з канату. */
  evcrate: () => merge([b('wood', 1.02, 0.4, 0.52, GR, [0, 0.24, 0], undefined, 0.012), b('wood', 1.05, 0.12, 0.55, '#535b3d', [0, 0.5, 0], undefined, 0.012), ...[-0.36, 0.36].flatMap((x) => [b('wood', 0.08, 0.05, 0.56, '#3d4430', [x, 0.02, 0]), b('metal', 0.045, 0.46, 0.012, DK, [x, 0.3, 0.27]), b('metal', 0.07, 0.07, 0.03, '#8b8a80', [x, 0.44, 0.283], undefined, 0.006)]), ...[-1, 1].flatMap((s) => [b('metal', 0.012, 0.09, 0.2, DK, [s * 0.516, 0.32, 0]), rod([s * 0.53, 0.33, -0.09], [s * 0.56, 0.24, 0], 0.012, '#a08c62'), rod([s * 0.56, 0.24, 0], [s * 0.53, 0.33, 0.09], 0.012, '#a08c62')]), ...n(4, (i) => b('matte', 0.05, 0.075, 0.002, '#c9c3a2', [-0.12 + i * 0.075, 0.27, 0.262])), b('matte', 0.24, 0.012, 0.002, '#c9c3a2', [0, 0.19, 0.262])]),
  /** Купол, що ліг на землю: зім'яте полотнище й стропи. */
  chute: () => { const g = new THREE.SphereGeometry(2.6, 26, 8, 0, Math.PI * 2, 0, H), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); p.setXYZ(i, x * 1.05, 0.05 + y * 0.09 + Math.abs(Math.sin(x * 2.3 + z * 1.1) * Math.cos(z * 2.7)) * 0.26 * (y / 2.6 + 0.25), z * 0.8); } g.computeVertexNormals(); return merge([P('matte', g, '#97906f'), ...n(7, (i) => rod([1.7, 0.08, -1.4 + i * 0.45], [3 + (i % 3) * 0.2, 0.04, -0.4 + i * 0.1], 0.008, '#8a8266'))]); },
  /** Відсік супутника: обгоріла куля, зламані панелі, антена. */
  sputnik: () => merge([P('metal', ball(0.72, 3), '#5b5a55', [0, 0.55, 0], undefined, [1, 0.94, 1]), P('metal', cyl(0.75, 0.75, 0.1, 26), '#8d8b80', [0, 0.55, 0]), P('metal', cyl(0.34, 0.5, 0.5, 18), '#3a3733', [0, 1.2, 0]), ...n(6, (i) => b('metal', 0.1, 0.5, 0.03, i % 2 ? '#2e2a27' : '#77706a', [Math.cos(i * 1.05) * 0.66, 0.85, Math.sin(i * 1.05) * 0.66], [0, -i * 1.05 + H, 0])), ...[-1, 1].flatMap((s) => [rod([s * 0.6, 0.6, 0], [s * 1.2, 0.5, 0.1], 0.035, '#8d8b80'), b('metal', 1.5, 0.03, 0.8, '#1d2b45', [s * 1.9, 0.42, 0.1], [0.12, s * 0.3, s * -0.22]), ...n(4, (i) => b('metal', 0.02, 0.036, 0.8, '#9aa0a8', [s * (1.35 + i * 0.36), 0.42 + (i - 1.5) * -0.08, 0.1 - s * 0], [0.12, s * 0.3, s * -0.22]))]), rod([0, 1.4, 0], [0.3, 2.3, 0.2], 0.02, '#9a988c'), P('metal', cyl(0.3, 0.05, 0.12, 18), '#b0ada0', [0.33, 2.35, 0.22], [0.3, 0, -0.4]), ...n(14, (i) => P('matte', ball(0.16 + (i % 4) * 0.06, 1), i % 2 ? '#4a3c2a' : '#3b3022', [Math.cos(i * 0.45) * (1.5 + (i % 3) * 0.2), 0, Math.sin(i * 0.45) * (1.5 + (i % 3) * 0.2)], [i, i, 0], [1, 0.6, 1]))]),
};
const canopy = () => { const g = new THREE.SphereGeometry(3.4, 28, 10, 0, Math.PI * 2, 0, 1.25), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.05 * Math.cos(a * 14) * (1 - p.getY(i) / 3.4); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.72 + 5.2, p.getZ(i) * k); } g.computeVertexNormals(); const under = g.clone(), ix = under.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; under.computeVertexNormals(); return merge([P('matte', g, CLOTH), P('matte', under, '#a89f84'), ...n(12, (i) => { const a = i * 0.5236; return rod([Math.cos(a) * 3.2, 5.95, Math.sin(a) * 3.2], [Math.cos(a) * 0.3, 1.1, Math.sin(a) * 0.3], 0.012, '#8a8266'); })]); };
const GEO = {}, geo = (type) => (GEO[type] ??= type === 'canopy' ? canopy() : HAPPEN_PROPS[type] ? HAPPEN_PROPS[type]() : propGeo(type));
const mesh = (type) => { const m = new THREE.Mesh(geo(type), propMats); m.castShadow = m.receiveShadow = true; return m; };
const discMat = new THREE.MeshBasicMaterial({ color: '#1b1d1f', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }), glowMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false, fog: false });

export class HappenView {
  constructor(scene) { this.scene = scene; this.live = new Map(); this.puff = 0; this.chop = 0; }
  build(e) {
    const root = new THREE.Group(), v = { root, air: null, n: 0 };
    if (e.phase === 'air') { const a = (v.air = new THREE.Group()); if (e.kind === 'heli') { a.add(mesh('heli')); const d = new THREE.Mesh(new THREE.CircleGeometry(8.6, 40).rotateX(-H), discMat); d.position.set(0, 3.5, 1.8); a.add(d); } else if (e.kind === 'drop') { a.add(mesh('canopy'), mesh('evcrate')); } else a.add(new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), glowMat)); this.scene.add(a); }
    this.scene.add(root); this.live.set(e.id, v); return v;
  }
  update(world, cam, dt, t, fx, sound) {
    const ids = new Set(); this.puff -= dt; const puff = this.puff < 0; if (puff) this.puff = 0.38;
    for (const e of world.happen?.list ?? []) {
      const far = Math.hypot(e.x - cam.x, e.z - cam.z); if (far > 1500) continue; ids.add(e.id); const v = this.live.get(e.id) ?? this.build(e);
      if (e.phase === 'air' && v.air) {
        const q = flightAt(e), a = v.air; a.position.set(q.x, q.y, q.z);
        if (e.kind === 'heli') { a.rotation.set(0.12 + q.k * 0.16, e.rot + Math.sin(e.t * 1.6) * 0.25 + q.k ** 3 * 3.4, Math.sin(e.t * 2.3) * (0.1 + q.k * 0.2), 'YXZ'); if (Math.random() < dt * 26) fx.smoke(q.x, q.y + 2.6, q.z, Math.random() < 0.2 ? '#ff9a3a' : '#23211f', 1.6, 3.6, 0.9, 0.65); if ((this.chop -= dt) < 0) { this.chop = 0.075 + q.k * 0.03; sound.hiss(0.06, 210 + Math.random() * 60, 0.9, { type: 'bandpass', q: 1.1, end: 90, pos: q, range: 700 }); if (Math.random() < 0.12) sound.hiss(0.12, 900, 0.5, { end: 200, pos: q, range: 500 }); } }
        else if (e.kind === 'drop') { a.rotation.set(Math.sin(e.t * 0.9) * 0.1, e.t * 0.12, Math.cos(e.t * 0.75) * 0.1); }
        else { a.scale.setScalar(1 + Math.random() * 0.4); for (let i = 0; i < 2; i++) fx.smoke(q.x + (Math.random() - 0.5) * 3, q.y + 2, q.z, i ? '#ffb45a' : '#6b625a', 3, 2.6, 0.4, 0.8); if ((this.chop -= dt) < 0) { this.chop = 0.2; sound.hiss(0.5, 300 + q.k * 900, 0.5 * q.k, { type: 'bandpass', end: 500, pos: q, range: 900 }); } }
      } else if (v.air) { this.scene.remove(v.air); v.air = null; }
      if (v.n !== e.props.length) { for (const o of e.props.slice(v.n)) { const m = mesh(o.type); m.position.set(o.x, o.y, o.z); m.rotation.set(o.tilt?.[0] ?? 0, o.rot, o.tilt?.[2] ?? 0, 'YXZ'); if (o.type === 'heli') m.position.y -= 0.35; v.root.add(m); } v.n = e.props.length; } v.root.visible = far < 420;
      const T = { heli: 1500, convoy: 900, sputnik: 700 }[e.kind]; // стовп диму видно здалеку
      if (puff && e.phase === 'on' && T && e.t < T && far < 700) { const o = e.props[0], k = 1 - e.t / T; fx.smoke(o.x + (Math.random() - 0.5), o.y + 1.8, o.z + (Math.random() - 0.5), Math.random() < 0.5 ? '#2a2826' : '#3d3a36', 1.3 + k * 1.5, 7, 3.4, 0.35 + k * 0.3); if (e.t < 160 && far < 90) fx.smoke(o.x, o.y + 1, o.z, '#ff8a2a', 0.8, 0.5, 1.6, 0.8); }
    }
    for (const [id, v] of this.live) if (!ids.has(id)) { this.scene.remove(v.root); if (v.air) this.scene.remove(v.air); this.live.delete(id); }
  }
}
