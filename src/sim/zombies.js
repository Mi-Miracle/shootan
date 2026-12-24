import { ZOMBIE, PLAYER } from './config.js';
import { carDistance } from './vehicles.js';

const TAU = Math.PI * 2;
const wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

export function makeZombie(world, x, z) {
  const r = world.rng;
  return {
    id: world.newId(), x, z, y: world.map.terrain.height(x, z), vx: 0, vy: 0, vz: 0, grounded: true,
    yaw: r.range(-Math.PI, Math.PI), hp: ZOMBIE.hp, state: 'idle', homeX: x, homeZ: z, look: r.int(0, 5),
    speed: r.range(ZOMBIE.runMin, ZOMBIE.runMax), timer: r.range(0, 4), sense: r.next() * 0.25, target: null,
    tx: x, tz: z, lost: 0, stuck: 0, dodge: 0, dodgeSide: 1, attack: 0, cool: 0, stun: 0, deadFor: 0, growl: r.range(2, 9), pace: 0,
  };
}

const buildingAt = (world, x, z) => world.map.buildings.find((b) => b.inside
  && x > b.inside.minX && x < b.inside.maxX && z > b.inside.minZ && z < b.inside.maxZ);

function canSee(world, z, p, d) {
  const night = world.nightness();
  let range = ZOMBIE.sightDay + (ZOMBIE.sightNight - ZOMBIE.sightDay) * night;
  if (p.crouched) range *= 0.45; else if (p.pace > 5) range *= 1.2;
  if (p.flashlight && night > 0.4) range *= 1.7;
  if (z.state === 'chase') range *= 1.5;
  if (d > range) return false;
  const dx = p.x - z.x, dz = p.z - z.z;
  const facing = (-Math.sin(z.yaw) * dx - Math.cos(z.yaw) * dz) / (d || 1);
  if (z.state !== 'chase' && facing < 0.2 && d > (p.crouched ? 1.4 : 3)) return false;
  return world.map.col.clear(z.x, z.y + 1.55, z.z, p.x, p.y + (p.crouched ? 0.9 : 1.5), p.z);
}

export function alertZombie(z, x, zz) {
  if (z.state === 'dead' || z.state === 'chase') return;
  z.state = 'search'; z.tx = x; z.tz = zz; z.timer = 14;
}

export function stepZombie(world, z, dt) {
  const col = world.map.col, rng = world.rng;
  if (z.state === 'dead') { z.deadFor += dt; return; }

  let near = null, nd = Infinity;
  for (const p of world.players.values()) {
    const d = Math.hypot(p.x - z.x, p.z - z.z);
    if (p.alive && d < nd) { near = p; nd = d; }
  }
  if (!near || nd > ZOMBIE.activeRange) { z.pace = 0; return; }

  z.cool -= dt; z.stun -= dt; z.dodge -= dt; z.growl -= dt;
  if (z.growl < 0) { z.growl = z.state === 'chase' ? rng.range(1.5, 4) : rng.range(6, 16); if (nd < 45) world.emit({ type: 'growl', x: z.x, y: z.y, z: z.z, angry: z.state === 'chase' }); }

  z.sense -= dt;
  if (z.sense < 0) {
    z.sense = 0.22;
    if (canSee(world, z, near, nd)) {
      if (z.state !== 'chase') { world.emit({ type: 'growl', x: z.x, y: z.y, z: z.z, angry: true }); z.growl = 3; }
      z.state = 'chase'; z.target = near.id; z.lost = 0; z.tx = near.x; z.tz = near.z;
    } else {
      const loud = near.vehicle === null && near.grounded ? (near.pace > 5 ? 15 : near.pace > 2.5 ? 6 : 0) * world.quietness(near) : 0;
      if (nd < loud) alertZombie(z, near.x, near.z);
    }
  }

  let speed = 0, gx = z.tx, gz = z.tz;
  if (z.state === 'chase') {
    const p = world.players.get(z.target);
    z.lost += dt;
    if (!p || !p.alive) { z.state = 'idle'; z.timer = 2; z.attack = 0; }
    else {
      if (z.lost < 1.2) { z.tx = p.x; z.tz = p.z; } // ще секунду «відчуває», куди побіг гравець
      if (z.lost > ZOMBIE.loseAfter) { z.state = 'search'; z.timer = 8; }
      gx = z.tx; gz = z.tz; speed = z.speed;
      const car = p.vehicle === null ? null : world.carOf(p), d = car ? carDistance(car, z.x, z.z) + 0.75 : Math.hypot(p.x - z.x, p.z - z.z), dy = Math.abs(p.y - z.y);
      if (z.attack > 0) {
        z.attack -= dt; speed = 0.6;
        if (z.attack <= 0) {
          z.cool = ZOMBIE.cooldown;
          if (d < 1.95 && dy < 1.6 && col.clear(z.x, z.y + 1.2, z.z, p.x, p.y + 0.9, p.z))
            world.hurt(p, rng.range(...ZOMBIE.damage), 'zombie', rng.chance(ZOMBIE.bleedChance), z);
        }
      } else if (d < 1.5 && dy < 1.6) {
        speed = 0;
        if (z.cool < 0) { z.attack = ZOMBIE.windup; world.emit({ type: 'swing', id: z.id, x: z.x, y: z.y, z: z.z }); }
      }
    }
  } else if (z.state === 'search') {
    z.timer -= dt; speed = z.speed * 0.62;
    if (Math.hypot(gx - z.x, gz - z.z) < 1.5) speed = 0;
    if (z.timer < 0) { z.state = 'idle'; z.timer = 1; z.homeX = z.x; z.homeZ = z.z; }
  } else {
    z.timer -= dt;
    if (z.timer < 0) {
      z.timer = rng.range(3, 9);
      if (rng.chance(0.6)) { const a = rng.range(0, TAU), r = rng.range(3, 14); z.tx = z.homeX + Math.cos(a) * r; z.tz = z.homeZ + Math.sin(a) * r; }
      else { z.tx = z.x; z.tz = z.z; }
    }
    gx = z.tx; gz = z.tz;
    speed = Math.hypot(gx - z.x, gz - z.z) > 1 ? ZOMBIE.walk : 0;
  }
  if (z.stun > 0) speed *= 0.15;

  // Шлях крізь двері, коли зомбі й ціль по різні боки стін
  if (speed > 0) {
    const mine = buildingAt(world, z.x, z.z), goal = buildingAt(world, gx, gz);
    if (mine !== goal) {
      const b = mine ?? goal;
      let best = null, bd = Infinity;
      for (const d of b.doors) { const l = Math.hypot(d.ox - z.x, d.oz - z.z) + Math.hypot(d.ox - gx, d.oz - gz); if (l < bd) { bd = l; best = d; } }
      if (best) {
        const near = mine ? [best.ix, best.iz] : [best.ox, best.oz], far = mine ? [best.ox, best.oz] : [best.ix, best.iz];
        const ax = far[0] - near[0], az = far[1] - near[1], len = Math.hypot(ax, az);
        const side = Math.abs((z.x - near[0]) * az - (z.z - near[1]) * ax) / len;
        const past = ((z.x - near[0]) * ax + (z.z - near[1]) * az) / len;
        [gx, gz] = side < 0.35 && past > -0.6 ? far : near;
      }
    }
  }

  let dx = gx - z.x, dz = gz - z.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 0.05) { dx /= dist; dz /= dist; } else { dx = dz = 0; }
  if (z.dodge > 0) { const s = z.dodgeSide; [dx, dz] = [dx * 0.25 - dz * s, dz * 0.25 + dx * s]; }
  if (speed > 0 || z.attack > 0 || (z.state === 'chase' && dist > 0.1)) {
    const want = Math.atan2(-dx, -dz);
    if (dx || dz) z.yaw = wrap(z.yaw + wrap(want - z.yaw) * Math.min(1, dt * 7));
  }
  const k = Math.min(1, dt * 8);
  z.vx += (dx * speed - z.vx) * k; z.vz += (dz * speed - z.vz) * k;

  const ox = z.x, oz = z.z;
  col.move(z, ZOMBIE.radius, ZOMBIE.height, 0.45, PLAYER.gravity, dt);
  if (z.y < -1.2) z.y = -1.2;
  z.pace = Math.hypot(z.x - ox, z.z - oz) / dt;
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
