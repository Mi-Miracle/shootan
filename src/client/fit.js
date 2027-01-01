import * as THREE from 'three';
import { clamp } from '../sim/rng.js';

/*
 * Посадка спорядження на тіло. Лямки, пояси й плити не мають сталих місць: Fit міряє справжню сітку тіла в тому одязі, який на ньому є, і кладе їх на поверхню.
 * Координати фігури: y від землі, перед це -z. Лямка натягнута: іде по опуклій оболонці перерізу, западини минає навпростець.
 */
/** Трикутники тулуба з сіток [геометрія, зсув y]. */
function torso(list) {
  const out = []; for (const [g, dy] of list) {
    const p = g.attributes.position.array, x = g.index?.array, n = x ? x.length : p.length / 3;
    for (let i = 0; i < n; i += 3) { const q = [0, 1, 2].map((k) => (x ? x[i + k] : i + k) * 3); if (q.every((a) => p[a + 1] + dy < 0.9 || p[a + 1] + dy > 1.64) || q.every((a) => Math.abs(p[a]) > 0.25)) continue; for (const a of q) out.push(p[a], p[a + 1] + dy, p[a + 2]); }
  }
  return Float32Array.from(out);
}
/** Опукла оболонка точок [a, b], проти годинникової. */
function hull(pts) {
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const side = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...side(pts), ...side([...pts].reverse())];
}
const N = new THREE.Vector3();
export class Fit {
  constructor(list, key) { this.t = torso(list); this.key = key; this.seats = {}; }
  /** Те саме тіло, на якому вже щось надіто: list як у конструктора. */
  over(list, key) { const f = new Fit(list, `${this.key}+${key}`), t = new Float32Array(this.t.length + f.t.length); t.set(this.t); t.set(f.t, this.t.length); f.t = t; return f; }
  /** Переріз площиною через o з осями u і v: відстань від o під кутом a (від u до v). Береться лише дуга a0..a1, руки відтинає wide. */
  cut(o, u, v, a0, a1, wide) {
    const t = this.t, P = [[0, 0]], n = N.crossVectors(u, v), nx = n.x, ny = n.y, nz = n.z, d = nx * o.x + ny * o.y + nz * o.z;
    for (let i = 0; i < t.length; i += 9) {
      const s0 = t[i] * nx + t[i + 1] * ny + t[i + 2] * nz - d, s1 = t[i + 3] * nx + t[i + 4] * ny + t[i + 5] * nz - d, s2 = t[i + 6] * nx + t[i + 7] * ny + t[i + 8] * nz - d; if ((s0 > 0) === (s1 > 0) && (s1 > 0) === (s2 > 0)) continue;
      for (const [a, b, p, q] of [[0, 3, s0, s1], [3, 6, s1, s2], [6, 0, s2, s0]]) { if ((p > 0) === (q > 0)) continue; const k = p / (p - q), x = t[i + a] + (t[i + b] - t[i + a]) * k, y = t[i + a + 1] + (t[i + b + 1] - t[i + a + 1]) * k, z = t[i + a + 2] + (t[i + b + 2] - t[i + a + 2]) * k; if (Math.abs(x) > wide) continue; const X = x - o.x, Y = y - o.y, Z = z - o.z, U = X * u.x + Y * u.y + Z * u.z, V = X * v.x + Y * v.y + Z * v.z, w = Math.atan2(V, U), c = (a0 + a1) / 2, e = Math.abs(((w - c + 9.4248) % 6.2832) - 3.1416); if (e <= (a1 - a0) / 2 + 0.12) P.push([U, V]); }
    }
    const h = hull(P); return (a) => { const c = Math.cos(a), s = Math.sin(a); let r = 0.06; for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length], ex = q[0] - p[0], ey = q[1] - p[1], D = c * ey - s * ex; if (Math.abs(D) < 1e-9) continue; const R = (p[0] * ey - p[1] * ex) / D, k = Math.abs(ex) > Math.abs(ey) ? (R * c - p[0]) / ex : (R * s - p[1]) / ey; if (k > -1e-6 && k < 1 + 1e-6 && R > r) r = R; } return r; };
  }
  /** Стрічка завширшки w і завтовшки t, натягнута по тілу від кута a0 до a1. Обидва краї лежать на тілі, тож стрічка сама нахиляється за плечем. */
  strap(at, up, front, w, t, a0, a1, n = 14, wide = 0.25) {
    const u = new THREE.Vector3(...up).normalize(), v = new THREE.Vector3(...front); v.addScaledVector(u, -v.dot(u)).normalize(); const side = new THREE.Vector3().crossVectors(u, v), rows = [-1, 1].map((s) => {
      const o = new THREE.Vector3(...at).addScaledVector(side, s * w / 2), f = this.cut(o, u, v, a0, a1, wide), r = Array.from({ length: n + 1 }, (_, i) => f(a0 + ((a1 - a0) * i) / n)), q = r.map((R, i) => (i && i < n ? (r[i - 1] + R * 2 + r[i + 1]) / 4 : R)).map((R, i) => Math.max(R, r[i] - 0.002));
      return q.map((R, i) => { const a = a0 + ((a1 - a0) * i) / n; return o.clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(v, Math.sin(a) * R); });
    }), pos = [], idx = [], T = new THREE.Vector3(), O = new THREE.Vector3(), A = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { const [l, r] = rows, j = Math.max(0, i - 1), k = Math.min(n, i + 1); T.copy(l[k]).sub(l[j]).add(r[k]).sub(r[j]); O.crossVectors(T, A.copy(r[i]).sub(l[i])).normalize().negate(); if (O.dot(A.copy(l[i]).add(r[i]).multiplyScalar(0.5).sub(new THREE.Vector3(...at))) < 0) O.negate(); for (const [e, h] of [[0, -0.005], [0.1, t], [0.9, t], [1, -0.005]]) pos.push(...A.copy(l[i]).lerp(r[i], e).addScaledVector(O, h).toArray()); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, a + 4, b, b, a + 4, b + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
  }
  /** Пояс на висоті y заввишки h: кути від переду (0) до спини (π), s бік; all: довкола всього тіла. */
  belt(y, h, t, s = 1, a0 = 0, a1 = Math.PI, slope = 0, n = 12) { return this.strap([0, y, 0], [0, slope, -1], [s, 0, 0], h, t, a0, a1, n, 0.19); }
  /** Лямка через плече на відстані x від хребта; lean: на скільки розходиться донизу; a1 кінець спереду, -a0 ззаду. */
  brace(x, w, t, a0, a1, lean = 0, n = 14) { const s = Math.sign(x); return this.strap([x, 1.3, 0], [-s * lean, 1, 0], [0, 0, -1], w, t, a0, a1, n); }
  /** М'яка річ точно за тілом: шматок його поверхні там, де part(|x|, y, z) > 0, відсунутий на off, з підгином по краю. */
  garment(part, off, L = 0.017) {
    const t = this.t, key = (i) => `${Math.round(t[i] * 2000)},${Math.round(t[i + 1] * 2000)},${Math.round(t[i + 2] * 2000)}`, M = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), out = [], sum = (i, n) => { const k = key(i), q = M.get(k); if (q) q.add(n); else M.set(k, n.clone()); };
    for (let i = 0; i < t.length; i += 9) { a.set(t[i + 3] - t[i], t[i + 4] - t[i + 1], t[i + 5] - t[i + 2]); b.set(t[i + 6] - t[i], t[i + 7] - t[i + 1], t[i + 8] - t[i + 2]); a.cross(b); for (let k = 0; k < 9; k += 3) sum(i + k, a); }
    for (const n of M.values()) n.normalize();
    const mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k), put = (p, d) => out.push(p[0] + p[3] * d, p[1] + p[4] * d, p[2] + p[5] * d), val = (p) => part(Math.abs(p[0]), p[1], p[2]);
    const tri = (A, B, C, deep) => {
      const d = [[A, B], [B, C], [C, A]].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])), v = [val(A), val(B), val(C)]; if (Math.max(...v) < -0.03) return;
      if (deep < 3 && Math.max(...d) > L) { const k = d.indexOf(Math.max(...d)), [P, Q, R] = [[A, B, C], [B, C, A], [C, A, B]][k], m = mix(P, Q, 0.5); tri(P, m, R, deep + 1); tri(m, Q, R, deep + 1); return; }
      const poly = [], rim = [], V = [A, B, C]; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (v[i] > 0) poly.push(V[i]); if ((v[i] > 0) !== (v[j] > 0)) { const q = mix(V[i], V[j], v[i] / (v[i] - v[j])); poly.push(q); rim.push([q, v[i] > 0]); } }
      for (let i = 1; i + 1 < poly.length; i++) { put(poly[0], off); put(poly[i], off); put(poly[i + 1], off); }
      if (rim.length === 2) { const [p, q] = rim[0][1] ? [rim[0][0], rim[1][0]] : [rim[1][0], rim[0][0]]; put(q, off); put(p, off); put(p, -0.003); put(q, off); put(p, -0.003); put(q, -0.003); }
    };
    for (let i = 0; i < t.length; i += 9) { const V = [0, 3, 6].map((k) => [t[i + k], t[i + k + 1], t[i + k + 2], ...M.get(key(i + k)).toArray()]); if (Math.hypot(V[0][0] - V[1][0], V[0][1] - V[1][1], V[0][2] - V[1][2]) < 1e-7) continue; tri(...V, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return g;
  }
  /** Як лягає плита w×h з серединою на висоті y: { z посередині, k вигин, m нахил }. f: -1 груди, 1 спина. */
  seat(f, w, h, y) {
    const key = `${f}${w}${h}${y}`; if (this.seats[key]) return this.seats[key]; const t = this.t, most = (x0, x1, y0, y1) => { let m = 0; for (let i = 0; i < t.length; i += 3) { const x = Math.abs(t[i]), Y = t[i + 1], z = t[i + 2] * f; if (x >= x0 && x <= x1 && Y >= y0 && Y <= y1 && z > m) m = z; } return m || 0.11; };
    const a = y - h / 2, b = y + h / 2, mid = most(0, w * 0.2, a, b), k = clamp((mid - most(w * 0.36, w * 0.5, a, b)) / (w * 0.43) ** 2, 0.45, 2), m = clamp((most(0, w / 2, y + h * 0.2, b) - most(0, w / 2, a, y - h * 0.2)) / (h * 0.7), -0.16, 0.16); let z = 0;
    for (let i = 0; i < t.length; i += 3) { const x = t[i], Y = t[i + 1]; if (Math.abs(x) <= w / 2 && Y >= a && Y <= b) z = Math.max(z, t[i + 2] * f + k * x * x - m * (Y - y)); } return (this.seats[key] = { f, y, z: z || 0.11, k, m });
  }
}
/** Точка на плиті seat: [x, y, z] на out від тіла; lay: поворот речі, що там висить обличчям назовні. */
export const onSeat = (s, x, y, out = 0) => [x, y, s.f * (s.z - s.k * x * x + s.m * (y - s.y) + out)];
export const lay = (s, x) => [s.f * Math.asin(s.m), s.f * Math.atan(2 * s.k * x) + (s.f > 0 ? Math.PI : 0), 0];
