/*
 * Рухи до справ (sim/deeds.js каже, яка справа). clip: кліп із moves.js, span: відрізок, яким ходить туди й назад, доки справа триває;
 * hands: кисті веде код (work: порпаються перед грудьми, mouth: несуть до рота), тоді тіло стоїть, сидить чи йде як звичайно.
 */
export const DEEDS = {
  eat: { hands: 'mouth' }, dress: { hands: 'work' }, craft: { hands: 'work' }, reload: { gun: true },
  pick: { clip: 'reap', span: [0.35, 1.5] }, reap: { clip: 'reap', span: [0.35, 1.5] }, dig: { clip: 'reap', span: [0.35, 1.5], rate: 1.4 }, high: { clip: 'high', span: [0.35, 1.3] }, open: { clip: 'open', span: [0.3, 0.8] },
  sow: { clip: 'sow', span: [0.8, 1.75] }, pour: { clip: 'pour', span: [0.9, 2.8] }, kneel: { clip: 'kneel', span: [1, 3.8] }, push: { clip: 'push', walk: true },
};
