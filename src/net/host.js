import { FACTIONS } from '../sim/factions.js';
import { vaultTrouble } from '../sim/union.js';
import { TICK, VOICE } from '../sim/config.js';
import { World } from '../sim/world.js';
import { ITEMS } from '../sim/items.js';
import { hasItem } from '../sim/inventory.js';
import { havensOf } from '../sim/haven.js';
import { PVP } from '../sim/mates.js';
import { RIDES } from '../sim/rides.js';
import { deedOf } from '../sim/deeds.js';
import { BYTES, DOWN, MARK, RADIO, UP, loudness, numOf, routes, unfold } from './voice.js';
import { KINDS, MOVES, NET, PROTO, WHOLE, readInput, wrap } from './wire.js';

/*
 * Сервер гри: один світ, до нього під'єднані гравці. Не знає, звідки вони: tools/host.mjs дає йому вебсокети, тест дає пари функцій.
 * Track пам'ятає останній вигляд кожного поля кожної речі й крок, на якому воно змінилось; кожному гравцеві йде лише те, що змінилось відтоді, як він це бачив.
 */
const HIDE = {
  r: new Set(['massIn', 'sayIn', 'noiseIn', 'strikeIn', 'clock', 'hx', 'hy', 'hz', 'coll', 'dead']), t: new Set(['noiseIn', 'lookIn', 'countIn', 'block', 'man', 'tooted', 'foes', 'wait', 'to', 'lost', 'live', 'line']),
  z: new Set(['foe', 'squad', 'pack', 'homeX', 'homeZ', 'timer', 'sense', 'stuck', 'dodge', 'dodgeSide', 'cool', 'growl', 'shift', 'step', 'lost', 'chunk', 'landing', 'grounded', 'speed', 'aware', 'uid2', 'no', 'path', 'ammo', 'nav', 'navIn', 'post', 'postIn', 'prey', 'preyIn', 'preyT', 'rob', 'robbed', 'rest', 'role', 'wing', 'fear', 'duck', 'patch', 'hide', 'meds', 'nades', 'nadeAt', 'burst', 'ready']),
  a: new Set(['box', 'homeX', 'homeZ', 'timer', 'sense', 'cool', 'cell', 'scare', 'grounded', 'tx', 'tz', 'ram', 'ramX', 'ramZ', 'ramIn']), v: new Set(['settled', 'bump', 'hornT', 'wailT', 'blinkT', 'radioT', 'newsT', 'newsN', 'odo', 'told', 'pulls', 'powerAt', 'genT', 'drip', 'puff', 'boil']), o: new Set(['code', 'tries']), // код замка не йде нікому: перевіряє його лише сервер
};
const LOOKS = ['x', 'y', 'z', 'yaw', 'pitch', 'name', 'she', 'alive', 'crouched', 'prone', 'swim', 'lean', 'bow', 'pace', 'vehicle', 'seat', 'aisle', 'on', 'room', 'board', 'sit', 'ride', 'climb', 'mantle', 'emote', 'team', 'hauled', 'haul', 'line', 'wire', 'cart', 'held', 'flashlight', 'grounded', 'vx', 'vz', 'voice'];
/** Події з іменем гравця, які бачать і чують також інші. Решту отримує лише він. */
const PUBLIC = new Set(['shot', 'volley', 'zap', 'tune', 'enter', 'nibble', 'mantle', 'thrash', 'landed', 'reel', 'vomit', 'windup', 'throw']);
/** Річ на іншому гравцеві: без вмісту й без частот його рації, їх не підгледіти навіть у самих повідомленнях. */
const bare = (it) => ({ ...it, cargo: undefined, mem: undefined, ch: undefined, att: it.att && Object.fromEntries(Object.entries(it.att).map(([s, a]) => [s, a && bare(a)])) });
/** Місце в осях транспорту: йде щознімка, бо з нього екран рахує, де людина. */
const LOCAL = new Set(['on', 'aisle', 'room', 'lash']);
const round = (v, k) => (Number.isFinite(v) ? Math.round(v * k) / k : null), text = (v, k) => (typeof v === 'number' ? `${round(v, k)}` : v === undefined ? undefined : JSON.stringify(v));

class Track {
  constructor() { this.all = new Map(); }
  /** Порівнює річ з останнім виглядом. view: [[поле, значення]], k: скільки знаків лишати в числах. */
  see(key, view, tick, k, soft = false) {
    let r = this.all.get(key); if (r?.at === tick) return r; const fresh = !r; if (!r) { r = { f: new Map(), born: tick }; this.all.set(key, r); } r.at = tick; const live = new Set();
    for (const [n, v] of view) { if (v === undefined || typeof v === 'function') continue; live.add(n); const q = r.f.get(n); if (soft && q && !fresh && !LOCAL.has(n) && typeof v === 'object' && v !== null && tick % 4) continue; const s = text(v, k); if (q ? q[0] !== s : true) r.f.set(n, [s, tick]); }
    for (const [n, q] of r.f) if (q[0] !== null && !live.has(n)) r.f.set(n, [null, tick]); return r;
  }
  /** Зміни від кроку since: рядок JSON або ''. */
  diff(r, id, since) { const set = [], gone = []; for (const [n, [s, t]] of r.f) if (t > since) { if (s !== null) set.push(`${JSON.stringify(n)}:${s}`); else if (since >= 0) gone.push(n); } return set.length || gone.length ? `[${JSON.stringify(id)},{${set.join()}}${gone.length ? `,${JSON.stringify(gone)}` : ''}]` : ''; }
  sweep(tick) { for (const [k, r] of this.all) if (tick - r.at > 400) this.all.delete(k); }
}

export class Host {
  /** map: ZoneMap; saved: збереження; key: пароль або порожньо; log: куди писати. */
  constructor({ map, saved = null, key = '', name = 'Шутан', log = () => {}, pvp = 'duel' }) {
    this.map = map; this.key = key; this.name = name; this.log = log; this.clients = new Set(); this.tick = 0; this.track = new Track(); this.past = []; this.accounts = new Map(saved?.accounts ?? []); this.kept = null;
    this.world = new World({ map }); this.world.online = true; this.world.rules = { pvp: Object.hasOwn(PVP, pvp) ? pvp : 'duel' }; if (saved?.world && !this.world.load(saved.world)) this.log('Збереження не підійшло, починаємо новий світ');
    for (const id of [...this.world.players.keys()]) this.world.leave(id); this.world.rewind = (p, fn) => this.rewind(p, fn);
  }
  save() { return { accounts: [...this.accounts], world: this.world.save() }; }

  // ---------- гравці ----------
  /** send: функція, що шле рядок; close: розірвати зв'язок. */
  connect(send, close = () => {}) { const c = { send, close, id: null, known: new Map(), whole: new Map(), broken: new Set(), ev: [], seen: 0, chatAt: 0 }; this.clients.add(c); return c; }
  receive(c, data) {
    let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.hi !== undefined) return this.enter(c, m); if (c.id === null) return; const p = this.world.players.get(c.id); if (!p) return;
    if (Array.isArray(m.i) && Array.isArray(m.i[1])) { const n0 = Number(m.i[0]) || 0, acts = Array.isArray(m.a) ? m.a.slice(0, 40) : []; if (Number.isFinite(m.s)) p.saw = m.s; m.i[1].slice(0, 30).forEach((a, i) => { if (p.queue.length < 90) p.queue.push({ n: n0 + i, I: readInput(a), acts: acts.filter((q) => q?.[0] === n0 + i && this.fair(q[1])).map((q) => q[1]) }); }); }
    if (m.now && this.fair(m.now)) this.world.action(c.id, m.now); // поява після смерті: руху ще нема
    if (typeof m.chat === 'string' && Date.now() - c.chatAt > 400) { c.chatAt = Date.now(); const s = m.chat.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 160); if (s) this.say(c, p, s); }
  }
  /** Чат: усім, а «/ф …» лише тим, хто в тій самій фракції. */
  say(c, p, s) {
    const own = /^\/(ф|f)(\s+|$)/i.exec(s), text = own ? s.slice(own[0].length) : s, side = p.union?.side; if (!text) return; if (own && !side) { c.ev.push({ type: 'chat', name: '', text: 'Ти ще не у фракції: «/ф» пише лише своїм', own: true }); return; }
    for (const q of this.clients) if (q.id !== null && (!own || this.world.players.get(q.id)?.union?.side === side)) q.ev.push({ type: 'chat', name: own ? `[${FACTIONS[side].name}] ${p.name}` : p.name, text, own: q === c }); this.log(own ? `[${side}] ${p.name}: ${text}` : `${p.name}: ${text}`);
  }
  /** Шматок голосу від гравця: роздає тим, хто його чує. Шум чують і зомбі. */
  hear(c, d) {
    if (c.id === null || d.length !== UP + BYTES || d[0] !== MARK) return; const w = this.world, p = w.players.get(c.id), now = Date.now() / 1000; if (!p?.alive || p.asleep > w.ticks) return; c.talk = Math.min(20, (c.talk ?? 20) + (now - (c.talkAt ?? now)) * 28); c.talkAt = now; if (c.talk < 1) return; c.talk--; // не більше, ніж говорить жива людина
    const radio = !!(d[1] & RADIO), out = routes(w, p, radio), a = numOf(c.id); p.voice = radio ? 2 : 1; p.voiceEnd = w.ticks + 0.35;
    for (const o of out) { const q = [...this.clients].find((k) => k.id === o.p.id); if (!q) continue; const m = new Uint8Array(DOWN + BYTES), v = numOf(o.via.id); m.set([MARK, o.how, d[2], d[3], a & 255, a >> 8, Math.round(o.k * 255), v & 255, v >> 8, 0]); m.set(d.subarray(UP), DOWN); q.send(m); }
    if ((p.voiceNoise ?? -9) > w.ticks) return; p.voiceNoise = w.ticks + 0.5; const l = loudness(unfold(d, UP)); if (l > 0.05) w.noise(p.x, p.z, VOICE.noise[0] + l * (VOICE.noise[1] - VOICE.noise[0]), p); for (const o of out) if (o.how === RADIO) w.noise(o.p.x, o.p.z, o.p.air?.quiet ? 0 : [2, 6, 12][(o.p.air?.vol ?? 2) - 1], o.p);
  }
  fair(a) { return a && typeof a === 'object' && typeof a.type === 'string' && a.type !== 'cheat'; }
  enter(c, m) {
    const no = (why) => { c.send(JSON.stringify({ no: why })); this.clients.delete(c); setTimeout(() => c.close(), 200); }; if (c.id !== null) return;
    if (m.hi !== PROTO) return no('Версія гри інша, ніж на сервері. Закрий гру й відкрий знову: вона оновиться сама'); if (this.key && m.key !== this.key) return no(m.key ? 'Пароль не підходить' : 'Потрібен пароль');
    const token = String(m.token ?? ''), name = String(m.name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18) || 'Сталкер'; if (token.length < 16 || token.length > 80) return no('Немає ключа гравця'); if ([...this.clients].filter((q) => q.id !== null).length >= NET.max) return no('Сервер повний');
    let acc = this.accounts.get(token); if (!acc) { let n = 1; const used = new Set([...this.accounts.values()].map((q) => q.id)); while (used.has(`g${n}`)) n++; acc = { id: `g${n}` }; this.accounts.set(token, acc); } acc.name = name;
    for (const q of [...this.clients]) if (q.id === acc.id) this.leave(q, 'Ти зайшов з іншого вікна'); const w = this.world, p = w.comeBack(acc.id) ?? w.addPlayer(acc.id, this.spawn()); Object.assign(p, { name, she: m.she ? 1 : 0, queue: [], ack: -1, turns: 0, mute: 0, saw: this.tick }); delete p.cheat; c.id = acc.id;
    c.send(JSON.stringify({ welcome: acc.id, name, server: this.name, tick: this.tick })); this.tell(`${name} заходить у Зону`); this.log(`+ ${name} (${this.online()})`);
  }
  /** Перший раз усі починають на дорозі до селища, трохи врозкид. */
  spawn() { const s = havensOf(this.map)[0]?.start; if (!s) return undefined; const n = this.accounts.size; return { ...s, x: s.x + (n % 3 - 1) * 1.4, z: s.z + Math.floor(n / 3) * 1.4 }; }
  online() { return [...this.clients].filter((q) => q.id !== null).length; }
  leave(c, why) { if (!this.clients.delete(c)) return; if (why) c.send(JSON.stringify({ no: why })); if (c.id === null) return; const p = this.world.players.get(c.id); this.world.leave(c.id); this.kept = null; if (p) { this.tell(`${p.name} виходить`); this.log(`- ${p.name} (${this.online()})`); } if (why) c.close(); }
  tell(text) { for (const q of this.clients) if (q.id !== null) q.ev.push({ type: 'chat', text }); }

  // ---------- світ ----------
  /** Один крок світу. Поки нікого немає, час стоїть. */
  step() {
    const w = this.world; if (!w.players.size) { w.drainEvents(); return; } w.step(TICK); this.tick++; for (const p of w.players.values()) if (p.voice && p.voiceEnd < w.ticks) p.voice = 0; for (const e of w.drainEvents()) this.route(e);
    if (this.tick % NET.every === 0) { this.remember(); for (const c of this.clients) if (c.id !== null) c.send(this.shot(c)); if (this.tick % 600 === 0) this.track.sweep(this.tick); }
  }
  route(e) {
    const own = e.player !== undefined && e.player !== null, all = !own || PUBLIC.has(e.type);
    for (const c of this.clients) { if (c.id === null) continue; if (own && e.player === c.id) { c.ev.push(e); continue; } if (!all) continue; const p = this.world.players.get(c.id); if (e.x === undefined || (p && Math.hypot(e.x - p.x, (e.z ?? p.z) - p.z) < (e.type === 'boom' || e.type === 'shot' || e.type === 'volley' ? 900 : 180)) || e.type === 'plane' || e.far) c.ev.push(e); }
  }
  /** Де хто стояв на останніх знімках: щоб куля летіла в те, що стрілець бачив на екрані. */
  remember() { const w = this.world; this.past.push([this.tick, [...w.zombies, ...w.animals, ...w.players.values()].map((o) => [o, o.x, o.y, o.z])]); if (this.past.length > 24) this.past.shift(); }
  rewind(p, fn) {
    const saw = Math.max(this.tick - 40, Math.min(this.tick, p.saw ?? this.tick)); let i = this.past.length - 1; while (i > 0 && this.past[i][0] > saw) i--; const A = this.past[i], B = this.past[i + 1]; if (!A || saw >= this.tick - 1) return fn();
    const k = B ? (saw - A[0]) / (B[0] - A[0]) : 0, to = B && new Map(B[1].map((q) => [q[0], q])), was = []; for (const [o, x, y, z] of A[1]) { if (o === p || o.state === 'dead' || o.alive === false || Math.hypot(o.x - x, o.z - z) > 6) continue; const b = to?.get(o); was.push([o, o.x, o.y, o.z, o.x = b ? x + (b[1] - x) * k : x, o.y = b ? y + (b[2] - y) * k : y, o.z = b ? z + (b[3] - z) * k : z]); }
    fn(); for (const [o, x, y, z, a, b, c] of was) if (o.x === a && o.y === b && o.z === c) { o.x = x; o.y = y; o.z = z; } else { o.x += x - a; o.y += y - b; o.z += z - c; }
  }

  // ---------- знімок ----------
  view(kind, o) {
    if (kind === 'p') return [...LOOKS.map((k) => [k, o[k]]), ['act', o.action?.type], ['deed', deedOf(o)], ['down', Math.ceil(o.down ?? 0)], ['ads', !!o.input?.ads || (o.input?.low === false && o.held !== null && !!hasItem(o, o.held) && !!ITEMS[hasItem(o, o.held).item].mag)], ...Object.entries(o.gear).map(([s, it]) => [`gear.${s}`, it && bare(it)])];
    if (kind === 'z') return Object.entries(o).filter(([k]) => !HIDE.z.has(k) && ((k !== 'cargo' && k !== 'pockets') || o.state === 'dead') && (o.side || (k !== 'tx' && k !== 'tz' && k !== 'vx' && k !== 'vz'))).map(([k, v]) => (k === 'face' ? [k, v && { id: v.id, kind: v.kind, name: v.name }] : k === 'attack' || k === 'load' || k === 'stun' ? [k, Math.round(Math.max(0, v) * 20) / 20] : k === 'deadFor' ? [k, Math.min(6, Math.round(v * 5) / 5)] : [k, v]));
    const H = HIDE[kind]; return Object.entries(o).filter(([k]) => !H?.has(k));
  }
  shot(c) {
    const w = this.world, p = w.players.get(c.id), t = this.tick, n = t / NET.every, e = {}, x = {}, now = new Set(), R = NET.reach;
    const put = (kind, id, o, k = 100) => {
      const key = `${kind}${id}`; now.add(key); const mine = kind === 'v' && o.uid === p.vehicle, known = c.known.get(key) ?? -1; if (known >= 0 && !mine && MOVES[kind] && Math.hypot(o.x - p.x, o.z - p.z) > NET.far && (n + (Number(id) || 0)) % 4) return;
      const r = this.track.see(key, this.view(kind, o), t, kind === 'v' ? 1e4 : k, !!MOVES[kind]), s = this.track.diff(r, id, known); c.known.set(key, t); if (s) (e[kind] ??= []).push(s);
    };
    const near = (o, r) => Math.abs(o.x - p.x) < r && Math.abs(o.z - p.z) < r;
    for (const z of w.zombies) if (near(z, R.z)) put('z', z.id, z); for (const a of w.animals) if (near(a, R.a)) put('a', a.id, a); for (const v of w.vehicles) if (near(v, R.v)) put('v', v.uid, v); for (const r of w.rides) if (near(r, RIDES[r.kind].air ? R.heli : R.r)) put('r', r.uid, r); for (const t of w.trains) if (near(t, R.t)) put('t', t.uid, t);
    for (const q of w.players.values()) if (q !== p && near(q, R.p)) put('p', q.id, q); for (const o of w.happen?.list ?? []) put('e', o.id, o);
    const slow = (kind, list, id) => { if ((n + 'fdohlb'.indexOf(kind)) % 4) { for (const key of c.known.keys()) if (key[0] === kind) now.add(key); if (kind === 'l') for (const o of list) if (o.fly && near(o, R.l)) put('l', o.id, o, 1e3); return; } for (const o of list) if (near(o, R[kind] + (c.known.has(kind + id(o)) ? 6 : 0))) put(kind, id(o), o, 1e3); };
    slow('l', w.loot.values(), (o) => o.id); slow('b', [...w.boxes.values()].filter((o) => !o.box?.startsWith?.('vault:') || !vaultTrouble(p, o.box.slice(6))), (o) => o.box); slow('f', w.fires, (o) => o.id); slow('d', w.beds, (o) => o.id); slow('o', w.forts, (o) => o.id); slow('h', w.homes, (o) => o.id);
    for (const key of c.known.keys()) if (!now.has(key)) { c.known.delete(key); (x[key[0]] ??= []).push(key.slice(1)); } // зникло або далеко
    // Речі, яких уже немає у світі, прибираємо одразу, а не за чергою
    for (const [kind, has] of [['l', (i) => w.loot.has(+i)], ['b', (i) => w.boxes.has(+i) || w.boxes.has(i)]]) for (const key of c.known.keys()) if (key[0] === kind && !has(key.slice(1))) { c.known.delete(key); (x[kind] ??= []).push(key.slice(1)); }
    const me = this.track.see(`me${p.id}`, Object.entries(p).filter(([k]) => !['input', 'queue', 'gear', 'turns', 'mute', 'ack', 'saw', 'cheat', 'voice', 'voiceEnd', 'voiceNoise'].includes(k)).concat(Object.entries(p.gear).map(([s, it]) => [`gear.${s}`, it])), t, 1e4), mine = this.track.diff(me, 0, c.meAt ?? -1); c.meAt = t;
    const W = []; for (const [k, every] of Object.entries(WHOLE)) { if (w[k] === undefined || (c.whole.has(k) && n % every)) continue; const s = JSON.stringify(k === 'time' ? round(w[k], 1e4) : wrap(w[k])); if (c.whole.get(k) !== s) { c.whole.set(k, s); W.push(`"${k}":${s}`); } }
    if (c.mended !== w.mended.size + [...w.mended.values()].reduce((s, n) => s + n, 0)) { c.mended = w.mended.size + [...w.mended.values()].reduce((s, n) => s + n, 0); for (const id of c.broken) if (!w.broken.has(id)) c.broken.delete(id); } // полагоджене вже не зламане: про це каже w.mended
    const b = []; if (c.broken.size !== w.broken.size) for (const id of w.broken) if (!c.broken.has(id)) { c.broken.add(id); b.push(id); }
    const out = [`"t":${t}`, `"k":${round(w.ticks ?? 0, 1e3)}`, `"ack":${p.ack ?? -1}`]; if (mine) out.push(`"me":${mine}`); if (Object.keys(e).length) out.push(`"e":{${Object.entries(e).map(([k, l]) => `"${k}":[${l.join()}]`).join()}}`); if (Object.keys(x).length) out.push(`"x":${JSON.stringify(x)}`); if (W.length) out.push(`"w":{${W.join()}}`); if (b.length) out.push(`"b":${JSON.stringify(b)}`);
    if (c.ev.length) { out.push(`"ev":${JSON.stringify(c.ev, (k, v) => (typeof v === 'number' ? round(v, 1000) : k === 'folk' && typeof v === 'object' ? undefined : v))}`); c.ev = []; }
    if (n % 20 === 0) out.push(`"who":${JSON.stringify([...w.players.values()].map((q) => ({ id: q.id, name: q.name, x: Math.round(q.x), z: Math.round(q.z), alive: q.alive })))}`); return `{${out.join()}}`;
  }
}
