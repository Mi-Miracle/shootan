import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { LABS, PLAYER, TICK } from '../src/sim/config.js';
import { LAB_SITES, codeOf, isLabDoor, labAt, powered } from '../src/sim/labs.js';

const map = new ZoneMap(), spots = map.plan.structs.filter((s) => s.type === 'lab' || s.type === 'sarcophagus');
const enter = (s) => { const w = new World({ map, seed: 7 }), p = w.addPlayer('a'); w.storm.t = 1e9; w.happen.next = 1e9; map.focus([{ x: s.x, z: s.z }], 9); const b = [...map.chunks.values()].flatMap((c) => c.buildings).find((q) => q.lab && q.x === s.x && q.z === s.z); return [w, p, b]; };
const items = (b) => Object.values(map.breakables).filter((o) => o.kind?.startsWith('lab') && labAt({ map }, o.x, o.y + 1, o.z) === b);
/** Усе, куди можна дійти пішки з точки: сітка 0.4 м, кожен крок робить справжня фізика гравця. */
function flood(b, x, z, y) {
  const I = b.inside, H = b.hatch, on = (q) => (H && Math.hypot(q.x - H.x, q.z - H.z) < 13) || (q.x > I.minX && q.x < I.maxX && q.z > I.minZ && q.z < I.maxZ && (!b.deep || q.y < b.y + 3));
  const seen = new Set(), S = 0.4, key = (q) => `${Math.round(q.x / S)}|${Math.round(q.z / S)}|${Math.round(q.y / 0.8)}`, out = [], line = [{ x, y, z }]; seen.add(key(line[0]));
  while (line.length && out.length < 90000) { const q = line.pop(); out.push(q); for (let i = 0; i < 8; i++) { const c = { ...q, vx: Math.sin(i * Math.PI / 4) * 3, vz: Math.cos(i * Math.PI / 4) * 3, vy: 0, grounded: true }; for (let k = 0; k < 5; k++) map.col.move(c, PLAYER.radius, PLAYER.height, PLAYER.step, PLAYER.gravity, 1 / 30); if (c.y < q.y - 1.2 || !on(c)) continue; const n = key(c); if (!seen.has(n)) { seen.add(n); line.push({ x: c.x, y: c.y, z: c.z }); } } }
  return out;
}
test('Лабораторії: чотири під землею й блок ЧАЕС, у кожної двері, рубильник, записка', () => {
  assert.equal(spots.length, 5); for (const s of spots) { const [, , b] = enter(s), o = items(b); assert.ok(o.some((q) => q.kind === 'labcode'), s.opt?.key); assert.ok(o.some((q) => q.kind === 'labpower')); assert.ok(b.notes.length >= 2); assert.match(codeOf(b.lab), /^\d{4}$/); }
});
for (const s of spots) test(`Лабораторії: ${s.opt?.key ?? 'ЧАЕС'}: усюди можна дійти пішки, а без коду до кодових кімнат ні`, () => {
  const [w, , b] = enter(s), doors = items(b).filter((o) => isLabDoor(o.kind)), gone = (o, v) => { for (const c of o.cols) c.gone = v; };
  for (const d of map.doors ?? []) if (labAt(w, d.x, (d.y ?? b.y) + 0.5, d.z) === b || Math.hypot(d.x - b.x, d.z - b.z) < 12) for (const c of d.cols ?? (d.col ? [d.col] : [])) c.gone = true;
  for (const o of doors) gone(o, o.kind === 'labdoor'); const st = b.deep ? { x: b.hatch.x, z: b.hatch.z } : null, a = st ? [st.x, st.z, map.terrain.height(st.x, st.z)] : [b.notes[0][0], b.notes[0][2] - 0, b.y + 0.1];
  const hit = (l, [x, y, z], r = 2.2) => l.some((q) => Math.abs(q.y - y) < 1.6 && Math.hypot(q.x - x, q.z - z) < r);
  const shut = flood(b, ...a), dark = b.notes.concat(items(b).filter((o) => o.kind === 'labpower').map((o) => [o.x, o.y, o.z])); for (const n of dark) assert.ok(hit(shut, n), `без коду не дійти до записки чи рубильника ${n.map(Math.round)}`);
  for (const o of doors) gone(o, true); const all = flood(b, ...a); assert.ok(all.length > shut.length + 50, 'за кодовими дверима нічого немає'); const miss = [...b.lair.list, ...b.loot.map((l) => [l.x, l.y, l.z])].filter((n) => !hit(all, n)); for (const o of doors) gone(o, false); assert.deepEqual(miss.map((n) => n.map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))), []);
});
test('Лабораторії: темно й порожньо, доки не ввімкнути рубильник; код із записки відчиняє двері', () => {
  const [w, p, b] = enter(spots.find((s) => s.type === 'lab')), code = items(b).find((o) => o.kind === 'labcode'), sw = items(b).find((o) => o.kind === 'labpower'); Object.assign(p, { x: code.x + 0.9, z: code.z + 0.3, y: code.y, cheat: { god: true, ghost: true } });
  for (let i = 0; i < 60; i++) w.step(TICK); assert.ok(w.zombies.filter((z) => z.lair === `lab:${b.lab}`).length >= 5); assert.ok(w.zombies.filter((z) => z.lair).every((z) => z.y < map.terrain.height(z.x, z.z) - 1)); const note = [...w.loot.values()].find((l) => l.it.item === 'labnote'); assert.equal(note.it.lab, b.lab);
  const type = (c) => { w.drainEvents(); w.action(p.id, { type: 'labcode', id: code.id, code: c }); return w.drainEvents(); }; Object.assign(p, { x: code.x + 0.9, z: code.z + 0.3, y: code.y });
  type(codeOf(b.lab)); assert.ok(!w.broken.has(code.id), 'без струму замок не працює'); w.labs[b.lab].on = w.time + LABS.power; assert.ok(powered(w, b.lab)); type(codeOf(b.lab) === '1111' ? '2222' : '1111'); assert.ok(!w.broken.has(code.id)); w.ticks += 1e4; type(codeOf(b.lab)); assert.ok(w.broken.has(code.id)); assert.ok(sw);
  p.gear.hands = w.make('labnote', 1, { lab: b.lab }); const v = new World({ map, seed: 7 }); v.load(JSON.parse(JSON.stringify(w.save()))); assert.ok(v.broken.has(code.id)); assert.ok(powered(v, b.lab));
});
