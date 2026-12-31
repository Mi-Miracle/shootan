import * as THREE from 'three';

/*
 * Обробка кадру: затінення в кутках і під предметами, сяйво яскравого, промені й серпанок від сонця, м'яка корекція кольору.
 * Частини вмикаються окремо (set): коли вимкнено все, кадр іде прямо на екран. Руки зі зброєю малюються після цього прямо на екран.
 */
const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 u;\n${frag}`, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
const POS = 'uniform sampler2D tDepth; uniform mat4 inv; vec3 pos(vec2 p){ vec4 q = inv * vec4(vec3(p, texture2D(tDepth, p).x) * 2. - 1., 1.); return q.xyz / q.w; }';
const val = (value = null) => ({ value });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.o = { ao: 1, bloom: true, rays: true, aa: 4, sharp: 0, color: 1, vig: true }; this.on = true; this.size = new THREE.Vector2(); this.at = ''; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.inv = val(new THREE.Matrix4()); this.depth = val();
    this.ao = pass(`${POS} uniform vec2 px; uniform float k;
      void main(){
        float dz = texture2D(tDepth, u).x; if (dz > .99999) { gl_FragColor = vec4(1.); return; }
        vec3 p = pos(u), l = pos(u - vec2(px.x, 0.)), r = pos(u + vec2(px.x, 0.)), d = pos(u - vec2(0., px.y)), t = pos(u + vec2(0., px.y));
        vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(d.z - p.z) < abs(t.z - p.z) ? p - d : t - p, n = normalize(cross(dx, dy));
        float far = -p.z, R = .55, a0 = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) * 6.283, o = 0., rad = clamp(R * k / far, px.y * 2., .22);
        for (int i = 0; i < TAPS; i++) { float f = (float(i) + .5) / float(TAPS), a = a0 + float(i) * 2.4; vec2 q = u + vec2(cos(a) * px.x / px.y, sin(a)) * rad * f; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) continue; vec3 v = pos(q) - p; float L = dot(v, v); o += max(0., dot(v, n) - .02 - far * .0015) / (L + .02) * smoothstep(R * R * 2.5, R * R * .4, L); }
        gl_FragColor = vec4(mix(clamp(1. - o * .62 / float(TAPS), 0., 1.), 1., smoothstep(45., 90., far)));
      }`, { tDepth: this.depth, inv: this.inv, px: val(new THREE.Vector2()), k: val(1) }, { TAPS: 10 });
    this.bright = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture2D(t, u + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb, vec3(8.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.05, 2.4, l), 1.); }`, { t: val(), px: val(new THREE.Vector2()) });
    this.blur = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, u).rgb * .227; c += (texture2D(t, u + d * 1.385).rgb + texture2D(t, u - d * 1.385).rgb) * .316 + (texture2D(t, u + d * 3.231).rgb + texture2D(t, u - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`, { t: val(), d: val(new THREE.Vector2()) });
    // Промені: розмиваємо світле небо від сонця назовні
    this.rays = pass(`uniform sampler2D t, tDepth; uniform vec2 sun; void main(){ vec2 s = (u - sun) / 22. * .85, q = u; float a = 0., w = 1.; for (int i = 0; i < 22; i++) { q -= s; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) a += step(.99999, texture2D(tDepth, q).x) * w; w *= .94; } gl_FragColor = vec4(vec3(a / 14.), 1.); }`, { t: val(), tDepth: this.depth, sun: val(new THREE.Vector2()) });
    this.mix = pass(`${POS} uniform sampler2D tScene, tAo, tB1, tB2, tRays; uniform vec2 aoPx; uniform vec3 sunView, sunCol; uniform float raysOn, haze, sharp, color, vig; uniform vec2 px;
      void main(){
        vec3 c = texture2D(tScene, u).rgb; float dz = texture2D(tDepth, u).x, far = -pos(u).z;
        #ifdef SHARP
        { vec3 b = (texture2D(tScene, u + vec2(px.x, 0.)).rgb + texture2D(tScene, u - vec2(px.x, 0.)).rgb + texture2D(tScene, u + vec2(0., px.y)).rgb + texture2D(tScene, u - vec2(0., px.y)).rgb) * .25; c = max(c + clamp(c - b, -c * .35 - .02, c * .35 + .02) * sharp * 1.4, 0.); }
        #endif
        #ifdef AO
        float ao = 0., w = 0.; for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) { vec2 q = u + (vec2(x, y) - .5) * aoPx; float e = exp(-abs(-pos(q).z - far) * 3. / (1. + far * .12)) + .001; ao += texture2D(tAo, q).r * e; w += e; } ao /= w;
        c *= mix(vec3(ao), vec3(1.), .12 + .5 * smoothstep(.6, 2.2, dot(c, vec3(.3, .5, .2))));
        #endif
        vec3 v = normalize(pos(u)); float s = max(dot(v, sunView), 0.); if (dz < .99999) c = mix(c, c + sunCol * .22, (1. - exp(-far * .0045)) * pow(s, 5.) * haze);
        #ifdef RAYS
        c += sunCol * texture2D(tRays, u).r * raysOn * (.03 + .3 * pow(s, 10.));
        #endif
        c *= 1.07;
        #ifdef BLOOM
        c += texture2D(tB1, u).rgb * .22 + texture2D(tB2, u).rgb * .2;
        #endif
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        c = gl_FragColor.rgb; float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, 1.08 * color), 0.); c = mix(c, c * c * (3. - 2. * c), .16); c *= mix(vec3(.97, 1., 1.035), vec3(1.025, 1.005, .965), smoothstep(.05, .7, l));
        vec2 q = u - .5; c *= 1. - dot(q, q) * .38 * vig;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
      }`, { tScene: val(), tDepth: this.depth, inv: this.inv, tAo: val(), tB1: val(), tB2: val(), tRays: val(), aoPx: val(new THREE.Vector2()), sunView: val(new THREE.Vector3()), sunCol: val(new THREE.Color()), raysOn: val(0), haze: val(1), sharp: val(0), color: val(1), vig: val(1), px: val(new THREE.Vector2()) });
    this.mix.toneMapped = true; this.dir = new THREE.Vector3();
  }
  /** o: ao 0..2, bloom, rays, aa 0..4 (згладжування країв), sharp, color (насиченість), vig. */
  set(o) {
    Object.assign(this.o, o); const O = this.o, M = this.mix; this.on = !!(O.ao || O.bloom || O.rays || O.sharp || O.color !== 1); M.uniforms.sharp.value = O.sharp; M.uniforms.color.value = O.color; M.uniforms.vig.value = O.vig ? 1 : 0;
    M.defines = { ...(O.ao && { AO: 1 }), ...(O.bloom && { BLOOM: 1 }), ...(O.rays && { RAYS: 1 }), ...(O.sharp && { SHARP: 1 }) }; M.needsUpdate = true;
  }
  fit() {
    const s = this.r.getDrawingBufferSize(this.size), key = `${s.x}x${s.y}|${this.o.ao}|${this.o.aa}`; if (key === this.at) return; this.at = key; this.free();
    const T = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }), full = this.o.ao > 1;
    const depth = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType); this.rt = T(s.x, s.y, { samples: this.o.aa, depthBuffer: true, depthTexture: depth }); this.depth.value = depth;
    const k = full ? 1.5 : 2; this.aoT = T(s.x / k, s.y / k, { type: THREE.UnsignedByteType }); this.b1 = [T(s.x / 4, s.y / 4), T(s.x / 4, s.y / 4)]; this.b2 = [T(s.x / 12, s.y / 12), T(s.x / 12, s.y / 12)]; this.raysT = T(s.x / 4, s.y / 4, { type: THREE.UnsignedByteType });
    this.ao.defines.TAPS = full ? 16 : 9; this.ao.needsUpdate = true;
  }
  free() { for (const t of [this.rt, this.aoT, this.raysT, ...(this.b1 ?? []), ...(this.b2 ?? [])]) { t?.depthTexture?.dispose(); t?.dispose(); } }
  /**
   * Вирізає в готовому кадрі прозоре вікно на місці екрана магнітоли: сторінка з роликом лежить під полотном і видна крізь нього. Краї завжди там, де монітор, хоч би як хитало, а руки й кермо лишаються поверх.
   * Край згладжено: скільки пікселя закриває рамка чи рука, стільки кадру й лишається. Глибину кадру беремо з текстури обробки, а без обробки працює звичайна перевірка глибини.
   */
  hole(screen, camera) {
    if (!this.cut) { const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * 1.006, .0003, 1.); }', fragmentShader: 'uniform sampler2D tDepth; uniform vec2 size; uniform float on; varying vec2 vUv; vec2 slope; float seen(vec2 o){ return step(gl_FragCoord.z + dot(o, slope) - .00008, texture2D(tDepth, (gl_FragCoord.xy + o) / size).x); } void main(){ slope = vec2(dFdx(gl_FragCoord.z), dFdy(gl_FragCoord.z)); vec2 e = min(vUv, 1. - vUv) / fwidth(vUv); float a = clamp(min(e.x, e.y), 0., 1.); if (on > .5) a *= (seen(vec2(0.)) * 2. + seen(vec2(.9, .4)) + seen(vec2(-.4, .9)) + seen(vec2(-.9, -.4)) + seen(vec2(.4, -.9))) / 6.; gl_FragColor = vec4(0., 0., 0., a); }', uniforms: { tDepth: this.depth, size: val(new THREE.Vector2()), on: val(0) }, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(screen.geometry, m); q.matrixAutoUpdate = false; q.frustumCulled = false; this.cut = new THREE.Scene(); this.cut.add(q); }
    const q = this.cut.children[0], m = q.material, on = this.on && !!this.at; q.geometry = screen.geometry; q.matrix.copy(screen.matrixWorld); q.matrixWorldNeedsUpdate = true; m.uniforms.on.value = on ? 1 : 0; if (on) m.uniforms.size.value.copy(this.size); m.depthTest = !on; this.r.setRenderTarget(null); this.r.render(this.cut, camera);
  }
  draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  soften(src, [a, b], w) { const B = this.blur.uniforms; B.t.value = src; B.d.value.set(w / a.width, 0); this.draw(this.blur, b); B.t.value = b.texture; B.d.value.set(0, w / a.height); this.draw(this.blur, a); }
  render(scene, camera, sky) {
    const r = this.r; if (!this.on) { if (this.at) { this.free(); this.at = ''; } r.setRenderTarget(null); r.clear(); r.render(scene, camera); return; }
    this.fit(); r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    const O = this.o; this.inv.value.copy(camera.projectionMatrixInverse); if (O.ao) { const A = this.ao.uniforms; A.px.value.set(1 / this.aoT.width, 1 / this.aoT.height); A.k.value = camera.projectionMatrix.elements[5] * 0.5; this.draw(this.ao, this.aoT); }
    if (O.bloom) { this.bright.uniforms.t.value = this.rt.texture; this.bright.uniforms.px.value.set(1 / this.size.x, 1 / this.size.y); this.draw(this.bright, this.b1[0]); this.soften(this.b1[0].texture, this.b1, 1); this.soften(this.b1[0].texture, this.b2, 1.2); }
    // Сонце у кадрі
    const M = this.mix.uniforms, d = this.dir.copy(sky.u.sunDir.value), day = Math.max(0, Math.min(1, (d.y + 0.03) * 12)) * (1 - (sky.rain ?? 0) * 0.85); M.sunView.value.copy(d).transformDirection(camera.matrixWorldInverse); const front = -M.sunView.value.z; M.raysOn.value = front > 0.05 ? day * Math.min(1, front * 2.5) : 0; M.haze.value = day; M.sunCol.value.copy(sky.sun.color).multiplyScalar(day);
    if (O.rays && M.raysOn.value > 0.01) { const p = d.clone().multiplyScalar(500).add(camera.position).project(camera); this.rays.uniforms.sun.value.set(p.x / 2 + 0.5, p.y / 2 + 0.5); this.draw(this.rays, this.raysT); }
    M.px.value.set(1 / this.size.x, 1 / this.size.y); M.tScene.value = this.rt.texture; M.tAo.value = this.aoT.texture; M.aoPx.value.set(1 / this.aoT.width, 1 / this.aoT.height); M.tB1.value = this.b1[0].texture; M.tB2.value = this.b2[0].texture; M.tRays.value = this.raysT.texture; r.setRenderTarget(null); r.clear(); this.draw(this.mix, null);
  }
}
