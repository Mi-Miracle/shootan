import test from 'node:test';
import assert from 'node:assert/strict';
// моделі малюють етикетки на полотні: у Node його немає, тож стає заглушка
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, data: new Uint8ClampedArray(4 * 512 * 512), width: 512 })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx, width: 0, height: 0, style: {} }), createElementNS: () => ({ style: {} }) };
const { MODELS, GUN, gunOf, itemModel } = await import('../src/client/items3d.js');
const { ARMORY, ARMORY_LOOT, ARMORY_PRICE, EXTRA_FITS, LEGO, NEED, lacking } = await import('../src/sim/armory.js');
const { ITEMS, LOOT_TABLES, fitsAtt, magFor, weaponStats } = await import('../src/sim/items.js');
const { RECIPES } = await import('../src/sim/recipes.js');
const { World } = await import('../src/sim/world.js');
const { generateWorld } = await import('../src/sim/worldgen.js');
const { ARMORY_SHOTS } = await import('../src/client/armory-moves.js');
const map = generateWorld(), DT = 1 / 60;
const fresh = () => { const w = new World({ map, seed: 5 }); w.zombies = []; w.animals = []; const p = w.addPlayer('p', { name: 'П' }); w.weather && (w.weather.rain = 0); return [w, p]; };
const run = (w, s) => { for (let i = 0; i < s / DT; i++) w.step(); };
const hold = (w, p, it) => { p.gear.shoulder = it; p.held = it.uid; return it; };
const build = (w, kit, parts) => { const g = w.make('konst'); g.item = ITEMS[kit].makes; g.att.kit = w.make(kit); for (const [s, id] of Object.entries(parts)) g.att[s] = w.make(id); return g; };
const BASE = { barrel: 'barmid', guard: 'guardlight', gripm: 'gripmold' };

test('зброярня: у кожної речі є модель, розумні габарити й звідки її взяти', () => {
  const found = new Set(Object.values(LOOT_TABLES).flat().map((r) => r[0])), made = new Set(Object.values(RECIPES).map((r) => r.out?.[0]));
  for (const [id, d] of Object.entries(ARMORY)) {
    assert.ok(MODELS[id], `модель ${id}`); let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const g of MODELS[id]().flat(9)) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i]), id); lo[i % 3] = Math.min(lo[i % 3], a[i]); hi[i % 3] = Math.max(hi[i % 3], a[i]); } }
    const s = Math.max(...hi.map((v, i) => v - lo[i])); assert.ok(s > 0.03 && s < 1.7, `${id}: ${s}`); assert.ok(d.name && d.size, id);
    if (!/^konst\d/.test(id)) assert.ok(found.has(id) || made.has(id), `${id} ніде взяти`); if (d.kind === 'weapon' && !d.melee) { assert.ok(GUN[id], `мірки ${id}`); if (d.mag && id !== 'bow') assert.ok(ARMORY_SHOTS[id], `звук ${id}`); for (const s of d.att ?? []) if (s !== 'mag' && !d.modular) assert.ok(GUN[id][s], `${id}: місце для ${s}`); }
  }
  for (const id of Object.keys(EXTRA_FITS)) for (const g of ITEMS[id].fits) if (ARMORY[g]) assert.ok(ITEMS[g].att.includes(ITEMS[id].att), `${id} → ${g}`);
  for (const id of [...Object.keys(ARMORY_PRICE), ...Object.values(ARMORY_LOOT).flat().map((r) => r[0])]) assert.ok(ITEMS[id], id);
});
test('«Конструктор»: без частин не стріляє, з набором стає зброєю, а набір знімається разом із магазином', () => {
  const [w, p] = fresh(), g = hold(w, p, w.make('konst')), D = () => ITEMS[g.item]; p.gear.back = w.make('raidpack'); assert.equal(lacking(g, D()), 'kit');
  const put = (id, slot, o = {}) => { const it = w.make(id, 1, o); assert.ok(w.stow(p, it), id); w.action('p', { type: 'put', uid: it.uid, to: { kind: 'att', owner: g.uid, slot } }); return it; };
  const brake = put('brake', 'muzzle'); assert.equal(g.att.muzzle ?? null, null, 'дуло нема на що вдягнути'); const kit = put('kit39', 'kit'); assert.equal(g.att.kit, kit); assert.equal(g.item, 'konst39'); assert.equal(lacking(g, D()), 'barrel');
  const mag = put('magakm', 'mag', { ammo: 10 }); run(w, 3.5); assert.equal(g.att.mag, mag); assert.equal(g.ammo, 10); w.setInput('p', { fire: true }); w.step(); assert.equal(g.ammo, 10, 'без ствола не стріляє'); w.setInput('p', {}); w.step();
  put('barlong', 'barrel'); put('guardlong', 'guard'); put('gripergo', 'gripm'); assert.equal(lacking(g, D()), null); w.action('p', { type: 'put', uid: brake.uid, to: { kind: 'att', owner: g.uid, slot: 'muzzle' } }); assert.equal(g.att.muzzle, brake); put('laser', 'side'); put('grip', 'under'); assert.ok(g.att.side && g.att.under);
  run(w, 1); w.setInput('p', { fire: true }); w.step(); assert.equal(g.ammo, 9, 'склали, і вона стріляє'); w.setInput('p', {}); run(w, 0.3); w.action('p', { type: 'take', uid: g.att.barrel.uid }); assert.equal(g.att.barrel ?? null, null); assert.equal(g.att.muzzle ?? null, null, 'гальмо зійшло разом зі стволом');
  w.action('p', { type: 'take', uid: g.att.guard.uid }); assert.ok(!g.att.under && !g.att.side); const n = g.ammo; w.action('p', { type: 'take', uid: kit.uid }); assert.equal(g.item, 'konst'); assert.equal(g.att.mag ?? null, null); assert.equal(mag.ammo, n, 'набої лишилися в магазині');
});
test('«Конструктор»: кожна частина щось змінює, а зібрана найкраще не гірша за звичайну зброю', () => {
  const [w] = fresh(); for (const kit of ['kit545', 'kit39', 'kit762', 'kit939', 'kit12']) {
    const base = weaponStats(build(w, kit, BASE)), top = weaponStats(build(w, kit, { barrel: 'barlong', guard: 'guardlong', gripm: 'gripergo', stock: 'stocksniper', muzzle: 'comp', under: 'anglegrip' })); assert.ok(top.spread < base.spread * 0.6, kit); assert.ok(top.kick < base.kick * 0.6, kit); assert.ok(!base.speed || top.speed > base.speed, kit); assert.ok(ITEMS[magFor(ITEMS[kit].makes)].fits.includes(ITEMS[kit].makes));
    const id = ITEMS[kit].makes; for (const s of LEGO) assert.ok(Object.keys(ITEMS).some((i) => fitsAtt({ item: id, att: { barrel: {}, guard: {} } }, s, { item: i })), `${id}: ${s}`); assert.equal(Object.keys(NEED).length, 4);
  }
  const a = weaponStats(build(w, 'kit545', { barrel: 'barlong', guard: 'guardlong', gripm: 'gripergo', stock: 'stocksniper' })), ak = weaponStats(w.make('ak')); assert.ok(a.spread < ak.spread && a.kick < ak.kick);
});
test('«Конструктор» на екрані: дуло там, де кінчається ствол, модель складається з усіх частин', () => {
  const [w] = fresh(), s = build(w, 'kit545', { ...BASE, barrel: 'barshort' }), l = build(w, 'kit545', { ...BASE, barrel: 'barlong' }); assert.ok(gunOf(l).muzzle[1] < gunOf(s).muzzle[1] - 0.25); assert.ok(itemModel(l).children.length >= itemModel(w.make('konst')).children.length + 4);
});
test('«Жбан»: граната летить дугою і рветься там, де впала', () => {
  const [w, p] = fresh(), g = hold(w, p, w.make('zhban')); g.ammo = 1; const boom = []; let at = null; w.setInput('p', { yaw: 0, pitch: 0.25, fire: true }); w.step(); assert.equal(g.ammo, 0); w.setInput('p', { yaw: 0, pitch: 0.25 });
  for (let i = 0; i < 60 * 9 && !at; i++) { w.step(); at = w.events.find?.((e) => e.type === 'boom') ?? null; } assert.ok(at, 'не вибухнула'); assert.ok(Math.hypot(at.x - p.x, at.z - p.z) > 8, 'вибухнула під ногами'); assert.ok(p.hp > 90); void boom;
});
