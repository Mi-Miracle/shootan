import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { BREACH, TICK } from '../src/sim/config.js';
import { allItems } from '../src/sim/inventory.js';
import { openSky } from '../src/sim/storm.js';
import { feltTemp } from '../src/sim/survival.js';
import { beyond } from '../src/sim/geography.js';
import { CORE, ENTRY, GATE, POCKET, at, inPocket, isPocket, pocketProps } from '../src/sim/breachdata.js';
import { HEART, gateNear, openBreach } from '../src/sim/breach.js';
import { Host } from '../src/net/host.js';
import { Replica } from '../src/net/replica.js';

const map = new ZoneMap(), I0 = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
function fresh() { const w = new World({ map, seed: 11 }); w.happen.next = 1e9; w.storm.t = 1e9; const p = w.addPlayer('a'); p.cheat = { god: true, ghost: true }; return [w, p]; }
const run = (w, sec) => { for (let i = 0; i < sec / TICK; i++) w.step(TICK); }, heartOf = (p) => [...allItems(p)].find((i) => i.item === HEART), lying = (w) => [...w.loot.values()].filter((l) => l.it.item === HEART);
/** Ставить гравця просто в тріщину порталу. */
const into = (w, p) => { const g = gateNear(w, p.x); Object.assign(p, { x: g.x, y: g.y, z: g.z, vx: 0, vz: 0, warp: 0 }); run(w, TICK * 2); };
const grab = (w, p) => { const l = lying(w)[0]; Object.assign(p, { x: l.x, y: map.terrain.height(l.x, l.z + 1.2), z: l.z + 1.2, yaw: 0, pitch: -0.6 }); w.action(p.id, { type: 'take', uid: l.it.uid }); run(w, 0.4); };

test('Замерзле селище: від порталу до Серця можна дійти пішки, а за крижаний вінець ні', () => {
  map.pocket = 1; map.focus([{ x: POCKET.x, z: POCKET.z }], 9); const S = 0.5, N = 640, r = 0.36, free = (i, j) => { const x = POCKET.x + (i - N / 2) * S, z = (j - N / 2) * S, y = map.terrain.height(x, z); return !map.col.near(x, z, r).some((c) => c.maxY > y + 0.5 && c.minY < y + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)); };
  const k0 = Math.round(ENTRY.z / S + N / 2) * N + N / 2, seen = new Map([[k0, 0]]), q = [k0]; let far = 0, core = null; for (let n = 0; n < q.length; n++) { const i = q[n] % N, j = Math.floor(q[n] / N), x = (i - N / 2) * S, z = (j - N / 2) * S; far = Math.max(far, Math.hypot(x, z)); if (core === null && Math.hypot(x - CORE.x, z - CORE.z) < 1.5) core = seen.get(q[n]) * S; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (j + b) * N + i + a; if (!seen.has(k) && free(i + a, j + b)) { seen.set(k, seen.get(q[n]) + 1); q.push(k); } } }
  assert.ok(core > 300 && core < 800, `шлях до Серця ${core} м`); assert.ok(far < POCKET.R + 1, `найдалі ${far}`); for (const p of pocketProps()) assert.ok(Math.hypot(p.x, p.z) < POCKET.R + 3);
  const e = at(GATE); assert.ok(map.terrain.height(e.x, e.z) > 3); assert.equal([...map.chunks.keys()].filter(isPocket).length, 4); map.focus([{ x: 0, z: 9000 }], 9); assert.equal([...map.chunks.keys()].filter(isPocket).length, 0);
});
test('Розлом відкривається сам неподалік селища, на дикій землі, і його видно всім', () => {
  const [w, p] = fresh(); assert.ok(!w.breach); let t = performance.now(); run(w, BREACH.wait + 1); const b = w.breach; assert.equal(b?.phase, 'open'); assert.ok(Math.hypot(b.x + 690, b.z - 10307) < BREACH.first[1] * 4); assert.ok(!beyond(b.x, b.z) && map.terrain.height(b.x, b.z) > 2.5); assert.ok(w.drainEvents().some((e) => e.type === 'breach' && e.do === 'open' && e.far)); assert.equal(map.chunkAt(p.x, p.z).pocket, undefined); t = performance.now() - t;
});
test('Крізь портал: Зона вивантажується, усередині тихо й холодно, заграва не дістає', () => {
  const [w, p] = fresh(); openBreach(w); const b = w.breach; w.life.visit(b.x, b.z); into(w, p); assert.ok(inPocket(p.x)); assert.ok([...map.chunks.values()].every((c) => c.pocket), 'Зону вивантажено'); assert.equal(lying(w).length, 1);
  w.storm.phase = 'peak'; w.storm.k = 1; assert.equal(openSky(w, p), 0); w.storm.phase = 'calm'; w.storm.k = 0; w.weather.rain = 1; const wet = p.wet; run(w, 4); assert.ok(p.wet <= wet); w.weather.rain = 0; assert.ok(feltTemp(w, p) < 8);
  const near = (o) => inPocket(o.x); assert.ok(!w.zombies.some(near) && !w.animals.some(near) && !w.vehicles.some(near) && !w.rides.some(near)); assert.ok([...w.loot.values()].filter(near).length > 5, 'у хатах є що взяти');
  const from = { x: p.x, z: p.z }; p.warp = 0; run(w, 1); assert.ok(inPocket(p.x), 'портал не тягне назад сам'); p.input = { ...I0, mz: 1, yaw: p.yaw }; run(w, 1); assert.ok(p.z < from.z - 2, 'іде від порталу'); p.input = { ...I0 };
  into(w, p); assert.ok(!inPocket(p.x)); assert.ok(Math.hypot(p.x - b.x, p.z - b.z) < 4); assert.equal(b.phase, 'open', 'без Серця Розлом лишається'); run(w, 1); assert.ok(![...map.chunks.values()].some((c) => c.pocket)); into(w, p); assert.equal(lying(w).length, 1, 'Серце те саме');
});
test('Серце забрали: Розлом закривається, після заграви відкривається новий', () => {
  const [w, p] = fresh(); openBreach(w); into(w, p); grab(w, p); assert.ok(heartOf(p), 'взяв'); run(w, 6); assert.equal(lying(w).length, 0, 'друге не з\'являється'); w.placeLoot(w.make('bandage'), POCKET.x, 9, 0); into(w, p); assert.equal(w.breach.phase, 'closing'); const b = w.breach; run(w, BREACH.calm + 1); assert.equal(b.phase, 'shut'); assert.ok([...w.loot.values()].every((l) => !inPocket(l.x)));
  assert.ok([...w.loot.values()].some((l) => l.it.item === 'bandage' && Math.hypot(l.x - b.x, l.z - b.z) < 6), 'забуте опинилося надворі'); assert.equal(gateNear(w, p.x), null); Object.assign(p, { x: b.x, z: b.z }); run(w, 1); assert.ok(!inPocket(p.x)); assert.equal(w.breach.n, 1);
  w.storm.n++; run(w, 1); assert.equal(w.breach.n, 2); assert.equal(w.breach.phase, 'open'); into(w, p); assert.equal(lying(w).length, 1); assert.equal(lying(w)[0].it.breach, 2); run(w, 2); assert.ok([...w.loot.values()].filter((l) => l.spot >= 0 && inPocket(l.x)).length > 5, 'лут новий');
});
test('Загублене Серце вертається на місце, а збереження пам\'ятає все', () => {
  const [w, p] = fresh(); openBreach(w); into(w, p); grab(w, p); const d = JSON.parse(JSON.stringify(w.save())), q = new World({ map, seed: 3 }); assert.ok(q.load(d)); const r = q.players.get('a'); assert.ok(inPocket(r.x)); assert.equal(q.breach.n, 1); assert.ok(heartOf(r)); q.step(TICK); assert.ok(map.chunkAt(r.x, r.z)?.pocket);
  for (const c of Object.values(r.gear)) if (c?.cargo) c.cargo = c.cargo.filter((i) => i.item !== HEART); if (r.gear.carry?.item === HEART) r.gear.carry = null; run(q, 11); assert.equal(lying(q).length, 1); delete d.breach; const old = new World({ map, seed: 3 }); assert.ok(old.load({ ...d, players: d.players.map((o) => ({ ...o, x: -690, z: 10307 })) })); assert.ok(!old.breach);
});
test('Онлайн: хто зайшов, той там, решта в Зоні; Серце одне на всіх; кого не дочекались, того викидає', () => {
  const host = new Host({ map }), all = [], join = (name) => { const g = { ev: [], in: [] }; g.c = host.connect((s) => g.in.push(s)); g.r = new Replica({ map: new ZoneMap(), send: (s) => host.receive(g.c, s), who: { name, token: `${name}-token-0123456789` } }); all.push(g); return g; }; const W = host.world; W.happen.next = W.storm.t = 1e9;
  const a = join('Оля'), b = join('Тарас'), c = join('Іван'), go = (sec) => { for (let i = 0; i < sec / TICK; i++) { host.step(); for (const g of all) { for (const s of g.in.splice(0)) g.r.receive(s); g.r.send({ ...I0, yaw: g.r.me.yaw }); g.ev.push(...g.r.update(TICK)); } } }; go(0.5); const [A, B, C] = [a, b, c].map((g) => W.players.get(g.r.id)); for (const p of [A, B, C]) p.cheat = { god: true, ghost: true }; openBreach(W); go(0.3); assert.equal(c.r.world.breach?.n, 1, 'Розлом видно всім');
  const gate = (p) => { const g = gateNear(W, p.x); Object.assign(p, { x: g.x, y: g.y, z: g.z, warp: 0 }); go(0.4); }; gate(A); gate(B); go(1.5);
  assert.ok(inPocket(A.x) && inPocket(B.x) && !inPocket(C.x)); assert.ok(Math.hypot(a.r.me.x - A.x, a.r.me.z - A.z) < 0.1); assert.ok(a.ev.some((e) => e.type === 'breach' && e.do === 'pass' && e.into)); assert.ok(!c.ev.some((e) => e.type === 'breach' && e.do === 'pass'));
  assert.ok([...a.r.map.chunks.values()].every((q) => q.pocket) && [...c.r.map.chunks.values()].every((q) => !q.pocket), 'у кожного свій світ'); assert.ok(map.chunkAt(C.x, C.z) && map.chunkAt(A.x, A.z), 'сервер тримає обидва'); assert.ok(a.r.world.players.has(B.id) && !a.r.world.players.has(C.id), 'бачать лише своїх');
  const l = lying(W)[0]; for (const [p, s] of [[A, 1], [B, -1]]) Object.assign(p, { x: l.x + s, y: map.terrain.height(l.x + s, l.z), z: l.z, yaw: s * Math.PI / 2, pitch: -0.6 }); go(0.3); a.r.act({ type: 'take', uid: l.it.uid }); b.r.act({ type: 'take', uid: l.it.uid }); go(0.6); assert.equal([A, B].filter(heartOf).length, 1, 'Серце дісталося одному'); assert.equal(lying(W).length, 0);
  const [won, late] = heartOf(A) ? [A, B] : [B, A]; gate(won); assert.equal(W.breach.phase, 'closing'); assert.ok(inPocket(late.x)); go(BREACH.close + 1); assert.equal(W.breach.phase, 'shut'); assert.ok(!inPocket(late.x) && late.alive); assert.ok(heartOf(won));
  openBreach(W); gate(late); assert.ok(inPocket(late.x)); host.leave((late === A ? a : b).c); assert.ok(!inPocket(W.away.get(late.id).x), 'хто вийшов із гри всередині, вернеться коло порталу');
});
