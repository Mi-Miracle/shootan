import { BEAST, MUTANT } from './config.js';
import { buildingAt } from './senses.js';
import { putInCargo } from './inventory.js';

/*
 * Мутанти: ті самі тіла, що й зомбі (види в KINDS із mutant: true), але кожен уміє своє.
 * shade: тане в повітрі, б'є й відбігає; видно сліди, а влучання чи світло впритул його проявляють. leaper: стрибає здалеку. whisper: тисне на голову, доки бачить.
 * bloat: лопається їдкою хмарою, коли поруч ти або коли його вбито. hurler: вириває з-під ніг брилу землі (на дорозі й під дахом брилу бетону) і кидає; влучиш у нього, поки піднімає, і він її впустить.
 */
export const ABODE = { redforest: 0.2, lab: 0.16, npp: 0.12, duga: 0.1, dump: 0.08, factory: 0.05, army: 0.05, village: 0.015, city: 0.03, town: 0.02 }; // частка мутантів серед зомбі; поза місцями 0.05
export const mutantOdds = (place) => (place ? ABODE[place] ?? 0.02 : 0.05);
const HOME = { shade: [null, 'redforest', 'lab'], whisper: ['lab', 'npp', 'duga', 'city'], bloat: ['dump', 'factory', 'npp', 'redforest'], hurler: ['duga', 'army', 'factory', 'lab'], leaper: [null, 'village', 'town', 'city', 'redforest'] };
export function pickMutant(r, place) { const l = Object.entries(HOME).map(([k, p]) => [k, p.includes(place) ? 4 : 1]); let k = r.next() * l.reduce((s, q) => s + q[1], 0); for (const [n, w] of l) if ((k -= w) < 0) return n; return 'leaper'; }
export const TROPHY = { shade: 'veilgland', leaper: 'springtendon', whisper: 'thirdeye', bloat: 'bilesac', hurler: 'floatbone' };
export const trophy = (world, z) => { const t = TROPHY[z.kind]; if (t) { const it = world.make(t); putInCargo(z, it, 5, 0, 0); } };

/** Хмара, що їсть очі й легені: { x, y, z, r, t }. */
export function burst(world, z) {
  if (z.popped) return; z.popped = true; (world.clouds ??= []).push({ x: z.x, y: z.y + 0.6, z: z.z, r: MUTANT.cloud, t: MUTANT.cloudTime }); world.emit({ type: 'pop', x: z.x, y: z.y + 1, z: z.z }); world.noise(z.x, z.z, 40);
  for (const p of world.players.values()) { const d = Math.hypot(p.x - z.x, p.z - z.z); if (p.alive && d < MUTANT.cloud && p.vehicle === null) world.hurt(p, MUTANT.pop * (1 - d / MUTANT.cloud / 1.3), 'acid', false, z); }
  for (const q of world.zombies) if (q !== z && q.state !== 'dead' && Math.hypot(q.x - z.x, q.z - z.z) < 3) world.hurtZombie(q, 60, { id: null, kills: 0, x: z.x, z: z.z }, 0, 0, false);
}
/** Для гравця: хмари й тиск на голову. air: захист маски. Повертає шкоду за секунду. */
export function stepHaze(world, p, dt, air) {
  let dh = 0; p.haze = 0; if (p.vehicle === null) for (const c of world.clouds ?? []) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < c.r && Math.abs(p.y + 1 - c.y) < 2.5) { p.haze = Math.max(p.haze, 1 - d / c.r * 0.6); dh -= MUTANT.fumes * (1 - Math.min(1, air) * 0.9); } }
  const to = p.psyBy > world.ticks ? 1 : 0; p.psy = Math.max(0, Math.min(1, (p.psy ?? 0) + (to ? 0.45 : -0.6) * dt)); if (p.psy > 0.35 && to) { dh -= MUTANT.psy * p.psy; p.stamina = Math.max(0, p.stamina - 12 * dt * p.psy); } return dh;
}
export const stepClouds = (world, dt) => { if (world.clouds?.length) { for (const c of world.clouds) c.t -= dt; world.clouds = world.clouds.filter((c) => c.t > 0); } };

/** Крок здібності, поки мутант женеться. d: відстань до гравця. Повертає { speed, gx, gz, hold } або null, коли поводиться як звичайний зомбі. */
export function useGift(world, z, p, d, dt, car) {
  const r = world.rng, clear = () => world.map.col.clear(z.x, z.y + 1.3, z.z, p.x, p.y + 1.2, p.z);
  if (z.kind === 'shade') {
    if ((z.flee = (z.flee ?? 0) - dt) > 0) { const l = d || 1, s = z.id % 2 ? 1 : -1, ax = (z.x - p.x) / l, az = (z.z - p.z) / l; return { gx: z.x + (ax + az * 0.9 * s) * 6, gz: z.z + (az - ax * 0.9 * s) * 6, speed: z.speed }; }
    return null;
  }
  if (z.kind === 'leaper') {
    if (z.leap > 0) { z.leap -= dt; if (z.windup > 0) { z.windup -= dt; if (z.windup <= 0) { const T = 0.62; z.vx = (p.x + p.vx * T * 0.6 - z.x) / T; z.vz = (p.z + p.vz * T * 0.6 - z.z) / T; const l = Math.hypot(z.vx, z.vz), m = 15; if (l > m) { z.vx *= m / l; z.vz *= m / l; } z.vy = 5.4; z.grounded = false; world.emit({ type: 'leap', id: z.id, x: z.x, y: z.y, z: z.z }); } return { hold: true, still: true }; }
      if (!z.hitLeap && d < 1.5 && Math.abs(p.y - z.y) < 1.6) { z.hitLeap = true; z.cool = 1.4; world.hurt(p, r.range(...MUTANT.leap), 'zombie', r.chance(0.5), z); if (p.vehicle === null) { p.vx += z.vx * 0.5; p.vz += z.vz * 0.5; } }
      if (z.grounded && z.leap < 0.55) z.leap = 0; return { hold: true };
    }
    if ((z.leapIn = (z.leapIn ?? r.range(0, 1.5)) - dt) < 0 && d > 3.5 && d < 11 && z.grounded && z.lost < 0.5 && !car && p.y - z.y < 2 && clear()) { z.leapIn = r.range(3, 5); z.leap = 1.5; z.windup = 0.4; z.hitLeap = false; return { hold: true, still: true }; }
    return null;
  }
  if (z.kind === 'whisper') {
    if (d < MUTANT.psyRange && z.lost < 0.6 && !car && z.stun <= 0 && clear()) { if (!p.meds.calm) p.psyBy = world.ticks + 0.3; p.psyX = z.x; p.psyZ = z.z; z.cast = 0.4; return d < 6 ? null : { gx: z.x + (p.x - z.x) * 0.01, gz: z.z + (p.z - z.z) * 0.01, speed: 0.25 }; } return null;
  }
  if (z.kind === 'hurler') {
    if (z.lift > 0) {
      const was = z.lift; z.lift -= dt; if (z.stun > 0) { z.lift = 0; return null; } // влучили: упустив
      if (was > MUTANT.rip && z.lift <= MUTANT.rip) { const l = d || 1; world.emit({ type: 'dig', id: z.id, soil: z.soil, x: z.x + (p.x - z.x) / l * 0.8, y: z.y, z: z.z + (p.z - z.z) / l * 0.8 }); world.noise(z.x, z.z, 30); }
      if (z.lift <= 0 && clear()) hurl(world, z, p, d); return { gx: z.x + (p.x - z.x) * 0.01, gz: z.z + (p.z - z.z) * 0.01, speed: 0.1 };
    }
    if ((z.liftIn = (z.liftIn ?? 1) - dt) < 0 && d > 3.5 && d < 26 && z.lost < 0.8 && z.grounded !== false && clear()) { z.liftIn = r.range(2.8, 4.2); z.lift = MUTANT.dig; z.soil = world.map.isRoad(z.x, z.z) || buildingAt(world, z.x, z.z, z.y) || Math.abs(z.y - world.map.terrain.floor(z.x, z.z, z.y)) > 0.4 ? 'stone' : 'earth'; } return d < 9 && d > 3 ? { gx: z.x * 2 - p.x, gz: z.z * 2 - p.z, speed: z.speed * 0.7 } : null;
  }
  if (z.kind === 'bloat' && d < 1.7 && !car) { z.fuse = (z.fuse ?? 0.75) - dt; if (z.fuse <= 0) world.hurtZombie(z, 9999, { id: null, kills: 0, x: z.x, z: z.z }, 0, 0, false); return { gx: p.x, gz: p.z, speed: 0.4 }; }
  return null;
}
/** Чи прозорий зараз тінник: 0..1. Проявляється від удару, влучання, світла впритул і під дощем. */
export function stepVeil(world, z, p, d, dt) {
  if (z.stun > 0 || z.attack > 0) z.shown = 1.6; z.shown = (z.shown ?? 0) - dt; const lit = p.flashlight && d < 5 && -(Math.sin(p.yaw) * (z.x - p.x) + Math.cos(p.yaw) * (z.z - p.z)) / (d || 1) > 0.9;
  const to = z.shown > 0 || lit || z.state === 'dead' ? 0 : ['chase', 'search', 'alert'].includes(z.state) ? 1 - world.weather.rain * (buildingAt(world, z.x, z.z, z.y) ? 0 : 0.35) : 0.55; z.veil = (z.veil ?? 0) + Math.max(-4 * dt, Math.min(1.3 * dt, to - (z.veil ?? 0)));
  if (z.veil > 0.6 && z.pace > 1 && (z.trackIn = (z.trackIn ?? 0) - dt) < 0) { z.trackIn = 0.32; world.emit({ type: 'track', x: z.x, y: z.y, z: z.z }); }
}
/** Брила летить туди, де гравець буде, за нею розсипаються грудки. */
function hurl(world, z, p, d) {
  const r = world.rng, T = Math.max(0.4, d / 16), y0 = z.y + 2.3, x = z.x + (p.x - z.x) / (d || 1) * 0.5, q = z.z + (p.z - z.z) / (d || 1) * 0.5;
  for (let i = 0; i < 5; i++) { const k = i ? 1.1 : 0; world.stones.push({ id: world.newId(), kind: i ? 'crumb' : 'clod', soil: z.soil, x: x + r.range(-0.3, 0.3) * k, y: y0 + r.range(-0.2, 0.2) * k, z: q + r.range(-0.3, 0.3) * k, vx: (p.x + p.vx * T * 0.7 - x) / T + r.range(-1.2, 1.2) * k, vy: (p.y + 1.1 - y0) / T + 6 * T + r.range(-0.8, 0.8) * k, vz: (p.z + p.vz * T * 0.7 - q) / T + r.range(-1.2, 1.2) * k, grounded: false, t: 0, hits: 0, by: z.id }); }
  world.emit({ type: 'hurl', id: z.id, x: z.x, y: z.y + 2, z: z.z });
}
/** Брила чи грудка розбилася: { s: камінь } зникає, лишаються крихти. */
export function crumble(world, s) { s.t = 9; world.emit({ type: 'clod', x: s.x, y: s.y, z: s.z, soil: s.soil, big: s.kind === 'clod' }); world.noise(s.x, s.z, s.kind === 'clod' ? 24 : 8); }
/** Каміння, голки й брили: чи влучило в когось. */
export function stoneHits(world, s) {
  for (const p of world.players.values()) if (p.alive && Math.hypot(p.x - s.x, p.z - s.z) < (s.kind === 'clod' ? 0.75 : 0.55) && s.y > p.y && s.y < p.y + 1.9) {
    const clod = s.kind === 'clod'; world.hurt(p, world.rng.range(...(s.kind === 'quill' ? BEAST.quill : clod ? MUTANT.clod : MUTANT.crumb)), s.kind === 'quill' ? 'quill' : 'zombie', world.rng.chance(clod && s.soil === 'stone' ? 0.4 : s.kind === 'quill' ? 0.2 : 0.08), { x: s.x - s.vx, z: s.z - s.vz }); if (clod && p.vehicle === null) { p.vx += s.vx * 0.25; p.vz += s.vz * 0.25; } if (s.soil) crumble(world, s); return true;
  } return false;
}
