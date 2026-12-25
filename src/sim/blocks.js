import { BREAK } from './config.js';
import { Builder, DOOR, WIN, barrel, bed, crate, fridge, shelf, stove, table, wardrobe, workbench } from './worldgen.js';

/*
 * Багатоповерхівки й особливі будівлі Зони. Двері дивляться на локальний +z. Усе, до чого можна зайти, складено зі справжніх стін.
 * inner у коробки: видно лише зблизька. slim у будівлі: вікна малюються однією рамою, а не шістьма брусками.
 */
export const FLOOR = 3;

const inner = (b, f) => { const n = b.b.boxes.length; f(); for (const o of b.b.boxes.slice(n)) o.inner = true; };
const lift = (b, y, f) => { b.b.y += y; f(); b.b.y -= y; };
/** Стіна з отворами {at, w, y0, y1, door, bare} без рам; шибки додаються до panes. Довга стіна з однаковими вікнами складається зі смуг. */
export function facade(b, axis, fixed, from, to, y, h, holes, mat, t = 0.25) {
  const seg = (a, c, y0, y1) => { if (c - a < 0.02 || y1 - y0 < 0.02) return; const m = (a + c) / 2; if (axis === 'x') b.box(m, y + y0, fixed, c - a, y1 - y0, t, mat); else b.box(fixed, y + y0, m, t, y1 - y0, c - a, mat); };
  const list = [...holes].sort((p, q) => p.at - q.at), one = list.length > 1 && list.every((o) => o.y0 === list[0].y0 && o.y1 === list[0].y1);
  if (one) { seg(from, to, 0, list[0].y0); seg(from, to, list[0].y1, h); }
  let cur = from;
  for (const o of list) {
    const a = o.at - o.w / 2, c = o.at + o.w / 2; if (one) seg(cur, a, o.y0, o.y1); else { seg(cur, a, 0, h); seg(a, c, 0, o.y0); seg(a, c, o.y1, h); }
    if (!o.bare && o.y0 > 0) { const [x, z] = axis === 'x' ? b.rotXZ(o.at, fixed) : b.rotXZ(fixed, o.at); b.b.panes.push({ x, y: b.b.y + y + (o.y0 + o.y1) / 2, z, w: o.w, h: o.y1 - o.y0, rot: b.b.rot * Math.PI / 2 + (axis === 'x' ? 0 : Math.PI / 2) }); }
    cur = c;
  }
  if (one) seg(cur, to, list[0].y0, list[0].y1); else seg(cur, to, 0, h);
}
const W = (at, w = 1.5, y0 = 0.9, y1 = 2.3) => ({ at, w, y0, y1 }), D = (at, w = 0.95) => ({ at, w, y0: 0, y1: 2.1 });

/** Сходи на поверх: майданчик біля фасаду (z = zf), два марші вглиб. Глибина 4.18. */
export const STAIR = { half: 1.35, land: 1.6, deep: 4.18 };
function flight(b, sx, zf, y) {
  const S = STAIR; for (let i = 1; i <= 4; i++) { b.box(sx - 0.69, y + 0.3 * (i - 1), zf - S.land - 0.32 * (i - 0.5), 1.3, 0.3, 0.32, 'concrete'); b.box(sx + 0.69, y + 1.5 + 0.3 * (i - 1), zf - 2.88 + 0.32 * (i - 0.5), 1.3, 0.3, 0.32, 'concrete'); }
  b.box(sx, y + 1.3, zf - 3.53, S.half * 2, 0.2, 1.3, 'concrete'); b.box(sx, y, zf - 2.24, 0.07, 2.6, 1.28, 'paintG');
}
/** Вихід сходів на дах. */
function hut(b, sx, zf, y, mat) {
  const S = STAIR, z = zf - S.deep / 2, w = S.half * 2 + 0.3; b.box(sx, y, zf - 0.02, w, 2.4, 0.2, mat); b.box(sx, y, zf - S.deep, w, 2.4, 0.2, mat); b.box(sx - S.half - 0.05, y, z, 0.2, 2.4, S.deep, mat); b.box(sx + S.half + 0.05, y, zf - 2.9, 0.2, 2.4, S.deep - 2.6 + 0.9, mat); b.box(sx, y + 2.4, z, w + 0.3, 0.15, S.deep + 0.4, 'concrete');
}
/** Перекриття з отворами під сходи. stairs: x середини кожного маршу. */
function slab(b, w, d, y, stairs, th = 0.2, mat = 'concrete') {
  const S = STAIR, back = d / 2 - S.deep; b.box(0, y - th, (back - d / 2) / 2, w, th, back + d / 2, mat); let cur = -w / 2;
  for (const sx of stairs) { const a = sx - S.half; b.box((cur + a) / 2, y - th, (back + d / 2) / 2, a - cur, th, S.deep, mat); b.box(sx, y - th, d / 2 - S.land / 2, S.half * 2, th, S.land, mat); cur = sx + S.half; }
  b.box((cur + w / 2) / 2, y - th, (back + d / 2) / 2, w / 2 - cur, th, S.deep, mat);
}
function base(b, w, d, floor = 'concrete') {
  b.b.w = w; b.b.d = d; b.b.slim = true; b.box(0, -1.9, 0, w + 0.3, 2, d + 0.3, floor);
  const [ax, az] = b.rotXZ(-w / 2, -d / 2), [bx, bz] = b.rotXZ(w / 2, d / 2); b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }; b.b.spots = [];
}
const spot = (b, x, y, z) => { const [wx, wz] = b.rotXZ(x, z); b.b.spots.push([wx, b.b.y + y, wz]); };
const parapet = (b, w, d, y, mat, h = 0.7) => { for (const s of [-1, 1]) { b.box(0, y, s * (d / 2), w + 0.3, h, 0.25, mat); b.box(s * (w / 2), y, 0, 0.25, h, d - 0.25, mat); } };

/** Житлова панелька: під'їзди по 15 м, по дві квартири на поверсі. */
export function panel(b, rng, { floors = 5, sections = 3, mat = 'panel' }) {
  const w = sections * 15, d = 12, H = FLOOR, S = STAIR, zf = d / 2, back = zf - S.deep, mid = Array.from({ length: sections }, (_, i) => (i + 0.5) * 15 - w / 2); base(b, w, d); b.b.paper = 'plasterB'; b.b.h = floors * H + 0.8;
  for (let f = 0; f < floors; f++) {
    const y = f * H + 0.1;
    facade(b, 'x', zf, -w / 2, w / 2, y, H, mid.flatMap((s) => [W(s - 4.4), f ? W(s, 1.2) : { at: s, w: 1.25, y0: 0, y1: 2.2, door: true }, W(s + 4.4)]), mat);
    facade(b, 'x', -zf, -w / 2, w / 2, y, H, mid.flatMap((s) => [W(s - 5.6), W(s - 2.1), W(s + 2.1), W(s + 5.6)]), mat);
    for (const s of [-1, 1]) b.box(s * w / 2, y, 0, 0.25, H, d, mat);
    if (f) { slab(b, w, d, y, mid); for (const s of mid) for (const k of [-4.4, 4.4]) { b.box(s + k, y - 0.15, zf + 0.6, 2.8, 0.15, 1.1, 'concrete'); b.box(s + k, y, zf + 1.12, 2.8, 0.95, 0.08, 'balcony'); } }
    inner(b, () => {
      mid.forEach((s, si) => {
        flight(b, s, zf, y);
        for (const k of [-1, 1]) {
          const x = s + k * S.half; facade(b, 'z', x, back, zf, y, H - 0.2, [D(zf - 0.85)], 'paintG', 0.14);
          facade(b, 'x', back, Math.min(x, s + k * 7.4), Math.max(x, s + k * 7.4), y, H - 0.2, [D(s + k * 2.6)], 'plasterW', 0.12); facade(b, 'z', s + k * 4.2, -zf, back, y, H - 0.2, [D(-0.4)], 'plasterW', 0.12);
        }
        b.box(s, y, back, S.half * 2, H - 0.2, 0.14, 'paintG'); b.box(s, y, (back - zf) / 2, 0.16, H - 0.2, back + zf, 'plasterW'); if (si) b.box(s - 7.5, y, 0, 0.18, H - 0.2, d - 0.3, 'plasterW');
      });
    });
    // Квартири: у частині лишилися меблі
    lift(b, f * H, () => mid.forEach((s) => { for (const k of [-1, 1]) {
      if (rng.chance(0.4)) { bed(b, s + k * 6.6, -4.7); wardrobe(b, s + k * 3.9 - k * 0.4, -5.5, 0); if (rng.chance(0.5)) shelf(b, s + k * 7.05, -0.6, 'z', 'home'); b.loot('home', s + k * 6.5, 0.12, -2.6); }
      if (rng.chance(0.4)) { stove(b, s + k * 6.9, 5.4); if (rng.chance(0.5)) fridge(b, s + k * 6.9, 2.4); table(b, s + k * 4.2, 3.3, 'home', rng.chance(0.6)); } else b.loot('home', s + k * 5, 0.12, 3.6);
      if (rng.chance(0.3)) { b.prop('rug', s + k * 2.4, -2.6, 0); b.prop('sofa', s + k * 0.75, -2.6, k > 0 ? 1 : 3, [1.9, 0.75, 0.85]); }
      if (rng.chance(0.12)) spot(b, s + k * 3, 0.1, -2);
    } }));
  }
  const top = floors * H + 0.1; slab(b, w, d, top + 0.1, mid.slice(0, 1).length ? [mid[0]] : [], 0.3); parapet(b, w, d, top + 0.1, mat); hut(b, mid[0], zf, top + 0.1, mat); if (floors > 8) b.box(mid.at(-1), top + 0.1, 0, 5, 2.6, 4, mat);
  for (const s of mid) { b.door(s, zf, 0, 1); b.box(s, 2.75, zf + 0.85, 2.6, 0.15, 1.7, 'concrete'); }
}
/** Громадська будівля: коридор посередині, кімнати обабіч. use: school, hospital, hotel, office, barracks. */
export function hall(b, rng, { floors = 3, bays = 7, mat = 'plasterY', use = 'office' }) {
  const w = bays * 6, d = 14.4, H = 3.3 - 0.3, S = STAIR, zf = d / 2, C = 1.2, back = zf - S.deep, X = (i) => (i + 0.5) * 6 - w / 2, st = bays > 5 ? [1, bays - 2] : [Math.floor(bays / 2)], sx = st.map((i) => X(i) - 1.4); base(b, w, d); b.b.paper = 'plasterW'; b.b.h = floors * H + 0.8;
  const T = { school: 'home', hospital: 'medical', hotel: 'home', office: 'home', barracks: 'military' }[use];
  for (let f = 0; f < floors; f++) {
    const y = f * H + 0.1, all = Array.from({ length: bays }, (_, i) => i);
    facade(b, 'x', zf, -w / 2, w / 2, y, H, all.map((i) => (st.includes(i) ? (f ? W(X(i) - 1.4, 1.4) : { at: X(i) - 1.4, w: 1.5, y0: 0, y1: 2.2, door: true }) : W(X(i), 3))), mat); facade(b, 'x', -zf, -w / 2, w / 2, y, H, all.map((i) => W(X(i), 3)), mat);
    for (const s of [-1, 1]) facade(b, 'z', s * w / 2, -zf, zf, y, H, [W(0, 1.2)], mat);
    if (f) slab(b, w, d, y, sx);
    inner(b, () => {
      for (const i of all) {
        if (st.includes(i)) { const s = X(i) - 1.4; flight(b, s, zf, y); b.box(s, y, back, S.half * 2, H - 0.2, 0.14, 'paintG'); b.box(s - 0.55, y, C, 3.7, H - 0.2, 0.14, 'paintG'); b.box(X(i) - 3, y, (zf + C) / 2, 0.14, H - 0.2, zf - C, 'paintG'); b.box(X(i) + 3, y, (zf + C) / 2, 0.14, H - 0.2, zf - C, 'paintG'); }
        else facade(b, 'x', C, X(i) - 3, X(i) + 3, y, H - 0.2, [D(X(i) + 1.9)], 'paintG', 0.14);
        facade(b, 'x', -C, X(i) - 3, X(i) + 3, y, H - 0.2, [D(X(i) - 1.9)], 'paintG', 0.14); if (i) { b.box(X(i) - 3, y, -(zf + C) / 2, 0.14, H - 0.2, zf - C, 'plasterW'); if (!st.includes(i) && !st.includes(i - 1)) b.box(X(i) - 3, y, (zf + C) / 2, 0.14, H - 0.2, zf - C, 'plasterW'); }
      }
    });
    lift(b, f * H, () => { for (const i of all) for (const k of [-1, 1]) {
      if (k > 0 && st.includes(i)) continue; const x = X(i), z = k * 4.4;
      if (rng.chance(0.55)) {
        if (use === 'school') { for (const q of [-1.6, 0.2]) { table(b, x + q, z - 0.3, T, false); b.prop('chair', x + q, z + 0.55, 2); } if (rng.chance(0.5)) shelf(b, x + 2.6, z, 'z', T); }
        else if (use === 'office') { table(b, x - 0.6, z + 0.5, T); if (rng.chance(0.6)) shelf(b, x - 2.6, z, 'z', T); if (rng.chance(0.4)) b.prop('locker', x + 2.55, z - 0.4 * k, 1, [1.2, 1.9, 0.5]); }
        else { bed(b, x - 2.3, k * 5.9); if (rng.chance(0.7)) bed(b, x + 0.2, k * 5.9); b.loot(T, x - 2.3, 0.62, k * 5.7); if (rng.chance(0.4)) (use === 'hotel' ? wardrobe(b, x + 2.3, k * 6.7, k > 0 ? 2 : 0) : b.prop('locker', x + 2.2, k * 6.75, k > 0 ? 2 : 0, [1.2, 1.9, 0.5])); if (use === 'hospital' && rng.chance(0.4)) table(b, x + 1, k * 3, T, false); }
      } else if (rng.chance(0.6)) b.loot(T, x + 0.4, 0.12, z);
      if (rng.chance(0.1)) spot(b, x, 0.1, z - k * 1.2);
    } });
  }
  const top = floors * H + 0.2; slab(b, w, d, top, [sx[0]], 0.3); parapet(b, w, d, top, mat); hut(b, sx[0], zf, top, mat);
  for (const s of sx) { b.door(s, zf, 0, 1); b.box(s, 2.8, zf + 1.1, 3, 0.16, 2.2, 'concrete'); }
}

/** Одноповерхова зала: магазини, цехи, басейн. holes: ворота. */
function room(b, w, d, h, mat, { gates = [], win = 0, y0 = 1, y1 = 2.6, floor = 'concrete', step = 5 } = {}) {
  base(b, w, d, floor); b.b.h = h; const row = (L) => (win ? Array.from({ length: Math.max(1, Math.floor(L / step)) }, (_, i, n = Math.max(1, Math.floor(L / step))) => ({ at: (i + 0.5) * L / n - L / 2, w: win, y0, y1 })) : []);
  const free = (l, side) => l.filter((o) => !gates.some((g) => g.side === side && Math.abs(g.at - o.at) < (g.w + o.w) / 2 + 0.3)), G = (side) => gates.filter((g) => g.side === side).map((g) => ({ at: g.at, w: g.w, y0: 0, y1: g.h ?? 2.3, bare: true }));
  facade(b, 'x', d / 2, -w / 2, w / 2, 0.1, h, [...free(row(w), 'front'), ...G('front')], mat, 0.3); facade(b, 'x', -d / 2, -w / 2, w / 2, 0.1, h, [...free(row(w), 'back'), ...G('back')], mat, 0.3);
  facade(b, 'z', -w / 2, -d / 2, d / 2, 0.1, h, [...free(row(d), 'left'), ...G('left')], mat, 0.3); facade(b, 'z', w / 2, -d / 2, d / 2, 0.1, h, [...free(row(d), 'right'), ...G('right')], mat, 0.3);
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
    crate(b, 9, -9, 1.2); crate(b, 10.2, -9.5, 1.2); b.loot('home', 8, 1.25, -7); b.loot('home', -17, 0.12, 10); b.loot('home', 17, 0.12, -10); table(b, -17, 2, 'home'); spot(b, 0, 0.1, 8); spot(b, 16, 0.1, 4); spot(b, -16, 0.1, -6); sign(b, 'ЕНЕРГЕТИК', 0, 11.9, 18.95);
  },
  store(b, rng, { text = 'УНІВЕРМАГ', w = 34, d = 20 }) {
    room(b, w, d, 5.2, 'plasterB', { gates: [{ side: 'front', at: 0, w: 3 }, { side: 'back', at: w / 2 - 4, w: 1.6 }], win: 4, y0: 0.5, y1: 3.6, step: 5 });
    for (let i = 0; i < Math.floor(w / 6); i++) for (const z of [-d / 4, d / 8]) if (rng.chance(0.8)) shelf(b, -w / 2 + 3 + i * 6, z, 'z', 'shop'); for (const s of [-1, 1]) b.prop('counter', s * 6, d / 2 - 3, 0, [0.7, 0.95, 2.4]); b.loot('shop', 6, 1.05, d / 2 - 3); fridge(b, -w / 2 + 1, -d / 2 + 0.8); fridge(b, -w / 2 + 1.8, -d / 2 + 0.8); crate(b, w / 2 - 1.5, -2); spot(b, 3, 0.1, 0); spot(b, -8, 0.1, 2); sign(b, text, 0, 4.2, d / 2 + 0.22);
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
    b.prop('tyres', -w / 2 + 1, 4, 0, [0.7, 0.9, 0.7]); spot(b, 0, 0.1, 0); spot(b, w / 3, 0.1, 3); spot(b, -w / 3, 0.1, -3);
  },
  firehouse(b, rng) {
    room(b, 30, 14, 6, 'brick', { gates: [-10, -3.5, 3].map((at) => ({ side: 'front', at, w: 4, h: 4.2 })).concat([{ side: 'front', at: 11, w: 1.4 }]), win: 1.8, y0: 1.2, y1: 2.8 }); inner(b, () => b.box(7, 0.1, 0, 0.2, 5.9, 13.6, 'plasterW'));
    b.box(17.4, 0, -3, 4.2, 16, 4.2, 'brick'); b.box(17.4, 16, -3, 4.8, 0.4, 4.8, 'concrete'); workbench(b, -6, -6.2, 0, 'garage'); shelf(b, 0, -6.6, 'x', 'garage'); b.prop('locker', 6.6, -2, 3, [1.2, 1.9, 0.5]); bed(b, 9, -5); bed(b, 12, -5); b.loot('medical', 11, 0.12, 0); b.loot('garage', -12, 0.12, 0); spot(b, 0, 0.1, 0);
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
    for (const s of [-1, 1]) facade(b, 'z', s * w / 2, -d / 2, d / 2, 0.1, h, [{ at: 0, w: 6, y0: 0, y1: 5.5, bare: true }], 'panel', 0.5); b.box(0, h + 0.1, 0, w + 1, 0.8, d + 1, 'concrete');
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
  duga(b, rng, { n = 11, step = 45, h = 146 }) { // щогли з вібраторами
    const w = (n - 1) * step; b.b.w = w; b.b.d = 40; b.b.h = h; b.b.far = true; b.prop(`duga:${n}:${step}:${h}`, 0, 0, 0, null, 0); b.b.posts = []; for (let i = 0; i < n; i++) for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6], [0, -20]]) b.b.posts.push([-w / 2 + i * step + x, z, 0.42, h]); for (let i = 0; i < n; i++) { b.box(-w / 2 + i * step, -1, 0, 6, 1.5, 6, 'concrete'); if (i % 3 === 1) b.loot('military', -w / 2 + i * step + 4, 0.1, 5); }
  },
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
  busstop(b) { b.box(0, -0.4, 0, 5, 0.5, 2.4, 'concrete'); b.box(0, 0, -1.1, 5, 2.4, 0.2, 'tileB'); b.box(-2.4, 0, 0, 0.2, 2.4, 2.4, 'tileB'); b.box(2.4, 0, 0, 0.2, 2.4, 2.4, 'tileB'); b.box(0, 2.4, 0.2, 5.6, 0.18, 3, 'concrete'); solid(b, 'bench', 0, -0.6, 0, [1.5, 0.45, 0.5]); b.loot('home', 1.6, 0.12, 0.2); b.b.w = 5.6; b.b.d = 3; b.b.h = 2.6; },
  monument(b, rng, { kind = 'star' }) { b.box(0, -0.5, 0, 6, 1.1, 6, 'concrete'); b.box(0, 0.6, 0, 2.4, 1.2, 2.4, 'concrete'); b.prop(kind === 'angel' ? 'angel' : 'obelisk', 0, 0, 0, null, 1.8); b.b.posts = [[0, 0, 0.7, 7]]; b.b.w = b.b.d = 6; b.b.h = 8; },
  watchtower(b) { b.prop('tower', 0, 0, 0, null, 0); for (const i of [-1.1, 1.1]) for (const j of [-1.1, 1.1]) Object.assign(b.box(i, 0, j, 0.2, 4.2, 0.2, 'hidden'), { prop: b.b.props[0], stuff: 'wood' }); b.b.w = b.b.d = 3; },
  bags(b) { solid(b, 'sandbags', 0, 0, 0, [2.6, 0.95, 0.6], 0); b.b.w = 3; b.b.d = 1; },
  welcome(b, rng, { text, year }) { b.box(0, -0.4, 0, 8, 1.2, 1.4, 'concrete'); b.box(-2.6, 0.8, 0, 0.5, 4, 0.5, 'trim'); b.box(0.4, 0.8, 0, 6.2, 2, 0.35, 'plasterW'); sign(b, text, 0.4, 1.5, 0.2); sign(b, year, 0.4, 0.95, 0.2); b.b.w = 8; b.b.d = 2; b.b.h = 5; },
  townsign(b, rng, { text }) { b.prop('signposts', 0, 0, 0, null, 0); sign(b, text, 0, 1.75, 0.08); b.b.posts = [[-1.5, 0, 0.08, 2.4], [1.5, 0, 0.08, 2.4]]; b.b.w = 4; b.b.d = 0.5; },
  pylon(b) { b.prop('pylon', 0, 0, 0, null, 0); b.b.h = 34; b.b.w = b.b.d = 7; b.b.posts = [[-2.4, -2.4, 0.25, 12], [2.4, -2.4, 0.25, 12], [-2.4, 2.4, 0.25, 12], [2.4, 2.4, 0.25, 12]]; b.b.far = true; },
  ruin(b, rng) { // стіни без даху
    const m = rng.pick(['brick', 'plasterW', 'wood']); b.shell(8, 6, 2.6, m); b.b.boxes.splice(1, 1); b.wall('x', 3, -4, 4, 2.6, [DOOR(-1.5), WIN(1.8)], m); b.wall('x', -3, -4, 1, 1.6, [], m); b.wall('z', -4, -3, 3, 2.6, [WIN(0)], m); b.wall('z', 4, -1, 3, 2.1, [], m); b.door(-1.5, 3, 0, 1); b.prop('junk', 1, 0, 1); b.prop('junk', -2, -1.6, 0); b.loot('home', 0.4, 0.12, 1); b.loot('farm', -3, 0.12, -2);
  },
  mound(b) { b.prop('mound', 0, 0, 0, null, 0); b.prop('radsign', 0, 3.2, 0, null, 0); b.b.w = 9; b.b.d = 7; },
};
export const breaksHere = (type) => !!BREAK[type];
