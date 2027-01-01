import * as THREE from 'three';
import { CARRIER } from '../sim/config.js';
import { SALON } from '../sim/salon.js';
import { MATS, P, ball, box, cap, cyl, merge, profile, torus } from './parts.js';
import { RAKE, assemble, both, dashPlate, once, pipe, rr, seat, tube } from './heli3d.js';
import { hullKit } from './hullkit.js';
import { itemModel } from './items3d.js';

/*
 * Середній транспортний гелікоптер «Хрущ» (політ, салон і кулемети рахує sim/heli.js, габарити там само у FORM.carrier). Модель своя, нічого зі справжніх машин не повторює.
 * Корпус: перерізи STEP уздовж довжини, між ними плавна крива. Нуль на землі під гвинтом, перед до -z. Камуфляж ріже готові шматки за шумом (camo), тож плями йдуть через двері, хвіст і капоти без швів.
 */
const H = Math.PI / 2, S2 = [-1, 1], DK = '#1b1c1e', ST = '#8b9092', GR = '#4c5154', WEB = '#5b5e45', SEATS = '#4a4d3a';
/** Камуфляжі: [основна, пляма, темна пляма, низ]. */
export const CAMO = [['#575a3d', '#6f6246', '#2f3329', '#63665a'], ['#9a8a66', '#7b6a48', '#5b5138', '#a79c82'], ['#737b7e', '#566066', '#3a4145', '#8a9193'], ['#47513c', '#39432f', '#20251f', '#4f5548'], ['#6b6a58', '#4e5a48', '#3b3027', '#77776a']];
export const FLOOR = 0.62, MAST = [0, 3.72, 0], TAIL = [0.3, 3.72, 9.42], PANELS = [[-0.49, 1.3, -3.27], [0.49, 1.3, -3.27]];

/** Перерізи: [z, верх, низ, півширина, степінь овалу]. */
const STEP = [[-4.6, 1.02, 0.98, 0.03, 2.2], [-4.57, 1.15, 0.83, 0.3, 2.3], [-4.42, 1.27, 0.68, 0.6, 2.5], [-4.15, 1.36, 0.58, 0.84, 2.7], [-3.85, 1.49, 0.53, 1, 2.9], [-3.45, 1.92, 0.5, 1.1, 3], [-3.05, 2.34, 0.5, 1.16, 3.2], [-2.7, 2.56, 0.5, 1.19, 3.5], [-2.3, 2.64, 0.5, 1.2, 3.8], [0.5, 2.65, 0.5, 1.2, 3.9], [2.5, 2.65, 0.52, 1.2, 3.7], [3.3, 2.63, 0.68, 1.08, 3.2], [4.3, 2.55, 1.1, 0.74, 2.7], [5.6, 2.46, 1.55, 0.42, 2.3], [7.4, 2.42, 1.83, 0.28, 2.1], [9.35, 2.42, 1.98, 0.2, 2]];
/** Довжина дуги вздовж верху: за нею йде параметр u, тож на носі сітка не рідша. */
const LEN = STEP.reduce((l, q, i) => { l.push(i ? l[i - 1] + Math.hypot(q[0] - STEP[i - 1][0], q[1] - STEP[i - 1][1], (q[3] - STEP[i - 1][3]) * 0.6) : 0); return l; }, []);
/** Монотонна кубічна крива крізь точки: без горбів між перерізами. */
export function curve(X, Y) {
  const n = X.length, d = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i])), m = Y.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])));
  return (x) => { let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = Math.max(0, Math.min(1, (x - X[i]) / h)), a = t * t, b = a * t; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m[i + 1]; };
}
const byLen = [0, 1, 2, 3, 4].map((k) => curve(LEN, STEP.map((q) => q[k]))), byZ = [1, 2, 3, 4].map((k) => curve(STEP.map((q) => q[0]), STEP.map((q) => q[k])));
const surf = (u, a) => { const l = u * LEN.at(-1), [z, t, b, w, p] = byLen.map((f) => f(l)), c = Math.cos(a), s = Math.sin(a), e = 2 / p; return [w * Math.sign(c) * Math.abs(c) ** e, (t + b) / 2 + (t - b) / 2 * Math.sign(s) * Math.abs(s) ** e, z]; };
const shape = (z) => byZ.map((f) => f(z));
/** Півширина корпусу на довжині z і висоті y. */
const halfAt = (z, y) => { const [t, b, w, p] = shape(z), k = Math.min(1, Math.abs(y - (t + b) / 2) / ((t - b) / 2)); return w * (1 - k ** p) ** (1 / p); };
const AWAY = (p) => { const [t, b] = shape(p[2]); return [p[0], p[1] - (t + b) / 2, p[2] < -3.6 ? (p[2] + 3.6) * 0.8 : 0]; };

// ---------- прорізи ----------
const { exit: { 1: EXIT }, sill: SILL, gun: { 1: GUN_AT } } = SALON.carrier, MOUNT = { at: GUN_AT };
const SIDE = (x) => 0.7 - Math.abs(x), GATE = [(SILL[1] + SILL[2]) / 2, (SILL[2] - SILL[1]) / 2], MID = (EXIT[0] - 0.8 + EXIT[1]) / 2, HALF = (EXIT[1] - EXIT[0] + 0.8) / 2, HINGE = -3.08, RUN = 2.03;
const DOOR = (x, y, z) => Math.max(rr(z, y, MID, GATE[0], HALF, GATE[1], 0.13), SIDE(x)), FRONT = (x, y, z) => Math.max(both(rr(z, y, HINGE + 0.475, 1.48, 0.475, 0.88, 0.14), 0.52 * (y - 1.62) - (z - HINGE), 0.1), 0.86 - Math.abs(x));
const GLASS = (x, y, z) => Math.min(
  Math.max(rr(Math.abs(x), y, 0.442, 1.925, 0.418, 0.465, 0.09), z + 2.66), // лобове, зі стійкою посередині
  Math.max(both(rr(y, z, 0.8, -3.7, 0.33, 0.47, 0.14), 0.17 - Math.abs(x), 0.1), z + 3.2), // великі нижні вікна: з-під ніг на борт
  Math.max(both(rr(z, y, HINGE + 0.475, 1.8, 0.425, 0.5, 0.12), 0.52 * (y - 1.62) - (z - HINGE) + 0.05, 0.08), 0.86 - Math.abs(x)),
  both(both(1.27 - y, z - HINGE - 0.52 * Math.max(0, y - 1.62) + 0.04, 0.05), Math.max(0.9 - Math.abs(x), y - 2.33), 0.05), // бічне між лобовим і дверима: до самого даху
  Math.max(rr(Math.abs(z - MID), y, 0.46, 1.78, 0.34, 0.34, 0.12), SIDE(x)), Math.max(rr(z, y, 1.9, 1.78, 0.34, 0.34, 0.12), SIDE(x)), Math.max(rr(z, y, -1.62, 1.78, 0.26, 0.34, 0.12), SIDE(x)));
const { split, sheet, rim, grid } = hullKit(surf, AWAY, [GLASS, (x, y, z) => GLASS(x, y, z) - 0.025, DOOR, FRONT], [118, 84], 0.003);

// ---------- камуфляж ----------
/** Плями: плавні хвилі трьох напрямів, межі рвані. */
const wave = (x, y, z, s) => Math.sin(z * 1.55 + y * 1.1 + s) + Math.sin(z * 0.8 - y * 1.9 + x * 0.9 + s * 2.3) + 0.7 * Math.sin(x * 2.1 + z * 2.6 + y * 0.7 + s * 1.7) + 0.35 * Math.sin(z * 5.3 + y * 4.1 + s * 3.1) + 0.28 * Math.sin(y * 6.7 - z * 3.9 + x * 3 + s);
/** Ріже трикутники сітки за f < 0: [всередині, зовні]. Завеликі спершу дрібнішають. */
export function cut(geo, f, max = 0.16) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, two = [[], []], at = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), put = (l, ...q) => { for (const v of q) l.push(v); };
  const tri = (A, B, C, deep) => {
    const e = [[A, B, C], [B, C, A], [C, A, B]].map((q) => [Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1], q[0][2] - q[1][2]), q]).sort((a, b) => b[0] - a[0])[0]; if (deep < 9 && e[0] > max) { const [X, Y, Z] = e[1], M = at(X, Y, 0.5); tri(X, M, Z, deep + 1); tri(M, Y, Z, deep + 1); return; }
    const d = [A, B, C].map((v) => f(v[0], v[1], v[2])), k = d.filter((v) => v < 0).length; if (k === 3 || !k) return put(two[k ? 0 : 1], A, B, C); const o = k === 1 ? d.findIndex((v) => v < 0) : d.findIndex((v) => v >= 0), [X, Y, Z] = [[A, B, C][o], [A, B, C][(o + 1) % 3], [A, B, C][(o + 2) % 3]], [x, y, z] = [d[o], d[(o + 1) % 3], d[(o + 2) % 3]], M = at(X, Y, x / (x - y)), N = at(X, Z, x / (x - z)); put(two[k === 1 ? 0 : 1], X, M, N); put(two[k === 1 ? 1 : 0], M, Y, Z, M, Z, N);
  };
  const v = (i) => [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)]; for (let i = 0; i < p.count; i += 3) tri(v(i), v(i + 1), v(i + 2), 0);
  return two.map((l) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((q) => q.slice(0, 3)), 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(l.flatMap((q) => q.slice(3)), 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(l.length * 2), 2)); return o; });
}
function camo(geo, tone) {
  const [main, spot, dark, low] = CAMO[tone], s = tone * 1.9 + 0.6, full = (g) => g.attributes.position.count > 0, [blot, a] = cut(geo, (x, y, z) => 1.05 - wave(x, y, z, s)), [soft, rest] = cut(a, (x, y, z) => 0.8 - wave(x + 3, y, z + 2, s + 2.4)), [belly, top] = cut(rest, (x, y, z) => y - 0.68 - 0.07 * Math.sin(z * 2.4 + s) - Math.max(0, z - 2.6) * 0.3);
  return [[blot, dark], [soft, spot], [belly, low], [top, main]].filter(([g]) => full(g)).map(([g, c]) => P('matte', g, c));
}
/** Готова частина, розфарбована камуфляжем. */
const dyed = (tone, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const g = geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s))); return camo(cut(g, inner)[1], tone); };
/** Усередині корпусу: цю частину капота відрізають, щоб не висіла зі стелі. */
const inner = (x, y, z) => { if (z > 4.2 || z < -4) return 1; const [t, b, w, p] = shape(z), c = (t + b) / 2; return (Math.abs(x) / (w - 0.03)) ** p + (Math.abs(y - c) / ((t - b) / 2 - 0.03)) ** p - 1; };

const coat = (skin, tone) => { const [seal, rest] = split(skin, (x, y, z) => GLASS(x, y, z) - 0.025); return [P('matte', sheet(seal), '#141516'), ...camo(sheet(rest), tone), P('matte', sheet(skin, -0.05, true), '#7c7d6c')]; };
function shell(tone) {
  const [door, body, cutD] = split(grid(), DOOR), [front, rest, cutF] = split(body, FRONT), [glass, skin, cutG] = split(rest, GLASS), [pane, leaf, cutP] = split(door, GLASS), [pane1, leaf1, cutP1] = split(front, GLASS), half = (l, s) => l.filter((g) => surf(...g[0])[0] * s > 0), edge = (c) => P('matte', rim(c, 0.004, -0.05), DK);
  return { body: [...coat(skin, tone), edge(cutG), edge(cutD), edge(cutF)], glass: sheet(glass, -0.02),
    doors: S2.map((s) => { const x = halfAt(MID, 1.3); return { leaf: [...coat(half(leaf, s), tone), edge(half(cutP, s)), edge(half(cutD, s)), P('metal', box(0.03, 0.035, 0.2, 0.01), ST, [s * (x + 0.025), 1.32, MID - 0.86]), P('metal', box(0.03, 0.03, 0.16, 0.008), ST, [s * (x - 0.075), 1.32, MID - 0.84]), ...[-0.7, 0.7].map((z) => P('metal', box(0.05, 0.05, 0.12, 0.01), GR, [s * (halfAt(MID, SILL[2]) + 0.01), SILL[2] + 0.02, MID + z])), ...[-0.5, 0.42].map((z) => P('matte', box(0.012, 0.32, 0.6, 0.01), '#6b6c5c', [s * (x - 0.112), 1.14, MID + z]))], glass: sheet(half(pane, s), -0.02) }; }),
    fronts: S2.map((s) => { const on = (z, y, d) => [s * (halfAt(z, y) + d), y, z]; return { at: [s * (halfAt(HINGE, 1.3) + 0.004), 0, HINGE], glass: sheet(half(pane1, s), -0.02), leaf: [...coat(half(leaf1, s), tone), edge(half(cutP1, s)), edge(half(cutF, s)), P('metal', box(0.024, 0.032, 0.16, 0.008), ST, on(-2.27, 1.2, 0.022)), ...[0.86, 1.3].map((y) => P('metal', cyl(0.016, 0.016, 0.12, 12), GR, [s * (halfAt(HINGE, y) + 0.012), y, HINGE])), P('matte', box(0.06, 0.05, 0.36, 0.018), SEATS, on(-2.6, 1.12, -0.09)), P('metal', box(0.02, 0.022, 0.13, 0.006), ST, on(-2.3, 1.2, -0.07), [0.25, 0, 0]), P('matte', box(0.045, 0.19, 0.46, 0.015), '#575a4a', on(-2.62, 0.84, -0.08))] }; }) };
}

/** Складане сидіння з тканини на рамі, turn: обличчям назад. */
const canvasSeat = (x, z, turn) => {
  const d = turn ? -1 : 1, l = [P('matte', box(0.46, 0.035, 0.42, 0.015), SEATS, [x, 0.97, z + d * 0.02]), P('matte', box(0.46, 0.62, 0.035, 0.015), SEATS, [x, 1.34, z + d * 0.25], [d * 0.1, 0, 0]), P('matte', box(0.3, 0.16, 0.05, 0.02), '#3c3f30', [x, 1.74, z + d * 0.295])];
  for (const s of S2) l.push(tube('metal', [x + s * 0.235, 0.97, z - d * 0.19], [x + s * 0.235, 0.97, z + d * 0.24], 0.013, ST), tube('metal', [x + s * 0.235, 0.97, z + d * 0.24], [x + s * 0.235, 1.68, z + d * 0.31], 0.013, ST), tube('metal', [x + s * 0.235, 0.97, z - d * 0.17], [x + s * 0.235, FLOOR, z - d * 0.05], 0.011, ST), tube('metal', [x + s * 0.235, 0.97, z + d * 0.22], [x + s * 0.235, FLOOR, z + d * 0.16], 0.011, ST), P('matte', box(0.045, 0.56, 0.01, 0.003), WEB, [x + s * 0.12, 1.34, z + d * 0.226], [d * 0.1, 0, 0]));
  l.push(P('metal', box(0.07, 0.05, 0.02, 0.006), ST, [x, 1.12, z + d * 0.2])); return l;
};
/** Поверхня підлоги чи перегородки за обрисом корпусу. */
function floorGeo(z0, z1) { const n = 40, e = Array.from({ length: n + 1 }, (_, i) => { const z = z0 + (z1 - z0) * i / n; return [Math.max(0.02, Math.min(halfAt(z, FLOOR) - 0.045, z < -3.05 ? 0.66 + (z + 3.55) * 0.7 : 2)), z]; }), s = new THREE.Shape([...e.map(([x, z]) => new THREE.Vector2(x, -z)), ...e.reverse().map(([x, z]) => new THREE.Vector2(-x, -z))]); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }).rotateX(-H).translate(0, FLOOR - 0.04, 0); }
const wallGeo = (z) => { const [t, b, w, p] = shape(z), s = new THREE.Shape(Array.from({ length: 64 }, (_, i) => { const a = i / 64 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = 2 / p; return new THREE.Vector2((w - 0.045) * Math.sign(c) * Math.abs(c) ** e, (t + b) / 2 + ((t - b) / 2 - 0.045) * Math.sign(q) * Math.abs(q) ** e); })); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }).translate(0, 0, z); };
/** Ребро шпангоута зсередини. */
const rib = (z, c = '#6a6b5b') => { const pts = Array.from({ length: 15 }, (_, i) => { const a = -0.45 + i / 14 * (Math.PI + 0.9), [t, b, w, p] = shape(z), e = 2 / p, C = Math.cos(a), S = Math.sin(a); return [(w - 0.07) * Math.sign(C) * Math.abs(C) ** e, (t + b) / 2 + ((t - b) / 2 - 0.07) * Math.sign(S) * Math.abs(S) ** e, z]; }); return pipe('matte', pts, 0.024, c, 46); };
function cabin() {
  const l = [P('matte', floorGeo(-3.55, 2.72), '#4b4d46'), P('matte', wallGeo(2.7), '#6f7060'), ...[-2.02, 1.12, 2.34].map((z) => rib(z))]; for (let i = 0; i < 15; i++) l.push(P('metal', box(1.9, 0.008, 0.022, 0.003), '#6c7072', [0, FLOOR + 0.004, -1.95 + i * 0.3])); for (const x of [-0.55, 0, 0.55]) for (const z of [-0.9, 0.1, 1.1]) l.push(P('metal', torus(0.035, 0.007, 14), ST, [x, FLOOR + 0.012, z], [H, 0, 0]));
  // Кабіна пілотів: дві дошки, стояк, верхній пульт, педалі
  const dash = [P('matte', box(1.86, 0.3, 0.22, 0.07), '#232527', [0, 1.1, -3.5]), ...PANELS.flatMap(dashPlate), P('matte', box(0.3, 0.42, 0.14, 0.02), '#202325', [0, 1.27, -3.34], [-RAKE, 0, 0]), ...[1.38, 1.27, 1.16].map((y, i) => P('glow', box(0.17, 0.05, 0.006), ['#22372a', '#3b3320', '#20303a'][i], [0, y, -3.262 - (y - 1.27) * 0.36], [-RAKE, 0, 0])), P('matte', box(0.28, 0.5, 0.6, 0.03), '#2b2d2f', [0, 0.84, -3.1]), P('matte', box(0.26, 0.16, 1, 0.03), '#2b2d2f', [0, 0.72, -2.5]),
    ...Array.from({ length: 18 }, (_, i) => { const x = -0.08 + (i % 3) * 0.08, z = -2.9 + Math.floor(i / 3) * 0.12; return [P('metal', cyl(0.009, 0.009, 0.006, 8), ST, [x, 0.803, z]), i % 4 ? P('metal', cyl(0.003, 0.005, 0.026, 8), i === 5 ? '#a8342a' : '#c5c9ca', [x, 0.816, z], [i % 2 ? 0.4 : -0.4, 0, 0]) : P('matte', cyl(0.014, 0.016, 0.02, 14), '#0f1011', [x, 0.813, z])]; }).flat(), P('matte', box(0.62, 0.07, 0.56, 0.025), '#2b2d2f', [0, 2.47, -2.5], [0.06, 0, 0]), ...Array.from({ length: 16 }, (_, i) => P('metal', cyl(0.004, 0.006, 0.03, 8), i === 3 ? '#a8342a' : '#c5c9ca', [-0.21 + (i % 8) * 0.06, 2.425, -2.62 + Math.floor(i / 8) * 0.14], [0.4, 0, 0])),
    ...S2.flatMap((s) => S2.map((q) => P('metal', box(0.1, 0.15, 0.016, 0.005), ST, [s * 0.5 + q * 0.12, FLOOR + 0.14, -3.45], [-0.5, 0, 0])))]; l.push(...dash, ...seat(-0.5, -2.12, '#33352c'), ...seat(0.5, -2.12, '#33352c'));
  // Салон: два ряди спинами до кабіни й до хвоста, поруччя на стелі, аптечка, вогнегасник, світло
  for (const z of [-1.75, 1.85]) for (const x of [-0.81, -0.27, 0.27, 0.81]) l.push(...canvasSeat(x, z, z < 0)); for (const s of S2) { l.push(tube('metal', [s * 0.3, 2.44, -1.3], [s * 0.3, 2.44, 1.6], 0.014, ST), ...[-1.2, 0.1, 1.5].map((z) => tube('metal', [s * 0.3, 2.44, z], [s * 0.3, 2.6, z], 0.01, ST)), P('matte', box(0.05, 0.03, 3.4, 0.01), '#33352f', [s * 0.72, 2.5, 0.1])); for (const z of [-0.8, 0, 0.8]) l.push(P('matte', torus(0.045, 0.01, 16), '#2a2b26', [s * 0.3, 2.35, z], [0, H, 0]), P('matte', box(0.02, 0.06, 0.03, 0.005), '#2a2b26', [s * 0.3, 2.42, z])); }
  l.push(P('matte', box(0.34, 0.24, 0.09, 0.02), '#7e2c24', [-0.55, 2.12, 2.62]), P('label', box(0.05, 0.15, 0.01), '#e9e6da', [-0.55, 2.12, 2.572]), P('label', box(0.15, 0.05, 0.01), '#e9e6da', [-0.55, 2.12, 2.571]), P('paint', cap(0.06, 0.28), '#a3291f', [0.6, 2.08, 2.6]), P('metal', cyl(0.02, 0.02, 0.05, 10), DK, [0.6, 2.3, 2.6]), ...[-0.4, 0.7].map((z) => P('glow', box(0.12, 0.016, 0.3, 0.006), '#6b6650', [0, 2.585, z])));
  return l;
}
function frame(tone) {
  const c = CAMO[tone], main = c[0], l = [], paint = (...a) => l.push(...dyed(tone, ...a));
  // Двигуни по боках щогли: капоти, забірники, вихлопи вбік
  for (const s of S2) {
    paint(cap(0.34, 1.75), [s * 0.6, 2.86, 0.7], [H, 0, 0], [1, 1, 0.92]); l.push(P('metal', torus(0.255, 0.035, 30), GR, [s * 0.6, 2.87, -0.43]), P('matte', cyl(0.25, 0.25, 0.02, 30), '#0b0c0c', [s * 0.6, 2.87, -0.45], [H, 0, 0]), P('metal', cap(0.07, 0.1), ST, [s * 0.6, 2.87, -0.48], [H, 0, 0]), ...Array.from({ length: 8 }, (_, i) => P('metal', box(0.17, 0.008, 0.04, 0.002), '#54595b', [s * 0.6 + Math.cos(i * Math.PI / 4) * 0.155, 2.87 + Math.sin(i * Math.PI / 4) * 0.155, -0.465], [0, 0.5, i * Math.PI / 4], [1, 1, 1])));
    l.push(tube('metal', [s * 0.66, 2.9, 1.7], [s * 0.98, 2.98, 2.12], 0.17, '#3f3b36', 0.19, 26), tube('matte', [s * 0.975, 2.979, 2.113], [s * 0.985, 2.981, 2.127], 0.176, '#050505', 0.176, 24), ...Array.from({ length: 7 }, (_, i) => P('matte', box(0.02, 0.13, 0.045, 0.006), '#121312', [s * 0.928, 2.88, 0.35 + i * 0.1], [0, 0, s * 0.1])), ...[0.02, 1.18].map((z) => P('matte', torus(0.342, 0.006, 36), '#25271f', [s * 0.6, 2.86, z], [0, 0, 0], [1, 0.92, 1])));
  }
  paint(ball(1, 5), [0, 2.78, 0.5], [0, 0, 0], [0.42, 0.62, 1.75]); paint(ball(1, 5), [0, 2.62, 2.3], [-0.04, 0, 0], [0.5, 0.24, 1.9]);
  // Щогла: нерухома частина, автомат перекосу, тяги
  l.push(tube('metal', [0, 3.2, 0], [0, 3.76, 0], 0.085, ST), P('metal', cyl(0.24, 0.27, 0.05, 32), GR, [0, 3.44, 0]), P('metal', cyl(0.2, 0.2, 0.03, 32), ST, [0, 3.49, 0]), ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2; return tube('metal', [Math.cos(a) * 0.21, 3.47, Math.sin(a) * 0.21], [Math.cos(a) * 0.2, 3.7, Math.sin(a) * 0.2], 0.013, ST); }));
  // Хвіст: киль, стабілізатор, редуктор, жовта смуга обережності перед гвинтом
  paint(profile([[8.25, 2.3], [8.85, 2.62], [9.15, 3.92], [9.68, 3.98], [9.82, 3.4], [9.66, 2.1], [9.52, 1.62], [9.18, 1.66], [8.9, 1.95]], 0.13, 0.035)); paint(box(3.3, 0.06, 0.52, 0.025), [0, 2.16, 8.72]); paint(ball(0.2, 4), [0, 3.74, 9.42], [0, 0, 0], [0.9, 0.9, 1.35]); paint(ball(0.2, 3), [0, 2.2, 9.35]); l.push(tube('metal', [0.1, 3.72, 9.42], [0.3, 3.72, 9.42], 0.065, ST, 0.045)); { const [t, b, w] = shape(7.75); l.push(P('matte', cyl(1, 1, 0.16, 40, 1, true), '#c99a2e', [0, (t + b) / 2, 7.75], [H, 0, 0], [w + 0.006, 1, (t - b) / 2 + 0.006])); }
  // Шасі: головні стійки збоку, хвостове колесо
  for (const s of S2) { l.push(P('matte', cyl(0.36, 0.36, 0.22, 34), '#1e1f1f', [s * 1.45, 0.36, -1.9], [0, 0, H]), P('matte', torus(0.3, 0.075, 34), '#1b1c1c', [s * 1.4, 0.36, -1.9], [0, H, 0]), P('matte', torus(0.3, 0.075, 34), '#1b1c1c', [s * 1.5, 0.36, -1.9], [0, H, 0]), P('metal', cyl(0.19, 0.19, 0.235, 26), '#7f8681', [s * 1.45, 0.36, -1.9], [0, 0, H]), ...Array.from({ length: 6 }, (_, i) => P('metal', cyl(0.014, 0.014, 0.01, 8), ST, [s * 1.572, 0.36 + Math.sin(i * 1.047) * 0.12, -1.9 + Math.cos(i * 1.047) * 0.12], [0, 0, H])), tube('metal', [s * 1.34, 0.36, -1.9], [s * 1.02, 0.78, -1.75], 0.06, GR), tube('metal', [s * 1.34, 0.38, -1.9], [s * 0.95, 0.66, -2.35], 0.035, GR), tube('metal', [s * 1.3, 0.42, -1.9], [s * 1.2, 1.18, -1.84], 0.045, ST, 0.058)); paint(box(0.16, 0.3, 0.9, 0.07), [s * 1.16, 0.78, -1.85]); }
  l.push(P('matte', torus(0.17, 0.07, 26), '#1b1c1c', [0, 0.24, 6], [0, H, 0]), P('metal', cyl(0.11, 0.11, 0.12, 20), '#7f8681', [0, 0.24, 6], [0, 0, H]), ...S2.map((s) => tube('metal', [s * 0.09, 0.24, 6], [s * 0.07, 0.72, 5.82], 0.02, GR)), tube('metal', [0, 0.7, 5.82], [0, 1.66, 5.5], 0.05, GR), tube('metal', [0, 0.8, 5.8], [0, 1.75, 6.5], 0.025, GR));
  // Рейки дверей, підніжки, антени, заклепані шви, вогні, фара, приймачі тиску
  for (const s of S2) { const x = halfAt(1, SILL[2] + 0.04); l.push(P('metal', box(0.045, 0.03, 4, 0.008), '#33362e', [s * (x + 0.012), SILL[2] + 0.06, 0.86]), P('metal', box(0.035, 0.025, 4, 0.008), '#33362e', [s * (halfAt(1, 0.6) + 0.01), 0.58, 0.86]), P('metal', box(0.2, 0.03, 0.5, 0.01), DK, [s * 1.24, 0.44, MID + 0.4]), P('metal', box(0.2, 0.03, 0.34, 0.01), DK, [s * 1.2, 0.5, -2.62]), tube('metal', [s * 1.18, 0.44, MID + 0.4], [s * 1.05, 0.56, MID + 0.4], 0.014, GR), tube('metal', [s * 0.3, 0.98, -4.5], [s * 0.3, 0.98, -4.85], 0.011, ST), P('glow', ball(0.03, 2), s < 0 ? '#c22f22' : '#2fae55', [s * 1.66, 2.16, 8.72]), P('metal', cyl(0.07, 0.07, 0.02, 20), ST, [s * (halfAt(2.95, 1.5) + 0.006), 1.5, 2.95], [0, 0, H])); }
  for (const z of [-2.06, 1.3, 2.75, 3.9, 5.1, 6.4]) { const [t, b, w, p] = shape(z), e = 2 / p; l.push(P('matte', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a); return new THREE.Vector3(w * Math.sign(C) * Math.abs(C) ** e, (t + b) / 2 + (t - b) / 2 * Math.sign(S) * Math.abs(S) ** e, z); }), true), 110, 0.0055, 5), '#25271f')); }
  l.push(P('metal', cyl(0.14, 0.14, 0.06, 26), DK, [0, 0.575, -3.55], [0.3, 0, 0]), P('glow', ball(0.028, 2), '#e8e8e0', [0, 2.3, 9.62]), P('matte', profile([[3.2, 2.6], [3.42, 2.98], [3.6, 2.98], [3.58, 2.6]], 0.03, 0.008), DK), tube('matte', [0, 0.52, 3.05], [0, 0.34, 3.35], 0.008, DK), pipe('matte', [[0, 2.5, 4.6], [0.02, 2.72, 5.1], [0.02, 2.72, 7.2], [0, 2.5, 7.7]], 0.009, DK, 40));
  return l;
}
/** Бортовий кулемет на вертлюзі: group крутиться вбік, gun угору-вниз; руки стрільця тягнуться до grips. */
function turret(up, s) {
  const o = { side: s, yaw: new THREE.Group(), pitch: new THREE.Group(), kick: 0, a: 0, b: 0 }, mesh = (g, to) => { const q = new THREE.Mesh(g, MATS); q.castShadow = q.receiveShadow = true; to.add(q); return q; }; const [x, y, z] = MOUNT.at;
  mesh(once(`post${s}`, () => merge([P('metal', cyl(0.11, 0.13, 0.025, 20), GR, [s * x, FLOOR + 0.012, z]), tube('metal', [s * x, FLOOR, z], [s * x, y - 0.13, z], 0.032, GR), tube('metal', [s * (x - 0.02), 1.15, z], [s * (x - 0.34), FLOOR, z + 0.02], 0.016, ST), P('metal', cyl(0.05, 0.05, 0.05, 16), ST, [s * x, y - 0.13, z])])), up);
  o.yaw.position.set(s * x, y, z); up.add(o.yaw); mesh(once('fork', () => merge([P('metal', box(0.13, 0.02, 0.07, 0.006), GR, [0, -0.1, 0]), ...S2.map((q) => P('metal', box(0.014, 0.12, 0.05, 0.005), GR, [q * 0.058, -0.045, 0])), P('metal', cyl(0.014, 0.014, 0.14, 12), ST, [0, -0.005, 0], [0, 0, H])])), o.yaw); o.yaw.add(o.pitch); o.slide = new THREE.Group(); o.pitch.add(o.slide);
  const g = itemModel({ item: 'pkm', ammo: 100, att: {} }); g.position.set(0, -0.05, 0.03); o.slide.add(g); mesh(once('belt', () => merge([P('metal', box(0.12, 0.17, 0.22, 0.012), '#4a4f38', [-0.13, -0.13, -0.02]), P('metal', box(0.125, 0.012, 0.226, 0.004), '#363a2a', [-0.13, -0.045, -0.02]), ...Array.from({ length: 7 }, (_, i) => P('metal', cyl(0.0065, 0.0065, 0.07, 8), '#b08a3e', [-0.1 + i * 0.013, -0.035 + Math.sin(i * 0.5) * 0.03, -0.03], [H, 0, 0]))])), o.slide);
  o.hold = [new THREE.Vector3(-0.01, -0.07, 0.24), new THREE.Vector3(0, -0.1, 0.05)]; return o;
}
/** Вільний кулемет: за зачинених дверей лежить уздовж борту, за відчинених дивиться вниз назовні. */
export function aimGuns(o, r, aims, dt) {
  for (const q of o.guns) { const on = !!r[q.side < 0 ? 'doorL' : 'doorR'], A = aims?.[q.side], [a, b] = !on ? [0, -0.02] : A ? [-q.side * H + A[0], A[1]] : [-q.side * H, -0.3], k = Math.min(1, dt * (A && on ? 18 : 5)); q.a += (a - q.a) * k; q.b += (b - q.b) * k; q.kick = Math.max(0, q.kick - dt * 9); q.yaw.rotation.y = q.a; q.pitch.rotation.x = q.b; q.slide.position.z = q.kick * 0.03; }
}
export function buildCarrier(tone = 0) {
  tone %= 5; const made = once(`c${tone}`, () => { const s = shell(tone); return { hull: merge([...s.body, ...frame(tone), ...cabin()]), glass: s.glass, doors: s.doors.map((d) => ({ leaf: merge(d.leaf), glass: d.glass })), fronts: s.fronts.map((d) => ({ at: d.at, leaf: merge(d.leaf).translate(-d.at[0], 0, -d.at[2]), glass: d.glass.translate(-d.at[0], 0, -d.at[2]) })) }; });
  const o = assemble(made, { kind: 'carrier', mast: MAST, R: CARRIER.rotor, n: 5, chord: 0.36, tail: TAIL, small: 1.25, tails: 4, stick: [-0.5, FLOOR, -2.86], lever: [-0.83, FLOOR + 0.1, -2.1], panels: PANELS, lens: [0, 0.545, -3.56], beacon: [0, 2.98, 2.9] }); o.run = RUN; o.guns = S2.map((s) => turret(o.tilt, s)); return o;
}
