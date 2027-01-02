import { FACTIONS } from '../sim/factions.js';
import { P, box, cyl, merge } from './parts.js';
import { PROPS } from './props3d.js';

/* Подвір'я бази фракції (габарити мають збігатися з src/sim/outposts.js): прапор барви фракції, дошка оголошень, спільна скриня. Назва моделі: fflag:loner. */
const b = (m, w, h, d, c, p, r, bev = 0.006) => P(m, box(w, h, d, bev), c, p, r), R = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }, WOOD = ['#7a6648', '#6c5a40', '#857054', '#61503a'], DK = '#33312c', col = (s) => FACTIONS[s]?.color ?? '#8d8874';
/** Знак фракції простими фігурами на полотнищі: [x, y, ширина, висота, нахил], середина 0. */
const MARK = {
  loner: [[0, 0.1, 0.07, 0.5, 0.5], [0.03, -0.12, 0.07, 0.36, -0.55]], liq: [[0, 0, 0.5, 0.09, 0.7], [0, 0, 0.5, 0.09, -0.7]], stone: [[0, 0, 0.3, 0.3, 0.785]], inst: [[0, 0, 0.5, 0.06, 0], [0, 0.14, 0.34, 0.06, 0], [0, -0.14, 0.34, 0.06, 0]],
  order: [[0, 0, 0.1, 0.52, 0], [0.16, 0, 0.1, 0.52, 0], [-0.16, 0, 0.1, 0.52, 0]], merid: [[0, 0, 0.07, 0.56, 0], [0, 0, 0.56, 0.07, 0]], tuty: [[0, -0.1, 0.36, 0.26, 0], [0, 0.1, 0.27, 0.27, 0.785]], bandit: [[-0.13, 0.04, 0.36, 0.08, -0.5], [0.13, 0.04, 0.36, 0.08, 0.5]], free: [[0, -0.14, 0.08, 0.24, 0], [0, 0.08, 0.3, 0.3, 0.785]], echo: [[0, 0, 0.3, 0.05, 0]],
};
Object.assign(PROPS, {
  fflag: (s) => { const out = [P('metal', cyl(0.035, 0.05, 6.4, 12), '#8b8f8f', [0, 3.2, 0]), b('concrete', 0.5, 0.18, 0.5, '#8a8780', [0, 0.06, 0]), P('metal', cyl(0.06, 0.06, 0.05, 12), DK, [0, 6.42, 0])], N = 9, W = 1.7, wave = (x) => Math.sin(x * 4.4) * 0.1 * Math.min(1, x + 0.25), M = MARK[s] ?? [];
    for (let i = 0; i < N; i++) { const x0 = i / N * W, x1 = (i + 1) / N * W, z0 = wave(x0), z1 = wave(x1); out.push(b('matte', Math.hypot(x1 - x0, z1 - z0) + 0.012, 1.05, 0.012, col(s), [0.05 + (x0 + x1) / 2, 5.72, (z0 + z1) / 2], [0, -Math.atan2(z1 - z0, x1 - x0), 0], 0)); }
    for (const q of [-1, 1]) for (const [x, y, w, h, a] of M) out.push(b('matte', w, h, 0.01, '#e6dfca', [0.05 + W / 2 + x, 5.72 + y, wave(W / 2 + x) + q * 0.05], [0, 0, a], 0)); return merge(out); },
  fboard: (s) => merge([...[-0.9, 0.9].map((x) => b('wood', 0.09, 2, 0.09, WOOD[3], [x, 1, 0])), ...Array.from({ length: 5 }, (_, i) => b('wood', 1.78, 0.2, 0.03, WOOD[i % 4], [0, 0.85 + i * 0.205, 0.03])), b('wood', 2.1, 0.05, 0.34, WOOD[1], [0, 2.02, 0.04], [0.2, 0, 0]), b('paint', 0.42, 0.3, 0.008, col(s), [-0.58, 1.58, 0.052], undefined, 0),
    ...Array.from({ length: 9 }, (_, i) => b('matte', 0.2 + R(i) * 0.1, 0.26 + R(i + 9) * 0.06, 0.005, ['#d9d3c0', '#cfc6a8', '#e2ddcf'][i % 3], [-0.62 + (i % 5) * 0.31 + R(i + 3) * 0.05, i < 5 ? 1.13 : 1.5, 0.052 + i * 0.001], [0, 0, (R(i + 5) - 0.5) * 0.14], 0)).filter((_, i) => i !== 5)]),
  fvault: (s) => merge([b('metal', 1.5, 0.6, 0.78, '#4d5648', [0, 0.32, 0], undefined, 0.02), b('metal', 1.52, 0.17, 0.8, '#59634f', [0, 0.72, 0], undefined, 0.03), b('paint', 1.3, 0.1, 0.006, col(s), [0, 0.43, 0.393], undefined, 0), ...[-0.45, 0.45].flatMap((x) => [b('metal', 0.07, 0.72, 0.03, DK, [x, 0.4, 0.4]), b('metal', 0.1, 0.1, 0.05, '#8d8f8c', [x, 0.62, 0.41])]), ...[-1, 1].map((x) => b('metal', 0.03, 0.05, 0.26, DK, [x * 0.77, 0.42, 0])), ...[-0.6, 0.6].map((x) => b('wood', 0.1, 0.06, 0.8, WOOD[3], [x, 0.03, 0]))]),
});
export const FACTION_PROPS = Object.keys(FACTIONS).filter((k) => k !== 'echo').flatMap((k) => [`fflag:${k}`]).concat('fboard:loner', 'fvault:loner');
