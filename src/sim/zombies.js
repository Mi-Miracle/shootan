import { FACTIONS } from './factions.js';
import { pushLeaf } from './doors.js';
import { fence } from './haven.js';
import { hash2 } from './rng.js';
import { fillPerson, stepPerson } from './people.js';
import { dazed } from './rift.js';
import { fury } from './storm.js';
import { DOORS, ZOMBIE, PLAYER } from './config.js';
import { doorway, toDoorstep } from './camper.js';
import { fallIll, soil } from './health.js';
import { findSpace, putInCargo } from './inventory.js';
import { ITEMS, freeSlot, rollLoot, rollMods } from './items.js';
import { mutantOdds, pickMutant, stepVeil, trophy, useGift } from './mutants.js';
import { closet, wornStats } from './wear.js';
import { buildingAt, makeNoise, sees, wrap } from './senses.js';
import { carDistance, toDriverDoor } from './vehicles.js';

const TAU = Math.PI * 2;

/*
 * Види зомбі. head: висота голови, top і r: тулуб для влучань; low: повзе; scream: на скільки метрів чути крик; foul: отруйні кігті;
 * push: відкидає ударом; firm: наскільки його збиває влучання; often: як часто трапляється.
 */
export const KINDS = {
  walker: { name: 'Зомбі', often: 56, hp: 100, speed: [4.3, 5.7], damage: [6, 12] },
  runner: { name: 'Бігун', often: 15, hp: 70, speed: [6.0, 6.7], damage: [5, 9], see: 1.15, cool: 0.8 },
  crawler: { name: 'Повзун', often: 11, hp: 60, speed: [1.7, 2.4], walk: 0.4, damage: [5, 10], low: true, head: 0.42, top: 0.42, r: 0.42 },
  screamer: { name: 'Крикун', often: 7, hp: 80, speed: [4.4, 5.2], damage: [5, 10], see: 1.25, scream: 80 },
  brute: { name: 'Здоровань', often: 6, hp: 340, speed: [3.3, 3.9], damage: [17, 27], cool: 1.7, push: 7, firm: 0.25, head: 1.82, top: 1.66, r: 0.42 },
  toxic: { name: 'Отруйний', often: 5, hp: 110, speed: [3.5, 4.4], damage: [5, 9], foul: true },
  // мутанти: здібності в mutants.js, трапляються окремо (mutantOdds)
  shade: { name: 'Тінник', often: 0, mutant: true, hp: 210, speed: [5.6, 6.3], damage: [15, 23], see: 1.4, cool: 1.2, head: 1.78, top: 1.6 }, leaper: { name: 'Стрибун', often: 0, mutant: true, hp: 130, speed: [5, 5.8], walk: 1.2, damage: [10, 16], see: 1.3, low: true, head: 0.75, top: 0.72, r: 0.45, cool: 0.9 },
  whisper: { name: 'Шептун', often: 0, mutant: true, hp: 95, speed: [2.2, 2.8], damage: [4, 7], see: 1.5 }, bloat: { name: 'Пухир', often: 0, mutant: true, hp: 150, speed: [2.7, 3.3], damage: [6, 9], burst: true, firm: 0.5, head: 1.75, top: 1.6, r: 0.42 },
  human: { name: 'Людина', often: 0, human: true, hp: 100, speed: [3.2, 3.9], damage: [0, 0], head: 1.62 }, // живі люди: people.js
  hurler: { name: 'Жбурляч', often: 0, mutant: true, hp: 150, speed: [2.8, 3.4], damage: [8, 13], see: 1.3 },
};
/* Ким був: таблиця кишень, look у лахмітті (LOOKS у human.js), dress: з яких груп одяг { група: вага } (wear.js), odds: шанс мати річ на цьому місці. */
export const JOBS = {
  civ: { name: 'житель', she: 0.48, her: 'жителька', table: 'pockets', looks: [0, 1, 2, 3, 5, 6], dress: { civ: 1 }, clothed: 0.4, odds: { head: 0.22, face: 0.06, hands: 0.08, back: 0.16, vest: 0.01 } },
  hunter: { name: 'мисливець', she: 0.15, her: 'мисливиця', table: 'hunter', looks: [4, 7], dress: { hunt: 1 }, clothed: 0.6, odds: { head: 0.45, face: 0.08, hands: 0.2, back: 0.28, vest: 0.2 } },
  worker: { name: 'робітник', she: 0.25, her: 'робітниця', table: 'worker', looks: [9], dress: { work: 1 }, clothed: 0.55, odds: { head: 0.45, face: 0.1, hands: 0.35, back: 0.08, vest: 0.3 } },
  soldier: { name: 'військовий', she: 0.12, her: 'військова', table: 'soldier', looks: [8], dress: { mil: 9, tac: 1 }, clothed: 0.6, odds: { head: 0.55, face: 0.25, hands: 0.15, back: 0.18, vest: 0.42 } },
  medic: { name: 'медик', she: 0.6, her: 'медикиня', table: 'medic', looks: [10], dress: { med: 1 }, clothed: 0.5, odds: { face: 0.45, hands: 0.3, back: 0.2 } },
  ...Object.fromEntries(Object.entries(FACTIONS).map(([k, F]) => [k, { name: F.one.toLowerCase() }])), // лише назви: одяг і кишені в people.js
  lab: { name: 'науковець', she: 0.45, her: 'науковиця', table: 'lab', looks: [11], dress: { med: 1 }, clothed: 0.4, odds: { face: 0.8, hands: 0.4, back: 0.05 } },
};
const WHO = { // хто трапляється в яких місцях, решта мешканці
  military: { soldier: 0.8 }, army: { soldier: 0.8 }, checkpoint: { soldier: 0.7 }, duga: { soldier: 0.5, worker: 0.2 }, factory: { worker: 0.6, soldier: 0.1 }, rail: { worker: 0.5 }, dump: { worker: 0.5 }, towers: { worker: 0.7 },
  npp: { worker: 0.45, lab: 0.3 }, lab: { lab: 0.55, medic: 0.15 }, city: { medic: 0.13, worker: 0.12, soldier: 0.08 }, town: { medic: 0.12, worker: 0.12, soldier: 0.06 }, village: { hunter: 0.3 }, farm: { hunter: 0.35 }, redforest: { lab: 0.3, hunter: 0.3 }, camp: { hunter: 0.5, soldier: 0.2 },
}, WILD = { hunter: 0.45, soldier: 0.12 };

/** Ким був або була. */
export const jobName = (z) => (z.she && JOBS[z.job].her) || JOBS[z.job].name;

export function makeZombie(world, x, z, kind = 'walker') {
  const r = world.rng, K = KINDS[kind], id = world.newId();
  return {
    id, uid: id, kind, job: 'civ', att: {}, x, z, y: world.map.terrain.height(x, z), vx: 0, vy: 0, vz: 0, grounded: true,
    yaw: r.range(-Math.PI, Math.PI), hp: K.hp, state: 'idle', homeX: x, homeZ: z, look: r.int(0, 5),
    speed: r.range(...K.speed), timer: r.range(0, 4), sense: r.next() * 0.25, target: null, screamIn: 0,
    tx: x, tz: z, lost: 0, stuck: 0, dodge: 0, dodgeSide: 1, attack: 0, cool: 0, stun: 0, deadFor: 0, growl: r.range(2, 9), pace: 0, aware: 0,
  };
}
/** Зомбі, якого слід чекати в такому місці: вид, ким був, у що вдягнений. */
export function rollZombie(world, x, z, place = null) {
  const r = world.rng, pick = (list) => { let k = r.next(); for (const [n, w] of list) if ((k -= w) < 0) return n; return null; };
  const odds = Object.entries(KINDS).map(([k, K]) => [k, K.often * (k === 'toxic' && ['lab', 'npp', 'redforest'].includes(place) ? 5 : 1)]), sum = odds.reduce((s, q) => s + q[1], 0);
  const b = makeZombie(world, x, z, pick(odds.map(([k, w]) => [k, w / sum])) ?? 'walker'), job = pick(Object.entries(place ? WHO[place] ?? {} : WILD)) ?? 'civ', J = JOBS[job];
  if (r.chance(mutantOdds(place))) { const kind = pickMutant(r, place), M = KINDS[kind]; Object.assign(b, { kind, hp: M.hp, speed: r.range(...M.speed) }); return b; }
  b.job = job; b.look = r.pick(J.looks); if (b.kind !== 'brute' && hash2(b.id, 41) < (b.kind === 'screamer' ? 0.75 : J.she)) b.she = 1; const total = Object.values(J.dress).reduce((q, w) => q + w, 0), group = pick(Object.entries(J.dress).map(([g, w]) => [g, w / total])) ?? Object.keys(J.dress)[0];
  const on = (slot) => { const l = closet(group, slot), all = l.reduce((q, e) => q + e[1], 0), item = pick(l.map(([n, w]) => [n, w / all])); if (item) b.att[slot] = world.make(item, 1, { cond: r.int(15, 80), mods: rollMods(item, r, 0.7) }); };
  for (const [slot, k] of Object.entries(J.odds)) if (r.chance(k)) on(slot);
  b.clothed = r.chance(J.clothed); if (b.clothed) { on('body'); on('legs'); if (r.chance(0.6)) on('feet'); } // на решті одяг подертий на лахміття
  return b;
}
/** Після смерті в тіла з'являються кишені й уміст сумок. */
/** Як часто в кишені є купони. */
const COINS = { soldier: 0.6 };
export function fillBody(world, z) {
  if (z.body) { z.cargo ??= []; return; } // встав із мертвих: усе своє вже на ньому
  if (z.side) return fillPerson(world, z);
  const r = world.rng, table = JOBS[z.job].table, add = (o, n) => { for (let i = 0; i < n; i++) { const l = rollLoot(table, r), it = world.make(l.item, l.count, l), s = findSpace(o, it); if (s) putInCargo(o, it, s.x, s.y, s.r); } };
  const vest = z.att.vest, room = (it) => freeSlot(vest, it); if (vest && ITEMS[vest.item].att) { const m = world.make(r.pick(['magpouch', 'magpouch2'])), s = r.chance(0.5) && room(m); if (s) { vest.att[s] = m; if (r.chance(0.6)) putInCargo(m, world.make('magak', 1, { ammo: r.int(3, 30) }), 0, 0, 0); } const q = world.make('radio'), c = r.chance(0.12) && room(q); if (c) vest.att[c] = q; }
  z.pockets = [6, 3]; z.cargo = []; trophy(world, z); if (KINDS[z.kind].mutant) return; if (r.chance(COINS[z.job] ?? 0.4)) { const c = world.make('coupon', r.int(3, z.job === 'soldier' ? 60 : 35)); putInCargo(z, c, 5, 2, 0); } add(z, r.pick([0, 1, 1, 2, 3])); for (const [s, it] of Object.entries(z.att)) if (it?.cargo) add(it, s === 'back' ? r.int(1, 4) : r.chance(0.35) ? 1 : 0);
}
/** Орда тримається разом і час від часу йде далі. */
export const makePack = (world, x, z) => ({ x, z, next: world.time + 0.3 });
function movePack(world, k) { if (world.time < k.next) return; const r = world.rng, a = r.range(0, TAU), l = r.range(15, 55), x = k.x + Math.cos(a) * l, z = k.z + Math.sin(a) * l; k.next = world.time + r.range(0.4, 1.2); if (world.map.terrain.height(x, z) > 1.5) { k.x = x; k.z = z; } }

/** Куди йти, коли той, хто йде, і ціль по різні боки стін: крізь найзручніші двері. */
export function through(world, z, gx, gz) {
  const mine = buildingAt(world, z.x, z.z, z.y), goal = buildingAt(world, gx, gz, z.y); if (mine === goal) return [gx, gz]; const b = mine ?? goal; let best = null, bd = Infinity;
  for (const d of b.doors) { const l = Math.hypot(d.ox - z.x, d.oz - z.z) + Math.hypot(d.ox - gx, d.oz - gz); if (l < bd) { bd = l; best = d; } } if (!best) return [gx, gz];
  const near = mine ? [best.ix, best.iz] : [best.ox, best.oz], far = mine ? [best.ox, best.oz] : [best.ix, best.iz], ax = far[0] - near[0], az = far[1] - near[1], len = Math.hypot(ax, az);
  const side = Math.abs((z.x - near[0]) * az - (z.z - near[1]) * ax) / len, past = ((z.x - near[0]) * ax + (z.z - near[1]) * az) / len; return side < 0.35 && past > -0.6 ? far : near;
}

export function stepZombie(world, z, dt) {
  if (z.side) return stepPerson(world, z, dt);
  const col = world.map.col, rng = world.rng, K = KINDS[z.kind];
  if (z.state === 'dead') { // тіло летить від удару і ковзає
    if (z.deadFor < 3) { const k = z.grounded ? Math.exp(-dt * 5) : 1; z.vx *= k; z.vz *= k; col.move(z, 0.3, 0.5, 0.3, PLAYER.gravity, dt); }
    z.deadFor += dt; if (z.body) z.deadFor = Math.min(z.deadFor, 60); return;
  }

  let near = null, nd = Infinity;
  for (const p of world.players.values()) {
    const d = Math.hypot(p.x - z.x, p.z - z.z) + (p.down > 0 ? 14 : 0); // лежачий цікавить менше, ніж той, хто на ногах
    if (p.alive && d < nd) { near = p; nd = d; }
  }
  if (!near || nd > ZOMBIE.activeRange) { z.pace = 0; return; }

  if (dazed(world, z)) { z.dazed = true; z.pace = 0; z.vx = z.vz = 0; z.attack = 0; z.yaw += Math.sin(world.ticks * 0.7 + z.id) * dt * 0.1; if (z.state === 'chase') { z.state = 'idle'; z.target = null; z.timer = 4; } return; } z.dazed = false; // заграва: стоять і дивляться вгору
  z.cool -= dt; z.stun -= dt; z.dodge -= dt; z.growl -= dt;
  if (z.growl < 0) { z.growl = z.state === 'chase' ? rng.range(1.5, 4) : rng.range(7, 24); if (nd < 60) world.emit({ type: 'growl', id: z.id, kind: z.kind, x: z.x, y: z.y, z: z.z, angry: z.state === 'chase' }); }

  // Зір наповнює настороженість поступово, а помічає лише коли вона повна. Слух керує станом search у senses.js
  z.sense -= dt;
  if (z.sense < 0) {
    const tick = 0.2; z.sense = tick; const chase = z.state === 'chase', k = sees(world, z, near, nd, ZOMBIE.sight * (K.see ?? 1) * fury(world) * (chase ? ZOMBIE.chaseSight : 1), chase, K.low ? 0.5 : 1.55);
    if (chase) { if (k > 0) { z.target = near.id; z.lost = 0; z.tx = near.x; z.tz = near.z; } }
    else if (k > 0) {
      z.aware += (0.3 + k * 3.2) * tick;
      if (z.aware >= 1) { z.state = 'chase'; z.target = near.id; z.lost = 0; z.tx = near.x; z.tz = near.z; world.emit({ type: 'growl', id: z.id, kind: z.kind, x: z.x, y: z.y, z: z.z, angry: true, spot: true }); z.growl = 3; }
      else if (z.aware > 0.3 && z.state !== 'alert') { z.state = 'alert'; z.timer = 3; }
      if (z.state === 'alert') { z.tx = near.x; z.tz = near.z; z.timer = 3; }
    } else z.aware = Math.max(0, z.aware - 0.16 * tick);
  }

  if (z.kind === 'shade') stepVeil(world, z, near, nd, dt);
  let speed = 0, gx = z.tx, gz = z.tz, hold = null;
  if (z.state === 'chase') {
    const p = world.players.get(z.target);
    z.lost += dt;
    if (!p || !p.alive) { z.state = 'idle'; z.timer = 2; z.attack = 0; }
    else {
      if (z.lost < 1.2) { z.tx = p.x; z.tz = p.z; } // ще секунду «відчуває», куди побіг гравець
      if (z.lost > ZOMBIE.loseAfter) { z.state = 'search'; z.timer = 9; z.aware = 0.55; }
      gx = z.tx; gz = z.tz; speed = z.speed * (fury(world) > 1 ? 1.1 : 1);
      const car = p.vehicle === null ? null : world.carOf(p), d = car ? carDistance(car, z.x, z.z) + 0.75 : Math.hypot(p.x - z.x, p.z - z.z), up = p.room ? 0 : p.y - z.y, reach = up < (K.low ? 0.6 : ZOMBIE.reachUp) && up > -1.6;
      const seek = p.room && car ? (doorway(car) && d < 9 ? toDoorstep(car, z.x, z.z) : null) : car && d < 5 && z.id % 5 && Math.abs(car.speed) < 1.5 ? toDriverDoor(car, z.x, z.z) : null; if (seek) { gx = seek[0]; gz = seek[1]; } // більшість пробирається до дверей водія, решта б'є, куди дійшла
      if (K.scream && (z.screamIn -= dt) < 0 && z.lost < 1 && d < 45) { z.screamIn = 20; z.stun = 1.3; z.growl = 4; world.emit({ type: 'scream', id: z.id, x: z.x, y: z.y, z: z.z }); makeNoise(world, z.x, z.z, K.scream); } // кличе решту
      hold = K.mutant && z.attack <= 0 ? useGift(world, z, p, d, dt, car) : null; if (z.state === 'dead') return;
      if (hold) { gx = hold.gx ?? p.x; gz = hold.gz ?? p.z; speed = hold.speed ?? 0; }
      else if (z.attack > 0) {
        z.attack -= dt; speed = 0.6;
        if (z.attack <= 0) {
          z.cool = K.cool ?? ZOMBIE.cooldown; if (z.kind === 'shade') z.flee = rng.range(1.8, 3);
          if (d < 1.95 && reach && col.clear(z.x, z.y + 1.2, z.z, p.x, p.y + 0.9, p.z))
          {
            world.hurt(p, rng.range(...K.damage), 'zombie', rng.chance(ZOMBIE.bleedChance), z);
            if (K.push && p.vehicle === null) { p.vx += (p.x - z.x) / (d || 1) * K.push; p.vz += (p.z - z.z) / (d || 1) * K.push; }
            if (K.foul && p.alive && p.vehicle === null) { soil(p, 25); if (!p.ills.poison && rng.chance(0.35 * (1 - wornStats(p).air))) fallIll(world, p, 'poison', 30); }
          }
        }
      } else if (d < 1.5 && reach && (!seek || seek[2])) {
        speed = 0;
        if (z.cool < 0) { z.attack = ZOMBIE.windup; world.emit({ type: 'swing', id: z.id, x: z.x, y: z.y, z: z.z }); }
      }
    }
  } else if (z.state === 'search') {
    z.timer -= dt; speed = z.speed * 0.5;
    if (Math.hypot(gx - z.x, gz - z.z) < 1.5) { speed = 0; z.yaw = wrap(z.yaw + Math.sin(z.timer * 1.1 + z.id) * dt * 1.6); } // роззирається
    if (z.timer < 0) { z.state = 'idle'; z.timer = 1; z.homeX = z.x; z.homeZ = z.z; }
  } else if (z.state === 'alert') { // придивляється, потім повільно йде глянути
    z.timer -= dt; speed = z.aware > 0.6 ? (K.walk ?? ZOMBIE.walk) * 1.5 : 0;
    if (z.timer < 0) { z.state = z.aware > 0.5 ? 'search' : 'idle'; z.timer = 6; }
  } else {
    z.timer -= dt;
    if (z.pack) { movePack(world, z.pack); z.homeX = z.pack.x; z.homeZ = z.pack.z; }
    if (z.timer < 0) {
      z.timer = rng.range(3, 9);
      if (rng.chance(z.pack ? 0.9 : 0.6)) { const a = rng.range(0, TAU), r = z.pack ? rng.range(1, 6) : rng.range(3, 14); z.tx = z.homeX + Math.cos(a) * r; z.tz = z.homeZ + Math.sin(a) * r; }
      else { z.tx = z.x; z.tz = z.z; }
    }
    gx = z.tx; gz = z.tz;
    speed = Math.hypot(gx - z.x, gz - z.z) > 1 ? (K.walk ?? ZOMBIE.walk) * (z.pack ? 1.4 : 1) : 0;
  }
  if (z.stun > 0) speed *= 0.15;

  if (speed > 0) [gx, gz] = through(world, z, gx, gz);

  let dx = gx - z.x, dz = gz - z.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.05) { dx /= dist; dz /= dist; } else { dx = dz = 0; }
  if (z.dodge > 0) { const s = z.dodgeSide; [dx, dz] = [dx * 0.25 - dz * s, dz * 0.25 + dx * s]; }
  if (speed > 0 || z.attack > 0 || z.state === 'alert' || (z.state === 'chase' && dist > 0.1)) {
    const want = Math.atan2(-dx, -dz);
    if (dx || dz) z.yaw = wrap(z.yaw + wrap(want - z.yaw) * Math.min(1, dt * 7));
  }
  const k = Math.min(1, dt * 8);
  if (!hold?.hold || hold.still) { z.vx += (dx * speed - z.vx) * k; z.vz += (dz * speed - z.vz) * k; }

  const ox = z.x, oz = z.z;
  col.move(z, ZOMBIE.radius, K.low ? 0.6 : ZOMBIE.height, 0.45, PLAYER.gravity, dt); fence(world, z);
  if (z.y < -1.2) z.y = -1.2;
  z.pace = Math.hypot(z.x - ox, z.z - oz) / dt;
  if (speed > 0.5 && z.pace < speed * 0.6 && (z.state === 'chase' || z.state === 'search') && pushLeaf(world, z, dx, dz, dt, rng.range(...DOORS.claw) * (K.mutant ? 1.7 : 1))) { z.stuck = 0; z.lost = Math.max(0, z.lost - 1); } // чує за дверима й не відступає
  if (z.knock > 0 && speed > 0.5 && z.pace < speed * 0.6) z.stuck = 0; // біля дверей не топчеться, а б'є
  if (speed > 0.5 && z.pace < speed * 0.3 && z.dodge < 0 && z.attack <= 0) {
    z.stuck += dt;
    if (z.stuck > 0.35) { z.stuck = 0; z.dodge = rng.range(0.4, 1.1); z.dodgeSide = -z.dodgeSide; }
  } else z.stuck = 0;
}

export function separateZombies(list) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z;
    if (Math.abs(dx) > 0.8 || Math.abs(dz) > 0.8) continue;
    const d = Math.hypot(dx, dz) || 0.01;
    if (d < 0.75) { const p = (0.75 - d) * 0.12; a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p; }
  }
}
