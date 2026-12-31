import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { media, readStations } from '../tools/media.mjs';
import { onTape, playlist } from '../src/sim/cabin.js';

const listen = (h) => new Promise((ok) => { const s = createServer(h); s.listen(0, '127.0.0.1', () => ok([s, `http://127.0.0.1:${s.address().port}`])); });
/** Тиша у wav: sec секунд. */
function wav(sec, hz = 8000) { const n = sec * hz * 2, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b; }
/** Порожні кадри mp3: 128 кбіт, 44100. З міткою ID3 попереду. */
function mp3(frames) { const f = Buffer.alloc(417); f.set([0xff, 0xfb, 0x90, 0]); const id = Buffer.alloc(10 + 300); id.write('ID3'); id[3] = 3; id[8] = 300 >> 7; id[9] = 300 & 127; return Buffer.concat([id, ...Array(frames).fill(f)]); }

test('Тека з музикою: знаходить файли, міряє тривалість, віддає шматками й не випускає назовні', async () => {
  const T = mkdtempSync(join(tmpdir(), 'shutan-m-')), dir = join(T, 'music'); mkdirSync(join(dir, 'Альбом'), { recursive: true }); writeFileSync(join(T, 'secret.mp3'), 'таємне'); writeFileSync(join(dir, '10_друга.wav'), wav(3)); writeFileSync(join(dir, '2 перша.mp3'), mp3(500)); writeFileSync(join(dir, 'Альбом', 'третя.wav'), wav(2)); writeFileSync(join(dir, 'нотатки.txt'), 'x'); writeFileSync(join(dir, 'битий.mp3'), 'не звук');
  const M = media({ dir, list: join(T, 'нема.txt') }), [s, at] = await listen((q, r) => { if (!M.handle(q, r)) { r.writeHead(404); r.end('гра'); } });
  const j = await (await fetch(`${at}/media.json`)).json(); assert.deepEqual(j.tracks.map((t) => t.name), ['2 перша', '10 друга', 'Альбом', 'битий'].map((n) => (n === 'Альбом' ? 'третя' : n))); assert.ok(Math.abs(j.tracks[0].len - 500 * 1152 / 44100) < 0.1, `${j.tracks[0].len}`); assert.equal(j.tracks[1].len, 3); assert.equal(j.tracks[3].len, 0); assert.ok(!JSON.stringify(j).includes(T), 'шляхів не видно');
  const part = await fetch(`${at}/music/1`, { headers: { range: 'bytes=0-3' } }); assert.equal(part.status, 206); assert.equal(await part.text(), 'RIFF'); assert.equal(part.headers.get('content-type'), 'audio/wav'); assert.match(part.headers.get('content-range'), /^bytes 0-3\/48044$/); assert.equal((await fetch(`${at}/music/1`, { headers: { range: 'bytes=999999-' } })).status, 416);
  for (const p of ['/music/99', '/music/../secret.mp3', '/music/%2e%2e%2fsecret.mp3', '/radio/0', '/radio/0?u=http://x']) assert.equal((await fetch(at + p)).status, 404, p); M.stop(); s.close(); rmSync(T, { recursive: true });
});
test('Справжні станції: один потік на всіх, назва пісні окремо від звуку, мовчазна не ламає гру', async () => {
  let opened = 0; const sound = Buffer.alloc(100, 7), title = Buffer.alloc(49); title[0] = 3; title.write("StreamTitle='Гурт - Пісня';", 1);
  const [src, from] = await listen((q, r) => { if (q.url === '/list.m3u') { r.writeHead(200, { 'content-type': 'audio/x-mpegurl' }); r.end(`#EXTM3U\n${from}/live\n`); return; } if (q.url !== '/live') { r.writeHead(404); r.end(); return; } opened++; r.writeHead(200, { 'content-type': 'audio/mpeg', 'icy-metaint': '100' }); const t = setInterval(() => r.write(Buffer.concat([sound, title])), 15); r.on('close', () => clearInterval(t)); });
  const T = mkdtempSync(join(tmpdir(), 'shutan-r-')), list = join(T, 's.txt'); writeFileSync(list, `# коментар\nЖиве | ${from}/live\nСписок | ${from}/list.m3u\nНіма | ${from}/none\nПогане | file:///etc/passwd\nбез адреси\n`); const M = media({ dir: join(T, 'm'), list }), [s, at] = await listen((q, r) => M.handle(q, r) || r.end());
  assert.deepEqual((await (await fetch(`${at}/media.json`)).json()).stations.map((q) => q.name), ['Живе', 'Список', 'Німа']);
  const hear = async (n, need = 900) => { const c = new AbortController(), r = await fetch(`${at}/radio/${n}`, { signal: c.signal }); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); let got = Buffer.alloc(0); for await (const b of r.body) { got = Buffer.concat([got, Buffer.from(b)]); if (got.length > need) break; } c.abort(); return got; };
  const [a, b] = await Promise.all([hear(0), hear(0)]); assert.ok(a.every((x) => x === 7) && b.every((x) => x === 7), 'назви у звук не потрапили'); assert.equal(opened, 1, 'станцію слухаємо один раз'); assert.equal((await (await fetch(`${at}/radio/0.json`)).json()).title, 'Гурт - Пісня'); assert.ok((await hear(1)).every((x) => x === 7), 'список веде до потоку');
  assert.equal((await fetch(`${at}/radio/2`)).status, 502); assert.equal((await (await fetch(`${at}/radio/2.json`)).json()).bad, true); M.stop(); s.close(); src.close(); s.closeAllConnections(); src.closeAllConnections(); rmSync(T, { recursive: true });
});
test('Список станцій гри читається, адреси всі різні', async () => { const { readFileSync } = await import('node:fs'), l = readStations(readFileSync(new URL('../tools/stations.txt', import.meta.url), 'utf8')); assert.ok(l.length >= 10); assert.equal(new Set(l.map((q) => q.url)).size, l.length); });
test('Записи грають по колу однаково в усіх, мішанка бере кожен по разу', () => {
  const l = [{ len: 10 }, { len: 0 }, { len: 30 }]; assert.deepEqual(onTape({ tr: 0, t0: 100 }, l, 105), { i: 0, at: 5, k: 0 }); assert.equal(onTape({ tr: 0, t0: 100 }, l, 111).i, 1); assert.equal(onTape({ tr: 2, t0: 100 }, l, 135).i, 0); assert.equal(onTape({ tr: 99, t0: 0 }, l, 1).i, 2); assert.equal(onTape({ tr: 0 }, [], 5), null); assert.ok(onTape({ tr: 0, t0: 9e9 }, l, 5).at === 5);
  const m = playlist(50, 77); assert.deepEqual([...m].sort((a, b) => a - b), playlist(50, 0)); assert.notDeepEqual(m, playlist(50, 0)); assert.deepEqual(m, playlist(50, 77));
})
test('Вільна пісня йде через нас шматками; помилка каталогу і чужа адреса не проходять', async () => {
  const asked = [], get = async (url, o) => { asked.push([url, o.headers.range]); if (url.includes('/bad99/')) return new Response('ні', { status: 404 }); if (url.includes('/page1/')) return new Response('<html>', { headers: { 'content-type': 'text/html' } }); return new Response(Buffer.from('ID3звук'), { status: 206, headers: { 'content-type': 'audio/mpeg', 'content-range': 'bytes 0-10/99', 'accept-ranges': 'bytes' } }); };
  const T = mkdtempSync(join(tmpdir(), 'shutan-o-')), M = media({ dir: T, get }), [s, at] = await listen((q, r) => { if (!M.handle(q, r)) { r.writeHead(404); r.end('гра'); } });
  const a = await fetch(`${at}/open/D7KyD`, { headers: { range: 'bytes=0-10' } }); assert.equal(a.status, 206); assert.equal(a.headers.get('content-range'), 'bytes 0-10/99'); assert.equal(await a.text(), 'ID3звук'); assert.deepEqual(asked[0], ['https://api.audius.co/v1/tracks/D7KyD/stream?app_name=game', 'bytes=0-10']);
  for (const [p, code] of [['/open/bad99', 502], ['/open/page1', 502], ['/open/..%2Fx', 404], ['/open/http:', 404]]) assert.equal((await fetch(at + p)).status, code, p); M.stop(); s.close(); rmSync(T, { recursive: true });
});
