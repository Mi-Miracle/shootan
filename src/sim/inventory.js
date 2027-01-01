import { ITEMS } from './items.js';
import { HANDS } from './config.js';
import { VEHICLES } from './vehicles.js';

/*
 * Предмет: { uid, item, count, ammo?, att?: {слот: предмет}, cargo?: [предмети з cx, cy, cr] }.
 * Гравець має gear: {слот: предмет}. Автомобіль теж має uid, att і cargo, тож працює як сховище.
 */
export const cargoSize = (o) => o.pockets ?? (o.type ? VEHICLES[o.type].cargo : ITEMS[o.item].cargo) ?? null; // pockets: кишені на тілі
export const maxStack = (it) => ITEMS[it.item].stack ?? 1;
export const sizeOf = (it, r = it.cr) => { const [w, h] = ITEMS[it.item].size; return r ? [h, w] : [w, h]; };

/** Комірки: кожна річ займає одну, хоч яка завбільшки. */
export const cellular = (o) => !!(o.item && ITEMS[o.item].cells);
/** Скільки місця річ займає саме в цьому сховищі. */
export const sizeIn = (o, it, r = it.cr) => (cellular(o) ? [1, 1] : sizeOf(it, r));

/* Кишені: одяг ховає речі не в одну сітку, а в кілька малих. Координати спільні, та річ мусить уміститися в одну кишеню. */
const WIDE = [[], [1], [2], [3], [2, 2], [3, 2], [3, 3], [2, 3, 2], [3, 2, 3], [3, 3, 3]], HIGH = [[], [1], [2], [2, 1], [2, 2]], POCKETS = {};
const cuts = (l) => l.reduce((o, n) => [...o, [o.length ? o.at(-1)[0] + o.at(-1)[1] : 0, n]], []);
/** Кишені речі: [[x, y, ширина, висота]]; null: одна суцільна сітка (рюкзак, багажник, скриня). */
export const pocketsOf = (o) => { const d = o.item && ITEMS[o.item]; if (d?.kind !== 'wear' || !d.cargo || !['under', 'body', 'legs'].includes(d.slots[0])) return null; return (POCKETS[o.item] ??= cuts(HIGH[d.cargo[1]]).flatMap(([y, h]) => cuts(WIDE[d.cargo[0]]).map(([x, w]) => [x, y, w, h]))); };

/** Що дає вдягнене: 'holster' кобуру, 'knife' піхви, 'loop' петлю під будь-яку холодну зброю. */
const gives = (p, what) => Object.entries(p.gear).some(([s, g]) => g && s !== 'carry' && ITEMS[g.item].kind === 'wear' && (ITEMS[g.item].gives === what || Object.values(g.att ?? {}).some((a) => a && ITEMS[a.item].gives === what)));
/** Чи є на тілі місце для речі. Пістолет носять лише в кобурі, ніж у піхвах або петлі. Без it: чи є таке місце взагалі. */
export const wearable = (p, slot, it = null) => (slot === 'holster' ? gives(p, 'holster') : slot === 'melee' ? gives(p, 'loop') || (gives(p, 'knife') && (!it || ITEMS[it.item].grip === 'knife')) : true);
export const lackWord = (slot, it) => (slot === 'holster' ? 'Потрібна кобура: причепи її на ремінь, штани або жилет' : ITEMS[it.item].grip === 'knife' ? 'Потрібні піхви: причепи їх на ремінь, берці або жилет' : 'Потрібна петля для інструменту: причепи її там, де піхви');

export function makeItem(uid, item, count = 1, extra = {}) {
  const d = ITEMS[item], it = { uid, item, count };
  if (d.mag || d.cap) it.ammo = 0; if (d.vol) it.water = 0;
  if (Array.isArray(d.att)) it.att = {};
  if (d.cargo) it.cargo = [];
  return Object.assign(it, extra);
}

/** Чи бере це сховище такі речі: у підсумок для магазинів яблуко не покладеш. */
export const accepts = (owner, it) => { const o = owner.only ?? (owner.item && ITEMS[owner.item].only); return !o || o.includes(ITEMS[it.item].kind) || o.includes(it.item) || (!!ITEMS[it.item].fish && o.includes('fish')); };
/** Річ із чимось усередині: у сумку її вже не покладеш. */
export const loaded = (it) => (!!it.cargo?.length && !ITEMS[it.item].shield) || /* закритий контейнер із знахідками лягає в сумку повним */ !!it.soup || (ITEMS[it.item].kind === 'cookware' && it.water > 0) || (ITEMS[it.item].kind === 'wear' && Object.values(it.att ?? {}).some(Boolean));

export function canPlace(owner, it, x, y, r) {
  const size = cargoSize(owner); if (!size || !accepts(owner, it)) return false;
  const [w, h] = sizeIn(owner, it, r), pockets = pocketsOf(owner);
  if (x < 0 || y < 0 || x + w > size[0] || y + h > size[1]) return false;
  if (pockets && !pockets.some(([a, b, c, d]) => x >= a && y >= b && x + w <= a + c && y + h <= b + d)) return false;
  return owner.cargo.every((o) => { if (o === it) return true; const [ow, oh] = sizeIn(owner, o); return x >= o.cx + ow || o.cx >= x + w || y >= o.cy + oh || o.cy >= y + h; });
}

export function findSpace(owner, it) {
  const size = cargoSize(owner); if (!size || !accepts(owner, it)) return null;
  const [w, h] = sizeIn(owner, it, 0);
  for (const r of w === h ? [0] : [0, 1]) for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) if (canPlace(owner, it, x, y, r)) return { x, y, r };
  return null;
}

export function putInCargo(owner, it, x, y, r) { it.cx = x; it.cy = y; it.cr = r ? 1 : 0; owner.cargo.push(it); }

/** Контейнери знахідок, що лежать у сумках. */
const cased = (worn, pouch) => [...worn, ...pouch].flatMap((g) => g.cargo ?? []).filter((a) => a.cargo && ITEMS[a.item].shield);
/** Кишені й сумки гравця. Підсумки з призначенням ідуть першими: магазин сам лягає у свій. */
export const containersOf = (p) => { const worn = ['under', 'body', 'legs', 'vest', 'back', 'waist'].map((s) => p.gear[s]).filter(Boolean), pouch = worn.flatMap((g) => Object.values(g.att ?? {})).filter((a) => a?.cargo && ITEMS[a.item].kind === 'module'); const live = (a) => ITEMS[a.item].att === 'activator'; return [...pouch.filter((a) => ITEMS[a.item].only && !live(a)), ...cased(worn, pouch), ...worn.filter((g) => g.cargo), ...pouch.filter((a) => !ITEMS[a.item].only), ...pouch.filter(live)]; };

/** Велика річ займає обидві руки й заважає бігти. */
export const bulky = (it) => { const d = ITEMS[it.item]; return d.kind !== 'weapon' && (!!d.slots?.includes('carry') || d.size[0] * d.size[1] >= HANDS.heavy || (loaded(it) && d.kind !== 'cookware')); };
/** Річ, що просто лежить у руках (зброя, взята до бою, не рахується). */
export const burden = (p) => (p.gear.carry && p.gear.carry.uid !== p.held ? p.gear.carry : null);

export function* inside(it) {
  yield it;
  for (const a of Object.values(it.att ?? {})) if (a) yield* inside(a);
  for (const c of it.cargo ?? []) yield* inside(c);
}
export function* allItems(p) { for (const g of Object.values(p.gear)) if (g) yield* inside(g); }

/** Запальничка йде замість сірників: скільки разів ще підпалить. */
export const sparks = (it) => (ITEMS[it.item].sparks ? it.left ?? ITEMS[it.item].sparks : 0);
/** Скільки штук item дає ця річ. */
export const worth = (it, item) => (it.item === item ? it.count : item === 'matches' ? sparks(it) : 0);
export const countItem = (p, item) => { let n = 0; for (const it of allItems(p)) n += worth(it, item); return n; };
/** Усе в багажнику машини разом із тим, що лежить у скринях і сумках: [список, річ]. lists: вміст багажника, скринь, шаф. */
export function* trunkItems(lists) { for (const l of lists) for (const it of [...l]) { yield [l, it]; if (it.cargo) yield* trunkItems([it.cargo]); } }
/** Скільки в багажнику речей, що пасують (ok(річ)). */
export const trunkCount = (lists, ok) => { let n = 0; for (const [, it] of trunkItems(lists)) if (ok(it)) n += it.count; return n; };
/** Бере з багажника до n штук і каже, скільки взято. Так заряджається зброя самої машини. */
export function trunkTake(lists, ok, n) { let got = 0; for (const [l, it] of trunkItems(lists)) { if (got >= n) break; if (!ok(it)) continue; const k = Math.min(it.count, n - got); it.count -= k; got += k; if (!it.count) l.splice(l.indexOf(it), 1); } return got; }
export const hasItem = (p, uid) => { for (const it of allItems(p)) if (it.uid === uid) return it; return null; };

/** Забирає до n штук: спершу з рук, потім із сумок. Повертає, скільки забрали. */
/** ok: котра саме з однакових речей годиться. */
export function takeItem(p, item, n, ok = () => true) {
  let got = 0; const c = p.gear.carry;
  if (c?.item === item && ok(c)) { got = Math.min(n, c.count); c.count -= got; if (!c.count) p.gear.carry = null; }
  for (const c of containersOf(p)) for (const it of [...c.cargo].reverse()) {
    if (it.item !== item || got >= n || !ok(it)) continue;
    const k = Math.min(n - got, it.count); it.count -= k; got += k;
    if (!it.count) c.cargo.splice(c.cargo.indexOf(it), 1);
  }
  for (const s of ['shoulder', 'shoulder2', 'holster', 'melee']) if (got < n && p.gear[s]?.item === item) { got++; p.gear[s] = null; } // зброя, що йде на переробку
  if (item === 'matches') for (const it of allItems(p)) if (got < n && sparks(it)) { const k = Math.min(n - got, sparks(it)); it.left = sparks(it) - k; got += k; }
  return got;
}

/** Доливає стак у такі самі стаки. Змінює it.count. */
export function mergeInto(p, it) {
  const max = maxStack(it); if (max < 2) return;
  for (const o of [...containersOf(p).flatMap((c) => c.cargo), ...(p.gear.carry ? [p.gear.carry] : [])]) if (o !== it && o.item === it.item && o.count < max && it.count > 0) { const k = Math.min(it.count, max - o.count); if (it.by !== undefined) o.by = Math.min(o.by ?? Infinity, it.by); o.count += k; it.count -= k; }
}

/** Шукає предмет у дереві: { it, where }. */
export function search(root, uid, where) {
  if (root.uid === uid) return { it: root, where };
  for (const [slot, a] of Object.entries(root.att ?? {})) if (a) { const r = search(a, uid, { kind: 'att', owner: root, slot }); if (r) return r; }
  for (const c of root.cargo ?? []) { const r = search(c, uid, { kind: 'cargo', owner: root }); if (r) return r; }
  return null;
}
