import { P, ball, cyl, torus } from './parts.js';
import { b, bore, pr, ribs, tube } from './items3d.js';
import { mv, rod } from './arms3d.js';

/* Заготовки, з яких складено вогнепальну зброю (guns3d.js, armory3d.js). Дуло в -z, нуль біля спускового гачка. */
export const H = Math.PI / 2, STEEL = '#4a4d50', DARK = '#26282a', BLACK = '#17181a', BRASS = '#b98d44', WOOD = '#8a4f28', WOOD2 = '#6b3d1f', LIGHT = '#8f9294', SAND = '#7d7258', OLIVE = '#4b5139', RUBBER = '#101011';
/** Планка зі зубцями вздовж z. */
export const rail = (z0, z1, y, c = BLACK) => { const n = Math.max(2, Math.round((z1 - z0) / 0.011)); return [b('metal', 0.0155, 0.004, z1 - z0, c, [0, y - 0.004, (z0 + z1) / 2]), ...ribs(n, (i) => [b('metal', 0.021, 0.0045, 0.0055, c, [0, y, z0 + (i + 0.5) * (z1 - z0) / n], undefined, undefined, 0.001)])]; };
export const flip = (z, y, front) => [b('metal', 0.014, 0.006, 0.014, DARK, [0, y + 0.002, z]), ...(front ? [b('metal', 0.0026, 0.016, 0.0026, BLACK, [0, y + 0.011, z]), ...[-1, 1].map((q) => b('metal', 0.0022, 0.015, 0.008, DARK, [q * 0.007, y + 0.01, z], [0, 0, -q * 0.12]))] : [b('metal', 0.0042, 0.012, 0.005, BLACK, [-0.0062, y + 0.009, z]), b('metal', 0.0042, 0.012, 0.005, BLACK, [0.0062, y + 0.009, z])])];
export const grip = (c, w = 0.029, m = 'matte') => pr(m, [[0.012, 0.004], [0.052, 0.004], [0.061, -0.03], [0.083, -0.1], [0.076, -0.109], [0.043, -0.104], [0.029, -0.045]], w, c, 0, 0.008);
export const checker = (w = 0.031, c = '#0b0b0c') => ribs(8, (i) => [b('matte', w, 0.0018, 0.022, c, [0, -0.026 - i * 0.0088, 0.05 + i * 0.003], [0.26, 0, 0])]);
export const vents = (z0, z1, y, w, n, c = '#060606', h = 0.012, r = 0.6) => ribs(n, (i) => [b('matte', w, h, (z1 - z0) / n * r, c, [0, y, z0 + (i + 0.5) * (z1 - z0) / n], undefined, undefined, 0.002)]);
export const brakeAt = (z, y, r = 0.0135) => [tube(r, z, z - 0.05, y, DARK), ...ribs(3, (i) => [b('matte', r * 2.04, r * 0.75, 0.006, '#050505', [0, y, z - 0.012 - i * 0.012])])];
export const flash = (z, y, r = 0.011) => [tube(r, z, z - 0.042, y, DARK), ...ribs(4, (i) => { const a = i * H + 0.78; return [b('matte', 0.004, 0.004, 0.026, '#050505', [Math.cos(a) * r, y + Math.sin(a) * r, z - 0.024])]; }), ...bore(z - 0.0425, y, 0.005)];
export const boxMag = (z, w, d, h, c, lean = 0, m = 'matte') => [pr(m, [[z - d / 2, 0.004], [z + d / 2, 0.004], [z + d / 2 - lean, -h + 0.004], [z - d / 2 - lean, -h - 0.004]], w, c, 0, 0.004), ...ribs(4, (i) => [b(m, w + 0.0014, 0.0035, d * 0.86, c === BLACK ? '#2a2c2e' : BLACK, [0, -h * (0.3 + i * 0.17), z - lean * (0.3 + i * 0.17)])]), b('matte', w + 0.004, 0.008, d + 0.006, '#0d0e0f', [0, -h, z - lean], undefined, undefined, 0.002)];
export const drum = (z, y, r, w, c = DARK) => [P('metal', cyl(r, r, w, 36), c, [0, y, z], [H, 0, 0]), ...[-1, 1].flatMap((q) => [P('metal', torus(r * 0.86, 0.0022, 34), STEEL, [0, y, z + q * w / 2]), P('metal', cyl(r * 0.28, r * 0.28, 0.004, 20), STEEL, [0, y, z + q * (w / 2 + 0.001)], [H, 0, 0])]), ...ribs(8, (i) => { const a = i / 8 * 6.283; return [b('metal', 0.004, r * 0.5, 0.002, STEEL, [Math.sin(a) * r * 0.55, y + Math.cos(a) * r * 0.55, z + w / 2 + 0.0008], [0, 0, -a])]; })];
export const handleR = (z, y = 0.05, c = '#9a9c9a') => mv('bolt', b('metal', 0.004, 0.012, 0.05, c, [0.0185, y, z + 0.03]), P('metal', cyl(0.0045, 0.005, 0.026, 12), STEEL, [0.031, y, z], [0, 0, H]), P('metal', ball(0.0065), STEEL, [0.044, y, z]));
export const port = (z, y, x = 0.0185, l = 0.062) => b('matte', 0.003, 0.016, l, '#050505', [x, y, z]);
export const butt = (z, h = 0.115, y = -0.02, w = 0.036) => b('matte', w, h, 0.014, RUBBER, [0, y, z], undefined, undefined, 0.004);
export const place = (l, x, y, z) => l.map((g) => g.translate(x, y, z));
export const boltRod = (y, c = '#9b9d9e') => mv('bolt', P('metal', cyl(0.009, 0.009, 0.1, 18), c, [0, y, 0.01], [H, 0, 0]), rod('metal', [0.008, y - 0.004, 0.03], [0.056, y - 0.017, 0.03], 0.0046, c), P('metal', ball(0.0105), DARK, [0.062, y - 0.019, 0.03]));
