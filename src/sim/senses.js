import { hearPerson } from './people.js';
import { haze } from './season.js';
import { SENSES } from './config.js';
import { openness } from './camper.js';
import { clamp } from './rng.js';
import { wornStats } from './wear.js';
import { smoked } from './blasts.js';

/* Помітність: що видно (exposure) і що чутно (noise). Однаково діє на зомбі й тварин. */
const TAU = Math.PI * 2;
export const wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const buildingAt = (world, x, z, y) => world.map.buildingAt ? world.map.buildingAt(x, z, y) : world.map.buildings.find((b) => b.inside && x > b.inside.minX && x < b.inside.maxX && z > b.inside.minZ && z < b.inside.maxZ);

/** 0..1: наскільки гравець впадає в око. Поза, рух, світло, кущі, трава, дощ. */
export function exposure(world, p) {
  const car = p.vehicle === null ? null : world.carOf(p), night = world.nightness();
  let e = car && !p.room ? 1 : p.prone ? (p.pace > 0.3 ? 0.2 : 0.11) : p.crouched ? (p.pace > 0.5 ? 0.36 : 0.24) : p.pace > 5 ? 1 : p.pace > 0.6 ? 0.74 : 0.56;
  const lit = p.room ? p.flashlight || car?.house?.light : car ? car.lights : p.flashlight, fire = !!p.gear?.carry?.lit || world.fires.some((f) => f.fuel > 0 && Math.hypot(f.x - p.x, f.z - p.z) < 6);
  e *= lit && night > 0.4 ? 1.1 : 1 - night * (fire ? 0.2 : 0.62);
  if (p.swim === 2) return e * 0.12; if (!car) {
    if (world.map.bushes.some((b) => Math.abs(b.x - p.x) < 1.4 && Math.abs(b.z - p.z) < 1.4)) e *= p.crouched ? 0.35 : 0.65;
    else if (p.crouched && !world.map.isRoad(p.x, p.z) && !buildingAt(world, p.x, p.z, p.y)) e *= 0.75;
  }
  if (p.room && car) e *= Math.max(0.05, openness(car, p)); if ((!car || p.room) && p.gear) e *= wornStats(p).hide * (p.gift?.seen ?? 1) * (p.meds?.veil ? 0.25 : 1);
  return clamp(e * (1 - world.weather.rain * 0.25) * (1 - haze(world.weather) * 0.7), 0, 1.2);
}

/** Сила, з якою істота бачить гравця: 0 це не бачить, далі що ближче, то більше. */
export function sees(world, z, p, d, range, all, eye = 1.55) {
  if (p.cheat?.ghost || p.haven || smoked(world, z, p)) return 0; const r = Math.max(1.2, range * p.exposure);
  if (d > r) return 0;
  const dx = p.x - z.x, dz = p.z - z.z, f = (-Math.sin(z.yaw) * dx - Math.cos(z.yaw) * dz) / (d || 1);
  let k = 1 - d / r;
  if (!all && f < SENSES.focus) { if (f > SENSES.side) k *= 0.45; else if (d > (p.crouched ? 0.9 : 1.6)) return 0; }
  return world.map.col.clear(z.x, z.y + eye, z.z, p.x, p.y + (p.prone ? 0.32 : p.crouched ? 0.85 : 1.45), p.z) ? k + 0.06 : 0;
}

/** Звук у точці. r: дальність у тиху погоду просто неба. who: гравець, який шумить. */
export function makeNoise(world, x, z, r, who = null) {
  if (who?.cheat?.ghost || who?.haven) return; if (who) who.loud = Math.max(who.loud ?? 0, r);
  r *= (1 - world.weather.rain * 0.35) * (1 - (world.weather.wind ?? 0) * 0.22);
  const from = buildingAt(world, x, z, who?.y), deep = !!from?.deep;
  const heard = (b) => {
    const d = Math.hypot(b.x - x, b.z - z); if (d > r) return 0;
    const B = buildingAt(world, b.x, b.z, b.y), wall = B === from ? 1 : !!B?.deep !== deep ? 0.25 : 0.6; // крізь землю майже не чути
    return Math.max(0, 1 - d / (r * wall));
  };
  for (const b of world.zombies) {
    if (b.state === 'dead' || b.state === 'chase') continue;
    const k = heard(b); if (!k) continue; if (b.side) { hearPerson(world, b, x, z, k, who); continue; }
    // Що тихіше чутно, то гірше зрозуміло, звідки
    const err = (1 - k) * 9, a = world.rng.range(0, TAU);
    b.state = 'search'; b.tx = x + Math.cos(a) * err; b.tz = z + Math.sin(a) * err; b.timer = 7 + k * 9; b.aware = Math.max(b.aware, 0.2 + k * 0.3);
  }
  for (const b of world.animals) if (b.state !== 'dead' && b.state !== 'attack') { const k = heard(b); if (k > 0) b.scare = { x, z, k: Math.max(k, b.scare?.k ?? 0) }; }
}

/** Кроки: радіус у метрах. */
export function footNoise(world, p) {
  if (p.vehicle !== null || !p.grounded || p.pace < 0.6) return 0;
  const base = p.pace > 5 ? SENSES.run : p.prone ? SENSES.sneak * 0.6 : p.crouched ? SENSES.sneak : SENSES.walk, hard = world.map.isRoad(p.x, p.z) || buildingAt(world, p.x, p.z, p.y) ? 1.2 : 0.9;
  return base * hard * world.quietness(p);
}
