import { HOUSES, POCKET, kindAt, midOf, pocketHeight, pocketProps, pocketTrees } from './breachdata.js';
import { EPOCHS, ROOTHOUSES, rootProps, rootTrees } from './rootdata.js';
import { placeStores } from './boxes.js';
import { LOOT } from './config.js';
import { doorCols } from './doors.js';
import { Builder, TEMPLATES, makeBreakables } from './worldgen.js';

/** Складає ділянку світу Розлому: ті самі поля, що й у ділянки Зони. Залежить лише від breachdata.js, номер Розлому міняє самі номери речей. */
export function buildPocket(map, ci, base, { x: ox, z: oz }) {
  const root = kindAt(ox) === 'root', mid = midOf(ox), T = map.terrain, x0 = ox - 128, z0 = oz - 128, mine = (o) => { const x = mid + o.x, z = POCKET.z + o.z; return x >= x0 && x < x0 + 256 && z >= z0 && z < z0 + 256; };
  const ch = { ci, base, x: ox, z: oz, x0, z0, ox, oz, terrain: T, buildings: [], trees: [], bushes: [], rocks: [], props: [], wells: [], pumps: [], wires: [], cols: [], softs: [], roads: [], pads: [], cars: [], mines: [], stones: [], litter: [], isRoad: () => false, zone: true, pocket: true, mask: new Uint8Array(256 * 256) };
  for (const s of root ? ROOTHOUSES : HOUSES) if (mine(s)) { const x = mid + s.x, z = POCKET.z + s.z, b = new Builder(s.type, x, pocketHeight(x, z), z, s.rot); TEMPLATES[s.type](b, s.mat, s.roof); ch.buildings.push(b.b); }
  for (const b of ch.buildings) for (const o of b.boxes) if (!o.ghost) ch.cols.push(o);
  if (!root && mine({ x: 0, z: 0 })) { const x = mid, z = POCKET.z, y = T.height(x, z), o = { x, y, z }; ch.wells.push(o); ch.cols.push(o.col = { cyl: true, x, z, r: 0.75, minY: y - 1, maxY: y + 0.9, mat: 'concrete' }); }
  for (const p of root ? rootProps() : pocketProps()) if (mine(p)) {
    const x = mid + p.x, z = POCKET.z + p.z, y = T.height(x, z) + (p.dy ?? 0); ch.props.push({ type: p.type, x, y, z, rot: p.rot });
    if (p.box) ch.cols.push({ minX: x - p.box[0], maxX: x + p.box[0], minZ: z - p.box[1], maxZ: z + p.box[1], minY: y - 1, maxY: y + p.h, mat: root ? 'concrete' : 'glass' }); else if (p.r) ch.cols.push({ cyl: true, x, z, r: p.r, minY: y - 2, maxY: y + p.h, mat: 'concrete' });
  }
  for (const t of root ? rootTrees() : pocketTrees()) if (mine(t)) { const x = mid + t.x, z = POCKET.z + t.z, y = T.height(x, z), o = { type: t.type, x, y, z, s: t.s, rot: t.rot }; ch.trees.push(o); ch.cols.push(o.col = { cyl: true, x, z, r: 0.26 * t.s, minY: y - 1, maxY: y + 7 * t.s, mat: 'wood', tree: true }); }
  placeStores(ch, (x, z, r) => ch.cols.filter((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : c.minX < x + r && c.maxX > x - r && c.minZ < z + r && c.maxZ > z - r)), (c) => ch.cols.push(c));
  ch.breakables = makeBreakables(ch, (c) => ch.softs.push(c), base); ch.cols.push(...doorCols(ch.breakables)); ch.panes = ch.breakables.filter((o) => o.flat); ch.rooms = ch.buildings.filter((b) => b.inside); ch.ladders = [];
  ch.lootSpots = ch.buildings.flatMap((b) => b.loot.map((l) => ({ ...l, chance: LOOT.zoneChance }))); ch.spots = []; ch.danger = 0; ch.place = 'rift'; ch.memos = root ? EPOCHS.map((e, i) => ({ i, x: mid + e.x, z: POCKET.z + e.z })).filter((o) => mine({ x: o.x - mid, z: o.z })) : []; ch.out = false; ch.folk = []; ch.banks = [];
  return ch;
}
