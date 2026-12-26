import { DENS, denHash, denKind } from './dens.js';
import { hash2 } from './rng.js';

/*
 * Місця за мотивами Зони зі «Сталкера» і схованки вздовж доріг. kit: інструменти з makePlan() (zoneplan.js),
 * координати в кожному плані відносні до середини місця. Самі споруди: landmarks.js і blocks.js.
 */
const SIZES = { bunker: [27, 20], cellar: [25, 25], lab: [33, 20], crane: [7, 7], watertower: [4, 4], tank: [11, 11], unfinished: [32, 16], ship: [54, 14], containers: [13, 10], camp: [10, 10], heli: [10, 22], slabs: [7, 5], fbs: [6, 4], truck: [3, 9.4], buswreck: [3.6, 11.4], btr: [4.4, 7.4], box20: [3, 8.4], bigpipe: [7, 5], crash: [5.4, 6.4], roadblock: [8, 3.4], shedroof: [25, 9], hangar: [12, 18], barracks: [15, 7], watchtower: [3, 3], shop: [10, 8] };

/* Хто живе в якій хаті селища: [північний бік, південний], рахуючи від заходу. null: порожня чи зруйнована. */
const CORDON = [['medic', null], ['bar', 'arms'], [null, 'sci'], [null, 'elder'], ['ruin', null], [null, 'ruin']];
const PLANS = {
  cordon(k) { // село новачків і бункер торговця
    k.street('dirt', 2.6, [[-135, 0], [135, 0]]); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if (i !== 3 || s > 0) { const any = k.rng.pick(['house', 'house', 'bighouse', 'ruin']), who = CORDON[i][s < 0 ? 0 : 1]; k.put(who === 'bar' ? 'bighouse' : who === 'ruin' ? 'ruin' : 'house', -62 + i * 25, s * 14, s < 0 ? 0 : 2, { mat: 'wood', ...(who && who !== 'ruin' && { home: who }) }, any ? 4 : 0); }
    k.put('camp', 14, -14, 0, { folk: true }); k.put('garage', -20, 38, 2, { mat: 'brick', home: 'mech' }); k.put('barn', 45, 42, 2, { mat: 'wood' }); k.put('cellar', -88, -28); k.put('watertower', 92, -44); k.put('watchtower', 112, 16); k.put('roadblock', 124, -9, 1); k.put('fbs', 100, 20); k.put('truck', -100, 9, 1, { kind: 0 }); k.put('slabs', 70, -40, 0); k.put('hangar', -60, 62, 1); k.car('niva', -64, -34, 0.4); k.wreck(92, 8, 1); k.well(38, -28); k.poles(-120, 6, 120, 6); k.sign(128, 8, 'КОРДОН'); k.litter(0, 0, 110, 80, 18, ['barrel', 'junk', 'woodpile', 'bin', 'hayroll']);
  },
  atp(k) { // автопарк
    k.pad(0, 6, 170, 110); k.ring(105, 78, [['w', 10, 12]]); k.street('asphalt', 3, [[-130, 10], [70, 10]]); k.works(20, -48, 0); k.hall(-65, -48, 0, 'office', 2, 6, 'plasterY'); k.put('shedroof', 60, 50, 2); k.put('shedroof', 28, 50, 2); k.garages(-85, 58, 9, 2);
    for (const [t, x, z, q, o] of [['truck', -30, 26, 0, 1], ['truck', -22, 26, 0, 0], ['truck', -14, 27, 0, 0], ['buswreck', 2, 26, 0, 0], ['buswreck', 9, 27, 0, 1], ['truck', 88, -10, 1, 1], ['buswreck', 86, 24, 1, 0]]) k.put(t, x, z, q, { kind: o }); k.put('tank', 84, -52, 0, { r: 4, h: 5 }); k.put('canopy', -60, -14); k.put('containers', 62, -14, 0, { n: 3 }); k.car('pickup', 28, 28, 0.1); k.car('van', 36, 28, 3.1, { frame: true }); k.wreck(46, 26, 0); k.wreck(-46, 28, 0); k.put('camp', 84, 60); k.sign(-112, 24, 'АТП', 1); k.litter(0, 0, 95, 65, 26, ['barrel', 'junk', 'bin', 'cone']);
  },
  junk(k) { // звалище з депо, краном і купами металу
    k.ring(130, 105, [['w', 0, 14], ['s', 40, 12]]); k.street('dirt', 3, [[-150, 0], [110, 0]]); k.street('dirt', 3, [[40, 0], [40, 120]]); k.put('crane', -30, -40, 0, { h: 32 }, 32); k.works(75, -70, 0); for (let i = 0; i < 3; i++) k.put('wagon', 66 + i * 15, -36, 0, { open: i === 1 });
    for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) { const x = -110 + i * 12, z = 22 + j * 13, q = k.rng.next(); if (q < 0.4) k.wreck(x, z, 0); else if (q < 0.52) k.put('truck', x, z, 0, { kind: k.rng.int(0, 1) }); else if (q < 0.62) k.put('buswreck', x, z, 0, { kind: k.rng.int(0, 1) }); else if (q < 0.67) k.put('btr', x, z); else if (q < 0.74) k.car(k.rng.pick(['zaz', 'zhiguli', 'van', 'lanos']), x, z, k.rng.range(-0.3, 0.3), { frame: true }); else if (q < 0.82) k.put('box20', x, z, 0, { c: k.rng.int(0, 3) }); }
    for (let i = 0; i < 7; i++) k.put('mound', -112 + i * 17, -88 + (i % 2) * 14); k.put('containers', -80, -34, 0, { n: 5 }); k.put('slabs', 0, -60, 1); k.put('fbs', 12, -30); k.put('bigpipe', 70, 40, 0); k.put('bigpipe', 84, 44, 1); k.put('camp', 90, 70); k.put('barracks', 100, 28, 3); k.put('watchtower', 118, 92); k.litter(-20, 0, 105, 95, 44, ['barrel', 'junk', 'junk', 'junk', 'cone']);
  },
  agro(k) { // НДІ «Агропром»
    k.pad(0, 20, 190, 70); k.ring(125, 100, [['n', -20, 14], ['s', 60, 10]]); k.street('asphalt', 3, [[-20, 130], [-20, -120]]); k.hall(-68, -40, 0, 'lab', 4, 11, 'tileW'); k.hall(56, -44, 0, 'office', 3, 11, 'panel'); k.works(-72, 62, 2); k.works(60, 62, 2); k.put('tank', 108, 10, 0, { r: 5, h: 6 }); k.put('tank', 108, -8, 0, { r: 5, h: 6 }); k.put('pipeline', 58, 8, 0, { len: 60 }); k.put('pipeline', -66, 12, 0, { len: 60 }); k.put('bunker', -90, 0 - 82, 0, { kind: 'lab' });
    k.put('btr', 2, 26, 0); k.put('truck', -8, 74, 0, { kind: 0 }); k.put('containers', 22, 30, 1, { n: 3 }); k.put('watertower', 112, -70); for (const [x, z] of [[-116, -92], [116, 92]]) k.put('watchtower', x, z); k.put('camp', -36, 30); k.car('niva', 4, 60, 0.2); k.put('slabs', 8, -80, 0); k.sign(-8, 108, 'АГРОПРОМ'); k.litter(0, 0, 115, 90, 30, ['barrel', 'junk', 'bin', 'bench']);
  },
  rostok(k) { // завод «Росток», у підвалі бар
    k.pad(0, 0, 300, 210); k.ring(155, 115, [['w', 0, 14], ['e', 60, 12]]); k.street('asphalt', 3.6, [[-190, 0], [130, 0]]); k.street('asphalt', 3, [[30, 0], [30, 95]]); k.works(-95, -48, 0); k.works(-95, 50, 2); k.works(95, -48, 0); k.works(-20, -80, 0); k.works(90, 50, 2); k.hall(-14, 76, 2, 'barracks', 3, 7, 'brick'); k.put('bunker', 2, 34, 0, { kind: 'bar' }); k.hall(20, -42, 0, 'office', 4, 7, 'panel'); k.put('stack', 146, -90, 0, { h: 62, r: 2.6 }, 62);
    k.put('pipeline', -95, -20, 0, { len: 72 }); k.put('pipeline', 95, -20, 0, { len: 60 }); k.put('watertower', 142, 0); k.put('tank', 50, -88, 0, { r: 4, h: 7 }); k.put('tank', 62, -88, 0, { r: 4, h: 7 }); k.put('unfinished', 128, 92, 0, { floors: 3, bays: 4 }, 9); k.put('containers', -140, 0 + 22, 1, { n: 3 }); for (const [x, q] of [[-150, 1], [-136, 1]]) k.put('roadblock', x, x < -140 ? -10 : 10, q); k.put('btr', -60, 10, 1); k.put('truck', 60, 12, 1, { kind: 1 }); k.put('camp', 44, 16); k.put('camp', -52, 26); k.car('pickup', 12, 12, 1.5); k.wreck(-20, 10, 1); k.put('fbs', 58, 74); k.put('bigpipe', 44, 90, 0); k.sign(-152, 12, 'РОСТОК', 1); k.litter(0, 0, 145, 105, 50, ['barrel', 'junk', 'bin', 'cone', 'bench']);
  },
  sklad(k) { // армійські склади
    k.pad(0, 0, 200, 60); k.ring(130, 110, [['e', 0, 14], ['w', -60, 10]]); k.street('asphalt', 3, [[150, 0], [-110, 0]]); for (let i = 0; i < 4; i++) { k.put('hangar', -90 + i * 26, -28, 0); k.put('hangar', -90 + i * 26, 28, 2); } k.hall(52, -44, 0, 'barracks', 3, 9, 'brick'); k.hall(50, 46, 2, 'barracks', 2, 9, 'brick'); k.put('bunker', -86, -86, 0, { kind: 'trader' }); k.put('heli', 20, 86, 1); k.put('btr', 10, -14, 1); k.put('btr', 22, -14, 1); k.put('btr', 34, 14, 1); for (const [x, z] of [[-120, -100], [120, -100], [-120, 100], [120, 100]]) k.put('watchtower', x, z); k.put('containers', -40, -84, 0, { n: 4 }); k.put('containers', -80, 82, 0, { n: 5 }); k.put('truck', 90, 12, 1, { kind: 0 }); k.put('roadblock', 118, -12, 1); k.put('camp', 96, -80); k.put('tank', 96, 82, 0, { r: 5, h: 6 }); k.put('crane', -10, 82, 0, { h: 26 }, 26); k.car('pickup', 76, -14, 1.6); k.sign(136, 12, 'СКЛАДИ', 1); k.litter(0, 0, 120, 100, 36, ['barrel', 'junk', 'cone', 'barrel']);
  },
  yantar(k) { // науковий табір і лабораторія
    k.street('dirt', 2.6, [[-140, 0], [60, 0]]); k.pad(-40, 34, 70, 44); k.put('bunker', -40, 46, 0, { kind: 'lab' }); k.put('containers', -72, 26, 0, { n: 3 }); k.put('heli', 40, 44, 1); k.put('truck', -12, 14, 0, { kind: 1 }); k.hall(40, -52, 0, 'lab', 3, 9, 'tileW'); k.works(-50, -58, 0); k.put('tank', 88, -20, 0, { r: 5, h: 6 }); k.put('tank', 88, -36, 0, { r: 5, h: 6 }); k.put('pipeline', 53, -16, 0, { len: 44 }); k.put('watertower', -100, -30); k.put('camp', -96, 18); k.put('btr', 10, 24, 1); k.put('watchtower', 0, 72); k.put('buswreck', -84, 8, 1, { kind: 0 }); k.sign(-120, 10, 'ЯНТАР', 1); k.litter(0, 0, 100, 80, 26, ['barrel', 'junk', 'bin']);
  },
  darkv(k) { // недобудови Темної долини
    k.ring(125, 105, [['e', 0, 14], ['s', -60, 12]]); k.street('dirt', 3, [[150, 0], [-100, 0]]); k.put('unfinished', -60, -44, 0, { floors: 5, bays: 6 }, 15); k.put('unfinished', 20, -44, 0, { floors: 4, bays: 5 }, 12); k.put('crane', -20, -76, 0, { h: 36 }, 36); k.works(-66, 46, 2); k.hall(18, 46, 2, 'lab', 3, 9, 'panel'); k.put('bunker', 90, 60, 1, { kind: 'lab' }); k.put('watertower', 112, -84); k.put('slabs', -14, -22, 0); k.put('slabs', 54, -20, 1); k.put('fbs', 62, -34); k.put('fbs', -96, -20, 1); k.put('bigpipe', 72, -70, 0); k.put('bigpipe', 82, -72, 0); k.put('truck', 60, 12, 1, { kind: 0 }); k.put('btr', -104, 12, 0); k.put('camp', 88, -30); k.put('containers', -108, 74, 1, { n: 3 }); k.car('van', 78, 12, 1.5); k.wreck(-30, 10, 1); k.sign(134, 12, 'ТЕМНА ДОЛИНА', 1); k.litter(0, 0, 115, 95, 34, ['barrel', 'junk', 'cone']);
  },
  zaton(k) { // мілина з кораблями
    k.street('dirt', 2.6, [[-150, 0], [20, 0]]); k.put('ship', 96, 0, 3, { text: 'СКАДОВСЬК' }, 9); k.put('ship', 78, 60, 0, { text: 'ШЕВЧЕНКО' }, 9); k.put('containers', -10, 30, 0, { n: 4 }); k.put('crane', 2, -52, 0, { h: 28 }, 28); k.works(-80, -40, 0); k.put('camp', 14, 14); k.put('camp', -60, 34); k.put('hangar', -96, 34, 2); k.put('truck', -40, 12, 1, { kind: 0 }); k.put('heli', -46, 74, 1); k.put('watchtower', 40, -66); k.put('fbs', -16, 60); k.put('slabs', -30, -20); k.boats(60, 36); k.car('niva', -14, 12, 1.4); k.sign(-120, 10, 'ЗАТОН', 1); k.litter(0, 0, 100, 80, 24, ['barrel', 'junk', 'woodpile']);
  },
  jup(k) { // завод «Юпітер»
    k.pad(0, 0, 300, 220); k.ring(160, 120, [['e', 0, 14], ['n', -100, 12]]); k.street('asphalt', 3.6, [[190, 0], [-140, 0]]); k.street('asphalt', 3, [[-100, 0], [-100, -130]]); for (const x of [-52, 14, 80]) k.works(x, -42, 0); k.works(-120 + 60, 48, 2); k.hall(28, 48, 2, 'office', 5, 11, 'panel'); k.hall(112, 60, 3, 'lab', 3, 9, 'plasterW'); k.put('unfinished', 40, -92, 0, { floors: 4, bays: 6 }, 12); k.put('crane', 86, -90, 0, { h: 34 }, 34); k.put('crane', -40, -84, 0, { h: 30 }, 30); k.put('containers', -10, -92, 0, { n: 6 }); k.put('tank', -140, 60, 0, { r: 6, h: 8 }); k.put('tank', -140, 78, 0, { r: 6, h: 8 }); k.put('tank', -122, 78, 0, { r: 6, h: 8 }); k.put('watertower', 146, -100); k.put('pipeline', 20, -14, 0, { len: 76 }); k.put('pipeline', -70, 14, 0, { len: 60 }); k.put('stack', -146, -96, 0, { h: 70, r: 2.8 }, 70); for (let i = 0; i < 4; i++) k.put('wagon', -30 + i * 15, 92, 0, { open: i % 2 === 0 }); k.put('truck', 60, 12, 1, { kind: 0 }); k.put('truck', 72, 12, 1, { kind: 1 }); k.put('buswreck', 100, 14, 1, { kind: 1 }); k.put('btr', 134, -14, 0); k.put('camp', -124, 24); k.put('slabs', 70, -66 - 8, 0); k.put('roadblock', 148, -11, 1); k.car('volga', 8, 12, 1.6); k.wreck(-30, 12, 1); k.sign(168, 12, 'ЮПІТЕР', 1); k.litter(0, 0, 150, 110, 50, ['barrel', 'junk', 'bin', 'cone', 'bench']);
  },
};

export function placeStalker(kit, places) {
  for (const p of places) {
    const plan = PLANS[p.plan]; if (!plan) continue; const { x: X, z: Z } = p, { add, rng } = kit, tall = { bunker: 4, watertower: 14, unfinished: 12, ship: 9 };
    const put = (type, x, z, rot = 0, opt = {}, h = tall[type] ?? 4) => add(type, X + x, Z + z, rot, type === 'bunker' && opt.kind === 'lab' ? SIZES.lab : type === 'unfinished' ? [opt.bays * 6 + 2, 16] : type === 'containers' ? [opt.n * 3.1 + 2, 10] : type === 'tank' ? [opt.r * 2 + 1.4, opt.r * 2 + 1.4] : type === 'pipeline' ? [opt.len, 3] : type === 'stack' ? [6, 6] : type === 'wagon' ? [14, 3.2] : type === 'mound' ? [9, 7] : type === 'canopy' ? [8, 10] : SIZES[type], opt, { h, gap: 0.8 });
    plan({ rng, put, works: (x, z, rot) => add('works', X + x, Z + z, rot, [61, 25], { w: 60, d: 24, loot: rng.pick(['garage', 'military']) }, { h: 9 }), hall: (x, z, ...a) => kit.hall(X + x, Z + z, ...a), garages: (x, z, n, r) => kit.garages(X + x, Z + z, n, r), pad: (x, z, w, d) => kit.pad(X + x, Z + z, w, d), ring: (w, d, gates) => kit.ring(X, Z, w, d, gates), street: (kind, w, pts) => kit.street(kind, w, pts.map(([x, z]) => [X + x, Z + z])), car: (t, x, z, yaw, more) => kit.car(t, X + x, Z + z, yaw, more), wreck: (x, z, r) => kit.wreck(X + x, Z + z, r), well: (x, z) => kit.wells.push({ x: X + x, z: Z + z }), poles: (x0, z0, x1, z1) => kit.poles(X + x0, Z + z0, X + x1, Z + z1), sign: (x, z, text, rot = 0) => add('townsign', X + x, Z + z, rot, [4, 1], { text }), boats: (x, z) => { for (let i = 0; i < 4; i++) kit.prop('boat', X + x + i * 6, Z + z + (i % 2) * 5, 0.4 + i * 0.7); }, litter: (x, z, ...a) => kit.litter(X + x, Z + z, ...a) });
  }
}

/* Що трапляється обабіч дороги: [вага, тип, ширина вздовж дороги, глибина, opt]. Розмір для rot, коли довга сторона вздовж дороги. */
const REFUGE = [[3, 'slabs', 0], [2, 'fbs', 0], [3, 'truck', 1], [2, 'buswreck', 1], [1, 'btr', 1], [2, 'box20', 1], [2, 'bigpipe', 0], [3, 'crash', 1], [1, 'roadblock', 0]];
const TOTAL = REFUGE.reduce((s, r) => s + r[0], 0);
export function placeRefuges(kit, roads, skip) {
  for (const r of roads) if (!r.street && r.kind !== 'rail') {
    let next = 60; for (let i = 1, s = 0; i < r.pts.length - 1; i++) {
      const [a, b] = [r.pts[i], r.pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; s += l; if (s < next) continue; next = s + 95 + hash2(a[0], a[1], 41) * 85;
      const h = hash2(a[0], a[1], 42), side = hash2(a[0], a[1], 43) > 0.5 ? 1 : -1, nx = -(b[1] - a[1]) / l * side, nz = (b[0] - a[0]) / l * side, alongX = Math.abs(nz) > Math.abs(nx); let w = h * TOTAL, q = REFUGE.find((o) => (w -= o[0]) < 0) ?? REFUGE[0]; const [, type, lengthwise] = q, size = SIZES[type];
      // lengthwise: довга сторона моделі це z, тож уздовж осі x її повертаємо
      const rot = (alongX ? (lengthwise ? 1 : 0) : lengthwise ? 0 : 1) + (hash2(a[0], a[1], 44) > 0.5 ? 2 : 0), W = (rot % 2 ? size[1] : size[0]) / 2, D = (rot % 2 ? size[0] : size[1]) / 2;
      for (const more of [1.4, 3, 5]) { const off = r.w + W * Math.abs(nx) + D * Math.abs(nz) + more, x = a[0] + nx * off, z = a[1] + nz * off; if (skip(x, z)) break; if (kit.add(type, x, z, rot, size, { kind: h * 1e4 % 1 > 0.5 ? 1 : 0, c: Math.floor(h * 1e5 % 4), roadside: true }, { h: 2.6, gap: 1.2 })) break; }
    }
  }
}

/* Де є дах із цілими вікнами чи без вікон завжди, хоч що випаде зернові: відносно цих будівель рахуємо, де укриття бракує. Хати не рахуємо: у половини вибите вікно. */
const SAFE = /^(panel|hall|shop|store|garage|pool|firehouse|station|works|turbines|church|hangar|cellar|bunker|ship|culture|barn)$/;
/** Сховки (dens.js): землянки, погреби, підвали руїн, сухі колодязі. Від доріг не далі за cfg.near метрів, від будь-якої суші не далі за cfg.wild. Стоять лише на ділянках, де більше нічого з кімнатами нема, щоб номери речей у старих збереженнях не зсунулися. */
export function placeShelters(kit, roads, terrain, cfg, skip) {
  const { near, wild, size, chunk } = cfg, G = 600, grid = new Map(), cell = (v) => Math.floor(v / G), key = (x, z) => `${cell(x)}|${cell(z)}`, own = (x, z) => `${Math.floor((x + size / 2) / chunk)}|${Math.floor((z + size / 2) / chunk)}`;
  const busy = new Set(), know = (x, z) => { const k = key(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z]); }; for (const s of kit.structs) { if (SAFE.test(s.type)) know(s.x, s.z); if (SAFE.test(s.type) || /^(house|bighouse|ruin|shed|barracks|unfinished)$/.test(s.type)) busy.add(own(s.x, s.z)); }
  const far = (x, z) => { let d = Infinity; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of grid.get(`${cell(x) + i}|${cell(z) + j}`) ?? []) d = Math.min(d, Math.hypot(o[0] - x, o[1] - z)); return d; };
  const bits = new Map(), H = (x, z) => { const i = Math.floor(x / 512), j = Math.floor(z / 512), k = `${i}|${j}`; let F = bits.get(k); if (!F) bits.set(k, F = terrain.feats(i * 512, j * 512, i * 512 + 512, j * 512 + 512)); return terrain.at(x, z, F); };
  const W = 12, D = 12, edge = (v) => { const m = ((v + size / 2) % chunk + chunk) % chunk; return Math.min(m, chunk - m); };
  /** Чи земля тут рівна: перепад на всій площі й під стінами. Повертає найнижчу точку або null. */
  const level = (x, z, w, d) => { let lo = Infinity, hi = -Infinity; for (const [i, j] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { const y = H(x + i * w * 0.5, z + j * d * 0.5); lo = Math.min(lo, y); hi = Math.max(hi, y); if (lo < 2.2 || hi - lo > 1.1) return null; } for (const [i, j] of [[0, 0], [3, 3], [-3, 3], [3, -3], [-3, -3]]) { const y = H(x + i, z + j); if (y > hi + 0.25 || y < lo - 0.25) return null; } return lo; };
  const put = (x, z, rot, roadside = false) => {
    x = Math.round(x * 2) / 2; z = Math.round(z * 2) / 2; if (Math.max(Math.abs(x), Math.abs(z)) > size / 2 - 40 || busy.has(own(x, z)) || skip(x, z) || Math.min(edge(x), edge(z)) < 9) return false; const lo = level(x, z, W, D); if (lo === null) return false;
    const type = denKind(denHash(x, z), lo > 4.4, roadside), { w, d, need } = DENS[type]; if (lo < need || !kit.add(type, x, z, rot, [w, d], { roadside }, { h: 3.4, gap: 2 })) return false; know(x, z); return true;
  };
  for (const r of roads) if (!r.street && r.kind !== 'rail') {
    const at = (i) => { const a = r.pts[i], b = r.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, first = hash2(a[0], a[1], 46) > 0.5 ? 1 : -1; for (const side of [first, -first]) { const nx = -(b[1] - a[1]) / l * side, nz = (b[0] - a[0]) / l * side, wide = Math.abs(nz) > Math.abs(nx), rot = wide ? (nz > 0 ? 2 : 0) : nx > 0 ? 3 : 1; for (const more of [2, 6, 12]) { const off = r.w + (wide ? D : W) / 2 + more; if (put(a[0] + nx * off, a[1] + nz * off, rot, true)) return true; } } return false; };
    let from = null; for (let i = 1; i < r.pts.length - 1; i++) {
      const a = r.pts[i]; if (from === null) { if (far(...a) > near) from = i; else continue; } const go = Math.hypot(a[0] - r.pts[from][0], a[1] - r.pts[from][1]); if (go < near * 0.86 && i < r.pts.length - 2) continue;
      let k = i; while (k > from && !at(k)) k--; if (k > from) { from = null; i = k; } else if (go > near * 1.5) from = i; // тут не стати ніде: річка, схил
    }
  }
  const drop = (x, z, r) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, d = r * Math.sqrt(i / 26); if (put(x + Math.cos(a) * d, z + Math.sin(a) * d, Math.floor(hash2(x, z, 48) * 4))) return true; } return false; };
  for (const [step, over, r] of [[wild * 1.6, wild * 0.7, 150], [wild * 0.4, wild, wild * 0.6]]) for (let j = 0, z = -size / 2 + step / 2; z < size / 2; z += step * 0.866, j++) for (let x = -size / 2 + (j % 2 ? step : step / 2); x < size / 2; x += step) if (far(x, z) > over && H(x, z) > 2) drop(x, z, r);
}
