import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateZone } from '../src/sim/zone.js';
import { PERIMETER, ZONE, beyond } from '../src/sim/geography.js';
import { BOOM, GATE, wallLine } from '../src/sim/perimeter.js';
import { HAVENS, havenAt } from '../src/sim/haven.js';
import { walkAt } from '../src/sim/walks.js';
import { SPECIAL, shopOf, counterOf } from '../src/sim/trade.js';
import { SPECIES } from '../src/sim/animals.js';
import { ITEMS } from '../src/sim/items.js';
import { LEAF, boomAt, gateAt, hasPass } from '../src/sim/post.js';
import { POST } from '../src/sim/config.js';
import { locked } from '../src/sim/carlock.js';
import { heliWord, useHeli } from '../src/sim/heli.js';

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
  for (const cx of [GATE.x, -3000, 4100]) { at(cx, wall.south); for (let x = cx - 90; x <= cx + 90; x += 1) { const y = T.height(x, wall.south), on = map.col.near(x, wall.south, 0.3).filter((c) => x > c.minX - 0.3 && x < c.maxX + 0.3 && c.minZ < wall.south && c.maxZ > wall.south), top = Math.max(0, ...on.map((c) => c.maxY - y)); assert.ok(top > high - 2, `діра чи низько в ${x}: ${top}`); if (Math.abs(x - GATE.x) < GATE.w / 2 - 0.6) assert.ok(!blocked(x, wall.south), `прохід завалено ${x}`); else if (y > 1) assert.ok(blocked(x, wall.south), `прохід у ${x}`); } }
});
test('КПП: спереду шлагбаум і паркан із плит, за ними двір, позаду ворота; з перепусткою крізь усе можна пройти', () => {
  const [w, p] = at(BOOM.x, fence.south + 8); w.step(); const b = map.buildings.find((q) => q.boom && Math.abs(q.z - fence.south) < 4); assert.ok(b); assert.ok(wall.south < b.z);
  for (let x = yard[0] + 1; x < yard[1]; x += 1) if (Math.abs(x - BOOM.x) > BOOM.w / 2 + 0.5) assert.ok(blocked(x, fence.south), `діра в паркані ${x}`);
  w.stow(p, w.make('passsci')); const go = (x, z) => { for (let i = 0; i < 60 * 40; i++) { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < 1.5) return true; w.setInput('p', { yaw: Math.atan2(-dx, -dz), pitch: 0, mz: 1, mx: 0, sprint: false }); w.step(1 / 30); } return false; };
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
  const [w] = at(-1250, 12500); w.life.fresh = true; for (let i = 0; i < 200; i++) w.step(1 / 20); assert.equal(w.zombies.filter((z) => z.z > fence.south).length, 0); assert.ok(w.animals.every((a) => a.z < fence.south || !SPECIES[a.type].mutant));
});
test('Старе збереження: двері й побите на ділянках стіни забуто, решта лишається', () => {
  const [w] = at(-1078, 11718), s = JSON.parse(JSON.stringify(w.save())), near = Object.keys(map.breakables).map(Number).filter((id) => map.index(-1078, 11700) === Math.floor(id / 16384)).slice(0, 3), far = 16384 * map.index(-690, 9000) + 2; s.dug = 2; s.broken = [...near, far]; s.doors = [[near[0], 1]];
  const v = new World({ map, seed: 5 }); v.addPlayer('p'); assert.ok(v.load(s)); assert.ok(v.broken.has(far)); for (const id of near) assert.ok(!v.broken.has(id)); assert.equal(v.doors.size, 0);
});

// ---------- пропускний режим ----------
/** Іде до точки стільки секунд; повертає, хто що казав і скільки разів стріляла охорона. */
const stroll = (w, p, x, z, sec) => { const log = { shots: 0, say: [], gate: 0, boom: 0 }; w.zombies = []; for (let i = 0; i < sec * 30; i++) { const dx = x - p.x, dz = z - p.z; w.setInput('p', { yaw: Math.atan2(-dx, -dz), pitch: 0, mz: Math.hypot(dx, dz) > 1 ? 1 : 0, mx: 0, sprint: false }); w.step(1 / 30); log.gate = Math.max(log.gate, gateAt(w)); log.boom = Math.max(log.boom, boomAt(w)); for (const e of w.drainEvents()) { if (e.type === 'say') log.say.push(e.text); if (e.type === 'shot' && e.folk) log.shots++; } } return log; };
test('Без перепустки: ворота зачинені, вартові попереджають, а тоді стріляють; хто відійшов, того не чіпають', () => {
  let [w, p] = at(GATE.x, wall.south - 34), l = stroll(w, p, GATE.x, wall.south - 6, 24); assert.ok(!hasPass(p)); assert.equal(l.gate, 0); assert.ok(p.z < LEAF.z); assert.ok(l.say.some((t) => /стій!/i.test(t))); assert.ok(l.shots > 2, `${l.shots}`); assert.ok(p.down > 0 || !p.alive || p.hp < 100);
  [w, p] = at(GATE.x, wall.south - 34); l = stroll(w, p, GATE.x, wall.south - 14, POST.grace); assert.equal(l.shots, 0); l = stroll(w, p, GATE.x, wall.south - 60, 12); assert.equal(l.shots, 0); assert.equal(p.hp, 100);
  [w, p] = at(BOOM.x, fence.south + 9); l = stroll(w, p, BOOM.x, fence.south - 8, 5); assert.ok(p.z > fence.south - 1.5, 'стріла не пускає'); assert.equal(l.boom, 0);
});
test('Перепустка від військових чи від науки: ворота й шлагбаум відчиняються й зачиняються, ніхто не стріляє', () => {
  for (const id of ['passmil', 'passsci']) { const [w, p] = at(GATE.x, wall.south - 26); w.stow(p, w.make(id)); const l = stroll(w, p, GATE.x, wall.south + 30, 32); assert.equal(l.shots, 0, id); assert.equal(l.gate, 1); assert.ok(p.z > wall.south + 20, `${p.z}`); assert.equal(gateAt(w), 0, 'зачинилась за спиною'); }
  const [w, p] = at(BOOM.x, fence.south - 12), l = stroll(w, p, BOOM.x, fence.south + 30, 16); assert.equal(l.shots, 0, 'назовні випускають і без неї'); assert.ok(p.z > fence.south + 14);
});
test('Перепустки є де взяти: у селищі, на обох базах, у вбитих військових', () => {
  const sells = (h, id) => h.folk.some((f) => shopOf(f)?.sure?.some(([k]) => k === id)), by = (id) => HAVENS.find((h) => h.id === id); assert.ok(sells(by('novice'), 'passsci')); assert.ok(sells(by('science'), 'passsci')); assert.ok(sells(by('army'), 'passmil')); assert.ok(ITEMS.passmil.pass && ITEMS.passsci.pass);
});
test('На КПП і базах усе ціле: меблі, шибки, авто; авто замкнені', () => {
  for (const h of HAVENS.slice(1)) {
    const [w] = at(h.x, h.z), near = (o) => Math.hypot(o.x - h.x, o.z - h.z) < h.r - 6, B = map.buildings.filter(near); assert.ok(B.length > 8); for (const b of B) { for (const q of b.props) assert.ok(!/^(ruin|fallen|rubble|debris|buswreck|boards)/.test(q.type), `${h.id} ${b.type}: ${q.type}`); for (const q of b.panes) assert.ok(q.whole, `${h.id} ${b.type}: шибка`); }
    const cars = w.vehicles.filter(near); assert.ok(cars.length >= 6, h.id); for (const v of cars) { assert.ok(locked(v), `${h.id} ${v.type} відімкнено`); assert.equal(v.hp, 100); for (const [k, a] of Object.entries(v.att)) if (!/^(rack|gun|bay_)/.test(k)) assert.ok(a, `${v.type}: немає ${k}`); }
    for (const v of cars) for (const o of cars) if (o !== v) assert.ok(Math.hypot(v.x - o.x, v.z - o.z) > 2.5, `${v.type} у ${o.type}`);
  }
});
test('Крамарі: наука без зброї, військові зі зброєю й бронею', () => {
  const kinds = (id) => { const h = HAVENS.find((q) => q.id === id), l = h.folk.map(shopOf).filter((s) => s?.pool); return new Set(l.flatMap((s) => [...s.sure.map(([k]) => k), ...s.pool]).map((k) => ITEMS[k].kind)); };
  const sci = kinds('science'), army = kinds('army'); for (const k of ['weapon', 'ammo', 'mag']) { assert.ok(!sci.has(k), `наука продає ${k}`); assert.ok(army.has(k)); } for (const k of ['medical', 'food', 'gadget']) assert.ok(sci.has(k), k); assert.ok(army.has('wear'));
});
test('За парканом довкола Дитяток живуть звичайні звірі: густо, різні, не на базах; хижаки осторонь людей', () => {
  const kinds = new Set(); for (const id of ['science', 'army']) {
    const h = HAVENS.find((q) => q.id === id), [w, p] = at(h.x, h.z); w.life.fresh = true; for (let i = 0; i < 900; i++) { Object.assign(p, { x: h.x, z: h.z, hp: 100 }); w.step(1 / 20); }
    const out = w.animals.filter((a) => a.z > wall.south); assert.ok(out.length >= 12, `${id}: ${out.length}`); for (const a of out) { kinds.add(a.type); assert.ok(!SPECIES[a.type].mutant && !SPECIES[a.type].home, a.type); assert.ok(!HAVENS.some((q) => Math.hypot(a.x - q.x, a.z - q.z) < q.r - 3), `${a.type} на базі`); assert.ok(a.z > fence.south, `${a.type} у коридорі`); }
  }
  assert.ok(kinds.size >= 5, [...kinds].join());
  const life = at(0, 12000)[0].life, seen = new Set(); for (let ci = 0; ci < 4000; ci++) { const H = life.herdOf({ ci, place: null, out: true, x: -800, z: 12770 }); if (H) seen.add(H.type); } for (const t of ['wolf', 'bear']) assert.ok(!seen.has(t), `${t} біля самої бази`); for (const t of ['deer', 'hare', 'fox', 'boar', 'moose', 'horse']) assert.ok(seen.has(t), t);
});
test('На КПП і базах справжні бронетранспортери й гелікоптери: цілі, замкнені, без макетів', () => {
  assert.ok(!map.plan.structs.some((s) => s.type === 'btr' && beyond(s.x, s.z, 0))); const count = (h, w) => w.vehicles.filter((v) => v.type === 'apc' && Math.hypot(v.x - h.x, v.z - h.z) < h.r).length;
  for (const [id, apcs, craft] of [['kpp', 1, null], ['army', 3, 'gunship'], ['science', 0, 'heli']]) {
    const h = HAVENS.find((q) => q.id === id), [w, p] = at(h.x, h.z); for (let i = 0; i < 80; i++) w.step(1 / 20); assert.equal(count(h, w), apcs, id);
    for (const v of w.vehicles.filter((q) => q.type === 'apc')) { assert.ok(locked(v)); const c = Math.cos(v.yaw), s = Math.sin(v.yaw); for (const u of [-1.4, 0, 1.4]) for (let k = -3.9; k <= 3.9; k += 1.3) assert.ok(!blocked(v.x + u * c + k * s, v.z - u * s + k * c, T.height(v.x, v.z), 0.1), `${id}: бронетранспортер у перешкоді`); }
    const R = w.rides.filter((r) => r.own); assert.deepEqual(R.map((r) => r.kind), craft ? [craft] : [], id); if (!craft) continue;
    const r = R[0]; assert.equal(r.hp, 100); assert.ok(Math.abs(r.y - T.height(r.x, r.z) - 0.1) < 0.01); for (const hold of [false, true]) useHeli(w, p, { kind: 'heli', ref: r, seat: 0 }, hold); assert.ok(!p.ride && !r.frontL && !r.doorL); assert.match(heliWord(p, { ref: r, seat: 0 }), /Замкнено/);
    Object.assign(p, { x: r.x + 2, z: r.z }); assert.ok(!w.nearbyBoxes(p).includes(r)); const n = w.rides.length; Object.assign(p, { x: h.x, z: h.z }); for (let i = 0; i < 80; i++) w.step(1 / 20); assert.equal(w.rides.length, n, 'другої машини не з\'являється');
  }
});
test('Старе збереження: замість макетів приїжджають справжні машини, решта авто лишається, де була', () => {
  const h = HAVENS.find((q) => q.id === 'army'), [w] = at(h.x, h.z), s = JSON.parse(JSON.stringify(w.save())), uaz = s.vehicles.find((v) => v.type === 'uaz' && v.alarm); s.dug = 3; s.vehicles = s.vehicles.filter((v) => v.type !== 'apc'); uaz.x += 300; s.rides = s.rides.filter((r) => !r.own);
  const n = s.vehicles.length, v = new World({ map, seed: 5 }); assert.ok(v.load(s)); assert.equal(v.vehicles.length, n + 3); assert.equal(v.vehicles.filter((q) => q.type === 'apc' && locked(q)).length, 3); for (let i = 0; i < 80; i++) v.step(1 / 20); assert.equal(v.rides.filter((r) => r.own).length, 1);
  const again = new World({ map, seed: 5 }); again.load(JSON.parse(JSON.stringify(v.save()))); assert.equal(again.vehicles.length, v.vehicles.length); for (let i = 0; i < 80; i++) again.step(1 / 20); assert.equal(again.rides.filter((r) => r.own).length, 1);
});
