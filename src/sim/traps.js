import { railFront } from './railway.js';
import { VEHICLES } from './vehicles.js';
import { TRAP, BLAST, CLASS } from './config.js';
import { ITEMS } from './items.js';
import { hash2 } from './rng.js';
import { TRAPS } from './trapdata.js';
import { allItems } from './inventory.js';
import { ease, grow } from './skills.js';
import { explode } from './blasts.js';
import { hurtAnimal } from './animals.js';

/*
 * Пастки й міни. Насторожена пастка це річ на землі: it.armed, it.own (хто ставив), l.wait (поки не насторожиться). Дротяні ловлять по всій довжині, поперек l.rot.
 * Мінні поля: placeMines (trapdata.js) кладе місця в план мапи (ch.mines), а zonelife.js перетворює їх на такі самі речі. Зняте чи підірване вдруге не з'являється.
 * Спрацьовують від усіх: зомбі, звірів, людей, гравців і їхніх друзів. Через дріт можна переступити навприсядки.
 */
export { TRAPS };
export const trapWord = (it, p) => TRAPS[it.item].word + (it.own === p.id ? '' : TRAPS[it.item].tool ? '</span><span class="sub">потрібні кусачки, ніж або викрутка' : '');

/** Ставить пастку перед собою. */
export function setTrapDown(world, p, f) {
  const it0 = f.it, D = TRAPS[it0.item], x = p.x - Math.sin(p.yaw) * 0.95, z = p.z - Math.cos(p.yaw) * 0.95, m = world.map; if (p.vehicle !== null || p.ride || p.action) return;
  if (p.haven) return world.say(p, 'Тут безпечна зона: пасток не ставлять'); if (m.terrain.floor(x, z, p.y + 0.3) < 0.1 || Math.abs(m.terrain.floor(x, z, p.y + 0.3) - p.y) > 0.6) return world.say(p, 'Тут не поставиш'); if (it0.item === 'landmine' && m.isRoad(x, z) && m.roadKind?.(x, z) === 'asphalt') return world.say(p, 'Асфальт не вкопаєш');
  p.action = { type: 'trap', uid: it0.uid, t: 0, dur: D.wire ? TRAP.wire : TRAP.set, label: `Ставлю: ${D.name.toLowerCase()}`, x, z, yaw: p.yaw }; world.emit({ type: 'rustle', x, y: p.y, z });
}
export function finishTrap(world, p, a) {
  const f = world.locate(p, a.uid); if (!f || Math.hypot(p.x - a.x, p.z - a.z) > 2.4) return; let it = f.it; if (it.count > 1) { it.count--; it = world.make(it.item); } else world.detach(p, f); it.armed = 1; it.own = p.id; delete it.sprung;
  const l = world.placeLoot(it, a.x, p.y + 0.3, a.z); l.rot = a.yaw; l.wait = TRAP.wait; world.traps = null; world.tidy(p); world.emit({ type: 'click2', x: l.x, y: l.y, z: l.z }); world.say(p, `${TRAPS[it.item].name}: насторожено. ${TRAPS[it.item].wire ? 'Переступай навприсядки' : 'Обходь стороною'}`); grow(world, p, 'repair', 2);
}
const TOOLS = ['pliers', 'multitool', 'knife', 'screwdriver'], toolFor = (p) => [...allItems(p)].some((i) => TOOLS.includes(i.item) || ITEMS[i.item].melee?.edge);
/** Береш насторожену пастку: спершу її треба зняти. */
export function disarm(world, p, l) { const D = TRAPS[l.it.item], own = l.it.own === p.id; if (p.action) return; if (!own && D.tool && !toolFor(p)) return world.say(p, 'Голими руками не можна: потрібні кусачки, ніж або викрутка'); p.action = { type: 'disarm', id: l.id, t: 0, dur: own ? TRAP.own : TRAP.off, label: D.word }; world.emit({ type: 'screw', player: p.id }); }
export function finishDisarm(world, p, a) {
  const l = world.loot.get(a.id); if (!l?.it.armed || Math.hypot(l.x - p.x, l.z - p.z) > 3.4) return; const D = TRAPS[l.it.item]; if (l.it.own !== p.id && D.risk && world.rng.chance(D.risk * (p.crouched ? 0.35 : 1) * ease(p, 'repair', 'jam'))) { world.say(p, 'Рука здригнулась!'); return spring(world, l, p); }
  if (l.it.own !== p.id) grow(world, p, 'repair', 8); delete l.it.armed; delete l.it.own; world.traps = null; const f = world.locate(p, l.id); if (f) world.takeItem(p, f); else l.spot = -1; world.say(p, `${D.name}: знято`);
}

const across = (l, x, z, len) => { const c = Math.cos(l.rot), s = -Math.sin(l.rot), dx = x - l.x, dz = z - l.z, k = Math.max(-len, Math.min(len, dx * c + dz * s)); return Math.hypot(dx - c * k, dz - s * k); };
/** Спрацювала. who: хто зачепив (гравець, зомбі, звір, авто) або null. */
export function spring(world, l, who = null) {
  const { item, own } = l.it, by = world.players.get(own), x = l.x, y = l.y, z = l.z; world.traps = null;
  if (item === 'landmine') { world.loot.delete(l.id); return explode(world, x, y + 0.1, z, BLAST.mine, by, 'grenade'); }
  if (item === 'tripmine') { world.loot.delete(l.id); const n = world.placeLoot(world.make('grenade'), x, y + 0.2, z); n.fuse = TRAP.fuse; n.by = own ?? null; return world.emit({ type: 'click2', x, y, z }); }
  if (item === 'cantrap') { l.wait = TRAP.rest; world.emit({ type: 'cans', x, y: y + 0.3, z }); world.noise(x, z, TRAP.cans, who?.gear ? who : null); if (by?.alive && by !== who && Math.hypot(by.x - x, by.z - z) < TRAP.heard) world.say(by, 'Дзвенять бляшанки: хтось зачепив сигналку'); return; }
  if (item === 'flaretrap') { world.loot.delete(l.id); const f = world.make('flare'); f.lit = true; world.placeLoot(f, x, y + 0.2, z); world.emit({ type: 'fizz', x, y, z }); world.noise(x, z, 40, null); if (by?.alive && by !== who && Math.hypot(by.x - x, by.z - z) < TRAP.seen) world.say(by, 'Спалахнула твоя світлова сигналка'); return; }
  delete l.it.armed; delete l.it.own; world.emit({ type: 'snap', x, y: y + 0.1, z }); world.noise(x, z, 16, null); if (!who) return; // капкан
  if (who.gear) { world.hurt(who, TRAP.bite, 'trap', true); if (!who.alive) return; who.snag = 1; who.action = { type: 'unsnag', t: 0, dur: TRAP.free, label: 'Розтискаю капкан' }; if (world.rng.chance(TRAP.bone)) { who.broken = true; if (who.knit) delete who.knit.leg; world.say(who, 'Капкан! Ногу зламано'); } else world.say(who, 'Капкан! Розтискаєш дуги'); }
  else if (who.dead !== undefined || who.type) hurtAnimal(world, who, TRAP.beast, by ?? { id: null, kills: 0, x, z }, 0, 0); else { world.hurtZombie(who, TRAP.maim, by ?? { id: null, kills: 0, x, z }, 0, 0, 0); who.stun = Math.max(who.stun ?? 0, TRAP.hold); }
}
export function stepTraps(world, dt) {
  if (!world.traps || (world.trapIn = (world.trapIn ?? 0) - dt) < 0) { world.trapIn = 0.4; world.traps = []; for (const l of world.loot.values()) if (l.it.armed) world.traps.push(l); }
  const T = world.traps; if (T.length) {
    const hits = (l, o, lift) => { const D = TRAPS[l.it.item]; return Math.abs(o.x - l.x) < 2.6 && Math.abs(o.z - l.z) < 2.6 && Math.abs(o.y - l.y) < 0.5 && (D.wire ? !lift && across(l, o.x, o.z, D.wire) < 0.3 : Math.hypot(o.x - l.x, o.z - l.z) < D.r); };
    for (const l of T) {
      if (l.wait > 0) { l.wait -= dt; continue; } if (!world.loot.has(l.id) || !l.it.armed) continue; const wild = l.spot >= 0; let who = null;
      for (const p of world.players.values()) if (p.alive && p.vehicle === null && !p.cheat?.fly && hits(l, p, p.crouched || p.prone)) { who = p; break; }
      if (!who) for (const z of world.zombies) if (z.state !== 'dead' && Math.abs(z.x - l.x) < 3 && hits(l, z, false) && (z.side ? !wild && hash2(z.id, l.id, 3) > TRAP.wary : !wild || z.state === 'chase')) { who = z; break; }
      if (!who && !wild) for (const a of world.animals) if (a.state !== 'dead' && Math.abs(a.x - l.x) < 3 && hits(l, a, false)) { who = a; break; }
      if (!who) for (const v of world.vehicles) if (Math.abs(v.speed) > 0.6 && Math.hypot(v.x - l.x, v.z - l.z) < (TRAPS[l.it.item].wire ? 2 : 1.5) && Math.abs(v.y - l.y) < 1) { who = v; if (l.it.item === 'landmine') for (const i of [1, 2, 3, 4]) if (v.att[`wheel${i}`] && world.rng.chance(CLASS.mine[VEHICLES[v.type].cls])) v.att[`wheel${i}`].flat = true; break; }
      if (!who && l.it.item === 'landmine') for (const t of world.trains ?? []) if (Math.abs(t.v) > 1 && Math.abs(t.x - l.x) < 40 && Math.abs(t.z - l.z) < 40) { const [x, z] = railFront(world, t); if (Math.hypot(x - l.x, z - l.z) < 1.8) { who = { att: 1, wear: 1 }; break; } }
      if (who) spring(world, l, who.att && who.wear ? null : who);
    }
  }
  if ((world.findIn = (world.findIn ?? 0) - dt) > 0) return; world.findIn = 0.12;
  for (const p of world.players.values()) if (p.alive && p.gear.carry?.item === 'minefinder' && p.vehicle === null) { let best = 0; for (const l of T) { if (l.it.item === 'cantrap') continue; const dx = l.x - p.x, dz = l.z - p.z, d = Math.hypot(dx, dz); if (d > TRAP.scan) continue; const face = -(Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz) / (d || 1); best = Math.max(best, (1 - d / TRAP.scan) * (d < 1 ? 1 : 0.4 + 0.6 * Math.max(0, face))); } if ((p.beepIn = (p.beepIn ?? 0) - 0.12) <= 0 && best > 0.03) { p.beepIn = 1.3 * (1 - best) ** 1.6 + 0.05; world.emit({ type: 'beep', player: p.id, k: best }); } }
}
