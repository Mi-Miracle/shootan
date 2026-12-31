import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { eyeOf } from '../src/sim/household.js';
import { headX, headZ } from '../src/sim/stance.js';
import { exposure } from '../src/sim/senses.js';
import { packInput, readInput } from '../src/net/wire.js';

const map = new ZoneMap(), press = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, prone: false, lean: 0, fire: false, ads: false }, X = -690, Z = 10900;
const start = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('a', {}); p.x = X; p.z = Z; w.life.visit(X, Z); p.y = map.terrain.height(X, Z); p.yaw = 0; w.zombies = []; w.animals = []; return [w, p]; };
const go = (w, p, s, I) => { for (let i = 0; i < s * 30; i++) w.movePlayer(p, { ...press, ...I }, 1 / 30); };

test('Лежачи: очі біля землі, повзеш поволі, тебе ледь видно, під низьким не встанеш', () => {
  const [w, p] = start(); go(w, p, 1, {}); const seen = exposure(w, p); go(w, p, 1, { prone: true }); assert.ok(p.prone && p.crouched); assert.ok(eyeOf(p) < 0.5); assert.ok(exposure(w, p) < seen * 0.35); const z = p.z; go(w, p, 2, { prone: true, mz: 1 }); assert.ok(z - p.z > 0.8 && z - p.z < 2);
  const h = p.y, roof = { minX: p.x - 1, maxX: p.x + 1, minZ: p.z - 1, maxZ: p.z + 1, minY: h + 0.75, maxY: h + 0.9 }; (map.col.addBox ?? map.col.add).call(map.col, roof); go(w, p, 1, {}); assert.ok(p.prone, 'над головою стеля'); roof.gone = true; go(w, p, 1, {}); assert.ok(!p.prone && !p.crouched);
});
test('Визирнути: голова збоку, тулуб на місці, у стіну не нахилишся', () => {
  const [w, p] = start(); go(w, p, 0.3, {}); const x = p.x; go(w, p, 1, { lean: 1 }); assert.ok(p.lean > 0.95); assert.ok(headX(p) - p.x > 0.4 && Math.abs(headZ(p) - p.z) < 0.01); assert.ok(Math.abs(p.x - x) < 0.05); go(w, p, 1, { lean: 0 }); assert.equal(p.lean, 0);
  const wall = { minX: p.x - 1.2, maxX: p.x - 0.45, minZ: p.z - 1, maxZ: p.z + 1, minY: p.y - 1, maxY: p.y + 3 }; (map.col.addBox ?? map.col.add).call(map.col, wall); go(w, p, 1, { lean: -1 }); assert.ok(Math.abs(p.lean) < 0.05); wall.gone = true;
});
test('Нахил уперед і назад: голова зсувається, ноги на місці, у стіну й лежачи не нахилишся', () => {
  const [w, p] = start(); go(w, p, 0.3, {}); const z = p.z, e = eyeOf(p); go(w, p, 1, { bow: 1 }); assert.equal(p.bow, 1); assert.ok(p.z - headZ(p) > 0.35 && Math.abs(headX(p) - p.x) < 0.01); assert.ok(eyeOf(p) < e - 0.05); assert.ok(Math.abs(p.z - z) < 0.05);
  go(w, p, 1, { bow: -1 }); assert.ok(headZ(p) - p.z > 0.25); go(w, p, 1, {}); assert.equal(p.bow, 0); go(w, p, 1, { prone: true, bow: 1 }); assert.ok(p.prone && !p.bow); go(w, p, 1, {});
  const wall = { minX: p.x - 1, maxX: p.x + 1, minZ: p.z - 1.2, maxZ: p.z - 0.4, minY: p.y - 1, maxY: p.y + 3 }; (map.col.addBox ?? map.col.add).call(map.col, wall); go(w, p, 1, { bow: 1 }); assert.ok(p.bow < 0.05); wall.gone = true;
});
test('Поза доходить до сервера', () => { for (const I of [{ prone: true, lean: -1 }, { bow: 1 }, { bow: -1, lean: 1 }, { lean: 1, crouch: true }, { fire: true }]) { const r = readInput(JSON.parse(JSON.stringify(packInput({ ...press, ...I })))); for (const k of ['prone', 'crouch', 'fire', 'lean', 'bow']) assert.equal(+r[k], +({ ...press, ...I }[k] ?? 0), k); } });
