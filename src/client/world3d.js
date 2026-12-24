import * as THREE from 'three';
import { P, ball, cyl, merge, MATS } from './parts.js';
import { hash2 } from '../sim/rng.js';

/* Дощ, вогнища й кинуте каміння. */
const DROPS = 2600, BOX = 26;
const fireGeo = () => merge([...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283; return P('matte', ball(0.085 + hash2(i, 1, 2) * 0.03, 1), ['#77736a', '#68645c', '#858076'][i % 3], [Math.cos(a) * 0.4, 0.04, Math.sin(a) * 0.4], [i, i * 2, 0], [1.1, 0.8, 1]); }), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 6.283; return P('wood', cyl(0.03, 0.04, 0.5, 8), i % 2 ? '#3b2a1c' : '#241a13', [Math.cos(a) * 0.13, 0.17, Math.sin(a) * 0.13], [Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75]); }), P('matte', cyl(0.33, 0.35, 0.03, 16), '#1c1916', [0, 0.015, 0])]);

export class World3D {
  constructor(scene, map) {
    this.scene = scene; this.map = map; this.fires = new Map(); this.stones = new Map(); this.geo = fireGeo(); this.stoneGeo = merge([P('matte', ball(0.045, 1), '#8a877f', [0, 0, 0], [0, 0, 0], [1.2, 0.8, 1])]);
    const n = DROPS, pos = new Float32Array(n * 6), g = new THREE.BufferGeometry(); this.seed = Array.from({ length: n }, () => [Math.random() * BOX, Math.random() * 14, Math.random() * BOX, 0.8 + Math.random() * 0.4]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b9c7d0', transparent: true, opacity: 0.32, depthWrite: false })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    this.light = new THREE.PointLight('#ff9340', 0, 17, 1.7); scene.add(this.light); // одне світло на найближче вогнище, щоб не перезбирати матеріали
    this.flame = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; varying float s; void main(){ u = uv; s = position.x * 7. + position.z * 5.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u; varying float s; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
        void main(){ float x = (u.x - .5) * 2., y = u.y; float w = n(vec2(u.x * 4. + s, y * 3. - t * 3.2)) * .6 + n(vec2(u.x * 9., y * 6. - t * 5.)) * .4; float a = smoothstep(.05, .55, (1. - y) * (1.3 - abs(x) * (1.05 + y * 1.1)) - (1. - w) * .5 * (y + .2)); a *= smoothstep(0., .08, y); vec3 c = mix(vec3(1., .2, .02), vec3(1., .78, .3), a); gl_FragColor = vec4(c * a * 1.5, a); }` });
  }
  update(world, cam, dt, t, fx) {
    this.flame.uniforms.t.value = t;
    // Дощ навколо камери; під дахом краплі не падають
    const k = world.weather.rain; this.rain.visible = k > 0.03;
    if (this.rain.visible) {
      const a = this.rain.geometry.attributes.position.array, n = Math.floor(DROPS * Math.min(1, k * 1.1)), roofs = this.map.buildings.filter((b) => b.inside && Math.hypot(b.x - cam.x, b.z - cam.z) < 32).map((b) => b.inside), wrap = (v, m) => ((v % m) + m) % m;
      for (let i = 0; i < n; i++) {
        const s = this.seed[i], x = cam.x - BOX / 2 + wrap(s[0] - cam.x, BOX), z = cam.z - BOX / 2 + wrap(s[2] - cam.z, BOX), y = cam.y - 5 + wrap(s[1] - t * 13 * s[3] - cam.y, 14), hid = roofs.some((r) => x > r.minX - 0.4 && x < r.maxX + 0.4 && z > r.minZ - 0.4 && z < r.maxZ + 0.4), o = i * 6;
        a[o] = x; a[o + 1] = hid ? -99 : y; a[o + 2] = z; a[o + 3] = x + 0.03; a[o + 4] = hid ? -99 : y + 0.42; a[o + 5] = z + 0.02;
      }
      this.rain.geometry.setDrawRange(0, n * 2); this.rain.geometry.attributes.position.needsUpdate = true; this.rain.material.opacity = 0.16 + k * 0.2;
    }
    let best = 60, lit = null; const ids = new Set();
    for (const f of world.fires) {
      ids.add(f.id); let m = this.fires.get(f.id);
      if (!m) { m = new THREE.Group(); const b = new THREE.Mesh(this.geo, MATS); b.castShadow = b.receiveShadow = true; m.add(b); m.fl = new THREE.Group(); for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.35).translate(0, 0.68, 0), this.flame); q.rotation.y = i * 1.05; m.fl.add(q); } m.add(m.fl); m.position.set(f.x, f.y, f.z); this.scene.add(m); this.fires.set(f.id, m); }
      const on = f.fuel > 0, d = Math.hypot(f.x - cam.x, f.z - cam.z), s = Math.min(1, 0.45 + f.fuel / 120); m.fl.visible = on; m.fl.scale.set(s, s * (0.9 + Math.sin(t * 9 + f.id) * 0.06), s);
      if (on && d < best) { best = d; lit = f; } if (on && d < 60 && Math.random() < dt * 5) fx.smoke(f.x, f.y + 0.7, f.z, '#6d6a66', 0.35, 2.6, 1.1, 0.3);
    }
    for (const [id, m] of this.fires) if (!ids.has(id)) { this.scene.remove(m); this.fires.delete(id); }
    this.near = lit ? Math.max(0, 1 - best / 16) : 0; this.light.intensity = lit ? 26 * (0.85 + Math.sin(t * 13) * 0.07 + Math.sin(t * 31) * 0.08) : 0; if (lit) this.light.position.set(lit.x, lit.y + 0.65, lit.z);
    const seen = new Set(); for (const s of world.stones) { seen.add(s.id); let m = this.stones.get(s.id); if (!m) { m = new THREE.Mesh(this.stoneGeo, MATS); m.castShadow = true; this.scene.add(m); this.stones.set(s.id, m); } m.position.set(s.x, s.y + 0.03, s.z); if (!s.grounded) m.rotation.x += dt * 12; }
    for (const [id, m] of this.stones) if (!seen.has(id)) { this.scene.remove(m); this.stones.delete(id); }
  }
}
