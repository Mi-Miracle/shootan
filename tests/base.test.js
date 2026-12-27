import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { BASE, TICK } from '../src/sim/config.js';
import { FORTS, buildFort, fortSpot, fortify, homeAt, homeOf, homeState, lit, lodging, openingOf } from '../src/sim/base.js';
import { ITEMS } from '../src/sim/items.js';
import { RECIPES } from '../src/sim/recipes.js';
import { allItems } from '../src/sim/inventory.js';

const map = new ZoneMap();
const put = (p, x, y, z, yaw = 0) => Object.assign(p, { x, y, z, yaw, pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, vehicle: null, action: null });
const fresh = (x, z) => { const w = new World({ map, seed: 7 }), p = w.addPlayer(1); w.life.visit(x, z); put(p, x, map.terrain.height(x, z) + 0.05, z); w.storm.t = 1e9; w.zombies = []; p.cheat = { god: true, ghost: true }; return [w, p]; };
const run = (w, s) => { for (let i = 0; i < s / TICK; i++) w.step(TICK); };
const town = map.places.find((q) => q.kind === 'city') ?? map.places[0];
const pick = (test_) => map.buildings.find(test_);
/** Вільне місце в прямокутнику на поверсі. */
function stand(w, p, r, y) { for (let x = r.minX + 0.6; x < r.maxX - 0.5; x += 0.35) for (let z = r.minZ + 0.6; z < r.maxZ - 0.5; z += 0.35) for (let a = 0; a < 6.2; a += Math.PI / 2) { put(p, x, y, z, a); if (!map.col.near(x, z, 0.35).some((c) => c.minY < y + 1.7 && c.maxY > y + 0.25 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.35 : x > c.minX - 0.35 && x < c.maxX + 0.35 && z > c.minZ - 0.35 && z < c.maxZ + 0.35)) && typeof fortSpot(w, p, 'chest') !== 'string') return true; } return false; }

test('Дім: квартиру багатоповерхівки можна зайняти, забити, замкнути й освітити', () => {
  const [w, p] = fresh(town.x, town.z), b = pick((q) => q.units?.length > 6 && q.units[0].name.startsWith('Квартира')); assert.ok(b, 'панельний будинок'); const u = b.units[5], y = u.y0 + 0.02;
  assert.ok(stand(w, p, u.rects[0], y), 'місце для скрині'); assert.equal(lodging(w, p).name, u.name); const at = { x: p.x, z: p.z }; assert.ok(buildFort(w, p, 'chest')); const h = homeOf(w, p); assert.equal(h.name, u.name); assert.ok(homeAt(w, p.x, p.y, p.z)); assert.equal(homeAt(w, p.x, p.y + 6, p.z), null, 'інші поверхи чужі'); assert.ok(typeof fortSpot(w, p, 'chest') === 'string');
  fortify(w, h); const s = homeState(w, h); assert.ok(s.windows > 1); assert.equal(s.boards, s.windows); for (const f of w.forts.filter((q) => q.kind === 'boards')) assert.ok(w.boarded({ x: f.x, y: f.y + f.h / 2, z: f.z }));
  let door = null; for (const r of u.rects) for (let x = r.minX - 0.6; x < r.maxX + 0.6 && !door; x += 0.4) for (let z = r.minZ - 0.6; z < r.maxZ + 0.6 && !door; z += 0.4) for (let a = 0; a < 6 && !door; a += Math.PI / 2) { put(p, x, y, z, a); if (map.col.near(x, z, 0.3).some((c) => !c.cyl && c.minY < y + 1.5 && c.maxY > y + 0.3 && x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3)) continue; const o = openingOf(w, p); if (o && o.w > 0.7 && o.w < 1.2) door = buildFort(w, p, 'door'); }
  assert.ok(door, 'двері стали'); const n = [Math.sin(door.rot), Math.cos(door.rot)], clear = () => map.col.clear(door.x - n[0], y + 1.1, door.z - n[1], door.x + n[0], y + 1.1, door.z + n[1]); assert.ok(!clear(), 'зачинені двері не пускають'); door.open = false;
  put(p, door.x + n[0] * 1.2, y, door.z + n[1] * 1.2); w.zombies = []; const toggle = () => { p.yaw = Math.atan2(n[0], n[1]); p.pitch = -0.2; const f = w.findInteract(p); assert.equal(f?.kind, 'fort'); w.action(1, { type: 'interact' }); }; toggle(); assert.ok(door.open && clear()); toggle(); assert.ok(!door.open && !clear());
  const v = JSON.parse(JSON.stringify(w.save())), [w2] = fresh(at.x, at.z); assert.ok(w2.load(v)); assert.equal(w2.forts.length, w.forts.length); assert.ok(!clear(), 'після завантаження стіни на місці'); assert.equal(w2.sealed.size, s.windows); assert.ok(w2.boxes.get(`home:${h.id}`));
});
test('Дім: генератор дає світло, пальне вигоряє; розбирання вертає матеріали', () => {
  const [w, p] = fresh(town.x, town.z), b = pick((q) => q.units?.length > 6), u = b.units[2]; assert.ok(stand(w, p, u.rects[0], u.y0 + 0.02)); buildFort(w, p, 'chest'); const h = homeOf(w, p); const g = { id: w.newId(), home: h.id, kind: 'gen', x: p.x + 0.8, y: p.y, z: p.z, rot: 0, fuel: 0, on: false }; w.forts.push(g); const l = { id: w.newId(), home: h.id, kind: 'bulb', x: p.x, y: p.y + 2.5, z: p.z, rot: 0 }; w.forts.push(l);
  w.wires.push({ id: w.newId(), a: `f${g.id}`, b: `f${l.id}`, at: {}, pts: [], len: 30 }); assert.ok(!lit(w, l)); p.held = null; p.gear.carry = w.make('jerrycan'); p.gear.carry.lid = true; const use = () => { p.yaw = -Math.PI / 2; p.pitch = -0.9; assert.equal(w.findInteract(p)?.ref, g); w.action(1, { type: 'interact' }); }; use(); assert.equal(g.fuel, 20); assert.equal(p.gear.carry.left, 0); use(); assert.ok(g.on && lit(w, l)); run(w, 8); assert.ok(g.fuel < 20 && g.fuel > 19); use(); assert.ok(!g.on);
  w.action(1, { type: 'raze', id: w.forts[0].id }); run(w, 5.5); assert.equal(w.homes.length, 0); assert.equal(w.forts.length, 0); assert.ok([...allItems(p)].some((i) => i.item === 'board') || [...w.loot.values()].some((q) => q.it.item === 'board'));
});
test('Дім: після смерті можна повернутися, а поруч ніхто не з\'являється', () => {
  const [w, p] = fresh(town.x, town.z), b = pick((q) => q.units?.length > 6), u = b.units[2]; assert.ok(stand(w, p, u.rects[0], u.y0 + 0.02)); buildFort(w, p, 'chest'); const h = homeOf(w, p); p.alive = false; w.action(1, { type: 'respawn', home: true }); assert.ok(p.alive); assert.ok(Math.hypot(p.x - h.at.x, p.z - h.at.z) < 0.5 && Math.abs(p.y - h.at.y) < 0.4); run(w, 3); assert.ok(homeAt(w, p.x, p.y, p.z), 'стоїмо вдома'); assert.ok(!w.zombies.some((z) => !z.side && homeAt(w, z.x, z.y, z.z)));
});
test('Дім: рецепти, межі й хата в селі', () => {
  for (const k of Object.keys(FORTS)) assert.ok(Object.values(ITEMS).some((d) => d.place === k) || Object.values(RECIPES).some((r) => r.fort === k), k);
  const [w, p] = fresh(900, 8200); assert.equal(typeof lodging(w, p), 'string'); const big = map.buildings.find((q) => q.inside && !q.units && (q.inside.maxX - q.inside.minX) * (q.inside.maxZ - q.inside.minZ) > BASE.area); if (big) { put(p, big.x, big.y, big.z); assert.equal(typeof lodging(w, p), 'string'); }
  let ok = 0; for (const v of map.places.filter((q) => q.kind === 'village').slice(0, 4)) { w.life.visit(v.x, v.z); for (const b of map.buildings.filter((q) => q.inside && !q.units && !q.home).slice(0, 12)) if (stand(w, p, b.inside, b.y + 0.15)) { ok++; } } assert.ok(ok > 5, `хат: ${ok}`);
});
