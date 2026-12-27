import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { RIDES, makeRide } from '../src/sim/rides.js';

const zone = () => { const map = new ZoneMap(), w = new World({ map, seed: 5 }), p = w.addPlayer('a'); w.cheats = true; return { map, w, p }; };
const idle = { mx: 0, mz: 0, yaw: 0, pitch: 0 };

const flat = () => { const w = new World({ seed: 3 }), p = w.addPlayer('a'); w.zombies = []; w.animals = []; for (const s of Object.keys(p.gear)) p.gear[s] = null; w.loot.clear(); w.tidy(p); const give = (item, n = 1, extra = {}) => { const it = w.make(item, n, extra); assert.ok(w.stow(p, it), item); return it; }, run = (sec, I = {}) => { for (let i = 0; i < sec * 60; i++) { w.setInput('a', { ...idle, ...I }); w.step(); } }; return { w, p, give, run }; };
const gunOf = (p) => Object.values(p.gear).find((g) => g?.att && 'mag' in g.att) ?? null;

test('Опущена зброя не стріляє, піднята стріляє', () => {
  const { w, p, give, run } = flat(); const mag = w.make('magak'), gun = give('ak'); gun.att.mag = null; mag.ammo = 10; w.seat(gun, mag); w.hold(p, gun.uid); run(1); const n = gun.ammo; run(0.5, { fire: true, low: true }); assert.equal(gun.ammo, n); run(0.2, { low: true }); run(0.2, { fire: true, low: false }); assert.ok(gun.ammo < n);
});
test('Тримати R: магазин у руку, зброя сховалася; R набиває, ще раз R вставляє', () => {
  const { w, p, give, run } = flat(); p.gear.back = w.make('backpack'); const gun = give('ak'), mag = w.make('magak'); gun.att.mag = null; mag.ammo = 3; w.seat(gun, mag); give('ammo545', 6); w.hold(p, gun.uid); run(1); w.action('a', { type: 'eject' }); run(4);
  assert.equal(gun.att.mag, null); assert.equal(p.gear.carry, mag); assert.equal(p.held, null); assert.equal(mag.ammo, 3); w.action('a', { type: 'reload' }); run(20); assert.equal(mag.ammo, 9); assert.equal(p.gear.carry, mag, 'сам не вставляється'); w.action('a', { type: 'reload' }); run(6); assert.equal(gun.att.mag, mag); assert.equal(gun.ammo, 9); assert.equal(p.held, gun.uid);
  w.action('a', { type: 'eject' }); run(4); w.action('a', { type: 'eject' }); run(20); assert.equal(mag.ammo, 0, 'висипано'); assert.equal(p.gear.carry, mag);
});
test('Річ із кишені й модуль із гнізда вертаються на своє місце, коли береш зброю', () => {
  const { w, p, run } = flat(); const bag = w.make('backpack'); p.gear.back = bag; const it = w.make('beans'); it.cx = 3; it.cy = 2; it.cr = 0; bag.cargo.push(it); const gun = w.make('ak'), mag = gun.att.mag ?? w.make('magak'); if (!gun.att.mag) w.seat(gun, mag); p.gear.shoulder = gun; w.autoHot(p, gun); const i = p.hotbar.indexOf(gun.uid);
  w.action('a', { type: 'put', uid: it.uid, to: { kind: 'gear', slot: 'carry' } }); assert.equal(p.gear.carry, it); w.action('a', { type: 'hot', i }); run(0.2); assert.equal(p.held, gun.uid); assert.ok(bag.cargo.includes(it)); assert.deepEqual([it.cx, it.cy], [3, 2]);
  w.action('a', { type: 'put', uid: mag.uid, to: { kind: 'gear', slot: 'carry' } }); assert.equal(p.gear.carry, mag); assert.equal(gun.att.mag, null); w.action('a', { type: 'hot', i }); run(0.2); assert.equal(gun.att.mag, mag);
  w.action('a', { type: 'assign', i: 4, uid: it.uid }); assert.equal(p.hotbar[4], it.uid); w.action('a', { type: 'assign', i: 4, uid: null }); assert.equal(p.hotbar[4], null);
});

test('Чит «дрезина» приганяє справжню на колію і гра йде далі', () => {
  const { w, p } = zone(); for (const kind of ['drezyna', 'train']) { const n = w.rides.length; w.action('a', { type: 'cheat', do: 'ride', kind }); assert.equal(w.rides.length, n, 'дрезина не лежить серед мотоциклів'); assert.equal(p.ride ?? null, null); for (let i = 0; i < 20; i++) { w.setInput('a', idle); w.step(); } }
  assert.ok(w.trains.length >= 2);
});
test('Чит «човен» ставить човен і нікуди не переносить гравця', () => {
  const { w, p } = zone(), at = [p.x, p.z]; for (const kind of ['rowboat', 'motorboat']) w.action('a', { type: 'cheat', do: 'ride', kind }); assert.deepEqual([p.x, p.z], at); assert.equal(p.ride ?? null, null);
  const l = w.rides.filter((r) => RIDES[r.kind].boat && Math.hypot(r.x - p.x, r.z - p.z) < 17); assert.equal(l.length >= 2, true);
});
test('Збереження з дрезиною серед мотоциклів читається і не зависає', () => {
  const { w, map } = zone(); w.rides.push({ ...makeRide(w, { kind: 'moto', x: 0, z: 0, yaw: 0 }), kind: 'drezyna' }); const n = w.rides.length, q = new World({ map, seed: 5 }); q.addPlayer('a'); q.load(JSON.parse(JSON.stringify(w.save()))); assert.equal(q.rides.filter((r) => RIDES[r.kind].rail).length, 0); assert.ok(q.rides.length < n);
});
test('Фара мотоцикла й велосипеда вмикається клавішею', () => {
  const { w, p } = zone(); for (const kind of ['moto', 'bicycle']) { const r = makeRide(w, { kind, x: p.x + 1, z: p.z, yaw: 0 }); w.rides.push(r); p.ride = { uid: r.uid, kind, seat: 0, v: 0, x: r.x, y: r.y, z: r.z, yaw: 0, lean: 0, steer: 0, pedal: 0 }; r.crew[0] = 'a'; assert.ok(!r.lamp); w.action('a', { type: 'light' }); assert.equal(r.lamp, true); w.action('a', { type: 'light' }); assert.equal(r.lamp, false); }
});
