import * as THREE from 'three';
import { unpackMoves } from './moves.js';

/*
 * Готові люди: сітки й атласи з public/people (MakeHuman, CC0; збирає tools/people/bake.py, звідки що взято: public/people/LICENSE.txt).
 * Усе вже в позі й скелеті гри. Назви частин: <тіло>.<частина>, тіло m (чоловік), f (жінка), b (огрядний): tee, long, plain, heavy, suit, slim, pants, cargo, shorts, до кожної .skin (що лишилося від шкіри), bare, legs, shoes01/04, head0…, head0.eyes, brow0…, зачіски; hand: права кисть.
 * Атлас тканини й шкіри сірий у середньому (0.5), тому справжній колір дають вершини. Точка 0,0 рівно середня: сітки без розгортки виглядають як раніше.
 */
const BASE = (import.meta.env?.BASE_URL ?? '/') + 'people/', D = { parts: {}, bin: null, bones: [], scale: 1 }, cache = new Map();
const tex = (color) => { const t = new THREE.Texture(); t.flipY = false; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
export const clothMap = tex(true), bumpMap = tex(false), faceMap = tex(true), hairMap = tex(true);

/** Кличе main.js перед тим, як складати першу людину. */
export async function loadPeople() {
  const image = async (t, f) => { const r = await fetch(BASE + f); if (!r.ok) throw new Error(`Немає ${f}`); t.image = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.needsUpdate = true; };
  const [r, m] = await Promise.all([fetch(`${BASE}people.bin`), fetch(`${BASE}motion.bin`), image(clothMap, 'cloth.webp'), image(bumpMap, 'bump.webp'), image(faceMap, 'face.webp'), image(hairMap, 'hair.webp')]); if (!r.ok || !m.ok) throw new Error('Немає people.bin');
  unpack(await r.arrayBuffer()); unpackMoves(await m.arrayBuffer());
}
export function unpack(buf) { const n = new DataView(buf).getUint32(0, true); Object.assign(D, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))); D.bin = buf; D.from = 4 + n; cache.clear(); return D; }

/** Сітка частини. Її не міняти: хто фарбує, бере clone(). */
export function partGeo(name) {
  let g = cache.get(name); if (g) return g; const m = D.parts[name]; if (!m) throw new Error(`Немає частини тіла ${name}`); let at = D.from + m.at; const take = (T, n) => { const a = new T(D.bin, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; };
  const pos = take(Int16Array, m.v * 3), nor = take(Int8Array, m.v * 3), uv = take(Uint16Array, m.v * 2), I = take(Uint8Array, m.v * 4), W = take(Uint8Array, m.v * 4), idx = take(Uint16Array, m.t * 3); g = new THREE.BufferGeometry(); const set = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n));
  set('position', Float32Array.from(pos, (v) => v / D.scale), 3); set('normal', Float32Array.from(nor, (v) => v / 127), 3); set('uv', Float32Array.from(uv, (v) => v / 65535), 2); set('color', new Float32Array(m.v * 3).fill(1), 3); set('skinIndex', new Uint16Array(I), 4); set('skinWeight', Float32Array.from(W, (v) => v / 255), 4); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.userData.meta = m; cache.set(name, g); return g;
}
/** Номери голів тіла s: живі або мертві. */
export const heads = (s, dead) => Object.keys(D.parts).filter((k) => k.startsWith(`${s}.head`) && !k.endsWith('eyes') && D.parts[k].dead === !!dead).map((k) => +k.slice(6));
export const handJoints = () => D.parts.hand.joints;
export const eyeCell = (name) => { const i = D.face.eyes.indexOf(name); return [(i * 256) / D.face.w, (D.face.h - 256) / D.face.h, 256 / D.face.w, 256 / D.face.h]; };
