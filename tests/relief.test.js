import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { World } from '../src/sim/world.js';
import { RELIEF } from '../src/sim/relief.js';
import { BRIDGES } from '../src/sim/geography.js';
import { trackOf } from '../src/sim/railline.js';
import { paneKey } from '../src/sim/base.js';

const map = new ZoneMap(), T = map.terrain, on = (x, z) => T.height(x, z, true), place = (n) => map.places.find((p) => p.name === n);
const mid = (l, k = 0.5) => l.sort((a, b) => a - b)[Math.floor(l.length * k)];
/** Наскільки високо, у градусах, підіймається довколишня земля над поглядом. */
const horizon = (x, z) => { const y = on(x, z) + 1.7; let top = -9; for (let q = 0; q < 8; q++) for (let d = 40; d < 520; d += 60) top = Math.max(top, (on(x + Math.sin(q * 0.785) * d, z + Math.cos(q * 0.785) * d) - y) / d); return Math.atan(top) * 57.3; };

test('Рельєф: земля горбиста, схили прохідні', () => {
  const spots = []; for (let i = 0; spots.length < 24; i++) { const x = Math.sin(i * 12.9) * 11000, z = Math.cos(i * 7.7) * 11000; if (on(x, z) > 2) spots.push([x, z]); }
  const now = mid(spots.map((p) => horizon(...p))), was = T.flat(() => mid(spots.map((p) => horizon(...p)))); assert.ok(now > 3.5 && now > was * 4, `${was} і ${now}`);
  const hs = [...T.rough(129)].filter((h) => h > 1); assert.ok(mid(hs, 0.95) - mid(hs, 0.05) > 40); assert.ok(Math.max(...hs) < 110);
  const sl = []; for (let i = 0; i < 40; i++) { const H = T.tile((i * 37) % 94, (i * 53) % 94); for (let k = 0; k < 64 * 64; k += 7) { const o = Math.floor(k / 64) * 65 + k % 64; if (H[o] > 1) sl.push(Math.hypot(H[o + 1] - H[o], H[o + 65] - H[o]) / 4); } } assert.ok(mid(sl, 0.97) < 0.45, `круті схили: ${mid(sl, 0.97)}`);
});
test('Рельєф: дорогами й колією можна їхати, вода лишилась на своєму місці', () => {
  const near = (x, z) => BRIDGES.some((b) => x > b.x0 - 90 && x < b.x1 + 90 && z > b.z0 - 90 && z < b.z1 + 90);
  for (const r of map.roads) if (!r.street) for (let i = 1; i < r.pts.length; i++) { const [a, b] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 5 || near(...a) || near(...b)) continue; const g = Math.abs(T.relief.at(...b) - T.relief.at(...a)) / l; assert.ok(g < RELIEF.grade * 1.35, `${r.kind} ${a.map(Math.round)}: ${g}`); }
  const K = trackOf(map); for (let s = 60; s < K.len - 60; s += 60) { const a = K.at(s), b = K.at(s + 60); assert.ok(Math.abs(T.relief.at(a[0], a[1]) - T.relief.at(b[0], b[1])) / 60 < 0.045, `колія ${a.slice(0, 2).map(Math.round)}`); }
  for (const s of map.plan.structs) if (s.type === 'sunken') assert.ok(on(s.x, s.z) < -3, `${s.x} ${s.z}`); for (const n of ['Прип\'ять', 'ЧАЕС', 'Стара заводь (Затон)']) { const p = place(n); assert.ok(Math.abs(T.relief.at(p.x, p.z)) < 0.01, n); }
});
test('Рельєф: під хатами земля підіймається рівно, тож двері й ґанки такі, як були', () => {
  const S = map.plan.structs.filter((s, i) => i % 4 === 0 && /^(house|bighouse|shop|garage|barn|panel|hall|dugout|pohrib|ruincellar|drywell)$/.test(s.type)), up = (s, i, j) => T.relief.at(s.x + i * (s.w / 2 + 1), s.z + j * (s.d / 2 + 1)), off = S.map((s) => Math.max(...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([i, j]) => Math.abs(up(s, i, j) - up(s, 0, 0))))); assert.ok(S.length > 300); assert.ok(mid(off, 0.95) < 0.25, `${mid(off, 0.95)}`);
});
test('Рельєф: давнє збереження підіймається разом із землею, номери речей переходять на нові', () => {
  const w = new World({ map, seed: 5 }), p = w.addPlayer('p'), h = map.plan.structs.find((s) => s.type === 'house' && T.relief.at(s.x, s.z) > 15), at = [h.x + 9, h.z + 9]; Object.assign(p, { x: at[0], z: at[1], y: on(...at) }); w.life.visit(...at); const v = w.vehicles[0]; Object.assign(v, { x: at[0] + 8, z: at[1] }); const box = w.placeLoot(w.make('axe'), at[0] + 1, p.y + 0.4, at[1]);
  // Робимо з нього збереження пласкої Зони
  const b = map.buildings.find((q) => q.x === h.x && q.z === h.z), pane = b.panes[0], d = JSON.parse(JSON.stringify(w.save())), old = (x, z) => T.flat(() => on(x, z)), sink = old(h.x, h.z) - on(h.x, h.z); delete d.hills;
  const me = d.players[0], car = d.vehicles.find((q) => q.uid === v.uid), l = d.loot.find((q) => q.id === box.id), lift = l.y - on(l.x, l.z); me.y = old(me.x, me.z); car.y = old(car.x, car.z) + 0.3; l.y = old(l.x, l.z) + lift;
  d.homes = [{ id: 901, owner: 'p', mates: [], names: {}, name: 'Дім', unit: false, rects: [{ ...b.inside }], x: h.x, z: h.z, y: b.y + sink, y0: b.y + sink - 1, y1: b.y + sink + 9 }]; d.forts = [{ id: 902, home: 901, kind: 'boards', x: pane.x, y: pane.y + sink - pane.h / 2, z: pane.z, rot: pane.rot, w: pane.w, h: pane.h, pane: paneKey({ ...pane, y: pane.y + sink }) }];
  // Ділянка, де озеро висохло: на ній виросли дерева й номери зсунулися
  let ci = -1, was, now, k; const keys = (c) => c.breakables.map((o) => `${o.kind}|${o.x.toFixed(2)}|${o.z.toFixed(2)}`); for (let c = 11; c < map.n * map.n && ci < 0; c += 13) { const cx = c % map.n, cz = Math.floor(c / map.n), A = T.flat(() => T.tile(cx, cz)); if (!A.some((y) => y < 1) || !T.tile(cx, cz).some((y, i) => y > 3 && A[i] < 1)) continue; was = T.flat(() => keys(map.build(c))); now = keys(map.build(c)); k = was.findLastIndex((q, i) => now.indexOf(q) >= 0 && now[i] !== q); if (k >= 0) ci = c; }
  assert.ok(ci >= 0); d.broken = [ci * 16384 + k];
  const n = new World({ map, seed: 5 }); assert.ok(n.load(d)); const q = n.players.get('p'), c2 = n.vehicles.find((o) => o.uid === v.uid), l2 = [...n.loot.values()].find((o) => o.id === box.id);
  assert.ok(Math.abs(q.y - on(q.x, q.z)) < 0.05, 'гравець на землі'); assert.ok(Math.abs(c2.y - on(c2.x, c2.z) - 0.3) < 0.05, 'авто'); assert.ok(Math.abs(l2.y - on(l2.x, l2.z) - lift) < 0.05, 'річ'); assert.ok(n.boarded(pane), 'вікно лишилося забитим'); assert.ok(Math.abs(n.homes[0].y0 - b.y + 1) < 0.1); assert.deepEqual([...n.broken], [ci * 16384 + now.indexOf(was[k])]);
  const again = JSON.parse(JSON.stringify(n.save())); assert.equal(again.hills, 1); const m = new World({ map, seed: 5 }); assert.ok(m.load(again)); assert.ok(Math.abs(m.players.get('p').y - q.y) < 0.01, 'вдруге не підіймає');
});
