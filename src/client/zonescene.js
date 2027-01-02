import { snowy } from './season.js';
import * as THREE from 'three';
import { fbm, hash2, lerp, noise2, smoothstep } from '../sim/rng.js';
import { dentAt } from '../sim/offroad.js';
import { PERIMETER, redness, segDistance, woods } from '../sim/geography.js';
import { cleared, wallLine } from '../sim/perimeter.js';
import { ZONE_BLOCKS } from '../sim/blocks.js';
import { Builder } from '../sim/worldgen.js';
import { LANDMARK } from '../sim/zone.js';
import { POCKET, inPocket, kindAt } from '../sim/breachdata.js';
import { Grass, PickSync, buildPatch, crowdStep, groundMaterial, lodStep, makeWater, plantGeo, propGeo } from './scenery.js';
import { Crowd, allow } from './lod.js';
import { propMats } from './props3d.js';
import { mergeGeometries } from './parts.js';
import { shadeCanvas } from './textures.js';

/*
 * Велика мапа на екрані. Зблизька: ті самі ділянки, що й у симуляції (buildPatch), складаються потроху між кадрами.
 * Удалині: груба земля на всю Зону, ліс із карток, силуети багатоповерхівок і орієнтири, які видно крізь серпанок.
 */
const SIZE = 256, SPAN = 1500, STEP = 18, TUFTS = 16000;

const clampTo = (v) => Math.max(-0.9, Math.min(0.9, v));
/** Колір землі в точці (лінійний RGB). */
const G1 = new THREE.Color();
export function groundColor(x, z, h, sl, out, o) {
  if (inPocket(x) && kindAt(x) === 'root') { const k = 0.7 + noise2(x / 7, z / 7, 45) * 0.6, a = noise2(x / 26, z / 26, 46), m = Math.hypot(x - POCKET.root, z), e = Math.max(0, 1 - m / 42); out[o] = (0.095 + a * 0.05 - e * 0.05) * k; out[o + 1] = (0.07 + a * 0.035 - e * 0.045) * k; out[o + 2] = (0.05 + a * 0.01 - e * 0.02) * k; return; } // земля Кореня: бура, до середини чорна
  if (inPocket(x)) { const k = 0.86 + noise2(x / 9, z / 9, 44) * 0.2; out[o] = 0.3 * k; out[o + 1] = 0.37 * k; out[o + 2] = 0.46 * k; return; } // сніг світу Розлому
  const n = fbm(x / 34, z / 34, 41, 2), big = noise2(x / 110, z / 110, 43); let r = lerp(92, 134, n * 0.6 + big * 0.4), g = lerp(94, 114, n), b = lerp(52, 66, n); // суха осіння трава
  const f = woods(x, z) * 0.6, red = redness(x, z) * 0.7; r = lerp(r, 74, f); g = lerp(g, 74, f); b = lerp(b, 42, f); r = lerp(r, 118, red); g = lerp(g, 78, red); b = lerp(b, 48, red);
  const sand = smoothstep(2.4, 1.1, h + (n - 0.5) * 1.2); r = lerp(r, 176, sand); g = lerp(g, 160, sand); b = lerp(b, 122, sand); const wet = smoothstep(0.35, -0.2, h); r = lerp(r, 104, wet); g = lerp(g, 98, wet); b = lerp(b, 78, wet);
  const bare = smoothstep(0.5, 0.85, sl); r = lerp(r, 128, bare); g = lerp(g, 114, bare); b = lerp(b, 88, bare); G1.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); out[o] = G1.r; out[o + 1] = G1.g; out[o + 2] = G1.b;
}

/** Прозорий для серпанку матеріал: k < 1 це річ, яку видно далі за інші. gate: ховає те, що вже складено зблизька. */
function distant(m, k = 1, gate = null) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r); if (k < 1) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1. - exp(-fogDensity * fogDensity * ${(k * k).toFixed(4)} * vFogDepth * vFogDepth));`);
    if (gate) { s.uniforms.uDone = gate.map; const at = { vertex: 'vec2 gw = (modelMatrix * vec4(transformed, 1.)).xz;', instance: 'vec2 gw = instanceMatrix[3].xz;', attribute: 'vec2 gw = aAt;' }[gate.by]; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${gate.by === 'attribute' ? 'attribute vec2 aAt;' : ''}`).replace('#include <project_vertex>', `${at} vG = (gw + ${(gate.size / 2).toFixed(1)}) / vec2(${gate.size.toFixed(1)}, ${gate.deep.toFixed(1)});\n#include <project_vertex>`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform sampler2D uDone;').replace('void main() {', 'void main() {\nif (vG.y < 1. && texture2D(uDone, vG).r > .5) discard;'); }
  };
  m.customProgramCacheKey = () => `${key}|far${k}|${gate?.by}`; return m;
}

/** Знімає ближню модель дерева на картку: здалеку ліс виглядає так само, а коштує чотири трикутники. */
function bakeCards(renderer) {
  const out = {}, W = 256, Hh = 512; for (const kind of ['pine', 'birch', 'red']) {
    const sc = new THREE.Scene(), w = 5.4, h = 9.4, cam = new THREE.OrthographicCamera(-w / 2, w / 2, h - 0.2, -0.2, 0.1, 40), g = plantGeo(kind).near, MA = matOf(kind); cam.position.set(0, 0, 20); sc.add(new THREE.HemisphereLight('#fff', '#8c8c80', 3.1), new THREE.Mesh(g[0], MA[0]), new THREE.Mesh(g[1], MA[1]));
    const rt = new THREE.WebGLRenderTarget(W, Hh, { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), tone = renderer.toneMapping, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(kind === 'red' ? '#7a4a28' : kind === 'pine' ? '#3f5430' : '#75803c', 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.toneMapping = tone; renderer.setClearColor(clear, alpha);
    const geo = mergeGeometries([0, 1].map((i) => { const p = new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.2, 0).rotateY(i * Math.PI / 2), N = p.attributes.normal, P = p.attributes.position; for (let k = 0; k < N.count; k++) { const v = new THREE.Vector3(P.getX(k), 3 + P.getY(k) * 0.3, P.getZ(k)).normalize(); N.setXYZ(k, v.x, v.y, v.z); } return p; }));
    rt.texture.anisotropy = 4; const mat = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.4, side: THREE.DoubleSide }); mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; mat.customProgramCacheKey = () => 'card'; mat.userData.evergreen = kind !== 'birch'; out[kind] = { geo, mat: snowy(mat, { leaf: 'tree' }) };
  }
  return out;
}
function matOf(kind) { const G = plantGeo.kit(); plantGeo(kind); return [G.bark, G.leaf[kind]]; }

/** Вікна панельок для силуетів. */
const facadeTexture = () => { const t = new THREE.CanvasTexture(shadeCanvas(128, (g, n) => { g.fillStyle = '#b3b1a6'; g.fillRect(0, 0, n, n); g.fillStyle = 'rgba(60,58,52,.5)'; g.fillRect(0, 0, n, 3); g.fillRect(0, 0, 3, n); g.fillStyle = '#2a3138'; g.fillRect(n * 0.26, n * 0.24, n * 0.48, n * 0.44); })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function buildZone(map, scene, renderer, sky) {
  const time = { value: 0 }, T = map.terrain, half = map.cfg.size / 2, south = T.south, N = map.n, rows = map.rows, patches = new Map(), cards = bakeCards(renderer), before = new Set(scene.children); sky.haze = 0.0021;
  const flag = new Uint8Array(N * rows), done = new THREE.DataTexture(flag, N, rows, THREE.RedFormat); done.unpackAlignment = 1; done.needsUpdate = true; const gate = (by) => ({ by, map: { value: done }, size: map.cfg.size, deep: T.deep });

  // ---------- далека земля: сітка 47 м на всю Зону, щоб пагорби здалеку мали ту саму форму, що й зблизька ----------
  const FN = 513, FS = map.cfg.size / (FN - 1), FM = FN + Math.ceil(map.cfg.south / FS / 64) * 64, far = T.rough(FN, FM - FN); { // великі річки й озеро теж тут, дрібниці ні
    const pos = new Float32Array(FN * FM * 3), col = new Float32Array(FN * FM * 3), idx = []; for (let j = 0; j < FM; j++) for (let i = 0; i < FN; i++) { const k = j * FN + i, x = i * FS - half, z = j * FS - half, h = far[k]; pos.set([x, h - 0.7, z], k * 3); const a = i < FN - 1 ? far[k + 1] - h : 0, b = j < FM - 1 ? far[k + FN] - h : 0; groundColor(x, z, h, Math.hypot(a, b) / FS * 1.3, col, k * 3); const w = woods(x, z) * 0.35; for (let c = 0; c < 3; c++) col[k * 3 + c] *= 0.86 - w; if (i < FN - 1 && j < FM - 1) idx.push(k, k + FN, k + 1, k + 1, k + FN, k + FN + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const mat = distant(snowy(new THREE.MeshLambertMaterial({ vertexColors: true }), { ground: true, far: true }), 1, gate('vertex')), Q = 64;
    for (let J = 0; J < FM - 1; J += Q) for (let I = 0; I < FN - 1; I += Q) { // квадрати по 3 км: те, що за спиною, відеокарта не чіпає
      const part = new THREE.BufferGeometry(), own = [], box = new THREE.Box3(), v = new THREE.Vector3(); for (let j = J; j < J + Q; j++) { const o = (j * (FN - 1) + I) * 6; own.push(...idx.slice(o, o + Q * 6)); } for (const k of ['position', 'normal', 'color']) part.setAttribute(k, g.attributes[k]); part.setIndex(own);
      for (const k of own) box.expandByPoint(v.fromArray(pos, k * 3)); part.boundingBox = box; part.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); scene.add(new THREE.Mesh(part, mat));
    }
  }
  const farHeight = (x, z) => { const X = Math.min(FN - 1.001, Math.max(0, (x + half) / FS)), Z = Math.min(FM - 1.001, Math.max(0, (z + half) / FS)), i = X | 0, j = Z | 0, fx = X - i, fz = Z - j, k = j * FN + i; return lerp(lerp(far[k], far[k + 1], fx), lerp(far[k + FN], far[k + FN + 1], fx), fz); };

  // ---------- далекий ліс ----------
  const tufts = Object.fromEntries(Object.entries(cards).map(([kind, { geo, mat }]) => { const g = mergeGeometries([[0, 0, 1.15], [6.5, 3, 1], [-5, 5.5, 1.25], [1, -7, 1.05]].map(([x, z, s], i) => geo.clone().rotateY(i * 0.7).scale(s, s, s).translate(x, 0, z))), m = distant(snowy(mat.clone(), { leaf: 'tree', far: true }), 1, gate('instance')); m.map = mat.map; const im = new THREE.InstancedMesh(g, m, TUFTS); im.count = 0; im.frustumCulled = false; scene.add(im); return [kind, im]; }));
  const town = map.places.filter((p) => !['redforest', 'cabin'].includes(p.kind)); let forestAt = null;
  const forest = (cx, cz) => { // ближні клітинки відкидає шейдер, коли ділянку вже складено
    const key = `${Math.round(cx / 128)}|${Math.round(cz / 128)}`; if (key === forestAt) return; forestAt = key; const n = { pine: 0, birch: 0, red: 0 }, near = town.filter((p) => Math.hypot(p.x - cx, p.z - cz) < p.r + SPAN), i0 = Math.floor((cx - SPAN) / STEP), i1 = Math.ceil((cx + SPAN) / STEP), j0 = Math.floor((cz - SPAN) / STEP), j1 = Math.ceil((cz + SPAN) / STEP);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const h = hash2(i, j, 91), x = (i + h) * STEP, z = (j + hash2(i, j, 92)) * STEP, d = Math.hypot(x - cx, z - cz); if (d > SPAN || d < 300 || Math.abs(x) > half || z < -half || z > south || cleared(x, z)) continue; const inside = near.some((p) => Math.hypot(p.x - x, p.z - z) < p.r); if (hash2(i, j, 93) > (inside ? 0.06 : woods(x, z) * 0.95)) continue;
      const y = farHeight(x, z); if (y < 2) continue; const red = redness(x, z) > 0.5, kind = red ? 'red' : fbm(x / 260, z / 260, map.cfg.seed + 77, 2) > 0.56 ? 'birch' : 'pine', im = tufts[kind], a = h * 6.28, s = 1.05 + hash2(i, j, 94) * 0.45, c = Math.cos(a) * s, q = Math.sin(a) * s; if (n[kind] < TUFTS) im.instanceMatrix.array.set([c, 0, -q, 0, 0, s, 0, 0, q, 0, c, 0, x, y - 0.9, z, 1], n[kind]++ * 16);
    }
    for (const k of Object.keys(n)) { tufts[k].count = n[k]; tufts[k].instanceMatrix.needsUpdate = true; }
  };

  // ---------- силуети й орієнтири ----------
  const marks = [];
  { const win = [], plain = [], cube = (x0, y0, z0, x1, y1, z1, tint, windows, at) => {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), n = g.attributes.position.count, u = g.attributes.uv, N2 = g.attributes.normal, c = new Float32Array(n * 3), a = new Float32Array(n * 2), w = [x1 - x0, y1 - y0, z1 - z0]; for (let i = 0; i < n; i++) { c.set(tint, i * 3); a.set(at, i * 2); const L = Math.abs(N2.getX(i)) > 0.5 ? w[2] : w[0]; if (Math.abs(N2.getY(i)) > 0.5) u.setXY(i, 0.1, 0.1); else u.setXY(i, u.getX(i) * Math.round(L / 3.6), u.getY(i) * Math.round(w[1] / 3)); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aAt', new THREE.BufferAttribute(a, 2)); (windows ? win : plain).push(g); };
    const TINT = { rust: [0.34, 0.2, 0.13], metal: [0.36, 0.37, 0.37], brick: [0.36, 0.17, 0.12], plasterW: [0.55, 0.52, 0.44], plasterY: [0.5, 0.38, 0.17], tileW: [0.5, 0.52, 0.48], concrete: [0.36, 0.36, 0.34], trim: [0.68, 0.65, 0.57], panel: [0.44, 0.43, 0.38] };
    for (const s of map.plan.structs) { const y = T.at(s.x, s.z, T.feats(s.x - 4, s.z - 4, s.x + 4, s.z + 4)), at = [s.x, s.z];
      if (['reactor', 'sarcophagus', 'gallery', 'turbines'].includes(s.type)) { const b = new Builder(s.type, s.x, y, s.z, s.rot); ZONE_BLOCKS[s.type](b, { int: () => 1, range: () => 0, next: () => 0, chance: () => false, pick: (l) => l[0] }, s.opt); for (const o of b.b.boxes) if (!o.inner && o.maxY - o.minY > 2) cube(o.minX, o.minY, o.minZ, o.maxX, o.maxY, o.maxZ, TINT[o.mat] ?? TINT.panel, false, at); }
      else if (s.type === 'panel' || (s.type === 'hall' && s.h > 8)) cube(s.x - s.w / 2 + 0.6, y - 1, s.z - s.d / 2 + 1, s.x + s.w / 2 - 0.6, y + s.h, s.z + s.d / 2 - 1, s.type === 'panel' ? [1, 1, 1] : (TINT[s.opt.mat] ?? TINT.panel).map((v) => v * 1.7), true, at);
      else if (['culture', 'store', 'pool', 'works', 'church', 'firehouse', 'stand', 'hangar'].includes(s.type)) cube(s.x - s.w / 2 + 1, y - 1, s.z - s.d / 2 + 1, s.x + s.w / 2 - 1, y + (s.type === 'church' ? 9 : s.type === 'firehouse' ? 6 : s.h || 6), s.z + s.d / 2 - 1, s.type === 'works' || s.type === 'firehouse' ? TINT.brick : TINT.plasterW, false, at);
    }
    for (const o of wallLine(32)) { const e = o.len / 2, [hx, hz] = o.axis === 'x' ? [e, 0.45] : [0.45, e], y = T.at(o.x, o.z), k = 0.92 + hash2(o.x, o.z, 7) * 0.16; cube(o.x - hx, y - 3, o.z - hz, o.x + hx, Math.max(y, 0.5) + PERIMETER.high, o.z + hz, TINT.concrete.map((v) => v * k), false, [o.x, o.z]); } // велика стіна видна здалеку
    for (const [list, tex] of [[win, facadeTexture()], [plain, null]]) if (list.length) { const m = new THREE.Mesh(mergeGeometries(list), distant(snowy(new THREE.MeshLambertMaterial({ vertexColors: true, map: tex }), { far: true }), 0.5, gate('attribute'))); m.frustumCulled = false; scene.add(m); }
    // Орієнтири не міняються ні зблизька, ні здалеку
    const farMats = propMats.map((m) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return distant(c, 0.42); }), sets = new Map();
    for (const s of map.plan.structs) { const type = { stack: `stack:${s.opt.h}:${s.opt.r}`, cooling: s.opt.full ? 'cooling' : 'coolingcut', wheel: 'ferris', duga: `duga:${s.opt.n}:${s.opt.step}:${s.opt.h}`, pylon: 'pylon' }[s.type]; if (!type || !LANDMARK.test(type)) continue; if (!sets.has(type)) sets.set(type, []); sets.get(type).push(s); }
    for (const [type, list] of sets) { const im = new THREE.InstancedMesh(propGeo(type), farMats, list.length); list.forEach((s, i) => im.setMatrixAt(i, new THREE.Matrix4().makeRotationY(s.rot * Math.PI / 2).setPosition(s.x, T.at(s.x, s.z, T.feats(s.x - 4, s.z - 4, s.x + 4, s.z + 4)), s.z))); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); im.updateMatrixWorld(true); marks.push(new Crowd(im)); }
    const pts = []; for (let i = 1; i < (sets.get('pylon') ?? []).length; i++) { const [a, b] = [sets.get('pylon')[i - 1], sets.get('pylon')[i]], l = Math.hypot(b.x - a.x, b.z - a.z); if (l > 380) continue; const Y = [a, b].map((s) => T.at(s.x, s.z)); for (const [y, L] of [[20, 6.3], [25, 7.5], [30, 4.9]]) for (const s of [-1, 1]) { let last = null; for (let k = 0; k <= 12; k++) { const t = k / 12, p = [lerp(a.x, b.x, t) + s * L, lerp(Y[0], Y[1], t) + y - 1.8 - Math.sin(t * Math.PI) * 7, lerp(a.z, b.z, t)]; if (last) pts.push(...last, ...p); last = p; } } }
    if (pts.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); const w = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2a2c2d' })); w.frustumCulled = false; scene.add(w); }
  }

  // ---------- ближні ділянки ----------
  /** Відстань до осі дороги в текселі 1 м: шейдер сам малює рівне узбіччя. R: дорога, G: асфальт чи ґрунт, B: колія. */
  const roadMap = (ch) => {
    const n = 257, d = new Uint8Array(n * n * 4); for (const { a, b, w, kind } of ch.roads) { const k = kind === 'rail' ? 2 : 0, m = w + 2.5, minX = Math.max(0, Math.floor(Math.min(a[0], b[0]) - m - ch.x0)), maxX = Math.min(256, Math.ceil(Math.max(a[0], b[0]) + m - ch.x0)), minZ = Math.max(0, Math.floor(Math.min(a[1], b[1]) - m - ch.z0)), maxZ = Math.min(256, Math.ceil(Math.max(a[1], b[1]) + m - ch.z0));
      for (let j = minZ; j <= maxZ; j++) for (let i = minX; i <= maxX; i++) { const v = 128 + (w - segDistance(ch.x0 + i, ch.z0 + j, a, b)) * 50, o = (j * n + i) * 4; if (v > d[o + k]) { d[o + k] = Math.min(255, v); if (!k) d[o + 1] = kind === 'dirt' ? 0 : 255; } } }
    for (const p of ch.pads) for (let j = Math.max(0, Math.floor(p.z - p.d - 2 - ch.z0)); j <= Math.min(256, p.z + p.d + 2 - ch.z0); j++) for (let i = Math.max(0, Math.floor(p.x - p.w - 2 - ch.x0)); i <= Math.min(256, p.x + p.w + 2 - ch.x0); i++) { const v = 128 + Math.min(p.w - Math.abs(ch.x0 + i - p.x), p.d - Math.abs(ch.z0 + j - p.z)) * 50, o = (j * n + i) * 4; if (v > d[o]) { d[o] = Math.min(255, v); d[o + 1] = d[o + 3] = 255; } }
    const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  };
  const PAINT = `vec2 rU = (vW.xz + 128.5) / 257.; vec4 rd = texture2D(uRoad, rU); float edge = (texture2D(detail, vW.xz * .125).r - .5) * .16, onR = smoothstep(.47, .55, rd.r + edge), rim = smoothstep(.36, .5, rd.r + edge);
    float ck = texture2D(detail, vW.xz * .0625).r, c2 = texture2D(detail, vW.zx * .25).r; vec3 asph = vec3(.088, .086, .08) * (.86 + .28 * c2), dirt = vec3(.2, .145, .085) * (.8 + .4 * ck);
    asph = mix(asph, vec3(.02), smoothstep(.016, .0, abs(ck - .5)) * .6); vec2 sl = abs(fract(vW.xz * .5) - .5); vec3 slab = vec3(.2, .195, .18) * (.72 + .34 * c2 + .3 * (fract(sin(dot(floor(vW.xz * .5), vec2(12.9, 78.2))) * 43758.5) - .5)); slab = mix(slab, vec3(.07, .085, .035), smoothstep(.45, .485, max(sl.x, sl.y)) * smoothstep(120., 30., length(vViewPosition))); asph = mix(asph, slab, step(.5, rd.a)); asph = mix(asph, vec3(.09, .12, .045), smoothstep(.66, .84, ck * .7 + c2 * .3) * .5); float hard = step(.5, rd.g);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .14, .09), rim * .6); diffuseColor.rgb = mix(diffuseColor.rgb, mix(dirt, asph, hard), onR); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .15, .14) * (.6 + .8 * c2), smoothstep(.42, .56, rd.b));`;
  /** Земля над сховком: дрібна сітка з насипом і дірками входів замість великих клітинок. */
  const dug = (ch, d, k = 8, earth = 0) => {
    const nx = (d.i1 - d.i0) * k + 1, nz = (d.j1 - d.j0) * k + 1, pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx = [], F = (x, z) => d.turf?.(x, z) ?? 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = ch.x0 + d.i0 * 4 + i * 4 / k, z = ch.z0 + d.j0 * 4 + j * 4 / k, t = F(x, z), lump = Math.min(1, t) * (noise2(x * 1.3, z * 1.3, 17) - 0.5) * 0.1, h = T.height(x, z, true) + t + lump, e = 0.3, a = (T.height(x + 4, z, true) - T.height(x - 4, z, true)) / 8 + clampTo((F(x + e, z) - F(x - e, z)) / (2 * e)), b = (T.height(x, z + 4, true) - T.height(x, z - 4, true)) / 8 + clampTo((F(x, z + e) - F(x, z - e)) / (2 * e)), l = Math.hypot(a, 1, b), o = (j * nx + i) * 3;
      pos.set([x - ch.x, h, z - ch.z], o); nor.set([-a / l, 1 / l, -b / l], o); groundColor(x, z, h, Math.hypot(a, b) * 0.6, col, o); if (earth) { const e = Math.min(1, Math.abs(t) * 2.6) * earth; col[o] = lerp(col[o], 0.085, e); col[o + 1] = lerp(col[o + 1], 0.062, e); col[o + 2] = lerp(col[o + 2], 0.04, e); } const cx = x + 2 / k, cz = z + 2 / k; if (i < nx - 1 && j < nz - 1 && !d.open.some((r) => cx > r.minX && cx < r.maxX && cz > r.minZ && cz < r.maxZ)) { const q = j * nx + i; idx.push(q, q + nx, q + 1, q + 1, q + nx, q + nx + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
  };
  const ground = (ch) => {
    const dens = (T.dens.get(ch.ci) ?? []).map(({ rim: A, open, turf }) => ({ open, turf, i0: Math.floor((A.minX - ch.x0) / 4), i1: Math.ceil((A.maxX - ch.x0) / 4), j0: Math.floor((A.minZ - ch.z0) / 4), j1: Math.ceil((A.maxZ - ch.z0) / 4) }));
    const holes = T.dentsIn(ch.ci).map(([d, i, j]) => ({ d, open: [], turf: (x, z) => dentAt(d, x, z), i0: i * 2, i1: i * 2 + 2, j0: j * 2, j1: j * 2 + 2 })), cut = new Set(holes.flatMap((h) => [0, 1, 2, 3].map((k) => (h.j0 + (k >> 1)) * 64 + h.i0 + (k & 1)))); // ями й горби: offroad.js
    const n = 65, E = n + 2, pos = new Float32Array(E * E * 3), nor = new Float32Array(E * E * 3), col = new Float32Array(E * E * 3), idx = []; // крайній ряд опущено, щоб між ділянками не світилися щілини
    for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) {
      const I = Math.min(n - 1, Math.max(0, i - 1)), J = Math.min(n - 1, Math.max(0, j - 1)), x = ch.x0 + I * 4, z = ch.z0 + J * 4, h = T.height(x, z, true), a = (T.height(x + 4, z, true) - T.height(x - 4, z, true)) / 8, b = (T.height(x, z + 4, true) - T.height(x, z - 4, true)) / 8, l = Math.hypot(a, 1, b), k = (j * E + i) * 3, skirt = i !== I + 1 || j !== J + 1;
      pos.set([I * 4 - 128, h - (skirt ? 7 : 0), J * 4 - 128], k); nor.set([-a / l, 1 / l, -b / l], k); groundColor(x, z, h, Math.hypot(a, b), col, k); if (i < E - 1 && j < E - 1 && !(cut.size && i > 0 && j > 0 && i < E - 2 && j < E - 2 && cut.has((j - 1) * 64 + i - 1)) && !dens.some((d) => i > 0 && j > 0 && i < E - 2 && j < E - 2 && i - 1 >= d.i0 && i - 1 < d.i1 && j - 1 >= d.j0 && j - 1 < d.j1)) { const q = j * E + i; idx.push(q, q + E, q + 1, q + 1, q + E, q + E + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    const whole = dens.length || holes.length ? mergeGeometries([g, ...dens.map((d) => dug(ch, d)), ...holes.map((h) => dug(ch, h, 2, h.d.h < 0 ? 0.75 : 0.4))]) : g, road = roadMap(ch), m = groundMaterial(null, { uniforms: { uRoad: { value: road } }, head: ' uniform sampler2D uRoad;', paint: PAINT }); m.customProgramCacheKey = () => 'zoneground'; const mesh = new THREE.Mesh(whole, m); mesh.receiveShadow = true; mesh.road = road; return mesh;
  };
  // Рейки зі шпалами: єдине, що зверху на землі
  const RAIL = {}; const rails = (ch, group) => {
    const list = ch.roads.filter((r) => r.kind === 'rail' && map.index((r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2) === ch.ci); if (!list.length) return; RAIL.bar ??= new THREE.MeshLambertMaterial({ color: '#4f3d31' }); RAIL.tie ??= snowy(new THREE.MeshLambertMaterial({ color: '#5a4a3a' })); RAIL.box ??= new THREE.BoxGeometry(1, 1, 1);
    const bars = [], ties = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'); for (const { a, b } of list) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 4)), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), P = (t) => { const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); return [x - ch.x, T.height(x, z), z - ch.z]; }; for (let i = 0; i < n; i++) { const A = P(i / n), B = P((i + 1) / n), l = L / n; q.setFromEuler(e.set(-Math.atan2(B[1] - A[1], l), yaw, 0)); for (const s of [-0.76, 0.76]) bars.push(m.compose(new THREE.Vector3((A[0] + B[0]) / 2 + Math.cos(yaw) * s, (A[1] + B[1]) / 2 + 0.2, (A[2] + B[2]) / 2 - Math.sin(yaw) * s), q, new THREE.Vector3(0.08, 0.16, l + 0.02)).clone()); } for (let k = 0; k < L / 0.75; k++) { const p = P(k * 0.75 / L); q.setFromEuler(e.set(0, yaw, 0)); ties.push(m.compose(new THREE.Vector3(p[0], p[1] + 0.05, p[2]), q, new THREE.Vector3(2.5, 0.15, 0.24)).clone()); } }
    const near = [[bars, RAIL.bar], [ties, RAIL.tie]].map(([l, mat]) => { const im = new THREE.InstancedMesh(RAIL.box, mat, l.length); l.forEach((x, i) => im.setMatrixAt(i, x)); im.computeBoundingSphere(); im.receiveShadow = true; group.add(im); return im; }); return near;
  };

  let world = null, seenBroken = new Set(), mends = new Map(), work = null, reach = 1; const water = makeWater(scene, time, 16000), grass = new Grass(map, scene, time);
  const drop = (ci) => { const p = patches.get(ci); patches.delete(ci); flag[ci] = 0; done.needsUpdate = true; if (!p.group) return; scene.remove(p.group); p.group.traverse((o) => { if (o.isInstancedMesh) { o.dispose(); if (o.geometry.userData.own) o.geometry.dispose(); } else if (o.isMesh || o.isLineSegments) { if (o.geometry !== propGeo('stump')) o.geometry.dispose(); if (o.road) { o.road.dispose(); o.material.dispose(); } } }); };
  function* assemble(ch) {
    const g = ground(ch); yield; const p = yield* buildPatch(ch, g, map.breakables, cards); rails(ch, p.group); for (const o of ch.breakables) if (world?.broken.has(o.id)) p.flip(o.id, true, world.broken); if (world) for (const k of picks.gone) if (Math.floor(+k.slice(1) / 16384) === ch.ci) p.flip(k, true); lodStep(p.lods, eye, reach); p.group.updateMatrixWorld(true); p.group.updateMatrixWorld = () => {}; return p; // нерухоме: матриць більше не чіпаємо
  }
  const eye = new THREE.Vector3(), put = (ci, ch, p) => { patches.set(ci, { ...p, ch }); scene.add(p.group); flag[ci] = 255; done.needsUpdate = true; };
  /** Складає ділянки, яких бракує: найближчу першою, не довше за ms мілісекунд. */
  const build = (ms) => {
    for (const [ci, p] of patches) if (map.chunks.get(ci) !== p.ch) drop(ci); if (work && map.chunks.get(work.ch.ci) !== work.ch) work = null;
    const until = performance.now() + ms; while (performance.now() < until) {
      if (!work) { let best = null, bd = 1e9; for (const ch of map.chunks.values()) if (!patches.has(ch.ci)) { const d = Math.hypot(ch.x - eye.x, ch.z - eye.z); if (d < bd) { bd = d; best = ch; } } if (!best) return true; work = { ch: best, it: assemble(best) }; }
      const r = work.it.next(); if (r.done) { put(work.ch.ci, work.ch, r.value); work = null; }
    }
    return false;
  };
  const picks = new PickSync((k) => patches.get(Math.floor(+k.slice(1) / 16384))?.flip);
  const sync = (w) => {
    if (w !== world) { picks.reset(); world = w; for (const ci of [...patches.keys()]) drop(ci); work = null; seenBroken.clear(); mends = new Map(w.mended); }
    for (const [id, n] of w.mended) if (mends.get(id) !== n) { mends.set(id, n); if (!n) continue; seenBroken.delete(id); const o = map.breakables[id]; if (o) patches.get(Math.floor(id / 16384))?.mend(o); } // полагоджене
    if (seenBroken.size !== w.broken.size) for (const id of w.broken) if (!seenBroken.has(id)) { seenBroken.add(id); patches.get(Math.floor(id / 16384))?.flip(id, true, w.broken); }
    picks.update(w); doors(w);
  };
  // Двері, яких хтось торкався: стулка плавно йде до свого місця
  let doorAt = 0; const doors = (w) => {
    const now = performance.now(), dt = Math.min(0.1, (now - doorAt) / 1000); doorAt = now;
    for (const [id, open] of w.doors) { const p = patches.get(Math.floor(id / 16384)); if (!p) continue; const A = (p.doorK ??= new Map()), was = A.get(id), o = map.breakables[id]; if ((!o?.leaf && !o?.pane) || was === open || w.broken.has(id)) continue; const from = was ?? 1 - open, k = open > from ? Math.min(1, from + dt * 2.6) : Math.max(0, from - dt * 3.2); A.set(id, k); p.swing(o, k * k * (3 - 2 * k)); }
  };
  const look = (id) => patches.get(Math.floor(id / 16384))?.look(id) ?? [];
  /** У світі Розлому далекої землі, лісу, орієнтирів і води немає: їх ховаємо, поки камера там. */
  const ours = scene.children.filter((o) => !before.has(o)); let away = false;
  const update = (cam) => {
    if (inPocket(cam.x) !== away) { away = !away; for (const o of ours) o.visible = !away; }
    eye.copy(cam); const own = map.chunkAt(cam.x, cam.z); build(own && !patches.has(own.ci) ? 400 : 5); if (!away) { forest(cam.x, cam.z); grass.update(cam.x, cam.z); } allow(60); for (const p of patches.values()) { lodStep(p.lods, cam, reach); crowdStep(p.lods, cam); } for (const c of marks) c.step(cam); water.position.x = water.at.x = cam.x; water.position.z = water.at.y = cam.z;
  };
  return { grass, water, time, update, sync, look, build, patches, setReach: (v) => { reach = v; for (const p of patches.values()) for (const l of p.lods) l.on = -1; } };
}
