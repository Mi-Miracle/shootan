import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld } from '../src/sim/worldgen.js';
import { World } from '../src/sim/world.js';
import { ITEMS, fitsAtt } from '../src/sim/items.js';
import { canPlace, findSpace, pocketsOf, putInCargo } from '../src/sim/inventory.js';
import { DRIVE, VEHICLES } from '../src/sim/vehicles.js';
import { SPEC } from '../src/client/carspecs.js';
import { heard } from '../src/client/carradio.js';

const map = generateWorld();
const start = () => { const w = new World({ map, seed: 5 }), p = w.addPlayer('p'); w.zombies = []; w.animals = []; for (const s of Object.keys(p.gear)) p.gear[s] = null; w.loot.clear(); return [w, p]; };
const lay = (w, p, item, ...a) => { const it = w.make(item, ...a); w.dropNear(p, it); return it; };
const don = (w, p, item) => { const it = lay(w, p, item); w.action(p.id, { type: 'don', uid: it.uid }); return it; };

test('Перетягнуте на фігуру саме лягає на своє місце: дві речі на торсі, дві на голові', () => {
  const [w, p] = start(), S = { tshirt: 'under', jacket: 'body', jeans: 'legs', sneakers: 'feet', helmet: 'head', gasmask: 'face', chestrig: 'vest', milpack: 'back', tacbelt: 'waist' };
  for (const [item, slot] of Object.entries(S)) { const it = don(w, p, item); assert.equal(p.gear[slot], it, `${item} на ${slot}`); }
  const a = don(w, p, 'ak'), b = don(w, p, 'axe'); assert.equal(p.gear.shoulder, a); assert.equal(p.gear.shoulder2, b);
  const m = don(w, p, 'magpouch2'); assert.ok(Object.values({ ...p.gear.vest.att, ...p.gear.waist.att, ...p.gear.back.att }).includes(m), 'модуль сам знаходить гніздо');
});
test('Пістолет лише в кобуру, ніж лише в піхви; зняв модуль, і зброя не висить', () => {
  const [w, p] = start(); don(w, p, 'tacbelt'); don(w, p, 'milpack'); const gun = don(w, p, 'pistol'), knife = don(w, p, 'knife'); assert.equal(p.gear.holster, null); assert.equal(p.gear.melee, null);
  const hol = don(w, p, 'gunholster'), she = don(w, p, 'knifesheath'); w.action(p.id, { type: 'don', uid: gun.uid }); w.action(p.id, { type: 'don', uid: knife.uid }); assert.equal(p.gear.holster, gun); assert.equal(p.gear.melee, knife);
  w.action(p.id, { type: 'put', uid: hol.uid, to: { kind: 'ground' } }); w.action(p.id, { type: 'put', uid: she.uid, to: { kind: 'ground' } }); assert.equal(p.gear.holster, null); assert.equal(p.gear.melee, null);
  const all = JSON.stringify([p.gear, [...w.loot.values()]]); for (const it of [gun, knife]) assert.equal(all.split(`"uid":${it.uid},`).length, 2, 'річ не зникла й не подвоїлась');
});
test('Підсумок має комірку під магазин, сумка набоїв до трьох комірок під набої', () => {
  const [w] = start(); for (const [item, n, ok, no] of [['magpouch', 1, 'magak', 'ammo545'], ['magpouch2', 2, 'magak', 'bandage'], ['magpouch3', 3, 'magak', 'ammo545'], ['ammobag1', 1, 'ammo545', 'magak'], ['ammobag2', 2, 'ammo545', 'magak'], ['ammobag3', 3, 'ammo545', 'bandage']]) {
    const o = w.make(item); assert.equal(findSpace(o, w.make(no)), null, `${item}: ${no}`); let k = 0, s; while (k < 9 && (s = findSpace(o, w.make(ok)))) { putInCargo(o, w.make(ok), s.x, s.y, s.r); k++; } assert.equal(k, n, item);
  }
});
test('Куртка й штани це окремі кишені: річ не лягає через шов', () => {
  const [w] = start(); for (const item of ['jacket', 'cargopants']) { const o = w.make(item), P = pocketsOf(o), d = ITEMS[item].cargo; assert.ok(P.length > 1, item); assert.equal(P.reduce((n, [, , a, b]) => n + a * b, 0), d[0] * d[1], 'кишені вкривають усе');
    const it = w.make('apple'), [x, , pw] = P[0]; assert.ok(canPlace(o, it, x, 0, false)); assert.equal(findSpace(o, w.make('ak')), null); const wide = w.make('stew'); if (pw < d[0] && ITEMS.stew.size[0] > 1) assert.ok(!canPlace(o, wide, x + pw - 1, 0, false), 'через шов'); }
  assert.equal(pocketsOf(w.make('milpack')), null, 'рюкзак цілий');
});
test('Додаткові сумки: що вищий клас рюкзака чи жилета, то більше й більші', () => {
  const [w] = start(), bags = (i) => ITEMS[i].att?.filter((s) => s.startsWith('bag')).length ?? 0, W = Object.entries(ITEMS).filter(([, d]) => d.kind === 'wear' && d.slots[0] === 'back');
  for (const [i, d] of W) { if (!bags(i)) continue; const o = w.make(i); for (const b of ['utilpouch', 'sidebag', 'cargobag']) assert.equal(!!fitsAtt(o, 'bag1', w.make(b)), ITEMS[b].tier <= Math.max(1, d.tier), `${b} на ${i}`); }
  const by = (t) => Math.max(...W.filter(([, d]) => d.tier === t).map(([i]) => bags(i))); assert.ok(by(3) > by(2) && by(2) > by(1) && by(0) > 0);
});
test('Старе збереження: футболка під низ, кобура й підсумки на місцях, нічого не зникло', () => {
  const [w, p] = start(); Object.assign(p.gear, { body: w.make('tshirt'), waist: w.make('ropebelt'), holster: w.make('pistol'), melee: w.make('knife'), legs: w.make('jeans') }); const s = JSON.parse(JSON.stringify(w.save())); s.v = 7;
  const u = new World({ map, seed: 5 }); assert.ok(u.load(s)); const q = u.players.get('p') ?? [...u.players.values()][0]; assert.equal(q.gear.under.item, 'tshirt'); assert.equal(q.gear.body, null); assert.equal(q.gear.holster.item, 'pistol'); assert.equal(q.gear.melee.item, 'knife'); assert.equal(u.save().v, 11);
});
test('«Яструб» стоїть високо на підвісці, а не на велетенських колесах', () => {
  const S = SPEC.raptor3, d = VEHICLES.raptor3, o = VEHICLES.raptor2; assert.ok(S.lift >= 0.1); assert.ok(d.wheelR <= o.wheelR + 0.03, 'колесо лише трішки більше, ніж у сусіда'); assert.ok(S.sill - d.wheelR > 0, 'поріг вищий за вісь'); assert.ok(DRIVE.raptor3.ride);
});
test('Ютуб і магнітола тихнуть із відстанню, а здалеку мовчать', () => {
  const ear = { x: 0, z: 0, yaw: 0 }, k = (d) => heard(ear, { x: d, z: 0 }, 40, false, false).k; assert.equal(heard(ear, { x: 0, z: 0 }, 40, true, false).k, 1); assert.ok(k(3) > k(12) && k(12) > k(30) && k(30) > k(39.5)); assert.ok(k(60) < 0.01, `${k(60)}`); assert.ok(heard(ear, { x: 5, z: 0 }, 40, false, false).pan > 0.5);
});
