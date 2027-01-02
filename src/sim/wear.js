import { TUNE } from './config.js';
/*
 * Гардероб: увесь одяг, спорядження й модулі до них.
 * tier: 0 цивільне, 1..3 клас тактичного. Клас каже, скільки гнізд у att (SLOTS, перевіряє тест) і скільки броні; у цивільного модулів немає, крім рюкзаків. Модуль стоїть лише там, де йому місце: рація на жилеті, піхви на поясі, жилеті й берцях. armor: частка удару, яку тримає ціла річ; hp: скільки шкоди витримає, доки не порветься;
 * warm: градуси; dry: частка дощу, яку не пускає; quiet: множник кроків; hide: наскільки гірше тебе видно (мінус: краще); air: захист від отрути;
 * seal: наскільки не пускає пил (без нього рахується з dry); lead: яку частку променів спиняє; fit: як щільно сидить маска; hot: яку частку пилу затримує фільтр (life: на скільки секунд його стане);
 * set: частини одного костюма, разом герметичніші; breath: як дихається; slow: на скільки сповільнює; hard: броня, лагодиться ремкомплектом, решта голкою. from: де трапляється { група: вага }.
 */
const W = (name, slot, tier, size, o) => ({ name, kind: 'wear', tier, size, slots: [slot], armor: 0, warm: 0, hp: 60, ...o });
const P = (n) => Array.from({ length: n }, (_, i) => `pouch${i + 1}`), B = (n) => Array.from({ length: n }, (_, i) => `bag${i + 1}`); // B: навісні сумки, їх більше на вищому рівні

export const WEARABLES = {
  // ---------- голова ----------
  beanie: W('В\'язана шапка', 'head', 0, [2, 1], { armor: 0.01, warm: 3, hp: 30, cloth: true, from: { civ: 4, work: 3, hunt: 3 } }),
  cap: W('Кепка', 'head', 0, [2, 1], { armor: 0.01, warm: 0.5, hp: 25, cloth: true, from: { civ: 5, work: 4, hunt: 5 } }),
  bandana: W('Бандана', 'head', 0, [1, 1], { armor: 0.005, warm: 0.5, hp: 20, cloth: true, from: { civ: 3, work: 1 } }),
  panama: W('Панамка', 'head', 0, [2, 1], { armor: 0.01, warm: 0.5, dry: 0.4, hide: 0.03, hp: 35, cloth: true, from: { hunt: 5, mil: 3 } }),
  ushanka: W('Вушанка', 'head', 0, [2, 2], { armor: 0.03, warm: 6, dry: 0.3, hp: 55, cloth: true,from: { hunt: 4, civ: 2, mil: 2 } }),
  beret: W('Берет десантника', 'head', 0, [2, 1], { armor: 0.01, warm: 1.5, hp: 35, cloth: true,from: { mil: 3 } }),
  hardhat: W('Будівельна каска', 'head', 0, [2, 2], { armor: 0.08, hp: 90, hard: true, dry: 0.6,from: { work: 7 } }),
  motohelmet: W('Мотоциклетний шолом', 'head', 0, [2, 2], { armor: 0.13, warm: 2, hp: 120, hard: true, dry: 1,from: { civ: 2, work: 2 } }),
  tankhelmet: W('Танковий шоломофон', 'head', 1, [2, 2], { armor: 0.07, warm: 4, hp: 80, dry: 0.4,from: { mil: 3 }, att: ['lamp', 'ears'] }),
  helmet: W('Сталевий шолом', 'head', 1, [2, 2], { armor: 0.14, warm: 0.5, hp: 160, hard: true, dry: 0.7,from: { mil: 6 }, att: ['cover', 'lamp'] }),
  kevlar: W('Кевларовий шолом', 'head', 2, [2, 2], { armor: 0.18, warm: 1, hp: 210, hard: true, dry: 0.7,from: { mil: 3, tac: 5 }, att: ['nv', 'cover', 'lamp', 'ears'] }),
  highcut: W('Полегшений шолом «Стриж»', 'head', 2, [2, 2], { armor: 0.16, warm: 0.5, hp: 190, hard: true, dry: 0.5, quiet: 0.98, att: ['nv', 'cover', 'lamp', 'ears'], from: { tac: 3, mil: 1 } }),
  opscore: W('Тактичний шолом', 'head', 3, [2, 2], { armor: 0.23, warm: 1, hp: 240, hard: true, dry: 0.6,from: { tac: 4 }, att: ['nv', 'lamp', 'visor', 'ears', 'cover', 'patch'] }),
  altyn: W('Шолом «Алтин»', 'head', 3, [2, 2], { armor: 0.27, warm: 2, hp: 330, hard: true, dry: 1, slow: 0.03,from: { tac: 1.5 }, att: ['nv', 'lamp', 'visor', 'ears', 'cover', 'patch'] }),
  bandlamp: W('Налобний ліхтарик на ремінці', 'head', 0, [1, 1], { hp: 30, light: true, beam: { lvl: 1, power: 17, range: 42, angle: 0.68, tint: '#fff0d0', life: 2400 }, from: { hunt: 3, work: 3, civ: 1.5 } }),
  strawhat: W('Солом\'яний бриль', 'head', 0, [2, 2], { armor: 0.005, dry: 0.3, hp: 20, cloth: true, from: { civ: 2, hunt: 3 } }),
  hunthat: W('Мисливський капелюх', 'head', 0, [2, 2], { armor: 0.02, warm: 1.5, dry: 0.6, hide: 0.03, hp: 45, cloth: true,from: { hunt: 5 } }),
  taccap: W('Камуфляжна кепка', 'head', 0, [2, 1], { armor: 0.02, warm: 0.5, hide: 0.02, hp: 45, cloth: true,from: { mil: 2, tac: 3 } }),
  firehelmet: W('Шолом пожежника', 'head', 0, [2, 2], { armor: 0.13, warm: 1, hp: 190, hard: true, dry: 0.9, hide: -0.04,from: { work: 2, med: 1 } }),
  chemhood: W('Гумовий каптур', 'head', 0, [2, 1], { armor: 0.01, warm: 1.5, dry: 1, air: 0.05, seal: 0.9, hide: -0.04, hp: 45, from: { med: 3, mil: 2 } }),
  sfera: W('Шолом «Сфера»', 'head', 2, [2, 2], { armor: 0.2, warm: 1, hp: 230, hard: true, dry: 0.7, slow: 0.015,from: { mil: 2, tac: 2 }, att: ['visor', 'cover', 'lamp', 'ears'] }),
  // ---------- обличчя ----------
  mask: W('Балаклава', 'face', 0, [1, 1], { armor: 0.01, warm: 1.5, hide: 0.02, hp: 25, cloth: true, from: { civ: 2, mil: 4, hunt: 2 } }),
  scarf: W('В\'язаний шарф', 'face', 0, [2, 1], { armor: 0.01, warm: 3, hp: 30, cloth: true, from: { civ: 4, hunt: 2 } }),
  shemagh: W('Арафатка', 'face', 0, [1, 1], { armor: 0.01, warm: 2, hide: 0.03, air: 0.1, hp: 30, cloth: true, from: { mil: 3, hunt: 2 } }),
  gauze: W('Ватно-марлева пов\'язка', 'face', 0, [1, 1], { warm: 0.5, air: 0.05, hot: 0.35, hp: 12, cloth: true, from: { med: 5, civ: 1.5 } }),
  respirator: W('Респіратор', 'face', 0, [1, 1], { hot: 0.62, armor: 0.02, air: 0.5, fit: 0.72, breath: 0.97, hp: 40,from: { work: 5, med: 5 } }),
  petalmask: W('Протипиловий респіратор «Пелюстка»', 'face', 0, [1, 1], { air: 0.15, hot: 0.5, breath: 0.98, hp: 18, cloth: true, from: { work: 4, med: 3, civ: 1 } }),
  divemask: W('Маска для пірнання', 'face', 0, [2, 1], { dive: true, fit: 0.2, hp: 35 }),
  gasmask: W('Протигаз', 'face', 1, [2, 2], { armor: 0.05, warm: 0.5, air: 0.5, fit: 0.9, breath: 0.92, hp: 80,from: { mil: 4, med: 2, work: 1 }, att: ['filter', 'drink'] }),
  hosemask: W('Протигаз «Хобот»', 'face', 2, [2, 2], { armor: 0.05, warm: 0.5, air: 0.55, fit: 0.93, breath: 0.88, hp: 90,from: { mil: 2.5, med: 0.7 }, att: ['filter1', 'filter2', 'drink'] }),
  rebreather: W('Ізолювальний апарат «Вдих»', 'face', 3, [2, 2], { armor: 0.08, warm: 1.5, air: 0.75, fit: 1, breath: 0.9, slow: 0.02, hp: 130, from: { tac: 0.7, mil: 0.5, med: 0.5 }, att: ['oxy', 'filter1', 'filter2', 'drink'] }),
  panomask: W('Панорамний протигаз', 'face', 2, [2, 2], { armor: 0.07, warm: 1, air: 0.6, fit: 0.97, breath: 0.94, hp: 120,from: { mil: 1.5, tac: 2 }, att: ['filter1', 'filter2', 'drink'] }),
  warmask: W('Балістична маска', 'face', 2, [2, 1], { armor: 0.11, fit: 0.7, hp: 150, hard: true,from: { tac: 2.5 } }),
  weldmask: W('Маска зварника', 'face', 0, [2, 2], { armor: 0.07, air: 0.05, hp: 90, hard: true,from: { work: 4 } }),
  hockeymask: W('Воротарська маска', 'face', 0, [2, 1], { armor: 0.08, hp: 110, hard: true,from: { civ: 2 } }),
  // ---------- верх ----------
  tshirt: W('Футболка', 'under', 0, [2, 1], { armor: 0.005, warm: 1, hp: 25, cloth: true, from: { civ: 5 } }),
  telnyashka: W('Тільняшка', 'under', 0, [2, 2], { armor: 0.01, warm: 2.5, hp: 35, cloth: true, from: { civ: 2, mil: 2 } }),
  shirt: W('Картата сорочка', 'under', 0, [2, 2], { armor: 0.01, warm: 2.5, hp: 35, cloth: true, from: { civ: 5, work: 2, hunt: 2 } }),
  sweater: W('В\'язаний светр', 'body', 0, [3, 2], { cargo: [3, 1], armor: 0.02, warm: 6, hp: 45, cloth: true, from: { civ: 5, hunt: 1 } }),
  hoodie: W('Худі', 'body', 0, [3, 2], { cargo: [5, 2], armor: 0.02, warm: 4, hp: 45, cloth: true,from: { civ: 6 } }),
  tracktop: W('Спортивна кофта', 'body', 0, [3, 2], { cargo: [4, 2], armor: 0.015, warm: 3, quiet: 0.97, hp: 40, cloth: true, from: { civ: 5 } }),
  denim: W('Джинсова куртка', 'body', 0, [3, 2], { cargo: [5, 2], armor: 0.04, warm: 4, hp: 65, cloth: true,from: { civ: 4 } }),
  leather: W('Шкіряна куртка', 'body', 0, [3, 3], { cargo: [5, 3], armor: 0.09, warm: 5, dry: 0.5, hp: 110, cloth: true,from: { civ: 2.5 } }),
  puffer: W('Пуховик', 'body', 0, [4, 3], { cargo: [6, 3], armor: 0.04, warm: 11, dry: 0.3, hp: 50, cloth: true,from: { civ: 3 } }),
  raincoat: W('Дощовик', 'body', 0, [3, 2], { cargo: [4, 2], armor: 0.01, warm: 2, dry: 0.95, hide: -0.08, hp: 35,from: { civ: 3, hunt: 2, work: 2 } }),
  medcoat: W('Лікарський халат', 'body', 0, [3, 2], { cargo: [5, 2], armor: 0.01, warm: 2, hide: -0.1, hp: 30, cloth: true, from: { med: 8 } }),
  workjacket: W('Робоча куртка', 'body', 0, [3, 3], { cargo: [6, 3], armor: 0.05, warm: 5, dry: 0.3, hide: -0.12, hp: 90, cloth: true,from: { work: 8 } }),
  vatnyk: W('Ватник', 'body', 0, [3, 3], { cargo: [5, 3], armor: 0.06, warm: 9, hp: 80, cloth: true,from: { work: 3, hunt: 4, civ: 1 } }),
  jacket: W('Мисливська куртка', 'body', 0, [3, 3], { cargo: [6, 4], armor: 0.06, warm: 7, dry: 0.4, hide: 0.05, hp: 85, cloth: true,from: { hunt: 7, civ: 2 } }),
  filmsuit: W('Накидка з плівки', 'body', 0, [2, 2], { armor: 0.005, warm: 2, dry: 0.95, seal: 0.55, set: 'film', hide: -0.05, quiet: 1.12, hp: 18, from: { hunt: 1.5, civ: 1 } }),
  liquidcoat: W('Роба ліквідатора', 'body', 0, [3, 3], { cargo: [5, 3], armor: 0.06, warm: 5, dry: 0.6, seal: 0.66, lead: 0.06, set: 'liquid', hp: 95, cloth: true,from: { mil: 1.5, work: 1.6, med: 1 } }),
  ecosuit: W('Костюм «Еколог»', 'body', 2, [3, 3], { cargo: [5, 3], armor: 0.07, warm: 5, dry: 1, air: 0.3, seal: 0.96, lead: 0.08, set: 'eco', hide: -0.22, breath: 0.94, slow: 0.015, hp: 110,from: { med: 1.1, mil: 0.4 }, att: ['lining', 'elbow', 'patch', 'soft'] }),
  barrier: W('Комбінезон «Бар\'єр»', 'body', 3, [3, 3], { cargo: [7, 4], armor: 0.2, warm: 7, dry: 1, air: 0.28, seal: 0.92, lead: 0.16, set: 'barrier', hide: 0.05, breath: 0.95, slow: 0.02, hp: 260, hard: true,from: { tac: 0.9 }, att: ['lining', 'elbow', 'patch', 'patch2', 'soft', 'sleeve'] }),
  sarcophag: W('Свинцевий костюм «Саркофаг»', 'body', 3, [4, 4], { cargo: [5, 3], armor: 0.16, warm: 9, dry: 1, air: 0.3, seal: 0.97, lead: 0.36, set: 'sarco', hide: -0.12, quiet: 1.2, breath: 0.82, slow: 0.09, hp: 240, hard: true,from: { med: 0.35, tac: 0.35 }, att: ['lining', 'elbow', 'patch', 'patch2', 'soft', 'sleeve'] }),
  wetsuit: W('Гідрокостюм', 'body', 0, [3, 2], { cargo: [3, 1], armor: 0.03, warm: 5, dry: 0.9, seal: 0.7, set: 'wet', hp: 80 }),
  hazmat: W('Костюм хімзахисту', 'body', 0, [3, 3], { cargo: [4, 2], armor: 0.05, warm: 4, dry: 1, air: 0.25, seal: 0.88, set: 'hazmat', breath: 0.96, hide: -0.12, hp: 75,from: { med: 2, mil: 1 } }),
  milcoat: W('Військовий кітель', 'body', 1, [3, 3], { cargo: [7, 4], armor: 0.09, warm: 7, dry: 0.3, hide: 0.05, hp: 110, cloth: true,from: { mil: 7 }, att: ['lining', 'patch'] }),
  ubacs: W('Бойова сорочка', 'under', 2, [3, 2], { armor: 0.07, warm: 3, quiet: 0.95, hide: 0.06, hp: 120, cloth: true,from: { tac: 5, mil: 2 } }),
  armorshirt: W('Бойова сорочка з кевларом', 'under', 3, [3, 2], { armor: 0.12, warm: 3.5, quiet: 0.95, hide: 0.05, hp: 180, hard: true, from: { tac: 2.5 } }),
  fieldjacket: W('Польова куртка М65', 'body', 2, [3, 3], { cargo: [8, 4], armor: 0.1, warm: 8, dry: 0.5, hide: 0.06, hp: 130, cloth: true,from: { mil: 3, tac: 1 }, att: ['lining', 'elbow', 'patch', 'soft'] }),
  kevjacket: W('Легкоброньована куртка «Щит»', 'body', 2, [3, 3], { cargo: [7, 3], armor: 0.17, warm: 6, dry: 0.4, slow: 0.01, hp: 210, hard: true, att: ['lining', 'elbow', 'patch', 'soft'], from: { tac: 2, mil: 1.5 } }),
  gorka: W('Куртка «Гірка»', 'body', 2, [3, 3], { cargo: [8, 4], armor: 0.11, warm: 7, dry: 0.7, hide: 0.09, hp: 150, cloth: true,from: { mil: 2, tac: 3, hunt: 1 }, att: ['lining', 'elbow', 'patch', 'soft'] }),
  winterparka: W('Зимова камуфляжна парка', 'body', 2, [4, 3], { cargo: [8, 4], armor: 0.1, warm: 13, dry: 0.7, hp: 130, cloth: true,from: { mil: 2 }, att: ['lining', 'elbow', 'patch', 'soft'] }),
  ghillie: W('Маскувальний костюм «кікімора»', 'body', 1, [4, 3], { cargo: [5, 2], armor: 0.05, warm: 6, hide: 0.38, slow: 0.02, hp: 70,from: { hunt: 0.8, tac: 1 }, att: ['lining', 'patch'] }),
  softshell: W('Тактичний софтшел', 'body', 3, [3, 3], { cargo: [9, 4], armor: 0.12, warm: 9, dry: 0.9, quiet: 0.92, hide: 0.08, hp: 170, cloth: true,from: { tac: 4 }, att: ['lining', 'elbow', 'patch', 'patch2', 'soft', 'sleeve'] }),
  armorjacket: W('Броньована куртка «Заслін»', 'body', 3, [4, 3], { cargo: [8, 4], armor: 0.23, warm: 7, dry: 0.5, slow: 0.02, hp: 300, hard: true, att: ['lining', 'elbow', 'patch', 'patch2', 'soft', 'sleeve'], from: { tac: 1.4 } }),
  embroidered: W('Вишиванка', 'under', 0, [2, 2], { armor: 0.01, warm: 2, hp: 30, cloth: true, from: { civ: 2 } }),
  tactee: W('Тактична футболка', 'under', 1, [2, 1], { armor: 0.03, warm: 1.5, quiet: 0.98, hide: 0.02, hp: 55, cloth: true, from: { mil: 5, tac: 2 } }),
  suitjacket: W('Піджак', 'body', 0, [3, 2], { cargo: [4, 2], armor: 0.015, warm: 3, hp: 40, cloth: true, from: { civ: 3, med: 1 } }),
  bomber: W('Бомбер', 'body', 0, [3, 2], { cargo: [5, 3], armor: 0.05, warm: 7, dry: 0.3, hp: 75, cloth: true,from: { civ: 3, mil: 1 } }),
  trench: W('Довгий плащ', 'body', 0, [3, 3], { cargo: [7, 3], armor: 0.04, warm: 6, dry: 0.7, hp: 70, cloth: true,from: { civ: 2.5 } }),
  camohoodie: W('Камуфляжне худі', 'body', 0, [3, 2], { cargo: [6, 2], armor: 0.03, warm: 4.5, hide: 0.05, hp: 60, cloth: true,from: { hunt: 4, civ: 2 } }),
  policejacket: W('Поліцейська куртка', 'body', 1, [3, 3], { cargo: [6, 3], armor: 0.07, warm: 6, dry: 0.5, hp: 95, cloth: true,from: { mil: 2.5 }, att: ['lining', 'patch'] }),
  firecoat: W('Бойовка пожежника', 'body', 0, [4, 3], { cargo: [6, 4], armor: 0.12, warm: 9, dry: 0.95, air: 0.08, seal: 0.6, set: 'fire', hide: -0.08, slow: 0.02, hp: 190,from: { work: 1.5, med: 1.5 } }),
  stalkercoat: W('Плащ шукача', 'body', 2, [3, 3], { cargo: [9, 4], armor: 0.1, warm: 7, dry: 0.9, air: 0.12, seal: 0.6, set: 'rover', hide: 0.08, hp: 130, cloth: true,from: { hunt: 1, tac: 2, mil: 0.5 }, att: ['lining', 'elbow', 'patch', 'soft'] }),
  // ---------- жилети ----------
  hivis: W('Сигнальний жилет', 'vest', 0, [2, 2], { cargo: [3, 1], armor: 0.01, hide: -0.25, hp: 30, cloth: true,from: { work: 6 } }),
  fishvest: W('Рибальський жилет', 'vest', 0, [3, 2], { cargo: [8, 2], armor: 0.02, warm: 1, hp: 50, cloth: true,from: { hunt: 5, civ: 1.5 } }),
  huntvest: W('Мисливський жилет', 'vest', 0, [3, 2], { cargo: [7, 3], armor: 0.03, warm: 2, hide: 0.03, hp: 65, cloth: true, from: { hunt: 5, civ: 0.6 } }),
  belt: W('Ремінно-плечова система', 'vest', 1, [3, 2], { cargo: [4, 2], armor: 0.03, hp: 80, att: [...B(1), ...P(3), 'side', 'sheath', 'flask'], from: { mil: 5 } }),
  chestrig: W('Розвантаження', 'vest', 1, [3, 2], { cargo: [6, 2], armor: 0.05, warm: 0.5, hp: 90, att: [...B(1), ...P(4), 'clip', 'sheath'], from: { mil: 5, tac: 2 } }),
  smersh: W('Розвантаження «Смерш»', 'vest', 2, [3, 3], { cargo: [6, 3], armor: 0.05, hp: 120, att: [...B(1), ...P(5), 'clip', 'sheath', 'side', 'flask'], from: { mil: 2, tac: 3 } }),
  policevest: W('Поліцейський бронежилет', 'vest', 1, [3, 3], { cargo: [3, 2], armor: 0.2, warm: 2, hp: 180, hard: true, att: [...B(1), 'plate1', 'pouch1', 'pouch2', 'clip', 'patch'], from: { mil: 2, tac: 2 } }),
  platevest: W('Бронежилет', 'vest', 2, [3, 3], { cargo: [4, 2], armor: 0.26, warm: 2, hp: 260, hard: true, slow: 0.02, att: [...B(1), 'plate1', ...P(3), 'clip', 'sheath', 'side'], from: { mil: 3, tac: 2 } }),
  carrier: W('Плитоноска', 'vest', 3, [3, 3], { cargo: [4, 2], armor: 0.14, warm: 1, hp: 240, hard: true, att: [...B(2), 'plate1', 'plate2', ...P(5), 'clip', 'clip2', 'sheath', 'side', 'patch'], from: { tac: 4 } }),
  assaultvest: W('Штурмовий бронежилет', 'vest', 3, [4, 3], { cargo: [5, 2], armor: 0.32, warm: 3, hp: 380, hard: true, slow: 0.05, att: [...B(2), 'plate1', 'plate2', 'collar', 'groin', ...P(6), 'clip', 'sheath', 'side'], from: { tac: 1.8 } }),
  leathervest: W('Шкіряна безрукавка', 'vest', 0, [2, 2], { cargo: [4, 1], armor: 0.05, warm: 1.5, hp: 70, cloth: true,from: { civ: 2.5 } }),
  leadapron: W('Свинцевий фартух', 'vest', 0, [3, 3], { cargo: [3, 2], armor: 0.07, warm: 1.5, lead: 0.26, slow: 0.05, hp: 120, hard: true,from: { med: 1.6, work: 0.6 } }),
  lifevest: W('Рятувальний жилет', 'vest', 0, [3, 2], { cargo: [2, 1], armor: 0.05, warm: 2.5, hide: -0.18, hp: 55, cloth: true,from: { hunt: 2, work: 1.5 } }),
  sniperrig: W('Розвантаження снайпера', 'vest', 2, [3, 2], { cargo: [6, 3], armor: 0.04, hide: 0.05, quiet: 0.97, hp: 110, cloth: true, att: [...B(1), ...P(4), 'clip', 'clip2', 'sheath', 'flask', 'patch'], from: { tac: 2, mil: 1 } }),
  // ---------- руки ----------
  gloves: W('Робочі рукавиці', 'hands', 0, [2, 1], { armor: 0.03, warm: 2, hp: 50,from: { work: 7, civ: 1, hunt: 2 } }),
  woolgloves: W('В\'язані рукавички', 'hands', 0, [2, 1], { armor: 0.005, warm: 3, hp: 25, from: { civ: 4 } }),
  mittens: W('Хутряні рукавиці', 'hands', 0, [2, 1], { armor: 0.02, warm: 5, hp: 50, from: { hunt: 3, civ: 1 } }),
  rubbergloves: W('Гумові рукавички', 'hands', 0, [1, 1], { armor: 0.005, warm: 0.5, air: 0.08, seal: 0.75, hp: 15, from: { med: 7 } }),
  sealgloves: W('Рукавиці з манжетами', 'hands', 1, [2, 1], { armor: 0.03, warm: 2, dry: 1, seal: 0.93, hp: 70,from: { med: 2.5, mil: 1.2, work: 1 } }),
  leathergloves: W('Шкіряні рукавички', 'hands', 0, [2, 1], { armor: 0.035, warm: 3, hp: 70,from: { civ: 2, hunt: 3 } }),
  tacgloves: W('Тактичні рукавички', 'hands', 2, [2, 1], { armor: 0.055, warm: 2.5, hp: 90,from: { mil: 3, tac: 4 } }),
  armorgloves: W('Штурмові рукавиці', 'hands', 3, [2, 1], { armor: 0.09, warm: 3, hp: 160,from: { tac: 2 } }),
  mitts: W('Тактичні мітенки', 'hands', 1, [2, 1], { armor: 0.025, warm: 1.5, hp: 30, from: { mil: 2.5, tac: 1 } }),
  // ---------- штани ----------
  wetpants: W('Штани гідрокостюма', 'legs', 0, [2, 2], { cargo: [3, 1], armor: 0.025, warm: 4, dry: 0.9, seal: 0.7, set: 'wet', hp: 80 }),
  shorts: W('Шорти', 'legs', 0, [2, 1], { cargo: [4, 1], armor: 0.005, warm: 0.5, hp: 25, cloth: true, from: { civ: 2 } }),
  jeans: W('Джинси', 'legs', 0, [2, 2], { cargo: [5, 2], armor: 0.02, warm: 2.5, hp: 55, cloth: true, from: { civ: 7 } }),
  slacks: W('Брюки', 'legs', 0, [2, 2], { cargo: [4, 2], armor: 0.01, warm: 2, hp: 35, cloth: true, from: { civ: 4, med: 4 } }),
  trackpants: W('Спортивні штани', 'legs', 0, [2, 2], { cargo: [4, 2], armor: 0.01, warm: 2.5, quiet: 0.97, hp: 40, cloth: true, from: { civ: 5 } }),
  workpants: W('Робочий комбінезон', 'legs', 0, [2, 3], { cargo: [6, 3], armor: 0.04, warm: 4, hp: 95, cloth: true,from: { work: 8 } }),
  leatherpants: W('Шкіряні штани', 'legs', 0, [2, 2], { cargo: [4, 2], armor: 0.07, warm: 3.5, dry: 0.5, hp: 100, cloth: true,from: { civ: 1.5 } }),
  wadded: W('Ватяні штани', 'legs', 0, [3, 2], { cargo: [5, 2], armor: 0.05, warm: 7, hp: 75, cloth: true,from: { hunt: 3, work: 2 } }),
  cargopants: W('Тактичні карго', 'legs', 1, [2, 3], { cargo: [6, 3], armor: 0.05, warm: 3.5, hp: 85, cloth: true,from: { hunt: 5, mil: 3, civ: 2 }, att: ['knee', 'lining'] }),
  filmpants: W('Штани з плівки', 'legs', 0, [2, 1], { armor: 0.005, warm: 1.5, dry: 0.95, seal: 0.55, set: 'film', quiet: 1.08, hp: 18, from: { hunt: 1.2, civ: 0.7 } }),
  liquidpants: W('Штани ліквідатора', 'legs', 0, [2, 3], { cargo: [5, 3], armor: 0.045, warm: 4, dry: 0.6, seal: 0.66, lead: 0.03, set: 'liquid', hp: 90, cloth: true,from: { mil: 1.3, work: 1.4, med: 0.8 } }),
  ecopants: W('Штани «Еколог»', 'legs', 2, [2, 3], { cargo: [5, 3], armor: 0.05, warm: 4, dry: 1, air: 0.1, seal: 0.96, lead: 0.05, set: 'eco', hide: -0.1, hp: 105,from: { med: 1, mil: 0.4 }, att: ['knee', 'lining', 'pouch1', 'side'] }),
  barrierpants: W('Штани «Бар\'єр»', 'legs', 3, [2, 3], { cargo: [7, 3], armor: 0.13, warm: 5, dry: 1, air: 0.1, seal: 0.92, lead: 0.09, set: 'barrier', hide: 0.03, slow: 0.01, hp: 230, hard: true,from: { tac: 0.8 }, att: ['knee', 'lining', 'pouch1', 'pouch2', 'side', 'soft'] }),
  sarcopants: W('Свинцеві штани «Саркофаг»', 'legs', 3, [3, 3], { cargo: [4, 3], armor: 0.1, warm: 6, dry: 1, air: 0.1, seal: 0.97, lead: 0.19, set: 'sarco', slow: 0.05, quiet: 1.1, hp: 210, hard: true,from: { med: 0.3, tac: 0.3 }, att: ['knee', 'lining', 'pouch1', 'pouch2', 'side', 'soft'] }),
  rubberpants: W('Гумові штани', 'legs', 0, [2, 3], { cargo: [3, 2], armor: 0.04, warm: 3, dry: 1, air: 0.1, seal: 0.88, set: 'hazmat', hp: 70, from: { med: 1.5, hunt: 1.5, mil: 1 } }),
  milpants: W('Армійські штани', 'legs', 1, [2, 3], { cargo: [6, 4], armor: 0.06, warm: 4, dry: 0.3, hide: 0.03, hp: 105, cloth: true,from: { mil: 7 }, att: ['knee', 'lining'] }),
  gorkapants: W('Штани «Гірка»', 'legs', 2, [2, 3], { cargo: [7, 4], armor: 0.08, warm: 5, dry: 0.7, hide: 0.05, hp: 140, cloth: true,from: { mil: 1.5, tac: 3, hunt: 1 }, att: ['knee', 'lining', 'pouch1', 'side'] }),
  kevpants: W('Легкоброньовані штани «Щит»', 'legs', 2, [2, 3], { cargo: [6, 3], armor: 0.13, warm: 4, dry: 0.3, slow: 0.01, hp: 190, hard: true, att: ['knee', 'lining', 'pouch1', 'side'], from: { tac: 2, mil: 1.2 } }),
  winterpants: W('Зимові камуфляжні штани', 'legs', 2, [3, 3], { cargo: [6, 4], armor: 0.07, warm: 8, dry: 0.6, hp: 115, cloth: true,from: { mil: 2 }, att: ['knee', 'lining', 'pouch1', 'side'] }),
  combatpants: W('Бойові штани', 'legs', 3, [2, 3], { cargo: [7, 4], armor: 0.1, warm: 4.5, dry: 0.5, hide: 0.05, hp: 160, cloth: true,from: { tac: 4 }, att: ['knee', 'lining', 'pouch1', 'pouch2', 'side', 'soft'] }),
  armorpants: W('Броньовані штани «Заслін»', 'legs', 3, [3, 3], { cargo: [6, 4], armor: 0.17, warm: 4.5, dry: 0.4, slow: 0.02, hp: 270, hard: true, att: ['knee', 'lining', 'pouch1', 'pouch2', 'side', 'soft'], from: { tac: 1.2 } }),
  camoshorts: W('Камуфляжні шорти', 'legs', 0, [2, 1], { cargo: [5, 2], armor: 0.01, warm: 0.5, hide: 0.02, hp: 40, cloth: true, from: { hunt: 2, civ: 1 } }),
  skipants: W('Лижні штани', 'legs', 0, [3, 2], { cargo: [5, 2], armor: 0.04, warm: 8, dry: 0.8, hp: 70, cloth: true,from: { civ: 2, hunt: 1 } }),
  policepants: W('Поліцейські штани', 'legs', 1, [2, 3], { cargo: [6, 3], armor: 0.05, warm: 3.5, dry: 0.2, hp: 90, cloth: true,from: { mil: 2.5 }, att: ['knee', 'lining'] }),
  firepants: W('Штани пожежника', 'legs', 0, [3, 3], { cargo: [6, 3], armor: 0.09, warm: 6, dry: 0.95, seal: 0.6, set: 'fire', hide: -0.04, hp: 170,from: { work: 1.5, med: 1 } }),
  stalkerpants: W('Штани шукача', 'legs', 2, [2, 3], { cargo: [8, 4], armor: 0.07, warm: 4.5, dry: 0.6, air: 0.05, seal: 0.55, set: 'rover', hide: 0.05, hp: 130, cloth: true,from: { hunt: 1, tac: 2, mil: 0.5 }, att: ['knee', 'lining', 'pouch1', 'side'] }),
  // ---------- взуття ----------
  flippers: W('Ласти', 'feet', 0, [2, 2], { fins: 1.8, slow: 0.16, quiet: 1.35, dry: 0.3, hp: 40 }),
  shoes: W('Туфлі', 'feet', 0, [2, 1], { armor: 0.005, warm: 0.5, quiet: 1.1, hp: 30, from: { civ: 4, med: 4 } }),
  sneakers: W('Кросівки', 'feet', 0, [2, 1], { quiet: 0.7, warm: 0.5, hp: 40,from: { civ: 7 } }),
  gumboots: W('Гумові чоботи', 'feet', 0, [2, 2], { armor: 0.02, warm: 1, dry: 1, seal: 0.82, hp: 55,from: { hunt: 5, work: 3, civ: 1, med: 1 } }),
  sealboots: W('Чоботи «Бахіла»', 'feet', 1, [2, 2], { armor: 0.035, warm: 2, dry: 1, seal: 0.95, lead: 0.03, quiet: 1.08, hp: 100,from: { med: 1.6, mil: 1.4, work: 0.8 } }),
  valenky: W('Валянки', 'feet', 0, [2, 2], { armor: 0.02, warm: 7, quiet: 0.75, hp: 45, from: { hunt: 2, civ: 1 } }),
  hiking: W('Трекінгові черевики', 'feet', 0, [2, 2], { armor: 0.03, warm: 2.5, dry: 0.6, quiet: 0.88, hp: 90,from: { civ: 2, hunt: 5 } }),
  workboots: W('Робочі черевики зі сталевим носком', 'feet', 0, [2, 2], { armor: 0.05, warm: 2, dry: 0.4, quiet: 1.1, hp: 110,from: { work: 7 } }),
  kirza: W('Кирзові чоботи', 'feet', 1, [2, 2], { armor: 0.045, warm: 2.5, dry: 0.8, quiet: 1.05, hp: 100,from: { mil: 4, work: 2 }, att: ['sheath'] }),
  boots: W('Військові черевики', 'feet', 1, [2, 2], { armor: 0.05, warm: 2, dry: 0.5, hp: 110,from: { mil: 7, hunt: 1 }, att: ['sheath'] }),
  winterboots: W('Зимові берці', 'feet', 2, [2, 2], { armor: 0.07, warm: 5.5, dry: 0.8, hp: 130, from: { mil: 2 }, att: ['sheath'] }),
  tacshoes: W('Тактичні кросівки', 'feet', 2, [2, 1], { armor: 0.03, warm: 1.5, dry: 0.4, quiet: 0.6, hp: 95,from: { tac: 3 } }),
  assaultboots: W('Штурмові берці', 'feet', 3, [2, 2], { armor: 0.11, warm: 3, dry: 0.8, quiet: 0.82, hp: 210,from: { tac: 3 }, att: ['sheath'] }),
  plimsolls: W('Кеди', 'feet', 0, [2, 1], { quiet: 0.74, warm: 0.3, hp: 30,from: { civ: 5 } }),
  cowboyboots: W('Козаки', 'feet', 0, [2, 2], { armor: 0.035, warm: 1.5, dry: 0.5, quiet: 1.12, hp: 90,from: { civ: 2 } }),
  desertboots: W('Пустельні берці', 'feet', 2, [2, 2], { armor: 0.065, warm: 1.5, dry: 0.3, quiet: 0.8, hp: 125, from: { mil: 1.5, tac: 2 }, att: ['sheath'] }),
  fireboots: W('Чоботи пожежника', 'feet', 0, [2, 2], { armor: 0.07, warm: 3, dry: 1, quiet: 1.1, hp: 160,from: { work: 1.5, med: 1 } }),
  // ---------- спина ----------
  scuba: W('Акваланг «Тритон»', 'back', 0, [3, 4], { cargo: [3, 2], slow: 0.05, hp: 140, hard: true, att: ['airtank'] }),
  sling: W('Тактична сумка через плече', 'back', 1, [2, 2], { cargo: [5, 3], hp: 40,from: { mil: 2, tac: 1.5, med: 1 }, att: ['bag1', 'patch'] }),
  sack: W('Речовий мішок', 'back', 1, [3, 3], { cargo: [6, 4], hp: 50,from: { hunt: 3, work: 3, mil: 2 }, att: ['bag1', 'flask', 'strap', 'rain'] }),
  schoolbag: W('Шкільний рюкзак', 'back', 0, [3, 3], { cargo: [6, 4], hp: 50,from: { civ: 5 }, att: ['bag1', 'flask'] }),
  medpack: W('Рюкзак медика', 'back', 1, [3, 4], { cargo: [6, 6], hp: 85, hide: -0.05, att: [...B(2), ...P(2), 'patch', 'rain'], from: { med: 4 } }),
  backpack: W('Туристичний рюкзак', 'back', 0, [4, 4], { cargo: [7, 6], hp: 90,from: { civ: 1.5, hunt: 3 }, att: ['bag1', 'flask', 'strap', 'rain'] }),
  milpack: W('Армійський рюкзак', 'back', 2, [4, 5], { cargo: [8, 7], hp: 130, att: [...B(3), ...P(3), 'flask', 'strap', 'rain'], from: { mil: 4 } }),
  assaultpack: W('Штурмовий рюкзак', 'back', 2, [3, 4], { cargo: [7, 6], hp: 150, hide: 0.02, att: [...B(3), ...P(4), 'flask', 'patch', 'rain'], from: { tac: 3, mil: 1 } }),
  raidpack: W('Рейдовий рюкзак', 'back', 3, [4, 5], { cargo: [8, 8], hp: 180, slow: 0.02, att: [...B(4), ...P(4), 'flask', 'flask2', 'strap', 'rain', 'patch'], from: { tac: 1.8 } }),
  // ---------- ремені для активаторів ----------
  ropebelt: W('Ремінь із мотузки', 'waist', 1, [2, 1], { hp: 30,from: { hunt: 1.5, work: 1 }, att: ['activator', 'sheath', 'flask'] }),
  tacbelt: W('Тактичний ремінь', 'waist', 2, [2, 1], { armor: 0.01, hp: 90,from: { mil: 3, work: 1 }, att: ['activator', 'side', 'sheath', 'pouch1', 'flask', 'keys', 'case1'] }),
  seekerbelt: W('Ремінь шукача', 'waist', 2, [2, 1], { armor: 0.02, hp: 130, from: { tac: 2, mil: 0.7, med: 0.6 }, att: ['activator', 'side', 'sheath', 'pouch1', 'flask', 'keys', 'case1', 'case2'] }),
  leadbelt: W('Екранований ремінь', 'waist', 3, [2, 2], { armor: 0.03, hp: 190, slow: 0.01,from: { tac: 0.9 }, att: ['activator', 'side', 'sheath', 'pouch1', 'pouch2', 'flask', 'keys', 'case1', 'case2', 'case3'] }),
  // ---------- друга хвиля: найманці, важкі набори, саморобки ----------
  pilotka: W('Пілотка', 'head', 0, [2, 1], { armor: 0.005, warm: 1, hp: 25, cloth: true, from: { mil: 3, civ: 1 } }),
  wolfhat: W('Шапка з вовчої голови', 'head', 0, [2, 2], { armor: 0.05, warm: 8, dry: 0.4, hide: 0.04, hp: 70, cloth: true,from: { hunt: 0.4 } }),
  scraphelm: W('Шолом із відра', 'head', 0, [2, 2], { armor: 0.12, warm: 0.5, hp: 120, hard: true, dry: 0.7, quiet: 1.06,from: { work: 0.3 } }),
  bastion: W('Шолом «Бастіон»', 'head', 3, [2, 2], { armor: 0.3, warm: 2, hp: 400, hard: true, dry: 1, slow: 0.035,from: { tac: 0.7 }, att: ['nv', 'lamp', 'visor', 'ears', 'cover', 'patch'] }),
  skullmask: W('Балаклава «Череп»', 'face', 0, [1, 1], { armor: 0.01, warm: 1.5, hide: 0.01, hp: 30, cloth: true, from: { mil: 1.5, civ: 1 } }),
  irongrin: W('Залізна маска «Оскал»', 'face', 3, [2, 2], { armor: 0.13, fit: 0.6, hp: 190, hard: true,from: { tac: 0.8 } }),
  mercjacket: W('Куртка найманця', 'body', 3, [3, 3], { cargo: [8, 4], armor: 0.13, warm: 6, dry: 0.6, quiet: 0.94, hide: 0.07, hp: 150, cloth: true,from: { tac: 2.5, mil: 0.5 }, att: ['lining', 'elbow', 'patch', 'patch2', 'soft', 'sleeve'] }),
  furcoat: W('Кожух', 'body', 0, [4, 3], { cargo: [5, 3], armor: 0.08, warm: 14, dry: 0.4, hp: 110, cloth: true,from: { hunt: 2, civ: 1 } }),
  hidearmor: W('Шкіряний обладунок', 'body', 0, [3, 3], { cargo: [4, 3], armor: 0.15, warm: 5, dry: 0.4, hp: 150, cloth: true,from: { hunt: 0.3 } }),
  exosuit: W('Екзокостюм «Віл»', 'body', 3, [4, 4], { cargo: [9, 4], armor: 0.24, warm: 5, dry: 0.8, quiet: 1.14, slow: -0.05, set: 'ox', hp: 360, hard: true,from: { tac: 0.35 }, att: ['lining', 'elbow', 'patch', 'patch2', 'soft', 'sleeve'] }),
  bandolier: W('Патронташ', 'vest', 0, [2, 1], { cargo: [6, 1], armor: 0.01, hp: 50, cloth: true,from: { hunt: 4 } }),
  scrapvest: W('Жилет зі швелера', 'vest', 0, [3, 3], { cargo: [3, 1], armor: 0.17, hp: 200, hard: true, slow: 0.045, quiet: 1.08,from: { work: 0.3 } }),
  tyrevest: W('Обладунок із шин', 'vest', 0, [3, 3], { cargo: [2, 1], armor: 0.12, warm: 2, dry: 0.3, hp: 140, slow: 0.04, from: { work: 0.3 } }),
  gunnerrig: W('Розвантаження кулеметника', 'vest', 2, [4, 3], { cargo: [8, 3], armor: 0.08, hp: 170, slow: 0.02, att: [...B(1), ...P(5), 'clip', 'sheath', 'side'], from: { mil: 1.2, tac: 1 } }),
  mur: W('Важкий бронежилет «Мур»', 'vest', 3, [4, 4], { cargo: [5, 2], armor: 0.38, warm: 4, hp: 520, hard: true, slow: 0.08, att: [...B(2), 'plate1', 'plate2', 'collar', 'groin', ...P(6), 'clip', 'clip2', 'side'], from: { tac: 0.6 } }),
  exogloves: W('Рукавиці «Віл»', 'hands', 3, [2, 1], { armor: 0.09, warm: 2, hp: 170, hard: true, set: 'ox',from: { tac: 0.5 } }),
  mercpants: W('Штани найманця', 'legs', 2, [2, 3], { cargo: [7, 4], armor: 0.09, warm: 4, dry: 0.5, quiet: 0.96, hide: 0.05, hp: 145, cloth: true,from: { tac: 2.2, mil: 0.5 }, att: ['knee', 'lining', 'pouch1', 'side'] }),
  hidepants: W('Шкіряні поножі', 'legs', 0, [2, 3], { cargo: [4, 2], armor: 0.1, warm: 4, dry: 0.4, hp: 120, cloth: true,from: { hunt: 0.3 } }),
  exolegs: W('Опори екзокостюма «Віл»', 'legs', 3, [3, 3], { cargo: [6, 3], armor: 0.16, warm: 3, dry: 0.7, quiet: 1.12, slow: -0.09, set: 'ox', hp: 300, hard: true,from: { tac: 0.35 }, att: ['knee', 'lining', 'pouch1', 'pouch2', 'side', 'soft'] }),
  mercboots: W('Черевики найманця', 'feet', 3, [2, 2], { armor: 0.09, warm: 2.5, dry: 0.7, quiet: 0.74, hp: 190,from: { tac: 1.6 }, att: ['sheath'] }),
  furboots: W('Унти', 'feet', 0, [2, 2], { armor: 0.03, warm: 9, dry: 0.4, quiet: 0.78, hp: 75,from: { hunt: 1.5 } }),
  framepack: W('Рюкзак на рамі «Верблюд»', 'back', 3, [5, 5], { cargo: [9, 10], hp: 170, slow: 0.045, hide: -0.05, att: [...B(4), ...P(4), 'flask', 'flask2', 'strap', 'rain'], from: { mil: 0.5, tac: 0.5 } }),
  toolbelt: W('Монтажний пояс', 'waist', 1, [3, 1], { gives: 'loop', cargo: [5, 1], hp: 90,from: { work: 3 }, att: ['activator', 'flask', 'keys'] }),
  expedition: W('Експедиційний рюкзак', 'back', 3, [5, 5], { cargo: [8, 10], hp: 150, slow: 0.05, hide: -0.04, att: [...B(4), ...P(2), 'flask', 'flask2', 'strap', 'rain'], from: { hunt: 0.8, tac: 0.5 } }),
};

/* Модулі. att: гніздо без номера. Їхні armor, warm, dry, hide, air, quiet додаються до речі, hp у броні свій. */
const M = (name, att, size, o) => ({ name, kind: 'module', att, size, ...o });
export const MODULES = {
  // gives: яке місце на тілі відкриває: пістолет лише в кобуру, ніж у піхви, решта холодної зброї в петлю
  gunholster: M('Кобура', 'side', [2, 2], { gives: 'holster', from: { mil: 5, tac: 4, civ: 0.6 } }),
  knifesheath: M('Піхви', 'sheath', [1, 2], { gives: 'knife', from: { hunt: 4, mil: 4, tac: 3, work: 1 } }),
  toolloop: M('Петля для інструменту', 'sheath', [1, 1], { gives: 'loop', from: { work: 4, hunt: 2, civ: 0.6 } }),
  // навісні сумки: клас сумки не вищий за рівень того, на що чіпляють
  utilpouch: M('Мала навісна сумка', 'bag', [2, 2], { tier: 1, cargo: [3, 2], from: { civ: 1.5, work: 2, hunt: 2, mil: 2 } }),
  sidebag: M('Бокова навісна сумка', 'bag', [2, 3], { tier: 2, cargo: [4, 3], from: { hunt: 1.4, mil: 2, tac: 1 } }),
  cargobag: M('Вантажна навісна сумка', 'bag', [3, 3], { tier: 3, cargo: [5, 3], from: { mil: 0.8, tac: 1.4 } }),
  steelplate: M('Сталева плита', 'plate', [2, 2], { armor: 0.1, hp: 260, hard: true, slow: 0.025, from: { mil: 4, tac: 3, work: 1 } }),
  ceramic: M('Керамічна плита', 'plate', [2, 2], { armor: 0.16, hp: 170, hard: true, slow: 0.012, from: { tac: 3, mil: 1 } }),
  softplate: M('М\'який бронепакет', 'plate', [2, 2], { armor: 0.06, hp: 140, hard: true, from: { mil: 4, tac: 2 } }),
  scrapplate: M('Плита зі сковорідки', 'plate', [2, 2], { armor: 0.07, hp: 150, hard: true, slow: 0.02, from: { work: 1 } }), tyrepads: M('Щитки з покришки', 'knee', [2, 1], { armor: 0.025, hp: 80, hard: true, from: { work: 1.5 } }),
  collar: M('Комір із броні', 'collar', [2, 1], { armor: 0.05, hp: 120, hard: true, from: { tac: 2 } }),
  groin: M('Паховий щиток', 'groin', [2, 2], { armor: 0.05, hp: 130, hard: true, from: { tac: 2 } }),
  visor: M('Броньоване забрало', 'visor', [2, 1], { armor: 0.08, hp: 140, hard: true, dry: 0.2, from: { tac: 2.5, mil: 1 } }),
  goggles: M('Тактичні окуляри', 'visor', [2, 1], { armor: 0.02, air: 0.08, hp: 40, hard: true, from: { mil: 3, tac: 3 } }),
  headlamp: M('Боковий ліхтарик', 'lamp', [1, 1], { light: true, beam: { lvl: 1, power: 20, range: 45, angle: 0.66, tint: '#fff0d0', life: 2400 }, from: { work: 5, hunt: 3, mil: 2, civ: 1 } }),
  helmlamp: M('Нашоломний ліхтар «Шахтар»', 'lamp', [2, 1], { light: true, beam: { lvl: 2, power: 34, range: 65, angle: 0.62, tint: '#fff3dc', life: 2100 }, from: { work: 3, mil: 1.5, tac: 1 } }),
  helmlamp2: M('Подвійний нашоломний ліхтар', 'lamp', [2, 1], { light: true, beam: { lvl: 3, power: 56, range: 95, angle: 0.6, tint: '#f1f6ff', life: 1700 }, from: { tac: 1.6, work: 0.5 } }),
  nvg1: M('ПНБ «Сова»', 'nv', [2, 1], { nv: 1, nvLife: 1500, slow: 0.005, from: { mil: 2, hunt: 0.6 } }),
  nvg3: M('ПНБ «Пугач»', 'nv', [2, 2], { nv: 3, nvLife: 2400, from: { tac: 0.5 } }),
  nvg: M('ПНБ «Сич»', 'nv', [2, 1], { nv: 2, nvLife: 1800, from: { tac: 2, mil: 0.7 } }),
  headset: M('Активні навушники', 'ears', [2, 1], { hear: true, muff: 0.75, from: { tac: 2.5, mil: 1 } }),
  earmuffs: M('Стрілецькі навушники', 'ears', [2, 1], { muff: 0.55, from: { hunt: 2, mil: 1.5, work: 1.5 } }),
  helmetcover: M('Камуфляжний чохол на шолом', 'cover', [1, 1], { hide: 0.05, warm: 0.5, from: { mil: 4, tac: 2 } }),
  // фільтри: air тримає отруту, hot радіоактивний пил, life: секунд у брудному повітрі
  filter: M('Фільтр до протигаза', 'filter', [1, 1], { air: 0.4, hot: 0.68, life: 780, from: { mil: 4, med: 4, work: 1 } }),
  filterdust: M('Протипиловий фільтр «П-1»', 'filter', [1, 1], { air: 0.1, hot: 0.93, life: 1100, from: { mil: 1.8, med: 2.4, work: 1.6 } }),
  filtergas: M('Газовий фільтр «Г-2»', 'filter', [1, 1], { air: 0.65, hot: 0.4, life: 900, from: { mil: 1.8, med: 2, tac: 1 } }),
  filtercombo: M('Комбінований фільтр «К-3»', 'filter', [1, 1], { air: 0.62, hot: 0.92, life: 1500, from: { mil: 0.6, med: 0.7, tac: 1.2 } }),
  filterrag: M('Саморобний фільтр', 'filter', [1, 1], { air: 0.18, hot: 0.5, life: 300, from: { work: 0.5 } }),
  airtank: M('Балон стисненого повітря', 'airtank', [1, 3], { life: 540 }),
  oxycell: M('Кисневий патрон', 'oxy', [1, 2], { air: 1, hot: 0.99, life: 700, from: { mil: 0.5, med: 0.7, tac: 0.8 } }),
  drinktube: M('Питна трубка', 'drink', [1, 1], { tube: true, from: { mil: 2, med: 1, tac: 1.5 } }),
  leadlining: M('Свинцева підкладка', 'lining', [2, 1], { lead: 0.13, warm: 1, slow: 0.025, from: { med: 0.7, tac: 0.7, mil: 0.4 } }),
  chitin: M('Пластина панцирника', 'plate', [2, 2], { armor: 0.17, hp: 240, hard: true, slow: 0.015, from: { hunt: 0.1 } }),
  hogplate: M('Наріст січкаря', 'plate', [2, 2], { armor: 0.12, lead: 0.05, hp: 190, hard: true, slow: 0.02, from: { hunt: 0.25 } }),
  fleece: M('Флісова підкладка', 'lining', [2, 1], { warm: 4, from: { civ: 2, hunt: 3, mil: 2 } }),
  membrane: M('Непромокальна підкладка', 'lining', [2, 1], { warm: 1, dry: 0.6, from: { hunt: 2, tac: 2, mil: 1 } }),
  flagpatch: M('Шеврон із прапором', 'patch', [1, 1], { from: { mil: 4, tac: 2 } }),
  medpatch: M('Шеврон медика', 'patch', [1, 1], { from: { med: 3, mil: 1 } }),
  elbowpads: M('Налокітники', 'elbow', [2, 1], { armor: 0.03, hp: 90, hard: true, from: { mil: 3, tac: 3, work: 1 } }),
  kevpad: M('Кевларова вставка', 'soft', [2, 1], { armor: 0.05, hp: 130, hard: true, slow: 0.005, from: { tac: 2.5, mil: 1.5 } }),
  sleevepouch: M('Підсумок на рукав', 'sleeve', [1, 1], { cargo: [2, 1], from: { mil: 1.5, tac: 2 } }),
  carabiner: M('Карабін для ключів', 'keys', [1, 1], { cargo: [4, 1], cells: true, only: ['keyfob'], from: { work: 2, mil: 1.5, civ: 0.8 } }),
  kneepads: M('Наколінники', 'knee', [2, 1], { armor: 0.035, hp: 100, hard: true, from: { mil: 3, tac: 3, work: 3 } }),
  // cargo активатора: скільки знахідок живить; leak: яка частка їхніх променів дістає до тіла
  spark1: M('Активатор на 1 «Іскра»', 'activator', [1, 1], { cargo: [1, 1], cells: true, only: ['find'], leak: 1, from: { hunt: 0.8, work: 1, mil: 1.4 } }),
  spark2: M('Активатор на 2 «Дуга»', 'activator', [2, 1], { cargo: [2, 1], cells: true, only: ['find'], leak: 0.9, from: { mil: 0.7, tac: 1, med: 0.5 } }),
  spark3: M('Активатор на 3 «Жар»', 'activator', [2, 1], { cargo: [3, 1], cells: true, only: ['find'], leak: 0.82, from: { tac: 0.8, mil: 0.3 } }),
  spark4: M('Активатор на 4 «Горно»', 'activator', [2, 2], { cargo: [2, 2], cells: true, only: ['find'], leak: 0.75, from: { tac: 0.5 } }),
  spark5: M('Активатор на 5 «Зоря»', 'activator', [2, 2], { cargo: [5, 1], cells: true, only: ['find'], leak: 0.65, from: { tac: 0.25 } }),
  // Свинцеві контейнери на 1..10 знахідок. case: гніздо на ремені, решта у підсумкове гніздо або просто в сумку, навіть повні
  leadshell: M('Контейнер на 1 «Гільза»', 'case', [1, 1], { cargo: [1, 1], cells: true, only: ['find'], shield: true, from: { work: 0.8, mil: 1.2, med: 0.6 } }),
  leadtwin: M('Контейнер на 2 «Пара»', 'case', [2, 1], { cargo: [2, 1], cells: true, only: ['find'], shield: true, from: { tac: 1, mil: 0.4 } }),
  leadtri: M('Контейнер на 3 «Трійник»', 'case', [2, 1], { cargo: [3, 1], cells: true, only: ['find'], shield: true, from: { tac: 0.7, mil: 0.25 } }),
  leadfive: M('Контейнер на 5 «Касета»', 'pouch', [3, 1], { cargo: [5, 1], cells: true, only: ['find'], shield: true, from: { work: 0.5, mil: 0.6, med: 0.4 } }),
  leadsix: M('Контейнер на 6 «Скринька»', 'pouch', [2, 2], { cargo: [3, 2], cells: true, only: ['find'], shield: true, from: { work: 0.4, mil: 0.5, med: 0.4 } }),
  leadseven: M('Контейнер на 7 «Обойма»', 'pouch', [4, 1], { cargo: [7, 1], cells: true, only: ['find'], shield: true, from: { mil: 0.4, tac: 0.4 } }),
  leadeight: M('Контейнер на 8 «Ящик»', 'pouch', [3, 2], { cargo: [4, 2], cells: true, only: ['find'], shield: true, from: { mil: 0.35, tac: 0.4 } }),
  leadnine: M('Контейнер на 9 «Соти»', 'pouch', [3, 2], { cargo: [3, 3], cells: true, only: ['find'], shield: true, from: { tac: 0.35, med: 0.2 } }),
  leadten: M('Контейнер на 10 «Сховище»', 'pouch', [3, 2], { cargo: [5, 2], cells: true, only: ['find'], shield: true, from: { tac: 0.3 } }),
  bedroll: M('Каремат', 'strap', [3, 1], { warm: 1.5, rest: true, from: { hunt: 3, mil: 2 } }),
  raincover: M('Чохол на рюкзак', 'rain', [1, 1], { dry: 0.25, hide: 0.03, from: { hunt: 2, mil: 2, tac: 1 } }),
};
/** Чим лагодити одяг і броню. */
export const WEARCARE = {
  sewkit: { name: 'Швацький набір', kind: 'care', size: [1, 1], time: 4, uses: 5, care: { on: 'cloth', add: 35, max: 100 }, from: { civ: 4, work: 1, hunt: 3, med: 1 } },
  armorkit: { name: 'Ремкомплект броні', kind: 'care', size: [2, 2], time: 7, uses: 3, care: { on: 'armor', add: 45, max: 100 }, from: { mil: 3, tac: 3 } },
};

const ALL = { ...WEARABLES, ...MODULES, ...WEARCARE }, spread = (g, pool) => Object.entries(pool).filter(([, d]) => d.from?.[g]).map(([id, d]) => [id, d.from[g]]);
/** Додає в таблицю луту рядки групи так, щоб уся група важила w. */
export function dress(table, shares) {
  for (const [g, w] of Object.entries(shares)) { const l = spread(g, ALL), sum = l.reduce((s, r) => s + r[1], 0); for (const [id, k] of l) { const row = table.find((r) => r[0] === id), q = k / sum * w; if (row) row[1] += q; else table.push([id, q, 1, 1]); } }
}
/** Що з цієї групи вдягають на таке місце: [[річ, вага]]. */
export const closet = (g, slot) => spread(g, WEARABLES).filter(([id]) => WEARABLES[id].slots[0] === slot || (slot === 'body' && WEARABLES[id].slots[0] === 'under')); // на кого випала сама футболка, той у футболці

// ---------- що дає вдягнене ----------
/** Скільки лишилося від захисту: порване не тримає нічого, решта слабшає поступово. */
export const firmness = (it) => { const c = it.cond ?? 100; return c <= 0 ? 0 : 0.4 + 0.006 * c; };
const DRY = { under: 0.05, body: 0.5, head: 0.2, legs: 0.2, feet: 0.1, back: 1, vest: 1, face: 0.1, hands: 0.1 }; // яку частку тіла річ накриває від дощу
const COVER = { body: 0.38, legs: 0.24, feet: 0.1, hands: 0.1, face: 0.1, head: 0.08 }; // яку частку шкіри річ закриває від пилу
/** Чи ще живий фільтр або патрон. */
const fresh = (it, d) => !d.life || (it.left ?? d.life) > 0;
/** Наскільки річ не пускає пил, якщо окремо не сказано. */
const sealOf = (d, slot) => d.seal ?? (slot === 'face' ? (d.fit ?? 0.15) * 0.95 : 0.12 + (d.dry ?? 0) * 0.33);
export const wornList = (p) => Object.entries(p.gear).filter(([s, g]) => g && s !== 'carry' && ALL[g.item]);
/** Сума всього вдягненого з модулями. */
export function wornStats(p) {
  const S = { open: 1, warm: 0, dry: 0, quiet: 1, seen: 1, stale: 1, slow: 0, light: false, nv: false, hear: false, seal: 0, through: 1, breath: 1, hot: 0 }, sets = {};
  for (const [slot, g] of wornList(p)) {
    let dry = 0;
    for (const it of [g, ...Object.values(g.att ?? {})]) {
      const d = it && ALL[it.item]; if (!d) continue; const k = firmness(it);
      S.open *= 1 - (d.armor ?? 0) * k; S.warm += (d.warm ?? 0) * (k ? 1 : 0.5); dry += (d.dry ?? 0) * (0.4 + 0.6 * k); S.quiet *= d.quiet ?? 1; S.seen *= 1 - (d.hide ?? 0); const live = fresh(it, d); S.stale *= 1 - Math.min(1, (d.air ?? 0) * (k ? 1 : 0.3) * (live ? 1 : 0)); S.slow += d.slow ?? 0; S.through *= 1 - (d.lead ?? 0) * Math.min(1, k + 0.2); S.breath *= d.breath ?? 1;
      if (d.light) S.light = true; if (d.nv) S.nv = Math.max(S.nv || 0, d.nv); if (d.hear) S.hear = true;
    }
    const D = ALL[g.item], k = firmness(g); const cover = COVER[slot === 'under' && !p.gear.body ? 'body' : slot]; if (cover) S.seal += cover * sealOf(D, slot) * Math.min(1, k * 1.05); if (D.set && k > 0.5) sets[D.set] = (sets[D.set] ?? 0) + 1;
    if (g.up && D.set && k > 0) { const u = g.up * Math.min(1, k + 0.2); if (cover) S.seal += cover * Math.min(TUNE.seal * u, 1 - sealOf(D, slot)); S.through *= 1 - TUNE.lead * u; S.slow = Math.max(0, S.slow - TUNE.slow * u); } // доведено в Інституті: tune.js
    if (slot === 'face') { let leak = 1; for (const a of Object.values(g.att ?? {})) { const m = a && ALL[a.item]; if (m?.hot && fresh(a, m)) leak *= 1 - m.hot; } S.hot = k ? Math.max(D.hot ?? 0, (D.fit ?? 0) * Math.max(0.12, 1 - leak)) * Math.min(1, k * 1.05) : 0; }
    S.dry += Math.min(1, dry) * (DRY[slot] === 1 ? 0.15 : DRY[slot] ?? 0);
  }
  if (Object.values(sets).some((n) => n > 1)) S.seal += 0.05; // куртка й штани з одного комплекту стикуються без щілин
  return { ...S, set: Object.keys(sets).find((q) => sets[q] > 1) ?? null, seal: Math.min(0.97, S.seal), lead: Math.min(0.8, 1 - S.through), armor: Math.min(0.8, 1 - S.open), dry: Math.min(0.95, S.dry), air: 1 - S.stale, hide: S.seen, slow: Math.min(0.25, S.slow) };
}
/** Захист однієї речі разом із модулями. */
export const guardOf = (it) => 1 - [it, ...Object.values(it.att ?? {})].reduce((o, a) => o * (a ? 1 - (ALL[a.item]?.armor ?? 0) * firmness(a) : 1), 1);
/** Удар псує річ, а плити беруть більшу частину на себе. Повертає назви того, що щойно розвалилося. */
export function batter(it, dmg) {
  const plates = Object.values(it.att ?? {}).filter((a) => a && ALL[a.item]?.hp && (a.cond ?? 100) > 0), out = [], hit = (a, n) => { const was = a.cond ?? 100, hp = ALL[a.item]?.hp; if (!hp || was <= 0) return; a.cond = Math.max(0, was - n / hp * 100); if (!a.cond) out.push(ALL[a.item].name); };
  for (const a of plates) hit(a, dmg * 0.65 / plates.length); hit(it, dmg * (plates.length ? 0.35 : 1)); return out;
}
/** Куди прийшовся удар: які речі він зачепив, зовнішня перша. */
export function struck(p, r, low = false) { const zone = low || r > 0.78 ? ['legs', 'feet'] : r < 0.16 ? ['head', 'face'] : r < 0.6 ? ['vest', 'body', 'under'] : r < 0.68 ? ['back', 'body', 'under'] : ['hands', 'body', 'under']; return zone.map((s) => p.gear[s]).filter((g) => g && ALL[g.item]); }
export const TIERS = ['', '1', '2', '3'], tierWord = (d) => (d.tier ? `Тактичне, клас ${d.tier} з 3` : 'Цивільне');
/** Скільки гнізд дає клас: шоломи, куртки й штани як у зброї, маски за фільтрами. */
export const SLOTS = { head: [0, 2, 4, 6], body: [0, 2, 4, 6], legs: [0, 2, 4, 6], face: [0, 2, 3, 4] };
/** Навісна сумка не більша за клас речі; на цивільний рюкзак стає лише мала. */
export const bagFits = (bag, d) => bag.tier <= Math.max(1, d.tier);
/** Наскільки навушники глушать постріли: 0..1. */
export const muffOf = (p) => Math.max(0, ...Object.values(p.gear.head?.att ?? {}).map((a) => (a && ALL[a.item]?.muff) || 0));

// ---------- старі збереження ----------
/** Прибраний одяг і модулі → чим їх замінено. */
export const GONE_WEAR = { bikergloves: 'leathergloves', firegloves: 'tacgloves', sportbag: 'backpack', huntpack: 'backpack', courier: 'backpack', basket: 'backpack', duffel: 'milpack', gunbelt: 'tacbelt', liners: 'fleece', insoles: 'fleece', woolsoles: 'fleece', knuckles: 'elbowpads', shinguards: 'kneepads' };
