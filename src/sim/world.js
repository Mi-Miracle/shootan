import { TICK, PLAYER, ZOMBIE, TIME, LOOT } from './config.js';
import { GEAR, ITEMS, FISTS, fitsAtt, rollLoot, weaponStats } from './items.js';
import { allItems, canPlace, cargoSize, containersOf, countItem, findSpace, hasItem, inside, makeItem, maxStack, mergeInto, putInCargo, search, takeItem } from './inventory.js';
import { rayCylinder, raySphere } from './physics.js';
import { makeRng, clamp, smoothstep } from './rng.js';
import { VEHICLES, carDistance, carTrouble, makeCar, pushFromCar, rayCar, stepCar, toWorld } from './vehicles.js';
import { generateWorld } from './worldgen.js';
import { alertZombie, makeZombie, separateZombies, stepZombie } from './zombies.js';

const NO_INPUT = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false };

/**
 * Уся логіка гри без графіки й без браузера. Той самий клас запрацює на Node-сервері:
 * гравці приходять через setInput / action, назад ідуть стан і події з drainEvents().
 */
export class World {
  constructor({ map = generateWorld(), seed = Math.floor(Math.random() * 1e9) } = {}) {
    this.map = map;
    this.rng = makeRng(seed);
    this.nextId = 1;
    this.time = TIME.startHour; // години від початку гри; день = time / 24
    this.players = new Map();
    this.zombies = [];
    this.loot = new Map();
    this.events = [];
    this.respawns = [];
    this.lootTimer = LOOT.respawnEvery;
    this.vehicles = map.carSpots.map((s) => makeCar(this, s, s.ready));
    map.lootSpots.forEach((s, i) => { if (this.rng.chance(s.chance)) this.spawnLootAt(i); });
    while (this.zombies.length < ZOMBIE.count) this.spawnZombie();
  }

  newId() { return this.nextId++; }
  emit(e) { this.events.push(e); }
  say(p, text) { this.emit({ type: 'say', player: p.id, text }); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  get hour() { return this.time % 24; }
  nightness() { const h = this.hour; return h < 12 ? 1 - smoothstep(4.5, 6.5, h) : smoothstep(19.5, 21.5, h); }
  make(item, count = 1, { ammo, mods } = {}) {
    const it = makeItem(this.newId(), item, count);
    if (ammo !== undefined) it.ammo = ammo;
    for (const m of mods ?? []) if (!it.att[ITEMS[m].att]) it.att[ITEMS[m].att] = makeItem(this.newId(), m);
    return it;
  }

  // ---------- гравці ----------
  addPlayer(id, saved) {
    const p = { id, input: { ...NO_INPUT } };
    this.players.set(id, p);
    this.respawn(p);
    if (saved) Object.assign(p, saved, { input: { ...NO_INPUT }, action: null, vehicle: null });
    return p;
  }

  respawn(p) {
    // Подалі від зомбі, щоб перші секунди були спокійні
    const quiet = this.map.spawns.filter((q) => !this.zombies.some((b) => b.state !== 'dead' && Math.hypot(b.x - q.x, b.z - q.z) < 55));
    const s = this.rng.pick(quiet.length ? quiet : this.map.spawns);
    Object.assign(p, {
      x: s.x, z: s.z, y: this.map.terrain.height(s.x, s.z), vx: 0, vy: 0, vz: 0, grounded: true, landing: 0,
      yaw: Math.atan2(s.x, s.z), pitch: 0, crouched: false, pace: 0, alive: true, vehicle: null,
      hp: 100, food: 75, water: 70, stamina: 100, winded: false, bleeding: 0, flashlight: false,
      gear: Object.fromEntries(Object.keys(GEAR).map((k) => [k, null])), hotbar: new Array(PLAYER.hotbar).fill(null), held: null,
      cool: 0, trigger: false, action: null, kills: 0, bornAt: this.time, cause: null,
    });
    for (const [slot, item] of Object.entries(PLAYER.start)) p.gear[slot] = this.make(item);
    this.stow(p, this.make('bandage')); this.stow(p, this.make('apple', 2));
  }

  setInput(id, input) { const p = this.players.get(id); if (p) p.input = { ...NO_INPUT, ...input }; }
  heldItem(p) { return p.held === null ? null : hasItem(p, p.held); }
  weaponOf(p) { const it = this.heldItem(p); return it && ITEMS[it.item].kind === 'weapon' ? weaponStats(it) : FISTS; }
  armorOf(p) { let a = 0; for (const g of Object.values(p.gear)) if (g) a += ITEMS[g.item].armor ?? 0; return Math.min(0.65, a); }
  quietness(p) { return ITEMS[p.gear.feet?.item]?.quiet ?? 1; }
  carOf(p) { return this.vehicles.find((v) => v.uid === p.vehicle) ?? null; }

  /** Одноразові дії гравця. Перевіряються тут, а не в клієнті. */
  action(id, a) {
    const p = this.players.get(id);
    if (!p) return;
    if (a.type === 'respawn') { if (!p.alive) { this.respawn(p); this.emit({ type: 'spawn', player: id }); } return; }
    if (!p.alive) return;
    switch (a.type) {
      case 'hot': { const uid = p.hotbar[a.i]; if (uid) this.useItem(p, uid); break; }
      case 'assign': if (a.i >= 0 && a.i < PLAYER.hotbar && hasItem(p, a.uid)) { p.hotbar = p.hotbar.map((u) => (u === a.uid ? null : u)); p.hotbar[a.i] = a.uid; } break;
      case 'reload': this.startReload(p); break;
      case 'use': this.useItem(p, a.uid); break;
      case 'holster': this.hold(p, null); break;
      case 'drop': this.put(p, a.uid ?? p.held, { kind: 'ground' }); break;
      case 'put': this.put(p, a.uid, a.to); break;
      case 'take': { const f = this.locate(p, a.uid); if (f && f.where.kind !== 'gear') this.takeItem(p, f); break; }
      case 'split': this.split(p, a.uid); break;
      case 'light': {
        const v = this.carOf(p);
        if (v) { if (v.att.battery) v.lights = !v.lights; } else p.flashlight = !p.flashlight;
        this.emit({ type: 'click', player: id }); break;
      }
      case 'horn': { const v = this.carOf(p); if (v?.att.battery) { this.noise(v.x, v.z, 90); this.emit({ type: 'horn', x: v.x, y: v.y, z: v.z }); } break; }
      case 'interact': this.interact(p); break;
    }
  }

  // ---------- інвентар ----------
  /** Усе, до чого гравець може дотягнутися: спорядження, земля поруч, машини. */
  locate(p, uid) {
    if (uid === null || uid === undefined) return null;
    for (const [slot, g] of Object.entries(p.gear)) if (g) { const r = search(g, uid, { kind: 'gear', slot }); if (r) return r; }
    for (const l of this.nearbyLoot(p)) { const r = search(l.it, uid, { kind: 'ground', loot: l }); if (r) return r; }
    for (const v of this.nearbyCars(p)) { const r = search(v, uid, null); if (r?.where) return r; }
    return null;
  }

  detach(p, { it, where }) {
    if (where.kind === 'gear') p.gear[where.slot] = null;
    else if (where.kind === 'ground') this.loot.delete(where.loot.id);
    else if (where.kind === 'att') { where.owner.att[where.slot] = null; this.fixMag(p, where.owner); }
    else where.owner.cargo.splice(where.owner.cargo.indexOf(it), 1);
  }

  // Зняли подовжений магазин: зайві набої повертаємо
  fixMag(p, w) {
    if (w.ammo === undefined) return;
    const s = weaponStats(w), extra = w.ammo - s.mag;
    if (extra > 0) { w.ammo = s.mag; this.giveOrDrop(p, this.make(s.ammo, extra)); }
  }

  /** Сам знаходить місце. true, якщо предмет повністю влаштовано. */
  stow(p, it, gear = true) {
    mergeInto(p, it);
    if (!it.count) return true;
    const d = ITEMS[it.item];
    if (gear) for (const s of d.slots ?? []) if (!p.gear[s]) { p.gear[s] = it; this.autoHot(p, it); return true; }
    if (it.cargo?.length) return false;
    for (const c of containersOf(p)) { const f = findSpace(c, it); if (f) { putInCargo(c, it, f.x, f.y, f.r); this.autoHot(p, it); return true; } }
    return false;
  }
  autoHot(p, it) {
    const d = ITEMS[it.item];
    if (!['weapon', 'medical'].includes(d.kind) || p.hotbar.includes(it.uid)) return;
    if (d.kind === 'medical' && p.hotbar.some((u) => u && hasItem(p, u)?.item === it.item)) return;
    const i = p.hotbar.indexOf(null); if (i >= 0) p.hotbar[i] = it.uid;
  }
  giveOrDrop(p, it) { if (!this.stow(p, it)) this.dropNear(p, it); }
  dropNear(p, it) {
    const r = this.rng.range(-0.5, 0.5), f = this.rng.range(0.7, 1.1);
    let x = p.x - Math.sin(p.yaw + r) * f, z = p.z - Math.cos(p.yaw + r) * f;
    if (!this.map.col.clear(p.x, p.y + 0.8, p.z, x, p.y + 0.8, z)) { x = p.x; z = p.z; }
    this.placeLoot(it, x, p.y + 0.8, z);
  }

  takeItem(p, f) {
    const { it, where } = f, before = it.count;
    // Спершу перевіряємо, чи влізе, потім від'єднуємо
    const probe = where.kind === 'ground' ? where.loot : null;
    this.detach(p, f);
    if (this.stow(p, it)) { this.emit({ type: 'pickup', player: p.id }); this.tidy(p); return; }
    if (probe) this.loot.set(probe.id, probe);
    else if (where.kind === 'cargo') where.owner.cargo.push(it);
    else where.owner.att[where.slot] = it;
    if (it.count < before) this.emit({ type: 'pickup', player: p.id });
    this.say(p, it.cargo?.length ? 'Спершу спорожни або звільни слот' : 'Немає місця в інвентарі');
  }

  put(p, uid, to) {
    const src = this.locate(p, uid);
    if (!src || !to) return;
    const { it } = src, d = ITEMS[it.item], done = () => { this.tidy(p); this.emit({ type: 'pickup', player: p.id }); };
    if (to.kind === 'ground') { if (src.where.kind === 'ground' || p.vehicle !== null) return; this.detach(p, src); this.dropNear(p, it); return done(); }
    if (to.kind === 'gear') {
      if (!d.slots?.includes(to.slot) || p.gear[to.slot] === it) return;
      const old = p.gear[to.slot];
      if (old && [...inside(old)].includes(it)) return;
      this.detach(p, src); p.gear[to.slot] = it; this.autoHot(p, it);
      if (old) {
        if (src.where.kind === 'gear' && ITEMS[old.item].slots.includes(src.where.slot)) p.gear[src.where.slot] = old;
        else if (src.where.kind === 'cargo' && !old.cargo?.length && [...allItems(p)].includes(src.where.owner) && canPlace(src.where.owner, old, it.cx, it.cy, it.cr)) putInCargo(src.where.owner, old, it.cx, it.cy, it.cr);
        else if (!this.stow(p, old, false)) this.dropNear(p, old);
      }
      return done();
    }
    const own = this.vehicles.find((v) => v.uid === to.owner && this.nearbyCars(p).includes(v)) ?? this.locate(p, to.owner)?.it;
    if (!own || own === it || [...inside(it)].includes(own)) return;
    if (to.kind === 'att') {
      if (!own.att || !fitsAtt(own, to.slot, it) || own.att[to.slot] === it) return;
      if (own.type && (own.driver !== null || Math.abs(own.speed) > 0.5)) return;
      const old = own.att[to.slot];
      this.detach(p, src); own.att[to.slot] = it;
      if (old) this.giveOrDrop(p, old);
      this.fixMag(p, own); this.emit({ type: 'click', player: p.id });
      return done();
    }
    if (to.kind !== 'cargo' || !cargoSize(own)) return;
    if (it.cargo?.length) { this.say(p, 'Спершу спорожни цю річ'); return; }
    if (!own.type && this.locate(p, own.uid).where.kind === 'cargo') return;
    const over = own.cargo.find((o) => o !== it && o.item === it.item && maxStack(o) > 1 && to.x >= o.cx && to.y >= o.cy && to.x < o.cx + ITEMS[o.item].size[o.cr ? 1 : 0] && to.y < o.cy + ITEMS[o.item].size[o.cr ? 0 : 1]);
    if (over) {
      const k = Math.min(it.count, maxStack(over) - over.count); if (!k) return;
      over.count += k; it.count -= k; if (!it.count) this.detach(p, src);
      return done();
    }
    if (!canPlace(own, it, to.x, to.y, to.r)) return;
    this.detach(p, src); putInCargo(own, it, to.x, to.y, to.r); done();
  }

  split(p, uid) {
    const f = this.locate(p, uid);
    if (!f || f.it.count < 2) return;
    const n = Math.floor(f.it.count / 2), half = this.make(f.it.item, n);
    const owners = f.where.kind === 'cargo' ? [f.where.owner, ...containersOf(p)] : containersOf(p);
    for (const c of owners) { const s = findSpace(c, half); if (s) { f.it.count -= n; putInCargo(c, half, s.x, s.y, s.r); return; } }
    this.say(p, 'Немає місця, щоб розділити');
  }

  /** Після будь-якого переміщення прибирає посилання на те, чого вже немає. */
  tidy(p) {
    const have = new Set(); for (const it of allItems(p)) have.add(it.uid);
    p.hotbar = p.hotbar.map((u) => (have.has(u) ? u : null));
    if (p.held !== null && !have.has(p.held)) this.hold(p, null);
    if (p.action && !have.has(p.action.uid)) p.action = null;
  }

  hold(p, uid) {
    if (p.held === uid) return;
    p.held = uid; p.action = null; p.cool = Math.max(p.cool, 0.35); this.emit({ type: 'equip', player: p.id });
  }

  useItem(p, uid) {
    const f = this.locate(p, uid); if (!f) return;
    const { it } = f, d = ITEMS[it.item], mine = !!hasItem(p, uid);
    if (d.kind === 'weapon') {
      if (!mine) { this.takeItem(p, f); if (!hasItem(p, uid)) return; }
      this.hold(p, p.held === uid ? null : uid); return;
    }
    if (d.kind === 'wear') { if (f.where.kind !== 'gear') this.put(p, uid, { kind: 'gear', slot: d.slots[0] }); return; }
    if (d.kind === 'att') {
      const w = this.heldItem(p) ?? [...allItems(p)].find((o) => o.att && fitsAtt(o, d.att, it));
      if (w?.att && fitsAtt(w, d.att, it)) this.put(p, uid, { kind: 'att', owner: w.uid, slot: d.att }); else this.say(p, 'Немає зброї, до якої це підходить');
      return;
    }
    if (d.kind === 'part') {
      const v = this.nearbyCars(p)[0], slot = v && Object.keys(v.att).find((s) => !v.att[s] && fitsAtt(v, s, it));
      if (slot) this.put(p, uid, { kind: 'att', owner: v.uid, slot }); else this.say(p, v ? 'Тут уже все встановлено' : 'Підійди до автомобіля');
      return;
    }
    if (!d.time || p.action) return;
    if (!mine) { this.takeItem(p, f); if (!hasItem(p, uid)) return; }
    if (d.kind === 'service' && !this.nearbyCars(p).length) { this.say(p, 'Підійди до автомобіля'); return; }
    p.action = { type: 'use', uid, item: it.item, t: 0, dur: d.time };
    this.emit({ type: 'use', player: p.id, kind: d.kind });
  }

  startReload(p) {
    const s = this.heldItem(p), def = this.weaponOf(p);
    if (p.action || p.vehicle !== null || !def.mag || s.ammo >= def.mag) return;
    if (!countItem(p, def.ammo)) { this.say(p, `Немає набоїв: ${ITEMS[def.ammo].name}`); return; }
    p.action = { type: 'reload', uid: s.uid, t: 0, dur: def.reload };
    this.emit({ type: 'reload', player: p.id, dur: def.reload });
  }

  finishAction(p) {
    const a = p.action; p.action = null;
    const it = hasItem(p, a.uid);
    if (!it) return;
    if (a.type === 'reload') { const def = weaponStats(it); it.ammo += takeItem(p, def.ammo, def.mag - it.ammo); this.tidy(p); return; }
    const d = ITEMS[it.item];
    if (d.kind === 'service') {
      const v = this.nearbyCars(p)[0]; if (!v) return;
      if (d.fuel) v.fuel = Math.min(VEHICLES[v.type].tank, v.fuel + d.fuel); else v.hp = Math.min(100, v.hp + d.repair);
      this.say(p, d.fuel ? `У баку ${Math.round(v.fuel)} л` : `Стан автомобіля: ${Math.round(v.hp)}%`);
    }
    p.food = clamp(p.food + (d.food ?? 0), 0, 100);
    p.water = clamp(p.water + (d.water ?? 0), 0, 100);
    p.hp = clamp(p.hp + (d.heal ?? 0), 0, 100);
    if (d.stopBleed) p.bleeding = 0;
    if (!--it.count) this.detach(p, this.locate(p, it.uid));
    this.tidy(p);
  }

  // ---------- взаємодія ----------
  nearbyCars(p) { return this.vehicles.filter((v) => p.vehicle === v.uid || (Math.abs(p.y - v.y) < 2 && carDistance(v, p.x, p.z) < 1.9)).sort((a, b) => carDistance(a, p.x, p.z) - carDistance(b, p.x, p.z)); }

  /** На що дивиться гравець. Клієнт бере це для підказки. */
  findInteract(p) {
    if (p.vehicle !== null) return { kind: 'exit' };
    const eye = p.y + (p.crouched ? PLAYER.crouchEye : PLAYER.eye), cp = Math.cos(p.pitch);
    const dx = -Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cp;
    let best = null, score = 0.86;
    const test = (kind, ref, x, y, z, reach) => {
      const vx = x - p.x, vy = y - eye, vz = z - p.z, d = Math.hypot(vx, vy, vz);
      if (d > reach) return;
      const dot = (vx * dx + vy * dy + vz * dz) / (d || 1);
      if (dot > score) { score = dot; best = { kind, ref }; }
    };
    for (const l of this.loot.values()) if (Math.abs(l.x - p.x) < 3 && Math.abs(l.z - p.z) < 3) test('loot', l, l.x, l.y + 0.08, l.z, PLAYER.reach);
    if (best) return best;
    for (const w of this.map.wells) test('well', w, w.x, w.y + 0.8, w.z, 3);
    for (const w of this.map.pumps) test('pump', w, w.x, w.y + 1.1, w.z, 2.6);
    if (best) return best;
    for (const v of this.vehicles) { const t = rayCar(v, p.x, eye, p.z, dx, dy, dz); if (t !== null && t < 2.6) return { kind: 'car', ref: v }; }
    return null;
  }

  interact(p) {
    const f = this.findInteract(p);
    if (!f || p.action) return;
    if (f.kind === 'exit') return this.leaveCar(p);
    if (f.kind === 'car') return this.enterCar(p, f.ref);
    if (f.kind === 'well') {
      if (p.water > 99) return;
      p.water = Math.min(100, p.water + 20); this.emit({ type: 'use', player: p.id, kind: 'drink' }); p.cool = 0.5;
      return;
    }
    if (f.kind === 'pump') {
      const v = this.vehicles.filter((c) => carDistance(c, f.ref.x, f.ref.z) < 6).sort((a, b) => carDistance(a, f.ref.x, f.ref.z) - carDistance(b, f.ref.x, f.ref.z))[0];
      if (!v) { this.say(p, 'Під\'їдь автомобілем до колонки'); return; }
      v.fuel = VEHICLES[v.type].tank; this.say(p, `Повний бак: ${v.fuel} л`); this.emit({ type: 'use', player: p.id, kind: 'service' });
      return;
    }
    this.takeItem(p, { it: f.ref.it, where: { kind: 'ground', loot: f.ref } });
  }

  enterCar(p, v) {
    if (v.driver !== null) return;
    v.driver = p.id; v.settled = false; p.vehicle = v.uid; p.crouched = false; p.vx = p.vz = p.vy = 0; this.hold(p, null);
    this.emit({ type: 'enter', player: p.id, x: v.x, y: v.y, z: v.z }); const t = carTrouble(v); if (t) this.say(p, t);
  }
  leaveCar(p) {
    const v = this.carOf(p); p.vehicle = null;
    if (!v) return;
    v.driver = null; v.throttle = 0;
    const d = VEHICLES[v.type], side = d.wid / 2 + 0.55;
    for (const [lx, lz] of [[-side, 0], [side, 0], [0, d.len / 2 + 0.6], [0, -d.len / 2 - 0.6]]) {
      const [x, z] = toWorld(v, lx, lz);
      if (!this.map.col.clear(v.x, v.y + 1.1, v.z, x, v.y + 1.1, z)) continue;
      p.x = x; p.z = z; break;
    }
    p.y = Math.max(this.map.terrain.height(p.x, p.z), v.y); p.grounded = false; p.vy = 0;
    if (Math.abs(v.speed) > 7) this.hurt(p, (Math.abs(v.speed) - 7) * 3.5, 'fall');
    this.emit({ type: 'enter', player: p.id, x: v.x, y: v.y, z: v.z });
  }

  /** Речі на відстані руки, для списку «Поруч». */
  nearbyLoot(p) {
    const out = [];
    for (const l of this.loot.values()) if (Math.abs(l.x - p.x) < 3 && Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) < PLAYER.reach && this.map.col.clear(p.x, p.y + 1, p.z, l.x, l.y + 0.15, l.z)) out.push(l);
    return out;
  }

  // ---------- шкода ----------
  hurt(p, dmg, cause, bleed = false, from = null) {
    if (!p.alive) return;
    if (cause === 'zombie') {
      const a = this.armorOf(p), v = this.carOf(p);
      dmg *= 1 - a; if (bleed && this.rng.chance(a)) bleed = false;
      if (v) { v.hp = Math.max(0, v.hp - dmg * 0.4); dmg *= 0.4; bleed = false; this.emit({ type: 'thump', x: v.x, y: v.y + 1, z: v.z }); }
    }
    p.hp -= dmg;
    if (bleed) p.bleeding = Math.min(3, p.bleeding + 1);
    this.emit({ type: 'hurt', player: p.id, dmg, x: from?.x, z: from?.z });
    if (p.hp <= 0) this.kill(p, cause);
  }

  kill(p, cause) {
    if (p.vehicle !== null) this.leaveCar(p);
    p.hp = 0; p.alive = false; p.cause = cause; p.action = null; p.held = null; p.diedAt = this.time;
    for (const [slot, g] of Object.entries(p.gear)) {
      p.gear[slot] = null;
      if (g) this.placeLoot(g, p.x + this.rng.range(-0.9, 0.9), p.y + 0.6, p.z + this.rng.range(-0.9, 0.9));
    }
    this.emit({ type: 'death', player: p.id, cause });
  }

  stepPlayer(p, dt) {
    const I = p.input, c = PLAYER;
    if (!p.alive) { p.pace = 0; return; }
    p.yaw = I.yaw; p.pitch = clamp(I.pitch, -1.54, 1.54);
    let sprint = false;
    const v = p.vehicle === null ? null : this.carOf(p);
    if (v) {
      p.x = v.x; p.y = v.y; p.z = v.z; p.vx = p.vy = p.vz = 0; p.pace = 0; p.grounded = true; p.stamina = Math.min(100, p.stamina + c.staminaRegen * dt);
    } else {
      p.vehicle = null;
      const wading = p.y < -0.9;
      if (I.crouch && !p.crouched) p.crouched = true;
      else if (!I.crouch && p.crouched && this.map.col.clear(p.x, p.y + 0.9, p.z, p.x, p.y + c.height, p.z)) p.crouched = false;

      let { mx, mz } = I;
      const l = Math.hypot(mx, mz);
      if (l > 1) { mx /= l; mz /= l; }
      const moving = l > 0.1;
      if (p.stamina <= 0) p.winded = true; else if (p.stamina > 25) p.winded = false;
      sprint = I.sprint && moving && mz > 0.3 && !p.crouched && !p.winded && !I.ads && !wading && p.action?.type !== 'use';
      let speed = wading ? c.swim : p.crouched ? c.crouch : sprint ? c.sprint : c.walk;
      if (I.ads || p.action) speed *= 0.62;
      if (p.hp < 25) speed *= 0.85;
      p.stamina = clamp(p.stamina + (sprint ? -c.staminaDrain : moving ? c.staminaRegen * 0.7 : c.staminaRegen) * dt, 0, 100);

      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      const wx = (mx * cos - mz * sin) * speed, wz = (-mx * sin - mz * cos) * speed;
      const k = Math.min(1, dt * (p.grounded ? 11 : 2.2));
      p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k;
      if (I.jump && p.grounded && !p.crouched && !wading && p.stamina > 8) { p.vy = c.jump; p.grounded = false; p.stamina -= 8; }

      const ox = p.x, oz = p.z;
      this.map.col.move(p, c.radius, p.crouched ? c.crouchHeight : c.height, c.step, c.gravity, dt);
      for (const q of this.vehicles) if (Math.abs(q.x - p.x) < 4 && Math.abs(q.z - p.z) < 4) pushFromCar(q, p, c.radius);
      if (p.y < -1.3) { p.y = -1.3; p.vy = 0; p.grounded = true; }
      p.pace = Math.hypot(p.x - ox, p.z - oz) / dt;
      if (p.landing > 9.5) this.hurt(p, (p.landing - 9.5) * 13, 'fall');
      if (!p.alive) return;
    }

    const effort = sprint ? 1.8 : 1;
    p.food = Math.max(0, p.food - c.foodPerSec * effort * dt);
    p.water = Math.max(0, p.water - c.waterPerSec * effort * dt);
    let dh = 0, cause = 'starve';
    if (!p.food) dh -= c.starvePerSec;
    if (!p.water) { dh -= c.starvePerSec; cause = 'thirst'; }
    if (p.bleeding) { dh -= c.bleedPerSec * p.bleeding; cause = 'bleed'; }
    if (!dh && p.food > 45 && p.water > 45) dh = c.regenPerSec;
    p.hp = Math.min(100, p.hp + dh * dt);
    if (p.hp <= 0) { this.kill(p, cause); return; }

    if (p.action && (p.action.t += dt) >= p.action.dur) this.finishAction(p);
    p.cool -= dt;
    if (p.vehicle === null) this.stepWeapon(p, sprint);
  }

  stepWeapon(p, sprint) {
    const I = p.input, fresh = I.fire && !p.trigger;
    p.trigger = I.fire;
    if (!I.fire || p.cool > 0 || p.action) return;
    const def = this.weaponOf(p);
    if (!def.auto && !def.melee && !fresh) return;
    const s = this.heldItem(p);
    if (def.mag) {
      if (s.ammo <= 0) { if (fresh) { this.emit({ type: 'empty', player: p.id }); this.startReload(p); } return; }
      s.ammo--;
    } else if (p.stamina < 6) return; else p.stamina -= def.tire;
    p.cool = def.rate;

    const eye = p.y + (p.crouched ? PLAYER.crouchEye : PLAYER.eye);
    let spread = def.melee ? 0 : def.spread;
    if (!def.melee && !def.fixedSpread) spread *= (I.ads ? 1 : 3) * (sprint ? 2 : p.pace > 1 ? 1.5 : 1) * (p.crouched ? 0.75 : 1);
    if (def.mag && !I.ads && !def.fixedSpread) spread = Math.max(spread, 1.2);
    const hits = [];
    for (let i = 0; i < (def.pellets ?? 1); i++) {
      const a = this.rng.range(0, Math.PI * 2), r = Math.sqrt(this.rng.next()) * spread * Math.PI / 180;
      const yaw = p.yaw + Math.cos(a) * r, pitch = p.pitch + Math.sin(a) * r, cp = Math.cos(pitch);
      hits.push(this.trace(p, p.x, eye, p.z, -Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp, def));
    }
    this.emit({ type: def.melee ? 'melee' : 'shot', player: p.id, item: s && def !== FISTS ? s.item : 'fists', quiet: s?.att?.muzzle?.item === 'silencer', kick: def.kick, x: p.x, y: eye, z: p.z, hits });
    this.noise(p.x, p.z, def.noise);
  }

  trace(p, x, y, z, dx, dy, dz, def) {
    const max = def.range ?? 320;
    const wall = this.map.col.raycast(x, y, z, dx, dy, dz, max);
    let t = wall ? wall.t : max, kind = wall?.kind ?? null, victim = null, head = false, car = null;
    for (const v of this.vehicles) { const h = rayCar(v, x, y, z, dx, dy, dz); if (h !== null && h < t) { t = h; kind = 'metal'; car = v; } }
    for (const b of this.zombies) {
      if (b.state === 'dead') continue;
      const fx = b.x - x, fz = b.z - z, along = fx * dx + fz * dz;
      if (along < -1 || along > t + 1) continue;
      const th = raySphere(x, y, z, dx, dy, dz, b.x, b.y + 1.6, b.z, 0.19);
      const tb = rayCylinder(x, y, z, dx, dy, dz, { x: b.x, z: b.z, r: def.melee ? 0.55 : 0.31, minY: b.y, maxY: b.y + 1.47 });
      if (th !== null && th < t && (tb === null || th <= tb + 0.15)) { t = th; victim = b; head = true; kind = 'flesh'; }
      else if (tb !== null && tb < t) { t = tb; victim = b; head = false; kind = 'flesh'; }
    }
    if (victim) {
      const drop = def.melee ? 1 : clamp(1.15 - t / (def.pellets ? 45 : 400), 0.25, 1);
      this.hurtZombie(victim, def.damage * drop * (head ? 3 : 1), p, dx, dz, def.melee);
    } else if (car && !def.melee) car.hp = Math.max(0, car.hp - def.damage * 0.06);
    return { x: x + dx * t, y: y + dy * t, z: z + dz * t, kind, head, dead: victim?.state === 'dead' };
  }

  hurtZombie(z, dmg, p, dx, dz, melee) {
    if (z.state === 'dead') return;
    z.hp -= dmg; z.stun = melee ? 0.5 : 0.28; z.vx += dx * 2.5; z.vz += dz * 2.5;
    if (melee) z.attack = 0;
    if (z.hp > 0) { if (p.id !== null) { z.state = 'chase'; z.target = p.id; z.lost = 0; z.tx = p.x; z.tz = p.z; } return; }
    z.state = 'dead'; z.deadFor = 0; p.kills++;
    this.respawns.push(ZOMBIE.respawnTime);
    this.emit({ type: 'zdeath', id: z.id, x: z.x, y: z.y, z: z.z });
    if (this.rng.chance(0.28)) { const l = rollLoot('home', this.rng); this.placeLoot(this.make(l.item, l.count, l), z.x + 0.5, z.y + 0.6, z.z); }
  }

  noise(x, z, r) {
    for (const b of this.zombies) if (b.state !== 'chase' && Math.hypot(b.x - x, b.z - z) < r) alertZombie(b, x + this.rng.range(-4, 4), z + this.rng.range(-4, 4));
  }

  // ---------- лут і зомбі ----------
  placeLoot(it, x, y, z, spot = -1) {
    if (spot < 0) {
      let g = this.map.terrain.height(x, z);
      for (const c of this.map.col.near(x, z, 0.1)) if (!c.cyl && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && c.maxY <= y + 0.05) g = Math.max(g, c.maxY);
      y = g;
    }
    const l = { it, id: it.uid, x, y, z, rot: this.rng.range(0, 6.28), spot };
    this.loot.set(l.id, l);
    return l;
  }

  spawnLootAt(i) { const s = this.map.lootSpots[i], l = rollLoot(s.table, this.rng); this.placeLoot(this.make(l.item, l.count, l), s.x, s.y, s.z, i); }

  farFromPlayers(x, z, d) { for (const p of this.players.values()) if (Math.hypot(p.x - x, p.z - z) < d) return false; return true; }

  spawnZombie() {
    for (let i = 0; i < 40; i++) {
      const inTown = this.rng.chance(0.75);
      const p = this.rng.pick(this.map.places.filter((q) => q.kind !== 'cabin'));
      const a = this.rng.range(0, 6.28), r = this.rng.range(4, p.r + 10);
      const x = inTown ? p.x + Math.cos(a) * r : this.rng.range(-380, 380), z = inTown ? p.z + Math.sin(a) * r : this.rng.range(-380, 380);
      if (this.map.terrain.height(x, z) < 1.5 || !this.farFromPlayers(x, z, 85) || this.map.col.near(x, z, 0.8).some((c) => c.cyl
        ? Math.hypot(c.x - x, c.z - z) < c.r + 0.5
        : x > c.minX - 0.5 && x < c.maxX + 0.5 && z > c.minZ - 0.5 && z < c.maxZ + 0.5)) continue;
      this.zombies.push(makeZombie(this, x, z));
      return true;
    }
    return false;
  }

  step(dt = TICK) {
    this.time += dt / TIME.secondsPerHour;
    for (const v of this.vehicles) stepCar(this, v, dt);
    for (const p of this.players.values()) this.stepPlayer(p, dt);
    for (const z of this.zombies) stepZombie(this, z, dt);
    const live = this.zombies.filter((z) => z.state !== 'dead');
    separateZombies(live);
    for (const v of this.vehicles) for (const z of live) if (Math.abs(z.x - v.x) < 4 && Math.abs(z.z - v.z) < 4) pushFromCar(v, z, ZOMBIE.radius);
    for (const p of this.players.values()) if (p.alive && p.vehicle === null) for (const z of live) {
      if (Math.abs(p.y - z.y) > 1.6) continue;
      const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 0.75) { z.x = p.x + dx / d * 0.75; z.z = p.z + dz / d * 0.75; }
    }
    this.zombies = this.zombies.filter((z) => z.state !== 'dead' || z.deadFor < ZOMBIE.corpseTime);
    for (let i = this.respawns.length - 1; i >= 0; i--) if ((this.respawns[i] -= dt) < 0 && this.spawnZombie()) this.respawns.splice(i, 1);
    if ((this.lootTimer -= dt) < 0) {
      this.lootTimer = LOOT.respawnEvery;
      const taken = new Set([...this.loot.values()].map((l) => l.spot)), i = this.rng.int(0, this.map.lootSpots.length - 1), s = this.map.lootSpots[i];
      if (!taken.has(i) && taken.size < this.map.lootSpots.length * 0.65 && this.farFromPlayers(s.x, s.z, LOOT.safeDistance)) this.spawnLootAt(i);
    }
  }

  // ---------- збереження ----------
  save() {
    const players = [...this.players.values()].map(({ input, action, ...p }) => p);
    return { v: 2, seed: this.map.cfg.seed, time: this.time, nextId: this.nextId, players, loot: [...this.loot.values()], vehicles: this.vehicles.map((v) => ({ ...v, driver: null, speed: 0, vx: 0, vz: 0 })) };
  }

  load(data) {
    if (data?.v !== 2 || data.seed !== this.map.cfg.seed) return false;
    this.time = data.time;
    this.loot = new Map(data.loot.map((l) => [l.id, l]));
    this.vehicles = data.vehicles;
    this.nextId = Math.max(data.nextId, this.nextId);
    for (const p of data.players) {
      const q = this.addPlayer(p.id, p), car = p.vehicle !== null && this.vehicles.find((v) => v.uid === p.vehicle);
      if (car) { q.vehicle = car.uid; this.leaveCar(q); }
    }
    this.zombies = this.zombies.filter((z) => this.farFromPlayers(z.x, z.z, 30));
    return true;
  }
}
