import * as THREE from 'three';
import { fbm, hash2, noise2, smoothstep, lerp } from '../sim/rng.js';

function canvas(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size); return c;
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function grain(g, n, amount, seed) {
  const d = g.getImageData(0, 0, n, n);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0;
    const v = (hash2(x, y, seed) - 0.5) * amount + (noise2(x / 9, y / 9, seed) - 0.5) * amount * 1.4;
    for (let k = 0; k < 3; k++) d.data[i * 4 + k] += v;
  }
  g.putImageData(d, 0, 0);
}
const rnd = (i, s = 0) => hash2(i, s, 9);

const painters = {
  plaster: (base) => (g, n) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(60,50,40,${0.02 + rnd(i) * 0.05})`; g.beginPath(); g.ellipse(rnd(i, 1) * n, rnd(i, 2) * n, 10 + rnd(i, 3) * 45, 8 + rnd(i, 4) * 30, rnd(i, 5) * 3, 0, 7); g.fill(); }
    grain(g, n, 20, 3);
  },
  planks: (base, dark) => (g, n) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n);
    const k = 8, w = n / k;
    for (let i = 0; i < k; i++) {
      g.fillStyle = `rgba(${rnd(i) > 0.5 ? '255,235,200' : '20,10,0'},${rnd(i, 7) * 0.16})`; g.fillRect(i * w, 0, w, n);
      for (let j = 0; j < 9; j++) { g.fillStyle = 'rgba(30,18,8,.13)'; g.fillRect(i * w + rnd(i * 9 + j) * w, 0, 1, n); }
      g.fillStyle = dark; g.fillRect(i * w, 0, 2, n);
    }
    grain(g, n, 18, 5);
  },
  brick: (base) => (g, n) => {
    g.fillStyle = '#8d8478'; g.fillRect(0, 0, n, n);
    const h = n / 16, w = n / 6;
    for (let r = 0; r < 16; r++) for (let i = -1; i < 7; i++) {
      const s = 0.82 + rnd(r * 17 + ((i + 6) % 6), 3) * 0.32;
      g.fillStyle = `rgb(${base.map((v) => v * s | 0).join()})`; g.fillRect(i * w + (r % 2) * w / 2 + 1.5, r * h + 1.5, w - 3, h - 3);
    }
    grain(g, n, 22, 8);
  },
  tiles: (base) => (g, n) => {
    const h = n / 8, w = n / 8;
    for (let r = 0; r < 8; r++) for (let i = -1; i < 9; i++) {
      const s = 0.8 + rnd(r * 31 + ((i + 8) % 8), 4) * 0.35;
      g.fillStyle = `rgb(${base.map((v) => v * s | 0).join()})`; g.fillRect(i * w + (r % 2) * w / 2, r * h, w - 1, h);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * w + (r % 2) * w / 2, r * h + h - 4, w, 4);
    }
    grain(g, n, 20, 6);
  },
  metal: (g, n) => {
    for (let x = 0; x < n; x++) { const v = 118 + Math.sin(x / n * Math.PI * 2 * 12) * 26; g.fillStyle = `rgb(${v | 0},${v + 6 | 0},${v + 8 | 0})`; g.fillRect(x, 0, 1, n); }
    for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(125,66,30,${0.1 + rnd(i) * 0.25})`; g.fillRect(rnd(i, 1) * n, rnd(i, 2) * n, 3 + rnd(i, 3) * 12, 10 + rnd(i, 4) * 60); }
    grain(g, n, 16, 2);
  },
  flat: (base, amount = 18) => (g, n) => { g.fillStyle = base; g.fillRect(0, 0, n, n); grain(g, n, amount, 4); },
};

const DEFS = {
  plasterW: [painters.plaster('#cfc8b8'), 3], plasterY: [painters.plaster('#c9ae74'), 3], plasterB: [painters.plaster('#8fa3a6'), 3],
  brick: [painters.brick([158, 82, 60]), 2], wood: [painters.planks('#7d6248', 'rgba(20,12,6,.7)'), 1.6], floor: [painters.planks('#7a5b3c', 'rgba(20,12,6,.6)'), 1.8],
  concrete: [painters.plaster('#9a9a94'), 3], ceil: [painters.flat('#b0a998'), 2], dirt: [painters.flat('#6d573e', 40), 3],
  roofR: [painters.tiles([148, 74, 54]), 2], roofG: [painters.tiles([84, 104, 84]), 2], roofB: [painters.tiles([92, 84, 80]), 2],
  metal: [painters.metal, 3], furn: [painters.planks('#5e4029', 'rgba(15,8,4,.5)'), 1.2], cloth: [painters.flat('#64705c'), 1],
  trim: [painters.flat('#ddd8ca', 12), 1], sign: [painters.flat('#38618a', 12), 1], hay: [painters.planks('#b5964c', 'rgba(90,60,10,.5)'), 0.5],
  crate: [painters.planks('#5c6440', 'rgba(10,14,6,.7)'), 1.2], glass: [painters.flat('#26323a', 8), 1], tyre: [painters.flat('#1f1f1f', 10), 1],
  carR: [painters.flat('#8b3b2c', 26), 1.5], carB: [painters.flat('#456272', 26), 1.5], carW: [painters.flat('#b9b6a8', 26), 1.5],
};

export function makeMaterials() {
  const out = {};
  for (const [k, [paint, tile]] of Object.entries(DEFS)) {
    const m = new THREE.MeshLambertMaterial({ map: tex(canvas(256, paint)) });
    m.userData.tile = tile; out[k] = m;
  }
  return out;
}

export const detailTexture = () => tex(canvas(256, (g, n) => {
  const d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0;
    // Плитка без швів: змішуємо шум зі зсунутою копією
    const f = (a, b) => fbm(a / 16, b / 16, 12, 4), u = x / n, v = y / n;
    const w = lerp(lerp(f(x, y), f(x - n, y), u), lerp(f(x, y - n), f(x - n, y - n), u), v);
    const c = 255 * Math.min(1, Math.max(0, 0.5 + (w - 0.5) * 2.2 + (hash2(x, y, 3) - 0.5) * 0.3));
    d.data.set([c, c, c, 255], i * 4);
  }
  g.putImageData(d, 0, 0);
}), false);

/** Малюнок острова: фарбує землю і служить мапою. */
export function paintIsland(map, size = 1024) {
  const { terrain, roads, cfg } = map, k = size / terrain.size, half = terrain.half;
  return canvas(size, (g) => {
    const d = g.createImageData(size, size);
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const x = px / k - half, z = py / k - half, h = terrain.height(x, z), sl = terrain.slope(x, z);
      const n = fbm(x / 34, z / 34, 41, 2), big = noise2(x / 110, z / 110, 43);
      let r = lerp(82, 122, n * 0.6 + big * 0.4), gr = lerp(98, 118, n), b = lerp(48, 62, n);
      const forest = smoothstep(0.42, 0.62, fbm(x / 95, z / 95, cfg.seed + 55, 3)) * 0.55;
      r = lerp(r, 74, forest); gr = lerp(gr, 74, forest); b = lerp(b, 42, forest);
      const sand = smoothstep(2.6, 1.3, h + (n - 0.5) * 1.2); r = lerp(r, 186, sand); gr = lerp(gr, 168, sand); b = lerp(b, 126, sand);
      const wet = smoothstep(0.35, -0.2, h); r = lerp(r, 112, wet); gr = lerp(gr, 104, wet); b = lerp(b, 82, wet);
      const rock = smoothstep(0.5, 0.85, sl + (n - 0.5) * 0.2); r = lerp(r, 118, rock); gr = lerp(gr, 114, rock); b = lerp(b, 106, rock);
      d.data.set([r, gr, b, 255], (py * size + px) * 4);
    }
    g.putImageData(d, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    const path = (pts) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] + half) * k, (p[1] + half) * k)); g.stroke(); };
    for (const [extra, style] of [[2.2, 'rgba(112,94,66,.35)'], [0.6, 'rgba(124,106,78,.75)'], [-0.6, '#8d7a5c']])
      for (const r of roads) { g.lineWidth = Math.max(0.6, (r.w * 2 + extra) * k * 0.8); g.strokeStyle = style; path(r.pts); }
  });
}

export function islandTexture(c) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
