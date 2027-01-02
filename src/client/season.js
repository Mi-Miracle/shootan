import * as THREE from 'three';
import { clamp, lerp } from '../sim/rng.js';
import { seasonAt } from '../sim/season.js';
import { airIn, inPocket, kindAt } from '../sim/breachdata.js';
import { PRESS } from './press.js';

/*
 * Пори року на екрані: сніг лежить на всьому, що дивиться вгору, листя жовкне й опадає, дерева гнуться від вітру.
 * SEASON: спільні для всіх матеріалів числа. snowy(матеріал, { leaf: 'tree' | 'grass', ground }) додає їх у шейдер; кличеться останнім, після власного onBeforeCompile.
 * uRoof: карта дахів довкола гравця (найвища точка споруд у клітинці), щоб у хатах і під навісами снігу не було. Її складає SeasonView.
 */
const N = 320, CELL = 0.6, roofs = new Float32Array(N * N).fill(-1e4), roofTex = new THREE.DataTexture(roofs, N, N, THREE.RedFormat, THREE.FloatType); roofTex.minFilter = roofTex.magFilter = THREE.NearestFilter; roofTex.needsUpdate = true;
export const SEASON = { uSnow: { value: 0 }, uAutumn: { value: 0 }, uBare: { value: 0 }, uGreen: { value: 0 }, uWind: { value: 0.2 }, uTime: { value: 0 }, uRoof: { value: roofTex }, uRoofAt: { value: new THREE.Vector3(1e6, 1e6, N * CELL) } };
const HEAD = `varying vec3 vSn; uniform float uSnow, uAutumn, uBare, uGreen; uniform sampler2D uRoof; uniform vec3 uRoofAt;
float sH(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float sN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sH(i), sH(i+vec2(1,0)), f.x), mix(sH(i+vec2(0,1)), sH(i+1.), f.x), f.y); }
float sOpen(){ vec2 q = (vSn.xz - uRoofAt.xy) / uRoofAt.z; return q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? 1. : step(texture2D(uRoof, q).r - .3, vSn.y); }`;
export function snowy(m, { leaf = null, ground = false, far = false } = {}) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.call(m) ?? '', tag = `${leaf}${ground}${far}`;
  m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r); Object.assign(s.uniforms, SEASON, leaf === 'grass' ? PRESS : {});
    const sway = leaf === 'tree' ? 'float wp = uTime * (1.1 + uWind * 1.7) + SNI[3].x * .31 + SNI[3].z * .23; transformed.xz += (vec2(sin(wp), cos(wp * .83)) + vec2(uWind * .8, uWind * .4)) * uWind * .022 * max(0., position.y - 1.) + vec2(sin(wp * 4.3 + position.y * 3.), cos(wp * 3.7 + position.x * 4.)) * uWind * .03;' : leaf === 'grass' ? 'float prs = texture2D(uPress, SNI[3].xz * uPressAt).r; transformed.y *= (1. - .62 * uSnow) * (1. - prs * .97); transformed.xz *= 1. + .5 * prs - 1.5 * smoothstep(.98, 1., prs); transformed.x += position.y * uWind * .28 * (1. + .6 * sin(uTime * 3.1 + SNI[3].x * .7)); transformed.z += position.y * uWind * .14;' : '';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSn; uniform float uTime, uWind, uSnow, uPressAt; uniform sampler2D uPress;\n#ifdef USE_INSTANCING\n#define SNI instanceMatrix\n#else\n#define SNI mat4(1.)\n#endif').replace('#include <project_vertex>', `${sway}\nvSn = (modelMatrix * SNI * vec4(transformed, 1.)).xyz;\n#include <project_vertex>`);
    const tint = leaf === 'tree' ? `#include <map_fragment>
{ vec3 tc = diffuseColor.rgb; float leafy = step(tc.r, tc.g * 1.42), one = sH(floor(vSn.xz * .11) + 3.1), lum = dot(tc, vec3(.3, .6, .1));
  vec3 fall = mix(vec3(1.75, 1.02, .16), vec3(1.7, .5, .12), smoothstep(.45, .85, one)) * lum * 1.25; diffuseColor.rgb = mix(tc, fall, leafy * uAutumn * smoothstep(-.1, .35, uAutumn * 1.3 - one * .5) * LEAFY); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.8, 1.22, .72), leafy * uGreen * LEAFY);
  if (LEAFY > .5 && leafy > .5 && sH(floor(vMapUv * 26.) + floor(vSn.xz * .2)) < uBare * 1.03) diffuseColor.a = 0.; }` : leaf === 'grass' ? '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, .84, .56), max(uAutumn, uBare) * .7); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.74, 1.18, .7), uGreen);' : '#include <map_fragment>';
    const up = leaf === 'grass' ? '.75' : leaf ? 'smoothstep(.2, .75, dot(normal, viewMatrix[1].xyz))' : ground ? 'smoothstep(.55, .8, dot(normal, viewMatrix[1].xyz))' : 'smoothstep(.45, .8, dot(normal, viewMatrix[1].xyz))';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define LEAFY ${m.userData.evergreen ? '0.' : '1.'}\n${HEAD}`).replace('#include <map_fragment>', tint).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${ground ? '{ float gr = step(diffuseColor.r, diffuseColor.g * 1.03); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, .86, .68), max(uAutumn, uBare) * .6 * gr); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.76, 1.12, .74), uGreen * gr); }' : ''}
if (uSnow > .004) { float sp = sN(vSn.xz * ${leaf === 'tree' ? '2.6 + vSn.y * 1.7' : '.33'}) * .6 + sN(vSn.xz * 1.9 + 9.) * .3 + sN(vSn.xz * 9.) * .1, sk = smoothstep(sp * .85, sp * .85 + .2, uSnow * 1.05) * ${up} ${far ? '' : '* sOpen()'}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .61, .69) * (.86 + .2 * sN(vSn.xz * 1.3) + .06 * sH(floor(vSn.xz * 90.))), sk * ${leaf === 'tree' ? '.6' : leaf ? '.86' : '.97'}); }`);
    if (!/map_fragment/.test(s.fragmentShader) && leaf) console.warn('snowy: немає map_fragment');
  };
  m.customProgramCacheKey = () => `${key}|sn${tag}${m.userData.evergreen ? 'e' : ''}`; return m;
}

export class SeasonView {
  constructor(map) { this.map = map; this.x = this.z = 1e9; this.version = -1; }
  update(world, cam, t) {
    const S = seasonAt(world), w = airIn(world, cam.x), ice = inPocket(cam.x), root = ice && kindAt(cam.x) === 'root'; SEASON.uAutumn.value = root ? 0.8 : ice ? 0 : S.autumn; SEASON.uBare.value = root ? 0.7 : ice ? 1 : S.bare; SEASON.uGreen.value = ice ? 0 : S.green; SEASON.uTime.value = t; SEASON.uSnow.value = clamp(w.snow ?? 0, 0, 1); SEASON.uWind.value = ice ? 0 : lerp(SEASON.uWind.value, w.wind ?? 0.2, 0.05);
    if ((w.snow ?? 0) > 0.004 && (Math.abs(cam.x - this.x) > 24 || Math.abs(cam.z - this.z) > 24 || this.map.version !== this.version)) this.roof(cam);
  }
  /** Найвища точка споруд у кожній клітинці довкола. */
  roof(cam) {
    this.x = cam.x; this.z = cam.z; this.version = this.map.version; const x0 = Math.floor((cam.x - N * CELL / 2) / CELL) * CELL, z0 = Math.floor((cam.z - N * CELL / 2) / CELL) * CELL, R = N * CELL; roofs.fill(-1e4); SEASON.uRoofAt.value.set(x0, z0, R);
    const put = (a, b, c, d, y) => { const i0 = Math.max(0, Math.round((a - x0) / CELL)), i1 = Math.min(N, Math.round((b - x0) / CELL)), j0 = Math.max(0, Math.round((c - z0) / CELL)), j1 = Math.min(N, Math.round((d - z0) / CELL)); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const k = j * N + i; if (roofs[k] < y) roofs[k] = y; } };
    for (const b of this.map.buildings) { const I = b.inside; if (Math.abs(b.x - cam.x) > R / 2 + 180 || Math.abs(b.z - cam.z) > R / 2 + 180 || b.deep) continue; if (I) put(I.minX, I.maxX, I.minZ, I.maxZ, b.y + 2.3); for (const o of b.boxes) if (o.mat !== 'hidden' && (o.maxX - o.minX) * (o.maxZ - o.minZ) > 3) put(o.minX, o.maxX, o.minZ, o.maxZ, o.maxY); }
    roofTex.needsUpdate = true;
  }
}
