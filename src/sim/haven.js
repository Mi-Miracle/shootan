import { HAVEN } from './config.js';
import { SPECIES } from './animals.js';
import { KINDS } from './zombies.js';
import { hash2, makeRng } from './rng.js';

/*
 * Безпечна зона: де не стріляють, куди не заходять зомбі та хижаки й де живуть торговці. Поки одна: селище новачків біля Кордону.
 * folk: ім'я й справа людини за id. Де саме вона сидить чи стоїть, каже споруда (person() у village.js), тож кожен у своїй хаті чи підвалі.
 * watch: пости охорони від середини зони. Усе залежить лише від мапи, у збереженні про це нічого немає.
 */
export const HAVENS = [
  { id: 'novice', name: 'Селище новачків', x: -912, z: 10293, r: 95, start: { x: -690, z: 10307, yaw: Math.PI / 2 }, folk: [
    { id: 'pavuk', kind: 'general', name: 'Павук' }, { id: 'nina', kind: 'medic', name: 'Лікарка Ніна' }, { id: 'porokh', kind: 'arms', name: 'Порох' }, { id: 'hvynt', kind: 'mech', name: 'Гвинт' }, { id: 'mlynar', kind: 'bar', name: 'Мельник' }, { id: 'orest', kind: 'sci', name: 'Доцент Орест' }, { id: 'hnat', kind: 'elder', name: 'Дід Гнат' },
    { id: 'sirnyk', kind: 'novice', name: 'Сірник' }, { id: 'zhuk', kind: 'novice', name: 'Жук' }, { id: 'lom', kind: 'novice', name: 'Лом' }, { id: 'kulko', kind: 'novice', name: 'Кулько' }, { id: 'sonya', kind: 'novice', name: 'Соня' }, { id: 'tysha', kind: 'novice', name: 'Тиша' },
  ], watch: [[-86, 5], [84, 5], [-60, 34], [30, 34], [-52, -34], [14, -38]] },
];
export const havensOf = (map) => (map.zone ? HAVENS : []);
/** Зона, у якій лежить точка; m: ще стільки метрів за її межею. */
export function havenAt(map, x, z, m = 0) { for (const h of havensOf(map)) if (Math.abs(h.x - x) < h.r + m && Math.hypot(h.x - x, h.z - z) < h.r + m) return h; return null; }
export const havenBy = (map, id) => havensOf(map).find((h) => h.id === id) ?? null;

// ---------- розставляння ----------
/**
 * Збирає мешканців зі споруд і ставить охорону.
 * A: { buildings, terrain, isRoad, near(x, z, r), add(колайдер), mine(x, z): чи наша це ділянка, room(x, z): чи не надто близько до її краю, lane(x, z): проїзна дорога }. Повертає { folk, banks }.
 */
export function settle(A, havens) {
  const folk = [], banks = [], T = A.terrain;
  const flat = (x, z, r) => { const y = T.height(x, z); return y > 1.3 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(T.height(x + a, z + b) - y) < 0.12 + r * 0.16); };
  const free = (x, z, r) => A.room(x, z) && flat(x, z, r) && !A.lane(x, z) && !A.buildings.some((b) => b.inside && x > b.inside.minX - r && x < b.inside.maxX + r && z > b.inside.minZ - r && z < b.inside.maxZ + r) && !A.near(x, z, r).some((c) => c.maxY > T.height(x, z) + 0.12 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
  const seek = (X, Z, r) => { for (let l = 0; l < 26; l += 1.5) for (let i = 0, n = l ? Math.max(6, Math.round(l * 1.6)) : 1; i < n; i++) { const a = i / n * 6.283 + l, x = X + Math.cos(a) * l, z = Z + Math.sin(a) * l; if (free(x, z, r)) return [x, z]; } return null; };
  const stand = (f) => { folk.push(f); if (f.pose !== 'lie') A.add({ cyl: true, x: f.x, z: f.z, r: 0.3, minY: f.y - 0.2, maxY: f.y + (f.pose === 'stand' ? 1.75 : 1.3), mat: 'wood', folk: f.id }); };
  for (const b of A.buildings) {
    if (!b.folk && !b.bank) continue; const h = havens.find((q) => Math.hypot(q.x - b.x, q.z - b.z) < q.r); if (!h) continue;
    for (const o of b.folk ?? []) { const who = h.folk.find((q) => q.id === o.id); if (who) stand({ ...who, ...o, haven: h.id, indoors: !!b.inside }); }
    if (b.bank) banks.push({ haven: h.id, ...b.bank });
  }
  for (const h of havens) h.watch.forEach(([dx, dz], i) => { // охорона обличчям назовні
    if (!A.mine(h.x + dx, h.z + dz)) return; const q = seek(h.x + dx, h.z + dz, 0.6); if (q) stand({ id: `${h.id}-g${i}`, kind: 'guard', name: 'Охоронець', pose: 'stand', haven: h.id, x: q[0], y: T.height(...q), z: q[1], yaw: Math.atan2(-(q[0] - h.x), -(q[1] - h.z)) });
  });
  return { folk, banks };
}

// ---------- правила ----------
/** Де зараз гравець. Кличе stepPlayer десять разів на секунду. */
export function stepHaven(world, p) {
  const h = havenAt(world.map, p.x, p.z), id = h?.id ?? null; if (id === (p.haven ?? null)) return; p.haven = id;
  world.say(p, h ? `${h.name}: безпечна зона. Зброю сховай, тут торгують` : 'Безпечна зона лишилася позаду'); world.emit({ type: 'haven', player: p.id, id });
}
/** Чи забороняє зона цю дію; гравець чує чому, але не частіше ніж раз на кілька секунд. */
export function forbids(world, p, text = 'Охорона дивиться. Тут не б\'ються') {
  if (!p.haven) return false; const now = world.ticks ?? 0; if (!(now - (p.scoldAt ?? -9) < HAVEN.scold) || now < p.scoldAt) { p.scoldAt = now; world.say(p, text); } return true;
}
/** Зомбі й звірі не переступають межі: край відпихає їх назовні. Хто вже опинився глибше, тим займеться охорона. */
export function fence(world, b) {
  const h = havenAt(world.map, b.x, b.z); if (!h) return; const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz); if (d < h.r - HAVEN.push) return;
  b.x = h.x + dx / d * h.r; b.z = h.z + dz / d * h.r; if (b.tx !== undefined && havenAt(world.map, b.tx, b.tz)) { b.tx = b.x + dx / d * 12; b.tz = b.z + dz / d * 12; }
}
/** Влучили в торговця чи охоронця: з такими годину не торгують. */
export function insult(world, p, id) {
  if (p.id === null || !p.gear) return; const f = world.map.folk?.find((q) => q.id === id); if (!f) return; p.grudge = { ...p.grudge, [f.haven]: world.time }; world.say(p, 'Стріляти по своїх? Торгувати з тобою поки не хочуть'); p.trust = Math.max(0, (p.trust ?? 0) - 2000);
}

/** Охорона: бачить зомбі й хижаків біля межі, цілиться й стріляє. */
export function stepFolk(world, dt) {
  if ((world.folkIn = (world.folkIn ?? 0) - dt) > 0) return; const step = 0.2; world.folkIn += step; if (world.folkIn < -1) world.folkIn = 0; const L = world.map.folk; if (!L?.length) return;
  const foes = new Map();
  for (const f of L) {
    if (f.kind !== 'guard' || world.farFromPlayers(f.x, f.z, HAVEN.seen)) continue; const S = world.watch.get(f.id) ?? { cool: 0.5 }; world.watch.set(f.id, S);
    const h = havenBy(world.map, f.haven), near = (b) => b.state !== 'dead' && Math.hypot(b.x - h.x, b.z - h.z) < h.r + HAVEN.rim;
    if (!foes.has(h)) foes.set(h, [...world.zombies.filter((z) => near(z) && (!z.side || z.side === 'bandit')), ...world.animals.filter((a) => SPECIES[a.type].hunter && near(a))]);
    let foe = null, best = HAVEN.reach; for (const b of foes.get(h)) { const d = Math.hypot(b.x - f.x, b.z - f.z); if (b.state !== 'dead' && d < best && world.map.col.clear(f.x - Math.sin(f.yaw) * 0.1, f.y + 1.9, f.z, b.x, b.y + 1, b.z)) { best = d; foe = b; } }
    if (!foe) { S.foe = null; S.cool = Math.max(S.cool - step, 0.4); continue; } S.foe = foe.id; S.x = foe.x; S.z = foe.z; if ((S.cool -= step) > 0) continue; S.cool = world.rng.range(...HAVEN.aim);
    const dx = (foe.x - f.x) / best, dz = (foe.z - f.z) / best, hit = world.rng.chance(HAVEN.hit), y = f.y + 1.4, who = { id: null, kills: 0, x: f.x, z: f.z };
    const at = { x: foe.x + (hit ? 0 : dx * 3 + world.rng.range(-0.7, 0.7)), z: foe.z + (hit ? 0 : dz * 3 + world.rng.range(-0.7, 0.7)), y: hit ? foe.y + 1.1 : world.map.terrain.height(foe.x + dx * 3, foe.z + dz * 3), kind: hit ? 'flesh' : 'ground' };
    if (hit) { if (KINDS[foe.kind]) world.hurtZombie(foe, HAVEN.damage, who, dx, dz, 0); else world.hurtAnimal(foe, HAVEN.damage, who, dx, dz); at.dead = foe.state === 'dead'; }
    world.emit({ type: 'shot', player: null, folk: f.id, item: 'ak', x: f.x + dx * 0.5, y, z: f.z + dz * 0.5, kick: 0, hits: [at] });
  }
}
export const lootless = (map, s) => !!havenAt(map, s.x, s.z);
/** Випадок торговця: свій на кожен день. */
export const dayRng = (world, id, salt = 0) => makeRng(Math.floor(hash2([...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) % 99991, Math.floor(world.time / 24) + salt * 977, world.map.cfg.seed + 5) * 2 ** 31));
