/*
 * Сервер для гри з друзями. Запуск: кнопкою «Грати з друзями» в самій грі (tools/lobby.mjs), host.bat або npm run host. Роздає зібрану гру (dist) і тримає спільний світ.
 * Звичайна програма Node без прив'язки до цього комп'ютера: на орендованому сервері досить теки гри, npm install, npm run build і npm run host.
 * Налаштування в server/config.json (з'являється сам): port, password, name, pvp (duel: лише дуель за згодою, on: гравці можуть нападати, off: ніколи). Світ зберігається в server/world.json.
 */
import { randomBytes } from 'node:crypto';
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { Host } from '../src/net/host.js';
import { NET, PROTO } from '../src/net/wire.js';
import { answer, lan } from './lan.mjs';
import { fetchTunnel, hasTunnel, tunnel } from './tunnel.mjs';
import { cast } from './cast.mjs';
import { media } from './media.mjs';
import { openGame } from './play.mjs';
import { TICK } from '../src/sim/config.js';
import { ZoneMap } from '../src/sim/zone.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
/** Сторінка гри, відкритої з ярлика: вона живе на localhost свого гравця, а грає в нас. */
const local = (o) => { try { return ['localhost', '127.0.0.1'].includes(new URL(o).hostname); } catch { return false; } };
const read = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };

export async function startHost({ dir = process.env.SHUTAN_DATA ?? join(root, 'server'), dist = join(root, 'dist'), port, password, music, log = console.log } = {}) {
  mkdirSync(dir, { recursive: true }); const conf = join(dir, 'config.json'), file = join(dir, 'world.json'), had = read(conf), cfg = { port: NET.port, password: '', name: 'Шутан', pvp: 'duel', ...had }; if (!had && !existsSync(conf)) writeFileSync(conf, JSON.stringify(cfg, null, 2)); if (port !== undefined) cfg.port = port; if (password !== undefined) cfg.password = password;
  if (!existsSync(join(dist, 'index.html'))) throw new Error('Гру ще не зібрано: спершу npm run build');
  log('Складаю світ...'); let saved = read(file); if (!saved && existsSync(file)) { copyFileSync(file, `${file}.bad`); saved = read(`${file}.old`); log('Збереження пошкоджене. Беру попереднє, пошкоджене лежить поруч: world.json.bad'); }
  const host = new Host({ map: new ZoneMap(), saved, key: cfg.password, name: cfg.name, pvp: cfg.pvp, log: (s) => log(`${new Date().toLocaleTimeString('uk')}  ${s}`) });
  const save = () => { try { const tmp = `${file}.tmp`; writeFileSync(tmp, JSON.stringify(host.save())); if (existsSync(file)) copyFileSync(file, `${file}.old`); renameSync(tmp, file); } catch (e) { log(`Не вдалося зберегти світ: ${e.message}`); } };

  const M = media(music), C = cast();
  const id = randomBytes(8).toString('hex'), http = createServer((q, r) => {
    if (local(q.headers.origin)) { r.setHeader('access-control-allow-origin', q.headers.origin); r.setHeader('vary', 'origin'); if (q.method === 'OPTIONS') { r.writeHead(204, { 'access-control-allow-headers': 'range', 'access-control-allow-private-network': 'true' }); r.end(); return; } }
    if (M.handle(q, r) || C.handle(q, r)) return;
    const path = decodeURIComponent((q.url ?? '/').split('?')[0].replace(/%(?![0-9a-f]{2})/gi, '%25')); if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); r.end(); return; }
    if (path === '/net.json') { r.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }); r.end(JSON.stringify({ online: true, name: cfg.name, players: host.online(), locked: !!cfg.password, pvp: host.world.rules.pvp, proto: PROTO })); return; }
    const f = normalize(join(dist, path === '/' ? 'index.html' : path)); if (!f.startsWith(dist + sep) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); r.end('Немає такого файлу'); return; }
    const ext = extname(f), zip = /\bgzip\b/.test(q.headers['accept-encoding'] ?? '') && ['.js', '.css', '.html', '.bin'].includes(ext); r.writeHead(200, { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff', ...(zip ? { 'content-encoding': 'gzip' } : {}) });
    if (q.method === 'HEAD') { r.end(); return; } const s = createReadStream(f); if (zip) s.pipe(createGzip()).pipe(r); else s.pipe(r);
  });
  const ws = new WebSocketServer({ noServer: true, path: '/ws', maxPayload: 64 * 1024, perMessageDeflate: { threshold: 600, zlibDeflateOptions: { level: 3 } } });
  http.on('upgrade', (q, so, h) => { if (!C.upgrade(q, so, h)) { if (ws.shouldHandle(q)) ws.handleUpgrade(q, so, h, (s) => ws.emit('connection', s, q)); else so.destroy(); } });
  ws.on('connection', (s, q) => {
    try { if (q.headers.origin && !local(q.headers.origin) && new URL(q.headers.origin).host !== q.headers.host) { s.close(); return; } } catch { s.close(); return; } // чужі сторінки сюди не під'єднуються
    s.alive = true; let bad = 0; const c = host.connect((m) => { if (s.readyState === 1) { if (s.bufferedAmount > 4e6) s.terminate(); else s.send(m); } }, () => s.close());
    s.on('message', (d, bin) => { try { if (bin) host.hear(c, d); else host.receive(c, String(d)); } catch (e) { log(`Помилка від гравця: ${e.message}`); if (++bad > 20) s.close(); } }); s.on('pong', () => { s.alive = true; }); s.on('close', () => host.leave(c)); s.on('error', () => {});
  });
  await new Promise((ok, no) => { http.once('error', no); http.listen(cfg.port, ok); }); const port1 = http.address().port, hush = answer(port1, () => ({ id, name: cfg.name, port: port1, players: host.online(), locked: !!cfg.password, proto: PROTO }));

  // Світ іде рівно 60 кроків за секунду; якщо комп'ютер не встигає, відстає, а не наздоганяє ривком
  let last = performance.now(), acc = 0, errs = 0; const beat = setInterval(() => { const now = performance.now(); acc = Math.min(0.2, acc + (now - last) / 1000); last = now; while (acc >= TICK) { acc -= TICK; try { host.step(); } catch (e) { if (errs++ < 5) log(`Помилка світу: ${e.stack}`); } } }, 1000 / 120);
  const keep = setInterval(() => { if (host.online()) save(); }, 60000), ping = setInterval(() => { for (const s of ws.clients) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 15000);
  // Перед закриттям коротка пауза: прощальне слово має дійти до гравців
  const stop = async () => { clearInterval(beat); clearInterval(keep); clearInterval(ping); hush(); M.stop(); C.stop(); for (const c of [...host.clients]) host.leave(c, 'Сервер зупинено'); save(); if (ws.clients.size) await new Promise((ok) => setTimeout(ok, 300)); for (const s of ws.clients) s.terminate(); await new Promise((ok) => http.close(ok)); }; return { host, cfg, port: port1, save, stop };
}
/** Адреса для інтернету в чорному вікні host.bat. */
const openly = (port) => tunnel(port, { on: (url) => console.log(`\n  Друзям через інтернет:  ${url}\n  (адреса діє, поки відкрите це вікно)\n`), off: (none) => { if (none) console.log('\n  Щоб кликати друзів через інтернет, запусти сервер із самої гри (Грати з друзями) і натисни там «Адреса для інтернету»,\n  або один раз встанови cloudflared:\n    winget install Cloudflare.cloudflared\n'); } });

/** Сервер, який запустила сама гра (tools/lobby.mjs). Розмова через process.send; урвалася, отже гру закрито: зберегти світ і вийти. */
async function fromGame() {
  let S, T = null, done = false, busy = false; const tell = (m) => { if (process.connected) process.send(m, () => {}); }, bye = async () => { if (done) return; done = true; T?.kill(); await S?.stop(); process.exit(0); };
  process.on('disconnect', bye); process.on('SIGTERM', bye); process.on('SIGHUP', bye); process.on('SIGINT', () => {}); // Ctrl+C у чорному вікні закриє гру, а ми підемо слідом
  process.on('message', async (m) => {
    if (m.do === 'stop') return bye(); if (m.do !== 'net' || T || busy || !S) return; busy = true;
    try { if (!hasTunnel()) { let was = 0; tell({ net: { state: 'load', part: 0 } }); await fetchTunnel((k) => { if (k - was > 0.02) { was = k; tell({ net: { part: k } }); } }); } if (done) return; tell({ net: { state: 'wait' } }); T = tunnel(S.port, { on: (url) => tell({ net: { state: 'on', url } }), off: () => { T = null; tell({ net: { state: 'off', url: '', error: 'Зв\'язок із Cloudflare урвався. Спробуй ще раз, адреса буде нова' } }); } }); }
    catch (e) { tell({ net: { state: 'off', error: /fetch|abort|timeout/i.test(e.message) ? 'Немає зв\'язку з інтернетом' : e.message } }); } finally { busy = false; }
  });
  try { S = await startHost(); if (done) { await S.stop(); process.exit(0); } tell({ on: { port: S.port, lan: lan() } }); } catch (e) { tell({ no: e.code === 'EADDRINUSE' ? 'Порт зайнятий іншою програмою. Зміни port у server/config.json' : e.message }); setTimeout(() => process.exit(1), 100); }
}

if (fileURLToPath(import.meta.url).toLowerCase() === process.argv[1]?.toLowerCase()) if (process.argv.includes('--game')) fromGame(); else {
  let S; try { S = await startHost(); } catch (e) { console.log(e.code === 'EADDRINUSE' ? 'Порт зайнятий: мабуть, сервер уже запущено в іншому вікні.' : e.message); process.exit(1); }
  console.log(`\n  Сервер «${S.cfg.name}» працює.\n\n  Ти сам:                 http://localhost:${S.port}/`); for (const a of lan()) console.log(`  Друзям у тій самій мережі: http://${a}:${S.port}/`); if (S.cfg.password) console.log('  Пароль: той, що в server/config.json'); console.log('\n  Щоб зупинити і зберегти світ: Ctrl+C'); const T = process.argv.includes('--local') ? null : openly(S.port);
  if (process.argv.includes('--open') && !openGame(`http://localhost:${S.port}/`)) console.log(`  Відкрий у браузері: http://localhost:${S.port}/`);
  let done = false; const bye = async () => { if (done) return; done = true; console.log('\nЗберігаю світ...'); T?.kill(); await S.stop(); process.exit(0); }; process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('SIGHUP', bye);
}
