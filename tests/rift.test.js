import test from 'node:test';
import { safeSpot } from '../src/sim/shelter.js';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { ITEMS } from '../src/sim/items.js';
import { TICK, RIFT, HUNT } from '../src/sim/config.js';
import { RIFTS, dazed, fieldAt, gifts, lullOf, nestsNear, startStorm } from '../src/sim/rift.js';
import { RECIPES } from '../src/sim/recipes.js';
import { RELICS, harm, traits } from '../src/sim/relics.js';
import { findSpace, putInCargo, takeItem } from '../src/sim/inventory.js';

const fresh = (map) => { const w = new World({ seed: 5, ...(map ? { map } : {}) }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.respawns = []; w.storm.t = 1e9; return [w, p]; };
const run = (w, s, f) => { for (let i = 0; i < s / TICK; i++) { w.zombies = f?.keep ? w.zombies : []; w.animals = []; w.step(TICK); f?.(i * TICK); } };
const all = (w) => nestsNear(w, 0, 0, 1000, true).flatMap((q) => q.list);
const stand = (p, x, y, z) => Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true, landing: 0 });
/** Зсув потрібного виду: міняємо номер заграви, доки не знайдеться. */
function rift(w, kind, pick = () => true) { for (let n = 0; n < 40; n++) { w.storm.n = n; w.riftCache = null; w.storm.n = n; const a = all(w).find((q) => q.kind === kind && pick(q)); if (a) return a; } throw new Error(`нема ${kind}`); }
/** Переводимо годинник зсуву: calm на початок затишшя, wake одразу після нього. */
const calm = (w, a) => { w.ticks ??= 0; w.spent?.clear(); if (lullOf(w, a) > 0) w.ticks += lullOf(w, a) + 0.01; w.ticks -= lullOf(w, a) - 0.01; };
const wake = (w, a) => { calm(w, a); w.ticks += lullOf(w, a) + 0.01; w.spent?.clear(); };
const lying = (w, item) => [...w.loot.values()].filter((q) => q.it.item === item);
const said = (w, re) => w.drainEvents().some((e) => e.type === 'say' && re.test(e.text));

test('Зсуви: сталі для зерна, на суші, не біля сіл, після заграви інші', () => {
  const [w] = fresh(), [v] = fresh(), a = all(w); assert.ok(a.length >= 4, `усього ${a.length}`); assert.deepEqual(a, all(v));
  for (const r of a) { assert.ok(w.map.terrain.height(r.x, r.z) > 0.5); for (const p of w.map.places) if (p.kind === 'village') assert.ok(Math.hypot(p.x - r.x, p.z - r.z) > p.r); }
  w.storm.n++; assert.notDeepEqual(a.map((q) => q.id), all(w).map((q) => q.id));
  let kinds = new Set(); for (let n = 0; n < 30; n++) { w.storm.n = n; for (const q of all(w)) kinds.add(q.kind); } assert.equal(kinds.size, Object.keys(RIFTS).length);
});
test('Сухий грім: б\'є того, хто йде, пропускає навпочіпки, а камінь його не чіпає', () => {
  const [w, p] = fresh(), a = rift(w, 'static'); run(w, 0.3); wake(w, a); stand(p, a.x + 3, a.y, a.z); p.gear = Object.fromEntries(Object.keys(p.gear).map((k) => [k, null])); p.held = null;
  w.setInput(1, { crouch: true, mx: 0, mz: 1, yaw: Math.PI / 2, pitch: 0 }); run(w, 1.5); assert.equal(Math.round(p.hp), 100, 'навпочіпки цілий');
  stand(p, a.x + 4, a.y, a.z); w.setInput(1, { mx: 0, mz: 1, yaw: Math.PI / 2, pitch: 0 }); run(w, 1); assert.ok(p.hp < 85, `йшов: ${p.hp}`); assert.ok(w.drainEvents().some((e) => e.type === 'zap'));
  p.hp = 100; stand(p, a.x + 9, a.y, a.z); w.setInput(1, { yaw: 0, pitch: 0 }); w.stones.push({ id: 9999, x: a.x, y: a.y + 0.3, z: a.z, vx: 0, vy: 0, vz: 0, grounded: true, t: 0, hits: 0 }); run(w, 0.4); assert.ok(!(w.spent.get(a.id) > w.ticks), 'камінь нічого не дає'); calm(w, a); run(w, 0.4); assert.ok(w.spent.get(a.id) > w.ticks, 'сам ущух');
  stand(p, a.x + 4, a.y, a.z); w.setInput(1, { mx: 0, mz: 1, yaw: Math.PI / 2, pitch: 0 }); run(w, 1.2); assert.equal(Math.round(p.hp), 100);
});
test('Паморозь студить, німе коло забирає сили й звук, вир підкидає', () => {
  const [w, p] = fresh(); let a = rift(w, 'frost'); wake(w, a); stand(p, a.x, a.y, a.z); p.warmth = 80; run(w, 4); assert.ok(p.warmth < 62, `${p.warmth}`);
  a = rift(w, 'hush'); wake(w, a); stand(p, a.x, a.y, a.z); p.stamina = 100; run(w, 2); assert.ok(p.stamina < 60); w.noise(p.x, p.z, 50, p); assert.ok(p.loud < 6);
  a = rift(w, 'lift'); wake(w, a); stand(p, a.x + 0.5, a.y, a.z); p.hp = 100; let top = 0; run(w, 1, () => { top = Math.max(top, p.y - a.y); }); assert.ok(top > 2, `висота ${top}`);
});
test('Зсув ущухає, і знахідка проступає з землі, а не взяли, то пірнає назад; футляр не пускає промені', () => {
  const [w, p] = fresh(), a = rift(w, 'frost', (q) => q.find?.item === 'frostbead'); p.held = null; wake(w, a); stand(p, a.x + 9, a.y, a.z); run(w, 0.5); assert.ok(!w.riftTaken.has(a.id), 'доки діє, не виходить');
  calm(w, a); run(w, 0.5); assert.equal(lying(w, 'frostbead').length, 1); run(w, RIFT.still[1]); assert.equal(lying(w, 'frostbead').length, 0, 'пірнула назад'); assert.ok(!w.riftTaken.has(a.id)); calm(w, a); run(w, 0.5);
  const l = [...w.loot.values()].find((q) => q.it.item === 'frostbead'); assert.ok(l, 'з\'явилася'); assert.ok(w.riftTaken.has(a.id));
  run(w, 1); assert.equal([...w.loot.values()].filter((q) => q.it.item === 'frostbead').length, 1); p.gear.carry = null; stand(p, l.x + 0.8, a.y, l.z); w.action(1, { type: 'take', uid: l.it.uid }); stand(p, a.x + 9, a.y, a.z); run(w, 0.5); assert.equal(p.gift.bleed, 1, 'у кишені не діє'); assert.ok(p.gift.cold > 0 && p.gift.speed < 1, 'але студить і сковує');
  p.gear.waist = w.make('leadbelt'); p.gear.waist.att.activator = w.make('spark2'); const on = p.gear.waist.att.activator; w.action(1, { type: 'put', uid: l.it.uid, to: { kind: 'cargo', owner: on.uid, cx: 0, cy: 0 } }); run(w, 0.5); assert.ok(p.gift.bleed < 1 && p.gift.rad > 0, 'в активаторі діє');
  const c = w.make('leadcase'); assert.ok(c.cargo); w.dropNear(p, c); w.action(1, { type: 'put', uid: l.it.uid, to: { kind: 'cargo', owner: c.uid, cx: 0, cy: 0 } }); assert.equal(c.cargo[0]?.item, 'frostbead'); run(w, 0.5); assert.equal(p.gift.bleed, 1); assert.equal(p.gift.rad, 0);
});
test('Нові зсуви: яма палить, гніт тягне, калюжа роз\'їдає взуття, луна закидає, у затишшя можна пройти', () => {
  const [w, p] = fresh(); run(w, 0.3); let a = rift(w, 'burn'); wake(w, a); stand(p, a.x + 1, a.y, a.z); p.hp = 100; run(w, 1); assert.ok(p.hp < 85, `жар ${p.hp}`); assert.ok(w.drainEvents().some((e) => e.type === 'flare'));
  a = rift(w, 'press'); wake(w, a); stand(p, a.x + a.r * 0.8, a.y, a.z); p.hp = 100; w.setInput(1, { yaw: 0, pitch: 0 }); run(w, 1.5); assert.ok(Math.hypot(p.x - a.x, p.z - a.z) < a.r * 0.5, 'тягне');
  stand(p, a.x + a.r * 0.8, a.y, a.z); p.hp = 100; p.stamina = 100; w.setInput(1, { mz: 1, mx: 0, yaw: -Math.PI / 2, pitch: 0, sprint: true }); run(w, 1.2); assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > a.r, 'з краю можна втекти');
  a = rift(w, 'acid'); wake(w, a); w.setInput(1, { yaw: 0, pitch: 0 }); p.gear.feet = w.make('boots'); stand(p, a.x, a.y, a.z); p.hp = 100; run(w, 2); assert.ok(p.gear.feet.cond < 95 && p.hp < 99.5, `${p.gear.feet.cond} ${p.hp}`);
  a = rift(w, 'echo'); wake(w, a); stand(p, a.x, a.y, a.z); p.hp = 100; run(w, 0.3); assert.ok(Math.hypot(p.x - a.x, p.z - a.z) > a.r + 2, 'закинуло');
  a = rift(w, 'burn'); w.setInput(1, { yaw: 0, pitch: 0 }); calm(w, a); stand(p, a.x, a.y, a.z); run(w, 0.3); p.hp = 100; run(w, 2); assert.ok(p.hp > 99, 'можна пройти');
});
test('Знахідки: у кожної є добре й погане, діють за місткістю активатора, рідкісна виходить лише вночі', () => {
  for (const id of Object.keys(RELICS)) { const t = traits(id); assert.ok(t.some((q) => q[1]) && (t.some((q) => !q[1]) || RELICS[id].rad > 0), id); assert.ok(t.every((q) => q[0] && !q[0].includes('#')), id); }
  for (const r of Object.values(RIFTS)) assert.ok(RELICS[r.find] && RELICS[r.rare].rare);
  const [w, p] = fresh(); p.gear.waist = w.make('tacbelt'); const A = (p.gear.waist.att.activator = w.make('spark1')); putInCargo(A, w.make('worldweight'), 0, 0); assert.equal(findSpace(A, w.make('suncore')), null); run(w, 0.5); assert.equal(p.gift.hurt, 0.5); assert.ok(p.gift.speed < 1);
  const a = rift(w, 'lift', (q) => q.find?.item === 'skyfeather'); w.setInput(1, { yaw: 0, pitch: 0 }); stand(p, a.x + 9, a.y, a.z); p.hp = 100; w.time = 36; w.drainEvents(); calm(w, a); run(w, 0.4); assert.ok(!w.riftTaken.has(a.id)); assert.ok(said(w, /лише вночі/));
  wake(w, a); run(w, 0.4); w.time = 47; calm(w, a); run(w, 0.4); assert.equal(lying(w, 'skyfeather').length, 1, 'уночі вийшла'); const l = lying(w, 'skyfeather')[0]; p.hp = 100; stand(p, l.x + 0.8, l.y, l.z); assert.ok(p.alive); w.action(1, { type: 'take', uid: l.it.uid }); run(w, 0.4); stand(p, a.x + 9, a.y, a.z); run(w, RIFT.still[1]); assert.ok(w.riftTaken.has(a.id), 'забрану вдруге не дає'); assert.ok(JSON.stringify(w.save()).includes('skyfeather'), 'лишилась у гравця');
});
test('Радіація: набирається у гнізді, маска зменшує, йодар виводить, багато шкодить', () => {
  const [w, p] = fresh(), q = nestsNear(w, 0, 0, 1000, true)[0]; const clean = w.map.places.find((o) => o.kind === 'village'); assert.equal(fieldAt(w, clean.x, clean.z), 0);
  p.field = q.level; p.open = 1; const take = (mask) => { p.gear.face = mask ? w.make('gasmask') : null; if (mask) p.gear.face.att.filter = w.make('filter'); p.rad = p.dust = p.inner = 0; for (let i = 0; i < 100; i++) { stand(p, q.x, 0, q.z); p.vehicle = null; p.cheat = { god: true }; p.cheat = {}; p.hp = 100; w.step(TICK); } return p.rad; }; const bare = take(false), masked = take(true); assert.ok(bare > masked && masked >= 0, `${bare} ${masked}`);
  stand(p, clean.x, w.map.terrain.height(clean.x, clean.z), clean.z); p.rad = 80; p.hp = 100; run(w, 6); assert.ok(p.hp < 99); const was = p.rad; w.stow(p, w.make('iodar')); w.action(1, { type: 'use', uid: [...p.gear.body.cargo, ...(p.gear.legs?.cargo ?? []), ...(p.gear.back?.cargo ?? [])].find((i) => i.item === 'iodar').uid }); run(w, 12); assert.ok(p.rad < was - 3, `${was} ${p.rad}`);
});
test('Заграва: попередження, шкода просто неба, дах рятує, зомбі завмирають', () => {
  const [w, p] = fresh(); startStorm(w); assert.ok(said(w, /заграва/)); w.storm.t = 0.1; run(w, 6); assert.equal(w.storm.phase, 'peak'); assert.ok(dazed(w, { state: 'chase' })); const open = p.hp; run(w, 3); assert.ok(p.hp < open - 2, `${open} ${p.hp}`);
  const at = w.map.buildings.filter((q) => q.inside).map((q) => safeSpot(w, q)).find(Boolean); stand(p, ...at); run(w, 0.5); p.hp = 80; p.rad = 0; run(w, 3); assert.ok(p.hp >= 79.9, `під дахом ${p.hp}`);
  const n = w.storm.n; run(w, RIFT.peak); assert.equal(w.storm.phase, 'calm'); assert.equal(w.storm.n, n + 1); const s = w.save(), [u] = fresh(); assert.ok(u.load(JSON.parse(JSON.stringify(s)))); assert.equal(u.storm.n, n + 1);
});
test('Сильце: ловить зайця, лише коли гравець далеко', () => {
  const [w, p] = fresh(); let got = 0; for (let n = 0; n < 8; n++) { const it = w.make('snare'); w.stow(p, it); const f = w.locate(p, it.uid); w.useItem(p, f.it.uid); }
  const set = [...w.loot.values()].filter((l) => l.it.set > 0); assert.ok(set.length >= 1, 'поставлено'); const [x, z] = [p.x, p.z]; for (const l of set) l.it.set = 2; run(w, 4); assert.ok(set.every((l) => l.it.set > 0), 'поруч не ловить');
  stand(p, x + 40, w.map.terrain.height(x + 40, z), z); run(w, 4); assert.ok(set.every((l) => !(l.it.set > 0))); set[0].it.caught = true; delete set[0].it.sprung; stand(p, x, w.map.terrain.height(x, z), z); w.action(1, { type: 'take', uid: set[0].it.uid }); got = takeItem(p, 'rawmeat', 2) || [...w.loot.values()].some((l) => l.it.item === 'rawmeat'); assert.ok(got);
});
test('Сон: переводить годинник, лікує, забирає їжу; поруч зомбі не дають', () => {
  const [w, p] = fresh(); w.time = 22; Object.assign(p, { food: 90, water: 90, hp: 50, warmth: 90, felt: 15 }); const it = w.make('bedroll'); w.dropNear(p, it); w.action(1, { type: 'gadget', uid: it.uid, do: 'sleep' }); assert.equal(p.action?.type, 'sleep'); run(w, 5); assert.ok(Math.abs(w.hour - 6.5) < 0.3, `${w.hour}`); assert.ok(p.hp > 75 && p.food < 75); assert.ok(p.alive);
  w.spawnZombie(); Object.assign(w.zombies[0], { x: p.x + 6, z: p.z }); w.action(1, { type: 'gadget', uid: it.uid, do: 'sleep' }); assert.equal(p.action, null);
});
test('Зона: зсуви є, не в дорогах, гарячі місця фонять', () => {
  const map = new ZoneMap(), w = new World({ map, seed: 5 }), p = w.addPlayer(1), a = nestsNear(w, p.x, p.z, 1500, true).flatMap((q) => q.list); assert.ok(a.length > 5, `${a.length}`); for (const r of a) assert.ok(!map.isRoad(r.x, r.z)); const npp = map.places.find((q) => q.kind === 'npp'); assert.ok(fieldAt(w, npp.x, npp.z) > 0.3);
});

test('Знахідки: гола або фонить, або псує тіло; є активатори на 1..5 і контейнери на 1..10, повний контейнер лягає в сумку', () => {
  for (const [id, d] of Object.entries(RELICS)) { assert.ok(!!d.raw !== !!d.curse, id); assert.ok(harm(id).length > 5 && !harm(id).includes('#'), id); }
  const M = Object.entries(ITEMS).filter(([, d]) => d.kind === 'module' && d.only?.includes('find')), size = ([, d]) => d.cargo[0] * d.cargo[1], order = (l) => l.map(size).sort((a, b) => a - b); assert.deepEqual(order(M.filter(([, d]) => d.att === 'activator')), [1, 2, 3, 4, 5]); assert.deepEqual(order(M.filter(([, d]) => d.shield)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const [id] of M) assert.ok(RECIPES[id], `${id}: як зробити`);
  const [w, p] = fresh(); p.gear.back = w.make('backpack'); const c = w.make('leadten'); for (let i = 0; i < 10; i++) { const it = w.make('suncore'), f = findSpace(c, it); putInCargo(c, it, f.x, f.y, f.r); } assert.equal(findSpace(c, w.make('suncore')), null); assert.ok(w.stow(p, c, false), 'повний лягає в сумку'); assert.deepEqual(gifts(p).rad, 0);
  const one = c.cargo[0]; p.gear.carry = one; c.cargo.shift(); assert.ok(gifts(p).rad >= RELICS.suncore.rad * 2, 'гола фонить дужче'); p.gear.carry = null; assert.ok(w.stow(p, one, false)); assert.ok(c.cargo.includes(one), 'сама лягає в контейнер'); w.action(1, { type: 'put', uid: one.uid, to: { kind: 'gear', slot: 'carry' } }); assert.equal(p.gear.carry?.uid, one.uid, 'з контейнера в сумці можна дістати');
});
