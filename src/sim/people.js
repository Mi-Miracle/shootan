import { beyond } from './geography.js';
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

/*
 * Живі люди Зони: бандити, бродяги й два угруповання. Вони лежать у тому самому списку, що й зомбі (world.zombies, kind: 'human'),
 * тож кулі, вибухи, авто й обшук тіл працюють для них без змін; думає за них stepPerson().
 * Де чий загін, залежить від зерна (табори SQUADS) або ще й від дня (засідки на дорогах і мандрівники): squadsOf(). Загиблих пам'ятає life.fallen.
 * Ставлення угруповань до гравця: p.rep { сторона: число }, нижче PEOPLE.enemy стріляють. Бандити вороги завжди.
 */
export const SIDES = {
  bandit: { name: 'Бандити', one: 'Бандит', skill: 0.4, job: 'bandit', foes: ['loner', 'order', 'free'], guns: [['sawnoff', 5], ['pistol', 5], ['tec9', 4], ['shotgun', 4], ['tt', 3], ['win1200', 2], ['aksu', 1], ['mac10', 1], ['integral', 0.8]] },
  loner: { name: 'Бродяги', one: 'Бродяга', skill: 0.42, job: 'loner', foes: ['bandit'], guns: [['shotgun', 5], ['sks', 4], ['pistol', 3], ['rifle', 2], ['aksu', 2], ['step', 2], ['mossberg', 1]] },
  order: { name: '«Сторожа»', one: 'Сторожовий', skill: 0.58, job: 'order', foes: ['bandit', 'free'], guns: [['ak', 7], ['aksu', 4], ['saiga', 2], ['ak12', 1.5], ['fort221', 1], ['pkm', 0.5]] },
  free: { name: '«Вольниця»', one: 'Вольник', skill: 0.5, job: 'free', foes: ['bandit', 'order'], guns: [['akm', 5], ['mp5', 3], ['pump', 3], ['sks', 2], ['m4', 1.5], ['mg4', 0.4], ['m14', 0.6]] },
};
/** По чотири вигляди на сторону: одяг це справжні речі, їх можна зняти з тіла. hair: колір волосся під спільне обличчя з тим самим номером. */
export const OUTFITS = {
  bandit: [['leather', 'jeans', 'boots', 'mask', 'gloves'], ['hoodie', 'cargopants', 'workboots', 'beanie'], ['denim', 'jeans', 'boots', 'bandana', 'mask'], ['leather', 'cargopants', 'boots', 'cap']],
  loner: [['jacket', 'cargopants', 'hiking', 'beanie', 'schoolbag'], ['raincoat', 'jeans', 'boots', 'hunthat', 'backpack'], ['fieldjacket', 'milpants', 'boots', 'ushanka'], ['workjacket', 'workpants', 'workboots', 'cap', 'schoolbag']],
  order: [['milcoat', 'milpants', 'boots', 'helmet', 'platevest', 'gloves'], ['milcoat', 'milpants', 'boots', 'beret', 'chestrig'], ['fieldjacket', 'milpants', 'boots', 'sfera', 'platevest', 'mask'], ['gorka', 'gorkapants', 'boots', 'taccap', 'chestrig']],
  free: [['gorka', 'gorkapants', 'hiking', 'shemagh', 'chestrig'], ['fieldjacket', 'cargopants', 'hiking', 'panama', 'policevest'], ['hoodie', 'milpants', 'boots', 'bandana', 'chestrig'], ['raincoat', 'gorkapants', 'boots', 'beanie']],
};
/** Яка частка жінок і як їх звуть. */
const HERS = { bandit: 0.12, loner: 0.3, order: 0.2, free: 0.35 }, SHE_NAMES = { bandit: ['Гадюка', 'Голка', 'Руда', 'Кусачка'], loner: ['Оксана', 'Ластівка', 'Мавка', 'Дарка', 'Калина', 'Сова', 'Рута'], order: ['Сталь', 'Варта', 'Криця', 'Рись'], free: ['Зірка', 'Іскра', 'Веремія', 'Ружа', 'Хуртовина'] };
const NAMES = {
  bandit: ['Кривий', 'Шило', 'Рудий', 'Цвях', 'Бугай', 'Фікса', 'Чиряк', 'Сивий', 'Косар', 'Штир', 'Хрящ', 'Тумба'], loner: ['Сашко', 'Їжак', 'Береза', 'Пилип', 'Мартин', 'Сойка', 'Чумак', 'Левко', 'Грак', 'Осика', 'Тихий', 'Журба'],
  order: ['Граніт', 'Щит', 'Засув', 'Крук', 'Довбня', 'Мур', 'Статут', 'Кремінець'], free: ['Вітер', 'Джміль', 'Хміль', 'Бурлака', 'Полин', 'Стриж', 'Реп\'ях', 'Гопак'],
};
/** Постійні табори. boss: ватажок угруповання, він дає завдання. */
export const SQUADS = [
  { key: 'atp', side: 'bandit', x: 984, z: 9360, n: 3, name: 'Автобаза' }, { key: 'junk', side: 'bandit', x: 1990, z: 5270, n: 5, name: 'Брухтовище' }, { key: 'darkv', side: 'bandit', x: 6388, z: -3230, n: 6, name: 'Тінистий яр' }, { key: 'ferma', side: 'bandit', x: 3000, z: 7350, n: 4, name: 'Стара ферма' }, { key: 'dump', side: 'bandit', x: -11250, z: -4930, n: 4, name: 'Звалище техніки' },
  { key: 'sklad', side: 'order', x: -2504, z: 1420, n: 6, name: 'Військові комори', boss: { id: 'kremin', name: 'Полковник Кремінь' } }, { key: 'lelivpost', side: 'order', x: -215, z: 268, n: 3, name: 'КПП «Лелів»' }, { key: 'agro', side: 'order', x: -4636, z: -270, n: 4, name: 'НДІ «Агросвіт»' },
  { key: 'rostok', side: 'free', x: 2744, z: 1916, n: 6, name: 'Завод «Паросток»', boss: { id: 'vykhor', name: 'Отаман Вихор' } }, { key: 'jup', side: 'free', x: -9824, z: 2924, n: 4, name: 'Завод «Сатурн»' },
  { key: 'zaton', side: 'loner', x: 454, z: -3986, n: 4, name: 'Стара заводь' }, { key: 'yantar', side: 'loner', x: -8596, z: -2582, n: 3, name: 'Бурштинове' }, { key: 'lisny', side: 'loner', x: -3350, z: 5650, n: 3, name: 'Лісництво' },
];
export const BOSSES = SQUADS.filter((s) => s.boss).map((s) => ({ ...s.boss, side: s.side, kind: 'boss', x: s.x, z: s.z, place: s.name }));
const START = { x: -896, z: 10299 }; // біля селища новачків засідок немає

/** Загони, що сьогодні стоять чи йдуть цією ділянкою. */
export function squadsOf(world, ch) {
  if (ch.out || ch.pocket) return [];
  const m = world.map, day = Math.floor(world.time / 24), out = SQUADS.filter((s) => m.cell(s.x) === m.cell(ch.x) && m.row(s.z) === m.row(ch.z)).flatMap((s) => { const c = world.war?.camps[s.key]; return c && !c.side ? [] : [{ ...s, side: c?.side ?? s.side, n: c && !s.boss ? Math.max(1, Math.min(s.n, c.n)) : s.n, boss: c && c.side !== s.side ? undefined : s.boss, kind: 'camp' }]; }); if (out.length || Math.hypot(ch.x - START.x, ch.z - START.z) < 900) return out;
  const r = makeRng(Math.floor(hash2(ch.ci, day * 13 + 5, m.cfg.seed + 611) * 2 ** 31)), roll = r.next(); if (ch.place || roll > PEOPLE.ambush + PEOPLE.roam) return out;
  if (roll < PEOPLE.ambush) { // засідка: лише там, де ділянкою йде дорога
    for (let i = 0; i < 60; i++) { const x = ch.x + r.range(-110, 110), z = ch.z + r.range(-110, 110); if (!m.isRoad(x, z) || beyond(x, z, -12)) continue; const a = r.range(0, 6.28), q = [x + Math.cos(a) * 9, z + Math.sin(a) * 9]; if (m.isRoad(...q) || m.terrain.height(...q) < 1.6) continue; out.push({ key: `a${ch.ci}.${day}`, side: 'bandit', kind: 'ambush', x: q[0], z: q[1], n: r.int(2, 3) }); break; } return out;
  }
  const k = r.next(), side = k < 0.58 ? 'loner' : k < 0.72 ? 'bandit' : k < 0.86 ? 'order' : 'free'; for (let i = 0; i < 20; i++) { const x = ch.x + r.range(-100, 100), z = ch.z + r.range(-100, 100); if (m.terrain.height(x, z) < 1.8 || beyond(x, z, -6)) continue; out.push({ key: `w${ch.ci}.${day}`, side, kind: 'walk', x, z, way: r.range(0, 6.28), n: side === 'loner' ? r.int(1, 3) : r.int(2, 4) }); break; } return out;
}
export const roomy = (w, x, z, r = 0.45) => { const g = w.map.terrain.height(x, z); return g > 1.5 && !havenAt(w.map, x, z, 6) && !w.map.col.near(x, z, r + 0.4).some((c) => c.maxY > g + 0.4 && c.minY < g + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)); };

export function makePerson(world, side, x, z, squad = null, no = 0, boss = null) {
  const r = world.rng, S = SIDES[side], id = world.newId(), look = boss ? 0 : r.int(0, 3), att = {}; for (const i of OUTFITS[side][look]) att[ITEMS[i].slots[0]] = world.make(i, 1, { cond: r.int(35, 95) });
  let k = r.next() * S.guns.reduce((s, q) => s + q[1], 0); const gun = boss ? { order: 'ak', free: 'akm' }[side] : S.guns.find(([, w]) => (k -= w) < 0)[0], G = ITEMS[gun], l = NAMES[side], from = squad ? (squad.names ??= r.int(0, 99)) : r.int(0, 99), name = boss?.name ?? l[(from + no * 5) % l.length];
  const she = !boss && hash2(id, 43) < HERS[side], her = SHE_NAMES[side];
  const z0 = { id, uid: id, kind: 'human', ...(she ? { she: 1 } : {}), job: S.job, side, look, att, name: she ? her[(from + no * 3) % her.length] : name, x, z, y: world.map.terrain.height(x, z), vx: 0, vy: 0, vz: 0, grounded: true, yaw: r.range(-3, 3), hp: boss ? 220 : r.int(...PEOPLE.hp), state: 'idle', homeX: x, homeZ: z, tx: x, tz: z, speed: r.range(...KINDS.human.speed), timer: r.range(0, 5), sense: r.next() * 0.25, target: null, lost: 0, stuck: 0, dodge: 0, dodgeSide: 1, attack: 0, cool: 0, stun: 0, deadFor: 0, pace: 0, aware: 0,
    gun, ammo: G.mag, burst: 0, ready: 0, load: 0, bitten: 0, foe: null, squad, no };
  z0.face = { id: boss?.id ?? `p${id}`, kind: boss ? 'boss' : side === 'loner' ? 'loner' : 'man', side, name: z0.name, haven: null, man: z0, get x() { return z0.x; }, get y() { return z0.y; }, get z() { return z0.z; }, get yaw() { return z0.yaw; } };
  return z0;
}
/** Виводить загін у світ. fallen: ключ → коли кожен із загиблих упав. */
export function muster(world, s, far = 60) {
  const S = { ...s, tx: s.x, tz: s.z, next: 0, foes: new Set() }, dead = world.life?.fallen.get(s.key) ?? []; let n = 0;
  for (let i = 0; i < s.n; i++) { if (dead.some(([no]) => no === i)) continue; for (let k = 0; k < 40; k++) { const a = world.rng.range(0, 6.28), d = s.kind === 'camp' ? world.rng.range(2, 6 + k * 0.4) : world.rng.range(0.5, 3 + k * 0.2), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (!roomy(world, x, z) || !world.farFromPlayers(x, z, far)) continue; const m = makePerson(world, s.side, x, z, S, i, i === 0 ? s.boss : null); if (s.kind === 'ambush') { m.homeX = x; m.homeZ = z; } world.zombies.push(m); n++; break; } }
  return n;
}

// ---------- ставлення ----------
export const foeOf = (z, p) => z.side === 'bandit' || !!z.squad?.foes.has(p.id) || (p.rep?.[z.side] ?? 0) <= PEOPLE.enemy;
export const repName = (v) => (v <= PEOPLE.enemy ? 'ворог' : v < -5 ? 'підозрілий' : v < 15 ? 'чужий' : v < 45 ? 'знайомий' : 'свій');
export function addRep(p, side, n) { if (!SIDES[side] || side === 'bandit') return; p.rep = { ...p.rep, [side]: clamp((p.rep?.[side] ?? 0) + n, -100, 100) }; }
/** Людина, з якою можна поговорити: мирна, жива й не в бою. */
export const talkable = (z, p) => z.side && z.state !== 'dead' && z.state !== 'chase' && !foeOf(z, p);
/** Мешканець селища або людина Зони за id. */
export const folkBy = (world, id) => world.map.folk?.find((q) => q.id === id) ?? world.zombies.find((z) => z.side && z.state !== 'dead' && z.face.id === id)?.face ?? null;

const mates = (world, z) => world.zombies.filter((q) => q.side === z.side && q.state !== 'dead' && (q === z || (q.squad && q.squad === z.squad)) && Math.hypot(q.x - z.x, q.z - z.z) < PEOPLE.shout);
const HAIL = { bandit: ['Он іще один ходячий гаманець!', 'Стій! Рюкзак на землю!', 'Мочи його!'], loner: ['Ти сам це почав!', 'Здурів? Стріляй у нього!'], order: ['Порушник! Вогонь!', 'Ціль бачу!'], free: ['Гуртом його, хлопці!', 'Ану, ковток свинцю!'] };
/** Загін береться до гравця. */
function engage(world, z, p) {
  const first = !mates(world, z).some((q) => q.state === 'chase' && q.target === p.id); for (const q of mates(world, z)) if (q.state !== 'chase' || q.target !== p.id) Object.assign(q, { state: 'chase', target: p.id, foe: null, lost: 0, tx: p.x, tz: p.z, ready: 0, aware: 1, cool: world.rng.range(0.3, 1.1) });
  if (first && Math.hypot(p.x - z.x, p.z - z.z) < 45) world.say(p, `${z.name}: ${world.rng.pick(HAIL[z.side])}`);
}
/** Влучили в людину. by: гравець, інша людина (by.man) або ніхто. */
export function struckPerson(world, z, by) {
  z.load = Math.max(z.load, 0); if (by.gear) { if (!foeOf(z, by)) { z.squad?.foes.add(by.id); addRep(by, z.side, -PEOPLE.hurtRep); if (!z.squad) addRep(by, z.side, -60); } if (z.state !== 'dead') engage(world, z, by); }
  if (z.state !== 'dead') pinned(world, z, 0.35); if (by.gear) return; if (by.man && by.man.state !== 'dead' && z.state !== 'dead' && z.target === null) { z.foe = by.man; z.state = 'chase'; z.lost = 0; }
}
/** Загинув: зброя падає поруч, загін пам'ятає втрату, стосунки міняються. */
export function fallPerson(world, z, by) {
  const G = ITEMS[z.gun], r = world.rng, it = world.make(z.gun, 1, { cond: r.int(28, 70), ammo: Math.min(z.ammo, G.mag) }); if (fed(z.gun)) { it.att.mag ??= world.make(magFor(z.gun)); it.att.mag.ammo = 0; } world.placeLoot(it, z.x - Math.cos(z.yaw) * 0.6, z.y + 0.4, z.z + Math.sin(z.yaw) * 0.6);
  if (z.squad && world.life && !z.squad.group) world.life.fallen.set(z.squad.key, [...(world.life.fallen.get(z.squad.key) ?? []), [z.no, world.time]]);
  for (const p of world.players.values()) for (const t of p.tasks ?? []) if (t.kind === 'clear' && t.squad === z.squad?.key) t.got = Math.min(t.n, (t.got ?? 0) + 1);
  if (!by.gear) return; deed(world, by, z.side === 'bandit' ? 'bandit' : 'man'); addRep(by, z.side, -PEOPLE.killRep); for (const [k, S] of Object.entries(SIDES)) if (S.foes.includes(z.side)) addRep(by, k, PEOPLE.thankRep);
}
/** Кишені загиблого: купони, набої до його зброї й те, що носять такі люди. */
export function fillPerson(world, z) {
  const r = world.rng, put = (o, it) => { const s = findSpace(o, it); if (s) putInCargo(o, it, s.x, s.y, s.r); }; z.pockets = [6, 3]; z.cargo = []; put(z, world.make('coupon', r.int(...(z.side === 'order' || z.side === 'free' ? [25, 110] : [12, 75])))); put(z, world.make(ITEMS[z.gun].ammo, r.int(4, 16)));
  const T = { bandit: 'pockets', loner: 'hunter', order: 'soldier', free: 'soldier' }[z.side], roll = (o, n) => { for (let i = 0; i < n; i++) { const l = rollLoot(T, r); put(o, world.make(l.item, l.count, l)); } }; roll(z, r.int(1, 3)); if (z.att.back) roll(z.att.back, r.int(1, 4));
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
  for (const b of world.zombies) { if (b === z || b.state === 'dead' || (b.side && !SIDES[z.side].foes.includes(b.side)) || Math.abs(b.x - z.x) > 48 || Math.abs(b.z - z.z) > 48) continue; const d = Math.hypot(b.x - z.x, b.z - z.z); if (d < bd && (b.side ? d < 48 : d < (b === z.foe ? 38 : 26)) && world.map.col.clear(z.x, z.y + 1.55, z.z, b.x, b.y + (KINDS[b.kind].low ? 0.4 : 1.2), b.z)) { bd = d; best = b; } }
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
  const r = world.rng, S = z.squad; z.timer -= dt; const pal = [...world.players.values()].find((p) => p.alive && p.vehicle === null && Math.hypot(p.x - z.x, p.z - z.z) < 3.2 && !foeOf(z, p)); if (pal) return { gx: z.x, gz: z.z, speed: 0, face: Math.atan2(-(pal.x - z.x), -(pal.z - z.z)) }; // хтось підійшов поговорити
  const loot = plunder(world, z, dt); if (loot) return loot; z.low = 0;
  if (S?.group) { // загін зі своєю метою (war.js)
    const m = march(world, S, z); if (!m.rest) { const l = Math.hypot(m.x - z.x, m.z - z.z), side = m.hurry || z.no === 0 ? 0 : 1.4; const a = Math.atan2(m.x - z.x, m.z - z.z) + Math.PI / 2, w = (z.no % 2 ? 1 : -1) * side; return { gx: m.x + Math.sin(a) * w, gz: m.z + Math.cos(a) * w, speed: l < 1 ? 0 : m.hurry ? 2.9 : 1.65 }; }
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
