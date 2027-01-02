import { inPocket, kindAt } from './breachdata.js';
import { airy } from './carlock.js';
import { airAt } from './season.js';
import { agape } from './seats.js';
import { BREACH, DIVE, SURVIVAL } from './config.js';
import { ITEMS } from './items.js';
import { allItems, containersOf, loaded, worth } from './inventory.js';
import { RECIPES } from './recipes.js';
import { buildingAt } from './senses.js';
import { wornStats } from './wear.js';
import { roomHeat } from './camper.js';
import { HOLD, hasHold } from './hold.js';
import { clamp } from './rng.js';

export { RECIPES, CATS } from './recipes.js';

/* Погода, тепло й ремесло. film: мокра плівка на дорозі (за хвилину), mud: розкисла земля (за кілька хвилин дощу, сохне довго). */
/** Під дахом гелікоптера: у кріслі чи у вантажному відсіку. */
const aloft = (world, p) => p.ride?.rpm !== undefined || (p.on?.k === 'r' && p.on.z < HOLD.z1 && world.rides.some((r) => r.uid === p.on.uid && hasHold(r)));
const STILL = { rain: 0, snowing: 0, wind: 0 };
/** Погода там, де гравець: у світі Розлому ні дощу, ні вітру, самий мороз. */
const skyOf = (world, p) => (inPocket(p.x) ? STILL : world.weather);
/** Повітря, вітер, одяг, вогонь: скільки градусів відчуває гравець. */
export function feltTemp(world, p) {
  if (p.room) { const v = world.carOf(p), a = airAt(world), F = v && world.fires.some((f) => f.car === v.uid && f.fuel > 0); return a + wornStats(p).warm * (1 - p.wet * 0.6) - p.wet * 8 + (v ? roomHeat(v, a, p) : 0) + (F ? 5 : 0); }
  const roof = aloft(world, p) || !!buildingAt(world, p.x, p.z, p.y), car = p.vehicle !== null, V = car && world.carOf(p), shut = car && !agape(V), { warm } = wornStats(p);
  const W = skyOf(world, p), air = W === STILL ? (kindAt(p.x) === 'root' ? BREACH.rootAir : BREACH.air) : airAt(world), wind = W.wind ?? 0; let t = air + (roof || car ? W.rain * 4 + wind * 2.5 : -(W.snowing ?? 0) * 2) + warm * (1 - p.wet * 0.6) - p.wet * 8 + (roof ? 3 + Math.max(0, 4 - air) * 0.8 : 0) + (car ? (shut ? airy(V) ? 5 : 10 + 9 * (V.heat ?? 0) : 2) : 0) + (p.pace > 5 ? 4 : 0) - (p.swim ? DIVE.chill * (1 - p.wet * 0.4) : 0);
  for (const f of world.fires) if (f.fuel > 0) { const d = Math.hypot(f.x - p.x, f.z - p.z); const R = f.gas ? 3.5 : f.level > 2 ? 6.5 : 5; if (d < R) t += (f.gas ? 12 : f.level > 2 ? 32 : 26) * (1 - d / R) + 4; }
  return t;
}
/** Як швидко міняється тепло тіла: лютий мороз студить не в рази швидше за прохолоду, щоб узимку можна було вийти надвір. */
const chill = (d) => (d > -4 ? Math.min(1.6, d * 0.045) : Math.max(-0.4, -0.18 + (d + 4) * 0.008));
export function stepSurvival(world, p, dt) {
  const C = SURVIVAL, W = skyOf(world, p), roof = p.room ? !p.room.up : p.vehicle !== null || aloft(world, p) || !!buildingAt(world, p.x, p.z, p.y), near = world.fires.some((f) => f.fuel > 0 && Math.hypot(f.x - p.x, f.z - p.z) < 4);
  p.byFire = near; p.wet = clamp(p.wet + (p.swim ? (p.swim === 2 ? 0.7 : 0.4) * (1 - wornStats(p).dry) : (!roof || (p.vehicle !== null && !p.room && airy(world.carOf(p) ?? {}))) && W.rain + (W.snowing ?? 0) * 0.35 > 0.15 ? (W.rain + (W.snowing ?? 0) * 0.35) * (roof ? 0.004 : 0.012) * (1 - wornStats(p).dry) : near ? -0.045 : -0.006) * dt, 0, 1);
  p.felt = feltTemp(world, p); p.warmth = clamp(p.warmth + chill(p.felt - C.comfort) * dt, 0, 100);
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
