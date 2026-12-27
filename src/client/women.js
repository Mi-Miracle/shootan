import * as THREE from 'three';
import { clamp } from '../sim/rng.js';

/* Жіночий одяг, що росте з чоловічих крою (каптури, поли): ті самі вершини, пересунуті під вужчі плечі. Саме тіло, обличчя й зачіски готові в people.bin. */
const bump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** На скільки плечі вужчі: на стільки ж зсунуто й кістки рук. */
export const NARROW = 0.024;
/** vest: під твердим жилетом груди стиснуті. weights: ваги кісток із human.js, axes: осі рук і ніг. */
export function slender(src, weights, axes, vest) {
  const g = src.clone(), p = g.attributes.position, THIN = { arm: -0.17, fore: -0.15, leg: 0.02, shin: -0.09 };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x), s = x < 0 ? -1 : 1; let dx = 0, dz = 0;
    for (const [b, w] of weights(x, y)) {
      const n = b.replace(/[LR]$/, ''), A = axes[n];
      if (n === 'arm' || n === 'fore' || n === 'hand') dx -= s * NARROW * w;
      if (A) { const [a, e] = A, t = clamp(((ax - a[0]) * (e[0] - a[0]) + (y - a[1]) * (e[1] - a[1]) + (z - a[2]) * (e[2] - a[2])) / ((e[0] - a[0]) ** 2 + (e[1] - a[1]) ** 2 + (e[2] - a[2]) ** 2), 0, 1), k = THIN[n] * w * (n === 'leg' ? 1 - t * 1.6 : 1); dx += s * (ax - a[0] - (e[0] - a[0]) * t) * k; dz += (z - a[2] - (e[2] - a[2]) * t) * k; }
      else if (n === 'neck') { dx -= x * 0.14 * w; dz -= (z - 0.01) * 0.12 * w; }
      else if (n !== 'head' && n !== 'hand' && n !== 'foot') {
        const waist = bump(y, 1.13, 0.085), hip = bump(y, 0.93, 0.1), up = smooth(1.28, 1.44, y); dx += x * (hip * 0.05 - waist * 0.1 - up * 0.13) * w; dz += z * (hip * (z > 0 ? 0.12 : 0) - waist * 0.08 - up * 0.1) * w;
        if (z < 0) dz -= bump(y, 1.3 + Math.max(0, y - 1.3) * 0.2, 0.058) * bump(ax, 0.075, 0.052) * (vest ? 0.008 : 0.034) * w;
      }
    }
    p.setXYZ(i, x + dx, y, z + dz);
  }
  g.computeVertexNormals(); return g;
}
/** Зачіски: сітки їхні в people.bin (STYLE у human.js). */
export const TRESS = ['tail', 'bob', 'plait', 'bun', 'long'];
