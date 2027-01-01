import { HAVEN } from './config.js';
import { SPECIES } from './animals.js';
import { KINDS } from './zombies.js';
import { hash2, makeRng } from './rng.js';
import { walkAt } from './walks.js';

/*
 * Безпечна зона: де не стріляють, куди не заходять зомбі та хижаки й де живуть торговці: селище новачків біля Кордону (завжди перше), КПП «Дитятки» і дві бази за периметром.
 * folk: ім'я й справа людини за id. Де саме вона сидить чи стоїть, каже споруда (person() у village.js), тож кожен у своїй хаті чи підвалі.
 * watch: пости охорони від середини зони. walks: хто ходить і якою стежкою (walks.js). Усе залежить лише від мапи, у збереженні про це нічого немає.
 */
/** Двоє поруч однією стежкою: другий відстає на lag[0] секунд. */
const file = (id, kind, name, v, [lag], path) => [0, 1].map((i) => ({ id: `${id}${i}`, kind, name, v, lag: i * lag, path }));
export const HAVENS = [
  { id: 'novice', name: 'Селище новачків', x: -896, z: 10299, r: 56, start: { x: -690, z: 10307, yaw: Math.PI / 2 }, folk: [
    { id: 'pavuk', kind: 'general', name: 'Павук' }, { id: 'nina', kind: 'medic', name: 'Лікарка Ніна' }, { id: 'porokh', kind: 'arms', name: 'Порох' }, { id: 'hvynt', kind: 'mech', name: 'Гвинт' }, { id: 'mlynar', kind: 'bar', name: 'Мельник' }, { id: 'orest', kind: 'sci', name: 'Доцент Орест' }, { id: 'hnat', kind: 'elder', name: 'Дід Гнат' },
    { id: 'sirnyk', kind: 'novice', name: 'Сірник' }, { id: 'zhuk', kind: 'novice', name: 'Жук' }, { id: 'lom', kind: 'novice', name: 'Лом' }, { id: 'kulko', kind: 'novice', name: 'Кулько' }, { id: 'sonya', kind: 'novice', name: 'Соня' }, { id: 'tysha', kind: 'novice', name: 'Тиша' },
  ], watch: [[-49, 4], [49, 4], [-22, 34], [22, 36], [-30, -32], [6, -36]] },
  { id: 'kpp', name: 'КПП «Дитятки»', x: -1078, z: 11718, r: 74, folk: [
    { id: 'kpnach', kind: 'soldier', name: 'Капітан Ярий' }, { id: 'kpcher', kind: 'soldier', name: 'Черговий Бас' }, { id: 'kpzv', kind: 'soldier', name: 'Зв\'язківець Тихий' }, { id: 'kpson', kind: 'soldier', name: 'Рядовий Ковдра' }, { id: 'kpist', kind: 'soldier', name: 'Рядовий Ложка' }, { id: 'kpv1', kind: 'soldier', name: 'Рядовий Грак' }, { id: 'kpv2', kind: 'soldier', name: 'Рядовий Струна' }, { id: 'kpv3', kind: 'soldier', name: 'Сержант Кряж' }, { id: 'kphim2', kind: 'scientist', name: 'Дозиметрист Клим' }, { id: 'kpmed', kind: 'soldier', name: 'Санінструкторка Мавка' },
  ], watch: [[-12, 50], [-32, 50], [14, -49], [34, -49], [-5, 9], [10, -9], [14, -62], [34, -62], [-12, 60], [-33, 60], [-44, 41]], walks: [
    ...file('kpat', 'guard', 'Вартовий', 1.2, [1.7, 0], [[-44, -34, 6], [40, -34, 4], [40, 13, 6], [-44, 13]]), ...file('kpyard', 'guard', 'Вартовий', 1.15, [1.7, 0], [[-46, 49.5, 5], [-39, 49.5], [-39, 40], [-39, 37, 8], [-40.5, 17, 4], [-39, 37], [-39, 49.5]]),
    { id: 'kpog', kind: 'soldier', armed: true, name: 'Рядовий Дозор', v: 1.3, path: [[2, 3, 9, 1.57, 'craft'], [2, -14], [-6, -25, 7, 0], [2, -14]] }, { id: 'kpvod', kind: 'soldier', name: 'Водій Клаксон', v: 1.4, path: [[36.2, 18.5, 14, 3.14, 'craft'], [36.2, 15], [45.6, 15], [45.6, 19, 16, 3.14, 'kneel'], [45.6, 15], [55, 15], [55, 18, 9, -1.57], [55, 15], [36.2, 15]] },
    { id: 'kpnosh', kind: 'soldier', name: 'Рядовий Меткий', v: 1.9, path: [[-50, 14, 7, 1.57, 'kneel'], [-42, 8], [-24, 14], [2, 14], [2, 32, 8, -1.57], [2, 14], [-24, 14], [-42, 8]] }, { id: 'kphim', kind: 'scientist', name: 'Дозиметристка Рута', v: 1.1, path: [[-33, -40.5, 12, 0, 'craft'], [-33, -36, 5, 0, 'kneel'], [-12, -37, 9, 0, 'craft'], [-33, -36]] }, { id: 'kins', kind: 'soldier', name: 'Сержант Мороз', v: 1.1, path: [[-6, 9, 14, 0, 'craft'], [-6, 20, 5], [-17, 46, 12, 3.14], [-6, 20]] }] },
  { id: 'science', name: 'Дитятки-3', x: -800, z: 12770, r: 122, folk: [
    { id: 'ilona', kind: 'sci', name: 'Професорка Ілона' }, { id: 'savych', kind: 'medic', name: 'Лікар Савич' }, { id: 'halya', kind: 'bar', name: 'Кухарка Галя' }, { id: 'tymish', kind: 'general', name: 'Завгосп Тиміш' },
    { id: 'hai', kind: 'scientist', name: 'Академік Гай' }, { id: 'yurko', kind: 'scientist', name: 'Лаборант Юрко' }, { id: 'vira', kind: 'scientist', name: 'Біологиня Віра' }, { id: 'bohdan', kind: 'scientist', name: 'Зоолог Богдан' }, { id: 'panas', kind: 'scientist', name: 'Радист Панас' }, { id: 'stepan', kind: 'scientist', name: 'Черговий Степан' }, { id: 'lab1', kind: 'scientist', name: 'Інженерка Дарка' }, { id: 'lab2', kind: 'scientist', name: 'Технік Левко' },
  ], watch: [[-87, -14], [-87, 14], [-24, -29], [36, -24]], walks: [
    ...file('spat', 'guard', 'Охоронець', 1.2, [1.7, 0], [[-88, -60, 5], [73, -60, 5], [73, 71, 5], [-88, 71, 5]]),
    { id: 'hod1', kind: 'scientist', name: 'Аспірант Тарас', v: 1.15, path: [[-17, -29, 9], [-17, -6], [-19.5, 12], [-19.5, 31, 16, 1.57, 'kneel'], [-7, 31, 10, 0, 'craft'], [-19.5, 31], [-19.5, 12], [-17, -6]] },
    { id: 'hod2', kind: 'scientist', name: 'Геологиня Мар\'яна', v: 1.25, path: [[36, -32, 15, -1.57, 'craft'], [32, -6], [6, -6], [6, -28, 11], [6, -6], [32, -6]] },
    { id: 'hod3', kind: 'scientist', name: 'Дозиметрист Лесь', v: 0.9, path: [[-50, -24, 8, 0, 'kneel'], [-40, -12, 6, 0, 'craft'], [-50, 14, 8, 0, 'kneel'], [-64, 32, 7, 0, 'craft'], [-76, 12, 6, 0, 'kneel']] },
    { id: 'hod4', kind: 'scientist', name: 'Водій Петро', v: 1.2, path: [[-61, 36, 20, 3.14, 'craft'], [-40, 32], [-40, 6], [32, 6], [36, 12, 18, 3.14, 'craft'], [32, 6], [-40, 6], [-40, 32]] },
    // метушня: хто з пробами, хто з теками, хто спізнюється на нараду
    { id: 'mas1', kind: 'scientist', name: 'Лаборантка Оля', v: 1.9, path: [[-17, -30, 4], [-17, -10], [30, -10], [33, -27, 6, 0, 'craft'], [30, -10], [-17, -10]] }, { id: 'mas2', kind: 'scientist', name: 'Технік Саша', v: 1.6, path: [[-24, 31, 6, 0, 'craft'], [-15, 31, 4, 3.14], [-6, 31, 7, 3.14, 'craft'], [3, 31, 5, 0, 'kneel']] },
    { id: 'mas3', kind: 'scientist', name: 'Ботанік Зиновій', v: 1.7, path: [[52, -23, 8, 0, 'craft'], [44, -10], [12, -7], [12, 10], [-6, 18, 8, 3.14, 'craft'], [12, 10], [12, -7], [44, -10]] }, ...file('mas4', 'scientist', 'Аспірант', 1.3, [0.9, 0], [[-40, -10.5, 3], [30, -10.5, 5], [30, 6.5], [-33, 6.5, 4]]),
    { id: 'mas6', kind: 'scientist', name: 'Посильна Ліда', v: 2.7, path: [[-20, -30, 3], [-20, -7], [-66, -7], [-66, 30, 4], [-66, -7], [-20, -7]] }, { id: 'mas7', kind: 'scientist', name: 'Хімік Орися', v: 1.5, path: [[75, 4, 9, -1.57, 'craft'], [75, -4], [40, -4], [40, 5], [75, 3]] },
    { id: 'mas8', kind: 'scientist', name: 'Пілот Марко', v: 1.4, path: [[41, 36, 12, -1.57, 'craft'], [41, 23], [29, 23], [29, 50, 7, 0], [41, 50, 6, -1.57, 'kneel']] }, { id: 'mas9', kind: 'scientist', name: 'Радіофізик Юліан', v: 1.6, path: [[-14, -62, 12, 0, 'craft'], [72, -62, 12, 0, 'craft']] },
    { id: 'mas10', kind: 'scientist', name: 'Лаборант Нестор', v: 2.1, path: [[3, 17.5, 4, 3.14], [-15, 17.5, 5, 3.14, 'craft'], [-24, 17.5, 4, 3.14], [-28, 11], [-28, -9], [-17, -29, 5], [-10, -9], [-10, 11]] }, { id: 'mas11', kind: 'scientist', name: 'Докторка Ванда', v: 1.25, path: [[6, -30, 8], [6, -14, 5, 1.57, 'craft'], [24, -28, 7, -1.57], [6, -14]] },
    { id: 'mas12', kind: 'scientist', name: 'Картограф Гліб', v: 1.35, path: [[-76, -10, 6, 1.57, 'craft'], [-76, -24, 8, 0, 'kneel'], [-54, -24, 6, 0, 'craft'], [-54, -10]] }, { id: 'mas13', kind: 'scientist', name: 'Вантажник Остап', v: 1.5, path: [[-32, 51, 9, 0, 'kneel'], [-32, 46], [-37, 46], [-37, 14], [-31, 12, 8, 0, 'craft'], [-37, 14], [-37, 46], [-32, 46]] },
    { id: 'mas14', kind: 'scientist', name: 'Біолог Роман', v: 1.5, path: [[-34, -12, 5, 3.14, 'craft'], [-34, -2], [18, -2], [18, -12, 7, 3.14, 'craft'], [18, -2], [-34, -2]] }, { id: 'mas15', kind: 'scientist', name: 'Лаборантка Ніна', v: 2.2, path: [[-17, -29, 6], [-17, -12], [-2, -12, 3, 0], [-2, 4], [28, 4, 4, 3.14, 'craft'], [-2, 4], [-2, -12], [-17, -12]] },
    { id: 'mas16', kind: 'scientist', name: 'Аналітик Павло', v: 1.4, path: [[-28, -4, 9, -1.57, 'craft'], [-26, 3, 6, 0], [0, 3, 8, 1.57, 'craft'], [0, -4]] }, { id: 'mas17', kind: 'scientist', name: 'Мікробіологиня Іва', v: 1.7, path: [[10, 8, 7, 0, 'craft'], [10, -13], [-12, -13, 9, 1.57, 'craft'], [-12, 8]] },
    { id: 'mas18', kind: 'scientist', name: 'Стажер Юхим', v: 2.8, path: [[-36, 3, 3], [26, 3, 3], [26, -13, 2], [-36, -13, 2]] }, { id: 'mas19', kind: 'scientist', name: 'Фізик Болеслав', v: 1.1, path: [[-8, -8, 14, 1.57], [-6, -3, 9, 0, 'craft'], [-14, -3, 6, 1.57]] },
    { id: 'mas20', kind: 'scientist', name: 'Старша лаборантка Зоя', v: 1.3, path: [[-6.6, -8, 14, -1.57, 'craft'], [4, -8, 5, 0], [4, 2, 6, 3.14], [-5, 2]] }, { id: 'mas21', kind: 'scientist', name: 'Технік Рустам', v: 1.6, path: [[20, -9, 10, 0, 'kneel'], [20, 3], [-30, 3, 8, 0, 'kneel'], [-30, -9]] },
  ] },
  { id: 'army', name: 'Дитятки-4', x: -1720, z: 12770, r: 132, folk: [
    { id: 'kovtun', kind: 'arms', name: 'Старшина Ковтун' }, { id: 'oksana', kind: 'medic', name: 'Фельдшерка Оксана' }, { id: 'rud', kind: 'mech', name: 'Зампотех Рудь' }, { id: 'bublyk', kind: 'bar', name: 'Кухар Бублик' }, { id: 'sych', kind: 'general', name: 'Комірник Сич' }, { id: 'dziuba', kind: 'arms', name: 'Прапорщик Дзюба' },
    { id: 'koval', kind: 'soldier', name: 'Майор Коваль' }, { id: 'zvyaz', kind: 'soldier', name: 'Зв\'язківець Ромко' }, { id: 'cherg', kind: 'soldier', name: 'Черговий Мазур' }, { id: 'son1', kind: 'soldier', name: 'Рядовий Сонько' }, { id: 'son2', kind: 'soldier', name: 'Рядовий Дрімайло' }, { id: 'striletsA', kind: 'soldier', armed: true, aims: true, name: 'Стрілець Гак' }, { id: 'striletsB', kind: 'soldier', armed: true, aims: true, name: 'Стрілець Цвіт' }, { id: 'instr', kind: 'soldier', name: 'Інструктор Бук' },
    { id: 'sold1', kind: 'soldier', name: 'Рядовий Клим' }, { id: 'sold2', kind: 'soldier', name: 'Рядовий Гуцул' }, { id: 'sold3', kind: 'soldier', name: 'Рядовий Перець' }, { id: 'serzh', kind: 'soldier', name: 'Сержант Дуб' }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: `lava${i}`, kind: 'soldier', armed: true, name: 'Рядовий' })),
  ], watch: [[96, -18], [96, 19], [24, -30], [-42, -30], [48, 31]], walks: [
    ...file('apat', 'guard', 'Вартовий', 1.2, [1.7, 0], [[95, -62, 5], [-78, -62, 5], [-78, 38], [-36, 38], [-36, 80, 5], [95, 80, 5]]),
    ...[0, 1, 2, 3].map((i) => { const k = i % 2 ? 1.1 : 0; return { id: `stroi${i}`, kind: 'soldier', armed: true, name: 'Рядовий', v: 1.4, lag: Math.floor(i / 2) * 1.2 + k * 0.6, path: [[-8 + k, 15 + k], [40 - k, 15 + k], [40 - k, 43 - k], [-8 + k, 43 - k]] }; }),
    { id: 'ahod1', kind: 'soldier', name: 'Прапорщик Лис', v: 1.15, path: [[17, -30, 10], [17, -6], [22, 18, 20, 3.14], [17, -6]] },
    { id: 'ahod2', kind: 'soldier', name: 'Механік-водій Грім', v: 1.25, path: [[-48, 39, 14, 3.14, 'craft'], [50, 39.5, 18, -1.57, 'kneel'], [50, 52, 14, -1.57, 'craft'], [50, 39.5]] },
    { id: 'ahod3', kind: 'soldier', name: 'Посильний Юрась', v: 1.9, path: [[-49, -30, 7], [-49, -6], [17, -6], [13, -30, 9], [13, -6], [-46, -6]] },
  ] },
];
export const havensOf = (map) => (map.zone ? HAVENS : []);
/** Зона, у якій лежить точка; m: ще стільки метрів за її межею. */
export function havenAt(map, x, z, m = 0) { for (const h of havensOf(map)) if (Math.abs(h.x - x) < h.r + m && Math.hypot(h.x - x, h.z - z) < h.r + m) return h; return null; }
export const havenBy = (map, id) => havensOf(map).find((h) => h.id === id) ?? null;

// ---------- розставляння ----------
/**
 * Збирає мешканців зі споруд і ставить охорону.
 * A: { buildings, terrain, isRoad, near(x, z, r), add(колайдер), mine(x, z): чи наша це ділянка, room(x, z): чи не надто близько до її краю, lane(x, z): проїзна дорога }. Повертає { folk, banks }.
 */
export function settle(A, havens) {
  const folk = [], banks = [], T = A.terrain;
  const flat = (x, z, r) => { const y = T.height(x, z); return y > 1.3 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(T.height(x + a, z + b) - y) < 0.12 + r * 0.16); };
  const free = (x, z, r) => A.room(x, z) && flat(x, z, r) && !A.lane(x, z) && !A.buildings.some((b) => b.inside && x > b.inside.minX - r && x < b.inside.maxX + r && z > b.inside.minZ - r && z < b.inside.maxZ + r) && !A.near(x, z, r).some((c) => c.maxY > T.height(x, z) + 0.12 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
  const seek = (X, Z, r) => { for (let l = 0; l < 26; l += 1.5) for (let i = 0, n = l ? Math.max(6, Math.round(l * 1.6)) : 1; i < n; i++) { const a = i / n * 6.283 + l, x = X + Math.cos(a) * l, z = Z + Math.sin(a) * l; if (free(x, z, r)) return [x, z]; } return null; };
  const stand = (f) => { folk.push(f); if (f.pose !== 'lie') A.add({ cyl: true, x: f.x, z: f.z, r: 0.3, minY: f.y - 0.2, maxY: f.y + (f.pose === 'stand' ? 1.75 : 1.3), mat: 'wood', folk: f.id }); };
  for (const b of A.buildings) {
    if (!b.folk && !b.bank) continue; const h = havens.find((q) => Math.hypot(q.x - b.x, q.z - b.z) < q.r); if (!h) continue;
    for (const o of b.folk ?? []) { const who = h.folk.find((q) => q.id === o.id); if (who) stand({ ...who, ...o, haven: h.id, indoors: !!b.inside }); }
    if (b.bank) banks.push({ haven: h.id, ...b.bank });
  }
  for (const h of havens) h.watch.forEach(([dx, dz], i) => { // охорона обличчям назовні
    if (!A.mine(h.x + dx, h.z + dz)) return; const q = seek(h.x + dx, h.z + dz, 0.6); if (q) stand({ id: `${h.id}-g${i}`, kind: 'guard', name: 'Охоронець', pose: 'stand', haven: h.id, x: q[0], y: T.height(...q), z: q[1], yaw: Math.atan2(-(q[0] - h.x), -(q[1] - h.z)) });
  });
  for (const h of havens) if (A.mine(h.x, h.z)) for (const w of h.walks ?? []) { const q = walkAt(w, 0), x = h.x + q.x, z = h.z + q.z; folk.push({ id: w.id, kind: w.kind, name: w.name, armed: w.armed, pose: 'stand', haven: h.id, walk: w, ox: h.x, oz: h.z, x, z, y: T.height(x, z), yaw: q.yaw, pace: 0 }); }
  return { folk, banks };
}

// ---------- правила ----------
/** Де зараз гравець. Кличе stepPlayer десять разів на секунду. */
export function stepHaven(world, p) {
  const h = havenAt(world.map, p.x, p.z), id = h?.id ?? null; if (id === (p.haven ?? null)) return; p.haven = id;
  world.say(p, h?.id === 'kpp' ? 'КПП «Дитятки»: пропускають лише з перепусткою. Зброю сховай' : h ? `${h.name}: безпечна зона. Зброю сховай${h.folk.length ? ', тут торгують' : ', вартові дивляться'}` : 'Безпечна зона лишилася позаду'); world.emit({ type: 'haven', player: p.id, id });
}
/** Чи забороняє зона цю дію; гравець чує чому, але не частіше ніж раз на кілька секунд. */
export function forbids(world, p, text = 'Охорона дивиться. Тут не б\'ються') {
  if (!p.haven) return false; const now = world.ticks ?? 0; if (!(now - (p.scoldAt ?? -9) < HAVEN.scold) || now < p.scoldAt) { p.scoldAt = now; world.say(p, text); } return true;
}
/** Зомбі й звірі не переступають межі: край відпихає їх назовні. Хто вже опинився глибше, тим займеться охорона. */
export function fence(world, b) {
  const h = havenAt(world.map, b.x, b.z); if (!h) return; const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz); if (d < h.r - HAVEN.push) return;
  b.x = h.x + dx / d * h.r; b.z = h.z + dz / d * h.r; if (b.tx !== undefined && havenAt(world.map, b.tx, b.tz)) { b.tx = b.x + dx / d * 12; b.tz = b.z + dz / d * 12; }
}
/** Влучили в торговця чи охоронця: з такими годину не торгують. */
export function insult(world, p, id) {
  if (p.id === null || !p.gear) return; const f = world.map.folk?.find((q) => q.id === id); if (!f) return; p.grudge = { ...p.grudge, [f.haven]: world.time }; world.say(p, 'Стріляти по своїх? Торгувати з тобою поки не хочуть'); p.trust = Math.max(0, (p.trust ?? 0) - 2000);
}

/** Охорона: бачить зомбі й хижаків біля межі, цілиться й стріляє. */
export function stepFolk(world, dt) {
  if ((world.folkIn = (world.folkIn ?? 0) - dt) > 0) return; const step = 0.2; world.folkIn += step; if (world.folkIn < -1) world.folkIn = 0; const L = world.map.folk; if (!L?.length) return;
  const foes = new Map();
  for (const f of L) {
    if (f.kind !== 'guard' || f.walk || world.farFromPlayers(f.x, f.z, HAVEN.seen)) continue; const S = world.watch.get(f.id) ?? { cool: 0.5 }; if (S.till > world.ticks) continue; world.watch.set(f.id, S); // саме стріляє в порушника (post.js)
    const h = havenBy(world.map, f.haven), near = (b) => b.state !== 'dead' && Math.hypot(b.x - h.x, b.z - h.z) < h.r + HAVEN.rim;
    if (!foes.has(h)) foes.set(h, [...world.zombies.filter((z) => near(z) && (!z.side || z.side === 'bandit')), ...world.animals.filter((a) => SPECIES[a.type].hunter && near(a))]);
    let foe = null, best = HAVEN.reach; for (const b of foes.get(h)) { const d = Math.hypot(b.x - f.x, b.z - f.z); if (b.state !== 'dead' && d < best && world.map.col.clear(f.x - Math.sin(f.yaw) * 0.1, f.y + 1.9, f.z, b.x, b.y + 1, b.z)) { best = d; foe = b; } }
    if (!foe) { S.foe = null; S.cool = Math.max(S.cool - step, 0.4); continue; } S.foe = foe.id; S.x = foe.x; S.z = foe.z; if ((S.cool -= step) > 0) continue; S.cool = world.rng.range(...HAVEN.aim);
    const dx = (foe.x - f.x) / best, dz = (foe.z - f.z) / best, hit = world.rng.chance(HAVEN.hit), y = f.y + 1.4, who = { id: null, kills: 0, x: f.x, z: f.z };
    const at = { x: foe.x + (hit ? 0 : dx * 3 + world.rng.range(-0.7, 0.7)), z: foe.z + (hit ? 0 : dz * 3 + world.rng.range(-0.7, 0.7)), y: hit ? foe.y + 1.1 : world.map.terrain.height(foe.x + dx * 3, foe.z + dz * 3), kind: hit ? 'flesh' : 'ground' };
    if (hit) { if (KINDS[foe.kind]) world.hurtZombie(foe, HAVEN.damage, who, dx, dz, 0); else world.hurtAnimal(foe, HAVEN.damage, who, dx, dz); at.dead = foe.state === 'dead'; }
    world.emit({ type: 'shot', player: null, folk: f.id, item: 'ak', x: f.x + dx * 0.5, y, z: f.z + dz * 0.5, kick: 0, hits: [at] });
  }
}
/** Випадок торговця: свій на кожен день. */
export const dayRng = (world, id, salt = 0) => makeRng(Math.floor(hash2([...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) % 99991, Math.floor(world.time / 24) + salt * 977, world.map.cfg.seed + 5) * 2 ** 31));
