import { ITEMS } from '../sim/items.js';
import { allItems } from '../sim/inventory.js';
import { RECIPES, isTool } from '../sim/survival.js';
import { jugOf } from '../sim/garden.js';
import { clamp01, smooth, track } from './motions.js';

/*
 * Справи порожніми руками: що роблять кисті, поки йде дія. Поза: { p: місце кисті, arm: куди лікоть, palm: куди долоня, curl: згин пальців }.
 * q: 1 права, -1 ліва; t: секунди від початку; f: частка зробленого.
 */
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), WORK = (q) => ({ p: [q * 0.085, -0.17, -0.42], arm: [q * 0.5, -0.55, 0.66], palm: [-q * 0.85, -0.45, 0.2], curl: 0.7 });
const AWAY = (q) => ({ p: [q * 0.24, -0.42, -0.36], arm: [q * 0.2, -0.6, 0.7], palm: [-q, 0, 0], curl: 0.4 });
/** Дотягнутися, взяти, забрати до себе; руки працюють по черзі. rise: наскільки вище чи нижче тягнутися. */
const reach = (rise, sec, close = 0.95) => (q, t) => {
  const c = (((t / sec + (q > 0 ? 0 : 0.5)) % 1) + 1) % 1, k = track(c, [[0, 0], [0.36, 1], [0.52, 1], [0.86, 0], [1, 0]]), held = c > 0.44 && c < 0.86;
  return { p: mix([q * 0.15, -0.23, -0.36], [q * 0.05, -0.13 + rise, -0.6], k), arm: mix([q * 0.45, -0.6, 0.66], [q * 0.32, -0.45 - rise, 0.82], k), palm: mix([-q * 0.8, 0.5, 0.2], [-q * 0.75, rise > 0 ? 0.2 : -0.62, 0], k), curl: held ? close : 0.3 };
};
export const CHORES = {
  twist: (q, t) => { if (q < 0) return { p: [-0.13, -0.24, -0.42], arm: [-0.5, -0.6, 0.6], palm: [0.6, -0.7, 0], curl: 0.5 }; const c = (t / 0.62) % 1, k = track(c, [[0, 0], [0.6, 1], [1, 0]]), a = -0.9 + k * 1.8; return { p: [0.03 + Math.sin(a) * 0.012, -0.12, -0.56], arm: [0.32 + a * 0.16, -0.3, 0.88], palm: [-0.35 - a * 0.3, -0.9, a * 0.35], curl: c < 0.62 ? 0.72 : 0.42 }; },
  craft: (q, t) => { const w = WORK(q), a = t * 6.2 + (q > 0 ? 0 : 2.2), big = q > 0 ? 1 : 0.35; w.p[0] += Math.cos(a) * 0.016 * big; w.p[1] += Math.sin(a) * 0.02 * big; w.p[2] += Math.sin(t * 1.9) * 0.02; w.palm[1] += Math.sin(a) * 0.45 * big; return w; },
  wrench: (q, t) => { const w = WORK(q), k = Math.sin(t * 5) * 0.5 + 0.5; if (q > 0) { w.p = [0.06 + k * 0.05, -0.1 - k * 0.07, -0.47]; w.palm = [-0.5, -0.8 + k * 0.7, -0.2]; w.curl = 0.95; } else { w.p = [-0.09, -0.14, -0.49]; w.curl = 0.7; } return w; },
  pick: reach(-0.03, 1.1), high: reach(0.17, 1.25), place: reach(-0.05, 0.95, 0.45),
  sow: (q, t) => { if (q < 0) return { p: [-0.1, -0.17, -0.38], arm: [-0.55, -0.45, 0.7], palm: [0.25, 0.95, 0.1], curl: 0.45 }; const c = (t / 0.95) % 1, k = track(c, [[0, 0], [0.42, 1], [0.68, 1], [1, 0]]); return { p: mix([-0.02, -0.11, -0.39], [0.05, -0.15, -0.58], k), arm: [0.4, -0.5, 0.76], palm: [-0.35, -0.92, 0.1], curl: c > 0.5 && c < 0.72 ? 0.3 : 0.7 }; },
  open: (q, t, f) => { const k = smooth(clamp01(f * 1.5 - 0.45)), pull = Math.sin(t * 15) * 0.006 * (1 - k); return { p: mix([q * 0.07, -0.15, -0.55 + pull], [q * 0.27, -0.13, -0.48], k), arm: [q * 0.4, -0.5, 0.76], palm: [-q * 0.6, -0.5 + k * 0.4, -0.35], curl: 0.7 }; },
  // плавання: руки вперед, розгортають воду в боки, збираються під грудьми; на місці лише підгрібають
  swim: (q, t) => { const c = (t / 1.25) % 1, k = (l) => track(c, l); return { p: [q * k([[0, 0.05], [0.18, 0.06], [0.5, 0.4], [0.72, 0.11], [1, 0.05]]), k([[0, -0.1], [0.18, -0.09], [0.5, -0.17], [0.72, -0.27], [1, -0.1]]), k([[0, -0.6], [0.18, -0.64], [0.5, -0.4], [0.72, -0.3], [1, -0.6]])], arm: mix([q * 0.3, -0.35, 0.88], [q * 0.35, -0.75, 0.55], k([[0, 0], [0.5, 0.3], [0.72, 1], [1, 0]])), palm: mix([-q * 0.2, -0.95, 0], [q * 0.65, -0.35, 0.65], k([[0, 0], [0.12, 0], [0.24, 1], [0.6, 1], [0.8, 0], [1, 0]])), curl: 0.12 }; },
  tread: (q, t) => { const a = Math.sin(t * 2.4); return { p: [q * (0.25 + a * 0.07), -0.24 + Math.cos(t * 4.8) * 0.012, -0.42], arm: [q * 0.35, -0.5, 0.78], palm: [q * a * 0.4, -0.9, 0.1], curl: 0.15 }; },
  // жести: права рука показує, ліва висить поза кадром
  wave: (q, t) => (q < 0 ? AWAY(q) : { p: [0.2 + Math.sin(t * 9) * 0.05, 0.05, -0.46], arm: [0.3 - Math.sin(t * 9) * 0.25, -0.85, 0.4], palm: [0, 0.1, -1], curl: 0.05 }),
  point: (q, t) => (q < 0 ? AWAY(q) : { p: [0.1, -0.05, -0.6], arm: [0.2, -0.3, 0.93], palm: [-0.4, -0.9, 0], curl: 0.55 }),
  come: (q, t) => { if (q < 0) return AWAY(q); const k = Math.sin(t * 6) * 0.5 + 0.5; return { p: [0.12, -0.04 + k * 0.05, -0.55 + k * 0.12], arm: [0.25, -0.7 - k * 0.2, 0.6], palm: [-0.2, 0.5, 0.85], curl: 0.1 + k * 0.6 }; },
  halt: (q) => (q < 0 ? AWAY(q) : { p: [0.08, 0, -0.55], arm: [0.25, -0.75, 0.6], palm: [0, 0.15, -1], curl: 0 }),
  clap: (q, t) => { const k = Math.abs(Math.sin(t * 8)); return { p: [q * (0.02 + k * 0.1), -0.13, -0.45], arm: [q * 0.6, -0.55, 0.6], palm: [-q, 0.1, 0], curl: 0.1 }; },
  salute: (q) => (q < 0 ? AWAY(q) : { p: [0.19, 0.09, -0.3], arm: [0.85, -0.5, 0.15], palm: [-0.2, -0.9, -0.35], curl: 0.08 }),
  hands: (q, t) => ({ p: [q * 0.27, 0.08 + Math.sin(t * 2 + q) * 0.006, -0.46], arm: [q * 0.25, -0.95, 0.2], palm: [0, 0.05, -1], curl: 0.08 }),
  dance: (q, t) => ({ p: [q * 0.2, -0.1 + Math.sin(t * 7 + (q > 0 ? 0 : Math.PI)) * 0.08, -0.45], arm: [q * 0.4, -0.75, 0.5], palm: [-q, 0, 0.1], curl: 0.8 }),
};
/** Жест, який видно у власних руках. */
export const gestOf = (me) => (me.emote && CHORES[me.emote.k] ? me.emote.k : null);
/** Яка справа йде: назва з CHORES, 'skin' (ніж у руці), 'dig' (лопата), 'pour' (ллє з посудини) або null. */
export function choreOf(a) {
  if (!a) return null; if (a.type === 'memo') return 'high'; if (a.type === 'yard') return a.what === 'honey' ? 'high' : 'pick'; if (a.type === 'tend') return { water: 'pour', reap: 'pick' }[a.do] ?? 'sow'; if (a.type === 'forage') return a.high ? 'high' : 'pick'; if (a.type === 'open') return a.pick ? 'craft' : a.dur > 0.4 ? 'open' : null; if (a.type === 'dig' || (a.type === 'craft' && RECIPES[a.id]?.tool === 'dig')) return 'dig'; return { fluid: 'pour', cap: 'twist', cells: 'wrench', paint: 'wrench', craft: 'craft', skin: 'skin', build: 'place', raise: 'place', wrench: 'wrench', mend: 'wrench', strip: 'wrench', wheel: 'wrench', study: 'craft', tube: 'place' }[a.type] ?? null;
}
/** Що при цьому видно в руці: ніж, пляшка або нічого. */
export function choreItem(me, chore) { return chore === 'skin' ? [me.gear.carry, ...allItems(me)].filter((i) => i && ITEMS[i.item].grip === 'knife' && isTool('knife', i))[0] ?? null : chore === 'dig' ? [me.gear.carry, ...allItems(me)].filter((i) => i && isTool('dig', i)).sort((a, b) => (b.item === 'shovel') - (a.item === 'shovel'))[0] ?? null : chore === 'pour' ? (me.action?.type === 'fluid' ? [me.gear.carry, ...allItems(me)].find((i) => i?.uid === me.action.uid) ?? { item: me.action.item, uid: me.action.uid } : jugOf(me)) : null; }
