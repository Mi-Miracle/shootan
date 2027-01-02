import { clamp, hash2 } from './rng.js';
import { hasHold, keepOff } from './hold.js';
import { RIDE } from './config.js';
import { burden, bulky } from './inventory.js';
import { ITEMS } from './items.js';
import { ease } from './skills.js';
import { inside } from './fluids.js';
import { pushFromCar } from './vehicles.js';
import { trailerWord, useTrailer } from './tow.js';
import { fresh, leaveHeli, rideHeli, sealed } from './heli.js';
import { carsOf, looseCargo, seatAt, trainGap, trainTrouble, trainWord } from './railway.js';

/*
 * Легкий транспорт: велосипед, мотоцикл, весловий і моторний човни. Окремо від авто (vehicles.js): без деталей і кузова.
 * world.rides: { uid, kind, x, y, z, yaw, hp, fuel, crew (місце → гравець), pockets, cargo, name }: і засіб, і сховок (nearbyBoxes віддає його як скриню).
 * Поки їдеш, рух живе в гравцеві: p.ride = { uid, kind, seat, v швидкість, yaw, lean, steer, pedal }, тому екран гравця онлайн рахує його сам. seat 1: пасажир.
 */
export const RIDES = {
  bicycle: { name: 'Велосипед «Лелека»', lamp: true, grid: [2, 2], seats: 1, max: 6.2, sprint: 9.4, accel: 2.3, brake: 6, off: 0.74, eye: 1.5, sit: 0.92, r: 0.4, turn: 2.4, quiet: 0.35, hp: 40 },
  moto: { name: 'Мотоцикл «Джміль»', lamp: true, grid: [5, 4], seats: 2, max: 25, accel: 6.4, brake: 9, off: 0.72, eye: 1.42, sit: 0.8, r: 0.48, turn: 2, tank: 13, burn: 0.0075, noise: 46, hp: 90 },
  trailer: { name: 'Причіп «Равлик»', grid: [10, 8], seats: 0, max: 0, off: 1, eye: 1, sit: 0.5, r: 0.85, hp: 120 },
  rowboat: { name: 'Човен', grid: [6, 5], seats: 3, boat: true, max: 2.5, sprint: 3.3, accel: 1.1, brake: 1.6, eye: 0.95, sit: 0.3, r: 0.7, turn: 0.75, quiet: 0.2, hp: 80 },
  motorboat: { name: 'Моторка', grid: [8, 5], seats: 4, boat: true, max: 9.5, accel: 2.6, brake: 2, eye: 1.05, sit: 0.36, r: 0.85, turn: 0.85, tank: 24, burn: 0.009, noise: 58, hp: 110 },
  drezyna: { name: 'Мотодрезина', rail: true, grid: [8, 5], seats: 3, max: 11, eye: 1.62, sit: 0, r: 1.4, hp: 160 },
  heli: { name: 'Гелікоптер «Бабка»', air: true, lamp: true, grid: [8, 5], seats: 4, max: 55, eye: 1.74, sit: 0.92, r: 1, tank: 120, hp: 100 },
  carrier: { name: 'Гелікоптер «Хрущ»', air: true, lamp: true, grid: [10, 10], seats: 12, max: 44, eye: 1.78, sit: 0.92, r: 1.5, tank: 320, hp: 100 },
  hauler: { name: 'Гелікоптер «Рогач»', air: true, lamp: true, grid: [10, 14], seats: 8, max: 38, eye: 1.3, sit: 0.42, r: 2.1, tank: 700, hp: 100 },
  gunship: { name: 'Гелікоптер «Ґедзь»', air: true, lamp: true, grid: [10, 8], seats: 12, max: 50, eye: 2.28, sit: 1.42, r: 1.6, tank: 280, hp: 100 },
  train: { name: 'Мотовоз', rail: true, grid: [10, 8], seats: 4, max: 9, eye: 1.62, sit: 0, r: 1.4, hp: 420 },
};
/** Де сидять пасажири: [вбік, вгору, назад]. */
export const PLACES = { gunship: [[-0.43, 0, -3.05], [0.43, 0, -3.05], [-0.45, 0.27, -1.75], [0.45, 0.27, -1.2], ...[0.15, 0.75, 1.35, 1.95].flatMap((z) => [-0.75, 0.75].map((x) => [x, 0, z]))], hauler: [[-0.75, 0.85, -7.35], [0.75, 0.85, -7.35], ...[-5.25, -4.73, -4.21].flatMap((z) => [-1.38, 1.38].map((x) => [x, 0.85, z]))], carrier: [[-0.5, 0, -2.5], [0.5, 0, -2.5], [-0.42, 0.36, -0.72], [0.42, 0.36, -0.72], ...[-1.75, 1.85].flatMap((z) => [-0.81, -0.27, 0.27, 0.81].map((x) => [x, 0, z]))], heli: [[-0.37, 0, -0.95], [0.37, 0, -0.95], [-0.37, 0, 0.6], [0.37, 0, 0.6]], trailer: [], bicycle: [[0, 0, 0.18]], moto: [[0, 0, 0.12], [0, 0.06, 0.52]], rowboat: [[0, 0, 0.1], [0, 0, 1.15], [0, 0.02, -1.15]], motorboat: [[0.32, 0, 0.42], [-0.38, 0, 0.42], [0.38, 0, 1.3], [-0.38, 0, 1.3]] };
export const rideOf = (world, p) => (p.ride ? (RIDES[p.ride.kind].rail ? world.trains : world.rides).find((r) => r.uid === p.ride.uid) ?? null : null);
/** Обидві руки зайняті кермом: ні стріляти, ні перезаряджати. */
export const gripping = (p) => !!p.ride && !RIDES[p.ride.kind].boat && p.ride.seat === 0;
export const DEEP = -0.32, afloat = (world, x, z) => world.map.terrain.height(x, z) < DEEP;
export function makeRide(world, s) {
  const K = RIDES[s.kind]; return { uid: world.newId(), kind: s.kind, name: K.name, x: s.x, z: s.z, y: K.boat && afloat(world, s.x, s.z) ? 0 : world.map.terrain.height(s.x, s.z), yaw: s.yaw, hp: Math.round(K.hp * (0.55 + hash2(s.x, s.z, 7) * 0.45)), fuel: K.tank ? Math.round(K.tank * hash2(s.x, s.z, 8) * 0.55 * 10) / 10 : 0, pockets: K.grid, cargo: [], crew: {}, tone: Math.floor(hash2(s.x, s.z, 9) * 5), ...(K.air ? fresh(s.kind) : {}) };
}
/** Де стоять на ділянці: велосипеди й мотоцикли біля хат і гаражів, човни вздовж берега. Залежить лише від зерна. */
export function rideSpots(map, ch, seed) {
  const out = [], T = map.terrain, u = (k) => hash2(ch.ci * 3 + k, seed + k * 7, 57), homes = ch.buildings.filter((b) => b.inside && ['house', 'bighouse', 'garages', 'barn', 'shop', 'store'].includes(b.type));
  if (homes.length && u(1) < RIDE.bikes) { const b = homes[Math.floor(u(2) * homes.length)], I = b.inside; for (let i = 0; i < 8; i++) { const a = u(3 + i) * 6.283, x = b.x + Math.cos(a) * ((I.maxX - I.minX) / 2 + 2.4), z = b.z + Math.sin(a) * ((I.maxZ - I.minZ) / 2 + 2.4); if (T.height(x, z) < 0.8 || T.slope(x, z) > 0.3 || map.buildingAt(x, z) || map.col.near(x, z, 1).some((c) => c.maxY > T.height(x, z) + 0.3)) continue; out.push({ kind: u(20) < RIDE.moto ? 'moto' : 'bicycle', x, z, yaw: u(21) * 6.283 }); break; } }
  if (u(30) < RIDE.boats) { const h = 118; for (let i = 0; i < 26; i++) { const x = ch.x + (u(31 + i) - 0.5) * 2 * h, z = ch.z + (u(61 + i) - 0.5) * 2 * h; if (T.height(x, z) > -0.45 || T.height(x, z) < -2.6) continue; let shore = null; for (let k = 0; k < 8; k++) { const a = k * 0.785, sx = x + Math.cos(a) * 7, sz = z + Math.sin(a) * 7; if (T.height(sx, sz) > 0.3) shore = a; } if (shore === null) continue; if (![2, 5, 9, 16].some((d) => T.height(x - Math.cos(shore) * d, z - Math.sin(shore) * d) < -0.6)) continue; out.push({ kind: u(95) < RIDE.motor ? 'motorboat' : 'rowboat', x, z, yaw: Math.atan2(-Math.cos(shore), -Math.sin(shore)) + (u(96) - 0.5) }); break; } }
  if (homes.length && u(120) < RIDE.trailer) { const b = homes[Math.floor(u(121) * homes.length)], I = b.inside; for (let i = 0; i < 8; i++) { const a = u(122 + i) * 6.283, x = b.x + Math.cos(a) * ((I.maxX - I.minX) / 2 + 3.4), z = b.z + Math.sin(a) * ((I.maxZ - I.minZ) / 2 + 3.4); if (T.height(x, z) < 0.8 || T.slope(x, z) > 0.2 || map.buildingAt(x, z) || map.col.near(x, z, 1.8).some((c) => c.maxY > T.height(x, z) + 0.3) || out.some((q) => Math.hypot(q.x - x, q.z - z) < 3)) continue; out.push({ kind: 'trailer', x, z, yaw: u(131) * 6.283 }); break; } }
  return out;
}
const freeSeat = (world, r) => { for (let i = RIDES[r.kind].rail ? 1 : 0; i < RIDES[r.kind].seats; i++) { const id = r.crew[i], q = id !== undefined && world.players.get(id); if (!q || !q.alive || q.ride?.uid !== r.uid) return i; } return -1; };
/** Місце в осях засобу; S.wx, S.wz: де стоїть той, хто ходить салоном. */
export const placeIn = (kind, seat, S) => PLACES[kind][seat] ?? (S?.wx === undefined ? [0, 0, 0] : [S.wx, 0.5, S.wz]);
export const placeAt = (r, seat, S) => { const [x, y, z] = placeIn(r.kind, seat, S), s = Math.sin(r.yaw), c = Math.cos(r.yaw); return [r.x + x * c + z * s, r.y + y, r.z - x * s + z * c]; };
/** Сісти. */
export function mount(world, p, r) {
  const K = RIDES[r.kind]; if (K.rail) { const no = trainTrouble(world, r, p); if (no) return world.say(p, no); } if (!K.seats || p.ride || p.vehicle !== null || p.sit || p.climb) return; if (burden(p) && bulky(p.gear.carry)) return world.say(p, 'Спершу поклади те, що несеш'); if (r.hp <= 0) return world.say(p, `${K.name}: розбито. Візьми в руки набір інструментів і натисни E`); if (K.boat && !afloat(world, r.x, r.z)) return shove(world, p, r);
  const seat = freeSeat(world, r); if (seat < 0) return world.say(p, 'Місць немає'); r.crew[seat] = p.id; p.action = null; p.crouched = p.prone = false; p.ride = { uid: r.uid, kind: r.kind, seat, v: 0, x: r.x, y: r.y, z: r.z, yaw: r.yaw, lean: 0, steer: 0, pedal: 0 }; [p.x, p.y, p.z] = K.rail ? seatAt(world.map, r, seat) : placeAt(r, seat); p.vx = p.vy = p.vz = 0; p.grounded = true; world.emit({ type: 'mount', x: r.x, y: r.y, z: r.z, kind: r.kind, player: p.id });
  if (seat === 0 && K.tank) world.say(p, r.fuel > 0.05 ? `${K.name}: пального ${r.fuel.toFixed(1)} л` : `${K.name}: бак порожній. Залий із каністри: візьми її в руки й натисни E`);
}
/** Стягнути човен на воду. */
function shove(world, p, r) { let best = null; for (let k = 0; k < 16; k++) for (const d of [1.5, 3, 4.5, 6]) { const x = r.x + Math.cos(k * 0.393) * d, z = r.z + Math.sin(k * 0.393) * d; if (afloat(world, x, z) && (!best || d < best[2])) best = [x, z, d]; } if (!best) return world.say(p, 'Далеко до води'); r.x = best[0]; r.z = best[1]; r.y = 0; world.emit({ type: 'splash', x: r.x, y: 0, z: r.z }); world.say(p, 'Човен на воді'); }
/** Встати. thrown: вилетів із сідла. */
export function dismount(world, p, thrown = false) {
  const S = p.ride; if (!S) return; const r = rideOf(world, p), K = RIDES[S.kind], T = world.map.terrain; delete p.ride; if (K.rail) return offTrain(world, p, r, S); if (K.air) return leaveHeli(world, p, r, S); if (r) { if (r.crew[S.seat] === p.id) delete r.crew[S.seat]; if (S.seat === 0) { r.v = 0; r.on = false; r.lean = 0; } }
  const x = r?.x ?? p.x, z = r?.z ?? p.z; let best = null; for (let i = 0; i < 16; i++) for (const d of K.boat ? [1.5, 2.6, 3.8] : [0.85, 1.3]) { const a = S.yaw + Math.PI + (i % 2 ? 1 : -1) * i * 0.196 + (K.boat ? 0 : 1.57), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, h = T.height(X, Z); if (world.map.col.near(X, Z, 0.4).some((c) => c.maxY > h + 0.5 && c.minY < h + 1.6 && (c.cyl ? Math.hypot(c.x - X, c.z - Z) < c.r + 0.35 : X > c.minX - 0.35 && X < c.maxX + 0.35 && Z > c.minZ - 0.35 && Z < c.maxZ + 0.35))) continue; const score = Math.min(h, 0.3) * 4 - d * 0.3; if (!best || score > best[0]) best = [score, X, Z, h]; }
  if (best) { p.x = best[1]; p.z = best[2]; p.y = Math.max(best[3], -1.2); } p.vx = p.vz = 0; p.vy = 0; p.grounded = true; if (thrown) { p.vx = -Math.sin(S.yaw) * 2; p.vz = -Math.cos(S.yaw) * 2; }
}
/** Злізти з платформи: на ходу стрибаєш і можеш забитися. */
function offTrain(world, p, t, S) {
  if (t?.crew[S.seat] === p.id) delete t.crew[S.seat]; const T = world.map.terrain, c = t ? carsOf(world.map, t).reduce((m, q) => (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(m.x - p.x, m.z - p.z) ? q : m)) : { x: p.x, z: p.z, yaw: 0 }, v = t?.v ?? 0, a = Math.cos(c.yaw), b = -Math.sin(c.yaw), side = -Math.sin(p.yaw) * a - Math.cos(p.yaw) * b < 0 ? -1 : 1; let best = null;
  for (const s of [side, -side]) for (const d of [2, 2.6]) { const x = p.x + (c.x - p.x) * 0 + a * s * d, z = p.z + b * s * d, h = T.height(x, z), n = world.map.col.near(x, z, 0.4).filter((q) => q.maxY > h + 0.5 && q.minY < h + 1.6 && !q.cyl && x > q.minX - 0.35 && x < q.maxX + 0.35 && z > q.minZ - 0.35 && z < q.maxZ + 0.35); const top = n.length ? Math.max(...n.map((q) => q.maxY)) : h; if (!best && (h > -1 && (!n.length || top < p.y + 0.4))) best = [x, top, z]; }
  if (best) [p.x, p.y, p.z] = best; p.vx = -Math.sin(c.yaw) * v * 0.6; p.vz = -Math.cos(c.yaw) * v * 0.6; p.vy = 0; p.grounded = true; if (!world.replica && Math.abs(v) > 5) world.hurt(p, (Math.abs(v) - 4) * 5, 'crash');
}
/** E по засобу: залити пальне, полагодити або сісти. */
export function useRide(world, p, r) {
  const K = RIDES[r.kind], c = p.gear.carry; if (K.rail) return mount(world, p, r); if (c && ITEMS[c.item].fluid === 'fuel' && K.tank) { const have = inside(c, 'fuel'), n = Math.min(have, K.tank - r.fuel); if (n < 0.05) return world.say(p, r.fuel > K.tank - 0.1 ? 'Бак повний' : 'Каністра порожня'); c.left = have - n < 0.05 ? 0 : have - n; if (!c.left && !ITEMS[c.item].refill) { p.gear.carry = null; world.tidy(p); } r.fuel = Math.round((r.fuel + n) * 10) / 10; world.emit({ type: 'use', player: p.id, kind: 'water' }); return world.say(p, `Залито ${n.toFixed(1)} л, у баку ${r.fuel.toFixed(1)}`); }
  if (c?.item === 'toolbox' && r.hp < K.hp) { r.hp = K.hp; world.emit({ type: 'use', player: p.id, kind: 'service' }); return world.say(p, `${K.name}: полагоджено`); } if (r.kind === 'trailer') return useTrailer(world, p, r); mount(world, p, r);
}
export const rideWord = (r, p, world) => { const K = RIDES[r.kind], c = p.gear.carry; return K.rail ? trainWord(world, r, p) : r.kind === 'trailer' && !(c?.item === 'toolbox' && r.hp < K.hp) ? trailerWord(world, p, r) : c && ITEMS[c.item].fluid === 'fuel' && K.tank ? `Залити пальне: ${r.fuel.toFixed(0)} з ${K.tank} л` : c?.item === 'toolbox' && r.hp < K.hp ? `Полагодити: ${K.name}` : `${K.boat ? 'Сісти в човен' : 'Сісти'}: ${K.name}`; };

/** F за кермом мотоцикла чи велосипеда: фара. true, якщо вона тут є. */
export function rideLamp(world, p) { const r = p.ride?.seat === 0 && rideOf(world, p); if (!r || !RIDES[r.kind].lamp) return false; r.lamp = !r.lamp; world.emit({ type: 'click', player: p.id }); return true; }

const mirror = (S, r) => { r.x = S.x; r.y = S.y; r.z = S.z; r.yaw = S.yaw; };
/** Крок їзди. Виконується і на екрані гравця: без випадкового. */
export function stepRide(world, p, I, dt) {
  const S = p.ride, r = rideOf(world, p), K = RIDES[S.kind]; p.crouched = p.prone = false; p.pace = 0; p.stamina = clamp(p.stamina + (S.pedal && I.sprint ? -9 * ease(p, 'endure', 'drain') : 9) * dt, 0, 100); if (!r) { if (!world.replica) dismount(world, p); return; }
  if (K.air) return rideHeli(world, p, I, dt, S, r);
  if (S.seat > 0) { [p.x, p.y, p.z] = K.rail ? seatAt(world.map, r, S.seat) : placeAt(r, S.seat); p.vx = p.vz = 0; p.grounded = true; S.x = r.x; S.y = r.y; S.z = r.z; S.yaw = r.yaw; S.lean = r.lean ?? 0; S.v = r.v ?? 0; return; }
  const T = world.map.terrain, road = !K.boat && world.map.isRoad(S.x, S.z), W = world.weather, live = !K.tank || r.fuel > 0, gas = live ? I.mz : 0, hot = K.sprint && I.sprint && p.stamina > 4 && !p.winded; if (p.stamina <= 0) p.winded = true; else if (p.stamina > 25) p.winded = false;
  const grip = K.boat ? 1 : (road ? 1 : 0.8) * (1 - (W.film ?? 0) * 0.2) * (1 - (W.snow ?? 0) * 0.35) * (1 - (road ? 0 : (W.mud ?? 0) * 0.3)), top = (hot ? K.sprint : K.max) * (K.boat ? 1 : (road ? 1 : K.off * (1 - (W.snow ?? 0) * 0.25))) * (r.hp < K.hp * 0.25 ? 0.6 : 1), fwd = S.v >= -0.05;
  if (I.jump) S.v -= Math.sign(S.v) * Math.min(Math.abs(S.v), K.brake * grip * dt); else if (gas > 0) { if (S.v < top) S.v = Math.min(top, S.v + K.accel * grip * gas * Math.max(0.12, 1 - Math.max(0, S.v) / top * 0.85) * dt); } else if (gas < 0) S.v = fwd && S.v > 0.3 && !K.boat ? Math.max(0, S.v - K.brake * grip * dt) : Math.max(-top * (K.boat ? 0.4 : 0.16), S.v - K.accel * 0.6 * dt);
  if (!K.boat) { const e = 0.9, sl = (T.height(S.x - Math.sin(S.yaw) * e, S.z - Math.cos(S.yaw) * e) - T.height(S.x + Math.sin(S.yaw) * e, S.z + Math.cos(S.yaw) * e)) / (2 * e); S.v -= clamp(sl, -0.7, 0.7) * (K.tank ? 4 : 6) * dt; S.pitch = Math.atan(sl); }
  const free = !(gas > 0) || S.v > top; S.v -= Math.sign(S.v) * Math.min(Math.abs(S.v), (K.boat ? (free ? 0.32 + S.v * S.v * 0.045 : 0.05) : (free ? 0.3 : 0.1) + Math.abs(S.v) * (road ? 0.012 : 0.05)) * dt); if (Math.abs(S.v) < 0.04 && !gas) S.v = 0;
  // Кермо: що швидше, то ширша дуга; нахил у поворот
  const sp = Math.abs(S.v), bend = K.boat ? K.turn * (S.kind === 'rowboat' ? 0.55 + Math.min(0.5, sp * 0.2) : Math.min(1, sp / 2.2)) : Math.min(K.turn, sp * 0.95, 8.4 * grip / Math.max(1, sp)); S.steer += (I.mx - S.steer) * Math.min(1, dt * (K.boat ? 2.4 : 6)); const w = -S.steer * bend * (S.v < -0.05 ? -1 : 1); S.yaw += w * dt; S.lean += ((K.boat ? -w * sp * 0.035 : clamp(w * S.v / 9.8, -0.62, 0.62)) - S.lean) * Math.min(1, dt * 6);
  S.pedal = Math.abs(gas) > 0.1 ? 1 : 0; const vx = -Math.sin(S.yaw) * S.v, vz = -Math.cos(S.yaw) * S.v;
  if (K.boat) { // на мілину не зайде
    const nx = S.x + vx * dt, nz = S.z + vz * dt, q = Math.sign(S.v || 1) * 1.1, ok = (x, z) => T.height(x, z) < DEEP && T.height(x - Math.sin(S.yaw) * q, z - Math.cos(S.yaw) * q) < -0.12 && !world.map.col.near(x, z, K.r).some((c) => c.maxY > 0.2 && c.minY < 1.2 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + K.r : x > c.minX - K.r && x < c.maxX + K.r && z > c.minZ - K.r && z < c.maxZ + K.r));
    if (ok(nx, nz)) { S.x = nx; S.z = nz; } else { if (sp > 3.5) { world.emit({ type: 'crash', x: S.x, y: 0.3, z: S.z, hit: sp * 0.7, mat: 'wood' }); r.hp = Math.max(0, r.hp - sp * 1.5); } S.v = 0; } S.y = 0; mirror(S, r); [p.x, p.y, p.z] = placeAt(S, 0);
  } else {
    const b = { x: S.x, y: Math.max(S.y, T.height(S.x, S.z) - 0.1), z: S.z, vx, vz, vy: S.vy ?? 0, grounded: S.grounded ?? true }, ox = S.x, oz = S.z; world.map.col.move(b, K.r, 1.5, 0.32, 13, dt); for (const q of world.vehicles) if (Math.abs(q.x - b.x) < 5 && Math.abs(q.z - b.z) < 5) pushFromCar(q, b, K.r); for (const q of world.rides) if (hasHold(q)) keepOff(q, b, K.r); S.vy = b.vy; S.grounded = b.grounded; const went = Math.hypot(b.x - ox, b.z - oz) / dt; S.x = b.x; S.y = b.y; S.z = b.z; mirror(S, r);
    if (S.y < -0.75) { world.say(p, 'Заглох у воді'); S.v = 0; if (!world.replica) dismount(world, p); return; } if (S.y < -0.2) S.v *= 1 - dt * 1.5;
    if (sp > 2.5 && went < sp * 0.45) return crash(world, p, r, sp, K); [p.x, p.y, p.z] = placeAt(S, 0); if (b.landing > 7) { r.hp = Math.max(0, r.hp - b.landing * 2); if (b.landing > 10.5) return crash(world, p, r, b.landing, K); }
    if (!world.replica) for (const z of world.zombies) if (sp > 5 && z.state !== 'dead' && Math.abs(z.x - S.x) < 1.6 && Math.abs(z.z - S.z) < 1.6 && Math.hypot(z.x - S.x, z.z - S.z) < 0.95) { world.hurtZombie(z, sp * (K.tank ? 7 : 3), p, vx * 0.3, vz * 0.3, true); world.emit({ type: 'thump', x: z.x, y: z.y + 0.9, z: z.z }); S.v *= 0.55; if (sp > 12) return crash(world, p, r, sp * 0.6, K); }
  }
  r.v = Math.round(S.v * 50) / 50; r.lean = Math.round(S.lean * 100) / 100; r.steer = Math.round(S.steer * 100) / 100; r.on = !!K.tank && r.fuel > 0; if (world.replica) return;
  if (r.on) { r.fuel = Math.max(0, r.fuel - K.burn * (0.25 + Math.abs(gas) * (0.6 + sp / K.max)) * dt); if (!r.fuel) world.say(p, 'Пальне скінчилося'); } if ((r.noiseIn = (r.noiseIn ?? 0) - dt) < 0) { r.noiseIn = 0.6; world.noise(S.x, S.z, K.noise ? (gas ? K.noise : K.noise * 0.5) : sp > 1 ? 12 * K.quiet + sp * 0.4 : 0.1, p); }
}
/** Удар об перешкоду: на швидкості вилітаєш із сідла. */
function crash(world, p, r, sp, K) {
  p.ride.v = 0; p.ride.lean = 0; if (world.replica) return; r.v = 0; r.hp = Math.max(0, r.hp - sp * 2.2); world.emit({ type: 'crash', x: r.x, y: r.y + 0.5, z: r.z, hit: sp * 0.8, mat: 'metal' }); world.noise(r.x, r.z, 16 + sp, p); if (sp < RIDE.fall) return;
  for (const id of Object.values(r.crew)) { const q = world.players.get(id); if (!q?.ride) continue; dismount(world, q, true); const safe = q.gear.head ? 0.7 : 1; world.hurt(q, (sp - RIDE.fall + 2) * RIDE.hurt * safe, 'crash', sp > 13); if (q.alive) world.say(q, 'Ти вилетів із сідла'); }
}
/** Раз на крок світу: ті, хто пішов чи помер, звільняють місце; кинутий човен гойдається на воді. */
export function stepRides(world) { for (const r of world.rides) for (const [s, id] of Object.entries(r.crew)) { const q = world.players.get(id); if (!q || !q.alive || q.ride?.uid !== r.uid) { delete r.crew[s]; if (RIDES[r.kind].air) { if (q && !q.alive) delete q.ride; continue; } if (+s === 0) { r.v = 0; r.on = false; r.lean = 0; } if (q && !q.alive) delete q.ride; } } }
/** Поїзди, чий вантаж ніхто не стереже. */
const wrecks = (world, p) => (world.trains ?? []).filter((t) => looseCargo(t) && t.cargo && Math.abs(t.x - p.x) < 40 && Math.abs(t.z - p.z) < 40 && trainGap(world.map, t, p) < 1.6);
export const nearbyRides = (world, p) => [...wrecks(world, p), ...nearRides(world, p)];
const nearRides = (world, p) => world.rides.filter((r) => !sealed(r) && Math.abs(r.x - p.x) < 10 && Math.abs(r.z - p.z) < 10 && (p.ride?.uid === r.uid || p.on?.uid === r.uid || Math.hypot(r.x - p.x, r.z - p.z) < (RIDES[r.kind].boat ? 3.4 : r.kind === 'trailer' || r.kind === 'heli' ? 2.8 : r.kind === 'carrier' ? 3.3 : r.kind === 'gunship' ? 4 : r.kind === 'hauler' ? 5 : 2.2)));
