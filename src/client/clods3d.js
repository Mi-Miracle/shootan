import * as THREE from 'three';
import { MATS, P, cyl, merge, tint } from './parts.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash2 } from '../sim/rng.js';

/* Брили, які вириває з землі жбурляч, і ями, що по них лишаються. soil: earth земля з дерном, stone бетон з арматурою. */
const geos = {}, rand = (n, k) => hash2(n * 13 + 1, k * 7 + 3, 41);
/** Груба грудка: куля, пом'ята зернистим шумом, верх зрізаний під дерн. */
function lump(r, seed, sod) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(r, 5).deleteAttribute('normal').deleteAttribute('uv'), 1e-4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, q = (f, s) => Math.sin(x * f + seed) * Math.sin(y * f * 1.1 + s) * Math.sin(z * f * 0.9 + seed * 2), k = 1 + 0.34 * q(2.6, 1) + 0.2 * q(6.1, 2) + 0.12 * q(13, 5); p.setXYZ(i, x * r * k, Math.min(sod ? 0.42 : 9, y * k) * r, z * r * k); }
  g.computeVertexNormals(); return g;
}
const EARTH = ['#43351f', '#2f2416', '#4d3d27'], shade = (r, sod) => (x, y, z, c) => { const n = 0.72 + 0.5 * Math.abs(Math.sin(x * 57 / r * 0.5) * Math.sin(z * 43 / r * 0.5 + y * 9)); if (sod && y > r * 0.3) c.set('#414c22'); c.multiplyScalar(n); };
/** size: 0 брила, 1 і 2 грудки. */
export function clodGeo(soil, size = 0) {
  return (geos[soil + size] ??= merge(soil === 'stone' ? (size ? [P('matte', new THREE.DodecahedronGeometry(size === 1 ? 0.075 : 0.05), '#98938a', [0, 0, 0], [0.4, 1, 0], [1.2, 0.7, 1])] : [
    ...[[0, 0, 0, 0.3, '#99948b'], [0.17, 0.06, 0.08, 0.2, '#8a857c'], [-0.15, -0.07, 0.1, 0.19, '#a5a097'], [0.03, -0.05, -0.19, 0.2, '#8f8a80']].map(([x, y, z, r, c], i) => P('matte', new THREE.DodecahedronGeometry(r), c, [x, y, z], [i, i * 2, i * 0.7], [1.15, 0.72, 1])),
    ...[[0.3, 0.05, 0, 0.4], [-0.28, 0.1, 0.1, -0.6], [0, -0.04, 0.32, 1.7]].map(([x, y, z, a]) => P('metal', cyl(0.009, 0.009, 0.34, 6), '#6e4226', [x, y, z], [a, 0.4, 1.2 + a * 0.4])),
  ]) : size ? [tint(P('matte', lump(size === 1 ? 0.085 : 0.055, size, false), EARTH[size]), shade(0.08, false))] : [
    tint(P('matte', lump(0.42, 1.3, true), EARTH[0]), shade(0.42, true)), tint(P('matte', lump(0.17, 4, false), EARTH[1], [0.26, -0.14, 0.12]), shade(0.17, false)), tint(P('matte', lump(0.15, 7, false), EARTH[2], [-0.27, -0.1, -0.08]), shade(0.15, false)),
    ...[...Array(26)].map((_, i) => { const a = rand(i, 1) * 6.283, d = Math.sqrt(rand(i, 2)) * 0.26; return P('matte', new THREE.ConeGeometry(0.008, 0.13 + rand(i, 3) * 0.1, 4), i % 3 ? '#55632b' : '#77743c', [Math.cos(a) * d, 0.23, Math.sin(a) * d], [(rand(i, 4) - 0.5) * 0.9, 0, (rand(i, 5) - 0.5) * 0.9]); }), // трава на дерні
    ...[...Array(9)].map((_, i) => { const a = i * 0.7, d = 0.05 + rand(i, 6) * 0.16, l = 0.14 + rand(i, 7) * 0.16; return P('matte', cyl(0.006, 0.002, l, 5), '#a08a62', [Math.cos(a) * d, -0.33 - l * 0.3, Math.sin(a) * d], [(rand(i, 8) - 0.5) * 1.1, 0, (rand(i, 9) - 0.5) * 1.1]); }), // корінці
    ...[[0.27, -0.03, 0.14], [-0.2, 0.02, 0.24], [0.05, -0.2, -0.26]].map((p, i) => P('matte', new THREE.DodecahedronGeometry(0.045), '#88847a', p, [i, i, 0], [1.2, 0.8, 1])),
  ]));
}

const N = 14, R = 7, MOST = 18, STAY = 180;
/** Свіжі ями. Лежать три хвилини, тоді осідають. */
export class Pits {
  constructor(scene, map) { this.scene = scene; this.map = map; this.all = []; this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
  /** Темне дно, рваний вал довкола і грудки: земля під ними пласка, тож глибину дають колір і вал. */
  dig({ x, y, z, soil }) {
    const T = this.map.terrain, st = soil === 'stone', at = (a, d) => { const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, g = st ? y : T.floor(px, pz, y + 0.5); return [px - x, g - y, pz - z]; }, v = [], c = [], ix = [], q = new THREE.Color(), seed = Math.floor(x * 7 + z * 3);
    const RING = [[0, 0.012, '#120d08'], [0.2, 0.014, '#150f09'], [0.34, 0.03, '#20180f'], [0.45, 0.1, '#352a1a'], [0.56, 0.13, '#473924'], [0.72, 0.06, '#43361f'], [0.86, 0.004, '#45391f']], GREY = ['#26241f', '#2d2a25', '#4a463f', '#77736a', '#8f8a80', '#89847a', '#7b776e'];
    for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const a = j / N * 6.283, w = 0.8 + rand(seed + j, i) * 0.42, p = at(a, RING[i][0] * w); v.push(p[0], p[1] + RING[i][1] * (0.3 + rand(seed + j, i + 20) * 1.4) * (st && i > 2 ? 0.5 : 1), p[2]); q.set(st ? GREY[i] : RING[i][2]).multiplyScalar(0.8 + rand(seed + j, i + 40) * 0.4); c.push(q.r, q.g, q.b); if (i < R - 1) { const o = i * N + j, k = i * N + (j + 1) % N; ix.push(o, k, o + N, k, k + N, o + N); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    const group = new THREE.Group(), m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; group.add(m); for (let i = 0; i < 9; i++) { const a = rand(seed, i + 60) * 6.283, p = at(a, 0.55 + rand(seed, i + 70) * 0.75), k = new THREE.Mesh(clodGeo(soil, 1 + i % 2), MATS); k.position.set(p[0], p[1] + 0.03, p[2]); k.rotation.set(i, i * 2, i * 3); k.scale.setScalar(0.6 + rand(seed, i + 80) * 0.8); k.castShadow = true; group.add(k); }
    group.position.set(x, y, z); this.scene.add(group); this.all.push({ group, g, t: 0 }); if (this.all.length > MOST) this.drop(this.all.shift());
  }
  drop(p) { this.scene.remove(p.group); p.g.dispose(); }
  update(dt) { for (const p of this.all) { p.t += dt; if (p.t > STAY) p.group.scale.y = Math.max(0.01, 1 - (p.t - STAY) / 6); } while (this.all[0]?.t > STAY + 6) this.drop(this.all.shift()); }
}
