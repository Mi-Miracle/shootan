import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ITEMS, LOOT_TABLES } from '../src/sim/items.js';
import { HAVEN, TICK, TRADE } from '../src/sim/config.js';
import { HAVENS, havenAt } from '../src/sim/haven.js';
import { TRADERS, WANTS, askFor, charge, counterOf, fixCost, goods, payFor, payout, price, services, value, wantsOf, weigh } from '../src/sim/trade.js';
import { countItem } from '../src/sim/inventory.js';
import { generateZone } from '../src/sim/zone.js';
import { nestsNear } from '../src/sim/rift.js';
import { spotsNear } from '../src/sim/radiation.js';
import { rollZombie } from '../src/sim/zombies.js';
import { makeAnimal } from '../src/sim/animals.js';
import { makeCar } from '../src/sim/vehicles.js';

const fresh = (map) => { const w = new World({ seed: 5, ...(map && { map }) }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.respawns = []; w.animalRespawns = []; w.storm.t = 1e9; w.weather.rain = 0; if (!map) w.loot.clear(); p.gear.back = w.make('milpack'); p.gear.body = w.make('milcoat'); return [w, p]; };
const run = (w, s, f) => { for (let i = 0; i < s / TICK; i++) { w.step(TICK); f?.(); } };
const folk = (w, id) => w.map.folk.find((f) => f.id === id);
const visit = (w, p, id) => { const f = folk(w, id); Object.assign(p, { x: f.x - Math.sin(f.yaw) * 1.8, z: f.z - Math.cos(f.yaw) * 1.8, y: f.y, vx: 0, vz: 0, yaw: f.yaw + Math.PI }); w.setInput(1, { yaw: p.yaw, pitch: 0 }); run(w, 0.2); return f; };
const have = (w, p, id, n = 1, more = {}) => { const it = w.make(id, n, more); w.stow(p, it, false); return it; };
const deal = (w, p, id, sell, buy = []) => { w.drainEvents(); w.action(1, { type: 'trade', with: id, sell: sell.map((it) => ({ uid: it.uid, n: it.count })), buy }); return w.drainEvents().find((e) => e.type === 'traded'); };

test('Усі торговці, охорона й сховок стоять на обох мапах, і до них можна підійти', () => {
  const [w] = fresh(), Z = generateZone(), check = (map, list) => { for (const h of list) {
    if (map.zone) { map.focus([{ x: h.x, z: h.z }], 99); } const here = map.folk.filter((f) => f.haven === h.id);
    for (const o of h.folk) { const f = here.find((q) => q.id === o.id); assert.ok(f, `${h.id}: немає ${o.id}`); assert.ok(havenAt(map, f.x, f.z), f.id); const x = f.x - Math.sin(f.yaw) * 2, z = f.z - Math.cos(f.yaw) * 2; const body = map.col.near(x, z, 0.35).filter((c) => c.maxY > f.y + 0.6 && c.minY < f.y + 1.6 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.35 : x > c.minX - 0.35 && x < c.maxX + 0.35 && z > c.minZ - 0.35 && z < c.maxZ + 0.35)); assert.equal(body.length, 0, `перед ${f.id} щось стоїть: ${JSON.stringify(body[0])}`); }
    assert.ok(here.filter((f) => f.kind === 'guard').length >= h.guards - 1, `${h.id}: охорона`); assert.ok(map.banks.some((b) => b.haven === h.id), `${h.id}: сховок`);
  } }; check(w.map, HAVENS.isle); check(Z, HAVENS.zone);
});
test('У безпечній зоні немає ні луту на полицях, ні зсувів, ні гарячих плям', () => {
  const w = new World({ seed: 8 }); w.addPlayer(1); assert.ok(![...w.loot.values()].some((l) => l.spot >= 0 && havenAt(w.map, l.x, l.z))); assert.ok(!w.zombies.some((z) => havenAt(w.map, z.x, z.z))); assert.ok(!w.animals.some((z) => havenAt(w.map, z.x, z.z)));
  for (const h of HAVENS.isle) for (let n = 0; n < 6; n++) { w.storm.n = n; w.nests = undefined; assert.ok(!nestsNear(w, h.x, h.z, 200, true).some((q) => Math.hypot(q.x - h.x, q.z - h.z) < h.r)); assert.ok(!spotsNear(w.map, h.x, h.z, h.r).some((q) => Math.hypot(q.x - h.x, q.z - h.z) < h.r + q.r)); }
});
test('Зомбі не бачить гравця в зоні, не заходить і не дістає, а охорона його вбиває', () => {
  const [w, p] = fresh(), h = HAVENS.isle[0]; visit(w, p, 'lida'); assert.equal(p.haven, h.id); const a = Math.atan2(p.z - h.z, p.x - h.x); let seen = 0, deep = 0;
  for (let k = 0; k < 6; k++) { const z = rollZombie(w, h.x + Math.cos(a + k * 0.2) * (h.r + 4), h.z + Math.sin(a + k * 0.2) * (h.r + 4)); Object.assign(z, { state: 'chase', target: 1, lost: 0, hp: 90 }); w.zombies.push(z); } p.hp = 100;
  run(w, 14, () => { for (const z of w.zombies) if (z.state !== 'dead') { deep = Math.max(deep, h.r - Math.hypot(z.x - h.x, z.z - h.z)); } seen += w.drainEvents().filter((e) => e.type === 'shot' && e.folk).length; });
  assert.ok(deep < 1, `зайшли на ${deep.toFixed(1)} м`); assert.ok(p.hp > 99); assert.ok(seen > 3, `пострілів ${seen}`); assert.ok(w.zombies.filter((z) => z.state === 'dead').length >= 3); assert.equal(p.kills, 0);
});
test('Вовк теж не заходить', () => { const [w, p] = fresh(), h = HAVENS.isle[0]; visit(w, p, 'barsuk'); const b = makeAnimal(w, 'wolf', h.x + h.r + 6, h.z); Object.assign(b, { state: 'attack', target: 1, timer: 30 }); w.animals.push(b); let deep = 0; run(w, 6, () => { deep = Math.max(deep, h.r - Math.hypot(b.x - h.x, b.z - h.z)); }); assert.ok(deep < 1.5, `${deep}`); assert.ok(p.hp > 99); });
test('У зоні не стріляють і не б\'ються, а за межею все як завжди', () => {
  const [w, p] = fresh(); visit(w, p, 'lida'); const g = p.gear.shoulder, n = g.ammo; p.held = g.uid; w.drainEvents(); const fire = (on) => w.setInput(1, { yaw: p.yaw, pitch: 0.5, fire: on }); fire(true); run(w, 1); fire(false); run(w, 0.2); assert.equal(g.ammo, n); assert.ok(w.drainEvents().some((e) => e.type === 'say' && /не б'ються/.test(e.text)));
  Object.assign(p, { x: 0, z: 0, y: w.map.terrain.height(0, 0) }); run(w, 0.3); assert.equal(p.haven, null); fire(true); run(w, 0.5); assert.ok(g.ammo < n);
});
test('Чужі шафи в зоні не відчиняються', () => { const [w, p] = fresh(), o = Object.values(w.map.breakables).find((q) => q.kind === 'counter' && havenAt(w.map, q.x, q.z)); assert.ok(o); Object.assign(p, { x: o.x - 1, z: o.z, y: o.y }); run(w, 0.2); w.startOpen(p, o); assert.equal(p.action, null); });
test('Кожна річ має ціну, а продати дешевше, ніж купити, навіть коли річ сьогодні потрібна', () => {
  for (const id of Object.keys(ITEMS)) assert.ok(price(id) >= 1 && Number.isFinite(price(id)), id);
  for (const k of [0, 1]) { assert.ok(TRADE.sell[k] * TRADE.want < TRADE.buy[k], `умови ${k}`); assert.ok(TRADE.odd < TRADE.buy[k]); } assert.ok(TRADE.sell[1] * TRADE.want < TRADE.fix); // полагоджене не продаси з прибутком
  for (const [k, T] of Object.entries(TRADERS)) { for (const [i] of T.sure) assert.ok(ITEMS[i], i); for (const i of [...T.pool, ...WANTS[k]]) assert.ok(ITEMS[i], `${k}: ${i}`); assert.ok(T.pool.length > T.n); }
  const [w, p] = fresh(); for (const id of Object.keys(ITEMS)) for (const n of [1, ITEMS[id].stack ?? 1]) for (const f of w.map.folk.filter((q) => q.kind !== 'guard')) for (const t of [0, TRADE.trust]) { p.trust = t; const it = w.make(id, n); if (id !== 'coupon') assert.ok(payout(payFor(w, f, p, it), n) <= charge(askFor(p, it), n), id); }
});
test('Продаж і купівля: купони, решта, здача, товар на прилавку', () => {
  const [w, p] = fresh(), f = visit(w, p, 'zoya'), it = have(w, p, 'laptop'), pay = payout(payFor(w, f, p, it), 1), S = counterOf(w, f), cash = S.cash; assert.ok(pay > 50);
  let e = deal(w, p, 'zoya', [it]); assert.ok(e.ok, e.text); assert.equal(countItem(p, 'coupon'), pay); assert.equal(S.cash, cash - pay); assert.ok(S.back.some((q) => q.item === 'laptop')); assert.ok(![...goods(w, p)].some((g) => g.it.item === 'laptop'));
  const water = S.stock.find((q) => q.item === 'water'), cost = charge(askFor(p, water), 1); e = deal(w, p, 'zoya', [], [{ uid: water.uid, n: 1 }]); assert.ok(e.ok, e.text); assert.equal(countItem(p, 'water'), 1); assert.equal(countItem(p, 'coupon'), pay - cost);
  const back = S.back.find((q) => q.item === 'laptop'); e = deal(w, p, 'zoya', [], [{ uid: back.uid, n: 1 }]); assert.ok(!e.ok, 'назад дорожче, ніж віддав'); assert.equal(countItem(p, 'laptop'), 0);
  assert.ok(p.trust > 0 && p.deeds.trade > 0); assert.equal(S.cash, cash - pay + cost);
});
test('Міна: частину стосу за товар, без зайвих купонів', () => {
  const [w, p] = fresh(), f = visit(w, p, 'zoya'), it = have(w, p, 'cells', 8), S = counterOf(w, f), band = S.stock.find((q) => q.item === 'bandage'), had = countItem(p, 'bandage'); w.action(1, { type: 'trade', with: 'zoya', sell: [{ uid: it.uid, n: 6 }], buy: [{ uid: band.uid, n: 1 }] }); const e = w.drainEvents().find((q) => q.type === 'traded'); assert.ok(e.ok, e.text); assert.equal(it.count, 2); assert.equal(countItem(p, 'bandage'), had + 1); assert.equal(countItem(p, 'coupon'), e.net);
});
test('Торговець перевіряє все сам: чужі номери, відстань, порожні кишені, повні сумки', () => {
  const [w, p] = fresh(), f = visit(w, p, 'barsuk'), S = counterOf(w, f), gun = S.stock.find((q) => q.item === 'pistol'), before = JSON.stringify(S.stock.map((q) => q.uid)); assert.ok(gun);
  for (const a of [{ buy: [{ uid: gun.uid, n: 1 }] }, { buy: [{ uid: 'x', n: 1 }] }, { sell: [{ uid: 99999, n: 1 }] }, { sell: null, buy: 5 }, { buy: [{ uid: gun.uid, n: NaN }] }, { buy: [{ uid: gun.uid, n: -3 }] }, { sell: [{ uid: p.gear.back.uid, n: 1 }], buy: [] }]) { w.drainEvents(); w.action(1, { type: 'trade', with: 'barsuk', ...a }); const e = w.drainEvents().find((q) => q.type === 'traded'); assert.ok(e && !e.ok, JSON.stringify(a)); }
  assert.equal(JSON.stringify(S.stock.map((q) => q.uid)), before); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); const c = countItem(p, 'coupon'); assert.equal(c, 2000);
  p.x += 30; w.action(1, { type: 'trade', with: 'barsuk', buy: [{ uid: gun.uid, n: 1 }] }); assert.equal(countItem(p, 'pistol'), 0); visit(w, p, 'barsuk'); const cost = charge(askFor(p, gun), 1); const e = deal(w, p, 'barsuk', [], [{ uid: gun.uid, n: 1 }]); assert.ok(e.ok, e.text); assert.equal(countItem(p, 'pistol'), 1); assert.equal(countItem(p, 'coupon'), c - cost);
  const bag = have(w, p, 'sack'); bag.cargo.push(Object.assign(w.make('apple'), { cx: 0, cy: 0, cr: 0 })); assert.match(weigh(w, p, folk(w, 'zoya'), { sell: [{ uid: bag.uid, n: 1 }] }).trouble, /спорожни/);
});
test('Ціна рахує стан, модулі й набої', () => {
  const [w] = fresh(), a = w.make('ak', 1, { ammo: 30 }), b = w.make('ak'); assert.ok(value(a) > value(b) + 100); b.cond = 20; assert.ok(value(b) < price('ak') * 0.5); const m = w.make('mp5', 1, { mods: ['silencer'] }); assert.ok(value(m) >= price('mp5') + price('silencer'));
});
test('Товар і забаганки щодня нові, але того самого дня сталі; збереження пам\'ятає прилавок', () => {
  const [w, p] = fresh(), f = visit(w, p, 'zoya'), S = counterOf(w, f), l = S.stock.map((q) => q.item).join(), t = wantsOf(w, f).join(); have(w, p, 'coupon', 200); const v = new World({ seed: 5 }); v.load(JSON.parse(JSON.stringify(w.save()))); assert.equal(counterOf(v, f).stock.map((q) => q.item).join(), l);
  assert.equal(wantsOf(w, f).join(), t); w.time += 24; assert.notEqual(counterOf(w, f).stock.map((q) => q.item).join(), l); const days = new Set(); for (let i = 0; i < 6; i++) { w.time += 24; days.add(wantsOf(w, f).join()); } assert.ok(days.size > 3);
  const old = JSON.parse(JSON.stringify(w.save())); delete old.trade; const u = new World({ seed: 5 }); assert.ok(u.load(old)); assert.ok(counterOf(u, f).stock.length > 8);
});
test('Послуги: лікар, механік, науковець, бар, ремонт зброї', () => {
  const [w, p] = fresh(); for (let i = 0; i < 8; i++) have(w, p, 'coupon', 500); const buy = (id, service, uid) => { w.drainEvents(); w.action(1, { type: 'trade', with: id, service, uid }); return w.drainEvents().find((e) => e.type === 'traded'); };
  visit(w, p, 'lida'); assert.ok(!buy('lida', 'heal').ok, 'здорового не лікують'); Object.assign(p, { hp: 40, bleeding: 2, broken: true, ills: { poison: 50 } }); const c = countItem(p, 'coupon'); assert.ok(buy('lida', 'heal').ok); assert.ok(p.hp === 100 && !p.bleeding && !p.broken && !p.ills.poison); assert.ok(countItem(p, 'coupon') < c);
  visit(w, p, 'orest'); Object.assign(p, { dust: 60, rad: 30, inner: 10 }); assert.ok(buy('orest', 'wash').ok && p.dust === 0); assert.ok(buy('orest', 'purge').ok && p.rad === 0 && p.inner === 0); visit(w, p, 'stepan'); p.food = 20; assert.ok(buy('stepan', 'meal').ok && p.food > 80);
  const f = visit(w, p, 'barsuk'), g = p.gear.shoulder; g.cond = 40; assert.ok(fixCost(g) > 100); have(w, p, 'coupon', 500); have(w, p, 'coupon', 500); assert.ok(services(w, p, f).some((s) => s.uid === g.uid)); assert.ok(buy('barsuk', 'fix', g.uid).ok); assert.equal(g.cond, 100);
  visit(w, p, 'tolik'); w.vehicles = []; assert.ok(!buy('tolik', 'car').ok); const v = makeCar(w, { type: 'niva', x: p.x + 8, z: p.z, yaw: 0 }, true); v.hp = 80; v.fuel = 20; w.vehicles.push(v); for (let i = 0; i < 3; i++) have(w, p, 'coupon', 500); assert.ok(buy('tolik', 'car').ok); assert.equal(v.hp, 100); assert.ok(buy('tolik', 'fuel').ok);
});
test('Сховок тримає речі й після смерті', () => {
  const [w, p] = fresh(), b = w.map.banks[0]; Object.assign(p, { x: b.x + 1.1, z: b.z, y: b.y }); w.openBank(p, b); const box = w.boxes.get(`bank:${b.haven}`); assert.ok(w.nearbyBoxes(p).includes(box)); box.cargo.push(Object.assign(w.make('medal'), { cx: 0, cy: 0, cr: 0 })); w.time += 200; w.kill(p, 'bleed'); w.action(1, { type: 'respawn' }); const v = new World({ seed: 5 }); v.load(JSON.parse(JSON.stringify(w.save()))); assert.equal(v.boxes.get(box.box).cargo[0].item, 'medal');
});
test('Хто стріляє по торговцях, із тим годину не торгують', () => {
  const [w, p] = fresh(), f = folk(w, 'lida'), h = HAVENS.isle[0]; const a = Math.atan2(f.z - h.z, f.x - h.x); w.traceLine(p, f.x + Math.cos(a) * 3, f.y + 1.73, f.z + Math.sin(a) * 3, -Math.cos(a), 0, -Math.sin(a), { damage: 30, name: 'x' }, 20, 0); assert.ok(p.grudge[h.id] !== undefined); visit(w, p, 'lida'); const it = have(w, p, 'medkit'); assert.ok(!deal(w, p, 'lida', [it]).ok); w.time += 1.1; assert.ok(deal(w, p, 'lida', [it]).ok);
});
test('Купони трапляються в луті', () => { for (const t of ['home', 'shop', 'pockets', 'soldier']) assert.ok(LOOT_TABLES[t].some(([i]) => i === 'coupon'), t); assert.ok(HAVEN.reach > 20); });

test('Кожен торговець має вигляд, а модель прилавка збігається з перешкодами', async () => {
  const pen = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(99999) }) : () => pen), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) };
  const { MARKET } = await import('../src/client/market3d.js'), { LOOK } = await import('../src/client/folk3d.js'), { HAVENS, STALL } = await import('../src/sim/haven.js'), { TRADERS } = await import('../src/sim/trade.js'), { ITEMS } = await import('../src/sim/items.js');
  for (const h of [...HAVENS.isle, ...HAVENS.zone]) for (const f of h.folk) { assert.ok(TRADERS[f.kind], f.id); assert.ok(LOOK[f.id], `вигляд ${f.id}`); for (const id of LOOK[f.id].wear.split(' ')) assert.ok(ITEMS[id]?.kind === 'wear', `${f.id}: ${id}`); }
  for (const kind of Object.keys(TRADERS)) { const p = MARKET.stall(kind).attributes.position; let top = 0, front = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 1.25 && p.getY(i) < 1) { if (p.getZ(i) > 0.1) top = Math.max(top, p.getY(i)); front = Math.max(front, p.getZ(i)); } assert.ok(Math.abs(top - STALL.counter[1]) < 0.06, `${kind}: стійка ${top}`); assert.ok(Math.abs(front - STALL.front - STALL.counter[2] / 2) < 0.09, `${kind}: перед ${front}`); }
});
