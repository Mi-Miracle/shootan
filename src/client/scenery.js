import { WINDOWS } from '../sim/config.js';
import { SWING } from '../sim/doors.js';
import { snowy } from './season.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash2, noise2 } from '../sim/rng.js';
import { PANEL, PICKET, SECTION } from '../sim/worldgen.js';
import { P, ball, box, cyl, merge, mergeVertices, part, vertexMat } from './parts.js';
import { CROWN, WILD_PROPS } from './foods3d.js';
import { isFruit } from '../sim/wild.js';
import { PROPS, propMats } from './props3d.js';
import { FOLIAGE, detailTexture, leafMaterial, makeMaterials } from './textures.js';
import { ZONE_PROPS } from './zoneprops.js';
import { fallen, ruined } from './homeprops.js';
import './placeprops.js';
import './dens3d.js';
import './labs3d.js';
import './perimeter3d.js';
import './tunnels3d.js';
import './sunk3d.js';
import './railway3d.js';
import './yard3d.js';
import './faction3d.js';
import { PIT, mound } from '../sim/village.js';
import './village3d.js';
import './fittings3d.js';
import { fittings } from './fittings.js';
import './breach3d.js';
import { wreckGeo, wreckMats } from './vehicles3d.js';
import { Crowd } from './lod.js';
import { dress, palette } from './dress.js';

let DETAIL = null;
/** Земля з дрібною фактурою. paint: код, що домальовує поверхню (дороги великої мапи). */
export function groundMaterial(map, { uniforms = {}, head = '', paint = '' } = {}) {
  const m = new THREE.MeshLambertMaterial(map ? { map } : { vertexColors: true }), detail = DETAIL ??= { value: detailTexture() }, F = map ? ['.31', '.047', '1.37'] : ['.3125', '.046875', '1.3671875'], chunkMap = map ? '#include <map_fragment>' : '#include <color_fragment>'; // велика мапа: частоти, що збігаються на межі ділянок
  m.onBeforeCompile = (s) => {
    s.uniforms.detail = detail; Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D detail;' + head)
      .replace(chunkMap, `${chunkMap}\n${paint}\nfloat dt1 = texture2D(detail, vW.xz * ${F[0]}).r, dt2 = texture2D(detail, vW.xz * ${F[1]}).r;\ndiffuseColor.rgb *= .62 + .42 * dt1 + .34 * dt2;
        float nearK = exp(-length(vViewPosition) * .035), dt3 = texture2D(detail, vW.xz * ${F[2]}).r; vec2 gB = nearK * (vec2(texture2D(detail, (vW.xz + vec2(.05, 0.)) * ${F[0]}).r - texture2D(detail, (vW.xz - vec2(.05, 0.)) * ${F[0]}).r, texture2D(detail, (vW.xz + vec2(0., .05)) * ${F[0]}).r - texture2D(detail, (vW.xz - vec2(0., .05)) * ${F[0]}).r) * .5
          + vec2(texture2D(detail, (vW.xz + vec2(.012, 0.)) * ${F[2]}).r - texture2D(detail, (vW.xz - vec2(.012, 0.)) * ${F[2]}).r, texture2D(detail, (vW.xz + vec2(0., .012)) * ${F[2]}).r - texture2D(detail, (vW.xz - vec2(0., .012)) * ${F[2]}).r) * .3); float grn = step(diffuseColor.r, diffuseColor.g * 1.02);
        diffuseColor.rgb *= 1. + (dt3 - .5) * .5 * nearK; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.03, .78), smoothstep(.5, .75, dt2) * .55 * grn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal - (viewMatrix * vec4(gB.x, 0., gB.y, 0.)).xyz);`);
  };
  return snowy(m, { ground: true });
}
let MATS = null; const materials = () => { if (!MATS) { MATS = makeMaterials(); for (const m of [MATS.roofR, MATS.roofG, MATS.roofB]) m.side = THREE.DoubleSide; } return MATS; };
/** Накопичує трикутники однієї поверхні без проміжних геометрій: у місті на ділянку припадають тисячі коробок. */
const WHITE = [255, 255, 255];
class Faces {
  constructor(tile, ox, oz) { this.t = tile; this.ox = ox; this.oz = oz; this.y0 = 0; this.p = []; this.n = []; this.u = []; this.c = []; this.b = []; this.tint = WHITE; this.low = -1e4; }
  /** tint: відтінок 0..255, low: де земля під стіною (для бруду внизу), u і v: власна розгортка. */
  tri(x, y, z, nx, ny, nz, u, v) { this.c.push(...this.tint); this.b.push(this.low); const t = this.t, Y = y - this.y0, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); this.p.push(x - this.ox, y, z - this.oz); this.n.push(nx, ny, nz); if (u !== undefined) this.u.push(u, v); else if (ay > ax && ay > az) this.u.push(x / t, z / t); else if (ax > az) this.u.push(z / t, Y / t); else this.u.push(x / t, Y / t); }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['base', this.b, 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c), 3, true)); return g; }
}
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// Кути грані f у порядку двох трикутників: номери вздовж x, y, z
const CORNERS = [[[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 1], [1, 0, 0], [1, 1, 0]], [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 0], [0, 0, 1], [0, 1, 1]], [[0, 1, 0], [0, 1, 1], [1, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 1], [0, 0, 0], [1, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], [[0, 1, 1], [0, 0, 1], [1, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]], [[1, 1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]]];

const RIM = 0.003;
function* buildingMeshes(map, group, lods) {
  const mats = materials(), buckets = new Map(), CH = map.zone ? 128 : 170, ox = map.ox ?? 0, oz = map.oz ?? 0; let own = null, level = 0; // own: лише для цієї будівлі, видно зблизька; level: від якої висоти рахувати малюнок стін
  const bucket = (mat, x, z) => { const to = own ?? buckets, k = own ? mat : `${mat}|${Math.floor((x + 500) / CH)}|${Math.floor((z + 500) / CH)}`; let f = to.get(k); if (!f) to.set(k, f = new Faces(mats[mat].userData.tile, ox, oz)); f.y0 = level; f.tint = tints[mat] ?? WHITE; f.low = low; return f; }, small = new Map(), fineBucket = (mat, x, z) => { const k = `${Math.floor((x + 500) / CH)}|${Math.floor((z + 500) / CH)}`; if (!small.has(k)) small.set(k, new Map()); const m = small.get(k); let f = m.get(mat); if (!f) m.set(mat, f = new Faces(mats[mat].userData.tile, ox, oz)); f.y0 = level; return f; }; let tints = {}, low = -1e4;
  const WALLS = ['freshW', 'freshG', 'plasterW', 'plasterY', 'plasterB', 'brick', 'wood', 'panel', 'tileW', 'tileB'], X = [0, 0], Y = [0, 0], Z = [0, 0];
  for (const b of map.buildings) {
    if (b.fence && !b.boxes.some((o) => o.mat !== 'hidden')) continue;
    level = b.slim ? b.y + 0.1 : 0; const I = b.inside, paper = b.paper ?? (I && (['house', 'bighouse'].includes(b.type) ? ['paperA', 'paperB', 'paperC', 'paperD'][Math.floor(hash2(b.x, b.z, 3) * 4)] : b.type === 'shop' ? 'plasterW' : null)), mine = new Map(), dark = b.slim ? new Faces(1, ox, oz) : null;
    tints = palette(b); const ground = b.y;
    const plates = new Map(); for (const o of b.boxes) if (o.maxY - o.minY < 0.4 && o.maxX - o.minX > 1 && o.maxZ - o.minZ > 1) for (const y of new Set([o.minY, o.maxY].map((v) => Math.round(v * 20)))) { const l = plates.get(y); if (l) l.push(o); else plates.set(y, [o]); }
    const covered = (o, y) => [-1, 0, 1].some((d) => plates.get(Math.round(y * 20) + d)?.some((p) => p !== o && y > p.minY - 0.01 && y < p.maxY + 0.01 && p.minX < o.minX + 0.01 && p.maxX > o.maxX - 0.01 && p.minZ < o.minZ + 0.01 && p.maxZ > o.maxZ - 0.01));
    const rows = new Map(); for (const o of b.boxes) if (o.mat !== 'hidden') for (let r = Math.floor(o.minY / 3); r <= Math.floor(o.maxY / 3); r++) { const l = rows.get(r); if (l) l.push(o); else rows.set(r, [o]); }
    /** Чи торець стіни в точці впирається в інший шматок. */
    const butts = (o, x, y, z) => !!rows.get(Math.floor(y / 3))?.some((q) => q !== o && x > q.minX - 0.01 && x < q.maxX + 0.01 && y > q.minY && y < q.maxY && z > q.minZ - 0.01 && z < q.maxZ + 0.01);
    for (const o of b.boxes) {
      if (o.mat === 'hidden') continue; own = o.inner ? mine : null;
      const wall = paper && !o.ghost && !o.inner && o.minY < b.y + (b.h ?? 99) - 0.75 && WALLS.includes(o.mat), base = I && !o.inner && o.maxY < b.y + 0.2, cx = (o.minX + o.maxX) / 2, cz = (o.minZ + o.maxZ) / 2; X[0] = o.minX; X[1] = o.maxX; Y[0] = o.minY; Y[1] = o.maxY; Z[0] = o.minZ; Z[1] = o.maxZ; const tall = Y[1] - Y[0] > 0.4, tx = tall && X[1] - X[0] < 0.35, tz = tall && !tx && Z[1] - Z[0] < 0.35; // стіна: торці, що впираються в іншу, на волосину вужчі, інакше в стику двох шматків миготить світла риска
      for (let f = 0; f < 6; f++) { // усередині шпалери, зовні фасад, знизу цоколь
        const [nx, ny, nz] = SIDES[f]; let mat = o.mat; if (o.inner && ny && covered(o, Y[ny > 0 ? 1 : 0])) continue; // торець, що впирається в перекриття, не видно; край над сходами й між маршами видно
        if (base) mat = f === 2 ? o.mat : 'concrete'; else if (wall) { const x = nx ? X[nx > 0 ? 1 : 0] : cx, z = nz ? Z[nz > 0 ? 1 : 0] : cz; if (x > I.minX + 0.01 && x < I.maxX - 0.01 && z > I.minZ + 0.01 && z < I.maxZ - 0.01) mat = paper; }
        low = o.inner || mat === paper || b.deep || b.den ? -1e4 : ground; const to = bucket(mat, b.x, b.z), rim = (tx && nz) || (tz && nx) ? butts(o, nx ? X[nx > 0 ? 1 : 0] : cx, (Y[0] + Y[1]) / 2, nz ? Z[nz > 0 ? 1 : 0] : cz) : ny !== 0, ex = tx && !nx && rim ? RIM : 0, ez = tz && !nz && rim ? RIM : 0; for (const [i, j, k] of CORNERS[f]) to.tri(X[i] + (i ? -ex : ex), Y[j], Z[k] + (k ? -ez : ez), nx, ny, nz);
      }
    }
    own = null; low = -1e4; dress(b, (mat, fine) => (fine ? fineBucket : bucket)(mat, b.x, b.z), tints);
    if (mine.size) { // зблизька справжні кімнати, здалеку темні вікна
      const near = []; for (const [mat, f] of mine) { const m = new THREE.Mesh(f.geometry(), mats[mat]); m.receiveShadow = true; group.add(m); near.push(m); }
      for (const p of b.gaps ? [...b.panes, ...b.gaps] : b.panes) { const c = Math.cos(p.rot) * p.w / 2, s = -Math.sin(p.rot) * p.w / 2, h = p.h / 2, nx = Math.sin(p.rot), nz = Math.cos(p.rot); for (const k of [1, -1]) for (const [u, v] of k > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[1, -1], [-1, -1], [-1, 1], [1, -1], [-1, 1], [1, 1]]) dark.tri(p.x + c * u, p.y + h * v, p.z + s * u, nx * k, 0, nz * k); }
      const far = dark.p.length ? [new THREE.Mesh(dark.geometry(), mats.glass)] : []; if (far.length) group.add(...far); lods.push({ x: b.x, z: b.z, r: Math.max(b.w ?? 10, b.d ?? 10) / 2, near, far, cut: 125, max: 9e9 });
    }
    if (b.boxes.length > 250) yield;
  }
  yield; let n = 0;
  for (const [k, f] of buckets) { const mesh = new THREE.Mesh(f.geometry(), mats[k.split('|')[0]]); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); if (f.p.length > 40000 || ++n % 4 === 0) yield; }
  for (const [k, set] of small) { const [i, j] = k.split('|').map(Number), near = []; for (const [mat, f] of set) { const m = new THREE.Mesh(f.geometry(), mats[mat]); m.receiveShadow = true; group.add(m); near.push(m); } lods.push({ x: (i + 0.5) * CH - 500, z: (j + 0.5) * CH - 500, r: CH * 0.7, near, far: [], cut: 95, max: 9e9 }); yield; }
}

function jitter(g, amount, seed) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 53) * 31 + Math.round(y * 53) * 17, j = Math.round(z * 53);
    p.setXYZ(i, x + (hash2(k, j, seed) - 0.5) * amount, y + (hash2(k, j, seed + 1) - 0.5) * amount * 0.6, z + (hash2(k, j, seed + 2) - 0.5) * amount);
  }
  g.computeVertexNormals(); return g;
}
function shade(g, y0, y1, lo) { // темніше знизу
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) { const k = lo + (1 - lo) * Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g;
}

// ---------- дерева з гілок-карток ----------
/** Картка з гілкою. Нормалі дивляться від центру крони, тож світло лягає м'яко. */
function cards(list, center, [r0, g0, b0] = [1, 1, 1]) {
  const pos = [], nor = [], uv = [], col = [], idx = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  for (const c of list) {
    const base = pos.length / 3; q.setFromEuler(e.set(c.rx ?? 0, c.ry ?? 0, c.rz ?? 0, 'YXZ')); const seg = c.bend ? 2 : 1;
    for (let i = 0; i <= seg; i++) for (const t of [-0.5, 0.5]) {
      const u = i / seg; v.set((c.root ? u : u - 0.5) * c.w, (c.bend ?? 0) * -u * u * c.w, t * c.h).applyQuaternion(q).add(c.p); pos.push(v.x, v.y, v.z); uv.push(u, t + 0.5);
      v.sub(center).multiplyScalar(1); v.y = v.y * 0.6 + 0.5; v.normalize(); nor.push(v.x, v.y, v.z); const k = c.k ?? 1; col.push(r0 * k, g0 * k, b0 * k);
    }
    for (let i = 0; i < seg; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), R = (i, s) => hash2(i, s, 71);
const pineCrown = (tiers, per, wide) => cards(Array.from({ length: tiers }, (_, t) => Array.from({ length: per }, (_, i) => {
  const f = t / (tiers - 1), y = 2.5 + f * 5.3, L = (1 - f) ** 0.8 * 2.35 + 0.5, a = i / per * Math.PI * 2 + t * 2.4 + R(t * 9 + i, 1) * 0.5;
  return { p: V(0, y + (R(t * 9 + i, 2) - 0.5) * 0.4, 0), root: true, w: L * (0.85 + R(i, t) * 0.3), h: L * 0.85 * wide, ry: a, rz: 0.12 + f * 0.55 - R(i, t + 3) * 0.2, rx: (R(i, t + 5) - 0.5) * 0.9, bend: 0.26 * (1 - f), k: 0.62 + f * 0.38 + (R(i, t + 8) - 0.5) * 0.15 };
})).flat(), V(0, 4, 0));
const blob = (n, size, blobs, center, s) => cards(Array.from({ length: n }, (_, i) => { const [x, y, z, r] = blobs[i % blobs.length], a = R(i, s) * 6.283, u = R(i, s + 1) * 2 - 1, q = Math.sqrt(1 - u * u), d = r * (0.45 + R(i, s + 2) * 0.5); return { p: V(x + Math.cos(a) * q * d, y + u * d * 0.85, z + Math.sin(a) * q * d), w: size * (0.8 + R(i, s + 3) * 0.5), h: size * (0.8 + R(i, s + 4) * 0.5), ry: R(i, s + 5) * 6.28, rx: (R(i, s + 6) - 0.5) * 2.6, rz: (R(i, s + 7) - 0.5) * 1.6, k: 0.66 + 0.4 * (u * 0.5 + 0.5) }; }), center);
const limb = (a, b2, r0, r1, c, n = 6) => { const A = V(...a), B = V(...b2), d = B.clone().sub(A), l = d.length(), g = part(cyl(r1, r0, l, n), c); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, (a[2] + b2[2]) / 2); return g; };
const BIRCH = [[0, 5.7, 0, 1.7], [1.1, 4.8, 0.4, 1.3], [-1.0, 4.6, 0.7, 1.25], [0.1, 4.5, -1.15, 1.3], [0.2, 7.0, 0.1, 1.15]], BUSH = [[0, 0.5, 0, 0.75], [0.5, 0.4, 0.2, 0.5], [-0.45, 0.38, 0.2, 0.5]];
const barkMat = () => { const m = vertexMat(); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+1.), f.x), f.y); }').replace('#include <color_fragment>', '#include <color_fragment>\nfloat an = atan(vO.z, vO.x); if (vColor.r > .5) { float s = smoothstep(.66, .74, vn(vec2(an * 2.2, vO.y * 13.))); diffuseColor.rgb *= mix(1., .16, s) * (.85 + .2 * vn(vec2(an * 5., vO.y * 3.))); } else diffuseColor.rgb *= .45 + .95 * vn(vec2(an * 9., vO.y * 2.6)) * (.6 + .7 * vn(vec2(an * 20., vO.y * 9.)));'); }; return m; };
const PLANTS = {
  pine: { near: () => [merge([part(cyl(0.05, 0.25, 8.4, 9), '#6a4a34', 0, 4.0, 0), ...[0, 1, 2, 3].map((i) => limb([0, 0.25, 0], [Math.cos(i * 1.7) * 0.42, -0.12, Math.sin(i * 1.7) * 0.42], 0.09, 0.04, '#5c402d'))]), pineCrown(13, 6, 1)], far: () => [part(cyl(0.05, 0.25, 8.4, 5), '#6a4a34', 0, 4.0, 0), pineCrown(7, 4, 1.5)] },
  birch: { near: () => [merge([part(cyl(0.05, 0.17, 6.6, 9), '#d8d4c8', 0, 3.2, 0), ...BIRCH.slice(1, 4).map(([x, y, z]) => limb([0, y - 1.7, 0], [x * 0.9, y, z * 0.9], 0.06, 0.02, '#cfcabd')), ...[0, 1, 2].map((i) => limb([0, 0.2, 0], [Math.cos(i * 2.1) * 0.32, -0.12, Math.sin(i * 2.1) * 0.32], 0.08, 0.04, '#8b877c'))]), blob(66, 1.25, BIRCH, V(0, 5, 0), 3)], far: () => [part(cyl(0.05, 0.17, 6.6, 5), '#d8d4c8', 0, 3.2, 0), blob(20, 2.2, BIRCH, V(0, 5, 0), 3)] },
  orchard: { near: () => [merge([limb([0, -0.2, 0], [0.05, 1.5, 0], 0.17, 0.11, '#6b5a48', 9), ...CROWN.map(([x, y, z]) => limb([0.04, 1.35, 0], [x * 0.85, y, z * 0.85], 0.08, 0.025, '#6b5a48')), ...[0, 1, 2].map((i) => limb([0, 0.15, 0], [Math.cos(i * 2.1) * 0.3, -0.12, Math.sin(i * 2.1) * 0.3], 0.08, 0.04, '#5a4a3a'))]), blob(90, 0.92, CROWN, V(0, 2.3, 0), 21)], far: () => [part(cyl(0.09, 0.16, 1.9, 5), '#6b5a48', 0, 0.8, 0), blob(16, 1.7, CROWN, V(0, 2.3, 0), 21)] },
  bush: { near: () => [null, blob(17, 0.95, BUSH, V(0, 0.2, 0), 9)], far: () => [null, blob(6, 1.4, BUSH, V(0, 0.2, 0), 9)] },
  rock: { near: () => [shade(jitter(mergeVertices(part(ball(1, 3), '#8a877f', 0, 0.1, 0, 0, 0, 0, 1, 0.72, 0.9)), 0.16, 60), -0.6, 0.6, 0.55), null] },
};

const ever = (m, on) => { m.userData.evergreen = on; return m; }; // хвоя восени не жовкне
let GREEN = null; // матеріали й моделі рослин спільні для всіх ділянок
const greenery = () => GREEN ??= { leaf: Object.fromEntries(['pine', 'birch', 'bush', 'red', 'orchard'].map((k) => [k, k === 'red' ? null : ever(leafMaterial(FOLIAGE[k === 'orchard' ? 'bush' : k]()), k === 'pine')])), bark: snowy(barkMat()), stone: snowy(vertexMat({ flatShading: true })), geo: {} };
export const plantGeo = (kind) => { const G = greenery(), k = kind === 'red' ? 'pine' : kind; if (kind === 'red') G.leaf.red ??= ever(leafMaterial(FOLIAGE.red()), true); return G.geo[k] ??= { near: PLANTS[k].near(), far: PLANTS[k].far?.() }; };
plantGeo.kit = greenery;
/** far: картки дерев для великої мапи (kind → { geo, mat }). */
function* plants(map, group, lods, note, cardsOf = null) {
  const G = greenery(), { bark, stone, leaf } = G, CH = map.zone ? 64 : 80, ox = map.ox ?? 0, oz = map.oz ?? 0;
  const sets = { pine: [], birch: [], red: [], bush: map.bushes, rock: map.stones?.length ? [...map.rocks, ...map.stones] : map.rocks, orchard: map.props.filter((p) => isFruit(p.type)) };
  for (const t of map.trees) sets[t.type].push(t);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), col = new THREE.Color(), at = V(0, 0, 0), sc = V(1, 1, 1);
  for (const [kind, list] of Object.entries(sets)) {
    if (!list.length) continue; const { near, far } = plantGeo(kind), chunks = new Map(), card = cardsOf?.[kind];
    for (const o of list) { const k = `${Math.floor(o.x / CH)}|${Math.floor(o.z / CH)}`; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(o); }
    for (const [key, c] of chunks) {
      const make = (geo, mat, leafy, near) => {
        if (!geo) return null; const im = new THREE.InstancedMesh(geo, mat, c.length);
        c.forEach((o, i) => {
          m4.compose(at.set(o.x - ox, o.y - (kind === 'rock' ? 0.05 : 0.12), o.z - oz), q.setFromAxisAngle(up, o.rot), sc.set(o.s, o.s * (o.k ?? 0.9 + hash2(i, 3, 1) * 0.25), o.s)); im.setMatrixAt(i, m4); note(o.brk, im, i, m4, near);
          im.setColorAt(i, leafy ? col.setRGB(0.86 + hash2(i, 7, 2) * 0.32, 0.88 + hash2(i, 5, 2) * 0.2, 0.8 + hash2(i, 9, 2) * 0.25) : col.setScalar(0.85 + hash2(i, 5, 2) * 0.2));
        });
        im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; group.add(im); return im;
      };
      const [kx, kz] = key.split('|').map(Number), N = [make(near[0], kind === 'rock' ? stone : bark, false, true), make(near[1], leaf[kind], true, true)].filter(Boolean), F = far ? [make(far[0], bark), make(far[1], leaf[kind], true)].filter(Boolean) : null, C = card ? [make(card.geo, card.mat, true)] : null;
      for (const f of [...F ?? [], ...C ?? []]) f.castShadow = false;
      if (F) lods.push({ x: (kx + 0.5) * CH, z: (kz + 0.5) * CH, near: N, far: F, cut: map.zone ? 48 : 95, max: kind === 'bush' ? (map.zone ? 170 : 230) : C ? 150 : 9e9, card: C });
      else if (map.zone) lods.push({ x: (kx + 0.5) * CH, z: (kz + 0.5) * CH, near: N, far: [], cut: 330, max: 9e9, crowds: N.map((im) => new Crowd(im)) });
    }
    yield;
  }
}

const H4 = Math.PI / 4, GEOS = {}; let GLASSY = null, RUSTY = null, WIRE = null;
const glassMats = () => GLASSY ??= propMats.map((m, i) => { if (i !== 3) return m; const g = m.clone(); g.side = THREE.DoubleSide; g.opacity = 0.34; g.depthWrite = false; return g; });
const TALL = /^(ice(?!shard|post|bird)|cellarhill|roofsign|dugadeck|dugawalk|dugafoot|crane|ship|heli|container|watertower|tank|pipeline|berm|zemlyanka|pohrib|oldwell|heathatch|ruinbits|truck|buswreck|btr|bigpipe|seabox|labhut|haltshed|fflag|haltsign|tunhut|nppump|npplid|nppcrane|howler|steelgate|gatesign|pillbox|watergrate|walllamp|wallpost|hazard|floodmast|flagpole|geodome|labcabin|radiomast|armytent|streetlamp|satdish)/;
const quiet = new Set(['rebar', 'logseat', 'radio', 'helm', 'guitar', 'capsule', 'cement', 'papers', 'books', 'rubble', 'debris', 'boards', 'bottles', 'toys', 'gasmasks', 'carpet', 'poster', 'board', 'noticeboard', 'ivy', 'mural', 'picture', 'doorfall', 'mattress', 'rug', 'curtain', 'lamp', 'table', 'chair', 'shelf', 'bed', 'stove', 'fridge', 'sofa', 'tv', 'counter', 'locker', 'wardrobe', 'pane', 'shards', 'picture', 'radiator', 'bulb', 'bar', 'sill', 'flowers', 'mushrooms', 'pebbles', 'step', 'mailbox', 'winframe', 'sash', 'sashbare', 'winbox', 'doorcase']);
const D = '#6d4c30', D2 = '#5a3d26';
const CREAM = '#c9c5b6', HANDLE = '#8d8a80';
/* Стулка вікна: завіси на x = 0, тягнеться до x = w, низ на y = 0. */
const sash = (w, h, glass) => { w = +w; h = +h; const f = 0.052, d = 0.044; return merge([...[f / 2, w - f / 2].map((x) => P('wood', box(f, h, d), CREAM, [x, h / 2, 0])), ...[f / 2, h - f / 2].map((y) => P('wood', box(w - f * 2, f, d), CREAM, [w / 2, y, 0])), P('wood', box(w - f * 2, 0.03, 0.03), CREAM, [w / 2, h * 0.7, 0]), ...(w > 1.1 ? [P('wood', box(0.03, h - f * 2, 0.03), CREAM, [w / 2, h / 2, 0])] : []),
  ...[0.16, 0.84].map((k) => P('metal', cyl(0.009, 0.009, 0.09, 8), HANDLE, [0.004, h * k, d / 2])), ...[-1, 1].flatMap((s) => [P('metal', box(0.022, 0.07, 0.008), HANDLE, [w - f / 2, h * 0.45, s * (d / 2 + 0.004)]), P('metal', box(0.075, 0.014, 0.012), HANDLE, [w - f / 2 - 0.026, h * 0.45, s * (d / 2 + 0.02)])]), ...(glass ? [P('glass', box(w - f * 2, h - f * 2, 0.005), '#9fb6b8', [w / 2, h / 2, 0])] : [])]); };
const EXTRA = {
    sash: (w, h) => sash(w, h, true), sashbare: (w, h) => sash(w, h, false),
    // Коробка вікна: у ній ходять стулки, знадвору й зсередини відлив і підвіконня
    winbox: (w, h, t) => { w = +w; h = +h; t = +t; const f = 0.04; return merge([...[-1, 1].map((s) => P('wood', box(f, h, 0.1), CREAM, [s * (w / 2 - f / 2), 0, 0])), ...[-1, 1].map((s) => P('wood', box(w - f * 2, f, 0.1), CREAM, [0, s * (h / 2 - f / 2), 0])), P('matte', box(w + 0.02, 0.022, t + 0.1), '#a9a79c', [0, -h / 2 + 0.006, 0])]); },
    // Дверна лутка: одвірки, верх і поріг у товщі стіни, наличник з обох боків
    doorcase: (w, h, t, inner) => { w = +w; h = +h; t = +t; const f = 0.045, d = t + 0.024, c = inner === '1' ? '#b9b3a0' : '#6a5642', a = 0.075; return merge([...[-1, 1].map((s) => P('wood', box(f, h, d), c, [s * (w / 2 - f / 2), h / 2, 0])), P('wood', box(w - f * 2, f, d), c, [0, h - f / 2, 0]), P('wood', box(w - f * 2, 0.014, Math.min(d, 0.16)), D2, [0, 0.004, 0]),
      ...[-1, 1].flatMap((z) => [...[-1, 1].map((s) => P('wood', box(a, h + a, 0.014), c, [s * (w / 2 + a / 2 - 0.004), (h + a) / 2, z * (t / 2 + 0.007)])), P('wood', box(w - 0.008, a, 0.014), c, [0, h + a / 2 - 0.004, z * (t / 2 + 0.007)])])]); },
    ruin: (type, seed) => ruined(type, +seed), fallen: (type, seed) => fallen(type, +(seed ?? 0)),
    doorleaf: () => merge([P('wood', box(1, 1, 0.045), D, [0.5, 0.5, 0]), ...[-1, 1].flatMap((s) => [P('wood', box(0.72, 0.32, 0.012), D2, [0.5, 0.74, s * 0.026]), P('wood', box(0.72, 0.36, 0.012), D2, [0.5, 0.27, s * 0.026]), P('metal', box(0.1, 0.012, 0.03), '#a9a08a', [0.9, 0.49, s * 0.05])])]),
    pane: () => merge([P('glass', box(1, 1, 0.006), '#9fb6b8')]), shards: () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.1, -0.5, 0, -0.5, 0.3, 0, 0.5, 0.5, 0, 0.0, 0.5, 0, 0.5, -0.1, 0, 0.5, -0.5, 0, 0.5, -0.25, 0, 0.2, -0.5, 0]), 3)); g.computeVertexNormals(); return merge([P('glass', g, '#9fb6b8')]); },
    picket: () => merge([P('wood', box(0.12, 1.15, 0.022), '#85694a', [0, 0.62, 0.03]), P('wood', new THREE.CylinderGeometry(0, 0.085, 0.09, 4).rotateY(H4).scale(1, 1, 0.19), '#85694a', [0, 1.24, 0.03]), ...[0.35, 0.95].map((y) => P('wood', box(0.19, 0.07, 0.035), '#6b5338', [0, y, 0]))]),
    post: () => merge([P('wood', box(0.1, 1.4, 0.1), '#5f4932', [0, 0.6, -0.05])]), cpost: () => merge([P('matte', box(0.24, 2.75, 0.24), '#8b8a83', [0, 1.3, 0]), P('metal', box(0.03, 0.45, 0.03), '#55504a', [0, 2.85, 0], [0.4, 0, 0])]),
    wreck: wreckGeo, cpanel: () => merge([P('matte', box(1, 1.24, 0.13), '#8f8e86', [0, 0.38, 0]), P('matte', box(1, 0.05, 0.17), '#7d7c75', [0, 0.98, 0]), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].flatMap((i) => [0, 1, 2].map((j) => P('matte', new THREE.ConeGeometry(0.155, 0.05, 4).rotateX(H4 * 2 * s), i + j & 1 ? '#96958d' : '#8a8981', [-0.375 + i * 0.25, 0.18 + j * 0.3, s * 0.085], [0, 0, 0], [0.8, 0.95, 1]))))]),
  };
/** Модель за назвою. Назва з двокрапкою має параметри: sign:ЯНІВ, stack:130:5. */
export const propGeo = (type) => { if (GEOS[type]) return GEOS[type]; const [name, ...a] = type.split(':'); return (GEOS[type] = (PROPS[name] ?? WILD_PROPS[name] ?? ZONE_PROPS[name] ?? EXTRA[name])(...a)); };
/** Меблі, стовпи, човни, двері, шибки, паркани: інстанси за ділянками, далекі не малюємо. */
function* details(map, group, lods, note, breakables) {
  const CH = map.zone ? 64 : 90, ROOM = 32, ox = map.ox ?? 0, oz = map.oz ?? 0, sets = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), one = V(1, 1, 1);
  // room: річ у кімнаті, її видно лише зблизька й на сусідніх поверхах
  const put = (type, x, y, z, rot, scale = one, brk, after = false, room = false, side = 0) => { const c = room ? ROOM : CH, k = `${Math.floor(x / c)}|${Math.floor(z / c)}|${type}|${room ? Math.floor(y / 6) : ''}`; if (!sets.has(k)) sets.set(k, []); const m = m4.compose(V(x - ox, y, z - oz), q.setFromAxisAngle(up, rot), scale).clone(); m.brk = brk; m.after = after; m.side = side; sets.get(k).push(m); return m; };
  for (const p of map.props) if (isFruit(p.type)) put(`fruits:${p.type}`, p.x, p.y, p.z, p.rot, V(p.s, p.s, p.s), `f${p.brk}`); else put(p.type, p.x, p.y, p.z, p.rot, one, p.brk);
  for (const w of map.wells) put('well', w.x, w.y, w.z, hash2(w.x, w.z, 1) * 6, one, w.brk);
  for (const b of map.buildings) {
    const I = b.slim && b.inside, room = (x, z) => !!I && x > I.minX && x < I.maxX && z > I.minZ && z < I.maxZ;
    for (const p of b.props) if (!p.far) put(breakables?.[p.brk]?.fixed ? breakables[p.brk].kind : p.type, p.x, p.y, p.z, p.rot, one, p.brk, false, !TALL.test(p.type) && room(p.x, p.z) && p.y < b.y + b.h - 0.9);
    for (const l of b.leaves) put('doorleaf', l.x, l.y, l.z, l.rot + (breakables?.[l.brk]?.shut ? SWING : 0), V(l.w, l.h, 1), l.brk, false, !!l.inner);
    for (const c of b.cases ?? []) put(`doorcase:${c.w.toFixed(3)}:${c.h.toFixed(3)}:${c.t.toFixed(2)}:${+c.inner}`, c.x, c.y, c.z, c.rot, one, undefined, false, c.inner && room(c.x, c.z));
    for (const p of b.panes) if (p.opens) { // дві стулки в коробці; вибите вікно лишає порожні рами й уламки
      const o = breakables?.[p.brk], w = (p.w / 2 - 0.043).toFixed(3), h = (p.h - 0.09).toFixed(3); put(`winbox:${p.w.toFixed(3)}:${p.h.toFixed(3)}:${b.slim ? '0.26' : '0.2'}`, p.x, p.y, p.z, p.rot);
      for (const s of [-1, 1]) { const [x, z, a] = sashAt(p, s, o?.open ? 1 : 0); if (p.whole) put(`sash:${w}:${h}`, x, p.y - p.h / 2 + 0.045, z, a, one, p.brk, false, false, s); const [X, Z, A] = sashAt(p, s, 0); put(`sashbare:${w}:${h}`, X, p.y - p.h / 2 + 0.045, Z, A, one, p.brk, p.whole); }
      put('shards', p.x, p.y, p.z, p.rot, V(p.w - 0.18, p.h - 0.19, 1), p.brk, p.whole);
    } else { if (p.whole) put('pane', p.x, p.y, p.z, p.rot, V(p.w, p.h, 1), p.brk); put('shards', p.x, p.y, p.z, p.rot, V(p.w, p.h, 1), p.brk, p.whole); if (p.nailed) put('winboards', p.x, p.y, p.z, p.rot, V(p.w, p.h, 1)); if (b.slim) put('winframe', p.x, p.y, p.z, p.rot, V(p.w, p.h, 1)); } // друге видно, коли шибку вибито
    if (b.fence) {
      const f = b.fence, L = Math.hypot(f.x1 - f.x0, f.z1 - f.z0), a = -Math.atan2(f.z1 - f.z0, f.x1 - f.x0), wood = f.mat === 'wood', step = wood ? PICKET : PANEL, n = Math.round(L / step), at = (t) => { const x = f.x0 + (f.x1 - f.x0) * t, z = f.z0 + (f.z1 - f.z0) * t; return [x, map.terrain.height(x, z), z]; };
      for (let i = 0; i <= n; i++) { const [x, y, z] = at(i / n), h = hash2(x, z, 4), part = f.parts[Math.min(f.parts.length - 1, Math.floor(i / (wood ? SECTION : 1)))]; if (!wood) { put('cpost', x, y, z, a, one, part.brk); continue; } if (h > 0.07) put('picket', x, y - 0.05, z, a + (h - 0.5) * 0.12, V(1, 0.94 + h * 0.1, 1), part.brk); if (i % 12 === 0) put('post', x, y, z, a); }
      if (!wood) for (const p of f.parts) put('cpanel', p.x, p.y, p.z, p.rot, V(p.len, f.h, 1), p.brk);
    }
  }
  yield; decor(map, put); yield;
  const glassSide = glassMats(), rust = RUSTY ??= wreckMats(), groups = new Map(); let made = 0;
  for (const [k, list] of sets) {
    const [cx, cz, type, level] = k.split('|'), room = level !== '', geo = propGeo(type), im = new THREE.InstancedMesh(geo, type === 'wreck' ? rust : /^(pane$|shards$|sash:)/.test(type) ? glassSide : propMats, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); list.forEach((m, i) => { if (m.brk !== undefined) note(m.brk, im, i, m, true, m.after, m.side); }); im.castShadow = !room && !quiet.has(type.split(':')[0]); im.receiveShadow = true; if (type === 'pane' || type.startsWith('sash:')) im.renderOrder = 1;
    const far = ['pole', 'tower', 'chimney', 'shopsign', 'pump', 'boat', 'hayroll', 'cpost', 'wreck', 'cpanel', 'wagon', 'wagonopen', 'obelisk', 'angel', 'dome', 'mound', 'signposts', 'barrier', 'dumpster', 'tvmast', 'gasrun', 'gasup', 'steamrun', 'steamup', 'acunit', 'dish', 'jersey', 'hedgehog', 'sandbags', 'boompost', 'solar', 'helimark'].includes(type) || /^(drying|rampart|fbanner|fflag):/.test(type) || /^(sign|ladder|mural|downpipe):/.test(type), tall = TALL.test(type), g = `${cx}|${cz}|${far}|${tall}|${level}`; if (!groups.has(g)) { const q2 = new THREE.Group(), crowds = (q2.userData.crowds = []); group.add(q2); groups.set(g, q2); const c = room ? ROOM : CH; lods.push({ x: (+cx + 0.5) * c, z: (+cz + 0.5) * c, near: [q2], far: [], crowds, cut: room ? 26 : far ? 420 : tall ? 900 : 120, max: 9e9, ...(room && { r: 20, y0: +level * 6 - 4, y1: +level * 6 + 10 }) }); } const q2 = groups.get(g); q2.add(im); q2.userData.crowds.push(new Crowd(im)); if (++made % 24 === 0) yield;
  }
  // Дроти між стовпами провисають
  const pts = []; for (const [a, b] of map.wires) for (const s of [-0.6, 0.6]) { const o = (p) => [p.x - ox + Math.sin(p.rot) * s + Math.cos(p.rot) * 0.1, p.y + 6.93, p.z - oz + Math.cos(p.rot) * s - Math.sin(p.rot) * 0.1], A = o(a), B = o(b); let last = A; for (let i = 1; i <= 10; i++) { const t = i / 10, c = A.map((v, k) => v + (B[k] - v) * t); c[1] -= Math.sin(t * Math.PI) * 0.5; pts.push(...last, ...c); last = c; } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); const wires = new THREE.LineSegments(wg, WIRE ??= new THREE.LineBasicMaterial({ color: '#1b1b1b' })); group.add(wires); const full = wg.attributes.position.array.slice();
  // Стовп упав: дроти від нього зникають
  return (broken) => { const a = wg.attributes.position.array; a.set(full); map.wires.forEach(([p, q], i) => { if (broken.has(p.brk) || broken.has(q.brk)) a.fill(0, i * 120, (i + 1) * 120); }); wg.attributes.position.needsUpdate = true; };
}

/** Дрібниці без колізій: наличники, ринви, картини, батареї, пеньки, гриби. */
function decor(map, put) {
  const T = map.terrain, home = ['house', 'bighouse', 'shop'];
  for (const b of map.buildings) for (const f of fittings(b)) put(f.type, f.x, f.y, f.z, f.rot, f.s ? V(...f.s) : undefined); // що висить на стінах: fittings.js
  for (const b of map.buildings) {
    if (b.slim && ['panel', 'hall'].includes(b.type)) { const I = b.inside; for (const p of b.panes) { const h = hash2(p.x * 3, p.z * 3 + p.y, 8); if (h > 0.16 || p.w > 2) continue; const nx = Math.sin(p.rot), nz = Math.cos(p.rot), s = p.x + nx < I.minX || p.x + nx > I.maxX || p.z + nz < I.minZ || p.z + nz > I.maxZ ? -1 : 1; if (Math.min(p.x - I.minX, I.maxX - p.x, p.z - I.minZ, I.maxZ - p.z) < -0.3) continue; put(h > 0.07 ? 'curtain' : 'ruin:curtain:0', p.x + nx * s * 0.2, p.y - 1.35, p.z + nz * s * 0.2, p.rot + (s < 0 ? Math.PI : 0)); } }
    const I = b.inside; if (!I) continue; const lived = home.includes(b.type), cx = (I.minX + I.maxX) / 2, cz = (I.minZ + I.maxZ) / 2, roof = b.boxes.find((o) => o.mat === 'ceil')?.minY ?? b.y + 2.8;
    if (lived || b.type === 'barracks') for (const p of b.panes) {
      // Напрям назовні від середини будинку
      const side = Math.abs(p.x - cx) / (I.maxX - I.minX) > Math.abs(p.z - cz) / (I.maxZ - I.minZ), nx = side ? Math.sign(p.x - cx) : 0, nz = side ? 0 : Math.sign(p.z - cz), rot = Math.atan2(nx, nz), rx = Math.cos(rot), rz = -Math.sin(rot);
      for (const [k, out] of [[1, 0.115], [-1, 0.115]]) {
        const X = p.x + nx * out * k, Z = p.z + nz * out * k, bar = (dx, dy, w, h, d) => put('bar', X + rx * dx, p.y + dy, Z + rz * dx, rot, V(w, h, d));
        bar(0, p.h / 2 + 0.05, p.w + 0.22, 0.1, 0.035); bar(-p.w / 2 - 0.05, 0, 0.1, p.h, 0.035); bar(p.w / 2 + 0.05, 0, 0.1, p.h, 0.035);
        put('sill', X, p.y - p.h / 2 - 0.02, Z, k > 0 ? rot : rot + Math.PI, V(p.w + 0.26, 1, 1));
      }
      if (!p.opens) { put('bar', p.x, p.y, p.z, rot, V(0.045, p.h, 0.04)); put('bar', p.x, p.y + p.h * 0.18, p.z, rot, V(p.w, 0.045, 0.04)); }
      const h = hash2(p.x * 3, p.z * 3, 8);
      if (lived && b.type !== 'shop' && p.w < 1.6) { for (const s of [-1, 1]) put('shutter', p.x + nx * 0.1 + rx * s * (p.w / 2 + 0.34), p.y, p.z + nz * 0.1 + rz * s * (p.w / 2 + 0.34), rot, V(1, p.h / 1.05, 1)); if (h > 0.55) put('flowers', p.x + nx * 0.1, p.y - p.h / 2 - 0.13, p.z + nz * 0.1, rot); }
      if (lived && p.y - b.y < 2.2) { const X = p.x - nx * 0.1, Z = p.z - nz * 0.1; if (!b.props.some((q) => Math.hypot(q.x - X, q.z - Z) < 0.95)) put('radiator', X, b.y + 0.1, Z, rot + Math.PI); }
    }
    if (lived) {
      for (const [x, z] of [[I.minX - 0.16, I.minZ - 0.16], [I.maxX + 0.16, I.maxZ + 0.16]]) { const y = T.height(x, z); put('pipe', x, y, z, 0, V(1, roof - y + 0.1, 1)); }
      put('bulb', cx, roof - 0.01, cz, 0);
      // Картини на вільних ділянках стін
      for (let i = 0; i < 9; i++) { const u = hash2(b.x + i, b.z, 5), s = i % 4, m = 0.8, x = s < 2 ? I.minX + m + u * (I.maxX - I.minX - m * 2) : s === 2 ? I.minX + 0.115 : I.maxX - 0.115, z = s > 1 ? I.minZ + m + u * (I.maxZ - I.minZ - m * 2) : s === 0 ? I.minZ + 0.115 : I.maxZ - 0.115; if (b.panes.some((p) => Math.hypot(p.x - x, p.z - z) < 1.25) || b.doors.some((d) => Math.hypot((d.ox + d.ix) / 2 - x, (d.oz + d.iz) / 2 - z) < 1.6)) continue; put('picture', x, b.y + 1.65, z, [0, Math.PI, Math.PI / 2, -Math.PI / 2][s]); if (i > 4) break; }
      b.doors.slice(0, 1).forEach((d) => { const l = Math.hypot(d.ox - d.ix, d.oz - d.iz) || 1, nx = (d.ox - d.ix) / l, nz = (d.oz - d.iz) / l, rot = Math.atan2(nx, nz), dx = Math.abs(nx) > 0.5 ? (nx > 0 ? I.maxX : I.minX) : d.ox, dz = Math.abs(nz) > 0.5 ? (nz > 0 ? I.maxZ : I.minZ) : d.oz; put('step', dx + nx * 0.06, b.y + 0.0, dz + nz * 0.06, rot); put('mailbox', dx + nx * 0.1 + Math.cos(rot) * 0.95, b.y, dz + nz * 0.1 - Math.sin(rot) * 0.95, rot); });
      if (hash2(b.x, b.z, 6) > 0.45) put('dish', I.maxX + 0.1, roof - 0.5, I.minZ + 0.9, Math.PI / 2);
    }
  }
  // Ліс: пеньки, колоди, гриби, каміння
  const tip = new THREE.Quaternion(); for (const [type, x, y, z, rot, lean, s] of map.litter ?? []) { const m = put(type, x, y, z, rot); m.compose(V(x - (map.ox ?? 0), y, z - (map.oz ?? 0)), tip.setFromEuler(new THREE.Euler(0, rot, lean, 'YXZ')), V(s, s, s)); } // справжні перешкоди: offroad.js
  map.trees.forEach((t, i) => { const h = hash2(t.x, t.z, 11), a = h * 40, x = t.x + Math.cos(a) * 1.7, z = t.z + Math.sin(a) * 1.7, type = h < 0.035 ? 'stump' : h < 0.06 ? 'log' : h < 0.17 ? null : h < 0.24 ? 'pebbles' : null; if (!type || (map.litter && type !== 'pebbles') || T.slope(x, z) > 0.35 || T.height(x, z) < 2 || map.isRoad(x, z) || map.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 11)) return; put(type, x, T.height(x, z), z, i); });
  for (const t of map.trees) if (t.wild) { const w = t.wild; put(`wild:${w.item}`, w.x, w.y, w.z, t.x * 9, undefined, w.key); } for (const b of map.bushes) if (b.berry) put(`berry:${b.berry.item}`, b.x, b.y - 0.12 * 0, b.z, b.rot, V(b.s, b.s, b.s), b.berry.key); // дари лісу: зникають, коли їх забрано
  for (const r of map.rocks) if (hash2(r.x, r.z, 3) > 0.5) { const x = r.x + r.s + 0.4, z = r.z; put('pebbles', x, T.height(x, z), z, r.rot); }
}

/** Трава лише навколо камери: клітинки світу завжди дають той самий кущик. */
/** Назад із повороту споруди. */
const turned = (q, x, z) => [[x, z], [-z, x], [-x, -z], [z, -x]][q % 4];
export class Grass {
  constructor(map, scene, time) {
    this.map = map; this.R = 44; this.step = 0.62; this.max = 14000; this.last = null; this.density = 1;
    const list = [0, 1.05, 2.1].map((a, i) => ({ p: V(0, 0.24, 0), w: 0.52, h: 0.52, rx: 0, ry: 0, a, i })), g = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], col = [], idx = [];
    for (const { a, i } of list) { const dx = Math.cos(a) * 0.36, dz = Math.sin(a) * 0.36, o = i * 4; pos.push(-dx, 0, -dz, dx, 0, dz, -dx + dz * 0.2, 0.5, -dz - dx * 0.2, dx + dz * 0.2, 0.5, dz - dx * 0.2); uv.push(0, 0, 1, 0, 0, 1, 1, 1); for (let k = 0; k < 4; k++) { nor.push(0, 1, 0); const c = k < 2 ? 0.8 : 1; col.push(c, c, c); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
    const m = leafMaterial(FOLIAGE.grass(), { sway: 0.22, time });
    this.mesh = new THREE.InstancedMesh(g, m, this.max); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh);
    this.terrain = map.terrain; this.edge = map.terrain.half - 2; this.far = (map.terrain.south ?? map.terrain.half) - 2;
  }
  update(x, z) {
    if (this.last && Math.hypot(x - this.last[0], z - this.last[1]) < 5) return;
    this.last = [x, z];
    const { step: st, R, terrain, map: M } = this, a = this.mesh.instanceMatrix.array, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    const houses = M.buildings.filter((b) => b.inside && Math.hypot(b.x - x, b.z - z) < R + Math.max(14, b.w ?? 0, b.d ?? 0)).flatMap((b) => (b.den ? terrain.denAt(b.x, b.z)?.open ?? [] : b.apron ? [b.apron, ...(b.mound ? [] : [b.inside])] : [b.inside])), hills = M.buildings.filter((b) => b.mound && Math.hypot(b.x - x, b.z - z) < R + 20);
    let n = 0; const max = this.max * this.density, k = Math.ceil(R / st), cx = Math.round(x / st), cz = Math.round(z / st);
    for (let i = -k; i <= k && n < max; i++) for (let j = -k; j <= k && n < max; j++) {
      const gx = cx + i, gz = cz + j, h = hash2(gx, gz, 1), d = Math.hypot(i, j) * st;
      if (d > R || h > (1 - d / R * 0.75) * this.density * 1.15) continue;
      const wx = (gx + hash2(gx, gz, 2) - 0.5) * st, wz = (gz + hash2(gx, gz, 3) - 0.5) * st;
      if (Math.abs(wx) > this.edge || wz < -this.edge || wz > this.far || M.isRoad(wx, wz) || noise2(wx / 7, wz / 7, 4) < 0.24) continue;
      if (this.beds?.some((b) => { const dx = wx - b.x, dz = wz - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw); return Math.abs(dx * c - dz * s) < 1.42 && Math.abs(dx * s + dz * c) < 0.62; })) continue; // на грядці трава не росте
      let y = terrain.height(wx, wz); for (const b of hills) if (Math.abs(wx - b.x) < 12.6 && Math.abs(wz - b.z) < 12.6) y = b.y + PIT + mound(...turned(b.rot, wx - b.x, wz - b.z)) - 0.1;
      if (y < 2.3 || houses.some((b) => wx > b.minX - 0.3 && wx < b.maxX + 0.3 && wz > b.minZ - 0.3 && wz < b.maxZ + 0.3)) continue;
      const sc = 0.7 + hash2(gx, gz, 5) * 0.9;
      m4.compose(p.set(wx, y - 0.02, wz), q.setFromAxisAngle(up, h * 40), s.set(sc, sc, sc)).toArray(a, n++ * 16);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Усе нерухоме на ділянці (або на цілому острові). Генератор: велика мапа складає ділянки потроху між кадрами. */
/** Ховає зібране (гриби, ягоди, плоди) і показує те, що відросло. find(key) повертає flip тієї ділянки, де це стоїть. */
export class PickSync {
  constructor(find) { this.find = find; this.gone = new Set(); this.next = 0; }
  reset() { this.gone.clear(); this.next = 0; }
  update(w) {
    const now = performance.now(); if (now < this.next && w.picked.size === this.size) return; const cold = w.frozen; this.next = now + 500; this.size = w.picked.size; const bare = new Set(); for (const k of w.picked.keys()) if ((typeof k === 'string' || isFruit(w.map.breakables[k]?.kind)) && w.bare(k)) bare.add(typeof k === 'string' ? k : `f${k}`); if (cold) { for (const t of w.map.trees) if (t.wild) bare.add(t.wild.key); for (const q of w.map.bushes) if (q.berry) bare.add(q.berry.key); for (const q of w.map.props) if (isFruit(q.type) && q.brk !== undefined) bare.add(`f${q.brk}`); }
    for (const k of this.gone) if (!bare.has(k)) { this.find(k)?.(k, false); this.gone.delete(k); } for (const k of bare) if (!this.gone.has(k)) { const f = this.find(k); if (f) { f(k, true); this.gone.add(k); } }
  }
}
/** Де завіси стулки s (-1 ліва, 1 права) і як її повернуто; k: 0 зачинено, 1 відчинено всередину. */
export function sashAt(p, s, k) { const f = p.w / 2 - 0.041; return [p.x + Math.cos(p.rot) * s * f, p.z - Math.sin(p.rot) * s * f, p.rot + (s > 0 ? Math.PI : 0) + s * p.inn * k * WINDOWS.swing]; }
export function* buildPatch(map, ground, breakables, cardsOf) {
  const group = new THREE.Group(), lods = [], ox = map.ox ?? 0, oz = map.oz ?? 0, move = new THREE.Matrix4().makeTranslation(ox, 0, oz); group.position.set(ox, 0, oz); group.add(ground); yield; yield* buildingMeshes(map, group, lods); yield;
  // Де намальовано кожну крихку річ: номер з map.breakables дає список інстансів
  const seen = new Map(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), show = (r, on) => { if (r.im.crowd) { r.im.crowd.set(r.i, on ? r.m : null); return; } r.im.setMatrixAt(r.i, on ? r.m : HIDE); r.im.instanceMatrix.needsUpdate = true; };
  const note = (id, im, i, m, near, after = false, side = 0) => { if (id === undefined) return; if (!seen.has(id)) seen.set(id, []); const r = { im, i, m: m.clone(), near, after, side }; seen.get(id).push(r); if (after) show(r, false); };
  yield* plants(map, group, lods, note, cardsOf); const cutWires = yield* details(map, group, lods, note, breakables), stumps = new Map();
  const flip = (id, gone, broken) => {
    for (const r of seen.get(id) ?? []) show(r, r.after ? gone : !gone); const o = typeof id === 'string' ? null : breakables[id]; if (isFruit(o?.kind)) flip(`f${id}`, gone);
    if (o?.kind === 'tree') { if (gone) { const m = new THREE.Mesh(propGeo('stump'), propMats); m.position.set(o.x - ox, o.y - 0.02, o.z - oz); m.rotation.y = o.rot; m.scale.setScalar(o.s * 0.85); m.castShadow = m.receiveShadow = true; group.add(m); m.updateMatrixWorld(true); stumps.set(id, m); } else { group.remove(stumps.get(id)); stumps.delete(id); } }
    if (o?.kind === 'pole') cutWires(broken);
  };
  /** Стулка дверей на своєму місці: k = 0 зачинена, 1 відчинена. */
  const turn = new THREE.Quaternion(), swing = (o, k) => {
    if (o.pane) { for (const r of seen.get(o.id) ?? []) if (r.side) { const [x, z, a] = sashAt(o.pane, r.side, k); r.m.compose(V(x - ox, o.pane.y - o.pane.h / 2 + 0.045, z - oz), turn.setFromAxisAngle(V(0, 1, 0), a), V(1, 1, 1)); show(r, true); } return; }
    const l = o.leaf; for (const r of seen.get(o.id) ?? []) { r.m.compose(V(l.x - ox, l.y, l.z - oz), turn.setFromAxisAngle(V(0, 1, 0), l.rot + SWING * (1 - k)), V(l.w, l.h, 1)); show(r, true); } };
  const look = (id) => (seen.get(id) ?? []).filter((r) => r.near && !r.after).map((r) => ({ geo: r.im.geometry, mat: r.im.material, m: move.clone().multiply(r.m) }));
  /** Меблі полагодили: побита чи перекинута модель поступається цілій. */
  const mend = (o) => {
    if (o.born && (o.born.ruin || o.born.fallen) && !(seen.get(o.id) ?? []).some((r) => r.fixed)) {
      const was = seen.get(o.id) ?? []; for (const r of was) show(r, false); const im = new THREE.InstancedMesh(propGeo(o.kind), propMats, 1), m = new THREE.Matrix4().compose(V(o.x - ox, o.y, o.z - oz), turn.setFromAxisAngle(V(0, 1, 0), o.rot), V(1, 1, 1)); im.castShadow = im.receiveShadow = true; group.add(im); im.updateMatrixWorld(true); seen.set(o.id, [{ im, i: 0, m, near: true, after: false, side: 0, fixed: true }]); im.setMatrixAt(0, m); im.computeBoundingSphere();
    }
    flip(o.id, false);
  };
  return { group, lods, flip, swing, look, mend };
}
export function lodStep(lods, cam, reach) {
  for (const l of lods) {
    const d = Math.max(0, Math.hypot(l.x - cam.x, l.z - cam.z) - (l.r ?? 45)), off = l.y0 !== undefined && (cam.y < l.y0 || cam.y > l.y1), k = off ? 2 : d < l.cut * reach ? 0 : d < (l.card ? l.max * reach : l.max) ? 1 : 2; if (k === l.on) continue; l.on = k;
    for (const m of l.near) m.visible = k === 0; for (const m of l.far) m.visible = k === 1; for (const m of l.card ?? []) m.visible = k === 2;
  }
}
/** Перекладає речі видимих ділянок за рівнями деталей. Викликати, коли матриці ділянки вже пораховано. */
export function crowdStep(lods, cam) { for (const l of lods) if (l.on === 0 && l.crowds) for (const c of l.crowds) c.step(cam); }
/** Вода з брижами. at: де стоїть кільце, щоб хвилі не їхали за гравцем. */
export function waterMaterial(time, at = null) {
  const m = new THREE.MeshPhongMaterial({ color: '#3a5f68', transparent: true, opacity: 0.86, shininess: 90, specular: '#8fa6ad' }); if (!at) at = { value: new THREE.Vector2() };
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.uniforms.uAt = at;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform vec2 uAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = vec2(position.x, -position.y) + uAt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec2 w = vec2(cos(vP.x*.9+uT*1.1)+cos(vP.y*.7+vP.x*.5-uT*.9)+.6*cos(vP.x*2.3-vP.y*1.9+uT*1.7), cos(vP.y*.8-uT)+cos(vP.x*.6-vP.y*.6+uT*1.2)+.6*cos(vP.y*2.7+vP.x*1.4-uT*1.5));
        normal = normalize(normal + (viewMatrix * vec4(w.x, 0., w.y, 0.)).xyz * .055);`);
  };
  return m;
}
export function makeWater(scene, time, size = 4000) {
  const disc = new THREE.RingGeometry(0.01, 1, 40, 9), P0 = disc.attributes.position, rings = [0, 3, 8, 20, 60, 200, 700, 2200, 5500, size / 2]; for (let i = 0; i < P0.count; i++) { const a = (i % 41) / 40 * Math.PI * 2, r = rings[Math.floor(i / 41)]; P0.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, 0); } // дрібніше біля ока: на величезному трикутнику глибина рахується неточно, і вода заливає човен
  const at = { value: new THREE.Vector2() }, water = new THREE.Mesh(disc, waterMaterial(time, at)); water.material.side = THREE.DoubleSide; water.at = at.value;
  water.rotation.x = -Math.PI / 2; scene.add(water); return water;
}
export const finish = (it) => { for (let r = it.next(); ; r = it.next()) if (r.done) return r.value; };
