import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../sim/rng.js';
import { sunAngle } from '../sim/config.js';

const C = (h) => new THREE.Color(h);
// Небо похмуре навіть у ясний день: бліда блакить між сірими хмарами (так просив власник), барви кадру приглушує ще й grade.js.
// Кольори за висотою сонця: [висота, зеніт, обрій, світло, сила світла, небесне світло, сила]
const KEYS = [
  [-0.3, C('#0a1322'), C('#1b2938'), C('#8fabd4'), 0.85, C('#55698a'), 1.0],
  [-0.08, C('#101a2b'), C('#3b3d47'), C('#8fabd4'), 0.5, C('#5b6880'), 1.0],
  [0.06, C('#414f5c'), C('#a98a6c'), C('#e8a878'), 1.0, C('#98959a'), 1.4],
  [0.28, C('#5d7584'), C('#a5a79e'), C('#eed9b8'), 1.75, C('#a6afb1'), 1.65],
  [1.0, C('#5b7485'), C('#a2a8a5'), C('#ebe2d0'), 2.1, C('#abb4b6'), 1.75],
];

export class Sky {
  constructor(scene) {
    this.scene = scene; this.horizon = C('#fff'); this.top = C('#fff'); this.day = 1; this.haze = 0.0038; // густина серпанку в ясний день
    scene.fog = new THREE.FogExp2('#fff', 0.0038);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0004; s.normalBias = 0.05; this.setShadowRange(65);
    this.hemi = new THREE.HemisphereLight('#fff', '#8a8068', 1);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.u = { top: { value: this.top }, hor: { value: this.horizon }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: C('#fff') }, night: { value: 0 }, t: { value: 0 }, storm: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, hor, sunDir, sunCol; uniform float night, t, storm;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fb(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }
        void main(){
          vec3 v = normalize(d); float y = max(v.y, 0.);
          vec3 c = mix(hor, top, pow(smoothstep(0., .75, y), .6));
          float s = max(dot(v, sunDir), 0.);
          c += sunCol * (pow(s, 1400.) * 2.5 + pow(s, 24.) * .16) * (1. - night);
          vec3 moon = normalize(vec3(-sunDir.x, max(.35, -sunDir.y), -sunDir.z)); float m = max(dot(v, moon), 0.);
          c += vec3(.75,.82,.95) * (smoothstep(.99965, .99975, m) + pow(m, 260.) * .12) * night;
          if (v.y > .02) {
            vec2 p = v.xz / (v.y + .12) * 1.3 + t * .004; float cb = fb(p), cl = smoothstep(.39, .72, cb) * smoothstep(.0, .2, v.y);
            vec2 sp = vec2(atan(v.x, v.z) * 110., v.y * 130.), g = floor(sp); c += step(.982, h(g)) * smoothstep(.16, .05, length(fract(sp) - .5)) * (.3 + h(g + 7.)) * smoothstep(.4, 1., night) * (1. - cl);
            c = mix(c, mix(mix(hor * 1.08 + sunCol * .05, top * .82, smoothstep(.5, .85, cb + .22 * fb(p * 2.3 + 5.)) * .8), hor * .8, night), cl * mix(.88, .75, night)); // хмари з темним черевом
          }
          if (storm > .01) { // заграва: зелено-золоті завіси над фіолетовим небом
            vec2 p = v.xz / (v.y + .25); float w = fb(p * 1.1 + t * .05) * 3.4, band = pow(.5 + .5 * sin(p.x * 2.1 + p.y * 1.3 + w + t * .35), 3.), ray = .55 + .45 * n(vec2(atan(v.x, v.z) * 26. + t * 1.6, t * .8));
            vec3 a = mix(vec3(.1, .9, .5), vec3(1., .62, .12), smoothstep(.25, .8, fb(p * .8 - t * .03))); c = mix(c, vec3(.13, .05, .2) + hor * .35, storm * .75); c += a * band * ray * smoothstep(-.02, .3, v.y) * storm * (.85 + .25 * sin(t * 5.3)); c = max(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1. + storm * .7), 0.); // grade.js приглушує барви, а заграва має лишитись яскравою
          }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.under = 0; this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
  }
  /** S: { range, map, every } або null: без тіней. */
  setShadows(S) { this.sun.castShadow = !!S; if (!S) return; const s = this.sun.shadow; if (s.mapSize.x !== S.map) { s.mapSize.set(S.map, S.map); s.map?.dispose(); s.map = null; } this.setShadowRange(S.range); }
  setShadowRange(r) { this.range = r; const c = this.sun.shadow.camera; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 260 }); c.updateProjectionMatrix(); }

  update(hour, focus, t, weather = {}, storm = 0) {
    if (this.ice) { hour = 8; storm = 0; t = 0; this.bolt = 0; }
    const fog = weather.fog ?? 0, flakes = weather.snowing ?? 0, rain = Math.max(weather.rain ?? 0, flakes * 0.75, fog * 0.6), snow = weather.snow ?? 0; this.rain = rain;
    const a = sunAngle(hour), el = Math.sin(a), dir = new THREE.Vector3(Math.cos(a) * 0.9, el, 0.42).normalize();
    let i = 0; while (i < KEYS.length - 2 && el > KEYS[i + 1][0]) i++;
    const A = KEYS[i], B = KEYS[i + 1], k = clamp((el - A[0]) / (B[0] - A[0]), 0, 1);
    this.top.lerpColors(A[1], B[1], k); this.horizon.lerpColors(A[2], B[2], k);
    this.sun.color.lerpColors(A[3], B[3], k); this.sun.intensity = lerp(A[4], B[4], k);
    this.hemi.color.lerpColors(A[5], B[5], k); this.hemi.intensity = lerp(A[6], B[6], k);
    this.day = smoothstep(-0.12, 0.2, el); this.env = lerp(0.07, 0.5, this.day); this.scene.environmentIntensity = this.env;
    if (this.ice) { dir.set(-0.42, 0.34, -0.84).normalize(); this.top.set('#16283c'); this.horizon.set('#7793aa'); this.sun.color.set('#cfe2ff'); this.sun.intensity = 1.5; this.hemi.color.set('#9fbdd8'); this.hemi.intensity = 1.15; this.day = 0.75; this.env = this.scene.environmentIntensity = 0.42; } // світ Розлому: сутінки, що застигли назавжди
    if (this.root) { const b = this.beat ?? 0; dir.set(0.5, 0.3, -0.8).normalize(); this.top.set('#1a0f12').lerp(C('#7a3a12'), b * 0.5); this.horizon.set('#6b4a31').lerp(C('#d07a2c'), b * 0.6); this.sun.color.set('#ffc58a'); this.sun.intensity = 1.25 + b; this.hemi.color.set('#b98f6c'); this.hemi.intensity = 1 + b * 0.8; this.day = 0.6; this.env = this.scene.environmentIntensity = 0.36; } // Корінь Каменя: іржавий присмерк, що спалахує з кожним ударом
    if (rain > 0) { const g = lerp(0.05, 0.19, this.day), c = new THREE.Color(g * 0.95, g, g * 1.05); this.top.lerp(c.clone().multiplyScalar(0.8), rain * 0.9); this.horizon.lerp(c, rain * 0.85); this.sun.intensity *= 1 - rain * 0.72; this.hemi.intensity *= 1 - rain * 0.28; }
    if (fog > 0.01 || flakes > 0.01) { const g = lerp(0.045, 0.5, this.day), c = new THREE.Color(g * 0.97, g, g * 1.02), k = Math.max(fog * 0.85, flakes * 0.55); this.horizon.lerp(c, k); this.top.lerp(c, k * 0.9); this.sun.intensity *= 1 - fog * 0.6; } this.hemi.intensity *= 1 + snow * 0.18; // сніг відбиває небо
    if (this.bolt > 0) { this.bolt = Math.max(0, this.bolt - 0.045); const f = this.bolt * (0.6 + 0.4 * Math.sin(t * 90)); this.hemi.intensity += f * 5; this.horizon.lerp(C('#cdd6f2'), f * 0.55); this.top.lerp(C('#aab6e0'), f * 0.6); }
    this.u.storm.value = storm * (1 + (this.flash ?? 0) ** 2 * 1.6); if (storm > 0) { const F = (this.flash ?? 0) ** 2, f = 0.9 + 0.1 * Math.sin(t * 5.3) + F * 2.4; this.horizon.lerp(C('#6b7a3c'), storm * 0.6); this.top.lerp(C('#2a1a3d'), storm * 0.8); this.sun.color.lerp(C('#c9e07a'), storm); this.sun.intensity = lerp(this.sun.intensity, 1.5 * f, storm); this.hemi.color.lerp(C('#9ad08c'), storm * 0.8); this.hemi.intensity = lerp(this.hemi.intensity, 1.7 * f, storm); }
    if (this.under > 0.01) { const u = this.under; this.hemi.intensity *= 1 - u * 0.8; this.env *= 1 - u * 0.72; this.scene.environmentIntensity = this.env; this.sun.intensity *= 1 - u * 0.9; } // у підвалі небо не світить
    if (this.deep > 0.01) { const u = 1 - this.deep * (this.lit ? 0.72 : 0.93); this.hemi.intensity *= u; this.env *= u; this.scene.environmentIntensity = this.env; this.sun.intensity *= 1 - this.deep; } // лабораторія: сама темрява
    this.scene.fog.density = this.haze * (1 + rain * 1.63) + (fog ** 1.5 * 0.034 + flakes * (0.005 + (weather.wind ?? 0) * 0.021)) * (1 - (this.deep ?? 0));
    if (this.ice) this.scene.fog.density = this.root ? 0.0105 : 0.0085; this.scene.fog.color.copy(this.horizon); if (this.deep > 0.01) this.scene.fog.color.multiplyScalar(1 - this.deep * 0.97);
    if (this.wet > 0.01) { const k = this.wet, g = (this.deep > 0.3 ? 0.012 : 0.03 + 0.3 * this.day), c = new THREE.Color(g * 0.28, g * 0.62, g * 0.6); this.horizon.lerp(c, k); this.top.lerp(c, k); this.scene.fog.color.lerp(c, k); this.scene.fog.density = lerp(this.scene.fog.density, this.clear ? 0.075 : 0.2, k); this.sun.intensity *= 1 - k * 0.7; this.hemi.color.lerp(C('#5fa39a'), k); this.hemi.intensity *= 1 - k * 0.35; } // під водою
    this.u.sunDir.value.copy(dir); this.u.sunCol.value.copy(this.sun.color); this.u.night.value = 1 - smoothstep(-0.16, 0.04, el); this.u.t.value = t;
    // Вночі світить місяць з протилежного боку
    const L = this.ice || el > -0.05 ? dir.clone().setY(Math.max(dir.y, 0.14)) : new THREE.Vector3(-dir.x, Math.max(0.35, -dir.y), -dir.z);
    L.normalize();
    const texel = this.range * 2 / this.sun.shadow.mapSize.x, snap = (v) => Math.round(v / (texel * 8)) * texel * 8;
    this.sun.target.position.set(snap(focus.x), snap(focus.y), snap(focus.z)); this.sun.position.copy(this.sun.target.position).addScaledVector(L, 130);
  }
}
