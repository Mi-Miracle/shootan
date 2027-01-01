import { can } from './skills.js';
import { lostBeast, penned } from './yards.js';
import { fence, havenAt } from './haven.js';
import { deed } from './journal.js';
import { flames } from './camp.js';
import { BEASTS, fury, hears, plate, stepQuills, stepRam } from './beasts.js';
import { ANIMALS, PLAYER } from './config.js';
import { beyond } from './geography.js';
import { spotsNear } from './radiation.js';
import { sees, wrap } from './senses.js';

const TAU = Math.PI * 2;
/*
 * parts: [уперед, висота, радіус, голова] для влучань. give: на що розбирається туша.
 * hunter: нападає, щойно помітить (вогонь відлякує); pack: кружляє між укусами; guard: кидається, якщо підійти ближче; knock: збиває з ніг;
 * bite без цього: відбивається, коли поранили. home: живе при фермах і далеко не ходить.
 */
export const SPECIES = {
  deer: { name: 'Олень', hp: 95, r: 0.42, h: 1.5, walk: 1.1, run: 9.2, see: 36, give: { rawmeat: 4, haunch: 2, hide: 2, bone: 3, antler: 2, liver: 1, heart: 1, kidney: 1, guts: 1, fat: 1 }, parts: [[0.42, 0.98, 0.27], [0, 0.98, 0.27], [-0.42, 0.98, 0.28], [0.72, 1.35, 0.16], [0.95, 1.58, 0.15, 1]] },
  boar: { name: 'Кабан', hp: 130, r: 0.4, h: 0.95, walk: 0.9, run: 6.4, see: 15, give: { rawmeat: 4, haunch: 1, hide: 1, bone: 2, liver: 1, heart: 1, kidney: 1, guts: 1, fat: 3 }, bite: [11, 18], guard: 6, knock: 6, parts: [[0.32, 0.56, 0.31], [-0.05, 0.55, 0.3], [-0.38, 0.52, 0.26], [0.72, 0.5, 0.19, 1]] },
  wolf: { name: 'Вовк', hp: 75, r: 0.35, h: 0.9, walk: 1.3, run: 7.3, see: 27, give: { rawmeat: 2, hide: 1, bone: 2, liver: 1, heart: 1, guts: 1 }, bite: [8, 14], hunter: true, pack: true, parts: [[0.3, 0.6, 0.21], [0, 0.6, 0.2], [-0.34, 0.6, 0.19], [0.66, 0.78, 0.15, 1]] },
  dog: { name: 'Здичавілий пес', hp: 50, r: 0.3, h: 0.75, walk: 1.4, run: 6.9, see: 20, give: { rawmeat: 1, hide: 1, bone: 1, liver: 1 }, bite: [5, 10], hunter: true, pack: true, parts: [[0.24, 0.5, 0.18], [-0.02, 0.51, 0.17], [-0.28, 0.5, 0.16], [0.54, 0.67, 0.13, 1]] },
  bear: { name: 'Ведмідь', hp: 340, r: 0.55, h: 1.3, walk: 1.0, run: 7.6, see: 24, give: { rawmeat: 8, haunch: 2, hide: 4, bone: 4, liver: 1, heart: 1, kidney: 2, guts: 2, fat: 4 }, bite: [20, 32], hunter: true, knock: 8, parts: [[0.45, 0.82, 0.38], [0, 0.78, 0.36], [-0.5, 0.8, 0.37], [1.08, 0.95, 0.2, 1]] },
  moose: { name: 'Лось', hp: 210, r: 0.5, h: 1.9, walk: 1.0, run: 8.3, see: 24, give: { rawmeat: 8, haunch: 2, hide: 3, bone: 4, antler: 2, liver: 2, heart: 1, kidney: 1, guts: 2, fat: 2 }, bite: [14, 24], guard: 5, knock: 8, parts: [[0.45, 1.42, 0.35], [0, 1.4, 0.32], [-0.52, 1.4, 0.33], [1.2, 1.6, 0.2, 1]] },
  horse: { name: 'Кінь Пржевальського', hp: 150, r: 0.48, h: 1.5, walk: 1.1, run: 10.5, see: 38, give: { rawmeat: 6, haunch: 2, hide: 3, bone: 4, liver: 1, heart: 1, kidney: 1, guts: 2, fat: 1 }, parts: [[0.45, 1.08, 0.32], [0, 1.05, 0.3], [-0.52, 1.08, 0.31], [0.82, 1.38, 0.17], [1.12, 1.42, 0.15, 1]] },
  fox: { name: 'Лисиця', hp: 30, r: 0.22, h: 0.5, walk: 1.0, run: 8.2, see: 24, give: { rawmeat: 1, hide: 1, bone: 1 }, parts: [[0.17, 0.34, 0.12], [-0.12, 0.34, 0.12], [0.38, 0.46, 0.08, 1]] },
  hare: { name: 'Заєць', hp: 10, r: 0.18, h: 0.3, walk: 0.7, run: 8, see: 13, give: { rawmeat: 1, bone: 1, liver: 1 }, parts: [[0, 0.16, 0.14], [0.16, 0.23, 0.08, 1]] },
  cow: { name: 'Корова', hp: 190, r: 0.55, h: 1.5, walk: 0.6, run: 4.6, see: 8, give: { rawmeat: 8, haunch: 2, hide: 3, bone: 4, liver: 2, heart: 1, kidney: 2, guts: 3, fat: 3 }, home: true, parts: [[0.5, 1.02, 0.38], [0, 1.0, 0.4], [-0.55, 1.02, 0.38], [1.08, 1.2, 0.2, 1]] },
  goat: { name: 'Коза', hp: 45, r: 0.28, h: 0.85, walk: 0.7, run: 4.8, see: 7, size: 0.62, give: { rawmeat: 3, hide: 1, bone: 2, liver: 1, heart: 1, guts: 1, fat: 1 }, home: true, parts: [[0.24, 0.6, 0.17], [0, 0.6, 0.17], [-0.24, 0.6, 0.17], [0.46, 0.86, 0.1, 1]] },
  chicken: { name: 'Курка', hp: 6, r: 0.15, h: 0.4, walk: 0.5, run: 3.4, see: 4.5, give: { rawmeat: 1, feather: 4, bone: 1, liver: 1 }, home: true, parts: [[0, 0.2, 0.14], [0.1, 0.36, 0.06, 1]] },
  ...BEASTS,
};

export function freeSpot(world, x, z, far) {
  const T = world.map.terrain;
  return !havenAt(world.map, x, z, 15) && T.height(x, z) > 1.6 && T.slope(x, z) < 0.45 && world.farFromPlayers(x, z, far) && !world.map.col.near(x, z, 1).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.6 : x > c.minX - 0.8 && x < c.maxX + 0.8 && z > c.minZ - 0.8 && z < c.maxZ + 0.8));
}
/** Одна тварина або група поруч. */
export function spawnAnimals(world, type, n, far = 70) {
  const S = SPECIES[type], r = world.rng, homes = world.map.places.filter((p) => p.kind === 'farm' || (type === 'chicken' && p.kind === 'village'));
  const hot = S.mutant ? spotsNear(world.map, 0, 0, 380) : []; // мутанти тримаються гарячих плям
  for (let i = 0; i < 60; i++) {
    let x, z;
    if (hot.length && i < 40) { const q = r.pick(hot), a = r.range(0, TAU), d = r.range(0, q.r + 25); x = q.x + Math.cos(a) * d; z = q.z + Math.sin(a) * d; } else if (S.home && homes.length) { const h = r.pick(homes), a = r.range(0, TAU), d = r.range(h.r * 0.5, h.r + 12); x = h.x + Math.cos(a) * d; z = h.z + Math.sin(a) * d; } else { x = r.range(-370, 370); z = r.range(-370, 370); if (world.map.places.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 40)) continue; }
    if (!freeSpot(world, x, z, far) || (S.hunter && (far = Math.max(far, 110), !world.farFromPlayers(x, z, far)))) continue;
    const herd = world.newId(); for (let k = 0, t = 0; k < n && t < 30; t++) { const ax = x + r.range(-5, 5) * (k ? 1 : 0), az = z + r.range(-5, 5) * (k ? 1 : 0); if (!freeSpot(world, ax, az, far * 0.8)) continue; k++; world.animals.push(Object.assign(makeAnimal(world, type, ax, az), { herd })); }
    return true;
  }
  return false;
}
export function makeAnimal(world, type, x, z) {
  const r = world.rng;
  return { id: world.newId(), type, x, z, y: world.map.terrain.height(x, z), vx: 0, vy: 0, vz: 0, grounded: true, yaw: r.range(-3, 3), hp: SPECIES[type].hp, state: 'graze', homeX: x, homeZ: z, tx: x, tz: z, timer: r.range(1, 8), sense: r.next() * 0.3, pace: 0, dead: 0, cool: 0, target: null, scare: null, seed: r.next(), bend: 0, call: r.range(5, 40) };
}

export function stepAnimal(world, a, dt) {
  const S = SPECIES[a.type], r = world.rng, col = world.map.col;
  if (a.state === 'dead') { a.dead += dt; if (a.dead < 3) { a.vx *= 1 - 4 * dt; a.vz *= 1 - 4 * dt; col.move(a, S.r, S.h, 0.4, PLAYER.gravity, dt); } return; }
  let p = null, d = Infinity;
  for (const q of world.players.values()) if (q.alive) { const l = Math.hypot(q.x - a.x, q.z - a.z); if (l < d) { d = l; p = q; } }
  if (!p || d > ANIMALS.active) { a.pace = 0; return; }
  a.cool -= dt; a.timer -= dt; a.sense -= dt; a.call -= dt;
  if (a.call < 0) { a.call = r.range(14, 60); if (d < (a.type === 'wolf' || a.type === 'twinwolf' ? 150 : 90) && a.state !== 'flee') world.emit({ type: 'call', id: a.id, kind: a.type, x: a.x, y: a.y, z: a.z, ...(a.state === 'attack' && { mood: 'angry' }) }); if (a.state === 'attack') a.call = r.range(2.5, 5); }
  const flee = (x, z, t) => { if (a.state !== 'flee' && d < 80) world.emit({ type: 'call', id: a.id, kind: a.type, x: a.x, y: a.y, z: a.z, scared: true }); const y = Math.atan2(a.x - x, a.z - z) + r.range(-0.5, 0.5); a.state = 'flee'; a.timer = t; a.tx = a.x + Math.sin(y) * 45; a.tz = a.z + Math.cos(y) * 45; };
  if (a.sense < 0) {
    a.sense = 0.25;
    const k = a.pen ? 0 : S.blind ? p.cheat?.ghost ? 0 : hears(p, d) : sees(world, a, p, d, S.see, !S.home, S.h * 0.9), fire = flames(world).find((f) => Math.hypot(f.x - a.x, f.z - a.z) < 13);
    if (S.hunter) {
      const kin = a.state !== 'attack' && a.hp >= SPECIES[a.type].hp && can(p, 'packkin'); // свій у лісі: спокійні хижаки не нападають перші
      if (fire) flee(fire.x, fire.z, 4); // хижаки бояться вогню
      else if (k > 0 && !kin && a.state !== 'attack' && a.state !== 'flee') for (const b of world.animals) if (b.type === a.type && b.state !== 'dead' && Math.hypot(b.x - a.x, b.z - a.z) < 25) { if (b.state !== 'attack') b.call = r.range(0, 1.2); b.state = 'attack'; b.target = p.id; b.timer = 9; }
      if (k > 0 && a.state === 'attack') a.timer = 9;
    } else if (S.guard && k > 0 && d < S.guard && p.vehicle === null && a.state !== 'flee') { if (a.state !== 'attack') world.emit({ type: 'call', id: a.id, kind: a.type, x: a.x, y: a.y, z: a.z, mood: 'angry' }); a.state = 'attack'; a.target = p.id; a.timer = 6; }
    else if (a.state !== 'attack' && k > (a.state === 'flee' ? 0 : 0.12)) flee(p.x, p.z, r.range(3, 6));
    else if (k > 0 && a.state !== 'flee' && a.state !== 'attack') { a.state = 'alert'; a.timer = 2; a.tx = p.x; a.tz = p.z; }
    if (a.pen && a.scare?.k < 0.5) a.scare = null; if (a.scare && a.state !== 'attack') { const s = a.scare; if (S.hunter ? s.k > 0.75 : s.k > 0.15) flee(s.x, s.z, r.range(3, 7)); else if (a.state !== 'flee') { a.state = 'alert'; a.timer = 2.5; a.tx = s.x; a.tz = s.z; } }
    a.scare = null;
  }
  let speed = 0, gx = a.tx, gz = a.tz;
  if (a.state === 'attack') {
    const q = world.players.get(a.target); if (!q?.alive || a.timer < 0) { a.state = 'graze'; a.timer = 2; } else {
      const l = Math.hypot(q.x - a.x, q.z - a.z), car = q.vehicle !== null, reach = S.r + 1, mad = fury(a); gx = q.x; gz = q.z; speed = l > reach * 0.8 ? S.run * mad : 0; const aim = S.quills ? stepQuills(world, a, q, l, dt) : S.shell ? stepRam(world, a, q, l, dt) : null; if (aim) ({ gx, gz, speed } = aim);
      // Вовки кружляють між укусами
      if (S.pack && a.cool > 0.2 && l < 6) { const s = a.seed > 0.5 ? 1 : -1; gx = q.x + (a.z - q.z) * s + (a.x - q.x) * 0.9; gz = q.z - (a.x - q.x) * s + (a.z - q.z) * 0.9; speed = S.run * 0.6; }
      if (car && l < 5) flee(q.x, q.z, 5);
      else if (l < reach && a.cool < 0 && !(a.gasp > 0) && Math.abs(q.y - a.y) < 1.4) { a.cool = S.double && !a.again ? 0.45 : r.range(1.3, 2.2) / mad; a.again = S.double && !a.again; a.bite = 0.35; world.emit({ type: 'bite', kind: a.type, x: a.x, y: a.y, z: a.z }); world.hurt(q, r.range(...S.bite) * mad, a.type, r.chance(0.3), a); if (S.knock) { q.vx += (q.x - a.x) / l * S.knock; q.vz += (q.z - a.z) / l * S.knock; if (S.guard && r.chance(0.5)) flee(q.x, q.z, 5); } }
    }
  } else if (a.state === 'flee') { speed = S.run * (a.hp < S.hp * 0.4 ? 0.62 : 1); if (a.timer < 0 || Math.hypot(gx - a.x, gz - a.z) < 2) { a.state = 'graze'; a.timer = r.range(2, 5); a.homeX = a.x; a.homeZ = a.z; a.tx = a.x; a.tz = a.z; } }
  else if (a.state === 'alert') { if (a.timer < 0) { a.state = 'graze'; a.tx = a.x; a.tz = a.z; a.timer = 2; } }
  else {
    if (a.timer < 0 && !S.home && r.chance(0.3)) { // стадо переходить на нове місце, усі разом
      const an = r.range(0, TAU), l = r.range(35, 90), x = a.x + Math.sin(an) * l, z = a.z + Math.cos(an) * l;
      for (const b of a.herd === undefined ? [a] : world.animals) if (b === a || (b.herd === a.herd && b.state === 'graze')) { b.tx = b.homeX = x + r.range(-5, 5); b.tz = b.homeZ = z + r.range(-5, 5); b.timer = r.range(16, 30); b.trot = true; }
    } else if (a.timer < 0) { a.trot = false; a.timer = r.range(4, 12); const go = r.chance(S.hunter ? 0.8 : 0.5), an = r.range(0, TAU), l = r.range(3, S.hunter ? 40 : 14); a.tx = go ? a.homeX + Math.cos(an) * l : a.x; a.tz = go ? a.homeZ + Math.sin(an) * l : a.z; if (S.hunter && go) { a.homeX = a.tx; a.homeZ = a.tz; } }
    gx = a.tx; gz = a.tz; speed = Math.hypot(gx - a.x, gz - a.z) > 1 ? S.walk * (a.trot ? 2.1 : 1) : 0;
  }
  a.bite = Math.max(0, (a.bite ?? 0) - dt); a.bend = speed === 0 && a.state === 'graze' && (!S.hunter || S.blind) ? 1 : 0;
  let dx = gx - a.x, dz = gz - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const T = world.map.terrain; // не забігати у воду
  if (speed > 0 && a.y > T.height(a.x, a.z) - 1.5 && T.height(a.x + dx * 4, a.z + dz * 4) < 0.6) { const s = a.seed > 0.5 ? 1 : -1; [dx, dz] = [dz * s, -dx * s]; a.tx = a.x + dx * 25; a.tz = a.z + dz * 25; }
  if (a.dodge > 0) { a.dodge -= dt; const s = a.side; [dx, dz] = [dx * 0.2 - dz * s, dz * 0.2 + dx * s]; }
  if (speed > 0 || a.state === 'alert') a.yaw = wrap(a.yaw + wrap(Math.atan2(-dx, -dz) - a.yaw) * Math.min(1, dt * (speed > 3 ? 6 : 3)));
  const k = Math.min(1, dt * 4); a.vx += (-Math.sin(a.yaw) * speed - a.vx) * k; a.vz += (-Math.cos(a.yaw) * speed - a.vz) * k;
  const ox = a.x, oz = a.z; col.move(a, S.r, S.h, 0.4, PLAYER.gravity, dt); if (S.hunter || S.mutant || (!a.pen && beyond(a.x, a.z))) fence(world, a); /* на бази за периметром звірі не заходять */ if (a.pen) penned(a); a.pace = Math.hypot(a.x - ox, a.z - oz) / dt;
  if (speed > 0 && a.pace < speed * 0.25) { a.stuck = (a.stuck ?? 0) + dt; if (a.stuck > 0.4) { a.stuck = 0; a.dodge = r.range(0.5, 1.2); a.side = -(a.side ?? 1); } } else a.stuck = 0;
}

export function hurtAnimal(world, a, dmg, p, dx, dz) {
  if (a.state === 'dead') return;
  const S = SPECIES[a.type], calm = fury(a) === 1; dmg *= plate(a, dx, dz); a.hp -= dmg; if (calm && a.hp > 0 && fury(a) > 1) { a.cool = 0.6; world.emit({ type: 'call', id: a.id, kind: a.type, x: a.x, y: a.y, z: a.z, mood: 'angry' }); } a.vx += dx * 2; a.vz += dz * 2;
  if (a.hp <= 0) { a.state = 'dead'; a.dead = 0; if (p.gear) deed(world, p, S.mutant ? 'beast' : 'hunt'); a.vy = Math.min(4, Math.hypot(a.vx, a.vz) * 0.3); if (a.pen) lostBeast(world, a, p); else if (world.life) world.life.cull(a); else world.animalRespawns.push({ type: a.type, t: ANIMALS.respawn }); world.emit({ type: 'call', id: a.id, kind: a.type, x: a.x, y: a.y, z: a.z, mood: 'death' }); return; }
  if (S.bite && p.id !== null) for (const b of world.animals) { if (b.type === a.type && b.state !== 'dead' && (b === a || (S.hunter && Math.hypot(b.x - a.x, b.z - a.z) < 30))) { b.state = 'attack'; b.target = p.id; b.timer = 10; } } else a.scare = { x: p.x, z: p.z, k: 1 };
}
