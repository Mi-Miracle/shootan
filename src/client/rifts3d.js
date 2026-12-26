import * as THREE from 'three';
import { RIFTS, riftsNear } from '../sim/rift.js';

/*
 * Зсуви на екрані. Кожен вид має ґрунт (пляма, що лежить на рельєфі) і частинки; рух рахує шейдер.
 * 0 паморозь: іній і крижаний пил до середини; 1 сухий грім: обпалені кола, розряди; 2 німе коло: попіл завис у повітрі, усе сіре; 3 легкий вир: листя й камінці по спіралі вгору;
 * 4 жар-яма: тріщини жевріють, від руху б'є полум'я; 5 гніт: земля вдавлена, порох падає й повзе до середини; 6 калюжа булькає; 7 луна: дзеркальні лусочки й тонка плівка, що переливається.
 * live: 1 діє, менше: вщух після болта. boil: полум'я Жар-ями.
 */
const ORDER = ['frost', 'static', 'hush', 'lift', 'burn', 'press', 'acid', 'echo'], COUNT = [230, 130, 210, 260, 300, 240, 170, 150], FAR = 85;
const NOISE = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); } float fb(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }';
const shared = { t: { value: 0 }, day: { value: new THREE.Color('#fff') }, px: { value: 900 } };
const groundMat = (k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -120, uniforms: { ...shared, live: { value: 1 }, boil: { value: 0 } }, defines: { K: k },
  vertexShader: 'varying vec2 q; varying float far; void main(){ q = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4(position, 1.); far = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec2 q; varying float far; uniform float t, live, boil; uniform vec3 day; ${NOISE}
    void main(){ float r = length(q), a = atan(q.y, q.x), e = r + (fb(q * 4. + 7.) - .5) * .45; vec3 c; float o;
      #if K == 0
        float f = fb(q * 9.), v = 1. - smoothstep(.0, .05, abs(n(q * 14.) - .5)); c = mix(vec3(.62, .76, .84), vec3(.95, .98, 1.), f + v * .5) * day; o = smoothstep(1., .35, e) * (.45 + .5 * f + v * .35);
      #elif K == 1
        float ring = smoothstep(.09, .0, abs(fract(e * 3.2 - .1) - .5)) , w = abs(n(vec2(a * 3., r * 7.)) - .5); c = mix(vec3(.05, .045, .04), vec3(.16, .13, .1), fb(q * 12.)) * day; o = smoothstep(1., .5, e) * (.35 + ring * .55);
        float vein = smoothstep(.035, 0., w) * smoothstep(1., .3, r) * step(.55, h(vec2(floor(t * 9.), floor(a * 2.)))) * live; c += vec3(.45, .75, 1.) * vein * 1.6; o = max(o, vein * .8);
      #elif K == 2
        c = mix(vec3(.2), vec3(.44, .43, .45), fb(q * 7.)) * day; o = smoothstep(1., .55, e) * .8; o *= .75 + .25 * step(.5, n(q * 60.));
      #elif K == 3
        float s = sin(a * 3. + r * 11. - t * 1.4) * .5 + .5; c = mix(vec3(.3, .23, .15), vec3(.52, .43, .3), s * .6 + fb(q * 11.) * .5) * day; o = smoothstep(1., .45, e) * (.45 + .5 * s);
      #elif K == 4
        float f = fb(q * 8.), v = 1. - smoothstep(.0, .055, abs(n(q * 7. + f) - .5)), glow = (.35 + .3 * sin(t * 1.7 + f * 9.) + boil * 1.8) * smoothstep(1., .25, e) * live; c = mix(vec3(.035, .03, .028), vec3(.2, .16, .13), f) * day + vec3(1.5, .42, .08) * v * glow + vec3(.8, .22, .04) * boil * smoothstep(.8, .1, r); o = smoothstep(1., .55, e) * .92;
      #elif K == 5
        float w = sin(r * 26. + t * 3.2 * live) * .5 + .5, f = fb(q * 10.); c = mix(vec3(.07, .06, .055), vec3(.36, .31, .26), w * .5 + f * .4) * day * (.25 + .8 * r); o = smoothstep(1., .72, e) * (.72 + .25 * w * (1. - r));
      #elif K == 6
        vec2 u = q * 5.; float f = fb(u + vec2(t * .05, 0.)), cell = 0.; for (int i = 0; i < 3; i++) { vec2 g = u * (1. + float(i) * .55) + float(i) * 7.3, k = floor(g); float s = h(k), l = fract(t * (.25 + s * .4) + s * 9.); cell = max(cell, smoothstep(.05, .0, abs(length(fract(g) - .5) - l * .34)) * (1. - l) * step(.45, s)); }
        float shine = smoothstep(.62, .7, f); c = (mix(vec3(.1, .2, .03), vec3(.34, .55, .06), f) + shine * vec3(.3, .4, .15) + cell * vec3(.4, .55, .2)) * (day + .07 * live); o = smoothstep(.86, .74, e) * .96; c *= .55 + .45 * smoothstep(.86, .6, e);
      #else
        float w = sin(r * 17. - t * 2.1) * sin(r * 5. + a * 2. + t * .6); vec3 iris = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + r * 1.3 - t * .07 + fb(q * 3.) * .8)); c = mix(vec3(.5, .54, .58), iris, .45) * (day * .85 + .06); o = smoothstep(1., .5, e) * (.1 + .42 * smoothstep(.55, 1., w)) ;
      #endif
      #if K != 1
        o *= .4 + .6 * live;
      #endif
      o *= smoothstep(${FAR}., 55., far); gl_FragColor = vec4(c, clamp(o, 0., .95));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
const dustMat = (k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, R: { value: RIFTS[ORDER[k]].r }, live: { value: 1 }, boil: { value: 0 } }, defines: { K: k },
  vertexShader: `attribute float id; uniform float t, R, px, live, boil; varying float o, w; varying vec2 spin; float h(float n){ return fract(sin(n * 91.7) * 4375.5); }
    void main(){ float a = h(id) * 6.283, r = sqrt(h(id + .3)), u = h(id + .7), z = h(id + .9), s = .02; vec3 p; o = 1.; w = z;
      #if K == 0
        float l = fract(u + t * (.05 + z * .05)); r = mix(1., .08, l) * (.6 + r * .4); a += l * 2.4; p = vec3(cos(a) * r * R, .05 + z * z * 1.9 + sin(t + u * 9.) * .08, sin(a) * r * R); o = sin(l * 3.14) * .85; s = .018 + z * .034; if (id < 60.) { s = .9 + z * 1.1; o *= .17; p.y *= .4; }
      #elif K == 1
        a += t * (.4 + z) * (z > .5 ? 1. : -1.); p = vec3(cos(a) * r * R, .04 + u * .5 + abs(sin(t * 7. + z * 40.)) * .25, sin(a) * r * R); s = .02 + z * .022; o = .9 * live; if (id < 14.) { s = .35 + z * .6; p.y = .1 + u * .5; o = .5 * live * step(.8, h(id + floor(t * (7. + z * 6.)))); w = 0.; }
      #elif K == 2
        p = vec3(cos(a) * r * R, .15 + u * 2.9, sin(a) * r * R) + .02 * vec3(sin(t * .3 + z * 9.), cos(t * .23 + z * 5.), 0.); s = .022 + z * .045; o = .95;
      #elif K == 4
        if (id < 170.) { float l = fract(u + t * (.9 + z * .9)); r = sqrt(r) * (.62 - .3 * l); a += sin(t * 3. + z * 20.) * .3; p = vec3(cos(a) * r * R, l * (2.2 + z * 3.4), sin(a) * r * R); s = (.95 - .55 * l) * (.55 + z * .7); o = boil * smoothstep(0., .1, l) * smoothstep(1., .35, l) * .55; w = l; }
        else { float l = fract(u + t * (.12 + z * .2)); p = vec3(cos(a) * r * R + sin(t + z * 30.) * .15, .05 + l * (1.1 + boil * 4.), sin(a) * r * R); s = .012 + z * .02; o = (1. - l) * live; w = -1.; }
      #elif K == 5
        if (id < 130.) { float l = fract(u + t * (.55 + z * .5) * live); p = vec3(cos(a) * r * R * .8, 3.4 * (1. - l * l), sin(a) * r * R * .8); s = .018 + z * .03; o = smoothstep(0., .25, l) * .85; } else { float l = fract(u + t * (.2 + z * .2) * live); r = mix(1., .06, l * l); p = vec3(cos(a) * r * R, .04 + .05 * z, sin(a) * r * R); s = .025 + z * .05; o = smoothstep(0., .15, l) * smoothstep(1., .9, l); }
      #elif K == 6
        float l = fract(u + t * (.3 + z * .5)); if (id < 90.) { p = vec3(cos(a) * r * R * .75, .03 + l * .06, sin(a) * r * R * .75); s = (.03 + z * .1) * smoothstep(0., .8, l); o = step(l, .93) * live; } else { l = fract(u + t * (.06 + z * .08)); p = vec3(cos(a) * r * R * .8 + l * .5, .1 + l * 1.7, sin(a) * r * R * .8); s = .4 + l * .9; o = sin(l * 3.14) * .13 * live; w = 2.; }
      #elif K == 7
        a += t * (.06 + z * .1) * (z > .5 ? 1. : -1.); p = vec3(cos(a) * r * R, .15 + u * 2.4 + sin(t * .7 + z * 20.) * .12, sin(a) * r * R); s = .03 + z * .06; o = .25 + .75 * pow(abs(sin(t * (.8 + z) + u * 20.)), 5.); o *= .3 + .7 * live;
      #else
        float l = fract(u + t * (.1 + z * .12)), q = l * l; r = mix(.95, .22, sqrt(l)) * (.5 + r * .5); a += t * (1.1 + l * 2.6) + l * 5.; p = vec3(cos(a) * r * R, .05 + q * 6.5, sin(a) * r * R); s = .03 + z * .06; o = smoothstep(0., .08, l) * smoothstep(1., .75, l);
      #endif
      float g = t * (2. + z * 5.) * (K == 2 ? .05 : 1.) + z * 9.; spin = vec2(cos(g), sin(g)); vec4 m = modelViewMatrix * vec4(p, 1.); o *= smoothstep(${FAR}., 45., -m.z); gl_Position = projectionMatrix * m; gl_PointSize = clamp(s * px / -m.z, 1., 400.); }`,
  fragmentShader: `varying float o, w; varying vec2 spin; uniform vec3 day; uniform float t;
    void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), a; vec3 c;
      #if K == 0
        a = smoothstep(1., .1, r); c = vec3(.86, .95, 1.) * (day * .8 + .12);
      #elif K == 1
        a = smoothstep(1., .2, r); c = mix(vec3(.5, .8, 1.) * 1.3, vec3(.25, .22, .18) * day, step(.4, w));
      #elif K == 2
        q = mat2(spin.x, -spin.y, spin.y, spin.x) * q; a = step(abs(q.x) + abs(q.y) * (1.2 + w * 1.6), .9); c = mix(vec3(.13), vec3(.42), w) * day;
      #elif K == 4
        a = smoothstep(1., .0, r); c = w < 0. ? vec3(1.6, .6, .12) : mix(vec3(1.9, 1.1, .35), vec3(1.1, .22, .04), clamp(w * 1.5 + r * .4, 0., 1.)); a *= a;
      #elif K == 5
        a = step(max(abs(q.x), abs(q.y)), .8); c = mix(vec3(.1, .085, .075), vec3(.36, .31, .26), w) * day;
      #elif K == 6
        if (w > 1.5) { a = smoothstep(1., .0, r); c = vec3(.55, .75, .2) * (day * .8 + .05); } else { a = smoothstep(1., .9, r) * (.3 + .7 * smoothstep(.5, 1., r)) + smoothstep(.3, .1, length(q - vec2(-.35, -.4))); c = vec3(.62, .85, .25) * (day + .08); }
      #elif K == 7
        q = mat2(spin.x, -spin.y, spin.y, spin.x) * q; a = step(abs(q.x) * (1.4 + w) + abs(q.y) * .85, .85); c = (.6 + .4 * cos(6.283 * (vec3(0., .33, .67) + w + t * .1))) * (day * 1.1 + .1);
      #else
        q = mat2(spin.x, -spin.y, spin.y, spin.x) * q; a = step(abs(q.x) * (1. + w * 1.7) + abs(q.y) * .9, .9); c = mix(vec3(.42, .33, .16), vec3(.36, .4, .2), w) * (day * .95 + .03);
      #endif
      gl_FragColor = vec4(c, a * o); if (gl_FragColor.a < .01) discard;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
// Німе коло: повітря трохи темніше, край видно, коли дивитися впритул до межі
const domeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: shared, vertexShader: 'varying float f; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vec3 m = normalize(normalMatrix * normal); f = 1. - abs(dot(normalize(p.xyz), m)); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float f; uniform vec3 day; void main(){ gl_FragColor = vec4(vec3(.1, .1, .12) * day, .04 + .42 * f * f * smoothstep(1., .72, f)); }' });
// Луна: плівка, що переливається, помітна лише по краю
const filmMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: shared, vertexShader: 'varying float f; varying vec3 v; void main(){ v = position; vec3 w = position * (1. + .03 * sin(position.y * 9.)); vec4 p = modelViewMatrix * vec4(w, 1.); vec3 m = normalize(normalMatrix * normal); f = 1. - abs(dot(normalize(p.xyz), m)); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float f; varying vec3 v; uniform vec3 day; uniform float t; void main(){ float b = sin(v.y * 7. + t * .8 + sin(v.x * 4. + t * .5) * 1.5); vec3 c = .55 + .45 * cos(6.283 * (vec3(0., .33, .67) + f * 1.2 + b * .18 - t * .06)); gl_FragColor = vec4(c * (day + .05), .02 + .36 * pow(f, 2.5) * (.6 + .4 * b)); }' });
const boltMat = new THREE.LineBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
const ids = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('id', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => i + 1), 1)); return g; };
/** Ламана блискавка між двома точками, дописує відрізки в масив. */
function bolt(out, a, b, sway) { let p = a; const n = 7; for (let i = 1; i <= n; i++) { const k = i / n, j = i === n ? 0 : sway, q = a.map((v, c) => v + (b[c] - v) * k + (Math.random() - 0.5) * j); out.push(...p, ...q); p = q; } }

export class Rifts3D {
  constructor(scene, map) { this.scene = scene; this.map = map; this.live = new Map(); this.points = COUNT.map(ids); this.bolts = []; this.in = 0; this.list = []; this.arcs = this.lines(400); this.dome = new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2 + 0.12); }
  lines(n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const m = new THREE.LineSegments(g, boltMat); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; this.scene.add(m); return m; }
  build(a) {
    const k = ORDER.indexOf(a.kind), root = new THREE.Group(), R = a.r * 1.12, g = new THREE.PlaneGeometry(R * 2, R * 2, 18, 18).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, this.map.terrain.height(a.x + P.getX(i), a.z + P.getZ(i)) - a.y + 0.11);
    const ground = new THREE.Mesh(g, groundMat(k)), dust = new THREE.Points(this.points[k], dustMat(k)); g.computeBoundingSphere(); ground.renderOrder = 1; dust.renderOrder = 2; dust.frustumCulled = false; root.add(ground, dust); root.position.set(a.x, a.y, a.z);
    if (k === 2) { const d = new THREE.Mesh(this.dome, domeMat); d.scale.setScalar(a.r); d.renderOrder = 2; root.add(d); } if (k === 7) { const d = new THREE.Mesh(this.dome, filmMat); d.scale.set(a.r * 0.9, 2.9, a.r * 0.9); d.renderOrder = 2; root.add(d); } this.scene.add(root); return { root, ground, dust, a };
  }
  zap(e) { this.bolts.push({ a: [e.from.x, e.from.y + 0.1, e.from.z], b: [e.x, e.y, e.z], t: 0.32 }); }
  update(world, cam, sky, dt, t, fov, height) {
    shared.t.value = t; shared.px.value = height / Math.tan(fov * Math.PI / 360); shared.day.value.copy(sky.hemi.color).multiplyScalar(0.05 + sky.day * 0.42).add(new THREE.Color().copy(sky.sun.color).multiplyScalar(sky.day * 0.4));
    if ((this.in -= dt) < 0) { this.in = 0.5; this.list = riftsNear(world, cam.x, cam.z, FAR); const seen = new Set(); for (const a of this.list) { seen.add(a.id); if (!this.live.has(a.id)) this.live.set(a.id, this.build(a)); } for (const [id, v] of this.live) if (!seen.has(id)) { this.scene.remove(v.root); v.ground.geometry.dispose(); v.ground.material.dispose(); v.dust.material.dispose(); this.live.delete(id); } }
    const l = []; for (const v of this.live.values()) {
      const on = !((world.spent?.get(v.a.id) ?? -1) > world.ticks), U = [v.ground.material.uniforms, v.dust.material.uniforms], hot = (world.flares?.get(v.a.id) ?? -9) > world.ticks ? 1 : 0; v.k = v.k === undefined ? 1 : v.k + ((on ? 1 : 0.15) - v.k) * Math.min(1, dt * 5); v.boil = (v.boil ?? 0) + (hot - (v.boil ?? 0)) * Math.min(1, dt * (hot ? 14 : 4)); for (const u of U) { u.live.value = v.k; u.boil.value = v.boil; } if (!on || v.a.kind !== 'static') continue;
      for (let i = Math.random() < 0.75 ? 2 : 0; i--;) { const p = () => { const q = Math.random() * 6.283, r = Math.random() * v.a.r * 0.9, x = v.a.x + Math.cos(q) * r, z = v.a.z + Math.sin(q) * r; return [x, this.map.terrain.height(x, z) + 0.04 + Math.random() * Math.random() * 1.9, z]; }, s = p(), e = p(); if (Math.hypot(s[0] - e[0], s[2] - e[2]) < 3.2) { bolt(l, s, e, 0.3); bolt(l, s, e, 0.12); }; }
    }
    for (const q of this.bolts) { q.t -= dt; for (let i = 0; i < 3; i++) bolt(l, q.a, q.b, 0.55); } this.bolts = this.bolts.filter((q) => q.t > 0);
    this.arcs.visible = l.length > 0; if (l.length) { const p = this.arcs.geometry.attributes.position; p.array.set(l.slice(0, p.array.length)); p.needsUpdate = true; this.arcs.geometry.setDrawRange(0, Math.min(l.length, p.array.length) / 3); }
    const near = Object.fromEntries(ORDER.map((k) => [k, 0])); for (const a of this.list) near[a.kind] = Math.max(near[a.kind], 1 - Math.hypot(a.x - cam.x, a.z - cam.z) / (a.r + 12)); this.near = near;
  }
}
