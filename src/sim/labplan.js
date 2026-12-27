import { DENS } from './dens.js';
import { STAIR, ZONE_BLOCKS, flight } from './blocks.js';
import { LAB_SITES } from './labdata.js';
import { Room } from './rooms.js';

/*
 * Підземні лабораторії й нутрощі ЧАЕС. Обидва складає dungeon(): список кімнат-прямокутників і дверей між ними; у кожної кімнати свої стіни, підлога й стеля.
 * Лабораторія це сховок (DENS.lab): порожнина під землею й дірка під будкою зі сходами. Де вони стоять: placeLabs (наприкінці плану Зони).
 * У споруди: lamps [[x, y, z]] світильники, hot [[x, y, z, радіус, сила]] випромінювання, lair { key, list } хто тут живе, dark: сюди не дістає небо, plant: чия мережа.
 * Стан світу: world.labs { ключ: { on: до якого часу є струм, t: коли вибито мешканців } }. Двері: крихка річ labdoor (кодова labcode); відчинені лежать у world.broken, як зламані.
 * Код дверей рахує codeOf() із ключа; його пишуть у записках labnote (речі з полем lab), прочитані коди в p.codes.
 */
// ---------- як складено ----------
const T = 0.13;
/**
 * rooms: [x0, z0, x1, z1, вид, висота]; doors: [x, z, 'd' двері | 'c' код | 'o' проріз, ширина]: точка на спільній стіні. Повертає кімнати як { x0…, kind, doors }.
 * y: підлога (усі координати місцеві), mat: стіни.
 */
export function dungeon(b, rooms, doors, { y = 0, mat = 'concrete', floor = 'lino', H = 3 } = {}) {
  const out = []; b.b.y += y; const on = (v, w) => Math.abs(v - w) < 0.02;
  for (const [x0, z0, x1, z1, kind = 'empty', h = H] of rooms) {
    const mine = doors.filter(([x, z]) => ((on(x, x0) || on(x, x1)) && z > z0 && z < z1) || ((on(z, z0) || on(z, z1)) && x > x0 && x < x1)), W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    b.box(cx, -0.25, cz, W, 0.35, D, 'concrete'); b.box(cx, 0.1 + h, cz, W, 0.25, D, 'concrete'); b.box(cx, 0.1, cz, W - T * 2, 0.012, D - T * 2, floor, true).inner = true;
    const side = (axis, at, in0, a, c) => { const hole = mine.filter(([x, z]) => on(axis === 'x' ? z : x, at)).map(([x, z, k, w = 1.3]) => ({ at: axis === 'x' ? x : z, w, y1: k === 'o' ? Math.min(2.6, h - 0.1) : 2.15 })).sort((p, q) => p.at - q.at), f = at + in0 * T / 2, seg = (m, n, lo, hi) => { if (n - m < 0.02 || hi - lo < 0.02) return; if (axis === 'x') b.box((m + n) / 2, 0.1 + lo, f, n - m, hi - lo, T, mat); else b.box(f, 0.1 + lo, (m + n) / 2, T, hi - lo, n - m, mat); }; let cur = a; for (const q of hole) { seg(cur, q.at - q.w / 2, 0, h); seg(q.at - q.w / 2, q.at + q.w / 2, q.y1, h); cur = q.at + q.w / 2; } seg(cur, c, 0, h); };
    side('x', z0, 1, x0, x1); side('x', z1, -1, x0, x1); side('z', x0, 1, z0 + T, z1 - T); side('z', x1, -1, z0 + T, z1 - T); out.push({ x0: x0 + T, z0: z0 + T, x1: x1 - T, z1: z1 - T, kind, h, doors: mine.map(([x, z]) => [x, z, 1.1]) });
  }
  for (const [x, z, k] of doors) if (k !== 'o') { const q = rooms.some((r) => (on(z, r[1]) || on(z, r[3])) && x > r[0] && x < r[2]) ? 0 : 1; b.prop(k === 'c' ? 'labcode' : 'labdoor', x, z, q, [1.34, 2.15, 0.16]); }
  b.b.y -= y; return out;
}
export const lamp = (b, x, y, z, k = 1) => { const [X, Z] = b.rotXZ(x, z); b.b.lamps.push([X, b.b.y + y, Z, k]); b.prop('labamp', x, z, 0, null, y); }, live = (b, x, y, z, kind) => { const [X, Z] = b.rotXZ(x, z); b.b.lair.list.push([X, b.b.y + y, Z, kind]); }, hot = (b, x, y, z, r, k) => { const [X, Z] = b.rotXZ(x, z); b.b.hot.push([X, b.b.y + y, Z, r, k]); };
/** Обстава видів, які описано деінде (tunnels.js): (b, rng, q, r, { fix, W, D }). */
export const FITS = {};
/** Обстава кімнати за видом. */
export function fit(b, rng, q, y, key) {
  const r = new Room(b, rng, q.x0, q.z0, q.x1, q.z1, { doors: q.doors, wear: 0.4, table: 'lab' }), W = q.x1 - q.x0, D = q.z1 - q.z0, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, big = Math.max(1, Math.round(W * D / 40)), wall = () => rng.pick(['n', 's', 'w', 'e']); b.b.y += y;
  const fix = (type, x, z, rot, hit) => { const w = rot % 2 ? hit[2] : hit[0], d = rot % 2 ? hit[0] : hit[2]; if (!r.free(x, z, w, d)) return false; r.used.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); b.prop(type, x, z, rot, hit); return true; };
  if (q.kind === 'way') { r.mess(Math.round((W + D) / 5), ['papers', 'rubble', 'debris', 'boards', 'gasmasks']); for (let t = 3; t < Math.max(W, D) - 1; t += 6) lamp(b, W > D ? q.x0 + t : cx, q.h - 0.02, W > D ? cz : q.z0 + t); }
  else { const n = Math.max(1, Math.round(W / 8)), m = Math.max(1, Math.round(D / 9)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) lamp(b, q.x0 + W * (i + 0.5) / n, q.h - 0.02, q.z0 + D * (j + 0.5) / m); }
  if (q.kind === 'lab') { for (let i = 0; i < big; i++) { r.put('kitchen', wall(), null, { loot: 0.8 }); r.put('console', wall()); r.put('cabinet', wall(), null, { loot: 0.7 }); r.put('desk', null); } r.mess(4 * big, ['papers', 'bottles', 'debris']); r.floorLoot(1); }
  if (q.kind === 'tubes') { for (let x = q.x0 + 1.6; x < q.x1 - 1; x += 2.6) for (const z of [q.z0 + 1.1, q.z1 - 1.1]) fix(`labtube:${rng.int(0, 3)}`, x, z, z < cz ? 0 : 2, [1, 2.5, 1]); r.put('console', null); r.put('desk', null); r.mess(6, ['debris', 'papers', 'rubble']); r.floorLoot(1); r.floorLoot(0.7); }
  if (q.kind === 'servers') { for (let x = q.x0 + 1; x < q.x1 - 0.8; x += 1.1) fix('labrack', x, q.z0 + 0.5, 0, [0.7, 2, 0.8]); fix('labpower', q.x1 - 0.25, cz, 3, [0.9, 1.7, 0.4]); r.put('desk', 's'); r.mess(3); r.floorLoot(0.6); }
  if (q.kind === 'guard') { r.put('desk', null); r.put('locker', 'w', null, { loot: 1 }); r.put('locker', 'e', null, { loot: 1 }); r.put('cot', 'n'); r.mess(3); r.loot = 'military'; r.floorLoot(1); }
  if (q.kind === 'arms') { r.loot = 'military'; for (let i = 0; i < 3; i++) { r.put('locker', wall(), null, { state: 'whole', loot: 1 }); r.put('shelf', wall(), null, { state: 'whole', loot: 1 }); } for (let i = 0; i < 2; i++) fix('ammobox', q.x0 + 1.2 + i * 1.6, cz, 0, [0.98, 0.42, 0.44]); r.floorLoot(1); r.floorLoot(1); r.floorLoot(1); }
  if (q.kind === 'office') { r.put('desk', 'n', null, { state: 'whole' }); r.put('desk', 's'); r.put('cabinet', wall(), null, { loot: 1 }); r.put('safe', wall(), null, { state: 'whole' }); r.put('sofa', wall()); r.wall('board', 'n', 0.3); r.mess(6, ['papers']); r.loot = 'office'; r.floorLoot(1); }
  if (q.kind === 'cells') { for (let x = q.x0 + 1.5; x < q.x1 - 1; x += 2.9) { fix('labcage', x, q.z1 - 1.25, 2, [2.6, 2.3, 0.1]); r.b.prop('cot', x, q.z1 - 0.55, 1); } r.b.prop('surgery', q.x1 - 1.3, q.z0 + 1.9, 0, [0.7, 0.9, 1.9]); r.mess(5, ['rubble', 'debris', 'bottles']); r.loot = 'medical'; r.floorLoot(1); r.floorLoot(0.7); }
  if (q.kind === 'store') { r.loot = rng.pick(['garage', 'military', 'lab']); for (let i = 0; i < 3 * big; i++) r.put('shelf', i % 3 ? wall() : null, null, { state: 'whole', loot: 1 }); fix('drum', q.x0 + 0.6, q.z1 - 0.6, 0, [0.6, 0.94, 0.6]); fix('chest', cx, q.z1 - 0.5, 0, [0.98, 0.62, 0.56]); r.floorLoot(1); }
  if (q.kind === 'wash') { for (const s of ['n', 's', 'w']) r.put('sink', s); r.put('locker', 'e', null, { loot: 1 }); r.put('locker', wall(), null, { loot: 1 }); r.mess(3, ['debris', 'gasmasks', 'gasmasks']); r.loot = 'soldier'; r.floorLoot(1); r.floorLoot(0.6); }
  if (q.kind === 'control') { r.b.prop('labboard', cx, q.z1 - 0.2, 2, [Math.min(W - 1, 14), 2.4, 0.35]); for (const k of [0.2, 0.5, 0.8]) fix('console', q.x0 + W * k, q.z1 - 2.6, 2, [2, 1.1, 0.8]); for (let i = 0; i < 3; i++) r.seat(q.x0 + W * (0.25 + i * 0.22), q.z1 - 3.6); r.put('cabinet', 'w', null, { loot: 1 }); r.put('cabinet', 'e', null, { loot: 1 }); r.mess(6, ['papers', 'papers', 'debris', 'boards']); r.floorLoot(1); }
  if (q.kind === 'core') { fix(`labcore:${LAB_SITES[key].core}`, cx, q.z0 + 4, 0, [4.4, 4.2, 4.4]); for (const s of [-1, 1]) { fix('console', cx + s * 5, cz + 1, s < 0 ? 1 : 3, [2, 1.1, 0.8]); fix(`labtube:${rng.int(0, 3)}`, cx + s * 9, q.z0 + 1.2, 0, [1, 2.5, 1]); } for (let i = 0; i < 2; i++) { r.put('cabinet', wall(), null, { loot: 1, state: 'whole' }); r.put('safe', wall(), null, { state: 'whole' }); } r.mess(6, ['papers', 'debris', 'rubble']); r.floorLoot(1); r.floorLoot(1); hot(b, cx, 1, q.z0 + 4, 9, 0.4); }
  if (q.kind === 'pumps') { for (let z = q.z0 + 5; z < q.z1 - 3; z += 9) for (const x of [q.x0 + W * 0.28, q.x0 + W * 0.72]) fix('nppump', x, z, 0, [3.4, 6, 3.4]); r.mess(10, ['rubble', 'debris', 'boards', 'rubble']); r.loot = 'garage'; r.floorLoot(1); r.floorLoot(1); for (let z = q.z0 + 5; z < q.z1; z += 12) lamp(b, cx, 6.4, z, 3.4); }
  if (q.kind === 'cables') { for (let z = q.z0 + 1.5; z < q.z1 - 1; z += 2.4) fix('labrack', q.x0 + 0.6, z, 1, [0.7, 2, 0.8]); r.put('desk', null); r.mess(4, ['rubble', 'debris']); r.loot = 'garage'; r.floorLoot(1); }
  if (q.kind === 'power') { fix('labpower', q.x1 - 0.25, cz, 3, [0.9, 1.7, 0.4]); for (const x of [0.25, 0.55]) fix('nppgen', q.x0 + W * x, q.z0 + 1.8, 0, [2, 1.7, 2.4]); r.mess(3); r.floorLoot(1); }
  FITS[q.kind]?.(b, rng, q, r, { fix, W, D });
  b.b.y -= y; return r;
}
export const note = (b, key, x, y, z) => { const [X, Z] = b.rotXZ(x, z); (b.b.notes ??= []).push([X, b.b.y + y, Z, key]); };
/** Сходи вниз і будка над ними; S: на якій висоті земля. */
export function descent(b, S) {
  const run = 8.4, k = 24, rise = (S - 0.1) / k; b.box(0, -0.3, -4.6, 3, 0.4, 1, 'concrete'); for (let i = 0; i < k; i++) b.box(0, i * rise - 0.4, -4.3 + (i + 0.5) * run / k, 3, 0.5 + rise, run / k, 'concrete'); b.box(0, S - 0.4, 4.7, 3, 0.4, 1.4, 'concrete');
  for (const s of [-1, 1]) b.box(s * 1.65, -0.2, 0.1, 0.32, S + 2.9, 10.6, 'concrete'); b.box(0, 2.72, -5.1, 3, S - 0.1, 0.3, 'concrete'); b.box(0, S + 2.55, 0.1, 3.9, 0.3, 11, 'concrete'); b.box(0, S + 2.2, 5.3, 3, 0.36, 0.24, 'concrete'); for (const s of [-1, 1]) b.box(s * 1.1, S - 0.3, 5.3, 0.8, 2.6, 0.24, 'concrete'); b.door(0, 5.3, 0, 1); { const [x, z] = b.rotXZ(0, 7); b.b.hatch = { x, z }; }
  lamp(b, 0, 2.7, -3.2); lamp(b, 0, S + 2.5, 3.6);
}

DENS.lab = { sink: 6, roof: 3.6, void: [-22.5, -44.5, 22.5, -5], open: [[-1.5, -5, 1.5, 4]], w: 5, d: 12, need: 6.6, deep: true, area: [-23, -45, 23, 6] };
function lab(b, rng, { key }, g) {
  const L = LAB_SITES[key], D = DENS.lab, m = L.flip, X = (x) => x * m, box = (x0, z0, x1, z1, ...r) => [Math.min(X(x0), X(x1)), z0 - 6, Math.max(X(x0), X(x1)), z1 - 6, ...r], at = (x, z, ...r) => [X(x), z - 6, ...r], S = g(0, 0);
  Object.assign(b.b, { w: D.w, d: D.d, h: 3.4, sink: D.sink, slim: true, den: true, deep: true, lab: key, name: L.name, lamps: [], hot: [], lair: { key, list: [] }, dark: true }); const [ax, az] = b.rotXZ(-22.2, -44.2), [bx, bz] = b.rotXZ(22.2, -5); b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) };
  const rooms = [box(-5, -6, 5, 1, 'guard'), box(-14, -6, -5, 1, 'arms'), box(5, -6, 14, 1, 'office'), box(-1.5, -26, 1.5, -6, 'way'), box(-20, -15, -1.5, -12, 'way'), box(1.5, -15, 20, -12, 'way'), box(-11, -12, -1.5, -6, 'lab'), box(-20, -12, -11, -6, 'servers'), box(1.5, -12, 11, -6, 'cells'), box(11, -12, 20, -6, 'store'), box(-20, -25, -1.5, -15, 'lab'), box(1.5, -25, 20, -15, 'tubes'), box(-14, -38, 14, -26, 'core'), box(14, -38, 21, -26, 'store')];
  const doors = [at(0, 1, 'o', 2.6), at(-5, -3, 'c'), at(5, -3, 'd'), at(0, -6, 'd'), at(-1.5, -13.5, 'o', 2.4), at(1.5, -13.5, 'o', 2.4), at(-6, -12, 'd'), at(-16, -12, 'd'), at(6, -12, 'd'), at(16, -12, 'd'), at(-10, -15, 'd'), at(-1.5, -20, 'o', 1.3), at(10, -15, 'd'), at(0, -26, 'c'), at(14, -32, 'd')], q = dungeon(b, rooms, doors); for (const r of q) fit(b, rng, r, 0, key);
  descent(b, S); b.prop(`labhut:${L.core}`, 0, 5.3, 0, null, S);
  // Мешканці й записки з кодом
  for (const [i, [x, z]] of [[0, [6, -13.5]], [1, [-14, -20]], [2, [10, -20]], [3, [-10, -13.5]], [0, [4, -9]], [1, [15, -18]], [2, [-5, -17]]].entries()) live(b, X(z[0]), 0.15, z[1] - 6, L.live[x]); live(b, X(-6), 0.15, -37, L.live[0]); live(b, X(6), 0.15, -36, L.boss);
  note(b, key, X(9), 0.95, -9); note(b, key, X(7), 0.2, -26); 
}
ZONE_BLOCKS.lab = (b, rng, o, g) => lab(b, rng, o, g);

/** Четвертий блок під «Укриттям»: оболонка, золотий коридор, щит керування, насосні, «Слоняча нога» і центральний зал угорі. */
ZONE_BLOCKS.sarcophagus = (b, rng) => {
  const key = 'npp', H = 28; Object.assign(b.b, { w: 96, d: 78, h: 60, slim: true, lab: key, name: LAB_SITES.npp.name, lamps: [], hot: [], lair: { key, list: [] }, dark: true, spots: [] }); const [ax, az] = b.rotXZ(-46, -27), [bx, bz] = b.rotXZ(46, 35); b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) };
  const R = 'rust'; b.box(0, -2, 4, 92, 1.85, 62, 'concrete'); b.box(-45.5, -0.1, 4, 1, H, 62, R); b.box(45.5, 2.8, 4, 1, H - 2.9, 62, R); b.box(45.5, -0.1, -2.9, 1, 2.9, 48.2, R); b.box(45.5, -0.1, 29.8, 1, 2.9, 10.4, R); b.box(0, -0.1, -26.5, 90, H, 1, R);
  b.box(-22, -0.1, 34.5, 46, 2.7, 1, R); b.box(24, -0.1, 34.5, 42, 2.7, 1, R); b.box(0, 2.6, 34.5, 90, H - 2.7, 1, R); b.box(0, H - 0.1, 4, 92, 0.5, 62, R); b.box(4, H + 0.4, 2, 72, 15.6, 50, R); b.box(8, 44, 0, 48, 12, 34, 'metal');
  for (let i = 0; i < 4; i++) b.box(0, -2, -28.7 - i * 3.2, 92, 26 - i * 6.2, 3.4, 'concrete'); for (let i = 0; i < 8; i++) { b.box(-44 + i * 12.6, -2, 36.8, 3.2, 36, 3.6, 'metal'); b.box(-47.6, -2, -20 + i * 7, 3, 34, 2.6, 'metal'); } b.door(2, 35, 0, 1);
  const low = dungeon(b, [[-2, 26, 6, 34, 'guard'], [-45, 22, 45, 26, 'way', 3.4], [-24, 26, -2, 34, 'control', 3.6], [14, 26, 30, 34, 'wash'], [30, 26, 45, 34, 'arms'], [-34, 26, -24, 34, 'power'], [-45, 26, -34, 34, 'office'], [-3, 6, 3, 22, 'way'], [-14, 6, -3, 22, 'cables'], [3, 6, 14, 22, 'store'], [-14, -14, 14, 6, 'foot', 6], [-14, -26, 14, -14, 'tubes'], [-45, -26, -14, 22, 'pumps', 10], [14, -26, 45, 22, 'pumps', 10]],
    [[2, 34, 'o', 1.7], [2, 26, 'd'], [45, 24, 'o', 2.4], [-12, 26, 'd'], [20, 26, 'd'], [36, 26, 'c'], [-28, 26, 'd'], [-40, 26, 'd'], [0, 22, 'd'], [-3, 14, 'd'], [3, 14, 'd'], [0, 6, 'o', 1.6], [0, -14, 'd'], [-30, 22, 'o', 2], [30, 22, 'o', 2], [-14, -4, 'o', 1.6], [14, -4, 'd'], [10, 26, 'o', 1.3]], { mat: 'plasterW', H: 3.2 });
  for (const q of low) if (q.kind !== 'foot') fit(b, rng, q, 0, key); else { b.prop('nppfoot', 0, -4, 0, [4.6, 1.6, 3.6]); for (const [x, z] of [[-9, 2], [8, -10], [-7, -10]]) b.prop('rubble', x, z, 1); lamp(b, -7, 5.6, 0, 2.6); lamp(b, 8, 5.6, -9, 2.6); hot(b, 0, 1, -4, 15, 1.6); b.loot('lab', 5, 0.15, -8); b.loot('lab', -8, 0.15, -7); }
  // Сходи на позначку +12: чотири поверхи в окремій клітці
  const S = STAIR, sx = 10, zf = 33.8; for (const [x, w] of [[6.65, 1.3], [13.35, 1.3]]) b.box(x, 0.1, 30, w - 0.1, 15.5, 8, 'concrete'); b.box(10, 0.1, 33.95, 5.6, 15.5, 0.1, 'concrete'); b.box(10, -0.25, 30, 5.6, 0.35, 8, 'concrete'); b.box(10, 15.5, 30, 6, 0.2, 8, 'concrete'); b.box(10, 2.6, 26.1, 5.6, 9.5, 0.2, 'concrete');
  { const c = zf - S.deep; for (let i = 0; i < 4; i++) { flight(b, sx, zf, 0.1 + i * 3); b.box(sx, 2.9 + i * 3, zf - S.land / 2, S.half * 2, 0.2, S.land, 'concrete'); if (i < 3) b.box(sx, 2.9 + i * 3, (c + 26.2) / 2, S.half * 2, 0.2, 0.01, 'concrete'); } b.box(sx, 11.9, (zf - S.deep + 26) / 2, S.half * 2 + 2.6, 0.2, zf - S.deep - 26, 'concrete'); b.box(sx + 2.05, 11.9, zf - S.deep / 2, 1.4, 0.2, S.deep, 'concrete'); }
  // Центральний зал
  const [hall] = dungeon(b, [[-40, -24, 40, 26, 'hall', 14.5]], [[10, 26, 'o', 1.4]], { y: 12, mat: 'concrete', floor: 'tileW' }); b.b.y += 12; b.prop('npplid', -4, 0, 0, [15, 5, 15]); b.prop('nppcrane', 22, -4, 0, [2, 11, 30]); for (const [x, z, q] of [[-22, -12, 0], [-26, 8, 1], [14, 14, 2], [8, -16, 3], [30, 18, 0]]) b.prop('nppscrap', x, z, q, [4.4, 1.5, 3.2]); const r = new Room(b, rng, hall.x0, hall.z0, hall.x1, hall.z1, { doors: [[10, 26, 2]], table: 'lab' }); r.used.push([-12, -8, 4, 8], [20, -20, 24, 12]); r.mess(34, ['rubble', 'rubble', 'debris', 'boards']); r.loot = 'military'; for (let i = 0; i < 5; i++) r.floorLoot(1); for (const x of [-34, -12, 10, 32]) for (const z of [-21, 22]) lamp(b, x, 6.5, z, 7); hot(b, -4, 1, 0, 24, 0.9); b.b.y -= 12;
  for (const [x, y, z, k] of [[-20, 0.15, 24, 0], [30, 0.15, 24, 1], [-30, 0.15, 0, 2], [-24, 0.15, -14, 0], [30, 0.15, -8, 3], [24, 0.15, 12, 1], [0, 0.15, 14, 3], [-10, 0.15, 30, 2], [-20, 12.15, 14, 0], [24, 12.15, 20, 1], [30, 12.15, -14, 3]]) live(b, x, y, z, LAB_SITES.npp.live[k]); live(b, -20, 12.15, -14, LAB_SITES.npp.boss); note(b, key, -8, 0.95, 30.5); note(b, key, -40, 0.95, 30); note(b, key, 10, 12.2, 10);
};
/** Галерея між машинною залою й блоками: унизу той самий «золотий коридор», вище глухий бетон. */
ZONE_BLOCKS.gallery = (b, rng, { w = 346, d = 14, h = 32 }) => {
  Object.assign(b.b, { w, d, h: h + 14, slim: true, lab: 'npp', lamps: [], hot: [], lair: null, dark: true }); const [ax, az] = b.rotXZ(-w / 2, -d / 2), [bx, bz] = b.rotXZ(w / 2, d / 2), W = w / 2 - 0.3; b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }; const e = d / 2 - 0.25, k = [-120, -60, 0, 60, 120];
  b.box(0, -2, 0, w, 1.7, d, 'concrete'); b.box(0, 3.75, 0, w, h - 3.75, d, 'plasterW'); b.box(0, h, 0, w * 0.5, 14, d * 0.45, 'plasterW'); b.box(0, h * 0.5, 0, w + 0.5, 0.8, d + 0.5, 'trim'); b.box(0, h - 1, 0, w + 0.5, 1, d + 0.5, 'trim'); b.box(0, -0.3, -e, w, 4.1, 0.5, 'plasterW'); b.box(W, -0.3, 0, 0.6, 4.1, d - 1, 'plasterW');
  const rooms = [[-W - 0.3, -6, W - 0.3, -2, 'way', 3.3]], doors = [[-W - 0.3, -4, 'o', 2.4]], kinds = ['control', 'wash', 'store', 'office', 'lab', 'cables']; let cur = -W; const gap = (x) => { b.box((cur + x) / 2, -0.3, e, x - cur, 4.1, 0.5, 'plasterW'); };
  for (const [i, x] of k.entries()) { rooms.push([x - 2, -2, x + 2, 6.5, 'way', 3.3]); doors.push([x, -2, 'o', 1.6], [x, 6.5, 'o', 1.7]); gap(x - 0.85); b.box(x, 2.3, e, 1.7, 1.5, 0.5, 'plasterW'); cur = x + 0.85; b.door(x, e, 0, 1); for (const s of [-1, 1]) { const a = x + s * 2, c = x + s * 18; rooms.push([Math.min(a, c), -2, Math.max(a, c), 6.5, kinds[(i * 2 + (s > 0 ? 1 : 0)) % 6], 3.3]); doors.push([x + s * 9, -2, 'd']); } } gap(W);
  for (const q of dungeon(b, rooms, doors, { mat: 'plasterY', H: 3.3 })) fit(b, rng, q, 0, 'npp');
};

// ---------- де стоять ----------
export function placeLabs(kit, places, terrain, cfg, taken) {
  const D = DENS.lab;
  for (const [key, L] of Object.entries(LAB_SITES)) {
    const p = L.plan && places.find((q) => q.plan === L.plan); if (!p) continue; const F0 = terrain.feats(p.x - 420, p.z - 420, p.x + 420, p.z + 420), H = (x, z) => terrain.at(x, z, F0), cell = (v) => ((v + cfg.size / 2) % cfg.chunk + cfg.chunk) % cfg.chunk; let best = null, bs = Infinity;
    for (let i = 0; i < 900; i++) {
      const a = i * 2.4, r = 14 + Math.sqrt(i) * 11, x = Math.round(p.x + Math.cos(a) * r), z = Math.round(p.z + Math.sin(a) * r), cx = cell(x), cz = cell(z); if (cx < 25 || cx > 230 || cz < 47 || cz > 247) continue; if (kit.onRoad(x, z, 6, 13) || taken(x, z, 6, 14, 1.5) || taken(x, z - 25, 45, 41, 0.5)) continue; const y = H(x, z); if (y < D.need) continue; let bad = 0; for (const u of [-22, -11, 0, 11, 22]) for (const v of [-45, -30, -15, 0, 6]) { const q = H(x + u, z + v) - y; if (q < -0.9) bad = 9; bad = Math.max(bad, Math.abs(q) * (v > -6 && Math.abs(u) < 12 ? 2 : 0.6)); } if (bad > 2) continue; const s = r + bad * 60; if (s < bs) { bs = s; best = [x, z]; } if (r > bs) break;
    }
    if (best) kit.add('lab', best[0], best[1], 0, [D.w, D.d], { key }, { h: 4 });
  }
}
