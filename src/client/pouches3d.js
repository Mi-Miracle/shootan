import { ball, cyl, P, torus } from './parts.js';
import { sewn as box } from './sewn.js';

/*
 * Підсумки, сумки для набоїв, навісні сумки, кобура й піхви. Перед це -z, низ підсумка на y = 0.
 * Кобура, піхви й петля висять із гнізда вниз: горловина на y = 0, тоді зброю з неї видно (doll.js).
 */
const H = Math.PI / 2, OLIVE = '#5a5f43', DEEP = '#4a4f38', STRAP = '#2f3423', HIDE = '#5e3f27', DARKHIDE = '#432b1a', STEEL = '#8d9093', BRASS = '#b08f4a';
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) - 0.5 : 0)).flat();
const strap = (x, y, h, z, c = STRAP, w = 0.017) => P('matte', box(w, h, 0.005, 0.0015), c, [x, y, z]);
const snap = (x, y, z, c = '#23241f') => P('metal', cyl(0.0055, 0.0055, 0.004, 14), c, [x, y, z], [H, 0, 0]);
const buckle = (x, y, z) => [P('matte', box(0.024, 0.017, 0.008, 0.003), '#191a17', [x, y, z]), P('matte', box(0.012, 0.004, 0.0095, 0.001), '#3a3b36', [x, y - 0.002, z])];

/** Підсумок: n відкритих комірок під магазини, кожну тримає гумка з язичком. */
const mags = (n) => { const w = 0.064, all = w * n; return [P('matte', box(all + 0.008, 0.13, 0.01, 0.004), DEEP, [0, 0.066, 0.021]), ...each(n, (i, t) => { const x = n > 1 ? t * (all - w) : 0; return [
  P('matte', box(w * 0.94, 0.112, 0.036, 0.01), OLIVE, [x, 0.056, 0]), P('matte', box(w * 0.8, 0.012, 0.026, 0.005), '#16170f', [x, 0.111, 0.002]), P('matte', box(w * 0.96, 0.007, 0.039, 0.003), DEEP, [x, 0.092, 0]), P('matte', box(w * 0.96, 0.007, 0.039, 0.003), DEEP, [x, 0.03, 0]),
  strap(x, 0.075, 0.12, -0.0195), P('matte', box(0.02, 0.026, 0.007, 0.003), '#6e7355', [x, 0.137, -0.0165], [-0.25, 0, 0]), snap(x, 0.04, -0.0225)]; }), ...[-1, 1].map((s) => strap(s * all * 0.3, 0.066, 0.13, 0.0285))]; };

/** Сумка для набоїв: n відділень під спільним клапаном, над кожним петлі з набоями. */
const rounds = (n) => { const w = 0.03 + 0.04 * n; return [P('matte', box(w, 0.07, 0.05, 0.013), HIDE, [0, 0.036, 0]), P('matte', box(w + 0.006, 0.034, 0.056, 0.012), '#6d4a2e', [0, 0.06, -0.001]), P('matte', box(w + 0.007, 0.004, 0.057, 0.001), DARKHIDE, [0, 0.0445, -0.001]),
  ...each(n, (i, t) => { const x = n > 1 ? t * (w - 0.044) : 0; return [strap(x, 0.042, 0.034, -0.0295, DARKHIDE, 0.012), snap(x, 0.031, -0.0325, BRASS), P('metal', cyl(0.0036, 0.0036, 0.026, 12), BRASS, [x + 0.012, 0.018, -0.0265]), P('metal', cyl(0.0036, 0.0036, 0.026, 12), BRASS, [x - 0.012, 0.018, -0.0265]), P('matte', box(0.034, 0.008, 0.006, 0.002), DARKHIDE, [x, 0.017, -0.0285])]; }), strap(0, 0.045, 0.075, 0.027, DARKHIDE, w * 0.5)]; };

/** Навісна сумка: тіло, клапан на блискавці, кишеня спереду й ремінці. */
const bag = (w, h, d, c, k, clips) => [P('matte', box(w, h, d, Math.min(0.03, d * 0.4)), c, [0, h / 2, 0]), P('matte', box(w * 0.98, h * 0.3, d * 1.05, Math.min(0.026, d * 0.38)), k, [0, h * 0.84, -d * 0.01]), P('matte', box(w * 0.72, h * 0.42, d * 0.3, 0.012), k, [0, h * 0.27, -d * 0.45]), P('metal', box(w * 0.6, 0.004, 0.004, 0.001), STEEL, [0, h * 0.49, -d * 0.53]),
  ...each(clips, (i, t) => { const x = clips > 1 ? t * w * 0.56 : 0; return [strap(x, h * 0.63, h * 0.5, -d * 0.545), ...buckle(x, h * 0.58, -d * 0.56)]; }), ...each(3, (i, t) => P('matte', box(w * 0.94, 0.012, 0.004, 0.001), STRAP, [0, h * (0.5 + t * 0.62), d * 0.505])), P('matte', torus(0.02, 0.004, 18, Math.PI), STRAP, [0, h * 0.985, d * 0.1])];

export const POUCH_MODELS = {
  magpouch: () => mags(1), magpouch2: () => mags(2), magpouch3: () => mags(3),
  ammobag1: () => rounds(1), ammobag2: () => rounds(2), ammobag3: () => rounds(3),
  utilpouch: () => bag(0.16, 0.13, 0.065, '#5b5338', '#50492f', 1), sidebag: () => bag(0.17, 0.2, 0.085, OLIVE, DEEP, 2), cargobag: () => bag(0.23, 0.22, 0.105, '#4d5240', '#3f4434', 2),
  gunholster: () => [P('matte', box(0.034, 0.155, 0.062, 0.012), HIDE, [0, -0.08, -0.004], [0.06, 0, 0]), P('matte', box(0.0365, 0.03, 0.07, 0.01), DARKHIDE, [0, -0.012, -0.002]), P('matte', box(0.036, 0.012, 0.05, 0.005), DARKHIDE, [0, -0.152, -0.009]), P('matte', box(0.0055, 0.075, 0.018, 0.002), DARKHIDE, [0.0195, -0.012, 0.012], [0.2, 0, 0]), snap(0.0225, -0.04, 0.005, BRASS), ...each(6, (i, t) => P('matte', box(0.0355, 0.006, 0.0014), '#8a6a45', [0, -0.08 + t * 0.11, 0.0275]))],
  knifesheath: () => [P('matte', box(0.017, 0.165, 0.04, 0.007), HIDE, [0, -0.085, 0]), P('metal', box(0.0185, 0.022, 0.041, 0.006), STEEL, [0, -0.163, 0]), P('matte', box(0.0195, 0.02, 0.043, 0.006), DARKHIDE, [0, -0.012, 0]), P('matte', box(0.006, 0.05, 0.022, 0.002), DARKHIDE, [0.0105, 0.018, 0]), ...each(7, (i, t) => P('matte', ball(0.0018, 1), '#a5835a', [0.0092, -0.085 + t * 0.12, -0.0145]))],
  toolloop: () => [P('matte', box(0.03, 0.055, 0.008, 0.003), DARKHIDE, [0, -0.005, 0.02]), snap(0, 0.008, 0.0145, BRASS), P('metal', torus(0.026, 0.0035, 26), STEEL, [0, -0.045, 0.004], [H, 0, 0]), P('matte', torus(0.027, 0.0055, 18, Math.PI * 0.35), HIDE, [0, -0.045, 0.004], [H, 0, 0.95])],
};
export const POUCHES = [...Object.keys(POUCH_MODELS).filter((k) => !['gunholster', 'knifesheath', 'toolloop'].includes(k)), 'medpouch'], HANGERS = ['gunholster', 'knifesheath', 'toolloop'];
