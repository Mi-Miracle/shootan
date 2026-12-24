import { hash2 } from './rng.js';

// len, wid, h: габарити; base: колісна база; off: швидкість поза дорогою; seat: очі водія [x, y, z], машина дивиться в -z
export const VEHICLES = {
  niva: { name: 'Нива', len: 3.75, wid: 1.68, h: 1.64, base: 2.2, track: 1.42, wheelR: 0.34, max: 22, accel: 6, off: 0.85, cargo: [8, 4], tank: 42, seat: [-0.36, 1.2, 0.14] },
  volga: { name: 'Волга', len: 4.75, wid: 1.8, h: 1.48, base: 2.8, track: 1.47, wheelR: 0.33, max: 28, accel: 6.6, off: 0.55, cargo: [8, 5], tank: 55, seat: [-0.38, 1.08, 0.2] },
  bus: { name: 'Буханка', len: 4.4, wid: 1.94, h: 2.08, base: 2.3, track: 1.45, wheelR: 0.37, max: 18, accel: 4.6, off: 0.75, cargo: [8, 8], tank: 70, seat: [-0.45, 1.62, -1.15] },
};
export const CAR_SLOTS = ['battery', 'plug', 'wheel1', 'wheel2', 'wheel3', 'wheel4'];
export const wheelCount = (v) => [1, 2, 3, 4].filter((i) => v.att[`wheel${i}`]).length;

/** Чому не їде, або null. */
export function carTrouble(v) {
  if (v.hp <= 0) return 'Двигун розбитий, потрібен набір інструментів';
  if (!v.att.battery) return 'Немає акумулятора';
  if (!v.att.plug) return 'Немає свічки запалювання';
  if (wheelCount(v) < 4) return `Бракує коліс: ${4 - wheelCount(v)}`;
  if (v.fuel <= 0) return 'Порожній бак';
  return null;
}

export const toLocal = (v, x, z) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = x - v.x, dz = z - v.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const toWorld = (v, lx, lz) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return [v.x + lx * c + lz * s, v.z - lx * s + lz * c]; };

/** Відстань від точки до борту. */
export function carDistance(v, x, z) {
  const d = VEHICLES[v.type], [lx, lz] = toLocal(v, x, z);
  return Math.hypot(Math.max(0, Math.abs(lx) - d.wid / 2), Math.max(0, Math.abs(lz) - d.len / 2));
}

/** Виштовхує тіло з кузова. Повертає true, якщо було зіткнення. */
export function pushFromCar(v, b, r) {
  const d = VEHICLES[v.type];
  if (b.y > v.y + d.h || b.y + 1.7 < v.y) return false;
  const [lx, lz] = toLocal(v, b.x, b.z), hx = d.wid / 2 + r, hz = d.len / 2 + r;
  if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return false;
  const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
  [b.x, b.z] = px < pz ? toWorld(v, Math.sign(lx || 1) * hx, lz) : toWorld(v, lx, Math.sign(lz || 1) * hz);
  return true;
}

/** Промінь проти кузова в його власних координатах. */
export function rayCar(v, ox, oy, oz, dx, dy, dz) {
  const d = VEHICLES[v.type], [lx, lz] = toLocal(v, ox, oz), s = Math.sin(v.yaw), c = Math.cos(v.yaw), ldx = dx * c - dz * s, ldz = dx * s + dz * c;
  let t0 = 0, t1 = Infinity;
  for (const [o, k, lo, hi] of [[lx, ldx, -d.wid / 2, d.wid / 2], [oy, dy, v.y + 0.3, v.y + d.h], [lz, ldz, -d.len / 2, d.len / 2]]) {
    if (Math.abs(k) < 1e-9) { if (o < lo || o > hi) return null; continue; }
    const a = (lo - o) / k, b = (hi - o) / k; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) return null;
  }
  return t0;
}

export function makeCar(world, spot, ready) {
  const type = spot.type, v = { uid: world.newId(), type, x: spot.x, z: spot.z, y: world.map.terrain.height(spot.x, spot.z), yaw: spot.yaw, pitch: 0, roll: 0, vx: 0, vz: 0, speed: 0, steer: 0, spin: 0,
    hp: ready ? 85 : world.rng.int(35, 80), fuel: VEHICLES[type].tank * (ready ? 0.5 : world.rng.range(0.03, 0.3)), lights: false, driver: null, throttle: 0, color: hash2(spot.x, spot.z, 5), att: {}, cargo: [] };
  const miss = ready ? [] : ['battery', 'plug', 'wheel1', 'wheel3'].filter(() => world.rng.chance(0.42));
  for (const s of CAR_SLOTS) v.att[s] = miss.includes(s) ? null : world.make(s.startsWith('wheel') ? 'wheel' : s);
  return v;
}

export function stepCar(world, v, dt) {
  const d = VEHICLES[v.type], p = v.driver === null ? null : world.players.get(v.driver), I = p?.input, T = world.map.terrain;
  if (!p && Math.abs(v.vx) + Math.abs(v.vz) < 0.02 && v.settled) return;
  const ok = p && !carTrouble(v), gas = ok ? I.mz : 0;
  v.throttle = gas;
  let fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), sp = v.vx * fx + v.vz * fz;
  const road = world.map.isRoad(v.x, v.z), max = d.max * (road ? 1 : d.off) * (v.hp < 25 ? 0.6 : 1);

  const steer = (I?.mx ?? 0) * (0.58 / (1 + Math.abs(sp) * 0.085));
  v.steer += (steer - v.steer) * Math.min(1, dt * 5.5);
  let a = 0;
  if (gas > 0) a = sp < -0.5 ? 13 : d.accel * Math.max(0, 1 - sp / max) * 1.25; else if (gas < 0) a = sp > 0.5 ? -13 : -d.accel * 0.7 * Math.max(0, 1 + sp / 6);
  const hand = !!I?.jump || !p, slope = (T.height(v.x + fx * 1.5, v.z + fz * 1.5) - T.height(v.x - fx * 1.5, v.z - fz * 1.5)) / 3;
  if (!hand) a -= 6 * slope;
  sp += a * dt;
  const drag = (hand ? 9 : 0.7) + Math.abs(sp) * (road ? 0.03 : 0.09) + (v.y < -0.25 ? 12 : 0);
  sp = Math.sign(sp) * Math.max(0, Math.abs(sp) - drag * dt);

  v.yaw -= sp / d.base * Math.tan(v.steer) * dt * (hand && p ? 1.35 : 1);
  fx = -Math.sin(v.yaw); fz = -Math.cos(v.yaw);
  // Бічне ковзання: ручник і ґрунт тримають гірше
  const lx = v.vx - fx * (v.vx * fx + v.vz * fz), lz = v.vz - fz * (v.vx * fx + v.vz * fz), keep = Math.exp(-dt * (hand && p ? 2 : road ? 11 : 6.5));
  v.vx = fx * sp + lx * keep; v.vz = fz * sp + lz * keep;
  v.x += v.vx * dt; v.z += v.vz * dt;

  const r = d.wid / 2 * 0.96, off = d.len / 2 - r;
  for (const k of [-off, 0, off]) {
    let [cx, cz] = toWorld(v, 0, k);
    for (const c of world.map.col.near(cx, cz, r)) {
      if (c.maxY < v.y + 0.4 || c.minY > v.y + d.h) continue;
      const qx = c.cyl ? c.x : Math.max(c.minX, Math.min(c.maxX, cx)), qz = c.cyl ? c.z : Math.max(c.minZ, Math.min(c.maxZ, cz)), R = r + (c.cyl ? c.r : 0);
      let nx = cx - qx, nz = cz - qz; const dist = Math.hypot(nx, nz);
      if (dist >= R) continue;
      if (dist < 1e-4) { nx = v.x - (c.cyl ? c.x : (c.minX + c.maxX) / 2); nz = v.z - (c.cyl ? c.z : (c.minZ + c.maxZ) / 2); }
      const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      v.x += nx * (R - dist); v.z += nz * (R - dist); cx += nx * (R - dist); cz += nz * (R - dist);
      const hit = -(v.vx * nx + v.vz * nz);
      if (hit > 0) {
        v.vx += nx * hit * 1.15; v.vz += nz * hit * 1.15; v.yaw += Math.sign(k) * (nx * Math.cos(v.yaw) - nz * Math.sin(v.yaw)) * Math.min(0.04, hit * 0.006);
        if (hit > 3) { v.hp = Math.max(0, v.hp - (hit - 3) * 3.2); world.emit({ type: 'crash', x: cx, y: v.y + 0.6, z: cz, hit }); if (p && hit > 10) world.hurt(p, (hit - 10) * 4, 'crash'); }
      }
    }
  }
  for (const o of world.vehicles) if (o !== v) {
    const dx = v.x - o.x, dz = v.z - o.z, l = Math.hypot(dx, dz) || 1, min = (d.len + VEHICLES[o.type].len) * 0.3;
    if (l < min) { const k = min - l; v.x += dx / l * k; v.z += dz / l * k; v.vx *= 0.8; v.vz *= 0.8; }
  }
  const lim = T.half - 14; v.x = Math.max(-lim, Math.min(lim, v.x)); v.z = Math.max(-lim, Math.min(lim, v.z));

  v.speed = v.vx * fx + v.vz * fz; v.spin += v.speed / d.wheelR * dt;
  const H = (x, z) => { const [wx, wz] = toWorld(v, x, z); return T.height(wx, wz); }, t = d.track / 2, b = d.base / 2;
  const fl = H(-t, -b), fr = H(t, -b), rl = H(-t, b), rr = H(t, b), k = Math.min(1, dt * 14), y = (fl + fr + rl + rr) / 4;
  v.y += (y - v.y) * Math.min(1, dt * 20); v.pitch += (Math.atan2((fl + fr - rl - rr) / 2, d.base) - v.pitch) * k; v.roll += (Math.atan2((fr + rr - fl - rl) / 2, d.track) - v.roll) * k;
  v.settled = !p && Math.abs(v.speed) < 0.02 && Math.abs(y - v.y) < 0.01;

  if (ok) {
    v.fuel = Math.max(0, v.fuel - (0.006 + Math.abs(gas) * 0.045) * dt);
    if ((v.noiseIn = (v.noiseIn ?? 0) - dt) < 0) { v.noiseIn = 0.6; world.noise(v.x, v.z, gas ? 48 : 22); }
    if (v.y < -0.7) v.hp = Math.max(0, v.hp - 6 * dt);
  }
  const fast = Math.hypot(v.vx, v.vz);
  for (const z of world.zombies) {
    if (z.state === 'dead' || Math.abs(z.x - v.x) > 4 || Math.abs(z.z - v.z) > 4) continue;
    if (fast > 3.5 && carDistance(v, z.x, z.z) < 0.3) {
      world.hurtZombie(z, fast * 11, p ?? { id: null, x: v.x, z: v.z, kills: 0 }, v.vx / fast * 1.6, v.vz / fast * 1.6, true);
      world.emit({ type: 'thump', x: z.x, y: z.y + 0.9, z: z.z }); v.vx *= 0.9; v.vz *= 0.9; v.hp = Math.max(0, v.hp - 1.2);
    }
  }
}
