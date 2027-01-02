import { strew } from './offroad.js';
import { adopt, placeOrchard, sowWild } from './wild.js';
import './landmarks.js';
import { home } from './village.js';
import { HAVENS, settle } from './haven.js';
import { placeStores } from './boxes.js';
import { LOOT } from './config.js';
import { trod } from './walks.js';
import { cleared } from './perimeter.js';
import { ZONE, ZONE_PLACES, beyond, ZoneTerrain, redness, segDistance, woods, zoneRoads } from './geography.js';
import { ZONE_BLOCKS } from './blocks.js';
import { Colliders } from './physics.js';
import { fbm, hash2, makeRng } from './rng.js';
import { doorCols } from './doors.js';
import { Builder, ROOFS, TEMPLATES, WALLS, fenceBuilding, makeBreakables, wreck } from './worldgen.js';
import { DENS, denOf } from './dens.js';
import './labplan.js';
import { nailUp } from './shelter.js';
import { makePlan } from './zoneplan.js';
import { POCKET, inPocket, isPocket, pocketIndex, pocketOf, pocketOrigin, midOf } from './breachdata.js';
import { buildPocket } from './breachland.js';

/*
 * Велика мапа. Має ті самі поля, що й острів (buildings, trees, breakables…), але в них лежить лише те, що поруч із гравцями:
 * світ поділено на ділянки 256 м, focus() складає ближні й розбирає далекі. Те саме зерно завжди дає ту саму ділянку.
 * Номери крихких речей і місць для луту: номер ділянки × STEP + порядковий.
 */
export const STEP = 16384;
const LISTS = ['buildings', 'trees', 'bushes', 'rocks', 'props', 'wells', 'pumps', 'wires', 'panes', 'ladders', 'folk', 'banks', 'stones', 'litter'];
export const LANDMARK = /^(stack|duga:|cooling|ferris|pylon)/; // видно здалеку, малюються окремо від ділянок

export class ZoneMap {
  constructor(cfg = ZONE) {
    this.cfg = cfg; this.zone = true; this.places = ZONE_PLACES.map((p) => ({ ...p })); this.roads = zoneRoads(); this.terrain = new ZoneTerrain(cfg, this.places, this.roads); this.plan = makePlan(cfg, this.roads, this.terrain); this.terrain.raise(this.places, this.plan.structs); this.terrain.dent(this.plan); this.terrain.dig(this.plan.structs.filter((s) => DENS[s.type]).map((s) => denOf(s, () => this.terrain.height(s.x, s.z, true))));
    this.col = new Colliders(this.terrain); this.soft = new Colliders(this.terrain); this.n = cfg.size / cfg.chunk; this.rows = (cfg.size + (cfg.south ?? 0)) / cfg.chunk; this.chunks = new Map(); this.breakables = {}; this.lootSpots = {}; this.carSpots = []; this.version = 0; this.pocket = 0; for (const k of LISTS) this[k] = [];
    this.bins = new Map(); const bin = (ci) => { if (!this.bins.has(ci)) this.bins.set(ci, { structs: [], fences: [], props: [], wells: [], cars: [], wrecks: [], mines: [], roads: [], pads: [] }); return this.bins.get(ci); };
    for (const k of ['structs', 'fences', 'props', 'wells', 'cars', 'wrecks', 'mines']) for (const o of this.plan[k]) bin(this.index(o.x, o.z))[k].push(o);
    for (const r of this.roads) for (let i = 1; i < r.pts.length; i++) { const [a, b] = [r.pts[i - 1], r.pts[i]], m = r.w + 6, c0 = this.cell(Math.min(a[0], b[0]) - m), c1 = this.cell(Math.max(a[0], b[0]) + m), d0 = this.row(Math.min(a[1], b[1]) - m), d1 = this.row(Math.max(a[1], b[1]) + m); for (let z = d0; z <= d1; z++) for (let x = c0; x <= c1; x++) bin(z * this.n + x).roads.push({ a, b, w: r.w, kind: r.kind, r, i }); }
    for (const p of this.plan.pads) for (let z = this.row(p.z - p.d - 3); z <= this.row(p.z + p.d + 3); z++) for (let x = this.cell(p.x - p.w - 3); x <= this.cell(p.x + p.w + 3); x++) bin(z * this.n + x).pads.push(p);
    // Тінь будівлі, що заходить на сусідні ділянки: там не ростуть дерева
    for (const s of this.plan.structs) if (s.w > 60 || s.d > 60 || s.type === 'outpost') for (let z = this.row(s.z - s.d / 2); z <= this.row(s.z + s.d / 2); z++) for (let x = this.cell(s.x - s.w / 2); x <= this.cell(s.x + s.w / 2); x++) (bin(z * this.n + x).shade ??= []).push(s);
    // Точки появи: околиці сіл і дороги на краю Зони
    this.spawns = []; const r = makeRng(cfg.seed + 5); for (const p of this.places) if (p.kind === 'village') for (let i = 0; i < 4; i++) { const a = r.range(0, 6.28), x = p.x + Math.cos(a) * (p.r + 60), z = p.z + Math.sin(a) * (p.r + 60); if (this.terrain.at(x, z) > 2 && !this.plan.onRoad(x, z, 2, 2) && !this.plan.taken(x, z, 4, 4)) this.spawns.push({ x, z }); }
  }
  cell(v) { return Math.max(0, Math.min(this.n - 1, Math.floor((v + this.cfg.size / 2) / this.cfg.chunk))); }
  /** Рядок ділянок: на південь мапа довша, ніж широка. */
  row(v) { return Math.max(0, Math.min(this.rows - 1, Math.floor((v + this.cfg.size / 2) / this.cfg.chunk))); }
  /** pocket: номер Розлому, світ якого зараз лежить у кишені (breachdata.js). */
  index(x, z) { if (inPocket(x)) return pocketIndex(this.pocket, x, z); return this.row(z) * this.n + this.cell(x); }
  chunkAt(x, z) { return this.chunks.get(this.index(x, z)); }

  /** Складає ділянку, якщо її ще немає. */
  load(ci) {
    let ch = this.chunks.get(ci); if (ch) return ch; ch = this.build(ci); this.chunks.set(ci, ch);
    for (const c of ch.cols) this.col.add(c); for (const c of ch.softs) this.soft.add(c); for (const o of ch.breakables) this.breakables[o.id] = o; ch.lootSpots.forEach((s, i) => { this.lootSpots[ch.base + i] = s; }); this.dirty = true; return ch;
  }
  drop(ci) {
    const ch = this.chunks.get(ci); if (!ch) return; this.chunks.delete(ci); for (const c of ch.cols) this.col.remove(c); for (const c of ch.softs) this.soft.remove(c); for (const o of ch.breakables) delete this.breakables[o.id]; for (let i = 0; i < ch.lootSpots.length; i++) delete this.lootSpots[ch.base + i]; this.dirty = true;
  }
  refresh() { if (!this.dirty) return; this.dirty = false; this.version++; const all = [...this.chunks.values()]; for (const k of LISTS) this[k] = all.flatMap((c) => c[k]); }
  /** Тримає ділянки навколо точок: ближні одразу, далекі по budget за виклик. */
  focus(points, budget = 1, far = 2) {
    const want = [], inner = points.filter((p) => inPocket(p.x)); if (inner.length) { points = points.filter((p) => !inPocket(p.x)); for (const p of inner) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const ci = pocketIndex(this.pocket, midOf(p.x) + i, POCKET.z + j), o = pocketOrigin(ci); if (!this.chunks.has(ci)) want.push([Math.max(Math.abs(o.x - p.x), Math.abs(o.z - p.z)) - 128, ci]); } }
    for (const ci of [...this.chunks.keys()]) if (isPocket(ci) && (!inner.length || pocketOf(ci) !== this.pocket)) this.drop(ci);
    for (const { x, z } of points) { const cx = this.cell(x), cz = this.row(z); for (let j = -far; j <= far; j++) for (let i = -far; i <= far; i++) { const X = cx + i, Z = cz + j; if (X < 0 || Z < 0 || X >= this.n || Z >= this.rows) continue; const ci = Z * this.n + X; if (!this.chunks.has(ci)) { const o = this.origin(ci), d = Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) - 128; want.push([d, ci]); } } }
    want.sort((a, b) => a[0] - b[0]); let n = 0; for (const [d, ci] of want) { if (d > 90 && n >= budget) break; n++; this.load(ci); }
    if (this.chunks.size > points.length * (far * 2 + 1) ** 2) for (const ci of [...this.chunks.keys()]) { if (isPocket(ci)) continue; const o = this.origin(ci); if (points.every((p) => Math.abs(this.cell(p.x) - this.cell(o.x)) > far + 1 || Math.abs(this.row(p.z) - this.row(o.z)) > far + 1)) this.drop(ci); }
    this.refresh(); return want.length - n;
  }
  /** Середина ділянки. */
  origin(ci) { if (isPocket(ci)) return pocketOrigin(ci); const s = this.cfg.chunk; return { x: (ci % this.n + 0.5) * s - this.cfg.size / 2, z: (Math.floor(ci / this.n) + 0.5) * s - this.cfg.size / 2 }; }

  /** 0 поле, 1 асфальт чи бетон, 2 ґрунтівка. */
  wayAt(x, z) { const ch = this.chunkAt(x, z); return ch ? ch.mask[Math.floor(z - ch.z0) * 256 + Math.floor(x - ch.x0)] : 0; }
  isRoad(x, z) { const ch = this.chunkAt(x, z); if (!ch) return false; return !!ch.mask[Math.floor(z - ch.z0) * 256 + Math.floor(x - ch.x0)]; }
  /** Споруда в точці. Підземелля (deep) знаходиться лише для того, хто справді внизу: y треба передавати, інакше йдеться про поверхню. */
  buildingAt(x, z, y) { if (inPocket(x)) { for (const ch of this.chunks.values()) if (ch.pocket) for (const b of ch.rooms) { const I = b.inside; if (x >= I.minX && x < I.maxX && z > I.minZ && z < I.maxZ) return b; } return undefined; }
    const cx = this.cell(x), cz = this.row(z); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const b of this.chunks.get((cz + j) * this.n + cx + i)?.rooms ?? []) { const I = b.inside; if (x >= I.minX && x < I.maxX && z > I.minZ && z < I.maxZ && !(b.deep && !(y < this.terrain.height(x, z) - 1.4))) return b; } return undefined; }

  build(ci) {
    if (isPocket(ci)) return buildPocket(this, ci, ci * STEP, pocketOrigin(ci));
    const O = this.origin(ci), T = this.terrain, bin = this.bins.get(ci) ?? { structs: [], fences: [], props: [], wells: [], cars: [], wrecks: [], mines: [], roads: [], pads: [] }, x0 = O.x - 128, z0 = O.z - 128, rng = makeRng(Math.floor(hash2(ci, 7, this.cfg.seed) * 2 ** 31));
    const ch = { ci, base: ci * STEP, x: O.x, z: O.z, x0, z0, ox: O.x, oz: O.z, terrain: T, buildings: [], trees: [], bushes: [], rocks: [], props: [], wells: [], pumps: [], wires: [], cols: [], softs: [], roads: bin.roads, pads: bin.pads, cars: bin.cars, mines: bin.mines, isRoad: (x, z) => this.isRoad(x, z), zone: true };
    const mask = ch.mask = new Uint8Array(256 * 256);
    for (const { a, b, w, kind } of bin.roads) { if (kind === 'rail') continue; const minX = Math.max(0, Math.floor(Math.min(a[0], b[0]) - w - x0)), maxX = Math.min(255, Math.ceil(Math.max(a[0], b[0]) + w - x0)), minZ = Math.max(0, Math.floor(Math.min(a[1], b[1]) - w - z0)), maxZ = Math.min(255, Math.ceil(Math.max(a[1], b[1]) + w - z0)); for (let j = minZ; j <= maxZ; j++) for (let i = minX; i <= maxX; i++) if (segDistance(x0 + i + 0.5, z0 + j + 0.5, a, b) < w && mask[j * 256 + i] !== 1) mask[j * 256 + i] = kind === 'dirt' ? 2 : 1; }

    for (const p of bin.pads) for (let j = Math.max(0, Math.round(p.z - p.d - z0)); j < Math.min(256, p.z + p.d - z0); j++) mask.fill(1, j * 256 + Math.max(0, Math.min(255, Math.round(p.x - p.w - x0))), j * 256 + Math.max(0, Math.min(256, Math.round(p.x + p.w - x0))));

    // Будівлі
    for (const s of bin.structs) {
      const r = makeRng(Math.floor(hash2(s.x * 3, s.z * 3, 11) * 2 ** 31)), b = new Builder(s.type, s.x, T.height(s.x, s.z, true) - (DENS[s.type]?.sink ?? 0), s.z, s.rot); if (s.opt.kept) b.b.kept = true;
      if (s.type === 'canopy') { gasStation(b, ch); } else if (ZONE_BLOCKS[s.type]) ZONE_BLOCKS[s.type](b, r, s.opt, (x, z) => T.height(...b.rotXZ(x, z)) - b.b.y); else if (s.opt.home) home(b, s.opt.mat ?? r.pick(WALLS), s.opt.roof ?? r.pick(ROOFS), s.opt.home); else TEMPLATES[s.type](b, s.opt.mat ?? r.pick(WALLS), s.opt.roof ?? r.pick(ROOFS));
      for (const p of b.b.props) if (LANDMARK.test(p.type)) p.far = true;
      for (const [px, pz, pr, ph, from = -1] of b.b.posts ?? []) { const [wx, wz] = b.rotXZ(px, pz); ch.cols.push({ cyl: true, x: wx, z: wz, r: pr, minY: b.b.y + from, maxY: b.b.y + ph, mat: 'metal' }); }
      ch.buildings.push(b.b);
    }
    for (const w of bin.wrecks) { const b = new Builder('wreck', w.x, T.height(w.x, w.z), w.z, w.rot); wreck(b); ch.buildings.push(b.b); }
    for (const f of bin.fences) ch.buildings.push(fenceBuilding(T, ...f.a));
    for (const b of ch.buildings) for (const o of b.boxes) if (!o.ghost) ch.cols.push(o);
    for (const w of bin.wells) { if (this.plan.taken(w.x, w.z, 1.5, 1.5, 0) || this.plan.onRoad(w.x, w.z, 1.5, 1.5, 0)) continue; const y = T.height(w.x, w.z), o = { x: w.x, y, z: w.z }; ch.wells.push(o); ch.cols.push(o.col = { cyl: true, x: o.x, z: o.z, r: 0.75, minY: y - 1, maxY: y + 0.9, mat: 'concrete' }); }
    for (const p of bin.props) { const y = T.height(p.x, p.z), o = { type: p.type, x: p.x, y, z: p.z, rot: p.rot }; p.live = o; ch.props.push(o); if (p.r) ch.cols.push(o.col = { cyl: true, x: p.x, z: p.z, r: p.r, minY: y - 1, maxY: y + p.h, mat: ['pole', 'woodpile'].includes(p.type) ? 'wood' : p.type === 'hayroll' ? 'hay' : 'metal', prop: o }); }
    for (const [a, b] of this.plan.wires) if (a.live && ch.props.includes(a.live)) ch.wires.push([a.live, b.live && ch.props.includes(b.live) ? b.live : { x: b.x, y: T.height(b.x, b.z), z: b.z, rot: b.rot }]);

    // Рослини: сітка зі зсувом, густота від шуму
    const shade = [...bin.structs, ...bin.shade ?? []], built = (x, z, m) => bin.pads.some((p) => Math.abs(p.x - x) < p.w && Math.abs(p.z - z) < p.d && hash2(x, z, 5) > 0.12) || shade.some((s) => Math.abs(s.x - x) < s.w / 2 + m && Math.abs(s.z - z) < s.d / 2 + m) || cleared(x, z) || bases.some((p) => Math.abs(x - p.x) < 107 && Math.abs(z - p.z) < 86 && hash2(x, z, 78) > 0.2) || paths.some((h) => trod(h, x, z)), bases = this.places.filter((p) => p.kind === 'base' && Math.hypot(p.x - O.x, p.z - O.z) < 330), paths = HAVENS.filter((h) => h.walks && Math.abs(h.x - O.x) < 128 + h.r && Math.abs(h.z - O.z) < 128 + h.r), town = this.places.filter((p) => Math.hypot(p.x - O.x, p.z - O.z) < p.r + 190), roadNear = (x, z, m) => bin.roads.some((r) => segDistance(x, z, r.a, r.b) < r.w + m);
    const inTown = (x, z) => town.some((p) => !['redforest', 'cabin'].includes(p.kind) && (p.flat ? Math.abs(x - p.x) < p.flat[0] && Math.abs(z - p.z) < p.flat[1] : Math.hypot(x - p.x, z - p.z) < p.r)), plant = (list, o) => { list.push(o); return o; };
    const G = 48, cell = 256 / G; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = x0 + (i + rng.next()) * cell, z = z0 + (j + rng.next()) * cell, roll = rng.next(), kind = rng.next(), size = rng.range(0.8, 1.45), rot = rng.range(0, 6.28), y = T.height(x, z); if (y < 1.9) continue;
      const t = inTown(x, z), wood = t ? 0 : woods(x, z), d = t ? 0.122 : wood * 0.86 + 0.009, young = wood > 0.25 && hash2(x, z, 6) < 0.3, s = young ? size * 0.42 : size; // молодняк: дрібні деревця між великими
      if (roll > d) { if (kind < 0.034 + wood * 0.75 && !built(x, z, 1) && !roadNear(x, z, 0.6)) ch.bushes.push({ x, y, z, s, rot }); else if (kind > 0.996 && !t && !built(x, z, 2) && !roadNear(x, z, 2)) { const o = plant(ch.rocks, { x, y, z, s: s * 0.7, rot }); if (o.s > 0.8) ch.cols.push(o.col = { cyl: true, x, z, r: o.s * 0.85, minY: y - 1, maxY: y + o.s * 0.75, mat: 'concrete' }); } continue; }
      if (built(x, z, 2.2) || roadNear(x, z, t ? 1.2 : 2.6)) continue;
      const red = redness(x, z), type = red > 0.5 ? (kind < 0.85 ? 'red' : 'pine') : t ? (kind < 0.75 ? 'birch' : 'pine') : fbm(x / 260, z / 260, this.cfg.seed + 77, 2) > 0.56 ? (kind < 0.85 ? 'birch' : 'pine') : kind < 0.9 ? 'pine' : 'birch', o = plant(ch.trees, { type, x, y, z, s, rot });
      ch.cols.push(o.col = { cyl: true, x, z, r: 0.26 * s, minY: y - 1, maxY: y + 7 * s, mat: 'wood', tree: true });
      if (wood > 0.25 && hash2(x, z, 7) < wood * 0.3) { const bx = x + Math.sin(rot) * 1.9, bz = z + Math.cos(rot) * 1.9; if (!built(bx, bz, 1) && !roadNear(bx, bz, 0.6)) ch.bushes.push({ x: bx, y: T.height(bx, bz), z: bz, s: size * 0.85, rot }); } // підлісок
    }
    // Ще кущі, всюди: у полях, на узліссях і вздовж доріг. Окремий випадок і кінець списку, щоб номери решти речей лишилися ті самі
    const rb = makeRng(Math.floor(hash2(ci, 19, this.cfg.seed) * 2 ** 31)); for (let i = 0; i < 110; i++) { const x = x0 + rb.range(0, 256), z = z0 + rb.range(0, 256), s = rb.range(0.7, 1.4), rot = rb.range(0, 6.28), keep = rb.next(), y = T.height(x, z); if (y < 1.9 || keep > (inTown(x, z) ? 0.3 : 0.85) || built(x, z, 1.4) || roadNear(x, z, 0.7) || ch.trees.some((t) => Math.abs(t.x - x) < 0.8 && Math.abs(t.z - z) < 0.8)) continue; ch.bushes.push({ x, y, z, s, rot }); }
    placeStores(ch, (x, z, r) => ch.cols.filter((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : c.minX < x + r && c.maxX > x - r && c.minZ < z + r && c.maxZ > z - r)), (c) => ch.cols.push(c));
    const here = { ...ch, isRoad: (x, z) => { const i = Math.floor(x - x0), j = Math.floor(z - z0); return i < 0 || j < 0 || i > 255 || j > 255 || !!mask[j * 256 + i]; } }; // ділянка ще не в мапі, тож дороги беремо з її власної маски, а чужу землю не чіпаємо
    placeOrchard(here, (x, z, r) => ch.cols.filter((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : c.minX < x + r && c.maxX > x - r && c.minZ < z + r && c.maxZ > z - r)), (c) => ch.cols.push(c));
    ch.breakables = makeBreakables(ch, (c) => ch.softs.push(c), ch.base); ch.cols.push(...nailUp(ch.buildings), ...doorCols(ch.breakables)); sowWild(here); adopt(ch.breakables, ch.trees, ch.bushes, ch.base); ch.panes = ch.breakables.filter((o) => o.flat); ch.rooms = ch.buildings.filter((b) => b.inside); ch.ladders = ch.buildings.flatMap((b) => b.ladders);
    ch.lootSpots = []; for (const b of ch.buildings) for (const l of b.loot) ch.lootSpots.push({ ...l, chance: LOOT.zoneChance }); ch.spots = ch.rooms.flatMap((b) => b.spots ?? []);
    const P = town.find((p) => Math.hypot(p.x - O.x, p.z - O.z) < p.r + 40); ch.danger = P ? { city: 7, npp: 8, town: 4, village: 4, military: 8, rail: 5, dump: 6, checkpoint: 4, farm: 3, duga: 5, towers: 4, redforest: 1, cabin: 1, base: 0, camp: 2, factory: 6, lab: 7, army: 8 }[P.kind] ?? 1 : bin.roads.length ? 1.2 : 0.4; ch.place = P?.kind ?? null; ch.out = beyond(O.x, O.z, 100); if (ch.out) ch.danger = 0;
    const reach = HAVENS.filter((h) => Math.abs(h.x - O.x) < 128 + h.r && Math.abs(h.z - O.z) < 128 + h.r), mine = (x, z) => x >= x0 && x < x0 + 256 && z >= z0 && z < z0 + 256, room = (x, z) => Math.abs(x - O.x) < 125 && Math.abs(z - O.z) < 125, lane = (x, z) => bin.roads.some((r) => segDistance(x, z, r.a, r.b) < r.w / 2 + 1); ch.folk = []; ch.banks = [];
    if (reach.length) Object.assign(ch, settle({ buildings: ch.buildings, terrain: T, isRoad: here.isRoad, mine, room, lane, near: (x, z, r) => ch.cols.filter((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : c.minX < x + r && c.maxX > x - r && c.minZ < z + r && c.maxZ > z - r)), add: (c) => ch.cols.push(c), prop: (o) => ch.props.push(o) }, reach)); // останнє: номери вже роздано
    // Бездоріжжя: каміння, пеньки й повалені дерева. Номерів не мають, тож стають після всього
    const taken = new Colliders(T); for (const c of ch.cols) taken.add(c); const parked = [...bin.cars, ...bin.wrecks, ...bin.mines];
    Object.assign(ch, strew({ x0, z0, ci, seed: this.cfg.seed, woods, town: inTown, height: (x, z) => T.height(x, z), add: (c) => { ch.cols.push(c); taken.add(c); }, ok: (x, z, m) => !built(x, z, m + 1.5) && !roadNear(x, z, m + 0.6) && !taken.near(x, z, m).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + m : c.minX < x + m && c.maxX > x - m && c.minZ < z + m && c.maxZ > z - m)) && !parked.some((o) => Math.hypot(o.x - x, o.z - z) < 5 + m) && !reach.some((h) => Math.hypot(h.x - x, h.z - z) < h.r) && !(T.dens.size && T.denAt(x, z)) }));
    return ch;
  }
}
function gasStation(b, ch) {
  b.box(0, 4.2, 0, 7, 0.45, 9, 'trim'); b.box(0, 4.14, 0, 6.6, 0.07, 8.6, 'metal'); b.box(0, -0.5, 0, 1.3, 0.66, 6.4, 'concrete'); for (const z of [-2.6, 2.6]) b.box(0, 0, z, 0.24, 4.2, 0.24, 'trim');
  for (const z of [-1.2, 1.2]) { b.prop('pump', 0, z, 0, [0.6, 1.5, 0.9], 0.16); const [x, zz] = b.rotXZ(0, z); ch.pumps.push({ x, y: b.b.y, z: zz, prop: b.b.props.at(-1) }); }
}
export const generateZone = () => new ZoneMap();
