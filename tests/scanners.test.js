import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { TICK } from '../src/sim/config.js';
import { ITEMS } from '../src/sim/items.js';
import { RECIPES } from '../src/sim/recipes.js';
import { allItems } from '../src/sim/inventory.js';
import { nestsNear } from '../src/sim/rift.js';
import { CORE, ENTRY, GATE, POCKET, at, inPocket } from '../src/sim/breachdata.js';
import { HEART, gateNear, openBreach } from '../src/sim/breach.js';
import { GONE_SCAN, SCANNERS } from '../src/sim/scanners.js';
import { pathTo } from '../src/sim/scanpath.js';

const map = new ZoneMap();
function fresh() { const w = new World({ map, seed: 11 }); w.happen.next = 1e9; w.storm.t = 1e9; const p = w.addPlayer('a'); p.cheat = { god: true, ghost: true }; p.held = null; openBreach(w); return [w, p]; }
const run = (w, sec) => { for (let i = 0; i < sec / TICK; i++) w.step(TICK); }, go = (w, p, x, z) => { w.life.visit(x, z); Object.assign(p, { x, z, y: map.terrain.height(x, z) + 0.05, vx: 0, vz: 0, warp: 9 }); run(w, 0.4); };
const hold = (w, p, id) => { p.gear.carry = w.make(id); }, into = (w, p) => { const g = gateNear(w, p.x); Object.assign(p, { x: g.x, y: g.y, z: g.z, vx: 0, vz: 0, warp: 0 }); run(w, TICK * 2); };

test('Три рівні: «Цвіркун» лише пищить частіше зблизька, «Флюгер» дає напрям, «Штурман» ще й зсуви', () => {
  const [w, p] = fresh(), b = w.breach; hold(w, p, 'cricket'); go(w, p, b.x + 400, b.z); const far = p.hum; assert.ok(far > 0 && !p.scan); go(w, p, b.x + 40, b.z); assert.ok(p.hum > far + 0.3); go(w, p, b.x + 900, b.z); assert.equal(p.hum, 0, 'далі не чує');
  hold(w, p, 'vane'); run(w, 0.4); assert.ok(p.hum > 0); assert.equal(p.scan.goal.kind, 'gate'); assert.ok(Math.hypot(p.scan.goal.x - b.x, p.scan.goal.z - b.z) < 0.01); assert.deepEqual(p.scan.list, []);
  hold(w, p, 'helm'); const a = nestsNear(w, b.x, b.z, 2000, true).flatMap((q) => q.list).sort((m, n) => Math.hypot(m.x - b.x, m.z - b.z) - Math.hypot(n.x - b.x, n.z - b.z))[0]; go(w, p, a.x + 20, a.z); assert.ok(p.scan.list.some((q) => q.kind === a.kind && Math.hypot(q.x - a.x, q.z - a.z) < 0.01), 'бачить зсув'); p.gear.carry = null; run(w, 0.4); assert.ok(!p.scan && !p.hum);
});
test('За порталом сканер веде до самого Серця, а з Серцем у руках показує вихід', () => {
  const [w, p] = fresh(); hold(w, p, 'helm'); into(w, p); run(w, 0.4); assert.ok(inPocket(p.x)); const c = at(CORE), e = at(GATE); assert.equal(p.scan.goal.kind, 'heart'); assert.ok(Math.hypot(p.scan.goal.x - c.x, p.scan.goal.z - c.z) < 2);
  const l = [...w.loot.values()].find((q) => q.it.item === HEART); w.loot.delete(l.id ?? l.it.uid); for (const [k, q] of w.loot) if (q === l) w.loot.delete(k); w.stow(p, l.it); assert.ok([...allItems(p)].includes(l.it)); hold(w, p, 'helm'); run(w, 0.4); assert.deepEqual([p.scan.goal.kind, p.scan.goal.x, p.scan.goal.z], ['exit', e.x, e.z]); hold(w, p, 'cricket'); run(w, 0.4); assert.equal(p.hum, 0);
});
test('Стежка: крізь крижаний лабіринт не йде крізь стіни, зсуви обминає, рахується швидко', () => {
  map.pocket = 1; map.focus([{ x: POCKET.x, z: POCKET.z }], 9); const a = at(ENTRY), c = at(CORE), t = performance.now(), l = pathTo(map, a, c, [], true), ms = performance.now() - t; let len = 0, cut = 0;
  for (let i = 1; i < l.length; i++) { const [x, z] = l[i], y = map.terrain.height(x, z); len += Math.hypot(x - l[i - 1][0], z - l[i - 1][1]); if (Math.hypot(x - c.x, z - c.z) > 4 && map.col.near(x, z, 0.3).some((q) => q.maxY > y + 1 && q.minY < y + 1.6 && (q.cyl ? Math.hypot(q.x - x, q.z - z) < q.r : x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ))) cut++; }
  assert.equal(cut, 0); assert.ok(len > 300 && len < 800, `${len} м`); assert.ok(Math.hypot(l.at(-1)[0] - c.x, l.at(-1)[1] - c.z) < 1); assert.ok(ms < 400, `${ms} мс`); console.log(`лабіринт: ${Math.round(len)} м за ${Math.round(ms)} мс`);
  const flat = { terrain: { height: () => 3 }, col: { near: () => [] } }, trap = { x: 50, z: 0, r: 5 }, q = pathTo(flat, { x: 0, z: 0 }, { x: 100, z: 0 }, [trap]); assert.ok(q.every(([x, z]) => Math.hypot(x - 50, z) > 5)); assert.ok(pathTo(flat, { x: 0, z: 0 }, { x: 100, z: 0 }, [{ ...trap, still: true }]).some(([x, z]) => Math.hypot(x - 50, z) < 3), 'розряджений можна перейти');
  const far = pathTo(flat, { x: 0, z: 0 }, { x: 3000, z: 0 }); assert.ok(far.at(-1)[0] > 100 && far.at(-1)[0] < 200);
});
test('Детекторів більше немає: у старому збереженні на їхньому місці сканери', () => {
  for (const [was, now] of Object.entries(GONE_SCAN)) { assert.ok(!ITEMS[was] && !RECIPES[was], was); assert.ok(ITEMS[now] && (SCANNERS[now] || was === 'tossbolt')); }
  const [w, p] = fresh(); hold(w, p, 'vane'); w.stow(p, w.make('cricket')); w.stow(p, w.make('nails', 7)); w.placeLoot(w.make('helm'), p.x, p.y, p.z); const old = JSON.parse(JSON.stringify(w.save()).replaceAll('"item":"cricket"', '"item":"beeper"').replaceAll('"item":"vane"', '"item":"seeker"').replaceAll('"item":"helm"', '"item":"oracle"').replaceAll('"item":"nails"', '"item":"tossbolt"')); old.v = 10;
  const q = new World({ map, seed: 3 }); assert.ok(q.load(old)); const r = q.players.get('a'), has = [...allItems(r)].map((i) => i.item); assert.equal(r.gear.carry.item, 'vane'); assert.ok(has.includes('cricket') && has.includes('nails')); assert.ok([...q.loot.values()].some((l) => l.it.item === 'helm')); assert.ok(!JSON.stringify(q.save()).match(/"item":"(tuner|beeper|seeker|oracle|tossbolt)"/)); q.step(TICK);
});
