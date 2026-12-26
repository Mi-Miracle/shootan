import { ZONE_BLOCKS, facade } from './blocks.js';
import { TEMPLATES, barrel, crate, stove, wardrobe, workbench } from './worldgen.js';

/*
 * Селище новачків біля Кордону: підвал торговця під насипом і хати, у яких живуть і працюють люди.
 * Хто де сидить чи стоїть, записує person() просто в споруду (b.b.folk): settle() у haven.js додає ім'я й справу за цим id.
 * Підвал справді нижче за землю: яму під ним копає рельєф (PITS у geography.js), тому y = 0 тут це дно ями, а поверхня на PIT.
 */
export const PIT = 3;
/** Насип над підвалом: висота над землею за місцем відносно його середини (без повороту). */
export const mound = (x, z) => { const k = Math.min(1, Math.max(0, 12.6 - Math.max(Math.abs(x), Math.abs(z)) - Math.max(0, Math.hypot(x, z) - 14.5) * 0.6) / 3.4); return (3 - 2 * k) * k * k * 1.02; };
/** q: куди людина дивиться (0: +z, 1: +x, 2: -z, 3: -x). pose: stand, sit (стілець), log (колода), guitar, lie. */
export function person(b, id, x, y, z, q, pose = 'stand') {
  const [wx, wz] = b.rotXZ(x, z), a = (b.b.rot + q) % 4; (b.b.folk ??= []).push({ id, x: wx, y: b.b.y + y, z: wz, yaw: Math.atan2(-[0, 1, 0, -1][a], -[1, 0, -1, 0][a]), pose });
}
const hid = (b, x, y, z, w, h, d, stuff) => { const o = b.box(x, y, z, w, h, d, 'hidden'); o.stuff = stuff; };
/** Полиця з товаром, спиною до стіни. */
const wares = (b, kind, x, z, q, y = 0.1) => b.prop(`wares:${kind}`, x, z, q, [1.6, 1.95, 0.42], y);
/** Те, що лежить на столі. */
const onTable = (b, kind, x, z, q = 0) => b.prop(`tabletop:${kind}`, x, z, q, null, 0.89);
const chair = (b, x, z, q) => b.prop('chair', x, z, q);

/** Чим обставлено хату того, хто в ній живе. Кістяк хати той самий, що й у решти сіл. */
const HOMES = {
  medic(b) {
    b.prop('plaintable', 1.7, -1.1, 0, [1.3, 0.79, 0.8]); onTable(b, 'medic', 1.7, -1.1); chair(b, 1.7, -1.85, 0); person(b, 'nina', 1.7, 0.1, -1.85, 0, 'sit'); wares(b, 'medic', 3.7, -1.6, 3); b.prop('cabinet', 0, -2.75, 0, [0.9, 1.7, 0.42]);
    for (const z of [-1.75, 1.6]) b.prop('medbed', -3.3, z, 0, [0.9, 0.6, 2]); person(b, 'tysha', -3.3, 0.68, -1.75, 0, 'lie'); b.prop('sink', 3.65, 2, 3, [0.6, 0.85, 0.5]); b.prop('lamp', -2.3, -2.6, 0); b.prop('curtain', 1.8, -2.86, 0); b.prop('curtain', 1.8, 2.86, 2);
  },
  arms(b) {
    b.prop('plaintable', 1.5, -0.9, 0, [1.3, 0.79, 0.8]); onTable(b, 'arms', 1.5, -0.9); person(b, 'porokh', 1.5, 0.1, -1.85, 0); wares(b, 'arms', 3.7, -1.6, 3); b.prop('gunrack', -3.89, -1.7, 1, null, 1.0); workbench(b, -0.1, -2.6, 0, 'none');
    b.prop('ammobox', -3.4, -2.1, 1, [0.98, 0.42, 0.44]); b.prop('ammobox', -3.4, -2.1, 1, [0.98, 0.42, 0.44], 0.52); b.prop('ammobox', -3.4, -0.95, 1, [0.98, 0.42, 0.44]); b.prop('cot', -3.45, 1.7, 0, [0.8, 0.5, 1.7]); crate(b, 3.3, 2.2); b.prop('curtain', 1.8, 2.86, 2);
  },
  sci(b) {
    b.prop('plaintable', 1.7, -1.1, 0, [1.3, 0.79, 0.8]); onTable(b, 'sci', 1.7, -1.1); chair(b, 1.7, -1.85, 0); person(b, 'orest', 1.7, 0.1, -1.85, 0, 'sit'); wares(b, 'sci', 3.7, -1.6, 3); b.prop('cabinet', 0, -2.75, 0, [0.9, 1.7, 0.42]); b.prop('desk', -3.6, -1.4, 1, [1.2, 0.76, 0.6]); b.prop('radio', -3.6, -1.4, 1, null, 0.87);
    b.prop('cot', -3.45, 1.7, 0, [0.8, 0.5, 1.7]); b.prop('books', -2.5, -2.4, 0); b.prop('papers', 0.4, 0.9, 1); b.prop('lamp', 3.5, 0.3, 0); b.prop('curtain', 1.8, -2.86, 0);
  },
  elder(b) { // дід, що веде селище: стіл, мапа на стіні, піч і шафки для чужих речей
    b.prop('plaintable', 1.6, -1.2, 0, [1.3, 0.79, 0.8]); onTable(b, 'elder', 1.6, -1.2); chair(b, 1.6, -1.95, 0); chair(b, 1.2, -0.35, 2); person(b, 'hnat', 1.6, 0.1, -1.95, 0, 'sit'); stove(b, -0.6, -2.55); wardrobe(b, 3.6, -1.7, 3); b.prop('bed', -3.35, -1.75, 0, [1, 0.5, 2]); b.prop('zonemap', 0.35, -2.885, 0, null, 1.25);
    b.prop('lockers', -3.55, 1.55, 1, [1.5, 1.75, 0.5]); const [x, z] = b.rotXZ(-3.55, 1.55); b.b.bank = { x, y: b.b.y + 0.1, z }; b.prop('rug', 0.3, 0.9, 0); b.prop('curtain', 1.8, 2.86, 2); b.prop('curtain', 1.8, -2.86, 0); b.prop('lamp', 3.5, 0.6, 0);
  },
  bar(b) { // велика хата: праворуч шинок, ліворуч нари для новачків
    b.prop('barstand', 2.9, -1.5, 0, [4.2, 1.1, 0.7]); person(b, 'mlynar', 2.6, 0.1, -2.35, 0); wares(b, 'bar', 2.2, -3.22, 0); b.prop('fridge', 5.05, -3.05, 0, [0.62, 1.6, 0.62]); b.prop('radio', 4.6, -1.5, 0, null, 1.2); b.prop('stove', -1.05, -3.05, 0, [0.6, 0.86, 0.6]);
    b.prop('plaintable', 4.3, 1.5, 0, [1.3, 0.79, 0.8]); onTable(b, 'bar', 4.3, 1.5); chair(b, 4.3, 2.25, 2); chair(b, 3.35, 1.5, 1); person(b, 'kulko', 4.3, 0.1, 2.25, 2, 'sit'); b.prop('poster', 5.42, -0.4, 3, null, 1.5);
    for (const [x, z, q] of [[-5, -2.4, 0], [-3.6, -2.4, 0], [-5, 2.35, 0]]) b.prop('cot', x, z, q, [0.8, 0.5, 1.7]); b.prop('locker', -2.2, -3.15, 0, [1.2, 1.9, 0.5]); person(b, 'sonya', -5, 0.6, -2.4, 0, 'lie'); b.prop('carpet', -5.42, 0, 1, null, 1.5); b.prop('curtain', -3.4, 3.36, 2); b.prop('bottles', 0.2, -2.9, 0); b.prop('rug', -3.3, 0.6, 0);
  },
  mech(b) { person(b, 'hvynt', -0.9, 0.1, -2.5, 0); workbench(b, -1.2, -3.5, 0, 'none'); wares(b, 'mech', 2.95, -2.2, 3); b.prop('tyres', 2.6, 0.4, 0, [0.7, 0.9, 0.7]); b.prop('toolchest', 1.0, -3.65, 0, [0.76, 1.02, 0.46]); barrel(b, -2.7, 2.9); barrel(b, -2.7, 2.2); b.prop('lamp', -2.8, -2.4, 0); },
};
/* Що лежить у хаті там, де вільно на підлозі: [таблиця, x, z]. Брати можна, як і всюди. */
const SPARE = { medic: [['medical', 2.9, 1.2], ['medical', -1.6, 0.3], ['home', 0.4, -1.9]], arms: [['military', 2.6, 1.0], ['military', -2, 0.4], ['hunter', 0.6, 1.9]], sci: [['lab', 2.4, 1.6], ['lab', -1.9, 0.6], ['office', 0.6, -2.2]], elder: [['home', 2.6, 1.6], ['home', -1.6, 0.4], ['hunter', 0.7, 2.2]], bar: [['kitchen', 1.2, 1.6], ['kitchen', 0, -1.6], ['home', -3.2, 2.2], ['pockets', -3, -0.6]], mech: [['garage', 1.4, 2.4], ['garage', -1, 0.6], ['worker', 1.6, -1.6]] };
/** Хата з мешканцем: стіни, вікна й дах як у TEMPLATES, решта з HOMES. */
export function home(b, mat, roof, who) {
  TEMPLATES[b.b.type](b, mat, roof, true); b.b.home = who; HOMES[who](b); b.b.loot = []; for (const [t, x, z] of SPARE[who]) b.loot(t, x, 0.12, z);
}

/** Підвал: сходи вниз, коридор, кімната торговця за столом, комора за ґратами, зверху насип. Вхід на +z. */
ZONE_BLOCKS.cellar = (b) => {
  const E = 7.9, N = -7.9, S = 2.1, H = 2.75, C = -5.2; Object.assign(b.b, { w: 25, d: 25, h: PIT + 2.4, slim: true, paper: 'plasterW' }); const [ax, az] = b.rotXZ(-E, N), [bx, bz] = b.rotXZ(E, S); b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }; b.b.spots = [];
  b.box(0, -0.5, 0, 16.4, 0.6, 16.4, 'concrete'); b.box(1.525, H + 0.1, (N + 3.3) / 2, 13.15, 0.3, 3.3 - N + 0.4, 'concrete'); b.box(-6.575, H + 0.1, (N + 2.05) / 2, 3.05, 0.3, 2.05 - N + 0.4, 'concrete'); b.box(-6.55, PIT + 0.12, 2.85, 3, 0.2, 1.3, 'concrete'); // підлога й стеля
  facade(b, 'x', S, -E, E, 0.1, H, [{ at: -6.55, w: 2.3, y0: 0, y1: H, bare: true }], 'concrete', 0.3); facade(b, 'x', N, -E, E, 0.1, H, [], 'concrete', 0.3); for (const s of [-1, 1]) b.box(s * E, 0.1, (N + S) / 2, 0.3, H, S - N, 'concrete'); b.door(-6.55, S, 0, 1);
  facade(b, 'z', C, N, S, 0.1, H, [{ at: -5.6, w: 1.15, y0: 0, y1: 2.15, bare: true }], 'brick', 0.24); b.prop('irondoor', C + 0.16, -5.02, 0); facade(b, 'z', 3.9, N, S, 0.1, H, [{ at: 0.5, w: 1.3, y0: 0, y1: 2.2, bare: true }], 'brick', 0.2); b.prop('grille', 3.9, 0.5, 1, [1.3, 2.2, 0.08]);
  // Сходи між підпірними стінами, над ними бетонна будка
  for (let i = 0; i < 15; i++) b.box(-6.55, 0, 2.4 + i * 0.4, 2.36, 0.1 + (i + 1) * 0.193, 0.4, 'concrete'); b.box(-6.55, 0, 10.3, 2.36, PIT, 4.2, 'concrete');
  for (const x of [-7.88, -5.22]) { b.box(x, 0, 5.5, 0.32, PIT + 2.5, 7, 'concrete'); b.box(x, 0, 10, 0.32, PIT + 0.85, 2, 'concrete'); b.box(x, 0, 11.6, 0.32, PIT + 0.5, 1.4, 'concrete'); }
  b.box(-6.55, PIT + 0.12, 3.35, 2.5, 2.35, 0.3, 'concrete'); b.box(-6.55, PIT + 2.4, 6.2, 3.5, 0.2, 6.6, 'concrete'); facade(b, 'x', 8.85, -7.75, -5.35, PIT, 2.4, [{ at: -6.55, w: 1.3, y0: 0, y1: 2.15, bare: true }], 'concrete', 0.24); b.prop('irondoor', -7.18, 8.98, 0, null, PIT); b.prop('cellarboard', -6.55, 9.0, 0, null, PIT + 2.18);
  // Насип: сходинки, щоб на нього можна було зійти; модель mound25 лежить поверх
  b.prop('cellarhill', 0, 0, 0, null, PIT); for (const [r, top] of [[12.2, 0.3], [10.9, 0.65], [9.5, 0.95]]) { const y = PIT - 1.5, h = top + 1.5; hid(b, (-8.05 - r) / 2, y, 0, r - 8.05, h, r * 2, 'sand'); hid(b, (r - 5.05) / 2, PIT - (r > 12 ? 0.05 : 0.02), 0, r + 5.05, top, r * 2, 'sand'); hid(b, -6.55, PIT + 0.1, (3.3 - r) / 2, 3, top - 0.1, 3.3 + r, 'sand'); }
  for (const s of [-1, 1]) { hid(b, s * 10.2, 0.2, 0, 4.2, 2.6, 24.4, 'sand'); } hid(b, 0, 0.2, -10.2, 16, 2.6, 4.2, 'sand'); hid(b, 1.5, 0.2, 10.2, 13, 2.6, 4.2, 'sand');
  // Коридор
  b.prop('locker', -7.6, -3.2, 1, [1.2, 1.9, 0.5]); barrel(b, -7.4, -7.3); barrel(b, -6.75, -7.4); b.prop('sandbags', -7.45, 0.6, 1, [2.6, 0.95, 0.6]); b.prop('cellarlamp', -6.55, -1.2, 0, null, H + 0.08); b.prop('cellarlamp', -6.55, 6.4, 0, null, PIT + 2.38);
  // Торговець сидить за столом лицем до входу, за спиною полиці
  b.prop('plaintable', 1.3, -4.2, 1, [1.3, 0.79, 0.8]); b.prop('plaintable', 1.3, -2.9, 1, [1.3, 0.79, 0.8]); onTable(b, 'general', 1.3, -3.55, 3); chair(b, 2.15, -3.55, 3); person(b, 'pavuk', 2.15, 0.1, -3.55, 3, 'sit'); for (const [k, z] of [['general', -6.6], ['arms', -4.9], ['bar', -2.4], ['medic', -0.7]]) wares(b, k, 3.56, z, 3);
  b.prop('safe', 2.3, -7.5, 0, [0.6, 1.1, 0.55]); b.prop('fridge', 1.3, -7.45, 0, [0.62, 1.6, 0.62]); b.prop('cot', 1.6, 1.4, 1, [0.8, 0.5, 1.7]); b.prop('tv', -0.2, -7.5, 0, [1.1, 0.95, 0.45]); b.prop('gunrack', -2.6, -7.74, 0, null, 1.2); crate(b, -4.4, -7.2); crate(b, -4.4, 1.3); crate(b, -4.4, 1.3, 1.1); crate(b, -3.2, 1.3); barrel(b, -4.75, -0.2); b.prop('stove', -1.6, 1.65, 2, [0.6, 0.86, 0.6]); b.prop('zonemap', C + 0.13, -2, 1, null, 1.25); b.prop('carpet', -0.2, S - 0.16, 2, null, 1.5); b.prop('rug', -1.3, -3.4, 1);
  for (const [x, z] of [[-1.8, -3.4], [2.2, -3.5], [5.9, -2.8]]) b.prop('cellarlamp', x, z, 0, null, H + 0.08);
  for (const [t, x, z] of [['shop', -2.6, 0.2], ['shop', 0.2, -6.2], ['military', 5.6, -5.4], ['garage', 6.2, -0.4], ['home', -6.4, -4.4]]) b.loot(t, x, 0.12, z);
  // Комора
  for (const [k, z] of [['general', -6.8], ['mech', -5], ['bar', -3.2]]) wares(b, k, 7.5, z, 3); for (const [x, z, y] of [[4.7, -7.1, 0.1], [4.7, -5.9, 0.1], [4.7, -7.1, 1.1], [7.1, 1.3, 0.1], [5.9, 1.3, 0.1]]) crate(b, x, z, y); b.prop('ammobox', 7.35, -1.2, 1, [0.98, 0.42, 0.44]); b.prop('sandbags', 5.4, -7.45, 0, [2.6, 0.95, 0.6]);
  const [px, pz] = b.rotXZ(-8.1, 3.2), [qx, qz] = b.rotXZ(-5, 12.7); b.b.apron = { minX: Math.min(px, qx), maxX: Math.max(px, qx), minZ: Math.min(pz, qz), maxZ: Math.max(pz, qz) }; b.b.mound = true;
  b.b.home = 'general'; b.b.lights = [[-1.8, -3.4], [5.9, -2.8], [-6.55, -1.2]].map(([x, z]) => { const [wx, wz] = b.rotXZ(x, z); return { x: wx, y: b.b.y + H - 0.5, z: wz }; });
};
