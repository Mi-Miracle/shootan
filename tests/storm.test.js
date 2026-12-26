import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { TICK, RIFT } from '../src/sim/config.js';
import { startStorm, nestsNear } from '../src/sim/rift.js';
import { openSky } from '../src/sim/storm.js';
import { makePerson } from '../src/sim/people.js';
import { makeZombie } from '../src/sim/zombies.js';
import { buildingAt } from '../src/sim/senses.js';

const fresh = () => { const w = new World({ seed: 5 }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.respawns = []; w.animalRespawns = []; w.storm.t = 1e9; w.weather.rain = 0; return [w, p]; };
const run = (w, s, f) => { for (let i = 0; i < s / TICK; i++) { w.animals = []; w.step(TICK); f?.(); } };
const stand = (p, x, y, z) => Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true, landing: 0 });

test('Викид: просто неба за одну заграву гинеш, під дахом живий', () => {
  const [w, p] = fresh(); let waves = 0; startStorm(w); w.storm.t = 0.1; const at = { x: p.x, z: p.z }; run(w, RIFT.peak + 1, () => { w.zombies = []; if (p.alive) stand(p, at.x, w.map.terrain.height(at.x, at.z), at.z); waves += w.drainEvents().filter((e) => e.type === 'wave').length; });
  assert.equal(waves, RIFT.waves.length); assert.ok(!p.alive); assert.equal(p.cause, 'sky');
});
test('Викид: вибите вікно поруч пропускає трохи неба, ціле ні', () => {
  const [w, p] = fresh(), b = w.map.buildings.find((q) => q.inside && q.panes.some((o) => o.whole) && q.doors.length), q = b.panes.find((o) => o.whole), I = b.inside, cx = (I.minX + I.maxX) / 2, cz = (I.minZ + I.maxZ) / 2, l = Math.hypot(cx - q.x, cz - q.z);
  stand(p, q.x + (cx - q.x) / l * 0.8, q.y - 1, q.z + (cz - q.z) / l * 0.8); assert.ok(buildingAt(w, p.x, p.z)); const whole = openSky(w, p); w.broken.add(q.brk); const hole = openSky(w, p); assert.ok(hole > whole && hole < 0.4, `${whole} ${hole}`);
});
test('Викид: люди біжать під дах, зомбі потім лютують, поруч з\'являються знахідки', () => {
  const [w, p] = fresh(), b = w.map.buildings.find((q) => q.inside && q.doors.length), d = b.doors[0], out = [d.ox + (d.ox - d.ix) * 9, d.oz + (d.oz - d.iz) * 9]; p.cheat = { god: true, ghost: true }; stand(p, out[0] + 2, w.map.terrain.height(...out) + 0.2, out[1]);
  const m = makePerson(w, 'loner', ...out); w.zombies = [m]; startStorm(w); run(w, 25, () => { w.zombies = [m]; }); assert.ok(buildingAt(w, m.x, m.z), 'людина в хаті');
  w.storm.t = 0; run(w, RIFT.peak - 2, () => { w.zombies = [m]; }); assert.equal(m.state === 'dead', false);
  const near = nestsNear(w, 0, 0, 1000, true); let got = 0; for (let n = 1; n < 12 && !got; n++) { w.storm.n = n; w.riftCache = null; const q = nestsNear(w, 0, 0, 1000, true).flatMap((o) => o.list).find((a) => a.find); if (!q) continue; w.storm.n = n - 1; stand(p, q.x + 30, q.y, q.z); const had = w.loot.size; w.storm.phase = 'peak'; w.storm.t = 0; w.step(TICK); got = [...w.loot.values()].filter((l) => l.fresh).length; assert.ok(w.loot.size >= had); } assert.ok(got > 0, `знахідки ${near.length}`); assert.ok(w.storm.rage > 0);
  const z = makeZombie(w, p.x + 5, p.z); assert.ok(z.state === 'idle');
});
