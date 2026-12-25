import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash2, noise2 } from '../sim/rng.js';
import { PANEL, PICKET, SECTION } from '../sim/worldgen.js';
import { P, ball, box, cyl, merge, mergeVertices, part, vertexMat } from './parts.js';
import { PROPS, propMats } from './props3d.js';
import { FOLIAGE, detailTexture, islandTexture, leafMaterial, makeMaterials } from './textures.js';
import { wreckGeo, wreckMats } from './vehicles3d.js';

function terrainMesh(map, island) {
  const T = map.terrain, n = T.cells + 1, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [];
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x;
    pos.set([x * T.cell - T.half, T.heights[i], z * T.cell - T.half], i * 3); uv.set([x / T.cells, 1 - z / T.cells], i * 2);
    if (x < T.cells && z < T.cells) idx.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ map: islandTexture(island) }), detail = { value: detailTexture() };
  m.onBeforeCompile = (s) => {
    s.uniforms.detail = detail;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D detail;')
      .replace('#include <map_fragment>', `#include <map_fragment>\nfloat dt1 = texture2D(detail, vW.xz * .31).r, dt2 = texture2D(detail, vW.xz * .047).r;\ndiffuseColor.rgb *= .62 + .42 * dt1 + .34 * dt2;
        float nearK = exp(-length(vViewPosition) * .035), dt3 = texture2D(detail, vW.xz * 1.37).r; vec2 gB = nearK * (vec2(texture2D(detail, (vW.xz + vec2(.05, 0.)) * .31).r - texture2D(detail, (vW.xz - vec2(.05, 0.)) * .31).r, texture2D(detail, (vW.xz + vec2(0., .05)) * .31).r - texture2D(detail, (vW.xz - vec2(0., .05)) * .31).r) * .5
          + vec2(texture2D(detail, (vW.xz + vec2(.012, 0.)) * 1.37).r - texture2D(detail, (vW.xz - vec2(.012, 0.)) * 1.37).r, texture2D(detail, (vW.xz + vec2(0., .012)) * 1.37).r - texture2D(detail, (vW.xz - vec2(0., .012)) * 1.37).r) * .3); float grn = step(diffuseColor.r, diffuseColor.g * 1.02);
        diffuseColor.rgb *= 1. + (dt3 - .5) * .5 * nearK; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.03, .78), smoothstep(.5, .75, dt2) * .55 * grn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal - (viewMatrix * vec4(gB.x, 0., gB.y, 0.)).xyz);`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}

function buildingMeshes(map, group) {
  const mats = makeMaterials(), buckets = new Map();
  const push = (mat, x, z, geo) => {
    const k = `${mat}|${Math.floor((x + 500) / 170)}|${Math.floor((z + 500) / 170)}`;
    if (!buckets.has(k)) buckets.set(k, []);
    const t = mats[mat].userData.tile, p = geo.attributes.position, nn = geo.attributes.normal, u = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i));
      if (ay > ax && ay > az) u.setXY(i, p.getX(i) / t, p.getZ(i) / t); else if (ax > az) u.setXY(i, p.getZ(i) / t, p.getY(i) / t); else u.setXY(i, p.getX(i) / t, p.getY(i) / t);
    }
    buckets.get(k).push(geo);
  };
  const WALLS = ['plasterW', 'plasterY', 'plasterB', 'brick', 'wood'];
  for (const b of map.buildings) {
    const I = b.inside, paper = I && (['house', 'bighouse'].includes(b.type) ? ['paperA', 'paperB', 'paperC', 'paperD'][Math.floor(hash2(b.x, b.z, 3) * 4)] : b.type === 'shop' ? 'plasterW' : null);
    for (const o of b.boxes) {
      if (o.mat === 'hidden') continue;
      const g = new THREE.BoxGeometry(o.maxX - o.minX, o.maxY - o.minY, o.maxZ - o.minZ);
      g.translate((o.minX + o.maxX) / 2, (o.minY + o.maxY) / 2, (o.minZ + o.maxZ) / 2);
      const flat = g.toNonIndexed(), wall = paper && !o.ghost && WALLS.includes(o.mat), base = I && o.maxY < b.y + 0.2;
      if (!wall && !base) { push(o.mat, b.x, b.z, flat); continue; }
      // Кожна грань окремо: усередині шпалери, зовні фасад, знизу цоколь
      const cx = (o.minX + o.maxX) / 2, cz = (o.minZ + o.maxZ) / 2, C = [[o.maxX, cz], [o.minX, cz], [cx, cz], [cx, cz], [cx, o.maxZ], [cx, o.minZ]];
      for (let f = 0; f < 6; f++) {
        const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = flat.attributes[k]; q.setAttribute(k, new THREE.BufferAttribute(a.array.slice(f * 6 * a.itemSize, (f + 1) * 6 * a.itemSize), a.itemSize)); }
        const [x, z] = C[f], inn = I && x > I.minX + 0.01 && x < I.maxX - 0.01 && z > I.minZ + 0.01 && z < I.maxZ - 0.01;
        push(base ? (f === 2 ? o.mat : 'concrete') : inn ? paper : o.mat, b.x, b.z, q);
      }
    }
    for (const r of b.roofs) {
      const w = r.w / 2, d = r.d / 2, along = r.w >= r.d, y0 = r.y - 0.05, y1 = r.y + r.h, th = 0.12;
      const P = along
        ? { a: [-w, y0, d], b: [w, y0, d], c: [w, y1, 0], e: [-w, y1, 0], f: [w, y0, -d], h: [-w, y0, -d] }
        : { a: [w, y0, d], b: [w, y0, -d], c: [0, y1, -d], e: [0, y1, d], f: [-w, y0, -d], h: [-w, y0, d] };
      const tri = [], gable = [], q = (t, A, B, C, D) => t.push(...A, ...B, ...C, ...A, ...C, ...D), low = (v) => [v[0], v[1] - th, v[2]];
      q(tri, P.a, P.b, P.c, P.e); q(tri, P.f, P.h, P.e, P.c);
      q(tri, low(P.e), low(P.c), low(P.b), low(P.a)); q(tri, low(P.c), low(P.e), low(P.h), low(P.f));
      q(tri, low(P.a), low(P.b), P.b, P.a); q(tri, low(P.f), low(P.h), P.h, P.f);
      q(tri, low(P.b), low(P.c), P.c, P.b); q(tri, low(P.c), low(P.f), P.f, P.c); q(tri, low(P.e), low(P.a), P.a, P.e); q(tri, low(P.h), low(P.e), P.e, P.h);
      const inset = (v) => along ? [Math.sign(v[0]) * (w - 0.45), v[1] - 0.06, v[2]] : [v[0], v[1] - 0.06, Math.sign(v[2]) * (d - 0.45)];
      gable.push(...inset(P.b), ...inset(P.f), ...inset(P.c), ...inset(P.h), ...inset(P.a), ...inset(P.e));
      for (const [mat, t] of [[r.mat, tri], [b.boxes.find((o) => o.mat !== 'floor' && o.mat !== 'ceil' && o.mat !== 'concrete' && o.mat !== 'dirt')?.mat ?? 'wood', gable]]) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(t.length / 3 * 2), 2));
        g.rotateY(b.rot * Math.PI / 2); g.translate(b.x, b.y, b.z); g.computeVertexNormals();
        push(mat, b.x, b.z, g);
      }
    }
  }
  for (const m of [mats.roofR, mats.roofG, mats.roofB]) m.side = THREE.DoubleSide;
  for (const [k, list] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mats[k.split('|')[0]]);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  }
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
  const f = t / (tiers - 1), y = 1.7 + f * 6.1, L = (1 - f) ** 0.8 * 2.35 + 0.5, a = i / per * Math.PI * 2 + t * 2.4 + R(t * 9 + i, 1) * 0.5;
  return { p: V(0, y + (R(t * 9 + i, 2) - 0.5) * 0.4, 0), root: true, w: L * (0.85 + R(i, t) * 0.3), h: L * 0.85 * wide, ry: a, rz: 0.12 + f * 0.55 - R(i, t + 3) * 0.2, rx: (R(i, t + 5) - 0.5) * 0.9, bend: 0.26 * (1 - f), k: 0.62 + f * 0.38 + (R(i, t + 8) - 0.5) * 0.15 };
})).flat(), V(0, 4, 0));
const blob = (n, size, blobs, center, s) => cards(Array.from({ length: n }, (_, i) => { const [x, y, z, r] = blobs[i % blobs.length], a = R(i, s) * 6.283, u = R(i, s + 1) * 2 - 1, q = Math.sqrt(1 - u * u), d = r * (0.45 + R(i, s + 2) * 0.5); return { p: V(x + Math.cos(a) * q * d, y + u * d * 0.85, z + Math.sin(a) * q * d), w: size * (0.8 + R(i, s + 3) * 0.5), h: size * (0.8 + R(i, s + 4) * 0.5), ry: R(i, s + 5) * 6.28, rx: (R(i, s + 6) - 0.5) * 2.6, rz: (R(i, s + 7) - 0.5) * 1.6, k: 0.66 + 0.4 * (u * 0.5 + 0.5) }; }), center);
const limb = (a, b2, r0, r1, c, n = 6) => { const A = V(...a), B = V(...b2), d = B.clone().sub(A), l = d.length(), g = part(cyl(r1, r0, l, n), c); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, (a[2] + b2[2]) / 2); return g; };
const BIRCH = [[0, 5.7, 0, 1.7], [1.1, 4.8, 0.4, 1.3], [-1.0, 4.6, 0.7, 1.25], [0.1, 4.5, -1.15, 1.3], [0.2, 7.0, 0.1, 1.15]], BUSH = [[0, 0.5, 0, 0.75], [0.5, 0.4, 0.2, 0.5], [-0.45, 0.38, 0.2, 0.5]];
const barkMat = () => { const m = vertexMat(); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+1.), f.x), f.y); }').replace('#include <color_fragment>', '#include <color_fragment>\nfloat an = atan(vO.z, vO.x); if (vColor.r > .5) { float s = smoothstep(.66, .74, vn(vec2(an * 2.2, vO.y * 13.))); diffuseColor.rgb *= mix(1., .16, s) * (.85 + .2 * vn(vec2(an * 5., vO.y * 3.))); } else diffuseColor.rgb *= .45 + .95 * vn(vec2(an * 9., vO.y * 2.6)) * (.6 + .7 * vn(vec2(an * 20., vO.y * 9.)));'); }; return m; };
const PLANTS = {
  pine: { near: () => [merge([part(cyl(0.05, 0.25, 8.4, 9), '#6a4a34', 0, 4.0, 0), ...[0, 1, 2, 3].map((i) => limb([0, 0.25, 0], [Math.cos(i * 1.7) * 0.42, -0.12, Math.sin(i * 1.7) * 0.42], 0.09, 0.04, '#5c402d'))]), pineCrown(13, 6, 1)], far: () => [part(cyl(0.05, 0.25, 8.4, 5), '#6a4a34', 0, 4.0, 0), pineCrown(7, 4, 1.5)] },
  birch: { near: () => [merge([part(cyl(0.05, 0.17, 6.6, 9), '#d8d4c8', 0, 3.2, 0), ...BIRCH.slice(1, 4).map(([x, y, z]) => limb([0, y - 1.7, 0], [x * 0.9, y, z * 0.9], 0.06, 0.02, '#cfcabd')), ...[0, 1, 2].map((i) => limb([0, 0.2, 0], [Math.cos(i * 2.1) * 0.32, -0.12, Math.sin(i * 2.1) * 0.32], 0.08, 0.04, '#8b877c'))]), blob(66, 1.25, BIRCH, V(0, 5, 0), 3)], far: () => [part(cyl(0.05, 0.17, 6.6, 5), '#d8d4c8', 0, 3.2, 0), blob(20, 2.2, BIRCH, V(0, 5, 0), 3)] },
  bush: { near: () => [null, blob(17, 0.95, BUSH, V(0, 0.2, 0), 9)], far: () => [null, blob(6, 1.4, BUSH, V(0, 0.2, 0), 9)] },
  rock: { near: () => [shade(jitter(mergeVertices(part(ball(1, 3), '#8a877f', 0, 0.1, 0, 0, 0, 0, 1, 0.72, 0.9)), 0.16, 60), -0.6, 0.6, 0.55), null] },
};

function plants(map, group, lods, note) {
  const leaf = Object.fromEntries(['pine', 'birch', 'bush'].map((k) => [k, leafMaterial(FOLIAGE[k]())])), bark = barkMat(), stone = vertexMat({ flatShading: true }), CH = 80;
  const sets = { pine: [], birch: [], bush: map.bushes, rock: map.rocks };
  for (const t of map.trees) sets[t.type].push(t);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), col = new THREE.Color();
  for (const [kind, list] of Object.entries(sets)) {
    const near = PLANTS[kind].near(), far = PLANTS[kind].far?.(), chunks = new Map();
    for (const o of list) { const k = `${Math.floor(o.x / CH)}|${Math.floor(o.z / CH)}`; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(o); }
    for (const [key, c] of chunks) {
      const make = (geo, mat, leafy, near) => {
        if (!geo) return null; const im = new THREE.InstancedMesh(geo, mat, c.length);
        c.forEach((o, i) => {
          m4.compose(V(o.x, o.y - (kind === 'rock' ? 0.05 : 0.12), o.z), q.setFromAxisAngle(up, o.rot), V(o.s, o.s * (0.9 + hash2(i, 3, 1) * 0.25), o.s)); im.setMatrixAt(i, m4); note(o.brk, im, i, m4, near);
          im.setColorAt(i, leafy ? col.setRGB(0.86 + hash2(i, 7, 2) * 0.32, 0.88 + hash2(i, 5, 2) * 0.2, 0.8 + hash2(i, 9, 2) * 0.25) : col.setScalar(0.85 + hash2(i, 5, 2) * 0.2));
        });
        im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; group.add(im); return im;
      };
      const [kx, kz] = key.split('|').map(Number), N = [make(near[0], kind === 'rock' ? stone : bark, false, true), make(near[1], leaf[kind], true, true)].filter(Boolean), F = far ? [make(far[0], bark), make(far[1], leaf[kind], true)].filter(Boolean) : null;
      if (F) { for (const f of F) f.castShadow = false; lods.push({ x: (kx + 0.5) * CH, z: (kz + 0.5) * CH, near: N, far: F, cut: 95, max: kind === 'bush' ? 230 : 9e9 }); }
    }
  }
}

/** Меблі, стовпи, човни, двері, шибки, паркани: інстанси за ділянками, далекі не малюємо. */
function details(map, group, lods, note) {
  const CH = 90, sets = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), one = V(1, 1, 1);
  const put = (type, x, y, z, rot, scale = one, brk, after = false) => { const k = `${Math.floor(x / CH)}|${Math.floor(z / CH)}|${type}`; if (!sets.has(k)) sets.set(k, []); const m = m4.compose(V(x, y, z), q.setFromAxisAngle(up, rot), scale).clone(); m.brk = brk; m.after = after; sets.get(k).push(m); };
  for (const p of map.props) put(p.type, p.x, p.y, p.z, p.rot, one, p.brk);
  for (const w of map.wells) put('well', w.x, w.y, w.z, hash2(w.x, w.z, 1) * 6, one, w.brk);
  for (const b of map.buildings) {
    for (const p of b.props) put(p.type, p.x, p.y, p.z, p.rot, one, p.brk);
    for (const l of b.leaves) put('doorleaf', l.x, l.y, l.z, l.rot, V(l.w, l.h, 1), l.brk);
    for (const p of b.panes) { if (p.whole) put('pane', p.x, p.y, p.z, p.rot, V(p.w, p.h, 1), p.brk); put('shards', p.x, p.y, p.z, p.rot, V(p.w, p.h, 1), p.brk, p.whole); } // друге видно, коли шибку вибито
    if (b.fence) {
      const f = b.fence, L = Math.hypot(f.x1 - f.x0, f.z1 - f.z0), a = -Math.atan2(f.z1 - f.z0, f.x1 - f.x0), wood = f.mat === 'wood', step = wood ? PICKET : PANEL, n = Math.round(L / step), at = (t) => { const x = f.x0 + (f.x1 - f.x0) * t, z = f.z0 + (f.z1 - f.z0) * t; return [x, map.terrain.height(x, z), z]; };
      for (let i = 0; i <= n; i++) { const [x, y, z] = at(i / n), h = hash2(x, z, 4), part = f.parts[Math.min(f.parts.length - 1, Math.floor(i / (wood ? SECTION : 1)))]; if (!wood) { put('cpost', x, y, z, a, one, part.brk); continue; } if (h > 0.07) put('picket', x, y - 0.05, z, a + (h - 0.5) * 0.12, V(1, 0.94 + h * 0.1, 1), part.brk); if (i % 12 === 0) put('post', x, y, z, a); }
      if (!wood) for (const p of f.parts) put('cpanel', p.x, p.y, p.z, p.rot, V(p.len, f.h, 1), p.brk);
    }
  }
  decor(map, put);
  const D = '#6d4c30', D2 = '#5a3d26';
  const EXTRA = {
    doorleaf: () => merge([P('wood', box(1, 1, 0.045), D, [0.5, 0.5, 0]), ...[-1, 1].flatMap((s) => [P('wood', box(0.72, 0.32, 0.012), D2, [0.5, 0.74, s * 0.026]), P('wood', box(0.72, 0.36, 0.012), D2, [0.5, 0.27, s * 0.026]), P('metal', box(0.1, 0.012, 0.03), '#a9a08a', [0.9, 0.49, s * 0.05])])]),
    pane: () => merge([P('glass', box(1, 1, 0.006), '#9fb6b8')]), shards: () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.1, -0.5, 0, -0.5, 0.3, 0, 0.5, 0.5, 0, 0.0, 0.5, 0, 0.5, -0.1, 0, 0.5, -0.5, 0, 0.5, -0.25, 0, 0.2, -0.5, 0]), 3)); g.computeVertexNormals(); return merge([P('glass', g, '#9fb6b8')]); },
    picket: () => merge([P('wood', box(0.12, 1.15, 0.022), '#85694a', [0, 0.62, 0.03]), P('wood', new THREE.CylinderGeometry(0, 0.085, 0.09, 4).rotateY(H4).scale(1, 1, 0.19), '#85694a', [0, 1.24, 0.03]), ...[0.35, 0.95].map((y) => P('wood', box(0.19, 0.07, 0.035), '#6b5338', [0, y, 0]))]),
    post: () => merge([P('wood', box(0.1, 1.4, 0.1), '#5f4932', [0, 0.6, -0.05])]), cpost: () => merge([P('matte', box(0.24, 2.75, 0.24), '#8b8a83', [0, 1.3, 0]), P('metal', box(0.03, 0.45, 0.03), '#55504a', [0, 2.85, 0], [0.4, 0, 0])]),
    wreck: wreckGeo, cpanel: () => merge([P('matte', box(1, 1.24, 0.13), '#8f8e86', [0, 0.38, 0]), P('matte', box(1, 0.05, 0.17), '#7d7c75', [0, 0.98, 0]), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].flatMap((i) => [0, 1, 2].map((j) => P('matte', new THREE.ConeGeometry(0.155, 0.05, 4).rotateX(H4 * 2 * s), i + j & 1 ? '#96958d' : '#8a8981', [-0.375 + i * 0.25, 0.18 + j * 0.3, s * 0.085], [0, 0, 0], [0.8, 0.95, 1]))))]),
  };
  const geos = {}, glassSide = propMats.map((m, i) => { if (i !== 3) return m; const g = m.clone(); g.side = THREE.DoubleSide; g.opacity = 0.34; g.depthWrite = false; return g; }), rust = wreckMats(), quiet = new Set(['rug', 'curtain', 'lamp', 'table', 'chair', 'shelf', 'bed', 'stove', 'fridge', 'sofa', 'tv', 'counter', 'locker', 'wardrobe', 'pane', 'shards', 'picture', 'radiator', 'bulb', 'bar', 'sill', 'flowers', 'mushrooms', 'pebbles', 'step', 'mailbox']), groups = new Map();
  for (const [k, list] of sets) {
    const [cx, cz, type] = k.split('|'), geo = (geos[type] ??= (PROPS[type] ?? EXTRA[type])()), im = new THREE.InstancedMesh(geo, type === 'wreck' ? rust : ['pane', 'shards'].includes(type) ? glassSide : propMats, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); list.forEach((m, i) => { if (m.brk !== undefined) note(m.brk, im, i, m, true, m.after); }); im.castShadow = !quiet.has(type); im.receiveShadow = true; if (type === 'pane') im.renderOrder = 1;
    const far = ['pole', 'tower', 'chimney', 'shopsign', 'pump', 'boat', 'hayroll', 'cpost', 'wreck'].includes(type), g = `${cx}|${cz}|${far}`; if (!groups.has(g)) { const q2 = new THREE.Group(); group.add(q2); groups.set(g, q2); lods.push({ x: (+cx + 0.5) * CH, z: (+cz + 0.5) * CH, near: [q2], far: [], cut: far ? 420 : 120, max: 9e9 }); } groups.get(g).add(im);
  }
  // Дроти між стовпами провисають
  const pts = []; for (const [a, b] of map.wires) for (const s of [-0.6, 0.6]) { const o = (p) => [p.x + Math.sin(p.rot) * s + Math.cos(p.rot) * 0.1, p.y + 6.93, p.z + Math.cos(p.rot) * s - Math.sin(p.rot) * 0.1], A = o(a), B = o(b); let last = A; for (let i = 1; i <= 10; i++) { const t = i / 10, c = A.map((v, k) => v + (B[k] - v) * t); c[1] -= Math.sin(t * Math.PI) * 0.5; pts.push(...last, ...c); last = c; } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); const wires = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#1b1b1b' })); group.add(wires); const full = wg.attributes.position.array.slice();
  // Стовп упав: дроти від нього зникають
  return (broken) => { const a = wg.attributes.position.array; a.set(full); map.wires.forEach(([p, q], i) => { if (broken.has(p.brk) || broken.has(q.brk)) a.fill(0, i * 120, (i + 1) * 120); }); wg.attributes.position.needsUpdate = true; };
}
const H4 = Math.PI / 4;

/** Дрібниці без колізій: наличники, ринви, картини, батареї, пеньки, гриби. */
function decor(map, put) {
  const T = map.terrain, home = ['house', 'bighouse', 'shop'];
  for (const b of map.buildings) {
    const I = b.inside; if (!I) continue; const lived = home.includes(b.type), cx = (I.minX + I.maxX) / 2, cz = (I.minZ + I.maxZ) / 2, roof = b.boxes.find((o) => o.mat === 'ceil')?.minY ?? b.y + 2.8;
    if (lived || b.type === 'barracks') for (const p of b.panes) {
      // Напрям назовні від середини будинку
      const side = Math.abs(p.x - cx) / (I.maxX - I.minX) > Math.abs(p.z - cz) / (I.maxZ - I.minZ), nx = side ? Math.sign(p.x - cx) : 0, nz = side ? 0 : Math.sign(p.z - cz), rot = Math.atan2(nx, nz), rx = Math.cos(rot), rz = -Math.sin(rot);
      for (const [k, out] of [[1, 0.115], [-1, 0.115]]) {
        const X = p.x + nx * out * k, Z = p.z + nz * out * k, bar = (dx, dy, w, h, d) => put('bar', X + rx * dx, p.y + dy, Z + rz * dx, rot, V(w, h, d));
        bar(0, p.h / 2 + 0.05, p.w + 0.22, 0.1, 0.035); bar(-p.w / 2 - 0.05, 0, 0.1, p.h, 0.035); bar(p.w / 2 + 0.05, 0, 0.1, p.h, 0.035);
        put('sill', X, p.y - p.h / 2 - 0.02, Z, k > 0 ? rot : rot + Math.PI, V(p.w + 0.26, 1, 1));
      }
      put('bar', p.x, p.y, p.z, rot, V(0.045, p.h, 0.04)); put('bar', p.x, p.y + p.h * 0.18, p.z, rot, V(p.w, 0.045, 0.04));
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
  map.trees.forEach((t, i) => { const h = hash2(t.x, t.z, 11), a = h * 40, x = t.x + Math.cos(a) * 1.7, z = t.z + Math.sin(a) * 1.7, type = h < 0.035 ? 'stump' : h < 0.06 ? 'log' : h < 0.17 ? 'mushrooms' : h < 0.24 ? 'pebbles' : null; if (!type || T.slope(x, z) > 0.35 || T.height(x, z) < 2 || map.isRoad(x, z) || map.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 11)) return; put(type, x, T.height(x, z), z, i); });
  for (const r of map.rocks) if (hash2(r.x, r.z, 3) > 0.5) { const x = r.x + r.s + 0.4, z = r.z; put('pebbles', x, T.height(x, z), z, r.rot); }
}

/** Трава лише навколо камери: клітинки світу завжди дають той самий кущик. */
class Grass {
  constructor(map, scene, time) {
    this.map = map; this.R = 44; this.step = 0.62; this.max = 14000; this.last = null; this.density = 1;
    const list = [0, 1.05, 2.1].map((a, i) => ({ p: V(0, 0.24, 0), w: 0.52, h: 0.52, rx: 0, ry: 0, a, i })), g = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], col = [], idx = [];
    for (const { a, i } of list) { const dx = Math.cos(a) * 0.36, dz = Math.sin(a) * 0.36, o = i * 4; pos.push(-dx, 0, -dz, dx, 0, dz, -dx + dz * 0.2, 0.5, -dz - dx * 0.2, dx + dz * 0.2, 0.5, dz - dx * 0.2); uv.push(0, 0, 1, 0, 0, 1, 1, 1); for (let k = 0; k < 4; k++) { nor.push(0, 1, 0); const c = k < 2 ? 0.55 : 1; col.push(c, c, c); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx);
    const m = leafMaterial(FOLIAGE.grass(), { sway: 0.22, time });
    this.mesh = new THREE.InstancedMesh(g, m, this.max); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh);
    const { terrain, buildings } = map;
    this.houses = buildings.filter((b) => b.inside); this.terrain = terrain;
  }
  update(x, z) {
    if (this.last && Math.hypot(x - this.last[0], z - this.last[1]) < 5) return;
    this.last = [x, z];
    const { step: st, R, terrain, map: M } = this, a = this.mesh.instanceMatrix.array, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    const houses = this.houses.filter((b) => Math.hypot(b.x - x, b.z - z) < R + 14).map((b) => b.inside);
    let n = 0; const max = this.max * this.density, k = Math.ceil(R / st), cx = Math.round(x / st), cz = Math.round(z / st);
    for (let i = -k; i <= k && n < max; i++) for (let j = -k; j <= k && n < max; j++) {
      const gx = cx + i, gz = cz + j, h = hash2(gx, gz, 1), d = Math.hypot(i, j) * st;
      if (d > R || h > (1 - d / R * 0.75) * this.density * 1.15) continue;
      const wx = (gx + hash2(gx, gz, 2) - 0.5) * st, wz = (gz + hash2(gx, gz, 3) - 0.5) * st;
      if (Math.abs(wx) > 498 || Math.abs(wz) > 498 || M.isRoad(wx, wz) || noise2(wx / 7, wz / 7, 4) < 0.24) continue;
      const y = terrain.height(wx, wz);
      if (y < 2.3 || houses.some((b) => wx > b.minX - 0.3 && wx < b.maxX + 0.3 && wz > b.minZ - 0.3 && wz < b.maxZ + 0.3)) continue;
      const sc = 0.7 + hash2(gx, gz, 5) * 0.9;
      m4.compose(p.set(wx, y - 0.02, wz), q.setFromAxisAngle(up, h * 40), s.set(sc, sc, sc)).toArray(a, n++ * 16);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function buildScenery(map, island, scene) {
  const time = { value: 0 }, group = new THREE.Group(), lods = []; scene.add(group);
  group.add(terrainMesh(map, island)); buildingMeshes(map, group);
  // Де намальовано кожну крихку річ: номер з map.breakables дає список інстансів
  const seen = new Map(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), show = (r, on) => { r.im.setMatrixAt(r.i, on ? r.m : HIDE); r.im.instanceMatrix.needsUpdate = true; };
  const note = (id, im, i, m, near, after = false) => { if (id === undefined) return; if (!seen.has(id)) seen.set(id, []); const r = { im, i, m: m.clone(), near, after }; seen.get(id).push(r); if (after) show(r, false); };
  plants(map, group, lods, note); const cutWires = details(map, group, lods, note), stumps = new Map(), stumpGeo = PROPS.stump();
  let world = null, done = new Set();
  const flip = (id, gone) => {
    for (const r of seen.get(id) ?? []) show(r, r.after ? gone : !gone); const o = map.breakables[id];
    if (o.kind === 'tree') { if (gone) { const m = new THREE.Mesh(stumpGeo, propMats); m.position.set(o.x, o.y - 0.02, o.z); m.rotation.y = o.rot; m.scale.setScalar(o.s * 0.85); m.castShadow = m.receiveShadow = true; group.add(m); stumps.set(id, m); } else { group.remove(stumps.get(id)); stumps.delete(id); } }
    if (o.kind === 'pole') cutWires(world.broken);
  };
  /** Ховає зламане у цьому світі й повертає ціле, якщо світ новий. */
  const sync = (w) => { if (w !== world) { world = w; for (const id of done) if (!w.broken.has(id)) flip(id, false); done = new Set([...done].filter((id) => w.broken.has(id))); } if (done.size !== w.broken.size) for (const id of w.broken) if (!done.has(id)) { done.add(id); flip(id, true); } };
  const look = (id) => (seen.get(id) ?? []).filter((r) => r.near && !r.after).map((r) => ({ geo: r.im.geometry, mat: r.im.material, m: r.m }));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshPhongMaterial({ color: '#3a5f68', transparent: true, opacity: 0.86, shininess: 90, specular: '#8fa6ad' }));
  water.material.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = vec2(position.x, -position.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec2 w = vec2(cos(vP.x*.9+uT*1.1)+cos(vP.y*.7+vP.x*.5-uT*.9)+.6*cos(vP.x*2.3-vP.y*1.9+uT*1.7), cos(vP.y*.8-uT)+cos(vP.x*.6-vP.y*.6+uT*1.2)+.6*cos(vP.y*2.7+vP.x*1.4-uT*1.5));
        normal = normalize(normal + (viewMatrix * vec4(w.x, 0., w.y, 0.)).xyz * .055);`);
  };
  water.rotation.x = -Math.PI / 2; scene.add(water);
  const grass = new Grass(map, scene, time);
  let reach = 1;
  const update = (cam) => { grass.update(cam.x, cam.z); for (const l of lods) { const d = Math.max(0, Math.hypot(l.x - cam.x, l.z - cam.z) - 45), n = d < l.cut * reach; for (const m of l.near) m.visible = n; for (const m of l.far) m.visible = !n && d < l.max; } };
  return { grass, water, time, group, update, sync, look, setReach: (v) => { reach = v; } };
}
