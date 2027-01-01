import { inPocket } from './breachdata.js';
import { clamp, makeRng } from './rng.js';
import { BOLT, WEATHER, YEAR } from './config.js';
import { airAt, frostOf, seasonAt } from './season.js';
import { smash } from './damage.js';
import { buildingAt } from './senses.js';

/*
 * Погода: fall це хмара, з якої щось сиплеться (0..1), а rain і snowing рахуються з неї й температури. fog туман, wind вітер, snow сніговий покрив, thunder гроза.
 * kind: clear | rain | thunder | fog | wind | blizzard. film мокра дорога, mud багно.
 */
export const makeWeather = () => ({ kind: 'clear', rain: 0, fall: 0, to: 0, next: 0, film: 0, mud: 0, fog: 0, wind: 0.2, snowing: 0, snow: 0 });
/**
 * Розклад на ігрову добу: null (цілий день ясно) або { kind, at, till } у годинах світу. Залежить лише від зерна, дня й пори року, тож нічого не зберігається.
 * Негода вміщується в одну добу, а першого дня не починається раніше полудня.
 */
export function planWeather(world, day = Math.floor(world.time / 24)) {
  const W = WEATHER, r = makeRng((world.map.cfg.seed ?? 0) * 977 + day * 7919 + 13), id = seasonAt({ time: day * 24 + 12, yearAt: world.yearAt }).id; if (!r.chance(W.chance[id])) return null;
  const O = Object.entries(W.odds[id]); let n = r.range(0, O.reduce((a, [, v]) => a + v, 0)), kind = O[0][0]; for (const [k, v] of O) { kind = k; if ((n -= v) <= 0) break; }
  const last = r.range(...W.last), at = day * 24 + r.range(day === 0 ? 12 : 0, 24 - last); return { kind, at, till: at + last };
}
/** Чого чекати: погода зараз чи найближча за розкладом. */
export function comingWeather(world) { const d = Math.floor(world.time / 24); return [planWeather(world, d), planWeather(world, d + 1)].find((P) => P && P.till > world.time) ?? null; }
/** Наскільки сильно. */
export function setWeather(w, kind, rng) {
  w.kind = kind; w.next = 0;
  w.to = kind === 'rain' ? rng.range(0.45, 1) : kind === 'thunder' ? rng.range(0.75, 1) : kind === 'blizzard' ? 1 : 0; w.fogTo = kind === 'fog' ? rng.range(0.55, 1) : 0; w.windTo = { wind: 0.95, thunder: 0.8, blizzard: 1, rain: 0.45, fog: 0.05 }[kind] ?? rng.range(0.1, 0.35); w.bolt = rng.range(...BOLT.gap);
}
/** w.next: скільки секунд погоду тримає чит (чи тест); далі вона йде за розкладом. */
export function stepWeather(world, dt) {
  const w = world.weather, r = world.rng, S = seasonAt(world); w.fall ??= w.rain;
  if (w.next > 0) w.next -= dt; else { const P = planWeather(world), kind = P && world.time >= P.at && world.time < P.till ? P.kind : 'clear'; if (w.kind !== kind) setWeather(w, kind, r); }
  const ease = (k, to, s) => { w[k] = (w[k] ?? 0) + clamp((to ?? 0) - (w[k] ?? 0), -dt * s, dt * s); }; ease('fall', w.to, 0.05); ease('fog', w.fogTo, 0.018); ease('wind', w.windTo, 0.03);
  const air = airAt(world), ice = frostOf(air); w.rain = w.fall * (1 - ice); w.snowing = w.fall * ice;
  w.film = clamp((w.film ?? 0) + (w.rain > 0.08 ? w.rain * 0.045 : -0.007) * dt, 0, 1); w.mud = clamp((w.mud ?? 0) + (w.rain > 0.08 ? w.rain * 0.0075 : -0.0018) * dt, 0, 1);
  const deep = clamp((-S.temp - 2) * 0.16, 0, 0.7); w.snow = clamp((w.snow ?? 0) + (w.snowing > 0.05 ? w.snowing * YEAR.settle : 0) * dt - (air > 1 ? (air - 1) * YEAR.melt + w.rain * YEAR.melt * 6 : 0) * dt + (w.snow < deep ? YEAR.settle * 0.35 * dt : 0), 0, 1); if (air > 1 && w.snow > 0.04) w.mud = Math.max(w.mud, Math.min(0.55, w.snow));
  if (w.kind === 'thunder' && w.fall > 0.35 && w.rain > 0.2 && (w.bolt -= dt) < 0) { w.bolt = r.range(...BOLT.gap); strike(world); }
}
/** Блискавка: здебільшого далеко, часом поруч у дерево. */
export function strike(world, close = false) {
  const r = world.rng, ps = [...world.players.values()].filter((p) => p.alive && !inPocket(p.x)); if (!ps.length) return null; const p = r.pick(ps), a = r.range(0, 6.283), near = close || r.chance(BOLT.near), d = near ? r.range(28, 110) : 200 + r.range(0, 1) ** 1.6 * 2200; let x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, tree = null;
  if (near) { tree = world.map.trees.filter((t) => t.brk !== undefined && !world.broken.has(t.brk) && Math.hypot(t.x - p.x, t.z - p.z) > 14 && Math.hypot(t.x - x, t.z - z) < 45).sort((m, n) => n.s - m.s)[0]; if (tree) { x = tree.x; z = tree.z; } }
  const y = world.map.terrain.height(x, z); world.emit({ type: 'bolt', x, y, z, far: true, k: r.range(0.6, 1) }); if (!near) return { x, z };
  if (tree) { smash(world, tree.brk, Math.cos(a), Math.sin(a), 6); (world.blazes ??= []).push({ id: world.newId(), x, y: y + 0.05, z, r: 1.3, t: BOLT.burn, tick: 0 }); } world.noise(x, z, BOLT.noise);
  for (const q of ps) { const e = Math.hypot(q.x - x, q.z - z); if (e < BOLT.r && !buildingAt(world, q.x, q.z, q.y) && q.vehicle === null) world.hurt(q, BOLT.damage * (1 - e / BOLT.r), 'bolt'); } return { x, z, tree };
}
