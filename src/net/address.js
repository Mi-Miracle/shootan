import { NET } from './wire.js';

/* Адреса сервера, яку друг надіслав у чаті: що завгодно з «192.168.0.5», «http://192.168.0.5:5180/», «https://a-b-c-d.trycloudflare.com» чи самих слів «a-b-c-d». */
const TUNNEL = '.trycloudflare.com';
/** Початок адреси (http://хост:порт) або null, якщо це не адреса. */
export function addressOf(text) {
  let s = String(text ?? '').trim().replace(/^[«"'<(]+|[»"'>).,;]+$/g, ''); if (!s || /\s/.test(s) || s.length > 200) return null; if (/^[a-z0-9]+(-[a-z0-9]+){2,}$/i.test(s)) s = `https://${s}${TUNNEL}`; const bare = !/^[a-z]+:\/\//i.test(s);
  let u; try { u = new URL(bare ? `http://${s}` : s); } catch { return null; } if (!['http:', 'https:'].includes(u.protocol) || u.username || !/^(localhost|\[[0-9a-f:.]+\]|([\p{L}\d]([\p{L}\d-]*[\p{L}\d])?\.)+[\p{L}\d-]+)$/iu.test(u.hostname)) return null;
  if (u.hostname.endsWith(TUNNEL)) return `https://${u.hostname}`; if (bare && !u.port && !/:80\/?$/.test(s)) u.port = NET.port; return u.origin;
}
/** Як показати адресу людині: коротко, але так, щоб її можна було ввести назад. */
export const shortOf = (base) => { const u = new URL(base); return u.hostname.endsWith(TUNNEL) ? u.hostname.slice(0, -TUNNEL.length) : u.port === String(NET.port) && u.protocol === 'http:' ? u.hostname : u.protocol === 'http:' ? u.host + (u.port ? '' : ':80') : u.origin; };
