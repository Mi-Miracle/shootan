import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { RIDES } from '../src/sim/rides.js';
import { makeZombie } from '../src/sim/zombies.js';
import { LINES, SPOTS, WAGONS, carsOf, trackOf } from '../src/sim/railline.js';
import { crewOf, trainTrouble } from '../src/sim/railway.js';

const map = new ZoneMap(), K = trackOf(map), fresh = () => { for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.warIn = 1e9; return [w, p]; };
const run = (w, sec, f) => { for (let i = 0; i < sec * 60; i++) { f?.(); w.step(); } }, calm = (w) => { w.zombies = w.zombies.filter((z) => z.rail); w.animals = []; };
const by = (w, p, t, side = 6) => { const c = carsOf(map, t)[0], x = c.x + Math.cos(c.yaw) * side, z = c.z - Math.sin(c.yaw) * side; Object.assign(p, { x, z, y: map.terrain.height(x, z), vx: 0, vy: 0, vz: 0 }); w.life.visit(x, z); w.life.fresh = true; };

test('Колія: відрізки не перетинаються, біля кожної зупинки поміст, що не стоїть на рейках', () => {
  const spans = LINES.map((l) => l.stops.map(([x, z]) => K.near(x, z))); for (const [i, s] of spans.entries()) { assert.ok(s[0] < s[1] && s[1] < s[2]); if (i) assert.ok(s[0] - spans[i - 1][2] > 60, `${LINES[i].id}`); }
  const l = map.plan.structs.filter((s) => s.type === 'halt'); assert.equal(l.length, 12, 'помости'); for (const s of l) { let d = Infinity; for (let q = K.near(s.x, s.z) - 60, e = q + 120; q < e; q += 1) { const [x, z] = K.at(q); d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - s.x) - s.w / 2), Math.max(0, Math.abs(z - s.z) - s.d / 2))); } assert.ok(d > 1.5 && d < 5, `поміст ${s.x} ${s.z}: ${d}`); }
  for (const s of map.plan.structs) if (!['bridge', 'wagon', 'greatwall', 'slabgate'].includes(s.type)) { const k = K.near(s.x, s.z), [x, z] = K.at(k); assert.ok(Math.abs(x - s.x) > s.w / 2 || Math.abs(z - s.z) > s.d / 2, `${s.type} на колії`); }
});
test('Поїзди ходять між зупинками самі, з екіпажем поблизу й без нього вдалині', () => {
  const [w, p] = fresh(); w.step(); assert.equal(w.trains.length, 4); const t = w.trains.find((q) => q.line === 'mid'), s0 = w.trains.map((q) => q.s); for (const q of w.trains) q.wait = 0; run(w, 60); for (const [i, q] of w.trains.entries()) assert.ok(Math.abs(q.s - s0[i]) > 300, `${q.line} ${q.s - s0[i]}`);
  p.cheat = { god: true, ghost: true }; by(w, p, t, 60); run(w, 1, () => calm(w)); assert.equal(t.live, true); assert.equal(crewOf(w, t).length, 5); const z = crewOf(w, t)[1], x = z.x; run(w, 4, () => calm(w)); assert.ok(Math.abs(z.x - x) + Math.abs(z.z - z.homeZ) > 5 || t.wait); 
  Object.assign(p, { x: p.x, z: p.z + 900 }); w.life.fresh = true; run(w, 1); assert.equal(t.live, false); assert.equal(t.men, 5);
});
test('Підвезуть своїх, ворогів ні; без екіпажу машина стає, вантаж вільний', () => {
  const [w, p] = fresh(); w.step(); const t = w.trains.find((q) => q.line === 'mid'); t.wait = w.time + 1; p.cheat = { god: true }; by(w, p, t, 2.4); run(w, 0.5, () => calm(w)); assert.equal(trainTrouble(w, t, p), null); assert.equal(w.nearbyBoxes(p).includes(t), false, 'вантаж під охороною');
  w.action('p', { type: 'noop' }); const f = () => { const c = carsOf(map, t)[0]; p.yaw = Math.atan2(-(c.x - p.x), -(c.z - p.z)); p.pitch = 0; return w.findInteract(p); }; assert.equal(f()?.kind, 'ride'); w.setInput('p', { yaw: p.yaw }); w.step(); w.action('p', { type: 'interact' }); w.step(); assert.equal(p.ride?.kind, 'train'); t.wait = 0; const s = t.s; run(w, 25, () => calm(w)); assert.ok(Math.abs(t.s - s) > 80); const c = carsOf(map, t)[1]; assert.ok(Math.hypot(p.x - c.x, p.z - c.z) < 5, 'їде разом'); assert.ok(p.y > map.terrain.height(p.x, p.z) + 0.8);
  w.action('p', { type: 'interact' }); w.step(); assert.equal(p.ride, undefined); assert.deepEqual(t.crew, {});
  for (const z of crewOf(w, t)) w.hurtZombie(z, 999, { id: null, kills: 0, x: 0, z: 0 }, 0, 0, 0); run(w, 30, () => { p.hp = 100; }); assert.equal(t.men, 0); assert.equal(t.v, 0); by(w, p, t, 2.4); run(w, 0.3); assert.ok(t.cargo.length > 3); assert.ok(w.nearbyBoxes(p).includes(t), 'вантаж вільний');
  const save = JSON.parse(JSON.stringify(w.save())), w2 = new World({ map, seed: 5 }); w2.addPlayer('p'); assert.ok(w2.load(save)); assert.equal(w2.trains.length, 4); assert.equal(w2.trains.find((q) => q.line === 'mid').men, 0);
  by(w, p, t, 2000); t.lost = w.time - 99; run(w, 0.2); assert.equal(t.men, 5, 'пригнали іншу');
});
test('Потяг збиває зомбі, гальмує перед авто, а міна його підриває; місця й габарити сходяться', () => {
  const [w, p] = fresh(); w.step(); const t = w.trains.find((q) => q.line === 'west'), way = (d) => K.at(t.s + t.way * d); p.cheat = { god: true, ghost: true }; t.s = K.near(-10700, -7560); t.to = K.near(-9700, -7530); t.way = 1; t.wait = null; w.step(); by(w, p, t, 30); run(w, 6, () => calm(w)); assert.ok(t.v > 3);
  const [x, q] = way(25), v = w.vehicles[0], m = makeZombie(w, x, q); calm(w); for (const z of crewOf(w, t)) z.ammo = 0, z.load = 1e9; w.zombies.push(m); w.step(); for (let i = 0; i < 400 && m.state !== 'dead'; i++) { m.x = x; m.z = q; w.step(); } assert.equal(m.state, 'dead', 'збило');
  const [cx, cz] = way(70); Object.assign(v, { x: cx, z: cz, y: map.terrain.height(cx, cz) }); run(w, 25, () => { calm(w); v.x = cx; v.z = cz; }); assert.ok(Math.abs(t.v) < 0.1, `став: ${t.v}`); assert.ok(Math.hypot(t.x - cx, t.z - cz) > 4);
  v.x += 900; t.block = Infinity; const [mx, mz] = way(14), it = w.make('landmine'); it.armed = true; w.placeLoot(it, mx, map.terrain.height(mx, mz) + 0.05, mz); const hp = t.hp; run(w, 12, () => calm(w)); assert.ok(t.hp < hp, 'підрив');
  for (const k of ['drezyna', 'train']) assert.equal(RIDES[k].seats, SPOTS[k].length + 1); assert.ok(WAGONS.van.l > WAGONS.drez.l);
});
