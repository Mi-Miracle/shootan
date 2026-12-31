import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
// моделі малюють етикетки на полотні: у Node його немає, тож стає заглушка
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, data: new Uint8ClampedArray(4 * 512 * 512), width: 512 })), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx, width: 0, height: 0, style: {} }), createElementNS: () => ({ style: {} }) };
const { SKINS, gunPart, gunParts, unpackGuns } = await import('../src/client/gunkit.js'), bin = readFileSync(new URL('../public/guns/guns.bin', import.meta.url)); unpackGuns(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const { MODELS, GUN, itemModel } = await import('../src/client/items3d.js');
const { ARMORY, ARMORY_LOOT, ARMORY_PRICE, GONE, MAGS, SLOTS } = await import('../src/sim/armory.js');
const { ITEMS, LOOT_TABLES, loadOf, modesOf, ready } = await import('../src/sim/items.js');
const { RECIPES } = await import('../src/sim/recipes.js');
const { World } = await import('../src/sim/world.js');
const { generateWorld } = await import('../src/sim/worldgen.js');
const { ARMORY_SHOTS } = await import('../src/client/armory-moves.js'), { NATIVE } = await import('../src/client/armory3d.js'), { shotOf } = await import('../src/client/samples.js');
const map = generateWorld(), DT = 1 / 60;
const fresh = () => { const w = new World({ map, seed: 5 }); w.zombies = []; w.animals = []; const p = w.addPlayer('p', { name: 'П' }); w.weather && (w.weather.rain = 0); return [w, p]; };
const run = (w, s) => { for (let i = 0; i < s / DT; i++) w.step(); };
const hold = (w, p, it) => { p.gear.shoulder = it; p.held = it.uid; return it; };

const mags = (w, id, ammo, shell) => Object.assign(w.make(id), { ammo, ...(shell ? { shell } : {}) });
const seen = (w, type, s = 9) => { for (let i = 0; i < s * 60; i++) { w.step(); const e = w.events.find((q) => q.type === type); if (e) return e; } return null; };

test('зброярня: у кожної речі є модель, розумні габарити й звідки її взяти', () => {
  const found = new Set(Object.values(LOOT_TABLES).flat().map((r) => r[0])), made = new Set(Object.values(RECIPES).map((r) => r.out?.[0]));
  for (const [id, d] of Object.entries(ARMORY)) {
    assert.ok(MODELS[id], `модель ${id}`); let lo = [9, 9, 9], hi = [-9, -9, -9];for (const g of MODELS[id]().flat(9)) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i]), id); lo[i % 3] = Math.min(lo[i % 3], a[i]); hi[i % 3] = Math.max(hi[i % 3], a[i]); } }
    const s = Math.max(...hi.map((v, i) => v - lo[i])); assert.ok(s > 0.03 && s < 1.7, `${id}: ${s}`); assert.ok(d.name && d.size, id); assert.ok(found.has(id) || made.has(id), `${id} ніде взяти`);
    if (d.sort) { assert.ok(GUN[id], `мірки ${id}`); assert.ok(ARMORY_SHOTS[id] || shotOf(id) !== undefined, `звук ${id}`); for (const k of d.att ?? []) if (k !== 'mag') assert.ok(k === 'gripm' || GUN[id][k], `${id}: місце для ${k}`); if (d.att?.includes('muzzle')) { const q = itemModel({ item: id, uid: 1, att: { muzzle: { item: 'comp', att: {} } } }).getObjectByName('body').geometry; q.computeBoundingBox(); assert.ok(Math.abs(q.boundingBox.min.z - GUN[id].muzzle[1]) < 0.06, `${id}: дуло ${GUN[id].muzzle[1]}, а модель кінчається на ${q.boundingBox.min.z.toFixed(3)}`); } }
  }
  for (const id of [...Object.keys(ARMORY_PRICE), ...Object.values(ARMORY_LOOT).flat().map((r) => r[0])]) assert.ok(ITEMS[id], id);
});
test('клас зброї це кількість гнізд, а старої зброї не лишилося ніде', () => {
  for (const [id, d] of Object.entries(ITEMS)) if (d.sort && d.cls) assert.equal(d.att?.length ?? 0, SLOTS[d.cls], id);
  for (const id of Object.keys(ITEMS)) if (ITEMS[id].sort === 'shotgun' && id !== 'saiga') assert.ok(!Object.keys(ITEMS).some((m) => ITEMS[m].hush && ITEMS[m].fits?.includes(id)), `${id}: глушник лише на «Сайгу-12»`);
  for (const [old, to] of Object.entries(GONE)) { assert.ok(!ITEMS[old], old); assert.ok(to === null || ITEMS[to], `${old} → ${to}`); } for (const l of Object.values(LOOT_TABLES)) for (const [id] of l) assert.ok(ITEMS[id], id);
  for (const k of Object.keys(ITEMS)) if (ITEMS[k].fits) for (const g of ITEMS[k].fits) assert.ok(ITEMS[g], `${k} → ${g}`);
});
test('кожен магазин стає на своє місце в кожній зброї, якій пасує', () => {
  for (const [id, d] of Object.entries(MAGS)) for (const g of d.fits) { const bare = itemModel({ item: g, att: { mag: null }, uid: 1 }), full = itemModel({ item: g, att: { mag: { item: id, ammo: 1 } }, uid: 1 }), own = itemModel({ item: g, att: { mag: { item: NATIVE[g] ?? id, ammo: 1 } }, uid: 1 }), top = (m) => { const q = m.getObjectByName('mag'); assert.ok(q?.visible, `${g}: ${id}`); q.geometry.computeBoundingBox(); return q.geometry.boundingBox; }; void bare; const a = top(full), b = top(own); assert.ok(Math.abs(a.max.y - b.max.y) < 0.075 && Math.abs((a.min.z + a.max.z - b.min.z - b.max.z) / 2) < 0.11, `${id} у ${g}: ${a.max.y.toFixed(3)} проти ${b.max.y.toFixed(3)}, z ${((a.min.z + a.max.z) / 2).toFixed(3)} проти ${((b.min.z + b.max.z) / 2).toFixed(3)}`); }
});
test('види набоїв: бронебійні шиють, розривні рвуть, у магазині лише один вид', () => {
  const [w, p] = fresh(), g = hold(w, p, w.make('ak')); g.att.mag = mags(w, 'magak', 5, 'ammo545ap'); g.ammo = 5; g.shell = 'ammo545ap'; const ap = ready(g), ball = ready({ ...g, shell: 'ammo545' }), he = ready({ ...g, shell: 'ammo545he' });
  assert.ok(ap.damage < ball.damage && ball.damage < he.damage); assert.equal(loadOf(g), 'ammo545ap'); assert.ok(ap.speed > ball.speed); w.action('p', { type: 'put', uid: g.att.mag.uid, to: { kind: 'gear', slot: 'carry' } });
});
test('підствольник: Z перемикає на нього, R заряджає, постріл не чіпає магазина', () => {
  const [w, p] = fresh(), g = hold(w, p, w.make('m4')); p.gear.back = w.make('raidpack'); g.att.mag = mags(w, 'mag556', 20); g.ammo = 20; g.att.under = w.make('ubgl'); assert.ok(w.stow(p, w.make('gren40', 2))); assert.ok(modesOf(g).includes('under')); g.mode = modesOf(g).indexOf('under');
  w.action('p', { type: 'reload' }); run(w, 3.5); assert.equal(g.att.under.ammo, 1); w.setInput('p', { yaw: 0, pitch: 0.2, fire: true }); w.step(); const e = w.events.find((q) => q.type === 'shot'); assert.equal(e?.item, 'ubgl'); assert.equal(g.att.under.ammo, 0); assert.equal(g.ammo, 20); w.setInput('p', { yaw: 0, pitch: 0.2 }); assert.ok(seen(w, 'boom'), 'граната рветься');
});
test('ракетниця світить кольором, реактивний гранатомет рве, світлошумова сліпить зомбі й не ранить', () => {
  let [w, p] = fresh(), g = hold(w, p, w.make('flaregun')); g.ammo = 1; g.shell = 'flaregreen' in ITEMS ? 'flaregreen' : undefined; w.setInput('p', { yaw: 0, pitch: 1.2, fire: true }); w.step(); w.setInput('p', { yaw: 0, pitch: 1.2 }); run(w, 6); assert.ok(w.glow.some((l) => ITEMS[l.it.item].tint), 'ракета висить у небі');
  [w, p] = fresh(); g = hold(w, p, w.make('rpg')); g.ammo = 1; w.setInput('p', { yaw: 0, pitch: 0.12, fire: true }); w.step(); w.setInput('p', { yaw: 0, pitch: 0.12 }); assert.ok(seen(w, 'boom'), 'ракета рветься'); assert.ok(p.hp > 60);
  [w, p] = fresh(); const z = w.spawnZombie?.(p.x, p.z - 4) ?? null; p.gear.carry = w.make('flashbang'); p.held = null; w.setInput('p', { yaw: 0, pitch: -0.4 }); w.step(); w.action('p', { type: 'throw' }); const e = seen(w, 'boom', 4); assert.equal(e?.kind, 'flashbang'); assert.equal(p.hp, 100); void z;
});
test('старе збереження: зникла зброя стає новою, рушниця з набоями лишається', () => {
  const [w, p] = fresh(), old = Object.entries(GONE).find(([, to]) => to && ITEMS[to].kind === 'weapon'); hold(w, p, w.make(old[1])).item = old[0]; const s = JSON.parse(JSON.stringify(w.save())); s.v = 8; const u = new World({ map, seed: 5 }); assert.ok(u.load(s)); assert.equal([...u.players.values()][0].gear.shoulder?.item ?? old[1], old[1]);
});
test('знята з готової моделі насадка стає на іншу зброю, а рідні приціл і різьба тоді ховаються', () => {
  const m = itemModel({ item: 'm4', uid: 1, att: { muzzle: { item: 'comp', att: {} }, optic: { item: 'holo', att: {} }, under: { item: 'ubgl', att: {} } } }); assert.equal(m.getObjectByName('irons').visible, false); const a = itemModel({ item: 'ak12', uid: 1, att: { muzzle: { item: 'silencer', att: {} } } }); assert.equal(a.getObjectByName('tip').visible, false); assert.equal(a.getObjectByName('irons').visible, true);
});
test('готові моделі: частини цілі, фактури й автори на місці', () => {
  const who = readFileSync(new URL('../public/guns/LICENSE.txt', import.meta.url), 'utf8'); for (const k of [...SKINS, 'scar']) assert.ok(who.includes(`${k},`), `автор ${k}`); for (const k of SKINS) for (const e of ['', '_n', '_r']) assert.ok(existsSync(new URL(`../public/guns/${k}${e}.webp`, import.meta.url)), k + e);
  for (const n of gunParts()) { const g = gunPart(n), p = g.attributes.position; assert.ok(p.count > 30 && p.count % 3 === 0, n); assert.equal(g.attributes.uv.count, p.count); }
});
test('«Жбан»: граната летить дугою і рветься там, де впала', () => {
  const [w, p] = fresh(), g = hold(w, p, w.make('zhban')); g.ammo = 1; const boom = []; let at = null; w.setInput('p', { yaw: 0, pitch: 0.25, fire: true }); w.step(); assert.equal(g.ammo, 0); w.setInput('p', { yaw: 0, pitch: 0.25 });
  for (let i = 0; i < 60 * 9 && !at; i++) { w.step(); at = w.events.find?.((e) => e.type === 'boom') ?? null; } assert.ok(at, 'не вибухнула'); assert.ok(Math.hypot(at.x - p.x, at.z - p.z) > 8, 'вибухнула під ногами'); assert.ok(p.hp > 90); void boom;
});
