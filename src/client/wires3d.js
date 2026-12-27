import * as THREE from 'three';
import { WIRE } from '../sim/config.js';
import { endsOf, plugAt, wiresOf } from '../sim/wires.js';
import { MATS, P, box, cyl, merge, torus } from './parts.js';

/*
 * Дроти на землі (sim/wires.js): трубка вздовж кутів, які запам'ятав світ, вилки на кінцях, шнури ламп стелею й стіною.
 * Лежачий дріт рахується раз, доки не змінились кінці; той, що в руках, щокадру. Моделі: моток (cable) і розетковий блок (powerstrip, він же strip удома).
 */
const H = Math.PI / 2, OR = '#c65a1c', DK = '#1d1e20', V = (a) => new THREE.Vector3(...a), n = (k, f) => Array.from({ length: k }, (_, i) => f(i)).flat();
const plugParts = (x, y, z) => [P('matte', cyl(0.019, 0.013, 0.05, 14), DK, [x, y, z], [H, 0, 0]), P('matte', cyl(0.021, 0.021, 0.012, 14), '#2b2d30', [x, y, z + 0.028], [H, 0, 0]), ...[-1, 1].map((s) => P('metal', cyl(0.0024, 0.0024, 0.02, 8), '#c9ccca', [x + s * 0.0095, y, z + 0.044], [H, 0, 0]))];
const strip = () => [P('matte', box(0.44, 0.045, 0.085, 0.012), '#d9d5c6', [0, 0.024, 0]), ...n(5, (i) => [P('matte', cyl(0.024, 0.024, 0.004, 20), '#bdb8a6', [-0.16 + i * 0.08, 0.047, 0]), ...[-1, 1].map((s) => P('matte', cyl(0.0035, 0.0035, 0.004, 8), DK, [-0.16 + i * 0.08, 0.0485, s * 0.0095]))]), P('matte', box(0.02, 0.012, 0.03, 0.003), '#a02a20', [0.203, 0.05, 0])];
export const WIRE_MODELS = {
  /** Моток помаранчевого подовжувача з вилкою, перехоплений ізострічкою. */
  cable: () => [...n(8, (i) => P('matte', torus(0.08 - (i % 3) * 0.006, 0.0065, 36), i % 2 ? OR : '#b14f17', [Math.sin(i * 2.1) * 0.005, 0.01 + i * 0.0085, Math.cos(i * 2.1) * 0.005], [H + (i % 3 - 1) * 0.05, 0, i])), ...[0.9, 3.8].map((a) => P('matte', box(0.03, 0.078, 0.022, 0.004), DK, [Math.cos(a) * 0.077, 0.039, Math.sin(a) * 0.077], [0, -a, 0])), ...plugParts(0.105, 0.022, 0.04)],
  powerstrip: strip,
};
export const stripGeo = () => merge(strip());
const plugGeo = () => merge(plugParts(0, 0, 0)), gunGeo = () => merge([P('matte', cyl(0.034, 0.038, 0.09, 20), DK, [0, 0, 0], [H, 0, 0]), P('matte', box(0.034, 0.12, 0.045, 0.012), '#2b2d30', [0, -0.05, -0.05], [0.5, 0, 0]), P('matte', torus(0.036, 0.004, 22), OR, [0, 0, 0.03])]);
const SKIN = new THREE.MeshStandardMaterial({ color: OR, roughness: 0.75 }), CORD = new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.8 });
export class WireView {
  constructor(scene, map) { this.scene = scene; this.map = map; this.live = new Map(); }
  ground(x, y, z) { const T = this.map.terrain; return Math.max(y, (T.floor?.(x, z, y + 0.4) ?? T.height(x, z)) + 0.012); }
  /** Ламана по підлозі: від вилки вниз, кутами, до другої вилки. Трохи хвилі, щоб не був як лінійка. */
  path(a, pts, b, seed) {
    const K = [a, ...pts.map((q) => [q[0], q[1], q[2]]), b], out = [V(a)]; for (let i = 1; i < K.length; i++) { const p = K[i - 1], q = K[i], d = Math.hypot(q[0] - p[0], q[2] - p[2]), m = Math.max(1, Math.min(90, Math.ceil(d / 0.28))), nx = -(q[2] - p[2]) / (d || 1), nz = (q[0] - p[0]) / (d || 1), lowA = i === 1, lowB = i === K.length - 1; for (let j = 1; j <= m; j++) { if (lowB && j === m) break; const t = j / m, w = Math.sin(t * Math.PI) * Math.sin(seed * 1.7 + i * 2.3 + t * d * 0.9) * Math.min(0.09, d * 0.03), x = p[0] + (q[0] - p[0]) * t + nx * w, z = p[2] + (q[2] - p[2]) * t + nz * w; let y = p[1] + (q[1] - p[1]) * t; if (lowA) y = Math.min(y, Math.max(q[1], a[1] - d * t * 1.6)); if (lowB) y = Math.min(y, Math.max(p[1], b[1] - d * (1 - t) * 1.6)); out.push(new THREE.Vector3(x, this.ground(x, y, z), z)); } }
    out.push(V(b)); return out;
  }
  tube(o, list, mat, r) { o.mesh?.geometry.dispose(); const c = new THREE.CatmullRomCurve3(list, false, 'centripetal'), g = new THREE.TubeGeometry(c, Math.min(420, list.length * 2), r, 6); if (o.mesh) o.mesh.geometry = g; else { o.mesh = new THREE.Mesh(g, mat); o.mesh.castShadow = o.mesh.receiveShadow = true; this.scene.add(o.mesh); } }
  plug(o, i, at, from, car) { let m = o.ends[i]; if (!m || m.userData.car !== car) { m?.removeFromParent(); m = o.ends[i] = new THREE.Mesh(car ? this.gun ??= gunGeo() : this.pin ??= plugGeo(), MATS); m.userData.car = car; m.castShadow = true; this.scene.add(m); } m.position.copy(at); m.lookAt(at.x * 2 - from.x, at.y + (at.y - from.y) * 0.3, at.z * 2 - from.z); }
  draw(key, sig, a, pts, b, cars, seed) {
    let o = this.live.get(key); if (!o) this.live.set(key, o = { ends: [], sig: null }); o.seen = true; if (sig !== null && o.sig === sig) return; o.sig = sig; const l = this.path(a, pts, b, seed); this.tube(o, l, SKIN, 0.0065); this.plug(o, 0, l[0], l[1], cars[0]); if (cars[1] !== null) this.plug(o, 1, l.at(-1), l.at(-2), cars[1]); else if (o.ends[1]) { o.ends[1].removeFromParent(); o.ends[1] = null; }
  }
  /** hand: точка в руці гравця на екрані, at і aim як у TowView. */
  update(w, cam, me, at, aim) {
    for (const o of this.live.values()) o.seen = false; const far = (q) => Math.hypot(q[0] - cam.x, q[2] - cam.z) > 90, s2 = (q) => q.map((v) => v.toFixed(2)).join();
    for (const q of w.wires ?? []) { const e = endsOf(w, q); if (!e || (far(e[0]) && far(e[1]))) continue; this.draw(`w${q.id}`, `${s2(e[0])}|${s2(e[1])}|${q.pts.length}`, e[0], q.pts, e[1], [q.a[0] === 'v', q.b[0] === 'v'], q.id % 7); }
    for (const f of w.forts) if (f.kind === 'bulb' && f.foot && !far([f.x, 0, f.z])) { const key = `c${f.id}`; let o = this.live.get(key); if (!o) { this.live.set(key, o = { ends: [] }); const [x, y, z] = f.foot, t = f.y - 0.012, k = Math.hypot(x - f.x, z - f.z) || 1, ux = (x - f.x) / k, uz = (z - f.z) / k; this.tube(o, [[f.x, t, f.z], [f.x + ux * k / 2, t, f.z + uz * k / 2], [x - ux * 0.05, t, z - uz * 0.05], [x, t - 0.05, z], [x, (t + y) / 2, z], [x, y, z]].map(V), CORD, 0.005); o.ends[0] = new THREE.Mesh(this.jack ??= merge([P('matte', box(0.05, 0.1, 0.05, 0.01), '#cfc9b8', [0, 0, 0])]), MATS); o.ends[0].position.set(x, y, z); this.scene.add(o.ends[0]); } o.seen = true; }
    for (const p of w.players.values()) if (p.wire) { const L = p.wire, a = plugAt(w, L.key, wiresOf(w, L.key).length, L.at); if (!a) continue; const own = p.id === me.id, q = own ? at : p, yaw = own ? aim : p.yaw, s = Math.sin(yaw), c = Math.cos(yaw); this.draw(`p${p.id}`, null, a, [...L.pts, [q.x - s * 0.1 + c * 0.25, q.y + 0.02, q.z - c * 0.1 - s * 0.25]], [q.x - s * 0.42 + c * 0.2, q.y + 1.0, q.z - c * 0.42 - s * 0.2], [L.key[0] === 'v', null], 1); }
    for (const [k, o] of this.live) if (!o.seen) { this.scene.remove(o.mesh); o.mesh.geometry.dispose(); for (const e of o.ends) e?.removeFromParent(); this.live.delete(k); }
  }
}
/** Скільки дроту ще в руках, для підказки. */
export const leftOf = (w, p) => { const L = p.wire, a = plugAt(w, L.key, wiresOf(w, L.key).length, L.at); if (!a) return 0; const l = [a, ...L.pts, [p.x, p.y, p.z]]; let d = 0; for (let i = 1; i < l.length; i++) d += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1], l[i][2] - l[i - 1][2]); return Math.max(0, WIRE.len - d); };
