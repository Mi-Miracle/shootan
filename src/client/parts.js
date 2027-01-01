import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { SKINS, gunMats } from './gunkit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Збирає модель з частин в одну геометрію. Кожна частина має матеріал: matte, metal, wood, glass, label.
export const box = (w, h, d, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
export const cyl = (r0, r1, h, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n);
export const ball = (r, n = 2) => new THREE.IcosahedronGeometry(r, n);
export const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 4, 12);
export const torus = (r, t, n = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, n, arc);
export const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
/** Заокруглює кути контуру: зрізає їх двічі, але не більше ніж на cut. */
export function soften(pts, cut = 0.014) {
  for (let k = 0; k < 2; k++) pts = pts.flatMap((p, i) => { const n = pts[(i + 1) % pts.length], dz = n[0] - p[0], dy = n[1] - p[1], t = Math.min(0.28, cut / (k + 1) / (Math.hypot(dz, dy) || 1)); return [[p[0] + dz * t, p[1] + dy * t], [n[0] - dz * t, n[1] - dy * t]]; });
  return pts;
}
/** Ділить великі трикутники, вигинає вершини функцією bend(x, y, z) і згладжує нормалі. */
export function bent(g, bend, edge = 0.16, crease = 0.55) {
  g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), big = Math.max(s.x, s.y, s.z) > edge * 1.6, data = g.userData; let q = big ? new TessellateModifier(edge, 14).modify(g) : g; const a = q.attributes.position;
  for (let i = 0; i < a.count; i++) a.setXYZ(i, ...bend(a.getX(i), a.getY(i), a.getZ(i)));
  if (big) q = toCreasedNormals(q, crease); q.userData = data; return q;
}
/** Бічний профіль [z, y] з товщиною по x і фаскою. */
export function profile(pts, w, bevel = 0.003, holes = []) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel > 0.007 ? 4 : 2, curveSegments: 6 });
  g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(-Math.PI / 2); // форма (z, y) стає площиною zy
  return g;
}

export function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, m = 'matte') {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  const rim = g.attributes.rim?.array;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const q = rim ? rim[i] : 1; a.set([c.r * q, c.g * q, c.b * q], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.userData.m = m;
  return g;
}
/** Скорочення: P('metal', geo, color, [x,y,z], [rx,ry,rz], [sx,sy,sz]) */
export const P = (m, geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => part(geo, color, ...p, ...r, ...s, m);

/** Плоска фігура з контуру [x, z], завтовшки h, лежить на підлозі. */
export const slab = (m, pts, h, c, p = [0, 0, 0], bev = 0.0015, rot) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0004, h - bev * 2), bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, bev).rotateX(-Math.PI / 2); return P(m, g, c, p, rot); };
/** Перефарбовує частину по вершинах: f(x, y, z, колір) міняє колір на місці. */
export function tint(g, f) { const p = g.attributes.position, a = g.attributes.color, c = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), c.setRGB(a.getX(i), a.getY(i), a.getZ(i))); a.setXYZ(i, c.r, c.g, c.b); } return g; }

const KINDS = ['matte', 'metal', 'wood', 'glass', 'label', 'paint', 'glow', ...SKINS.map((k) => `gun:${k}`), 'ice'];
/** Позначає частини як кришку, яку можна відкрутити. */
export const lidOf = (...l) => l.flat(9).map((g) => { g.userData.part = 'lid'; return g; });
export function merge(parts) {
  if (merge.wreck) parts = merge.wreck(parts); // побита річ: див. ruined() у homeprops.js
  const by = KINDS.map((k) => parts.filter((g) => (g.userData.m ?? 'matte') === k)), used = by.map((l, i) => [l, i]).filter(([l]) => l.length);
  const g = mergeGeometries(used.map(([l]) => mergeGeometries(l)), true);
  g.groups.forEach((q, i) => { q.materialIndex = used[i][1]; }); g.computeBoundingSphere(); g.computeBoundingBox(); if (used.some(([, i]) => KINDS[i].startsWith('gun:'))) g.userData.seams = true;
  return g;
}
export { mergeGeometries, mergeVertices, toCreasedNormals };

const NOISE = `
float pH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
 return mix(mix(mix(pH(i), pH(i+vec3(1,0,0)), f.x), mix(pH(i+vec3(0,1,0)), pH(i+vec3(1,1,0)), f.x), f.y), mix(mix(pH(i+vec3(0,0,1)), pH(i+vec3(1,0,1)), f.x), mix(pH(i+vec3(0,1,1)), pH(i+vec3(1,1,1)), f.x), f.y), f.z); }`;

/** Додає матеріалу процедурні деталі в координатах моделі. body: код, що бачить vObj, diffuseColor, а bump рахує рельєф. */
export function detailed(mat, body, bump = null, uniforms = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj;${Object.keys(uniforms).map((u) => `uniform ${uniforms[u].type} ${u}${uniforms[u].size ? `[${uniforms[u].size}]` : ''};`).join('')}${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
    if (bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hB = ${bump}; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1);
        vec3 gr = sign(dt) * (dFdx(hB) * r1 + dFdy(hB) * r2); normal = normalize(abs(dt) * normal - gr); }`);
  };
  mat.customProgramCacheKey = () => body + bump;
  return mat;
}

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
const AIR = `{ float fq = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 1.3); diffuseColor.rgb = mix(diffuseColor.rgb, uTo, clamp(fq * 1.5, 0., 1.) * uFlip); vec3 oN = normalize(cross(dFdx(vObj), dFdy(vObj)));
 float au = (vObj.z - uSpan.x) / (uSpan.y - uSpan.x), kT = smoothstep(.55, .75, abs(oN.y)), kS = smoothstep(.4, .62, abs(oN.x)) * (1. - kT) * smoothstep(.66, .74, abs(vObj.x / uFit.x)) * step(0., oN.x * vObj.x);
 vec2 aP = vec2(au, clamp((2.05 - (vObj.y - uFit.y) / uFit.x) / 1.5, .004, .994) * 512. / 1216.), aX = dFdx(aP), aY = dFdy(aP); if (vObj.x > 0.) for (int i = 0; i < 3; i++) if (au > uTurn[i].x && au < uTurn[i].y) { aP.x = uTurn[i].x + uTurn[i].y - au; break; }
 vec4 aS = textureGrad(uArt, aP, aX, aY), aT = texture2D(uArt, vec2(au, (512. + clamp((vObj.x / uFit.x + 1.06) / 2.12, .006, .996) * 704.) / 1216.));
 diffuseColor.rgb = mix(diffuseColor.rgb, aT.rgb, aT.a * kT); diffuseColor.rgb = mix(diffuseColor.rgb, aS.rgb, aS.a * kS); }`;
/** Фарба кузова: лак, бруд знизу, іржа за станом; де метал зім'ято (aWear), фарба здерта до заліза. */
/** art: { map, span: [F, R], fit: [масштаб, підняття], turn: відрізки з написами, обернуті на правому борті, to } малюнок аерографії (livery.js) за координатами моделі: борти, верх; to: другий колір хамелеона. */
/** Фарба кузова. Зсередини панель теж видно: темна ґрунтовка, щоб крізь борт, крило чи дах нізвідки не світилося. */
export function carPaint(color, rust, art = null) {
  const m = detailed(new THREE.MeshPhysicalMaterial({ vertexColors: true, color, roughness: 0.42, metalness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.16, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), (art ? AIR : '') + 'float uR = uRust + .13 * smoothstep(.95, .4, vObj.y) - .07, ru = smoothstep(1. - uR, 1.16 - uR, pN(vObj * 6.) * .56 + pN(vObj * 27.) * .36 + pN(vObj * 95.) * .23); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.21,.085,.035), vec3(.07,.035,.022), pN(vObj * 21.)) * (.55 + pN(vObj * 80.)), ru * .92); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2,.16,.1), clamp((.62 - vObj.y) * 1.3, 0., .75) * pN(vObj * 9.) + .1 * pN(vObj * 40.)); float sw = smoothstep(.62, .8, min(vWear, 1.) * .55 + pN(vObj * vec3(38., 19., 38.)) * .3 + pN(vObj * 9.) * .3) * step(.05, vWear); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.3,.3,.29), vec3(.13,.07,.04), pN(vObj * 24.)), sw * .9); if (!gl_FrontFacing) diffuseColor.rgb = vec3(.052, .054, .056) * (.8 + .4 * pN(vObj * 34.));', null, { uRust: { value: rust, type: 'float' }, ...(art ? { uArt: { value: art.map, type: 'sampler2D' }, uSpan: { value: new THREE.Vector2(...art.span), type: 'vec2' }, uFit: { value: new THREE.Vector2(...art.fit), type: 'vec2' }, uTurn: { value: [0, 1, 2].map((i) => new THREE.Vector2(...(art.turn[i] ?? [2, 2]))), type: 'vec2', size: 3 }, uTo: { value: new THREE.Color(art.to ?? color), type: 'vec3' }, uFlip: { value: art.to ? 1 : 0, type: 'float' } } : {}) }), old = m.onBeforeCompile;
  m.onBeforeCompile = (s) => { old(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWear; varying float vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = aWear;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWear;'); };
  m.customProgramCacheKey = () => (art ? 'airbrush' : 'carpaint'); return m;
}
const matte = (more = {}) => detailed(std({ roughness: 0.78, ...more }), 'diffuseColor.rgb *= .84 + .3 * pN(vObj * 90.) * pN(vObj * 13.) + .06;');
export const mats = {
  matte: matte(),
  metal: detailed(std({ roughness: 0.42, metalness: 0.72 }), 'float sc = pN(vec3(vObj.x * 60., vObj.y * 200., vObj.z * 14.)); diffuseColor.rgb *= .8 + .45 * sc * sc + .12 * pN(vObj * 30.); float ed = smoothstep(220., 800., length(fwidth(vNormal)) / max(length(fwidth(vObj)), 1e-5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34,.34,.33), ed * (.25 + .6 * pN(vObj * 55.)));'),
  wood: detailed(std({ roughness: 0.6 }), 'float gr = pN(vec3(vObj.x * 50., vObj.y * 130. + 5. * pN(vObj * 11.), vObj.z * 7.)); diffuseColor.rgb *= .6 + .62 * gr + .1 * pN(vObj * vec3(300., 300., 30.));'),
  glass: std({ roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.55 }),
  paint: carPaint('#7f8a86', 0.3),
  label: new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true }),
  // Крига: колір вершин це те, що вмерзло; прожилки, білі краї, іній на всьому, що дивиться вгору. Снігу з season.js не потребує (plain)
  ice: Object.assign(detailed(std({ roughness: 0.2, emissive: '#06141d' }), `{ vec3 iN = normalize(vNormal), iC = diffuseColor.rgb; float fr = pow(1. - abs(dot(normalize(vViewPosition), iN)), 2.), n1 = pN(vObj * 2.3), n3 = pN(vObj * 31.), dark = smoothstep(.06, .012, iC.r), near = smoothstep(.05, .012, length(fwidth(vObj))), vein = smoothstep(.02, 0., abs(pN(vObj * vec3(9., 3.4, 9.) + 2. * n1) - .5)) * smoothstep(.45, .7, pN(vObj * 4. + 7.));
    diffuseColor.rgb = mix(iC * .62 + vec3(.012, .04, .06), vec3(.3, .48, .6), .16 + .2 * n1 + .5 * fr * (1. - dark * .5)); diffuseColor.rgb += vec3(.32, .42, .48) * vein * near * .45;
    float top = smoothstep(.35, .85, dot(iN, viewMatrix[1].xyz)) * (1. - dark * .97); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .68, .76), clamp(top * (.5 + .6 * n3) + smoothstep(.62, .8, n1 * .5 + n3 * .5) * .45 * near * (1. - dark * .9), 0., .9)); }`, '.006 * pN(vObj * 19.)'), { userData: { plain: true } }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }), // світиться сам
  ...gunMats, // готова зброя з фактурами
};
export const MATS = KINDS.map((k) => mats[k]);
/** Матеріали кузова авто: обшивка, підкрилки й щити мають бути видні з обох боків, інакше під капотом і крізь арки світиться дорога. */
export const BODY_MATS = [...MATS]; BODY_MATS[KINDS.indexOf('matte')] = matte({ side: THREE.DoubleSide, shadowSide: THREE.BackSide });
export const vertexMat = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
