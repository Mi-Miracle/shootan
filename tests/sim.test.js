import test from 'node:test';
import assert from 'node:assert/strict';
import { GRIPS, LOADS, MELEE } from '../src/client/motions.js';
import { CATS, RECIPES } from '../src/sim/survival.js';
import { CROPS } from '../src/sim/garden.js';
import { HARVEST, ORCHARD } from '../src/sim/wild.js';
import { isLeaf, settleDoors } from '../src/sim/doors.js';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { allItems, countItem, containersOf, sizeOf, cargoSize, takeItem } from '../src/sim/inventory.js';
import { ITEMS, LOOT_TABLES, fitsAtt, magFor, partFor, weaponStats } from '../src/sim/items.js';
import { ILLS, suits } from '../src/sim/health.js';
import { SPECIES, hurtAnimal, makeAnimal } from '../src/sim/animals.js';
import { TROPHY } from '../src/sim/mutants.js';
import { FISH } from '../src/sim/fishing.js';
import { JOBS, KINDS, fillBody, makeZombie, rollZombie } from '../src/sim/zombies.js';
import { ANIMALS, FORAGE, GADGET, RADIO, ZOMBIE } from '../src/sim/config.js';
import { DRIVE, VEHICLES, carTrouble, makeCar, slotsOf, stepCar, toWorld } from '../src/sim/vehicles.js';
import { racksOf } from '../src/sim/racks.js';
import { fireSlots, makeFire, sip } from '../src/sim/camp.js';
import { STATIONS, TALK, broadcast, dial, freqOf, mhz, signal } from '../src/sim/radio.js';
import { appable, exeOf } from '../tools/play.mjs';
import { KITS } from '../src/sim/cheats.js';
import { MODULES, WEARABLES, batter, wornStats } from '../src/sim/wear.js';
import { GEAR_MODELS, GLOVES, PACKS, RIGID, WEAR } from '../src/client/wardrobe.js';
import { VOICES, voice } from '../src/client/voices.js';
import { breakForce, freshWear, mend, smash, wound } from '../src/sim/damage.js';

const map = generateWorld();
const fresh = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.animals = []; bare(w, p); w.vehicles = w.vehicles.filter((v) => !v.starter && Math.hypot(v.x - map.places[0].x, v.z - map.places[0].z) > 90); return [w, p]; };
const bare = (w, p) => { p.gear.shoulder = p.gear.melee = null; p.gear.body.cargo = []; p.gear.legs.cargo = []; p.hotbar.fill(null); p.held = null; w.stow(p, w.make('bandage')); w.stow(p, w.make('apple', 2)); };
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
const openAll = (w) => { for (const o of Object.values(map.breakables)) if (isLeaf(o)) w.doors.set(o.id, 1); settleDoors(w); };
test('стіна зупиняє, двері пропускають', () => {
  const [w, p] = fresh(); w.zombies = []; w.vehicles = [];
  openAll(w); for (const b of map.buildings.filter((q) => q.doors.length)) {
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
  const z = makeZombie(w, village.x + 15, village.z); z.yaw = Math.PI / 2; z.timer = 99; w.zombies = [z]; run(w, 10);
  assert.ok(p.hp < 100, `hp ${p.hp}, state ${z.state}`);
});
test('зомбі заходить у будинок через двері', () => {
  let ok = 0; const list = map.buildings.filter((q) => ['house', 'bighouse', 'shop'].includes(q.type)), [w, p] = fresh();
  for (const b of list) {
    const d = b.doors[0]; p.hp = 100; p.bleeding = 0; tele(w, p, d.ix + (d.ix - d.ox) * 0.3, d.iz + (d.iz - d.oz) * 0.3); p.y += 0.2;
    const z = makeZombie(w, d.ox + (d.ox - d.ix) * 1.2 + 3, d.oz + (d.oz - d.iz) * 1.2 + 3);
    z.state = 'chase'; z.target = 'p'; z.tx = p.x; z.tz = p.z; w.zombies = [z]; for (let i = 0; i < 26 && p.hp >= 99; i++) run(w, 1);
    if (p.hp < 99) ok++;
  }
  assert.ok(ok >= list.length * 0.8, `${ok}/${list.length}`);
});
test('поява далеко від зомбі', () => { const [w, p] = fresh(); for (let i = 0; i < 20; i++) { w.respawn(p); assert.ok(w.zombies.every((z) => Math.hypot(z.x - p.x, z.z - p.z) > 50)); } });

test('голод і спрага вбивають, спорядження лишається на тілі', () => {
  const [w, p] = fresh(); w.zombies = []; p.food = p.water = 0; p.hp = 1; const had = Object.values(p.gear).filter(Boolean).map((i) => i.uid); run(w, 3);
  assert.equal(p.alive, false); const z = w.zombies.find((q) => q.body?.who === 'p'); assert.deepEqual(Object.values(z.att).filter(Boolean).map((i) => i.uid), had); w.action('p', { type: 'respawn' }); assert.equal(p.alive, true); assert.equal(has(p, 'bandage'), 2); assert.equal(p.gear.shoulder.item, 'ak');
});
test('бинт зупиняє кровотечу', () => {
  const [w, p] = fresh(); w.zombies = []; p.bleeding = 2; assert.ok(p.hotbar[0], 'бинт у швидкій комірці');
  w.action('p', { type: 'hot', i: 0 }); run(w, 3); assert.equal(p.bleeding, 0); assert.equal(has(p, 'bandage'), 0); assert.equal(p.hotbar[0], null);
});
test('перезарядка бере набої з кишень', () => {
  const [w, p] = fresh(); w.zombies = []; const g = arm(w, p, 'pistol', 2); w.stow(p, w.make('ammo9', 4));
  w.action('p', { type: 'reload' }); run(w, 5); assert.equal(g.ammo, 6); assert.equal(has(p, 'ammo9'), 0);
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
  for (const m of ['silencer', 'reddot', 'grip', 'stock', 'bigmag']) { const it = w.make(m); assert.ok(w.stow(p, it)); w.action('p', { type: 'use', uid: it.uid }); run(w, 3); assert.equal(g.att[ITEMS[m].att], it, m); }
  const s = weaponStats(g); assert.ok(s.noise < base.noise * 0.3 && s.kick < base.kick && s.spread < base.spread); assert.equal(s.mag, 45);
  g.ammo = 45; const mag = g.att.mag; w.action('p', { type: 'take', uid: mag.uid }); assert.equal(g.att.mag, null); assert.equal(g.ammo, 0); assert.equal(mag.ammo, 45); assert.equal(countItem(p, 'magak'), 1);
  const sc = w.make('scope'); w.stow(p, sc); const sh = arm(w, p, 'shotgun', 2); w.action('p', { type: 'put', uid: sc.uid, to: { kind: 'att', owner: sh.uid, slot: 'optic' } }); assert.ok(!sh.att.optic, 'не підходить');
});
test('броня зменшує шкоду', () => {
  const [w, p] = fresh(); w.hurt(p, 10, 'zombie'); const a = 100 - p.hp; p.hp = 100; p.gear.vest = w.make('platevest'); p.gear.head = w.make('helmet'); w.hurt(p, 10, 'zombie'); assert.ok(100 - p.hp < a * 0.7);
});

const carTest = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); bare(w, p); w.animals = []; w.zombies = []; w.vehicles = w.vehicles.filter((q) => !q.starter); const v = w.vehicles[0]; const r = map.roads.find((q) => q.pts.length > 5).pts; v.x = r[5][0]; v.z = r[5][1]; v.y = map.terrain.height(v.x, v.z); v.yaw = Math.atan2(-(r[8][0] - r[5][0]), -(r[8][1] - r[5][1])); tele(w, p, v.x, v.z); return [w, p, v]; };
test('машина їде, повертає, гальмує, випускає водія', () => {
  const [w, p, v] = carTest(); assert.equal(carTrouble(v), null); w.enterCar(p, v); const x = v.x, z = v.z, f = v.fuel, yaw = v.yaw;
  w.setInput('p', { mz: 1 }); run(w, 2); assert.ok(Math.hypot(v.x - x, v.z - z) > 6, `${Math.hypot(v.x - x, v.z - z)}`); assert.ok(v.speed > 4 && v.fuel < f); assert.ok(Math.hypot(p.x - v.x, p.z - v.z) < 0.5);
  w.setInput('p', { mz: 0.4, mx: 1 }); run(w, 0.5); assert.ok(v.yaw < yaw, 'праворуч'); w.setInput('p', { jump: true }); run(w, 4); assert.ok(Math.abs(v.speed) < 0.1, `${v.speed}`);
  w.setInput('p', {}); w.action('p', { type: 'interact' }); assert.equal(p.vehicle, v.uid, 'спершу двері'); assert.ok(v.open.doorL); run(w, 0.5); w.action('p', { type: 'interact', hold: true }); assert.equal(p.vehicle, v.uid, 'встає не вмить'); run(w, 1.2); assert.equal(p.vehicle, null); assert.ok(Math.hypot(p.x - v.x, p.z - v.z) > 1); run(w, 2); assert.ok(v.open.doorL, 'двері самі не зачиняються');
});
test('без деталей не їде, після ремонту їде', () => {
  const [w, p, v] = carTest(); v.att.battery = null; v.fuel = 0; w.enterCar(p, v); w.setInput('p', { mz: 1 }); run(w, 2); assert.ok(Math.abs(v.speed) < 3); w.leaveCar(p); w.setInput('p', {});
  p.gear.back = w.make('milpack'); const b = w.make('battery'), c = w.make('jerrycan'); w.stow(p, b); w.stow(p, c);
  w.action('p', { type: 'use', uid: b.uid }); assert.equal(v.att.battery, b); w.action('p', { type: 'use', uid: c.uid }); assert.equal(p.gear.carry, c, 'каністра йде в руки'); v.fuel = 20; assert.equal(carTrouble(v), null);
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
test('машина стоїть рівно, стрибає з пагорба і не вибухає', () => {
  const [w, p, v] = carTest(); w.enterCar(p, v); run(w, 2); assert.ok(Math.abs(v.y - map.terrain.height(v.x, v.z)) < 0.12, `${v.y - map.terrain.height(v.x, v.z)}`);
  v.y += 2; let min = 9; for (let i = 0; i < 240; i++) { w.step(); min = Math.min(min, v.y - map.terrain.height(v.x, v.z)); } assert.ok(min > -0.35 && Math.abs(v.vy) < 0.1 && Math.abs(v.pitch) < 0.4, `${min} ${v.vy} ${v.pitch}`);
  // довга їзда туди-сюди по бездоріжжю
  for (let s = 0; s < 40; s++) { w.setInput('p', { mz: 1, mx: Math.sin(s) }); p.hp = 100; v.hp = 100; v.fuel = 20; run(w, 1); assert.ok(Number.isFinite(v.x + v.y + v.yaw + v.pitch + v.roll) && Math.abs(v.w) < 5 && Math.abs(v.speed) < 40, `${s}`); }
});
test('машина штовхає машину', () => {
  const [w, p, v] = carTest(), f = [-Math.sin(v.yaw), -Math.cos(v.yaw)], o = w.vehicles[1]; Object.assign(o, { x: v.x + f[0] * 9, z: v.z + f[1] * 9, yaw: v.yaw, settled: false }); o.y = map.terrain.height(o.x, o.z); w.vehicles = [v, o]; const x = o.x, z = o.z;
  w.enterCar(p, v); w.setInput('p', { mz: 1 }); run(w, 3); assert.ok(Math.hypot(o.x - x, o.z - z) > 0.5); assert.ok(Math.hypot(o.x - v.x, o.z - v.z) > 1.7);
});
test('на старті є зброя з набоями і справна машина поруч', () => {
  const w = new World({ map, seed: 11 }); for (let i = 0; i < 8; i++) { const p = i ? (w.respawn(w.players.get('p')), w.players.get('p')) : w.addPlayer('p'), v = w.vehicles.filter((q) => q.starter); assert.equal(v.length, 1); assert.equal(carTrouble(v[0]), null); assert.ok(Math.hypot(v[0].x - p.x, v[0].z - p.z) < 45); assert.equal(p.gear.shoulder.ammo, 30); assert.equal(has(p, 'ammo545'), 30); assert.ok(v[0].cargo.length >= 4); }
});
const field = (() => { for (let i = 0; i < 4000; i++) { const x = Math.sin(i * 3.1) * 300, z = Math.cos(i * 1.7) * 300; if (map.terrain.height(x, z) > 3 && map.terrain.slope(x, z) < 0.12 && !map.isRoad(x, z) && !map.col.near(x, z, 26).length && !map.bushes.some((b) => Math.hypot(b.x - x, b.z - z) < 8)) return [x, z]; } throw new Error('немає поля'); })();
test('зір: дистанція залежить від пози, часу доби й напрямку', () => {
  const spot = (d, input, hour, back) => { const [w, p] = fresh(); w.time = hour; tele(w, p, ...field); w.setInput('p', input); const z = makeZombie(w, field[0] + d, field[1]); z.yaw = back ? -Math.PI / 2 : Math.PI / 2; z.timer = 99; z.tx = z.x; z.tz = z.z; w.zombies = [z]; run(w, 6); return z.state; };
  assert.equal(spot(8, {}, 12), 'chase'); assert.equal(spot(24, {}, 12), 'idle'); assert.equal(spot(8, { crouch: true }, 12), 'idle'); assert.equal(spot(10, {}, 24), 'idle'); assert.equal(spot(8, {}, 12, true), 'idle');
});
test('слух: біг чутно, присівши ні, стіни глушать, камінь відвертає', () => {
  const [w, p] = fresh(); tele(w, p, ...field); const z = makeZombie(w, field[0] + 6, field[1]); z.yaw = -Math.PI / 2; w.zombies = [z];
  p.pace = 6; w.noise(p.x, p.z, 11, p); assert.equal(z.state, 'search'); assert.ok(p.loud >= 11);
  z.state = 'idle'; w.noise(p.x, p.z, 1.2, p); assert.equal(z.state, 'idle');
  const b = map.buildings.find((q) => q.type === 'house').inside; z.x = (b.minX + b.maxX) / 2; z.z = b.minZ - 6; w.noise((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, 12); assert.equal(z.state, 'idle');
  tele(w, p, ...field); z.x = field[0] + 22; z.z = field[1]; w.setInput('p', { yaw: -Math.PI / 2 }); w.step(); w.action('p', { type: 'throw' }); run(w, 3); assert.equal(z.state, 'search');
});
test('тихе вбивство ззаду', () => {
  const [w, p] = fresh(); tele(w, p, ...field); arm(w, p, 'knife'); const z = makeZombie(w, field[0] + 1.3, field[1]); z.yaw = -Math.PI / 2; z.timer = 99; z.tx = z.x; z.tz = z.z; w.zombies = [z];
  w.setInput('p', { yaw: -Math.PI / 2, pitch: -0.2, crouch: true, fire: true }); run(w, 0.6); assert.equal(z.state, 'dead');
});
test('тварини: тікають, нападають, дають м\'ясо', () => {
  const [w, p] = fresh(); w.zombies = []; tele(w, p, ...field); const d = makeAnimal(w, 'deer', field[0] + 14, field[1]); w.animals = [d]; run(w, 3); assert.ok(Math.hypot(d.x - p.x, d.z - p.z) > 18, d.state);
  const wolf = makeAnimal(w, 'wolf', field[0] + 9, field[1]); wolf.yaw = Math.PI / 2; w.animals = [wolf]; run(w, 6); assert.ok(p.hp < 100); p.hp = 100; p.bleeding = 0;
  const hare = makeAnimal(w, 'hare', p.x + 1.2, p.z); w.animals = [hare]; hurtAnimal(w, hare, 50, p, 0, 0); assert.equal(hare.state, 'dead'); arm(w, p, 'knife'); p.input = { ...p.input, yaw: -Math.PI / 2, pitch: -0.9 }; w.step(); w.action('p', { type: 'interact' }); run(w, 4); assert.equal(has(p, 'rawmeat'), 1); assert.equal(w.animals.length, 0);
});
test('вогнище: скласти, посмажити, зігрітися', () => {
  const [w, p] = fresh(); w.zombies = []; tele(w, p, ...field); w.stow(p, w.make('wood', 4)); w.stow(p, w.make('matches', 5)); w.stow(p, w.make('rawmeat', 1)); w.stow(p, w.make('stick', 1)); p.warmth = 20; w.time = 24;
  w.action('p', { type: 'craft', id: 'fire' }); run(w, 3.5); assert.equal(w.fires.length, 1); assert.equal(has(p, 'wood'), 1); assert.equal(has(p, 'matches'), 4);
  const f = w.fires[0]; w.setInput('p', { yaw: Math.atan2(-(f.x - p.x), -(f.z - p.z)), pitch: -0.85 }); w.step(); w.action('p', { type: 'interact' }); run(w, 2.2); assert.equal(p.gear.carry?.item, 'skewraw'); assert.equal(has(p, 'rawmeat'), 0); run(w, 14); assert.equal(p.gear.carry.item, 'skewer'); run(w, 34); assert.equal(p.gear.carry.item, 'skewburnt'); assert.ok(p.warmth > 22, `${p.warmth}`);
});
test('дощ і ніч морозять, хвороба й перелом лікуються', () => {
  const [w, p] = fresh(); w.zombies = []; tele(w, p, ...field); w.time = 24; w.weather = { rain: 1, to: 1, next: 999 }; const a = p.warmth; run(w, 60); assert.ok(p.wet > 0.4 && p.warmth < a, `${p.wet} ${p.warmth}`);
  p.ills.lungs = 50; p.broken = true; const c = w.make('pills'), s = w.make('splint'); w.stow(p, c); w.stow(p, s); w.action('p', { type: 'use', uid: c.uid }); run(w, 115); assert.equal(p.ills.lungs, undefined); p.hp = 100; p.food = p.water = 80; w.action('p', { type: 'use', uid: s.uid }); run(w, 4); assert.equal(p.broken, false);
});
test('брудна зброя клинить, R виправляє, набір чистить', () => {
  const [w, p] = fresh(); w.zombies = []; tele(w, p, ...field); const g = arm(w, p, 'ak', 30); g.cond = 0; for (let i = 0; i < 20 && !g.jam; i++) { g.ammo = 30; w.setInput('p', { fire: true }); run(w, 0.5); } assert.ok(g.jam);
  w.setInput('p', {}); w.step(); w.action('p', { type: 'reload' }); run(w, 1.5); assert.equal(g.jam, false); const k = w.make('cleankit'); w.stow(p, k); w.action('p', { type: 'use', uid: k.uid }); run(w, 5); assert.equal(g.cond, 40);
});
test('дерево дає дрова, викинута річ падає й лишається досяжною, паркан можна перелізти', () => {
  const [w, p] = fresh(); w.zombies = []; const t = map.trees.find((q) => map.terrain.slope(q.x, q.z) < 0.1 && map.terrain.height(q.x, q.z) > 3); tele(w, p, t.x + 1.3, t.z); arm(w, p, 'axe'); w.setInput('p', { yaw: Math.PI / 2, pitch: -0.2, fire: true }); run(w, 8); assert.ok(has(p, 'wood') + [...w.loot.values()].filter((l) => l.it.item === 'wood').length >= 1);
  tele(w, p, ...field); w.setInput('p', {}); const a = w.make('stew'); w.stow(p, a); w.action('p', { type: 'drop', uid: a.uid }); const l = w.loot.get(a.uid); assert.ok(l.fly); run(w, 3); assert.ok(!l.fly); assert.ok(Math.abs(l.y - map.terrain.height(l.x, l.z)) < 0.05); assert.ok(w.nearbyLoot(p).includes(l));
  const y = p.y; w.map = { ...map, col: Object.create(map.col) }; const c = { minX: p.x + 0.9, maxX: p.x + 1.1, minZ: p.z - 3, maxZ: p.z + 3, minY: y - 1, maxY: y + 1.1, stamp: 0 }; const near = map.col.near.bind(map.col); w.map.col.near = (x, z, r, out) => { const o = near(x, z, r, out); if (x + r > c.minX && x - r < c.maxX) o.push(c); return o; };
  const x0 = p.x; w.setInput('p', { yaw: -Math.PI / 2, mz: 1 }); run(w, 1); assert.ok(p.x < x0 + 1); w.setInput('p', { yaw: -Math.PI / 2, mz: 1, jump: true }); run(w, 1); assert.ok(p.x > x0 + 1.2, `${p.x - x0}`);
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

// ---------- руйнування ----------
const crash = (mat, speed, gas = 1, box = {}) => { // авто їде носом у перешкоду з заданого матеріалу
  const [w, p, v] = carTest(); v.hp = 100; v.wear = freshWear(); const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), x = v.x + fx * 6, z = v.z + fz * 6, y = map.terrain.height(x, z), c = { cyl: true, x, z, r: 0.5, minY: y - 1, maxY: y + 3, mat, ...box }; map.col.add(c);
  w.enterCar(p, v); w.setInput('p', { mz: gas }); v.vx = fx * speed; v.vz = fz * speed; run(w, 1); c.gone = true; return [w, p, v];
};
const depth = (v) => Math.max(0, ...v.wear.dents.map((d) => d[5]));
test('кузов мнеться залежно від матеріалу: бетон сильніше за дерево, сіно майже ні', () => {
  const [, , a] = crash('concrete', 13), [, , b] = crash('wood', 13), [, , c] = crash('hay', 13);
  assert.ok(depth(a) > depth(b) && depth(b) > depth(c) * 2, `${depth(a)} ${depth(b)} ${depth(c)}`); assert.ok(a.hp < b.hp && b.hp < c.hp, `${a.hp} ${b.hp} ${c.hp}`);
  assert.equal(a.wear.off.bumperF, 2); assert.ok(a.wear.off.hood && a.wear.web.length); const [, , slow] = crash('concrete', 2.4, 0); assert.equal(slow.wear.dents.length, 0);
});
test('паркан ламається від авто й куль, секція зникає, решта стоїть', () => {
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.zombies = []; w.animals = []; const f = map.breakables.filter((o) => o.kind === 'fence'); assert.ok(f.length > 20); const n = map.col.near(f[0].x, f[0].z, 0.1).length, c0 = f[0].cols[0], c1 = f[1].cols[0];
  smash(w, f[0].id, 1, 0); assert.ok(map.col.near(f[0].x, f[0].z, 0.1).length < n && !c1.gone); assert.ok(w.drainEvents().some((e) => e.type === 'break' && e.mat === 'wood'));
  for (let i = 0; i < 5; i++) wound(w, f[1].id, 20, 1, 0, p); assert.ok(w.broken.has(f[1].id));
  const q = new World({ map, seed: 5 }); assert.ok(!c0.gone, 'новий світ цілий'); assert.ok(q.load(JSON.parse(JSON.stringify(w.save())))); assert.ok(c0.gone && q.broken.has(f[1].id), 'зламане збереглося');
});
test('тонке дерево падає від швидкого авто, товсте зупиняє', () => {
  for (const [s, down] of [[0.8, true], [1.35, false]]) {
    const [w, p, v] = carTest(), t = map.breakables.find((o) => o.kind === 'tree'), was = { vol: t.vol, cols: t.cols }, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), k = { cyl: true, x: v.x + fx * 5, z: v.z + fz * 5, r: 0.26 * s, minY: -9, maxY: 99, mat: 'wood', tree: true, brk: t.id };
    t.vol = 0.75 * s ** 3; t.cols = [k]; map.col.add(k); w.enterCar(p, v); v.vx = fx * 14; v.vz = fz * 14; run(w, 0.6); assert.equal(w.broken.has(t.id), down, `s=${s}`); assert.ok(depth(v) > 0.03); k.gone = true; Object.assign(t, was);
  }
});
test('кулі: шибка сиплеться, паркан пробивається, шина спускає, лобове тріскає', () => {
  const [w, p, v] = carTest(); v.wear = freshWear(); const at = (lx, y, lz, dx, dz) => { const [x, z] = toWorld(v, lx, lz), [ax, az] = toWorld(v, lx + dx, lz + dz); return w.traceLine(p, x, v.y + y, z, ax - x, 0, az - z, weaponStats(w.make('ak')), 20, 0); }, d = VEHICLES[v.type];
  assert.equal(at(-4, d.wheelR, -d.base / 2, 1, 0).kind, 'rubber'); assert.ok(v.att.wheel1.flat); assert.equal(at(-4, d.belt + 0.2, 0.2, 1, 0).kind, 'glass'); assert.equal(v.wear.glass.left, 0, 'одну кулю шибка тримає'); for (let i = 0; i < 4; i++) at(-4, d.belt + 0.2, 0.2, 1, 0); assert.equal(v.wear.glass.left, 1); v.wear.holes = []; at(0, d.belt + 0.2, -6, 0, 1); assert.equal(v.wear.web.length, 1); assert.equal(at(-4, 0.8, 0, 1, 0).kind, 'metal'); assert.equal(v.wear.holes.length, 1);
  mend(v); assert.ok(!v.att.wheel1.flat && !v.wear.glass.left && !v.wear.holes.length);
  const g = map.breakables.find((o) => o.kind === 'pane'), nx = Math.sin(g.rot), nz = Math.cos(g.rot); w.traceLine(p, g.x + nx, g.y, g.z + nz, -nx, 0, -nz, weaponStats(w.make('ak')), 3, 0); assert.ok(w.broken.has(g.id));
  const f = map.breakables.find((o) => o.kind === 'fence'), c = f.cols[0], along = c.maxX - c.minX > c.maxZ - c.minZ, [ux, uz] = along ? [0, 1] : [1, 0]; w.vehicles = []; w.through = []; const z = makeZombie(w, f.x + ux, f.z + uz); w.zombies = [z]; const h = w.traceLine(p, f.x - ux, c.maxY - 0.3, f.z - uz, ux, 0, uz, weaponStats(w.make('ak')), 6, 0); assert.equal(h.kind, 'flesh'); assert.equal(w.through[0].kind, 'wood');
});
test('старе збереження v3 читається', () => { const [w] = fresh(), s = JSON.parse(JSON.stringify(w.save())); s.v = 3; delete s.broken; for (const v of s.vehicles) delete v.wear; const q = new World({ map }); assert.ok(q.load(s)); assert.ok(q.vehicles.every((v) => v.wear.dents)); });
test("міцність = матеріал × об'єм: бетон не зламати кулаком, ножем чи з автомата, стілець легко", () => {
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p'), one = (k) => map.breakables.find((o) => o.kind === k).id, hits = (id, dmg, max = 400) => { for (let i = 1; i <= max; i++) { wound(w, id, dmg, 1, 0, p); if (w.broken.has(id)) return i; } return Infinity; };
  for (const dmg of [18, 36, 44]) assert.equal(hits(one('wall'), dmg), Infinity, `бетон, ${dmg}`); assert.equal(hits(one('barrel'), 18), Infinity, 'метал кулаком');
  assert.ok(hits(one('chair'), 18) < 4); const door = hits(one('door'), 18), ward = hits(one('wardrobe'), 18); assert.ok(door > 8 && ward > door, `${door} ${ward}`);
  const F = (k) => breakForce(w, { brk: one(k) }); assert.ok(F('wall') > F('pole') && F('pole') > F('fence') && F('fence') > F('chair')); assert.equal(breakForce(w, map.buildings.find((b) => b.type === 'house').boxes[0]), Infinity, 'стіни будинків цілі');
  for (const k of ['pole', 'rock', 'well', 'boat', 'tower', 'bush', 'pump', 'shelf', 'sandbags']) assert.ok(map.breakables.some((o) => o.kind === k && o.cols.length), k);
});
test('нові авто: стоять на острові, доїжджають і з\'являються у старому збереженні', () => {
  const kinds = ['zhiguli', 'lanos', 'pickup', 'van']; for (const k of kinds) assert.ok(map.carSpots.some((s) => s.type === k && s.late), k);
  for (const type of kinds) {
    const [w, p, v] = carTest(); Object.assign(v, { type, hp: 100, fuel: 20, settled: false }); w.vehicles = [v]; w.enterCar(p, v); const x = v.x, z = v.z;
    w.setInput('p', { mz: 1 }); run(w, 2); assert.ok(Math.hypot(v.x - x, v.z - z) > 3.5, `${type}: ${Math.hypot(v.x - x, v.z - z)}`); assert.ok(Math.abs(v.pitch) < 0.4 && Math.abs(v.roll) < 0.4, type);
  }
  const [w] = fresh(), s = JSON.parse(JSON.stringify(w.save())), late = map.carSpots.filter((q) => q.late).length; delete s.fleet; s.vehicles = s.vehicles.filter((v) => !kinds.includes(v.type)); const had = s.vehicles.length;
  const w2 = new World({ map, seed: 9 }); assert.ok(w2.load(s)); assert.ok(w2.vehicles.length > had && w2.vehicles.length <= had + late); assert.equal(new Set(w2.vehicles.map((v) => v.uid)).size, w2.vehicles.length);
  const again = JSON.parse(JSON.stringify(w2.save())), w3 = new World({ map, seed: 9 }); assert.ok(w3.load(again)); assert.equal(w3.vehicles.length, w2.vehicles.length);
});

// ---------- збірка авто ----------
const garage = (type, frame = true) => { // гравець з інструментами біля авто на рівному
  const [w, p, v0] = carTest(), v = makeCar(w, { type, x: v0.x, z: v0.z, yaw: v0.yaw, frame }, true); w.vehicles = [v]; const d = VEHICLES[type], [x, z] = toWorld(v, -d.wid / 2 - 0.7, 0); tele(w, p, x, z);
  p.gear.back = w.make('milpack'); w.stow(p, w.make('toolbox')); return [w, p, v];
};
test('голий каркас збирається з деталей і їде', () => {
  const [w, p, v] = garage('zaz'); assert.ok(!('rad' in v.att), 'повітряне охолодження'); assert.ok(Object.values(v.att).every((a) => a === null)); w.enterCar(p, v); assert.equal(p.vehicle, null, 'без сидіння не сісти');
  for (const s of slotsOf('zaz')) { assert.match(carTrouble(v), /Немає|Бракує/); const it = w.make(partFor(s)); w.giveOrDrop(p, it); run(w, 1); w.action('p', { type: 'mount', owner: v.uid, slot: s }); run(w, (ITEMS[it.item].mount ?? 0) + 0.1); assert.equal(v.att[s], it, s); if (s === 'seat') break; }
  for (const i of [1, 2, 3, 4]) { w.giveOrDrop(p, w.make('wheel')); run(w, 1); w.action('p', { type: 'mount', owner: v.uid, slot: `wheel${i}` }); }
  assert.equal(carTrouble(v), 'Порожній бак'); v.fuel = 20; const box = [...allItems(p)].find((i) => i.item === 'toolbox'); w.action('p', { type: 'use', uid: box.uid }); run(w, 6); assert.ok(!v.raw && v.hp > 80 && !v.wear.glass.front && has(p, 'toolbox') === 1, 'ремонт дає скло й фарбу, набір лишається');
  w.enterCar(p, v); const x = v.x, z = v.z; w.setInput('p', { mz: 1 }); run(w, 3); assert.ok(Math.hypot(v.x - x, v.z - z) > 6);
});
test('деталі знімаються лише інструментом, у правильному порядку й за час', () => {
  const [w, p, v] = garage('volga', false), take = (s, t = 10) => { w.action('p', { type: 'take', uid: v.att[s].uid }); run(w, t); }; const box = [...allItems(p)].find((i) => i.item === 'toolbox');
  take('engine'); assert.ok(v.att.engine, 'капот заважає'); take('hood', 1); assert.ok(v.att.hood, 'ще знімає'); run(w, 3); assert.equal(v.att.hood, null); take('engine'); assert.ok(v.att.engine, 'карбюратор заважає'); take('carb'); take('gen'); const e = v.att.engine; take('engine'); assert.equal(v.att.engine, null);
  assert.ok([...allItems(p)].includes(e) || [...w.loot.values()].some((l) => l.it === e)); assert.equal(carTrouble(v), 'Немає двигуна');
  w.detach(p, w.locate(p, box.uid)); const door = v.att.doorL; take('doorL'); assert.equal(v.att.doorL, door, 'без інструментів ні');
});
test('велику деталь несуть у руках: без бігу й зброї', () => {
  const [w, p] = fresh(); w.zombies = []; tele(w, p, village.x, village.z); const e = w.make('engine'); w.giveOrDrop(p, e); assert.equal(p.gear.carry, e); const g = w.make('knife'); p.gear.melee = g; w.action('p', { type: 'use', uid: g.uid }); assert.equal(p.gear.carry, null); assert.equal(p.held, g.uid); assert.ok(w.loot.has(e.uid));
});
test('сильний удар зриває капот справжньою річчю, каркас варять з брухту', () => {
  const [w, p, v] = crash('concrete', 17); assert.equal(v.att.hood, null); const l = [...w.loot.values()].filter((q) => q.it.item === 'hood').sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0]; assert.deepEqual(l.it.dye, [v.type, v.color]);
  w.leaveCar(p); w.vehicles = []; p.gear.back = w.make('milpack'); for (const i of [['toolbox', 1], ['scrap', 4], ['scrap', 4]]) w.stow(p, w.make(...i)); p.hp = 100; p.arm = false; const r = map.roads.find((q) => q.pts.length > 5).pts; tele(w, p, r[5][0], r[5][1]); w.setInput('p', { yaw: Math.atan2(-(r[8][0] - r[5][0]), -(r[8][1] - r[5][1])) }); run(w, 0.2);
  w.action('p', { type: 'craft', id: 'carframe' }); run(w, 10); assert.equal(w.vehicles.length, 1); assert.ok(w.vehicles[0].raw && w.vehicles[0].type === 'zaz'); assert.equal(has(p, 'scrap'), 0);
});
test('старе збереження отримує запорожці, каркаси й деталі для старих авто', () => {
  const [w] = fresh(), data = JSON.parse(JSON.stringify(w.save())); data.fleet = 2; data.vehicles = data.vehicles.filter((v) => v.type !== 'zaz' && !v.raw); for (const v of data.vehicles) for (const s of ['engine', 'carb', 'gen', 'rad', 'hood', 'trunk', 'doorL', 'doorR', 'seat']) delete v.att[s]; const n = data.vehicles.length;
  const q = new World({ map, seed: 5 }); assert.ok(q.load(data)); assert.ok(q.vehicles.length > n && q.vehicles.some((v) => v.type === 'zaz' && !v.raw) && q.vehicles.some((v) => v.raw)); for (const v of q.vehicles) assert.deepEqual(new Set(Object.keys(v.att)), new Set([...slotsOf(v.type), ...racksOf(v.type)])); assert.ok(q.vehicles.filter((v) => v.type === 'niva' && !v.raw).every((v) => v.att.engine));
  const ids = q.vehicles.flatMap((v) => [v.uid, ...Object.values(v.att).filter(Boolean).map((a) => a.uid)]); assert.equal(new Set(ids).size, ids.length);
});

// ---------- речі в руках і поєднання ----------
const stuffed = () => { const [w, p] = fresh(); w.zombies = []; w.loot.clear(); tele(w, p, village.x, village.z); p.hotbar.fill(null); for (const c of containersOf(p)) c.cargo = []; for (const c of containersOf(p)) for (const n of Array(cargoSize(c)[0] * cargoSize(c)[1]).keys()) { const it = w.make('plug'); Object.assign(it, { cx: n % cargoSize(c)[0], cy: Math.floor(n / cargoSize(c)[0]), cr: 0 }); c.cargo.push(it); } return [w, p]; };
const lay = (w, p, item, n = 1) => { const it = w.make(item, n); w.placeLoot(it, p.x, p.y, p.z); return it; };
const free = (p) => { for (const c of containersOf(p)) c.cargo = []; };
test('повні кишені: будь-яка річ іде в руки, друга лишається на землі', () => {
  const [w, p] = stuffed(), a = lay(w, p, 'stew'), b = lay(w, p, 'cola'); w.action('p', { type: 'take', uid: a.uid }); assert.equal(p.gear.carry, a); assert.equal(p.held, null);
  w.action('p', { type: 'take', uid: b.uid }); assert.equal(p.gear.carry, a); assert.ok([...w.loot.values()].some((l) => l.it === b));
  w.setInput('p', { fire: true }); run(w, 0.1); w.setInput('p', {}); assert.equal(p.action?.uid, a.uid); run(w, 3); assert.equal(p.gear.carry?.item, 'tin', 'лишилася бляшанка'); w.action('p', { type: 'drop', uid: p.gear.carry.uid }); assert.equal(p.gear.carry, null);
  w.action('p', { type: 'take', uid: b.uid }); free(p); w.action('p', { type: 'holster' }); assert.equal(p.gear.carry, null); assert.ok(containersOf(p).some((c) => c.cargo.includes(b)));
});
test('мала річ не заважає бігти, велика заважає; у руках не гріє і не захищає', () => {
  const [w, p] = stuffed(), pace = (item) => { p.gear.carry = item && w.make(item); p.stamina = 100; const x = p.x, z = p.z; w.setInput('p', { mz: 1, sprint: true }); run(w, 1); const d = Math.hypot(p.x - x, p.z - z); tele(w, p, x, z); return d; };
  const none = pace(null), small = pace('wood'), big = pace('engine'); assert.ok(Math.abs(none - small) < 0.3, `${none} ${small}`); assert.ok(big < none * 0.7); p.gear.carry = null; const a = w.armorOf(p); p.gear.carry = w.make('platevest'); assert.equal(w.armorOf(p), a);
});
test('ніж дістається: ноша йде в сумку або падає; зброя без місця теж у руках і стріляє', () => {
  const [w, p] = stuffed(), a = lay(w, p, 'wood'), k = (p.gear.melee = w.make('knife')); w.action('p', { type: 'take', uid: a.uid }); assert.equal(p.gear.carry, a); w.action('p', { type: 'use', uid: k.uid }); assert.equal(p.held, k.uid); assert.equal(p.gear.carry, null); assert.ok([...w.loot.values()].some((l) => l.it === a));
  p.gear.shoulder = w.make('ak'); p.gear.shoulder2 = w.make('ak'); const m = lay(w, p, 'mp5'); m.ammo = 9; w.action('p', { type: 'take', uid: m.uid }); assert.equal(p.gear.carry, m); assert.equal(p.held, m.uid); run(w, 0.6); w.setInput('p', { fire: true }); run(w, 0.3); assert.ok(m.ammo < 9);
});
test('поєднання: дрова в руках і сірники дають вогнище, ніж і тканина бинти', () => {
  const [w, p] = stuffed(), a = lay(w, p, 'wood', 2), m = lay(w, p, 'matches', 5); w.action('p', { type: 'take', uid: a.uid }); w.action('p', { type: 'combine', uid: m.uid }); assert.equal(p.action, null, 'бракує дров');
  const more = lay(w, p, 'wood', 2); w.action('p', { type: 'combine', uid: more.uid }); assert.equal(a.count, 4); assert.ok(![...w.loot.values()].some((l) => l.it === more));
  w.action('p', { type: 'combine', uid: m.uid }); assert.equal(p.action?.id, 'fire'); run(w, 3.5); assert.equal(w.fires.length, 1); assert.equal(a.count, 1); assert.equal(m.count, 4);
  p.gear.carry = null; free(p); const k = (p.gear.melee = w.make('knife')), c = lay(w, p, 'jeans'); w.action('p', { type: 'use', uid: k.uid }); w.action('p', { type: 'combine', uid: c.uid }); assert.equal(p.held, k.uid); run(w, 3); assert.equal(has(p, 'bandage'), 2); assert.ok(![...w.loot.values()].some((l) => l.it === c));
  w.action('p', { type: 'combine', uid: p.gear.body.uid }); assert.equal(p.action, null, 'вдягнене не рветься');
});
test('поєднання зі зброєю: набої з рук, модуль, чищення; вибір серед кількох рецептів', () => {
  const [w, p] = stuffed(), g = (p.gear.shoulder = w.make('ak', 1, { ammo: 3, cond: 40 })), a = lay(w, p, 'ammo545', 10), r = lay(w, p, 'reddot'); w.action('p', { type: 'take', uid: a.uid }); w.action('p', { type: 'combine', uid: g.uid }); run(w, 9); assert.equal(g.ammo, 13); assert.equal(p.gear.carry, null);
  assert.equal(p.held, g.uid); w.action('p', { type: 'combine', uid: r.uid }); assert.equal(g.att.optic, r); const k = lay(w, p, 'cleankit'); w.action('p', { type: 'put', uid: k.uid, to: { kind: 'gear', slot: 'carry' } }); assert.equal(p.gear.carry, k); w.action('p', { type: 'combine', uid: g.uid }); run(w, 5); assert.equal(g.cond, 80);
  const s = lay(w, p, 'scrap', 3), t = lay(w, p, 'toolbox'); w.action('p', { type: 'put', uid: s.uid, to: { kind: 'gear', slot: 'carry' } }); w.action('p', { type: 'combine', uid: t.uid, id: 'carhood' }); run(w, 6); assert.equal(p.gear.carry?.item, 'hood');
});
test('обмін у руках і Q на землі нічого не гублять', () => {
  const [w, p] = stuffed(), a = lay(w, p, 'wood'), b = lay(w, p, 'hide'), to = { kind: 'gear', slot: 'carry' }; w.action('p', { type: 'put', uid: a.uid, to }); w.action('p', { type: 'put', uid: b.uid, to }); assert.equal(p.gear.carry, b); assert.ok([...w.loot.values()].some((l) => l.it === a));
  const pack = w.make('schoolbag'); pack.cargo.push(Object.assign(w.make('stew'), { cx: 0, cy: 0, cr: 0 })); w.placeLoot(pack, p.x, p.y, p.z); p.gear.back = w.make('milpack'); w.action('p', { type: 'put', uid: pack.uid, to }); assert.equal(p.gear.carry, pack); w.action('p', { type: 'use', uid: pack.uid }); assert.equal(p.gear.back, pack); assert.equal(p.gear.carry.item, 'milpack');
});

// ---------- арсенал і кров ----------
test('у кожної зброї є рухи рук, держак і набої', () => {
  for (const [id, d] of Object.entries(ITEMS)) if (d.kind === 'weapon' && (d.melee || d.mag)) { if (d.melee) assert.ok(GRIPS[id] && MELEE[d.grip], id); else { assert.ok(LOADS[id] && d.load, id); assert.equal(ITEMS[d.ammo]?.kind, 'ammo', id); } }
  const found = new Set(Object.values(LOOT_TABLES).flat().map((r) => r[0])), made = new Set(Object.values(RECIPES).map((r) => r.out?.[0])); for (const [id, d] of Object.entries(ITEMS)) if (['weapon', 'ammo'].includes(d.kind)) assert.ok(found.has(id) || made.has(id) || Object.values(ITEMS).some((q) => q.makes === id), `${id} ніде взяти`);
});
test('кожна зброя ближнього бою влучає після замаху, а не одразу', () => {
  for (const [id, d] of Object.entries(ITEMS)) if (d.melee) {
    const [w, p] = fresh(); tele(w, p, ...field); arm(w, p, id); const z = makeZombie(w, field[0] + 1.3, field[1]); z.yaw = Math.PI / 2; z.timer = 99; z.tx = z.x; z.tz = z.z; w.zombies = [z]; const hp = z.hp;
    w.setInput('p', { yaw: -Math.PI / 2, pitch: -0.25, fire: true }); w.step(); assert.equal(z.hp, hp, `${id}: без замаху`); w.setInput('p', { yaw: -Math.PI / 2, pitch: -0.25 }); run(w, d.rate * 0.4); assert.ok(z.hp < hp, `${id}: не влучив`);
  }
});
test('арбалет стріляє тихо, стрілу можна підібрати', () => {
  const [w, p] = fresh(); w.zombies = []; w.loot.clear(); tele(w, p, ...field); const g = arm(w, p, 'xbow', 1); let far = 0; const old = w.noise.bind(w); w.noise = (x, z, r, who) => { far = Math.max(far, r); old(x, z, r, who); };
  for (let i = 0; i < 12; i++) { g.ammo = 1; w.setInput('p', { pitch: -0.4, fire: true }); w.step(); w.setInput('p', { pitch: -0.4 }); run(w, 0.7); } assert.ok(far < 12, `чутно за ${far} м`); assert.ok([...w.loot.values()].some((l) => l.it.item === 'bolt'));
  assert.ok(!g.jam);
});
test('рана забирає кров, без крові падає здоров\'я, фізрозчин повертає', () => {
  const [w, p] = fresh(); w.zombies = []; p.bleeding = 2; run(w, 10); assert.ok(p.blood < 92 && p.hp === 100, `кров ${p.blood}`); p.blood = 20; run(w, 5); assert.ok(p.hp < 99);
  const k = w.make('medkit'); w.stow(p, k); w.stow(p, w.make('ivset')); w.action('p', { type: 'use', uid: k.uid }); run(w, 4.2); assert.equal(p.bleeding, 0); const s = w.make('saline'), b = p.blood; w.stow(p, s); w.action('p', { type: 'use', uid: s.uid }); run(w, 5.2); assert.ok(p.blood > b + 20); assert.equal(has(p, 'ivset'), 0);
});
test('зі своєї двостволки виходить обріз, з мотлоху заточка, кістяний ніж і труба', () => {
  const [w, p] = fresh(); w.zombies = []; w.loot.clear(); tele(w, p, ...field); p.gear.back = w.make('milpack'); p.gear.shoulder = w.make('shotgun'); w.stow(p, w.make('toolbox')); w.action('p', { type: 'craft', id: 'sawnoff' }); run(w, 6);
  const all = () => [...allItems(p), ...[...w.loot.values()].map((l) => l.it)]; assert.ok(all().some((i) => i.item === 'sawnoff')); assert.ok(!all().some((i) => i.item === 'shotgun'));
  for (const id of ['shiv', 'boneknife', 'pipe']) { for (const [i, n] of Object.entries(RECIPES[id].need)) w.dropNear(p, w.make(i, n)); w.action('p', { type: 'craft', id }); run(w, RECIPES[id].time + 0.5); assert.ok(all().some((i) => i.item === id), id); }
});

// ---------- магазини ----------
const use = (w, it, sec) => { w.action('p', { type: 'use', uid: it.uid }); run(w, sec); };
const roomy = () => { const [w, p] = fresh(); w.zombies = []; w.loot.clear(); tele(w, p, ...field); p.gear.back = w.make('milpack'); return [w, p]; };
test('у кожної зброї з магазином є свій магазин, і набої не губляться', () => {
  for (const [id, d] of Object.entries(ITEMS)) if (d.load === 'mag') {
    const [w, p] = roomy(), g = arm(w, p, id, 3), spare = w.make(magFor(id), 1, { ammo: 5 }); assert.ok(d.att.includes('mag'), id); assert.equal(ITEMS[magFor(id)].cap, d.mag, id); w.stow(p, spare);
    w.action('p', { type: 'reload' }); run(w, d.reload + 0.1); assert.equal(g.att.mag, spare, id); assert.equal(g.ammo, 5); const old = [...allItems(p)].find((i) => i.item === magFor(id) && i !== spare); assert.equal(old.ammo, 3, id);
    w.action('p', { type: 'take', uid: spare.uid }); assert.equal(g.ammo, 0); assert.equal(spare.ammo, 5); w.setInput('p', { fire: true }); w.step(); assert.equal(spare.ammo, 5);
  }
});
test('магазин набивають і розряджають по набою, постріл чи R спиняє', () => {
  const [w, p] = roomy(), m = w.make('magak', 1, { ammo: 0 }); w.stow(p, m); w.stow(p, w.make('ammo545', 40)); const all = () => m.ammo + has(p, 'ammo545');
  w.action('p', { type: 'fill', uid: m.uid }); run(w, 2); assert.ok(m.ammo > 2 && m.ammo < 10, `${m.ammo}`); assert.equal(all(), 40); w.action('p', { type: 'reload' }); assert.equal(p.action, null);
  w.action('p', { type: 'fill', uid: m.uid }); run(w, 12); assert.equal(m.ammo, 30); assert.equal(all(), 40); w.action('p', { type: 'unload', uid: m.uid }); run(w, 12); assert.equal(m.ammo, 0); assert.equal(has(p, 'ammo545'), 40);
  const s = arm(w, p, 'shotgun', 2); w.action('p', { type: 'unload', uid: s.uid }); run(w, 3); assert.equal(s.ammo, 0); assert.equal(has(p, 'ammo12'), 2);
});
test('без магазина не зарядити; R набиває порожній і вставляє його', () => {
  const [w, p] = roomy(), g = arm(w, p, 'ak'); assert.ok(!g.att.mag); w.stow(p, w.make('ammo545', 5)); w.action('p', { type: 'reload' }); assert.equal(p.action, null);
  const m = w.make('magak'); w.stow(p, m); w.action('p', { type: 'reload' }); run(w, 6); assert.equal(g.att.mag, m); assert.equal(g.ammo, 5);
});
test('магазин набивають у руках: зброя ховається, решту робить R', () => {
  const [w, p] = roomy(), g = arm(w, p, 'ak', 3), a = g.att.mag, m = w.make('magak', 1, { ammo: 0 }); w.stow(p, m); w.stow(p, w.make('ammo545', 40));
  w.action('p', { type: 'fill', uid: m.uid }); assert.equal(p.gear.carry, m); assert.equal(p.held, null); run(w, 2); w.setInput('p', { fire: true }); w.step(); w.setInput('p', {}); assert.equal(p.action, null); assert.equal(p.gear.carry, m); const n = m.ammo; assert.ok(n > 2);
  run(w, 0.5); w.setInput('p', { fire: true }); w.step(); w.setInput('p', {}); assert.equal(p.action?.type, 'rounds', 'ЛКМ набиває далі'); run(w, 12); assert.equal(m.ammo, 30); assert.equal(p.gear.carry, m, 'лишається в руках');
  w.action('p', { type: 'reload' }); run(w, 2.6); assert.equal(g.att.mag, m); assert.equal(g.ammo, 30); assert.equal(p.held, g.uid); assert.equal(a.ammo, 3); assert.equal(p.gear.carry, null);
  g.ammo = 0; a.ammo = 0; w.setInput('p', { fire: true }); w.step(); w.step(); assert.equal(p.held, g.uid, 'клацання порожньою не ховає зброю'); w.setInput('p', {}); w.action('p', { type: 'reload' }); assert.equal(p.gear.carry, m); run(w, 8); assert.equal(g.att.mag, m); assert.equal(g.ammo, 10); assert.equal(p.held, g.uid);
});
test('старе збереження v4 дістає магазини й хвороби', () => {
  const [w, p] = fresh(); const g = arm(w, p, 'ak', 12), t = arm(w, p, 'tt', 4), s = JSON.parse(JSON.stringify(w.save())); s.v = 4; const q = s.players[0]; q.sick = 80; for (const k of ['ills', 'meds', 'germs', 'bloodType', 'blood']) delete q[k]; for (const x of Object.values(q.gear)) if (x?.uid === g.uid) x.att = {}; else if (x?.uid === t.uid) delete x.att;
  const w2 = new World({ map, seed: 3 }); assert.ok(w2.load(s)); const o = w2.players.get('p'); assert.equal(o.gear.shoulder.att.mag.item, 'magak'); assert.equal(o.gear.shoulder.ammo, 12); assert.equal(o.gear.holster.att.mag.item, 'magtt'); assert.ok(o.ills.poison > 0 && o.bloodType); const ids = [...allItems(o)].map((i) => i.uid); assert.equal(new Set(ids).size, ids.length); run(w2, 1);
});

// ---------- хвороби й медицина ----------
const calm = (p) => { p.hp = 100; p.food = p.water = 80; p.warmth = 80; p.wet = 0; p.bleeding = 0; };
test('групи крові сумісні як у житті', () => {
  assert.ok(suits('O-', 'AB+') && suits('O-', 'O-') && suits('A-', 'A+') && suits('B+', 'AB+')); assert.ok(!suits('O+', 'O-') && !suits('A+', 'O+') && !suits('AB+', 'A+') && !suits('B-', 'A-'));
});
test('переливання: своя кров рятує, чужа шкодить, адреналін спиняє реакцію', () => {
  const [w, p] = roomy(); calm(p); p.bloodType = 'A+'; const put = (i, n, o) => { const it = w.make(i, n, o); assert.ok(w.stow(p, it)); return it; };
  use(w, put('bloodkit', 1), 6.2); const own = [...allItems(p)].find((i) => i.item === 'bloodbag'); assert.equal(own.blood, 'A+'); assert.ok(p.blood < 70); use(w, put('bloodtest', 1), 3.2); assert.ok(p.bloodKnown && own.known);
  p.blood = 30; use(w, own, 6.2); assert.ok(p.blood < 31, 'без набору не перелити'); put('ivset', 3); use(w, own, 6.2); assert.ok(p.blood > 70 && !p.ills.reaction); assert.equal(has(p, 'bloodbag'), 0); assert.equal(has(p, 'ivset'), 2);
  p.blood = 60; use(w, put('bloodbag', 1, { blood: 'B+' }), 6.2); assert.ok(p.ills.reaction > 0); calm(p); run(w, 5); assert.ok(p.hp < 97 && p.alive); const jab = put('adrenaline', 1); for (let i = 0; i < 3 && has(p, 'adrenaline'); i++) use(w, jab, 3); /* нудота може перебити укол */ run(w, 6); assert.ok(!p.ills.reaction);
  use(w, put('bloodbag', 1, { blood: 'A+', made: w.time - 100 }), 6.2); assert.ok(p.ills.reaction && p.ills.wound, 'зіпсована');
});
test('укус загноюється, антисептик рятує вчасно, далі потрібні антибіотики', () => {
  const [w, p] = roomy(); calm(p); w.hurt(p, 1, 'zombie', true); p.gear.vest = null; if (!p.germs) { p.bleeding = 1; p.germs = 40; } assert.ok(p.germs > 15); p.bleeding = 0; const io = w.make('iodine'); w.stow(p, io); use(w, io, 2); assert.equal(p.germs, 0); assert.equal(io.left, 3);
  p.bleeding = 0; p.ills.wound = 50; p.warmth = 80; use(w, io, 2); assert.ok(p.ills.wound); for (const k of [1, 2]) { const a = w.make('pills'); w.stow(p, a); calm(p); use(w, a, 60); } assert.equal(p.ills.wound, undefined);
  p.meds = {}; p.blood = 40; p.ills.wound = 60; p.hp = 100; const a = p.ills.wound; run(w, 20); assert.ok(p.ills.wound > a && p.hp < 97);
});
test('застуда з холоду переходить у запалення, вода з річки дає холеру, джгут тимчасовий', () => {
  const [w, p] = roomy(); calm(p); p.ills.cold = 99; p.wet = 1; p.warmth = 40; run(w, 8); assert.ok(p.ills.lungs && !p.ills.cold); p.ills = {}; calm(p); p.badWater = 1; run(w, 2); assert.ok(p.ills.cholera); const x = p.water; run(w, 40); assert.ok(p.water < x - 4); p.ills = {};
  calm(p); p.bleeding = 2; const b = p.blood, t = w.make('tourniquet'); w.stow(p, t); use(w, t, 1); const c = p.blood; run(w, 10); assert.ok(p.blood >= c && c > b - 2); p.tie = 0.5; run(w, 5); assert.ok(p.blood < c && p.bleeding === 2);
});
test('кожна медична річ на щось впливає і трапляється в луті', () => {
  const found = new Set(Object.values(LOOT_TABLES).flat().map((r) => r[0])), made = new Set(Object.values(RECIPES).map((r) => r.out?.[0]));
  for (const [id, d] of Object.entries(ITEMS)) if (['medical', 'mag'].includes(d.kind)) assert.ok(found.has(id) || made.has(id), `${id} ніде взяти`);
  for (const I of Object.values(ILLS)) if (I.cure) assert.ok(Object.values(ITEMS).some((d) => d.med?.[I.cure]), I.name);
});

test('U розряджає будь-яку зброю по одному набою, нічого не губиться', () => {
  for (const [id, d] of Object.entries(ITEMS)) if (d.kind === 'weapon' && d.mag) {
    const [w, p] = roomy(), n = Math.min(d.mag, 5), g = arm(w, p, id, n), total = () => g.ammo + (d.load === 'mag' ? [...allItems(p)].filter((i) => ITEMS[i.item].cap).reduce((s, i) => s + i.ammo, 0) : 0) + has(p, d.ammo);
    w.action('p', { type: 'unload' }); assert.equal(p.action?.type, 'rounds', id); for (let i = 0; i < 9 * 60; i++) { w.step(); assert.equal(total(), n, id); } assert.equal(g.ammo, 0, id); assert.equal(has(p, d.ammo), n, id); assert.equal(p.held, g.uid, `${id}: зброя знову в руках`); if (d.load === 'mag') assert.ok(g.att.mag, id);
  }
});
test('рушниця, гвинтівка й револьвер заряджаються по одному, пострілом можна перервати', () => {
  for (const id of ['shotgun', 'pump', 'rifle', 'hawk', 'sawnoff', 'win1200']) { const [w, p] = roomy(), d = ITEMS[id], g = arm(w, p, id, 0); w.stow(p, w.make(d.ammo, 20)); w.action('p', { type: 'reload' }); let last = 0; for (let i = 0; i < 300; i++) { w.step(); assert.ok(g.ammo - last < 2, id); last = g.ammo; } assert.equal(g.ammo, d.mag, id); assert.equal(has(p, d.ammo), 20 - d.mag, id); assert.equal(p.action, null); }
  const [w, p] = roomy(), g = arm(w, p, 'pump', 0); w.stow(p, w.make('ammo12', 6)); w.action('p', { type: 'reload' }); run(w, 1.6); const n = g.ammo; assert.ok(n > 0 && n < 6); w.setInput('p', { fire: true }); w.step(); assert.equal(p.action, null); w.setInput('p', {}); run(w, 0.5); w.setInput('p', { fire: true }); w.step(); assert.equal(g.ammo, n - 1);
});
test('один набій: додати, вийняти, відділити', () => {
  const [w, p] = roomy(), m = w.make('magak', 1, { ammo: 4 }), a = w.make('ammo545', 10); w.stow(p, m); w.stow(p, a);
  w.action('p', { type: 'fill', uid: m.uid, n: 1 }); run(w, 3); assert.equal(m.ammo, 5); w.action('p', { type: 'unload', uid: m.uid, n: 1 }); run(w, 3); assert.equal(m.ammo, 4); assert.equal(has(p, 'ammo545'), 10);
  w.action('p', { type: 'split', uid: a.uid, n: 1 }); assert.deepEqual([...allItems(p)].filter((i) => i.item === 'ammo545').map((i) => i.count).sort((x, y) => x - y), [1, 9]);
});

const corpse = (w, p, kind = 'walker', dx = 1) => { const z = makeZombie(w, p.x + dx, p.z, kind); w.zombies = [z]; w.hurtZombie(z, 9999, p, 0, 0); run(w, 1); return z; };
test('річ із землі: у сумку або одразу в руки', () => {
  const [w, p] = roomy(); const a = w.make('apple', 1), b = w.make('stew', 1); w.placeLoot(a, p.x + 0.5, p.y, p.z); w.placeLoot(b, p.x + 0.6, p.y, p.z);
  w.action('p', { type: 'take', uid: a.uid }); assert.equal(p.gear.carry, null); assert.ok(has(p, 'apple')); w.action('p', { type: 'put', uid: b.uid, to: { kind: 'gear', slot: 'carry' } }); assert.equal(p.gear.carry, b); assert.equal(w.loot.size, 0);
});
test('тіло зомбі: обшук, рюкзак зі вмістом, забрати все', () => {
  const [w, p] = roomy(); p.gear.back = null; const z = makeZombie(w, p.x + 1, p.z); z.job = 'soldier'; z.att = { back: w.make('milpack'), head: w.make('helmet') }; w.zombies = [z]; assert.equal(w.nearbyBodies(p).length, 0); w.hurtZombie(z, 9999, p, 0, 0); run(w, 1);
  assert.deepEqual(w.nearbyBodies(p), [z]); z.cargo = []; const k = w.make('cola'); Object.assign(k, { cx: 0, cy: 0, cr: 0 }); z.cargo.push(k); const inBag = z.att.back.cargo.length;
  w.action('p', { type: 'take', uid: k.uid }); assert.equal(has(p, 'cola'), 1); assert.equal(z.cargo.length, 0); w.action('p', { type: 'put', uid: k.uid, to: { kind: 'cargo', owner: z.uid, x: 2, y: 1, r: 0 } }); assert.equal(z.cargo.length, 1); assert.equal(has(p, 'cola'), 0);
  w.action('p', { type: 'put', uid: k.uid, to: { kind: 'att', owner: z.uid, slot: 'head' } }); const pack = z.att.back; w.action('p', { type: 'loot', uid: z.uid }); assert.equal(p.gear.back, pack); assert.ok(pack.cargo.length >= inBag); assert.equal(p.gear.head.item, 'helmet'); assert.equal(has(p, 'cola'), 1); assert.equal(z.cargo.length, 0); assert.equal(p.gear.carry, null);
  const v = JSON.parse(JSON.stringify(w.save())); assert.ok(new World({ map, seed: 5 }).load(v));
});
test('кишені заповнені речами, що влізли', () => {
  const [w, p] = roomy(); let n = 0; for (let i = 0; i < 300; i++) { const z = rollZombie(w, p.x, p.z, ['military', 'city', 'lab', 'farm', null][i % 5]); fillBody(w, z); n += z.cargo.length; assert.ok(KINDS[z.kind] && JOBS[z.job]); for (const o of [z, ...Object.values(z.att).filter((a) => a?.cargo)]) { const [W, H] = cargoSize(o); for (const c of o.cargo) { const [a, b] = sizeOf(c); assert.ok(c.cx + a <= W && c.cy + b <= H); } } if (z.clothed) assert.ok(ITEMS[z.att.body.item].hp && z.att.legs); }
  assert.ok(n > 200 && n < 700, `${n}`);
});
test('звіра ріжуть на частини, органи й кістки', () => {
  const [w, p] = roomy(); arm(w, p, 'knife'); const d = makeAnimal(w, 'deer', p.x + 1.2, p.z); w.animals = [d]; hurtAnimal(w, d, 999, p, 0, 0); w.action('p', { type: 'butcher', id: d.id }); run(w, 9); assert.equal(w.animals.length, 0);
  const got = (i) => has(p, i) + [...w.loot.values()].reduce((s, l) => s + (l.it.item === i ? l.it.count : 0), 0); for (const [i, n] of Object.entries(SPECIES.deer.give)) assert.equal(got(i), n, i);
  w.stow(p, w.make('haunch')); const m = has(p, 'rawmeat'); w.action('p', { type: 'craft', id: 'cutham' }); run(w, 4); assert.ok(got('rawmeat') >= m + 3);
  for (const S of Object.values(SPECIES)) for (const i in S.give) assert.ok(ITEMS[i], i);
});
test('зомбі ріжуть: гниле м\'ясо, речі з тіла лишаються, без рукавиць брудно', () => {
  const [w, p] = roomy(), z = corpse(w, p); z.att = { head: w.make('cap') }; w.action('p', { type: 'butcher', id: z.id }); assert.equal(p.action, null, 'без ножа ніяк'); arm(w, p, 'knife'); w.action('p', { type: 'butcher', id: z.id }); run(w, 6);
  assert.equal(w.zombies.length, 0); assert.equal(has(p, 'rotmeat'), 3); assert.ok([...w.loot.values()].some((l) => l.it.item === 'cap')); assert.ok(p.germs > 20); const it = [...allItems(p)].find((i) => i.item === 'rotmeat'); w.action('p', { type: 'use', uid: it.uid }); run(w, 3); assert.ok(p.ills.cholera);
});
test('види зомбі: здоровань міцний, повзун низько, шолом рятує, крикун кличе', () => {
  const [w, p] = roomy(); const hit = (kind, head, att = {}) => { const z = makeZombie(w, p.x + 3, p.z, kind); z.att = att; const h = z.hp; w.hurtZombie(z, 40, p, 0, 0, false, head); return h - z.hp; };
  assert.equal(hit('walker', true), 40); assert.ok(hit('walker', true, { head: w.make('helmet') }) < 30); assert.ok(hit('walker', false, { vest: w.make('platevest') }) < 30); assert.ok(KINDS.brute.hp > 300);
  const c = makeZombie(w, p.x + 6, p.z, 'crawler'); c.yaw = Math.PI / 2; w.zombies = [c]; const def = { damage: 10, range: 40 }, eye = p.y + 1.65; let h = w.trace(p, p.x, eye, p.z, 1, 0, 0, def); assert.equal(h.kind === 'flesh', false, 'над повзуном'); const dy = c.y + 0.25 - eye, l = Math.hypot(6, dy); h = w.trace(p, p.x, eye, p.z, 6 / l, dy / l, 0, def); assert.equal(h.kind, 'flesh');
  const s = makeZombie(w, p.x + 12, p.z, 'screamer'), far = makeZombie(w, p.x + 45, p.z); far.yaw = -Math.PI / 2; far.timer = 99; s.state = 'chase'; s.target = 'p'; w.zombies = [s, far]; run(w, 0.5); assert.equal(far.state, 'search');
});
test('ведмідь і пси нападають, лось лише зблизька', () => {
  for (const [ty, d, hits] of [['bear', 12, true], ['dog', 9, true], ['moose', 3.5, true]]) { const [w, p] = roomy(); const a = makeAnimal(w, ty, p.x + d, p.z); a.yaw = Math.PI / 2; a.timer = 99; w.animals = [a]; for (let i = 0; i < 480 && p.hp > 99; i++) w.step(); assert.equal(p.hp < 99, hits, ty); }
});
test('убиті звірі й зомбі вертаються через пів години, збереження це пам\'ятає', () => {
  const w = new World({ map, seed: 8 }), p = w.addPlayer('p'); assert.equal(w.zombies.length, ZOMBIE.count); assert.ok(w.zombies.filter((z) => z.pack).length >= 8, 'орди'); const foxes = () => w.animals.filter((a) => a.type === 'fox' && a.state !== 'dead').length, n = foxes(); assert.ok(n > 0);
  hurtAnimal(w, w.animals.find((a) => a.type === 'fox'), 999, p, 0, 0); w.hurtZombie(w.zombies[0], 9999, p, 0, 0); const s = JSON.parse(JSON.stringify(w.save())), q = new World({ map, seed: 8 }); assert.ok(q.load(s)); assert.equal(q.animals.filter((a) => a.type === 'fox').length, n - 1); assert.ok(q.zombies.length < ZOMBIE.count);
  const wait = (t) => { for (const a of w.animalRespawns) a.t -= t; w.respawns = w.respawns.map((x) => x - t); w.step(); }; const alive = () => w.zombies.filter((z) => z.state !== 'dead').length; wait(ANIMALS.respawn - 60); assert.equal(foxes(), n - 1); assert.equal(alive(), ZOMBIE.count - 1); wait(61); assert.equal(foxes(), n); assert.equal(alive(), ZOMBIE.count);
});

// ---------- спорядження, табір, догляд за зброєю ----------
const camp = () => { const [w, p] = fresh(); w.zombies = []; w.loot.clear(); tele(w, p, ...field); w.weather = { rain: 0, to: 0, next: 1e9 }; const f = makeFire(w, p.x + 1.4, p.y, p.z, 500); w.fires = [f]; p.gear.back = w.make('milpack'); return [w, p, f]; };
test('підсумки на розгрузці тримають лише своє, рація говорить, коли її носять', () => {
  const [w, p] = camp(); const v = (p.gear.vest = w.make('chestrig')), put = (it, slot) => { p.gear.carry = it; w.action('p', { type: 'put', uid: it.uid, to: { kind: 'att', owner: v.uid, slot } }); };
  const a = w.make('magpouch'), r = w.make('radio'); put(a, 'pouch1'); assert.equal(v.att.pouch1, a); put(r, 'clip'); assert.equal(v.att.clip, r); assert.ok(containersOf(p).includes(a));
  const m = w.make('magak'), b = w.make('bandage'); w.stow(p, m); assert.ok(a.cargo.includes(m), 'магазин лягає в підсумок'); p.gear.carry = b; w.action('p', { type: 'put', uid: b.uid, to: { kind: 'cargo', owner: a.uid, x: 1, y: 0, r: 0 } }); assert.ok(!a.cargo.includes(b));
  w.events = []; const say = w.emit; const heard = []; w.emit = (e) => { if (e.type === 'radio') heard.push(e.text); say.call(w, e); }; run(w, 5); assert.equal(heard.length, 0, 'вимкнена мовчить'); w.action('p', { type: 'use', uid: r.uid }); w.action('p', { type: 'gadget', uid: r.uid, do: 'ch', n: 1 }); run(w, 5); assert.ok(heard.length === 1 && heard[0].length > 10, `${heard}`); assert.ok(broadcast(w, p));
  const data = JSON.parse(JSON.stringify(w.save())), w2 = new World({ map, seed: 9 }); assert.ok(w2.load(data)); const q = w2.players.get('p'); assert.equal(q.gear.vest.att.pouch1.cargo[0].item, 'magak'); assert.equal(q.gear.vest.att.clip.item, 'radio'); assert.equal(w2.fires.length, 1);
});
test('перевірка магазина каже приблизно, а не число', () => {
  const [w, p] = camp(); const said = [], emit = w.emit; w.emit = (e) => { said.push(JSON.stringify(e)); emit.call(w, e); }; const g = arm(w, p, 'ak', 14); w.action('p', { type: 'check' }); assert.equal(p.action?.type, 'check'); run(w, 2.4); assert.equal(p.action, null); assert.equal(g.ammo, 14);
  assert.ok(!said.some((t) => t.includes('"say"') && /14/.test(t))); g.att.mag = null; w.action('p', { type: 'check' }); assert.equal(p.action, null);
});
test('саморобний глушник тихий, але прогорає; лезо тупиться й точиться', () => {
  const [w, p] = camp(); const g = arm(w, p, 'pistol', 8); g.att.muzzle = w.make('bottlesil'); const n = ITEMS.bottlesil.life; for (let i = 0; i < n * 3 && g.att.muzzle; i++) { g.ammo = 8; g.jam = false; g.cond = 100; w.setInput('p', { fire: i % 2 === 0 }); run(w, 0.25); } assert.equal(g.att.muzzle ?? null, null);
  w.setInput('p', {}); const k = w.make('knife', 1, { cond: 50 }); p.gear.melee = k; w.action('p', { type: 'use', uid: k.uid }); const t = w.make('whetstone'); w.stow(p, t); w.action('p', { type: 'use', uid: t.uid }); run(w, 4); assert.equal(k.cond, 85);
  p.held = g.uid; g.cond = 10; const kit = w.make('gunkit'); w.stow(p, kit); run(w, 0.6); w.action('p', { type: 'use', uid: kit.uid }); run(w, 9); assert.equal(g.cond, 100);
});
test('кущ дає палиці, доки не обламаний; палиця стає дровами', () => {
  const [w, p] = camp(); w.fires = []; const o = Object.values(map.breakables).filter((b) => b.kind === 'bush' && map.terrain.height(b.x, b.z) > 3)[5]; tele(w, p, o.x + 1.2, o.z); w.setInput('p', { yaw: Math.PI / 2, pitch: -0.7 }); w.step();
  for (let i = 0; i < 5; i++) { w.finishForage(p, o.id ?? Object.keys(map.breakables).find((k) => map.breakables[k] === o)); } assert.equal(has(p, 'stick') + [...w.loot.values()].filter((l) => l.it.item === 'stick').reduce((a, l) => a + l.it.count, 0), 3);
  const id = Object.keys(RECIPES).find((k) => RECIPES[k].need.stick && RECIPES[k].out?.[0] === 'wood'); assert.ok(id); w.action('p', { type: 'craft', id }); run(w, 4); assert.ok(has(p, 'wood') >= 1);
});
test('вогнище: рівні з каміння, решта модулями; казан кип\'ятить воду й варить юшку', () => {
  const [w, p, f] = camp(); w.stow(p, w.make('stone', 6)); w.stow(p, w.make('stone', 6)); w.stow(p, w.make('stone', 6)); const up = () => { w.action('p', { type: 'fire', uid: f.uid, do: 'up' }); run(w, 10); };
  up(); assert.equal(f.level, 2); up(); assert.equal(f.level, 3); assert.equal(has(p, 'stone'), 0); up(); assert.equal(f.level, 3, 'вище нема куди'); assert.ok(fireSlots(f).includes('pot2') && !fireSlots(f).includes('fgrate'));
  const hang = (it, slot) => { p.gear.carry = it; w.action('p', { type: 'put', uid: it.uid, to: { kind: 'att', owner: f.uid, slot } }); return f.att[slot] === it; };
  assert.ok(!hang(w.make('rawmeat'), 'spit1'), 'без рожна нема на що'); assert.ok(hang(w.make('spit'), 'fover')); assert.ok(!hang(w.make('grill'), 'fover'), 'решітка стоїть в іншому місці'); assert.ok(hang(w.make('rack'), 'fside1'));
  const c = w.make('pot', 1, { water: 3, dirty: true }), m = w.make('rawmeat'), d = w.make('hide'); assert.ok(hang(c, 'pot2')); assert.ok(hang(m, 'spit1')); assert.ok(hang(d, 'dry1')); c.cargo.push(Object.assign(w.make('rawmeat'), { cx: 0, cy: 0, cr: 0 })); f.fuel = 900;
  run(w, 17); assert.equal(m.item, 'meat'); assert.equal(c.dirty, false); run(w, 10); assert.ok(c.soup, 'юшка'); p.food = 10; const left = c.soup.left; sip(w, p, c); assert.ok(p.food > 30 && (c.soup?.left ?? 0) === left - 1); run(w, 25); assert.equal(d.item, 'tanned');
  p.gear.carry = null; w.action('p', { type: 'take', uid: f.att.fover.uid }); run(w, 0.1); assert.equal(f.att.spit1, null); assert.ok([...w.loot.values()].some((l) => l.it === m), 'м\'ясо зі знятого рожна лягає поруч'); w.action('p', { type: 'fire', uid: f.uid, do: 'out' }); assert.ok(f.fuel <= 0);
});
test('вогнище зі старого збереження: моди стають рівнем і модулями', () => {
  const [w, p, f] = camp(); delete f.level; f.up = { ring: true, stove: true, spit: true, roof: true, log: true }; f.att = { pot: w.make('pot'), pot2: w.make('tinpot'), spit1: w.make('meat') }; const d = JSON.parse(JSON.stringify(w.save())); d.v = 6;
  const w2 = new World({ map, seed: 9 }); assert.ok(w2.load(d)); const q = w2.fires[0]; assert.equal(q.level, 3); assert.deepEqual([q.att.fover.item, q.att.froof.item, q.att.fside1.item, q.att.pot2.item, q.att.pot3.item, q.att.spit1.item], ['spit', 'canopy', 'logseat', 'pot', 'tinpot', 'meat']); run(w2, 1);
});
test('рація: вмикач, канали, частоти, пошук, станції', () => {
  const [w, p] = camp(), r = w.make('radio'); p.gear.carry = r; const heard = [], emit = w.emit; w.emit = (e) => { if (e.type === 'radio') heard.push(e); emit.call(w, e); }; const turn = (what, n) => w.action('p', { type: 'gadget', uid: r.uid, do: what, n });
  turn('power'); assert.ok(r.on); assert.equal(freqOf(r), TALK, 'перший канал для розмов'); run(w, 4); assert.equal(heard.length, 0); turn('ch', 1); assert.equal(freqOf(r), STATIONS.weather.f); run(w, 4); assert.equal(heard[0].id, 'weather'); turn('ch', 1); assert.equal(r.ch, 2); run(w, 4); assert.equal(heard[1].id, 'army');
  turn('freq', 4); assert.equal(freqOf(r), STATIONS.army.f + 4); heard.length = 0; run(w, 8); assert.equal(heard.length, 0, 'між станціями лише шум'); turn('scan', 1); assert.equal(freqOf(r), STATIONS.stalkers.f); turn('ch', -1); assert.equal(freqOf(r), STATIONS.weather.f, 'канал пам\'ятає свою частоту'); turn('ch', -2); assert.equal(r.ch, 7);
  turn('set', 1523.75); assert.equal(freqOf(r), 1523.75); assert.equal(mhz(freqOf(r)), '152,375'); turn('set', 99); turn('set', '1500'); turn('set', NaN); assert.equal(freqOf(r), 1523.75); assert.equal(dial('152,375'), 1523.75); assert.equal(dial(' 144.3 '), 1443); for (const t of ['', 'abc', '99', '200', '14 4']) assert.equal(dial(t), null, t); turn('freq', -9999); assert.ok(freqOf(r) >= RADIO.min); turn('freq', NaN); turn('нічого'); assert.ok(p.log.length >= 2); turn('power'); run(w, 0.2); assert.equal(p.air, null); assert.ok(signal(w, p, STATIONS.army.f + 1).k < signal(w, p, STATIONS.army.f).k); for (const id of Object.keys(STATIONS)) assert.ok(broadcast(w, p, id).length > 3, id);
});
test('дрібні речі: будильник дзвонить, фальшфеєр горить на землі, запальничка замість сірників, лампу доливають', () => {
  const [w, p] = camp(); w.fires = []; const a = w.make('alarm'), rings = [], emit = w.emit; w.emit = (e) => { if (e.type === 'ring') rings.push(e); emit.call(w, e); }; p.gear.carry = a; w.action('p', { type: 'gadget', uid: a.uid, do: 'set', n: 15 }); run(w, 14); assert.equal(rings.length, 0); w.action('p', { type: 'throw' }); assert.equal(p.gear.carry, null); run(w, 3); assert.ok(rings.length >= 1); assert.ok(Math.hypot(rings[0].x - p.x, rings[0].z - p.z) > 4, 'дзвонить там, куди кинули');
  const f = w.make('flare'); w.stow(p, f); w.action('p', { type: 'use', uid: f.uid }); assert.ok(f.lit); w.action('p', { type: 'throw' }); run(w, 5); assert.ok(w.glow.some((l) => l.it === f)); run(w, GADGET.flare); assert.ok(!w.loot.has(f.uid), 'догорів');
  takeItem(p, 'matches', 99); const z = w.make('lighter'), t = w.make('torch'); w.stow(p, z); w.stow(p, t); w.action('p', { type: 'use', uid: t.uid }); assert.ok(t.lit); assert.equal(z.left, ITEMS.lighter.sparks - 1); w.action('p', { type: 'use', uid: t.uid }); assert.ok(!t.lit);
  const L = w.make('lamp'); L.left = 0; p.gear.carry = L; w.stow(p, w.make('fat', 2)); w.action('p', { type: 'use', uid: L.uid }); assert.ok(!L.lit); w.action('p', { type: 'gadget', uid: L.uid, do: 'refuel' }); w.action('p', { type: 'use', uid: L.uid }); assert.ok(L.lit);
});
test('режими вогню: черга, одиночні, по три', () => {
  const [w, p] = camp(); const g = arm(w, p, 'ak', 30), hold = (t) => { const n = g.ammo; w.setInput('p', { fire: true }); run(w, t); w.setInput('p', {}); run(w, 0.4); return n - g.ammo; }; g.cond = 100; assert.ok(hold(0.6) > 3); w.action('p', { type: 'mode' }); assert.equal(hold(0.6), 1);
  const m = arm(w, p, 'mp5', 30); run(w, 0.5); w.action('p', { type: 'gadget', uid: m.uid, do: 'mode', n: ITEMS.mp5.modes.indexOf('burst') }); const n = m.ammo; w.setInput('p', { fire: true }); w.step(); w.setInput('p', {}); run(w, 0.6); assert.equal(n - m.ammo, 3);
});
test('рецепти: усе існує, має розділ, і кожен матеріал десь береться', () => {
  const found = new Set([...Object.values(LOOT_TABLES).flat().map((r) => r[0]), ...Object.values(SPECIES).flatMap((s) => Object.keys(s.give)), 'bone', 'fat', 'stick', 'stone', 'wood', 'tin', 'bottle', 'feather', 'antler', 'guts', 'hide', 'haunch', 'jerky', 'rotmeat', ...Object.values(TROPHY), ...Object.keys(FISH), ...Object.keys(CROPS), ...Object.keys(HARVEST), ...ORCHARD.map((k) => FORAGE[k].item)]), made = new Set(Object.values(RECIPES).map((R) => R.out?.[0])); for (const l of [found, made]) for (const i of [...l]) if (i) for (const k of ['cooked', 'dried']) if (ITEMS[i][k]) l.add(ITEMS[i][k]);
  for (const [id, R] of Object.entries(RECIPES)) { assert.ok(CATS[R.cat], `${id}: розділ`); assert.ok(R.time > 0 && R.about && R.name, id); if (R.out) assert.ok(ITEMS[R.out[0]] && R.out[1] <= (ITEMS[R.out[0]].stack ?? 1), `${id}: ${R.out}`); for (const t of [R.tool, R.with]) if (t) assert.ok(['axe', 'dig', 'screw', 'saw'].includes(t) || ITEMS[t], `${id}: ${t}`); for (const i of Object.keys(R.need)) assert.ok(ITEMS[i] && (found.has(i) || made.has(i)), `${id}: ${i} ніде взяти`); }
  assert.ok(Object.keys(RECIPES).length > 120); for (const c of Object.keys(CATS)) assert.ok(Object.values(RECIPES).some((R) => R.cat === c), c);
});
test('мапа й компас: старе збереження отримує обидва, новий гравець шукає або має свої', () => {
  const [w, p] = fresh(); w.fires = []; const data = JSON.parse(JSON.stringify(w.save())); data.v = 5; delete data.picked; const w2 = new World({ map, seed: 9 }); assert.ok(w2.load(data)); const q = w2.players.get('p'); const all = (i) => has(q, i) + [...w2.loot.values()].filter((l) => l.it.item === i).length; assert.ok(all('map') >= 1 && all('compass') >= 1);
  for (const i of ['map', 'compass', 'radio', 'magpouch', 'gunoil', 'pot', 'canteen']) assert.ok(Object.values(LOOT_TABLES).flat().some((r) => r[0] === i), `${i} ніде знайти`);
});

// ---------- одяг, спорядження, модулі ----------
const put = (w, p, id, cond = 100) => { const it = w.make(id, 1, { cond }); p.gear[ITEMS[id].slots[0]] = it; return it; };
const strip = (p) => { for (const s of ['head', 'face', 'under', 'body', 'vest', 'hands', 'legs', 'feet', 'back']) p.gear[s] = null; };
const plug = (w, o, slot, id, cond = 100) => (o.att[slot] = w.make(id, 1, { cond }));

test('одяг: усе має вигляд, міцність, місце й десь трапляється', () => {
  const found = new Set(Object.values(LOOT_TABLES).flat().map((r) => r[0])), made = new Set(Object.values(RECIPES).flatMap((R) => Object.keys(R.give ?? {}).concat(R.item ?? [], R.out ?? [])));
  for (const [id, d] of Object.entries(WEARABLES)) {
    assert.ok(WEAR[id] || RIGID[id] || GLOVES[id] || PACKS[id], `нема вигляду: ${id}`); assert.ok(d.hp > 0 && d.tier >= 0 && d.tier <= 3 && d.size, id); assert.ok(found.has(id) || made.has(id) || JSON.stringify(RECIPES).includes(`"${id}"`), `ніде не взяти: ${id}`);
  }
  for (const id of [...Object.keys(MODULES), 'sewkit', 'armorkit']) { assert.ok(GEAR_MODELS[id], `нема моделі: ${id}`); assert.ok(found.has(id), `ніде не взяти: ${id}`); }
  for (const s of ['head', 'face', 'under', 'body', 'vest', 'hands', 'legs', 'feet', 'back']) assert.ok(Object.values(WEARABLES).filter((d) => d.slots[0] === s).length >= 6, `мало вибору: ${s}`);
});
test('модулі: кращий рівень має більше гнізд, і до кожного гнізда щось підходить', () => {
  for (const s of ['head', 'body', 'vest', 'legs', 'back']) { const n = [0, 1, 2, 3].map((t) => { const l = Object.values(WEARABLES).filter((d) => d.slots[0] === s && d.tier === t); return l.length ? l.reduce((q, d) => q + (d.att?.length ?? 0), 0) / l.length : null; }).filter((v) => v !== null); for (let i = 1; i < n.length; i++) assert.ok(n[i] > n[i - 1], `${s}: ${n}`); }
  const ids = Object.keys(ITEMS); for (const [id, d] of Object.entries(WEARABLES)) for (const s of d.att ?? []) assert.ok(ids.some((i) => fitsAtt({ item: id }, s, { item: i })), `${id}: ${s}`);
});
test('модулі на одязі: перетягнути в гніздо, причепити з меню, чуже місце не бере', () => {
  const [w, p] = fresh(); strip(p); const h = put(w, p, 'opscore'); put(w, p, 'jacket'); put(w, p, 'milpack'); const lamp = w.make('headlamp'), soles = w.make('knifesheath'); w.stow(p, lamp); w.stow(p, soles);
  w.action('p', { type: 'put', uid: soles.uid, to: { kind: 'att', owner: h.uid, slot: 'lamp' } }); assert.ok(!h.att.lamp); w.action('p', { type: 'put', uid: lamp.uid, to: { kind: 'att', owner: h.uid, slot: 'lamp' } }); assert.equal(h.att.lamp, lamp); assert.ok(wornStats(p).light);
  const b = put(w, p, 'boots'); w.action('p', { type: 'use', uid: soles.uid }); assert.ok(Object.values(b.att).includes(soles));
});
test('захист: удар псує річ, плита бере більшу частину, розбите не захищає', () => {
  const [w, p] = fresh(); strip(p); const v = put(w, p, 'platevest'), bare1 = w.armorOf(p), plate = plug(w, v, 'plate1', 'ceramic'); assert.ok(w.armorOf(p) > bare1 + 0.05);
  batter(v, 40); assert.ok(plate.cond < 100 && v.cond < 100 && 100 - plate.cond > 100 - v.cond); const names = batter(v, 5000); assert.ok(names.length >= 1); assert.equal(plate.cond, 0); batter(v, 5000); batter(v, 5000); assert.equal(v.cond, 0); assert.equal(w.armorOf(p), 0);
  const armor = (id) => ITEMS[id].armor ?? 0; assert.ok(armor('altyn') > armor('helmet') && armor('helmet') > armor('cap') && armor('assaultvest') > armor('platevest'));
});
test('ремонт: голка для тканини, ремкомплект для броні, без вибору лагодить найгірше', () => {
  const [w, p] = fresh(); strip(p); const j = put(w, p, 'jacket', 20), v = put(w, p, 'platevest', 30); put(w, p, 'milpack'); put(w, p, 'jeans', 70); const sew = w.make('sewkit'), kit = w.make('armorkit'); w.stow(p, sew); w.stow(p, kit);
  run(w, 0.6); w.action('p', { type: 'use', uid: sew.uid, target: v.uid }); run(w, 5); assert.ok(v.cond <= 30); w.action('p', { type: 'use', uid: sew.uid }); run(w, 5); assert.ok(j.cond > 50, `${j.cond}`); w.action('p', { type: 'use', uid: kit.uid, target: v.uid }); run(w, 8); assert.ok(v.cond > 70, `${v.cond}`);
});
test('одяг: дощ, маскування, протигаз, нічне бачення', () => {
  const [w, p] = fresh(); strip(p); const s0 = wornStats(p); put(w, p, 'raincoat'); assert.ok(wornStats(p).dry > s0.dry + 0.2); put(w, p, 'ghillie'); assert.ok(wornStats(p).hide < 0.9); const g = put(w, p, 'gasmask'), a0 = wornStats(p).air; plug(w, g, 'filter', 'filter'); assert.ok(wornStats(p).air > a0);
  w.action('p', { type: 'nv' }); assert.ok(!p.nv); const h = put(w, p, 'opscore'); plug(w, h, 'nv', 'nvg'); w.action('p', { type: 'nv' }); assert.ok(p.nv); h.att.nv = null; run(w, 0.3); assert.ok(!p.nv);
});
test('одяг зі старого збереження отримує стан і гнізда', () => {
  const [w, p] = fresh(); put(w, p, 'helmet'); const old = JSON.stringify(w.save(), function (k, v) { if (v?.item === 'helmet') { const { cond, att, ...rest } = v; return rest; } return v; }), w2 = new World({ map, seed: 9 }); assert.ok(!old.includes('"helmet","cond'));
  assert.ok(w2.load(JSON.parse(old))); const o = w2.players.get('p').gear.head; assert.equal(o.item, 'helmet'); assert.ok(o.cond > 0 && o.cond <= 100); assert.ok(o.att && 'cover' in ITEMS.helmet.att.reduce((q, s) => ({ ...q, [s]: 1 }), {}));
});

// ---------- старт і чит-меню ----------
test('на старті мапа й компас лежать у кишенях', () => { const w = new World({ map, seed: 11 }), p = w.addPlayer('p'); assert.equal(has(p, 'map'), 1); assert.equal(has(p, 'compass'), 1); assert.equal(p.gear.carry, null); });
test('чит-меню: без дозволу нічого не робить', () => { const [w, p] = fresh(); w.action('p', { type: 'cheat', do: 'set', key: 'god', on: true }); w.action('p', { type: 'cheat', do: 'give', item: 'svd' }); assert.ok(!p.cheat && !has(p, 'svd')); });
test('чит-меню: безсмертя, набої, невидимість, запаси', () => {
  const [w, p] = fresh(); w.cheats = true; const on = (key, v = true) => w.action('p', { type: 'cheat', do: 'set', key, on: v });
  on('god'); w.hurt(p, 500, 'fall'); assert.ok(p.alive && p.hp === 100); on('calm'); p.food = 0; run(w, 0.2); assert.ok(p.food > 95);
  const g = arm(w, p, 'pistol', 3); on('ammo'); p.input.fire = true; run(w, 0.05); assert.equal(g.ammo, 3); p.input.fire = false;
  w.zombies = [makeZombie(w, p.x + 4, p.z)]; on('ghost'); run(w, 6); assert.notEqual(w.zombies[0].state, 'chase'); on('god', false); w.hurt(p, 30, 'fall'); assert.ok(p.hp < 80);
});
test('чит-меню: видати, набори, створити, час, погода, перенести, політ', () => {
  const [w, p] = fresh(); w.cheats = true; w.zombies = []; const c = (a) => w.action('p', { type: 'cheat', ...a });
  c({ do: 'give', item: 'svd' }); assert.ok([...allItems(p)].some((i) => i.item === 'svd') || [...w.loot.values()].some((l) => l.it.item === 'svd'));
  for (const [id, K] of Object.entries(KITS)) { for (const [i] of K.items) assert.ok(ITEMS[i], `${id}: ${i}`); for (const i of [...K.wear ?? [], ...K.mods ?? []]) assert.ok(ITEMS[i], `${id}: ${i}`); c({ do: 'kit', id }); } assert.equal(p.gear.head.item, 'opscore'); assert.ok(ITEMS[p.gear.head.att.nv.item].nv);
  c({ do: 'zombie', kind: 'brute', n: 3 }); assert.equal(w.zombies.filter((z) => z.kind === 'brute').length, 3); c({ do: 'clear' }); assert.equal(w.zombies.length, 0); c({ do: 'animal', kind: 'bear' }); assert.ok(w.animals.some((a) => a.type === 'bear'));
  const n = w.vehicles.length; c({ do: 'car', kind: 'lanos' }); assert.equal(w.vehicles.length, n + 1); const t = w.time; c({ do: 'time', h: 2 }); assert.ok(w.time > t && Math.abs(w.hour - 2) < 0.01); c({ do: 'rain', v: 1 }); assert.equal(w.weather.rain, 1);
  c({ do: 'go', x: village.x, z: village.z }); assert.ok(Math.hypot(p.x - village.x, p.z - village.z) < 60); c({ do: 'set', key: 'fly', on: true }); p.input.jump = true; run(w, 1); p.input.jump = false; assert.ok(p.y > map.terrain.height(p.x, p.z) + 8); c({ do: 'set', key: 'fly', on: false }); run(w, 4); assert.ok(p.alive && p.hp > 99);
  p.hp = 20; p.bleeding = 2; c({ do: 'heal' }); assert.ok(p.hp === 100 && !p.bleeding); for (const id in ITEMS) c({ do: 'give', item: id, n: 2 }); run(w, 0.5); assert.ok(p.alive);
});
test('окреме вікно: читає шлях браузера з реєстру', () => {
  assert.equal(exeOf('    (Default)    REG_SZ    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --single-argument %1'), 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
  assert.ok(appable('C:\\X\\msedge.exe') && !appable('C:\\X\\firefox.exe') && !appable(null)); assert.equal(exeOf(''), null);
});

// ---------- верстаки ----------
test('верстак стоїть щитом до стіни й не затуляє вікна', () => {
  const l = map.buildings.flatMap((b) => b.props).filter((p) => p.type === 'workbench'); assert.ok(l.length >= 3, `верстаків ${l.length}`);
  for (const p of l) { // щит з інструментами на локальному −z
    const a = p.rot, bx = -Math.sin(a), bz = -Math.cos(a), y = p.y + 1.4, back = map.col.raycast(p.x, y, p.z, bx, 0, bz, 0.9), front = map.col.raycast(p.x, y, p.z, -bx, 0, -bz, 0.9);
    assert.ok(back && back.kind !== 'ground', `позаду верстака нема стіни: ${p.x}, ${p.z}`); assert.ok(!front, `перед верстаком стіна: ${p.x}, ${p.z}`);
  }
});

// ---------- зручності інвентарю ----------
test('скласти сумку, перекласти одним рухом, забрати все поруч', () => {
  const [w, p] = fresh(); bare(w, p); w.loot.clear(); p.gear.back = w.make('backpack'); p.gear.body = w.make('jacket'); const bag = p.gear.back;
  const put = (id, cx, cy) => { const it = Object.assign(w.make(id), { cx, cy }); bag.cargo.push(it); return it; }; const a = put('bandage', 0, 5), b = put('axe', 1, 2), n = bag.cargo.length;
  w.action('p', { type: 'sort', uid: bag.uid }); assert.equal(bag.cargo.length, n); const cells = new Set(); for (const it of bag.cargo) { const [sw, sh] = it.cr ? [...ITEMS[it.item].size].reverse() : ITEMS[it.item].size; for (let x = 0; x < sw; x++) for (let y = 0; y < sh; y++) { const k = `${it.cx + x}:${it.cy + y}`; assert.ok(!cells.has(k), 'речі не накладаються'); cells.add(k); assert.ok(it.cx + x < 7 && it.cy + y < 6); } } assert.ok(b.cy === 0, 'велике нагорі');
  w.action('p', { type: 'stow', uid: a.uid, to: p.gear.body.uid }); assert.ok(p.gear.body.cargo.includes(a) && !bag.cargo.includes(a));
  for (const id of ['tin', 'stone', 'knife']) w.dropNear(p, w.make(id)); w.action('p', { type: 'gather' }); assert.ok(has(p, 'tin') && has(p, 'stone') && has(p, 'knife')); assert.equal([...w.loot.values()].filter((l) => Math.hypot(l.x - p.x, l.z - p.z) < 2).length, 0);
});

// ---------- їзда ----------
const drive = (type, weather, road) => {
  const p = { id: 1, input: { mx: 0, mz: 0 }, hp: 100 }, W = { players: new Map([[1, p]]), vehicles: [], zombies: [], animals: [], weather: { rain: 0, film: 0, mud: 0, ...weather }, emit() {}, noise() {}, hurt() {}, newId: () => 1, rng: { int: () => 50, range: () => 0.3, chance: () => false }, make: (item) => ({ item, uid: 1, count: 1, att: {} }), map: { terrain: { height: () => 1, half: 1e6 }, isRoad: () => road, col: { near: () => [] }, soft: { near: () => [] } } };
  const v = makeCar(W, { type, x: 0, z: 0, yaw: 0 }, true); v.driver = 1; W.vehicles.push(v); return { v, go: (s, mz = 0, mx = 0) => { Object.assign(p.input, { mz, mx }); for (let i = 0; i < s * 60; i++) { v.fuel = 30; stepCar(W, v, 1 / 60); } return v; }, until: (sp) => { Object.assign(p.input, { mz: 1, mx: 0 }); let i = 0; while (v.speed < sp && i++ < 1500) stepCar(W, v, 1 / 60); return i / 60; } };
};
const WET = { rain: 1, film: 1, mud: 1 };
const stopFrom = (type, w, road, sp) => { const c = drive(type, w, road); c.until(sp); const z = c.v.z; for (let i = 0; i < 600 && c.v.speed > 0.6; i++) c.go(1 / 60, -1); return Math.abs(c.v.z - z); };
test('кожне авто має свою вдачу, їде рівно й не перекидається', () => {
  assert.deepEqual(Object.keys(DRIVE).sort(), Object.keys(VEHICLES).sort()); const spurt = new Set();
  for (const t in VEHICLES) { const c = drive(t, {}, true); spurt.add(c.until(9).toFixed(2)); c.go(6, 1); assert.ok(Math.abs(c.v.x) < Math.abs(c.v.z) * 0.008, `${t} веде вбік`); c.go(3, 1, 1); c.go(1, 0, -1); assert.ok(Math.abs(c.v.roll) < 0.25 && Number.isFinite(c.v.x), `${t} крен ${c.v.roll}`); }
  assert.ok(spurt.size >= 6, 'розгін різний');
});
test('дощ: довше гальмування, повільніший поворот, на швидкості авто спливає', () => {
  for (const t in VEHICLES) assert.ok(stopFrom(t, WET, true, 11) > stopFrom(t, {}, true, 11) * 1.03, t);
  const turn = (w) => { const c = drive('lanos', w, true); c.until(11); const y = c.v.yaw; c.go(1.5, 1, 1); return Math.abs(c.v.yaw - y); }; assert.ok(turn(WET) < turn({}) * 0.8);
  const c = drive('lanos', WET, true); c.until(21); assert.ok(c.v.float > 0.3); const d = drive('lanos', {}, true); d.until(21); assert.equal(d.v.float, 0);
});
test('багно: повний привід їде, решта ледве повзе; загрузле авто розгойдують', () => {
  const far = (t) => { const c = drive(t, WET, false); c.go(8, 1); return Math.abs(c.v.z); }; for (const t of ['niva', 'pickup']) for (const o of ['lanos', 'volga', 'zhiguli', 'van']) assert.ok(far(t) > far(o) * 1.4, `${t} проти ${o}`);
  for (const t in VEHICLES) assert.ok(far(t) > 6, `${t} не рушає`); const c = drive('volga', WET, false); c.v.bog = 0.6; c.go(0.5, 1); const b = c.v.bog; c.v.sel = -1; c.go(0.3, 1); c.v.sel = 1; c.go(0.3, 1); assert.ok(c.v.bog < b - 0.3);
});
test('задній привід на мокрому зносить корму, і без керма авто вирівнюється', () => {
  const slide = (t) => { const c = drive(t, WET, true); c.until(9); let m = 0; for (let i = 0; i < 20; i++) { c.go(0.1, 1, 1); m = Math.max(m, Math.abs(Math.atan2(c.v.vx * Math.cos(c.v.yaw) - c.v.vz * Math.sin(c.v.yaw), -(c.v.vx * Math.sin(c.v.yaw) + c.v.vz * Math.cos(c.v.yaw)))) * 57.3); } return [m, c]; }; const [a, c] = slide('zhiguli'), [b] = slide('niva'); assert.ok(a > b * 1.1 && a > 10, `${a} ${b}`); c.go(4, 0, 0); assert.ok(Math.abs(c.v.w) < 0.3 && c.v.slip < 2);
});

test('Кермо: авто помітно повертає й не гальмує саме в повороті', () => {
  for (const t of ['niva', 'golf', 'volga', 'raptor3']) {
    const c = drive(t, {}, true); c.until(9); const s0 = c.v.speed, y0 = c.v.yaw; c.go(1, 1, 1);
    assert.ok(Math.abs(c.v.yaw - y0) > 0.5, `${t} ледь повертає: ${(c.v.yaw - y0).toFixed(2)}`);
    assert.ok(c.v.speed > s0 * 0.78, `${t} гальмує в повороті: ${s0.toFixed(1)}/${c.v.speed.toFixed(1)}`);
  }
});

test('Ручник тримає на схилі, у передачі котиться потроху, на нейтралі легше', () => {
  const roll = (set) => { const W = { players: new Map(), vehicles: [], zombies: [], animals: [], weather: { rain: 0, film: 0, mud: 0 }, emit() {}, noise() {}, hurt() {}, newId: () => 1, rng: { int: () => 50, range: () => 0.3, chance: () => false }, make: (item) => ({ item, uid: 1, count: 1, att: {} }), map: { terrain: { height: (x, z) => 5 - z * 0.14, half: 1e6 }, isRoad: () => true, col: { near: () => [] }, soft: { near: () => [] } } }; const v = makeCar(W, { type: 'niva', x: 0, z: 0, yaw: 0 }, true); v.hp = 100; v.fuel = 30; W.vehicles.push(v); set(v); for (let i = 0; i < 4 * 60; i++) { v.fuel = 30; stepCar(W, v, 1 / 60); } return v.z; };
  const held = roll((v) => { v.park = true; }), gear = roll((v) => { v.park = false; }), neut = roll((v) => { v.park = false; v.neut = true; });
  assert.ok(Math.abs(held) < 0.3, `ручник не тримає: ${held.toFixed(2)}`);
  assert.ok(gear > 1, `у передачі не котиться: ${gear.toFixed(2)}`);
  assert.ok(neut > gear * 1.2, `на нейтралі не легше: ${gear.toFixed(2)} / ${neut.toFixed(2)}`);
});

// ---------- голоси ----------
test('голоси зомбі: чистий звук без тріску, кожен вид і кожен зомбі свій', () => {
  const rms = (s) => Math.sqrt(s.reduce((q, v) => q + v * v, 0) / s.length);
  for (const k of Object.keys(VOICES)) for (const m of ['idle', 'angry', 'death']) { const s = voice(k, m, 3); assert.ok(s.length > 4000 && s.every(Number.isFinite), `${k} ${m}`); let top = 0; for (const v of s) top = Math.max(top, Math.abs(v)); assert.ok(top <= 1.001 && rms(s) > 0.02, `${k} ${m} ${top}`); assert.ok(Math.abs(s[0]) < 0.05 && Math.abs(s[s.length - 1]) < 0.05, 'без клацання на краях'); }
  const a = voice('walker', 'idle', 1), b = voice('walker', 'idle', 2); assert.ok(a.length !== b.length || a.some((v, i) => Math.abs(v - b[i]) > 0.01));
});
test('Ліхтарі й ПНБ: рівні, батарейки сідають, запасні стають самі', () => {
  const [w, p] = fresh(); strip(p); w.action('p', { type: 'light' }); assert.ok(!p.flashlight, 'без ліхтаря темно');
  const a = w.make('torchlight'); put(w, p, 'jacket'); w.stow(p, w.make('penlight')); w.stow(p, a); w.action('p', { type: 'light' }); assert.ok(p.flashlight); assert.equal(p.beam.range, ITEMS.torchlight.beam.range, 'світить кращий');
  a.charge = 0.001; run(w, 0.4); assert.ok(p.flashlight, 'перейшов на слабший'); assert.equal(p.beam.range, ITEMS.penlight.beam.range);
  for (const it of [a, ...p.gear.body.cargo]) if (ITEMS[it.item].beam) it.charge = 0; run(w, 0.3); assert.ok(!p.flashlight); w.stow(p, w.make('cells', 2)); w.action('p', { type: 'light' }); assert.ok(p.flashlight, 'нові батарейки');
  const L = (k) => Object.values({ ...ITEMS }).filter((d) => d.beam && d.beam.lvl === k).map((d) => d.beam.range); for (const k of [2, 3]) assert.ok(Math.min(...L(k)) > Math.max(...L(k - 1)) - 1, `рівень ${k}`);
});
test('Мутанти: зникає, стрибає, тисне на голову, лопається, кидає каміння', () => {
  const [w, p] = roomy(); const put1 = (kind, d) => { const z = makeZombie(w, p.x, p.z - d, kind); Object.assign(z, { state: 'chase', target: p.id, lost: 0, tx: p.x, tz: p.z, y: p.y }); w.zombies = [z]; p.hp = 100; p.bleeding = 0; return z; };
  for (const k of ['shade', 'leaper', 'whisper', 'bloat', 'hurler']) assert.ok(KINDS[k].mutant && KINDS[k].hp > 0);
  let z = put1('shade', 14); run(w, 1.2); assert.ok(z.veil > 0.6, `прозорий ${z.veil}`); const e = w.drainEvents(); assert.ok(e.some((q) => q.type === 'track'), 'сліди'); w.hurtZombie(z, 10, p, 0, 1, false); run(w, 0.4); assert.ok(z.veil < 0.5, 'проявився');
  z = put1('leaper', 7); z.leapIn = 0; let up = 0; run(w, 0.1); for (let i = 0; i < 60; i++) { w.step(); up = Math.max(up, z.y - p.y); } assert.ok(up > 0.5, `стрибнув ${up}`); assert.ok(p.hp < 100, 'дістав');
  z = put1('whisper', 12); p.psy = 0; run(w, 5); assert.ok(p.psy > 0.8 && p.hp < 95, `${p.psy} ${p.hp}`); p.meds.calm = 60; run(w, 4); assert.ok(p.psy < 0.1); delete p.meds.calm;
  z = put1('bloat', 6); w.hurtZombie(z, 9999, p, 0, 0, false); assert.equal(w.clouds.length, 1); assert.ok(z.cargo.some((i) => i.item === 'bilesac')); run(w, 16); assert.equal(w.clouds.length, 0);
  z = put1('hurler', 14); w.drainEvents(); z.liftIn = 0; run(w, 3); assert.ok(p.hp < 100, `брила ${p.hp}`); { const l = w.drainEvents(), at = (t) => l.findIndex((q) => q.type === t); assert.ok(at('dig') >= 0 && at('dig') < at('hurl') && at('hurl') < at('clod'), 'вирвав, кинув, розбилася'); assert.ok(['earth', 'stone'].includes(l[at('dig')].soil)); assert.ok(!w.stones.some((q) => q.soil && q.grounded), 'на землі не лежить'); }
  z = put1('hurler', 14); z.liftIn = 0; for (let i = 0; i < 90 && !(z.lift > 0); i++) w.step(); assert.ok(z.lift > 0); w.drainEvents(); w.stones = []; w.hurtZombie(z, 10, p, 0, 1, false); assert.ok(z.stun > 0); w.step(); assert.equal(z.lift, 0); run(w, 0.4); assert.ok(!w.drainEvents().some((q) => q.type === 'hurl'), 'влучили: упустив');
  let n = 0; for (let i = 0; i < 400; i++) if (KINDS[rollZombie(w, p.x, p.z, 'redforest').kind].mutant) n++; assert.ok(n > 40 && n < 130, `${n}`);
});
