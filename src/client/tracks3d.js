import * as THREE from 'three';
import { buildingAt } from '../sim/senses.js';
import { VEHICLES, rubOf, wayAt } from '../sim/vehicles.js';
import { rutOf } from './press.js';
import { airIn } from '../sim/breachdata.js';

/* Сліди на снігу: відбитки ніг людей, зомбі й звірів і колії авто. Лише те, що пройшло на очах; старі поволі засипає. Без снігу колеса лишають колію на землі (rut): у багні глибоку й надовго, на сухому ледь помітну; кожна картка блякне сама (aRut: коли з'явилась, скільки живе, сила). Плоскі картки лежать трохи над землею. */
const MAX = 1400, FAR = 60, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), N3 = new THREE.Vector3(), TW = new THREE.Quaternion();
const print = (paint) => { const c = document.createElement('canvas'); c.width = 32; c.height = 64; paint(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const oval = (g, x, y, a, b, k) => { g.fillStyle = `rgba(62,74,96,${k})`; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
const PRINTS = { foot: (g) => { oval(g, 16, 20, 9, 16, 0.75); oval(g, 16, 50, 7, 10, 0.75); }, paw: (g) => { oval(g, 16, 40, 9, 9, 0.8); for (const [x, y] of [[6, 24], [13, 17], [20, 17], [27, 24]]) oval(g, x, y, 3.4, 5, 0.8); }, tyre: (g) => { g.fillStyle = 'rgba(66,78,100,.62)'; g.fillRect(4, 0, 24, 64); g.fillStyle = 'rgba(40,50,70,.5)'; for (let i = 0; i < 8; i++) { g.fillRect(6, i * 8, 8, 3); g.fillRect(18, i * 8 + 4, 8, 3); } } };

PRINTS.rut = (g) => { // темна мокра борозна, по боках вичавлений ґрунт
  const L = g.createLinearGradient(0, 0, 32, 0); for (const [p, c] of [[0, 'rgba(96,74,50,0)'], [0.12, 'rgba(112,88,60,.85)'], [0.24, 'rgba(48,35,23,.95)'], [0.5, 'rgba(34,24,16,1)'], [0.76, 'rgba(48,35,23,.95)'], [0.88, 'rgba(112,88,60,.85)'], [1, 'rgba(96,74,50,0)']]) L.addColorStop(p, c); g.fillStyle = L; g.fillRect(0, 0, 32, 64);
  g.fillStyle = 'rgba(92,72,49,.8)'; for (let i = 0; i < 8; i++) { g.fillRect(9, i * 8, 6, 2.4); g.fillRect(17, i * 8 + 4, 6, 2.4); }
};
PRINTS.skid = (g) => { const L = g.createLinearGradient(0, 0, 32, 0); for (const [p, a] of [[0, 0], [0.12, 0.75], [0.3, 0.95], [0.5, 0.7], [0.7, 0.95], [0.88, 0.75], [1, 0]]) L.addColorStop(p, `rgba(14,13,13,${a})`); g.fillStyle = L; g.fillRect(0, 0, 32, 64); }; // гума на асфальті
const RUTS = 2600, FADE = ['rut', 'skid'];
export class Tracks {
  constructor(scene, map) {
    this.map = map; this.last = new Map(); const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.sets = Object.fromEntries(Object.entries(PRINTS).map(([k, f]) => { const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map: print(f), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), FADE.includes(k) ? RUTS : k === 'tyre' ? MAX : MAX / 2); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.visible = false; im.renderOrder = 1; scene.add(im); return [k, { im, n: 0, at: [] }]; }));
    this.now = { value: 0 }; this.age = {}; for (const kind of FADE) { const R = this.sets[kind].im, A = (this.age[kind] = new THREE.InstancedBufferAttribute(new Float32Array(RUTS * 3), 3)); R.geometry = g.clone(); R.geometry.setAttribute('aRut', A); R.material.onBeforeCompile = (s) => { s.uniforms.uNow = this.now; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRut; uniform float uNow; varying float vRut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRut = aRut.z * (1. - smoothstep(aRut.y * .5, aRut.y, uNow - aRut.x));'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRut;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vRut;'); }; }
  }
  put(kind, x, z, yaw, w, l, rut = null) {
    const T = this.map.terrain, Y = T.height(x, z), s = this.sets[kind], i = s.n++ % s.im.instanceMatrix.count, e = 0.4; N3.set(T.height(x - e, z) - T.height(x + e, z), 2 * e, T.height(x, z - e) - T.height(x, z + e)).normalize();
    Q.setFromUnitVectors(UP, N3).multiply(TW.setFromAxisAngle(UP, yaw)); s.im.setMatrixAt(i, M4.compose(P.set(x, Y + 0.025, z), Q, S.set(w, 1, l))); s.im.count = Math.min(s.n, s.im.instanceMatrix.count); s.im.instanceMatrix.needsUpdate = true; if (rut) { const A = this.age[kind]; A.setXYZ(i, this.now.value, rut.life, rut.k); A.needsUpdate = true; }
  }
  walk(id, o, kind, gait, w, l, wide) {
    const a = this.last.get(id); if (!a) { this.last.set(id, { x: o.x, z: o.z, s: 1 }); return; } const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz); if (d < gait) return; const on = d < 4 && Math.abs(o.y - this.map.terrain.height(o.x, o.z)) < 0.25 && o.y > 0.1 && !buildingAt({ map: this.map }, o.x, o.z); a.x = o.x; a.z = o.z; a.s = -a.s; if (!on) return;
    const yaw = Math.atan2(-dx, -dz); this.put(kind, o.x + Math.cos(yaw) * a.s * wide, o.z - Math.sin(yaw) * a.s * wide, yaw, w, l);
  }
  /** Колії на землі: задні колеса завжди, передні лише в повороті, бо інакше йдуть слід у слід. */
  ruts(world, cam) {
    for (const v of world.vehicles) {
      if (Math.abs(v.x - cam.x) > FAR || Math.abs(v.z - cam.z) > FAR || Math.abs(v.speed) < 0.3 || v.y > this.map.terrain.height(v.x, v.z) + 0.5) continue; const key = `u${v.uid}`, a = this.last.get(key), d = a ? Math.hypot(v.x - a.x, v.z - a.z) : 9; if (d < 0.5) continue; this.last.set(key, { x: v.x, z: v.z }); if (d > 3) continue; const rut = rutOf(world, v); if (!rut) continue;
      const V = VEHICLES[v.type], c = Math.cos(v.yaw), s = Math.sin(v.yaw); for (const q of Math.abs(v.steer) > 0.08 ? [1, -1] : [1]) for (const e of [-1, 1]) { const x = e * V.track / 2, z = q * V.base / 2; const X = v.x + x * c + z * s, Z = v.z - x * s + z * c; if (!this.map.isRoad(X, Z)) this.put('rut', X, Z, v.yaw, rut.w, d + 0.16, rut); }
    }
  }
  /** Де колесо ковзає чи буксує, там слід: чорна гума на сухому асфальті, видерта земля на ґрунті. Кожне колесо веде власну смугу за справжнім рухом, тож занос видно дугою. */
  slides(world, cam) {
    if ((airIn(world, cam.x).snow ?? 0) > 0.22) return;
    for (const v of world.vehicles) {
      if (!v.ws || Math.abs(v.x - cam.x) > FAR || Math.abs(v.z - cam.z) > FAR || Math.hypot(v.vx, v.vz) < 0.2 || v.y > this.map.terrain.height(v.x, v.z) + 0.5) continue; const V = VEHICLES[v.type], c = Math.cos(v.yaw), s = Math.sin(v.yaw);
      rubOf(v).forEach((r, i) => {
        const key = `s${v.uid}:${i}`, a = this.last.get(key); if (r < 0.6 || !v.att[`wheel${i + 1}`]) { if (a) this.last.delete(key); return; } const x = (i % 2 ? 1 : -1) * V.track / 2, z = (i < 2 ? -1 : 1) * V.base / 2, X = v.x + x * c + z * s, Z = v.z - x * s + z * c;
        if (!a) { this.last.set(key, { x: X, z: Z }); return; } const d = Math.hypot(X - a.x, Z - a.z); if (d < 0.35) return; this.last.set(key, { x: X, z: Z }); if (d > 3) return; const way = wayAt(this.map, X, Z), wet = world.weather.film ?? 0; if (way === 1 && wet > 0.35) return;
        const k = Math.min(1, 0.3 + r / 8), w = 0.15 + V.wheelR * 0.26; this.put(way === 1 ? 'skid' : 'rut', (X + a.x) / 2, (Z + a.z) / 2, Math.atan2(a.x - X, a.z - Z), way === 1 ? w : w * 1.35, d + (way === 1 ? 0.02 : 0.12), { life: way === 1 ? 150 : 110, k: way === 1 ? k * 0.8 : k });
      });
    }
  }
  update(world, cam, t = 0) {
    this.now.value = t; this.ruts(world, cam); this.slides(world, cam); for (const k of FADE) this.sets[k].im.visible = this.sets[k].n > 0;
    const snow = airIn(world, cam.x).snow ?? 0, on = snow > 0.22; for (const [k, s] of Object.entries(this.sets)) { if (FADE.includes(k)) continue; s.im.visible = on; s.im.material.opacity = Math.min(1, snow * 1.3); if (!on) s.n = s.im.count = 0; } if (!on) { if (this.last.size > 200) this.last.clear(); return; } const near = (o) => Math.abs(o.x - cam.x) < FAR && Math.abs(o.z - cam.z) < FAR;
    for (const p of world.players.values()) if (p.alive && p.vehicle === null && !p.ride && p.grounded !== false && !p.on && near(p)) this.walk(`p${p.id}`, p, 'foot', p.pace > 5 ? 1.15 : 0.72, 0.15, 0.36, 0.1);
    for (const z of world.zombies) if (z.state !== 'dead' && near(z)) this.walk(`z${z.id}`, z, 'foot', 0.68, 0.16, 0.37, 0.12); for (const a of world.animals) if (a.state !== 'dead' && near(a)) this.walk(`a${a.id}`, a, 'paw', 0.4, 0.11, 0.15, 0.1);
    for (const v of world.vehicles) if (near(v) && Math.abs(v.speed) > 0.4 && v.y < this.map.terrain.height(v.x, v.z) + 0.6) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), a = this.last.get(`v${v.uid}`); if (a && Math.hypot(v.x - a.x, v.z - a.z) < 0.55) continue; this.last.set(`v${v.uid}`, { x: v.x, z: v.z }); for (const k of [-0.72, 0.72]) this.put('tyre', v.x + c * k + s * 1.2, v.z - s * k + c * 1.2, v.yaw, 0.22, 0.62); }
    for (const r of world.rides) if (r.v && !/boat/.test(r.kind) && near(r)) { const k = `r${r.uid}`, a = this.last.get(k); if (a && Math.hypot(r.x - a.x, r.z - a.z) < 0.55) continue; this.last.set(k, { x: r.x, z: r.z }); this.put('tyre', r.x, r.z, r.yaw, r.kind === 'moto' ? 0.13 : 0.06, 0.62); }
    if (this.last.size > 400) this.last.clear();
  }
}
/** Блискавка: ламана лінія від хмари до землі на чверть секунди. */
export class BoltView {
  constructor(scene) { this.mat = new THREE.MeshBasicMaterial({ color: '#e8ecff', transparent: true, fog: false, side: THREE.DoubleSide, depthWrite: false }); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.t = 0; }
  strike(x, y, z, cam) {
    const D = Math.hypot(x - cam.x, z - cam.z), k = D > 900 ? 900 / D : 1, X = cam.x + (x - cam.x) * k, Z = cam.z + (z - cam.z) * k, W = Math.max(0.12, D * k * 0.0022), sx = (z - cam.z) / (D || 1), sz = -(x - cam.x) / (D || 1), v = [], ix = [], H = 320 * k + 60;
    const line = (px, py, dx, len, w, deep) => { let a = px, h = py; const n = Math.ceil(len / 16); for (let i = 0; i < n && h > y; i++) { const na = a + (Math.random() - 0.5) * 16 + dx * 8, nh = Math.max(y, h - 16), o = v.length / 3; v.push(X + sx * (a - w), h, Z + sz * (a - w), X + sx * (a + w), h, Z + sz * (a + w), X + sx * (na - w), nh, Z + sz * (na - w), X + sx * (na + w), nh, Z + sz * (na + w)); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); a = na; h = nh; if (deep && Math.random() < 0.22) line(a, h, Math.random() < 0.5 ? -1.4 : 1.4, 60 + Math.random() * 70, w * 0.5, false); } return a; };
    const end = line(0, y + H, 0, H + 20, W, true), g = new THREE.BufferGeometry(); for (let i = 0; i < v.length; i += 3) { const h = (v[i + 1] - y) / H; v[i] -= sx * end * (1 - h); v[i + 2] -= sz * end * (1 - h); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setIndex(ix); this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.visible = true; this.t = 0.28;
  }
  update(dt) { if (this.t <= 0) return; this.t -= dt; this.mat.opacity = this.t > 0.16 || (this.t > 0.05 && this.t < 0.11) ? 1 : 0.15; if (this.t <= 0) this.mesh.visible = false; }
}
