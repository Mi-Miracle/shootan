import * as THREE from 'three';

const N = 260, COL = { ground: '#6b5a40', wood: '#8a6a48', metal: '#c9b48a', flesh: '#6d1510', default: '#a8a196' };
export class Effects {
  constructor(scene, map) {
    this.map = map; this.p = Array.from({ length: N }, () => ({ life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 0 })); this.i = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), N); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.tr = Array.from({ length: 12 }, () => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 1), new THREE.MeshBasicMaterial({ color: '#ffdf9a', transparent: true, opacity: 0, fog: false })); l.visible = false; scene.add(l); return l; }); this.ti = 0;
    this.flash = new THREE.PointLight('#ffb060', 0, 26, 1.6); scene.add(this.flash); this.fl = 0;
    this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.5, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const tex = new THREE.CanvasTexture(c);
    this.sm = Array.from({ length: 48 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.visible = false; s.userData = { life: 0 }; scene.add(s); return s; }); this.si = 0;
    for (let i = 0; i < N; i++) this.mesh.setColorAt(i, this.c.set('#fff'));
  }
  burst(h, n = 7) {
    this.c.set(COL[h.kind] ?? COL.default);
    for (let k = 0; k < n; k++) {
      const i = (this.i = (this.i + 1) % N), r = () => Math.random() - 0.5;
      Object.assign(this.p[i], { life: 0.5 + Math.random() * 0.5, x: h.x, y: h.y, z: h.z, vx: r() * 3, vy: 1 + Math.random() * 2.4, vz: r() * 3, s: 0.02 + Math.random() * 0.035 });
      this.mesh.setColorAt(i, this.c);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  /** Дим або пил. color, розмір, час життя, швидкість угору. */
  smoke(x, y, z, color, size, life, up = 0.6, alpha = 0.5) { const s = this.sm[(this.si = (this.si + 1) % this.sm.length)]; s.position.set(x, y, z); s.material.color.set(color); s.material.rotation = Math.random() * 6; s.userData = { life, max: life, size, up, alpha, dx: (Math.random() - 0.5) * 0.5, dz: (Math.random() - 0.5) * 0.5 }; s.visible = true; }
  shot(from, hits, quiet) {
    this.fl = quiet ? 0 : 0.06; this.smoke(from.x, from.y, from.z, '#b9b5aa', 0.16, 0.7, 0.3, 0.22); this.flash.position.copy(from);
    for (const h of hits.slice(0, 4)) {
      const l = this.tr[(this.ti = (this.ti + 1) % this.tr.length)], to = new THREE.Vector3(h.x, h.y, h.z), d = to.distanceTo(from);
      if (d < 4) continue;
      l.position.lerpVectors(from, to, 0.5); l.lookAt(to); l.scale.z = d; l.visible = true; l.material.opacity = 0.5;
    }
  }
  update(dt) {
    for (const s of this.sm) if (s.visible) { const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; } const k = 1 - u.life / u.max; s.position.x += u.dx * dt; s.position.z += u.dz * dt; s.position.y += u.up * dt; s.scale.setScalar(u.size * (1 + k * 3)); s.material.opacity = u.alpha * (1 - k) * Math.min(1, k * 8); }
    this.fl -= dt; this.flash.intensity = this.fl > 0 ? 60 : 0;
    for (const l of this.tr) if (l.visible) { l.material.opacity -= dt * 7; if (l.material.opacity <= 0) l.visible = false; }
    this.p.forEach((q, i) => {
      if (q.life > 0) { q.life -= dt; q.vy -= 12 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const g = this.map.terrain.height(q.x, q.z) + 0.01; if (q.y < g) { q.y = g; q.vx = q.vz = q.vy = 0; } }
      const s = q.life > 0 ? q.s : 0; this.m.makeScale(s, s, s).setPosition(q.x, q.y, q.z); this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
