import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { STEP, generateZone } from '../src/sim/zone.js';
import { BRIDGES } from '../src/sim/geography.js';
import { Builder } from '../src/sim/worldgen.js';
import { smash } from '../src/sim/damage.js';
import { ITEMS } from '../src/sim/items.js';
import { PLAYER, TIME, ZOMBIE, ZONE_LIFE } from '../src/sim/config.js';

const map = generateZone(), T = map.terrain, place = (n) => map.places.find((p) => p.name === n), struct = (t, f = () => true) => map.plan.structs.find((s) => s.type === t && f(s));
const fresh = () => { for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); const w = new World({ map, seed: 5 }); return [w, w.addPlayer('p')]; };
const tele = (w, p, x, z) => { w.life.visit(x, z); w.life.fresh = true; w.life.wait = 0; Object.assign(p, { x, z, y: T.height(x, z), vx: 0, vy: 0, vz: 0, hp: 100, bleeding: 0, food: 100, water: 100, warmth: 90, stamina: 100 }); };
const run = (w, sec) => { for (let i = 0; i < sec * 60; i++) w.step(); };
const calm = (w) => { w.zombies = []; w.animals = []; w.respawns = []; };
/** Йде до точки; false, якщо застряг. */
const go = (w, p, x, z, sec = 5, tol = 0.3, sprint = false) => { for (let i = 0; i < sec * 60; i++) { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < tol) return true; w.setInput('p', { mz: 1, sprint, yaw: Math.atan2(-dx, -dz) }); p.stamina = 100; calm(w); w.step(); } return false; };

test('Зона: пішки від краю до краю близько двох годин, головні місця на своїх сторонах світу', () => {
  const h = map.cfg.size / PLAYER.walk / 3600; assert.ok(h > 1.5 && h < 2.5, `${h} год`);
  const [pr, np, ch, du] = ['Прип\'ять', 'ЧАЕС', 'Чорнобиль', 'РЛС «Дуга»'].map(place); assert.ok(pr.x < np.x && pr.z < np.z && ch.x > np.x && ch.z > np.z && du.x < ch.x);
  for (const p of map.places) assert.ok(T.at(p.x, p.z) > 2.5, `${p.name ?? p.kind} під водою`);
});
test('Зона: та сама ділянка складається однаково', () => {
  const p = place('Прип\'ять'), ci = map.index(p.x, p.z), a = map.build(ci), b = generateZone().build(ci), brief = (c) => JSON.stringify([c.trees.map((t) => [t.x, t.z, t.type]), c.lootSpots, c.breakables.map((o) => [o.id, o.kind, o.x, o.z]), c.cols.length]);
  assert.equal(brief(a), brief(b)); for (const c of [a, b]) assert.ok(c.breakables.length < STEP && c.lootSpots.length < STEP);
});
test('Зона: дороги сухі, будинки не стоять на проїзній частині', () => {
  for (const r of map.roads) for (const [x, z] of r.pts) assert.ok(T.height(x, z) > 1, `${r.kind} ${x | 0},${z | 0}: ${T.height(x, z)}`);
  const homes = map.plan.structs.filter((s) => ['house', 'bighouse', 'panel', 'hall', 'barn'].includes(s.type)); assert.ok(homes.length > 700, `${homes.length}`);
  for (const r of map.roads) if (r.kind !== 'path') for (let i = 1; i < r.pts.length; i++) { const [a, b] = [r.pts[i - 1], r.pts[i]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; for (const s of homes) if (Math.abs(s.x - x) < s.w / 2 && Math.abs(s.z - z) < s.d / 2) assert.fail(`${s.type} на дорозі ${x | 0},${z | 0}`); }
});
test('Зона: мостом можна перейти річку', () => {
  const [w, p] = fresh(), b = BRIDGES[0], L = b.axis === 'x', c = L ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2, at = (v) => (L ? [v, c] : [c, v]), [v0, v1] = L ? [b.x0, b.x1] : [b.z0, b.z1];
  tele(w, p, ...at(v0 - 8)); let low = 99; for (let v = v0; v <= v1 + 8; v += 12) { assert.ok(go(w, p, ...at(v), 6, 1, true), `застряг на ${v | 0}`); low = Math.min(low, p.y); } assert.ok(low > 1.5, `нижня точка ${low}`);
});
for (const [name, find, depth] of [['п\'ятиповерхівка', (s) => s.type === 'panel' && s.opt.floors === 5, 12], ['дев\'ятиповерхівка', (s) => s.type === 'panel' && s.opt.floors === 9, 12], ['школа', (s) => s.type === 'hall' && s.opt.use === 'school' && s.opt.floors === 3, 14.4]]) test(`Зона: ${name}, сходами до самого даху`, () => {
  const [w, p] = fresh(), s = map.plan.structs.find(find), y0 = T.height(s.x, s.z, true), b = new Builder('x', s.x, y0, s.z, s.rot), zf = depth / 2, sx = s.type === 'panel' ? 7.5 - s.opt.sections * 7.5 : 9 - s.opt.bays * 3 - 1.4, step = (x, z) => go(w, p, ...b.rotXZ(x, z)); tele(w, p, ...b.rotXZ(sx, zf + 3));
  assert.ok(step(sx, zf - 0.8), 'не зайти в під\'їзд'); for (let f = 0; f < s.opt.floors; f++) { assert.ok(step(sx - 0.69, zf - 0.8) && step(sx - 0.69, zf - 3.5) && step(sx + 0.69, zf - 3.5) && step(sx + 0.69, zf - 0.8), `поверх ${f + 1}`); assert.ok(Math.abs(p.y - y0 - (f + 1) * 3 - 0.15) < 0.15, `поверх ${f + 2}: ${p.y - y0}`); }
  assert.ok(step(sx + 2.6, zf - 0.8), 'не вийти на дах'); assert.ok(p.y - y0 > s.opt.floors * 3);
});
test('Зона: у двері кожного типу споруд можна зайти', () => {
  const seen = new Map(); for (const s of map.plan.structs) { const k = `${s.type}|${s.opt.use ?? ''}`; if ((seen.get(k) ?? 0) > 1) continue; seen.set(k, (seen.get(k) ?? 0) + 1); map.focus([s], 99, 1); for (const o of Object.values(map.breakables)) if (o.box) o.box.gone = true; const b = map.chunkAt(s.x, s.z).buildings.find((q) => q.type === s.type && q.x === s.x && q.z === s.z); for (const d of b?.doors ?? []) { const y = (b.deep ? map.terrain.height(d.ox, d.oz) : b.y) + 1; assert.ok(map.col.clear(d.ox, y, d.oz, d.ix, y, d.iz), `${k} ${s.x | 0},${s.z | 0}`); } }
});
test('Зона: ділянки складаються довкола гравця й розбираються за ним', () => {
  const [w, p] = fresh(), a = place('Копачі'); tele(w, p, a.x, a.z); run(w, 8); assert.equal(map.chunks.size, 25); assert.ok(map.buildings.length > 30); assert.ok(w.life.active.size === 9);
  const far = place('Паришів'); tele(w, p, far.x, far.z); run(w, 8); assert.ok(map.chunks.size <= 25); assert.ok(!map.buildings.some((b) => Math.hypot(b.x - a.x, b.z - a.z) < 300)); assert.ok(w.zombies.every((z) => Math.hypot(z.x - p.x, z.z - p.z) < 500));
  for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); assert.equal(Object.keys(map.breakables).length + Object.keys(map.lootSpots).length + map.trees.length, 0); assert.equal([...map.col.grid?.values() ?? []].flat().length, 0);
});
test('Зона: забраний лут не вертається, недоторканий не зберігається, викинуте лежить', () => {
  const [w, p] = fresh(), a = place('Лелів'), b = place('Паришів'); tele(w, p, a.x, a.z); w.step(); calm(w); const l = [...w.loot.values()].find((q) => q.spot >= 0 && ITEMS[q.it.item].kind === 'food') ?? [...w.loot.values()][0], spot = l.spot, n = w.loot.size; assert.ok(n > 20, `луту ${n}`);
  w.loot.delete(l.id); const mine = w.placeLoot(w.make('axe'), a.x + 1, p.y + 0.5, a.z); assert.equal(w.save().loot.length, 1);
  tele(w, p, b.x, b.z); run(w, 1); assert.ok(![...w.loot.values()].some((q) => q.spot === spot)); tele(w, p, a.x, a.z); run(w, 1); assert.ok(![...w.loot.values()].some((q) => q.spot === spot)); assert.ok(w.loot.has(mine.id)); assert.ok(Math.abs(w.loot.size - n) < 3, `${w.loot.size} і ${n}`);
  w.time += 60; tele(w, p, b.x, b.z); run(w, 1); assert.ok(!w.life.taken.has(spot) || w.time - w.life.taken.get(spot) > 48);
});
test('Зона: зламане лишається зламаним після повернення й завантаження', () => {
  const [w, p] = fresh(), a = place('Копачі'), b = place('Купувате'); tele(w, p, a.x, a.z); w.step(); const o = Object.values(map.breakables).find((q) => q.kind === 'pole' && map.index(q.x, q.z) === map.index(a.x, a.z)); assert.ok(o); smash(w, o.id); const col = () => map.breakables[o.id].cols[0]; assert.ok(col().gone);
  tele(w, p, b.x, b.z); run(w, 1); assert.equal(map.breakables[o.id], undefined); tele(w, p, a.x, a.z); run(w, 0.5); assert.ok(col().gone);
  const data = JSON.parse(JSON.stringify(w.save())), at = [p.x, p.z], cars = w.vehicles.length, w2 = new World({ map: generateZone(), seed: 9 }); assert.ok(w2.load(data)); const q = w2.players.get('p'); assert.ok(Math.hypot(q.x - at[0], q.z - at[1]) < 0.5); assert.ok(w2.map.breakables[o.id].cols[0].gone); assert.equal(w2.vehicles.length, cars); run(w2, 1); assert.equal(w2.vehicles.length, cars); assert.ok(w2.loot.size > 20);
});
test('Зона: поява поруч із селом, авто під боком, зомбі не впритул і не більше межі', () => {
  for (let i = 0; i < 5; i++) { const [w, p] = fresh(); assert.ok(T.height(p.x, p.z) > 1.5); const car = w.vehicles.find((v) => v.starter); assert.ok(car && Math.hypot(car.x - p.x, car.z - p.z) < 46); w.step(); assert.ok(w.zombies.every((z) => Math.hypot(z.x - p.x, z.z - p.z) > 30)); }
  const [w, p] = fresh(), c = place('Прип\'ять'); tele(w, p, c.x, c.z); w.step(); assert.ok(w.zombies.length > 20 && w.zombies.length <= ZONE_LIFE.zombies, `${w.zombies.length}`);
});
test('Зона: з острова не лізе збереження іншої мапи', () => { const [w] = fresh(); assert.equal(w.load({ v: 4, seed: 2026, vehicles: [], broken: [], loot: [], players: [] }), false); });

test('Зона: стада за ділянками, вбиті звірі й зомбі вертаються через 30 хвилин', () => {
  const [w, p] = fresh(); let found = null; for (const [x, z] of [[-3000, 8000], [4000, 5000], [6500, 3500], [-6000, 4000]]) { tele(w, p, x, z); p.hp = 100; run(w, 6); p.alive = true; const live = w.animals.filter((a) => a.cell !== undefined); if (live.length) { found = live; break; } }
  assert.ok(found, 'є звірі'); const a = w.animals.find((q) => q.cell !== undefined), ci = a.cell, count = () => w.animals.filter((q) => q.cell === ci && q.state !== 'dead').length, n = w.life.herdOf(map.chunks.get(ci)).n; a.state = 'dead'; a.dead = 0; w.life.cull(a);
  w.life.herds(); w.life.herds(); assert.ok(count() < n, 'не одразу'); w.life.culls = w.life.culls.map(([c, t]) => [c, t - 31]); for (let i = 0; i < 8; i++) w.life.herds(); assert.equal(count(), n);
  const types = new Set(), at = (ci, place) => w.life.herdOf({ ci, place })?.type; for (let i = 0; i < 3000; i++) types.add(at(i, null)); for (const t of ['bear', 'wolf', 'moose', 'horse', 'deer', 'fox', 'boar', 'hare']) assert.ok(types.has(t), t);
  const c = place('Прип\'ять'); tele(w, p, c.x, c.z); run(w, 1); const z = w.zombies.find((q) => q.chunk !== undefined && !w.farFromPlayers(q.x, q.z, 250)), k = z.chunk; w.hurtZombie(z, 9999, p, 0, 0); assert.equal(w.life.slain.length, 1); w.zombies = w.zombies.slice(0, 40); const back = ZOMBIE.respawnTime / TIME.secondsPerHour; w.life.slain[0][1] -= back - 1; run(w, 0.5); assert.equal(w.life.slain.length, 1); w.life.slain[0][1] -= 2; run(w, 1); assert.equal(w.life.slain.length, 0, `${k}`); assert.ok(new Set(w.zombies.map((q) => q.job)).size > 1);
});
