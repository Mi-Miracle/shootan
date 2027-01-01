import { clamp } from './rng.js';
import { BLAST, ROCKETS } from './config.js';
import { outOf, toHull } from './hold.js';
import { rideOf } from './rides.js';
import { countItem, trunkCount, trunkTake } from './inventory.js';
import { explode, struck } from './blasts.js';

/*
 * Некеровані ракети «Ґедзя»: два блоки на крильцях (r.rockL, r.rockR скільки лишилося), пускає пілот ЛКМ, по черзі з лівого й правого.
 * Летять туди, куди дивиться пілот, але блок повертається на підвісі лише трохи (ROCKETS.side, up, down), далі треба вести носом машину.
 * Ракета в польоті лежить у world.darts (лише сервер), на екрані її веде rockets3d.js із події volley за тим самим кроком advance. У збереження не йде: живе кілька секунд.
 */
/** Блок: [вбік, вгору, назад] від землі під машиною, half пів довжини. */
export const POD = { x: 1.62, y: 1.24, z: 1.6, half: 0.49 };
/** Пілот машини з ракетами. */
export const rocketeer = (p) => p.ride?.kind === 'gunship' && p.ride.seat === 0 && !p.ride.go;
const isRocket = (i) => i.item === 'airrocket';
const look = (p) => { const c = Math.cos(p.pitch); return [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c]; };
/** Напрям осі машини у світі. */
const outward = (S, a, b) => { const c = Math.cos(b); return outOf({ x: 0, y: 0, z: 0, yaw: S.yaw, pitch: S.pitch, lean: S.lean }, -Math.sin(a) * c, Math.sin(b), -Math.cos(a) * c); };
/** Куди повернуто блоки: [убік (ліворуч +), угору] в осях машини, третє: наскільки погляд вийшов за межі. S стан машини. */
export function bearing(S, yaw, pitch) {
  const d = toHull({ x: 0, y: 0, z: 0, yaw: S.yaw, pitch: S.pitch, lean: S.lean }, ...look({ yaw, pitch })), a = Math.atan2(-d[0], -d[2]), b = Math.asin(clamp(d[1], -1, 1)), R = ROCKETS, A = clamp(a, -R.side, R.side), B = clamp(b, -R.down, R.up); return [A, B, Math.max(Math.abs(a - A), Math.abs(b - B))];
}
/** Початок польоту: звідки й з якою швидкістю. */
function start(S, side, a, b) { const [x, y, z] = outOf(S, side * POD.x, POD.y, POD.z - POD.half - 0.5), d = outward(S, a, b); return { x, y, z, vx: d[0] * ROCKETS.speed + (S.vx ?? 0), vy: d[1] * ROCKETS.speed + (S.vy ?? 0), vz: d[2] * ROCKETS.speed + (S.vz ?? 0), t: 0 }; }
/** Крок ракети: рівно, трохи провисаючи. */
export function advance(q, dt) { q.vy -= ROCKETS.fall * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.t += dt; }
/** Куди впадуть ракети, якщо пустити зараз: точка й чи є там у що влучити. Для прицілу пілота. */
export function landing(world, p) {
  const S = p.ride, [a, b] = bearing(S, p.yaw, p.pitch), q = start(S, 0, a, b), dt = 0.25;
  while (q.t < ROCKETS.fuse) { const v = Math.hypot(q.vx, q.vy, q.vz), h = world.map.col.raycast(q.x, q.y, q.z, q.vx / v, q.vy / v, q.vz / v, v * dt); if (h && h.t < v * dt) return { x: q.x + q.vx / v * h.t, y: q.y + q.vy / v * h.t, z: q.z + q.vz / v * h.t, hit: true }; advance(q, dt); }
  return { x: q.x, y: q.y, z: q.z, hit: false };
}

/** Пуски пілота: щокроку, поки тримає ЛКМ. Лише сервер. */
export function stepPods(world, p, dt) {
  const S = p.ride, r = rideOf(world, p), fresh = p.input.fire && !p.trigger; p.trigger = p.input.fire; if (!r || !p.input.fire || p.cool > 0 || p.action) return;
  const n = (r.rockL ?? 0) + (r.rockR ?? 0); if (!n) { if (fresh) { world.emit({ type: 'empty', player: p.id }); if (S.down && !(S.rpm > 0.1)) startPods(world, p); else world.say(p, 'Ракет немає: сядь, заглуши двигун і натисни G'); } return; }
  const side = (r.rockL ?? 0) >= (r.rockR ?? 0) ? -1 : 1, k = side < 0 ? 'rockL' : 'rockR'; if (!p.cheat?.ammo) r[k]--; p.cool = ROCKETS.rate;
  const [a, b] = bearing(S, p.yaw, p.pitch), R = world.rng, w = Math.sqrt(R.next()) * ROCKETS.spread * Math.PI / 180, q = R.range(0, 6.283), o = start(S, side, a + Math.cos(q) * w, b + Math.sin(q) * w);
  (world.darts ??= []).push({ ...o, by: p.id, ride: r.uid }); world.emit({ type: 'volley', player: p.id, side, ...o }); world.noise(o.x, o.z, ROCKETS.noise, p);
}
/** Ракети в польоті. */
export function stepDarts(world, dt) {
  if (!world.darts?.length) return; world.darts = world.darts.filter((q) => {
    const v = Math.hypot(q.vx, q.vy, q.vz), hit = struck(world, q, v * dt, q.ride); if (!hit) { advance(q, dt); if (q.t < ROCKETS.fuse) return true; } explode(world, q.x, q.y, q.z, BLAST.airrocket, world.players.get(q.by), 'airrocket'); return false;
  });
}

// ---------- заряджання ----------
/** G на землі: ракети з багажника машини (і зі скринь у ньому), тоді з речей. */
export function startPods(world, p) {
  const r = rideOf(world, p); if (!r || p.action) return; if (!p.ride.down || p.ride.rpm > 0.1) return world.say(p, 'Ракети заряджають на землі із заглушеним двигуном'); const room = ROCKETS.pod * 2 - (r.rockL ?? 0) - (r.rockR ?? 0); if (room < 1) return world.say(p, 'Обидва блоки повні');
  const n = Math.min(room, trunkCount([r.cargo], isRocket) + countItem(p, 'airrocket')); if (!n) return world.say(p, 'Потрібні некеровані ракети: у багажнику або з собою'); p.action = { type: 'pods', t: 0, dur: 1.5 + n * ROCKETS.load, label: 'Заряджаю ракети' }; world.emit({ type: 'reload', player: p.id, dur: p.action.dur });
}
export function finishPods(world, p) {
  const r = rideOf(world, p); if (!r || !rocketeer(p)) return; const have = [r.rockL ?? 0, r.rockR ?? 0], room = ROCKETS.pod * 2 - have[0] - have[1]; let n = trunkTake([r.cargo], isRocket, room); if (n < room) n += world.spend(p, 'airrocket', room - n); world.tidy(p);
  while (n-- > 0) have[have[0] <= have[1] ? 0 : 1]++; [r.rockL, r.rockR] = have; world.emit({ type: 'click', player: p.id }); checkPods(world, p, r);
}
/** Скільки ракет лишилося, на око. */
export function checkPods(world, p, r) { const k = ((r.rockL ?? 0) + (r.rockR ?? 0)) / (ROCKETS.pod * 2); world.say(p, !k ? 'Блоки порожні' : k >= 1 ? 'Обидва блоки повні' : k < 0.2 ? 'Ракет лише кілька' : k < 0.5 ? 'Менше половини ракет' : 'Понад половина ракет'); }
