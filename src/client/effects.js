import * as THREE from 'three';

const N = 900, KIND = { freshW: 'concrete', freshG: 'concrete', plasterW: 'concrete', plasterY: 'concrete', plasterB: 'concrete', trim: 'concrete', floor: 'wood', ceil: 'concrete', roofR: 'brick', roofG: 'brick', roofB: 'brick', dirt: 'ground', hidden: 'wood' };
const BITS = { // shape: пропорції крихти, wide: розкид, glow: світіння
  ground: { color: ['#6b5a40', '#5a4a34', '#7b6a4c'], size: 0.035, shape: [1, 0.7, 1], speed: 3, life: 0.8, wide: 0.05, dust: '#8a7a5c' }, flesh: { color: ['#6d1510', '#4e0d0a'], size: 0.035, shape: [1, 1, 1], speed: 3, life: 0.7, wide: 0.03 },
  wood: { color: ['#8a6a48', '#a88660', '#6b5036'], size: 0.05, shape: [0.35, 0.3, 2.4], speed: 4, life: 3.5, wide: 0.25, bounce: 0.25 }, leaf: { color: ['#5b7034', '#74843c', '#46592c'], size: 0.06, shape: [1.2, 0.12, 0.8], speed: 3, life: 2.4, wide: 0.9, g: 3 },
  metal: { color: ['#ffd68a', '#ffb347', '#fff0c8'], size: 0.022, shape: [0.6, 0.6, 2.6], speed: 7, life: 0.55, wide: 0.05, glow: 5, bounce: 0.4 }, glass: { color: ['#bfe0dc', '#e6f5f2', '#9cc4c0'], size: 0.022, shape: [1, 0.8, 1], speed: 3.2, life: 9, wide: 0.7, bounce: 0.25, glow: 1.5 },
  concrete: { color: ['#a8a196', '#8b867c', '#bdb8ac'], size: 0.045, shape: [1, 0.8, 1.1], speed: 3.4, life: 2.5, wide: 0.08, bounce: 0.15, dust: '#a9a498' }, brick: { color: ['#9a5a44', '#7c4636', '#b0705a'], size: 0.045, shape: [1, 0.8, 1.1], speed: 3.4, life: 2.5, wide: 0.08, bounce: 0.15, dust: '#a07a68' },
  leaf: { color: ['#4f6a2c', '#6b7f3a', '#3d5424'], size: 0.05, shape: [1, 0.12, 0.7], speed: 1.8, life: 1.6, wide: 0.7, g: 3.5 },
  water: { color: ['#a9c3cc', '#8fb0bd', '#d3e2e6'], size: 0.014, shape: [1, 1.8, 1], speed: 0.7, life: 0.5, wide: 0.05, g: 11 },
  vomit: { color: ['#6f663a', '#80744a', '#585030', '#8a7048'], size: 0.009, shape: [1, 1.8, 1], speed: 0.45, life: 0.85, wide: 0.025, g: 11 }, gore: { color: ['#4a1610', '#5a2a1a', '#38100c', '#6b5a35'], size: 0.009, shape: [1, 1.8, 1], speed: 0.45, life: 0.85, wide: 0.025, g: 11 },
  brass: { color: ['#a07a34', '#8c6a30'], size: 0.013, shape: [0.45, 0.45, 1.5], speed: 0.5, life: 5, wide: 0.01, bounce: 0.35, g: 10 },
  mud: { color: ['#4a3c28', '#5c4a30', '#382d1e'], size: 0.045, shape: [1, 0.7, 1.2], speed: 2.6, life: 0.9, wide: 0.16, g: 11 },
  sand: { color: ['#b39c68', '#8d7d58'], size: 0.03, shape: [1, 1, 1], speed: 2.5, life: 1.2, wide: 0.15, dust: '#b8a67c' }, hay: { color: ['#c2a558', '#ab8d45'], size: 0.05, shape: [0.2, 0.2, 2.8], speed: 3, life: 3, wide: 0.3, g: 6 }, rubber: { color: ['#1c1c1b', '#2c2c2a'], size: 0.04, shape: [1, 0.4, 1], speed: 3, life: 2, wide: 0.1, bounce: 0.5 },
};
export class Effects {
  constructor(scene, map) {
    this.map = map; this.p = Array.from({ length: N }, () => ({ life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0, a: 0, w: 0, off: false })); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.pv = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.i = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), N); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.tr = Array.from({ length: 12 }, () => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1), new THREE.MeshBasicMaterial({ color: '#ffdf9a', transparent: true, opacity: 0, fog: false })); l.visible = false; scene.add(l); return l; }); this.ti = 0;
    this.flash = new THREE.PointLight('#ffb060', 0, 26, 1.6); scene.add(this.flash); this.fl = 0;
    this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.5, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const tex = new THREE.CanvasTexture(c);
    this.sm = Array.from({ length: 110 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.visible = false; s.userData = { life: 0 }; scene.add(s); return s; }); this.si = 0;
    for (let i = 0; i < N; i++) this.mesh.setColorAt(i, this.c.set('#fff'));
  }
  burst(h, n = 7) { this.matter(h, KIND[h.kind] ?? h.kind, n); }
  /** Крихти матеріалу: скло блищить і лежить, метал іскрить, дерево дає скалки, бетон порошить. */
  matter(h, kind, n = 10, push = 0) {
    const D = BITS[kind] ?? BITS.concrete, r = () => Math.random() - 0.5, dx = h.dx ?? 0, dz = h.dz ?? 0;
    for (let k = 0; k < n; k++) {
      const i = (this.i = (this.i + 1) % N), s = D.size * (0.5 + Math.random()), v = D.speed;
      Object.assign(this.p[i], { life: D.life * (0.5 + Math.random()), g: D.g ?? 12, b: D.bounce ?? 0, x: h.x + r() * D.wide, y: h.y + r() * D.wide, z: h.z + r() * D.wide, vx: r() * v + dx * push * Math.random() + (h.vx ?? 0) * 0.6, vy: 0.5 + Math.random() * v * 0.7, vz: r() * v + dz * push * Math.random() + (h.vz ?? 0) * 0.6, sx: s * D.shape[0], sy: s * D.shape[1], sz: s * D.shape[2], a: Math.random() * 6, w: 4 + Math.random() * 14 });
      this.mesh.setColorAt(i, this.c.set(D.color[k % D.color.length]).multiplyScalar(D.glow ?? 1));
    }
    this.mesh.instanceColor.needsUpdate = true; if (D.dust && n > 5) this.smoke(h.x, h.y, h.z, D.dust, 0.25 + n * 0.015, 1.1, 0.4, 0.35);
  }
  /** Дим або пил. color, розмір, час життя, швидкість угору. */
  smoke(x, y, z, color, size, life, up = 0.6, alpha = 0.5) { const s = this.sm[(this.si = (this.si + 1) % this.sm.length)]; s.position.set(x, y, z); s.material.color.set(color); s.material.rotation = Math.random() * 6; s.userData = { life, max: life, size, up, alpha, dx: (Math.random() - 0.5) * 0.5, dz: (Math.random() - 0.5) * 0.5 }; s.visible = true; }
  shot(from, hits, quiet) {
    this.fl = quiet ? 0 : 0.06; this.smoke(from.x, from.y, from.z, '#b9b5aa', 0.16, 0.7, 0.3, 0.22); this.flash.position.copy(from);
    for (const h of hits.slice(0, 4)) {
      const l = this.tr[(this.ti = (this.ti + 1) % this.tr.length)], to = new THREE.Vector3(h.x, h.y, h.z), d = to.distanceTo(from);
      if (d < 5) continue;
      l.userData = { from: from.clone(), to, d, at: 0 }; l.lookAt(to); l.scale.z = 0.01; l.position.copy(from); l.visible = true; l.material.opacity = 0.55; // іскра летить від дула туди, куди влучило
    }
  }
  /** Спалах світла в точці на t секунд. */
  flare(p, t = 0.12) { this.flash.position.set(p.x, p.y + 0.8, p.z); this.fl = Math.max(this.fl, t); }
  /** Вибух: спалах, земля й уламки врізнобіч, стовп диму. Петарда робить те саме в мініатюрі. */
  blast(p, big) {
    this.flare(p, big ? 0.16 : 0.05); this.matter({ ...p, y: p.y + 0.2 }, 'metal', big ? 46 : 10); if (!big) { this.smoke(p.x, p.y + 0.2, p.z, '#cfcac0', 0.25, 1.2, 0.5, 0.5); return; }
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; this.matter({ x: p.x, y: p.y + 0.1, z: p.z, dx: Math.cos(a), dz: Math.sin(a) }, 'ground', 7, 7); this.smoke(p.x + Math.cos(a) * 0.9, p.y + 0.5 + (i % 3) * 0.5, p.z + Math.sin(a) * 0.9, i % 3 ? '#4a4540' : '#8a7a5c', 1.3, 2.4 + (i % 4) * 0.5, 0.9, 0.55); }
    for (let i = 0; i < 5; i++) this.smoke(p.x, p.y + 0.4 + i * 0.35, p.z, i < 2 ? '#ffd080' : '#ff7a2a', 1.5, 0.34 + i * 0.05, 2.5, 0.95);
  }
  /** Гільза вилітає праворуч угору. right: праворуч від стрільця. */
  casing(at, right, vx = 0, vz = 0) { this.matter({ x: at.x, y: at.y, z: at.z, vx: right.x * 3.4 + vx, vz: right.z * 3.4 + vz }, 'brass', 1); this.p[this.i].vy = 1.6 + Math.random() * 0.8; }
  update(dt) {
    for (const s of this.sm) if (s.visible) { const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; } const k = 1 - u.life / u.max; s.position.x += u.dx * dt; s.position.z += u.dz * dt; s.position.y += u.up * dt; s.scale.setScalar(u.size * (1 + k * 3)); s.material.opacity = u.alpha * (1 - k) * Math.min(1, k * 8); }
    this.fl -= dt; this.flash.intensity = this.fl > 0 ? 60 : 0;
    for (const l of this.tr) if (l.visible) { const u = l.userData; if (u.at >= u.d) { l.visible = false; continue; } u.at += dt * 420; const head = Math.min(u.at, u.d), tail = Math.max(0, u.at - 9); if (tail >= u.d) { l.visible = false; continue; } l.position.lerpVectors(u.from, u.to, (head + tail) / 2 / u.d); l.lookAt(u.to); l.scale.z = Math.max(0.05, head - tail); }
    this.p.forEach((q, i) => {
      if (q.life <= 0) { if (!q.off) { q.off = true; this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); } return; }
      q.off = false; q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const g = this.map.terrain.floor(q.x, q.z, q.y) + 0.01;
      if (q.y < g) { q.y = g; q.vy = q.vy < -1 ? -q.vy * q.b : 0; const k = q.b ? 0.6 : 0; q.vx *= k; q.vz *= k; q.w *= k; }
      q.a += q.w * dt; const k = Math.min(1, q.life * 4); this.m.compose(this.pv.set(q.x, q.y, q.z), this.q.setFromEuler(this.e.set(q.a, q.a * 0.7 + i, 0)), this.sv.set(q.sx * k, q.sy * k, q.sz * k)); this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
