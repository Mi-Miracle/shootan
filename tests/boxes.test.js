import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { STEP, generateZone } from '../src/sim/zone.js';
import { BREAK, MAUL, TIME, LOOT, hourLength, sunAngle } from '../src/sim/config.js';
import { STORES, TAPS, openStore, tapWater } from '../src/sim/boxes.js';
import { RACKS, rackFits, racksOf } from '../src/sim/racks.js';
import { ITEMS } from '../src/sim/items.js';
import { STURDY, VEHICLES, makeCar, toWorld } from '../src/sim/vehicles.js';
import { makeZombie } from '../src/sim/zombies.js';
import { smash } from '../src/sim/damage.js';
import { makeFire } from '../src/sim/camp.js';
import { has } from '../src/sim/survival.js';

const map = generateWorld();
const fresh = () => { const w = new World({ map, seed: 11 }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.loot.clear(); return [w, p]; };
const run = (w, t, dt = 0.05) => { for (let i = 0; i < t / dt; i++) w.step(dt); };
/** Ставить гравця перед річчю, з боку, де є місце, і дивиться на неї. */
function face(w, p, o) {
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, d = 1.25 + (i % 3) * 0.25, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; Object.assign(p, { x, z, y: o.y, vx: 0, vz: 0, vy: 0, crouched: false }); p.yaw = Math.atan2(x - o.x, z - o.z); p.pitch = Math.atan2(o.y + 0.5 - (p.y + 1.62), d); const f = w.findInteract(p); if (['box', 'tap'].includes(f?.kind) && f.ref === o) return f; }
  return null;
}
const first = (kind, ok = () => true) => map.breakables.filter((o) => o.kind === kind && ok(o));
/** Відчиняє сховище так, як це робить клавіша E. */
function open(w, p, kind) { for (const o of first(kind)) if (face(w, p, o)) { w.interact(p); for (let i = 0; i < 160 && p.action; i++) w.step(0.05); const b = w.boxes.get(o.id); if (b) return [b, o]; } return [null, null]; }

test('Сховища: у кожного є назва, місце й міцність, а меблі й скрині стоять на острові', () => {
  for (const [k, s] of Object.entries(STORES)) { assert.ok(BREAK[k], k); assert.ok(s.name && s.grid[0] * s.grid[1] >= 12, k); }
  for (const k of ['chest', 'drum', 'nightstand', 'dumpster', 'ammobox', 'toolchest', 'seabox', 'waterpump', 'wardrobe', 'fridge', 'stove']) assert.ok(first(k).length, k);
});
test('Сховища: E відчиняє шафу, речі можна забрати й покласти назад, покладене не зникає', () => {
  const [w, p] = fresh(); const [b, o] = open(w, p, 'wardrobe'); assert.ok(b, 'шафа відчинилась'); assert.ok(w.nearbyBoxes(p).includes(b));
  b.cargo = []; const it = w.make('beans'); p.gear.carry = it; w.put(p, it.uid, { kind: 'cargo', owner: b.uid, x: 0, y: 0, r: 0 }); assert.ok(b.cargo.includes(it) && !p.gear.carry && b.mine);
  w.time += LOOT.boxHours * 3; assert.equal(openStore(w, o).cargo[0], it, 'схованка гравця лишається'); w.action(1, { type: 'take', uid: it.uid }); run(w, 0.1); assert.ok(!b.cargo.length && has(p, 'beans'));
  const q = new World({ map, seed: 5 }); w.boxes.get(o.id).cargo.push(Object.assign(w.make('tape'), { cx: 0, cy: 0, cr: 0 })); assert.ok(q.load(JSON.parse(JSON.stringify(w.save())))); assert.equal(q.boxes.get(o.id).cargo[0].item, 'tape');
});
test('Сховища: шафа й холодильник відгукуються впритул і здалека', () => {
  const [w, p] = fresh(); for (const kind of ['fridge', 'wardrobe', 'chest', 'seabox']) for (const d of [0.45, 0.9]) {
    let ok = 0, all = 0; for (const o of first(kind, (q) => !q.ruin)) { all++; const c = o.cols[0]; if ([0, 1, 2, 3].some((i) => { const s = Math.sin(i * Math.PI / 2), k = Math.cos(i * Math.PI / 2), h = Math.abs(s) > 0.5 ? (c.maxX - c.minX) / 2 : (c.maxZ - c.minZ) / 2; Object.assign(p, { x: o.x + s * (h + d), z: o.z + k * (h + d), y: o.y }); p.yaw = Math.atan2(s, k); p.pitch = Math.atan2(Math.min(o.y + 1.1, c.maxY - 0.15) - p.y - 1.62, d); return w.findInteract(p)?.ref === o; })) ok++; }
    assert.ok(all && ok / all > 0.7, `${kind} ${d}: ${ok} з ${all}`);
  }
});
test('Сховища: повертаються за добу, розбите висипає вміст, сейф просить монтировку', () => {
  const [w] = fresh(), o = first('chest')[0]; const b = openStore(w, o); b.cargo = []; w.time += LOOT.boxHours + 1; let any = 0; for (let i = 0; i < 12; i++) { openStore(w, o); any += b.cargo.length; w.time += LOOT.boxHours + 1; } assert.ok(any > 5);
  b.cargo = [w.make('map')]; smash(w, o.id); assert.ok([...w.loot.values()].some((l) => l.it.item === 'map') && !w.boxes.has(o.id)); for (const c of o.cols) c.gone = false; assert.equal(STORES.safe.tool, 'crowbar');
});
test('Сховища: доріг і дверей не затуляють, старі номери речей не зсунулися', () => {
  const late = map.props.filter((q) => q.late); assert.ok(late.length > 15); const from = Math.min(...late.map((q) => q.brk)); assert.equal(from, map.breakables.length - late.length, 'номери в кінці списку');
  for (const q of late) { const inside = map.buildings.some((b) => b.inside && q.x > b.inside.minX && q.x < b.inside.maxX && q.z > b.inside.minZ && q.z < b.inside.maxZ); assert.ok(inside || !map.isRoad(q.x, q.z), q.type); for (const b of map.buildings) for (const d of b.doors) assert.ok(Math.hypot((d.ox + d.ix) / 2 - q.x, (d.oz + d.iz) / 2 - q.z) > 0.9, `${q.type} біля дверей`); }
});
test('Зона: скрині, контейнери й зрідка водяні колонки', () => {
  const z = generateZone(), n = {}; let houses = 0; for (const name of ['Чорнобиль', 'Прип\'ять']) { const c = z.places.find((q) => q.name === name); for (const [x, y] of [[0, 0], [256, 0], [0, 256], [-256, 0]]) { z.focus([{ x: c.x + x, z: c.z + y }], 9); } }
  for (const q of z.props) if (q.late) n[q.type] = (n[q.type] ?? 0) + 1; houses = z.buildings.filter((b) => b.inside).length; assert.ok(n.dumpster > 3, JSON.stringify(n)); assert.ok((n.waterpump ?? 0) < houses * 0.15); for (const q of z.props) if (q.late) assert.ok(z.breakables[q.brk] && q.brk % STEP >= 0);
});

// ---------- вода ----------
test('Вода: кран у будинку тече, брудну чистить таблетка й вогонь', () => {
  const kinds = new Set(Array.from({ length: 400 }, (_, i) => tapWater({ kind: 'sink', id: i * 7 }))); assert.deepEqual(kinds, new Set(['clean', 'dirty', null])); assert.equal(tapWater({ kind: 'waterpump', id: 3 }), 'clean'); assert.ok(TAPS.kitchen);
  const [w, p] = fresh(), o = first('waterpump')[0], f = face(w, p, o); assert.equal(f?.kind, 'tap'); p.water = 40; const c = w.make('canteen'); p.gear.carry = c; w.interact(p); assert.ok(c.water === 4 && !c.dirty); c.dirty = true;
  w.action(1, { type: 'purify', uid: c.uid }); assert.ok(c.dirty, 'без таблетки ні'); w.stow(p, w.make('chlorine', 2), false); w.action(1, { type: 'purify', uid: c.uid }); assert.ok(!c.dirty);
  c.dirty = true; const F = makeFire(w, p.x, p.y, p.z, 300); w.fires.push(F); w.put(p, c.uid, { kind: 'att', owner: F.uid, slot: 'pot4' }); assert.equal(F.att.pot4, c); run(w, 25); assert.ok(!c.dirty && c.water === 4, 'закипіла просто на жарі');
});

// ---------- багажні місця ----------
test('Багажні місця: у кожного авто свої, скриня стає разом з умістом і відчиняється на місці', () => {
  for (const t of Object.keys(VEHICLES)) assert.ok(racksOf(t).length, t); assert.ok(RACKS.pickup.length > RACKS.zaz.length);
  const boxes = Object.entries(ITEMS).filter(([, d]) => d.kind === 'box'); assert.ok(boxes.length >= 8); for (const [id, d] of boxes) assert.ok(Object.keys(RACKS).some((t) => racksOf(t).some((s) => rackFits(t, s, d))), id); assert.equal(rackFits('uaz', 'rack1', ITEMS.roofbox), null); assert.equal(rackFits('niva', 'doorL', ITEMS.cooler), null);
  const [w, p] = fresh(); w.vehicles = []; const v = makeCar(w, { type: 'pickup', x: p.x + 1.6, z: p.z, yaw: 0 }, true); w.vehicles.push(v); const b = w.make('woodchest'), it = Object.assign(w.make('beans'), { cx: 0, cy: 0, cr: 0 }); b.cargo.push(it); p.gear.carry = b;
  w.useItem(p, b.uid); assert.ok(racksOf('pickup').some((s) => v.att[s] === b)); assert.equal(w.locate(p, it.uid).it, it); w.action(1, { type: 'take', uid: it.uid }); assert.ok(!b.cargo.length); w.action(1, { type: 'take', uid: b.uid }); assert.equal(p.gear.carry, b);
});

// ---------- зомбі й авто ----------
function siege(lx, lz, t, type = 'niva') {
  const [w, p] = fresh(); w.vehicles = []; const v = makeCar(w, { type, x: p.x, z: p.z, yaw: 0 }, true); w.vehicles.push(v); w.enterCar(p, v); const [x, z] = toWorld(v, lx, lz); let hits = 0;
  for (let i = 0; i < t; i++) { const hp = p.hp; w.hurt(p, 10, 'zombie', false, { x, z }); if (p.hp < hp) hits++; p.hp = 100; } return { w, p, v, hits };
}
test('Зомбі й авто: доки двері водія цілі, водій неушкоджений, а страждає машина', () => {
  assert.ok(!siege(-1.3, 0.1, 5).v.wear.glass.left, 'скло тримає перші удари'); const a = siege(-1.3, 0.1, 8); assert.equal(a.hits, 0); assert.ok(a.v.att.doorL && a.v.wear.glass.left && a.v.wear.dents.length); const b = siege(-1.3, 0.1, Math.ceil(MAUL.door * STURDY[0] / 10) + 4); assert.ok(b.v.att.doorL === null && b.hits >= 3, 'двері вибито, і тепер дістають'); assert.ok([...b.w.loot.values()].some((l) => l.it.item === 'door'), 'двері лежать поруч');
  assert.equal(siege(0, 2.6, 60).hits, 0, 'по багажнику'); const c = siege(1.3, 0.1, 60); assert.equal(c.hits, 0, 'з боку пасажира'); assert.equal(c.v.att.doorR, null); const d = siege(0, -2.4, 40); assert.equal(d.hits, 0); assert.ok(d.v.hp < 100 && d.v.att.doorL);
});
test('Зомбі й авто: справжній зомбі біля дверей виламує їх, і лише тоді кусає', () => {
  const [w, p] = fresh(); w.vehicles = []; const s = map.carSpots.find((c) => c.ready) ?? map.carSpots[0], v = makeCar(w, { type: 'volga', x: s.x, z: s.z, yaw: s.yaw }, true); w.vehicles.push(v); w.enterCar(p, v); const [x, z] = toWorld(v, 1.2, -3), q = makeZombie(w, x, z); Object.assign(q, { state: 'chase', target: p.id, id: 10001 }); w.zombies = [q]; let safe = true; for (let i = 0; i < 1600 && v.att.doorL; i++) { w.step(0.05); q.lost = 0; if (v.att.doorL && p.hp < 99) safe = false; }
  assert.ok(safe && v.att.doorL === null); run(w, 6); assert.ok(p.hp < 100);
});

// ---------- доба ----------
test('Доба: світлий день триває годину, ніч пів години, сонце йде за ними', () => {
  assert.equal(hourLength(12), TIME.day); assert.equal(hourLength(23), TIME.night); let day = 0, night = 0; for (let h = 0; h < 24; h += 0.01) if (Math.sin(sunAngle(h + 0.005)) > 0) day += hourLength(h + 0.005) * 0.01; else night += hourLength(h + 0.005) * 0.01; assert.ok(Math.abs(day - 3600) < 5 && Math.abs(night - 1800) < 5, `${day} ${night}`); const [w] = fresh(); w.time = 12; run(w, 30); assert.ok(Math.abs(w.time - 12 - 30 / TIME.day) < 1e-6);
});
