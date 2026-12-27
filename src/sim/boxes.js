import { BOXES, LOOT, TAP } from './config.js';
import { hash2, makeRng } from './rng.js';
import { ITEMS, rollLoot } from './items.js';
import { dropHob } from './household.js';
import { findSpace, putInCargo } from './inventory.js';

/*
 * Сховища: меблі, скрині, діжки, контейнери. Це крихкі речі з map.breakables, чий вид є у STORES. Уміст з'являється, коли їх уперше відчинили:
 * world.boxes: номер крихкої речі → { uid, box, kind, name, pockets, cargo, att, x, y, z, t, mine }. mine: гравець щось поклав, тож уміст більше не оновлюється.
 * grid: клітинки; own: свої таблиці луту, решта з тих, що навколо (будинок, казарма…); n: скільки речей; time: секунди на відчинення; mat: звук; tool: чим ламати замок.
 */
const S = (name, grid, own, n, time = 0.6, mat = 'wood', more = {}) => ({ name, grid, own, n, time, mat, ...more });
export const STORES = {
  wardrobe: S('Шафа', [6, 7], ['clothes'], [1, 4]), sideboard: S('Стінка', [8, 5], ['clothes', 'home', 'desk'], [1, 4], 0.8), cabinet: S('Шафка', [5, 6], ['desk'], [1, 3]), nightstand: S('Тумба', [4, 3], ['desk', 'home'], [1, 2], 0.5), desk: S('Стіл із шухлядами', [5, 3], ['desk'], [1, 3], 0.5),
  kitchen: S('Кухонна тумба', [7, 4], ['kitchen'], [1, 4], 0.7), stove: S('Плита', [4, 3], ['kitchen'], [0, 2], 0.5, 'metal'), fridge: S('Холодильник', [5, 7], ['fridge'], [1, 4], 0.6, 'metal'), washer: S('Пральна машина', [4, 4], ['clothes'], [0, 2], 0.6, 'metal'),
  locker: S('Металева шафа', [6, 6], ['clothes'], [1, 3], 0.7, 'metal', { local: 0.7 }), safe: S('Сейф', [4, 5], ['military', 'medical'], [2, 4], 7, 'metal', { tool: 'crowbar', empty: 0.08 }), workbench: S('Верстак', [6, 3], ['garage'], [1, 3], 0.6), counter: S('Прилавок', [6, 4], ['shop'], [1, 3]), console: S('Пульт', [4, 3], ['desk', 'garage'], [0, 2], 0.7, 'metal'),
  crate: S('Дощатий ящик', [6, 5], [], [1, 4], 1.4), barrel: S('Залізна діжка', [4, 5], ['trash', 'garage'], [0, 3], 0.9, 'metal'), bin: S('Смітник', [4, 4], ['trash'], [0, 3], 0.5, 'metal'),
  chest: S('Скриня', [8, 5], ['clothes', 'farm', 'home'], [2, 5], 1), ammobox: S('Армійський ящик', [8, 4], ['military'], [1, 4], 1.2), toolchest: S('Інструментальна шафа', [6, 6], ['garage'], [2, 4], 0.8, 'metal'), drum: S('Пластикова діжка', [5, 5], ['farm', 'trash'], [0, 3], 0.8), dumpster: S('Сміттєвий контейнер', [9, 6], ['trash', 'trash', 'home'], [1, 5], 1, 'metal'), seabox: S('Залізний контейнер', [10, 8], [], [3, 7], 2.2, 'metal', { empty: 0.1 }),
};
/** Де є вода. clean: завжди чиста; решта з іржавих труб, і подекуди вже суха. */
export const TAPS = { sink: 'Кран', kitchen: 'Кран', bath: 'Кран', waterpump: 'Водяна колонка', rainbarrel: 'Бочка з дощівкою' };
/** Що тече з крана: 'clean', 'dirty' або null, коли труби сухі. Для того самого крана завжди однаково. */
export const tapWater = (o) => { if (o.kind === 'waterpump') return 'clean'; if (o.kind === 'rainbarrel') return 'dirty'; const h = hash2(o.id % 65536, Math.floor(o.id / 65536), 41); return h < TAP.dry ? null : h < TAP.dry + TAP.dirty ? 'dirty' : 'clean'; };

/** Які речі тут водяться: за найближчим місцем луту. */
function setting(world, o) {
  let best = 'home', d = 14; for (const s of Object.values(world.map.lootSpots)) { const l = Math.hypot(s.x - o.x, s.z - o.z) + Math.abs(s.y - o.y) * 2; if (l < d) { d = l; best = s.table; } } return best;
}
/** Наповнює сховище або переносну скриню. */
export function fill(world, box, own, n, local, share = 0.35) {
  const r = world.rng; for (let i = 0, k = r.int(...n); i < k; i++) { const table = own.length && !r.chance(share) ? r.pick(own) : local, l = rollLoot(table, r); if (ITEMS[l.item].kind === 'box') continue; const it = world.make(l.item, l.count, l), f = findSpace(box, it); if (f) putInCargo(box, it, f.x, f.y, f.r); }
}
/** Переносна скриня з мапи часом уже з умістом. */
export function stuff(world, it, table) { if (ITEMS[it.item].kind === 'box' && world.rng.chance(BOXES.stuffed)) fill(world, it, [], [1, 4], table); return it; }

export const boxTitle = (o) => (o.ruin ? `${STORES[o.kind].name}, розбита` : STORES[o.kind].name);
/** Відчиняє: новий уміст, якщо сюди ще не заглядали або минуло багато часу. */
export function openStore(world, o) {
  let b = world.boxes.get(o.id); const K = STORES[o.kind]; if (b && o.kind === 'fridge') b.att.battery ??= null; const old = b && !b.mine && world.time - b.t > LOOT.boxHours;
  if (!b) { b = { uid: world.newId(), box: o.id, kind: o.kind, name: boxTitle(o), pockets: K.grid, cargo: [], att: o.kind === 'fridge' ? { battery: null } : {}, x: o.x, y: o.y, z: o.z, t: world.time }; world.boxes.set(o.id, b); } else if (!old) return b;
  b.cargo = []; b.t = world.time; if (!world.rng.chance(o.ruin ? 0.6 : K.empty ?? BOXES.empty)) fill(world, b, K.own, o.ruin ? [1, 2] : K.n, setting(world, o), K.local); return b;
}
/** Розбили: усе, що було всередині, лишається на землі. */
export function spill(world, o) {
  if (!STORES[o.kind]) return; const hob = o.kind === 'stove' && world.fires.find((f) => f.prop === o.id); if (hob) dropHob(world, hob); const b = world.boxes.get(o.id) ?? (world.rng.chance(BOXES.spill) ? openStore(world, o) : null); if (!b) return;
  for (const it of [...b.cargo, b.att.battery].filter(Boolean)) world.placeLoot(it, o.x + world.rng.range(-0.6, 0.6), o.y + 0.4, o.z + world.rng.range(-0.6, 0.6)); world.boxes.delete(o.id);
}
/** Точка на речі, найближча до погляду: щоб довга стінка бралася з будь-якого краю. */
export function aimAt(o, ex, ey, ez, dx, dy, dz) {
  const c = o.cols[0], t = 1.1, x = ex + dx * t, y = ey + dy * t, z = ez + dz * t; if (!c || c.cyl) return [o.x, Math.max(o.y + 0.3, Math.min(o.y + 1.1, y)), o.z];
  const k = (v, a, b) => Math.max(a, Math.min(b, v)); return [k(x, c.minX, c.maxX), k(y, c.minY, c.maxY), k(z, c.minZ, c.maxZ)];
}

// ---------- що стоїть на мапі ----------
/* Габарити моделей: [ширина, висота, глибина] */
export const SIZES = { chest: [0.98, 0.62, 0.56], nightstand: [0.46, 0.56, 0.4], ammobox: [0.98, 0.42, 0.44], toolchest: [0.76, 1.02, 0.46], drum: [0.6, 0.94, 0.6], dumpster: [1.6, 1.3, 1.05], seabox: [2.44, 2.35, 2.2], waterpump: [0.42, 1.25, 0.42], safe: [0.62, 1.1, 0.58] };
/* Під стіною знадвору й у кімнаті: [що, шанс]… */
const HOME = { out: [['drum', 0.3], ['chest', 0.12], ['dumpster', 0.1]], in: [['nightstand', 0.75], ['chest', 0.4], ['nightstand', 0.35]] };
const AROUND = {
  house: HOME, bighouse: HOME, shop: { out: [['dumpster', 0.7], ['drum', 0.25]], in: [['toolchest', 0.15]] }, barn: { out: [['drum', 0.6], ['chest', 0.2]], in: [['chest', 0.7], ['drum', 0.5], ['toolchest', 0.3]] }, shed: { out: [['drum', 0.4]], in: [['toolchest', 0.3]] },
  garage: { out: [['drum', 0.5], ['dumpster', 0.2]], in: [['toolchest', 0.8]] }, barracks: { out: [['ammobox', 0.6], ['dumpster', 0.25], ['seabox', 0.25]], in: [['ammobox', 0.7], ['nightstand', 0.7], ['nightstand', 0.5]] }, hangar: { out: [['seabox', 0.8], ['ammobox', 0.5], ['drum', 0.5]], in: [['ammobox', 0.8], ['toolchest', 0.7], ['ammobox', 0.4]] },
  panel: { out: [['dumpster', 0.75], ['dumpster', 0.35], ['chest', 0.06]], in: [] }, hall: { out: [['seabox', 0.5], ['dumpster', 0.5], ['drum', 0.4]], in: [] },
};
/** Сейфи на острові: другий прохід, щоб номери давніших речей не зсунулися. */
export const SAFES = { shop: { out: [], in: [['safe', 0.8]] }, bighouse: { out: [], in: [['safe', 0.35]] }, house: { out: [], in: [['safe', 0.12]] }, barracks: { out: [], in: [['safe', 0.7]] }, hangar: { out: [], in: [['safe', 0.6]] }, garage: { out: [], in: [['safe', 0.25]] } };
const WATER = { house: 0.035, bighouse: 0.05, panel: 0.05, shop: 0.06 };
/**
 * Скрині, діжки, контейнери й водяні колонки під стінами й у кімнатах. Кладе у props (late: номери йдуть у кінці списку, тож старі збереження цілі).
 * near(x, z, r): перешкоди поруч; add(c): нова перешкода. Усе залежить лише від місця будівлі.
 */
export function placeStores({ buildings, props, terrain, isRoad }, near, add, least = {}, table = AROUND, salt = 57) { // least: скільки щонайменше має бути на всій мапі
  const spots = [];
  for (const b of buildings) {
    const A = table[b.type], I = b.inside; if (!A || !I || b.home) continue; const r = makeRng(Math.floor(hash2(b.x * 3, b.z * 3, salt) * 2 ** 31)), doors = [...(b.doors ?? []).map((d) => [d.ox ?? d.x, d.oz ?? d.z, d.ix ?? d.x, d.iz ?? d.z]), ...(b.leaves ?? []).filter((l) => !l.late).map((l) => [l.x, l.z, l.x, l.z])];
    const put = (type, out) => {
      const [w, h, d] = SIZES[type], gap = out ? (type === 'waterpump' ? r.range(2.5, 5) : 0.3) : 0.14;
      for (let i = 0; i < 26; i++) {
        const side = r.int(0, 3), t = r.next(), sx = side === 1 ? 1 : side === 3 ? -1 : 0, sz = side === 0 ? 1 : side === 2 ? -1 : 0, W = sx ? d : w, D = sx ? w : d, k = out ? 1 : -1, wx = I.maxX - I.minX, wz = I.maxZ - I.minZ;
        const x = sx ? (sx > 0 ? I.maxX : I.minX) + sx * k * (gap + W / 2) : I.minX + W / 2 + (wx - W) * t, z = sz ? (sz > 0 ? I.maxZ : I.minZ) + sz * k * (gap + D / 2) : I.minZ + D / 2 + (wz - D) * t, y = out ? terrain.height(x, z) : b.y + 0.1, half = Math.max(W, D) / 2;
        if (doors.some(([ox, oz, ix, iz]) => Math.min(Math.hypot(ox - x, oz - z), Math.hypot(ix - x, iz - z)) < half + 1.05)) continue;
        if (out && (y < 2 || isRoad(x, z) || [[-W, -D], [W, -D], [-W, D], [W, D]].some(([p, q]) => Math.abs(terrain.height(x + p / 2, z + q / 2) - y) > (type === 'seabox' ? 0.6 : 0.3) || isRoad(x + p / 2, z + q / 2)))) continue;
        const c = { minX: x - W / 2, maxX: x + W / 2, minZ: z - D / 2, maxZ: z + D / 2, minY: y - (out ? 0.4 : 0), maxY: y + h, mat: BOXES.mat[type] ?? 'wood' }, m = out ? 0.12 : 0.03;
        if (near(x, z, half + 0.6).some((o) => o.maxY > y + 0.08 && o.minY < y + h + (out ? 0.2 : 0) && (o.cyl ? Math.hypot(Math.max(0, Math.abs(o.x - x) - W / 2), Math.max(0, Math.abs(o.z - z) - D / 2)) < o.r + m : o.minX < c.maxX + m && o.maxX > c.minX - m && o.minZ < c.maxZ + m && o.maxZ > c.minZ - m))) continue;
        if ((b.loot ?? []).some((l) => Math.abs(l.y - y) < 1 && l.x > c.minX - 0.1 && l.x < c.maxX + 0.1 && l.z > c.minZ - 0.1 && l.z < c.maxZ + 0.1)) continue;
        if (!out && near(x, z, 2).some((o) => !o.cyl && o.maxY > y + 0.08 && o.minY < y + 1.5 && o.maxX - o.minX < 2.6 && o.maxZ - o.minZ < 2.6 && (sx ? o.minZ < c.maxZ && o.maxZ > c.minZ && Math.abs((o.minX + o.maxX) / 2 - x) < 1.25 : o.minX < c.maxX && o.maxX > c.minX && Math.abs((o.minZ + o.maxZ) / 2 - z) < 1.25))) continue; // не затуляти прохід до меблів
        const o = { type, x, y, z, rot: Math.atan2(sx * k, sz * k), late: true, col: c }; add(c); props.push(o); return o;
      }
      return null;
    };
    for (const [type, k] of A.in) if (r.chance(k)) put(type, false); for (const [type, k] of A.out) if (r.chance(k)) put(type, true);
    if (table === AROUND && r.chance(WATER[b.type] ?? 0)) put('waterpump', true); spots.push([b.type, put]);
  }
  for (const [type, n] of Object.entries(least)) { let have = props.filter((o) => o.late && o.type === type).length; for (const [kind, put] of spots) if (have < n && (type === 'waterpump' ? WATER[kind] : AROUND[kind].out.some(([t]) => t === type)) && put(type, true)) have++; }
}
