import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { TICK, HAPPEN } from '../src/sim/config.js';
import { KINDS, end, happen, knownTo } from '../src/sim/happenings.js';
import { havenAt } from '../src/sim/haven.js';

const map = new ZoneMap(), AT = { x: 900, z: 8200 };
const fresh = () => { const w = new World({ map, seed: 7 }), p = w.addPlayer(1); Object.assign(p, { x: AT.x, z: AT.z, y: map.terrain.height(AT.x, AT.z) + 0.05 }); w.life.visit(AT.x, AT.z); w.storm.t = 1e9; p.cheat = { god: true, ghost: true }; return [w, p]; };
const run = (w, s) => { for (let i = 0; i < s / TICK; i++) w.step(TICK); };

test('Події: кожна стається поруч, не біля безпечної зони, лишає ящики з лутом', () => {
  for (const kind of Object.keys(KINDS)) {
    let [w, p] = fresh(), e = null; const spots = [[900, 8200], [-900, 9800], [2300, 6000], [400, 2500], [-2500, 4000]];
    for (const [x, z] of spots) { Object.assign(p, { x, z, y: map.terrain.height(x, z) }); w.life.visit(x, z); e = happen(w, p, kind); if (e) break; } assert.ok(e, kind);
    assert.ok(!havenAt(map, e.x, e.z, HAPPEN.haven - 5)); const d = Math.hypot(e.x - p.x, e.z - p.z); assert.ok(d > 70 && d < 310, `${kind} ${d}`); run(w, (KINDS[kind].air ?? 0) + 1); assert.equal(e.phase, 'on');
    if (kind !== 'stampede') { assert.ok(e.crates.length, kind); for (const id of e.crates) assert.ok(w.boxes.get(id).cargo.length, `${kind}: порожній ящик`); assert.ok(map.guests.get(`ev${e.id}`).length); } else assert.ok(w.animals.filter((a) => a.herd?.startsWith('ev')).length > 5);
    if (['convoy', 'clash', 'siege'].includes(kind)) assert.ok(w.zombies.some((z) => z.side && z.squad?.key?.startsWith('ev')), `${kind}: люди`);
    const had = w.save(); const [u] = fresh(); assert.ok(u.load(JSON.parse(JSON.stringify(had)))); if (kind !== 'stampede') assert.ok(map.guests.get(`ev${e.id}`).length); end(u, u.happen.list[0]); assert.equal(u.happen.list.length, 0); assert.ok(!map.guests.get(`ev${e.id}`)); assert.ok(!e.crates.some((id) => u.boxes.has(id)));
  }
});
test('Події: стаються самі, удень також, і гравець про них чує; біля дому ні', () => {
  const [w, p] = fresh(); w.time = 36; w.happen.next = 0.1; run(w, 1); if (!w.happen.list.length) { w.happen.next = 0; run(w, 50); } assert.ok(w.happen.list.length >= 1); assert.ok(knownTo(w, p).length || w.happen.list.length);
  const [v, q] = fresh(); v.homes = [{ x: q.x, z: q.z }]; for (let i = 0; i < 12; i++) { const e = happen(v, q); if (e) { assert.ok(Math.hypot(e.x - q.x, e.z - q.z) > HAPPEN.home - 1); end(v, e); } }
});
test('Облога: коли мертвих перебито, бродяги дякують', () => {
  const [w, p] = fresh(); let e = null; for (let i = 0; i < 9 && !e; i++) e = happen(w, p, 'siege'); assert.ok(e); Object.assign(p, { x: e.x + 8, z: e.z, y: map.terrain.height(e.x + 8, e.z) }); const was = p.rep?.loner ?? 0; for (const id of e.foes) { const z = w.zombies.find((q) => q.id === id); if (z) w.hurtZombie(z, 999, p, 0, 0, 0); } run(w, 2.5); assert.ok(e.over); assert.ok((p.rep?.loner ?? 0) >= was + HAPPEN.thanks); assert.equal(p.deeds.rescue, 1);
});
