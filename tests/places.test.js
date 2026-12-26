import test from 'node:test';
import assert from 'node:assert/strict';
import { DENS } from '../src/sim/dens.js';
import { World } from '../src/sim/world.js';
import { STEP, generateZone } from '../src/sim/zone.js';
import { Builder, generateWorld } from '../src/sim/worldgen.js';
import { dugaLevels } from '../src/sim/landmarks.js';
import { makeZombie } from '../src/sim/zombies.js';
import { PLAYER, ZOMBIE } from '../src/sim/config.js';

const map = generateZone(), T = map.terrain, S = map.plan.structs;
const fresh = () => { for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); const w = new World({ map, seed: 5 }); return [w, w.addPlayer('p')]; };
const calm = (w) => { w.zombies = []; w.animals = []; w.respawns = []; };
const tele = (w, p, x, z, y = null) => { w.life.visit(x, z); w.life.fresh = true; w.life.wait = 0; Object.assign(p, { x, z, y: y ?? T.height(x, z), vx: 0, vy: 0, vz: 0, hp: 100, bleeding: 0, broken: false, food: 100, water: 100, warmth: 90, stamina: 100, climb: null, climbWait: 0 }); calm(w); };
const go = (w, p, x, z, sec = 6, tol = 0.3) => { for (let i = 0; i < sec * 60; i++) { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < tol) return true; w.setInput('p', { mz: 1, yaw: Math.atan2(-dx, -dz) }); p.stamina = 100; calm(w); w.step(); } return false; };
/** Лізе драбиною l від землі чи поверху до верху й сходить з неї. */
const climb = (w, p, l) => {
  p.climbWait = 0; w.grabLadder(p, l); assert.equal(p.climb, l, 'не вхопився за драбину'); for (let i = 0; i < 60 * 90 && p.climb; i++) { w.setInput('p', { mz: 1, sprint: true, yaw: Math.atan2(l.nx, l.nz) }); p.stamina = 100; calm(w); w.step(); }
  w.setInput('p', {}); for (let i = 0; i < 40; i++) { calm(w); w.step(); } return p.y - l.y1;
};
const built = (s) => { map.focus([s], 99, 1); return map.chunkAt(s.x, s.z).buildings.find((q) => q.type === s.type && q.x === s.x && q.z === s.z); };
const atFoot = (w, p, l) => tele(w, p, l.x + l.nx * 0.5, l.z + l.nz * 0.5, Math.max(l.y0, T.height(l.x + l.nx * 0.5, l.z + l.nz * 0.5)));

test('Драбини: кожен вид споруди з драбинами веде нагору, з верху не скидає', () => {
  const [w, p] = fresh(), seen = new Set(); for (const s of S) {
    const k = `${s.type}|${s.opt.use ?? ''}${s.opt.floors ?? ''}${s.opt.n ?? ''}`; if (s.type === 'duga' || seen.has(k)) continue; seen.add(k); const b = built(s); if (!b?.ladders.length) continue;
    for (const l of b.ladders) { assert.ok(l.rungs > 2 && l.r0 >= l.y0 - 0.4 && l.r0 < l.y0 + 0.6 && l.r0 + l.step * l.rungs > l.y1 - 0.2, `${k}: щаблі не вздовж драбини`); atFoot(w, p, l); const d = climb(w, p, l); assert.ok(d < 0.35 && d > -0.95, `${k}: на верху драбини y відрізняється на ${d.toFixed(2)}`); assert.ok(p.hp > 99, `${k}: впав`); }
  } assert.ok(seen.size > 30);
});
test('Драбини: на острівну вежу теж можна злізти й спуститися', () => {
  const w = new World({ map: generateWorld(), seed: 3 }), p = w.addPlayer('p'), l = w.map.ladders[0]; assert.ok(l); calm(w); Object.assign(p, { x: l.x + l.nx * 0.5, z: l.z + l.nz * 0.5, y: l.y0 }); assert.ok(Math.abs(climb(w, p, l)) < 0.35);
  p.climbWait = 0; w.grabLadder(p, l); for (let i = 0; i < 60 * 30 && p.climb; i++) { calm(w); w.setInput('p', { mz: -1, yaw: 0 }); w.step(); } assert.ok(p.y < l.y0 + 0.4 && p.hp > 99);
});
test('«Дуга»: до самого верху щоглою, містком на сусідню', () => {
  const [w, p] = fresh(), s = S.find((q) => q.type === 'duga'), b = built(s), { n, step } = dugaLevels(s.opt.h), x0 = -(s.opt.n - 1) * s.opt.step / 2, mast = (i) => b.rotXZ?.(x0 + i * s.opt.step, 0) ?? [s.x + x0 + i * s.opt.step, s.z], [mx, mz] = mast(1), up = b.ladders.filter((l) => Math.hypot(l.x - mx, l.z - mz) < 3).sort((a, c) => a.y0 - c.y0);
  assert.equal(up.length, n); tele(w, p, up[0].x, up[0].z + 0.6, b.y + 0.4); for (const [j, l] of up.entries()) { if (j) assert.ok(go(w, p, l.x - Math.sign(l.x - mx) * 1.1, mz - 1.3) && go(w, p, l.x, mz + 1.2) || Math.abs(p.x - l.x) < 1.5, `рівень ${j}`); assert.ok(Math.abs(climb(w, p, l)) < 0.35, `рівень ${j + 1}`);
    if (j === 2) { const [ox, oz] = mast(2), x = p.x, z = p.z; assert.ok(go(w, p, mx, mz - 1.3) && go(w, p, mx + 1.3, mz - 1.1) && go(w, p, mx + 1.6, mz) && go(w, p, ox - 1.6, oz, 25), `місток: ${p.x - mx},${p.z - mz}`); assert.ok(Math.abs(p.y - l.y1) < 0.2); tele(w, p, x, z, l.y1); } }
  assert.ok(p.y - b.y > s.opt.h - 0.3, `${p.y - b.y}`);
});
test('Недобуд, корабель, бункер, кран: усередину й нагору пішки', () => {
  const [w, p] = fresh(), walk = (type, f, start, pts) => { const s = S.find((q) => q.type === type && f(q)), y = T.height(s.x, s.z, true), B = new Builder('x', s.x, y, s.z, s.rot); map.focus([s], 99, 1); tele(w, p, ...B.rotXZ(...start)); for (const [x, z] of pts) assert.ok(go(w, p, ...B.rotXZ(x, z)), `${type}: застряг на ${x},${z}: ${B.rotXZ(0, 0).map((v, i) => [p.x, p.z][i] - v)} y ${p.y - y}`); return p.y - y; };
  const u = S.find((q) => q.type === 'unfinished'), sx = -u.opt.bays * 3 + 3, zf = 6, F = u.opt.floors - 1; const y = walk('unfinished', () => true, [sx, zf + 3], Array.from({ length: F }, () => [[sx - 0.69, zf - 0.8], [sx - 0.69, zf - 3.5], [sx + 0.69, zf - 3.5], [sx + 0.69, zf - 0.8]]).flat()); assert.ok(y > F * 3, `${y}`);
  walk('bunker', (q) => q.opt.kind === 'bar', [-5, 9], [[-5, 5.6], [-5, 3], [-3.4, 1.6], [-3.2, -2], [-0.8, -2]]); walk('bunker', (q) => q.opt.kind === 'lab', [-8, 9], [[-8, 5.6], [-8, 3], [-6.4, 1.6], [-6.2, -2], [-3.8, -2]]); assert.ok(walk('ship', () => true, [-11, 9], [[-11, 5.8], [-11, 3], [-11, 0]]) > 0.2);
  // Драбиною на стрілу крана й до її кінця
  const c = S.find((q) => q.type === 'crane'), b = built(c), B = new Builder('x', c.x, b.y, c.z, c.rot); atFoot(w, p, b.ladders[0]); climb(w, p, b.ladders[0]); assert.ok(go(w, p, ...B.rotXZ(1.6, 0)) && go(w, p, ...B.rotXZ(26, 0), 20)); assert.ok(p.y - b.y > c.opt.h - 0.2);
});
test('Схованки вздовж доріг: часті, сухі, на верх можна застрибнути, зомбі не дістає', () => {
  // Підземні сховки (dens.js) не рахуємо: у них ховаються всередині, це перевіряє shelter.test.js
  const R = S.filter((s) => s.opt.roadside && !DENS[s.type]), km = map.roads.filter((r) => !r.street && r.kind !== 'rail').reduce((a, r) => a + r.pts.slice(1).reduce((q, c, i) => q + Math.hypot(c[0] - r.pts[i][0], c[1] - r.pts[i][1]), 0), 0) / 1000; assert.ok(R.length / km > 4.5, `${R.length} на ${km | 0} км`);
  const kinds = new Set(R.map((s) => s.type)); assert.ok(kinds.size >= 9); for (const s of R) assert.ok(T.height(s.x, s.z) > 1.8);
  for (const t of kinds) { // сходинки не вищі за стрибок з перелізанням
    const s = R.find((q) => q.type === t), b = built(s), g = T.height(s.x, s.z), H = b.boxes.filter((o) => !o.ghost && Math.min(o.maxX - o.minX, o.maxZ - o.minZ) > 0.3).map((o) => ({ ...o, top: o.maxY - g })), ok = new Set(H.filter((o) => o.top < 1.52)); for (let i = 0; i < 9; i++) for (const o of H) if ([...ok].some((q) => q.top > 0.5 && o.top - q.top < 1.5 && o.minX - q.maxX < 0.7 && q.minX - o.maxX < 0.7 && o.minZ - q.maxZ < 0.7 && q.minZ - o.maxZ < 0.7)) ok.add(o);
    const top = Math.max(...[...ok].map((o) => o.top)); assert.ok(top > ZOMBIE.reachUp + 0.1, `${t}: верх ${top.toFixed(2)}`);
  }
  // Справжній стрибок на плити й зомбі внизу
  const [w, p] = fresh(), s = R.find((q) => q.type === 'slabs'), b = built(s), B = new Builder('x', s.x, b.y, s.z, s.rot), [x, z] = B.rotXZ(0, 3.2); tele(w, p, x, z); const jump = (to) => { const [cx, cz] = B.rotXZ(0, to), y0 = p.y; for (let i = 0; i < 300 && !(p.grounded && p.y - y0 > 0.9); i++) { w.setInput('p', { mz: 1, jump: i > 60 && i % 40 < 3, yaw: Math.atan2(p.x - cx, p.z - cz) }); p.stamina = 100; calm(w); w.step(); } return p.y - y0 > 0.9; };
  assert.ok(jump(1), `не застрибнув: ${p.y - b.y}`);
  w.setInput('p', {}); for (let i = 0; i < 60; i++) { calm(w); w.step(); } assert.ok(jump(-1), 'не переліз на вищий стос'); w.zombies.push(makeZombie(w, x, z)); assert.equal(w.zombies.length, 1); p.hp = 100; for (let i = 0; i < 60 * 12; i++) w.step(); assert.equal(p.hp > 99, true, `здоров'я ${p.hp}`);
});
test('Кімнати: меблі не перегороджують прохід', () => {
  const r = PLAYER.radius ?? 0.3, c = 0.2, bad = []; for (const f of [(s) => s.type === 'panel' && s.opt.floors === 5, (s) => s.type === 'hall' && s.opt.use === 'school', (s) => s.opt.use === 'kinder', (s) => s.opt.use === 'hospital', (s) => s.opt.use === 'hotel', (s) => s.opt.use === 'lab', (s) => s.opt.use === 'barracks', (s) => s.opt.use === 'office']) {
    const s = S.find(f), b = built(s), I = b.inside; for (let k = 0; k < Math.min(3, s.opt.floors); k++) {
      const y = b.y + 0.15 + k * 3, nx = Math.floor((I.maxX - I.minX) / c), nz = Math.floor((I.maxZ - I.minZ) / c), free = new Uint8Array(nx * nz), L = b.boxes.filter((o) => !o.ghost && o.maxY > y + 1.3 && o.minY < y + 1.7);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = I.minX + (i + 0.5) * c, z = I.minZ + (j + 0.5) * c; free[j * nx + i] = L.every((o) => Math.hypot(Math.max(o.minX - x, 0, x - o.maxX), Math.max(o.minZ - z, 0, z - o.maxZ)) > r - 0.04) ? 1 : 0; }
      const comps = []; for (let q = 0; q < free.length; q++) if (free[q] === 1) { const st = [q]; free[q] = 2; let n = 0; while (st.length) { const a = st.pop(), i = a % nx; n++; for (const e of [i ? a - 1 : -1, i < nx - 1 ? a + 1 : -1, a - nx, a + nx]) if (e >= 0 && e < free.length && free[e] === 1) { free[e] = 2; st.push(e); } } comps.push(n * c * c); }
      comps.sort((a, d) => d - a); const total = comps.reduce((a, d) => a + d, 0); const parts = s.type === 'panel' ? s.opt.sections : 1; if (comps.slice(parts).some((n) => n > 7)) bad.push(`${s.type} ${s.opt.use ?? ''} поверх ${k + 1}: ${comps.slice(0, 5).map((n) => n.toFixed(1))} з ${total | 0} м²`);
    } } assert.deepEqual(bad, []);
});
test('Нові місця: на суші, є дорога, ділянка вкладається в межі номерів', () => {
  const P = map.places.filter((p) => p.plan); assert.equal(P.length, 10); for (const p of P) { const L = S.filter((s) => Math.hypot(s.x - p.x, s.z - p.z) < p.r); assert.ok(L.length >= 12, `${p.name}: ${L.length}`); for (const s of L) assert.ok(T.height(s.x, s.z) > 2, `${p.name}: ${s.type} у воді`); assert.ok(map.roads.some((r) => !r.street && r.pts.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < p.r + 60)), `${p.name}: без дороги`); const ch = map.build(map.index(p.x, p.z)); assert.ok(ch.breakables.length < STEP && ch.lootSpots.length < STEP && ch.lootSpots.length > 10); }
});
