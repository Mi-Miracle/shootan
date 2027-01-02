import { POCKET, inPocket, midOf } from './breachdata.js';
import { clamp } from './rng.js';
// Статичні перешкоди: box {minX,minY,minZ,maxX,maxY,maxZ} або cyl {cyl:true,x,z,r,minY,maxY}.
const CELL = 8;
const key = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);

export class Colliders {
  constructor(terrain) { this.terrain = terrain; this.grid = new Map(); this.stamp = 0; }

  add(c) {
    c.stamp = 0;
    for (const k of this.cells(c)) { const l = this.grid.get(k); if (l) l.push(c); else this.grid.set(k, [c]); }
  }
  remove(c) {
    for (const k of this.cells(c)) { const l = this.grid.get(k), i = l ? l.indexOf(c) : -1; if (i < 0) continue; if (l.length === 1) this.grid.delete(k); else { l[i] = l.at(-1); l.pop(); } }
  }
  cells(c) {
    const out = [];
    const x0 = c.cyl ? c.x - c.r : c.minX, x1 = c.cyl ? c.x + c.r : c.maxX;
    const z0 = c.cyl ? c.z - c.r : c.minZ, z1 = c.cyl ? c.z + c.r : c.maxZ;
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) out.push(key(cx, cz));
    return out;
  }

  near(x, z, r, out = []) {
    const stamp = ++this.stamp;
    for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++)
      for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++) {
        const list = this.grid.get(key(cx, cz));
        if (list) for (const c of list) if (c.stamp !== stamp) { c.stamp = stamp; if (!c.gone) out.push(c); }
      }
    return out;
  }

  /** Рухає тіло {x,y,z,vx,vy,vz,grounded} і розв'язує зіткнення. */
  move(b, r, h, step, gravity, dt) {
    const near = this.near(b.x, b.z, r + 1);
    b.x += b.vx * dt; b.z += b.vz * dt;
    if (inPocket(b.x)) { b.x = clamp(b.x, midOf(b.x) - POCKET.half + 12, midOf(b.x) + POCKET.half - 12); b.z = clamp(b.z, POCKET.z - POCKET.half + 12, POCKET.z + POCKET.half - 12); } else { const lim = this.terrain.half - 12, far = (this.terrain.south ?? this.terrain.half) - 12;
    b.x = Math.max(-lim, Math.min(lim, b.x)); b.z = Math.max(-lim, Math.min(far, b.z)); }

    for (let pass = 0; pass < 2; pass++) for (const c of near) {
      if (c.maxY <= b.y + step || c.minY >= b.y + h) continue;
      if (c.cyl) {
        const dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz) || 1e-6, min = r + c.r;
        if (d < min) { b.x = c.x + dx / d * min; b.z = c.z + dz / d * min; }
        continue;
      }
      const px = Math.max(c.minX, Math.min(c.maxX, b.x)), pz = Math.max(c.minZ, Math.min(c.maxZ, b.z));
      const dx = b.x - px, dz = b.z - pz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        b.x = px + dx / d * r; b.z = pz + dz / d * r;
      } else {
        const l = b.x - c.minX, R = c.maxX - b.x, t = b.z - c.minZ, B = c.maxZ - b.z, m = Math.min(l, R, t, B);
        if (m === l) b.x = c.minX - r; else if (m === R) b.x = c.maxX + r;
        else if (m === t) b.z = c.minZ - r; else b.z = c.maxZ + r;
      }
    }

    let ground = this.terrain.floor(b.x, b.z, b.y), ceil = Infinity;
    for (const c of near) {
      const over = c.cyl
        ? Math.hypot(b.x - c.x, b.z - c.z) < c.r + r * 0.6
        : b.x > c.minX - r * 0.6 && b.x < c.maxX + r * 0.6 && b.z > c.minZ - r * 0.6 && b.z < c.maxZ + r * 0.6;
      if (!over) continue;
      if (c.maxY <= b.y + step + 0.01) ground = Math.max(ground, c.maxY);
      else if (c.minY >= b.y + h * 0.7) ceil = Math.min(ceil, c.minY);
    }

    const was = b.grounded;
    b.vy -= gravity * dt;
    b.y += b.vy * dt;
    if (b.vy > 0 && b.y + h > ceil) { b.y = ceil - h; b.vy = 0; }
    if (b.y <= ground || (was && b.vy <= 0 && b.y - ground < 0.35)) {
      b.landing = was ? 0 : -b.vy;
      b.y = ground; b.vy = 0; b.grounded = true;
    } else { b.grounded = false; b.landing = 0; }
  }

  /** Найближче влучання променя в статичний світ: {t, kind} або null. */
  raycast(ox, oy, oz, dx, dy, dz, max) {
    let best = max, kind = null, col = null;
    const stamp = ++this.stamp;
    for (let s = 0; s <= max + 2; s += 2) {
      if (s - 12 > best) break;
      const list = this.grid.get(key(Math.floor((ox + dx * s) / CELL), Math.floor((oz + dz * s) / CELL)));
      if (!list) continue;
      for (const c of list) {
        if (c.stamp === stamp || c.gone || c.noRay) continue;
        c.stamp = stamp;
        const t = c.cyl ? rayCylinder(ox, oy, oz, dx, dy, dz, c) : rayBox(ox, oy, oz, dx, dy, dz, c);
        if (t !== null && t < best) { best = t; kind = c.stuff ?? c.mat ?? 'wood'; col = c; }
      }
    }
    for (let s = 1; s < best + 1; s += 1) {
      const t = Math.min(s, best);
      if (oy + dy * t < this.terrain.floor(ox + dx * t, oz + dz * t, oy + dy * t)) {
        let lo = t - 1, hi = t;
        for (let i = 0; i < 7; i++) {
          const m = (lo + hi) / 2;
          if (oy + dy * m < this.terrain.floor(ox + dx * m, oz + dz * m, oy + dy * m)) hi = m; else lo = m;
        }
        return { t: Math.max(0, hi), kind: 'ground' };
      }
    }
    return kind ? { t: best, kind, col } : null;
  }

  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    return d < 0.01 || !this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d);
  }
}

function rayBox(ox, oy, oz, dx, dy, dz, c) {
  let t0 = 0, t1 = Infinity;
  for (const [o, d, lo, hi] of [[ox, dx, c.minX, c.maxX], [oy, dy, c.minY, c.maxY], [oz, dz, c.minZ, c.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return null; continue; }
    const a = (lo - o) / d, b = (hi - o) / d;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    if (t0 > t1) return null;
  }
  return t0;
}

export function rayCylinder(ox, oy, oz, dx, dy, dz, c) {
  const fx = ox - c.x, fz = oz - c.z, a = dx * dx + dz * dz;
  if (a < 1e-9) return null;
  const b = fx * dx + fz * dz, q = fx * fx + fz * fz - c.r * c.r, disc = b * b - a * q;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0) return null;
  const y = oy + dy * t;
  return y >= c.minY && y <= c.maxY ? t : null;
}

export function raySphere(ox, oy, oz, dx, dy, dz, x, y, z, r) {
  const fx = ox - x, fy = oy - y, fz = oz - z;
  const b = fx * dx + fy * dy + fz * dz, disc = b * b - (fx * fx + fy * fy + fz * fz - r * r);
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t < 0 ? null : t;
}
