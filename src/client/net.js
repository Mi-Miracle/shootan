import { Replica } from '../net/replica.js';

/* Гра з друзями: вебсокет до того сервера, що роздав сторінку. Сам обмін у src/net. */
/** Чи відкрито гру з сервера: { name, players, locked } або null. */
export async function serverHere() { try { const r = await fetch('/net.json', { signal: AbortSignal.timeout(20000) }), j = await r.json(); return j?.online ? j : null; } catch { return null; } }
/** Ключ гравця: за ним сервер упізнає його речі. Лежить у цьому браузері. */
function token() { let t = localStorage.getItem('shutan-token'); if (!t) { t = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('shutan-token', t); } return t; }
export const myName = () => localStorage.getItem('shutan-name') ?? '';

/** Заходить на сервер. Повертає з'єднання, коли світ уже видно, або кидає помилку з поясненням. */
export function join(map, name, key = '', she = 0) {
  localStorage.setItem('shutan-name', name);
  return new Promise((ok, no) => {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); let c = null, done = false; const fail = (t) => { if (!done) { done = true; clearTimeout(late); ws.close(); no(new Error(t)); } }, late = setTimeout(() => fail('Сервер не відповідає'), 15000);
    ws.binaryType = 'arraybuffer'; ws.onopen = () => { c = new Replica({ map, who: { name, she, token: token(), key }, send: (s) => { if (ws.readyState === 1) ws.send(s); } }); c.quit = () => ws.close(); c.speak = (b) => { if (ws.readyState === 1 && ws.bufferedAmount < 60000) ws.send(b); }; };
    ws.onmessage = (e) => { if (typeof e.data !== 'string') { c.onVoice?.(e.data); return; } c.receive(e.data); if (c.state === 'off') fail(c.lost); else if (c.state === 'play' && !done) { done = true; clearTimeout(late); ok(c); } };
    ws.onclose = () => { fail('Сервер не відповідає'); if (c) { c.lost ??= 'Зв\'язок із сервером утрачено'; c.state = 'off'; } };
  });
}
