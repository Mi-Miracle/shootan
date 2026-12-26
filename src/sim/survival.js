import { airy } from './carlock.js';
import { agape } from './seats.js';
import { SURVIVAL } from './config.js';
import { ITEMS } from './items.js';
import { allItems, containersOf, loaded, worth } from './inventory.js';
import { RECIPES } from './recipes.js';
import { buildingAt } from './senses.js';
import { wornStats } from './wear.js';
import { clamp } from './rng.js';

export { RECIPES, CATS } from './recipes.js';

/* Погода, тепло й ремесло. film: мокра плівка на дорозі (за хвилину), mud: розкисла земля (за кілька хвилин дощу, сохне довго). */
export const makeWeather = (rng) => ({ rain: 0, to: 0, next: rng.range(150, 320), film: 0, mud: 0 });
export function stepWeather(world, dt) {
  const w = world.weather, r = world.rng; w.next -= dt;
  if (w.next < 0) { w.to = w.to > 0 ? 0 : r.chance(0.6) ? r.range(0.45, 1) : 0; w.next = w.to > 0 ? r.range(90, 210) : r.range(180, 420); }
  w.rain += clamp(w.to - w.rain, -dt * 0.05, dt * 0.05);
  w.film = clamp((w.film ?? 0) + (w.rain > 0.08 ? w.rain * 0.045 : -0.007) * dt, 0, 1); w.mud = clamp((w.mud ?? 0) + (w.rain > 0.08 ? w.rain * 0.0075 : -0.0018) * dt, 0, 1);
}

/** Повітря, вітер, одяг, вогонь: скільки градусів відчуває гравець. */
export function feltTemp(world, p) {
  const roof = !!buildingAt(world, p.x, p.z), car = p.vehicle !== null, V = car && world.carOf(p), shut = car && !agape(V), { warm } = wornStats(p);
  let t = 17 - world.nightness() * 11 - (roof || car ? 0 : world.weather.rain * 4) + warm * (1 - p.wet * 0.6) - p.wet * 8 + (roof ? 3 : 0) + (car ? (shut ? airy(V) ? 5 : 10 + 9 * (V.heat ?? 0) : 2) : 0) + (p.pace > 5 ? 4 : 0);
  for (const f of world.fires) if (f.fuel > 0) { const d = Math.hypot(f.x - p.x, f.z - p.z); const R = f.gas ? 3.5 : f.level > 2 ? 6.5 : 5; if (d < R) t += (f.gas ? 12 : f.level > 2 ? 32 : 26) * (1 - d / R) + 4; }
  return t;
}
export function stepSurvival(world, p, dt) {
  const C = SURVIVAL, roof = p.vehicle !== null || !!buildingAt(world, p.x, p.z), near = world.fires.some((f) => f.fuel > 0 && Math.hypot(f.x - p.x, f.z - p.z) < 4);
  p.byFire = near; p.wet = clamp(p.wet + (p.y < -0.6 && !roof ? 0.4 : (!roof || (p.vehicle !== null && airy(world.carOf(p) ?? {}))) && world.weather.rain > 0.15 ? world.weather.rain * (roof ? 0.004 : 0.012) * (1 - wornStats(p).dry) : near ? -0.045 : -0.006) * dt, 0, 1);
  p.felt = feltTemp(world, p); p.warmth = clamp(p.warmth + clamp((p.felt - C.comfort) * 0.045, -0.7, 1.6) * dt, 0, 100);
}

/** Що можна пустити в діло: у руках, у сумках і (near) на землі поруч. */
const stock = (p, near = []) => [...(p.gear.carry ? [p.gear.carry] : []), ...['shoulder', 'shoulder2', 'holster', 'melee'].map((s) => p.gear[s]).filter(Boolean), ...containersOf(p).flatMap((c) => c.cargo), ...near];
export const cargoCount = (p, item, near) => stock(p, near).reduce((n, i) => n + worth(i, item), 0);
export const clothOf = (p) => stock(p).find((i) => ITEMS[i.item].cloth && !loaded(i));
export const has = (p, item, near) => { for (const i of allItems(p)) if (i.item === item) return true; return !!near?.some((i) => i.item === item); };
/** Чи годиться річ як знаряддя: замість ножа будь-яке лезо, замість молотка кувалда. */
export const isTool = (tool, it) => { const d = ITEMS[it.item]; return it.item === tool || (tool === 'knife' ? it.item === 'multitool' || !!d.sharp && !d.chop && d.grip !== 'pole' : tool === 'hammer' ? it.item === 'sledge' : tool === 'dig' ? ['shovel', 'digstick'].includes(it.item) : tool === 'saw' ? it.item === 'handsaw' : tool === 'pliers' || tool === 'screw' ? it.item === 'toolbox' || it.item === 'multitool' || (tool === 'screw' && it.item === 'screwdriver') : tool === 'axe' && !!d.chop); };
export const hasTool = (p, tool, near) => { for (const i of allItems(p)) if (isTool(tool, i)) return true; return !!near?.some((i) => isTool(tool, i)); };
/** cloth: тканину вже вибрано (вона може лежати й на землі). */
export const canCraft = (p, id, near, cloth = null) => { const R = RECIPES[id]; return !!R && Object.entries(R.need).every(([i, n]) => cargoCount(p, i, near) >= n) && (!R.tool || hasTool(p, R.tool, near)) && (!R.fire || !!p.byFire) && (!R.bench || !!p.benches?.includes(R.bench)) && (!R.cloth || !!cloth || !!clothOf(p)); };
