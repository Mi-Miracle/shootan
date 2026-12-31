import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ITEMS, LOOT_TABLES } from '../src/sim/items.js';
import { BLAST, TICK } from '../src/sim/config.js';
import { STORES } from '../src/sim/boxes.js';
import { RECIPES } from '../src/sim/recipes.js';
import { KITS } from '../src/sim/cheats.js';
import { smoked } from '../src/sim/blasts.js';
import { JUNK, KEEPSAKES, LORE, PLACES, SUNDRIES, SUNDRY_LOOT, SUNDRY_SHARE } from '../src/sim/sundries.js';

// Моделі малюють етикетки на полотні: у Node замість нього порожня підробка.
const pen = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) };
{ const { readFileSync } = await import('node:fs'), { unpackGuns } = await import('../src/client/gunkit.js'), b = readFileSync(new URL('../public/guns/guns.bin', import.meta.url)); unpackGuns(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
const { MODELS, itemModel } = await import('../src/client/items3d.js');
const { SUNDRY_HOLD, SUNDRY_LABELS, SUNDRY_MODELS, SUNDRY_POSE } = await import('../src/client/sundries3d.js');

const fresh = () => { const w = new World({ seed: 5 }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.respawns = []; w.animalRespawns = []; w.storm.t = 1e9; w.weather.rain = 0; w.loot.clear(); return [w, p]; };
/** Ставить гравця на рівне сухе місце: де він з'явився, залежить від випадку, а пляшка в море не горить. */
const ashore = (w, p) => { const h = (x, z) => w.map.terrain.height(x, z); for (let i = 0; i < 6000; i++) { const x = p.x + Math.cos(i * 2.4) * i * 0.3, z = p.z + Math.sin(i * 2.4) * i * 0.3; if (h(x, z) > 2 && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => Math.abs(h(x + Math.cos(k) * 9, z + Math.sin(k) * 9) - h(x, z)) < 0.7) && !w.map.col.near(x, z, 9).length) return Object.assign(p, { x, z, y: h(x, z) }); } };
const run = (w, s, f) => { for (let i = 0; i < s / TICK; i++) { w.step(TICK); f?.(); } };
const have = (w, p, id, n = 1) => { const it = w.make(id, n); w.giveOrDrop(p, it); return it; };
const pack = (w, p) => { p.gear.back = w.make('milpack'); p.gear.body = w.make('milcoat'); };
const use = (w, p, it) => { w.action(1, { type: 'use', uid: it.uid }); run(w, (ITEMS[it.item].time ?? 4) + 0.5); };
const count = (w, p, id) => { let n = 0; const walk = (o) => { if (!o || typeof o !== 'object') return; if (o.item === id) n += o.count ?? 1; Object.values(o).forEach(walk); }; walk(p.gear); for (const l of w.loot.values()) walk(l.it); return n; };
const throwIt = (w, p, id, pitch = 0) => { have(w, p, 'matches', 5); p.gear.carry = w.make(id); p.held = null; w.setInput(1, { yaw: 0, pitch }); w.step(TICK); w.action(1, { type: 'throw' }); };

test('Кожна нова річ має модель, хват і місце, де її знайти', () => {
  const found = new Set(Object.values(LOOT_TABLES).flat().map(([i]) => i)), made = new Set(Object.values(RECIPES).flatMap((r) => [r.out?.[0], ...(r.extra ?? []).map(([i]) => i)]));
  for (const id of Object.keys(SUNDRIES)) { assert.ok(ITEMS[id]?.name, id); assert.ok(MODELS[id] || SUNDRY_MODELS[id], `модель ${id}`); assert.ok(SUNDRY_HOLD[id], `хват ${id}`); assert.ok(found.has(id) || made.has(id) || ITEMS[id].kind === 'quest' || id === 'keyfob', `ніде взяти ${id}`); }
  for (const id of [...Object.keys(SUNDRY_POSE), ...Object.keys(SUNDRY_HOLD)]) assert.ok(ITEMS[id], id);
  for (const [k, rows] of Object.entries(LOOT_TABLES)) for (const [i, n] of rows) assert.ok(ITEMS[i] && n > 0, `${k}: ${i}`);
  assert.ok(40 + Object.keys(SUNDRY_LABELS).length <= 100, 'етикетки вміщаються в атлас 10×10'); for (const K of Object.values(KITS)) for (const [i] of K.items ?? []) assert.ok(ITEMS[i], i);
});
test('Моделі нових речей: справжні розміри, лежать на підлозі', () => {
  for (const id of Object.keys(SUNDRIES)) { let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const g of SUNDRY_MODELS[id]()) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i]), id); lo[i % 3] = Math.min(lo[i % 3], a[i]); hi[i % 3] = Math.max(hi[i % 3], a[i]); } } const s = hi.map((v, i) => v - lo[i]), big = Math.max(...s); assert.ok(big > 0.015 && big < 0.6, `${id}: ${s.map((v) => v.toFixed(3))}`); if (ITEMS[id].kind !== 'att') assert.ok(lo[1] > -0.012 && lo[1] < 0.02, `${id} висить чи провалюється: ${lo[1].toFixed(3)}`); }
});
test('Новинки не витісняють старого: частка в кожній таблиці така, як записано', () => {
  for (const [t, share] of Object.entries(SUNDRY_SHARE)) { const rows = LOOT_TABLES[t], mine = new Set(SUNDRY_LOOT[t].map(([i]) => i)), sum = (l) => l.reduce((s, r) => s + r[1], 0), part = sum(rows.slice(-SUNDRY_LOOT[t].length)) / sum(rows); assert.ok(mine.size && Math.abs(part - share) < 0.12, `${t}: ${part.toFixed(2)} проти ${share}`); }
  for (const t of Object.keys(PLACES)) assert.ok(LOOT_TABLES[t].length > 8, t);
});
test('Книга вчить назавжди, вдруге її не читають, збереження пам\'ятає', () => {
  const [w, p] = fresh(); pack(w, p); use(w, p, have(w, p, 'bookcraft')); assert.ok(p.know.craft && p.deeds.book === 1); w.drainEvents(); use(w, p, have(w, p, 'bookcraft')); assert.equal(p.deeds.book, 1);
  for (const k of Object.keys(LORE)) assert.ok(Object.values(SUNDRIES).some((d) => d.teach === k), k);
  use(w, p, have(w, p, 'teddy')); assert.ok(p.trove.teddy); use(w, p, have(w, p, 'teddy')); assert.equal(p.deeds.keep, 1); assert.ok(KEEPSAKES.length >= 14);
  const v = new World({ seed: 5 }); v.load(JSON.parse(JSON.stringify(w.save()))); const q = v.players.get(1) ?? v.addPlayer(1); assert.ok(q.know.craft && q.trove.teddy);
});
test('Мотлох розбирається на деталі, для приладів треба викрутка', () => {
  const [w, p] = fresh(); pack(w, p); const it = have(w, p, 'phone'); use(w, p, it); assert.equal(count(w, p, 'phone'), 1, 'без викрутки ніяк'); have(w, p, 'screwdriver'); w.action(1, { type: 'use', uid: it.uid }); run(w, 6);
  assert.equal(count(w, p, 'phone'), 0); for (const [i, n] of ITEMS.phone.yields) assert.ok(count(w, p, i) >= n, i); for (const k of JUNK) for (const [i] of ITEMS[k].yields) assert.ok(ITEMS[i], i);
});
test('Відмички відчиняють замкнене тихо й іноді ламаються', () => {
  const [w, p] = fresh(); pack(w, p); let opened = 0, snapped = 0; const kind = Object.keys(STORES).find((k) => STORES[k].tool), safes = Object.values(w.map.breakables).filter((o) => STORES[o.kind]?.tool && !o.ruin); assert.ok(kind && safes.length, 'сейфи є');
  for (const o of safes.slice(0, 40)) { const n = count(w, p, 'lockpick'); if (n < 3) have(w, p, 'lockpick', 5); const was = count(w, p, 'lockpick'); Object.assign(p, { x: o.x, z: o.z + 0.9, y: o.y, action: null }); w.startOpen(p, o); assert.ok(p.action?.pick); w.finishOpen(p, o.id, true); p.action = null; if (w.boxes.has(o.id)) opened++; if (count(w, p, 'lockpick') < was) snapped++; }
  assert.ok(opened > 0, `відчинено ${opened}`); assert.equal(opened + snapped, Math.min(40, safes.length));
});
test('Граната рве, петарда лише гримить, пляшка горить, а шашка ховає', () => {
  let [w, p] = fresh(); const far = (o, d) => Object.assign(o, { x: p.x, z: p.z - d, y: w.map.terrain.height(p.x, p.z - d) });
  throwIt(w, p, 'grenade', 0.3); const l = [...w.loot.values()].find((q) => q.it.item === 'grenade'); assert.ok(l?.fuse > 0, 'летить із запалом'); assert.ok(!w.nearbyLoot(p).includes(l), 'її не підібрати'); run(w, BLAST.grenade.fuse + 0.3); assert.ok(w.drainEvents().some((e) => e.type === 'boom' && e.kind === 'grenade')); assert.ok(![...w.loot.values()].some((q) => q.it.item === 'grenade'));
  p.hp = 100; p.cheat = undefined; throwIt(w, p, 'petard', -1.2); run(w, BLAST.petard.fuse + 0.5); assert.ok(p.hp > 95, 'петарда не ранить'); assert.ok(w.drainEvents().some((e) => e.type === 'boom'));
  [w, p] = fresh(); ashore(w, p); p.hp = 100; throwIt(w, p, 'molotov', -1.2); run(w, 2); assert.equal(w.blazes.length, 1); Object.assign(p, { x: w.blazes[0].x, z: w.blazes[0].z, y: w.blazes[0].y }); run(w, 1); assert.ok(p.hp < 95, 'у своєму вогні гарячо'); far(p, 60); run(w, BLAST.molotov.burn + 1); assert.equal(w.blazes.length, 0);
  [w, p] = fresh(); ashore(w, p); throwIt(w, p, 'smokecan', -1.2); run(w, BLAST.smokecan.fuse + 5); assert.equal(w.smokes.length, 1); const s = w.smokes[0]; assert.ok(smoked(w, { x: s.x - 12, y: s.y, z: s.z }, { x: s.x + 12, y: s.y, z: s.z })); assert.ok(!smoked(w, { x: s.x - 12, y: s.y, z: s.z + 20 }, { x: s.x + 12, y: s.y, z: s.z + 20 })); run(w, BLAST.smokecan.last); assert.equal(w.smokes.length, 0);
});
test('Без вогню пляшку не кинути', () => { const [w, p] = fresh(); for (const k of Object.keys(p.gear)) p.gear[k] = null; p.gear.carry = w.make('molotov'); p.held = null; w.step(TICK); w.action(1, { type: 'throw' }); assert.equal(p.gear.carry?.item, 'molotov'); });
test('Кожна річ у грі має модель, яка справді будується: інакше блокнот чи сумка завмирають на ній', async () => {
  const { readFileSync } = await import('node:fs'), { unpack } = await import('../src/client/people.js'), f = readFileSync(new URL('../public/people/people.bin', import.meta.url)); unpack(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
  const bad = []; for (const id of Object.keys(ITEMS)) try { itemModel({ item: id, att: {}, count: 1, uid: 1 }); } catch (e) { bad.push(`${id}: ${e.message}`); } assert.deepEqual(bad, []);
});
test('Моделі заряджених магазинів будуються для кожного набою', () => { for (const [id, d] of Object.entries(ITEMS)) if (d.cap) assert.ok(itemModel({ item: id, uid: 1, ammo: d.cap, att: {} }), id); });
