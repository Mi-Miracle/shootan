import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ITEMS, LOOT_TABLES } from '../src/sim/items.js';
import { HAVEN, LOOT, TICK, TRADE } from '../src/sim/config.js';
import { HAVENS, havenAt } from '../src/sim/haven.js';
import { TRADERS, WANTS, askFor, charge, counterOf, fixCost, goods, payFor, payout, price, services, value, wantsOf, weigh } from '../src/sim/trade.js';
import { countItem } from '../src/sim/inventory.js';
import { generateZone } from '../src/sim/zone.js';
import { PEOPLE, TASKS } from '../src/sim/config.js';
import { BOSSES, SIDES, OUTFITS, SQUADS, addRep, folkBy, foeOf, makePerson, muster, squadsOf, talkable } from '../src/sim/people.js';
import { STORY, goalText, offers, progress, ready } from '../src/sim/tasks.js';
import { nestsNear } from '../src/sim/rift.js';
import { spotsNear } from '../src/sim/radiation.js';
import { rollZombie } from '../src/sim/zombies.js';
import { makeAnimal } from '../src/sim/animals.js';
import { makeCar } from '../src/sim/vehicles.js';

const map = generateZone(), H = HAVENS[0], T = map.terrain;
const load = (w) => assert.ok(w.load(JSON.parse(JSON.stringify(w.saved)))), again = (w) => { const v = new World({ map, seed: 5 }); v.saved = w.save(); load(v); return v; };
/** Новий світ у селищі; at: інше місце, де складено ділянки. */
const fresh = (at = H) => { for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); map.focus([at], 99); const w = new World({ map, seed: 5 }), p = w.addPlayer(1); tele(w, p, at.x, at.z); w.storm.t = 1e9; w.weather.rain = 0; clear(w); p.gear.back = w.make('milpack'); p.gear.body = w.make('milcoat'); return [w, p]; };
const tele = (w, p, x, z) => { w.life.visit(x, z); w.life.fresh = true; w.life.wait = 0; Object.assign(p, { x, z, y: T.height(x, z), vx: 0, vy: 0, vz: 0, hp: 100, bleeding: 0, food: 100, water: 100, warmth: 90 }); };
const clear = (w) => { w.zombies = []; w.animals = []; w.respawns = []; w.animalRespawns = []; };
const run = (w, s, f) => { for (let i = 0; i < s / TICK; i++) { w.step(TICK); f?.(); } };
const folk = (w, id) => w.map.folk.find((f) => f.id === id);
const visit = (w, p, id) => { const f = folk(w, id); Object.assign(p, { x: f.x - Math.sin(f.yaw) * 1.8, z: f.z - Math.cos(f.yaw) * 1.8, y: f.y, vx: 0, vz: 0, yaw: f.yaw + Math.PI }); w.setInput(1, { yaw: p.yaw, pitch: 0 }); run(w, 0.2); return f; };
const have = (w, p, id, n = 1, more = {}) => { const it = w.make(id, n, more); w.stow(p, it, false); return it; };
const deal = (w, p, id, sell, buy = []) => { w.drainEvents(); w.action(1, { type: 'trade', with: id, sell: sell.map((it) => ({ uid: it.uid, n: it.count })), buy }); return w.drainEvents().find((e) => e.type === 'traded'); };

test('У селищі всі на місцях: торговець у підвалі, решта по хатах, до кожного можна підійти', () => {
  fresh(); assert.deepEqual(HAVENS.map((h) => h.id), ['novice', 'kpp', 'science', 'army']); const here = map.folk.filter((f) => f.haven === H.id);
  for (const o of H.folk) {
    const f = here.find((q) => q.id === o.id); assert.ok(f, `немає ${o.id}`); assert.equal(havenAt(map, f.x, f.z), H, f.id); if (f.pose === 'lie') continue; const l = f.pose === 'sit' ? 1.9 : 1.6;
    const ok = [0, 0.5, -0.5, 1, -1, 1.6, -1.6].some((a) => { const x = f.x - Math.sin(f.yaw + a) * l, z = f.z - Math.cos(f.yaw + a) * l; return !map.col.near(x, z, 0.3).some((c) => c.maxY > f.y + 0.6 && c.minY < f.y + 1.6 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.3 : x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3)); }); assert.ok(ok, `до ${f.id} не підійти`);
  }
  const p = folk({ map }, 'pavuk'); assert.ok(p.y < T.at(H.x, H.z) - 1, `підвал не під землею: ${p.y}`); for (const id of ['nina', 'porokh', 'hvynt', 'mlynar', 'orest', 'hnat']) { const f = folk({ map }, id); assert.ok(map.buildings.some((b) => b.inside && f.x > b.inside.minX && f.x < b.inside.maxX && f.z > b.inside.minZ && f.z < b.inside.maxZ), `${id} не в хаті`); }
  assert.ok(here.filter((f) => f.kind === 'guard').length >= H.watch.length - 1); assert.equal(map.banks.length, 1); assert.ok(!Object.values(map.breakables).some((o) => /stall|awning/.test(o.kind)));
});
test('У підвал заходять сходами й виходять ними ж', () => {
  const [w, p] = fresh(), b = map.buildings.find((q) => q.type === 'cellar'), c = Math.cos, at = (x, z) => { const a = b.rot * Math.PI / 2; return [b.x + x * c(a) + z * Math.sin(a), b.z - x * Math.sin(a) + z * c(a)]; }, f = folk(w, 'pavuk');
  const go = (x, z, sec) => { for (let i = 0; i < sec / TICK; i++) { const dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < 0.4) return true; w.setInput(1, { mz: 1, yaw: Math.atan2(-dx, -dz) }); w.step(TICK); } return false; };
  const [x, z] = at(-6.55, 13); Object.assign(p, { x, z, y: T.height(x, z) + 0.05 }); const top = p.y; const [qx, qz] = at(-6.55, 2.9); assert.ok(go(qx, qz, 12), `застряг на сходах: ${(p.x - x).toFixed(1)} ${(p.z - z).toFixed(1)} ${(p.y - top).toFixed(1)}`); assert.ok(p.y < top - 2.1, `глибина ${top - p.y}`);
  for (const to of [[-6.55, -5.6], [-3.6, -5.6], [0, -3.55]]) assert.ok(go(...at(...to), 12), `не дійшов: ${to}`); assert.ok(Math.abs(p.y - f.y) < 0.1 && Math.hypot(p.x - f.x, p.z - f.z) < 2.6);
  for (const to of [[-3.6, -5.6], [-6.55, -5.6], [-6.55, 2.9]]) assert.ok(go(...at(...to), 12), `назад: ${to}`); assert.ok(go(x, z, 12), 'нагору'); assert.ok(p.y > top - 0.3);
});
test('Нова гра починається на дорозі до селища, з машиною й без ворогів поруч', () => { const S = H.start; for (const ci of [...map.chunks.keys()]) map.drop(ci); map.refresh(); const w = new World({ map, seed: 9 }), p = w.addPlayer(1, S); assert.ok(Math.hypot(p.x - H.x, p.z - H.z) < 400 && !havenAt(map, p.x, p.z)); assert.ok(map.isRoad(p.x, p.z)); assert.ok(w.vehicles.some((v) => v.starter && Math.hypot(v.x - p.x, v.z - p.z) < 45)); run(w, 3); assert.equal(p.hp, 100); assert.ok(w.farFromZombies(p, 25)); });
test('У безпечній зоні є лут, але немає ні мерців, ні зсувів, ні гарячих плям', () => {
  const [w, p] = fresh(); run(w, 2); assert.ok(Object.values(map.lootSpots).filter((l) => havenAt(map, l.x, l.z)).length > 20); assert.ok(!w.zombies.some((z) => havenAt(map, z.x, z.z))); assert.ok(!w.animals.some((z) => havenAt(map, z.x, z.z))); assert.equal(p.haven, H.id);
  for (let n = 0; n < 6; n++) { w.storm.n = n; w.nests = undefined; assert.ok(!nestsNear(w, H.x, H.z, 200, true).some((q) => Math.hypot(q.x - H.x, q.z - H.z) < H.r)); assert.ok(!spotsNear(map, H.x, H.z, H.r).some((q) => Math.hypot(q.x - H.x, q.z - H.z) < H.r + q.r)); }
});
test('Зомбі не бачить гравця в селищі, не заходить і не дістає, а охорона його вбиває', () => {
  const [w, p] = fresh(), g = map.folk.find((f) => f.kind === 'guard'), a = Math.atan2(g.z - H.z, g.x - H.x); let seen = 0, deep = 0; visit(w, p, 'nina'); clear(w);
  for (let k = 0; k < 6; k++) { const z = rollZombie(w, H.x + Math.cos(a + k * 0.06) * (H.r + 4), H.z + Math.sin(a + k * 0.06) * (H.r + 4)); Object.assign(z, { state: 'chase', target: 1, lost: 0, hp: 90 }); w.zombies.push(z); }
  run(w, 14, () => { for (const z of w.zombies) if (z.state !== 'dead' && !z.side) deep = Math.max(deep, H.r - Math.hypot(z.x - H.x, z.z - H.z)); seen += w.drainEvents().filter((e) => e.type === 'shot' && e.folk).length; });
  assert.ok(deep < 1, `зайшли на ${deep.toFixed(1)} м`); assert.ok(p.hp > 99); assert.ok(seen > 3, `пострілів ${seen}`); assert.ok(w.zombies.filter((z) => z.state === 'dead').length >= 3); assert.equal(p.kills, 0);
});
test('Вовк теж не заходить', () => { const [w, p] = fresh(); visit(w, p, 'porokh'); clear(w); const b = makeAnimal(w, 'wolf', H.x + H.r + 6, H.z); Object.assign(b, { state: 'attack', target: 1, timer: 30 }); w.animals.push(b); let deep = 0; run(w, 6, () => { deep = Math.max(deep, H.r - Math.hypot(b.x - H.x, b.z - H.z)); }); assert.ok(deep < 1.5, `${deep}`); assert.ok(p.hp > 99); });
test('У селищі не стріляють, а за межею все як завжди', () => {
  const [w, p] = fresh(); p.gear.shoulder = w.make('ak', 1, { ammo: 30 }); visit(w, p, 'nina'); const g = p.gear.shoulder, n = g.ammo; p.held = g.uid; w.drainEvents(); const fire = (on) => w.setInput(1, { yaw: p.yaw, pitch: 0.5, fire: on }); fire(true); run(w, 1); fire(false); run(w, 0.2); assert.equal(g.ammo, n); assert.ok(w.drainEvents().some((e) => e.type === 'say' && /не б'ються/.test(e.text)));
  Object.assign(p, { x: H.x + H.r + 9, z: H.z, y: T.height(H.x + H.r + 9, H.z) }); run(w, 0.3); assert.equal(p.haven, null); fire(true); run(w, 0.5); assert.ok(g.ammo < n);
});
test('Шафи в селищі відчиняються, а забраний лут вертається за годину справжнього часу', () => {
  const [w, p] = fresh(), o = Object.values(map.breakables).find((q) => q.kind === 'cabinet' && havenAt(map, q.x, q.z)); assert.ok(o); Object.assign(p, { x: o.x - 1, z: o.z, y: o.y }); run(w, 0.2); w.startOpen(p, o); assert.equal(p.action?.type, 'open');
  assert.ok(Math.abs(LOOT.zoneHours - 16) < 0.01); run(w, 5); const l = [...w.loot.values()].find((q) => q.spot >= 0 && Math.hypot(q.x - p.x, q.z - p.z) > LOOT.back + 5); w.loot.delete(l.id); w.life.sweep(); assert.ok(w.life.taken.has(l.spot)); const back = () => [...w.loot.values()].some((q) => q.spot === l.spot);
  w.time += LOOT.zoneHours * 0.9; w.life.refill(); assert.ok(!back()); let n = 0; for (let i = 0; i < 40 && !back(); i++, n++) { w.time += LOOT.zoneHours * 1.01; w.life.refill(); } assert.ok(back()); assert.ok(n < 40);
});
test('Кожна річ має ціну, а продати дешевше, ніж купити, навіть коли річ сьогодні потрібна', () => {
  for (const id of Object.keys(ITEMS)) assert.ok(price(id) >= 1 && Number.isFinite(price(id)), id);
  for (const k of [0, 1]) { assert.ok(TRADE.sell[k] * TRADE.want < TRADE.buy[k], `умови ${k}`); assert.ok(TRADE.odd < TRADE.buy[k]); } assert.ok(TRADE.sell[1] * TRADE.want < TRADE.fix); // полагоджене не продаси з прибутком
  for (const [k, T] of Object.entries(TRADERS)) { for (const [i] of T.sure) assert.ok(ITEMS[i], i); for (const i of [...T.pool, ...WANTS[k]]) assert.ok(ITEMS[i], `${k}: ${i}`); assert.ok(T.pool.length > T.n); }
  const [w, p] = fresh(); for (const id of Object.keys(ITEMS)) for (const n of [1, ITEMS[id].stack ?? 1]) for (const f of ['pavuk', 'nina', 'porokh', 'hvynt', 'mlynar', 'orest'].map((q) => folk(w, q))) for (const t of [0, TRADE.trust]) { p.trust = t; const it = w.make(id, n); if (id !== 'coupon') assert.ok(payout(payFor(w, f, p, it), n) <= charge(askFor(p, it), n), id); }
});
test('Продаж і купівля: купони, решта, здача, товар на прилавку', () => {
  const [w, p] = fresh(), f = visit(w, p, 'pavuk'), it = have(w, p, 'laptop'), pay = payout(payFor(w, f, p, it), 1), S = counterOf(w, f), cash = S.cash; assert.ok(pay > 50);
  let e = deal(w, p, 'pavuk', [it]); assert.ok(e.ok, e.text); assert.equal(countItem(p, 'coupon'), pay); assert.equal(S.cash, cash - pay); assert.ok(S.back.some((q) => q.item === 'laptop')); assert.ok(![...goods(w, p)].some((g) => g.it.item === 'laptop'));
  const water = S.stock.find((q) => q.item === 'water'), cost = charge(askFor(p, water), 1); e = deal(w, p, 'pavuk', [], [{ uid: water.uid, n: 1 }]); assert.ok(e.ok, e.text); assert.equal(countItem(p, 'water'), 1); assert.equal(countItem(p, 'coupon'), pay - cost);
  const back = S.back.find((q) => q.item === 'laptop'); e = deal(w, p, 'pavuk', [], [{ uid: back.uid, n: 1 }]); assert.ok(!e.ok, 'назад дорожче, ніж віддав'); assert.equal(countItem(p, 'laptop'), 0);
  assert.ok(p.trust > 0 && p.deeds.trade > 0); assert.equal(S.cash, cash - pay + cost);
});
test('Міна: частину стосу за товар, без зайвих купонів', () => {
  const [w, p] = fresh(), f = visit(w, p, 'pavuk'), it = have(w, p, 'powder', 8), S = counterOf(w, f), band = S.stock.find((q) => q.item === 'nails'), had = countItem(p, 'nails'), own = countItem(p, 'powder'); w.action(1, { type: 'trade', with: 'pavuk', sell: [{ uid: it.uid, n: 6 }], buy: [{ uid: band.uid, n: 1 }] }); const e = w.drainEvents().find((q) => q.type === 'traded'); assert.ok(e.ok, e.text); assert.equal(countItem(p, 'powder'), own - 6); assert.equal(countItem(p, 'nails'), had + 1); assert.equal(countItem(p, 'coupon'), e.net);
});
test('Торговець перевіряє все сам: чужі номери, відстань, порожні кишені, повні сумки', () => {
  const [w, p] = fresh(), f = visit(w, p, 'porokh'), S = counterOf(w, f), gun = S.stock.find((q) => q.item === 'pistol'), before = JSON.stringify(S.stock.map((q) => q.uid)); assert.ok(gun);
  for (const a of [{ buy: [{ uid: gun.uid, n: 1 }] }, { buy: [{ uid: 'x', n: 1 }] }, { sell: [{ uid: 99999, n: 1 }] }, { sell: null, buy: 5 }, { buy: [{ uid: gun.uid, n: NaN }] }, { buy: [{ uid: gun.uid, n: -3 }] }, { sell: [{ uid: p.gear.back.uid, n: 1 }], buy: [] }]) { w.drainEvents(); w.action(1, { type: 'trade', with: 'porokh', ...a }); const e = w.drainEvents().find((q) => q.type === 'traded'); assert.ok(e && !e.ok, JSON.stringify(a)); }
  assert.equal(JSON.stringify(S.stock.map((q) => q.uid)), before); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); const c = countItem(p, 'coupon'); assert.equal(c, 2000);
  p.x += 30; w.action(1, { type: 'trade', with: 'porokh', buy: [{ uid: gun.uid, n: 1 }] }); assert.equal(countItem(p, 'pistol'), 0); visit(w, p, 'porokh'); const cost = charge(askFor(p, gun), 1); const e = deal(w, p, 'porokh', [], [{ uid: gun.uid, n: 1 }]); assert.ok(e.ok, e.text); assert.equal(countItem(p, 'pistol'), 1); assert.equal(countItem(p, 'coupon'), c - cost);
  const bag = have(w, p, 'sack'); bag.cargo.push(Object.assign(w.make('apple'), { cx: 0, cy: 0, cr: 0 })); assert.match(weigh(w, p, folk(w, 'pavuk'), { sell: [{ uid: bag.uid, n: 1 }] }).trouble, /спорожни/);
});
test('Ціна рахує стан, модулі й набої', () => {
  const [w] = fresh(), a = w.make('ak', 1, { ammo: 30 }), b = w.make('ak'); assert.ok(value(a) > value(b) + 100); b.cond = 20; assert.ok(value(b) < price('ak') * 0.5); const m = w.make('mp5', 1, { mods: ['silencer'] }); assert.ok(value(m) >= price('mp5') + price('silencer'));
});
test('Товар і забаганки щодня нові, але того самого дня сталі; збереження пам\'ятає прилавок', () => {
  const [w, p] = fresh(), f = visit(w, p, 'pavuk'), S = counterOf(w, f), l = S.stock.map((q) => q.item).join(), t = wantsOf(w, f).join(); have(w, p, 'coupon', 200); const v = again(w); assert.equal(counterOf(v, f).stock.map((q) => q.item).join(), l);
  assert.equal(wantsOf(w, f).join(), t); w.time += 24; assert.notEqual(counterOf(w, f).stock.map((q) => q.item).join(), l); const days = new Set(); for (let i = 0; i < 6; i++) { w.time += 24; days.add(wantsOf(w, f).join()); } assert.ok(days.size > 3);
  const old = JSON.parse(JSON.stringify(w.save())); delete old.trade; const u = new World({ map, seed: 5 }); assert.ok(u.load(old)); assert.ok(counterOf(u, f).stock.length > 8);
});
test('Послуги: лікар, механік, науковець, бар, ремонт зброї', () => {
  const [w, p] = fresh(); for (let i = 0; i < 8; i++) have(w, p, 'coupon', 500); const buy = (id, service, uid) => { w.drainEvents(); w.action(1, { type: 'trade', with: id, service, uid }); return w.drainEvents().find((e) => e.type === 'traded'); };
  visit(w, p, 'nina'); assert.ok(!buy('nina', 'heal').ok, 'здорового не лікують'); Object.assign(p, { hp: 40, bleeding: 2, broken: true, ills: { poison: 50 } }); const c = countItem(p, 'coupon'); assert.ok(buy('nina', 'heal').ok); assert.ok(p.hp === 100 && !p.bleeding && !p.broken && !p.ills.poison); assert.ok(countItem(p, 'coupon') < c);
  visit(w, p, 'orest'); Object.assign(p, { dust: 60, rad: 30, inner: 10 }); assert.ok(buy('orest', 'wash').ok && p.dust === 0); assert.ok(buy('orest', 'purge').ok && p.rad === 0 && p.inner === 0); visit(w, p, 'mlynar'); p.food = 20; assert.ok(buy('mlynar', 'meal').ok && p.food > 80);
  const f = visit(w, p, 'porokh'), g = p.gear.shoulder; g.cond = 40; assert.ok(fixCost(g) > 100); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); assert.ok(services(w, p, f).some((s) => s.uid === g.uid)); assert.ok(buy('porokh', 'fix', g.uid).ok); assert.equal(g.cond, 100);
  visit(w, p, 'hvynt'); w.vehicles = []; assert.ok(!buy('hvynt', 'car').ok); const v = makeCar(w, { type: 'niva', x: p.x + 8, z: p.z, yaw: 0 }, true); v.hp = 80; v.fuel = 20; w.vehicles.push(v); for (let i = 0; i < 3; i++) have(w, p, 'coupon', 500); assert.ok(buy('hvynt', 'car').ok); assert.equal(v.hp, 100); assert.ok(buy('hvynt', 'fuel').ok);
});
test('Сховок тримає речі й після смерті', () => {
  const [w, p] = fresh(), b = map.banks[0]; Object.assign(p, { x: b.x + 1.1, z: b.z, y: b.y }); w.openBank(p, b); const box = w.boxes.get(`bank:${b.haven}`); assert.ok(w.nearbyBoxes(p).includes(box)); box.cargo.push(Object.assign(w.make('medal'), { cx: 0, cy: 0, cr: 0 })); w.time += 200; w.kill(p, 'bleed'); w.action(1, { type: 'respawn' }); const v = again(w); assert.equal(v.boxes.get(box.box).cargo[0].item, 'medal');
});
test('Хто стріляє по торговцях, із тим годину не торгують', () => {
  const [w, p] = fresh(), f = folk(w, 'porokh'), sx = -Math.sin(f.yaw), sz = -Math.cos(f.yaw); w.traceLine(p, f.x + sx * 1.6, f.y + 1.5, f.z + sz * 1.6, -sx, 0, -sz, { damage: 30, name: 'x' }, 20, 0); assert.ok(p.grudge[H.id] !== undefined); visit(w, p, 'porokh'); const it = have(w, p, 'pistol'); assert.ok(!deal(w, p, 'porokh', [it]).ok); w.time += 1.1; assert.ok(deal(w, p, 'porokh', [it]).ok);
});
test('Купони трапляються в луті', () => { for (const t of ['home', 'shop', 'pockets', 'soldier']) assert.ok(LOOT_TABLES[t].some(([i]) => i === 'coupon'), t); assert.ok(HAVEN.reach > 20); });

const stage = (w, side, dist, z = 0, squad = null) => { const p = w.players.get(1), m = makePerson(w, side, p.x + dist, p.z + z, squad); m.yaw = Math.PI / 2; w.zombies.push(m); return m; };
const FIELD = { x: 1240, z: 8850 };
test('Загони: табори повні, ватажки на місці, біля селища засідок нема, той самий день дає те саме', () => {
  const [w] = fresh(); for (const s of SQUADS) { assert.ok(!havenAt(map, s.x, s.z, 200), s.key); assert.ok(SIDES[s.side], s.key); } assert.deepEqual(BOSSES.map((b) => b.side).sort(), ['bandit', 'free', 'inst', 'liq', 'loner', 'merid', 'order', 'tuty']);
  let n = 0, near = 0; for (let ci = 0; ci < 9216; ci += 7) { const c = map.chunkInfo?.(ci) ?? { ci, x: (ci % 94 - 47) * 256 + 128, z: (Math.floor(ci / 94) - 47) * 256 + 128 }; const l = squadsOf(w, c); assert.deepEqual(l, squadsOf(w, c)); n += l.length; if (l.length && Math.hypot(c.x - H.x, c.z - H.z) < 900) near++; } assert.ok(n > 40, `${n}`); assert.equal(near, 0);
  const s = SQUADS.find((q) => q.key === 'atp'), [v, p] = fresh(s); tele(v, p, s.x + 70, s.z); clear(v); assert.equal(muster(v, s, 20), s.n); for (const z of v.zombies) { assert.equal(z.side, 'loner'); assert.ok(z.name && ITEMS[z.gun]); assert.equal(z.squad, v.zombies[0].squad); }
});
test('Одяг людей справжній, а зброя має набої', () => { for (const [k, S] of Object.entries(SIDES)) { for (const [g] of S.guns) assert.ok(ITEMS[g]?.mag && ITEMS[ITEMS[g].ammo], g); assert.equal(OUTFITS[k].length, 4); for (const o of OUTFITS[k]) { assert.ok(o.every((i) => ITEMS[i]?.kind === 'wear' || ITEMS[i]?.slots), o.join()); assert.equal(new Set(o.map((i) => ITEMS[i].slots[0])).size, o.length, o.join()); } } });
test('Бандити стріляють у гравця, а бродяги ні, доки він не вистрілить першим', () => {
  const [w, p] = fresh(FIELD); const l = stage(w, 'loner', 8); run(w, 6); assert.equal(p.hp, 100); assert.notEqual(l.state, 'chase'); assert.ok(talkable(l, p)); w.hurtZombie(l, 5, p, 0, 1, 0); assert.ok(foeOf(l, p)); assert.equal(l.state, 'chase'); assert.ok(p.rep.loner < 0); assert.ok(!talkable(l, p));
  const [v, q] = fresh(FIELD); for (let i = 0; i < 3; i++) stage(v, 'bandit', 14, i * 2 - 2); let hits = 0; run(v, 12, () => { if (q.hp < 100) hits++; q.hp = Math.max(q.hp, 60); }); assert.ok(hits > 0, 'бандити не влучили жодного разу');
});
test('Бандити й «Сторожа» б\'ються між собою, а з бою лишаються зброя й купони', () => {
  const [w, p] = fresh(FIELD); for (let i = 0; i < 2; i++) { stage(w, 'bandit', 30, i * 3); stage(w, 'order', 44, i * 3); } p.x -= 30; run(w, 30); const dead = w.zombies.filter((z) => z.state === 'dead'); assert.ok(dead.length, 'усі живі'); const d = dead[0]; assert.ok(dead.some((b) => b.robbed || b.cargo.some((i) => i.item === 'coupon'))); assert.ok(Object.keys(d.att).length > 2); assert.ok(dead.some((b) => b.robbed || [...w.loot.values()].some((l) => l.it.item === b.gun))); assert.equal(p.kills, 0);
});
test('Убитий псує стосунки зі своїми й поліпшує з ворогами; розібрати людину не можна', () => {
  const [w, p] = fresh(FIELD), m = stage(w, 'order', 6); w.hurtZombie(m, 999, p, 0, 1, 0); assert.equal(m.state, 'dead'); assert.ok(p.rep.order <= PEOPLE.enemy); assert.ok(p.rep.free > 0); assert.equal(p.deeds.man, 1); const b = stage(w, 'bandit', 6, 3); w.hurtZombie(b, 999, p, 0, 1, 0); assert.equal(p.deeds.bandit, 1); assert.ok(p.rep.bandit < -60);
  p.held = have(w, p, 'knife').uid; Object.assign(p, { x: m.x, z: m.z + 0.5 }); w.action(1, { type: 'butcher', id: m.id }); assert.notEqual(p.action?.kind, 'skin');
});
test('Загін пам\'ятає загиблих, і збереження теж', () => {
  const s = SQUADS.find((q) => q.key === 'atp'), [w, p] = fresh(s); clear(w); tele(w, p, s.x + 70, s.z); clear(w); muster(w, s, 20); w.hurtZombie(w.zombies[0], 999, p, 0, 1, 0); assert.equal(w.life.fallen.get('atp').length, 1); const v = again(w); assert.equal(v.life.fallen.get('atp').length, 1); v.zombies = []; for (const q of v.players.values()) q.x = 0; assert.equal(muster(v, s, 0), s.n - 1);
});

const task = (w, p, id, what, tid) => { visit(w, p, id); w.action(1, { type: 'task', do: what, with: id, id: tid }); };
test('Завдання: у кожного своя робота, усі речі справжні, плата є, того самого дня те саме', () => {
  const [w, p] = fresh(); let n = 0; for (let d = 0; d < 12; d++) { for (const id of ['pavuk', 'nina', 'porokh', 'hvynt', 'mlynar', 'orest', 'hnat', ...BOSSES]) { const f = id.id ? id : folk(w, id), l = offers(w, p, f); assert.ok(l.length, f.id); assert.equal(JSON.stringify(l), JSON.stringify(offers(w, p, f))); for (const t of l) { n++; assert.ok(t.pay >= 20 && t.n >= 1 && t.title && goalText(t).length > 8, t.id); if (t.item) assert.ok(ITEMS[t.item], t.item); if (t.at) assert.ok(T.at(t.at.x, t.at.z) > 0.5 && t.at.name, t.at.name); } } w.time += 24; } assert.ok(n > 200);
  for (const l of Object.values(STORY)) for (const s of l) { if (s.item) assert.ok(ITEMS[s.item]); if (s.squad) assert.ok(SQUADS.some((q) => q.key === s.squad && q.side === 'bandit')); for (const [i] of s.gift ?? []) assert.ok(ITEMS[i], i); }
});
test('Принести: узяв, приніс, отримав купони й подарунок, відкрився наступний крок', () => {
  const [w, p] = fresh(), f = visit(w, p, 'hnat'), t = offers(w, p, f)[0]; assert.ok(t.story); task(w, p, 'hnat', 'take', t.id); assert.equal(p.tasks.length, 1); task(w, p, 'hnat', 'finish', t.id); assert.equal(p.tasks.length, 1, 'з порожніми руками не зараховують'); for (let i = 0; i < t.n; i++) have(w, p, t.item); assert.ok(ready(p, p.tasks[0]));
  task(w, p, 'hnat', 'finish', t.id); assert.equal(p.tasks.length, 0); assert.equal(countItem(p, t.item), 0); assert.equal(countItem(p, 'coupon'), t.pay); assert.ok(countItem(p, t.gift[0][0]) >= t.gift[0][1]); assert.equal(p.deeds.task, 1); assert.equal(offers(w, p, f)[0].title, STORY.hnat[1].title); task(w, p, 'hnat', 'finish', t.id); assert.equal(countItem(p, 'coupon'), t.pay);
});
test('Не більше п\'яти справ; відмова й строк; здалеку не взяти; збереження пам\'ятає', () => {
  const [w, p] = fresh(); for (const id of ['pavuk', 'nina', 'porokh', 'hvynt']) for (const t of offers(w, p, folk(w, id))) task(w, p, id, 'take', t.id); assert.equal(p.tasks.length, TASKS.most); const daily = p.tasks.find((t) => !t.story); w.action(1, { type: 'task', do: 'drop', id: daily.id }); assert.equal(p.tasks.length, TASKS.most - 1); assert.ok(!offers(w, p, folk(w, daily.by)).some((t) => t.id === daily.id));
  const o = offers(w, p, folk(w, 'hnat'))[0]; Object.assign(p, { x: p.x + 60 }); w.action(1, { type: 'task', do: 'take', with: 'hnat', id: o.id }); assert.ok(!p.tasks.some((t) => t.id === o.id));
  const v = again(w), q = v.players.get(1); assert.deepEqual(q.tasks.map((t) => t.id), p.tasks.map((t) => t.id)); w.time += TASKS.hours + 1; run(w, 1); assert.ok(p.tasks.every((t) => t.story));
});
test('Полювання рахує від миті, коли взявся', () => { const [w, p] = fresh(); p.deeds = { ...p.deeds, zombie: 50 }; const t = { id: 'x', by: 'hnat', who: 'Дід', kind: 'hunt', key: 'zombie', n: 2, from: 50, title: 'Т' }; p.tasks = [t]; assert.equal(progress(p, t), 0); p.deeds.zombie = 51; assert.equal(progress(p, t), 1); p.deeds.zombie = 60; assert.equal(progress(p, t), 2); });
test('Дійти до місця й вибити загін', () => {
  const s = SQUADS.find((q) => q.key === 'ferma'), [w, p] = fresh({ x: STORY.hnat[1].at.x, z: STORY.hnat[1].at.z }); p.done = {}; p.tasks = [{ ...STORY.hnat[1], id: 'a', by: 'hnat', who: 'Дід Гнат', n: 1, got: 0 }, { ...STORY.hnat[2], id: 'b', by: 'hnat', who: 'Дід Гнат', n: s.n, got: 0, at: { x: s.x, z: s.z, r: 60, name: s.name } }]; run(w, 1); assert.ok(ready(p, p.tasks[0]));
  tele(w, p, s.x + 70, s.z); clear(w); muster(w, s, 20); for (const z of w.zombies) w.hurtZombie(z, 999, p, 0, 1, 0); assert.ok(ready(p, p.tasks[1])); assert.equal(p.deeds.bandit, s.n);
});
test('Пакунок лежить на місці, чекає й після повернення, його приймають лише за своє завдання', () => {
  const a = STORY.pavuk[0].at, [w, p] = fresh(a); p.done = {}; p.tasks = [{ ...STORY.pavuk[0], id: 'pavuk:0', by: 'pavuk', who: 'Павук', n: 1, got: 0 }]; run(w, 1); const it = [...w.loot.values()].find((l) => l.it.item === 'parcel'); assert.ok(it, 'пакунка нема'); assert.ok(Math.hypot(it.x - a.x, it.z - a.z) < a.r); assert.ok(it.y > T.at(it.x, it.z) - 0.6);
  const v = again(w), q = v.players.get(1); assert.ok([...v.loot.values()].some((l) => l.it.item === 'parcel' && l.it.task === 'pavuk:0'), 'збереження загубило пакунок'); assert.ok(!ready(q, q.tasks[0])); w.loot.delete(it.it.uid); w.stow(p, it.it, false); assert.ok(ready(p, p.tasks[0]));
  tele(w, p, H.x, H.z); map.focus([H], 99); run(w, 0.5); task(w, p, 'pavuk', 'finish', 'pavuk:0'); assert.equal(p.tasks.length, 0); assert.equal(countItem(p, 'parcel'), 0); assert.equal(countItem(p, 'coupon'), STORY.pavuk[0].pay);
});
test('Ватажок дає роботу тим, кого не вважає ворогом', () => {
  const s = SQUADS.find((q) => q.key === 'sklad'), [w, p] = fresh(s); clear(w); p.x += 70; muster(w, s, 20); const f = folkBy(w, 'kremin'); assert.ok(f, 'полковника нема'); Object.assign(p, { x: f.x + 1.2, z: f.z, y: f.y }); const t = offers(w, p, f)[0]; w.action(1, { type: 'task', do: 'take', with: 'kremin', id: t.id }); assert.equal(p.tasks.length, 1); addRep(p, 'order', -60); const n = p.tasks.length; w.action(1, { type: 'task', do: 'take', with: 'kremin', id: offers(w, p, f)[0].id }); assert.equal(p.tasks.length, n);
});

test('Кожен мешканець має вигляд, а полиці вміщаються у свої габарити', async () => {
  const pen = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(99999) }) : () => pen), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) };
  const { VILLAGE } = await import('../src/client/village3d.js'), { LOOK } = await import('../src/client/folk3d.js'), { TRADERS } = await import('../src/sim/trade.js'), { ITEMS } = await import('../src/sim/items.js');
  for (const f of H.folk) { assert.ok(LOOK[f.id], `вигляд ${f.id}`); for (const id of LOOK[f.id].wear.split(' ')) assert.ok(ITEMS[id]?.kind === 'wear', `${f.id}: ${id}`); if (f.kind !== 'novice' && f.kind !== 'elder') assert.ok(TRADERS[f.kind], f.id); }
  for (const kind of ['general', 'arms', 'medic', 'mech', 'sci', 'bar']) { const g = VILLAGE.wares(kind), p = g.attributes.position; let top = 0, side = 0; for (let i = 0; i < p.count; i++) { top = Math.max(top, p.getY(i)); side = Math.max(side, Math.abs(p.getX(i))); } assert.ok(top > 1.9 && top < 2.2, `${kind}: полиця ${top}`); assert.ok(side < 0.86, `${kind}: ${side}`); }
});
