import { seasonAt, SEASONS } from '../sim/season.js';

/*
 * Збереження гри наодинці: SLOTS місць у сховищі браузера. Перше місце лежить під тим самим ключем, що й колись єдине збереження, тож старий прогрес сам стає грою 1.
 * Короткий опис кожного (назва, день, місце, пора) лежить окремо під ключем INFO, щоб меню не читало цілих світів.
 */
export const SLOTS = 5;
const KEYS = ['shutan-zone-4', 'shutan-zone-3', 'shutan-zone-2', 'shutan-zone-1'], INFO = 'shutan-slots', key = (n) => (n === 1 ? KEYS[0] : `${KEYS[0]}.${n}`); // старіше збереження світ уміє прочитати сам
export const marksKey = (n) => (n === 1 ? 'shutan-marks-zone' : `shutan-marks-zone.${n}`);
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, notes = () => { try { const v = JSON.parse(get(INFO)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const raw = (n) => get(key(n)) ?? (n === 1 ? KEYS.map(get).find(Boolean) ?? null : null);

/** Усі зайняті місця, найсвіжіше перше: [{ n, name, day, place, season, played, she, at, dead }]. */
export function list() { const I = notes(), out = []; for (let n = 1; n <= SLOTS; n++) if (raw(n)) out.push({ n, name: `Гра ${n}`, at: 0, ...I[n] }); return out.sort((a, b) => b.at - a.at || a.n - b.n); }
export const free = () => { for (let n = 1; n <= SLOTS; n++) if (!raw(n)) return n; return null; };
export function read(n) { try { return JSON.parse(raw(n)); } catch { return null; } }
/** true, якщо записано. Коли сховище повне, попереднє збереження лишається цілим. */
export function write(n, world, me, info) {
  try { localStorage.setItem(key(n), JSON.stringify(world.save())); const I = notes(); I[n] = { ...I[n], ...info, ...sum(world, me), at: Date.now() }; localStorage.setItem(INFO, JSON.stringify(I)); return true; } catch { return false; }
}
export function wipe(n) { try { for (const k of n === 1 ? KEYS : [key(n)]) localStorage.removeItem(k); localStorage.removeItem(marksKey(n)); localStorage.removeItem(marksKey(n).replace('marks', 'notes')); const I = notes(); delete I[n]; localStorage.setItem(INFO, JSON.stringify(I)); } catch { /* сховище недоступне */ } }
export function sum(world, me) {
  let place = '', best = Infinity; for (const q of world.map.places ?? []) { const d = Math.hypot(q.x - me.x, q.z - me.z) - (q.r ?? 50); if (q.name && d < best && d < 700) { best = d; place = q.name; } }
  return { day: Math.floor(world.time / 24) + 1, place, near: best > 0, season: SEASONS[seasonAt(world).id].name, she: me.she ? 1 : 0, dead: !me.alive };
}
/** Рядок під назвою гри в меню. */
export function about(s) {
  if (!s.day) return 'Збережена гра'; const h = Math.floor((s.played ?? 0) / 3600), m = Math.floor((s.played ?? 0) / 60) % 60; return [`День ${s.day}`, s.season, s.place && (s.near ? `поруч: ${s.place}` : s.place), h || m ? `${h ? `${h} год ` : ''}${m} хв` : '', s.dead ? 'герой загинув' : ''].filter(Boolean).join(', ');
}
