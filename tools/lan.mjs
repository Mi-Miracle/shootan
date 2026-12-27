/* Домашня мережа: адреси цього комп'ютера й пошук відкритих ігор. Гра гукає в мережу UDP-пакетом, сервер відповідає назвою та портом. Лише свої адреси: з інтернету не відповідаємо. */
import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import { NET } from '../src/net/wire.js';

const CALL = 'shutan?', cards = () => Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'));
export const lan = () => cards().map((a) => a.address);
export const homely = (ip) => /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip); // 100.64–127: Tailscale та подібні мережі
/** Адреса, на яку чують усі в тій самій мережі. */
export const wide = ({ address, netmask }) => { const m = netmask.split('.'); return address.split('.').map((q, i) => (+q | (~+m[i] & 255))).join('.'); };

/** Сервер озивається на пошук. about(): { id, name, port, players, locked, proto }. Порт зайнято: просто не озивається. */
export function answer(port, about) {
  const s = createSocket({ type: 'udp4', reuseAddr: true }); s.on('error', () => { try { s.close(); } catch { /* уже закрито */ } });
  s.on('message', (m, from) => { if (m.length === CALL.length && String(m) === CALL && homely(from.address)) s.send(JSON.stringify({ shutan: 1, ...about() }), from.port, from.address, () => {}); }); s.bind(port); return () => { try { s.close(); } catch { /* уже закрито */ } };
}
/** Ігри, відкриті в домашній мережі: [{ id, name, address, players, locked, proto }]. */
export function find({ port = NET.port, to = ['127.0.0.1', '255.255.255.255', ...cards().map(wide)], wait = 1200 } = {}) {
  return new Promise((ok) => {
    let again, late; const s = createSocket('udp4'), got = new Map(), end = () => { clearTimeout(again); clearTimeout(late); try { s.close(); } catch { /* уже закрито */ } ok([...got.values()]); }; s.on('error', end);
    s.on('message', (m, from) => { if (m.length > 600 || got.size > 30 || !homely(from.address)) return; let j; try { j = JSON.parse(String(m)); } catch { return; } if (j?.shutan !== 1 || !Number.isInteger(j.port)) return; const id = String(j.id).slice(0, 40); if (!got.has(id) || got.get(id).address.startsWith('127.')) got.set(id, { id, name: String(j.name).slice(0, 40), address: `${from.address}:${j.port}`, players: j.players | 0, locked: !!j.locked, proto: j.proto | 0 }); });
    s.bind(0, () => { s.setBroadcast(true); const call = () => { for (const a of new Set(to)) s.send(CALL, port, a, () => {}); }; call(); again = setTimeout(call, 300); late = setTimeout(end, wait); });
  });
}
