import { HUNT, SLEEP, hourLength } from './config.js';
import { ITEMS } from './items.js';
import { takeItem } from './inventory.js';
import { buildingAt } from './senses.js';
import { clamp } from './rng.js';

/* Риболовля, сильця й сон: усе, що робиться терпінням. */
const BAIT = ['worm', 'guts', 'rotmeat', 'offal', 'rawmeat'];

/** Закидає вудку в воду, на яку дивиться гравець. */
export function cast(world, p, at) {
  if (p.action || p.cool > 0) return; const bait = BAIT.find((k) => takeItem(p, k, 1)); world.tidy(p); p.cool = 0.4;
  p.action = { type: 'fish', t: 0, dur: 120, bite: world.rng.range(...HUNT.bite) * (bait ? HUNT.bait : 1), at: { x: at.x, z: at.z }, bait: !!bait, label: bait ? `Рибалю: наживка ${ITEMS[bait].name.toLowerCase()}` : 'Рибалю на порожній гачок' }; world.emit({ type: 'cast', player: p.id, x: at.x, y: 0, z: at.z });
}
/** Щомиті: рух зриває снасть, клювання чути й видно. */
export function stepFish(world, p) {
  const a = p.action; if (p.pace > 1.4 || p.gear.carry?.item !== 'rod') { p.action = null; world.say(p, 'Вудку змотано'); return; }
  if (!a.on && a.t > a.bite) { a.on = true; world.emit({ type: 'nibble', player: p.id, x: a.at.x, y: 0, z: a.at.z }); world.say(p, 'Клює! Тисни E'); }
  if (a.on && a.t > a.bite + HUNT.window) { a.on = false; a.bite = a.t + world.rng.range(...HUNT.bite); world.say(p, 'Зірвалося. Чекай далі'); }
}
/** Підсікти. */
export function reel(world, p) {
  const a = p.action; p.action = null; p.cool = 0.6; world.emit({ type: 'reel', player: p.id, x: a.at.x, y: 0, z: a.at.z }); if (!a.on) { world.say(p, a.t < 1 ? 'Вудку змотано' : 'Зарано: рибу сполохано'); return; }
  const big = world.rng.chance(HUNT.big); world.giveOrDrop(p, world.make('fish', big ? 2 : 1)); world.say(p, big ? 'Оце здобич: вистачить на два шматки' : 'Є! Свіжа риба'); world.tidy(p); world.emit({ type: 'pickup', player: p.id });
}

/** Ставить сильце перед собою. */
export function setSnare(world, p, f) {
  const x = p.x - Math.sin(p.yaw) * 0.8, z = p.z - Math.cos(p.yaw) * 0.8, m = world.map; if (p.vehicle !== null || p.action) return;
  if (m.isRoad(x, z) || buildingAt(world, x, z) || m.terrain.height(x, z) < 0.5) { world.say(p, 'Сильце ставлять у траві, де ходить звірина'); return; }
  let it = f.it; if (it.count > 1) { it.count--; it = world.make('snare'); } else world.detach(p, f); it.set = world.rng.range(...HUNT.snare); delete it.caught; world.placeLoot(it, x, p.y + 0.3, z); world.tidy(p); world.say(p, 'Сильце стоїть. Відійди й повернися за кілька хвилин'); world.emit({ type: 'rustle', x, y: p.y, z });
}
export function stepSnare(world, l, step) { const it = l.it; if (!(it.set > 0) || !world.farFromPlayers(l.x, l.z, HUNT.away) || (it.set -= step) > 0) return; it.set = 0; if (world.rng.chance(HUNT.luck)) it.caught = true; else it.sprung = true; }
/** Знімає здобич із сильця: воно або лишається, або рветься. Повертає true, якщо річ оброблено. */
export function emptySnare(world, p, f) {
  const { it } = f; if (it.item !== 'snare') return false; const had = it.caught, was = it.set > 0; delete it.set; delete it.caught; if (it.sprung) { delete it.sprung; world.say(p, 'Сильце зрушене, але порожнє'); return false; } if (!had) { if (was) world.say(p, 'Сильце знято'); return false; }
  world.giveOrDrop(p, world.make('rawmeat', 2)); world.giveOrDrop(p, world.make('hide')); world.say(p, 'У сильці заєць: м\'ясо і шкурка твої'); world.emit({ type: 'gut', x: f.where.loot?.x ?? p.x, y: p.y, z: f.where.loot?.z ?? p.z }); if (!world.rng.chance(HUNT.wear)) return false;
  world.detach(p, f); world.say(p, 'У сильці був заєць. Дріт порвався'); return true;
}

/** Чому зараз не заснути, або null. */
export function awake(world, p) {
  if (p.vehicle === null && !p.grounded) return 'Спершу стань на рівне'; if (p.bleeding) return 'Спершу спини кров'; if (world.storm.phase !== 'calm') return 'Під загравою не заснеш';
  if (p.watched || !world.farFromZombies(p, SLEEP.quiet)) return 'Поруч зомбі: засинати небезпечно'; if (p.food < 12 || p.water < 12) return 'Сон не йде: поїж і попий'; if (p.felt < 5 || p.warmth < 30) return 'Надто холодно. Розпали вогонь або зайди під дах'; return null;
}
export function lieDown(world, p, uid) { const bad = p.action ? null : awake(world, p); if (p.action) return; if (bad) { world.say(p, bad); return; } p.action = { type: 'sleep', uid, t: 0, dur: SLEEP.fall, label: 'Засинаю' }; }
/** Скільки годин проспить: уночі до ранку, вдень дрімає, а голод будить раніше. */
export function sleepHours(world, p) { const h = world.hour, S = SLEEP, night = h > 19.5 || h < S.wake - 0.5; return clamp(Math.min(night ? (S.wake - h + 24) % 24 : S.nap, (p.food - 8) / S.food, (p.water - 8) / S.water), 0.5, 11); }
export function wakeUp(world, p) {
  const bad = awake(world, p); if (bad) { world.say(p, bad); return; } const h = sleepHours(world, p), S = SLEEP, sec = h * hourLength(world.hour), roof = !!buildingAt(world, p.x, p.z);
  world.time += h; p.food = Math.max(5, p.food - S.food * h); p.water = Math.max(5, p.water - S.water * h); p.hp = Math.min(100, p.hp + S.hp * h * (roof ? 1 : 0.6)); p.blood = Math.min(100, p.blood + S.blood * h); p.stamina = 100; p.winded = false; p.warmth = Math.max(p.warmth, 60); p.wet = 0; p.rad = Math.max(0, (p.rad ?? 0) - h);
  for (const k in p.meds) if ((p.meds[k] -= sec) <= 0) delete p.meds[k]; for (const f of world.fires) f.fuel = Math.max(0, f.fuel - sec); for (const l of world.loot.values()) if (l.it.item === 'snare' && l.it.set > 0 && Math.hypot(l.x - p.x, l.z - p.z) > HUNT.away) l.it.set = Math.max(0.01, l.it.set - sec);
  world.weather.next -= sec; world.storm.t = Math.max(90, world.storm.t - sec); world.emit({ type: 'slept', player: p.id, h }); const m = Math.round(h * 60); world.say(p, `Ти проспав ${Math.floor(m / 60)} год ${m % 60} хв`);
}
