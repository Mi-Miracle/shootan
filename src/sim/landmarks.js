import { FLOOR, STAIR, ZONE_BLOCKS, facade, flight, slab } from './blocks.js';
import { FURNISH, Room } from './rooms.js';
import { person } from './village.js';
import { barrel, crate, shelf, workbench } from './worldgen.js';

/*
 * Місця, куди лізуть: «Дуга», кран, корабель, недобуд, водонапірна вежа, бункери. І те, на чому рятуються від зомбі
 * вздовж доріг: плити, контейнери, вантажівки. Верх кожної схованки не нижчий за 1.4 м: зомбі туди не дістає.
 */
/** Невидима перешкода моделі, яку не зламати. */
const hid = (b, x, y, z, w, h, d, stuff = 'metal') => { const o = b.box(x, y, z, w, h, d, 'hidden'); o.stuff = stuff; return o; };
const size = (b, w, d, h) => { b.b.w = w; b.b.d = d; b.b.h = h; };
const spot = (b, x, y, z) => { const [wx, wz] = b.rotXZ(x, z); (b.b.spots ??= []).push([wx, b.b.y + y, wz]); };
const inside = (b, w, d, x = 0, z = 0) => { const [ax, az] = b.rotXZ(x - w / 2, z - d / 2), [bx, bz] = b.rotXZ(x + w / 2, z + d / 2); b.b.inside = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) }; b.b.spots = []; b.b.slim = true; };
const D = (at, w = 1.1, y1 = 2.2) => ({ at, w, y0: 0, y1, bare: true }), W = (at, w = 1.4, y0 = 1, y1 = 2) => ({ at, w, y0, y1 });
/** Поруччя з трьох боків, на бічних можна лишити прохід. */
const rail = (b, x, y, z, w, d) => hid(b, x, y, z, w, 1, d);

/** Поверхи «Дуги»: крок майданчиків і висоти з містками між щоглами. */
export const dugaLevels = (h) => { const n = Math.round(h / 12), step = h / n; return { n, step, walk: (j) => j % 3 === 0 }; };

export const LANDMARKS = {
  duga(b, rng, { n = 11, step = 45, h = 146 }) {
    const w = (n - 1) * step, L = dugaLevels(h); size(b, w, 40, h); b.b.far = true; b.prop(`duga:${n}:${step}:${h}`, 0, 0, 0, null, 0); b.b.posts = [];
    for (let i = 0; i < n; i++) {
      const X = i * step - w / 2; b.box(X, -1, 0, 6, 1.35, 6, 'concrete'); b.b.posts.push([X, -20, 0.42, 14]); for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) b.b.posts.push([X + x, z, 0.24, h]);
      for (let j = 1; j <= L.n; j++) {
        const y = j * L.step, lx = j % 2 ? 1.1 : -1.1, walk = L.walk(j), deck = (x, z, dw, dd) => hid(b, X + x, y - 0.1, z, dw, 0.1, dd);
        deck(0, -1.225, 4, 1.55); deck(0, 1.3, 4, 1.4); deck((lx - 0.5 - 2) / 2, 0.075, lx - 0.5 + 2, 1.05); deck((lx + 0.5 + 2) / 2, 0.075, 2 - lx - 0.5, 1.05); b.prop(`dugadeck:${j % 2}:${walk ? 1 : 0}`, X, 0, 0, null, y);
        for (const s of [-1, 1]) { rail(b, X, y, s * 1.98, 4, 0.06); const open = walk && i + s >= 0 && i + s < n; if (!open) rail(b, X + s * 1.98, y, 0, 0.06, 4); else for (const q of [-1, 1]) rail(b, X + s * 1.98, y, q * 1.3, 0.06, 1.4); }
        b.ladder(X + lx, -0.45, 0, j === 1 ? 0.35 : y - L.step, y, 0.6);
        if (walk && i < n - 1) { const x = X + step / 2, len = step - 4; hid(b, x, y - 0.1, 0, len, 0.1, 1.1); for (const s of [-1, 1]) rail(b, x, y, s * 0.55, len, 0.05); b.prop(`dugawalk:${len}`, x, 0, 0, null, y); }
        if (rng.chance(0.12)) b.loot(rng.pick(['military', 'garage', 'home']), X + rng.range(-1.6, 1.6), y + 0.02, -1.4);
      }
      if (i % 3 === 1) { b.loot('military', X - 1, h + 0.02, -1.4); b.loot('military', X + 1.2, h + 0.02, 1.3); } if (i % 3 === 1) b.loot('military', X + 4, 0.1, 5); 
    }
  },
  /** Баштовий кран: драбина до кабіни, далі пішки по стрілі. */
  crane(b, rng, { h = 32 }) {
    size(b, 6, 6, h); b.prop(`crane:${h}`, 0, 0, 0, null, 0); b.box(0, -1, 0, 5, 1.6, 5, 'concrete'); for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) hid(b, x, 0, z, 0.2, h, 0.2);
    hid(b, 0, h - 0.1, 0, 2.6, 0.1, 2.6); hid(b, 14.3, h - 0.1, 0, 26, 0.1, 1.3); hid(b, -6, h - 0.1, 0, 9.4, 0.1, 1.3); hid(b, -9.5, h, 0, 2, 1.6, 1.5, 'concrete'); for (const s of [-1, 1]) { rail(b, 14.3, h, s * 0.62, 26, 0.05); if (s < 0) rail(b, 0, h, s * 1.28, 2.6, 0.05); }
    b.ladder(0, 1.35, 0, 0.6, h, 0.75); b.loot('military', 26, h + 0.02, 0); b.loot('garage', -4, h + 0.02, 0); b.loot('home', -0.8, h + 0.02, -0.8);
  },
  watertower(b) { size(b, 3.4, 3.4, 14); b.prop('watertower', 0, 0, 0, null, 0); b.box(0, -0.8, 0, 2.6, 1, 2.6, 'concrete'); b.b.posts = [[0, 0, 0.75, 9], [0, 0, 1.55, 14, 9]]; b.ladder(1.72, 0, 1, 0, 14, 1); b.loot('garage', -0.4, 14.02, 0.3); },
  tank(b, rng, { r = 5, h = 6 }) { size(b, r * 2, r * 2, h); b.prop(`tank:${r}:${h}`, 0, 0, 0, null, 0); b.b.posts = [[0, 0, r, h]]; b.ladder(0, r + 0.18, 0, 0, h, 1); if (rng.chance(0.6)) b.loot('garage', 0.5, h + 0.02, 0.8); },
  /** Недобуд: каркас, перекриття, сходи без перил, на поверхах сплять бандити й сталкери. */
  unfinished(b, rng, { floors = 4, bays = 5 }) {
    const w = bays * 6, d = 12, S = STAIR, mid = [-w / 2 + 3]; size(b, w, d, floors * FLOOR); b.box(0, -1.9, 0, w + 0.4, 2, d + 0.4, 'concrete');
    for (let f = 0; f < floors; f++) {
      const y = f * FLOOR + 0.1, last = f === floors - 1; for (let i = 0; i <= bays; i++) for (const z of [-5.8, 0, 5.8]) if (!last || rng.chance(0.6)) b.box(i * 6 - w / 2 + (i ? i === bays ? -0.2 : 0 : 0.2), y, z, 0.4, last ? rng.range(0.6, 2.8) : FLOOR - 0.2, 0.4, 'concrete');
      if (f) slab(b, w, d, y, mid); if (!last) flight(b, mid[0], d / 2, y);
      if (!last) for (let i = 1; i < bays; i++) { if (rng.chance(0.4)) b.box(i * 6 - w / 2 + 3, y, -5.8, 5.6, rng.pick([0.9, 1.4, 2.8]), 0.3, 'brick'); if (rng.chance(0.25)) b.box(i * 6 - w / 2, y, -2.9, 0.25, rng.pick([1.4, 2.8]), 5.4, 'brick'); }
      for (let i = 0; i < 3; i++) { const x = rng.range(-w / 2 + 6.5, w / 2 - 1), z = rng.range(-5, 4.5), t = rng.pick(['mattress', 'boards', 'rubble', 'debris', 'bricks', 'cement']); b.prop(t, x, z, rng.int(0, 3), t === 'bricks' ? [1.1, 0.75, 0.9] : null, y); if (t === 'mattress') { b.loot('military', x + 0.9, y + 0.02, z); b.prop('bottles', x + 0.8, z + 0.7, 0, null, y); } }
      if (rng.chance(0.7)) b.loot(rng.pick(['military', 'garage']), rng.range(-w / 2 + 7, w / 2 - 1), y + 0.02, rng.range(-4, 4));
    }
    for (const s of [-1, 1]) b.prop('rebar', s * (w / 2 - 3), d / 2 + 1.6, 0, null, 0);
  },
  /** Напівпідземний бункер під насипом. kind: bar, trader, lab. */
  bunker(b, rng, { kind = 'trader' }) {
    const lab = kind === 'lab', w = lab ? 22 : 16, d = 10, H = 2.9; inside(b, w, d); size(b, w, d, H); b.b.paper = 'paintG'; b.box(0, -1.9, 0, w + 0.4, 2, d + 0.4, 'concrete'); b.box(0, H, 0, w + 0.4, 0.4, d + 0.4, 'concrete');
    facade(b, 'x', d / 2, -w / 2, w / 2, 0.1, H - 0.1, [D(-w / 2 + 3, 1.3)], 'concrete', 0.4); facade(b, 'x', -d / 2, -w / 2, w / 2, 0.1, H - 0.1, [], 'concrete', 0.4); for (const s of [-1, 1]) b.box(s * w / 2, 0.1, 0, 0.4, H - 0.1, d, 'concrete'); b.door(-w / 2 + 3, d / 2, 0, 1);
    b.prop(`berm:${w}:${d}:${H + 0.4}`, 0, 0, 0, null, 0); for (let i = 0; i < 8; i++) { const y = i * 0.41, m = (8 - i) * 0.6; hid(b, 0, y, -d / 2 - m / 2 - 0.2, w + m * 2, 0.41, m, 'sand'); for (const s of [-1, 1]) hid(b, s * (w / 2 + m / 2 + 0.2), y, -0.2, m, 0.41, d, 'sand'); } for (const s of [-1, 1]) b.box(-w / 2 + 3 + s * 0.95, 0, d / 2 + 1.1, 0.3, 2.6, 2, 'concrete'); b.box(-w / 2 + 3, 2.6, d / 2 + 1.1, 2.4, 0.2, 2.2, 'concrete');
    const wall = -w / 2 + 6; facade(b, 'z', wall, -d / 2, d / 2, 0.1, H - 0.1, [D(-2)], 'paintG', 0.2); b.prop('sandbags', -w / 2 + 1.7, 0.5, 1, [2.6, 0.95, 0.6]);
    const A = new Room(b, rng, -w / 2 + 0.3, -d / 2 + 0.3, wall - 0.15, -0.6, { wear: 0.2, table: 'military', doors: [[wall, -2, 1]] }); A.put('locker', 'w'); A.put('cot', 'n'); A.mess(1, ['debris', 'bottles']); spot(b, -w / 2 + 3, 0.1, 2);
    if (lab) { b.box(6, 0.1, 0, 0.2, H - 0.1, d * 0.5, 'tileW'); FURNISH.lab(new Room(b, rng, wall + 0.2, -d / 2 + 0.3, 5.8, d / 2 - 0.3, { wear: 0.35, table: 'medical', doors: [[wall, -2, 1.2]] })); FURNISH.control(new Room(b, rng, 6.2, -d / 2 + 0.3, w / 2 - 0.3, d / 2 - 0.3, { wear: 0.35, table: 'military' })); for (let i = 0; i < 3; i++) b.prop('capsule', 0.6 + i * 1.7, d / 2 - 1.1, 2, [1.1, 2.2, 1.1]); spot(b, 3, 0.1, 0); spot(b, 8, 0.1, 0); return; }
    // Стійка перегороджує кімнату: за нею полиці з крамом
    const x = w / 2 - 3; b.prop('barstand', x, 1.2, 1, [4.2, 1.1, 0.7]); shelf(b, w / 2 - 0.5, 0, 'z', 'military'); shelf(b, w / 2 - 0.5, 1.9, 'z', kind === 'bar' ? 'shop' : 'military'); shelf(b, w / 2 - 0.5, 3.8, 'z', 'medical'); b.loot('military', x, 1.22, 0.6); b.loot('shop', x, 1.22, 2.2); b.prop('radio', x, 2.8, 1, null, 1.2); crate(b, w / 2 - 1, -4); crate(b, w / 2 - 2.2, -4.1); b.loot('military', w / 2 - 1, 1.12, -4); barrel(b, w / 2 - 3.6, -4.2);
    const B = new Room(b, rng, wall + 0.2, -d / 2 + 0.3, x - 1, d / 2 - 0.3, { wear: 0.15, doors: [[wall, -2, 1]] }); if (kind === 'bar') for (let i = 0; i < 3; i++) B.dine(null, 3); else { B.dine(null, 2); B.put('cot', 's'); B.put('tv', 's'); } B.wall('poster', 'n', 0.3, 1.5); B.wall('carpet', 'n', 0.75, 1.5); B.mess(2, ['bottles', 'debris', 'papers']); b.prop(`sign:${kind === 'bar' ? 'БАР' : 'СКУПКА'}`, -w / 2 + 3, d / 2 + 2.25, 0, null, 2.7);
  },
  /** Землянка «Укриття»: одна кімнатка під насипом, без вікон. kind 0 з бетону, 1 з колод. */
  dugout(b, rng, { kind = 0 }) {
    const w = 5.4, d = 4.4, H = 2.35, m0 = kind ? 'wood' : 'concrete', at = -w / 2 + 1.5; inside(b, w, d); size(b, w, d, H); b.b.paper = 'paintG'; b.box(0, -1.9, 0, w + 0.4, 2, d + 0.4, m0); b.box(0, H, 0, w + 0.4, 0.35, d + 0.4, m0);
    facade(b, 'x', d / 2, -w / 2, w / 2, 0.1, H - 0.1, [D(at, 1.15, 2)], m0, 0.35); facade(b, 'x', -d / 2, -w / 2, w / 2, 0.1, H - 0.1, [], m0, 0.35); for (const s of [-1, 1]) b.box(s * w / 2, 0.1, 0, 0.35, H - 0.1, d, m0); b.door(at, d / 2, 0, 1);
    b.prop(`berm:${w}:${d}:${H + 0.35}`, 0, 0, 0, null, 0); for (let i = 0; i < 7; i++) { const y = i * 0.41, m = (7 - i) * 0.6; hid(b, 0, y, -d / 2 - m / 2 - 0.2, w + m * 2, 0.41, m, 'sand'); for (const s of [-1, 1]) hid(b, s * (w / 2 + m / 2 + 0.2), y, -0.2, m, 0.41, d, 'sand'); }
    for (const s of [-1, 1]) b.box(at + s * 0.85, 0, d / 2 + 0.85, 0.25, 2.3, 1.5, m0); b.box(at, 2.3, d / 2 + 0.85, 2.05, 0.18, 1.7, m0); b.box(at, -1.6, d / 2 + 0.85, 1.5, 1.62, 1.75, m0); b.prop('sign:УКРИТТЯ', at, d / 2 + 1.74, 0, null, 2.5);
    const R = new Room(b, rng, -w / 2 + 0.25, -d / 2 + 0.25, w / 2 - 0.25, d / 2 - 0.25, { wear: 0.15, table: kind ? 'farm' : 'military', doors: [[at, d / 2 - 0.3, 1]] }); R.put('cot', 'n', 0.5, { loot: 0.3 }); R.put('cot', 'e', 0.7, { loot: 0.3 }); if (rng.chance(0.6)) R.put('table', 'w', 0.2, { loot: 0.4 }); if (rng.chance(0.4)) barrel(b, w / 2 - 0.6, d / 2 - 0.65); R.wall('poster', 'n', 0.25, 1.45); R.mess(2, ['bottles', 'debris', 'papers']);
  },
  /** Корабель на мілині: у трюмі бар, на палубу драбина, вище рубка. */
  ship(b, rng, { text = 'СКАДОВСЬК' }) {
    const w = 44, d = 10, H = 3.4, y1 = 0.3; inside(b, 38, d - 0.4, -2); size(b, w, d, 14); b.b.paper = 'metal'; b.prop(`ship:${text}`, 0, 0, 0, null, 0); b.box(-2, -3, 0, 40, 3.25, d, 'rust'); b.box(-2, 0.2, 0, 39.7, 0.1, d - 0.3, 'floor');
    const port = (list) => list.map((at) => ({ at, w: 0.6, y0: 1.5, y1: 2.1 })); facade(b, 'x', d / 2, -22, 18, y1, H, [...port([-19, -16, -7, -3, 1, 5, 9, 13]), D(-11, 2)], 'rust', 0.3); facade(b, 'x', -d / 2, -22, 18, y1, H, port([-19, -15, -11, -7, -3, 1, 5, 9, 13]), 'rust', 0.3); for (const s of [-22, 18]) b.box(s, y1, 0, 0.3, H, d, 'rust'); b.door(-11, d / 2, 0, 1);
    for (let i = 0; i < 3; i++) hid(b, -11, -0.6 + i * 0.05, d / 2 + 2.6 - i * 0.9, 2.2, 0.6 + i * 0.1, 0.9, 'wood');
    const Y = y1 + H; b.box(-2, Y, 0, 40, 0.2, d, 'floor');
    for (const s of [-1, 1]) for (const [a, c] of [[-22, -13.2], [-10.8, 18]]) rail(b, (a + c) / 2, Y + 0.2, s * (d / 2 - 0.08), c - a, 0.08); b.ladder(-12, d / 2 + 0.24, 0, 0, Y + 0.2, 0.7); hid(b, 21, -3, 0, 6, Y + 3.9, 5);
    // Надбудова на кормі
    const y = Y + 0.2, cab = (x, cw, cd, yy, h, doorAt, wins) => { facade(b, 'x', cd / 2, x - cw / 2, x + cw / 2, yy, h, wins, 'trim', 0.2); facade(b, 'x', -cd / 2, x - cw / 2, x + cw / 2, yy, h, wins, 'trim', 0.2); facade(b, 'z', x + cw / 2, -cd / 2, cd / 2, yy, h, doorAt === null ? [] : [D(doorAt, 1)], 'trim', 0.2); b.box(x - cw / 2, yy, 0, 0.2, h, cd, 'trim'); b.box(x, yy + h, 0, cw + 0.5, 0.15, cd + 0.5, 'metal'); };
    cab(-16.5, 9, 7, y, 2.6, 0, [W(-18.5), W(-14.5)]); cab(-17.5, 5, 5.6, y + 2.75, 2.4, 1.6, [W(-18.5, 1.6), W(-16.4, 1.6)]); b.ladder(-11.78, -2.4, 1, y, y + 2.75, 0.8); b.ladder(-14.78, -1.6, 1, y + 2.75, y + 5.3, 0.8);
    b.b.y += y - 0.1; const R = new Room(b, rng, -20.8, -3.3, -12.2, 3.3, { wear: 0.4, doors: [[-12, 0, 1.2]] }); for (const t of ['cot', 'locker', 'desk', 'cot']) R.put(t, rng.pick(['w', 'n', 's'])); R.mess(2); R.floorLoot(1); b.b.y -= y - 0.1; b.prop('helm', -15.6, 0, 1, null, y + 2.75); b.loot('military', -17, y + 2.8, -1.5); b.loot('military', -18, y + 2.8, 1.2); b.loot('military', -17.5, y + 5.35, 0);
    // Трюм
    b.b.y += y1 - 0.1; b.prop('barstand', 9, 0, 1, [4.2, 1.1, 0.7]); shelf(b, 16.6, 0, 'z', 'shop'); shelf(b, 16.6, 2, 'z', 'military'); shelf(b, 16.6, -2, 'z', 'medical'); b.loot('shop', 9, 1.22, 0.7); b.loot('military', 9, 1.22, -0.8); b.prop('radio', 9, 1.6, 1, null, 1.2); const T = new Room(b, rng, -9, -4.6, 7.5, 4.6, { wear: 0.2 }); for (let i = 0; i < 5; i++) T.dine(null, 3); T.wall('poster', 'n', 0.4, 1.5); T.mess(3, ['bottles', 'debris', 'papers']); const C = new Room(b, rng, -21.7, -4.6, -13, 4.6, { wear: 0.4, table: 'military' }); for (let i = 0; i < 4; i++) C.put('cot', i % 2 ? 's' : 'n'); C.put('locker', 'w'); C.floorLoot(1); b.b.y -= y1 - 0.1; spot(b, 2, y1, 0); spot(b, -16, y1, 0); crate(b, 8, 2, Y + 0.2); crate(b, 9.3, 2.2, Y + 0.2); b.loot('garage', 8, Y + 1.24, 2); barrel(b, 14, -3); b.b.boxes.splice(-1); b.b.props.pop();
  },
  /** Склади під відкритим небом: контейнери у два яруси з проходом нагору. */
  containers(b, rng, { n = 3 }) {
    size(b, n * 3 + 3, 9, 5.4); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 3.1; for (const k of i % 2 ? [0] : [0, 1]) { b.prop(`container:${rng.int(0, 3)}`, x, 0, 0, null, k * 2.6); hid(b, x, k * 2.6, 0, 2.44, 2.6, 6.06); } }
    b.ladder(-(n - 1) / 2 * 3.1, -3.27, 2, 0, 5.2, 0.9); b.box((n - 1) / 2 * 3.1, -0.4, 3.8, 1.8, 1.6, 1.1, 'concrete'); b.loot('military', -(n - 1) / 2 * 3.1, 5.22, 1); if (n > 1) b.loot('military', -(n - 3) / 2 * 3.1, 2.62, 1); b.loot('garage', 0, 0.05, 4.4);
  },
  camp(b, rng, { folk }) { size(b, 9, 9, 2); if (folk) { person(b, 'sirnyk', 0.35, 0, 1.75, 2, 'log'); person(b, 'zhuk', -1.75, 0, 0.3, 1, 'guitar'); person(b, 'lom', 0.9, 0, -1.9, 0); b.b.home = 'camp'; const [x, z] = b.rotXZ(0, 0); b.b.hearth = { x, z }; } else b.prop('firepit', 0, 0, 0, null, 0); for (const [x, z, q] of [[0, 1.9, 0], [1.9, 0, 1], [-1.9, 0.2, 1]]) b.prop('logseat', x, z, q, null, 0); b.prop('tent', -2.6, -3, 0, null, 0); b.prop('tent', 2.4, -3.1, 0, null, 0); b.prop('bottles', 0.9, 1, 0, null, 0); b.prop('debris', -1, 1, 0, null, 0); if (!folk) b.prop('guitar', 1.9, 0.6, 1, null, 0.36); crate(b, 3.6, 1.4, 0); if (folk) return; b.loot('military', 3.6, 1.02, 1.4); b.loot('home', -2.6, 0.05, -2.8); b.loot('home', 2.4, 0.05, -2.9); b.loot('shop', 0.8, 0.05, 1.6); },
  heli(b, rng) { size(b, 9, 20, 4); b.prop('heli', 0, 0, 0, null, 0); hid(b, 0, 0, 2, 2.5, 1.3, 9); hid(b, 0, 1.3, 1.6, 2.3, 1.2, 7.4); hid(b, 0, 1.4, -6.5, 0.8, 0.7, 8); for (const s of [-1, 1]) hid(b, s * 1.9, 0.8, 2, 1.4, 0.6, 2.2); b.loot('military', 2.6, 0.05, 5); b.loot('medical', -2.4, 0.05, 0); b.loot('military', 3.4, 0.05, -1); },

  // ---------- схованки вздовж доріг ----------
  slabs(b, rng) { // нижчий стос бетонних плит, за ним вищий
    size(b, 7, 4.6, 3); const pile = (z, k) => { for (let i = 0; i < k; i++) { const s = rng.range(-0.14, 0.14); b.box(s, i * 0.26 - (i ? 0 : 0.5), z + rng.range(-0.06, 0.06), 6, i ? 0.22 : 0.72, 1.5, 'concrete'); if (i < k - 1) for (const x of [-2.2, 2.2]) b.box(x, i * 0.26 + 0.22, z, 0.12, 0.04, 1.4, 'wood', true); } }; pile(1, 5); pile(-1, 9); b.loot(rng.pick(['garage', 'home', 'military']), 0.8, 9 * 0.26 - 0.02, -1);
  },
  fbs(b, rng) { size(b, 6, 4, 2.6); const row = (y, z, xs) => xs.forEach((x) => b.box(x + rng.range(-0.05, 0.05), y - (y ? 0 : 0.5), z, 2.36, y ? 0.58 : 1.08, 0.6, 'concrete')); row(0, 0.8, [-1.25, 1.2]); row(0.6, 0.8, [-1.2]); row(0, -0.4, [-1.2, 1.25]); row(0.6, -0.4, [-1.25, 1.2]); row(1.2, -0.4, [-0.4]); row(1.2, 0.8, [-1.25]); row(1.8, -0.4, [-1.3]); row(0, -1.6, [0.3]); row(0.6, -1.6, [1.1]); b.prop('rebar', 1.6, 1.7, 0, null, 0); if (rng.chance(0.5)) b.loot('garage', 1.2, 0.05, 1.6); },
  truck(b, rng, { kind = 0 }) { size(b, 2.6, 7.2, 3); b.prop(`truck:${kind}`, 0, 0, 0, null, 0); hid(b, 0, 0.35, 2.75, 2.1, 1.1, 1.6); hid(b, 0, 0.5, 1.15, 2.3, 1.95, 1.6); hid(b, 0, 0.5, -1.75, 2.4, 0.9, 4); if (kind) hid(b, 0, 1.4, -1.75, 2.4, 1.5, 4); else { for (const s of [-1, 1]) hid(b, s * 1.17, 1.4, -1.75, 0.08, 0.55, 4); } b.loot(rng.pick(['garage', 'military']), 0.2, kind ? 0.05 : 1.42, kind ? -4.4 : -2); if (rng.chance(0.4)) b.loot('garage', 1.8, 0.05, 1.4); },
  buswreck(b, rng, { kind = 0 }) { size(b, 2.7, 9.2, 3); b.prop(`buswreck:${kind}`, 0, 0, 0, null, 0); hid(b, 0, 0.3, 0, 2.5, 2.4, 8.4); b.prop('tyres', 1.75, 3, 0, [0.8, 0.9, 0.8], 0); b.prop('crate', 0.3, -5, 0, [1.1, 1, 1.1], 0); b.box(-0.6, -0.4, 5, 2.4, 1.8, 1.2, 'concrete'); b.loot('home', -1.8, 0.05, 1); b.loot(rng.pick(['home', 'garage']), 0.4, 2.72, 1); },
  btr(b, rng) { size(b, 3, 7.4, 2.6); b.prop('btr', 0, 0, 0, null, 0); hid(b, 0, 0.3, 0, 2.7, 1.15, 7); hid(b, 0, 1.45, -0.3, 2.1, 0.5, 5.4); hid(b, 0, 1.95, 0.9, 1.1, 0.45, 1.2); b.loot('military', 2, 0.05, -1); b.loot('military', -0.3, 1.97, -1.6); },
  box20(b, rng, { c = 0 }) { size(b, 2.6, 7.6, 2.6); b.prop(`container:${c}`, 0, 0, 0, null, 0); hid(b, 0, 0, 0, 2.44, 2.6, 6.06); b.box(0.4, -0.4, 3.65, 1.5, 1.6, 1, 'concrete'); b.loot('garage', -0.6, 0.05, 4); b.loot(rng.pick(['military', 'home']), 0.2, 2.62, 0); },
  bigpipe(b, rng) { size(b, 5.4, 5, 3); b.prop('bigpipe', 0, 0, 0, null, 0); for (const x of [-1.25, 1.25]) { for (const s of [-1, 1]) hid(b, x + s * 1.1, 0, 0, 0.22, 2.2, 4.4, 'concrete'); hid(b, x, 2.12, 0, 2.3, 0.22, 4.4, 'concrete'); } b.box(-3, -0.4, 0.6, 1, 1.55, 1.6, 'concrete'); b.loot('home', 1.25, 0.05, 0.6); if (rng.chance(0.4)) b.loot('military', -1.25, 0.05, -1); },
  crash(b, rng) { // дві машини зіткнулися, на них можна вискочити
    size(b, 5.4, 6.4, 1.6); for (const [x, z, q] of [[0, 1.6, 0], [0.3, -2.1, 1]]) { b.prop('wreck', x, z, q); const p = b.b.props.at(-1); for (const c of [q ? b.box(x, 0.25, z, 3.7, 0.65, 1.65, 'hidden') : b.box(x, 0.25, z, 1.65, 0.65, 3.7, 'hidden'), q ? b.box(x + 0.2, 0.9, z, 2, 0.6, 1.4, 'hidden') : b.box(x, 0.9, z + 0.2, 1.4, 0.6, 2, 'hidden')]) Object.assign(c, { prop: p, stuff: 'metal' }); } b.loot('garage', 1.9, 0.04, 1.2); b.loot('home', -1.5, 0.04, -0.6);
  },
  roadblock(b, rng) { size(b, 8, 3.4, 1.5); for (let i = 0; i < 3; i++) b.box(-2.6 + i * 2.6, -0.5, rng.range(-0.2, 0.2), 2.3, 1.95, 0.55, 'concrete'); b.prop('hedgehog', -2.4, 1.3, 0, null, 0); b.prop('hedgehog', 2, -1.3, 1, null, 0); b.prop('sandbags', 1, 1.2, 0, [2.6, 0.95, 0.6], 0); if (rng.chance(0.6)) b.loot('military', 0, 0.05, 0.9); },
  /** Естакада з трубами: угорі можна пройти. */
  pipeline(b, rng, { len = 60 }) { size(b, len, 2.4, 5); hid(b, 0, 4.2, 0, len, 0.8, 1.7); b.prop(`pipeline:${len}`, 0, 0, 0, null, 0); for (let x = -len / 2 + 2; x < len / 2; x += 8) b.box(x, -0.5, 0, 0.4, 4.7, 1.4, 'concrete'); for (const s of [-1, 1]) b.ladder(s * (len / 2 - 5), 1.1, 0, 0, 5, 0.9); b.loot('garage', rng.range(-len / 3, len / 3), 5.02, 0); },
  shedroof(b, rng, { w = 24 }) { size(b, w, 8, 4.4); for (let x = -w / 2; x <= w / 2; x += w / 4) for (const z of [-3.6, 3.6]) b.box(x, -0.5, z, 0.25, 4.6, 0.25, 'rust'); b.box(0, 4.1, 0, w + 1, 0.15, 8.6, 'rust'); b.ladder(w / 2 + 0.6, 0, 1, 0, 4.25, 0.8); workbench(b, -w / 4, -3, 0, 'garage'); shelf(b, w / 4, -3.2, 'x', 'garage'); barrel(b, 0, -3); b.prop('tyres', w / 4 + 2, -2.8, 0, [0.7, 0.9, 0.7]); b.loot('garage', 2, 0.05, -2.4); b.loot('garage', -2, 4.27, 0); },
};
Object.assign(ZONE_BLOCKS, LANDMARKS);
