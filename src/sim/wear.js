/*
 * Гардероб: увесь одяг, спорядження й модулі до них.
 * tier 1..4: рівень, що вищий, то більше гнізд у att. armor: частка удару, яку тримає ціла річ; hp: скільки шкоди витримає, доки не порветься;
 * warm: градуси; dry: частка дощу, яку не пускає; quiet: множник кроків; hide: наскільки гірше тебе видно (мінус: краще); air: захист від отрути;
 * seal: наскільки не пускає пил (без нього рахується з dry); lead: яку частку променів спиняє; fit: як щільно сидить маска; hot: яку частку пилу затримує фільтр (life: на скільки секунд його стане);
 * set: частини одного костюма, разом герметичніші; breath: як дихається; slow: на скільки сповільнює; hard: броня, лагодиться ремкомплектом, решта голкою. from: де трапляється { група: вага }.
 */
const W = (name, slot, tier, size, o) => ({ name, kind: 'wear', tier, size, slots: [slot], armor: 0, warm: 0, hp: 60, ...o });
const P = (n) => Array.from({ length: n }, (_, i) => `pouch${i + 1}`), B = (n) => Array.from({ length: n }, (_, i) => `bag${i + 1}`); // B: навісні сумки, їх більше на вищому рівні

export const WEARABLES = {
  // ---------- голова ----------
  beanie: W('В\'язана шапка', 'head', 1, [2, 1], { armor: 0.01, warm: 3, hp: 30, cloth: true, from: { civ: 4, work: 3, hunt: 3 } }),
  cap: W('Кепка', 'head', 1, [2, 1], { armor: 0.01, warm: 0.5, hp: 25, cloth: true, from: { civ: 5, work: 4, hunt: 5 } }),
  bandana: W('Бандана', 'head', 1, [1, 1], { armor: 0.005, warm: 0.5, hp: 20, cloth: true, from: { civ: 3, work: 1 } }),
  panama: W('Армійська панама', 'head', 1, [2, 1], { armor: 0.01, warm: 0.5, dry: 0.4, hide: 0.03, hp: 35, cloth: true, from: { hunt: 5, mil: 3 } }),
  ushanka: W('Вушанка', 'head', 2, [2, 2], { armor: 0.03, warm: 6, dry: 0.3, hp: 55, cloth: true, att: ['patch'], from: { hunt: 4, civ: 2, mil: 2 } }),
  beret: W('Берет десантника', 'head', 1, [2, 1], { armor: 0.01, warm: 1.5, hp: 35, cloth: true, att: ['patch'], from: { mil: 3 } }),
  hardhat: W('Будівельна каска', 'head', 2, [2, 2], { armor: 0.08, hp: 90, hard: true, dry: 0.6, att: ['lamp', 'ears'], from: { work: 7 } }),
  motohelmet: W('Мотоциклетний шолом', 'head', 2, [2, 2], { armor: 0.13, warm: 2, hp: 120, hard: true, dry: 1, att: ['lamp'], from: { civ: 2, work: 2 } }),
  tankhelmet: W('Танковий шоломофон', 'head', 2, [2, 2], { armor: 0.07, warm: 4, hp: 80, dry: 0.4, att: ['visor', 'lamp'], from: { mil: 3 } }),
  helmet: W('Сталевий шолом', 'head', 2, [2, 2], { armor: 0.14, warm: 0.5, hp: 160, hard: true, dry: 0.7, att: ['cover', 'lamp'], from: { mil: 6 } }),
  kevlar: W('Кевларовий шолом', 'head', 3, [2, 2], { armor: 0.18, warm: 1, hp: 210, hard: true, dry: 0.7, att: ['visor', 'cover', 'lamp'], from: { mil: 3, tac: 5 } }),
  opscore: W('Тактичний шолом', 'head', 4, [2, 2], { armor: 0.2, warm: 1, hp: 240, hard: true, dry: 0.6, att: ['visor', 'lamp', 'ears', 'cover', 'patch'], from: { tac: 4 } }),
  altyn: W('Шолом «Алтин»', 'head', 4, [2, 2], { armor: 0.27, warm: 2, hp: 330, hard: true, dry: 1, slow: 0.03, att: ['visor', 'ears', 'cover', 'lamp'], from: { tac: 1.5 } }),
  bandlamp: W('Налобний ліхтарик на ремінці', 'head', 1, [1, 1], { hp: 30, light: true, beam: { lvl: 1, power: 17, range: 42, angle: 0.68, tint: '#fff0d0', life: 2400 }, from: { hunt: 3, work: 3, civ: 1.5 } }),
  strawhat: W('Солом\'яний бриль', 'head', 1, [2, 2], { armor: 0.005, dry: 0.3, hp: 20, cloth: true, from: { civ: 2, hunt: 3 } }),
  hunthat: W('Мисливський капелюх', 'head', 2, [2, 2], { armor: 0.02, warm: 1.5, dry: 0.6, hide: 0.03, hp: 45, cloth: true, att: ['patch'], from: { hunt: 5 } }),
  taccap: W('Тактична кепка', 'head', 2, [2, 1], { armor: 0.02, warm: 0.5, hide: 0.02, hp: 45, cloth: true, att: ['patch', 'ears'], from: { mil: 2, tac: 3 } }),
  firehelmet: W('Шолом пожежника', 'head', 3, [2, 2], { armor: 0.15, warm: 1, hp: 190, hard: true, dry: 0.9, hide: -0.04, att: ['visor', 'lamp', 'patch'], from: { work: 2, med: 1 } }),
  chemhood: W('Гумовий каптур', 'head', 1, [2, 1], { armor: 0.01, warm: 1.5, dry: 1, air: 0.05, seal: 0.9, hide: -0.04, hp: 45, from: { med: 3, mil: 2 } }),
  sfera: W('Шолом «Сфера»', 'head', 3, [2, 2], { armor: 0.2, warm: 1, hp: 230, hard: true, dry: 0.7, slow: 0.015, att: ['visor', 'cover', 'lamp'], from: { mil: 2, tac: 2 } }),
  // ---------- обличчя ----------
  mask: W('Балаклава', 'face', 1, [1, 1], { armor: 0.01, warm: 1.5, hide: 0.02, hp: 25, cloth: true, from: { civ: 2, mil: 4, hunt: 2 } }),
  scarf: W('В\'язаний шарф', 'face', 1, [2, 1], { armor: 0.01, warm: 3, hp: 30, cloth: true, from: { civ: 4, hunt: 2 } }),
  shemagh: W('Арафатка', 'face', 1, [1, 1], { armor: 0.01, warm: 2, hide: 0.03, air: 0.1, hp: 30, cloth: true, from: { mil: 3, hunt: 2 } }),
  gauze: W('Ватно-марлева пов\'язка', 'face', 1, [1, 1], { warm: 0.5, air: 0.05, hot: 0.35, hp: 12, cloth: true, from: { med: 5, civ: 1.5 } }),
  respirator: W('Респіратор', 'face', 2, [1, 1], { armor: 0.02, air: 0.35, fit: 0.72, breath: 0.97, hp: 40, att: ['filter'], from: { work: 5, med: 5 } }),
  divemask: W('Маска для пірнання', 'face', 1, [2, 1], { dive: true, fit: 0.2, hp: 35 }),
  gasmask: W('Протигаз', 'face', 2, [2, 2], { armor: 0.05, warm: 0.5, air: 0.5, fit: 0.9, breath: 0.92, hp: 80, att: ['filter'], from: { mil: 4, med: 2, work: 1 } }),
  hosemask: W('Протигаз «Хобот»', 'face', 2, [2, 2], { armor: 0.05, warm: 0.5, air: 0.55, fit: 0.93, breath: 0.88, hp: 90, att: ['filter1', 'filter2'], from: { mil: 2.5, med: 0.7 } }),
  rebreather: W('Ізолювальний апарат «Вдих»', 'face', 4, [2, 2], { armor: 0.08, warm: 1.5, air: 0.75, fit: 1, breath: 0.9, slow: 0.02, hp: 130, att: ['oxy', 'lining', 'filter'], from: { tac: 0.7, mil: 0.5, med: 0.5 } }),
  panomask: W('Панорамний протигаз', 'face', 3, [2, 2], { armor: 0.07, warm: 1, air: 0.6, fit: 0.97, breath: 0.94, hp: 120, att: ['filter1', 'filter2', 'lining'], from: { mil: 1.5, tac: 2 } }),
  warmask: W('Балістична маска', 'face', 3, [2, 1], { armor: 0.11, fit: 0.7, hp: 150, hard: true, att: ['lining', 'filter'], from: { tac: 2.5 } }),
  weldmask: W('Маска зварника', 'face', 2, [2, 2], { armor: 0.07, air: 0.05, hp: 90, hard: true, att: ['lining'], from: { work: 4 } }),
  hockeymask: W('Воротарська маска', 'face', 2, [2, 1], { armor: 0.08, hp: 110, hard: true, att: ['lining'], from: { civ: 2 } }),
  // ---------- верх ----------
  tshirt: W('Футболка', 'under', 1, [2, 1], { armor: 0.005, warm: 1, hp: 25, cloth: true, from: { civ: 5 } }),
  telnyashka: W('Тільняшка', 'under', 1, [2, 2], { armor: 0.01, warm: 2.5, hp: 35, cloth: true, from: { civ: 2, mil: 2 } }),
  shirt: W('Картата сорочка', 'under', 1, [2, 2], { cargo: [4, 1], armor: 0.01, warm: 2.5, hp: 35, cloth: true, from: { civ: 5, work: 2, hunt: 2 } }),
  sweater: W('В\'язаний светр', 'under', 1, [3, 2], { cargo: [3, 1], armor: 0.02, warm: 6, hp: 45, cloth: true, from: { civ: 5, hunt: 1 } }),
  hoodie: W('Худі', 'body', 1, [3, 2], { cargo: [5, 2], armor: 0.02, warm: 4, hp: 45, cloth: true, att: ['patch'], from: { civ: 6 } }),
  tracktop: W('Спортивна кофта', 'body', 1, [3, 2], { cargo: [4, 2], armor: 0.015, warm: 3, quiet: 0.97, hp: 40, cloth: true, from: { civ: 5 } }),
  denim: W('Джинсова куртка', 'body', 2, [3, 2], { cargo: [5, 2], armor: 0.04, warm: 4, hp: 65, cloth: true, att: ['patch', 'lining'], from: { civ: 4 } }),
  leather: W('Шкіряна куртка', 'body', 2, [3, 3], { cargo: [5, 3], armor: 0.09, warm: 5, dry: 0.5, hp: 110, cloth: true, att: ['patch', 'lining'], from: { civ: 2.5 } }),
  puffer: W('Пуховик', 'body', 2, [4, 3], { cargo: [6, 3], armor: 0.04, warm: 11, dry: 0.3, hp: 50, cloth: true, att: ['patch'], from: { civ: 3 } }),
  raincoat: W('Дощовик', 'body', 1, [3, 2], { cargo: [4, 2], armor: 0.01, warm: 2, dry: 0.95, hide: -0.08, hp: 35, att: ['lining'], from: { civ: 3, hunt: 2, work: 2 } }),
  medcoat: W('Лікарський халат', 'body', 1, [3, 2], { cargo: [5, 2], armor: 0.01, warm: 2, hide: -0.1, hp: 30, cloth: true, from: { med: 8 } }),
  workjacket: W('Робоча куртка', 'body', 2, [3, 3], { cargo: [6, 3], armor: 0.05, warm: 5, dry: 0.3, hide: -0.12, hp: 90, cloth: true, att: ['clip', 'elbow'], from: { work: 8 } }),
  vatnyk: W('Ватник', 'body', 2, [3, 3], { cargo: [5, 3], armor: 0.06, warm: 9, hp: 80, cloth: true, att: ['patch', 'elbow'], from: { work: 3, hunt: 4, civ: 1 } }),
  jacket: W('Мисливська куртка', 'body', 2, [3, 3], { cargo: [6, 4], armor: 0.06, warm: 7, dry: 0.4, hide: 0.05, hp: 85, cloth: true, att: ['clip', 'lining', 'patch'], from: { hunt: 7, civ: 2 } }),
  filmsuit: W('Накидка з плівки', 'body', 1, [2, 2], { armor: 0.005, warm: 2, dry: 0.95, seal: 0.55, set: 'film', hide: -0.05, quiet: 1.12, hp: 18, from: { hunt: 1.5, civ: 1 } }),
  liquidcoat: W('Роба ліквідатора', 'body', 2, [3, 3], { cargo: [5, 3], armor: 0.06, warm: 5, dry: 0.6, seal: 0.66, lead: 0.06, set: 'liquid', hp: 95, cloth: true, att: ['clip', 'lining', 'patch'], from: { mil: 1.5, work: 1.6, med: 1 } }),
  ecosuit: W('Костюм «Еколог»', 'body', 3, [3, 3], { cargo: [5, 3], armor: 0.07, warm: 5, dry: 1, air: 0.3, seal: 0.96, lead: 0.08, set: 'eco', hide: -0.22, breath: 0.94, slow: 0.015, hp: 110, att: ['clip', 'clip2', 'lining', 'patch'], from: { med: 1.1, mil: 0.4 } }),
  barrier: W('Комбінезон «Бар\'єр»', 'body', 4, [3, 3], { cargo: [7, 4], armor: 0.2, warm: 7, dry: 1, air: 0.28, seal: 0.92, lead: 0.16, set: 'barrier', hide: 0.05, breath: 0.95, slow: 0.02, hp: 260, hard: true, att: ['clip', 'clip2', 'lining', 'patch', 'patch2', 'elbow'], from: { tac: 0.9 } }),
  sarcophag: W('Свинцевий костюм «Саркофаг»', 'body', 4, [4, 4], { cargo: [5, 3], armor: 0.16, warm: 9, dry: 1, air: 0.3, seal: 0.97, lead: 0.36, set: 'sarco', hide: -0.12, quiet: 1.2, breath: 0.82, slow: 0.09, hp: 240, hard: true, att: ['clip', 'clip2', 'lining', 'patch', 'elbow'], from: { med: 0.35, tac: 0.35 } }),
  wetsuit: W('Гідрокостюм', 'body', 2, [3, 2], { cargo: [3, 1], armor: 0.03, warm: 5, dry: 0.9, seal: 0.7, set: 'wet', hp: 80, att: ['clip'] }),
  hazmat: W('Костюм хімзахисту', 'body', 2, [3, 3], { cargo: [4, 2], armor: 0.05, warm: 4, dry: 1, air: 0.25, seal: 0.88, set: 'hazmat', breath: 0.96, hide: -0.12, hp: 75, att: ['clip', 'lining'], from: { med: 2, mil: 1 } }),
  milcoat: W('Військовий кітель', 'body', 2, [3, 3], { cargo: [7, 4], armor: 0.09, warm: 7, dry: 0.3, hide: 0.05, hp: 110, cloth: true, att: ['clip', 'lining', 'patch', 'elbow'], from: { mil: 7 } }),
  ubacs: W('Бойова сорочка', 'under', 3, [3, 2], { cargo: [5, 2], armor: 0.07, warm: 3, quiet: 0.95, hide: 0.06, hp: 120, cloth: true, att: ['clip', 'patch', 'patch2', 'elbow'], from: { tac: 5, mil: 2 } }),
  fieldjacket: W('Польова куртка М65', 'body', 3, [3, 3], { cargo: [8, 4], armor: 0.1, warm: 8, dry: 0.5, hide: 0.06, hp: 130, cloth: true, att: ['clip', 'lining', 'patch', 'patch2', 'elbow'], from: { mil: 3, tac: 1 } }),
  gorka: W('Куртка «Гірка»', 'body', 3, [3, 3], { cargo: [8, 4], armor: 0.11, warm: 7, dry: 0.7, hide: 0.09, hp: 150, cloth: true, att: ['clip', 'lining', 'patch', 'patch2', 'elbow'], from: { mil: 2, tac: 3, hunt: 1 } }),
  winterparka: W('Зимова камуфляжна парка', 'body', 3, [4, 3], { cargo: [8, 4], armor: 0.1, warm: 13, dry: 0.7, hp: 130, cloth: true, att: ['clip', 'lining', 'patch', 'elbow'], from: { mil: 2 } }),
  ghillie: W('Маскувальний костюм «кікімора»', 'body', 3, [4, 3], { cargo: [5, 2], armor: 0.05, warm: 6, hide: 0.38, slow: 0.02, hp: 70, att: ['clip', 'lining'], from: { hunt: 0.8, tac: 1 } }),
  softshell: W('Тактичний софтшел', 'body', 4, [3, 3], { cargo: [9, 4], armor: 0.12, warm: 9, dry: 0.9, quiet: 0.92, hide: 0.08, hp: 170, cloth: true, att: ['clip', 'clip2', 'lining', 'patch', 'patch2', 'elbow'], from: { tac: 4 } }),
  embroidered: W('Вишиванка', 'under', 1, [2, 2], { armor: 0.01, warm: 2, hp: 30, cloth: true, from: { civ: 2 } }),
  suitjacket: W('Піджак', 'body', 1, [3, 2], { cargo: [4, 2], armor: 0.015, warm: 3, hp: 40, cloth: true, from: { civ: 3, med: 1 } }),
  bomber: W('Бомбер', 'body', 2, [3, 2], { cargo: [5, 3], armor: 0.05, warm: 7, dry: 0.3, hp: 75, cloth: true, att: ['patch', 'lining'], from: { civ: 3, mil: 1 } }),
  trench: W('Довгий плащ', 'body', 2, [3, 3], { cargo: [7, 3], armor: 0.04, warm: 6, dry: 0.7, hp: 70, cloth: true, att: ['lining', 'clip'], from: { civ: 2.5 } }),
  camohoodie: W('Камуфляжне худі', 'body', 2, [3, 2], { cargo: [6, 2], armor: 0.03, warm: 4.5, hide: 0.05, hp: 60, cloth: true, att: ['patch', 'elbow'], from: { hunt: 4, civ: 2 } }),
  policejacket: W('Поліцейська куртка', 'body', 2, [3, 3], { cargo: [6, 3], armor: 0.07, warm: 6, dry: 0.5, hp: 95, cloth: true, att: ['clip', 'patch', 'lining'], from: { mil: 2.5 } }),
  firecoat: W('Бойовка пожежника', 'body', 3, [4, 3], { cargo: [6, 4], armor: 0.12, warm: 9, dry: 0.95, air: 0.08, seal: 0.6, set: 'fire', hide: -0.08, slow: 0.02, hp: 190, att: ['clip', 'lining', 'patch', 'elbow'], from: { work: 1.5, med: 1.5 } }),
  stalkercoat: W('Плащ бродяги (сталкера)', 'body', 3, [3, 3], { cargo: [9, 4], armor: 0.1, warm: 7, dry: 0.9, air: 0.12, seal: 0.6, set: 'rover', hide: 0.08, hp: 130, cloth: true, att: ['clip', 'clip2', 'lining', 'patch', 'elbow'], from: { hunt: 1, tac: 2, mil: 0.5 } }),
  // ---------- жилети ----------
  hivis: W('Сигнальний жилет', 'vest', 1, [2, 2], { cargo: [3, 1], armor: 0.01, hide: -0.25, hp: 30, cloth: true, att: ['clip'], from: { work: 6 } }),
  fishvest: W('Рибальський жилет', 'vest', 2, [3, 2], { cargo: [7, 2], armor: 0.02, warm: 1, hp: 50, cloth: true, att: [...B(1), 'pouch1', 'clip', 'flask'], from: { hunt: 5, civ: 1.5 } }),
  belt: W('Ремінно-плечова система', 'vest', 2, [3, 2], { cargo: [4, 2], armor: 0.03, hp: 80, att: [...B(1), ...P(3), 'side', 'sheath', 'flask'], from: { mil: 5 } }),
  chestrig: W('Розвантаження', 'vest', 2, [3, 2], { cargo: [6, 2], armor: 0.05, warm: 0.5, hp: 90, att: [...B(1), ...P(4), 'clip', 'sheath'], from: { mil: 5, tac: 2 } }),
  smersh: W('Розвантаження «Смерш»', 'vest', 3, [3, 3], { cargo: [6, 3], armor: 0.05, hp: 120, att: [...B(1), ...P(5), 'clip', 'sheath', 'side', 'flask'], from: { mil: 2, tac: 3 } }),
  policevest: W('Поліцейський бронежилет', 'vest', 2, [3, 3], { cargo: [3, 2], armor: 0.2, warm: 2, hp: 180, hard: true, att: [...B(1), 'plate1', 'pouch1', 'pouch2', 'clip', 'patch'], from: { mil: 2, tac: 2 } }),
  platevest: W('Бронежилет', 'vest', 3, [3, 3], { cargo: [4, 2], armor: 0.26, warm: 2, hp: 260, hard: true, slow: 0.02, att: [...B(1), 'plate1', ...P(3), 'clip', 'sheath', 'side'], from: { mil: 3, tac: 2 } }),
  carrier: W('Плитоноска', 'vest', 4, [3, 3], { cargo: [4, 2], armor: 0.14, warm: 1, hp: 240, hard: true, att: [...B(2), 'plate1', 'plate2', ...P(5), 'clip', 'clip2', 'sheath', 'side', 'patch'], from: { tac: 4 } }),
  assaultvest: W('Штурмовий бронежилет', 'vest', 4, [4, 3], { cargo: [5, 2], armor: 0.32, warm: 3, hp: 380, hard: true, slow: 0.05, att: [...B(2), 'plate1', 'plate2', 'collar', 'groin', ...P(6), 'clip', 'sheath', 'side'], from: { tac: 1.8 } }),
  leathervest: W('Шкіряна безрукавка', 'vest', 1, [2, 2], { cargo: [4, 1], armor: 0.05, warm: 1.5, hp: 70, cloth: true, att: ['patch'], from: { civ: 2.5 } }),
  leadapron: W('Свинцевий фартух', 'vest', 2, [3, 3], { cargo: [3, 2], armor: 0.07, warm: 1.5, lead: 0.26, slow: 0.05, hp: 120, hard: true, att: ['clip', 'lining'], from: { med: 1.6, work: 0.6 } }),
  lifevest: W('Рятувальний жилет', 'vest', 1, [3, 2], { cargo: [2, 1], armor: 0.05, warm: 2.5, hide: -0.18, hp: 55, cloth: true, att: ['clip'], from: { hunt: 2, work: 1.5 } }),
  sniperrig: W('Розвантаження снайпера', 'vest', 3, [3, 2], { cargo: [6, 3], armor: 0.04, hide: 0.05, quiet: 0.97, hp: 110, cloth: true, att: [...B(1), ...P(4), 'clip', 'clip2', 'sheath', 'flask', 'patch'], from: { tac: 2, mil: 1 } }),
  // ---------- руки ----------
  gloves: W('Робочі рукавиці', 'hands', 1, [2, 1], { armor: 0.03, warm: 2, hp: 50, att: ['insert'], from: { work: 7, civ: 1, hunt: 2 } }),
  woolgloves: W('В\'язані рукавички', 'hands', 1, [2, 1], { armor: 0.005, warm: 3, hp: 25, from: { civ: 4 } }),
  mittens: W('Хутряні рукавиці', 'hands', 2, [2, 1], { armor: 0.02, warm: 5, hp: 50, from: { hunt: 3, civ: 1 } }),
  rubbergloves: W('Гумові рукавички', 'hands', 1, [1, 1], { armor: 0.005, warm: 0.5, air: 0.08, seal: 0.75, hp: 15, from: { med: 7 } }),
  sealgloves: W('Рукавиці з манжетами', 'hands', 2, [2, 1], { armor: 0.03, warm: 2, dry: 1, seal: 0.93, hp: 70, att: ['insert'], from: { med: 2.5, mil: 1.2, work: 1 } }),
  leathergloves: W('Шкіряні рукавички', 'hands', 2, [2, 1], { armor: 0.035, warm: 3, hp: 70, att: ['insert'], from: { civ: 2, hunt: 3 } }),
  tacgloves: W('Тактичні рукавички', 'hands', 3, [2, 1], { armor: 0.045, warm: 2.5, hp: 90, att: ['insert', 'knuckle'], from: { mil: 3, tac: 4 } }),
  armorgloves: W('Штурмові рукавиці', 'hands', 4, [2, 1], { armor: 0.07, warm: 3, hp: 130, att: ['insert', 'knuckle', 'patch'], from: { tac: 2 } }),
  mitts: W('Мітенки', 'hands', 1, [2, 1], { armor: 0.01, warm: 1.5, hp: 30, from: { civ: 3, hunt: 1 } }),
  firegloves: W('Рукавиці пожежника', 'hands', 3, [2, 1], { armor: 0.05, warm: 4, hp: 120, att: ['insert', 'knuckle'], from: { work: 1.5, med: 1 } }),
  // ---------- штани ----------
  wetpants: W('Штани гідрокостюма', 'legs', 2, [2, 2], { cargo: [3, 1], armor: 0.025, warm: 4, dry: 0.9, seal: 0.7, set: 'wet', hp: 80, att: ['insole'] }),
  shorts: W('Шорти', 'legs', 1, [2, 1], { cargo: [4, 1], armor: 0.005, warm: 0.5, hp: 25, cloth: true, from: { civ: 2 } }),
  jeans: W('Джинси', 'legs', 1, [2, 2], { cargo: [5, 2], armor: 0.02, warm: 2.5, hp: 55, cloth: true, from: { civ: 7 } }),
  slacks: W('Брюки', 'legs', 1, [2, 2], { cargo: [4, 2], armor: 0.01, warm: 2, hp: 35, cloth: true, from: { civ: 4, med: 4 } }),
  trackpants: W('Спортивні штани', 'legs', 1, [2, 2], { cargo: [4, 2], armor: 0.01, warm: 2.5, quiet: 0.97, hp: 40, cloth: true, from: { civ: 5 } }),
  workpants: W('Робочий комбінезон', 'legs', 2, [2, 3], { cargo: [6, 3], armor: 0.04, warm: 4, hp: 95, cloth: true, att: ['knee'], from: { work: 8 } }),
  leatherpants: W('Шкіряні штани', 'legs', 2, [2, 2], { cargo: [4, 2], armor: 0.07, warm: 3.5, dry: 0.5, hp: 100, cloth: true, att: ['knee'], from: { civ: 1.5 } }),
  wadded: W('Ватяні штани', 'legs', 2, [3, 2], { cargo: [5, 2], armor: 0.05, warm: 7, hp: 75, cloth: true, att: ['knee'], from: { hunt: 3, work: 2 } }),
  cargopants: W('Штани карго', 'legs', 2, [2, 3], { cargo: [6, 3], armor: 0.05, warm: 3.5, hp: 85, cloth: true, att: ['flask', 'sheath', 'knee'], from: { hunt: 5, mil: 3, civ: 2 } }),
  filmpants: W('Штани з плівки', 'legs', 1, [2, 1], { armor: 0.005, warm: 1.5, dry: 0.95, seal: 0.55, set: 'film', quiet: 1.08, hp: 18, from: { hunt: 1.2, civ: 0.7 } }),
  liquidpants: W('Штани ліквідатора', 'legs', 2, [2, 3], { cargo: [5, 3], armor: 0.045, warm: 4, dry: 0.6, seal: 0.66, lead: 0.03, set: 'liquid', hp: 90, cloth: true, att: ['knee'], from: { mil: 1.3, work: 1.4, med: 0.8 } }),
  ecopants: W('Штани «Еколог»', 'legs', 3, [2, 3], { cargo: [5, 3], armor: 0.05, warm: 4, dry: 1, air: 0.1, seal: 0.96, lead: 0.05, set: 'eco', hide: -0.1, hp: 105, att: ['knee', 'sheath', 'pouch1'], from: { med: 1, mil: 0.4 } }),
  barrierpants: W('Штани «Бар\'єр»', 'legs', 4, [2, 3], { cargo: [7, 3], armor: 0.13, warm: 5, dry: 1, air: 0.1, seal: 0.92, lead: 0.09, set: 'barrier', hide: 0.03, slow: 0.01, hp: 230, hard: true, att: ['flask', 'sheath', 'side', 'knee', 'pouch1', 'pouch2'], from: { tac: 0.8 } }),
  sarcopants: W('Свинцеві штани «Саркофаг»', 'legs', 4, [3, 3], { cargo: [4, 3], armor: 0.1, warm: 6, dry: 1, air: 0.1, seal: 0.97, lead: 0.19, set: 'sarco', slow: 0.05, quiet: 1.1, hp: 210, hard: true, att: ['flask', 'sheath', 'knee', 'pouch1', 'pouch2'], from: { med: 0.3, tac: 0.3 } }),
  rubberpants: W('Гумові штани', 'legs', 2, [2, 3], { cargo: [3, 2], armor: 0.04, warm: 3, dry: 1, air: 0.1, seal: 0.88, set: 'hazmat', hp: 70, from: { med: 1.5, hunt: 1.5, mil: 1 } }),
  milpants: W('Армійські штани', 'legs', 2, [2, 3], { cargo: [6, 4], armor: 0.06, warm: 4, dry: 0.3, hide: 0.03, hp: 105, cloth: true, att: ['flask', 'sheath', 'knee'], from: { mil: 7 } }),
  gorkapants: W('Штани «Гірка»', 'legs', 3, [2, 3], { cargo: [7, 4], armor: 0.08, warm: 5, dry: 0.7, hide: 0.05, hp: 140, cloth: true, att: ['flask', 'sheath', 'knee', 'pouch1'], from: { mil: 1.5, tac: 3, hunt: 1 } }),
  winterpants: W('Зимові камуфляжні штани', 'legs', 3, [3, 3], { cargo: [6, 4], armor: 0.07, warm: 8, dry: 0.6, hp: 115, cloth: true, att: ['sheath', 'knee', 'pouch1'], from: { mil: 2 } }),
  combatpants: W('Бойові штани', 'legs', 4, [2, 3], { cargo: [7, 4], armor: 0.1, warm: 4.5, dry: 0.5, hide: 0.05, hp: 160, cloth: true, att: ['flask', 'sheath', 'side', 'knee', 'pouch1', 'pouch2'], from: { tac: 4 } }),
  camoshorts: W('Камуфляжні шорти', 'legs', 1, [2, 1], { cargo: [5, 2], armor: 0.01, warm: 0.5, hide: 0.02, hp: 40, cloth: true, from: { hunt: 2, civ: 1 } }),
  skipants: W('Лижні штани', 'legs', 2, [3, 2], { cargo: [5, 2], armor: 0.04, warm: 8, dry: 0.8, hp: 70, cloth: true, att: ['knee'], from: { civ: 2, hunt: 1 } }),
  policepants: W('Поліцейські штани', 'legs', 2, [2, 3], { cargo: [6, 3], armor: 0.05, warm: 3.5, dry: 0.2, hp: 90, cloth: true, att: ['sheath', 'knee'], from: { mil: 2.5 } }),
  firepants: W('Штани пожежника', 'legs', 3, [3, 3], { cargo: [6, 3], armor: 0.09, warm: 6, dry: 0.95, seal: 0.6, set: 'fire', hide: -0.04, hp: 170, att: ['knee', 'side', 'sheath'], from: { work: 1.5, med: 1 } }),
  stalkerpants: W('Штани бродяги (сталкера)', 'legs', 3, [2, 3], { cargo: [8, 4], armor: 0.07, warm: 4.5, dry: 0.6, air: 0.05, seal: 0.55, set: 'rover', hide: 0.05, hp: 130, cloth: true, att: ['flask', 'sheath', 'knee', 'pouch1'], from: { hunt: 1, tac: 2, mil: 0.5 } }),
  // ---------- взуття ----------
  flippers: W('Ласти', 'feet', 1, [2, 2], { fins: 1.8, slow: 0.16, quiet: 1.35, dry: 0.3, hp: 40 }),
  shoes: W('Туфлі', 'feet', 1, [2, 1], { armor: 0.005, warm: 0.5, quiet: 1.1, hp: 30, from: { civ: 4, med: 4 } }),
  sneakers: W('Кросівки', 'feet', 1, [2, 1], { quiet: 0.7, warm: 0.5, hp: 40, att: ['insole'], from: { civ: 7 } }),
  gumboots: W('Гумові чоботи', 'feet', 1, [2, 2], { armor: 0.02, warm: 1, dry: 1, seal: 0.82, hp: 55, att: ['insole'], from: { hunt: 5, work: 3, civ: 1, med: 1 } }),
  sealboots: W('Чоботи «Бахіла»', 'feet', 2, [2, 2], { armor: 0.035, warm: 2, dry: 1, seal: 0.95, lead: 0.03, quiet: 1.08, hp: 100, att: ['insole', 'sheath'], from: { med: 1.6, mil: 1.4, work: 0.8 } }),
  valenky: W('Валянки', 'feet', 1, [2, 2], { armor: 0.02, warm: 7, quiet: 0.75, hp: 45, from: { hunt: 2, civ: 1 } }),
  hiking: W('Трекінгові черевики', 'feet', 2, [2, 2], { armor: 0.03, warm: 2.5, dry: 0.6, quiet: 0.88, hp: 90, att: ['insole'], from: { civ: 2, hunt: 5 } }),
  workboots: W('Робочі черевики зі сталевим носком', 'feet', 2, [2, 2], { armor: 0.05, warm: 2, dry: 0.4, quiet: 1.1, hp: 110, att: ['insole'], from: { work: 7 } }),
  kirza: W('Кирзові чоботи', 'feet', 2, [2, 2], { armor: 0.045, warm: 2.5, dry: 0.8, quiet: 1.05, hp: 100, att: ['insole', 'sheath'], from: { mil: 4, work: 2 } }),
  boots: W('Військові черевики', 'feet', 2, [2, 2], { armor: 0.05, warm: 2, dry: 0.5, hp: 110, att: ['insole', 'sheath'], from: { mil: 7, hunt: 1 } }),
  winterboots: W('Зимові берці', 'feet', 3, [2, 2], { armor: 0.055, warm: 5.5, dry: 0.8, hp: 130, att: ['insole', 'sheath'], from: { mil: 2 } }),
  tacshoes: W('Тактичні кросівки', 'feet', 3, [2, 1], { armor: 0.03, warm: 1.5, dry: 0.4, quiet: 0.6, hp: 95, att: ['insole', 'sheath'], from: { tac: 3 } }),
  assaultboots: W('Штурмові берці', 'feet', 4, [2, 2], { armor: 0.08, warm: 3, dry: 0.8, quiet: 0.82, hp: 170, att: ['insole', 'sheath', 'shin'], from: { tac: 3 } }),
  plimsolls: W('Кеди', 'feet', 1, [2, 1], { quiet: 0.74, warm: 0.3, hp: 30, att: ['insole'], from: { civ: 5 } }),
  cowboyboots: W('Козаки', 'feet', 2, [2, 2], { armor: 0.035, warm: 1.5, dry: 0.5, quiet: 1.12, hp: 90, att: ['insole', 'sheath'], from: { civ: 2 } }),
  desertboots: W('Пустельні берці', 'feet', 3, [2, 2], { armor: 0.05, warm: 1.5, dry: 0.3, quiet: 0.8, hp: 125, att: ['insole', 'sheath'], from: { mil: 1.5, tac: 2 } }),
  fireboots: W('Чоботи пожежника', 'feet', 3, [2, 2], { armor: 0.07, warm: 3, dry: 1, quiet: 1.1, hp: 160, att: ['insole', 'sheath'], from: { work: 1.5, med: 1 } }),
  // ---------- спина ----------
  scuba: W('Акваланг «Тритон»', 'back', 3, [3, 4], { cargo: [3, 2], slow: 0.05, hp: 140, hard: true, att: ['airtank', 'strap'] }),
  sling: W('Сумка через плече', 'back', 1, [2, 2], { cargo: [5, 3], hp: 40, att: [...B(1)], from: { civ: 4, med: 2 } }),
  sack: W('Речовий мішок', 'back', 1, [3, 3], { cargo: [6, 4], hp: 50, att: [...B(1), 'strap'], from: { hunt: 3, work: 3, mil: 2 } }),
  schoolbag: W('Шкільний рюкзак', 'back', 1, [3, 3], { cargo: [6, 4], hp: 50, att: [...B(1), 'flask'], from: { civ: 5 } }),
  sportbag: W('Спортивна сумка', 'back', 1, [4, 3], { cargo: [7, 4], hp: 55, slow: 0.02, att: [...B(1)], from: { civ: 3 } }),
  medpack: W('Рюкзак медика', 'back', 2, [3, 4], { cargo: [6, 6], hp: 85, hide: -0.05, att: [...B(2), ...P(2), 'patch', 'rain'], from: { med: 4 } }),
  huntpack: W('Мисливський рюкзак', 'back', 2, [4, 4], { cargo: [7, 5], hp: 90, hide: 0.02, att: [...B(2), 'pouch1', 'flask', 'strap', 'rain'], from: { hunt: 5 } }),
  backpack: W('Туристичний рюкзак', 'back', 2, [4, 4], { cargo: [7, 6], hp: 90, att: [...B(2), ...P(2), 'flask', 'strap', 'rain'], from: { civ: 1.5, hunt: 3 } }),
  milpack: W('Армійський рюкзак', 'back', 3, [4, 5], { cargo: [8, 7], hp: 130, att: [...B(3), ...P(3), 'flask', 'strap', 'rain'], from: { mil: 4 } }),
  assaultpack: W('Штурмовий рюкзак', 'back', 3, [3, 4], { cargo: [7, 6], hp: 150, hide: 0.02, att: [...B(3), ...P(4), 'flask', 'patch', 'rain'], from: { tac: 3, mil: 1 } }),
  raidpack: W('Рейдовий рюкзак', 'back', 4, [4, 5], { cargo: [8, 8], hp: 180, slow: 0.02, att: [...B(4), ...P(4), 'flask', 'flask2', 'strap', 'rain', 'patch', 'clip'], from: { tac: 1.8 } }),
  // ---------- ремені для активаторів ----------
  ropebelt: W('Ремінь із мотузки', 'waist', 1, [2, 1], { hp: 30, att: ['activator', 'sheath'], from: { hunt: 1.5, work: 1 } }),
  tacbelt: W('Тактичний ремінь', 'waist', 2, [2, 1], { armor: 0.01, hp: 90, att: ['activator', 'side', 'sheath', 'case1'], from: { mil: 3, work: 1 } }),
  seekerbelt: W('Ремінь шукача', 'waist', 3, [2, 1], { armor: 0.02, hp: 130, att: ['activator', 'side', 'sheath', 'case1', 'case2'], from: { tac: 2, mil: 0.7, med: 0.6 } }),
  leadbelt: W('Екранований ремінь', 'waist', 4, [2, 2], { armor: 0.03, hp: 190, slow: 0.01, att: ['activator', 'side', 'sheath', 'case1', 'case2', 'case3'], from: { tac: 0.9 } }),
  courier: W('Сумка кур\'єра', 'back', 1, [4, 4], { cargo: [6, 6], hp: 45, slow: 0.03, hide: -0.12, att: [...B(1)], from: { civ: 2 } }),
  // ---------- друга хвиля: найманці, важкі набори, саморобки ----------
  pilotka: W('Пілотка', 'head', 1, [2, 1], { armor: 0.005, warm: 1, hp: 25, cloth: true, from: { mil: 3, civ: 1 } }),
  wolfhat: W('Шапка з вовчої голови', 'head', 2, [2, 2], { armor: 0.05, warm: 8, dry: 0.4, hide: 0.04, hp: 70, cloth: true, att: ['patch'], from: { hunt: 0.4 } }),
  scraphelm: W('Шолом із відра', 'head', 2, [2, 2], { armor: 0.12, warm: 0.5, hp: 120, hard: true, dry: 0.7, quiet: 1.06, att: ['lamp'], from: { work: 0.3 } }),
  bastion: W('Шолом «Бастіон»', 'head', 4, [2, 2], { armor: 0.3, warm: 2, hp: 400, hard: true, dry: 1, slow: 0.035, att: ['visor', 'lamp', 'ears', 'patch'], from: { tac: 0.7 } }),
  skullmask: W('Балаклава «Череп»', 'face', 1, [1, 1], { armor: 0.01, warm: 1.5, hide: 0.01, hp: 30, cloth: true, from: { mil: 1.5, civ: 1 } }),
  irongrin: W('Залізна маска «Оскал»', 'face', 3, [2, 2], { armor: 0.13, fit: 0.6, hp: 190, hard: true, att: ['lining', 'filter'], from: { tac: 0.8 } }),
  mercjacket: W('Куртка найманця', 'body', 3, [3, 3], { cargo: [8, 4], armor: 0.12, warm: 6, dry: 0.6, quiet: 0.94, hide: 0.07, hp: 150, cloth: true, att: ['clip', 'clip2', 'lining', 'patch', 'elbow'], from: { tac: 2.5, mil: 0.5 } }),
  furcoat: W('Кожух', 'body', 2, [4, 3], { cargo: [5, 3], armor: 0.08, warm: 14, dry: 0.4, hp: 110, cloth: true, att: ['patch', 'clip'], from: { hunt: 2, civ: 1 } }),
  hidearmor: W('Шкіряний обладунок', 'body', 2, [3, 3], { cargo: [4, 3], armor: 0.15, warm: 5, dry: 0.4, hp: 150, cloth: true, att: ['clip', 'elbow', 'patch'], from: { hunt: 0.3 } }),
  exosuit: W('Екзокостюм «Віл»', 'body', 4, [4, 4], { cargo: [9, 4], armor: 0.24, warm: 5, dry: 0.8, quiet: 1.14, slow: -0.05, set: 'ox', hp: 360, hard: true, att: ['clip', 'clip2', 'lining', 'patch', 'patch2', 'elbow'], from: { tac: 0.35 } }),
  bandolier: W('Патронташ', 'vest', 1, [2, 1], { cargo: [6, 1], armor: 0.01, hp: 50, cloth: true, att: ['clip'], from: { hunt: 4 } }),
  scrapvest: W('Жилет зі швелера', 'vest', 2, [3, 3], { cargo: [3, 1], armor: 0.17, hp: 200, hard: true, slow: 0.045, quiet: 1.08, att: [...B(1), 'pouch1', 'clip'], from: { work: 0.3 } }),
  tyrevest: W('Обладунок із шин', 'vest', 1, [3, 3], { cargo: [2, 1], armor: 0.12, warm: 2, dry: 0.3, hp: 140, slow: 0.04, from: { work: 0.3 } }),
  gunnerrig: W('Розвантаження кулеметника', 'vest', 3, [4, 3], { cargo: [8, 3], armor: 0.08, hp: 170, slow: 0.02, att: [...B(1), ...P(5), 'clip', 'sheath', 'side'], from: { mil: 1.2, tac: 1 } }),
  mur: W('Важкий бронежилет «Мур»', 'vest', 4, [4, 4], { cargo: [5, 2], armor: 0.38, warm: 4, hp: 520, hard: true, slow: 0.08, att: [...B(2), 'plate1', 'plate2', 'collar', 'groin', ...P(6), 'clip', 'clip2', 'side'], from: { tac: 0.6 } }),
  bikergloves: W('Мотоциклетні рукавиці', 'hands', 2, [2, 1], { armor: 0.05, warm: 2, hp: 90, att: ['insert'], from: { civ: 2 } }),
  exogloves: W('Рукавиці «Віл»', 'hands', 4, [2, 1], { armor: 0.09, warm: 2, hp: 170, hard: true, set: 'ox', att: ['insert', 'knuckle', 'patch'], from: { tac: 0.5 } }),
  mercpants: W('Штани найманця', 'legs', 3, [2, 3], { cargo: [7, 4], armor: 0.09, warm: 4, dry: 0.5, quiet: 0.96, hide: 0.05, hp: 145, cloth: true, att: ['flask', 'sheath', 'knee', 'pouch1'], from: { tac: 2.2, mil: 0.5 } }),
  hidepants: W('Шкіряні поножі', 'legs', 2, [2, 3], { cargo: [4, 2], armor: 0.1, warm: 4, dry: 0.4, hp: 120, cloth: true, att: ['sheath', 'knee'], from: { hunt: 0.3 } }),
  exolegs: W('Опори екзокостюма «Віл»', 'legs', 4, [3, 3], { cargo: [6, 3], armor: 0.16, warm: 3, dry: 0.7, quiet: 1.12, slow: -0.09, set: 'ox', hp: 300, hard: true, att: ['flask', 'sheath', 'side', 'knee', 'pouch1', 'pouch2'], from: { tac: 0.35 } }),
  mercboots: W('Черевики найманця', 'feet', 4, [2, 2], { armor: 0.07, warm: 2.5, dry: 0.7, quiet: 0.74, hp: 160, att: ['insole', 'sheath', 'shin'], from: { tac: 1.6 } }),
  furboots: W('Унти', 'feet', 2, [2, 2], { armor: 0.03, warm: 9, dry: 0.4, quiet: 0.78, hp: 75, att: ['insole'], from: { hunt: 1.5 } }),
  framepack: W('Рюкзак на рамі «Верблюд»', 'back', 4, [5, 5], { cargo: [9, 10], hp: 170, slow: 0.045, hide: -0.05, att: [...B(4), ...P(4), 'flask', 'flask2', 'strap', 'rain'], from: { mil: 0.5, tac: 0.5 } }),
  gunbelt: W('Ремінь із кобурою', 'waist', 2, [2, 1], { gives: 'holster', cargo: [3, 1], armor: 0.01, hp: 90, att: ['activator', 'sheath'], from: { civ: 0.8, mil: 1.5 } }),
  toolbelt: W('Монтажний пояс', 'waist', 2, [3, 1], { gives: 'loop', cargo: [5, 1], hp: 90, att: ['activator', 'side'], from: { work: 3 } }),
  basket: W('Плетений кошик', 'back', 1, [3, 3], { cargo: [5, 5], hp: 35, slow: 0.02, att: [...B(1)], from: { hunt: 3, civ: 1 } }),
  duffel: W('Армійський баул', 'back', 2, [4, 4], { cargo: [8, 6], hp: 100, slow: 0.03, att: [...B(2), 'strap', 'patch', 'rain'], from: { mil: 3 } }),
  expedition: W('Експедиційний рюкзак', 'back', 4, [5, 5], { cargo: [8, 10], hp: 150, slow: 0.05, hide: -0.04, att: [...B(4), ...P(2), 'flask', 'flask2', 'strap', 'rain'], from: { hunt: 0.8, tac: 0.5 } }),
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
  headlamp: M('Ліхтар на шолом', 'lamp', [1, 1], { light: true, beam: { lvl: 1, power: 20, range: 45, angle: 0.66, tint: '#fff0d0', life: 2400 }, from: { work: 5, hunt: 3, mil: 2, civ: 1 } }),
  helmlamp: M('Нашоломний ліхтар «Шахтар»', 'lamp', [2, 1], { light: true, beam: { lvl: 2, power: 34, range: 65, angle: 0.62, tint: '#fff3dc', life: 2100 }, from: { work: 3, mil: 1.5, tac: 1 } }),
  helmlamp2: M('Подвійний нашоломний ліхтар', 'lamp', [2, 1], { light: true, beam: { lvl: 3, power: 56, range: 95, angle: 0.6, tint: '#f1f6ff', life: 1700 }, from: { tac: 1.6, work: 0.5 } }),
  nvg1: M('ПНБ «Сова»', 'lamp', [2, 1], { nv: 1, nvLife: 1500, slow: 0.005, from: { mil: 2, hunt: 0.6 } }),
  nvg3: M('ПНБ «Пугач»', 'lamp', [2, 2], { nv: 3, nvLife: 2400, from: { tac: 0.5 } }),
  nvg: M('ПНБ «Сич»', 'lamp', [2, 1], { nv: 2, nvLife: 1800, from: { tac: 2, mil: 0.7 } }),
  headset: M('Активні навушники', 'ears', [2, 1], { hear: true, from: { tac: 2.5, mil: 1 } }),
  helmetcover: M('Камуфляжний чохол на шолом', 'cover', [1, 1], { hide: 0.05, warm: 0.5, from: { mil: 4, tac: 2 } }),
  // фільтри: air тримає отруту, hot радіоактивний пил, life: секунд у брудному повітрі
  filter: M('Фільтр до протигаза', 'filter', [1, 1], { air: 0.4, hot: 0.68, life: 780, from: { mil: 4, med: 4, work: 1 } }),
  filterdust: M('Протипиловий фільтр «П-1»', 'filter', [1, 1], { air: 0.1, hot: 0.93, life: 1100, from: { mil: 1.8, med: 2.4, work: 1.6 } }),
  filtergas: M('Газовий фільтр «Г-2»', 'filter', [1, 1], { air: 0.65, hot: 0.4, life: 900, from: { mil: 1.8, med: 2, tac: 1 } }),
  filtercombo: M('Комбінований фільтр «К-3»', 'filter', [1, 1], { air: 0.62, hot: 0.92, life: 1500, from: { mil: 0.6, med: 0.7, tac: 1.2 } }),
  filterrag: M('Саморобний фільтр', 'filter', [1, 1], { air: 0.18, hot: 0.5, life: 300, from: { work: 0.5 } }),
  airtank: M('Балон стисненого повітря', 'airtank', [1, 3], { life: 540 }),
  oxycell: M('Кисневий патрон', 'oxy', [1, 2], { air: 1, hot: 0.99, life: 700, from: { mil: 0.5, med: 0.7, tac: 0.8 } }),
  leadlining: M('Свинцева підкладка', 'lining', [2, 1], { lead: 0.13, warm: 1, slow: 0.025, from: { med: 0.7, tac: 0.7, mil: 0.4 } }),
  chitin: M('Пластина панцирника', 'plate', [2, 2], { armor: 0.17, hp: 240, hard: true, slow: 0.015, from: { hunt: 0.1 } }),
  hogplate: M('Наріст січкаря', 'plate', [2, 2], { armor: 0.12, lead: 0.05, hp: 190, hard: true, slow: 0.02, from: { hunt: 0.25 } }),
  fleece: M('Флісова підкладка', 'lining', [2, 1], { warm: 4, from: { civ: 2, hunt: 3, mil: 2 } }),
  membrane: M('Непромокальна підкладка', 'lining', [2, 1], { warm: 1, dry: 0.6, from: { hunt: 2, tac: 2, mil: 1 } }),
  flagpatch: M('Шеврон із прапором', 'patch', [1, 1], { from: { mil: 4, tac: 2 } }),
  medpatch: M('Шеврон медика', 'patch', [1, 1], { from: { med: 3, mil: 1 } }),
  elbowpads: M('Налокітники', 'elbow', [2, 1], { armor: 0.03, hp: 90, hard: true, from: { mil: 3, tac: 3, work: 1 } }),
  kneepads: M('Наколінники', 'knee', [2, 1], { armor: 0.035, hp: 100, hard: true, from: { mil: 3, tac: 3, work: 3 } }),
  shinguards: M('Щитки на гомілки', 'shin', [2, 2], { armor: 0.04, hp: 110, hard: true, from: { tac: 2 } }),
  liners: M('Теплі вкладиші', 'insert', [1, 1], { warm: 2.5, from: { hunt: 2, mil: 2, civ: 1 } }),
  knuckles: M('Накладки на кісточки', 'knuckle', [1, 1], { armor: 0.02, hp: 80, hard: true, from: { tac: 3 } }),
  insoles: M('М\'які устілки', 'insole', [1, 1], { warm: 1, quiet: 0.86, from: { civ: 3, tac: 1, work: 1 } }),
  woolsoles: M('Вовняні устілки', 'insole', [1, 1], { warm: 3, quiet: 0.94, from: { hunt: 3, mil: 1 } }),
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
export const TIERS = ['', 'I', 'II', 'III', 'IV'];
