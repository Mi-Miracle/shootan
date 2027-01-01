import { CAMPER, HOUSE, PLAYER } from './config.js';
import { HOUSE_ROOMS } from './camperdata.js';
import { ITEMS, onGunrack } from './items.js';
import { burden } from './inventory.js';
import { ease } from './skills.js';
import { quaff } from './health.js';
import { barred, rattle } from './carlock.js';
import { rackFits } from './racks.js';
import { VEHICLES } from './vehicles.js';
import { holdsWater, makeFire } from './camp.js';
import { eyeOf, turnHob } from './household.js';
import { apcWord, goForward, loadTube, standUp, startStudy, stepApc, takeSeat, usePost } from './apc.js';
import { lieDown } from './pastimes.js';

/*
 * Будинок на колесах: житлова будка вантажівки «Чумак». Що де стоїть: camperdata.js, числа CAMPER, вигляд camper3d.js.
 * Хто всередині, той пасажир: p.vehicle це номер авто, а p.room { x, z, up, lie } місце в осях авто (up: стоїть у люку, lie: лежить). У v.riders він під ключем room<id>.
 * Стан будки v.house: power 0..1 заряд житлового акумулятора, gen генератор працює (п'є пальне з бака), water порцій у баку, light, heat, shut { вікно: true } жалюзі, hatch люк, store { холодильник, шафи, аптечка }.
 * Двері будки це гніздо trunk і v.open.trunk. Плита це звичайне електричне вогнище з полем car. Рух (stepRoom) виконується і в гравця онлайн, тож без випадкового.
 */
export const roomOf = (v) => (v ? HOUSE_ROOMS[v.type] ?? null : null);
/** Сидить у кріслі авто, а не стоїть у будці. */
export const seated = (p) => p.vehicle !== null && p.vehicle !== undefined && !p.room;
export const guests = (v) => Object.entries(v.riders ?? {}).filter(([k]) => k.startsWith('room')).map(([, id]) => id);
export const doorway = (v) => v.att.trunk === null || !!v.open?.trunk;
const R3 = (n) => Math.round(n * 1000) / 1000;

/** Початковий стан будки. fresh: справна машина, інакше покинута. */
export function furnish(world, v, fresh = true) {
  const R = roomOf(v); if (!R || v.house) return v.house; const store = {}; for (const [id, T] of Object.entries(R.things)) if (T.store) store[id] = { uid: world.newId(), box: `car:${id}`, kind: id === 'fridge' ? 'icebox' : 'cupboard', name: T.name, pockets: T.store, cargo: [], att: {}, mine: true, ...(T.only && { only: [T.only] }) };
  return (v.house = { power: fresh ? 0.8 : 0.15, gen: false, water: fresh ? CAMPER.tank : 6, light: false, heat: false, shut: {}, hatch: false, store });
}

// ---------- осі авто ----------
/** Точка будки у світ: з нахилом кузова (той самий порядок поворотів, що й у моделі: YXZ). */
export function outOf(v, x, y, z) {
  const cr = Math.cos(v.roll), sr = Math.sin(v.roll), x1 = x * cr - y * sr, y1 = x * sr + y * cr, cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp, c = Math.cos(v.yaw), s = Math.sin(v.yaw); return [v.x + x1 * c + z2 * s, v.y + y2, v.z - x1 * s + z2 * c];
}
const inTo = (v, x, z) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = x - v.x, dz = z - v.z; return [dx * c - dz * s, dx * s + dz * c]; };
const turnIn = (v, dx, dz) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
/** Де стоїть гравець у будці: над підлогою, на приступці люка. */
export function placeInside(p, v) { const R = roomOf(v), q = p.room; [p.x, p.y, p.z] = outOf(v, q.x, R.floor + (q.up ? R.hatch.up : 0), q.z); }
/** Промінь у ящик: відстань або null. Зсередини ящика 0. */
function ray(o, d, B) { let t0 = 0, t1 = Infinity; for (let i = 0; i < 3; i++) { const lo = B[i * 2], hi = B[i * 2 + 1]; if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) return null; continue; } const a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) return null; } return t0; }

// ---------- зайти й вийти ----------
const at = (v, more) => { const [x, y, z] = outOf(v, ...roomOf(v).air); return { x, y, z, ...more }; };
/** Зі світу: двері ззаду або люк на даху під прицілом. { kind: 'camper', ref, id: 'door' | 'hatch' } */
export function houseSpot(world, p, eye, dx, dy, dz) {
  if (p.vehicle !== null || p.ride) return null; let best = null, near = 3.2;
  for (const v of world.vehicles) {
    const R = roomOf(v); if (!R || v.raw || Math.abs(v.x - p.x) > 8 || Math.abs(v.z - p.z) > 8) continue; const [ox, oz] = inTo(v, p.x, p.z), [lx, lz] = turnIn(v, dx, dz), o = [ox, eye - v.y, oz], d = [lx, dy, lz], O = R.out;
    if (oz > O.z1 - 0.1) { const t = ray(o, d, [R.door.x0 - 0.12, R.door.x1 + 0.12, 0.55, R.floor + R.door.top, O.z1 - 0.12, O.z1 + 0.28]); if (t !== null && t < near) { near = t; best = { kind: 'camper', ref: v, id: 'door' }; } }
    if (o[1] > O.y1) { const H = R.hatch, t = ray(o, d, [H.x - 0.45, H.x + 0.45, O.y1 - 0.1, O.y1 + 0.2, H.z - 0.45, H.z + 0.45]); if (t !== null && t < near) { near = t; best = { kind: 'camper', ref: v, id: 'hatch' }; } }
  } return best;
}
export function goInside(world, p, v, hatch = false) {
  const R = roomOf(v), c = p.gear.carry; if (Math.abs(v.speed) > 1.5) return world.say(p, 'Спершу авто має спинитися'); if (p.haul || p.line || p.wire || p.cart) return world.say(p, 'Спершу звільни руки');
  furnish(world, v); world.fallOff(p); p.board = p.mantle = p.climb = null; p.vehicle = v.uid; p.seat = `room${p.id}`; (v.riders ??= {})[p.seat] = p.id; p.room = hatch ? { x: R.hatch.x, z: R.hatch.z - 0.3 } : { x: (R.door.x0 + R.door.x1) / 2, z: R.z1 - 0.3 };
  p.crouched = p.prone = false; p.vx = p.vy = p.vz = 0; p.landing = 0; p.grounded = true; p.lean = p.bow = 0; placeInside(p, v); if (c && p.gear.carry !== c && !p.gear.carry) p.gear.carry = c; world.emit({ type: 'enter', player: p.id, ran: true, x: v.x, y: v.y, z: v.z }); world.noise(v.x, v.z, 6);
}
/** Вийти: на землю за дверима або (roof) на дах крізь люк. */
export function goOutside(world, p, roof = false) {
  const v = world.vehicles.find((q) => q.uid === p.vehicle), R = roomOf(v); for (const k of Object.keys(v?.riders ?? {})) if (v.riders[k] === p.id) delete v.riders[k];
  p.vehicle = p.seat = null; p.spot = null; delete p.room; if (!R) return; const H = R.hatch, [x, y, z] = roof ? outOf(v, H.x + 0.65, R.out.y1 + 0.08, H.z) : outOf(v, (R.door.x0 + R.door.x1) / 2, R.floor, R.back); Object.assign(p, { x, z, vx: v.vx * 0.8, vz: v.vz * 0.8, vy: 0, grounded: false, landing: 0, crouched: false });
  p.y = roof ? y : Math.max(world.map.terrain.floor?.(x, z, y) ?? world.map.terrain.height(x, z), v.y + 0.3); world.emit({ type: 'enter', player: p.id, ran: true, x: v.x, y: v.y, z: v.z });
}

// ---------- рух ----------
/** Крок у будці: ходить між меблями в осях авто, виходить крізь відчинені двері, з люка вилазить на дах. */
export function stepRoom(world, p, v, I, dt) {
  const R = roomOf(v), q = p.room, C = PLAYER, r = 0.22; p.prone = false; p.grounded = true; p.landing = 0; p.pace = 0; p.lean = p.bow = 0; p.stamina = Math.min(100, p.stamina + C.staminaRegen * dt);
  const l = Math.hypot(I.mx, I.mz), go = l > 0.1, jump = I.jump && !p.jumped; p.jumped = I.jump;
  if (q.lie) { if (go || jump || I.crouch) { delete q.lie; q.x = 0; q.z = R.things.bed.box[5] + r + 0.02; } else { q.x = R.bed.x; q.z = R.bed.z; } p.vx = p.vz = p.vy = 0; p.crouched = false; return placeInside(p, v); }
  if (q.post || q.sit) { if (q.sit && (jump || go)) standUp(p, R.things[q.sit]); p.crouched = false; p.vx = p.vz = p.vy = 0; return placeInside(p, v); }
  if (q.up) { q.x = R.hatch.x; q.z = R.hatch.z; p.crouched = false; p.vx = p.vz = p.vy = 0; if (jump) { if (Math.abs(v.speed) > 3) world.say(p, 'На ходу з люка не вилазь'); else return goOutside(world, p, true); } if (I.crouch) { delete q.up; } return placeInside(p, v); }
  p.crouched = !!I.crouch; const a = p.yaw - v.yaw, k = (l > 1 ? 1 / l : 1) * C.walk * CAMPER.pace * (p.crouched ? 0.6 : 1) * (p.action || p.broken ? 0.55 : 1), sn = Math.sin(a), cs = Math.cos(a), ox = q.x, oz = q.z; let x = ox, z = oz;
  if (go) { x += (I.mx * cs - I.mz * sn) * k * dt; z += (-I.mx * sn - I.mz * cs) * k * dt; }
  const out = doorway(v) && x > R.door.x0 + 0.1 && x < R.door.x1 - 0.1; x = Math.max(-R.x + r, Math.min(R.x - r, x)); z = Math.max(R.z0 + r, z); if (!out) z = Math.min(R.z1 - r, z); else if (z > R.z1 - r) x = Math.max(R.door.x0 + 0.12, Math.min(R.door.x1 - 0.12, x));
  for (const T of Object.values(R.things)) if (T.solid) { const [x0, x1, , , z0, z1] = T.box, cx = Math.max(x0, Math.min(x1, x)), cz = Math.max(z0, Math.min(z1, z)), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d >= r) continue; if (d > 1e-6) { x = cx + dx / d * r; z = cz + dz / d * r; } else { x = ox; z = oz; } }
  q.x = x; q.z = z; p.pace = Math.hypot(x - ox, z - oz) / dt; p.vx = p.vz = p.vy = 0; if (z > R.out.z1 - 0.02) { if (Math.abs(v.speed) > 4) { q.z = R.out.z1 - 0.05; return placeInside(p, v); } return goOutside(world, p); } placeInside(p, v);
}

// ---------- справи ----------
/** На що дивиться гравець у будці: { kind: 'camper', ref, id } або null. */
export function aimRoom(world, p) {
  const v = world.carOf(p), R = roomOf(v); if (!R) return null; const q = p.room; if (q.lie) return { kind: 'camper', ref: v, id: 'bed' }; if (q.post) return { kind: 'camper', ref: v, id: 'console' }; if (q.up) return { kind: 'camper', ref: v, id: 'hatch' };
  const cp = Math.cos(p.pitch), [dx, dz] = turnIn(v, -Math.sin(p.yaw) * cp, -Math.cos(p.yaw) * cp), d = [dx, Math.sin(p.pitch), dz], o = [q.x, eyeOf(p), q.z]; let best = null, near = CAMPER.reach; const hit = (id, B) => { const t = ray(o, d, B); if (t !== null && t < near) { near = t; best = id; } };
  for (const [id, T] of Object.entries(R.things)) { let B = T.box; if (T.rack && v.att[id]) B = [B[0], B[1], B[2], Math.max(B[3], (ITEMS[v.att[id].item].dim?.[1] ?? 0.4) + 0.14), B[4], B[5]]; hit(id, B); }
  if (q.sit && best === q.sit) near = CAMPER.reach; const X = R.wall; for (const [id, W] of Object.entries(R.windows)) hit(id, W.side < 0 ? [-X - 0.08, -X + 0.02, W.y0, W.y1, W.z0, W.z1] : [X - 0.02, X + 0.08, W.y0, W.y1, W.z0, W.z1]);
  const D = R.door, H = R.hatch; hit('door', [D.x0, D.x1, 0, D.top, R.z1 - 0.02, R.z1 + 0.1]); hit('hatch', [H.x - H.half, H.x + H.half, R.ceil - R.floor - 0.12, R.ceil - R.floor + 0.1, H.z - H.half, H.z + H.half]); best ??= q.sit ?? null; return best && { kind: 'camper', ref: v, id: best };
}
export const stoveOf = (world, v) => world.fires.find((f) => f.car === v.uid) ?? null;
/** Плита авто як вогнище: з'являється, коли в будку хтось зайшов. */
function hearth(world, v) { let f = stoveOf(world, v); if (!f) { f = makeFire(world, v.x, v.y + 1.6, v.z, 0); Object.assign(f, { gas: true, level: 3, car: v.uid, on: false, amp: v.house.power }); world.fires.push(f); } return f; }
/** Чи тягне мережа будки: є заряд, або генератор працює. */
export const juice = (v) => !!v.house && (v.house.power > 0 || v.house.gen);
const dry = (world, p) => world.say(p, 'Немає струму: заведи двигун або генератор, якщо він є');

/** E: усі справи в будці й біля її дверей. hold: E затиснуто. */
export function useRoom(world, p, f, hold = false) {
  const v = f.ref, id = f.id, h = furnish(world, v), say = (t) => world.say(p, t), R = roomOf(v), T = R.things[id], c = burden(p), tick = () => world.emit({ type: 'click', player: p.id });
  if (!p.room) {
    if (barred(p, v)) return rattle(world, p, v); if (id === 'hatch') { h.hatch = true; return goInside(world, p, v, true); }
    if (doorway(v) && !hold) return goInside(world, p, v); return swing(world, v, !v.open?.trunk);
  }
  if (id === 'door') { if (v.att.trunk === null) return say('Дверей немає'); return swing(world, v, !v.open?.trunk); }
  if (id === 'hatch') { if (p.room.up) { delete p.room.up; h.hatch = false; } else { if (Math.hypot(p.room.x - R.hatch.x, p.room.z - R.hatch.z) > 1.3) return say('Стань під люк'); h.hatch = true; p.room.up = true; p.crouched = false; } world.emit({ type: 'lid', ...at(v), part: 'trunk', open: h.hatch }); return placeInside(p, v); }
  if (id === 'bed') { if (!p.room.lie) { if (guests(v).some((g) => g !== p.id && world.players.get(g)?.room?.lie)) return say('Тут уже хтось є'); p.action = null; p.room.lie = true; stepRoom(world, p, v, { mx: 0, mz: 0 }, 0.01); return world.emit({ type: 'sat', player: p.id, lie: true, yaw: v.yaw + Math.PI / 2, x: p.x, y: p.y, z: p.z }); } if (Math.abs(v.speed) > 1) return say('На ходу не заснути'); return lieDown(world, p); }
  if (T?.store) return world.emit({ type: 'open', player: p.id, uid: h.store[id].uid, mat: id === 'fridge' ? 'metal' : 'wood', big: false, x: p.x, y: p.y + 1, z: p.z });
  if (id === 'stove') { const F = hearth(world, v); F.amp = h.gen ? Math.max(0.01, h.power) : h.power; if (c) return world.useFire(p, F); if (!F.on && !juice(v)) return dry(world, p); return void turnHob(world, p, F); }
  if (T?.post) return usePost(world, p, v, T, id); if (T?.sit) return takeSeat(world, p, v, T, id); if (T?.pass) return goForward(world, p, v, T.pass); if (id === 'tubes') return loadTube(world, p, v); if (id === 'lab') return startStudy(world, p, v);
  if (id === 'sink') return wash(world, p, v, c);
  if (id === 'table') return world.emit({ type: 'craftdesk', player: p.id });
  if (id === 'power') { if (!h.gen && v.fuel < 0.5) return say('Бак порожній: генератор п\'є пальне машини'); h.gen = !h.gen; world.emit({ type: 'gen', ...at(v), on: h.gen }); return world.noise(v.x, v.z, CAMPER.genNoise, p); }
  if (id === 'heater' || id === 'lamp') { const k = id === 'lamp' ? 'light' : 'heat'; if (!h[k] && !juice(v)) return dry(world, p); h[k] = !h[k]; return tick(); }
  if (R.windows[id]) { if (h.shut[id]) delete h.shut[id]; else h.shut[id] = true; world.noise(v.x, v.z, 6); return world.emit({ type: 'window', ...at(v), open: !h.shut[id] }); }
  if (Math.abs(v.speed) > 0.5) return say('Спершу зупини авто'); // скрині й зброю не переставляють на ходу
  if (T?.rack) { const it = v.att[id]; if (it) { if (!hold) return world.emit({ type: 'open', player: p.id, uid: it.uid, mat: 'wood', big: false, x: p.x, y: p.y + 1, z: p.z }); return world.put(p, it.uid, { kind: 'gear', slot: 'carry' }); } if (!c || ITEMS[c.item].kind !== 'box') return say('Сюди стає скриня, ящик або діжка: принеси в руках'); if (!rackFits(v.type, id, ITEMS[c.item])) return say('Завелика для цього місця'); return world.put(p, c.uid, { kind: 'att', owner: v.uid, slot: id }); }
  if (T?.gun) { const it = v.att[id], g = world.heldItem(p) ?? c; if (it) return world.put(p, it.uid, { kind: 'gear', slot: 'carry' }); if (!g || !onGunrack(g)) return say('Сюди вішають довгу вогнепальну зброю'); return world.put(p, g.uid, { kind: 'att', owner: v.uid, slot: id }); }
}
function swing(world, v, on) { const O = (v.open ??= {}); if (on) O.trunk = true; else delete O.trunk; world.emit({ type: 'lid', ...at(v), part: 'trunk', open: on }); world.noise(v.x, v.z, 8); }
/** Умивальник: у посудину набирає, чисту воду з повної ллє в бак, порожніми руками напитися й умитися. */
function wash(world, p, v, c) {
  if (p.cool > 0) return; const h = v.house, say = (t) => world.say(p, t), cap = c ? holdsWater(c) : 0, has = c ? c.water ?? (c.item === 'water' ? CAMPER.bottle : 0) : 0;
  if (c?.soup) return say('Спершу спорожни посуд'); if (c && !cap && !['bottle', 'water'].includes(c.item)) return say('У руках не посуд для води');
  if (has && (has >= (cap || CAMPER.bottle) || h.water < 0.5) && h.water < CAMPER.tank) { if (c.dirty) return say('У бак лише чисту воду: спершу скип\'яти'); h.water = Math.min(CAMPER.tank, R3(h.water + has)); if (c.item === 'water') c.item = 'bottle'; else c.water = 0; delete c.dirty; p.cool = 0.6; world.emit({ type: 'tap', x: p.x, y: p.y + 0.9, z: p.z, kind: 'sink' }); return say(`Вода в баку: ${Math.round(h.water)} з ${CAMPER.tank}`); }
  if (h.water < 0.5) { p.cool = 0.5; world.emit({ type: 'tap', x: p.x, y: p.y + 0.9, z: p.z, kind: 'dry' }); return say('Бак порожній: принеси чистої води в руках або дочекайся дощу'); }
  world.emit({ type: 'tap', x: p.x, y: p.y + 0.9, z: p.z, kind: 'sink' }); if (c) { if (has >= (cap || CAMPER.bottle)) return say('Бак повний'); const n = Math.min(h.water, (cap || CAMPER.bottle) - has); h.water = R3(h.water - n); if (c.item === 'bottle') c.item = 'water'; else { c.water = has + n; c.boil = 0; } c.dirty = has > 0 && !!c.dirty; p.cool = 0.5; return say(`Набрано. У баку ${Math.round(h.water)} з ${CAMPER.tank}`); }
  h.water = R3(Math.max(0, h.water - CAMPER.sip)); quaff(world, p, CAMPER.drink); p.germs = Math.max(0, (p.germs ?? 0) - CAMPER.wash); p.dust = Math.max(0, (p.dust ?? 0) - CAMPER.wash); p.cool = 0.5; world.emit({ type: 'use', player: p.id, kind: 'drink' });
}

// ---------- життя будки ----------
/** Чверть секунди життя будки: заряд, пальне, вода з даху, тепло. */
export function stepHouse(world, v, step, runs) {
  const R = roomOf(v); if (!R) return; const h = furnish(world, v), C = CAMPER, f = stoveOf(world, v), who = guests(v);
  if (h.gen) { v.fuel = Math.max(0, v.fuel - C.genFuel * step); if (v.fuel <= 0) { h.gen = false; world.emit({ type: 'gen', ...at(v), on: false }); } else if ((v.genT = (v.genT ?? 0) - step) < 0) { v.genT = 3; world.noise(v.x, v.z, C.genNoise); } }
  const fed = h.gen || runs, use = stepApc(world, v, step) + (R.things.fridge ? C.fridge : 0) + (h.light ? C.light : 0) + (h.heat ? C.heater : 0) + (f?.on ? C.stove : 0); v.powerAt = (v.powerAt ?? h.power) + ((fed ? C.charge : 0) - use) * step; v.powerAt = Math.max(0, Math.min(1, v.powerAt)); const n = Math.round(v.powerAt * 100) / 100; if (n !== h.power) h.power = n; if (v.powerAt > 0 && n === 0) h.power = 0.01;
  if (!h.power && !h.gen) { h.light = false; h.heat = false; } if (world.weather.rain > 0.1 && h.water < C.tank) { v.drip = (v.drip ?? 0) + world.weather.rain * C.rain * step; if (v.drip >= 1) { v.drip -= 1; h.water = Math.min(C.tank, h.water + 1); } }
  if (h.hatch && !who.some((id) => world.players.get(id)?.room?.up)) h.hatch = false;
  if (f) { f.amp = h.gen ? Math.max(0.01, h.power) : h.power; const S = R.things.stove.box, [x, y, z] = outOf(v, (S[0] + S[1]) / 2, R.floor, (S[4] + S[5]) / 2); if (Math.hypot(f.x - x, f.z - z) > 0.05) { f.x = R3(x); f.y = R3(y); f.z = R3(z); } }
}
/** Чи холодить холодильник будки. */
export const icy = (v) => juice(v);

// ---------- світ довкола ----------
/** Скільки будка відкрита світу: 0 усе зачинено, 1 стоїть у люку. */
export function openness(v, p) { const h = v.house ?? { shut: {} }, R = roomOf(v); if (p.room?.up) return 1; const l = Object.keys(R.windows), n = l.filter((w) => !h.shut[w]).length / l.length; return Math.min(0.9, (doorway(v) ? 0.35 : 0) + n * 0.4 + (n && h.light ? 0.15 : 0)); }
/** Частка неба, що дістає в будку під загравою. */
export const roomSky = (v, p) => { const k = openness(v, p), low = VEHICLES[v.type].sky ?? CAMPER.sky; return k >= 1 ? 1 : k <= 0 ? low : low + k * (VEHICLES[v.type].sky === undefined || doorway(v) ? 0.4 : low); };
/** Тепло в будці: градусів до надвірної. */
export const roomHeat = (v, air, p) => { if (p.room.up) return 2; const h = v.house ?? {}; return (doorway(v) ? 2 : 7 + Math.max(0, 6 - air) * 0.5) + (h.heat && (h.power > 0 || h.gen) ? CAMPER.heat + Math.max(0, 4 - air) * 0.75 : 0); };
/** Чи дістане зомбі знадвору до гравця в будці: лише крізь відчинені двері, впритул до порога. */
export function clawsIn(v, p, x, z) { const R = roomOf(v), [lx, lz] = inTo(v, x, z); return !!p.room && !p.room.up && doorway(v) && p.room.z > R.z1 - 1.1 && lz > R.out.z1 && lz < R.out.z1 + 1.6 && lx > R.door.x0 - 0.5 && lx < R.door.x1 + 0.5; }
/** Куди йти зомбі: до порога. */
export function toDoorstep(v, x, z) { const R = roomOf(v), [lx, lz] = inTo(v, x, z), hx = R.out.x + 0.55, hz = R.back + 0.05, mid = (R.door.x0 + R.door.x1) / 2, w = (a, b) => { const q = outOf({ ...v, pitch: 0, roll: 0 }, a, 0, b); return [q[0], q[2]]; }; if (lz > R.out.z1 + 0.1) return [...w(mid, hz), Math.abs(lx - mid) < 0.7]; return [...w((lx < 0 ? -1 : 1) * hx, Math.abs(lx) < R.out.x + 0.2 && lz < 0 ? -4.6 : hz), false]; }

// ---------- стрільба ----------
/** Крізь що дивиться стрілець у будці: { at } або { at, wait }. */
export function roomPort(v, p, dx, dy, dz) {
  const R = roomOf(v), q = p.room, h = v.house ?? { shut: {} }, eye = [q.x, R.floor + (q.up ? R.hatch.up : 0) + eyeOf(p), q.z], [lx, lz] = turnIn(v, dx, dz), O = R.out;
  if (q.up) { const t = dy < 0 ? (O.y1 - eye[1]) / dy : 9, x = eye[0] + lx * t, z = eye[2] + lz * t, spot = outOf(v, ...eye); return t < 6 && Math.abs(x) < O.x && z > O.z0 && z < O.z1 ? { at: spot, wait: 'Дах заважає: цілься далі' } : { at: spot }; }
  let t = Infinity, wall = ''; const out = (k, n) => { if (k > 0 && k < t) { t = k; wall = n; } }; if (Math.abs(lx) > 1e-6) out(((lx > 0 ? O.x : -O.x) - eye[0]) / lx, lx > 0 ? 'right' : 'left'); if (Math.abs(lz) > 1e-6) out(((lz > 0 ? O.z1 : O.z0) - eye[2]) / lz, lz > 0 ? 'rear' : 'front'); if (Math.abs(dy) > 1e-6) out(((dy > 0 ? O.y1 : O.y0) - eye[1]) / dy, 'flat');
  const k = t + 0.1, y = eye[1] + dy * t - R.floor, z = eye[2] + lz * t, x = eye[0] + lx * t, spot = outOf(v, eye[0] + lx * k, eye[1] + dy * k, eye[2] + lz * k);
  if (wall === 'rear' && doorway(v) && x > R.door.x0 && x < R.door.x1 && y > 0 && y < R.door.top) return { at: spot };
  for (const [id, W] of Object.entries(R.windows)) if ((W.side < 0 ? 'left' : 'right') === wall && z > W.z0 && z < W.z1 && y > W.y0 && y < W.y1) return h.shut[id] ? { at: spot, wait: 'Жалюзі опущено: глянь на вікно й тисни E' } : { at: spot };
  return { at: spot, wait: 'Стіна заважає: цілься у вікно, двері або стань у люк' };
}

/** Підказка під прицілом. */
export function roomWord(world, p, f) {
  const v = f.ref, h = v.house ?? { shut: {}, store: {} }, R = roomOf(v), id = f.id, T = R.things[id], c = burden(p), pc = `${Math.round((h.power ?? 0) * 100)}%`, sub = (t) => `</span><span class="sub">${t}`;
  if (!p.room) return id === 'hatch' ? 'Залізти в люк' : doorway(v) ? `Зайти ${R.things.console ? 'у відсік' : 'в будку'}${v.att.trunk ? sub('тримай <kbd>E</kbd>зачинити двері') : ''}` : `Відчинити двері ${R.things.console ? 'відсіку' : 'будки'}`;
  if (id === 'door') return v.open?.trunk ? `Зачинити двері${sub('щоб вийти, просто йди вперед')}` : 'Відчинити двері';
  if (id === 'hatch') return p.room.up ? `Спуститися${sub('<kbd>Space</kbd>вилізти на дах')}` : 'Стати в люк на даху';
  if (T && (T.post || T.sit || T.pass || id === 'tubes' || id === 'lab')) return apcWord(world, p, v, id, T, sub);
  if (id === 'bed') return p.room.lie ? 'Заснути' : 'Лягти на ліжко';
  if (T?.store) return `Відчинити: ${T.name.toLowerCase()}${id === 'fridge' ? sub(juice(v) ? 'холодить, їжа не псується' : 'немає струму') : ''}`;
  if (id === 'stove') { const F = stoveOf(world, v), pot = c && (ITEMS[c.item].cook || ITEMS[c.item].boils); return pot ? `Поставити на плиту: ${ITEMS[c.item].name.toLowerCase()}` : `${F?.on ? 'Вимкнути' : 'Увімкнути'} плиту${sub('тримай <kbd>E</kbd>посуд і що готується')}`; }
  if (id === 'sink') return `${c ? 'Кран: набрати або залити в бак' : 'Напитися й умитися'}${sub(`у баку ${Math.round(h.water ?? 0)} з ${CAMPER.tank}`)}`;
  if (id === 'table') return `Майструвати${sub('стіл годиться для будь-якої роботи')}`;
  if (id === 'power') return `${h.gen ? 'Заглушити' : 'Завести'} генератор${sub(`житловий акумулятор ${pc}, пальне ${Math.round(v.fuel)} л`)}`;
  if (id === 'heater') return `${h.heat ? 'Вимкнути' : 'Увімкнути'} обігрівач`; if (id === 'lamp') return `${h.light ? 'Вимкнути' : 'Увімкнути'} світло`;
  if (R.windows[id]) return `${h.shut[id] ? 'Підняти' : 'Опустити'} броньовані жалюзі`;
  if (T?.rack) return v.att[id] ? `Відчинити: ${ITEMS[v.att[id].item].name.toLowerCase()}${sub('тримай <kbd>E</kbd>взяти в руки')}` : c && ITEMS[c.item].kind === 'box' ? `Поставити: ${ITEMS[c.item].name.toLowerCase()}` : 'Місце для скрині';
  if (T?.gun) return v.att[id] ? `Взяти в руки: ${ITEMS[v.att[id].item].name}` : 'Повісити зброю'; return '';
}
