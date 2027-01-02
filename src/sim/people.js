import { ZONE_PLACES, beyond } from './geography.js';
import { FACTIONS, FOES, repOf } from './factions.js';
import { choreOfMan } from './deeds.js';
import { pushLeaf } from './doors.js';
import { chorePlace, yardOf } from './yards.js';
import { onRail } from './railway.js';
import { SPECIES } from './animals.js';
import { CAMPER, PEOPLE, PLAYER } from './config.js';
import { openness } from './camper.js';
import { hitCar, plated } from './damage.js';
import { fence, havenAt } from './haven.js';
import { findSpace, putInCargo } from './inventory.js';
import { ITEMS, fed, magFor, rollLoot } from './items.js';
import { deed } from './journal.js';
import { clamp, hash2, makeRng } from './rng.js';
import { buildingAt, sees, wrap } from './senses.js';
import { hideStep } from './storm.js';
import { KINDS } from './zombies.js';
import { guide } from './nav.js';
import { fight, pinned, plunder } from './tactics.js';
import { garrison, march } from './war.js';
import { haulOf } from './aims.js';

/*
 * Живі люди Зони: десять фракцій (хто вони: factions.js). Вони лежать у тому самому списку, що й зомбі (world.zombies, kind: 'human'),
 * тож кулі, вибухи, авто й обшук тіл працюють для них без змін; думає за них stepPerson().
 * Де чий загін, залежить від зерна (табори SQUADS) або ще й від дня (засідки на дорогах і мандрівники): squadsOf(). Загиблих пам'ятає life.fallen.
 * Ставлення угруповань до гравця: p.rep { сторона: число }, нижче PEOPLE.enemy стріляють; поки не знайомі, діє repOf. Діти Каменя стріляють і в кожного, хто несе Серце (p.hearted).
 */
/** Вишкіл і зброя кожної фракції; імена, вороги й решта у factions.js. */
const KIT = {
  bandit: { skill: 0.4, guns: [['sawnoff', 5], ['pistol', 5], ['tec9', 4], ['shotgun', 4], ['tt', 3], ['win1200', 2], ['aksu', 1], ['mac10', 1], ['integral', 0.8]], boss: 'akm' },
  loner: { skill: 0.45, guns: [['shotgun', 5], ['sks', 4], ['pistol', 3], ['rifle', 2], ['aksu', 2], ['step', 2], ['mossberg', 1]], boss: 'sks' },
  order: { skill: 0.58, guns: [['ak', 7], ['aksu', 4], ['saiga', 2], ['ak12', 1.5], ['fort221', 1], ['pkm', 0.5]], boss: 'ak' },
  free: { skill: 0.52, guns: [['akm', 5], ['mp5', 3], ['pump', 3], ['sks', 2], ['m4', 1.5], ['mg4', 0.4], ['m14', 0.6]], boss: 'akm' },
  liq: { skill: 0.54, guns: [['aksu', 5], ['ak', 3], ['saiga', 3], ['shotgun', 2], ['pump', 1]], boss: 'ak' },
  stone: { skill: 0.48, guns: [['sks', 4], ['rifle', 3], ['sawnoff', 3], ['tt', 2], ['akm', 2]], boss: 'sks' },
  inst: { skill: 0.38, guns: [['pistol', 4], ['mp5', 4], ['fort221', 2]], boss: 'mp5' },
  merid: { skill: 0.6, guns: [['m4', 5], ['mp5', 5], ['fort221', 2], ['m14', 0.6]], boss: 'm4' },
  tuty: { skill: 0.36, guns: [['shotgun', 6], ['rifle', 3], ['sks', 1]], boss: 'shotgun' },
  echo: { skill: 0.3, guns: [['tt', 1]], boss: 'tt' },
};
/** Сторони: те, що питає бій і решта коду. */
export const SIDES = Object.fromEntries(Object.entries(KIT).map(([k, q]) => [k, { ...q, name: FACTIONS[k].name, one: FACTIONS[k].one, job: k, foes: FOES[k] }]));
/** По чотири вигляди на сторону: одяг це справжні речі, їх можна зняти з тіла. hair: колір волосся під спільне обличчя з тим самим номером. */
export const OUTFITS = {
  bandit: [['leather', 'jeans', 'boots', 'mask', 'gloves'], ['hoodie', 'cargopants', 'workboots', 'beanie'], ['denim', 'jeans', 'boots', 'bandana', 'mask'], ['leather', 'cargopants', 'boots', 'cap']],
  loner: [['jacket', 'cargopants', 'hiking', 'beanie', 'schoolbag'], ['raincoat', 'jeans', 'boots', 'hunthat', 'backpack'], ['fieldjacket', 'milpants', 'boots', 'ushanka'], ['workjacket', 'workpants', 'workboots', 'cap', 'schoolbag']],
  order: [['milcoat', 'milpants', 'boots', 'helmet', 'platevest', 'gloves'], ['milcoat', 'milpants', 'boots', 'beret', 'chestrig'], ['fieldjacket', 'milpants', 'boots', 'sfera', 'platevest', 'mask'], ['gorka', 'gorkapants', 'boots', 'taccap', 'chestrig']],
  free: [['gorka', 'gorkapants', 'hiking', 'shemagh', 'chestrig'], ['fieldjacket', 'cargopants', 'hiking', 'panama', 'policevest'], ['camohoodie', 'milpants', 'boots', 'bandana', 'chestrig'], ['ghillie', 'gorkapants', 'boots', 'beanie']],
  liq: [['firecoat', 'firepants', 'fireboots', 'firehelmet', 'gloves'], ['liquidcoat', 'liquidpants', 'sealboots', 'gasmask', 'sealgloves'], ['firecoat', 'workpants', 'workboots', 'hardhat', 'respirator'], ['workjacket', 'firepants', 'workboots', 'beanie', 'hivis']],
  stone: [['trench', 'slacks', 'kirza', 'scarf'], ['furcoat', 'wadded', 'valenky', 'ushanka', 'scarf'], ['trench', 'jeans', 'boots', 'skullmask'], ['hoodie', 'wadded', 'kirza', 'scarf']],
  inst: [['medcoat', 'slacks', 'shoes', 'respirator'], ['medcoat', 'workpants', 'hiking', 'rubbergloves'], ['ecosuit', 'ecopants', 'sealboots', 'petalmask'], ['softshell', 'cargopants', 'hiking', 'cap', 'sack']],
  merid: [['softshell', 'combatpants', 'tacshoes', 'highcut', 'carrier', 'tacgloves'], ['kevjacket', 'combatpants', 'assaultboots', 'taccap'], ['softshell', 'cargopants', 'tacshoes', 'cap', 'policevest'], ['mercjacket', 'mercpants', 'mercboots', 'opscore', 'carrier']],
  tuty: [['vatnyk', 'wadded', 'valenky', 'ushanka'], ['sweater', 'slacks', 'gumboots', 'strawhat'], ['vatnyk', 'workpants', 'kirza', 'hunthat', 'sack'], ['embroidered', 'slacks', 'shoes', 'scarf']],
  echo: [['suitjacket', 'slacks', 'shoes', 'pilotka'], ['trench', 'slacks', 'shoes', 'cap'], ['filmsuit', 'filmpants', 'gumboots', 'gauze'], ['medcoat', 'slacks', 'shoes', 'gauze']],
};
/** Яка частка жінок і як їх звуть. */
const HERS = { bandit: 0.12, loner: 0.3, order: 0.2, free: 0.3, liq: 0.25, stone: 0.4, inst: 0.5, merid: 0.35, tuty: 0.5, echo: 0.5 };
const SHE_NAMES = { bandit: ['Гадюка', 'Голка', 'Руда', 'Кусачка'], loner: ['Оксана', 'Ластівка', 'Мавка', 'Дарка', 'Калина', 'Сова', 'Рута'], order: ['Сталь', 'Варта', 'Криця', 'Рись'], free: ['Зірка', 'Іскра', 'Веремія', 'Ружа', 'Хуртовина'], liq: ['Іскрина', 'Жарина', 'Глея', 'Роса'], stone: ['Сестра Тиша', 'Сестра Круча', 'Сестра Слюда', 'Сестра Ніч'], inst: ['Лаборантка Віта', 'Докторка Лящ', 'Інженерка Кос', 'Аспірантка Юля'], merid: ['Кайт', 'Фрост', 'Нова', 'Іден'], tuty: ['Ганна', 'Мотря', 'Одарка', 'Христя', 'Параска'], echo: ['Телефоністка', 'Вчителька', 'Кіномеханік'] };
const NAMES = {
  bandit: ['Кривий', 'Шило', 'Рудий', 'Цвях', 'Бугай', 'Фікса', 'Чиряк', 'Сивий', 'Косар', 'Штир', 'Хрящ', 'Тумба'], loner: ['Сашко', 'Їжак', 'Береза', 'Пилип', 'Мартин', 'Сойка', 'Чумак', 'Левко', 'Грак', 'Осика', 'Тихий', 'Журба'],
  order: ['Граніт', 'Щит', 'Засув', 'Сокіл', 'Довбня', 'Мур', 'Статут', 'Кремінець'], free: ['Вітер', 'Джміль', 'Хміль', 'Бурлака', 'Полин', 'Стриж', 'Реп\'ях', 'Гопак'], liq: ['Попіл', 'Сажа', 'Гідрант', 'Вуглик', 'Кайло', 'Дим', 'Брандт', 'Чад'],
  stone: ['Брат Щебінь', 'Брат Кремінь', 'Брат Осад', 'Брат Базальт', 'Брат Мовчун', 'Брат Пил'], inst: ['Доктор Яворський', 'Інженер Пух', 'Лаборант Гусак', 'Доцент Ремез', 'Аспірант Тимко'], merid: ['Кросс', 'Вектор', 'Лінк', 'Сойєр', 'Барт', 'Клерк'], tuty: ['Охрім', 'Гаврило', 'Юхим', 'Тиміш', 'Свирид', 'Карпо'], echo: ['Черговий', 'Фотограф', 'Вожатий'],
};
/** Постійні табори. boss: ватажок угруповання, він дає завдання. */
export const SQUADS = [
  { key: 'atp', side: 'loner', x: 952, z: 9410, seat: 2, old: [984, 9360], n: 8, name: 'Автобаза', boss: { id: 'renata', name: 'Рената Стрибунка', she: 1 } }, { key: 'junk', side: 'bandit', x: 1990, z: 5270, n: 5, name: 'Брухтовище' }, { key: 'darkv', side: 'bandit', x: 6457, z: -3259, seat: 3, old: [6388, -3230], n: 8, name: 'Тінистий яр', boss: { id: 'kruk', name: 'Старий Крук' } }, { key: 'ferma', side: 'bandit', x: 3000, z: 7350, n: 4, name: 'Стара ферма' }, { key: 'dump', side: 'bandit', x: -11250, z: -4930, n: 4, name: 'Звалище техніки' },
  { key: 'sklad', side: 'order', x: -2517, z: 1361, seat: 0, old: [-2504, 1420], n: 8, name: 'Військові комори', boss: { id: 'kremin', name: 'Полковник Кремінь' } }, { key: 'lelivpost', side: 'order', x: -215, z: 268, n: 3, name: 'КПП «Лелів»' }, { key: 'agro', side: 'order', x: -4636, z: -270, n: 4, name: 'НДІ «Агросвіт»' },
  { key: 'rostok', side: 'liq', x: 2744, z: 1916, n: 6, name: 'Завод «Паросток»' }, { key: 'jup', side: 'free', x: -9824, z: 2924, n: 4, name: 'Завод «Сатурн»' },
  { key: 'zaton', side: 'loner', x: 454, z: -3986, n: 4, name: 'Стара заводь' }, { key: 'yantar', side: 'inst', x: -8596, z: -2582, n: 3, name: 'Бурштинове' }, { key: 'lisny', side: 'free', x: -3407, z: 5632, seat: 1, old: [-3350, 5650], n: 8, name: 'Лісництво', boss: { id: 'vykhor', name: 'Отаман Вихор' } },
  // late: додані з фракціями; господарство мають лише ті, де є yard. seat: куди дивиться брама великої бази (strongholds.js), old: де табір стояв до неї
  { key: 'pozh', side: 'liq', x: 5230, z: 5466, seat: 2, old: [5220, 5392], n: 8, name: 'Пожежна частина', late: true, boss: { id: 'hrim', name: 'Начальник зміни Грім' } }, { key: 'chb2', side: 'inst', x: -5454, z: 1909, seat: 2, old: [-5500, 1850], n: 7, name: 'Чорнобиль-2', late: true, boss: { id: 'ostap', name: 'Професор Остапчук' } },
  { key: 'misia', side: 'merid', x: -6430, z: -8920, seat: 0, old: [-6470, -8840], n: 8, name: 'Місія «Меридіана»', late: true, boss: { id: 'vald', name: 'Координаторка Вальд', she: 1 } }, { key: 'cherevach', side: 'tuty', x: -729, z: 10981, seat: 0, old: [-700, 11050], n: 7, name: 'Черевач', late: true, yard: true, boss: { id: 'yavdokha', name: 'Баба Явдоха', she: 1 } },
  { key: 'zalis', side: 'tuty', x: 1500, z: 7700, n: 3, name: 'Залісся', late: true, yard: true }, { key: 'parysh', side: 'merid', x: 10600, z: 2560, n: 4, name: 'Паришів', late: true }, { key: 'korohod', side: 'free', x: -9140, z: 6500, n: 4, name: 'Корогод', late: true }, { key: 'zymov', side: 'liq', x: 2300, z: -10600, n: 4, name: 'Зимовище', late: true },
];
/** Схованка Дітей Каменя: хатина чи хутір, після кожної заграви інші. Знає про неї лише той, хто дійшов, або свій. */
const LAIRS = ZONE_PLACES.filter((q) => ['farm', 'cabin', 'forester', 'camp'].includes(q.kind) && !q.haven && q.z < 7500 && !SQUADS.some((s) => Math.hypot((s.old?.[0] ?? s.x) - q.x, (s.old?.[1] ?? s.z) - q.z) < 500));
export function lairOf(world) { const n = world.storm?.n ?? 0, q = LAIRS[Math.floor(hash2(n, 77, 913) * LAIRS.length)]; return { key: `stone.${n}`, side: 'stone', x: q.x + 9, z: q.z + 9, n: 6, name: 'Схованка Дітей Каменя', boss: { id: 'starets', name: 'Старець Кряж' } }; }
/** Де зараз база фракції (null: бази немає). */
export const baseOf = (world, side) => (side === 'stone' ? lairOf(world) : SQUADS.find((s) => s.key === FACTIONS[side].base) ?? null);
export const BOSSES = SQUADS.filter((s) => s.boss).map((s) => ({ ...s.boss, side: s.side, kind: 'boss', x: s.x, z: s.z, place: s.name }));
const START = { x: -896, z: 10299 }; // біля селища новачків засідок немає

/** Хто ходить Зоною сам по собі: сумарна частка. */
const WALKERS = [['loner', 0.4], ['tuty', 0.48], ['bandit', 0.6], ['order', 0.7], ['free', 0.78], ['liq', 0.87], ['inst', 0.92], ['merid', 0.97], ['stone', 1.01]];
/** Загони, що сьогодні стоять чи йдуть цією ділянкою. */
export function squadsOf(world, ch) {
  if (ch.out || ch.pocket) return [];
  const m = world.map, day = Math.floor(world.time / 24), out = SQUADS.filter((s) => m.cell(s.x) === m.cell(ch.x) && m.row(s.z) === m.row(ch.z)).flatMap((s) => { const c = world.war?.camps[s.key]; return c && !c.side ? [] : [{ ...s, side: c?.side ?? s.side, n: c && !s.boss ? Math.max(1, Math.min(s.n, c.n)) : s.n, boss: c && c.side !== s.side ? undefined : s.boss, kind: 'camp' }]; }); const lair = lairOf(world); if (m.cell(lair.x) === m.cell(ch.x) && m.row(lair.z) === m.row(ch.z)) out.push({ ...lair, kind: 'camp' }); if (out.length || Math.hypot(ch.x - START.x, ch.z - START.z) < 900) return out;
  const r = makeRng(Math.floor(hash2(ch.ci, day * 13 + 5, m.cfg.seed + 611) * 2 ** 31)), roll = r.next(); if (ch.place || roll > PEOPLE.ambush + PEOPLE.roam) return out;
  if (roll < PEOPLE.ambush) { // засідка: лише там, де ділянкою йде дорога
    for (let i = 0; i < 60; i++) { const x = ch.x + r.range(-110, 110), z = ch.z + r.range(-110, 110); if (!m.isRoad(x, z) || beyond(x, z, -12)) continue; const a = r.range(0, 6.28), q = [x + Math.cos(a) * 9, z + Math.sin(a) * 9]; if (m.isRoad(...q) || m.terrain.height(...q) < 1.6) continue; out.push({ key: `a${ch.ci}.${day}`, side: 'bandit', kind: 'ambush', x: q[0], z: q[1], n: r.int(2, 3) }); break; } return out;
  }
  const k = r.next(), side = WALKERS.find(([, w]) => k < w)[0]; for (let i = 0; i < 20; i++) { const x = ch.x + r.range(-100, 100), z = ch.z + r.range(-100, 100); if (m.terrain.height(x, z) < 1.8 || beyond(x, z, -6)) continue; out.push({ key: `w${ch.ci}.${day}`, side, kind: 'walk', x, z, way: r.range(0, 6.28), n: side === 'loner' ? r.int(1, 3) : r.int(2, 4) }); break; } return out;
}
export const roomy = (w, x, z, r = 0.45) => { const g = w.map.terrain.height(x, z); return g > 1.5 && !havenAt(w.map, x, z, 6) && !w.map.col.near(x, z, r + 0.4).some((c) => c.maxY > g + 0.4 && c.minY < g + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)); };

/** Обличчя людини для розмов, торгівлі й завдань. Онлайн з сервера приходять лише id, вид та ім'я, решту беремо з самої людини. */
export const faceOf = (z) => (z.face.man === z ? z.face : (z.face = { id: z.face.id, kind: z.face.kind, side: z.side, name: z.face.name, haven: null, man: z, get x() { return z.x; }, get y() { return z.y; }, get z() { return z.z; }, get yaw() { return z.yaw; } }));
export function makePerson(world, side, x, z, squad = null, no = 0, boss = null) {
  const r = world.rng, S = SIDES[side], id = world.newId(), look = boss ? 0 : r.int(0, 3), att = {}; for (const i of OUTFITS[side][look]) att[ITEMS[i].slots[0]] = world.make(i, 1, { cond: r.int(35, 95) });
  let k = r.next() * S.guns.reduce((s, q) => s + q[1], 0); const gun = boss ? S.boss : S.guns.find(([, w]) => (k -= w) < 0)[0], G = ITEMS[gun], l = NAMES[side], from = squad ? (squad.names ??= r.int(0, 99)) : r.int(0, 99), name = boss?.name ?? l[(from + no * 5) % l.length];
  const she = boss ? !!boss.she : hash2(id, 43) < HERS[side], her = SHE_NAMES[side];
  const z0 = { id, uid: id, kind: 'human', ...(she ? { she: 1 } : {}), job: S.job, side, look, att, name: she && !boss ? her[(from + no * 3) % her.length] : name, x, z, y: world.map.terrain.height(x, z), vx: 0, vy: 0, vz: 0, grounded: true, yaw: r.range(-3, 3), hp: boss ? 220 : r.int(...PEOPLE.hp), state: 'idle', homeX: x, homeZ: z, tx: x, tz: z, speed: r.range(...KINDS.human.speed), timer: r.range(0, 5), sense: r.next() * 0.25, target: null, lost: 0, stuck: 0, dodge: 0, dodgeSide: 1, attack: 0, cool: 0, stun: 0, deadFor: 0, pace: 0, aware: 0,
    gun, ammo: G.mag, burst: 0, ready: 0, load: 0, bitten: 0, foe: null, squad, no };
  z0.face = { id: boss?.id ?? `p${id}`, kind: side === 'echo' ? 'echo' : boss?.keeper ? 'quarter' : boss ? 'boss' : side === 'loner' || side === 'tuty' ? 'loner' : 'man', name: z0.name }; faceOf(z0);
  return z0;
}
const KEEPER_HERS = new Set(['stone', 'inst']);
/** Місце людини на базі: ватажок у кабінеті, комірник за столом, двоє біля брами. null: базу ще не складено або місця немає. */
function seatOf(world, z) { if (z.no > 3 || z.squad?.kind !== 'camp') return null; if (z.seat) return z.seat; if ((z.seatIn ?? 0) > world.ticks) return null; z.seatIn = world.ticks + 1; for (const b of world.map.buildings) if (b.seats && Math.abs(b.x - z.squad.x) < 30 && Math.abs(b.z - z.squad.z) < 30) { const s = b.seats.find((q) => q.no === z.no); if (s) return (z.seat = s); } return null; }
/** Сидить на своєму місці; здалеку від очей опиняється там одразу. */
function settleIn(world, z) { const s = seatOf(world, z); if (!s) return null; const l = Math.hypot(s.x - z.x, s.z - z.z); if (l > 2 && world.farFromPlayers(z.x, z.z, 16) && world.farFromPlayers(s.x, s.z, 16)) { Object.assign(z, { x: s.x, z: s.z, y: s.y + 0.02, vx: 0, vz: 0, homeX: s.x, homeZ: s.z, tx: s.x, tz: s.z, yaw: s.yaw }); return { gx: s.x, gz: s.z, speed: 0, face: s.yaw }; } return { gx: s.x, gz: s.z, speed: l > 0.5 ? 1.3 : 0, face: l > 0.5 ? undefined : s.yaw }; }
/** Виводить загін у світ. fallen: ключ → коли кожен із загиблих упав. */
export function muster(world, s, far = 60) {
  const S = { ...s, tx: s.x, tz: s.z, next: 0, foes: new Set() }, dead = world.life?.fallen.get(s.key) ?? []; let n = 0;
  for (let i = 0; i < s.n; i++) { if (dead.some(([no]) => no === i)) continue; for (let k = 0; k < 40; k++) { const a = world.rng.range(0, 6.28), d = s.kind === 'camp' ? world.rng.range(2, 6 + k * 0.4) : world.rng.range(0.5, 3 + k * 0.2), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (!roomy(world, x, z) || !world.farFromPlayers(x, z, far)) continue; const m = makePerson(world, s.side, x, z, S, i, i === 0 ? s.boss ?? null : i === 1 && s.boss && FACTIONS[s.side].keeper ? { id: `q_${s.side}`, name: FACTIONS[s.side].keeper, keeper: true, she: KEEPER_HERS.has(s.side) } : null); if (s.kind === 'ambush') { m.homeX = x; m.homeZ = z; } world.zombies.push(m); n++; break; } }
  return n;
}

// ---------- ставлення ----------
/** На кого людина працює: найманець на того, хто платить. */
export const sideOfMan = (z) => z.squad?.group?.hired ?? z.side;
export const foeOf = (z, p) => !!z.squad?.foes.has(p.id) || (p.union?.side !== z.side && p.union?.side !== (z.squad?.group?.hired ?? 0) && (repOf(p, z.side) <= PEOPLE.enemy || (z.side === 'stone' && !!p.hearted)));
export const repName = (v) => (v <= PEOPLE.enemy ? 'ворог' : v < -5 ? 'підозрілий' : v < 15 ? 'чужий' : v < 45 ? 'знайомий' : 'свій');
export function addRep(p, side, n) { if (!SIDES[side]) return; p.rep = { ...p.rep, [side]: clamp(repOf(p, side) + n, -100, 100) }; }
/** Людина, з якою можна поговорити: мирна, жива й не в бою. */
export const talkable = (z, p) => z.side && z.state !== 'dead' && z.state !== 'chase' && !foeOf(z, p);
const faceIn = (z) => (z ? faceOf(z) : null);
/** Мешканець селища або людина Зони за id. */
export const folkBy = (world, id) => world.map.folk?.find((q) => q.id === id) ?? faceIn(world.zombies.find((z) => z.side && z.state !== 'dead' && z.face.id === id));

const mates = (world, z) => world.zombies.filter((q) => q.side === z.side && q.state !== 'dead' && (q === z || (q.squad && q.squad === z.squad)) && Math.hypot(q.x - z.x, q.z - z.z) < PEOPLE.shout);
const HAIL = { bandit: ['Он іще один ходячий гаманець!', 'Стій! Рюкзак на землю!', 'Мочи його!'], loner: ['Ти сам це почав!', 'Здурів? Стріляй у нього!'], order: ['Порушник! Вогонь!', 'Ціль бачу!'], free: ['Гуртом його, хлопці!', 'Ану, ковток свинцю!'],
  liq: ['Чужий на периметрі!', 'Гасіть його!'], stone: ['Поверни, що взяв!', 'Камінь бачить тебе!', 'Серце не твоє!'], inst: ['Охорона! Сюди!', 'Відійдіть від приладів!'], merid: ['Ціль підтверджено', 'Контракт розірвано'], tuty: ['Люди добрі, стріляють!', 'Геть із двору!'], echo: ['Ти ще не народився...'] };
/** Загін береться до гравця. */
function engage(world, z, p) {
  const first = !mates(world, z).some((q) => q.state === 'chase' && q.target === p.id); for (const q of mates(world, z)) if (q.state !== 'chase' || q.target !== p.id) Object.assign(q, { state: 'chase', target: p.id, foe: null, lost: 0, tx: p.x, tz: p.z, ready: 0, aware: 1, cool: world.rng.range(0.3, 1.1) });
  if (first && Math.hypot(p.x - z.x, p.z - z.z) < 45) world.say(p, `${z.name}: ${world.rng.pick(HAIL[z.side])}`);
}
/** Влучили в людину. by: гравець, інша людина (by.man) або ніхто. */
export function struckPerson(world, z, by) {
  if (z.side === 'echo') { z.fade = 1; z.hp = Math.max(1, z.hp); if (by.gear) addRep(by, 'echo', -10); return; } // відлуння розчиняється
  z.load = Math.max(z.load, 0); if (by.gear) { if (!foeOf(z, by)) { z.squad?.foes.add(by.id); addRep(by, z.side, -PEOPLE.hurtRep); if (!z.squad) addRep(by, z.side, -60); } if (z.state !== 'dead') engage(world, z, by); }
  if (z.state !== 'dead') pinned(world, z, 0.35); if (by.gear) return; if (by.man && by.man.state !== 'dead' && z.state !== 'dead' && z.target === null) { z.foe = by.man; z.state = 'chase'; z.lost = 0; }
}
/** Загинув: зброя падає поруч, загін пам'ятає втрату, стосунки міняються. */
export function fallPerson(world, z, by) {
  const haul = haulOf(z); if (haul) { world.placeLoot(world.make(haul), z.x, z.y + 0.5, z.z); z.squad.group.haul = 0; }
  const G = ITEMS[z.gun], r = world.rng, it = world.make(z.gun, 1, { cond: r.int(28, 70), ammo: Math.min(z.ammo, G.mag) }); if (fed(z.gun)) { it.att.mag ??= world.make(magFor(z.gun)); it.att.mag.ammo = 0; } world.placeLoot(it, z.x - Math.cos(z.yaw) * 0.6, z.y + 0.4, z.z + Math.sin(z.yaw) * 0.6);
  if (z.squad && world.life && !z.squad.group) world.life.fallen.set(z.squad.key, [...(world.life.fallen.get(z.squad.key) ?? []), [z.no, world.time]]);
  for (const p of world.players.values()) for (const t of p.tasks ?? []) if (t.kind === 'clear' && t.squad === z.squad?.key) t.got = Math.min(t.n, (t.got ?? 0) + 1);
  if (!by.gear) return; deed(world, by, z.side === 'bandit' ? 'bandit' : 'man'); deed(world, by, `k_${z.side}`); addRep(by, z.side, -PEOPLE.killRep); for (const [k, S] of Object.entries(SIDES)) if (S.foes.includes(z.side)) addRep(by, k, PEOPLE.thankRep);
}
const RICH = { order: [25, 110], free: [25, 110], liq: [20, 90], inst: [30, 120], merid: [60, 220] };
/** Кишені загиблого: купони, набої до його зброї й те, що носять такі люди. */
export function fillPerson(world, z) {
  const r = world.rng, put = (o, it) => { const s = findSpace(o, it); if (s) putInCargo(o, it, s.x, s.y, s.r); }; z.pockets = [6, 3]; z.cargo = []; put(z, world.make('coupon', r.int(...(RICH[z.side] ?? [12, 75])))); put(z, world.make(ITEMS[z.gun].ammo, r.int(4, 16)));
  const T = { bandit: 'pockets', loner: 'hunter', order: 'soldier', free: 'soldier', liq: 'soldier', stone: 'hunter', inst: 'medical', merid: 'soldier', tuty: 'kitchen', echo: 'pockets' }[z.side], roll = (o, n) => { for (let i = 0; i < n; i++) { const l = rollLoot(T, r); put(o, world.make(l.item, l.count, l)); } }; roll(z, r.int(1, 3)); if (z.att.back) roll(z.att.back, r.int(1, 4));
}

// ---------- бій ----------
/** Де зараз ворог: гравець, людина, зомбі чи звір. */
export function mark(world, z) {
  if (z.target !== null) { const p = world.players.get(z.target); if (p?.alive && !(p.down > 0) && !p.haven) return { x: p.x, y: p.y, z: p.z, eye: p.prone ? 0.32 : p.crouched ? 0.85 : 1.45, pace: p.pace ?? 0, low: p.crouched, p }; z.target = null; z.lost = 99; return null; }
  if (z.foe && z.foe.state !== 'dead') return { x: z.foe.x, y: z.foe.y, z: z.foe.z, eye: 1, pace: z.foe.pace ?? 0, b: z.foe }; z.foe = null; return null;
}
function lookAround(world, z) {
  const chase = z.state === 'chase'; let best = null, bd = Infinity;
  for (const p of world.players.values()) {
    if (!p.alive || p.down > 0 || !foeOf(z, p)) continue; // лежачого не добивають
    const d = Math.hypot(p.x - z.x, p.z - z.z), k = sees(world, z, p, d, PEOPLE.sight * (chase ? 1.5 : 1), chase && z.target === p.id);
    if (k <= 0) { if (z.target !== p.id) z.aware = Math.max(0, z.aware - 0.03); continue; } if (z.target === p.id) { z.lost = 0; z.tx = p.x; z.tz = p.z; z.vis = true; return; }
    z.aware += (0.25 + k * 2.6) * 0.25; if (z.aware >= 1) { z.vis = true; engage(world, z, p); return; } if (z.aware > 0.35 && !chase) { z.state = 'alert'; z.timer = 2.5; z.tx = p.x; z.tz = p.z; }
  }
  if (z.target !== null) { z.vis = false; return; }
  for (const b of world.zombies) { if (b === z || b.state === 'dead' || (b.side && !SIDES[sideOfMan(z)].foes.includes(sideOfMan(b))) || Math.abs(b.x - z.x) > 48 || Math.abs(b.z - z.z) > 48) continue; const d = Math.hypot(b.x - z.x, b.z - z.z); if (d < bd && (b.side ? d < 48 : d < (b === z.foe ? 38 : 26)) && world.map.col.clear(z.x, z.y + 1.55, z.z, b.x, b.y + (KINDS[b.kind].low ? 0.4 : 1.2), b.z)) { bd = d; best = b; } }
  for (const a of world.animals) { if (a.state === 'dead' || !SPECIES[a.type].hunter) continue; const d = Math.hypot(a.x - z.x, a.z - z.z); if (d < bd && d < 26 && world.map.col.clear(z.x, z.y + 1.55, z.z, a.x, a.y + 0.6, a.z)) { bd = d; best = a; } }
  if (best) { if (z.foe !== best) { z.foe = best; z.ready = 0; } z.state = 'chase'; z.lost = 0; z.vis = true; z.tx = best.x; z.tz = best.z; } else if (z.foe) z.vis = false;
}
export const CLOSE = { win1200: 14, mossberg: 15, integral: 18, mac10: 13, tec9: 14, step: 38, rifle: 46, ak12: 38, fort221: 36, m4: 36, m14: 46, pkm: 42, mg4: 42, sawnoff: 9, pistol: 14, tt: 15, shotgun: 13, pump: 14, saiga: 17, mp5: 22, sks: 42, aksu: 30, ak: 36, akm: 34 };
/** Один постріл. Влучність падає з відстанню, рухом і темрявою. */
export function shoot(world, z, F, d) {
  const G = ITEMS[z.gun], S = SIDES[z.side], r = world.rng, pel = !!G.pellets, far = pel ? 34 : (CLOSE[z.gun] ?? 25) * 3.2, y = z.y + 1.42, dx = (F.x - z.x) / d, dz = (F.z - z.z) / d; z.ammo--; z.recoil = 1;
  const k = S.skill * clamp(1.12 - d / far, 0.05, 1) * (F.pace > 4 ? 0.55 : F.pace > 1.5 ? 0.8 : 1) * (F.low ? (F.p?.prone ? 0.5 : 0.75) : 1) * (z.pace > 1 ? 0.7 : 1) * (z.ready < 1.6 ? 0.6 : 1) * (1 - (z.fear ?? 0) * 0.45) * (z.squad?.raid ? 1.05 : 1) * (F.p ? 0.55 + 0.45 * clamp(F.p.exposure ?? 1, 0, 1) : 1.3), hit = r.chance(k), ty = F.y + F.eye * 0.8, dmg = (pel ? G.damage * G.pellets * 0.42 * clamp(1.25 - d / 30, 0.15, 1) : G.damage) * r.range(0.8, 1.2); let at;
  if (hit) {
    at = { x: F.x, y: ty, z: F.z, kind: 'flesh' }; const who = { id: null, kills: 0, x: z.x, z: z.z, man: z };
    if (F.p) { const p = F.p, v = p.vehicle !== null && world.carOf(p); if (v) { at.kind = hitCar(world, v, F.x, v.y + r.range(0.5, 1.2), F.z, G, who) ?? 'metal'; if (r.chance(p.room ? (p.room.up ? 0.6 : CAMPER.leak + openness(v, p) * 0.3) : plated(v, z.x, z.z) ? ARMOR.leak : 0.35)) world.hurt(p, dmg * PEOPLE.damage * 0.7, 'bullet', r.chance(0.3), z); } else world.hurt(p, dmg * PEOPLE.damage, 'bullet', r.chance(PEOPLE.bleed), z); }
    else if (F.b.type && SPECIES[F.b.type]) world.hurtAnimal(F.b, dmg, who, dx, dz); else world.hurtZombie(F.b, dmg * (F.b.side ? 0.7 : 1), who, dx, dz, 0); if (F.b?.state === 'dead') at.dead = true;
  } else {
    const a = r.range(-1, 1) * 0.07, ex = dx * Math.cos(a) - dz * Math.sin(a), ez = dx * Math.sin(a) + dz * Math.cos(a), ey = (ty - y) / d + r.range(-0.035, 0.03), l = Math.hypot(1, ey), h = world.map.col.raycast(z.x + ex * 0.6, y, z.z + ez * 0.6, ex / l, ey / l, ez / l, 160);
    at = h ? { x: z.x + ex * 0.6 + ex / l * h.t, y: y + ey / l * h.t, z: z.z + ez * 0.6 + ez / l * h.t, kind: h.kind } : { x: z.x + ex * 160, y: y + ey * 160, z: z.z + ez * 160, kind: null }; if (F.p && F.p.vehicle === null) world.emit({ type: 'whizz', player: F.p.id, x: F.x + a * 6, y: F.y + 1.6, z: F.z });
  }
  if (F.b?.side) for (const q of world.zombies) if (q.side === F.b.side && Math.abs(q.x - at.x) < 3 && Math.abs(q.z - at.z) < 3) pinned(world, q, 0.14); world.emit({ type: 'shot', player: null, folk: z.face.id, item: z.gun, x: z.x + dx * 0.6, y, z: z.z + dz * 0.6, kick: 0, hits: [at] }); world.noise(z.x, z.z, G.noise * 0.75, null);
}
// ---------- життя ----------
function wander(world, z, dt) {
  const r = world.rng, S = z.squad; z.timer -= dt; const pal = [...world.players.values()].find((p) => p.alive && p.vehicle === null && Math.hypot(p.x - z.x, p.z - z.z) < (S?.group?.escort ? 1.4 : 3.2) && !foeOf(z, p)); if (pal) return { gx: z.x, gz: z.z, speed: 0, face: Math.atan2(-(pal.x - z.x), -(pal.z - z.z)) }; // хтось підійшов поговорити
  const post = settleIn(world, z); if (post) { z.low = 0; return post; } const loot = plunder(world, z, dt); if (loot) return loot; z.low = 0;
  if (S?.group) { // загін зі своєю метою (war.js)
    const m = march(world, S, z); if (!m.rest) { const l = Math.hypot(m.x - z.x, m.z - z.z), side = m.hurry || z.no === 0 ? 0 : 1.4; const a = Math.atan2(m.x - z.x, m.z - z.z) + Math.PI / 2, w = (z.no % 2 ? 1 : -1) * side; return { gx: m.x + Math.sin(a) * w, gz: m.z + Math.cos(a) * w, speed: l < 1 ? 0 : m.hurry ? 2.9 : S.group.escort ? 2.2 : 1.65 }; }
    if (!z.rest || Math.hypot(z.rest.x - m.x, z.rest.z - m.z) > 1) { const a = z.no * 2.2 + S.group.id, d = S.group.goal === 'camp' ? 1.9 : r.range(2, 6); z.rest = { x: m.x, z: m.z, gx: m.x + Math.cos(a) * d, gz: m.z + Math.sin(a) * d }; }
    if (S.group.goal !== 'camp' && z.timer < 0) { z.timer = r.range(5, 14); const a = r.range(0, 6.28), d = r.range(2, 11), x = m.x + Math.cos(a) * d, q = m.z + Math.sin(a) * d; if (roomy(world, x, q)) { z.rest.gx = x; z.rest.gz = q; } }
    const l = Math.hypot(z.rest.gx - z.x, z.rest.gz - z.z), fire = S.group.goal === 'camp' && S.group.fire; if (l < 0.9 && fire) z.low = 1; return { gx: z.rest.gx, gz: z.rest.gz, speed: l > 0.9 ? 1.3 : 0, face: l > 0.9 ? undefined : Math.atan2(-(m.x - z.x), -(m.z - z.z)) };
  }
  if (S?.kind === 'walk') { // мандрівний загін тримається спільного шляху
    if (world.time > S.next && S.lead !== world.ticks) { S.lead = world.ticks; S.next = world.time + r.range(0.5, 1.1); S.way += r.range(-0.7, 0.7); for (let i = 0; i < 6; i++) { const l = r.range(45, 90), x = S.tx + Math.cos(S.way) * l, q = S.tz + Math.sin(S.way) * l; if (roomy(world, x, q, 1)) { S.tx = x; S.tz = q; break; } S.way += 1.1; } }
    const x = S.tx + Math.cos(z.no * 2.4) * (1 + z.no * 0.9), q = S.tz + Math.sin(z.no * 2.4) * (1 + z.no * 0.9); return { gx: x, gz: q, speed: Math.hypot(x - z.x, q - z.z) > 1.2 ? 1.55 : 0 };
  }
  const job = z.timer < 0 && r.chance(0.22) ? chorePlace(world, z) : null; if (job) { z.timer = r.range(28, 45); z.tx = job.x; z.tz = job.z; z.turn = undefined; const B = yardOf(world, S.key).pen; z.turn = Math.atan2(-((B.minX + B.maxX) / 2 - job.x), -((B.minZ + B.maxZ) / 2 - job.z)); z.job2 = true; }
  if (z.timer < 0) { z.job2 = false; z.timer = r.range(4, 13); if (S?.kind !== 'ambush' && r.chance(0.5)) { const a = r.range(0, 6.28), l = r.range(2, 9), x = z.homeX + Math.cos(a) * l, q = z.homeZ + Math.sin(a) * l; if (roomy(world, x, q)) { z.tx = x; z.tz = q; } } else { z.tx = z.x; z.tz = z.z; if (S) z.turn = Math.atan2(-(z.x - S.x), -(z.z - S.z)) + r.range(-1.2, 1.2); } }
  const l = Math.hypot(z.tx - z.x, z.tz - z.z); if (z.job2 && l < 0.9) z.low = Math.sin(z.timer * 0.5) > 0 ? 1 : 0; return { gx: z.tx, gz: z.tz, speed: l > 0.8 ? 1.3 : 0, face: l > 0.8 ? undefined : z.turn };
}
export function stepPerson(world, z, dt) {
  const col = world.map.col; if (z.state === 'dead') { if (z.deadFor < 3) { const k = z.grounded ? Math.exp(-dt * 5) : 1; z.vx *= k; z.vz *= k; col.move(z, 0.3, 0.5, 0.3, PLAYER.gravity, dt); } z.deadFor += dt; return; }
  const seat = z.rail ? onRail(world, z) : null; if (world.farFromPlayers(z.x, z.z, z.squad?.group ? 345 : PEOPLE.active)) { z.pace = 0; return; }
  z.stun -= dt; z.dodge -= dt; z.bitten -= dt; z.recoil = Math.max(0, (z.recoil ?? 0) - dt * 7);
  if ((z.sense -= dt) < 0) {
    z.sense = 0.25; lookAround(world, z); if (z.hp < 100 && z.state === 'idle') z.hp += 0.3; // у спокої перев'язується
    if (z.bitten < 0) { const b = world.zombies.find((q) => !q.side && q.state !== 'dead' && q.stun <= 0 && Math.abs(q.x - z.x) < 1.7 && Math.abs(q.z - z.z) < 1.7); if (b) { z.bitten = 1.2; b.yaw = Math.atan2(-(z.x - b.x), -(z.z - b.z)); world.emit({ type: 'swing', id: b.id, x: b.x, y: b.y, z: b.z }); world.hurtZombie(z, world.rng.range(...KINDS[b.kind].damage), { id: null, kills: 0, x: b.x, z: b.z }, 0, 0, 0); if (z.state === 'dead') return; } }
  }
  if (seat !== null) { const m = z.state === 'chase' ? fight(world, z, dt) : null; z.low = 0; if (z.state === 'search' && (z.timer -= dt) < 0) z.state = 'idle'; if (z.state === 'alert' && (z.timer -= dt) < 0) z.state = 'idle'; const f = z.state === 'chase' ? m?.face : z.state === 'alert' ? Math.atan2(-(z.tx - z.x), -(z.tz - z.z)) : seat; if (f !== undefined) z.yaw = wrap(z.yaw + wrap(f - z.yaw) * Math.min(1, dt * 6)); return; }
  let m = hideStep(world, z); if (m) z.timer -= dt; // заграва: усі під дах
  else if (z.state === 'chase') m = fight(world, z, dt);
  else if (z.state === 'alert') { z.timer -= dt; if (z.timer < 0) { z.state = 'idle'; z.timer = 1; } m = { gx: z.x, gz: z.z, speed: 0, face: Math.atan2(-(z.tx - z.x), -(z.tz - z.z)) }; }
  else if (z.state === 'search') { z.timer -= dt; const l = Math.hypot(z.tx - z.x, z.tz - z.z); m = { gx: z.tx, gz: z.tz, speed: l > 2 ? 2 : 0, face: l > 2 ? undefined : z.yaw + Math.sin(z.timer * 1.2) * 0.8 }; if (z.timer < 0) { z.state = 'idle'; z.timer = 1; z.tx = z.homeX; z.tz = z.homeZ; if (z.squad?.kind !== 'walk') z.timer = 9; } }
  else m = wander(world, z, dt);
  z.deed = choreOfMan(z); let { gx, gz, speed } = m; if (z.stun > 0) speed *= 0.3; if (speed > 0) [gx, gz] = guide(world, z, gx, gz); if (z.low) speed = Math.min(speed, 1.5);
  let dx = gx - z.x, dz = gz - z.z; const l = Math.hypot(dx, dz); if (l > 0.15) { dx /= l; dz /= l; } else { dx = dz = 0; speed = 0; }
  if (speed && world.map.terrain.height(z.x + dx * 1.5, z.z + dz * 1.5) < 0.5) { speed = 0; z.timer = -1; if (z.squad?.way !== undefined) { z.squad.way += 1.6; z.squad.next = 0; z.squad.tx = z.x; z.squad.tz = z.z; } } // у воду не лізе
  if (z.dodge > 0) { const s = z.dodgeSide; [dx, dz] = [dx * 0.25 - dz * s, dz * 0.25 + dx * s]; }
  const face = m.face ?? (speed ? Math.atan2(-dx, -dz) : null); if (face !== null) z.yaw = wrap(z.yaw + wrap(face - z.yaw) * Math.min(1, dt * (z.state === 'chase' ? 9 : 4)));
  const k = Math.min(1, dt * 8), ox = z.x, oz = z.z; z.vx += (dx * speed - z.vx) * k; z.vz += (dz * speed - z.vz) * k; col.move(z, 0.3, 1.75, 0.45, PLAYER.gravity, dt); fence(world, z); if (z.y < -1.2) z.y = -1.2; z.pace = Math.hypot(z.x - ox, z.z - oz) / dt; if (speed > 0.5 && z.pace < speed * 0.6) pushLeaf(world, z, dx, dz, dt, 0);
  if (speed > 0.5 && z.pace < speed * 0.3 && z.dodge < 0) { if ((z.stuck += dt) > 0.35) { z.stuck = 0; z.dodge = world.rng.range(0.4, 1.1); z.dodgeSide = -z.dodgeSide; } } else z.stuck = 0;
}
/** Почув звук. Ворог гравця йде глянути, решті байдуже. */
export function hearPerson(world, b, x, z, k, who) { if (!who || b.state === 'chase' || (b.squad?.fleeing)) return; if (!foeOf(b, who)) { if (who.union?.side !== b.side || !(who.watched > 1)) return; } const e = (1 - k) * 8; Object.assign(b, { state: 'search', tx: x + world.rng.range(-e, e), tz: z + world.rng.range(-e, e), timer: 7 + k * 8, aware: Math.max(b.aware, 0.25 + k * 0.3) }); }
