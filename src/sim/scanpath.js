/*
 * Стежка для екрана сканера «Штурман»: A* клітинками CELL від гравця до цілі в обхід стін, води, урвищ і зсувів. Клітинки перевіряються лише тоді, коли пошук до них дійшов.
 * Перешкоди не заборонені, а дуже дорогі: з кімнати чи до каменя із Серцем стежка теж знайдеться. Далека ціль: стежка на FAR метрів у її бік. Без браузера, рахує екран гравця.
 */
const CELL = 2, FAR = 130, PAD = 1, WALL = 400, TRAP = 90, LIMIT = 26000;
/** [[x, z], …] від o { x, z } до goal { x, z }. rifts: [{ x, z, r, still }], whole: ціль не далі за кишеню Розлому, тож шукати до кінця. */
export function pathTo(map, o, goal, rifts = [], whole = false) {
  const d = Math.hypot(goal.x - o.x, goal.z - o.z), k = whole || d <= FAR ? 1 : FAR / d, gx = o.x + (goal.x - o.x) * k, gz = o.z + (goal.z - o.z) * k; if (d * k < CELL) return [[o.x, o.z], [gx, gz]];
  const W = 400, i0 = Math.floor(o.x / CELL) - W / 2, j0 = Math.floor(o.z / CELL) - W / 2, at = (x, z) => (Math.floor(z / CELL) - j0) * W + Math.floor(x / CELL) - i0, X = (c) => (c % W + i0 + 0.5) * CELL, Z = (c) => (Math.floor(c / W) + j0 + 0.5) * CELL;
  const a = at(o.x, o.z), b = at(gx, gz), bi = b % W, bj = Math.floor(b / W), nodes = new Map(), T = map.terrain, heap = [];
  const node = (c) => {
    let n = nodes.get(c); if (n) return n; const x = X(c), z = Z(c), y = T.height(x, z); let w = 0;
    if (y < 0.5) w = WALL; else if (map.col.near(x, z, PAD).some((q) => !q.leaf && q.maxY > y + 0.9 && q.minY < y + 1.7 && (q.cyl ? Math.hypot(q.x - x, q.z - z) < q.r + PAD * 0.8 : x > q.minX - PAD && x < q.maxX + PAD && z > q.minZ - PAD && z < q.maxZ + PAD))) w = Math.hypot(x - o.x, z - o.z) < 9 ? 6 : WALL;
    for (const q of rifts) if (!q.still && Math.hypot(q.x - x, q.z - z) < q.r + 1.5) w += TRAP; nodes.set(c, n = { y, w, g: Infinity, from: -1, done: false }); return n;
  };
  const push = (f, c) => { let i = heap.length; heap.push(null); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; } heap[i] = [f, c]; };
  const pop = () => { const top = heap[0], q = heap.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= q[0]) break; heap[i] = heap[c]; i = c; } heap[i] = q; } return top[1]; };
  const guess = (c) => Math.hypot(c % W - bi, Math.floor(c / W) - bj); node(a).g = 0; push(guess(a), a); let best = a, near = guess(a);
  for (let left = LIMIT; heap.length && left > 0; left--) {
    const c = pop(), n = nodes.get(c); if (n.done) continue; n.done = true; const h = guess(c); if (h < near) { near = h; best = c; } if (c === b) break; const i = c % W;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) {
      if ((!u && !v) || i + u < 0 || i + u >= W || c + v * W < 0 || c + v * W >= W * W) continue; const e = c + v * W + u, m = node(e); if (m.done) continue;
      const l = u && v ? 1.414 : 1, corner = u && v ? Math.max(node(c + u).w, node(c + v * W).w) : 0, steep = Math.abs(m.y - n.y) > CELL * l * 0.95 ? 40 : 0, g = n.g + l + Math.max(m.w, corner) + steep; if (g < m.g) { m.g = g; m.from = c; push(g + guess(e), e); }
    }
  }
  const out = []; for (let c = best; c >= 0; c = nodes.get(c).from) out.push([X(c), Z(c)]); out.reverse(); out[0] = [o.x, o.z]; if (best === b) out.push([gx, gz]); return out;
}
