import * as THREE from 'three';
import { RIFTS, riftsNear } from '../sim/rift.js';

/*
 * Зсуви на екрані. Кожен вид має ґрунт (пляма, що лежить на рельєфі) і частинки; рух рахує шейдер.
 * 0 паморозь: іній і крижаний пил до середини; 1 сухий грім: обпалені кола, розряди; 2 німе коло: попіл завис у повітрі, усе сіре; 3 легкий вир: листя й камінці по спіралі вгору.
 */
const ORDER = ['frost', 'static', 'hush', 'lift'], COUNT = [230, 130, 210, 260], FAR = 85;
const NOISE = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); } float fb(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }';
const shared = { t: { value: 0 }, day: { value: new THREE.Color('#fff') }, px: { value: 900 } };
const groundMat = (k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -120, uniforms: { ...shared, live: { value: 1 } }, defines: { K: k },
  vertexShader: 'varying vec2 q; varying float far; void main(){ q = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4(position, 1.); far = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec2 q; varying float far; uniform float t, live; uniform vec3 day; ${NOISE}
    void main(){ float r = length(q), a = atan(q.y, q.x), e = r + (fb(q * 4. + 7.) - .5) * .45; vec3 c; float o;
      #if K == 0
        float f = fb(q * 9.), v = 1. - smoothstep(.0, .05, abs(n(q * 14.) - .5)); c = mix(vec3(.62, .76, .84), vec3(.95, .98, 1.), f + v * .5) * day; o = smoothstep(1., .35, e) * (.45 + .5 * f + v * .35);
      #elif K == 1
        float ring = smoothstep(.09, .0, abs(fract(e * 3.2 - .1) - .5)) , w = abs(n(vec2(a * 3., r * 7.)) - .5); c = mix(vec3(.05, .045, .04), vec3(.16, .13, .1), fb(q * 12.)) * day; o = smoothstep(1., .5, e) * (.35 + ring * .55);
        float vein = smoothstep(.035, 0., w) * smoothstep(1., .3, r) * step(.55, h(vec2(floor(t * 9.), floor(a * 2.)))) * live; c += vec3(.45, .75, 1.) * vein * 1.6; o = max(o, vein * .8);
      #elif K == 2
        c = mix(vec3(.2), vec3(.44, .43, .45), fb(q * 7.)) * day; o = smoothstep(1., .55, e) * .8; o *= .75 + .25 * step(.5, n(q * 60.));
      #else
        float s = sin(a * 3. + r * 11. - t * 1.4) * .5 + .5; c = mix(vec3(.3, .23, .15), vec3(.52, .43, .3), s * .6 + fb(q * 11.) * .5) * day; o = smoothstep(1., .45, e) * (.45 + .5 * s);
      #endif
      o *= smoothstep(${FAR}., 55., far); gl_FragColor = vec4(c, clamp(o, 0., .95));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
const dustMat = (k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, R: { value: RIFTS[ORDER[k]].r }, live: { value: 1 } }, defines: { K: k },
  vertexShader: `attribute float id; uniform float t, R, px, live; varying float o, w; varying vec2 spin; float h(float n){ return fract(sin(n * 91.7) * 4375.5); }
    void main(){ float a = h(id) * 6.283, r = sqrt(h(id + .3)), u = h(id + .7), z = h(id + .9), s = .02; vec3 p; o = 1.; w = z;
      #if K == 0
        float l = fract(u + t * (.05 + z * .05)); r = mix(1., .08, l) * (.6 + r * .4); a += l * 2.4; p = vec3(cos(a) * r * R, .05 + z * z * 1.9 + sin(t + u * 9.) * .08, sin(a) * r * R); o = sin(l * 3.14) * .85; s = .018 + z * .034; if (id < 60.) { s = .9 + z * 1.1; o *= .17; p.y *= .4; }
      #elif K == 1
        a += t * (.4 + z) * (z > .5 ? 1. : -1.); p = vec3(cos(a) * r * R, .04 + u * .5 + abs(sin(t * 7. + z * 40.)) * .25, sin(a) * r * R); s = .02 + z * .022; o = .9 * live; if (id < 14.) { s = .35 + z * .6; p.y = .1 + u * .5; o = .5 * live * step(.8, h(id + floor(t * (7. + z * 6.)))); w = 0.; }
      #elif K == 2
        p = vec3(cos(a) * r * R, .15 + u * 2.9, sin(a) * r * R) + .02 * vec3(sin(t * .3 + z * 9.), cos(t * .23 + z * 5.), 0.); s = .022 + z * .045; o = .95;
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
      #else
        q = mat2(spin.x, -spin.y, spin.y, spin.x) * q; a = step(abs(q.x) * (1. + w * 1.7) + abs(q.y) * .9, .9); c = mix(vec3(.42, .33, .16), vec3(.36, .4, .2), w) * (day * .95 + .03);
      #endif
      gl_FragColor = vec4(c, a * o); if (gl_FragColor.a < .01) discard;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
// Німе коло: повітря трохи темніше, край видно, коли дивитися впритул до межі
const domeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: shared, vertexShader: 'varying float f; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vec3 m = normalize(normalMatrix * normal); f = 1. - abs(dot(normalize(p.xyz), m)); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float f; uniform vec3 day; void main(){ gl_FragColor = vec4(vec3(.1, .1, .12) * day, .04 + .42 * f * f * smoothstep(1., .72, f)); }' });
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
    if (k === 2) { const d = new THREE.Mesh(this.dome, domeMat); d.scale.setScalar(a.r); d.renderOrder = 2; root.add(d); } this.scene.add(root); return { root, ground, dust, a };
  }
  zap(e) { this.bolts.push({ a: [e.from.x, e.from.y + 0.1, e.from.z], b: [e.x, e.y, e.z], t: 0.32 }); }
  update(world, cam, sky, dt, t, fov, height) {
    shared.t.value = t; shared.px.value = height / Math.tan(fov * Math.PI / 360); shared.day.value.copy(sky.hemi.color).multiplyScalar(0.05 + sky.day * 0.42).add(new THREE.Color().copy(sky.sun.color).multiplyScalar(sky.day * 0.4));
    if ((this.in -= dt) < 0) { this.in = 0.5; this.list = riftsNear(world, cam.x, cam.z, FAR); const seen = new Set(); for (const a of this.list) { seen.add(a.id); if (!this.live.has(a.id)) this.live.set(a.id, this.build(a)); } for (const [id, v] of this.live) if (!seen.has(id)) { this.scene.remove(v.root); v.ground.geometry.dispose(); v.ground.material.dispose(); v.dust.material.dispose(); this.live.delete(id); } }
    const l = []; for (const v of this.live.values()) if (v.a.kind === 'static') {
      const on = !((world.spent?.get(v.a.id) ?? -1) > world.ticks); v.ground.material.uniforms.live.value = v.dust.material.uniforms.live.value = on ? 1 : 0.15; if (!on) continue;
      for (let i = Math.random() < 0.75 ? 2 : 0; i--;) { const p = () => { const q = Math.random() * 6.283, r = Math.random() * v.a.r * 0.9, x = v.a.x + Math.cos(q) * r, z = v.a.z + Math.sin(q) * r; return [x, this.map.terrain.height(x, z) + 0.04 + Math.random() * Math.random() * 1.9, z]; }, s = p(), e = p(); if (Math.hypot(s[0] - e[0], s[2] - e[2]) < 3.2) { bolt(l, s, e, 0.3); bolt(l, s, e, 0.12); }; }
    }
    for (const q of this.bolts) { q.t -= dt; for (let i = 0; i < 3; i++) bolt(l, q.a, q.b, 0.55); } this.bolts = this.bolts.filter((q) => q.t > 0);
    this.arcs.visible = l.length > 0; if (l.length) { const p = this.arcs.geometry.attributes.position; p.array.set(l.slice(0, p.array.length)); p.needsUpdate = true; this.arcs.geometry.setDrawRange(0, Math.min(l.length, p.array.length) / 3); }
    let near = { frost: 0, static: 0, hush: 0, lift: 0 }; for (const a of this.list) near[a.kind] = Math.max(near[a.kind], 1 - Math.hypot(a.x - cam.x, a.z - cam.z) / (a.r + 12)); this.near = near;
  }
}
