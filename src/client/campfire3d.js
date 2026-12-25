import * as THREE from 'three';
import { hash2 } from '../sim/rng.js';
import { ITEMS } from '../sim/items.js';
import { P, cyl, merge, MATS, torus } from './parts.js';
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
  spit: (y = 0.78) => [...[-1, 1].flatMap((q) => [rod('wood', [q * 0.72, -0.1, 0], [q * 0.66, y - 0.05, 0], 0.017, BARK, 0.014), rod('wood', [q * 0.662, y - 0.07, 0], [q * 0.7, y + 0.07, 0.035], 0.011, BARK2, 0.008), rod('wood', [q * 0.662, y - 0.07, 0], [q * 0.63, y + 0.08, -0.035], 0.011, BARK2, 0.008)]), rod('metal', [-0.82, y, 0], [0.8, y + 0.006, 0], 0.0085, '#6d655a'), rod('metal', [0.8, y + 0.006, 0], [0.8, y - 0.09, 0.03], 0.0075, '#6d655a'), rod('metal', [0.8, y - 0.09, 0.03], [0.9, y - 0.09, 0.03], 0.0075, '#6d655a'), P('wood', cyl(0.014, 0.014, 0.08, 12), '#b08a58', [0.88, y - 0.09, 0.03], [0, 0, Math.PI / 2])],
  tripod: (y) => [...[0.3, 2.4, 4.5].map((a, i) => rod('wood', [Math.sin(a) * 0.8, -0.08, Math.cos(a) * 0.8], [-Math.sin(a) * 0.05, 1.56, -Math.cos(a) * 0.05], 0.021, i % 2 ? BARK2 : BARK, 0.015)), ...Array.from({ length: 5 }, (_, i) => P('matte', torus(0.05, 0.0065, 16), '#a08a5c', [0, 1.4 + i * 0.013, 0], [Math.PI / 2, 0, i])), ...Array.from({ length: Math.round((1.38 - y) / 0.034) }, (_, i) => P('metal', torus(0.0125, 0.003, 10), '#4a4d50', [0, 1.385 - i * 0.034, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], [0.75, 1.5, 1])), P('metal', torus(0.022, 0.004, 14, Math.PI * 1.3), '#5d6062', [0, y - 0.005, 0], [0, 0, Math.PI * 0.95])],
  grill: () => [...[-1, 1].flatMap((q) => [rod('metal', [q * 0.36, 0.36, -0.26], [q * 0.36, 0.36, 0.26], 0.0065, '#55524c'), rod('metal', [-0.36, 0.36, q * 0.26], [0.36, 0.36, q * 0.26], 0.0065, '#55524c'), ...[-1, 1].map((k) => rod('metal', [q * 0.36, 0.36, k * 0.26], [q * 0.42, -0.02, k * 0.31], 0.0085, '#4d473f'))]), ...Array.from({ length: 17 }, (_, i) => rod('metal', [-0.32 + i * 0.04, 0.366, -0.26], [-0.32 + i * 0.04, 0.366, 0.26], 0.0042, i % 3 ? '#6b6862' : '#7a5238'))],
  rack: () => [...[-0.52, 0.52].flatMap((z) => [rod('wood', [-0.22, -0.06, z], [0.03, 1.12, z * 0.94], 0.017, BARK, 0.013), rod('wood', [0.22, -0.06, z], [-0.03, 1.12, z * 0.94], 0.017, BARK2, 0.013), rod('wood', [-0.14, 0.42, z], [0.14, 0.44, z], 0.011, BARK2)]), rod('wood', [0, 1.05, -0.64], [0, 1.06, 0.64], 0.015, '#7a5f44'), rod('wood', [-0.12, 0.62, -0.58], [-0.12, 0.62, 0.58], 0.011, BARK2), rod('wood', [0.12, 0.62, -0.58], [0.12, 0.62, 0.58], 0.011, BARK), ...[-0.49, 0.49].flatMap((z) => [0, 1, 2].map((i) => P('matte', torus(0.034, 0.005, 14), '#a08a5c', [0, 1.045 + i * 0.012, z + i * 0.004], [Math.PI / 2 - 0.3, 0.2 * i, 0])))],
  roof: () => { const out = [], H0 = 2.02, H1 = 1.62; for (const q of [-1, 1]) out.push(rod('wood', [q * 1.05, -0.15, -0.85], [q * 1.0, H1, -0.8], 0.028, BARK, 0.022), rod('wood', [q * 1.05, -0.15, 0.85], [q * 1.0, H0, 0.8], 0.028, BARK2, 0.022)); out.push(rod('wood', [-1.2, H1, -0.8], [1.2, H1, -0.8], 0.02, BARK2), rod('wood', [-1.2, H0, 0.8], [1.2, H0, 0.8], 0.02, BARK)); for (let i = 0; i < 26; i++) { const x = -1.15 + i * 0.092; out.push(rod('matte', [x, H1 - 0.05 + hash2(i, 1, 3) * 0.03, -1.02], [x + (hash2(i, 2, 3) - 0.5) * 0.12, H0 + 0.05 + hash2(i, 3, 3) * 0.03, 1.02], 0.05, ['#4d5530', '#5d5f38', '#434a2b', '#6b6240'][i % 4], 0.04, 6)); } return out; },
  log: () => [P('wood', cyl(0.17, 0.19, 1.35, 16), '#5f4a35', [0, 0.16, 0], [Math.PI / 2, 0, 0]), b('wood', 0.23, 0.02, 1.33, '#a88355', [0, 0.332, 0], undefined, undefined, 0.004), ...[-1, 1].flatMap((q) => [P('wood', cyl(q > 0 ? 0.165 : 0.185, q > 0 ? 0.165 : 0.185, 0.006, 16), '#c09a66', [0, 0.16, q * 0.676], [Math.PI / 2, 0, 0]), P('wood', cyl(0.09, 0.09, 0.008, 14), '#a67f4e', [0, 0.16, q * 0.677], [Math.PI / 2, 0, 0])]), rod('wood', [0.12, 0.25, 0.25], [0.24, 0.42, 0.33], 0.03, '#54402c', 0.022)],
  hook: () => [rod('metal', [0, 0, 0], [0, 0.1, 0], 0.004, '#4a4d50')],
};
export class CampView {
  constructor(f) { this.root = new THREE.Group(); this.root.position.set(f.x, f.y, f.z); this.root.rotation.y = (f.id * 2.4) % TAU; this.flame = new Flame(0.5, 1.04); this.root.add(this.flame.root); this.built = null; this.solid = new THREE.Group(); this.root.add(this.solid); }
  /** Перескладає, коли щось добудували чи поставили на вогонь. */
  sync(f) {
    const key = f.level + Object.entries(f.att).map(([s, a]) => (a ? s + itemKey(a) + (a.soup ? 'S' : a.water > 0 ? 'W' : '') + (a.cargo?.length || '') : '')).join(); if (key === this.key) return; this.key = key; this.solid.clear();
    const add = (o) => { o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); this.solid.add(o); return o; }, stove = f.level > 2, y = stove ? 1.02 : 0.78, hang = stove ? 0.92 : 0.6, part = (k, arg = '') => add(new THREE.Mesh(geo(k + arg, () => PARTS[k](arg || undefined)), MATS));
    part('base'); if (f.level === 2) part('ring'); if (stove) part('stove');
    for (const [s, it] of Object.entries(f.att)) if (it) {
      const side = s === 'fside1' || +s.at(-1) < 4 && s.startsWith('dry') ? -1 : 1;
      if (ITEMS[it.item].kind === 'camp') { const k = { logseat: 'log', canopy: 'roof' }[it.item] ?? it.item, m = part(k, k === 'spit' ? y : k === 'tripod' ? hang : ''); if (s.startsWith('fside')) { m.position.x = side * 1.3; if (k === 'rack') m.position.x = side * 0.98; } continue; }
      const g = new THREE.Group(), m = itemModel(it), pan = it.item === 'pan', n = +s.at(-1) || 1; g.add(m); if (pan) { m.rotation.set(0, 0, 0); m.rotation.x = -Math.PI / 2; }
      if (s.startsWith('spit')) { g.position.set([-0.42, -0.05, 0.32][n - 1], y, 0); m.position.y = -0.02; m.rotation.z = 0.2; }
      else if (s.startsWith('grill')) g.position.set(n === 1 ? -0.17 : 0.17, 0.372, n === 1 ? 0.03 : -0.03);
      else if (s.startsWith('dry')) { m.removeFromParent(); g.position.set(side * 0.98, 1.05, ((n - 1) % 3 - 1) * 0.32); const wet = ['rawmeat', 'hide'].includes(it.item), hide = ['hide', 'tanned'].includes(it.item); g.add(new THREE.Mesh(geo(`hang${it.item}`, () => (hide ? [b('matte', 0.018, 0.5, 0.3, wet ? '#a98a63' : '#8a5a34', [0.012, -0.24, 0], [0, 0, 0.04], undefined, 0.008), b('matte', 0.02, 0.16, 0.24, wet ? '#7d5b3a' : '#6d4426', [-0.014, -0.08, 0], [0, 0, -0.05], undefined, 0.008)] : Array.from({ length: 5 }, (_, i) => b('matte', 0.012, 0.19 + (i % 3) * 0.03, 0.028, wet ? (i % 2 ? '#8e2c28' : '#a8423a') : (i % 2 ? '#4b1f16' : '#5e2a1c'), [(i % 2) * 0.016 - 0.008, -0.1 - (i % 3) * 0.015, (i - 2) * 0.05], [0, 0.2 * (i % 3), 0.06 * (i % 2 ? 1 : -1)], undefined, 0.004)))), MATS)); }
      else if (s === 'pot') g.position.set(0, hang - 0.22, 0); else if (s === 'pot4') g.position.set(0.24, 0.07, 0.24); else g.position.set(s === 'pot2' ? -0.17 : 0.19, 0.51, s === 'pot2' ? 0.06 : -0.02);
      const R = { pot: [0.108, 0.1], tinpot: [0.062, 0.075] }[it.item]; if (R && (it.water > 0 || it.soup)) { const q = new THREE.Mesh(new THREE.CircleGeometry(R[0], 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: it.soup ? '#8a5a26' : it.dirty ? '#5d6047' : '#6f8f96', roughness: 0.12, metalness: 0.1 })); q.position.y = R[1]; g.add(q); }
      add(g);
    }
  }
  update(f, t, near) {
    this.sync(f); const on = f.fuel > 0, s = Math.min(1, 0.45 + f.fuel / 120) * (f.level > 2 ? 0.62 : 1), q = this.flame.root; q.visible = on; q.scale.set(s, s * (0.9 + Math.sin(t * 9 + f.id) * 0.06), s);
    if (near && on) for (const [k, it] of Object.entries(f.att)) if (it && it.boil > 12) return k; return null;
  }
}
