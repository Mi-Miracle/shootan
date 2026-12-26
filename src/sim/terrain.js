import { fbm, lerp, smoothstep } from './rng.js';

export class Terrain {
  constructor({ seed, size, cells }, pois) {
    this.size = size; this.cells = cells; this.cell = size / cells; this.half = size / 2;
    this.seed = seed;
    for (const p of pois) p.y = Math.max(3.2, this.raw(p.x, p.z));
    const n = cells + 1;
    this.heights = new Float32Array(n * n);
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
      const x = ix * this.cell - this.half, z = iz * this.cell - this.half;
      let h = this.raw(x, z);
      for (const p of pois) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r * 2 + 12) h = lerp(p.y, h, smoothstep(p.r + 4, p.r * 2 + 12, d));
      }
      this.heights[iz * n + ix] = h;
    }
  }

  raw(x, z) {
    const s = this.seed;
    const wobble = (fbm(x / 170, z / 170, s + 7, 3) - 0.5) * 0.35;
    const d = Math.hypot(x, z) / this.half + wobble;
    const mask = smoothstep(0.96, 0.6, d);
    const hills = Math.pow(fbm(x / 210, z / 210, s, 5), 1.9) * 78;
    return lerp(-11, 3 + hills, mask);
  }

  // Та сама тріангуляція, що й у видимої сітки, тож ноги не провалюються в землю.
  height(x, z) {
    const n = this.cells + 1;
    const gx = Math.min(Math.max((x + this.half) / this.cell, 0), this.cells - 1e-4);
    const gz = Math.min(Math.max((z + this.half) / this.cell, 0), this.cells - 1e-4);
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
    const H = this.heights, i = iz * n + ix;
    const b = H[i + 1], c = H[i + n];
    if (fx + fz <= 1) { const a = H[i]; return a + (b - a) * fx + (c - a) * fz; }
    const d = H[i + n + 1];
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  /** Під землею острова нічого не розкопано. */
  floor(x, z) { return this.height(x, z); }

  slope(x, z) {
    const e = 2;
    return Math.hypot(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
  }
}
