import assert from 'node:assert/strict';
import test from 'node:test';
import { TICK } from '../src/sim/config.js';
import { FORT, FORTS } from '../src/sim/strongholds.js';
import { SQUADS, muster } from '../src/sim/people.js';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';

const map = new ZoneMap(), bases = SQUADS.filter((s) => FORTS[s.key]), run = (w, sec) => { for (let i = 0; i < sec / TICK; i++) w.step(TICK); };
test('Бази: вісім, споруди в межах стіни, не одна в одній, на рівній землі й не на дорозі', () => {
  assert.equal(bases.length, 8); const S = map.plan.structs; for (const s of bases) {
    const l = S.filter((o) => o.opt?.since === 6 && Math.hypot(o.x - s.x, o.z - s.z) < 40 && !['outpost', 'rampart'].includes(o.type)), [W, D] = s.seat % 2 ? [FORT.d, FORT.w] : [FORT.w, FORT.d]; assert.ok(l.length >= 6, s.key);
    for (const a of l) { assert.ok(Math.abs(a.x - s.x) + a.w / 2 < W && Math.abs(a.z - s.z) + a.d / 2 < D, `${s.key}: ${a.type} за стіною`); for (const b of l) if (a !== b) assert.ok(Math.abs(a.x - b.x) > (a.w + b.w) / 2 - 0.02 || Math.abs(a.z - b.z) > (a.d + b.d) / 2 - 0.02, `${s.key}: ${a.type} у ${b.type}`); }
    const H = []; for (let i = -5; i < 6; i++) for (let j = -5; j < 6; j++) H.push(map.terrain.height(s.x + i * 4.5, s.z + j * 4.5)); assert.ok(Math.max(...H) - Math.min(...H) < 1, s.key); assert.ok(!map.plan.onRoad(s.x, s.z, FORT.w * 1.9, FORT.d * 1.9, 0), `${s.key} на дорозі`);
  }
});
test('Бази: ватажок і комірник сидять удома, вартові стоять біля брами, крізь неї можна зайти', () => {
  for (const key of ['atp', 'misia', 'lisny']) {
    const s = SQUADS.find((q) => q.key === key), w = new World({ map, seed: 7 }), p = w.addPlayer('a'), [u, v] = [[0, 1], [1, 0], [0, -1], [-1, 0]][s.seat]; p.cheat = { god: true, ghost: true }; w.storm.t = w.happen.next = 1e9; Object.assign(p, { x: s.x + u * 40, z: s.z + v * 40 }); p.y = map.terrain.height(p.x, p.z); run(w, 1); if (!w.zombies.some((z) => z.squad?.key === key)) muster(w, { kind: 'camp', ...s }, 0); run(w, 6);
    const men = w.zombies.filter((z) => z.squad?.key === key), seats = map.buildings.filter((b) => b.seats && Math.hypot(b.x - s.x, b.z - s.z) < 40).flatMap((b) => b.seats); for (const no of [0, 1, 2, 3]) { const m = men.find((z) => z.no === no), q = seats.find((o) => o.no === no); assert.ok(m && q, `${key}: місце ${no}`); assert.ok(Math.hypot(m.x - q.x, m.z - q.z) < 1.2, `${key}: ${no} не на місці`); }
    for (let d = 27; d > 12; d -= 0.5) { const x = s.x + u * d, z = s.z + v * d, y = map.terrain.height(x, z); assert.ok(!map.col.near(x, z, 0.4).some((c) => c.maxY > y + 0.6 && c.minY < y + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.4 : x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4)), `${key}: прохід загороджено за ${d} м`); }
  }
});
test('Бази в старому збереженні: гравець і авто, що стояли на місці бази, опиняються поруч, а не в стіні', () => {
  const s = bases[0], w = new World({ map, seed: 7 }), p = w.addPlayer('a'); Object.assign(p, { x: s.x + 1, z: s.z + 1 }); p.y = map.terrain.height(p.x, p.z); w.life.visit(p.x, p.z); run(w, 0.5); const v0 = w.vehicles[0]; if (v0) Object.assign(v0, { x: s.x - 6, z: s.z - 6 }); const d = JSON.parse(JSON.stringify(w.save())); d.dug = 5; delete d.points; delete d.pointsN; const q = new World({ map, seed: 7 }); assert.ok(q.load(d)); const r = q.players.get('a'); assert.ok(Math.abs(r.x - s.x) > FORT.d || Math.abs(r.z - s.z) > FORT.d, 'гравець поза базою'); for (const v of q.vehicles) assert.ok(Math.hypot(v.x - s.x, v.z - s.z) > 20, 'авто поза базою'); run(q, 1); assert.deepEqual(q.points, []);
});
