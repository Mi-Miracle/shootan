import { CARRIER, GUNSHIP, HAULER, HELI, POINTS } from './config.js';
import { FACTIONS, FOES } from './factions.js';
import { beyond, woods } from './geography.js';
import { inPocket } from './breachdata.js';
import { HAVENS } from './haven.js';
import { SQUADS, addRep } from './people.js';
import { raise, lower } from './guests.js';
import { credit, rankOf } from './union.js';
import { findSpace, putInCargo } from './inventory.js';
import { hash2 } from './rng.js';

/*
 * Спірні точки: кожен Зсув (заграва) виносить щось на поверхню в кількох місцях, і фракції б'ються за них аж до наступного.
 * Де вони й що там, залежить лише від зерна й номера заграви. Стан у world.points (іде всім гравцям): { id, kind, name, x, y, z, side: чия, by: хто бере, k: 0..1, t: скільки годин тримають }.
 * Бере той, чиї люди самі стоять у колі: гравець своєї фракції, живі бійці або далекий загін (war.js, мета point). Поки хазяїн тримає точку, ящик поповнюється.
 * Вигляд: src/client/points3d.js. Ящик лежить у world.boxes під ключем pt:<id>.
 */
export const VEINS = {
  seam: { name: 'Жила', about: 'Зсув виніс на поверхню знахідки', gifts: [['frostbead', 1], ['mirrorchip', 1], ['stormseed', 1], ['greenbile', 1]], rate: 1.6 },
  drop: { name: 'Вантаж', about: 'Зсув викинув військовий вантаж', gifts: [['ammo545', 30], ['ammo762', 30], ['grenade', 1], ['ammo9', 30], ['gunoil', 1]], rate: 1 },
  cache: { name: 'Схрон', about: 'Зсув розкрив засипаний склад', gifts: [['medkit', 1], ['bandage', 3], ['iodar', 1], ['beans', 2], ['water', 1]], rate: 1 },
};
/** Хто взагалі б'ється за точки. */
export const CLAIM = ['order', 'liq', 'merid', 'bandit', 'free', 'loner', 'inst'];
/** Чий прапор несе загін: найманці працюють на «Меридіана». */
export const flagOf = (g) => g.hired ?? g.side;
const KINDS = Object.keys(VEINS), PADS = [HELI, CARRIER, HAULER, GUNSHIP].flatMap((M) => M.pads), PLACES = new Set(['village', 'farm', 'factory', 'rail', 'lab', 'checkpoint', 'forester', 'camp', 'town', 'cabin', 'military']);

/** Рівне відкрите місце біля населеного пункту. */
function site(map, n, i, taken) {
  const P = map.plan, T = map.terrain, l = map.places.filter((q) => q.name && PLACES.has(q.kind) && !q.haven && !beyond(q.x, q.z, 300)), h = (k) => hash2(n * 31 + i * 7, k * 13 + 5, map.cfg.seed + 401);
  for (let t = 0; t < 90; t++) {
    const q = l[Math.floor(h(t) * l.length)], a = h(t + 100) * 6.283, d = Math.min(q.r, 260) * (0.5 + h(t + 200) * 0.8) + 40, x = Math.round(q.x + Math.cos(a) * d), z = Math.round(q.z + Math.sin(a) * d);
    if (beyond(x, z, 150) || woods(x, z) > 0.3 || HAVENS.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 420) || SQUADS.some((s) => Math.hypot(s.x - x, s.z - z) < 180) || taken.some((o) => Math.hypot(o.x - x, o.z - z) < 1500) || PADS.some(([u, v]) => Math.hypot(u - x, v - z) < 45) || P.onRoad(x, z, 14, 14, 3) || P.taken(x, z, 14, 14, 4) || P.mines.some((m) => Math.abs(m.x - x) < 60 && Math.abs(m.z - z) < 60)) continue;
    const H = [[0, 0], [5, 5], [-5, 5], [5, -5], [-5, -5]].map(([u, v]) => T.height(x + u, z + v)); if (Math.min(...H) < 2 || Math.max(...H) - Math.min(...H) > 1.6) continue; return { x, z, y: H[0], name: q.name.replace(/ \(.+\)/, '') };
  }
  return null;
}
/** Точки цієї заграви: самі лише місця, без стану. */
export function sitesOf(map, n) { const out = []; if (!map.zone || n < 1) return out; for (let i = 0; i < POINTS.count; i++) { const s = site(map, n, i, out); if (s) { const kind = KINDS[(n + i) % KINDS.length]; out.push({ id: `${n}.${i}`, kind, ...s, name: `${VEINS[kind].name}: ${s.name}` }); } } return out; }

const keyOf = (q) => `pt:${q.id}`;
const cols = (q) => [{ minX: q.x - 0.5, maxX: q.x + 0.5, minZ: q.z - 0.5, maxZ: q.z + 0.5, minY: q.y - 0.5, maxY: q.y + 0.6, mat: 'wood' }, { cyl: true, x: q.x + 1.6, z: q.z, r: 0.12, minY: q.y - 1, maxY: q.y + 6, mat: 'metal' }];
/** Перешкоди точок: і на сервері, і в гравця онлайн. */
export function settlePoints(world) { const ids = (world.points ?? []).map(keyOf); for (const k of [...world.map.guests?.keys() ?? []]) if (k.startsWith('pt:') && !ids.includes(k)) lower(world.map, k); for (const q of world.points ?? []) if (!world.map.guests?.has(keyOf(q))) raise(world.map, keyOf(q), cols(q)); }
export function openPoints(world) {
  for (const q of world.points ?? []) world.boxes.delete(keyOf(q)); world.points = sitesOf(world.map, world.storm.n).map((s) => ({ ...s, side: null, by: null, k: 0, t: 0 })); world.pointsN = world.storm.n;
  for (const q of world.points) { world.boxes.set(keyOf(q), { uid: world.newId(), box: keyOf(q), kind: 'evcrate', name: VEINS[q.kind].name, pockets: [8, 5], cargo: [], att: {}, x: q.x, y: q.y, z: q.z, t: world.time, mine: true }); gift(world, q); gift(world, q); } settlePoints(world);
}
function gift(world, q) { const b = world.boxes.get(keyOf(q)), [item, n] = world.rng.pick(VEINS[q.kind].gifts); if (!b) return; const it = world.make(item, n), f = findSpace(b, it); if (f) putInCargo(b, it, f.x, f.y, f.r); }

/** Чиї люди стоять у колі. Повертає { сторона: скільки }. */
function around(world, q) {
  const S = {}, add = (side, n) => { S[side] = (S[side] ?? 0) + n; }, in2 = (o, r) => Math.hypot(o.x - q.x, o.z - q.z) < r;
  for (const p of world.players.values()) if (p.alive && !(p.down > 0) && p.vehicle === null && !p.ride && p.union && Math.abs(p.y - q.y) < 4 && in2(p, POINTS.ring)) add(p.union.side, 1);
  for (const z of world.zombies) if (z.side && z.state !== 'dead' && in2(z, POINTS.ring * 1.6)) add(z.squad?.group ? flagOf(z.squad.group) : z.side, 1);
  for (const g of world.war?.groups ?? []) if (!g.live && !g.inside && g.goal === 'point' && in2(g, 60)) add(flagOf(g), g.n);
  return S;
}
const hostile = (a, b) => a !== b && FOES[a].includes(b);

/** Крок точок: лише на сервері. tell(текст, x, z) пише новину. */
export function stepPoints(world, dt, tell) {
  if (world.replica || !world.map.zone || !world.war) return; if ((world.pointIn = (world.pointIn ?? 0) - dt) > 0) return; const s = POINTS.every; world.pointIn = s; const h = Math.max(0, world.time - (world.pointAt ?? world.time)); world.pointAt = world.time;
  if (world.storm.n > 0 && world.pointsN !== world.storm.n && world.storm.phase === 'calm') {
    openPoints(world); for (const q of world.points) tell(`Після Зсуву нова точка. ${q.name}`, q.x, q.z);
    for (const p of world.players.values()) if (p.alive && p.union && world.points.length) world.say(p, `Рація, ${FACTIONS[p.union.side].name}: Зсув підняв точки, вони на мапі. Станьте біля ящика й тримайте`);
  }
  if (world.storm.phase !== 'calm') return;
  for (const q of world.points ?? []) {
    const S = around(world, q), l = Object.keys(S).sort((a, b) => S[b] - S[a]); if (q.side) { q.t += h; if ((q.due ??= POINTS.gift) <= q.t) { q.due = q.t + POINTS.gift / VEINS[q.kind].rate; gift(world, q); } }
    const top = l[0]; if (!top || (q.side && S[q.side])) { q.k = Math.max(0, q.k - s / POINTS.take); if (!q.k) q.by = null; continue; } if (l.some((a) => l.some((b) => hostile(a, b)))) continue; // суперечка: спершу розберіться між собою
    if (q.side && !hostile(top, q.side) && !mayClaim(world, q, top)) continue; if (q.by !== top) { q.k = Math.max(0, q.k - s / POINTS.take * 2); if (q.k) continue; q.by = top; }
    q.k += s / POINTS.take * Math.min(2, 0.75 + S[top] * 0.25); if (q.k >= 1) claim(world, q, top, tell);
  }
}
/** Гравець може відібрати точку і в нейтральних. */
const mayClaim = (world, q, side) => [...world.players.values()].some((p) => p.alive && p.union?.side === side && Math.hypot(p.x - q.x, p.z - q.z) < POINTS.ring);
export function claim(world, q, side, tell) {
  const was = q.side; Object.assign(q, { side, by: null, k: 0, t: 0, due: POINTS.gift }); tell(`${q.name}: точку взяли ${FACTIONS[side].they}${was ? `, ${FACTIONS[was].them} витіснено` : ''}`, q.x, q.z);
  for (const p of world.players.values()) if (p.alive && p.union?.side === side && Math.hypot(p.x - q.x, p.z - q.z) < POINTS.ring * 1.6) { const pay = POINTS.pay[rankOf(p)]; world.say(p, `${q.name}: тепер наша. За точку ${pay} купонів, ящик поповнюватиметься, доки тримаємо`); world.giveOrDrop(p, world.make('coupon', pay)); addRep(p, side, POINTS.rep); if (was && FACTIONS[was]) addRep(p, was, -POINTS.rep); if (p.tookN !== world.storm.n) { p.tookN = world.storm.n; credit(world, p); } /* справа зараховується раз на заграву */ world.emit({ type: 'goal', player: p.id }); }
  world.emit({ type: 'point', id: q.id, side, x: q.x, z: q.z, far: true });
}
/** Точка, по яку варто йти цьому загонові. */
export function pointFor(world, g, r) { const side = flagOf(g), l = (world.points ?? []).filter((q) => (!q.side || hostile(side, q.side) || (q.side === side && !(world.war.groups.some((o) => o !== g && flagOf(o) === side && o.goal === 'point' && o.to === q.id)))) && Math.hypot(q.x - g.x, q.z - g.z) < POINTS.far).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z)); return l.length ? l[r.chance(0.75) ? 0 : l.length - 1] : null; }
/** Що видно гравцеві поруч: рядок для екрана або null. */
export function pointWord(world, p) {
  if (!world.points || inPocket(p.x)) return null; const q = world.points.find((o) => Math.hypot(o.x - p.x, o.z - p.z) < POINTS.ring); if (!q) return null; const mine = p.union?.side, own = q.side ? FACTIONS[q.side].name : 'нічия';
  return { q, name: q.name, own, k: q.by ? q.k : 0, by: q.by, hint: !mine ? 'Точки беруть лише ті, хто у фракції' : q.side === mine ? 'Точка наша' : q.by === mine ? 'Беремо точку' : q.by ? 'Її беруть інші: вибий їх' : q.side && !FOES[mine].includes(q.side) ? 'Чужа, але не ворожа: стій у колі, щоб відбити' : 'Стій у колі й не підпускай ворогів' };
}
