import { CLIMB, PLAYER, SENSES } from './config.js';
import { smash, panesOnRay } from './damage.js';
import { carTop, trailerTop } from './decks.js';
import { burden, bulky } from './inventory.js';
import { ease } from './skills.js';
import { carryMantle, deckOf, poseOf } from './aboard.js';

/*
 * Залазання: Пробіл біля плити, паркана, контейнера, авто чи підвіконня підтягує нагору, а через тонку перешкоду переносить на той бік.
 * Стан p.mantle: звідки (sx, sy, sz), куди (x, y, z), край під руками (ex, ey, ez), t із dur, over: перелазить.
 * На авто, що їде, лізти можна лише по ньому самому: край і гравець їдуть разом (m.car, m.pose, aboard.js).
 * Виконується і на екрані гравця онлайн, тож без випадкового; справжні наслідки лише через emit, say, noise.
 */
const over = (c, x, z, m) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + m : x > c.minX - m && x < c.maxX + m && z > c.minZ - m && z < c.maxZ + m);
/** Чи поміститься зігнуте тіло ногами на висоті y. */
const room = (world, x, y, z, h = CLIMB.room) => !world.map.col.near(x, z, 0.5).some((c) => c.maxY > y + 0.05 && c.minY < y + h && over(c, x, z, CLIMB.slim));
/** Усі горішні площини в точці: [висота, авто чи причіп]. */
function tops(world, x, z) {
  const out = []; for (const c of world.map.col.near(x, z, 0.5)) if (!c.tree && over(c, x, z, 0.12)) out.push([c.maxY, null]);
  for (const v of world.vehicles) if (Math.abs(v.x - x) < 5 && Math.abs(v.z - z) < 5) { const h = carTop(v, x, z); if (h !== null) out.push([h, v]); }
  for (const r of world.rides) if (r.kind === 'trailer' && Math.abs(r.x - x) < 2 && Math.abs(r.z - z) < 2) { const h = trailerTop(r, x, z); if (h !== null) out.push([h, r]); }
  return out.sort((a, b) => a[0] - b[0]);
}
/** На що можна залізти просто перед гравцем: { x, y, z, ex, ey, ez, over } або null. */
export function findLedge(world, p) {
  if (p.vehicle !== null || p.ride || p.climb || p.sit || p.swim === 2 || p.prone || p.down > 0) return null;
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), low = p.y + (p.grounded ? PLAYER.step + 0.03 : 0.25), high = p.y + (p.grounded ? CLIMB.high : CLIMB.air), at = (d) => [p.x + fx * d, p.z + fz * d], deck = deckOf(world, p), rolls = deck && Math.abs(deck.speed ?? deck.v ?? 0) > 1;
  for (const d of CLIMB.look) {
    const [ex, ez] = at(d), all = tops(world, ex, ez); if (!all.some(([y]) => y > low)) continue;
    for (const [ey, on] of all) {
      if (ey <= low) continue; if (ey > high) return null;
      if (on ? on !== deck && (rolls || Math.abs(on.speed ?? on.v ?? 0) > 1) : rolls) continue; if (on) { const [x, z] = at(d + 0.3), h = on.type ? carTop(on, x, z) : trailerTop(on, x, z), y = h !== null && Math.abs(h - ey) < 0.5 ? h : ey, X = y === ey && h === null ? ex : x, Z = X === ex ? ez : z; if (room(world, X, y, Z) && room(world, p.x, ey, p.z)) return { x: X, y, z: Z, ex, ey, ez, over: false, on }; continue; }
      if (!room(world, ex, ey, ez) || !room(world, p.x, ey, p.z)) continue;
      const [bx, bz] = at(d + CLIMB.thin), behind = Math.max(world.map.terrain.floor(bx, bz, ey), ...tops(world, bx, bz).filter(([y]) => y <= ey + 0.05).map(([y]) => y)), drop = ey - behind;
      if (drop > PLAYER.step && drop < CLIMB.drop && room(world, bx, ey, bz)) return { x: bx, y: ey + 0.02, z: bz, ex, ey, ez, over: true };
      const [ix, iz] = at(d + 0.18), firm = drop <= 0.05 && room(world, ix, ey, iz); return { x: firm ? ix : ex, y: ey, z: firm ? iz : ez, ex, ey, ez, over: false };
    }
    return null;
  }
  return null;
}
/** Чому зараз не вилізе, або null. */
export function climbTrouble(p, up) {
  if (burden(p) && bulky(p.gear.carry)) return 'З великою річчю в руках не вилізеш'; if (p.haul || p.cart) return 'Спершу звільни руки';
  if (p.broken) return 'Зі зламаною ногою не вилізеш'; if (p.arm && up > CLIMB.oneArm) return 'Зі зламаною рукою так високо не підтягнешся';
  return p.stamina < CLIMB.tire ? 'Бракує сил: віддихайся' : null;
}
/** Пробіл: береться за край, якщо він є. Повертає true, коли стрибати вже не треба. */
export function tryMantle(world, p, fast = false) {
  if (p.snag || p.action) return false; const found = findLedge(world, p); if (!found) return false; const { on = deckOf(world, p), ...L } = found; const up = L.ey - p.y, no = climbTrouble(p, up); if (no) { if (p.grounded && up > 0.9) world.say(p, no); return false; }
  const quick = L.over && fast && up < 1.25, dur = (CLIMB.base + Math.max(0, up) * CLIMB.per) * (quick ? 0.6 : 1) * (p.arm || p.knit ? 1.4 : 1) * ease(p, 'endure', 'drain');
  p.mantle = { ...L, sx: p.x, sy: p.y, sz: p.z, t: 0, dur, quick, ...(on && { car: { k: on.type ? 'v' : 'r', uid: on.uid }, pose: poseOf(on) }) }; p.on = null; p.stamina = Math.max(0, p.stamina - (CLIMB.tire + Math.max(0, up) * CLIMB.tireUp) * ease(p, 'endure', 'drain')); p.vx = p.vy = p.vz = 0; p.grounded = false; p.crouched = false; p.landing = 0; p.emote = null;
  world.emit({ type: 'mantle', player: p.id, x: L.ex, y: L.ey, z: L.ez, up }); world.noise(p.x, p.z, SENSES.land * CLIMB.loud * world.quietness(p), p); return true;
}
const soft = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Крок підтягування: спершу вгору, тоді вперед. */
export function stepMantle(world, p, dt) {
  const m = p.mantle, was = m.t; carryMantle(world, m); m.t += dt; const k = Math.min(1, m.t / m.dur), up = soft(k / 0.68), on = soft((k - 0.42) / 0.58), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  p.x = m.sx + (m.x - m.sx) * on; p.z = m.sz + (m.z - m.sz) * on; p.y = m.sy + (m.y - m.sy) * up; p.vx = p.vy = p.vz = 0; p.pace = 0; p.landing = 0; p.grounded = false; p.crouched = !m.quick && k > 0.35 && k < 0.95;
  if (was === 0) for (const y of [0.3, 0.9]) for (const q of panesOnRay(world, m.sx, m.ey + y, m.sz, m.x - m.sx, 0, m.z - m.sz, 1)) if (q.mat === 'glass') smash(world, q.id, fx, fz, 3, p); // скло у вікні вибиває собою
  if (k < 1) return; p.mantle = null; if (m.over) { const v = m.quick ? 4.2 : 1.8, l = Math.hypot(m.x - m.sx, m.z - m.sz) || 1; p.vx = (m.x - m.sx) / l * v; p.vz = (m.z - m.sz) / l * v; } else { p.grounded = true; if (!room(world, p.x, p.y, p.z, PLAYER.height)) p.crouched = true; }
}
