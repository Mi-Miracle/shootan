import { WORLD, LOOT } from './config.js';
import { Terrain } from './terrain.js';
import { Colliders } from './physics.js';
import { makeRng, fbm } from './rng.js';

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
];
const ROADS = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [2, 7], [4, 8]];

// ---------- будівлі ----------
class Builder {
  constructor(type, x, y, z, rot) {
    this.b = { type, x, y, z, rot, boxes: [], roofs: [], doors: [], loot: [], glass: [] };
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
  // Стіна вздовж осі x або z з отворами {at, w, y0, y1}
  wall(axis, fixed, from, to, h, holes, mat, t = 0.2) {
    const seg = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const m = (a + b) / 2;
      if (axis === 'x') this.box(m, y0, fixed, b - a, y1 - y0, t, mat);
      else this.box(fixed, y0, m, t, y1 - y0, b - a, mat);
    };
    let cur = from;
    for (const o of [...holes].sort((p, q) => p.at - q.at)) {
      const a = o.at - o.w / 2, b = o.at + o.w / 2;
      seg(cur, a, 0, h); seg(a, b, 0, o.y0); seg(a, b, o.y1, h);
      if (o.y0 > 0) this.frame(axis, fixed, o);
      cur = b;
    }
    seg(cur, to, 0, h);
  }
  frame(axis, fixed, o) {
    const bar = (at, y, w, h) => axis === 'x'
      ? this.box(at, y, fixed, w, h, 0.26, 'trim', true) : this.box(fixed, y, at, 0.26, h, w, 'trim', true);
    const H = o.y1 - o.y0;
    bar(o.at, o.y0 - 0.06, o.w + 0.16, 0.08); bar(o.at, o.y1 - 0.02, o.w + 0.16, 0.08);
    bar(o.at - o.w / 2 - 0.02, o.y0, 0.08, H); bar(o.at + o.w / 2 + 0.02, o.y0, 0.08, H);
    bar(o.at, o.y0, 0.05, H); bar(o.at, o.y0 + H * 0.62, o.w, 0.05);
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

const DOOR = (at) => ({ at, w: 1.15, y0: 0, y1: 2.2 });
const WIN = (at, w = 1.1) => ({ at, w, y0: 1.0, y1: 2.05 });

function table(b, x, z, t) {
  b.box(x, 0.82, z, 1.3, 0.07, 0.8, 'furn');
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + i * 0.57, 0.1, z + j * 0.32, 0.07, 0.72, 0.07, 'furn', true);
  b.loot(t, x - 0.3, 0.9, z); b.loot(t, x + 0.35, 0.9, z + 0.1);
}
function shelf(b, x, z, along, t) {
  const w = along === 'x' ? 1.6 : 0.45, d = along === 'x' ? 0.45 : 1.6;
  for (const y of [0.15, 0.75, 1.35, 1.95]) b.box(x, y, z, w, 0.05, d, 'furn');
  for (const s of [-1, 1]) along === 'x' ? b.box(x + s * 0.8, 0.1, z, 0.05, 1.9, d, 'furn') : b.box(x, 0.1, z + s * 0.8, w, 1.9, 0.05, 'furn');
  const o = along === 'x' ? [0.4, 0] : [0, 0.4];
  b.loot(t, x + o[0], 0.8, z + o[1]); b.loot(t, x - o[0], 1.4, z - o[1]);
}
function bed(b, x, z) {
  b.box(x, 0.1, z, 1.0, 0.35, 2.0, 'furn'); b.box(x, 0.45, z, 0.95, 0.14, 1.9, 'cloth'); b.box(x, 0.59, z - 0.7, 0.7, 0.1, 0.4, 'trim', true);
}

const TEMPLATES = {
  house(b, mat, roof) {
    b.shell(8, 6, 2.8, mat);
    b.wall('x', 3, -4, 4, 2.8, [DOOR(-1.5), WIN(1.8)], mat); b.wall('x', -3, -4, 4, 2.8, [WIN(-1.8), WIN(1.8)], mat);
    b.wall('z', -4, -3, 3, 2.8, [WIN(0)], mat); b.wall('z', 4, -3, 3, 2.8, [WIN(0.3)], mat);
    b.door(-1.5, 3, 0, 1); b.roof(8, 6, 2.95, 2.1, roof);
    bed(b, -3.2, -1.75); table(b, 1.4, -2.2, 'home'); shelf(b, 3.6, -1.7, 'z', 'home');
    b.loot('home', 2.8, 0.1, 1.9);
  },
  bighouse(b, mat, roof) {
    b.shell(11, 7, 2.9, mat);
    b.wall('x', 3.5, -5.5, 5.5, 2.9, [WIN(-3.4), DOOR(0.2), WIN(3.4)], mat); b.wall('x', -3.5, -5.5, 5.5, 2.9, [WIN(-3.4), WIN(0.8), WIN(3.6)], mat);
    b.wall('z', -5.5, -3.5, 3.5, 2.9, [WIN(0)], mat); b.wall('z', 5.5, -3.5, 3.5, 2.9, [WIN(0)], mat);
    b.wall('z', -1.5, -3.5, 3.5, 2.9, [{ at: 1.4, w: 1.7, y0: 0, y1: 2.2 }], mat, 0.15);
    b.door(0.2, 3.5, 0, 1); b.roof(11, 7, 3.05, 2.5, roof);
    bed(b, -4.8, -2.2); shelf(b, -2.6, -3.15, 'x', 'home'); table(b, 3.6, -2.7, 'home'); shelf(b, 5.1, 2.0, 'z', 'home');
    b.loot('home', -4.7, 0.1, 2.7); b.loot('home', 0.2, 0.1, -2.8);
  },
  shop(b, mat) {
    b.shell(10, 8, 3.2, mat, 'concrete');
    b.wall('x', 4, -5, 5, 3.2, [WIN(-3, 2.4), { at: 0, w: 1.6, y0: 0, y1: 2.3 }, WIN(3, 2.4)], mat); b.wall('x', -4, -5, 5, 3.2, [], mat);
    b.wall('z', -5, -4, 4, 3.2, [], mat); b.wall('z', 5, -4, 4, 3.2, [WIN(1)], mat);
    b.door(0, 4, 0, 1); b.box(0, 3.35, 0, 10.7, 0.25, 8.7, 'concrete');
    b.box(0, 2.6, 4.15, 6, 0.6, 0.08, 'sign', true);
    shelf(b, -3.2, -0.4, 'z', 'shop'); shelf(b, -1.4, -0.4, 'z', 'shop'); shelf(b, 1.0, -3.6, 'x', 'shop'); shelf(b, -3.4, -3.6, 'x', 'shop');
    b.box(3.4, 0.1, -0.6, 0.6, 0.95, 2.4, 'furn'); b.loot('shop', 3.4, 1.05, -0.2);
  },
  barn(b, mat, roof) {
    b.shell(9, 14, 4.4, mat, 'dirt');
    const gate = { at: 0, w: 3.2, y0: 0, y1: 3.4 };
    b.wall('x', 7, -4.5, 4.5, 4.4, [gate], mat); b.wall('x', -7, -4.5, 4.5, 4.4, [gate], mat);
    b.wall('z', -4.5, -7, 7, 4.4, [WIN(-3), WIN(3)], mat); b.wall('z', 4.5, -7, 7, 4.4, [WIN(-3), WIN(3)], mat);
    b.door(0, 7, 0, 1); b.door(0, -7, 0, -1); b.roof(9, 14, 4.55, 2.8, roof);
    b.box(-3.5, 0.1, -4.8, 1.4, 1.2, 1.2, 'hay'); b.box(-3.5, 0.1, -3.4, 1.4, 1.2, 1.2, 'hay'); b.box(-3.5, 1.3, -4.1, 1.4, 1.2, 1.2, 'hay');
    b.loot('farm', -3.5, 1.3, -3.2); table(b, 3.5, -3.2, 'farm'); shelf(b, 4.1, 3.6, 'z', 'farm'); b.loot('farm', -3.2, 0.1, 4.4);
  },
  shed(b, mat, roof) {
    b.shell(3.6, 3.6, 2.4, mat);
    b.wall('x', 1.8, -1.8, 1.8, 2.4, [DOOR(0)], mat); b.wall('x', -1.8, -1.8, 1.8, 2.4, [], mat);
    b.wall('z', -1.8, -1.8, 1.8, 2.4, [], mat); b.wall('z', 1.8, -1.8, 1.8, 2.4, [WIN(0, 0.7)], mat);
    b.door(0, 1.8, 0, 1); b.roof(3.6, 3.6, 2.55, 1.0, roof, 0.3);
    shelf(b, -0.4, -1.45, 'x', 'farm'); b.loot('home', -1.2, 0.1, 0.6);
  },
  barracks(b) {
    const m = 'concrete';
    b.shell(15, 7, 3, m, 'concrete');
    b.wall('x', 3.5, -7.5, 7.5, 3, [WIN(-5.5), DOOR(-3), WIN(0), DOOR(3), WIN(5.5)], m); b.wall('x', -3.5, -7.5, 7.5, 3, [WIN(-5), WIN(0), WIN(5)], m);
    b.wall('z', -7.5, -3.5, 3.5, 3, [], m); b.wall('z', 7.5, -3.5, 3.5, 3, [], m);
    b.door(-3, 3.5, 0, 1); b.door(3, 3.5, 0, 1); b.box(0, 3.15, 0, 15.6, 0.25, 7.6, 'roofG');
    for (const x of [-6.7, -4.6, 4.6, 6.7]) bed(b, x, -2.3);
    table(b, 0, -2.7, 'military'); shelf(b, -2.4, -3.15, 'x', 'military'); shelf(b, 2.5, -3.15, 'x', 'military');
    b.loot('military', -6.9, 0.1, 2.6); b.loot('military', 6.9, 0.1, 2.6);
  },
  hangar(b) {
    const gate = { at: 0, w: 5, y0: 0, y1: 4 };
    b.shell(12, 18, 5, 'metal', 'concrete');
    b.wall('x', 9, -6, 6, 5, [gate], 'metal'); b.wall('x', -9, -6, 6, 5, [DOOR(4)], 'metal');
    b.wall('z', -6, -9, 9, 5, [], 'metal'); b.wall('z', 6, -9, 9, 5, [], 'metal');
    b.door(0, 9, 0, 1); b.door(4, -9, 0, -1); b.roof(12, 18, 5.15, 2, 'metal', 0.2);
    for (const [x, z, h] of [[-4.8, -7, 1.1], [-3.5, -7, 1.1], [-4.8, -5.7, 1.1], [4.8, 2, 1.1], [4.8, 3.4, 1.1]]) b.box(x, 0.1, z, 1.2, h, 1.2, 'crate');
    b.loot('military', -4.8, 1.2, -5.7); b.loot('military', -3.5, 1.2, -7); b.loot('military', 4.8, 1.2, 3.4);
    table(b, 5, -4, 'military'); shelf(b, -5.6, 3, 'z', 'military');
  },
};

function wreck(b, color) {
  b.box(0, 0.35, 0, 1.75, 0.6, 4.1, color); b.box(0, 0.95, -0.2, 1.5, 0.55, 2.0, 'glass'); b.box(0, 1.5, -0.2, 1.45, 0.06, 1.9, color);
  for (const [i, j] of [[-1, -1.3], [1, -1.3], [-1, 1.3], [1, 1.3]]) b.box(i * 0.8, 0, j, 0.22, 0.62, 0.62, 'tyre', true);
  b.loot('home', 1.6, 0.03, 0.4);
}

const WALLS = ['plasterW', 'plasterY', 'plasterB', 'brick', 'wood'];
const ROOFS = ['roofR', 'roofG', 'roofB'];

export function generateWorld(cfg = WORLD) {
  const rng = makeRng(cfg.seed);
  const places = PLACES.map((p) => ({ ...p }));
  const terrain = new Terrain(cfg, places);
  const col = new Colliders(terrain);
  const buildings = [], wells = [], roads = [];

  const put = (type, x, z, rot, mat, roof) => {
    const b = new Builder(type, x, terrain.height(x, z), z, rot);
    TEMPLATES[type](b, mat ?? rng.pick(WALLS), roof ?? rng.pick(ROOFS));
    buildings.push(b.b);
  };
  const putWreck = (x, z, rot) => {
    const b = new Builder('wreck', x, terrain.height(x, z), z, rot);
    wreck(b, rng.pick(['carR', 'carB', 'carW'])); buildings.push(b.b);
  };
  const putFence = (x0, z0, x1, z1, h, mat) => {
    const b = new Builder('fence', (x0 + x1) / 2, terrain.height((x0 + x1) / 2, (z0 + z1) / 2), (z0 + z1) / 2, 0);
    b.box(0, -0.6, 0, Math.max(0.15, Math.abs(x1 - x0)), h + 0.6, Math.max(0.15, Math.abs(z1 - z0)), mat);
    buildings.push(b.b);
  };
  const putWell = (x, z) => {
    const y = terrain.height(x, z);
    wells.push({ x, y, z });
    col.add({ cyl: true, x, z, r: 0.75, minY: y - 1, maxY: y + 0.9, mat: 'concrete' });
  };

  for (const p of places) {
    if (p.kind === 'village') {
      const len = p.rows * 15, at = (u, v) => (p.axis === 'x' ? [p.x + u, p.z + v] : [p.x + v, p.z + u]);
      const shopSlot = rng.int(0, p.rows - 1), barnSlot = (shopSlot + 2) % p.rows;
      for (let i = 0; i < p.rows; i++) for (const side of [-1, 1]) {
        const u = (i + 0.5) * 15 - len / 2 + rng.range(-0.8, 0.8);
        let type = rng.pick(['house', 'house', 'bighouse', 'bighouse', 'shed']);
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
      const [wx, wz] = at(rng.pick([-7.5, 7.5]), 5.5); putWell(wx, wz);
      for (let i = 0; i < 3; i++) { const [cx, cz] = at(rng.range(-len / 2, len / 2), rng.pick([-3.4, 3.4])); putWreck(cx, cz, p.axis === 'x' ? 1 : 0); }
    } else if (p.kind === 'military') {
      put('barracks', p.x - 20, p.z - 20, 0); put('barracks', p.x + 4, p.z - 20, 0); put('hangar', p.x + 24, p.z + 12, 3); put('barracks', p.x - 20, p.z + 22, 2);
      const w = 40, d = 34;
      putFence(p.x - w, p.z - d, p.x + w, p.z - d, 2.6, 'concrete'); putFence(p.x + w, p.z - d, p.x + w, p.z + d, 2.6, 'concrete');
      putFence(p.x - w, p.z + d, p.x - 6, p.z + d, 2.6, 'concrete'); putFence(p.x + 1, p.z + d, p.x + w, p.z + d, 2.6, 'concrete');
      putFence(p.x - w, p.z - d, p.x - w, p.z - 4, 2.6, 'concrete'); putFence(p.x - w, p.z + 3, p.x - w, p.z + d, 2.6, 'concrete');
      putWell(p.x - 6, p.z); putWreck(p.x - 2, p.z + 14, 0); putWreck(p.x + 6, p.z - 6, 1);
    } else if (p.kind === 'farm') {
      put('barn', p.x - 12, p.z - 6, 0, 'wood'); put('barn', p.x + 14, p.z - 8, 0, 'wood'); put('bighouse', p.x, p.z + 18, 2); put('shed', p.x + 20, p.z + 14, 3, 'wood');
      putWell(p.x, p.z + 4); putWreck(p.x + 4, p.z - 18, 1);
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

  const nearRoad = (x, z, m) => roads.some((r) => r.pts.some((p, i) => i && segDist(x, z, r.pts[i - 1], p) < r.w + m));
  const nearPlace = (x, z) => places.some((p) => Math.hypot(x - p.x, z - p.z) < p.r * (p.kind === 'cabin' ? 0.55 : 0.85));
  const trees = [], bushes = [], rocks = [];
  for (let i = 0; i < 11000 && trees.length < 3000; i++) {
    const x = rng.range(-470, 470), z = rng.range(-470, 470), y = terrain.height(x, z);
    const density = fbm(x / 95, z / 95, cfg.seed + 55, 3);
    const roll = rng.next(), type = fbm(x / 130, z / 130, cfg.seed + 77, 2) > 0.52 ? 'birch' : 'pine', s = rng.range(0.75, 1.35), rot = rng.range(0, 6.28);
    if (y < 2 || terrain.slope(x, z) > 0.9 || roll > (density - 0.36) * 4.5 || nearPlace(x, z) || nearRoad(x, z, 2)) continue;
    trees.push({ type: rng.chance(0.12) ? (type === 'pine' ? 'birch' : 'pine') : type, x, y, z, s, rot });
    col.add({ cyl: true, x, z, r: 0.26 * s, minY: y - 1, maxY: y + 7 * s, mat: 'wood' });
  }
  for (let i = 0; i < 3000 && bushes.length < 900; i++) {
    const x = rng.range(-470, 470), z = rng.range(-470, 470), y = terrain.height(x, z), s = rng.range(0.7, 1.4);
    if (y < 1.8 || nearPlace(x, z) || nearRoad(x, z, 1)) continue;
    bushes.push({ x, y, z, s, rot: rng.range(0, 6.28) });
  }
  for (let i = 0; i < 1500 && rocks.length < 190; i++) {
    const x = rng.range(-480, 480), z = rng.range(-480, 480), y = terrain.height(x, z), s = rng.range(0.5, 2.1);
    if (y < -1.5 || nearPlace(x, z) || nearRoad(x, z, 3)) continue;
    rocks.push({ x, y, z, s, rot: rng.range(0, 6.28) });
    if (s > 0.8) col.add({ cyl: true, x, z, r: s * 0.85, minY: y - 1, maxY: y + s * 0.75, mat: 'concrete' });
  }

  const lootSpots = [];
  for (const b of buildings) for (const l of b.loot) lootSpots.push({ ...l, chance: LOOT.spotChance });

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
  return { cfg, terrain, col, places, buildings, wells, roads, trees, bushes, rocks, lootSpots, spawns };
}

export function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
