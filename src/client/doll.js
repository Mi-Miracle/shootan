import * as THREE from 'three';
import { Human, WEAR, clothMat, isShell, wearBone, wearGeo } from './human.js';
import { ITEMS } from '../sim/items.js';
import { bulky, burden } from '../sim/inventory.js';
import { MATS } from './parts.js';
import { itemKey, itemModel, upright, wornMods } from './items3d.js';

const BASE = { top: '#8f8d80', cut: 'tee', pants: '#4b4a46', hair: '#3a2a1e', skin: '#c08a6a', seed: 1, shoes: '#b98566' };
/** Фігура гравця для екрана інвентарю: одягнена в те, що справді вдягнено. */
export class Doll {
  constructor(icons) { this.r = icons.r; this.scene = new THREE.Scene(); this.scene.environment = icons.scene.environment; this.scene.environmentIntensity = 0.7; this.cam = new THREE.PerspectiveCamera(24, 0.5, 0.1, 20); const a = new THREE.DirectionalLight('#ffe9cc', 2.8), b = new THREE.DirectionalLight('#9fbbe0', 1.4); a.position.set(-2, 3, -3); b.position.set(3, 1.5, 1.5); this.scene.add(a, b); this.yaw = 0.35; }
  set(p) {
    const g = p.gear, key = ['body', 'legs', 'feet'].map((s) => g[s]?.item ?? '').join(), full = key + Object.entries(g).map(([s, i]) => (i ? s + itemKey(i) : '')).join() + p.held; if (full === this.full) return; this.full = full;
    if (this.h) this.scene.remove(this.h.root);
    const look = { ...BASE }; for (const s of ['body', 'legs', 'feet']) Object.assign(look, WEAR[g[s]?.item]); const h = (this.h = new Human(look, `p${key}`)); this.scene.add(h.root);
    for (const s of ['head', 'face', 'vest', 'back']) { const id = g[s]?.item; if (id && wearBone(id)) h.attach(new THREE.Mesh(wearGeo(id), isShell(id) ? clothMat : MATS), wearBone(id)); }
    for (const s of ['body', 'vest', 'back']) if (g[s]) for (const q of wornMods(g[s])) h.attach(q, 'chest');
    if (g.hands) for (const q of h.hands) q.material = clothMat.clone();
    const put = (it, bone, abs, rot) => { const m = itemModel(it); m.rotation.set(...rot); h.attach(m, bone, abs); return m; }, back = g.back ? { schoolbag: 0.32, backpack: 0.4, milpack: 0.44 }[g.back.item] : 0.17;
    for (const [s, x, t] of [['shoulder', 0.1, 0.16], ['shoulder2', -0.1, -0.16]]) if (g[s] && g[s].uid !== p.held) { const m = upright(g[s].item); put(g[s], 'chest', [x, 1.22, back + (x > 0 ? 0 : 0.03)], m ? [0, Math.PI / 2, t] : [Math.PI / 2, t, 0]); }
    if (g.holster && g.holster.uid !== p.held) put(g.holster, 'hips', [0.2, 0.93, 0.0], [-1.45, 0, 0]);
    if (g.melee && g.melee.uid !== p.held) put(g.melee, 'hips', [-0.2, 0.9, 0.02], upright(g.melee.item) ? [0.15, Math.PI / 2, 0] : [-1.5, 0, 0]);
    h.b.armL.rotation.set(0.05, 0, 0.06); h.b.armR.rotation.set(0.05, 0, -0.06); h.b.foreL.rotation.x = h.b.foreR.rotation.x = 0.18;
    const held = Object.values(g).find((i) => i && i.uid === p.held); if (held) { h.b.armR.rotation.x = 0.25; h.b.foreR.rotation.x = 1.15; const m = itemModel(held), D = ITEMS[held.item], two = !!D.melee; m.position.set(-0.03, -0.09, two ? 0 : 0.0); m.rotation.set(two ? 0 : -1.4, 0, 0); h.b.handR.add(m); if (!two && D.slots[0] !== 'holster') { h.b.armL.rotation.set(0.75, 0, 0.35); h.b.foreL.rotation.x = 1.0; } }
    const load = burden(p); if (load) { // річ у руках: велика перед грудьми, мала в долоні
      const big = bulky(load), m = itemModel(load); if (big) { h.b.armL.rotation.set(0.55, 0, 0.12); h.b.armR.rotation.set(0.55, 0, -0.12); h.b.foreL.rotation.x = h.b.foreR.rotation.x = 1.0; } else { h.b.armR.rotation.x = 0.35; h.b.foreR.rotation.x = 1.25; }
      const box = new THREE.Box3().setFromObject(m), s = box.getSize(new THREE.Vector3()), q = box.getCenter(new THREE.Vector3()), k = Math.min(1, (big ? 0.62 : 0.3) / Math.max(s.x, s.y, s.z)), w = new THREE.Group(); m.position.sub(q); w.add(m); w.scale.setScalar(k);
      h.root.updateMatrixWorld(true); const at = h.b.handR.getWorldPosition(new THREE.Vector3()); h.root.worldToLocal(at); w.position.set(big ? 0 : at.x, at.y + (big ? 0.06 : -0.02), at.z - (big ? 0.12 : 0.06)); h.root.add(w);
    }
  }
  draw(ctx, t) {
    const c = ctx.canvas; this.h.root.rotation.y = this.yaw; this.h.b.chest.rotation.x = Math.sin(t * 1.7) * 0.012; this.h.b.head.rotation.y = Math.sin(t * 0.5) * 0.1;
    this.r.setSize(c.width, c.height, false); this.cam.aspect = c.width / c.height; const d = 2.1 / 2 / Math.tan(12 * Math.PI / 180); this.cam.position.set(0, 0.95, -d); this.cam.lookAt(0, 0.95, 0); this.cam.updateProjectionMatrix(); this.r.render(this.scene, this.cam); ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(this.r.domElement, 0, 0);
  }
}
