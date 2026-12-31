import * as THREE from 'three';

/*
 * Готові моделі зброї з public/guns (збирає tools/guns/bake.py, автори й дозволи: public/guns/LICENSE.txt).
 * guns.bin: частини '<зброя>.<частина>' (body, mag, bolt, stock, irons) і модулі 'mod.<модуль>', знятi з цієї зброї.
 * Кожна зброя має свій матеріал із трьома фактурами; у parts.js він стоїть поруч зі звичними під назвою 'gun:<зброя>'.
 */
export const SKINS = ['vss', 'rifle', 'ak47', 'ak12', 'm4', 'vector', 'mg4', 'deagle', 'm14'];
const BASE = (import.meta.env?.BASE_URL ?? '/') + 'guns/', D = { parts: {}, bin: null, scale: 1, from: 0 }, cache = new Map();
const tex = (color) => { const t = new THREE.Texture(); t.flipY = false; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const maps = Object.fromEntries(SKINS.map((k) => [k, { map: tex(true), normal: tex(false), rough: tex(false) }]));
export const gunMats = Object.fromEntries(SKINS.map((k) => { const { map, normal, rough } = maps[k]; return [`gun:${k}`, new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap: normal, roughnessMap: rough, metalnessMap: rough, aoMap: rough, metalness: 1, roughness: 1, side: THREE.DoubleSide, shadowSide: THREE.BackSide })]; }));

/** Кличе main.js перед першою річчю. */
export async function loadGuns() {
  const get = async (f) => { const r = await fetch(BASE + f); if (!r.ok) throw new Error(`Немає ${f}`); return r; };
  const image = async (t, f) => { t.image = await createImageBitmap(await (await get(f)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.needsUpdate = true; };
  const [r] = await Promise.all([get('guns.bin'), ...SKINS.flatMap((k) => [image(maps[k].map, `${k}.webp`), image(maps[k].normal, `${k}_n.webp`), image(maps[k].rough, `${k}_r.webp`)])]); unpackGuns(await r.arrayBuffer());
}
export function unpackGuns(buf) { const n = new DataView(buf).getUint32(0, true); Object.assign(D, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), { bin: buf, from: 4 + n }); cache.clear(); return D; }

/** Частина моделі, розгорнута в окремі трикутники, як усі частини в parts.js. Щоразу нова копія. */
export function gunPart(name) {
  let g = cache.get(name); if (g) return copy(g); const m = D.parts[name]; if (!m) throw new Error(`Немає частини зброї ${name}`);
  let at = D.from + m.at; const take = (T, n) => { const a = new T(D.bin, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; }, pos = take(Int16Array, m.v * 3), nor = take(Int8Array, m.v * 3), uv = take(Uint16Array, m.v * 2), col = m.tex ? null : take(Uint16Array, m.v * 3), idx = take(Uint16Array, m.t * 3);
  g = new THREE.BufferGeometry(); const set = (k, a, w, div) => { const o = new Float32Array(idx.length * w); for (let i = 0; i < idx.length; i++) for (let j = 0; j < w; j++) o[i * w + j] = a ? a[idx[i] * w + j] / div : 1; g.setAttribute(k, new THREE.BufferAttribute(o, w)); };
  set('position', pos, 3, D.scale); set('normal', nor, 3, 127); set('uv', uv, 2, 65535); set('color', col, 3, 65535); g.userData.m = m.tex ? `gun:${m.gun}` : /body|stock|mag/.test(name) ? 'matte' : 'metal'; cache.set(name, g); return copy(g);
}
const copy = (g) => { const q = g.clone(); q.userData = { ...g.userData }; return q; };
export const gunParts = () => Object.keys(D.parts);
