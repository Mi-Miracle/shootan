import { ROWS, noChair } from './chairs.js';
import { CABIN, PLAYER, SEATS } from './config.js';
import { goBack } from './apc.js';
import { VEHICLES, carTrouble, toLocal, toWorld } from './vehicles.js';

/*
 * Місця й двері авто. Коротке E відчиняє чи зачиняє двері, на які дивишся (v.open.doorL…), довге сідає: на сидіння під прицілом або на найближче до цих дверей. Усередині так само: коротко двері, довго вийти. Замкнене брелком не відчинити нікому.
 * Що саме під прицілом, каже aimCar: промінь об борт, капот, багажник, відчинені стулки й сидіння.
 * У маршрутку пасажир спершу заходить (місця stand1.. у проході), а тоді дивиться на вільне крісло й сідає (switchSeat).
 * Проходом ходять на ходу: p.aisle { x, z } в осях авто (stepAisle, межі SALON), W чи S у задньому кріслі це встати в прохід. Де саме очі пасажира, каже spotOf.
 * Місця: seat (водій), pass (поруч), r1L, r1R, r2L… (ззаду). Хто де сидить: v.driver і v.riders { місце: гравець }, у гравця p.vehicle і p.seat.
 * Двері: doorL, doorR знімні (гнізда), rearL, rearR задні, їх не знімають. Самі вони не зачиняються ніколи, і на ходу теж: лише E, меню авто або брелок.
 * Сідають і встають не вмить: p.board { car, seat, door, out, t } (board, stepBoard), вихід теж через відчинені двері (getOut). На ходу так само: довге E відчиняє двері, ще одне це стрибок (p.board.fast, швидше), а авто котиться далі саме (v.coast). Миттєві enterCar і leaveCar у world.js лишилися для смерті, відключення й чит-меню.
 * ROWS (chairs.js): z задніх сидінь, DOORS: проріз кожних дверей [z0, z1]; обидва мають збігатися з rows (в автобуса salon) і doors у src/client/carspecs.js. Нове авто потребує запису.
 */
export const DOORS = {
  niva: [[-0.6, 0.48]], volga: [[-0.66, 0.34], [0.34, 1.22]], bus: [[-1.9, -0.76], [0.14, 1.08]], zhiguli: [[-0.68, 0.28], [0.28, 1.12]], lanos: [[-0.76, 0.26], [0.26, 1.125]], pickup: [[-0.92, 0.08], [0.08, 0.88]], van: [[-1.46, -0.34], [-0.34, 0.92]],
  zaz: [[-0.72, 0.36]], golf: [[-0.72, 0.28], [0.28, 1.16]], uaz: [[-0.62, 0.3], [0.3, 1.1]], raptor: [[-1.2, -0.09], [-0.09, 0.98]], raptor2: [[-1.22, -0.09], [-0.09, 1.02]], raptor3: [[-1.08, -0.03], [-0.03, 0.92]], rhino: [[-1.24, -0.16], [-0.16, 0.84]], nomad: [[-1.1, -0.04], [-0.04, 0.93]], dune: [[-0.9, 0.52]],
  coach: [[-2.94, -1.56], [-0.52, 0.54]], hybrid: [[-0.92, 0.19], [0.19, 1.12]], truck: [[-3.1, -1.84]], chumak: [[-3.2, -1.94]], apc: [[-2.3, -1.32]], apclab: [[-2.3, -1.32]],
};
export const LEAVES = ['doorL', 'doorR', 'rearL', 'rearR'];
/** Двері цієї моделі. */
export const doorsOf = (type) => (DOORS[type].length > 1 ? LEAVES : LEAVES.slice(0, 2));
/** Де стоять у проході маршрутки: z. */
const AISLE = { coach: [-0.35, 0.55, 1.35, 2.1] }, STANDING = 2.16;
/** Куди можна зайти проходом: z від і до, x пів ширини між кріслами, біля дверей (door z) ширше. */
const SALON = { coach: { z: [-1.35, 2.5], x: 0.15, door: [-0.36, 0.4], wide: 0.55 } };
const span = (type, d) => DOORS[type][d.startsWith('rear') ? 1 : 0];
const made = {};
/** Місця моделі: { id, at: очі [x, y, z], doors: крізь які двері сідають, name }. */
export function seatsOf(type) {
  return (made[type] ??= (() => {
    const [x, y, z] = VEHICLES[type].seat, rear = DOORS[type].length > 1 ? ['rearL', 'rearR'] : ['doorL', 'doorR'], w = Math.max(0.34, Math.abs(x) - 0.02) * (type === 'bus' || type === 'coach' ? 1.3 : 1), l = [{ id: 'seat', at: [x, y, z], doors: ['doorL', 'doorR'], name: 'за кермо' }, { id: 'pass', at: [-x, y, z], doors: ['doorL', 'doorR'], name: 'поруч із водієм' }];
    ROWS[type].forEach((q, i) => { for (const s of [-1, 1]) l.push({ id: `r${i + 1}${s < 0 ? 'L' : 'R'}`, at: [s * w, y, q - 0.06], doors: rear, name: i ? 'на заднє місце' : 'ззаду' }); }); for (const [i, q] of (AISLE[type] ?? []).entries()) l.push({ id: `stand${i + 1}`, at: [0, STANDING, q], doors: rear, name: 'в прохід', stand: true }); return l;
  })());
}
export const seatOf = (type, id) => seatsOf(type).find((s) => s.id === id) ?? seatsOf(type)[0];
/** Очі саме цього пасажира: у проході він там, куди дійшов. */
export const spotOf = (v, p) => { const s = seatOf(v.type, p.seat); return s.stand && p.aisle ? [p.aisle.x, s.at[1], p.aisle.z] : s.at; };
/** Крок у салоні: хто стоїть у проході, ходить ним разом з автобусом; хто сидить ззаду, встає, щойно рушив. Виконується і в гравця онлайн. */
export function stepAisle(world, p, v, I, dt) {
  const S = SALON[v.type], l = Math.hypot(I.mx, I.mz); if (!S || p.board || l < 0.1 || !/^(stand|r)/.test(p.seat ?? '')) return; const at = seatOf(v.type, p.seat);
  if (!at.stand) { if (world.replica) return; const q = seatsOf(v.type).find((o) => o.stand && sitter(v, o.id) === null); if (q) { switchSeat(world, p, v, q.id); p.aisle = { x: 0, z: Math.max(S.z[0], Math.min(S.z[1], at.at[2])) }; } return; }
  const a = p.yaw - v.yaw, k = PLAYER.walk * SEATS.pace * (p.broken ? 0.5 : 1) * dt / Math.max(1, l), sn = Math.sin(a), cs = Math.cos(a), was = p.aisle ?? { x: at.at[0], z: at.at[2] }, lim = (q, m, n) => Math.max(m, Math.min(n, q)), by = (z) => z > S.door[0] && z < S.door[1];
  let x = was.x + (I.mx * cs - I.mz * sn) * k, z = lim(was.z + (-I.mx * sn - I.mz * cs) * k, ...S.z); if (Math.abs(was.x) > S.x && !by(z)) { z = lim(z, S.door[0] + 1e-3, S.door[1] - 1e-3); } const w = by(z) ? S.wide : S.x; x = lim(x, -w, w); p.aisle = { x, z }; p.pace = Math.hypot(x - was.x, z - was.z) / dt;
}
export const sitter = (v, id) => (id === 'seat' ? v.driver : v.riders?.[id] ?? null);
/** Чи відчинено (або знято) ці двері. */
export const doorOpen = (v, d) => v.att[d] === null || !!v.open?.[d];
/** Чи світиться в кузові отвір: двері знято або відчинено. */
export const agape = (v) => doorsOf(v.type).some((d) => doorOpen(v, d));
export const inside = (v) => v.driver !== null || Object.keys(v.riders ?? {}).length > 0;

/** Промінь (o, d) у ящик [[x0, x1], [y0, y1], [z0, z1]]: { t, axis } або null. Зсередини ящика t = 0. */
function slab(o, d, B) {
  let t0 = 0, t1 = Infinity, axis = -1; for (let i = 0; i < 3; i++) { const [lo, hi] = B[i]; if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) return null; continue; } const a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i], q = Math.min(a, b); if (q > t0) { t0 = q; axis = i; } t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) return null; } return { t: t0, axis };
}
const SWING = 1.12; // на скільки відходять двері, як у моделі
/** Найближче до дверей місце, куди можна сісти: перше вільне. */
export function seatBy(v, door) {
  const side = door.endsWith('L') ? -1 : 1, [a, b] = span(v.type, door), l = seatsOf(v.type).filter((q) => q.doors.includes(door) && sitter(v, q.id) === null && !noChair(v, q.id) && (!AISLE[v.type] || !door.startsWith('rear') || q.stand)), far = (q) => Math.abs(q.at[2] - (a + b) / 2) + (q.at[0] * side < 0 ? 0.6 : 0); return l.sort((p, q) => far(p) - far(q))[0]?.id ?? null;
}
/** На що дивиться гравець біля авто: { part: 'hood' | 'trunk' } кришка, { door } двері, { door, seat } сидіння крізь відчинені двері, {} просто кузов; null: повз авто. (dx, dy, dz) погляд. */
export function aimCar(v, x, eye, z, dx, dy, dz, reach = 2.6) {
  const V = VEHICLES[v.type], c = Math.cos(v.yaw), s = Math.sin(v.yaw), [ox, oz] = toLocal(v, x, z), o = [ox, eye - v.y, oz], d = [dx * c - dz * s, dy, dx * s + dz * c], W = V.wid / 2, L = V.len / 2, [c0, c1] = V.cabin, front = V.rear ? 'trunk' : 'hood', back = V.rear ? 'hood' : 'trunk', has = (q) => !(V.house && q === 'trunk') && !!v.att[q] && (q !== 'hood' || V.hood);
  let best = null, t = reach; const hit = (h, what) => { if (h !== null && h.t < t) { t = h.t; best = { h, ...what }; } }, lid = (box, part) => { const h = has(part) && v.open?.[part] ? slab(o, d, box) : null; if (h?.t > 0) hit(h, { part }); };
  hit(slab(o, d, [[-W, W], [0.1, V.belt], [-L, L]]), { low: true }); hit(slab(o, d, [[-W, W], [V.belt, V.h], [c0, c1]]), {});
  lid([[-W, W], [V.belt, V.belt + (c0 + L) * 0.85], [-L + 0.15, c0]], front); if (!V.rear || c1 < L - 0.3) lid([[-W, W], [V.belt, V.h + 0.45], [Math.min(c1, L - 0.4), L + 0.3]], back); // піднята кришка
  const side = Math.sign(ox) || 1; for (const q of doorsOf(v.type)) { // відчинена стулка стирчить убік
    if (!v.open?.[q] || v.att[q] === null) continue; const k = q.endsWith('L') ? -1 : 1, [a, b] = span(v.type, q), e = [Math.sin(SWING) * k, Math.cos(SWING)], D = d[0] * e[1] - d[2] * e[0]; if (Math.abs(D) < 1e-6) continue; const rx = W * k - o[0], rz = a - o[2], u = (rx * e[1] - rz * e[0]) / D, w = (rx * d[2] - rz * d[0]) / D, y = o[1] + d[1] * u; if (u > 0 && w > 0 && w < b - a && y > 0.3 && y < V.h - 0.05) hit({ t: u }, { door: q });
  }
  if (!best) return null; if (best.part) return { part: best.part }; if (best.door) return { door: best.door };
  const at = o.map((q, i) => q + d[i] * t), { axis } = best.h, out = Math.abs(ox) > W - 0.05;
  if (axis === 2 || (!out && Math.abs(oz) > L)) { const q = at[2] < (c0 + c1) / 2 ? front : back; if (at[2] < 0 && at[1] > V.belt && !v.open?.[q] && at[2] > -L + 0.5) return has(q) && best.low ? { part: q } : {}; return has(q) ? { part: q } : {}; } // спереду або ззаду
  if (axis === 1 && best.low) { const q = at[2] < c0 + 0.1 ? front : at[2] > c1 - 0.1 ? back : null; if (q) return has(q) ? { part: q } : {}; } // згори на капот чи кришку
  if (!out) return {}; let door = null, far = 0.3; for (const q of doorsOf(v.type)) { if ((q.endsWith('L') ? -1 : 1) !== side) continue; const [a, b] = span(v.type, q), w = Math.max(a - at[2], at[2] - b); if (w < far) { far = w; door = q; } }
  if (!door) { const q = at[2] < c0 - 0.15 && at[1] > V.belt * 0.62 ? front : at[2] > c1 && at[1] > V.belt * 0.62 ? back : null; return q && has(q) ? { part: q } : {}; } if (!doorOpen(v, door)) return { door };
  let seat = null, near = V.len > 6 ? 0.6 : 0.42; for (const q of seatsOf(v.type)) { if (!q.doors.includes(door) || q.stand || noChair(v, q.id)) continue; const p = [q.at[0] - o[0], q.at[1] - 0.5 - o[1], q.at[2] + 0.1 - o[2]], k = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], w = Math.hypot(p[0] - d[0] * k, p[1] - d[1] * k, p[2] - d[2] * k) + (sitter(v, q.id) !== null ? 0.12 : 0); if (k > 0 && w < near) { near = w; seat = q.id; } }
  if (AISLE[v.type] && door.startsWith('rear')) seat = null; return seat ? { door, seat } : { door };
}
/** Маршрутка: на яке вільне крісло дивиться пасажир із салону. */
export function aimSeat(v, p) {
  if (VEHICLES[v.type].post) { const a = p.yaw - v.yaw; return Math.cos(a) * Math.cos(p.pitch) < -0.55 ? 'room' : null; } // бронетранспортер: оглянувся, і E веде у відсік
  if (!AISLE[v.type] || !/^(stand|r)/.test(p.seat ?? '')) return null; const me = spotOf(v, p), a = p.yaw - v.yaw, cp = Math.cos(p.pitch), d = [-Math.sin(a) * cp, Math.sin(p.pitch), -Math.cos(a) * cp]; let best = null, score = 0.9;
  for (const q of seatsOf(v.type)) { if (q.stand || q.id === 'seat' || q.id === 'pass' || q.id === p.seat || noChair(v, q.id)) continue; const w = [q.at[0] - me[0], q.at[1] - 0.55 - me[1], q.at[2] + 0.05 - me[2]], l = Math.hypot(...w), k = (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / l; if (k > score) { score = k; best = q.id; } } return best;
}
/** Пересісти в салоні. */
export function switchSeat(world, p, v, id) {
  if (noChair(v, id)) return world.say(p, 'Крісла тут немає'); if (sitter(v, id) !== null) return world.say(p, 'Місце зайняте'); delete v.riders?.[p.seat]; (v.riders ??= {})[id] = p.id; p.seat = id; p.aisle = null; world.noise(v.x, v.z, 4);
}

const at = (v, more) => ({ x: v.x, y: v.y + 0.9, z: v.z, ...more });
/** Двері: on відчинити чи зачинити. */
export function swingDoor(world, v, d, on) {
  if (v.att[d] === null || !!v.open?.[d] === on) return; const O = (v.open ??= {}); if (on) O[d] = true; else delete O[d]; world.emit({ type: 'lid', ...at(v), part: d, open: on }); world.noise(v.x, v.z, 8);
}
/** Крізь які двері цей гравець вийде. */
export const exitDoor = (v, id) => { const q = seatOf(v.type, id), side = q.at[0] < 0 ? 'L' : 'R'; return q.doors.find((d) => d.endsWith(side)) ?? q.doors[0]; };
export const exitAt = (v, id) => { const [a, b] = span(v.type, exitDoor(v, id)); return (a + b) / 2; };
/** Де стати збоку авто (x, z світу), щоб сісти на це місце чи встати з нього: навпроти прорізу дверей. */
export function besideSeat(v, id) { const s = seatOf(v.type, id).at[0] < 0 ? -1 : 1; return toWorld(v, (VEHICLES[v.type].wid / 2 + 0.55) * s, exitAt(v, id)); }
/** Починає сідати (out = false) або вставати. Триває SIT секунд, увесь цей час гравець не ходить і не кермує; саме пересідання робить world.enterCar / leaveCar. */
export function board(world, p, v, seat, door, out = false) { if (p.board) return; p.action = null; p.board = { car: v.uid, seat, door, out, t: 0 }; if (out && Math.abs(v.speed) > 1.5) p.board.fast = true; world.hold(p, null); world.noise(v.x, v.z, 6); }
export function stepBoard(world, p, dt) {
  const b = p.board; if (!b) return; const v = world.vehicles.find((q) => q.uid === b.car), off = () => { p.board = null; }; if (!v || (b.out ? p.vehicle !== v.uid : p.vehicle !== null || sitter(v, b.seat) !== null)) return off();
  if (!doorOpen(v, b.door) || (!b.out && Math.abs(v.speed) > 1.5)) return off(); if ((b.t += dt) < (b.fast ? SEATS.jump : SEATS.time)) return; off();
  if (b.out) return world.leaveCar(p); world.enterCar(p, v, b.seat, true);
}
/** E у салоні: коротко відчинити чи зачинити свої двері (у маршрутці сісти в крісло, на яке дивишся), довго (hold) вийти. На ходу так само, лише довге E із зачиненими дверима спершу їх відчиняє, а вже наступне це стрибок. */
export function getOut(world, p, hold = false) {
  const v = world.carOf(p); if (!v) return world.leaveCar(p); if (p.board) return; const seat = p.seat ?? 'seat', d = exitDoor(v, seat), rides = Math.abs(v.speed) > 1.5;
  if (!hold) { const q = aimSeat(v, p); if (q === 'room') return goBack(world, p, v); if (q) return switchSeat(world, p, v, q); if (v.att[d] === null) return world.say(p, 'Дверей немає'); return swingDoor(world, v, d, !v.open?.[d]); }
  if (rides && !doorOpen(v, d)) { swingDoor(world, v, d, true); return world.say(p, 'Двері відчинено. Затисни E ще раз: вистрибнути на ходу'); }
  if (!doorOpen(v, d)) swingDoor(world, v, d, true); board(world, p, v, seat, d, true);
}
/** Двигун лишається працювати, доки його не заглушать у меню авто чи брелком. */
export const keepRunning = (v) => { v.idle = carTrouble(v) ? 0 : CABIN.left; };
