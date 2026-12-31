import assert from 'node:assert/strict';
import test from 'node:test';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { ITEMS, fitsAtt } from '../src/sim/items.js';
import { GONE_WEAR, MODULES, WEARABLES, bagFits, muffOf } from '../src/sim/wear.js';
import { KITS } from '../src/sim/cheats.js';
import { lifted, swallow } from '../src/sim/radiation.js';
import { rattle } from '../src/sim/carlock.js';
import { RECIPES } from '../src/sim/survival.js';

const map = generateWorld(), fresh = () => { const w = new World({ map, seed: 9 }); return [w, w.addPlayer('p')]; };
const W = Object.entries(WEARABLES), of = (s) => W.filter(([, d]) => d.slots[0] === s), base = (s) => s.replace(/\d$/, ''), put = (w, p, id) => (p.gear[ITEMS[id].slots[0]] = w.make(id));

test('класи одягу: гнізд і броні з класом більше, цивільне без модулів там, де так задумано', () => {
  for (const [s, want] of Object.entries({ head: { 1: 2, 2: 4, 3: 6 }, body: { 1: 2, 2: 4, 3: 6 }, legs: { 1: 2, 2: 4, 3: 6 } })) for (const [id, d] of of(s)) { const n = (d.att ?? []).length; if (d.tier === 0) assert.equal(n, 0, id); else assert.ok(n === want[d.tier] || n === 0 || d.seal || d.lead, `${id}: клас ${d.tier}, гнізд ${n}`); }
  for (const s of ['under', 'hands']) for (const [id, d] of of(s)) { assert.equal((d.att ?? []).length, 0, id); assert.ok(!d.cargo, id); }
  const top = (s, t) => Math.max(...of(s).filter(([, d]) => d.tier === t).map(([, d]) => d.armor ?? 0)); for (const s of ['head', 'body', 'legs', 'vest', 'under']) assert.ok(top(s, 3) > top(s, 2) && top(s, 2) > top(s, 1), s);
});
test('модулі лише там, де вони логічні', () => {
  const where = (m) => new Set(W.filter(([, d]) => (d.att ?? []).some((s) => base(s) === m)).map(([, d]) => d.slots[0]));
  assert.deepEqual([...where('clip')], ['vest']); assert.deepEqual([...where('nv')], ['head']); assert.deepEqual([...where('filter')], ['face']); assert.deepEqual([...where('drink')], ['face']); assert.deepEqual([...where('activator')], ['waist']); assert.deepEqual([...where('keys')], ['waist']);
  assert.ok(!where('sheath').has('legs') && where('sheath').has('feet') && where('sheath').has('waist'));
  for (const [id, d] of of('waist')) assert.ok((d.att ?? []).length, id);
  for (const m of new Set(Object.values(MODULES).map((d) => d.att))) assert.ok(where(m).size, `нікуди ставити: ${m}`);
});
test('цивільне й тактичне є в кожному слоті, прибраного ніде не лишилося', () => {
  for (const s of ['head', 'under', 'body', 'vest', 'hands', 'legs', 'feet', 'back']) { assert.ok(of(s).some(([, d]) => d.tier === 0), `цивільне: ${s}`); assert.ok(of(s).some(([, d]) => d.tier > 0), `тактичне: ${s}`); }
  assert.equal(of('waist').length, 5);
  for (const [a, b] of Object.entries(GONE_WEAR)) { assert.ok(!ITEMS[a], a); assert.ok(ITEMS[b], b); for (const o of [RECIPES, KITS]) assert.ok(!JSON.stringify(o).includes(`"${a}"`), a); }
  assert.ok(bagFits(ITEMS.utilpouch, ITEMS.chestrig) && !bagFits(ITEMS.cargobag, ITEMS.chestrig));
});
test('питна трубка: пити в масці, не відхиляючи її', () => {
  const [w, p] = fresh(), m = put(w, p, 'gasmask'); p.dust = 80; p.inner = 0; p.action = { type: 'use', item: 'water' }; assert.ok(lifted(p)); swallow(w, p, ITEMS.water); assert.ok(p.inner > 0);
  m.att.drink = w.make('drinktube'); p.inner = 0; assert.ok(!lifted(p)); swallow(w, p, ITEMS.water); assert.equal(p.inner, 0); p.action.item = 'stew'; assert.ok(lifted(p)); p.action = null; assert.ok(!lifted(p));
});
test('навушники глушать постріли, карабін тримає лише брелоки й відмикає своє авто', () => {
  const [w, p] = fresh(), h = put(w, p, 'altyn'); assert.equal(muffOf(p), 0); h.att.ears = w.make('headset'); assert.ok(muffOf(p) > 0.5);
  const b = put(w, p, 'tacbelt'), c = b.att.keys = w.make('carabiner'), v = w.vehicles[0], fob = w.make('keyfob'); fob.car = v.uid; c.cargo ??= [];
  const nail = w.make('nails'); w.stow(p, nail); w.action('p', { type: 'put', uid: nail.uid, to: { kind: 'cargo', owner: c.uid, x: 0, y: 0, r: 0 } }); assert.equal(c.cargo.length, 0);
  v.x = p.x + 3; v.z = p.z; v.alarm = { on: true, owner: 'p' }; v.att.battery ??= w.make('battery'); v.att.battery.charge = 1; v.att.doorL ??= w.make('door');
  rattle(w, p, v); assert.ok(v.alarm.on); fob.cx = 0; fob.cy = 0; c.cargo.push(fob); rattle(w, p, v); assert.ok(!v.alarm.on);
});
test('старе збереження: прибране замінено, зайві модулі й вміст не губляться', () => {
  const [w, p] = fresh(); for (const s of Object.keys(p.gear)) p.gear[s] = null;
  put(w, p, 'milpack'); put(w, p, 'tacbelt'); const legs = put(w, p, 'combatpants'), boots = put(w, p, 'boots'), hands = put(w, p, 'gloves'), under = w.make('sweater'); p.gear.under = under;
  const s = JSON.parse(JSON.stringify(w.save())); s.v = 9; const q = s.players[0], mk = (item, more = {}) => ({ uid: `x${item}`, item, count: 1, cond: 80, ...more });
  q.gear.back = { ...q.gear.back, item: 'sportbag', cargo: [mk('nails', { cx: 0, cy: 0, cr: 0 })] }; q.gear.hands.item = 'bikergloves'; q.gear.legs.att = { sheath: mk('knifesheath'), shin: mk('shinguards') }; q.gear.feet.att = { insole: mk('insoles') }; q.gear.melee = mk('knife'); q.gear.waist.att = {}; q.gear.under.cargo = [mk('bandage', { cx: 0, cy: 0, cr: 0 })];
  s.loot.push({ id: 'xl', it: mk('gunbelt', { att: {} }), x: p.x, y: 0, z: p.z, rot: 0, spot: -1 });
  const w2 = new World({ map, seed: 9 }); assert.ok(w2.load(s)); const g = w2.players.get('p').gear, all = JSON.stringify([g, w2.lost, [...w2.loot.values()]].map((o) => o), (k, v) => v);
  for (const a of Object.keys(GONE_WEAR)) assert.ok(!all.includes(`"${a}"`), a); assert.equal(g.back.item, 'backpack'); assert.equal(g.hands.item, 'leathergloves'); assert.equal(g.body.item, 'sweater'); assert.equal(g.under, null);
  assert.equal(g.melee?.item, 'knife'); for (const i of ['nails', 'bandage', 'fleece', 'kneepads', 'knifesheath']) assert.ok(all.includes(`"${i}"`), i); assert.equal(w2.save().v, 10);
  for (const o of Object.values(g)) for (const [k, a] of Object.entries(o?.att ?? {})) if (a) assert.ok(fitsAtt(o, k, a), `${o.item}: ${k}`);
});
