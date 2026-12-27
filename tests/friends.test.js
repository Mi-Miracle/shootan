import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addressOf, shortOf } from '../src/net/address.js';
import { answer, find, homely, wide } from '../tools/lan.mjs';
import { fetchTunnel, tunnel } from '../tools/tunnel.mjs';
import { lobby } from '../tools/lobby.mjs';

test('Адреса друга: приймає все, що надсилають у чаті, і вертається з короткого вигляду', () => {
  const T = 'https://blue-cat-sings-loud.trycloudflare.com';
  for (const [a, b] of [['192.168.0.5', 'http://192.168.0.5:5180'], [' 192.168.0.5:6000/ ', 'http://192.168.0.5:6000'], ['http://192.168.0.5:5180/', 'http://192.168.0.5:5180'], ['«192.168.0.5»', 'http://192.168.0.5:5180'], ['blue-cat-sings-loud', T], [`${T}/`, T], ['blue-cat-sings-loud.trycloudflare.com', T], ['http://blue-cat-sings-loud.trycloudflare.com', T], ['play.example.com', 'http://play.example.com:5180'], ['https://play.example.com/x', 'https://play.example.com'], ['localhost:5180', 'http://localhost:5180']]) { assert.equal(addressOf(a), b, a); assert.equal(addressOf(shortOf(b)), b, `назад ${b}`); }
  assert.equal(addressOf(shortOf('http://play.example.com')), 'http://play.example.com'); for (const a of ['', '  ', 'привіт', 'javascript:alert(1)', 'file:///c:/x', 'a b', 'http://me:pass@host.com', null]) assert.equal(addressOf(a), null, String(a));
});
test('Пошук у мережі: сервер озивається своїм, сміття не рахується', async () => {
  assert.equal(wide({ address: '192.168.5.7', netmask: '255.255.254.0' }), '192.168.5.255'); assert.ok(homely('192.168.1.2') && homely('172.20.0.1') && !homely('8.8.8.8') && !homely('172.40.0.1'));
  const port = 20000 + process.pid % 20000, hush = answer(port, () => ({ id: 'a1', name: 'Хутір', port: 5180, players: 2, locked: true, proto: 7 })); await new Promise((ok) => setTimeout(ok, 50)); const l = await find({ port, to: ['127.0.0.1'], wait: 500 }); hush();
  assert.deepEqual(l, [{ id: 'a1', name: 'Хутір', address: '127.0.0.1:5180', players: 2, locked: true, proto: 7 }]); assert.deepEqual(await find({ port, to: ['127.0.0.1'], wait: 150 }), []);
});
test('Програма зв\'язку: обірване чи чуже завантаження не лишає файла', async () => {
  const T = mkdtempSync(join(tmpdir(), 'shutan-')), file = join(T, 'cloudflared.exe'), kit = 'cloudflared-windows-amd64.exe', give = (s, n = s.length) => async () => new Response(s, { headers: { 'content-length': String(n) } });
  try { await assert.rejects(fetchTunnel(() => {}, { file, kit, get: give('<html>') })); await assert.rejects(fetchTunnel(() => {}, { file, kit, get: give('MZ12', 90) })); assert.ok(!existsSync(file)); let k = 0; await fetchTunnel((v) => { k = v; }, { file, kit, get: give('MZ12') }); assert.equal(k, 1); assert.equal(readFileSync(file, 'latin1'), 'MZ12'); } finally { rmSync(T, { recursive: true }); }
});
test('Адреса для інтернету: беремо її з того, що пише програма, і лише коли зв\'язок уже є', async () => {
  const T = mkdtempSync(join(tmpdir(), 'shutan-')), exe = join(T, 'fake'); writeFileSync(exe, '#!/bin/sh\necho "see https://api.trycloudflare.com/x" >&2\necho "|  https://one-two-three-four.trycloudflare.com  |" >&2\nsleep 0.3\necho "INF Registered tunnel connection connIndex=0" >&2\nsleep 0.2\n', { mode: 0o755 });
  try { if (process.platform !== 'win32') { const log = [], t = Date.now(); await new Promise((ok) => tunnel(1, { exe, on: (u) => log.push(u, Date.now() - t > 250), off: ok })); assert.deepEqual(log, ['https://one-two-three-four.trycloudflare.com', true]); } assert.equal(await new Promise((ok) => tunnel(1, { exe: join(T, 'нема'), on: () => {}, off: ok })), true); } finally { rmSync(T, { recursive: true }); }
});
test('Сервер із гри: запускається кнопкою, пускає гру з ярлика, чужу сторінку ні, а зупинений зберігає світ', async () => {
  const T = mkdtempSync(join(tmpdir(), 'shutan-')), port = 40000 + process.pid % 20000; writeFileSync(join(T, 'config.json'), JSON.stringify({ port, note: 'моє' }));
  const L = lobby({ dir: T, prepare: async () => { const { build } = await import('vite'); if (!existsSync(new URL('../dist/index.html', import.meta.url))) await build({ logLevel: 'error' }); } }), web = createServer((q, r) => { if (!L.handle(q, r)) { r.writeHead(404); r.end(); } }); await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
  const at = `http://127.0.0.1:${web.address().port}`, post = (p, o = {}, origin = at) => fetch(`${at}/friends/${p}`, { method: 'POST', headers: { origin }, body: JSON.stringify(o) }), state = async () => (await fetch(`${at}/friends.json`)).json(), till = async (s) => { for (let i = 0; i < 300; i++) { const q = await state(); if (q.state === s) return q; if (s === 'on' && q.error) assert.fail(q.error); await new Promise((ok) => setTimeout(ok, 100)); } assert.fail(`не дочекалися: ${s}`); };
  try {
    assert.equal((await post('start', {}, 'https://evil.example')).status, 403); assert.equal((await fetch(`${at}/friends.json`, { headers: { origin: 'https://evil.example' } })).status, 403); assert.equal((await state()).state, 'off');
    await post('start', { name: 'Хутір', password: 'зона', pvp: 'дурня' }); const s = await till('on'); assert.equal(s.port, port); assert.equal(s.name, 'Хутір'); const cfg = JSON.parse(readFileSync(join(T, 'config.json'), 'utf8')); assert.equal(cfg.note, 'моє'); assert.equal(cfg.pvp, 'duel');
    const mine = await fetch(`http://127.0.0.1:${port}/net.json`, { headers: { origin: 'http://localhost:5173' } }), j = await mine.json(); assert.equal(mine.headers.get('access-control-allow-origin'), 'http://localhost:5173'); assert.equal(j.locked, true); assert.equal((await fetch(`http://127.0.0.1:${port}/net.json`, { headers: { origin: 'https://evil.example' } })).headers.get('access-control-allow-origin'), null);
    const { WebSocket } = await import('ws'), ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { origin: 'http://localhost:5173' } }), got = new Promise((ok) => ws.on('message', (d) => ok(String(d)))); await new Promise((ok) => ws.on('open', ok)); ws.send(JSON.stringify({ hi: j.proto, name: 'Бот', token: 'b'.repeat(24), key: 'ні' })); assert.match(await got, /Пароль/);
    const other = lobby({ dir: T, prepare: async () => {} }); await other.start({ name: 'Другий' }); assert.match(other.state.error, /уже запущено/); await post('stop'); await till('off'); assert.ok(existsSync(join(T, 'world.json')));
  } finally { L.stop(); await new Promise((ok) => web.close(ok)); web.closeAllConnections?.(); for (let i = 0; i < 50 && L.state.state !== 'off'; i++) await new Promise((ok) => setTimeout(ok, 100)); rmSync(T, { recursive: true }); }
});
