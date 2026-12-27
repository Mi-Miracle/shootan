import { PROTO } from '../net/wire.js';
import { Replica } from '../net/replica.js';

/* Гра з друзями: вебсокет до сервера. Сервер або той, що роздав сторінку (друг зайшов браузером), або обраний у вікні «Грати з друзями». Сам обмін у src/net. */
let base = ''; // '' це звідки сторінка
export const serverAt = () => base;
export function setServer(at) { base = at; }
/** Адреса файла чи списку на сервері, де йде гра. */
export const at = (path) => base + path;
/** Питає сервер, чи він там є: { name, players, locked, pvp, proto } або null. */
export async function ask(from, wait = 6000) { try { const r = await fetch(`${from}/net.json`, { signal: AbortSignal.timeout(wait) }), j = await r.json(); return j?.online ? { ...j, name: String(j.name), players: j.players | 0 } : null; } catch { return null; } }
/** Чи відкрито сторінку просто з сервера. */
export const serverHere = () => ask('', 20000);
export const stale = (s) => s.proto !== undefined && s.proto !== PROTO;
/** Ключ гравця: за ним сервер упізнає його речі. Лежить у цьому браузері. */
function token() { let t = localStorage.getItem('shutan-token'); if (!t) { t = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('shutan-token', t); } return t; }
export const myName = () => localStorage.getItem('shutan-name') ?? '';

/** Заходить на сервер. Повертає з'єднання, коли світ уже видно, або кидає помилку з поясненням. */
export function join(map, name, key = '', she = 0) {
  localStorage.setItem('shutan-name', name);
  return new Promise((ok, no) => {
    const ws = new WebSocket(`${(base || location.origin).replace(/^http/, 'ws')}/ws`); let c = null, done = false; const fail = (t) => { if (!done) { done = true; clearTimeout(late); ws.close(); no(new Error(t)); } }, late = setTimeout(() => fail('Сервер не відповідає'), 15000);
    ws.binaryType = 'arraybuffer'; ws.onopen = () => { c = new Replica({ map, who: { name, she, token: token(), key }, send: (s) => { if (ws.readyState === 1) ws.send(s); } }); c.quit = () => ws.close(); c.speak = (b) => { if (ws.readyState === 1 && ws.bufferedAmount < 60000) ws.send(b); }; };
    ws.onmessage = (e) => { if (typeof e.data !== 'string') { c.onVoice?.(e.data); return; } c.receive(e.data); if (c.state === 'off') fail(c.lost); else if (c.state === 'play' && !done) { done = true; clearTimeout(late); ok(c); } };
    ws.onclose = () => { fail('Сервер не відповідає'); if (c) { c.lost ??= 'Зв\'язок із сервером утрачено'; c.state = 'off'; } };
  });
}

// ---------- сервер, запущений із самої гри (tools/lobby.mjs) ----------
/** null: гру відкрито не з ярлика, тож запускати сервер нема кому. */
export async function lobbyState() { try { const r = await fetch('/friends.json'); return r.ok && /json/.test(r.headers.get('content-type')) ? await r.json() : null; } catch { return null; } }
export async function lobbyDo(what, o = {}) { try { const r = await fetch(`/friends/${what}`, { method: 'POST', body: JSON.stringify(o) }); return r.ok ? await r.json() : null; } catch { return null; } }
/** Сервери, де ми вже були: [{ at, name }], найсвіжіший перший. */
export const visited = () => { try { const l = JSON.parse(localStorage.getItem('shutan-servers')); return Array.isArray(l) ? l.filter((q) => typeof q?.at === 'string').slice(0, 5) : []; } catch { return []; } };
export function remember(where, name) { if (/^http:\/\/(localhost|127\.)/.test(where)) return; try { localStorage.setItem('shutan-servers', JSON.stringify([{ at: where, name }, ...visited().filter((q) => q.at !== where)].slice(0, 5))); } catch { /* сховище недоступне */ } }
