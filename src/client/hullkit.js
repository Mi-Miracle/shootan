import * as THREE from 'three';

/*
 * Обшивка корпусу, заданого формулою: surf(u, a) → [x, y, z], u від носа до хвоста 0..1, a довкола. Вікна, двері й смуги фарби вирізає split() за функціями відстані f(x, y, z), тож краї рівні за будь-якої сітки.
 * Спільна для гелікоптерів heli3d.js і carrier3d.js. away(точка): куди назовні, edges: функції, біля меж яких сітка дрібніша.
 */
const H = Math.PI / 2, V = (...a) => new THREE.Vector3(...a);
export function hullKit(surf, away, edges, [NU, NA] = [50, 76], EPS = 0.012) {
  const normal = (u, a) => { const e = 1e-3, U = Math.max(EPS, Math.min(1 - e, u)), p = surf(U, a), q = surf(U + e, a), r = surf(U, a + e), n = V(r[0] - p[0], r[1] - p[1], r[2] - p[2]).cross(V(q[0] - p[0], q[1] - p[1], q[2] - p[2])).normalize(); if (n.dot(V(...away(p))) < 0) n.negate(); return n; };
  const cross = (P0, Q0, f) => { const a = f(...surf(...P0)), b = f(...surf(...Q0)), t = a / (a - b); let m = [P0[0] + (Q0[0] - P0[0]) * t, P0[1] + (Q0[1] - P0[1]) * t]; const c = f(...surf(...m)), lo = c > 0 === a > 0 ? [m, c] : [P0, a], hi = c > 0 === a > 0 ? [Q0, b] : [m, c], k = lo[1] === hi[1] ? 0 : lo[1] / (lo[1] - hi[1]); return [lo[0][0] + (hi[0][0] - lo[0][0]) * k, lo[0][1] + (hi[0][1] - lo[0][1]) * k]; };
  /** Ділить багатокутники за f: [де f < 0, де f > 0, відрізки межі]. */
  function split(polys, f) {
    const inn = [], out = [], cuts = []; for (const g of polys) {
      const d = g.map((q) => f(...surf(...q)) < 0); if (d.every(Boolean)) { inn.push(g); continue; } if (!d.some(Boolean)) { out.push(g); continue; } const a = [], b = [], cut = [];
      g.forEach((q, i) => { const n = (i + 1) % g.length; (d[i] ? a : b).push(q); if (d[i] !== d[n]) { const m = d[i] ? cross(q, g[n], f) : cross(g[n], q, f); a.push(m); b.push(m); cut.push(m); } }); if (a.length > 2) inn.push(a); if (b.length > 2) out.push(b); if (cut.length === 2) cuts.push(cut);
    } return [inn, out, cuts];
  }
  function grid(nu = NU, na = NA) {
    const U = (i) => Math.max(1e-4, (i / nu) ** 1.05), A = (j) => j / na * Math.PI * 2 - H, N = Array.from({ length: nu }, (_, i) => Array.from({ length: na }, (_, j) => { const c = surf((U(i) + U(i + 1)) / 2, (A(j) + A(j + 1)) / 2), p = surf(U(i), A(j)), q = surf(U(i + 1), A(j + 1)), r = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 0.62; return edges.some((f) => Math.abs(f(...c)) < r) ? 3 : 1; })), l = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) {
      const n = N[i][j], u = U(i), v = U(i + 1), a = A(j), b = A(j + 1), U1 = (k) => u + (v - u) * k / n, A1 = (k) => a + (b - a) * k / n; if (n > 1) { for (let k = 0; k < n; k++) for (let m = 0; m < n; m++) l.push([[U1(k), A1(m)], [U1(k + 1), A1(m)], [U1(k + 1), A1(m + 1)], [U1(k), A1(m + 1)]]); continue; }
      const g = [], C = [[u, a], [v, a], [v, b], [u, b]], near = [N[i][(j + na - 1) % na], N[i + 1]?.[j], N[i][(j + 1) % na], N[i - 1]?.[j]]; C.forEach((q, k) => { const r = C[(k + 1) % 4]; g.push(q); if (near[k] > 1) for (const t of [1 / 3, 2 / 3]) g.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); }); l.push(g); // сусід дрібніший: ті самі вершини на спільному краю, інакше крізь шов видно небо
    } return l;
  }
  /** Сітка з багатокутників: off зсув назовні, flip обличчям усередину. */
  function sheet(polys, off = 0, flip = false) {
    const p = [], n = []; for (const g of polys) { const q = g.map(([u, a]) => { const m = normal(u, a), s = surf(u, a); return [V(s[0] + m.x * off, s[1] + m.y * off, s[2] + m.z * off), m]; }); const face = V(); q.forEach(([v], i) => face.add(V().crossVectors(v, q[(i + 1) % q.length][0]))); const turn = (face.dot(q[0][1]) < 0) !== flip; for (let i = 1; i < q.length - 1; i++) for (const k of turn ? [0, i + 1, i] : [0, i, i + 1]) { const [s, m] = q[k]; p.push(s.x, s.y, s.z); n.push(flip ? -m.x : m.x, flip ? -m.y : m.y, flip ? -m.z : m.z); } }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); return o;
  }
  /** Торець прорізу: стрічка між зовнішньою й внутрішньою обшивкою, видна з обох боків. */
  function rim(cuts, a = 0.004, b = -0.04) {
    const p = [], at = ([u, t], o) => { const m = normal(u, t), s = surf(u, t); return [s[0] + m.x * o, s[1] + m.y * o, s[2] + m.z * o]; }; for (const [c, d] of cuts) { const A = at(c, a), B = at(d, a), C = at(d, b), D = at(c, b); p.push(...A, ...B, ...C, ...A, ...C, ...D, ...C, ...B, ...A, ...D, ...C, ...A); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.computeVertexNormals(); return o;
  }
  return { normal, split, sheet, rim, grid };
}
