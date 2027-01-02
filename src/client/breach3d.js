import * as THREE from 'three';
import { BREACH } from '../sim/config.js';
import { BEASTS, FOLK, HEARTITEMS, inPocket, kindAt } from '../sim/breachdata.js';
import { RootView, rock } from './root3d.js';
import { gateNear } from '../sim/breach.js';
import { SPECIES } from '../sim/animals.js';
import { makeAnimal } from './animals3d.js';
import { Folk } from './folk3d.js';
import { Mover } from './moves.js';
import { P, ball, box, cyl, merge } from './parts.js';
import { PROPS } from './props3d.js';
import { wreckGeo } from './vehicles3d.js';

/*
 * Розлом на екрані: сам портал (BreachView) і моделі «Замерзлого селища».
 * Крижані люди й звірі: справжні тіла гри, поставлені в одну мить записаного руху й запечені в нерухому сітку (frozen), тому коштують стільки ж, скільки камінь.
 * Матеріал ice у parts.js: сам вкривається інеєм зверху, колір вершин це те, що вмерзло всередину.
 */
const R = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const flat = (g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('normal'); q.computeVertexNormals(); return q; };
/** Кристал: шестигранний стовп із гострим верхом, нахилений від точки основи. */
const BLUE = ['#5f9fbe', '#4b8cae', '#79b3cb', '#3f7c9f'];
function spike(k, r, h, [x, y, z], lean = 0, dir = 0, color = BLUE[k & 3]) {
  const top = 0.24 + R(k) * 0.22, w = 0.62 + R(k + 5) * 0.2, n = 5 + (k & 1), a = flat(cyl(r * w, r, h * (1 - top), n).translate(0, h * (1 - top) / 2, 0)), b = flat(new THREE.ConeGeometry(r * w, h * top, n).translate(0, h * (1 - top / 2), 0));
  return [a, b].map((g) => { g.rotateY(R(k + 3) * 3).rotateX(lean).rotateY(dir).translate(x, y, z); return P('ice', g, color); });
}
/** Купа кристалів: n стовпів, вищі посередині. */
const cluster = (s, n, R0, r, h, lean) => merge(Array.from({ length: n }, (_, i) => { const a = i * 2.399 + s, d = i ? Math.sqrt(i / n) * R0 : 0, k = 1 - (d / R0) * 0.5; return spike(s * 17 + i, r * (0.65 + R(s * 9 + i) * 0.5), h * k * (0.62 + R(s * 5 + i) * 0.38), [Math.sin(a) * d, -0.6, Math.cos(a) * d], lean * (0.25 + d / R0) * (0.6 + R(i + s) * 0.6), a); }).flat());

/** Запікає тіло в позі, у якій воно стоїть, в одну нерухому геометрію. dye(r, g, b) це колір того, що в кризі. */
function frozen(root, skip = new Set(), dye = null) {
  root.updateMatrixWorld(true); const out = [], v = new THREE.Vector3(), n = new THREE.Vector3(), N3 = new THREE.Matrix3();
  root.traverse((o) => {
    if (!o.isMesh || skip.has(o)) return; for (let q = o; q; q = q.parent) if (!q.visible) return; const g = o.geometry, p = g.attributes.position, N = g.attributes.normal, c = g.attributes.color, count = p.count, A = new Float32Array(count * 3), B = new Float32Array(count * 3), C = new Float32Array(count * 3); N3.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(p, i); n.fromBufferAttribute(N, i);
      if (o.isSkinnedMesh) { n.multiplyScalar(0.01).add(v); o.applyBoneTransform(i, v); o.applyBoneTransform(i, n); n.sub(v); v.applyMatrix4(o.matrixWorld); n.transformDirection(o.matrixWorld); } else { v.applyMatrix4(o.matrixWorld); n.applyMatrix3(N3).normalize(); }
      v.toArray(A, i * 3); n.toArray(B, i * 3); if (c && !dye) { C[i * 3] = c.getX(i); C[i * 3 + 1] = c.getY(i); C[i * 3 + 2] = c.getZ(i); } else C.set(dye ?? [0.2, 0.17, 0.14], i * 3);
    }
    let q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(A, 3)); q.setAttribute('normal', new THREE.BufferAttribute(B, 3)); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2)); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (g.index) { q.setIndex(g.index.clone()); q = q.toNonIndexed(); } q.userData.m = 'ice'; out.push(q);
  });
  return out;
}
/** Крига довкола ніг: статуя вмерзла в землю. */
const crust = (s, w, l, k = 5) => Array.from({ length: k }, (_, i) => { const a = i / k * 6.283 + R(s + i) * 0.8; return spike(s * 7 + i, 0.06 + R(s + i * 3) * 0.05, 0.14 + R(s * 3 + i) * 0.26, [Math.sin(a) * w, -0.05, Math.cos(a) * l], 0.35 + R(i + s) * 0.4, a); }).flat();

/** Ким були люди селища і в яку мить їх спіймав холод: одяг, рух, мить, поворот голови й нахили поверх. */
const MEN = [
  [{ wear: 'vatnyk workpants kirza ushanka' }, 'sprint', 0.12, { head: 0.7 }],
  [{ wear: 'puffer jeans hiking beanie', she: 1, tress: 'bob' }, 'sprint', 0.36, {}],
  [{ wear: 'workjacket workpants workboots cap' }, 'jog', 0.2, { head: -0.9 }],
  [{ wear: 'sweater slacks shoes beanie', she: 1, tress: 'bun' }, 'sprint', 0.5, { lean: -0.16 }],
  [{ wear: 'denim jeans boots beanie' }, 'knock', 0.28, {}],
  [{ wear: 'fieldjacket workpants boots ushanka' }, 'jog', 0.45, { head: 0.5 }],
  [{ wear: 'milcoat milpants boots ushanka gloves' }, 'hit', 0.16, { shield: 1 }],
  [{ wear: 'medcoat slacks shoes beanie', she: 1, tress: 'bun' }, 'low', 0.2, { cower: 1 }],
  [{ wear: 'gorka gorkapants boots beret gloves' }, 'walk', 0.3, { reach: 1 }],
  [{ wear: 'vatnyk wadded kirza cap' }, 'kneel', 0.6, { shield: 1 }],
  [{ wear: 'fieldjacket milpants kirza ushanka' }, 'talk', 0.9, {}],
  [{ wear: 'hoodie trackpants sneakers beanie', she: 1, tress: 'bob' }, 'talk', 2.1, { head: -0.3 }],
];
function man(k) {
  const [L, clip, t, o] = MEN[k], f = new Folk({ id: `ice${k}`, kind: 'ice', x: 0, y: 0, z: 0, yaw: 0, look: { hair: '#3a2d22', face: k % 3, ...L } }), h = f.h, b = h.b; new Mover().play(clip, 0, { at: t }).pose(h);
  const turn = (n, x = 0, y = 0, z = 0) => b[n].quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))), set = (n, x, y = 0, z = 0) => b[n].rotation.set(x, y, z);
  if (o.head) { turn('neck', 0, o.head * 0.4); turn('head', 0, o.head * 0.6); } if (o.lean) { turn('spine', o.lean); turn('chest', o.lean); }
  if (o.shield) { set('armL', 1.95, 0, 0.3); set('foreL', 1.1, 0, 0.5); set('armR', 1.75, 0, -0.25); set('foreR', 1.2, 0, -0.6); turn('head', 0.1, 0.45); turn('chest', 0.12); } // затуляється руками
  if (o.cower) { set('armL', 2.5, 0, 0.1); set('foreL', 1.9, 0, 0.4); set('armR', 2.5, 0, -0.1); set('foreR', 1.9, 0, -0.4); turn('head', -0.5); } // присідає, сховавши голову
  if (o.reach) { set('armR', 1.5, 0, 0.1); set('foreR', 0.12); turn('head', -0.05); }
  f.root.rotation.y = 0; return merge([...frozen(f.root, new Set([h.eyes, h.hair].filter(Boolean))), ...crust(k + 1, 0.24, 0.3)]);
}
const COAT = { deer: [0.2, 0.11, 0.05], cow: [0.16, 0.13, 0.1], horse: [0.12, 0.07, 0.04], wolf: [0.13, 0.13, 0.13], dog: [0.18, 0.13, 0.08], fox: [0.42, 0.14, 0.03], hare: [0.24, 0.21, 0.17], chicken: [0.5, 0.3, 0.16], boar: [0.07, 0.055, 0.045] };
function beast(type = 'deer', act = 'run', t = 0.2) {
  const a = makeAnimal(type, 0.2), G = a.go, C = a.M.clips; G.play(C[act] ? act : 'run', 0, { at: +t * (C[act] ?? C.run).len, loop: true }); const N = G.now; a.list[0].position.set(a.home.x + N[0], a.home.y + N[1], a.home.z + N[2]); a.list.forEach((b, q) => b.quaternion.fromArray(N, 3 + q * 4)); a.root.scale.setScalar(SPECIES[type].size ?? 1);
  const g = frozen(a.root, new Set(), COAT[type]), small = ['hare', 'chicken', 'fox'].includes(type); a.dispose(); return merge([...g, ...crust(type.length, small ? 0.1 : 0.3, small ? 0.16 : 0.55, 4)]);
}

Object.assign(PROPS, {
  icespire: (k = 0) => cluster(+k + 1, 8, 3.1, 1.75, 27, 0.16), icewall: (k = 0) => cluster(+k + 11, 8, 1.55, 0.82, 7.2, 0.3),
  iceburst: (k = 0) => merge(Array.from({ length: 5 }, (_, i) => spike(+k * 11 + i + 60, 0.13 + R(i + +k) * 0.12, 1.5 + R(i * 3 + +k) * 1.7, [(i - 2) * 0.24, -0.25, R(i + 8) * 0.3 - 0.15], 0.5 + R(i * 7 + +k) * 0.45, (i - 2) * 0.28)).flat()), // спершу назовні, +z: від Серця
  iceshard: (k = 0) => merge(Array.from({ length: 3 }, (_, i) => spike(+k * 5 + i + 90, 0.035 + R(i + +k) * 0.05, 0.16 + R(i * 2 + +k) * 0.34, [(i - 1) * 0.11, -0.05, R(i + +k * 3) * 0.16], 0.5 * R(i + 4), i * 2.1)).flat()),
  icealtar: () => merge([...spike(3, 0.62, 1.02, [0, -0.02, 0]).slice(0, 1), P('ice', flat(cyl(0.5, 0.62, 1.02, 6).translate(0, 0.51, 0)), '#4f97bb'), ...Array.from({ length: 7 }, (_, i) => spike(i + 30, 0.11, 0.5 + R(i) * 0.5, [Math.sin(i * 0.9) * 0.62, -0.1, Math.cos(i * 0.9) * 0.62], 0.5, i * 0.9)).flat()]),
  icelake: () => { const g = new THREE.RingGeometry(0.01, 1, 56, 8).rotateX(-Math.PI / 2), p = g.attributes.position, k = (x, z) => Math.hypot(x, z); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), s = 14.2 + Math.sin(a * 3 + 1) * 0.8 + Math.sin(a * 7) * 0.5; p.setXYZ(i, x * s, -0.12 * Math.max(0, k(x, z) - 0.9) * 10 * 0.5, z * s); } const q = P('ice', g, '#04121c'), C = q.attributes.color, Q = q.attributes.position; for (let i = 0; i < Q.count; i++) { const e = Math.max(0, Math.min(1, (k(Q.getX(i), Q.getZ(i)) - 10.5) / 3)); C.setXYZ(i, 0.002 + e * 0.5, 0.006 + e * 0.56, 0.012 + e * 0.64); } return merge([q]); }, // чорна крига, до берега під снігом
  icepost: () => merge([P('wood', box(0.13, 1.15, 0.13), '#6b5a46', [0, 0.52, 0]), P('wood', box(2, 0.1, 0.035), '#75634d', [1, 0.86, 0]), P('wood', box(2, 0.1, 0.035), '#6e5c47', [1, 0.44, 0]), ...Array.from({ length: 6 }, (_, i) => P('ice', flat(new THREE.ConeGeometry(0.022, 0.12 + R(i) * 0.16, 5).rotateX(Math.PI)), BLUE[2], [0.2 + i * 0.32, 0.76 - R(i) * 0.06, 0]))]),
  icecar: () => { const g = wreckGeo(), q = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); q.clearGroups(); q.userData = { m: 'ice' }; return merge([q, ...Array.from({ length: 9 }, (_, i) => spike(i + 40, 0.12 + R(i) * 0.1, 0.5 + R(i * 3) * 0.7, [(i % 2 ? 1 : -1) * 0.92, -0.1, -2 + i * 0.5], 0.5, i % 2 ? 1.57 : -1.57)).flat()]); },
  icebird: (k = 0) => { const up = +k ? 0.55 : -0.25, D = '#26323a'; return merge([P('ice', ball(0.09, 2), D, [0, 0, 0], [0, 0, 0], [0.8, 0.75, 2]), P('ice', ball(0.05, 1), D, [0, 0.03, -0.2]), P('ice', flat(new THREE.ConeGeometry(0.02, 0.07, 4).rotateX(-Math.PI / 2)), '#8a7f5a', [0, 0.03, -0.28]), P('ice', box(0.1, 0.012, 0.16), D, [0, 0, 0.22]), ...[-1, 1].flatMap((s) => [P('ice', box(0.34, 0.014, 0.17), D, [s * 0.2, Math.sin(up) * 0.16, 0], [0, 0, s * up]), P('ice', box(0.3, 0.012, 0.12), D, [s * 0.48, Math.sin(up) * 0.36, 0.05], [0, s * -0.35, s * up * 0.4])])]); },
  icefolk: (k = 0) => man(+k), icebeast: beast,
});
/** Усі статуї світу: назви моделей, щоб приготувати їх, поки гравець ще йде до порталу. */
const STATUES = [...new Set([...FOLK.map((f) => `icefolk:${f[0]}`), ...BEASTS.map((b) => `icebeast:${b[0]}:${b[1]}:${b[2]}`)])];

// ---------- портал ----------
const NOISE = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); } float fb(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }';
const U = { t: { value: 0 }, wide: { value: 1 }, warm: { value: 0 }, day: { value: 1 } }, W = 7, H = 6.4;
/** Тріщина: край ламаний і тремтить, усередині глибина, що пливе разом із поглядом, по краю біле світло. */
const tear = () => new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2 - 0.35, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
  vertexShader: 'varying vec2 q; varying vec3 e; void main(){ q = position.xy; vec4 w = modelMatrix * vec4(position, 1.); e = transpose(mat3(modelMatrix)) * (w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec2 q; varying vec3 e; uniform float t, wide, warm; ${NOISE}
    void main(){ float y = clamp((q.y + .15) / 5.1, 0., 1.), zig = abs(fract(q.y * .62 + .2) - .5) * 2., mid = (zig - .5) * .42 + (abs(fract(q.y * 1.9) - .5) - .25) * .22 + (fb(vec2(q.y * 2.3, t * .12)) - .5) * .25;
      float w = 1.2 * wide * pow(max(0., sin(3.1416 * pow(y * .94 + .06, .82))), .85) * (.72 + .5 * n(vec2(q.y * 2.6, 7.)) ) + (fb(vec2(q.y * 9., t * .7)) - .5) * .12;
      float d = w - abs(q.x - mid); vec3 r = normalize(e); vec2 in1 = q + r.xy / max(.25, abs(r.z)) * 1.4, in2 = q + r.xy / max(.25, abs(r.z)) * 4.5; float a = atan(in1.y - 2.4, in1.x), l = length(in1 - vec2(0., 2.4));
      float s1 = fb(vec2(a * 1.4 + l * 1.5 - t * .22, l * 1.3 - t * .35)), s2 = fb(in2 * .55 + vec2(t * .05, -t * .03)), vein = smoothstep(.06, 0., abs(n(in1 * 2.1 + s2 * 2.) - .5)), k = h(floor(in2 * 5.)), star = step(.95, k) * smoothstep(.16, .03, length(fract(in2 * 5.) - .5)) * (.6 + .4 * sin(t * 2. + k * 900.));
      vec3 cold = mix(vec3(.002, .012, .04), vec3(.04, .2, .42), smoothstep(.25, .75, s1)) + vec3(.4, .75, 1.) * (vein * .22 + pow(s2, 5.) * 2.2) + star * .9, heat = mix(vec3(.012, .014, .008), vec3(.3, .24, .1), smoothstep(.25, .75, s1)) + vec3(.9, .75, .45) * (vein * .18 + pow(s2, 5.) * 2.2);
      vec3 c = mix(cold, heat, warm); float edge = exp(-max(d, 0.) * 11.); c += mix(vec3(.75, .95, 1.), vec3(1., .93, .75), warm) * edge * 1.7; float on = smoothstep(-.02, .03, d), halo = exp(-max(-d, 0.) * 3.2) * .55 * smoothstep(${(W / 2).toFixed(1)}, ${(W / 2 - 1).toFixed(1)}, abs(q.x)) * smoothstep(${(H - 0.35).toFixed(2)}, ${(H - 1.6).toFixed(1)}, q.y) * smoothstep(0., .25, wide);
      float branch = smoothstep(.035, 0., abs(n(q * vec2(2.2, 1.6) + 11.) - .5)) * exp(-max(-d, 0.) * 1.7) * .9 * step(d, 0.) * step(.45, n(q * 3.1 + floor(t * 7.))) * smoothstep(0., .25, wide); // розколини в повітрі довкола
      vec3 rim = mix(vec3(.5, .85, 1.), vec3(1., .85, .55), warm); gl_FragColor = vec4(mix(rim * (1. + branch), c, on), max(on * .97, max(halo * .6, branch)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
const dust = (n) => { const g = new THREE.BufferGeometry(), id = new Float32Array(n); for (let i = 0; i < n; i++) id[i] = i; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1)); return g; };
const DOT = 'gl_FragColor = vec4(tone, o * smoothstep(.5, .1, length(gl_PointCoord - .5)));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';
/** Сніжинки, яких тягне в тріщину. */
const breath = () => new THREE.Points(dust(190), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, px: { value: 800 } },
  vertexShader: 'attribute float id; uniform float t, px, wide; varying float o; float h(float n){ return fract(sin(n * 91.7) * 4375.5); } void main(){ float a = h(id) * 6.283, l = fract(h(id + .3) + t * (.05 + h(id + .5) * .09)), r = mix(5.5, .25, l * l), y = mix(.15 + h(id + .8) * 3.4, 2.1, l * l); a += l * 2.6; vec4 p = modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.); o = sin(l * 3.14) * .9 * smoothstep(0., .2, wide); gl_PointSize = px * (.025 + h(id + .9) * .03) / max(.3, -p.z); gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying float o; uniform float warm, day; void main(){ vec3 tone = mix(vec3(.8, .93, 1.), vec3(1., .9, .7), warm) * (.35 + .65 * day); ${DOT} }` }));
/** Сніг, що завис у повітрі світу Розлому: кожна сніжинка має своє нерухоме місце, довкола камери їх видно завжди. */
const HANG = 30, still = () => { const g = dust(2600), P0 = g.attributes.position; for (let i = 0; i < P0.count; i++) P0.setXYZ(i, R(i) * HANG, R(i + 0.37) * HANG, R(i + 0.71) * HANG); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 800 }, dusk: { value: 0 }, t: { value: 0 }, eye: { value: new THREE.Vector3() } },
  vertexShader: `attribute float id; uniform float px, dusk, t; uniform vec3 eye; varying float o; void main(){ vec3 w = eye + mod(position + dusk * vec3(sin(t * .3 + id) * .6, t * (.25 + fract(id * .37) * .5), cos(t * .2 + id)) - eye, ${HANG}.) - ${HANG / 2}.; vec4 p = viewMatrix * vec4(w, 1.); float d = -p.z; o = smoothstep(${HANG / 2}., 9., length(w - eye)) * smoothstep(.25, .8, d) * .85; gl_PointSize = px * (.011 + fract(id * .618) * .02) / max(.3, d); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying float o; uniform float dusk; void main(){ vec3 tone = mix(vec3(.72, .84, .95), vec3(1., .52, .16), dusk); ${DOT} }` })); m.frustumCulled = false; return m; };
/** Іній на землі довкола порталу. */
const rime = () => new THREE.Mesh(new THREE.PlaneGeometry(15, 15, 20, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -120, uniforms: U,
  vertexShader: 'varying vec2 q; varying float far; void main(){ q = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4(position, 1.); far = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec2 q; varying float far; uniform float t, warm, day, wide; ${NOISE} void main(){ float r = length(q), e = r + (fb(q * 5. + 3.) - .5) * .6, f = fb(q * 11.), v = smoothstep(.05, 0., abs(n(q * 17.) - .5)); vec3 c = mix(vec3(.5, .64, .74), vec3(.9, .96, 1.), f + v * .4) * (.06 + .6 * day) + vec3(.25, .6, .85) * exp(-r * 5.5) * wide * (.8 + .2 * sin(t * 1.9)); gl_FragColor = vec4(c, smoothstep(1., .3, e) * (.5 + .4 * f + v * .3) * (1. - warm) * smoothstep(150., 90., far));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));

/** Світло Серця: сяйво довкола й тонкий промінь угору, який видно з усього селища. Стоїть обличчям до камери. */
const beacon = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 46).translate(0, 22, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec2 q; uniform float t; void main(){ float beat = .8 + .2 * pow(.5 + .5 * sin(t * 1.9), 3.), x = abs(q.x), core = exp(-dot(q, q) * 9.) * .8 + exp(-length(q) * 3.2) * .4 * smoothstep(1.5, .6, length(q)), ray = step(0., q.y) * (exp(-x * 26.) * .9 + exp(-x * 5.) * .16) * smoothstep(1.5, .8, x) * smoothstep(44., 2., q.y); gl_FragColor = vec4(mix(vec3(.35, .8, 1.), vec3(.9, 1., 1.), core) * (core + ray) * beat, 1.);\n#include <colorspace_fragment>\n}' })); m.visible = false; m.renderOrder = 5; return m; };

export class BreachView {
  constructor(scene, map, propMats, propGeo) {
    this.map = map; this.propGeo = propGeo; this.scene = scene; this.root = new THREE.Group(); this.tear = tear(); this.breath = breath(); this.rime = rime(); this.key = ''; this.wide = 0; this.near = 0; this.warmed = 0;
    this.chips = Array.from({ length: 11 }, (_, i) => { const g = merge(spike(i + 200, 0.07 + R(i) * 0.12, 0.45 + R(i * 2) * 0.9, [0, 0, 0])); g.translate(0, -0.4, 0); const m = new THREE.Mesh(g, propMats); m.castShadow = true; m.userData.a = i / 11 * 6.283; m.userData.g = [g, null]; this.root.add(m); return m; }); // уламки повітря кружляють довкола
    this.beam = beacon(); this.seek = 0; scene.add(this.beam); this.tear.renderOrder = 3; this.breath.renderOrder = 4; this.breath.frustumCulled = false; this.root.add(this.tear, this.breath); this.root.visible = this.rime.visible = false; this.still = still(); this.still.visible = false; scene.add(this.root, this.rime, this.still);
  }
  /** px: висота полотна в точках. Повертає { near: 0..1 як близько портал, x, y, z }. */
  update(world, cam, dt, t, day, px = 900) {
    const inner = inPocket(cam.x), g = gateNear(world, cam.x), b = world.breach, d = g ? Math.hypot(g.x - cam.x, g.z - cam.z) : 1e9, on = d < 420; this.still.visible = inner; if (inner) { this.still.material.uniforms.eye.value.copy(cam); this.still.material.uniforms.px.value = px; }
    if ((this.seek -= dt) < 0) { this.seek = 0.3; this.core = null; for (const l of world.loot.values()) if (HEARTITEMS.includes(l.it.item) && Math.hypot(l.x - cam.x, l.z - cam.z) < 400) { this.core = l; break; } } { const l = this.core, B = this.beam; B.visible = !!l; if (l) { B.position.set(l.x, l.y + 0.12, l.z); B.rotation.y = Math.atan2(cam.x - l.x, cam.z - l.z); U.t.value = t; } }
    this.deep ??= new RootView(this.scene, this.map); this.deep.update(world, cam, dt, t); const root = inner ? kindAt(cam.x) === 'root' : b?.kind === 'root'; this.still.material.uniforms.dusk.value = root ? 1 : 0; this.still.material.uniforms.t.value = t; if (!inner && !root && d < 90 && this.warmed < STATUES.length) this.propGeo(STATUES[this.warmed++]); // по одній статуї за кадр, щоб перехід не завмирав
    this.near = on ? Math.max(0, 1 - d / 34) : 0; this.root.visible = this.rime.visible = on; if (!on) { this.key = ''; return; }
    if (root !== this.dark) { this.dark = root; this.chips.forEach((m, i) => { m.geometry = m.userData.g[+root] ??= merge([rock(i + 200, 0.1 + R(i) * 0.14, 0.45 + R(i * 2) * 0.7, [0, -0.3, 0])]); }); } // довкола Розлому до Кореня кружляє не крига, а чорний камінь
    const key = `${g.n}|${inner}`; if (key !== this.key) { this.key = key; this.wide = 0; this.root.position.set(g.x, g.y, g.z); this.root.rotation.y = g.yaw; this.rime.position.set(g.x, 0, g.z); const q = this.rime.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, this.map.terrain.height(g.x + q.getX(i), g.z + q.getZ(i)) + 0.03); q.needsUpdate = true; this.rime.geometry.computeBoundingSphere(); }
    const end = b.phase === 'closing' ? Math.max(0.12, Math.min(1, b.t / BREACH.close)) * (0.9 + Math.sin(t * 17) * 0.07) : 1; this.wide += (end - this.wide) * Math.min(1, dt * 1.6); Object.assign(this, { x: g.x, y: g.y + 2, z: g.z }); U.t.value = t; U.wide.value = this.wide; U.warm.value = inner || root ? 1 : 0; U.day.value = inner ? 0.7 : day; this.breath.material.uniforms.px.value = px;
    this.chips.forEach((m, i) => { const a = m.userData.a + t * 0.07 * (i % 2 ? 1 : -1), r = 1.9 + R(i + 3) * 1.1; m.position.set(Math.sin(a) * r, 0.9 + R(i * 5) * 3.6 + Math.sin(t * 0.6 + i) * 0.14, Math.cos(a) * r * 0.55); m.rotation.set(t * 0.13 + i, t * 0.09 * (i % 3 - 1), i * 1.3); });
  }
}

