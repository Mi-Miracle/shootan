/*
 * Музика для автомагнітоли: тека music і справжні радіостанції. Однаково працює у грі наодинці (vite.config.js) і на сервері (host.mjs).
 * /media.json: { tracks: [{ name, len }], stations: [{ name }] }; /music/<номер>: файл; /radio/<номер>: потік станції; /radio/<номер>.json: { title, bad }.
 * /radio/<номер>.json?warm: заразом під'єднатися до станції наперед, щоб вона озвалася одразу. Гра нагадує про всі станції, доки її відкрито: сервер тримає їхні останні секунди напоготові.
 * /open/<номер>: пісня з відкритого каталогу Audius (src/client/openmusic.js). Теж через нас і з тієї ж причини; приймаємо лише номер пісні.
 * Потік іде через нас, бо сторінці браузер чужого звуку не дає обробити. Просити можна лише станції зі списку, адрес у запиті немає.
 */
import { closeSync, createReadStream, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), AUDIO = { '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.wav': 'audio/wav', '.webm': 'video/webm', '.mp4': 'video/mp4', '.m4v': 'video/mp4' };
const FRESH = 4000, KEEP = 512 * 1024, LISTENERS = 24, WARM = 24, IDLE = 90000, MOST = 2000;

// ---------- тривалість ----------
const RATES = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
function mp3(at, size) {
  const h = at(0, 10); let o = h.toString('latin1', 0, 3) === 'ID3' ? 10 + ((h[6] & 127) << 21 | (h[7] & 127) << 14 | (h[8] & 127) << 7 | h[9] & 127) : 0; const b = at(o, 65536);
  for (let i = 0; i + 4 < b.length; i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe6) !== 0xe2) continue; const v = b[i + 1] >> 3 & 3, r = b[i + 2] >> 4, s = b[i + 2] >> 2 & 3; if (v === 1 || !r || r === 15 || s === 3) continue;
    const one = v === 3, hz = [44100, 48000, 32000][s] / (one ? 1 : v === 2 ? 2 : 4), kbps = RATES[one ? 1 : 2][r], n = one ? 1152 : 576, len = Math.floor(n / 8 * kbps * 1000 / hz) + (b[i + 2] >> 1 & 1);
    if (i + len + 1 < b.length && (b[i + len] !== 0xff || (b[i + len + 1] & 0xe6) !== 0xe2)) continue; // випадковий збіг, а не кадр
    const x = b.toString('latin1', i, Math.min(b.length, i + 200)), k = Math.max(x.indexOf('Xing'), x.indexOf('Info')); if (k > 0 && b[i + k + 7] & 1) return b.readUInt32BE(i + k + 8) * n / hz;
    const q = x.indexOf('VBRI'); if (q > 0) return b.readUInt32BE(i + q + 14) * n / hz; return (size - o - i) * 8 / (kbps * 1000);
  } return 0;
}
function wav(at, size) { let o = 12, rate = 0; while (o + 8 < size) { const h = at(o, 24), id = h.toString('latin1', 0, 4), n = h.readUInt32LE(4); if (id === 'fmt ') rate = h.readUInt32LE(16); else if (id === 'data') return rate ? Math.min(n, size - o - 8) / rate : 0; o += 8 + n + (n & 1); } return 0; }
function ogg(at, size) {
  const h = at(0, 200), s = h.toString('latin1'), v = s.indexOf('\x01vorbis'), p = s.indexOf('OpusHead'), hz = p > 0 ? 48000 : v > 0 ? h.readUInt32LE(v + 12) : 0; if (!hz) return 0;
  const from = Math.max(0, size - 65536), t = at(from, 65536), i = t.lastIndexOf('OggS'); return i < 0 ? 0 : Number(t.readBigUInt64LE(i + 6)) / hz;
}
function flac(at) { const b = at(0, 42), hz = b[18] << 12 | b[19] << 4 | b[20] >> 4; return b.toString('latin1', 0, 4) === 'fLaC' && hz ? ((b[21] & 15) * 2 ** 32 + b.readUInt32BE(22)) / hz : 0; }
function mp4(at, size) {
  const find = (from, to, name) => { let o = from; while (o + 8 <= to) { const h = at(o, 16); let n = h.readUInt32BE(0), k = 8; if (n === 1) { n = Number(h.readBigUInt64BE(8)); k = 16; } if (n === 0) n = to - o; if (n < 8) return null; if (h.toString('latin1', 4, 8) === name) return [o + k, o + n]; o += n; } return null; };
  const m = find(0, size, 'moov'), q = m && find(...m, 'mvhd'); if (!q) return 0; const b = at(q[0], 36); return b[0] === 1 ? Number(b.readBigUInt64BE(24)) / b.readUInt32BE(20) : b.readUInt32BE(16) / b.readUInt32BE(12);
}
/** Скільки секунд триває запис. 0: не розібрали. */
export function lengthOf(file) {
  let fd; try {
    fd = openSync(file, 'r'); const size = statSync(file).size, at = (o, n) => { const b = Buffer.alloc(n); const k = readSync(fd, b, 0, n, o); return k < n && n > 1000 ? b.subarray(0, k) : b; }, read = { '.mp3': mp3, '.wav': wav, '.ogg': ogg, '.oga': ogg, '.opus': ogg, '.flac': flac, '.m4a': mp4, '.mp4': mp4, '.m4v': mp4 }[extname(file).toLowerCase()];
    const s = read ? read(at, size) : 0; return Number.isFinite(s) && s > 0 && s < 86400 ? Math.round(s * 100) / 100 : 0;
  } catch { return 0; } finally { if (fd !== undefined) closeSync(fd); }
}

// ---------- списки ----------
/** Рядки «Назва | адреса». # починає примітку. */
export function readStations(text) { return text.replace(/^\uFEFF/, '').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && s[0] !== '#').map((s) => { const i = s.indexOf('|'); return i < 0 ? null : { name: s.slice(0, i).trim().slice(0, 40), url: s.slice(i + 1).trim() }; }).filter((q) => q?.name && /^https?:\/\/[^\s]+$/i.test(q.url)); }
const OWN = '# Свої радіостанції для автомагнітоли. Один рядок: Назва | адреса потоку (mp3 або aac, також .m3u і .pls)\n# Приклад:\n# Моє радіо | https://example.com/stream.mp3\n';

export function media({ dir = join(HERE, '..', 'music'), list = join(HERE, 'stations.txt'), get = fetch } = {}) {
  let tracks = [], stations = [], seen = 0; const lens = new Map(), live = new Map();
  try { mkdirSync(dir, { recursive: true }); if (!existsSync(join(dir, 'stations.txt'))) writeFileSync(join(dir, 'stations.txt'), OWN); } catch { /* тека лише для читання */ }
  const walk = (d, depth, out) => { let l = []; try { l = readdirSync(d, { withFileTypes: true }); } catch { return out; } for (const e of l.sort((a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }))) { const f = join(d, e.name); if (out.length >= MOST || e.name[0] === '.') continue; if (e.isDirectory()) { if (depth < 4) walk(f, depth + 1, out); } else if (e.isFile() && AUDIO[extname(e.name).toLowerCase()]) out.push(f); } return out; };
  const text = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
  function look() {
    if (Date.now() - seen < FRESH) return; seen = Date.now(); stations = [...readStations(text(list)), ...readStations(text(join(dir, 'stations.txt')))];
    tracks = walk(dir, 0, []).map((file) => { const s = statSync(file, { throwIfNoEntry: false }); if (!s?.size) return null; const key = `${file}|${s.size}|${s.mtimeMs}`; if (!lens.has(key)) lens.set(key, lengthOf(file)); return { file, name: basename(file, extname(file)).replace(/_/g, ' ').slice(0, 90), len: lens.get(key) }; }).filter(Boolean);
  }
  const json = (r, o) => { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); return true; }, no = (r, code = 404) => { r.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); r.end(''); return true; };

  function file(q, r, i) {
    const T = tracks[i], s = T && statSync(T.file, { throwIfNoEntry: false }); if (!s) return no(r); const H = { 'content-type': AUDIO[extname(T.file).toLowerCase()], 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? ''); let a = 0, b = s.size - 1; if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, s.size - +m[2]); if (a > b) { r.writeHead(416, { 'content-range': `bytes */${s.size}` }); r.end(); return true; } H['content-range'] = `bytes ${a}-${b}/${s.size}`; }
    r.writeHead(H['content-range'] ? 206 : 200, { ...H, 'content-length': b - a + 1 }); if (q.method === 'HEAD') { r.end(); return true; } const f = createReadStream(T.file, { start: a, end: b }); f.on('error', () => r.destroy()); r.on('close', () => f.destroy()); f.pipe(r); return true;
  }

  /** Одне з'єднання зі станцією на всіх слухачів. Останні секунди тримаємо, щоб новий почув одразу. */
  function tuneIn(S) {
    let L = live.get(S.url); if (L) return L; const stop = new AbortController(); L = { ears: new Set(), past: [], size: 0, title: '', type: null, ready: null, stop: () => { stop.abort(); if (live.get(S.url) === L) live.delete(S.url); } }; live.set(S.url, L);
    const open = async (url, deep = 0) => {
      const wait = setTimeout(() => stop.abort(), 12000), a = await get(url, { signal: stop.signal, headers: { 'icy-metadata': '1', 'user-agent': 'Mozilla/5.0 (radio player)', accept: '*/*' } }); clearTimeout(wait); if (!a.ok || !a.body) throw new Error(String(a.status)); const type = (a.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      if (/mpegurl|scpls/.test(type) || /\.(m3u|pls)$/i.test(new URL(url).pathname)) { const u = /^(?:File\d+=)?(https?:\/\/\S+)/im.exec((await a.text()).slice(0, 20000))?.[1]; if (!u || deep > 1 || /\.(ts|m4s|m3u8)\b/i.test(u)) throw new Error('list'); return open(u, deep + 1); }
      if (!/^(audio\/|application\/octet-stream)/.test(type)) throw new Error(type || 'type'); L.type = type === 'application/octet-stream' || type === 'audio/mp3' ? 'audio/mpeg' : type === 'audio/aacp' ? 'audio/aac' : type; return a;
    };
    L.ready = open(S.url).then((a) => {
      const gap = +(a.headers.get('icy-metaint') ?? 0); let left = gap, need = 0, meta = []; const send = (b) => { if (!b.length) return; L.past.push(b); L.size += b.length; while (L.size > KEEP && L.past.length > 1) L.size -= L.past.shift().length; for (const r of L.ears) if (r.writableLength > 2e6) { L.ears.delete(r); r.destroy(); } else r.write(b); };
      /** У потік через кожні gap байтів вставлено назву пісні: вибираємо її. */
      const cut = (b) => { if (!gap) return send(b); let i = 0; while (i < b.length) { if (need > 0) { const n = Math.min(need, b.length - i); meta.push(b.subarray(i, i + n)); need -= n; i += n; if (!need) { const t = /StreamTitle='(.*?)';/s.exec(Buffer.concat(meta).toString('utf8'))?.[1]; if (t !== undefined) L.title = t.replace(/[\u0000-\u001f\uFFFD]/g, '').trim().slice(0, 90); meta = []; } } else if (!left) { need = b[i++] * 16; left = gap; } else { const n = Math.min(left, b.length - i); send(b.subarray(i, i + n)); left -= n; i += n; } } };
      (async () => { try { for await (const b of a.body) cut(Buffer.from(b)); } catch { /* зв'язок урвався */ } for (const r of L.ears) r.end(); L.stop(); })();
    }); L.ready.catch(() => { L.bad = true; stop.abort(); setTimeout(() => { if (live.get(S.url) === L) live.delete(S.url); }, 4000).unref?.(); }); return L;
  }
  /** Станцію ніхто не слухає: тримаємо ще IDLE. Кожне нагадування від гри (?warm) відкладає кінець. */
  function rest(L) { clearTimeout(L.end); if (L.ears.size) return; L.end = setTimeout(() => { if (!L.ears.size) L.stop(); }, IDLE); L.end.unref?.(); }
  async function radio(q, r, S) {
    if ([...live.values()].reduce((n, L) => n + L.ears.size, 0) >= LISTENERS) return no(r, 503); const L = tuneIn(S); clearTimeout(L.end); try { await L.ready; } catch { return no(r, 502); } if (r.destroyed || r.writableEnded) return done();
    function done() { L.ears.delete(r); rest(L); } r.on('close', done);
    r.writeHead(200, { 'content-type': L.type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); if (q.method === 'HEAD') { r.end(); return; } for (const b of L.past) r.write(b); L.ears.add(r);
  }
  let songs = 0;
  async function song(q, r, id) {
    if (songs >= LISTENERS) return no(r, 503); songs++; const stop = new AbortController(), late = setTimeout(() => stop.abort(), 15000); r.on('close', () => { songs--; stop.abort(); });
    try {
      const range = /^bytes=\d*-\d*$/.test(q.headers.range ?? '') ? { range: q.headers.range } : {}, a = await get(`https://api.audius.co/v1/tracks/${id}/stream?app_name=game`, { signal: stop.signal, headers: { accept: 'audio/*', ...range } }); clearTimeout(late); const type = (a.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      if (!a.ok || !a.body || !/^(audio\/|application\/octet-stream)/.test(type)) { stop.abort(); return no(r, 502); } const H = { 'content-type': type === 'application/octet-stream' ? 'audio/mpeg' : type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }; for (const k of ['content-length', 'content-range', 'accept-ranges']) if (a.headers.get(k)) H[k] = a.headers.get(k);
      r.writeHead(a.status === 206 ? 206 : 200, H); if (q.method === 'HEAD') return r.end(); for await (const b of a.body) if (!r.write(b)) await new Promise((ok) => { r.once('drain', ok); r.once('close', ok); }); r.end();
    } catch { clearTimeout(late); if (r.headersSent) r.destroy(); else no(r, 502); }
  }
  /** true, якщо запит наш. */
  function handle(q, r) {
    const path = (q.url ?? '').split('?')[0], m = /^\/(music|radio)\/(\d{1,4})(\.json)?$/.exec(path), O = /^\/open\/([A-Za-z0-9]{3,16})$/.exec(path); if (path !== '/media.json' && !m && !O) return false; if (q.method !== 'GET' && q.method !== 'HEAD') return no(r, 405); if (O) { song(q, r, O[1]); return true; } look();
    if (!m) return json(r, { tracks: tracks.map(({ name, len }) => ({ name, len })), stations: stations.map(({ name }) => ({ name })) }); const i = +m[2]; if (m[1] === 'music') return m[3] ? no(r) : file(q, r, i);
    const S = stations[i]; if (!S) return no(r); if (m[3]) { if (/\?warm$/.test(q.url) && (live.has(S.url) || live.size < WARM)) rest(tuneIn(S));  const L = live.get(S.url); return json(r, { title: L?.title ?? '', bad: !!L?.bad }); } radio(q, r, S).catch(() => r.destroy()); return true;
  }
  return { handle, stop: () => { for (const L of live.values()) L.stop(); }, get tracks() { look(); return tracks; }, get stations() { look(); return stations; } };
}
