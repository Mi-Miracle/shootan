import { BREAK, MENDING } from './config.js';
import { eyeOf } from './household.js';
import { unseat } from './damage.js';
import { SIZE } from './rooms.js';
import { aimAt, boxTitle, STORES } from './boxes.js';
import { cargoCount, hasTool } from './survival.js';
import { kin } from './guard.js';
import { within } from './base.js';
import { nearItems } from './combine.js';
import { deft } from './sundries.js';
import { ease, grow } from './skills.js';

/*
 * Меблі у власному домі: побиті (ruin), перекинуті (fallen) й розтрощені (номер у world.broken) гравець лагодить, і вони служать далі: у шафу кладуть речі, на ліжку сплять.
 * world.mended: номер крихкої речі → скільки разів її лагодили. Полагоджена побита річ має o.fixed, а її o.ruin знято; розтрощену просто прибрано з world.broken.
 * Непотрібне розбирають на матеріали (startStrip): річ лежить у world.broken, а world.mended має 0, тож складати її заново вже нема з чого.
 */
const NAMES = { bed: 'ліжко', cot: 'розкладачка', medbed: 'лікарняне ліжко', crib: 'дитяче ліжечко', wardrobe: 'шафа', sideboard: 'стінка', shelf: 'стелаж', sofa: 'диван', armchair: 'крісло', table: 'стіл', chair: 'стілець', bench: 'лавка', desk: 'письмовий стіл', cabinet: 'шафка', nightstand: 'тумба', kitchen: 'кухонна тумба', stove: 'плита', fridge: 'холодильник',
  sink: 'раковина', bath: 'ванна', toilet: 'унітаз', washer: 'пральна машина', tv: 'телевізор', piano: 'піаніно', locker: 'металева шафа', safe: 'сейф', gurney: 'каталка', console: 'пульт', workbench: 'верстак', counter: 'прилавок', chest: 'скриня', lamp: 'лампа', barstand: 'барна стійка', surgery: 'операційний стіл' };
export const FURNITURE = Object.keys(NAMES);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Що з меблями не так: 'broken' розтрощені, 'ruin' побиті, 'fallen' перекинуті, null: цілі або це не меблі. */
export const harm = (world, o) => (!o || !NAMES[o.kind] ? null : world.broken.has(o.id) ? (world.mended.get(o.id) === 0 ? null : 'broken') : o.ruin ? 'ruin' : o.fallen ? 'fallen' : null);
/** Скільки чого піде: за матеріалом і об'ємом речі. Підняти перекинуте можна голіруч. */
export function mendCost(world, o) {
  const h = harm(world, o); if (!h || h === 'fallen') return { need: {}, tool: null, time: MENDING.lift }; const { mat, vol } = BREAK[o.kind], M = MENDING[mat] ?? MENDING.wood, n = clamp(Math.ceil(vol / M.per), 1, M.most) + (h === 'broken' ? 1 : 0);
  return { need: Object.fromEntries(Object.entries(M.need).map(([i, k]) => [i, k * n])), tool: 'hammer', time: MENDING.time + n * MENDING.each };
}
/** Свої меблі, які можна лагодити, поруч із гравцем. Список на дім рахуємо раз на секунду. */
function owned(world, p) {
  const h = world.homes.find((q) => kin(q, p) && within(q, p.x, p.y, p.z, 0.4)); if (!h) return []; const C = world.furnished, n = Math.floor(world.ticks ?? 0); if (C && C.h === h.id && C.n === n && C.at === world.map.buildings.length) return C.list;
  const list = [], add = (q) => { const o = q.brk !== undefined && world.map.breakables[q.brk]; if (o && NAMES[o.kind] && within(h, o.x, o.y, o.z, 0.1)) list.push(o); };
  for (const b of world.map.buildings) if (b.inside && h.rects.some((r) => r.minX < b.inside.maxX && r.maxX > b.inside.minX && r.minZ < b.inside.maxZ && r.maxZ > b.inside.minZ)) b.props.forEach(add); for (const q of world.map.props) if (Math.abs(q.x - h.x) < 40 && Math.abs(q.z - h.z) < 40) add(q);
  world.furnished = { h: h.id, n, at: world.map.buildings.length, list }; return list;
}
export const mendable = (world, p, o) => !!harm(world, o) && owned(world, p).includes(o);
/** Меблі, на які дивиться гравець: у цілу чи побиту річ досить влучити поглядом будь-де, від розтрощеної лишилося місце на підлозі. */
function furnitureAt(world, p, eye, dx, dy, dz, fits, cone = 0.8) {
  let best = null, bk = cone; for (const o of owned(world, p)) {
    if (Math.abs(o.x - p.x) > 2.8 || Math.abs(o.z - p.z) > 2.8 || Math.abs(o.y - p.y) > 1.6 || !fits(o)) continue;
    const [X, Y, Z] = o.cols.length && !world.broken.has(o.id) ? aimAt(o, p.x, eye, p.z, dx, dy, dz) : [o.x, o.y + 0.35, o.z], x = X - p.x, y = Y - eye, z = Z - p.z, l = Math.hypot(x, y, z) || 1, k = (x * dx + y * dy + z * dz) / l; if (l < MENDING.reach && k > bk) { bk = k; best = o; }
  } return best;
}
export const mendAt = (world, p, ...look) => furnitureAt(world, p, ...look, (o) => harm(world, o));
/** Чому зараз не полагодити, або null. */
function trouble(world, p, o) {
  const C = mendCost(world, o), near = nearItems(world, p); if (C.tool && !hasTool(p, C.tool, near)) return 'Потрібен молоток'; if (Object.entries(C.need).some(([i, n]) => cargoCount(p, i, near) < n)) return `Бракує матеріалів: ${costLine(world, p, o)}`;
  if (harm(world, o) === 'broken') { const L = Math.min(0.7, Math.sqrt(BREAK[o.kind].vol) + 0.25), hit = (q) => Math.hypot(q.x - o.x, q.z - o.z) < L && Math.abs(q.y - o.y) < 1.6; if (hit(p)) return 'Відступи: ти стоїш на цьому місці'; if ([...world.players.values(), ...world.zombies.filter((z) => z.state !== 'dead'), ...world.forts].some((q) => q !== p && hit(q))) return 'Місце зайняте'; }
  return null;
}
const MAT = { cloth: 'тканина', wire: 'дріт', circuit: 'плата', spring: 'пружини', board: 'дошки', nails: 'цвяхи', scrap: 'металобрухт', glue: 'клей', tape: 'ізострічка' };
export const costLine = (world, p, o) => { const near = nearItems(world, p); return Object.entries(mendCost(world, o).need).map(([i, n]) => `${MAT[i]} ${Math.min(n, cargoCount(p, i, near))}/${n}`).join(', '); };
/** Що показати під прицілом: [дія, чого треба]. */
export function mendWord(world, p, o) {
  if (harm(world, o) === 'fallen') return [`Поставити на місце: ${NAMES[o.kind]}`, '']; const near = nearItems(world, p); return [`${harm(world, o) === 'broken' ? 'Скласти заново' : 'Полагодити'}: ${NAMES[o.kind]}`, `${costLine(world, p, o)}${hasTool(p, 'hammer', near) ? '' : ', потрібен молоток'}`];
}
export function startMend(world, p, o) {
  if (p.action || p.vehicle !== null || !mendable(world, p, o) || Math.hypot(o.x - p.x, o.z - p.z) > MENDING.reach + 0.6) return; const no = trouble(world, p, o); if (no) return world.say(p, no); const C = mendCost(world, o);
  world.hold(p, null); p.action = { type: 'mend', id: o.id, t: 0, dur: C.time * deft(p, 'craft') * ease(p, 'repair', 'wrench'), label: harm(world, o) === 'fallen' ? 'Ставлю на місце' : `Лагоджу: ${NAMES[o.kind]}` }; if (C.tool) world.noise(p.x, p.z, MENDING.noise, p);
}
export function finishMend(world, p, id) {
  const o = world.map.breakables[id]; if (!mendable(world, p, o)) return; const no = trouble(world, p, o); if (no) return world.say(p, no); const C = mendCost(world, o); for (const [i, n] of Object.entries(C.need)) world.spend(p, i, n); world.tidy(p); restore(world, o); if (C.tool) grow(world, p, 'repair', MENDING.xp); world.emit({ type: 'fort', kind: 'mend', x: o.x, y: o.y + 0.4, z: o.z });
}
/** Річ знову ціла. Розтрощене сховище порожнє: усе, що в ньому було, висипалось. */
export function restore(world, o) {
  const was = world.broken.has(o.id); world.mended.set(o.id, (world.mended.get(o.id) ?? 0) + 1); world.broken.delete(o.id); world.brokenHp.delete(o.id); settleMend(world, o);
  if (STORES[o.kind]) { const b = world.boxes.get(o.id); if (b) b.name = boxTitle(o); else if (was) world.boxes.set(o.id, { uid: world.newId(), box: o.id, kind: o.kind, name: boxTitle(o), pockets: STORES[o.kind].grid, cargo: [], att: o.kind === 'fridge' ? { battery: null } : {}, x: o.x, y: o.y, z: o.z, t: world.time, mine: true }); }
}
/** Ставить річ так, як каже стан світу: побита нижча за цілу, розтрощеної немає зовсім. */
export function settleMend(world, o) {
  const on = world.mended.has(o.id); if (!on && o.born === undefined) return; const born = (o.born ??= { ruin: !!o.ruin, fallen: !!o.fallen, top: o.cols.map((c) => c.maxY) }); o.fixed = on; o.ruin = born.ruin && !on; o.fallen = born.fallen && !on;
  o.cols.forEach((c, i) => { c.gone = world.broken.has(o.id); if (!c.cyl) c.maxY = on && born.ruin ? Math.max(born.top[i], c.minY + (SIZE[o.kind]?.[1] ?? 0)) : born.top[i]; });
}
export function settleMends(world, list = null) { if (list) for (const o of list) settleMend(world, o); else for (const o of [...world.mended.keys()].map((id) => world.map.breakables[id])) if (o) settleMend(world, o); }

// ---------- розібрати непотрібне ----------
/** Що дадуть розібрані меблі: ціле більше, побите менше, техніка ще й начинку. Завжди менше, ніж пішло б на ремонт. */
export function stripYield(o) {
  const { mat, vol } = BREAK[o.kind], metal = mat !== 'wood', M = MENDING[mat] ?? MENDING.wood, n = clamp(Math.ceil(vol / M.per), 1, M.most), k = o.ruin ? 0.5 : 0.75, out = { [metal ? 'scrap' : 'board']: Math.max(1, Math.round(n * k)) }; if (!metal) out.nails = n * (o.ruin ? 1 : 2);
  for (const [i, c] of Object.entries(MENDING.parts[o.kind] ?? {})) { const c2 = o.ruin ? Math.floor(c / 2) : c; if (c2) out[i] = (out[i] ?? 0) + c2; } return out;
}
const strippable = (world, p, o) => !!o && !!NAMES[o.kind] && !world.broken.has(o.id) && owned(world, p).includes(o), stripTool = (world, p) => { const near = nearItems(world, p); return MENDING.tools.some((i) => hasTool(p, i, near)); };
/** Меблі перед очима, які можна розібрати. */
export function stripAt(world, p) {
  if (!world.homes.length || p.vehicle !== null) return null; const c = Math.cos(p.pitch); return furnitureAt(world, p, p.y + eyeOf(p), -Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c, (o) => !world.broken.has(o.id), 0.93);
}
export const stripWord = (world, p, o) => `розібрати: ${NAMES[o.kind]} (${Object.entries(stripYield(o)).map(([i, n]) => `${MAT[i]} ${n}`).join(', ')})${stripTool(world, p) ? '' : ', потрібен молоток, ломик або сокира'}`;
export function startStrip(world, p, o) {
  if (p.action || p.vehicle !== null || !strippable(world, p, o) || Math.hypot(o.x - p.x, o.z - p.z) > MENDING.reach + 0.6) return; if (!stripTool(world, p)) return world.say(p, 'Потрібен молоток, ломик або сокира');
  if (p.sit?.id === o.id) return world.say(p, 'Спершу встань'); world.hold(p, null); p.action = { type: 'strip', id: o.id, t: 0, dur: (MENDING.time + Object.values(stripYield(o))[0]) * deft(p, 'craft') * ease(p, 'repair', 'wrench'), label: `Розбираю: ${NAMES[o.kind]}` }; world.noise(p.x, p.z, MENDING.noise, p);
}
export function finishStrip(world, p, id) {
  const o = world.map.breakables[id]; if (!strippable(world, p, o)) return; const out = stripYield(o); world.broken.add(id); world.brokenHp.delete(id); world.mended.set(id, 0); for (const c of o.cols) c.gone = true;
  if (STORES[o.kind]) world.spill(id); unseat(world, o); for (const [i, n] of Object.entries(out)) world.giveOrDrop(p, world.make(i, n)); grow(world, p, 'repair', MENDING.xp); world.emit({ type: 'fort', kind: 'strip', x: o.x, y: o.y + 0.4, z: o.z, raze: true });
}
/** Чит: усе в цьому домі ціле. */
export function mendAll(world, p) { const l = owned(world, p).filter((o) => harm(world, o)); for (const o of l) restore(world, o); return l.length; }
