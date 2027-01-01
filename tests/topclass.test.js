import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { ZONE_PLACES } from '../src/sim/geography.js';
import { CLASSES, VEHICLES, makeCar, slotsOf } from '../src/sim/vehicles.js';
import { GUNRACKS, bedSpares, kitOf, racksOf } from '../src/sim/racks.js';
import { CLASS, CRASH, TRAP } from '../src/sim/config.js';
import { ITEMS } from '../src/sim/items.js';
import { hitCar } from '../src/sim/damage.js';
import { hasWinch } from '../src/sim/tow.js';
import { spotOf } from '../src/sim/mechanic.js';
import { eyeOf } from '../src/sim/household.js';
import { RARE_SPOTS, rareFor, standsHere } from '../src/sim/topcars.js';

const map = generateWorld(), T = map.terrain; T.height = T.floor = () => 5; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => []; map.soft.near = () => [];
const start = (type) => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p', { x: 0, z: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; const v = makeCar(w, { type, x: 0, z: 0, yaw: 0 }, true); w.vehicles.push(v); return { w, p, v }; };
const face = (p, x, z, c) => { Object.assign(p, { x, z, y: 5 }); const dx = c[0] - x, dy = c[1] - eyeOf(p), dz = c[2] - z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); p.input = { mx: 0, mz: 0, yaw: p.yaw, pitch: p.pitch }; };
const mid = (type, slot) => { const B = spotOf(type, slot); return [(B[0] + B[1]) / 2, (B[2] + B[3]) / 2, (B[4] + B[5]) / 2]; };
const tops = Object.keys(VEHICLES).filter((t) => VEHICLES[t].cls === 4);

test('Місця обвісу за рангом: у нижчих класів менше, топ має скрині, запаску, зброю й лебідку', () => {
  for (const t in VEHICLES) { const k = kitOf(t), c = VEHICLES[t].cls; assert.ok(k.places <= CLASS.slots[c], `${t}: ${k.places}`); assert.equal(hasWinch({ type: t, att: {} }) || c === 4, c === 4, t); if (c < 4) assert.equal(k.gun, 0, t); else assert.ok(k.chest && k.spare && k.gun >= 2, `${t} ${JSON.stringify(k)}`); }
  for (const k of ['slots', 'glass', 'tyre', 'kerb']) for (let i = 1; i < CLASSES.length; i++) assert.ok(CLASS[k][i] >= CLASS[k][i - 1], k); for (const i of [0, 1, 2, 3]) { assert.ok(CLASS.sturdy[4] > CLASS.sturdy[i]); assert.ok(CLASS.glass[4] > CLASS.glass[i] && CLASS.tyre[4] > CLASS.tyre[i] && CLASS.mine[4] < CLASS.mine[i]); }
});
test('Колесо класу «Топ» не пробити першою кулею, а броньоване тримає ще довше', () => {
  const pops = (type) => { const { w, v } = start(type), V = VEHICLES[type]; let n = 0; while (!v.att.wheel1.flat && n < 200) { hitCar(w, v, -V.wid / 2, 5 + V.wheelR * 0.8, -V.base / 2, ITEMS.ak, null); n++; } return n; };
  const a = pops('niva'), b = pops('raptor2'), c = pops('rhino'); assert.equal(a, 1); assert.ok(b >= 3 && b < 20, `${b}`); assert.ok(c > b && c < 60, `${c}`);
});
test('Кожне топове авто стоїть у Зоні одне, у небезпечному місці, і в різних іграх у різних', () => {
  const zone = new ZoneMap(), cars = zone.plan.cars.filter((c) => VEHICLES[c.type].cls === 4 && !c.own); assert.deepEqual(Object.keys(RARE_SPOTS).sort(), [...tops].sort());
  for (const t of tops) { const l = cars.filter((c) => c.type === t); assert.deepEqual(l.map((c) => c.rare), [0, 1, 2, 3, 4], t);
    for (const c of l) { assert.ok(ZONE_PLACES.some((p) => ['city', 'npp', 'military', 'rail', 'duga', 'factory', 'lab', 'army'].includes(p.kind) && Math.hypot(p.x - c.x, p.z - c.z) < p.r), `${t} ${c.rare}`); assert.ok(zone.terrain.height(c.x, c.z) > 1.5, `${t} ${c.rare}: вода`); } }
  const sets = [1, 2, 3, 4].map((seed) => { const w = new World({ map: zone, seed }); for (const t of tops) assert.equal(cars.filter((c) => c.type === t && standsHere(w, c)).length, 1); return JSON.stringify(w.rare); }); assert.ok(new Set(sets).size > 1);
  const w = new World({ map: zone, seed: 1 }), seen = new Set(), l = cars.filter((c) => c.type === 'apc'); for (const c of l.slice(0, 4)) seen.add(zone.index(c.x, c.z)); const r = rareFor(w, [{ type: 'rhino' }, { type: 'truck', alarm: { owner: 'own:x' } }], seen); assert.equal(r.rhino, -1, 'уже є в грі'); assert.equal(r.apc, 4, 'лише де гравець не був'); assert.ok(r.truck >= 0);
});
test('Старе збереження: речі з прибраних місць не зникають', () => {
  const { w, v } = start('pickup'), wheel = w.make('wheel'), b1 = w.make('woodchest'); v.att.spare2 = wheel; v.att.rack2 = b1; const q = makeCar(w, { type: 'van', x: 20, z: 0, yaw: 0 }, true), chest = w.make('woodchest'), nails = w.make('nails'); nails.x = nails.y = 0; chest.cargo = [nails]; q.att.rack2 = chest; for (const s of racksOf('van')) q.att[s] = w.make('woodchest'); w.vehicles.push(q);
  const u = new World({ map, seed: 5 }); u.load(JSON.parse(JSON.stringify(w.save()))); const [a, b] = ['pickup', 'van'].map((t) => u.vehicles.find((c) => c.type === t)); assert.ok(!('spare2' in a.att) && !('rack2' in b.att)); assert.equal(a.att.rack2.uid, b1.uid);
  const find = (c, uid) => c.cargo.some((i) => i.uid === uid) || Object.values(c.att).some((i) => i?.uid === uid) || [...u.loot.values()].some((i) => (i.uid === uid || i.it?.uid === uid || i.item?.uid === uid) && Math.hypot(i.x - c.x, i.z - c.z) < 4); assert.ok(find(a, wheel.uid), 'колесо'); assert.ok(find(b, chest.uid), 'скриня'); assert.match(JSON.stringify(u.save()), new RegExp(`"uid":${nails.uid}\\b`), 'і вміст');
  const { w: o, v: h } = start('hybrid'); delete h.att.spare1; delete h.att.gun1; const n = new World({ map, seed: 5 }); n.load(JSON.parse(JSON.stringify(o.save()))); const c = n.vehicles.find((x) => x.type === 'hybrid'); assert.equal(c.att.spare1, null); assert.equal(c.att.gun1, null);
});
test('Запаску й зброю дістати: у «Тихоні» з багажника, у бронетранспортерів запаску з лівого борту, на пікапах зброю із заднього скла', () => {
  { const { w, p, v } = start('hybrid'), L = VEHICLES.hybrid.len / 2, ak = w.make('ak'); v.att.gun1 = ak; const see = (c) => { face(p, c[0], L + 0.6, c); return w.findInteract(p); }; for (const [c, slot] of [[mid('hybrid', 'spare1'), 'spare1'], [GUNRACKS.hybrid.gun1, 'gun1']]) { v.open = {}; assert.notEqual(see(c)?.slot, slot, 'ляду зачинено'); v.open = { trunk: true }; assert.equal(see(c)?.slot, slot); } }
  for (const type of ['apc', 'apclab']) { const { w, p } = start(type), c = mid(type, 'spare1'); assert.ok(bedSpares(type).flank); face(p, -2.6, c[2], c); assert.equal(w.findInteract(p)?.slot, 'spare1', type); }
  for (const type of ['raptor2', 'raptor3', 'nomad', 'dune', 'truck']) for (const [slot, c] of Object.entries(GUNRACKS[type])) { const { w, p, v } = start(type); v.att[slot] = w.make('ak'); if (type === 'truck') { face(p, 1.6, c[2] + 0.1, c); p.y = 6; face(p, 1.6, c[2] + 0.1, c); } else face(p, VEHICLES[type].wid / 2 + 0.4, c[2] + 0.5, c); const f = w.findInteract(p); assert.equal(f?.kind, 'gunrack', `${type} ${slot} ${JSON.stringify({ k: f?.kind, s: f?.slot })}`); }
  assert.ok(slotsOf('apclab').includes('spare1'));
});
