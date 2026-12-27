import test from 'node:test';
import assert from 'node:assert/strict';
import { RIFT, SHELTER, TICK } from '../src/sim/config.js';
import { startStorm } from '../src/sim/rift.js';
import { nearestShelter, safeSpot, skyIn } from '../src/sim/shelter.js';
import { DENS } from '../src/sim/dens.js';
import { openSky } from '../src/sim/storm.js';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';

const map = new ZoneMap(), bare = { map, broken: new Set(), forts: [], storm: { n: 0 } }, S = map.plan.structs;
/* Те, що ховає завжди (перевіряє другий тест); хати й сараї сюди не рахуємо, вони лише роблять ближче. */
const SURE = /^(dugout|pohrib|ruincellar|drywell|heatwell|panel|hall|shop|store|garage|station|works|hangar|cellar|bunker|barn)$/, sure = S.filter((s) => SURE.test(s.type)), G = 700, grid = new Map(); for (const s of sure) { const k = `${Math.floor(s.x / G)}|${Math.floor(s.z / G)}`; grid.set(k, [...grid.get(k) ?? [], s]); }
const far = (x, z) => { let d = 999; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of grid.get(`${Math.floor(x / G) + i}|${Math.floor(z / G) + j}`) ?? []) d = Math.min(d, Math.hypot(s.x - x, s.z - z)); return d; };
const share = (list, lim) => list.filter((d) => d > lim).length / list.length;

test('Укриття: від доріг, місць і будь-якої суші до даху можна добігти, поки виють сирени', () => {
  const roads = map.roads.filter((r) => !r.street && r.kind !== 'rail').flatMap((r) => r.pts.map((p) => far(...p))), land = []; for (let x = -11800; x < 11800; x += 350) for (let z = -11800; z < 11800; z += 350) if (map.terrain.at(x, z) > 2) land.push(far(x, z));
  assert.ok(share(roads, SHELTER.near + 60) < 0.02, `дороги ${share(roads, SHELTER.near + 60)}`); assert.ok(share(land, SHELTER.wild) < 0.01, `суша ${share(land, SHELTER.wild)}`); assert.ok(Math.max(...roads, ...land) < 700); for (const p of map.places) assert.ok(far(p.x, p.z) < 420, p.name ?? p.kind);
  for (const s of S.filter((q) => DENS[q.type])) assert.ok(!map.plan.onRoad(s.x, s.z, s.w, s.d, 0));
});
test('Укриття: у землянці, підвалі, багатоповерхівці й гаражі є куди сховатися, у руїні без даху ні', () => {
  const kinds = {}; for (const s of S) (kinds[s.type] ??= []).push(s); const pick = (t, n) => { const l = kinds[t] ?? []; return Array.from({ length: Math.min(n, l.length) }, (_, i) => l[Math.floor(i * l.length / Math.min(n, l.length))]); };
  for (const [t, n] of [['dugout', 10], ['pohrib', 6], ['ruincellar', 6], ['drywell', 5], ['heatwell', 5], ['panel', 3], ['garage', 3], ['shop', 2], ['store', 1], ['cellar', 1], ['bunker', 1], ['works', 1], ['barn', 3], ['ruin', 3]]) for (const s of pick(t, n)) {
    const ci = map.index(s.x, s.z), ch = map.load(ci), b = ch.buildings.find((q) => q.type === t && Math.hypot(q.x - s.x, q.z - s.z) < 1), at = safeSpot(bare, b); assert.equal(!!at, t !== 'ruin', `${t} ${s.x.toFixed()} ${s.z.toFixed()}`);
    if (DENS[t]) { assert.equal(b.panes.length, 0); assert.ok(!b.props.some((q) => q.type.startsWith('sign')), 'без знаків'); }
    map.drop(ci);
  }
});
test('Сховки під землею: сходами й драбиною заходять і виходять, речі лежать на дні, а не на землі', () => {
  const T = [(x, z) => [x, z], (x, z) => [z, -x], (x, z) => [-x, -z], (x, z) => [-z, x]], run = (w, p, s, I, stop) => { w.setInput(1, { mx: 0, mz: 0, yaw: p.yaw, pitch: 0, ...I }); for (let i = 0; i < s / TICK; i++) { w.zombies = []; w.animals = []; w.step(TICK); if (stop?.()) break; } };
  for (const type of Object.keys(DENS)) if (!DENS[type].deep) for (let rot = 0; rot < 4; rot++) {
    const s = S.find((q) => q.type === type && q.rot === rot); if (!s) continue; const w = new World({ map, seed: 7 }), p = w.addPlayer(1), G = map.terrain.height(s.x, s.z, true), at = (x, z) => { const [a, b] = T[rot](x, z); return [s.x + a, s.z + b]; }, tag = `${type} ${rot} ${s.x} ${s.z}`, ladder = type.endsWith('well'), X = { dugout: -0.75, pohrib: -0.75, ruincellar: -1.75 }[type] ?? 0;
    p.cheat = { god: true, ghost: true }; w.storm.t = 1e9; w.happen.next = 1e9; w.life.visit(s.x, s.z); const [x, z] = at(X, ladder ? 3 : 6), [tx, tz] = at(X, 0); Object.assign(p, { x, z, y: map.terrain.height(x, z) + 0.05, yaw: Math.atan2(x - tx, z - tz), vx: 0, vy: 0, vz: 0, grounded: true });
    if (ladder) { const f = w.findInteract(p); p.pitch = -0.6; w.action(1, { type: 'interact' }); assert.ok(p.climb, `${tag}: драбина ${f?.kind}`); run(w, p, 6, { mz: -1 }); p.climb = null; run(w, p, 1.2, { mz: 1 }); } else run(w, p, 5, { mz: 1 }, () => Math.hypot(p.x - tx, p.z - tz) < 0.45);
    assert.ok(p.y < G - DENS[type].sink + 0.3 && p.y > G - DENS[type].sink - 0.1, `${tag}: спустився на ${(p.y - G).toFixed(2)}`); assert.ok(openSky(w, p) < 0.05 || type === 'ruincellar', `${tag}: небо ${openSky(w, p)}`); const l = w.placeLoot(w.make('nails'), p.x, p.y + 0.3, p.z); assert.ok(Math.abs(l.y - p.y) < 0.2, `${tag}: річ на дні`);
    if (ladder) { p.yaw += Math.PI; const [lx, lz] = at(0, 1.5); p.yaw = Math.atan2(p.x - lx, p.z - lz); run(w, p, 1.4, { mz: 1 }); p.yaw = Math.atan2(...(([a, b]) => [-a, -b])(T[rot](0, 1))); run(w, p, 7, { mz: 1 }, () => !p.climb && p.y > G - 0.7); } else { p.yaw += Math.PI; run(w, p, 5, { mz: 1 }, () => p.y > G - 0.7 && Math.hypot(p.x - tx, p.z - tz) > 4.2); } assert.ok(p.y > G - 0.7, `${tag}: вийшов, ${(p.y - G).toFixed(2)}`);
    // Зверху на насип можна вийти, і крізь землю не провалюються
    const [hx, hz] = at(0, -1); Object.assign(p, { x: hx, z: hz, y: map.terrain.height(hx, hz) + 0.3, vx: 0, vy: 0, vz: 0, climb: null }); run(w, p, 1, {}); assert.ok(p.y > G - 0.3, `${tag}: стоїть на землі ${(p.y - G).toFixed(2)}`);
  }
});
test('Укриття: дошки на всіх вибитих вікнах роблять із хати укриття, а перед загравою гравцеві кажуть, куди бігти', () => {
  const w = new World({ seed: 5 }), p = w.addPlayer(1), b = w.map.buildings.find((q) => q.type === 'house' && q.panes.length > 2); w.zombies = []; w.animals = []; const I = b.inside, x = (I.minX + I.maxX) / 2, z = (I.minZ + I.maxZ) / 2, y = b.y + 0.12;
  for (const q of b.panes) if (q.brk !== undefined) w.broken.add(q.brk); assert.ok(skyIn(w, b, x, y, z) > 0.05); assert.equal(safeSpot(w, b), null); const real = w.boarded; w.boarded = () => true; assert.equal(skyIn(w, b, x, y, z), 0); assert.ok(safeSpot(w, b)); w.boarded = real;
  const o = nearestShelter(w, p.x, p.z, 2000); assert.ok(o); startStorm(w); w.drainEvents(); let told = null; for (let i = 0; i < 6 / TICK; i++) { w.zombies = []; w.step(TICK); told ??= w.drainEvents().find((e) => e.type === 'msg' || /укриття/i.test(JSON.stringify(e))); } assert.ok(told); assert.ok(openSky(w, p) > 0); assert.ok(RIFT.warn >= 60);
});
