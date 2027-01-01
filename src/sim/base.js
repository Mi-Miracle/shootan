import { inPocket } from './breachdata.js';
import { ajar } from './doors.js';
import { inward, isPane, latch, setWindow } from './windows.js';
import { BASE, GUARD, WINDOWS } from './config.js';
import { raise } from './guests.js';
import { askAt, claims, kin, passes, wardOf, welcome } from './guard.js';
import { havenAt } from './haven.js';
import { ITEMS } from './items.js';
import { inside, startLid } from './fluids.js';
import { fedBy } from './wires.js';
import { raiseAppliance, razeAppliance, useAppliance } from './household.js';
import { buildingAt } from './senses.js';

/*
 * Власний дім: будинок або одна квартира чи кімната багатоповерхівки (b.units з blocks.js). Усе робиться рецептами розділу «Дім» (поле fort), просто на місці.
 * world.homes: [{ id, owner, mates, name, unit, rects, y0, y1, x, y, z, at }]: at це місце, де з'являється господар. world.forts: [{ id, home, kind, x, y, z, rot, w, h… }].
 * kind: chest скриня дому (з неї він починається), boards дошки на вікні, door двері, gate ворота, gen генератор, bulb лампа, ward охоронний пристрій, що приватить територію (guard.js; там же кодові замки).
 * Дому не чіпають: у ньому не з'являються зомбі й чужий лут, поруч не стаються події, двері й дошки зомбі не виламують.
 * Перешкоди з дверей і дощок лежать у map.guests (raise). Нове знаряддя дому: рядок у FORTS, рецепт у recipes.js, модель у base3d.js.
 */
export const FORTS = {
  chest: { name: 'Скриня дому', back: { board: 4 } }, boards: { name: 'Дошки на вікні', back: { board: 2 } }, door: { name: 'Двері', back: { board: 4 } }, gate: { name: 'Ворота', back: { board: 4, scrap: 3 } }, gen: { name: 'Генератор', back: { gen: 1, scrap: 3 } }, bulb: { name: 'Лампа', back: { bulb: 1 } }, ward: { name: 'Охоронний пристрій', back: { circuit: 1, scrap: 2, wire: 1 } },
  stove: { name: 'Газова плитка', back: { gasstove: 1 } }, fridge: { name: 'Холодильник', back: { minifridge: 1 } }, charger: { name: 'Зарядний пристрій', back: { charger: 1 } }, strip: { name: 'Розетковий блок', back: { powerstrip: 1 } }, // речі з рук, правила в household.js
};
const inRect = (r, x, z, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
/** Чи точка в домі: m на скільки метрів навколо, tall: лише свій поверх. */
export const within = (h, x, y, z, m = 0) => h.rects.some((r) => inRect(r, x, z, m)) && (!h.unit || (y > h.y0 - 0.6 && y < h.y1 + 0.2));
export const homeAt = (world, x, y, z, m = 0) => world.homes.find((h) => within(h, x, y, z, m)) ?? null;
export const homeOf = (world, p) => world.homes.find((h) => h.owner === p.id) ?? world.homes.find((h) => h.mates.includes(p.id)) ?? null;
/** Дім, де гравець зараз може будувати. На подвір'ї хати теж: там стають ворота. */
const buildHome = (world, p) => world.homes.find((h) => kin(h, p) && within(h, p.x, p.y, p.z, h.unit ? 1.6 : BASE.yard)) ?? null;

/** Що можна зайняти там, де стоїш: { name, unit, rects, y0, y1 } або рядок з причиною. */
export function lodging(world, p) {
  const b = buildingAt(world, p.x, p.z, p.y); if (!b) return 'Зайди в будинок, квартиру чи кімнату'; if (inPocket(p.x)) return 'Цей світ зникне разом із Розломом. Дому тут не буде'; if (havenAt(world.map, p.x, p.z, 30)) return 'У селищі вже є господарі';
  if (b.units) { const u = b.units.find((q) => p.y > q.y0 - 0.5 && p.y < q.y1 && q.rects.some((r) => inRect(r, p.x, p.z))); return u ? { name: u.name, unit: true, rects: u.rects, y0: u.y0, y1: u.y1 } : 'Сходи й коридор спільні. Зайди у квартиру чи кімнату'; }
  const I = b.inside, area = (I.maxX - I.minX) * (I.maxZ - I.minZ); if (area > BASE.area) return 'Завелика будівля. Знайди меншу або квартиру'; return { name: 'Дім', unit: false, rects: [{ ...I }], y0: b.y - 1, y1: b.y + 9 };
}

// ---------- куди стане ----------
const ahead = (p, d) => [p.x - Math.sin(p.yaw) * d, p.z - Math.cos(p.yaw) * d];
/** Вікно, на яке дивиться гравець. */
function windowOf(world, p) {
  const b = world.map.buildings.filter((q) => q.panes.length && Math.abs(q.x - p.x) < 80 && Math.abs(q.z - p.z) < 80); let best = null, score = 0.6; const eye = p.y + 1.6, cp = Math.cos(p.pitch);
  for (const o of b) for (const q of o.panes) { const dx = q.x - p.x, dy = q.y - eye, dz = q.z - p.z; if (Math.abs(dx) > BASE.reach || Math.abs(dz) > BASE.reach || Math.abs(dy) > 2) continue; const l = Math.hypot(dx, dy, dz) || 1, k = (-Math.sin(p.yaw) * cp * dx + Math.sin(p.pitch) * dy - Math.cos(p.yaw) * cp * dz) / l; if (l < BASE.reach && k > score) { score = k; best = q; } } return best;
}
/** Проріз у стіні перед гравцем: { x, y, z, rot, w, h } або null. Міряється променями вбік, тож годиться і дверний отвір, і проїзд у паркані. */
export const openingOf = (world, p) => ajar(world, p, () => gapOf(world, p));
function gapOf(world, p) {
  const ax = Math.abs(Math.sin(p.yaw)) > Math.abs(Math.cos(p.yaw)), n = ax ? [-Math.sign(Math.sin(p.yaw)), 0] : [0, -Math.sign(Math.cos(p.yaw))], s = [n[1], n[0]], col = world.map.col, y = p.y + 1.15; let best = null;
  const thin = (c) => c && !c.cyl && c.maxY > p.y + 1.45 && c.minY < p.y + 0.5 && (n[0] ? c.maxX - c.minX : c.maxZ - c.minZ) < 0.46, own = (c) => world.map.guests && [...world.map.guests.values()].some((l) => l.includes(c));
  for (let d = 0.2; d <= BASE.reach; d += 0.1) {
    const x = p.x + n[0] * d, z = p.z + n[1] * d; if (!col.clear(p.x, y, p.z, x, y, z)) break;
    const a = col.raycast(x, y, z, s[0], 0, s[1], BASE.gate), b = col.raycast(x, y, z, -s[0], 0, -s[1], BASE.gate); if (!a?.col || !b?.col || own(a.col) || own(b.col)) continue; const w = a.t + b.t, k = (thin(a.col) ? 1 : 0) + (thin(b.col) ? 1 : 0); if (!k || w < 0.55 || w > BASE.gate || a.col.maxY < p.y + 1.45 || b.col.maxY < p.y + 1.45 || [0.4, 1.15].some((h) => !col.clear(x - n[0] * 0.3, p.y + h, z - n[1] * 0.3, x + n[0] * 0.75, p.y + h, z + n[1] * 0.75))) continue; // за прорізом має бути прохід, а не вікно чи шафа
    if (best && (best.k > k || (best.k === k && best.w <= w + 0.02))) continue; const c = thin(a.col) ? a.col : b.col, m = (a.t - b.t) / 2, X = n[0] ? (c.minX + c.maxX) / 2 : x + s[0] * m, Z = n[0] ? z + s[1] * m : (c.minZ + c.maxZ) / 2;
    best = { k, w, x: X, z: Z, rot: n[0] ? Math.PI / 2 : 0 };
  }
  if (!best) return null; const up = col.raycast(best.x, y, best.z, 0, 1, 0, 3); return { x: best.x, y: p.y, z: best.z, rot: best.rot, w: best.w, h: Math.min(up ? 1.15 + up.t : 2.2, best.w > BASE.door ? 2.4 : 2.6) };
}
function floorSpot(world, p, r) { const [x, z] = ahead(p, 0.75 + r), y = p.y + 0.6; if (!world.map.col.clear(p.x, y, p.z, x, y, z) || world.map.col.near(x, z, r).some((c) => c.maxY > p.y + 0.15 && c.minY < p.y + 1 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r))) return null; return { x, y: p.y, z, rot: p.yaw }; }

/** Чи вийде поставити: рядок з причиною або місце. */
export function fortSpot(world, p, kind) {
  if (p.vehicle !== null) return 'Спершу вийди з авто';
  if (kind === 'chest') { const l = lodging(world, p); if (typeof l === 'string') return l; if (world.homes.some((h) => within(h, p.x, p.y, p.z))) return 'Тут уже чийсь дім'; if (world.homes.some((h) => wardOf(world, h) && l.rects.some((r) => [[r.minX, r.minZ], [r.maxX, r.maxZ], [r.minX, r.maxZ], [r.maxX, r.minZ]].some(([x, z]) => claims(world, h, x, p.y, z))))) return 'Це чужа приватна територія'; if (world.homes.some((h) => h.owner === p.id)) return 'Дім у тебе вже є. Щоб переїхати, розбери його скриню'; const s = floorSpot(world, p, 0.45); return s ? { ...s, home: l } : 'Скрині тут тісно, відійди від меблів'; }
  const h = buildHome(world, p); if (!h) return 'Це роблять удома. Спершу постав скриню дому'; if (world.forts.filter((f) => f.home === h.id).length >= BASE.most) return 'Дім уже забудовано вщерть';
  if (kind === 'boards') { const q = windowOf(world, p); return !q ? 'Стань перед вікном і подивися на нього' : world.boarded(q) || world.forts.some((f) => f.pane === paneKey(q)) ? 'Це вікно вже забите' : { x: q.x, y: q.y - q.h / 2, z: q.z, rot: q.rot, w: q.w, h: q.h, pane: paneKey(q), inn: q.inn, brk: q.brk }; }
  if (kind === 'door' || kind === 'gate') { const o = openingOf(world, p); if (!o) return 'Стань навпроти прорізу у стіні чи паркані'; if (world.forts.some((f) => (f.kind === 'door' || f.kind === 'gate') && Math.hypot(f.x - o.x, f.z - o.z) < 0.7 && Math.abs(f.y - o.y) < 1)) return 'Тут уже стоять двері'; if (kind === 'door' && o.w > BASE.door) return 'Для дверей проріз заширокий, тут потрібні ворота'; if (kind === 'gate' && o.w <= BASE.door) return 'Для воріт завузько, тут стануть двері'; return o; }
  if (kind === 'ward') { if (h.owner !== p.id) return 'Пристрій ставить господар дому'; if (wardOf(world, h)) return 'Охоронний пристрій тут уже працює'; if (!within(h, p.x, p.y, p.z)) return 'Пристрій ставлять у самому домі'; if (!h.unit && world.homes.some((o) => o !== h && !o.unit && o.rects.some((r) => h.rects.some((q) => r.minX < q.maxX + GUARD.ring && r.maxX > q.minX - GUARD.ring && r.minZ < q.maxZ + GUARD.ring && r.maxZ > q.minZ - GUARD.ring)))) return 'Надто близько чужий дім'; }
  if (kind === 'bulb') { const [x, z] = ahead(p, 0.5), c = world.map.col.raycast(x, p.y + 1.5, z, 0, 1, 0, 4); return c?.col ? { x, y: p.y + 1.5 + c.t, z, rot: 0 } : 'Лампу вішають на стелю'; }
  return floorSpot(world, p, kind === 'strip' ? 0.2 : kind === 'charger' ? 0.26 : 0.42) ?? 'Перед тобою мало місця';
}

// ---------- що стоїть ----------
export const paneKey = (q) => `${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}`;
const slabOf = (f, t) => { const X = Math.abs(Math.cos(f.rot)) * f.w / 2 + Math.abs(Math.sin(f.rot)) * t, Z = Math.abs(Math.sin(f.rot)) * f.w / 2 + Math.abs(Math.cos(f.rot)) * t; return { minX: f.x - X, maxX: f.x + X, minZ: f.z - Z, maxZ: f.z + Z, minY: f.y, maxY: f.y + f.h }; };
const colsOf = (f) => ({
  boards: () => (f.open ? [] : [{ ...slabOf(f, 0.09), mat: 'wood' }]), door: () => (f.open ? [] : [{ ...slabOf(f, 0.05), mat: 'wood' }]), gate: () => (f.open ? [] : [{ ...slabOf(f, 0.07), mat: 'metal' }]), bulb: () => [], strip: () => [],
  chest: () => [{ cyl: true, x: f.x, z: f.z, r: 0.4, minY: f.y, maxY: f.y + 0.62, mat: 'wood' }], gen: () => [{ cyl: true, x: f.x, z: f.z, r: 0.38, minY: f.y, maxY: f.y + 0.72, mat: 'metal' }], ward: () => [{ cyl: true, x: f.x, z: f.z, r: 0.24, minY: f.y, maxY: f.y + 1.2, mat: 'metal' }],
  stove: () => [{ cyl: true, x: f.x, z: f.z, r: 0.36, minY: f.y, maxY: f.y + 0.8, mat: 'metal' }], fridge: () => [{ cyl: true, x: f.x, z: f.z, r: 0.32, minY: f.y, maxY: f.y + 0.95, mat: 'metal' }], charger: () => [{ cyl: true, x: f.x, z: f.z, r: 0.22, minY: f.y, maxY: f.y + 0.4, mat: 'metal' }],
})[f.kind]();
export function settleFort(world, f) { raise(world.map, `f${f.id}`, colsOf(f)); }
/** Після завантаження: усі двері й дошки на місце. */
export function wakeBase(world) { world.sealed = new Set(world.forts.filter((f) => f.pane && !f.open).map((f) => f.pane)); for (const f of world.forts) settleFort(world, f); }

export function buildFort(world, p, kind, from = null) { // from: річ, яку ставлять із рук
 
  const s = fortSpot(world, p, kind); if (typeof s === 'string') { world.say(p, s); return null; } const { home, brk, ...at } = s; let h; if (brk !== undefined) latch(world, { brk });
  if (kind === 'chest') { h = { id: world.newId(), owner: p.id, mates: [], names: { [p.id]: p.name ?? '' }, ...home, x: at.x, y: at.y, z: at.z, at: { x: p.x, y: p.y, z: p.z, yaw: p.yaw } }; world.homes.push(h); tidyHome(world, h); } else h = buildHome(world, p);
  const f = { id: world.newId(), home: h.id, kind, ...at }; if (kind === 'gen') Object.assign(f, { fuel: 0, on: false }); if (from) { f.item = from.item; if (from.left) f.fuel = from.left; } raiseAppliance(world, f); if (f.pane) world.sealed.add(f.pane); world.forts.push(f);
  if (kind === 'door') for (const o of Object.values(world.map.breakables)) if (o.kind === 'door' && Math.hypot(o.x - f.x, o.z - f.z) < 1.1 && Math.abs(o.y - f.y - 1) < 1.2) { world.broken.add(o.id); for (const c of o.cols) c.gone = true; } // стара прочинена стулка більше не потрібна
  if (kind === 'chest') world.boxes.set(`home:${h.id}`, { uid: world.newId(), box: `home:${h.id}`, kind: 'homechest', name: 'Скриня дому', pockets: BASE.chest, cargo: [], att: {}, x: f.x, y: f.y, z: f.z, t: world.time, mine: true });
  settleFort(world, f); world.emit({ type: 'fort', kind, x: f.x, y: f.y + (f.h ?? 0.6) / 2, z: f.z }); world.say(p, kind === 'chest' ? `${h.name}: тепер це твій дім. Забий вікна, постав двері, заведи світло` : kind === 'ward' ? `Територія твоя: чужі, зомбі й звірі не зайдуть${h.unit ? '' : ' і на подвір\'я'}. E: код для друзів` : `${FORTS[kind].name}: готово`); return f;
}
/** Чит: одразу забити всі вікна дому й повісити заправлений генератор. */
export function fortify(world, h) {
  for (const b of world.map.buildings) for (const q of b.panes ?? []) if (within(h, q.x, q.y - 1, q.z, 0.5) && !world.boarded(q)) { latch(world, q); const f = { id: world.newId(), home: h.id, kind: 'boards', x: q.x, y: q.y - q.h / 2, z: q.z, rot: q.rot, w: q.w, h: q.h, pane: paneKey(q), inn: q.inn }; world.sealed.add(f.pane); world.forts.push(f); settleFort(world, f); }
}
/** Дім щойно зайняли: з нього йдуть мертві й нічийний лут більше не з'являється. */
function tidyHome(world, h) { world.zombies = world.zombies.filter((z) => z.side || z.state === 'chase' || z.state === 'dead' || !within(h, z.x, z.y, z.z)); }

// ---------- дії ----------
const body = (world, f) => { const c = slabOf(f, 0.4), hit = (o) => o.x > c.minX && o.x < c.maxX && o.z > c.minZ && o.z < c.maxZ && Math.abs(o.y - f.y) < 1.7; return [...world.players.values()].some((q) => q.alive && hit(q)) || world.zombies.some((q) => q.state !== 'dead' && hit(q)) || world.vehicles.some((v) => Math.hypot(v.x - f.x, v.z - f.z) < 2.6); };
/** Забите вікно: дошки прибито до стулок, тож воно відчиняється разом із ними. Засувка зсередини. */
function useBoards(world, p, f) {
  const b = world.map.buildings.find((q) => q.panes?.some((s) => paneKey(s) === f.pane)), q = b?.panes.find((s) => paneKey(s) === f.pane); f.inn ??= q ? q.inn ?? inward(b, q) : 1;
  if (((p.x - f.x) * Math.sin(f.rot) + (p.z - f.z) * Math.cos(f.rot)) * f.inn <= 0) return world.say(p, 'Вікно забите дошками й замкнене на засувку зсередини');
  if (f.open) { const c = slabOf(f, 0.3), hit = (o) => o.x > c.minX && o.x < c.maxX && o.z > c.minZ && o.z < c.maxZ && o.y > f.y - 0.6 && o.y < f.y + f.h; if ([...world.players.values()].some((o) => o.alive && hit(o)) || world.zombies.some((o) => o.state !== 'dead' && hit(o))) return world.say(p, 'У вікні хтось є'); }
  const o = q?.brk !== undefined && world.map.breakables[q.brk]; if (!f.open && o && !world.broken.has(o.id) && !isPane(o)) return world.say(p, 'Ця шибка глуха: відчинити нічого');
  f.open = !f.open; if (f.open) world.sealed.delete(f.pane); else world.sealed.add(f.pane); settleFort(world, f);
  if (isPane(o) && !world.broken.has(o.id)) setWindow(world, o, f.open, p); else { world.vents = (world.vents ?? 0) + 1; world.emit({ type: 'hinge', kind: 'window', open: f.open, x: f.x, y: f.y + f.h / 2, z: f.z }); world.noise(f.x, f.z, WINDOWS.noise, p); }
}
export function useFort(world, p, f) {
  const h = world.homes.find((q) => q.id === f.home); if (!h) return;
  if (f.kind === 'stove' || f.kind === 'fridge' || f.kind === 'charger') { if (kin(h, p) || !wardOf(world, h)) useAppliance(world, p, f); else world.say(p, 'Це чужа приватна територія'); return; }
  if (f.kind === 'ward' || !passes(world, p, f, h)) { world.emit({ type: 'keypad', player: p.id, id: (kin(h, p) ? f : askAt(world, f)).id }); return; }
  if (f.kind === 'chest') { if (!kin(h, p)) welcome(world, p, h); const b = world.boxes.get(`home:${h.id}`); if (b) world.emit({ type: 'open', player: p.id, uid: b.uid, mat: 'wood', big: true, x: f.x, y: f.y + 0.5, z: f.z }); return; }
  if (f.kind === 'door' || f.kind === 'gate') { if (f.open && body(world, f)) { world.say(p, 'У прорізі хтось стоїть'); return; } f.open = !f.open; f.side = f.open ? ((p.x - f.x) * Math.sin(f.rot) + (p.z - f.z) * Math.cos(f.rot) > 0 ? -1 : 1) : f.side; settleFort(world, f); world.emit({ type: 'hinge', kind: f.kind, open: f.open, x: f.x, y: f.y + 1, z: f.z }); world.noise(f.x, f.z, f.kind === 'gate' ? 14 : 5, p); return; }
  if (f.kind === 'gen') { // порожній бак, а з каністрою в руках і неповний, спершу заправляють
    const c = p.gear.carry, can = ITEMS[c?.item]?.fluid === 'fuel' && inside(c, 'fuel') > 0 ? c : null; if (f.fuel <= 0 && !can) { world.say(p, 'Бак порожній. Візьми в руки каністру пального'); return; }
    if (can && f.fuel < BASE.tank - 5) { if (!can.lid) return startLid(world, p, can); const n = Math.min(BASE.tank - f.fuel, inside(can, 'fuel')); f.fuel += n; can.left = inside(can, 'fuel') - n; world.emit({ type: 'glug', x: f.x, y: f.y + 0.6, z: f.z, what: 'fuel' }); world.say(p, `Генератор заправлено: ${Math.round(f.fuel)} л`); return; }
    f.on = !f.on; world.emit({ type: 'gen', on: f.on, x: f.x, y: f.y + 0.5, z: f.z }); return; }
  if (f.kind === 'strip') { f.off = !f.off; world.emit({ type: 'plugged', x: f.x, y: f.y, z: f.z }); return; }
  if (f.kind === 'boards') return useBoards(world, p, f);
  if (f.kind === 'bulb') world.say(p, lit(world, f) ? 'Світить' : 'Лампа без струму: увімкни подовжувач у кінець її шнура, він спускається стіною');
}
/** Розібрати: частина матеріалів вертається. Скриня забирає з собою весь дім. */
export function razeFort(world, p, id) {
  const f = world.forts.find((q) => q.id === id), h = f && world.homes.find((q) => q.id === f.home); if (!h || !kin(h, p)) return; const b = world.boxes.get(`home:${h.id}`); if (f.kind === 'chest' && b?.cargo.length) { world.say(p, 'Спершу спорожни скриню'); return; } if (f.kind === 'chest' && h.owner !== p.id) { world.say(p, 'Розібрати дім може лише господар'); return; } if (f.kind === 'ward' && h.owner !== p.id) { world.say(p, 'Пристрій знімає лише господар'); return; }
  const gone = f.kind === 'chest' ? world.forts.filter((q) => q.home === h.id) : [f]; for (const q of gone) { raise(world.map, `f${q.id}`, []); world.map.guests.delete(`f${q.id}`); if (q.pane) world.sealed.delete(q.pane); razeAppliance(world, q); for (const [i, n] of Object.entries(q.item ? { [q.item]: 1 } : FORTS[q.kind].back)) world.giveOrDrop(p, world.make(i, n)); if (q.lock && q.kind !== 'ward') world.giveOrDrop(p, world.make('codelock')); if (q.fuel >= 15) world.giveOrDrop(p, world.make('jerrycan')); }
  world.forts = world.forts.filter((q) => !gone.includes(q)); if (f.kind === 'chest') { world.boxes.delete(`home:${h.id}`); world.homes = world.homes.filter((q) => q !== h); world.say(p, 'Дім покинуто, усе корисне забрано'); } world.emit({ type: 'fort', kind: f.kind, x: f.x, y: f.y + 0.5, z: f.z, raze: true });
}
/** Чи горить лампа: струм приходить дротом. */
export const lit = (world, f) => fedBy(world, `f${f.id}`);
export function stepBase(world, dt, hours) { for (const f of world.forts) if (f.kind === 'gen' && f.on) { f.fuel = Math.max(0, f.fuel - BASE.burn * hours); if (!f.fuel) { f.on = false; world.emit({ type: 'gen', on: false, x: f.x, y: f.y + 0.5, z: f.z }); } } }
/** Скільки вікон і дверей дому закрито: для блокнота. */
export function homeState(world, h) {
  const l = world.forts.filter((f) => f.home === h.id), n = (k) => l.filter((f) => f.kind === k).length, b = world.map.buildings.filter((q) => q.inside && h.rects.some((r) => r.minX < q.inside.maxX && r.maxX > q.inside.minX && r.minZ < q.inside.maxZ && r.maxZ > q.inside.minZ)), all = b.flatMap((q) => q.panes).filter((q) => within(h, q.x, q.y - 1, q.z, 0.5)), win = all.length, g = l.find((f) => f.kind === 'gen');
  return { windows: win, boards: n('boards') + all.filter((q) => q.nailed).length, doors: n('door') + n('gate'), bulbs: n('bulb'), ward: n('ward') > 0, locks: l.filter((f) => f.lock && f.kind !== 'ward').length, gen: g ? { fuel: g.fuel, on: g.on } : null };
}
