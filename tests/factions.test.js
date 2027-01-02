import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { DUTY, PEOPLE, TICK, WAR } from '../src/sim/config.js';
import { FACTIONS, FOES, repOf } from '../src/sim/factions.js';
import { OUTFITS, SIDES, SQUADS, addRep, baseOf, folkBy, foeOf, lairOf, makePerson, muster } from '../src/sim/people.js';
import { rankOf, vaultTrouble, wareRank } from '../src/sim/union.js';
import { STORY, goalText, offers, ready, stepTasks } from '../src/sim/tasks.js';
import { ITEMS } from '../src/sim/items.js';
import { counterOf, lockedWare, weigh } from '../src/sim/trade.js';
import { openBreach, stepBreach } from '../src/sim/breach.js';
import { AIM } from '../src/sim/aims.js';
import { atlasOf, campOf, stepWar } from '../src/sim/war.js';

const map = new ZoneMap(), SIDE = Object.keys(FACTIONS), OPEN = SIDE.filter((k) => !FACTIONS[k].closed);
const fresh = (x = 11000, z = 11000) => { const w = new World({ map, seed: 11 }), p = w.addPlayer('a'); w.storm.t = 1e9; w.happen.next = 1e9; w.time = 10; Object.assign(p, { x, z, y: 60, cheat: { god: true, ghost: true, fly: true } }); return [w, p]; };
/** Ватажок бази перед гравцем. */
function meet(side) {
  const [w, p] = fresh(), s = baseOf(w, side); Object.assign(p, { x: s.x, z: s.z }); w.life.visit(s.x, s.z); w.zombies = w.zombies.filter((z) => z.squad?.key !== s.key); w.life.fallen.delete(s.key); muster(w, { ...s, kind: 'camp' }, 0); p.rep = { [side]: 30 };
  const f = folkBy(w, s.boss.id), q = folkBy(w, `q_${side}`); assert.ok(f && q, `${side}: ватажок і комірник мають бути на базі`); const at = (o) => Object.assign(p, { x: o.x + 1, z: o.z, y: o.y }); at(f); return { w, p, f, q, at };
}
const give = (w, p, item, n = 1) => { for (; n > 0; n -= ITEMS[item].stack ?? 1) w.giveOrDrop(p, w.make(item, Math.min(n, ITEMS[item].stack ?? 1))); };
const site = (w) => { const s = [-3000, 9000]; for (let i = 0; i < 200; i++) { const x = s[0] + i * 17, z = s[1]; if (map.terrain.height(x, z) > 2.5) return openBreach(w, { x, z, yaw: 0 }); } };

test('Фракції: описи повні, вороги взаємні, речі справжні', () => {
  assert.equal(SIDE.length, 10); for (const k of SIDE) { const F = FACTIONS[k]; assert.equal(F.ranks.length, WAR.ranks.length, k); assert.equal(new Set(F.ranks).size, 5); assert.ok(SIDES[k] && OUTFITS[k].length === 4 && F.they && F.them && F.text && F.color, k); for (const q of FOES[k]) assert.ok(FOES[q].includes(k), `${k} і ${q}`); for (const l of OUTFITS[k]) { assert.equal(new Set(l.map((i) => ITEMS[i].slots[0])).size, l.length, `${k}: дві речі в одному гнізді`); } for (const i of F.wares.flat()) assert.ok(ITEMS[i], i); for (const [g] of SIDES[k].guns) assert.equal(ITEMS[g].kind, 'weapon'); }
  for (const k of OPEN) { assert.ok(FACTIONS[k].intro && FACTIONS[k].jobs.length >= 5 && FACTIONS[k].wares.length === 5 && FACTIONS[k].keeper, k); assert.ok(WAR.groups[k] && WAR.size[k], k); for (const [kind, what] of FACTIONS[k].jobs) if (kind === 'bring' && what !== 'find') assert.ok(ITEMS[what], what); }
  assert.ok(Object.values(WAR.groups).reduce((a, b) => a + b) <= 98, 'загонів стільки ж, скільки було: кадри не дорожчають'); assert.deepEqual(FOES.tuty, []); assert.ok(FOES.stone.length >= 6);
});
test('Фракції: на кожній базі є подвір\'я зі скринею, поруч рівне місце для людей', () => {
  for (const s of SQUADS) if (s.boss) { const o = map.plan.structs.find((q) => q.type === 'outpost' && q.opt.key === s.key); assert.ok(o, s.key); assert.ok(Math.hypot(o.x - s.x, o.z - s.z) < 60, s.key); }
  const [w] = fresh(), l = new Set(); for (let n = 0; n < 12; n++) { w.storm.n = n; const q = lairOf(w); l.add(`${q.x},${q.z}`); assert.ok(map.terrain.height(q.x, q.z) > 1.5); } assert.ok(l.size > 4, 'схованка Дітей Каменя переїжджає');
});
test('Фракції: вступне завдання, вступ, звання, комора, скриня, вихід', () => {
  for (const side of OPEN) {
    const { w, p, f, q, at } = meet(side), act = (a) => w.action('a', { with: f.id, ...a }); act({ type: 'union', do: 'join' }); assert.equal(p.union, null, 'без вступного не беруть');
    const t = offers(w, p, f).find((o) => o.join === side); assert.ok(t, side); assert.ok(goalText(t)); act({ type: 'task', do: 'take', id: t.id }); const m = p.tasks.find((o) => o.id === t.id); assert.ok(m, `${side}: не взялося`); w.action('a', { type: 'cheat', do: 'x' });
    if (m.kind === 'hunt') m.from -= m.n; else if (m.kind === 'fetch') { const it = w.make('parcel'); it.task = m.id; w.giveOrDrop(p, it); } else if (m.kindOf) for (let i = 0; i < m.n; i++) give(w, p, 'mirrorchip'); else give(w, p, m.item, m.n); assert.ok(ready(p, m), `${side}: ${m.kind}`);
    act({ type: 'task', do: 'finish', id: t.id }); assert.equal(p.intro[side], 1, side); act({ type: 'union', do: 'join' }); assert.equal(p.union?.side, side); for (const k of FOES[side]) assert.ok(repOf(p, k) <= PEOPLE.enemy, `${side}: ${k} мають стати ворогами`);
    assert.ok(vaultTrouble(p, side)); p.union.done = WAR.ranks[1]; assert.equal(rankOf(p), 1); act({ type: 'union', do: 'vault' }); const box = w.boxes.get(`vault:${side}`); assert.ok(box, side); assert.ok(w.nearbyBoxes(p).includes(box)); const u = p.union; p.union = null; assert.ok(!w.nearbyBoxes(p).includes(box), 'чужий скрині не бачить'); p.union = u;
    at(q); const S = counterOf(w, q), top = S.stock.find((i) => wareRank(side, i.item) === 4); assert.ok(top, side); give(w, p, 'coupon', 500); assert.match(weigh(w, p, q, { buy: [{ uid: top.uid, n: 1 }] }).trouble, /звання/); p.union.done = WAR.ranks[4]; assert.equal(lockedWare(p, q, top.item), null);
    at(f); act({ type: 'union', do: 'leave' }); assert.equal(p.union, null); assert.ok(!offers(w, p, f).some((o) => o.inner)); assert.ok(repOf(p, side) < 40);
  }
});
test('Фракції: робота сердить ворогів, але без вступу до стрілянини не доводить; важчі справи за званням', () => {
  const { w, p, f } = meet('loner'); p.rep = { loner: 0 }; for (let i = 0; i < 12; i++) { const t = { id: `t${i}`, by: f.id, who: f.name, kind: 'visit', got: 1, n: 1, pay: 10, title: 'x', text: 'y', at: { x: 0, z: 0, r: 1, name: 'z' } }; p.tasks = [t]; w.action('a', { type: 'task', do: 'finish', with: f.id, id: t.id }); } assert.ok(p.rep.loner > 40); assert.equal(repOf(p, 'liq'), DUTY.floor); assert.ok(repOf(p, 'liq') > PEOPLE.enemy);
  const kinds = (done) => { p.union = done < 0 ? null : { side: 'loner', done, paid: 0 }; const s = new Set(); for (let d = 0; d < 40; d++) { w.time = d * 24 + 10; for (const t of offers(w, p, f)) s.add(t.item === 'frostheart' ? 'heart' : t.kind); } return s; }; site(w); assert.ok(!kinds(-1).has('hold')); assert.ok(!kinds(0).has('heart')); const l = kinds(WAR.ranks[2]); assert.ok(l.has('hold') && l.has('heart'), [...l].join());
});
test('Фракції: простояти біля Розлому, закрити його, провести загін', () => {
  const { w, p, f } = meet('liq'); w.war.groups = []; p.union = { side: 'liq', done: 40, paid: 0 }; const b = site(w); let t; for (let d = 1; d < 60 && !t; d++) { w.time = d * 24 + 10; t = offers(w, p, f).find((q) => q.kind === 'seal'); } assert.ok(t); w.action('a', { type: 'task', do: 'take', with: f.id, id: t.id }); const m = p.tasks[0];
  for (let i = 0; i < 40; i++) { p.taskIn = 0; stepTasks(w, p, 0.1); } assert.equal(m.got ?? 0, 0, 'здалеку не рахується'); Object.assign(p, { x: b.x + 4, z: b.z, y: b.y }); for (let i = 0; i < 125; i++) { p.taskIn = 0; stepTasks(w, p, 0.1); } assert.ok(ready(p, m)); w.breachIn = 0; stepBreach(w, 0.1); assert.equal(w.breach.phase, 'closing'); assert.equal(w.war.groups.length, 1, 'чужі прийшли завадити'); assert.ok(FOES.liq.includes(w.war.groups[0].side));
  const q = meet('tuty'), v = q.w, a = q.p; v.war.groups = []; a.union = { side: 'tuty', done: 6, paid: 0 }; let e; for (let d = 1; d < 60 && !e; d++) { v.time = d * 24 + 10; e = offers(v, a, q.f).find((o) => o.kind === 'escort'); } assert.ok(e); v.action('a', { type: 'task', do: 'take', with: q.f.id, id: e.id }); const k = a.tasks[0], g = v.war.groups.find((o) => o.id === k.gid); assert.ok(g, 'загін має вийти'); Object.assign(a, { x: g.x + 3, z: g.z, y: map.terrain.height(g.x, g.z) });
  a.cheat = { god: true, ghost: true }; for (let i = 0; i < 60 * 900 && !k.got && a.tasks.includes(k); i++) { const l = v.zombies.filter((z) => z.squad?.key === `g${g.id}` && z.state !== 'dead'); if (l[0]) Object.assign(a, { x: l[0].x + 3, z: l[0].z, y: l[0].y }); a.food = a.water = 100; v.zombies = v.zombies.filter((z) => z.side); v.step(TICK); } assert.ok(k.got, `обоз не дійшов: ${Math.hypot(g.x - k.at.x, g.z - k.at.z) | 0} м`);
});
test('Фракції: Серце кличе Дітей Каменя, своїх вони не чіпають', () => {
  const [w, p] = fresh(), z = makePerson(w, 'stone', 0, 0), S = makePerson(w, 'loner', 0, 0); p.rep = { stone: 30 }; assert.ok(!foeOf(z, p)); give(w, p, 'frostheart'); p.taskIn = 0; stepTasks(w, p, 0.1); assert.ok(p.hearted); assert.ok(foeOf(z, p)); assert.ok(!foeOf(S, p)); p.union = { side: 'stone', done: 0 }; assert.ok(!foeOf(z, p));
  p.union = null; p.hearted = false; p.rep = {}; assert.ok(foeOf(z, p), 'чужих женуть'); addRep(p, 'stone', STORY.echo.find((q) => q.rep[0] === 'stone').rep[1]); assert.ok(!foeOf(z, p), 'загадки відлунят відчиняють двері'); assert.ok(foeOf(makePerson(w, 'bandit', 0, 0), p)); addRep(p, 'bandit', STORY.vykhor.find((q) => q.rep[0] === 'bandit').rep[1]); assert.ok(!foeOf(makePerson(w, 'bandit', 0, 0), p), 'слово Лісових');
});
test('Фракції: загони живуть за лором і мапа не застигає', () => {
  const [w] = fresh(), W = w.war, A = atlasOf(map), goals = new Map(); w.breach = { n: 1, phase: 'shut', next: 0, x: 0, z: 0 }; w.time = 9; site(w); assert.equal(w.breach.n, 2); w.breach.at = w.time - 40; let sealed = false; for (let i = 0; i < 9000; i++) { w.time += 0.0067; stepWar(w, 1); if (w.breach.end) sealed = true; if (i % 20 === 0) for (const g of W.groups) { goals.set(g.goal, g.side); assert.ok(A.dry(g.x, g.z) || g.path || g.stay > 0); } }
  for (const k of ['dive', 'measure', 'caravan', 'post', 'deal', 'pilgrim', 'prey', 'seal']) assert.ok(goals.has(k), `ніхто не ${AIM[k]}: ${[...goals.keys()]}`); assert.ok(sealed, 'Ліквідатори закривають Розлом, якщо не завадити'); for (const s of SQUADS) if (s.boss) assert.equal(campOf(w, s.key).side, s.side); assert.ok(W.news.length);
  const v = new World({ map, seed: 7 }), d = JSON.parse(JSON.stringify(w.save())); d.war.camps.atp = { side: 'bandit', n: 3, t: 0 }; delete d.war.camps.pozh; d.dug = 4; v.load(d); assert.equal(campOf(v, 'atp').side, 'loner'); assert.equal(campOf(v, 'pozh').side, 'liq');
});
test('Фракції: Відлунята лише вночі біля відкритого Розлому, від пострілу зникають', () => {
  const [w, p] = fresh(), b = site(w); Object.assign(p, { x: b.x + 20, z: b.z + 20, y: b.y }); w.life.visit(p.x, p.z); w.war.groups = []; w.time = 12; stepWar(w, 2); assert.ok(!w.zombies.some((z) => z.side === 'echo')); w.time = 23; w.warIn = 0; stepWar(w, 2); const l = w.zombies.filter((z) => z.side === 'echo'); assert.ok(l.length); assert.equal(folkBy(w, 'echo')?.kind, 'echo'); assert.ok(offers(w, p, l[0].face)[0].hide);
  w.hurtZombie(l[0], 500, p, 0, 0, 0); assert.ok(l[0].state !== 'dead'); w.warIn = 0; stepWar(w, 2); assert.ok(!w.zombies.some((z) => z.side === 'echo'));
});
