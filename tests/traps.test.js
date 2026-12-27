import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { TRAPS } from '../src/sim/traps.js';
import { rollZombie } from '../src/sim/zombies.js';

const pen = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) };
const { TRAP_MODELS } = await import('../src/client/traps3d.js');

const map = new ZoneMap(), press = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
const X = -690, Z = 10900; const start = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('a', {}); p.x = X; p.z = Z; w.life.visit(X, Z); p.y = map.terrain.height(X, Z); p.haven = null; p.yaw = 0; p.input = { ...press }; w.zombies = []; w.animals = []; w.happen.next = 1e9; return [w, p]; };
const run = (w, s) => { for (let i = 0; i < s * 30; i++) { w.zombies = w.zombies.filter((z) => z.mine); w.animals = []; w.step(1 / 30); } };
const place = (w, p, item) => { const it = w.make(item); p.gear.carry = it; w.action(p.id, { type: 'use', uid: it.uid }); run(w, 5); const l = [...w.loot.values()].find((q) => q.it.armed && q.it.own === p.id && q.it.item === item); assert.ok(l, `${item} стоїть`); return l; };
const foe = (w, x, z) => { const q = rollZombie(w, x, z); q.kind = 'walker'; q.mine = true; q.hp = 60; q.y = map.terrain.height(x, z); w.zombies.push(q); return q; };

test('Пастки: міна й розтяжка рвуть, капкан тримає, сигналка дзвенить', () => {
  for (const item of Object.keys(TRAPS)) { const [w, p] = start(), l = place(w, p, item), at = { ...l }; assert.ok(p.hp > 95); p.x -= 40; run(w, 3); const heard = []; const emit = w.emit.bind(w); w.emit = (e) => { heard.push(e.type); emit(e); }; const z = foe(w, at.x, at.z); run(w, 1.4);
    if (['landmine', 'tripmine'].includes(item)) { assert.equal(z.state, 'dead', item); assert.ok(heard.includes('boom')); assert.ok(!w.loot.has(l.id)); } if (item === 'beartrap') { assert.ok(z.hp < 60 && !l.it.armed); assert.ok(heard.includes('snap')); } if (item === 'cantrap') { assert.ok(heard.includes('cans')); assert.ok(l.it.armed); } if (item === 'flaretrap') assert.ok([...w.loot.values()].some((q) => q.it.item === 'flare' && q.it.lit)); }
});
test('Через дріт переступають навприсядки, капкан тримає гравця, свою пастку знімають без інструмента', () => {
  const [w, p] = start(), l = place(w, p, 'cantrap'); run(w, 3); p.input = { ...press, crouch: true }; run(w, 0.5); let rang = 0; const emit = w.emit.bind(w); w.emit = (e) => { if (e.type === 'cans') rang++; emit(e); }; p.x = l.x; p.z = l.z; run(w, 0.5); assert.equal(rang, 0); p.input = { ...press }; run(w, 0.6); assert.equal(rang, 1);
  p.action = null; w.takeItem(p, { it: l.it, where: { kind: 'ground', loot: l } }); assert.equal(p.action.type, 'disarm'); run(w, 3); assert.ok(!w.loot.has(l.id)); p.gear.carry = null; const b = place(w, p, 'beartrap'); p.x = X - 5; run(w, 3); p.x = b.x; p.z = b.z; run(w, 0.3); assert.ok(p.snag); assert.ok(p.hp < 90); const x = p.x; p.input = { ...press, mz: 1 }; run(w, 1); assert.ok(Math.abs(p.x - x) < 0.3 && Math.abs(p.z - b.z) < 0.3); run(w, 5); assert.ok(!p.snag);
});
test('Мінні поля стоять біля військових місць, осторонь доріг, і зняте не вертається', () => {
  const M = map.plan.mines; assert.ok(M.length > 100, `${M.length}`); assert.ok(map.plan.props.filter((q) => q.type === 'minesign').length > 20); for (const m of M) assert.ok(!map.plan.onRoad(m.x, m.z, 1, 1, 3));
  const [w, p] = start(), m = M[0]; p.x = m.x + 12; p.z = m.z; w.life.visit(p.x, p.z); w.life.step(1); const L = [...w.loot.values()].filter((l) => l.it.armed && l.spot >= 0); assert.ok(L.length > 5); assert.equal(w.nearbyLoot(p).filter((l) => l.it.armed).length, 0); const n = L.length; w.loot.delete(L[0].id); w.life.sweep(); const d = JSON.parse(JSON.stringify(w.save())), q = new World({ map, seed: 5 }); q.load(d); q.life.visit(p.x, p.z); q.life.step(1); assert.equal([...q.loot.values()].filter((l) => l.it.armed && l.spot >= 0).length, n - 1);
});
test('Моделі пасток: згорнуті й насторожені', () => { for (const k of Object.keys(TRAPS)) for (const id of [k, `${k}_set`]) assert.ok(TRAP_MODELS[id]().length > 2, id); });
