import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { ALARM, GUARD, SKILL, TICK } from '../src/sim/config.js';
import { FORTS, buildFort, homeOf } from '../src/sim/base.js';
import { claims, closed, lockSpot, passes, wardOf } from '../src/sim/guard.js';
import { barred, cabinSky, fitAlarm, fobCars, jolt, locked, stepCars } from '../src/sim/carlock.js';
import { allItems } from '../src/sim/inventory.js';
import { CLASSES, VEHICLES, makeCar, slotsOf, toWorld } from '../src/sim/vehicles.js';
import { makeZombie } from '../src/sim/zombies.js';
import { openSky } from '../src/sim/storm.js';
import { maul, smash } from '../src/sim/damage.js';
import { SKILLS, needFor } from '../src/sim/skills.js';

const map = new ZoneMap(), town = map.places.find((q) => q.kind === 'city') ?? map.places[0], village = map.places.find((q) => q.kind === 'village');
const put = (p, x, y, z, yaw = 0) => Object.assign(p, { x, y, z, yaw, pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, vehicle: null, action: null, climb: null });
function fresh(x, z) { const w = new World({ map, seed: 7 }), p = w.addPlayer(1), q = w.addPlayer(2); p.name = 'Оля'; q.name = 'Тарас'; w.life.visit(x, z); for (const o of [p, q]) { put(o, x, map.terrain.height(x, z) + 0.05, z); o.cheat = { god: true, ghost: true }; } w.storm.t = 1e9; w.happen.next = 1e9; w.zombies = []; w.drainEvents(); return [w, p, q]; }
const run = (w, s, each) => { for (let i = 0; i < s / TICK; i++) { w.zombies = w.zombies.filter((z) => z.mine); w.step(TICK); each?.(); } };
const said = (w, id, re) => w.drainEvents().some((e) => e.type === 'say' && e.player === id && re.test(e.text));
/** Чужа хата з увімкненим пристроєм: [світ, господар, чужий, дім, споруда]. */
function yard() {
  const [w, p, q] = fresh(village.x, village.z), solid = (x, z, y) => map.col.near(x, z, 0.4).some((c) => c.minY < y + 1.7 && c.maxY > y + 0.3 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.4 : x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4));
  for (const b of map.buildings.filter((o) => o.inside && !o.units && !o.home && o.type === 'house')) { const I = b.inside; for (let x = I.minX + 0.8; x < I.maxX - 0.7; x += 0.4) for (let z = I.minZ + 0.8; z < I.maxZ - 0.7; z += 0.4) { put(p, x, b.y + 0.12, z); if (solid(x, z, p.y)) continue; if (!homeOf(w, p)) buildFort(w, p, 'chest'); const h = homeOf(w, p); if (h && !wardOf(w, h)) for (let a = 0; a < 6 && !wardOf(w, h); a += 0.8) { p.yaw = a; buildFort(w, p, 'ward'); } if (h && wardOf(w, h)) { w.zombies = []; return [w, p, q, h, b]; } } if (homeOf(w, p)) { w.homes = []; w.forts = []; } } assert.fail('хати не знайшлося');
}

test('Пристрій: чужий не заходить на територію ні пішки, ні на авто, господар ходить вільно', () => {
  const [w, p, q, h, b] = yard(), R = h.rects[0], cx = (R.minX + R.maxX) / 2, dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]]; let tried = 0;
  for (const [dx, dz] of dirs) {
    const far = (dx ? (R.maxX - R.minX) / 2 : (R.maxZ - R.minZ) / 2) + GUARD.ring + 3, x = cx + dx * far, z = (R.minZ + R.maxZ) / 2 + dz * far; if (map.isRoad(x, z) || closed(w, q, x, p.y, z)) continue; put(q, x, map.terrain.height(x, z) + 0.05, z, Math.atan2(dx, dz)); w.drainEvents(); let worst = false; w.setInput(2, { mx: 0, mz: 1, yaw: q.yaw, pitch: 0, sprint: true }); run(w, 5, () => { if (closed(w, q, q.x, q.y, q.z)) worst = true; }); assert.ok(!worst, 'не переступив межі'); tried++;
  }
  assert.ok(tried > 0); assert.ok(claims(w, h, b.x, b.y + 0.1, b.z)); assert.ok(!closed(w, p, p.x, p.y, p.z)); const f = w.free.get(1); run(w, 1); assert.ok(claims(w, h, p.x, p.y, p.z), 'господаря не викидає'); assert.ok(f);
  w.ticks += 100; put(q, b.x, b.y + 0.12, b.z); run(w, 1); assert.ok(!closed(w, q, q.x, q.y, q.z), 'хто був усередині, того виводить'); assert.ok(said(w, 1, /чужий, Тарас/), 'господар знає');
  const v = makeCar(w, { type: 'niva', x: q.x, z: q.z, yaw: Math.atan2(q.x - b.x, q.z - b.z) }, true); const l = Math.hypot(q.x - b.x, q.z - b.z); v.x = b.x + (q.x - b.x) / l * 24; v.z = b.z + (q.z - b.z) / l * 24; v.y = map.terrain.height(v.x, v.z); w.vehicles = [v]; put(q, v.x, v.y, v.z); q.vehicle = v.uid; v.driver = 2; w.setInput(2, { mx: 0, mz: 1, yaw: 0, pitch: 0 }); let in_ = false; run(w, 6, () => { if (closed(w, q, v.x, v.y, v.z)) in_ = true; }); assert.ok(!in_, 'авто теж не пускає');
});
test('Пристрій: зомбі лишаються за межею, шибок і речей чужий не чіпає', () => {
  const [w, p, q, h, b] = yard(); p.cheat = {}; const z = makeZombie(w, b.x + 13, b.z); z.mine = true; z.state = 'chase'; z.target = 1; z.lost = 0; w.zombies = [z]; run(w, 8, () => { p.hp = 100; }); assert.ok(z.state === 'dead' || !claims(w, h, z.x, z.y, z.z), 'зомбі за межею');
  const pane = b.panes.find((o) => o.brk !== undefined && !w.broken.has(o.brk)); if (pane) { assert.equal(smash(w, pane.brk, 0, 1, 4, q), false); assert.ok(!w.broken.has(pane.brk)); assert.ok(smash(w, pane.brk, 0, 1, 4, p), 'господар своє може'); }
  const l = w.placeLoot(w.make('bandage'), p.x + 0.4, p.y + 0.1, p.z), it = [...w.loot.values()].at(-1).it; put(q, p.x, p.y, p.z); assert.ok(!w.nearbyLoot(q).some((o) => o.it === it)); assert.ok(w.nearbyLoot(p).some((o) => o.it === it)); assert.ok(!w.nearbyBoxes(q).length); assert.ok(w.nearbyBoxes(p).length || Math.hypot(h.x - p.x, h.z - p.z) > 2);
  assert.equal(typeof l === 'string', false); const v = JSON.parse(JSON.stringify(w.save())), u = new World({ map, seed: 7 }); assert.ok(u.load(v)); assert.ok(wardOf(u, u.homes[0]));
});
test('Код пристрою: три помилки блокують, вірний код робить своїм, господар може прибрати', () => {
  const [w, p, q, h] = yard(), f = wardOf(w, h); put(p, f.x + 0.8, f.y, f.z); w.action(1, { type: 'lock', id: f.id, do: 'set', code: '12' }); assert.ok(!f.code); w.action(1, { type: 'lock', id: f.id, do: 'set', code: '4821' }); assert.equal(f.code, '4821');
  const R = h.rects[0], x = R.maxX + GUARD.ring + 0.5, z = (R.minZ + R.maxZ) / 2; put(q, x, map.terrain.height(x, z), z); const type = (code) => w.action(2, { type: 'lock', id: f.id, do: 'try', code }); w.drainEvents(); for (const c of ['0000', '1111', '2222']) type(c); assert.ok(said(w, 2, /заблоковано/)); type('4821'); assert.ok(!h.mates.includes(2), 'поки заблоковано, і вірний не проходить'); w.ticks += GUARD.wait + 1; type('4821'); assert.ok(h.mates.includes(2)); assert.ok(!closed(w, q, p.x, p.y, p.z)); assert.equal(h.names[2], 'Тарас');
  w.action(1, { type: 'lock', id: f.id, do: 'kick', who: 2 }); assert.ok(!h.mates.includes(2)); assert.ok(closed(w, q, p.x, p.y, p.z)); w.action(2, { type: 'raze', id: f.id }); run(w, 6); assert.ok(wardOf(w, h), 'чужий не розбере');
});
test('Кодовий замок: на дверях і скрині без пристрою', () => {
  const [w, p, q, h] = yard(); w.forts = w.forts.filter((f) => f.kind !== 'ward'); const c = w.forts.find((f) => f.kind === 'chest'); put(p, c.x + 0.8, c.y, c.z); put(q, c.x - 0.8, c.y, c.z); w.action(1, { type: 'lock', id: c.id, do: 'set', code: '1111' }); assert.ok(!c.lock, 'без самого замка ніяк'); p.gear.back = w.make('milpack'); w.giveOrDrop(p, w.make('codelock')); w.action(1, { type: 'use', uid: [...allItems(p)].find((i) => i.item === 'codelock').uid }); assert.equal(c.lock, 'new'); assert.ok(passes(w, q, c), 'без коду ще не тримає'); p.yaw = Math.atan2(p.x - c.x, p.z - c.z); p.pitch = -1; w.drainEvents(); w.action(1, { type: 'interact' }); assert.ok(w.drainEvents().some((e) => e.type === 'keypad' && e.id === c.id), 'E дає панель'); w.action(1, { type: 'lock', id: c.id, do: 'set', code: '1111' }); assert.equal(c.lock, true); const [lx, ly, lz] = lockSpot(c), aim = () => { const X = lx - p.x, Y = ly - p.y - 1.65, Z = lz - p.z; p.yaw = Math.atan2(-X, -Z); p.pitch = Math.atan2(Y, Math.hypot(X, Z)); }; aim(); assert.equal(w.findInteract(p)?.kind, 'lock'); p.yaw += 0.35; assert.notEqual(w.findInteract(p)?.kind, 'lock'); assert.ok(![...allItems(p)].some((i) => i.item === 'codelock'));
  assert.ok(!passes(w, q, c)); assert.ok(!w.nearbyBoxes(q).length, 'чужий не бачить вмісту'); w.drainEvents(); w.action(2, { type: 'lock', id: c.id, do: 'try', code: '1111' }); assert.ok(passes(w, q, c)); assert.ok(w.nearbyBoxes(q).length);
  w.action(1, { type: 'lock', id: c.id, do: 'off' }); assert.ok(!c.lock); assert.ok([...allItems(p)].some((i) => i.item === 'codelock')); assert.ok(FORTS.ward);
});

function garage(type = 'raptor') { const [w, p, q] = fresh(900, 8200); const v = makeCar(w, { type, x: p.x + 4, z: p.z, yaw: 0 }, true); w.vehicles = [v]; for (const o of [p, q]) o.gear.back = w.make('milpack'); put(p, ...((d) => [d[0], p.y, d[1]])(toWorld(v, -VEHICLES[type].wid / 2 - 0.6, 0))); return [w, p, q, v]; }
test('Сигналізація: чужому замкнено, сирена кличе, брелок передається', () => {
  const [w, p, q, v] = garage('niva'); w.giveOrDrop(p, w.make('caralarm')); const it = [...allItems(p)].find((i) => i.item === 'caralarm'); w.action(1, { type: 'use', uid: it.uid }); run(w, ALARM.time + 1); assert.equal(v.alarm?.owner, 1); const fob = [...allItems(p)].find((i) => i.item === 'keyfob'); assert.equal(fob?.car, v.uid); assert.ok(![...allItems(p)].some((i) => i.item === 'caralarm'));
  w.action(1, { type: 'car', do: 'lock' }); assert.ok(locked(v)); put(q, p.x, p.y, p.z); assert.ok(barred(q, v) && barred(p, v), 'замкнене не відчинить і господар'); assert.ok(!w.nearbyCars(q).length && !w.nearbyCars(p).length); w.enterCar(p, v); assert.ok(p.vehicle === null && !(v.siren > 0), 'від господаря сирена мовчить'); w.drainEvents(); w.enterCar(q, v); assert.equal(q.vehicle, null); assert.ok(v.siren > 0); assert.ok(w.drainEvents().some((e) => e.type === 'siren'));
  put(p, v.x + 60, map.terrain.height(v.x + 60, v.z), v.z); w.action(1, { type: 'car', do: 'panic', uid: v.uid }); assert.ok(!(v.siren > 0), 'вимкнули з брелка'); put(p, v.x + ALARM.range + 30, 5, v.z); w.action(1, { type: 'car', do: 'lock', uid: v.uid }); assert.ok(v.alarm.on, 'задалеко'); w.enterCar(q, v); run(w, ALARM.siren + 1); assert.ok(!(v.siren > 0), 'сама стихає');
  put(p, q.x, q.y, q.z); for (const g of Object.values(p.gear)) if (g?.cargo) g.cargo = g.cargo.filter((i) => i !== fob); w.giveOrDrop(q, fob); w.action(1, { type: 'car', do: 'lock' }); assert.ok(v.alarm.on, 'без брелка не відімкнути'); w.action(2, { type: 'car', do: 'lock' }); assert.ok(!v.alarm.on); w.enterCar(q, v); assert.equal(q.vehicle, v.uid); w.leaveCar(q); assert.ok(v.idle > 0, 'двигун працює далі'); w.action(2, { type: 'car', do: 'lock' }); assert.ok(v.alarm.on && !v.idle, 'брелок замкнув і заглушив'); v.att.doorL = null; assert.ok(!locked(v), 'без дверей замок не тримає');
  assert.equal(fitAlarm(w, q, v), false); const s = JSON.parse(JSON.stringify(w.save())); assert.equal(s.vehicles[0].alarm.owner, 1);
});
test('Капот, багажник, вікна: руками й з брелка; двигун дорогих заводиться здалеку', () => {
  const [w, p, , v] = garage('raptor2'), d = VEHICLES.raptor2; 
  const [fx, fz] = toWorld(v, 0, -d.len / 2 - 0.8); put(p, fx, p.y, fz, Math.atan2(fx - v.x, fz - v.z)); p.pitch = -0.4; const f = w.findInteract(p); assert.equal(f?.part, 'hood'); w.action(1, { type: 'interact' }); assert.ok(v.open.hood); w.action(1, { type: 'interact' }); assert.ok(!v.open.hood); w.action(1, { type: 'car', do: 'win' }); assert.ok(v.open.win); assert.ok(cabinSky(v) > ALARM.sky[0]);
  fitAlarm(w, p, v); put(p, v.x + 50, p.y, v.z); w.action(1, { type: 'car', do: 'hood', uid: v.uid }); assert.ok(v.open.hood); w.action(1, { type: 'car', do: 'lock', uid: v.uid }); assert.ok(v.alarm.on && !v.open.hood && !v.open.win, 'замок усе зачиняє'); assert.equal(cabinSky(v), ALARM.sky[0]);
  const fuel = v.fuel; w.action(1, { type: 'car', do: 'engine', uid: v.uid }); assert.ok(v.idle > 0); run(w, 20); assert.ok(v.fuel < fuel && v.heat > 0.2); w.action(1, { type: 'car', do: 'engine', uid: v.uid }); assert.ok(!(v.idle > 0)); v.fuel = 0; w.action(1, { type: 'car', do: 'engine', uid: v.uid }); assert.ok(!(v.idle > 0), 'без пального ні'); assert.equal(fobCars(w, p)[0].v, v); v.fuel = 50; v.type = 'niva'; w.action(1, { type: 'car', do: 'engine', uid: v.uid }); assert.ok(!(v.idle > 0), 'дешеві лише ключем');
  assert.deepEqual(Object.keys(VEHICLES).filter((t) => VEHICLES[t].remote), ['raptor2', 'raptor3', 'rhino', 'nomad', 'dune', 'hybrid', 'truck', 'chumak', 'apc', 'apclab']); assert.ok(Object.values(VEHICLES).every((q) => CLASSES[q.cls])); p.vehicle = v.uid; p.y = map.terrain.height(v.x, v.z); p.x = v.x; p.z = v.z; assert.equal(openSky(w, p), cabinSky(v)); assert.ok(slotsOf('niva').includes('hood'));
});
test('Нові навички ростуть від справ', () => {
  const [w, p] = fresh(900, 8200); w.vehicles = []; w.setInput(1, { mx: 0, mz: 1, yaw: 0, pitch: 0, sprint: true }); run(w, 6); assert.ok(p.skills.endure > 0); w.setInput(1, {}); const z = makeZombie(w, p.x, p.z - 1.1); z.mine = true; w.zombies = [z]; for (let i = 0; i < 60 && !(p.skills.force > 0); i++) { Object.assign(p, { stamina: 100, held: null }); z.hp = 100; z.x = p.x; z.z = p.z - 1.1; z.y = p.y; w.setInput(1, { yaw: 0, pitch: -0.25, fire: i % 2 === 0 }); run(w, 0.4); } assert.ok(p.skills.force > 0);
  assert.equal(Object.keys(SKILLS).length, 11); const drain = (l) => { p.skills = { endure: needFor(l) }; p.stamina = 100; w.zombies = []; p.meds = {}; w.setInput(1, { mz: 1, sprint: true, yaw: 2 }); run(w, 2); return 100 - p.stamina; }; const a = drain(0), b = drain(10); assert.ok(b < a * (1.05 - SKILL.gain.drain), `${a} → ${b}`);
});
test('Брелок: ЛКМ замикає, удар і чужа рука кличуть, брелок пищить; сигналізацію можна вимкнути', () => {
  const [w, p, q, v] = garage('niva'); fitAlarm(w, p, v); const heard = []; const emit = w.emit.bind(w); w.emit = (e) => { heard.push(e); return emit(e); };
  const fob = [...allItems(p)].find((i) => i.item === 'keyfob'); w.action(1, { type: 'use', uid: fob.uid }); assert.ok(v.alarm.on, 'замкнено'); jolt(w, v, p); assert.ok(v.siren > 0, 'удар господаря теж чути'); assert.ok(heard.some((e) => e.type === 'fobbeep' && e.player === p.id));
  heard.length = 0; for (let i = 0; i < 150; i++) stepCars(w, 1 / 30); assert.ok(heard.filter((e) => e.type === 'fobbeep').length >= 2, 'брелок пищить і далі');
  w.action(1, { type: 'car', do: 'lock', uid: v.uid }); assert.equal(v.siren, 0); assert.ok(v.alarm.on, 'спершу тихо, замок лишився'); maul(w, v, v.x + 1, v.z, 5); assert.ok(v.siren > 0, 'зомбі');
  w.action(1, { type: 'car', do: 'guard', uid: v.uid }); assert.ok(v.alarm.mute && v.siren === 0); jolt(w, v, q); assert.equal(v.siren, 0); w.action(1, { type: 'car', do: 'guard', uid: v.uid }); jolt(w, v, q); assert.ok(v.siren > 0);
});
