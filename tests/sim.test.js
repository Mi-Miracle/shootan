import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { allItems, countItem, containersOf, sizeOf, cargoSize } from '../src/sim/inventory.js';
import { ITEMS, LOOT_TABLES, weaponStats } from '../src/sim/items.js';
import { makeZombie } from '../src/sim/zombies.js';
import { carTrouble } from '../src/sim/vehicles.js';

const map = generateWorld();
const fresh = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.vehicles = w.vehicles.filter((v) => Math.hypot(v.x - map.places[0].x, v.z - map.places[0].z) > 90); return [w, p]; };
const run = (w, sec) => { for (let i = 0; i < sec * 60; i++) w.step(); };
const tele = (w, p, x, z) => { p.x = x; p.z = z; p.y = map.terrain.height(x, z); p.vx = p.vy = p.vz = 0; };
const arm = (w, p, item, ammo) => { const it = w.make(item, 1, { ammo }); for (const s of ITEMS[item].slots) if (!p.gear[s]) { p.gear[s] = it; break; } p.held = it.uid; return it; };
const village = map.places[0];
const has = (p, item) => countItem(p, item);

test('світ однаковий для одного зерна', () => {
  const b = generateWorld();
  assert.deepEqual(b.trees.slice(0, 50), map.trees.slice(0, 50)); assert.equal(b.lootSpots.length, map.lootSpots.length); assert.deepEqual(b.carSpots, map.carSpots);
  assert.ok(map.trees.length > 1200, `дерев ${map.trees.length}`); assert.ok(map.spawns.length > 10); assert.ok(map.carSpots.length >= 9, `машин ${map.carSpots.length}`); assert.equal(map.carSpots.filter((c) => c.ready).length, 3);
});
test('усі поселення стоять на суші', () => { for (const p of map.places) assert.ok(map.terrain.height(p.x, p.z) > 2.5, p.name ?? p.kind); });
test('таблиці луту посилаються на справжні предмети', () => { for (const t of Object.values(LOOT_TABLES)) for (const r of t) assert.ok(ITEMS[r[0]], r[0]); });

test('гравець іде вперед і не провалюється', () => {
  const [w, p] = fresh(); w.zombies = []; tele(w, p, village.x, village.z);
  w.setInput('p', { mz: 1, yaw: Math.PI / 2 }); run(w, 3);
  assert.ok(village.x - p.x > 9, `пройшов ${village.x - p.x}`); assert.ok(p.y >= map.terrain.height(p.x, p.z) - 0.01);
});
test('стіна зупиняє, двері пропускають', () => {
  const [w, p] = fresh(); w.zombies = []; w.vehicles = [];
  for (const b of map.buildings.filter((q) => q.doors.length)) {
    const d = b.doors[0]; tele(w, p, d.ox, d.oz);
    w.setInput('p', { mz: 1, yaw: Math.atan2(-(d.ix - d.ox), -(d.iz - d.oz)) }); run(w, 0.75);
    const i = b.inside, ok = () => p.x > i.minX && p.x < i.maxX && p.z > i.minZ && p.z < i.maxZ;
    assert.ok(ok(), `${b.type} rot${b.rot}: не зайшов`); run(w, 6);
    if (b.doors.length === 1) assert.ok(ok(), `${b.type}: пройшов крізь стіну`);
  }
});
test('весь лут у будинках можна дістати', () => {
  const [w, p] = fresh(); w.loot.clear(); let bad = [];
  for (const b of map.buildings.filter((q) => q.inside)) for (const l of b.loot) {
    const e = w.placeLoot(w.make('apple'), l.x, l.y, l.z, 1); let ok = false;
    for (let a = 0; a < 16 && !ok; a++) for (const r of [0.8, 1.4, 1.9]) {
      const x = l.x + Math.cos(a / 16 * 6.28) * r, z = l.z + Math.sin(a / 16 * 6.28) * r, i = b.inside;
      if (x < i.minX + 0.4 || x > i.maxX - 0.4 || z < i.minZ + 0.4 || z > i.maxZ - 0.4) continue;
      if (map.col.near(x, z, 0.3).some((c) => !c.cyl && c.maxY > b.y + 0.5 && c.minY < b.y + 1.7 && x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3)) continue;
      p.x = x; p.z = z; p.y = b.y + 0.1; if (w.nearbyLoot(p).includes(e)) { ok = true; break; }
    }
    if (!ok) bad.push(`${b.type} ${l.table}`); w.loot.clear();
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('постріл убиває зомбі й витрачає набій', () => {
  const [w, p] = fresh(); tele(w, p, village.x, village.z); const g = arm(w, p, 'rifle', 5);
  w.zombies = [makeZombie(w, village.x - 12, village.z)];
  w.setInput('p', { yaw: Math.PI / 2, pitch: Math.atan2(-0.5, 12), fire: true, ads: true }); w.step();
  assert.equal(g.ammo, 4); assert.equal(p.kills, 1); assert.equal(w.zombies[0].state, 'dead');
});
test('автомат стріляє чергою, пістолет одиночними', () => {
  for (const [item, ammo, left] of [['ak', 30, 24], ['pistol', 8, 7]]) {
    const [w, p] = fresh(); w.zombies = []; const g = arm(w, p, item, ammo);
    w.setInput('p', { fire: true }); run(w, 0.62); assert.ok(Math.abs(g.ammo - left) <= 1 && g.ammo < ammo, `${item}: ${g.ammo}`);
  }
});
test('зомбі бачить, наздоганяє і б\'є гравця', () => {
  const [w, p] = fresh(); tele(w, p, village.x, village.z);
  const z = makeZombie(w, village.x + 15, village.z); z.yaw = Math.PI / 2; w.zombies = [z]; run(w, 10);
  assert.ok(p.hp < 100, `hp ${p.hp}, state ${z.state}`);
});
test('зомбі заходить у будинок через двері', () => {
  let ok = 0; const list = map.buildings.filter((q) => ['house', 'bighouse', 'shop'].includes(q.type)), [w, p] = fresh();
  for (const b of list) {
    const d = b.doors[0]; p.hp = 100; p.bleeding = 0; tele(w, p, d.ix + (d.ix - d.ox) * 0.3, d.iz + (d.iz - d.oz) * 0.3); p.y += 0.2;
    const z = makeZombie(w, d.ox + (d.ox - d.ix) * 1.2 + 3, d.oz + (d.oz - d.iz) * 1.2 + 3);
    z.state = 'chase'; z.target = 'p'; z.tx = p.x; z.tz = p.z; w.zombies = [z]; run(w, 12);
    if (p.hp < 99) ok++;
  }
  assert.ok(ok >= list.length * 0.8, `${ok}/${list.length}`);
});
test('поява далеко від зомбі', () => { const [w, p] = fresh(); for (let i = 0; i < 20; i++) { w.respawn(p); assert.ok(w.zombies.every((z) => Math.hypot(z.x - p.x, z.z - p.z) > 50)); } });

test('голод і спрага вбивають, спорядження падає на землю', () => {
  const [w, p] = fresh(); w.zombies = []; p.food = p.water = 0; p.hp = 1; const before = w.loot.size; run(w, 3);
  assert.equal(p.alive, false); assert.equal(w.loot.size, before + 3); w.action('p', { type: 'respawn' }); assert.equal(p.alive, true); assert.equal(has(p, 'bandage'), 1);
});
test('бинт зупиняє кровотечу', () => {
  const [w, p] = fresh(); w.zombies = []; p.bleeding = 2; assert.ok(p.hotbar[0], 'бинт у швидкій комірці');
  w.action('p', { type: 'hot', i: 0 }); run(w, 3); assert.equal(p.bleeding, 0); assert.equal(has(p, 'bandage'), 0); assert.equal(p.hotbar[0], null);
});
test('перезарядка бере набої з кишень', () => {
  const [w, p] = fresh(); w.zombies = []; const g = arm(w, p, 'pistol', 2); w.stow(p, w.make('ammo9', 4));
  w.action('p', { type: 'reload' }); run(w, 2.5); assert.equal(g.ammo, 6); assert.equal(has(p, 'ammo9'), 0);
});

const noOverlap = (o) => { const [W, H] = cargoSize(o), g = {}; for (const it of o.cargo) { const [a, b] = sizeOf(it); for (let x = it.cx; x < it.cx + a; x++) for (let y = it.cy; y < it.cy + b; y++) { assert.ok(x < W && y < H, 'за межами'); assert.ok(!g[`${x},${y}`], 'накладання'); g[`${x},${y}`] = 1; } } };
test('сітка: речі не накладаються, стаки доливаються, зайве не влазить', () => {
  const [w, p] = fresh(); w.zombies = [];
  assert.ok(w.stow(p, w.make('ammo9', 30))); assert.ok(w.stow(p, w.make('ammo9', 30)));
  assert.deepEqual([...allItems(p)].filter((i) => i.item === 'ammo9').map((i) => i.count).sort((a, b) => a - b), [10, 50]);
  let n = 0; while (w.stow(p, w.make('chocolate', 4)) && n < 100) n++;
  assert.ok(n > 5 && n < 25, `${n}`); containersOf(p).forEach(noOverlap); assert.equal(w.stow(p, w.make('medkit')), false);
});
test('перетягування: сітка, поворот, одяг, рюкзак з речами', () => {
  const [w, p] = fresh(); w.zombies = []; w.loot.clear();
  const bag = w.placeLoot(w.make('backpack'), p.x + 0.5, p.y + 1, p.z).it; w.action('p', { type: 'take', uid: bag.uid }); assert.equal(p.gear.back, bag);
  const box = w.make('toolbox'); w.stow(p, box); w.action('p', { type: 'put', uid: box.uid, to: { kind: 'cargo', owner: bag.uid, x: 5, y: 3, r: 1 } });
  assert.deepEqual([box.cx, box.cy, box.cr], [5, 3, 1]);
  w.action('p', { type: 'put', uid: box.uid, to: { kind: 'cargo', owner: bag.uid, x: 6, y: 3, r: 1 } }); assert.equal(box.cx, 5, 'за край не можна');
  w.action('p', { type: 'put', uid: bag.uid, to: { kind: 'ground' } }); assert.equal(p.gear.back, null); assert.equal(has(p, 'toolbox'), 0);
  w.action('p', { type: 'take', uid: bag.uid }); assert.equal(has(p, 'toolbox'), 1);
  w.action('p', { type: 'put', uid: bag.uid, to: { kind: 'cargo', owner: bag.uid, x: 0, y: 0, r: 0 } }); assert.equal(p.gear.back, bag, 'не можна в самого себе');
  const coat = w.make('milcoat'), old = p.gear.body; w.stow(p, coat); w.action('p', { type: 'put', uid: coat.uid, to: { kind: 'gear', slot: 'body' } }); assert.equal(p.gear.body, coat);
  assert.ok(old.cargo.length ? [...w.loot.values()].some((l) => l.it === old) : true); assert.equal(has(p, 'bandage') + [...w.loot.values()].flatMap((l) => l.it.cargo ?? []).filter((c) => c.item === 'bandage').length, 1, 'нічого не зникло');
});
test('модифікації змінюють зброю і знімаються', () => {
  const [w, p] = fresh(); w.zombies = []; const g = arm(w, p, 'ak', 30), base = weaponStats(g);
  p.gear.back = w.make('backpack');
  for (const m of ['silencer', 'reddot', 'grip', 'stock', 'bigmag']) { const it = w.make(m); assert.ok(w.stow(p, it)); w.action('p', { type: 'use', uid: it.uid }); assert.equal(g.att[ITEMS[m].att], it, m); }
  const s = weaponStats(g); assert.ok(s.noise < base.noise * 0.3 && s.kick < base.kick && s.spread < base.spread); assert.equal(s.mag, 45);
  g.ammo = 45; w.action('p', { type: 'take', uid: g.att.mag.uid }); assert.equal(g.att.mag, null); assert.equal(g.ammo, 30); assert.equal(has(p, 'ammo545'), 15);
  const sc = w.make('scope'); w.stow(p, sc); const sh = arm(w, p, 'shotgun', 2); w.action('p', { type: 'put', uid: sc.uid, to: { kind: 'att', owner: sh.uid, slot: 'optic' } }); assert.ok(!sh.att.optic, 'не підходить');
});
test('броня зменшує шкоду', () => {
  const [w, p] = fresh(); w.hurt(p, 10, 'zombie'); const a = 100 - p.hp; p.hp = 100; p.gear.vest = w.make('platevest'); p.gear.head = w.make('helmet'); w.hurt(p, 10, 'zombie'); assert.ok(100 - p.hp < a * 0.7);
});

const carTest = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.zombies = []; const v = w.vehicles[0]; const r = map.roads.find((q) => q.pts.length > 5).pts; v.x = r[5][0]; v.z = r[5][1]; v.y = map.terrain.height(v.x, v.z); v.yaw = Math.atan2(-(r[8][0] - r[5][0]), -(r[8][1] - r[5][1])); tele(w, p, v.x, v.z); return [w, p, v]; };
test('машина їде, повертає, гальмує, випускає водія', () => {
  const [w, p, v] = carTest(); assert.equal(carTrouble(v), null); w.enterCar(p, v); const x = v.x, z = v.z, f = v.fuel, yaw = v.yaw;
  w.setInput('p', { mz: 1 }); run(w, 2); assert.ok(Math.hypot(v.x - x, v.z - z) > 6, `${Math.hypot(v.x - x, v.z - z)}`); assert.ok(v.speed > 4 && v.fuel < f); assert.ok(Math.hypot(p.x - v.x, p.z - v.z) < 0.5);
  w.setInput('p', { mz: 0.4, mx: 1 }); run(w, 0.5); assert.ok(v.yaw < yaw, 'праворуч'); w.setInput('p', { jump: true }); run(w, 4); assert.ok(Math.abs(v.speed) < 0.1, `${v.speed}`);
  w.action('p', { type: 'interact' }); assert.equal(p.vehicle, null); run(w, 0.5); assert.ok(Math.hypot(p.x - v.x, p.z - v.z) > 1);
});
test('без деталей не їде, після ремонту їде', () => {
  const [w, p, v] = carTest(); v.att.battery = null; v.fuel = 0; w.enterCar(p, v); w.setInput('p', { mz: 1 }); run(w, 2); assert.ok(Math.abs(v.speed) < 3); w.leaveCar(p); w.setInput('p', {});
  p.gear.back = w.make('milpack'); const b = w.make('battery'), c = w.make('jerrycan'); w.stow(p, b); w.stow(p, c);
  w.action('p', { type: 'use', uid: b.uid }); assert.equal(v.att.battery, b); w.action('p', { type: 'use', uid: c.uid }); run(w, 5); assert.equal(Math.round(v.fuel), 20); assert.equal(carTrouble(v), null);
});
test('багажник тримає речі, машина збиває зомбі', () => {
  const [w, p, v] = carTest(), a = [...allItems(p)].find((i) => i.item === 'apple'); tele(w, p, v.x - Math.cos(v.yaw) * 1.5, v.z + Math.sin(v.yaw) * 1.5);
  w.action('p', { type: 'put', uid: a.uid, to: { kind: 'cargo', owner: v.uid, x: 2, y: 1, r: 0 } }); assert.ok(v.cargo.includes(a)); assert.equal(has(p, 'apple'), 0);
  w.enterCar(p, v); const f = [-Math.sin(v.yaw), -Math.cos(v.yaw)]; const z = makeZombie(w, v.x + f[0] * 12, v.z + f[1] * 12); w.zombies = [z]; w.setInput('p', { mz: 1 }); run(w, 3.5); assert.ok(z.hp < 100, `${z.hp}`);
});
test('машина не проїжджає крізь стіни', () => {
  const [w, p, v] = carTest(), b = map.buildings.find((q) => q.type === 'barracks'), i = b.inside; v.x = i.minX - 8; v.z = b.z; v.yaw = -Math.PI / 2; v.y = map.terrain.height(v.x, v.z); w.vehicles = [v];
  w.enterCar(p, v); w.setInput('p', { mz: 1 }); run(w, 4); assert.ok(v.x < i.minX, `${v.x} ${i.minX}`); assert.ok(v.hp < 85);
});
test('збереження і завантаження', () => {
  const [w, p] = fresh(); p.kills = 7; p.gear.back = w.make('backpack'); w.stow(p, w.make('medkit')); const g = arm(w, p, 'ak', 12); g.att.optic = w.make('reddot'); run(w, 1);
  const data = JSON.parse(JSON.stringify(w.save())), w2 = new World({ map, seed: 9 }); assert.ok(w2.load(data)); const q = w2.players.get('p');
  assert.equal(q.kills, 7); assert.equal(has(q, 'medkit'), 1); assert.equal(w2.heldItem(q).att.optic.item, 'reddot'); assert.equal(w2.loot.size, w.loot.size); assert.equal(w2.vehicles.length, w.vehicles.length); run(w2, 1);
});
test('крок симуляції швидкий', () => {
  const [w, p] = fresh(); tele(w, p, village.x, village.z); w.noise(p.x, p.z, 200); const t = performance.now(); let n = 0;
  for (; n < 600; n++) { p.hp = 100; w.step(); } const ms = (performance.now() - t) / n; assert.ok(ms < 3, `${ms.toFixed(2)} мс`);
});
