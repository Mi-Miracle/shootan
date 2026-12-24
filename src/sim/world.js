import { TICK, PLAYER, ZOMBIE, TIME, LOOT } from './config.js';
import { ITEMS, FISTS, rollLoot } from './items.js';
import { addStack, countItem, makeSlots, moveSlot, takeItem } from './inventory.js';
import { rayCylinder, raySphere } from './physics.js';
import { makeRng, clamp, smoothstep } from './rng.js';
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
    map.lootSpots.forEach((s, i) => { if (this.rng.chance(s.chance)) this.spawnLootAt(i); });
    while (this.zombies.length < ZOMBIE.count) this.spawnZombie();
  }

  newId() { return this.nextId++; }
  emit(e) { this.events.push(e); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  get hour() { return this.time % 24; }
  nightness() { const h = this.hour; return h < 12 ? 1 - smoothstep(4.5, 6.5, h) : smoothstep(19.5, 21.5, h); }

  // ---------- гравці ----------
  addPlayer(id, saved) {
    const p = { id, input: { ...NO_INPUT } };
    this.players.set(id, p);
    this.respawn(p);
    if (saved) Object.assign(p, saved, { input: { ...NO_INPUT }, action: null });
    return p;
  }

  respawn(p) {
    // Подалі від зомбі, щоб перші секунди були спокійні
    const quiet = this.map.spawns.filter((q) => !this.zombies.some((b) => b.state !== 'dead' && Math.hypot(b.x - q.x, b.z - q.z) < 55));
    const s = this.rng.pick(quiet.length ? quiet : this.map.spawns);
    Object.assign(p, {
      x: s.x, z: s.z, y: this.map.terrain.height(s.x, s.z), vx: 0, vy: 0, vz: 0, grounded: true, landing: 0,
      yaw: Math.atan2(s.x, s.z), pitch: 0, crouched: false, pace: 0, alive: true,
      hp: 100, food: 75, water: 70, stamina: 100, winded: false, bleeding: 0, flashlight: false,
      slots: makeSlots(PLAYER.baseSlots), backpack: false, equipped: 2, cool: 0, trigger: false, action: null,
      kills: 0, bornAt: this.time, cause: null,
    });
    addStack(p.slots, { item: 'bandage', count: 1 });
    addStack(p.slots, { item: 'apple', count: 2 });
  }

  setInput(id, input) { const p = this.players.get(id); if (p) p.input = { ...NO_INPUT, ...input }; }

  weaponOf(p) { const s = p.slots[p.equipped]; return s && ITEMS[s.item].kind === 'weapon' ? ITEMS[s.item] : FISTS; }

  /** Одноразові дії гравця. Перевіряються тут, а не в клієнті. */
  action(id, a) {
    const p = this.players.get(id);
    if (!p) return;
    if (a.type === 'respawn') { if (!p.alive) { this.respawn(p); this.emit({ type: 'spawn', player: id }); } return; }
    if (!p.alive) return;
    const slotOk = (i) => Number.isInteger(i) && i >= 0 && i < p.slots.length;
    switch (a.type) {
      case 'equip':
        if (slotOk(a.slot) && a.slot < PLAYER.hotbar && a.slot !== p.equipped) { p.equipped = a.slot; p.action = null; p.cool = Math.max(p.cool, 0.35); this.emit({ type: 'equip', player: id }); }
        break;
      case 'reload': this.startReload(p); break;
      case 'use': if (slotOk(a.slot)) this.startUse(p, a.slot); break;
      case 'drop': if (slotOk(a.slot)) this.dropSlot(p, a.slot); break;
      case 'move': if (slotOk(a.from) && slotOk(a.to)) { p.action = null; moveSlot(p.slots, a.from, a.to); } break;
      case 'light': p.flashlight = !p.flashlight; this.emit({ type: 'click', player: id }); break;
      case 'interact': this.interact(p); break;
      case 'take': {
        const l = this.loot.get(a.id);
        if (l && !p.action && Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) < PLAYER.reach) this.take(p, l);
        break;
      }
    }
  }

  startReload(p) {
    const s = p.slots[p.equipped], def = this.weaponOf(p);
    if (p.action || !def.mag || s.ammo >= def.mag) return;
    if (!countItem(p.slots, def.ammo)) { this.emit({ type: 'say', player: p.id, text: `Немає набоїв: ${ITEMS[def.ammo].name}` }); return; }
    p.action = { type: 'reload', slot: p.equipped, t: 0, dur: def.reload };
    this.emit({ type: 'reload', player: p.id, dur: def.reload });
  }

  startUse(p, slot) {
    const s = p.slots[slot];
    if (!s || p.action) return;
    const def = ITEMS[s.item];
    if (def.kind === 'weapon') {
      if (slot < PLAYER.hotbar) this.action(p.id, { type: 'equip', slot });
      else { moveSlot(p.slots, slot, p.equipped); this.emit({ type: 'equip', player: p.id }); }
    } else if (def.kind === 'bag') {
      if (p.backpack) return;
      p.slots[slot] = null; this.wearBackpack(p);
    } else if (def.time) {
      p.action = { type: 'use', slot, item: s.item, t: 0, dur: def.time };
      this.emit({ type: 'use', player: p.id, kind: def.kind });
    }
  }

  wearBackpack(p) {
    p.backpack = true;
    while (p.slots.length < PLAYER.backpackSlots) p.slots.push(null);
    this.emit({ type: 'say', player: p.id, text: 'Рюкзак надягнуто: більше місця' });
  }

  finishAction(p) {
    const a = p.action; p.action = null;
    const s = p.slots[a.slot];
    if (a.type === 'reload') {
      const def = s && ITEMS[s.item];
      if (def?.mag) s.ammo += takeItem(p.slots, def.ammo, def.mag - s.ammo);
      return;
    }
    if (!s || s.item !== a.item) return;
    const def = ITEMS[s.item];
    p.food = clamp(p.food + (def.food ?? 0), 0, 100);
    p.water = clamp(p.water + (def.water ?? 0), 0, 100);
    p.hp = clamp(p.hp + (def.heal ?? 0), 0, 100);
    if (def.stopBleed) p.bleeding = 0;
    if (!--s.count) p.slots[a.slot] = null;
  }

  dropSlot(p, slot) {
    const s = p.slots[slot];
    if (!s) return;
    p.slots[slot] = null; p.action = null;
    const f = 0.9, r = this.rng.range(-0.3, 0.3);
    let x = p.x - Math.sin(p.yaw + r) * f, z = p.z - Math.cos(p.yaw + r) * f;
    if (!this.map.col.clear(p.x, p.y + 0.8, p.z, x, p.y + 0.8, z)) { x = p.x; z = p.z; }
    this.placeLoot(s, x, p.y + 0.8, z);
    this.emit({ type: 'pickup', player: p.id });
  }

  /** На що дивиться гравець: предмет або криниця. Клієнт бере це для підказки. */
  findInteract(p) {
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
    if (!best) for (const w of this.map.wells) test('well', w, w.x, w.y + 0.8, w.z, 3);
    return best;
  }

  interact(p) {
    const f = this.findInteract(p);
    if (!f || p.action) return;
    if (f.kind === 'well') {
      if (p.water > 99) return;
      p.water = Math.min(100, p.water + 20); this.emit({ type: 'use', player: p.id, kind: 'drink' }); p.cool = 0.5;
      return;
    }
    this.take(p, f.ref);
  }

  /** Речі на відстані руки, для списку «Поруч». */
  nearbyLoot(p) {
    return [...this.loot.values()].filter((l) => Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) < PLAYER.reach
      && this.map.col.clear(p.x, p.y + 1, p.z, l.x, l.y + 0.15, l.z));
  }

  take(p, l) {
    if (l.item === 'backpack' && !p.backpack) { this.loot.delete(l.id); this.wearBackpack(p); return; }
    const stack = { item: l.item, count: l.count };
    if (l.ammo !== undefined) stack.ammo = l.ammo;
    const left = addStack(p.slots, stack);
    if (left === l.count) { this.emit({ type: 'say', player: p.id, text: 'Немає місця в інвентарі' }); return; }
    if (left) l.count = left; else this.loot.delete(l.id);
    this.emit({ type: 'pickup', player: p.id });
  }

  hurt(p, dmg, cause, bleed = false, from = null) {
    if (!p.alive) return;
    p.hp -= dmg;
    if (bleed) p.bleeding = Math.min(3, p.bleeding + 1);
    this.emit({ type: 'hurt', player: p.id, dmg, x: from?.x, z: from?.z });
    if (p.hp <= 0) this.kill(p, cause);
  }

  kill(p, cause) {
    p.hp = 0; p.alive = false; p.cause = cause; p.action = null; p.diedAt = this.time;
    for (let i = 0; i < p.slots.length; i++) {
      const s = p.slots[i]; p.slots[i] = null;
      if (s) this.placeLoot(s, p.x + this.rng.range(-0.8, 0.8), p.y + 0.6, p.z + this.rng.range(-0.8, 0.8));
    }
    this.emit({ type: 'death', player: p.id, cause });
  }

  stepPlayer(p, dt) {
    const I = p.input, c = PLAYER;
    if (!p.alive) { p.pace = 0; return; }
    p.yaw = I.yaw; p.pitch = clamp(I.pitch, -1.54, 1.54);
    const wading = p.y < -0.9;
    if (I.crouch && !p.crouched) p.crouched = true;
    else if (!I.crouch && p.crouched && this.map.col.clear(p.x, p.y + 0.9, p.z, p.x, p.y + c.height, p.z)) p.crouched = false;

    let { mx, mz } = I;
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    const moving = l > 0.1;
    if (p.stamina <= 0) p.winded = true; else if (p.stamina > 25) p.winded = false;
    const sprint = I.sprint && moving && mz > 0.3 && !p.crouched && !p.winded && !I.ads && !wading && p.action?.type !== 'use';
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
    if (p.y < -1.3) { p.y = -1.3; p.vy = 0; p.grounded = true; }
    p.pace = Math.hypot(p.x - ox, p.z - oz) / dt;
    if (p.landing > 9.5) this.hurt(p, (p.landing - 9.5) * 13, 'fall');
    if (!p.alive) return;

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
    this.stepWeapon(p, sprint);
  }

  stepWeapon(p, sprint) {
    const I = p.input, def = this.weaponOf(p), fresh = I.fire && !p.trigger;
    p.trigger = I.fire;
    if (!I.fire || p.cool > 0 || p.action || (!def.auto && !def.melee && !fresh)) return;
    const s = p.slots[p.equipped];
    if (def.mag) {
      if (s.ammo <= 0) { if (fresh) { this.emit({ type: 'empty', player: p.id }); this.startReload(p); } return; }
      s.ammo--;
    } else if (p.stamina < 6) return; else p.stamina -= def === FISTS ? 4 : 7;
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
    this.emit({ type: def.melee ? 'melee' : 'shot', player: p.id, item: def === FISTS ? 'fists' : s.item, x: p.x, y: eye, z: p.z, hits });
    this.noise(p.x, p.z, def.noise);
  }

  trace(p, x, y, z, dx, dy, dz, def) {
    const max = def.range ?? 320;
    const wall = this.map.col.raycast(x, y, z, dx, dy, dz, max);
    let t = wall ? wall.t : max, kind = wall?.kind ?? null, victim = null, head = false;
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
    }
    return { x: x + dx * t, y: y + dy * t, z: z + dz * t, kind, head, dead: victim?.state === 'dead' };
  }

  hurtZombie(z, dmg, p, dx, dz, melee) {
    if (z.state === 'dead') return;
    z.hp -= dmg; z.stun = melee ? 0.5 : 0.28; z.vx += dx * 2.5; z.vz += dz * 2.5;
    if (melee) z.attack = 0;
    if (z.hp > 0) { z.state = 'chase'; z.target = p.id; z.lost = 0; z.tx = p.x; z.tz = p.z; return; }
    z.state = 'dead'; z.deadFor = 0; p.kills++;
    this.respawns.push(ZOMBIE.respawnTime);
    this.emit({ type: 'zdeath', id: z.id, x: z.x, y: z.y, z: z.z });
    if (this.rng.chance(0.28)) this.placeLoot(rollLoot('home', this.rng), z.x + 0.5, z.y + 0.6, z.z);
  }

  noise(x, z, r) {
    for (const b of this.zombies) if (Math.hypot(b.x - x, b.z - z) < r) alertZombie(b, x + this.rng.range(-4, 4), z + this.rng.range(-4, 4));
  }

  // ---------- лут і зомбі ----------
  placeLoot(stack, x, y, z, spot = -1) {
    if (spot < 0) {
      let g = this.map.terrain.height(x, z);
      for (const c of this.map.col.near(x, z, 0.1)) if (!c.cyl && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && c.maxY <= y + 0.05) g = Math.max(g, c.maxY);
      y = g;
    }
    const l = { ...stack, id: this.newId(), x, y, z, rot: this.rng.range(0, 6.28), spot };
    this.loot.set(l.id, l);
    return l;
  }

  spawnLootAt(i) { const s = this.map.lootSpots[i]; this.placeLoot(rollLoot(s.table, this.rng), s.x, s.y, s.z, i); }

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
    for (const p of this.players.values()) this.stepPlayer(p, dt);
    for (const z of this.zombies) stepZombie(this, z, dt);
    separateZombies(this.zombies.filter((z) => z.state !== 'dead'));
    for (const p of this.players.values()) if (p.alive) for (const z of this.zombies) {
      if (z.state === 'dead' || Math.abs(p.y - z.y) > 1.6) continue;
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
    return { v: 1, seed: this.map.cfg.seed, time: this.time, nextId: this.nextId, players, loot: [...this.loot.values()] };
  }

  load(data) {
    if (data?.v !== 1 || data.seed !== this.map.cfg.seed) return false;
    this.time = data.time;
    this.loot = new Map(data.loot.map((l) => [l.id, l]));
    this.nextId = Math.max(data.nextId, this.nextId);
    for (const p of data.players) this.addPlayer(p.id, p);
    this.zombies = this.zombies.filter((z) => this.farFromPlayers(z.x, z.z, 30));
    return true;
  }
}
