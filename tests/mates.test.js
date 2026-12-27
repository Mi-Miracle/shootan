import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { ITEMS } from '../src/sim/items.js';
import { Host } from '../src/net/host.js';
import { PROTO } from '../src/net/wire.js';
import { progress, taskAct } from '../src/sim/tasks.js';
import { deed } from '../src/sim/journal.js';
import { may, stepMates } from '../src/sim/mates.js';

const map = new ZoneMap(), X = -690, Z = 9000;
/** Двоє навпроти: перший дивиться на другого, 4 м. */
const pair = (pvp = 'duel') => { const w = new World({ map, seed: 5 }); w.online = true; w.rules = { pvp }; const a = w.addPlayer('a', {}), b = w.addPlayer('b', {}); w.life.visit(X, Z); a.name = 'Оля'; b.name = 'Рей'; for (const [p, z] of [[a, Z], [b, Z - 4]]) { p.x = X; p.z = z; p.y = map.terrain.height(X, z); p.yaw = 0; p.pitch = 0; p.haven = null; } b.y = a.y; w.zombies = []; w.animals = []; w.ticks ??= 0; return [w, a, b]; };
const shoot = (w, p) => w.trace(p, p.x, p.y + 1.3, p.z, 0, 0, -1, ITEMS.ak);

test('Без згоди куля гравця не ранить, на дуелі ранить, але не вбиває', () => {
  const [w, a, b] = pair(); let h = shoot(w, a); assert.equal(h.kind, 'flesh'); assert.equal(b.hp, 100);
  w.action('a', { type: 'mate', do: 'duel', id: 'b' }); assert.equal(b.asks.length, 1); assert.ok(!a.duel); w.action('b', { type: 'mate', do: 'yes', id: 'a', kind: 'duel' }); assert.ok(a.duel && b.duel); shoot(w, a); assert.equal(b.hp, 100, 'відлік ще йде');
  w.ticks += 6; for (let i = 0; i < 30 && a.duel; i++) shoot(w, a); assert.ok(b.alive && b.hp >= 20); assert.ok(!a.duel && !b.duel); assert.equal(a.won, 1); const hp = b.hp; shoot(w, a); assert.equal(b.hp, hp, 'після дуелі знову мир');
});
test('Утік із дуелі чи вийшов із гри: програв', () => { for (const how of ['run', 'leave']) { const [w, a, b] = pair(); w.action('a', { type: 'mate', do: 'duel', id: 'b' }); w.action('b', { type: 'mate', do: 'yes', id: 'a' }); if (how === 'run') { b.z -= 90; stepMates(w, b); } else w.leave('b'); assert.equal(a.won, 1); assert.ok(!a.duel); } });
test('Сервер, де нападають: свого гурту й безпечної зони це не стосується', () => {
  const [w, a, b] = pair('on'); assert.ok(may(w, a, b)); b.haven = 'x'; assert.ok(!may(w, a, b)); b.haven = null; w.action('a', { type: 'mate', do: 'team', id: 'b' }); w.action('b', { type: 'mate', do: 'yes', id: 'a' }); assert.equal(a.team, b.team); assert.ok(!may(w, a, b)); w.action('b', { type: 'mate', do: 'leave' }); assert.ok(!a.team && !b.team); for (let i = 0; i < 40 && b.alive && !(b.down > 0); i++) shoot(w, a); assert.ok(b.down > 0, 'спершу падає пораненим'); w.action('b', { type: 'yield' }); assert.ok(!b.alive); assert.equal(b.cause, 'player');
  const [v, c, d] = pair('off'); assert.ok(!may(v, c, d)); v.action('a', { type: 'mate', do: 'duel', id: 'b' }); assert.ok(!d.asks?.length);
});
test('Спільне завдання: рахується разом, платять обом', () => {
  const [w, a, b] = pair(), t = { id: 'x@1.0', by: 'zz', who: 'Хтось', kind: 'hunt', key: 'zombie', title: 'Тест', text: '', n: 4, got: 0, pay: 200, from: 0 }; a.tasks = [t]; deed(w, a, 'zombie'); w.action('a', { type: 'mate', do: 'team', id: 'b' }); w.action('b', { type: 'mate', do: 'yes', id: 'a' }); w.action('a', { type: 'mate', do: 'share', task: t.id }); assert.equal(b.tasks.length, 1); assert.equal(progress(b, b.tasks[0]), 1);
  deed(w, b, 'zombie'); deed(w, a, 'zombie'); assert.equal(progress(a, a.tasks[0]), 3); assert.equal(progress(b, b.tasks[0]), 3); deed(w, b, 'zombie', 1);
  w.life.visit(-690, 10900); const f = w.map.plan.folk?.find?.(() => true) ?? null; if (f) { a.tasks[0].by = b.tasks[0].by = f.id; Object.assign(a, { x: f.x, y: f.y, z: f.z + 1 }); taskAct(w, a, { do: 'finish', with: f.id, id: t.id }); assert.equal(a.tasks.length + b.tasks.length, 0); }
});
test('Жест і гурт видно іншому через сервер, правило теж', () => {
  const H = new Host({ map, pvp: 'on' }), got = [[], []], cs = got.map((l) => H.connect((s) => l.push(JSON.parse(s)))); cs.forEach((c, i) => H.receive(c, JSON.stringify({ hi: PROTO, name: `П${i}`, token: `t${i}`.padEnd(20, 'x') }))); for (let i = 0; i < 12; i++) H.step(); H.receive(cs[0], JSON.stringify({ i: [0, [[0, 0, 0, 0, 0]]], a: [[0, { type: 'emote', k: 'wave' }]] })); H.receive(cs[0], JSON.stringify({ i: [1, [[0, 0, 0, 0, 0]]], a: [[1, { type: 'emote', k: '__proto__' }]] })); for (let i = 0; i < 12; i++) H.step();
  const all = got[1].flatMap((m) => m.e?.p ?? []); assert.ok(all.some(([, s]) => s.emote?.k === 'wave')); assert.ok(got[1].some((m) => m.w?.rules?.pvp === 'on'));
});
