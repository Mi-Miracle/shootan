import { ITEMS } from './items.js';
import { can, ease } from './skills.js';
import { deft } from './sundries.js';

/*
 * Столи для майстрування. Їх роблять, носять у руках, ставлять на землю чи везуть авто, усередині є шухляди. Рецепт із bench робиться лише біля такого стола,
 * а решта рецептів цього розділу біля нього йдуть удвічі швидше. Верстаки, кухні й операційні столи, що стоять у будинках, теж годяться.
 */
export const BENCHES = {
  work: { name: 'верстак', cats: ['tool', 'mat', 'melee', 'car', 'fire', 'strip'] }, cook: { name: 'кухонний стіл', cats: ['food', 'garden'] }, med: { name: 'аптекарський стіл', cats: ['med'] },
  gun: { name: 'стіл зброяра', cats: ['gun', 'ammo', 'care'] }, sew: { name: 'швацький стіл', cats: ['wear', 'gear'] },
};
const FIXED = { workbench: 'work', kitchen: 'cook', surgery: 'med', labtable: 'med' };
export const BENCH = { reach: 2.6, speed: 0.5 };
/** Які столи під рукою: ['work', 'cook'…]. */
export function benchesAt(world, p) {
  if (p.room) return p.room.up || p.room.lie ? [] : Object.keys(BENCHES).sort(); if (p.vehicle !== null) return []; const S = new Set(); for (const l of world.nearbyLoot(p)) { const b = ITEMS[l.it.item].bench; if (b) S.add(b); }
  for (const c of world.map.col.near(p.x, p.z, BENCH.reach)) { const o = c.brk !== undefined && !c.gone && world.map.breakables[c.brk], b = o && !o.ruin && FIXED[o.kind]; if (b && Math.abs(o.y - p.y) < 1.5) S.add(b); } return [...S].sort();
}
/** Скільки секунд робитиметься. */
export const craftTime = (p, R) => R.time * (can(p, 'anywhere') || p.benches?.some((b) => BENCHES[b].cats.includes(R.cat)) ? BENCH.speed : 1) * deft(p, 'craft') * ease(p, 'repair', 'craft');
