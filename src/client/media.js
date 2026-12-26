/* Своя музика з теки music і справжні радіостанції: списки дає сервер, що роздав гру (tools/media.mjs). Немає сервера: списки порожні. */
export const MEDIA = { tracks: [], stations: [], at: -1e9, titles: new Map() };
/** Питає список раз на вісім секунд, доки він комусь потрібен. */
export function askMedia(now = performance.now()) {
  if (now - MEDIA.at < 8000) return; MEDIA.at = now;
  fetch('/media.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (Array.isArray(j?.tracks) && Array.isArray(j.stations)) { MEDIA.tracks = j.tracks; MEDIA.stations = j.stations; } }).catch(() => {});
}
/** Що зараз грає на справжній станції, якщо вона про це каже. */
export function titleOf(i, now = performance.now()) {
  const T = MEDIA.titles.get(i) ?? MEDIA.titles.set(i, { at: -1e9, title: '' }).get(i); if (now - T.at > 9000) { T.at = now; fetch(`/radio/${i}.json`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) T.title = j.title || ''; }).catch(() => {}); } return T.title;
}
const WARM = new Map();
/** Під'єднатися до станції наперед: гравець на неї дивиться. */
export function warmUp(i, now = performance.now()) { if (!MEDIA.stations[i] || now - (WARM.get(i) ?? -1e9) < 50000) return; WARM.set(i, now); fetch(`/radio/${i}.json?warm`).catch(() => {}); }
