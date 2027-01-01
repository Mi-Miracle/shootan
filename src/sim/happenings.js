import { inPocket } from './breachdata.js';
import { beyond } from './geography.js';
import { makeAnimal } from './animals.js';
import { explode, pourFire } from './blasts.js';
import { fill } from './boxes.js';
import { HAPPEN } from './config.js';
import { lower, raise } from './guests.js';
import { findSpace, putInCargo } from './inventory.js';
import { havenAt } from './haven.js';
import { deed } from './journal.js';
import { addRep, makePerson, muster } from './people.js';
import { sideOf } from './radio.js';
import { RELICS } from './relics.js';
import { buildingAt } from './senses.js';
import { rollZombie } from './zombies.js';

/*
 * Випадкові події поруч із гравцем, удень і вночі: падає гелікоптер, грабують колону, спускається вантаж, бродяги відбиваються від мертвих…
 * world.happen: { next: секунд до наступної, n: лічильник, list }. Подія: { id, kind, x, y, z, rot, t: секунд від початку, phase: 'air' | 'on', born, props, crates, heard }.
 * props: що стоїть на місці (модель, зсув уздовж і впоперек, нахил), перешкоди з них піднімає stand(). crates: ящики, самі вони лежать у world.boxes під ключем ev<id>:<номер>.
 * Подія ніколи не стається біля безпечної зони чи дому гравця: site().
 * Новий вид: запис у KINDS (air: скільки секунд летить) і, якщо треба, модель у happen3d.js.
 */
const TAU = Math.PI * 2, NOBODY = { id: null, kills: 0 };
/** Перешкоди моделей: [уздовж, упоперек, радіус, висота]. */
const HULL = {
  heli: [[5.2, 0, 1.3, 2.4], [3, 0, 1.35, 2.6], [0.8, 0, 1.35, 2.6], [-1.4, 0, 1.2, 2.5], [-3.6, 0, 0.8, 2.2], [-5.6, 0, 0.45, 2], [-7.6, 0, 0.4, 2.1], [-9.6, 0, 0.5, 2.6]],
  'truck:0': [[2.7, 0, 1.05, 1.45], [1.2, 0, 1.1, 2.4], [-0.5, 0, 1.1, 1.5], [-2, 0, 1.1, 1.5], [-3.3, 0, 1.1, 1.5]], 'truck:1': [[2.7, 0, 1.05, 1.45], [1.2, 0, 1.1, 2.4], [-0.5, 0, 1.1, 2.9], [-2, 0, 1.1, 2.9], [-3.3, 0, 1.1, 2.9]],
  sputnik: [[0, 0, 0.9, 1.2]], evcrate: [[-0.25, 0, 0.36, 0.56], [0.25, 0, 0.36, 0.56]],
};
/** Точка моделі в світі: along вперед (+z моделі), side вбік. */
export const spotOf = (e, along, side = 0) => { const s = Math.sin(e.rot), c = Math.cos(e.rot); return [e.x + s * along + c * side, e.z + c * along - s * side]; };
const near = (world, e, r) => [...world.players.values()].filter((p) => p.alive && Math.hypot(p.x - e.x, p.z - e.z) < r);
const ground = (world, x, z) => world.map.terrain.height(x, z);

export const KINDS = {
  heli: { name: 'Збитий гелікоптер', often: 20, air: 11, hear: 900, say: 'Над лісом захлинається гелікоптер. Падає десь', radio: 'Втрачено зв\'язок із бортом. Останній відгук', begin() {}, land: crash },
  convoy: { name: 'Напад на колону', often: 19, road: true, hear: 620, say: 'Чути стрілянину: на дорозі б\'ються', radio: 'Колону обстріляно на дорозі, потрібна допомога', begin: ambush },
  drop: { name: 'Скинутий вантаж', often: 17, air: 32, hear: 900, say: 'Гуде літак, під куполом спускається вантаж', radio: 'Вантаж скинуто', begin(world, e) { world.emit({ type: 'plane', x: e.x, y: e.y + 160, z: e.z, rot: e.rot }); }, land: delivered },
  siege: { name: 'Бродяги в облозі', often: 15, hear: 520, say: 'Хтось кличе на поміч і відстрілюється', radio: 'Нас обступили мертві, хто чує, допоможіть', begin: siege },
  stampede: { name: 'Перелякане стадо', often: 9, close: true, hear: 260, say: 'Земля гуде від копит: звірі тікають', begin: stampede },
  sputnik: { name: 'Уламок супутника', often: 9, air: 5, hear: 1400, say: 'Небо розкреслив вогняний слід. Упало', radio: 'Спостерігаємо падіння об\'єкта з орбіти', begin() {}, land: impact },
  clash: { name: 'Сутичка загонів', often: 11, hear: 560, say: 'Два загони не поділили дорогу, стріляють', radio: 'Веду бій, потрібне підкріплення', begin: clash },
};
export const makeHappen = (rng) => ({ next: rng.range(...HAPPEN.first), n: 0, list: [] });

// ---------- де ----------
const farFromHome = (world, x, z, r) => !world.homes?.some((h) => Math.hypot(h.x - x, h.z - z) < r);
const clearAt = (world, x, z, r) => !world.map.col.near(x, z, r).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
/** Вільне місце неподалік гравця. roadside: просто на дорозі, тоді rot іде вздовж неї. */
export function site(world, p, K = {}) {
  if (inPocket(p.x)) return null; const r = world.rng, m = world.map, T = m.terrain, [lo, hi] = K.close ? HAPPEN.close : HAPPEN.far;
  for (let i = 0; i < 160; i++) {
    const a = r.range(0, TAU), d = r.range(lo, hi), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (m.chunkAt && !m.chunkAt(x, z)) continue;
    if (T.height(x, z) < 1.7 || (m.zone && beyond(x, z, -8)) || T.slope(x, z) > 0.32 || havenAt(m, x, z, HAPPEN.haven) || !farFromHome(world, x, z, HAPPEN.home) || buildingAt(world, x, z) || !world.farFromPlayers(x, z, lo * 0.8)) continue; let rot = r.range(0, TAU);
    if (K.road) { const best = Array.from({ length: 16 }, (_, k) => k * Math.PI / 16).find((q) => [-13, -7, 0, 7, 13].every((l) => m.isRoad(x + Math.sin(q) * l, z + Math.cos(q) * l) && clearAt(world, x + Math.sin(q) * l, z + Math.cos(q) * l, 1.6))); if (best === undefined) continue; rot = best; } else if (m.isRoad(x, z) || !clearAt(world, x, z, i < 110 ? 5 : 2.6)) continue;
    return { x, y: T.height(x, z), z, rot };
  }
  return null;
}
/** Починає подію kind (або випадкову) біля гравця p. at: точне місце (для чит-меню й тестів). */
export function happen(world, p, kind = null, at = null) {
  const H = world.happen, r = world.rng; if (!kind) { let k = r.next() * Object.values(KINDS).reduce((s, q) => s + q.often, 0); kind = Object.entries(KINDS).find(([n, q]) => n !== H.last && (k -= q.often) < 0)?.[0] ?? 'drop'; }
  const K = KINDS[kind], s = at ?? site(world, p, K); if (!s) return null; H.last = kind; const e = { id: ++H.n, kind, ...s, t: 0, phase: K.air ? 'air' : 'on', born: world.time, props: [], crates: [], heard: [] };
  H.list.push(e); K.begin(world, e, p); world.emit({ type: 'happen', id: e.id, kind, x: e.x, y: e.y, z: e.z });
  for (const q of near(world, e, K.hear)) { e.heard.push(q.id); world.say(q, `${K.say} ${sideOf(e.x - q.x, e.z - q.z)}`); } return e;
}

// ---------- що стоїть на місці ----------
/** Об що тут можна впертися: корпуси з HULL. Екран гравця онлайн кличе це сам. */
export function hulls(map, e) {
  const cols = []; for (const o of e.props) for (const [along, side, r, h] of HULL[o.type] ?? []) { const [x, z] = spotOf(o, along, side); cols.push({ cyl: true, x, z, r, minY: o.y - 1, maxY: o.y + h, mat: 'metal' }); } raise(map, `ev${e.id}`, cols);
}
/** Перешкоди події. Після завантаження збереження піднімаються знову. */
export function stand(world, e) {
  hulls(world.map, e);
}
function put(world, e, type, along, side, turn = 0, tilt = null) { const [x, z] = spotOf(e, along, side), o = { type, x, y: ground(world, x, z), z, rot: e.rot + turn, ...(tilt ? { tilt } : {}) }; e.props.push(o); return o; }
/** Ящик із трофеями: tables: звідки лут, extra: що точно буде. */
function crate(world, e, name, along, side, tables, n, extra = []) {
  const o = put(world, e, 'evcrate', along, side, world.rng.range(-0.5, 0.5)), id = `ev${e.id}:${e.crates.length}`, b = { uid: world.newId(), box: id, kind: 'evcrate', name, pockets: [8, 5], cargo: [], att: {}, x: o.x, y: o.y, z: o.z, t: world.time, mine: true };
  for (const [item, count] of extra) { const it = world.make(item, count), f = findSpace(b, it); if (f) putInCargo(b, it, f.x, f.y, f.r); } fill(world, b, tables, n, tables[0], 0); world.boxes.set(id, b); e.crates.push(id);
}
const dead = (world, side, x, z) => { const m = makePerson(world, side, x, z); world.zombies.push(m); world.hurtZombie(m, 999, { ...NOBODY, x, z }, 0, 0, 0); };
/** Мертві сходяться на гуркіт. */
function drawn(world, e, n, far = [45, 75]) { const r = world.rng; for (let i = 0; n > 0 && i < 40; i++) { const a = r.range(0, TAU), d = r.range(...far), x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; if (ground(world, x, z) < 1.6 || !clearAt(world, x, z, 0.6) || buildingAt(world, x, z) || havenAt(world.map, x, z, 15) || !world.farFromPlayers(x, z, 28)) continue; const b = rollZombie(world, x, z); Object.assign(b, { state: 'search', tx: e.x + r.range(-6, 6), tz: e.z + r.range(-6, 6), timer: 45, aware: 0.4 }); world.zombies.push(b); n--; } }
/** Загін події. Йде або стоїть, задивлений на (tx, tz). */
function team(world, e, tag, side, x, z, n, to = null, walk = false) {
  const key = `ev${e.id}${tag}`, was = new Set(world.zombies); muster(world, { key, side, kind: walk ? 'walk' : 'ambush', x, z, n, way: 0 }, 25); const l = world.zombies.filter((q) => !was.has(q) && q.squad?.key === key);
  for (const q of l) { if (walk && to) { q.squad.tx = to[0]; q.squad.tz = to[1]; q.squad.next = world.time + 1.5; } else if (to) Object.assign(q, { state: 'search', tx: to[0], tz: to[1], timer: 25, yaw: Math.atan2(-(to[0] - q.x), -(to[1] - q.z)) }); } return l;
}

// ---------- самі події ----------
function crash(world, e) {
  const B = { r: 9, dmg: 150, noise: 260 }; put(world, e, 'heli', 0, 0, 0, [0.1, 0, world.rng.pick([-1, 1]) * 0.32]); stand(world, e); explode(world, e.x, e.y + 0.6, e.z, B, null, 'crash'); for (const [a, s] of [[4.5, 2.2], [-1, -2.6], [1.8, 3]]) { const [x, z] = spotOf(e, a, s); pourFire(world, x, ground(world, x, z), z, null); }
  for (const [a, s] of [[6.6, 2.4], [1.5, -3.4], [-3, 3]]) if (world.rng.chance(0.75)) dead(world, 'order', ...spotOf(e, a, s)); crate(world, e, 'Ящик з гелікоптера', -1, 3.6, ['military', 'soldier'], [4, 7]); crate(world, e, 'Аптечний ящик з гелікоптера', 3, -3.8, ['medical', 'medic'], [3, 6]); stand(world, e); drawn(world, e, world.rng.int(3, 6)); e.patrol = 75;
}
function ambush(world, e) {
  put(world, e, 'truck:1', 5.5, 0.4, world.rng.range(-0.1, 0.1)); put(world, e, 'truck:0', -5, -0.3, world.rng.range(-0.25, 0.25)); crate(world, e, 'Ящик з колони', 0.4, 2, ['military', 'soldier'], [4, 7]); crate(world, e, 'Припаси колони', -10, 0.8, ['shop', 'kitchen', 'medical'], [4, 7]); if (world.rng.chance(0.5)) crate(world, e, 'Інструменти колони', -10.4, -1.2, ['garage', 'worker'], [3, 5]); stand(world, e);
  const s = world.rng.pick([-1, 1]), a = spotOf(e, 0, s * 27), g = spotOf(e, 0, -s * 3.4); team(world, e, 'g', 'order', ...g, world.rng.int(3, 4), a); team(world, e, 'b', 'bandit', ...a, world.rng.int(4, 5), g); dead(world, 'order', ...spotOf(e, 9.5, -s * 2)); if (world.rng.chance(0.6)) dead(world, 'bandit', ...spotOf(e, 1, s * 9));
}
function delivered(world, e) {
  crate(world, e, 'Скинутий вантаж', 0, 0, ['military', 'medical', 'soldier'], [6, 9], [['ammo545', 40], ['medkit', 1]]); put(world, e, 'chute', -2.6, 0.6); stand(world, e); world.emit({ type: 'thump', x: e.x, y: e.y + 0.3, z: e.z }); world.noise(e.x, e.z, 60, null);
  const a = world.rng.range(0, TAU), d = 85, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; team(world, e, 'b', world.rng.pick(['bandit', 'bandit', 'free', 'order']), x, z, world.rng.int(2, 4), [e.x, e.z], true);
}
function siege(world, e) {
  crate(world, e, 'Скарб бродяг', 0, 0, ['hunter', 'home', 'medical'], [2, 4]); stand(world, e); const l = team(world, e, 'g', 'loner', e.x, e.z, 3); e.friends = l.map((q) => q.id); const was = new Set(world.zombies); drawn(world, e, world.rng.int(7, 10), [16, 34]); e.foes = world.zombies.filter((q) => !was.has(q)).map((q) => q.id);
}
/** Облогу знято: бродяги дякують тим, хто поруч. */
function relieved(world, e) {
  const live = (ids) => ids.map((id) => world.zombies.find((q) => q.id === id)).filter((q) => q && q.state !== 'dead'), us = live(e.friends); if (!us.length) { e.over = true; return; } if (live(e.foes).length) return; e.over = true;
  for (const p of near(world, e, 75)) { if (us[0].squad.foes.has(p.id)) continue; addRep(p, 'loner', HAPPEN.thanks); deed(world, p, 'rescue'); world.giveOrDrop(p, world.make('coupon', world.rng.int(60, 140))); world.giveOrDrop(p, world.make(world.rng.pick(['medkit', 'stew', 'ammo12', 'whetstone', 'bandage']))); world.say(p, `${us[0].name}: Без тебе нас би вже їли. Тримай, це тобі`); }
}
function stampede(world, e, p) {
  const r = world.rng, a = Math.atan2(p.z - e.z, p.x - e.x), prey = r.pick(['deer', 'boar', 'horse']), run = (type, back, n) => { for (let i = 0; i < n; i++) { const x = e.x - Math.cos(a) * back + r.range(-7, 7), z = e.z - Math.sin(a) * back + r.range(-7, 7); if (ground(world, x, z) < 1.5 || !clearAt(world, x, z, 0.8)) continue; const b = makeAnimal(world, type, x, z), s = r.range(-14, 14); Object.assign(b, { state: 'flee', timer: r.range(14, 20), tx: p.x + Math.cos(a) * 90 - Math.sin(a) * s, tz: p.z + Math.sin(a) * 90 + Math.cos(a) * s, sense: 3, herd: `ev${e.id}${type}` }); world.animals.push(b); } }; run(prey, 0, r.int(6, 9)); run('wolf', 26, r.int(3, 4));
}
function impact(world, e) {
  explode(world, e.x, e.y + 0.4, e.z, { r: 6, dmg: 90, noise: 220 }, null, 'crash'); put(world, e, 'sputnik', 0, 0, 0, [0.35, 0, 0.5]); const rare = world.rng.chance(HAPPEN.relic) ? [[world.rng.pick(Object.keys(RELICS).filter((k) => !RELICS[k].heart)), 1]] : []; crate(world, e, 'Відсік супутника', 1.6, 1.5, ['lab', 'garage', 'office'], [4, 6], [['battery', 1], ...rare]); stand(world, e);
  for (const [a, s] of [[1.4, -1.2], [-1.6, 0.8]]) { const [x, z] = spotOf(e, a, s); pourFire(world, x, ground(world, x, z), z, null); } drawn(world, e, world.rng.int(2, 4)); e.patrol = 110;
}
function clash(world, e) { const [a, b] = world.rng.pick([['order', 'free'], ['order', 'free'], ['loner', 'bandit']]), A = spotOf(e, 17), B = spotOf(e, -17); team(world, e, 'a', a, ...A, world.rng.int(3, 4), B); team(world, e, 'b', b, ...B, world.rng.int(3, 4), A); crate(world, e, 'Покинутий ящик', 0, 0, ['military', 'soldier'], [2, 4]); stand(world, e); }

// ---------- крок ----------
export function stepHappen(world, dt) {
  const H = world.happen, r = world.rng;
  for (const e of H.list) {
    e.t += dt; const K = KINDS[e.kind]; if (e.phase === 'air' && e.t >= K.air) { e.phase = 'on'; K.land(world, e); }
    if (e.patrol && e.phase === 'on' && (e.patrol -= dt) <= 0) { e.patrol = 0; if (near(world, e, 220).length) { const a = r.range(0, TAU); team(world, e, 'p', 'order', e.x + Math.cos(a) * 85, e.z + Math.sin(a) * 85, 3, [e.x, e.z], true); for (const p of near(world, e, 90)) world.say(p, '«Сторожа» вже йде до місця падіння'); } }
    if (e.kind === 'siege' && !e.over && (e.check = (e.check ?? 2) - dt) < 0) { e.check = 1; relieved(world, e); }
  }
  if ((H.sweep = (H.sweep ?? 0) - dt) < 0) { H.sweep = 5; for (const e of [...H.list]) if (world.time - e.born > HAPPEN.hours && world.farFromPlayers(e.x, e.z, 130)) end(world, e); }
  if (world.storm.phase !== 'calm' || (H.next -= dt) > 0) return; H.next = r.range(...HAPPEN.every); const who = [...world.players.values()].filter((p) => p.alive && !p.away); if (who.length && !happen(world, r.pick(who))) H.next = 45; // не знайшлося місця: спробуємо трохи згодом
}
export function end(world, e) { lower(world.map, `ev${e.id}`); for (const id of e.crates) world.boxes.delete(id); world.happen.list = world.happen.list.filter((q) => q !== e); }
/** Після завантаження: перешкоди на місце, а що летіло, те вже впало. */
export function wakeHappen(world) { for (const e of world.happen.list) { if (e.phase === 'air') e.t = KINDS[e.kind].air; stand(world, e); } }

/** Де зараз те, що летить: { x, y, z, k } , k: 0..1 шляху. */
export function flightAt(e) {
  const T = KINDS[e.kind].air, k = Math.min(1, e.t / T), s = Math.sin(e.rot), c = Math.cos(e.rot);
  if (e.kind === 'heli') { const back = 330 * (1 - k); return { x: e.x - s * back, y: e.y + 0.6 + 78 * (1 - k ** 2.4), z: e.z - c * back, k }; }
  if (e.kind === 'sputnik') { const back = 900 * (1 - k); return { x: e.x - s * back, y: e.y + 520 * (1 - k), z: e.z - c * back, k }; }
  const w = (1 - k) * 26; return { x: e.x + Math.sin(e.t * 0.35) * w * 0.4 - s * w, y: e.y + 95 * (1 - k), z: e.z + Math.cos(e.t * 0.28) * w * 0.3 - c * w, k };
}
/** Подія, про яку гравець знає: чув сам або почув по рації. */
export const knownTo = (world, p) => world.happen.list.filter((e) => e.heard.includes(p.id));
