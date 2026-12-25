import { freeSpot, makeAnimal } from './animals.js';
import { LOOT, ZONE_LIFE } from './config.js';
import { rollLoot } from './items.js';
import { hash2, makeRng } from './rng.js';
import { makeCar } from './vehicles.js';
import { makeZombie } from './zombies.js';

/*
 * Життя великої мапи. Лут, зомбі й звірі є лише навколо гравців; решта Зони пам'ятає тільки те, що змінилося:
 * taken: місце для луту → коли його спорожнили, slain: [ділянка, коли] вбиті зомбі, seen: ділянки, де авто вже розставлено.
 */
export class ZoneLife {
  constructor(world) { this.world = world; this.map = world.map; this.active = new Map(); this.taken = new Map(); this.slain = []; this.seen = new Set(); this.wait = 0; this.herdIn = 0; this.fresh = true; }
  save() { this.sweep(); return { taken: [...this.taken], slain: this.slain, seen: [...this.seen] }; }
  load(d) { this.taken = new Map(d.taken); this.slain = d.slain; this.seen = new Set(d.seen); }
  /** Лут, до якого ніхто не торкався, не зберігаємо: він відтвориться сам. */
  keeps(l) { return l.spot < 0; }

  /** Одразу складає все ближнє навколо точки (поява, завантаження). */
  visit(x, z) { this.map.focus([{ x, z }], 9); this.meet(); }
  // Ділянки, яких цей світ ще не бачив (мапа могла скласти їх для титульного краєвиду чи попередньої гри)
  meet() { for (const ch of this.map.chunks.values()) if (ch.life !== this) { ch.life = this; this.arrive(ch); } }
  // Ділянку щойно складено: прибрати зламане, поставити авто
  arrive(ch) {
    const w = this.world; for (const o of ch.breakables) if (w.broken.has(o.id)) for (const c of o.cols) c.gone = true;
    if (!this.seen.has(ch.ci)) { this.seen.add(ch.ci); for (const c of ch.cars) w.vehicles.push(makeCar(w, c, c.ready)); }
  }

  step(dt) {
    const w = this.world; this.herdIn -= dt; if ((this.wait -= dt) > 0) return; this.wait = 0.25;
    const at = [...w.players.values()]; if (!at.length) return; this.map.focus(at, 1); this.meet();
    const near = (ci) => at.some((p) => Math.abs(this.map.cell(p.x) - ci % this.map.n) <= ZONE_LIFE.active && Math.abs(this.map.cell(p.z) - Math.floor(ci / this.map.n)) <= ZONE_LIFE.active);
    for (const ci of this.active.keys()) if (!near(ci)) this.sleep(ci);
    let one = this.fresh ? 99 : 1; for (const ch of this.map.chunks.values()) if (!this.active.has(ch.ci) && near(ch.ci) && one-- > 0) this.wake(ch); this.fresh = false;
    w.zombies = w.zombies.filter((z) => !w.farFromPlayers(z.x, z.z, 460)); this.slain = this.slain.filter(([, t]) => w.time - t < ZONE_LIFE.zombieHours);
    if (this.herdIn < 0) { this.herdIn = 4; this.herds(); }
  }
  // Гравець підійшов: лут за зерном ділянки, зомбі за її небезпекою
  wake(ch) {
    const w = this.world, put = []; this.active.set(ch.ci, put);
    ch.lootSpots.forEach((s, i) => {
      const spot = ch.base + i, t = this.taken.get(spot), age = t === undefined ? 0 : Math.floor(t) + 1; if (t !== undefined && w.time - t < LOOT.zoneHours) return;
      const r = makeRng(Math.floor(hash2(spot, age, 41) * 2 ** 31)); if (!r.chance(s.chance)) return;
      const l = rollLoot(s.table, r), it = w.make(l.item, l.count, l); w.placeLoot(it, s.x, w.holds(s) ? s.y : this.map.terrain.height(s.x, s.z) + 0.1, s.z, spot); put.push({ spot, id: it.uid, count: it.count, y: w.loot.get(it.uid).y });
    });
    const lost = this.slain.filter(([c]) => c === ch.ci).length, n = Math.floor(ch.danger * w.rng.range(0.6, 1.3) + w.rng.next()) - lost;
    for (let i = 0; i < n && w.zombies.length < ZONE_LIFE.zombies; i++) this.zombie(ch, w.time < 9.05 ? 60 : 35);
  }
  sleep(ci) { const w = this.world; this.check(ci); for (const q of this.active.get(ci)) if (w.loot.get(q.id)?.spot === q.spot) w.loot.delete(q.id); this.active.delete(ci); w.zombies = w.zombies.filter((z) => z.chunk !== ci || !w.farFromPlayers(z.x, z.z, 200)); }
  /** Що забрали, зрушили чи відсипали: таке місце порожнє, а решта речі живе далі сама. */
  check(ci) { const w = this.world, put = this.active.get(ci); this.active.set(ci, put.filter((q) => { const l = w.loot.get(q.id); if (l && l.spot === q.spot && l.it.count === q.count && Math.abs(l.y - q.y) < 0.02) return true; this.taken.set(q.spot, w.time); if (l) l.spot = -1; return false; })); }
  sweep() { for (const ci of this.active.keys()) this.check(ci); }

  zombie(ch, far) {
    const w = this.world, r = w.rng, T = this.map.terrain;
    for (let i = 0; i < 14; i++) {
      let x, z, y = null; if (ch.spots.length && r.chance(0.55)) { [x, y, z] = r.pick(ch.spots); x += r.range(-0.6, 0.6); z += r.range(-0.6, 0.6); } else if (ch.rooms.length && r.chance(0.8)) { const b = r.pick(ch.rooms).inside, a = r.range(0, 6.28), d = r.range(3, 16); x = (b.minX + b.maxX) / 2 + Math.cos(a) * ((b.maxX - b.minX) / 2 + d); z = (b.minZ + b.maxZ) / 2 + Math.sin(a) * ((b.maxZ - b.minZ) / 2 + d); } else { x = ch.x + r.range(-125, 125); z = ch.z + r.range(-125, 125); }
      const g = T.height(x, z), Y = y ?? g; if (g < 1.5 || !w.farFromPlayers(x, z, far) || this.map.col.near(x, z, 0.8).some((c) => c.maxY > Y + 0.5 && c.minY < Y + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.45 : x > c.minX - 0.45 && x < c.maxX + 0.45 && z > c.minZ - 0.45 && z < c.maxZ + 0.45))) continue;
      const b = makeZombie(w, x, z); b.chunk = ch.ci; if (y !== null) b.y = y + 0.05; w.zombies.push(b); return true;
    }
    return false;
  }
  /** Замість убитого десь поруч з'являється інший. */
  spawn() { const list = [...this.active.keys()].map((c) => this.map.chunks.get(c)).filter(Boolean); if (!list.length || this.world.zombies.length >= ZONE_LIFE.zombies) return true; let k = this.world.rng.range(0, list.reduce((s, c) => s + c.danger, 0)); return this.zombie(list.find((c) => (k -= c.danger) <= 0) ?? list[0], 90); }

  // Стада ходять довкола гравців: далекі зникають, натомість трапляються нові
  herds() {
    const w = this.world, r = w.rng; w.animals = w.animals.filter((a) => !w.farFromPlayers(a.x, a.z, ZONE_LIFE.herdLost)); const herds = new Set(w.animals.filter((a) => a.state !== 'dead').map((a) => a.herd)); if (herds.size >= ZONE_LIFE.herds) return;
    const p = r.pick([...w.players.values()]); for (let i = 0; i < 12; i++) {
      const a = r.range(0, 6.28), d = r.range(ZONE_LIFE.herdNear, ZONE_LIFE.herdFar), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, place = this.map.places.find((q) => Math.hypot(q.x - x, q.z - z) < q.r + 25), farm = place && ['farm', 'village'].includes(place.kind), wild = !place || ['redforest', 'cabin'].includes(place.kind); if (!farm && !wild) continue;
      const type = farm ? r.pick(['chicken', 'chicken', 'cow']) : r.pick(['deer', 'deer', 'boar', 'hare', 'hare', 'wolf']); if (!freeSpot(w, x, z, 90)) continue;
      const n = { deer: 3, boar: 2, wolf: 3, hare: 1, cow: 2, chicken: 3 }[type], herd = w.newId(); for (let k = 0, t = 0; k < n && t < 20; t++) { const ax = x + r.range(-6, 6) * (k ? 1 : 0), az = z + r.range(-6, 6) * (k ? 1 : 0); if (!freeSpot(w, ax, az, 80)) continue; k++; w.animals.push(Object.assign(makeAnimal(w, type, ax, az), { herd })); } return;
    }
  }
}
