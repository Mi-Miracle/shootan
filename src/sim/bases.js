import { PERIMETER } from './geography.js';
import { DENS, denHash, denKind } from './dens.js';
import { ZONE_BLOCKS, facade, ground, slab } from './blocks.js';
import { TEMPLATES } from './worldgen.js';
import { hash2 } from './rng.js';
import { person } from './village.js';

/*
 * Бази за периметром: «Дитятки-3» науковців і «Дитятки-4» військових. Тут нічого не кинуто: шибки цілі, меблі на місцях, світиться світло.
 * Головна споруда обох: lodge, одноповерховий корпус із коридором. Його кімнати (opt.front, opt.back: рядки «вид:хто») обставляють ROOMS:
 * u уздовж стіни (-2.9..2.9), v углиб від вікна (0) до дверей у коридор (5.2, двері при u = 2), q 0 дивиться на двері.
 * Хто де сидить, каже person() у village.js, імена в HAVENS (haven.js); там само стежки тих, хто ходить (walks).
 */
const BAY = 6, DEEP = 6.3, HALL = 1, H = 3;
const wares = (k, kind, u, v, q) => k.put(`wares:${kind}`, u, v, q, [1.6, 1.95, 0.42]), desk = (k, u, v, q = 0) => k.put('plaintable', u, v, q, [1.3, 0.79, 0.8]), top = (k, kind, u, v, q = 0) => k.put(`tabletop:${kind}`, u, v, q, null, 0.89), chair = (k, u, v, q) => k.put('chair', u, v, q);
/** Крамар за столом: позаду нього вікно, збоку полиці, покупець заходить із дверей. */
const shop = (k, kind, id, sit) => { desk(k, 0.1, 2.5); top(k, kind, 0.1, 2.5); if (sit) chair(k, 0.1, 1.75, 0); k.man(id, 0.1, 1.75, 0, sit ? 'sit' : 'stand'); wares(k, kind, -2.6, 1.4, 1); wares(k, kind, -2.6, 3.2, 1); wares(k, kind, 2.6, 1.3, 3); };
export const ROOMS = {
  sci(k, id) { shop(k, 'sci', id, true); k.put('cabinet', -1.6, 0.4, 0, [0.9, 1.7, 0.42]); k.put('papers', 1, 3.8, 1); k.loot('lab', -1.3, 4.6); },
  medic(k, id) { if (id && id !== 'kpmed') shop(k, 'medic', id, true); else { desk(k, 0.1, 2.5); wares(k, 'medic', -2.6, 1.4, 1); if (id) { chair(k, 0.1, 1.75, 0); k.man(id, 0.1, 1.75, 0, 'sit'); } } k.put('sink', 1.6, 0.4, 0, [0.6, 0.85, 0.5]); k.put('medbed', -2.3, 4.2, 1, [0.9, 0.6, 2]); k.loot('medical', 0.4, 4.4); },
  arms(k, id) { shop(k, 'arms', id); k.put('gunrack', -1.5, 0.18, 0, null, 1.1); k.put('ammobox', 1.7, 0.45, 0, [0.98, 0.42, 0.44]); k.put('ammobox', 1.7, 0.45, 0, [0.98, 0.42, 0.44], 0.52); k.loot('military', -1.2, 4.6); },
  general(k, id) { shop(k, 'general', id, true); k.put('crate', -2.2, 4.6, 0, [1.1, 1, 1.1]); k.put('safe', 1.4, 0.4, 0, [0.6, 1.1, 0.55]); k.loot('shop', -0.8, 4.6); },
  bar(k, id) { // їдальня: стійка під вікном, столи ближче до дверей
    k.put('barstand', -0.7, 1.7, 0, [4.2, 1.1, 0.7]); k.man(id, -0.7, 0.95, 0); wares(k, 'bar', -1.9, 0.35, 0); k.put('fridge', 2.5, 0.45, 0, [0.62, 1.6, 0.62]); k.put('stove', 1.7, 0.45, 0, [0.6, 0.86, 0.6]); desk(k, -1.6, 4); top(k, 'bar', -1.6, 4); chair(k, -1.6, 4.75, 2); chair(k, -0.65, 4, 3); chair(k, -2.5, 4, 1); k.loot('kitchen', 0.6, 3.4);
  },
  lab(k, id) { // стіл із приладом, колби й стійки
    k.put('labrack', -2.5, 0.6, 1, [0.68, 1.98, 0.78]); k.put('labrack', -2.5, 1.45, 1, [0.68, 1.98, 0.78]); k.put(`labtube:${k.i % 4}`, 2.3, 0.75, 0, [0.96, 2.5, 0.96]); k.put('console', 0, 0.55, 0, [2, 1.1, 0.8]); k.put('desk', -2.55, 3.6, 1, [1.2, 0.76, 0.6]); top(k, 'sci', -0.4, 3.1, 1); desk(k, -0.4, 3.1, 1); if (id) k.man(id, -1.35, 3.1, 1); k.put('cabinet', 2.6, 2.4, 3, [0.9, 1.7, 0.42]); k.loot('lab', 0.6, 4.3);
  },
  cage(k, id) { k.put('labcage', -1.2, 1.2, 0, [2.7, 2.3, 1.9]); k.put('labtube:2', 1.3, 0.75, 0, [0.96, 2.5, 0.96]); k.put('labtube:0', 2.4, 0.75, 0, [0.96, 2.5, 0.96]); k.put('gurney', -2.2, 3.8, 0, [0.7, 0.85, 1.9]); k.put('cabinet', 2.6, 2.6, 3, [0.9, 1.7, 0.42]); if (id) k.man(id, 0.9, 2.3, 2); k.loot('lab', 0.3, 4.2); },
  radio(k, id) { k.put('console', -0.9, 0.55, 0, [2, 1.1, 0.8]); k.put('console', 1.3, 0.55, 0, [2, 1.1, 0.8]); if (id) { chair(k, -0.9, 1.5, 2); k.man(id, -0.9, 1.5, 2, 'sit'); } k.put('labrack', -2.5, 2.4, 1, [0.68, 1.98, 0.78]); k.put('labrack', -2.5, 3.25, 1, [0.68, 1.98, 0.78]); k.put('radio', -1.3, 0.5, 0, null, 1.22); k.put('zonemap', 2.86, 2.4, 3, null, 1.2); k.loot('office', 0.4, 4.2); },
  office(k, id) { desk(k, 0, 2.2); top(k, 'elder', 0, 2.2); if (id) { chair(k, 0, 1.45, 0); k.man(id, 0, 1.45, 0, 'sit'); } chair(k, -0.5, 3.1, 2); k.put('zonemap', -2.86, 2.2, 1, null, 1.2); k.put('cabinet', -2.2, 0.4, 0, [0.9, 1.7, 0.42]); k.put('safe', 2.5, 0.5, 0, [0.6, 1.1, 0.55]); k.put('sofa', -2.4, 4.2, 1, [1.9, 0.75, 0.85]); k.put('flagstand', 2.5, 1.5, 0); k.loot('office', 1, 3.8); },
  dorm(k, id) { for (const u of [-2.4, -0.9, 0.6]) k.put('cot', u, 1.1, 0, [0.8, 0.5, 1.7]); if (id) k.man(id, -2.4, 1.1, 0, 'lie', 0.6); k.put('cot', -2.45, 4, 0, [0.8, 0.5, 1.7]); k.put('lockers', 2.55, 1.2, 3, [1.5, 1.75, 0.5]); k.put('rug', 0.2, 3.2, 0); k.loot('home', -0.7, 4.2); },
  post(k, id) { desk(k, 0.1, 2.3); chair(k, 0.1, 1.55, 0); if (id) k.man(id, 0.1, 1.55, 0, 'sit'); k.put('radio', 0.4, 2.3, 0, null, 0.89); k.put('gunrack', -2.86, 1.6, 1, null, 1.1); k.put('lockers', -1.9, 0.45, 0, [1.5, 1.75, 0.5]); k.put('cot', -2.45, 4, 0, [0.8, 0.5, 1.7]); k.put('zonemap', 2.86, 2, 3, null, 1.2); k.loot('military', 0.8, 4); },
  mess(k, id) { for (const v of [1.5, 3.7]) { k.put('plaintable', -1.2, v, 0, [1.3, 0.79, 0.8]); k.put('tabletop:bar', -1.2, v, 0, null, 0.89); chair(k, -1.6, v - 0.75, 0); chair(k, -0.8, v + 0.75, 2); } if (id) k.man(id, -1.6, 0.75, 0, 'sit'); k.put('fridge', 2.5, 0.45, 0, [0.62, 1.6, 0.62]); k.put('stove', 1.7, 0.45, 0, [0.6, 0.86, 0.6]); wares(k, 'bar', 2.6, 2.2, 3); k.loot('kitchen', 0.6, 3.4); },
  store(k) { wares(k, 'general', -2.6, 1.2, 1); wares(k, 'mech', -2.6, 3, 1); wares(k, 'general', 2.6, 1.2, 3); for (const [u, v, y] of [[-0.9, 0.8, 0.1], [0.4, 0.8, 0.1], [-0.9, 0.8, 1.1]]) k.put('crate', u, v, 0, [1.1, 1, 1.1], y); k.loot('garage', 0.4, 3.4); },
};
/** Одноповерховий корпус завширшки front.length прольотів. Проліт 'entry' це вхід. */
ZONE_BLOCKS.lodge = (b, rng, { front, back, mat = 'freshW', sign = null, roof = 'tar', fort = null, clean = !fort }) => { // fort: штаб фракції (strongholds.js), люди там справжні, тож місця лежать у seats; clean: стіни щойно пофарбовані
  const n = front.length, w = n * BAY, X = (i) => (i + 0.5) * BAY - w / 2, W = (at, ww = 1.8) => ({ at, w: ww, y0: 0.9, y1: 2.3 }), go = front.indexOf('entry'), y = 0.1; ground(b, w, DEEP * 2); b.b.h = H + 1; const pale = clean ? 'freshW' : 'plasterW', hue = clean ? 'paintG' : 'plasterY'; b.b.paper = pale; b.b.kept = true;
  facade(b, 'x', DEEP, -w / 2, w / 2, y, H, front.map((_, i) => (i === go ? { at: X(i), w: 1.5, y0: 0, y1: 2.2, door: true } : W(X(i)))), mat); facade(b, 'x', -DEEP, -w / 2, w / 2, y, H, back.map((_, i) => W(X(i))), mat); for (const s of [-1, 1]) facade(b, 'z', s * w / 2, -DEEP - 0.125, DEEP + 0.125, y, H, [W(0, 1.2)], mat);
  const m = b.b.boxes.length, leaf = (at) => ({ at, w: 0.95, y0: 0, y1: 2.1 });
  for (let i = 0; i < n; i++) { if (i !== go) facade(b, 'x', HALL, X(i) - 3, X(i) + 3, y, H - 0.1, [leaf(X(i) - 2)], hue, 0.14); facade(b, 'x', -HALL, X(i) - 3, X(i) + 3, y, H - 0.1, [leaf(X(i) + 2)], hue, 0.14); if (i) { b.box(X(i) - 3, y, (DEEP + HALL) / 2, 0.14, H - 0.1, DEEP - HALL - 0.1, pale); b.box(X(i) - 3, y, -(DEEP + HALL) / 2, 0.14, H - 0.1, DEEP - HALL - 0.1, pale); } }
  for (const o of b.b.boxes.slice(m)) o.inner = true;
  b.box(0, H + 0.05, 0, w - 0.3, 0.06, DEEP * 2 - 0.3, pale).inner = true; slab(b, w + 0.3, DEEP * 2 + 0.3, H + 0.3, [], 0.2, roof); for (const s of [-1, 1]) { b.box(0, H + 0.1, s * (DEEP + 0.1), w + 0.5, 0.6, 0.22, 'trim'); b.box(s * (w / 2 + 0.14), H + 0.1, 0, 0.22, 0.6, DEEP * 2 + 0.2, 'trim'); }
  if (fort) b.b.seats = []; const seat = (no, [x, z], q) => { if (no === undefined) return; const [wx, wz] = b.rotXZ(x, z), a = (b.b.rot + q) % 4; b.b.seats.push({ no: +no, x: wx, y: b.b.y + 0.1, z: wz, yaw: Math.atan2(-[0, 1, 0, -1][a], -[1, 0, -1, 0][a]) }); };
  const fit = (row, s) => row.forEach((r, i) => { const [kind, id] = r.split(':'), q0 = s > 0 ? 2 : 0, at = (u, v) => [X(i) - s * u, s * (DEEP - 0.13 - v)]; b.prop('baselamp', X(i), s * 3.6, 0, null, H + 0.04); if (kind === 'entry') { b.prop('bench', X(i) - 2.5, 3.4, 1, [1.5, 0.45, 0.5]); b.prop('zonemap', X(i) + 2.9, 3.4, 3, null, 1.2); b.prop('rug', X(i), 4.6, 0); return; }
    ROOMS[kind]({ i, put: (t, u, v, q = 0, hit = null, yy = 0.1) => b.prop(t, ...at(u, v), (q + q0) % 4, hit, yy), man: (who, u, v, q, pose = 'stand', yy = 0.1) => (fort ? seat(who, at(u, v), (q + q0) % 4) : person(b, who, at(u, v)[0], yy, at(u, v)[1], (q + q0) % 4, pose)), loot: fort ? (t, u, v) => { if (s < 0 && i % 2) { const [x, z] = at(u, v); b.loot(t, x, 0.12, z); } } : (t, u, v) => { const [x, z] = at(u, v); b.loot(t, x, 0.12, z); } }, id); });
  fit(front, 1); fit(back, -1); for (let i = 0; i < n; i += 2) b.prop('baselamp', X(i) + 3, 0, 1, null, H + 0.04);
  const e = X(go); b.door(e, DEEP, 0, 1); b.box(e, 2.75, DEEP + 0.9, 3.2, 0.14, 1.8, 'trim'); for (const s of [-1, 1]) { b.box(e + s * 1.45, -0.3, DEEP + 1.65, 0.12, 3.06, 0.12, 'metal'); b.prop('walllamp', e + s * 1.2, DEEP + 0.14, 0, null, 2.5); } b.box(e, -0.5, DEEP + 1, 3.4, 0.56, 2, 'concrete'); if (sign) b.prop(`sign:${sign}`, e, DEEP + 1.84, 0, null, 2.95);
  for (let i = 1; i < n; i += 3) { b.prop('vent', X(i), -2.5, 0, [0.9, 1.1, 0.7], H + 0.3); b.prop('antenna', X(i) + 2, 2, 0, null, H + 0.3); }
};
/** Ангар із майстернею: технік за верстаком. */
ZONE_BLOCKS.depot = (b, rng, { who = null }) => { TEMPLATES.hangar(b); b.b.kept = true; for (const z of [-4, 1, 6]) b.prop('baselamp', 0, z, 1, null, 4.98); if (!who) return; desk({ put: (t, x, z, q, hit, y) => b.prop(t, x, z, q, hit, y) }, 0.4, -5.9); b.prop('tabletop:mech', 0.4, -5.9, 0, null, 0.89); b.prop('wares:mech', 0.4, -8.66, 0, [1.6, 1.95, 0.42]); b.prop('wares:mech', -1.5, -8.66, 0, [1.6, 1.95, 0.42]); person(b, who, 0.4, 0.1, -6.75, 0); };
/** Купол із трикутних панелей: теплиця й зала досліджень, зачинена для чужих. */
ZONE_BLOCKS.geodome = (b) => { Object.assign(b.b, { w: 20, d: 20, h: 9.4 }); b.prop('geodome', 0, 0, 0, null, 0); b.b.posts = [[0, 0, 9.3, 3], [0, 0, 7.6, 6.4], [0, 0, 4.4, 9]]; const o = b.box(0, 0, 10.2, 3, 2.7, 3, 'trim'); o.stuff = 'metal'; b.prop('labdoor', 0, 11.72, 0, null, 0.05); };
/** Білий лабораторний модуль на опорах. */
ZONE_BLOCKS.module = (b) => { Object.assign(b.b, { w: 7, d: 3.4, h: 3.2 }); b.prop('labcabin', 0, 0, 0, null, 0); const o = b.box(0, 0, 0, 6.4, 3.1, 2.6, 'hidden'); o.stuff = 'metal'; };
/** Майданчик із літерою H. Машину на ньому (craft: вид із RIDES) ставить stepHelis у heli.js. */
ZONE_BLOCKS.helipad = (b) => { Object.assign(b.b, { w: 22, d: 22, h: 4 }); b.box(0, -0.9, 0, 21, 1, 21, 'asphalt'); b.prop('helimark', 0, 0, 0, null, 0.105); for (const x of [-9.6, 9.6]) for (const z of [-9.6, 9.6]) b.prop('padlamp', x, z, 0, null, 0.1); };
/** Щогла зв'язку. */
ZONE_BLOCKS.mast = (b) => { Object.assign(b.b, { w: 3, d: 3, h: 30 }); b.box(0, -0.9, 0, 2.6, 1.3, 2.6, 'concrete'); b.prop('radiomast', 0, 0, 0, null, 0.4); b.b.posts = [[0, 0, 0.8, 30]]; };
/** Стрільбище: вал, мішені, стрільці. */
ZONE_BLOCKS.range = (b) => { Object.assign(b.b, { w: 14, d: 34, h: 3.4 }); for (const [y, d] of [[-0.6, 3.6], [1, 2.4], [2.2, 1.2]]) b.box(0, y, -15, 14, y < 0 ? 1.6 : 1.2, d, 'dirt'); for (const x of [-4.5, -1.5, 1.5, 4.5]) b.prop('target', x, -12.4, 0, [0.6, 1.8, 0.1], 0); for (const s of [-1, 1]) b.prop('sandbags', s * 3.2, 11, 0, [2.6, 0.95, 0.6], 0); person(b, 'striletsA', -1.5, 0, 12.2, 2); person(b, 'striletsB', 1.5, 0, 12.4, 2); person(b, 'instr', 4.2, 0, 13.6, 2); };
/** Великий намет із піднятим входом. */
ZONE_BLOCKS.tentbig = (b) => { Object.assign(b.b, { w: 6, d: 9, h: 3.2 }); b.prop('armytent', 0, 0, 0, null, 0); for (const s of [-1, 1]) { const o = b.box(s * 2.5, 0, 0, 0.2, 1.7, 8, 'hidden'); o.stuff = 'cloth'; } const o = b.box(0, 0, -4, 5, 2.6, 0.2, 'hidden'); o.stuff = 'cloth'; for (const z of [-2.6, 0]) for (const s of [-1, 1]) b.prop('cot', s * 1.8, z, 0, [0.8, 0.5, 1.7], 0); b.loot('military', 0, 0.05, -2); };
/** Курилка: люди на колодах довкола вогню. folk: [хто, x, z, поворот, поза]. */
ZONE_BLOCKS.fireside = (b, rng, { folk = [] }) => { Object.assign(b.b, { w: 7, d: 7, h: 2 }); b.b.home = 'camp'; for (const [x, z, q] of [[0, 1.9, 0], [1.9, 0, 1], [-1.9, 0.2, 1]]) b.prop('logseat', x, z, q, null, 0); const [x, z] = b.rotXZ(0, 0); b.b.hearth = { x, z }; for (const [id, px, pz, q, pose] of folk) person(b, id, px, 0, pz, q, pose); };

const H2 = Math.PI / 2, LAY = {
  science({ o, hall, pad, prop, street, car, X, Z }) {
    street('asphalt', 3, [[-103, 0], [64, 0]]); street('asphalt', 2.6, [[20, 0], [20, 46]]); pad(-14, -19, 74, 30); pad(-62, 24, 40, 40); pad(-10, 31, 46, 34); pad(50, -18, 26, 30); pad(56, 15, 46, 22); pad(54, 38, 26, 26); pad(2, 60, 14, 14);
    o('lodge', -14, -41, 0, [61.5, 17], { mat: 'freshW', sign: 'НАУКОВИЙ КОРПУС', front: ['sci:ilona', 'medic:savych', 'lab:yurko', 'lab:vira', 'entry', 'radio:panas', 'bar:halya', 'general:tymish', 'office:hai', 'lab'], back: ['dorm', 'dorm:stepan', 'lab', 'cage:bohdan', 'lab', 'lab', 'store', 'dorm', 'dorm', 'lab'] }, 5);
    o('geodome', 52, -38, 0, [20, 26], {}, 9.4); o('depot', -70, 50, 2, [12, 18]); o('hangar', -52, 50, 2, [12, 18]); for (let i = 0; i < 4; i++) { o('module', -24 + i * 9, 22, 2, [7, 3.6]); o('module', -24 + i * 9, 40, 0, [7, 3.6]); } o('module', -80, -42, 1, [3.6, 7]); o('module', -74, -42, 1, [3.6, 7]); for (const x of [59, 67]) o('tentbig', x, 15, 0, [6, 9]); o('containers', -32, 60, 0, [11.3, 10], { n: 3 }); o('bags', -93, 9, 1, [3, 1]); o('bags', -93, -9, 1, [3, 1]); o('helipad', 54, 36, 1, [22, 22], { craft: 'heli', own: 'science', tone: 0 }); o('mast', 84, -62, 0, [3, 3], {}, 30); o('fireside', 2, 62, 0, [7, 7], { folk: [['lab1', 0.35, 1.75, 2, 'log'], ['lab2', -1.75, 0.3, 1, 'guitar']] });
    for (const [x, z] of [[-86, -66], [86, 66], [-86, 66]]) o('watchtower', x, z, 0, [3, 3]); o('tank', 82, 4, 0, [9.4, 9.4], { r: 4, h: 5 }); o('containers', 82, -30, 1, [11.3, 10], { n: 3 });
    for (let i = 0; i < 4; i++) prop('solar', X - 74 + i * 6, Z - 30 - (i % 2) * 0, 0, 0.5, 1.6); for (const [x, z] of [[-60, -8], [-26, -8], [8, -8], [36, -14], [36, 14], [-36, 9], [66, 14], [-84, 9]]) prop('streetlamp', X + x, Z + z, z < 0 ? 0 : Math.PI, 0.12, 6); for (const [x, z] of [[-14, -66], [72, -66]]) prop('satdish', X + x, Z + z, 0.6, 0.9, 2.6); for (const [x, z] of [[30, -20], [-44, -27], [16, -27]]) prop('bench', X + x, Z + z, 0); for (const [x, z] of [[-30, 56], [-29, 57], [70, -8]]) prop('barrel', X + x, Z + z, 0, 0.3, 0.9);
    for (const [x, z, k] of [[41, -28, 'crate'], [42.4, -28.3, 'crate'], [41.6, -26.6, 'crate'], [-44, 40, 'crate'], [-43.4, 42, 'crate'], [-48, -14, 'dumpster'], [34, 52, 'crate'], [34.2, 54, 'crate']]) prop(k, X + x, Z + z, hash2(x, z, 4) * 0.5, 0.7, 1); prop('flagpole', X + 24, Z - 14, 0, 0.1, 8);
    const own = { own: 'science', paint: 'white' }; for (const [t, x, z, yaw, more] of [['van', 38, 9, H2], ['van', -70, 48, 0], ['uaz', -52, 48, 0], ['coach', -40.5, 22, 0, { paint: 'sky' }], ['hybrid', -50, 26, 0.1, { paint: null }], ['van', -45.5, 27, 0]]) car(t, X + x, Z + z, yaw, { ...own, ...more });
  },
  army({ o, hall, pad, prop, street, car, X, Z }) {
    street('asphalt', 3, [[113, 0], [-70, 0]]); street('asphalt', 2.6, [[-56, 0], [-56, 40]]); pad(20, 30, 66, 40); pad(18, -22, 64, 24); pad(-46, -22, 56, 24); pad(-50, 34, 92, 28); pad(66, 48, 30, 40); pad(72, -22, 34, 26);
    o('lodge', 20, -42, 0, [49.5, 17], { mat: 'freshG', sign: 'ШТАБ', front: ['arms:kovtun', 'medic:oksana', 'office:koval', 'entry', 'radio:zvyaz', 'bar:bublyk', 'general:sych', 'post:cherg'], back: ['arms:dziuba', 'dorm', 'post', 'office', 'store', 'dorm', 'dorm', 'store'] }, 5);
    o('lodge', -46, -42, 0, [49.5, 17], { mat: 'freshG', sign: 'КАЗАРМА', front: ['dorm:son1', 'dorm', 'dorm', 'entry', 'dorm', 'post', 'dorm', 'dorm'], back: ['dorm', 'dorm', 'dorm:son2', 'store', 'dorm', 'dorm', 'dorm', 'dorm'] }, 5);
    o('depot', -50, 52, 2, [12, 18], { who: 'rud' }); for (const x of [-66, -82]) o('hangar', x, 52, 2, [12, 18]); o('range', -92, -6, 0, [14, 34]); o('helipad', 80, 54, 0, [22, 22], { craft: 'gunship', own: 'army', tone: 0 }); o('mast', 94, -70, 0, [3, 3], {}, 30);
    for (let i = 0; i < 3; i++) o('tentbig', 64 + i * 9, -22, 0, [6, 9]); o('fireside', 78, -42, 0, [7, 7], { folk: [['sold1', 0.35, 1.75, 2, 'log'], ['sold2', -1.75, 0.3, 1, 'guitar'], ['sold3', 1.5, -1.4, 3, 'stand']] });
    for (const [x, z] of [[-98, -76], [98, -76], [98, 76], [-98, 76]]) o('watchtower', x, z, 0, [3, 3]); o('containers', 20, 72, 0, [14.4, 10], { n: 4 }); o('tank', -98, 40, 0, [9.4, 9.4], { r: 4, h: 5 }); for (const z of [-14, 14]) o('bags', 98, z, 1, [3, 1]);
    o('drill', 18, 28, 0, [14, 10]); prop('flagpole', X + 44, Z + 28, 0, 0.1, 8); for (const [x, z] of [[90, -9], [50, -9], [6, -9], [-34, -9], [-70, 9], [30, 9], [70, 9], [-38, 30]]) prop('streetlamp', X + x, Z + z, z < 0 ? 0 : Math.PI, 0.12, 6); for (const [x, z] of [[126, -12], [126, 12], [132, -10], [132, 10]]) prop('hedgehog', X + x, Z + z, x + z, 0.6, 1.1);
    const own = { own: 'army', paint: 'khaki' }, top = { paint: 'olive' }; for (const [t, x, z, yaw, more] of [['uaz', 88, 9.5, H2], ['truck', -50, 50, 0, top], ['uaz', -66, 50, 0], ['truck', -82, 50, 0, top], ['truck', -26, 52, 0, top], ['truck', -20, 52, 0, top], ['uaz', -14.5, 51, 0], ['rhino', -32, 24, 0.1, top], ['apc', 58, 36, H2, top], ['apc', 58, 48, H2, top], ['apc', 58, 60, H2, top], ['van', 46, 9.5, H2]]) car(t, X + x, Z + z, yaw, { ...own, ...more });
  },
};
/** Шикування на плацу: два ряди й командир. */
ZONE_BLOCKS.drill = (b) => { Object.assign(b.b, { w: 14, d: 10, h: 2 }); for (let i = 0; i < 6; i++) person(b, `lava${i}`, -2.4 + (i % 3) * 1.6, 0, i < 3 ? -1 : -2.6, 0); person(b, 'serzh', -0.8, 0, 2.4, 2); };

/** Ставить обидві бази й сховки вздовж нових доріг. */
export function placeBases(kit, places, P, terrain) {
  for (const p of places) if (p.kind === 'base') {
    const { x: X, z: Z } = p, west = p.base === 'science', [w, d] = west ? [95, 76] : [105, 84], o = (t, x, z, r = 0, size = [4, 4], opt = {}, h = 4) => kit.add(t, X + x, Z + z, r, size, { kept: true, ...opt }, { force: true, h });
    LAY[p.base]({ ...kit, o, X, Z, pad: (x, z, a, b) => kit.pad(X + x, Z + z, a, b), street: (k, l, pts) => kit.street(k, l, pts.map(([x, z]) => [X + x, Z + z])), hall: kit.hall });
    o('kppboom', west ? -w - 1.5 : w + 1.5, 0, west ? 3 : 1, [30, 10], { w: 9 }); kit.ring(X, Z, w, d, [[west ? 'w' : 'e', 0, 15]]); const s = west ? -1 : 1; kit.add('townsign', X + s * (w + 12), Z + 11, west ? 3 : 1, [4, 1], { text: p.name.replace(/ \(.*/, '').toUpperCase() }, { force: true });
  }
  // Сховки вздовж доріг за периметром
  for (const r of P.roads) if (r.late) { let next = 70, s = 0; for (let i = 1; i < r.pts.length; i++) { const [a, b] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; s += l; if (s < next) continue;
    for (let k = 0; k < 14; k++) { const side = k % 2 ? 1 : -1, off = 24 + Math.floor(k / 2) * 6, x = Math.round(b[0] - (b[1] - a[1]) / l * side * off), z = Math.round(b[1] + (b[0] - a[0]) / l * side * off), m = [x, z].map((v) => { const q = ((v + 12032) % 256 + 256) % 256; return Math.min(q, 256 - q); }), y = [[0, 0], [-6, -6], [6, 6], [-6, 6], [6, -6]].map(([u, v]) => terrain.at(x + u, z + v)), lo = Math.min(...y); if (Math.min(...m) < 10 || z < PERIMETER.fence.south + 40 || lo < 2.2 || Math.max(...y) - lo > 1.1 || P.onRoad(x, z, 14, 14, 2)) continue;
      const t = denKind(denHash(x, z), lo > 4.4, false); if (lo >= DENS[t].need && kit.add(t, x, z, k % 4, [DENS[t].w, DENS[t].d], {}, { h: 3.4, gap: 4 })) { next = s + 330; break; } } } }
}
