/*
 * Їжа з городу, лісу й кухні. food і water: скільки дає порція; raw: сире може отруїти; cooked: що вийде над вогнем; dried: що вийде на сушарці;
 * warms: гріє; pep: додає сил одразу; med: дія на час (health.js); toxic: отрута; brew: кришать у воду, самого не їдять; seed: що з цього виросте (garden.js); leaves: що лишається.
 */
const veg = (name, food, water, more = {}) => ({ name, kind: 'food', stack: 6, size: [1, 1], food, water, time: 1.6, ...more });
const herb = (name, more = {}) => ({ name, kind: 'food', stack: 10, size: [1, 1], food: 0, brew: true, time: 1, ...more });
const seeds = (name, crop) => ({ name: `Насіння: ${name}`, kind: 'seed', stack: 12, size: [1, 1], seed: crop });
const jar = (name, food, water, more = {}) => ({ name, kind: 'food', stack: 2, size: [1, 1], food, water, time: 2.6, leaves: 'jar', ...more });
export const FOODS = {
  // господарство
  egg: veg('Яйце', 6, 2, { raw: true, cooked: 'friedegg', stack: 6 }), friedegg: veg('Печене яйце', 17, 1, { burns: 'charred' }), omelette: { name: 'Яєчня з салом', kind: 'food', stack: 2, size: [2, 1], food: 44, water: 4, time: 2.6, pep: 12 },
  // город
  potato: veg('Картопля', 5, 1, { raw: true, cooked: 'bakedpotato', seed: 'potato', stack: 8 }), bakedpotato: veg('Печена картопля', 26, 1, { burns: 'charred' }),
  carrot: veg('Морква', 9, 4), beet: veg('Буряк', 8, 3), onion: veg('Цибуля', 5, 1, { seed: 'onion' }), cabbage: veg('Капуста', 14, 9, { stack: 2, size: [2, 2] }), tomato: veg('Помідор', 8, 9), cucumber: veg('Огірок', 6, 11),
  pumpkin: veg('Гарбуз', 24, 12, { stack: 1, size: [3, 2], time: 3.5 }), corn: veg('Кукурудза', 10, 3, { cooked: 'bakedcorn', seed: 'corn' }), bakedcorn: veg('Печена кукурудза', 24, 1, { burns: 'charred' }), wheat: { name: 'Колоски', kind: 'material', stack: 12, size: [1, 1], seed: 'wheat' },
  seedcarrot: seeds('морква', 'carrot'), seedbeet: seeds('буряк', 'beet'), seedcabbage: seeds('капуста', 'cabbage'), seedtomato: seeds('помідори', 'tomato'), seedcucumber: seeds('огірки', 'cucumber'), seedpumpkin: seeds('гарбуз', 'pumpkin'),
  compost: { name: 'Добриво', kind: 'material', stack: 6, size: [1, 1] }, digstick: { name: 'Копачка', kind: 'gadget', size: [4, 1] },
  // дерева й кущі
  pear: veg('Груша', 14, 7, { stack: 5, time: 1.3, dried: 'driedfruit' }), cherry: veg('Вишні', 4, 3, { stack: 12, time: 1 }), plum: veg('Сливи', 7, 4, { stack: 10, time: 1, dried: 'driedfruit' }), raspberry: veg('Малина', 3, 2, { stack: 20, time: 0.8 }), blackberry: veg('Ожина', 3, 2, { stack: 20, time: 0.8 }), strawberry: veg('Суниці', 3, 2, { stack: 20, time: 0.8 }),
  rosehip: herb('Шипшина', { food: 1, stack: 16 }), driedfruit: veg('Сушені фрукти', 12, -2, { stack: 10, time: 1.2 }),
  // гриби
  porcini: veg('Білий гриб', 6, 1, { raw: true, cooked: 'friedmush', dried: 'drymush', stack: 6 }), chanterelle: veg('Лисички', 5, 1, { raw: true, cooked: 'friedmush', dried: 'drymush', stack: 10 }), birchbolete: veg('Підберезник', 5, 1, { raw: true, cooked: 'friedmush', dried: 'drymush', stack: 6 }),
  flyagaric: veg('Мухомор', 3, 0, { raw: true, toxic: 45, stack: 6 }), deathcap: veg('Бліда поганка', 4, 0, { raw: true, toxic: 95, stack: 6 }), glowcap: veg('Світний гриб', 5, 2, { raw: true, dose: 6, med: { calm: 60 }, stack: 6 }),
  friedmush: veg('Смажені гриби', 24, 2, { burns: 'charred' }), drymush: veg('Сушені гриби', 10, -2, { stack: 12 }),
  // трави, чай, кава
  fireweed: herb('Іван-чай', { dried: 'tealeaf' }), mint: herb('М\'ята', { dried: 'tealeaf' }), chamomile: herb('Ромашка', { dried: 'tealeaf' }), tealeaf: herb('Чайне листя', { stack: 20 }), coffee: herb('Мелена кава', { stack: 8 }),
  // комора
  flour: herb('Борошно', { stack: 6 }), sugar: herb('Цукор', { food: 6, brew: false, stack: 10 }), salt: herb('Сіль', { stack: 10 }), buckwheat: herb('Гречка', { stack: 6 }),
  dough: veg('Тісто', 6, 1, { raw: true, cooked: 'bread', stack: 4 }), bread: veg('Хліб', 34, 0, { stack: 4, burns: 'charred' }), hardtack: veg('Сухарі', 20, -3, { stack: 10 }), pancakes: veg('Деруни', 40, 2, { stack: 4 }), dumplings: veg('Вареники', 48, 4, { stack: 4 }), pie: veg('Пиріг з ягодами', 60, 4, { stack: 2, size: [2, 2], pep: 20, time: 3 }),
  jar: { name: 'Скляна банка', kind: 'material', stack: 4, size: [1, 1] },
  pickles: jar('Солоні огірки', 18, 14), saltedtomato: jar('Помідори в банці', 20, 16), kraut: jar('Квашена капуста', 24, 12, { med: { vitamins: 240 } }), jam: jar('Варення', 42, 2, { pep: 25 }), pickledmush: jar('Мариновані гриби', 28, 6), jarmeat: jar('Домашня тушонка', 62, 6), jarfish: jar('Рибна консерва', 54, 6),
  compote: { name: 'Банка компоту', kind: 'drink', stack: 2, size: [1, 1], water: 46, food: 10, pep: 15, time: 2, leaves: 'jar' },
  ration: { name: 'Сухпайок', kind: 'food', stack: 2, size: [2, 1], food: 85, water: 6, pep: 30, med: { pep: 90 }, time: 4 }, mre: { name: 'Армійський сухпайок', kind: 'food', stack: 1, size: [2, 2], food: 100, water: 18, warms: 20, pep: 40, med: { pep: 150 }, time: 5 },
  energy: { name: 'Енергетик «Блискавка»', kind: 'drink', stack: 3, size: [1, 1], water: 14, food: 4, pep: 60, med: { pep: 180 }, time: 1.6, leaves: 'tin' }, tonic: { name: 'Саморобний тонік', kind: 'drink', size: [1, 2], water: 40, food: 8, pep: 50, med: { pep: 240 }, time: 2, leaves: 'bottle' },
  condensed: { name: 'Згущене молоко', kind: 'food', stack: 2, size: [1, 1], food: 40, water: 4, pep: 25, time: 2.2, leaves: 'tin' },
};
export const FOOD_LOOT = {
  pockets: [['stashnote', 2.2, 1, 1]], hunter: [['stashnote', 3, 1, 1]], soldier: [['stashnote', 2.2, 1, 1]], lab: [['passsci', 1.6, 1, 1]],
  home: [['jar', 3, 1, 2], ['salt', 2, 1, 3], ['sugar', 2, 1, 3], ['coffee', 1.6, 1, 2], ['potato', 2.5, 1, 4], ['onion', 2, 1, 3], ['pickles', 1.6, 1, 1], ['jam', 1.4, 1, 1], ['seedcarrot', 1.2, 2, 5], ['seedtomato', 1, 2, 5]],
  shop: [['energy', 5, 1, 2], ['coffee', 3, 1, 3], ['sugar', 3, 1, 4], ['salt', 3, 1, 4], ['flour', 4, 1, 3], ['buckwheat', 4, 1, 3], ['condensed', 3, 1, 1], ['tealeaf', 3, 2, 6], ['bread', 2, 1, 1], ['seedcucumber', 2, 2, 6], ['seedcabbage', 2, 2, 6], ['seedbeet', 2, 2, 6], ['seedpumpkin', 1.4, 1, 3]],
  farm: [['egg', 5, 1, 4], ['potato', 7, 2, 5], ['onion', 5, 1, 4], ['carrot', 4, 1, 4], ['beet', 3, 1, 3], ['corn', 4, 1, 3], ['wheat', 5, 2, 6], ['seedcarrot', 4, 2, 6], ['seedbeet', 3, 2, 6], ['seedcabbage', 3, 2, 6], ['seedtomato', 3, 2, 6], ['seedcucumber', 3, 2, 6], ['seedpumpkin', 2, 1, 4], ['jar', 4, 1, 3], ['compost', 4, 1, 3], ['pumpkin', 1.5, 1, 1]],
  garage: [['energy', 3, 1, 2], ['jar', 2, 1, 2]], military: [['mre', 5, 1, 1], ['energy', 3, 1, 2], ['hardtack', 4, 1, 4], ['tealeaf', 1.5, 1, 4], ['coffee', 1.5, 1, 2], ['condensed', 2, 1, 1]], soldier: [['passmil', 2.6, 1, 1], ['mre', 3, 1, 1], ['hardtack', 4, 1, 3], ['energy', 3, 1, 1]], worker: [['energy', 3, 1, 1], ['bread', 2, 1, 1]], pockets: [['energy', 0.6, 1, 1]],
  fridge: [['jam', 5, 1, 1], ['pickles', 6, 1, 1], ['kraut', 4, 1, 1], ['compote', 5, 1, 1], ['energy', 5, 1, 2], ['tomato', 4, 1, 3], ['cucumber', 4, 1, 3], ['condensed', 4, 1, 1]],
  kitchen: [['jar', 8, 1, 3], ['salt', 7, 1, 4], ['sugar', 6, 1, 4], ['flour', 6, 1, 3], ['buckwheat', 6, 1, 3], ['coffee', 4, 1, 2], ['tealeaf', 5, 2, 6], ['potato', 5, 1, 4], ['onion', 4, 1, 3], ['jam', 3, 1, 1]],
};
