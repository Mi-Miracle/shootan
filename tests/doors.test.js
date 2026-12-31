import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { TICK } from '../src/sim/config.js';
import { SWING, isLeaf, pushLeaf, settleDoors } from '../src/sim/doors.js';
import { makeZombie } from '../src/sim/zombies.js';

const map = new ZoneMap(), town = map.places.find((q) => q.kind === 'town') ?? map.places[0];
const fresh = () => { const w = new World({ map, seed: 7 }), p = w.addPlayer(1); w.life.visit(town.x, town.z); w.storm.t = 1e9; w.zombies = []; w.animals = []; p.cheat = { god: true, ghost: true }; return [w, p]; };
const n = (o) => { const r = o.leaf.rot + SWING; return [Math.sin(r), Math.cos(r)]; }, mid = (o) => [(o.box.minX + o.box.maxX) / 2, (o.box.minZ + o.box.maxZ) / 2];
/** Стати перед стулкою й дивитися на неї. */
const face = (p, o, d = 1.1, s = 1) => { const [nx, nz] = n(o), [x, z] = mid(o); Object.assign(p, { x: x + nx * d * s, z: z + nz * d * s, y: o.leaf.y + 0.02, yaw: Math.atan2(nx * s, nz * s), pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, vehicle: null }); };
const free = (o) => { const [nx, nz] = n(o), [x, z] = mid(o); return [1, -1].every((s) => map.col.clear(x + nx * 0.1 * s, o.y, z + nz * 0.1 * s, x + nx * 1.4 * s, o.y, z + nz * 1.4 * s) && !map.col.near(x + nx * s, z + nz * s, 0.35).some((c) => (c.cyl ? Math.hypot(c.x - x - nx * s, c.z - z - nz * s) < c.r + 0.3 : c.minX < x + nx * s + 0.3 && c.maxX > x + nx * s - 0.3 && c.minZ < z + nz * s + 0.3 && c.maxZ > z + nz * s - 0.3) && c.maxY > o.leaf.y + 0.5 && c.minY < o.leaf.y + 1.6)); };
const doors = (w) => Object.values(map.breakables).filter((o) => isLeaf(o) && !w.broken.has(o.id));

test('Двері: у будівлях є і зачинені, і відчинені; E відчиняє й зачиняє, зачинені не пускають і затуляють', () => {
  let [w, p] = fresh(); const all = doors(w), shut = all.filter((o) => o.shut); assert.ok(all.length > 60, `стулок ${all.length}`); assert.ok(shut.length > all.length * 0.3 && shut.length < all.length * 0.7);
  let seen = 0; for (const o of shut) { if (!free(o)) continue; face(p, o); const f = w.findInteract(p); if (f?.kind !== 'leaf' || f.ref !== o) continue; seen++; const [nx, nz] = n(o), [x, z] = mid(o), clear = () => map.col.clear(x + nx, o.y, z + nz, x - nx, o.y, z - nz);
    assert.ok(!clear(), 'зачинена затуляє'); w.action(1, { type: 'interact' }); assert.ok(!o.shut); assert.ok(clear(), 'відчинена ні'); assert.equal(w.doors.get(o.id), 1);
    const v = JSON.parse(JSON.stringify(w.save())); w.doors = new Map(); settleDoors(w); assert.ok(o.shut); assert.ok(w.load(v)); assert.ok(!o.shut, 'стан дверей зберігається'); p = w.players.get(1); if (seen > 2) break; }
  assert.ok(seen > 0, 'до якихось дверей можна підійти');
});
test('Двері: не зачиняються, коли хтось у прорізі; зомбі виламує, людина відчиняє', () => {
  const [w, p] = fresh(), o = doors(w).find((q) => q.shut && free(q)), [x, z] = mid(o), [nx, nz] = n(o); face(p, o); w.interact(p); assert.ok(!o.shut);
  const m = makeZombie(w, x, z, 'walker'); m.y = o.leaf.y; w.zombies = [m]; w.doors.set(o.id, 1); face(p, o); w.interact(p); assert.ok(!o.shut, 'зомбі в прорізі'); w.zombies = [];
  w.doors.set(o.id, 0); settleDoors(w, [o]); const man = { id: 5, x: x + nx * 0.5, z: z + nz * 0.5, y: o.leaf.y }; assert.ok(pushLeaf(w, man, -nx, -nz, TICK, 0)); assert.ok(!o.shut, 'людина відчинила');
  w.doors.set(o.id, 0); settleDoors(w, [o]); const z1 = { id: 6, x: x + nx * 0.5, z: z + nz * 0.5, y: o.leaf.y }; let t = 0; while (!w.broken.has(o.id) && t < 60) { pushLeaf(w, z1, -nx, -nz, TICK, 30); t += TICK; } assert.ok(t > 3 && t < 20, `виламав за ${t.toFixed(1)} с`); assert.ok(o.cols.every((c) => c.gone));
});
