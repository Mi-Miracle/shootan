import * as THREE from 'three';

/* Полум'я: кілька площин зі спільним шейдером. Одне на вогнища, смолоскипи й смолоскип у руках. */
export const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; varying float s; void main(){ u = uv; s = position.x * 7. + position.z * 5.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 u; varying float s; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
    void main(){ float x = (u.x - .5) * 2., y = u.y; float w = n(vec2(u.x * 4. + s, y * 3. - t * 3.2)) * .6 + n(vec2(u.x * 9., y * 6. - t * 5.)) * .4; float a = smoothstep(.05, .55, (1. - y) * (1.3 - abs(x) * (1.05 + y * 1.1)) - (1. - w) * .5 * (y + .2)); a *= smoothstep(0., .08, y); vec3 c = mix(vec3(.9, .13, .01), vec3(1., .55, .12), smoothstep(.2, 1., a) * (1.15 - y)); gl_FragColor = vec4(c * a * .82, a); }` });
export class Flame {
  constructor(w, h) { this.root = new THREE.Group(); const g = new THREE.PlaneGeometry(w * 2, h * 1.3).translate(0, h * 0.62, 0); for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(g, flameMat); q.rotation.y = i * 1.05; this.root.add(q); } }
}
