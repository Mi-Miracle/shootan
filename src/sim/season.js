import { clamp, lerp, smoothstep } from './rng.js';
import { YEAR } from './config.js';

/*
 * Пори року. Рік короткий: YEAR.days ігрових діб від кінця літа. Усе рахується з world.time і зсуву world.yearAt (годин), тож однакове на сервері й у гравців.
 * seasonAt: autumn 0..1 наскільки пожовкло, bare 0..1 скільки листя опало, green 0..1 молода зелень. airAt: температура повітря просто неба.
 */
const KEYS = [[0, 17], [2.5, 13], [5, 6], [7, 0], [8.5, -5], [10.5, -8], [13, -5], [14.5, 1], [16.5, 9], [18.5, 14], [20, 17]];
export const SEASONS = { summer: { name: 'літо', at: 0 }, autumn: { name: 'осінь', at: 4.2 }, winter: { name: 'зима', at: 9 }, spring: { name: 'весна', at: 16 } };
export const yearDay = (world) => { const d = (world.time + (world.yearAt ?? 0)) / 24 % YEAR.days; return d < 0 ? d + YEAR.days : d; };
export function seasonAt(world) {
  const d = yearDay(world); let i = 0; while (i < KEYS.length - 2 && d >= KEYS[i + 1][0]) i++; const temp = lerp(KEYS[i][1], KEYS[i + 1][1], clamp((d - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]), 0, 1));
  return { day: d, id: d < 2.5 || d >= 18.5 ? 'summer' : d < 7 ? 'autumn' : d < 14.5 ? 'winter' : 'spring', temp, autumn: smoothstep(1.2, 4.4, d) * (1 - smoothstep(8, 9, d)), bare: smoothstep(4.6, 7.2, d) * (1 - smoothstep(15, 17.4, d)), green: smoothstep(15, 17.4, d) * (1 - smoothstep(18.6, 20, d)) };
}
export function airAt(world) { const S = seasonAt(world), w = world.weather; return S.temp - (world.nightness?.() ?? 0) * lerp(5, 11, clamp((S.temp + 5) / 20, 0, 1)) - w.rain * 4 - (w.wind ?? 0) * 2.5; }
/** Мороз: дощ стає снігом. 0 дощ, 1 сніг. */
export const frostOf = (air) => 1 - smoothstep(-0.6, 1.6, air);
/** Наскільки далеко видно: туман і заметіль. */
export const haze = (w) => clamp((w.fog ?? 0) * 0.8 + (w.snowing ?? 0) * (0.25 + (w.wind ?? 0) * 0.4), 0, 0.92);
/** Перейти до пори року (чит, нова гра). */
export function turnTo(world, id) { const S = SEASONS[id]; if (!S) return; world.yearAt = (world.yearAt ?? 0) + (S.at - yearDay(world)) * 24; Object.assign(world.weather, { snow: id === 'winter' ? 0.85 : 0, next: 60 }); }
