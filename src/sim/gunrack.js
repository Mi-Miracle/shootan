import { ATT, ITEMS, onGunrack } from './items.js';
import { GUNRACKS, inBoot } from './racks.js';
import { barred, rattle } from './carlock.js';
import { VEHICLES, toLocal } from './vehicles.js';

/*
 * Тримачі зброї зовні на задньому склі кабіни чи в багажнику (GUNRACKS у racks.js). Глянув на зброю, натиснув E, і вона вже в руках; зі зброєю в руках E вішає її на вільний тримач.
 * Зброя висить у v.att.gun1, gun2, тож видно її всім, а до замкненого з брелка авто не дотягнутися.
 */
const REACH = 2.5, HALF = [0.52, 0.12, 0.1];
/** Тримач під прицілом: { v, slot, it } або null. Порожній рахується лише тоді, коли є що вішати. */
export function aimGun(world, p, eye, dx, dy, dz) {
  if (p.vehicle !== null || p.ride || p.down > 0) return null; const held = world.heldItem(p), mine = held && onGunrack(held); let best = null, near = REACH;
  for (const v of world.vehicles) {
    const G = GUNRACKS[v.type]; if (!G || VEHICLES[v.type].house || v.raw || Math.abs(v.x - p.x) > 5 || Math.abs(v.z - p.z) > 5) continue; const [ox, oz] = toLocal(v, p.x, p.z), c = Math.cos(v.yaw), s = Math.sin(v.yaw), o = [ox, eye - v.y, oz], d = [dx * c - dz * s, dy, dx * s + dz * c]; if (inBoot(v, o, d) || oz < VEHICLES[v.type].cabin[1] - 0.05) continue; // крізь кабіну не дістати
    for (const [slot, at] of Object.entries(G)) {
      const it = v.att[slot]; if (!it && !mine) continue; let t0 = 0, t1 = near, ok = true;
      for (let i = 0; i < 3 && ok; i++) { const lo = at[i] - HALF[i], hi = at[i] + HALF[i]; if (Math.abs(d[i]) < 1e-9) { ok = o[i] >= lo && o[i] <= hi; continue; } const a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); ok = t0 <= t1; }
      if (ok && t0 < near) { near = t0; best = { v, slot, it: it ?? null }; }
    }
  } return best;
}
/** E по тримачу: зброю в руки або з рук на тримач. */
export function useGun(world, p, f) {
  const v = f.ref; if (barred(p, v)) return rattle(world, p, v); if (v.driver !== null || Math.abs(v.speed) > 0.5) return world.say(p, 'Спершу зупини авто'); const it = v.att[f.slot], held = world.heldItem(p);
  if (it) return world.put(p, it.uid, { kind: 'gear', slot: 'carry' }); if (!held || !onGunrack(held)) return world.say(p, 'Сюди вішають довгу вогнепальну зброю'); world.put(p, held.uid, { kind: 'att', owner: v.uid, slot: f.slot });
}
export const gunWord = (f) => (f.ref.att[f.slot] ? `Взяти в руки: ${ITEMS[f.ref.att[f.slot].item].name}` : `Повісити зброю: ${ATT[f.slot].toLowerCase()}`);
