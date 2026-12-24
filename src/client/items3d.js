import * as THREE from 'three';
import { ITEMS } from '../sim/items.js';
import { MATS, P, ball, box, cap, cyl, lathe, mats, merge, profile, torus } from './parts.js';
import { clothMat, foldedGeo, isShell, skinMat, wearGeo } from './human.js';

const H = Math.PI / 2, STEEL = '#4a4d50', DARK = '#26282a', BLACK = '#17181a', BRASS = '#b98d44', BAKE = '#6e3118', WOOD = '#8a4f28', WOOD2 = '#6b3d1f';
const tube = (r0, z0, z1, y, c, m = 'metal', r1 = r0, x = 0, n = 16) => P(m, cyl(r0, r1, Math.abs(z1 - z0), n), c, [x, y, (z0 + z1) / 2], [H, 0, 0]);
const b = (m, w, h, d, c, p, r, s, bev = 0.0015) => P(m, box(w, h, d, Math.min(bev, w / 2.1, h / 2.1, d / 2.1)), c, p, r, s);
const pr = (m, pts, w, c, x = 0, bev = 0.003, holes) => P(m, profile(pts, w, bev, holes), c, [x, 0, 0]);
const ribs = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / (n - 1))).flat();
const guard = (z, y, w = 0.055, c = DARK) => [b('metal', 0.009, 0.0025, w, c, [0, y - 0.03, z]), b('metal', 0.009, 0.03, 0.0025, c, [0, y - 0.015, z - w / 2]), b('metal', 0.005, 0.022, 0.004, STEEL, [0, y - 0.012, z + 0.004], [-0.35, 0, 0])];

// ---------- етикетки: один атлас 4×4 ----------
const CELL = { stew: 0, beans: 1, chocolate: 2, water: 3, cola: 4, ammo9: 5, ammo12: 6, ammo762: 7, ammo545: 8, cross: 9, bandage: 10, oil: 11, battery: 12, tool: 13 };
function atlas() {
  const n = 1024, k = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  const cell = (id, bg, f) => { const i = CELL[id]; g.save(); g.translate((i % 4) * k, Math.floor(i / 4) * k); g.beginPath(); g.rect(0, 0, k, k); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, k, k); f(); for (let q = 0; q < 260; q++) { g.fillStyle = `rgba(${q % 2 ? '0,0,0' : '255,240,210'},${Math.random() * 0.09})`; g.fillRect(Math.random() * k, Math.random() * k, 1 + Math.random() * 14, 1 + Math.random() * 2); } g.restore(); };
  const t = (s, x, y, size, color = '#fff', w = 700) => { g.fillStyle = color; g.font = `${w} ${size}px Bahnschrift, "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.fillText(s, x, y); };
  const twice = (f) => { f(64); f(192); }; // щоб напис на банці було видно з обох боків
  cell('stew', '#8f2f1c', () => { g.fillStyle = '#e8d6a0'; g.fillRect(0, 78, k, 100); twice((x) => { t('ТУШОНКА', x, 122, 26, '#6d2010'); t('яловича', x, 150, 20, '#3a2a18', 400); }); g.fillStyle = '#c9a545'; g.fillRect(0, 20, k, 9); g.fillRect(0, 226, k, 9); });
  cell('beans', '#2f5a3a', () => { twice((x) => { g.fillStyle = '#d9c07a'; g.beginPath(); g.ellipse(x, 128, 54, 62, 0, 0, 7); g.fill(); t('КВАСОЛЯ', x, 122, 23, '#2b3a1e'); for (let i = 0; i < 5; i++) { g.fillStyle = '#8c3a22'; g.beginPath(); g.ellipse(x - 26 + i * 13, 152 + (i % 2) * 9, 8, 5, i, 0, 7); g.fill(); } }); });
  cell('chocolate', '#5b2030', () => { g.fillStyle = '#d2b15a'; g.fillRect(0, 60, k, 6); g.fillRect(0, 190, k, 6); t('МОЛОЧНИЙ', 128, 112, 34, '#ecd9a0', 400); t('ШОКОЛАД', 128, 158, 46, '#ecd9a0'); });
  cell('water', '#dfe9ec', () => { g.fillStyle = '#2f78a8'; g.fillRect(0, 150, k, 106); twice((x) => { t('ДЖЕРЕЛО', x, 100, 28, '#1f5c86'); t('0,5 л', x, 210, 26, '#fff', 400); }); });
  cell('cola', '#a82a22', () => { twice((x) => { t('КОЛА', x, 145, 50, '#f4ead8'); }); g.fillStyle = '#f4ead8'; g.fillRect(0, 170, k, 7); });
  for (const [id, bg, cal] of [['ammo9', '#9a8a5c', '9×18'], ['ammo12', '#8f3c28', '12/70'], ['ammo762', '#6f6a45', '7,62×54'], ['ammo545', '#5a6249', '5,45×39']]) cell(id, bg, () => { g.fillStyle = 'rgba(20,16,8,.75)'; g.fillRect(0, 0, k, 16); t(cal, 128, 128, 58, '#1c170d'); t('ПАТРОНИ', 128, 178, 34, '#1c170d', 400); });
  cell('cross', '#8c2a22', () => { g.fillStyle = '#efe8d8'; g.beginPath(); g.arc(128, 128, 84, 0, 7); g.fill(); g.fillStyle = '#a82a22'; g.fillRect(106, 68, 44, 120); g.fillRect(68, 106, 120, 44); });
  cell('bandage', '#cfc5a6', () => { g.fillStyle = '#a3342a'; g.fillRect(112, 26, 32, 92); g.fillRect(82, 56, 92, 32); t('БИНТ', 128, 172, 50, '#4a3f28'); t('стерильний', 128, 210, 28, '#4a3f28', 400); });
  cell('oil', '#6b2620', () => { t('БЕНЗИН', 128, 120, 52, '#e4cf9c'); t('20 л', 128, 176, 44, '#e4cf9c', 400); });
  cell('battery', '#d8c33a', () => { t('12 V', 128, 118, 74, '#1b1a16'); t('55 Ah', 128, 186, 46, '#1b1a16', 400); });
  cell('tool', '#2b4b6b', () => { t('ІНСТРУМЕНТ', 128, 142, 36, '#e2e2d8'); });
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
}
mats.label.map = atlas();
function L(id, geo, p, r, s) {
  const g = P('label', geo, '#ffffff', p, r, s), u = g.attributes.uv, i = CELL[id];
  for (let k = 0; k < u.count; k++) u.setXY(k, ((i % 4) + 0.01 + u.getX(k) * 0.98) / 4, 1 - (Math.floor(i / 4) + 0.99 - u.getY(k) * 0.98) / 4);
  return g;
}
const wrap = (r, h) => new THREE.CylinderGeometry(r, r, h, 24, 1, true);

const curve = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const akMag = (len, c) => { const F = (t, w) => { const a = t * 0.62; return [-0.105 - w * Math.cos(a) - Math.sin(a) * t * len * 0.42, -0.0 - t * len + w * Math.sin(a) * 0.9]; }; return [pr('matte', [...curve(9, (t) => F(t, 0.031)), ...curve(9, (t) => F(1 - t, -0.031))], 0.026, c, 0, 0.004), ...[0.011, -0.011].map((o) => pr('matte', [...curve(8, (t) => F(0.1 + t * 0.8, o + 0.003)), ...curve(8, (t) => F(0.9 - t * 0.8, o - 0.003))], 0.0285, c, 0, 0.001))]; };
const shellRound = (x, y, z, r = 0.0055, l = 0.03, rx = 0) => [P('metal', cyl(r, r, l * 0.68, 10), BRASS, [x, y, z], [rx, 0, 0]), P('metal', cyl(r * 0.25, r * 0.82, l * 0.36, 10), '#a5663a', [x, y + (rx ? 0 : l * 0.5), z - (rx ? l * 0.5 : 0)], [rx ? -rx : 0, 0, 0])];

// Зброя дивиться в -z, нуль біля спускового гачка.
const MODELS = {
  ak: () => [
    pr('metal', [[-0.2, -0.004], [0.115, -0.004], [0.122, 0.01], [0.122, 0.046], [-0.2, 0.046]], 0.033, DARK), pr('metal', [[-0.135, 0.046], [0.112, 0.046], [0.114, 0.062], [0.102, 0.073], [-0.135, 0.073]], 0.031, DARK, 0, 0.007),
    ...ribs(6, (i) => [b('metal', 0.031, 0.0035, 0.007, DARK, [0, 0.0735, -0.11 + i * 0.035])]), b('metal', 0.004, 0.016, 0.075, '#8b8d8c', [0.0165, 0.052, -0.055]), P('metal', cyl(0.0045, 0.0045, 0.03, 10), STEEL, [0.03, 0.052, -0.095], [0, 0, H]), b('metal', 0.003, 0.009, 0.12, STEEL, [0.0185, 0.03, -0.01], [0.06, 0, 0]),
    b('metal', 0.032, 0.036, 0.055, DARK, [0, 0.056, -0.17]), b('metal', 0.011, 0.005, 0.055, STEEL, [0, 0.0775, -0.162], [0.05, 0, 0]), b('metal', 0.0042, 0.01, 0.006, BLACK, [-0.0062, 0.0815, -0.137]), b('metal', 0.0042, 0.01, 0.006, BLACK, [0.0062, 0.0815, -0.137]),
    pr('wood', [[-0.2, 0.0], [-0.2, 0.042], [-0.375, 0.042], [-0.375, 0.006], [-0.33, -0.004], [-0.26, -0.009]], 0.045, WOOD, 0, 0.011), P('wood', cyl(0.0205, 0.0215, 0.15, 18), WOOD, [0, 0.06, -0.285], [H, 0, 0]), b('metal', 0.046, 0.05, 0.012, STEEL, [0, 0.026, -0.382], undefined, undefined, 0.004), ...ribs(3, (i) => [b('metal', 0.047, 0.006, 0.026, BLACK, [0, 0.045, -0.235 - i * 0.045])]),
    tube(0.0085, -0.2, -0.6, 0.026, STEEL), tube(0.0095, -0.37, -0.45, 0.06, STEEL), b('metal', 0.02, 0.052, 0.034, DARK, [0, 0.044, -0.455], [0.12, 0, 0]), b('metal', 0.018, 0.03, 0.036, DARK, [0, 0.034, -0.555]), b('metal', 0.007, 0.03, 0.02, DARK, [0, 0.057, -0.555]), P('metal', torus(0.0125, 0.0022, 20), DARK, [0, 0.078, -0.555]), b('metal', 0.0026, 0.02, 0.0026, BLACK, [0, 0.0765, -0.555]), tube(0.002, -0.46, -0.6, 0.007, STEEL),
    pr('matte', [[0.012, 0.0], [0.05, 0.0], [0.06, -0.03], [0.082, -0.1], [0.076, -0.108], [0.044, -0.104], [0.03, -0.045]], 0.029, BAKE, 0, 0.007), ...guard(-0.022, 0.0), ...akMag(0.2, BAKE), b('metal', 0.012, 0.02, 0.004, STEEL, [0, -0.012, -0.066]),
  ],
  mp5: () => [
    P('metal', cyl(0.0205, 0.0205, 0.36, 22), DARK, [0, 0.045, -0.045], [H, 0, 0]), pr('metal', [[-0.2, 0.01], [0.13, 0.01], [0.13, 0.045], [-0.2, 0.045]], 0.034, DARK, 0, 0.004), pr('matte', [[-0.05, -0.012], [0.075, -0.012], [0.095, 0.014], [-0.05, 0.014]], 0.036, BLACK, 0, 0.005),
    pr('matte', [[0.012, -0.01], [0.055, -0.01], [0.063, -0.045], [0.088, -0.105], [0.052, -0.115], [0.034, -0.05]], 0.032, BLACK, 0, 0.008), ...guard(-0.018, -0.008), pr('metal', [[-0.128, -0.002], [-0.092, -0.002], [-0.092, 0.016], [-0.128, 0.016]], 0.03, DARK),
    pr('metal', [...curve(8, (t) => [-0.127 - t * t * 0.045, 0.01 - t * 0.21]), ...curve(8, (t) => [-0.094 - (1 - t) ** 2 * 0.045, 0.01 - (1 - t) * 0.21])], 0.022, STEEL, 0, 0.003), pr('matte', [[-0.215, 0.002], [-0.215, 0.052], [-0.39, 0.05], [-0.39, 0.014], [-0.36, 0.004]], 0.048, BLACK, 0, 0.014), ...ribs(6, (i) => [b('matte', 0.0495, 0.022, 0.006, '#0f1011', [0, 0.024, -0.245 - i * 0.021])]),
    tube(0.0165, -0.21, -0.4, 0.071, DARK), tube(0.008, -0.39, -0.46, 0.034, STEEL), P('metal', cyl(0.0035, 0.0045, 0.04, 8), STEEL, [-0.026, 0.074, -0.335], [0, 0, H]), P('metal', torus(0.0155, 0.0028, 22), DARK, [0, 0.0875, -0.395]), b('metal', 0.0024, 0.024, 0.0024, BLACK, [0, 0.079, -0.395]), P('metal', cyl(0.011, 0.011, 0.022, 18), DARK, [0, 0.07, 0.09], [0, 0, H]), P('metal', torus(0.0085, 0.003, 18), DARK, [0, 0.0915, 0.09]), b('metal', 0.003, 0.018, 0.045, '#7d8080', [0.0195, 0.052, -0.07]),
  ],
  svd: () => [
    pr('metal', [[-0.24, 0.0], [0.1, 0.0], [0.1, 0.062], [0.085, 0.07], [-0.12, 0.07], [-0.24, 0.05]], 0.033, DARK, 0, 0.005), tube(0.0085, -0.24, -0.82, 0.032, STEEL), pr('wood', [[-0.24, -0.002], [-0.24, 0.052], [-0.5, 0.048], [-0.5, 0.012], [-0.42, 0.002]], 0.044, WOOD2, 0, 0.013), ...ribs(6, (i) => [b('matte', 0.0455, 0.013, 0.02, BLACK, [0, 0.032, -0.28 - i * 0.037])]),
    b('metal', 0.022, 0.05, 0.03, DARK, [0, 0.044, -0.53]), tube(0.007, -0.5, -0.56, 0.058, STEEL), tube(0.0125, -0.82, -0.9, 0.032, DARK), ...ribs(4, (i) => [b('metal', 0.0265, 0.006, 0.01, BLACK, [0, 0.032, -0.835 - i * 0.016])]), b('metal', 0.014, 0.04, 0.02, DARK, [0, 0.055, -0.765]), P('metal', torus(0.0115, 0.002, 18), DARK, [0, 0.081, -0.765]), b('metal', 0.0024, 0.018, 0.0024, BLACK, [0, 0.0775, -0.765]), b('metal', 0.011, 0.005, 0.05, STEEL, [0, 0.078, -0.21]), b('metal', 0.004, 0.009, 0.005, BLACK, [-0.006, 0.0815, -0.188]), b('metal', 0.004, 0.009, 0.005, BLACK, [0.006, 0.0815, -0.188]),
    pr('metal', [[-0.125, -0.085], [-0.055, -0.075], [-0.055, 0.005], [-0.125, 0.005]], 0.026, DARK, 0, 0.004), ...guard(-0.02, 0.002), b('metal', 0.004, 0.018, 0.08, '#85878a', [0.0165, 0.05, -0.07]), P('metal', cyl(0.004, 0.004, 0.028, 10), STEEL, [0.03, 0.055, -0.115], [0, 0, H]),
    pr('wood', [[0.095, 0.045], [0.36, 0.028], [0.37, 0.02], [0.37, -0.095], [0.355, -0.1], [0.2, -0.062], [0.105, -0.095], [0.066, -0.1], [0.052, -0.09], [0.03, 0.0], [0.095, 0.0]], 0.036, WOOD2, 0, 0.009, [[[0.115, 0.015], [0.3, 0.004], [0.3, -0.055], [0.2, -0.035], [0.118, -0.058], [0.095, -0.03]]]), b('matte', 0.037, 0.125, 0.014, BLACK, [0, -0.036, 0.377], undefined, undefined, 0.004), pr('matte', [[0.13, 0.042], [0.25, 0.034], [0.25, 0.052], [0.14, 0.058]], 0.03, '#2a2018', 0, 0.007),
  ],
  rifle: () => [
    pr('wood', [[0.36, -0.075], [0.372, 0.018], [0.36, 0.024], [0.13, 0.012], [0.09, 0.006], [0.05, 0.032], [-0.78, 0.034], [-0.78, 0.01], [-0.2, -0.014], [-0.06, -0.022], [0.04, -0.03], [0.09, -0.042], [0.2, -0.05]], 0.04, WOOD2, 0, 0.012), b('metal', 0.041, 0.1, 0.006, STEEL, [0, -0.026, 0.372], undefined, undefined, 0.002),
    tube(0.0092, -0.16, -0.94, 0.044, STEEL, 'metal', 0.0125), tube(0.0155, -0.17, 0.05, 0.044, STEEL), P('wood', cyl(0.018, 0.018, 0.5, 16), WOOD2, [0, 0.043, -0.45], [H, 0, 0]), b('metal', 0.046, 0.05, 0.016, STEEL, [0, 0.026, -0.35], undefined, undefined, 0.006), b('metal', 0.043, 0.045, 0.014, STEEL, [0, 0.026, -0.72], undefined, undefined, 0.006),
    tube(0.0115, 0.05, 0.11, 0.044, '#9b9d9e'), P('metal', cyl(0.0048, 0.006, 0.062, 10), '#9b9d9e', [0.036, 0.036, 0.03], [0, 0, 1.2]), P('metal', ball(0.0105), '#9b9d9e', [0.066, 0.025, 0.03]), b('metal', 0.008, 0.012, 0.07, '#8b8d8e', [0.0135, 0.052, -0.05]),
    pr('metal', [[-0.12, -0.075], [-0.05, -0.055], [-0.05, -0.01], [-0.12, -0.01]], 0.022, DARK), ...guard(-0.012, -0.02), b('metal', 0.02, 0.018, 0.09, DARK, [0, 0.064, -0.2]), b('metal', 0.0042, 0.01, 0.006, BLACK, [-0.0062, 0.079, -0.16]), b('metal', 0.0042, 0.01, 0.006, BLACK, [0.0062, 0.079, -0.16]), b('metal', 0.012, 0.005, 0.06, STEEL, [0, 0.074, -0.19]), b('metal', 0.008, 0.02, 0.02, DARK, [0, 0.062, -0.915]), b('metal', 0.0026, 0.016, 0.004, BLACK, [0, 0.0755, -0.915]), P('metal', torus(0.0105, 0.0018, 18), DARK, [0, 0.078, -0.915]),
  ],
  shotgun: () => [
    ...[-1, 1].map((s) => tube(0.0118, -0.06, -0.78, 0.042, STEEL, 'metal', 0.0145, s * 0.0132)), ...[-1, 1].map((s) => tube(0.0092, -0.775, -0.782, 0.042, '#0a0a0a', 'matte', 0.0092, s * 0.0132)), b('metal', 0.007, 0.004, 0.7, STEEL, [0, 0.0545, -0.42]), P('metal', ball(0.0028), BRASS, [0, 0.0585, -0.765]),
    pr('metal', [[-0.075, -0.012], [-0.085, 0.03], [0.02, 0.052], [0.05, 0.03], [0.075, 0.004], [0.06, -0.016]], 0.041, '#7f8284', 0, 0.007), ...[-1, 1].map((s) => P('metal', cyl(0.006, 0.006, 0.0425, 12), STEEL, [0, 0.008 * s + 0.01, -0.05 + s * 0.015], [0, 0, H])), b('metal', 0.009, 0.007, 0.03, STEEL, [0, 0.052, 0.018], [0.25, 0, 0]),
    pr('wood', [[-0.08, -0.008], [-0.08, 0.034], [-0.32, 0.036], [-0.34, 0.026], [-0.3, 0.006], [-0.18, -0.008]], 0.046, WOOD, 0, 0.013), ...guard(-0.004, -0.012, 0.075), pr('wood', [[0.05, 0.026], [0.09, 0.008], [0.37, -0.022], [0.38, -0.03], [0.375, -0.14], [0.36, -0.142], [0.18, -0.07], [0.11, -0.06], [0.06, -0.018]], 0.04, WOOD, 0, 0.012), b('matte', 0.041, 0.118, 0.012, '#3a1c14', [0, -0.084, 0.381], undefined, undefined, 0.004),
  ],
  pistol: () => [
    pr('metal', [[-0.115, 0.012], [-0.11, 0.032], [0.03, 0.034], [0.046, 0.026], [0.046, 0.01], [-0.1, 0.008]], 0.0275, DARK, 0, 0.005), ...ribs(8, (i) => [b('metal', 0.0285, 0.016, 0.0018, BLACK, [0, 0.022, 0.014 + i * 0.0036])]), b('metal', 0.0288, 0.012, 0.032, '#94979a', [0.0005, 0.028, -0.032]), tube(0.0065, -0.1, -0.124, 0.02, STEEL), tube(0.004, -0.12, -0.1246, 0.02, '#060606', 'matte'),
    pr('metal', [[-0.098, -0.004], [0.04, -0.004], [0.052, 0.012], [-0.098, 0.012]], 0.024, DARK), pr('matte', [[0.004, 0.0], [0.045, 0.0], [0.052, -0.02], [0.07, -0.09], [0.026, -0.097], [0.014, -0.04]], 0.03, BAKE, 0, 0.006), b('metal', 0.026, 0.009, 0.046, DARK, [0, -0.095, 0.05], [-0.16, 0, 0]), ...guard(-0.026, 0.0, 0.052), b('metal', 0.006, 0.02, 0.008, STEEL, [0, 0.032, 0.05], [0.6, 0, 0]),
    b('metal', 0.003, 0.0055, 0.006, BLACK, [0, 0.038, -0.1]), b('metal', 0.0042, 0.006, 0.006, BLACK, [-0.0058, 0.038, 0.03]), b('metal', 0.0042, 0.006, 0.006, BLACK, [0.0058, 0.038, 0.03]), b('metal', 0.003, 0.006, 0.02, STEEL, [-0.015, 0.012, 0.025]),
  ],
  knife: () => [pr('metal', [[0.0, -0.012], [0.0, 0.014], [-0.115, 0.014], [-0.155, 0.002], [-0.12, -0.0105]], 0.0036, '#b4b7b8', 0, 0.0014), pr('metal', [[-0.012, 0.0095], [-0.1, 0.0095], [-0.1, 0.007], [-0.012, 0.007]], 0.0042, '#7e8284', 0, 0.0002), b('metal', 0.012, 0.042, 0.009, BRASS, [0, 0, 0.004]), ...ribs(7, (i) => [P(i % 2 ? 'matte' : 'wood', cyl(0.0125, 0.0125, 0.0155, 16), i % 2 ? '#1d1712' : WOOD2, [0, 0, 0.017 + i * 0.0152], [H, 0, 0], [0.8, 1, 1.15])]), P('metal', ball(0.0135), BRASS, [0, 0, 0.127], [0, 0, 0], [0.85, 1.15, 0.7])],
  bat: () => [P('wood', lathe([[0, -0.32], [0.02, -0.318], [0.022, -0.305], [0.0135, -0.29], [0.013, -0.1], [0.02, 0.08], [0.031, 0.26], [0.0335, 0.42], [0.027, 0.465], [0, 0.475]]), '#a9753f'), P('matte', cyl(0.0148, 0.0145, 0.17, 16), '#2a2320', [0, -0.2, 0]), ...ribs(9, (i) => [P('matte', torus(0.0148, 0.0014, 14), '#16110f', [0, -0.275 + i * 0.019, 0], [H + 0.18, 0, 0])]), ...[0.31, 0.37].map((y) => P('matte', cyl(0.0335, 0.0335, 0.012, 20), '#7b2b22', [0, y, 0]))],
  axe: () => [P('wood', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.33, 0.03], [0, -0.24, 0.0], [0, -0.05, 0.012], [0, 0.14, 0], [0, 0.31, -0.004]].map((v) => new THREE.Vector3(...v))), 24, 0.0155, 12), '#9c6a38', [0, 0, 0], [0, 0, 0], [0.75, 1, 1.15]), pr('metal', [[0.045, 0.285], [0.045, 0.245], [-0.03, 0.243], [-0.085, 0.215], [-0.122, 0.185], [-0.132, 0.25], [-0.118, 0.318], [-0.08, 0.298], [-0.03, 0.287]], 0.026, '#55595b', 0, 0.006), pr('metal', [[-0.1, 0.2], [-0.124, 0.183], [-0.135, 0.25], [-0.12, 0.32], [-0.1, 0.309], [-0.108, 0.25]], 0.008, '#c3c7c8', 0, 0.003), P('wood', cyl(0.0145, 0.0145, 0.012, 12), '#c39a5d', [0, 0.292, -0.002])],

  reddot: () => [pr('metal', [[-0.04, 0], [0.04, 0], [0.036, 0.012], [-0.036, 0.012]], 0.026, BLACK), P('metal', lathe([[0.0175, -0.031], [0.0208, -0.031], [0.0208, 0.031], [0.0175, 0.031], [0.0175, -0.031]], 28), BLACK, [0, 0.034, 0], [H, 0, 0]), b('metal', 0.012, 0.012, 0.03, BLACK, [0, 0.012, 0]), P('metal', cyl(0.0075, 0.0075, 0.012, 14), DARK, [0.023, 0.036, 0.004], [0, 0, H]), P('metal', cyl(0.0075, 0.0075, 0.01, 14), DARK, [0, 0.057, 0.004])],
  scope: () => [pr('metal', [[-0.05, -0.012], [0.04, -0.012], [0.03, 0.018], [-0.04, 0.018]], 0.02, DARK), tube(0.0145, -0.1, 0.1, 0.038, BLACK), tube(0.0205, -0.165, -0.1, 0.038, BLACK, 'metal', 0.0165), tube(0.0205, 0.09, 0.15, 0.038, BLACK), tube(0.022, 0.148, 0.185, 0.038, '#0f0f10', 'matte'), P('metal', cyl(0.0135, 0.0135, 0.026, 18), DARK, [0, 0.058, -0.01]), P('metal', cyl(0.0115, 0.0115, 0.022, 18), DARK, [0.021, 0.038, -0.01], [0, 0, H]), P('glass', cyl(0.0185, 0.0185, 0.003, 20), '#5f7fa0', [0, 0.038, -0.1655], [H, 0, 0]), P('glass', cyl(0.018, 0.018, 0.003, 20), '#30405a', [0, 0.038, 0.1855], [H, 0, 0])],
  silencer: () => [tube(0.0175, 0, -0.17, 0, BLACK), tube(0.0185, -0.01, -0.03, 0, DARK), ...ribs(3, (i) => [P('metal', torus(0.0174, 0.0013, 20), DARK, [0, 0, -0.06 - i * 0.04])]), tube(0.0055, -0.165, -0.1712, 0, '#050505', 'matte')],
  brake: () => [tube(0.0135, 0, -0.06, 0, STEEL), ...ribs(3, (i) => [b('metal', 0.0285, 0.013, 0.007, BLACK, [0, 0, -0.018 - i * 0.014])])],
  grip: () => [b('matte', 0.022, 0.012, 0.05, BLACK, [0, -0.005, 0]), P('matte', lathe([[0, -0.1], [0.0145, -0.098], [0.0165, -0.088], [0.0135, -0.05], [0.016, -0.02], [0.013, -0.008], [0, -0.008]]), BLACK), ...ribs(5, (i) => [P('matte', torus(0.0146, 0.0014, 18), '#0e0e0f', [0, -0.035 - i * 0.011, 0], [H, 0, 0])])],
  gunlight: () => [b('metal', 0.02, 0.012, 0.04, BLACK, [0, -0.006, 0]), tube(0.012, 0.035, -0.035, -0.022, DARK), tube(0.0165, -0.035, -0.055, -0.022, DARK, 'metal', 0.013), P('glass', cyl(0.0145, 0.0145, 0.003, 18), '#f3ecca', [0, -0.022, -0.0555], [H, 0, 0])],
  bigmag: () => akMag(0.27, '#2b2d2a').map((g) => g.translate(0, 0.13, 0.13)),
  stock: () => [tube(0.013, 0, 0.17, 0, BLACK), pr('matte', [[0.07, 0.022], [0.21, 0.026], [0.216, -0.085], [0.2, -0.09], [0.16, -0.03], [0.07, -0.018]], 0.034, '#232522', 0, 0.007, [[[0.11, 0.0], [0.19, 0.002], [0.192, -0.05], [0.165, -0.018], [0.11, -0.01]]]), b('matte', 0.036, 0.12, 0.016, '#101010', [0, -0.03, 0.222], undefined, undefined, 0.006)],

  apple: () => [P('matte', lathe([[0, 0.012], [0.014, 0.004], [0.028, 0.006], [0.04, 0.03], [0.042, 0.048], [0.034, 0.068], [0.018, 0.074], [0.006, 0.066], [0, 0.062]], 26), '#a03024'), P('wood', cyl(0.0018, 0.0026, 0.024, 6), WOOD2, [0.002, 0.076, 0], [0, 0, -0.2]), P('matte', ball(0.013, 1), '#5c7a34', [0.014, 0.084, 0], [0, 0, 0.35], [1, 0.14, 0.5])],
  stew: () => can('stew', 0.05, 0.085), beans: () => can('beans', 0.0375, 0.108),
  chocolate: () => [b('matte', 0.075, 0.009, 0.16, '#5b2030', [0, 0.006, 0], undefined, undefined, 0.002), L('chocolate', new THREE.PlaneGeometry(0.155, 0.072), [0, 0.0112, 0], [-H, 0, H]), b('metal', 0.071, 0.005, 0.014, '#d9d4c4', [0, 0.006, 0.084]), b('metal', 0.071, 0.005, 0.014, '#d9d4c4', [0, 0.006, -0.084])],
  water: () => [P('glass', lathe([[0, 0.002], [0.029, 0.0], [0.033, 0.01], [0.033, 0.05], [0.031, 0.06], [0.033, 0.07], [0.033, 0.13], [0.03, 0.15], [0.016, 0.178], [0.0125, 0.19], [0.0125, 0.2]], 24), '#a9d0dc'), P('glass', cyl(0.0305, 0.0305, 0.125, 20), '#7fb4c6', [0, 0.066, 0]), L('water', wrap(0.0338, 0.05), [0, 0.098, 0]), P('matte', cyl(0.0145, 0.0145, 0.018, 20), '#2b6ea6', [0, 0.206, 0])],
  cola: () => [P('metal', lathe([[0, 0.004], [0.024, 0.0], [0.031, 0.008], [0.0325, 0.02], [0.0325, 0.1], [0.027, 0.114], [0.0265, 0.118], [0.0245, 0.115], [0, 0.114]], 26), '#c9cccc'), L('cola', wrap(0.0328, 0.082), [0, 0.06, 0]), P('metal', torus(0.006, 0.0013, 12), '#eceeee', [0, 0.1165, 0.006], [H, 0, 0])],
  bandage: () => [b('matte', 0.1, 0.036, 0.075, '#cfc5a6', [0, 0.018, 0], undefined, undefined, 0.012), L('bandage', new THREE.PlaneGeometry(0.076, 0.056), [0, 0.0365, 0], [-H, 0, 0]), b('matte', 0.112, 0.004, 0.07, '#b8ad8c', [0, 0.018, 0])],
  medkit: () => [b('matte', 0.27, 0.095, 0.19, '#8c2a22', [0, 0.05, 0], undefined, undefined, 0.022), L('cross', new THREE.PlaneGeometry(0.11, 0.11), [0, 0.0985, 0], [-H, 0, 0]), L('cross', new THREE.PlaneGeometry(0.06, 0.06), [0, 0.048, 0.0965]), b('metal', 0.274, 0.004, 0.194, '#c9c2b0', [0, 0.058, 0]), P('matte', torus(0.034, 0.006, 16, Math.PI), DARK, [0, 0.065, -0.098], [-0.3, 0, 0]), ...[-0.085, 0.085].map((x) => b('metal', 0.028, 0.026, 0.008, '#b9b9b0', [x, 0.058, 0.096]))],
  battery: () => [b('matte', 0.24, 0.15, 0.17, '#232527', [0, 0.078, 0], undefined, undefined, 0.008), b('matte', 0.245, 0.03, 0.175, '#2e3134', [0, 0.158, 0], undefined, undefined, 0.006), L('battery', new THREE.PlaneGeometry(0.15, 0.09), [0, 0.078, 0.086]), ...[[-0.085, '#a02a20'], [0.085, '#2a2f38']].flatMap(([x, c]) => [P('metal', cyl(0.009, 0.011, 0.02, 14), '#a8a9a4', [x, 0.183, 0.05]), P('matte', cyl(0.018, 0.018, 0.006, 16), c, [x, 0.175, 0.05])]), ...ribs(6, (i) => [P('matte', cyl(0.011, 0.011, 0.006, 14), '#17181a', [-0.075 + i * 0.03, 0.175, -0.03])]), P('matte', torus(0.05, 0.005, 16, Math.PI), DARK, [0, 0.17, 0])],
  plug: () => [P('metal', cyl(0.0095, 0.0095, 0.024, 16), '#a9aaa6', [0, 0.012, 0]), ...ribs(6, (i) => [P('metal', torus(0.0094, 0.0009, 14), '#8c8d88', [0, 0.003 + i * 0.0036, 0], [H, 0, 0])]), P('metal', cyl(0.0145, 0.0145, 0.014, 6), '#b8b9b4', [0, 0.031, 0]), P('matte', cyl(0.0072, 0.0105, 0.044, 16), '#ece8dc', [0, 0.06, 0]), ...ribs(4, (i) => [P('matte', torus(0.0084, 0.0015, 16), '#ece8dc', [0, 0.05 + i * 0.0075, 0], [H, 0, 0])]), P('metal', cyl(0.0042, 0.005, 0.014, 12), '#8d8e89', [0, 0.089, 0])].map((g) => g.rotateZ(-H).scale(1.6, 1.6, 1.6).translate(-0.07, 0.024, 0)),
  wheel: () => wheelParts(0.34, 0.19).map((g) => g.rotateZ(H).translate(0, 0.1, 0)),
  jerrycan: () => [b('metal', 0.165, 0.43, 0.34, '#5a2620', [0, 0.215, 0], undefined, undefined, 0.028), ...[-1, 1].flatMap((s) => [b('metal', 0.006, 0.36, 0.022, '#6d3028', [s * 0.083, 0.2, 0], [0.72, 0, 0]), b('metal', 0.006, 0.36, 0.022, '#6d3028', [s * 0.083, 0.2, 0], [-0.72, 0, 0]), L('oil', new THREE.PlaneGeometry(0.15, 0.09), [s * 0.0875, 0.2, 0], [0, s * H, 0])]), ...[-0.045, 0, 0.045].map((x) => P('metal', cap(0.009, 0.16), '#4a1f1a', [x, 0.47, 0.04], [H, 0, 0])), b('metal', 0.12, 0.04, 0.02, '#4a1f1a', [0, 0.445, 0.125]), b('metal', 0.12, 0.04, 0.02, '#4a1f1a', [0, 0.445, -0.045]), P('metal', cyl(0.026, 0.03, 0.05, 18), STEEL, [0, 0.45, -0.125], [-0.35, 0, 0])],
  toolbox: () => [b('metal', 0.4, 0.15, 0.19, '#2b4b6b', [0, 0.076, 0], undefined, undefined, 0.006), pr('metal', [[-0.1, 0.15], [0.1, 0.15], [0.1, 0.165], [0.05, 0.2], [-0.05, 0.2], [-0.1, 0.165]], 0.406, '#335878'), b('metal', 0.41, 0.006, 0.2, '#1c3044', [0, 0.151, 0]), P('metal', cap(0.008, 0.19), STEEL, [0, 0.228, 0], [0, 0, H]), ...[-0.1, 0.1].flatMap((x) => [b('metal', 0.012, 0.035, 0.014, STEEL, [x, 0.213, 0]), b('metal', 0.03, 0.045, 0.008, '#b0b1ac', [x * 1.2, 0.15, 0.1])]), L('tool', new THREE.PlaneGeometry(0.16, 0.08), [0, 0.075, 0.0962])],
};
function can(id, r, h) { return [P('metal', lathe([[0, 0.003], [r * 0.93, 0.002], [r, 0.0], [r * 1.03, 0.003], [r, 0.007], [r, h - 0.007], [r * 1.03, h - 0.003], [r, h], [r * 0.93, h - 0.003], [0, h - 0.004]], 28), '#b9bbb6'), L(id, wrap(r * 1.004, h - 0.018), [0, h / 2, 0]), P('metal', torus(r * 0.6, 0.0008, 24), '#8f918c', [0, h - 0.0035, 0], [H, 0, 0]), P('metal', torus(r * 0.2, 0.0016, 14), '#a5a7a2', [0, h - 0.001, r * 0.45], [H, 0, 0])]; }
export function wheelParts(r, w) { // вісь обертання вздовж x
  const t = w / 2, k = r / 0.34;
  return [P('matte', lathe([[r * 0.62, -t * 0.8], [r * 0.78, -t], [r * 0.93, -t * 0.94], [r * 0.985, -t * 0.72], [r, -t * 0.4], [r, t * 0.4], [r * 0.985, t * 0.72], [r * 0.93, t * 0.94], [r * 0.78, t], [r * 0.62, t * 0.8]], 36), '#1c1c1b', [0, 0, 0], [0, 0, H]),
    ...Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2; return [-1, 1].map((s) => P('matte', box(w * 0.4, 0.016 * k, 0.04 * k), '#131312', [s * w * 0.23, Math.cos(a) * r, Math.sin(a) * r], [a + s * 0.0, s * 0.35, 0])); }).flat(),
    P('metal', lathe([[r * 0.2, t * 0.5], [r * 0.38, t * 0.62], [r * 0.5, t * 0.3], [r * 0.58, t * 0.45], [r * 0.63, t * 0.86], [r * 0.655, t * 0.8], [r * 0.64, -t * 0.8], [r * 0.6, -t * 0.8], [r * 0.55, t * 0.2]], 32), '#a7a69c', [0, 0, 0], [0, 0, H]), P('metal', cyl(r * 0.22, r * 0.22, w * 0.7, 20), '#8c8b82', [0, 0, 0], [0, 0, H]), P('metal', ball(r * 0.16), '#b9b8ae', [-t * 0.7, 0, 0], [0, 0, 0], [0.5, 1, 1]), P('metal', ball(r * 0.16), '#b9b8ae', [t * 0.7, 0, 0], [0, 0, 0], [0.5, 1, 1]),
    ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2; return [-1, 1].map((s) => P('metal', cyl(0.011 * k, 0.011 * k, 0.02, 6), '#77766e', [s * t * 0.62, Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34], [0, 0, H])); }).flat(),
    ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return P('matte', cyl(r * 0.055, r * 0.055, w * 0.35, 12), '#0d0d0d', [0, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5], [0, 0, H]); })];
}
for (const [id, n, loose] of [['ammo9', 6, [0.0055, 0.024]], ['ammo12', 3, [0.0095, 0.05]], ['ammo762', 4, [0.0062, 0.05]], ['ammo545', 5, [0.0052, 0.042]]])
  MODELS[id] = () => [b('matte', 0.115, 0.05, 0.075, { ammo9: '#9a8a5c', ammo12: '#8f3c28', ammo762: '#6f6a45', ammo545: '#5a6249' }[id], [0, 0.026, 0], undefined, undefined, 0.002), L(id, new THREE.PlaneGeometry(0.11, 0.07), [0, 0.0516, 0], [-H, 0, 0]), L(id, new THREE.PlaneGeometry(0.11, 0.045), [0, 0.026, 0.038]),
    ...Array.from({ length: n }, (_, i) => id === 'ammo12' ? [P('matte', cyl(0.0095, 0.0095, 0.045, 14), '#a0281e', [0.075 + (i % 2) * 0.012, 0.0095, -0.03 + i * 0.022], [0, 0, H]), P('metal', cyl(0.01, 0.01, 0.014, 14), BRASS, [0.075 + (i % 2) * 0.012 - 0.024, 0.01, -0.03 + i * 0.022], [0, 0, H])] : shellRound(0.072 + (i % 3) * 0.007, loose[0], -0.03 + i * 0.013, loose[0], loose[1], H)).flat()];

/* sight: лінія прицілювання; muzzle: [y, z]; кріплення модифікацій; руки: права R і ліва L */
export const GUN = {
  pistol: { sight: 0.0405, muzzle: [0.02, -0.124], under: [-0.003, -0.07], R: [0.002, -0.04, 0.05], L: [-0.012, -0.055, 0.045], hip: [0.15, -0.145, -0.42], ads: -0.4 },
  mp5: { sight: 0.0915, muzzle: [0.034, -0.46], under: [0.002, -0.33], optic: [0.066, -0.03], stock: [0.03, 0.125], mag: true, R: [0.002, -0.045, 0.055], L: [-0.002, 0.0, -0.3], hip: [0.17, -0.19, -0.44], ads: -0.27 },
  shotgun: { sight: 0.0585, muzzle: [0.042, -0.785], under: [0.0, -0.34], R: [0.002, -0.025, 0.075], L: [-0.002, -0.006, -0.22], hip: [0.17, -0.18, -0.42], ads: -0.23 },
  rifle: { sight: 0.082, muzzle: [0.044, -0.94], optic: [0.066, -0.04], R: [0.002, -0.022, 0.085], L: [-0.002, -0.006, -0.3], hip: [0.17, -0.185, -0.42], ads: -0.24 },
  ak: { sight: 0.0862, muzzle: [0.026, -0.6], under: [-0.006, -0.32], optic: [0.077, -0.05], stock: [0.024, 0.122], mag: true, R: [0.002, -0.045, 0.052], L: [-0.002, -0.0, -0.285], hip: [0.17, -0.2, -0.45], ads: -0.25 },
  svd: { sight: 0.0857, muzzle: [0.032, -0.9], optic: [0.074, -0.05], R: [0.002, -0.05, 0.06], L: [-0.002, -0.0, -0.36], hip: [0.17, -0.195, -0.44], ads: -0.24 },
};
export const OPTIC_LINE = { reddot: 0.034, scope: 0.038 };

const geos = {}, geoOf = (k, f) => (geos[k] ??= merge(f()));
export const itemGeo = (id) => geoOf(id, MODELS[id]);
// Частини, які можна замінити: приклад і магазин
function split(id) {
  if (id !== 'ak' && id !== 'mp5') return null;
  return { stock: geoOf(`${id}-stock`, id === 'ak' ? () => [pr('wood', [[0.12, 0.044], [0.12, 0.002], [0.2, -0.018], [0.33, -0.068], [0.345, -0.062], [0.345, 0.034], [0.33, 0.04], [0.2, 0.046]], 0.036, WOOD, 0, 0.01), b('metal', 0.037, 0.1, 0.006, STEEL, [0, -0.013, 0.346], undefined, undefined, 0.002), P('metal', torus(0.009, 0.002, 14), STEEL, [0, -0.052, 0.25])] : () => [pr('matte', [[0.13, 0.05], [0.13, 0.008], [0.2, -0.006], [0.34, -0.055], [0.352, -0.05], [0.352, 0.044], [0.2, 0.055]], 0.034, BLACK, 0, 0.009), b('matte', 0.036, 0.105, 0.01, '#0d0d0d', [0, -0.004, 0.355], undefined, undefined, 0.003)]),
    muzzle: geoOf(`${id}-muzzle`, id === 'ak' ? () => [tube(0.0125, -0.6, -0.672, 0.026, DARK), ...ribs(2, (i) => [b('metal', 0.0265, 0.011, 0.014, BLACK, [0, 0.026, -0.63 - i * 0.022])])] : () => [tube(0.0105, -0.46, -0.482, 0.034, DARK), ...ribs(3, (i) => [b('metal', 0.022, 0.003, 0.006, BLACK, [0, 0.034 + (i - 1) * 0.006, -0.472])])]) };
}

/** Модель предмета з усіма модифікаціями. */
export function itemModel(it) {
  const id = it.item, d = ITEMS[id], g = new THREE.Group(), add = (geo, mat = MATS) => { const q = new THREE.Mesh(geo, mat); q.castShadow = true; g.add(q); return q; };
  if (d.kind === 'wear') {
    if (isShell(id)) add(wearGeo(id), clothMat); else if (['gasmask', 'platevest', 'chestrig', 'schoolbag', 'backpack', 'milpack'].includes(id)) add(wearGeo(id)); else { const f = foldedGeo(id); for (const q of f.geo) add(q, f.mat); }
    return g;
  }
  add(itemGeo(id));
  const G = GUN[id], s = split(id), A = it.att ?? {};
  if (s) { if (!A.stock) add(s.stock); if (!A.muzzle) add(s.muzzle); }
  if (G) for (const [slot, a] of Object.entries(A)) {
    if (!a) continue;
    if (slot === 'mag') { const q = add(itemGeo('bigmag')); q.position.set(0, -0.13, -0.13 + (id === 'mp5' ? 0.0 : 0)); q.scale.x = 1.12; continue; }
    const at = G[slot]; if (!at) continue; const q = add(itemGeo(a.item)); q.position.set(0, at[0], at[1]);
  }
  return g;
}
export const itemKey = (it) => `${it.item}|${Object.values(it.att ?? {}).filter(Boolean).map((a) => a.item)}`;

export function groundMesh(it) {
  const id = it.item, d = ITEMS[id], m = itemModel(it), g = new THREE.Group(); g.add(m);
  if (d.kind === 'weapon') { m.rotation.set(...(id === 'axe' || id === 'bat' ? [H, 0, 0] : [0, 0, H])); m.position.y = 0.02; }
  else if (['schoolbag', 'backpack', 'milpack', 'platevest', 'chestrig'].includes(id)) m.rotation.x = -H;
  else if (d.kind === 'att') { m.rotation.z = H; m.position.y = 0.02; }
  if (!['weapon', 'att'].includes(d.kind)) { const bb = new THREE.Box3().setFromObject(g, true), c = bb.getCenter(new THREE.Vector3()); m.position.x -= c.x; m.position.z -= c.z; m.position.y -= bb.min.y; }
  return g;
}

/** Просте небо для відблисків на металі. */
export function makeEnv(renderer) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 d; void main(){ vec3 v = normalize(d); float y = v.y; vec3 c = y > 0. ? mix(vec3(.95,.93,.86), vec3(.34,.48,.66), pow(y, .5)) : mix(vec3(.42,.38,.3), vec3(.13,.11,.08), pow(-y, .5)); c += vec3(6.,5.4,4.4) * pow(max(dot(v, normalize(vec3(.5,.7,.4))), 0.), 60.); gl_FragColor = vec4(c, 1.); }' })));
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}

/** Іконки малюємо з тих самих моделей, разом із модифікаціями, у пропорціях сітки. */
export class Icons {
  constructor() {
    this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.25;
    this.scene = new THREE.Scene(); this.scene.environment = makeEnv(this.r); this.scene.environmentIntensity = 0.75; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 30); this.cache = {};
    const a = new THREE.DirectionalLight('#fff3dc', 2.6), c = new THREE.DirectionalLight('#a8c4e0', 0.9); a.position.set(1.5, 3, 3); c.position.set(-3, 1, 1); this.scene.add(a, c);
  }
  get(it) {
    const key = itemKey(it); if (this.cache[key]) return this.cache[key];
    const id = it.item, d = ITEMS[id], [w, h] = d.size, m = itemModel(it), p = new THREE.Group(); p.add(m); this.scene.add(p);
    if (d.kind === 'weapon' || (d.kind === 'att' && id !== 'grip' && id !== 'bigmag')) { if (id === 'axe' || id === 'bat') p.rotation.set(0, H, H, 'ZYX'); else p.rotation.set(0.1, H, 0); }
    else if (id === 'grip' || id === 'bigmag') p.rotation.set(0, H * 0.8, 0);
    else if (['schoolbag', 'backpack', 'milpack'].includes(id)) p.rotation.set(0.15, 0.4, 0);
    else if (d.slots?.[0] === 'head' || d.slots?.[0] === 'face') p.rotation.set(0.12, Math.PI - 0.55, 0);
    else if (['platevest', 'chestrig'].includes(id)) p.rotation.set(0.08, Math.PI - 0.35, 0);
    else if (d.kind === 'wear') p.rotation.set(1.05, Math.PI, 0, 'XYZ');
    else if (id === 'chocolate') p.rotation.set(1.2, H, 0.0, 'XYZ'); else if (id === 'wheel') p.rotation.set(1.1, 0.2, 0); else if (id === 'jerrycan') p.rotation.set(0.15, H * 0.75, 0); else p.rotation.set(0.42, -0.5, 0);
    p.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(p, true), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3()), k = Math.max(s.x / w, s.y / h) * 0.56;
    this.r.setSize(w * 72, h * 72, false); Object.assign(this.cam, { left: -k * w, right: k * w, top: k * h, bottom: -k * h }); this.cam.position.set(c.x, c.y, c.z + 10); this.cam.updateProjectionMatrix();
    this.r.render(this.scene, this.cam); this.scene.remove(p);
    return (this.cache[key] = this.r.domElement.toDataURL());
  }
}
export { skinMat };
