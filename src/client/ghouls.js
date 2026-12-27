import * as THREE from 'three';
import { detailed } from './parts.js';
import { BONES } from './human.js';

/*
 * Готові людиноподібні мутанти: public/mutants (автори й ліцензії: LICENSE.txt там само; збирає tools/mutants/bake.py).
 * Скелет той самий, що в Human (17 кісток, у спокої без повороту), лише суглоби стоять на своїх місцях, тому Mover і пози з mutants3d.js працюють без змін.
 */
const BASE = (import.meta.env?.BASE_URL ?? '/') + 'mutants/', D = { models: {}, bin: null, from: 0 }, maps = new Map(), kits = new Map();
export async function loadGhouls() {
  const r = await fetch(`${BASE}mutants.bin`); if (!r.ok) throw new Error('Немає mutants.bin'); unpackGhouls(await r.arrayBuffer());
  await Promise.all(Object.entries(D.models).flatMap(([k, m]) => [k, ...(m.normal ? [`${k}_n`] : [])]).map(async (f) => { const q = await fetch(`${BASE}${f}.webp`); if (!q.ok) throw new Error(`Немає ${f}.webp`); const t = new THREE.Texture(await createImageBitmap(await q.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.anisotropy = 4; if (!f.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; maps.set(f, t); }));
}
export function unpackGhouls(buf) { const n = new DataView(buf).getUint32(0, true); Object.assign(D, JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))); D.bin = buf; D.from = 4 + n; kits.clear(); return D; }
export const ghoul = (kind) => D.models[kind];

/** Сітка й матеріал виду, спільні для всіх. look: { rough, tint, lift } — блиск, відтінок, рельєф. */
export function ghoulGeo(kind) {
  const p = D.models[kind], g = new THREE.BufferGeometry(); let at = D.from + p.at; const take = (T, n) => { const a = new T(D.bin, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; }, set = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n));
  set('position', Float32Array.from(take(Int16Array, p.v * 3), (v) => v / 8000), 3); set('normal', Float32Array.from(take(Int8Array, p.v * 3), (v) => v / 127), 3); const W = take(Uint8Array, p.v * 4), I = take(Uint8Array, p.v * 4), w = Float32Array.from(W);
  for (let i = 0; i < w.length; i += 4) { const s = w[i] + w[i + 1] + w[i + 2] + w[i + 3] || 1; for (let k = 0; k < 4; k++) w[i + k] /= s; } set('skinWeight', w, 4); set('skinIndex', new Uint16Array(I), 4); set('uv', Float32Array.from(take(Uint16Array, p.v * 2), (v) => v / 65535), 2); g.setIndex(new THREE.BufferAttribute(new Uint16Array(take(Uint16Array, p.t * 3)), 1)); g.userData.seams = true; return g;
}
function kit(kind, look) {
  if (!kits.has(kind)) { const m = new THREE.MeshStandardMaterial({ map: maps.get(kind) ?? null, normalMap: maps.get(`${kind}_n`) ?? null, roughness: look.rough ?? 0.8, color: look.tint ?? '#ffffff' }); if (m.normalMap) m.normalScale.set(look.lift ?? 1, -(look.lift ?? 1)); const geo = ghoulGeo(kind); kits.set(kind, { geo, tips: tips(kind, geo), mat: detailed(m, `diffuseColor.rgb *= .84 + .3 * pN(vObj * 34.);${look.skin ?? ''}`, '.0016 * pN(vObj * 90.)') }); }
  return kits.get(kind);
}
/** Тіло мутанта з тим самим інтерфейсом, що й Human. */
export class Ghoul {
  constructor(kind, look = {}) {
    const J = D.models[kind].joints, K = kit(kind, look); this.ready = true; this.kind = kind; this.dy = this.dp = 0; this.tips = K.tips; this.root = new THREE.Group(); this.b = {};
    for (const n of BONES) { const q = new THREE.Bone(), up = UP(n), o = up ? J[up] : [0, 0, 0]; q.name = n; q.position.set(J[n][0] - o[0], J[n][1] - o[1], J[n][2] - o[2]); this.b[n] = q; if (up) this.b[up].add(q); } this.root.add(this.b.hips); this.hipY = J.hips[1]; this.hipZ = J.hips[2]; this.root.updateMatrixWorld(true);
    const m = new THREE.SkinnedMesh(K.geo, K.mat); this.root.add(m); m.bind(new THREE.Skeleton(BONES.map((n) => this.b[n]))); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.body = this.headMesh = m; this.hands = []; this.shoes = []; this.eyes = new THREE.Object3D(); // очі вже на самій фактурі
  }
  glove() {}
  /** Точки на шкурі напроти кістки: список [x, y від кістки, бік: -1 спереду, 1 ззаду] → [x, y, z, бік] відносно неї. */
  onSkin(bone, list) {
    const [ox, oy, oz] = D.models[this.kind].joints[bone], P = this.body.geometry.attributes.position; return list.map(([x, y, s]) => { let best = null; for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i) - ox - x, P.getY(i) - oy - y); if (d < 0.05 && (!best || P.getZ(i) * s > best[2] * s)) best = [x, y, P.getZ(i), s]; } if (best) best[2] -= oz; return best; }).filter(Boolean);
  }
  /** Знімає поправку висоти й нахилу, доки поза рахується від попереднього кадру. */
  free() { const h = this.b.hips; h.position.y -= this.dy; h.rotation.x -= this.dp; this.b.neck.rotation.x += this.dp; this.dy = this.dp = 0; }
  /** Найнижча й (для нахилу) її місце вздовж тіла серед точок опори: [y, z] для стоп і для кистей. */
  low() {
    const L = { f: [9, 0], h: [9, 0] }, R = this.root.matrixWorld.elements, s = R[0] * R[0] + R[2] * R[2]; this.root.updateWorldMatrix(false, true);
    for (const [n, x, y, z] of this.tips) { const e = this.b[n].matrixWorld.elements, l = L[n[0]], Y = (e[1] * x + e[5] * y + e[9] * z + e[13] - R[13]) / R[5]; if (Y < l[0]) { l[0] = Y; l[1] = ((e[0] * x + e[4] * y + e[8] * z + e[12] - R[12]) * R[8] + (e[2] * x + e[6] * y + e[10] * z + e[14] - R[14]) * R[10]) / s; } } return L;
  }
  /** Ставить найнижчу стопу чи кисть на землю: будова тіл різна, а рухи спільні. pull: чи тягти донизу, коли зависло; four: на чотирьох, тож рівняє нахил. */
  plant(pull = 0, four = false) {
    const h = this.b.hips; let L = this.low(); if (four) { this.dp = -Math.max(-0.5, Math.min(0.5, (L.h[0] - L.f[0]) / Math.max(0.35, L.f[1] - L.h[1]))); h.rotation.x += this.dp; this.b.neck.rotation.x -= this.dp; L = this.low(); }
    const lo = Math.min(L.f[0], L.h[0]); this.dy = lo < 0 ? -lo : -lo * pull; h.position.y += this.dy;
  }
}
/** Точки опори виду: носок, п'ята й кінчики пальців у координатах своїх кісток. */
function tips(kind, geo) {
  const J = D.models[kind].joints, P = geo.attributes.position, W = geo.attributes.skinWeight, I = geo.attributes.skinIndex, best = {}; for (let i = 0; i < P.count; i++) { let k = 0; for (let q = 1; q < 4; q++) if (W.getComponent(i, q) > W.getComponent(i, k)) k = q; const n = BONES[I.getComponent(i, k)], x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (!/foot|hand/.test(n)) continue; const o = J[n]; for (const [t, v] of n[0] === 'f' ? [['toe', -z - y], ['heel', z - y]] : [['tip', -y]]) { const q = `${n}.${t}`; if (!best[q] || v > best[q][0]) best[q] = [v, n, x - o[0], y - o[1], z - o[2]]; } }
  return Object.values(best).map((q) => q.slice(1));
}
const UP = (n) => (n === 'hips' ? null : { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' }[n] ?? { arm: 'chest', fore: `arm${n.at(-1)}`, hand: `fore${n.at(-1)}`, leg: 'hips', shin: `leg${n.at(-1)}`, foot: `shin${n.at(-1)}` }[n.slice(0, -1)]);
