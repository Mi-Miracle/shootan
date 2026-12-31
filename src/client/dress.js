import { hash2 } from '../sim/rng.js';

/*
 * Оздоба споруд: цоколь, кутові дошки, дах із прогином, лобові дошки, крокви, ринви, фронтони, дашок над дверима, комин, відливи вікон.
 * Тільки вигляд: зіткнення рахують коробки з симуляції, тому все тут виступає зі стіни не більше ніж на кілька сантиметрів або висить вище за голову.
 * dress(b, to) кладе трикутники у to(матеріал, дрібне): дрібне зникає вже за сотню метрів. Координати тут локальні, двері дивляться на +z.
 */
const TURN = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // cos і sin для rot
const HOME = new Set(['house', 'bighouse']), WOODS = [[0.62, 0.45, 0.3], [0.4, 0.3, 0.21], [0.72, 0.67, 0.58], [0.68, 0.5, 0.26]], PAINTED = [[0.33, 0.47, 0.32], [0.3, 0.46, 0.55], [0.72, 0.62, 0.34], [0.55, 0.22, 0.14]];
const px = (v, k = 1) => v.map((q) => Math.max(0, Math.min(255, Math.round(q * k * 255))));
/** Барви саме цієї будівлі: матеріал → відтінок (лінійний, 0..255). */
export function palette(b) {
  const h = (s) => hash2(Math.round(b.x * 3) + s, Math.round(b.z * 3), 57), home = HOME.has(b.type), wood = home && h(1) > 0.45 ? PAINTED[Math.floor(h(2) * 4)] : WOODS[Math.floor(h(2) * 4)], k = 0.86 + h(3) * 0.16, trim = h(4) > 0.6 ? [0.32, 0.42, 0.5] : h(4) > 0.35 ? [0.95, 0.93, 0.86] : h(4) > 0.15 ? [0.42, 0.27, 0.17] : [0.36, 0.44, 0.3];
  const sheet = [[1, 1, 1], [1.5, 0.62, 0.46], [0.9, 0.96, 1.05], [0.6, 0.72, 0.9]][Math.floor(h(5) * 4)].map((v) => v / 1.5), P = { wood: px(wood), planks: px(h(6) > 0.5 ? [0.62, 0.53, 0.42] : wood, 1.1), plasterW: px([1, 1, 1], k), plasterY: px([1, 0.96 + h(7) * 0.04, 0.8 + h(7) * 0.2], k), plasterB: px([0.8 + h(7) * 0.2, 1, 0.94], k), brick: px([1, 0.92 + h(8) * 0.08, 0.86 + h(8) * 0.14], 0.8 + h(9) * 0.2), roofR: px([1, 0.86 + h(10) * 0.14, 0.8 + h(10) * 0.2], 0.72 + h(11) * 0.28), roofB: px([1, 1, 0.97], 0.75 + h(11) * 0.25), roofG: px(sheet), metal: px([1, 1, 1], 0.82 + h(11) * 0.18) };
  P.board = px(trim); return P;
}
const PLAIN = [255, 255, 255], DEN = /^(cellar|bunker|den|dugout|pohrib|ruincellar|drywell|heatwell|tunnel|lab)/;

export function dress(b, to, tints) {
  const [c, s] = TURN[b.rot], W = (p) => [b.x + p[0] * c + p[2] * s, b.y + p[1], b.z + p[2] * c - p[0] * s], h = (k) => hash2(Math.round(b.x * 3) + k, Math.round(b.z * 3), 91);
  const I = b.inside, home = HOME.has(b.type);
  /** Багатокутник (опуклий) із власною розгорткою: uv або від кута вздовж першого ребра. */
  const face = (mat, pts, { uv = null, tint = tints[mat] ?? PLAIN, fine = false, low = null } = {}) => {
    const f = to(mat, fine), Q = pts.map(W), [A, B] = Q, C = Q[2], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    f.tint = tint; f.low = low ?? -1e4; for (let i = 2; i < Q.length; i++) for (const k of [0, i - 1, i]) f.tri(...Q[k], n[0] / l, n[1] / l, n[2] / l, uv ? uv[k][0] / f.t : undefined, uv ? uv[k][1] / f.t : undefined);
  };
  /** Брус від A до B завширшки w і заввишки t. Волокна йдуть уздовж. */
  const beam = (mat, A, B, w, t, o = {}) => {
    const d = B.map((v, i) => v - A[i]), L = Math.hypot(...d), D = d.map((v) => v / L), S = Math.abs(D[1]) > 0.98 ? [1, 0, 0] : (() => { const q = [-D[2], 0, D[0]], m = Math.hypot(...q); return q.map((v) => v / m); })(), U = [S[1] * D[2] - S[2] * D[1], S[2] * D[0] - S[0] * D[2], S[0] * D[1] - S[1] * D[0]];
    const at = (P, i, j) => P.map((v, k) => v + S[k] * i * w / 2 + U[k] * j * t / 2), side = [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]], j0 = h(A[0] * 7 + B[2]) * 3;
    side.forEach(([i, j, p, q], n) => { const e = n % 2 ? t : w; face(mat, [at(A, i, j), at(B, i, j), at(B, p, q), at(A, p, q)], { ...o, uv: [[j0, 0], [j0, L], [j0 + e, L], [j0 + e, 0]] }); });
    face(mat, [at(A, 1, 1), at(A, -1, 1), at(A, -1, -1), at(A, 1, -1)], o); face(mat, [at(B, 1, 1), at(B, 1, -1), at(B, -1, -1), at(B, -1, 1)], o);
  };
  /** Коробка вздовж осей. skip: які грані не малювати (-x +x -y +y -z +z → 0..5). */
  const box = (mat, x0, y0, z0, x1, y1, z1, o = {}) => {
    const P = (x, y, z) => [x, y, z], F = [[P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0)], [P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1)], [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], [P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)], [P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0)], [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]];
    F.forEach((q, i) => { if (!o.skip?.includes(i)) face(mat, q, o); });
  };

  for (const r of b.roofs) roof(r);
  if (!I || !b.w || b.den || b.deep || b.mound || DEN.test(b.type)) return;

  // Стіни у локальних координатах: де фасад стоїть на землі, а де проріз
  const t = b.slim ? 0.15 : 0.1, EX = b.w / 2 + t, EZ = b.d / 2 + t, L = b.boxes.filter((o) => o.mat !== 'hidden' && !o.inner && !o.ghost && o.minY < b.y + 0.15 && o.maxY > b.y + 0.5).map((o) => { const a = [o.minX - b.x, o.minZ - b.z], e = [o.maxX - b.x, o.maxZ - b.z], q = ([x, z]) => [x * c - z * s, x * s + z * c], A = q(a), B = q(e); return { x0: Math.min(A[0], B[0]), x1: Math.max(A[0], B[0]), z0: Math.min(A[1], B[1]), z1: Math.max(A[1], B[1]), mat: o.mat, top: o.maxY - b.y }; });
  const near = (v, e) => Math.abs(v - e) < 0.06, sides = [ // u: уздовж стіни, at(u, y, out): точка на стіні
    { list: L.filter((o) => near(o.z1, EZ) && o.z1 - o.z0 < 0.5).map((o) => [o.x0, o.x1]), half: EX, at: (u, y, o) => [u, y, EZ + o] }, { list: L.filter((o) => near(o.x1, EX) && o.x1 - o.x0 < 0.5).map((o) => [-o.z1, -o.z0]), half: EZ, at: (u, y, o) => [EX + o, y, -u] },
    { list: L.filter((o) => near(-o.z0, EZ) && o.z1 - o.z0 < 0.5).map((o) => [-o.x1, -o.x0]), half: EX, at: (u, y, o) => [-u, y, -EZ - o] }, { list: L.filter((o) => near(-o.x0, EX) && o.x1 - o.x0 < 0.5).map((o) => [o.z0, o.z1]), half: EZ, at: (u, y, o) => [-EX - o, y, u] }];
  const wall = L.find((o) => near(o.z1, EZ) || near(o.x1, EX))?.mat; if (!wall) return;
  const plate = (S, mat, u0, u1, y0, y1, out, o = {}) => { // дошка чи камінь на стіні: перед, верх, низ і торці
    const q = (u, y, d) => S.at(u, y, d); face(mat, [q(u0, y0, out), q(u1, y0, out), q(u1, y1, out), q(u0, y1, out)], o); face(mat, [q(u0, y1, out), q(u1, y1, out), q(u1, y1, 0), q(u0, y1, 0)], o); if (o.under) face(mat, [q(u0, y0, 0), q(u1, y0, 0), q(u1, y0, out), q(u0, y0, out)], o);
    face(mat, [q(u1, y0, out), q(u1, y0, 0), q(u1, y1, 0), q(u1, y1, out)], o); face(mat, [q(u0, y0, 0), q(u0, y0, out), q(u0, y1, out), q(u0, y1, 0)], o);
  };
  const metal = wall === 'metal' || wall === 'rust', foot = metal ? null : b.slim ? 'concrete' : wall === 'wood' ? (h(1) > 0.5 ? 'stone' : 'brick') : wall === 'brick' ? 'concrete' : h(1) > 0.6 ? 'stone' : 'concrete', high = b.slim ? 0.55 : 0.4, top = b.h ?? Math.max(...L.map((o) => o.top)), dye = foot === 'concrete' ? (b.slim ? px([0.5, 0.49, 0.46]) : px(h(2) > 0.5 ? [0.42, 0.4, 0.38] : [0.7, 0.69, 0.64])) : foot === 'stone' ? px([0.75, 0.72, 0.66]) : tints.brick, P = b.slim ? 0.05 : 0.06;
  for (const S of sides) {
    const edge = (v) => Math.abs(Math.abs(v) - S.half) < 0.17 ? Math.sign(v) * S.half : v, runs = []; for (const [a, e] of S.list.map(([p, q]) => [edge(p), edge(q)]).sort((p, q) => p[0] - q[0])) { const l = runs.at(-1); if (l && a < l[1] + 0.02) l[1] = Math.max(l[1], e); else runs.push([a, e]); } if (!runs.length) continue; S.runs = runs;
    if (foot) for (const [a, e] of runs) { const A = near(a, -S.half) ? a - P : a, E = near(e, S.half) ? e + P : e; plate(S, foot, A, E, -1.4, high, P, { tint: dye, low: b.y }); if (!b.slim) { const q = (u, y, d) => S.at(u, y, d); face('metal', [q(A, high + 0.005, P + 0.02), q(E, high + 0.005, P + 0.02), q(E, high + 0.05, 0), q(A, high + 0.05, 0)], { fine: true, tint: px([0.5, 0.45, 0.4]) }); } }
    if (b.slim && ['panel', 'hall'].includes(b.type)) for (const [a, e] of runs) for (let u = Math.ceil(a / 3) * 3 + 1.5; u < e - 0.6; u += 3) plate(S, 'glass', u - 0.32, u + 0.32, 0.12, 0.36, P + 0.012, { fine: true });
    if (b.slim) continue;
    // Кути: на дереві дошки, на цеглі й тиньку пілястри
    const wide = wall === 'wood' ? 0.15 : metal ? 0.12 : 0.36, out = wall === 'wood' || metal ? 0.028 : 0.04, mat = wall === 'wood' ? 'trim' : wall === 'brick' ? 'brick' : metal ? 'metal' : 'plasterW', o = { tint: wall === 'wood' ? tints.board : mat === 'plasterW' ? px([0.95, 0.94, 0.9]) : tints[mat], low: b.y }, y0 = foot ? high : 0;
    if (near(runs[0][0], -S.half)) plate(S, mat, -S.half - out, -S.half + wide, y0, top + 0.14, out, o); if (near(runs.at(-1)[1], S.half)) plate(S, mat, S.half - wide, S.half + out, y0, top + 0.14, out, o);
    if (!metal) { const B = wall === 'wood' ? 'trim' : mat; plate(S, B, -S.half - out, S.half + out, top - 0.1, top + 0.14, out + 0.012, { ...o, under: true }); }
  }

  const slot = (p) => { const q = [p.x - b.x, p.z - b.z], x = q[0] * c - q[1] * s, z = q[0] * s + q[1] * c, S = near(z, EZ - t) ? sides[0] : near(x, EX - t) ? sides[1] : near(-z, EZ - t) ? sides[2] : near(-x, EX - t) ? sides[3] : null; return S && { S, u: S === sides[0] ? x : S === sides[1] ? -z : S === sides[2] ? -x : z, y: p.y - b.y, w: p.w, h: p.h }; }, wins = b.panes.map(slot).filter(Boolean);
  /** Шар на стіні з вирізами під вікна. */
  const coat = (S, mat, u0, u1, y0, y1, out, o) => { let u = u0; const strip = (a, e, l, r) => { if (e - a > 0.02 && r - l > 0.02) plate(S, mat, a, e, l, r, out, { ...o, under: true }); }; for (const p of wins.filter((q) => q.S === S && q.y > y0 && q.y < y1 && q.u + q.w / 2 > u0 && q.u - q.w / 2 < u1).sort((q, r) => q.u - r.u)) { const a = Math.max(u0, p.u - p.w / 2 - 0.05), e = Math.min(u1, p.u + p.w / 2 + 0.05); strip(u, a, y0, y1); strip(a, e, y0, p.y - p.h / 2 - 0.07); strip(a, e, p.y + p.h / 2 + 0.04, y1); u = e; } strip(u, u1, y0, y1); };
  if (b.type === 'panel' && wall === 'panel') {
    // Квартири, утеплені пінопластом: кожна свого кольору. Шви між плитами, замазані бітумом
    const WARM = [[0.86, 0.78, 0.58], [0.62, 0.72, 0.6], [0.8, 0.6, 0.5], [0.58, 0.68, 0.76], [0.8, 0.79, 0.74], [0.78, 0.64, 0.36]], floors = Math.round((top - 0.8) / 3), painted = b.props.some((p) => /^mural/.test(p.type));
    for (const [i, S] of sides.entries()) { if (!i || !S.runs) continue; const W0 = i === 2 ? 7.5 : 6, n = Math.round((S.half - t) * 2 / W0); if (i === 3 && painted) continue; for (let f = 1; f < floors; f++) for (let k = 0; k < n; k++) { const q = h(200 + i * 97 + f * 13 + k); if (q > 0.13) continue; coat(S, 'plasterW', -S.half + (k ? k * W0 + t : 0), k === n - 1 ? S.half : -S.half + (k + 1) * W0 + t, f * 3 + 0.1, f * 3 + 3.1, 0.06, { tint: px(WARM[Math.floor(q / 0.13 * 5.99)]) }); } }
    for (const [i, S] of sides.entries()) if (S.runs) { const A = W(S.at(0, 0, 0)), B = W(S.at(1, 0, 0)), ax = Math.abs(B[0] - A[0]) > 0.5 ? 0 : 2, dir = Math.sign(B[ax] - A[ax]); for (let g = Math.ceil((A[ax] - S.half) / 3) * 3; g < A[ax] + S.half; g += 3) { const u = (g - A[ax]) * dir; if (Math.abs(u) > S.half - 0.3) continue; for (let f = 1; f < floors; f++) if (h(700 + i * 31 + g * 3 + f * 7) < 0.2 && !wins.some((p) => p.S === S && Math.abs(p.u - u) < p.w / 2 + 0.12 && Math.abs(p.y - f * 3 - 1.6) < 1.6)) { const e = 0.045 + h(g + f) * 0.03, y = f * 3 + 0.1; plate(S, 'concrete', u - e, u + e, y + h(g * 2 + f) * 0.7, y + 3 - h(g * 3 + f) * 0.6, 0.012, { tint: px([0.42, 0.41, 0.385]), fine: true }); } } }
  }
  if (!b.slim && /^plaster|brick/.test(wall)) for (let i = 0; i < 5; i++) { // латки цементу
    const S = sides[i % 4]; if (!S.runs || h(300 + i) > 0.55) continue; const u = (h(310 + i) - 0.5) * 2 * (S.half - 0.9), y = 0.75 + h(320 + i) * 1.3, w = 0.18 + h(330 + i) * 0.25, k = 0.16 + h(340 + i) * 0.22; if (wins.some((p) => p.S === S && Math.abs(p.u - u) < p.w / 2 + 0.7 + w && Math.abs(p.y - y) < p.h / 2 + k + 0.25) || !S.runs.some(([a, e]) => u - w > a && u + w < e)) continue;
    face('trim', [...Array(9)].map((_, j) => { const a = j / 9 * 6.283, r = 0.75 + h(350 + i * 9 + j) * 0.35; return S.at(u + Math.cos(a) * w * r, y + Math.sin(a) * k * r, 0.008); }), { tint: px([0.6, 0.58, 0.53]), fine: true });
  }

  // Вікна: відлив надворі, сандрик над вікном у хатах
  for (const p of b.panes) {
    const q = [p.x - b.x, p.z - b.z], x = q[0] * c - q[1] * s, z = q[0] * s + q[1] * c, y = p.y - b.y, S = near(z, EZ - t) ? sides[0] : near(x, EX - t) ? sides[1] : near(-z, EZ - t) ? sides[2] : near(-x, EX - t) ? sides[3] : null; if (!S) continue;
    const u = S === sides[0] ? x : S === sides[1] ? -z : S === sides[2] ? -x : z, w = p.w / 2, y0 = y - p.h / 2, y1 = y + p.h / 2, g = (a, k, d) => S.at(u + a, k, d), T = { tint: tints.board, fine: true, under: true };
    if (b.slim) { face('metal', [g(-w - 0.04, y0 - 0.03, 0.09), g(w + 0.04, y0 - 0.03, 0.09), g(w + 0.04, y0 + 0.02, -0.12), g(-w - 0.04, y0 + 0.02, -0.12)], { fine: true }); face('metal', [g(-w - 0.04, y0 - 0.06, 0.09), g(w + 0.04, y0 - 0.06, 0.09), g(w + 0.04, y0 - 0.03, 0.09), g(-w - 0.04, y0 - 0.03, 0.09)], { fine: true }); continue; }
    if (!home) continue; const top1 = y1 + 0.1; plate(S, 'trim', u - w - 0.2, u + w + 0.2, top1, top1 + 0.05, 0.11, T);
    if (wall === 'wood' || h(3) > 0.5) { const a = w + 0.14, d = 0.045, k = top1 + 0.05; face('trim', [g(-a, k, d), g(a, k, d), g(0, k + 0.2, d)], { ...T, uv: [[0, 0], [2 * a, 0], [a, 0.2]] }); for (const e of [-1, 1]) beam('trim', g(e * (a + 0.05), k - 0.005, 0.045), g(0, k + 0.215, 0.045), 0.1, 0.03, T); }
    plate(S, 'trim', u - w - 0.1, u + w + 0.1, y0 - 0.2, y0 - 0.07, 0.03, T); for (const e of [-1, 1]) plate(S, 'trim', u + e * (w * 0.8) - 0.05, u + e * (w * 0.8) + 0.05, y0 - 0.29, y0 - 0.07, 0.036, T);
  }

  // Дашок над дверима на двох кронштейнах
  if (home || b.type === 'shed') for (const d of b.doors.slice(0, 1)) {
    const z = EZ, x = (d.ox - b.x) * c - (d.oz - b.z) * s, y = b.type === 'shed' ? 2.24 : 2.42, w = 0.95, D = 0.95, M = b.roofs[0]?.mat ?? 'roofG', T = { tint: tints.board }; if (((d.ox - b.x) * s + (d.oz - b.z) * c) < z) continue;
    if (b.type === 'shed') { face('planks', [[x - 0.8, y - 0.08, z + 0.5], [x + 0.8, y - 0.08, z + 0.5], [x + 0.8, y + 0.12, z], [x - 0.8, y + 0.12, z]]); face('planks', [[x - 0.8, y + 0.09, z], [x + 0.8, y + 0.09, z], [x + 0.8, y - 0.11, z + 0.5], [x - 0.8, y - 0.11, z + 0.5]]); beam('planks', [x - 0.8, y - 0.1, z + 0.49], [x + 0.8, y - 0.1, z + 0.49], 0.03, 0.06); continue; }
    const pk = y + 0.42, e = y, F = z + D; for (const k of [-1, 1]) { const q = [[x + k * w, e, F], [x + k * w, e, z], [x, pk, z], [x, pk, F]], l = Math.hypot(w, pk - e), uv = [[0, 0], [D, 0], [D, l], [0, l]], und = q.map((v) => [v[0], v[1] - 0.05, v[2]]); face(M, k > 0 ? q : [...q].reverse(), { uv: k > 0 ? uv : [...uv].reverse() }); face('planks', k > 0 ? [...und].reverse() : und); beam('trim', [x + k * (w + 0.02), e - 0.03, F], [x, pk - 0.03, F], 0.035, 0.12, T); beam('trim', [x + k * w, e - 0.045, z], [x + k * w, e - 0.045, F], 0.035, 0.09, T);
      beam('trim', [x + k * (w - 0.14), e - 0.04, z], [x + k * (w - 0.14), e - 0.04, F - 0.05], 0.07, 0.08, T); beam('trim', [x + k * (w - 0.14), e - 0.68, z + 0.03], [x + k * (w - 0.14), e - 0.08, F - 0.18], 0.06, 0.07, T); beam('trim', [x + k * (w - 0.14), e - 0.78, z + 0.035], [x + k * (w - 0.14), e - 0.04, z + 0.035], 0.07, 0.07, T); }
    face('planks', [[x - w + 0.04, e - 0.04, F - 0.03], [x + w - 0.04, e - 0.04, F - 0.03], [x, pk - 0.06, F - 0.03]], { uv: [[0, 0], [2 * w, 0], [w, 0.4]] });
  }

  function roof(r) {
    const along = r.w >= r.d, A = (along ? r.w : r.d) / 2, B = (along ? r.d : r.w) / 2, wa = (along ? b.w : b.d) / 2 + 0.1, wb = (along ? b.d : b.w) / 2 + 0.1, y0 = r.y - 0.05, y1 = r.y + r.h, sheet = r.mat === 'metal' || r.mat === 'roofG', big = b.slim || b.type === 'hangar', n = Math.max(4, Math.round(A * 2 / 1.1)), sag = big ? 0.02 : 0.05 + h(20) * 0.12, P = (a, y, z) => (along ? [a, y, z] : [z, y, -a]); // a: уздовж гребеня, z: упоперек
    const wob = (a, q) => (big ? 0 : (hash2(Math.round(a * 5), q, 13) - 0.5) * 0.035), ridge = (a) => y1 - sag * Math.cos(a / A * Math.PI / 2) + wob(a, 1), eave = (a, k) => y0 + (Math.abs(a) < A - 0.1 ? wob(a, 2 + k) : 0), slope = Math.hypot(B, y1 - y0), th = 0.09, T = { tint: tints.board }, mid = (a, k, f) => { const e = eave(a, k), t0 = ridge(a); return P(a, e + (t0 - e) * f - (big ? 0 : Math.sin(f * Math.PI) * sag * 0.35 * (0.6 + 0.4 * Math.cos(a * 2.1 + k))), k * B * (1 - f)); };
    for (const k of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const a0 = -A + i * 2 * A / n, a1 = a0 + 2 * A / n, f0 = j / 2, f1 = f0 + 0.5, q = [mid(a0, k, f0), mid(a1, k, f0), mid(a1, k, f1), mid(a0, k, f1)], uv = [[a0 * k, f0 * slope], [a1 * k, f0 * slope], [a1 * k, f1 * slope], [a0 * k, f1 * slope]], und = q.map((v) => [v[0], v[1] - th, v[2]]), rev = k < 0;
      face(r.mat, rev ? [...q].reverse() : q, { uv: rev ? [...uv].reverse() : uv }); face(big && sheet ? r.mat : 'planks', rev ? und : [...und].reverse(), { uv: rev ? uv : [...uv].reverse() });
    }
    // Латки на даху: шматок бляхи, а то й дірка, крізь яку видно лати
    if (!big && r.mat !== 'metal') for (let i = 0; i < 3; i++) { if (h(400 + i) > 0.62) continue; const k = h(410 + i) > 0.5 ? 1 : -1, w = 0.35 + h(420 + i) * 0.45, a = (h(430 + i) - 0.5) * 2 * (A - w - 0.4), f0 = 0.14 + h(440 + i) * 0.45, f1 = f0 + 0.16 + h(450 + i) * 0.16, hole = i === 2, up = hole ? 0.018 : 0.034, tilt = (h(460 + i) - 0.5) * 0.12, q = [[a - w, f0], [a + w, f0 + tilt], [a + w, f1 + tilt], [a - w, f1]].map(([p, f]) => { const v = mid(p, k, f); return [v[0], v[1] + up, v[2]]; }); if (b.props.some((p) => p.type === 'chimney' && (() => { const dx = p.x - b.x, dz = p.z - b.z, x = dx * c - dz * s, z = dx * s + dz * c; return Math.hypot((along ? x : -z) - a, (along ? z : x) - k * B * (1 - f0)) < 1.4; })())) continue;
      face(hole ? 'planks' : h(470 + i) > 0.5 ? 'metal' : 'rust', k < 0 ? q.reverse() : q, { tint: hole ? px([0.16, 0.13, 0.1]) : px([0.9, 0.9, 0.9]), fine: true }); }
    // Гребінь: бляшана накривка або ряд гребеневих черепиць
    const cap = r.mat === 'roofR' ? 'roofR' : r.mat === 'roofB' ? 'metal' : r.mat; for (let i = 0; i < n; i++) { const a0 = -A - 0.02 + i * (2 * A + 0.04) / n, a1 = a0 + (2 * A + 0.04) / n, Y0 = ridge(Math.max(-A, a0)), Y1 = ridge(Math.min(A, a1)), w = 0.17, dr = w * (y1 - y0) / B; for (const k of [-1, 1]) { const q = [P(a0, Y0 - dr + 0.03, k * w), P(a1, Y1 - dr + 0.03, k * w), P(a1, Y1 + 0.045, 0), P(a0, Y0 + 0.045, 0)]; face(cap, k < 0 ? q.reverse() : q); } }
    for (const k of [-1, 1]) { // торці, лобові дошки, підшивка, ринва
      for (const e of [-1, 1]) for (let j = 0; j < 2; j++) { const p = mid(e * A, k, j / 2), q = mid(e * A, k, j / 2 + 0.5), sh = P(e * 0.02, 0, 0), lift = (v, d) => [v[0] + sh[0], v[1] + d, v[2] + sh[2]]; if (big && sheet) beam('metal', lift(p, -0.05), lift(q, -0.05), 0.04, 0.14); else beam('trim', lift(p, -0.075), lift(q, -0.075), 0.035, 0.19, T); }
      const E = (a, dy, out) => P(a, eave(a, k) + dy, k * (B + out)); for (let i = 0; i < n; i++) { const a0 = -A + i * 2 * A / n, a1 = a0 + 2 * A / n; beam(big && sheet ? 'metal' : 'trim', E(a0, -0.075, -0.015), E(a1, -0.075, -0.015), 0.03, 0.15, big && sheet ? {} : T); }
      if (B - wb > 0.12) { const q = [P(-wa, y0 - 0.1, k * wb), P(wa, y0 - 0.1, k * wb), P(wa, y0 - 0.1, k * (B - 0.03)), P(-wa, y0 - 0.1, k * (B - 0.03))]; if (!big) face('planks', k > 0 ? q : q.reverse()); }
      if (!big && B - wb > 0.25) for (let a = -A + 0.35; a < A - 0.1; a += 0.92) beam('planks', P(a, y0 - 0.14, k * (wb - 0.02)), P(a, y0 - 0.125, k * (B - 0.05)), 0.07, 0.09, { fine: true, tint: tints.board });
      if (['house', 'bighouse', 'garage', 'barn', 'station'].includes(b.type) || b.home) { // ринва півколом, гаки
        const R = 0.055, y = y0 - 0.02, z = k * (B + R + 0.012), o = { tint: px([0.62, 0.6, 0.56]), fine: true }, run = (a) => y - (a + A) / (2 * A) * 0.05 - 0.02; for (let i = 0; i < 5; i++) { const p0 = Math.PI + i * Math.PI / 5, p1 = p0 + Math.PI / 5, pt = (a, p, rr = R) => P(a, run(a) + Math.sin(p) * rr, z + Math.cos(p) * rr), q = [pt(-A, p0), pt(-A, p1), pt(A, p1), pt(A, p0)]; face('metal', q, o); face('metal', q.map((v) => v).reverse(), o); }
        for (let a = -A + 0.4; a < A; a += 1.4) beam('metal', P(a, run(a) + 0.01, k * B), P(a, run(a) + 0.015, k * (B + 2 * R + 0.02)), 0.02, 0.012, o);
        if (home) { const cn = along ? [k * (wa + 0.06), k * (wb + 0.06)] : null; const end = k * A * (along ? 1 : -1); void cn; const a = k > 0 ? (along ? A : -A) : (along ? -A : A); void end; beam('metal', P(a * 0.985, run(a) - R + 0.01, z), P(Math.sign(a) * (wa + 0.06), y0 - 0.42, k * (wb + 0.06)), 0.075, 0.075, o); }
      }
    }
    // Фронтони в площині стіни
    const g = big || b.type === 'garage' ? wall0() : wall0() === 'brick' || h(21) > 0.72 ? wall0() : 'planks', under = (z) => y0 + (y1 - y0) * (1 - Math.abs(z) / B) - th - sag * 0.15;
    for (const e of [-1, 1]) { const X = e * (wa + 0.005), pts = [[-wb, r.y - 0.12], [wb, r.y - 0.12], [wb, under(wb)], [0, under(0)], [-wb, under(wb)]], q = pts.map(([z, y]) => P(X, y, z)), uv = pts.map(([z, y]) => [z, y]); face(g, e * 1 > 0 ? [...q].reverse() : q, { uv: e > 0 ? [...uv].reverse() : uv });
      if (g === 'planks') beam('trim', P(X + e * 0.012, r.y - 0.1, -wb), P(X + e * 0.012, r.y - 0.1, wb), 0.03, 0.14, T);
      if (r.h > 1.7 && !big) { const y = r.y + r.h * 0.28, w = 0.27, q2 = [P(X + e * 0.012, y - w, -w), P(X + e * 0.012, y - w, w), P(X + e * 0.012, y + w, w), P(X + e * 0.012, y + w, -w)]; face('glass', e > 0 ? q2.reverse() : q2); const f = X + e * 0.02; for (const [a, d] of [[[y - w - 0.04, -w - 0.08], [y - w - 0.04, w + 0.08]], [[y + w + 0.04, -w - 0.08], [y + w + 0.04, w + 0.08]], [[y - w, -w - 0.04], [y + w, -w - 0.04]], [[y - w, w + 0.04], [y + w, w + 0.04]], [[y - w, 0], [y + w, 0]], [[y, -w], [y, w]]]) { const thin = a[1] === d[1] ? (a[1] === 0 ? 0.03 : 0.08) : a[0] === y ? 0.03 : 0.08; const Z0 = Math.min(a[1], d[1]), Z1 = Math.max(a[1], d[1]), flat = a[0] === d[0]; const lo = flat ? P(f - 0.02, a[0] - thin / 2, Z0) : P(f - 0.02, a[0], a[1] - thin / 2), hi = flat ? P(f + 0.02, a[0] + thin / 2, Z1) : P(f + 0.02, d[0], a[1] + thin / 2); box('trim', Math.min(lo[0], hi[0]), Math.min(lo[1], hi[1]), Math.min(lo[2], hi[2]), Math.max(lo[0], hi[0]), Math.max(lo[1], hi[1]), Math.max(lo[2], hi[2]), T); } }
    }
    // Комин: цегла від горища, розширення вгорі
    for (const p of b.props) if (p.type === 'chimney') { const dx = p.x - b.x, dz = p.z - b.z, x = dx * c - dz * s, z = dx * s + dz * c, y = p.y - b.y, o = { tint: px([0.85, 0.78, 0.72]) }; box('brick', x - 0.3, y - 0.6, z - 0.3, x + 0.3, y + 1.78, z + 0.3, { ...o, skip: [2] }); box('brick', x - 0.35, y + 1.72, z - 0.35, x + 0.35, y + 1.98, z + 0.35, o); box('concrete', x - 0.39, y + 1.98, z - 0.39, x + 0.39, y + 2.05, z + 0.39); const cz = along ? z : x, sl = y0 + (y1 - y0) * (1 - Math.abs(cz) / B); box('metal', x - 0.36, sl - 0.35, z - 0.36, x + 0.36, sl + 0.06, z + 0.36, { tint: px([0.6, 0.58, 0.55]) }); }
  }
  function wall0() { return b.boxes.find((o) => !['floor', 'ceil', 'concrete', 'dirt', 'hidden'].includes(o.mat))?.mat ?? 'wood'; }
}
