import { deed } from './journal.js';
import { homeAt } from './base.js';
import { BASE, HOUSE, HUNT, SKILL, SLEEP, hourLength } from './config.js';
import { grow } from './skills.js';
import { ITEMS } from './items.js';
import { buildingAt } from './senses.js';
import { clamp } from './rng.js';

/* Сильця й сон: те, що робиться терпінням. Риболовля живе у fishing.js. */
/** Ставить сильце перед собою. */
export function setSnare(world, p, f) {
  const x = p.x - Math.sin(p.yaw) * 0.8, z = p.z - Math.cos(p.yaw) * 0.8, m = world.map; if (p.vehicle !== null || p.action) return;
  if (m.isRoad(x, z) || buildingAt(world, x, z) || m.terrain.height(x, z) < 0.5) { world.say(p, 'Сильце ставлять у траві, де ходить звірина'); return; }
  let it = f.it; if (it.count > 1) { it.count--; it = world.make('snare'); } else world.detach(p, f); it.set = world.rng.range(...HUNT.snare); delete it.caught; world.placeLoot(it, x, p.y + 0.3, z); world.tidy(p); world.say(p, 'Сильце стоїть. Відійди й повернися за кілька хвилин'); world.emit({ type: 'rustle', x, y: p.y, z });
}
export function stepSnare(world, l, step) { const it = l.it; if (!(it.set > 0) || !world.farFromPlayers(l.x, l.z, HUNT.away) || (it.set -= step) > 0) return; it.set = 0; if (world.rng.chance(HUNT.luck)) it.caught = true; else it.sprung = true; }
/** Знімає здобич із сильця: воно або лишається, або рветься. Повертає true, якщо річ оброблено. */
export function emptySnare(world, p, f) {
  const { it } = f; if (it.item !== 'snare') return false; const had = it.caught, was = it.set > 0; delete it.set; delete it.caught; if (it.sprung) { delete it.sprung; world.say(p, 'Сильце зрушене, але порожнє'); return false; } if (had) grow(world, p, 'hunt', SKILL.xp.fish); if (!had) { if (was) world.say(p, 'Сильце знято'); return false; }
  world.giveOrDrop(p, world.make('rawmeat', 2)); world.giveOrDrop(p, world.make('hide')); world.say(p, 'У сильці заєць: м\'ясо і шкурка твої'); world.emit({ type: 'gut', x: f.where.loot?.x ?? p.x, y: p.y, z: f.where.loot?.z ?? p.z }); if (!world.rng.chance(HUNT.wear)) return false;
  world.detach(p, f); world.say(p, 'У сильці був заєць. Дріт порвався'); return true;
}

/** Чому зараз не заснути, або null. */
export function awake(world, p) {
  if (p.vehicle === null && !p.grounded) return 'Спершу стань на рівне'; if (p.bleeding) return 'Спершу спини кров'; if (world.storm.phase !== 'calm') return 'Під загравою не заснеш';
  if (p.watched || !world.farFromZombies(p, homeAt(world, p.x, p.y, p.z) ? BASE.calm * 0.6 : SLEEP.quiet)) return 'Поруч зомбі: засинати небезпечно'; if (p.food < 12 || p.water < 12) return 'Сон не йде: поїж і попий'; if (p.felt < 5 || p.warmth < 30) return 'Надто холодно. Розпали вогонь або зайди під дах'; return null;
}
export function lieDown(world, p, uid) { const bad = p.action ? null : awake(world, p); if (p.action) return; if (bad) { world.say(p, bad); return; } p.action = { type: 'sleep', uid, t: 0, dur: SLEEP.fall, label: 'Засинаю' }; }
/** Скільки годин проспить: уночі до ранку, вдень дрімає, а голод будить раніше. */
export function sleepHours(world, p) { const h = world.hour, S = SLEEP, night = h > 19.5 || h < S.wake - 0.5; return clamp(Math.min(night ? (S.wake - h + 24) % 24 : S.nap, (p.food - 8) / S.food, (p.water - 8) / S.water), 0.5, 11); }
export function wakeUp(world, p) {
  const bad = awake(world, p); if (bad) { world.say(p, bad); return; }
  if (world.online) { // онлайн час іде для всіх: ніч минає, коли сплять усі
    const up = [...world.players.values()].filter((q) => q.alive && q !== p && !(q.asleep > world.ticks)); if (up.length) { p.asleep = world.ticks + 3; p.action = { type: 'sleep', uid: null, t: 0, dur: 2, label: `Дрімаю: чекаю, поки ляжуть інші (${up.length})` }; return; }
    const all = [...world.players.values()].filter((q) => q.alive), h0 = Math.min(...all.map((q) => sleepHours(world, q))); for (const q of all) { delete q.asleep; q.action = null; rest(world, q, h0, q === p); } return;
  }
  rest(world, p, sleepHours(world, p), true);
}
function rest(world, p, h, first) {
  const S = SLEEP, sec = h * hourLength(world.hour), roof = !!p.room || !!buildingAt(world, p.x, p.z, p.y);
  deed(world, p, 'sleep', h); if (first) world.time += h; p.food = Math.max(5, p.food - S.food * h); p.water = Math.max(5, p.water - S.water * h); p.hp = Math.min(100, p.hp + S.hp * h * (roof ? 1 : 0.6)); p.blood = Math.min(100, p.blood + S.blood * h); p.stamina = 100; p.winded = false; p.warmth = Math.max(p.warmth, 60); p.wet = 0; p.rad = Math.max(0, (p.rad ?? 0) - h);
  for (const k in p.meds) if ((p.meds[k] -= sec) <= 0) delete p.meds[k]; if (first) for (const f of world.fires) if (f.gas) { if (f.on && f.car === undefined) f.att.gas.left = Math.max(0, (f.att.gas.left ?? 1) - sec / HOUSE.gas); } else f.fuel = Math.max(0, f.fuel - sec); if (first) for (const l of world.loot.values()) if (l.it.item === 'snare' && l.it.set > 0 && Math.hypot(l.x - p.x, l.z - p.z) > HUNT.away) l.it.set = Math.max(0.01, l.it.set - sec);
  if (first) { world.weather.next -= sec; world.storm.t = Math.max(90, world.storm.t - sec); } world.emit({ type: 'slept', player: p.id, h }); const m = Math.round(h * 60); world.say(p, `Ти проспав ${Math.floor(m / 60)} год ${m % 60} хв`);
}
