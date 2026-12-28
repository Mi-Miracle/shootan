import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { DOWN, LIMB } from '../src/sim/config.js';
import { breakLimb, shaky, stepBodies } from '../src/sim/wounds.js';
import { hasItem } from '../src/sim/inventory.js';

const map = new ZoneMap(), X = -690, Z = 9000, IN = { mx: 0, mz: 0, yaw: 0, pitch: 0 };
const make = (n = 1) => { const w = new World({ map, seed: 5 }); w.online = n > 1; w.ticks ??= 0; const l = [...'ab'].slice(0, n).map((id, i) => { const p = w.addPlayer(id, {}); Object.assign(p, { x: X, z: Z - i * 1.6, y: map.terrain.height(X, Z), yaw: 0, pitch: 0, name: id }); return p; }); w.life.visit(X, Z); w.zombies = []; w.animals = []; return [w, ...l]; };
const calm = (w) => { w.zombies = w.zombies.filter((z) => z.body); w.animals = []; w.storm.t = 900; }, run = (w, s) => { for (let i = 0; i < s * 60; i++) { if (i % 30 === 0) calm(w); w.step(); w.drainEvents(); } };

test('Смертельна рана кладе на землю, а не вбиває; час спливає, і тоді смерть', () => {
  const [w, p] = make(); w.hurt(p, 110, 'zombie', true); assert.ok(p.alive && p.down > 0 && p.prone); assert.ok(p.bleeding); const x = p.x; w.setInput('a', { ...IN, mz: 1, sprint: true }); run(w, 3); assert.ok(p.alive && p.down < DOWN.time - 4, 'кров жене час'); assert.ok(Math.abs(p.z - Z) < DOWN.crawl * 3.5 && x === p.x);
  run(w, DOWN.time / DOWN.bleed); assert.ok(!p.alive); assert.equal(p.cause, 'zombie');
});
test('Занадто сильний удар, голод чи хвороба вбивають одразу', () => { const [w, p] = make(); w.hurt(p, 200, 'blast'); assert.ok(!p.alive); const [v, q] = make(); q.hp = 0.01; q.food = 0; run(v, 1); assert.ok(!q.alive && !q.down); });
test('Поранений може вжити аптечку й пістолет, але не автомат; здатися теж може', () => {
  const [w, p] = make(); const kit = w.make('medkit'); p.gear.back = null; p.gear.body.cargo = []; w.stow(p, kit); w.hurt(p, 110, 'bullet'); const ak = p.gear.shoulder; w.action('a', { type: 'use', uid: ak.uid }); assert.notEqual(p.held, ak.uid); w.action('a', { type: 'use', uid: kit.uid }); assert.ok(p.action); run(w, 6); assert.ok(p.alive && !p.down && p.hp >= DOWN.self);
  w.hurt(p, 50, 'bullet'); assert.ok(p.down > 0); w.action('a', { type: 'yield' }); assert.ok(!p.alive);
});
test('Друг тягне пораненого й ставить на ноги; бинт спиняє кров', () => {
  const [w, a, b] = make(2); w.hurt(b, 110, 'zombie', true); assert.ok(b.down > 0); a.pitch = -0.8; assert.equal(w.findInteract(a)?.kind, 'mate'); w.setInput('a', { ...IN, pitch: -0.8 });
  w.action('a', { type: 'haul', id: 'b' }); assert.equal(b.hauled, 'a'); w.setInput('a', { ...IN, mz: -1 }); run(w, 3); assert.ok(a.z > Z + 2, 'тягне'); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.3, 'поранений поруч'); w.action('a', { type: 'haul' }); assert.ok(!a.haul && !b.hauled);
  w.setInput('a', { ...IN, pitch: -1 }); run(w, 0.1); w.action('a', { type: 'interact' }); assert.equal(a.action?.type, 'raise'); run(w, DOWN.raise + 0.5); assert.ok(!b.down && b.alive && !b.bleeding && b.hp >= DOWN.hp[1] - 1);
});
test('Переломи: рука трясеться, шина тримає, поки зросталася', () => {
  const [w, p] = make(); breakLimb(w, p, 'arm'); breakLimb(w, p, 'leg'); assert.ok(p.arm && p.broken && shaky(p) > 2); const s = w.make('splint'); w.stow(p, s); w.action('a', { type: 'use', uid: s.uid }); run(w, 5); assert.ok(!p.arm && !p.broken && p.knit.arm > 0 && p.knit.leg > 0); const k = shaky(p); assert.ok(k > 1 && k < 2); p.knit = { arm: 0.1, leg: 0.1 }; run(w, 1); assert.ok(!p.knit && shaky(p) === 1);
  let n = 0; for (let i = 0; i < 300; i++) { p.hp = 100; p.arm = p.broken = false; w.hurt(p, 24, 'zombie'); if (p.arm || p.broken) n++; } assert.ok(n > 25 && n < 120, `здоровань ламає інколи: ${n}`); n = 0; for (let i = 0; i < 200; i++) { p.hp = 100; p.arm = p.broken = false; w.hurt(p, 9, 'zombie'); if (p.arm || p.broken) n++; } assert.equal(n, 0); assert.ok(LIMB.max < 1);
});
test('Тіло лишається з речами, зберігається й може встати у твоєму одязі', () => {
  const [w, p] = make(), ak = p.gear.shoulder, hood = p.gear.body; w.kill(p, 'zombie'); const z = w.zombies.find((q) => q.body); assert.ok(z); assert.equal(z.att.shoulder, ak); assert.equal(z.att.body, hood); assert.equal(p.graves.length, 1); run(w, 2);
  w.action('a', { type: 'respawn' }); assert.ok(p.alive && p.graves.length === 1); Object.assign(p, { x: z.x + 1, z: z.z, y: z.y }); assert.equal(w.nearbyBodies(p)[0], z); w.action('a', { type: 'butcher', id: z.id }); assert.ok(!p.action);
  const d = JSON.parse(JSON.stringify(w.save())), v = new World({ map, seed: 5 }); assert.ok(v.load(d)); const y = v.zombies.find((q) => q.body); assert.equal(y?.att.body.uid, hood.uid);
  z.body.rise = w.time - 1; w.bodiesIn = 0; stepBodies(w, 0.1); assert.notEqual(z.state, 'dead'); const n = z.att.shoulder; w.hurtZombie(z, 999, p, 0, 1, 0); assert.equal(z.state, 'dead'); assert.equal(z.att.shoulder, n, 'речі нікуди не зникли'); Object.assign(p, { x: z.x + 1, z: z.z, y: z.y }); z.deadFor = 1; assert.ok(p.gear.shoulder); p.gear.shoulder = null; w.action('a', { type: 'take', uid: n.uid }); assert.ok(hasItem(p, n.uid));
});
