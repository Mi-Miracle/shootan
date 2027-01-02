import { clamp, fbm, lerp, noise2, smoothstep } from './rng.js';

/*
 * Рельєф Зони: наскільки земля вища чи нижча за давню пласку основу (ZoneTerrain.old у geography.js).
 * План споруд складено на пласкій землі, тож тут лише «підйом», і поруч із кожною спорудою він сталий: двері, ґанки й підвали лишаються такими, як були.
 *   base: широкі пагорби. Їх тримаються дороги й колія, до річок вони сходять нанівець, а місця з ZONE_PLACES стоять на рівних уступах;
 *   hills: крутіші горби й яри поза дорогами та поселеннями.
 * Усе залежить лише від зерна й місця, без випадку: сервер і гравець мають ту саму землю.
 */
export const RELIEF = {
  high: 40, /* висота широких пагорбів, м */ roll: 48, /* хвилі землі, якими йдуть і дороги */ knoll: [28, 68], /* розмах горбів: у спокійних і в горбистих краях */ gully: 13, /* глибина ярів */
  bank: 60, /* рівний берег річки, м */ vale: [380, 1100], /* ширина долини великої річки: де урвище, де пологий схил */ creek: [160, 420], /* те саме для малої */
  place: 620, small: 340, /* на скількох метрах схил сходить до уступу селища й до хутора */ rail: 420,
  grade: 0.085, /* найкрутіший підйом дороги */ track: 0.022, /* і колії */ step: 0.045, /* найбільша різниця рівнів сусідніх місць на метр між ними */
  cut: 0.36, /* крутість укосу біля дороги */
  road: 72, /* на скількох метрах від узбіччя горби набирають повної висоти */ pad: 4, skirt: 11, /* рівна земля довкола споруди і схил до неї */
};
const CELL = 256, R = RELIEF, ZERO = /^(Прип'ять|ЧАЕС|Станція Янів|Градирні|Стара заводь.*)$/; // заплава: тут і колектор, і заводь на рівні води
const box = (c, x, z) => Math.hypot(Math.max(0, Math.abs(x - c.x) - c.w), Math.max(0, Math.abs(z - c.z) - c.d));
const along = (px, pz, a, b) => clamp(((px - a[0]) * (b[0] - a[0]) + (pz - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1), 0, 1);
const gap = (px, pz, a, b, t) => Math.hypot(px - a[0] - (b[0] - a[0]) * t, pz - a[1] - (b[1] - a[1]) * t);

/** Відрізок із готовими числами: ці цикли проходять кожну точку землі. */
const seg = (o) => { o.ax = o.a[0]; o.az = o.a[1]; o.dx = o.b[0] - o.ax; o.dz = o.b[1] - o.az; o.k = 1 / (o.dx * o.dx + o.dz * o.dz || 1); o.m2 = o.m * o.m; o.t = 0; return o; };
/** Квадрат відстані до відрізка; o.t: де саме на ньому найближча точка. */
const far2 = (o, x, z) => { const X = x - o.ax, Z = z - o.az; let t = (X * o.dx + Z * o.dz) * o.k; t = t < 0 ? 0 : t > 1 ? 1 : t; o.t = t; const u = X - o.dx * t, v = Z - o.dz * t; return u * u + v * v; };
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Розтягує надто крутий підйом на довший шлях: links [точка, точка, довжина], точки з fix не рухаються. */
const ease = (links, grade, turns) => { for (let n = 0; n < turns; n++) { let done = true; for (const [a, b, l] of links) { const D = b.y - a.y, over = Math.abs(D) - Math.max(l, 0.5) * grade; if (over < 0.02 || (a.fix && b.fix)) continue; done = false; const s = Math.sign(D) * over; if (a.fix) b.y -= s; else if (b.fix) a.y += s; else { a.y += s / 2; b.y -= s / 2; } } if (done) return n; links.reverse(); } return turns; };

export class Relief {
  constructor({ seed, half, places, roads, rivers, pond, decks, structs }) {
    this.seed = seed; this.half = half; this.pond = pond; this.wet = 1; this.fixed = []; this.rail = []; this.segs = []; this.pads = [];
    this.water = this.bins(rivers.flatMap((r) => r.line.slice(1).map((b, i) => { const a = r.line[i], big = r.w > 50; return { a, b, w: r.w, vale: big ? R.vale : R.creek, m: r.w + R.bank + (big ? R.vale : R.creek)[1] }; })), (o) => o);
    // Уступи під місцями: рівень кожного це середня висота пагорбів довкола. Село лежить на пологому схилі
    const mean = (x, z, r) => { let s = 0; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) s += this.swell(x + i * r, z + j * r); return s / 5; };
    const ledge = (p) => {
      const [w, d] = p.flat ?? [p.r, p.r], small = ['farm', 'checkpoint', 'base'].includes(p.kind);
      this.fixed.push({ name: p.name, x: p.x, z: p.z, w: w + 20, d: d + 20, m: small ? R.small : R.place, y: ZERO.test(p.name) ? 0 : Math.round(mean(p.x, p.z, w * 0.8)), lean: p.kind === 'village' ? 0.35 : 0 });
    }, flat = places.filter((p) => !['redforest', 'cabin'].includes(p.kind)); for (const p of flat) if (!p.late) ledge(p);
    const by = (n) => this.fixed.find((f) => f.name === n), site = by('РЛС «Дуга»'), base = by('Чорнобиль-2'); if (site && base) base.y = site.y = Math.max(base.y, site.y, 30); const town = by('Чорнобиль'); if (town) town.y = clamp(town.y, 9, 14); // «Дуга» на найвищому пагорбі краю, Чорнобиль на високому березі
    for (const b of decks) this.fixed.push({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, w: (b.x1 - b.x0) / 2 + 70, d: (b.z1 - b.z0) / 2 + 70, m: R.small, y: 0, lean: 0 });
    for (const s of structs) if (s.type === 'sunken' && Math.max(...[...this.near(this.water, s.x, s.z)].map((o) => o.w), 0) < 1) this.fixed.push({ x: s.x, z: s.z, w: 40, d: 40, m: R.small, y: 0, lean: 0 }); // озеро зі скарбом лишається озером
    // Сусідні місця не можуть стояти на різних поверхах: між ними ще прокласти дорогу
    const F = this.fixed, tied = F.map((f) => !f.name || ZERO.test(f.name)); for (let n = 0; n < 60; n++) for (let i = 0; i < F.length; i++) for (let j = 0; j < i; j++) { const a = F[i], b = F[j]; if (tied[i] && tied[j]) continue; const D = Math.hypot(Math.max(0, Math.abs(a.x - b.x) - a.w - b.w), Math.max(0, Math.abs(a.z - b.z) - a.d - b.d)); if (D > 1400) continue; const over = Math.abs(a.y - b.y) - D * R.step - 0.5; if (over <= 0) continue; const [up, low, u, l] = a.y > b.y ? [a, b, tied[i], tied[j]] : [b, a, tied[j], tied[i]]; if (!u) up.y -= l ? over : over / 2; if (!l) low.y += u ? over : over / 2; }
    for (const p of flat) if (p.late) ledge(p); // бази за периметром: далі за 340 м від старої мапи, тож її рельєф не міняється
    this.fixed = this.bins(this.fixed, (c) => ({ a: [c.x - c.w, c.z - c.d], b: [c.x + c.w, c.z + c.d], m: c.m }));
    // Колія: потяг не лізе вгору крутіше за кілька відсотків, тож її профіль дуже згладжено
    const track = roads.find((r) => r.kind === 'rail' && !r.street), key = ([x, z]) => `${Math.round(x)}|${Math.round(z)}`, pinned = ([x, z]) => this.near(this.fixed, x, z).some((c) => box(c, x, z) <= 0), line = (o) => o;
    if (track) {
      const raw = track.pts.map((p) => this.base(...p)), rise = raw.map((y, i) => { if (pinned(track.pts[i])) return y; let s = 0, n = 0; for (let k = -34; k <= 34; k++) { const j = clamp(i + k, 0, raw.length - 1), w = 1 + Math.cos(k / 35 * Math.PI); s += raw[j] * w; n += w; } return s / n; });
      const pts = track.pts.map((p, i) => ({ y: rise[i], fix: pinned(p) })); ease(pts.slice(1).map((b, i) => [pts[i], b, dist(track.pts[i], track.pts[i + 1])]), R.track, 4000); this.rail = this.bins(track.pts.slice(1).map((b, i) => ({ a: track.pts[i], b, y0: pts[i].y, y1: pts[i + 1].y, m: R.rail })), line);
    }
    // Дороги тримаються пагорбів, але надто круті підйоми зрізано: там виїмка або насип
    const nodes = new Map(), node = (p) => { const k = key(p); if (!nodes.has(k)) nodes.set(k, { y: this.base(...p), fix: pinned(p) || this.near(this.rail, ...p).some((o) => gap(...p, o.a, o.b, along(...p, o.a, o.b)) < 16) }); return nodes.get(k); }, links = [], fresh = [];
    for (const r of roads) { const l = r.pts.map(node); if (r !== track) for (let i = 1; i < l.length; i++) (r.late ? fresh : links).push([l[i - 1], l[i], dist(r.pts[i - 1], r.pts[i])]); r.nodes = l; } ease(links, R.grade, 500); for (const [a, b] of links) a.fix = b.fix = true; ease(fresh, R.grade, 500); // нові дороги пристають до старих, а не навпаки
    this.segs = this.bins(roads.flatMap((r) => { const l = r.nodes; delete r.nodes; return r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, w: r.w, y0: l[i].y, y1: l[i + 1].y, m: r.w + (r.street ? 44 : 110) })); }), line);
    this.pads = this.bins(structs.filter((s) => !s.opt?.yard && !['bridge', 'sunken', 'tunnel', 'greatwall', 'slabgate'].includes(s.type)).map((s) => ({ x: s.x, z: s.z, w: Math.max(3, s.w / 2), d: Math.max(3, s.d / 2) })), (c) => ({ a: [c.x - c.w, c.z - c.d], b: [c.x + c.w, c.z + c.d], m: R.pad + R.skirt })); 
  }
  /** Розкладає речі за клітинками 256 м, до яких вони дотягуються (m метрів за свій прямокутник). */
  bins(list, rect) {
    const out = new Map(), c = (v) => Math.floor(v / CELL); for (const o of list) { const { a, b, m } = rect(o); if (o.a) seg(o); for (let j = c(Math.min(a[1], b[1]) - m); j <= c(Math.max(a[1], b[1]) + m); j++) for (let i = c(Math.min(a[0], b[0]) - m); i <= c(Math.max(a[0], b[0]) + m); i++) { const k = j * 4096 + i; if (!out.has(k)) out.set(k, []); out.get(k).push(o); } } return out;
  }
  near(bins, x, z) { return bins instanceof Map ? bins.get(Math.floor(z / CELL) * 4096 + Math.floor(x / CELL)) ?? [] : []; }
  /** Широкі пагорби без людських правок: у долинах річок вирівнюються. */
  swell(x, z) {
    const s = this.seed, up = smoothstep(0.2, 0.84, fbm(x / 1450, z / 1450, s + 71, 2)); let v = 1;
    for (const o of this.near(this.water, x, z)) { const q = far2(o, x, z); if (q > o.m2) continue; const d = Math.sqrt(q) - o.w - R.bank; if (d < o.vale[1]) v = Math.min(v, smoothstep(0, lerp(...o.vale, smoothstep(0.25, 0.75, noise2(x / 900, z / 900, s + 77))), d)); }
    const P = this.pond, d = gap(x, z, P.a, P.b, along(x, z, P.a, P.b)) - P.w - R.bank; if (d < 700) v = Math.min(v, smoothstep(0, 700, d));
    return v * Math.max(3, 3 + up * R.high + (fbm(x / 560, z / 560, s + 73, 2) - 0.38) * R.roll);
  }
  /** Поверхня, якої тримаються дороги: пагорби, уступи місць і насип колії. */
  base(x, z) {
    let y = this.swell(x, z), s = y, n = 1; const lake = smoothstep(0.6, 0.82, noise2(x / 330, z / 330, this.seed + 31)) * (1 - smoothstep(7, 14, y)); s = y *= 1 - lake; // озера в низинах лишаються на рівні води
    for (const c of this.near(this.fixed, x, z)) { const d = box(c, x, z) / c.m; if (d >= 1) continue; const h = lerp(c.y, y, c.lean); if (d <= 0) return h; const w = ((1 - d) / d) ** 2; s += h * w; n += w; }
    let best = Infinity, h = 0; for (const o of this.near(this.rail, x, z)) { const q = far2(o, x, z); if (q < best) { best = q; h = lerp(o.y0, o.y1, o.t); } }
    const d = Math.max(0, Math.sqrt(best) - 12) / R.rail; if (d < 1) { if (d <= 0) return h; const w = ((1 - d) / d) ** 2; s += h * w; n += w; } return s / n;
  }
  /** Горби й яри поверх широких пагорбів. */
  hills(x, z, base) {
    const s = this.seed, wild = smoothstep(0.3, 0.7, noise2(x / 880, z / 880, s + 83)), k = smoothstep(1, 13, base); let h = (fbm(x / 270, z / 270, s + 87, 3) - 0.44) * lerp(...R.knoll, wild) * k;
    const cut = smoothstep(9, 20, base) * smoothstep(0.55, 0.72, noise2(x / 900, z / 900, s + 91)); if (cut > 0) h -= R.gully * cut * (1 - smoothstep(0, 0.06, Math.abs(fbm(x / 700, z / 700, s + 97, 2) - 0.5))); return h;
  }
  /** Підйом без споруд: з пагорбами, горбами й рівним полотном доріг. bare: без доріг (для грубої сітки далекої землі). */
  open(x, z, bare = false) {
    const base = this.base(x, z); this.wet = 1 - smoothstep(4, 9, base); let calm = 1; for (const c of this.near(this.fixed, x, z)) { if (c.y === 0 && !c.name) continue; const d = box(c, x, z); if (d < 170) calm = Math.min(calm, smoothstep(0, 170, d)); }
    this.edge = Infinity; let s = 0, n = 0; if (!bare) for (const o of this.near(this.segs, x, z)) { const q = far2(o, x, z); if (q > o.m2) continue; const d = Math.sqrt(q) - o.w; if (d < this.edge) this.edge = d; const w = 1 / ((q + 0.4) * (q + 0.4)); s += (o.y0 + (o.y1 - o.y0) * o.t) * w; n += w; }
    let h = base; if (calm > 0) h += this.hills(x, z, base) * calm * smoothstep(8, R.road, this.edge); if (n && this.edge < 38) h = lerp(s / n, h, smoothstep(9, 38, this.edge));
    if (n && this.edge < 105) { const y = s / n, lim = Math.max(0, this.edge - 9) * R.cut + Math.max(0, this.edge - 70) * 1.2; h = clamp(h, y - lim, y + lim); } return h; // укіс виїмки й насипу такий, що на нього можна вийти
  }
  /** Наскільки піднято землю в точці. */
  at(x, z) {
    let h = this.open(x, z), s = h, n = 1; const l = this.near(this.pads, x, z); if (!l.length) return h; const edge = this.edge, wet = this.wet;
    for (const c of l) { const d = box(c, x, z); if (d >= R.pad + R.skirt) continue; const t = Math.max(0, d - R.pad) / R.skirt, w = d <= 0 ? 1e9 : t <= 0 ? 1e6 * (1.001 - d / R.pad) : ((1 - t) / t) ** 2; s += (c.y ??= this.open(c.x, c.z)) * w; n += w; }
    this.wet = wet; return n === 1 ? h : lerp(h, s / n, smoothstep(-0.5, 5, edge)); // біля самої дороги головна дорога
  }
}
