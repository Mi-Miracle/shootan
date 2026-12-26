import test from 'node:test';
import assert from 'node:assert/strict';
import { RIFT, SHELTER, TICK } from '../src/sim/config.js';
import { startStorm } from '../src/sim/rift.js';
import { nearestShelter, safeSpot, skyIn } from '../src/sim/shelter.js';
import { openSky } from '../src/sim/storm.js';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';

const map = new ZoneMap(), bare = { map, broken: new Set(), forts: [], storm: { n: 0 } }, S = map.plan.structs;
/* Те, що ховає завжди (перевіряє другий тест); хати й сараї сюди не рахуємо, вони лише роблять ближче. */
const SURE = /^(dugout|panel|hall|shop|store|garage|station|works|hangar|cellar|bunker|barn)$/, sure = S.filter((s) => SURE.test(s.type)), G = 700, grid = new Map(); for (const s of sure) { const k = `${Math.floor(s.x / G)}|${Math.floor(s.z / G)}`; grid.set(k, [...grid.get(k) ?? [], s]); }
const far = (x, z) => { let d = 999; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of grid.get(`${Math.floor(x / G) + i}|${Math.floor(z / G) + j}`) ?? []) d = Math.min(d, Math.hypot(s.x - x, s.z - z)); return d; };
const share = (list, lim) => list.filter((d) => d > lim).length / list.length;

test('Укриття: від доріг, місць і будь-якої суші до даху можна добігти, поки виють сирени', () => {
  const roads = map.roads.filter((r) => !r.street && r.kind !== 'rail').flatMap((r) => r.pts.map((p) => far(...p))), land = []; for (let x = -11800; x < 11800; x += 350) for (let z = -11800; z < 11800; z += 350) if (map.terrain.at(x, z) > 2) land.push(far(x, z));
  assert.ok(share(roads, SHELTER.near + 60) < 0.02, `дороги ${share(roads, SHELTER.near + 60)}`); assert.ok(share(land, SHELTER.wild) < 0.01, `суша ${share(land, SHELTER.wild)}`); assert.ok(Math.max(...roads, ...land) < 700); for (const p of map.places) assert.ok(far(p.x, p.z) < 420, p.name ?? p.kind);
  for (const s of S.filter((q) => q.type === 'dugout')) assert.ok(!map.plan.onRoad(s.x, s.z, s.w, s.d, 0));
});
test('Укриття: у землянці, підвалі, багатоповерхівці й гаражі є куди сховатися, у руїні без даху ні', () => {
  const kinds = {}; for (const s of S) (kinds[s.type] ??= []).push(s); const pick = (t, n) => { const l = kinds[t] ?? []; return Array.from({ length: Math.min(n, l.length) }, (_, i) => l[Math.floor(i * l.length / Math.min(n, l.length))]); };
  for (const [t, n] of [['dugout', 14], ['panel', 3], ['garage', 3], ['shop', 2], ['store', 1], ['cellar', 1], ['bunker', 1], ['works', 1], ['barn', 3], ['ruin', 3]]) for (const s of pick(t, n)) {
    const ci = map.index(s.x, s.z), ch = map.load(ci), b = ch.buildings.find((q) => q.type === t && Math.hypot(q.x - s.x, q.z - s.z) < 1), at = safeSpot(bare, b); assert.equal(!!at, t !== 'ruin', `${t} ${s.x.toFixed()} ${s.z.toFixed()}`);
    if (t === 'dugout') { assert.equal(b.panes.length, 0); const d = b.doors[0]; for (const k of [0.6, 1.6, 2.6]) { const x = d.ox + (d.ox - d.ix) * k, z = d.oz + (d.oz - d.iz) * k, y = map.terrain.height(x, z); assert.ok(Math.abs(y - b.y) < 1.3, `поріг ${s.x.toFixed()} ${s.z.toFixed()}: ${(y - b.y).toFixed(2)}`); } }
    map.drop(ci);
  }
});
test('Укриття: дошки на всіх вибитих вікнах роблять із хати укриття, а перед загравою гравцеві кажуть, куди бігти', () => {
  const w = new World({ seed: 5 }), p = w.addPlayer(1), b = w.map.buildings.find((q) => q.type === 'house' && q.panes.length > 2); w.zombies = []; w.animals = []; const I = b.inside, x = (I.minX + I.maxX) / 2, z = (I.minZ + I.maxZ) / 2, y = b.y + 0.12;
  for (const q of b.panes) if (q.brk !== undefined) w.broken.add(q.brk); assert.ok(skyIn(w, b, x, y, z) > 0.05); assert.equal(safeSpot(w, b), null); const real = w.boarded; w.boarded = () => true; assert.equal(skyIn(w, b, x, y, z), 0); assert.ok(safeSpot(w, b)); w.boarded = real;
  const o = nearestShelter(w, p.x, p.z, 2000); assert.ok(o); startStorm(w); w.drainEvents(); let told = null; for (let i = 0; i < 6 / TICK; i++) { w.zombies = []; w.step(TICK); told ??= w.drainEvents().find((e) => e.type === 'msg' || /укриття/i.test(JSON.stringify(e))); } assert.ok(told); assert.ok(openSky(w, p) > 0); assert.ok(RIFT.warn >= 60);
});
