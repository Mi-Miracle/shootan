import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTS, PAINTS, lookOf } from '../src/sim/paints.js';
import { VEHICLES, makeCar } from '../src/sim/vehicles.js';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';

const map = new ZoneMap();
const setup = (type) => { const w = new World({ map, seed: 1 }), p = w.addPlayer('p'); w.life.visit(900, 8200); w.happen.next = w.storm.t = 1e9; Object.assign(p, { x: 900, z: 8200, y: map.terrain.height(900, 8200) + 0.05, vehicle: null, cheat: { god: true } }); w.vehicles.length = 0; const v = makeCar(w, { type, x: p.x + 2.2, z: p.z, yaw: 0 }, true); v.y = p.y; w.vehicles.push(v); return { w, p, v }; };
const kit = (w, p) => { const it = w.make('airbrush'); p.gear.carry = it; return it; };

test('з заводу «Сапсан» і «Яструб» уже з малюнком, решта авто без', () => {
  for (const type of ['raptor2', 'raptor3']) for (let i = 0; i < 40; i++) { const l = lookOf({ type, color: i / 40 }); assert.ok(PAINTS[l.c] && ARTS[l.art], type); }
  for (const type of Object.keys(VEHICLES)) if (!/^raptor[23]$/.test(type)) assert.equal(lookOf({ type, color: 0.5 }), null);
});
test('аерограф фарбує за кілька секунд, фарби на три рази', () => {
  const { w, p, v } = setup('raptor2'); kit(w, p); const looks = [['lime', 'dragon'], ['pearl', 'petryk'], ['violet', 'space']];
  for (const [c, art] of looks) { w.action('p', { type: 'paint', uid: v.uid, c, art }); assert.equal(p.action?.type, 'paint'); for (let i = 0; i < 9 * 60; i++) w.step(1 / 60); assert.deepEqual(v.paint, { c, art }); }
  assert.equal(p.gear.carry ?? null, null, 'порожній аерограф зник'); w.action('p', { type: 'paint', uid: v.uid, c: 'black', art: 'fire' }); assert.equal(p.action, null);
});
test('чужі назви, інше авто чи без аерографа: нічого', () => {
  const a = setup('raptor3'); a.w.action('p', { type: 'paint', uid: a.v.uid, c: 'black', art: 'wolf' }); assert.equal(a.p.action, null); kit(a.w, a.p); a.w.action('p', { type: 'paint', uid: a.v.uid, c: 'constructor', art: 'wolf' }); assert.equal(a.p.action, null);
  const b = setup('niva'); kit(b.w, b.p); b.w.action('p', { type: 'paint', uid: b.v.uid, c: 'black', art: 'wolf' }); assert.equal(b.p.action, null);
});
