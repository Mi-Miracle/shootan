import { clamp } from './rng.js';
import { CARRIER, GUNSHIP, HAULER, HELI, ROCKETS, SEATS } from './config.js';
import { SALON, STAND, salonOf } from './salon.js';
import { checkPods, startPods } from './rockets.js';
import { cargoOf, carryCargo, freeAll, lash, looseTrouble, settleAll, unlash } from './aboard.js';
import { HOLD, hasHold, keepOff, lowered, outOf, rampEnd, throughDoor, throughRamp, toHull, turned } from './hold.js';
import { ITEMS } from './items.js';
import { inside } from './fluids.js';
import { explode, pourFire } from './blasts.js';
import { burden, bulky, countItem, trunkCount, trunkTake } from './inventory.js';
import { VEHICLES, pushFromCar } from './vehicles.js';
import { PLACES, RIDES, dismount, makeRide, placeAt, placeIn, rideOf } from './rides.js';

/*
 * Гелікоптери: легкий «Бабка» (kind heli), середній транспортний «Хрущ» (carrier) важкий вантажний «Рогач» (hauler, відсік для авто: hold.js) і бойовий «Ґедзь» (gunship, ракети: rockets.js): політ спільний, числа й габарити кожного у FORM. Засіб із rides.js (прапорець air): стоїть у world.rides, пілот це місце 0.
 * Стан польоту B: x, y, z, vx, vy, vz, yaw, w, pitch (ніс угору +), lean (крен ліворуч +), rpm оберти гвинта 0..1, run двигун, stab стабілізація, hover (hx, hz) зависання, hy висота зависання, alt висота, яку тримає (H), або null: вони незалежні, down стоїть на полозках.
 * Поки пілот летить, B лежить у p.ride, тож його екран рахує політ сам (fly без випадкового); встав, і B переходить у саму машину, її веде stepHelis.
 * Шкода: r.hp корпус, r.eng двигун, r.rot гвинт (0..100). Без двигуна гвинт крутить потік знизу: падаєш керовано, а Пробіл біля самої землі гасить удар.
 */
const G = 9.81, IDLE = { mx: 0, mz: 0, lean: 0, jump: false, sink: false };
const STATE = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'w', 'pitch', 'lean', 'rpm', 'run', 'stab', 'hover', 'hx', 'hy', 'hz', 'alt', 'down', 'clock'];
const part = (from) => Object.fromEntries(STATE.map((k) => [k, from[k]]));
/** Двері за місцем: передні на завісах, задні відсувні. */
export const DOOR = ['frontL', 'frontR', 'doorL', 'doorR'];
/** У «Ґедзя» передніх дверей немає: пілоти теж сідають крізь бокові. */
export const doorOf = (r, seat) => DOOR[r.kind === 'gunship' ? 2 + seat % 2 : seat];
const ease = (a, b, k) => a + (b - a) * Math.min(1, k);
/**
 * Габарити й числа кожної машини. C числа з config.js; feet точки шасі [вбік, назад], за якими шукаємо землю; pad півширина опори, e плече нахилу на землі; hull кола корпусу [назад, радіус, знизу, згори]; top висота гвинта; near на скільки метрів шукати перешкоди;
 * cars: де корпус упирається в авто [назад]; balls: де влучають кулі [назад, висота, радіус, чи це гвинт]; box: у що цілиться той, хто стоїть зовні [x, y0, y1, z0, z1]; body: крізь що не пройти [півширина, z0, z1, згори]; doors [z, висота]: де передні й задні двері.
 */
const mid = ([a, b]) => (a + b) / 2;
export const FORM = {
  heli: { C: HELI, feet: [[0, 0], [0.9, -1.3], [-0.9, -1.3], [0.9, 1.1], [-0.9, 1.1]], pad: 0.9, e: 1, hull: [[-1.4, 0.95, 0.35, 2.3], [-0.4, 1, 0.35, 2.5], [0.6, 1, 0.35, 2.7], [2.8, 0.35, 1.4, 2.1], [5.2, 0.4, 1, 3]], top: 2.85, near: 6.2, cars: [0], far: 6.5,
    balls: [[-1.25, 1.3, 0.95, false], [-0.3, 1.35, 1, false], [0.6, 1.35, 1, false], [0.4, 2.45, 0.45, true], [3.2, 1.8, 0.28, false], [5.4, 1.9, 0.5, true]], box: [0.95, 0.3, 2.5, -2.35, 1.5], body: [[0.85, -2.3, 1.5, 2.4]], split: -0.58, out: 1.55, exit: [-1.2, 0.25], door: [1, -1.25, 0.22] },
  carrier: { C: CARRIER, feet: [[0, 0], [1.45, -1.9], [-1.45, -1.9], [0, -1.9], [0, 6]], pad: 1.4, e: 2, hull: [[-3.5, 0.95, 0.45, 2.1], [-2.4, 1.25, 0.45, 2.7], [-1, 1.3, 0.45, 2.75], [0.5, 1.3, 0.45, 2.75], [2, 1.3, 0.45, 2.75], [3.6, 1, 0.8, 2.75], [5.6, 0.55, 1.2, 2.7], [7.6, 0.4, 1.6, 3], [9.2, 0.5, 1.7, 4.4]], top: 3.72, near: 10.5, cars: [-3, -0.5, 2, 5.5], far: 10.5,
    balls: [[-3.3, 1.3, 1, false], [-2, 1.55, 1.15, false], [-0.6, 1.55, 1.15, false], [0.8, 1.55, 1.15, false], [2.2, 1.55, 1.15, false], [0.6, 3, 0.75, false], [0, 3.6, 0.5, true], [4.2, 1.85, 0.75, false], [6.2, 2, 0.45, false], [8.6, 2.6, 0.8, true]], box: [1.24, 0.4, 2.7, -4.1, 2.7], body: [[1.2, -4.3, 3.4, 2.7], [0.5, 3.4, 6.4, 2.4]], split: -1.7, out: 1.85, exit: [-2.45, 0.25], door: [1.2, -2.5, -0.15] },
  hauler: { C: HAULER, feet: [[0, 0], [1.95, 1.2], [-1.95, 1.2], [0, -6.9]], pad: 1.8, e: 3, hull: [[-7.7, 1.35, 0.5, 3.7], [-5.6, 1.9, 0.4, 4.9], [-3, 2, 0.4, 4.9], [0, 2, 0.4, 5], [3, 2, 0.4, 4.9], [5.4, 1.7, 1.6, 4.9], [8, 0.95, 3, 4.9], [11, 0.6, 3.4, 5], [13.8, 0.6, 3.5, 7.4]], top: 6.3, near: 16, cars: [-6, -2, 2], far: 16,
    balls: [[-7.7, 2.2, 1.4, false], [-5.6, 2.7, 1.9, false], [-2.6, 2.7, 2, false], [0.4, 2.7, 2, false], [3.2, 2.7, 1.9, false], [-0.4, 5.4, 0.9, false], [0, 6.2, 0.6, true], [6.4, 4, 1, false], [9.6, 4.1, 0.6, false], [13.8, 5.4, 0.9, true]], box: [2.06, 0.4, 4.2, -9, 4.6], body: [], split: -5.4, out: 2.6, exit: [-7.6, 0], door: [1.9, -7.6, mid(HOLD.hatch)] },
  gunship: { C: GUNSHIP, feet: [[0, 0], [1.2, 1.85], [-1.2, 1.85], [0, -4.05]], pad: 1.3, e: 2, hull: [[-4.4, 0.75, 0.6, 2.1], [-3.2, 1.15, 0.5, 2.95], [-1.6, 1.35, 0.5, 3.2], [0.2, 1.35, 0.5, 3.4], [1.8, 1.6, 0.6, 3.3], [3.6, 0.7, 1.2, 3], [5.6, 0.4, 1.7, 3], [7.4, 0.5, 1.8, 4.9]], top: 4.15, near: 9.5, cars: [-3.6, -1.2, 1.4, 5], far: 9.5,
    balls: [[-4, 1.5, 0.8, false], [-2.9, 1.8, 1.15, false], [-1.5, 1.95, 1.25, false], [0, 1.95, 1.25, false], [1.5, 1.95, 1.2, false], [0.3, 3.3, 0.75, false], [-0.05, 4.05, 0.5, true], [3.4, 2.2, 0.7, false], [5.4, 2.4, 0.42, false], [7.3, 3.4, 0.9, true]], box: [1.36, 0.45, 3.2, -5.2, 2.5], body: [[1.3, -5.2, 2.5, 3.2], [1.85, 1.05, 2.15, 1.9], [0.5, 2.5, 6.8, 2.7]], split: -2.25, out: 1.95, exit: [-1.45, -1.45], door: [1.3, -1.5, -1.5] },
};
export { outOf };
export const isHeli = (r) => !!r && !!RIDES[r.kind]?.air;
export const fresh = (kind = 'heli') => ({ ...(kind === 'carrier' ? { beltL: 0, beltR: 0 } : kind === 'gunship' ? { beltL: 0, beltR: 0, armL: 0, armR: 0, rockL: 0, rockR: 0 } : kind === 'hauler' ? { ramp: false, slope: 0, load: 0 } : {}), eng: 100, rot: 100, rpm: 0, run: false, stab: true, hover: false, alt: null, down: true, vx: 0, vy: 0, vz: 0, w: 0, pitch: 0, lean: 0, clock: 0 });
export const flying = (B) => !!B && !B.down;
const aim = (o, x, z) => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw); return [o.x + x * c + z * s, o.z - x * s + z * c]; };
const into = (o, x, z) => { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.yaw), c = Math.cos(o.yaw); return [dx * c - dz * s, dx * s + dz * c]; };

/** Висота опори під полозками: земля, дах, міст. */
export function under(world, B) {
  const T = world.map.terrain, F = FORM[B.kind], w = F.pad; let y = -1e9; for (const [a, b] of F.feet) { const [x, z] = aim(B, a, b); y = Math.max(y, T.floor(x, z, B.y + 0.5)); }
  for (const c of world.map.col.near(B.x, B.z, w + 0.4)) if (c.maxY <= B.y + 0.5 && c.maxY > y && (c.cyl ? Math.hypot(c.x - B.x, c.z - B.z) < c.r + w : B.x > c.minX - w && B.x < c.maxX + w && B.z > c.minZ - w && B.z < c.maxZ + w)) y = c.maxY;
  return y;
}
/** Вітер [x, z], м/с: повільно міняє напрям. */
export function windAt(world) { const v = (world.weather?.wind ?? 0) ** 1.5 * HELI.wind, a = world.time * 0.7; return [Math.cos(a) * v, Math.sin(a) * v]; }

/** Один крок польоту. B стан, r сама машина, I ввід пілота, loose: ніхто не керує. Виконується і на екрані гравця онлайн: без випадкового, шкоду рахує лише сервер. */
export function fly(world, B, r, I, dt, loose = false) {
  const F = FORM[r.kind], H = F.C, tons = (r.load ?? 0) / 1000, N = H.nimble * (1 - Math.min(0.4, tons * (H.lag ?? 0))), live = !world.replica, sn = Math.sin(B.yaw), cs = Math.cos(B.yaw), vf = -(B.vx * sn + B.vz * cs), vs = B.vx * cs - B.vz * sn, ground = under(world, B), hgt = B.y - ground, speed = Math.hypot(B.vx, B.vz);
  B.clock = (B.clock ?? 0) + dt; if (B.run && (r.fuel <= 0 || r.eng <= 0)) B.run = false; const power = B.run, full = B.rpm > 0.93;
  if (I.mz || I.lean) B.hover = false; const stuck = hasHold(r) && B.down && I.jump && !loose && B.rpm > 0.9 && !!cargoOf(world, r).half, mz = loose ? 0 : I.mz, up = I.jump && !loose && !stuck, dn = I.sink && !loose, stab = B.stab && !loose;

  // Оберти: двигун розкручує поволі, без нього гвинт крутить лише зустрічний потік
  const wantColl = up ? 1 : dn ? 0 : 0.5; if (power) B.rpm = Math.min(1, B.rpm + dt / H.warm); else B.rpm = clamp(B.rpm + (B.down ? -0.14 : Math.max(0, -B.vy) * 0.03 - 0.1 - wantColl * wantColl * 0.42) * dt, 0, 1); if (stuck && live && (r.sayIn = (r.sayIn ?? 0) - dt) < 0) { r.sayIn = 2; tell(world, r, 'Авто стоїть на рампі: заженіть його всередину або виженіть'); }

  // Підйомна сила: power тримає бажану швидкість підйому, інакше важіль просто вгорі чи внизу
  const tip = Math.max(0.5, Math.cos(B.pitch) * Math.cos(B.lean)), thin = 1 - clamp((B.y - H.ceil[0]) / (H.ceil[1] - H.ceil[0]), 0, 1) * 0.5, most = (H.most - tons * (H.heft ?? 0)) * (0.5 + 0.5 * clamp(r.eng / 70, 0, 1)) * thin, grip = r.rot > 0 ? 0.55 + 0.45 * clamp(r.rot / 60, 0, 1) : 0; let coll;
  if (!power) coll = up ? 1.45 : dn ? 0.1 : loose ? 0.25 : 0.34;
  else if (B.down && !up) coll = 0.25;
  else if (B.down && !full) coll = 0.5;
  else {
    const keep = B.hover ? B.hy ?? B.alt ?? B.y : B.alt === null ? null : Math.max(B.alt, ridge(world, B, speed)); let want = null; if (up) want = H.up; else if (dn) want = stab ? -clamp(hgt * 0.55, 0.9, H.fall) : -H.fall; else if (keep !== null) want = clamp((keep - B.y) * 0.9, -4, H.up); else if (stab) want = 0;
    if (up || dn) { const y = B.y + B.vy * 0.5; if (B.hover) B.hy = y; if (B.alt !== null) B.alt = y; } coll = want === null ? 1 - B.vy * 0.03 : (1 + (want - B.vy) * 0.2) / (tip * Math.max(0.5, B.rpm * B.rpm * grip)); if (loose) coll = 0.55;
  }
  // most це тяга просто вгору: нахилена машина тягне дужче, тож у крутому повороті не сиплеться (так просив власник)
  coll = clamp(coll, 0.1, Math.max(0.1, power && !loose ? most / tip : most)); B.coll = Math.min(coll, H.most); const lift = G * B.rpm * B.rpm * coll * grip;

  // Нахил і поворот
  const [wx, wz] = windAt(world), rf = -((B.vx - wx) * sn + (B.vz - wz) * cs), rs = (B.vx - wx) * cs - (B.vz - wz) * sn, df = rf * (0.02 + Math.abs(rf) * 0.0011) * H.drag, ds = rs * (0.08 + Math.abs(rs) * 0.006) * H.drag;
  if (B.down) { const e = F.e, h = (a, b) => world.map.terrain.floor(...[aim(B, a, b)].flatMap(([x, z]) => [x, z]), B.y + 0.5), flat = Math.abs(world.map.terrain.floor(B.x, B.z, B.y + 0.5) - B.y) < 0.35; B.w = 0; B.pitch = ease(B.pitch, flat ? Math.atan2(h(0, -e) - h(0, e), 2 * e) : 0, dt * 7); B.lean = ease(B.lean, flat ? Math.atan2(h(e, 0) - h(-e, 0), 2 * e) : 0, dt * 7); }
  else {
    const turn = -I.mx * Math.min(H.turn, 10 / (Math.abs(vf) + 0.1) + 0.08) * (loose ? 0 : 1); B.w = ease(B.w, loose ? 1.5 : turn, dt * (loose ? 0.5 : 3 * N)); const bank = clamp(Math.atan(B.w * vf / G), -0.75, 0.75); let p, l;
    if (B.hover) { // автопілот повертає на точку й гасить вітер
      const ex = B.hx - B.x, ez = B.hz - B.z, k = Math.min(0.5, 6 / (Math.hypot(ex, ez) || 1)), ax = (ex * k - B.vx) * 0.9, az = (ez * k - B.vz) * 0.9; p = -Math.atan((-(ax * sn + az * cs) + df) / G); l = -Math.atan((ax * cs - az * sn + ds) / G); p = clamp(p, -0.3, 0.3); l = clamp(l, -0.3, 0.3); B.pitch = ease(B.pitch, p, dt * 3.4 * Math.sqrt(N)); B.lean = ease(B.lean, l, dt * 3.4 * Math.sqrt(N));
    } else if (stab) {
      const near = dn && hgt < 9; p = -mz * (mz > 0 ? H.tilt : H.brake) * (near ? 0.45 : 1); if (!mz && (speed < 14 || near)) p = clamp(vf * 0.045, -0.24, 0.24); l = bank - (I.lean || 0) * 0.36 + clamp(vs * 0.05, -0.25, 0.25) * (1 - Math.abs(I.lean || 0)); B.pitch = ease(B.pitch, p, dt * 2.6 * N); B.lean = ease(B.lean, l, dt * 2.8 * N);
    } else { // без стабілізації нахил лишається, як його залишили, а пориви хитають машину
      const gust = (world.weather?.wind ?? 0) * 0.16 + 0.02 + clamp(1 - r.rot / 50, 0, 1) * 0.3; B.pitch += (-mz * 0.85 * N - B.pitch * 0.12 + Math.sin(B.clock * 1.3) * gust - (loose ? 0.25 : 0)) * dt; B.lean += (-(I.lean || 0) * 0.8 * N + (bank - B.lean) * (Math.abs(B.w) > 0.1 ? 1.6 : 0.15) + Math.sin(B.clock * 0.9 + 2) * gust + (loose ? 0.3 : 0)) * dt;
    }
    B.pitch = clamp(B.pitch, -0.62, 0.62); B.lean = clamp(B.lean, -0.85, 0.85); B.yaw += B.w * dt;
  }
  // Сили: уздовж осі гвинта, опір повітря, вага
  const af = -Math.sin(B.pitch) * lift - df, as = -Math.sin(B.lean) * lift - ds, cushion = B.vy < 0 ? (power ? 0 : 0.085 * B.vy * B.vy * clamp(B.rpm * 1.5, 0, 1) * (r.rot > 0 ? 1 : 0)) + 0.008 * B.vy * B.vy : -0.02 * B.vy;
  if (!B.down) { B.vx += (-af * sn + as * cs) * dt; B.vz += (-af * cs - as * sn) * dt; } B.vy += (lift * tip + cushion - G) * dt;
  if (B.down && B.vy < 0) B.vy = 0; if (B.down) { const k = Math.exp(-dt * 3.5); B.vx *= k; B.vz *= k; }
  B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; const T = world.map.terrain, lim = T.half - 20, far = (T.south ?? T.half) - 20; B.x = clamp(B.x, -lim, lim); B.z = clamp(B.z, -lim, far);
  bump(world, B, r, dt);
  const floor = under(world, B), hit = -B.vy;
  if (B.y <= floor + (B.down ? 0.12 : 0) && B.vy <= 0.01) { const was = B.down; B.y = floor; B.vy = 0; B.down = true; if (!was) { B.hover = false; B.alt = null; if (live) settleAll(world, r); if (live) land(world, B, r, hit, speed); } }
  else if (B.y > floor + 0.02) { if (B.down && live && hasHold(r) && freeAll(world, r)) tell(world, r, 'Авто у відсіку без ременів: закріпи на щиті або постав на ручник'); B.down = false; }
  if (live && B.y < -0.9 && T.height(B.x, B.z) < -0.6 && r.eng > 0) { B.run = false; r.eng = 0; world.emit({ type: 'splash', x: B.x, y: 0, z: B.z }); tell(world, r, 'Машина тоне! Двигун залило'); }
  B.v = Math.round(-(B.vx * Math.sin(B.yaw) + B.vz * Math.cos(B.yaw)) * 50) / 50;
  if (!live) return; if (B.run) r.fuel = Math.max(0, r.fuel - H.burn * (0.4 + 0.6 * B.coll) * dt); if (B.run && !r.fuel) { B.run = false; tell(world, r, 'Пальне скінчилося! Тримай Ctrl, а біля землі Пробіл'); }
  if ((r.noiseIn = (r.noiseIn ?? 0) - dt) < 0) { r.noiseIn = 0.7; if (B.rpm > 0.3) world.noise(B.x, B.z, H.noise * B.rpm * clamp(1.2 - hgt / 260, 0.25, 1), { id: null, x: B.x, z: B.z }); }
}
/** Найвищий пагорб попереду плюс запас: утримання висоти не врізається в гору, а переходить її й вертається на свою висоту. */
function ridge(world, B, speed) { if (speed < 6) return -1e9; const T = world.map.terrain, dx = B.vx / speed, dz = B.vz / speed; let y = -1e9; for (let i = 0; i <= 8; i++) { const d = speed * i * 0.75; y = Math.max(y, T.height(B.x + dx * d, B.z + dz * d)); } return y + HELI.over; }
/** Усі на борту: хто сидить, хто стоїть у відсіку, хто в закріпленому авто. */
const crewOf = (world, r) => (hasHold(r) ? [...world.players.values()].filter((q) => q.alive && (q.ride?.uid === r.uid || (q.on?.k === 'r' && q.on.uid === r.uid) || (q.vehicle !== null && world.carOf(q)?.lash?.uid === r.uid))) : Object.values(r.crew).map((id) => world.players.get(id)).filter((q) => q?.ride?.uid === r.uid));
const tell = (world, r, text) => { for (const q of crewOf(world, r)) world.say(q, text); };

/** Стіни, стовбури, щогли: кабіна й хвіст відскакують, гвинт об них ламається. */
function bump(world, B, r, dt) {
  const F = FORM[r.kind], H = F.C, mast = B.y + F.top; let blade = null;
  for (const c of world.map.col.near(B.x, B.z, F.near)) {
    const gap = (x, z) => { const px = c.cyl ? c.x : clamp(x, c.minX, c.maxX), pz = c.cyl ? c.z : clamp(z, c.minZ, c.maxZ), dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); return [d - (c.cyl ? c.r : 0), dx / (d || 1), dz / (d || 1)]; };
    if (B.rpm > 0.25 && !B.down && c.maxY > mast - 0.1 && c.minY < mast + 0.15) { const g = gap(B.x, B.z); if (g[0] < H.rotor) blade = g; }
    for (const [z, rad, y0, y1] of F.hull) { if (c.maxY <= B.y + y0 + 0.15 || c.minY >= B.y + y1) continue; const [x, zz] = aim(B, 0, z), g = gap(x, zz); if (g[0] < rad) knock(world, B, r, g[1], g[2], rad - g[0], c.mat); }
  }
  if (!hasHold(r) || !B.down) for (const v of world.vehicles) if (!(hasHold(r) && (v.lash || (B.rpm && B.y - v.y < 1.5 && cargoOf(world, r).aboard.includes(v)))) && Math.abs(v.x - B.x) < 5 + F.near - 6 && Math.abs(v.z - B.z) < 5 + F.near - 6) for (const o of F.cars) { const [X, Z] = aim(B, 0, o), b = { x: X, y: B.y + (o > 4 ? 1.1 : 0), z: Z }; if (pushFromCar(v, b, o > 4 ? 0.4 : F.pad > 1.5 ? 2 : F.pad > 1 ? 1.25 : 1)) { const dx = b.x - X, dz = b.z - Z, d = Math.hypot(dx, dz) || 1; knock(world, B, r, dx / d, dz / d, d, 'metal'); } }
  if (!blade) return; B.vx += blade[1] * 9 * dt; B.vz += blade[2] * 9 * dt; if (world.replica) return;
  harm(world, B, r, 'rot', 55 * dt); harm(world, B, r, 'hp', 6 * dt); if ((r.strikeIn = (r.strikeIn ?? 0) - dt) < 0) { r.strikeIn = 0.22; world.emit({ type: 'crash', x: B.x - blade[1] * H.rotor, y: mast, z: B.z - blade[2] * H.rotor, hit: 6, mat: 'metal' }); }
}
function knock(world, B, r, nx, nz, deep, mat) {
  B.x += nx * deep; B.z += nz * deep; const into = -(B.vx * nx + B.vz * nz); if (into <= 0) return; B.vx += nx * into * 1.25; B.vz += nz * into * 1.25; if (into < 1.5 || world.replica) return;
  world.emit({ type: 'crash', x: B.x - nx, y: B.y + 1.2, z: B.z - nz, hit: into, mat: mat ?? 'metal' }); harm(world, B, r, 'hp', (into - 1) * 6); harm(world, B, r, 'eng', (into - 3) * 4); hurtCrew(world, r, (into - 6) * 5); if (r.hp <= 0) wreck(world, B, r);
}
function harm(world, B, r, k, n) { n *= FORM[r.kind].C.tough; if (n <= 0 || r.hp <= 0 && k === 'hp') return; const was = r[k]; r[k] = Math.max(0, was - n); if (k === 'eng' && was > 0 && !r.eng) tell(world, r, 'Двигун став! Тримай Ctrl, а біля землі Пробіл'); if (k === 'rot' && was >= 40 && r.rot < 40) tell(world, r, 'Гвинт побито: сідай негайно'); }
function hurtCrew(world, r, n) { if (n > 0) for (const q of crewOf(world, r)) world.hurt(q, n * (q.gear.head ? 0.8 : 1), 'crash', n > 30); }
/** Торкнувся землі: м'яко, жорстко чи вщент. */
function land(world, B, r, fall, speed) {
  const tilt = Math.max(Math.abs(B.pitch), Math.abs(B.lean)), hit = fall + Math.max(0, tilt - 0.4) * 9 + Math.max(0, speed - 9) * 0.45; if (fall > 0.3) world.emit({ type: 'skids', x: B.x, y: B.y, z: B.z, k: Math.min(1, hit / 6) }); const soft = FORM[r.kind].C.soft; if (hit < soft) return;
  world.emit({ type: 'crash', x: B.x, y: B.y + 0.3, z: B.z, hit, mat: 'metal' }); world.noise(B.x, B.z, 40 + hit * 4, null); harm(world, B, r, 'hp', (hit - soft) * 10); harm(world, B, r, 'eng', (hit - 5) * 9); harm(world, B, r, 'rot', (hit - 5) * 8); hurtCrew(world, r, (hit - 5) * 9); if (r.hp <= 0) return wreck(world, B, r); tell(world, r, hit < 5 ? 'Жорстка посадка' : 'Удар об землю: машину побито');
}
/** Розбито вщент: вибух, вогонь, уламок. Через HELI.back годин на своєму майданчику з'явиться інша. */
function wreck(world, B, r) {
  const { x, y, z } = B; r.hp = r.eng = r.rot = 0; r.fuel = 0; r.dead = world.time; Object.assign(B, { run: false, hover: false, alt: null, rpm: 0, vx: 0, vz: 0 }); const all = crewOf(world, r); if (hasHold(r)) { r.ramp = true; r.slope = 1; r.load = 0; for (const v of world.vehicles) if (v.lash?.uid === r.uid) { delete v.lash; v.settled = false; v.hp = Math.min(v.hp, 25); } } for (const q of all) { dismount(world, q); q.on = null; world.hurt(q, FORM[r.kind].C.boom, 'crash', true); }
  Object.assign(r, { ...part(B), rpm: 0 }); explode(world, x, y + 1, z, { dmg: 150, r: 9, noise: 220, car: 90 }, null, 'heli'); pourFire(world, x, y, z, null); pourFire(world, x + 1.2, y, z + 1.6, null);
}
/** Куля влучила в машину. top: влучила вище кабіни. */
export function shootHeli(world, r, dmg, top) { if (r.hp <= 0) return; const B = world.players.get(r.crew[0])?.ride ?? r; harm(world, B, r, top ? 'rot' : 'eng', dmg * 0.16); r.hp = Math.max(4, r.hp - dmg * 0.07 * FORM[r.kind].C.tough); }
/** Вибух поруч: сильний добиває. */
export function blastHeli(world, r, n) { const B = world.players.get(r.crew[0])?.ride ?? r; harm(world, B, r, 'rot', n * 0.5); harm(world, B, r, 'eng', n * 0.5); harm(world, B, r, 'hp', n * 0.7); if (r.hp <= 0) wreck(world, B, r); }
/** Промінь у кабіну чи гвинтову щоглу: [відстань, згори]. */
export function rayHeli(r, x, y, z, dx, dy, dz) {
  if (Math.abs((r.x - x) * dz - (r.z - z) * dx) > FORM[r.kind].far * (Math.hypot(dx, dz) || 1)) return null; let best = null; for (const [o, h, rad, top] of FORM[r.kind].balls) { const [X, Z] = aim(r, 0, o), fx = x - X, fy = y - r.y - h, fz = z - Z, b = fx * dx + fy * dy + fz * dz, q = b * b - (fx * fx + fy * fy + fz * fz - rad * rad); if (q < 0) continue; const t = -b - Math.sqrt(q); if (t > 0 && (!best || t < best[0])) best = [t, top]; } return best;
}
/** Стріляють у того, хто в кабіні: частину куль бере на себе машина. Повертає, скільки дісталося людині. */
export function soak(world, p, dmg) { const r = isHeli(p.ride) && rideOf(world, p); if (!r || !world.rng.chance(FORM[r.kind].C.cover)) return dmg; shootHeli(world, r, dmg, world.rng.chance(0.25)); world.emit({ type: 'thump', car: true, x: r.x, y: r.y + 1.4, z: r.z }); return 0; }

/** Зависнути там, де встигне спинитися. */
function hoverAt(world, B) { const k = Math.hypot(B.vx, B.vz) / 5.2; B.hover = true; B.hx = B.x + B.vx * k; B.hz = B.z + B.vz * k; B.hy = B.alt ?? Math.max(B.y + B.vy * 0.5, under(world, B) + 1.5); }

// ---------- люди ----------
/** Скільки триває посадка чи вихід; fast: стрибок у повітрі. У p.ride: go 'in' | 'out' | null, gt скільки минуло, [ax, ay, az] де стояв чи стане, в осях машини. */
export const goTime = (S) => (S.fast ? SEATS.jump : SEATS.time);
/** Крок того, хто сидить у машині. */
export function rideHeli(world, p, I, dt, S, r) {
  if (S.go) { I = IDLE; S.gt += dt; if (S.gt >= goTime(S)) { if (S.go === 'in') S.go = null; else if (!world.replica) return dismount(world, p); } } // ще сідає чи вже встає
  if (S.seat > 0) { if (S.seat >= STAND && !S.go && stroll(world, p, I, dt, S, r)) return; [p.x, p.y, p.z] = placeAt(r, S.seat, S); p.vx = p.vz = 0; p.vy = 0; p.grounded = true; Object.assign(S, { x: r.x, y: r.y, z: r.z, yaw: r.yaw, v: r.v ?? 0 }); return; }
  fly(world, S, r, I, dt); if (p.ride !== S) return; Object.assign(r, part(S), { v: S.v, on: S.run }); if (hasHold(r)) carryCargo(world, r.uid); [p.x, p.y, p.z] = placeAt(S, 0); p.vx = p.vy = p.vz = 0; p.grounded = true;
}
/** Сів за ручку чи поруч. */
export function boardHeli(world, p, r, seat, door = seat) {
  if (r.hp <= 0) return world.say(p, 'Машина згоріла'); if (p.ride || p.vehicle !== null || p.sit || p.climb) return; if (burden(p) && bulky(p.gear.carry)) return world.say(p, 'Спершу поклади те, що несеш'); if (taken(world, r, seat)) return world.say(p, 'Місце зайняте');
  const [ax, az] = into(r, p.x, p.z), ay = p.y - r.y; r.crew[seat] = p.id; p.action = null; p.crouched = p.prone = false; p.on = null; seatIn(world, p, r, seat, seat >= STAND ? [(door % 2 ? 1 : -1) * SALON[r.kind].step[0], SALON[r.kind].step[1]] : null); Object.assign(p.ride, { go: 'in', gt: 0, fast: false, ax, ay, az }); world.emit({ type: 'mount', x: r.x, y: r.y, z: r.z, kind: r.kind, player: p.id }); if (seat >= STAND) world.say(p, 'Ходи салоном: W, A, S, D. E: сісти, стати до кулемета, двері'); if (!seat) world.say(p, r.eng <= 0 ? 'Двигун розбито: полагодь набором інструментів' : r.fuel < 0.1 ? 'Баки порожні: залий пальне з каністри' : B0(r) ? 'Керування твоє' : 'R: двигун. Пробіл угору, Ctrl униз');
}
const B0 = (r) => r.run;
const taken = (world, r, seat) => { const q = world.players.get(r.crew[seat]); return !!q && q.alive && q.ride?.uid === r.uid; };
function seatIn(world, p, r, seat, at = null) { p.ride = { uid: r.uid, kind: r.kind, seat, v: r.v ?? 0, steer: 0, pedal: 0, ...part(r), ...(seat >= STAND ? { wx: at?.[0] ?? 0, wz: at?.[1] ?? SALON[r.kind].z1 - 0.6 } : {}) }; if (!seat && !r.down) Object.assign(p.ride, { stab: true }); [p.x, p.y, p.z] = placeAt(r, seat, p.ride); p.vx = p.vy = p.vz = 0; p.grounded = true; }
/** Де стане той, хто вийде: [вбік, назад]. */
const outAt = (S) => { const F = FORM[S.kind], side = S.seat >= STAND ? (S.wx < 0 ? -1 : 1) : S.seat >= 4 ? (PLACES[S.kind][S.seat][0] < 0 ? -1 : 1) : S.seat % 2 ? 1 : -1; return [side * F.out, S.kind === 'gunship' ? mid(SALON.gunship.exit[side]) : F.exit[S.seat < 2 ? 0 : 1]]; };
/** Вийти чи випасти. Пілот лишає машині її стан: із зависанням вона так і висить, без нього падає. */
export function leaveHeli(world, p, r, S) {
  const dead = p.hp <= 0, air = flying(r ?? S); if (r) { if (r.crew[S.seat] === p.id) delete r.crew[S.seat]; if (S.seat === 0) { Object.assign(r, part(S), { on: S.run }); if (dead && air) { r.hover = false; r.alt = null; r.stab = false; } } }
  if (hasHold(r) && r.hp > 0 && !dead && (S.inn || S.seat > 1)) return standIn(p, r, S.seat); const o = r ?? S, [x, z] = aim(o, ...outAt(S)); p.x = x; p.z = z; const T = world.map.terrain, low = T.floor(x, z, o.y + 0.5); p.y = dead ? low : Math.max(o.y + (air ? 0.3 : 0), low); p.vx = o.vx ?? 0; p.vz = o.vz ?? 0; p.vy = air ? Math.min(0, o.vy ?? 0) : 0; p.grounded = !air || dead;
  if (!air && !dead) { const b = { x, y: p.y, z, vx: 0, vy: 0, vz: 0, grounded: true }; world.map.col.move(b, 0.3, 1.7, 0.4, 0, 0.001); p.x = b.x; p.z = b.z; }
}
/** E у кабіні: коротко відчинити чи зачинити свої двері, затиснуто вийти крізь них. У повітрі перше затиснуте лише відчиняє. */
export function heliKey(world, p, hold) {
  const S = p.ride, r = rideOf(world, p), B = S.seat ? r : S; if (!r) return dismount(world, p);
  if (S.go) return; if (salonOf(S) && S.seat > 1) return cabinKey(world, p, r, S, hold); if (hasHold(r) && S.seat > 1) { const [x, y, z] = PLACES.hauler[S.seat]; return Object.assign(S, { go: 'out', gt: 0, fast: true, ax: Math.sign(x) * 0.5, ay: y, az: z }); } if (!hold) return swing(world, r, S.seat);
  if (S.seat === 0 && flying(B) && !B.hover && B.y - under(world, B) > 2.5 && r.eng > 0 && r.fuel > 0 && r.rot > 30) return world.say(p, 'Спершу сядь або ввімкни зависання: X');
  const air = flying(B) && B.y - under(world, B) > 1.2; if (!r[doorOf(r, S.seat)]) { swing(world, r, S.seat); if (air) return world.say(p, 'Двері відчинено. Затисни E ще раз: вистрибнути'); } Object.assign(S, { go: 'out', gt: 0, fast: air, ax: outAt(S)[0], ay: 0, az: outAt(S)[1] });
}
function swing(world, r, seat) { const k = doorOf(r, seat), slide = k === 'doorL' || k === 'doorR'; r[k] = !r[k]; const D = FORM[r.kind].door, [x, z] = aim(r, (seat % 2 ? 1 : -1) * D[0], D[seat < 2 ? 1 : 2]); world.emit({ type: 'slide', x, y: r.y + 1.2, z, open: r[k], swing: !slide }); }
/** Пересісти. Від ручки відходять лише на землі або коли тримає автопілот. */
function shift(world, p, r, to, at = null) { const S = p.ride; if (S.seat === 0) Object.assign(r, part(S), { on: S.run }); delete r.crew[S.seat]; r.crew[to] = p.id; p.action = null; seatIn(world, p, r, to, at); world.say(p, !to ? 'Керування твоє' : to >= STAND ? 'Устав' : salonOf(r) && to < 4 && to > 1 ? 'Кулемет твій. ЛКМ: стріляти, R: нова стрічка' : 'Пересів'); }
/** Дії з кабіни: двигун, автопілот, місце. */
export function heliAct(world, p, a) {
  const S = p.ride, r = isHeli(S) && rideOf(world, p); if (!r || S.go) return; if (a.do === 'seat') { if (S.seat === 0 && flying(S) && !S.hover) return world.say(p, 'Спершу ввімкни зависання: X'); if (salonOf(r)) { const l = [0, 1, 2, 3, STAND], at = Math.min(4, S.seat); for (let i = 1; i < 5; i++) { const n = l[(at + i) % 5] === STAND ? spare(world, r) : l[(at + i) % 5]; if (n >= 0 && !taken(world, r, n)) return shift(world, p, r, n, salonOf(r).free); } return world.say(p, 'Вільних місць немає'); } if (hasHold(r)) { if (S.seat === 1 && !taken(world, r, 0)) return shift(world, p, r, 0); S.inn = true; dismount(world, p); return world.say(p, 'Устав. Щоб сісти, глянь на крісло й натисни E'); } for (let i = 1; i < 4; i++) { const n = (S.seat + i) % 4; if (!taken(world, r, n)) return shift(world, p, r, n); } return world.say(p, 'Вільних місць немає'); }
  if (a.do === 'ramp') return r.kind === 'gunship' ? S.seat === 0 && (flying(S) ? checkPods(world, p, r) : startPods(world, p)) : hasHold(r) && S.seat < 2 ? moveRamp(world, p, r) : undefined; if (S.seat !== 0) return; const click = () => world.emit({ type: 'click', player: p.id }), tellOn = (on, a1, a0) => { click(); world.say(p, on ? a1 : a0); };
  if (a.do === 'engine') { if (S.run) { if (flying(S)) return world.say(p, 'У повітрі двигун не глушать: спершу сядь'); S.run = false; return tellOn(false, '', 'Двигун заглушено'); } if (r.eng <= 0) return world.say(p, 'Двигун розбито: полагодь набором інструментів'); if (r.fuel <= 0) return world.say(p, 'Баки порожні: залий пальне з каністри'); S.run = true; world.emit({ type: 'spool', x: S.x, y: S.y + 2, z: S.z }); return world.say(p, 'Двигун розкручує гвинт, зачекай'); }
  if (a.do === 'stab') { S.stab = !S.stab; return tellOn(S.stab, 'Стабілізація ввімкнена', 'Стабілізація вимкнена: нахил тримаєш сам'); }
  if (!flying(S)) return world.say(p, 'Автопілот працює лише в повітрі');
  if (a.do === 'hover') { S.hover = !S.hover; if (S.hover) hoverAt(world, S); return tellOn(S.hover, 'Зависання: тримаю місце', 'Зависання вимкнено'); }
  if (a.do === 'alt') { S.alt = S.alt === null ? S.y + S.vy * 0.5 : null; return tellOn(S.alt !== null, `Тримаю висоту ${Math.round(S.y - Math.max(0, world.map.terrain.height(S.x, S.z)))} м`, 'Висоту більше не тримаю'); }
}

// ---------- ззовні ----------
/** На що в машині дивиться гравець: { kind: 'heli', ref, seat } або null. */
export function aimHeli(world, p, eye, dx, dy, dz) {
  for (const r of world.rides) {
    if (!isHeli(r)) continue; if (hasHold(r) && p.on && (p.on.uid === r.uid || world.vehicles.some((v) => v.uid === p.on.uid && v.lash?.uid === r.uid))) { const f = aimHold(world, p, r, eye, dx, dy, dz); if (f) return f; continue; } const wide = hasHold(r) ? 14 : 7; if (Math.abs(r.x - p.x) > wide || Math.abs(r.z - p.z) > wide || Math.abs(r.y - p.y) > 2.4) continue; const [X, Y0, Y1, Z0, Z9] = FORM[r.kind].box, Z1 = hasHold(r) && !lowered(r) ? Math.min(rampEnd(r), 6.4) : Z9; const [lx, lz] = into(r, p.x, p.z), s = Math.sin(r.yaw), c = Math.cos(r.yaw), ax = dx * c - dz * s, az = dx * s + dz * c, oy = eye - r.y; let t0 = 0, t1 = 2.6;
    for (const [o, d, lo, hi] of [[lx, ax, -X, X], [oy, dy, Y0, Y1], [lz, az, Z0, Z1]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t1 = -1; continue; } const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 > t1) continue;
    const z = lz + az * t0, left = lx < 0; if (hasHold(r) && z > FORM.hauler.split) return { kind: 'heli', ref: r, seat: -1, ramp: true }; if (hasHold(r) && z > HOLD.hatch[0] - 0.1) return { kind: 'heli', ref: r, seat: left ? 2 : 3, hatch: true }; return { kind: 'heli', ref: r, seat: (z > FORM[r.kind].split ? 2 : 0) + (left ? 0 : 1) };
  } return null;
}
const tools = (r) => r.hp < RIDES[r.kind].hp || r.eng < 100 || r.rot < 100, fills = (p, r) => { const c = p.gear.carry; return !!c && ITEMS[c.item].fluid === 'fuel' && r.hp > 0; };
/** Машина служби на базі (r.own): замкнена, ключ у чергового. Так просив власник про все, що стоїть на КПП і базах. */
export const sealed = (r) => !!r.own && r.hp > 0;
/** E по машині ззовні: пальне, ремонт, двері; затиснуте E садить. */
export function useHeli(world, p, f, hold) {
  const r = f.ref, K = RIDES[r.kind], c = p.gear.carry; if (sealed(r)) { world.emit({ type: 'clank', x: r.x, y: r.y + 1, z: r.z }); return world.say(p, 'Замкнено: машина служби бази'); }
  if (fills(p, r)) { const have = inside(c, 'fuel'), n = Math.min(have, K.tank - r.fuel); if (n < 0.05) return world.say(p, r.fuel > K.tank - 0.1 ? 'Баки повні' : 'Каністра порожня'); c.left = have - n < 0.05 ? 0 : have - n; if (!c.left && !ITEMS[c.item].refill) { p.gear.carry = null; world.tidy(p); } r.fuel = Math.round((r.fuel + n) * 10) / 10; world.emit({ type: 'use', player: p.id, kind: 'water' }); return world.say(p, `Залито ${n.toFixed(1)} л, у баках ${r.fuel.toFixed(0)} з ${K.tank}`); }
  if (r.hp <= 0) return world.say(p, 'Згоріла вщент, тут уже нічого лагодити');
  if (c?.item === 'toolbox' && tools(r) && !hold) { if (r.rpm > 0.1) return world.say(p, 'Спершу хай зупиниться гвинт'); r.hp = K.hp; r.eng = r.rot = 100; world.emit({ type: 'use', player: p.id, kind: 'service' }); return world.say(p, `${K.name}: двигун, гвинт і корпус полагоджено`); }
  if (f.ramp) return moveRamp(world, p, r); if (f.panel) return hold ? straps(world, p, r) : moveRamp(world, p, r); if (f.hatch) return useHatch(world, p, r, f, hold); if (f.inn) return boardHeli(world, p, r, f.seat);
  if (!hold) return swing(world, r, f.seat); if (!r[doorOf(r, f.seat)]) swing(world, r, f.seat); if (salonOf(r) && f.seat > 1) { const n = spare(world, r); return n < 0 ? world.say(p, 'У салоні тісно') : boardHeli(world, p, r, n, f.seat); } boardHeli(world, p, r, taken(world, r, f.seat) && !taken(world, r, f.seat ^ 1) ? f.seat ^ 1 : f.seat);
}
export const SPOTS = ['місце пілота', 'місце поруч із пілотом', 'заднє ліве місце', 'заднє праве місце'];
export function heliWord(p, f) {
  const r = f.ref, K = RIDES[r.kind]; if (r.hp <= 0) return 'Згорілий гелікоптер'; if (sealed(r)) return `Замкнено: ${K.name}</span><span class="sub">машина служби бази`; if (fills(p, r)) return `Залити пальне: ${r.fuel.toFixed(0)} з ${K.tank} л`; if (p.gear.carry?.item === 'toolbox' && tools(r)) return `Полагодити: двигун ${Math.round(r.eng)}%, гвинт ${Math.round(r.rot)}%, корпус ${Math.round(r.hp)}%`;
  if (f.ramp || f.panel) return `${r.ramp ? 'Підняти' : 'Опустити'} рампу${f.panel ? `</span><span class="sub">тримай <kbd>E</kbd>${r.tied ? 'зняти ремені з авто' : 'закріпити авто ременями'}` : ''}`; if (f.hatch) return `${r[DOOR[f.seat]] ? 'Засунути' : 'Відсунути'} двері${!f.inn ? '</span><span class="sub">тримай <kbd>E</kbd>зайти у відсік' : r.down ? '</span><span class="sub">тримай <kbd>E</kbd>вийти' : ''}`; if (f.inn) return `Сісти: ${f.seat < 2 ? SPOTS[f.seat] : 'лавка екіпажу'}`;
  const on = r[doorOf(r, f.seat)]; return `${f.seat < 2 && r.kind !== 'gunship' ? on ? 'Зачинити' : 'Відчинити' : on ? 'Засунути' : 'Відсунути'} двері</span><span class="sub">тримай <kbd>E</kbd>${salonOf(r) && f.seat > 1 ? 'зайти в салон' : `сісти: ${SPOTS[f.seat]}`}`;
}
/** Звідки вилетить куля пасажира: { at } або { at, wait: чому не можна }. Ззаду стріляють крізь відсунуті двері свого боку. */
export function heliPort(world, p, dx, dy, dz) {
  const r = rideOf(world, p), s = p.ride.seat, at = [p.x, p.y + RIDES[p.ride.kind].eye, p.z]; if (hasHold(r)) return { at, wait: 'Звідси не вистрілиш: встань і підійди до рампи' }; if (salonOf(r)) return doorPort(r, p, at, dx, dy, dz); if (!r || s < 2) return { at, wait: 'Звідси не вистрілиш: пересядь назад, клавіша Q' }; const side = s === 2 ? -1 : 1, lx = (dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw)) * side; if (lx < 0.3) return { at, wait: 'Цілься у двері свого боку' }; if (!r[side < 0 ? 'doorL' : 'doorR']) return { at, wait: 'Спершу відсунь двері: E' };
  const k = 0.75 / lx; return { at: [at[0] + dx * k, at[1] + dy * k, at[2] + dz * k] };
}
/** Не дає пішому пройти крізь кабіну. */
export function pushFromHeli(r, b, rad) {
  if (!isHeli(r)) return; if (hasHold(r)) return keepOff(r, b, rad); for (const [w, z0, z1, top] of FORM[r.kind].body) { if (b.y > r.y + top || b.y + 1.7 < r.y + (z0 > 2 ? 1.2 : 0.3)) continue; const [lx, lz] = into(r, b.x, b.z), m = -(z0 + z1) / 2, hx = w + rad, hz = (z1 - z0) / 2 + rad; if (Math.abs(lx) >= hx || Math.abs(lz + m) >= hz) continue; [b.x, b.z] = hx - Math.abs(lx) < hz - Math.abs(lz + m) ? aim(r, Math.sign(lx || 1) * hx, lz) : aim(r, lx, Math.sign(lz + m) * hz - m); }
}

/** Раз на крок світу, лише сервер: машини без пілота й майданчики. */
export function stepHelis(world, dt) {
  for (const r of world.rides) if (hasHold(r)) stepRamp(world, r, dt); else if (r.kind === 'gunship') stepArms(r, dt);
  for (const r of world.rides) { if (!isHeli(r) || taken(world, r, 0)) continue; if (r.down && !r.run && !(r.rpm > 0) && !(Math.abs(r.vx) + Math.abs(r.vz) > 0.05)) { r.on = false; continue; } const loose = !r.hover && !r.down; fly(world, r, r, IDLE, dt, loose); r.on = r.run; for (const k of ['x', 'y', 'z', 'pitch', 'lean', 'yaw', 'rpm']) r[k] = Math.round(r[k] * 1e4) / 1e4; }
  if ((world.padIn = (world.padIn ?? 0) - dt) > 0 || !world.map.zone) return; world.padIn = 2; const pads = (world.pads ??= {});
  const near = (q) => [...world.players.values()].some((p) => Math.abs(p.x - q[0]) < 380 && Math.abs(p.z - q[1]) < 380) && world.farFromPlayers(q[0], q[1], 12), R = world.rng, put = (kind, q, id) => {
    const o = makeRide(world, { kind, x: q[0], z: q[1], yaw: q[2] }); o.pad = id; o.fuel = Math.round(RIDES[kind].tank * R.range(0.2, 0.5)); o.hp = Math.round(R.range(60, 95)); o.eng = Math.round(R.range(45, 90)); o.rot = Math.round(R.range(60, 100)); world.rides.push(o); return o;
  }, gone = (r) => r?.dead !== undefined && world.time - r.dead > HELI.back && world.farFromPlayers(r.x, r.z, 150), drop = (r, id) => { world.rides.splice(world.rides.indexOf(r), 1); delete pads[id]; };
  HELI.pads.forEach((q, i) => { const r = world.rides.find((o) => o.pad === i); if (gone(r)) return drop(r, i); if (r || pads[i] || !near(q)) return; pads[i] = 1; put('heli', q, i); });
  // Машини служби на базах за периметром: цілі, заправлені й замкнені (own), завжди на своєму місці
  world.map.plan.structs.filter((s) => s.opt.craft).forEach((s, i) => { const id = `b${i}`, q = [s.x, s.z, -s.rot * Math.PI / 2], r = world.rides.find((o) => o.pad === id); if (gone(r)) return drop(r, id); if (r || ![...world.players.values()].some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 700) || !world.farFromPlayers(s.x, s.z, 7)) return; const o = put(s.opt.craft, q, id); Object.assign(o, { own: s.opt.own, tone: s.opt.tone, y: o.y + 0.1, fuel: Math.round(RIDES[s.opt.craft].tank * 0.9), hp: RIDES[s.opt.craft].hp, eng: 100, rot: 100 }); if (s.opt.craft === 'gunship') { o.beltL = o.beltR = GUNSHIP.belt; o.rockL = o.rockR = ROCKETS.pod; } });
  // «Хрущ» рідкісний: щоразу, як гравець підходить до військового майданчика, кидок раз на CARRIER.back годин; число в pads це час останнього кидка
  CARRIER.pads.forEach((q, i) => { const id = `c${i}`, r = world.rides.find((o) => o.pad === id); if (gone(r)) return drop(r, id); if (r || world.time - (pads[id] ?? -1e9) < CARRIER.back || !near(q)) return; pads[id] = world.time; if (world.rides.filter((o) => o.kind === 'carrier' && o.hp > 0).length > 1 || !R.chance(CARRIER.rare)) return; const o = put('carrier', q, id); o.beltL = R.int(0, 120); o.beltR = R.int(0, 120); });
  // «Рогач» один на всю Зону
  HAULER.pads.forEach((q, i) => { const id = `h${i}`, r = world.rides.find((o) => o.pad === id); if (gone(r)) return drop(r, id); if (r || world.time - (pads[id] ?? -1e9) < HAULER.back || !near(q)) return; pads[id] = world.time; if (world.rides.some((o) => o.kind === 'hauler' && o.hp > 0) || !R.chance(HAULER.rare)) return; const o = put('hauler', q, id); o.ramp = true; o.slope = 1; });
  // «Ґедзь» теж один на всю Зону, ракет у блоках лишилося кілька
  GUNSHIP.pads.forEach((q, i) => { const id = `g${i}`, r = world.rides.find((o) => o.pad === id); if (gone(r)) return drop(r, id); if (r || world.time - (pads[id] ?? -1e9) < GUNSHIP.back || !near(q)) return; pads[id] = world.time; if (world.rides.some((o) => o.kind === 'gunship' && !o.own && o.hp > 0) || !R.chance(GUNSHIP.rare)) return; const o = put('gunship', q, id); o.beltL = R.int(0, 90); o.beltR = R.int(0, 90); o.rockL = R.int(0, 4); o.rockR = R.int(0, 4); });
}
/** Завантажили гру посеред польоту: пілот лишається в кабіні, машина висить. */
export function keepAloft(world, p) { const r = rideOf(world, p); if (!isHeli(r) || !flying(p.ride) && !flying(r)) return false; if (p.ride.seat === 0) { Object.assign(r, part(p.ride)); const B = p.ride; if (B.run) hoverAt(world, B); } return true; }
/** Гравець від'єднався в повітрі: машина зависає, а його висаджує на землю під нею. */
export function partHeli(world, p) { if (p.on?.k === 'r') { const r = world.rides.find((q) => q.uid === p.on.uid); if (hasHold(r) && flying(r)) { p.on = null; p.y = world.map.terrain.floor(p.x, p.z, 1e4); p.vx = p.vy = p.vz = 0; p.grounded = true; return; } } const r = isHeli(p.ride) && rideOf(world, p), B = r && (p.ride.seat ? r : p.ride); if (!r || !flying(B)) return; if (!p.ride.seat && B.run) hoverAt(world, B); const x = p.x, z = p.z; dismount(world, p); p.x = x; p.z = z; p.y = world.map.terrain.floor(x, z, 1e4); p.vx = p.vy = p.vz = 0; p.grounded = true; }

// ---------- відсік «Рогача» ----------
/** Встає з крісла просто у відсік: далі це звичайний гравець на борту (p.on). */
function standIn(p, r, seat) { const [x, , z] = PLACES.hauler[seat] ?? [0, 0, -5]; placeOn(p, r, Math.sign(x) * (seat < 2 ? 0.35 : 0.5), seat < 2 ? HOLD.nose + 0.4 : z); }
/** Ставить гравця на підлогу відсіку. */
export function placeOn(p, r, x, z) { p.on = { k: 'r', uid: r.uid, x, z, h: HOLD.floor }; [p.x, p.y, p.z] = outOf(r, x, HOLD.floor, z); p.vx = p.vy = p.vz = 0; p.flung = 0; p.landing = 0; p.grounded = true; }
/** Бокові двері відсіку: коротко відсунути чи засунути, затиснуто зайти або вийти. Крізь відчинені й просто ходять. */
function useHatch(world, p, r, f, hold) {
  const k = DOOR[f.seat], s = f.seat % 2 ? 1 : -1, z = mid(HOLD.hatch); if (!hold || (f.inn && !r.down)) return swing(world, r, f.seat); if (!r[k]) swing(world, r, f.seat); if (!f.inn) return placeOn(p, r, s * 0.9, z);
  const [x, , q] = outOf(r, s * (HOLD.out + HOLD.stair + 0.3), 0, z); p.on = null; p.x = x; p.z = q; p.y = world.map.terrain.floor(x, q, r.y + 0.5); p.vx = p.vy = p.vz = 0; p.flung = 0; p.grounded = true;
}
/** Чи стоїть авто у відсіку (хоч би середина). */
export function inBay(r, v) { const [x, y, z] = toHull(r, v.x, v.y, v.z); return Math.abs(x) < HOLD.wall && z > HOLD.z0 && z < HOLD.z1 && Math.abs(y - HOLD.floor) < 0.7; }
/** Вийшов з авто у відсіку: стає поруч із ним, де є місце, інакше до лавок екіпажу. side: з якого боку його двері. */
export function stepOut(p, v, r, side, mid) {
  const V = VEHICLES[v.type], a = v.yaw - r.yaw, s = Math.sin(a), c = Math.cos(a), [cx, , cz] = toHull(r, v.x, v.y, v.z), w = V.wid / 2 + 0.38, l = V.len / 2 + 0.4;
  for (const [x, z] of [[side * w, mid], [-side * w, mid], [0, l], [0, -l]]) { const X = cx + x * c + z * s, Z = cz - x * s + z * c; if (Math.abs(X) > HOLD.wall - 0.25 || Z < HOLD.nose + 0.4 || Z > HOLD.z1 - 0.3) continue; return placeOn(p, r, X, Z); } placeOn(p, r, 0, HOLD.z0 - 0.7);
}
/** Рампу вниз або вгору. Ременів вона не чіпає: закріплюють лише руками (так просив власник). */
function moveRamp(world, p, r) {
  if (r.hp <= 0) return; if (r.ramp) { const { half } = cargoOf(world, r); if (half) return world.say(p, 'На рампі стоїть авто: заженіть його всередину або виженіть'); } r.ramp = !r.ramp; const [x, y, z] = outOf(r, 0, 1.2, HOLD.z1); world.emit({ type: 'ramp', x, y, z, open: r.ramp }); world.noise(x, z, 26, p); world.say(p, r.ramp ? 'Рампа опускається' : 'Рампа піднімається');
}
/** Щит у відсіку: зняти ремені з усіх авто або закріпити всі. */
function straps(world, p, r) {
  const { aboard, half } = cargoOf(world, r), held = aboard.filter((v) => v.lash && !v.lash.free); if (!aboard.length) return world.say(p, half ? 'Авто має стояти у відсіку повністю' : 'У відсіку немає авто');
  if (held.length) { for (const v of held) { const no = looseTrouble(world, v); if (no) return world.say(p, no); unlash(world, v); } return world.say(p, 'Ремені знято'); } for (const v of aboard) { const no = lash(world, r, v); if (no) return world.say(p, no); } world.say(p, 'Авто закріплено ременями');
}
/** Водій рушає в закріпленому авто: на землі з опущеною рампою ремені знімаються самі, інакше нагадує про щит. */
export function wake(world, p, v) { if (v.lash?.k !== 'r' || !(p.input.mz > 0) || world.replica) return; const r = world.rides.find((q) => q.uid === v.lash.uid); if (!r || (r.down && lowered(r))) { unlash(world, v); return world.say(p, 'Ремені знято, можна їхати'); } if (!(p.lashSaid > world.ticks)) { p.lashSaid = world.ticks + 180; world.say(p, 'Авто закріплено: зніми ремені на щиті у відсіку'); } }
function stepRamp(world, r, dt) {
  const to = r.ramp ? 1 : 0; if (r.slope !== to) r.slope = Math.round(clamp(r.slope + Math.sign(to - r.slope) * dt / HAULER.ramp, 0, 1) * 1e4) / 1e4;
  if ((r.massIn = (r.massIn ?? 0) - dt) < 0) { r.massIn = 0.4; let m = 0, tied = false; for (const v of world.vehicles) if (v.lash?.k === 'r' && v.lash.uid === r.uid) { m += VEHICLES[v.type].mass; tied ||= !v.lash.free; } r.load = m; r.tied = tied; }
}
/** Той, хто стоїть у відсіку, дивиться на крісло, лавку чи щит рампи. */
function aimHold(world, p, r, eye, dx, dy, dz) {
  const E = toHull(r, p.x, p.y, p.z), d = turned(r, dx, dy, dz); E[1] += eye - p.y; let best = null, score = 0.88;
  const look = (x, y, z, o, k = 0) => { const v = [x - E[0], y - E[1], z - E[2]], n = Math.hypot(...v); if (n > 2.5) return; const q = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / n - k; if (q > score) { score = q; best = { kind: 'heli', ref: r, seat: -1, ...o }; } };
  PLACES.hauler.forEach(([x, y, z], i) => { if (!taken(world, r, i)) look(x, y + 0.6, z, { seat: i, inn: true }); }); look(...[HOLD.panel[0], HOLD.panel[1] + HOLD.floor, HOLD.panel[2]], { panel: true }); for (const s of [-1, 1]) look(s * 1.85, 1.95, mid(HOLD.hatch), { seat: s < 0 ? 2 : 3, hatch: true, inn: true }); return best;
}
/** Постріл того, хто стоїть у відсіку: крізь отвір опущеної рампи або відчинені бокові двері. Повертає, чому не можна, або null. */
export function holdShot(world, p, dx, dy, dz) { const r = p.on?.k === 'r' && world.rides.find((q) => q.uid === p.on.uid); if (!hasHold(r)) return null; const o = toHull(r, p.x, p.y, p.z); o[1] += eyeH(p); const d = turned(r, dx, dy, dz); return throughRamp(r, o, d) === null && throughDoor(r, o, d) === null ? 'Стріляти звідси можна лише крізь відчинені двері чи опущену рампу' : null; }
const eyeH = (p) => (p.crouched ? 1.05 : 1.62);

// ---------- салон, яким ходять: «Хрущ» і «Ґедзь» (міри в salon.js) ----------
/** Місця від STAND це ті, хто стоїть чи ходить: де саме, каже p.ride.wx, wz. */
export { STAND };
const spare = (world, r) => { for (let i = STAND; i < STAND + 8; i++) if (!taken(world, r, i)) return i; return -1; };
const open = (r, side) => !!r[side < 0 ? 'doorL' : 'doorR'];
/** Іде салоном. true: вийшов крізь двері. Виконується і в гравця онлайн. */
function stroll(world, p, I, dt, S, r) {
  const Q = SALON[r.kind], a = p.yaw - r.yaw, s = Math.sin(a), c = Math.cos(a), l = Math.hypot(I.mx, I.mz) || 1, v = (I.crouch ? 1 : 1.9) * Math.min(1, l), dx = (I.mx * c - I.mz * s) / l * v, dz = (-I.mx * s - I.mz * c) / l * v, x = S.wx + dx * dt, z = S.wz + dz * dt, side = x < 0 ? -1 : 1;
  const w = Q.wide(z), [e0, e1] = Q.exit[side], gap = Math.abs(x) > w && z > e0 && z < e1 && open(r, side), high = flying(r) && r.y - under(world, r) > 1.2; S.edge = gap && high; p.pace = l > 0.1 && (I.mx || I.mz) ? v : 0;
  if (gap && (!high || I.jump) && dx * side > 0.3) { S.fast = high; if (!world.replica) { dismount(world, p); return true; } } S.wz = clamp(z, Q.z0, Q.z1); const f = Q.wide(S.wz); S.wx = clamp(x, -f, f); return false;
}
/** На що в салоні дивиться той, хто стоїть: { seat } або { door: бік }, або null. */
export function aimCabin(world, p, r) {
  const S = p.ride, L = SALON[r.kind].look, a = p.yaw - r.yaw, cp = Math.cos(p.pitch), d = [-Math.sin(a) * cp, Math.sin(p.pitch), -Math.cos(a) * cp], E = [S.wx, 0.5 + RIDES[r.kind].eye, S.wz]; let best = null, score = 0.8;
  const look = (x, y, z, o, k = 0) => { const v = [x - E[0], y - E[1], z - E[2]], n = Math.hypot(...v); if (n > 2.7) return; const q = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / n - k; if (q > score) { score = q; best = o; } };
  PLACES[r.kind].forEach(([x, , z], i) => { if (!taken(world, r, i)) { if (i === 2 || i === 3) look(Math.sign(x) * L.gun[0], L.gun[1], z, { seat: i }); else look(x, i < 2 ? L.pilot : L.seat, z, { seat: i }); } }); for (const q of [-1, 1]) look(q * L.door[0], L.door[1], L.door[2][q], { door: q }, 0.01); return best;
}
/** Підказка для E у салоні: [коротко, затиснуто]. */
export function cabinWord(world, p, r) {
  const S = p.ride; if (S.seat >= 4 && S.seat < STAND) return ['встати']; const shut = (q) => (open(r, q) ? 'зачинити двері' : 'відчинити двері'); if (S.seat < STAND) return [shut(S.seat === 2 ? -1 : 1), 'відійти від кулемета'];
  const f = aimCabin(world, p, r); if (!f) return null; if (f.door) return [shut(f.door), open(r, f.door) ? (flying(r) ? 'вистрибнути' : 'вийти') : null]; return [f.seat === 0 ? 'сісти за кермо' : f.seat === 1 ? 'сісти поруч із пілотом' : f.seat < 4 ? 'стати до кулемета' : 'сісти'];
}
function cabinKey(world, p, r, S, hold) {
  const rise = () => { const n = spare(world, r), Q = SALON[r.kind], [x, , z] = PLACES[r.kind][S.seat], wz = clamp(z, Q.z0 + 0.1, Q.z1 - 0.1), w = Math.min(0.6, Q.wide(wz)); if (n < 0) return world.say(p, 'У проході тісно'); shift(world, p, r, n, [clamp(x, -w, w), wz]); };
  if (S.seat < STAND) return S.seat < 4 && !hold ? swing(world, r, S.seat) : rise(); const f = aimCabin(world, p, r); if (!f) return;
  if (f.seat !== undefined) return shift(world, p, r, f.seat); if (!hold || !open(r, f.door)) return swing(world, r, f.door < 0 ? 2 : 3); const [ax, az] = [f.door * FORM[r.kind].out, mid(SALON[r.kind].exit[f.door])]; Object.assign(S, { wx: f.door * SALON[r.kind].step[0], wz: az, go: 'out', gt: 0, fast: flying(r), ax, ay: 0, az });
}
/** Звідки вилетить куля з власної зброї: лише крізь відчинені двері, не з кабіни. */
function doorPort(r, p, at, dx, dy, dz) {
  const s = p.ride.seat; if (s < 2) return { at, wait: 'Звідси не вистрілиш: перейди в салон, клавіша Q' }; const { sill, gate } = SALON[r.kind], [x, y, z] = placeIn(r.kind, s, p.ride), c = Math.cos(r.yaw), n = Math.sin(r.yaw), lx = dx * c - dz * n, lz = dx * n + dz * c, side = lx < 0 ? -1 : 1, t = (sill[0] * side - x) / (lx || 1e-6), Y = y + RIDES[r.kind].eye + dy * t, Z = z + lz * t;
  if (Z < gate[0] || Z > gate[1] || Y < sill[1] || Y > sill[2] || t > 6) return { at, wait: 'Цілься у відчинені двері' }; if (!open(r, side)) return { at, wait: 'Спершу відсунь двері' }; return { at: outOf(r, side * (sill[0] + 0.1), Y, Z) };
}

// ---------- бортові кулемети ----------
/** Гравець стоїть біля кулемета: -1 лівий, 1 правий, 0 ні. */
export const mounted = (p) => (salonOf(p.ride) && !p.ride.go ? (p.ride.seat === 2 ? -1 : p.ride.seat === 3 ? 1 : 0) : 0);
/** Куди повернуто кулемет відносно борту [убік, угору], уже в межах турелі. */
export function swivel(r, side, yaw, pitch) { const G = CARRIER.gun, a = yaw - r.yaw + side * Math.PI / 2, off = Math.atan2(Math.sin(a), Math.cos(a)); return [clamp(off, -G.arc, G.arc), clamp(pitch, -G.down, G.up), off]; }
const beltOf = (side) => (side < 0 ? 'beltL' : 'beltR');
/** Турелі «Ґедзя»: відчинилися двері, і кулемет піднімається й висувається в проріз (armL, armR: 0 схований, 1 назовні), зачинилися, і ховається вниз. */
function stepArms(r, dt) { for (const [k, d] of [['armL', 'doorL'], ['armR', 'doorR']]) { const to = r[d] && r.hp > 0 ? 1 : 0, was = r[k] ?? 0; if (was !== to) r[k] = Math.round(clamp(was + Math.sign(to - was) * dt / SALON.gunship.arms, 0, 1) * 1e4) / 1e4; } }
/** Чи висунуто кулемет цього борту: у «Хруща» він стоїть там завжди. */
export const armed = (r, side) => r.kind !== 'gunship' || (r[side < 0 ? 'armL' : 'armR'] ?? 0) >= 1;
/** Стрільба з борту. Кличе stepWeapon замість власної зброї гравця. */
export function stepMount(world, p, dt) {
  const side = mounted(p), S = p.ride, r = rideOf(world, p), G = CARRIER.gun, I = p.input, fresh = I.fire && !p.trigger, k = beltOf(side); p.trigger = I.fire; if (!r) return; S.hot = Math.max(0, (S.hot ?? 0) - (I.fire && !S.boil ? 0 : G.cool * dt)); if (S.boil && S.hot < 0.45) S.boil = false; if (!I.fire || p.cool > 0 || p.action) return;
  const no = !open(r, side) ? 'Спершу відсунь двері: E' : !armed(r, side) ? 'Кулемет ще висувається' : Math.abs(swivel(r, side, p.yaw, p.pitch)[2]) > G.arc + 0.25 ? 'Кулемет туди не дістає' : S.boil ? 'Ствол розжарився, дай охолонути' : null; if (no) { if (fresh) world.say(p, no); return; }
  if (!(r[k] > 0)) { if (fresh) world.emit({ type: 'empty', player: p.id }); if (fresh || trunkCount([r.cargo], isRound)) startBelt(world, p); return; } if (!p.cheat?.ammo) r[k]--; p.cool = G.rate; S.hot += G.hot; if (S.hot >= 1) { S.boil = true; world.say(p, 'Ствол розжарився, дай охолонути'); }
  const def = { ...ITEMS.pkm.gun, spread: G.spread }, [a, b] = swivel(r, side, p.yaw, p.pitch), yaw = r.yaw - side * Math.PI / 2 + a, q = world.rng.range(0, 6.283), w = Math.sqrt(world.rng.next()) * (G.spread + Math.min(0.6, Math.abs(r.w ?? 0) * 0.5)) * Math.PI / 180, Y = yaw + Math.cos(q) * w, T = b + Math.sin(q) * w, c = Math.cos(T), d = [-Math.sin(Y) * c, Math.sin(T), -Math.cos(Y) * c], { gun, long } = SALON[r.kind], o = outOf(r, ...gun[side]), m = o.map((v, i) => v + d[i] * long);
  world.through = []; const h = world.trace(p, ...m, ...d, def); world.emit({ type: 'shot', player: p.id, item: 'pkm', mount: side, kick: 0.55, quiet: false, x: m[0], y: m[1], z: m[2], hits: [h, ...world.through] }); world.noise(r.x, r.z, def.noise, p);
}
const isRound = (i) => i.item === 'ammo762';
/** Нова стрічка: набої 7,62×54 з багажника машини (і зі скринь у ньому), тоді з речей. Порожня міняється сама, доки в багажнику є набої. */
export function startBelt(world, p) { const r = rideOf(world, p), k = beltOf(mounted(p)); if (!r || p.action) return; if (r[k] >= CARRIER.belt) return world.say(p, 'Стрічка повна'); if (!countItem(p, 'ammo762') && !trunkCount([r.cargo], isRound)) return world.say(p, 'Потрібні набої 7,62×54: у багажнику або з собою'); p.action = { type: 'belt', t: 0, dur: CARRIER.gun.load }; world.emit({ type: 'reload', player: p.id, dur: CARRIER.gun.load }); }
export function finishBelt(world, p) { const r = rideOf(world, p), side = mounted(p), k = beltOf(side); if (!r || !side) return; r[k] += trunkTake([r.cargo], isRound, CARRIER.belt - r[k]);
  if (r[k] < CARRIER.belt) r[k] += world.spend(p, 'ammo762', CARRIER.belt - r[k]); world.tidy(p); world.say(p, r[k] >= CARRIER.belt ? 'Стрічка повна' : 'Стрічку подовжено'); }
/** B біля кулемета: скільки лишилося, на око. */
export function checkBelt(world, p) { const r = rideOf(world, p), n = (r?.[beltOf(mounted(p))] ?? 0) / CARRIER.belt; world.say(p, !n ? 'Стрічка порожня' : n < 0.2 ? 'Стрічка майже скінчилася' : n < 0.45 ? 'Лишилося менше половини стрічки' : n < 0.8 ? 'Понад половина стрічки' : 'Стрічка майже повна'); }
