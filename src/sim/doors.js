/*
 * Двері будівель: відчиняються й зачиняються. Стулка це крихка річ 'door' із map.breakables (номер сталий), тож її можна й виламати.
 * world.doors: номер → 0 зачинено, 1 відчинено; є лише ті, яких хтось торкався, решта стоїть так, як каже зерно (shutAtFirst).
 * Зачинена стулка це справжня стінка (o.box у map.col): крізь неї не пройти й не побачити. Люди відчиняють двері самі, зомбі їх виламують.
 */
import { DOORS } from './config.js';
import { settleWindow } from './windows.js';
import { smash, wound } from './damage.js';
import { hash2 } from './rng.js';

export const SWING = DOORS.swing; // на скільки радіан прочинено стулку
export const isLeaf = (o) => o?.kind === 'door' && !!o.leaf;
const shutAtFirst = (o) => hash2(o.leaf.x * 7, o.leaf.z * 7, 41 + Math.round(o.leaf.y)) < DOORS.shut;
export const isShut = (world, o) => { const s = world.doors?.get(o.id); return s === undefined ? shutAtFirst(o) : !s; };

/** Стінки зачинених стулок для карти перешкод. Кличеться одразу після makeBreakables. */
export function doorCols(breakables) {
  const out = []; for (const o of breakables) {
    const l = o.leaf; if (!l) continue; const r = l.rot + SWING, c = Math.cos(r), s = -Math.sin(r), t = 0.05, x = l.x + c * l.w, z = l.z + s * l.w;
    o.box = { minX: Math.min(l.x, x) - (Math.abs(s) > 0.5 ? t : 0), maxX: Math.max(l.x, x) + (Math.abs(s) > 0.5 ? t : 0), minZ: Math.min(l.z, z) - (Math.abs(c) > 0.5 ? t : 0), maxZ: Math.max(l.z, z) + (Math.abs(c) > 0.5 ? t : 0), minY: l.y, maxY: l.y + l.h, mat: 'wood', brk: o.id, leaf: true, gone: true };
    o.cols.push(o.box); out.push(o.box);
  }
  return out;
}
/** Ставить стулку так, як каже стан світу. */
export function settleDoor(world, o) {
  if (!isLeaf(o) || !o.box) return; const off = world.broken.has(o.id), shut = isShut(world, o), l = o.leaf, r = l.rot + (shut ? SWING : 0);
  o.shut = shut; o.rot = r; o.x = l.x + Math.cos(r) * l.w / 2; o.z = l.z - Math.sin(r) * l.w / 2; for (const c of o.cols) c.gone = off || (c === o.box ? !shut : shut);
}
export function settleDoors(world, list = Object.values(world.map.breakables)) { for (const o of list) if (o.leaf) settleDoor(world, o); else if (o.pane) settleWindow(world, o); }

const inWay = (b, q, r) => q.y < b.maxY && q.y + 1.6 > b.minY && q.x > b.minX - r && q.x < b.maxX + r && q.z > b.minZ - r && q.z < b.maxZ + r;
function swing(world, o, open, by = null) {
  world.doors.set(o.id, open ? 1 : 0); settleDoor(world, o); const x = (o.box.minX + o.box.maxX) / 2, z = (o.box.minZ + o.box.maxZ) / 2;
  world.emit({ type: 'hinge', kind: 'leaf', open, x, y: o.y, z }); world.noise(x, z, DOORS.noise, by);
}
/** Гравець натиснув E. */
export function useLeaf(world, p, o) {
  if (!isLeaf(o) || world.broken.has(o.id)) return; if (!o.shut) { const b = o.box; for (const q of [...world.players.values(), ...world.zombies, ...world.animals]) if (q.state !== 'dead' && q.vehicle == null && inWay(b, q, q === p ? 0.2 : 0.28)) { world.say(p, q === p ? 'Відступи з прорізу' : 'У прорізі хтось стоїть'); return; } }
  swing(world, o, o.shut, p);
}
/** Стулка, на яку дивиться гравець, або null. Не далі за те, що її затуляє. */
export function leafAt(world, p, eye, dx, dy, dz) {
  let best = null, bt = DOORS.reach;
  for (const c of [...world.map.col.near(p.x, p.z, 2.6), ...world.map.soft.near(p.x, p.z, 2.6)]) {
    const o = c.brk === undefined ? null : world.map.breakables[c.brk]; if (!isLeaf(o) || Math.abs(o.y - eye) > 2.4) continue;
    const nx = Math.sin(o.rot), nz = Math.cos(o.rot), k = dx * nx + dz * nz; if (Math.abs(k) < 0.02) continue; const t = ((o.x - p.x) * nx + (o.z - p.z) * nz) / k; if (t < 0 || t > bt) continue;
    if (Math.abs(eye + dy * t - o.y) < o.h / 2 && Math.abs((p.x + dx * t - o.x) * nz - (p.z + dz * t - o.z) * nx) < o.w / 2) { bt = t; best = o; }
  }
  if (!best) return null; const h = world.map.col.raycast(p.x, eye, p.z, dx, dy, dz, Math.max(0.05, bt - 0.12)); return h && h.col !== best.box ? null : best;
}
/** Хтось уперся в зачинені двері: людина відчиняє, зомбі грюкає, доки не виламає. force: сила удару або 0, якщо відчиняє руками. */
export function pushLeaf(world, z, dx, dz, dt, force) {
  if ((z.knock = (z.knock ?? 0) - dt) > 0 || (!dx && !dz)) return false; const c = world.map.col.near(z.x + dx * 0.6, z.z + dz * 0.6, 0.35).find((q) => q.leaf && inWay(q, { x: z.x + dx * 0.4, y: z.y, z: z.z + dz * 0.4 }, 0.35)); if (!c) return false;
  const o = world.map.breakables[c.brk]; if (!isLeaf(o)) return false;
  if (!force) { if (world.homes.some((h) => h.rects.some((r) => o.x > r.minX - 0.6 && o.x < r.maxX + 0.6 && o.z > r.minZ - 0.6 && o.z < r.maxZ + 0.6))) return false; z.knock = 0.6; swing(world, o, true); return true; }
  z.knock = DOORS.knock; world.emit({ type: 'swing', id: z.id, x: z.x, y: z.y, z: z.z }); world.emit({ type: 'bash', x: o.x, y: o.y, z: o.z }); world.noise(o.x, o.z, 18); if (!wound(world, o.id, force, dx, dz, null) && !world.broken.has(o.id) && force > 200) smash(world, o.id, dx, dz, 6); return true;
}
/** Стулки не заважають: виконати f, ніби всі двері поруч відчинені (проріз під власні двері міряють крізь стару стулку). */
export function ajar(world, p, f) { const l = world.map.col.near(p.x, p.z, 7).filter((c) => c.leaf); for (const c of l) c.gone = true; try { return f(); } finally { for (const c of l) c.gone = false; } }
