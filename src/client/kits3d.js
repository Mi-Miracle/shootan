import { gunPart } from './gunkit.js';
import { bore, tube } from './items3d.js';
import { mv } from './arms3d.js';
import { DARK, STEEL, flip } from './gunparts.js';

/* Зброя й модулі з готових моделей: частини з gunkit.js і те, чого їм бракує (різьба на місці знятої насадки, відкидні приціли). */
const kit = (id, parts, extra = () => []) => () => [gunPart(`${id}.body`), ...parts.split(' ').filter(Boolean).flatMap((p) => mv(p, gunPart(`${id}.${p}`))), ...extra()];
const mod = (id) => () => [gunPart(`mod.${id}`)], nose = (z0, z1, y, r) => mv('tip', tube(r, z0, z1, y, DARK), tube(r + 0.0022, z1 + 0.014, z1, y, STEEL), ...bore(z1 - 0.0004, y, r * 0.55));
export const KITS = {
  vss: kit('vss', 'mag bolt stock'), rifle: kit('rifle', 'bolt'), deagle: kit('deagle', 'mag'), mg4: kit('mg4', 'mag bolt stock'), m14: kit('m14', 'mag bolt'), scar: kit('scar', 'mag bolt stock irons', () => [gunPart('scar.steel')]),
  ak47: kit('ak47', 'mag bolt stock', () => nose(-0.52, -0.562, 0.026, 0.0072)), ak12: kit('ak12', 'mag stock', () => [...nose(-0.53, -0.572, 0.026, 0.0072), ...mv('irons', ...flip(0.045, 0.067, false))]),
  m4: kit('m4', 'mag bolt stock', () => mv('irons', ...flip(-0.295, 0.0555, true), ...flip(0.05, 0.0555, false))), vector: kit('vector', 'mag stock', () => [...nose(-0.285, -0.325, 0.018, 0.0085), ...mv('irons', ...flip(-0.235, 0.0735, true), ...flip(0.045, 0.0735, false))]),
  ...Object.fromEntries(['scope', 'longscope', 'silencer', 'tacsil', 'ubgl', 'reddot', 'reflex', 'holo', 'grip', 'comp'].map((k) => [k, mod(k)])),
};
/** Записи GUN цих моделей: поля замінюють ті, що були. */
export const KIT_GUNS = {
  vss: { sight: 0.079, muzzle: [0.034, -0.53], optic: [0.064, -0.014], mag: true, R: [0.002, -0.05, 0.06], L: [-0.002, -0.002, -0.165], hip: [0.17, -0.195, -0.44], ads: -0.24, under: [-0.004, -0.17], side: [0.02, -0.18], stock: [0.012, 0.05] },
  rifle: { sight: 0.062, muzzle: [0.044, -0.926], optic: [0.062, -0.06], R: [0.002, -0.022, 0.085], L: [-0.002, -0.004, -0.28], hip: [0.17, -0.185, -0.42], ads: -0.24 },
  ak47: { sight: 0.083, muzzle: [0.026, -0.525], under: [-0.004, -0.29], optic: [0.058, -0.03], stock: [0.01, 0.085], mag: true, R: [0.002, -0.045, 0.052], L: [-0.002, 0, -0.2], hip: [0.17, -0.2, -0.45], ads: -0.25, side: [0.022, -0.27] },
  ak12: { R: [0.002, -0.045, 0.056], L: [-0.002, 0, -0.27], hip: [0.17, -0.2, -0.45], ads: -0.25, mag: true, sight: 0.08, muzzle: [0.026, -0.54], under: [0.005, -0.268], side: [0.028, -0.27], optic: [0.065, -0.051], stock: [0.012, 0.094] },
  m4: { sight: 0.0665, muzzle: [0.034, -0.515], under: [0.008, -0.22], side: [0.034, -0.24], optic: [0.055, -0.031], stock: [0.036, 0.15], R: [0.002, -0.045, 0.056], L: [-0.002, 0.004, -0.2], hip: [0.17, -0.2, -0.45], ads: -0.25, mag: true },
  scar: { R: [0.002, -0.048, 0.068], L: [-0.002, 0.012, -0.24], hip: [0.17, -0.2, -0.45], ads: -0.25, mag: true, sight: 0.122, muzzle: [0.034, -0.58], under: [0.012, -0.24], side: [0.034, -0.28], optic: [0.075, -0.05], stock: [0.03, 0.11] },
  vector: { R: [0.002, -0.045, 0.056], L: [-0.002, -0.02, -0.21], hip: [0.16, -0.18, -0.46], ads: -0.29, mag: true, sight: 0.0845, muzzle: [0.018, -0.291], under: [-0.012, -0.245], side: [0.02, -0.25], optic: [0.072, -0.08], stock: [0.036, 0.08] },
  mg4: { R: [0.002, -0.045, 0.056], L: [-0.002, -0.03, -0.26], hip: [0.18, -0.21, -0.45], ads: -0.25, mag: true, sight: 0.0965, muzzle: [0.034, -0.746], under: [-0.03, -0.26], side: [0.02, -0.38], optic: [0.07, -0.02], stock: [0.02, 0.11] },
  deagle: { sight: 0.055, muzzle: [0.0287, -0.163], under: [-0.005, -0.10540000000000001], optic: [0.048, -0.06], stock: [-0.008, 0.055], R: [0.002, -0.042, 0.048], L: [-0.012, -0.055, 0.045], hip: [0.15, -0.145, -0.42], ads: -0.4, mag: true },
  m14: { R: [0.002, -0.03, 0.09], L: [-0.002, 0, -0.32], hip: [0.17, -0.19, -0.43], ads: -0.24, mag: true, sight: 0.075, muzzle: [0.046, -0.777], under: [0.008, -0.34], optic: [0.071, -0.125] },
};
