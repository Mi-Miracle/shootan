import { settleDoors } from '../sim/doors.js';
import { settleMend } from '../sim/refurbish.js';
import { TICK, hourLength } from '../sim/config.js';
import { World } from '../sim/world.js';
import { stepWalks } from '../sim/walks.js';
import { settlePost } from '../sim/post.js';
import { settlePoints } from '../sim/points.js';
import { settleFort } from '../sim/base.js';
import { hulls } from '../sim/happenings.js';
import { clearGuests, raise } from '../sim/guests.js';
import { between, carryCargo, settleOn, spotAt } from '../sim/aboard.js';
import { KINDS, MOVES, NET, PROTO, packInput, unwrap } from './wire.js';

/*
 * Бік гравця: копія світу, яку оновлюють знімки з сервера. Той самий інтерфейс, що в LocalConnection.
 * Хто стоїть на авто, у кузові чи в причепі, того малюємо в осях транспорту, який видно на цьому екрані (p.on, aboard.js): затримка не відриває людей від борту.
 * Свій рух (і авто, яке ведеш) рахуємо одразу тим самим кодом, а коли приходить знімок, беремо серверний стан і повторюємо ще не підтверджені кроки. Інших показуємо на NET.delay кроків пізніше, плавно між знімками.
 */
const COPY = ['x', 'y', 'z', 'yaw', 'pitch', 'roll'], ANGLE = new Set(['yaw']), turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const clone = (v) => (v && typeof v === 'object' ? structuredClone(v) : v);

export class Replica {
  /** send: шле рядок на сервер; who: { name, token, key }. */
  constructor({ map, send, who }) {
    this.map = map; this.out = send; this.online = true; this.id = null; this.state = 'join'; this.world = new World({ map, replica: true }); this.world.vehicles = []; this.world.rides = []; this.world.trains = []; this.world.happen.list = []; this.world.online = true;
    this.me = { ...this.world.addPlayer('me', { x: 0, z: 0, y: 0, yaw: 0 }) }; this.world.players.clear(); this.base = null; this.live = Object.fromEntries(Object.keys(KINDS).map((k) => [k, new Map()])); this.pending = []; this.batch = []; this.acts = []; this.n = 0; this.acc = 0; this.input = { mx: 0, mz: 0, yaw: 0, pitch: 0 };
    this.prev = { x: 0, y: 0, z: 0 }; this.off = { x: 0, y: 0, z: 0 }; this.slip = { x: 0, z: 0, h: 0 }; this.events = []; this.who = []; this.tick = 0; this.clock = 0; this.ping = 0; this.sent = new Map(); this.lost = null; this.since = 0;
    send(JSON.stringify({ hi: PROTO, ...who }));
  }
  send(input) { this.input = { ...input }; }
  act(a) { if (this.state !== 'play') return; if (!this.me.alive) { this.out(JSON.stringify({ now: a })); return; } this.acts.push(a); }
  chat(text) { this.out(JSON.stringify({ chat: text })); }
  save() {}
  reset() {}

  // ---------- із сервера ----------
  receive(data) {
    const m = JSON.parse(data); if (m.no) { this.lost = m.no; this.state = 'off'; return; }
    if (m.welcome) { this.id = m.welcome; this.server = m.server; this.name = m.name; return; } if (m.t === undefined || !this.id) return; const w = this.world, first = !this.base;
    this.since = 0; if (first || Math.abs(m.t - NET.delay - this.clock) > 40) this.clock = m.t - NET.delay; this.tick = m.t; w.ticks = m.k; stepWalks(w.map, m.k); if (m.who) this.who = m.who;
    const had = w.mended; if (m.w) for (const [k, v] of Object.entries(m.w)) w[k] = unwrap(v); settlePost(w); if (m.w?.points) settlePoints(w);
    if (m.w?.mended) for (const [id, n] of w.mended) if (had.get(id) !== n && n) { w.broken.delete(id); const o = this.map.breakables[id]; if (o) settleMend(w, o); }
    if (m.b) for (const id of m.b) { w.broken.add(id); const o = this.map.breakables[id]; if (o) for (const c of o.cols) c.gone = true; }
    if (m.w?.doors) settleDoors(w, [...w.doors.keys()].map((id) => this.map.breakables[id]).filter(Boolean));
    if (m.x) for (const [kind, l] of Object.entries(m.x)) for (const id of l) this.drop(kind, id);
    if (m.e) for (const [kind, l] of Object.entries(m.e)) for (const [id, set, gone] of l) this.merge(kind, id, set, gone, m.t);
    if (m.x || m.e) this.lists(new Set([...Object.keys(m.x ?? {}), ...Object.keys(m.e ?? {})])); this.own(m, first); if (m.ev) this.events.push(...m.ev);
  }
  drop(kind, id) { const o = this.live[kind].get(String(id)); if (!o) return; this.live[kind].delete(String(id)); if (kind === 'o') { raise(this.map, `f${o.id}`, []); if (o.pane) this.world.sealed.delete(o.pane); } if (kind === 'e') raise(this.map, `ev${o.id}`, []); this.changed?.add(kind); }
  merge(kind, id, set, gone, t) {
    const L = this.live[kind], key = String(id); let o = L.get(key), fresh = !o; if (!o) { o = kind === 'p' ? { id, gear: {}, players: 1, ills: {}, meds: {} } : {}; L.set(key, o); (this.changed ??= new Set()).add(kind); }
    const truth = o.truth ?? null; for (const [k, v] of Object.entries(set)) { const q = MOVES[kind] && COPY.includes(k) && !fresh; if (k.startsWith('gear.')) o.gear[k.slice(5)] = v; else if (!q) o[k] = v; if (truth) truth[k] = clone(v); } if (gone) for (const k of gone) { if (k.startsWith('gear.')) o.gear[k.slice(5)] = null; else delete o[k]; if (truth) delete truth[k]; }
    if (MOVES[kind]) { if (fresh) Object.defineProperty(o, 'buf', { value: [], enumerable: false, writable: true }); const B = o.buf, last = B.at(-1), s = { t }; for (const k of COPY) s[k] = set[k] ?? last?.[k] ?? o[k] ?? 0; if (kind === 'p') s.on = set.on !== undefined ? set.on : gone?.includes('on') ? null : last?.on ?? null; if (last && t - last.t > NET.every * 5) B.push({ ...last, t: t - NET.every }); B.push(s); if (B.length > 12) B.shift(); }
    if (kind === 'o') { if (o.pane) this.world.sealed[o.open ? 'delete' : 'add'](o.pane); settleFort(this.world, o); } if (kind === 'e' && (fresh || set.props) && o.props) hulls(this.map, o);
  }
  lists(kinds) {
    const w = this.world; for (const k of kinds) { if (!this.changed?.has(k)) continue; this.changed.delete(k); const [name, how] = KINDS[k], L = this.live[k]; if (how === 'map') { if (k === 'p') { w.players = new Map(L); if (this.id) w.players.set(this.id, this.me); } else w[name] = new Map([...L.values()].map((o) => [k === 'l' ? o.id : o.box, o])); } else if (how === 'list') w[name].list = [...L.values()]; else w[name] = [...L.values()]; }
  }
  /** Власний стан: серверний плюс кроки, яких він ще не бачив. */
  own(m, first) {
    const me = this.me; if (m.me) { const [, set, gone] = m.me; this.base ??= { gear: {} }; for (const [k, v] of Object.entries(set)) if (k.startsWith('gear.')) this.base.gear[k.slice(5)] = v; else this.base[k] = v; if (gone) for (const k of gone) { if (k.startsWith('gear.')) this.base.gear[k.slice(5)] = null; else delete this.base[k]; } }
    if (!this.base) return; const was = { x: me.x, y: me.y, z: me.z, on: me.on }, alive = me.alive; for (const k of Object.keys(me)) if (!(k in this.base) && k !== 'input') delete me[k]; for (const [k, v] of Object.entries(this.base)) me[k] = (k === 'gear' || k === 'ride' || k === 'room' || k === 'mantle') && v ? { ...v } : v; me.input = this.input;
    if (first) { this.world.players.set(this.id, me); this.world.life.visit(me.x, me.z); this.state = 'play'; this.prev = { x: me.x, y: me.y, z: me.z }; } this.pending = this.pending.filter((q) => q.n > m.ack); const at = this.sent.get(m.ack); if (at) { this.ping += (performance.now() - at - this.ping) * 0.1; for (const k of this.sent.keys()) if (k <= m.ack) this.sent.delete(k); }
    const v = me.vehicle === null ? null : this.live.v.get(String(me.vehicle)); if (this.car && this.car !== v) { delete this.car.truth; this.car.buf = []; this.car = null; }
    if (v && v.driver === this.id) { if (!v.truth) { v.truth = {}; for (const k of Object.keys(v)) if (k !== 'truth') v.truth[k] = clone(v[k]); const s = v.buf.at(-1); if (s) for (const k of COPY) v.truth[k] = s[k]; } this.car = v; Object.defineProperty(v, 'truth', { enumerable: false, configurable: true, writable: true, value: v.truth }); for (const [k, q] of Object.entries(v.truth)) v[k] = ['susp', 'wear', 'att'].includes(k) ? clone(q) : q; }
    if (me.alive) for (const q of this.pending) this.world.advance(me, q.I, TICK); if (first || !alive || !me.alive) { this.off = { x: 0, y: 0, z: 0 }; this.prev = { x: me.x, y: me.y, z: me.z }; return; }
    if (me.on && was.on?.uid === me.on.uid && was.on.k === me.on.k) { const q = this.prev.on, d = Object.fromEntries(['x', 'z', 'h'].map((k) => [k, was.on[k] - me.on[k]])); if (Math.hypot(d.x, d.z, d.h) < 1.5) { for (const k in d) this.slip[k] += d[k]; if (q) this.prev.on = { ...q, x: q.x - d.x, z: q.z - d.z, h: q.h - d.h }; } return; }
    for (const k of ['x', 'y', 'z']) { const d = was[k] - me[k]; this.off[k] += d; this.prev[k] -= d; } if (Math.hypot(this.off.x, this.off.y, this.off.z) > 2.5) this.off = { x: 0, y: 0, z: 0 };
  }

  // ---------- кадр ----------
  update(dt) {
    if (this.state !== 'play') return []; const w = this.world, me = this.me; this.since += dt; this.acc += Math.min(dt, 0.25);
    while (this.acc >= TICK) {
      this.acc -= TICK; this.prev = { x: me.x, y: me.y, z: me.z, on: me.on }; const n = this.n++, I = { ...this.input }; this.batch.push(packInput(I)); if (me.alive) { this.pending.push({ n, I }); if (this.pending.length > 120) this.pending.shift(); w.advance(me, I, TICK); }
      if (this.acts.length) { (this.does ??= []).push(...this.acts.map((a) => [n, a])); this.acts = []; } if (this.batch.length >= 2 || this.does) this.flush();
    }
    w.time += dt / hourLength(w.hour); w.life.step(dt); this.clock += dt / TICK; const lag = this.tick + this.since / TICK - NET.delay - this.clock; this.clock += lag * Math.min(1, dt * 2); this.glide();
    const k = Math.exp(-dt * 12); for (const a of ['x', 'y', 'z']) this.off[a] *= k; for (const a in this.slip) this.slip[a] *= me.on ? k : 0; const e = this.events; this.events = []; return e;
  }
  flush() { const m = { i: [this.n - this.batch.length, this.batch], s: Math.round(this.clock) }; if (this.does) { m.a = this.does; this.does = null; } this.sent.set(this.n - 1, performance.now()); if (this.sent.size > 200) this.sent.clear(); this.out(JSON.stringify(m)); this.batch = []; }
  /** Усі, крім себе: між двома знімками. */
  glide() {
    const T = this.clock; for (const kind of Object.keys(MOVES)) { if (kind === 'p') carryCargo(this.world); for (const o of this.live[kind].values()) {
      if (o === this.car) continue; const B = o.buf; while (B.length > 2 && B[1].t <= T) B.shift(); const a = B[0], b = B[1]; if (!a) continue; if (!b || T <= a.t) { for (const k of COPY) if (a[k] !== undefined && (kind === 'v' || k !== 'roll')) o[k] = a[k]; if (kind === 'p') this.seatIn(o, a, a, 0); continue; }
      const k = Math.min(1, (T - a.t) / (b.t - a.t)), far = Math.hypot(b.x - a.x, b.z - a.z) > 14; for (const q of COPY) if (kind === 'v' || q !== 'roll') o[q] = far ? b[q] : ANGLE.has(q) ? turn(a[q], b[q], k) : a[q] + (b[q] - a[q]) * k;
      if (kind === 'p') this.seatIn(o, a, b, k);
    } }
  }
  /** Друг на борту стоїть у своєму місці на тому авто, яке видно тут, а не там, де воно було на сервері. */
  seatIn(o, a, b, k) { const q = k >= 1 ? b.on : a.on && b.on && between(a.on, b.on, k); if (q) { const at = spotAt(this.world, q); if (at) [o.x, o.y, o.z] = at; } else if (o.room && this.car?.uid === o.vehicle) settleOn(this.world, o); }
  /** Де малювати себе: між кроками, з плавним виправленням. */
  position() { const k = this.acc / TICK, a = this.prev, b = this.me, o = this.off, q = b.on && between(a.on, b.on, k), at = q && spotAt(this.world, { ...q, x: q.x + this.slip.x, z: q.z + this.slip.z, h: q.h + this.slip.h }); if (at) return { x: at[0], y: at[1], z: at[2] }; if (Math.hypot(b.x - a.x, b.z - a.z) > 3) return { x: b.x, y: b.y, z: b.z }; return { x: a.x + (b.x - a.x) * k + o.x, y: a.y + (b.y - a.y) * k + o.y, z: a.z + (b.z - a.z) * k + o.z }; }
  close() { clearGuests(this.map); }
}
