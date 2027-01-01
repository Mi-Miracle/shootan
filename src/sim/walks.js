/*
 * Ті, хто ходить селищами й базами: патруль, лаборант із теки в теку, стройова. Стежка це замкнене коло точок від середини безпечної зони,
 * а місце людини залежить лише від годинника world.ticks, тому сервер і гравці бачать те саме і слати нічого не треба. Перешкод вони не мають:
 * тест tests/perimeter.test.js перевіряє, що стежки нічого не зачіпають.
 * walks у HAVENS: { id, kind, name, v (м/с), lag (на скільки секунд відстає від початку кола), path: [[x, z, скільки стоїть, куди дивиться, справа з deeds.js]] }.
 */
const plans = new WeakMap();
function planOf(w) {
  let P = plans.get(w); if (P) return P; const l = w.path, segs = []; let t = 0;
  l.forEach(([x, z, wait = 0, yaw, deed], i) => { const [X, Z] = l[(i + 1) % l.length], d = Math.hypot(X - x, Z - z), go = Math.atan2(-(X - x), -(Z - z)); if (wait) { segs.push({ t, x, z, yaw: yaw ?? go, deed }); t += wait; } segs.push({ t, x, z, dx: (X - x) / (d || 1) * w.v, dz: (Z - z) / (d || 1) * w.v, yaw: go }); t += d / w.v; });
  plans.set(w, (P = { segs, len: t })); return P;
}
/** Де ця людина на мить ticks: { x, z, yaw, pace, deed } від середини зони. */
export function walkAt(w, ticks) {
  const P = planOf(w), t = ((ticks - (w.lag ?? 0)) % P.len + P.len) % P.len; let a = 0, b = P.segs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (P.segs[m].t <= t) a = m; else b = m - 1; }
  const s = P.segs[a], q = t - s.t; return { x: s.x + (s.dx ?? 0) * q, z: s.z + (s.dz ?? 0) * q, yaw: s.yaw, pace: s.dx === undefined ? 0 : w.v, deed: s.deed ?? null };
}
/** Чи стежка проходить ближче ніж за m: там нічого не росте. */
export const trod = (h, x, z, m = 1.6) => (h.walks ?? []).some((w) => w.path.some(([ax, az], i) => { const [bx, bz] = w.path[(i + 1) % w.path.length], dx = bx - ax, dz = bz - az, px = x - h.x - ax, pz = z - h.z - az, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(px - dx * t, pz - dz * t) < m; }));
/** Ставить ходоків туди, де вони мають бути зараз. */
export function stepWalks(map, ticks) {
  for (const f of map.folk ?? []) if (f.walk) { const q = walkAt(f.walk, ticks); f.x = f.ox + q.x; f.z = f.oz + q.z; f.y = map.terrain.height(f.x, f.z); f.yaw = q.yaw; f.pace = q.pace; f.deed = q.deed; }
}
