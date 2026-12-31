import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { LABS } from '../src/sim/config.js';
import { POOL, tunnelMouths } from '../src/sim/tunnels.js';
import { drained, surfaceAt } from '../src/sim/water.js';
import { labAt } from '../src/sim/labs.js';

const map = new ZoneMap(), T = map.terrain;
const start = (i) => { for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); const w = new World({ map, seed: 5 }), p = w.addPlayer('p'), [x, z] = tunnelMouths[i]; w.life.visit(x, z); w.life.fresh = true; Object.assign(p, { x, z, y: T.height(x, z), hp: 100, food: 100, water: 100, warmth: 90 }); w.weather.rain = 0; return [w, p]; };
const calm = (w) => { w.zombies = []; w.animals = []; }, open = (w) => { for (const o of Object.values(map.breakables)) if (/^lab(door|code)$/.test(o.kind)) { w.broken.add(o.id); for (const c of o.cols) c.gone = true; } };
const go = (w, p, x, z, { sec = 30, tol = 0.5, crouch = false, pitch = 0, quiet = true } = {}) => { for (let i = 0; i < sec * 60; i++) { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < tol) return true; w.setInput('p', { mz: 1, crouch, pitch, yaw: Math.atan2(-dx, -dz) }); p.stamina = 100; if (quiet) calm(w); w.step(); } return false; };

test('Колектор: з вулиці сходами вниз, під містом від краю до краю, і там своє небо', () => {
  const [w, p] = start(0), Z = p.z - 175 + 150 + 0, row = p.z - 7 - 18, mid = p.x; calm(w); open(w); const ground = p.y;
  assert.equal(map.buildingAt(mid, row, ground), undefined, 'на вулиці над колектором ти просто неба');
  assert.ok(go(w, p, mid, p.z - 7 - 8), `сходи: ${p.x} ${p.y} ${p.z}`); assert.ok(p.y < ground - 5.5); assert.ok(go(w, p, mid, row)); assert.equal(labAt(w, p.x, p.y, p.z)?.lab, 'pripyat');
  for (const x of [mid + 60, mid + 130, -6400, -6390, -6310, -6300]) assert.ok(go(w, p, x, row, { sec: 60, tol: 1 }), `спинився на ${p.x - mid} ${p.y}`), assert.ok(p.y < ground - 5, `випав нагору на ${p.x}`);
});
test('Затоплений відрізок: на плаву, під балкою лише пірнувши, без повітря тонеш, а насоси відкачують', () => {
  const [w, p] = start(1), hx = p.x, row = p.z - 7 - 18, y0 = map.buildings.find((b) => b.type === 'tunnel' && b.pools).y; calm(w); open(w); assert.ok(go(w, p, hx, p.z - 7 - 8)); assert.ok(go(w, p, hx, row));
  assert.ok(go(w, p, hx + 45, row, { sec: 60 }), `${p.x - hx} ${p.y - y0}`); assert.equal(p.swim, 1); assert.ok(Math.abs(p.y - (y0 + POOL.hi - 1.3)) < 0.1); assert.ok(!go(w, p, hx + 66, row, { sec: 15 }), 'балка не пускає поверху');
  assert.ok(go(w, p, hx + 54, row, { sec: 15 })); assert.ok(go(w, p, hx + 56, row, { sec: 15, crouch: true, pitch: -0.8 })); assert.equal(p.swim, 2); const air = p.breath; assert.ok(go(w, p, hx + 66, row, { sec: 20, crouch: true }), `${p.x - hx} ${p.y - y0}`); assert.ok(p.breath < air); for (let i = 0; i < 180; i++) { w.setInput('p', {}); calm(w); w.step(); } assert.equal(p.swim, 1); assert.ok(p.breath > 90); assert.ok(p.wet > 0.8);
  p.breath = 0; p.hp = 100; for (let i = 0; i < 120; i++) { w.setInput('p', { crouch: true, pitch: -0.5 }); calm(w); w.step(); } assert.ok(p.hp < 95, 'тоне'); p.hp = 100;
  assert.ok(go(w, p, hx + 100, row, { sec: 40 }), `вибрався на сухе: ${p.x - hx} ${p.y - y0}`); assert.equal(p.swim, 0);
  w.labs = { pripyat: { on: w.time + LABS.power, t: 0, n: 0 } }; assert.equal(drained(w, 'pripyat'), 0); w.labs.pripyat.on -= LABS.power / 2; assert.equal(drained(w, 'pripyat'), 1); assert.ok(surfaceAt(w, hx + 45, row, y0) < y0 - 0.5); assert.ok(go(w, p, hx + 60, row, { sec: 40, crouch: true })); assert.equal(p.swim, 0, 'воду відкачано'); p.hp = 100; assert.ok(go(w, p, hx + 5, row, { sec: 60 }));
});
test('У колекторі живуть мутанти й щури, і знову з\'являються не одразу', () => {
  const [w, p] = start(2); w.zombies = []; w.animals = []; p.cheat = { god: true, ghost: true }; for (let i = 0; i < 90; i++) w.step(); const mine = w.zombies.filter((z) => z.lair?.startsWith('lab:pripyat')), rats = w.animals.filter((a) => a.type === 'rat'); assert.ok(mine.length > 2); assert.ok(rats.length > 4); assert.ok(rats.every((a) => a.y < p.y - 4), 'щури внизу');
  for (const z of mine) z.state = 'dead'; w.zombies = w.zombies.filter((z) => !mine.includes(z)); for (let i = 0; i < 90; i++) w.step(); assert.equal(w.zombies.filter((z) => z.lair?.startsWith('lab:pripyat')).length, 0);
});
test('Дно річки: затонуле лежить у глибокому, з балоном і ластами до нього легше', () => {
  const l = map.plan.structs.filter((s) => s.type === 'sunken'); assert.ok(l.length > 30); for (const s of l) assert.ok(T.height(s.x, s.z) < -2.4, `мілко: ${s.x} ${s.z}`);
  const s = l[0], w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.life.visit(s.x, s.z); w.life.fresh = true; w.life.update?.(0.1, [p]); const put = () => Object.assign(p, { x: s.x + 6, y: -2.6, z: s.z + 6, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, breath: 100, stamina: 100 });
  const dive = (sec) => { put(); for (let i = 0; i < sec * 60; i++) { calm(w); p.hp = 100; p.warmth = 100; w.setInput('p', { crouch: true, mz: 1, yaw: 0, pitch: 0 }); w.step(); } return Math.hypot(p.x - s.x - 6, p.z - s.z - 6); };
  const bare = dive(3), low = p.breath; assert.equal(p.swim, 2); assert.ok(low < 97, `подих ${low}`); p.gear.feet = w.make('flippers'); const fins = dive(3); assert.ok(fins > bare * 1.2, `ласти: ${fins} проти ${bare}`);
  p.gear.back = w.make('scuba'); p.gear.back.att.airtank = w.make('airtank'); dive(3); assert.ok(p.breath < 97, 'без маски балон не дихає'); p.gear.face = w.make('divemask'); dive(3); assert.equal(p.breath, 100); assert.ok(p.lung > 0.9 && p.lung < 1);
  const old = w.save(); delete old.dug; const cell = map.index(s.x, s.z); const id = Object.keys(map.breakables).map(Number).find((k) => Math.floor(k / 16384) === cell); if (id !== undefined) { old.broken = [id]; const w2 = new World({ map, seed: 5 }); assert.ok(w2.load(old)); assert.ok(!w2.broken.has(id), 'номер зі старої мапи забуто'); old.dug = 1; const w3 = new World({ map, seed: 5 }); w3.load(old); assert.ok(w3.broken.has(id)); }
});
test('Плавання: з берега на глибоке вода підіймає й тримає, Ctrl тягне вниз, відпустив чи стрибок: нагорі', () => {
  const s = map.plan.structs.find((o) => o.type === 'sunken'); let bank; for (let r = 10; !bank && r < 400; r += 2) for (let a = 0; !bank && a < 6.28; a += 0.2) { const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (T.height(x, z) > 0.5) bank = [x, z]; }
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.life.visit(...bank); w.life.fresh = true; Object.assign(p, { x: bank[0], z: bank[1], y: T.height(...bank), vx: 0, vy: 0, vz: 0 });
  const run = (sec, input) => { for (let i = 0; i < sec * 60; i++) { calm(w); p.hp = 100; p.warmth = 100; w.setInput('p', { yaw: Math.atan2(p.x - s.x, p.z - s.z), ...input }); w.step(); } }, afloat = (why) => { assert.equal(p.swim, 1, why); assert.ok(Math.abs(p.y + 1.3) < 0.06, `${why}: ${p.y}`); };
  run(14, { mz: 1 }); assert.ok(T.height(p.x, p.z) < -2.4, 'дійшов до глибокого'); afloat('пливе, а не йде по дну'); run(3, {}); afloat('стоїть на місці й не тоне');
  run(1.5, { crouch: true, sink: true }); assert.equal(p.swim, 2); const deep = p.y; assert.ok(deep < -2.2, `Ctrl тягне вниз: ${deep}`); run(1, { crouch: true }); assert.ok(Math.abs(p.y - deep) < 0.6, 'відпустив Ctrl: тримається на глибині');
  run(3, { jump: true }); afloat('стрибок підіймає'); run(1.5, { crouch: true, sink: true }); run(4, {}); afloat('сам спливає'); run(1.5, { crouch: true, sink: true }); run(3, { crouch: true, mz: 1, pitch: 1.2 }); afloat('виплив, дивлячись угору');
  Object.assign(p, { y: 4, vy: 0, swim: 0 }); w.drainEvents?.(); run(4, {}); assert.equal(p.hp, 100); afloat('стрибнув із висоти');
  run(60, { mz: 1, yaw: Math.atan2(p.x - bank[0], p.z - bank[1]) }); assert.equal(p.swim, 0, 'вийшов на берег'); assert.ok(p.y > 0);
});
