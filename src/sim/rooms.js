import { crate, shelf } from './worldgen.js';

/*
 * Обстава кімнат: що стоїть цілим, що вже побите чи перекинуте. Кімната задається прямокутником {x0, z0, x1, z1}
 * у координатах будівлі, підлога на y = 0.1. put() ставить річ під стіну, якщо там вільно від дверей і інших меблів.
 */
/* Габарити речей: [ширина, висота, глибина] і висота, на якій лежить лут (0: не лежить) */
export const SIZE = {
  bed: [1, 0.5, 2], cot: [0.8, 0.5, 1.7], medbed: [0.9, 0.6, 2], crib: [0.66, 0.6, 1.25], wardrobe: [1.2, 2, 0.6], sideboard: [2.2, 2, 0.5, 0.92], shelf: [1.6, 1.95, 0.45], sofa: [1.9, 0.75, 0.85], armchair: [0.8, 0.8, 0.8], table: [1.3, 0.79, 0.8, 0.9], desk: [1.2, 0.76, 0.6, 0.87],
  stove: [0.6, 0.86, 0.6], fridge: [0.62, 1.6, 0.62], kitchen: [1.6, 0.88, 0.6, 0.99], sink: [0.6, 0.85, 0.5], bath: [1.6, 0.6, 0.72], toilet: [0.4, 0.8, 0.66], washer: [0.55, 0.8, 0.55], tv: [1.1, 0.95, 0.45], piano: [1.45, 1.25, 0.62], locker: [1.2, 1.9, 0.5], safe: [0.6, 1.1, 0.55, 1.2], cabinet: [0.9, 1.7, 0.42], chair: [0.44, 0.9, 0.44], gurney: [0.7, 0.85, 1.9, 0.95], console: [2, 1.1, 0.8], workbench: [1.9, 0.82, 0.7],
};
const SOFT = new Set(['chair']); // крізь них можна протиснутися, перешкоду дає сама річ

export class Room {
  constructor(b, rng, x0, z0, x1, z1, { doors = [], wear = 0.45, table: loot = 'home' } = {}) {
    Object.assign(this, { b, rng, x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), wear, loot }); this.used = doors.map(([x, z, r = 0.75]) => [x - r, z - r, x + r, z + r]);
  }
  free(x, z, w, d, m = 0.04) { return x - w / 2 >= this.x0 - 0.01 && x + w / 2 <= this.x1 + 0.01 && z - d / 2 >= this.z0 - 0.01 && z + d / 2 <= this.z1 + 0.01 && !this.used.some(([a, c, e, f]) => x + w / 2 + m > a && x - w / 2 - m < e && z + d / 2 + m > c && z - d / 2 - m < f); }
  /** Ставить річ типу type; side: стіна n, s, w, e (спиною до неї) або null: посеред кімнати; at: 0..1 уздовж стіни. */
  put(type, side = null, at = null, { state = null, loot = 0.6 } = {}) {
    const [w, h, d, top = 0] = SIZE[type], r = this.rng, q = { n: 0, w: 1, s: 2, e: 3 }[side] ?? r.int(0, 3), W = q % 2 ? d : w, D = q % 2 ? w : d;
    for (let i = 0; i < 9; i++) {
      const t = i || at === null ? r.next() : at, lx = this.x0 + W / 2 + (this.x1 - this.x0 - W) * t, lz = this.z0 + D / 2 + (this.z1 - this.z0 - D) * t, x = side === 'w' ? this.x0 + W / 2 : side === 'e' ? this.x1 - W / 2 : side ? lx : this.x0 + W / 2 + (this.x1 - this.x0 - W) * (0.25 + 0.5 * t), z = side === 'n' ? this.z0 + D / 2 : side === 's' ? this.z1 - D / 2 : side ? lz : this.z0 + D / 2 + (this.z1 - this.z0 - D) * (0.25 + 0.5 * r.next());
      if (!this.free(x, z, W, D)) continue; this.used.push([x - W / 2, z - D / 2, x + W / 2, z + D / 2]);
      const s = state ?? (r.next() > this.wear ? 'whole' : 'ruin'), hit = SOFT.has(type) ? null : [w, s === 'ruin' ? h * 0.7 : h, d];
      if (s === 'whole' && type === 'shelf') shelf(this.b, x, z, q % 2 ? 'z' : 'x', this.loot);
      else { this.b.prop(s === 'whole' ? type : `${s}:${type}:${r.int(0, 1)}`, x, z, q, hit); if (r.chance(loot)) { if (top && s === 'whole') this.b.loot(this.loot, x, top, z); else if (/bed|cot/.test(type) && s === 'whole') this.b.loot(this.loot, x, 0.62, z); } }
      return { x, z, q };
    }
    return null;
  }
  /** Стіл зі стільцями: стоять, відсунуті або перекинуті. */
  dine(side = null, n = 3) {
    const t = this.put('table', side); if (!t) return; for (let i = 0; i < n; i++) { const a = this.rng.next() * 6.28, x = t.x + Math.cos(a) * 1.05, z = t.z + Math.sin(a) * 0.95; if (this.free(x, z, 0.44, 0.44, -0.15)) this.seat(x, z); }
  }
  seat(x, z, q = this.rng.int(0, 3)) { const r = this.rng.next(); this.b.prop(r > this.wear ? 'chair' : r > this.wear * 0.4 ? `fallen:chair:${this.rng.int(0, 1)}` : 'ruin:chair:0', x, z, q); }
  /** Те, що валяється на підлозі. */
  mess(n = 2, list = ['papers', 'rubble', 'debris', 'bottles', 'papers', 'boards']) { if (this.wear < 0) return; /* тут живуть: ні сміття, ні битого */ for (let i = 0; i < n; i++) { const x = this.x0 + 0.5 + this.rng.next() * (this.x1 - this.x0 - 1), z = this.z0 + 0.5 + this.rng.next() * (this.z1 - this.z0 - 1); this.b.prop(this.rng.pick(list), x, z, this.rng.int(0, 3)); } }
  floorLoot(p = 0.5) { if (this.rng.chance(p)) for (let i = 0; i < 6; i++) { const x = this.x0 + 0.4 + this.rng.next() * (this.x1 - this.x0 - 0.8), z = this.z0 + 0.4 + this.rng.next() * (this.z1 - this.z0 - 0.8); if (this.free(x, z, 0.4, 0.4)) { this.b.loot(this.loot, x, 0.12, z); return; } } }
  /** На стіні: килим, картина, дошка, плакат. */
  wall(type, side, at = 0.5, y = 1.3) { const q = { n: 0, w: 1, s: 2, e: 3 }[side]; this.b.prop(type, side === 'w' ? this.x0 : side === 'e' ? this.x1 : this.x0 + (this.x1 - this.x0) * at, side === 'n' ? this.z0 : side === 's' ? this.z1 : this.z0 + (this.z1 - this.z0) * at, q, null, y); }
  floor(mat) { this.b.box((this.x0 + this.x1) / 2, 0.1, (this.z0 + this.z1) / 2, this.x1 - this.x0, 0.012, this.z1 - this.z0, mat, true).inner = true; }
}

/* Кожна функція обставляє кімнату. o: сторона з вікном (win) та вільні стіни */
export const FURNISH = {
  living(r, walls) { const [a, c] = walls; r.floor('floor'); r.put('sideboard', a); r.put('sofa', c); if (r.rng.chance(0.6)) r.put('tv', a); if (r.rng.chance(0.5)) r.put('armchair', c); if (r.rng.chance(0.18)) r.put('piano', c); if (r.rng.chance(0.7)) r.b.prop('rug', (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, r.rng.int(0, 1)); if (r.rng.chance(0.6)) r.wall('carpet', c, 0.45, 1.55); r.dine(null, 2); r.mess(2); r.floorLoot(0.4); },
  bedroom(r, walls) { const [a, c] = walls; r.floor('floor'); r.put('bed', a); if (r.rng.chance(0.5)) r.put('bed', c); r.put('wardrobe', c); if (r.rng.chance(0.5)) r.put('desk', c); if (r.rng.chance(0.4)) r.wall('picture', a, 0.4, 1.65); r.mess(2); r.floorLoot(0.4); },
  nursery(r, walls) { const [a, c] = walls; r.floor('floor'); r.put(r.rng.chance(0.4) ? 'crib' : 'bed', a); r.put('shelf', c); if (r.rng.chance(0.6)) r.put('desk', c); r.mess(3, ['toys', 'toys', 'papers', 'rubble']); r.floorLoot(0.3); },
  kitchen(r, walls) { const [a, c] = walls; r.floor('lino'); r.put('kitchen', a); r.put('stove', a); r.put('fridge', a); r.dine(c, 2); r.mess(2, ['bottles', 'debris', 'rubble']); r.floorLoot(0.5); },
  bathroom(r, walls) { const [a, c] = walls; r.floor('tileW'); r.put('bath', a); r.put('toilet', c); r.put('sink', c); if (r.rng.chance(0.35)) r.put('washer', c); r.mess(1, ['rubble', 'debris']); },
  hallway(r, walls) { r.floor('floor'); if (r.rng.chance(0.4)) r.put('cabinet', walls[0]); r.mess(1); },

  classroom(r) { r.wall(r.wear > 0.5 && r.rng.chance(0.4) ? 'board:1' : 'board', 'w', 0.5, 1.2); r.put('desk', null); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = r.x0 + 1.9 + i * 1.35, z = r.z0 + 0.8 + j * 1.45; if (x < r.x1 - 0.5 && z < r.z1 - 0.4 && r.rng.chance(0.86) && r.free(x, z, 0.6, 1.2)) { r.used.push([x - 0.3, z - 0.6, x + 0.3, z + 0.6]); const s = r.rng.next(); r.b.prop(s > r.wear * 0.8 ? 'desk' : s > 0.18 ? `ruin:desk:${j % 2}` : 'fallen:desk:0', x, z, 3, [1.2, 0.76, 0.6]); if (r.rng.chance(0.7)) r.seat(x + 0.55, z, 3); if (r.rng.chance(0.2)) r.b.loot(r.loot, x, 0.87, z); } } if (r.rng.chance(0.6)) r.put('cabinet', 'e'); r.mess(4, ['papers', 'papers', 'books', 'rubble', 'gasmasks']); },
  library(r) { for (let i = 0; i < 3; i++) r.put('shelf', null); r.put('shelf', 'w'); r.put('shelf', 'e'); r.mess(6, ['books', 'books', 'papers']); r.dine(null, 2); },
  gym(r) { r.mess(3, ['rubble', 'boards', 'toys']); r.put('locker', 'w'); r.floorLoot(1); },
  cotroom(r) { for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const x = r.x0 + 0.6 + i * 1.05, z = r.z0 + 1 + j * 2.1; if (x < r.x1 - 0.3 && z < r.z1 - 0.6 && r.free(x, z, 0.66, 1.25, 0) && r.rng.chance(0.85)) { r.used.push([x - 0.33, z - 0.63, x + 0.33, z + 0.63]); r.b.prop(r.rng.next() > r.wear ? 'crib' : `ruin:crib:${i % 2}`, x, z, 0, [0.66, 0.6, 1.25]); } } r.mess(4, ['toys', 'toys', 'papers', 'rubble']); r.floorLoot(0.4); },
  playroom(r) { r.floor('floor'); r.b.prop('rug', (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 0); r.put('cabinet', 'w'); r.put('shelf', 'e'); r.mess(6, ['toys', 'toys', 'toys', 'papers', 'gasmasks']); r.dine(null, 3); },
  ward(r) { for (const s of ['w', 'e']) for (let i = 0; i < 2; i++) { const z = i ? r.z1 - 1.05 : r.z0 + 1.05, x = s === 'w' ? r.x0 + 0.5 : r.x1 - 0.5; if (r.free(x, z, 0.9, 2) && r.rng.chance(0.85)) { r.used.push([x - 0.45, z - 1, x + 0.45, z + 1]); const ok = r.rng.next() > r.wear; r.b.prop(ok ? 'medbed' : `ruin:medbed:${i}`, x, z, i ? 2 : 0, [0.9, 0.6, 2]); if (ok && r.rng.chance(0.4)) r.b.loot(r.loot, x, 0.72, z); } } if (r.rng.chance(0.6)) r.put('cabinet', 'w', 0.5); if (r.rng.chance(0.4)) r.put('gurney', null); r.mess(3, ['papers', 'bottles', 'rubble', 'debris']); r.floorLoot(0.5); },
  surgery(r) { r.floor('tileW'); r.b.prop('surgery', (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 0, [0.7, 0.9, 1.9]); r.used.push([(r.x0 + r.x1) / 2 - 0.6, (r.z0 + r.z1) / 2 - 1.1, (r.x0 + r.x1) / 2 + 0.6, (r.z0 + r.z1) / 2 + 1.1]); r.put('cabinet', 'w', null, { state: 'whole' }); r.put('cabinet', 'e'); r.put('sink', 'e'); r.put('gurney', null); r.mess(2, ['bottles', 'debris']); r.floorLoot(1); },
  hotel(r) { r.floor('floor'); r.put('bed', 'w'); r.put('bed', 'e'); r.put('wardrobe', 'w'); r.put('desk', 'e'); if (r.rng.chance(0.5)) r.put('tv', 'e'); if (r.rng.chance(0.5)) r.wall('picture', 'w', 0.5, 1.65); r.mess(2); r.floorLoot(0.4); },
  office(r) { for (let i = 0; i < 2; i++) { const t = r.put('desk', null); if (t) r.seat(t.x + (t.q % 2 ? 0.7 : 0), t.z + (t.q % 2 ? 0 : 0.7)); } r.put('cabinet', 'w'); r.put('shelf', 'e'); if (r.rng.chance(0.35)) r.put('safe', 'e'); if (r.rng.chance(0.3)) r.wall('poster', 'w', 0.4, 1.5); r.mess(4, ['papers', 'papers', 'books', 'rubble', 'debris']); r.floorLoot(0.4); },
  dorm(r) { for (const s of ['w', 'e']) for (let i = 0; i < 2; i++) r.put('cot', s, i); r.put('locker', 'w'); r.put('locker', 'e'); if (r.rng.chance(0.5)) r.wall('poster', 'e', 0.5, 1.5); r.mess(2, ['debris', 'boards', 'gasmasks', 'papers']); r.floorLoot(0.7); },
  armory(r) { r.put('locker', 'w', null, { state: 'whole' }); r.put('locker', 'e'); r.put('safe', 'w', null, { state: 'whole', loot: 1 }); crate(r.b, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); r.b.loot(r.loot, (r.x0 + r.x1) / 2, 1.12, (r.z0 + r.z1) / 2); r.mess(2, ['debris', 'papers']); r.floorLoot(1); },
  control(r) { r.floor('tileW'); r.put('console', 'n', 0.2); r.put('console', 'n', 0.8); r.put('cabinet', 'w'); r.put('cabinet', 'e'); const t = r.put('desk', null); if (t) r.seat(t.x, t.z + 0.7); r.mess(4, ['papers', 'debris', 'boards']); r.floorLoot(1); },
  lab(r) { r.floor('tileW'); r.put('kitchen', 'w'); r.put('console', 'e'); r.put('cabinet', 'w', null, { loot: 1 }); r.put('desk', null); r.mess(3, ['bottles', 'papers', 'debris']); r.floorLoot(1); },
  canteen(r) { for (let i = 0; i < 3; i++) r.dine(null, 3); r.put('fridge', 'e'); r.put('kitchen', 'e'); r.mess(3, ['bottles', 'debris', 'rubble']); r.floorLoot(0.7); },
};
