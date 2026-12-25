import * as THREE from 'three';
import { hash2 } from '../sim/rng.js';
import { P, cyl, merge, MATS } from './parts.js';
import { rod } from './arms3d.js';
import { pebble } from './campitems.js';
import { Flame } from './flame.js';
import { b, itemKey, itemModel } from './items3d.js';

/* Вогнище й усе, що до нього добудовано. Місця для посуду й м'яса мають збігатися з fireSlots() у camp.js. */
const BARK = '#6b5138', BARK2 = '#54402c', TONES = ['#77736a', '#68645c', '#858076', '#5f5d58'], TAU = Math.PI * 2, geos = {}, geo = (k, f) => (geos[k] ??= merge(f().flat(9)));
const PARTS = {
  base: () => [...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return P('wood', cyl(0.03, 0.04, 0.5, 8), i % 2 ? '#3b2a1c' : '#241a13', [Math.cos(a) * 0.13, 0.17, Math.sin(a) * 0.13], [Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75]); }), P('matte', cyl(0.33, 0.37, 0.03, 18), '#1c1916', [0, 0.015, 0])],
  ring: () => Array.from({ length: 12 }, (_, i) => { const a = (i + 0.3) / 12 * TAU; return pebble(0.115 + hash2(i, 1, 2) * 0.035, i + 1, TONES[i % 4], [Math.cos(a) * 0.45, 0.055, Math.sin(a) * 0.45], [1.05, 0.85, 0.95]); }),
  stove: () => { // три ряди каміння підковою, спереду отвір, зверху плита
    const out = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) { const a = 0.62 + (i + (r % 2) * 0.5) / 11 * (TAU - 1.24); if (a > TAU - 0.55) continue; const s = 0.108 + hash2(i, r, 5) * 0.026; out.push(pebble(s, i + r * 11, TONES[(i + r) % 4], [Math.sin(a) * (0.43 - r * 0.012), 0.07 + r * 0.118, Math.cos(a) * (0.43 - r * 0.012)], [1.12, 0.78, 1.05])); }
    return [...out, P('metal', cyl(0.4, 0.4, 0.014, 26), '#2c2b2a', [0, 0.5, -0.02], [0, 0, 0], [1.05, 1, 0.92]), b('matte', 0.5, 0.075, 0.17, '#6b6860', [0, 0.47, 0.37], [0.05, 0.03, 0.02], undefined, 0.025), P('metal', cyl(0.055, 0.055, 0.5, 14), '#4a3f37', [0.12, 0.72, -0.33])];
  },
  spit: (y = 0.78) => [...[-1, 1].flatMap((q) => [rod('wood', [q * 0.72, -0.1, 0], [q * 0.66, y - 0.05, 0], 0.017, BARK, 0.014), rod('wood', [q * 0.662, y - 0.07, 0], [q * 0.7, y + 0.07, 0.035], 0.011, BARK2, 0.008), rod('wood', [q * 0.662, y - 0.07, 0], [q * 0.63, y + 0.08, -0.035], 0.011, BARK2, 0.008)]), rod('wood', [-0.86, y, 0], [0.84, y + 0.012, 0], 0.0125, '#7a5f44', 0.0105)],
  roof: () => { const out = [], H0 = 2.02, H1 = 1.62; for (const q of [-1, 1]) out.push(rod('wood', [q * 1.05, -0.15, -0.85], [q * 1.0, H1, -0.8], 0.028, BARK, 0.022), rod('wood', [q * 1.05, -0.15, 0.85], [q * 1.0, H0, 0.8], 0.028, BARK2, 0.022)); out.push(rod('wood', [-1.2, H1, -0.8], [1.2, H1, -0.8], 0.02, BARK2), rod('wood', [-1.2, H0, 0.8], [1.2, H0, 0.8], 0.02, BARK)); for (let i = 0; i < 26; i++) { const x = -1.15 + i * 0.092; out.push(rod('matte', [x, H1 - 0.05 + hash2(i, 1, 3) * 0.03, -1.02], [x + (hash2(i, 2, 3) - 0.5) * 0.12, H0 + 0.05 + hash2(i, 3, 3) * 0.03, 1.02], 0.05, ['#4d5530', '#5d5f38', '#434a2b', '#6b6240'][i % 4], 0.04, 6)); } return out; },
  log: () => { const z = 1.25; return [P('wood', cyl(0.17, 0.19, 1.35, 16), '#5f4a35', [0, 0.16, z], [0, 0, Math.PI / 2]), ...[-1, 1].flatMap((q) => [P('wood', cyl(q > 0 ? 0.165 : 0.185, q > 0 ? 0.165 : 0.185, 0.006, 16), '#c09a66', [q * 0.676, 0.16, z], [0, 0, Math.PI / 2]), P('wood', cyl(0.09, 0.09, 0.008, 14), '#a67f4e', [q * 0.677, 0.16, z], [0, 0, Math.PI / 2])]), rod('wood', [0.25, 0.25, z], [0.33, 0.42, z + 0.06], 0.03, '#54402c', 0.022)]; },
};
export class CampView {
  constructor(f) { this.root = new THREE.Group(); this.root.position.set(f.x, f.y, f.z); this.root.rotation.y = (f.id * 2.4) % TAU; this.flame = new Flame(0.5, 1.04); this.root.add(this.flame.root); this.built = null; this.solid = new THREE.Group(); this.root.add(this.solid); }
  /** Перескладає, коли щось добудували чи поставили на вогонь. */
  sync(f) {
    const key = Object.keys(f.up).join() + Object.entries(f.att).map(([s, a]) => (a ? s + itemKey(a) + (a.soup ? 'S' : a.water > 0 ? 'W' : '') + (a.cargo?.length || '') : '')).join(); if (key === this.key) return; this.key = key; this.solid.clear();
    const add = (o) => { o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); this.solid.add(o); return o; }, y = f.up.stove ? 1.02 : 0.78;
    for (const k of ['base', ...Object.keys(f.up)]) if (PARTS[k] && !(k === 'ring' && f.up.stove)) add(new THREE.Mesh(k === 'spit' ? geo(`spit${y}`, () => PARTS.spit(y)) : geo(k, PARTS[k]), MATS));
    for (const [s, it] of Object.entries(f.att)) if (it) {
      const g = new THREE.Group(), m = itemModel(it), pan = it.item === 'pan'; g.add(m); if (pan) { m.rotation.set(0, 0, 0); m.rotation.x = -Math.PI / 2; }
      if (s.startsWith('spit')) { g.position.set([-0.46, -0.27, 0.34][+s.at(-1) - 1], y, 0); m.position.y = -0.02; m.rotation.z = 0.2; } else if (f.up.stove) g.position.set(s === 'pot' ? -0.17 : 0.19, 0.51, s === 'pot' ? 0.06 : -0.02);
      else { g.position.set(0, y - 0.32, 0); add(new THREE.Mesh(geo('hook', () => [rod('metal', [0, 0, 0], [0, 0.1, 0], 0.004, '#4a4d50')]), MATS)).position.set(0, y - 0.1, 0); }
      const R = { pot: [0.108, 0.1], tinpot: [0.062, 0.075] }[it.item]; if (R && (it.water > 0 || it.soup)) { const q = new THREE.Mesh(new THREE.CircleGeometry(R[0], 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: it.soup ? '#8a5a26' : it.dirty ? '#5d6047' : '#6f8f96', roughness: 0.12, metalness: 0.1 })); q.position.y = R[1]; g.add(q); }
      add(g);
    }
  }
  update(f, t, near) {
    this.sync(f); const on = f.fuel > 0, s = Math.min(1, 0.45 + f.fuel / 120) * (f.up.stove ? 0.62 : 1), q = this.flame.root; q.visible = on; q.scale.set(s, s * (0.9 + Math.sin(t * 9 + f.id) * 0.06), s);
    if (near && on) for (const [k, it] of Object.entries(f.att)) if (it && k.startsWith('pot') && it.boil > 12) return k; return null;
  }
}
