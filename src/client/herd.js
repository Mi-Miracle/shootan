import * as THREE from 'three';
import { detailed } from './parts.js';

/*
 * Готові звірі: public/animals (вільні моделі, звідки що взято: LICENSE.txt там само; збирає tools/animals/bake.py).
 * Модель: кістки (у спокої всі без повороту), частини й кліпи. Частина: fur (барви у вершинах), tex (атлас), hair (грива, хутро: прозорі картки), eye, horn.
 * Кліпи: walk trot run idle eat attack die, у курей ще peck. speed: з якою швидкістю (м/с) треба йти, щоб стопи не ковзали.
 */
const BASE = (import.meta.env?.BASE_URL ?? '/') + 'animals/', D = { models: {}, bin: null, from: 0 }, cache = new Map(), mats = new Map(), maps = new Map();
export async function loadHerd() {
  const r = await fetch(`${BASE}animals.bin`); if (!r.ok) throw new Error('Немає animals.bin'); unpackHerd(await r.arrayBuffer());
  await Promise.all([...new Set(Object.values(D.models).flatMap((m) => m.parts.flatMap((p) => [p.tex, p.nor])).filter(Boolean))].map(async (f) => { const q = await fetch(BASE + f); if (!q.ok) throw new Error(`Немає ${f}`); const t = new THREE.Texture(await createImageBitmap(await q.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.anisotropy = 4; if (!f.includes('_n.')) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; maps.set(f, t); }));
}
export function unpackHerd(buf) { const n = new DataView(buf).getUint32(0, true); Object.assign(D, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))); D.bin = buf; D.from = 4 + n; cache.clear(); return D; }
/** Породи, що беруть чужу сітку й рухи, але мають свій вигляд. */
const LIKE = { glowdeer: 'deer', rat: 'ratwolf', goat: 'doe' };
export const breed = (name) => D.models[LIKE[name] ?? name];
/** Світляк: вицвіла шерсть, крізь яку світиться шкіра, й роги, що світяться самі. */
const PALE = 'float gl = pN(vObj * 11.) * pN(vObj * 23. + 7.), lum = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, .35) * vec3(1.05, 1.2, 1.02); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .7, .25), smoothstep(.42, .75, gl) * .7);';
function pale(map, horn) { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9, ...(horn ? { emissive: '#9be04f', emissiveIntensity: 0.9, emissiveMap: map } : {}) }); return horn ? m : detailed(m, `diffuseColor.rgb *= .86 + .26 * ${STRAND};${PALE}`, `.0026 * ${STRAND}`); }

/** Пасма шерсті: два шари шуму навскіс один до одного, щоб не було видно клітинок. */
const STRAND = '(.55 * pN(vec3(vObj.x * 170. + vObj.z * 31., vObj.y * 150. - vObj.z * 47., vObj.z * 36. + vObj.y * 9.)) + .45 * pN(vec3(vObj.x * 260. - vObj.y * 90., vObj.y * 235. + vObj.x * 80. + vObj.z * 60., vObj.z * 74.)))';
function material(p) {
  const key = p.tex ?? p.mat; if (mats.has(key)) return mats.get(key); const S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, ...o });
  const m = p.mat === 'eye' ? S({ roughness: 0.12, metalness: 0.1 }) : p.mat === 'horn' ? S({ roughness: 0.7, side: THREE.DoubleSide }) : p.mat === 'hair' ? S({ map: maps.get(p.tex) ?? null, alphaTest: 0.42, side: THREE.DoubleSide }) : detailed(S({ map: p.tex ? maps.get(p.tex) ?? null : null, ...(p.nor ? { normalMap: maps.get(p.nor) ?? null, normalScale: new THREE.Vector2(1, -1), roughness: 0.8 } : {}) }), `diffuseColor.rgb *= ${p.tex ? '.86 + .26' : '.7 + .52'} * ${STRAND};`, `.0026 * ${STRAND}`);
  mats.set(key, m); return m;
}
/** Сітки породи: [{ g, m }]. Їх не міняти. */
export function hide(name) {
  let l = cache.get(name); if (l) return l;
  if (name === 'rat') { cache.set(name, l = hide('ratwolf')); return l; } if (name === 'goat') { cache.set(name, l = hide('doe').map((q) => { if (q.mat === 'eye') return q; const m = q.m.clone(); m.onBeforeCompile = (s, r) => { q.m.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float lg = dot(diffuseColor.rgb, vec3(.4, .4, .2)); diffuseColor.rgb = mix(vec3(.34, .31, .27), vec3(.86, .83, .76), smoothstep(.03, .2, lg)); }'); }; m.customProgramCacheKey = () => `${q.m.customProgramCacheKey()}goat`; return { ...q, m }; })); return l; } if (LIKE[name]) { // роги лежать в останній третині атласу
    l = hide(LIKE[name]).flatMap((q) => { if (q.mat !== 'tex') return [q]; const uv = q.g.attributes.uv, x = q.g.index.array, cut = (horn) => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(q.g.attributes)) g.setAttribute(k, a); const t = []; for (let i = 0; i < x.length; i += 3) if ((uv.getX(x[i]) + uv.getX(x[i + 1]) + uv.getX(x[i + 2]) > 2) === horn) t.push(x[i], x[i + 1], x[i + 2]); g.setIndex(t); g.userData.seams = true; return { g, m: pale(q.m.map, horn), mat: 'tex' }; }; return [cut(false), cut(true)]; }); cache.set(name, l); return l;
  }
  l = D.models[name].parts.map((p) => {
    let at = D.from + p.at; const take = (T, n) => { const a = new T(D.bin, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; }, g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n)), lin = (v) => { const c = v / 255; return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    set('position', Float32Array.from(take(Int16Array, p.v * 3), (v) => v / 8000), 3); set('normal', Float32Array.from(take(Int8Array, p.v * 3), (v) => v / 127), 3); set('color', Float32Array.from(take(Uint8Array, p.v * 3), lin), 3); const W = take(Uint8Array, p.v * 4), I = take(Uint8Array, p.v * 4), w = Float32Array.from(W);
    for (let i = 0; i < w.length; i += 4) { const s = w[i] + w[i + 1] + w[i + 2] + w[i + 3] || 1; for (let k = 0; k < 4; k++) w[i + k] /= s; } set('skinWeight', w, 4); set('skinIndex', new Uint16Array(I), 4);
    if (p.uv) { set('uv', Float32Array.from(take(Uint16Array, p.v * 2), (v) => v / 65535), 2); g.userData.seams = true; } g.setIndex(new THREE.BufferAttribute(new Uint32Array(take(Uint16Array, p.t * 3)), 1)); return { g, m: material(p), mat: p.mat };
  });
  cache.set(name, l); return l;
}

/** Поза кліпу породи в мить t: зсув кореня й обертання всіх кісток у out. */
export function herdPose(M, clip, t, loop, out) {
  if (!M.bin) M.bin = new Int16Array(D.bin, D.from); const c = M.clips[clip], N = M.bones.length, f = loop ? ((t / c.len % 1 + 1) % 1) * (c.n - 1) : Math.min(1, Math.max(0, t / c.len)) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(f)), k = f - i, a = c.at / 2 + i * 3, A = c.at / 2 + Math.ceil(c.n * 1.5) * 2 + i * N * 4, B = M.bin;
  for (let q = 0; q < 3; q++) out[q] = (B[a + q] * (1 - k) + B[a + 3 + q] * k) / 8000;
  for (let q = 0; q < N; q++) { const o = 3 + q * 4, p = A + q * 4; let l = 0; for (let j = 0; j < 4; j++) { const v = B[p + j] * (1 - k) + B[p + N * 4 + j] * k; out[o + j] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let j = 0; j < 4; j++) out[o + j] *= l; }
  return out;
}
function mix(out, to, k) {
  for (let q = 0; q < 3; q++) out[q] += (to[q] - out[q]) * k;
  for (let o = 3; o < out.length; o += 4) { const d = out[o] * to[o] + out[o + 1] * to[o + 1] + out[o + 2] * to[o + 2] + out[o + 3] * to[o + 3] < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) { out[o + j] += (to[o + j] * d - out[o + j]) * k; l += out[o + j] ** 2; } l = 1 / Math.sqrt(l || 1); for (let j = 0; j < 4; j++) out[o + j] *= l; }
}
const soft = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
/** Веде рухи одного звіра. */
export class Trotter {
  constructor(name) { this.M = breed(name); const S = 3 + this.M.bones.length * 4; this.now = new Float32Array(S); this.from = new Float32Array(S); this.tmp = new Float32Array(S); this.alt = new Float32Array(S); this.name = null; this.at = 0; this.fade = 1; this.step = Math.random(); }
  start(name, at) { if (name !== this.name) { this.fade = this.name ? 0 : 1; this.from.set(this.now); this.name = name; this.at = at; } }
  play(name, dt, { rate = 1, loop = true, fade = 0.3, at = null, start = 0 } = {}) { this.start(name, start); this.at = at ?? this.at + dt * rate; this.fade = Math.min(1, this.fade + dt / fade); herdPose(this.M, name, this.at, loop, this.tmp); return this.settle(); }
  /** Крок, рись чи галоп за швидкістю; між ними поза змішується у вузькій смузі. */
  stride(v, dt) {
    const c = this.M.clips, L = [c.walk, c.trot ?? c.run, c.run], g = (a, b) => soft((v - Math.sqrt(a.speed * b.speed) * 0.85) / (0.35 * Math.sqrt(a.speed * b.speed))), w = c.trot ? g(L[0], L[1]) : 0, q = g(c.trot ? L[1] : L[0], L[2]), one = (k) => 1 / (k.len * k.speed);
    this.start('go', 0); this.step = (this.step + dt * v * ((1 - q) * ((1 - w) * one(L[0]) + w * one(L[1])) + q * one(L[2]))) % 1; this.fade = Math.min(1, this.fade + dt / 0.25);
    herdPose(this.M, 'walk', this.step * L[0].len, true, this.tmp); if (w > 0 && q < 1) mix(this.tmp, herdPose(this.M, 'trot', this.step * L[1].len, true, this.alt), w); if (q > 0) mix(this.tmp, herdPose(this.M, 'run', this.step * L[2].len, true, this.alt), q); return this.settle();
  }
  settle() { if (this.fade >= 1) this.now.set(this.tmp); else { this.now.set(this.from); mix(this.now, this.tmp, soft(this.fade)); } return this; }
}
