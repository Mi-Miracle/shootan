import { clamp } from './rng.js';
import { HELI, SEATS } from './config.js';
import { ITEMS } from './items.js';
import { inside } from './fluids.js';
import { explode, pourFire } from './blasts.js';
import { burden, bulky } from './inventory.js';
import { pushFromCar } from './vehicles.js';
import { PLACES, RIDES, dismount, makeRide, placeAt, rideOf } from './rides.js';

/*
 * Гелікоптер «Бабка». Засіб із rides.js (kind heli, прапорець air): стоїть у world.rides, пілот це місце 0.
 * Стан польоту B: x, y, z, vx, vy, vz, yaw, w, pitch (ніс угору +), lean (крен ліворуч +), rpm оберти гвинта 0..1, run двигун, stab стабілізація, hover (hx, hz) зависання, alt висота, яку тримає, або null, down стоїть на полозках.
 * Поки пілот летить, B лежить у p.ride, тож його екран рахує політ сам (fly без випадкового); встав, і B переходить у саму машину, її веде stepHelis.
 * Шкода: r.hp корпус, r.eng двигун, r.rot гвинт (0..100). Без двигуна гвинт крутить потік знизу: падаєш керовано, а Пробіл біля самої землі гасить удар.
 */
const G = 9.81, IDLE = { mx: 0, mz: 0, lean: 0, jump: false, sink: false };
const STATE = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'w', 'pitch', 'lean', 'rpm', 'run', 'stab', 'hover', 'hx', 'hz', 'alt', 'down', 'clock'];
const part = (from) => Object.fromEntries(STATE.map((k) => [k, from[k]]));
/** Двері за місцем: передні на завісах, задні відсувні. */
export const DOOR = ['frontL', 'frontR', 'doorL', 'doorR'];
const ease = (a, b, k) => a + (b - a) * Math.min(1, k);
/** Точки полозків [вбік, назад], за якими шукаємо землю, і кола кабіни й хвоста [назад, радіус, знизу, згори]. */
const FEET = [[0, 0], [0.9, -1.3], [-0.9, -1.3], [0.9, 1.1], [-0.9, 1.1]], HULL = [[-1.4, 0.95, 0.35, 2.3], [-0.4, 1, 0.35, 2.5], [0.6, 1, 0.35, 2.7], [2.8, 0.35, 1.4, 2.1], [5.2, 0.4, 1, 3]];
export const isHeli = (r) => r?.kind === 'heli';
export const fresh = () => ({ eng: 100, rot: 100, rpm: 0, run: false, stab: true, hover: false, alt: null, down: true, vx: 0, vy: 0, vz: 0, w: 0, pitch: 0, lean: 0, clock: 0 });
export const flying = (B) => !!B && !B.down;
const aim = (o, x, z) => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw); return [o.x + x * c + z * s, o.z - x * s + z * c]; };
const into = (o, x, z) => { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.yaw), c = Math.cos(o.yaw); return [dx * c - dz * s, dx * s + dz * c]; };

/** Висота опори під полозками: земля, дах, міст. */
export function under(world, B) {
  const T = world.map.terrain; let y = -1e9; for (const [a, b] of FEET) { const [x, z] = aim(B, a, b); y = Math.max(y, T.floor(x, z, B.y + 0.5)); }
  for (const c of world.map.col.near(B.x, B.z, 1.3)) if (c.maxY <= B.y + 0.5 && c.maxY > y && (c.cyl ? Math.hypot(c.x - B.x, c.z - B.z) < c.r + 0.9 : B.x > c.minX - 0.9 && B.x < c.maxX + 0.9 && B.z > c.minZ - 0.9 && B.z < c.maxZ + 0.9)) y = c.maxY;
  return y;
}
/** Вітер [x, z], м/с: повільно міняє напрям. */
export function windAt(world) { const v = (world.weather?.wind ?? 0) ** 1.5 * HELI.wind, a = world.time * 0.7; return [Math.cos(a) * v, Math.sin(a) * v]; }

/** Один крок польоту. B стан, r сама машина, I ввід пілота, loose: ніхто не керує. Виконується і на екрані гравця онлайн: без випадкового, шкоду рахує лише сервер. */
export function fly(world, B, r, I, dt, loose = false) {
  const H = HELI, live = !world.replica, sn = Math.sin(B.yaw), cs = Math.cos(B.yaw), vf = -(B.vx * sn + B.vz * cs), vs = B.vx * cs - B.vz * sn, ground = under(world, B), hgt = B.y - ground, speed = Math.hypot(B.vx, B.vz);
  B.clock = (B.clock ?? 0) + dt; if (B.run && (r.fuel <= 0 || r.eng <= 0)) B.run = false; const power = B.run, full = B.rpm > 0.93;
  if (I.mz || I.lean) B.hover = false; const mz = loose ? 0 : I.mz, up = I.jump && !loose, dn = I.sink && !loose, stab = B.stab && !loose;

  // Оберти: двигун розкручує поволі, без нього гвинт крутить лише зустрічний потік
  const wantColl = up ? 1 : dn ? 0 : 0.5; if (power) B.rpm = Math.min(1, B.rpm + dt / H.warm); else B.rpm = clamp(B.rpm + (B.down ? -0.14 : Math.max(0, -B.vy) * 0.03 - 0.1 - wantColl * wantColl * 0.42) * dt, 0, 1);

  // Підйомна сила: power тримає бажану швидкість підйому, інакше важіль просто вгорі чи внизу
  const tip = Math.max(0.5, Math.cos(B.pitch) * Math.cos(B.lean)), thin = 1 - clamp((B.y - H.ceil[0]) / (H.ceil[1] - H.ceil[0]), 0, 1) * 0.5, most = 1.5 * (0.5 + 0.5 * clamp(r.eng / 70, 0, 1)) * thin; let coll;
  if (!power) coll = up ? 1.45 : dn ? 0.1 : loose ? 0.25 : 0.34;
  else if (B.down && !up) coll = 0.25;
  else if (B.down && !full) coll = 0.5;
  else {
    let want = null; if (up) want = H.up; else if (dn) want = stab ? -clamp(hgt * 0.55, 0.9, H.fall) : -H.fall; else if (B.alt !== null) want = clamp((B.alt - B.y) * 0.9, -4, 4); else if (stab) want = 0;
    if ((up || dn) && B.alt !== null) B.alt = B.y + B.vy * 0.5; coll = want === null ? 1 - B.vy * 0.03 : (1 + (want - B.vy) * 0.2) / tip; if (loose) coll = 0.55;
  }
  coll = clamp(coll, 0.1, Math.max(0.1, most)); B.coll = coll; const grip = r.rot > 0 ? 0.55 + 0.45 * clamp(r.rot / 60, 0, 1) : 0, lift = G * B.rpm * B.rpm * coll * grip;

  // Нахил і поворот
  const [wx, wz] = windAt(world), rf = -((B.vx - wx) * sn + (B.vz - wz) * cs), rs = (B.vx - wx) * cs - (B.vz - wz) * sn, df = rf * (0.02 + Math.abs(rf) * 0.0011), ds = rs * (0.08 + Math.abs(rs) * 0.006);
  if (B.down) { const e = 1, h = (a, b) => world.map.terrain.floor(...[aim(B, a, b)].flatMap(([x, z]) => [x, z]), B.y + 0.5), flat = Math.abs(world.map.terrain.floor(B.x, B.z, B.y + 0.5) - B.y) < 0.35; B.w = 0; B.pitch = ease(B.pitch, flat ? Math.atan2(h(0, -e) - h(0, e), 2 * e) : 0, dt * 7); B.lean = ease(B.lean, flat ? Math.atan2(h(e, 0) - h(-e, 0), 2 * e) : 0, dt * 7); }
  else {
    const turn = -I.mx * Math.min(H.turn, 10 / (Math.abs(vf) + 0.1) + 0.08) * (loose ? 0 : 1); B.w = ease(B.w, loose ? 1.5 : turn, dt * (loose ? 0.5 : 3)); const bank = clamp(Math.atan(B.w * vf / G), -0.75, 0.75); let p, l;
    if (B.hover) { // автопілот повертає на точку й гасить вітер
      const ex = B.hx - B.x, ez = B.hz - B.z, k = Math.min(0.5, 6 / (Math.hypot(ex, ez) || 1)), ax = (ex * k - B.vx) * 0.9, az = (ez * k - B.vz) * 0.9; p = -Math.atan((-(ax * sn + az * cs) + df) / G); l = -Math.atan((ax * cs - az * sn + ds) / G); p = clamp(p, -0.3, 0.3); l = clamp(l, -0.3, 0.3); B.pitch = ease(B.pitch, p, dt * 3.4); B.lean = ease(B.lean, l, dt * 3.4);
    } else if (stab) {
      const near = dn && hgt < 9; p = -mz * (mz > 0 ? H.tilt : H.brake) * (near ? 0.45 : 1); if (!mz && (speed < 14 || near)) p = clamp(vf * 0.045, -0.24, 0.24); l = bank - (I.lean || 0) * 0.36 + clamp(vs * 0.05, -0.25, 0.25) * (1 - Math.abs(I.lean || 0)); B.pitch = ease(B.pitch, p, dt * 2.6); B.lean = ease(B.lean, l, dt * 2.8);
    } else { // без стабілізації нахил лишається, як його залишили, а пориви хитають машину
      const gust = (world.weather?.wind ?? 0) * 0.16 + 0.02 + clamp(1 - r.rot / 50, 0, 1) * 0.3; B.pitch += (-mz * 0.85 - B.pitch * 0.12 + Math.sin(B.clock * 1.3) * gust - (loose ? 0.25 : 0)) * dt; B.lean += (-(I.lean || 0) * 0.8 + (bank - B.lean) * (Math.abs(B.w) > 0.1 ? 1.6 : 0.15) + Math.sin(B.clock * 0.9 + 2) * gust + (loose ? 0.3 : 0)) * dt;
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
  if (B.y <= floor + (B.down ? 0.12 : 0) && B.vy <= 0.01) { const was = B.down; B.y = floor; B.vy = 0; B.down = true; if (!was) { B.hover = false; B.alt = null; if (live) land(world, B, r, hit, speed); } }
  else if (B.y > floor + 0.02) B.down = false;
  if (live && B.y < -0.9 && T.height(B.x, B.z) < -0.6 && r.eng > 0) { B.run = false; r.eng = 0; world.emit({ type: 'splash', x: B.x, y: 0, z: B.z }); tell(world, r, 'Машина тоне! Двигун залило'); }
  B.v = Math.round(-(B.vx * Math.sin(B.yaw) + B.vz * Math.cos(B.yaw)) * 50) / 50;
  if (!live) return; if (B.run) r.fuel = Math.max(0, r.fuel - H.burn * (0.4 + 0.6 * coll) * dt); if (B.run && !r.fuel) { B.run = false; tell(world, r, 'Пальне скінчилося! Тримай Ctrl, а біля землі Пробіл'); }
  if ((r.noiseIn = (r.noiseIn ?? 0) - dt) < 0) { r.noiseIn = 0.7; if (B.rpm > 0.3) world.noise(B.x, B.z, H.noise * B.rpm * clamp(1.2 - hgt / 260, 0.25, 1), { id: null, x: B.x, z: B.z }); }
}
const crewOf = (world, r) => Object.values(r.crew).map((id) => world.players.get(id)).filter((q) => q?.ride?.uid === r.uid);
const tell = (world, r, text) => { for (const q of crewOf(world, r)) world.say(q, text); };

/** Стіни, стовбури, щогли: кабіна й хвіст відскакують, гвинт об них ламається. */
function bump(world, B, r, dt) {
  const H = HELI, mast = B.y + 2.85; let blade = null;
  for (const c of world.map.col.near(B.x, B.z, 6.2)) {
    const gap = (x, z) => { const px = c.cyl ? c.x : clamp(x, c.minX, c.maxX), pz = c.cyl ? c.z : clamp(z, c.minZ, c.maxZ), dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); return [d - (c.cyl ? c.r : 0), dx / (d || 1), dz / (d || 1)]; };
    if (B.rpm > 0.25 && !B.down && c.maxY > mast - 0.1 && c.minY < mast + 0.15) { const g = gap(B.x, B.z); if (g[0] < H.rotor) blade = g; }
    for (const [z, rad, y0, y1] of HULL) { if (c.maxY <= B.y + y0 + 0.15 || c.minY >= B.y + y1) continue; const [x, zz] = aim(B, 0, z), g = gap(x, zz); if (g[0] < rad) knock(world, B, r, g[1], g[2], rad - g[0], c.mat); }
  }
  for (const v of world.vehicles) if (Math.abs(v.x - B.x) < 5 && Math.abs(v.z - B.z) < 5) { const b = { x: B.x, y: B.y, z: B.z }; if (pushFromCar(v, b, 1)) { const dx = b.x - B.x, dz = b.z - B.z, d = Math.hypot(dx, dz) || 1; knock(world, B, r, dx / d, dz / d, d, 'metal'); } }
  if (!blade) return; B.vx += blade[1] * 9 * dt; B.vz += blade[2] * 9 * dt; if (world.replica) return;
  harm(world, B, r, 'rot', 55 * dt); harm(world, B, r, 'hp', 6 * dt); if ((r.strikeIn = (r.strikeIn ?? 0) - dt) < 0) { r.strikeIn = 0.22; world.emit({ type: 'crash', x: B.x - blade[1] * H.rotor, y: mast, z: B.z - blade[2] * H.rotor, hit: 6, mat: 'metal' }); }
}
function knock(world, B, r, nx, nz, deep, mat) {
  B.x += nx * deep; B.z += nz * deep; const into = -(B.vx * nx + B.vz * nz); if (into <= 0) return; B.vx += nx * into * 1.25; B.vz += nz * into * 1.25; if (into < 1.5 || world.replica) return;
  world.emit({ type: 'crash', x: B.x - nx, y: B.y + 1.2, z: B.z - nz, hit: into, mat: mat ?? 'metal' }); harm(world, B, r, 'hp', (into - 1) * 6); harm(world, B, r, 'eng', (into - 3) * 4); hurtCrew(world, r, (into - 6) * 5); if (r.hp <= 0) wreck(world, B, r);
}
function harm(world, B, r, k, n) { if (n <= 0 || r.hp <= 0 && k === 'hp') return; const was = r[k]; r[k] = Math.max(0, was - n); if (k === 'eng' && was > 0 && !r.eng) tell(world, r, 'Двигун став! Тримай Ctrl, а біля землі Пробіл'); if (k === 'rot' && was >= 40 && r.rot < 40) tell(world, r, 'Гвинт побито: сідай негайно'); }
function hurtCrew(world, r, n) { if (n > 0) for (const q of crewOf(world, r)) world.hurt(q, n * (q.gear.head ? 0.8 : 1), 'crash', n > 30); }
/** Торкнувся землі: м'яко, жорстко чи вщент. */
function land(world, B, r, fall, speed) {
  const tilt = Math.max(Math.abs(B.pitch), Math.abs(B.lean)), hit = fall + Math.max(0, tilt - 0.4) * 9 + Math.max(0, speed - 9) * 0.45; if (fall > 0.3) world.emit({ type: 'skids', x: B.x, y: B.y, z: B.z, k: Math.min(1, hit / 6) }); if (hit < HELI.soft) return;
  world.emit({ type: 'crash', x: B.x, y: B.y + 0.3, z: B.z, hit, mat: 'metal' }); world.noise(B.x, B.z, 40 + hit * 4, null); harm(world, B, r, 'hp', (hit - HELI.soft) * 10); harm(world, B, r, 'eng', (hit - 5) * 9); harm(world, B, r, 'rot', (hit - 5) * 8); hurtCrew(world, r, (hit - 5) * 9); if (r.hp <= 0) return wreck(world, B, r); tell(world, r, hit < 5 ? 'Жорстка посадка' : 'Удар об землю: машину побито');
}
/** Розбито вщент: вибух, вогонь, уламок. Через HELI.back годин на своєму майданчику з'явиться інша. */
function wreck(world, B, r) {
  const { x, y, z } = B; r.hp = r.eng = r.rot = 0; r.fuel = 0; r.dead = world.time; Object.assign(B, { run: false, hover: false, alt: null, rpm: 0, vx: 0, vz: 0 }); for (const q of crewOf(world, r)) { dismount(world, q); world.hurt(q, HELI.boom, 'crash', true); }
  Object.assign(r, { ...part(B), rpm: 0 }); explode(world, x, y + 1, z, { dmg: 150, r: 9, noise: 220, car: 90 }, null, 'heli'); pourFire(world, x, y, z, null); pourFire(world, x + 1.2, y, z + 1.6, null);
}
/** Куля влучила в машину. top: влучила вище кабіни. */
export function shootHeli(world, r, dmg, top) { if (r.hp <= 0) return; const B = world.players.get(r.crew[0])?.ride ?? r; harm(world, B, r, top ? 'rot' : 'eng', dmg * 0.16); r.hp = Math.max(4, r.hp - dmg * 0.07); }
/** Вибух поруч: сильний добиває. */
export function blastHeli(world, r, n) { const B = world.players.get(r.crew[0])?.ride ?? r; harm(world, B, r, 'rot', n * 0.5); harm(world, B, r, 'eng', n * 0.5); harm(world, B, r, 'hp', n * 0.7); if (r.hp <= 0) wreck(world, B, r); }
/** Промінь у кабіну чи гвинтову щоглу: [відстань, згори]. */
export function rayHeli(r, x, y, z, dx, dy, dz) {
  if (Math.abs((r.x - x) * dz - (r.z - z) * dx) > 6.5 * (Math.hypot(dx, dz) || 1)) return null; let best = null; for (const [o, h, rad, top] of [[-1.25, 1.3, 0.95, false], [-0.3, 1.35, 1, false], [0.6, 1.35, 1, false], [0.4, 2.45, 0.45, true], [3.2, 1.8, 0.28, false], [5.4, 1.9, 0.5, true]]) { const [X, Z] = aim(r, 0, o), fx = x - X, fy = y - r.y - h, fz = z - Z, b = fx * dx + fy * dy + fz * dz, q = b * b - (fx * fx + fy * fy + fz * fz - rad * rad); if (q < 0) continue; const t = -b - Math.sqrt(q); if (t > 0 && (!best || t < best[0])) best = [t, top]; } return best;
}
/** Стріляють у того, хто в кабіні: частину куль бере на себе машина. Повертає, скільки дісталося людині. */
export function soak(world, p, dmg) { const r = p.ride?.kind === 'heli' && rideOf(world, p); if (!r || !world.rng.chance(HELI.cover)) return dmg; shootHeli(world, r, dmg, world.rng.chance(0.25)); world.emit({ type: 'thump', car: true, x: r.x, y: r.y + 1.4, z: r.z }); return 0; }

/** Зависнути там, де встигне спинитися. */
function hoverAt(world, B) { const k = Math.hypot(B.vx, B.vz) / 5.2; B.hover = true; B.hx = B.x + B.vx * k; B.hz = B.z + B.vz * k; B.alt ??= Math.max(B.y + B.vy * 0.5, under(world, B) + 1.5); }

// ---------- люди ----------
/** Скільки триває посадка чи вихід; fast: стрибок у повітрі. У p.ride: go 'in' | 'out' | null, gt скільки минуло, [ax, ay, az] де стояв чи стане, в осях машини. */
export const goTime = (S) => (S.fast ? SEATS.jump : SEATS.time);
/** Крок того, хто сидить у машині. */
export function rideHeli(world, p, I, dt, S, r) {
  if (S.go) { I = IDLE; S.gt += dt; if (S.gt >= goTime(S)) { if (S.go === 'in') S.go = null; else if (!world.replica) return dismount(world, p); } } // ще сідає чи вже встає
  if (S.seat > 0) { [p.x, p.y, p.z] = placeAt(r, S.seat); p.vx = p.vz = 0; p.vy = 0; p.grounded = true; Object.assign(S, { x: r.x, y: r.y, z: r.z, yaw: r.yaw, v: r.v ?? 0 }); return; }
  fly(world, S, r, I, dt); if (p.ride !== S) return; Object.assign(r, part(S), { v: S.v, on: S.run }); [p.x, p.y, p.z] = placeAt(S, 0); p.vx = p.vy = p.vz = 0; p.grounded = true;
}
/** Сів за ручку чи поруч. */
export function boardHeli(world, p, r, seat) {
  if (r.hp <= 0) return world.say(p, 'Машина згоріла'); if (p.ride || p.vehicle !== null || p.sit || p.climb) return; if (burden(p) && bulky(p.gear.carry)) return world.say(p, 'Спершу поклади те, що несеш'); if (taken(world, r, seat)) return world.say(p, 'Місце зайняте');
  const [ax, az] = into(r, p.x, p.z), ay = p.y - r.y; r.crew[seat] = p.id; p.action = null; p.crouched = p.prone = false; p.on = null; seatIn(world, p, r, seat); Object.assign(p.ride, { go: 'in', gt: 0, fast: false, ax, ay, az }); world.emit({ type: 'mount', x: r.x, y: r.y, z: r.z, kind: 'heli', player: p.id }); if (!seat) world.say(p, r.eng <= 0 ? 'Двигун розбито: полагодь набором інструментів' : r.fuel < 0.1 ? 'Баки порожні: залий пальне з каністри' : B0(r) ? 'Керування твоє' : 'R: двигун. Пробіл угору, Ctrl униз');
}
const B0 = (r) => r.run;
const taken = (world, r, seat) => { const q = world.players.get(r.crew[seat]); return !!q && q.alive && q.ride?.uid === r.uid; };
function seatIn(world, p, r, seat) { p.ride = { uid: r.uid, kind: 'heli', seat, v: r.v ?? 0, steer: 0, pedal: 0, ...part(r) }; if (!seat && !r.down) Object.assign(p.ride, { stab: true }); [p.x, p.y, p.z] = placeAt(r, seat); p.vx = p.vy = p.vz = 0; p.grounded = true; }
const exitZ = (seat) => (seat < 2 ? -0.52 : 0.6);
/** Вийти чи випасти. Пілот лишає машині її стан: із зависанням вона так і висить, без нього падає. */
export function leaveHeli(world, p, r, S) {
  const dead = p.hp <= 0, air = flying(r ?? S), side = S.seat % 2 ? 1 : -1; if (r) { if (r.crew[S.seat] === p.id) delete r.crew[S.seat]; if (S.seat === 0) { Object.assign(r, part(S), { on: S.run }); if (dead && air) { r.hover = false; r.alt = null; r.stab = false; } } }
  const o = r ?? S, [x, z] = aim(o, side * 1.55, exitZ(S.seat)); p.x = x; p.z = z; const T = world.map.terrain, low = T.floor(x, z, o.y + 0.5); p.y = dead ? low : Math.max(o.y + (air ? 0.3 : 0), low); p.vx = o.vx ?? 0; p.vz = o.vz ?? 0; p.vy = air ? Math.min(0, o.vy ?? 0) : 0; p.grounded = !air || dead;
  if (!air && !dead) { const b = { x, y: p.y, z, vx: 0, vy: 0, vz: 0, grounded: true }; world.map.col.move(b, 0.3, 1.7, 0.4, 0, 0.001); p.x = b.x; p.z = b.z; }
}
/** E у кабіні: коротко відчинити чи зачинити свої двері, затиснуто вийти крізь них. У повітрі перше затиснуте лише відчиняє. */
export function heliKey(world, p, hold) {
  const S = p.ride, r = rideOf(world, p), B = S.seat ? r : S; if (!r) return dismount(world, p);
  if (S.go) return; if (!hold) return swing(world, r, S.seat);
  if (S.seat === 0 && flying(B) && !B.hover && B.y - under(world, B) > 2.5 && r.eng > 0 && r.fuel > 0 && r.rot > 30) return world.say(p, 'Спершу сядь або ввімкни зависання: X');
  const air = flying(B) && B.y - under(world, B) > 1.2; if (!r[DOOR[S.seat]]) { swing(world, r, S.seat); if (air) return world.say(p, 'Двері відчинено. Затисни E ще раз: вистрибнути'); } Object.assign(S, { go: 'out', gt: 0, fast: air, ax: (S.seat % 2 ? 1 : -1) * 1.55, ay: 0, az: exitZ(S.seat) });
}
function swing(world, r, seat) { const k = DOOR[seat]; r[k] = !r[k]; const [x, z] = aim(r, seat % 2 ? 1 : -1, seat < 2 ? -0.6 : 0.5); world.emit({ type: 'slide', x, y: r.y + 1.2, z, open: r[k], swing: seat < 2 }); }
/** Пересісти. Від ручки відходять лише на землі або коли тримає автопілот. */
function shift(world, p, r, to) { const S = p.ride; if (S.seat === 0) Object.assign(r, part(S), { on: S.run }); delete r.crew[S.seat]; r.crew[to] = p.id; p.action = null; seatIn(world, p, r, to); world.say(p, to ? 'Пересів' : 'Керування твоє'); }
/** Дії з кабіни: двигун, автопілот, місце. */
export function heliAct(world, p, a) {
  const S = p.ride, r = isHeli(S) && rideOf(world, p); if (!r || S.go) return; if (a.do === 'seat') { if (S.seat === 0 && flying(S) && !S.hover) return world.say(p, 'Спершу ввімкни зависання: X'); for (let i = 1; i < 4; i++) { const n = (S.seat + i) % 4; if (!taken(world, r, n)) return shift(world, p, r, n); } return world.say(p, 'Вільних місць немає'); }
  if (S.seat !== 0) return; const click = () => world.emit({ type: 'click', player: p.id }), tellOn = (on, a1, a0) => { click(); world.say(p, on ? a1 : a0); };
  if (a.do === 'engine') { if (S.run) { if (flying(S)) return world.say(p, 'У повітрі двигун не глушать: спершу сядь'); S.run = false; return tellOn(false, '', 'Двигун заглушено'); } if (r.eng <= 0) return world.say(p, 'Двигун розбито: полагодь набором інструментів'); if (r.fuel <= 0) return world.say(p, 'Баки порожні: залий пальне з каністри'); S.run = true; world.emit({ type: 'spool', x: S.x, y: S.y + 2, z: S.z }); return world.say(p, 'Двигун розкручує гвинт, зачекай'); }
  if (a.do === 'stab') { S.stab = !S.stab; return tellOn(S.stab, 'Стабілізація ввімкнена', 'Стабілізація вимкнена: нахил тримаєш сам'); }
  if (!flying(S)) return world.say(p, 'Автопілот працює лише в повітрі');
  if (a.do === 'hover') { S.hover = !S.hover; if (S.hover) hoverAt(world, S); return tellOn(S.hover, 'Зависання: тримаю місце', 'Зависання вимкнено'); }
  if (a.do === 'alt') { S.alt = S.alt === null ? S.y + S.vy * 0.5 : null; if (S.alt === null) S.hover = false; return tellOn(S.alt !== null, `Тримаю висоту ${Math.round(S.y - Math.max(0, world.map.terrain.height(S.x, S.z)))} м`, 'Висоту більше не тримаю'); }
}

// ---------- ззовні ----------
/** На що в машині дивиться гравець: { kind: 'heli', ref, seat } або null. */
export function aimHeli(world, p, eye, dx, dy, dz) {
  for (const r of world.rides) {
    if (!isHeli(r) || Math.abs(r.x - p.x) > 5 || Math.abs(r.z - p.z) > 5 || Math.abs(r.y - p.y) > 2.4) continue; const [lx, lz] = into(r, p.x, p.z), s = Math.sin(r.yaw), c = Math.cos(r.yaw), ax = dx * c - dz * s, az = dx * s + dz * c, oy = eye - r.y; let t0 = 0, t1 = 2.6;
    for (const [o, d, lo, hi] of [[lx, ax, -0.95, 0.95], [oy, dy, 0.3, 2.5], [lz, az, -2.35, 1.5]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t1 = -1; continue; } const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 > t1) continue;
    const z = lz + az * t0, left = lx < 0; return { kind: 'heli', ref: r, seat: (z > 0.05 ? 2 : 0) + (left ? 0 : 1) };
  } return null;
}
const tools = (r) => r.hp < RIDES.heli.hp || r.eng < 100 || r.rot < 100, fills = (p, r) => { const c = p.gear.carry; return !!c && ITEMS[c.item].fluid === 'fuel' && r.hp > 0; };
/** E по машині ззовні: пальне, ремонт, двері; затиснуте E садить. */
export function useHeli(world, p, f, hold) {
  const r = f.ref, K = RIDES.heli, c = p.gear.carry;
  if (fills(p, r)) { const have = inside(c, 'fuel'), n = Math.min(have, K.tank - r.fuel); if (n < 0.05) return world.say(p, r.fuel > K.tank - 0.1 ? 'Баки повні' : 'Каністра порожня'); c.left = have - n < 0.05 ? 0 : have - n; if (!c.left && !ITEMS[c.item].refill) { p.gear.carry = null; world.tidy(p); } r.fuel = Math.round((r.fuel + n) * 10) / 10; world.emit({ type: 'use', player: p.id, kind: 'water' }); return world.say(p, `Залито ${n.toFixed(1)} л, у баках ${r.fuel.toFixed(0)} з ${K.tank}`); }
  if (r.hp <= 0) return world.say(p, 'Згоріла вщент, тут уже нічого лагодити');
  if (c?.item === 'toolbox' && tools(r) && !hold) { if (r.rpm > 0.1) return world.say(p, 'Спершу хай зупиниться гвинт'); r.hp = K.hp; r.eng = r.rot = 100; world.emit({ type: 'use', player: p.id, kind: 'service' }); return world.say(p, `${K.name}: двигун, гвинт і корпус полагоджено`); }
  if (!hold) return swing(world, r, f.seat); if (!r[DOOR[f.seat]]) swing(world, r, f.seat); boardHeli(world, p, r, taken(world, r, f.seat) && !taken(world, r, f.seat ^ 1) ? f.seat ^ 1 : f.seat);
}
export const SPOTS = ['місце пілота', 'місце поруч із пілотом', 'заднє ліве місце', 'заднє праве місце'];
export function heliWord(p, f) {
  const r = f.ref, K = RIDES.heli; if (r.hp <= 0) return 'Згорілий гелікоптер'; if (fills(p, r)) return `Залити пальне: ${r.fuel.toFixed(0)} з ${K.tank} л`; if (p.gear.carry?.item === 'toolbox' && tools(r)) return `Полагодити: двигун ${Math.round(r.eng)}%, гвинт ${Math.round(r.rot)}%, корпус ${Math.round(r.hp)}%`;
  const on = r[DOOR[f.seat]]; return `${f.seat < 2 ? on ? 'Зачинити' : 'Відчинити' : on ? 'Засунути' : 'Відсунути'} двері</span><span class="sub">тримай <kbd>E</kbd>сісти: ${SPOTS[f.seat]}`;
}
/** Звідки вилетить куля пасажира: { at } або { at, wait: чому не можна }. Ззаду стріляють крізь відсунуті двері свого боку. */
export function heliPort(world, p, dx, dy, dz) {
  const r = rideOf(world, p), s = p.ride.seat, at = [p.x, p.y + RIDES.heli.eye, p.z]; if (!r || s < 2) return { at, wait: 'Звідси не вистрілиш: пересядь назад, клавіша Q' }; const side = s === 2 ? -1 : 1, lx = (dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw)) * side; if (lx < 0.3) return { at, wait: 'Цілься у двері свого боку' }; if (!r[side < 0 ? 'doorL' : 'doorR']) return { at, wait: 'Спершу відсунь двері: E' };
  const k = 0.75 / lx; return { at: [at[0] + dx * k, at[1] + dy * k, at[2] + dz * k] };
}
/** Не дає пішому пройти крізь кабіну. */
export function pushFromHeli(r, b, rad) { if (!isHeli(r) || b.y > r.y + 2.4 || b.y + 1.7 < r.y + 0.3) return; const [lx, lz] = into(r, b.x, b.z), hx = 0.85 + rad, hz = 1.9 + rad, m = 0.4; if (Math.abs(lx) >= hx || Math.abs(lz + m) >= hz) return; [b.x, b.z] = hx - Math.abs(lx) < hz - Math.abs(lz + m) ? aim(r, Math.sign(lx || 1) * hx, lz) : aim(r, lx, Math.sign(lz + m) * hz - m); }

/** Раз на крок світу, лише сервер: машини без пілота й майданчики. */
export function stepHelis(world, dt) {
  for (const r of world.rides) { if (!isHeli(r) || taken(world, r, 0)) continue; if (r.down && !r.run && !(r.rpm > 0) && !(Math.abs(r.vx) + Math.abs(r.vz) > 0.05)) { r.on = false; continue; } const loose = !r.hover && !r.down; fly(world, r, r, IDLE, dt, loose); r.on = r.run; for (const k of ['x', 'y', 'z', 'pitch', 'lean', 'yaw', 'rpm']) r[k] = Math.round(r[k] * 1e4) / 1e4; }
  if ((world.padIn = (world.padIn ?? 0) - dt) > 0 || !world.map.zone) return; world.padIn = 2; const pads = (world.pads ??= {});
  HELI.pads.forEach((q, i) => {
    const r = world.rides.find((o) => o.pad === i); if (r?.dead !== undefined && world.time - r.dead > HELI.back && world.farFromPlayers(r.x, r.z, 150)) { world.rides.splice(world.rides.indexOf(r), 1); delete pads[i]; return; }
    if (r || pads[i] || ![...world.players.values()].some((p) => Math.abs(p.x - q[0]) < 380 && Math.abs(p.z - q[1]) < 380) || !world.farFromPlayers(q[0], q[1], 12)) return; pads[i] = 1; const o = makeRide(world, { kind: 'heli', x: q[0], z: q[1], yaw: q[2] }); o.pad = i; o.fuel = Math.round(RIDES.heli.tank * world.rng.range(0.2, 0.5)); o.hp = Math.round(world.rng.range(60, 95)); o.eng = Math.round(world.rng.range(45, 90)); o.rot = Math.round(world.rng.range(60, 100)); world.rides.push(o);
  });
}
/** Завантажили гру посеред польоту: пілот лишається в кабіні, машина висить. */
export function keepAloft(world, p) { const r = rideOf(world, p); if (!isHeli(r) || !flying(p.ride) && !flying(r)) return false; if (p.ride.seat === 0) { Object.assign(r, part(p.ride)); const B = p.ride; if (B.run) hoverAt(world, B); } return true; }
/** Гравець від'єднався в повітрі: машина зависає, а його висаджує на землю під нею. */
export function partHeli(world, p) { const r = p.ride?.kind === 'heli' && rideOf(world, p), B = r && (p.ride.seat ? r : p.ride); if (!r || !flying(B)) return; if (!p.ride.seat && B.run) hoverAt(world, B); const x = p.x, z = p.z; dismount(world, p); p.x = x; p.z = z; p.y = world.map.terrain.floor(x, z, 1e4); p.vx = p.vy = p.vz = 0; p.grounded = true; }
