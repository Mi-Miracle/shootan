import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLAGS, KITS } from '../src/sim/cheats.js';
import { ITEMS } from '../src/sim/items.js';
import { ZONE_PLACES } from '../src/sim/geography.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { TABS, buildMenu, placeOf, search } from '../src/client/cheatlist.js';

const menu = buildMenu(ZONE_PLACES), subs = menu.flatMap((t) => t.subs.map((s) => ({ ...s, tab: t.id }))), cards = subs.flatMap((s) => s.parts.flatMap(([, c]) => c));

test('Чит-меню: кожна річ лежить рівно в одному місці, нічого не випало в «Інше»', () => {
  const seen = cards.filter((c) => c.item).map((c) => c.item); assert.equal(seen.length, Object.keys(ITEMS).length); assert.equal(new Set(seen).size, seen.length);
  const lost = Object.keys(ITEMS).filter((id) => { const [t, s] = placeOf(id); return s === 'other' || !TABS[t]?.[1][s]; }); assert.deepEqual(lost, [], 'впиши ці речі в SHELF у src/client/cheatlist.js');
});
test('Чит-меню: до кожного режиму, набору, авто, місця й дії є картка', () => {
  const has = (f) => cards.some(f); for (const k of Object.keys(FLAGS)) assert.ok(has((c) => c.flag === k), k);
  for (const [k, K] of Object.entries(KITS)) { assert.ok(TABS.kit[1][K.cat], `набору ${k} бракує cat`); assert.ok(has((c) => c.act?.do === 'kit' && c.act.id === k), k); }
  for (const k of Object.keys(VEHICLES)) assert.ok(has((c) => c.act?.do === 'car' && c.act.kind === k), k); for (const p of ZONE_PLACES) if (p.name) assert.ok(has((c) => c.act?.do === 'go' && c.act.x === p.x), p.name);
  const src = readFileSync(new URL('../src/sim/cheats.js', import.meta.url), 'utf8'), known = [...src.matchAll(/case '(\w+)':/g)].map((m) => m[1]);
  for (const k of known) assert.ok(k === 'set' || has((c) => c.act?.do === k), `дії ${k} немає в меню`); for (const c of cards) if (c.act) assert.ok(known.includes(c.act.do), c.name);
});
test('Чит-меню: зброя й одяг стають на місце за властивостями, пошук бачить усе', () => {
  const at = (id) => placeOf(id).slice(0, 2).join('.');
  for (const [id, w] of Object.entries({ knife: 'gun.blade', bat: 'gun.blunt', glock: 'gun.pistol', mp5: 'gun.smg', ak: 'gun.auto', svd: 'gun.rifle', pump: 'gun.shotgun', pkm: 'gun.mg', aa12: 'gun.shotgun', rpg: 'gun.heavy', ammo545ap: 'gun.ammo', tubelong: 'gun.mods', reddot: 'gun.mods', landmine: 'gun.blast', grenade: 'gun.blast', opscore: 'wear.head', ceramic: 'mod.armor', leadten: 'mod.relic', pike: 'food.fish', engine: 'car.part' })) assert.equal(at(id), w, id);
  const r = search(menu, 'сапсан'); assert.equal(r[0][1][0].act.kind, 'raptor2'); assert.ok(search(menu, 'Прип').some(([, c]) => c.some((q) => q.act?.do === 'go'))); assert.deepEqual(search(menu, ' '), []);
});
