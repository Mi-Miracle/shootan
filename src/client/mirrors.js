/*
 * Працюючі дзеркала авто гравця: два бічні й салонне. Кожне має свою маленьку камеру, що дивиться назад, і малює сцену ще раз у власну текстуру; на склі вона лежить перевернута зліва направо, як і має бути.
 * Кабіна гелікоптера «Рогач» має такі самі: модель дає mirrors і part (GLASSES у hauler3d.js), а місце може мати свій розмір size (множники ширини й висоти), fov, out, down.
 * Скло трохи опукле, як у справжніх бічних: видно ширше, ніж у плоскому. Де висить скло, каже MIRRORS_AT моделі (build() у vehicles3d.js), решта авто лишаються з простим блиском.
 * Дорого коштує кожне малювання сцени, тож малюються лише дзеркала, які зараз видно, і не всі щокадру: LEVELS.
 */
import * as THREE from 'three';

/** Налаштування mirror: width ширина текстури, some: скільки дзеркал за раз, every: раз на скільки кадрів. */
export const LEVELS = [null, { width: 256, some: 1, every: 2 }, { width: 384, some: 1, every: 1 }, { width: 640, some: 3, every: 1 }];
/** w, h скло; fov кут угору-вниз; out на скільки відвернуто від борту, down донизу (радіани), drop: камера салонного трохи нижче, щоб у задньому вікні було видно обрій. */
const KIND = { L: { w: 0.149, h: 0.094, r: 0.02, fov: 24, out: 0.2, down: 0.045 }, R: { w: 0.149, h: 0.094, r: 0.02, fov: 24, out: 0.2, down: 0.045 }, C: { w: 0.219, h: 0.047, r: 0.01, fov: 12.5, out: 0, down: 0.01, drop: 0.09 } };
/** Які з видимих дзеркал малювати в цьому кадрі. Повертає [номери, хто наступний]. */
export function turnOf(seen, L, frame, next) { if (!seen.length || frame % L.every) return [[], next]; const at = Math.max(0, seen.findIndex((k) => k >= next)), out = Array.from({ length: Math.min(L.some, seen.length) }, (_, i) => seen[(at + i) % seen.length]); return [out, out.at(-1) + 1]; }
function pane({ w, h, r }) {
  const x = w / 2, y = h / 2, s = new THREE.Shape(); s.moveTo(r - x, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, r - y).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(r - x, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, r - y).quadraticCurveTo(-x, -y, r - x, -y);
  const g = new THREE.ShapeGeometry(s, 4), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / w, 0.5 + p.getY(i) / h); return g; // u навпаки: це дзеркало
}
export class Mirrors {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.level = 0; this.uid = null; this.next = 0; this.frame = 0; this.v = new THREE.Vector3(); this.n = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.F = new THREE.Frustum(); this.M = new THREE.Matrix4();
    this.all = Object.entries(KIND).map(([k, K]) => { const mesh = new THREE.Mesh(pane(K), new THREE.MeshBasicMaterial({ color: '#dfe6e6', fog: false })); mesh.visible = false; return { k, K, mesh, cam: new THREE.PerspectiveCamera(K.fov, K.w / K.h, 0.05, 7000), rt: null, fresh: false }; });
  }
  set(level) { if (level === this.level) return; this.level = level; this.leave(); for (const o of this.all) { o.rt?.dispose(); o.rt = null; } }
  leave() { if (this.uid === null) return; this.uid = this.model = null; for (const o of this.all) { o.mesh.removeFromParent(); o.mesh.visible = false; o.fresh = false; } }
  /** Вішає скло на авто гравця. */
  hang(m, uid) {
    if (this.uid === uid && this.model === m) return; this.leave(); this.uid = uid; this.model = m; const L = LEVELS[this.level];
    for (const o of this.all) {
      const at = m.mirrors[o.k], on = m.part[at?.on]?.mesh; if (!on) continue; const [kx, ky] = at.size ?? [1, 1], aspect = o.K.w * kx / (o.K.h * ky); if (Math.abs(aspect - o.cam.aspect) > 1e-6) { o.rt?.dispose(); o.rt = null; o.cam.aspect = aspect; } o.cam.fov = at.fov ?? o.K.fov; o.at = { out: o.K.out, down: o.K.down, drop: o.K.drop ?? 0, ...at }; o.mesh.scale.set(kx, ky, 1); o.rt ??= new THREE.WebGLRenderTarget(L.width, Math.round(L.width / o.cam.aspect), { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
      o.mesh.material.map = o.rt.texture; o.mesh.material.needsUpdate = true; o.mesh.rotation.set(at.tilt ?? 0, at.yaw ?? 0, 0, 'ZYX'); o.mesh.position.set(...at.p); o.near = at.near; on.add(o.mesh);
    }
  }
  /** Кого видно з очей гравця: у кадрі, обличчям до нього, і сама деталь ціла. */
  seen(cam) {
    this.F.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const out = [];
    this.all.forEach((o, i) => { let q = o.mesh.parent; if (!q) return; o.mesh.visible = true; o.mesh.updateWorldMatrix(true, false); o.mesh.visible = o.fresh; for (; q; q = q.parent) if (!q.visible) return; if (!o.mesh.geometry.boundingSphere) o.mesh.geometry.computeBoundingSphere(); this.v.setFromMatrixPosition(o.mesh.matrixWorld); this.n.setFromMatrixColumn(o.mesh.matrixWorld, 2); if (this.F.intersectsObject(o.mesh) && this.n.dot(this.v.sub(cam.position)) < 0) out.push(i); }); return out;
  }
  /** Перед головним кадром. m модель авто або null, body: тіло гравця (від першої особи воно без голови, тож у дзеркалі його немає). */
  render(m, uid, cam, body = null) {
    if (!m || !this.level) return this.leave(); this.hang(m, uid); const [go, next] = turnOf(this.seen(cam), LEVELS[this.level], this.frame++, this.next); if (!go.length) return; this.next = next % this.all.length;
    const was = body?.visible, r = this.r, to = r.getRenderTarget(); for (const o of this.all) o.mesh.visible = false; if (body) body.visible = false; // скло саме себе показувати не може
    for (const i of go) this.shoot(this.all[i]); if (body) body.visible = was; for (const o of this.all) o.mesh.visible = o.fresh; r.setRenderTarget(to);
  }
  shoot(o) {
    const { cam, at: K, mesh } = o, on = mesh.parent, s = o.k === 'L' ? -1 : o.k === 'R' ? 1 : 0; cam.near = o.near; cam.position.copy(mesh.position); cam.position.x += s * 0.03; cam.position.y -= K.drop; on.localToWorld(cam.position);
    this.v.set(mesh.position.x + s * 0.03 + Math.sin(K.out) * s, mesh.position.y - K.drop - Math.sin(K.down), mesh.position.z + Math.cos(K.out)); on.localToWorld(this.v); cam.up.set(0, 1, 0).applyQuaternion(on.getWorldQuaternion(this.q)); cam.lookAt(this.v); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.r.setRenderTarget(o.rt); this.r.clear(); this.r.render(this.scene, cam); o.fresh = true;
  }
}
