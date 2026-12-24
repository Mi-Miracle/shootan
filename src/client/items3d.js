import * as THREE from 'three';
import { ITEMS } from '../sim/items.js';
import { ball, box, cyl, merge, part, vertexMat } from './parts.js';

const H = Math.PI / 2;
const STEEL = '#3b3e42', DARK = '#232527', WOOD = '#7a4a28', WOOD2 = '#5d371d';

// Зброя дивиться в -z. sight — висота лінії прицілювання, muzzle — кінець ствола.
const MODELS = {
  axe: () => [part(cyl(0.017, 0.02, 0.62), WOOD, 0, 0, 0), part(box(0.035, 0.1, 0.13), STEEL, 0, 0.25, -0.05), part(box(0.012, 0.16, 0.06), '#a9adb0', 0, 0.25, -0.13)],
  pistol: () => [
    part(box(0.03, 0.035, 0.18), STEEL, 0, 0.03, -0.05), part(box(0.028, 0.03, 0.15), DARK, 0, 0.0, -0.04), part(box(0.03, 0.11, 0.045), '#4a2d1b', 0, -0.055, 0.025, 0.25),
    part(cyl(0.007, 0.007, 0.03), DARK, 0, 0.03, -0.15, H), part(box(0.006, 0.012, 0.008), DARK, 0, 0.053, -0.13), part(box(0.007, 0.012, 0.008), DARK, -0.009, 0.053, 0.03), part(box(0.007, 0.012, 0.008), DARK, 0.009, 0.053, 0.03), part(box(0.008, 0.008, 0.05), DARK, 0, -0.03, -0.03),
  ],
  shotgun: () => [
    part(cyl(0.013, 0.013, 0.72), STEEL, -0.013, 0.03, -0.44, H), part(cyl(0.013, 0.013, 0.72), STEEL, 0.013, 0.03, -0.44, H), part(box(0.045, 0.06, 0.15), '#6c6e70', 0, 0.01, -0.02),
    part(box(0.04, 0.035, 0.26), WOOD, 0, 0, -0.24), part(box(0.036, 0.09, 0.32), WOOD, 0, -0.045, 0.2, 0.16), part(box(0.005, 0.01, 0.005), '#d8c070', 0, 0.05, -0.79), part(box(0.01, 0.01, 0.06), DARK, 0, -0.045, -0.01),
  ],
  rifle: () => [
    part(cyl(0.011, 0.013, 0.78), STEEL, 0, 0.03, -0.56, H), part(box(0.042, 0.05, 0.86), WOOD2, 0, -0.005, -0.3), part(box(0.038, 0.1, 0.32), WOOD2, 0, -0.05, 0.22, 0.14), part(cyl(0.017, 0.017, 0.2), STEEL, 0, 0.032, -0.06, H),
    part(cyl(0.006, 0.006, 0.06), STEEL, 0.035, 0.025, 0.02, 0, 0, H), part(ball(0.012), STEEL, 0.068, 0.025, 0.02), part(box(0.03, 0.05, 0.08), DARK, 0, -0.05, -0.1),
    part(box(0.004, 0.025, 0.006), DARK, 0, 0.0535, -0.93), part(box(0.009, 0.018, 0.02), DARK, -0.01, 0.054, -0.2), part(box(0.009, 0.018, 0.02), DARK, 0.01, 0.054, -0.2),
  ],
  ak: () => [
    part(box(0.042, 0.06, 0.26), DARK, 0, 0.02, -0.05), part(box(0.038, 0.02, 0.24), STEEL, 0, 0.055, -0.05), part(cyl(0.01, 0.01, 0.36), DARK, 0, 0.025, -0.48, H), part(cyl(0.016, 0.016, 0.07), DARK, 0, 0.025, -0.68, H),
    part(box(0.045, 0.05, 0.19), WOOD, 0, 0.02, -0.28), part(cyl(0.012, 0.012, 0.18), WOOD, 0, 0.056, -0.29, H), part(box(0.034, 0.12, 0.05), '#6b3a1c', 0, -0.055, -0.11, -0.12), part(box(0.034, 0.1, 0.05), '#6b3a1c', 0, -0.145, -0.135, -0.38),
    part(box(0.034, 0.1, 0.04), WOOD, 0, -0.055, 0.06, 0.3), part(box(0.036, 0.09, 0.25), WOOD, 0, -0.01, 0.2, 0.12),
    part(box(0.005, 0.05, 0.007), DARK, 0, 0.06, -0.6), part(box(0.01, 0.02, 0.02), DARK, -0.01, 0.076, -0.17), part(box(0.01, 0.02, 0.02), DARK, 0.01, 0.076, -0.17),
  ],
  apple: () => [part(ball(0.045, 2), '#a8352a', 0, 0.045, 0, 0, 0, 0, 1, 0.92, 1), part(cyl(0.003, 0.003, 0.03), WOOD2, 0, 0.095, 0)],
  stew: () => [part(cyl(0.05, 0.05, 0.085, 16), '#b9bbb8', 0, 0.045, 0), part(cyl(0.051, 0.051, 0.055, 16), '#8b3d22', 0, 0.045, 0), part(box(0.06, 0.03, 0.01), '#e4d29a', 0, 0.045, 0.047)],
  chocolate: () => [part(box(0.09, 0.015, 0.17), '#7b2f3c', 0, 0.01, 0), part(box(0.092, 0.016, 0.03), '#d2b45e', 0, 0.01, 0.05)],
  water: () => [part(cyl(0.036, 0.036, 0.17, 12), '#79aebc', 0, 0.09, 0), part(cyl(0.014, 0.034, 0.045, 12), '#79aebc', 0, 0.197, 0), part(cyl(0.016, 0.016, 0.022, 10), '#2f6da8', 0, 0.23, 0), part(cyl(0.0372, 0.0372, 0.06, 12), '#e6ecee', 0, 0.1, 0)],
  cola: () => [part(cyl(0.032, 0.032, 0.115, 14), '#3d7a4b', 0, 0.06, 0), part(cyl(0.026, 0.032, 0.01, 14), '#c4c8c8', 0, 0.122, 0), part(cyl(0.0325, 0.0325, 0.02, 14), '#e8d9a8', 0, 0.075, 0)],
  bandage: () => [part(box(0.13, 0.045, 0.085), '#d5cdb4', 0, 0.023, 0), part(box(0.132, 0.012, 0.087), '#a99f82', 0, 0.023, 0), part(box(0.045, 0.003, 0.014), '#a8352a', 0, 0.046, 0), part(box(0.014, 0.003, 0.045), '#a8352a', 0, 0.046, 0)],
  medkit: () => [part(box(0.26, 0.09, 0.18), '#7e2c26', 0, 0.045, 0), part(box(0.1, 0.004, 0.032), '#ece6d6', 0, 0.092, 0), part(box(0.032, 0.004, 0.1), '#ece6d6', 0, 0.092, 0), part(box(0.08, 0.015, 0.02), DARK, 0, 0.06, 0.095)],
  backpack: () => [part(box(0.32, 0.42, 0.17), '#566044', 0, 0.21, 0), part(box(0.24, 0.18, 0.07), '#49523a', 0, 0.14, 0.11), part(box(0.33, 0.08, 0.18), '#3f4732', 0, 0.4, 0), part(box(0.04, 0.38, 0.02), '#2e3424', -0.09, 0.21, -0.095), part(box(0.04, 0.38, 0.02), '#2e3424', 0.09, 0.21, -0.095)],
};
for (const [id, c, stripe] of [['ammo9', '#93804a', '#3f3a26'], ['ammo12', '#8c3b2a', '#e2d3a6'], ['ammo762', '#6d6a4c', '#c9b16a'], ['ammo545', '#58624a', '#b7bda2']])
  MODELS[id] = () => [part(box(0.13, 0.055, 0.08), c, 0, 0.028, 0), part(box(0.132, 0.02, 0.082), stripe, 0, 0.03, 0), ...[-1, 0, 1].map((i) => part(cyl(0.008, 0.008, 0.045), '#c79a4a', i * 0.022 + 0.09, 0.009, 0.02, H))];

export const GUN = {
  pistol: { sight: 0.058, muzzle: -0.17 }, shotgun: { sight: 0.053, muzzle: -0.82 }, rifle: { sight: 0.064, muzzle: -0.96 }, ak: { sight: 0.084, muzzle: -0.72 },
};
const geos = {};
export const itemGeo = (id) => (geos[id] ??= merge(MODELS[id]()));
export const itemMat = vertexMat();

export function groundMesh(id) {
  const m = new THREE.Mesh(itemGeo(id), itemMat), g = new THREE.Group();
  if (ITEMS[id].kind === 'weapon') { m.rotation.set(0, 0, H); m.position.y = 0.03; if (id === 'axe') m.rotation.set(H, 0, 0.0); }
  else if (id === 'backpack') { m.rotation.x = -H; m.position.y = 0.1; }
  else m.scale.setScalar(1.25);
  m.castShadow = true; g.add(m);
  return g;
}

/** Картинки предметів для інвентаря малюємо з тих самих моделей. */
export function renderIcons() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(128, 128); r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20), out = {};
  scene.add(new THREE.HemisphereLight('#ffffff', '#776655', 2.4)); const sun = new THREE.DirectionalLight('#fff4dd', 2.6); sun.position.set(2, 3, 2); scene.add(sun);
  for (const id of Object.keys(ITEMS)) {
    const m = new THREE.Mesh(itemGeo(id), itemMat), pivot = new THREE.Group(); pivot.add(m); scene.add(pivot);
    const gun = ITEMS[id].kind === 'weapon';
    if (id === 'axe') pivot.rotation.set(0, H, 0.7); else if (gun) pivot.rotation.set(0, H * 1.02, 0.72, 'ZYX');
    else pivot.rotation.set(0.45, id === 'backpack' ? 0.5 : -0.6, 0);
    pivot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(pivot, true), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = Math.max(s.x, s.y) * 0.56;
    Object.assign(cam, { left: -k, right: k, top: k, bottom: -k }); cam.position.set(c.x, c.y, c.z + 5); cam.updateProjectionMatrix();
    r.render(scene, cam); out[id] = r.domElement.toDataURL(); scene.remove(pivot);
  }
  r.dispose(); r.forceContextLoss();
  return out;
}
