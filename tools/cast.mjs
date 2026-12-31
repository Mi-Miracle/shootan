/*
 * Ютуб із браузера гравця на екран авто. Сторінка public/cast.html (у звичайному браузері, де гравець уже в акаунті) бере вкладку, яку він сам вибрав, і передає її грі (src/client/cast.js) напряму, через WebRTC.
 * Тут лише знайомство двох сторінок одного комп'ютера: POST /cast/offer і GET /cast/offer, так само /cast/answer; GET /cast/where каже, де лежить розширення tools/remote. Ні картинка, ні вхід, ні куки сюди не потрапляють.
 */
import { fileURLToPath } from 'node:url';

/** Тека розширення для браузера: гравець вибирає її в «Завантажити розпаковане». */
const REMOTE = fileURLToPath(new URL('./remote', import.meta.url));
const HOME = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/, FRESH = 30000, MOST = 60000;
export function cast() {
  const box = new Map(), say = (r, code, o) => { r.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o ?? {})); };
  const ours = (q) => { const o = q.headers.origin, h = q.headers.host ?? ''; return HOME.test(h) && (q.method === 'GET' ? !o || o === `http://${h}` : o === `http://${h}`) && /^(::1|(::ffff:)?127\.)/.test(q.socket.remoteAddress ?? ''); };
  /** true, якщо запит наш. */
  function handle(q, r) {
    const k = /^\/cast\/(offer|answer|where)$/.exec((q.url ?? '').split('?')[0])?.[1]; if (!k) return false; if (!ours(q)) { say(r, 403); return true; }
    if (k === 'where') { say(r, q.method === 'GET' ? 200 : 405, { dir: REMOTE }); return true; } if (q.method === 'GET') { const m = box.get(k); box.delete(k); say(r, 200, m && Date.now() - m.t < FRESH ? { sdp: m.sdp } : {}); return true; } if (q.method !== 'POST') { say(r, 405); return true; }
    let s = ''; q.setEncoding('utf8'); q.on('data', (d) => { s += d; if (s.length > MOST) q.destroy(); }); q.on('end', () => { if (!s.startsWith('v=0')) return say(r, 400); if (k === 'offer') box.delete('answer'); box.set(k, { sdp: s, t: Date.now() }); say(r, 200); }); return true;
  }
  return { handle };
}
