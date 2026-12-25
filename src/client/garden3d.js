import * as THREE from 'three';
import { MATS, P, merge } from './parts.js';
import { CROP_MODELS, WILD_PROPS, sprout } from './foods3d.js';
import { plotAt } from '../sim/garden.js';

/** Грядки: земля темніє від води, рослини підростають, дозрілі стоять із плодами. */
const GEO = {}, geo = (k, f) => GEO[k] ??= f();
export class BedView {
  constructor(scene) { this.scene = scene; this.beds = new Map(); }
  update(world, t) {
    for (const [id, v] of this.beds) if (!world.beds.includes(v.bed)) { this.scene.remove(v.root); this.beds.delete(id); }
    for (const b of world.beds) {
      let v = this.beds.get(b.id); if (!v) { const root = new THREE.Group(); root.position.set(b.x, b.y, b.z); root.rotation.y = b.yaw; const dirt = MATS.map((m) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; }), soil = new THREE.Mesh(geo('soil', WILD_PROPS.bedsoil), dirt); soil.receiveShadow = true; root.add(soil); this.scene.add(root); v = { bed: b, root, dirt, plots: b.plots.map(() => ({})) }; this.beds.set(b.id, v); }
      const k = 1 - b.wet * 0.42; if (v.k !== k) { v.k = k; for (const m of v.dirt) m.color?.setRGB(k, k * 0.98, k * 0.96); }
      b.plots.forEach((q, i) => {
        const o = v.plots[i], stage = !q ? '' : q.k < 0.12 ? `${q.crop}|s` : `${q.crop}|${q.k >= 1 ? 'r' : 'g'}`; if (o.stage !== stage) { o.stage = stage; if (o.mesh) v.root.remove(o.mesh); o.mesh = null; if (stage) { const [c, s] = stage.split('|'); o.mesh = new THREE.Mesh(geo(stage, () => merge(s === 's' ? sprout(c) : CROP_MODELS[c](s === 'r'))), MATS); o.mesh.castShadow = o.mesh.receiveShadow = true; const [x, z] = plotAt({ x: 0, z: 0, yaw: 0 }, i); o.mesh.position.set(x, 0.085, z); o.mesh.rotation.y = i * 1.9 + b.id; v.root.add(o.mesh); } }
        if (o.mesh) { o.mesh.scale.setScalar(q.k < 0.12 ? 0.6 + q.k * 4 : 0.3 + Math.min(1, q.k) * 0.7); o.mesh.rotation.x = Math.sin(t * 1.3 + i) * 0.015; o.mesh.rotation.z = Math.sin(t * 1.7 + i * 2) * 0.02; }
      });
    }
  }
}

/** Схованка із записки: свіжий горбик, камінець і перехрещені палиці. Видно зблизька, лише поки не викопано. */
export class StashView {
  constructor(scene) { this.scene = scene; this.marks = new Map(); }
  update(world) {
    const live = new Set(); for (const p of world.players.values()) for (const s of p.stashes ?? []) {
      if (Math.hypot(s.x - p.x, s.z - p.z) > 45) continue; live.add(s.id); if (this.marks.has(s.id)) continue;
      const m = new THREE.Mesh(geo('stash', () => merge([P('matte', new THREE.SphereGeometry(0.55, 18, 8, 0, 6.2832, 0, 1.2), '#5a4330', [0, -0.12, 0], [0, 0, 0], [1, 0.42, 0.8]), ...[-1, 1].map((q) => P('wood', new THREE.CylinderGeometry(0.018, 0.024, 0.62, 7), '#8a6a45', [q * 0.05, 0.3, 0], [0.12, 0, q * 0.62])), P('matte', new THREE.TorusGeometry(0.035, 0.012, 6, 12), '#b8a888', [0, 0.36, 0.03]), P('matte', new THREE.DodecahedronGeometry(0.11, 0), '#77756c', [0.36, 0.05, 0.22], [0.4, 0.8, 0], [1.2, 0.7, 1])])), MATS);
      m.position.set(s.x, world.map.terrain.height(s.x, s.z), s.z); m.rotation.y = s.id * 1.7; m.castShadow = m.receiveShadow = true; this.scene.add(m); this.marks.set(s.id, m);
    }
    for (const [id, m] of this.marks) if (!live.has(id)) { this.scene.remove(m); this.marks.delete(id); }
  }
}
