/*
 * Сервер для гри з друзями. Запуск: host.bat або npm run host. Роздає зібрану гру (dist) і тримає спільний світ.
 * Звичайна програма Node без прив'язки до цього комп'ютера: на орендованому сервері досить теки гри, npm install, npm run build і npm run host.
 * Налаштування в server/config.json (з'являється сам): port, password, name, pvp (duel: лише дуель за згодою, on: гравці можуть нападати, off: ніколи). Світ зберігається в server/world.json.
 */
import { spawn } from 'node:child_process';
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { Host } from '../src/net/host.js';
import { NET } from '../src/net/wire.js';
import { media } from './media.mjs';
import { openGame } from './play.mjs';
import { TICK } from '../src/sim/config.js';
import { ZoneMap } from '../src/sim/zone.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const read = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };

export async function startHost({ dir = process.env.SHUTAN_DATA ?? join(root, 'server'), dist = join(root, 'dist'), port, password, music, log = console.log } = {}) {
  mkdirSync(dir, { recursive: true }); const conf = join(dir, 'config.json'), file = join(dir, 'world.json'), had = read(conf), cfg = { port: NET.port, password: '', name: 'Шутан', pvp: 'duel', ...had }; if (!had && !existsSync(conf)) writeFileSync(conf, JSON.stringify(cfg, null, 2)); if (port !== undefined) cfg.port = port; if (password !== undefined) cfg.password = password;
  if (!existsSync(join(dist, 'index.html'))) throw new Error('Гру ще не зібрано: спершу npm run build');
  log('Складаю світ...'); let saved = read(file); if (!saved && existsSync(file)) { copyFileSync(file, `${file}.bad`); saved = read(`${file}.old`); log('Збереження пошкоджене. Беру попереднє, пошкоджене лежить поруч: world.json.bad'); }
  const host = new Host({ map: new ZoneMap(), saved, key: cfg.password, name: cfg.name, pvp: cfg.pvp, log: (s) => log(`${new Date().toLocaleTimeString('uk')}  ${s}`) });
  const save = () => { try { const tmp = `${file}.tmp`; writeFileSync(tmp, JSON.stringify(host.save())); if (existsSync(file)) copyFileSync(file, `${file}.old`); renameSync(tmp, file); } catch (e) { log(`Не вдалося зберегти світ: ${e.message}`); } };

  const M = media(music);
  const http = createServer((q, r) => {
    if (M.handle(q, r)) return;
    const path = decodeURIComponent((q.url ?? '/').split('?')[0].replace(/%(?![0-9a-f]{2})/gi, '%25')); if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); r.end(); return; }
    if (path === '/net.json') { r.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }); r.end(JSON.stringify({ online: true, name: cfg.name, players: host.online(), locked: !!cfg.password, pvp: host.world.rules.pvp })); return; }
    const f = normalize(join(dist, path === '/' ? 'index.html' : path)); if (!f.startsWith(dist + sep) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); r.end('Немає такого файлу'); return; }
    const ext = extname(f), zip = /\bgzip\b/.test(q.headers['accept-encoding'] ?? '') && ['.js', '.css', '.html', '.bin'].includes(ext); r.writeHead(200, { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff', ...(zip ? { 'content-encoding': 'gzip' } : {}) });
    if (q.method === 'HEAD') { r.end(); return; } const s = createReadStream(f); if (zip) s.pipe(createGzip()).pipe(r); else s.pipe(r);
  });
  const ws = new WebSocketServer({ server: http, path: '/ws', maxPayload: 64 * 1024, perMessageDeflate: { threshold: 600, zlibDeflateOptions: { level: 3 } } });
  ws.on('connection', (s, q) => {
    try { if (q.headers.origin && new URL(q.headers.origin).host !== q.headers.host) { s.close(); return; } } catch { s.close(); return; } // чужі сторінки сюди не під'єднуються
    s.alive = true; let bad = 0; const c = host.connect((m) => { if (s.readyState === 1) { if (s.bufferedAmount > 4e6) s.terminate(); else s.send(m); } }, () => s.close());
    s.on('message', (d, bin) => { try { if (bin) host.hear(c, d); else host.receive(c, String(d)); } catch (e) { log(`Помилка від гравця: ${e.message}`); if (++bad > 20) s.close(); } }); s.on('pong', () => { s.alive = true; }); s.on('close', () => host.leave(c)); s.on('error', () => {});
  });
  await new Promise((ok, no) => { http.once('error', no); http.listen(cfg.port, ok); });

  // Світ іде рівно 60 кроків за секунду; якщо комп'ютер не встигає, відстає, а не наздоганяє ривком
  let last = performance.now(), acc = 0, errs = 0; const beat = setInterval(() => { const now = performance.now(); acc = Math.min(0.2, acc + (now - last) / 1000); last = now; while (acc >= TICK) { acc -= TICK; try { host.step(); } catch (e) { if (errs++ < 5) log(`Помилка світу: ${e.stack}`); } } }, 1000 / 120);
  const keep = setInterval(() => { if (host.online()) save(); }, 60000), ping = setInterval(() => { for (const s of ws.clients) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 15000);
  const stop = async () => { clearInterval(beat); clearInterval(keep); clearInterval(ping); M.stop(); for (const c of [...host.clients]) host.leave(c, 'Сервер зупинено'); save(); for (const s of ws.clients) s.terminate(); await new Promise((ok) => http.close(ok)); }; return { host, cfg, port: http.address().port, save, stop };
}
const lan = () => Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => a.address);
/** Тимчасова адреса для друзів через інтернет, якщо на комп'ютері є cloudflared. */
function tunnel(port) {
  const own = join(root, 'server', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared'), exe = existsSync(own) ? own : 'cloudflared'; let shown = false;
  const p = spawn(exe, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`], { stdio: ['ignore', 'pipe', 'pipe'] }), hear = (d) => { const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(d)); if (m && !shown) { shown = true; console.log(`\n  Друзям через інтернет:  ${m[0]}\n  (адреса діє, поки відкрите це вікно)\n`); } };
  p.on('error', () => console.log('\n  Щоб кликати друзів через інтернет, один раз встанови cloudflared:\n    winget install Cloudflare.cloudflared\n  і запусти host.bat знову: адреса для друзів з\'явиться тут сама.\n')); p.stdout.on('data', hear); p.stderr.on('data', hear); return p;
}

if (fileURLToPath(import.meta.url).toLowerCase() === process.argv[1]?.toLowerCase()) {
  let S; try { S = await startHost(); } catch (e) { console.log(e.code === 'EADDRINUSE' ? 'Порт зайнятий: мабуть, сервер уже запущено в іншому вікні.' : e.message); process.exit(1); }
  console.log(`\n  Сервер «${S.cfg.name}» працює.\n\n  Ти сам:                 http://localhost:${S.port}/`); for (const a of lan()) console.log(`  Друзям у тій самій мережі: http://${a}:${S.port}/`); if (S.cfg.password) console.log('  Пароль: той, що в server/config.json'); console.log('\n  Щоб зупинити і зберегти світ: Ctrl+C'); const T = process.argv.includes('--local') ? null : tunnel(S.port);
  if (process.argv.includes('--open') && !openGame(`http://localhost:${S.port}/`)) console.log(`  Відкрий у браузері: http://localhost:${S.port}/`);
  let done = false; const bye = async () => { if (done) return; done = true; console.log('\nЗберігаю світ...'); T?.kill(); await S.stop(); process.exit(0); }; process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('SIGHUP', bye);
}
