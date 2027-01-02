import { TUNE } from './config.js';
import { ITEMS } from './items.js';
import { rankOf } from './union.js';
import { SCANNERS } from './scanners.js';

/*
 * Поліпшення в Інституті: майстерня при коморі доводить сканери Сердець і захисні костюми. Рівень лежить у самій речі (it.up 1..3) і лишається з нею назавжди.
 * Сканер чує далі (і ширше бачить зсуви), костюм щільніший, більше спиняє промені й менше сковує рухи. Перший рівень роблять і чужому, якому довіряють; другий і третій лише своїм за званням, і потрібна ще знахідка на осердя.
 */
export const tunable = (id) => !!SCANNERS[id] || (ITEMS[id]?.kind === 'wear' && !!ITEMS[id].set);
/** Скільки чує сканер із поліпшенням. */
export const earOf = (it) => { const D = SCANNERS[it?.item]; return D ? { ...D, hear: Math.round(D.hear * (1 + TUNE.hear * (it.up ?? 0))), traps: Math.round((D.traps ?? 0) * (1 + TUNE.traps * (it.up ?? 0))) } : null; };
/** Чому цю річ зараз не поліпшать; null: можна. */
export function tuneTrouble(p, it, find) {
  const n = it.up ?? 0; if (n >= TUNE.max) return 'Краще вже не зробити'; const need = TUNE.rank[n]; if (p.union?.side !== 'inst') { if (need >= 0) return 'Лише для своїх: вступи в Інститут'; if ((p.rep?.inst ?? 0) < TUNE.rep) return 'Інститут тобі ще не довіряє'; } else if (rankOf(p) < need) return `Потрібне вище звання (${need + 1} з 5)`;
  if (n + 1 >= TUNE.find && !find) return 'Потрібна будь-яка знахідка зі зсуву'; if ((it.cond ?? 100) < 60) return 'Спершу полагодь'; return null;
}
export const gainWord = (id, n) => (SCANNERS[id] ? `чує далі на ${Math.round(TUNE.hear * n * 100)}%` : `щільніший на ${Math.round(TUNE.seal * n * 100)}%, від променів на ${Math.round(TUNE.lead * n * 1000) / 10}%`);
