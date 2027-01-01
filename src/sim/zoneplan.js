import { CHB2, DUGA, HOWLERS, NPP, PRIPYAT, TOWERS, TOWN, YANIV, BRIDGES, ZONE_PLACES, outerRoads } from './geography.js';
import { placePerimeter } from './perimeter.js';
import { placeBases } from './bases.js';
import { SHELTER } from './config.js';
import { hash2, makeRng } from './rng.js';
import { VEHICLES } from './vehicles.js';
import { HAVENS } from './haven.js';
import { placeMines } from './trapdata.js';
import { placeSunk } from './sunk.js';
import { placeTunnels } from './tunnels.js';
import { placeYards } from './yard.js';
import { placeHalts } from './halts.js';
import { placeLabs } from './labplan.js';
import { placeRefuges, placeShelters, placeStalker } from './stalker.js';

/*
 * План усіх поселень Зони: де стоїть кожна будівля, паркан, стовп і машина. Самі стіни складаються пізніше,
 * коли гравець підходить (zone.js). struct: { type, x, z, rot, w, d, h, opt }; w і d уже повернуті за rot.
 */
const SIZE = { house: [8, 6], bighouse: [11, 7], shop: [10, 8], barn: [9, 14], shed: [3.6, 3.6], garage: [6.4, 8], barracks: [15, 7], hangar: [12, 18], ruin: [8, 6] };

export function makePlan(cfg, roads, terrain) {
  const rng = makeRng(cfg.seed + 1), S = [], fences = [], props = [], wires = [], wells = [], pumps = [], cars = [], wrecks = [], streets = [], pads = [], grid = new Map(), key = (x, z) => `${Math.floor(x / 64)}|${Math.floor(z / 64)}`;
  // Дороги за клітинками, щоб нічого не поставити на проїзній частині
  const rg = new Map(), roadIn = (a, b, w) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n, k = key(x, z); if (!rg.has(k)) rg.set(k, []); rg.get(k).push([x, z, w]); } };
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) roadIn(r.pts[i - 1], r.pts[i], r.w);
  const onRoad = (x, z, w, d, m = 1) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [rx, rz, rw] of rg.get(key(x + i * 64, z + j * 64)) ?? []) if (Math.hypot(Math.max(0, Math.abs(rx - x) - w / 2), Math.max(0, Math.abs(rz - z) - d / 2)) < rw + m) return true; return false; };
  const taken = (x, z, w, d, m = 1.5) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of grid.get(key(x + i * 64, z + j * 64)) ?? []) if (Math.abs(s.x - x) < (s.w + w) / 2 + m && Math.abs(s.z - z) < (s.d + d) / 2 + m) return true; return false; };
  const add = (type, x, z, rot = 0, [w, d] = SIZE[type] ?? [4, 4], opt = {}, { force = false, h = 4, gap = 1.5 } = {}) => {
    if (rot % 2) [w, d] = [d, w]; if (!force && (onRoad(x, z, w, d) || taken(x, z, w, d, gap))) return null;
    const s = { type, x, z, rot, w, d, h, opt }; S.push(s); for (let gx = Math.floor((x - w / 2) / 64); gx <= Math.floor((x + w / 2) / 64); gx++) for (let gz = Math.floor((z - d / 2) / 64); gz <= Math.floor((z + d / 2) / 64); gz++) { const k = `${gx}|${gz}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } return s;
  };
  const street = (kind, w, pts, own = null) => { roads.push({ kind, w, pts, street: true, own }); for (let i = 1; i < pts.length; i++) roadIn(pts[i - 1], pts[i], w); streets.push(pts); };
  const pad = (x, z, w, d) => pads.push({ x, z, w: w / 2, d: d / 2 }), path = (...pts) => roads.push({ kind: 'path', w: 1.3, pts, street: true }); // мощені площі й доріжки
  const prop = (type, x, z, rot = 0, r = 0, h = 1) => { if (!taken(x, z, 1, 1, 0.3)) { const o = { type, x, z, rot, r, h }; props.push(o); return o; } return null; };
  const car = (type, x, z, yaw, more = {}) => cars.push({ type, x, z, yaw, ready: false, ...more });
  const wreck = (x, z, rot) => { if (!taken(x, z, 4, 4, 0.5)) wrecks.push({ x, z, rot }); };
  const fence = (x0, z0, x1, z1, h, mat) => { // довгі паркани ділимо, щоб кожен лежав у своїй ділянці
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 60)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = [x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b]; const m = [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2]; if (!onRoad(m[0], m[1], Math.abs(f[2] - f[0]) || 0.2, Math.abs(f[3] - f[1]) || 0.2, 0.5)) fences.push({ x: m[0], z: m[1], a: [...f, h, mat] }); }
  };
  const rings = [];
  const ring = (x, z, w, d, gates, h = 2.6) => { // бетонна огорожа з проїздами [сторона, зсув, ширина]
    rings.push({ x, z, w, d, gates: gates.map(([side, at]) => (side === 'n' ? [x + at, z - d, 0, -1] : side === 's' ? [x + at, z + d, 0, 1] : side === 'w' ? [x - w, z + at, -1, 0] : [x + w, z + at, 1, 0])) }); // проїзди знають і люди (nav.js)
    for (const [k, ax, az, bx, bz] of [['n', -w, -d, w, -d], ['s', -w, d, w, d], ['w', -w, -d, -w, d], ['e', w, -d, w, d]]) { let cur = -1; const L = k === 'n' || k === 's' ? w : d, put = (a, b) => { if (b - a < 0.02) return; k === 'n' || k === 's' ? fence(x + a * L, z + az, x + b * L, z + az, h, 'concrete') : fence(x + ax, z + a * L, x + ax, z + b * L, h, 'concrete'); }; for (const g of gates.filter((q) => q[0] === k)) { put(cur, (g[1] - g[2] / 2) / L); cur = (g[1] + g[2] / 2) / L; } put(cur, 1); }
  };
  const poles = (x0, z0, x1, z1, step = 34) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / step), rot = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2; let last = null; for (let i = 0; i <= n; i++) { const p = prop('pole', x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, rot, 0.14, 7); if (p && last) wires.push([last, p]); last = p; } };
  const block = (type, x, z, rot, size, opt, h, force) => add(type, x, z, rot, size, opt, { h, force, gap: 3 });
  const flats = (x, z, rot, floors, sections = 3) => block('panel', x, z, rot, [sections * 15 + 1, 14.5], { floors, sections }, floors * 3 + 1);
  const hall = (x, z, rot, use, floors, bays, mat) => block('hall', x, z, rot, [bays * 6 + 1, 17], { use, floors, bays, mat }, floors * 3 + 1);
  const garages = (x, z, n, rot) => { for (let i = 0; i < n; i++) add('garage', x + (rot % 2 ? 0 : i * 6.9), z + (rot % 2 ? i * 6.9 : 0), rot, [6.5, 8], { mat: 'brick', roof: 'roofG' }, { gap: 0.2 }); };
  const litter = (x, z, w, d, n, list) => { for (let i = 0; i < n; i++) { const t = rng.pick(list), px = x + rng.range(-w, w), pz = z + rng.range(-d, d); if (!onRoad(px, pz, 1, 1, 0.2)) prop(t, px, pz, rng.range(0, 6.28), { bin: 0.35, barrel: 0.3, woodpile: 0.6, hayroll: 0.8 }[t] ?? 0, 0.9); } };

  // ---------- Прип'ять ----------
  {
    const [X, Z] = PRIPYAT, L = 750;
    for (const k of [-750, -450, -150, 150, 450, 750]) { street('street', k === 150 ? 5 : 3.6, [[X + k, Z - L], [X + k, Z + L]]); street('street', k === -150 ? 5 : 3.6, [[X - L, Z + k], [X + L, Z + k]]); }
    const at = (i, j, dx, dz) => [X + i * 300 + dx, Z + j * 300 + dz], quarter = (i, j, floors, mid) => {
      for (const s of [-1, 1]) { flats(...at(i, j, s * 38, -112), 0, floors[0]); flats(...at(i, j, s * 38, 112), 2, floors[1]); }
      flats(...at(i, j, -122, 0), 1, floors[2], 2); flats(...at(i, j, 122, 0), 3, floors[3], 2);
      if (mid === 'kinder') hall(...at(i, j, 0, 0), 0, 'kinder', 2, 6, 'plasterY'); else if (mid === 'store') block('store', ...at(i, j, 0, 0), 0, [35, 21], { text: rng.pick(['ПРОДУКТИ', 'ГАСТРОНОМ', 'МЕБЛІ']) }, 6); else if (mid === 'garages') { garages(X + i * 300 - 30, Z + j * 300 - 12, 8, 0); garages(X + i * 300 - 30, Z + j * 300 + 14, 8, 2); } else if (mid === 'tower') flats(...at(i, j, 0, 0), 0, 16, 2);
      for (const s of [-1, 1]) flats(...at(i, j, s * 62, 0), s < 0 ? 1 : 3, floors[s < 0 ? 1 : 0]); for (const s of [-1, 1]) { path(at(i, j, -95, s * 97), at(i, j, 95, s * 97)); path(at(i, j, s * 48, -97), at(i, j, s * 48, 97)); path(at(i, j, s * 95, -143), at(i, j, s * 95, 143)); } pad(...at(i, j, 0, 84), 34, 16);
      add('swings', ...at(i, j, -30, 60), 0, [8, 4]); litter(...at(i, j, 0, 0), 110, 110, 9, ['bench', 'bench', 'bin', 'junk', 'junk', 'bin']); for (const [dx, dz] of [[-60, 90], [30, 88], [92, -30]]) if (rng.chance(0.6)) wreck(...at(i, j, dx, dz), rng.int(0, 3));
      const [cx, cz] = at(i, j, rng.pick([-75, 75]), 84); if (rng.chance(0.55)) car(rng.pick(['zhiguli', 'volga', 'zaz', 'niva', 'bus', 'zhiguli', 'zaz', 'golf', 'uaz']), cx, cz, 1.57 + rng.range(-0.2, 0.2), { frame: rng.chance(0.2) });
    };
    // Центр: площа, ДК, готель, виконком, за палацом парк з колесом
    block('culture', ...at(0, 0, -30, -70), 0, [48, 40], {}, 13); hall(...at(1, 0, -95, -40), 3, 'hotel', 8, 7, 'plasterW'); hall(...at(1, 0, 40, -112), 0, 'office', 5, 9, 'panel'); flats(...at(1, 0, 118, 30), 3, 9, 2); flats(...at(1, 0, 10, 112), 2, 16, 2); block('panel', ...at(0, 0, 118, 60), 3, [31, 14.5], { floors: 16, sections: 2, slogan: 'ХАЙ БУДЕ АТОМ РОБІТНИКОМ' }, 49); flats(...at(0, 0, -118, 60), 1, 16, 2);
    pad(X - 20, Z + 30, 150, 150); pad(X + 200, Z - 30, 60, 120); path(at(0, 0, -30, -100), at(0, -1, -30, 60), at(0, -1, 0, 0)); pad(...at(0, -1, 0, 12), 110, 80); pad(...at(0, 1, 0, -100), 130, 34); pad(...at(-1, 1, -50, -38), 70, 16); pad(...at(1, -1, -10, 30), 90, 36); pad(...at(2, 1, 5, 20), 90, 50); pad(...at(2, 2, -50, -45), 60, 26); pad(...at(-2, 2, -10, -10), 160, 34); pad(...at(-1, 1, 40, 60), 80, 36); pad(...at(2, 0, 50, 60), 40, 40);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) prop('bench', X + s * 24 - 30, Z + i * 11, Math.PI / 2 * s); prop('phonebox', X + 70, Z + 122, 0, 0.5, 2.2); prop('phonebox', X + 72, Z + 122, 0, 0.5, 2.2);
    block('wheel', ...at(0, -1, 20, 10), 0, [27, 8], {}, 27); block('dodgems', ...at(0, -1, -30, 30), 0, [21, 14], {}, 5); add('swings', ...at(0, -1, -10, -30), 0, [8, 4]); add('swings', ...at(0, -1, 55, -30), 1, [8, 4]); add('shop', ...at(0, -1, -70, 80), 0, SIZE.shop, { mat: 'tileB' }); litter(...at(0, -1, 0, 0), 90, 90, 14, ['bench', 'bench', 'bin', 'junk']); flats(...at(0, -1, -38, -112), 0, 9); flats(...at(0, -1, 60, -112), 0, 9); wreck(...at(0, -1, 60, 60), 1);
    block('stand', ...at(-1, -1, 0, -70), 0, [72, 10], {}, 7); block('stand', ...at(-1, -1, 0, 78), 2, [72, 10], {}, 7); add('goal', ...at(-1, -1, -52, 0), 1, [8, 2]); add('goal', ...at(-1, -1, 52, 0), 3, [8, 2]); flats(...at(-1, -1, -122, 0), 1, 5); flats(...at(-1, -1, 122, 0), 3, 5);
    block('store', ...at(0, 1, -40, -70), 0, [35, 21], { text: 'УНІВЕРМАГ' }, 6); block('store', ...at(0, 1, 40, -70), 0, [27, 19], { text: 'РЕСТОРАН', w: 26, d: 18 }, 6); flats(...at(0, 1, -38, 112), 2, 9); flats(...at(0, 1, 38, 112), 2, 9); flats(...at(0, 1, -122, 20), 1, 9, 2); flats(...at(0, 1, 122, 20), 3, 9, 2); add('garage', ...at(0, 1, 0, 30), 0);
    block('pool', ...at(-1, 1, -50, -60), 0, [38, 24], {}, 9); hall(...at(-1, 1, 40, 30), 0, 'school', 3, 13, 'panel'); flats(...at(-1, 1, 38, -112), 0, 9); flats(...at(-1, 1, -122, 60), 1, 9, 2); add('goal', ...at(-1, 1, -60, 80), 0, [8, 2]);
    hall(...at(1, -1, -10, 0), 0, 'school', 3, 13, 'plasterY'); flats(...at(1, -1, -38, -112), 0, 5); flats(...at(1, -1, 38, -112), 0, 5); flats(...at(1, -1, 0, 112), 2, 9); flats(...at(1, -1, 122, 0), 3, 5); litter(...at(1, -1, 0, 50), 60, 20, 6, ['bench', 'junk']);
    hall(...at(2, 1, 0, -60), 0, 'hospital', 5, 13, 'tileW'); hall(...at(2, 1, -60, 40), 1, 'hospital', 3, 7, 'plasterW'); hall(...at(2, 1, 70, 40), 3, 'hospital', 2, 7, 'plasterW'); car('van', ...at(2, 1, 0, 20), 0.4); flats(...at(2, 1, 0, 112), 2, 5);
    block('firehouse', ...at(2, 2, -50, -70), 0, [40, 15], {}, 16); garages(X + 600 + 30, Z + 600 - 80, 9, 0); car('bus', ...at(2, 2, -50, -45), 0.1); add('station', ...at(2, 2, 40, 60), 0, [27, 12]); hall(...at(2, 2, -60, 60), 0, 'office', 3, 7, 'brick');
    block('works', ...at(-2, 2, -10, -60), 0, [61, 25], { w: 60, d: 24 }, 9); block('works', ...at(-2, 2, -10, 40), 2, [61, 25], { w: 60, d: 24, loot: 'military' }, 9); hall(...at(-2, 2, 90, 0), 3, 'office', 4, 7, 'panel'); ring(X - 600, Z + 600, 135, 130, [['e', 0, 12], ['n', -60, 12]]); car('pickup', ...at(-2, 2, 50, 0), 1.2);
    block('store', ...at(2, 0, 80, 60), 1, [27, 19], { text: 'КАФЕ', w: 26, d: 18 }, 6); for (const [i, dz] of [[0, -112], [1, 112]]) { flats(...at(2, 0, -38, dz), i * 2, 9); flats(...at(2, 0, 38, dz), i * 2, 9); } flats(...at(2, 0, -122, 0), 1, 5, 2);
    [[-2, -2, [9, 9, 5, 5], 'kinder'], [-1, -2, [5, 5, 9, 9], 'store'], [0, -2, [9, 9, 9, 5], 'garages'], [1, -2, [5, 9, 5, 5], 'kinder'], [2, -2, [9, 5, 5, 9], 'tower'], [2, -1, [5, 5, 9, 5], 'kinder'], [-2, -1, [5, 9, 9, 9], 'store'], [-2, 0, [9, 5, 5, 9], 'kinder'], [-1, 0, [9, 9, 5, 9], 'garages'], [-2, 1, [5, 5, 5, 5], 'store'], [1, 1, [9, 9, 9, 9], 'kinder'], [-1, 2, [5, 5, 9, 5], 'garages'], [0, 2, [9, 5, 5, 5], 'store'], [1, 2, [5, 5, 5, 9], 'kinder']].forEach((q) => quarter(...q));
    add('welcome', X + 165, Z + 815, 0, [8, 2], { text: 'ПРИП\'ЯТЬ', year: '1970' }, { force: true }); add('checkpoint', X + 150, Z + 850, 0, [27, 12], {}, { force: true, h: 3 });
    for (const [a, b] of [[-150, 150], [150, -150]]) { poles(X + a + 8, Z - 700, X + a + 8, Z + 700, 46); poles(X - 700, Z + b + 8, X + 700, Z + b + 8, 46); }
  }
  // ---------- ЧАЕС ----------
  {
    const [X, Z] = NPP, o = (t, x, z, r, s, opt, h) => add(t, X + x, Z + z, r, s, opt, { force: true, h });
    o('turbines', 60, 40, 0, [482, 42], {}, 27); o('reactor', 250, -18.2, 0, [70, 38], { w: 70, d: 38, h: 44 }, 58); o('reactor', 160, -18.2, 0, [70, 38], { w: 70, d: 38, h: 44 }, 58); o('reactor', 0, -20.2, 0, [86, 42], { w: 86, d: 42, h: 50 }, 64); o('sarcophagus', -112, -20, 0, [96, 78], {}, 60);
    o('stack', -52, -14, 0, [11, 11], { h: 150, r: 5 }, 150); o('stack', 205, -30, 0, [9, 9], { h: 110, r: 3.6 }, 110); o('gallery', 107, 8, 0, [346, 14], { w: 346, d: 14, h: 32 }, 46);
    hall(X + 40, Z + 100, 2, 'office', 5, 11, 'panel'); hall(X + 200, Z + 100, 2, 'office', 3, 9, 'plasterW'); block('works', X - 190, Z + 110, 0, [61, 25], { w: 60, d: 24, loot: 'military' }, 9); block('works', X + 330, Z + 120, 0, [61, 25], { w: 60, d: 24 }, 9);
    block('monument', X - 60, Z + 130, 0, [6, 6], { kind: 'angel' }, 8); street('asphalt', 4, [[X - 380, Z + 180], [X + 420, Z + 180]]); street('asphalt', 3.6, [[X, Z + 180], [X, Z + 370]]); street('asphalt', 3.6, [[X - 230, Z + 180], [X - 230, Z - 110], [X + 330, Z - 110], [X + 330, Z + 90]]);
    pad(X + 40, Z + 142, 700, 62); pad(X - 110, Z + 75, 100, 90); ring(X + 30, Z + 20, 400, 200, [['s', -30, 14], ['e', 160, 10], ['w', 160, 10]]); for (const [x, z] of [[-360, 200], [420, 200], [-360, -170], [420, -170]]) add('watchtower', X + x, Z + z, 0, [3, 3]); add('checkpoint', X, Z + 235, 0, [27, 12], {}, { force: true });
    for (const [x, z, t] of [[80, 160, 'bus'], [90, 160, 'van'], [-120, 160, 'pickup'], [260, 165, 'volga']]) car(t, X + x, Z + z, rng.range(-0.3, 0.3)); for (let i = 0; i < 9; i++) wreck(X + rng.range(-330, 380), Z + rng.range(135, 170), rng.int(0, 3)); litter(X + 40, Z + 150, 330, 20, 26, ['barrel', 'junk', 'cone', 'bin']);
    for (let i = 0; i < 4; i++) { add('bags', X - 12 + i * 8, Z + 215, 0, [3, 1]); }
    // ЛЕП від станції
    for (const line of [[[X + 420, Z - 150], [X + 420, Z - 700], [6500, -8600], [12000, -9200]], [[X - 330, Z - 150], [X - 700, Z - 420], [-7600, -6900], [-12000, -6500]], [[X - 330, Z + 230], [X - 900, Z + 900], [-5200, -2600], [-5000, 1500], [-4900, 4500], [-4700, 12000]]]) for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 300)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; add('pylon', x, z, 0, [7, 7], {}, { h: 34 }); } }
    add('cooling', TOWERS[0] + 70, TOWERS[1] - 40, 0, [100, 100], { h: 92, full: true }, { force: true, h: 92 }); add('cooling', TOWERS[0] - 90, TOWERS[1] + 50, 0, [100, 100], { h: 34, full: false }, { force: true, h: 34 }); add('works', TOWERS[0] - 30, TOWERS[1] - 120, 0, [61, 25], { w: 60, d: 24 }, { h: 9 });
  }
  // ---------- Чорнобиль ----------
  {
    const [X, Z] = TOWN; for (const k of [-660, -440, -220, 0, 220, 440]) street('street', k === 0 ? 4 : 3, [[X - 700, Z + k], [X + 700, Z + k]]); for (const k of [-700, -350, 0, 350, 700]) street('street', k === 0 ? 4 : 3, [[X + k, Z - 660], [X + k, Z + 660]]);
    hall(X - 60, Z - 45, 0, 'office', 3, 9, 'plasterY'); block('store', X + 50, Z - 34, 0, [35, 21], { text: 'УНІВЕРСАМ' }, 6); block('monument', X - 40, Z + 40, 0, [6, 6], { kind: 'star' }, 8); hall(X + 110, Z + 60, 2, 'hotel', 3, 7, 'plasterW'); block('church', X - 260, Z + 70, 2, [10, 18], {}, 18); block('firehouse', X + 220, Z - 50, 0, [40, 15], {}, 16); hall(X - 200, Z - 60, 0, 'hospital', 3, 9, 'tileW'); hall(X + 200, Z + 280, 0, 'school', 3, 9, 'plasterY'); block('works', X + 520, Z - 560, 0, [61, 25], { w: 60, d: 24 }, 9);
    pad(X, Z + 32, 180, 50); pad(X, Z - 18, 150, 22); pad(X + 440, Z + 40, 40, 44); pad(X + 220, Z - 28, 50, 26); pad(X - 200, Z - 36, 60, 22);
    for (let i = 0; i < 4; i++) { flats(X - 300 + i * 65, Z - 265, 0, 5); flats(X + 60 + i * 65, Z - 175, 2, i % 2 ? 5 : 4); } add('canopy', X + 440, Z + 45, 0, [8, 10], {}, { h: 5 }); add('shop', X + 425, Z + 45, 1); garages(X + 480, Z + 40, 6, 0);
    for (const j of [-660, -440, -220, 0, 220, 440]) for (const side of [-1, 1]) for (let u = -680; u < 690; u += rng.range(21, 29)) { const t = rng.pick(['house', 'bighouse', 'bighouse', 'house', 'ruin', 'shed', 'garage']); if (rng.chance(0.84)) { const s = add(t, X + u, Z + j + side * 14, side < 0 ? 0 : 2, SIZE[t]); if (s && rng.chance(0.5)) fence(X + u - 8, Z + j + side * 6, X + u + 8, Z + j + side * 6, 1.2, 'wood'); if (s && rng.chance(0.35)) add(rng.pick(['shed', 'shed', 'barn']), X + u + 3, Z + j + side * 38, side < 0 ? 0 : 2, undefined, { mat: 'wood' }); if (rng.chance(0.12)) wells.push({ x: X + u + 9, z: Z + j + side * 11 }); } }
    for (let i = 0; i < 22; i++) { const u = rng.range(-660, 660), j = rng.pick([-660, -440, -220, 0, 220, 440]); if (i < 12) wreck(X + u, Z + j + rng.pick([-6, 6]), 1); else car(rng.pick(['zhiguli', 'lanos', 'volga', 'zaz', 'niva', 'van', 'pickup', 'golf', 'golf', 'uaz', 'raptor']), X + u, Z + j + rng.pick([-6.5, 6.5]), 1.57, { ready: i === 12, frame: i > 19 }); }
    for (const j of [-440, 0, 440]) poles(X - 690, Z + j - 5.5, X + 690, Z + j - 5.5, 40); add('welcome', X - 760, Z + 14, 1, [8, 2], { text: 'ЧОРНОБИЛЬ', year: '1193' }, { force: true }); add('busstop', X + 20, Z + 9, 2, [5.6, 3]); litter(X, Z, 680, 600, 60, ['bench', 'bin', 'junk', 'woodpile', 'barrel']);
    for (let i = 0; i < 6; i++) prop('boat', X + 520 + i * 14, Z - 690 - i * 6, 0.6 + i * 0.3);
  }
  // ---------- Чорнобиль-2 і «Дуга» ----------
  {
    const [X, Z] = CHB2; add('duga', DUGA[0], DUGA[1], 0, [454, 24], { n: 11, step: 45, h: 146 }, { force: true, h: 146 }); add('duga', DUGA[0] + 400, DUGA[1] + 14, 0, [258, 20], { n: 8, step: 36, h: 92 }, { force: true, h: 92 });
    hall(X + 60, Z - 110, 0, 'barracks', 3, 11, 'brick'); hall(X - 60, Z - 110, 0, 'office', 2, 9, 'panel'); flats(X + 110, Z + 40, 3, 5, 2); flats(X + 60, Z + 110, 2, 5, 2); add('hangar', X - 120, Z - 20, 1, SIZE.hangar); add('hangar', X - 120, Z + 20, 1, SIZE.hangar); add('barracks', X - 60, Z + 80, 2); add('barracks', X - 90, Z + 100, 2); hall(X - 40, Z + 130, 2, 'school', 2, 6, 'plasterY');
    ring(X, Z, 175, 160, [['e', 0, 14], ['n', -100, 14], ['w', 0, 12], ['s', 130, 10]]); for (const [x, z] of [[160, -145], [-160, 145], [160, 145], [-160, -145]]) add('watchtower', X + x, Z + z, 0, [3, 3]); for (let i = 0; i < 5; i++) add('bags', X + 160, Z - 12 + i * 6, 1, [3, 1]); street('asphalt', 3, [[X - 170, Z], [X + 170, Z]]); street('asphalt', 3, [[X - 100, Z - 155], [X - 100, Z], [X - 100, Z + 150]]);
    pad(X + 30, Z - 45, 130, 70); street('asphalt', 3, [[X, Z], [X, DUGA[1] - 45], [DUGA[0] - 200, DUGA[1] - 45]]); hall(DUGA[0] + 60, DUGA[1] - 72, 0, 'office', 2, 15, 'panel'); car('bus', X + 30, Z + 14, 1.5); car('pickup', X - 80, Z - 14, 1.5); car('niva', X + 60, Z - 70, 0.2, { frame: true }); litter(X, Z, 160, 140, 24, ['barrel', 'junk', 'cone', 'bin']); wreck(X + 20, Z - 40, 0); wreck(X + 90, Z + 80, 1);
  }
  // ---------- Янів ----------
  {
    const [X, Z] = YANIV; for (const k of [-9, 6, 12]) street('rail', 1.5, [[X - 330, Z + k], [X + 330, Z + k]]); add('station', X, Z + 26, 2, [27, 12], {}, { h: 6 }); block('works', X - 150, Z + 34, 2, [61, 25], { w: 60, d: 22 }, 9); add('barracks', X + 90, Z + 28, 2); garages(X + 150, Z + 34, 5, 2);
    for (let i = 0; i < 22; i++) if (rng.chance(0.62)) add('wagon', X - 310 + i * 28.5, Z + rng.pick([-9, 6, 12]), 0, [14, 3.2], { open: rng.chance(0.4) }, { force: true }); litter(X, Z + 45, 250, 25, 18, ['barrel', 'junk', 'woodpile', 'bin']); car('zhiguli', X + 40, Z + 48, 1.4); car('van', X - 60, Z + 52, 1.6);
  }

  // ---------- села, ферми, пости ----------
  const kit = { rng, add, street, pad, prop, car, wreck, ring, poles, hall, garages, litter, wells }; placeStalker(kit, ZONE_PLACES);
  let vi = 0;
  for (const p of ZONE_PLACES) {
    const { x: X, z: Z } = p;
    if (p.kind === 'village') {
      const len = p.rows * 24, along = p.axis === 'x', at = (u, v) => (along ? [X + u, Z + v] : [X + v, Z + u]), lanes = p.lanes === 2 ? [-55, 55] : [0], shop = rng.int(3, p.rows - 4), school = p.rows > 18;
      for (const v of lanes) {
        street('dirt', 2.6, [at(-len / 2 - 20, v), at(len / 2 + 20, v)]); const [ax, az] = at(-len / 2, v - 5.5), [bx, bz] = at(len / 2, v - 5.5); poles(ax, az, bx, bz, 36);
        for (let i = 0; i < p.rows; i++) for (const s of [-1, 1]) {
          const u = (i + 0.5) * 24 - len / 2 + rng.range(-2.5, 2.5), rot = along ? (s < 0 ? 0 : 2) : (s < 0 ? 1 : 3); let t = rng.pick(['house', 'house', 'house', 'bighouse', 'ruin', 'ruin', null]);
          if (v === lanes[0] && s < 0) { if (i === shop) t = 'shop'; if (i === shop + 1) t = 'garage'; } if (!t) continue;
          const [x, z] = at(u, v + s * 13), h = add(t, x, z, rot, SIZE[t], ['house', 'bighouse', 'ruin'].includes(t) && rng.chance(0.45) ? { mat: 'wood' } : {}); if (!h) continue;
          if (rng.chance(0.6)) { const f0 = at(u - 9, v + s * 6), f1 = at(u + 9, v + s * 6); fence(...f0, ...f1, 1.2, 'wood'); } if (rng.chance(0.55)) add(rng.pick(['shed', 'shed', 'barn']), ...at(u + rng.range(-4, 4), v + s * 34), rot, undefined, { mat: 'wood' });
          if (rng.chance(0.16)) { const [wx, wz] = at(u + 9, v + s * 9); wells.push({ x: wx, z: wz }); } if (rng.chance(0.3)) { const [q, w] = at(u + rng.range(-8, 8), v + s * 24); prop(rng.pick(['woodpile', 'junk', 'hayroll', 'barrel']), q, w, rng.range(0, 3), 0.5, 0.9); }
        }
      }
      if (school) hall(...at(0, 0), along ? 0 : 1, 'school', 2, 7, 'plasterY'); if (p.name === 'Копачі') { hall(X + 60, Z + 30, 3, 'kinder', 2, 6, 'plasterY'); for (let i = 0; i < 9; i++) add('mound', X - 70 + (i % 3) * 22, Z - 60 + Math.floor(i / 3) * 26, 0, [9, 7]); }
      const [sx, sz] = at(-len / 2 - 24, 8); add('townsign', sx, sz, along ? 1 : 0, [4, 1], { text: p.name.toUpperCase() }); add('busstop', ...at(6, lanes[0] + 8), along ? 2 : 3, [5.6, 3]); const [mx, mz] = at(-16, lanes[0] + 20); add('monument', mx, mz, 0, [6, 6], { kind: 'star' });
      for (let i = 0; i < 4; i++) { const [cx, cz] = at(rng.range(-len / 2, len / 2), lanes.at(-1) + rng.pick([-4.6, 4.6])); if (i > 1) wreck(cx, cz, along ? 1 : 0); else car(rng.pick(['zhiguli', 'zaz', 'niva', 'volga', 'pickup', 'lanos', 'van', 'bus', 'golf', 'uaz', 'uaz']), cx, cz, along ? 1.57 : 0, { ready: i === 0 && vi++ % 2 === 0, frame: i === 1 && rng.chance(0.4) }); }
    } else if (p.kind === 'farm') {
      add('barn', X - 16, Z - 8, 0, SIZE.barn, { mat: 'wood' }); add('barn', X + 16, Z - 8, 0, SIZE.barn, { mat: 'wood' }); add('bighouse', X, Z + 22, 2); add('garage', X + 24, Z + 20, 3); add('shed', X - 24, Z + 18, 1, SIZE.shed, { mat: 'wood' }); wells.push({ x: X + 6, z: Z + 8 }); litter(X, Z, 32, 28, 9, ['hayroll', 'woodpile', 'barrel', 'junk']); car(rng.pick(['pickup', 'niva', 'uaz']), X + 4, Z - 20, 1.5); wreck(X - 4, Z + 36, 1);
    } else if (p.kind === 'checkpoint') { pad(X, Z + 4, 44, 36); add('checkpoint', X, Z, 0, [27, 12], {}, { force: true }); add('barracks', X + 28, Z + 20, 3); add('watchtower', X - 18, Z - 14, 0, [3, 3]); add('hangar', X - 34, Z + 20, 1); car(hash2(X, Z, 83) < 0.12 ? 'raptor3' : hash2(X, Z, 83) < 0.2 ? 'raptor2' : hash2(X, Z, 83) < 0.35 ? 'raptor' : hash2(X, Z, 83) < 0.47 ? 'hybrid' : hash2(X, Z, 83) < 0.55 ? 'truck' : hash2(X, Z, 83) < 0.75 ? 'uaz' : 'pickup', X + 14, Z + 24, 0.3); prop('barrel', X + 16, Z + 6, 0, 0.3, 0.9); }
    else if (p.kind === 'dump' && !p.plan) { for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const x = X - 96 + i * 24 + rng.range(-1, 1), z = Z - 78 + j * 26 + rng.range(-1, 1), q = rng.next(); if (q < 0.42) wreck(x, z, 0); else if (q < 0.62) add('wagon', x, z, 1, [14, 3.2], { open: true }); else if (q < 0.7) car(rng.pick(['bus', 'van', 'pickup', 'zaz', 'uaz', 'golf']), x, z, rng.range(-0.2, 0.2), { frame: rng.chance(0.5) }); } ring(X, Z, 125, 104, [['e', 0, 14]]); add('barracks', X + 100, Z - 80, 3); add('watchtower', X + 112, Z + 90, 0, [3, 3]); }
    else if (p.kind === 'cabin') { add(rng.pick(['shed', 'house', 'ruin']), X, Z, rng.int(0, 3), undefined, { mat: 'wood' }); prop('woodpile', X + 7, Z + 3, 0.4, 0.6, 0.9); if (hash2(X, Z, 1) > 0.5) wells.push({ x: X - 7, z: Z + 5 }); }
  }
  for (const b of BRIDGES) add('bridge', (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 0, [b.x1 - b.x0, b.z1 - b.z0], { deck: b }, { force: true, h: 2 });
  placeRefuges(kit, roads, (x, z) => Math.max(Math.abs(x), Math.abs(z)) > cfg.size / 2 - 60 || BRIDGES.some((q) => Math.abs(q.x0 - x) < 420 && Math.abs(q.z0 - z) < 420));
  // Уздовж доріг: кинуті машини, зупинки, знаки радіації, стовпи
  for (const r of roads) if (!r.street && r.kind !== 'rail') for (let i = 12; i < r.pts.length - 12; i++) {
    const [a, b] = [r.pts[i], r.pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, h = hash2(a[0], a[1], 77), side = h * 97 % 1 > 0.5 ? 1 : -1, x = a[0] + nx * side * (r.w + 1.6), z = a[1] + nz * side * (r.w + 1.6); if (BRIDGES.some((q) => Math.abs(q.x0 - x) < 420 && Math.abs(q.z0 - z) < 420)) continue;
    if (h < 0.012) wreck(x, z, Math.abs(nx) > Math.abs(nz) ? 0 : 1); else if (h < 0.02) prop('radsign', x, z, Math.atan2(b[0] - a[0], b[1] - a[1]), 0.08, 2); else if (h < 0.0235 && r.kind === 'asphalt') add('busstop', a[0] + nx * side * 8, a[1] + nz * side * 8, Math.abs(nx) > Math.abs(nz) ? (nx * side > 0 ? 3 : 1) : nz * side > 0 ? 2 : 0, [5.6, 3]); else if (h < 0.027) car(rng.pick(['zhiguli', 'volga', 'bus', 'lanos', 'niva', 'zaz', 'van', 'golf', 'uaz']), x, z, Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), { frame: h > 0.026 });
  }
  // Автобуси, поліцейські гібриди й вантажівки: у відомих місцях, кожне на найближчому вільному клаптику
  const park = (type, x, z, yaw, more) => { const L = VEHICLES[type].len; for (let i = 0; i < 60; i++) { const a = i * 2.4, r = Math.sqrt(i) * 4, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (taken(px, pz, L, L, 0.8) || onRoad(px, pz, 3, 3, 0.4) || [...cars, ...wrecks].some((q) => Math.hypot(q.x - px, q.z - pz) < L / 2 + 4) || props.some((q) => Math.hypot(q.x - px, q.z - pz) < L / 2 + 1.2)) continue; return car(type, px, pz, yaw, more); } };
  for (const [type, x, z, yaw] of [['coach', TOWN[0] + 60, TOWN[1] + 44, 1.57], ['coach', PRIPYAT[0] + 185, PRIPYAT[1] + 790, 0.1], ['coach', NPP[0] + 150, NPP[1] + 160, 1.5], ['coach', YANIV[0] + 10, YANIV[1] + 56, 1.6], ['hybrid', TOWN[0] - 20, TOWN[1] - 20, 1.57], ['hybrid', PRIPYAT[0] - 40, PRIPYAT[1] + 20, 0.3], ['hybrid', CHB2[0] + 150, CHB2[1] + 20, 1.5], ['truck', YANIV[0] - 100, YANIV[1] + 62, 1.6], ['truck', NPP[0] - 190, NPP[1] + 150, 1.4], ['truck', CHB2[0] - 95, CHB2[1] + 30, 0.2], ['truck', TOWN[0] + 520, TOWN[1] + 60, 1.57]]) park(type, x, z, yaw);
  for (const p of ZONE_PLACES) if (p.kind === 'village' && hash2(p.x, p.z, 91) < 0.4) park('coach', p.x + 14, p.z + 9, p.axis === 'x' ? 1.57 : 0); else if (p.kind === 'farm' && hash2(p.x, p.z, 92) < 0.18) park('truck', p.x + 10, p.z - 30, 1.5);
  placeShelters({ add, structs: S }, roads, terrain, { ...SHELTER, size: cfg.size, chunk: cfg.chunk }, (x, z) => BRIDGES.some((q) => Math.abs(q.x0 - x) < 420 && Math.abs(q.z0 - z) < 60)); // решта мапи стоїть, де стояла
  placeLabs({ add, onRoad }, ZONE_PLACES, terrain, cfg, taken); // останнє
  for (const [x, z] of HOWLERS) prop('howler', x, z, 0.3, 0.32, 12);
  const mines = placeMines({ props, onRoad, taken }, ZONE_PLACES, terrain, HAVENS); // мінні поля біля військових місць
  placeTunnels({ add }, cfg); placeSunk({ add, onRoad, taken }, terrain, cfg); placeHalts({ add, taken }, { zone: true, roads, terrain }); placeYards({ add, onRoad, taken }, terrain);
  for (const [x, z, yaw] of [[NPP[0] + 120, NPP[1] + 190, 1.5], [CHB2[0] + 60, CHB2[1] - 60, 0.4], [YANIV[0] + 60, YANIV[1] - 50, 1.6], [PRIPYAT[0] + 60, PRIPYAT[1] + 760, 0.2]]) park('rhino', x, z, yaw); // останнє
  for (const [x, z, yaw] of [[TOWN[0] - 60, TOWN[1] + 60, 1.57], [DUGA[0] - 60, DUGA[1] - 120, 0.5], [CHB2[0] - 40, CHB2[1] + 90, 1.4], [YANIV[0] - 40, YANIV[1] + 90, 0.3]]) park('nomad', x, z, yaw);
  for (const [x, z, yaw] of [[TOWN[0] + 120, TOWN[1] - 70, 0.2], [DUGA[0] + 70, DUGA[1] + 110, 1.3], [NPP[0] - 120, NPP[1] + 210, 0.6], [YANIV[0] + 110, YANIV[1] + 80, 1.5]]) park('dune', x, z, yaw);
  for (const [x, z, yaw] of [[TOWN[0] - 130, TOWN[1] + 60, 1.4], [PRIPYAT[0] - 150, PRIPYAT[1] + 300, 0.3], [CHB2[0] - 40, CHB2[1] + 90, 1.2], [YANIV[0] - 60, YANIV[1] - 70, 1.5]]) park('chumak', x, z, yaw);
  for (const [x, z, yaw] of [[CHB2[0] + 110, CHB2[1] + 40, 0.8], [NPP[0] + 190, NPP[1] + 150, 1.5], [TOWN[0] - 190, TOWN[1] - 60, 0.3]]) park('apc', x, z, yaw);
  for (const [x, z, yaw] of [[NPP[0] - 190, NPP[1] + 170, 0.2], [YANIV[0] + 150, YANIV[1] - 80, 1.5], [DUGA[0] - 110, DUGA[1] + 60, 0.9]]) park('apclab', x, z, yaw); // найновіше завжди в кінець
  // За периметром: дороги, великий паркан, бази. Усе після решти, щоб стара мапа не зсунулася
  for (const r of outerRoads()) { roads.push(r); for (let i = 1; i < r.pts.length; i++) roadIn(r.pts[i - 1], r.pts[i], r.w); }
  const P = { mines, structs: S, pads, fences, props, wires, wells, pumps, cars, wrecks, rings, onRoad, taken, roads }; placePerimeter({ add, fence, prop, car, pad, hall }, P, terrain); placeBases({ add, street, pad, prop, car, ring, hall }, ZONE_PLACES, P, terrain);
  return { mines, structs: S, pads, fences, props, wires, wells, pumps, cars, wrecks, rings, onRoad, taken };
}
