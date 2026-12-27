/* Побутові речі, строки їжі й місця, де можна сісти чи лягти. Лише числа, без інших модулів: їх бере items.js. Правила в household.js. */
export const HOUSEHOLD = {
  gascyl: { name: 'Газовий балон', kind: 'home', size: [3, 3], gas: true },
  gasstove: { name: 'Газова плитка', kind: 'home', size: [4, 2], place: 'stove' },
  genset: { name: 'Бензиновий генератор', kind: 'home', size: [5, 4], place: 'gen' },
  minifridge: { name: 'Малий холодильник', kind: 'home', size: [5, 6], place: 'fridge' },
  charger: { name: 'Зарядний пристрій', kind: 'home', size: [3, 2], place: 'charger' },
  cable: { name: 'Подовжувач', kind: 'home', size: [2, 2] },
  powerstrip: { name: 'Розетковий блок', kind: 'home', size: [2, 1], place: 'strip' },
  rotfood: { name: 'Зіпсована їжа', kind: 'food', stack: 6, size: [1, 1], food: 3, rotten: true, time: 1.6 },
};
export const HOUSE_LOOT = {
  home: [['gascyl', 1.6, 1, 1], ['cable', 1.6, 1, 1], ['powerstrip', 1.4, 1, 1]], kitchen: [['gascyl', 4, 1, 1], ['gasstove', 1.2, 1, 1]], garage: [['cable', 5, 1, 2], ['powerstrip', 3, 1, 1], ['gascyl', 3, 1, 1], ['charger', 2.2, 1, 1], ['genset', 1.2, 1, 1]], farm: [['gascyl', 3, 1, 1], ['genset', 0.7, 1, 1]], hunter: [['gascyl', 2, 1, 1], ['gasstove', 2, 1, 1]], worker: [['charger', 1, 1, 1], ['cable', 3, 1, 1]],
};
/** Скільки ігрових годин їжа лежить без холоду: [години, на що перетвориться]. Консерви, сухарі й сушене не псуються. */
const M = 'rotmeat', R = 'rotfood';
export const SPOIL = {
  rawmeat: [30, M], liver: [24, M], heart: [24, M], kidney: [24, M], hotmeat: [30, M], skewraw: [30, M], fillet: [20, M], ...Object.fromEntries(['fish', 'roach', 'perch', 'goby', 'bream', 'mullet', 'flounder', 'carp', 'pike', 'catfish', 'seabass', 'glowfin'].map((k) => [k, [20, M]])),
  meat: [70, M], offal: [60, M], hotsteak: [70, M], skewer: [70, M], friedfillet: [50, M], friedfish: [50, M], glowfillet: [50, M], sausage: [90, R], milk: [36, R], egg: [120, R], friedegg: [50, R], omelette: [40, R], cheese: [140, R], dumplings: [40, R], pancakes: [60, R], pie: [80, R], dough: [30, R], bakedpotato: [80, R], tomato: [110, R], cucumber: [110, R], porcini: [60, R], chanterelle: [60, R], birchbolete: [60, R], strawberry: [60, R], raspberry: [60, R], blackberry: [70, R],
};
/** Місця: висота сидіння, скільки в ряд, глибина посадки; lie: на цьому лежать. Крок уздовж ширини речі. */
export const REST = {
  chair: { h: 0.47 }, armchair: { h: 0.44, back: 0.05 }, sofa: { h: 0.45, n: 3, step: 0.56, back: 0.05 }, bench: { h: 0.47, n: 3, step: 0.5 }, logseat: { h: 0.36, n: 2, step: 0.55 }, toilet: { h: 0.42 },
  bed: { h: 0.5, lie: true, head: 0.55 }, cot: { h: 0.48, lie: true, head: 0.55 }, medbed: { h: 0.62, lie: true, head: 0.55 }, gurney: { h: 0.86, lie: true, head: 0.55 }, mattress: { h: 0.18, lie: true, head: 0.55 },
};
