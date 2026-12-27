import * as THREE from 'three';

/*
 * Простіші моделі для відстані. Кожна велика модель має до трьох спрощених рівнів, їх рахує lod.worker.js, доки не готові, малюється повна.
 * BANDS: [від якої відстані, на скільки метрів модель може відійти від справжньої]: це менше за точку екрана, тож зміни не видно.
 */
export const BANDS = [[13, 0.003], [32, 0.006], [80, 0.03]], SMALL = 90, SEEN = 400; // SMALL: менші моделі не чіпаємо; SEEN: річ зникає, коли до неї стільки її радіусів
/** k: у скільки разів далі відсунуто межі (налаштування, приціл, розмір екрана); shadow: як далеко падають тіні; stats для екрана швидкодії. */
export const lod = { k: 1, on: true, shadow: 60, ready: 0, waiting: 0 };
const LEVELS = new WeakMap(), JOBS = new Map(); let worker = null, serial = 0;
const size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

function pickGeometry(g, L) {
  const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, src = a.array, out = new src.constructor(L.pick.length * s); L.pick.forEach((v, i) => { for (let c = 0; c < s; c++) out[i * s + c] = src[v * s + c]; }); q.setAttribute(k, new THREE.BufferAttribute(out, s, a.normalized)); }
  q.setIndex(new THREE.BufferAttribute(L.pick.length > 65535 ? L.index : new Uint16Array(L.index), 1)); if (g.groups.length) for (const o of L.groups) q.addGroup(o.start, o.count, o.materialIndex);
  if (!g.boundingSphere) g.computeBoundingSphere(); q.boundingSphere = g.boundingSphere.clone(); q.boundingBox = g.boundingBox?.clone() ?? null; q.userData = { ...g.userData, simple: true }; return q;
}
function done({ data }) {
  const g = JOBS.get(data.id)?.deref(); JOBS.delete(data.id); lod.waiting = JOBS.size; if (!g) return; const list = [g]; let n = size(g);
  for (const L of data.levels ?? []) { const t = L.index.length / 3; if (t < n * 0.8 && t > 0) { list.push(pickGeometry(g, L)); n = t; } else list.push(list.at(-1)); } LEVELS.set(g, list); lod.ready++;
}
/** Рівні моделі: [повна, 1, 2, 3] або null, доки вони рахуються. */
export function levels(g) {
  const have = LEVELS.get(g); if (have !== undefined) return have; const A = g.attributes;
  if (typeof Worker === 'undefined' || size(g) < SMALL || g.userData.simple || !A.normal || !A.position || Object.values(A).some((a) => a.isInterleavedBufferAttribute)) { LEVELS.set(g, [g, g, g, g]); return LEVELS.get(g); }
  worker ??= Object.assign(new Worker(new URL('./lod.worker.js', import.meta.url), { type: 'module' }), { onmessage: done, onerror: (e) => console.warn('Спрощення моделей не працює', e.message) });
  LEVELS.set(g, null); const id = ++serial, pos = new Float32Array(A.position.array), nor = new Float32Array(A.normal.array), skin = !!A.uv && !!g.userData.seams, col = A.color ? Float32Array.from({ length: pos.length }, (_, i) => A.color.array[Math.floor(i / 3) * A.color.itemSize + i % 3]) : null, index = g.index ? new Uint32Array(g.index.array) : null; JOBS.set(id, new WeakRef(g)); lod.waiting = JOBS.size;
  worker.postMessage({ id, pos, nor, col, seams: skin, index, groups: g.groups.map((o) => ({ ...o })), errors: BANDS.map(([, e]) => e) }, [pos.buffer, nor.buffer, ...(col ? [col.buffer] : []), ...(index ? [index.buffer] : [])]); return null;
}
/** Який рівень потрібен на відстані d. */
export const levelAt = (d) => { if (!lod.on) return 0; let k = 0; while (k < BANDS.length && d >= BANDS[k][0] * lod.k) k++; return k; };
/** Те саме, але з запасом: на самій межі рівень не блимає туди й назад. */
export const steady = (d, now) => { const k = levelAt(d); return now === undefined || k >= now ? k : levelAt(d * 1.12) < now ? k : now; };

/** Ставить усім моделям під root рівень k. own: пропустити моделі, якими керує хтось інший. */
export function setLevel(root, k, own = null) {
  if (root.userData.lod === k) return; let whole = true;
  root.traverse((q) => { if (!q.isMesh || q.isInstancedMesh || own?.(q)) return; const u = q.userData; if (q.geometry !== u.lodNow) u.lodFull = q.geometry; if (k === 0) { q.geometry = u.lodNow = u.lodFull; return; } const l = levels(u.lodFull); if (l) q.geometry = u.lodNow = l[k]; else whole = false; }); // модель могли підмінити, як-от кисть рукавичкою
  root.userData.lod = whole ? k : -1;
}

const V = new THREE.Vector3(), HOLE = -1; let budget = 0;
/** Скільки наборів однакових речей можна перекласти за кадр. */
export const allow = (n) => { budget = n; };
/**
 * Однакові речі ділянки (InstancedMesh). Кожна малюється рівнем за власною відстанню, зовсім дрібна вдалині не малюється.
 * im лишається повною моделлю, поруч за потреби з'являються ще до трьох таких самих із простішими.
 */
export class Crowd {
  constructor(im) {
    this.im = im; im.crowd = this; const n = (this.n = im.count); this.all = im.instanceMatrix.array.slice(); this.tints = im.instanceColor?.array.slice() ?? null; this.live = new Uint8Array(n).fill(1); this.cast = im.castShadow; this.sets = [im]; this.from = new THREE.Vector3(Infinity, 0, 0); this.safe = 0; this.k = 0;
    if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere(); const s = im.geometry.boundingSphere; this.R = s.center.length() + s.radius; this.r = new Float32Array(n); for (let i = 0; i < n; i++) { this.grow(i); }
  }
  /** Радіус речі i з її масштабом. */
  grow(i) { const e = this.all, o = i * 16; this.r[i] = this.R * Math.sqrt(Math.max(e[o] ** 2 + e[o + 1] ** 2 + e[o + 2] ** 2, e[o + 4] ** 2 + e[o + 5] ** 2 + e[o + 6] ** 2, e[o + 8] ** 2 + e[o + 9] ** 2 + e[o + 10] ** 2)); }
  /** Річ i зникла (m порожня) або стала на місце m. */
  set(i, m) { if (m) { m.toArray(this.all, i * 16); this.live[i] = 1; this.grow(i); } else this.live[i] = 0; this.ok = false; }
  level(k, geo) {
    let q = this.sets[k]; if (!q) { const im = this.im; q = this.sets[k] = new THREE.InstancedMesh(geo, im.material, this.n); q.boundingSphere = im.boundingSphere; q.receiveShadow = im.receiveShadow; q.renderOrder = im.renderOrder; q.frustumCulled = im.frustumCulled; q.matrixWorld.copy(im.matrixWorld); if (this.tints) q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 3), 3); im.parent.add(q); } return q;
  }
  step(cam) {
    if (this.k === lod.k && this.on === lod.on && this.far === lod.shadow && this.ok && this.from.distanceTo(cam) < this.safe) return; if (budget <= 0 && this.k) return;
    const { im, n, all, live, r } = this, L = levels(im.geometry), O = V.setFromMatrixPosition(im.matrixWorld), cx = cam.x - O.x, cy = cam.y - O.y, cz = cam.z - O.z, count = [0, 0, 0, 0], K = lod.k; let safe = 60; budget--;
    for (let i = 0; i < n; i++) {
      if (!live[i]) continue; const o = i * 16, d = Math.max(0, Math.hypot(all[o + 12] - cx, all[o + 13] - cy, all[o + 14] - cz) - r[i]), end = r[i] * SEEN * K, k = lod.on && d > end ? HOLE : levelAt(d); safe = Math.min(safe, Math.abs(d - end)); for (const [b] of BANDS) safe = Math.min(safe, Math.abs(d - b * K)); if (k === HOLE) continue;
      const g = L ? L[k] : im.geometry, s = L ? L.indexOf(g) : 0, q = s ? this.level(s, g) : im, c = count[s]++; q.instanceMatrix.array.set(all.subarray(o, o + 16), c * 16); if (this.tints) q.instanceColor.array.set(this.tints.subarray(i * 3, i * 3 + 3), c * 3);
    }
    this.sets.forEach((q, s) => { if (!q) return; q.count = count[s]; q.visible = count[s] > 0; q.castShadow = this.cast && (s === 0 || BANDS[s - 1][0] * K < lod.shadow * 1.5); q.instanceMatrix.needsUpdate = true; if (this.tints) q.instanceColor.needsUpdate = true; });
    this.from.copy(cam); this.safe = Math.max(2.5, safe); this.k = K; this.on = lod.on; this.far = lod.shadow; this.ok = !!L;
  }
}
