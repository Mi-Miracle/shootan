import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { TICK, RIFT } from '../src/sim/config.js';
import { startStorm, nestsNear } from '../src/sim/rift.js';
import { openSky } from '../src/sim/storm.js';
import { makePerson } from '../src/sim/people.js';
import { makeZombie } from '../src/sim/zombies.js';
import { HOWLERS } from '../src/sim/geography.js';
import { ZoneMap } from '../src/sim/zone.js';
import { buildingAt } from '../src/sim/senses.js';

const fresh = () => { const w = new World({ seed: 5 }), p = w.addPlayer(1); w.zombies = []; w.animals = []; w.respawns = []; w.animalRespawns = []; w.storm.t = 1e9; w.weather.rain = 0; return [w, p]; };
const run = (w, s, f) => { for (let i = 0; i < s / TICK; i++) { w.animals = []; w.step(TICK); f?.(); } };
const stand = (p, x, y, z) => Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true, landing: 0 });

test('Викид: просто неба за одну заграву гинеш, під дахом живий', () => {
  const [w, p] = fresh(); let waves = 0; startStorm(w); w.storm.t = 0.1; const at = { x: p.x, z: p.z }; run(w, RIFT.peak + 1, () => { w.zombies = []; if (p.alive) stand(p, at.x, w.map.terrain.height(at.x, at.z), at.z); waves += w.drainEvents().filter((e) => e.type === 'wave').length; });
  assert.equal(waves, RIFT.waves.length); assert.ok(!p.alive); assert.equal(p.cause, 'sky');
});
/** Скільки секунд піку живе гравець під відкритим небом чи в авто; Infinity: пережив. */
const lasts = (prep) => { const [w, p] = fresh(); prep(w, p); const at = { x: p.x, z: p.z }; let s = 0, dead = Infinity; startStorm(w); w.storm.t = 0.1; run(w, RIFT.peak + 1, () => { w.zombies = []; s += TICK; if (!p.alive) dead = Math.min(dead, s); else if (p.vehicle === null) stand(p, at.x, w.map.terrain.height(at.x, at.z), at.z); }); return dead; };
test('Викид: ні костюм, ні авто не рятують, лише дають час добігти', () => {
  const bare = lasts(() => {}), suit = lasts((w, p) => { for (const [k, i] of [['head', 'chemhood'], ['body', 'sarcophag'], ['legs', 'sarcopants'], ['feet', 'sealboots'], ['hands', 'sealgloves']]) p.gear[k] = w.make(i); }), car = lasts((w, p) => { const v = w.vehicles[0]; w.enterCar(p, v); assert.equal(p.vehicle, v.uid); });
  assert.ok(bare > 25 && bare < 35, `просто неба ${bare}`); assert.ok(suit > bare + 5 && suit < RIFT.peak, `костюм ${suit}`); assert.ok(car > bare + 5 && car < RIFT.peak, `авто ${car}`);
});
test('Викид: рація попереджає на будь-якій частоті, вимкнена мовчить', () => {
  const heard = (on) => { const [w, p] = fresh(), r = w.make('radio'); Object.assign(r, { on, mem: Array(8).fill(1700), ch: 0 }); p.gear.carry = r; p.cheat = { god: true }; const got = [], take = () => { for (const e of w.drainEvents()) if (e.type === 'radio') got.push(e.text); }; w.storm.t = 299; run(w, 1, take); assert.equal(w.storm.phase, 'calm'); w.storm.t = 0; run(w, RIFT.warn + RIFT.peak + 2, take); assert.equal(w.storm.phase, 'calm'); return got; };
  const l = heard(true); assert.equal(l.length, 6, l.join(' | ')); assert.match(l[0], /5 хв/); assert.match(l[1], /Ревуни/); assert.match(l[5], /Відбій/); assert.equal(heard(false).length, 0);
});
test('Викид: хто з\'явився посеред заграви, має час добігти під дах', () => {
  const [w, p] = fresh(); startStorm(w); w.storm.t = 0; run(w, 1); w.respawn(p); assert.ok(p.mercy > 0); const at = { x: p.x, z: p.z }; run(w, 20, () => { w.zombies = []; stand(p, at.x, w.map.terrain.height(at.x, at.z), at.z); }); assert.ok(p.alive && p.hp > 99, `${p.hp}`);
});
test('Ревуни стоять на ЧАЕС і в Прип\'яті', () => {
  const map = new ZoneMap(); for (const [x, z] of HOWLERS) assert.ok(map.plan.props.some((q) => q.type === 'howler' && q.x === x && q.z === z), `${x} ${z}`);
});
test('Викид: вибите вікно поруч пропускає трохи неба, ціле ні', () => {
  const [w, p] = fresh(), b = w.map.buildings.find((q) => q.inside && q.panes.some((o) => o.whole) && q.doors.length), q = b.panes.find((o) => o.whole), I = b.inside, cx = (I.minX + I.maxX) / 2, cz = (I.minZ + I.maxZ) / 2, l = Math.hypot(cx - q.x, cz - q.z);
  stand(p, q.x + (cx - q.x) / l * 0.8, q.y - 1, q.z + (cz - q.z) / l * 0.8); assert.ok(buildingAt(w, p.x, p.z)); const whole = openSky(w, p); w.broken.add(q.brk); const hole = openSky(w, p); assert.ok(hole > whole && hole < 0.4, `${whole} ${hole}`);
});
test('Викид: люди біжать під дах, зомбі потім лютують, поруч з\'являються знахідки', () => {
  const [w, p] = fresh(), b = w.map.buildings.find((q) => q.inside && q.doors.length), d = b.doors[0], out = [d.ox + (d.ox - d.ix) * 9, d.oz + (d.oz - d.iz) * 9]; p.cheat = { god: true, ghost: true }; stand(p, out[0] + 2, w.map.terrain.height(...out) + 0.2, out[1]);
  const m = makePerson(w, 'loner', ...out); w.zombies = [m]; startStorm(w); run(w, 35, () => { w.zombies = [m]; }); assert.ok(buildingAt(w, m.x, m.z), 'людина в хаті');
  w.storm.t = 0; run(w, RIFT.peak - 2, () => { w.zombies = [m]; }); assert.equal(m.state === 'dead', false);
  const near = nestsNear(w, 0, 0, 1000, true); let got = 0; for (let n = 1; n < 12 && !got; n++) { w.storm.n = n; w.riftCache = null; const q = nestsNear(w, 0, 0, 1000, true).flatMap((o) => o.list).find((a) => a.find); if (!q) continue; w.storm.n = n - 1; stand(p, q.x + 30, q.y, q.z); const had = w.loot.size; w.storm.phase = 'peak'; w.storm.t = 0; w.step(TICK); got = [...w.loot.values()].filter((l) => l.fresh).length; assert.ok(w.loot.size >= had); } assert.ok(got > 0, `знахідки ${near.length}`); assert.ok(w.storm.rage > 0);
  const z = makeZombie(w, p.x + 5, p.z); assert.ok(z.state === 'idle');
});
/** Скільки секунд гравець пробіг під піком заграви, а далі він у безпеці after секунд. Рахує, скільки разів знудило. */
const dash = (secs, after, prep) => { const [w, p] = fresh(); prep?.(w, p); startStorm(w); w.storm.t = 0.1; const at = { x: p.x, z: p.z }, sick = []; let s = 0; run(w, secs + after, () => { w.zombies = []; s += TICK; if (s > secs && w.storm.phase === 'peak') Object.assign(w.storm, { phase: 'calm', k: 0, t: 1e9 }); if (p.alive) stand(p, at.x, w.map.terrain.height(at.x, at.z), at.z); for (const e of w.drainEvents()) if (e.type === 'vomit') sick.push(e); }); return [p, sick]; };
test('Викид: хто трішки пробіг просто неба, того потім нудить і він втрачає кров, але виживає', () => {
  const [p, sick] = dash(4, 45); assert.ok(p.alive); assert.ok(sick.length >= 2 && sick.every((e) => e.blood), `${sick.length}`); assert.ok(p.blood < 95 && p.blood > 60, `кров ${p.blood}`);
  const [q] = dash(4, 90); assert.ok(!q.ills.sky, 'минає само'); const [far] = dash(14, 45); assert.ok(far.blood < p.blood - 5, `довше під небом, більше крові: ${far.blood} ${p.blood}`);
  const [, calm] = dash(4, 45, (w, r) => { r.meds.settle = 240; }); assert.equal(calm.length, 0, 'пігулки від нудоти помагають');
});
