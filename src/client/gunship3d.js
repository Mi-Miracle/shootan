import * as THREE from 'three';
import { GUNSHIP, ROCKETS } from '../sim/config.js';
import { SALON } from '../sim/salon.js';
import { POD } from '../sim/rockets.js';
import { MATS, P, ball, box, cap, cyl, merge, mergeGeometries, profile, torus } from './parts.js';
import { assemble, dashPlate, once, tube } from './heli3d.js';

/*
 * Бойовий гелікоптер «Ґедзь»: модель власника гри (сторінка «3D Вертоліт»), перенесена в гру. Політ рахує sim/heli.js, ракети sim/rockets.js, місця й салон sim/salon.js: габарити мають збігатися.
 * Форму задано в осях самої моделі: перед до +z, тому готову сітку обертає spun(). Корпус: перерізи KEYS, спереду дуги еліпсів, щоб ніс був круглий; зони скла, дверей і вікон cellClass, їхні межі лягають точно на лінії сітки.
 * Камуфляж, шви листів і заклепки це текстура з вертольотом по розгортці (skin), решта деталей фарбується по вершинах, як усе в грі.
 */
const H = Math.PI / 2, DEG = Math.PI / 180, S2 = [-1, 1], V = (...a) => new THREE.Vector3(...a), DK = '#222628', AL = '#a6afb4', FR = '#41463f', GUN = '#2a2d2b', CLOTH = '#5b6240', SEAT = '#3f4a35';
export const FLOOR = 1.1, MAST = [0, 4.18, -0.05], TAIL = [-0.24, 4.18, 7.5], PANELS = [[-0.42, 1.8, -3.97], [0.42, 1.8, -3.97]], RUN = 1.35;
/** Камуфляж: п'ять барв плям на кожну машину. */
export const CAMO = [[[76, 88, 58], [55, 66, 43], [108, 97, 67], [36, 41, 33], [90, 81, 56]], [[134, 118, 84], [110, 94, 64], [158, 142, 106], [82, 70, 50], [122, 108, 78]], [[84, 94, 98], [62, 72, 78], [112, 120, 120], [42, 48, 54], [96, 104, 104]], [[48, 54, 44], [36, 42, 36], [62, 62, 48], [26, 30, 28], [54, 56, 44]], [[132, 134, 128], [96, 102, 98], [160, 160, 152], [62, 68, 66], [118, 118, 110]]];

// ---------- форма ----------
/** Перерізи [z, пів ширини, пів висоти, середина, степінь суперкруга]. */
const KEYS = [[-7.52, 0, 0, 2.58, 2], [-7.4, 0.2, 0.22, 2.58, 2], [-6.4, 0.28, 0.3, 2.52, 2], [-4.6, 0.44, 0.46, 2.38, 2.1], [-3.2, 0.74, 0.72, 2.18, 2.4], [-2.2, 1.08, 1.04, 2.04, 2.8], [-0.9, 1.26, 1.2, 2.02, 3.1], [0.8, 1.28, 1.22, 2.04, 3.2], [2.4, 1.24, 1.18, 2, 3.1], [3.6, 1.13, 0.99, 1.82, 2.8], [4.4, 0.9, 0.74, 1.62, 2.5], [5, 0.5, 0.42, 1.52, 2.2], [5.3, 0, 0, 1.49, 2]];
function monotone(xs, ys) {
  const n = xs.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i])); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; };
}
const ZS = KEYS.map((k) => k[0]), [RX, RY, CY, PW] = [1, 2, 3, 4].map((i) => monotone(ZS, KEYS.map((k) => k[i])));
const NOSE = 3.6, TIP = 5.3, fit = (f) => { const v = f(NOSE), D = TIP - NOSE, k = -(f(NOSE + 0.01) - f(NOSE - 0.01)) / 0.02 * D / v, u = k / (1 - k), L = D / (1 - u); return { z0: NOSE - u * L, L, R: v / Math.sqrt(1 - u * u) }; }, AX = fit(RX), AY = fit(RY), arc = (A, z) => A.R * Math.sqrt(Math.max(0, 1 - ((z - A.z0) / A.L) ** 2));
const sec = (z) => (z > NOSE ? { rx: arc(AX, z), ry: arc(AY, z), cy: CY(z), p: PW(z) } : { rx: Math.max(0, RX(z)), ry: Math.max(0, RY(z)), cy: CY(z), p: PW(z) });
/** Точка обшивки: кут 0 правий борт моделі (+x), 90 верх. */
const surf = (z, deg) => { const s = sec(z), c = Math.cos(deg * DEG), n = Math.sin(deg * DEG), e = 2 / s.p; return V(Math.sign(c) * Math.abs(c) ** e * s.rx, Math.sign(n) * Math.abs(n) ** e * s.ry + s.cy, z); };
const normal = (z, a) => { const p = surf(z, a), n = surf(z, a + 0.5).sub(p).cross(surf(z + 0.01, a).sub(p)).normalize(); return n.dot(p.clone().sub(V(0, sec(z).cy, z))) < 0 ? n.negate() : n; };
const SKIN = 0.035, side = (rx, ry, s, y) => { const t = Math.abs((y - s.cy) / ry); return t >= 1 ? 0 : rx * (1 - t ** s.p) ** (1 / s.p); };
/** Пів ширини салону й корпусу зовні на висоті y; стеля; низ корпусу. */
export const innerAt = (z, y) => { const s = sec(z); return s.ry > SKIN ? side(s.rx - SKIN, s.ry - SKIN, s, y) : 0; };
const outerAt = (z, y) => { const s = sec(z); return side(s.rx, s.ry, s, y); }, ceilAt = (z) => { const s = sec(z); return s.cy + s.ry - SKIN; }, belly = (z, x = 0) => { const s = sec(z); return s.cy - s.ry * (1 - Math.min(1, Math.abs(x / s.rx)) ** s.p) ** (1 / s.p); };

// ---------- зони обшивки ----------
const mir = (a) => 180 - a, inR = (z, a, z0, z1, a0, a1) => z > z0 && z < z1 && a > a0 && a < a1, Z = { canF: 5.13, canB: 2.75, roofF: 3.55, chinF: 5, chinB: 3.75, doorF: 2.15, doorB: 0.35, dwF: 1.85, dwB: 0.65, cwF: -1.15, cwB: -2.05, in: -2.3 }, A = { can0: -12, roof0: 62, chin0: -45, chin1: -16, door0: -50, door1: 38, w0: 8, w1: 32 };
function zone(z, a) {
  if (z > 5.21) return 'nose'; if (inR(z, a, Z.canB, Z.canF, A.can0, mir(A.can0)) && !inR(z, a, Z.canB, Z.roofF, A.roof0, mir(A.roof0))) return 'glass'; if (inR(z, a, Z.chinB, Z.chinF, A.chin0, A.chin1) || inR(z, a, Z.chinB, Z.chinF, mir(A.chin1), mir(A.chin0))) return 'glass';
  if (inR(z, a, Z.doorB, Z.doorF, A.door0, A.door1)) return inR(z, a, Z.dwB, Z.dwF, A.w0, A.w1) ? 'dLw' : 'dL'; if (inR(z, a, Z.doorB, Z.doorF, mir(A.door1), mir(A.door0))) return inR(z, a, Z.dwB, Z.dwF, mir(A.w1), mir(A.w0)) ? 'dRw' : 'dR'; // dL: лівий борт у грі
  return inR(z, a, Z.cwB, Z.cwF, A.w0, A.w1) || inR(z, a, Z.cwB, Z.cwF, mir(A.w1), mir(A.w0)) ? 'glass' : 'hull';
}
const lines = (from, to, step, must, tol) => { const l = []; for (let v = from; v <= to + 1e-6; v += step) if (must.every((m) => Math.abs(m - v) > tol)) l.push(v); return [...new Set([...l, ...must])].sort((a, b) => a - b); };
const mesh0 = () => once('gs-net', () => {
  const zs = lines(-7.52, 5.3, 0.095, [-7.52, 5.3, ...Object.values(Z)], 0.035).reverse(), q = [A.can0, A.roof0, A.chin0, A.chin1, A.door0, A.door1, A.w0, A.w1], as = lines(-90, 270, 4.5, [-90, 270, ...q, ...q.map(mir)], 1.4), at = zs.map((z) => as.map((a) => surf(z, a))), nr = zs.map((z, i) => as.map((a) => (!i ? V(0, 0, 1) : i === zs.length - 1 ? V(0, 0, -1) : normal(z, a))));
  return { zs, as, at, nr, cls: zs.slice(1).map((z, i) => as.slice(1).map((a, j) => zone((z + zs[i]) / 2, (a + as[j]) / 2))) };
});
/** Сітка з клітинок, які пройшли pred: off зсув уздовж нормалі, flip обличчям усередину. */
function sheet(pred, off = 0, flip = false) {
  const { zs, as, at, nr, cls } = mesh0(), p = [], n = [], uv = [], put = (i, j) => { const a = at[i][j], m = nr[i][j], s = flip ? -1 : 1; p.push(a.x + m.x * off, a.y + m.y * off, a.z + m.z * off); n.push(m.x * s, m.y * s, m.z * s); uv.push((5.3 - zs[i]) / 4, (as[j] + 90) / 225); };
  cls.forEach((row, i) => row.forEach((c, j) => { if (!pred(c, zs[i])) return; const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; for (const k of flip ? [0, 3, 1, 1, 3, 2] : [0, 1, 3, 1, 2, 3]) put(...q[k]); }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
/** Торці прорізів: стрічка між зовнішньою й внутрішньою обшивкою, видна з обох боків. */
function rims(pred) {
  const { at, nr, cls } = mesh0(), p = [], N = cls[0].length, has = (i, j) => i >= 0 && i < cls.length && pred(cls[i][(j + N) % N]), wall = (a, b) => { const q = [a, b].map(([i, j]) => at[i][j]), r = [a, b].map(([i, j]) => at[i][j].clone().addScaledVector(nr[i][j], -SKIN)), l = [q[0], q[1], r[1], q[0], r[1], r[0]]; for (const v of [...l, ...l.reverse()]) p.push(v.x, v.y, v.z); };
  cls.forEach((row, i) => row.forEach((_, j) => { if (!has(i, j)) return; if (i && !has(i - 1, j)) wall([i, j], [i, j + 1]); if (i < cls.length - 1 && !has(i + 1, j)) wall([i + 1, j], [i + 1, j + 1]); if (!has(i, j - 1)) wall([i, j], [i + 1, j]); if (!has(i, j + 1)) wall([i, j + 1], [i + 1, j + 1]); }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
/** Рейка, що лежить по обшивці. */
const bead = (pts, r, c, out = 0.006, m = 'metal') => P(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([z, a]) => surf(z, a).addScaledVector(normal(z, a), out)), false, 'centripetal'), Math.max(8, pts.length), r, 6), c), alongZ = (a, z0, z1, n = 22) => Array.from({ length: n + 1 }, (_, k) => [z0 + (z1 - z0) * k / n, a]), alongA = (z, a0, a1, n = 26) => Array.from({ length: n + 1 }, (_, k) => [z, a0 + (a1 - a0) * k / n]);
const hoop = (z0, z1, a0, a1, r, c) => [bead(alongZ(a0, z0, z1), r, c), bead(alongZ(a1, z0, z1), r, c), bead(alongA(z0, a0, a1), r, c), bead(alongA(z1, a0, a1), r, c)];
const both = (f) => S2.flatMap((s) => f(s, s > 0 ? (a) => a : mir)), frameOf = (z0, z1, a0, a1, r, c, s) => (s > 0 ? hoop(z0, z1, a0, a1, r, c) : hoop(z0, z1, mir(a1), mir(a0), r, c));
/** Модель дивиться вперед уздовж +z, гра вздовж -z. */
const spun = (l) => l.map((g) => g.rotateY(Math.PI));

// ---------- камуфляж ----------
const rnd = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041); n = (n ^ (n >>> 13)) >>> 0; n = Math.imul(n, 1274126177) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
/** Шум, що повторюється без шва: ціла карта w на h, px на py клітин. */
function noise(w, h, px, py, oct, seed) {
  const out = new Float32Array(w * h); for (let o = 0, amp = 0.5; o < oct; o++, amp /= 2) {
    const nx = px << o, ny = py << o, L = new Float32Array(nx * ny); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) L[y * nx + x] = rnd(x, y, seed + o * 97);
    for (let y = 0; y < h; y++) { const fy = y / h * ny, y0 = Math.floor(fy), ty = fy - y0, v = ty * ty * (3 - 2 * ty), A0 = y0 * nx, B0 = (y0 + 1) % ny * nx; for (let x = 0; x < w; x++) { const fx = x / w * nx, x0 = Math.floor(fx), tx = fx - x0, u = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % nx, a = L[A0 + x0], b = L[A0 + x1], c = L[B0 + x0], d = L[B0 + x1]; out[y * w + x] += amp * (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v); } }
  } return out;
}
const TW = 1024, TH = 512, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const grain = () => once('gs-grain', () => {
  const big = noise(TW, TH, 8, 6, 4, 42), fine = noise(TW, TH, 64, 32, 3, 911), seam = new Uint8Array(TW * TH), bump = new Float32Array(TW * TH), PX = 128, PY = 96; for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const i = y * TW + x, mx = x % PX, my = y % PY, s = Math.min(mx, PX - mx) < 1.6 || Math.min(my, PY - my) < 1.6, rv = ((mx === 6 || mx === PX - 6) && y % 16 === 0) || ((my === 6 || my === PY - 6) && x % 16 === 0); seam[i] = s ? 1 : 0; bump[i] = s ? 0.1 : rv ? 0.95 : 0.55 + (fine[i] - 0.5) * 0.12; }
  const nc = canvas(TW, TH), rc = canvas(TW, TH), ng = nc.getContext('2d'), rg = rc.getContext('2d'), N = ng.createImageData(TW, TH), R = rg.createImageData(TW, TH); for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const o = (y * TW + x) * 4, dx = (bump[y * TW + (x + 1) % TW] - bump[y * TW + (x + TW - 1) % TW]) * 2.4, dy = (bump[(y + 1) % TH * TW + x] - bump[(y + TH - 1) % TH * TW + x]) * 2.4, l = 1 / Math.sqrt(dx * dx + dy * dy + 1); N.data.set([(0.5 - dx * l / 2) * 255, (0.5 - dy * l / 2) * 255, (l / 2 + 0.5) * 255, 255], o); const r = 195 + (fine[o / 4] - 0.5) * 60; R.data.set([r, r, r, 255], o); }
  ng.putImageData(N, 0, 0); rg.putImageData(R, 0, 0); return { big, fine, seam, maps: [nc, rc].map((c) => wrap(new THREE.CanvasTexture(c))) };
});
const wrap = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
const skin = (tone) => once('gs-skin' + tone, () => {
  const { big, fine, seam, maps } = grain(), c = canvas(TW, TH), g = c.getContext('2d'), I = g.createImageData(TW, TH); for (let i = 0; i < TW * TH; i++) { const q = CAMO[tone][Math.min(4, Math.floor(big[i] * 5.75))], k = (0.86 + 0.28 * fine[i]) * (seam[i] ? 0.5 : 1); I.data.set([q[0] * k, q[1] * k, q[2] * k, 255], i * 4); } g.putImageData(I, 0, 0); const map = wrap(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, normalMap: maps[0], roughnessMap: maps[1], normalScale: new THREE.Vector2(0.9, 0.9), metalness: 0.16, roughness: 0.95, side: THREE.DoubleSide });
});
/** Зшиває камуфльовані шматки в одну сітку з розгорткою. */
function patch(l) { const g = mergeGeometries(l.map((q) => { const o = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k); const c = new Float32Array(o.attributes.position.count * 3).fill(1); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); return o.rotateY(Math.PI); })); g.clearGroups(); g.addGroup(0, g.attributes.position.count, 0); g.userData.seams = true; return g; }

// ---------- деталі ----------
/** Крісло: лицем до +z моделі або вздовж борту. */
function chair(x, z, turn, w, back, c) {
  const s = Math.sin(turn), q = Math.cos(turn), at = (a, y, b) => [x + a * q + b * s, FLOOR + y, z - a * s + b * q], legs = [[-w / 2 + 0.03, 0.17], [w / 2 - 0.03, 0.17], [-w / 2 + 0.03, -0.17], [w / 2 - 0.03, -0.17]];
  const pad = box(w, back, 0.09, 0.035).rotateX(-0.12).rotateY(turn), pan = box(w, 0.09, 0.46, 0.035).rotateY(turn); return [P('matte', pan, c, at(0, 0.42, 0)), P('matte', pad, c, at(0, 0.44 + back / 2, -0.21)), P('matte', box(w * 0.55, 0.16, 0.08, 0.03).rotateX(-0.12).rotateY(turn), c, at(0, 0.52 + back, -0.25)), ...legs.map(([a, b]) => P('metal', box(0.035, 0.4, 0.035, 0.006), DK, at(a, 0.2, b))), ...S2.map((k) => P('matte', box(0.045, back * 0.86, 0.012, 0.004).rotateX(-0.12).rotateY(turn), '#6a6f58', at(k * 0.12, 0.45 + back / 2, -0.155)))];
}
/** Притискає низ капота до обшивки, щоб він не стирчав у салон. */
function hug(g) { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const s = sec(p.getZ(k)), x = Math.abs(p.getX(k)); if (x >= s.rx) continue; const top = s.cy + s.ry * (1 - (x / s.rx) ** s.p) ** (1 / s.p) - SKIN * 0.5; if (p.getY(k) < top) p.setY(k, top); } g.computeVertexNormals(); return g; }
function fin(pts, depth) { const g = profile(pts, depth + 0.08, 0.04), p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let k = 0; k < p.count; k++) { uv[k * 2] = p.getZ(k) * 0.25; uv[k * 2 + 1] = p.getY(k) * 0.24; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
const wheel = (x, y, z, r, w) => [P('matte', torus(r - w * 0.42, w * 0.46, 30), '#181918', [x, y, z], [0, H, 0]), P('metal', cyl(r * 0.58, r * 0.58, w * 0.8, 24), AL, [x, y, z], [0, 0, H]), P('metal', cyl(r * 0.2, r * 0.2, w * 0.9, 14), DK, [x, y, z], [0, 0, H])];
const WING = { z: -POD.z, y: 1.6, tip: 1.92 };
function camo() { // усе, що в камуфляжі, крім дверей
  const l = [sheet((c) => c === 'hull'), hug(new THREE.SphereGeometry(0.86, 32, 20).scale(1.05, 0.62, 1.8).translate(0, 3.16, 0.05)), ...S2.map((s) => hug(new THREE.CylinderGeometry(0.32, 0.36, 2.35, 26, 8).rotateX(H).translate(s * 0.78, 3.5, 0.12))), fin([[-6.25, 2.62], [-7.15, 4.72], [-7.78, 4.78], [-7.62, 2.45], [-7.2, 2.35]], 0.14), box(2.7, 0.08, 0.52, 0.03).translate(0, 2.55, -6.9), ...S2.map((s) => box(0.05, 0.36, 0.5, 0.02).translate(s * 1.36, 2.55, -6.92))];
  for (const s of S2) { const x0 = outerAt(WING.z, WING.y) - 0.06, n = WING.tip - x0; l.push(box(n, 0.07, 0.62, 0.025).rotateZ(-s * 0.06).translate(s * (x0 + n / 2), WING.y, WING.z)); } return patch(l);
}
function details() {
  const l = [P('matte', sheet((c) => c === 'nose'), '#2e332d'), P('matte', sheet((c, z) => (c === 'hull' || c === 'nose') && z > Z.in - 0.05, -SKIN, true), '#5d6656'), P('metal', rims((c) => c === 'hull' || c === 'nose'), '#2c312b')], rod = (a, b, r, c = DK, r2 = r) => tube('metal', a, b, r, c, r2, 12);
  // Рамки скла: кабіна, нижні вікна під ногами, вікна салону, ущільнювач дверей, рейки
  const F = 0.024; l.push(bead(alongZ(A.can0, Z.canB, Z.canF), F, FR), bead(alongZ(mir(A.can0), Z.canB, Z.canF), F, FR), bead(alongA(Z.canF - 0.001, A.can0, mir(A.can0), 50), F, FR), bead(alongA(Z.roofF, A.can0, mir(A.can0), 54), F, FR), bead(alongZ(90, Z.roofF, Z.canF), F * 0.9, FR), ...both((s, m) => [bead(alongA(Z.canB, m(A.can0), m(A.roof0)), F, FR), bead(alongZ(m(A.roof0), Z.canB, Z.roofF), F, FR), bead(alongZ(m(22), Z.roofF, Z.canF), F * 0.9, FR), bead(alongZ(m(28), Z.canB, Z.roofF, 10), F * 0.8, FR), ...frameOf(Z.chinB, Z.chinF, A.chin0, A.chin1, 0.018, FR, s), ...frameOf(Z.cwB, Z.cwF, A.w0, A.w1, 0.02, FR, s), ...frameOf(Z.doorB, Z.doorF, A.door0, A.door1, 0.012, DK, s), ...[A.door1 + 3, A.door0 - 3].map((a) => bead(alongZ(m(a), Z.doorB - RUN - 0.05, Z.doorF + 0.05, 18), 0.022, DK, 0.02))]));
  // Салон: підлога, задня перегородка, лампи, крісла
  const edge = []; for (let z = Z.in; z <= 4.56; z += 0.08) { const w = innerAt(z, FLOOR) - 0.005; if (w > 0.02) edge.push([w, z]); } const fl = new THREE.Shape([...edge.map(([x, z]) => new THREE.Vector2(x, -z)), ...edge.reverse().map(([x, z]) => new THREE.Vector2(-x, -z))]); l.push(P('matte', new THREE.ExtrudeGeometry(fl, { depth: 0.03, bevelEnabled: false }).rotateX(-H).translate(0, FLOOR - 0.03, 0), '#3a3e38'), ...Array.from({ length: 9 }, (_, i) => P('metal', box(1.5, 0.006, 0.02, 0.002), '#565c52', [0, FLOOR + 0.003, -1.9 + i * 0.5])));
  const wall = new THREE.Shape(Array.from({ length: 72 }, (_, i) => { const s = sec(Z.in), a = i / 72 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), e = 2 / s.p; return new THREE.Vector2(Math.sign(c) * Math.abs(c) ** e * (s.rx - SKIN * 0.5), Math.sign(n) * Math.abs(n) ** e * (s.ry - SKIN * 0.5) + s.cy); })); l.push(P('matte', new THREE.ExtrudeGeometry(wall, { depth: 0.02, bevelEnabled: false }).translate(0, 0, Z.in - 0.02), '#545c4d'), P('matte', box(0.24, 0.16, 0.05, 0.02), '#a33a2a', [0, FLOOR + 0.9, Z.in + 0.03]), P('label', box(0.1, 0.03, 0.01), '#e9e6da', [0, FLOOR + 0.9, Z.in + 0.06]));
  for (const z of [-1.8, -0.9, 0, 0.9, 1.8]) l.push(P('metal', box(0.46, 0.02, 0.2, 0.006), DK, [0, ceilAt(z) - 0.008, z]), P('glow', box(0.4, 0.02, 0.14, 0.006), '#8d846a', [0, ceilAt(z) - 0.02, z]));
  for (const z of [-1.95, -1.35, -0.75, -0.15]) for (const s of S2) l.push(...chair(s * (Math.min(innerAt(z, FLOOR + 0.9), innerAt(z, FLOOR + 0.42)) - 0.32), z, -s * H, 0.5, 0.56, SEAT)); for (const s of S2) l.push(...chair(s * 0.43, 3.05, 0, 0.5, 0.8, '#3a332c'), ...S2.map((k) => P('metal', box(0.085, 0.13, 0.014, 0.005), DK, [s * 0.43 + k * 0.11, FLOOR + 0.13, 3.98], [0.5, 0, 0])));
  // Стояк між кріслами: рації, тумблери; корпус дошки, верхній пульт
  l.push(P('matte', box(0.2, 0.18, 0.8, 0.02), '#15181a', [0, FLOOR + 0.09, 3.45]), ...[0, 1].flatMap((i) => [P('matte', box(0.17, 0.014, 0.13, 0.004), '#17191a', [0, FLOOR + 0.187, 3.62 + i * 0.16]), P('glow', box(0.07, 0.004, 0.026), i ? '#3c6a44' : '#7a5a24', [-0.03, FLOOR + 0.196, 3.6 + i * 0.16]), ...[-0.06, 0.06].map((x) => P('metal', cyl(0.011, 0.013, 0.02, 14), '#0f1011', [x, FLOOR + 0.2, 3.65 + i * 0.16]))]), ...Array.from({ length: 10 }, (_, i) => { const x = -0.064 + (i % 5) * 0.032, z = 3.18 + Math.floor(i / 5) * 0.06; return [P('metal', cyl(0.007, 0.007, 0.006, 8), AL, [x, FLOOR + 0.183, z]), P('metal', cyl(0.0025, 0.004, 0.022, 8), i === 4 ? '#a8342a' : '#c5c9ca', [x, FLOOR + 0.195, z], [i % 3 ? 0.45 : -0.45, 0, 0])]; }).flat());
  const w = Math.min(innerAt(4.14, 2.02), innerAt(4.14, 1.57)) - 0.04; l.push(P('matte', box(w * 2, 0.44, 0.1, 0.02), '#26282a', [0, 1.79, 4.1], [0.32, 0, 0]), P('matte', box(w * 2 - 0.04, 0.016, 0.16, 0.006), '#131516', [0, 2.035, 3.99], [-0.06, 0, 0]), P('matte', box(0.24, 0.47, 0.22, 0.02), '#15181a', [0, FLOOR + 0.235, 4.16]), P('matte', box(0.5, 0.1, 0.6, 0.02), '#15181a', [0, Math.min(ceilAt(2.85), ceilAt(3.45)) - 0.04, 3.15]));
  const yo = Math.min(ceilAt(2.85), ceilAt(3.45)) - 0.095; for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) l.push(P('metal', box(0.034, 0.008, 0.06, 0.003), '#4b5156', [-0.196 + i * 0.056, yo, 2.95 + r * 0.13]), P((i + r) % 3 ? 'metal' : 'glow', box(0.014, 0.014, 0.022, 0.003), (i + r) % 3 ? '#c9ced2' : '#b0602a', [-0.196 + i * 0.056, yo - 0.005, 2.95 + r * 0.13]));
  // Двигуни: забірники, конуси, вихлопи, решітки; щогла
  for (const s of S2) l.push(P('metal', torus(0.29, 0.045, 28), AL, [s * 0.78, 3.5, 1.3]), P('matte', cyl(0.29, 0.29, 0.01, 28), '#0b0c0c', [s * 0.78, 3.5, 1.292], [H, 0, 0]), P('metal', cyl(0.004, 0.13, 0.34, 18), AL, [s * 0.78, 3.5, 1.44], [H, 0, 0]), ...Array.from({ length: 10 }, (_, i) => P('metal', box(0.15, 0.008, 0.05, 0.002), '#54595b', [s * 0.78 + Math.cos(i * 0.628) * 0.2, 3.5 + Math.sin(i * 0.628) * 0.2, 1.3], [0, 0.5, i * 0.628])), tube('metal', [s * 0.75, 3.5, -1], [s * 0.82, 3.6, -1.62], 0.26, '#3f3b36', 0.2, 24), tube('matte', [s * 0.819, 3.598, -1.61], [s * 0.821, 3.602, -1.63], 0.185, '#050505', 0.185, 22), ...Array.from({ length: 6 }, (_, i) => P('matte', box(0.03, 0.16, 0.05, 0.006), '#121312', [s * 1.118, 3.5, 0.55 - i * 0.2])));
  l.push(rod([0, 3.48, 0.05], [0, 4.16, 0.05], 0.22, AL, 0.15), P('metal', cyl(0.3, 0.33, 0.06, 32), DK, [0, 3.76, 0.05]), P('metal', cyl(0.27, 0.27, 0.03, 32), AL, [0, 3.82, 0.05]), ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2; return rod([Math.cos(a) * 0.27, 3.8, 0.05 + Math.sin(a) * 0.27], [Math.cos(a) * 0.3, 4.14, 0.05 + Math.sin(a) * 0.3], 0.014, AL); }));
  // Хвіст: жовта смуга, вал кермового гвинта, вогні, антени, трубка на носі
  { const s = sec(-5.55); l.push(P('matte', cyl(1, 1, 0.16, 44, 1, true), '#dab228', [0, s.cy, -5.55], [H, 0, 0], [s.rx + 0.007, 1, s.ry + 0.007])); } l.push(rod([0, 4.18, -7.5], [0.2, 4.18, -7.5], 0.05), P('glow', ball(0.05, 2), '#e02a22', [1.4, 2.6, -6.72]), P('glow', ball(0.05, 2), '#22c05a', [-1.4, 2.6, -6.72]), P('glow', ball(0.03, 2), '#e8e8e0', [0, 3.3, -7.78]));
  for (const s of S2) { const t = surf(-2.9, s > 0 ? 62 : 118); l.push(rod([t.x - s * 0.04, t.y - 0.05, -2.9], [t.x + s * 0.15, t.y + 1.04, -2.95], 0.026, DK, 0.012)); } l.push(rod([0, CY(5.28), 5.24], [0, CY(5.28), 5.76], 0.018, AL, 0.012));
  // Шасі: два колеса ззаду, здвоєна вилка під носом
  for (const s of S2) { const x = s * 1.2, y = 0.38, z = -1.85, hub = [s * 1.06, y, z]; l.push(...wheel(x, y, z, 0.38, 0.24), rod([s * 0.55, belly(z, 0.55) + 0.06, z + 0.05], hub, 0.05), rod([s * 0.385, belly(z - 0.55, 0.385) + 0.05, z - 0.55], hub, 0.03), rod([s * sec(z).rx * 0.9, 1.55, z], [hub[0], y + 0.05, z], 0.035, AL), P('metal', cyl(0.05, 0.05, 0.32, 12), DK, [s * 1.1, y, z], [0, 0, H])); }
  l.push(...wheel(0, 0.24, 4.05, 0.24, 0.16), rod([0, belly(3.95) + 0.06, 3.95], [0, 0.46, 4.05], 0.045), ...S2.map((s) => rod([s * 0.11, 0.48, 4.05], [s * 0.11, 0.24, 4.05], 0.025, AL)), P('metal', box(0.26, 0.05, 0.08, 0.01), DK, [0, 0.49, 4.05]), P('metal', cyl(0.03, 0.03, 0.26, 10), AL, [0, 0.24, 4.05], [0, 0, H]), rod([0, belly(3.5) + 0.05, 3.5], [0, 0.69, 3.99], 0.028), P('metal', cyl(0.09, 0.11, 0.12, 20), DK, [0, belly(4.45) - 0.01, 4.45]), P('metal', cyl(0.05, 0.06, 0.03, 18), DK, [0, belly(1) + 0.005, 1]));
  // Пілони під крильцями, рейки кулеметів на підлозі
  for (const s of S2) { l.push(P('metal', box(0.08, 0.16, 0.42, 0.012), DK, [s * POD.x, POD.y + 0.25, WING.z])); const [x, , z] = SALON.gunship.gun[s]; for (const d of [-0.05, 0.05]) l.push(P('metal', box(Math.abs(x) - IN + 0.3, 0.02, 0.025, 0.004), DK, [-s * (Math.abs(x) + IN) / 2, FLOOR + 0.01, -z + d])); }
  return [...spun(l), ...PANELS.flatMap((o) => dashPlate(o))];
}
/** Двері: стулка з вікном, рамкою і ручкою. s: бік у моделі (1 лівий у грі). */
function door(n, s) {
  const on = (c) => c === n, hand = surf(1.95, s > 0 ? 0 : 180).addScaledVector(normal(1.95, s > 0 ? 0 : 180), 0.03); return { skin: patch([sheet(on)]), leaf: merge(spun([P('matte', sheet(on, -SKIN, true), '#5d6656'), P('metal', rims(on), '#2c312b'), ...frameOf(Z.dwB, Z.dwF, A.w0, A.w1, 0.02, FR, s), P('metal', box(0.03, 0.04, 0.2, 0.008), AL, hand.toArray())])), glass: sheet((c) => c === n + 'w', -0.014).rotateY(Math.PI) };
}

// ---------- турельні кулемети ----------
const IN = 0.28, UP = SALON.gunship.gun[1][1], DOWN = FLOOR + 0.5, lerp = THREE.MathUtils.lerp;
/** Кулемет власника: ствол до -z, дві рукоятки з гашеткою, коробка зі стрічкою ближче до носа машини (n: бік у осях кулемета). */
const machine = (n) => { const Q = (m, g, c, x, y, z, r) => P(m, g, c, [z, y, -x], r), along = [-H, 0, 0]; return [
  Q('metal', box(0.065, 0.1, 0.36, 0.008), GUN, 0.02, 0, 0), Q('metal', box(0.07, 0.025, 0.2, 0.006), GUN, -0.02, 0.062, 0), Q('metal', box(0.02, 0.03, 0.05, 0.004), DK, -0.1, 0.085, 0), Q('metal', cyl(0.014, 0.014, 0.62, 16), DK, 0.5, 0.012, 0, along), Q('metal', cyl(0.009, 0.009, 0.42, 12), DK, 0.4, -0.022, 0, along), Q('metal', cyl(0.024, 0.018, 0.09, 16), DK, 0.84, 0.012, 0, along), Q('metal', box(0.012, 0.05, 0.012, 0.002), DK, 0.78, 0.045, 0), Q('metal', box(0.03, 0.06, 0.06, 0.006), GUN, 0.2, 0, 0), ...S2.map((s) => Q('metal', cyl(0.006, 0.006, 0.34, 8), DK, 0.5, -0.03, s * 0.02, along)),
  Q('metal', box(0.018, 0.018, 0.1, 0.006), DK, 0.3, 0.075, 0), ...[0.255, 0.345].map((x) => Q('metal', box(0.014, 0.05, 0.014, 0.003), DK, x, 0.05, 0)), Q('metal', box(0.08, 0.05, 0.04, 0.006), GUN, -0.18, -0.01, 0), ...S2.map((s) => Q('wood', cap(0.0145, 0.1), '#3b2a1c', -0.24, -0.02, s * 0.06)), Q('metal', box(0.14, 0.02, 0.02, 0.004), DK, -0.24, 0.05, 0), Q('metal', box(0.14, 0.02, 0.02, 0.004), DK, -0.235, -0.088, 0), Q('metal', box(0.05, 0.03, 0.03, 0.004), DK, -0.215, -0.02, 0),
  Q('matte', box(0.1, 0.15, 0.2, 0.014), CLOTH, 0.02, -0.1, n * 0.1), ...Array.from({ length: 7 }, (_, i) => Q('metal', cyl(0.006, 0.006, 0.05, 8), '#b08d3c', 0.04 - 0.003 * i, -0.03 + 0.0067 * i, n * (0.07 - 0.01 * i), [0, 0, H])), P('matte', ball(0.07, 3), CLOTH, [-n * 0.03, -0.11, -0.02], [0, 0, 0], [0.8, 1, 1.5]), P('metal', box(0.1, 0.02, 0.09, 0.005), GUN, [0, -0.06, -0.02]), ...S2.map((s) => P('metal', box(0.012, 0.1, 0.05, 0.004), GUN, [s * 0.045, -0.02, -0.02])), P('metal', cyl(0.012, 0.012, 0.11, 12), AL, [0, 0, -0.02], [0, 0, H])]; };
function turret(up, s) {
  const o = { side: s, yaw: new THREE.Group(), pitch: new THREE.Group(), slide: new THREE.Group(), base: new THREE.Group(), kick: 0, a: -s * H, b: 0, k: 0, spade: true }, mesh = (g, to) => { const q = new THREE.Mesh(g, MATS); q.castShadow = q.receiveShadow = true; to.add(q); return q; }, z = SALON.gunship.gun[s][2];
  o.base.position.z = z; up.add(o.base); mesh(once('gs-foot', () => merge([P('metal', box(0.22, 0.035, 0.2, 0.008), GUN, [0, FLOOR + 0.03, 0]), P('metal', cyl(0.045, 0.05, 0.45, 18), GUN, [0, FLOOR + 0.27, 0]), ...S2.flatMap((k) => S2.map((q) => tube('metal', [k * 0.1, FLOOR + 0.045, q * 0.07], [k * 0.03, FLOOR + 0.22, q * 0.02], 0.01, GUN))), P('metal', cyl(0.052, 0.052, 0.03, 18), DK, [0, FLOOR + 0.48, 0])])), o.base);
  o.post = mesh(once('gs-post', () => merge([P('metal', cyl(0.03, 0.03, 1, 16), AL, [0, 0.5, 0])])), o.base); o.post.position.y = FLOOR + 0.35; o.base.add(o.yaw); o.yaw.add(o.pitch); o.pitch.add(o.slide); mesh(once('gs-mg' + s, () => merge(machine(s < 0 ? 1 : -1))), o.slide); o.hold = [V(-0.06, -0.02, 0.24), V(0.06, -0.02, 0.24)]; return o;
}
/** Ставить турелі: o.arms 0..1 за r.armL, r.armR, перша половина піднімає стійку, друга висуває її в проріз. */
export function placeArms(o, r, aims, dt) {
  for (const q of o.guns) {
    const i = q.side < 0 ? 0 : 1, to = r[i ? 'armR' : 'armL'] ?? 0, k = (o.arms[i] += Math.sign(to - o.arms[i]) * Math.min(Math.abs(to - o.arms[i]), dt / SALON.gunship.arms * 1.3)), up = Math.min(1, k * 2), out = Math.max(0, k * 2 - 1), ready = k > 0.98, A = aims?.[q.side], [a, b] = ready && A ? [-q.side * H + A[0], A[1]] : [-q.side * H, ready ? -0.25 : 0], e = Math.min(1, dt * (A && ready ? 18 : 7));
    q.a += (a - q.a) * e; q.b += (b - q.b) * e; q.kick = Math.max(0, q.kick - dt * 9); q.x = lerp(IN, Math.abs(SALON.gunship.gun[q.side][0]), out); q.base.position.x = q.side * q.x; const y = lerp(DOWN, UP, up); q.post.scale.y = Math.max(0.05, y - 0.07 - FLOOR - 0.35); q.yaw.position.y = y; q.yaw.rotation.y = q.a; q.pitch.rotation.x = q.b; q.slide.position.z = q.kick * 0.03;
  }
}

// ---------- блоки ракет ----------
const HOLES = [[0, 0], ...Array.from({ length: 6 }, (_, k) => [Math.cos(k / 6 * Math.PI * 2) * 0.33, Math.sin(k / 6 * Math.PI * 2) * 0.33]), ...Array.from({ length: 12 }, (_, k) => [Math.cos((k + 0.5) / 12 * Math.PI * 2) * 0.68, Math.sin((k + 0.5) / 12 * Math.PI * 2) * 0.68])].map(([x, y]) => [x * 0.19, y * 0.19]);
function pod(up, s) {
  const g = new THREE.Group(); g.position.set(s * POD.x, POD.y, POD.z); up.add(g); const m = new THREE.Mesh(once('gs-pod', () => merge([P('paint', cyl(0.19, 0.19, POD.half * 2, 34), '#4a5138', [0, 0, 0], [H, 0, 0]), ...[-0.44, 0.44].map((z) => P('metal', torus(0.19, 0.012, 34), DK, [0, 0, z])), ...HOLES.flatMap(([x, y]) => S2.map((e) => P('matte', cyl(0.0275, 0.0275, 0.004, 14), '#0a0b0a', [x, y, e * (POD.half + 0.001)], [H, 0, 0]))), ...HOLES.map(([x, y]) => P('metal', torus(0.0285, 0.0022, 14), '#30352a', [x, y, -POD.half - 0.002]))])), MATS); m.castShadow = m.receiveShadow = true; g.add(m);
  const tips = new THREE.InstancedMesh(once('gs-tip', () => merge([P('metal', cyl(0.007, 0.023, 0.05, 14), '#4e5a3a', [0, 0, -0.022], [-H, 0, 0]), P('metal', cyl(0.0035, 0.007, 0.014, 10), '#c9a545', [0, 0, -0.053], [-H, 0, 0])])), MATS, ROCKETS.pod); HOLES.forEach(([x, y], i) => tips.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, -POD.half - 0.002))); tips.count = 0; g.add(tips); g.userData.tips = tips; return g;
}
/** Повертає блоки за поглядом пілота (at: [убік, угору]) і ховає випущені ракети. */
export function aimPods(o, r, at, dt) { const k = Math.min(1, dt * 12); o.pods.forEach((g, i) => { g.rotation.y += ((at?.[0] ?? 0) - g.rotation.y) * k; g.rotation.x += ((at?.[1] ?? 0) - g.rotation.x) * k; g.userData.tips.count = Math.min(ROCKETS.pod, r[i ? 'rockR' : 'rockL'] ?? 0); }); }

export function buildGunship(tone = 0) {
  tone %= 5; const made = once('gs-made', () => ({ hull: merge(details()), camo: camo(), glass: sheet((c) => c === 'glass', -0.014).rotateY(Math.PI), doors: [door('dL', 1), door('dR', -1)], fronts: [] })), paint = [skin(tone)];
  const o = assemble(made, { kind: 'gunship', mast: MAST, R: GUNSHIP.rotor, n: 5, chord: 0.34, tail: TAIL, small: 1.08, tails: 4, stick: [-0.43, FLOOR, -3.41], lever: [-0.76, FLOOR + 0.1, -2.65], panels: PANELS, lens: [0, belly(4.45) - 0.075, -4.45], beacon: [0, belly(1) - 0.02, -1] });
  const coat = (g, to) => { const q = new THREE.Mesh(g, paint); q.castShadow = q.receiveShadow = true; to.add(q); }; coat(made.camo, o.tilt); made.doors.forEach((d, i) => coat(d.skin, o.doors[i])); o.lens.rotation.x = 0; o.run = RUN; o.off = 0.075; o.arms = [0, 0]; o.guns = S2.map((s) => turret(o.tilt, s)); o.pods = S2.map((s) => pod(o.tilt, s)); return o;
}
