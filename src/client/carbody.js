import * as THREE from 'three';
import { toCreasedNormals } from './parts.js';

/*
 * Поверхня кузова. Низ (борти, капот, багажник) і кабіна описані неявними функціями f(x, y, z) < 0 всередині,
 * а кожна панель це плоский контур, спроєктований на цю поверхню. Нормалі беруться з самої функції,
 * тому сусідні панелі сходяться без швів, а накладки лягають точно по вигину.
 */
const { ShapeUtils, Vector2 } = THREE, col = new THREE.Color();
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;

/** Плавна крива через точки [x, y] без зайвих хвиль (монотонний сплайн). */
export function curve(pts) {
  const n = pts.length, d = [], m = []; if (n < 2) return () => pts[0][1];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return pts[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + pts[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}
/** Ламана через ті самі точки: рубані панелі броньованого авто (S.facet). */
function facets(pts) {
  return (x) => { const n = pts.length; if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (x > pts[i + 1][0]) i++; return mix(pts[i][1], pts[i + 1][1], (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0])); };
}
/**
 * Рубана поверхня за опорними точками [a, b, глибина] (S.mesh): точки з'єднують трикутники Делоне, кожен з них рівна грань.
 * f(a, b) дає глибину, tris самі грані; точки мають накривати весь прямокутник панелі разом із кутами.
 */
function facetMesh(pts) {
  const n = pts.length, q = pts.map(([a, b], i) => [a + 1e-5 * Math.sin(i * 12.9), b + 1e-5 * Math.sin(i * 78.2)]), T = [], [a0, a1, b0, b1] = [0, 1].flatMap((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))]);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const [A, B, C] = [pts[i], pts[j], pts[k]], S2 = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(S2) < 1e-5) continue;
    const [[ax, ay], [bx, by], [cx, cy]] = [q[i], q[j], q[k]], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)), la = ax * ax + ay * ay, lb = bx * bx + by * by, lc = cx * cx + cy * cy, x = (la * (by - cy) + lb * (cy - ay) + lc * (ay - by)) / d, y = (la * (cx - bx) + lb * (ax - cx) + lc * (bx - ax)) / d, R2 = (ax - x) ** 2 + (ay - y) ** 2;
    if (q.some(([u, v], m) => m !== i && m !== j && m !== k && (u - x) ** 2 + (v - y) ** 2 < R2)) continue;
    const ga = ((B[2] - A[2]) * (C[1] - A[1]) - (C[2] - A[2]) * (B[1] - A[1])) / S2, gb = ((C[2] - A[2]) * (B[0] - A[0]) - (B[2] - A[2]) * (C[0] - A[0])) / S2; T.push({ p: S2 > 0 ? [A, B, C] : [A, C, B], g: [ga, gb] });
  }
  const f = (a, b) => { a = clamp(a, a0, a1); b = clamp(b, b0, b1); let best = null, over = Infinity; for (const t of T) { const [A, B, C] = t.p, e = Math.max(edgeAt(A, B, a, b), edgeAt(B, C, a, b), edgeAt(C, A, a, b)); if (e < over) { over = e; best = t; if (e <= 0) break; } } const A = best.p[0]; return A[2] + best.g[0] * (a - A[0]) + best.g[1] * (b - A[1]); };
  return { f, tris: T };
}
/** Відстань від точки до ребра A→B, додатна зовні трикутника, обійденого проти годинникової стрілки. */
const edgeAt = (A, B, a, b) => ((B[1] - A[1]) * (a - A[0]) - (B[0] - A[0]) * (b - A[1])) / Math.hypot(B[0] - A[0], B[1] - A[1]);
/** Перетин двох півпросторів із заокругленим ребром радіуса r. */
const rmax = (a, b, r) => (a > -r && b > -r ? Math.hypot(a + r, b + r) - r : Math.max(a, b));

/** Точка поверхні на відрізку від a (всередині) до b (зовні) разом із нормаллю: [x, y, z, nx, ny, nz]. */
function hit(f, a, b) {
  const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], at = (t) => f(a[0] + D[0] * t, a[1] + D[1] * t, a[2] + D[2] * t); let t0 = 0, t1 = 1, f0 = at(0), f1 = at(1), t = 1, near = false;
  if (f0 >= 0 || f1 <= 0) { // відрізок починається зовні або минає кузов: шукаємо перетин від зовнішнього кінця, інакше найближче місце
    near = true; let best = Infinity; for (let i = 24; i >= 0; i--) { const q = at(i / 24); if (q < 0) { t0 = i / 24; t1 = Math.min(1, t0 + 1 / 24); f0 = q; f1 = at(t1); near = f1 <= 0; t = t0; break; } if (q < best) { best = q; t = i / 24; } }
  }
  if (!near) for (let i = 0, last = 0; i < 24; i++) {
    t = i % 6 === 5 ? (t0 + t1) / 2 : t0 + (t1 - t0) * f0 / (f0 - f1); const q = at(t); if (Math.abs(q) < 1e-6) break;
    if (q < 0) { t0 = t; f0 = q; if (last < 0) f1 /= 2; last = -1; } else { t1 = t; f1 = q; if (last > 0) f0 /= 2; last = 1; }
  }
  let x = a[0] + D[0] * t, y = a[1] + D[1] * t, z = a[2] + D[2] * t, nx, ny, nz, l; const E = 2e-3;
  for (let i = 0; i < 5; i++) { nx = f(x + E, y, z) - f(x - E, y, z); ny = f(x, y + E, z) - f(x, y - E, z); nz = f(x, y, z + E) - f(x, y, z - E); l = Math.hypot(nx, ny, nz) || 1; if (!near) break; const q = f(x, y, z) * 2 * E / l; x -= nx / l * q; y -= ny / l * q; z -= nz / l * q; if (Math.abs(q) < 1e-5) break; }
  return [x, y, z, nx / l, ny / l, nz / l];
}

/** Проєкції на кузов: side(s) бере (z, y), top (x, z), front і rear (x, y); те саме з U для кабіни. */
export function shell(S, V) {
  const hw = V.wid / 2, ax = V.base / 2, r = V.wheelR + (S.lift ?? 0), A = V.wheelR + S.gap, c = Object.fromEntries(['top', 'plan', 'side', 'nose', 'tail', 'gw', 'front', 'rear', 'roof'].map((k) => [k, (S.facet ? facets : curve)(S[k])])), waves = S.waves ?? [], F = S.mesh && Object.fromEntries(Object.entries(S.mesh).map(([k, l]) => [k, facetMesh(l)]));
  if (F) c.nose = (y) => F.front.f(F.side.f(S.F, y), y);
  const wide = (y, z) => { if (F) return F.side.f(z, y); let w = c.plan(z) - c.side(y); for (const [h, amp, k] of waves) w += amp * Math.exp(-(((y - h) / k) ** 2)); if (S.flare) { const d = Math.hypot(Math.abs(z) - ax, y - r) - A; w += S.flare * Math.exp(-((Math.max(0, d) / 0.1) ** 2)); } return w; };
  const lid = (x, z) => { if (F) return F.top.f(Math.abs(x), z); const u = Math.min(1, Math.abs(x) / hw), g = S.bulge && z < 0 ? S.bulge[0] * Math.exp(-((x / S.bulge[1]) ** 4)) : 0; return c.top(z) + S.crown * (1 - u * u) + g; };
  const low = (x, y, z) => { const a = Math.abs(x), b = S.bow * (a / hw) ** 2, end = F ? Math.max(S.F + F.front.f(a, y) + b - z, z - S.R + F.rear.f(a, y) + b) : Math.max(S.F + c.nose(y) + b - z, z - S.R + c.tail(y) + b); return rmax(rmax(a - wide(y, z), end, S.rc), y - lid(x, z), S.rs); };
  const slope = (q) => { const p = S[q], a = p[0], b = p.at(-1); return 1 / Math.hypot(1, (b[1] - a[1]) / (b[0] - a[0])); }, kf = slope('front'), kr = slope('rear');
  const top = S.gw.at(-1)[1], up = (x, y, z) => { const a = Math.abs(x), b = S.bowG * (a / hw) ** 2, end = Math.max((c.front(y) + b - z) * kf, (z - c.rear(y) + b * 0.6) * kr); return rmax(rmax(a - c.gw(y), end, S.rg), y - c.roof(z) - S.crownR * (1 - Math.min(1, a / top) ** 2), S.rr); };
  const mid = (S.front[0][1] + S.rear[0][1]) / 2, y0 = S.belt;
  const maps = (f, zc, yc, x0) => ({ side: (s) => (z, y) => hit(f, [s * x0, y, clamp(z, S.F + 0.02, S.R - 0.02)], [s * (hw + 0.2), y, z]), top: (x, z) => hit(f, [x, yc, z], [x, Math.max(2.6, S.roof.at(-1)[1] + 0.7), z]), front: (x, y) => hit(f, [x, y, zc], [x, y, S.F - 0.4]), rear: (x, y) => hit(f, [x, y, f === low ? S.tailZ ?? zc : zc], [x, y, S.R + 0.4]) });
  const L = maps(low, 0, S.sill + 0.16, 0.3);
  if (F) { // грані для skin: трикутники на площині панелі разом із їхньою нормаллю
    const faces = (m, normal, flip) => m.tris.flatMap(({ p, g }) => (flip ? [1, -1] : [1]).map((k) => ({ p: k > 0 ? p : p.map(([a, b]) => [-a, b]).reverse(), n: unit(normal(g[0] * k, g[1])) }))), side = L.side; L.side = (s) => { const map = side(s); map.faces = faces(F.side, (a, b) => [s, -b, -a]); return map; };
    L.top.faces = faces(F.top, (a, b) => [-a, 1, -b], true); L.front.faces = faces(F.front, (a, b) => [a, b, -1], true); L.rear.faces = faces(F.rear, (a, b) => [a, b, 1], true);
  }
  return { c, wide, lid, hw, ax, r, A, L, U: maps(up, mid, y0 + 0.12, 0.1) };
}

const finish = (pos, nor, uv, color, m) => {
  const g = new THREE.BufferGeometry(), n = pos.length / 3, a = new Float32Array(n * 3); col.set(color); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.userData.m = m; return g;
};
/** Кладе трикутник так, щоб він дивився в бік нормалей (або навпаки, коли flip). */
function tri(pos, nor, uv, A, B, C, flip, ua = [0, 0], ub = [0, 0], uc = [0, 0]) {
  const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2], d = (uy * vz - uz * vy) * (A[3] + B[3] + C[3]) + (uz * vx - ux * vz) * (A[4] + B[4] + C[4]) + (ux * vy - uy * vx) * (A[5] + B[5] + C[5]), k = flip ? -1 : 1, list = (d < 0) !== flip ? [[A, ua], [C, uc], [B, ub]] : [[A, ua], [B, ub], [C, uc]];
  for (const [q, u] of list) { pos.push(q[0], q[1], q[2]); nor.push(q[3] * k, q[4] * k, q[5] * k); uv.push(u[0], u[1]); }
}
/** Рівна сітка між нижнім і верхнім краєм замість контуру: на довгих бортах трикутники не витягуються. cols: [a, низ, верх]; вище mid рядки спільні для всіх стовпчиків. */
export function grid(cols, mid, shift = () => 0) {
  const lowR = 3, topR = 8, R = lowR + topR + 1, pts = cols.flatMap(([a, lo, hi], i) => Array.from({ length: R }, (_, j) => { const y = j < lowR ? mix(lo, mid, j / lowR) : mix(mid, hi, (j - lowR) / topR); return [a + shift(i, y), y]; })), tris = [];
  for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = a + R; if ((i + j) % 2) tris.push([a, b, b + 1], [a, b + 1, a + 1]); else tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  return { pts, tris };
}
/** Панель: контур (з отворами) на площині, спроєктований через map. Дрібнішає там, де поверхня вигнута. */
export function skin(map, contour, holes = [], { color = '#fff', m = 'paint', off = 0, flip = false, tol = 0.002, edge = 0.2, turn = 0.978 } = {}) {
  const V = (l) => l.map(([a, b]) => new Vector2(a, b)), pts = contour.tris ? [...contour.pts] : [...contour, ...holes.flat()], at = pts.map(([a, b]) => map(a, b)), mids = new Map();
  let T = contour.tris ?? ShapeUtils.triangulateShape(V(contour), holes.map(V));
  if (map.faces && !off && !flip) { // рубаний кузов: ріжемо контур по гранях, кожна з них рівна й має одну нормаль
    const pos = [], nor = [], uv = [], memo = new Map(), lift = (u) => { const key = `${u[0].toFixed(5)},${u[1].toFixed(5)}`; let q = memo.get(key); if (!q) memo.set(key, q = map(...u)); return q; };
    for (const t of T) for (const { p, n } of map.faces) {
      let poly = t.map((i) => pts[i]); if (Math.max(...poly.map((q) => q[0])) < Math.min(...p.map((q) => q[0])) || Math.min(...poly.map((q) => q[0])) > Math.max(...p.map((q) => q[0]))) continue;
      for (let i = 0; i < 3 && poly.length; i++) { const A = p[i], B = p[(i + 1) % 3], d = poly.map(([a, b]) => edgeAt(A, B, a, b)); poly = poly.flatMap((q, k) => { const j = (k + 1) % poly.length, o = d[k] <= 1e-6 ? [q] : []; if ((d[k] <= 1e-6) !== (d[j] <= 1e-6)) { const u = d[k] / (d[k] - d[j]), e = poly[j]; o.push([mix(q[0], e[0], u), mix(q[1], e[1], u)]); } return o; }); }
      if (poly.length < 3) continue; const P = poly.map((u) => { const q = lift(u); return [q[0], q[1], q[2], ...n]; }); for (let i = 1; i < P.length - 1; i++) { const [A, B, C] = [poly[0], poly[i], poly[i + 1]]; if (Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) > 1e-8) tri(pos, nor, uv, P[0], P[i], P[i + 1], false, A, B, C); }
    }
    return finish(pos, nor, uv, color, m);
  }
  const half = (i, j) => { // номер середини ребра або -1, якщо ділити не треба
    const key = i < j ? i * 4e6 + j : j * 4e6 + i, old = mids.get(key); if (old !== undefined) return old;
    const P = at[i], Q = at[j], len = Math.hypot(P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]); let q = -1;
    if (len > 0.011) { const u = [(pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2], M = map(...u), dev = Math.hypot(M[0] - (P[0] + Q[0]) / 2, M[1] - (P[1] + Q[1]) / 2, M[2] - (P[2] + Q[2]) / 2); if (len > edge || dev > tol || (len > 0.03 && P[3] * Q[3] + P[4] * Q[4] + P[5] * Q[5] < turn)) { q = pts.length; pts.push(u); at.push(M); } }
    mids.set(key, q); return q;
  };
  for (let k = 0, more = true; more && k < 9; k++) {
    more = false; const next = [];
    for (const [a, b, c] of T) {
      const x = half(a, b), y = half(b, c), z = half(c, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) { next.push([a, b, c]); continue; } more = true;
      if (n === 3) next.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
      else if (n === 1) { if (x >= 0) next.push([a, x, c], [x, b, c]); else if (y >= 0) next.push([b, y, a], [y, c, a]); else next.push([c, z, b], [z, a, b]); }
      else if (x < 0) next.push([c, z, y], [z, a, b], [z, b, y]); else if (y < 0) next.push([a, x, z], [x, b, c], [x, c, z]); else next.push([b, y, x], [y, c, a], [y, a, x]);
    }
    T = next;
  }
  const P = at.map((q) => [q[0] + q[3] * off, q[1] + q[4] * off, q[2] + q[5] * off, q[3], q[4], q[5]]), pos = [], nor = [], uv = [];
  for (const [a, b, c] of T) tri(pos, nor, uv, P[a], P[b], P[c], flip, pts[a], pts[b], pts[c]); return finish(pos, nor, uv, color, m);
}
/** Точки ламаної на поверхні через кожні step метрів. */
export function trace(map, line, { step = 0.07, closed = false, off = 0 } = {}) {
  const out = [], L = closed ? [...line, line[0]] : line;
  for (let i = 0; i < L.length - 1; i++) { const [a, b] = [L[i], L[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push(map(mix(a[0], b[0], k / n), mix(a[1], b[1], k / n))); }
  if (!closed) out.push(map(...L.at(-1))); return off ? out.map((q) => [q[0] + q[3] * off, q[1] + q[4] * off, q[2] + q[5] * off, q[3], q[4], q[5]]) : out;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Опукла стрічка вздовж точок поверхні: молдинг, ущільнювач, шов. */
export function bead(line, w, h, color, m = 'matte', { closed = false, segs = 4 } = {}) {
  const n = line.length, rows = line.map((q, i) => {
    const a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], N = [q[3], q[4], q[5]], s = unit(cross(N, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]));
    return Array.from({ length: segs + 1 }, (_, k) => { const e = Math.PI * k / segs, x = Math.cos(e), y = Math.sin(e), v = unit([s[0] * x * h + N[0] * (y * w / 2 + 1e-5), s[1] * x * h + N[1] * (y * w / 2 + 1e-5), s[2] * x * h + N[2] * (y * w / 2 + 1e-5)]); return [q[0] + s[0] * x * w / 2 + N[0] * (y * h + 0.0004), q[1] + s[1] * x * w / 2 + N[1] * (y * h + 0.0004), q[2] + s[2] * x * w / 2 + N[2] * (y * h + 0.0004), ...v]; });
  }), pos = [], nor = [], uv = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = rows[i], b = rows[(i + 1) % n]; for (let k = 0; k < segs; k++) { tri(pos, nor, uv, a[k], a[k + 1], b[k], false); tri(pos, nor, uv, a[k + 1], b[k + 1], b[k], false); } }
  return finish(pos, nor, uv, color, m);
}
/** Стінка між двома глибинами вздовж контуру; видно з обох боків. */
export function wall(line, from, to, color, m = 'matte', closed = true) {
  const pos = [], nor = [], uv = [], n = line.length, P = (q, o, N) => [q[0] + q[3] * o, q[1] + q[4] * o, q[2] + q[5] * o, ...N];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = line[i], b = line[(i + 1) % n], N = unit(cross([a[3], a[4], a[5]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), q = [P(a, from, N), P(b, from, N), P(b, to, N), P(a, to, N)]; for (const f of [false, true]) { tri(pos, nor, uv, q[0], q[1], q[2], f); tri(pos, nor, uv, q[0], q[2], q[3], f); } }
  return finish(pos, nor, uv, color, m);
}
/** Поверхня через ряди точок із нормалями: лице там, куди вони дивляться. Борт кузова пікапа: від внутрішньої стінки до зовнішньої. */
export function loft(rows, color = '#fff', m = 'paint') {
  const pos = [], nor = [], uv = [], R = rows[0].length;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < R - 1; j++) { const [a, b, c, d] = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]]; tri(pos, nor, uv, a, b, c, false); tri(pos, nor, uv, a, c, d, false); }
  return finish(pos, nor, uv, color, m);
}
/** Протягує переріз [[назовні, угору]] уздовж горизонтального шляху [x, z, nx, nz]: бампер, підніжка. */
export function sweep(path, y, sec, color, m = 'metal') {
  const pos = [], nor = [], uv = [], ring = path.map(([x, z, nx, nz]) => sec.map(([o, h]) => [x + nx * o, y + h, z + nz * o])), mo = sec.reduce((s, q) => s + q[0], 0) / sec.length, mh = sec.reduce((s, q) => s + q[1], 0) / sec.length, k = sec.length;
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < k; j++) { const j1 = (j + 1) % k, e = path[i], N = [(sec[j][0] + sec[j1][0]) / 2 - mo, (sec[j][1] + sec[j1][1]) / 2 - mh], D = [e[2] * N[0], N[1], e[3] * N[0]], q = [ring[i][j], ring[i][j1], ring[i + 1][j1], ring[i + 1][j]].map((v) => [...v, ...D]); tri(pos, nor, uv, q[0], q[1], q[2], false); tri(pos, nor, uv, q[0], q[2], q[3], false); }
  for (const [e, d] of [[0, -1], [ring.length - 1, 1]]) { const a = path[e === 0 ? 0 : e - 1], b = path[e === 0 ? 1 : e], N = [(b[0] - a[0]) * d, 0, (b[1] - a[1]) * d]; for (const t of ShapeUtils.triangulateShape(sec.map(([o, h]) => new Vector2(o, h)), [])) tri(pos, nor, uv, ...t.map((i) => [...ring[e][i], ...N]), false); }
  const g = finish(pos, nor, uv, color, m), q = toCreasedNormals(g, 0.7); q.userData = g.userData; return q;
}
/** Заокруглює кути ламаної; третє число в точці це власний радіус. */
export const round = (pts, r = 0.03, n = 4) => pts.flatMap((p, i) => {
  const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], R = p[2] ?? r; if (!R) return [[p[0], p[1]]];
  const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ka = Math.min(0.48, R / la), kb = Math.min(0.48, R / lb), A = [mix(p[0], a[0], ka), mix(p[1], a[1], ka)], B = [mix(p[0], b[0], kb), mix(p[1], b[1], kb)];
  return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, u = 1 - t; return [u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]; });
});
export const oval = (x, y, w, h, n = 24, p = 2) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [x + Math.sign(c) * Math.abs(c) ** (2 / p) * w / 2, y + Math.sign(s) * Math.abs(s) ** (2 / p) * h / 2]; });
export const rect = (x, y, w, h, r = 0.02) => round([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], r);
