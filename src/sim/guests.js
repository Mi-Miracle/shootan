/*
 * Перешкоди, яких немає в самій мапі: уламки подій, двері, ворота й дошки бази. Мапа спільна для кількох світів (нова гра бере ту саму),
 * тож усе це лежить у map.guests під ключем власника, і новий світ починає з чистого аркуша.
 */
export function lower(map, key) { const G = map.guests, l = G?.get(key); if (!l) return; for (const c of l) map.col.remove(c); G.delete(key); }
export function raise(map, key, cols) { lower(map, key); (map.guests ??= new Map()).set(key, cols); for (const c of cols) map.col.add(c); }
export function clearGuests(map) { for (const k of [...map.guests?.keys() ?? []]) lower(map, k); }
