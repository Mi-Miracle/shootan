import { ABOARD } from './config.js';
import { carTop, trailerTop } from './decks.js';
import { VEHICLES, toLocal, toWorld } from './vehicles.js';
import { placeInside, roomOf } from './camper.js';

/*
 * Рух разом із транспортом. Хто стоїть на авто, у кузові чи в причепі, той живе в його осях: p.on = { k: 'v' авто | 'r' причіп, uid, x, z, h } (h: висота ніг від осі кузова).
 * Щокроку carry() ставить гравця туди, де це місце тепер, далі йде звичайний рух (стрибок теж відносно кузова), а rest() записує нове місце. Зійшов чи зістрибнув: дістає швидкість транспорту.
 * Онлайн по мережі йде місце в осях транспорту, тож затримка нікого не зсуває: екран малює гравця на тому авто, яке сам показує. Виконується і в гравця, без випадкового. p.on щоразу новий об'єкт, старий не міняти.
 * Новий вид транспорту (гелікоптер): рядок у KINDS (де лежить, який верх, швидкість); підлога салону це той самий верх, тільки всередині.
 * Вантаж: авто на борту, закріплене ременями, має v.lash = { uid, x, z, h, yaw } в осях носія. Куди можна ставити, каже HOLDS; рухає stepAboard.
 */
const KINDS = {
  v: { list: (w) => w.vehicles, near: 5, top: (v, x, z) => carTop(v, x, z), speed: (v) => [v.vx, v.vz] },
  r: { list: (w) => w.rides, near: 3, top: (r, x, z) => (r.kind === 'trailer' ? trailerTop(r, x, z) : null), speed: (r) => [-Math.sin(r.yaw) * (r.v ?? 0), -Math.cos(r.yaw) * (r.v ?? 0)] },
};
const find = (world, q) => KINDS[q.k]?.list(world).find((o) => o.uid === q.uid) ?? null;
const fine = (n) => Math.round(n * 1e5) / 1e5;
const tilt = (o, lx, lz) => lx * (o.roll ?? 0) - lz * (o.pitch ?? 0);
/** Точка світу в осях транспорту й навпаки. */
export const inward = (o, x, y, z) => { const [lx, lz] = toLocal(o, x, z); return { x: fine(lx), z: fine(lz), h: fine(y - o.y - tilt(o, lx, lz)) }; };
export const outward = (o, q) => { const [x, z] = toWorld(o, q.x, q.z); return [x, o.y + q.h + tilt(o, q.x, q.z), z]; };
/** Транспорт під ногами гравця або null. */
export const deckOf = (world, p) => (p.on ? find(world, p.on) : null);
/** Швидкість того, на чому він стоїть: [x, z]. */
export function drift(world, p) { const o = deckOf(world, p); return o ? KINDS[p.on.k].speed(o) : [0, 0]; }

const letGo = (world, p, o) => { const [vx, vz] = o ? KINDS[p.on.k].speed(o) : [0, 0]; p.on = null; p.vx += vx; p.vz += vz; const v = Math.hypot(vx, vz); if (v > ABOARD.safe) p.flung = v; };
/** Перед рухом: несе гравця туди, куди від'їхав транспорт. Повертає транспорт або null. */
export function carry(world, p) {
  if (!p.on) return null; const o = find(world, p.on); if (!o) { p.on = null; return null; } const [x, y, z] = outward(o, p.on);
  if (!world.replica && Math.hypot(x - p.x, z - p.z) > ABOARD.torn) { p.on = null; return null; } // його щойно перенесли деінде
  p.x = x; p.y = y; p.z = z; return o;
}
/** Після руху: на чому стоїть тепер. */
export function rest(world, p) {
  if (p.grounded) for (const [k, K] of Object.entries(KINDS)) for (const o of K.list(world)) if (Math.abs(o.x - p.x) < K.near && Math.abs(o.z - p.z) < K.near) { const h = K.top(o, p.x, p.z); if (h !== null && Math.abs(h - p.y) < 0.06) { p.on = { k, uid: o.uid, ...inward(o, p.x, p.y, p.z) }; p.flung = 0; return; } }
  if (p.on) { // у стрибку лишається над кузовом, доки не вилетить за борт
    const o = find(world, p.on), q = o && inward(o, p.x, p.y, p.z), D = o && (p.on.k === 'v' ? VEHICLES[o.type] : { wid: 1.4, len: 2.1 }), m = ABOARD.margin;
    if (o && !p.grounded && Math.abs(q.x) < D.wid / 2 + m && Math.abs(q.z) < D.len / 2 + m && q.h < ABOARD.high) { p.on = { k: p.on.k, uid: p.on.uid, ...q }; return; } letGo(world, p, o);
  }
  if (p.swim) p.flung = 0; // у воду не боляче
  if (p.flung && p.grounded) { const v = p.flung; p.flung = 0; world.hurt(p, (v - ABOARD.safe) * ABOARD.hurt, 'fall'); } // зістрибнув на ходу
}
/** Точки руху (залазання) повертаються й зсуваються разом із транспортом. m.car: { k, uid }, m.pose: де він був. */
export function carryMantle(world, m) {
  const o = m.car && find(world, m.car); if (!o) return; const now = [o.x, o.y, o.z, o.yaw], [x0, y0, z0, a0] = m.pose, a = o.yaw - a0, s = Math.sin(a), c = Math.cos(a);
  for (const k of ['', 's', 'e']) { const dx = m[`${k}x`] - x0, dz = m[`${k}z`] - z0; m[`${k}x`] = o.x + dx * c + dz * s; m[`${k}z`] = o.z - dx * s + dz * c; m[`${k}y`] += o.y - y0; } m.pose = now;
}
export const poseOf = (o) => [o.x, o.y, o.z, o.yaw];

// ---------- вантаж ----------
/** Авто, що возять інші авто на борту: { тип: { box: [x0, x1, z0, z1, підлога], ramp: гніздо рампи } }. Поки порожньо: першими будуть вантажні гелікоптери. */
export const HOLDS = {};
const still = (world, o) => Math.hypot(o.vx ?? 0, o.vz ?? 0) < 0.3 && o.y - world.map.terrain.height(o.x, o.z) < ABOARD.landed, down = (o) => { const r = HOLDS[o.type]?.ramp; return !r || o.att[r] === null || !!o.open?.[r]; };
const corners = (v) => { const V = VEHICLES[v.type]; return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => toWorld(v, a * V.wid / 2, b * V.len / 2)); };
/** Чому авто v не закріпити на борту o, або null. */
export function lashTrouble(world, o, v) {
  const H = HOLDS[o.type]; if (!H || o === v) return 'Тут немає вантажного відсіку'; if (v.lash) return 'Уже закріплено'; if (world.vehicles.some((q) => q.lash?.uid === v.uid)) return 'Спершу зніми вантаж із цього авто'; if (Math.abs(v.speed) > 0.3) return 'Спершу зупини авто'; if (v.rope || v.winch) return 'Спершу відчепи трос';
  const [x0, x1, z0, z1, y] = H.box; if (!corners(v).every(([x, z]) => { const [lx, lz] = toLocal(o, x, z); return lx > x0 && lx < x1 && lz > z0 && lz < z1; }) || Math.abs(inward(o, v.x, v.y, v.z).h - y) > 0.4) return 'Авто має стояти на борту повністю'; return null;
}
/** Чому кріплення не зняти, або null: лише на землі й з опущеною рампою. */
export function looseTrouble(world, v) { const o = v.lash && find(world, { k: 'v', uid: v.lash.uid }); if (!v.lash) return 'Не закріплено'; if (!o) return null; if (!still(world, o)) return 'Розкріпити можна лише на землі'; return down(o) ? null : 'Спершу опусти рампу'; }
export function lash(world, o, v) { const no = lashTrouble(world, o, v); if (no) return no; v.lash = { uid: o.uid, ...inward(o, v.x, v.y, v.z), yaw: v.yaw - o.yaw }; hug(o, v); world.emit({ type: 'clank', x: v.x, y: v.y + 0.4, z: v.z }); return null; }
export function unlash(world, v) { const no = looseTrouble(world, v); if (no) return no; delete v.lash; v.settled = false; world.emit({ type: 'clank', x: v.x, y: v.y + 0.4, z: v.z }); return null; }
/** Ставить закріплене авто на його місце на борту. */
function hug(o, v) {
  const L = v.lash, s = Math.sin(L.yaw), c = Math.cos(L.yaw), P = o.pitch ?? 0, R = o.roll ?? 0; [v.x, v.y, v.z] = outward(o, L); v.yaw = o.yaw + L.yaw; v.pitch = P * c - R * s; v.roll = R * c + P * s; v.vx = o.vx; v.vz = o.vz; v.vy = o.vy; v.w = o.w; v.pv = v.rv = 0; v.speed = 0; v.steer = 0; v.throttle = 0; v.settled = false;
}
export function carryCargo(world) { for (const v of world.vehicles) if (v.lash) { const o = find(world, { k: 'v', uid: v.lash.uid }); if (o) hug(o, v); else if (!world.replica) { delete v.lash; v.settled = false; } } }
/** Місце на борту між двома кроками: a, b це p.on, k від 0 до 1. Різний транспорт: останнє. */
export const between = (a, b, k) => (a && a.uid === b.uid && a.k === b.k ? { ...b, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, h: a.h + (b.h - a.h) * k } : b);
/** Де у світі тепер це місце, або null. */
export function spotAt(world, q) { const o = q && find(world, q); return o ? outward(o, q) : null; }
/** Гравець на своєму місці на борту чи в будці: x, y, z за транспортом. На екрані так ставлять і друзів. */
export function settleOn(world, p) {
  if (p.on) { const o = find(world, p.on); if (o) [p.x, p.y, p.z] = outward(o, p.on); } else if (p.room && p.vehicle !== null) { const v = find(world, { k: 'v', uid: p.vehicle }); if (v && roomOf(v)) placeInside(p, v); }
}
/** Наприкінці кроку світу: усе, що їде на чомусь, стоїть на своєму місці, хоч би хто рухав транспорт. */
export function stepAboard(world) { carryCargo(world); for (const p of world.players.values()) if (p.alive && !p.mantle) settleOn(world, p); }
