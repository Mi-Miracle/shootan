import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash2, noise2 } from '../sim/rng.js';
import { ball, cyl, merge, part, vertexMat } from './parts.js';
import { detailTexture, islandTexture, makeMaterials } from './textures.js';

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
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat dt1 = texture2D(detail, vW.xz * .31).r, dt2 = texture2D(detail, vW.xz * .047).r;\ndiffuseColor.rgb *= .62 + .42 * dt1 + .34 * dt2;');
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
  for (const b of map.buildings) {
    for (const o of b.boxes) {
      const g = new THREE.BoxGeometry(o.maxX - o.minX, o.maxY - o.minY, o.maxZ - o.minZ);
      g.translate((o.minX + o.maxX) / 2, (o.minY + o.maxY) / 2, (o.minZ + o.maxZ) / 2);
      push(o.mat, b.x, b.z, g.toNonIndexed());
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
  const well = merge([part(cyl(0.8, 0.85, 0.9, 12), '#8f8c84', 0, 0.45, 0), part(cyl(0.6, 0.6, 0.04, 12), '#1d2f38', 0, 0.89, 0),
    part(cyl(0.05, 0.05, 1.9), '#5d452e', -0.72, 0.95, 0), part(cyl(0.05, 0.05, 1.9), '#5d452e', 0.72, 0.95, 0), part(cyl(0.05, 0.05, 1.5), '#5d452e', 0, 1.6, 0, 0, 0, Math.PI / 2),
    part(new THREE.ConeGeometry(1.25, 0.6, 4), '#6e4632', 0, 2.15, 0, 0, Math.PI / 4), part(cyl(0.12, 0.1, 0.22), '#7b8083', 0, 1.25, 0)]);
  for (const w of map.wells) { const m = new THREE.Mesh(well, vertexMat({ flatShading: true })); m.position.set(w.x, w.y, w.z); m.castShadow = true; group.add(m); }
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

const cone = (r, h) => new THREE.ConeGeometry(r, h, 9, 1);
const PLANTS = {
  pine: () => merge([part(cyl(0.12, 0.24, 3.4, 7), '#5a4231', 0, 1.6, 0),
    ...[[2.1, 2.9, 2.9], [1.75, 2.7, 4.3], [1.35, 2.4, 5.7], [0.9, 2.1, 7.0]].map(([r, h, y], i) => shade(jitter(part(cone(r, h), ['#2f4a30', '#34522f', '#3a5a33', '#446538'][i], 0, y, 0, 0, i), 0.42, i + 5), y - h / 2, y + h / 2, 0.55))]),
  birch: () => merge([part(cyl(0.09, 0.17, 4.6, 7), '#d3cfc2', 0, 2.2, 0), ...[0.7, 1.5, 2.1, 2.9].map((y, i) => part(cyl(0.165 - y * 0.017, 0.17 - y * 0.017, 0.09, 7), '#3a3733', 0, y, 0, 0, i)),
    ...[[0, 5.6, 0, 1.6], [0.95, 4.7, 0.3, 1.15], [-0.8, 4.5, 0.55, 1.1], [0.05, 4.4, -0.95, 1.1], [0.2, 6.8, 0.1, 1.0]].map(([x, y, z, r], i) => shade(jitter(part(ball(r, 1), ['#77863c', '#869041', '#6c7d38', '#7f8a3c', '#949a48'][i], x, y, z), 0.5, i + 20), y - r, y + r, 0.55))]),
  bush: () => merge([[0, 0.45, 0, 0.62], [0.5, 0.35, 0.15, 0.45], [-0.42, 0.32, 0.25, 0.42], [0.05, 0.3, -0.45, 0.44]].map(([x, y, z, r], i) => shade(jitter(part(ball(r, 1), ['#4f6433', '#5b6d36', '#47592f', '#62703a'][i], x, y, z), 0.22, i + 40), -0.1, 0.9, 0.5))),
  rock: () => shade(jitter(part(ball(1, 1), '#84817a', 0, 0.1, 0, 0, 0, 0, 1, 0.72, 0.9), 0.35, 60), -0.6, 0.6, 0.6),
};

function plants(map, group) {
  const mat = vertexMat({ flatShading: true }), CH = 125;
  const sets = { pine: [], birch: [], bush: map.bushes, rock: map.rocks };
  for (const t of map.trees) sets[t.type].push(t);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  for (const [kind, list] of Object.entries(sets)) {
    const geo = PLANTS[kind](), chunks = new Map();
    for (const o of list) { const k = `${Math.floor(o.x / CH)}|${Math.floor(o.z / CH)}`; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(o); }
    for (const c of chunks.values()) {
      const im = new THREE.InstancedMesh(geo, mat, c.length);
      c.forEach((o, i) => {
        m4.compose(new THREE.Vector3(o.x, o.y - (kind === 'rock' ? 0.05 : 0.12), o.z), q.setFromAxisAngle(up, o.rot), new THREE.Vector3(o.s, o.s * (0.9 + hash2(i, 3, 1) * 0.25), o.s)); im.setMatrixAt(i, m4);
        im.setColorAt(i, col.setHSL(0.13 + hash2(i, c.length, 2) * 0.1, 0.25, 0.78 + hash2(i, 5, 2) * 0.2));
      });
      im.computeBoundingSphere(); im.castShadow = kind !== 'bush'; im.receiveShadow = true; im.userData.kind = kind; group.add(im);
    }
  }
}

/** Трава лише навколо камери: клітинки світу завжди дають той самий кущик. */
class Grass {
  constructor(map, scene, time) {
    this.map = map; this.R = 44; this.step = 0.62; this.max = 14000; this.last = null; this.density = 1;
    const blades = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + 0.3, h = 0.3 + (i % 3) * 0.09, w = 0.028, x = Math.cos(a) * 0.13, z = Math.sin(a) * 0.13, cx = Math.cos(a + 1.3) * w, cz = Math.sin(a + 1.3) * w;
      blades.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x * 1.9, h, z * 1.9);
    }
    const g = new THREE.BufferGeometry(), n = blades.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(blades), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [0, 1, 0]).flat()), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => (i % 3 === 2 ? [0.40, 0.42, 0.17] : [0.13, 0.17, 0.06])).flat()), 3));
    const m = vertexMat({ side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x * .5 + instanceMatrix[3].z * .37;\ntransformed.x += position.y * .32 * sin(uT * 1.6 + ph) ; transformed.z += position.y * .2 * cos(uT * 1.3 + ph);');
      // Нижній бік травинки освітлюємо так само
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    this.mesh = new THREE.InstancedMesh(g, m, this.max); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh);
    const { terrain, roads, buildings } = map, S = 500; this.mask = new Uint8Array(S * S); this.S = S; // 2 м на клітинку
    const mark = (x, z, r) => { for (let i = Math.floor((x - r + 500) / 2); i <= (x + r + 500) / 2; i++) for (let j = Math.floor((z - r + 500) / 2); j <= (z + r + 500) / 2; j++) if (i >= 0 && j >= 0 && i < S && j < S) this.mask[j * S + i] = 1; };
    for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const [a, b] = [r.pts[i - 1], r.pts[i]], n2 = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n2; k++) mark(a[0] + (b[0] - a[0]) * k / n2, a[1] + (b[1] - a[1]) * k / n2, r.w * 0.7); }
    this.houses = buildings.filter((b) => b.inside); this.terrain = terrain;
  }
  update(x, z) {
    if (this.last && Math.hypot(x - this.last[0], z - this.last[1]) < 5) return;
    this.last = [x, z];
    const { step: st, R, terrain, mask, S } = this, a = this.mesh.instanceMatrix.array, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    const houses = this.houses.filter((b) => Math.hypot(b.x - x, b.z - z) < R + 14).map((b) => b.inside);
    let n = 0; const max = this.max * this.density, k = Math.ceil(R / st), cx = Math.round(x / st), cz = Math.round(z / st);
    for (let i = -k; i <= k && n < max; i++) for (let j = -k; j <= k && n < max; j++) {
      const gx = cx + i, gz = cz + j, h = hash2(gx, gz, 1), d = Math.hypot(i, j) * st;
      if (d > R || h > (1 - d / R * 0.75) * this.density * 1.15) continue;
      const wx = (gx + hash2(gx, gz, 2) - 0.5) * st, wz = (gz + hash2(gx, gz, 3) - 0.5) * st;
      const mi = Math.floor((wx + 500) / 2), mj = Math.floor((wz + 500) / 2);
      if (mi < 0 || mj < 0 || mi >= S || mj >= S || mask[mj * S + mi] || noise2(wx / 7, wz / 7, 4) < 0.26) continue;
      const y = terrain.height(wx, wz);
      if (y < 2.3 || houses.some((b) => wx > b.minX - 0.3 && wx < b.maxX + 0.3 && wz > b.minZ - 0.3 && wz < b.maxZ + 0.3)) continue;
      const sc = 0.7 + hash2(gx, gz, 5) * 0.9;
      m4.compose(p.set(wx, y - 0.02, wz), q.setFromAxisAngle(up, h * 40), s.set(sc, sc, sc)).toArray(a, n++ * 16);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function buildScenery(map, island, scene) {
  const time = { value: 0 }, group = new THREE.Group(); scene.add(group);
  group.add(terrainMesh(map, island)); buildingMeshes(map, group); plants(map, group);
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
  return { grass, water, time, group };
}
