import { HOUSEHOLD, HOUSE_LOOT } from './homeware.js';
import { FOODS, FOOD_LOOT } from './foods.js';
import { ARMORY, ARMORY_LOOT, GUN_ATT, KINDS_OF_ROUND, SIDE, second, varieties } from './armory.js';
import { rollBlood } from './health.js';
import { TRAPITEMS, TRAPLOOT } from './trapdata.js';
import { DIVELOOT } from './divegear.js';
import { RADITEMS, RADLOOT } from './radgear.js';
import { isChair } from './chairs.js';
import { rackFits, rackFree } from './racks.js';
import { RELICS } from './relics.js';
import { PLACES, SUNDRIES, SUNDRY_LOOT, SUNDRY_SHARE } from './sundries.js';
import { MODULES, WEARABLES, WEARCARE, bagFits, dress } from './wear.js';
// size: [ширина, висота] у клітинках. slots: куди можна вдягнути. cargo: власна сітка.
export const GEAR = {
  head: 'Голова', face: 'Обличчя', under: 'Під низ', body: 'Верх', vest: 'Груди', hands: 'Руки', legs: 'Штани', feet: 'Взуття', back: 'Спина', waist: 'Ремінь',
  shoulder: 'Плече 1', shoulder2: 'Плече 2', holster: 'Кобура', melee: 'Піхви', carry: 'В руках',
};
export const ATT = {
  gas: 'Газовий балон', ...GUN_ATT,
  optic: 'Приціл', muzzle: 'Дуло', under: 'Цівка', mag: 'Магазин', stock: 'Приклад',
  gun1: 'Верхній тримач', gun2: 'Нижній тримач', gun3: 'Третій тримач', spare1: 'Запаска 1', spare2: 'Запаска 2', engine: 'Двигун', carb: 'Карбюратор', gen: 'Генератор', rad: 'Радіатор', hood: 'Капот', trunk: 'Багажник', doorL: 'Двері ліві', doorR: 'Двері праві', seat: 'Водія', pass: 'Поруч', r1L: 'Заднє ліве', r1R: 'Заднє праве', r2L: '2 ряд ліве', r2R: '2 ряд праве', r3L: '3 ряд ліве', r3R: '3 ряд праве', r4L: '4 ряд ліве', r4R: '4 ряд праве',
  bag1: 'Сумка', bag2: 'Сумка', bag3: 'Сумка', bag4: 'Сумка', pouch1: 'Підсумок', pouch2: 'Підсумок', pouch3: 'Підсумок', pouch4: 'Підсумок', pouch5: 'Підсумок', pouch6: 'Підсумок', clip2: 'Рація', flask2: 'Фляга', clip: 'Рація', sheath: 'Піхви', side: 'Кобура', flask: 'Фляга',
  plate1: 'Плита', plate2: 'Плита ззаду', collar: 'Комір', groin: 'Паховий щит', visor: 'Забрало', lamp: 'Боковий ліхтар', nv: 'Нічне бачення', drink: 'Питна трубка', soft: 'Кевлар', sleeve: 'Рукав', keys: 'Карабін', ears: 'Навушники', cover: 'Чохол', filter: 'Фільтр', filter1: 'Фільтр', filter2: 'Фільтр', oxy: 'Кисень', airtank: 'Балон',
  lining: 'Підкладка', patch: 'Шеврон', patch2: 'Шеврон', elbow: 'Налокітники', knee: 'Наколінники', strap: 'Каремат', rain: 'Чохол', activator: 'Активатор', line: 'Волосінь', hook: 'Гачок, блешня', float: 'Поплавець', case1: 'Гільза', case2: 'Гільза', case3: 'Гільза',
  fover: 'Над вогнем', fgrate: 'Решітка', fside1: 'Поруч', fside2: 'Поруч', froof: 'Навіс',
  pot: 'Посуд', pot2: 'Плита', pot3: 'Плита', pot4: 'На жарі', spit1: 'Рожен', spit2: 'Рожен', spit3: 'Рожен', grill1: 'Решітка', grill2: 'Решітка', dry1: 'Сушити', dry2: 'Сушити', dry3: 'Сушити', dry4: 'Сушити', dry5: 'Сушити', dry6: 'Сушити',
  battery: 'Акумулятор', plug: 'Свічка', wheel1: 'Колесо ПЛ', wheel2: 'Колесо ПП', wheel3: 'Колесо ЗЛ', wheel4: 'Колесо ЗП', spare: 'Запаска',
};
const LONG = ['shoulder', 'shoulder2'];

export const ITEMS = {
  // ---------- модулі на одяг ----------
  // att: гніздо без номера; only: які види речей туди влазять
  // cells: не сітка, а комірки: у кожну лягає одна річ будь-якого розміру
  magpouch: { name: 'Підсумок для магазина', kind: 'module', att: 'pouch', size: [1, 2], cells: true, cargo: [1, 1], only: ['mag'] },
  magpouch2: { name: 'Здвоєний підсумок', kind: 'module', att: 'pouch', size: [2, 2], cells: true, cargo: [2, 1], only: ['mag'] },
  magpouch3: { name: 'Потрійний підсумок', kind: 'module', att: 'pouch', size: [2, 2], cells: true, cargo: [3, 1], only: ['mag'] },
  ammobag1: { name: 'Гаманець для набоїв', kind: 'module', att: 'pouch', size: [1, 1], cells: true, cargo: [1, 1], only: ['ammo'] },
  ammobag2: { name: 'Сумка для набоїв', kind: 'module', att: 'pouch', size: [2, 1], cells: true, cargo: [2, 1], only: ['ammo'] },
  ammobag3: { name: 'Велика сумка для набоїв', kind: 'module', att: 'pouch', size: [2, 2], cells: true, cargo: [3, 1], only: ['ammo'] },
  medpouch: { name: 'Медичний підсумок', kind: 'module', att: 'pouch', size: [2, 2], cells: true, cargo: [3, 1], only: ['medical'] },
  radio: { name: 'Рація', kind: 'module', att: 'clip', size: [1, 2] },
  canteen: { name: 'Армійська фляга', kind: 'drink', boils: true, att: 'flask', size: [1, 2], vol: 4, time: 1.5 },
  waterskin: { name: 'Бурдюк зі шкіри', kind: 'drink', att: 'flask', size: [2, 2], vol: 5, time: 1.5 },

  // ---------- мапа, світло, посуд ----------
  stashnote: { name: 'Зім\'ята записка', kind: 'tool', size: [1, 1] }, labnote: { name: 'Службова записка', kind: 'tool', size: [1, 1] },
  passmil: { name: 'Перепустка військових', kind: 'tool', size: [1, 1], pass: true }, passsci: { name: 'Перепустка науковців', kind: 'tool', size: [1, 1], pass: true },
  map: { name: 'Паперова мапа', kind: 'tool', size: [2, 1] },
  compass: { name: 'Компас', kind: 'tool', size: [1, 1] },
  torch: { name: 'Смолоскип', kind: 'light', size: [1, 3] },
  flare: { name: 'Фальшфеєр', kind: 'light', size: [1, 2] },
  lamp: { name: 'Лампа з бляшанки', kind: 'light', size: [1, 2] },
  lighter: { name: 'Запальничка', kind: 'tool', size: [1, 1], sparks: 40 }, // sparks: скільки разів підпалить, іде замість сірників
  // ліхтарі: beam пояснено в light.js
  penlight: { name: 'Кишеньковий ліхтарик', kind: 'gadget', size: [1, 1], beam: { lvl: 1, power: 13, range: 42, angle: 0.5, tint: '#ffe9bd', life: 2400 } },
  torchlight: { name: 'Ліхтар «Промінь»', kind: 'gadget', size: [1, 2], beam: { lvl: 2, power: 26, range: 70, angle: 0.52, tint: '#fff0d0', life: 2100 } },
  searchlight: { name: 'Прожектор «Маяк»', kind: 'gadget', size: [2, 2], beam: { lvl: 3, power: 90, range: 150, angle: 0.36, tint: '#eef4ff', life: 1200 } },
  cells: { name: 'Батарейки', kind: 'material', stack: 8, size: [1, 1] },
  dosimeter: { name: 'Дозиметр «Шпак»', kind: 'gadget', size: [1, 1] },
  tuner: { name: 'Камертон', kind: 'gadget', size: [1, 2] },
  beeper: { name: 'Детектор «Маячок»', kind: 'gadget', size: [1, 2] },
  seeker: { name: 'Детектор «Шукач»', kind: 'gadget', size: [2, 2] },
  oracle: { name: 'Детектор «Око»', kind: 'gadget', size: [2, 2] },
  tossbolt: { name: 'Болти зі стрічкою', kind: 'material', stack: 20, size: [1, 1] },
  // Вудки: test: скільки кілограмів тримає, throw: як далеко кидає, reel: швидкість підмотування, rig: з чим її знаходять. Снасті tackle: hold кг, frail: шанс зламатися на рибі, rank: що чіпляти першим
  rod: { name: 'Вудка', kind: 'gadget', size: [5, 1], att: ['line', 'hook', 'float'], hp: 60, test: 6, throw: 7, reel: 1, rig: ['gutline', 'bonehook'] },
  spinrod: { name: 'Спінінг', kind: 'gadget', size: [5, 1], att: ['line', 'hook', 'float'], hp: 110, test: 15, throw: 15, reel: 1.5, rig: ['fishline', 'spoonlure'] },
  gutline: { name: 'Волосінь із кишок', kind: 'tackle', att: 'line', size: [1, 1], hp: 20, hold: 1.8, rank: 1 },
  fishline: { name: 'Волосінь', kind: 'tackle', att: 'line', size: [1, 1], hp: 40, hold: 4.5, rank: 2 },
  braidline: { name: 'Плетений шнур', kind: 'tackle', att: 'line', size: [1, 1], hp: 70, hold: 12, rank: 3 },
  bonehook: { name: 'Кістяний гачок', kind: 'tackle', att: 'hook', stack: 6, size: [1, 1], frail: 0.2, rank: 1 },
  fishhook: { name: 'Гачок', kind: 'tackle', att: 'hook', stack: 10, size: [1, 1], frail: 0.06, rank: 2 },
  spoonlure: { name: 'Блешня', kind: 'tackle', att: 'hook', stack: 4, size: [1, 1], frail: 0.04, lure: true },
  bobber: { name: 'Поплавець', kind: 'tackle', att: 'float', stack: 4, size: [1, 1], rank: 1 },
  worm: { name: 'Черв\'яки', kind: 'tackle', stack: 20, size: [1, 1] },
  maggot: { name: 'Опариш', kind: 'tackle', stack: 20, size: [1, 1] },
  tacklebox: { name: 'Скринька для снастей', kind: 'module', att: 'pouch', size: [2, 2], cargo: [4, 3], only: ['tackle'] },
  fishtrap: { name: 'Верша', kind: 'gadget', size: [4, 2], hp: 40 },
  snare: { name: 'Сильце', kind: 'gadget', stack: 3, size: [1, 1] },
  leadcase: { name: 'Контейнер на 4 «Футляр»', kind: 'module', att: 'pouch', size: [2, 2], cargo: [2, 2], only: ['find'], shield: true },
  ...RELICS, ...RADITEMS, ...SUNDRIES,
  alarm: { name: 'Будильник', kind: 'gadget', size: [1, 1] },
  harmonica: { name: 'Губна гармошка', kind: 'gadget', size: [2, 1] },
  // Модулі вогнища: стають у гнізда f.att (camp.js)
  tripod: { name: 'Тринога', kind: 'camp', att: 'fover', size: [5, 1] },
  spit: { name: 'Рожен', kind: 'camp', att: 'fover', size: [5, 1] },
  grill: { name: 'Решітка для вогню', kind: 'camp', att: 'fgrate', size: [3, 2] },
  rack: { name: 'Сушарка', kind: 'camp', att: 'fside', size: [5, 2] },
  logseat: { name: 'Колода для сидіння', kind: 'camp', att: 'fside', size: [5, 2] },
  canopy: { name: 'Навіс', kind: 'camp', att: 'froof', size: [5, 3] },
  pot: { name: 'Казан', kind: 'cookware', size: [3, 2], cargo: [3, 2], only: ['food'], cook: true, vol: 4, time: 2 },
  tinpot: { name: 'Казанок із бляшанок', kind: 'cookware', size: [2, 2], cargo: [2, 1], only: ['food'], cook: true, vol: 2, time: 2 },


  // ---------- їжа й медицина ----------
  apple: { name: 'Яблуко', kind: 'food', stack: 5, size: [1, 1], food: 14, water: 5, time: 1.3, dried: 'driedfruit' },
  stew: { name: 'Тушонка', kind: 'food', stack: 2, size: [1, 1], food: 45, water: 3, time: 2.4, leaves: 'tin' },
  beans: { name: 'Квасоля', kind: 'food', stack: 2, size: [1, 1], food: 36, water: 8, time: 2.2, leaves: 'tin' },
  chocolate: { name: 'Шоколад', kind: 'food', stack: 4, size: [1, 1], food: 24, time: 1.3 },
  water: { name: 'Пляшка води', kind: 'drink', stack: 1, size: [1, 2], water: 55, time: 1.8, leaves: 'bottle' },
  cola: { name: 'Газованка', kind: 'drink', stack: 2, size: [1, 1], water: 28, food: 6, time: 1.5 },
  bandage: { name: 'Бинт', kind: 'medical', stack: 4, size: [1, 1], heal: 5, stopBleed: true, time: 2.2 },
  // clean: знезаражує рану; med: { дія: секунд } з health.js; needs: витрачається разом; blood: скільки крові додає
  tourniquet: { name: 'Джгут', kind: 'medical', size: [1, 1], tie: 150, time: 0.9 },
  suture: { name: 'Хірургічний набір', kind: 'medical', size: [2, 1], heal: 15, stopBleed: true, clean: true, uses: 3, time: 5 },
  medkit: { name: 'Аптечка', kind: 'medical', size: [3, 2], heal: 45, stopBleed: true, clean: true, splint: true, uses: 2, time: 4 },
  iodine: { name: 'Антисептик', kind: 'medical', size: [1, 1], clean: true, uses: 4, time: 1.8 },
  pills: { name: 'Антибіотики', kind: 'medical', stack: 4, size: [1, 1], med: { abx: 120 }, time: 1.5 },
  painkillers: { name: 'Знеболювальне', kind: 'medical', stack: 6, size: [1, 1], med: { pain: 180 }, time: 1.3 },
  charcoal: { name: 'Активоване вугілля', kind: 'medical', stack: 6, size: [1, 1], med: { coal: 60 }, time: 1.3 },
  iodar: { name: 'Таблетки «Йодар»', kind: 'medical', stack: 4, size: [1, 1], med: { shield: 90 }, time: 1.3 },
  vitamins: { name: 'Вітаміни', kind: 'medical', stack: 6, size: [1, 1], med: { vitamins: 300 }, time: 1.3 },
  salts: { name: 'Регідрон', kind: 'medical', stack: 4, size: [1, 1], water: 40, med: { coal: 15 }, time: 2 },
  chlorine: { name: 'Таблетки для очищення води', kind: 'material', stack: 10, size: [1, 1] },
  morphine: { name: 'Морфін', kind: 'medical', stack: 2, size: [1, 1], heal: 10, med: { morphine: 240 }, time: 1.2 },
  adrenaline: { name: 'Адреналін', kind: 'medical', stack: 2, size: [1, 1], med: { rush: 60 }, time: 1.2 },
  ivset: { name: 'Набір для переливання крові', kind: 'material', stack: 3, size: [2, 1] },
  bloodkit: { name: 'Набір для забору крові', kind: 'medical', stack: 2, size: [2, 1], draw: true, time: 6 },
  bloodbag: { name: 'Пакет крові', kind: 'medical', size: [1, 2], needs: 'ivset', blood: 45, time: 6 },
  saline: { name: 'Фізрозчин', kind: 'medical', size: [1, 2], needs: 'ivset', blood: 25, water: 15, time: 5 },
  bloodtest: { name: 'Тест на групу крові', kind: 'medical', stack: 3, size: [1, 1], test: true, time: 3 },
  splint: { name: 'Шина', kind: 'medical', stack: 1, size: [1, 3], splint: true, time: 3.5 },
  rawmeat: { name: 'Сире м\'ясо', kind: 'food', stack: 4, size: [1, 1], food: 18, raw: true, cooked: 'meat', dried: 'jerky', time: 2 },
  ...HOUSEHOLD, ...FOODS, ...TRAPITEMS,
  jerky: { name: 'В\'ялене м\'ясо', kind: 'food', stack: 8, size: [1, 1], food: 36, time: 1.6 },
  pemmican: { name: 'Пемікан', kind: 'food', stack: 6, size: [1, 1], food: 62, water: 2, time: 2 },
  haunch: { name: 'Окіст', kind: 'material', stack: 1, size: [3, 2] },
  // Риба: дрібну смажать цілою, велику (cut у fishing.js) спершу ріжуть на філе
  ...Object.fromEntries(Object.entries({ fish: 'Карась', roach: 'Плітка', perch: 'Окунь', goby: 'Бичок', bream: 'Лящ', mullet: 'Кефаль', flounder: 'Камбала' }).map(([k, name]) => [k, { name, kind: 'food', fish: true, stack: 4, size: [2, 1], food: 14, raw: true, cooked: 'friedfish', dried: 'dryfish', time: 2 }])),
  ...Object.fromEntries(Object.entries({ carp: ['Короп', [3, 2]], pike: ['Щука', [4, 1]], catfish: ['Сом', [5, 2]], seabass: ['Лаврак', [3, 2]] }).map(([k, [name, size]]) => [k, { name, kind: 'food', fish: true, stack: 1, size, food: 20, raw: true, time: 4 }])),
  glowfin: { name: 'Світлоперка', kind: 'food', fish: true, stack: 1, size: [2, 1], food: 12, raw: true, cooked: 'glowfillet', time: 2 },
  glowfillet: { name: 'Смажена світлоперка', kind: 'food', stack: 2, size: [2, 1], food: 34, water: 4, time: 2.4, burns: 'charred', med: { spring: 60 }, dose: 3 },
  fillet: { name: 'Філе риби', kind: 'food', stack: 6, size: [1, 1], food: 16, raw: true, cooked: 'friedfillet', dried: 'dryfish', time: 2 },
  friedfillet: { name: 'Смажене філе', kind: 'food', stack: 6, size: [1, 1], food: 44, water: 5, time: 2.2, burns: 'charred' },
  dryfish: { name: 'В\'ялена риба', kind: 'food', stack: 6, size: [1, 1], food: 32, water: -4, time: 2 },
  friedfish: { name: 'Смажена риба', kind: 'food', stack: 4, size: [2, 1], food: 38, water: 4, time: 2, burns: 'charred' },
  liver: { name: 'Печінка', kind: 'food', stack: 4, size: [1, 1], food: 16, water: 4, raw: true, cooked: 'offal', time: 2 },
  heart: { name: 'Серце', kind: 'food', stack: 4, size: [1, 1], food: 14, raw: true, cooked: 'offal', time: 2 },
  kidney: { name: 'Нирки', kind: 'food', stack: 4, size: [1, 1], food: 10, raw: true, cooked: 'offal', time: 1.6 },
  offal: { name: 'Смажені нутрощі', kind: 'food', stack: 4, size: [1, 1], food: 34, water: 3, time: 2, burns: 'charred' },
  rotmeat: { name: 'Гниле м\'ясо', kind: 'food', stack: 4, size: [1, 1], food: 6, raw: true, rotten: true, time: 2 },
  meat: { name: 'Смажене м\'ясо', kind: 'food', stack: 4, size: [1, 1], food: 42, water: 4, time: 2.2, burns: 'charred' },
  charred: { name: 'Горіле м\'ясо', kind: 'food', stack: 4, size: [1, 1], food: 8, time: 2 },
  skewraw: { name: 'Сире м\'ясо на палиці', kind: 'food', size: [4, 1], food: 18, raw: true, cooked: 'skewer', onStick: true, leaves: 'stick', time: 2 },
  skewer: { name: 'Смажене м\'ясо на палиці', kind: 'food', size: [4, 1], food: 48, water: 4, burns: 'skewburnt', onStick: true, leaves: 'stick', time: 2.2 },
  skewburnt: { name: 'Горіле м\'ясо на палиці', kind: 'food', size: [4, 1], food: 8, leaves: 'stick', time: 2 },

  // ---------- матеріали ----------
  wood: { name: 'Дрова', kind: 'material', stack: 4, size: [2, 1] },
  stick: { name: 'Довга палиця', kind: 'material', stack: 5, size: [5, 1] },
  stone: { name: 'Каміння', kind: 'material', stack: 6, size: [1, 1] },
  towrope: { name: 'Буксирний трос', kind: 'tool', size: [2, 2] },
  rope: { name: 'Мотузка', kind: 'material', stack: 4, size: [1, 1] },
  bottle: { name: 'Порожня пляшка', kind: 'material', stack: 1, size: [1, 2] },
  tin: { name: 'Порожня бляшанка', kind: 'material', stack: 4, size: [1, 1] },
  hide: { name: 'Шкура', kind: 'material', stack: 4, size: [2, 1], dried: 'tanned' },
  tanned: { name: 'Вичинена шкіра', kind: 'material', stack: 4, size: [2, 1] },
  cloth: { name: 'Клапті тканини', kind: 'material', stack: 10, size: [1, 1] },
  board: { name: 'Дошка', kind: 'material', stack: 4, size: [4, 1] },
  nails: { name: 'Цвяхи', kind: 'material', stack: 40, size: [1, 1] },
  wire: { name: 'Дріт', kind: 'material', stack: 6, size: [1, 1] },
  glue: { name: 'Кістковий клей', kind: 'material', stack: 3, size: [1, 1] },
  powder: { name: 'Порох', kind: 'material', stack: 8, size: [1, 1] },
  bone: { name: 'Кістка', kind: 'material', stack: 6, size: [2, 1] },
  guts: { name: 'Кишки', kind: 'material', stack: 4, size: [1, 1] },
  fat: { name: 'Жир', kind: 'material', stack: 4, size: [1, 1] },
  // з мутантів: сировина для настоїв
  veilgland: { name: 'Залоза тінника', kind: 'material', stack: 3, size: [1, 1] }, springtendon: { name: 'Сухожилля стрибуна', kind: 'material', stack: 3, size: [1, 1] }, thirdeye: { name: 'Око шептуна', kind: 'material', stack: 3, size: [1, 1] }, bilesac: { name: 'Міхур пухиря', kind: 'material', stack: 3, size: [1, 1] }, floatbone: { name: 'Кістка жбурляча', kind: 'material', stack: 3, size: [1, 1] },
  shadebrew: { name: 'Настій тіні', kind: 'medical', stack: 2, size: [1, 1], med: { veil: 50 }, time: 2 }, springbrew: { name: 'Настій стрибуна', kind: 'medical', stack: 2, size: [1, 1], med: { spring: 90 }, time: 2 }, calmbrew: { name: 'Настій тиші', kind: 'medical', stack: 2, size: [1, 1], med: { calm: 240 }, time: 2 }, stonebrew: { name: 'Настій каменю', kind: 'medical', stack: 2, size: [1, 1], med: { stone: 90 }, time: 2 },
  feather: { name: 'Пір\'я', kind: 'material', stack: 12, size: [1, 1] },
  antler: { name: 'Ріг', kind: 'material', stack: 2, size: [2, 2] },
  rotorgan: { name: 'Заражені нутрощі', kind: 'material', stack: 4, size: [1, 1] },
  scrap: { name: 'Металобрухт', kind: 'material', stack: 4, size: [2, 2] },
  matches: { name: 'Сірники', kind: 'material', stack: 20, size: [1, 1] },
  // care: чим доглядають: on: gun вогнепальна, blade лезо, any будь-яка; add: скільки стану додає, max: вище не підніме
  cleankit: { name: 'Набір для чищення', kind: 'care', size: [2, 1], time: 4, uses: 3, care: { on: 'gun', add: 40, max: 100 } },
  gunoil: { name: 'Збройове мастило', kind: 'care', size: [1, 1], time: 2.5, uses: 4, care: { on: 'gun', add: 15, max: 100 } },
  gunkit: { name: 'Ремкомплект зброяра', kind: 'care', size: [3, 2], time: 8, uses: 3, care: { on: 'gun', add: 100, max: 100 } },
  whetstone: { name: 'Точильний камінь', kind: 'care', size: [1, 1], time: 3.5, uses: 6, care: { on: 'blade', add: 35, max: 100 } },
  tape: { name: 'Ізострічка', kind: 'care', stack: 4, size: [1, 1], time: 2.5, care: { on: 'any', add: 25, max: 60 } },

  // ---------- одяг ----------

  // ---------- автомобіль ----------
  // mount: скільки секунд ставити або знімати, потрібен набір інструментів; on: тримається на цій деталі; panel: має колір авто-донора
  engine: { name: 'Двигун', kind: 'part', att: 'engine', size: [6, 5], slots: ['carry'], mount: 9 },
  carb: { name: 'Карбюратор', kind: 'part', att: 'carb', size: [2, 2], mount: 3, on: 'engine' },
  gen: { name: 'Генератор', kind: 'part', att: 'gen', size: [2, 2], mount: 3, on: 'engine' },
  rad: { name: 'Радіатор', kind: 'part', att: 'rad', size: [4, 3], slots: ['carry'], mount: 4 },
  door: { name: 'Двері авто', kind: 'part', att: 'door', size: [6, 6], slots: ['carry'], mount: 4, panel: true },
  hood: { name: 'Капот', kind: 'part', att: 'hood', size: [7, 5], slots: ['carry'], mount: 3, panel: true },
  trunk: { name: 'Кришка багажника', kind: 'part', att: 'trunk', size: [6, 4], slots: ['carry'], mount: 3, panel: true },
  seat: { name: 'Сидіння авто', kind: 'part', att: 'seat', size: [4, 5], slots: ['carry'], mount: 3 },
  battery: { name: 'Акумулятор', kind: 'part', att: 'battery', size: [3, 2] },
  plug: { name: 'Свічка запалювання', kind: 'part', att: 'plug', size: [1, 1] },
  wheel: { name: 'Колесо', kind: 'part', att: 'wheel', size: [3, 3] },
  // Скрині й ящики: носять у руках, ставлять на землю або на багажне місце авто. dim: габарити моделі [ширина, висота, довжина]
  keepnet: { name: 'Садок', kind: 'box', size: [2, 3], slots: ['carry'], cargo: [6, 5], only: ['fish'], dim: [0.42, 0.62, 0.42] },
  // столи: bench каже, що біля нього можна робити (benches.js)
  worktable: { name: 'Верстак', kind: 'box', bench: 'work', size: [6, 3], slots: ['carry'], cargo: [6, 3], dim: [1.3, 0.92, 0.62] }, cooktable: { name: 'Кухонний стіл', kind: 'box', bench: 'cook', size: [6, 3], slots: ['carry'], cargo: [6, 3], dim: [1.2, 0.92, 0.6] }, medtable: { name: 'Аптекарський стіл', kind: 'box', bench: 'med', size: [6, 3], slots: ['carry'], cargo: [6, 3], dim: [1.1, 0.92, 0.58] },
  gunbench: { name: 'Стіл зброяра', kind: 'box', bench: 'gun', size: [6, 3], slots: ['carry'], cargo: [6, 3], dim: [1.3, 0.92, 0.62] }, sewtable: { name: 'Швацький стіл', kind: 'box', bench: 'sew', size: [6, 3], slots: ['carry'], cargo: [6, 3], dim: [1.1, 0.92, 0.58] },
  toolcase: { name: 'Кейс', kind: 'box', size: [4, 2], slots: ['carry'], cargo: [4, 3], dim: [0.5, 0.2, 0.36] },
  cooler: { name: 'Термоящик', kind: 'box', size: [4, 3], slots: ['carry'], cargo: [4, 4], dim: [0.52, 0.38, 0.36] },
  plasticbox: { name: 'Пластиковий контейнер', kind: 'box', size: [4, 3], slots: ['carry'], cargo: [6, 4], dim: [0.62, 0.36, 0.42] },
  ammocrate: { name: 'Армійський ящик', kind: 'box', size: [5, 3], slots: ['carry'], cargo: [7, 4], dim: [0.8, 0.34, 0.4] },
  woodchest: { name: 'Дерев\'яна скриня', kind: 'box', size: [5, 3], slots: ['carry'], cargo: [7, 5], dim: [0.8, 0.46, 0.42] },
  metalchest: { name: 'Залізна скриня', kind: 'box', size: [5, 3], slots: ['carry'], cargo: [8, 5], dim: [0.8, 0.48, 0.42] },
  drumbox: { name: 'Діжка з кришкою', kind: 'box', size: [4, 5], slots: ['carry'], cargo: [6, 6], dim: [0.56, 0.86, 0.56] },
  roofbox: { name: 'Багажний бокс на дах', kind: 'box', size: [7, 3], slots: ['carry'], cargo: [10, 5], dim: [0.78, 0.36, 1.35] },
  jerrycan: { name: 'Каністра пального', kind: 'service', size: [3, 3], fluid: 'fuel', litres: 20, refill: true },
  toolbox: { name: 'Набір інструментів', kind: 'service', size: [3, 2], repair: 50, time: 5, uses: 3 },
  ...WEARABLES, ...MODULES, ...WEARCARE, ...ARMORY,
};

export const FISTS = { name: 'Кулаки', kind: 'weapon', melee: true, damage: 18, rate: 0.5, range: 1.7, noise: 4, tire: 4 };

/** Гостре: точиться каменем. */
export const bladed = (d) => !!d.melee && (!!d.sharp || !!d.chop);
/** Чому цим не доглянеш цю річ, або null. */
export function careTrouble(tool, it) {
  const c = ITEMS[tool.item].care, d = it && ITEMS[it.item], sew = c.on === 'cloth' || c.on === 'armor'; if (!d) return sew ? 'Лагодити нічого' : 'Візьми зброю в руки';
  if (d.hp && ['wear', 'module'].includes(d.kind)) {
    if (c.on !== 'any' && !sew) return 'Це для зброї'; if (c.on === 'cloth' && d.hard) return 'Броню голкою не зашиєш: потрібен ремкомплект броні'; if (c.on === 'armor' && !d.hard) return 'Це для броні, одяг зашивають голкою';
    return (it.cond ?? 100) >= c.max ? (c.max < 100 ? 'Стрічка тут більше не допоможе' : 'Річ ціла') : null;
  }
  if (d.kind !== 'weapon') return sew ? 'Лагодити нічого' : 'Візьми зброю в руки'; if (sew) return 'Це для одягу й броні';
  if (c.on === 'gun' && !d.mag) return 'Це для вогнепальної зброї'; if (c.on === 'blade' && !bladed(d)) return 'Тут нема чого точити';
  return (it.cond ?? 100) >= c.max && !it.jam ? (c.max < 100 ? 'Стрічка тут більше не допоможе' : 'Зброя в доброму стані') : null;
}
export const condWord = (c) => (c > 85 ? 'відмінний' : c > 60 ? 'добрий' : c > 35 ? 'зношений' : c > 12 ? 'поганий' : 'розвалюється');
/** Скільки набоїв, на око. */
export function roughly(n, cap) {
  const k = n / cap; if (n <= 0) return 'порожньо'; if (cap <= 2) return n === cap ? 'повний заряд' : 'один набій';
  return n >= cap ? 'повний' : k > 0.85 ? 'майже повний' : k > 0.62 ? 'десь три чверті' : k > 0.38 ? 'десь половина' : k > 0.14 && n > 2 ? 'десь чверть' : 'лишилося кілька';
}
/** Те саме чвертями, для малюнка: 0..4. */
export const quarters = (n, cap) => (n <= 0 ? 0 : Math.max(1, Math.round(n / cap * 4)));

/** Характеристики зброї з урахуванням модифікацій. */
export function weaponStats(it) {
  if (!it) return FISTS;
  const s = { ...ITEMS[it.item], zoom: 1 }, c = it.cond ?? 100; if (s.melee) s.damage *= 0.55 + 0.45 * Math.min(1, c / 70); else if (c < 60 && s.spread) s.spread *= 1 + (60 - c) / 100;
  for (const a of Object.values(it.att ?? {})) {
    if (a && ITEMS[a.item].cap) s.mag = ITEMS[a.item].cap;
    const m = a && ITEMS[a.item].mod; if (!m) continue;
    for (const k of ['spread', 'kick', 'noise', 'damage', 'reload', 'speed']) if (m[k] && s[k]) s[k] *= m[k];
    if (m.zoom) s.zoom = m.zoom; if (m.more) s.mag += m.more;
  }
  return s;
}

/** Чим зараз заряджено магазин чи зброю: звичайними набоями або своїм видом (it.shell). */
export const loadOf = (it) => it.shell ?? ITEMS[it.item].ammo;
/** Що сталося зі зброєю через вид набоїв. */
export function withRound(def, id) {
  const a = ITEMS[id], K = KINDS_OF_ROUND[a?.round]; if (!K) return def; const slug = a.slug ? { pellets: undefined, fixedSpread: false, damage: a.slug, spread: Math.max(0.7, def.spread * 0.28), speed: 440, slug: true } : { damage: def.damage * K.dmg };
  return { ...def, ...slug, speed: slug.speed ?? (def.speed && def.speed * K.speed), kick: def.kick * K.kick, round: a.round };
}
/** Режими вогню: автомати вміють одиночними, дехто ще й по три, а з підствольним є ще «Підствольний». */
export const modesOf = (it) => { const d = ITEMS[it.item]; if (d.kind !== 'weapon' || d.melee) return null; const l = d.auto ? d.modes ?? ['auto', 'single'] : second(it, ITEMS) ? ['single'] : null; return l && second(it, ITEMS) ? [...l, 'under'] : l; };
export const modeOf = (it) => { const m = modesOf(it); return m ? m[(it.mode ?? 0) % m.length] : null; };
/** Другий ствол, якщо стріляють зараз саме з нього: { it, d }. */
export const subOn = (it) => (it && modeOf(it) === 'under' ? second(it, ITEMS) : null);
/** Зброя такою, як вона зараз вистрілить: режим, модулі, вид набоїв. */
export function ready(it) {
  const s = weaponStats(it), u = subOn(it); if (!u) return withRound(s, loadOf(it));
  const G = u.d.gun; return withRound({ ...s, auto: false, pellets: undefined, fixedSpread: false, speed: undefined, silent: false, ...G, name: u.d.name, load: 'sub', sub: true }, u.it.shell ?? G.ammo);
}
/** Зброя, що живиться зі змінного магазина, і звичайний магазин до неї. */
export const fed = (item) => ITEMS[item].load === 'mag';
export const magFor = (item) => Object.keys(ITEMS).find((k) => ITEMS[k].kind === 'mag' && ITEMS[k].fits[0] === item && ITEMS[k].cap === ITEMS[item].mag) ?? Object.keys(ITEMS).find((k) => ITEMS[k].kind === 'mag' && ITEMS[k].fits.includes(item) && ITEMS[k].cap === ITEMS[item].mag) ?? Object.keys(ITEMS).find((k) => ITEMS[k].kind === 'mag' && ITEMS[k].fits.includes(item));

/** Чи тримається ця зброя на тримачі заднього скла: довга вогнепальна. */
export const onGunrack = (it) => { const d = ITEMS[it.item]; return d.kind === 'weapon' && !d.melee && !!d.slots?.includes(LONG[0]) && d.size[1] < 4; };
/** Який предмет стоїть у цьому гнізді авто. */
export const partFor = (slot) => /^spare\d?$/.test(slot) ? 'wheel' : isChair(slot) ? 'seat' : slot.replace(/[1-4LR]$/, '');
export function fitsAtt(owner, slot, it) {
  const d = ITEMS[it.item], base = slot.replace(/\d$/, ''); if (slot === 'gas') return !!owner.gas && !!d.gas; if (owner.box !== undefined) return slot === 'battery' && slot in owner.att && it.item === 'battery';
  if (owner.fire) { const meat = (!!d.cooked || !!d.burns) && !d.onStick; return d.kind === 'camp' ? d.att === base : base === 'pot' ? !!d.cook || !!d.boils : base === 'grill' ? !!d.cook || meat : base === 'spit' ? meat : base === 'dry' && !!d.dried; }
  if (!owner.type && !owner.item) return false; // тіло: на нього нічого не вдягнеш
  if (owner.type && /^gun\d$/.test(slot)) return slot in owner.att && onGunrack(it);
  if (owner.type && d.kind === 'box') return (rackFree(owner, slot) || owner.att[slot] === it) && !!rackFits(owner.type, slot, d);
  if (owner.type) return d.kind === 'part' && slot in owner.att && ITEMS[partFor(slot)] === d; // автомобіль
  if (ITEMS[owner.item].kind === 'wear') return !!ITEMS[owner.item].att?.includes(slot) && d.att === base && (base !== 'bag' || bagFits(d, ITEMS[owner.item]));
  return !!ITEMS[owner.item].att?.includes?.(slot) && ['att', 'mag'].includes(d.kind) && (d.att === slot || (slot === 'side' && SIDE.includes(it.item))) && d.fits.includes(owner.item);
}

// [предмет, вага, мін, макс]
export const LOOT_TABLES = {
  home: [['map', 3.5, 1, 1], ['compass', 1.5, 1, 1], ['tape', 5, 1, 2], ['pot', 4, 1, 1], ['bottle', 5, 1, 1], ['tin', 4, 1, 3], ['rope', 3, 1, 2], ['whetstone', 2, 1, 1], ['canteen', 1.5, 1, 1],
    ['apple', 8, 1, 3], ['stew', 6, 1, 1], ['beans', 7, 1, 1], ['chocolate', 6, 1, 2], ['water', 10, 1, 1], ['cola', 7, 1, 2], ['bandage', 9, 1, 2], ['medkit', 1, 1, 1], ['pills', 2.5, 1, 2], ['painkillers', 5, 1, 3], ['charcoal', 4, 1, 3], ['vitamins', 4, 1, 3], ['iodine', 4, 1, 1], ['salts', 2, 1, 2], ['chlorine', 2, 2, 6], ['matches', 6, 3, 10], ['wood', 3, 1, 2],
  ],
  shop: [['map', 5, 1, 1], ['compass', 2, 1, 1], ['tape', 5, 1, 2], ['pot', 3, 1, 1], ['rope', 3, 1, 2],
    ['apple', 9, 1, 3], ['stew', 12, 1, 2], ['beans', 12, 1, 2], ['chocolate', 13, 1, 3], ['water', 18, 1, 1], ['cola', 15, 1, 2], ['bandage', 8, 1, 2], ['medkit', 3, 1, 1], ['pills', 3, 1, 2], ['painkillers', 5, 1, 3], ['charcoal', 5, 1, 4], ['vitamins', 6, 1, 4], ['salts', 5, 1, 2], ['chlorine', 6, 3, 10], ['iodine', 4, 1, 1], ['matches', 6, 4, 12],
  ],
  medical: [
    ['bandage', 16, 1, 4], ['medkit', 6, 1, 1], ['pills', 12, 1, 3], ['painkillers', 9, 1, 4], ['charcoal', 7, 1, 4], ['vitamins', 6, 1, 4], ['salts', 6, 1, 3], ['iodine', 9, 1, 1], ['tourniquet', 7, 1, 1], ['suture', 6, 1, 1], ['morphine', 4, 1, 1], ['adrenaline', 4, 1, 1], ['ivset', 10, 1, 2], ['bloodkit', 6, 1, 1], ['bloodbag', 7, 1, 1], ['saline', 8, 1, 1], ['bloodtest', 8, 1, 2], ['water', 4, 1, 1], ['matches', 2, 2, 6], ['wood', 3, 1, 2],
  ],
  farm: [['whetstone', 5, 1, 1], ['rope', 6, 1, 3], ['tape', 4, 1, 2], ['pot', 3, 1, 1], ['gunoil', 2, 1, 1], ['canteen', 2, 1, 1], ['map', 1.5, 1, 1], ['compass', 1.5, 1, 1],
    ['wood', 9, 1, 3], ['cleankit', 2, 1, 1], ['apple', 7, 1, 3],
    ['jerrycan', 6, 1, 1], ['toolbox', 5, 1, 1], ['plug', 5, 1, 1], ['wheel', 4, 1, 1], ['battery', 3, 1, 1], ['scrap', 6, 1, 3], ['carb', 2, 1, 1], ['gen', 2, 1, 1], ['rad', 1.5, 1, 1], ['seat', 1.5, 1, 1],
  ],
  garage: [['towrope', 4, 1, 1], ['tape', 12, 1, 3], ['gunoil', 3, 1, 1], ['whetstone', 3, 1, 1], ['rope', 5, 1, 2], ['map', 4, 1, 1], ['gunkit', 1, 1, 1],
    ['jerrycan', 14, 1, 1], ['toolbox', 11, 1, 1], ['plug', 13, 1, 1], ['wheel', 13, 1, 1], ['battery', 11, 1, 1], ['cola', 6, 1, 1], ['bandage', 5, 1, 1],
    ['scrap', 15, 1, 4], ['engine', 4, 1, 1], ['carb', 8, 1, 1], ['gen', 8, 1, 1], ['rad', 6, 1, 1], ['door', 7, 1, 1], ['hood', 4, 1, 1], ['trunk', 4, 1, 1], ['seat', 5, 1, 1],
  ],
  military: [['magpouch', 3, 1, 1], ['magpouch2', 4, 1, 1], ['magpouch3', 2, 1, 1], ['ammobag1', 2, 1, 1], ['ammobag2', 2, 1, 1], ['ammobag3', 1, 1, 1], ['medpouch', 3, 1, 1], ['utilpouch', 4, 1, 1], ['radio', 5, 1, 1], ['canteen', 5, 1, 1], ['compass', 4, 1, 1], ['map', 4, 1, 1], ['gunoil', 5, 1, 1], ['gunkit', 3, 1, 1],
    ['medkit', 6, 1, 1], ['bandage', 6, 1, 3], ['stew', 5, 1, 2], ['cleankit', 5, 1, 1], ['pills', 2, 1, 2], ['tourniquet', 4, 1, 1], ['morphine', 3, 1, 2], ['adrenaline', 2, 1, 1], ['chlorine', 3, 4, 10], ['saline', 1.5, 1, 1], ['ivset', 2, 1, 1],
  ],
};

// Кишені й сумки зомбі: хто ким був, те й носить
Object.assign(LOOT_TABLES, {
  pockets: [['map', 1.5, 1, 1], ['compass', 1, 1, 1], ['tape', 2, 1, 1], ['matches', 9, 2, 8], ['chocolate', 6, 1, 1], ['apple', 4, 1, 2], ['cola', 4, 1, 1], ['bandage', 8, 1, 2], ['painkillers', 5, 1, 3], ['charcoal', 3, 1, 2], ['vitamins', 3, 1, 3], ['beans', 3, 1, 1], ['plug', 1.5, 1, 1], ['chlorine', 2, 2, 5]],
  hunter: [['compass', 4, 1, 1], ['map', 3, 1, 1], ['canteen', 4, 1, 1], ['whetstone', 3, 1, 1], ['rope', 4, 1, 2], ['gunoil', 3, 1, 1], ['matches', 8, 3, 9], ['stew', 6, 1, 1], ['bandage', 6, 1, 2], ['hide', 3, 1, 1], ['water', 3, 1, 1]],
  worker: [['tape', 9, 1, 2], ['rope', 4, 1, 1], ['scrap', 6, 1, 2], ['plug', 5, 1, 1], ['matches', 8, 2, 8], ['beans', 5, 1, 1], ['cola', 4, 1, 1], ['bandage', 6, 1, 2], ['carb', 1, 1, 1]],
  soldier: [['compass', 3, 1, 1], ['map', 3, 1, 1], ['canteen', 4, 1, 1], ['gunoil', 4, 1, 1], ['radio', 2, 1, 1], ['magpouch', 1, 1, 1], ['magpouch2', 1, 1, 1], ['ammobag1', 1, 1, 1], ['ammobag2', 0.6, 1, 1], ['bandage', 9, 1, 3], ['tourniquet', 5, 1, 1], ['morphine', 2, 1, 1], ['stew', 6, 1, 1], ['cleankit', 3, 1, 1], ['matches', 5, 3, 8]],
  medic: [['bandage', 14, 1, 3], ['pills', 8, 1, 2], ['painkillers', 8, 1, 3], ['iodine', 7, 1, 1], ['tourniquet', 5, 1, 1], ['ivset', 5, 1, 1], ['bloodtest', 6, 1, 2], ['morphine', 3, 1, 1], ['saline', 3, 1, 1], ['suture', 2, 1, 1]],
  lab: [['bloodtest', 10, 1, 2], ['charcoal', 8, 1, 4], ['pills', 7, 1, 2], ['chlorine', 7, 3, 8], ['adrenaline', 4, 1, 1], ['salts', 5, 1, 2], ['saline', 3, 1, 1], ['vitamins', 5, 1, 3]],
});
// Пізніше додані речі: [річ, вага, мін, макс] у вже готові таблиці
for (const [t, rows] of Object.entries({
  home: [['lighter', 5, 1, 1], ['alarm', 4, 1, 1], ['harmonica', 1.5, 1, 1], ['cloth', 6, 1, 4], ['nails', 3, 4, 12], ['radio', 0.7, 1, 1]],
  shop: [['lighter', 8, 1, 1], ['alarm', 2, 1, 1], ['cloth', 3, 1, 4], ['harmonica', 1, 1, 1]],
  medical: [['cloth', 4, 1, 3]],
  farm: [['nails', 7, 4, 16], ['wire', 5, 1, 3], ['board', 6, 1, 2], ['cloth', 3, 1, 3], ['grill', 2, 1, 1], ['tanned', 2, 1, 1]],
  garage: [['nails', 7, 6, 20], ['wire', 9, 1, 4], ['board', 4, 1, 2], ['glue', 3, 1, 1], ['flare', 4, 1, 1], ['lighter', 3, 1, 1], ['grill', 2, 1, 1]],
  military: [['flare', 6, 1, 1], ['powder', 2, 1, 3]],
  pockets: [['lighter', 6, 1, 1], ['harmonica', 0.8, 1, 1], ['cloth', 3, 1, 2]], hunter: [['flare', 3, 1, 1], ['jerky', 4, 1, 3], ['lighter', 4, 1, 1]], worker: [['nails', 6, 4, 12], ['wire', 5, 1, 2], ['lighter', 4, 1, 1]],
  soldier: [['flare', 4, 1, 1]],
})) LOOT_TABLES[t].push(...rows);
// Для радіації, зсувів і полювання
for (const [t, rows] of Object.entries({
  home: [['cells', 6, 1, 4], ['penlight', 4, 1, 1], ['torchlight', 1.2, 1, 1], ['dosimeter', 1.2, 1, 1], ['rod', 1.5, 1, 1]], shop: [['cells', 9, 2, 6], ['penlight', 4, 1, 1], ['torchlight', 2, 1, 1], ['rod', 2, 1, 1]], medical: [['iodar', 7, 1, 3], ['dosimeter', 2, 1, 1]], farm: [['snare', 4, 1, 2], ['rod', 3, 1, 1]], garage: [['cells', 5, 1, 4], ['torchlight', 4, 1, 1], ['searchlight', 1.6, 1, 1], ['tossbolt', 9, 4, 12], ['beeper', 1, 1, 1], ['tuner', 1.4, 1, 1], ['dosimeter', 1.5, 1, 1], ['rod', 1.5, 1, 1]],
  military: [['cells', 6, 2, 6], ['searchlight', 1.6, 1, 1], ['beeper', 3, 1, 1], ['seeker', 1.4, 1, 1], ['oracle', 0.4, 1, 1], ['dosimeter', 5, 1, 1], ['iodar', 5, 1, 3], ['leadcase', 2.5, 1, 1], ['tuner', 1.6, 1, 1]], hunter: [['snare', 6, 1, 2]], worker: [['tossbolt', 6, 3, 8]], soldier: [['beeper', 0.8, 1, 1], ['iodar', 3, 1, 2], ['dosimeter', 2, 1, 1]], medic: [['iodar', 5, 1, 3]], lab: [['iodar', 8, 1, 4], ['dosimeter', 8, 1, 1], ['tuner', 5, 1, 1], ['leadcase', 5, 1, 1], ['beeper', 5, 1, 1], ['seeker', 4, 1, 1], ['oracle', 1.5, 1, 1], ['tossbolt', 4, 5, 12]],
})) LOOT_TABLES[t].push(...rows);
// Рибальські снасті
for (const [t, rows] of Object.entries({ home: [['fishline', 1.5, 1, 1], ['fishhook', 1.8, 1, 4], ['bobber', 1.2, 1, 2]], shop: [['fishline', 3, 1, 2], ['fishhook', 3, 2, 6], ['bobber', 2, 1, 2], ['spoonlure', 1.6, 1, 2], ['spinrod', 0.9, 1, 1], ['tacklebox', 1, 1, 1]], farm: [['fishline', 3, 1, 1], ['fishhook', 4, 1, 5], ['worm', 4, 4, 10], ['keepnet', 2, 1, 1], ['fishtrap', 2, 1, 1]], garage: [['spinrod', 1.2, 1, 1], ['braidline', 1.2, 1, 1], ['spoonlure', 2, 1, 2], ['tacklebox', 1.6, 1, 1], ['keepnet', 1.2, 1, 1]], hunter: [['fishline', 3, 1, 1], ['fishhook', 4, 1, 4], ['braidline', 1.5, 1, 1], ['worm', 3, 3, 8]] })) LOOT_TABLES[t].push(...rows);
// Одяг, спорядження й моди: скільки ваги таблиці віддано кожній групі з wear.js
for (const [t, shares] of Object.entries({
  home: { civ: 34, hunt: 3 }, shop: { civ: 16 }, medical: { med: 16 }, farm: { hunt: 17, work: 10 }, garage: { work: 26 }, military: { mil: 46, tac: 13 },
  pockets: { civ: 5 }, hunter: { hunt: 7 }, worker: { work: 6 }, soldier: { mil: 10, tac: 1.5 }, medic: { med: 6 }, lab: { med: 7 },
})) dress(LOOT_TABLES[t], shares);

// Уміст меблів і смітників: свої таблиці, щоб у холодильнику була їжа, а в шафі одяг
Object.assign(LOOT_TABLES, {
  fridge: [['water', 14, 1, 1], ['cola', 12, 1, 2], ['stew', 10, 1, 2], ['beans', 8, 1, 2], ['apple', 12, 1, 3], ['chocolate', 6, 1, 2], ['jerky', 3, 1, 2], ['bottle', 5, 1, 1], ['vitamins', 2, 1, 3], ['meat', 2, 1, 1], ['charred', 3, 1, 1]],
  kitchen: [['beans', 10, 1, 2], ['stew', 9, 1, 2], ['matches', 10, 3, 12], ['tin', 7, 1, 3], ['pot', 5, 1, 1], ['bottle', 8, 1, 1], ['water', 7, 1, 1], ['chlorine', 6, 2, 8], ['lighter', 4, 1, 1], ['charcoal', 3, 1, 3], ['fat', 4, 1, 2], ['salts', 3, 1, 2]],
  clothes: [['cloth', 9, 1, 4], ['matches', 2, 2, 6], ['tape', 2, 1, 1], ['rope', 2, 1, 1]],
  desk: [['map', 7, 1, 1], ['compass', 4, 1, 1], ['tape', 7, 1, 2], ['lighter', 6, 1, 1], ['matches', 6, 2, 8], ['painkillers', 7, 1, 3], ['bandage', 6, 1, 2], ['alarm', 4, 1, 1], ['chocolate', 5, 1, 1], ['glue', 3, 1, 1], ['chlorine', 3, 1, 5], ['radio', 1.5, 1, 1], ['harmonica', 1.5, 1, 1], ['vitamins', 3, 1, 3], ['nails', 3, 3, 9]],
  trash: [['tin', 14, 1, 4], ['bottle', 14, 1, 1], ['cloth', 10, 1, 4], ['scrap', 7, 1, 2], ['wire', 4, 1, 2], ['bone', 4, 1, 2], ['apple', 3, 1, 1], ['charred', 3, 1, 1], ['rope', 3, 1, 1], ['tape', 2, 1, 1], ['board', 4, 1, 2], ['cola', 2, 1, 1]],
});
dress(LOOT_TABLES.clothes, { civ: 60, hunt: 8, work: 10 });
for (const [t, rows] of Object.entries({ home: [['plasticbox', 1.6, 1, 1], ['cooler', 1.4, 1, 1], ['toolcase', 1, 1, 1], ['chlorine', 3, 2, 8]], shop: [['plasticbox', 2, 1, 1], ['cooler', 2.4, 1, 1], ['roofbox', 0.8, 1, 1]], farm: [['woodchest', 5, 1, 1], ['drumbox', 4, 1, 1], ['plasticbox', 2, 1, 1]], garage: [['toolcase', 5, 1, 1], ['metalchest', 4, 1, 1], ['roofbox', 4, 1, 1], ['drumbox', 3, 1, 1]], military: [['ammocrate', 7, 1, 1], ['toolcase', 2, 1, 1]] })) LOOT_TABLES[t].push(...rows);

for (const [t, rows] of [...Object.entries(FOOD_LOOT), ...Object.entries(RADLOOT), ...Object.entries(HOUSE_LOOT), ...Object.entries(TRAPLOOT), ...Object.entries(ARMORY_LOOT), ...Object.entries(DIVELOOT)]) LOOT_TABLES[t].push(...rows);
// Усячина бере сталу частку таблиці, хоч скільки в ній рядків
const heft = (rows) => rows.reduce((s, r) => s + r[1], 0);
for (const [t, rows] of Object.entries(SUNDRY_LOOT)) { const q = SUNDRY_SHARE[t], k = heft(LOOT_TABLES[t]) * q / (1 - q) / heft(rows); LOOT_TABLES[t].push(...rows.map(([i, w, a, b]) => [i, w * k, a, b])); }
for (const [t, { civ, rows }] of Object.entries(PLACES)) dress(LOOT_TABLES[t] = [...rows], { civ });

const DONORS = ['zaz', 'zhiguli', 'volga', 'niva', 'lanos']; // з яких авто знято двері й капоти, що лежать на острові
/** Перше вільне гніздо для речі. */
export const freeSlot = (owner, it) => ITEMS[owner.item].att?.find?.((s) => !owner.att?.[s] && fitsAtt(owner, s, it)) ?? null;

/** Чим доповнена знайдена річ: модулі з тих самих місць, де її носили. */
export function rollMods(id, rng, k = 1) {
  const d = ITEMS[id], g = Object.keys(d.from ?? {}); return (d.att ?? []).flatMap((s) => {
    const base = s.replace(/\d$/, ''); if (base === 'pouch') return rng.chance(0.18 * k) ? [rng.pick(['magpouch', 'magpouch2', 'magpouch2', 'magpouch3', 'medpouch', 'ammobag1', 'ammobag2', 'ammobag3'])] : []; if (base === 'clip') return d.slots[0] === 'vest' && rng.chance(0.08 * k) ? ['radio'] : [];
    const l = Object.keys(MODULES).filter((m) => MODULES[m].att === base && (base !== 'bag' || bagFits(MODULES[m], d)) && g.some((q) => MODULES[m].from[q])); return l.length && rng.chance(({ filter: 0.55, side: 0.3, sheath: 0.3 }[base] ?? 0.13) * k) ? [rng.pick(l)] : [];
  });
}
/** Що випало: { item, count, ammo?, mods? }. Унікальний номер додає світ. */
export function rollLoot(table, rng) {
  const rows = LOOT_TABLES[table];
  let r = rng.next() * rows.reduce((s, row) => s + row[1], 0), row = rows[0];
  for (const q of rows) { r -= q[1]; if (r <= 0) { row = q; break; } }
  const out = { item: row[0], count: rng.int(row[2], row[3]) }, def = ITEMS[row[0]];
  if (def.panel) out.dye = [rng.pick(DONORS), rng.next()];
  if (def.cap) out.ammo = rng.chance(0.4) ? 0 : rng.int(1, def.cap);
  if (row[0] === 'bloodbag') { out.blood = rollBlood(rng); out.known = rng.chance(0.75); } // на решті етикетка стерлася
  if (def.melee) out.cond = rng.int(45, 100); if (row[0] === 'canteen' && rng.chance(0.5)) { out.water = rng.int(1, 4); out.dirty = rng.chance(0.4); }
  if (def.mag) { if (!fed(row[0]) || rng.chance(0.75)) out.ammo = rng.int(0, def.mag); out.cond = rng.int(table === 'military' ? 55 : 35, 100); }
  if (out.ammo && (def.cap || def.mag) && rng.chance(table === 'military' ? 0.16 : 0.06)) { const l = varieties(loadOf(out)); if (l.length > 1) out.shell = rng.pick(l.slice(1)); }
  if (def.hp) out.cond = rng.int(def.tier > 1 ? 45 : 25, 100); if (def.life && rng.chance(0.45)) out.left = Math.round(def.life * rng.range(0.3, 0.95)); // уживаний фільтр
  if (def.kind === 'wear') out.mods = rollMods(row[0], rng);
  else if (Array.isArray(def.att)) out.mods = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'att' && ITEMS[k].fits.includes(row[0]) && rng.chance(table === 'military' ? 0.035 : 0.012));
  return out;
}
