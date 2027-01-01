import * as THREE from 'three';
import { snowy } from './season.js';
import { fbm, hash2, noise2, smoothstep, lerp } from '../sim/rng.js';

function canvas(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size); return c;
}
export const shadeCanvas = canvas;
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
    const v = (hash2(x, y, seed) - 0.5) * amount + (noise2(x / 9, y / 9, seed) - 0.5) * amount * 1.4 + (noise2(x / 60, y / 60, seed + 5) - 0.5) * amount;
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
      g.fillStyle = dark; g.fillRect(i * w, 0, 4, n);
      for (let j = 0; j < 5; j++) { const y = rnd(i * 7 + j, 21) * n; g.fillStyle = 'rgba(25,14,6,.35)'; g.beginPath(); g.ellipse(i * w + w * (0.3 + rnd(j, i) * 0.4), y, 3, 6, 0, 0, 7); g.fill(); }
      const cut = rnd(i, 22) * n; g.fillStyle = dark; g.fillRect(i * w, cut, w, 3);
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
  wallpaper: (base, ink, kind) => (g, n) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n); g.fillStyle = g.strokeStyle = ink;
    if (kind === 'stripe') for (let i = 0; i < 16; i++) { g.globalAlpha = i % 2 ? 0.5 : 0.18; g.fillRect(i * n / 16, 0, n / (i % 2 ? 90 : 34), n); }
    else for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const px = (x + (y % 2) / 2) * n / 8, py = (y + 0.5) * n / 8; g.globalAlpha = 0.5; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(px + Math.cos(k * 1.257) * n * 0.016, py + Math.sin(k * 1.257) * n * 0.016, n * 0.013, n * 0.008, k * 1.257, 0, 7); g.fill(); } g.lineWidth = 2; g.beginPath(); g.moveTo(px, py + n * 0.02); g.quadraticCurveTo(px + n * 0.02, py + n * 0.04, px, py + n * 0.06); g.stroke(); }
    g.globalAlpha = 1;
    for (let i = 0; i < 14; i++) { const x = rnd(i, 11) * n, y = rnd(i, 12) * n, q = g.createRadialGradient(x, y, 0, x, y, 20 + rnd(i, 13) * n * 0.16); q.addColorStop(0, 'rgba(70,52,28,.2)'); q.addColorStop(1, 'rgba(70,52,28,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); }
    grain(g, n, 14, 12);
  },
  flat: (base, amount = 18) => (g, n) => { g.fillStyle = base; g.fillRect(0, 0, n, n); grain(g, n, amount, 4); },
};

const DEFS = {
  freshW: [painters.plaster('#dcdad2'), 3], freshG: [painters.plaster('#a9ab8c'), 3], // щойно пофарбоване: стоїть лише там, де живуть, тому не старіє
  plasterW: [painters.plaster('#cfc8b8'), 3], plasterY: [painters.plaster('#c9ae74'), 3], plasterB: [painters.plaster('#8fa3a6'), 3],
  brick: [painters.brick([158, 82, 60]), 2], wood: [painters.planks('#7d6248', 'rgba(20,12,6,.7)'), 1.6], floor: [painters.planks('#7a5b3c', 'rgba(20,12,6,.6)'), 1.8],
  concrete: [painters.plaster('#9a9a94'), 3], ceil: [painters.flat('#b0a998'), 2], dirt: [painters.flat('#6d573e', 40), 3],
  roofR: [painters.tiles([148, 74, 54]), 2], roofG: [painters.tiles([84, 104, 84]), 2], roofB: [painters.tiles([92, 84, 80]), 2],
  metal: [painters.metal, 3], furn: [painters.planks('#5e4029', 'rgba(15,8,4,.5)'), 1.2], cloth: [painters.flat('#64705c'), 1],
  trim: [painters.flat('#ddd8ca', 12), 1], sign: [painters.flat('#38618a', 12), 1], hay: [painters.planks('#b5964c', 'rgba(90,60,10,.5)'), 0.5],
  crate: [painters.planks('#5c6440', 'rgba(10,14,6,.7)'), 1.2], glass: [painters.flat('#26323a', 8), 1], tyre: [painters.flat('#1f1f1f', 10), 1],
  carR: [painters.flat('#8b3b2c', 26), 1.5], carB: [painters.flat('#456272', 26), 1.5], carW: [painters.flat('#b9b6a8', 26), 1.5],
};

// Зона: панельні блоки, фарба в під'їздах, кахель, іржа, асфальт
Object.assign(painters, {
  panel: (g, n) => { painters.plaster('#b3b1a6')(g, n); g.fillStyle = 'rgba(60,58,52,.55)'; g.fillRect(0, 0, n, 4); g.fillRect(0, 0, 4, n); g.fillStyle = 'rgba(255,255,250,.12)'; g.fillRect(0, 4, n, 3); for (let i = 0; i < 18; i++) { const x = rnd(i, 61) * n, h = 40 + rnd(i, 62) * n * 0.6, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `rgba(58,54,46,${0.1 + rnd(i, 63) * 0.16})`); q.addColorStop(1, 'rgba(58,54,46,0)'); g.fillStyle = q; g.fillRect(x, 4, 4 + rnd(i, 64) * 26, h); } },
  painted: (g, n) => { painters.plaster('#c9c5b4')(g, n); g.fillStyle = '#5f8272'; g.fillRect(0, n / 2, n, n / 2); g.fillStyle = '#3f5b4f'; g.fillRect(0, n / 2 - 4, n, 5); const chip = (x, y, r, i, c) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 13; k++) { const a = k * 0.4833, q = r * (0.45 + rnd(i * 13 + k, 73) * 0.75); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8); } g.closePath(); g.fill(); };
    for (let i = 0; i < 46; i++) { const x = rnd(i, 71) * n, y = n * (0.5 + 0.5 * Math.sqrt(rnd(i, 72))), r = 1.5 + rnd(i, 74) ** 3 * 9; chip(x - 0.8, y - 1, r * 1.12, i, 'rgba(38,52,44,.55)'); chip(x, y, r, i, 'rgba(150,146,130,.8)'); } grain(g, n, 16, 31); },
  mosaic: (base, line) => (g, n) => { g.fillStyle = line; g.fillRect(0, 0, n, n); const k = 16, w = n / k; for (let i = 0; i < k * k; i++) { if (rnd(i, 81) > 0.975) continue; const v = 0.86 + rnd(i, 82) * 0.22; g.fillStyle = `rgb(${base.map((c) => c * v | 0).join()})`; g.fillRect((i % k) * w + 1.5, (i / k | 0) * w + 1.5, w - 3, w - 3); } grain(g, n, 14, 33); },
  rust: (g, n) => { painters.metal(g, n); g.fillStyle = 'rgba(104,70,50,.68)'; g.fillRect(0, 0, n, n); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${96 + rnd(i, 91) * 50 | 0},${48 + rnd(i, 92) * 22 | 0},26,${0.12 + rnd(i, 93) * 0.3})`; g.beginPath(); g.ellipse(rnd(i, 94) * n, rnd(i, 95) * n, 8 + rnd(i, 96) * 60, 12 + rnd(i, 97) * 90, 0, 0, 7); g.fill(); } grain(g, n, 26, 35); },
  asphalt: (g, n) => { painters.flat('#55544f', 34)(g, n); g.strokeStyle = 'rgba(24,23,20,.6)'; for (let i = 0; i < 9; i++) { g.lineWidth = 1 + rnd(i, 51) * 2; let x = rnd(i, 52) * n, y = rnd(i, 53) * n, a = rnd(i, 54) * 6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += rnd(i * 9 + k, 55) - 0.5; x += Math.cos(a) * 28; y += Math.sin(a) * 28; g.lineTo(x, y); } g.stroke(); } },
});
Object.assign(painters, {
  tar: (g, n) => { painters.flat('#4a4946', 30)(g, n); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(18,18,17,.7)'; g.fillRect(0, i * n / 4, n, 4); g.fillStyle = 'rgba(120,118,108,.16)'; g.fillRect(0, i * n / 4 + 4, n, 7); } for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? 'rgba(92,98,58,.3)' : 'rgba(22,22,20,.3)'; g.beginPath(); g.ellipse(rnd(i, 41) * n, rnd(i, 42) * n, 8 + rnd(i, 43) * 46, 5 + rnd(i, 44) * 24, rnd(i, 45) * 3, 0, 7); g.fill(); } },
  // Панель: дрібний щебінь у бетоні, тріщини, шов по краю
  panel2: (g, n) => { painters.panel(g, n); for (let i = 0; i < 2600; i++) { const v = 90 + rnd(i, 141) * 120 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 14},.34)`; const r = 1 + rnd(i, 144) * 2.6; g.fillRect(rnd(i, 142) * n, 6 + rnd(i, 143) * (n - 6), r, r); } g.strokeStyle = 'rgba(40,38,34,.55)'; for (let i = 0; i < 5; i++) { g.lineWidth = 0.8 + rnd(i, 151); let x = rnd(i, 152) * n, y = rnd(i, 153) * n; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rnd(i * 9 + k, 155) - 0.5) * 34; y += rnd(i * 9 + k, 156) * 26; g.lineTo(x, y); } g.stroke(); } },
});
Object.assign(DEFS, { lino: [painters.mosaic([132, 112, 80], '#6a5a42'), 2.4], tar: [painters.tar, 4], panel: [painters.panel2, 3], paintG: [painters.painted, 3], tileW: [painters.mosaic([198, 200, 192], '#8c8c82'), 2], tileB: [painters.mosaic([92, 128, 146], '#6f7a7c'), 1.6], balcony: [painters.planks('#8a9a8c', 'rgba(40,44,38,.6)'), 1.6], rust: [painters.rust, 4], asphalt: [painters.asphalt, 5] });
Object.assign(DEFS, { paperA: [painters.wallpaper('#a99f7c', '#6f6a45', 'flower'), 1.2], paperB: [painters.wallpaper('#8d9a8c', '#5a6b60', 'stripe'), 1.2], paperC: [painters.wallpaper('#b08f72', '#7c4a38', 'flower'), 1.2], paperD: [painters.wallpaper('#9c9688', '#6e6a60', 'stripe'), 1.2] });
const BUMP = { tar: 2, panel: 1.6, rust: 2, balcony: 2, asphalt: 1, brick: 3, roofR: 4, roofG: 4, roofB: 4, wood: 2.5, floor: 1.5, metal: 2, concrete: 1, furn: 1.5, crate: 2 };

/** Час на стінах: великі плями, патьоки від дощу, сирість знизу. Ламає повтор текстури, бо рахується в координатах світу. */
const AGED = new Set(['plasterW', 'plasterY', 'plasterB', 'brick', 'panel', 'concrete', 'tileW', 'tileB', 'paintG', 'wood', 'rust', 'metal', 'tar', 'trim', 'paperA', 'paperB', 'paperC', 'paperD', 'floor', 'lino', 'balcony', 'planks', 'stone', 'roofR', 'roofG', 'roofB']), PEEL = { plasterW: '.62,.6,.55', plasterY: '.6,.57,.5', plasterB: '.57,.56,.52', paperA: '.66,.63,.56', paperB: '.66,.63,.56', paperC: '.66,.63,.56', paperD: '.66,.63,.56', paintG: '.64,.62,.56', tileW: '.57,.55,.51', tileB: '.57,.55,.51' };
function aged(m, name) {
  const peel = PEEL[name], brick = /^plaster/.test(name) && WALLS.get('brick'), roof = /^roof/.test(name);
  m.onBeforeCompile = (s) => {
    if (brick) { s.uniforms.uBrick = { value: brick }; s.uniforms.uBrickN = { value: WALLS.get('brick_n') }; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float base; varying vec3 vAge; varying float vUp, vLow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLow = position.y - base; vAge = (modelMatrix * vec4(position, 1.)).xyz; vUp = abs(normal.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vAge; varying float vUp, vLow; ${brick ? 'uniform sampler2D uBrick, uBrickN;' : ''} float bare = 0.;
float aH(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float aN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(aH(i), aH(i+vec2(1,0)), f.x), mix(aH(i+vec2(0,1)), aH(i+1.), f.x), f.y); }`).replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 q = vUp > .5 ? vAge.xz : vec2(vAge.x + vAge.z, vAge.y); float big = aN(q * .37 + 7.), mid = aN(q * 1.6 + 31.), fine = aN(q * 7.), runs = vUp > .5 ? .5 : aN(vec2(q.x * 3.1, q.y * .16)) * aN(vec2(q.x * 11., q.y * .5));
  diffuseColor.rgb *= .8 + .34 * big; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.52, .48, .4), smoothstep(.36, .76, runs) * .6);
  ${peel ? `float pv = big * .4 + mid * .3 + aN(q * 4.3) * .17 + fine * .08 + aN(q * 19.) * .07, pe = smoothstep(.685, .702, pv), rimP = smoothstep(.665, .69, pv) - pe; diffuseColor.rgb = mix(diffuseColor.rgb * (1. - rimP * .35), ${brick ? 'texture2D(uBrick, vMapUv * 1.37).rgb * 1.15' : `pow(vec3(${peel}), vec3(2.2))`} * (.7 + .5 * fine) * (.8 + .4 * mid), pe); bare = pe;` : ''}
  ${name === 'panel' ? 'diffuseColor.rgb *= .84 + .3 * aH(floor(vMapUv) + floor(vAge.xz / 40.));' : ''}
  ${roof ? 'float mo = smoothstep(.52, .74, mid * .5 + big * .35 + fine * .2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .085, .035) * (.6 + fine), mo * .5);' : `float gr = smoothstep(1.05, .02, vLow - mid * .5 + fine * .12) * step(-60., vLow) * (1. - step(.5, vUp)); diffuseColor.rgb *= 1. - .5 * gr; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .082, .035) * (.7 + .5 * fine), gr * smoothstep(.45, .7, big * .6 + mid * .4) * .6);`}
  if (vUp > .5) diffuseColor.rgb *= .78 + .36 * mid; }`);
    if (brick) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef USE_NORMALMAP_TANGENTSPACE\nif (bare > .5) { vec3 bn = texture2D(uBrickN, vMapUv * 1.37).xyz * 2. - 1.; normal = normalize(tbn * bn); }\n#endif');
  };
  m.customProgramCacheKey = () => `aged${peel ?? ''}${brick ? 'b' : ''}${roof ? 'r' : ''}${name === 'panel' ? 'p' : ''}`; return snowy(m);
}
/**
 * Фактури стін і дахів зі знімків: public/walls (звідки взято: LICENSE.txt там само, збирає tools/walls/bake.py).
 * Матеріал: [знімок, метрів на повтор, барва, сила рельєфу]. Чого тут немає, те малюють painters. Поки знімків не завантажено (тести, старі сторінки), теж вони.
 */
const PHOTO = {
  plasterW: ['plaster', 2.6, '#e6e0d0', 0.42], plasterY: ['plaster', 2.6, '#e0c078', 0.42], plasterB: ['plaster', 2.6, '#9db4b6', 0.42], brick: ['brick', 1.35, '#ffffff', 1], wood: ['wood', 1.15, '#ffffff', 1], planks: ['planks', 1.7, '#ffffff', 1], stone: ['stone', 1.9, '#ffffff', 1.1],
  floor: ['floor', 1.9, '#ffe9d2', 0.8], concrete: ['concrete', 3, '#d8d6cc', 0.9], ceil: ['ceil', 2.6, '#d2c9b6', 0.8], dirt: ['dirt', 2.6, '#ffffff', 1], roofR: ['tiles', 1.7, '#ffffff', 1.1], roofB: ['slate', 2.3, '#ffffff', 1], roofG: ['sheet', 2.2, '#9db59c', 1],
  metal: ['sheet', 2.4, '#d4dadb', 1], rust: ['rust', 3, '#ffffff', 1], panel: ['panel', 3, '#f2efe4', 1], balcony: ['balcony', 1.8, '#ffffff', 0.9], tar: ['tar', 4, '#ffffff', 1], asphalt: ['asphalt', 4, '#ffffff', 1],
}, WALLS = new Map();
/** Завантажити знімки. Викликати до першої побудови мапи. */
export async function loadWalls(base = `${import.meta.env?.BASE_URL ?? '/'}walls/`) {
  await Promise.all([...new Set(Object.values(PHOTO).map((p) => p[0]))].flatMap((n) => [n, `${n}_n`]).map(async (n) => {
    if (WALLS.has(n)) return; const r = await fetch(`${base}${n}.webp`); if (!r.ok) throw new Error(`Немає ${n}.webp`);
    const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; WALLS.set(n, t);
  }));
}
/** Матеріали споруд. Кожна вершина несе відтінок своєї будівлі (color) і висоту землі під стіною (base): їх ставить Faces у scenery.js. */
export function makeMaterials() {
  const out = {};
  for (const k of new Set([...Object.keys(DEFS), ...Object.keys(PHOTO)])) {
    const [paint, tile] = DEFS[k] ?? DEFS.wood, f = PHOTO[k], photo = f && WALLS.get(f[0]), m = new THREE.MeshLambertMaterial({ map: photo ?? tex(canvas(512, paint)), vertexColors: true });
    if (photo) { m.color.set(f[2]); m.normalMap = WALLS.get(`${f[0]}_n`); m.normalScale.setScalar(f[3]); } else if (BUMP[k]) { m.bumpMap = m.map; m.bumpScale = BUMP[k]; }
    m.userData.tile = photo ? f[1] : tile; out[k] = AGED.has(k) ? aged(m, k) : snowy(m);
    m.shadowSide = THREE.DoubleSide; // тінь кидає й зовнішня грань: від самої внутрішньої сонце протікало смужкою в кутках кімнат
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

// ---------- листя з прозорістю ----------
const leafTex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const bleed = (g, n, rgb) => { const d = g.getImageData(0, 0, n, n); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 8) { d.data[i] = rgb[0]; d.data[i + 1] = rgb[1]; d.data[i + 2] = rgb[2]; d.data[i + 3] = 1; } g.putImageData(d, 0, 0); };
export const FOLIAGE = {
  // Гілка сосни: росте зліва направо
  pine: () => leafTex(canvas(512, (g, n) => {
    const twig = (x, y, a, l, w, depth) => {
      const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.strokeStyle = '#4b3826'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
      const k = Math.floor(l / 3.2); for (let i = 0; i < k; i++) { const t = i / k, px = x + (ex - x) * t, py = y + (ey - y) * t; for (const s of [-1, 1]) { const v = rnd(i * 3 + s, x + y), na = a + s * (0.62 + v * 0.45), nl = 17 + v * 13; g.strokeStyle = `rgb(${52 + v * 40 | 0},${82 + v * 46 | 0},${42 + v * 26 | 0})`; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); g.stroke(); } }
      if (depth) for (let i = 1; i < 8; i++) for (const s of [-1, 1]) { const t = i / 8.5, v = rnd(i, s + 5); twig(x + (ex - x) * t, y + (ey - y) * t, a + s * (0.75 + v * 0.25), (1 - t * 0.72) * l * 0.42, 2.5, 0); }
    };
    twig(4, n / 2, 0, n * 0.93, 7, 1); bleed(g, n, [58, 84, 44]);
  })),
  // Рудий ліс: та сама гілка, але мертва
  red: () => { const t = FOLIAGE.pine(), g = t.image.getContext('2d'), n = t.image.width, d = g.getImageData(0, 0, n, n); for (let i = 0; i < d.data.length; i += 4) { const l = d.data[i + 1]; d.data[i] = Math.min(255, l * 1.12); d.data[i + 1] = l * 0.68; d.data[i + 2] = l * 0.4; } g.putImageData(d, 0, 0); return t; },
  birch: () => leafTex(canvas(512, (g, n) => leaves(g, n, 330, 15, [[118, 134, 58], [134, 146, 62], [96, 118, 52], [158, 152, 62]], [112, 126, 56]))),
  bush: () => leafTex(canvas(512, (g, n) => leaves(g, n, 420, 13, [[78, 100, 48], [94, 112, 54], [64, 86, 42], [112, 116, 60]], [78, 98, 46]))),
  grass: () => leafTex(canvas(256, (g, n) => {
    for (let i = 0; i < 34; i++) { const x = (0.1 + (i + rnd(i, 31)) / 35 * 0.8) * n, y = n - rnd(i, 36) * n * 0.2, h = (0.35 + rnd(i, 32) * 0.6) * n, lean = (rnd(i, 33) - 0.5) * n * 0.36, w = 1.5 + rnd(i, 34) * 1.7, v = rnd(i, 35), q = g.createLinearGradient(0, n, 0, n - h); q.addColorStop(0, `rgb(${92 + v * 22 | 0},${98 + v * 20 | 0},50)`); q.addColorStop(1, v > 0.72 ? 'rgb(178,164,104)' : `rgb(${118 + v * 44 | 0},${130 + v * 26 | 0},${62 + v * 20 | 0})`); g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - w * 1.6, n - h * 0.55, x + lean, n - h); g.quadraticCurveTo(x + w * 1.6, n - h * 0.5, x, y); g.fill(); }
    bleed(g, n, [104, 112, 56]);
  })),
};
function leaves(g, n, count, size, cols, edge) {
  g.strokeStyle = '#4f4030'; for (let i = 0; i < 9; i++) { g.lineWidth = 3; const a = -Math.PI / 2 + (i - 4) * 0.33; g.beginPath(); g.moveTo(n / 2, n * 0.92); g.quadraticCurveTo(n / 2 + Math.cos(a) * n * 0.2, n * 0.6, n / 2 + Math.cos(a) * n * 0.42, n * 0.56 + Math.sin(a) * n * 0.38); g.stroke(); }
  for (let i = 0; i < count; i++) {
    const a = rnd(i, 41) * 6.283, r = Math.sqrt(rnd(i, 42)) * n * 0.45, x = n / 2 + Math.cos(a) * r, y = n / 2 + Math.sin(a) * r, c = cols[i % cols.length], k = 0.62 + 0.5 * (i / count) + (rnd(i, 43) - 0.5) * 0.2;
    g.save(); g.translate(x, y); g.rotate(rnd(i, 44) * 6.283); g.fillStyle = `rgb(${c.map((v) => Math.min(255, v * k) | 0)})`; const s = size * (0.75 + rnd(i, 45) * 0.6); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * 0.2, -s * 0.8, s, 0); g.quadraticCurveTo(-s * 0.2, s * 0.8, -s, 0); g.fill(); g.strokeStyle = 'rgba(20,25,10,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore();
  }
  bleed(g, n, edge);
}
/** Матеріал листя: м'яке світло з обох боків, крони не тануть удалині. */
export function leafMaterial(map, { sway = 0, time, leaf } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (s) => {
    if (sway) { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat ph = instanceMatrix[3].x * .5 + instanceMatrix[3].z * .37; transformed.x += position.y * ${sway.toFixed(3)} * sin(uT * 1.6 + ph); transformed.z += position.y * ${(sway * 0.6).toFixed(3)} * cos(uT * 1.3 + ph);`); }
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 tx = vMapUv * vec2(textureSize(map, 0)); float lod = .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))); diffuseColor.a *= 1. + .28 * max(0., lod); }')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  m.customProgramCacheKey = () => `leaf${sway}`; return snowy(m, { leaf: leaf ?? (sway ? 'grass' : 'tree') });
}
