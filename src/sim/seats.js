import { CABIN, SEATS } from './config.js';
import { VEHICLES, carTrouble, toLocal, toWorld } from './vehicles.js';

/*
 * Місця й двері авто. У салон сідають у два кроки: відчинити двері (v.open.doorL…), тоді навестися на сидіння. Замкнене брелком не відчинити нікому.
 * Місця: seat (водій), pass (поруч), r1L, r1R, r2L… (ззаду). Хто де сидить: v.driver і v.riders { місце: гравець }, у гравця p.vehicle і p.seat.
 * Двері: doorL, doorR знімні (гнізда), rearL, rearR задні, їх не знімають. v.shutIn { двері: секунд }: зачиняться самі.
 * Сідають і встають не вмить: p.board { car, seat, door, out, t } (board, stepBoard), вихід теж через відчинені двері (getOut). Миттєві enterCar і leaveCar у world.js лишилися для смерті, відключення й чит-меню.
 * ROWS: z задніх сидінь, DOORS: проріз кожних дверей [z0, z1]; обидва мають збігатися з rows (в автобуса salon) і doors у src/client/carspecs.js. Нове авто потребує запису.
 */
const ROWS = { niva: [0.92], volga: [1], bus: [0.25, 1.15], zhiguli: [0.86], lanos: [0.86], pickup: [0.46], van: [0.42, 1.32], zaz: [0.72], golf: [0.86], uaz: [0.86], raptor: [0.6], raptor2: [0.62], raptor3: [0.55], coach: [-1.05, 0.98, 1.74, 2.5], hybrid: [0.88], truck: [] };
export const DOORS = {
  niva: [[-0.6, 0.48]], volga: [[-0.66, 0.34], [0.34, 1.22]], bus: [[-1.9, -0.76], [0.14, 1.08]], zhiguli: [[-0.68, 0.28], [0.28, 1.12]], lanos: [[-0.76, 0.26], [0.26, 1.125]], pickup: [[-0.92, 0.08], [0.08, 0.88]], van: [[-1.46, -0.34], [-0.34, 0.92]],
  zaz: [[-0.72, 0.36]], golf: [[-0.72, 0.28], [0.28, 1.16]], uaz: [[-0.62, 0.3], [0.3, 1.1]], raptor: [[-1.2, -0.09], [-0.09, 0.98]], raptor2: [[-1.22, -0.09], [-0.09, 1.02]], raptor3: [[-1.08, -0.03], [-0.03, 0.92]],
  coach: [[-2.94, -1.56], [-0.52, 0.54]], hybrid: [[-0.92, 0.19], [0.19, 1.12]], truck: [[-3.1, -1.84]],
};
export const LEAVES = ['doorL', 'doorR', 'rearL', 'rearR'];
/** Двері цієї моделі. */
export const doorsOf = (type) => (DOORS[type].length > 1 ? LEAVES : LEAVES.slice(0, 2));
const span = (type, d) => DOORS[type][d.startsWith('rear') ? 1 : 0];
const made = {};
/** Місця моделі: { id, at: очі [x, y, z], doors: крізь які двері сідають, name }. */
export function seatsOf(type) {
  return (made[type] ??= (() => {
    const [x, y, z] = VEHICLES[type].seat, rear = DOORS[type].length > 1 ? ['rearL', 'rearR'] : ['doorL', 'doorR'], w = Math.max(0.34, Math.abs(x) - 0.02) * (type === 'bus' || type === 'coach' ? 1.3 : 1), l = [{ id: 'seat', at: [x, y, z], doors: ['doorL', 'doorR'], name: 'за кермо' }, { id: 'pass', at: [-x, y, z], doors: ['doorL', 'doorR'], name: 'поруч із водієм' }];
    ROWS[type].forEach((q, i) => { for (const s of [-1, 1]) l.push({ id: `r${i + 1}${s < 0 ? 'L' : 'R'}`, at: [s * w, y, q - 0.06], doors: rear, name: i ? 'на заднє місце' : 'ззаду' }); }); return l;
  })());
}
export const seatOf = (type, id) => seatsOf(type).find((s) => s.id === id) ?? seatsOf(type)[0];
export const sitter = (v, id) => (id === 'seat' ? v.driver : v.riders?.[id] ?? null);
/** Чи відчинено (або знято) ці двері. */
export const doorOpen = (v, d) => v.att[d] === null || !!v.open?.[d];
/** Чи світиться в кузові отвір: двері знято або відчинено. */
export const agape = (v) => doorsOf(v.type).some((d) => doorOpen(v, d));
export const inside = (v) => v.driver !== null || Object.keys(v.riders ?? {}).length > 0;

/** На що дивиться гравець збоку авто: { door } зачинені чи відчинені двері або { seat } вільне місце крізь відчинені. null: повз двері. (dx, dy, dz) погляд, t: відстань до борту. */
export function aimSide(v, x, eye, z, dx, dy, dz, t) {
  const V = VEHICLES[v.type], [lx, lz] = toLocal(v, x + dx * t, z + dz * t), [ox, oz] = toLocal(v, x, z), s = Math.sign(ox) || 1; if (Math.abs(ox) < V.wid / 2 - 0.1) return null;
  let door = null, best = 0.45; const long = ROWS[v.type].length > 2; /* автобус: крізь відчинені двері досить глянути й на далеке крісло */ for (const d of doorsOf(v.type)) { if ((d.at(-1) === 'L' ? -1 : 1) !== s) continue; const [a, b] = span(v.type, d), far = Math.max(a - lz, lz - b, 0); if (far < best || (long && !door && d.startsWith('rear') && far < 3.2 && doorOpen(v, d))) { best = far; door = d; } } if (!door) return null; if (!doorOpen(v, door)) return { door };
  const [fx, fz] = [toLocal(v, x + dx, z + dz)[0] - ox, toLocal(v, x + dx, z + dz)[1] - oz]; let seat = null, score = 0.93;
  for (const q of seatsOf(v.type)) { if (!q.doors.includes(door)) continue; const a = q.at[0] - ox, b = v.y + q.at[1] - 0.6 - eye, c = q.at[2] + 0.1 - oz, d = Math.hypot(a, b, c), k = (a * fx + b * dy + c * fz) / d - (sitter(v, q.id) !== null ? 0.02 : 0); if (k > score) { score = k; seat = q.id; } }
  return seat ? { seat, door } : { door };
}

const at = (v, more) => ({ x: v.x, y: v.y + 0.9, z: v.z, ...more });
/** Двері: on відчинити чи зачинити. hold: через скільки секунд зачиняться самі. */
export function swingDoor(world, v, d, on, hold = 0) {
  if (v.att[d] === null || !!v.open?.[d] === on) return; const O = (v.open ??= {}); if (on) O[d] = true; else delete O[d]; if (v.shutIn) delete v.shutIn[d]; if (on && hold) (v.shutIn ??= {})[d] = hold; world.emit({ type: 'lid', ...at(v), part: d, open: on }); world.noise(v.x, v.z, 8);
}
/** Чверть секунди: двері зачиняються самі після того, як хтось сів чи вийшов, і на ходу. */
export function stepDoors(world, v, step) {
  if (!v.open) return; for (const d of LEAVES) { if (!v.open[d]) continue; if (Math.abs(v.speed) > 1.5) swingDoor(world, v, d, false); else if (v.shutIn?.[d] !== undefined && (v.shutIn[d] -= step) <= 0) swingDoor(world, v, d, false); }
}
/** Крізь які двері цей гравець вийде. */
export const exitDoor = (v, id) => { const q = seatOf(v.type, id), side = q.at[0] < 0 ? 'L' : 'R'; return q.doors.find((d) => d.endsWith(side)) ?? q.doors[0]; };
export const exitAt = (v, id) => { const [a, b] = span(v.type, exitDoor(v, id)); return (a + b) / 2; };
/** Де стати збоку авто (x, z світу), щоб сісти на це місце чи встати з нього: навпроти прорізу дверей. */
export function besideSeat(v, id) { const s = seatOf(v.type, id).at[0] < 0 ? -1 : 1; return toWorld(v, (VEHICLES[v.type].wid / 2 + 0.55) * s, exitAt(v, id)); }
/** Починає сідати (out = false) або вставати. Триває SIT секунд, увесь цей час гравець не ходить і не кермує; саме пересідання робить world.enterCar / leaveCar. */
export function board(world, p, v, seat, door, out = false) { if (p.board) return; p.action = null; p.board = { car: v.uid, seat, door, out, t: 0 }; world.hold(p, null); world.noise(v.x, v.z, 6); }
export function stepBoard(world, p, dt) {
  const b = p.board; if (!b) return; const v = world.vehicles.find((q) => q.uid === b.car), off = () => { p.board = null; }; if (!v || (b.out ? p.vehicle !== v.uid : p.vehicle !== null || sitter(v, b.seat) !== null)) return off();
  if (!doorOpen(v, b.door) || Math.abs(v.speed) > 1.5) return off(); if (v.shutIn) delete v.shutIn[b.door]; if ((b.t += dt) < SEATS.time) return; off();
  if (b.out) return world.leaveCar(p); world.enterCar(p, v, b.seat); if (p.vehicle === v.uid && v.open?.[b.door]) (v.shutIn ??= {})[b.door] = SEATS.shut;
}
/** E у салоні: спершу відчинити свої двері, тоді вийти. На ходу двері не тримаються: друге E за дві секунди це стрибок. */
export function getOut(world, p) {
  const v = world.carOf(p); if (!v) return world.leaveCar(p); if (p.board) return; const seat = p.seat ?? 'seat', d = exitDoor(v, seat);
  if (Math.abs(v.speed) > 1.5) { if (world.ticks - (p.leap ?? -999) < SEATS.leap * 60) { delete p.leap; return world.leaveCar(p); } p.leap = world.ticks; return world.say(p, 'Авто їде. Ще раз E: вистрибнути на ходу'); }
  if (doorOpen(v, d)) return board(world, p, v, seat, d, true); swingDoor(world, v, d, true, SEATS.wait);
}
/** Двигун лишається працювати, доки його не заглушать у меню авто чи брелком. */
export const keepRunning = (v) => { v.idle = carTrouble(v) ? 0 : CABIN.left; };
