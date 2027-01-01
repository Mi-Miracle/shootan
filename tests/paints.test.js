import assert from 'node:assert/strict';
import test from 'node:test';
import { airbrushed, lookOf, patrol, suitsCar } from '../src/sim/paints.js';
import { paintOf } from '../src/sim/damage.js';
import { FRAME, flips } from '../src/client/livery.js';
import { VEHICLES, makeCar } from '../src/sim/vehicles.js';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';

const map = new ZoneMap();
const setup = (type) => { const w = new World({ map, seed: 1 }), p = w.addPlayer('p'); w.life.visit(900, 8200); w.happen.next = w.storm.t = 1e9; Object.assign(p, { x: 900, z: 8200, y: map.terrain.height(900, 8200) + 0.05, vehicle: null, cheat: { god: true } }); w.vehicles.length = 0; const v = makeCar(w, { type, x: p.x + 2.2, z: p.z, yaw: 0 }, true); v.y = p.y; w.vehicles.push(v); return { w, p, v }; };
const kit = (w, p) => { const it = w.make('airbrush'); p.gear.carry = it; return it; };

test('з заводу топові авто вже з малюнком, решта в звичайному кольорі', () => {
  const top = ['raptor2', 'raptor3', 'rhino', 'nomad', 'dune', 'hybrid', 'truck', 'chumak', 'apc', 'apclab']; assert.deepEqual(Object.keys(VEHICLES).filter((t) => VEHICLES[t].cls === 4), top);
  for (const type of Object.keys(VEHICLES)) { assert.equal(airbrushed(type), top.includes(type), type); for (let i = 0; i < 40; i++) { const l = lookOf({ type, color: i / 40 }); if (airbrushed(type)) assert.ok(suitsCar(type, l.c, l.art), type); else assert.equal(l, null); } }
  assert.ok(patrol({ type: 'hybrid', color: 0.3 })); assert.ok(!patrol({ type: 'hybrid', color: 0.3, paint: { c: 'black', art: 'none' } }));
});
test('звичайне авто фарбують звичайною емаллю, без малюнків', () => {
  for (const type of ['niva', 'coach', 'raptor']) {
    const { w, p, v } = setup(type), paint = (c, art) => w.action('p', { type: 'paint', uid: v.uid, c, art }); kit(w, p); paint('black', 'wolf'); assert.equal(p.action, null); paint('red', 'police'); assert.equal(p.action, null); paint('violet', 'none'); assert.equal(p.action, null);
    v.att.hood && (v.att.hood.dye = ['golf', 0.2]); paint('red', 'none'); assert.equal(p.action?.type, 'paint'); for (let i = 0; i < 6 * 60; i++) w.step(1 / 60); assert.deepEqual(lookOf(v), { c: 'red', art: 'none' }); assert.ok(!v.att.hood?.dye); assert.equal(paintOf(v)[2], 'red');
  }
});
test('написи на бортах: відрізки в межах авто й не перетинаються', () => {
  for (const type of Object.keys(FRAME)) for (const art of ['rally', 'police']) { const F = FRAME[type], l = flips(type, art); assert.ok(l.length && l.length < 4); let at = F.F; for (const [a, b] of l) { assert.ok(a >= at && b > a, `${type} ${art}`); at = b; } assert.ok(at <= F.R); }
  for (const type of Object.keys(VEHICLES)) assert.equal(!!FRAME[type], airbrushed(type), type);
});
test('блимавки й сирена: лише поліцейське авто, сирена виє й без водія', () => {
  const { w, p, v } = setup('hybrid'), press = (n) => w.action('p', { type: 'cabin', do: 'beacon', n }); w.enterCar(p, v); press(2); assert.equal(v.beacon, 2); for (let i = 0; i < 30; i++) w.step(1 / 60); assert.equal(v.beacon, 2); w.leaveCar(p); for (let i = 0; i < 30; i++) w.step(1 / 60); assert.equal(v.beacon, 2, 'вийшов, а вона виє далі'); v.idle = 0; v.att.battery.charge = 0; for (let i = 0; i < 30; i++) w.step(1 / 60); assert.equal(v.beacon, 0, 'акумулятор сів');
  const g = setup('golf'); g.w.enterCar(g.p, g.v); g.w.action('p', { type: 'cabin', do: 'beacon', n: 2 }); assert.ok(!g.v.beacon);
});
test('аерограф фарбує за кілька секунд, фарби на три рази', () => {
  const { w, p, v } = setup('raptor2'); kit(w, p); const looks = [['lime', 'dragon'], ['pearl', 'petryk'], ['violet', 'space']];
  for (const [c, art] of looks) { w.action('p', { type: 'paint', uid: v.uid, c, art }); assert.equal(p.action?.type, 'paint'); for (let i = 0; i < 9 * 60; i++) w.step(1 / 60); assert.deepEqual(v.paint, { c, art }); }
  assert.equal(p.gear.carry ?? null, null, 'порожній аерограф зник'); w.action('p', { type: 'paint', uid: v.uid, c: 'black', art: 'fire' }); assert.equal(p.action, null);
});
test('чужі назви, інше авто чи без аерографа: нічого', () => {
  const a = setup('raptor3'); a.w.action('p', { type: 'paint', uid: a.v.uid, c: 'black', art: 'wolf' }); assert.equal(a.p.action, null); kit(a.w, a.p); a.w.action('p', { type: 'paint', uid: a.v.uid, c: 'constructor', art: 'wolf' }); assert.equal(a.p.action, null);
});
