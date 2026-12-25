import { RIFT } from './config.js';
import { ITEMS } from './items.js';
import { containersOf } from './inventory.js';
import { buildingAt } from './senses.js';
import { clamp, hash2 } from './rng.js';
import { wornStats } from './wear.js';

/*
 * Зсуви: місця, де природа збилася. Усе залежить від зерна світу й номера заграви (storm.n), тож мережі передавати нічого:
 * кожна заграва пересуває гнізда й ховає в них нові знахідки.
 * frost: повітря кусає холодом; static: б'є того, хто рухається швидко, навпочіпки пройдеш; hush: з'їдає звук і сили; lift: підкидає вгору.
 */
export const RIFTS = {
  frost: { name: 'Паморозь', r: 5.5, find: 'frostbead', hint: 'Повітря кусає холодом' }, static: { name: 'Сухий грім', r: 5, find: 'stormseed', hint: 'Волосся стає дибки. Іди навпочіпки' },
  hush: { name: 'Німе коло', r: 6, find: 'hushstone', hint: 'Стало зовсім тихо, повітря не вистачає' }, lift: { name: 'Легкий вир', r: 3.6, find: 'airstone', hint: 'Земля вислизає з-під ніг' },
};
const KINDS = Object.keys(RIFTS), HOT = { npp: 0.55, redforest: 0.4, dump: 0.45, lab: 0.25, duga: 0.2 }, SAFE = new Set(['village', 'station', 'cabin', 'checkpoint', 'camp', 'farm']);
export const makeStorm = (rng) => ({ n: 0, phase: 'calm', t: rng.range(...RIFT.calm), k: 0 });

const free = (world, x, z, r) => { const m = world.map; return m.terrain.height(x, z) > 0.7 && !m.isRoad(x, z) && !buildingAt(world, x, z) && !m.col.near(x, z, r).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)); };
/** Гніздо в клітині: { x, z, r, level, list: [{ id, kind, x, y, z, r, find }] } або null. Далі за reach не рахуємо (undefined): у Зоні там ще не завантажено стін і дерев. */
function nest(world, i, j, reach, px, pz) {
  const m = world.map, big = !!m.zone, cell = RIFT.cell[big ? 1 : 0], n = world.storm.n, seed = m.cfg.seed, h = (k) => hash2(i * 7 + k, j * 13 + n * 31, seed + k * 17), H = m.cfg.size / 2 - 40;
  if (h(1) > RIFT.chance[big ? 1 : 0]) return null; const x = (i + 0.2 + h(2) * 0.6) * cell, z = (j + 0.2 + h(3) * 0.6) * cell; if (Math.abs(x) > H || Math.abs(z) > H || m.places.some((p) => SAFE.has(p.kind) && Math.hypot(p.x - x, p.z - z) < p.r + 35)) return null;
  if (Math.hypot(x - px, z - pz) > reach) return undefined; const list = [], count = 2 + Math.floor(h(4) * 3), main = KINDS[Math.floor(h(5) * 4)];
  for (let q = 0; q < count; q++) for (let t = 0; t < 4; t++) {
    const a = h(20 + q * 9 + t) * 6.283, d = q ? 9 + h(60 + q * 9 + t) * 14 : t * 5, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, kind = h(90 + q) < 0.65 ? main : KINDS[Math.floor(h(110 + q) * 4)], R = RIFTS[kind];
    if (list.some((o) => Math.hypot(o.x - X, o.z - Z) < o.r + R.r + 1) || !free(world, X, Z, 1)) continue;
    const b = h(130 + q) * 6.283, f = R.r * 0.55; list.push({ id: `${i},${j},${n},${q}`, kind, x: X, y: m.terrain.height(X, Z), z: Z, r: R.r, find: h(150 + q) < 0.55 ? { x: X + Math.cos(b) * f, z: Z + Math.sin(b) * f } : null }); break;
  }
  return list.length ? { x, z, r: 34, level: 0.18 + h(6) * 0.35, list } : null;
}
/** Гнізда довкола точки. Рахуються раз на заграву. */
export function nestsNear(world, x, z, d = 120, all = false) {
  const S = world.storm, big = !!world.map.zone, cell = RIFT.cell[big ? 1 : 0], C = (world.riftCache?.n === S.n ? world.riftCache : (world.riftCache = { n: S.n, map: new Map() })).map, out = [];
  for (let j = Math.floor((z - d) / cell); j <= Math.floor((z + d) / cell); j++) for (let i = Math.floor((x - d) / cell); i <= Math.floor((x + d) / cell); i++) { const k = `${i},${j}`; let q = C.get(k); if (q === undefined) { q = nest(world, i, j, all ? 1e9 : 170, x, z); if (q === undefined) continue; if (!all || !big) C.set(k, q); } if (q) out.push(q); }
  return out;
}
export const riftsNear = (world, x, z, d = 120) => nestsNear(world, x, z, d).flatMap((q) => q.list).filter((a) => Math.hypot(a.x - x, a.z - z) < d);
/** Фон 0..1: гнізда зсувів, гарячі місця мапи. */
export function fieldAt(world, x, z) {
  let v = 0; for (const p of world.map.places) { const h = HOT[p.kind]; if (h) v = Math.max(v, h * clamp(1.15 - Math.hypot(p.x - x, p.z - z) / (p.r * 0.8), 0, 1)); }
  for (const q of nestsNear(world, x, z, 40)) v = Math.max(v, q.level * clamp(1.2 - Math.hypot(q.x - x, q.z - z) / q.r, 0, 1)); return v;
}
/** Знахідки, що діють: лежать у кишені, а не у свинцевому футлярі. */
export const finds = (p) => [...(p.gear.carry ? [p.gear.carry] : []), ...containersOf(p).filter((c) => c.item !== 'leadcase').flatMap((c) => c.cargo)].filter((i) => ITEMS[i.item].kind === 'find');
/** Підсумок дії знахідок: однакові не додаються. */
export function gifts(p) { const G = { rad: 0, bleed: 1, wind: 1, quiet: 1, fall: 1, thirst: 1, hunger: 1, cold: 0, items: new Set() }; for (const it of finds(p)) { const g = ITEMS[it.item].gift; G.rad += ITEMS[it.item].rad; if (G.items.has(it.item)) continue; G.items.add(it.item); for (const k in g) if (k === 'cold') G.cold += g[k]; else G[k] *= g[k]; } return G; }
const sheltered = (world, p) => (buildingAt(world, p.x, p.z) || p.y < world.map.terrain.height(p.x, p.z) - 1.5 ? 0 : p.vehicle !== null ? 0.5 : 1);

/** Крок для гравця: доза, зсуви, камертон. Повертає { dh, cause, wind, bleed, thirst, hunger }. */
export function stepRift(world, p, dt) {
  const S = world.storm; p.rad ??= 0;
  if ((p.fieldIn = (p.fieldIn ?? 0) - dt) < 0) { p.fieldIn = 0.25; p.gift = gifts(p); p.field = fieldAt(world, p.x, p.z); p.open = sheltered(world, p); listen(world, p); }
  const G = p.gift, guard = 1 - clamp(wornStats(p).air, 0, 1) * 0.85, cover = p.vehicle !== null ? 0.5 : p.open ? 1 : 0.7, sky = S.k * p.open; p.dose = (p.field * cover * RIFT.dose + sky * RIFT.skyDose) * guard + G.rad;
  p.rad = clamp(p.rad + (p.dose - (p.meds.shield ? RIFT.pill : 0) - RIFT.fade) * dt, 0, 100); if (p.cheat?.god) p.rad = 0;
  const out = { dh: 0, cause: null, wind: G.wind, bleed: G.bleed, thirst: G.thirst, hunger: G.hunger };
  if (p.rad > RIFT.hurtAt) { out.dh -= RIFT.hurt * (p.rad - RIFT.hurtAt) / (100 - RIFT.hurtAt); out.cause = 'rad'; out.wind *= 0.75; if ((p.vomitRad = (p.vomitRad ?? 20) - dt) < 0 && p.rad > 60) { p.vomitRad = world.rng.range(25, 50); p.food = Math.max(0, p.food - 5); p.water = Math.max(0, p.water - 6); world.emit({ type: 'vomit', player: p.id }); } }
  if (S.phase === 'peak' && sky > 0.3) { out.dh -= RIFT.skyHurt * sky * guard; out.cause = 'sky'; }
  if (G.cold) p.warmth = Math.max(0, p.warmth - G.cold * dt);
  if (p.vehicle !== null || p.cheat?.fly) { p.rift = null; return out; }
  const a = riftsNear(world, p.x, p.z, 12).find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r && Math.abs(q.y - p.y) < 6); p.zapIn = Math.max(0, (p.zapIn ?? 0) - dt);
  if (a && p.rift !== a.id && world.time - (p.hintAt?.[a.kind] ?? -9) > 0.5) { (p.hintAt ??= {})[a.kind] = world.time; world.say(p, RIFTS[a.kind].hint); } p.rift = a?.id ?? null; p.riftKind = a?.kind ?? null; if (!a) return out;
  const deep = clamp((1 - Math.hypot(a.x - p.x, a.z - p.z) / a.r) * 2.2, 0, 1);
  if (a.kind === 'frost') { p.warmth = Math.max(0, p.warmth - 6 * deep * dt); out.dh -= 1.5 * deep; out.cause ??= 'cold'; }
  if (a.kind === 'hush') { p.stamina = Math.max(0, p.stamina - 34 * deep * dt); p.loud = 0; if (p.stamina <= 0) { out.dh -= 3.5; out.cause ??= 'hush'; } }
  if (a.kind === 'static' && !charged(world, a) && p.zapIn <= 0 && Math.min(p.pace, Math.hypot(p.vx, p.vz)) > 2.3) { p.zapIn = 1.1; world.emit({ type: 'zap', id: a.id, x: p.x, y: p.y + 1, z: p.z, from: a }); world.noise(p.x, p.z, 30); world.hurt(p, 24, 'zap', false, a); p.vx *= -0.6; p.vz *= -0.6; }
  if (a.kind === 'lift' && p.grounded && p.zapIn <= 0 && deep > 0.25) { p.zapIn = 2; p.grounded = false; p.vy = 10.2; const l = Math.hypot(p.x - a.x, p.z - a.z) || 1; p.vx += (p.x - a.x) / l * 4; p.vz += (p.z - a.z) / l * 4; world.emit({ type: 'fling', id: a.id, x: a.x, y: a.y, z: a.z }); }
  return out;
}
/** Камінь розряджає сухий грім на кілька секунд. */
const charged = (world, a) => (world.spent?.get(a.id) ?? -1) > world.ticks;
/** Камертон: гуде тим гучніше, чим ближча схована знахідка, і зблизька виводить її на світло. */
function listen(world, p) {
  p.hum = 0; const it = p.gear.carry; if (it?.item !== 'tuner' || p.vehicle !== null) return;
  for (const a of riftsNear(world, p.x, p.z, RIFT.hear + 8)) {
    if (!a.find || world.riftTaken.has(a.id)) continue; const d = Math.hypot(a.find.x - p.x, a.find.z - p.z); if (d > RIFT.hear) continue;
    const face = -(Math.sin(p.yaw) * (a.find.x - p.x) + Math.cos(p.yaw) * (a.find.z - p.z)) / (d || 1); p.hum = Math.max(p.hum, (1 - d / RIFT.hear) * (0.55 + 0.45 * clamp(face, 0, 1)));
    if (d < RIFT.reveal) { world.riftTaken.add(a.id); const l = world.placeLoot(world.make(RIFTS[a.kind].find), a.find.x, a.y + 3, a.find.z); world.emit({ type: 'reveal', x: l.x, y: l.y + 0.2, z: l.z }); world.say(p, `Камертон задзвенів: ${ITEMS[l.it.item].name}`); }
  }
}

/** Заграва, розряди від каміння й зомбі в зсувах. */
export function stepStorm(world, dt) {
  const S = world.storm; world.ticks = (world.ticks ?? 0) + dt; S.t -= dt;
  if (S.phase === 'calm' && S.t <= 0) startStorm(world);
  else if (S.phase === 'warn' && S.t <= 0) { S.phase = 'peak'; S.t = RIFT.peak; world.emit({ type: 'storm', phase: 'peak' }); for (const p of world.players.values()) if (p.alive && p.open) world.say(p, 'Заграва палить шкіру. Під дах, негайно!'); }
  else if (S.phase === 'peak' && S.t <= 0) { S.phase = 'calm'; S.t = world.rng.range(...RIFT.calm); S.n++; world.riftTaken.clear(); world.spent?.clear(); world.emit({ type: 'storm', phase: 'calm' }); for (const p of world.players.values()) world.say(p, 'Заграва згасла. Зсуви вже на нових місцях'); }
  const to = S.phase === 'peak' ? 1 : S.phase === 'warn' ? 0.35 * (1 - S.t / RIFT.warn) : 0; S.k += clamp(to - S.k, -dt * 0.12, dt * 0.2);
  if ((world.riftIn = (world.riftIn ?? 0) - dt) > 0) return; world.riftIn = 0.2; world.spent ??= new Map();
  for (const p of world.players.values()) for (const a of riftsNear(world, p.x, p.z, 90)) if (a.kind === 'static' && !charged(world, a)) {
    const s = world.stones.find((q) => Math.hypot(q.x - a.x, q.z - a.z) < a.r) ?? [...world.loot.values()].find((l) => l.fly && Math.hypot(l.x - a.x, l.z - a.z) < a.r), z = !s && world.zombies.find((q) => q.state !== 'dead' && Math.hypot(q.vx ?? 0, q.vz ?? 0) > 2.3 && Math.hypot(q.x - a.x, q.z - a.z) < a.r), q = s || z; if (!q) continue;
    world.spent.set(a.id, world.ticks + (s ? 9 : 2)); world.emit({ type: 'zap', id: a.id, x: q.x, y: q.y + (z ? 1 : 0.1), z: q.z, from: a }); world.noise(a.x, a.z, 30); if (z) world.hurtZombie(z, 70, { id: null, kills: 0, x: a.x, z: a.z }, 0, 0, false);
  }
}
export function startStorm(world) { const S = world.storm; S.phase = 'warn'; S.t = RIFT.warn; world.emit({ type: 'storm', phase: 'warn' }); for (const p of world.players.values()) world.say(p, 'Небо міняє колір: іде заграва. Є трохи більше хвилини, шукай дах'); }
/** Під загравою зомбі завмирають і дивляться вгору. */
export const dazed = (world, z) => world.storm.phase === 'peak' && world.storm.k > 0.6 && z.state !== 'dead';
export const radWord = (v) => (v < 15 ? 'сліди' : v < 45 ? 'помітна доза' : v < 70 ? 'променева хвороба' : 'смертельна доза');
