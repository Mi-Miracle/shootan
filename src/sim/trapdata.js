import { hash2 } from './rng.js';

/* Дані пасток без решти гри: види, предмети, рецепти, лут і розкладка мінних полів. Дії у traps.js. */
export const TRAPS = {
  landmine: { name: 'Міна', r: 0.42, word: 'Знешкодити міну', risk: 0.3, tool: true }, tripmine: { name: 'Розтяжка', wire: 1.3, word: 'Знешкодити розтяжку', risk: 0.22, tool: true },
  beartrap: { name: 'Капкан', r: 0.36, word: 'Зняти капкан' }, cantrap: { name: 'Сигналка', wire: 1.9, word: 'Зняти сигналку' }, flaretrap: { name: 'Світлова сигналка', wire: 1.6, word: 'Зняти світлову сигналку' },
};
const g = (name, size, stack) => ({ name, kind: 'gadget', size, ...(stack ? { stack } : {}) }), R = (cat, name, need, out, time, about, more = {}) => ({ cat, name, need, out, time, about, ...more });
export const TRAPITEMS = { landmine: g('Протипіхотна міна', [2, 2], 2), tripmine: g('Розтяжка з гранатою', [2, 1], 2), beartrap: g('Капкан', [2, 2]), cantrap: g('Сигналка з бляшанок', [2, 1], 3), flaretrap: g('Світлова сигналка', [2, 1], 2), minefinder: g('Міношукач', [2, 4]) };
export const TRAPRECIPES = {
  tripmine: R('gun', 'Розтяжка', { grenade: 1, wire: 1, stick: 2 }, ['tripmine', 1], 5, 'Дріт поперек стежки: зачепив, і за пів секунди вибух. Сам переступай навприсядки', { tool: 'pliers' }), beartrap: R('tool', 'Капкан', { spring: 2, scrap: 2, wire: 1 }, ['beartrap', 1], 9, 'Тримає й ранить кожного, хто наступить', { tool: 'pliers', bench: 'work' }),
  cantrap: R('home', 'Сигналка з бляшанок', { wire: 1, tin: 2, nails: 4 }, ['cantrap', 2], 4, 'Дріт із бляшанками довкола дому: задзвенить, щойно хтось зачепить'), flaretrap: R('home', 'Світлова сигналка', { flare: 1, wire: 1, stick: 1 }, ['flaretrap', 1], 4, 'Зачепив дріт, і фальшфеєр освітлює все навколо'),
};
export const TRAPLOOT = { military: [['landmine', 1.6, 1, 2], ['minefinder', 1.1, 1, 1], ['tripmine', 1, 1, 1], ['flaretrap', 1.2, 1, 1]], farm: [['beartrap', 2.2, 1, 1]], garage: [['beartrap', 1.4, 1, 1]] };

/** Мінні поля біля військових місць: прямокутник осторонь доріг і будівель, по кутах і краях таблички. */
export function placeMines({ props, onRoad, taken }, places, terrain, safe) {
  const mines = []; for (const p of places) {
    let n = { army: 4, military: 3, duga: 3, checkpoint: 2, lab: 2, npp: 2 }[p.kind] ?? 0; const u = (k) => hash2(p.x + k * 3.1, p.z - k * 1.7, 211);
    for (let i = 0; i < 90 && n > 0; i++) {
      const a = u(i) * 6.283, r = p.r + 14 + u(i + 200) * 70, x = Math.round(p.x + Math.cos(a) * r), z = Math.round(p.z + Math.sin(a) * r), W = 13, L = 8; if (safe.some((s) => Math.hypot(s.x - x, s.z - z) < 320) || onRoad(x, z, W * 2, L * 2, 7) || taken(x, z, W * 2, L * 2, 5) || mines.some((m) => Math.hypot(m.x - x, m.z - z) < 34)) continue;
      const H = [[0, 0], [-W, -L], [W, L], [-W, L], [W, -L]].map(([dx, dz]) => terrain.height(x + dx, z + dz, true)); if (Math.min(...H) < 1.4 || Math.max(...H) - Math.min(...H) > 5) continue; n--;
      for (let q = 0; q < 6; q++) for (let k = 0; k < 4; k++) { const h = (s) => hash2(x + q * 5.3, z + k * 9.1, s); if (h(1) < 0.3) continue; mines.push({ x: x + (q - 2.5) * 4.2 + (h(2) - 0.5) * 2.6, z: z + (k - 1.5) * 3.8 + (h(3) - 0.5) * 2.4 }); }
      for (const [dx, dz, rot] of [[0, -L - 1.2, 0], [0, L + 1.2, Math.PI], [-W - 1.2, 0, Math.PI / 2], [W + 1.2, 0, -Math.PI / 2], [-W - 1, -L - 1, 0.8], [W + 1, L + 1, -2.3]]) if (hash2(x + dx, z + dz, 5) > 0.18) props.push({ type: 'minesign', x: x + dx, z: z + dz, rot, r: 0.05, h: 1.3 });
    }
  }
  return mines;
}
