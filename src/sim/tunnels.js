import { DENS } from './dens.js';
import { ZONE_BLOCKS } from './blocks.js';
import { LAB_SITES } from './labdata.js';
import { FITS, descent, dungeon, fit, lamp, live, note } from './labplan.js';
import { PRIPYAT } from './geography.js';

/*
 * Колектор під південною вулицею Прип'яті: три відрізки по 256 м (кожен у своїй ділянці), зведені кінець у кінець, тому під містом можна пройти від краю до краю.
 * Складає їх той самий dungeon(), що й лабораторії (labplan.js), і живуть вони так само (labs.js): спільний струм LAB_SITES.pripyat, мешканці lair, а ще щури b.rats.
 * Посередині затоплений відрізок: b.pools (water.js). Пройти: пірнути під балкою, увімкнути насоси рубильником або обійти через кодові двері.
 * Координати місцеві: y = 0.1 підлога, вхід на +z. a, c: краї відрізка; вони мають лягти точно на межі ділянок.
 */
const ROW = PRIPYAT[1] + 168, HUTS = [-6540, -6290, -5960];
export const POOL = { x0: 30.5, x1: 89.5, hi: 1.2, lo: -0.72, floor: -0.9, beam: [58, 63, 0.75] };
DENS.tunnel = { sink: 6, roof: 3.7, void: [-128, -31.6, 128, -5], open: [[-1.5, -5, 1.5, 4]], w: 5, d: 12, need: 6.6, deep: true, area: [-128, -32, 128, 6] };

const PLAN = [
  { rooms: (a, c) => [[-60, -20, 40, -16, 'pipe'], [40, -20, c, -16, 'pipe'], [-100, -28, -60, -8, 'cots'], [10, -29, 24, -20, 'power'], [-30, -29, -14, -20, 'wash'], [20, -16, 36, -7, 'store'], [-42, -16, -26, -7, 'office'], [70, -29, 92, -20, 'nest'], [106, -16, 122, -8, 'store']],
    doors: (a, c) => [[40, -18, 'o', 2.4], [c, -18, 'o', 2.4], [-60, -18, 'd'], [16, -20, 'd'], [-22, -20, 'd'], [28, -16, 'd'], [-34, -16, 'd'], [80, -20, 'o', 1.6], [114, -16, 'd']],
    live: [[-80, -20, 'walker'], [-88, -14, 'toxic'], [-34, -11, 'crawler'], [60, -18, 'runner'], [104, -18, 'shade']], rats: [[82, -25, 5], [30, -18, 2]], notes: [[-36, -10]] },
  { rooms: (a, c) => [[a, -20, 28, -16, 'pipe'], [92, -20, c, -16, 'pipe'], [14, -29, 28, -20, 'arms'], [28, -29, 92, -25, 'way'], [92, -29, 108, -20, 'store'], [-60, -29, -40, -20, 'cots'], [-90, -16, -74, -7, 'cables'], [-34, -16, -14, -7, 'nest'], [124, -16, 138, -7, 'office']],
    doors: (a, c) => [[a, -18, 'o', 2.4], [28, -18, 'o', 3], [92, -18, 'o', 3], [c, -18, 'o', 2.4], [20, -20, 'c'], [28, -27, 'd'], [92, -27, 'd'], [100, -20, 'd'], [-50, -20, 'd'], [-82, -16, 'd'], [-24, -16, 'o', 1.6], [130, -16, 'd']],
    live: [[-70, -18, 'crawler'], [-50, -25, 'walker'], [60, -27, 'whisper'], [100, -24, 'toxic'], [120, -18, 'bloat']], rats: [[-24, -11, 5], [110, -18, 3]], notes: [], pool: true },
  { rooms: (a, c) => [[a, -20, -90, -16, 'pipe'], [-90, -20, 40, -16, 'pipe'], [-120, -29, -104, -20, 'cables'], [-150, -16, -134, -7, 'store'], [-70, -29, -44, -20, 'cots'], [-34, -16, -14, -7, 'nest'], [14, -29, 30, -20, 'guard'], [40, -28, 64, -8, 'cots'], [-160, -29, -146, -20, 'wash']],
    doors: (a, c) => [[a, -18, 'o', 2.4], [-90, -18, 'o', 2.4], [-112, -20, 'd'], [-142, -16, 'd'], [-56, -20, 'd'], [-24, -16, 'o', 1.6], [22, -20, 'd'], [40, -18, 'd'], [-152, -20, 'd']],
    live: [[-142, -11, 'walker'], [-100, -18, 'leaper'], [-58, -25, 'toxic'], [52, -18, 'walker'], [56, -14, 'bloat']], rats: [[-24, -11, 5], [-120, -18, 3]], notes: [[52, -12]] },
];
FITS.pipe = (b, rng, q, r, { fix }) => {
  const L = q.x1 - q.x0; for (let x = q.x0 + 3.2; x < q.x1 - 3; x += 6) { fix('tunpipe', x, q.z0 + 0.36, 0, [6, 1.25, 0.7]); b.prop('tunduct', x, q.z1 - 0.5, 0, null, 2.55); }
  for (let x = q.x0 + 14; x < q.x1 - 6; x += rng.range(22, 38)) fix('tunvalve', x, q.z1 - 0.35, 2, [1, 1.5, 0.6]); r.mess(Math.round(L / 5), ['rubble', 'debris', 'boards', 'papers', 'bottles', 'rubble']); for (let i = 0; i < L / 40; i++) { r.loot = rng.pick(['garage', 'home', 'medical', 'military']); r.floorLoot(0.7); }
};
FITS.cots = (b, rng, q, r, { fix, D }) => { // сховище цивільної оборони
  for (const z of D > 12 ? [q.z0 + 1.1, (q.z0 + q.z1) / 2, q.z1 - 1.1] : [q.z0 + 1.1, q.z1 - 1.1]) for (let x = q.x0 + 1.3; x < q.x1 - 1; x += 2.1) if (rng.chance(0.75) && fix('tunbunk', x, z, 0, [0.85, 1.75, 2]) && rng.chance(0.3)) b.loot(rng.pick(['home', 'medical', 'soldier']), x, 0.62, z);
  fix('tunfilter', q.x1 - 0.6, q.z0 + 3.4, 3, [1.5, 1.9, 0.9]); r.put('cabinet', 'e', null, { loot: 1 }); r.put('locker', 'w', null, { loot: 1 }); r.dine(null, 3); r.mess(9, ['gasmasks', 'papers', 'debris', 'bottles', 'toys', 'gasmasks']); r.loot = 'soldier'; r.floorLoot(1); r.loot = 'medical'; r.floorLoot(1);
};
FITS.nest = (b, rng, q, r, { fix }) => { for (let i = 0; i < 3; i++) fix('tunnest', rng.range(q.x0 + 1.5, q.x1 - 1.5), rng.range(q.z0 + 1.5, q.z1 - 1.5), rng.int(0, 3), [1.7, 0.4, 1.7]); r.put('shelf', 'e', null, { state: 'ruin' }); r.mess(12, ['rubble', 'debris', 'papers', 'boards', 'bottles']); r.loot = 'home'; r.floorLoot(1); r.loot = rng.pick(['medical', 'military']); r.floorLoot(1); };

/** Затоплений відрізок між двома порогами: дно на метр нижче, посередині балка, під якою лише вода. */
function pool(b) {
  const P = POOL, m = 'concrete', A = 28, B = 92, W = B - A, mid = (A + B) / 2, side = (z, holes) => { let cur = A; for (const [x, w] of holes) { b.box((cur + x - w / 2) / 2, -1.4, z, x - w / 2 - cur, 5, 0.26, m); b.box(x, 1.5, z, w, 2.1, 0.26, m); cur = x + w / 2; } b.box((cur + B) / 2, -1.4, z, B - cur, 5, 0.26, m); };
  b.box(mid, -1.3, -18, W, 0.4, 4, m); b.box(mid, 3.4, -18, W, 0.3, 4.3, m); side(-20, []); side(-16, [[46, 1.8], [76, 1.8]]);
  for (const [x, s] of [[A, 1], [B, -1]]) { for (const [k, h] of [[0.5, 0.5], [1.1, 0.9], [1.9, 1.3], [2.9, 0.86], [3.5, 0.42], [4.1, -0.02], [4.7, -0.46]]) b.box(x + s * k, -1.3, -18, k === 1.9 ? 1.4 : 0.6, h + 1.3, 3.8, m); }
  b.box((P.beam[0] + P.beam[1]) / 2, P.beam[2], -18, P.beam[1] - P.beam[0], 2.7, 3.8, m);
  // Дві затоплені комори збоку: туди ніхто не заходив, відколи стала вода
  for (const x of [46, 76]) { b.box(x, -1.3, -11.6, 12, 0.4, 8.8, m); b.box(x, 3.4, -11.6, 12, 0.3, 8.8, m); b.box(x, -1.4, -7.1, 12, 5, 0.26, m); for (const s of [-1, 1]) b.box(x + s * 6, -1.4, -11.6, 0.26, 5, 8.8, m); b.prop('safe', x - 5, -8.4, 1, [0.62, 1.1, 0.58], -0.9); b.prop('ammobox', x + 4, -9, 0, [0.98, 0.42, 0.44], -0.9); b.prop('chest', x + 1, -7.8, 0, [0.98, 0.62, 0.56], -0.9); for (const [t, i, z] of [['military', -2, -9], ['military', 2, -11], ['lab', -3, -12], ['medical', 3.4, -13]]) b.loot(t, x + i, -0.82, z); for (let i = 0; i < 3; i++) b.prop('debris', x - 3 + i * 3, -10 - i, i, null, -0.88); }
  for (let x = A + 9; x < B - 6; x += 9) { b.prop('rubble', x, -17 - (x % 2), x & 3, null, -0.88); lamp(b, x, 3.36, -18); } lamp(b, 46, 3.36, -11.5); lamp(b, 76, 3.36, -11.5);
  const box = (x0, z0, x1, z1) => { const [ax, az] = b.rotXZ(x0, z0), [bx, bz] = b.rotXZ(x1, z1); return { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz), hi: b.b.y + P.hi, lo: b.b.y + P.lo }; };
  b.b.pools = [box(P.x0 - 0.2, -19.9, P.x1 + 0.2, -16), box(40.1, -16, 51.9, -7.2), box(70.1, -16, 81.9, -7.2)];
}
ZONE_BLOCKS.tunnel = (b, rng, { n, a, c }, g) => {
  const D = DENS.tunnel, P = PLAN[n], key = 'pripyat'; Object.assign(b.b, { w: D.w, d: D.d, h: 3.4, sink: D.sink, slim: true, den: true, deep: true, lab: key, name: LAB_SITES[key].name, lamps: [], hot: [], lair: { key: `${key}${n}`, list: [] }, rats: [], dark: true });
  const [ax, az] = b.rotXZ(a, -31.6), [cx, cz] = b.rotXZ(c, -5); b.b.inside = { minX: Math.min(ax, cx), maxX: Math.max(ax, cx), minZ: Math.min(az, cz), maxZ: Math.max(az, cz) };
  const rooms = [[-4, -12, 4, -5, 'guard'], [-1.6, -16, 1.6, -12, 'way'], ...P.rooms(a, c)], doors = [[0, -5, 'o', 2.6], [0, -12, 'd'], [0, -16, 'o', 2.2], ...P.doors(a, c)];
  for (const q of dungeon(b, rooms, doors, { H: 3.2, floor: 'concrete' })) fit(b, rng, q, 0, key); if (P.pool) pool(b);
  descent(b, g(0, 0)); b.prop('tunhut', 0, 5.3, 0, null, g(0, 0));
  for (const [x, z, k] of P.live) live(b, x, 0.15, z, k); for (const [x, z, k] of P.rats) { const [X, Z] = b.rotXZ(x, z); b.b.rats.push([X, b.b.y + 0.15, Z, k]); } for (const [x, z] of P.notes) note(b, key, x, 0.2, z);
};
/** Ставить відрізки: останнє в плані, тож решта міста лишилася, де була. */
export function placeTunnels(kit, cfg) {
  const H = cfg.size / 2, S = cfg.chunk; for (const [n, x] of HUTS.entries()) { const x0 = Math.floor((x + H) / S) * S - H; kit.add('tunnel', x, ROW, 0, [DENS.tunnel.w, DENS.tunnel.d], { n, a: x0 - x, c: x0 + S - x, den: { void: [x0 - x, -31.6, x0 + S - x, -5], area: [x0 - x, -32, x0 + S - x, 6] } }, { h: 4, force: true }); }
}
/** Входи для перевірок і чит-меню. */
export const tunnelMouths = HUTS.map((x) => [x, ROW + 7]);
