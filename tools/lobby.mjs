/*
 * «Грати з друзями» у самій грі. Гру наодинці роздає vite (tools/play.mjs), і цей файл дає її сторінці кнопки: запустити сервер, зупинити, адреса для інтернету, пошук у домашній мережі.
 * Сам сервер це той самий tools/host.mjs, лише окремим процесом: гра закрилася чи впала, зв'язок із ним урвався, і він сам зберігає світ та виходить.
 * GET /friends.json: стан; POST /friends/start { name, password, pvp }, /friends/stop, /friends/net, /friends/find. Слухає лише сторінку самої гри на цьому комп'ютері.
 */
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NET } from '../src/net/wire.js';
import { find } from './lan.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), PVP = ['duel', 'on', 'off'], HOME = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
async function build() { const { build: go } = await import('vite'); await go({ root, logLevel: 'error' }); }

export function lobby({ dir = process.env.SHUTAN_DATA ?? join(root, 'server'), script = join(here, 'host.mjs'), prepare = build, seek = find } = {}) {
  const S = { state: 'off', error: '', port: 0, lan: [], net: { state: 'off', url: '', part: 0, error: '' } }, file = join(dir, 'config.json'), read = () => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return {}; } }; let kid = null;
  const view = () => { const c = read(); return { ...S, name: c.name ?? 'Шутан', password: c.password ?? '', pvp: c.pvp ?? 'duel' }; };
  /** Чи працює вже сервер на цьому порту: запущений через host.bat, наприклад. */
  const there = async (port) => { try { return !!(await (await fetch(`http://127.0.0.1:${port}/net.json`, { signal: AbortSignal.timeout(1500) })).json()).online; } catch { return false; } };
  async function start(o) {
    if (S.state !== 'off') return; Object.assign(S, { state: 'wait', error: '', net: { state: 'off', url: '', part: 0, error: '' } });
    try {
      const was = read(), cfg = { port: NET.port, ...was, name: String(o.name ?? '').trim().slice(0, 30) || 'Шутан', password: String(o.password ?? '').trim().slice(0, 40), pvp: PVP.includes(o.pvp) ? o.pvp : 'duel' };
      if (await there(cfg.port)) throw new Error('Сервер уже запущено в іншому вікні. Натисни «Знайти в мережі» й заходь'); mkdirSync(dir, { recursive: true }); writeFileSync(file, JSON.stringify(cfg, null, 2)); await prepare(); // тека dist: для тих, хто зайде браузером
      const k = (kid = fork(script, ['--game'], { cwd: root, env: { ...process.env, SHUTAN_DATA: dir }, windowsHide: true, execArgv: [] })); let why = '';
      k.on('message', (m) => { if (m.on) Object.assign(S, { state: 'on', port: m.on.port, lan: m.on.lan }); else if (m.net) Object.assign(S.net, m.net); else if (m.no) why = String(m.no); });
      k.on('error', (e) => { why = e.message; }); k.on('exit', () => { if (kid !== k) return; kid = null; const bad = S.state !== 'stop'; Object.assign(S, { state: 'off', error: bad ? why || 'Сервер несподівано зупинився' : '', net: { state: 'off', url: '', part: 0, error: '' } }); });
    } catch (e) { Object.assign(S, { state: 'off', error: e.message }); }
  }
  const tell = (d) => { if (kid?.connected) kid.send({ do: d }); }, stop = () => { if (kid && S.state !== 'stop') { S.state = 'stop'; tell('stop'); } };
  const ours = (q) => { const o = q.headers.origin, h = q.headers.host ?? ''; return HOME.test(h) && (q.method === 'GET' ? !o || o === `http://${h}` : o === `http://${h}`) && /^(::1|(::ffff:)?127\.)/.test(q.socket.remoteAddress ?? ''); }, say = (r, o, code = 200) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
  const body = (q) => new Promise((ok) => { let s = ''; q.on('data', (d) => { s += d; if (s.length > 4000) q.destroy(); }); q.on('end', () => { try { ok(JSON.parse(s) ?? {}); } catch { ok({}); } }); q.on('close', () => ok({})); });
  /** true, якщо запит наш. */
  function handle(q, r) {
    const path = (q.url ?? '').split('?')[0], what = path === '/friends.json' ? 'state' : /^\/friends\/(start|stop|net|find)$/.exec(path)?.[1]; if (!what) return false; if (!ours(q)) { say(r, {}, 403); return true; } if ((what === 'state') !== (q.method === 'GET')) { say(r, {}, 405); return true; }
    (async () => { if (what === 'start') { const o = await body(q); start(o); } else if (what === 'stop') stop(); else if (what === 'net') { if (S.state === 'on' && S.net.state === 'off') { S.net = { state: 'wait', url: '', part: 0, error: '' }; tell('net'); } } else if (what === 'find') return say(r, { found: await seek() }); say(r, view()); })().catch(() => say(r, {}, 500)); return true;
  }
  return { handle, stop, start, get state() { return S; } };
}
