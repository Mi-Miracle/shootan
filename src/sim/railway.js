import { RAILWAY } from './config.js';
import { fill } from './boxes.js';
import { makePerson, foeOf } from './people.js';
import { CONSIST, LAYOUT, LINES, SPOTS, WAGONS, spot, tail, trackOf, trainGap } from './railline.js';
export { carsOf, pushFromTrain, seatAt, trackOf, trainGap } from './railline.js';
import { hash2, clamp } from './rng.js';
import { news, campOf } from './war.js';

/*
 * Залізниця через усю Зону. Їздять нею угруповання: у кожного свій відрізок (LINES), своя машина й люди, на кінцях і посередині полустанки (halt).
 * world.trains: { uid, kind, line, side, s: відстань по колії, v (зі знаком), way: куди їде, wait: ігровий час відправлення, men: скільки людей, live: чи вони зараз у світі, hp, crew: місце → гравець, cargo }.
 * Вагони стоять на колії там, де їх ставить carsOf(), це рахують однаково симуляція й екран. Перший вагон дивиться в бік зростання s і не розвертається: назад їдуть задом.
 * Далеко від гравців потяг це один запис; ближче за RAILWAY.show на ньому стають люди (z.rail: { uid, i }). Злазити вони не злазять: стріляють із платформи й відходять.
 * Своїх і чужих, але не ворогів, підвезуть: на платформі є місця (RIDES[kind].rail, місце 0 це машиніст). Вантаж дістанеться тому, хто здолав екіпаж.
 */
/** Де стоять люди екіпажу: вагон, вбік, уздовж (назад додатно), куди дивиться. Перший веде. */
const POSTS = { drezyna: [[0, 0.5, -0.9, 0], [0, -0.85, 1.9, 1.7], [0, 0.85, 2.1, -1.7]], train: [[0, 0.55, 1.1, 0], [1, -0.9, -3.7, 1.6], [1, 0.9, -3.4, -1.6], [1, -0.9, 3.8, 1.8], [1, 0.9, 3.6, -1.8]] };

// ---------- люди ----------
export const crewOf = (world, t) => world.zombies.filter((z) => z.rail?.uid === t.uid && z.state !== 'dead');
/** Ставить людину екіпажу на її місце; решту (зір, стрільбу) робить stepPerson. */
export function onRail(world, z) {
  const t = world.trains.find((q) => q.uid === z.rail.uid), P = t && POSTS[t.kind][z.rail.i]; if (!P) { delete z.rail; return null; } const [d, c] = LAYOUT[t.kind][P[0]], C = { kind: c, ...trackOf(world.map).pose(t.s - d, WAGONS[c].l) }; [z.x, z.y, z.z] = spot(C, P[1], P[2]); z.vx = z.vz = z.vy = 0; z.grounded = true; z.pace = 0; z.homeX = z.x; z.homeZ = z.z; return C.yaw + P[3] + (z.rail.i ? 0 : t.v < -0.1 ? Math.PI : 0);
}
function board(world, t) {
  const S = { key: `rail:${t.line}`, side: t.side, kind: 'rail', x: t.x, z: t.z, n: t.men, tx: t.x, tz: t.z, next: 0, foes: new Set(t.foes ?? []), group: { id: 9000 + t.uid, goal: 'rail', stay: 1, x: t.x, z: t.z } };
  for (let i = 0; i < t.men; i++) { const z = makePerson(world, t.side, t.x, t.z, S, i); z.rail = { uid: t.uid, i }; world.zombies.push(z); onRail(world, z); } t.live = true;
}
function hideCrew(world, t) { const l = crewOf(world, t); t.men = l.length; if (l[0]) t.foes = [...l[0].squad.foes]; world.zombies = world.zombies.filter((z) => z.rail?.uid !== t.uid || z.state === 'dead'); t.live = false; }

// ---------- гравець ----------
/** Чому не можна залізти, або null. */
export function trainTrouble(world, t, p) {
  if (t.hp <= 0) return 'Розбито: далі це не поїде'; if (!t.men) return 'Вести нікому: екіпаж загинув'; if (Math.abs(t.v) > RAILWAY.hop) return 'Зачекай, поки зупиниться'; const z = crewOf(world, t)[0]; if (z ? foeOf(z, p) : t.side === 'bandit') return 'Вони тебе не візьмуть'; return Object.keys(t.crew).length >= SPOTS[t.kind].length ? 'Місць немає' : null;
}
/** Вантаж чіпати можна, лише коли на варті нікого. */
export const looseCargo = (t) => !t.men;

// ---------- рух ----------
/** Чит-меню: приганяє найближчу машину цього виду туди, де її відрізок колії найближчий до гравця. Повертає потяг або null. */
export function bringTrain(world, kind, p) {
  const K = trackOf(world.map); if (!K) return null; let best = null; for (const t of world.trains) { if (t.kind !== kind) continue; const l = stopsOf(world, t), s = clamp(K.near(p.x, p.z), Math.min(...l), Math.max(...l)), [x, z] = K.at(s), d = Math.hypot(x - p.x, z - p.z); if (!best || d < best.d) best = { t, s, d, x, z }; } if (!best) return null;
  const { t, s } = best, l = stopsOf(world, t); if (t.live) hideCrew(world, t); for (const id of Object.values(t.crew)) { const q = world.players.get(id); if (q) delete q.ride; } if (!t.men || t.hp <= 0) { Object.assign(t, makeTrain(world, LINES.find((q) => q.id === t.line), 0), { uid: t.uid, side: t.side }); delete t.lost; delete t.burn; delete t.foes; }
  Object.assign(t, { s, v: 0, crew: {}, wait: world.time + 0.15, to: l.reduce((m, q) => (Math.abs(q - s) < Math.abs(m - s) ? q : m)) }); put(world, t); return best;
}
const stopsOf = (world, t) => { const K = trackOf(world.map); return (K.stops ??= {})[t.line] ??= LINES.find((l) => l.id === t.line).stops.map(([x, z]) => K.near(x, z)); };
const put = (world, t) => { const c = trackOf(world.map).pose(t.s, WAGONS[CONSIST[t.kind][0]].l); t.x = c.x; t.y = c.y; t.z = c.z; t.yaw = c.yaw; };
function makeTrain(world, L, i) {
  const t = { uid: world.newId(), kind: L.kind, line: L.id, side: L.side, s: 0, v: 0, way: i % 2 ? -1 : 1, wait: world.time + 0.02 + hash2(i, world.map.cfg.seed, 71) * 0.1, men: POSTS[L.kind].length, live: false, hp: RAILWAY.hp[L.kind], crew: {}, name: L.kind === 'train' ? 'Мотовоз «Сторожі»' : 'Мотодрезина', pockets: L.kind === 'train' ? [10, 8] : [8, 5], cargo: null }; const l = stopsOf(world, t); t.s = l[Math.floor(hash2(i, 5, world.map.cfg.seed) * l.length)]; t.to = t.s; put(world, t); return t;
}
/** Вантаж з'являється, коли до нього вперше дістались. */
function stow(world, t) { if (t.cargo) return; t.cargo = []; fill(world, t, t.kind === 'train' ? ['military', 'military', 'soldier', 'medical', 'garage', 'kitchen'] : t.side === 'bandit' ? ['garage', 'pockets', 'military', 'kitchen'] : ['garage', 'hunter', 'kitchen', 'medical'], t.kind === 'train' ? [10, 15] : [5, 9], 'garage', 0); }
const ahead = (world, t) => t.way > 0 ? WAGONS[CONSIST[t.kind][0]].l / 2 : tail(t.kind);
/** Що лежить чи стоїть на колії попереду: [відстань, що]. */
function look(world, t, far) {
  const K = trackOf(world.map), d0 = ahead(world, t), list = [...world.vehicles, ...world.rides].filter((v) => Math.hypot(v.x - t.x, v.z - t.z) < far + 60), who = [...world.players.values()].filter((p) => p.alive && p.vehicle === null && !p.ride && Math.hypot(p.x - t.x, p.z - t.z) < far + 60); let block = Infinity, man = Infinity;
  if (!list.length && !who.length) return [block, man]; for (let d = 0; d < far; d += 1.6) { const [x, z] = K.at(t.s + t.way * (d0 + d)); if (block === Infinity && list.some((v) => Math.hypot(v.x - x, v.z - z) < (v.type ? 3.1 : 1.8))) block = d; if (man === Infinity && who.some((p) => Math.hypot(p.x - x, p.z - z) < 1.9)) man = d; if (block < Infinity) break; } return [block, man];
}
/** Хто під колесами. */
function strike(world, t) {
  const v = Math.abs(t.v); if (v < 1.5) return; const d = ahead(world, t) - 0.2, [x, z] = trackOf(world.map).at(t.s + t.way * d), s = Math.sign(t.v), fx = -Math.sin(t.yaw) * s, fz = -Math.cos(t.yaw) * s, in_ = (o) => Math.abs(o.x - x) < 2.4 && Math.abs(o.z - z) < 2.4 && Math.hypot(o.x - x, o.z - z) < 1.75 && Math.abs(o.y - t.y) < 1.6;
  for (const z0 of [...world.zombies]) if (z0.state !== 'dead' && !z0.rail && in_(z0)) { world.hurtZombie(z0, v * RAILWAY.hit, { id: null, kills: 0, x: t.x, z: t.z }, fx, fz, 3); world.emit({ type: 'thump', x: z0.x, y: z0.y + 0.9, z: z0.z }); }
  for (const a of [...world.animals]) if (a.state !== 'dead' && in_(a)) { world.hurtAnimal(a, v * RAILWAY.hit, { id: null, kills: 0, x: t.x, z: t.z }, fx, fz); world.emit({ type: 'thump', x: a.x, y: a.y + 0.6, z: a.z }); }
  for (const p of world.players.values()) if (p.alive && p.vehicle === null && !p.ride && !(p.rammed > world.ticks) && in_(p)) { p.rammed = world.ticks + 60; world.hurt(p, v * RAILWAY.hit, 'train', true); p.vx = fx * v * 0.8 + fz * 3; p.vz = fz * v * 0.8 - fx * 3; p.vy = 3; world.emit({ type: 'thump', x: p.x, y: p.y + 0.9, z: p.z }); }
}
/** Вибух поруч: рейки цілі, а машина ні. */
export function joltTrains(world, x, y, z, B) { for (const t of world.trains ?? []) if (t.hp > 0 && B.dmg && Math.hypot(t.x - x, t.z - z) < 45) { const d = trainGap(world.map, t, { x, z }); if (d > B.r * 0.6) continue; t.hp = Math.max(0, t.hp - B.dmg * (1 - d / B.r)); if (!t.hp) { t.burn = world.time + 0.25; news(world, `Підірвано ${t.kind === 'train' ? 'мотовоз' : 'дрезину'}: колія стоїть`, t.x, t.z); } } }
/** Де передні колеса: міна на рейках (traps.js). */
export const railFront = (world, t) => trackOf(world.map).at(t.s + t.way * (ahead(world, t) - 0.6));
export function stepRail(world, dt) {
  const K = trackOf(world.map); if (!K || world.replica || !world.life) return; const R = RAILWAY; if (!world.trains.length) world.trains = LINES.map((l, i) => makeTrain(world, l, i)); const calm = world.storm.phase === 'calm';
  for (const t of world.trains) {
    const L = LINES.find((l) => l.id === t.line), stops = stopsOf(world, t); let near = Infinity; for (const p of world.players.values()) near = Math.min(near, Math.hypot(p.x - t.x, p.z - t.z));
    for (const [s, id] of Object.entries(t.crew)) { const q = world.players.get(id); if (!q || !q.alive || q.ride?.uid !== t.uid) { delete t.crew[s]; if (q && !q.alive) delete q.ride; } }
    if (!t.live && t.men && near < R.show) board(world, t); else if (t.live && near > R.hide) hideCrew(world, t); if (t.live && (t.countIn = (t.countIn ?? 0) - dt) < 0) { t.countIn = 0.4; t.men = crewOf(world, t).length; if (!t.men) { t.live = false; t.lost = world.time; news(world, `${t.kind === 'train' ? 'Мотовоз' : 'Дрезина'} без екіпажу стоїть на колії`, t.x, t.z); } }
    if ((!t.men || t.hp <= 0) && near < R.show) stow(world, t); if (t.hp <= 0) t.lost ??= world.time;
    if (t.lost !== undefined && world.time - t.lost > R.back && near > R.hide) { const side = t.side; Object.assign(t, makeTrain(world, L, LINES.indexOf(L)), { uid: t.uid, side, crew: {} }); delete t.lost; delete t.burn; delete t.foes; continue; } // своя сторона приганяє іншу машину
    const drive = t.men > 0 && t.hp > 0; let goal = 0; if (drive) {
      if (t.wait !== undefined && t.wait !== null) { const hot = t.live && crewOf(world, t).some((z) => z.state === 'chase'); if ((world.time > t.wait || hot) && calm) { t.wait = null; const i = stops.reduce((m, s, k) => (Math.abs(s - t.s) < Math.abs(stops[m] - t.s) ? k : m), 0); if (!stops[i + t.way]) t.way = -t.way; t.to = stops[i + t.way]; if (near < 400) world.emit({ type: 'toot', x: t.x, y: t.y + 2, z: t.z, kind: t.kind, n: 2 }); } }
      else { const left = (t.to - t.s) * t.way; goal = R.speed[t.kind]; let room = left; if (near < 260) { if ((t.lookIn = (t.lookIn ?? 0) - dt) < 0) { t.lookIn = 0.2; [t.block, t.man] = look(world, t, 90); } room = Math.min(room, (t.block ?? Infinity) - 5); if (t.man < 70 && !(t.tooted > world.time)) { t.tooted = world.time + R.toot; world.emit({ type: 'toot', x: t.x, y: t.y + 2, z: t.z, kind: t.kind, n: 3 }); world.noise(t.x, t.z, 120, null); } const pal = t.man < 60 && t.live && [...world.players.values()].some((p) => p.alive && Math.hypot(p.x - t.x, p.z - t.z) < 80 && !foeOf(crewOf(world, t)[0] ?? { side: t.side }, p)); if (pal) room = Math.min(room, t.man - 6); }
        goal = Math.min(goal, Math.sqrt(Math.max(0, 2 * R.brake * 0.8 * room))); if (left < 0.6) { goal = 0; t.v = 0; t.wait = world.time + R.stay; halt(world, t); } }
    }
    const want = goal * t.way, a = Math.abs(want) < Math.abs(t.v) || !drive ? drive ? R.brake : R.coast : R.pull; t.v += clamp(want - t.v, -a * dt, a * dt); if (Math.abs(t.v) < 0.02 && !goal) t.v = 0; t.on = drive; if (t.v) { t.s += t.v * dt; put(world, t); if (near < 200) { strike(world, t); } }
    if (near < 260 && (t.noiseIn = (t.noiseIn ?? 0) - dt) < 0) { t.noiseIn = 1; if (t.on) world.noise(t.x, t.z, t.v ? 75 : 30, null); }
  }
}
/** Зупинка: своїм у найближчому таборі підвозять людину. */
function halt(world, t) { const W = world.war; if (!W || t.side !== 'order' && t.side !== 'free') return; for (const [k, c] of Object.entries(W.camps)) if (c.side === t.side && c.n < campOf(world, k).n && world.rng.chance(0.25)) { c.n++; break; } }
export const trainWord = (world, t, p) => { const no = trainTrouble(world, t, p); return no ? `${t.name}: ${no[0].toLowerCase()}${no.slice(1)}` : `Залізти на платформу: ${t.name}`; };

