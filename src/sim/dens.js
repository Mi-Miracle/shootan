import { crate, barrel, shelf } from './worldgen.js';
import { ZONE_BLOCKS } from './blocks.js';
import { hash2 } from './rng.js';

/*
 * Сховки під землею, куди тікають від заграви: дерев'яна землянка (dugout), погріб (pohrib), підвал під руїною хати (ruincellar),
 * сухий колодязь із комірчиною на дні (drywell) і теплокамера (heatwell). Де вони стоять, вирішує placeShelters у stalker.js.
 *
 * Землю тут справді розкопано: DENS описує порожнину, а ZoneTerrain (geography.js) за цим описом знає, де під ногами дно.
 *   sink: наскільки підлога нижча за землю; roof: до якої висоти сягає порожнина; void: [x0, z0, x1, z1] кімнати;
 *   open: дірки просто в небо (кратні 0.5, бо по них ріжеться земля на екрані); turf(x, z): насип над землею; w, d: скільки місця займає.
 * Координати місцеві, y = 0 це рівень споруди (підлога на 0.1), земля на sink, вхід на +z. Землю малює zonescene.js, моделі: src/client/dens3d.js.
 */
const smooth = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
/** Насип над землянкою: пласкуватий горб, спереду зрізаний під зруб. */
export const BURROW = { x: 2.5, back: -2.2, front: 1.9, h: 1.3, run: 3.2 };
const hump = (x, z) => { const B = BURROW; if (z > B.front) return 0; const d = Math.hypot(Math.max(0, Math.abs(x) - B.x), Math.max(0, B.back - z)); return d > B.run ? 0 : B.h * smooth(1 - d / B.run); };
/** Землянка стара: насип просів і розповзся, подекуди з-під нього видно накат. */
const old = (x, z) => { const h = hump(x, z); return h && h * (1 - 0.13 * Math.exp(-((x - 1.1) ** 2 + (z + 0.8) ** 2) / 0.9) - 0.3 * Math.exp(-((x - 3.1) ** 2 + (z - 1.2) ** 2) / 1.4)) + Math.min(1, h) * 0.05 * Math.sin(x * 2.3 + 1) * Math.sin(z * 1.9); };
const BURROW_DEN = { sink: 1.2, roof: 2.35, void: [-2.3, -2, 2.3, 1.8], open: [[-1.5, 1.5, 0, 4]], turf: hump, w: 11.6, d: 11.4, need: 2.2 };
const SHAFT = { sink: 3, roof: 2.4, void: [-1.7, -3.1, 1.7, 0.7], open: [[-1, 0.5, 1, 2.5]], w: 6, d: 8, need: 4.4 };
export const DENS = {
  dugout: { ...BURROW_DEN, turf: old }, pohrib: BURROW_DEN, drywell: SHAFT, heatwell: SHAFT,
  ruincellar: { sink: 2.6, roof: 2.35, void: [-2.7, -2.7, 2.7, 1.2], open: [[-2.5, 1, -1, 4.5], [1, -2.5, 2.5, -1]], w: 11, d: 12, need: 4 },
};
const unturn = (rot, x, z) => [[x, z], [-z, x], [-x, -z], [z, -x]][rot], turn = (rot, x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]][rot];
const spin = (rot, X, Z, [x0, z0, x1, z1]) => { const [ax, az] = turn(rot, x0, z0), [bx, bz] = turn(rot, x1, z1); return { minX: X + Math.min(ax, bx), maxX: X + Math.max(ax, bx), minZ: Z + Math.min(az, bz), maxZ: Z + Math.max(az, bz) }; };
/** Опис порожнини споруди s у світових координатах (для ZoneTerrain). ground(): висота землі в її середині; рахується, коли вперше знадобилася, бо складає рельєф усієї ділянки. */
export function denOf(s, ground) {
  const D = { ...DENS[s.type], ...s.opt?.den }, A = D.area && spin(s.rot, s.x, s.z, D.area), rim = { minX: s.x - s.w / 2 - 0.5, maxX: s.x + s.w / 2 + 0.5, minZ: s.z - s.d / 2 - 0.5, maxZ: s.z + s.d / 2 + 0.5 }, area = A ?? rim;
  let y; return { s, get y() { return y ??= ground() - D.sink; }, get roof() { return this.y + D.roof; }, sink: D.sink, area, rim, void: spin(s.rot, s.x, s.z, D.void), open: D.open.map((o) => spin(s.rot, s.x, s.z, o)), turf: D.turf ? (x, z) => D.turf(...unturn(s.rot, x - s.x, z - s.z)) : null };
}

const hid = (b, x, y, z, w, h, d, stuff) => { const o = b.box(x, y, z, w, h, d, 'hidden'); o.stuff = stuff; return o; };
const inside = (b, [x0, z0, x1, z1]) => { const [ax, az] = b.rotXZ(x0, z0), [bx, bz] = b.rotXZ(x1, z1); b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }; b.b.slim = true; b.b.den = true; };
const start = (b, h) => { const D = DENS[b.b.type]; Object.assign(b.b, { w: D.w, d: D.d, h, sink: D.sink }); return D; };
/** Сходинки вздовж z від z0 (низ, висота y0) до z1 (верх, y1). Від дверей до z0 лишати 0.75 м: інакше на нижній сходинці голова впирається в одвірок. */
const steps = (b, x, w, z0, z1, y0, y1, k, mat) => { const run = (z1 - z0) / k, rise = (y1 - y0) / (k + 1); for (let i = 0; i < k; i++) (mat === 'hidden' ? (o) => { o.stuff = 'wood'; } : (o) => o)(b.box(x, -0.6, z0 + run * (i + 0.5), w, y0 + rise * (i + 1) + 0.6, run, mat)); };

/** Землянка й погріб: одна кімната під насипом, сходинки вниз між підпірками. g(x, z): земля над рівнем споруди. */
function burrow(b, rng, brick, g) {
  start(b, 2.4); inside(b, [-2.2, -1.9, 2.2, 1.6]); const m = brick ? 'brick' : 'hidden', wall = (...a) => { b.box(...a, m).stuff = brick ? 'brick' : 'wood'; }, kind = rng.int(0, 2), top = g(-0.75, 4.1), H = 2.2;
  b.box(0, -0.6, -0.15, 5, 0.7, 4.3, brick ? 'brick' : 'dirt'); wall(0, 0.1, -2.05, 4.9, H, 0.3); for (const s of [-1, 1]) wall(s * 2.35, 0.1, -0.15, 0.3, H, 4.1); wall(-1.95, 0.1, 1.75, 0.9, H, 0.3); wall(1.2, 0.1, 1.75, 2.4, H, 0.3); wall(-0.75, 2.1, 1.75, 1.6, 0.3, 0.3);
  hid(b, 0, H, -0.15, 5, 0.16, 4.2, 'wood'); if (brick) b.box(0, H - 0.02, -0.2, 4.5, 0.1, 3.9, 'brick'); b.door(-0.75, 1.75, 0, 1);
  // Крила зрубу тримають насип; підпірки по боках сходів
  for (const s of [-1, 1]) for (const [a, c, h] of [[2.4, 3.4, 1.15], [3.4, 4.4, 0.7]]) hid(b, s * (a + c) / 2, 0.3, 1.98, c - a, 0.9 + h, 0.3, brick ? 'brick' : 'wood');
  for (const x of [-1.6, 0.1]) { b.box(x, -0.4, 2.45, 0.24, g(x, 2.45) + 0.55, 1.1, m).stuff = 'wood'; b.box(x, -0.4, 3.5, 0.24, g(x, 3.5) + 0.45, 1, m).stuff = 'wood'; }
  b.box(-0.75, -0.6, 2.175, 1.5, 0.7, 1.15, brick ? 'brick' : 'dirt'); steps(b, -0.75, 1.46, 2.75, 4, 0.1, top, 4, brick ? 'brick' : 'dirt');
  b.prop(`${brick ? 'pohrib' : 'zemlyanka'}:${kind}:${Math.round(top * 20) / 20}`, 0, 0, 0, null, 0);
  if (brick) { shelf(b, 1.9, -0.8, 'z', 'home'); shelf(b, -0.4, -1.6, 'x', 'shop'); if (kind) barrel(b, -1.75, -1.4); crate(b, 1.5, 1); b.loot('home', 1.4, 1.12, 1); b.prop('debris', -1.4, 0.3, 1); return; }
  if (kind < 2) { hid(b, 1.75, 0.1, -0.7, 0.9, 0.46, 2.1, 'wood'); b.loot('home', 1.7, 0.62, -0.4); } if (kind !== 1) { hid(b, -1.1, 0.1, -1.45, 2, 0.46, 0.85, 'wood'); b.loot('military', -1.2, 0.62, -1.4); } else { hid(b, -1.4, 0.1, -1.5, 1.1, 0.75, 0.6, 'wood'); b.loot('home', -1.3, 0.9, -1.5); }
  hid(b, 1.75, 0.1, 1.15, 0.5, 0.75, 0.5, 'metal'); if (rng.chance(0.5)) b.prop('ammobox', 0.9, -1.55, 0, [0.98, 0.42, 0.44]); b.prop('bottles', 0.4, 0.6, 1); if (rng.chance(0.5)) b.loot(rng.pick(['military', 'medical', 'home']), 0.5, 0.12, -0.6);
}
/** Колодязь і теплокамера: драбина вниз, на дні комірчина. */
function shaft(b, rng, duct, g) {
  start(b, 1); inside(b, [-1.6, -3, 1.6, 0.6]); const m = duct ? 'concrete' : 'brick', S = g(0, 1.5), H = 2.1;
  b.box(0, -0.6, -0.35, 3.6, 0.7, 6, duct ? 'concrete' : 'dirt'); b.box(0, 0.1, -3.05, 3.5, H, 0.3, m); for (const s of [-1, 1]) { b.box(s * 1.6, 0.1, -1.2, 0.3, H, 3.6, m); b.box(s * 1.05, 0.1, 0.62, 0.85, H, 0.24, m); } b.box(0, 0.1 + H, -1.2, 3.5, 0.25, 3.9, duct ? 'concrete' : 'wood');
  // Стовбур: чотири стінки до самої землі, спереду знизу прохід до комірчини
  for (const s of [-1, 1]) b.box(s * 0.82, 0.1, 1.5, 0.3, S - 0.12, 2, m); b.box(0, 0.1, 2.32, 1.4, S - 0.12, 0.3, m); b.box(0, 2.1, 0.68, 1.4, S - 2.12, 0.3, m);
  b.ladder(0, 2.12, 2, 0.1, S, 0.75); const top = duct ? 0.28 : 0.55; for (const s of [-1, 1]) hid(b, s * 0.86, S - 0.05, 1.45, 0.28, top, 1.9, 'concrete'); hid(b, 0, S - 0.05, 0.62, 1.4, top, 0.28, 'concrete');
  b.prop(duct ? 'heathatch' : 'oldwell', 0, 1.5, 0, null, S); { const [x, z] = b.rotXZ(0, 3); b.b.hatch = { x, z }; }
  if (duct) { b.prop('heatpipes', 0, 0, 0, null, 0.1); hid(b, 1.15, 0.5, -1.2, 0.5, 1.1, 3.4, 'metal'); b.loot('garage', -0.9, 0.12, -2.4); if (rng.chance(0.6)) crate(b, -0.85, -1.1); }
  else { b.prop('wellden', 0, 0, 0, null, 0.1); hid(b, -1.05, 0.1, -1.7, 0.8, 0.3, 1.9, 'wood'); b.loot('home', -1, 0.45, -1.4); if (rng.chance(0.7)) b.prop('ammobox', 0.9, -2.5, 0, [0.98, 0.42, 0.44]); b.loot(rng.pick(['military', 'home']), 0.7, 0.12, -1.1); }
  b.prop('debris', 0.3, -0.4, 1);
}
Object.assign(ZONE_BLOCKS, {
  dugout: (b, rng, o, g) => burrow(b, rng, false, g), pohrib: (b, rng, o, g) => burrow(b, rng, true, g), drywell: (b, rng, o, g) => shaft(b, rng, false, g), heatwell: (b, rng, o, g) => shaft(b, rng, true, g),
  /** Згоріла хата: лишилися нижні ряди стін і комин, а під нею підвал. Кут стелі обвалився, там світить небо. */
  ruincellar(b, rng, o, g) {
    start(b, 3); inside(b, [-2.6, -2.6, 2.6, 1.1]); const H = 2.05, S = g(0, 0), M = 'brick', stair = g(-1.75, 4.6);
    b.box(0, -0.6, -0.75, 5.6, 0.7, 4.2, 'concrete'); b.box(0, 0.1, -2.75, 5.6, H, 0.3, M); for (const s of [-1, 1]) b.box(s * 2.65, 0.1, -0.75, 0.3, H, 4, M); b.box(-2.55, 0.1, 1.1, 0.2, H, 0.3, M); b.box(0.85, 0.1, 1.1, 3.7, H, 0.3, M); b.box(-1.75, 2.1, 1.1, 1.5, S - 2.12, 0.3, M);
    for (const [x, z, w, d] of [[-0.9, -0.75, 3.8, 4.1], [1.75, 0.15, 1.5, 2.3], [2.65, -1.75, 0.3, 1.5], [1.75, -2.65, 1.5, 0.3]]) b.box(x, H + 0.1, z, w, 0.22, d, 'concrete'); b.door(-1.75, 1.1, 0, 1); // стеля довкола провалу
    for (const x of [-2.6, -0.9]) b.box(x, -0.4, 2.85, 0.24, g(x, 2.85) + 0.42, 3.3, M); b.box(-1.75, -0.6, 1.525, 1.5, 0.7, 0.95, 'concrete'); steps(b, -1.75, 1.46, 2, 4.5, 0.1, stair, 9, 'concrete');
    for (const [x, z, w, d] of [[1, -1.75, 0.14, 1.5], [1.75, -1, 1.5, 0.14], [2.5, -1.75, 0.14, 1.5], [1.75, -2.5, 1.5, 0.14]]) b.box(x, H + 0.3, z, w, S - H - 0.32, d, M); // зріз провалу
    b.box(1.7, 0.1, -1.8, 1.3, 0.38, 1.3, 'concrete'); b.box(1.95, 0.4, -2.05, 0.8, 0.38, 0.8, M); b.prop('cavein', 1.75, -1.75, 0, null, 0.1);
    // Рештки хати
    const R = (x, z, w, d, h) => { const y = Math.min(g(x - w / 2, z - d / 2), g(x + w / 2, z + d / 2), g(x, z)) - 0.35; b.box(x, y, z, w, h + 0.35, d, M); }, run = (axis, at, from, to) => { for (let t = from; t < to - 0.1;) { const l = Math.min(rng.range(0.7, 1.7), to - t), h = rng.pick([0.3, 0.5, 0.8, 1.3, 1.9]), c = t + l / 2; axis === 'x' ? R(c, at, l, 0.35, h) : R(at, c, 0.35, l, h); t += l; } };
    run('x', -4, -4, 4); run('z', -4, -3.8, 5.2); run('z', 4, -3.8, 5.2); run('x', 5.2, 0.4, 4); R(-3.5, 5.2, 1.2, 0.35, 1.3);
    const y = g(2.9, 2.6); b.box(2.9, y - 0.3, 2.6, 1.2, 1.5, 1.1, M); b.box(2.9, y + 1.2, 2.6, 0.6, 1.9, 0.6, M); b.prop('ruinbits', 0, 0, 0, null, S); // піч і комин
    shelf(b, -2.3, -0.9, 'z', 'home'); shelf(b, -0.6, -2.35, 'x', rng.pick(['shop', 'home'])); barrel(b, 2.2, 0.6); if (rng.chance(0.6)) crate(b, 0.6, 0.35); b.loot(rng.pick(['military', 'medical', 'garage']), 0.2, 0.12, -0.8); b.prop('bottles', -0.9, -0.2, 1); b.prop('debris', 0.4, -1.4, 0);
  },
});
/** Який сховок поставити тут: h це випадок 0..1 місця, deep: чи досить високо, щоб копати глибоко. */
export function denKind(h, deep, roadside) {
  if (!deep) return h < 0.62 ? 'dugout' : 'pohrib'; const T = roadside ? [['dugout', 0.3], ['pohrib', 0.18], ['ruincellar', 0.22], ['drywell', 0.14], ['heatwell', 0.16]] : [['dugout', 0.42], ['pohrib', 0.1], ['ruincellar', 0.2], ['drywell', 0.28]];
  for (const [k, w] of T) if ((h -= w) < 0) return k; return 'dugout';
}
export const denHash = (x, z) => hash2(x, z, 47);
