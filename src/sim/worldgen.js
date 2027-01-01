import { ROCK } from './offroad.js';
import { doorCols } from './doors.js';
import { adopt, placeOrchard, sowWild } from './wild.js';
import { canOpen, inward } from './windows.js';
import { BREAK, DOORS, WORLD, LOOT } from './config.js';
import { SAFES, placeStores } from './boxes.js';
import { Terrain } from './terrain.js';
import { Colliders } from './physics.js';
import { makeRng, fbm, hash2 } from './rng.js';

const PLACES = [
  { name: 'Соснівка', kind: 'village', x: 30, z: -50, r: 72, axis: 'x', rows: 5 },
  { name: 'Рибальське', kind: 'village', x: -250, z: 185, r: 58, axis: 'z', rows: 4 },
  { name: 'Верхній Яр', kind: 'village', x: 225, z: 195, r: 58, axis: 'x', rows: 4 },
  { name: 'Військова частина', kind: 'military', x: 195, z: -235, r: 56 },
  { name: 'Ферма', kind: 'farm', x: -235, z: -150, r: 42 },
  { kind: 'cabin', x: -70, z: 175, r: 13 },
  { kind: 'cabin', x: 45, z: -315, r: 13 },
  { kind: 'cabin', x: 320, z: -20, r: 13 },
  { kind: 'cabin', x: -330, z: 20, r: 13 },
  { kind: 'cabin', x: -110, z: -285, r: 13 },
  { kind: 'cabin', x: 60, z: 310, r: 13 },
  { name: 'Заправка', kind: 'station', x: 122, z: 62, r: 24 },
];
const ROADS = [[0, 1], [0, 3], [0, 4], [1, 5], [2, 7], [4, 8], [0, 11], [11, 2]];

// ---------- будівлі ----------
/** Побита (ruin:bed) чи перекинута (fallen:chair) річ ламається так само, як ціла. */
export const kindOf = (type) => (/^(ruin|fallen):/.test(type) ? type.split(':')[1] : type);
export class Builder {
  constructor(type, x, y, z, rot) {
    this.b = { type, x, y, z, rot, boxes: [], roofs: [], doors: [], loot: [], props: [], leaves: [], panes: [], ladders: [] };
  }
  rotXZ(x, z) {
    const [rx, rz] = [[x, z], [z, -x], [-x, -z], [-z, x]][this.b.rot];
    return [this.b.x + rx, this.b.z + rz];
  }
  box(x, y, z, w, h, d, mat, ghost = false) {
    const [ax, az] = this.rotXZ(x - w / 2, z - d / 2), [bx, bz] = this.rotXZ(x + w / 2, z + d / 2);
    const o = {
      minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz),
      minY: this.b.y + y, maxY: this.b.y + y + h, mat, ghost,
    };
    this.b.boxes.push(o);
    return o;
  }
  // Видима модель; hit = [ширина, висота, глибина] невидимої перешкоди
  prop(type, x, z, q = 0, hit = null, y = 0.1) {
    const [wx, wz] = this.rotXZ(x, z);
    const o = { type, x: wx, y: this.b.y + y, z: wz, rot: (this.b.rot + q) % 4 * Math.PI / 2 }; this.b.props.push(o);
    if (hit) { const c = this.box(x, y, z, hit[q % 2 ? 2 : 0], hit[1], hit[q % 2 ? 0 : 2], 'hidden'); c.prop = o; c.stuff = BREAK[kindOf(type)]?.mat ?? (/^(lab|npp)/.test(type) ? 'metal' : 'wood'); }
  }
  /** Драбина, лицем (звідки лізуть) у бік q: 0 це +z, 1 +x, 2 -z, 3 -x. Угорі гравець ступає на over метрів за драбину. */
  ladder(x, z, q, y0, y1, over = 0.6) {
    const [wx, wz] = this.rotXZ(x, z), rot = (this.b.rot + q) % 4, h = Math.round((y1 - y0 + 0.9) * 2) / 2; this.b.props.push({ type: `ladder:${h}`, x: wx, y: this.b.y + y1 + 0.9 - h, z: wz, rot: rot * Math.PI / 2 });
    return Object.assign(this.climb(x, z, q, y0, y1, over), { r0: this.b.y + y1 + 0.9 - h + 0.28, step: 0.31, rungs: Math.floor((h - 0.7) / 0.31) }); // щаблі моделі ladder: за них тримаються руки
  }
  /** Те саме без моделі: коли щаблі вже є в самій споруді. */
  climb(x, z, q, y0, y1, over = 0.6, prop = null) {
    const [wx, wz] = this.rotXZ(x, z), rot = (this.b.rot + q) % 4, l = { x: wx, z: wz, nx: [0, 1, 0, -1][rot], nz: [1, 0, -1, 0][rot], y0: this.b.y + y0, y1: this.b.y + y1, over, prop }; this.b.ladders.push(l); return l;
  }
  // Стіна вздовж осі x або z з отворами {at, w, y0, y1}
  wall(axis, fixed, from, to, h, holes, mat, t = 0.2) {
    if (axis === 'z' && t === 0.2) { from -= 0.1; to += 0.1; } // зовнішні кути без виїмок: крізь них просвічувало сонце
    const seg = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const m = (a + b) / 2;
      if (axis === 'x') this.box(m, y0, fixed, b - a, y1 - y0, t, mat);
      else this.box(fixed, y0, m, t, y1 - y0, b - a, mat);
    };
    let cur = from;
    for (const o of [...holes].sort((p, q) => p.at - q.at)) {
      const a = o.at - o.w / 2, b = o.at + o.w / 2;
      seg(cur, a, 0, h); if (o.y0) seg(a - 0.004, b + 0.004, 0, o.y0); seg(a - 0.004, b + 0.004, o.y1, h);
      if (o.y0 > 0) this.frame(axis, fixed, o);
      if (!o.y0 && o.w <= 1.7) this.doorway(axis, fixed, o, 0.1, o.y1 - 0.1, t, o.door && {});
      cur = b;
    }
    seg(cur, to, 0, h);
  }
  /** Дверний проріз: лутка (малює scenery.js за b.cases) і стулка точно в неї. y: підлога, h: висота отвору від неї, leaf: ознаки стулки або нічого. */
  doorway(axis, fixed, o, y, h, t, leaf) {
    const at = (u) => (axis === 'x' ? this.rotXZ(u, fixed) : this.rotXZ(fixed, u)), turn = this.b.rot * Math.PI / 2, k = DOORS.case, [x, z] = at(o.at); (this.b.cases ??= []).push({ x, y: this.b.y + y, z, rot: turn + (axis === 'x' ? 0 : Math.PI / 2), w: o.w, h, t, inner: !o.door });
    if (leaf) { const [hx, hz] = at(o.at - o.w / 2 + k); this.b.leaves.push({ x: hx, y: this.b.y + y + 0.012, z: hz, rot: turn + (axis === 'x' ? 0 : -Math.PI / 2) - DOORS.swing, w: o.w - k * 2, h: h - k - 0.016, ...leaf }); }
  }
  frame(axis, fixed, o) {
    const bar = (at, y, w, h) => axis === 'x'
      ? this.box(at, y, fixed, w, h, 0.26, 'trim', true) : this.box(fixed, y, at, 0.26, h, w, 'trim', true);
    const H = o.y1 - o.y0;
    if (o.y0 > 0) { const [x, z] = axis === 'x' ? this.rotXZ(o.at, fixed) : this.rotXZ(fixed, o.at); this.b.panes.push({ x, y: this.b.y + o.y0 + H / 2, z, w: o.w, h: H, rot: this.b.rot * Math.PI / 2 + (axis === 'x' ? 0 : Math.PI / 2) }); }
    bar(o.at, o.y0 - 0.06, o.w + 0.16, 0.08); bar(o.at, o.y1 - 0.02, o.w + 0.16, 0.08);
    bar(o.at - o.w / 2 - 0.02, o.y0, 0.08, H); bar(o.at + o.w / 2 + 0.02, o.y0, 0.08, H);
    if (!canOpen({ w: o.w, h: H })) { bar(o.at, o.y0, 0.05, H); bar(o.at, o.y0 + H * 0.62, o.w, 0.05); } // решті вікон раму зі стулками дає scenery.js
  }
  door(x, z, nx, nz) {
    const [ox, oz] = this.rotXZ(x + nx * 1.3, z + nz * 1.3), [ix, iz] = this.rotXZ(x - nx * 1.2, z - nz * 1.2);
    this.b.doors.push({ ox, oz, ix, iz });
  }
  loot(table, x, y, z) {
    const [wx, wz] = this.rotXZ(x, z);
    this.b.loot.push({ table, x: wx, y: this.b.y + y, z: wz });
  }
  roof(w, d, y, h, mat, over = 0.45) { this.b.roofs.push({ w: w + over * 2, d: d + over * 2, y, h, mat }); }
  shell(w, d, h, mat, floor = 'floor') {
    this.b.w = w; this.b.d = d;
    this.box(0, -1.5, 0, w + 0.1, 1.6, d + 0.1, floor);
    this.box(0, h, 0, w + 0.1, 0.15, d + 0.1, 'ceil');
    const [ax, az] = this.rotXZ(-w / 2, -d / 2), [bx, bz] = this.rotXZ(w / 2, d / 2);
    this.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) };
  }
}

export const DOOR = (at) => ({ at, w: 1.15, y0: 0, y1: 2.2, door: true });
export const WIN = (at, w = 1.1) => ({ at, w, y0: 1.0, y1: 2.05 });

// Меблі: видима модель плюс прості невидимі перешкоди
export function table(b, x, z, t, chairs = true) {
  b.prop('table', x, z, 0, [1.3, 0.79, 0.8]);
  if (chairs) { b.prop('chair', x - 0.3, z + 0.72, 2); b.prop('chair', x + 0.95, z + 0.05, 1); }
  b.loot(t, x - 0.35, 0.9, z + 0.05); b.loot(t, x + 0.35, 0.9, z - 0.05);
}
export function shelf(b, x, z, along, t) {
  const w = along === 'x' ? 1.6 : 0.45, d = along === 'x' ? 0.45 : 1.6;
  b.prop('shelf', x, z, along === 'x' ? 0 : 1);
  const from = b.b.boxes.length, p = b.b.props.at(-1);
  for (const y of [0.15, 0.75, 1.35, 1.95]) b.box(x, y, z, w, 0.05, d, 'hidden');
  for (const s of [-1, 1]) along === 'x' ? b.box(x + s * 0.8, 0.1, z, 0.05, 1.9, d, 'hidden') : b.box(x, 0.1, z + s * 0.8, w, 1.9, 0.05, 'hidden');
  for (const c of b.b.boxes.slice(from)) Object.assign(c, { prop: p, stuff: 'wood' });
  const o = along === 'x' ? [0.4, 0] : [0, 0.4];
  b.loot(t, x + o[0], 0.8, z + o[1]); b.loot(t, x - o[0], 1.4, z - o[1]);
}
export const bed = (b, x, z) => b.prop('bed', x, z, 0, [1.0, 0.5, 2.0]);
export const wardrobe = (b, x, z, r) => b.prop('wardrobe', x, z, r, [1.2, 2.0, 0.6]);
export const stove = (b, x, z, r = 0) => b.prop('stove', x, z, r, [0.6, 0.86, 0.6]);
export const fridge = (b, x, z, r = 0) => b.prop('fridge', x, z, r, [0.62, 1.6, 0.62]);
export const crate = (b, x, z, y = 0.1) => b.prop('crate', x, z, 0, [1.1, 1.0, 1.1], y);
export const barrel = (b, x, z) => b.prop('barrel', x, z, 0, [0.56, 0.88, 0.56]);
/** Верстак: щит з інструментом у локальному -z, тому біля правої стіни (+x) потрібен r = 3, біля лівої 1. */
export const workbench = (b, x, z, r, t) => { b.prop('workbench', x, z, r, [1.9, 0.82, 0.7]); b.loot(t, x + (r % 2 ? 0 : 0.5), 0.94, z + (r % 2 ? 0.5 : 0)); b.loot(t, x - (r % 2 ? 0 : 0.4), 0.94, z - (r % 2 ? 0.4 : 0)); };

export const TEMPLATES = {
  house(b, mat, roof, bare) { // bare: лише стіни й дах, обстава своя (village.js)
    b.shell(8, 6, 2.8, mat);
    b.wall('x', 3, -4, 4, 2.8, [DOOR(-1.5), WIN(1.8)], mat); b.wall('x', -3, -4, 4, 2.8, [WIN(-1.8), WIN(1.8)], mat);
    b.wall('z', -4, -3, 3, 2.8, [WIN(0)], mat); b.wall('z', 4, -3, 3, 2.8, [WIN(0.3)], mat);
    b.door(-1.5, 3, 0, 1); b.roof(8, 6, 2.95, 2.1, roof); b.prop('chimney', 2.2, -1.2, 0, null, 3.6);
    if (bare) return; bed(b, -3.3, -1.8); table(b, 1.7, -2.3, 'home'); shelf(b, 3.62, -1.5, 'z', 'home'); stove(b, -1.5, -2.55); wardrobe(b, -3.55, 1.95, 1);
    b.prop('rug', -0.6, 0.2, 0); b.prop('lamp', -2.4, -2.6, 0); b.prop('curtain', 1.8, 2.86, 2); b.prop('curtain', 1.8, -2.86, 0);
    b.loot('home', 2.8, 0.1, 1.9); b.loot('home', -0.4, 0.12, 0.4);
  },
  bighouse(b, mat, roof, bare) {
    b.shell(11, 7, 2.9, mat);
    b.wall('x', 3.5, -5.5, 5.5, 2.9, [WIN(-3.4), DOOR(0.2), WIN(3.4)], mat); b.wall('x', -3.5, -5.5, 5.5, 2.9, [WIN(-3.4), WIN(0.8), WIN(3.6)], mat);
    b.wall('z', -5.5, -3.5, 3.5, 2.9, [WIN(0)], mat); b.wall('z', 5.5, -3.5, 3.5, 2.9, [WIN(0)], mat);
    b.wall('z', -1.5, -3.5, 3.5, 2.9, [{ at: 1.4, w: 1.7, y0: 0, y1: 2.2 }], mat, 0.15);
    b.door(0.2, 3.5, 0, 1); b.roof(11, 7, 3.05, 2.5, roof); b.prop('chimney', -2.5, -1.4, 0, null, 3.9);
    if (bare) return; bed(b, -4.8, -2.3); shelf(b, -2.6, -3.12, 'x', 'home'); wardrobe(b, -1.9, -1.3, 3); b.prop('rug', -3.6, 0.5, 1); b.prop('lamp', -5.1, 1.2, 0);
    table(b, 3.4, -2.7, 'home'); shelf(b, 5.12, 1.9, 'z', 'home'); stove(b, 1.95, -3.05); fridge(b, 5.05, -3.0); b.prop('sofa', -0.95, -1.4, 1, [1.9, 0.75, 0.85]); b.prop('rug', 1.4, 0.2, 0);
    b.prop('tv', 2.6, 1.1, 3, [1.1, 0.95, 0.45]); b.prop('curtain', 3.4, 3.36, 2); b.prop('curtain', -3.4, 3.36, 2);
    b.loot('home', -4.7, 0.1, 2.7); b.loot('home', 0.4, 0.12, -0.6); b.loot('home', -2.8, 0.1, 2.9);
  },
  shop(b, mat) {
    b.shell(10, 8, 3.2, mat, 'concrete');
    b.wall('x', 4, -5, 5, 3.2, [WIN(-3, 2.4), { at: 0, w: 1.6, y0: 0, y1: 2.3 }, WIN(3, 2.4)], mat); b.wall('x', -4, -5, 5, 3.2, [], mat);
    b.wall('z', -5, -4, 4, 3.2, [], mat); b.wall('z', 5, -4, 4, 3.2, [WIN(1)], mat);
    b.door(0, 4, 0, 1); b.box(0, 3.35, 0, 10.7, 0.25, 8.7, 'concrete'); b.prop('shopsign', 0, 4.14, 0, null, 2.55);
    shelf(b, -3.2, -0.4, 'z', 'shop'); shelf(b, -1.4, -0.4, 'z', 'shop'); shelf(b, 1.0, -3.6, 'x', 'shop'); shelf(b, -3.4, -3.6, 'x', 'shop');
    b.prop('counter', 3.4, -0.6, 0, [0.7, 0.95, 2.4]); b.loot('shop', 3.4, 1.05, -0.2); fridge(b, 4.55, -3.5); fridge(b, 3.9, -3.5); crate(b, -4.3, 2.9);
  },
  barn(b, mat, roof) {
    b.shell(9, 14, 4.4, mat, 'dirt');
    const gate = { at: 0, w: 3.2, y0: 0, y1: 3.4 };
    b.wall('x', 7, -4.5, 4.5, 4.4, [gate], mat); b.wall('x', -7, -4.5, 4.5, 4.4, [gate], mat);
    b.wall('z', -4.5, -7, 7, 4.4, [WIN(-3), WIN(3)], mat); b.wall('z', 4.5, -7, 7, 4.4, [WIN(-3), WIN(3)], mat);
    b.door(0, 7, 0, 1); b.door(0, -7, 0, -1); b.roof(9, 14, 4.55, 2.8, roof);
    for (const [x, z, y] of [[-3.5, -4.8, 0.1], [-3.5, -3.3, 0.1], [-3.5, -4.05, 0.95], [-3.4, 0.6, 0.1]]) b.prop('hay', x, z, 0, [1.4, 0.85, 1.2], y);
    b.loot('farm', -3.5, 0.95, -3.0); workbench(b, 4.03, -1.1, 3, 'farm'); shelf(b, 4.1, 3.6, 'z', 'farm'); b.loot('garage', -3.2, 0.1, 4.4); barrel(b, 3.9, 5.9); barrel(b, 3.2, 6.1); b.prop('tyres', -3.7, 5.8, 0, [0.7, 0.9, 0.7]);
  },
  shed(b, mat, roof) {
    b.shell(3.6, 3.6, 2.4, mat);
    b.wall('x', 1.8, -1.8, 1.8, 2.4, [DOOR(0)], mat); b.wall('x', -1.8, -1.8, 1.8, 2.4, [], mat);
    b.wall('z', -1.8, -1.8, 1.8, 2.4, [], mat); b.wall('z', 1.8, -1.8, 1.8, 2.4, [WIN(0, 0.7)], mat);
    b.door(0, 1.8, 0, 1); b.roof(3.6, 3.6, 2.55, 1.0, roof, 0.3);
    shelf(b, -0.4, -1.42, 'x', 'farm'); b.loot('home', -1.2, 0.1, 0.6); barrel(b, 1.3, -1.3);
  },
  garage(b, mat, roof, bare) {
    b.shell(6.4, 8, 3, mat, 'concrete');
    b.wall('x', 4, -3.2, 3.2, 3, [{ at: 0, w: 3.6, y0: 0, y1: 2.6 }], mat); b.wall('x', -4, -3.2, 3.2, 3, [WIN(1.4)], mat);
    b.wall('z', -3.2, -4, 4, 3, [WIN(0)], mat); b.wall('z', 3.2, -4, 4, 3, [], mat);
    b.door(0, 4, 0, 1); b.roof(6.4, 8, 3.15, 1.3, roof, 0.3);
    if (bare) return; workbench(b, -1.2, -3.5, 0, 'garage'); shelf(b, 2.8, -1.8, 'z', 'garage'); b.prop('tyres', 2.6, 1.0, 0, [0.7, 0.9, 0.7]); barrel(b, -2.7, 2.9); barrel(b, -2.7, -1.6);
    b.loot('garage', 1.3, 0.1, -3.2); b.loot('garage', -2.5, 0.1, 1.2);
  },
  barracks(b) {
    const m = 'concrete';
    b.shell(15, 7, 3, m, 'concrete');
    b.wall('x', 3.5, -7.5, 7.5, 3, [WIN(-5.5), DOOR(-3), WIN(0), DOOR(3), WIN(5.5)], m); b.wall('x', -3.5, -7.5, 7.5, 3, [WIN(-5), WIN(0), WIN(5)], m);
    b.wall('z', -7.5, -3.5, 3.5, 3, [], m); b.wall('z', 7.5, -3.5, 3.5, 3, [], m);
    b.door(-3, 3.5, 0, 1); b.door(3, 3.5, 0, 1); b.box(0, 3.15, 0, 15.6, 0.25, 7.6, 'roofG');
    for (const x of [-6.7, -4.6, 4.6, 6.7]) { bed(b, x, -2.3); b.loot('military', x + 0.1, 0.62, -1.9); }
    table(b, 0, -2.7, 'military'); shelf(b, -2.4, -3.12, 'x', 'military'); shelf(b, 2.5, -3.12, 'x', 'military'); b.prop('locker', -7.1, 0.6, 1, [1.2, 1.9, 0.5]); b.prop('locker', 7.1, 0.6, 3, [1.2, 1.9, 0.5]);
    b.loot('military', -6.9, 0.1, 2.6); b.loot('military', 6.9, 0.1, 2.6);
  },
  hangar(b) {
    const gate = { at: 0, w: 5, y0: 0, y1: 4 };
    b.shell(12, 18, 5, 'metal', 'concrete');
    b.wall('x', 9, -6, 6, 5, [gate], 'metal'); b.wall('x', -9, -6, 6, 5, [DOOR(4)], 'metal');
    b.wall('z', -6, -9, 9, 5, [], 'metal'); b.wall('z', 6, -9, 9, 5, [], 'metal');
    b.door(0, 9, 0, 1); b.door(4, -9, 0, -1); b.roof(12, 18, 5.15, 2, 'metal', 0.2);
    for (const [x, z] of [[-4.8, -7], [-3.5, -7], [-4.8, -5.7], [4.8, 2], [4.8, 3.4]]) crate(b, x, z);
    b.loot('military', -4.8, 1.12, -5.7); b.loot('military', -3.5, 1.12, -7); b.loot('military', 4.8, 1.12, 3.4);
    workbench(b, 5.53, -4, 3, 'military'); shelf(b, -5.6, 3, 'z', 'military'); shelf(b, -5.6, 6, 'z', 'garage'); barrel(b, 5.4, 7.8); barrel(b, 4.7, 8.1); b.prop('tyres', -5.3, 0.4, 0, [0.7, 0.9, 0.7]);
  },
};

/** Дерев'яна вишка: щаблі спереду, нагорі поміст із бортиками. */
export function watchtower(b) {
  b.prop('tower', 0, 0, 0, null, 0); const p = b.b.props[0], add = (...a) => Object.assign(b.box(...a, 'hidden'), { prop: p, stuff: 'wood' });
  for (const i of [-1.1, 1.1]) for (const j of [-1.1, 1.1]) add(i, 0, j, 0.2, 4.2, 0.2);
  add(0, 4.14, 0, 2.7, 0.12, 2.7); add(0, 4.26, -1.28, 2.6, 0.9, 0.08); for (const s of [-1, 1]) { add(s * 1.28, 4.26, 0, 0.08, 0.9, 2.6); add(s * 0.85, 4.26, 1.28, 0.9, 0.9, 0.08); }
  Object.assign(b.climb(0, 1.4, 0, 0, 4.26, 0.75, p), { r0: b.b.y + 0.35, step: 0.36, rungs: 11 }); b.b.w = b.b.d = 3;
}
export function wreck(b) {
  b.prop('wreck', 0, 0, 0); for (const c of [b.box(0, 0.25, 0, 1.65, 0.65, 3.7, 'hidden'), b.box(0, 0.9, 0.2, 1.4, 0.65, 2.0, 'hidden')]) Object.assign(c, { prop: b.b.props[0], stuff: 'metal' });
  b.loot('garage', 1.6, 0.03, 0.4);
}

export const PICKET = 0.17, SECTION = 12, PANEL = 2.6; // крок штахетин і скільки їх у секції паркану
export const WALLS = ['plasterW', 'plasterY', 'plasterB', 'brick', 'wood'];
export const ROOFS = ['roofR', 'roofG', 'roofB'];

/** Паркан із секцій, що ламаються окремо. */
export function fenceBuilding(terrain, x0, z0, x1, z1, h, mat) {
  const b = new Builder('fence', (x0 + x1) / 2, terrain.height((x0 + x1) / 2, (z0 + z1) / 2), (z0 + z1) / 2, 0);
  const f = b.b.fence = { x0, z0, x1, z1, h, mat, parts: [] }, wood = mat === 'wood'; // секції ламаються окремо
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / (wood ? PICKET : PANEL)), step = wood ? SECTION : 1;
  for (let i = 0; i < n; i += step) {
    const t0 = i / n, t1 = Math.min(1, (i + step) / n), ax = x0 + (x1 - x0) * t0, bx = x0 + (x1 - x0) * t1, az = z0 + (z1 - z0) * t0, bz = z0 + (z1 - z0) * t1, y = terrain.height((ax + bx) / 2, (az + bz) / 2);
    const o = { minX: Math.min(ax, bx) - 0.075, maxX: Math.max(ax, bx) + 0.075, minZ: Math.min(az, bz) - 0.075, maxZ: Math.max(az, bz) + 0.075, minY: y - 0.6, maxY: y + h, mat: 'hidden', stuff: mat, ghost: false }; b.b.boxes.push(o);
    f.parts.push({ col: o, x: (ax + bx) / 2, y, z: (az + bz) / 2, len: L / n * step, rot: -Math.atan2(z1 - z0, x1 - x0), vol: wood ? undefined : L / n * h * 0.15 + 0.16 });
  }
  return b.b;
}

export function generateWorld(cfg = WORLD) {
  const rng = makeRng(cfg.seed);
  const places = PLACES.map((p) => ({ ...p }));
  const terrain = new Terrain(cfg, places);
  const col = new Colliders(terrain);
  const buildings = [], wells = [], roads = [], props = [], pumps = [], wires = [];

  const put = (type, x, z, rot, mat, roof) => {
    const b = new Builder(type, x, terrain.height(x, z), z, rot);
    TEMPLATES[type](b, mat ?? rng.pick(WALLS), roof ?? rng.pick(ROOFS));
    buildings.push(b.b);
  };
  const putWreck = (x, z, rot) => {
    const b = new Builder('wreck', x, terrain.height(x, z), z, rot);
    wreck(b); buildings.push(b.b);
  };
  const putFence = (...a) => buildings.push(fenceBuilding(terrain, ...a));
  const putWell = (x, z) => {
    const y = terrain.height(x, z);
    const w = { x, y, z }; wells.push(w);
    col.add(w.col = { cyl: true, x, z, r: 0.75, minY: y - 1, maxY: y + 0.9, mat: 'concrete' });
  };

  const putProp = (type, x, z, rot = 0, r = 0, h = 1) => {
    const y = terrain.height(x, z), o = { type, x, y, z, rot }; props.push(o);
    if (r) col.add(o.col = { cyl: true, x, z, r, minY: y - 1, maxY: y + h, mat: ['pole', 'woodpile'].includes(type) ? 'wood' : type === 'hayroll' ? 'hay' : 'metal', prop: o });
    return o;
  };

  for (const p of places) {
    if (p.kind === 'village') {
      const len = p.rows * 15, at = (u, v) => (p.axis === 'x' ? [p.x + u, p.z + v] : [p.x + v, p.z + u]);
      const shopSlot = rng.int(0, p.rows - 1), barnSlot = (shopSlot + 2) % p.rows;
      for (let i = 0; i < p.rows; i++) for (const side of [-1, 1]) {
        const u = (i + 0.5) * 15 - len / 2 + rng.range(-0.8, 0.8);
        let type = rng.pick(['house', 'house', 'bighouse', 'bighouse', 'shed']);
        if (side < 0 && i === (shopSlot + 2) % p.rows) type = 'garage';
        if (side < 0 && i === shopSlot) type = 'shop';
        if (side > 0 && i === barnSlot) type = 'barn';
        const v = side * (type === 'barn' ? 14.5 : type === 'shed' ? 9.5 : 11);
        // Двері (локально +z) дивляться на вулицю
        const rot = p.axis === 'x' ? (side < 0 ? 0 : 2) : (side < 0 ? 1 : 3);
        const [x, z] = at(u, v);
        put(type, x, z, rot, type === 'barn' ? 'wood' : undefined);
        if (rng.chance(0.5)) {
          const [ax, az] = at(u - 7.3, side * 6), [bx, bz] = at(u - 7.3, side * 15);
          putFence(ax, az, bx, bz, 1.2, 'wood');
        }
      }
      let last = null;
      for (let i = 0; i <= p.rows; i++) {
        const [x, z] = at(i * 15 - len / 2, -4.3), o = putProp('pole', x, z, p.axis === 'x' ? 0 : Math.PI / 2, 0.14, 7);
        if (last) wires.push([last, o]); last = o;
      }
      for (let i = 0; i < 9; i++) {
        const [x, z] = at(rng.range(-len / 2, len / 2), rng.pick([-5.2, 5.2])), type = rng.pick(['bench', 'bin', 'barrel', 'junk', 'woodpile', 'junk']);
        if (!col.near(x, z, 1).length) putProp(type, x, z, (p.axis === 'x' ? 0 : Math.PI / 2) + rng.range(-0.3, 0.3), { bin: 0.35, barrel: 0.3, woodpile: 0.6 }[type] ?? 0, 0.9);
      }
      const [wx, wz] = at(rng.pick([-7.5, 7.5]), 5.5); putWell(wx, wz);
      for (let i = 0; i < 3; i++) { const [cx, cz] = at(rng.range(-len / 2, len / 2), rng.pick([-3.4, 3.4])); putWreck(cx, cz, p.axis === 'x' ? 1 : 0); }
    } else if (p.kind === 'military') {
      put('barracks', p.x - 20, p.z - 20, 0); put('barracks', p.x + 4, p.z - 20, 0); put('hangar', p.x + 24, p.z + 12, 3); put('barracks', p.x - 20, p.z + 22, 2);
      const w = 40, d = 34;
      putFence(p.x - w, p.z - d, p.x + w, p.z - d, 2.6, 'concrete'); putFence(p.x + w, p.z - d, p.x + w, p.z + d, 2.6, 'concrete');
      putFence(p.x - w, p.z + d, p.x - 6, p.z + d, 2.6, 'concrete'); putFence(p.x + 1, p.z + d, p.x + w, p.z + d, 2.6, 'concrete');
      putFence(p.x - w, p.z - d, p.x - w, p.z - 4, 2.6, 'concrete'); putFence(p.x - w, p.z + 3, p.x - w, p.z + d, 2.6, 'concrete');
      for (const [x, z, a] of [[-12, 28, 0], [6, 28, 0], [-34, -10, 1], [-34, 9, 1]]) { const m = new Builder('bags', p.x + x, terrain.height(p.x + x, p.z + z), p.z + z, a); m.prop('sandbags', 0, 0, 0, [2.6, 0.95, 0.6], 0); buildings.push(m.b); }
      for (const [x, z] of [[34, -28], [-34, 28]]) { const m = new Builder('tower', p.x + x, terrain.height(p.x + x, p.z + z), p.z + z, 0); watchtower(m); buildings.push(m.b); }
      for (const [x, z] of [[-2, 6], [-1, 7.4], [12, -4]]) putProp('barrel', p.x + x, p.z + z, 0, 0.3, 0.9);
      putWell(p.x - 6, p.z); putWreck(p.x - 2, p.z + 14, 0); putWreck(p.x + 6, p.z - 6, 1);
    } else if (p.kind === 'farm') {
      put('barn', p.x - 12, p.z - 6, 0, 'wood'); put('barn', p.x + 14, p.z - 8, 0, 'wood'); put('bighouse', p.x, p.z + 18, 2); put('shed', p.x + 20, p.z + 14, 3, 'wood');
      putWell(p.x, p.z + 4); putWreck(p.x + 4, p.z - 18, 1);
      for (const [x, z] of [[-3, -9], [-1, -11], [2, -9.5]]) putProp('hayroll', p.x + x, p.z + z, rng.range(0, 3), 0.8, 1.4);
      putProp('woodpile', p.x + 7, p.z + 14, 0, 0.6, 0.9);
    } else if (p.kind === 'station') {
      put('shop', p.x - 11, p.z - 4, 1, 'plasterW'); put('garage', p.x - 11, p.z + 9, 1, 'brick', 'roofG');
      const c = new Builder('canopy', p.x + 2, terrain.height(p.x, p.z), p.z - 4, 0);
      c.box(0, 4.2, 0, 7, 0.45, 9, 'trim'); c.box(0, 4.14, 0, 6.6, 0.07, 8.6, 'metal'); c.box(0, -0.5, 0, 1.3, 0.66, 6.4, 'concrete');
      for (const z of [-2.6, 2.6]) c.box(0, 0, z, 0.24, 4.2, 0.24, 'trim');
      for (const z of [-1.2, 1.2]) { c.prop('pump', 0, z, 0, [0.6, 1.5, 0.9], 0.16); const [x, zz] = c.rotXZ(0, z); pumps.push({ x, y: c.b.y, z: zz, prop: c.b.props.at(-1) }); }
      buildings.push(c.b); putWreck(p.x + 12, p.z + 10, 1); putProp('bin', p.x - 5, p.z - 0.5, 0, 0.35, 0.9); putProp('junk', p.x + 9, p.z - 12, 1);
    } else put('shed', p.x, p.z, rng.int(0, 3), 'wood');
  }

  for (const [i, j] of ROADS) {
    const a = places[i], b = places[j], n = 14, pts = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, bend = Math.sin(t * Math.PI), nx = -(b.z - a.z), nz = b.x - a.x, l = Math.hypot(nx, nz);
      const off = (fbm(t * 3 + i * 9, j * 7, cfg.seed + 3, 2) - 0.5) * 70 * bend;
      pts.push([a.x + (b.x - a.x) * t + nx / l * off, a.z + (b.z - a.z) * t + nz / l * off]);
    }
    roads.push({ w: j > 4 ? 1.6 : 2.6, pts });
  }
  for (const p of places) if (p.kind === 'village') {
    const L = p.rows * 7.5 + 2;
    roads.push({ w: 3, pts: p.axis === 'x' ? [[p.x - L, p.z], [p.x + L, p.z]] : [[p.x, p.z - L], [p.x, p.z + L]] });
  }

  for (const b of buildings) for (const o of b.boxes) if (!o.ghost) col.add(o);

  const S = 500, roadMask = new Uint8Array(S * S), half = cfg.size / 2, res = cfg.size / S;
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
    const [a, b] = [r.pts[i - 1], r.pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, w = r.w * 0.75;
      for (let u = Math.floor((x - w + half) / res); u <= (x + w + half) / res; u++) for (let v = Math.floor((z - w + half) / res); v <= (z + w + half) / res; v++) if (u >= 0 && v >= 0 && u < S && v < S) roadMask[v * S + u] = 1; }
  }
  const isRoad = (x, z) => !!roadMask[Math.floor((z + half) / res) * S + Math.floor((x + half) / res)];

  const nearRoad = (x, z, m) => roads.some((r) => r.pts.some((p, i) => i && segDist(x, z, r.pts[i - 1], p) < r.w + m));
  const nearPlace = (x, z) => places.some((p) => Math.hypot(x - p.x, z - p.z) < p.r * (p.kind === 'cabin' ? 0.55 : 0.9));
  const trees = [], bushes = [], rocks = [];
  for (let i = 0; i < 11000 && trees.length < 3000; i++) {
    const x = rng.range(-470, 470), z = rng.range(-470, 470), y = terrain.height(x, z);
    const density = fbm(x / 95, z / 95, cfg.seed + 55, 3);
    const roll = rng.next(), type = fbm(x / 130, z / 130, cfg.seed + 77, 2) > 0.52 ? 'birch' : 'pine', s = rng.range(0.75, 1.35), rot = rng.range(0, 6.28);
    if (y < 2 || terrain.slope(x, z) > 0.9 || roll > (density - 0.36) * 4.5 || nearPlace(x, z) || nearRoad(x, z, 2)) continue;
    trees.push({ type: rng.chance(0.12) ? (type === 'pine' ? 'birch' : 'pine') : type, x, y, z, s, rot });
    col.add(trees.at(-1).col = { cyl: true, x, z, r: 0.26 * s, minY: y - 1, maxY: y + 7 * s, mat: 'wood', tree: true });
  }
  for (let i = 0; i < 3000 && bushes.length < 900; i++) {
    const x = rng.range(-470, 470), z = rng.range(-470, 470), y = terrain.height(x, z), s = rng.range(0.7, 1.4);
    if (y < 1.8 || nearPlace(x, z) || nearRoad(x, z, 1)) continue;
    bushes.push({ x, y, z, s, rot: rng.range(0, 6.28) });
  }
  const rb = makeRng(cfg.seed + 4177); let more = 0; // густіші кущі з окремим випадком і в кінці списку: решта острова й номери речей не змінюються
  const extra = []; for (let i = 0; i < 4000 && more < 900; i++) { const x = rb.range(-470, 470), z = rb.range(-470, 470), y = terrain.height(x, z), s = rb.range(0.7, 1.35), rot = rb.range(0, 6.28); if (y < 1.8 || nearPlace(x, z) || nearRoad(x, z, 0.7)) continue; extra.push({ x, y, z, s, rot }); more++; }
  for (let i = 0; i < 1500 && rocks.length < 190; i++) {
    const x = rng.range(-480, 480), z = rng.range(-480, 480), y = terrain.height(x, z), s = rng.range(0.5, 2.1);
    if (y < -1.5 || nearPlace(x, z) || nearRoad(x, z, 3)) continue;
    rocks.push({ x, y, z, s, rot: rng.range(0, 6.28) });
    if (s > 0.8) col.add(rocks.at(-1).col = { cyl: true, x, z, r: s * 0.85, minY: y - 1, maxY: y + s * 0.75, mat: 'concrete' });
  }

  const lootSpots = [];
  for (const b of buildings) for (const l of b.loot) lootSpots.push({ ...l, chance: LOOT.spotChance });

  // Автомобілі: перша машина в кожному селі на ходу, решту треба ремонтувати
  const carSpots = [];
  const carAt = (p, ready, type, rng, more = {}) => {
    for (let i = 0; i < 200; i++) {
      const a = rng.range(0, 6.28), r = rng.range(3, p.r * 0.95), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (terrain.height(x, z) < 2 || terrain.slope(x, z) > 0.18 || carSpots.some((c) => Math.hypot(c.x - x, c.z - z) < 8)) continue;
      if (col.near(x, z, 3).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) - c.r : Math.hypot(x - Math.max(c.minX, Math.min(c.maxX, x)), z - Math.max(c.minZ, Math.min(c.maxZ, z)))) < 2.9)) continue;
      carSpots.push({ type, x, z, yaw: rng.range(-3.1, 3.1), ready, ...more }); return;
    }
  };
  const types = ['niva', 'volga', 'bus']; let ti = 0;
  for (const p of places) {
    if (p.kind === 'village') { carAt(p, true, types[ti++ % 3], rng); carAt(p, false, types[ti++ % 3], rng); }
    else if (p.kind !== 'cabin') carAt(p, false, p.kind === 'military' ? 'bus' : types[ti++ % 3], rng);
    else if (ti++ % 2) carAt({ ...p, r: 22 }, false, 'niva', rng);
  }
  // Пізніші моделі мають власний генератор випадку, щоб решта острова лишилася такою ж, як у старих збереженнях
  const rng2 = makeRng(cfg.seed + 7001), late = { village: [['zhiguli', 'van'], ['lanos', 'pickup'], ['zhiguli', 'lanos']], military: ['pickup'], farm: ['pickup'], station: ['lanos'] }; let vi = 0;
  for (const p of places) for (const type of p.kind === 'village' ? late.village[vi++ % 3] : late[p.kind] ?? []) carAt(p, false, type, rng2, { late: true });
  carAt({ ...places.find((p) => p.kind === 'cabin'), r: 24 }, false, 'van', rng2, { late: true });
  // «Запорожці» та голі каркаси для збірки: ще один генератор, щоб не зрушити попередні авто
  const rng3 = makeRng(cfg.seed + 7002), towns = places.filter((p) => p.kind === 'village'), one = (k) => places.find((p) => p.kind === k) ?? towns[0];
  for (const [p, type, frame] of [[towns[0], 'zaz', false], [towns[0], 'zaz', true], [towns[1], 'zaz', false], [towns[1], 'zhiguli', true], [towns[2], 'zaz', true], [one('farm'), 'niva', true], [one('station'), 'zaz', false]]) carAt(p, false, type, rng3, { late: 2, frame });
  const rng4 = makeRng(cfg.seed + 7003); for (const [p, type] of [[one('military'), 'uaz'], [one('farm'), 'uaz'], [towns[0], 'golf'], [towns[2] ?? towns[0], 'golf'], [one('station'), 'raptor']]) carAt(p, false, type, rng4, { late: 3 });
  carAt(one('military'), false, 'raptor2', makeRng(cfg.seed + 7004), { late: 4 });
  carAt(one('farm'), false, 'raptor3', makeRng(cfg.seed + 7005), { late: 6 });

  // Точки появи: берег, далеко від поселень
  const spawns = [];
  for (let a = 0; a < 72; a++) {
    const ang = a / 72 * Math.PI * 2;
    for (let r = 480; r > 150; r -= 3) {
      const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
      if (terrain.height(x, z) > 1.1) {
        if (!places.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 35) && !col.near(x, z, 1.5).length) spawns.push({ x, z });
        break;
      }
    }
  }
  for (let i = 0; i < 9; i++) { const s = spawns[Math.floor(i / 9 * spawns.length)], l = Math.hypot(s.x, s.z), k = (l + 3) / l; props.push({ type: 'boat', x: s.x * k, y: terrain.height(s.x * k, s.z * k) - 0.05, z: s.z * k, rot: Math.atan2(s.x, s.z) + rng.range(-0.5, 0.5) }); }
  bushes.push(...extra); placeStores({ buildings, props, terrain, isRoad }, (x, z, r) => col.near(x, z, r), (c) => col.add(c), { waterpump: 3, seabox: 2, ammobox: 4 }); placeOrchard({ buildings, props, terrain, isRoad }, (x, z, r) => col.near(x, z, r), (c) => col.add(c)); placeStores({ buildings, props, terrain, isRoad }, (x, z, r) => col.near(x, z, r), (c) => col.add(c), {}, SAFES, 91); const soft = new Colliders(terrain), breakables = makeBreakables({ buildings, props, wells, trees, rocks, bushes }, (c) => soft.add(c));
  sowWild({ trees, bushes, buildings, terrain, isRoad }); adopt(breakables, trees, bushes);
  for (const c of doorCols(breakables)) col.add(c);
  const panes = breakables.filter((o) => o.flat);
  return { cfg, terrain, col, places, buildings, wells, pumps, props, wires, roads, isRoad, trees, bushes, rocks, breakables, panes, soft, lootSpots, carSpots, spawns, ladders: buildings.flatMap((b) => b.ladders) };
}

export function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

/** Крихкі речі ділянки: будівлі, предмети, рослини. base: перший номер. addSoft отримує перешкоди, крізь які можна пройти. */
export function makeBreakables({ buildings, props, wells, trees, rocks, bushes }, addSoft, base = 0) { // props із late дістають номери останніми
  // Усе, що ламається. Номер сталий для того самого зерна, тож зламане можна зберігати списком номерів
  const breakables = [];
  const breaks = (kind, at, cols = [], more = {}) => { // y: основа речі
    const B = BREAK[kind], vol = more.vol ?? B.vol, o = { id: base + breakables.length, kind, mat: B.mat, x: at.x, y: at.y, z: at.z, rot: at.rot ?? 0, ...more, vol, cols: [...cols] }; at.brk = o.id;
    if (!o.cols.length && B.soft) { const s = o.s ?? 1, c = { cyl: true, x: o.x, z: o.z, r: B.soft[0] * s, minY: o.y - 0.3, maxY: o.y + B.soft[1] * s, mat: B.mat, noRay: !!B.tender }; addSoft(c); o.cols.push(c); }
    for (const c of o.cols) c.brk = o.id; breakables.push(o); return o;
  };
  const flat = (kind, p, w, h) => { const o = breaks(kind, p, [], { w, h, flat: true }); return o; };
  const leaf = (l) => { // двері: площина від завіс; авто їх зносить, решту веде doors.js
    const o = flat('door', l, l.w, l.h), c = { cyl: true, x: l.x + Math.cos(l.rot) * l.w / 2, z: l.z - Math.sin(l.rot) * l.w / 2, r: l.w * 0.4, minY: l.y, maxY: l.y + l.h, mat: 'wood', noRay: true, brk: o.id }; o.x = c.x; o.z = c.z; o.y = l.y + l.h / 2; o.cols.push(c); addSoft(c); o.leaf = l;
  };
  for (const b of buildings) {
    for (const s of b.fence?.parts ?? []) breaks(b.fence.mat === 'wood' ? 'fence' : 'wall', s, [s.col], { len: s.len, vol: s.vol });
    const held = new Map(); for (const o of b.boxes) if (o.prop) { const l = held.get(o.prop); if (l) l.push(o); else held.set(o.prop, [o]); }
    for (const p of b.props) { const k = kindOf(p.type); if (BREAK[k]) breaks(k, p, held.get(p) ?? [], p.type.startsWith('ruin') ? { ruin: true } : p.type.startsWith('fallen') ? { fallen: true } : {}); }
    b.panes.forEach((p, i) => { p.whole = b.kept || hash2(p.x, p.z, i) > 0.3; p.opens = canOpen(p); p.inn = inward(b, p); if (p.whole) flat('pane', p, p.w, p.h).pane = p; });
    for (const l of b.leaves) if (!l.late) leaf(l);
  }
  for (const o of props) { if (o.late) continue; if (BREAK[o.type]) breaks(o.type, o, o.col ? [o.col] : []); delete o.col; }
  for (const w of wells) { breaks('well', w, [w.col]); delete w.col; }
  for (const [kind, list] of [['tree', trees], ['rock', rocks], ['bush', bushes]]) for (const t of list) { breaks(kind, t, t.col ? [t.col] : [], { s: t.s, tree: t.type, vol: BREAK[kind].vol * (kind === 'bush' ? 1 : t.s ** 3) }); if (kind === 'rock') for (const c of breakables.at(-1).cols) { c.over = true; c.h = t.s * ROCK; } delete t.col; }
  for (const o of props) if (o.late) { breaks(o.type, o, [o.col]); delete o.col; }
  for (const b of buildings) for (const l of b.leaves) if (l.late) leaf(l);
  return breakables;
}
