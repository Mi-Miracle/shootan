import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { box } from './parts.js';

/* М'які форми для спорядження: не коробки, але й не більше трикутників, ніж було у заокруглених коробок. */
const CUBE = new THREE.BoxGeometry(2, 2, 2, 6, 5, 3), line = (u, n, half, r) => { const i = Math.round((u + 1) * n / 2), s = i < n / 2 ? -1 : 1, k = Math.min(i, n - i); return k === 0 ? s * half : k === 1 ? s * (half - r) : ((i / n) * 2 - 1) * (half - r) * (n / (n - 2)); };
/** Набита торбинка чи плита на місці box(w, h, d, r): боки випнуті на puff, площина вигнута довкола тіла на wrap (перед це -z, краї йдуть до +z). rim: шов по краю темніший, його враховує part(). */
export function sack(w, h, d, r, { puff = 0.07, wrap = 0 } = {}) {
  const g = CUBE.clone(); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const q = mergeVertices(g, 1e-4), p = q.attributes.position, H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H.map((v) => v * 0.98)), a = new THREE.Vector3(), c = new THREE.Vector3(), rim = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    a.set(line(p.getX(i), 6, H[0], R), line(p.getY(i), 5, H[1], R), line(p.getZ(i), 3, H[2], R)); c.set(...a.toArray().map((v, k) => Math.max(R - H[k], Math.min(H[k] - R, v)))); a.sub(c).setLength(R).add(c);
    rim[i] = [p.getX(i) / 2 * 6, p.getY(i) / 2 * 5, p.getZ(i) / 2 * 3].filter((v, k) => Math.abs(v) > [3, 2.5, 1.5][k] - 1.01).length > 1 ? 0.76 : 1.05; const X = a.x / H[0], Y = a.y / H[1], Z = a.z / H[2], f = (u) => 1 - u * u; a.z += Math.sign(Z) * d * puff * f(X) * f(Y) * Math.min(1, Math.abs(Z) * 1.5); a.x += Math.sign(X) * Math.min(w, d * 2) * puff * 0.5 * f(Y) * f(Z) * Math.abs(X); a.z += wrap * a.x * a.x; p.setXYZ(i, a.x, a.y, a.z);
  }
  q.setAttribute('rim', new THREE.BufferAttribute(rim, 1)); q.computeVertexNormals(); return q;
}
/** Коробка з тканини: заокруглена стає набитою торбинкою, дрібна й гостра лишається коробкою. */
export const sewn = (w, h, d, r = 0) => (r >= 0.01 ? sack(w, h, d, r) : box(w, h, d, r));
/** Стрічка завширшки w і завтовшки t, що лягає по точках [x, y, z]; зовнішній бік дивиться від осі тіла. turn: [x, z] осі. */
export function ribbon(pts, w, t, n = 14, turn = [0, 0]) {
  const C = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), pos = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    C.getPoint(i / n, P); C.getTangent(i / n, T); O.set((P.x - turn[0]) * (P.y > 1.4 ? 0.45 : 1), Math.max(0, P.y - 1.4) * 2.2, P.z - turn[1]); O.addScaledVector(T, -O.dot(T)).normalize(); S.crossVectors(T, O);
    for (const [a, b] of [[-1, 0], [-0.8, 1], [0.8, 1], [1, 0]]) pos.push(...P.clone().addScaledVector(S, a * w / 2).addScaledVector(O, b * t).toArray());
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
