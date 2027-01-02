import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { SQUADS } from '../src/sim/people.js';
import { YARD } from '../src/sim/config.js';
import { growYard, yardAction, yardOf } from '../src/sim/yards.js';

const map = new ZoneMap(), fresh = (key) => { for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); const w = new World({ map, seed: 5 }), p = w.addPlayer('p'), s = map.plan.structs.find((q) => q.type === 'yard' && q.opt.key === key); w.warIn = 1e9; Object.assign(p, { x: s.x + 9, z: s.z + 9, y: map.terrain.height(s.x + 9, s.z + 9) }); w.life.visit(s.x, s.z); w.life.fresh = true; p.cheat = { god: true, ghost: true }; return [w, p, s]; };
const run = (w, sec, f) => { for (let i = 0; i < sec * 60; i++) { f?.(); w.step(); } };
const face = (p, o, y = 0.6) => { p.x = o.x + 1.1; p.z = o.z; p.yaw = Math.PI / 2; p.pitch = Math.atan2(y - 1.6, 1.1); };

test('Кожен табір має господарство на рівному місці, а звірі не виходять із загороди', () => {
  const l = map.plan.structs.filter((s) => s.type === 'yard'), own = SQUADS.filter((s) => !s.late || s.yard); assert.equal(l.length, own.length, own.filter((s) => !l.some((q) => q.opt.key === s.key)).map((s) => s.key).join());
  const [w, p] = fresh('sklad'); run(w, 12, () => { w.zombies = w.zombies.filter((z) => z.side); p.cheat.ghost = true; }); const B = yardOf(w, 'sklad'), pets = w.animals.filter((a) => a.pen === 'sklad'), Y = w.yards.sklad; assert.equal(pets.length, Y.hen + Y.goat); assert.ok(Y.goat > 0 && Y.hen > 2);
  for (const a of pets) assert.ok(a.x > B.pen.minX && a.x < B.pen.maxX && a.z > B.pen.minZ && a.z < B.pen.maxZ && Math.abs(a.y - B.y) < 1.2, `${a.type} ${a.y - B.y}`);
});
test('Своїм можна брати яйця, молоко й мед; чужого попереджають, потім стріляють', () => {
  const [w, p] = fresh('sklad'); run(w, 1); p.rep = { order: 30 }; const Y = w.yards.sklad; Object.assign(Y, { egg: 6, milk: 2, honey: 2 }); const f = (what) => ({ key: 'sklad', what });
  const take = (what) => { w.action('p', { type: 'noop' }); const it = f(what), a = yardAction(w, p, it); if (!a.do) return a.why; const B = yardOf(w, 'sklad'), o = what === 'egg' ? B.nest : what === 'honey' ? B.hives[0] : w.animals.find((q) => q.type === 'goat' && q.pen === 'sklad'); face(p, o); p.y = map.terrain.height(p.x, p.z); p.action = { type: 'yard', ...it, t: 0, dur: 0.1, label: '' }; run(w, 0.3); return null; };
  for (const k of Object.keys(p.gear)) if (p.gear[k]?.cargo) p.gear[k].cargo = p.gear[k].cargo.filter((c) => !['bottle', 'jar'].includes((c.it ?? c).item)); assert.match(take('milk') ?? '', /пляшк/); assert.equal(take('egg'), null); assert.ok(Y.egg < 2.1, `${Y.egg}`); assert.ok(JSON.stringify(p.gear).includes('"egg"') || [...w.loot.values()].some((l) => l.it.item === 'egg'));
  w.stow(p, w.make('bottle')); w.stow(p, w.make('jar')); assert.equal(take('milk'), null); assert.equal(Y.milk | 0, 1); assert.equal(take('honey'), null); assert.equal(Y.honey | 0, 1);
  p.rep = { order: 0 }; const man = w.zombies.find((z) => z.side === 'order'); assert.ok(man, 'табір є'); const B = yardOf(w, 'sklad'); Object.assign(man, { x: B.nest.x + 3, z: B.nest.z, y: B.y }); Y.egg = 6; take('egg'); assert.ok(p.rep.order < 0); assert.ok(!man.squad.foes.has('p'), 'спершу попередив'); Object.assign(man, { x: B.nest.x + 3, z: B.nest.z, y: B.y }); take('egg'); assert.ok(man.squad.foes.has('p'));
});
test('Худобу можна перебити, тоді табір не набирає людей; ціле господарство годує залогу', () => {
  const [w, p] = fresh('agro'); run(w, 1); const Y = w.yards.agro, a = w.animals.find((q) => q.pen === 'agro' && q.type === 'goat'), n = Y.goat, s = SQUADS.find((q) => q.key === 'agro'); w.hurtAnimal(a, 999, p, 0, 0); assert.equal(Y.goat, n - 1); assert.equal(w.life.culls.length, 0);
  const c = w.war.camps.agro; c.n = 2; growYard(w, Y, s, 'order', YARD.breed + 1); assert.equal(c.n, 3); assert.equal(Y.goat + Y.hen > 0, true); Y.hen = 0; Y.goat = 0; growYard(w, Y, s, 'order', YARD.breed + 1); assert.equal(c.n, 3, 'порожня загорода людей не годує');
  const w2 = new World({ map, seed: 5 }); w2.addPlayer('p'); Y.hen = 1; assert.ok(w2.load(JSON.parse(JSON.stringify(w.save())))); assert.equal(w2.yards.agro.hen, 1); assert.ok(yardAction(w2, w2.players.get('p'), { key: 'agro', what: 'egg' }).text);
});
