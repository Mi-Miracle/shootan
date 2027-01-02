import assert from 'node:assert/strict';
import test from 'node:test';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { BREACH, TICK } from '../src/sim/config.js';
import { allItems } from '../src/sim/inventory.js';
import { feltTemp } from '../src/sim/survival.js';
import { POCKET, ROOTHEART, at, coreAt, inPocket, isPocket, kindAt } from '../src/sim/breachdata.js';
import { EPOCHS, ROOTHOUSES, rootProps } from '../src/sim/rootdata.js';
import { gateNear, litOf, openBreach, rootShelter } from '../src/sim/breach.js';
import { openPoints } from '../src/sim/points.js';
import { Host } from '../src/net/host.js';
import { Replica } from '../src/net/replica.js';

const map = new ZoneMap(), fresh = () => { const w = new World({ map, seed: 11 }); w.happen.next = 1e9; w.storm.t = 1e9; const p = w.addPlayer('a'); p.cheat = { ghost: true }; return [w, p]; };
const run = (w, sec) => { for (let i = 0; i < sec / TICK; i++) w.step(TICK); }, into = (w, p) => { const g = gateNear(w, p.x); Object.assign(p, { x: g.x, y: g.y, z: g.z, vx: 0, vz: 0, warp: 0 }); run(w, TICK * 2); };
const stand = (w, p, i) => { const e = EPOCHS[i], c = at(e, 'root'), k = Math.hypot(e.x, e.z), x = c.x + e.x / k * 1.9, z = c.z + e.z / k * 1.9; Object.assign(p, { x, z, y: map.terrain.height(x, z), yaw: Math.atan2(x - c.x, z - c.z), pitch: -0.1, vx: 0, vz: 0 }); p.input = { ...p.input, yaw: p.yaw, pitch: p.pitch, mx: 0, mz: 0 }; };
const touch = (w, p, i) => { stand(w, p, i); run(w, TICK * 2); w.action(p.id, { type: 'interact' }); run(w, BREACH.touch + 0.3); };

test('Корінь Каменя: до всіх каменів і до Серця можна дійти, за край ні', () => {
  map.pocket = 4; map.focus([{ x: POCKET.root, z: 0 }], 9); const S = 0.5, N = 640, r = 0.36, free = (i, j) => { const x = POCKET.root + (i - N / 2) * S, z = (j - N / 2) * S, y = map.terrain.height(x, z); return !map.col.near(x, z, r).some((c) => c.maxY > y + 0.5 && c.minY < y + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)); };
  const k0 = (124 / S + N / 2) * N + N / 2, seen = new Set([k0]), q = [k0]; let far = 0; for (let n = 0; n < q.length; n++) { const i = q[n] % N, j = Math.floor(q[n] / N); far = Math.max(far, Math.hypot(i - N / 2, j - N / 2) * S); for (const k of [q[n] + 1, q[n] - 1, q[n] + N, q[n] - N]) if (k > 0 && k < N * N && !seen.has(k) && free(k % N, Math.floor(k / N))) { seen.add(k); q.push(k); } }
  const near = (x, z, d) => q.some((k) => Math.hypot((k % N - N / 2) * S - x, (Math.floor(k / N) - N / 2) * S - z) < d); assert.ok(far < 150, `край ${far}`); for (const e of EPOCHS) assert.ok(near(e.x, e.z, 1.6), e.name); const c = coreAt('root'); assert.ok(near(c.x - POCKET.root, c.z, 1.6), 'Серце');
  for (const h of ROOTHOUSES) assert.ok(near(h.x, h.z, 1.5), `${h.type} зачинено`); assert.equal([...map.chunks.keys()].filter(isPocket).length, 4); const P = rootProps().filter((p) => p.box); for (const a of P) for (const h of ROOTHOUSES) assert.ok(Math.abs(a.x - h.x) > a.box[0] + 2 || Math.abs(a.z - h.z) > a.box[1] + 2, `${a.type} у ${h.type}`);
});
test('Корінь Каменя відкривається рідко, шість каменів показують Серце, винесене закриває Розлом', () => {
  const [w, p] = fresh(); p.cheat.god = true; openBreach(w); assert.equal(w.breach.kind, undefined); w.breach.n = BREACH.root - 1; openBreach(w); const b = w.breach; assert.equal(b.kind, 'root'); into(w, p); assert.equal(kindAt(p.x), 'root'); assert.ok(inPocket(p.x)); assert.ok(feltTemp(w, p) > -6); const hearts = () => [...w.loot.values()].filter((l) => l.it.item === ROOTHEART); assert.equal(hearts().length, 0, 'спершу камені');
  for (let i = 0; i < 6; i++) { touch(w, p, i); assert.equal(litOf(b), i + 1, EPOCHS[i].name); } assert.equal(hearts().length, 1); const l = hearts()[0]; Object.assign(p, { x: l.x, z: l.z + 1.2, y: map.terrain.height(l.x, l.z + 1.2), yaw: 0, pitch: -0.6 }); w.action(p.id, { type: 'take', uid: l.it.uid }); run(w, 0.4); assert.ok([...allItems(p)].some((i) => i.item === ROOTHEART)); run(w, 6); assert.equal(hearts().length, 0);
  const v = new World({ map, seed: 3 }); assert.ok(v.load(JSON.parse(JSON.stringify(w.save())))); assert.equal(v.breach.lit, 63); assert.equal(kindAt(v.players.get('a').x), 'root'); into(w, p); assert.equal(w.breach.phase, 'closing'); run(w, BREACH.calm + 1); assert.equal(w.breach.phase, 'shut'); w.storm.n = w.breach.next; run(w, 1); assert.equal(w.breach.kind, undefined, 'далі знову звичайні');
});
test('Корінь б\'є хвилею: попереджає, відкритого ранить, за каменем ні', () => {
  const [w, p] = fresh(); openBreach(w, null, 'root'); into(w, p); const c = POCKET.root; stand(w, p, 0); assert.ok(rootShelter(w, p), 'камінь пам\'яті прикриває'); w.breach.beat = 1; run(w, 1.2); assert.equal(p.hp, 100); Object.assign(p, { x: c, z: 30, y: map.terrain.height(c, 30) }); assert.ok(!rootShelter(w, p)); w.breach.beat = BREACH.warn + 0.2; w.drainEvents(); run(w, 0.5); assert.ok(w.drainEvents().some((e) => e.type === 'breach' && e.do === 'warn')); run(w, BREACH.warn); assert.ok(p.hp < 90 && p.hp > 50, `${p.hp}`);
});
test('Онлайн: камені пам\'яті спільні, гравець бачить Корінь і своїх', () => {
  const host = new Host({ map }), W = host.world, all = [], join = (name) => { const g = { ev: [], in: [] }; g.c = host.connect((s) => g.in.push(s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => host.receive(g.c, s), who: { name, token: `${name}-token-0123456789` } }); all.push(g); return g; }; W.happen.next = W.storm.t = 1e9; const a = join('Оля'), b = join('Тарас'), go = (sec) => { for (let i = 0; i < sec / TICK; i++) { host.step(); for (const g of all) { for (const s of g.in.splice(0)) g.r.receive(s); g.r.send({ mx: 0, mz: 0, yaw: g.yaw ?? g.r.me.yaw, pitch: g.yaw === undefined ? 0 : -0.1 }); g.ev.push(...g.r.update(TICK)); } } }; go(0.5);
  const [A, B] = [a, b].map((g) => W.players.get(g.r.me.id)); for (const p of [A, B]) p.cheat = { god: true, ghost: true }; W.storm.n = W.pointsN = 1; openPoints(W); go(2.5); assert.equal(a.r.world.points.length, 3); assert.ok(a.r.map.guests.has(`pt:${W.points[0].id}`), 'перешкода точки є й у гравця'); openBreach(W, null, 'root'); for (const p of [A, B]) { const g = gateNear(W, p.x); Object.assign(p, { x: g.x, y: g.y, z: g.z, warp: 0 }); } go(1.5); assert.ok(kindAt(A.x) === 'root' && kindAt(a.r.me.x) === 'root'); assert.ok([...a.r.map.chunks.values()].every((c) => c.pocket)); stand(W, A, 2); a.yaw = A.yaw; go(0.7); a.r.act({ type: 'interact' }); go(BREACH.touch + 1.5); assert.equal(litOf(W.breach), 1); assert.equal(b.r.world.breach.lit, 4); assert.ok(b.r.world.players.has(A.id));
});
