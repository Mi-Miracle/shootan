/*
 * Наш кабан і сліпий січкар: форму задано формулами відстані тут, а кістки, ваги й рухи додає bake.py.
 * Запуск: node tools/animals/ours.mjs <тека> (кладе туди boar.json і blindboar.json), потім bake.py з назвами boar blindboar.
 * Морда в -z, нуль на землі, метри.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import * as THREE from 'three';
import { capsule, ellipsoid, mesh, smax, smin } from '../../src/client/sdf.js';
import { clamp, noise2 } from '../../src/sim/rng.js';

const C = (c) => new THREE.Color(c), fbm = (x, y, z, f, s) => 0.6 * noise2(x * f + z * f * 0.7 + 31, y * f - z * f * 0.5 + 17, s) + 0.4 * noise2(x * f * 2.3 - z * f * 1.7 + 5, y * f * 2.1 + z * f + 9, s + 1);
function form(blind) {
  return (x, y, z) => {
    const ax = Math.abs(x), E = (cy, cz, a, b, c) => ellipsoid(x, y, z, [0, cy, cz], [a, b, c]), S = (cx, cy, cz, a, b, c) => ellipsoid(ax, y, z, [cx, cy, cz], [a, b, c]), L = (a, b, r0, r1) => capsule(ax, y, z, a, b, r0, r1);
    let d = smin(smin(E(0.6, -0.24, 0.165, 0.255, 0.27), E(0.545, 0.07, 0.172, 0.215, 0.36), 0.14), E(0.545, 0.34, 0.15, 0.205, 0.2), 0.12);
    d = smin(d, E(0.79, -0.2, 0.05, 0.11, 0.33), 0.1); d = smin(d, S(0.1, 0.56, -0.25, 0.085, 0.19, 0.13), 0.06); // холка й лопатки
    if (blind) { d = smin(d, E(0.83, -0.16, 0.13, 0.19, 0.27), 0.1); d = smin(d, ellipsoid(x, y, z, [0.1, 0.7, 0.16], [0.08, 0.1, 0.13]), 0.05); d = smin(d, ellipsoid(x, y, z, [-0.12, 0.6, 0.3], [0.07, 0.09, 0.09]), 0.05); }
    // шия й голова: довгий клин із п'ятаком
    let h = smin(E(0.6, -0.68, 0.1, 0.122, 0.15), capsule(x, y, z, [0, 0.565, -0.74], [0, 0.44, -0.985], 0.083, 0.05), 0.08); h = smin(h, S(0.062, 0.535, -0.74, 0.045, 0.07, 0.095), 0.04); h = smin(h, L([0.05, 0.655, -0.79], [0.075, 0.64, -0.72], 0.02, 0.024), 0.03);
    h = smin(h, capsule(x, y, z, [0, 0.475, -0.72], [0, 0.375, -0.95], 0.05, 0.028), 0.03); // нижня щелепа
    h = smin(h, ellipsoid(x, y, z, [0, 0.432, -1.022], [0.056, 0.05, 0.017]), 0.016); h = smax(h, -ellipsoid(ax, y, z, [0.02, 0.432, -1.042], [0.0095, 0.014, 0.016]), 0.006); // п'ятак
    h = smax(h, -Math.max(Math.abs(y - 0.402 - (z + 0.98) * -0.46) - 0.0045, z + 0.79, -(h + 0.016)), 0.008); // рот
    h = smin(h, L([0.052, 0.45, -0.93], [0.06, 0.455, -0.885], 0.017, 0.015), 0.014); // губа над іклом
    if (!blind) h = smax(h, -S(0.088, 0.628, -0.785, 0.012, 0.011, 0.016), 0.008); else for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.024 * Math.sqrt(i); h = smin(h, ellipsoid(x, y, z, [Math.cos(a) * q, 0.695 + Math.sin(a) * q * 0.5 - i * 0.002, -0.76 + Math.sin(a) * q * 1.4], [0.028 - i * 0.001, 0.024, 0.03 - i * 0.001]), 0.008); }
    d = smin(d, capsule(x, y, z, [0, 0.63, -0.4], [0, 0.605, -0.62], 0.19, 0.125), 0.1); d = smin(d, h, 0.05);
    const t = [0.075, 0.68, -0.62], u = [0.125, 0.845, -0.575], m = [0.108, 0.77, -0.6], ear = Math.min(L(t, m, 0.022, 0.036), L(m, u, 0.036, 0.007)); d = smin(d, smax(ear, -L([0.092, 0.72, -0.645], [0.134, 0.83, -0.612], 0.03, 0.01), 0.008), 0.014);
    // ноги з ратицями
    let l = smin(L([0.095, 0.5, -0.28], [0.108, 0.3, -0.265], 0.082, 0.042), L([0.108, 0.3, -0.265], [0.108, 0.105, -0.285], 0.04, 0.026), 0.02); l = smin(l, L([0.108, 0.105, -0.285], [0.108, 0.052, -0.305], 0.029, 0.026), 0.01);
    let b = smin(L([0.088, 0.5, 0.33], [0.112, 0.33, 0.27], 0.115, 0.062), L([0.112, 0.33, 0.27], [0.106, 0.235, 0.4], 0.058, 0.032), 0.03); b = smin(b, L([0.106, 0.235, 0.4], [0.106, 0.09, 0.372], 0.031, 0.025), 0.012); b = smin(b, L([0.106, 0.09, 0.372], [0.106, 0.05, 0.352], 0.028, 0.026), 0.01);
    const hoof = (cx, cz) => { const q = Math.abs(ax - cx) - 0.0155; return Math.max(Math.min(ellipsoid(q, y, z, [0, 0.02, cz - 0.012], [0.0165, 0.036, 0.037]), capsule(q, y, z, [0.006, 0.075, cz + 0.042], [0.009, 0.052, cz + 0.05], 0.009, 0.006)), -y); };
    d = smin(d, Math.min(smin(l, hoof(0.108, -0.312), 0.006), smin(b, hoof(0.106, 0.345), 0.006)), 0.045);
    d = smin(d, capsule(x, y, z, [0, 0.62, 0.52], [0, 0.42, 0.585], 0.017, 0.009), 0.02); d = smin(d, E(0.375, 0.59, 0.016, 0.06, 0.017), 0.012);
    return d + (fbm(x, y, z, blind ? 13 : 30, 3) - 0.5) * (blind ? 0.022 : 0.012) * clamp((y - 0.08) * 8, 0, 1) * (z < -0.78 ? 0.35 : 1);
  };
}
function coat(blind) {
  const back = C('#241d18'), side = C('#4a3a2c'), grey = C('#75654f'), belly = C('#5a4838'), leg = C('#17120f'), snout = C('#6d4a41'), hoof = C('#14100d'), bare = C('#7d5a4d'), sore = C('#5c211b'), crust = C('#8d7a60');
  return (x, y, z, c, nx, ny) => {
    const strand = noise2(x * 30 + z * 120, y * 90 - z * 26, 5), big = fbm(x, y, z, 5, 9), fine = noise2(x * 210 + z * 60, y * 190 + z * 40, 6);
    c.copy(side).lerp(back, clamp((y - 0.62) * 3.4 + (big - 0.5) * 0.9, 0, 1)).lerp(grey, clamp((strand - 0.56) * 2.2, 0, 0.55)); if (ny < -0.2 && y < 0.5) c.lerp(belly, 0.5);
    if (z < -0.62) { c.lerp(grey, clamp((0.6 - y) * 3.4 + (strand - 0.5) * 0.7, 0, 0.6)); if (z < -0.86) c.lerp(leg, clamp((-0.86 - z) * 5, 0, 0.6)); } if (z < -0.52 && y > 0.7 && Math.abs(x) > 0.07) c.lerp(leg, 0.6); // сиві щоки, темна морда й вуха
    if (Math.abs(x) > 0.05 && y < 0.34) c.lerp(leg, clamp((0.34 - y) * 6, 0, 0.92));
    if (blind) { const q = fbm(x, y, z, 7, 21); c.lerp(bare, clamp((q - 0.42) * 5, 0, 0.7)); c.lerp(sore, clamp((q - 0.7) * 10, 0, 0.75)); if (z < -0.66 && z > -0.9 && y > 0.62) c.copy(crust).multiplyScalar(0.55 + fine * 0.6); if (y > 0.86) c.lerp(crust, clamp((big - 0.4) * 2, 0, 0.5)); }
    if (z < -1.012) c.copy(snout).multiplyScalar(Math.abs(Math.abs(x) - 0.02) < 0.0085 && Math.abs(y - 0.432) < 0.013 ? 0.16 : 1); if (y < 0.05 && Math.abs(x) > 0.05) c.copy(hoof); c.multiplyScalar(0.66 + fine * 0.62);
  };
}
const out = process.argv[2]; mkdirSync(out, { recursive: true });
for (const blind of [false, true]) {
  const g = mesh(form(blind), [-0.3, -0.03, -1.07], [0.3, blind ? 1.14 : 1.0, 0.66], 0.0125, coat(blind)), f = (a, n) => Array.from(a.array, (v) => +v.toFixed(n)), I = g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i) => i);
  writeFileSync(`${out}/${blind ? 'blindboar' : 'boar'}.json`, JSON.stringify({ P: f(g.attributes.position, 5), C: f(g.attributes.color, 4), T: I })); console.log(blind ? 'blindboar' : 'boar', g.attributes.position.count, I.length / 3);
}
