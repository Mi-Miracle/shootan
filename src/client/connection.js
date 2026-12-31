import { between, spotAt } from '../sim/aboard.js';
import { TICK } from '../sim/config.js';
import { havensOf } from '../sim/haven.js';
import { turnTo } from '../sim/season.js';
import { World } from '../sim/world.js';
import { free, list, read, write } from './saves.js';

/**
 * Однокористувацьке «з'єднання»: світ живе прямо тут.
 * Для онлайну поруч з'явиться NetConnection з тими самими send / act / update / me / world,
 * а решта клієнта не зміниться.
 */
export class LocalConnection {
  constructor(map) { this.map = map; this.id = 'me'; this.acc = 0; this.saveIn = 10; this.slot = null; this.played = 0; this.reset(false); }
  static hasSave() { return list().length > 0; }

  /** Продовжити збережену гру з місця s (запис із saves.list). false: не читається, тоді її не чіпаємо. she: хто грає, жінка (1) чи чоловік (0). */
  open(s, she = s.she ?? 0) { this.reset(read(s.n), she); if (!this.loaded) { this.slot = null; return false; } this.slot = s.n; this.name = s.name; this.played = s.played ?? 0; return true; }
  /** Нова гра у вільному місці. season: з якої пори року почати. false: вільних місць немає. */
  fresh(name, she = 0, season = 'summer') { const n = free(); if (!n) return false; this.reset(null, she); this.slot = n; this.name = name || `Гра ${n}`; this.played = 0; if (season !== 'summer') turnTo(this.world, season); return true; }
  reset(data, she = 0) {
    this.world = new World({ map: this.map }); this.world.cheats = true;
    let ok = false;
    if (data) try { ok = this.world.load(data); } catch { /* зіпсоване збереження: почнемо спочатку */ }
    this.loaded = ok; if (!ok || !this.world.players.has(this.id)) this.world.addPlayer(this.id, havensOf(this.map)[0]?.start); // нова гра починається на дорозі до селища новачків
    this.me.she = she; this.prev = { x: this.me.x, y: this.me.y, z: this.me.z };
  }
  get me() { return this.world.players.get(this.id); }
  send(input) { this.world.setInput(this.id, input); }
  act(a) { this.world.action(this.id, a); }

  update(dt) {
    this.played += dt; this.acc += Math.min(dt, 0.1);
    while (this.acc >= TICK) { const m = this.me; this.prev = { x: m.x, y: m.y, z: m.z, on: m.on }; this.world.step(TICK); this.acc -= TICK; }
    if ((this.saveIn -= dt) < 0) { this.saveIn = 10; this.save(); }
    return this.world.drainEvents();
  }
  /** Положення гравця між кроками симуляції, щоб камера не смикалась. */
  position() {
    const k = this.acc / TICK, a = this.prev, b = this.me, at = b.on && spotAt(this.world, between(a.on, b.on, k)); if (at) return { x: at[0], y: at[1], z: at[2] }; // на авто: разом із ним
    if (Math.hypot(b.x - a.x, b.z - a.z) > 3) return { x: b.x, y: b.y, z: b.z };
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  }
  /** full: чи браузер відмовив записати (сховище повне або вимкнене). */
  save() { if (this.slot) this.full = !write(this.slot, this.world, this.me, { name: this.name, played: Math.round(this.played) }); }
}
