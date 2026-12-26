import test from 'node:test';
import assert from 'node:assert/strict';
import { ZoneMap } from '../src/sim/zone.js';
import { TICK } from '../src/sim/config.js';
import { Host } from '../src/net/host.js';
import { Replica } from '../src/net/replica.js';
import { allItems } from '../src/sim/inventory.js';

const mapS = new ZoneMap(), I0 = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };
/** Сервер і гравці в одному процесі, рядки між ними запізнюються на lag кроків. */
function net(saved = null, key = '') {
  const host = new Host({ map: mapS, saved, key }), N = { host, all: [], bytes: 0, now: 0, wires: [] }; host.world.happen.next = 1e9; host.world.storm.t = 1e9;
  N.join = (name, { lag = 0, token = `${name}-token-0123456789`, key } = {}) => { const g = { lag }, post = (fn, s) => N.wires.push([N.now + lag, fn, s]); g.c = host.connect((s) => { N.bytes += s.length; post((q) => g.r.receive(q), s); }); g.r = new Replica({ map: new ZoneMap(), send: (s) => post((q) => host.receive(g.c, q), s), who: { name, token, key } }); g.ev = []; N.all.push(g); return g; };
  N.run = (sec, input = () => I0) => { for (let i = 0; i < sec / TICK; i++) { N.now++; const due = N.wires.filter((q) => q[0] <= N.now); N.wires = N.wires.filter((q) => q[0] > N.now); for (const [, fn, s] of due) fn(s); host.step(); N.all.forEach((g, k) => { g.r.send(input(k, g)); g.ev.push(...g.r.update(TICK)); }); } }; return N;
}
const calm = (N) => { N.host.world.zombies = []; for (const p of N.host.world.players.values()) p.cheat = { god: true, ghost: true }; };

test('Онлайн: двоє заходять, ідуть і бачать одне одного там, де вони є', () => {
  const N = net(), a = N.join('Оля', { lag: 4 }), b = N.join('Тарас', { lag: 4 }); N.run(0.5); assert.equal(a.r.state, 'play'); assert.equal(b.r.state, 'play'); assert.notEqual(a.r.id, b.r.id); calm(N); let off = 0;
  const from = { x: a.r.me.x, z: a.r.me.z }; N.run(3, (k, g) => { off = Math.max(off, Math.hypot(g.r.off.x, g.r.off.z)); return { ...I0, yaw: g.r.me.yaw, mz: k ? 0 : 1, sprint: true }; }); N.run(0.6, (k, g) => ({ ...I0, yaw: g.r.me.yaw }));
  const A = N.host.world.players.get(a.r.id), seen = b.r.world.players.get(a.r.id); assert.ok(Math.hypot(A.x - from.x, A.z - from.z) > 6, 'пройшов'); assert.ok(Math.hypot(a.r.me.x - A.x, a.r.me.z - A.z) < 0.02, 'свій рух збігається з серверним'); assert.ok(off < 0.35, `виправлення ${off}`); assert.ok(seen && Math.hypot(seen.x - A.x, seen.z - A.z) < 0.05, 'друг на місці'); assert.equal(seen.name, 'Оля'); assert.ok(seen.gear.body?.item); assert.ok(b.ev.some((e) => e.type === 'chat'));
  assert.ok(N.bytes / 4.1 / 2 < 160000, `байтів за секунду на гравця: ${Math.round(N.bytes / 4.1 / 2)}`);
});
test('Онлайн: дії йдуть на сервер, речі зникають і з\'являються в усіх, чит не проходить', () => {
  const N = net(), a = N.join('Оля', { lag: 3 }), b = N.join('Тарас', { lag: 3 }); N.run(0.5); calm(N); const W = N.host.world, A = W.players.get(a.r.id), yaw = A.yaw, l = W.placeLoot(W.make('bandage', 2), A.x - Math.sin(yaw), A.y + 0.05, A.z - Math.cos(yaw)); N.run(0.6, (k, g) => ({ ...I0, yaw, pitch: -0.9 })); const id = l?.id ?? [...W.loot.values()].at(-1).id;
  assert.ok(a.r.world.loot.get(id)); assert.ok(b.r.world.loot.get(id)); const uid = W.loot.get(id).it.uid; a.r.act({ type: 'take', uid }); N.run(0.6, () => ({ ...I0, yaw, pitch: -0.9 })); assert.ok([...allItems(a.r.me)].some((i) => i.item === 'bandage')); assert.ok(!b.r.world.loot.has(id), 'у друга теж зникло'); const n = [...allItems(A)].length;
  a.r.act({ type: 'cheat', do: 'kit', id: 'combat' }); N.run(0.3); assert.equal([...allItems(A)].length, n); a.r.chat('Привіт!'); N.run(0.3); assert.ok(b.ev.some((e) => e.type === 'chat' && e.text === 'Привіт!' && e.name === 'Оля'));
  A.cheat = null; W.kill(A, 'fall'); N.run(0.4); assert.ok(!a.r.me.alive); assert.ok(a.ev.some((e) => e.type === 'death')); assert.ok(!b.ev.some((e) => e.type === 'death')); a.r.act({ type: 'respawn' }); N.run(1.5); assert.ok(a.r.me.alive);
});
test('Онлайн: авто їде під руками водія, а пасажир дивиться збоку', () => {
  const N = net(), a = N.join('Оля', { lag: 4 }), b = N.join('Тарас', { lag: 4 }); N.run(0.4); calm(N); const W = N.host.world, A = W.players.get(a.r.id), v = W.vehicles.find((q) => q.starter === a.r.id); assert.ok(v, 'своє авто'); assert.ok(W.vehicles.some((q) => q.starter === b.r.id), 'у друга своє'); v.driver = a.r.id; A.vehicle = v.uid; N.run(0.5); assert.ok(a.r.car, 'веде'); let off = 0; const x = v.x, z = v.z;
  N.run(3, (k, g) => { off = Math.max(off, Math.hypot(g.r.off.x, g.r.off.z)); return { ...I0, mz: k ? 0 : 1, mx: k ? 0 : 0.2, yaw: g.r.me.yaw }; }); assert.ok(Math.hypot(v.x - x, v.z - z) > 4, 'поїхало'); assert.ok(off < 1, `виправлення авто ${off}`); const s = b.r.live.v.get(String(v.uid)); assert.ok(s && Math.hypot(s.x - v.x, s.z - v.z) < 5, 'друг бачить авто');
});
test('Онлайн: хто вийшов, той вернеться на своє місце; пароль; збереження', () => {
  const N = net(null, 'зона'), bad = N.join('Хтось', { key: 'ні' }); N.run(0.2); assert.equal(bad.r.state, 'off'); assert.match(bad.r.lost, /Пароль/); const a = N.join('Оля', { key: 'зона' }); N.run(0.4); calm(N); N.run(1.5, (k, g) => ({ ...I0, mz: 1, yaw: g.r.me.yaw })); const at = { x: a.r.me.x, z: a.r.me.z }, id = a.r.id; N.host.leave(a.c); assert.equal(N.host.world.players.size, 0); const t = N.host.world.time; N.run(1); assert.equal(N.host.world.time, t, 'без гравців час стоїть');
  const M = net(JSON.parse(JSON.stringify(N.host.save())), 'зона'), c = M.join('Оля', { key: 'зона' }); M.run(0.5); assert.equal(c.r.id, id); assert.ok(Math.hypot(c.r.me.x - at.x, c.r.me.z - at.z) < 0.6);
});
test('Онлайн: ніч минає, коли сплять усі; постріл рахує те, що бачив стрілець', () => {
  const N = net(), a = N.join('Оля', { lag: 6 }), b = N.join('Тарас', { lag: 6 }); N.run(0.4); calm(N); const W = N.host.world; W.time = 24 + 23; W.animals = []; const [A, B] = [a, b].map((g) => W.players.get(g.r.id)); for (const p of [A, B]) Object.assign(p, { food: 90, water: 90, felt: 20, warmth: 90, bleeding: 0 }); const t = W.time; const sleep = (p) => { p.action = { type: 'sleep', uid: null, t: 0, dur: 0.1, label: '' }; }; sleep(A); N.run(0.5); assert.ok(W.time - t < 0.5, 'сам не проспить'); sleep(B); N.run(2.6); assert.ok(W.time - t > 4, 'удвох проспали');
  let hit = 0; const z = { id: 9999, x: 10, y: 0, z: 0, state: 'chase' }; W.zombies = [z]; for (let i = 0; i < 12; i++) { z.x = 10 + i; N.host.tick += 3; N.host.remember(); } N.host.rewind({ saw: N.host.tick - 9 }, () => { hit = z.x; }); assert.ok(Math.abs(hit - 18) < 0.01, `${hit}`); assert.equal(z.x, 21); W.zombies = [];
});
test('Сервер: роздає гру, пускає вебсокетом, береже світ, не віддає чужих файлів', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), { WebSocket } = await import('ws'), { startHost } = await import('../tools/host.mjs');
  const T = mkdtempSync(join(tmpdir(), 'shutan-')), dist = join(T, 'dist'); mkdirSync(dist); writeFileSync(join(dist, 'index.html'), '<title>Шутан</title>'); writeFileSync(join(T, 'secret.txt'), 'x'); const S = await startHost({ dir: join(T, 'server'), dist, port: 0, log: () => {} }), at = `127.0.0.1:${S.port}`;
  try {
    assert.match(await (await fetch(`http://${at}/`)).text(), /Шутан/); assert.equal((await (await fetch(`http://${at}/net.json`)).json()).online, true); for (const p of ['/..%2fsecret.txt', '/%2e%2e/secret.txt', '/../secret.txt', '/server/config.json']) assert.equal((await fetch(`http://${at}${p}`)).status, 404, p);
    const alien = new WebSocket(`ws://${at}/ws`, { headers: { origin: 'https://evil.example' } }); await new Promise((ok) => { alien.on('close', ok); alien.on('error', ok); }); assert.equal(S.host.clients.size, 0);
    const ws = new WebSocket(`ws://${at}/ws`), map = new ZoneMap(); await new Promise((ok) => ws.on('open', ok)); const r = new Replica({ map, send: (s) => ws.send(s), who: { name: 'Бот', token: 'b'.repeat(24) } }); ws.on('message', (d) => r.receive(String(d))); for (let i = 0; i < 200 && r.state !== 'play'; i++) await new Promise((ok) => setTimeout(ok, 25)); assert.equal(r.state, 'play');
    const x = r.me.x, z = r.me.z; for (let i = 0; i < 60; i++) { r.send({ ...I0, mz: 1, yaw: r.me.yaw }); r.update(1 / 60); await new Promise((ok) => setTimeout(ok, 16)); } assert.ok(Math.hypot(r.me.x - x, r.me.z - z) > 1); ws.send('{"i":[0,"зіпсоване"]}'); ws.send('не json'); await new Promise((ok) => setTimeout(ok, 100)); assert.equal(S.host.online(), 1); ws.close();
  } finally { await S.stop(); assert.ok(existsSync(join(T, 'server', 'world.json'))); rmSync(T, { recursive: true }); }
});
test('Онлайн: двері дому, подія й торгівля доходять до друга, а світ устигає за часом', () => {
  const N = net(), gs = ['Оля', 'Тарас', 'Іван', 'Рома'].map((n) => N.join(n, { lag: 2 })); N.run(0.4); calm(N); const W = N.host.world, A = W.players.get(gs[0].r.id), f = { id: W.newId(), home: 1, kind: 'door', x: A.x + 3, y: A.y, z: A.z, rot: 0, w: 1, h: 2, open: false }; W.homes.push({ id: 1, owner: A.id, mates: [], name: 'Дім', unit: false, rects: [], y0: 0, y1: 5, x: A.x, y: A.y, z: A.z, at: { x: A.x, y: A.y, z: A.z } }); W.forts.push(f); N.run(0.4);
  const col = gs[1].r.map.col, shut = () => !col.clear(f.x, f.y + 1, f.z - 1, f.x, f.y + 1, f.z + 1); assert.ok(shut(), 'друг упирається у двері'); f.open = true; N.run(0.4); assert.ok(!shut(), 'відчинені пускають'); assert.equal(gs[1].r.world.homes[0].owner, A.id); W.forts = []; N.run(0.4); assert.equal(gs[1].r.world.forts.length, 0);
  W.happen.list.push({ id: 77, kind: 'convoy', x: A.x + 60, y: 0, z: A.z, rot: 0, t: 1, phase: 'on', born: W.time, props: [{ type: 'evcrate', x: A.x + 60, y: 0, z: A.z, rot: 0 }], crates: [], heard: [] }); N.run(0.2); assert.equal(gs[2].r.world.happen.list.length, 1); W.happen.list = []; N.run(0.2); assert.equal(gs[2].r.world.happen.list.length, 0);
  gs.forEach((g, i) => { const p = W.players.get(g.r.id), q = mapS.places[i]; Object.assign(p, { x: q.x, z: q.z, y: mapS.terrain.height(q.x, q.z) }); W.life.visit(q.x, q.z); }); N.wires = []; W.life.fresh = true; for (let i = 0; i < 120; i++) N.host.step(); const t = performance.now(); for (let i = 0; i < 180; i++) N.host.step(); const ms = (performance.now() - t) / 180; assert.ok(ms < 16, `крок ${ms.toFixed(1)} мс`); if (process.env.SHOW) console.log('ms', ms, W.zombies.length, W.players.size);
});
test('Онлайн: код замка друг не бачить, набирає його сам, а межа пристрою тримає його однаково на сервері й на екрані', () => {
  const N = net(), a = N.join('Оля', { lag: 4 }), b = N.join('Тарас', { lag: 4 }); N.run(0.5); calm(N); const W = N.host.world, A = W.players.get(a.r.id), B = W.players.get(b.r.id); let at = null; for (let k = 0; k < 40 && !at; k++) { const x = A.x + Math.cos(k) * (30 + k * 3), z = A.z + Math.sin(k) * (30 + k * 3); if (![0, 6, 12, 18].some((d) => mapS.isRoad(x, z + d) || mapS.col.near(x, z + d, 1.5).length || mapS.terrain.height(x, z + d) < 2.5)) at = { x, z, y: mapS.terrain.height(x, z) }; } assert.ok(at);
  const h = { id: 501, owner: A.id, mates: [], names: { [A.id]: 'Оля' }, name: 'Дім', unit: false, rects: [{ minX: at.x - 2, maxX: at.x + 2, minZ: at.z - 2, maxZ: at.z + 2 }], y0: at.y - 1, y1: at.y + 4, ...at, at: { ...at, yaw: 0 } }, ward = { id: 502, home: 501, kind: 'ward', ...at, rot: 0, lock: true, code: '4812' }; Object.assign(A, at, { x: at.x + 1 }); Object.assign(B, { x: at.x, z: at.z + 14, y: mapS.terrain.height(at.x, at.z + 14), vx: 0, vz: 0 }); W.homes.push(h); W.forts.push(ward); N.run(0.6);
  const seen = b.r.world.forts.find((f) => f.id === 502); assert.ok(seen?.lock); assert.equal(seen.code, undefined); assert.ok(!JSON.stringify(b.r.world.forts).includes('4812')); let off = 0; N.run(3, (k, g) => { off = Math.max(off, Math.hypot(g.r.off.x, g.r.off.z)); return { ...I0, mz: k ? 1 : 0, yaw: 0 }; }); assert.ok(B.z > at.z + 7.9, `спинився за ${(B.z - at.z).toFixed(1)} м`); assert.ok(B.z < at.z + 9, 'дійшов до межі'); assert.ok(off < 0.4, `виправлення ${off}`);
  b.r.act({ type: 'lock', id: 502, do: 'try', code: '1111' }); N.run(0.3); assert.deepEqual(h.mates, []); b.r.act({ type: 'lock', id: 502, do: 'try', code: '4812' }); N.run(0.3); assert.deepEqual(h.mates, [B.id]); N.run(1.5, (k) => ({ ...I0, mz: k ? 1 : 0, yaw: 0 })); assert.ok(B.z < at.z + 6, 'після коду заходить');
});
