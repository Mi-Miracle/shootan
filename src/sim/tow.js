import { MATTER, TOW } from './config.js';
import { ITEMS } from './items.js';
import { barred, rattle } from './carlock.js';
import { VEHICLES, carTrouble, chargeOf, live, parked, pushFromCar, wheelCount, rayCar, toLocal, toWorld } from './vehicles.js';
import { matterOf } from './damage.js';

/*
 * Буксирування: трос між двома авто, лебідка на авто класу «Топ» і причіп.
 * v.rope: { end, to, at, len } трос від кінця end (-1 перед, 1 зад) цього авто до кінця at авто to. v.winch: { x, y, z, to, at, len, run, hot } трос лебідки: гак на дереві чи стіні (to: null) або на авто; run -1 тягне, 1 попускає.
 * p.line: { uid, kind: 'rope' | 'winch', end } кінець, який гравець тримає в руках. Причіп це засіб із rides.js (kind trailer): r.hitch авто, до якого його причеплено, r.puller гравець, який котить його руками (p.cart).
 * Сили рахує лише сервер, наприкінці кроку світу. Авто з водієм онлайн рухає ще й екран водія: туди йде готове прискорення v.tug = [вбік x, z, обертання], вага причепа v.lug і v.led (авто без водія котиться за тросом, а не стоїть на гальмах).
 */
const lim = (v, m) => Math.max(-m, Math.min(m, v)), inertia = (d) => (d.len ** 2 + d.wid ** 2) / 12;
export const hasWinch = (v) => VEHICLES[v.type].cls === 4 && !v.raw;
/** За що чіпляють трос: [висота й z спереду (у «Топ» це гак лебідки), висота й z ззаду]. Мають збігатися з бамперами в carspecs.js: тест. */
const HOOK = { niva: [0.5, -1.88, 0.5, 1.88], volga: [0.43, -2.38, 0.43, 2.38], bus: [0.53, -2.2, 0.53, 2.2], zhiguli: [0.42, -2.07, 0.42, 2.07], lanos: [0.38, -2.05, 0.38, 2.03], pickup: [0.6, -2.54, 0.6, 2.54], van: [0.43, -2.39, 0.43, 2.39], zaz: [0.4, -1.9, 0.4, 1.9], golf: [0.4, -2.06, 0.4, 2.03], uaz: [0.6, -2.06, 0.6, 2.06], raptor: [0.68, -3.05, 0.68, 3.03], raptor2: [0.67, -3.23, 0.74, 3.05], raptor3: [0.79, -2.65, 0.88, 2.76], rhino: [0.58, -2.92, 0.66, 2.74], nomad: [0.68, -2.735, 0.76, 2.73], dune: [0.628, -2.665, 0.69, 2.52], coach: [0.57, -3.28, 0.57, 3.28], hybrid: [0.32, -2.44, 0.4, 2.27], truck: [0.84, -3.67, 0.94, 3.54], chumak: [0.86, -4.12, 0.96, 4.04], apc: [0.98, -3.92, 0.98, 3.94], apclab: [0.98, -3.92, 0.98, 3.94] };
/** Гак у мірках авто: [x, y, z]. */
export const hookSpot = (type, end) => { const h = HOOK[type]; return end < 0 ? [0, h[0], h[1]] : [0, h[2], h[3]]; };
/** Точка на бампері у світі: end -1 перед, 1 зад. */
export const bumper = (v, end) => { const [, y, l] = hookSpot(v.type, end), [x, z] = toWorld(v, 0, l); return [x, v.y + y - l * v.pitch, z]; };
export const hitchOf = (v) => bumper(v, 1);
const carBy = (world, uid) => world.vehicles.find((v) => v.uid === uid) ?? null;
/** Другий кінець лебідки у світі. */
export function hookAt(world, W) { if (W.to === null) return [W.x, W.y, W.z]; const o = carBy(world, W.to); return o && bumper(o, W.at); }
/** Трос, що тримається за цей кінець авто: [власник, трос]. */
export function ropeOn(world, v, end) { for (const o of world.vehicles) if (o.rope && ((o === v && o.rope.end === end) || (o.rope.to === v.uid && o.rope.at === end))) return [o, o.rope]; return null; }
export const trailerOf = (world, v) => world.rides.find((r) => r.hitch === v.uid) ?? null;
/** Дишло причепа: точка перед віссю. */
export const tongue = (r, L = TOW.shaft) => [r.x - Math.sin(r.yaw) * L, r.z - Math.cos(r.yaw) * L];

// ---------- що робить E ----------
/** Бампер, трос чи місце для гака, на які дивиться гравець. */
export function towSpot(world, p, eye, dx, dy, dz) {
  const held = p.gear.carry?.item === 'towrope', L = p.line; let best = 3, v = null; for (const q of world.vehicles) if (Math.abs(q.x - p.x) < 8 && Math.abs(q.z - p.z) < 8) { const t = rayCar(q, p.x, eye, p.z, dx, dy, dz); if (t !== null && t < best) { best = t; v = q; } }
  if (v) {
    const d = VEHICLES[v.type], [, lz] = toLocal(v, p.x + dx * best, p.z + dz * best), end = lz < 0 ? -1 : 1, y = eye + dy * best - v.y; if (Math.abs(lz) < d.len / 2 - 0.5) return null;
    if (L) return { kind: 'tow', ref: v, end, do: v.uid === L.uid ? (end === L.end ? 'stow' : null) : 'join' }; if (held) return ropeOn(world, v, end) ? null : { kind: 'tow', ref: v, end, do: 'start' }; if (y > Math.max(Math.min(0.8, d.belt * 0.62), hookSpot(v.type, end)[1] + 0.12)) return null;
    if (ropeOn(world, v, end)) return { kind: 'tow', ref: v, end, do: 'untie' }; if (end < 0 && hasWinch(v)) return { kind: 'tow', ref: v, end, do: v.winch ? 'unhook' : 'pull' };
    for (const o of world.vehicles) if (o.winch?.to === v.uid && o.winch.at === end) return { kind: 'tow', ref: o, end, do: 'unhook' }; return null;
  }
  if (L?.kind !== 'winch') return null; for (let t = 0.3; t < 2.8; t += 0.08) { const x = p.x + dx * t, y = eye + dy * t, z = p.z + dz * t; if (world.map.terrain.height(x, z) > y) return null; for (const c of world.map.col.near(x, z, 0.1)) if (!c.gone && c.maxY > y && c.minY < y && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.06 : x > c.minX - 0.04 && x < c.maxX + 0.04 && z > c.minZ - 0.04 && z < c.maxZ + 0.04)) return { kind: 'tow', ref: { x, y, z }, col: c, do: 'anchor' }; }
  return null;
}
export const towWord = (world, p, f) => {
  const n = f.ref.type ? VEHICLES[f.ref.type].name : '', side = f.end < 0 ? 'спереду' : 'ззаду';
  return { start: `Зачепити трос ${side}: ${n}`, join: `Зачепити ${p.line?.kind === 'winch' ? 'гак' : 'другий кінець'} ${side}: ${n}`, stow: p.line?.kind === 'winch' ? 'Змотати лебідку' : 'Зняти трос', untie: `Відчепити трос: ${n}`, unhook: 'Зняти гак лебідки', pull: `Взяти гак лебідки: ${n}</span><span class="sub">донеси його до дерева, стовпа, стіни чи іншого авто`, anchor: 'Зачепити гак тут' }[f.do] ?? '';
};
const heavy = (world, c) => c.brk === undefined || (MATTER[matterOf(c)]?.hard ?? 1) >= 0.5;
/** E по бамперу, тросу чи дереву. */
export function useTow(world, p, f) {
  const say = (t) => world.say(p, t), v = f.ref, clank = (x, y, z) => world.emit({ type: 'clank', x, y, z }); if (!f.do) return say('Це те саме авто'); if (v.type && barred(p, v) && f.do !== 'stow') return rattle(world, p, v);
  if (f.do === 'start') { p.line = { uid: v.uid, kind: 'rope', end: f.end }; clank(...bumper(v, f.end)); return say('Один кінець є. Тепер зачепи другий за бампер іншого авто'); }
  if (f.do === 'pull') { if (p.gear.carry && ITEMS[p.gear.carry.item]) return say('Звільни руки, щоб узяти гак'); world.hold(p, null); p.line = { uid: v.uid, kind: 'winch', end: -1 }; clank(...bumper(v, -1)); return say(`Гак у руках, тросу ${TOW.cable} метрів`); }
  if (f.do === 'stow') { p.line = null; clank(...bumper(v, f.end)); return; }
  if (f.do === 'untie') { const l = ropeOn(world, v, f.end); if (!l) return; delete l[0].rope; clank(...bumper(v, f.end)); return world.giveOrDrop(p, world.make('towrope')); }
  if (f.do === 'unhook') { const at = hookAt(world, v.winch); delete v.winch; if (at) clank(...at); return say('Гак знято, трос змотано'); }
  const L = p.line, own = L && carBy(world, L.uid); if (!own) { p.line = null; return; } const from = bumper(own, L.end);
  if (f.do === 'join') { const at = bumper(v, f.end), len = Math.max(1.5, Math.hypot(at[0] - from[0], at[2] - from[2])); if (L.kind === 'rope') { if (ropeOn(world, v, f.end)) return say('Тут уже зачеплено'); if (p.gear.carry?.item !== 'towrope') { p.line = null; return; } p.gear.carry = null; world.tidy(p); own.rope = { end: L.end, to: v.uid, at: f.end, len: TOW.rope }; say('Трос зачеплено. Рушай повільно, щоб не порвати'); } else { own.winch = { to: v.uid, at: f.end, len: len + 0.2, run: 0 }; say('Гак зачеплено. Лебідкою керують із меню авто або брелком'); } p.line = null; v.settled = own.settled = false; return clank(...at); }
  if (f.do === 'anchor') { if (!heavy(world, f.col)) return say('Не витримає: потрібне щось міцне'); own.winch = { x: v.x, y: v.y, z: v.z, to: null, at: 0, len: Math.hypot(v.x - from[0], v.z - from[2]) + 0.2, run: 0 }; p.line = null; clank(v.x, v.y, v.z); return say('Гак зачеплено. Лебідкою керують із меню авто або брелком'); }
}
/** Лебідка з меню авто чи брелка: n -1 тягнути, 1 попустити, 0 стоп. */
export function runWinch(world, p, v, n) {
  const W = v.winch; if (!hasWinch(v)) return; if (!W) return world.say(p, 'Гак на місці: візьми його спереду авто й зачепи за щось міцне'); if (n && !live(v)) return world.say(p, 'Акумулятор сів: лебідка мертва'); W.run = W.run === n ? 0 : Math.sign(n); W.hot = 0; v.settled = false; world.emit({ type: 'click', player: p.id });
}

// ---------- причіп ----------
/** E по причепу. */
export function useTrailer(world, p, r) {
  const say = (t) => world.say(p, t), V = carBy(world, r.hitch), clank = () => world.emit({ type: 'clank', x: r.x, y: r.y + 0.4, z: r.z }); if (V) { r.hitch = null; V.lug = 0; r.v = 0; clank(); return say('Причіп відчеплено'); }
  if (p.cart === r.uid) { const near = towable(world, p, r); if (near) return couple(world, p, r, near); p.cart = null; r.puller = null; return; } const near = towable(world, p, r); if (near) return couple(world, p, r, near);
  if (r.puller && world.players.get(r.puller)?.cart === r.uid) return say('Його вже котить хтось інший'); if (p.gear.carry) return say('Звільни руки, щоб котити причіп'); if (p.arm) return say('Зі зламаною рукою не вкотиш'); world.hold(p, null); p.cart = r.uid; r.puller = p.id; clank(); say('Котиш причіп. Підведи його до заднього бампера й натисни E');
}
const towable = (world, p, r) => { const [x, z] = tongue(r); let best = null, d0 = TOW.reach; for (const v of world.vehicles) { if (v.raw || Math.abs(v.speed) > 1 || trailerOf(world, v) || barred(p, v)) continue; const [hx, , hz] = hitchOf(v), d = Math.hypot(hx - x, hz - z); if (d < d0) { d0 = d; best = v; } } return best; };
function couple(world, p, r, v) { const q = world.players.get(r.puller); if (q) q.cart = null; p.cart = null; r.puller = null; r.hitch = v.uid; v.settled = false; world.emit({ type: 'clank', x: r.x, y: r.y + 0.4, z: r.z }); world.say(p, `Причеплено: ${VEHICLES[v.type].name}`); }
export const trailerWord = (world, p, r) => { if (r.hitch) return 'Відчепити причіп</span><span class="sub"><kbd>Tab</kbd>що всередині'; const v = towable(world, p, r); return `${v ? `Причепити до авто: ${VEHICLES[v.type].name}` : p.cart === r.uid ? 'Відпустити причіп' : 'Котити причіп'}</span><span class="sub"><kbd>Tab</kbd>що всередині`; };
/** Скільки важить причіп із речами, кг. */
export const lugOf = (r) => TOW.empty + (r.cargo?.length ?? 0) * TOW.thing;
/** Виштовхує тіло з причепа. */
export function pushFromTrailer(r, b, rad) {
  if (b.y > r.y + 0.95 || b.y + 1.7 < r.y) return; const s = Math.sin(r.yaw), c = Math.cos(r.yaw), dx = b.x - r.x, dz = b.z - r.z, lx = dx * c - dz * s, lz = dx * s + dz * c, hx = 0.78 + rad, hz = 1.12 + rad; if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return;
  let X = lx, Z = lz; if (hx - Math.abs(lx) < hz - Math.abs(lz)) X = Math.sign(lx || 1) * hx; else Z = Math.sign(lz || 1) * hz; b.x = r.x + X * c + Z * s; b.z = r.z - X * s + Z * c;
}
/** Вісь тягнеться за дишлом. Повертає, на скільки не дотягнулась (додатне) чи вперлась (від'ємне). */
function follow(world, r, hx, hz, v, dt) {
  const T = world.map.terrain, L = TOW.shaft, ox = r.x, oz = r.z; let yaw = Math.atan2(r.x - hx, r.z - hz); if (v) { const k = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw)); yaw = v.yaw + lim(k, TOW.fold); } let x = hx + Math.sin(yaw) * L, z = hz + Math.cos(yaw) * L; const R = 0.85;
  for (let k = 0; k < 2; k++) for (const c of world.map.col.near(x, z, R)) { if (c.gone || c.maxY < r.y + 0.4 || c.minY > r.y + 1) continue; const qx = c.cyl ? c.x : Math.max(c.minX, Math.min(c.maxX, x)), qz = c.cyl ? c.z : Math.max(c.minZ, Math.min(c.maxZ, z)), rr = R + (c.cyl ? c.r : 0), nx = x - qx, nz = z - qz, d = Math.hypot(nx, nz); if (d >= rr || d < 1e-4) continue; x += nx / d * (rr - d); z += nz / d * (rr - d); }
  r.x = x; r.z = z; r.yaw = Math.atan2(x - hx, z - hz); r.y = T.floor?.(x, z, r.y) ?? T.height(x, z); r.v = Math.round(((ox - x) * Math.sin(r.yaw) + (oz - z) * Math.cos(r.yaw)) / dt * 20) / 20; return Math.hypot(x - hx, z - hz) - L;
}

// ---------- сили ----------
/** Тягне A до точки (B, якщо є): натягнутий зв'язок не дає розійтись далі len. Повертає зміну швидкості A, м/с. */
function pull(world, A, a, B, b, len, dt, most, back = 0) {
  const dx = b[0] - a[0], dz = b[2] - a[2], d = Math.hypot(dx, dz); if (d < 0.05) return 0; const over = d - len; if (over < 0 && !back) return 0; const nx = dx / d, nz = dz / d, vel = (v, p) => { const rx = p[0] - v.x, rz = p[2] - v.z; return (v.vx + v.w * rz) * nx + (v.vz - v.w * rx) * nz; }, arm = (v, p) => (p[2] - v.z) * nx - (p[0] - v.x) * nz;
  const da = VEHICLES[A.type], db = B && VEHICLES[B.type], ia = arm(A, a), ib = B ? arm(B, b) : 0, k = 1 / da.mass + ia * ia / (inertia(da) * da.mass) + (B ? 1 / db.mass + ib * ib / (inertia(db) * db.mass) : 0), apart = (B ? vel(B, b) : 0) - vel(A, a), want = lim(over * 4, 1.6);
  let j = (apart + want) / k; j = back ? lim(j, most * da.mass * dt * 4) : Math.max(0, Math.min(j, most * Math.min(da.mass, B ? db.mass : Infinity) * dt)); if (!j) return 0;
  const add = (v, dd, s, q) => { const X = nx * j * s / dd.mass, Z = nz * j * s / dd.mass, W = j * s * q / (inertia(dd) * dd.mass); v.vx += X; v.vz += Z; v.w = lim(v.w + W, 4); v.settled = false; const t = (v.pulls ??= [0, 0, 0]); t[0] += X / dt; t[1] += Z / dt; t[2] += W / dt; if (v.bog) v.bog = Math.max(0, v.bog - dt * TOW.free); }; add(A, da, 1, ia); if (B) add(B, db, -1, ib); return j / da.mass;
}
/** Кермо авто без водія дивиться вздовж троса. */
function lead(v, end, to) { if (v.driver !== null) return; v.led = 1; if (end > 0) return; const [x, , z] = bumper(v, end), a = Math.atan2(-(to[0] - x), -(to[2] - z)), k = Math.atan2(Math.sin(v.yaw - a), Math.cos(v.yaw - a)); v.steer += (lim(k, 0.55) - v.steer) * 0.2; }
function snap(world, v, a, b) { delete v.rope; const x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2; world.emit({ type: 'twang', x, y: v.y + 0.6, z }); world.noise(x, z, 24); const p = world.players.get(v.driver); if (p) world.say(p, 'Трос порвався'); }
/** Штовхати авто руками: пішки, впритул до переду чи заду, обличчям до нього й уперед. На ручнику не зрушить, на нейтралі йде найлегше. Стоїш збоку від середини: авто завертає в інший бік. */
const wait = new WeakMap(); // скільки гравець уже впирається в авто, яке не рушить
function heave(world, p, dt) {
  const I = p.input; if (!(I?.mz > 0.3) || !p.alive || p.down > 0 || p.vehicle !== null || p.ride || p.climb || p.mantle || p.swim || p.prone || p.cart || !(p.stamina > 4)) return;
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  for (const v of world.vehicles) {
    if (Math.abs(v.x - p.x) > 7 || Math.abs(v.z - p.z) > 7 || Math.abs(v.y - p.y) > 1) continue; const d = VEHICLES[v.type], [lx, lz] = toLocal(v, p.x, p.z), end = Math.sign(lz), cx = -Math.sin(v.yaw), cz = -Math.cos(v.yaw), along = fx * cx + fz * cz;
    if (Math.abs(lx) > d.wid / 2 || Math.abs(lz) < d.len / 2 - 0.1 || Math.abs(lz) > d.len / 2 + 0.6 || along * end < 0.6) continue;
    if (parked(v) || wheelCount(v) < 4) { const t = wait.get(p) ?? 0; wait.set(p, t + dt); if (t < 0.7 && t + dt >= 0.7) world.say(p, parked(v) ? 'Не зрушити: ручник затягнуто' : 'Без коліс не зрушити'); return true; }
    wait.delete(p); v.settled = false; const go = (v.vx * cx + v.vz * cz) * end; p.stamina = Math.max(0, p.stamina - TOW.sweat * dt); if (go > TOW.brisk) return true;
    const a = TOW.shove * (p.arm ? 0.5 : 1) / (d.mass + (v.lug ?? 0)) * end, t = (v.pulls ??= [0, 0, 0]); v.vx += cx * a * dt; v.vz += cz * a * dt; t[0] += cx * a; t[1] += cz * a; if (v.bog) v.bog = Math.max(0, v.bog - dt * 0.12); if (v.driver === null) v.steer += (-lx / (d.wid / 2) * 0.3 - v.steer) * 0.2; return true;
  }
  wait.delete(p);
}
export function stepTow(world, dt) {
  for (const v of world.vehicles) { v.led = 0; if (v.pulls) v.pulls = null; }
  for (const p of world.players.values()) p.shove = heave(world, p, dt) || undefined;
  for (const v of world.vehicles) {
    const R = v.rope, W = v.winch; if (R) { const o = carBy(world, R.to); if (!o || o === v) { delete v.rope; continue; } if (!(v.settled && o.settled && v.driver === null && o.driver === null)) { const a = bumper(v, R.end), b = bumper(o, R.at), d = Math.hypot(b[0] - a[0], b[2] - a[2]); if (d > R.len - 0.35) { lead(v, R.end, b); lead(o, R.at, a); } const dv = pull(world, v, a, o, b, R.len, dt, TOW.hold); R.pain = Math.max(0, (R.pain ?? 0) + (d > R.len + 0.9 ? dt * 2 : -dt)); if (d > R.len + 2.2 || R.pain > 1 || dv > 9) snap(world, v, a, b); } }
    if (W) {
      const b = hookAt(world, W), o = W.to === null ? null : carBy(world, W.to), a = bumper(v, -1); if (!b || (W.to !== null && !o)) { delete v.winch; continue; } const d = Math.hypot(b[0] - a[0], b[2] - a[2]), p = world.players.get(v.driver);
      if (W.run) { if (!live(v)) W.run = 0; else { if (carTrouble(v) || (v.driver === null && !(v.idle > 0)) || v.cut) { const c = v.att.battery; c.charge = Math.max(0, chargeOf(v) - TOW.drain * dt); } if (W.run > 0) { W.len = Math.min(TOW.cable, W.len + TOW.reel * 1.6 * dt); if (W.len >= TOW.cable) W.run = 0; } else { if (d > W.len + 0.5) { if ((W.hot = (W.hot ?? 0) + dt) > TOW.strain) { W.run = 0; W.hot = 0; if (p) world.say(p, 'Лебідка не тягне: перегрілася'); } } else { W.hot = 0; W.len = Math.max(1.1, Math.min(W.len, d + 0.3) - TOW.reel * dt); } if (d < 1.3) { W.run = 0; } } if ((W.hum = (W.hum ?? 0) - dt) < 0) { W.hum = 0.5; world.noise(v.x, v.z, TOW.noise); } } }
      if (d > W.len - 0.3 && (W.run < 0 || d > W.len)) { if (o) { const light = o.driver === null; if (light) lead(o, W.at, a); } else if (W.run < 0) lead(v, -1, b); } if (!(v.settled && !W.run && (!o || o.settled))) pull(world, v, a, o, b, W.len, dt, TOW.pull); if (d > TOW.cable + 5) { delete v.winch; world.emit({ type: 'twang', x: a[0], y: a[1], z: a[2] }); }
    }
  }
  for (const r of world.rides) if (r.kind === 'trailer') {
    if (r.hitch) { const v = carBy(world, r.hitch); if (!v || v.raw) { r.hitch = null; r.v = 0; continue; } v.lug = lugOf(r); if (v.settled) { if (r.v) r.v = 0; continue; } const h = hitchOf(v), gap = follow(world, r, h[0], h[2], v, dt); if (Math.abs(gap) > 0.03) pull(world, v, h, null, [r.x, r.y, r.z], TOW.shaft, dt, TOW.hold, 1); }
    else if (r.puller) { const p = world.players.get(r.puller); if (!p || p.cart !== r.uid || !p.alive || p.down > 0 || p.vehicle !== null || p.ride || p.held !== null || p.gear.carry || p.climb || Math.hypot(p.x - r.x, p.z - r.z) > TOW.shaft + 2.2) { if (p?.cart === r.uid) p.cart = null; r.puller = null; r.v = 0; continue; } const gap = follow(world, r, p.x + Math.sin(p.yaw) * 0.3, p.z + Math.cos(p.yaw) * 0.3, null, dt); if (Math.abs(gap) > 1) { p.cart = null; r.puller = null; r.v = 0; } }
    else { if (r.v) r.v = 0; for (const v of world.vehicles) if (!v.settled && Math.abs(v.x - r.x) < 6 && Math.abs(v.z - r.z) < 6 && pushFromCar(v, r, 0.8)) r.y = world.map.terrain.height(r.x, r.z); }
  }
  for (const v of world.vehicles) { if (v.lug && !world.rides.some((r) => r.hitch === v.uid)) v.lug = 0; const t = v.pulls, n = t && v.driver !== null && t.some((q) => Math.abs(q) > 0.15) ? t.map((q) => Math.round(q * 10) / 10) : null; if (n || v.tug) v.tug = n; delete v.pulls; }
  for (const p of world.players.values()) if (p.line) { const v = carBy(world, p.line.uid), max = p.line.kind === 'winch' ? TOW.cable : TOW.rope + 1, a = v && bumper(v, p.line.end); if (!v || !p.alive || p.down > 0 || p.vehicle !== null || (p.line.kind === 'rope' && p.gear.carry?.item !== 'towrope') || (p.line.kind === 'winch' && (p.gear.carry || p.held !== null)) || Math.hypot(a[0] - p.x, a[2] - p.z) > max) { if (v && p.alive && Math.hypot(a[0] - p.x, a[2] - p.z) > max) world.say(p, p.line.kind === 'winch' ? 'Трос лебідки закінчився' : 'Трос закороткий'); p.line = null; } }
}
