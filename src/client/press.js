import * as THREE from 'three';
import { CARRIER, GUNSHIP, HAULER, HELI } from '../sim/config.js';
import { RIDES } from '../sim/rides.js';
import { DRIVE, VEHICLES, surface } from '../sim/vehicles.js';

/*
 * Прим'ята трава: карта довкола гравця, клітинка CELL метрів. Карта закільцьована: клітинка світу лежить у клітинці карти за остачею, далеке й старе стирається.
 * Траву читає шейдер (snowy() у season.js, uPress): 1 притиснута до землі. Під самим авто трави не видно зовсім, тому вона не лізе крізь підлогу салону; за колесами вона лежить LIFE секунд і поволі встає.
 */
export const N = 512, CELL = 0.25, LIFE = 240, NEAR = 58;
const data = new Uint8Array(N * N), tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
export const PRESS = { uPress: { value: tex }, uPressAt: { value: 1 / (N * CELL) } };
const wrap = (q) => ((q % N) + N) % N;
export class Press {
  constructor() { this.cells = new Map(); this.next = 0; this.cars = new Map(); }
  /** Притиснути клітинку: k сила 0..1, life: скільки секунд триматиметься. k = 1: накрито кузовом, слід коліс під ним лишається. */
  stamp(x, z, k, life, t) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), n = wrap(j) * N + wrap(i); let c = this.cells.get(n); if (!c || c.i !== i || c.j !== j) this.cells.set(n, (c = { i, j, k: 0, end: 0, full: 0 }));
    if (k >= 1) c.full = Math.max(c.full, t + life); else { c.k = Math.max(k, this.left(c, t)); c.end = t + life; } const v = Math.round(Math.max(this.left(c, t), c.full > t ? 1 : 0) * 255); if (data[n] !== v) { data[n] = v; tex.needsUpdate = true; }
  }
  left(c, t) { return c.end > t ? c.k * Math.min(1, (c.end - t) / 60) : 0; }
  /** Прямокутник у координатах авто. */
  rect(o, x0, x1, z0, z1, k, life, t) { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), d = CELL * 0.7; for (let a = x0; a <= x1 + 1e-6; a += Math.min(d, Math.max(0.05, x1 - x0))) for (let b = z0; b <= z1 + 1e-6; b += Math.min(d, Math.max(0.05, z1 - z0))) this.stamp(o.x + a * c + b * s, o.z - a * s + b * c, k, life, t); }
  update(world, cam, t) {
    for (const v of world.vehicles) {
      if (Math.abs(v.x - cam.x) > NEAR || Math.abs(v.z - cam.z) > NEAR) continue; const V = VEHICLES[v.type], a = this.cars.get(v.uid), still = a && Math.hypot(v.x - a.x, v.z - a.z) < 0.12 && Math.abs(v.yaw - a.yaw) < 0.02; if (still && t < a.t) continue; this.cars.set(v.uid, { x: v.x, z: v.z, yaw: v.yaw, t: t + 2 });
      this.rect(v, -V.wid / 2 + 0.1, V.wid / 2 - 0.1, -V.len / 2 + 0.1, V.len / 2 - 0.1, 1, still ? 3 : 2.6, t); if (Math.abs(v.speed) > 0.3) for (const s of [-1, 1]) for (const e of [-1, 1]) this.rect(v, s * V.track / 2 - 0.16, s * V.track / 2 + 0.16, e * V.base / 2 - 0.1, e * V.base / 2 + 0.1, 0.96, LIFE, t);
    }
    for (const r of world.rides) if (RIDES[r.kind].air) { if (r.rpm > 0.5 && r.y - world.map.terrain.height(r.x, r.z) < 9 && Math.hypot(r.x - cam.x, r.z - cam.z) < NEAR) for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (r.kind === 'heli' ? 5.5 : r.kind === 'hauler' ? 12 : r.kind === 'gunship' ? 7.5 : 9); this.stamp(r.x + Math.cos(a) * d, r.z + Math.sin(a) * d, 0.75, 4, t); } else if (r.down && Math.hypot(r.x - cam.x, r.z - cam.z) < NEAR) if (r.kind === 'heli') for (const s of [-1, 1]) this.rect(r, s - 0.1, s + 0.1, -1.95, 1.5, 0.9, 3, t); else if (r.kind === 'hauler') { for (const s of [-1, 1]) this.rect(r, s * 2.05 - 0.25, s * 2.05 + 0.25, 0.1, 2.2, 0.95, 3, t); this.rect(r, -0.25, 0.25, -7.2, -6.6, 0.95, 3, t); this.rect(r, -1.8, 1.8, -7.6, 4.8, 0.55, 3, t); if (r.slope > 0.97) this.rect(r, -1.7, 1.7, 7.6, 9, 0.95, 3, t); } else if (r.kind === 'gunship') { for (const s of [-1, 1]) this.rect(r, s * 1.2 - 0.18, s * 1.2 + 0.18, 1.5, 2.2, 0.95, 3, t); this.rect(r, -0.12, 0.12, -4.25, -3.85, 0.95, 3, t); this.rect(r, -1, 1, -3.6, 2.6, 0.45, 3, t); } else { for (const s of [-1, 1]) this.rect(r, s * 1.45 - 0.2, s * 1.45 + 0.2, -2.3, -1.5, 0.95, 3, t); this.rect(r, -0.15, 0.15, 5.8, 6.2, 0.95, 3, t); this.rect(r, -1, 1, -3.6, 3, 0.55, 3, t); } } else if (r.v && Math.abs(r.x - cam.x) < NEAR && Math.abs(r.z - cam.z) < NEAR && !/boat/.test(r.kind)) this.stamp(r.x, r.z, 0.8, LIFE / 2, t);
    for (const [l, R] of [[HELI.pads, 5.2], [CARRIER.pads, 8], [HAULER.pads, 11], [GUNSHIP.pads, 7]]) for (const q of l) if (world.map.zone && Math.hypot(q[0] - cam.x, q[1] - cam.z) < NEAR && !((this.padAt ?? 0) > t)) { this.padAt = t + 3; for (let a = -R; a <= R; a += CELL * 0.9) for (let b = -R; b <= R; b += CELL * 0.9) if (a * a + b * b < R * R) this.stamp(q[0] + a, q[1] + b, 1, 4, t); }
    if (t < this.next) return; this.next = t + 0.5; let dirty = false;
    for (const [n, c] of this.cells) { const far = Math.abs(c.i * CELL - cam.x) > NEAR || Math.abs(c.j * CELL - cam.z) > NEAR, v = far ? 0 : Math.round(Math.max(this.left(c, t), c.full > t ? 1 : 0) * 255); if (data[n] !== v) { data[n] = v; dirty = true; } if (!v) this.cells.delete(n); }
    if (this.cars.size > 200) this.cars.clear(); if (dirty) tex.needsUpdate = true;
  }
}
/** Яку колію лишає авто на цьому ґрунті: сила 0..1 і скільки секунд її видно. null: дорога або сніг. */
export function rutOf(world, v) { const s = surface(world, v); if (s.road || (world.weather.snow ?? 0) > 0.22 || v.float > 0.3) return null; const k = Math.min(1, 0.3 + s.soft * 1.1 + (v.spinout ?? 0) * 0.3 + VEHICLES[v.type].mass / 20000); return { k, life: 80 + 640 * Math.min(1, s.soft * 1.5), w: 0.2 + VEHICLES[v.type].wheelR * 0.36 + DRIVE[v.type].tread * 0.03 }; }
