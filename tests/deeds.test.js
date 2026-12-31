import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { Mover, Stunt, blow, clipOf, heading, lay, twist, unpackMoves } from '../src/client/moves.js';
import { DEEDS } from '../src/client/deeds.js';
import { choreOfMan, deedOf } from '../src/sim/deeds.js';
import { ITEMS } from '../src/sim/items.js';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { Host } from '../src/net/host.js';
import { PROTO } from '../src/net/wire.js';

const b = readFileSync(new URL('../public/people/motion.bin', import.meta.url)), D = unpackMoves(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const body = () => ({ hipY: 0.93, b: Object.fromEntries(D.bones.map((n) => [n, new THREE.Object3D()])) });
test('кожна справа має рух, а відрізки лежать у межах кліпу', () => {
  for (const [k, d] of Object.entries(DEEDS)) { assert.ok(d.clip || d.hands || d.gun, k); if (d.clip) { const c = clipOf(d.clip); assert.ok(c, `${k}: ${d.clip}`); if (d.span) assert.ok(d.span[0] < d.span[1] && d.span[1] <= c.len, k); } }
  const acts = new Set(readdirSync(new URL('../src/sim', import.meta.url)).flatMap((f) => [...readFileSync(new URL(`../src/sim/${f}`, import.meta.url), 'utf8').matchAll(/p\.action = \{ type: '(\w+)'/g)].map((m) => m[1]))); assert.ok(acts.size > 12);
  for (const type of acts) { const k = deedOf({ action: { type, item: 'bandage' } }); if (k) assert.ok(DEEDS[k], `${type}: ${k}`); else assert.ok(['fish', 'sleep', 'play', 'raze'].includes(type), `${type}: без руху`); }
  assert.equal(deedOf({ action: { type: 'use', item: 'apple' } }), 'eat'); assert.equal(deedOf({ action: { type: 'use', item: 'bandage' } }), 'dress'); assert.equal(deedOf({ shove: true }), 'push'); assert.equal(deedOf({}), undefined);
  for (const z of [{ state: 'chase', patch: 2 }, { state: 'idle', prey: {}, rob: 1 }, { state: 'idle', job2: true, low: 1 }]) assert.ok(DEEDS[choreOfMan(z)]); assert.equal(choreOfMan({ state: 'idle' }), undefined);
});
test('ноги йдуть туди, куди людина рухається, груди дивляться вперед', () => {
  assert.deepEqual(heading(0, -2, 0), { turn: -0, way: 1 }); const r = heading(2, 0, 0), l = heading(-2, 0, 0), k = heading(0, 2, 0); assert.ok(Math.abs(r.turn + Math.PI / 2) < 1e-6 && Math.abs(l.turn - Math.PI / 2) < 1e-6); assert.equal(k.way, -1); assert.ok(Math.abs(k.turn) < 1e-6);
  const h = body(); h.b.hips.add(h.b.spine); h.b.spine.add(h.b.chest); twist(h, 0.8); h.b.hips.updateMatrixWorld(true); const q = h.b.chest.getWorldQuaternion(new THREE.Quaternion()); assert.ok(Math.abs(q.w) > 0.9999);
});
test('удар влучає тоді, коли б\'є гра, і сам закінчується', () => {
  for (const g of ['fists', 'knife', 'one', 'two']) for (const hard of [false, true]) for (let n = 0; n < 2; n++) { const s = blow(g, hard, n, 0.8), h = body(); assert.ok(clipOf(s.name)); assert.ok(Math.abs(s.when - 0.224) < 1e-9); let t = 0; while (s.step(h, 1 / 60)) { t += 1 / 60; for (const o of Object.values(h.b)) assert.ok(Number.isFinite(o.quaternion.x + o.position.y)); assert.ok(t < 2, g); } }
  for (const it of Object.values(ITEMS)) if (it.melee) assert.ok(['knife', 'one', 'two'].includes(it.grip), it.name);
  const h = body(), s = new Stunt('land', { from: 0.1 }); s.step(h, 0.2, 0); assert.equal(h.b.legL.quaternion.w, 1, 'на ходу ноги не чіпає'); lay(h, 'chat', 1, 1, { part: new Set(['armR']) }); assert.equal(h.b.hips.position.y, 0);
});
test('довга справа тримається на своєму відрізку без ривків', () => {
  const m = new Mover(), old = new Float32Array(71); for (let i = 0; i < 900; i++) { m.play('kneel', 1 / 60, { span: DEEDS.kneel.span, loop: false }); if (i) for (let q = 3; q < 71; q += 4) assert.ok(Math.abs(m.now[q] * old[q] + m.now[q + 1] * old[q + 1] + m.now[q + 2] * old[q + 2] + m.now[q + 3] * old[q + 3]) > 0.985, `кадр ${i}`); old.set(m.now); if (i > 90) assert.ok(m.now[1] < -0.3, 'стоїть на коліні'); }
});
test('онлайн: друзі бачать справу, замах і кидок', () => {
  const host = new Host({ map: new ZoneMap() }), got = { a: [], b: [] }, c = {}; for (const k of ['a', 'b']) { c[k] = host.connect((s) => got[k].push(s)); host.receive(c[k], JSON.stringify({ hi: PROTO, name: k, id: `player-${k}-123456`, token: `token-${k}-1234567890` })); }
  const [p, q] = [...host.world.players.values()]; assert.ok(p && q, got.a.join().slice(0, 200)); q.x = p.x; q.z = p.z; assert.deepEqual(host.view('p', { ...p, action: { type: 'dig' } }).find(([k]) => k === 'deed'), ['deed', 'dig']);
  for (const type of ['windup', 'throw']) { host.route({ type, player: p.id, x: p.x, y: p.y, z: p.z }); assert.ok(c.b.ev.some((e) => e.type === type), type); }
});
