import { hash2, makeRng, noise2 } from './rng.js';

/*
 * Бездоріжжя Зони: каміння, пеньки й повалені дерева (strew), ями й горби (dents). Лежать лише поза дорогами, дворами й спорудами.
 * Усе залежить від зерна й місця, у збереження нічого не йде. Речі не ламаються, номерів не мають.
 * Перешкода з полем over: авто проходить над нею, якщо h (висота над землею) не більша за його кліренс (CLEAR у vehicles.js): колеса тоді переїжджають її згори.
 * Габарити збігаються з моделями stump, log, deadfall і сміттям TRASH у props3d.js і каменем rock у scenery.js.
 */
export const OFFROAD = {
  block: 8, /* ямка чи горб живе у своєму квадраті, м: на його краю земля рівна */ share: 0.085, /* у якій частці квадратів щось є */ r: [2.3, 3.7], up: [0.25, 0.65], down: [0.25, 0.55],
  clear: 40, /* м від споруд, де земля рівна */ road: 3, /* м від узбіччя */ low: 5, /* нижче до води ям не копано */
  stones: 380, /* камінців на ділянку 256 м у полі */ town: 0.3, /* яка частка їх у поселеннях */ big: 0.1, /* частка великих, вищих за кліренс більшості авто */ stumps: [32, 92], /* у полі й у густому лісі */ logs: [15, 42], falls: [9, 30],
  heaps: 18, /* купок сміття на ділянку, у кожній кілька речей */ boughs: [18, 50], /* обламані гілки: лише на вигляд */
};
const O = OFFROAD, lerp = (a, b, k) => a + (b - a) * k;
/** Камінь розміру s заввишки ROCK × s. */
export const ROCK = 0.75;

/** Сміття: тип моделі → скільки його, кола перешкоди [зсув уздовж речі, радіус], висота, матеріал. Без h: мотлох, який колесо приминає. */
export const TRASH = {
  oldtyre: { n: 5, at: [[0, 0.32]], h: 0.19, mat: 'rubber' }, slabbit: { n: 4, at: [[-0.3, 0.36], [0.3, 0.36]], h: 0.24, mat: 'concrete' }, cinder: { n: 3, at: [[0, 0.36]], h: 0.2, mat: 'concrete' },
  oldcrate: { n: 2, at: [[0, 0.36]], h: 0.34, mat: 'wood' }, drumlay: { n: 1, at: [[-0.25, 0.28], [0.25, 0.28]], h: 0.56, mat: 'metal' }, rubbish: { n: 5 }, scraps: { n: 3 },
};
const BAG = Object.entries(TRASH).flatMap(([k, o]) => Array(o.n).fill(k));

/** Ями й горби плитки 256 м: масив квадратів (null або { x, z, r, h }). ok(x, z, r): чи тут дика земля. */
export function dents(seed, x0, z0, ok) {
  const n = 256 / O.block, out = new Array(n * n).fill(null); let any = false;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = x0 / O.block + i, Z = z0 / O.block + j, k = hash2(X, Z, seed + 311); if (k > O.share * (0.4 + 1.2 * noise2(X / 14, Z / 14, seed + 313))) continue;
    const q = hash2(X, Z, seed + 317), r = lerp(...O.r, q), free = O.block / 2 - r - 0.05, x = (X + 0.5) * O.block + (hash2(X, Z, seed + 319) * 2 - 1) * free, z = (Z + 0.5) * O.block + (hash2(X, Z, seed + 323) * 2 - 1) * free; if (!ok(x, z, r)) continue;
    const t = hash2(X, Z, seed + 327), h = hash2(X, Z, seed + 331) < 0.5 ? lerp(...O.up, t) : -lerp(...O.down, t); out[j * n + i] = { x, z, r, h }; any = true;
  }
  return any ? out : null;
}
/** Наскільки земля тут вища чи нижча через яму або горб. */
export const dentAt = (d, x, z) => { const q = Math.hypot(x - d.x, z - d.z) / d.r; if (q >= 1) return 0; const k = 1 - q * q; return d.h * k * k * (1 + 0.8 * q * q); };

/**
 * Каміння, пеньки й дерева ділянки. at: { x0, z0, seed, ci, height, woods, town(x, z), ok(x, z, m) чи вільно, add(колізія) }.
 * Повертає { stones, litter }: stones малює рослинний набір rock, litter: [тип, x, y, z, поворот, нахил, розмір].
 */
export function strew(at) {
  const r = makeRng(Math.floor(hash2(at.ci, 29, at.seed) * 2 ** 31)), stones = [], litter = [], H = at.height, wood = at.woods(at.x0 + 128, at.z0 + 128);
  const put = (x, z, y, rad, h, mat = 'wood') => at.add({ cyl: true, x, z, r: rad, minY: y - 0.6, maxY: y + h, mat, over: true, h });
  const spot = (m) => { const x = at.x0 + r.range(8, 248), z = at.z0 + r.range(8, 248); return at.ok(x, z, m) && H(x, z) > 2.3 ? [x, z] : null; };
  for (let i = 0; i < O.stones / 2.5; i++) { // купками по кілька
    const c = spot(1.5), n = r.int(1, 4), keep = r.next(); if (!c || (keep > O.town && at.town(...c))) continue;
    for (let k = 0; k < n; k++) { const x = c[0] + (k ? r.range(-3, 3) : 0), z = c[1] + (k ? r.range(-3, 3) : 0), big = !k && r.chance(O.big), s = big ? r.range(0.65, 1) : r.range(0.18, 0.52), rot = r.range(0, 6.28); if (k && !at.ok(x, z, s + 0.6)) continue; const y = H(x, z); stones.push({ x, y, z, s, rot, k: 1 }); put(x, z, y, s * 0.85, s * ROCK, 'concrete'); }
  }
  const many = ([a, b]) => Math.round(lerp(a, b, wood));
  for (let i = many(O.stumps); i > 0; i--) { const c = spot(1), s = r.range(0.85, 1.35), rot = r.range(0, 6.28); if (!c || at.town(...c)) continue; const y = H(...c); litter.push(['stump', c[0], y, c[1], rot, 0, s]); put(...c, y, 0.3 * s, 0.28 * s); }
  for (const [type, half, count, tall] of [['log', 1.6, many(O.logs), [0.31, 0.27]], ['deadfall', 3.2, many(O.falls), [0.38, 0.22]]]) for (let i = count; i > 0; i--) {
    const c = spot(1.5), s = r.range(0.8, 1.1), rot = r.range(0, 6.28); if (!c || at.town(...c)) continue; const dx = Math.cos(rot), dz = -Math.sin(rot), L = half * s, P = (t) => [c[0] + dx * t, c[1] + dz * t], a = H(...P(-L)), b = H(...P(L)), mid = (a + b) / 2;
    if (Math.abs(H(...c) - mid) > 0.14 || ![-1, -0.5, 0.5, 1].every((k) => at.ok(...P(k * (L + 0.3)), 0.7))) continue; // лежить на рівному схилі, а не висить над ямою
    litter.push([type, c[0], mid, c[1], rot, Math.atan2(b - a, L * 2), s]); const n = Math.ceil(L * 2 / 0.5); for (let k = 0; k <= n; k++) { const t = k / n, h = lerp(...tall, t) * s; put(...P((t * 2 - 1) * L), lerp(a, b, t), 0.2 * s, h); }
    if (type === 'deadfall') { const q = P(-L - 0.1 * s); put(...q, a, 0.5 * s, 0.95 * s); } // вивернуте коріння
  }
  for (let i = 0; i < O.heaps; i++) { // купки мотлоху: і в полі, і між хатами
    const c = spot(1.5), n = r.int(2, 6); if (!c) continue;
    for (let k = 0; k < n; k++) { const x = c[0] + (k ? r.range(-3.2, 3.2) : 0), z = c[1] + (k ? r.range(-3.2, 3.2) : 0), type = r.pick(BAG), rot = r.range(0, 6.28), q = TRASH[type]; if (!at.ok(x, z, 0.7)) continue; const y = H(x, z); litter.push([type, x, y, z, rot, 0, 1]); if (q.h) for (const [d, rad] of q.at) put(x + Math.cos(rot) * d, z - Math.sin(rot) * d, y, rad, q.h, q.mat); }
  }
  for (let i = many(O.boughs); i > 0; i--) { const c = spot(0.8), s = r.range(0.7, 1.3), rot = r.range(0, 6.28); if (c && !at.town(...c)) litter.push(['bough', c[0], H(...c), c[1], rot, 0, s]); }
  return { stones, litter };
}
