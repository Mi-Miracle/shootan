import { CLASSES, VEHICLES } from '../sim/vehicles.js';
import { FLAGS, KITS } from '../sim/cheats.js';
import { ITEMS } from '../sim/items.js';
import { KINDS as EVENTS } from '../sim/happenings.js';
import { KINDS } from '../sim/zombies.js';
import { RIDES } from '../sim/rides.js';
import { SEASONS } from '../sim/season.js';
import { FACTIONS } from '../sim/factions.js';
import { SIDES } from '../sim/people.js';
import { SPECIES } from '../sim/animals.js';

/*
 * Що де лежить у чит-меню: вкладка → підвкладка → розділ → картка. Без DOM, є тест (tests/cheatmenu.test.js).
 * Нова зброя, одяг, модулі, авто, звірі, події й місця стають на місце самі, за властивостями.
 * Їжу, ліки, матеріали й прилади за властивостями не розрізнити: їх розкладає таблиця SHELF.
 */
export const TABS = {
  me: ['Гравець', { modes: 'Режими', health: 'Здоров\'я', ties: 'Навички й стосунки' }],
  kit: ['Набори', { fight: 'Зброя й бій', suit: 'Костюми й спорядження', zone: 'Зона', live: 'Виживання', home: 'Дім', car: 'Авто', misc: 'Різне' }],
  gun: ['Зброя', { blade: 'Клинки', blunt: 'Ударна', pistol: 'Пістолети', smg: 'Пістолети-кулемети', shotgun: 'Дробовики', auto: 'Автомати', mg: 'Кулемети', rifle: 'Гвинтівки', heavy: 'Гранатомети й арбалет', mods: 'Модулі', mag: 'Магазини', ammo: 'Набої', blast: 'Гранати й пастки' }],
  wear: ['Одяг', { head: 'Голова', face: 'Обличчя', under: 'Сорочки', body: 'Куртки', vest: 'Жилети', hands: 'Руки', legs: 'Ноги', feet: 'Взуття', back: 'Рюкзаки', waist: 'Ремені' }],
  mod: ['Модулі одягу', { armor: 'Броня', helm: 'На шолом', air: 'Фільтри й повітря', pouch: 'Підсумки й сумки', cloth: 'Утеплення й нашивки', relic: 'Активатори й контейнери' }],
  food: ['Їжа', { meat: 'М\'ясо', fish: 'Риба', plant: 'Овочі й фрукти', wild: 'Гриби й трави', dish: 'Страви й консерви', shop: 'Крамниця', drink: 'Напої' }],
  med: ['Медицина', { wound: 'Рани', blood: 'Кров', pill: 'Ліки', rad: 'Радіація', brew: 'Настої' }],
  thing: ['Речі', { tool: 'Знаряддя', gear: 'Прилади й світло', mat: 'Матеріали', home: 'Дім і табір', box: 'Скрині й столи', find: 'Знахідки', hunt: 'Рибалка й полювання', garden: 'Город', junk: 'Книги й мотлох', deal: 'Гроші й посилки', other: 'Інше' }],
  car: ['Транспорт', { cars: 'Авто', wheels: 'Двоколісні й причепи', boats: 'Човни', air: 'Гелікоптери', rail: 'Залізниця', part: 'Деталі й рідини' }],
  life: ['Істоти', { zombie: 'Зомбі', mutant: 'Мутанти', people: 'Люди', animal: 'Звірі', beast: 'Мутовані звірі' }],
  world: ['Світ', { time: 'Час і пора року', sky: 'Погода', event: 'Події', own: 'Дім і город' }],
  go: ['Місця', { quick: 'До найближчого', town: 'Міста й села', site: 'Об\'єкти' }],
};

/** Речі, чиє місце не видно з властивостей. Ключ: «вкладка.підвкладка|розділ». */
const SHELF = {
  'food.meat|Сире': 'rawmeat skewraw hotmeat liver heart kidney egg', 'food.meat|Готове': 'meat skewer hotsteak offal jerky sausage lard friedegg omelette pemmican', 'food.meat|Зіпсоване': 'charred skewburnt rotmeat rotfood',
  'food.fish|Готова': 'fillet friedfillet glowfillet dryfish friedfish',
  'food.plant|Овочі': 'potato carrot beet onion cabbage tomato cucumber pumpkin corn', 'food.plant|Фрукти й ягоди': 'apple pear cherry plum raspberry blackberry strawberry rosehip', 'food.plant|Печене й сушене': 'bakedpotato bakedcorn driedfruit',
  'food.wild|Гриби': 'porcini chanterelle birchbolete flyagaric deathcap glowcap friedmush drymush', 'food.wild|Трави': 'fireweed mint chamomile tealeaf',
  'food.dish|Страви й випічка': 'hotnoodles sandwich bread hardtack pancakes dumplings pie dough', 'food.dish|Консерви': 'stew beans canfish cancorn barley pate babyfood condensed', 'food.dish|Домашні банки': 'pickles saltedtomato kraut jam pickledmush jarmeat jarfish', 'food.dish|Пайки': 'ration mre',
  'food.shop|Солодке й перекуси': 'chocolate cookies candy honey chips peanuts sunseeds popcorn cheese', 'food.shop|Бакалія': 'noodles buckwheat flour sugar salt coffee',
  'food.drink|Посуд': 'canteen waterskin thermos watercan',
  'med.wound|': 'bandage plaster sponge tourniquet suture medkit splint iodine spirit ointment', 'med.blood|': 'bloodkit bloodbag saline bloodtest ivset glucose', 'med.pill|': 'pills painkillers charcoal vitamins salts syrup ammonia heatpack thermometer morphine adrenaline',
  'med.rad|Ліки': 'iodar iodide sorbent flush marrow settler wardpen', 'med.rad|Проби': 'dosstrip bloodmeter lancet', 'med.rad|Змити пил': 'soap decon', 'med.brew|': 'wolfbrew shadebrew springbrew calmbrew stonebrew',
  'thing.tool|Інструменти': 'toolbox screwdriver pliers handsaw multitool lockpick towrope', 'thing.tool|Вогонь': 'matches lighter firesteel', 'thing.tool|Мапа й записки': 'map compass stashnote labnote passmil passsci',
  'thing.gear|Світло': 'penlight torchlight searchlight cells', 'thing.gear|Радіація': 'dosimeter clicker radiometer spectro', 'thing.gear|Сканери Сердець': 'cricket vane helm', 'thing.gear|Побутове': 'radio alarm harmonica',
  'thing.mat|Дерево, камінь, залізо': 'wood stick board stone scrap nails wire spring tin', 'thing.mat|Електрика й деталі': 'circuit bulb motor lens plastic rubber', 'thing.mat|Тканина, шкіра, мотузка': 'cloth thread rope hide tanned', 'thing.mat|З туші': 'bone guts fat feather antler haunch rotorgan', 'thing.mat|Трофеї мутантів': 'twinfang glowantler bearmarrow quill veilgland springtendon thirdeye bilesac floatbone', 'thing.mat|Різне': 'glue powder paper bottle jar chlorine',
  'thing.home|Замки': 'codelock', 'thing.hunt|Снасті': 'rod spinrod fishtrap snare keepnet tacklebox', 'thing.garden|Знаряддя й добриво': 'digstick compost wheat',
  'car.part|Рідини': 'jerrycan motoroil coolant', 'car.part|Замок і фарба': 'caralarm keyfob airbrush',
};
const FIXED = Object.fromEntries(Object.entries(SHELF).flatMap(([k, l]) => { const [at, title] = k.split('|'), [tab, sub] = at.split('.'); return l.split(' ').map((id) => [id, [tab, sub, title]]); }));

const ATTS = { gripm: 'Руків\'я', stock: 'Приклади', tube: 'Трубчастий магазин', optic: 'Приціли', muzzle: 'На дуло', under: 'Під ствол' };
const MODS = {
  armor: { plate: 'Плити', collar: 'Комір', groin: 'Пах', elbow: 'Лікті', knee: 'Коліна', soft: 'Кевлар' }, helm: { visor: 'Забрало й окуляри', lamp: 'Ліхтарі', nv: 'Нічне бачення', ears: 'Навушники', cover: 'Чохли' },
  air: { drink: 'Питні трубки', filter: 'Фільтри', oxy: 'Кисень', airtank: 'Балони' }, cloth: { lining: 'Підкладки', patch: 'Шеврони', strap: 'Каремат', rain: 'Чохли на рюкзак' },
  pouch: { sleeve: 'На рукав', keys: 'Карабін', pouch: 'Підсумки', bag: 'Навісні сумки', side: 'Кобури', sheath: 'Піхви й петлі', flask: 'Для фляги', clip: 'На кліпсу' }, relic: { activator: 'Активатори', case: 'Контейнери' },
};
const SIMPLE = { // вид речі → де їй бути
   throw: ['gun', 'blast', 'Кидають'], drink: ['food', 'drink', 'Напої'], cookware: ['thing', 'home', 'Кухня'], care: ['thing', 'tool', 'Догляд і ремонт'], optic: ['thing', 'gear', 'Оптика'], light: ['thing', 'gear', 'Світло'], home: ['thing', 'home', 'Побутова техніка'], camp: ['thing', 'home', 'Табір'],
  find: ['thing', 'find', ''], tackle: ['thing', 'hunt', 'Гачки, волосінь, наживка'], seed: ['thing', 'garden', 'Насіння'], book: ['thing', 'junk', 'Книги'], junk: ['thing', 'junk', 'Мотлох на деталі'], keep: ['thing', 'junk', 'Речі на згадку'], money: ['thing', 'deal', ''], quest: ['thing', 'deal', ''], part: ['car', 'part', 'Деталі'],
};
/** Вогнепальна: підвкладка за родом зброї (`sort` в armory.js), розділ за класом. */
const SORTS = { pistol: 'pistol', signal: 'pistol', smg: 'smg', shotgun: 'shotgun', assault: 'auto', mg: 'mg', rifle: 'rifle', heavy: 'heavy', bow: 'heavy' };
const ROUNDS = { ap: 'Бронебійні', he: 'Розривні' };
/** Місце речі в меню: [вкладка, підвкладка, розділ]. */
export function placeOf(id) {
  const d = ITEMS[id]; if (FIXED[id]) return FIXED[id];
  switch (d.kind) {
    case 'weapon': return d.melee ? ['gun', d.sharp ? 'blade' : 'blunt', { knife: 'Ножі', one: 'Однією рукою', two: 'Дворучні', pole: 'На держаку' }[d.grip] ?? 'Різне'] : ['gun', SORTS[d.sort], d.cls ? `Клас ${d.cls}` : ''];
    case 'att': return ['gun', 'mods', ATTS[d.att] ?? 'Різне'];
    case 'ammo': return ['gun', 'ammo', ROUNDS[d.round] ?? (d.blast ? 'Ракети й гранати' : 'Звичайні')];
    case 'mag': return ['gun', 'mag', ITEMS[d.ammo].name];
    case 'wear': return ['wear', d.slots[0], d.tier ? `Тактичне, клас ${d.tier}` : 'Цивільне'];
    case 'module': { if (d.shield) return ['mod', 'relic', 'Контейнери']; const s = Object.keys(MODS).find((k) => MODS[k][d.att]); return s ? ['mod', s, MODS[s][d.att]] : ['thing', 'other', '']; }
    case 'food': return d.fish ? ['food', 'fish', 'Свіжа'] : ['thing', 'other', ''];
    case 'gadget': return /mine|trap$/.test(id) ? ['gun', 'blast', 'Пастки й міни'] : ['thing', 'other', ''];
    case 'box': return ['thing', 'box', d.bench ? 'Столи' : 'Скрині'];
    default: return SIMPLE[d.kind] ?? ['thing', 'other', ''];
  }
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const of = (o, make, fits = () => true) => Object.entries(o).filter(([k, d]) => fits(d, k)).map(([k, d]) => make(k, d));
const act = (name, what, note = '') => ({ name, note, act: typeof what === 'string' ? { do: what } : what });
const spawn = (what, many = false) => (kind, d) => ({ name: d.name, note: d.about ?? '', act: { do: what, kind }, many });
const CLEAR = ['Прибрати', [act('Прибрати всіх поруч', 'clear', 'Зомбі, людей і хижаків до 200 м')]], FIX = act('Полагодити речі й авто', 'fix', 'Усе при собі та найближче авто');
const VILLAGES = { city: 'Міста', town: 'Міста', village: 'Села', farm: 'Господарства', camp: 'Табори' };
const SITES = { npp: 'ЧАЕС', towers: 'ЧАЕС', duga: 'Військові', military: 'Військові', army: 'Військові', checkpoint: 'Військові', base: 'Бази за периметром', lab: 'Наука', factory: 'Заводи й склади', dump: 'Заводи й склади', rail: 'Заводи й склади' };

/** Усе, крім речей: розділи [назва, картки] за підвкладками. */
function deeds(places) {
  const cars = CLASSES.map((c, i) => [`Клас «${c}»`, of(VEHICLES, (k, d) => ({ ...spawn('car')(k, d), note: d.electric ? 'Електромобіль' : `До ${Math.round(d.max * 3.6)} км/год` }), (d) => d.cls === i)]);
  const kits = (cat) => [['', of(KITS, (k, K) => ({ name: K.name, icon: K.wear?.find((i) => ITEMS[i].slots[0] === 'body') ?? K.wear?.[0] ?? K.items[0][0], act: { do: 'kit', id: k } }), (K) => (K.cat ?? 'misc') === cat)]];
  const spots = (map, rest) => { const out = new Map(); for (const p of places) { const t = map[p.kind] ?? (rest && !VILLAGES[p.kind] ? 'Інше' : null); if (t) out.set(t, [...(out.get(t) ?? []), { name: p.name, note: '', act: { do: 'go', x: p.x, z: p.z + (p.r ?? 20) * 0.4 }, close: true }]); } const l = Object.values(map); return [...out].sort(([a], [b]) => (l.indexOf(a) + 99) % 99 - (l.indexOf(b) + 99) % 99); };
  const walkers = [{ name: 'Будь-який зомбі', note: 'Випадковий вид', act: { do: 'zombie', kind: '' }, many: true }];
  return {
    me: {
      modes: [['', of(FLAGS, (k, [name, note]) => ({ name, note, flag: k }))]],
      health: [['Допомогти', [act('Вилікувати', 'heal', 'Здоров\'я, кров, їжа, вода, хвороби'), FIX]], ['Нашкодити', [act('Поранити', 'hurt', 'Мінус 25 і кровотеча'), act('Тяжко поранити', 'down', 'Лежиш і чекаєш допомоги'), act('Зламати кістку', 'bone', 'Спершу ногу, тоді руку'), act('Опромінити', 'dose', 'Доза, пил і вдихнуте'), act('Опік загравою', 'scorch'), act('Хміль', 'booze')]]],
      ties: [['Навички', [act('Навички: усі або нічого', 'skills', 'Десятий рівень або з нуля')]], ['Угруповання й торговці', [act('Друг або ворог угруповань', 'rep', 'Перемикає ставлення всіх'), act('Вище звання', 'union', 'У своїй фракції'), act('Свій для торговців', 'trust', 'Перемикає довіру, оновлює товар')]], ['Вступити у фракцію', of(FACTIONS, (k, F) => ({ name: F.name, note: F.ranks[0], act: { do: 'union', kind: k } }), (F) => !F.closed)], ['Завдання', [act('Виконати взяті завдання', 'done'), act('До цілі завдання', 'goal')]]],
    },
    kit: Object.fromEntries(Object.keys(TABS.kit[1]).map((k) => [k, kits(k)])),
    car: { cars: [...cars, ['Догляд', [FIX]]], wheels: [['', of(RIDES, spawn('ride'), (d) => !d.rail && !d.boat && !d.air)]], air: [['', of(RIDES, spawn('ride'), (d) => d.air)]], boats: [['', of(RIDES, spawn('ride'), (d) => d.boat)]], rail: [['', [...of(RIDES, spawn('ride'), (d) => d.rail), act('До потяга', 'train', 'По черзі до кожного')]]] },
    life: {
      zombie: [['', [...walkers, ...of(KINDS, spawn('zombie', true), (d) => !d.human && !d.mutant)]], CLEAR], mutant: [['', of(KINDS, spawn('zombie', true), (d) => d.mutant)], CLEAR],
      people: [['Загін поруч', of(SIDES, spawn('squad', true))], ['Війна', [act('Штурм табору', 'war', 'Перенесе до найближчого табору')]], CLEAR],
      animal: [['Мирні', of(SPECIES, spawn('animal', true), (d) => !d.about && !d.hunter)], ['Хижаки', of(SPECIES, spawn('animal', true), (d) => !d.about && d.hunter)], CLEAR], beast: [['', of(SPECIES, spawn('animal', true), (d) => d.about)], CLEAR],
    },
    world: {
      time: [['Час доби', [['Світанок', 5.5], ['День', 13], ['Вечір', 19.5], ['Ніч', 0]].map(([n, h]) => act(n, { do: 'time', h }))], ['Пора року', of(SEASONS, (id, s) => act(cap(s.name), { do: 'season', id }))]],
      sky: [['Небо', [['Ясно', 0], ['Дощ', 0.5], ['Злива', 1]].map(([n, v]) => act(n, { do: 'rain', v })).concat([['thunder', 'Гроза'], ['fog', 'Туман'], ['wind', 'Вітер'], ['blizzard', 'Хуртовина']].map(([id, n]) => act(n, { do: 'sky', id })), act('Блискавка поруч', 'bolt'))], ['Викид', [act('Заграва', 'storm', 'Почати або перейти далі')]]],
      event: [['Подія поруч', of(EVENTS, spawn('happen'))], ['Розлом', [act('До порталу Розлому', 'breach', 'Якщо його немає, відкриє'), act('Портал просто тут', { do: 'breach', what: 'new' }, 'Закриє старий Розлом'), act('До Серця', { do: 'breach', what: 'heart' }, 'Усередину, просто до нього'), act('Корінь Каменя тут', { do: 'breach', what: 'new', kind: 'root' }, 'Портал у рідкісний світ'), act('До каменя пам\'яті', { do: 'breach', what: 'memo' }, 'У Корені, по черзі; тоді до Серця')]], ['Спірні точки', [act('До спірної точки', 'point', 'По черзі; немає жодної, то підніме їх'), act('Нові точки', { do: 'point', what: 'new' }, 'Ніби щойно минула заграва'), act('Поліпшити сканери й костюми', 'tune', 'Усе при тобі, рівень за рівнем'), act('Найманці «Меридіана»', 'hire', 'Загін іде на найближчу точку')]]], own: [['', [act('Зайняти цей дім', 'home', 'Стань усередині'), act('Полагодити всі меблі', 'mend', 'У своєму домі'), act('Вікна поруч', 'airing', 'Відчинити або зачинити всі'), act('Дозріти врожай', 'grow', 'Грядки, кущі й дерева')]]],
    },
    go: {
      quick: [['Бази фракцій', of(FACTIONS, (k, F) => ({ name: F.name, note: F.where, act: { do: 'seat', kind: k }, close: true }), (F) => !F.closed)], ['Безпечне', [act('До безпечної зони', 'haven'), act('До цілі завдання', 'goal'), act('До господарства', 'yard', 'По черзі до кожного'), act('До потяга', 'train', 'По черзі до кожного')]], ['Небезпечне', [act('До лабораторії', 'lab', 'По черзі, зі струмом і кодом'), act('До колектора', 'tunnel', 'По черзі до кожного входу'), act('До затонулого', 'sunk'), act('До зсуву', 'rift', 'Щоразу інший вид'), act('До гарячої плями', 'spot')]], ['Мапа', [{ name: 'Клацання по мапі', note: 'Подвійне клацання по мапі (M) переносить туди', warp: true }]]],
      town: spots(VILLAGES), site: spots(SITES, true),
    },
  };
}
/** Готове меню: [{ id, name, subs: [{ id, name, count, parts: [[розділ, картки]] }] }]. Порожнього немає. */
export function buildMenu(places = []) {
  const all = deeds(places.filter((p) => p.name).sort((a, b) => a.name.localeCompare(b.name, 'uk')));
  for (const [id, d] of Object.entries(ITEMS)) {
    const [tab, sub, title] = placeOf(id), l = ((all[tab] ??= {})[sub] ??= []); let part = l.find(([t]) => t === title); if (!part) l.push(part = [title, []]);
    part[1].push({ name: d.name, item: id, icon: id, act: { do: 'give', item: id, n: d.stack ?? 1 } });
  }
  const order = ['Свіжа', 'Ножі', 'Однією рукою', 'Дворучні', 'На держаку', 'Кидають', 'Напої', 'Звичайні', 'Бронебійні', 'Розривні', 'Ракети й гранати', 'Клас 1', 'Клас 2', 'Клас 3', ...Object.keys(SHELF).map((k) => k.split('|')[1]), ...Object.values(ATTS), ...Object.values(MODS).flatMap(Object.values)], rank = (t) => order.indexOf(t); // розділи з речами: спершу як у таблицях, рівні одягу за зростанням
  const sorted = (tab, l) => (tab === 'wear' ? l.sort(([a], [b]) => a.localeCompare(b)) : ['gun', 'mod', 'food', 'med', 'thing'].includes(tab) ? l.sort(([a], [b]) => (rank(a) < 0 ? 1e3 : rank(a)) - (rank(b) < 0 ? 1e3 : rank(b))) : l);
  return Object.entries(TABS).map(([id, [name, subs]]) => ({ id, name, subs: Object.entries(subs).map(([k, n]) => { const parts = sorted(id, all[id]?.[k] ?? []).filter(([, c]) => c.length); return { id: k, name: n, parts, count: parts.reduce((s, [, c]) => s + c.length, 0) }; }).filter((s) => s.count) }));
}
/** Пошук усюди: розділ це шлях, де картка лежить. */
export function search(menu, text) {
  const q = text.trim().toLowerCase(); if (!q) return [];
  return menu.flatMap((t) => t.subs.map((s) => [`${t.name}: ${s.name.toLowerCase()}`, s.parts.flatMap(([, c]) => c).filter((c) => c.name.toLowerCase().includes(q))])).filter(([, c]) => c.length);
}
