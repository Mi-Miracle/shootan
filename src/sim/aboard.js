import { ABOARD } from './config.js';
import { carTop, trailerTop } from './decks.js';
import { VEHICLES, toLocal, toWorld } from './vehicles.js';
import { placeInside, roomOf } from './camper.js';
import { HOLD, aboardAt, deckUnder, hasHold, lowered, outOf, toHull } from './hold.js';

/*
 * Рух разом із транспортом. Хто стоїть на авто, у кузові чи в причепі, той живе в його осях: p.on = { k: 'v' авто | 'r' причіп, uid, x, z, h } (h: висота ніг від осі кузова).
 * Щокроку carry() ставить гравця туди, де це місце тепер, далі йде звичайний рух (стрибок теж відносно кузова), а rest() записує нове місце. Зійшов чи зістрибнув: дістає швидкість транспорту.
 * Онлайн по мережі йде місце в осях транспорту, тож затримка нікого не зсуває: екран малює гравця на тому авто, яке сам показує. Виконується і в гравця, без випадкового. p.on щоразу новий об'єкт, старий не міняти.
 * Новий вид транспорту (гелікоптер): рядок у KINDS (де лежить, який верх, швидкість); підлога салону це той самий верх, тільки всередині.
 * Гелікоптер «Рогач» хилиться сильно, тому його осі точні (hold.js): h там висота в осях самої машини.
 * Вантаж: авто на борту має v.lash = { k: 'r' у гелікоптера, uid, x, z, h, yaw } в осях носія. Куди можна ставити, каже HOLDS; рухає stepAboard.
 * lash.free: без ременів, і машина летить. Тоді авто живе в осях носія само (rollAboard): їде, котиться від нахилів, виїжджає рампою й падає. vx, vz, vy, w його хід відносно підлоги, dp, dr нахил відносно неї, ux, uz хід носія на минулому кроці.
 */
const KINDS = {
  v: { list: (w) => w.vehicles, near: () => 5, top: (v, x, z) => carTop(v, x, z), speed: (v) => [v.vx, v.vz] },
  r: { list: (w) => w.rides, near: (r) => (hasHold(r) ? 11 : 3), top: (r, x, z) => (r.kind === 'trailer' ? trailerTop(r, x, z) : hasHold(r) ? deckUnder(r, x, z, HOLD.out)?.y ?? null : null), speed: (r) => hasHold(r) ? [r.vx ?? 0, r.vz ?? 0] : [-Math.sin(r.yaw) * (r.v ?? 0), -Math.cos(r.yaw) * (r.v ?? 0)] },
};
const find = (world, q) => KINDS[q.k]?.list(world).find((o) => o.uid === q.uid) ?? null;
const fine = (n) => Math.round(n * 1e5) / 1e5;
const exact = (o) => hasHold(o), lean = (o) => o.roll ?? o.lean ?? 0;
const tilt = (o, lx, lz) => lx * (o.roll ?? 0) - lz * (o.pitch ?? 0);
/** Точка світу в осях транспорту й навпаки. */
export const inward = (o, x, y, z) => { if (exact(o)) { const q = toHull(o, x, y, z); return { x: fine(q[0]), z: fine(q[2]), h: fine(q[1]) }; } const [lx, lz] = toLocal(o, x, z); return { x: fine(lx), z: fine(lz), h: fine(y - o.y - tilt(o, lx, lz)) }; };
export const outward = (o, q) => { if (exact(o)) return outOf(o, q.x, q.h, q.z); const [x, z] = toWorld(o, q.x, q.z); return [x, o.y + q.h + tilt(o, q.x, q.z), z]; };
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
  if (p.grounded) for (const [k, K] of Object.entries(KINDS)) for (const o of K.list(world)) if (Math.abs(o.x - p.x) < K.near(o) && Math.abs(o.z - p.z) < K.near(o)) { const h = K.top(o, p.x, p.z); if (h !== null && Math.abs(h - p.y) < 0.06) { p.on = { k, uid: o.uid, ...inward(o, p.x, p.y, p.z) }; p.flung = 0; return; } }
  if (p.on) { // у стрибку лишається над кузовом, доки не вилетить за борт
    const o = find(world, p.on), q = o && inward(o, p.x, p.y, p.z), D = o && (p.on.k === 'v' ? VEHICLES[o.type] : { wid: 1.4, len: 2.1 }), m = ABOARD.margin;
    if (o && exact(o) && !p.grounded && aboardAt(o, [q.x, q.h, q.z])) { p.on = { k: 'r', uid: o.uid, ...q }; return; }
    if (o && !exact(o) && !p.grounded && Math.abs(q.x) < D.wid / 2 + m && Math.abs(q.z) < D.len / 2 + m && q.h < ABOARD.high) { p.on = { k: p.on.k, uid: p.on.uid, ...q }; return; } letGo(world, p, o);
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
/** Авто, що возять інші авто на борту: { тип: { box: [x0, x1, z0, z1, підлога], ramp: гніздо рампи } }. k: 'r' для засобів із rides.js. Кількох авто вистачить і на одну машину, якщо вмістяться. */
export const HOLDS = { hauler: { k: 'r', box: [-HOLD.wall - 0.1, HOLD.wall + 0.1, HOLD.z0 - 0.05, HOLD.z1 + 0.05, HOLD.floor] } };
const holdOf = (o) => HOLDS[o.type ?? o.kind], bearer = (world, v) => find(world, { k: v.lash.k ?? 'v', uid: v.lash.uid });
const still = (world, o) => Math.hypot(o.vx ?? 0, o.vz ?? 0) < 0.3 && o.y - world.map.terrain.height(o.x, o.z) < ABOARD.landed, down = (o) => { const r = holdOf(o)?.ramp; return !r || o.att[r] === null || !!o.open?.[r]; };
const corners = (v) => { const V = VEHICLES[v.type]; return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => toWorld(v, a * V.wid / 2, b * V.len / 2)); };
const within = (o, v, H) => { const [x0, x1, z0, z1] = H.box; if (exact(o)) { const V = VEHICLES[v.type], a = v.yaw - o.yaw, s = Math.sin(a), c = Math.cos(a), [X, , Z] = toHull(o, v.x, v.y, v.z); return [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([p, q]) => { const x = p * V.wid / 2, z = q * V.len / 2, lx = X + x * c + z * s, lz = Z - x * s + z * c; return lx > x0 && lx < x1 && lz > z0 && lz < z1; }); } return corners(v).every(([x, z]) => { const [lx, lz] = toLocal(o, x, z); return lx > x0 && lx < x1 && lz > z0 && lz < z1; }); };
/** Чому авто v не закріпити на борту o, або null. */
export function lashTrouble(world, o, v) {
  const H = holdOf(o); if (!H || o === v) return 'Тут немає вантажного відсіку'; if (v.lash && !v.lash.free) return 'Уже закріплено'; if (world.vehicles.some((q) => q.lash?.uid === v.uid)) return 'Спершу зніми вантаж із цього авто'; if (Math.abs(v.speed) > 0.3) return 'Спершу зупини авто'; if (v.rope || v.winch || world.rides.some((r) => r.hitch === v.uid)) return 'Спершу відчепи трос і причіп';
  const y = H.box[4]; if (!within(o, v, H) || Math.abs(inward(o, v.x, v.y, v.z).h - y) > 0.4) return 'Авто має стояти на борту повністю'; return null;
}
/** Чому кріплення не зняти, або null. У «Рогачі» знімають будь-де, і в повітрі теж (так просив власник), в інших лише на землі з опущеною рампою. */
export function looseTrouble(world, v) { const o = v.lash && bearer(world, v); if (!v.lash || v.lash.free) return 'Не закріплено'; if (!o || exact(o)) return null; if (!still(world, o)) return 'Розкріпити можна лише на землі'; return down(o) ? null : 'Спершу опусти рампу'; }
export function lash(world, o, v) { const no = lashTrouble(world, o, v); if (no) return no; v.lash = { ...(holdOf(o).k ? { k: holdOf(o).k } : {}), uid: o.uid, ...inward(o, v.x, v.y, v.z), yaw: v.yaw - o.yaw }; hug(o, v); world.emit({ type: 'clank', x: v.x, y: v.y + 0.4, z: v.z }); return null; }
export function unlash(world, v) { const no = looseTrouble(world, v); if (no) return no; const o = bearer(world, v); delete v.lash; v.settled = false; if (o && exact(o) && !o.down) loosen(o, v); world.emit({ type: 'clank', x: v.x, y: v.y + 0.4, z: v.z }); return null; }
/** Нахил підлоги носія в осях авто, повернутого на a. */
const slant = (o, a) => { const s = Math.sin(a), c = Math.cos(a), P = o.pitch ?? 0, R = lean(o); return [P * c - R * s, R * c + P * s]; };
/** Авто на борту, що летить, лишається без ременів. */
function loosen(o, v, vx = 0, vz = 0) { const a = v.yaw - o.yaw, [P, R] = slant(o, a); v.lash = { k: 'r', uid: o.uid, ...inward(o, v.x, v.y, v.z), yaw: a, free: true, vx, vz, vy: 0, w: 0, dp: v.pitch - P, dr: v.roll - R, ux: o.vx ?? 0, uz: o.vz ?? 0 }; v.settled = false; }
/** Злетіли: незакріплені авто далі живуть у відсіку самі. Повертає, скільки таких. */
export function freeAll(world, o) { let n = 0; for (const v of cargoOf(world, o).aboard) if (!v.lash) { loosen(o, v); n++; } return n; }
/** Сіли: незакріплене авто знову звичайне. */
export function settleAll(world, o) { for (const v of world.vehicles) if (v.lash?.free && v.lash.uid === o.uid) { delete v.lash; v.settled = false; } }
/**
 * Крок незакріпленого авто в осях носія: фізика та сама (step це stepCar), лише хід береться відносно підлоги, а ривки машини штовхають авто назад. Виїхало за край рампи: падає з ходом машини. Виконується і в гравця онлайн, без випадкового.
 */
export function rollAboard(world, v, dt, step) {
  const o = bearer(world, v); if (!o || o.down) { delete v.lash; v.settled = false; return step(); }
  hug(o, v); const L = v.lash, s = Math.sin(o.yaw), c = Math.cos(o.yaw), ux = o.vx ?? 0, uz = o.vz ?? 0, jerk = (n) => Math.max(-1, Math.min(1, n)), mates = world.vehicles.filter((q) => q !== v && q.lash?.uid === o.uid), shift = (k) => { for (const q of mates) { q.vx += ux * k; q.vz += uz * k; } };
  v.vx = L.vx * c + L.vz * s - jerk(ux - L.ux); v.vz = -L.vx * s + L.vz * c - jerk(uz - L.uz); v.vy = L.vy; v.w = L.w; v.settled = false; shift(-1); step(); shift(1);
  const a = v.yaw - o.yaw, [P, R] = slant(o, a), at = inward(o, v.x, v.y, v.z), held = corners(v).concat([[v.x, v.z]]).some(([x, z]) => { const q = deckUnder(o, x, z); return q && v.y > q.y - 1.2; });
  if (held) v.lash = { k: 'r', uid: o.uid, ...at, yaw: fine(a), free: true, vx: fine(v.vx * c - v.vz * s), vz: fine(v.vx * s + v.vz * c), vy: fine(v.vy), w: fine(v.w), dp: fine(v.pitch - P), dr: fine(v.roll - R), ux: fine(ux), uz: fine(uz) }; else { delete v.lash; v.vy += o.vy ?? 0; }
  v.vx += ux; v.vz += uz;
}
/** Ставить авто на його місце на борту. */
function hug(o, v) {
  const L = v.lash, [P, R] = slant(o, L.yaw); [v.x, v.y, v.z] = outward(o, L); v.yaw = o.yaw + L.yaw; v.pitch = P + (L.dp ?? 0); v.roll = R + (L.dr ?? 0); if (L.free) return; v.vx = o.vx ?? 0; v.vz = o.vz ?? 0; v.vy = o.vy ?? 0; v.w = o.w ?? 0; v.pv = v.rv = 0; v.speed = 0; v.steer = 0; v.throttle = 0; v.settled = false;
}
export function carryCargo(world, only = null) { for (const v of world.vehicles) if (v.lash && (!only || v.lash.uid === only)) { const o = bearer(world, v); if (o) hug(o, v); else if (!world.replica) { delete v.lash; v.settled = false; } } }
/** Авто в гелікоптері: { aboard: стоять у відсіку повністю, half: одне застрягло на рампі чи в отворі }. */
export function cargoOf(world, r) {
  const aboard = [], H = HOLDS.hauler; let half = null; for (const v of world.vehicles) { if (v.lash?.uid === r.uid && v.lash.k === 'r' && !v.lash.free) { aboard.push(v); continue; } if ((v.lash && !v.lash.free) || Math.abs(v.x - r.x) > 16 || Math.abs(v.z - r.z) > 16 || Math.abs(v.y - r.y) > 3) continue;
    const at = corners(v).concat([[v.x, v.z]]).map(([x, z]) => deckUnder(r, x, z)); if (!at.some((q) => q && v.y > q.y - 0.5)) continue; if (within(r, v, H)) aboard.push(v); else half = v; }
  return { aboard, half };
}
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
