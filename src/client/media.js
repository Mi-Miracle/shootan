/* Своя музика з теки music і справжні радіостанції: списки дає сервер, що роздав гру (tools/media.mjs). Немає сервера: списки порожні. */
import { at } from './net.js';

export const MEDIA = { tracks: [], stations: [], at: -1e9, titles: new Map() };
/** Питає список раз на вісім секунд, доки він комусь потрібен. */
export function askMedia(now = performance.now()) {
  if (now - MEDIA.at < 8000) return; MEDIA.at = now;
  fetch(at('/media.json')).then((r) => (r.ok ? r.json() : null)).then((j) => { if (Array.isArray(j?.tracks) && Array.isArray(j.stations)) { MEDIA.tracks = j.tracks; MEDIA.stations = j.stations; } }).catch(() => {});
}
/** Що зараз грає на справжній станції, якщо вона про це каже. */
export function titleOf(i, now = performance.now()) {
  const T = MEDIA.titles.get(i) ?? MEDIA.titles.set(i, { at: -1e9, title: '' }).get(i); if (now - T.at > 9000) { T.at = now; fetch(at(`/radio/${i}.json`)).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) T.title = j.title || ''; }).catch(() => {}); } return T.title;
}
const WARM = new Map();
/** Під'єднатися до станції наперед. */
export function warmUp(i, now = performance.now()) { if (!MEDIA.stations[i] || now - (WARM.get(i) ?? -1e9) < 35000) return; WARM.set(i, now); fetch(at(`/radio/${i}.json?warm`)).catch(() => {}); }

/** Від самого запуску гри: сервер слухає всі станції (all), лише вибрану в авто (one) або жодної (off), тож магнітола озивається одразу. st: вибрана. Одна станція за раз, щоб не забити мережу. */
let turn = 0;
export function standBy(mode, st = null, now = performance.now()) {
  if (now < turn) return; turn = now + 250; const n = MEDIA.stations.length; if (!n) return askMedia(now); if (st !== null) warmUp(st, now); if (mode !== 'all') return;
  for (let i = 0; i < n; i++) if (now - (WARM.get(i) ?? -1e9) >= 35000) return warmUp(i, now);
}
/** Гра перейшла на інший сервер: у нього свої списки. */
export function otherMedia() { MEDIA.tracks = []; MEDIA.stations = []; MEDIA.at = -1e9; MEDIA.titles.clear(); WARM.clear(); turn = 0; }
