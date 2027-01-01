import * as THREE from 'three';
import { MATS, detailed } from './parts.js';
import { bumpMap, clothMap } from './people.js';
import { hash2 } from '../sim/rng.js';

/*
 * Матеріали одягу й спорядження: з чого річ пошита і як вона зношена.
 * Усі фактури лежать в одній текстурі з шарами (256×256, складається кодом при запуску), тож річ будь-якого матеріалу бере з неї дві проби (здалеку одну: плетива там однаково не видно) і жодного шуму в шейдері не рахує.
 * Шар матеріалу: r, g нахил поверхні, b світліше чи темніше, a шорсткість. Шар GRIME: r бруд плямами й ворс, який видно і за кілька метрів, g подряпини, b вигоряння, a висота зморшок.
 * Матеріал вершини: атрибут aFab [матеріал, скільки бруду тут осідає 0..255, частина тіла (0 верх, 1 штани, 2 взуття), 0]; без атрибута це бавовна. У твердого спорядження матеріал один на річ, його дає gearMats().
 */
export const FABRICS = ['cotton', 'denim', 'knit', 'ripstop', 'cordura', 'leather', 'rubber', 'shell', 'wool', 'skin'], FAB = Object.fromEntries(FABRICS.map((k, i) => [k, i]));
const SIZE = 256, GRIME = FABRICS.length;
/* Камуфляж: чотири барви, перша це сам колір речі (вершини), решту кладуть маски шару CAMO + номер (r, g, b), кожна поверх попередньої. У вершині: aFab.z = частина тіла + 4 × номер камуфляжу; у твердого спорядження один на річ. Темні лямки й пластик (далекі від основного тону) лишаються без плям. */
const CAMO = GRIME + 1, CAMO_TILE = 0.52;
export const CAMOS = {
  flora: [0, '#66673f', '#39482a', '#4b3a27', '#17180f'], pixel: [1, '#73795a', '#4d5a3a', '#8f8c6c', '#2c3123'], multi: [2, '#85795a', '#56603c', '#a59a7c', '#45341f'], snow: [1, '#dfe2df', '#aeb6b6', '#868f92', '#5a6266'],
  desert: [0, '#a68f66', '#846a45', '#c0ad86', '#5b4630'], urban: [1, '#5f666a', '#40474b', '#868d8f', '#1f2326'], night: [1, '#3a4136', '#232a23', '#535a49', '#11140f'], reed: [3, '#77764d', '#46512c', '#938a5c', '#2a2618'],
};
const CAMO_ID = Object.fromEntries(Object.keys(CAMOS).map((k, i) => [k, i + 1]));
/** Скільки метрів займає плитка фактури; наскільки видно нахил поверхні; як світлішає протерте місце. */
const TILE = [0.085, 0.07, 0.09, 0.09, 0.15, 0.12, 0.2, 0.16, 0.14, 0.2], DEEP = [0.5, 0.65, 0.9, 0.5, 0.6, 0.8, 0.3, 0.3, 0.8, 0.1], RUB = [0.15, 0.6, 0.12, 0.2, 0.5, 0.75, 0.3, 1, 0.1, 0];
/** Чи мнеться; чи лишаються на ньому подряпини. */
const FLEX = [1, 1, 0.7, 1, 0.35, 0.8, 0.5, 0, 0.8, 0], NICK = [0, 0, 0, 0, 0, 0.3, 1, 1, 0, 0];

/** Шум, що сходиться на краях плитки: n клітинок на бік. */
const loop = (u, v, n, s) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), h = (p, q) => hash2(((p % n) + n) % n, ((q % n) + n) % n, s); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
const fbm = (u, v, n, s) => loop(u, v, n, s) * 0.55 + loop(u, v, n * 2, s + 1) * 0.28 + loop(u, v, n * 4, s + 2) * 0.17;
/** Зерна шкіри: відстань до межі між двома найближчими цятками. */
const cells = (u, v, n, s) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) { const P = ((p % n) + n) % n, Q = ((q % n) + n) % n, d = Math.hypot(p + hash2(P, Q, s) - x, q + hash2(P, Q, s + 7) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.min(1, (b - a) * 2.4); };
const S = (x) => Math.sin(x * Math.PI * 2), weave = (u, v, n) => { const x = u * n, y = v * n, over = (Math.floor(x) + Math.floor(y)) % 2, a = Math.abs(S(x / 2)), b = Math.abs(S(y / 2)); return over ? a * (0.6 + 0.4 * b) : b * (0.6 + 0.4 * a); };
const edge = (v, t, w) => { const k = Math.max(0, Math.min(1, (v - t + w) / (2 * w))); return k * k * (3 - 2 * k); };
/** Шум із видовженими клітинками: n уздовж u, m уздовж v. */
const long = (u, v, n, m, s) => { const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), h = (p, q) => hash2(((p % n) + n) % n, ((q % m) + m) % m, s); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
/** Кожен матеріал: [висота, світлість, шорсткість] у точці плитки. */
const LOOK = [
  (u, v) => { const h = weave(u, v, 64); return [h, 0.44 + h * 0.1 + (loop(u, v, 32, 3) - 0.5) * 0.1, 0.9]; },
  (u, v) => { const t = ((u + v) * 32) % 1, h = Math.sin(t * Math.PI) * (0.7 + 0.3 * loop(u, v, 64, 5)); return [h, 0.36 + h * 0.2 + (loop(u, v * 0.999, 64, 9) - 0.5) * 0.16, 0.86]; },
  (u, v) => { const x = u * 16, k = x % 1, y = v * 32 + Math.abs(k - 0.5) * 0.9, h = Math.sin(k * Math.PI) * (0.55 + 0.45 * Math.abs(S(y / 2))); return [h, 0.34 + h * 0.24, 0.95]; },
  (u, v) => { const h = weave(u, v, 64) * 0.55, g = Math.min((u * 16) % 1, (v * 16) % 1) < 0.13 ? 0.45 : 0; return [h + g, 0.46 + g * 0.1 + (loop(u, v, 24, 11) - 0.5) * 0.08, 0.84]; },
  (u, v) => { const h = weave(u, v, 64); return [h, 0.42 + h * 0.1 + (loop(u, v, 40, 13) - 0.5) * 0.1, 0.94 - h * 0.1]; },
  (u, v) => { const c = cells(u, v, 34, 17), f = fbm(u, v, 6, 19); return [c * 0.8 + f * 0.3, 0.4 + c * 0.12 + (f - 0.5) * 0.18, 0.66 - c * 0.14 + (f - 0.5) * 0.2]; },
  (u, v) => { const f = fbm(u, v, 12, 23), g = loop(u, v, 96, 29); return [f * 0.8 + g * 0.25, 0.47 + (f - 0.5) * 0.14, 0.5 + (f - 0.5) * 0.35]; },
  (u, v) => { const f = fbm(u, v, 10, 31), g = loop(u, v, 84, 37); return [g * 0.7, 0.48 + (f - 0.5) * 0.1, 0.58 + (f - 0.5) * 0.3]; },
  (u, v) => { const f = fbm(u, v, 22, 41), g = loop(u, v, 110, 43); return [f + g * 0.6, 0.36 + f * 0.2 + g * 0.08, 0.97]; },
  () => [0, 0.5, 0.62],
  (u, v) => { const r = fbm(u, v, 5, 51), b = fbm(u, v, 3, 57); let a = 0; for (let i = 0; i < 26; i++) { const q = hash2(i, 3, 61) * 6.283, X = hash2(i, 5, 61), Y = hash2(i, 7, 61), L = 0.03 + hash2(i, 9, 61) * 0.11, dx = ((u - X + 1.5) % 1) - 0.5, dy = ((v - Y + 1.5) % 1) - 0.5, l = dx * Math.cos(q) + dy * Math.sin(q), d = Math.abs(dy * Math.cos(q) - dx * Math.sin(q)); if (Math.abs(l) < L) a = Math.max(a, (1 - d / 0.0035) * (1 - (l / L) ** 2)); }
    const w = loop(u, v, 3, 71) * 0.3, k = 1 - (loop(u + w, v + u, 4, 73) * 2 - 1) ** 2, m = loop(u - v, v + w, 7, 79); const z = loop(u, v, 128, 83) * 0.6 + hash2(u * SIZE, v * SIZE, 89) * 0.4 - 0.5; return [r + z * 0.3, Math.max(0, a), b, Math.pow(k, 2.5) * 0.6 + m * 0.34 + 0.03 + z * 0.06]; },
  // камуфляж: великі плями, цифра, м'які переходи, очерет
  (u, v) => { const b = (n, s, t) => { const x = u + (loop(u, v, 9, s) - 0.5) * 0.09 + (loop(u, v, 24, s + 1) - 0.5) * 0.022, y = v + (loop(u, v, 9, s + 2) - 0.5) * 0.09 + (loop(u, v, 24, s + 3) - 0.5) * 0.022; return edge(loop(x, y * 1, n, s + 4) * 0.72 + loop(x, y, n * 2, s + 5) * 0.28, t, 0.008); }; return [b(5, 101, 0.52), b(5, 111, 0.575), b(6, 121, 0.64), 1]; },
  (u, v) => { const c = (n, s, t, m) => { const x = (Math.floor(u * n) + 0.5) / n, y = (Math.floor(v * n) + 0.5) / n; return loop(x, y, m, s) * 0.6 + loop(x, y, m * 2, s + 1) * 0.22 + hash2(x * n, y * n, s + 2) * 0.18 > t ? 1 : 0; }; return [c(64, 131, 0.5, 6), c(64, 141, 0.585, 7), c(64, 151, 0.655, 8), 1]; },
  (u, v) => { const x = u + (loop(u, v, 10, 161) - 0.5) * 0.05, f = (n, s) => loop(x, v, n, s) * 0.65 + loop(x, v, n * 3, s + 1) * 0.35; return [edge(f(4, 163), 0.5, 0.1), edge(f(7, 167), 0.62, 0.05), edge(loop(x, v, 9, 171) * 0.6 + loop(x, v, 26, 172) * 0.4, 0.7, 0.012), 1]; },
  (u, v) => { const r = (n, s, t) => { const x = u + (loop(u, v, 5, s) - 0.5) * 0.06 + (loop(u, v, 16, s + 9) - 0.5) * 0.02; return edge(long(x, v, n, 5, s) * 0.7 + long(x, v, n * 2, 11, s + 1) * 0.3, t, 0.012); }; return [r(16, 181, 0.5), r(18, 191, 0.6), r(22, 201, 0.68), 1]; },
];
let sheet = null;
/** Складає всі шари. Без браузера теж рахує (є тест). */
export function fabricData() {
  const mean = [], n = LOOK.length, D = new Uint8Array(SIZE * SIZE * 4 * n), H = new Float32Array(SIZE * SIZE), c = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  LOOK.forEach((f, k) => {
    const o = k * SIZE * SIZE * 4, sum = [0, 0], V = new Array(SIZE * SIZE); for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) { const q = f(i / SIZE, j / SIZE); V[j * SIZE + i] = q; H[j * SIZE + i] = q[0]; }
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const t = j * SIZE + i, a = o + t * 4, q = V[t]; if (k >= GRIME) { D[a] = c(q[0]); D[a + 1] = c(q[1]); D[a + 2] = c(q[2]); D[a + 3] = c(q[3]); continue; }
      const w = SIZE - 1, e = 1.1; D[a] = c(0.5 + (H[j * SIZE + ((i - 1) & w)] - H[j * SIZE + ((i + 1) & w)]) * 0.5 * e); D[a + 1] = c(0.5 + (H[((j - 1) & w) * SIZE + i] - H[((j + 1) & w) * SIZE + i]) * 0.5 * e); D[a + 2] = c(q[1]); D[a + 3] = c(q[2]); sum[0] += q[1]; sum[1] += q[2];
    }
    if (k < GRIME) mean.push(sum.map((v) => v / SIZE / SIZE));
  });
  return { data: D, size: SIZE, layers: n, mean };
}
const sheetTex = () => { if (sheet) return sheet; const { data, size, layers, mean } = fabricData(); sheet = new THREE.DataArrayTexture(data, size, size, layers); Object.assign(sheet, { userData: { mean }, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true }); return sheet; };

const glf = (l) => l.map((v) => v.toFixed(3)).join(','), N = FABRICS.length;
const lin = (h) => new THREE.Color(h), CL = Object.values(CAMOS), pals = [1, 2, 3, 4].map((i) => CL.map((c) => { const q = lin(c[i]), a = lin(c[1]); return i === 1 ? `vec3(${glf([a.r, a.g, a.b])})` : `vec3(${glf([q.r / a.r, q.g / a.g, q.b / a.b])})`; }));
const CAMO_HEAD = `uniform float uCamo; flat varying float vCamo; const float cLay[${CL.length}] = float[${CL.length}](${glf(CL.map((c) => CAMO + c[0]))}); const vec3 ${pals.map((p, i) => `cPal${i}[${CL.length}] = vec3[${CL.length}](${p.join(',')})`).join(', ')};`;
const HEAD = `${CAMO_HEAD} uniform highp sampler2DArray uSheet; uniform vec3 uWorn; uniform float uKind; flat varying float vKind; varying vec2 vSoil; varying vec3 vObjN;
const float fTile[${N}] = float[${N}](${glf(TILE)}), fDeep[${N}] = float[${N}](${glf(DEEP)}), fRub[${N}] = float[${N}](${glf(RUB)}), fFlex[${N}] = float[${N}](${glf(FLEX)}), fNick[${N}] = float[${N}](${glf(NICK)});`;
/* Проба фактури: площина, до якої поверхня повернута найбільше; шов між площинами губиться в дрібному плетиві. Плями й зморшки великі, тому їх кладемо навскіс одним полотном без швів. */
const PAINT = `int cK = int(vCamo + uCamo + .5) - 1; if (cK >= 0) { float cT = ${(1 / CAMO_TILE).toFixed(3)}; int cP = fA.y > max(fA.x, fA.z) * 1.6 ? 2 : fA.x > fA.z ? 1 : 0; vec2 cU = cP == 0 ? vObj.xy : cP == 1 ? vObj.zy + .31 : vObj.xz + .57, cX = cP == 0 ? fDx.xy : cP == 1 ? fDx.zy : fDx.xz, cY = cP == 0 ? fDy.xy : cP == 1 ? fDy.zy : fDy.xz; vec3 cM = textureGrad(uSheet, vec3(cU * cT, cLay[cK]), cX * cT, cY * cT).rgb; const vec3 cL = vec3(.3, .55, .15);
 vec3 cR = mix(mix(mix(vec3(1.), cPal1[cK], cM.r), cPal2[cK], cM.g), cPal3[cK], cM.b); diffuseColor.rgb *= mix(vec3(1.), cR, smoothstep(.36, .52, dot(vColor.rgb, cL) / dot(cPal0[cK], cL))); }`;
const BODY = `int fk = int(vKind + uKind + .5); vec3 fA = abs(vObjN), fDx = dFdx(vObj), fDy = dFdy(vObj); float fPix = max(dot(fDx, fDx), dot(fDy, fDy)), fT = 1. / fTile[fk]; vec4 fS = vec4(.5, .5, fMean[fk]); vec2 fX = vec2(0.), fY = vec2(0.); bool fNear = fPix * fT * fT < 1.4e-4;
 if (fNear) { vec2 fU; if (fA.z > fA.x && fA.z > fA.y) { fU = vObj.xy; fX = fDx.xy; fY = fDy.xy; } else if (fA.x > fA.y) { fU = vObj.zy; fX = fDx.zy; fY = fDy.zy; } else { fU = vObj.xz; fX = fDx.xz; fY = fDy.xz; } fX *= fT; fY *= fT; fS = textureGrad(uSheet, vec3(fU * fT, float(fk)), fX, fY); }
 vec4 fG = texture(uSheet, vec3((vObj.xy + vObj.z * vec2(.73, .41)) * 1.95, ${GRIME}.));
 ${PAINT}
 float fSkin = fk == ${FAB.skin} ? 0. : 1., fOld = (vSoil.y < .5 ? uWorn.x : uWorn.y) * fSkin, fFold = fFlex[fk], fGrit = fS.b + fG.r - .5;
 diffuseColor.rgb *= BASE * (.5 + fS.b) * (.72 + .56 * fG.r) * (1. + fFold * (.13 - .24 * fG.a));
 float fSun = fOld * smoothstep(.34, .68, fG.b) * (.35 + .65 * clamp(vObjN.y * 1.1 + .1, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))) * vec3(1.22, 1.16, 1.02) + .035, fSun * .55);
 EDGE float fScuff = clamp((fEdge * (.35 + fOld) + fG.a * fFold * .5 * fOld) * smoothstep(.36, .62, fGrit) + fG.g * fNick[fk] * (.25 + fOld), 0., 1.) * fRub[fk];
 diffuseColor.rgb = mix(diffuseColor.rgb, fk == ${FAB.shell} ? vec3(.27, .265, .25) : diffuseColor.rgb * 1.3 + vec3(.03, .026, .02), fScuff * .8);
 float fDirt = smoothstep(.0, .42, vSoil.x * (.42 + .9 * fOld) + fOld * .17 - fG.r * 1.15 + .33) * (.3 + .5 * fOld + .25 * vSoil.x) * fSkin;
 diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.072, .054, .034), vec3(.17, .135, .088), fS.b * .6 + .3 * fG.b), min(fDirt, .82));`;
const EDGE = 'float fEdge = smoothstep(30., 150., length(fwidth(vObjN)) / max(length(abs(fDx) + abs(fDy)), 1e-5));';
const GLOSS = `roughnessFactor = clamp(mix(fS.a, .97, clamp(fDirt, 0., 1.)) - fScuff * (fk == ${FAB.leather} ? -.15 : .12), .08, 1.);`;
/* Нахил у координатах кадру: напрямки плитки беремо з похідних, тож працює і на зігнутому скелетом тілі. */
const TILT = `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), q2 = cross(q1, normal), q3 = cross(normal, q0);
 float dt = dot(q0, q2), hF = fG.a * .014 * fFold; normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(hF) * q2 + dFdy(hF) * q3));
 if (fNear) { vec3 T = q2 * fX.x + q3 * fY.x, B = q2 * fX.y + q3 * fY.y; float m0 = max(dot(T, T), dot(B, B)); vec2 w0 = (fS.rg - .5) * 2. * fDeep[fk] * (1. - .6 * fDirt); normal = normalize(normal + (T * w0.x + B * w0.y) * (m0 > 0. ? inversesqrt(m0) : 0.) * faceDirection); } }`;

/** Додає стандартному матеріалу фактуру й знос. base: яскравість (сірий атлас тканини вдвічі темніший), edge: чи потирати ребра. */
function woven(mat, kind, worn, base, edge, camo) {
  const body = BODY.replace('BASE', base.toFixed(2)).replace('EDGE', edge ? EDGE : 'const float fEdge = 0.;'); detailed(mat, body); const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    old(s); Object.assign(s.uniforms, { uSheet: { value: sheetTex() }, uWorn: { value: new THREE.Vector3(...worn) }, uKind: { value: kind }, uCamo: { value: CAMO_ID[camo] ?? 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFab; flat varying float vKind; flat varying float vCamo; varying vec2 vSoil; varying vec3 vObjN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aFab.x; vCamo = floor(aFab.z / 4.); vSoil = vec2(aFab.y / 255., aFab.z - vCamo * 4.); vObjN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}\nconst vec2 fMean[${N}] = vec2[${N}](${sheet.userData.mean.map((m) => `vec2(${glf(m)})`).join(',')});`).replace('#include <roughnessmap_fragment>', GLOSS.replace('roughnessFactor =', 'float roughnessFactor =')).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${TILT}`);
  };
  mat.customProgramCacheKey = () => `woven${base}${edge}`; return mat;
}

/** Ступінь зносу речі 0..3 за її станом: нова теж не з полиці. */
export const wornOf = (it) => { const c = it?.cond ?? 100; return c > 70 ? 0 : c > 40 ? 1 : c > 15 ? 2 : 3; };
const AGE = [0.16, 0.42, 0.7, 1], made = {};
/** Тканина на тілі: знос верху, штанів і взуття окремо. kind потрібен лише речам без атрибута aFab. */
export const clothOf = (kind = 'cotton', top = 0, legs = top, feet = legs, camo = '') => (made[`${kind}${top}${legs}${feet}${camo}`] ??= woven(new THREE.MeshStandardMaterial({ vertexColors: true, map: clothMap, normalMap: bumpMap, normalScale: new THREE.Vector2(1, -1) }), FAB[kind], [AGE[top], AGE[legs], AGE[feet]], 1.95, false, camo));
/** Набір матеріалів для merge(): «matte» стає тканиною, шкірою, гумою чи фарбованим шоломом. */
export const gearMats = (kind = 'cordura', level = 0, camo = '') => (made[`g${kind}${level}${camo}`] ??= MATS.with(0, woven(new THREE.MeshStandardMaterial({ vertexColors: true }), FAB[kind], [AGE[level], AGE[level], AGE[level]], 1, true, camo)));

/** З чого пошито: решта верху й штанів це бавовна, взуття шкіряне, тверде спорядження з кордури. */
const MADE = {
  denim: 'jeans denim workpants', knit: 'sweater telnyashka beanie scarf woolgloves', wool: 'vatnyk wadded valenky ushanka furcoat wolfhat beret mittens trench suitjacket slacks pilotka furboots',
  ripstop: 'milcoat milpants ubacs combatpants fieldjacket gorka gorkapants softshell cargopants camoshorts tactee armorshirt kevjacket kevpants armorjacket armorpants stalkercoat stalkerpants mercjacket mercpants winterparka winterpants puffer bomber workjacket policejacket policepants firecoat firepants skipants panama taccap cap huntvest fishvest hivis exosuit exolegs',
  leather: 'leather leatherpants hidearmor hidepants leathervest leathergloves cowboyboots gloves seekerbelt belt ammobag1 ammobag2 ammobag3 gunholster knifesheath toolloop bandolier tankhelmet hunthat',
  rubber: 'raincoat rubberpants gumboots hazmat filmsuit filmpants liquidcoat liquidpants ecosuit ecopants barrier barrierpants sarcophag sarcopants sealboots wetsuit wetpants flippers rubbergloves sealgloves chemhood gasmask panomask hosemask rebreather respirator divemask leadapron scuba lifevest fireboots kneepads elbowpads',
  shell: 'helmet kevlar highcut opscore altyn sfera bastion hardhat motohelmet firehelmet weldmask hockeymask warmask irongrin skullmask petalmask',
}, KIND = Object.fromEntries(Object.entries(MADE).flatMap(([k, l]) => l.split(' ').map((id) => [id, k])));
export const fabricOf = (id, rest = 'cotton') => KIND[id] ?? rest;

/** Камуфляж спорядження й шапок (одягу: tp і pp у WEAR). Основний колір такої речі бере tone(id). */
const PAINTED = { flora: 'milpack platevest panama helmet sidebag smersh', pixel: 'raidpack chestrig gunnerrig kevlar highcut magpouch magpouch2 magpouch3', multi: 'assaultpack carrier opscore taccap', night: 'assaultvest bastion', urban: 'mur', reed: 'sniperrig framepack', desert: 'sfera' }, CAMOED = Object.fromEntries(Object.entries(PAINTED).flatMap(([k, l]) => l.split(' ').map((id) => [id, k])));
export const camoOf = (id) => CAMOED[id] ?? '', tone = (id, c) => CAMOS[CAMOED[id] ?? id]?.[1] ?? c;
/** Ставить усій сітці матеріал і бруд: soil(x, y, z) 0..1; camo: назва камуфляжу або (x, y, z) => назва. */
export function stamp(g, kind, zone = 0, soil = null, camo = '') {
  const p = g.attributes.position, a = new Uint8Array(p.count * 4), k = FAB[kind]; for (let i = 0; i < p.count; i++) { a[i * 4] = typeof kind === 'function' ? FAB[kind(p.getX(i), p.getY(i), p.getZ(i))] : k; if (soil) a[i * 4 + 1] = Math.max(0, Math.min(255, soil(p.getX(i), p.getY(i), p.getZ(i)) * 255)); a[i * 4 + 2] = zone + 4 * (CAMO_ID[typeof camo === 'function' ? camo(p.getX(i), p.getY(i), p.getZ(i)) : camo] ?? 0); }
  g.setAttribute('aFab', new THREE.BufferAttribute(a, 4)); return g;
}
const ramp = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** Де на одязі осідає бруд: манжети, лікті, поділ; коліна, зад і холоші. */
export const SOIL = {
  top: (x, y, z) => { const ax = Math.abs(x); return Math.max(ramp(0.3, 0.37, ax) * 0.8, ramp(0.24, 0.28, ax) * ramp(0.34, 0.3, ax) * ramp(0, 0.05, z) * 0.7, ramp(1.03, 0.9, y) * 0.55, 0.16); },
  legs: (x, y, z) => Math.max(ramp(0.42, 0.06, y) * 0.95, ramp(0.13, 0.04, Math.hypot(y - 0.5, x * 0)) * ramp(0.02, -0.05, z) * 0.85, ramp(0.14, 0.05, Math.abs(y - 0.86)) * ramp(0.04, 0.1, z) * 0.5, 0.16),
  feet: (x, y) => ramp(0.03, -0.07, y) * 0.95 + 0.15,
};
