import { DOORS, WINDOWS } from './config.js';

/*
 * Вікна будівель: дві стулки, що відчиняються всередину. Стан лежить там само, де й двері: world.doors, номер шибки → 1 відчинено, 0 зачинено
 * (тож зберігається й іде гравцям онлайн разом із дверима). У крихкої речі pane: o.pane саме вікно (b.panes), o.open відчинено.
 * Крізь відчинене вільно проходять кулі, погляд і гравець, скло лишається ціле; але й небо заграви світить усередину (gap у shelter.js).
 * Засувка зсередини: знадвору ціле зачинене вікно лише розбити. Забите гравцем відчиняється разом із дошками (useBoards у base.js).
 */
/** Чи має вікно стулки: вітрини, амбразури й забиті ще до гравця їх не мають. */
export const canOpen = (q) => q.w >= WINDOWS.w[0] && q.w <= WINDOWS.w[1] && q.h <= WINDOWS.h && q.h >= 0.7 && !q.nailed;
/** У який бік від вікна кімната: 1 або -1 уздовж нормалі (sin rot, cos rot). */
export function inward(b, q) {
  const I = b.inside, nx = Math.sin(q.rot), nz = Math.cos(q.rot), into = (k) => { const x = q.x + nx * k * 0.45, z = q.z + nz * k * 0.45; return I && x > I.minX && x < I.maxX && z > I.minZ && z < I.maxZ; }; return into(1) ? 1 : into(-1) ? -1 : (b.x - q.x) * nx + (b.z - q.z) * nz < 0 ? -1 : 1; // засклений балкон: до будинку
}
export const isPane = (o) => o?.kind === 'pane' && !!o.pane?.opens;
/** Чи стоїть гравець з того боку, де засувка. */
export const atLatch = (p, o) => ((p.x - o.x) * Math.sin(o.rot) + (p.z - o.z) * Math.cos(o.rot)) * o.pane.inn > 0;
export function settleWindow(world, o) { o.open = world.doors.get(o.id) === 1; }
export function setWindow(world, o, open, by) { world.doors.set(o.id, open ? 1 : 0); settleWindow(world, o); world.vents = (world.vents ?? 0) + 1; world.emit({ type: 'hinge', kind: 'window', open, x: o.x, y: o.y, z: o.z }); world.noise(o.x, o.z, WINDOWS.noise, by); }

/** Гравець натиснув E. */
export function useWindow(world, p, o) {
  if (!isPane(o) || world.broken.has(o.id)) return; if (world.boarded(o.pane)) return world.say(p, 'Вікно забите дошками'); if (!o.open && !atLatch(p, o)) return world.say(p, 'Зачинено на засувку зсередини'); setWindow(world, o, !o.open, p);
}
/** Вікно забивають: стулки спершу зачиняють. */
export function latch(world, q) { const o = q.brk !== undefined && world.map.breakables[q.brk]; if (o?.open) setWindow(world, o, false, null); }
/** Вікно, на яке дивиться гравець, або null: ближче за все, що його затуляє. */
export function windowAt(world, p, eye, dx, dy, dz) {
  let best = null, bt = DOORS.reach;
  for (const o of world.map.panes) {
    if (Math.abs(o.x - p.x) > 3.4 || Math.abs(o.z - p.z) > 3.4 || Math.abs(o.y - eye) > 2 || !isPane(o) || world.broken.has(o.id)) continue; const nx = Math.sin(o.rot), nz = Math.cos(o.rot), k = dx * nx + dz * nz; if (Math.abs(k) < 0.02) continue;
    const t = ((o.x - p.x) * nx + (o.z - p.z) * nz) / k; if (t < 0 || t > bt) continue; if (Math.abs(eye + dy * t - o.y) < o.h / 2 && Math.abs((p.x + dx * t - o.x) * nz - (p.z + dz * t - o.z) * nx) < o.w / 2) { bt = t; best = o; }
  }
  return best && !world.map.col.raycast(p.x, eye, p.z, dx, dy, dz, Math.max(0.05, bt - 0.12)) ? best : null;
}
