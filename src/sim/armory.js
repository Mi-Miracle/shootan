/*
 * Зброярня: друга хвиля зброї, саморобки й «Конструктор», що складається з частин, як лего. Лише дані, без імпортів світу.
 * «Конструктор»: коробка konst має гнізда LEGO. Набір калібру (kind 'att', att 'kit', makes) перетворює коробку на konst545, konst39…: від цього залежать набої й магазин.
 * NEED: без цих частин не стріляє. HOLDS: що тримається на частині, тож сходить разом із нею.
 */
const LONG = ['shoulder', 'shoulder2'], R = (cat, name, need, out, time, about, o = {}) => ({ cat, name, need, out, time, about, ...o });
export const LEGO = ['kit', 'barrel', 'guard', 'gripm', 'stock', 'optic', 'muzzle', 'under', 'side', 'mag'];
export const NEED = { kit: 'набір калібру', barrel: 'ствол', guard: 'цівка', gripm: 'руків\'я' };
export const HOLDS = { kit: ['mag'], barrel: ['muzzle'], guard: ['under', 'side'] };
export const LEGO_ATT = { kit: 'Калібр', barrel: 'Ствол', guard: 'Цівка', gripm: 'Руків\'я', side: 'Збоку' };
/** Чого бракує складаній зброї: перша відсутня частина або null. */
export const lacking = (it, d) => (d.modular ? Object.keys(NEED).find((s) => !it.att?.[s]) ?? null : null);

const gun = (name, size, o) => ({ name, kind: 'weapon', size, slots: LONG, ...o }), melee = (name, grip, size, o) => ({ name, kind: 'weapon', melee: true, grip, size, slots: ['melee', ...(size[0] > 4 ? LONG : [])], ...o });
const part = (name, att, size, mod, o = {}) => ({ name, kind: 'att', att, fits: KONST, size, mod, lego: true, ...o }), mag = (name, fits, ammo, cap, size, o = {}) => ({ name, kind: 'mag', att: 'mag', fits, ammo, cap, size, ...o });
const KITS = { konst545: 'ammo545', konst39: 'ammo39', konst762: 'ammo762', konst939: 'ammo939', konst12: 'ammo12' };
export const KONST = ['konst', ...Object.keys(KITS)];
const konst = (cal, o) => gun(`«Конструктор» ${cal}`, [6, 2], { modular: true, att: LEGO, load: 'mag', cond: 100, tough: 0.55, wear: 0.7, ...o });

export const ARMORY = {
  // ---------- вогнепальна ----------
  dosh: gun('Кулемет «Дощ»', [8, 3], { damage: 78, mag: 100, rate: 0.088, auto: true, spread: 1.1, reload: 5.2, ammo: 'ammo762', noise: 95, speed: 825, kick: 1.5, load: 'mag', tough: 0.7, att: ['optic', 'under', 'mag'] }),
  hrab: gun('Ручний кулемет «Граб»', [8, 2], { damage: 47, mag: 45, rate: 0.095, auto: true, spread: 0.62, reload: 2.9, ammo: 'ammo545', noise: 80, speed: 960, kick: 0.75, load: 'mag', tough: 0.8, att: ['optic', 'muzzle', 'under', 'mag'] }),
  tur: gun('Гвинтівка «Тур»', [7, 2], { damage: 82, mag: 20, rate: 0.12, auto: true, modes: ['single', 'auto'], spread: 0.42, reload: 2.7, ammo: 'ammo762', noise: 92, speed: 840, kick: 2.1, load: 'mag', att: ['optic', 'muzzle', 'under', 'mag'] }),
  yastrub: gun('Автомат «Яструб»', [5, 2], { damage: 45, mag: 30, rate: 0.074, auto: true, modes: ['auto', 'burst', 'single'], spread: 0.66, reload: 2.7, ammo: 'ammo545', noise: 78, speed: 930, kick: 0.85, load: 'mag', att: ['optic', 'muzzle', 'under', 'mag'] }),
  berkut: gun('Важка гвинтівка «Беркут»', [9, 3], { damage: 330, mag: 5, rate: 1.5, spread: 0.1, reload: 3.8, ammo: 'ammo127', noise: 130, speed: 900, kick: 6.2, far: 620, load: 'mag', att: ['optic', 'under', 'mag'] }),
  step: gun('Важільний карабін «Степ»', [7, 2], { damage: 66, mag: 7, rate: 0.62, spread: 0.5, reload: 3.4, ammo: 'ammo39', noise: 80, speed: 640, kick: 2, load: 'shells', tough: 0.4, att: ['optic'] }),
  buria: gun('Дробовик «Буря»', [7, 3], { damage: 15, pellets: 9, mag: 12, rate: 0.24, auto: true, spread: 3.8, reload: 3.6, ammo: 'ammo12', noise: 80, kick: 3, fixedSpread: true, load: 'mag', att: ['optic', 'under', 'mag'] }),
  osa: gun('Пістолет-кулемет «Оса»', [5, 2], { damage: 32, mag: 40, rate: 0.062, auto: true, modes: ['auto', 'burst', 'single'], spread: 0.95, reload: 2.1, ammo: 'ammo9', noise: 50, speed: 390, kick: 0.5, load: 'mag', att: ['optic', 'muzzle', 'under', 'mag'] }),
  shershen: gun('Пістолет-кулемет «Шершень»', [5, 2], { damage: 37, mag: 50, rate: 0.068, auto: true, spread: 0.8, reload: 2.8, ammo: 'ammo25', noise: 58, speed: 500, kick: 0.6, load: 'mag', att: ['mag', 'muzzle'] }),
  stryzh: gun('Автоматичний пістолет «Стриж»', [3, 2], { slots: ['holster'], damage: 34, mag: 20, rate: 0.07, auto: true, modes: ['single', 'burst', 'auto'], spread: 1.1, reload: 1.7, ammo: 'ammo9', noise: 49, speed: 340, kick: 1.25, load: 'mag', att: ['mag', 'muzzle', 'under'] }),
  hetman: gun('Револьвер «Гетьман»', [4, 2], { slots: ['holster'], damage: 88, mag: 5, rate: 0.42, spread: 0.55, reload: 3, ammo: 'ammo39', noise: 78, speed: 430, kick: 3.6, load: 'drum', tough: 0.2 }),
  zhban: gun('Гранатомет «Жбан»', [5, 2], { damage: 1, mag: 1, rate: 0.8, spread: 0.7, reload: 2.8, ammo: 'gren40', noise: 40, speed: 60, kick: 3.4, load: 'break', lob: 46, tough: 0.2 }),
  // ---------- саморобна вогнепальна ----------
  bow: gun('Саморобний лук', [6, 2], { damage: 62, mag: 1, rate: 0.4, spread: 0.8, reload: 1.7, ammo: 'bolt', noise: 3, speed: 55, zero: 18, far: 90, kick: 0.3, load: 'string', wear: 1.2, tough: 0, silent: true }),
  nailgun: gun('Цвяхомет', [4, 2], { slots: ['holster', ...LONG], damage: 21, mag: 30, rate: 0.16, spread: 1.7, reload: 2.2, ammo: 'dowels', noise: 16, speed: 110, zero: 20, far: 70, kick: 0.4, load: 'mag', hush: true, wear: 1.6, tough: 1.2, att: ['mag'] }),
  pipecarb: gun('Саморобний карабін', [7, 2], { damage: 60, mag: 1, rate: 0.5, spread: 0.85, reload: 2.4, ammo: 'ammo39', noise: 84, speed: 640, kick: 2.6, load: 'break', wear: 3, tough: 1.3, att: ['optic'] }),
  mlyn: gun('Саморобний дробовик «Млин»', [6, 3], { damage: 14, pellets: 9, mag: 5, rate: 0.55, spread: 4.4, reload: 4.2, ammo: 'ammo12', noise: 78, kick: 4.2, fixedSpread: true, load: 'drum', wear: 3, tough: 1.4 }),
  quad: gun('Чотиристволка', [6, 2], { damage: 15, pellets: 9, mag: 4, rate: 0.28, spread: 4.6, reload: 3.4, ammo: 'ammo12', noise: 82, kick: 4.8, fixedSpread: true, load: 'break', wear: 2.5, tough: 0.9 }),
  // ---------- «Конструктор» ----------
  konst: gun('Коробка «Конструктор»', [5, 2], { modular: true, att: LEGO, damage: 1, spread: 1.2, kick: 1.6, rate: 0.4, noise: 10, reload: 2.4 }),
  konst545: konst('5,45', { damage: 47, mag: 30, rate: 0.076, auto: true, modes: ['auto', 'burst', 'single'], spread: 1.02, reload: 2.2, ammo: 'ammo545', noise: 78, speed: 910, kick: 1.35 }),
  konst39: konst('7,62×39', { damage: 57, mag: 30, rate: 0.092, auto: true, modes: ['auto', 'burst', 'single'], spread: 1.1, reload: 2.3, ammo: 'ammo39', noise: 84, speed: 730, kick: 1.75 }),
  konst762: konst('7,62×54', { damage: 88, mag: 10, rate: 0.22, spread: 0.5, reload: 2.5, ammo: 'ammo762', noise: 92, speed: 850, kick: 3.1 }),
  konst939: konst('9×39', { damage: 69, mag: 10, rate: 0.084, auto: true, modes: ['auto', 'single'], spread: 0.72, reload: 2.2, ammo: 'ammo939', noise: 44, speed: 300, kick: 1.15 }),
  konst12: konst('12 калібр', { damage: 16, pellets: 9, mag: 8, rate: 0.26, auto: true, modes: ['single', 'auto'], spread: 3.6, reload: 2.5, ammo: 'ammo12', noise: 78, kick: 4.2 }),
  kit545: part('Набір 5,45 для «Конструктора»', 'kit', [2, 1], {}, { makes: 'konst545', about: 'Швидкий і влучний. Магазини АК' }),
  kit39: part('Набір 7,62×39 для «Конструктора»', 'kit', [2, 1], {}, { makes: 'konst39', about: 'Б\'є важче. Магазини АКМ' }),
  kit762: part('Набір 7,62×54 для «Конструктора»', 'kit', [2, 1], {}, { makes: 'konst762', about: 'Одиночні й далеко. Магазини СВД і «Тура»' }),
  kit939: part('Набір 9×39 для «Конструктора»', 'kit', [2, 1], {}, { makes: 'konst939', about: 'Тихий важкий набій. Магазини ВСС' }),
  kit12: part('Набір 12 калібру для «Конструктора»', 'kit', [2, 1], {}, { makes: 'konst12', about: 'Дробовик. Магазини Сайги й барабан «Бурі»' }),
  barshort: part('Короткий ствол', 'barrel', [2, 1], { spread: 1.28, damage: 0.92, speed: 0.87, noise: 1.12 }, { long: 0.18, cut: 1 }),
  barmid: part('Середній ствол', 'barrel', [3, 1], { spread: 1 }, { long: 0.32 }),
  barlong: part('Довгий ствол', 'barrel', [5, 1], { spread: 0.68, damage: 1.09, speed: 1.12, kick: 0.94 }, { long: 0.48 }),
  barheavy: part('Важкий ребристий ствол', 'barrel', [5, 1], { spread: 0.8, damage: 1.05, speed: 1.06, kick: 0.72 }, { long: 0.42, thick: 1 }),
  guardshort: part('Коротка цівка', 'guard', [2, 1], { kick: 0.97 }, { long: 0.15 }),
  guardlight: part('Полегшена цівка', 'guard', [3, 1], { spread: 0.94, kick: 0.95 }, { long: 0.25 }),
  guardlong: part('Довга цівка з планками', 'guard', [3, 1], { spread: 0.9, kick: 0.86 }, { long: 0.29 }),
  gripmold: part('Пластикове руків\'я', 'gripm', [1, 1], { spread: 0.98 }),
  gripwood: part('Дерев\'яне руків\'я', 'gripm', [1, 1], { spread: 0.95 }),
  gripergo: part('Анатомічне руків\'я', 'gripm', [1, 1], { spread: 0.87, kick: 0.94 }),
  stockwire: part('Дротяний приклад', 'stock', [2, 2], { kick: 0.85, spread: 0.95 }),
  stockfold: part('Складаний приклад', 'stock', [2, 2], { kick: 0.76, spread: 0.88 }),
  stocksniper: part('Снайперський приклад', 'stock', [3, 2], { kick: 0.62, spread: 0.7 }),
  // ---------- обвіс ----------
  lpvo: { name: 'Приціл «Око» 5×', kind: 'att', att: 'optic', fits: [], size: [3, 1], mod: { spread: 0.42, zoom: 5 } },
  comp: { name: 'Компенсатор', kind: 'att', att: 'muzzle', fits: [], size: [1, 1], mod: { kick: 0.7, spread: 0.94, noise: 1.04 } },
  tacsil: { name: 'Глушник «Тиша»', kind: 'att', att: 'muzzle', fits: [], size: [3, 1], mod: { noise: 0.14, kick: 0.84, spread: 0.96 }, hush: true },
  bipod: { name: 'Сошки', kind: 'att', att: 'under', fits: [], size: [2, 1], mod: { kick: 0.62, spread: 0.78 } },
  anglegrip: { name: 'Похила ручка', kind: 'att', att: 'under', fits: [], size: [1, 1], mod: { spread: 0.76, kick: 0.86 } },
  // ---------- магазини ----------
  boxdosh: mag('Короб «Дощу» на 100', ['dosh'], 'ammo762', 100, [2, 2]), drumhrab: mag('Барабан «Граба» на 75', ['hrab', 'ak', 'konst545'], 'ammo545', 75, [2, 2], { mod: { reload: 1.35 } }), magtur: mag('Магазин «Тура»', ['tur', 'konst762'], 'ammo762', 20, [1, 2]),
  magberkut: mag('Магазин «Беркута»', ['berkut'], 'ammo127', 5, [2, 2]), magosa: mag('Магазин «Оси»', ['osa'], 'ammo9', 40, [1, 2]), magshershen: mag('Магазин «Шершня»', ['shershen'], 'ammo25', 50, [3, 1]), magstryzh: mag('Магазин «Стрижа»', ['stryzh'], 'ammo9', 20, [1, 1]),
  drumburia: mag('Барабан «Бурі»', ['buria', 'konst12', 'saiga'], 'ammo12', 12, [2, 2]), nailmag: mag('Касета з цвяхами', ['nailgun'], 'dowels', 30, [1, 1]),
  maghrab: mag('Магазин «Граба» на 45', ['hrab'], 'ammo545', 45, [1, 3]), dowels: { name: 'Дюбелі до цвяхомета', kind: 'ammo', stack: 60, size: [1, 1] },
  ammo127: { name: 'Набої 12,7 мм', kind: 'ammo', stack: 10, size: [1, 1] }, gren40: { name: 'Постріли до гранатомета', kind: 'ammo', stack: 4, size: [1, 1], blast: 'gren40' },
  // ---------- ближній бій ----------
  tomahawk: melee('Томагавк', 'one', [3, 1], { damage: 52, rate: 0.52, range: 1.9, noise: 3, tire: 5, sharp: true, chop: true }), fireaxe: melee('Пожежна сокира', 'two', [6, 2], { damage: 78, rate: 0.92, range: 2.35, noise: 10, tire: 9, sharp: true, chop: true }),
  dagger: melee('Окопний кинджал', 'knife', [2, 1], { damage: 44, rate: 0.4, range: 1.75, noise: 1, tire: 3, sharp: true }), longblade: melee('Довгий меч «Відлуння»', 'two', [6, 1], { damage: 84, rate: 0.72, range: 2.5, noise: 3, tire: 8, sharp: true }),
  // саморобна
  springsword: melee('Меч із ресори', 'two', [6, 1], { damage: 68, rate: 0.8, range: 2.4, noise: 5, tire: 8, sharp: true, wear: 1.2 }), rebarclub: melee('Арматура з бетоном', 'two', [6, 2], { damage: 74, rate: 1.05, range: 2.25, noise: 12, tire: 11, brittle: true, wear: 1.6 }),
  chainclub: melee('Ланцюгова дубина', 'two', [5, 1], { damage: 50, rate: 0.68, range: 2.2, noise: 9, tire: 6, wear: 1.4 }), discaxe: melee('Сокира з диска пили', 'two', [5, 2], { damage: 66, rate: 0.84, range: 2.25, noise: 8, tire: 8, sharp: true, chop: true, wear: 1.5 }),
  glaive: melee('Спис із мачете', 'pole', [8, 1], { slots: LONG, damage: 66, rate: 0.82, range: 3, noise: 3, tire: 6, sharp: true, wear: 1.8 }), shocker: melee('Електрокийок', 'one', [4, 1], { damage: 26, rate: 0.6, range: 1.95, noise: 9, tire: 3, shock: 2.4, wear: 1.3 }),
};
const GUNS = Object.keys(ARMORY).filter((k) => ARMORY[k].kind === 'weapon' && !ARMORY[k].melee);
/** Який старий і новий обвіс пасує до якої нової зброї. */
const by = (slot, but = []) => GUNS.filter((g) => ARMORY[g].att?.includes(slot) && !but.includes(g)), OPTICS = by('optic'), MUZZLES = by('muzzle'), UNDER = by('under');
const RIFLES = ['mp5', 'ak', 'akm', 'aksu', 'svd', 'sks', 'saiga', 'vss', 'rifle'], SMALL = ['pistol', 'glock', 'stryzh'];
export const EXTRA_FITS = {
  reddot: OPTICS, holo: OPTICS, scope: OPTICS.filter((g) => !['osa', 'buria'].includes(g)), longscope: ['berkut', 'tur', 'step', 'pipecarb', ...KONST], lpvo: [...OPTICS, ...RIFLES.filter((g) => g !== 'saiga')],
  silencer: MUZZLES, bottlesil: ['osa', 'stryzh'], pipesil: ['osa', 'hrab', 'yastrub', ...KONST], brake: MUZZLES.filter((g) => !SMALL.includes(g)), comp: [...MUZZLES, 'mp5', 'ak', 'akm', 'sks', 'rifle', 'svd', 'uzi'], tacsil: [...MUZZLES, 'pistol', 'glock', 'uzi', 'mp5', 'ak', 'akm', 'sks', 'rifle', 'svd'],
  grip: UNDER.filter((g) => !['stryzh', 'berkut', 'dosh'].includes(g)), anglegrip: [...UNDER.filter((g) => !['stryzh', 'berkut', 'dosh'].includes(g)), 'ak', 'akm', 'aksu', 'mp5'], bipod: ['dosh', 'hrab', 'tur', 'berkut', ...KONST],
  gunlight: UNDER, gunlight2: UNDER, laser: UNDER, stock: KONST, bigmag: ['hrab', 'yastrub', 'konst545'], magak: ['hrab', 'yastrub', 'konst545'], magakm: ['konst39'], magsvd: ['konst762'], magvss: ['konst939'], magsaiga: ['konst12'],
};
/** Що стає збоку на цівку: світло й лазер. */
export const SIDE = ['gunlight', 'gunlight2', 'laser'];

const PARTS = Object.keys(ARMORY).filter((k) => ARMORY[k].lego), many = (w, l) => l.map((k) => [k, w, 1, 1]);
export const ARMORY_LOOT = {
  military: [['konst', 0.5, 1, 1], ...many(0.55, PARTS), ['hrab', 1, 1, 1], ['yastrub', 1, 1, 1], ['tur', 0.6, 1, 1], ['dosh', 0.35, 1, 1], ['berkut', 0.18, 1, 1], ['buria', 0.35, 1, 1], ['osa', 1.2, 1, 1], ['shershen', 0.6, 1, 1], ['stryzh', 0.9, 1, 1], ['zhban', 0.35, 1, 1], ['gren40', 1.2, 1, 2], ['ammo127', 1, 2, 5],
    ['boxdosh', 0.7, 1, 1], ['drumhrab', 0.8, 1, 1], ['maghrab', 1.4, 1, 1], ['magtur', 1.2, 1, 1], ['magberkut', 0.4, 1, 1], ['magosa', 1.8, 1, 1], ['magshershen', 1, 1, 1], ['magstryzh', 1.4, 1, 1], ['drumburia', 0.6, 1, 1], ['lpvo', 0.9, 1, 1], ['comp', 2, 1, 1], ['tacsil', 0.7, 1, 1], ['bipod', 1.4, 1, 1], ['anglegrip', 1.6, 1, 1], ['dagger', 1.4, 1, 1], ['tomahawk', 1, 1, 1]],
  farm: [['step', 1.4, 1, 1], ['hetman', 0.6, 1, 1], ['fireaxe', 1.5, 1, 1]], garage: [['fireaxe', 3, 1, 1], ['nailgun', 0.8, 1, 1], ['nailmag', 1.5, 1, 1], ['dowels', 5, 10, 30]], home: [['hetman', 0.25, 1, 1], ['longblade', 0.15, 1, 1], ['tomahawk', 0.4, 1, 1], ['step', 0.25, 1, 1]],
  hunter: [['step', 0.7, 1, 1], ['tomahawk', 1.5, 1, 1], ['bow', 1, 1, 1]], worker: [['fireaxe', 0.8, 1, 1], ['nailmag', 1, 1, 1], ['dowels', 3, 5, 15]], soldier: [...many(0.09, PARTS), ['comp', 0.5, 1, 1], ['anglegrip', 0.5, 1, 1], ['bipod', 0.4, 1, 1], ['dagger', 1, 1, 1], ['magosa', 0.6, 1, 1], ['magstryzh', 0.6, 1, 1], ['magtur', 0.4, 1, 1], ['gren40', 0.4, 1, 1], ['ammo127', 0.3, 1, 3]],
};
const WORK = { tool: 'toolbox' }, LAB = { tool: 'toolbox', bench: 'gun' };
export const ARMORY_RECIPES = {
  bow: R('gun', 'Саморобний лук', { stick: 2, rope: 1, tape: 1 }, ['bow', 1], 6, 'Тихіший за арбалет і швидше натягується. Стріляє тими самими стрілами', { tool: 'knife' }), nailgun: R('gun', 'Цвяхомет', { drill: 1, spring: 2, scrap: 3, cells: 2 }, ['nailgun', 1], 10, 'Тихо прошиває цвяхами. Касета на тридцять', WORK),
  pipecarb: R('gun', 'Саморобний карабін', { board: 2, scrap: 4, spring: 1 }, ['pipecarb', 1], 9, 'Один набій 7,62×39, зате влучно. Стає й приціл', WORK), mlyn: R('gun', 'Дробовик «Млин»', { board: 2, scrap: 6, spring: 2, wire: 1 }, ['mlyn', 1], 13, 'П\'ять набоїв 12 калібру в барабані з труб', WORK),
  quad: R('gun', 'Чотиристволка', { sawnoff: 2, scrap: 2, wire: 1 }, ['quad', 1], 11, 'Два обрізи, зварені докупи: чотири постріли поспіль', WORK), nailmag: R('ammo', 'Касета з цвяхами', { tin: 1, spring: 1 }, ['nailmag', 1], 3, 'До цвяхомета. Набивається дюбелями', { tool: 'pliers' }),
  dowels: R('ammo', 'Дюбелі до цвяхомета', { nails: 10, tin: 1 }, ['dowels', 15], 3, 'Цвяхи з шайбами: летять рівніше', { tool: 'hammer' }),
  gren40: R('ammo', 'Постріл до гранатомета', { tin: 1, powder: 3, nails: 6 }, ['gren40', 1], 6, 'Саморобна граната до «Жбана»', LAB), ammo127: R('ammo', 'Набої 12,7 мм', { scrap: 2, powder: 4 }, ['ammo127', 2], 7, 'Два важкі набої до «Беркута»', LAB),
  springsword: R('melee', 'Меч із ресори', { scrap: 4, tanned: 1 }, ['springsword', 1], 12, 'Перекута автомобільна ресора. Важкий і довгий', { tool: 'hammer', fire: true }), rebarclub: R('melee', 'Арматура з бетоном', { scrap: 2, stone: 3, wire: 1 }, ['rebarclub', 1], 5, 'Повільна, але валить і здорованя', {}),
  chainclub: R('melee', 'Ланцюгова дубина', { bat: 1, scrap: 2, wire: 1 }, ['chainclub', 1], 5, 'Бита, обмотана ланцюгом', { tool: 'pliers' }), discaxe: R('melee', 'Сокира з диска пили', { stick: 1, scrap: 3, nails: 4 }, ['discaxe', 1], 6, 'Рубає і зомбі, і дерева', { tool: 'hammer' }),
  glaive: R('melee', 'Спис із мачете', { machete: 1, stick: 2, tape: 1 }, ['glaive', 1], 5, 'Мачете на довгому держаку: дістає за три метри', {}), shocker: R('melee', 'Електрокийок', { baton: 1, cells: 3, wire: 2, circuit: 1 }, ['shocker', 1], 7, 'Б\'є слабко, зате оглушує кожним ударом', { tool: 'screw' }),
  // «Конструктор»: усе на столі зброяра
  konst: R('gun', 'Коробка «Конструктор»', { scrap: 12, spring: 3, circuit: 1 }, ['konst', 1], 22, 'Серце складаної зброї. Далі: калібр, ствол, цівка, руків\'я, а решта до смаку', LAB),
  ...Object.fromEntries([['kit545', 'aksu'], ['kit39', 'sks'], ['kit762', 'rifle'], ['kit939', 'vss'], ['kit12', 'pump']].map(([k, g]) => [k, R('gun', ARMORY[k].name, { [g]: 1, scrap: 2, spring: 1 }, [k, 1], 12, ARMORY[k].about, LAB)])),
  barshort: R('gun', 'Короткий ствол', { barlong: 1 }, ['barshort', 1], 6, 'Відпиляти від довгого: коротше, гучніше, спритніше', LAB), barmid: R('gun', 'Середній ствол', { scrap: 6, motoroil: 1 }, ['barmid', 1], 12, 'Ні те ні се, зате пасує до всього', LAB), barlong: R('gun', 'Довгий ствол', { scrap: 9, motoroil: 1 }, ['barlong', 1], 16, 'Купчастіше й далі', LAB), barheavy: R('gun', 'Важкий ребристий ствол', { barlong: 1, scrap: 5 }, ['barheavy', 1], 14, 'Гасить віддачу черг', LAB),
  guardshort: R('gun', 'Коротка цівка', { scrap: 2, plastic: 1 }, ['guardshort', 1], 6, 'Тримає одну річ знизу й одну збоку', LAB), guardlight: R('gun', 'Полегшена цівка', { scrap: 3, plastic: 1 }, ['guardlight', 1], 8, 'У дірках, тому легка', LAB), guardlong: R('gun', 'Довга цівка з планками', { scrap: 5, plastic: 2 }, ['guardlong', 1], 10, 'Найстійкіша', LAB),
  gripmold: R('gun', 'Пластикове руків\'я', { plastic: 2 }, ['gripmold', 1], 4, 'Просте', LAB), gripwood: R('gun', 'Дерев\'яне руків\'я', { board: 1 }, ['gripwood', 1], 5, 'Тепле в долоні', { tool: 'knife' }), gripergo: R('gun', 'Анатомічне руків\'я', { gripmold: 1, rubber: 2, glue: 1 }, ['gripergo', 1], 6, 'Відлите під твою руку', LAB),
  stockwire: R('gun', 'Дротяний приклад', { scrap: 1, wire: 3 }, ['stockwire', 1], 5, 'Краще, ніж нічого', { tool: 'pliers' }), stockfold: R('gun', 'Складаний приклад', { scrap: 3, plastic: 2, spring: 1 }, ['stockfold', 1], 8, 'Для бою зблизька й черг', LAB), stocksniper: R('gun', 'Снайперський приклад', { board: 3, rubber: 1, scrap: 1 }, ['stocksniper', 1], 9, 'Зі щокою й гумовим потиличником', LAB),
  tacsil: R('gun', 'Глушник «Тиша»', { pipesil: 1, scrap: 4, rubber: 1 }, ['tacsil', 1], 12, 'Довговічний і тихіший за всі', LAB), bipod: R('gun', 'Сошки', { scrap: 3, spring: 2 }, ['bipod', 1], 7, 'Черга лягає купчасто', LAB),
};
export const ARMORY_PRICE = {
  konst: 5200, kit545: 1600, kit39: 1700, kit762: 2200, kit939: 2900, kit12: 1500, barshort: 520, barmid: 800, barlong: 1400, barheavy: 1900, guardshort: 320, guardlight: 520, guardlong: 780, gripmold: 90, gripwood: 120, gripergo: 340, stockwire: 110, stockfold: 480, stocksniper: 820,
  dosh: 9800, hrab: 6400, tur: 7200, yastrub: 6800, berkut: 14500, step: 2600, buria: 7600, osa: 3300, shershen: 4600, stryzh: 2400, hetman: 2300, zhban: 6200, bow: 90, nailgun: 420, pipecarb: 230, mlyn: 380, quad: 1900, lpvo: 2100, comp: 480, tacsil: 2300, bipod: 520, anglegrip: 420, ammo127: 45, dowels: 2, gren40: 260,
};
