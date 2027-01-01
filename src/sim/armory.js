/*
 * Зброярня: уся зброя гри, магазини, модулі, набої й гранати. Лише дані, без імпортів світу.
 * Клас зброї (cls) каже, скільки в неї гнізд для модулів: 1 має 2, 2 має 4, 3 має 6 (SLOTS, перевіряє тест). Магазин теж займає гніздо.
 * Хто до чого пасує (fits), рахує цей файл із гнізд зброї та правил у MODULES_RULE. Лут, ціни й магазини теж складаються звідси.
 */
const LONG = ['shoulder', 'shoulder2'], HIP = ['holster'], R = (cat, name, need, out, time, about, o = {}) => ({ cat, name, need, out, time, about, ...o });
/** Клас зброї → скільки в неї гнізд. */
export const SLOTS = { 1: 2, 2: 4, 3: 6 };
export const SORTS = { pistol: 'Пістолет', smg: 'Пістолет-кулемет', shotgun: 'Дробовик', assault: 'Автомат', mg: 'Кулемет', rifle: 'Гвинтівка', heavy: 'Важка зброя', signal: 'Сигнальна', bow: 'Арбалет' };
export const GUN_ATT = { side: 'Збоку', gripm: 'Руків\'я', tube: 'Подовжувач' };

const FULL = ['optic', 'muzzle', 'under', 'side', 'mag', 'stock'], BULL = ['optic', 'muzzle', 'under', 'side', 'mag', 'gripm'], HAND = ['mag', 'muzzle', 'under', 'optic', 'gripm', 'stock'], TUBE = ['optic', 'under', 'side', 'tube'];
const AUTO = ['auto', 'burst', 'single'], SEMI = ['single', 'auto'];
const gun = (sort, cls, name, size, o) => ({ name, kind: 'weapon', sort, cls, size, slots: sort === 'pistol' ? HIP : LONG, ...o });
const smg = (cls, name, size, o) => gun('smg', cls, name, size, { load: 'mag', auto: true, modes: AUTO, speed: 390, ...o }), hand = (cls, name, o) => gun('pistol', cls, name, [3, 2], { load: 'mag', noise: 50, speed: 340, ...o });
const shot = (cls, name, size, o) => gun('shotgun', cls, name, size, { pellets: 9, ammo: 'ammo12', fixedSpread: true, noise: 76, ...o }), auto = (cls, name, size, o) => gun('assault', cls, name, size, { load: 'mag', auto: true, modes: AUTO, mag: 30, ...o });
const mg = (cls, name, size, o) => gun('mg', cls, name, size, { load: 'mag', auto: true, modes: ['auto'], noise: 92, tough: 0.7, ...o }), long = (cls, name, size, o) => gun('rifle', cls, name, size, { noise: 90, ...o });
const melee = (cls, name, grip, size, o) => ({ name, kind: 'weapon', melee: true, cls, grip, size, slots: ['melee', ...(size[0] > 4 ? LONG : [])], ...o }), tool = (name, grip, size, o) => ({ ...melee(0, name, grip, size, o), tool: true });

export const WEAPONS = {
  // ---------- пістолети ----------
  pistol: hand(1, 'ПМ', { damage: 36, mag: 8, rate: 0.17, spread: 1, reload: 1.7, ammo: 'ammo9', noise: 48, speed: 315, kick: 1.3, att: ['mag', 'muzzle'] }),
  hawk: gun('pistol', 1, 'Револьвер «Яструб»', [4, 2], { damage: 74, mag: 6, rate: 0.4, spread: 0.6, reload: 3, ammo: 'ammo357', noise: 72, speed: 440, kick: 3.2, load: 'drum', tough: 0.2, att: ['optic', 'gripm'] }),
  deagle: gun('pistol', 1, 'Desert Eagle', [4, 2], { damage: 96, mag: 7, rate: 0.27, spread: 0.72, reload: 2, ammo: 'ammo50ae', noise: 80, speed: 470, kick: 4.4, load: 'mag', att: ['mag', 'optic'] }),
  tt: hand(2, 'ТТ', { damage: 42, mag: 8, rate: 0.19, spread: 0.9, reload: 1.8, ammo: 'ammo25', noise: 56, speed: 420, kick: 1.7, att: ['mag', 'muzzle', 'under', 'gripm'] }),
  aps: hand(2, 'Стечкін (АПС)', { size: [4, 2], damage: 36, mag: 20, rate: 0.08, auto: true, modes: SEMI, spread: 1, reload: 1.9, ammo: 'ammo9', noise: 49, kick: 1.15, att: ['mag', 'muzzle', 'gripm', 'stock'] }),
  glock: hand(3, 'Glock 17', { damage: 36, mag: 17, rate: 0.15, spread: 0.85, reload: 1.6, ammo: 'ammo919', speed: 360, kick: 1.1, tough: 0.5, att: HAND }),
  glock20: hand(3, 'Glock 20', { damage: 49, mag: 15, rate: 0.17, spread: 0.85, reload: 1.7, ammo: 'ammo10', noise: 56, speed: 400, kick: 1.75, tough: 0.5, att: HAND }),
  colt: hand(3, 'Colt 1911', { damage: 52, mag: 7, rate: 0.18, spread: 0.7, reload: 1.7, ammo: 'ammo45', noise: 52, speed: 260, kick: 1.9, att: HAND }),
  fiveseven: hand(3, 'FN Five-seveN', { damage: 35, mag: 20, rate: 0.14, spread: 0.65, reload: 1.6, ammo: 'ammo57', noise: 54, speed: 600, kick: 0.85, pierce: 0.5, att: HAND }),
  tec9: hand(1, 'Tec-9', { size: [4, 2], damage: 33, mag: 20, rate: 0.085, auto: true, spread: 1.7, reload: 1.9, ammo: 'ammo919', speed: 360, kick: 1.05, tough: 1.4, att: ['mag', 'muzzle'] }),
  flaregun: gun('signal', 0, 'Сигнальна ракетниця', [3, 2], { slots: HIP, damage: 1, mag: 1, rate: 0.5, spread: 1, reload: 2.2, ammo: 'sigred', noise: 34, speed: 60, kick: 1.6, load: 'break', lob: 40, tough: 0.1 }),
  // ---------- пістолети-кулемети ----------
  integral: smg(2, '«Інтеграл»', [4, 2], { damage: 34, mag: 25, rate: 0.066, spread: 0.95, reload: 2, ammo: 'ammo919', noise: 46, kick: 0.6, att: ['optic', 'muzzle', 'side', 'mag'] }),
  mp5: smg(3, 'MP5', [5, 2], { damage: 34, mag: 30, rate: 0.075, spread: 0.72, reload: 2.2, ammo: 'ammo919', noise: 52, kick: 0.55, att: FULL }),
  p90: smg(3, 'FN P90', [5, 2], { damage: 33, mag: 50, rate: 0.067, spread: 0.78, reload: 2.6, ammo: 'ammo57', noise: 56, speed: 650, kick: 0.5, pierce: 0.5, att: BULL }),
  vector: smg(3, 'KRISS Vector', [4, 2], { damage: 45, mag: 25, rate: 0.055, spread: 0.85, reload: 2, ammo: 'ammo45', noise: 54, speed: 270, kick: 0.62, att: FULL }),
  mp40: smg(2, 'MP40', [6, 2], { damage: 36, mag: 32, rate: 0.12, modes: ['auto'], spread: 0.85, reload: 2.3, ammo: 'ammo919', noise: 54, kick: 0.55, att: ['muzzle', 'side', 'mag', 'stock'] }),
  thompson: smg(2, 'Томпсон', [6, 2], { damage: 47, mag: 30, rate: 0.084, modes: ['auto', 'single'], spread: 0.95, reload: 2.4, ammo: 'ammo45', noise: 58, speed: 280, kick: 0.9, att: ['muzzle', 'under', 'mag', 'stock'] }),
  mac10: smg(2, 'MAC-10', [4, 2], { slots: [...HIP, ...LONG], damage: 32, mag: 32, rate: 0.052, modes: ['auto', 'single'], spread: 1.6, reload: 1.9, ammo: 'ammo919', noise: 54, kick: 0.95, att: ['muzzle', 'side', 'mag', 'stock'] }),
  // ---------- дробовики ----------
  shotgun: shot(1, 'ІЖ-43', [7, 2], { damage: 17, mag: 2, rate: 0.35, spread: 3.4, reload: 2.6, kick: 4, load: 'break', att: ['optic', 'under'] }),
  sawnoff: shot(1, 'Обріз ІЖ-43', [4, 2], { slots: [...HIP, ...LONG], damage: 16, mag: 2, rate: 0.3, spread: 6.5, reload: 2.4, noise: 80, kick: 5.5, load: 'break', att: ['under', 'gripm'] }),
  aa12: shot(1, 'AA-12', [7, 3], { damage: 15, mag: 8, rate: 0.2, auto: true, modes: SEMI, spread: 3.7, reload: 3, noise: 80, kick: 2.6, load: 'mag', att: ['optic', 'mag'] }),
  win1200: shot(1, 'Winchester 1200', [7, 2], { damage: 16, mag: 4, rate: 0.7, spread: 3, reload: 3.4, kick: 3.7, load: 'shells', att: ['side', 'tube'] }),
  mossberg: shot(2, 'Mossberg 500', [7, 2], { damage: 16.5, mag: 5, rate: 0.68, spread: 2.8, reload: 3.4, kick: 3.6, load: 'shells', att: TUBE }),
  m1014: shot(2, 'M1014', [7, 2], { damage: 16, mag: 6, rate: 0.25, spread: 3.1, reload: 3.6, kick: 3.3, load: 'shells', self: true, att: TUBE }),
  pump: shot(2, 'Форт-500', [7, 2], { damage: 16, mag: 6, rate: 0.72, spread: 2.9, reload: 3.6, kick: 3.6, load: 'shells', tough: 0.6, att: TUBE }),
  spas: shot(3, 'SPAS-12', [7, 2], { damage: 17, mag: 8, rate: 0.27, spread: 2.9, reload: 3.8, kick: 3.4, load: 'shells', self: true, att: ['optic', 'muzzle', 'under', 'side', 'tube', 'stock'] }),
  striker: shot(3, 'Striker', [6, 3], { damage: 15.5, mag: 12, rate: 0.3, spread: 3.8, reload: 5, kick: 3.4, load: 'shells', self: true, att: ['optic', 'muzzle', 'under', 'side', 'gripm', 'stock'] }),
  saiga: shot(3, 'Сайга-12', [6, 2], { damage: 15.5, mag: 8, rate: 0.27, spread: 3.4, reload: 2.7, kick: 3.3, load: 'mag', att: FULL }),
  // ---------- автомати ----------
  aksu: auto(2, 'АКС-74У', [5, 2], { modes: ['auto', 'single'], damage: 40, rate: 0.092, spread: 1.2, reload: 2.3, ammo: 'ammo545', noise: 84, speed: 735, kick: 1.15, att: ['optic', 'muzzle', 'under', 'mag'] }),
  ak: auto(3, 'АК-74', [6, 2], { modes: ['auto', 'single'], damage: 44, rate: 0.1, spread: 0.8, reload: 2.4, ammo: 'ammo545', noise: 78, speed: 900, kick: 0.95, tough: 0.6, att: FULL }),
  ak47: auto(3, 'АК-47', [6, 2], { modes: ['auto', 'single'], damage: 55, rate: 0.1, spread: 1, reload: 2.5, ammo: 'ammo39', noise: 85, speed: 715, kick: 1.45, tough: 0.5, att: FULL }),
  ak12: auto(3, 'АК-12', [6, 2], { damage: 45, rate: 0.086, spread: 0.68, reload: 2.2, ammo: 'ammo545', noise: 78, speed: 900, kick: 0.85, tough: 0.6, att: FULL }),
  akm: auto(3, 'АКМ', [6, 2], { modes: ['auto', 'single'], damage: 54, rate: 0.1, spread: 0.92, reload: 2.5, ammo: 'ammo39', noise: 84, speed: 715, kick: 1.35, tough: 0.55, att: FULL }),
  vss: auto(3, 'ВСС «Винторез»', [6, 2], { modes: SEMI, damage: 66, mag: 10, rate: 0.09, spread: 0.35, reload: 2.4, ammo: 'ammo939', noise: 13, speed: 295, kick: 0.8, hush: true, att: ['optic', 'under', 'side', 'mag', 'gripm', 'stock'] }),
  m4: auto(3, 'M4A1', [6, 2], { modes: ['auto', 'single'], damage: 44, rate: 0.078, spread: 0.6, reload: 2.1, ammo: 'ammo556', noise: 80, speed: 880, kick: 0.85, att: FULL }),
  scar: auto(3, 'FN SCAR', [6, 2], { modes: SEMI, damage: 78, mag: 20, rate: 0.1, spread: 0.58, reload: 2.4, ammo: 'ammo308', noise: 88, speed: 800, kick: 1.75, att: FULL }),
  g36: auto(3, 'G36', [6, 2], { damage: 44, rate: 0.082, spread: 0.6, reload: 2.3, ammo: 'ammo556', noise: 80, speed: 900, kick: 0.75, att: FULL }),
  hk416: auto(3, 'HK 416', [6, 2], { modes: ['auto', 'single'], damage: 45, rate: 0.072, spread: 0.55, reload: 2.1, ammo: 'ammo556', noise: 80, speed: 880, kick: 0.82, tough: 0.6, att: FULL }),
  fort221: auto(3, 'Форт-221', [5, 2], { damage: 44, rate: 0.08, spread: 0.62, reload: 2.7, ammo: 'ammo556', noise: 78, speed: 890, kick: 0.8, att: BULL }),
  aug: auto(3, 'Steyr AUG', [5, 2], { modes: ['auto', 'single'], damage: 44, rate: 0.085, spread: 0.52, reload: 2.7, ammo: 'ammo556', noise: 78, speed: 940, kick: 0.72, att: BULL }),
  mk18: auto(3, 'Mk.18', [5, 2], { modes: ['auto', 'single'], damage: 41, rate: 0.074, spread: 0.85, reload: 2, ammo: 'ammo556', noise: 86, speed: 780, kick: 1, att: FULL }),
  // ---------- кулемети ----------
  pkm: mg(3, 'ПКМ', [8, 3], { damage: 82, mag: 100, rate: 0.09, spread: 1, reload: 5.2, ammo: 'ammo762', speed: 825, kick: 1.45, att: FULL }),
  m240: mg(3, 'M240', [8, 3], { damage: 78, mag: 100, rate: 0.082, spread: 0.95, reload: 5.4, ammo: 'ammo308', speed: 850, kick: 1.4, att: FULL }),
  browning: mg(3, 'Browning M1919', [8, 3], { damage: 80, mag: 100, rate: 0.12, spread: 0.85, reload: 6, ammo: 'ammo308', speed: 850, kick: 1.35, tough: 0.5, att: FULL }),
  dp28: mg(2, 'ДП-28', [8, 3], { damage: 82, mag: 47, rate: 0.105, spread: 0.85, reload: 4, ammo: 'ammo762', speed: 840, kick: 1.35, att: ['muzzle', 'under', 'mag', 'stock'] }),
  mg4: mg(3, 'HK MG4', [7, 3], { damage: 45, mag: 100, rate: 0.074, spread: 0.85, reload: 4.6, ammo: 'ammo556', noise: 84, speed: 920, kick: 0.75, att: FULL }),
  bren: mg(2, 'Bren Mk2', [8, 2], { damage: 79, mag: 30, rate: 0.12, modes: ['auto', 'single'], spread: 0.6, reload: 3, ammo: 'ammo308', speed: 740, kick: 1.2, att: ['muzzle', 'under', 'mag', 'stock'] }),
  // ---------- гвинтівки ----------
  rifle: long(1, 'Гвинтівка Мосіна', [8, 2], { damage: 115, mag: 5, rate: 1.35, spread: 0.15, reload: 3, ammo: 'ammo762', speed: 850, kick: 3.6, load: 'bolt', att: ['optic', 'muzzle'] }),
  sks: long(1, 'СКС', [7, 2], { damage: 58, mag: 10, rate: 0.24, spread: 0.45, reload: 3, ammo: 'ammo39', noise: 84, speed: 735, kick: 1.7, load: 'bolt', self: true, att: ['optic', 'muzzle'] }),
  step: long(1, 'Важільний карабін «Степ»', [7, 2], { damage: 78, mag: 8, rate: 0.6, spread: 0.45, reload: 3.4, ammo: 'ammo357', noise: 76, speed: 540, kick: 2, load: 'shells', tough: 0.4, att: ['optic', 'stock'] }),
  svd: long(3, 'СВД', [8, 2], { damage: 92, mag: 10, rate: 0.32, spread: 0.18, reload: 2.7, ammo: 'ammo762', speed: 830, kick: 2.6, load: 'mag', att: FULL }),
  alligator: long(3, '«Алігатор»', [10, 3], { damage: 430, mag: 5, rate: 1.7, spread: 0.08, reload: 4.4, ammo: 'ammo145', noise: 140, speed: 980, kick: 7.2, far: 700, load: 'mag', att: FULL }),
  m416: long(3, 'M 416', [7, 2], { damage: 56, mag: 20, rate: 0.17, spread: 0.18, reload: 2.2, ammo: 'ammo556', noise: 82, speed: 930, kick: 1.05, load: 'mag', att: FULL }),
  berkut: long(3, 'Важка гвинтівка «Беркут» .50', [9, 3], { damage: 340, mag: 5, rate: 1.5, spread: 0.1, reload: 3.8, ammo: 'ammo127', noise: 130, speed: 900, kick: 6.2, far: 620, load: 'mag', att: FULL }),
  tur: long(3, 'Швидкострільна гвинтівка «Тур»', [7, 2], { damage: 82, mag: 20, rate: 0.15, spread: 0.24, reload: 2.6, ammo: 'ammo762', speed: 840, kick: 2, load: 'mag', att: FULL }),
  lynx: long(3, 'Швидкострільна гвинтівка «Рись»', [7, 2], { damage: 80, mag: 10, rate: 0.2, spread: 0.16, reload: 2.4, ammo: 'ammo308', speed: 860, kick: 1.9, load: 'mag', att: FULL }),
  m700: long(2, 'M700', [8, 2], { damage: 118, mag: 5, rate: 1.2, spread: 0.1, reload: 2.9, ammo: 'ammo308', speed: 860, kick: 3.3, load: 'bolt', att: ['optic', 'muzzle', 'under', 'stock'] }),
  m14: long(2, 'M14', [8, 2], { damage: 82, mag: 20, rate: 0.14, auto: true, modes: SEMI, spread: 0.35, reload: 2.6, ammo: 'ammo308', speed: 850, kick: 2.1, load: 'mag', att: ['optic', 'muzzle', 'under', 'mag'] }),
  // ---------- важке, арбалет ----------
  zhban: gun('heavy', 0, 'Гранатомет «Жбан»', [5, 2], { damage: 1, mag: 1, rate: 0.8, spread: 0.7, reload: 2.8, ammo: 'gren40', noise: 40, speed: 60, kick: 3.4, load: 'break', lob: 46, tough: 0.2, att: ['optic'] }),
  rpg: gun('heavy', 0, 'Ракетниця РПГ', [9, 2], { damage: 1, mag: 1, rate: 1.2, spread: 0.6, reload: 4.6, ammo: 'rocket', noise: 135, speed: 120, kick: 4.5, load: 'break', lob: 95, tough: 0.2, att: ['optic'] }),
  xbow: gun('bow', 2, 'Арбалет «Шершень»', [6, 3], { damage: 98, mag: 6, rate: 0.95, spread: 0.4, reload: 2.4, ammo: 'bolt', noise: 5, speed: 105, zero: 30, far: 160, kick: 0.7, load: 'mag', tough: 0.1, silent: true, att: ['optic', 'under', 'side', 'mag'] }),
  // ---------- ближній бій ----------
  shiv: melee(1, 'Заточка', 'knife', [2, 1], { damage: 28, rate: 0.4, range: 1.65, noise: 2, tire: 3, sharp: true, brittle: true, wear: 3 }),
  boneknife: melee(1, 'Кістяний ніж', 'knife', [2, 1], { damage: 27, rate: 0.44, range: 1.65, noise: 2, tire: 3, sharp: true, brittle: true, wear: 3 }),
  pipe: melee(1, 'Обрізок труби', 'two', [5, 1], { damage: 46, rate: 0.7, range: 2.15, noise: 9, tire: 6 }),
  bat: melee(2, 'Бита', 'two', [5, 1], { damage: 44, rate: 0.68, range: 2.2, noise: 6, tire: 6 }),
  crowbar: melee(2, 'Ломик', 'two', [5, 1], { damage: 52, rate: 0.68, range: 2.1, noise: 7, tire: 6, wear: 0.4 }),
  knife: melee(2, 'Ніж', 'knife', [2, 1], { damage: 38, rate: 0.46, range: 1.75, noise: 2, tire: 4, sharp: true }),
  armyknife: melee(3, 'Армійський ніж', 'knife', [2, 1], { damage: 50, rate: 0.4, range: 1.8, noise: 1, tire: 3, sharp: true, wear: 0.4 }),
  // інструменти: теж б'ють, але місце їм серед знарядь
  axe: tool('Сокира', 'two', [4, 2], { slots: ['melee', ...LONG], damage: 58, rate: 0.8, range: 2.15, noise: 8, tire: 7, sharp: true, chop: true }),
  sledge: tool('Кувалда', 'two', [6, 2], { slots: LONG, damage: 95, rate: 1.25, range: 2.2, noise: 14, tire: 14 }),
  hammer: tool('Молоток', 'one', [3, 1], { damage: 40, rate: 0.52, range: 1.75, noise: 6, tire: 4 }),
  wrench: tool('Розвідний ключ', 'one', [3, 1], { damage: 44, rate: 0.58, range: 1.75, noise: 7, tire: 5 }),
  pan: tool('Сковорідка', 'one', [4, 2], { damage: 38, rate: 0.62, range: 1.8, noise: 14, tire: 5, cook: true, cargo: [2, 2], only: ['food'] }),
  shovel: tool('Лопата', 'two', [7, 2], { slots: LONG, damage: 52, rate: 0.85, range: 2.5, noise: 8, tire: 7 }),
};
export const GUNS = Object.keys(WEAPONS).filter((k) => WEAPONS[k].mag), of = (...s) => GUNS.filter((g) => s.includes(WEAPONS[g].sort));

// ---------- набої ----------
/* round: чим стріляють; [назва, стос, колір коробки]. Кожен має ще бронебійні (…ap) й розривні (…he); для 12 калібру це куля й фугасна куля. */
export const CALIBERS = {
  ammo9: ['9×18', 50, '#9a8a5c'], ammo919: ['9×19', 50, '#7f7a62'], ammo25: ['7,62×25', 50, '#7d5a3c'], ammo45: ['.45 ACP', 40, '#75684e'], ammo10: ['10×25', 40, '#6a5f4a'], ammo57: ['5,7×28', 50, '#5b6666'], ammo357: ['.357', 30, '#86643c'], ammo50ae: ['.50 AE', 20, '#5f5348'], ammo12: ['12/70', 24, '#8f3c28'],
  ammo545: ['5,45×39', 60, '#5a6249'], ammo556: ['5,56×45', 60, '#4f5b45'], ammo39: ['7,62×39', 60, '#7a6a3a'], ammo308: ['7,62×51', 40, '#5d5f42'], ammo939: ['9×39', 40, '#4c545c'], ammo762: ['7,62×54', 30, '#6f6a45'], ammo127: ['12,7×99', 10, '#4d5238'], ammo145: ['14,5×114', 5, '#474b3a'],
};
/** Що вміє вид набоїв: dmg множник, armor яка частка броні ще діє, pierce крізь тонке, metal по металу. */
export const KINDS_OF_ROUND = {
  ap: { name: 'бронебійні', word: 'Бронебійні', dmg: 0.9, armor: 0.2, pierce: 1, metal: 1.8, speed: 1.05, kick: 1.06, about: 'Пробивають бронежилет, шолом і тонку перешкоду, але рана менша' },
  he: { name: 'розривні', word: 'Розривні', dmg: 1.38, armor: 1.7, pierce: 0, metal: 0.7, speed: 0.96, kick: 1.02, bleed: true, about: 'Рвуть незахищене тіло й лишають кровотечу, а об броню розбиваються' },
};
const SLUG = { ap: { name: 'Кулі 12/70', damage: 118 }, he: { name: 'Розривні кулі 12/70', damage: 150 } };
export const AMMO = {};
for (const [id, [cal, stack, hue]] of Object.entries(CALIBERS)) {
  const base = (AMMO[id] = { name: `Набої ${cal}`, kind: 'ammo', stack, size: [1, 1], round: 'ball', cal, hue, base: id });
  for (const k of ['ap', 'he']) AMMO[id + k] = { ...base, name: id === 'ammo12' ? SLUG[k].name : `Набої ${cal} ${KINDS_OF_ROUND[k].name}`, round: k, stack: Math.max(5, Math.round(stack / 2)), ...(id === 'ammo12' ? { slug: SLUG[k].damage } : {}) };
}
const FLARES = { sigred: ['червона', '#ff4a32'], siggreen: ['зелена', '#54ff6a'], sigyellow: ['жовта', '#ffd84a'], sigblue: ['синя', '#5a8cff'], sigwhite: ['біла', '#fff4dc'] };
for (const [id, [name, tint]] of Object.entries(FLARES)) AMMO[id] = { name: `Сигнальна ракета, ${name}`, kind: 'ammo', stack: 6, size: [1, 1], round: 'flare', base: 'sigred', blast: 'signal', tint };
Object.assign(AMMO, {
  gren40: { name: 'Постріли 40 мм', kind: 'ammo', stack: 4, size: [1, 1], blast: 'gren40', round: 'shell', base: 'gren40' }, gren40smoke: { name: 'Димові постріли 40 мм', kind: 'ammo', stack: 4, size: [1, 1], blast: 'shellsmoke', tint: '#d9dad4', round: 'shell', base: 'gren40' }, gren40fire: { name: 'Запалювальні постріли 40 мм', kind: 'ammo', stack: 4, size: [1, 1], blast: 'shellfire', round: 'shell', base: 'gren40' },
  shell23: { name: 'Снаряди 23 мм', kind: 'ammo', stack: 20, size: [2, 1], round: 'shell', base: 'shell23' },
  airrocket: { name: 'Некеровані ракети', kind: 'ammo', stack: 4, size: [4, 1], round: 'shell', base: 'airrocket' },
  rocket: { name: 'Ракета до РПГ', kind: 'ammo', stack: 1, size: [4, 1], blast: 'rocket', round: 'shell', base: 'rocket' },
  bolt: { name: 'Арбалетні стріли', kind: 'ammo', stack: 12, size: [1, 2], round: 'bolt', base: 'bolt' },
});
/** Усі види набоїв, що лізуть туди само: звичайні перші. */
export const varieties = (base) => Object.keys(AMMO).filter((k) => AMMO[k].base === base);

// ---------- магазини ----------
const M = {}, mag = (id, name, fits, ammo, cap, size, o = {}) => { M[id] = { name: `Магазин ${name} на ${cap}`, kind: 'mag', att: 'mag', fits, ammo, cap, size, ...o }; };
const SLOW = (reload) => ({ mod: { reload } }), S11 = [1, 1], S12 = [1, 2], S13 = [1, 3], S22 = [2, 2];
mag('magpm', 'ПМ', ['pistol'], 'ammo9', 8, S11); mag('extpm', 'ПМ', ['pistol'], 'ammo9', 12, S12); mag('magaps', 'АПС', ['aps'], 'ammo9', 20, S11); mag('extaps', 'АПС', ['aps'], 'ammo9', 30, S12); mag('magtt', 'ТТ', ['tt'], 'ammo25', 8, S11); mag('exttt', 'ТТ', ['tt'], 'ammo25', 14, S12);
mag('magdeagle', 'Desert Eagle', ['deagle'], 'ammo50ae', 7, S11); mag('extdeagle', 'Desert Eagle', ['deagle'], 'ammo50ae', 10, S12); mag('magglock', 'Glock 17', ['glock'], 'ammo919', 17, S11); mag('extglock', 'Glock 17', ['glock'], 'ammo919', 33, S12, SLOW(1.05)); mag('drumglock', 'Glock 17, барабан', ['glock'], 'ammo919', 50, S22, SLOW(1.25));
mag('magglock20', 'Glock 20', ['glock20'], 'ammo10', 15, S11); mag('extglock20', 'Glock 20', ['glock20'], 'ammo10', 30, S12, SLOW(1.05)); mag('magcolt', 'Colt', ['colt'], 'ammo45', 7, S11); mag('extcolt', 'Colt', ['colt'], 'ammo45', 14, S12); mag('magseven', 'Five-seveN', ['fiveseven'], 'ammo57', 20, S11); mag('extseven', 'Five-seveN', ['fiveseven'], 'ammo57', 30, S12);
mag('magtec', 'Tec-9', ['tec9'], 'ammo919', 20, S12); mag('exttec', 'Tec-9', ['tec9'], 'ammo919', 36, S12);
mag('magintegral', '«Інтеграла»', ['integral'], 'ammo919', 25, S12); mag('extintegral', '«Інтеграла»', ['integral'], 'ammo919', 40, S13, SLOW(1.08)); mag('magmp5', 'MP5', ['mp5'], 'ammo919', 30, S12); mag('extmp5', 'MP5', ['mp5'], 'ammo919', 40, S13, SLOW(1.08)); mag('drummp5', 'MP5, барабан', ['mp5'], 'ammo919', 75, S22, SLOW(1.3));
mag('magp90', 'P90', ['p90'], 'ammo57', 50, [3, 1]); mag('magvector', 'Vector', ['vector'], 'ammo45', 25, S12); mag('extvector', 'Vector', ['vector'], 'ammo45', 40, S13, SLOW(1.08)); mag('magmp40', 'MP40', ['mp40'], 'ammo919', 32, S12); mag('magthompson', 'Томпсона', ['thompson'], 'ammo45', 30, S12); mag('drumthompson', 'Томпсона, барабан', ['thompson'], 'ammo45', 50, S22, SLOW(1.3)); mag('magmac', 'MAC-10', ['mac10'], 'ammo919', 32, S12);
mag('magaa12', 'AA-12', ['aa12'], 'ammo12', 8, S12); mag('drumaa12', 'AA-12, барабан', ['aa12'], 'ammo12', 20, [3, 2], SLOW(1.25)); mag('magsaiga', 'Сайги', ['saiga'], 'ammo12', 8, S12); mag('drumsaiga', 'Сайги, барабан', ['saiga'], 'ammo12', 12, S22, SLOW(1.2));
mag('shortak', 'АК', ['ak', 'aksu', 'ak12'], 'ammo545', 20, S11, SLOW(0.92)); mag('magak', 'АК', ['ak', 'aksu', 'ak12'], 'ammo545', 30, S12); mag('bigmag', 'РПК', ['ak', 'aksu', 'ak12'], 'ammo545', 45, S13, SLOW(1.1)); mag('drumak', 'АК, барабан', ['ak', 'aksu', 'ak12'], 'ammo545', 75, S22, SLOW(1.35));
mag('magakm', 'АКМ', ['akm', 'ak47'], 'ammo39', 30, S12); mag('extakm', 'АКМ', ['akm', 'ak47'], 'ammo39', 40, S13, SLOW(1.1)); mag('drumakm', 'АКМ, барабан', ['akm', 'ak47'], 'ammo39', 75, S22, SLOW(1.35)); mag('magvss', 'ВСС', ['vss'], 'ammo939', 10, S11); mag('extvss', 'ВСС', ['vss'], 'ammo939', 20, S12);
const NATO = ['m4', 'hk416', 'mk18', 'm416', 'fort221'];
mag('dmr556', '5,56', [...NATO.slice(3), ...NATO.slice(0, 3)], 'ammo556', 20, S11, SLOW(0.92)); mag('mag556', '5,56', NATO, 'ammo556', 30, S12); mag('ext556', '5,56', NATO, 'ammo556', 40, S13, SLOW(1.1)); mag('drum556', '5,56, барабан', NATO, 'ammo556', 60, S22, SLOW(1.3)); mag('magg36', 'G36', ['g36'], 'ammo556', 30, S12); mag('drumg36', 'G36, барабан', ['g36'], 'ammo556', 100, [3, 2], SLOW(1.4)); mag('magaug', 'AUG', ['aug'], 'ammo556', 30, S12); mag('extaug', 'AUG', ['aug'], 'ammo556', 42, S13, SLOW(1.1));
mag('magscar', 'SCAR', ['scar', 'lynx'], 'ammo308', 20, S12); mag('maglynx', '«Рисі»', ['lynx', 'scar'], 'ammo308', 10, S11, SLOW(0.92)); mag('magm14', 'M14', ['m14'], 'ammo308', 20, S12); mag('shortm14', 'M14', ['m14'], 'ammo308', 10, S11, SLOW(0.92));
mag('boxpkm', 'ПКМ, короб', ['pkm'], 'ammo762', 100, S22); mag('bigboxpkm', 'ПКМ, великий короб', ['pkm'], 'ammo762', 200, [3, 3], SLOW(1.15)); mag('boxm240', 'M240, короб', ['m240'], 'ammo308', 100, S22); mag('boxbrowning', 'Browning, короб', ['browning'], 'ammo308', 100, S22); mag('pandp', 'ДП-28, диск', ['dp28'], 'ammo762', 47, [3, 3]); mag('boxmg4', 'MG4, короб', ['mg4'], 'ammo556', 100, S22); mag('bigboxmg4', 'MG4, великий короб', ['mg4'], 'ammo556', 200, [3, 2], SLOW(1.15)); mag('magbren', 'Bren', ['bren'], 'ammo308', 30, S12);
mag('magsvd', 'СВД', ['svd', 'tur'], 'ammo762', 10, S11); mag('magtur', '«Тура»', ['tur', 'svd'], 'ammo762', 20, S12); mag('magalligator', '«Алігатора»', ['alligator'], 'ammo145', 5, S22); mag('magberkut', '«Беркута»', ['berkut'], 'ammo127', 5, S22); mag('extberkut', '«Беркута»', ['berkut'], 'ammo127', 10, [2, 3], SLOW(1.15));
mag('magxbow', 'арбалета', ['xbow'], 'bolt', 6, S22);
export const MAGS = M;

// ---------- модулі ----------
const has = (slot, l = GUNS) => l.filter((g) => WEAPONS[g].att?.includes(slot)), no = (l, ...x) => l.filter((g) => !x.includes(g));
const PISTOLS = of('pistol'), SMGS = of('smg'), SHOTS = of('shotgun'), RIFLES = of('rifle'), ASSAULT = of('assault'), MGS = of('mg'), HUGE = ['alligator', 'berkut'], QUIET = [...PISTOLS, ...SMGS, ...ASSAULT, ...no(RIFLES, ...HUGE), 'saiga'];
const FAR = [...ASSAULT, ...MGS, ...RIFLES, 'xbow', 'rpg'], BELLY = no(has('under'), ...PISTOLS, 'shotgun', 'sawnoff', 'mossberg', 'pump'), mod = (name, att, fits, size, m, o = {}) => ({ name, kind: 'att', att, fits, size, mod: m, ...o });
const LITE = [...new Set([...has('under'), ...has('side')])], beam = (lvl, power, range, angle, tint, life) => ({ lvl, power, range, angle, tint, life });
export const MODS = {
  // дуло
  silencer: mod('Глушник', 'muzzle', has('muzzle', QUIET), [3, 1], { noise: 0.2, damage: 0.93, kick: 0.9 }, { hush: true }),
  tacsil: mod('Глушник «Тиша»', 'muzzle', has('muzzle', QUIET), [3, 1], { noise: 0.14, kick: 0.84, spread: 0.96 }, { hush: true }),
  bottlesil: mod('Глушник із пляшки', 'muzzle', has('muzzle', [...PISTOLS, ...SMGS]), [2, 1], { noise: 0.35, damage: 0.95, spread: 1.15 }, { hush: true, life: 25 }),
  pipesil: mod('Глушник із труби', 'muzzle', has('muzzle', no(QUIET, 'saiga')), [3, 1], { noise: 0.28, damage: 0.9, spread: 1.08 }, { hush: true, life: 140 }),
  flashhider: mod('Полум\'ягасник', 'muzzle', has('muzzle'), [1, 1], { spread: 0.95, kick: 0.95 }, { dim: true }),
  comp: mod('Компенсатор', 'muzzle', has('muzzle'), [1, 1], { kick: 0.7, spread: 0.94, noise: 1.04 }),
  brake: mod('Дульне гальмо', 'muzzle', has('muzzle', no(GUNS, ...PISTOLS, ...SHOTS)), [1, 1], { kick: 0.62, noise: 1.1 }),
  choke: mod('Чок', 'muzzle', has('muzzle', SHOTS), [1, 1], { spread: 0.62 }),
  // приціли
  reddot: mod('Коліматор', 'optic', no(has('optic'), 'rpg'), [2, 1], { spread: 0.8, zoom: 1.35 }), reflex: mod('Відкритий коліматор', 'optic', no(has('optic'), 'rpg'), [1, 1], { spread: 0.78, zoom: 1.25 }), holo: mod('Голографічний приціл', 'optic', no(has('optic'), 'rpg', ...PISTOLS), [2, 1], { spread: 0.72, zoom: 1.6 }),
  scope: mod('Приціл ПСО 4×', 'optic', has('optic', FAR), [3, 1], { spread: 0.45, zoom: 4 }), lpvo: mod('Приціл «Око» 5×', 'optic', no(has('optic', FAR), 'rpg'), [3, 1], { spread: 0.42, zoom: 5 }), longscope: mod('Приціл «Далекозір» 8×', 'optic', no(has('optic', [...RIFLES, 'vss', 'scar', 'xbow']), 'step'), [3, 1], { spread: 0.34, zoom: 8 }),
  nightscope: mod('Нічний приціл 4×', 'optic', no(has('optic', FAR), 'rpg'), [3, 2], { spread: 0.48, zoom: 4 }, { sees: 'night' }), thermoscope: mod('Тепловізійний приціл 4×', 'optic', no(has('optic', FAR), 'rpg'), [3, 2], { spread: 0.48, zoom: 4 }, { sees: 'heat' }),
  // під цівкою
  grip: mod('Передня ручка', 'under', BELLY, [1, 2], { kick: 0.75, spread: 0.85 }), anglegrip: mod('Похила ручка', 'under', BELLY, [1, 1], { spread: 0.76, kick: 0.86 }), bipod: mod('Сошки', 'under', has('under', [...MGS, ...RIFLES, ...ASSAULT]), [2, 1], { kick: 0.62, spread: 0.78 }),
  ubgl: mod('Підствольний гранатомет', 'under', has('under', ASSAULT).filter((g) => WEAPONS[g].cls === 3), [3, 2], { spread: 1.05 }, { second: 'gl', gun: { damage: 1, mag: 1, rate: 0.7, spread: 0.8, reload: 2.4, ammo: 'gren40', noise: 40, speed: 60, kick: 3, lob: 42 } }),
  ubshot: mod('Підствольний дробовик', 'under', has('under', ASSAULT).filter((g) => WEAPONS[g].cls === 3), [3, 2], { spread: 1.05 }, { second: 'shot', gun: { damage: 14, pellets: 9, mag: 3, rate: 0.75, spread: 4.6, fixedSpread: true, reload: 3, ammo: 'ammo12', noise: 76, kick: 3.6 } }),
  // світло й лазер: знизу або збоку
  gunlight: mod('Ліхтар на зброю', 'under', LITE, [1, 1], {}, { light: true, beam: beam(2, 30, 70, 0.5, '#fff4de', 1800) }), gunlight2: mod('Тактичний ліхтар', 'under', LITE, [2, 1], {}, { light: true, beam: beam(3, 58, 110, 0.44, '#f1f6ff', 1500) }), laser: mod('Лазерний вказівник (ЛЦВ)', 'under', LITE, [1, 1], { spread: 0.78 }),
  // приклад, руків'я, трубка
  stock: mod('Тактичний приклад', 'stock', has('stock'), [3, 2], { kick: 0.78, spread: 0.85 }), stockfold: mod('Складаний приклад', 'stock', has('stock'), [2, 2], { kick: 0.86, spread: 0.9 }), stocksniper: mod('Снайперський приклад', 'stock', no(has('stock'), ...PISTOLS, ...SMGS), [3, 2], { kick: 0.68, spread: 0.72 }),
  gripergo: mod('Анатомічне руків\'я', 'gripm', has('gripm'), [1, 1], { spread: 0.86, kick: 0.92 }), griprub: mod('Гумове руків\'я', 'gripm', has('gripm'), [1, 1], { kick: 0.82 }),
  tubeext: mod('Подовжувач трубки', 'tube', has('tube'), [3, 1], { more: 2 }), tubelong: mod('Довгий подовжувач трубки', 'tube', has('tube'), [4, 1], { more: 4, spread: 1.05 }),
};
/** Що стає збоку на цівку: світло й лазер. */
export const SIDE = ['gunlight', 'gunlight2', 'laser'];
/** Другий ствол під цівкою: { it, d } або null. */
export const second = (gun, items) => { const u = gun?.att?.under; return u && items[u.item].second ? { it: u, d: items[u.item] } : null; };

// ---------- гранати ----------
const thrown = (name, blast, o = {}) => ({ name, kind: 'throw', stack: 2, size: [1, 1], blast, ...o });
export const SMOKES = { smokecan: ['біла', '#d9dad4'], smokered: ['червона', '#d8483a'], smokegreen: ['зелена', '#4fae58'], smokeyellow: ['жовта', '#e0bd3c'], smokeblue: ['синя', '#4a78cc'], smokeviolet: ['фіолетова', '#8d58c0'], smokeblack: ['чорна', '#3a3b3d'] };
export const GRENADES = {
  petard: thrown('Петарди', 'petard', { stack: 6, flame: true }), molotov: thrown('Пляшка з вогнем', 'molotov', { flame: true }),
  grenade: thrown('Осколкова граната Ф-1', 'grenade'), rgd: thrown('Осколкова граната РГД-5', 'rgd'), flashbang: thrown('Світлошумова граната', 'flashbang'), firebomb: thrown('Запалювальна граната', 'firebomb'),
  ...Object.fromEntries(Object.entries(SMOKES).map(([k, [name, tint]]) => [k, thrown(`Димова граната, ${name}`, 'smokecan', { tint })])),
};
export const ARMORY = { ...WEAPONS, ...MODS, ...MAGS, ...AMMO, ...GRENADES };

// ---------- старі збереження ----------
/** Зброя, якої більше немає → чим її замінено. null: просто зникає. */
export const GONE = {
  machete: 'armyknife', fork: 'shovel', cleaver: 'knife', sickle: 'knife', baton: 'bat', kukri: 'armyknife', saber: 'armyknife', club: 'bat', nailbat: 'bat', sawclub: 'axe', flint: 'shiv', stoneaxe: 'axe', spear: 'pipe', tomahawk: 'axe', fireaxe: 'axe', dagger: 'armyknife', longblade: 'armyknife', springsword: 'crowbar', rebarclub: 'sledge', chainclub: 'bat', discaxe: 'axe', glaive: 'shovel', shocker: 'bat',
  cobalt: 'hawk', hetman: 'hawk', stryzh: 'glock20', uzi: 'mac10', ppsh: 'thompson', osa: 'integral', shershen: 'p90', mosincut: 'rifle', yastrub: 'fort221', hrab: 'mg4', dosh: 'pkm', buria: 'aa12', pipegun: 'sawnoff', pipeshot: 'shotgun', mlyn: 'win1200', quad: 'sawnoff', pipecarb: 'sks', borz: 'tec9', nailgun: 'pistol', crossbow: 'xbow', bow: 'xbow',
  konst: 'ak12', konst545: 'ak12', konst39: 'ak47', konst762: 'tur', konst939: 'vss', konst12: 'saiga', kit545: 'magak', kit39: 'magakm', kit762: 'magsvd', kit939: 'magvss', kit12: 'magsaiga', barshort: 'flashhider', barmid: 'comp', barlong: 'brake', barheavy: 'brake', guardshort: 'anglegrip', guardlight: 'grip', guardlong: 'bipod', gripmold: 'griprub', gripwood: 'griprub', stockwire: 'stockfold',
  drumppsh: 'drumthompson', maguzi: 'magmac', magborz: 'magtec', boxdosh: 'boxpkm', maghrab: 'boxmg4', drumhrab: 'drumak', magosa: 'magintegral', magshershen: 'magp90', magstryzh: 'magglock20', drumburia: 'drumaa12', nailmag: 'magpm', dowels: 'nails',
};

// ---------- лут ----------
/* Зброя: вага в кожному місці. Магазини й набої йдуть слідом за нею самі. */
const WHERE = {
  military: { pistol: 3, tt: 2.4, aps: 1.6, glock: 1.4, glock20: 0.8, colt: 1, fiveseven: 0.6, deagle: 0.4, flaregun: 1.4, integral: 1.2, mp5: 3, p90: 0.7, vector: 0.6, mp40: 0.6, thompson: 0.5, mac10: 0.7, pump: 1.8, mossberg: 1.4, m1014: 0.8, spas: 0.6, striker: 0.35, saiga: 1.1, aa12: 0.3, aksu: 5, ak: 5.5, ak47: 2, ak12: 1.2, akm: 2.4, vss: 0.5, m4: 1.4, scar: 0.5, g36: 0.8, hk416: 0.6, fort221: 0.9, aug: 0.7, mk18: 0.8, pkm: 0.4, m240: 0.25, browning: 0.2, dp28: 0.4, mg4: 0.3, bren: 0.3, sks: 2, svd: 1.8, m416: 0.5, tur: 0.45, lynx: 0.4, m700: 0.7, m14: 0.7, berkut: 0.15, alligator: 0.1, zhban: 0.3, rpg: 0.2, xbow: 0.4 },
  soldier: { pistol: 1.6, aps: 0.6, aksu: 0.6, ak: 0.4, akm: 0.35, m4: 0.15, integral: 0.2, flaregun: 0.5 }, home: { pistol: 3.4, tt: 1.2, hawk: 0.7, shotgun: 1.3, win1200: 0.3, glock: 0.5, colt: 0.3, step: 0.2, tec9: 0.4 }, desk: { pistol: 1, hawk: 0.2 }, farm: { shotgun: 5.5, sawnoff: 1.8, rifle: 2.6, sks: 0.7, pump: 1, win1200: 1.4, step: 1.2, mossberg: 0.5, hawk: 0.5, flaregun: 0.8 },
  pockets: { pistol: 0.7, tec9: 0.2, hawk: 0.1 }, hunter: { sawnoff: 0.8, step: 0.5, flaregun: 1, xbow: 0.35, m700: 0.15 },
};
const AMMO_WHERE = {
  military: { ammo545: [14, 15, 40], ammo556: [8, 12, 34], ammo39: [11, 10, 30], ammo308: [5, 6, 18], ammo762: [7, 5, 14], ammo9: [6, 10, 26], ammo919: [7, 10, 28], ammo25: [4, 10, 25], ammo45: [4, 8, 22], ammo57: [2.4, 8, 24], ammo10: [2, 6, 18], ammo50ae: [0.7, 3, 9], ammo12: [5, 4, 10], ammo939: [3, 6, 16], ammo127: [0.8, 2, 5], ammo145: [0.5, 1, 3], gren40: [1.1, 1, 2], gren40smoke: [0.7, 1, 2], gren40fire: [0.4, 1, 1], shell23: [0.9, 6, 20], rocket: [0.4, 1, 1], airrocket: [0.5, 1, 3], sigred: [1, 1, 3], siggreen: [0.7, 1, 3], sigyellow: [0.5, 1, 2], sigblue: [0.4, 1, 2], sigwhite: [0.7, 1, 3], bolt: [0.8, 2, 6] },
  soldier: { ammo545: [15, 6, 24], ammo39: [8, 6, 20], ammo556: [5, 6, 20], ammo9: [4, 4, 12], ammo919: [4, 5, 14], ammo762: [4, 3, 8], ammo25: [2, 6, 14], ammo939: [1.6, 4, 10], ammo308: [2, 4, 10], gren40: [0.4, 1, 1], ammo127: [0.2, 1, 3], sigred: [0.6, 1, 2] },
  home: { ammo9: [7, 6, 16], ammo12: [4, 2, 6], ammo25: [2, 6, 14], ammo357: [1.2, 3, 10], ammo919: [2, 5, 15], ammo45: [0.8, 4, 10] }, desk: { ammo9: [5, 4, 12], ammo357: [0.6, 2, 6] }, farm: { ammo12: [11, 3, 8], ammo762: [6, 4, 8], ammo39: [3, 4, 14], ammo357: [2.4, 4, 12], bolt: [2, 2, 5], sigred: [0.8, 1, 2] },
  pockets: { ammo9: [7, 2, 9], ammo12: [3, 1, 4], ammo919: [2, 3, 9], ammo357: [0.6, 1, 6] }, hunter: { ammo12: [14, 2, 7], ammo762: [7, 2, 6], ammo39: [5, 3, 9], ammo357: [2, 3, 9], ammo308: [2, 2, 6], bolt: [4, 1, 5], sigred: [1.4, 1, 2], siggreen: [1, 1, 2] }, worker: { ammo9: [3, 2, 8] },
};
const EXTRA = {
  military: { silencer: 2.6, tacsil: 0.6, flashhider: 2, comp: 2, brake: 2.4, choke: 0.8, reddot: 2.6, reflex: 1.4, holo: 2.2, scope: 2.4, lpvo: 0.9, longscope: 1.2, nightscope: 0.45, thermoscope: 0.2, grip: 3, anglegrip: 1.8, bipod: 1.6, ubgl: 0.35, ubshot: 0.35, gunlight: 3, gunlight2: 1.6, laser: 2.6, stock: 2.6, stockfold: 1.6, stocksniper: 1, gripergo: 1.4, griprub: 1.6, tubeext: 1, tubelong: 0.6, armyknife: 3, shovel: 2.6, grenade: 2.4, rgd: 2.4, flashbang: 1.6, firebomb: 0.9, smokecan: 2, smokered: 0.7, smokegreen: 0.7, smokeyellow: 0.6, smokeblue: 0.5, smokeviolet: 0.4, smokeblack: 0.4 },
  soldier: { armyknife: 1.6, reddot: 0.4, reflex: 0.2, holo: 0.3, gunlight: 0.9, laser: 0.5, flashhider: 0.6, comp: 0.4, anglegrip: 0.4, bipod: 0.3, griprub: 0.4, grenade: 0.8, rgd: 1, flashbang: 0.6, smokecan: 1.4, smokered: 0.4, smokegreen: 0.4, smokeyellow: 0.3 }, home: { knife: 5, bat: 4, pan: 5, hammer: 4 }, shop: { petard: 2.4 },
  farm: { axe: 9, shovel: 6, hammer: 4, sledge: 2.5, knife: 5, scope: 0.8, choke: 0.7, tubeext: 0.5 }, garage: { crowbar: 9, hammer: 8, sledge: 4, wrench: 8, pipe: 7, bat: 5, gunlight: 2 }, pockets: { knife: 2, shiv: 1, petard: 1 }, hunter: { knife: 6, armyknife: 0.8, longscope: 0.5, scope: 0.6, petard: 2, choke: 1 }, worker: { hammer: 5, crowbar: 1.5, wrench: 5 }, kitchen: { knife: 6, pan: 6 }, desk: { gunlight: 1 },
};
export const ARMORY_LOOT = {};
for (const t of new Set([...Object.keys(WHERE), ...Object.keys(AMMO_WHERE), ...Object.keys(EXTRA)])) {
  const rows = [], W = WHERE[t] ?? {}; for (const [g, w] of Object.entries(W)) rows.push([g, w, 1, 1]);
  for (const [m, d] of Object.entries(MAGS)) { const native = d.fits[0], w = d.fits.reduce((s, g) => s + (W[g] ?? 0), 0); if (w) rows.push([m, Math.round(w * (d.cap > WEAPONS[native].mag * 1.6 ? 0.18 : d.cap > WEAPONS[native].mag ? 0.4 : 0.95) * 100) / 100, 1, 1]); }
  for (const [a, [w, lo, hi]] of Object.entries(AMMO_WHERE[t] ?? {})) { rows.push([a, w, lo, hi]); if (CALIBERS[a]) for (const [k, q] of [['ap', 0.14], ['he', 0.1]]) rows.push([a + k, Math.round(w * q * 100) / 100, Math.max(1, Math.round(lo / 2)), Math.max(1, Math.round(hi / 2))]); }
  for (const [e, w] of Object.entries(EXTRA[t] ?? {})) rows.push([e, w, 1, e === 'petard' ? 3 : 1]); ARMORY_LOOT[t] = t === 'military' ? rows.map(([i, w, a, b]) => [i, Math.round(w * 75) / 100, a, b]) : rows;
}

// ---------- ремесло: саморобної вогнепальної зброї немає, є холодна, набої, гранати й обвіс ----------
const WORK = { tool: 'toolbox' }, LAB = { tool: 'toolbox', bench: 'gun' };
export const ARMORY_RECIPES = {
  gren40: R('ammo', 'Постріл 40 мм', { tin: 1, powder: 3, nails: 6 }, ['gren40', 1], 6, 'До «Жбана» й підствольного гранатомета', LAB), ammo127: R('ammo', 'Набої 12,7×99', { scrap: 2, powder: 4 }, ['ammo127', 2], 7, 'Два важкі набої до «Беркута»', LAB), rocket: R('ammo', 'Ракета до РПГ', { tin: 2, powder: 6, scrap: 2, wire: 1 }, ['rocket', 1], 12, 'Важка, летить рівно, рве все навколо', LAB),
  airrocket: R('ammo', 'Некеровані ракети', { pipe: 1, tin: 1, powder: 5, scrap: 2 }, ['airrocket', 2], 12, 'Для блоків гелікоптера «Ґедзь»', LAB),
  slug12: R('ammo', 'Кулі 12/70', { ammo12: 4, scrap: 1 }, ['ammo12ap', 4], 5, 'Замість шроту одна куля: далі й крізь броню', LAB), sigred: R('ammo', 'Сигнальна ракета', { powder: 1, tin: 1, paper: 1 }, ['sigred', 1], 4, 'Червоний вогонь у небі, видно за кілометр', { tool: 'knife' }),
  smokecan: R('ammo', 'Димова граната', { tin: 1, powder: 1, sugar: 1 }, ['smokecan', 1], 5, 'T: кинути. За димом тебе не видно', { tool: 'pliers' }), rgd: R('ammo', 'Осколкова граната', { tin: 1, powder: 3, nails: 8, spring: 1 }, ['rgd', 1], 7, 'Кидай із-за рогу', LAB), firebomb: R('ammo', 'Запалювальна граната', { tin: 1, powder: 2, fat: 2, spring: 1 }, ['firebomb', 1], 7, 'Горить довше й ширше за пляшку', LAB),
  tacsil: R('gun', 'Глушник «Тиша»', { pipesil: 1, scrap: 4, rubber: 1 }, ['tacsil', 1], 12, 'Довговічний і тихіший за всі', LAB), bipod: R('gun', 'Сошки', { scrap: 3, spring: 2 }, ['bipod', 1], 7, 'Черга лягає купчасто', LAB), flashhider: R('gun', 'Полум\'ягасник', { scrap: 2 }, ['flashhider', 1], 6, 'Ховає спалах пострілу', LAB), choke: R('gun', 'Чок', { scrap: 2 }, ['choke', 1], 6, 'Шріт летить купчастіше', LAB),
  tubeext: R('gun', 'Подовжувач трубки', { pipe: 1, spring: 1 }, ['tubeext', 1], 7, 'Ще два набої в дробовик', LAB), griprub: R('gun', 'Гумове руків\'я', { rubber: 2, glue: 1 }, ['griprub', 1], 5, 'М\'якша віддача', { tool: 'knife' }), stockfold: R('gun', 'Складаний приклад', { scrap: 3, plastic: 2, spring: 1 }, ['stockfold', 1], 8, 'Для бою зблизька', LAB), stocksniper: R('gun', 'Снайперський приклад', { board: 3, rubber: 1, scrap: 1 }, ['stocksniper', 1], 9, 'Зі щокою й гумовим потиличником', LAB),
};

// ---------- ціни ----------
const VALUE = {
  pistol: 900, hawk: 1700, deagle: 3600, tt: 1000, aps: 1900, glock: 1700, glock20: 2300, colt: 2100, fiveseven: 3000, tec9: 1100, flaregun: 260, integral: 2600, mp5: 3400, p90: 5600, vector: 5400, mp40: 2300, thompson: 2700, mac10: 1900, win1200: 2000, mossberg: 2700, m1014: 3700, pump: 2600, spas: 4800, striker: 5600, saiga: 4200, aa12: 7600, sawnoff: 1000, shotgun: 1500,
  aksu: 3600, ak: 4400, ak47: 4900, ak12: 6200, akm: 5200, vss: 8200, m4: 6000, scar: 8600, g36: 6200, hk416: 7600, fort221: 6600, aug: 6800, mk18: 5600, pkm: 9800, m240: 11000, browning: 9200, dp28: 6200, mg4: 8800, bren: 6600, rifle: 4000, sks: 3400, step: 2600, svd: 7600, alligator: 19000, m416: 6200, berkut: 14500, tur: 7200, lynx: 7600, m700: 4800, m14: 5600, zhban: 6200, rpg: 8800, xbow: 2400,
  silencer: 1500, tacsil: 2300, bottlesil: 60, pipesil: 260, flashhider: 260, comp: 480, brake: 420, choke: 340, reddot: 700, reflex: 820, holo: 1100, scope: 1200, lpvo: 2100, longscope: 1900, nightscope: 5200, thermoscope: 9800, grip: 380, anglegrip: 420, bipod: 520, ubgl: 3800, ubshot: 2600, gunlight: 260, gunlight2: 620, laser: 520, stock: 560, stockfold: 480, stocksniper: 820, gripergo: 340, griprub: 160, tubeext: 280, tubelong: 460,
  gren40: 260, gren40smoke: 180, gren40fire: 320, shell23: 55, rocket: 900, airrocket: 340, bolt: 9, grenade: 420, rgd: 360, flashbang: 420, firebomb: 460, petard: 35, molotov: 90, armyknife: 420, knife: 90, bat: 60,
};
const PER_ROUND = { ammo9: 3, ammo919: 4, ammo25: 4, ammo45: 5, ammo10: 6, ammo57: 7, ammo357: 7, ammo50ae: 12, ammo12: 7, ammo545: 5, ammo556: 6, ammo39: 6, ammo308: 10, ammo939: 10, ammo762: 9, ammo127: 45, ammo145: 80 };
export const ARMORY_PRICE = {
  ...VALUE, ...Object.fromEntries(Object.entries(PER_ROUND).flatMap(([k, v]) => [[k, v], [`${k}ap`, Math.round(v * 2.2)], [`${k}he`, Math.round(v * 2)]])), ...Object.fromEntries(Object.keys(FLARES).map((k) => [k, 40])), ...Object.fromEntries(Object.keys(SMOKES).map((k) => [k, 160])),
  ...Object.fromEntries(Object.entries(MAGS).map(([k, d]) => [k, Math.round((40 + d.cap * 3 + (d.cap >= 50 ? 160 : 0) + (VALUE[d.fits[0]] ?? 300) * 0.03) / 10) * 10])),
};
