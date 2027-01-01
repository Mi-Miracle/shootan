import { glowAt } from './labs.js';
import { havenAt } from './haven.js';
import { deed } from './journal.js';
import { CARRIER, HAULER, HELI, RIFT } from './config.js';
import { SAFE, auraAt, stainAt, stepMeters, stepRadiation } from './radiation.js';
import { ITEMS } from './items.js';
import { fallIll, retch } from './health.js';
import { containersOf } from './inventory.js';
import { harm, SEEKERS } from './relics.js';
import { buildingAt } from './senses.js';
import { clamp, hash2 } from './rng.js';
import { batter } from './wear.js';
import { guide } from './shelter.js';
import { aftermath, alarm, callOut, openSky, shockwave, standDown } from './storm.js';

/*
 * Зсуви: місця, де природа збилася. Усе залежить від зерна світу й номера заграви (storm.n), тож мережі передавати нічого:
 * кожна заграва пересуває гнізда й ховає в них нові знахідки.
 * frost: повітря кусає холодом; static: б'є того, хто рухається швидко, навпочіпки пройдеш; hush: з'їдає звук і сили; lift: підкидає вгору;
 * burn: чекає на рух і б'є стовпом полум'я, між спалахами є мить пробігти; press: тягне до середини, а там чавить; acid: калюжа, що роз'їдає взуття й ноги, її можна перестрибнути;
 * echo: луна місця, закидає на десяток метрів убік. Камінець чи болт змушує будь-який зсув спрацювати вхолосту, і він на кілька секунд ущухає (world.spent).
 */
export const RIFTS = {
  frost: { name: 'Паморозь', r: 5.5, find: 'frostbead', rare: 'icelung', hint: 'Повітря кусає холодом' }, static: { name: 'Сухий грім', r: 5, find: 'stormseed', rare: 'thundereye', hint: 'Волосся стає дибки. Іди навпочіпки' },
  hush: { name: 'Німе коло', r: 6, find: 'hushstone', rare: 'voidbell', hint: 'Стало зовсім тихо, повітря не вистачає' }, lift: { name: 'Легкий вир', r: 3.6, find: 'airstone', rare: 'skyfeather', hint: 'Земля вислизає з-під ніг' },
  burn: { name: 'Жар-яма', r: 3.8, find: 'emberheart', rare: 'suncore', hint: 'Повітря тремтить від жару' }, press: { name: 'Гніт', r: 4.6, find: 'leadtear', rare: 'worldweight', hint: 'Тіло важчає, тягне до середини. Тікай' },
  acid: { name: 'Зелена калюжа', r: 3, find: 'greenbile', rare: 'bitterroot', hint: 'Підошви шиплять' }, echo: { name: 'Луна', r: 3.2, find: 'mirrorchip', rare: 'twinshard', hint: 'Чуєш власні кроки попереду себе' },
};
const KINDS = Object.keys(RIFTS);
export const makeStorm = (rng) => ({ n: 0, phase: 'calm', t: rng.range(...RIFT.calm), k: 0 });

const free = (world, x, z, r) => { const m = world.map; return m.terrain.height(x, z) > 0.7 && !m.isRoad(x, z) && !buildingAt(world, x, z) && !(m.terrain.denAt && [[0, 0], [7, 7], [-7, 7], [7, -7], [-7, -7], [9, 0], [-9, 0], [0, 9], [0, -9]].some(([i, j]) => m.terrain.denAt(x + i, z + j))) && !m.col.near(x, z, r).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)); };
/** Гніздо в клітині: { x, z, r, level, list: [{ id, kind, x, y, z, r, find }] } або null. Далі за reach не рахуємо (undefined): у Зоні там ще не завантажено стін і дерев. */
function nest(world, i, j, reach, px, pz) {
  const m = world.map, big = !!m.zone, cell = RIFT.cell[big ? 1 : 0], n = world.storm.n, seed = m.cfg.seed, h = (k) => hash2(i * 7 + k, j * 13 + n * 31, seed + k * 17), H = m.cfg.size / 2 - 40;
  if (h(1) > RIFT.chance[big ? 1 : 0]) return null; const x = (i + 0.2 + h(2) * 0.6) * cell, z = (j + 0.2 + h(3) * 0.6) * cell; if (Math.abs(x) > H || Math.abs(z) > H || m.places.some((p) => SAFE.has(p.kind) && Math.hypot(p.x - x, p.z - z) < p.r + 35)) return null;
  if (world.breach && world.breach.phase !== 'shut' && Math.hypot(world.breach.x - x, world.breach.z - z) < 45) return null; // біля порталу зсувів немає
  if (havenAt(m, x, z, 35) || [...HELI.pads, ...CARRIER.pads, ...HAULER.pads].some((q) => Math.abs(q[0] - x) < 25 && Math.abs(q[1] - z) < 25)) return null; if (Math.hypot(x - px, z - pz) > reach) return undefined; const list = [], count = 2 + Math.floor(h(4) * 3), main = KINDS[Math.floor(h(5) * KINDS.length)];
  for (let q = 0; q < count; q++) for (let t = 0; t < 4; t++) {
    const a = h(20 + q * 9 + t) * 6.283, d = q ? 9 + h(60 + q * 9 + t) * 14 : t * 5, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, kind = h(90 + q) < 0.65 ? main : KINDS[Math.floor(h(110 + q) * KINDS.length)], R = RIFTS[kind];
    if (list.some((o) => Math.hypot(o.x - X, o.z - Z) < o.r + R.r + 1) || !free(world, X, Z, 1)) continue;
    const b = h(130 + q) * 6.283, f = R.r * 0.55; list.push({ id: `${i},${j},${n},${q}`, kind, x: X, y: m.terrain.height(X, Z), z: Z, r: R.r, find: h(150 + q) < 0.62 ? { item: h(190 + q) < RIFT.black ? 'blackpebble' : h(170 + q) < RIFT.rare ? R.rare : R.find, x: X + Math.cos(b) * f, z: Z + Math.sin(b) * f } : null }); break;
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
/** Фон 0..1: сталий фон мапи (radiation.js) і гнізда зсувів. */
export function fieldAt(world, x, z) {
  let v = stainAt(world.map, x, z); for (const q of nestsNear(world, x, z, 40)) v = Math.max(v, q.level * clamp(1.2 - Math.hypot(q.x - x, q.z - z) / q.r, 0, 1)); return v;
}
const isFind = (i) => ITEMS[i.item].kind === 'find';
/** Активатор на вдягненому ремені. */
export const activator = (p) => p.gear.waist?.att?.activator ?? null;
/** Знахідки, що діють: лише ті, що в активаторі. */
export const finds = (p) => activator(p)?.cargo?.filter(isFind) ?? [];
/** Знахідки, що просто фонять: у руках, у кишенях, у сумках, крім свинцевих гнізд. */
export const leaks = (p) => { const on = activator(p); return [...(p.gear.carry ? [p.gear.carry] : []), ...containersOf(p).filter((c) => c !== on && !ITEMS[c.item].shield).flatMap((c) => c.cargo)].filter(isFind); };
/** Підсумок дії знахідок: однакові не додаються. */
export function gifts(p) {
  const G = { rad: 0, bleed: 1, wind: 1, quiet: 1, fall: 1, thirst: 1, hunger: 1, hurt: 1, speed: 1, seen: 1, jump: 1, ward: 1, heal: 0, blood: 0, cold: 0, sink: 0, items: new Set(), bare: 0 }, add = (o) => { for (const k in o) if (['cold', 'heal', 'blood', 'sink'].includes(k)) G[k] += o[k]; else G[k] *= o[k]; }, seen = new Set();
  for (const it of leaks(p)) { const d = ITEMS[it.item]; G.bare++; G.rad += d.raw ?? 0; if (d.curse && !seen.has(it.item)) { seen.add(it.item); add(d.curse); } } // гола знахідка: промені або прокляття
  for (const it of finds(p)) { const d = ITEMS[it.item]; G.rad += d.rad * ITEMS[activator(p).item].leak; if (G.items.has(it.item)) continue; G.items.add(it.item); add(d.gift); } return G;
}

/** Крок для гравця: доза, зсуви, камертон. Повертає { dh, cause, wind, bleed, thirst, hunger }. */
export function stepRift(world, p, dt) {
  const S = world.storm; p.rad ??= 0; if (p.mercy > 0) p.mercy -= dt;
  if ((p.fieldIn = (p.fieldIn ?? 0) - dt) < 0) { p.fieldIn = 0.25; p.gift = gifts(p); if (!!p.gift.bare !== !!p.leaky) { p.leaky = !!p.gift.bare; if (p.leaky) { const it = leaks(p)[0]; world.say(p, `${ITEMS[it.item].name} без контейнера шкодить: ${harm(it.item)}`); } } p.field = Math.max(fieldAt(world, p.x, p.z), auraAt(world, p.x, p.z), glowAt(world, p.x, p.y + 1, p.z)); p.open = openSky(world, p); listen(world, p); stepMeters(world, p); }
  const G = p.gift, cover = p.vehicle !== null ? 0.5 : p.open > 0.5 ? 1 : 0.7, sky = S.k * p.open, W = stepRadiation(world, p, dt, cover, sky, G), guard = (1 - W.seal * 0.6) * (1 - W.hot * 0.2) * (1 - W.lead * 0.5);
  const out = { dh: 0, cause: null, wind: G.wind * W.breath, bleed: G.bleed, thirst: G.thirst, hunger: G.hunger };
  if (p.rad > RIFT.hurtAt) { out.dh -= RIFT.hurt * (p.rad - RIFT.hurtAt) / (100 - RIFT.hurtAt); out.cause = 'rad'; out.wind *= 0.75; if ((p.vomitRad = (p.vomitRad ?? 20) - dt) < 0 && p.rad > 60 && !p.meds.settle) { p.vomitRad = world.rng.range(25, 50); retch(world, p, { food: 5, water: 6, blood: p.rad > 80 ? 2 : 0 }); } }
  if (S.phase === 'peak' && sky > 0.01) { out.dh -= RIFT.skyHurt * sky * guard; out.cause = 'sky'; if (!p.cheat?.god) { if (!p.ills.sky) fallIll(world, p, 'sky', 15); p.ills.sky = Math.min(100, p.ills.sky + RIFT.scorch * sky * guard * dt); } }
  if (G.cold) p.warmth = clamp(p.warmth - G.cold * dt, 0, G.cold < 0 ? Math.max(p.warmth, 85) : 100); if (G.blood) p.blood = clamp(p.blood + G.blood * dt, 20, 100); if (G.heal > 0 ? p.hp < 100 : p.hp > 25) out.dh += G.heal;
  if (p.vehicle !== null || p.cheat?.fly) { p.rift = null; return out; }
  const a = riftsNear(world, p.x, p.z, 12).find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r && Math.abs(q.y - p.y) < 6); p.zapIn = Math.max(0, (p.zapIn ?? 0) - dt);
  if (a && p.rift !== a.id && world.time - (p.hintAt?.[a.kind] ?? -9) > 0.5) { (p.hintAt ??= {})[a.kind] = world.time; world.say(p, RIFTS[a.kind].hint); } p.rift = a?.id ?? null; p.riftKind = a?.kind ?? null; if (!a || charged(world, a)) return out;
  const deep = clamp((1 - Math.hypot(a.x - p.x, a.z - p.z) / a.r) * 2.2, 0, 1);
  const was = out.dh;
  if (a.kind === 'frost') { p.warmth = Math.max(0, p.warmth - 6 * deep * dt); out.dh -= 1.5 * deep; out.cause ??= 'cold'; }
  if (a.kind === 'hush') { p.stamina = Math.max(0, p.stamina - 34 * deep * dt); p.loud = 0; if (p.stamina <= 0) { out.dh -= 3.5; out.cause ??= 'hush'; } }
  if (a.kind === 'static' && p.zapIn <= 0 && Math.min(p.pace, Math.hypot(p.vx, p.vz)) > 2.3) { p.zapIn = 1.1; world.emit({ type: 'zap', id: a.id, x: p.x, y: p.y + 1, z: p.z, from: a }); world.noise(p.x, p.z, 30); world.hurt(p, 24 * G.ward, 'zap', false, a); p.vx *= -0.6; p.vz *= -0.6; }
  if (a.kind === 'lift' && p.grounded && p.zapIn <= 0 && deep > 0.25) { p.zapIn = 2; p.grounded = false; p.vy = 10.2; const l = Math.hypot(p.x - a.x, p.z - a.z) || 1; p.vx += (p.x - a.x) / l * 4; p.vz += (p.z - a.z) / l * 4; world.emit({ type: 'fling', id: a.id, x: a.x, y: a.y, z: a.z }); }
  if (a.kind === 'burn' && deep > 0.15) { ignite(world, a); if (blazing(world, a)) { out.dh -= RIFT.flare[2] * Math.min(1, deep * 1.4); out.cause = 'burn'; p.warmth = Math.min(100, p.warmth + 12 * dt); } }
  if (a.kind === 'press') { const l = Math.hypot(a.x - p.x, a.z - p.z) || 1, f = RIFT.press[0] * (0.35 + deep * 0.65) * dt * Math.min(1, l); p.vx += (a.x - p.x) / l * f; p.vz += (a.z - p.z) / l * f; p.stamina = Math.max(0, p.stamina - 6 * dt); if (l < a.r * 0.36) { out.dh -= RIFT.press[1]; out.cause = 'press'; } }
  if (a.kind === 'acid' && p.grounded && deep > 0.1) { const b = p.gear.feet, k = b && (b.cond ?? 100) > 0 ? 0.25 : 1; if (b) for (const n of batter(b, 7 * dt)) world.say(p, `${n}: роз'їло вщент`); out.dh -= RIFT.acid * k; out.cause ??= 'acid'; if (p.zapIn <= 0) { p.zapIn = 0.7; world.emit({ type: 'sizzle', x: p.x, y: p.y, z: p.z }); } }
  if (a.kind === 'echo' && deep > 0.35 && p.zapIn <= 0) fold(world, p, a);
  out.dh = was + (out.dh - was) * G.ward; return out;
}
/** Жар-яма спалахує від руху, палає мить і мусить набрати жару знову. */
const blazing = (world, a) => (world.flares?.get(a.id) ?? -9) > world.ticks;
function ignite(world, a) { const F = (world.flares ??= new Map()); if ((F.get(a.id) ?? -9) + RIFT.flare[1] > world.ticks) return; F.set(a.id, world.ticks + RIFT.flare[0]); world.noise(a.x, a.z, 26); world.emit({ type: 'flare', id: a.id, x: a.x, y: a.y, z: a.z, r: a.r }); }
/** Луна перекидає на вільне місце неподалік. */
function fold(world, p, a) {
  for (let i = 0; i < 24; i++) {
    const q = world.rng.range(0, 6.283), d = world.rng.range(...RIFT.echo), x = a.x + Math.cos(q) * d, z = a.z + Math.sin(q) * d; if (!free(world, x, z, 0.6) || riftsNear(world, x, z, 8).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.5)) continue;
    const from = { x: p.x, y: p.y, z: p.z }; Object.assign(p, { x, z, y: world.map.terrain.height(x, z) + 0.05, vx: 0, vy: 0, vz: 0, landing: 0, zapIn: 1.5, action: null }); p.stamina = Math.max(0, p.stamina - 30); world.emit({ type: 'fold', player: p.id, from, x, y: p.y, z }); world.noise(from.x, from.z, 18); return;
  }
}
/** Камінь чи болт змушує зсув спрацювати вхолосту. */
const charged = (world, a) => (world.spent?.get(a.id) ?? -1) > world.ticks;
/** Камертон і детектори: чим ближча схована знахідка, тим гучніше, а зблизька вона виходить на світло. p.scan: що малює екран. */
function listen(world, p) {
  p.hum = 0; p.scan = null; const it = p.gear.carry, D = it && SEEKERS[it.item]; if (!D || p.vehicle !== null) return; if (D.screen) p.scan = { hear: D.hear, list: [] };
  for (const a of riftsNear(world, p.x, p.z, D.hear + 8)) {
    if (D.rifts) p.scan.list.push({ x: a.x, z: a.z, r: a.r, kind: a.kind, still: charged(world, a) });
    if (!a.find || world.riftTaken.has(a.id)) continue; const d = Math.hypot(a.find.x - p.x, a.find.z - p.z); if (d > D.hear) continue; const deep = !!ITEMS[a.find.item].rare; if (deep && !D.rare) { if (d < D.reveal && world.time - (p.deepAt ?? -9) > 0.3) { p.deepAt = world.time; world.say(p, 'Тут є щось глибше. Потрібен кращий детектор'); } continue; } p.scan?.list.push({ x: a.find.x, z: a.find.z, find: true, rare: deep });
    const face = -(Math.sin(p.yaw) * (a.find.x - p.x) + Math.cos(p.yaw) * (a.find.z - p.z)) / (d || 1); p.hum = Math.max(p.hum, (1 - d / D.hear) * (0.55 + 0.45 * clamp(face, 0, 1)));
    if (d < D.reveal) { world.riftTaken.add(a.id); deed(world, p, 'find'); const l = world.placeLoot(world.make(a.find.item), a.find.x, a.y + 3, a.find.z); world.emit({ type: 'reveal', x: l.x, y: l.y + 0.2, z: l.z }); world.say(p, `Знайдено: ${ITEMS[l.it.item].name}`); }
  }
}

/** Заграва, розряди від каміння й зомбі в зсувах. */
export function stepStorm(world, dt) {
  const S = world.storm; world.ticks = (world.ticks ?? 0) + dt; S.t -= dt; if (S.rage > 0) S.rage -= dt; callOut(world);
  if (S.phase === 'warn' && !S.soon && S.t < 25) { S.soon = true; world.emit({ type: 'storm', phase: 'soon' }); for (const p of world.players.values()) if (p.alive && p.open > 0.4) world.say(p, 'Чверть хвилини до заграви. Просто неба не вижити'); }
  if (S.phase !== 'calm' && (S.den = (S.den ?? 0) - dt) <= 0) { const aloud = !S.told && RIFT.warn - S.t > 4; if (aloud) S.told = true; S.den = 2; for (const p of world.players.values()) guide(world, p, aloud); }
  if (S.phase === 'peak') while ((S.wave ?? 0) < RIFT.waves.length && RIFT.peak - S.t >= RIFT.waves[S.wave ?? 0]) { S.wave = (S.wave ?? 0) + 1; shockwave(world, S.wave); }
  if (S.phase === 'calm' && S.t <= 0) startStorm(world);
  else if (S.phase === 'warn' && S.t <= 0) { S.phase = 'peak'; S.t = RIFT.peak; S.wave = 0; world.emit({ type: 'storm', phase: 'peak' }); for (const p of world.players.values()) if (p.alive && p.open > 0.02) world.say(p, p.open > 0.4 ? 'Заграва палить шкіру. Під дах, негайно!' : 'Небо дістає крізь вибите вікно. Відійди вглиб від вікон'); }
  else if (S.phase === 'peak' && S.t <= 0) { S.phase = 'calm'; S.told = false; for (const p of world.players.values()) p.den = null; S.t = world.rng.range(...RIFT.calm); S.n++; world.riftTaken.clear(); world.spent?.clear(); world.emit({ type: 'storm', phase: 'calm' }); for (const p of world.players.values()) if (p.alive) deed(world, p, 'storm'); for (const p of world.players.values()) world.say(p, 'Заграва згасла. Зсуви вже на нових місцях, а зомбі люті'); standDown(world); aftermath(world); }
  const to = S.phase === 'peak' ? 1 : S.phase === 'warn' ? 0.35 * (1 - S.t / RIFT.warn) : 0; S.k += clamp(to - S.k, -dt * 0.12, dt * 0.2);
  if ((world.riftIn = (world.riftIn ?? 0) - dt) > 0) return; world.riftIn = 0.2; world.spent ??= new Map();
  for (const p of world.players.values()) for (const a of riftsNear(world, p.x, p.z, 90)) if (!charged(world, a)) {
    const s = world.stones.find((q) => Math.hypot(q.x - a.x, q.z - a.z) < a.r) ?? [...world.loot.values()].find((l) => l.fly && Math.hypot(l.x - a.x, l.z - a.z) < a.r), z = !s && ['static', 'burn', 'press'].includes(a.kind) && world.zombies.find((q) => q.state !== 'dead' && (a.kind !== 'static' || Math.hypot(q.vx ?? 0, q.vz ?? 0) > 2.3) && Math.hypot(q.x - a.x, q.z - a.z) < a.r), q = s || z; if (!q) continue;
    if (s) { const iron = s.it?.item === 'tossbolt'; world.spent.set(a.id, world.ticks + RIFT.still[iron ? 1 : 0]); if (iron) world.say(p, `${RIFTS[a.kind].name}: на ${RIFT.still[1]} секунд вщухло`); }
    if (a.kind === 'burn') { ignite(world, a); if (z) world.hurtZombie(z, 45, { id: null, kills: 0, x: a.x, z: a.z }, 0, 0, false); continue; }
    if (a.kind === 'press') { if (z) { const l = Math.hypot(z.x - a.x, z.z - a.z); if (l < a.r * 0.4) world.hurtZombie(z, 40, { id: null, kills: 0, x: a.x, z: a.z }, 0, 0, false); else { z.x += (a.x - z.x) / l * 0.4; z.z += (a.z - z.z) / l * 0.4; } continue; } }
    if (a.kind !== 'static') { if (s) world.emit({ type: 'settle', kind: a.kind, id: a.id, x: a.x, y: a.y, z: a.z, r: a.r }); continue; }
    if (!s) world.spent.set(a.id, world.ticks + 2); world.emit({ type: 'zap', id: a.id, x: q.x, y: q.y + (z ? 1 : 0.1), z: q.z, from: a }); world.noise(a.x, a.z, 30); if (z) world.hurtZombie(z, 70, { id: null, kills: 0, x: a.x, z: a.z }, 0, 0, false);
  }
}
export function startStorm(world) { const S = world.storm; S.phase = 'warn'; S.t = RIFT.warn; S.soon = false; S.told = false; alarm(world); world.emit({ type: 'storm', phase: 'warn' }); for (const p of world.players.values()) world.say(p, 'Від станції завили ревуни: іде заграва. Є півтори хвилини, шукай підвал або дах'); }
/** Під загравою зомбі завмирають і дивляться вгору. */
export const dazed = (world, z) => world.storm.phase === 'peak' && world.storm.k > 0.6 && z.state !== 'dead';
export const radWord = (v) => (v < 15 ? 'сліди' : v < 45 ? 'помітна доза' : v < 70 ? 'променева хвороба' : 'смертельна доза');
