import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { crisp, spotOn } from '../src/client/cast.js';

const dir = new URL('../tools/remote/', import.meta.url), tick = () => new Promise((ok) => setTimeout(ok, 5));
/** Розширення у підробленому браузері: що воно попросило в Chrome. */
function boot(tabs) {
  const log = [], on = () => { const l = []; return { addListener: (f) => l.push(f), fire: (...a) => l.map((f) => f(...a)) }; }, R = { onConnect: on(), onInstalled: on() };
  const chrome = { runtime: R, debugger: { attach: async (t) => { log.push(['attach', t.tabId]); }, detach: async (t) => { log.push(['detach', t.tabId]); }, sendCommand: async (t, m, p) => { log.push([p.type, t.tabId, p.x, p.y, p.clickCount]); }, onDetach: on() }, scripting: { executeScript: async (q) => [{ result: q.world === 'ISOLATED' ? [1000, 500] : null }] }, tabs: { query: async () => tabs, get: async (id) => tabs.find((t) => t.id === id), getZoom: async () => 1.25, update: async (id, q) => { log.push(['url', id, q.url]); }, goBack: async (id) => { log.push(['back', id]); }, onUpdated: on() } };
  vm.runInNewContext(readFileSync(new URL('hand.js', dir), 'utf8'), { chrome, URL }); const plug = (url) => { const p = { sender: { url }, got: [], cut: false, postMessage: (m) => p.got.push(m), disconnect: () => { p.cut = true; }, onMessage: on(), onDisconnect: on() }; R.onConnect.fire(p); return p; }; return { log, plug };
}
test('Пульт клацає лише у вкладці Ютубу, яку показують, і лише для сторінки гри', async () => {
  const { log, plug } = boot([{ id: 7, url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' }, { id: 8, url: 'https://bank.example/' }, { id: 9, url: 'https://accounts.google.com/' }]);
  assert.ok(plug('https://evil.example/cast.html').cut); assert.ok(plug('http://localhost:5173/').cut); const p = plug('http://localhost:5173/cast.html'); assert.ok(!p.cut);
  for (const id of [8, 9]) p.onMessage.fire({ k: 'down', tab: `shutan-${id}`, x: 0.5, y: 0.5 }); p.onMessage.fire({ k: 'down', tab: '7', x: 0.5, y: 0.5 }); await tick(); assert.deepEqual(log, [], 'чужих вкладок не чіпає');
  p.onMessage.fire({ k: 'down', tab: 'shutan-7', x: 0.5, y: 0.5, n: 2 }); p.onMessage.fire({ k: 'up', tab: 'shutan-7', x: 2, y: -1, n: 2 }); await tick(); assert.deepEqual(log.splice(0), [['attach', 7], ['mousePressed', 7, 625, 312.5, 2], ['mouseReleased', 7, 1250, 0, 2]]);
  p.onMessage.fire({ k: 'go', tab: 'shutan-7', what: 'find', text: 'javascript:alert(1)' }); p.onMessage.fire({ k: 'go', tab: 'shutan-7', what: 'prev' }); await tick(); assert.deepEqual(log.splice(0), [['url', 7, 'https://www.youtube.com/results?search_query=javascript%3Aalert(1)'], ['back', 7]]);
  p.onMessage.fire({ k: 'bye' }); assert.deepEqual(log, [['detach', 7]], 'показ скінчився: від\'єдналось');
});
test('Пульт просить дозволи лише на Ютуб і сторінку гри', () => { const m = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8')); assert.deepEqual(m.permissions, ['debugger', 'scripting']); assert.ok(m.host_permissions.every((h) => /^(https:\/\/(www|music)\.youtube\.com\/\*|http:\/\/localhost\/cast\.html)$/.test(h))); });
test('Клік по картинці: частки кадру, чорні поля не рахуються', () => { const box = { left: 100, top: 50, width: 800, height: 600 }; assert.deepEqual(spotOn(500, 350, box, 1920, 1080), { x: 0.5, y: 0.5 }); assert.deepEqual(spotOn(100, 125, box, 1920, 1080), { x: 0, y: 0 }); assert.equal(spotOn(500, 60, box, 1920, 1080), null); });
test('Якість із першої миті: кожен відеокодек дістає початкову швидкість', () => { const s = crisp('a=rtpmap:96 VP8/90000\r\na=rtpmap:98 VP9/90000\r\na=fmtp:98 profile-id=0\r\na=rtpmap:97 rtx/90000\r\n'); assert.match(s, /VP8\/90000\r\na=fmtp:96 x-google-start-bitrate=12000;/); assert.match(s, /a=fmtp:98 x-google-start-bitrate=12000;.*;profile-id=0/); assert.ok(!s.includes('a=fmtp:97')); });
