import { CABIN } from '../sim/config.js';

/*
 * Вільна музика без реклами: відкритий каталог Audius, куди автори самі викладають пісні. Шукає й дає слухати офіційний API (api.audius.co), ключа не треба.
 * Що грає, лежить чергою в самій магнітолі (r.q, queueOf у cabin.js), тож усі довкола чують те саме. Тут лише пошук і переліки гравця: вони лежать у браузері.
 * Назви пісень чужі: на екран лише через textContent.
 */
const API = 'https://api.audius.co/v1', APP = 'app_name=game', KEY = 'shutan-lists', LISTS = 20;
/** Саму пісню передає наш сервер (tools/media.mjs): чужий файл браузер не дав би пропустити крізь динаміки авто. */
export const streamOf = (id) => `/open/${encodeURIComponent(id)}`;
/** Із відповіді каталогу лишаємо тільки те, що можна слухати всім. */
export const songsFrom = (j) => (Array.isArray(j?.data) ? j.data : []).filter((t) => /^[A-Za-z0-9]{3,16}$/.test(t?.id ?? '') && t.title && t.duration > 0 && t.is_streamable !== false && !t.is_stream_gated && !t.is_delete).slice(0, CABIN.queue).map((t) => ({ id: t.id, name: `${t.user?.name ? `${t.user.name} - ` : ''}${t.title}`.slice(0, 90), len: Math.round(t.duration) }));
/** Пісні за словами, а без слів ті, що зараз слухають найбільше. */
export async function findSongs(text = '', signal) {
  const q = text.trim(), r = await fetch(q ? `${API}/tracks/search?query=${encodeURIComponent(q.slice(0, 100))}&${APP}` : `${API}/tracks/trending?${APP}`, { signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error(String(r.status)); return songsFrom(await r.json());
}
const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const good = (q) => typeof q?.id === 'string' && /^[A-Za-z0-9]{3,16}$/.test(q.id);
/** Переліки гравця: [{ name, list: [{ id, name, len }] }]. */
export const LIST = { all: (() => { try { const l = JSON.parse(store()?.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.slice(0, LISTS).map((q) => ({ name: String(q?.name ?? '').slice(0, 30) || 'Перелік', list: (Array.isArray(q?.list) ? q.list : []).filter(good).slice(0, CABIN.queue).map((s) => ({ id: s.id, name: String(s.name ?? '').slice(0, 90), len: +s.len || CABIN.track })) })) : []; } catch { return []; } })() };
const save = () => { try { store()?.setItem(KEY, JSON.stringify(LIST.all)); } catch { /* сховище зайняте: переліки лишаться до кінця гри */ } };
/** Новий перелік; вертає його номер. */
export function newList(name) { if (LIST.all.length >= LISTS) return LISTS - 1; LIST.all.push({ name: String(name ?? '').trim().slice(0, 30) || `Перелік ${LIST.all.length + 1}`, list: [] }); save(); return LIST.all.length - 1; }
export function dropList(i) { LIST.all.splice(i, 1); save(); }
/** Додати пісню або прибрати, якщо вона там уже є. true: додано. */
export function toggleSong(i, s) { const L = LIST.all[i]; if (!L || !good(s)) return false; const k = L.list.findIndex((q) => q.id === s.id); if (k >= 0) L.list.splice(k, 1); else if (L.list.length < CABIN.queue) L.list.push({ id: s.id, name: s.name, len: s.len }); save(); return k < 0; }
