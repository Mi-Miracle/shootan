import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { test } from 'node:test';
import { rich } from '../src/client/cast.js';
import { cast } from '../tools/cast.mjs';

test('Знайомство браузера з грою: лише сторінки цього комп\'ютера, пропозицію забирають раз', async () => {
  const C = cast(), s = createServer((q, r) => { if (!C.handle(q, r)) { r.writeHead(404); r.end(); } }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); const port = s.address().port, own = `http://localhost:${port}`;
  const go = (method, path, body, headers = {}) => new Promise((ok, no) => { const q = request({ port, host: '127.0.0.1', path, method, headers: { host: `localhost:${port}`, ...(method === 'POST' ? { origin: own } : {}), ...headers } }, (r) => { let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => ok([r.statusCode, t && JSON.parse(t)])); }); q.on('error', no); q.end(body); });
  assert.deepEqual(await go('GET', '/cast/offer'), [200, {}]); assert.equal((await go('POST', '/cast/offer', 'v=0 раз'))[0], 200); assert.deepEqual(await go('GET', '/cast/offer'), [200, { sdp: 'v=0 раз' }]); assert.deepEqual(await go('GET', '/cast/offer'), [200, {}]);
  await go('POST', '/cast/answer', 'v=0 старе'); await go('POST', '/cast/offer', 'v=0 два'); assert.deepEqual(await go('GET', '/cast/answer'), [200, {}], 'стара відповідь зникла');
  assert.equal((await go('POST', '/cast/offer', 'щось'))[0], 400); assert.equal((await go('POST', '/cast/offer', 'v=0', { origin: 'https://evil.example' }))[0], 403); assert.equal((await go('GET', '/cast/offer', null, { host: 'evil.example' }))[0], 403); assert.equal((await go('GET', '/cast/offer', null, { origin: 'https://evil.example' }))[0], 403); assert.match((await go('GET', '/cast/where'))[1].dir, /remote$/); assert.equal((await go('GET', '/cast/where', null, { origin: 'https://evil.example' }))[0], 403); assert.equal((await fetch(`http://127.0.0.1:${port}/cast/інше`)).status, 404); s.close();
});
test('Музика з браузера йде в стерео', () => { const s = 'v=0\r\na=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10\r\n'; assert.match(rich(s), /a=fmtp:111 stereo=1;.*minptime=10/); assert.equal(rich('v=0'), 'v=0'); });
test('Гравець від\'єднав браузер: сторінка про це дізнається, гра слухає далі; обрив сам нічого не вимикає', async () => {
  const el = () => ({ addEventListener() {}, getContext: () => ({}) }), was = globalThis.document; globalThis.document = { createElement: el };
  try {
    const { Cast } = await import('../src/client/cast.js'), C = new Cast(() => null), sent = [], pc = { closed: 0, close() { this.closed++; } }; Object.assign(C, { on: true, seek: true, ask: true, pc, chan: { readyState: 'open', send: (s) => sent.push(JSON.parse(s)) } });
    C.stop(); assert.deepEqual(sent, [{ k: 'bye' }]); assert.equal(pc.closed, 0, 'спершу слово має дійти'); assert.deepEqual([C.on, C.ask, C.seek], [false, false, true]); await new Promise((ok) => setTimeout(ok, 450)); assert.equal(pc.closed, 1);
    C.on = true; C.drop(); assert.deepEqual([C.on, C.seek], [false, true]);
  } finally { globalThis.document = was; }
});
test('Запасний шлях: сервер лише передає з рук у руки, чужих не пускає, пішов один бік, закривається й другий', async () => {
  const { WebSocket } = await import('ws'), C = cast(), s = createServer((q, r) => { if (!C.handle(q, r)) { r.writeHead(404); r.end(); } }); s.on('upgrade', (q, so, h) => { if (!C.upgrade(q, so, h)) so.destroy(); }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const port = s.address().port, own = `http://localhost:${port}`, join = (side, origin = own) => new WebSocket(`ws://127.0.0.1:${port}/cast/pipe?${side}`, { headers: { host: `localhost:${port}` }, origin }), on = (w, e) => new Promise((ok) => w.once(e, (...a) => ok(a))), offer = () => new Promise((ok) => request({ port, host: '127.0.0.1', path: '/cast/offer', headers: { host: `localhost:${port}` } }, (r) => { let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => ok(JSON.parse(t))); }).end());
  const bad = join('tab', 'https://evil.example'); await on(bad, 'error'); assert.deepEqual(await offer(), {}); const tab = join('tab'); await on(tab, 'open'); assert.deepEqual(await offer(), { pipe: true });
  const game = join('game'); await on(game, 'open'); assert.deepEqual(await offer(), {}, 'гра вже тут'); const a = on(tab, 'message'); game.send('{"k":"ready"}'); assert.equal(String((await a)[0]), '{"k":"ready"}'); const b = on(game, 'message'); tab.send(Buffer.from([1, 2, 3])); const [d, bin] = await b; assert.ok(bin); assert.deepEqual([...d], [1, 2, 3]);
  const gone = on(game, 'close'); tab.close(); await gone; C.stop(); s.close();
});
test('Кодеки запасного шляху в гри й на сторінці ті самі', async () => { const { CODECS } = await import('../src/client/cast.js'), { readFileSync } = await import('node:fs'), t = readFileSync(new URL('../public/cast.html', import.meta.url), 'utf8'); assert.deepEqual(JSON.parse(/const CODECS = (\[.*?\]);/.exec(t)[1].replaceAll("'", '"')), CODECS); });
