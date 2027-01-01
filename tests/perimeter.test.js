import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateZone } from '../src/sim/zone.js';
import { PERIMETER, ZONE, beyond } from '../src/sim/geography.js';
import { BOOM, GATE, wallLine } from '../src/sim/perimeter.js';
import { HAVENS, havenAt } from '../src/sim/haven.js';
import { walkAt } from '../src/sim/walks.js';
import { SPECIAL, shopOf, counterOf } from '../src/sim/trade.js';
import { ITEMS } from '../src/sim/items.js';

const map = generateZone(), T = map.terrain, { wall, fence, yard, high } = PERIMETER;
const at = (x, z) => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); p.x = x; p.z = z; w.life.visit(x, z); p.y = T.height(x, z); return [w, p]; };
/** Найвищий і найнижчий край перешкод у точці на висоті людини. */
const blocked = (x, z, y = T.height(x, z), r = 0.3) => map.col.near(x, z, r).some((c) => !c.folk && c.maxY > y + 0.5 && c.minY < y + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));

test('Мапа більша на південь, бази зовні периметра, безпечні зони не перетинаються', () => {
  assert.ok(ZONE.south > 1000 && T.south > wall.south + 1000); const B = map.places.filter((p) => p.kind === 'base'); assert.deepEqual(B.map((p) => p.base).sort(), ['army', 'science']);
  for (const p of B) { assert.ok(p.z - p.r > fence.south, p.name); assert.ok(beyond(p.x, p.z, 0)); assert.ok(havenAt(map, p.x, p.z), p.name); } for (const [i, a] of HAVENS.entries()) for (const b of HAVENS.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r);
});
test('Велика стіна суцільна й заввишки з п\'ятиповерхівку, прохід один: ворота КПП', () => {
  assert.ok(high >= 15); for (const o of wallLine(64)) assert.ok(map.plan.structs.some((s) => s.type === 'greatwall' && Math.abs(s.x - o.x) <= s.w / 2 + 0.1 && Math.abs(s.z - o.z) <= s.d / 2 + 0.1), `${o.x} ${o.z}`);
  for (const cx of [GATE.x, -3000, 4100]) { at(cx, wall.south); for (let x = cx - 90; x <= cx + 90; x += 1) { const y = T.height(x, wall.south), on = map.col.near(x, wall.south, 0.3).filter((c) => x > c.minX - 0.3 && x < c.maxX + 0.3 && c.minZ < wall.south && c.maxZ > wall.south), top = Math.max(0, ...on.map((c) => c.maxY - y)); assert.ok(top > high - 2, `діра чи низько в ${x}: ${top}`); if (Math.abs(x - GATE.x) < GATE.w / 2 - 0.6) assert.ok(!blocked(x, wall.south), `ворота зачинено ${x}`); else if (y > 1) assert.ok(blocked(x, wall.south), `прохід у ${x}`); } }
});
test('КПП: спереду шлагбаум і паркан із плит, за ними двір, позаду ворота; крізь усе можна пройти', () => {
  const [w, p] = at(BOOM.x, fence.south + 8); w.step(); const b = map.buildings.find((q) => q.boom && Math.abs(q.z - fence.south) < 4); assert.ok(b); assert.ok(wall.south < b.z);
  for (let x = yard[0] + 1; x < yard[1]; x += 1) if (Math.abs(x - BOOM.x) > BOOM.w / 2 + 0.5) assert.ok(blocked(x, fence.south), `діра в паркані ${x}`);
  const go = (x, z) => { for (let i = 0; i < 60 * 40; i++) { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < 1.5) return true; w.setInput('p', { yaw: Math.atan2(-dx, -dz), pitch: 0, mz: 1, mx: 0, sprint: false }); w.step(1 / 30); } return false; };
  w.zombies = []; assert.ok(go(BOOM.x, fence.south - 8), 'шлагбаум'); assert.ok(go(GATE.x, wall.south + 24), `двір ${p.x} ${p.z}`); assert.ok(go(GATE.x, wall.south - 12), 'ворота');
});
test('На базах є всі, хто має бути; торговці мають товар, який існує', () => {
  for (const h of HAVENS.slice(1)) { const [w] = at(h.x, h.z), F = map.folk.filter((f) => f.haven === h.id); for (const q of h.folk) assert.ok(F.some((f) => f.id === q.id), `${h.id}: ${q.id}`); assert.equal(F.filter((f) => /-g\d/.test(f.id)).length, h.watch.length, h.id); for (const f of F) if (!f.walk) assert.ok(Math.hypot(f.x - h.x, f.z - h.z) < h.r, f.id);
    for (const f of F) { const S = shopOf(f); if (S?.pool) assert.ok(counterOf(w, f).stock.length > 3, f.id); } }
  for (const [id, l] of Object.entries(SPECIAL)) for (const k of [...(l.sure ?? []).map(([q]) => q), ...(l.pool ?? [])]) assert.ok(ITEMS[k], `${id}: ${k}`);
  const traders = HAVENS.slice(2).map((h) => h.folk.filter((f) => ['sci', 'medic', 'bar', 'general', 'arms', 'mech'].includes(f.kind)).length); assert.ok(traders.every((n) => n >= 4), traders.join());
});
test('Ходоки: місце залежить лише від годинника, стежки нічого не зачіпають', () => {
  for (const h of HAVENS) if (h.walks) { at(h.x, h.z); for (const q of h.walks) { assert.deepEqual(walkAt(q, 123.4), walkAt(q, 123.4)); let last = null; for (let t = 0; t < 420; t += 0.3) { const a = walkAt(q, t), x = h.x + a.x, z = h.z + a.z; assert.ok(!blocked(x, z), `${q.id} ${a.x.toFixed(1)} ${a.z.toFixed(1)}`); if (last) assert.ok(Math.hypot(a.x - last.x, a.z - last.z) < q.v * 0.3 + 0.01); last = a; } } }
});
test('За периметром ні зомбі, ні мутантів, ні засідок; у Зоні вони лишилися', () => {
  const [w] = at(-1250, 12500); w.life.fresh = true; for (let i = 0; i < 200; i++) w.step(1 / 20); assert.equal(w.zombies.filter((z) => z.z > fence.south).length, 0); assert.ok(w.animals.every((a) => a.z < fence.south || ['deer', 'hare'].includes(a.type)));
});
test('Старе збереження: двері й побите на ділянках стіни забуто, решта лишається', () => {
  const [w] = at(-1078, 11718), s = JSON.parse(JSON.stringify(w.save())), near = Object.keys(map.breakables).map(Number).filter((id) => map.index(-1078, 11700) === Math.floor(id / 16384)).slice(0, 3), far = 16384 * map.index(-690, 9000) + 2; s.dug = 1; s.broken = [...near, far]; s.doors = [[near[0], 1]];
  const v = new World({ map, seed: 5 }); v.addPlayer('p'); assert.ok(v.load(s)); assert.ok(v.broken.has(far)); for (const id of near) assert.ok(!v.broken.has(id)); assert.equal(v.doors.size, 0);
});
