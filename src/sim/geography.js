import { inPocket, isPocket, pocketHeight } from './breachdata.js';
import { OFFROAD, dentAt, dents } from './offroad.js';
import { clamp, fbm, lerp, noise2, smoothstep } from './rng.js';
import { Relief } from './relief.js';

/*
 * Зона відчуження в масштабі 1:1. Початок координат: 51.325° пн. ш., 30.15° сх. д.; x на схід, z на південь, метри.
 * Положення місць близькі до справжніх, вулиці спрощено до сітки (стіни в грі паралельні осям).
 */
/* size: сторона квадрата самої Зони; south: смуга за периметром на півдні (КПП «Дитятки» й бази). Стовпців ділянок стільки ж, рядків більше, тому номери старих ділянок ті самі. */
export const ZONE = { seed: 1986, size: 24064, south: 1536, chunk: 256, zone: true };
/** Периметр: wall бетонна стіна заввишки high (п'ять поверхів), fence звичайний паркан із плит назовні від неї; side: відстань від середини мапи на заході, сході й півночі, south: z на півдні, по обидва боки КПП «Дитятки». gate: середина головних воріт. Споруди: perimeter.js. */
export const PERIMETER = { high: 16, thick: 1.1, wall: { side: 11972, south: 11664 }, fence: { side: 11996, south: 11772 }, yard: [-1152, -1004] };
/** Чи точка за великою стіною, на «великій землі». */
export const beyond = (x, z, m = 0) => z > PERIMETER.wall.south + m || z < -PERIMETER.wall.side - m || Math.abs(x) > PERIMETER.wall.side + m;
export const PRIPYAT = [-6470, -8840], NPP = [-3554, -7150], TOWN = [5000, 5415], DUGA = [-6050, 2330], CHB2 = [-5500, 1850], YANIV = [-7000, -7480], TOWERS = [-2184, -6183];

/** Ревуни: щогли із сиренами в серці Зони. Виють перед загравою (storm.js), чути їх по всій мапі (howl в audio.js). */
export const HOWLERS = [[NPP[0] - 20, NPP[1] + 166], [NPP[0] + 372, NPP[1] + 160], [PRIPYAT[0] + 55, PRIPYAT[1] + 92]];

/* kind: city, npp, town, village, military, farm, station, checkpoint, rail, dump, cabin; r: радіус, flat: [пів ширини, пів глибини, висота] вирівняної ділянки */
export const ZONE_PLACES = [
  { name: 'Прип\'ять', kind: 'city', x: PRIPYAT[0], z: PRIPYAT[1], r: 900, big: true, flat: [800, 800, 8] },
  { name: 'ЧАЕС', kind: 'npp', x: NPP[0], z: NPP[1], r: 480, big: true, flat: [460, 420, 6.5] },
  { name: 'Чорнобиль', kind: 'town', x: TOWN[0], z: TOWN[1], r: 800, big: true, flat: [760, 660, 9] },
  { name: 'Чорнобиль-2', kind: 'military', x: CHB2[0], z: CHB2[1], r: 190, flat: [190, 170, 9] },
  { name: 'РЛС «Дуга»', kind: 'duga', x: DUGA[0] + 130, z: DUGA[1], r: 390, big: true, flat: [430, 60, 9] },
  { name: 'Станція Янів', kind: 'rail', x: YANIV[0], z: YANIV[1], r: 230, flat: [330, 70, 7] },
  { name: 'Рудий ліс', kind: 'redforest', x: -5900, z: -6350, r: 850 },
  { name: 'Градирні', kind: 'towers', x: TOWERS[0], z: TOWERS[1], r: 190, flat: [220, 170, 6] },
  { name: 'Копачі', kind: 'village', x: -1640, z: -2500, r: 210, axis: 'z', rows: 15, lanes: 1 },
  { name: 'Лелів', kind: 'village', x: 215, z: 1230, r: 200, axis: 'x', rows: 13, lanes: 1 },
  { name: 'Залісся', kind: 'village', x: 1500, z: 7700, r: 330, axis: 'x', rows: 22, lanes: 2 },
  { name: 'Черевач', kind: 'village', x: -700, z: 11050, r: 190, axis: 'x', rows: 12, lanes: 1 },
  { name: 'Корогод', kind: 'village', x: -9140, z: 6500, r: 330, axis: 'x', rows: 22, lanes: 2 },
  { name: 'Чистогалівка', kind: 'village', x: -9660, z: -4800, r: 230, axis: 'x', rows: 15, lanes: 1 },
  { name: 'Новошепеличі', kind: 'village', x: -9700, z: -9500, r: 250, axis: 'z', rows: 16, lanes: 1 },
  { name: 'Зимовище', kind: 'village', x: 2300, z: -10600, r: 210, axis: 'x', rows: 13, lanes: 1 },
  { name: 'Паришів', kind: 'village', x: 10600, z: 2560, r: 250, axis: 'x', rows: 16, lanes: 1 },
  { name: 'Купувате', kind: 'village', x: 8200, z: 10000, r: 230, axis: 'x', rows: 14, lanes: 1 },
  { name: 'КПП «Лелів»', kind: 'checkpoint', x: -230, z: 250, r: 45 },
  { name: 'КПП «Дитятки»', kind: 'checkpoint', x: -1080, z: 11720, r: 45 },
  { name: 'Звалище техніки', kind: 'dump', x: -11250, z: -4930, r: 120, flat: [130, 110, 8] },
  // За мотивами «Сталкера». plan: розкладка в stalker.js
  { name: 'Застава (Кордон)', kind: 'camp', plan: 'cordon', x: -900, z: 10300, r: 140, flat: [138, 100, 6] },
  { name: 'Автобаза (АТП)', kind: 'factory', plan: 'atp', x: 900, z: 9300, r: 120, flat: [118, 92, 9] },
  { name: 'Брухтовище (Звалище)', kind: 'dump', plan: 'junk', x: 1900, z: 5200, r: 140, flat: [140, 115, 14] },
  { name: 'НДІ «Агросвіт» (Агропром)', kind: 'lab', plan: 'agro', x: -4600, z: -300, r: 140, flat: [135, 115, 12] },
  { name: 'Завод «Паросток» (Росток)', kind: 'factory', plan: 'rostok', x: 2700, z: 1900, r: 170, flat: [168, 128, 10] },
  { name: 'Військові комори (Армійські склади)', kind: 'army', plan: 'sklad', x: -2600, z: 1500, r: 145, flat: [142, 120, 8.5] },
  { name: 'Бурштинове (Янтар)', kind: 'lab', plan: 'yantar', x: -8500, z: -2600, r: 130, flat: [130, 95, 8.5] },
  { name: 'Тінистий яр (Темна долина)', kind: 'factory', plan: 'darkv', x: 6300, z: -3200, r: 140, flat: [136, 115, 11.5] },
  { name: 'Стара заводь (Затон)', kind: 'camp', plan: 'zaton', x: 440, z: -4000, r: 130, flat: [125, 105, 3.2] },
  { name: 'Завод «Сатурн» (Юпітер)', kind: 'factory', plan: 'jup', x: -9700, z: 2900, r: 175, flat: [172, 132, 9.5] },
  // За периметром: late означає, що рельєф і план решти мапи їх не помічають
  { name: 'Дитятки-3 (наукова база)', kind: 'base', base: 'science', late: true, x: -800, z: 12770, r: 104, flat: [100, 84, 9.5] }, { name: 'Дитятки-4 (військова база)', kind: 'base', base: 'army', late: true, x: -1720, z: 12770, r: 112, flat: [108, 92, 9.5] },
  { name: 'Колгосп «Полісся»', kind: 'farm', x: -7700, z: 6050, r: 60 },
  { name: 'Ферма', kind: 'farm', x: 3000, z: 7350, r: 60 }, { name: 'Ферма', kind: 'farm', x: 8300, z: -900, r: 60 },
  { name: 'Лісництво', kind: 'farm', x: -3350, z: 5650, r: 60 },
  ...[[-7900, -1700], [-3300, 3000], [2200, -400], [7100, -4300], [-10900, 1400], [6900, 8900], [-5200, 9000], [10400, -7300], [-1800, 4400], [3600, 11200], [-11000, 9800], [900, 3900], [9300, 6900], [-7600, 3600], [5200, -8900], [-4400, -2300]].map(([x, z]) => ({ kind: 'cabin', x, z, r: 14 })),
];

export const RIVERS = [
  { name: 'Прип\'ять', w: 105, pts: [[-12300, -12000], [-10500, -11500], [-8500, -11000], [-6000, -10350], [-4400, -9950], [-2500, -9450], [0, -8000], [2500, -5500], [4600, -2300], [5300, 1800], [5500, 3600], [6300, 4700], [7600, 5600], [9500, 6350], [12300, 7700]] },
  { name: 'Уж', w: 17, pts: [[-12300, 9000], [-8000, 9700], [-4000, 10500], [0, 10000], [3500, 9000], [6000, 7600], [7300, 6400], [7700, 5700]] },
];
/** Ставок-охолоджувач: відрізок із пів шириною. */
export const POND = { name: 'Ставок-охолоджувач', a: [-1450, -7000], b: [3250, -2650], w: 830 };

/* w: пів ширини; kind: asphalt, dirt, street, rail */
const R = (kind, w, pts) => ({ kind, w, raw: pts });
const LINES = [
  R('asphalt', 3.6, [[-1250, 12300], [-1080, 11720], [-600, 11050], [-300, 10400], [-300, 10090], [-300, 9985], [-300, 9750], [300, 9100], [1500, 7700], [3200, 6400], [4250, 5415], [5000, 5415]]),
  R('asphalt', 3.6, [[4650, 4755], [4300, 4400], [3000, 3300], [1400, 2100], [215, 1230], [-230, 250], [-700, -900], [-1640, -2500], [-3000, -4200], [-3450, -5500], [-3554, -6500], [-3554, -6780]]),
  R('asphalt', 3.6, [[-3554, -6500], [-4300, -6560], [-5400, -6750], [-6050, -7150], [-6320, -7480], [-6320, -7800], [-6320, -8090]]),
  R('asphalt', 3, [[-700, -900], [-2500, -300], [-4200, 700], [-5100, 1650], [-5500, 1850]]),
  R('asphalt', 3, [[4250, 5415], [1500, 5700], [-2500, 6000], [-6000, 6400], [-9140, 6500], [-12300, 6300]]),
  R('asphalt', 3, [[-1640, -2500], [-4000, -3300], [-7000, -4300], [-9660, -4800], [-12300, -5200]]),
  R('dirt', 2, [[-9660, -4800], [-8700, -6300], [-7900, -7200], [-7000, -7410], [-6320, -7480]]),
  R('asphalt', 3, [[-7220, -8990], [-8000, -9150], [-8900, -9400], [-9700, -9500]]),
  R('asphalt', 3.2, [[5000, 4755], [5250, 4320], [5560, 4200], [5690, 4200], [6070, 4200], [6500, 4200], [7600, 3800], [9200, 3000], [10600, 2560], [12300, 2300]]),
  R('dirt', 2, [[9200, 3000], [8500, 500], [7500, -2500], [6000, -5600], [4000, -8500], [2300, -10600], [300, -10200], [-900, -9600], [-1206, -9250], [-1206, -8910], [-1206, -8530], [-1206, -8260], [-1900, -7850], [-2700, -7350], [-3000, -6900], [-3554, -6500]]),
  R('dirt', 2, [[5350, 6070], [5600, 6800], [5600, 7500], [5600, 7770], [5600, 7885], [5600, 8200], [6500, 9100], [8200, 10000], [9000, 12300]]),
  R('dirt', 1.7, [[-9140, 6500], [-8300, 4600], [-7000, 3000], [-5700, 2020], [-5500, 1850]]),
  R('dirt', 1.7, [[-9660, -4800], [-8700, -2100], [-7300, 500], [-6300, 1600], [-5500, 1850]]),
  R('dirt', 1.7, [[215, 1230], [1300, 300], [2700, -900], [3900, -1500]]),
  R('dirt', 1.7, [[1500, 7700], [-900, 7300], [-3300, 5700], [-2500, 6000]]),
  R('dirt', 1.7, [[-2184, -6180], [-2700, -5900], [-3450, -5500]]),
  R('dirt', 2, [[-300, 10400], [-520, 10330], [-765, 10300]]), R('asphalt', 3, [[300, 9100], [520, 9250], [770, 9310]]), R('dirt', 2, [[1500, 5700], [1600, 5400], [1750, 5200]]),
  R('asphalt', 3, [[-4200, 700], [-4500, 400], [-4620, 100], [-4620, -170]]), R('asphalt', 3, [[1400, 2100], [2000, 1950], [2510, 1900]]), R('asphalt', 3, [[-230, 250], [-1200, 1000], [-2000, 1450], [-2450, 1500]]),
  R('dirt', 1.7, [[-8855, -2500], [-8740, -2590], [-8640, -2600]]), R('dirt', 2, [[7230, -3300], [6900, -3180], [6450, -3200]]), R('dirt', 2, [[-1640, -2690], [-1300, -2900], [-600, -3400], [0, -3900], [290, -4000]]),
  R('asphalt', 3, [[-7600, 3750], [-8300, 3200], [-9000, 2920], [-9510, 2900]]),
  R('rail', 1.5, [[-12300, -7600], [-9000, -7510], [-7400, -7480], [-6600, -7480], [-5600, -7680], [-3900, -7760], [-2500, -7780], [-1600, -7900], [-1194, -8240], [-1194, -8530], [-1194, -8910], [-1194, -9350], [-700, -9850], [2000, -10200], [7000, -10350], [12300, -10500]]),
];
/** Ями під підвалами: рельєф у квадраті 2r × 2r опущено на deep. Середина й r мають бути кратні 4 (крок сітки), зверху яму закриває насип споруди. */
export const PITS = [{ x: -868, z: 10280, r: 8, deep: 3 }];
/* Мости: прямокутник настилу, y: верх. Стоять уздовж осей. */
export const BRIDGES = [
  { x0: 5690, x1: 6070, z0: 4194, z1: 4206, y: 7, axis: 'x' }, { x0: -306, x1: -294, z0: 9985, z1: 10090, y: 6, axis: 'z' },
  { x0: -1212, x1: -1191, z0: -8955, z1: -8575, y: 7, axis: 'z' }, { x0: 5594, x1: 5606, z0: 7770, z1: 7885, y: 6, axis: 'z' },
];

function smooth(pts, step = 26) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i - 1] ?? pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] ?? c, L = Math.hypot(c[0] - b[0], c[1] - b[1]), n = Math.max(1, Math.round(L / step)), m0 = Math.min(1, L / (Math.hypot(b[0] - a[0], b[1] - a[1]) || L)), m1 = Math.min(1, L / (Math.hypot(d[0] - c[0], d[1] - c[1]) || L));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      out.push([0, 1].map((j) => h[0] * b[j] + h[1] * (c[j] - a[j]) / 2 * m0 + h[2] * c[j] + h[3] * (d[j] - b[j]) / 2 * m1));
    }
  }
  out.push(pts.at(-1)); return out;
}
/** Дороги за периметром: продовження траси й під'їзди до воріт баз. Їх додає план після всього, тож стара мапа лишається на місці. */
const OUTER = [R('asphalt', 3.6, [[-1250, 12300], [-1282, 12430], [-1260, 12770], [-1230, 13100], [-1240, 13560], [-1240, 13900]]), R('asphalt', 3, [[-1260, 12770], [-1100, 12770], [-905, 12770]]), R('asphalt', 3, [[-1260, 12770], [-1420, 12770], [-1607, 12770]])];
export const outerRoads = () => OUTER.map(({ kind, w, raw }) => ({ kind, w, pts: smooth(raw), late: true }));
export const zoneRoads = () => LINES.map(({ kind, w, raw }) => ({ kind, w, pts: smooth(raw) }));

const near = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };
const touches = (a, b, m, x0, z0, x1, z1) => Math.min(a[0], b[0]) - m < x1 && Math.max(a[0], b[0]) + m > x0 && Math.min(a[1], b[1]) - m < z1 && Math.max(a[1], b[1]) + m > z0;

/** Рельєф Полісся: рахується плитками 256 м тоді, коли до них дійшла черга. Спершу земля майже пласка, на ній складається план споруд; далі raise() додає пагорби (relief.js). */
export class ZoneTerrain {
  constructor(cfg, places, roads) {
    this.size = cfg.size; this.half = cfg.size / 2; this.south = this.half + (cfg.south ?? 0); this.deep = cfg.size + (cfg.south ?? 0); this.seed = cfg.seed; this.chunk = cfg.chunk; this.cell = 4; this.cells = cfg.chunk / 4; this.n = cfg.size / cfg.chunk; this.tiles = new Map();
    this.roads = roads; this.flats = places.filter((p) => p.flat || ['village', 'farm', 'checkpoint'].includes(p.kind)).map((p) => (p.flat ? { x: p.x, z: p.z, w: p.flat[0], d: p.flat[1], y: p.flat[2], m: 130 } : { x: p.x, z: p.z, w: p.r, d: p.r, y: null, m: 90 }));
    this.all = this.feats(-this.half, -this.half, this.half, this.south);
    this.last = null; this.lastKey = -1; this.dens = new Map();
    for (const p of places) p.y = this.at(p.x, p.z);
  }
  /** Підіймає пагорби: викликати один раз, коли план Зони готовий. Після цього ноги, колеса й будинки стоять уже на новій землі. */
  raise(places, structs) {
    this.towns = places.filter((p) => !['redforest', 'cabin'].includes(p.kind));
    for (const q of RIVERS) q.line ??= smooth(q.pts, 120); this.relief = new Relief({ seed: this.seed, half: this.half, places, structs, roads: this.roads, rivers: RIVERS, pond: { a: POND.a, b: POND.b, w: POND.w }, decks: BRIDGES });
    this.bits = new Map(); this.tiles.clear(); this.lastKey = -1; for (const p of places) p.y = this.at(p.x, p.z);
  }
  /** Ями й горби (offroad.js) лише на дикій землі: запам'ятовує, де стоїть щось із плану Зони. */
  dent(plan) {
    this.busy = new Set(); const c = OFFROAD.clear, S = 32; for (const k of ['structs', 'props', 'wells', 'cars', 'wrecks', 'fences', 'pads']) for (const o of plan[k]) { const w = (k === 'pads' ? o.w : (o.w ?? 0) / 2) + c, d = (k === 'pads' ? o.d : (o.d ?? 0) / 2) + c; for (let j = Math.floor((o.z - d) / S); j <= Math.floor((o.z + d) / S); j++) for (let i = Math.floor((o.x - w) / S); i <= Math.floor((o.x + w) / S); i++) this.busy.add(j * 4096 + i); }
    for (const t of this.tiles.values()) t.dents = undefined;
  }
  /** Чи точка далеко від споруд, доріг і поселень. */
  wild(x, z, m) { return !inPocket(x) && !!this.busy && !this.busy.has(Math.floor(z / 32) * 4096 + Math.floor(x / 32)) && !this.relief.near(this.relief.segs, x, z).some((o) => near(x, z, o.a, o.b) < o.w + m) && !this.towns.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 30); }
  dentsOf(t, cx, cz) { const x0 = cx * this.chunk - this.half, z0 = cz * this.chunk - this.half; return dents(this.seed, x0, z0, (x, z, r) => this.wild(x, z, r + OFFROAD.road) && this.plain(x, z, true) > OFFROAD.low); }
  /** Усі ями й горби ділянки: [яма, стовпець, рядок квадрата]. */
  dentsIn(ci) { if (isPocket(ci)) return []; const cx = ci % this.n, cz = Math.floor(ci / this.n), t = this.tile(cx, cz), n = this.chunk / OFFROAD.block; if (t.dents === undefined) t.dents = this.dentsOf(t, cx, cz); return (t.dents ?? []).flatMap((d, k) => (d ? [[d, k % n, Math.floor(k / n)]] : [])); }
  /** Яма чи горб у точці, м. */
  bump(x, z) {
    if (inPocket(x) || !this.busy || !this.relief) return 0; const X = clamp(x + this.half, 0, this.size - 1e-3), Z = clamp(z + this.half, 0, this.deep - 1e-3), cx = Math.floor(X / this.chunk), cz = Math.floor(Z / this.chunk), t = this.tile(cx, cz); if (t.dents === undefined) t.dents = this.dentsOf(t, cx, cz);
    const d = t.dents?.[Math.floor((Z - cz * this.chunk) / OFFROAD.block) * (this.chunk / OFFROAD.block) + Math.floor((X - cx * this.chunk) / OFFROAD.block)]; return d ? dentAt(d, x, z) : 0;
  }
  /** Виконує f на давній пласкій землі: так читають збереження, зроблені до пагорбів. */
  flat(f) { const { relief, tiles, dens } = this; this.relief = null; this.tiles = new Map(); this.dens = new Map(); this.lastKey = -1; try { return f(); } finally { Object.assign(this, { relief, tiles, dens, lastKey: -1 }); } }
  /** Розкопане під землею (denOf із dens.js): за ділянками. Викликати, коли план Зони готовий. */
  dig(list) { for (const d of list) { const k = this.keyOf(d.s.x, d.s.z); if (!this.dens.has(k)) this.dens.set(k, []); this.dens.get(k).push(d); } }
  keyOf(x, z) { return Math.floor((z + this.half) / this.chunk) * this.n + Math.floor((x + this.half) / this.chunk); }
  /** Сховок, на землі якого лежить точка, або null. */
  denAt(x, z) { if (inPocket(x)) return null; const l = this.dens.get(this.keyOf(x, z)); if (l) for (const d of l) { const A = d.area; if (x >= A.minX && x < A.maxX && z > A.minZ && z < A.maxZ) return d; } return null; }
  /** Земля під тим, хто на висоті y: у сховку це його дно, деінде те саме, що height. */
  floor(x, z, y) {
    const d = this.dens.size ? this.denAt(x, z) : null, on = (o, m) => x >= o.minX - m && x < o.maxX + m && z > o.minZ - m && z < o.maxZ + m; if (d) { for (const o of d.open) if (on(o, 0)) return d.y - 1; if (y < d.roof && on(d.void, 0)) return d.y - 1; if (y < d.roof + 1 && y < d.y + d.sink - 0.05) for (const o of d.open) if (on(o, 0.3)) return d.y - 1; } return this.height(x, z);
  }
  /** Що впливає на рельєф у прямокутнику. */
  feats(x0, z0, x1, z1) {
    const segs = [], rivers = [];
    for (const r of this.roads) for (let i = 1; i < r.pts.length; i++) if (touches(r.pts[i - 1], r.pts[i], 40, x0, z0, x1, z1)) segs.push([r.pts[i - 1], r.pts[i], r.w]);
    for (const r of RIVERS) { const p = r.line ??= smooth(r.pts, 120); for (let i = 1; i < p.length; i++) if (touches(p[i - 1], p[i], r.w * 1.3 + 75, x0, z0, x1, z1)) rivers.push([p[i - 1], p[i], r.w]); }
    return { segs, rivers, flats: this.flats.filter((f) => f.x - f.w - f.m < x1 && f.x + f.w + f.m > x0 && f.z - f.d - f.m < z1 && f.z + f.d + f.m > z0), pond: touches(POND.a, POND.b, POND.w + 60, x0, z0, x1, z1), decks: BRIDGES.filter((b) => b.x0 - 60 < x1 && b.x1 + 60 > x0 && b.z0 - 60 < z1 && b.z1 + 60 > z0) };
  }
  /** Точна висота землі (без мосту) у точці. F: заздалегідь відібрані об'єкти. */
  at(x, z, F = this.relief ? this.bit(x, z) : this.all, fast = false) {
    const L = this.relief, up = L ? (fast ? L.open(x, z, true) : L.at(x, z)) : 0, wet = L ? L.wet : 1;
    const s = this.seed, big = 4.6 + fbm(x / 1700, z / 1700, s, 2) * 9.5;
    let calm = 1; if (!fast) for (const [a, b, w] of F.segs) { const d = near(x, z, a, b); if (d < w + 30) calm = Math.min(calm, smoothstep(w + 2, w + 30, d)); }
    let flat = 0, y = big; for (const f of F.flats) { const d = Math.max(Math.abs(x - f.x) - f.w, Math.abs(z - f.z) - f.d), k = smoothstep(f.m, 0, d); if (k > flat) { flat = k; y = f.y ?? big; } }
    let h = big; const k = calm * (1 - flat);
    if (k > 0) { h += (fbm(x / 210, z / 210, s + 9, 3) - 0.46) * 11 * k; const m = noise2(x / 330, z / 330, s + 31); if (m > 0.84) h -= (m - 0.84) / 0.16 * 13 * k * wet; }
    h = lerp(h, y, flat); if (h < 3.4 && k < 1) h = lerp(3.4, h, k); if (up) h = Math.max(h + up, Math.min(h, 3.2)); // яр не глибший за рівень води
    if (F.pond) { const d = near(x, z, POND.a, POND.b) + (noise2(x / 160, z / 160, s + 3) - 0.5) * 60; h = lerp(-5, Math.max(h, 4.5), smoothstep(POND.w, POND.w + 26, d)); }
    for (const [a, b, w0] of F.rivers) { const d = near(x, z, a, b), w = w0 * (0.85 + noise2(x / 140, z / 140, s + 5) * 0.3); if (d < w + 60) h = Math.min(h, lerp(-4, h, smoothstep(w * 0.75, w + (w0 > 50 ? 55 : 16), d))); }
    for (const b of F.decks) { // насип підводить дорогу до мосту
      const along = b.axis === 'x' ? Math.max(b.x0 - x, x - b.x1) : Math.max(b.z0 - z, z - b.z1), side = b.axis === 'x' ? Math.abs(z - (b.z0 + b.z1) / 2) - (b.z1 - b.z0) / 2 : Math.abs(x - (b.x0 + b.x1) / 2) - (b.x1 - b.x0) / 2;
      if (along > -6 && along < 60 && side < 26) h = lerp(h, Math.max(h, b.y - 0.12), smoothstep(26, 3, side) * smoothstep(60, 12, along));
    }
    return h;
  }
  bit(x, z) { const i = Math.floor(x / 512), j = Math.floor(z / 512), k = j * 4096 + i; let F = this.bits.get(k); if (!F) this.bits.set(k, F = this.feats(i * 512, j * 512, i * 512 + 512, j * 512 + 512)); return F; }
  /** Груба сітка n × n на всю Зону: великі форми й вода, без насипів під дорогами. more: ще стільки рядків на південь. */
  rough(n, more = 0) {
    const m = n + more, out = new Float32Array(n * m), s = this.size / (n - 1), K = 16, roads = this.roads; this.roads = [];
    for (let J = 0; J < m; J += K) for (let I = 0; I < n; I += K) { const x0 = I * s - this.half, z0 = J * s - this.half, F = this.feats(x0, z0, x0 + K * s, z0 + K * s); for (let j = J; j < Math.min(m, J + K); j++) for (let i = I; i < Math.min(n, I + K); i++) out[j * n + i] = this.at(i * s - this.half, j * s - this.half, F, true); }
    this.roads = roads; return out;
  }
  tile(cx, cz) {
    const key = cz * this.n + cx; if (key === this.lastKey) return this.last;
    let t = this.tiles.get(key);
    if (!t) {
      const x0 = cx * this.chunk - this.half, z0 = cz * this.chunk - this.half, n = this.cells + 1, F = this.relief ? this.bit(x0 + 1, z0 + 1) : this.feats(x0, z0, x0 + this.chunk, z0 + this.chunk); t = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t[j * n + i] = this.at(x0 + i * 4, z0 + j * 4, F);
      for (const p of PITS) for (let j = Math.max(0, (p.z - p.r - z0) / 4); j <= Math.min(n - 1, (p.z + p.r - z0) / 4); j++) for (let i = Math.max(0, (p.x - p.r - x0) / 4); i <= Math.min(n - 1, (p.x + p.r - x0) / 4); i++) t[j * n + i] -= p.deep;
      t.decks = F.decks.length ? F.decks : null; this.tiles.set(key, t); if (this.tiles.size > 220) for (const k of [...this.tiles.keys()].slice(0, 60)) this.tiles.delete(k);
    }
    this.lastKey = key; return (this.last = t);
  }
  /** Висота, на якій стоять ноги: земля з насипами сховків або настил мосту. bare: лише земля. */
  height(x, z, bare = false) { const y = this.plain(x, z, bare) + (bare ? 0 : this.bump(x, z)), t = !bare && this.dens.size ? this.denAt(x, z)?.turf : null; return t ? y + t(x, z) : y; }
  plain(x, z, bare) {
    if (inPocket(x)) return pocketHeight(x, z);
    const X = clamp(x + this.half, 0, this.size - 1e-3), Z = clamp(z + this.half, 0, this.deep - 1e-3), cx = Math.floor(X / this.chunk), cz = Math.floor(Z / this.chunk), H = this.tile(cx, cz);
    if (H.decks && !bare) for (const b of H.decks) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return b.y;
    const gx = (X - cx * this.chunk) / 4, gz = (Z - cz * this.chunk) / 4, ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, n = this.cells + 1, i = iz * n + ix, b = H[i + 1], c = H[i + n];
    if (fx + fz <= 1) { const a = H[i]; return a + (b - a) * fx + (c - a) * fz; }
    const d = H[i + n + 1]; return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
  slope(x, z) { const e = 2; return Math.hypot(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e); }
}

/** Наскільки густий ліс у точці, 0..1 (без огляду на дороги й будівлі). */
export function woods(x, z) {
  const f = fbm(x / 420, z / 420, ZONE.seed + 55, 3), red = smoothstep(950, 700, Math.hypot(x + 5900, z + 6350));
  return Math.max(smoothstep(0.4, 0.56, f), red * 0.9);
}
export const redness = (x, z) => smoothstep(900, 600, Math.hypot(x + 5900, z + 6350) + (noise2(x / 90, z / 90, 8) - 0.5) * 260);
export { near as segDistance };
