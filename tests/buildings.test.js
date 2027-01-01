import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { Builder, TEMPLATES } from '../src/sim/worldgen.js';
import { ZONE_BLOCKS } from '../src/sim/blocks.js';
import { makeRng } from '../src/sim/rng.js';
import { DOORS, TICK } from '../src/sim/config.js';
import { buildFort, fortSpot, homeOf, lodging, paneKey, useFort } from '../src/sim/base.js';
import { harm, mendAt, mendCost, mendable, stripAt, stripYield } from '../src/sim/refurbish.js';
import { isPane, windowAt } from '../src/sim/windows.js';
import { panesOnRay, smash } from '../src/sim/damage.js';
import { skyIn } from '../src/sim/shelter.js';
import { Host } from '../src/net/host.js';
import { Replica } from '../src/net/replica.js';

const make = (type, seed = 5) => { const b = new Builder(type, 0, 0, 0, 0); if (ZONE_BLOCKS[type]) ZONE_BLOCKS[type](b, makeRng(seed), { floors: 3, sections: 2, use: 'office' }, () => 0); else TEMPLATES[type](b, 'brick', 'roofR'); return b.b; };
const AX = [['minX', 'maxX'], ['minY', 'maxY'], ['minZ', 'maxZ']];
/** Щілини від 2 мм до 12 см між коробками, крізь які видно те, чого бачити не слід. */
function slits(b) {
  const L = b.boxes.filter((o) => o.mat !== 'hidden' && !o.ghost), cell = new Map(), of = (v) => Math.floor(v / 4), each = (o, e, f) => { for (let i = of(o.minX - e); i <= of(o.maxX + e); i++) for (let k = of(o.minZ - e); k <= of(o.maxZ + e); k++) f(`${i},${k}`); }, out = [];
  for (const o of L) each(o, 0, (k) => { if (!cell.has(k)) cell.set(k, []); cell.get(k).push(o); });
  for (const o of L) { const S = new Set(); each(o, 0.1, (k) => cell.get(k)?.forEach((q) => S.add(q))); const near = [...S], solid = (p) => near.some((q) => AX.every(([a, c], i) => p[i] > q[a] && p[i] < q[c]));
    for (const q of near) for (let a = 0; a < 3; a++) { const g = q[AX[a][0]] - o[AX[a][1]]; if (g < 0.002 || g > 0.12) continue; const u = (a + 1) % 3, v = (a + 2) % 3, lo = [], hi = []; for (const w of [u, v]) { lo[w] = Math.max(o[AX[w][0]], q[AX[w][0]]); hi[w] = Math.min(o[AX[w][1]], q[AX[w][1]]); } if (hi[u] - lo[u] < 0.05 || hi[v] - lo[v] < 0.05) continue;
      for (const s of [0.1, 0.5, 0.9]) for (const t of [0.1, 0.5, 0.9]) { const p = []; p[u] = lo[u] + (hi[u] - lo[u]) * s; p[v] = lo[v] + (hi[v] - lo[v]) * t; p[a] = o[AX[a][1]] + g / 2; if (!solid(p)) out.push(`${b.type} ${'xyz'[a]} ${g.toFixed(3)} ${o.mat}/${q.mat} @${p.map((n) => n.toFixed(2))}`); } } }
  return out;
}
test('Будівлі: між стінами, перекриттями й перегородками немає щілин', () => {
  for (const type of ['panel', 'hall', 'house', 'bighouse', 'shop', 'barn', 'shed', 'garage', 'barracks', 'hangar']) { const l = slits(make(type)).filter((s) => !/\/tar /.test(s)); assert.deepEqual(l.slice(0, 5), [], `${type}: ${l.length}`); } // над перегородками останнього поверху лежить дах, шпари там не видно
});
test('Двері: стулка заповнює проріз, лишається тільки лутка', () => {
  for (const type of ['panel', 'hall', 'house', 'bighouse', 'barracks']) { const b = make(type); assert.ok(b.leaves.length); for (const l of b.leaves) { const r = l.rot + DOORS.swing, x = l.x + Math.cos(r) * l.w / 2, z = l.z - Math.sin(r) * l.w / 2, c = b.cases.find((q) => Math.hypot(q.x - x, q.z - z) < 0.02 && Math.abs(q.y - l.y) < 0.05); assert.ok(c, `${type}: стулка посередині лутки`); assert.ok(Math.abs(c.w - l.w - DOORS.case * 2) < 1e-6 && c.h - l.h < 0.07 && c.h > l.h, `${type}: ${c.w}×${c.h} і ${l.w}×${l.h}`); } }
});

const map = new ZoneMap(), town = map.places.find((q) => q.kind === 'city');
const put = (p, x, y, z, yaw = 0) => Object.assign(p, { x, y, z, yaw, pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, vehicle: null, action: null });
const fresh = () => { const w = new World({ map, seed: 7 }), p = w.addPlayer(1); w.life.visit(town.x, town.z); w.storm.t = 1e9; w.zombies = []; w.animals = []; p.cheat = { god: true, ghost: true }; return [w, p]; };
const open_ = (x, y, z, r = 0.35) => !map.col.near(x, z, r).some((c) => c.minY < y + 1.7 && c.maxY > y + 0.25 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
const run = (w, s) => { for (let i = 0; i < s / TICK; i++) w.step(TICK); };

test('Вікна: зсередини відчиняються, крізь них пролітає куля й світить небо; забиті й зачинені знадвору ні', () => {
  let [w, p] = fresh(), seen = 0; const all = map.panes.filter((o) => isPane(o)); assert.ok(all.length > 100, `вікон ${all.length}`);
  for (const o of all) {
    const q = o.pane, k = q.inn, nx = Math.sin(o.rot) * k, nz = Math.cos(o.rot) * k, y = o.y - 1.5, b = map.buildings.find((s) => s.panes.includes(q)); if (!b.inside || !open_(o.x + nx * 0.9, y, o.z + nz * 0.9)) continue;
    const look = (s) => { put(p, o.x + nx * 0.9 * s, y, o.z + nz * 0.9 * s, Math.atan2(nx * s, nz * s)); return windowAt(w, p, p.y + 1.5, -Math.sin(p.yaw), 0, -Math.cos(p.yaw)); }; if (look(1) !== o || w.findInteract(p)?.kind !== 'window') continue;
    const ray = () => panesOnRay(w, p.x, o.y, p.z, -nx, 0, -nz, 2).some((r) => r.id === o.id); assert.ok(ray()); const sky = skyIn(w, b, p.x, y, p.z); w.action(1, { type: 'interact' }); assert.ok(o.open, 'відчинилось'); assert.ok(!ray(), 'куля скла не зачепить'); assert.ok(skyIn(w, b, p.x, y, p.z) >= sky && skyIn(w, b, p.x, y, p.z) > 0, 'небо світить'); assert.ok(!w.broken.has(o.id));
    const v = JSON.parse(JSON.stringify(w.save())); assert.ok(w.load(v)); p = w.players.get(1); assert.ok(o.open, 'зберігається'); look(1); w.interact(p); assert.ok(!o.open, 'зачинилось');
    if (map.col.clear(o.x - nx * 0.9, o.y, o.z - nz * 0.9, o.x, o.y, o.z) && look(-1) === o) { w.interact(p); assert.ok(!o.open, 'знадвору засувка'); }
    look(1); w.sealed.add(paneKey(q)); w.interact(p); assert.ok(!o.open, 'забите'); w.sealed.clear(); if (++seen > 4) break;
  }
  assert.ok(seen > 2, `перевірено ${seen}`);
});

/** Гравець займає квартиру, де є побиті меблі. */
function settle(w, p) {
  for (const b of map.buildings.filter((q) => q.units?.length > 6)) for (const u of b.units.slice(0, 12)) for (const r of u.rects) for (let x = r.minX + 0.6; x < r.maxX - 0.5; x += 0.5) for (let z = r.minZ + 0.6; z < r.maxZ - 0.5; z += 0.5) for (const a of [0, 1.571, 3.142, 4.712]) {
    if (!open_(x, u.y0 + 0.02, z)) continue; put(p, x, u.y0 + 0.02, z, a); if (typeof fortSpot(w, p, 'chest') === 'string') continue; const l = b.props.map((q) => map.breakables[q.brk]).filter((o) => o?.ruin && ['bed', 'wardrobe', 'sofa', 'sideboard'].includes(o.kind) && o.y > u.y0 - 0.2 && o.y < u.y1 && u.rects.some((q) => o.x > q.minX && o.x < q.maxX && o.z > q.minZ && o.z < q.maxZ)); if (!l.length) continue;
    buildFort(w, p, 'chest'); if (homeOf(w, p)) return l; }
}
const beside = (w, p, o) => { for (let d = 0.8; d < 1.9; d += 0.2) for (let a = 0; a < 6.28; a += 0.3) { const x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; if (!open_(x, o.y, z, 0.3)) continue; put(p, x, o.y + 0.02, z, a); const l = Math.hypot(d, 1.25); p.pitch = -Math.atan2(1.25, d); if (mendable(w, p, o) && mendAt(w, p, p.y + 1.6, -Math.sin(a) * d / l, -1.25 / l, -Math.cos(a) * d / l) === o) return true; } return false; };

test('Меблі вдома: побите лагодять за матеріали, розтрощене складають заново, і все зберігається', () => {
  let [w, p] = fresh(); const list = settle(w, p); assert.ok(list?.length, 'у квартирі є побиті меблі'); const o = list.find((q) => beside(w, p, q)); assert.ok(o, 'до них можна підійти'); assert.equal(harm(w, o), 'ruin'); const low = o.cols[0].maxY, C = mendCost(w, o);
  w.action(1, { type: 'mend', id: o.id }); assert.equal(p.action, null, 'без матеріалів ні'); const lay = () => { for (const [i, n] of [['hammer', 1], ...Object.entries(mendCost(w, o).need)]) w.placeLoot(w.make(i, n), p.x, p.y + 0.05, p.z); }; lay();
  w.action(1, { type: 'mend', id: o.id }); assert.equal(p.action?.type, 'mend'); run(w, C.time * 1.5); assert.equal(harm(w, o), null); assert.ok(!o.ruin && o.cols[0].maxY > low, 'річ знову на повен зріст'); assert.ok(![...w.loot.values()].some((l) => l.it.item === 'board' && Math.hypot(l.x - p.x, l.z - p.z) < 2), 'дошки пішли в діло');
  const v = JSON.parse(JSON.stringify(w.save())); w = new World({ map, seed: 7 }); assert.ok(o.ruin, 'у новому світі побита'); assert.ok(w.load(v)); p = w.players.get(1); assert.ok(!o.ruin, 'після завантаження ціла');
  w.zombies = []; assert.ok(smash(w, o.id)); assert.equal(harm(w, o), 'broken'); assert.ok(o.cols.every((c) => c.gone)); assert.ok(beside(w, p, o)); lay(); w.action(1, { type: 'mend', id: o.id }); assert.equal(p.action?.type, 'mend'); run(w, 12); assert.equal(harm(w, o), null); assert.ok(!w.broken.has(o.id) && o.cols.every((c) => !c.gone));
});
test('Онлайн: відчинене вікно й полагоджені меблі бачать усі', () => {
  const mapC = new ZoneMap(), host = new Host({ map, saved: null, key: '' }), q = []; host.world.storm.t = 1e9; let r; const c = host.connect((s) => q.push(s)); r = new Replica({ map: mapC, send: (s) => host.receive(c, s), who: { name: 'Оля', token: 'olya-token-0123456789' } });
  const go = (n) => { for (let i = 0; i < n; i++) { r.send({ mx: 0, mz: 0, yaw: 0, pitch: 0 }); host.step(); for (const s of q.splice(0)) r.receive(s); r.update(TICK); } }; go(60); assert.equal(r.state, 'play'); const W = host.world, P = [...W.players.values()][0]; W.zombies = []; P.cheat = { god: true, ghost: true };
  const near = (l) => l.filter((o) => mapC.breakables[o.id] && map.breakables[o.id] === o).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0], o = near(map.panes.filter(isPane)); assert.ok(o); W.doors.set(o.id, 1); go(12); assert.ok(mapC.breakables[o.id].open);
  const t = near(Object.values(map.breakables).filter((s) => s.cols.length && s.kind !== 'door')), T = mapC.breakables[t.id]; const mend = () => { W.mended.set(t.id, (W.mended.get(t.id) ?? 0) + 1); W.broken.delete(t.id); }; for (let i = 0; i < 2; i++) { W.broken.add(t.id); go(12); assert.ok(r.world.broken.has(t.id) && T.cols.every((k) => k.gone)); mend(); go(12); assert.ok(!r.world.broken.has(t.id) && T.cols.every((k) => !k.gone), 'знову ціле'); }
  W.broken.add(t.id); W.mended.set(t.id, 0); go(12); assert.ok(r.world.broken.has(t.id) && T.cols.every((k) => k.gone), 'розібране не повертається'); assert.equal(r.world.mended.get(t.id), 0);
  const Q = o.pane, f = { id: W.newId(), home: 0, kind: 'boards', x: Q.x, y: Q.y - Q.h / 2, z: Q.z, rot: Q.rot, w: Q.w, h: Q.h, pane: paneKey(Q), inn: Q.inn }; W.forts.push(f); W.sealed.add(f.pane); go(12); const wood = () => [...(mapC.guests.get(`f${f.id}`) ?? [])].length; assert.ok(r.world.boarded(Q) && wood()); f.open = true; W.sealed.delete(f.pane); go(12); assert.ok(!r.world.boarded(Q) && !wood(), 'дошки відчинено в усіх'); f.open = false; W.sealed.add(f.pane); go(12); assert.ok(r.world.boarded(Q) && wood());
});
test('Сходи: сходинки, майданчики й стінка між маршами не лишають просвітів', () => {
  const b = make('panel'), L = b.boxes.filter((o) => o.mat !== 'hidden'), at = (x, y, z) => L.some((o) => x > o.minX && x < o.maxX && y > o.minY && y < o.maxY && z > o.minZ && z < o.maxZ), Y = b.y + 0.1;
  for (const s of [-7.5, 7.5]) for (let f = 0; f < 2; f++) { const y = Y + f * 3; for (let h = 0.05; h < 3; h += 0.1) { assert.ok(at(s, y + h, 3.7), `стінка між маршами ${h.toFixed(2)}`); assert.ok(at(s, y + h, 1.82), `задня стіна ${h.toFixed(2)}`); assert.ok(at(s + 1.35, y + h, 2.5) && at(s - 1.35, y + h, 2.5), `бокові стіни ${h.toFixed(2)}`); }
    for (const [x, y0, z0, k] of [[-0.69, 0, 4.4, -1], [0.69, 1.5, 3.12, 1]]) for (let i = 0; i <= 4; i++) { const e = z0 + k * 0.32 * i, top = y + y0 + 0.3 * i; if (i) assert.ok(at(s + x, top - 0.05, e - k * 0.05) && at(s + x, top - 0.05, e + k * 0.05), `край сходинки ${i}`); } }
});
test('Забите вікно відчиняється разом із дошками, зсередини', () => {
  const [w, p] = fresh(); let n = 0;
  for (const o of map.panes.filter((q) => isPane(q) && !w.broken.has(q.id))) { const q = o.pane, k = q.inn, nx = Math.sin(o.rot) * k, nz = Math.cos(o.rot) * k, y = o.y - 1.5; if (!open_(o.x + nx * 0.9, y, o.z + nz * 0.9)) continue;
    const look = (s) => put(p, o.x + nx * 0.9 * s, y, o.z + nz * 0.9 * s, Math.atan2(nx * s, nz * s)); look(1); const l = lodging(w, p); if (typeof l === 'string') continue; w.homes = [{ id: 1e6, owner: 1, mates: [], names: {}, ...l, x: p.x, y, z: p.z, at: { x: p.x, y, z: p.z, yaw: 0 } }]; const f = buildFort(w, p, 'boards'); if (f?.pane !== paneKey(q)) continue;
    const shut = () => !map.col.clear(o.x + nx * 0.3, o.y, o.z + nz * 0.3, o.x - nx * 0.3, o.y, o.z - nz * 0.3); assert.ok(w.boarded(q) && shut()); assert.equal(w.findInteract(p)?.ref, f); w.interact(p); assert.ok(f.open && o.open && !w.boarded(q) && !shut(), 'відчинилось із дошками');
    assert.equal(typeof fortSpot(w, p, 'boards'), 'string', 'вдруге не забити'); const v = JSON.parse(JSON.stringify(w.save())); assert.ok(w.load(v)); const P = w.players.get(1), F = w.forts.find((g) => g.pane === f.pane); assert.ok(F.open && !w.boarded(q)); Object.assign(P, { x: o.x + nx * 0.9, y, z: o.z + nz * 0.9, yaw: Math.atan2(nx, nz), pitch: 0, action: null }); w.interact(P); assert.ok(!F.open && !o.open && w.boarded(q) && shut(), 'зачинилось');
    Object.assign(P, { x: o.x - nx * 0.9, z: o.z - nz * 0.9 }); useFort(w, P, F); assert.ok(!F.open, 'знадвору ні'); n++; break; }
  assert.ok(n, 'знайдено вікно');
});
test('Непотрібні меблі розбирають на матеріали, і назад вони не з\'являються', () => {
  let [w, p] = fresh(); const list = settle(w, p), o = list.find((q) => beside(w, p, q)); assert.ok(o); w.action(1, { type: 'part' }); assert.equal(p.action, null, 'без інструмента ні');
  w.placeLoot(w.make('crowbar'), p.x, p.y + 0.05, p.z); const t = stripAt(w, p); assert.ok(t); const Y = stripYield(t), C = mendCost(w, t).need; for (const i of Object.keys(C)) assert.ok((Y[i] ?? 0) <= C[i], 'ремонт і розбирання не дають зиску'); w.action(1, { type: 'part' }); assert.equal(p.action?.type, 'strip'); run(w, 14);
  assert.ok(w.broken.has(t.id) && t.cols.every((c) => c.gone)); assert.equal(harm(w, t), null, 'складати нема з чого'); assert.ok(!mendable(w, p, t)); const v = JSON.parse(JSON.stringify(w.save())); w = new World({ map, seed: 7 }); assert.ok(w.load(v)); assert.ok(w.broken.has(t.id)); assert.equal(harm(w, t), null);
});
