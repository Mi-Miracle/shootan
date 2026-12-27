import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { ITEMS } from '../src/sim/items.js';
import { RAD, TICK } from '../src/sim/config.js';
import { METERS, SAFE, filterLeft, meterOf, reading, spotsNear, stainAt } from '../src/sim/radiation.js';
import { BEASTS, HERDS } from '../src/sim/beasts.js';
import { hurtAnimal, makeAnimal } from '../src/sim/animals.js';
import { wornStats } from '../src/sim/wear.js';
import { KITS, cheat } from '../src/sim/cheats.js';

const fresh = (map) => { const w = new World({ seed: 5, ...(map ? { map } : {}) }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.respawns = []; w.animalRespawns = []; w.storm.t = 1e9; w.weather.rain = 0; return [w, p]; };
const run = (w, s, f) => { for (let i = 0; i < s / TICK; i++) { w.zombies = []; w.step(TICK); f?.(i * TICK); } };
const stand = (w, p, x, z) => Object.assign(p, { x, z, y: w.map.terrain.height(x, z), vx: 0, vy: 0, vz: 0, grounded: true, landing: 0 });
const strip = (p) => { p.gear = Object.fromEntries(Object.keys(p.gear).map((k) => [k, null])); p.held = null; };
const wear = (w, p, ids, mods = []) => { strip(p); for (const id of ids) { const it = w.make(id); it.cond = 100; p.gear[ITEMS[id].slots[0]] = it; } for (const [slot, id, m] of mods) p.gear[slot].att[id] = { ...w.make(m), left: ITEMS[m].life, cond: 100 }; };
const clean = (p) => Object.assign(p, { rad: 0, dust: 0, inner: 0, hp: 100, blood: 100, food: 100, water: 100, warmth: 90 });
const hot = (w) => spotsNear(w.map, 0, 0, 2000).sort((a, b) => b.level - a.level).find((s) => { const h = w.map.terrain.height(s.x, s.z); return h > 1.5; });
const said = (w, re) => w.drainEvents().some((e) => e.type === 'say' && re.test(e.text));
const use = (w, p, id, o = {}) => { const it = { ...w.make(id), ...o }; w.giveOrDrop(p, it); w.action(1, { type: 'use', uid: it.uid }); run(w, (ITEMS[id].time ?? 2) + 0.4); return it; };

test('Гарячі плями: сталі для зерна, не біля сіл, у Зоні теж', () => {
  const [w] = fresh(), [v] = fresh(), l = spotsNear(w.map, 0, 0, 2000); assert.ok(l.length > 3, `плям ${l.length}`); assert.deepEqual(l.map((s) => s.id), spotsNear(v.map, 0, 0, 2000).map((s) => s.id));
  for (const s of l) { for (const p of w.map.places) if (SAFE.has(p.kind)) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > p.r + s.r); assert.ok(stainAt(w.map, s.x, s.z) > 0.15); }
  const z = new ZoneMap({ seed: 5 }), npp = z.places.find((p) => p.kind === 'npp'), away = z.places.find((p) => SAFE.has(p.kind)); assert.ok(stainAt(z, npp.x, npp.z) > 0.5); assert.equal(stainAt(z, away.x, away.z), 0); assert.ok(spotsNear(z, 0, 0, 3000).length > 10);
});
test('Три шляхи: промені, пил на одязі й те, що вдихнув', () => {
  const [w, p] = fresh(), s = hot(w); strip(p); clean(p); stand(w, p, s.x, s.z); run(w, 25, () => { stand(w, p, s.x, s.z); });
  assert.ok(p.doses.outer > 0.05 && p.dust > 4 && p.inner > 3 && p.rad > 2, JSON.stringify([p.doses, p.dust, p.inner, p.rad]));
  const far = w.map.places.find((q) => SAFE.has(q.kind)), dust = p.dust; stand(w, p, far.x, far.z); run(w, 5); assert.ok(p.doses.outer < 0.01 && p.doses.skin > 0 && p.doses.deep > 0, 'пил і внутрішнє світять далі'); assert.ok(p.dust > dust * 0.8);
});
test('Костюми: кожен наступний рівень пропускає менше', () => {
  const got = {}; for (const k of ['none', 'liquid', 'eco', 'barrier', 'sarco']) {
    const [w, p] = fresh(), s = hot(w); w.cheats = true; strip(p); if (k !== 'none') cheat(w, p, { do: 'kit', id: k, type: 'cheat', kit: k }); clean(p);
    if (k !== 'none' && !p.gear.body) for (const id of KITS[k].wear) { const it = w.make(id); it.cond = 100; p.gear[ITEMS[id].slots[0]] = it; } run(w, 20, () => stand(w, p, s.x, s.z)); got[k] = { rad: p.rad, dust: p.dust, inner: p.inner, lead: wornStats(p).lead };
  }
  assert.ok(got.none.rad > got.eco.rad * 1.4 && got.eco.rad > got.barrier.rad && got.barrier.rad > got.sarco.rad, JSON.stringify(got)); assert.ok(got.none.rad > got.liquid.rad && got.liquid.dust > got.eco.dust, 'роба з фартухом тримає промені, та пускає пил'); assert.ok(got.sarco.lead > got.barrier.lead && got.barrier.lead > got.liquid.lead * 0.5); assert.ok(got.eco.dust < got.none.dust * 0.35 && got.eco.inner < got.none.inner * 0.4, JSON.stringify(got)); assert.ok(got.sarco.rad < got.none.rad * 0.3);
});
test('Фільтри: без фільтра маска майже не рятує, фільтр забивається лише в брудному', () => {
  const inner = (m) => { const [w, p] = fresh(), s = hot(w); wear(w, p, ['gasmask'], m ? [['face', 'filter', m]] : []); if (!m) p.gear.face.att = {}; clean(p); run(w, 20, () => stand(w, p, s.x, s.z)); return [p.inner, p]; };
  const none = inner(null)[0], gas = inner('filtergas')[0], dust = inner('filterdust')[0]; assert.ok(dust < gas && gas < none && dust < none * 0.4, `${none} ${gas} ${dust}`);
  const [w, p] = fresh(), s = hot(w), far = w.map.places.find((q) => SAFE.has(q.kind)); wear(w, p, ['gasmask'], [['face', 'filter', 'filterrag']]); const f = p.gear.face.att.filter; stand(w, p, far.x, far.z); run(w, 6); assert.equal(filterLeft(f), 1, 'у чистому не витрачається');
  run(w, 5, () => stand(w, p, s.x, s.z)); assert.ok(filterLeft(f) < 1); f.left = 0.2; w.drainEvents(); run(w, 2, () => stand(w, p, s.x, s.z)); assert.equal(filterLeft(f), 0); assert.ok(said(w, /вичерпано/)); assert.ok(wornStats(p).hot < 0.2);
});
test('Дозиметри: що вищий рівень, то більше каже; пищить радіометр, «Призма» бачить плями', () => {
  const [w, p] = fresh(), s = hot(w), ids = ['clicker', 'dosimeter', 'radiometer', 'spectro']; strip(p); p.gear.body = w.make('milcoat'); p.gear.back = w.make('milpack'); let was = 0;
  for (const id of ids) { const it = w.make(id); it.on = true; w.giveOrDrop(p, it); assert.equal(meterOf(p).item, id); const n = reading(p, it).length; assert.ok(n >= was, id); was = n; } assert.equal(METERS.spectro.lvl, 4);
  w.drainEvents(); run(w, 1, () => stand(w, p, s.x, s.z)); assert.ok(w.drainEvents().some((e) => e.type === 'geiger'), 'сигнал');
  const S = w.make('spectro'); S.on = true; p.gear.carry = S; run(w, 0.6, () => stand(w, p, s.x + s.r + 20, s.z)); assert.ok(p.scan?.rad && p.scan.list.some((q) => q.hot), 'екран');
});
test('Проба крові бачить те, чого не бачить дозиметр, і радить ліки; ліки діють', () => {
  const [w, p] = fresh(), far = w.map.places.find((q) => SAFE.has(q.kind)); w.cheats = true; strip(p); p.gear.back = w.make('milpack'); p.gear.body = w.make('milcoat'); clean(p); stand(w, p, far.x, far.z); p.inner = 60; p.rad = 40;
  const D = w.make('dosimeter'); D.on = true; assert.ok(!reading(p, D).some(([t]) => /всередин/.test(t))); use(w, p, 'bloodmeter'); assert.equal(p.bloodReport, null, 'без скарифікатора ні');
  w.giveOrDrop(p, w.make('lancet')); w.drainEvents(); const it = [...Object.values(p.gear)].flatMap((g) => g?.cargo ?? []).find((q) => (q.it ?? q).item === 'bloodmeter'); w.action(1, { type: 'use', uid: (it.it ?? it).uid }); run(w, 6.5); assert.ok(p.bloodReport?.inner > 40, JSON.stringify(p.bloodReport)); assert.ok(p.bloodKnown && said(w, /Синька/));
  const was = p.inner; use(w, p, 'sorbent'); run(w, 15); assert.ok(p.inner < was - 8, `${was} ${p.inner}`); p.rad = 60; w.giveOrDrop(p, w.make('ivset')); use(w, p, 'flush'); assert.ok(p.rad < 25, `крапельниця ${p.rad}`);
  p.dust = 80; use(w, p, 'decon'); assert.equal(Math.round(p.dust), 0); p.dust = 60; p.inner = 0; use(w, p, 'apple'); assert.ok(p.inner > 2, 'брудні руки'); p.inner = 0; p.dust = 0; use(w, p, 'hotsteak'); assert.ok(p.inner > 10);
  p.dust = 60; w.weather.rain = 1; p.open = 1; const d0 = p.dust; for (let i = 0; i < 200; i++) { w.weather.rain = 1; w.zombies = []; w.step(TICK); } assert.ok(p.dust < d0, 'дощ змиває');
});
test('Мутовані звірі: сліпий чує, двоголов кусає двічі, голкопес метає голки, горбань лютує, панцирник мчить і відсапується', () => {
  const [w, p] = fresh(), open = (x, z) => { const h = w.map.terrain.height(x, z); return h > 1.5 && !w.map.col.near(x, z - 7, 13).length && [[0, -14], [6, -7], [-6, -7]].every(([a, b]) => Math.abs(w.map.terrain.height(x + a, z + b) - h) < 1.5); };
  let far = null; for (let i = 0; !far && i < 4000; i++) { const x = p.x + Math.cos(i * 2.4) * i * 0.3, z = p.z + Math.sin(i * 2.4) * i * 0.3; if (open(x, z)) far = { x, z }; } assert.ok(far, 'рівна галявина'); // результат не має залежати від того, де з'явився гравець
  stand(w, p, far.x, far.z); assert.deepEqual(Object.keys(HERDS).sort(), Object.keys(BEASTS).filter((k) => k !== 'rat').sort(), 'щури живуть лише під землею');
  const near = (t, d) => { stand(w, p, far.x, far.z); w.animals = []; clean(p); Object.assign(p, { bleeding: 0, alive: true, down: 0, broken: false, arm: false, prone: false }); const a = makeAnimal(w, t, p.x, p.z - d) ?? w.animals.at(-1); if (!w.animals.includes(a)) w.animals.push(a); a.yaw = Math.PI; return a; };
  let a = near('blindboar', 14); w.setInput(1, { crouch: true, yaw: 0, pitch: 0 }); run(w, 2); assert.notEqual(a.state, 'attack', 'тихого не чує');
  a = near('blindboar', 14); w.setInput(1, { mx: 0, mz: 1, sprint: true, yaw: 0, pitch: 0 }); let heard = false; run(w, 2, () => { heard ||= a.state === 'attack'; }); assert.ok(heard, 'на біг мчить'); w.setInput(1, { yaw: 0, pitch: 0 });
  a = near('blindboar', 6); const hp = a.hp; hurtAnimal(w, a, 40, p, -Math.sin(a.yaw) * -1, -Math.cos(a.yaw) * -1); const front = hp - a.hp; a = near('blindboar', 6); hurtAnimal(w, a, 40, p, -Math.cos(a.yaw), Math.sin(a.yaw)); assert.ok(BEASTS.blindboar.hp - a.hp > front * 2, `лоб ${front}`);
  a = near('quilldog', 11); let shot = false; run(w, 6, () => { p.hp = 100; shot ||= w.stones.some((s) => s.kind === 'quill'); }); assert.ok(shot, 'голки');
  a = near('glowdeer', 3); let lit = 0; run(w, 1, () => { lit = Math.max(lit, p.field); }); assert.ok(lit > 0.1, `світляк ${lit}`); a = near('humpbear', 30); hurtAnimal(w, a, a.hp * 0.7, p, 1, 0); assert.equal(a.type, 'humpbear'); assert.ok(a.hp > 0);
  a = near('shellback', 11); const full = a.hp; hurtAnimal(w, a, 40, p, 0, 1); const hard = full - a.hp; assert.ok(hard < 15, `панцир ${hard}`); let ram = 0, soft = 0; run(w, 7, () => { p.hp = 100; p.alive = true; if (a.ram > 0) ram = Math.max(ram, Math.hypot(a.vx, a.vz)); if (a.gasp > 0 && !soft) { const h = a.hp; hurtAnimal(w, a, 20, p, 0, 1); soft = h - a.hp; } }); assert.ok(ram > 6, `ривок ${ram}`); assert.ok(soft > 25, `паща ${soft}`);
});
test('Збереження тримає радіацію, старе збереження відкривається', () => {
  const [w, p] = fresh(); Object.assign(p, { rad: 33, dust: 44, inner: 22 }); const data = JSON.parse(JSON.stringify(w.save())), open = (d) => { const v = new World({ seed: 5 }); assert.notEqual(v.load(d), false); if (!v.players.get(1)) v.addPlayer(1); return v; }, q = open(JSON.parse(JSON.stringify(data))).players.get(1); assert.equal(Math.round(q.dust), 44); assert.equal(Math.round(q.inner), 22);
  const cut = (o) => { if (o && typeof o === 'object') { for (const k of ['dust', 'inner', 'bloodReport', 'doses', 'field', 'air0']) delete o[k]; Object.values(o).forEach(cut); } }; cut(data); const u = open(data), old = u.players.get(1); assert.equal(old.rad, 33); for (let i = 0; i < 30; i++) u.step(TICK); assert.ok(Number.isFinite(old.rad) && Number.isFinite(old.dust) && Number.isFinite(old.inner));
});
