import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { generateWorld } from '../src/sim/worldgen.js';
import { addStack, countItem, makeSlots, moveSlot } from '../src/sim/inventory.js';
import { makeZombie } from '../src/sim/zombies.js';

const map = generateWorld();
const fresh = () => { const w = new World({ map, seed: 5 }); const p = w.addPlayer('p'); p.equipped = 0; return [w, p]; };
const run = (w, sec) => { for (let i = 0; i < sec * 60; i++) w.step(); };
const tele = (w, p, x, z) => { p.x = x; p.z = z; p.y = map.terrain.height(x, z); p.vx = p.vy = p.vz = 0; };
const village = map.places[0];

test('світ однаковий для одного зерна', () => {
  const b = generateWorld();
  assert.deepEqual(b.trees.slice(0, 50), map.trees.slice(0, 50));
  assert.equal(b.lootSpots.length, map.lootSpots.length);
  assert.ok(map.trees.length > 1200, `дерев ${map.trees.length}`);
  assert.ok(map.spawns.length > 10, `точок появи ${map.spawns.length}`);
});

test('усі поселення стоять на суші', () => {
  for (const p of map.places) assert.ok(map.terrain.height(p.x, p.z) > 2.5, p.name ?? p.kind);
});

test('гравець іде вперед і не провалюється', () => {
  const [w, p] = fresh();
  w.zombies = []; tele(w, p, village.x, village.z);
  w.setInput('p', { mz: 1, yaw: Math.PI / 2 });
  run(w, 3);
  assert.ok(village.x - p.x > 9, `пройшов ${village.x - p.x}`);
  assert.ok(p.y >= map.terrain.height(p.x, p.z) - 0.01);
});

test('стіна зупиняє, двері пропускають', () => {
  for (const b of map.buildings.filter((q) => q.doors.length)) {
    const d = b.doors[0], [w, p] = fresh();
    w.zombies = []; tele(w, p, d.ox, d.oz);
    w.setInput('p', { mz: 1, yaw: Math.atan2(-(d.ix - d.ox), -(d.iz - d.oz)) });
    run(w, 0.75);
    const i = b.inside;
    assert.ok(p.x > i.minX && p.x < i.maxX && p.z > i.minZ && p.z < i.maxZ, `${b.type} rot${b.rot}: не зайшов`);
    run(w, 8);
    if (b.doors.length === 1) assert.ok(p.x > i.minX && p.x < i.maxX && p.z > i.minZ && p.z < i.maxZ, `${b.type}: пройшов крізь стіну`);
  }
});

test('постріл убиває зомбі й витрачає набій', () => {
  const [w, p] = fresh();
  tele(w, p, village.x, village.z);
  p.slots[0] = { item: 'rifle', count: 1, ammo: 5 };
  w.zombies = [makeZombie(w, village.x - 12, village.z)];
  w.setInput('p', { yaw: Math.PI / 2, pitch: Math.atan2(-0.5, 12), fire: true, ads: true });
  w.step();
  assert.equal(p.slots[0].ammo, 4); assert.equal(p.kills, 1); assert.equal(w.zombies[0].state, 'dead');
});

test('зомбі бачить, наздоганяє і б\'є гравця', () => {
  const [w, p] = fresh();
  tele(w, p, village.x, village.z);
  const z = makeZombie(w, village.x + 15, village.z); z.yaw = Math.PI / 2; w.zombies = [z];
  run(w, 10);
  assert.ok(p.hp < 100, `hp ${p.hp}, state ${z.state}`);
});

test('зомбі заходить у будинок через двері', () => {
  let ok = 0; const list = map.buildings.filter((q) => ['house', 'bighouse', 'shop'].includes(q.type));
  for (const b of list) {
    const [w, p] = fresh(), d = b.doors[0];
    tele(w, p, d.ix + (d.ix - d.ox) * 0.5, d.iz + (d.iz - d.oz) * 0.5); p.y += 0.2;
    const z = makeZombie(w, b.x - (d.ox - b.x) * 1.2, b.z - (d.oz - b.z) * 1.2); // позаду будинку
    z.x = d.ox + (d.ox - d.ix) * 1.2 + 3; z.z = d.oz + (d.oz - d.iz) * 1.2 + 3; z.y = map.terrain.height(z.x, z.z);
    z.state = 'chase'; z.target = 'p'; z.tx = p.x; z.tz = p.z; w.zombies = [z];
    run(w, 12);
    if (p.hp < 100) ok++;
  }
  assert.ok(ok >= list.length * 0.8, `${ok}/${list.length}`);
});

test('голод і спрага вбивають, речі падають на землю', () => {
  const [w, p] = fresh();
  w.zombies = []; p.food = p.water = 0; p.hp = 1;
  const before = w.loot.size;
  run(w, 3);
  assert.equal(p.alive, false); assert.equal(w.loot.size, before + 2);
  w.action('p', { type: 'respawn' });
  assert.equal(p.alive, true); assert.equal(p.hp, 100);
});

test('бинт зупиняє кровотечу', () => {
  const [w, p] = fresh();
  w.zombies = []; p.bleeding = 2;
  w.action('p', { type: 'use', slot: 0 }); run(w, 3);
  assert.equal(p.bleeding, 0); assert.equal(countItem(p.slots, 'bandage'), 0);
});

test('перезарядка бере набої з інвентаря', () => {
  const [w, p] = fresh();
  w.zombies = []; p.slots[0] = { item: 'pistol', count: 1, ammo: 2 }; addStack(p.slots, { item: 'ammo9', count: 4 });
  w.action('p', { type: 'reload' }); run(w, 2.5);
  assert.equal(p.slots[0].ammo, 6); assert.equal(countItem(p.slots, 'ammo9'), 0);
});

test('стаки, переміщення, підбирання', () => {
  const s = makeSlots(2);
  assert.equal(addStack(s, { item: 'ammo9', count: 100 }), 4);
  s[1].count = 10; moveSlot(s, 1, 0); assert.equal(s[1].count, 10);
  const [w, p] = fresh();
  w.zombies = []; w.loot.clear(); w.placeLoot({ item: 'stew', count: 1 }, p.x - Math.sin(p.yaw), p.y + 0.3, p.z - Math.cos(p.yaw));
  p.pitch = -1; w.action('p', { type: 'interact' });
  assert.equal(countItem(p.slots, 'stew'), 1);
});

test('збереження і завантаження', () => {
  const [w, p] = fresh();
  p.kills = 7; addStack(p.slots, { item: 'medkit', count: 1 }); run(w, 1);
  const data = JSON.parse(JSON.stringify(w.save())), w2 = new World({ map, seed: 9 });
  assert.ok(w2.load(data));
  const q = w2.players.get('p');
  assert.equal(q.kills, 7); assert.equal(countItem(q.slots, 'medkit'), 1); assert.equal(w2.loot.size, w.loot.size);
  run(w2, 1);
});

test('крок симуляції швидкий', () => {
  const [w, p] = fresh();
  tele(w, p, village.x, village.z);
  w.noise(p.x, p.z, 200);
  const t = performance.now(); let n = 0;
  for (; n < 600; n++) { p.hp = 100; w.step(); }
  const ms = (performance.now() - t) / n;
  assert.ok(ms < 3, `${ms.toFixed(2)} мс`);
});

test('автомат стріляє чергою, пістолет одиночними', () => {
  for (const [item, ammo, left] of [['ak', 30, 24], ['pistol', 8, 7]]) {
    const [w, p] = fresh();
    w.zombies = []; p.slots[0] = { item, count: 1, ammo };
    w.setInput('p', { fire: true }); run(w, 0.62);
    assert.ok(Math.abs(p.slots[0].ammo - left) <= 1 && p.slots[0].ammo < ammo, `${item}: ${p.slots[0].ammo}`);
  }
});

test('поява далеко від зомбі', () => {
  for (let i = 0; i < 20; i++) { const w = new World({ map, seed: i }), p = w.addPlayer('p'); assert.ok(w.zombies.every((z) => Math.hypot(z.x - p.x, z.z - p.z) > 50)); }
});
