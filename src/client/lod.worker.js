import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';

/*
 * Спрощує моделі окремо від гри, щоб кадри не затиналися. Приходить: { id, pos, nor, col, index, groups, errors }.
 * Повертає рівні { pick, index, groups }: pick каже, які вершини первісної моделі лишилися (решту їхніх даних бере lod.js), index складає з них трикутники.
 */
const HUE = 0.05; // наскільки зміна кольору важить поруч зі зміною форми: інакше кров, обличчя й смуги на авто зникали б
const FINE = 1e4; // вершини ближче за 0.1 мм вважаємо однією
/** seams: сітка з розгорткою. Вершини на швах не зливаємо, бо текстура розтягнеться: спрощувач сам бачить, що вони в одному місці. */
function weld(pos, seams) {
  if (seams) return { at: Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), P: pos };
  const n = pos.length / 3, at = new Uint32Array(n), P = [], seen = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * FINE)},${Math.round(pos[i * 3 + 1] * FINE)},${Math.round(pos[i * 3 + 2] * FINE)}`; let v = seen.get(k); if (v === undefined) { seen.set(k, (v = P.length / 3)); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } at[i] = v; }
  return { at, P: new Float32Array(P) };
}
function reduce({ pos, nor, col, seams, index, groups, errors }) {
  const n = pos.length / 3, { at, P } = weld(pos, seams), m = P.length / 3, parts = groups.length ? groups : [{ start: 0, count: index ? index.length : n, materialIndex: 0 }], out = errors.map(() => ({ pick: [], index: [], groups: [] })), used = errors.map(() => new Map()), tint = col && new Float32Array(m * 3); if (col) { const c = new Uint16Array(m); for (let v = 0; v < n; v++) { const q = at[v], k = ++c[q]; for (let i = 0; i < 3; i++) tint[q * 3 + i] += (col[v * 3 + i] ** 0.45 - tint[q * 3 + i]) / k; } }
  for (const g of parts) {
    // У яких вершинах первісної моделі сходиться кожна точка цієї частини
    const head = new Int32Array(m).fill(-1), next = new Int32Array(n).fill(-1), mark = new Uint8Array(n); let now = [];
    for (let i = g.start; i + 2 < g.start + g.count; i += 3) { const v = [0, 1, 2].map((k) => (index ? index[i + k] : i + k)), q = v.map((x) => at[x]); for (const x of v) if (!mark[x]) { mark[x] = 1; next[x] = head[at[x]]; head[at[x]] = x; } if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) now.push(...q); }
    now = new Uint32Array(now);
    errors.forEach((e, L) => {
      if (now.length) now = (tint ? S.simplifyWithAttributes(now, P, 3, tint, 3, [HUE, HUE, HUE], null, 0, e, ['ErrorAbsolute', 'Prune']) : S.simplify(now, P, 3, 0, e, ['ErrorAbsolute', 'Prune']))[0]; const o = out[L], U = used[L], start = o.index.length;
      for (let i = 0; i < now.length; i += 3) {
        const [a, b, c] = [now[i] * 3, now[i + 1] * 3, now[i + 2] * 3], x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
        for (let k = 0; k < 3; k++) { let best = -1, bd = -Infinity; for (let v = head[now[i + k]]; v >= 0; v = next[v]) { const d = nor[v * 3] * nx + nor[v * 3 + 1] * ny + nor[v * 3 + 2] * nz; if (d > bd) { bd = d; best = v; } } let j = U.get(best); if (j === undefined) { U.set(best, (j = o.pick.length)); o.pick.push(best); } o.index.push(j); } // грань бере ту вершину, що дивиться в її бік
      }
      if (o.index.length > start) o.groups.push({ start, count: o.index.length - start, materialIndex: g.materialIndex });
    });
  }
  return out.map((o) => ({ pick: new Uint32Array(o.pick), index: new Uint32Array(o.index), groups: o.groups }));
}
onmessage = async ({ data }) => {
  await S.ready; let levels = null; try { levels = reduce(data); } catch (e) { console.warn('Модель не спростилася', e); }
  postMessage({ id: data.id, levels }, levels ? levels.flatMap((l) => [l.pick.buffer, l.index.buffer]) : []);
};
