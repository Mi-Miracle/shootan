import { inPocket, isPocket } from './breachdata.js';
import { settleDoors } from './doors.js';
import { settleMends } from './refurbish.js';
import { makeRide, rideSpots } from './rides.js';
import { SPECIES, freeSpot, makeAnimal } from './animals.js';
import { HERDS, pickBeast } from './beasts.js';
import { spotsNear, stainAt } from './radiation.js';
import { homeAt } from './base.js';
import { ANIMALS, BASE, BEAST, LOOT, PEOPLE, TIME, ZOMBIE, ZONE_LIFE } from './config.js';
import { makeFire } from './camp.js';
import { stuff } from './boxes.js';
import { rollLoot } from './items.js';
import { HAVENS, havenAt } from './haven.js';
import { hash2, makeRng } from './rng.js';
import { STEP } from './zone.js';
import { standsHere } from './topcars.js';
import { makeCar } from './vehicles.js';
import { makePack, rollZombie } from './zombies.js';
import { PERIMETER, beyond } from './geography.js';
import { muster, squadsOf } from './people.js';

const HAUNT = new Set(['npp', 'redforest', 'dump', 'lab', 'duga', 'factory']); // де мутованих звірів не менше, ніж у лісі
/** Чи точка вже за зовнішнім парканом, а не в коридорі між ним і стіною. */
const fenced = (x, z) => beyond(x, z) && (z > PERIMETER.fence.south + 8 || z < -PERIMETER.fence.side - 8 || Math.abs(x) > PERIMETER.fence.side + 8);
const BACK = ZOMBIE.respawnTime / TIME.secondsPerHour, BRED = ANIMALS.respawn / TIME.secondsPerHour; // повернення вбитих в ігрових годинах

/*
 * Життя великої мапи. Лут, зомбі й звірі є лише навколо гравців; решта Зони пам'ятає тільки те, що змінилося:
 * taken: місце для луту → коли його спорожнили, slain: [ділянка, коли] вбиті зомбі, culls: так само вбиті звірі, seen: ділянки, де авто вже розставлено.
 * У кожної ділянки свої зомбі, а на багатьох і своє стадо: вбиті вертаються туди ж за пів години.
 */
export class ZoneLife {
  constructor(world) { this.world = world; this.map = world.map; this.active = new Map(); this.taken = new Map(); this.slain = []; this.culls = []; this.fallen = new Map(); this.herded = new Set(); this.seen = new Set(); this.wheels = new Set(); this.wait = 0; this.herdIn = 0; this.fresh = true; }
  save() { this.sweep(); return { taken: [...this.taken], slain: this.slain, culls: this.culls, fallen: [...this.fallen], seen: [...this.seen], wheels: [...this.wheels] }; }
  load(d) { this.taken = new Map(d.taken); this.slain = d.slain; this.culls = d.culls ?? []; this.seen = new Set(d.seen); this.fallen = new Map(d.fallen ?? []); this.wheels = new Set(d.wheels ?? []); }
  /** Лут, до якого ніхто не торкався, не зберігаємо: він відтвориться сам. */
  keeps(l) { return l.spot < 0; }

  /** Одразу складає все ближнє навколо точки (поява, завантаження). */
  visit(x, z) { this.turn(); this.map.focus([{ x, z }, ...this.world.players.values()].filter((p) => Number.isFinite(p.x)), 9); this.meet(); }
  /** Який Розлом зараз лежить у кишені мапи. */
  turn() { this.map.pocket = this.world.breach?.n ?? 0; }
  // Ділянки, яких цей світ ще не бачив (мапа могла скласти їх для титульного краєвиду чи попередньої гри)
  meet() { for (const ch of this.map.chunks.values()) if (ch.life !== this) { ch.life = this; this.arrive(ch); } }
  // Ділянку щойно складено: прибрати зламане, поставити авто
  arrive(ch) {
    const w = this.world; for (const o of ch.breakables) if (w.broken.has(o.id)) for (const c of o.cols) c.gone = true; settleMends(w, ch.breakables); settleDoors(w, ch.breakables); if (w.replica) return; // решту надішле сервер
    const kept = ch.buildings.filter((b) => b.hearth).map((b) => b.hearth); w.fires = w.fires.filter((f) => !f.keep || this.map.index(f.x, f.z) !== ch.ci || kept.some((h) => Math.hypot(f.x - h.x, f.z - h.z) < 1)); // селище переїхало, старе вогнище ні
    for (const b of ch.buildings) if (b.hearth) { let f = w.fires.find((q) => Math.hypot(q.x - b.hearth.x, q.z - b.hearth.z) < 1); if (!f) w.fires.push(f = makeFire(w, b.hearth.x, this.map.terrain.height(b.hearth.x, b.hearth.z), b.hearth.z)); f.level = Math.max(2, f.level); f.keep = true; } // вогнище селища не гасне
    if (!this.seen.has(ch.ci)) { this.seen.add(ch.ci); for (const c of ch.cars) if (standsHere(w, c)) w.vehicles.push(makeCar(w, c, c.ready || !!c.own)); }
    if (!ch.pocket && !this.wheels.has(ch.ci)) { this.wheels.add(ch.ci); for (const s of rideSpots(this.map, ch, this.map.cfg.seed)) w.rides.push(makeRide(w, s)); } // велосипеди, мотоцикли, човни; у старих збереженнях теж
  }

  step(dt) {
    const w = this.world; this.herdIn -= dt; if ((this.wait -= dt) > 0) return; this.wait = 0.25;
    const at = [...w.players.values()]; if (!at.length) return; this.turn(); this.map.focus(at, 1); this.meet(); if (w.replica) return; const cap = ZONE_LIFE.zombies * Math.min(3, at.length);
    const near = (ci) => isPocket(ci) ? this.map.chunks.has(ci) && at.some((p) => inPocket(p.x)) : at.some((p) => !inPocket(p.x) && Math.abs(this.map.cell(p.x) - ci % this.map.n) <= ZONE_LIFE.active && Math.abs(this.map.row(p.z) - Math.floor(ci / this.map.n)) <= ZONE_LIFE.active);
    for (const ci of this.active.keys()) if (!near(ci)) this.sleep(ci);
    let one = this.fresh ? 99 : 1; for (const ch of this.map.chunks.values()) if (!this.active.has(ch.ci) && near(ch.ci) && one-- > 0) this.wake(ch); this.fresh = false;
    w.zombies = w.zombies.filter((z) => z.body || !w.farFromPlayers(z.x, z.z, 460)); 
    this.slain = this.slain.filter(([ci, t]) => { if (w.time - t < BACK) return true; const ch = this.active.has(ci) && this.map.chunks.get(ci); return !!ch && w.zombies.length < cap && !this.zombie(ch, 70); }); // вбитий вертається на свою ділянку, але не на очах
    if (this.herdIn < 0) { for (const [k, l] of this.fallen) { const q = l.filter(([, t]) => w.time - t < PEOPLE.back); if (q.length) this.fallen.set(k, q); else this.fallen.delete(k); } this.herdIn = 4; this.sweep(); this.refill(); this.herds(); }
  }
  // Гравець підійшов: лут за зерном ділянки, зомбі за її небезпекою
  wake(ch) {
    const w = this.world, put = []; this.active.set(ch.ci, put);
    for (const s of squadsOf(w, ch)) if (!w.zombies.some((z) => z.squad?.key === s.key)) muster(w, s, this.fresh ? 40 : 70); // хто з загону ще ходить поруч, той і є загін
    ch.lootSpots.forEach((s, i) => this.lay(ch, s, i, put)); ch.mines.forEach((m, i) => this.bury(ch, m, i, put));
    const lost = this.slain.filter(([c]) => c === ch.ci).length, home = w.zombies.some((z) => z.squad?.kind === 'camp' && this.map.cell(z.squad.x) === this.map.cell(ch.x) && this.map.row(z.squad.z) === this.map.row(ch.z)), horde = !home && ch.danger >= 1 && hash2(ch.ci, 3, 77) < ZONE_LIFE.horde ? w.rng.int(...ZOMBIE.horde) : 0, n = Math.floor(ch.danger * (home ? 0.1 : 1) * w.rng.range(0.6, 1.3) + w.rng.next()) + horde - lost, far = w.time < 9.05 ? 60 : 35; let pack = null;
    for (let i = 0; i < Math.min(horde, n) && w.zombies.length < ZONE_LIFE.zombies * Math.min(3, w.players.size); i++) { if (!this.zombie(ch, 70, pack)) break; const b = w.zombies.at(-1); b.pack = pack ??= makePack(w, b.x, b.z); }
    for (let i = horde; i < n && w.zombies.length < ZONE_LIFE.zombies * Math.min(3, w.players.size); i++) this.zombie(ch, far);
  }
  /** Кладе річ на місце для луту, якщо воно повне: за зерном, а після того, як забрали, щогодини нову. */
  lay(ch, s, i, put) {
    const w = this.world, spot = ch.base + i, t = this.taken.get(spot); if (homeAt(w, s.x, s.y, s.z)) return; const age = t === undefined ? 0 : Math.floor(t) + 1; if (t !== undefined && w.time - t < LOOT.zoneHours) return;
    const r = makeRng(Math.floor(hash2(spot, age, 41) * 2 ** 31)); if (!r.chance(s.chance)) return;
    const l = rollLoot(s.table, r), it = stuff(w, w.make(l.item, l.count, l), s.table); w.placeLoot(it, s.x, w.holds(s) ? s.y : this.map.terrain.height(s.x, s.z) + 0.1, s.z, spot); put.push({ spot, id: it.uid, count: it.count, y: w.loot.get(it.uid).y });
  }
  /** Міна з мінного поля: знята чи підірвана вдруге не з'являється. */
  bury(ch, m, i, put) { const w = this.world, spot = ch.base + STEP - 200 + i, y = this.map.terrain.height(m.x, m.z); if (this.taken.has(spot) || i > 190) return; const it = w.make('landmine'); it.armed = 1; w.placeLoot(it, m.x, y, m.z, spot); put.push({ spot, id: it.uid, count: it.count, y }); }
  /** Поки гравець ходить поруч, забране годину тому теж вертається, лише не на очах. */
  refill() {
    const w = this.world; for (const [spot, t] of this.taken) { if (w.time - t < LOOT.zoneHours) continue; const ci = Math.floor(spot / STEP), put = this.active.get(ci), ch = this.map.chunks.get(ci), s = ch?.lootSpots[spot % STEP]; if (!put || !s || put.some((q) => q.spot === spot) || !w.farFromPlayers(s.x, s.z, LOOT.back)) continue; const n = put.length; this.lay(ch, s, spot % STEP, put); if (put.length === n) this.taken.set(spot, w.time); }
  }
  sleep(ci) { const w = this.world; this.check(ci); for (const q of this.active.get(ci)) if (w.loot.get(q.id)?.spot === q.spot) w.loot.delete(q.id); this.active.delete(ci); w.zombies = w.zombies.filter((z) => z.chunk !== ci || !w.farFromPlayers(z.x, z.z, 200)); }
  /** Що забрали, зрушили чи відсипали: таке місце порожнє, а решта речі живе далі сама. */
  check(ci) { const w = this.world, put = this.active.get(ci); this.active.set(ci, put.filter((q) => { const l = w.loot.get(q.id); if (l && l.spot === q.spot && l.it.count === q.count && Math.abs(l.y - q.y) < 0.02) return true; this.taken.set(q.spot, w.time); if (l) l.spot = -1; return false; })); }
  sweep() { for (const ci of this.active.keys()) this.check(ci); }

  zombie(ch, far, pack = null) {
    const w = this.world, r = w.rng, T = this.map.terrain;
    for (let i = 0; i < 14; i++) {
      let x, z, y = null; if (pack) { x = pack.x + r.range(-7, 7); z = pack.z + r.range(-7, 7); } else if (ch.spots.length && r.chance(0.55)) { [x, y, z] = r.pick(ch.spots); x += r.range(-0.6, 0.6); z += r.range(-0.6, 0.6); } else if (ch.rooms.length && r.chance(0.8)) { const b = r.pick(ch.rooms).inside, a = r.range(0, 6.28), d = r.range(3, 16); x = (b.minX + b.maxX) / 2 + Math.cos(a) * ((b.maxX - b.minX) / 2 + d); z = (b.minZ + b.maxZ) / 2 + Math.sin(a) * ((b.maxZ - b.minZ) / 2 + d); } else { x = ch.x + r.range(-125, 125); z = ch.z + r.range(-125, 125); }
      const g = T.height(x, z), Y = y ?? g; if (g < 1.5 || beyond(x, z) || havenAt(this.map, x, z, 12) || homeAt(w, x, Y, z, BASE.calm) || !w.farFromPlayers(x, z, far) || this.map.col.near(x, z, 0.8).some((c) => c.maxY > Y + 0.5 && c.minY < Y + 1.7 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.45 : x > c.minX - 0.45 && x < c.maxX + 0.45 && z > c.minZ - 0.45 && z < c.maxZ + 0.45))) continue;
      const b = rollZombie(w, x, z, ch.place); b.chunk = ch.ci; if (y !== null) b.y = y + 0.05; w.zombies.push(b); return true;
    }
    return false;
  }

  /** Чиє це пасовище: { type, n } або null. Залежить лише від ділянки. */
  herdOf(ch) {
    if (ch.pocket) return null;
    if (ch.out) { // за периметром звірі лише звичайні; довкола Дитяток їх густо, а хижаки тримаються осторонь людей
      const W = ANIMALS.outside, d = Math.min(...HAVENS.filter((h) => beyond(h.x, h.z)).map((h) => Math.hypot(h.x - ch.x, h.z - ch.z) - h.r)); if (hash2(ch.ci, 47, 61) > (d < W.near ? W.odds[0] : W.odds[1])) return null;
      const L = Object.entries(W.herd).filter(([t]) => d > W.shy || !SPECIES[t].hunter); let k = hash2(ch.ci, 53, 67) * L.reduce((s, [, [w]]) => s + w, 0); const [type, [, n]] = L.find(([, [w]]) => (k -= w) < 0) ?? L[0]; return { type, n };
    }
    const hot = stainAt(this.map, ch.x, ch.z) + (spotsNear(this.map, ch.x, ch.z, 100).length ? 0.1 : 0); if (hash2(ch.ci, 41, 73) < BEAST.odds[hot > 0.05 ? 0 : 1] * (ch.place && !HAUNT.has(ch.place) ? 0.35 : 1)) { const t = pickBeast(hash2(ch.ci, 43, 79)); return { type: t, n: HERDS[t][0] }; }
    const r = makeRng(Math.floor(hash2(ch.ci, 19, 58) * 2 ** 31)), wild = !ch.place || ['redforest', 'cabin'].includes(ch.place), farm = ['farm', 'village'].includes(ch.place); if (!r.chance(wild ? 0.42 : farm ? 0.75 : 0.3)) return null;
    let k = r.next() * 100; const odds = wild ? [['deer', 20], ['boar', 16], ['hare', 18], ['fox', 12], ['wolf', 11], ['moose', 8], ['horse', 7], ['bear', 5], ['dog', 3]] : farm ? [['chicken', 45], ['cow', 30], ['dog', 15], ['fox', 10]] : [['dog', 75], ['fox', 25]];
    const type = (odds.find(([, w]) => (k -= w) <= 0) ?? odds[0])[0]; return { type, n: { deer: 3, boar: 2, wolf: 3, dog: 3, hare: 1, fox: 1, cow: 2, chicken: 3, moose: 1, horse: 4, bear: 1 }[type] };
  }
  cull(a) { if (a.cell !== undefined) this.culls.push([a.cell, this.world.time]); }
  // Стада на завантажених ділянках: далекі зникають, замість убитих згодом приходять нові
  herds() {
    const w = this.world, r = w.rng; w.animals = w.animals.filter((a) => !w.farFromPlayers(a.x, a.z, ZONE_LIFE.herdLost)); this.culls = this.culls.filter(([, t]) => w.time - t < BRED);
    const live = new Map(); for (const a of w.animals) if (a.state !== 'dead' && a.cell !== undefined) live.set(a.cell, [...(live.get(a.cell) ?? []), a]);
    for (const ci of this.herded) if (!this.map.chunks.has(ci) && !live.has(ci)) this.herded.delete(ci);
    for (const ch of this.map.chunks.values()) {
      const H = this.herdOf(ch), mates = live.get(ch.ci) ?? []; if (!H) continue; const first = !this.herded.has(ch.ci); let need = H.n - mates.length - this.culls.filter(([c]) => c === ch.ci).length; if (need <= 0) continue;
      const far = SPECIES[H.type].hunter ? 120 : 80, m = mates[0]; let at = m && w.farFromPlayers(m.x, m.z, far) ? [m.x, m.z] : null;
      for (let i = 0; i < 12 && !at; i++) { const x = ch.x + r.range(-118, 118), z = ch.z + r.range(-118, 118); if ((ch.out ? fenced(x, z) : !beyond(x, z)) && freeSpot(w, x, z, far)) at = [x, z]; }
      if (!at) continue; this.herded.add(ch.ci); if (!first) need = 1; for (let t = 0; need > 0 && t < 20; t++) { const x = at[0] + r.range(-6, 6), z = at[1] + r.range(-6, 6); if (!freeSpot(w, x, z, far * 0.85)) continue; need--; w.animals.push(Object.assign(makeAnimal(w, H.type, x, z), { herd: `z${ch.ci}`, cell: ch.ci })); }
    }
  }
}
