import { hash2 } from './rng.js';
import { DOOR, WIN, barrel, bed, crate, fridge, shelf, stove, table, wardrobe, watchtower, workbench } from './worldgen.js';
import { FURNISH, Room } from './rooms.js';

/*
 * Багатоповерхівки й особливі будівлі Зони. Двері дивляться на локальний +z. Усе, до чого можна зайти, складено зі справжніх стін.
 * inner у коробки: видно лише зблизька. slim у будівлі: вікна малюються однією рамою, а не шістьма брусками.
 */
export const FLOOR = 3;

const inner = (b, f) => { const n = b.b.boxes.length; f(); for (const o of b.b.boxes.slice(n)) o.inner = true; };
const lift = (b, y, f) => { b.b.y += y; f(); b.b.y -= y; };
const LAP = 0.004; // шматки стіни заходять один на одного, щоб крізь стик не блимало небо
/** Стіна з отворами {at, w, y0, y1, door, bare} без рам; шибки додаються до panes. Довга стіна з однаковими вікнами складається зі смуг. */
export function facade(b, axis, fixed, from, to, y, h, holes, mat, t = 0.25) {
  const seg = (a, c, y0, y1) => { if (c - a < 0.03 || y1 - y0 < 0.03) return; const m = (a + c) / 2; if (axis === 'x') b.box(m, y + y0, fixed, c - a, y1 - y0, t, mat); else b.box(fixed, y + y0, m, t, y1 - y0, c - a, mat); };
  const list = [...holes].sort((p, q) => p.at - q.at), one = list.length > 1 && list.every((o) => o.y0 === list[0].y0 && o.y1 === list[0].y1);
  if (one) { seg(from, to, 0, list[0].y0); seg(from, to, list[0].y1, h); }
  let cur = from;
  for (const o of list) {
    const a = o.at - o.w / 2, c = o.at + o.w / 2; if (one) seg(cur, a, o.y0 - LAP, o.y1 + LAP); else { seg(cur, a, 0, h); seg(a - LAP, c + LAP, 0, o.y0); seg(a - LAP, c + LAP, o.y1, h); }
    if (!o.bare && o.y0 > 0) { const [x, z] = axis === 'x' ? b.rotXZ(o.at, fixed) : b.rotXZ(fixed, o.at); b.b.panes.push({ x, y: b.b.y + y + (o.y0 + o.y1) / 2, z, w: o.w, h: o.y1 - o.y0, rot: b.b.rot * Math.PI / 2 + (axis === 'x' ? 0 : Math.PI / 2) }); }
    if (t > 0.2 && o.y0 === 0 && o.w < 4) { const [x, z] = axis === 'x' ? b.rotXZ(o.at, fixed) : b.rotXZ(fixed, o.at); (b.b.gaps ??= []).push({ x, y: b.b.y + y + o.y1 / 2, z, w: o.w, h: o.y1, rot: b.b.rot * Math.PI / 2 + (axis === 'x' ? 0 : Math.PI / 2), door: !!o.door }); } // здалеку проріз темний, а не наскрізний
    const late = !o.leaf && !o.bare && o.y0 === 0 && o.w <= 1.6 && o.y1 <= 2.3 && hash2(b.b.x + a * 3.1 + y, b.b.z + fixed * 5.3, 77) < (o.door ? 0.9 : 0.6); // цих стулок раніше не було: їхні номери йдуть останніми
    if (!o.bare && o.y0 === 0 && o.w <= 1.7 && o.y1 <= 2.4) b.doorway(axis, fixed, o, y, o.y1, t, (o.leaf || late) && { inner: !o.door, ...(late && { late }) });
    cur = c;
  }
  if (one) seg(cur, to, list[0].y0 - LAP, list[0].y1 + LAP); else seg(cur, to, 0, h);
}
const W = (at, w = 1.5, y0 = 0.9, y1 = 2.3) => ({ at, w, y0, y1 }), D = (at, w = 0.95) => ({ at, w, y0: 0, y1: 2.1 });

/** Сходи на поверх: майданчик біля фасаду (z = zf), два марші вглиб. Глибина 4.18. */
export const STAIR = { half: 1.35, land: 1.6, deep: 4.18 };
export function flight(b, sx, zf, y) {
  const S = STAIR; const t = 0.14; for (let i = 1; i <= 4; i++) { b.box(sx - 0.69, y + 0.3 * (i - 1) - t, zf - S.land - 0.32 * (i - 0.5), 1.32, 0.3 + t, 0.324, 'concrete'); b.box(sx + 0.69, y + 1.5 + 0.3 * (i - 1) - t, zf - 2.88 + 0.32 * (i - 0.5), 1.32, 0.3 + t, 0.324, 'concrete'); } // t: сходинка заходить під попередню, щоб крізь марш не світилося
  b.box(sx, y + 1.5 - 0.44, zf - 3.53, S.half * 2 + 0.02, 0.44, 1.32, 'concrete'); b.box(sx, y + FLOOR - 0.44, zf - S.land + 0.054, S.half * 2, 0.3, 0.12, 'concrete'); // майданчик і балка під наступним перекриттям сягають останньої сходинки
  b.box(sx, y, zf - 2.24, 0.07, FLOOR + LAP, 1.29, 'paintG'); // стінка між маршами суцільна на всю висоту
}
/** Вихід сходів на дах. */
function hut(b, sx, zf, y, mat) {
  const S = STAIR, z = zf - S.deep / 2, w = S.half * 2 + 0.3; b.box(sx, y, zf - 0.02, w, 2.4, 0.2, mat); b.box(sx, y, zf - S.deep, w, 2.4, 0.2, mat); b.box(sx - S.half - 0.05, y, z, 0.2, 2.4, S.deep, mat); b.box(sx + S.half + 0.05, y, zf - 2.9, 0.2, 2.4, S.deep - 2.6 + 0.9, mat); b.box(sx, y + 2.4, z, w + 0.3, 0.15, S.deep + 0.4, 'concrete');
}
/** Перекриття з отворами під сходи. stairs: x середини кожного маршу. e: на скільки не доходить до осі стін, щоб у дверях не миготіли дві підлоги в одній площині. */
export function slab(b, w, d, y, stairs, th = 0.2, mat = 'concrete', e = 0) {
  const S = STAIR, back = d / 2 - S.deep, X = w / 2 - e, Z = d / 2 - e; b.box(0, y - th, (back - Z) / 2, X * 2, th, back + Z, mat); let cur = -X;
  for (const sx of stairs) { const a = sx - S.half; b.box((cur + a) / 2, y - th, (back + Z) / 2, a - cur, th, Z - back, mat); b.box(sx, y - th, d / 2 - (S.land + e) / 2, S.half * 2, th, S.land - e, mat); cur = sx + S.half; }
  b.box((cur + X) / 2, y - th, (back + Z) / 2, X - cur, th, Z - back, mat);
}
export { base as ground };
function base(b, w, d, floor = 'concrete') {
  b.b.w = w; b.b.d = d; b.b.slim = true; b.box(0, -1.9, 0, w + 0.3, 2, d + 0.3, floor);
  const [ax, az] = b.rotXZ(-w / 2, -d / 2), [bx, bz] = b.rotXZ(w / 2, d / 2); b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }; b.b.spots = [];
}
const spot = (b, x, y, z) => { const [wx, wz] = b.rotXZ(x, z); b.b.spots.push([wx, b.b.y + y, wz]); };
const EDGE = 0.123; // внутрішня грань стіни завтовшки 0.25, із запасом на стик
/** Парапет стоїть просто на стіні: down на скільки нижче даху вона закінчилась. */
const parapet = (b, w, d, y, mat, h = 0.7, down = 0.1) => { for (const s of [-1, 1]) { b.box(0, y - down, s * (d / 2), w + 0.25, h + down, 0.25, mat); b.box(s * (w / 2), y - down, 0, 0.25, h + down, d - 0.25, mat); } };

/** Помешкання, яке гравець може зайняти (base.js): прямокутники [x0, z0, x1, z1] від підлоги y. */
function unit(b, name, y, rects) { (b.b.units ??= []).push({ name, y0: b.b.y + y, y1: b.b.y + y + FLOOR, rects: rects.map(([x0, z0, x1, z1]) => { const [ax, az] = b.rotXZ(x0, z0), [bx, bz] = b.rotXZ(x1, z1); return { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }; }) }); }
/** Квартира: передпокій, вітальня з балконом, коридор, ванна, кухня, прохідна кімната й спальня. u: відстань від осі під'їзду в бік k. */
function flat(b, rng, s, k, y, paper) {
  const zf = 6, back = zf - STAIR.deep, X = (u) => s + k * u, H = FLOOR - 0.2, wear = rng.pick([0.2, 0.4, 0.55, 0.8]), far = k > 0 ? 'e' : 'w', near = k > 0 ? 'w' : 'e', leaf = (at, w = 0.85) => ({ ...D(at, w), leaf: rng.chance(0.5) });
  const alongX = (z, a, c, holes, mat = paper) => facade(b, 'x', z, Math.min(X(a), X(c)), Math.max(X(a), X(c)), y, H, holes.map((o) => ({ ...o, at: X(o.at) })), mat, 0.12), alongZ = (u, a, c, holes, mat = paper) => facade(b, 'z', X(u), a, c, y, H, holes, mat, 0.12);
  const no = (b.b.units ??= []).length + 1; unit(b, `Квартира ${no}`, y, [[X(0.08), -5.9, X(7.41), 1.82], [X(1.35), 1.82, X(7.41), 5.9]]);
  inner(b, () => {
    alongZ(2.85, back, zf - 0.12, [leaf(3.2)]); alongX(back, 1.35, 7.41, [D(2.42, 0.74)]); alongZ(1.95, -1.05, back, [leaf(0.3, 0.75)], 'tileW'); alongX(-1.05, 0.08, 3.35, [leaf(2.62)]); alongZ(3.35, -zf + 0.12, back, [leaf(0.5)]); alongX(-1.7, 3.35, 7.41, [leaf(4.35)]);
  });
  lift(b, y - 0.1, () => {
    const room = (u0, z0, u1, z1, doors) => new Room(b, rng, X(u0), z0, X(u1), z1, { wear, doors: doors.map(([u, z, r]) => [X(u), z, r]) });
    FURNISH.living(room(2.92, back + 0.07, 7.4, 5.86, [[2.85, 3.2], [3.75, 5.9]]), [far, 'n']); FURNISH.bedroom(room(3.42, -5.86, 7.4, -1.77, [[4.35, -1.7]]), [far, near]); FURNISH.nursery(room(3.42, -1.63, 7.4, back - 0.07, [[3.35, 0.5], [4.35, -1.7]]), [far, 's']);
    FURNISH.kitchen(room(0.16, -5.86, 3.28, -1.12, [[2.62, -1.05]]), [near, far]); FURNISH.bathroom(room(0.16, -0.98, 1.88, back - 0.07, [[1.95, 0.3, 0.6]]), ['n', near]); FURNISH.hallway(room(1.43, back + 0.07, 2.78, 5.86, [[1.35, 5.15], [2.85, 3.2], [2.3, 1.82, 0.5]]), [near]);
    if (rng.chance(0.14)) spot(b, X(5.2), 0.1, -0.2); if (rng.chance(0.06)) spot(b, X(5), 0.1, 4);
  });
}
const FRONTS = ['balcony', 'balcony', 'tileB', 'panel', 'wood', 'metal'];
/** Балкон: огорожа, часом засклений або з білизною. */
function balcony(b, rng, x, zf, y, glazed) {
  const m = rng.pick(FRONTS); b.box(x, y - 0.15, zf + 0.66, 2.9, 0.15, 1.07, 'concrete'); b.box(x, y, zf + 1.15, 2.9, 0.98, 0.07, m); for (const s of [-1, 1]) b.box(x + s * 1.42, y, zf + 0.63, 0.06, 0.98, 1.02, m); b.box(x, y + 0.98, zf + 1.15, 2.96, 0.05, 0.12, 'trim', true);
  if (glazed) { b.box(x, y + 2.35, zf + 0.62, 2.96, 0.08, 1.2, 'metal'); for (const s of [-0.72, 0.72]) { const [wx, wz] = b.rotXZ(x + s, zf + 1.15); b.b.panes.push({ x: wx, y: b.b.y + y + 1.69, z: wz, w: 1.42, h: 1.3, rot: b.b.rot * Math.PI / 2 }); } }
  else if (rng.chance(0.25)) b.prop('laundry', x, zf + 0.75, 0, null, y); else if (rng.chance(0.3)) b.prop('ivy', x, zf + 1.2, 0, null, y + 0.95);
  if (rng.chance(0.3)) b.prop(rng.pick(['debris', 'boards', 'fallen:chair:1']), x - 0.5, zf + 0.6, 0, null, y);
}
/** Дах: труби, антени, сміття; часом чиясь стоянка. */
function roofTop(b, rng, w, d, y, keep, kept) {
  const clear = (x, z) => !keep.some(([a, c, r]) => Math.abs(a - x) < r && Math.abs(c - z) < r); for (let i = 0; i < w / 7; i++) { const x = rng.range(-w / 2 + 1.5, w / 2 - 1.5), z = rng.range(-d / 2 + 1.5, 0); if (!clear(x, z)) continue; const q = rng.next(); if (q < 0.4) b.prop('vent', x, z, rng.int(0, 1), [0.9, 1.1, 0.7], y); else if (q < 0.7) b.prop('antenna', x, z, rng.int(0, 3), null, y); else if (!kept) b.prop(rng.pick(['debris', 'boards', 'rubble']), x, z, rng.int(0, 3), null, y); }
  if (rng.chance(0.3)) { const x = rng.range(-w / 4, w / 4), z = -d / 2 + 1.2; b.prop('sandbags', x, z, 0, [2.6, 0.95, 0.6], y); b.prop('mattress', x, z + 1.6, 1, null, y); b.loot('military', x + 0.8, y + 0.05, z + 1); b.loot('home', x - 0.9, y + 0.05, z + 1.3); }
}
/** Житлова панелька: під'їзди по 15 м, по дві квартири на поверсі. slogan: напис на даху. */
export function panel(b, rng, { floors = 5, sections = 3, mat = 'panel', slogan = null }) {
  const w = sections * 15, d = 12, H = FLOOR, S = STAIR, zf = d / 2, back = zf - S.deep, mid = Array.from({ length: sections }, (_, i) => (i + 0.5) * 15 - w / 2), paper = () => rng.pick(['paperA', 'paperB', 'paperC', 'paperD', 'plasterW']); base(b, w, d); b.b.paper = paper(); b.b.h = floors * H + 0.8;
  const roofed = (f, s) => (f === floors - 1 && s === mid[0] ? 0.104 : LAP); // під виходом на дах стіна сходів сягає даху
  for (let f = 0; f < floors; f++) {
    const y = f * H + 0.1;
    facade(b, 'x', zf, -w / 2, w / 2, y, H, mid.flatMap((s) => [...(f ? [-1, 1].flatMap((k) => [{ at: s + k * 3.75, w: 0.8, y0: 0, y1: 2.2 }, W(s + k * 4.95, 1.3)]) : [W(s - 4.4), W(s + 4.4)]), f ? W(s, 1.2) : { at: s, w: 1.25, y0: 0, y1: 2.2, door: true }]), mat);
    facade(b, 'x', -zf, -w / 2, w / 2, y, H, mid.flatMap((s) => [W(s - 5.6), W(s - 2.1), W(s + 2.1), W(s + 5.6)]), mat);
    for (const s of [-1, 1]) b.box(s * w / 2, y, 0, 0.25, H, d + 0.25, mat);
    if (f) { slab(b, w, d, y, mid, 0.2, 'concrete', EDGE); for (const s of mid) for (const k of [-4.4, 4.4]) balcony(b, rng, s + k, zf, y, rng.chance(0.3)); }
    inner(b, () => mid.forEach((s, si) => {
      flight(b, s, zf, y); for (const k of [-1, 1]) facade(b, 'z', s + k * S.half, back, zf, y, H + roofed(f, s), [{ ...D(zf - 0.85), leaf: rng.chance(0.6) }], 'paintG', 0.14);
      b.box(s, y, back, S.half * 2, H + roofed(f, s), 0.14, 'paintG'); b.box(s, y, (back - zf) / 2, 0.16, H - 0.2, back + zf, 'plasterW'); if (si) b.box(s - 7.5, y, 0, 0.18, H - 0.2, d - 0.24, 'plasterW');
    }));
    for (const s of mid) for (const k of [-1, 1]) flat(b, rng, s, k, y, paper());
    lift(b, f * H, () => { for (const s of mid) if (rng.chance(0.5)) b.prop(rng.pick(['rubble', 'papers', 'bottles']), s + rng.range(-0.7, 0.7), zf - 0.6, 0); });
  }
  const top = floors * H + 0.1, R = top + 0.1; slab(b, w, d, R, [mid[0]], 0.3, 'tar', EDGE); parapet(b, w, d, R, mat); b.box(0, R + 0.7, zf, w + 0.4, 0.06, 0.36, 'metal', true); b.box(0, R + 0.7, -zf, w + 0.4, 0.06, 0.36, 'metal', true); hut(b, mid[0], zf, R, mat); if (floors > 8) { b.box(mid.at(-1), R, 0, 5, 2.6, 4, mat); b.box(mid.at(-1), R + 2.6, 0, 5.3, 0.14, 4.3, 'tar'); }
  roofTop(b, rng, w, d, R, [[mid[0], zf - 2, 4], [mid.at(-1), 0, floors > 8 ? 3.6 : 0]]); b.ladder(w / 2 + 0.26, 1.5, 1, 0, R + 0.72, 0.95); if (floors > 5 && rng.chance(0.4)) b.prop(`mural:${rng.int(0, 2)}`, -w / 2 - 0.14, 0, 3, null, floors * H * 0.55);
  if (slogan) b.prop(`roofsign:${slogan}`, 0, zf - 0.4, 0, null, R + 0.7);
  for (const s of mid) {
    b.door(s, zf, 0, 1); b.box(s, 2.75, zf + 0.85, 2.9, 0.15, 1.7, 'concrete'); for (const k of [-1, 1]) { b.box(s + k * 1.35, 0, zf + 0.835, 0.14, 2.75, 1.43, k * (s + 1) > 0 ? 'tileB' : 'paintG'); if (rng.chance(0.6)) b.prop('bench', s + k * 2.4, zf + 1.2, 0, [1.5, 0.45, 0.5], 0); }
    if (rng.chance(0.4)) b.prop('ivy', s + rng.pick([-7.3, 7.3]), zf + 0.16, 0, null, 2.4); if (rng.chance(0.5)) b.prop(`downpipe:${floors * H + 0.6}`, s - 7.3, zf + 0.2, 0, null, 0);
  }
  for (let i = 0; i < sections * 2; i++) b.prop(rng.pick(['rubble', 'boards', 'debris', 'rubble']), rng.range(-w / 2, w / 2), rng.pick([zf + 1.4, -zf - 0.9]), rng.int(0, 3), null, 0);
}
const USE = {
  school: ['school', ['classroom', 'classroom', 'classroom', 'classroom', 'library', 'office', 'gym']], kinder: ['school', ['cotroom', 'cotroom', 'playroom', 'playroom', 'canteen']], hospital: ['medical', ['ward', 'ward', 'ward', 'surgery', 'office', 'lab']],
  post: ['military', ['dorm', 'office', 'armory', 'canteen']], hotel: ['home', ['hotel', 'hotel', 'hotel', 'hotel', 'office']], office: ['office', ['office', 'office', 'office', 'office', 'control', 'canteen']], barracks: ['military', ['dorm', 'dorm', 'dorm', 'armory', 'canteen', 'office']], lab: ['military', ['lab', 'lab', 'control', 'office', 'surgery', 'armory']],
};
/** Громадська будівля: коридор посередині, кімнати обабіч. use: ключ з USE. */
export function hall(b, rng, { floors = 3, bays = 7, mat = 'plasterY', use = 'office', kept = false }) {
  const w = bays * 6, d = 14.4, H = 3.3 - 0.3, S = STAIR, zf = d / 2, C = 1.2, back = zf - S.deep, X = (i) => (i + 0.5) * 6 - w / 2, st = bays > 5 ? [1, bays - 2] : [Math.floor(bays / 2)], sx = st.map((i) => X(i) - 1.4); base(b, w, d); b.b.paper = 'plasterW'; b.b.h = floors * H + 0.8;
  const [T, kinds] = USE[use], leaf = (at) => ({ ...D(at), leaf: rng.chance(0.55) });
  for (let f = 0; f < floors; f++) {
    const y = f * H + 0.1, all = Array.from({ length: bays }, (_, i) => i);
    facade(b, 'x', zf, -w / 2, w / 2, y, H, all.map((i) => (st.includes(i) ? (f ? W(X(i) - 1.4, 1.4) : { at: X(i) - 1.4, w: 1.5, y0: 0, y1: 2.2, door: true }) : W(X(i), 3))), mat); facade(b, 'x', -zf, -w / 2, w / 2, y, H, all.map((i) => W(X(i), 3)), mat);
    for (const s of [-1, 1]) facade(b, 'z', s * w / 2, -zf - 0.125, zf + 0.125, y, H, [W(0, 1.2)], mat);
    if (f) slab(b, w, d, y, sx, 0.2, 'concrete', EDGE);
    inner(b, () => {
      for (const i of all) {
        if (st.includes(i)) { const s = X(i) - 1.4, up = f === floors - 1 && s === sx[0] ? 0.104 : LAP; flight(b, s, zf, y); b.box(s, y, back, S.half * 2 + 0.14, H + up, 0.14, 'paintG'); b.box(s - 1.44, y, (back + zf - S.land) / 2, 0.32, H + up, zf - S.land - back + 0.14, 'paintG'); b.box(s + S.half, y, (back + zf - S.land) / 2, 0.14, H + up, zf - S.land - back + 0.14, 'paintG'); b.box(s - 0.15, y, C, 2.9, H - 0.2, 0.14, 'paintG'); b.box(X(i) - 3, y, (zf + C) / 2, 0.14, H - 0.2, zf - C, 'paintG'); b.box(X(i) + 3, y, (zf + C) / 2, 0.14, H - 0.2, zf - C, 'paintG'); }
        else facade(b, 'x', C, X(i) - 3, X(i) + 3, y, H - 0.2, [leaf(X(i) + 1.9)], 'paintG', 0.14);
        facade(b, 'x', -C, X(i) - 3, X(i) + 3, y, H - 0.2, [leaf(X(i) - 1.9)], 'paintG', 0.14); if (i) { b.box(X(i) - 3, y, -(zf + C) / 2, 0.14, H - 0.2, zf - C, 'plasterW'); if (!st.includes(i) && !st.includes(i - 1)) b.box(X(i) - 3, y, (zf + C) / 2, 0.14, H - 0.2, zf - C, 'plasterW'); }
      }
    });
    lift(b, f * H, () => {
      for (const i of all) for (const k of [-1, 1]) {
        if (k > 0 && st.includes(i)) { new Room(b, rng, X(i) + 0.2, C + 0.2, X(i) + 2.8, zf - 0.4, { wear: kept ? -1 : 0.45 }).mess(1); continue; }
        const z0 = k > 0 ? C + 0.08 : -zf + 0.14, z1 = k > 0 ? zf - 0.14 : -C - 0.08, room = new Room(b, rng, X(i) - 2.92, z0, X(i) + 2.92, z1, { table: T, wear: kept ? -1 : rng.pick([0.25, 0.45, 0.7]), doors: [[X(i) + k * 1.9, k * C, 0.95]] }); FURNISH[rng.pick(kinds)](room);
        unit(b, `Кімната ${(b.b.units?.length ?? 0) + 1}`, 0.1, [[X(i) - 2.92, z0, X(i) + 2.92, z1]]); if (rng.chance(0.12)) spot(b, X(i) + k * 1.9, 0.1, k * (C + 0.9));
      }
      new Room(b, rng, -w / 2 + 0.5, -C + 0.2, w / 2 - 0.5, C - 0.2, { wear: kept ? -1 : 0.45 }).mess(Math.ceil(bays * 0.8), ['papers', 'rubble', 'debris', 'boards', 'papers', use === 'school' || use === 'kinder' ? 'books' : 'bottles', 'fallen:chair:0']);
    });
  }
  const top = floors * H + 0.2; slab(b, w, d, top, [sx[0]], 0.3, 'tar', EDGE); parapet(b, w, d, top, mat); hut(b, sx[0], zf, top, mat); roofTop(b, rng, w, d, top, [[sx[0], zf - 2, 4]], kept); b.ladder(w / 2 + 0.26, 4.6, 1, 0, top + 0.72, 0.95);
  // Пілястри, карниз, цоколь
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) b.box(i * 6 - w / 2, 0, s * (zf + 0.16), 0.5, floors * H + 0.2, 0.12, 'trim', true); for (const s of [-1, 1]) { b.box(0, top + 0.55, s * (zf + 0.12), w + 0.6, 0.2, 0.4, 'trim', true); b.box(0, top - 0.25, s * (zf + 0.15), w + 0.4, 0.14, 0.14, 'trim', true); b.box(s * (w / 2 + 0.12), top + 0.55, 0, 0.4, 0.2, d, 'trim', true); }
  for (const s of sx) { b.door(s, zf, 0, 1); b.box(s, 2.8, zf + 1.1, 3, 0.16, 2.2, 'concrete'); for (const k of [-1, 1]) b.box(s + k * 1.3, 0, zf + 2, 0.22, 2.8, 0.22, 'trim'); if (use !== 'hotel') b.prop('noticeboard', s + 2.3, zf + 0.24, 0, null, 1); }
  for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) b.prop(`downpipe:${floors * H}`, x, zf + 0.3, 0, null, 0); if (!kept) for (let i = 0; i < bays / 2; i++) b.prop(rng.pick(['rubble', 'boards', 'ivy']), rng.range(-w / 2, w / 2), rng.pick([-1, 1]) * (zf + 0.9), 0, null, 0);
}

/** Одноповерхова зала: магазини, цехи, басейн. holes: ворота. */
function room(b, w, d, h, mat, { gates = [], win = 0, y0 = 1, y1 = 2.6, floor = 'concrete', step = 5 } = {}) {
  base(b, w, d, floor); b.b.h = h; const row = (L) => (win ? Array.from({ length: Math.max(1, Math.floor(L / step)) }, (_, i, n = Math.max(1, Math.floor(L / step))) => ({ at: (i + 0.5) * L / n - L / 2, w: win, y0, y1 })) : []);
  const free = (l, side) => l.filter((o) => !gates.some((g) => g.side === side && Math.abs(g.at - o.at) < (g.w + o.w) / 2 + 0.3)), G = (side) => gates.filter((g) => g.side === side).map((g) => ({ at: g.at, w: g.w, y0: 0, y1: g.h ?? 2.3, bare: true }));
  facade(b, 'x', d / 2, -w / 2, w / 2, 0.1, h, [...free(row(w), 'front'), ...G('front')], mat, 0.3); facade(b, 'x', -d / 2, -w / 2, w / 2, 0.1, h, [...free(row(w), 'back'), ...G('back')], mat, 0.3);
  facade(b, 'z', -w / 2, -d / 2 - 0.15, d / 2 + 0.15, 0.1, h, [...free(row(d), 'left'), ...G('left')], mat, 0.3); facade(b, 'z', w / 2, -d / 2 - 0.15, d / 2 + 0.15, 0.1, h, [...free(row(d), 'right'), ...G('right')], mat, 0.3);
  b.box(0, h + 0.1, 0, w + 0.4, 0.3, d + 0.4, 'concrete');
  for (const g of gates) { const p = { front: [g.at, d / 2, 0, 1], back: [g.at, -d / 2, 0, -1], left: [-w / 2, g.at, -1, 0], right: [w / 2, g.at, 1, 0] }[g.side]; b.door(...p); }
}
const solid = (b, type, x, z, q, hit, y = 0.1) => b.prop(type, x, z, q, hit, y);
const sign = (b, text, x, y, z, q = 0) => b.prop(`sign:${text}`, x, z, q, null, y);

export const ZONE_BLOCKS = {
  panel, hall,
  culture(b, rng) { // ДК «Енергетик»
    room(b, 44, 32, 11, 'plasterW', { gates: [{ side: 'front', at: -4, w: 3 }, { side: 'front', at: 4, w: 3 }, { side: 'back', at: 12, w: 2 }], win: 3.6, y0: 0.8, y1: 8.4, step: 4.4 });
    for (let i = 0; i < 8; i++) b.box(-18.2 + i * 5.2, 0, 17.6, 0.6, 11.2, 0.6, 'trim'); b.box(0, 11.2, 17.2, 44, 0.8, 3.4, 'trim'); b.box(0, 0, 17.6, 46, 0.35, 4, 'concrete');
    inner(b, () => { b.box(0, 0.1, -8, 26, 1.1, 10, 'floor'); b.box(-13, 0.1, -8, 0.3, 9, 14, 'plasterY'); b.box(13, 0.1, -8, 0.3, 9, 14, 'plasterY'); b.box(-11.8, 0.1, -2.5, 1.4, 0.4, 1, 'concrete'); b.box(-11.8, 0.1, -2.9, 1.4, 0.8, 0.4, 'concrete'); });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) if (rng.chance(0.55)) b.prop('chair', -9 + i * 2.2, 0.5 + r * 1.7, 2);
    crate(b, 9, -9, 1.2); crate(b, 10.2, -9.5, 1.2); b.loot('home', 8, 1.25, -7); b.loot('home', -17, 0.12, 10); b.loot('home', 17, 0.12, -10); table(b, -17, 2, 'home'); spot(b, 0, 0.1, 8); spot(b, 16, 0.1, 4); spot(b, -16, 0.1, -6); sign(b, 'ЕНЕРГЕТИК', 0, 11.9, 18.95); b.ladder(-22.4, -6, 3, 0, 11.4, 0.9);
  },
  store(b, rng, { text = 'УНІВЕРМАГ', w = 34, d = 20 }) {
    room(b, w, d, 5.2, 'plasterB', { gates: [{ side: 'front', at: 0, w: 3 }, { side: 'back', at: w / 2 - 4, w: 1.6 }], win: 4, y0: 0.5, y1: 3.6, step: 5 });
    for (let i = 0; i < Math.floor(w / 6); i++) for (const z of [-d / 4, d / 8]) if (rng.chance(0.8)) shelf(b, -w / 2 + 3 + i * 6, z, 'z', 'shop'); for (const s of [-1, 1]) b.prop('counter', s * 6, d / 2 - 3, 0, [0.7, 0.95, 2.4]); b.loot('shop', 6, 1.05, d / 2 - 3); fridge(b, -w / 2 + 1, -d / 2 + 0.8); fridge(b, -w / 2 + 1.8, -d / 2 + 0.8); crate(b, w / 2 - 1.5, -2); spot(b, 3, 0.1, 0); spot(b, -8, 0.1, 2); sign(b, text, 0, 4.2, d / 2 + 0.22); b.ladder(-w / 2 - 0.4, -d / 4, 3, 0, 5.6, 0.9);
  },
  pool(b) { // басейн «Лазурний»
    room(b, 36, 22, 8.5, 'tileW', { gates: [{ side: 'front', at: -14, w: 1.8 }, { side: 'left', at: 4, w: 1.6 }], win: 4.4, y0: 1.2, y1: 7.4, step: 5, floor: 'tileW' });
    // Чаша: бортик вище за підлогу, бо земля під будівлею суцільна
    inner(b, () => { b.box(2, 0.1, 5.2, 27, 1.2, 0.5, 'tileW'); b.box(2, 0.1, -7.2, 27, 1.2, 0.5, 'tileW'); b.box(-11.4, 0.1, -1, 0.5, 1.2, 12.6, 'tileW'); b.box(15.4, 0.1, -1, 0.5, 1.2, 12.6, 'tileW'); for (const z of [-5.5, 3.5]) b.box(-12, 0.1, z, 0.8, 0.45, 1.6, 'tileW'), b.box(-11.9, 0.1, z, 0.5, 0.85, 1.6, 'tileW'); for (let i = 1; i < 5; i++) b.box(2, 0.1, -7.2 + i * 2.5, 25, 0.02, 0.18, 'sign'); b.box(13.8, 0.1, -1, 0.3, 4.6, 0.3, 'trim'); b.box(12.6, 4.6, -1, 3, 0.12, 0.7, 'trim'); });
    b.loot('home', 0, 0.14, 0); b.loot('medical', 16.8, 0.14, 8); spot(b, 6, 0.1, 0); spot(b, -15, 0.1, -6);
  },
  works(b, rng, { w = 60, d = 24, h = 8, mat = 'brick', loot = 'garage' }) {
    room(b, w, d, h, mat, { gates: [{ side: 'front', at: -w / 4, w: 4.6, h: 4.4 }, { side: 'front', at: w / 4, w: 4.6, h: 4.4 }, { side: 'back', at: 0, w: 1.6 }], win: 4, y0: h * 0.45, y1: h * 0.85, step: 6 });
    for (let i = 1; i < w / 10; i++) for (const z of [-d / 6, d / 6]) b.box(-w / 2 + i * 10, 0.1, z, 0.5, h, 0.5, 'concrete');
    for (let i = 0; i < w / 7; i++) { const x = -w / 2 + 4 + i * 7, q = rng.int(0, 4); if (q === 0) workbench(b, x, -d / 2 + 0.8, 0, loot); else if (q === 1) { crate(b, x, -d / 2 + 1.2); crate(b, x + 1.2, -d / 2 + 1.1); b.loot(loot, x, 1.12, -d / 2 + 1.2); } else if (q === 2) { shelf(b, x, -d / 2 + 0.6, 'x', loot); } else { barrel(b, x, -d / 2 + 0.8); b.loot(loot, x + 1, 0.12, -d / 2 + 1.4); } }
    b.prop('tyres', -w / 2 + 1, 4, 0, [0.7, 0.9, 0.7]); b.ladder(w / 2 + 0.4, d / 2 - 2, 1, 0, h + 0.4, 0.9); if (rng.chance(0.5)) b.loot(loot, w / 2 - 6, h + 0.42, 2); spot(b, 0, 0.1, 0); spot(b, w / 3, 0.1, 3); spot(b, -w / 3, 0.1, -3);
  },
  firehouse(b, rng) {
    room(b, 30, 14, 6, 'brick', { gates: [-10, -3.5, 3].map((at) => ({ side: 'front', at, w: 4, h: 4.2 })).concat([{ side: 'front', at: 11, w: 1.4 }]), win: 1.8, y0: 1.2, y1: 2.8 }); inner(b, () => b.box(7, 0.1, 0, 0.2, 6, 13.72, 'plasterW'));
    b.box(17.4, 0, -3, 4.2, 16, 4.2, 'brick'); b.box(17.35, 16, -3, 4.7, 0.4, 4.8, 'concrete'); b.ladder(20, -3, 1, 0, 16.4, 0.9); b.loot('military', 17, 16.42, -3.6); workbench(b, -6, -6.2, 0, 'garage'); shelf(b, 0, -6.6, 'x', 'garage'); b.prop('locker', 6.6, -2, 3, [1.2, 1.9, 0.5]); bed(b, 9, -5); bed(b, 12, -5); b.loot('medical', 11, 0.12, 0); b.loot('garage', -12, 0.12, 0); spot(b, 0, 0.1, 0);
  },
  station(b, rng) { // вокзал
    room(b, 26, 10, 5, 'plasterY', { gates: [{ side: 'front', at: 0, w: 2 }, { side: 'back', at: 0, w: 2 }], win: 1.8, y0: 1, y1: 3.4, step: 4 }); b.roof(26, 10, 5.4, 2.4, 'roofG', 0.5);
    for (const x of [-9, -5, 5, 9]) solid(b, 'bench', x, 1.5, 0, [1.5, 0.45, 0.5]); b.prop('counter', -11, -3, 1, [0.7, 0.95, 2.4]); shelf(b, 11.8, -3, 'z', 'home'); b.loot('home', 5, 0.7, 1.5); b.loot('home', -11, 1.05, -3); spot(b, 4, 0.1, -2); sign(b, 'ЯНІВ', 0, 4.1, 5.22);
  },
  church(b) {
    room(b, 9, 16, 6, 'plasterW', { gates: [{ side: 'front', at: 0, w: 1.7 }], win: 0.9, y0: 1.6, y1: 3.8, step: 4, floor: 'floor' }); b.roof(9, 16, 6.4, 2.6, 'roofG', 0.4); b.box(0, 6.4, -2, 4.4, 5, 4.4, 'plasterW'); b.box(0, 0, 8.2, 3.4, 0.1, 3, 'concrete'); b.prop('dome', 0, -2, 0, null, 11.4); b.prop('dome', 0, 6, 0, null, 8.4);
    for (const s of [-1, 1]) { solid(b, 'bench', s * 2.4, 1, 0, [1.5, 0.45, 0.5]); solid(b, 'bench', s * 2.4, 3, 0, [1.5, 0.45, 0.5]); } b.prop('rug', 0, 0, 1); b.loot('medical', 0.6, 0.12, -6.5); b.b.h = 18;
  },
  reactor(b, rng, { w = 70, d = 56, h = 46, mat = 'panel' }) { // глуха коробка реакторного блока
    b.box(0, -2, 0, w, h + 2, d, mat); b.box(0, h, 0, w * 0.5, 14, d * 0.45, mat); b.box(0, h * 0.5, 0, w + 0.5, 0.8, d + 0.5, 'trim'); b.box(0, h - 1, 0, w + 0.5, 1, d + 0.5, 'trim'); b.b.h = h + 14; b.b.w = w; b.b.d = d;
  },
  sarcophagus(b) { // об'єкт «Укриття»: каскадна стіна, контрфорси, похилий верх
    b.b.w = 96; b.b.d = 78; b.b.h = 60; b.box(0, -2, 4, 92, 30, 62, 'rust'); b.box(4, 28, 2, 72, 16, 50, 'rust'); b.box(8, 44, 0, 48, 12, 34, 'metal');
    for (let i = 0; i < 4; i++) b.box(0, -2, -28 - i * 3.2, 92, 26 - i * 6.2, 3.4, 'concrete'); for (let i = 0; i < 8; i++) { b.box(-44 + i * 12.6, -2, 36.4, 3.2, 36, 3.6, 'metal'); b.box(-47.4, -2, -20 + i * 7, 3, 34, 2.6, 'metal'); }
  },
  turbines(b, rng) { // машинна зала: 480 м
    const w = 480, d = 40, h = 26; b.b.w = w; b.b.d = d; base(b, w, d); b.b.h = h;
    const G = [-200, -100, 0, 100, 200], holes = []; for (let i = 0; i < 40; i++) { const at = -234 + i * 12; holes.push(G.some((g) => Math.abs(g - at) < 7) ? null : { at, w: 8, y0: 11, y1: 21 }); }
    facade(b, 'x', d / 2, -w / 2, w / 2, 0.1, h, [...holes.filter(Boolean), ...G.map((at) => ({ at, w: 5, y0: 0, y1: 5, bare: true }))], 'panel', 0.5); facade(b, 'x', -d / 2, -w / 2, w / 2, 0.1, h, G.map((at) => ({ at: at + 30, w: 2, y0: 0, y1: 2.4, bare: true })), 'panel', 0.5);
    for (const s of [-1, 1]) facade(b, 'z', s * w / 2, -d / 2 - 0.25, d / 2 + 0.25, 0.1, h, [{ at: 0, w: 6, y0: 0, y1: 5.5, bare: true }], 'panel', 0.5); b.box(0, h + 0.1, 0, w + 1, 0.8, d + 1, 'concrete');
    for (const g of G) { b.door(g, d / 2, 0, 1); b.door(g + 30, -d / 2, 0, -1); }
    inner(b, () => { for (let i = 0; i < 25; i++) for (const s of [-1, 1]) b.box(-234 + i * 19.5, 0.1, s * 17.6, 1, h, 1, 'rust'); for (const s of [-1, 1]) b.box(0, 19, s * 17.2, w - 2, 1, 1.2, 'rust'); });
    for (let i = 0; i < 8; i++) { const x = -205 + i * 58; solid(b, 'turbine', x, 0, 0, [34, 4.6, 7]); for (const [q, z] of [[-14, 11], [6, -12], [18, 12]]) { const r = rng.int(0, 3); if (r === 0) { crate(b, x + q, z); b.loot('military', x + q, 1.12, z); } else if (r === 1) workbench(b, x + q, z, 0, 'garage'); else if (r === 2) { barrel(b, x + q, z); b.loot('garage', x + q + 1, 0.12, z); } else shelf(b, x + q, z, 'x', 'garage'); } if (i % 2) spot(b, x + 12, 0.1, 10); }
  },
  stack(b, rng, { h = 130, r = 5 }) { b.prop(`stack:${h}:${r}`, 0, 0, 0, null, 0); b.b.h = h; b.b.w = b.b.d = r * 2; b.b.far = true; b.b.posts = [[0, 0, r, h]]; },
  cooling(b, rng, { h = 92, full = true }) { // недобудована градирня: колони по колу й оболонка
    b.b.w = b.b.d = 96; b.b.h = h; b.prop(full ? 'cooling' : 'coolingcut', 0, 0, 0, null, 0); b.b.posts = []; for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; if (i % 11 < 2) continue; b.b.posts.push([Math.cos(a) * 46, Math.sin(a) * 46, 1.1, 9]); }
    for (let i = 0; i < 6; i++) b.loot('military', Math.cos(i * 1.05) * (8 + i * 4), 0.1, Math.sin(i * 1.05) * (8 + i * 4));
  },
  wheel(b) { b.prop('ferris', 0, 0, 0, null, 0); b.b.h = 27; b.b.w = 27; b.b.d = 6; b.b.far = true; b.box(0, 0, 0, 9, 0.5, 7, 'concrete'); b.b.posts = [[-3.4, 2.4, 0.3, 13], [3.4, 2.4, 0.3, 13], [-3.4, -2.4, 0.3, 13], [3.4, -2.4, 0.3, 13]]; },
  dodgems(b, rng) { b.box(0, -0.6, 0, 20, 0.8, 13, 'concrete'); for (const x of [-9.6, 0, 9.6]) for (const z of [-6, 6]) b.box(x, 0.2, z, 0.18, 4, 0.18, 'trim'); b.box(0, 4.2, 0, 20.4, 0.14, 13.4, 'rust'); for (const s of [-1, 1]) { b.box(0, 0.2, s * 6.1, 19, 0.35, 0.2, 'wood'); } for (let i = 0; i < 6; i++) solid(b, 'dodgem', -7 + i * 2.8, rng.range(-3.6, 3.6), rng.int(0, 3), [1.1, 0.9, 1.5], 0.2); b.loot('home', 3, 0.24, 0); b.b.h = 4.4; b.b.w = 20; b.b.d = 13; },
  swings(b) { b.prop('swings', 0, 0, 0, null, 0); b.b.posts = [[-3, 0, 0.12, 3], [3, 0, 0.12, 3]]; b.b.w = 7; b.b.d = 3; },
  stand(b, rng, { w = 70 }) { for (let i = 0; i < 7; i++) b.box(0, -0.4, -i * 0.9, w, 0.8 + i * 0.42, 0.9, i % 2 ? 'concrete' : 'trim'); b.box(0, -0.4, -7, w, 7, 0.4, 'concrete'); b.b.h = 7; b.b.w = w; b.b.d = 8; b.loot('home', 5, 2, -2.7); },
  goal(b) { b.prop('goal', 0, 0, 0, null, 0); b.b.posts = [[-3.7, 0, 0.08, 2.4], [3.7, 0, 0.08, 2.4]]; b.b.w = 8; b.b.d = 2; },
  bridge(b, rng, { deck }) { // настил рівно під ногами, поручні, опори; боки глухі, щоб не виринути крізь настил
    const L = deck.axis === 'x', w = deck.x1 - deck.x0, d = deck.z1 - deck.z0, y = deck.y - b.b.y; b.b.w = w; b.b.d = d; b.box(0, y - 0.9, 0, w, 0.9, d, 'asphalt');
    for (const s of [-1, 1]) { const X = L ? 0 : s * (w / 2 - 0.2), Z = L ? s * (d / 2 - 0.2) : 0; b.box(X, y, Z, L ? w : 0.3, 0.25, L ? 0.3 : d, 'concrete'); b.box(X, y + 0.95, Z, L ? w : 0.1, 0.1, L ? 0.1 : d, 'rust'); for (let t = 0; t <= (L ? w : d); t += 4) b.box(L ? t - w / 2 : X, y, L ? Z : t - d / 2, 0.1, 1, 0.1, 'rust'); const g = b.box(X, y - 14, Z, L ? w : 0.4, 13.2, L ? 0.4 : d, 'hidden'); g.stuff = 'concrete'; }
    for (let t = 18; t < (L ? w : d); t += 32) b.box(L ? t - w / 2 : 0, y - 14, L ? 0 : t - d / 2, L ? 2 : w - 1.5, 13.2, L ? d - 1.5 : 2, 'concrete');
  },
  wagon(b, rng, { open = false }) {
    b.prop(open ? 'wagonopen' : 'wagon', 0, 0, 0, null, 0); const H = b.box(0, 0.7, 0, 13.4, open ? 1.4 : 3, 2.9, 'hidden'); H.prop = b.b.props[0]; H.stuff = 'metal'; b.b.w = 14; b.b.d = 3.2; b.b.h = 3.6; b.loot('garage', rng.range(-5, 5), 0.05, 2.3);
  },
  checkpoint(b, rng) {
    for (const s of [-1, 1]) { b.box(s * 8, 0, 0, 5, 2.7, 3.4, 'plasterW'); b.box(s * 8, 2.7, 0, 5.6, 0.2, 4, 'roofG'); for (const k of [-1, 1]) solid(b, 'sandbags', s * 6.5, k * 5.6, 0, [2.6, 0.95, 0.6], 0); } b.prop('barrier', 0, 2.6, 0, null, 0); for (const s of [-1, 1]) b.prop('radsign', s * 5, 9, 0, null, 0);
    crate(b, 11.6, 0, 0); crate(b, 11.7, 1.3, 0); b.loot('military', 11.6, 1.02, 0); b.loot('military', -11.4, 0.05, 1); b.loot('military', 6.6, 0.05, -4); b.loot('medical', -7, 0.05, 3); b.b.w = 26; b.b.d = 12; b.b.h = 3;
  },
  busstop(b) { b.box(0, -0.4, 0, 5.1, 0.5, 2.5, 'concrete'); b.box(0, 0, -1.1, 5, 2.4, 0.2, 'tileB'); b.box(-2.4, 0, 0, 0.2, 2.4, 2.4, 'tileB'); b.box(2.4, 0, 0, 0.2, 2.4, 2.4, 'tileB'); b.box(0, 2.4, 0.2, 5.6, 0.18, 3, 'concrete'); solid(b, 'bench', 0, -0.6, 0, [1.5, 0.45, 0.5]); b.loot('home', 1.6, 0.12, 0.2); b.b.w = 5.6; b.b.d = 3; b.b.h = 2.6; },
  monument(b, rng, { kind = 'star' }) { b.box(0, -0.5, 0, 6, 1.1, 6, 'concrete'); b.box(0, 0.6, 0, 2.4, 1.2, 2.4, 'concrete'); b.prop(kind === 'angel' ? 'angel' : 'obelisk', 0, 0, 0, null, 1.8); b.b.posts = [[0, 0, 0.7, 7]]; b.b.w = b.b.d = 6; b.b.h = 8; },
  watchtower,
  bags(b) { solid(b, 'sandbags', 0, 0, 0, [2.6, 0.95, 0.6], 0); b.b.w = 3; b.b.d = 1; },
  welcome(b, rng, { text, year }) { b.box(0, -0.4, 0, 8, 1.2, 1.4, 'concrete'); b.box(-2.6, 0.8, 0, 0.5, 4, 0.5, 'trim'); b.box(0.4, 0.8, 0, 6.2, 2, 0.35, 'plasterW'); sign(b, text, 0.4, 1.5, 0.2); sign(b, year, 0.4, 0.95, 0.2); b.b.w = 8; b.b.d = 2; b.b.h = 5; },
  townsign(b, rng, { text }) { b.prop('signposts', 0, 0, 0, null, 0); sign(b, text, 0, 1.75, 0.08); b.b.posts = [[-1.5, 0, 0.08, 2.4], [1.5, 0, 0.08, 2.4]]; b.b.w = 4; b.b.d = 0.5; },
  pylon(b) { b.prop('pylon', 0, 0, 0, null, 0); b.b.h = 34; b.b.w = b.b.d = 7; b.b.posts = [[-2.4, -2.4, 0.25, 12], [2.4, -2.4, 0.25, 12], [-2.4, 2.4, 0.25, 12], [2.4, 2.4, 0.25, 12]]; b.b.far = true; },
  ruin(b, rng) { // стіни без даху
    const m = rng.pick(['brick', 'plasterW', 'wood']); b.shell(8, 6, 2.6, m); b.b.boxes.splice(1, 1); b.wall('x', 3, -4, 4, 2.6, [DOOR(-1.5), WIN(1.8)], m); b.wall('x', -3, -4, 1, 1.6, [], m); b.wall('z', -4, -3, 3, 2.6, [WIN(0)], m); b.wall('z', 4, -1, 3, 2.1, [], m); b.door(-1.5, 3, 0, 1); b.prop('junk', 1, 0, 1); b.prop('junk', -2, -1.6, 0); b.loot('home', 0.4, 0.12, 1); b.loot('farm', -3, 0.12, -2);
  },
  mound(b) { b.prop('mound', 0, 0, 0, null, 0); b.prop('radsign', 0, 3.2, 0, null, 0); b.b.w = 9; b.b.d = 7; },
};
