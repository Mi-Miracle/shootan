import { paneKey } from './base.js';

/*
 * Збереження, зроблені на пласкій Зоні (без поля hills): усе, що в них лежить, стоїть і їздить, підіймається разом із землею,
 * а номери крихких речей і луту переходять на теперішні там, де озеро висохло і виросли нові дерева.
 */
const STEP = 16384, SKIP = new Set(['zone', 'broken', 'doors', 'picked', 'war', 'taken', 'weather', 'storm', 'room']);

/** Чи могли на ділянці зсунутися номери: десь берег став суходолом, або є хати, довкола яких сади шукають рівного місця. */
export function shifts(map, ci) {
  if (map.plan.structs.some((s) => (s.type === 'house' || s.type === 'bighouse') && map.index(s.x, s.z) === ci)) return true;
  const T = map.terrain, cx = ci % map.n, cz = Math.floor(ci / map.n), a = T.flat(() => T.tile(cx, cz)), b = T.tile(cx, cz); return a.some((h, i) => h < 2.05 !== b[i] < 2.05);
}

export function lift(world, data) {
  const map = world.map, T = map.terrain; if (!map.zone || !T.relief || data.hills > 1) return data; data = structuredClone(data);
  // Висота: спершу збираємо всі точки, бо давню землю складаємо один раз
  const all = [], walk = (o) => { if (!o || typeof o !== 'object') return; if (!Array.isArray(o) && ['x', 'y', 'z'].every((k) => Number.isFinite(o[k]))) all.push(o); for (const [k, q] of Object.entries(o)) if (q && typeof q === 'object' && !SKIP.has(k)) walk(q); }; walk(data);
  for (const o of all) o.y += T.bump(o.x, o.z); if (data.hills) { data.hills = 2; return data; } // hills 1: землю вже піднято, та ще не було ям і горбів
  const spots = [...all, ...data.homes ?? []], was = T.flat(() => spots.map((o) => T.height(o.x, o.z, true))), rise = new Map(spots.map((o, i) => [o, T.height(o.x, o.z, true) - was[i]]));
  for (const o of all) o.y += rise.get(o); for (const h of data.homes ?? []) for (const k of ['y0', 'y1']) if (Number.isFinite(h[k])) h[k] += rise.get(h);
  for (const f of data.forts ?? []) if (f.pane) { // дошки тримаються свого вікна
    map.focus([f], 99, 1); let best = null, bd = 1; for (const b of map.buildings) for (const q of b.panes) { const d = Math.hypot(q.x - f.x, q.y - q.h / 2 - f.y, q.z - f.z); if (d < bd) { bd = d; best = q; } } if (best) { f.pane = paneKey(best); f.y = best.y - best.h / 2; }
  }
  // Номери: порівнюємо ту саму ділянку на давній і на теперішній землі
  const cells = new Map(), names = (l) => l.map((o) => `${o.kind ?? o.table ?? ''}|${o.x.toFixed(2)}|${o.z.toFixed(2)}`), cell = (id) => {
    const ci = Math.floor(id / STEP); if (cells.has(ci)) return cells.get(ci); if (ci < 0 || ci >= map.n * map.rows) return null; if (!shifts(map, ci)) { cells.set(ci, null); return null; } const live = map.plan.props.filter((p) => map.index(p.x, p.z) === ci).map((p) => [p, p.live]), pick = (c) => [names(c.breakables), names(c.lootSpots)], old = T.flat(() => pick(map.build(ci))), now = pick(map.chunks.get(ci) ?? map.build(ci)); for (const [p, l] of live) p.live = l;
    const links = old.map((l, i) => { if (l.length === now[i].length && l.every((k, j) => k === now[i][j])) return null; const at = new Map(); now[i].forEach((k, j) => { if (!at.has(k)) at.set(k, []); at.get(k).push(j); }); return l.map((k) => at.get(k)?.shift() ?? -1); }); cells.set(ci, links); return links;
  };
  const moved = (id, i) => { const l = cell(id)?.[i]; if (!l) return id; const j = l[id % STEP] ?? -1; return j < 0 ? null : Math.floor(id / STEP) * STEP + j; };
  const each = (list, i) => (list ?? []).flatMap((q) => { const id = moved(q[0], i); return id === null ? [] : [[id, ...q.slice(1)]]; });
  data.broken = data.broken.map((id) => moved(id, 0)).filter((id) => id !== null); data.doors = each(data.doors, 0); if (data.zone) data.zone.taken = each(data.zone.taken, 1);
  data.boxes = (data.boxes ?? []).filter((b) => typeof b.box !== 'number' || (b.box = moved(b.box, 0)) !== null);
  data.picked = (data.picked ?? []).filter(([k]) => { const id = typeof k === 'number' ? k : +String(k).slice(1); return !Number.isFinite(id) || !cell(id)?.[0]; }); // ягоди й гриби на зсунутих ділянках просто виросли знову
  data.hills = 2; return data;
}
