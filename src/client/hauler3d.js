import * as THREE from 'three';
import { HAULER } from '../sim/config.js';
import { HOLD, rampTurn } from '../sim/hold.js';
import { PLACES } from '../sim/rides.js';
import { MATS, P, ball, box, cap, cyl, merge, profile, torus } from './parts.js';
import { RAKE, assemble, both, dashPlate, once, pipe, rr, seat, tube } from './heli3d.js';
import { curve, cut } from './carrier3d.js';
import { hullKit } from './hullkit.js';

/*
 * Важкий вантажний гелікоптер «Рогач» (політ рахує sim/heli.js, відсік і рампу sim/hold.js: габарити HOLD мають збігатися). Модель своя, нічого зі справжніх машин не повторює.
 * Корпус: перерізи STEP уздовж довжини. Нуль на землі під гвинтом, перед до -z. Ззаду знизу в обшивці отвір (GAP), його закриває рампа: окрема плита на завісах (o.ramp), у піднятому стані вона і є низом корпусу.
 * Камуфляж власний: косі рвані смуги (stripe), ріже готові шматки, тож іде через двері, рампу й балку без швів.
 */
const H = Math.PI / 2, S2 = [-1, 1], DK = '#1b1c1e', ST = '#8b9092', GR = '#4c5154', WEB = '#b8622a', CLOTH = '#4a4d3a', LIN = '#7a7b6c', F = HOLD.floor;
/** Камуфляжі: [основна, смуга, темна смуга, низ]. */
const CAMO = [['#5d6350', '#7d7657', '#34382f', '#6d7166'], ['#a3926b', '#80704e', '#665a42', '#b0a589'], ['#69747a', '#4d5a62', '#343c42', '#87908f'], ['#48503e', '#5f6549', '#22261f', '#565c50'], ['#6f6a5a', '#8b7c5c', '#40382e', '#7b7a6c']];
export const MAST = [0, 6.3, 0], TAIL = [0.42, 6.95, 14.15], PANELS = [[-0.74, 1.53, -8.12], [0.74, 1.53, -8.12]];

/** Дзеркала пілотів: два бічні на виносних кронштейнах (борт, колеса, земля) і середнє над склом, у яке видно відсік. Малює їх mirrors.js, лад полів той самий, що в авто. */
const SIDE = [2.25, 2.08, -8.5], TOP = [0, 2.6, -8.02], FACE = 0.62, NOD = 0.24, WIDEN = [1.6, 3.9], INSIDE = [2.1, 3];
export const GLASSES = { ...Object.fromEntries([['L', -1], ['R', 1]].map(([k, s]) => [k, { on: 'tilt', p: [s * SIDE[0] - s * Math.sin(FACE) * 0.032, SIDE[1], SIDE[2] + Math.cos(FACE) * 0.032], yaw: -s * FACE, near: 0.1, size: WIDEN, fov: 46, out: 0.16, down: 0.2 }])), C: { on: 'tilt', p: [TOP[0], TOP[1] - Math.sin(NOD) * 0.02, TOP[2] + Math.cos(NOD) * 0.02], tilt: NOD, near: 0.08, size: INSIDE, fov: 32, down: 0.2, drop: 0 } };
function glasses() {
  const l = [P('matte', box(0.219 * INSIDE[0] + 0.03, 0.047 * INSIDE[1] + 0.03, 0.03, 0.012), DK, TOP, [NOD, 0, 0]), P('metal', box(0.219 * INSIDE[0], 0.047 * INSIDE[1], 0.004, 0.001), '#c3d0d4', [0, TOP[1] - Math.sin(NOD) * 0.016, TOP[2] + Math.cos(NOD) * 0.016], [NOD, 0, 0]), tube('metal', [0, TOP[1] + 0.04, TOP[2] - 0.01], [0, TOP[1] + 0.2, TOP[2] + 0.06], 0.012, GR)], w = 0.149 * WIDEN[0], h = 0.094 * WIDEN[1];
  for (const s of S2) { const [x, y, z] = [s * SIDE[0], SIDE[1], SIDE[2]], on = (Y, Z) => [s * (halfAt(Z, Y) - 0.02), Y, Z]; l.push(P('matte', box(w + 0.05, h + 0.05, 0.05, 0.022), DK, [x, y, z], [0, -s * FACE, 0]), P('metal', box(w, h, 0.004, 0.001), '#c3d0d4', [x - s * Math.sin(FACE) * 0.028, y, z + Math.cos(FACE) * 0.028], [0, -s * FACE, 0]), pipe('metal', [on(1.55, -8.3), [s * 1.75, 1.6, -8.4], [x - s * 0.06, 1.72, z - 0.03], [x, 1.95, z - 0.035]], 0.016, DK, 24)); }
  return l;
}

/** Перерізи: [z, верх, низ, півширина, степінь овалу]. */
const STEP = [[-9.12, 1.5, 1.44, 0.04, 2.2], [-9.08, 1.68, 1.22, 0.42, 2.3], [-8.92, 1.86, 0.98, 0.84, 2.5], [-8.66, 2.08, 0.78, 1.16, 2.7], [-8.3, 2.55, 0.62, 1.38, 2.9], [-7.9, 3.08, 0.5, 1.52, 3.1], [-7.5, 3.42, 0.44, 1.63, 3.4], [-6.95, 3.68, 0.4, 1.76, 3.9], [-6.3, 4.16, 0.4, 1.92, 4.6], [-5.5, 4.86, 0.4, 2.02, 5.4], [-4.7, 5.14, 0.4, 2.05, 6], [0, 5.15, 0.4, 2.05, 6], [4.5, 5.15, 0.42, 2.05, 6], [5.2, 5.15, 1.32, 2.04, 6], [6.2, 5.15, 2.78, 2, 6], [7.1, 5.15, 4.08, 1.84, 5], [7.9, 5.16, 4.34, 1.3, 3.4], [9.2, 5.18, 4.42, 0.74, 2.6], [11.2, 5.22, 4.52, 0.46, 2.2], [13.4, 5.28, 4.68, 0.3, 2.1], [14, 5.28, 4.74, 0.2, 2]];
const LEN = STEP.reduce((l, q, i) => { l.push(i ? l[i - 1] + Math.hypot(q[0] - STEP[i - 1][0], (q[1] - STEP[i - 1][1]) * 0.8, (q[3] - STEP[i - 1][3]) * 0.6) : 0); return l; }, []);
const byLen = [0, 1, 2, 3, 4].map((k) => curve(LEN, STEP.map((q) => q[k]))), byZ = [1, 2, 3, 4].map((k) => curve(STEP.map((q) => q[0]), STEP.map((q) => q[k])));
const surf = (u, a) => { const l = u * LEN.at(-1), [z, t, b, w, p] = byLen.map((f) => f(l)), c = Math.cos(a), s = Math.sin(a), e = 2 / p; return [w * Math.sign(c) * Math.abs(c) ** e, (t + b) / 2 + (t - b) / 2 * Math.sign(s) * Math.abs(s) ** e, z]; };
const shape = (z) => byZ.map((f) => f(z)), halfAt = (z, y) => { const [t, b, w, p] = shape(z), k = Math.min(1, Math.abs(y - (t + b) / 2) / ((t - b) / 2)); return w * (1 - k ** p) ** (1 / p); };
const AWAY = (p) => { const [t, b] = shape(p[2]); return [p[0], p[1] - (t + b) / 2, p[2] < -8.2 ? (p[2] + 8.2) * 0.8 : 0]; };

// ---------- прорізи ----------
const WIDE = HOLD.wall - 0.03, HINGE = -7.78, DZ = [HINGE, -6.66], DY = [0.8, 3.26], [CZ0, CZ1, CY0, CY1] = HOLD.hatch, mid = ([a, b]) => (a + b) / 2, half = ([a, b]) => (b - a) / 2;
/** Отвір рампи. */
const GAP = (x, y, z) => Math.max(Math.abs(x) - WIDE, HOLD.z1 + 0.02 - z, z - 7.16, y - 4.5);
/** Передні двері стоять рівно навпроти крісел пілотів, верх зрізано за лобовою стійкою. */
const SLANT = (y, z) => 0.55 * (y - 2.1) - (z - HINGE), FRONT = (x, y, z) => Math.max(DOORF(y, z), 1.05 - Math.abs(x));
/** Бокові двері відсіку (HOLD.hatch), відсувні, з вікном. */
const DOORF = (y, z) => both(rr(z, y, mid(DZ), mid(DY), half(DZ), half(DY), 0.2), SLANT(y, z), 0.1), CREW = (x, y, z) => Math.max(rr(z, y, mid([CZ0, CZ1]), mid([CY0, CY1]), half([CZ0, CZ1]), half([CY0, CY1]), 0.14), 1.2 - Math.abs(x));
const post = (x, y, z) => Math.abs(Math.abs(x) - 0.98 - (z + 8.6) * 0.16) - 0.015;
const GLASS = (x, y, z) => Math.min(
  Math.max(both(both(1.5 + 0.1 * Math.abs(x) - y, z - HINGE - 0.55 * Math.max(0, y - 2.1) + 0.035, 0.05), 0.014 - Math.abs(x), 0.02), -post(x, y, z)), // лобове на всю ширину, стійки тонкі, боком заходить до дверей
  Math.max(both(rr(y, z, 1.08, -8.42, 0.33, 0.6, 0.15), 0.16 - Math.abs(x), 0.08), Math.abs(x) - 1.6), // нижні вікна під ногами й на бортах носа
  Math.max(both(both(z + 6.7, SLANT(y, z) + 0.04, 0.05), 0.64 - y, 0.12), 1.1 - Math.abs(x), 0.03 - Math.abs(DOORF(y, z) + 0.01)), // увесь бік кабіни зі скла: двері, під дверима й над ними до самого даху, лишається тонка рама дверей
  Math.max(rr(Math.abs(x), z, 0.62, -7.08, 0.44, 0.38, 0.1), 3 - y), // стеля над пілотами
  Math.max(rr(z, y, mid([CZ0, CZ1]), 2.4, 0.25, 0.32, 0.12), 1.2 - Math.abs(x)),
  ...[-4.95, -2.9, -0.85, 1.2, 3.25].map((c) => Math.max(rr(z, y, c, 2.72, 0.27, 0.27, 0.2), 1.2 - Math.abs(x))));
const { split, sheet, rim, grid } = hullKit(surf, AWAY, [GLASS, (x, y, z) => GLASS(x, y, z) - 0.017, GAP, FRONT, CREW, (x, y, z) => Math.abs(CREW(x, y, z)) - 0.02], [150, 92], 0.003);

// ---------- камуфляж ----------
const stripe = (x, y, z, s) => Math.sin(z * 1.15 - y * 1.5 + s + 0.8 * Math.sin(y * 1.4 + s * 2)) + 0.5 * Math.sin(z * 2.3 + y * 0.9 + x * 0.8 + s * 3.1) + 0.22 * Math.sin(y * 7.1 + z * 4.3 + s) + 0.16 * Math.sin(z * 11 - y * 5 + x * 3);
const BELLY = (x, y, z) => y - 0.86 - 0.06 * Math.sin(z * 1.7) - Math.max(0, z - HOLD.z1) * 1.25 + Math.max(0, z - 7.4) * 1.12;
function camo(geo, tone) {
  const [main, band, dark, low] = CAMO[tone], s = tone * 1.7 + 0.4, [mark, all] = cut(geo, (x, y, z) => Math.abs(z - 11) - 0.13, 0.3), [blot, a] = cut(all, (x, y, z) => 0.92 - stripe(x, y, z, s), 0.3), [soft, rest] = cut(a, (x, y, z) => 0.72 - stripe(x, y + 1.3, z + 2.1, s + 2.6), 0.3), [belly, top] = cut(rest, BELLY, 0.3);
  return [[mark, '#c99a2e'], [blot, dark], [soft, band], [belly, low], [top, main]].filter(([g]) => g.attributes.position.count > 0).map(([g, c]) => P('matte', g, c));
}
const moved = (geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const g = geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s))); return g; };
/** Усередині корпусу: цю частину капота відрізають, щоб не висіла зі стелі. */
const inner = (x, y, z) => { if (z > 7 || z < -6.6) return 1; const [t, b, w, p] = shape(z), c = (t + b) / 2; return (Math.abs(x) / (w - 0.03)) ** p + (Math.abs(y - c) / ((t - b) / 2 - 0.03)) ** p - 1; };
const dyed = (tone, geo, ...at) => camo(cut(moved(geo, ...at), inner, 0.3)[1], tone);
const coat = (skin, tone) => { const [seal, rest] = split(skin, (x, y, z) => Math.min(GLASS(x, y, z) - 0.017, Math.abs(CREW(x, y, z)) - 0.02)); return [P('matte', sheet(seal), '#141516'), ...camo(sheet(rest), tone), P('matte', sheet(skin, -0.06, true), LIN)]; };

function shell(tone) {
  const [, closed, cutR] = split(grid(), GAP), [front, plain, cutF] = split(closed, FRONT), [crew, rest, cutC] = split(plain, CREW), [cpane, cleaf, cutW] = split(crew, GLASS), [glass, skin, cutG] = split(rest, GLASS), [pane, leaf, cutP] = split(front, GLASS), side = (l, s) => l.filter((g) => surf(...g[0])[0] * s > 0), edge = (c) => P('matte', rim(c, 0.004, -0.06), DK);
  return { body: [...coat(skin, tone), edge(cutG), edge(cutR), edge(cutF), edge(cutC)], glass: sheet(glass, -0.02), doors: S2.map((s) => ({ glass: sheet(side(cpane, s), -0.02), leaf: [...coat(side(cleaf, s), tone), edge(side(cutW, s)), edge(side(cutC, s)), P('metal', box(0.026, 0.04, 0.2, 0.01), ST, [s * (halfAt(CZ0 + 0.14, 1.75) + 0.026), 1.75, CZ0 + 0.14]), P('metal', box(0.026, 0.2, 0.034, 0.01), ST, [s * (halfAt(CZ0 + 0.12, 1.5) - 0.085), 1.5, CZ0 + 0.12])] })), fronts: S2.map((s) => { const on = (z, y, d) => [s * (halfAt(z, y) + d), y, z]; return { at: [s * (halfAt(HINGE, 1.5) + 0.004), 0, HINGE], glass: sheet(side(pane, s), -0.02), leaf: [...coat(side(leaf, s), tone), edge(side(cutP, s)), edge(side(cutF, s)), P('metal', box(0.024, 0.034, 0.17, 0.008), ST, on(DZ[1] - 0.12, 1.06, 0.024)), ...[1.1, 1.7].map((y) => P('metal', cyl(0.018, 0.018, 0.14, 12), GR, [s * (halfAt(HINGE, y) + 0.012), y, HINGE])), P('metal', box(0.02, 0.024, 0.15, 0.006), ST, on(DZ[1] - 0.16, 1.07, -0.09), [0.25, 0, 0])] }; }) };
}
/** Обрис корпусу поперек на довжині z, вужчий на d. */
const outline = (z, d, n = 72) => { const [t, b, w, p] = shape(z), e = 2 / p; return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [(w - d) * Math.sign(c) * Math.abs(c) ** e, (t + b) / 2 + ((t - b) / 2 - d) * Math.sign(q) * Math.abs(q) ** e]; }); };
/** Перегородка з прорізом [пів ширини, знизу, згори]. */
function bulkhead(z, [w, y0, y1]) { const s = new THREE.Shape(outline(z, 0.05).map(([x, y]) => new THREE.Vector2(x, y))), h = new THREE.Path(); h.moveTo(-w, y0); h.lineTo(w, y0); h.lineTo(w, y1 - 0.2); h.quadraticCurveTo(w, y1, w - 0.2, y1); h.lineTo(-w + 0.2, y1); h.quadraticCurveTo(-w, y1, -w, y1 - 0.2); h.lineTo(-w, y0); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, z); }
function floorGeo(z0, z1) { const n = 46, e = Array.from({ length: n + 1 }, (_, i) => { const z = z0 + (z1 - z0) * i / n; return [Math.max(0.02, Math.min(halfAt(z, F) - 0.05, 1.9)), z]; }), s = new THREE.Shape([...e.map(([x, z]) => new THREE.Vector2(x, -z)), ...e.reverse().map(([x, z]) => new THREE.Vector2(-x, -z))]); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).rotateX(-H).translate(0, F - 0.05, 0); }
const rib = (z) => pipe('matte', Array.from({ length: 23 }, (_, i) => { const a = -0.62 + i / 22 * (Math.PI + 1.24), [t, b, w, p] = shape(z), e = 2 / p, C = Math.cos(a), S = Math.sin(a); return [(w - 0.09) * Math.sign(C) * Math.abs(C) ** e, (t + b) / 2 + ((t - b) / 2 - 0.09) * Math.sign(S) * Math.abs(S) ** e, z]; }), 0.04, '#686a5c', 60);

function cabin() {
  const l = [P('matte', floorGeo(-8.45, HOLD.z1), '#4b4d47'), P('matte', bulkhead(-6.6, [0.72, F - 0.05, 2.95]), '#6d6f60'), P('matte', new THREE.ShapeGeometry(new THREE.Shape(outline(7.2, 0.05).map(([x, y]) => new THREE.Vector2(x, y)))).rotateY(Math.PI).toNonIndexed().translate(0, 0, 7.2), '#6d6f60'), ...[-5.5, -3.9, -1.9, 0.2, 2.3, 4.3].map(rib)];
  // Відсік: смуги від ковзання, кільця для ременів, колесовідбійні бруси, дроти й світло
  for (let i = 0; i < 29; i++) l.push(P('metal', box(3.3, 0.008, 0.026, 0.003), '#6c7072', [0, F + 0.004, -3.85 + i * 0.3])); for (const x of S2) { l.push(P('metal', box(0.07, 0.16, 8.5, 0.02), '#55585a', [x * 1.8, F + 0.09, 0.3]), P('matte', box(0.012, 0.05, 8.3, 0.004), '#c99a2e', [x * 1.762, F + 0.1, 0.3]), P('matte', box(0.09, 0.07, 8.4, 0.02), '#33352f', [x * 1.9, 4.42, 0.2]), pipe('matte', [[x * 1.95, 3.5, -5.2], [x * 1.95, 3.56, -2], [x * 1.95, 3.48, 1], [x * 1.95, 3.54, 4.2]], 0.022, '#26272a', 40), pipe('metal', [[x * 1.95, 3.3, -5.2], [x * 1.95, 3.3, 4.2]], 0.016, '#9a5a2e', 30)); for (let i = 0; i < 6; i++) l.push(P('metal', torus(0.05, 0.011, 16), ST, [x * 1.58, F + 0.016, -3.4 + i * 1.5], [H, 0, 0]), P('metal', box(0.09, 0.01, 0.12, 0.004), GR, [x * 1.58, F + 0.006, -3.4 + i * 1.5])); }
  for (const z of [-5, -2.9, -0.8, 1.3, 3.4]) l.push(P('glow', box(0.16, 0.02, 0.5, 0.008), '#77725a', [0, 4.98, z]), P('matte', box(0.22, 0.03, 0.56, 0.01), '#33352f', [0, 5, z]));
  for (const s of S2) for (const z of [-2.9, -0.85, 1.2, 3.25]) l.push(P('matte', box(0.03, 0.9, 1.5, 0.03), '#62645a', [s * 1.9, 1.75, z]), ...[0.5, 0.9].map((y) => P('matte', box(0.008, 0.02, 1.46, 0.003), '#55574d', [s * 1.882, 1.25 + y, z])));
  // Щит рампи: дві кнопки, лампа, важіль
  const [px, py, pz] = HOLD.panel; l.push(P('metal', box(0.07, 0.42, 0.32, 0.015), '#54595b', [px - 0.06, py + F, pz]), P('matte', box(0.01, 0.1, 0.24, 0.002), '#d9b23a', [px - 0.022, py + F + 0.13, pz]), ...[-0.07, 0.07].map((z, i) => P('matte', cyl(0.028, 0.03, 0.03, 18), i ? '#3f8a4a' : '#a8342a', [px - 0.012, py + F - 0.01, pz + z], [0, 0, H])), P('glow', ball(0.014, 2), '#ffb54a', [px - 0.018, py + F - 0.11, pz]), pipe('matte', [[px - 0.07, py + F + 0.2, pz], [px - 0.12, py + F + 0.7, pz], [-1.86, 3.5, pz - 0.1]], 0.014, DK, 20));
  // Лавки екіпажу вздовж бортів
  for (const s of S2) { l.push(P('matte', box(0.46, 0.04, 1.62, 0.018), CLOTH, [s * 1.47, F + 0.43, -4.73]), P('matte', box(0.03, 0.62, 1.62, 0.012), CLOTH, [s * 1.8, F + 0.86, -4.73], [0, 0, s * 0.1]), tube('metal', [s * 1.25, F + 0.42, -5.53], [s * 1.25, F + 0.42, -3.93], 0.016, ST), tube('metal', [s * 1.83, F + 1.18, -5.53], [s * 1.83, F + 1.18, -3.93], 0.014, ST)); for (const [x, , z] of PLACES.hauler.slice(2)) if (x * s > 0) l.push(tube('metal', [s * 1.26, F + 0.42, z - 0.27], [s * 1.26, F, z - 0.22], 0.012, ST), P('matte', box(0.012, 0.56, 0.05, 0.003), '#5b5e45', [s * 1.775, F + 0.84, z + 0.12], [0, 0, s * 0.1]), P('matte', box(0.012, 0.56, 0.05, 0.003), '#5b5e45', [s * 1.775, F + 0.84, z - 0.12], [0, 0, s * 0.1]), P('metal', box(0.02, 0.05, 0.07, 0.006), ST, [s * 1.52, F + 0.47, z])); }
  l.push(P('paint', cap(0.07, 0.34), '#a3291f', [-1.1, 1.6, -6.44]), P('metal', cyl(0.022, 0.022, 0.05, 10), DK, [-1.1, 1.87, -6.44]), P('matte', box(0.4, 0.28, 0.1, 0.02), '#7e2c24', [1.15, 2.3, -6.5]), P('matte', box(0.05, 0.17, 0.01), '#e9e6da', [1.15, 2.3, -6.445]), P('matte', box(0.17, 0.05, 0.01), '#e9e6da', [1.15, 2.3, -6.444]));
  // Кабіна пілотів
  const y = 0.23, z = -4.85; l.push(P('matte', box(2.5, 0.3, 0.22, 0.07), '#232527', [0, 1.1 + y, -3.5 + z]), ...PANELS.flatMap(dashPlate), P('matte', box(0.56, 0.44, 0.14, 0.02), '#202325', [0, 1.27 + y, -3.34 + z], [-RAKE, 0, 0]), ...[-0.13, 0.13].flatMap((x) => [1.38, 1.27, 1.16].map((v, i) => P('glow', box(0.21, 0.07, 0.006), ['#22372a', '#3b3320', '#20303a'][(i + (x > 0)) % 3], [x, v + y, -3.262 - (v - 1.27) * 0.36 + z], [-RAKE, 0, 0]))), P('matte', box(0.5, 0.5, 0.6, 0.03), '#2b2d2f', [0, 0.84 + y, -3.1 + z]), P('matte', box(0.46, 0.16, 1, 0.03), '#2b2d2f', [0, 0.72 + y, -2.5 + z]), P('matte', box(1, 0.08, 0.3, 0.025), '#2b2d2f', [0, 3.28, -7.62], [0.72, 0, 0]),
    ...Array.from({ length: 30 }, (_, i) => { const x = -0.16 + (i % 5) * 0.08, q = -2.9 + Math.floor(i / 5) * 0.12 + z; return [P('metal', cyl(0.009, 0.009, 0.006, 8), ST, [x, 0.803 + y, q]), i % 4 ? P('metal', cyl(0.003, 0.005, 0.026, 8), i === 5 ? '#a8342a' : '#c5c9ca', [x, 0.816 + y, q], [i % 2 ? 0.4 : -0.4, 0, 0]) : P('matte', cyl(0.014, 0.016, 0.02, 14), '#0f1011', [x, 0.813 + y, q])]; }).flat(), ...S2.flatMap((s) => S2.map((q) => P('metal', box(0.1, 0.15, 0.016, 0.005), ST, [s * 0.75 + q * 0.12, F + 0.14, -3.45 + z], [-0.5, 0, 0]))));
  for (const s of S2) for (const g of seat(s * 0.75, -7.27, '#33352c')) l.push(g.translate(0, 0.23, 0)); return l;
}
/** Обтічник над основними колесами: великий опуклий «міхур» на борту, спереду тупий, ззаду витягнутий. Низ вирізано під колеса. */
const WHEEL = 2.38, ARCH = 0.54, [PZ0, PZ1] = HOLD.pod, podK = (z) => { const t = (z - PZ0) / (PZ1 - PZ0), m = 0.42, k = t < m ? 1 - t / m : (t - m) / (1 - m); return Math.max(0, 1 - k ** (t < m ? 2.2 : 1.9)) ** (t < m ? 0.5 : 0.72); };
const podAt = (y, z) => { const k = podK(z), h = 0.2 + 0.68 * k, v = Math.min(1, Math.abs(y - 1.2 - 0.06 * (1 - k)) / h); return 1.9 + (HOLD.bulge - 1.9) * k * (1 - v ** 2.3) ** (1 / 2.3); };
function podGeo(s, k, flip = false) { const g = new THREE.PlaneGeometry(1, 1, 90, 40), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const z = PZ0 + (PZ1 - PZ0) * (0.5 - 0.5 * Math.cos((a.getX(i) + 0.5) * Math.PI)), q = podK(z), e = (a.getY(i) + 0.5) * Math.PI - H, y = 1.2 + 0.06 * (1 - q) + (0.2 + 0.68 * q) * k * Math.sin(e); a.setXYZ(i, s * (1.9 + (podAt((y - 1.2) / k + 1.2, z) - 1.9) * k), y, z); } if (s > 0 !== flip) g.index.array.reverse(); g.computeVertexNormals(); return g.toNonIndexed(); }
const WELL = (x, y, z) => Math.min(...[0.55, 1.75].map((q) => Math.max(Math.hypot(y - 0.46, z - q) - ARCH, Math.abs(z - q) - ARCH)));
const podSeam = (s, z) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 22 }, (_, i) => { const y = 0.95 + i / 21 * 1.0, x = podAt(y, z); return new THREE.Vector3(s * (x + 0.001), y, z); })), 40, 0.007, 5);
/** Точка на даху над x, z: місце й поворот, щоб річ лягла на схил. */
function roof(x, z, d = 0) { const top = (X, Z) => { const [t, b, w, p] = shape(Z); return (t + b) / 2 + (t - b) / 2 * (1 - Math.min(1, Math.abs(X) / w) ** p) ** (1 / p); }, e = 0.03, n = new THREE.Vector3(-(top(x + e, z) - top(x - e, z)) / (2 * e), 1, -(top(x, z + e) - top(x, z - e)) / (2 * e)).normalize(), f = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), r = new THREE.Vector3().crossVectors(n, f), q = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, n, f)); return [[x + n.x * d, top(x, z) + n.y * d, z + n.z * d], [q.x, q.y, q.z]]; }
/** Дах над кабіною: люк, забірники повітря, поручні, фара-шукач, антени, двірники, дзеркала. Кожна річ зроблена лежачи й кладеться на схил. */
function topside(tone) {
  const l = [], on = (x, z, parts) => { const [p, a] = roof(x, z), M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...a)), new THREE.Vector3(1, 1, 1)); for (const g of parts) l.push(g.applyMatrix4(M)); }, skin = CAMO[tone][0];
  on(0, -5.72, [P('matte', box(0.98, 0.07, 0.8, 0.05), '#22241f'), P('matte', box(0.9, 0.1, 0.72, 0.05), skin, [0, 0.015, 0]), ...S2.flatMap((s) => [P('metal', box(0.1, 0.05, 0.14, 0.015), GR, [s * 0.28, 0.07, 0.38]), pipe('metal', [[s * 0.12, 0.06, -0.24], [s * 0.12, 0.13, -0.24], [s * 0.3, 0.13, -0.24], [s * 0.3, 0.06, -0.24]], 0.012, ST, 20)]), P('matte', box(0.3, 0.006, 0.05), '#d9b23a', [0, 0.067, 0.1])]);
  for (const s of S2) {
    on(s * 1.02, -5.35, [P('matte', box(0.52, 0.3, 0.95, 0.13), skin, [0, 0.1, 0.1]), P('matte', box(0.4, 0.17, 0.06, 0.05), '#0b0c0c', [0, 0.14, -0.365]), ...[-0.1, 0, 0.1].map((x) => P('metal', box(0.012, 0.16, 0.02, 0.003), GR, [x, 0.14, -0.395])), P('metal', box(0.46, 0.022, 0.03, 0.01), GR, [0, 0.235, -0.385])]);
    for (const [a, b] of [[-6.5, -5.95], [-4.95, -4.05]]) { const A = roof(s * 1.45, a, 0.1)[0], B = roof(s * 1.45, b, 0.1)[0], m = roof(s * 1.45, (a + b) / 2, 0.1)[0]; l.push(pipe('metal', [roof(s * 1.45, a, 0)[0], A, m, B, roof(s * 1.45, b, 0)[0]], 0.016, '#2c2e29', 40)); }
    on(s * 0.62, -6.42, [P('matte', box(0.34, 0.03, 0.22, 0.012), '#1b1c1e', [0, 0.01, 0]), ...[-0.06, 0, 0.06].map((z) => P('metal', box(0.3, 0.02, 0.02, 0.004), GR, [0, 0.03, z], [0.5, 0, 0]))]);
    // двірники лежать на лобовому, вісь угорі
    const A = roof(s * 0.5, -6.98, 0.03)[0], B = roof(s * 0.46, -7.95, 0.035)[0], m = roof(s * 0.5, -7.45, 0.045)[0]; l.push(P('metal', cyl(0.035, 0.04, 0.05, 16), DK, ...roof(s * 0.5, -6.98, 0.02)), pipe('metal', [A, m, B], 0.011, DK, 24), pipe('matte', [-7.55, -7.85, -8.15, -8.4].map((z) => roof(s * 0.43, z, 0.02)[0]), 0.013, '#0d0e0e', 24));
  }
  // брова над склом, ніж від дротів, фара-шукач, купол навігації, штирі антен, маячок
  l.push(pipe('matte', Array.from({ length: 25 }, (_, i) => roof((i / 24 * 2 - 1) * 1.3, -6.66, 0.012)[0]), 0.034, '#23251f', 60));
  on(0, -6.3, [P('matte', profile([[-0.34, -0.02], [-0.02, 0.3], [0.05, 0.3], [0.16, -0.02]], 0.022, 0.006), DK)]);
  on(-0.95, -6.12, [P('metal', cyl(0.05, 0.06, 0.12, 18), GR, [0, 0.06, 0]), P('matte', cyl(0.13, 0.11, 0.2, 28), DK, [0, 0.19, -0.02], [-H - 0.35, 0, 0]), P('glow', cyl(0.112, 0.112, 0.012, 28), '#d9d3ba', [0, 0.225, -0.118], [-H - 0.35, 0, 0])]);
  on(0.95, -6.12, [P('matte', ball(0.15, 4), '#cfcdbf', [0, 0.03, 0], [0, 0, 0], [1, 0.75, 1]), P('matte', cyl(0.17, 0.18, 0.03, 30), '#2a2c25', [0, 0.01, 0])]);
  on(0.4, -4.75, [P('matte', box(0.46, 0.09, 0.34, 0.03), '#33362c', [0, 0.04, 0]), ...[-0.1, 0, 0.1].map((z) => P('matte', box(0.36, 0.02, 0.04, 0.005), '#14150f', [0, 0.085, z]))]); on(-0.4, -4.75, [P('matte', cyl(0.2, 0.24, 0.07, 30), '#33362c', [0, 0.03, 0]), P('matte', ball(0.17, 4), '#cfcdbf', [0, 0.07, 0], [0, 0, 0], [1, 0.45, 1])]);
  for (const [x, z, h] of [[0.72, -4.3, 0.85], [-0.72, -4.3, 0.55]]) { const [p] = roof(x, z); l.push(P('metal', cyl(0.03, 0.045, 0.08, 14), GR, [p[0], p[1] + 0.03, p[2]]), tube('matte', p, [p[0] * 1.06, p[1] + h, p[2] + h * 0.45], 0.011, DK, 0.004)); }
  return l;
}
function frame(tone) {
  const l = topside(tone), paint = (...a) => l.push(...dyed(tone, ...a));
  // Двигуни по боках щогли, третій капот посередині, забірники з сітками
  for (const s of S2) {
    paint(cap(0.56, 2.7), [s * 0.95, 5.5, -0.3], [H, 0, 0], [1, 1, 0.9]); l.push(P('metal', torus(0.42, 0.055, 34), GR, [s * 0.95, 5.52, -2.15]), P('matte', cyl(0.42, 0.42, 0.03, 34), '#0b0c0c', [s * 0.95, 5.52, -2.18], [H, 0, 0]), P('metal', cap(0.12, 0.14), ST, [s * 0.95, 5.52, -2.2], [H, 0, 0]), ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2; return P('metal', box(0.28, 0.01, 0.06, 0.003), '#54595b', [s * 0.95 + Math.cos(a) * 0.26, 5.52 + Math.sin(a) * 0.26, -2.2], [0, 0.5, a]); }));
    l.push(tube('metal', [s * 1.05, 5.56, 1.35], [s * 1.6, 5.72, 2.05], 0.28, '#3f3b36', 0.33, 30), tube('matte', [s * 1.592, 5.718, 2.04], [s * 1.606, 5.722, 2.057], 0.3, '#050505', 0.3, 28), ...Array.from({ length: 9 }, (_, i) => P('matte', box(0.025, 0.2, 0.06, 0.008), '#121312', [s * 1.497, 5.5, -0.9 + i * 0.13], [0, 0, s * 0.06])), ...[-1.45, 0.75].map((z) => P('matte', new THREE.TorusGeometry(0.563, 0.009, 6, 40, Math.PI), '#25271f', [s * 0.95, 5.5, z], [0, 0, 0], [1, 0.9, 1])));
  }
  paint(ball(1, 5), [0, 5.45, 0.2], [0, 0, 0], [0.75, 0.85, 2.8]); paint(ball(1, 5), [0, 5.12, 4.6], [0.03, 0, 0], [0.95, 0.56, 5.4]);
  // Щогла
  l.push(tube('metal', [0, 5.7, 0], [0, 6.36, 0], 0.15, ST), P('metal', cyl(0.42, 0.47, 0.08, 36), GR, [0, 5.98, 0]), P('metal', cyl(0.34, 0.34, 0.05, 36), ST, [0, 6.05, 0]), ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2; return tube('metal', [Math.cos(a) * 0.37, 6.02, Math.sin(a) * 0.37], [Math.cos(a) * 0.34, 6.3, Math.sin(a) * 0.34], 0.02, ST); }));
  // Хвіст: похилий киль, стабілізатор, редуктор, жовта смуга перед гвинтом
  paint(profile([[11.9, 5.15], [12.9, 5.55], [13.75, 7.25], [14.55, 7.35], [14.7, 6.6], [14.35, 5.2], [14.1, 4.62], [13.5, 4.66], [12.9, 4.75]], 0.2, 0.05)); paint(box(4.4, 0.09, 0.95, 0.04), [0, 5.02, 12.3]); paint(ball(0.34, 4), [0.02, 6.95, 14.15], [0, 0, 0], [0.8, 0.9, 1.3]); l.push(tube('metal', [0.14, 6.95, 14.15], [0.42, 6.95, 14.15], 0.1, ST, 0.07)); for (const s of S2) paint(box(0.06, 0.9, 0.8, 0.03), [s * 2.2, 5.2, 12.35]);
  // Шасі: бортові обтічники з баками, подвійні колеса, носова стійка
  for (const s of S2) {
    const pod = podGeo(s, 1); l.push(...camo(cut(pod, WELL, 0.25)[1], tone), P('matte', cut(podGeo(s, 0.965, true), WELL, 0.25)[1], '#17181a'), P('matte', box(0.04, 0.72, 2.5, 0.01), '#1a1b1c', [s * 2.06, 0.72, 1.15]), P('matte', podSeam(s, 1.14), '#2a2c25'), P('matte', podSeam(s, 2.48), '#2a2c25'), P('matte', podSeam(s, -0.72), '#2a2c25'));
    for (const q of [0.55, 1.75]) l.push(P('matte', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI, z = q + Math.cos(a) * ARCH, y = Math.max(0.5, 0.46 + Math.sin(a) * ARCH); return new THREE.Vector3(s * (podAt(y, z) + 0.004), y, z); })), 48, 0.022, 7), '#22241f'));
    const px = (y, z, d = 0) => s * (podAt(y, z) + d); l.push(P('metal', cyl(0.11, 0.11, 0.03, 24), ST, [px(1.5, -0.3), 1.5, -0.3], [0, 0, H - s * 0.35]), P('matte', box(0.03, 0.3, 0.46, 0.02), '#26281f', [px(1.25, -1.25, -0.004), 1.25, -1.25], [0, s * 0.22, 0]), ...[-0.09, 0, 0.09].map((d) => P('metal', box(0.03, 0.03, 0.4, 0.008), GR, [px(1.25 + d, -1.25, 0.012), 1.25 + d, -1.25], [0, s * 0.22, 0])), P('metal', box(0.02, 0.05, 0.16, 0.008), ST, [px(1.6, 2.1, 0.01), 1.6, 2.1]), P('glow', ball(0.05, 2), s < 0 ? '#c22f22' : '#2fae55', [px(1.25, 0.1, 0.01), 1.25, 0.1]));
    for (const q of [0.55, 1.75]) for (const d of [-0.13, 0.13]) { const x = s * (WHEEL + d); l.push(P('matte', cyl(0.44, 0.44, 0.17, 36), '#1e1f1f', [x, 0.44, q], [0, 0, H]), P('matte', torus(0.365, 0.082, 36), '#1b1c1c', [x, 0.44, q], [0, H, 0]), P('metal', cyl(0.23, 0.23, 0.19, 26), '#7f8681', [x, 0.44, q], [0, 0, H])); }
    for (const q of [0.55, 1.75]) l.push(tube('metal', [s * 2.1, 0.44, q], [s * (WHEEL + 0.05), 0.44, q], 0.07, GR), tube('metal', [s * 2.14, 0.46, q], [s * 2.1, 1.05, q + 0.2], 0.06, GR), ...Array.from({ length: 6 }, (_, i) => P('metal', cyl(0.018, 0.018, 0.012, 8), ST, [s * (WHEEL + 0.23), 0.44 + Math.sin(i * 1.047) * 0.15, q + Math.cos(i * 1.047) * 0.15], [0, 0, H])));
    for (const d of [0.14]) l.push(P('matte', cyl(0.33, 0.33, 0.16, 32), '#1e1f1f', [s * d, 0.33, -6.9], [0, 0, H]), P('matte', torus(0.265, 0.07, 32), '#1b1c1c', [s * d, 0.33, -6.9], [0, H, 0]), P('metal', cyl(0.16, 0.16, 0.18, 22), '#7f8681', [s * d, 0.33, -6.9], [0, 0, H]));
    l.push(P('glow', ball(0.045, 2), s < 0 ? '#c22f22' : '#2fae55', [s * 2.24, 5.02, 11.95]), tube('metal', [s * 0.36, 1.45, -9.06], [s * 0.36, 1.45, -9.6], 0.016, ST), P('metal', box(0.03, 0.035, CZ1 - CZ0 + 0.95, 0.01), DK, [s * 2.045, CY1 + 0.05, CZ1 + 0.03], [0, s * 0.07, 0]), tube('metal', [s * (halfAt(-6.56, 1.3) + 0.05), 1.3, -6.56], [s * (halfAt(-6.56, 1.9) + 0.05), 1.9, -6.56], 0.014, ST));
  }
  l.push(tube('metal', [0, 0.33, -6.9], [0, 0.85, -6.82], 0.055, GR), tube('metal', [0, 0.42, -6.88], [0, 0.6, -6.4], 0.03, GR));
  // Заклепані шви, дзеркало заднього огляду, антени, фара під носом
  for (const z of [-5.5, -3.9, -1.9, 0.2, 2.3, 4.3, 8.4, 9.7]) { const pts = outline(z, -0.002, 60).map(([x, y]) => new THREE.Vector3(x, y, z)); l.push(P('matte', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 140, 0.008, 5), '#2a2c25')); }
  l.push(P('metal', cyl(0.17, 0.17, 0.07, 26), DK, [0, 0.52, -8], [0.3, 0, 0]), P('glow', ball(0.035, 2), '#e8e8e0', [0, 7.4, 14.2]), P('matte', profile([[-4.4, 5.1], [-4.1, 5.6], [-3.85, 5.6], [-3.9, 5.1]], 0.04, 0.01), DK), pipe('matte', [[0, 5.5, 6.2], [0.03, 5.72, 6.8], [0.03, 5.74, 10.6], [0, 5.3, 11.5]], 0.012, DK, 50), tube('matte', [0.5, 0.42, -3], [0.5, 0.18, -2.7], 0.01, DK));
  return l;
}
/** Плита рампи у власних осях: завіси в нулі, край на +z, згори те, чим їздять. tone ставить камуфляж у піднятому стані, щоб сів на корпус без шва. */
function rampGeo(tone) {
  const L = HOLD.ramp, turn = HOLD.shut, W = WIDE - 0.03, back = new THREE.Matrix4().makeRotationX(-turn).setPosition(0, F, HOLD.z1), home = back.clone().invert(), skin = new THREE.BoxGeometry(W * 2, 0.16, L, 1, 1, 1).translate(0, -0.1, L / 2).applyMatrix4(back), l = camo(skin.toNonIndexed(), tone); for (const g of l) g.applyMatrix4(home);
  l.push(P('metal', box(W * 2 - 0.02, 0.022, L - 0.04, 0.006), '#4f5356', [0, -0.011, L / 2])); for (let i = 0; i < 18; i++) l.push(P('metal', box(1.2, 0.02, 0.045, 0.006), '#6f7476', [-0.95, 0.008, 0.2 + i * 0.235]), P('metal', box(1.2, 0.02, 0.045, 0.006), '#6f7476', [0.95, 0.008, 0.2 + i * 0.235])); for (const s of S2) l.push(P('metal', box(0.05, 0.09, L - 0.1, 0.014), '#55585a', [s * (W - 0.03), 0.03, L / 2]), P('matte', box(0.014, 0.04, L - 0.14, 0.004), '#c99a2e', [s * (W - 0.06), 0.07, L / 2])); for (const x of [-1.3, -0.45, 0.45, 1.3]) l.push(P('metal', cyl(0.05, 0.05, 0.3, 16), GR, [x, -0.05, 0.02], [0, 0, H]));
  for (let i = 0; i < 12; i++) l.push(P('matte', box(0.26, 0.006, 0.1, 0.002), i % 2 ? '#1a1b1c' : '#c99a2e', [-1.49 + i * 0.27, 0.004, L - 0.07])); return merge(l);
}
export function buildHauler(tone = 0) {
  tone %= 5; const made = once(`h${tone}`, () => { const s = shell(tone); return { hull: merge([...s.body, ...frame(tone), ...cabin(), ...glasses()]), glass: s.glass, doors: s.doors.map((d) => ({ leaf: merge(d.leaf), glass: d.glass })), ramp: rampGeo(tone), fronts: s.fronts.map((d) => ({ at: d.at, leaf: merge(d.leaf).translate(-d.at[0], 0, -d.at[2]), glass: d.glass.translate(-d.at[0], 0, -d.at[2]) })) }; });
  const o = assemble(made, { kind: 'hauler', mast: MAST, R: HAULER.rotor, n: 7, chord: 0.52, tail: TAIL, small: 2.05, tails: 5, stick: [-0.75, F, -7.71], lever: [-1.08, F + 0.1, -6.95], panels: PANELS, lens: [0, 0.48, -8.01], beacon: [0, 6.34, 1.6] });
  const mesh = (g) => { const q = new THREE.Mesh(g, MATS); q.castShadow = q.receiveShadow = true; return q; }; o.ramp = new THREE.Group(); o.ramp.position.set(0, F, HOLD.z1); o.ramp.add(mesh(made.ramp)); o.tilt.add(o.ramp); o.jacks = S2.map((s) => { const g = new THREE.Group(), body = mesh(once('jack', () => merge([P('metal', cyl(0.06, 0.06, 1, 18), GR, [0, 0, 0.5], [H, 0, 0])]))), rod = mesh(once('rod', () => merge([P('metal', cyl(0.033, 0.033, 1, 14), '#c5c9ca', [0, 0, 0.5], [H, 0, 0])]))); g.add(body, rod); o.tilt.add(g); g.position.set(s * (WIDE - 0.1), 4.2, 5.1); return { g, body, rod, s }; }); o.run = HOLD.hatch[1] - HOLD.hatch[0] + 0.06; o.off = 0.17; o.ladder = S2.map((s) => { const g = new THREE.Group(); g.position.set(s * 1.93, F - 0.02, (HOLD.hatch[0] + HOLD.hatch[1]) / 2); g.rotation.y = s > 0 ? 0 : Math.PI; g.add(mesh(once('steps', () => merge([...[-0.24, 0.24].map((z) => tube('metal', [0, 0, z], [0.62, -0.78, z], 0.018, GR)), ...[0.25, 0.5, 0.75].map((k) => P('metal', box(0.17, 0.022, 0.5, 0.006), ST, [0.62 * k + 0.04, -0.78 * k, 0]))])))); o.tilt.add(g); return g; }); o.straps = new Map(); o.mirrors = GLASSES; o.part = { tilt: { mesh: o.tilt } }; o.slope = null; moveRamp(o, { slope: 0 }, 1); return o;
}
const E = new THREE.Vector3();
/** Рампа й гідравліка, що її тримає. */
export function moveRamp(o, r, dt) {
  const to = r.slope ?? 0; o.slope = o.slope === null ? to : Math.abs(to - o.slope) < 0.002 ? to : o.slope + (to - o.slope) * Math.min(1, dt * 14); const a = rampTurn({ slope: o.slope }); o.ramp.rotation.x = -a; o.ladder.forEach((g, i) => { g.visible = o.slide[i] > 0.5 && r.down !== false; }); // сходинки відкидаються разом із дверима, на землі
  for (const j of o.jacks) { E.set(j.g.position.x, F + Math.sin(a) * 1.7 + 0.05, HOLD.z1 + Math.cos(a) * 1.7).sub(j.g.position); const l = E.length(); j.g.rotation.set(Math.atan2(-E.y, E.z), 0, 0); j.body.scale.z = Math.min(1.35, l * 0.6); j.rod.scale.z = l; }
}
/** Помаранчеві ремені від кутів закріпленого авто до кілець у підлозі. cars: [{ uid, x, z, yaw, len, wid }] в осях машини. */
export function strapDown(o, cars) {
  const seen = new Set(); for (const c of cars) { const key = `${c.uid}:${c.x.toFixed(2)}:${c.z.toFixed(2)}`; seen.add(key); if (o.straps.has(key)) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), l = []; for (const a of S2) for (const b of S2) { const at = (x, z) => [c.x + x * k + z * s, c.z - x * s + z * k], [x, z] = at(a * (c.wid / 2 - 0.04), b * (c.len / 2 - 0.3)), side = Math.sign(x - c.x) || a, X = side * 1.58, Z = Math.max(-3.9, Math.min(HOLD.z1 - 0.1, z + Math.sign(z - c.z) * 0.45)); const A = [x, F + 0.52, z], B = [X, F + 0.04, Z], d = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), g = new THREE.BoxGeometry(0.055, 0.008, d); g.applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(...A), new THREE.Vector3(...B), new THREE.Vector3(0, 1, 0)))); g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); l.push(P('matte', g, WEB), P('metal', box(0.07, 0.03, 0.12, 0.008), ST, A.map((v, i) => v + (B[i] - v) * 0.6))); }
    const m = new THREE.Mesh(merge(l), MATS); m.castShadow = true; o.tilt.add(m); o.straps.set(key, m); }
  for (const [k, m] of o.straps) if (!seen.has(k)) { m.removeFromParent(); m.geometry.dispose(); o.straps.delete(k); }
}
