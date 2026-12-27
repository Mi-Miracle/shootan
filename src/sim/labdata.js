import { hash2 } from './rng.js';

/** Лабораторії: у якому місці (plan із geography.js), що стоїть у серці, дзеркало, хто живе. */
export const LAB_SITES = {
  agro: { plan: 'agro', name: 'Об\'єкт «Глина»', core: 0, flip: 1, live: ['shade', 'whisper', 'crawler', 'toxic'], boss: 'hurler' },
  yantar: { plan: 'yantar', name: 'Об\'єкт «Озеро»', core: 1, flip: -1, live: ['whisper', 'whisper', 'runner', 'toxic'], boss: 'whisper' },
  darkv: { plan: 'darkv', name: 'Об\'єкт «Яр»', core: 2, flip: 1, live: ['leaper', 'shade', 'runner', 'crawler'], boss: 'brute' },
  jup: { plan: 'jup', name: 'Об\'єкт «Орбіта»', core: 3, flip: -1, live: ['hurler', 'whisper', 'shade', 'walker'], boss: 'hurler' },
  pripyat: { name: 'Колектор під Прип\'яттю', live: [] },
  npp: { name: 'ЧАЕС, четвертий блок', live: ['shade', 'bloat', 'whisper', 'toxic'], boss: 'hurler' },
};
export const codeOf = (key) => String(1000 + Math.floor(hash2([...key].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) % 9973, 11, 317) * 8999));
export const isLabDoor = (kind) => kind === 'labdoor' || kind === 'labcode';
