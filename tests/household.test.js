import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { TICK } from '../src/sim/config.js';
import { ITEMS } from '../src/sim/items.js';
import { REST, SPOIL } from '../src/sim/homeware.js';
import { coldBy, eyeOf, freshFor } from '../src/sim/household.js';
import { fortSpot, homeOf } from '../src/sim/base.js';
import { openStore } from '../src/sim/boxes.js';
import { TRADERS, services } from '../src/sim/trade.js';

const map = new ZoneMap(), H = map.places.find((q) => q.kind === 'village');
const put = (p, x, y, z, yaw = 0) => Object.assign(p, { x, y, z, yaw, pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, vehicle: null, action: null });
const fresh = () => { const w = new World({ map, seed: 7 }), p = w.addPlayer(1); w.life.visit(H.x, H.z); w.storm.t = 1e9; w.zombies = []; w.animals = []; p.cheat = { god: true, ghost: true }; p.gear.carry = null; return [w, p]; };
const run = (w, s) => { for (let i = 0; i < s / TICK; i++) { w.zombies = []; w.animals = []; w.step(TICK); } };
const free = (x, y, z, r) => !map.col.near(x, z, r).some((c) => c.minY < y + 1.7 && c.maxY > y + 0.25 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
/** Стає біля речі потрібного виду, обличчям до неї. */
function beside(w, p, kind, ok = () => true) {
  for (const o of Object.values(map.breakables)) if (o.kind === kind && !o.ruin && ok(o)) for (let a = 0; a < 6.2; a += 0.4) { const x = o.x + Math.sin(a) * 1.15, z = o.z + Math.cos(a) * 1.15; if (!free(x, o.y, z, 0.36)) continue; put(p, x, o.y + 0.02, z, Math.atan2(x - o.x, z - o.z)); p.pitch = -0.6; w.setInput(1, { yaw: p.yaw, pitch: p.pitch }); const f = w.findInteract(p); if (f?.ref === o || f?.ref?.prop === o.id) return o; } return null;
}
/** Дім у хаті й речі з рук на вільному місці. */
function settle(w, p) {
  for (const b of map.buildings) if (b.inside && b.type === 'bighouse' && !b.home) for (let x = b.inside.minX + 0.8; x < b.inside.maxX - 0.8; x += 0.4) for (let z = b.inside.minZ + 0.8; z < b.inside.maxZ - 0.8; z += 0.4) for (let a = 0; a < 6; a += Math.PI / 2) { put(p, x, b.y + 0.12, z, a); if (!free(x, p.y, z, 0.35) || typeof fortSpot(w, p, 'chest') === 'string') continue; w.homes.push({ id: w.newId(), owner: 1, mates: [], names: {}, name: 'Дім', unit: false, rects: [{ ...b.inside }], y0: b.y - 1, y1: b.y + 9, x, y: p.y, z, at: { x, y: p.y, z, yaw: 0 } }); return b; } return null;
}
function place(w, p, id, b) {
  for (let x = b.inside.minX + 0.6; x < b.inside.maxX - 0.6; x += 0.35) for (let z = b.inside.minZ + 0.6; z < b.inside.maxZ - 0.6; z += 0.35) for (let a = 0; a < 6; a += Math.PI / 2) { put(p, x, b.y + 0.12, z, a); if (!free(x, p.y, z, 0.35) || typeof fortSpot(w, p, ITEMS[id].place) === 'string') continue; const it = w.make(id); p.gear.carry = it; w.action(1, { type: 'use', uid: it.uid }); assert.equal(p.gear.carry, null, id); return w.forts.at(-1); } assert.fail(`нема місця: ${id}`);
}

test('Плита з мапи: відчиняєш, під\'єднуєш балон, вариш, газ витрачається', () => {
  const [w, p] = fresh(), o = beside(w, p, 'stove'); assert.ok(o, 'до плити можна підійти'); w.interact(p); run(w, 1.2); const f = w.fires.find((q) => q.prop === o.id); assert.ok(f, 'конфорки'); assert.ok(w.nearbyFires(p).includes(f)); w.tendFire(p, { uid: f.uid, do: 'feed' }); assert.ok(!f.on, 'без балона не горить');
  const g = w.make('gascyl'); p.gear.carry = g; w.useFire(p, f); assert.equal(f.att.gas, g); w.tendFire(p, { uid: f.uid, do: 'feed' }); assert.ok(f.on && f.fuel > 0);
  const pot = w.make('pot'); pot.water = 2; pot.dirty = true; pot.cargo.push(Object.assign(w.make('rawmeat', 2), { cx: 0, cy: 0, cr: 0 })); f.att.pot2 = pot; run(w, 100); assert.ok(pot.soup, 'зварилося'); assert.ok(g.left < 1 && g.left > 0.9); w.tendFire(p, { uid: f.uid, do: 'out' }); run(w, 0.2); assert.equal(f.fuel, 0); const left = g.left; run(w, 2); assert.equal(g.left, left);
  g.left = 0.0001; w.tendFire(p, { uid: f.uid, do: 'feed' }); run(w, 1); assert.ok(!f.on, 'балон скінчився'); const v = JSON.parse(JSON.stringify(w.save())), [w2] = fresh(); assert.ok(w2.load(v)); assert.ok(w2.fires.some((q) => q.prop === o.id && q.att.gas));
});
test('Їжа псується, а в холодильнику зі струмом ні', () => {
  const [w, p] = fresh(), o = beside(w, p, 'fridge'); assert.ok(o); const b = openStore(w, o), meat = Object.assign(w.make('rawmeat'), { cx: 0, cy: 0, cr: 0 }), own = w.make('rawmeat'); b.cargo = [meat]; b.mine = true; p.gear.carry = w.make('battery'); w.startOpen(p, o); assert.equal(b.att.battery?.item, 'battery'); assert.equal(coldBy(w, b), 'battery'); p.gear.carry = own;
  run(w, 5.5); assert.ok(freshFor(w, own) > 29); for (let i = 0; i < 40; i++) { w.time += 1; w.larderIn = 0; run(w, TICK); } assert.equal(own.item, 'rotmeat'); assert.equal(meat.item, 'rawmeat'); assert.ok(b.att.battery.charge < 0.5 && b.att.battery.charge > 0); for (let i = 0; i < 40; i++) { w.time += 1; w.larderIn = 0; run(w, TICK); } assert.equal(b.att.battery.charge, 0); assert.equal(meat.item, 'rotmeat', 'акумулятор сів, їжа зіпсувалася');
  for (const [id, [h, to]] of Object.entries(SPOIL)) { assert.ok(ITEMS[id], id); assert.ok(h > 0 && ITEMS[to].rotten, id); }
});
test('Дім: генератор, холодильник, зарядка й плитка з рук; розібране вертається тією самою річчю', () => {
  const [w, p] = fresh(), b = settle(w, p); assert.ok(b); const gen = place(w, p, 'genset', b), fr = place(w, p, 'minifridge', b), ch = place(w, p, 'charger', b), st = place(w, p, 'gasstove', b); assert.deepEqual([gen, fr, ch, st].map((f) => f.kind), ['gen', 'fridge', 'charger', 'stove']);
  const box = w.boxes.get(`fort:${fr.id}`); assert.equal(coldBy(w, box), null); gen.fuel = 20; gen.on = true; assert.equal(coldBy(w, box), null, 'не ввімкнено'); for (const f of [fr, ch]) w.wires.push({ id: w.newId(), a: `f${gen.id}`, b: `f${f.id}`, at: {}, pts: [], len: 30 }); assert.equal(coldBy(w, box), 'gen'); ch.bat = w.make('battery', 1, { charge: 0.1 }); for (let i = 0; i < 6; i++) { w.time += 1; w.larderIn = 0; run(w, TICK); } assert.ok(ch.bat.charge > 0.8, `${ch.bat.charge}`);
  assert.ok(w.fires.some((f) => f.fort === st.id && f.gas)); assert.ok(homeOf(w, p)); put(p, st.x, st.y, st.z); p.gear.back && (p.gear.back.cargo = []); w.action(1, { type: 'raze', id: st.id }); run(w, 5.5); assert.ok(!w.fires.some((f) => f.fort === st.id)); assert.ok([...w.loot.values()].some((l) => l.it.item === 'gasstove') || JSON.stringify(p.gear).includes('gasstove'));
  const v = JSON.parse(JSON.stringify(w.save())), [w2] = fresh(); assert.ok(w2.load(v)); assert.equal(w2.forts.filter((f) => f.item).length, 3);
});
test('Сісти, встати, лягти спати; двоє на одне місце не сядуть', () => {
  const [w, p] = fresh(), o = beside(w, p, 'chair') ?? beside(w, p, 'sofa') ?? beside(w, p, 'armchair'); assert.ok(o, 'є на чому сидіти'); const x = p.x, z = p.z; w.interact(p); assert.equal(p.sit?.id, o.id); assert.ok(eyeOf(p) > 0.9 && eyeOf(p) < 1.4); run(w, 1); assert.ok(Math.hypot(p.x - o.x, p.z - o.z) < 1);
  const q = w.addPlayer(2); put(q, x, p.y, z); w.interact(p); assert.ok(p.sit); w.setInput(1, { mz: 1, yaw: p.yaw }); run(w, 0.5); assert.ok(!p.sit); w.setInput(1, {}); w.players.delete(2);
  const bed = beside(w, p, 'bed'); assert.ok(bed); p.food = p.water = 90; p.warmth = 80; w.weather.rain = 0; w.interact(p); assert.ok(p.sit.lie); assert.equal(p.action?.type, 'sleep'); const t = w.time; run(w, 6); assert.ok(w.time > t + 1, 'проспав'); for (const k of Object.keys(REST)) assert.ok(REST[k].h > 0);
});
test('Механік продає побутове й заправляє балон', () => { const [w, p] = fresh(); for (const id of ['gascyl', 'genset', 'charger']) assert.ok(TRADERS.mech.sure.some(([i]) => i === id)); p.gear.carry = w.make('gascyl', 1, { left: 0.2 }); assert.ok(services(w, p, { kind: 'mech', id: 'x', x: p.x, y: p.y, z: p.z }).some((s) => s.id === 'gas' && s.cost > 0)); });
