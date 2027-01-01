import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { VEHICLES, makeCar, toWorld } from '../src/sim/vehicles.js';
import { DECKS, carTop, deckY } from '../src/sim/decks.js';
import { findLedge } from '../src/sim/climb.js';
import { makeRide } from '../src/sim/rides.js';
import { SPEC } from '../src/client/carspecs.js';

// Рівне порожнє поле: перешкоди додає кожен тест сам
const map = generateWorld(), T = map.terrain, walls = [], G = 5; T.height = T.floor = () => G; T.slope = () => 0; map.isRoad = () => true; map.buildingAt = () => null; map.col.near = () => walls.filter((c) => !c.gone); map.soft.near = () => []; map.ladders = [];
const press = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
const start = () => { walls.length = 0; const w = new World({ map, seed: 5 }), p = w.addPlayer('a', { x: 0, z: 0 }); Object.assign(p, { x: 0, z: 0, y: G, grounded: true, vx: 0, vy: 0, vz: 0 }); w.zombies = []; w.animals = []; w.vehicles = []; w.rides = []; return [w, p]; };
const run = (w, p, sec, input) => { for (let i = 0; i < Math.round(sec * 60); i++) { w.zombies = []; w.animals = []; p.input = { ...press, ...(typeof input === 'function' ? input(i / 60) : input) }; w.step(1 / 60); } };
const box = (x0, x1, z0, z1, h, from = 0) => { const c = { minX: x0, maxX: x1, minZ: z0, maxZ: z1, minY: G + from, maxY: G + h, mat: 'concrete' }; walls.push(c); return c; };
const car = (w, type, x, z, yaw = 0) => { const v = makeCar(w, { type, x, z, yaw }, true); w.vehicles.push(v); return v; };
const hop = (t) => ({ jump: t < 0.1 });

test('Плита: Пробіл підтягує нагору, вища за руки не дається', () => {
  for (const h of [0.7, 1.3, 2.1]) { const [w, p] = start(); box(-3, 3, -5, -0.5, h); let low = 100; run(w, p, 1.8, (t) => { low = Math.min(low, p.stamina); return hop(t); }); assert.ok(Math.abs(p.y - G - h) < 0.02, `${h}: ${p.y - G}`); assert.ok(p.z < -0.5 && p.grounded && !p.mantle); assert.ok(low < 95 - h * 4); }
  const [w, p] = start(); box(-3, 3, -5, -0.5, 3.4); run(w, p, 1.8, hop); assert.ok(Math.abs(p.y - G) < 0.01);
});
test('З розбігу в стрибку дістає вище, ніж із місця', () => {
  const [w, p] = start(); box(-3, 3, -8, -3, 2.5); run(w, p, 0.3, hop); assert.equal(findLedge(w, p), null); run(w, p, 3, (t) => ({ mz: 1, jump: t > 0.5 })); assert.ok(Math.abs(p.y - G - 2.5) < 0.05, `${p.y - G}`);
});
test('Паркан: перелазить на той бік, але не стрибає з даху', () => {
  const [w, p] = start(); box(-9, 9, -0.7, -0.55, 1.9); run(w, p, 2, hop); assert.ok(p.z < -1, `${p.z}`); assert.ok(Math.abs(p.y - G) < 0.01);
  const [u, q] = start(); box(-3, 3, -0.7, 3, 6); box(-3, 3, -0.7, -0.55, 7, 6); q.y = G + 6; run(u, q, 1.6, hop); assert.ok(Math.abs(q.y - G - 7) < 0.02, `${q.y - G}`);
});
test('Під стелею й крізь стіну не лізе, у вікно лізе', () => {
  const [w, p] = start(); box(-3, 3, -5, -0.5, 1.2); box(-3, 3, -5, 3, 4, 1.9); assert.equal(findLedge(w, p), null);
  const [u, q] = start(); box(-3, 3, -0.8, -0.5, 0.9); box(-3, 3, -0.8, -0.5, 4, 2.2); box(-3, -0.6, -0.8, -0.5, 4); box(0.6, 3, -0.8, -0.5, 4); run(u, q, 1.6, hop); assert.ok(q.z < -0.9 && Math.abs(q.y - G) < 0.01, `${q.z} ${q.y - G}`);
});
test('Зламана нога, рука, важка річ і втома не пускають', () => {
  for (const [set, h] of [[(p) => { p.broken = 1; }, 1.3], [(p) => { p.arm = 1; }, 1.6], [(p) => { p.stamina = 2; }, 1.3], [(p, w) => { p.gear.carry = w.make('engine'); }, 1.3]]) { const [w, p] = start(); box(-3, 3, -5, -0.5, h); set(p, w); run(w, p, 0.6, hop); assert.ok(p.y - G < h - 0.1 || !p.grounded, String(set)); assert.ok(p.z > -0.5); }
});
test('Авто: з капота на дах, стоїть, сходить; рушило, то їде разом із ним', () => {
  const [w, p] = start(), v = car(w, 'niva', 0, -2.6, Math.PI); run(w, p, 1, {}); p.x = 0; p.z = v.z + VEHICLES.niva.len / 2 + 0.5; run(w, p, 1.4, hop); const hood = p.y - G; assert.ok(hood > 0.8 && hood < 1.05, `капот ${hood}`); assert.ok(p.grounded);
  run(w, p, 1, {}); assert.ok(Math.abs(p.y - G - hood) < 0.02, 'стоїть'); run(w, p, 1.6, (t) => ({ mz: t < 0.5 ? 0.6 : 0, jump: t > 0.4 && t < 0.5 })); assert.ok(p.y - G > 1.4, `дах ${p.y - G}`); assert.ok(p.grounded);
  run(w, p, 2.5, { mz: 1 }); assert.ok(Math.abs(p.y - G) < 0.02, 'зійшов'); assert.ok(p.hp > 90);
  const [u, q] = start(), a = car(u, 'uaz', 0, 0); q.y = G + 1.84; q.z = 0.5; run(u, q, 0.5, {}); assert.ok(q.y - G > 1.7); for (let i = 0; i < 90; i++) { a.vx = 0; a.vz = -6; a.z -= 0.1; a.settled = false; u.step(1 / 60); } assert.ok(q.y - G > 1.7 && Math.abs(q.z - a.z - 0.5) < 0.05, `тримається ${q.y - G} ${q.z - a.z}`);
});
test('На дах кожного авто можна вилізти збоку', () => {
  for (const type of Object.keys(DECKS)) { const [w, p] = start(), v = car(w, type, 0, 0), z = type === 'truck' ? 1 : 0.3; run(w, p, 0.6, {}); p.x = VEHICLES[type].wid / 2 + 0.45; p.z = z; p.y = G; p.vx = p.vz = 0; p.grounded = true; run(w, p, 2, (t) => ({ yaw: Math.PI / 2, jump: t < 1, mz: 1 * (t < 0.9) })); assert.ok(p.y - G > (['coach', 'chumak', 'apc', 'apclab'].includes(type) ? -1 : 0.4), `${type}: ${p.y - G}`); assert.ok(Math.abs(p.y - (carTop(v, p.x, p.z) ?? G)) < 0.05, `${type}: не висить і не в кузові`); }
});
test('Кузов пікапа й причіп: можна стати всередину й вийти', () => {
  const [w, p] = start(), v = car(w, 'pickup', 0, 0), B = DECKS.pickup.bed; run(w, p, 0.6, {}); [p.x, p.z] = toWorld(v, 0, (B[0] + B[1]) / 2); p.y = v.y + 1.4; p.grounded = false; run(w, p, 0.8, {}); assert.ok(Math.abs(p.y - v.y - B[2]) < 0.06, `${p.y - v.y}`); run(w, p, 1.2, { mz: 1, yaw: 0 }); assert.ok(p.z > v.z + VEHICLES.pickup.cabin[1] - 0.15 && p.y - v.y < 1.2, `кабіна не пускає крізь себе ${p.z} ${p.y - v.y}`); run(w, p, 1.5, { mz: 1, yaw: -Math.PI / 2 }); assert.ok(p.x > 1.2 && Math.abs(p.y - G) < 0.02, 'вийшов через борт');
  const [u, q] = start(), r = makeRide(u, { kind: 'trailer', x: 0, z: -1.65, yaw: 0 }); if (!u.rides.includes(r)) u.rides.push(r); run(u, q, 1.6, hop); assert.ok(q.y - G > 0.4 && q.y - G < 1, `причіп ${q.y - G}`);
});
test('Верх авто збігається з його кузовом', () => {
  for (const [type, S] of Object.entries(SPEC)) {
    const d = VEHICLES[type]; assert.ok(DECKS[type], type); for (const [z, y] of S.roof) assert.ok(Math.abs(deckY(type, 0, z) - y) < 0.07, `${type} дах ${z}`);
    for (const [z, y] of S.top) if (z < d.cabin[0] - 0.1 && Math.abs(z) < d.len / 2) assert.ok(Math.abs(deckY(type, d.wid / 2 - 0.05, z) - y) < 0.07, `${type} капот ${z}: ${deckY(type, d.wid / 2 - 0.05, z)} замість ${y}`);
    assert.equal(!!S.bed, !!DECKS[type].bed, type); if (S.bed) assert.ok(Math.abs(DECKS[type].bed[2] - S.bed[2]) < 0.02);
  }
});
test('Кермо: авто йде за колесами, а після повороту не несе боком', () => {
  for (const type of ['raptor3', 'golf', 'niva']) { const [w, p] = start(), v = car(w, type, 0, 0); v.hp = 100; v.fuel = VEHICLES[type].tank; w.enterCar(p, v); run(w, p, 6, { mz: 1 }); const y0 = v.yaw, slide = () => { const s = Math.hypot(v.vx, v.vz); return s < 1 ? 0 : Math.abs(Math.atan2(Math.sin(Math.atan2(-v.vx, -v.vz) - v.yaw), Math.cos(Math.atan2(-v.vx, -v.vz) - v.yaw))); };
    assert.ok(Math.abs(v.speed) > 10, `${type}: ${v.speed}`); run(w, p, 1.6, { mz: 0.3, mx: 1 }); assert.ok(Math.abs(v.yaw - y0) > 0.5, `${type}: повернуло на ${v.yaw - y0}`); run(w, p, 1, { mz: 0.3 }); assert.ok(slide() < 0.08, `${type}: боком ${slide()}`); }
});
