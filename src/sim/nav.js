/*
 * Дорога в обхід перешкод: сітка по метру довкола того, хто йде, і пошук A*. Рахується раз на кілька кроків і лише тоді, коли навпростець не пройти.
 * Спершу дрібна сітка (50 м), а коли паркан довший за неї, то груба (120 м) і найгрубша (270 м), де дерев уже не видно: їх обходять зблизька. Клітинки CELL, стіни роздуто на ширину плечей, вода й урвища закриті.
 */
let CELL = 0.7;
const FINE = 0.7, WIDE = 1.7, HUGE = 3.8, N = 72, R = 0.36, BUDGET = 2600;
const G = new Float32Array(N * N), FROM = new Int32Array(N * N), SHUT = new Uint8Array(N * N), DONE = new Uint8Array(N * N);

/** Закриті клітинки довкола (cx, cz) на висоті ніг y. */
function raster(world, cx, cz, y) {
  const T = world.map.terrain, x0 = cx - N * CELL / 2, z0 = cz - N * CELL / 2, deep = y < T.height(cx, cz) - 1.2; SHUT.fill(0);
  for (const c of world.map.col.near(cx, cz, N * CELL * 0.72)) {
    if (c.leaf || c.maxY <= y + 0.5 || c.minY >= y + 1.6) continue; if (CELL !== FINE && c.cyl && c.r < 0.7) continue; const a = c.cyl ? [c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r] : [c.minX, c.minZ, c.maxX, c.maxZ], e = CELL === FINE ? 0.5 : 1; // груба клітинка закрита, якщо стіна її хоч зачепила
    const i0 = Math.max(0, Math.ceil((a[0] - R - x0) / CELL - e)), i1 = Math.min(N - 1, Math.floor((a[2] + R - x0) / CELL - 1 + e)), j0 = Math.max(0, Math.ceil((a[1] - R - z0) / CELL - e)), j1 = Math.min(N - 1, Math.floor((a[3] + R - z0) / CELL - 1 + e));
    for (let j = j0; j <= j1; j++) SHUT.fill(1, j * N + i0, j * N + Math.max(i0, i1 + 1));
  }
  return { x0, z0, deep, T };
}
const cellOf = (g, x, z) => { const i = Math.floor((x - g.x0) / CELL), j = Math.floor((z - g.z0) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
const spotOf = (g, k) => [g.x0 + (k % N + 0.5) * CELL, g.z0 + (Math.floor(k / N) + 0.5) * CELL];
/** Найближча вільна клітинка до точки. */
function free(k, ok = () => true) { if (k < 0) return -1; if (!SHUT[k]) return k; const i = k % N, j = (k / N) | 0; for (let r = 1; r < 5; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < N && z < N && !SHUT[z * N + x] && ok(z * N + x)) return z * N + x; } return -1; }
/** Чи пряма між клітинками вільна. */
function line(a, b) { let x = a % N, z = (a / N) | 0; const X = b % N, Z = (b / N) | 0, n = Math.max(Math.abs(X - x), Math.abs(Z - z)) * 2; for (let i = 1; i < n; i++) { const u = Math.round(x + (X - x) * i / n), v = Math.round(z + (Z - z) * i / n); if (SHUT[v * N + u]) return false; } return true; }

/** Шлях [[x, z], …] від o { x, y, z } до (gx, gz) або null. Далека ціль: шлях до краю сітки в той бік. */
export function route(world, o, gx, gz) { const a = search(world, o, gx, gz, FINE); if (a?.whole) return a; let b = search(world, o, gx, gz, WIDE); if (b?.whole) return b; b = search(world, o, gx, gz, HUGE); return b?.whole || !a ? b : a; }
function search(world, o, gx, gz, cell) {
  CELL = cell; const d = Math.hypot(gx - o.x, gz - o.z), far = N * CELL * 0.44, k = d > far ? far / d : 1, tx = o.x + (gx - o.x) * k, tz = o.z + (gz - o.z) * k, g = raster(world, cell !== FINE ? o.x + (tx - o.x) * 0.3 : (o.x + tx) / 2, cell !== FINE ? o.z + (tz - o.z) * 0.3 : (o.z + tz) / 2, o.y), a = free(cellOf(g, o.x, o.z), (c) => { const [x, z] = spotOf(g, c); return world.map.col.clear(o.x, o.y + 0.7, o.z, x, o.y + 0.7, z); }), b = free(cellOf(g, tx, tz)); if (a < 0 || b < 0) return null; if (a === b) return Object.assign([[tx, tz]], { whole: true });
  G.fill(Infinity); DONE.fill(0); const bi = b % N, bj = (b / N) | 0, heap = [], push = (f, c) => { let i = heap.length; heap.push([f, c]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; } heap[i] = [f, c]; }, pop = () => { const top = heap[0], q = heap.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= q[0]) break; heap[i] = heap[c]; i = c; } heap[i] = q; } return top; };
  const guess = (c) => Math.hypot(c % N - bi, ((c / N) | 0) - bj); G[a] = 0; FROM[a] = -1; push(guess(a), a); let best = a, bh = guess(a), left = BUDGET;
  while (heap.length && left-- > 0) {
    const [, c] = pop(); if (DONE[c]) continue; DONE[c] = 1; const h = guess(c); if (h < bh) { bh = h; best = c; } if (c === b) break; const i = c % N, j = (c / N) | 0;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) {
      if (!u && !v) continue; const x = i + u, z = j + v; if (x < 0 || z < 0 || x >= N || z >= N) continue; const q = z * N + x; if (SHUT[q] || DONE[q] || (u && v && (SHUT[j * N + x] || SHUT[z * N + i]))) continue;
      const cost = G[c] + (u && v ? 1.414 : 1); if (cost >= G[q]) continue; if (!g.deep) { const [wx, wz] = spotOf(g, q); if (g.T.height(wx, wz) < 0.4) { SHUT[q] = 1; continue; } } G[q] = cost; FROM[q] = c; push(cost + guess(q), q);
    }
  }
  if (best === a) return null; const cells = []; for (let c = best; c >= 0; c = FROM[c]) cells.push(c); cells.reverse();
  const out = []; let i = 0; while (i < cells.length - 1) { let n = cells.length - 1; while (n > i + 1 && !line(cells[i], cells[n])) n--; out.push(spotOf(g, cells[n])); i = n; } if (best === b && !SHUT[cellOf(g, tx, tz)]) out[out.length - 1] = [tx, tz]; if (best === b) out.whole = true; if (cell !== FINE) out.long = true; return out;
}

/** Куди ступати зараз, щоб дійти до (gx, gz): навпростець або за знайденим шляхом. Пам'ять про шлях лежить у z.nav. */
export function guide(world, z, gx, gz) { const g = gate(world, z, gx, gz); return g ? step(world, z, g[0], g[1], true) : step(world, z, gx, gz, true); }
/** Ціль по той бік огорожі: спершу до найближчого проїзду. */
function gate(world, z, gx, gz) {
  const L = world.map.plan?.rings; if (!L) return null; const inside = (o, x, q) => Math.abs(x - o.x) < o.w && Math.abs(q - o.z) < o.d;
  for (const o of L) { if (Math.abs(z.x - o.x) > o.w + 300 || Math.abs(z.z - o.z) > o.d + 300) continue; const a = inside(o, z.x, z.z); let cut = a !== inside(o, gx, gz); if (!cut) { if (a) continue; cut = [0.25, 0.5, 0.75].some((k) => inside(o, z.x + (gx - z.x) * k, z.z + (gz - z.z) * k)); if (cut) { const c = corner(o, z, gx, gz); if (c) return c; } continue; }
    let best = null, bd = Infinity; for (const [x, q, nx, nz] of o.gates) { const l = Math.hypot(x - z.x, q - z.z) + Math.hypot(x - gx, q - gz); if (l < bd) { bd = l; best = [x, q, nx, nz]; } } if (!best) continue; const [x, q, nx, nz] = best, s = a ? -1 : 1, off = (z.x - x) * nx + (z.z - q) * nz, side = Math.abs((z.x - x) * nz) + Math.abs((z.z - q) * nx);
    if (side < 3 && Math.abs(off) < 7) return [x - nx * s * 3, q - nz * s * 3]; const t = [x + nx * s * 4, q + nz * s * 4]; return a ? t : corner(o, z, ...t) ?? t; } // просто крізь проїзд або спершу навпроти нього
  return null;
}
/** Довкола огорожі: найближчий ріг, якщо пряма впирається в неї. */
function corner(o, z, gx, gz) {
  const m = 3, hit = (ax, az, bx, bz) => { for (let i = 1; i < 24; i++) { const k = i / 24; if (Math.abs(ax + (bx - ax) * k - o.x) < o.w + 1 && Math.abs(az + (bz - az) * k - o.z) < o.d + 1) return true; } return false; }; if (!hit(z.x, z.z, gx, gz)) return null; let best = null, bd = Infinity;
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = o.x + s * (o.w + m), q = o.z + t * (o.d + m), l = Math.hypot(x - z.x, q - z.z); if (l < 2 || hit(z.x, z.z, x, q)) continue; const c = l + Math.hypot(x - gx, q - gz); if (c < bd) { bd = c; best = [x, q]; } } return best;
}
function step(world, z, gx, gz, wide) {
  const d = Math.hypot(gx - z.x, gz - z.z); if (d < 0.6) { z.nav = null; return [gx, gz]; } let n = z.nav;
  if (n && (Math.hypot(n.gx - gx, n.gz - gz) > Math.max(1.5, d * 0.25) || world.ticks > n.until)) n = z.nav = null;
  if (!n) {
    if ((z.navIn ?? 0) > world.ticks || world.navAt === world.ticks) return [gx, gz]; z.navIn = world.ticks + 0.5 + (z.id % 7) * 0.05; // один пошук на крок світу
    const l = Math.min(d, 12), dx = (gx - z.x) / d, dz = (gz - z.z) / d, side = 0.3, open = z.stuck < 0.2 && [-side, side].every((s) => world.map.col.clear(z.x - dz * s, z.y + 0.7, z.z + dx * s, z.x - dz * s + dx * l, z.y + 0.7, z.z + dx * s + dz * l)); if (open) return [gx, gz];
    world.navAt = world.ticks; const path = wide ? route(world, z, gx, gz) : search(world, z, gx, gz, FINE); if (!path) return [gx, gz]; n = z.nav = { gx, gz, path, i: 0, until: world.ticks + (path.long ? 90 : 8) };
  }
  while (n.i < n.path.length && Math.hypot(n.path[n.i][0] - z.x, n.path[n.i][1] - z.z) < (n.path.long ? 1.2 : 0.45)) n.i++; if (n.i >= n.path.length) { z.nav = null; return [gx, gz]; } const q = n.path[n.i]; return n.path.long ? near(world, z, q, n) : q;
}
/** Дорогою грубого шляху дерева й дрібні речі обходить дрібним. */
function near(world, z, q, n) { const o = (n.small ??= { id: z.id, stuck: 0 }); o.x = z.x; o.y = z.y; o.z = z.z; o.stuck = z.stuck; const p = o.nav; if (p && Math.hypot(p.gx - q[0], p.gz - q[1]) > 0.1) o.nav = null; return step(world, o, q[0], q[1], false); }
