import { TICK } from '../sim/config.js';
import { World } from '../sim/world.js';

const KEYS = { island: ['shutan-save-7', 'shutan-save-6', 'shutan-save-5', 'shutan-save-4', 'shutan-save-3'], zone: ['shutan-zone-4', 'shutan-zone-3', 'shutan-zone-2', 'shutan-zone-1'] }; // у кожної мапи своє збереження; старіше світ уміє прочитати сам
const saved = (map) => KEYS[map].map((k) => localStorage.getItem(k)).find(Boolean) ?? null;

/**
 * Однокористувацьке «з'єднання»: світ живе прямо тут.
 * Для онлайну поруч з'явиться NetConnection з тими самими send / act / update / me / world,
 * а решта клієнта не зміниться.
 */
export class LocalConnection {
  constructor(map) { this.map = map; this.kind = map.zone ? 'zone' : 'island'; this.id = 'me'; this.acc = 0; this.saveIn = 10; this.reset(false); }
  static hasSave(map) { try { return !!saved(map); } catch { return false; } }

  reset(keep) {
    this.world = new World({ map: this.map }); this.world.cheats = true;
    let ok = false;
    if (keep) try { ok = this.world.load(JSON.parse(saved(this.kind))); } catch { /* зіпсоване збереження: почнемо спочатку */ }
    if (!ok || !this.world.players.has(this.id)) this.world.addPlayer(this.id);
    this.prev = { x: this.me.x, y: this.me.y, z: this.me.z };
  }
  get me() { return this.world.players.get(this.id); }
  send(input) { this.world.setInput(this.id, input); }
  act(a) { this.world.action(this.id, a); }

  update(dt) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= TICK) { const m = this.me; this.prev = { x: m.x, y: m.y, z: m.z }; this.world.step(TICK); this.acc -= TICK; }
    if ((this.saveIn -= dt) < 0) { this.saveIn = 10; this.save(); }
    return this.world.drainEvents();
  }
  /** Положення гравця між кроками симуляції, щоб камера не смикалась. */
  position() {
    const k = this.acc / TICK, a = this.prev, b = this.me;
    if (Math.hypot(b.x - a.x, b.z - a.z) > 3) return { x: b.x, y: b.y, z: b.z };
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  }
  save() { try { localStorage.setItem(KEYS[this.kind][0], JSON.stringify(this.world.save())); } catch { /* сховище недоступне */ } }
}
