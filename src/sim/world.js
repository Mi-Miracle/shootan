import { expel, finishMemo, memoOpen, stepBreach, touchMemo } from './breach.js';
import { at, inPocket } from './breachdata.js';
import { EPOCHS } from './rootdata.js';
import { leafAt, settleDoors, useLeaf } from './doors.js';
import { useWindow, windowAt } from './windows.js';
import { finishMend, finishStrip, mendAt, settleMends, startMend, startStrip, stripAt } from './refurbish.js';
import { lamps, stepLight, toggleLight, toggleNv } from './light.js';
import { deed } from './journal.js';
import { stepWalks } from './walks.js';
import { settlePost, stepPost } from './post.js';
import { baseCells, ringCells } from './perimeter.js';
import { clearForts, fortCells } from './strongholds.js';
import { forbids, havenAt, havensOf, insult, stepFolk, stepHaven } from './haven.js';
import { fallPerson, struckPerson, faceOf, talkable } from './people.js';
import { givesWork, stepTasks, taskAct } from './tasks.js';
import { TRADERS, chat, counterOf, trade, vendorNear } from './trade.js';
import { arm, light, stepBlasts, stepFuse } from './blasts.js';
import { LORE, deft, knows } from './sundries.js';
import { digStash, finishDig, readNote } from './stash.js';
import { hurtAnimal, SPECIES, spawnAnimals, stepAnimal } from './animals.js';
import { combos, inHands, isCloth, nearItems } from './combine.js';
import { GONE_SCAN, SCANNERS } from './scanners.js';
import { GONE_WEAR, batter, firmness, guardOf, struck, wornList, wornStats } from './wear.js';
import { finishPaint, openPaint, startPaint } from './paints.js';
import { gunner, portOf, steering } from './gunport.js';
import { aimPort, finishCap, finishCells, finishLid, shutLid, startLid, stepPour, usePort, usePump } from './fluids.js';
import { FIRE_LEVELS, FUEL, fireSlots, holdsWater, makeFire, maxFuel, modSlots, nourish, pour, sip, stepFires, stepHands } from './camp.js';
import { burnOf, stepGadgets, tweak } from './gadgets.js';
import { sideOf, stepRadio, tune } from './radio.js';
import { HERDS, pickBeast } from './beasts.js';
import { METERS, freshRad, meterOf, lifted, swallow, vigour } from './radiation.js';
import { can, ease, edge, grow, kept, skill, sneak, relish } from './skills.js';
import { eyeOf, hobOf, mixAge, sitDown, standUp, stepHousehold, stepSit, turnHob } from './household.js';
import { REST } from './homeware.js';
import { lift } from './lift.js';
import { FORTS, buildFort, fortSpot, homeOf, paneKey, razeFort, stepBase, useFort, wakeBase } from './base.js';
import { clearGuests } from './guests.js';
import { closed, gateway, hang, hold, lockAct, onLock, passes, stepGuard } from './guard.js';
import { cabinAct, running, spark } from './cabin.js';
import { stepAisle, aimCar, board, seatBy, aimSeat, exitAt, exitDoor, getOut, keepRunning, seatOf, sitter, stepBoard, swingDoor } from './seats.js';
import { headX, headZ, leanStep } from './stance.js';
import { casualties, crippled, fell, finishOff, finishRaise, gone, grip, haul, jar, keepBodies, layBody, revives, rise, shaky, startRaise, stepBodies, stepBones, stepDown, stepHelp, tumble } from './wounds.js';
import { emote, forfeit, hitMate, mateAct, rayMate, stepMates, yielded } from './mates.js';
import { TRAPS, disarm, finishDisarm, finishTrap, setTrapDown, stepTraps } from './traps.js';
import { stepTow, towSpot, useTow } from './tow.js';
import { stepWires, useWire, wireSpot, wireUp } from './wires.js';
import { finishYard, stepYards, useYard, yardOf } from './yards.js';
import { meetCar, meetTrailer } from './decks.js';
import { carry, carryCargo, drift, rest, rollAboard, stepAboard } from './aboard.js';
import { stepMantle, tryMantle } from './climb.js';
import { pushFromTrain, stepRail, trainGap } from './railway.js';
import { hasHold, keepOff, meetHold } from './hold.js';
import { aimHeli, checkBelt, holdShot, inBay, stepOut, wake, finishBelt, heliAct, heliKey, heliPort, isHeli, keepAloft, mounted, partHeli, pushFromHeli, rayHeli, shootHeli, soak, startBelt, stepHelis, stepMount, useHeli } from './heli.js';
import { finishPods, rocketeer, stepDarts, stepPods } from './rockets.js';
import { RIDES, dismount, gripping, makeRide, nearbyRides, rideLamp, stepRide, stepRides, useRide } from './rides.js';
import { barred, carAct, fitAlarm, jolt, rattle, stepCars, useLid } from './carlock.js';
import { makeWar, news, stepWar, warLoad, warSave } from './war.js';
import { settlePoints, stepPoints } from './points.js';
import { openVault, unionAct, vaultTrouble } from './union.js';
import { makeHappen, stepHappen, wakeHappen } from './happenings.js';
import { gifts, makeStorm, riftsNear, stepRift, stepStorm } from './rift.js';
import { benchesAt, craftTime } from './benches.js';
import { bedSpot, digBed, finishTend, growBeds, plotAt, tend } from './garden.js';
import { HARVEST, isFruit } from './wild.js';
import { cast, emptyTrap, legacyRod, reel, setTrap, stepFish } from './fishing.js';
import { emptySnare, lieDown, setSnare, wakeUp } from './pastimes.js';
import { ANIMALS, BASE, BEAST, BLAST, BOXES, CAMP, DOWN, FORAGE, GADGET, HANDS, HAVEN, HEAVY, LOADING, LOOT, MATTER, PICKS, PLAYER, RAD, RIFT, SEATS, SENSES, SKILL, SLEEP, SURVIVAL, TAP, TICK, TIME, TOW, TRAP, ZOMBIE, hourLength } from './config.js';
import { drinkRaw, flowing, freshHealth, gaugeWord, limp, medTrouble, numb, quaff, rollBlood, soil, stepDirty, stepHealth, treat } from './health.js';
import { GONE, KINDS_OF_ROUND, second, varieties } from './armory.js';
import { ATT, GEAR, ITEMS, FISTS, careTrouble, condWord, fed, fitsAtt, freeSlot, loadOf, magFor, modeOf, partFor, ready, rollLoot, roughly, subOn, weaponStats } from './items.js';
import { allItems, bulky, burden, canPlace, cargoSize, containersOf, countItem, findSpace, hasItem, inside, lackWord, loaded, makeItem, maxStack, mergeInto, pocketsOf, putInCargo, search, sizeIn, takeItem, wearable, worth } from './inventory.js';
import { finned, float, stepDive, swimMove, swimState } from './dive.js';
import { isLabDoor, labDoor, labSwitch, readLab, stepLabs } from './labs.js';
import { STORES, TAPS, aimAt, openStore, spill, stuff, tapWater } from './boxes.js';
import { isChair } from './chairs.js';
import { aimPart, aimWheel, finishWheel, usePart, useWheel } from './mechanic.js';
import { evict, racksOf } from './racks.js';
import { pickRare, rareFor } from './topcars.js';
import { aimGun, useGun } from './gunrack.js';
import { atPost, checkShells, finishGrab, finishShells, finishStudy, finishTube, launchSmoke, startShells, stepPost as stepTurret } from './apc.js';
import { aimRoom, outOf, clawsIn, furnish, goOutside, houseSpot, placeInside, roomOf, roomPort, seated, stepHouse, stepRoom, useRoom } from './camper.js';
import { hitCar, freshWear, matterOf, mend, paintOf, panesOnRay, smash, maul, wound } from './damage.js';
import { rayCylinder, raySphere } from './physics.js';
import { makeRng, clamp, smoothstep } from './rng.js';
import { buildingAt, exposure, footNoise, makeNoise } from './senses.js';
import { RECIPES, canCraft, clothOf, has, isTool, stepSurvival } from './survival.js';
import { makeWeather, stepWeather } from './weather.js';
import { haze } from './season.js';
import { VEHICLES, DRIVE, DRIVES, carDistance, carTrouble, makeCar, mountTrouble, pushFromCar, rayCar, slotsOf, stepCar, toWorld } from './vehicles.js';
import { cheat, stepFly, topUp } from './cheats.js';
import { generateWorld } from './worldgen.js';
import { ZoneLife } from './zonelife.js';
import { burst, crumble, stepClouds, stepHaze, stoneHits } from './mutants.js';
import { KINDS, fillBody, makePack, makeZombie, rollZombie, separateZombies, stepZombie } from './zombies.js';

const COOKED = new Set(Object.values(ITEMS).map((d) => d.cooked).filter(Boolean)); // смажене й варене власноруч
const NO_INPUT = { mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false, crouch: false, prone: false, lean: 0, bow: 0, fire: false, ads: false, low: false, sink: false }; // sink: під водою тягне вниз; low: вогнепальну зброю опущено, не стріляє

/**
 * Уся логіка гри без графіки й без браузера. Той самий клас запрацює на Node-сервері:
 * гравці приходять через setInput / action, назад ідуть стан і події з drainEvents().
 */
/** Споруди, яких не було в старих збереженнях (dug: 1): на їхніх ділянках номери речей зсунулися. dug: 2 це стіна периметра й нове КПП (ringCells). */
const DUG = ['tunnel', 'sunken', 'halt', 'yard'];
export class World {
  constructor({ map = generateWorld(), seed = Math.floor(Math.random() * 1e9), replica = false } = {}) {
    this.map = map; if (replica) { this.replica = true; for (const k of ['emit', 'say', 'noise', 'hurt', 'kill', 'hurtZombie', 'hurtAnimal']) this[k] = () => {}; } // replica: копія на екрані гравця онлайн, усе справжнє робить сервер (src/net)
    this.rng = makeRng(seed);
    this.nextId = 1; this.cheats = false; // чит-меню: вмикає лише гра наодинці
    this.time = TIME.startHour; // години від початку гри; день = time / 24
    this.players = new Map(); this.away = new Map(); // away: ті, хто зараз не в грі (онлайн)
    this.zombies = []; this.trains = [];
    this.loot = new Map();
    this.events = [];
    this.respawns = [];
    this.animals = []; this.animalRespawns = []; this.fires = []; this.beds = []; this.stones = []; this.picked = new Map(); this.boxes = new Map(); // picked: обламані кущі й обібране каміння, номер → { n, t }
    this.weather = makeWeather(this.rng); this.storm = makeStorm(makeRng(seed + 61)); this.riftTaken = new Set(); // заграва й забрані знахідки (rift.js)
    this.homes = []; this.forts = []; this.wires = []; this.sealed = new Set(); clearGuests(map); this.happen = makeHappen(makeRng(seed + 97)); // випадкові події (happenings.js)
    this.broken = new Set(); this.brokenHp = new Map(); this.through = []; // номери зламаних речей з map.breakables, недобиті, пробите кулею
    for (const o of Object.values(map.breakables)) for (const c of o.cols) { c.gone = false; c.chops = 0; } this.doors = new Map(); settleDoors(this); this.mended = new Map(); settleMends(this, Object.values(map.breakables)); // двері й вікна (doors.js, windows.js), полагоджені меблі (refurbish.js)
    this.trade = new Map(); this.watch = new Map(); // прилавки торговців і куди дивиться охорона
    this.lootTimer = LOOT.respawnEvery;
    this.rules = { pvp: 'duel' }; this.rides = []; this.vehicles = map.carSpots.map((s) => makeCar(this, s, s.ready));
    this.rare = pickRare(seed); this.life = map.zone ? new ZoneLife(this) : null; this.war = map.zone && !replica ? makeWar(this, makeRng(seed + 131)) : null; if (this.war) this.camps = Object.fromEntries(Object.entries(this.war.camps).map(([k, c]) => [k, c.side])); if (this.life) return; // велика мапа оживає навколо гравців
    map.lootSpots.forEach((s, i) => { if (this.rng.chance(s.chance)) this.spawnLootAt(i); });
    for (let i = 0; i < ZOMBIE.hordes; i++) if (this.spawnZombie()) { const b = this.zombies.at(-1), n = this.rng.int(...ZOMBIE.horde); b.pack = makePack(this, b.x, b.z); for (let k = 1; k < n; k++) if (this.spawnZombie(b.pack)) this.zombies.at(-1).pack = b.pack; }
    while (this.zombies.length < ZOMBIE.count) this.spawnZombie();
    for (const [type, [groups, n]] of Object.entries(ANIMALS.herd)) for (let i = 0; i < groups; i++) spawnAnimals(this, type, n);
    for (let i = 0, r = makeRng(seed + 88); i < BEAST.isle; i++) { const t = pickBeast(r.next()); spawnAnimals(this, t, HERDS[t][0]); }
  }

  newId() { return this.nextId++; }
  emit(e) { this.events.push(e); }
  say(p, text) { this.emit({ type: 'say', player: p.id, text }); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  get hour() { return this.time % 24; }
  nightness() { const h = this.hour; return h < 12 ? 1 - smoothstep(4.5, 6.5, h) : smoothstep(19.5, 21.5, h); }
  make(item, count = 1, { ammo, mods, cond, dye, blood, known, own, made, water, dirty, left, charge, by, lab } = {}) {
    const it = makeItem(this.newId(), item, count); if (left !== undefined) it.left = left; if (charge !== undefined) it.charge = charge; if (by !== undefined) it.by = by; if (lab) it.lab = lab;
    if (ammo !== undefined) it.ammo = ammo;
    if (ITEMS[item].kind === 'weapon' || ITEMS[item].hp) it.cond = cond ?? 100;
    if (water) Object.assign(it, { water, dirty: !!dirty });
    if (ITEMS[item].rig) for (const m of ITEMS[item].rig) it.att[ITEMS[m].att] = this.make(m);
    if (ammo !== undefined && fed(item)) it.att.mag = makeItem(this.newId(), magFor(item)); // набої зброя рахує сама, доки магазин у ній
    if (item === 'bloodbag') Object.assign(it, { blood: blood ?? rollBlood(this.rng), known: known ?? true, made: made ?? this.time, own });
    if (dye) it.dye = dye;
    if (ITEMS[item].kind === 'wear') for (const m of mods ?? []) { const a = this.make(m), s = freeSlot(it, a); if (s) it.att[s] = a; }
    else for (const m of mods ?? []) if (!it.att[ITEMS[m].att]) it.att[ITEMS[m].att] = makeItem(this.newId(), m);
    return it;
  }

  // ---------- гравці ----------
  addPlayer(id, saved) {
    const p = { id, input: { ...NO_INPUT } };
    this.players.set(id, p);
    this.respawn(p, saved);
    if (saved) Object.assign(p, saved, { input: { ...NO_INPUT }, action: null, vehicle: null });
    return p;
  }

  /** Гравець вийшов із гри онлайн: речі й місце чекають на нього. */
  leave(id) { const p = this.players.get(id); if (!p) return; if (p.duel) forfeit(this, p); p.emote = null; p.asks = []; if (p.vehicle !== null) this.leaveCar(p); partHeli(this, p); dismount(this, p); if (inPocket(p.x)) expel(this, p); p.action = null; delete p.queue; this.players.delete(id); this.away.set(id, p); }
  /** Повернувся: стає там, де вийшов. */
  comeBack(id) { const p = this.away.get(id); if (!p) return null; this.away.delete(id); Object.assign(p, { input: { ...NO_INPUT }, vehicle: null, on: null, action: null, board: null }); if (this.breach?.phase === 'shut') expel(this, p); this.players.set(id, p); this.life?.visit(p.x, p.z); return p; }

  /** Місце появи на великій мапі: околиця випадкового села, де є куди поставити авто. */
  zoneSpawn(at) {
    if (at) { this.life.visit(at.x, at.z); return at; }
    for (let i = 0; ; i++) { const s = this.rng.pick(this.map.spawns), v = this.map.places.reduce((b, q) => (Math.hypot(q.x - s.x, q.z - s.z) < Math.hypot(b.x - s.x, b.z - s.z) ? q : b)); this.life.visit(s.x, s.z); this.life.fresh = true; const q = { ...s, yaw: Math.atan2(s.x - v.x, s.z - v.z) }; if (i > 5 || (this.farFromZombies(q, 55) && this.carPlace(q, 13))) return q; }
  }
  farFromZombies(q, d) { return !this.zombies.some((b) => b.state !== 'dead' && Math.hypot(b.x - q.x, b.z - q.z) < d); }

  respawn(p, at = null, home = false) {
    delete p.sit;
    // Подалі від зомбі, щоб перші секунди були спокійні
    const quiet = this.life ? [this.zoneSpawn(at)] : this.map.spawns.filter((q) => this.farFromZombies(q, 55));
    const near = this.life ? quiet : quiet.filter((q) => this.carPlace(q, 13)); // щоб машину було видно одразу
    const s = this.rng.pick(near.length ? near : quiet.length ? quiet : this.map.spawns);
    Object.assign(p, {
      x: s.x, z: s.z, y: home ? s.y + 0.05 : this.map.terrain.height(s.x, s.z), vx: 0, vy: 0, vz: 0, grounded: true, landing: 0,
      yaw: s.yaw ?? Math.atan2(s.x, s.z), pitch: 0, crouched: false, prone: false, lean: 0, bow: 0, pace: 0, alive: true, vehicle: null, climb: null, ...freshRad(), hum: 0, rift: null, gift: gifts({ gear: {} }),
      hp: 100, food: 75, water: 70, stamina: 100, winded: false, ...freshHealth(this.rng), badWater: 0, strike: null, flashlight: false, nv: false,
      gear: Object.fromEntries(Object.keys(GEAR).map((k) => [k, null])), hotbar: new Array(PLAYER.hotbar).fill(null), held: null,
      cool: 0, trigger: false, action: null, kills: 0, deeds: {}, goals: [], stashes: [], know: {}, trove: {}, trust: 0, grudge: {}, haven: null, rep: {}, union: null, intro: {}, skills: kept(p), tasks: [], story: {}, done: {},
      warmth: 85, wet: 0, broken: false, arm: false, knit: null, down: 0, downBy: null, haul: null, hauled: null, helped: 0, felt: 20, exposure: 0.5, loud: 0, watched: 0, bornAt: this.time, cause: null, mercy: 0,
    }); if (this.storm.phase === 'peak' || (this.storm.phase === 'warn' && this.storm.t < 40)) { p.mercy = RIFT.mercy; this.say(p, `Надворі заграва. Перші ${RIFT.mercy} секунд небо тебе не чіпає: біжи під дах`); }
    for (const [slot, item] of Object.entries(PLAYER.start)) { const it = p.gear[slot] = this.make(item, 1, { ammo: ITEMS[item].mag, mods: PLAYER.fitted[slot] }); this.autoHot(p, it); if (slot === 'shoulder') p.held = it.uid; }
    for (const [item, n, ammo] of PLAYER.pockets) this.stow(p, this.make(item, n, { ammo }));
    if (!home) this.giveCar(p);
  }

  /** Місце для каркаса перед гравцем: рівне й вільне. */
  frameSpot(p) {
    const T = this.map.terrain;
    for (const r of [2.6, 3.2, 3.8]) {
      const x = p.x - Math.sin(p.yaw) * r, z = p.z - Math.cos(p.yaw) * r;
      if (T.height(x, z) > 0.6 && Math.abs(T.height(x, z) - p.y) < 1.2 && T.slope(x, z) < 0.3 && !buildingAt(this, x, z) && !this.map.col.near(x, z, 1.6).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 1.6 : x > c.minX - 1.6 && x < c.maxX + 1.6 && z > c.minZ - 1.6 && z < c.maxZ + 1.6)) && this.vehicles.every((v) => carDistance(v, x, z) > 2.2)) return { x, z };
    }
    return null;
  }

  /** Рівне вільне місце для авто біля точки. */
  carPlace(p, far) {
    const T = this.map.terrain, ok = (x, z) => T.height(x, z) > 1.3 && T.slope(x, z) < 0.3 && !this.map.col.near(x, z, 3).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 2.6 : x > c.minX - 2.6 && x < c.maxX + 2.6 && z > c.minZ - 2.6 && z < c.maxZ + 2.6)) && !this.vehicles.some((v) => !v.starter && Math.hypot(v.x - x, v.z - z) < 6);
    for (let r = 5; r < far; r += 3) for (let i = 0; i < 14; i++) { const a = (this.life ? p.yaw : Math.atan2(p.x, p.z)) + (i % 2 ? 1 : -1) * i * 0.24, x = p.x - Math.sin(a) * r, z = p.z - Math.cos(a) * r; if (ok(x, z)) return { x, z }; }
    return null;
  }

  /** Справна машина поруч із місцем появи. Одна на гру: після смерті переїжджає до гравця. */
  giveCar(p) {
    const at = this.carPlace(p, 45);
    if (!at) return;
    const old = this.vehicles.find((v) => v.starter === p.id || (v.starter === true && !this.online)); if (old && old.driver !== null) return;
    this.vehicles = this.vehicles.filter((v) => v !== old);
    const v = makeCar(this, { type: 'niva', x: at.x, z: at.z, yaw: this.life ? p.yaw : Math.atan2(at.x, at.z) }, true); v.starter = this.online ? p.id : true; v.hp = 100; v.fuel = 35;
    v.cargo = old?.cargo ?? []; if (!old) for (const i of PLAYER.trunk) { const it = this.make(i), f = findSpace(v, it); if (f) putInCargo(v, it, f.x, f.y, f.r); }
    this.vehicles.push(v);
  }

  setInput(id, input) { const p = this.players.get(id); if (p) p.input = { ...NO_INPUT, ...input }; }
  heldItem(p) { return p.held === null ? null : hasItem(p, p.held); }
  weaponOf(p) { const it = this.heldItem(p); return it && ITEMS[it.item].kind === 'weapon' ? ready(it) : FISTS; }
  armorOf(p) { return wornStats(p).armor; }
  quietness(p) { if (p.crouched && can(p, 'hush')) return 0; return ease(p, 'stealth', 'step') * wornStats(p).quiet * (p.gift?.quiet ?? 1); }
  carOf(p) { return this.vehicles.find((v) => v.uid === p.vehicle) ?? null; }

  /** Одноразові дії гравця. Перевіряються тут, а не в клієнті. */
  action(id, a) {
    const p = this.players.get(id);
    if (!p) return;
    if (a.type === 'respawn') { if (!p.alive) { const h = a.home && homeOf(this, p); this.respawn(p, h ? h.at : havensOf(this.map)[0]?.start ?? null, !!h); this.emit({ type: 'spawn', player: id }); } return; }
    if (!p.alive) return; if (p.down > 0 && crippled(this, p, a)) return;
    switch (a.type) {
      case 'yield': if (p.down > 0) this.kill(p, p.downBy ?? 'bleed'); break;
      case 'haul': haul(this, p, a.id); break;
      case 'hot': { const uid = p.hotbar[a.i], c = p.gear.carry, d = c && ITEMS[c.item]; if (uid && c?.uid === uid && d.kind !== 'weapon' && !d.time && !d.cap) this.putAway(p); else if (uid) this.useItem(p, uid); break; } // та сама цифра ще раз: прибрати
      case 'assign': if (a.i >= 0 && a.i < PLAYER.hotbar && a.uid === null) p.hotbar[a.i] = null; else if (a.i >= 0 && a.i < PLAYER.hotbar && hasItem(p, a.uid)) { p.hotbar = p.hotbar.map((u) => (u === a.uid ? null : u)); p.hotbar[a.i] = a.uid; } break;
      case 'reload': this.startReload(p); break;
      case 'eject': this.eject(p); break;
      case 'use': this.useItem(p, a.uid, a.target); break;
      case 'nv': if (toggleNv(this, p)) this.emit({ type: 'click', player: id }); break;
      case 'fill': this.startRounds(p, a.uid, false, null, a.n, a.ammo); break;
      case 'seat': { const it = hasItem(p, a.uid), gun = it && ITEMS[it.item].cap && this.gunFor(p, it); if (gun) this.startSwap(p, gun, it); else this.say(p, 'Немає зброї під цей магазин'); break; }
      case 'unload': if (p.action?.type === 'rounds') p.action = null; else this.startRounds(p, a.uid ?? burden(p)?.uid ?? p.held, true, null, a.n); break;
      case 'check': this.startCheck(p); break;
      case 'fire': this.tendFire(p, a); break;
      case 'gadget': { const it = this.locate(p, a.uid)?.it; if (it) tweak(this, p, it, a.do, a.n); break; }
      case 'mode': { const it = this.heldItem(p); if (it) tweak(this, p, it, 'mode'); break; }
      case 'holster': if (p.action?.type === 'fluid') p.action = null; this.putAway(p); break;
      case 'drop': this.put(p, a.uid ?? p.held ?? p.gear.carry?.uid, { kind: 'ground' }); break;
      case 'put': this.put(p, a.uid, a.to); break;
      case 'don': this.don(p, a.uid); break;
      case 'take': { const f = this.locate(p, a.uid); if (f && f.where.kind !== 'gear') this.takeItem(p, f); break; }
      case 'mount': this.mount(p, a.owner, a.slot); break;
      case 'part': { const o = aimPart(this, p) ? null : stripAt(this, p); if (o) startStrip(this, p, o); else usePart(this, p); break; }
      case 'sort': this.sortCargo(p, a.uid); break;
      case 'stow': { const f = this.locate(p, a.uid), o = this.locate(p, a.to)?.it ?? [...this.nearbyCars(p), ...this.nearbyBodies(p), ...this.nearbyFires(p), ...this.nearbyBoxes(p)].find((q) => q.uid === a.to), s = f && o?.cargo && findSpace(o, f.it); if (s) this.put(p, a.uid, { kind: 'cargo', owner: o.uid, ...s }); else if (f) this.say(p, 'Немає місця'); break; }
      case 'gather': this.gather(p); break;
      case 'tap': this.tapNear(p, a.id); break; case 'mend': { const o = this.map.breakables[a.id]; if (o) startMend(this, p, o); break; }
      case 'purify': this.purify(p, a.uid); break;
      case 'split': this.split(p, a.uid, a.n); break;
      case 'light': {
        const v = this.carOf(p);
        if (v) { cabinAct(this, p, { do: 'lights' }); break; } if (rideLamp(this, p)) break; toggleLight(this, p);
        this.emit({ type: 'click', player: id }); break;
      }
      case 'cabin': cabinAct(this, p, a); break; case 'heli': heliAct(this, p, a); break; case 'smoke': if (atPost(p)) launchSmoke(this, p, this.carOf(p)); break;
      case 'interact': this.interact(p, !!a.hold); break;
      case 'labcode': { const o = this.map.breakables[a.id]; if (o && isLabDoor(o.kind) && Math.hypot(o.x - p.x, o.z - p.z) < 4 && /^\d{4}$/.test(a.code)) labDoor(this, p, o, a.code); break; }
      case 'lock': lockAct(this, p, a); break; case 'mate': mateAct(this, p, a); break; case 'emote': emote(this, p, a.k); break;
      case 'car': carAct(this, p, a); break;
      case 'paint': startPaint(this, p, a); break;
      case 'cap': { const v = this.nearbyCars(p).find((q) => q.uid === a.uid && q.driver === null); if (v && ['water', 'oil', 'fuel'].includes(a.what)) usePort(this, p, v, a.what, 'cap'); break; }
      case 'loot': this.lootBody(p, a.uid); break;
      case 'butcher': this.butcher(p, a.id); break;
      case 'craft': this.craft(p, a.id); break;
      case 'raze': { const f = this.forts.find((q) => q.id === a.id); if (f && !p.action && p.vehicle === null && Math.hypot(f.x - p.x, f.z - p.z) < 4 && Math.abs(f.y - p.y) < 3.2) p.action = { type: 'raze', id: f.id, t: 0, dur: 5, label: `Розбираю: ${FORTS[f.kind].name.toLowerCase()}` }; break; }
      case 'combine': this.combine(p, a.uid, a.id); break;
      case 'join': this.join(p); break;
      case 'throw': this.throwStone(p); break;
      case 'trade': trade(this, p, a); break;
      case 'task': taskAct(this, p, a); break;
      case 'union': { const f = vendorNear(this, p, a.with); if (f) unionAct(this, p, f, a); break; }
      case 'cheat': cheat(this, p, a); break;
    }
  }

  // ---------- інвентар ----------
  /** Усе, до чого гравець може дотягнутися: спорядження, земля поруч, машини. */
  locate(p, uid) {
    if (uid === null || uid === undefined) return null;
    for (const [slot, g] of Object.entries(p.gear)) if (g) { const r = search(g, uid, { kind: 'gear', slot }); if (r) return r; }
    for (const l of this.nearbyLoot(p)) { const r = search(l.it, uid, { kind: 'ground', loot: l }); if (r) return r; }
    for (const v of [...this.nearbyCars(p), ...this.nearbyBodies(p), ...this.nearbyFires(p), ...this.nearbyBoxes(p)]) { const r = search(v, uid, null); if (r?.where) return r; }
    return null;
  }

  detach(p, { it, where }) {
    if (where.kind === 'gear') p.gear[where.slot] = null;
    else if (where.kind === 'ground') this.loot.delete(where.loot.id);
    else if (where.kind === 'att') { where.owner.att[where.slot] = null; if (where.slot === 'mag') { it.ammo = where.owner.ammo; where.owner.ammo = 0; this.kindOf(it, where.owner.shell); } }
    else where.owner.cargo.splice(where.owner.cargo.indexOf(it), 1);
  }

  /** Чим тепер заряджено: звичайні набої позначки не мають. */
  kindOf(it, shell) { const d = ITEMS[it.item], base = d.gun?.ammo ?? d.ammo; if (shell && shell !== base) it.shell = shell; else delete it.shell; }
  /** Які набої покласти: у заряджене лише такі самі, у порожнє ті, що просили, ті, що були, або які знайдуться. */
  pickRound(p, it, want = null, have = it.ammo, was = it.shell) {
    const d = ITEMS[it.item], base = d.gun?.ammo ?? d.ammo; return (have > 0 ? [was ?? base] : [want, was, ...varieties(base)]).find((k) => k && ITEMS[k]?.base === base && this.roundsFor(p, k)) ?? null;
  }
  /** Чому не знайшлося набоїв. */
  noRound(p, it, have = it.ammo, was = it.shell) {
    const d = ITEMS[it.item], base = d.gun?.ammo ?? d.ammo, l = varieties(base).some((k) => this.roundsFor(p, k)); return l && have > 0 ? `Всередині ${ITEMS[was ?? base].name.toLowerCase()}, іншого виду не домішати: спершу розряди (тримай R)` : `Немає набоїв: ${ITEMS[base].name}`;
  }

  /** Забирає з землі все, що влазить у сумки. Рук не займає. */
  gather(p) {
    let full = false, got = 0; for (const { it, id } of this.nearbyLoot(p)) {
      const n = it.count; mergeInto(p, it); if (it.count === 0) { this.loot.delete(id); got++; continue; } if (it.count < n) got++;
      const c = !bulky(it) && !it.lit && containersOf(p).map((o) => [o, findSpace(o, it)]).find(([, s]) => s); if (!c) { full = true; continue; } this.loot.delete(id); putInCargo(c[0], it, c[1].x, c[1].y, c[1].r); got++;
    }
    if (got) this.emit({ type: 'pickup', player: p.id }); if (full) this.say(p, 'Усе не вміщається');
  }

  /** Складає сумку або багажник: однакове докупи, велике вперед. Якщо не вміщається, лишає як було. */
  sortCargo(p, uid) {
    const o = this.locate(p, uid)?.it ?? [...this.nearbyCars(p), ...this.nearbyBodies(p), ...this.nearbyBoxes(p)].find((q) => q.uid === uid); if (!o?.cargo?.length) return;
    const was = o.cargo.map((it) => [it, it.cx, it.cy, it.cr, it.count]), l = [...o.cargo].sort((a, b) => { const A = ITEMS[a.item], B = ITEMS[b.item]; return B.size[0] * B.size[1] - A.size[0] * A.size[1] || A.kind.localeCompare(B.kind) || a.item.localeCompare(b.item) || b.count - a.count; });
    for (const [i, a] of l.entries()) for (const b of l.slice(i + 1)) if (a.item === b.item && maxStack(a) > 1 && a.dirty === b.dirty) { const k = Math.min(b.count, maxStack(a) - a.count); if (k > 0) { a.count += k; b.count -= k; } }
    o.cargo = []; for (const it of l) if (it.count > 0) { const s = findSpace(o, it); if (!s) { o.cargo = was.map(([q, x, y, r, n]) => Object.assign(q, { cx: x, cy: y, cr: r, count: n })); return; } putInCargo(o, it, s.x, s.y, s.r); }
    this.tidy(p); this.emit({ type: 'pickup', player: p.id });
  }

  /** Магазин стає у зброю й віддає їй свої набої. */
  seat(gun, mag) { gun.att.mag = mag; gun.ammo = mag.ammo; this.kindOf(gun, mag.shell); mag.ammo = 0; }

  /** Сам знаходить місце. true, якщо предмет повністю влаштовано. */
  /** Річ, узяту в руки з кишені чи гнізда, повертає точно туди, де вона була. */
  putBack(p, it) {
    const F = p.from; if (!F || F.uid !== it.uid) return false; delete p.from; const o = hasItem(p, F.owner); if (!o || o === it) return false;
    if (F.slot) { if (!o.att || o.att[F.slot] || !fitsAtt(o, F.slot, it)) return false; if (F.slot === 'mag') this.seat(o, it); else o.att[F.slot] = it; return true; }
    if (!o.cargo || loaded(it)) return false; const s = canPlace(o, it, F.x, F.y, F.r) ? F : (([x]) => x && { x: x.x, y: x.y, r: x.r })([findSpace(o, it)]); if (!s) return false; putInCargo(o, it, s.x, s.y, s.r); return true;
  }
  stow(p, it, gear = true, hands = gear) {
    if (this.putBack(p, it)) return true;
    mergeInto(p, it);
    if (!it.count) return true;
    const d = ITEMS[it.item];
    if (gear) for (const s of d.slots ?? []) if (s !== 'carry' && !p.gear[s] && wearable(p, s, it)) { p.gear[s] = it; this.autoHot(p, it); return true; }
    if (!loaded(it)) for (const c of containersOf(p)) { const f = findSpace(c, it); if (f) { putInCargo(c, it, f.x, f.y, f.r); this.autoHot(p, it); return true; } }
    if (hands && !p.gear.carry && !seated(p)) { this.hold(p, null); p.gear.carry = it; if (d.kind === 'weapon') this.hold(p, it.uid); return true; } // не влізло: несемо в руках
    return false;
  }
  autoHot(p, it) {
    const d = ITEMS[it.item];
    if (!['weapon', 'medical'].includes(d.kind) || p.hotbar.includes(it.uid)) return;
    if (d.kind === 'medical' && !d.stopBleed && !d.tie && !d.splint) return; // пігулки й кров не забивають швидкі комірки
    if (d.kind === 'medical' && p.hotbar.some((u) => u && hasItem(p, u)?.item === it.item)) return;
    const i = p.hotbar.indexOf(null); if (i >= 0) p.hotbar[i] = it.uid;
  }
  // Зброю з рук заради знайденого не ховаємо
  giveOrDrop(p, it) { if (!this.stow(p, it, true, p.held === null)) this.dropNear(p, it); }
  dropNear(p, it) {
    if (p.room) { const v = this.carOf(p); if (v) { const R = roomOf(v), [x, y, z] = outOf(v, ...(p.room.up ? R.climb : R.drop)); this.placeLoot(it, x, y, z); return; } } // з будки випадає надвір
    const r = this.rng.range(-0.5, 0.5), f = this.rng.range(0.7, 1.1);
    const [dx, dz] = drift(this, p); // Річ справді падає: летить, відскакує й котиться
    const l = this.placeLoot(it, p.x, p.y + 0.9, p.z), s = Math.sin(p.yaw + r), c = Math.cos(p.yaw + r);
    Object.assign(l, { y: p.y + 0.9, vx: -s * f * 2.4 + p.vx * 0.5 + dx, vz: -c * f * 2.4 + p.vz * 0.5 + dz, vy: 1.2, grounded: false, fly: true });
  }

  takeItem(p, f) {
    if (f.it.armed && f.where.loot) return disarm(this, p, f.where.loot); if (emptySnare(this, p, f) || emptyTrap(this, p, f)) return; const { it, where } = f, before = it.count;
    if (this.heavy(where, it)) return this.wrench(p, where.owner, where.slot, it);
    // Спершу перевіряємо, чи влізе, потім від'єднуємо
    const probe = where.kind === 'ground' ? where.loot : null;
    this.detach(p, f);
    if (this.stow(p, it)) { if (p.gear.carry === it && ITEMS[it.item].kind !== 'weapon') this.say(p, `Не влазить, несеш у руках: ${ITEMS[it.item].name}`); this.emit({ type: 'pickup', player: p.id }); this.tidy(p); return; }
    if (probe) this.loot.set(probe.id, probe);
    else if (where.kind === 'cargo') where.owner.cargo.push(it);
    else if (where.slot === 'mag') this.seat(where.owner, it);
    else where.owner.att[where.slot] = it;
    if (it.count < before) this.emit({ type: 'pickup', player: p.id });
    this.say(p, p.gear.carry ? 'Немає місця, і руки зайняті' : 'Немає місця в інвентарі');
  }

  /** Усе, що влізе, з тіла поруч. Руки не займає. */
  lootBody(p, uid) {
    const z = [...this.nearbyBodies(p), ...this.nearbyBoxes(p)].find((b) => b.uid === uid) ?? this.locate(p, uid)?.it; if (!z?.cargo) return; let left = 0;
    const pull = (it) => { const f = this.locate(p, it.uid), { where } = f; this.detach(p, f); if (this.stow(p, it, true, false)) return true; if (where.kind === 'att') where.owner.att[where.slot] = it; else where.owner.cargo.push(it); return false; };
    const deep = (a) => { if (pull(a)) return; left++; if (ITEMS[a.item].kind === 'wear') for (const m of Object.values(a.att ?? {})) if (m) deep(m); for (const c of [...(a.cargo ?? [])]) if (!pull(c)) left++; };
    for (const a of Object.values(z.item ? {} : z.att ?? {})) if (a) deep(a);
    for (const c of [...z.cargo]) if (!pull(c)) left++;
    if (left) this.say(p, 'Не все влізло в сумки'); this.tidy(p); this.emit({ type: 'pickup', player: p.id });
  }

  put(p, uid, to) {
    const src = this.locate(p, uid);
    if (!src || !to) return;
    if (emptySnare(this, p, src) || emptyTrap(this, p, src)) return; const { it } = src, d = ITEMS[it.item], done = () => { this.tidy(p); this.emit({ type: 'pickup', player: p.id }); };
    if (this.heavy(src.where, it)) return this.wrench(p, src.where.owner, src.where.slot, it);
    if (to.kind === 'ground') { if (src.where.kind === 'ground' || seated(p)) return; this.detach(p, src); this.dropNear(p, it); return done(); }
    if (to.kind === 'gear') {
      const hands = to.slot === 'carry'; if ((!hands && !d.slots?.includes(to.slot)) || !(to.slot in p.gear) || p.gear[to.slot] === it) return;
      if (hands && seated(p)) return; if (!hands && !wearable(p, to.slot, it)) { this.say(p, lackWord(to.slot, it)); return; }
      if (hands && d.kind === 'weapon') { // зброю беремо до бою, за змоги зі свого місця
        const free = d.slots.find((s) => !p.gear[s] && wearable(p, s, it)); if (src.where.kind === 'gear') return this.hold(p, uid);
        if (free) { this.detach(p, src); p.gear[free] = it; this.autoHot(p, it); this.hold(p, uid); return done(); }
      }
      const old = p.gear[to.slot]; if (hands) this.hold(p, null); const W = src.where, from = hands && W.owner?.item && hasItem(p, W.owner.uid) ? { uid: it.uid, owner: W.owner.uid, ...(W.kind === 'att' ? { slot: W.slot } : { x: it.cx, y: it.cy, r: it.cr }) } : null;
      if (old && [...inside(old)].includes(it)) return;
      this.detach(p, src); p.gear[to.slot] = it; if (!hands) this.autoHot(p, it);
      if (from) { if (old && p.from?.uid === old.uid) this.putBack(p, old) && (from.was = true); p.from = from; }
      if (old && !from?.was) {
        if (src.where.kind === 'gear' && (src.where.slot === 'carry' || (ITEMS[old.item].slots?.includes(src.where.slot) && wearable(p, src.where.slot, old)))) p.gear[src.where.slot] = old;
        else if (src.where.kind === 'cargo' && !loaded(old) && [...allItems(p)].includes(src.where.owner) && canPlace(src.where.owner, old, it.cx, it.cy, it.cr)) putInCargo(src.where.owner, old, it.cx, it.cy, it.cr);
        else if (!this.stow(p, old, false)) this.dropNear(p, old);
      }
      if (hands && d.kind === 'weapon') this.hold(p, uid);
      return done();
    }
    const own = this.vehicles.find((v) => v.uid === to.owner && this.nearbyCars(p).includes(v)) ?? this.nearbyBodies(p).find((b) => b.uid === to.owner) ?? this.nearbyFires(p).find((b) => b.uid === to.owner) ?? this.nearbyBoxes(p).find((b) => b.uid === to.owner) ?? this.locate(p, to.owner)?.it;
    if (!own || own === it || [...inside(it)].includes(own)) return;
    if (to.kind === 'att') {
      if (ITEMS[own.item]?.kind === 'wear') own.att ??= {}; if (!own.att || !fitsAtt(own, to.slot, it) || own.att[to.slot] === it) return;
      if (own.type && ((own.driver !== null && !p.room) || Math.abs(own.speed) > 0.5)) return;
      if (own.type && d.mount) return this.wrench(p, own, to.slot, it);
      if (to.slot === 'mag') return this.startSwap(p, own, it);
      if (own.fire && !fireSlots(own).includes(to.slot)) return;
      if (own.box !== undefined) own.mine = true; const old = own.att[to.slot];
      if (own.fire && !ITEMS[it.item].cook && it.count > 1) { if (old) return; it.count--; own.att[to.slot] = this.make(it.item); this.emit({ type: 'sizzle', x: own.x, y: own.y, z: own.z }); return done(); } // на рожен по шматку
      if (d.kind === 'tackle' && it.count > 1) { it.count--; own.att[to.slot] = this.make(it.item); } else { this.detach(p, src); own.att[to.slot] = it; }
      if (old) this.giveOrDrop(p, old);
      if (d.kind === 'camp') this.emit({ type: 'build', x: own.x, y: own.y, z: own.z }); else this.emit({ type: 'click', player: p.id });
      return done();
    }
    if (to.kind !== 'cargo' || own.fire || !cargoSize(own)) return;
    if (loaded(it)) { this.say(p, 'Спершу спорожни цю річ'); return; }
    if (!own.type && !own.pockets && this.locate(p, own.uid).where.kind === 'cargo') return;
    const over = own.cargo.find((o) => o !== it && o.item === it.item && maxStack(o) > 1 && to.x >= o.cx && to.y >= o.cy && to.x < o.cx + sizeIn(own, o)[0] && to.y < o.cy + sizeIn(own, o)[1]);
    if (over) {
      const k = Math.min(it.count, maxStack(over) - over.count); if (!k) return;
      mixAge(over, it); over.count += k; it.count -= k; if (!it.count) this.detach(p, src);
      return done();
    }
    if (own.box !== undefined) own.mine = true; if (!canPlace(own, it, to.x, to.y, to.r)) return;
    this.detach(p, src); putInCargo(own, it, to.x, to.y, to.r); done();
  }

  split(p, uid, part) {
    const f = this.locate(p, uid);
    if (!f || f.it.count < 2) return;
    const n = part > 0 ? Math.min(Math.floor(part), f.it.count - 1) : Math.floor(f.it.count / 2), half = this.make(f.it.item, n, f.it.by === undefined ? {} : { by: f.it.by });
    const owners = f.where.kind === 'cargo' ? [f.where.owner, ...containersOf(p)] : containersOf(p);
    for (const c of owners) { const s = findSpace(c, half); if (s) { f.it.count -= n; putInCargo(c, half, s.x, s.y, s.r); return; } }
    this.say(p, 'Немає місця, щоб розділити');
  }

  /** Кобуру чи піхви зняли: зброя, що в них була, лишається в руках, лягає в сумку або падає. */
  unsling(p) {
    for (const s of ['holster', 'melee']) { const it = p.gear[s]; if (!it || wearable(p, s, it)) continue; p.gear[s] = null; if (p.held === it.uid && !p.gear.carry && !seated(p)) p.gear.carry = it; else if (!this.stow(p, it, true, false)) this.dropNear(p, it); }
  }
  /** Річ перетягли просто на фігуру: сама знаходить своє місце на тілі, а модуль чіпляється туди, де є вільне гніздо. */
  don(p, uid) {
    const f = this.locate(p, uid); if (!f) return; const { it } = f, d = ITEMS[it.item], l = (d.slots ?? []).filter((s) => s !== 'carry');
    if (l.length) { const ok = l.filter((s) => wearable(p, s, it)), s = ok.find((k) => !p.gear[k]) ?? ok[0]; if (!s) return this.say(p, lackWord(l[0], it)); return this.put(p, uid, { kind: 'gear', slot: s }); }
    const worn = Object.entries(p.gear).filter(([s, g]) => g && s !== 'carry' && g !== it && ITEMS[g.item].kind === 'wear').map(([, g]) => g), own = typeof d.att === 'string' && worn.find((g) => freeSlot(g, it));
    if (own) return this.put(p, uid, { kind: 'att', owner: own.uid, slot: freeSlot(own, it) });
    if (f.where.kind === 'ground' || !hasItem(p, uid)) return this.takeItem(p, f); this.say(p, d.kind === 'module' ? `Немає куди причепити: на вдягненому немає вільного місця «${ATT[d.att] ?? ATT[`${d.att}1`]}»` : 'Цього не вдягнеш');
  }

  /** Після будь-якого переміщення прибирає посилання на те, чого вже немає. */
  tidy(p) {
    this.unsling(p);
    const have = new Set(); for (const it of allItems(p)) have.add(it.uid);
    p.hotbar = p.hotbar.map((u) => (have.has(u) ? u : null));
    if (p.held !== null && !have.has(p.held)) this.hold(p, null);
    if (p.action?.uid !== undefined && !have.has(p.action.uid)) p.action = null;
  }

  // ---------- збірка авто ----------
  heavy(where, it) { return where.kind === 'att' && !!where.owner.type && !!ITEMS[it.item].mount; }
  toolsNear(p) { const box = (it) => it?.item === 'toolbox'; return has(p, 'toolbox') || this.nearbyLoot(p).some((l) => box(l.it)) || this.nearbyCars(p).some((v) => v.cargo.some(box)); }
  /** Шукає деталь для гнізда: в руках і сумках, на землі, в багажниках поруч. */
  partNear(p, slot) {
    const id = partFor(slot), ok = (it) => it.item === id, all = [...allItems(p), ...this.nearbyLoot(p).map((l) => l.it), ...this.nearbyCars(p).flatMap((v) => v.cargo)].filter(ok);
    return all.find((it) => !it.flat) ?? all[0] ?? null; // ціле колесо раніше за пробите
  }
  mount(p, owner, slot) {
    const v = this.nearbyCars(p).find((c) => c.uid === owner); if (!v || !(slot in v.att) || v.att[slot]) return;
    const it = this.partNear(p, slot); if (!it) { this.say(p, `Потрібно: ${ITEMS[partFor(slot)].name}`); return; }
    this.put(p, it.uid, { kind: 'att', owner, slot });
  }
  /** Ставить або знімає важку деталь: це час, інструменти й порядок робіт. */
  wrench(p, v, slot, it) {
    const d = ITEMS[it.item], putting = v.att[slot] !== it;
    if (p.action || p.vehicle !== null) return;
    const bad = mountTrouble(v, slot, d, putting) ?? (this.toolsNear(p) ? null : 'Потрібен набір інструментів: у сумці, багажнику або поруч'); if (bad) { this.say(p, bad); return; }
    this.hold(p, null); p.action = { type: 'wrench', car: v.uid, slot, part: it.uid, putting, t: 0, dur: d.mount * deft(p, 'auto') * ease(p, 'repair', 'wrench'), label: `${putting ? 'Встановлюю' : 'Знімаю'}: ${d.name}` }; this.emit({ type: 'use', player: p.id, kind: 'service' });
  }
  finishWrench(p, { car, slot, part, putting }) {
    const v = this.nearbyCars(p).find((c) => c.uid === car), f = this.locate(p, part); if (!v || !f) return;
    const { it } = f, d = ITEMS[it.item]; if (mountTrouble(v, slot, d, putting)) return;
    this.detach(p, f);
    if (putting) { v.att[slot] = it; delete v.wear.off[slot]; if (String(it.dye) === String(paintOf(v))) delete it.dye; this.say(p, carTrouble(v) ?? 'Авто на ходу'); }
    else { delete v.wear.off[slot]; if (d.panel) it.dye ??= paintOf(v); this.giveOrDrop(p, it); }
    v.settled = false; this.tidy(p); this.emit({ type: 'mount', x: v.x, y: v.y, z: v.z });
  }

  hold(p, uid) {
    if (p.held === uid) return;
    const c = p.gear.carry; if (uid !== null && c && c.uid !== uid) { p.gear.carry = null; if (!this.stow(p, c, false)) this.dropNear(p, c); } // руки одні: ношу в сумку або на землю
    p.held = uid; p.action = null; p.burst = 0; p.cool = Math.max(p.cool, 0.35); this.emit({ type: 'equip', player: p.id });
  }

  /** Прибрати з рук: зброю на місце, річ у сумку. */
  putAway(p) {
    const c = p.gear.carry; if (p.held !== c?.uid) this.hold(p, null);
    if (!c || p.action) return;
    p.gear.carry = null; const was = p.held; if (this.stow(p, c, true, false)) { if (was === c.uid) this.hold(p, null); this.tidy(p); this.emit({ type: 'pickup', player: p.id }); return; }
    p.gear.carry = c; this.say(p, 'Немає куди покласти. G: викинути');
  }

  useItem(p, uid, target) {
    const f = this.locate(p, uid); if (!f) return;
    const { it } = f, d = ITEMS[it.item], mine = !!hasItem(p, uid);
    if (d.kind === 'weapon') {
      if (!mine) { this.takeItem(p, f); if (!hasItem(p, uid)) return; }
      this.hold(p, p.held === uid ? null : uid); return;
    }
    if (d.kind === 'wear') { if (f.where.kind !== 'gear' || f.where.slot === 'carry') this.put(p, uid, { kind: 'gear', slot: d.slots[0] }); return; }
    if (d.kind === 'tackle') { const w = [p.gear.carry, ...allItems(p)].find((o) => o && ITEMS[o.item].test && d.att && !(o.att ?? {})[d.att]) ?? (ITEMS[p.gear.carry?.item]?.test && d.att ? p.gear.carry : null); if (w && f.where.owner !== w) this.put(p, uid, { kind: 'att', owner: w.uid, slot: d.att }); else this.say(p, d.att ? 'Немає вудки, на яку це причепити' : 'Це наживка: вудка візьме її сама, коли закинеш'); return; }
    if (d.kind === 'att') {
      const w = this.heldItem(p) ?? [...allItems(p)].find((o) => o.att && fitsAtt(o, d.att, it));
      if (w?.att && fitsAtt(w, d.att, it)) this.put(p, uid, { kind: 'att', owner: w.uid, slot: d.att }); else this.say(p, 'Немає зброї, до якої це підходить');
      return;
    }
    if (d.kind === 'mag') {
      if (p.gear.carry === it) return this.handleMag(p, it); // у руках: набити, повний вставити
      const gun = this.gunFor(p, it); if (gun && f.where.kind !== 'att') this.startSwap(p, gun, it); else this.startRounds(p, uid); return;
    }
    if (d.kind === 'part' || d.kind === 'box') {
      const v = this.nearbyCars(p)[0], slot = v && Object.keys(v.att).find((s) => !v.att[s] && fitsAtt(v, s, it));
      if (slot) this.put(p, uid, { kind: 'att', owner: v.uid, slot }); else this.say(p, d.kind === 'box' ? (v ? `${VEHICLES[v.type].name}: немає місця під цей розмір` : 'Постав на землю або підійди до авто з багажним місцем') : v ? 'Тут уже все встановлено' : 'Підійди до автомобіля');
      return;
    }
    if (it.item === 'radio' && p.gear.carry === it) return this.emit({ type: 'rig', player: p.id }); // рація в руках: її панель
    if (d.kind === 'module') {
      const worn = f.where.kind === 'att' ? null : Object.entries(p.gear).filter(([s, g]) => g && s !== 'carry').map(([, g]) => g).find((g) => freeSlot(g, it));
      if (worn) return this.put(p, uid, { kind: 'att', owner: worn.uid, slot: freeSlot(worn, it) });
      if (it.item !== 'radio') { this.say(p, f.where.kind === 'att' ? 'Уже причеплено' : `Немає куди причепити: на вдягненому немає вільного місця «${ATT[d.att] ?? ATT[`${d.att}1`]}»`); return; }
      tweak(this, p, it, 'power'); return;
    }
    if (it.item === 'chlorine') return this.purify(p);
    if (it.item === 'stashnote') return readNote(this, p, f); if (it.item === 'labnote') return readLab(this, p, it);
    if (it.item === 'keyfob') { carAct(this, p, { do: 'lock', uid: it.car }); return; }
    if (it.item === 'airbrush') return openPaint(this, p);
    if (it.item === 'codelock') { hang(this, p); return; }
    if (it.item === 'map') { this.emit({ type: 'map', player: p.id }); return; }
    if (it.item === 'compass') { this.say(p, `Дивишся ${sideOf(-Math.sin(p.yaw), -Math.cos(p.yaw))}`); return; }
    if (d.kind === 'light') return this.lightTorch(p, it);
    if (it.item === 'alarm') return tweak(this, p, it, it.wait > 0 || it.ring > 0 ? 'off' : 'set', it.set ?? GADGET.alarm[1]);
    if (it.item === 'harmonica') return tweak(this, p, it, 'play'); if (METERS[it.item]) return tweak(this, p, it, 'power'); if (it.item === 'snare') return setSnare(this, p, f); if (TRAPS[it.item]) return setTrapDown(this, p, f); if (it.item === 'fishtrap') return setTrap(this, p, f);
    if (['cricket', 'vane', 'helm', 'rod', 'spinrod'].includes(it.item)) { if (p.gear.carry !== it) return this.put(p, uid, { kind: 'gear', slot: 'carry' }); this.say(p, !SCANNERS[it.item] ? 'Стань біля води, глянь на неї й тисни E' : it.item === 'cricket' ? 'Іди й слухай: що ближче Серце, то частіше пищить' : 'Дивись на екран: він веде до Серця'); return; }
    if (d.kind === 'find') { this.say(p, 'Діє сама, поки лежить у кишені'); return; }
    if (d.sparks) return tweak(this, p, it, 'flick');
    if (d.view || d.blast) { if (p.gear.carry !== it) return this.put(p, uid, { kind: 'gear', slot: 'carry' }); this.say(p, d.view ? 'Тримай ПКМ, щоб дивитися' : 'T: кинути'); return; }
    if (d.kind === 'junk') { const id = `strip_${it.item}`; if (canCraft(p, id, nearItems(this, p))) return this.craft(p, id); this.say(p, `Розібрати на деталі: потрібна викрутка або мультитул`); return; }
    if (d.kind === 'tool') { this.say(p, 'Знаряддя: досить мати із собою, коли майструєш'); return; }
    if (d.teach && knows(p, d.teach)) { this.say(p, 'Це ти вже читав: можна хіба пустити на розпал'); return; }
    if (p.room && (d.place || d.kind === 'camp' || TRAPS[it.item] || ['snare', 'fishtrap', 'codelock'].includes(it.item))) { this.say(p, 'У будці цього не поставити'); return; }
    if (d.place) { if (p.gear.carry !== it) return this.put(p, uid, { kind: 'gear', slot: 'carry' }); if (buildFort(this, p, d.place, it)) { p.gear.carry = null; this.tidy(p); } return; }
    if (d.gas) { const F = this.nearbyFires(p).find((q) => q.gas && !q.att.gas); if (F) this.put(p, uid, { kind: 'att', owner: F.uid, slot: 'gas' }); else this.say(p, 'Підійди до плити, відчини її (E) і підключи балон'); return; }
    if (d.kind === 'camp') { const F = this.nearbyFires(p)[0], s = F && modSlots(F).find((k) => !F.att[k] && fitsAtt(F, k, it)); if (s) this.put(p, uid, { kind: 'att', owner: F.uid, slot: s }); else this.say(p, F ? 'Біля цього вогнища місце зайняте' : 'Це модуль: постав біля вогнища'); return; }
    if (it.item === 'stick' && p.gear.carry === it) return this.craft(p, 'snap');
    if (d.kind === 'material') { this.say(p, p.gear.carry === it ? 'Наведись на іншу річ і натисни Q, щоб поєднати' : 'Візьми в руки й додай іншу річ'); return; }
    if (d.fluid) { if (p.gear.carry !== it) { this.put(p, uid, { kind: 'gear', slot: 'carry' }); this.say(p, `Глянь на ${{ water: 'радіатор', oil: 'двигун', fuel: 'бак' }[d.fluid]} авто й тисни E`); return; } const f = this.findInteract(p); return f?.kind === 'port' ? usePort(this, p, f.ref, f.what) : startLid(this, p, it); }
    if (!d.time || p.action) return; const fix = d.kind === 'care' ? (target ? hasItem(p, target) : ['cloth', 'armor'].includes(d.care.on) ? this.shabby(p, it) : this.heldItem(p)) : null, gun = fix?.uid ?? p.held;
    if (d.kind === 'care') { const bad = careTrouble(it, fix); if (bad) { this.say(p, bad); return; } }
    if (d.vol && !(it.water > 0) && !it.soup) { this.say(p, 'Порожньо. Набери води в колодязі або водоймі'); return; }
    if (!mine && !d.vol) { this.takeItem(p, f); if (!hasItem(p, uid)) return; }
    if (d.kind === 'medical') { const bad = medTrouble(this, p, it, has); if (bad) { this.say(p, bad); return; } }
    if (d.kind === 'service' && !this.nearbyCars(p).length) { this.say(p, 'Підійди до автомобіля'); return; }
    p.action = { type: 'use', uid, item: it.item, target: gun, t: 0, dur: d.time * (d.kind === 'medical' ? deft(p, 'medic') * ease(p, 'heal', 'medic') : 1), ...(d.kind === 'book' ? { label: 'Читаю' } : d.kind === 'keep' ? { label: 'Розглядаю' } : {}) };
    this.emit({ type: 'use', player: p.id, kind: d.kind });
  }

  /** Найгірша з речей гравця, яку можна полагодити цим набором: спершу вдягнене. */
  shabby(p, tool) {
    const list = wornList(p).flatMap(([, g]) => [g, ...Object.values(g.att ?? {})]).filter(Boolean), l = (list.some((i) => !careTrouble(tool, i)) ? list : [...allItems(p)]).filter((i) => !careTrouble(tool, i));
    return l.sort((a, b) => (a.cond ?? 100) - (b.cond ?? 100))[0] ?? null;
  }
  /** Зброя гравця, до якої підходить магазин: спершу та, що в руках, далі та, що без магазина. */
  gunFor(p, mag) {
    const held = this.heldItem(p), home = p.magHome && hasItem(p, p.magHome); if (held && fitsAtt(held, 'mag', mag)) return held; if (home && !home.att?.mag && fitsAtt(home, 'mag', mag)) return home;
    return [...Object.values(p.gear), p.gear.vest?.att?.side].filter((g) => g && ITEMS[g.item].mag && fitsAtt(g, 'mag', mag)).sort((a, b) => !!a.att.mag - !!b.att.mag)[0] ?? null;
  }
  roundsFor(p, item) { return countItem(p, item) + nearItems(this, p).reduce((s, i) => s + worth(i, item), 0); }
  /** R у руках із магазином: набиває його, а повний (або коли набоїв більше немає) вставляє у зброю, з якої його вийняли. */
  handleMag(p, mag) {
    const d = ITEMS[mag.item], gun = this.gunFor(p, mag); if (p.action) return;
    if (mag.ammo < d.cap && this.pickRound(p, mag)) return this.startRounds(p, mag.uid);
    if (gun) this.startSwap(p, gun, mag); else this.say(p, mag.ammo ? 'Немає зброї під цей магазин' : this.noRound(p, mag));
  }
  /** R затримати: магазин виходить у руку, а зброя ховається; зброю без магазина розряджає по набою, магазин у руках висипає. */
  eject(p) {
    if (p.action?.type === 'rounds') { p.action = null; return; } if (p.action || steering(this, p)) return; const load = burden(p), s = this.heldItem(p); if (load && ITEMS[load.item].cap) return this.startRounds(p, load.uid, true);
    const u = subOn(s); if (u) { if (!(u.it.ammo > 0)) return this.say(p, 'Порожньо'); this.pour(p, u.it.shell ?? u.d.gun.ammo, u.it.ammo); u.it.ammo = 0; this.tidy(p); return this.emit({ type: 'round', player: p.id }); }
    if (!s || !ITEMS[s.item].mag) return this.say(p, 'Візьми в руки зброю або магазин'); if (!fed(s.item)) return this.startRounds(p, s.uid, true); if (!s.att.mag) return this.say(p, 'Магазин уже вийнято');
    p.action = { type: 'eject', uid: s.uid, t: 0, dur: ITEMS[s.item].reload * 0.4 * ease(p, 'aim', 'reload'), label: 'Виймаю магазин' }; this.emit({ type: 'reload', player: p.id, dur: p.action.dur * 1.6 });
  }
  finishEject(p, uid) {
    const gun = hasItem(p, uid), mag = gun?.att?.mag; if (!mag) return; this.detach(p, { it: mag, where: { kind: 'att', owner: gun, slot: 'mag' } }); p.magHome = gun.uid;
    if (p.gear.carry) { this.giveOrDrop(p, mag); this.say(p, 'Руки зайняті: магазин у сумці'); return; } this.hold(p, null); p.gear.carry = mag; p.from = { uid: mag.uid, owner: gun.uid, slot: 'mag' }; this.tidy(p);
    this.say(p, mag.ammo >= ITEMS[mag.item].cap ? 'R: вставити магазин назад' : this.pickRound(p, mag) ? 'R: набити магазин. Тримай R: висипати' : 'Набоїв під нього немає. R: вставити назад');
  }

  /** Подивитися, скільки приблизно набоїв: магазин виймають на долоню, барабан відкидають. */
  startCheck(p) {
    if (mounted(p)) return checkBelt(this, p); if (atPost(p)) return checkShells(this, p);
    if (p.action || steering(this, p)) return;
    const load = burden(p), it = load && ITEMS[load.item].cap ? load : this.heldItem(p), d = it && ITEMS[it.item]; if (!d?.cap && !d?.mag) { this.say(p, 'Візьми в руки зброю або магазин'); return; }
    if (fed(it.item) && !it.att.mag) { this.say(p, 'Магазина немає'); return; }
    p.action = { type: 'check', uid: it.uid, t: 0, dur: 2.1 }; this.emit({ type: 'check', player: p.id });
  }

  startReload(p, dry = false) {
    if (mounted(p)) return startBelt(this, p); if (atPost(p)) return startShells(this, p);
    const s = this.heldItem(p), def = this.weaponOf(p), load = burden(p);
    if (s?.jam && !p.action) { p.action = { type: 'unjam', uid: s.uid, t: 0, dur: 1.2 }; this.emit({ type: 'reload', player: p.id, dur: 1.2 }); return; }
    if (p.action?.type === 'rounds') { const A = p.action, m = !A.out && load && ITEMS[load.item].cap && this.gunFor(p, load); p.action = null; if (m) this.startSwap(p, m, load); return; } // R ще раз: досить набивати, магазин на місце
    if (load && ITEMS[load.item].cap && !steering(this, p)) return this.handleMag(p, load);
    if (p.action || steering(this, p) || !def.mag) return; if (def.sub) return this.startSub(p, s);
    if (fed(s.item)) return this.reloadMag(p, s, def, dry);
    if (s.ammo < def.mag) this.startRounds(p, s.uid);
  }
  /** Заряджає підствольне: гранату або набої 12 калібру просто в нього. */
  startSub(p, gun, want = null) {
    const u = second(gun, ITEMS); if (!u || p.action || steering(this, p)) return; u.it.ammo ??= 0; if (u.it.ammo >= u.d.gun.mag) return this.say(p, 'Підствольне заряджене');
    const kind = this.pickRound(p, u.it, want); if (!kind) return this.say(p, this.noRound(p, u.it)); this.hold(p, gun.uid);
    const dur = u.d.gun.reload * ease(p, 'aim', 'reload'); p.action = { type: 'reload', uid: gun.uid, sub: kind, t: 0, dur, label: `Заряджаю: ${u.d.name}` }; this.emit({ type: 'reload', player: p.id, dur });
  }

  /** R для зброї з магазином: повніший магазин із сумок, а як немає, то взяти той, що є, в руки й набити. dry: клацнув порожньою, тоді зброю з рук не прибираємо. */
  reloadMag(p, gun, def, dry) {
    const mags = [...allItems(p)].filter((i) => i !== gun.att.mag && ITEMS[i.item].cap && ITEMS[i.item].fits.includes(gun.item)), best = mags.filter((i) => i.ammo > 0).sort((a, b) => b.ammo - a.ammo)[0], inner = gun.att.mag ?? mags[0], rounds = inner && this.pickRound(p, inner, null, gun.att.mag ? gun.ammo : inner.ammo, gun.att.mag ? gun.shell : inner.shell);
    if (best && (!gun.att.mag || best.ammo > gun.ammo)) return this.startSwap(p, gun, best);
    if (gun.att.mag && gun.ammo >= def.mag) return;
    if (!rounds) { this.say(p, !gun.att.mag && !mags.length ? `Потрібен магазин: ${ITEMS[magFor(gun.item)].name}` : gun.att.mag ? this.noRound(p, gun) : this.noRound(p, mags[0])); return; }
    if (dry && (gun.att.mag || mags.length)) { this.say(p, 'Повних магазинів немає. R: набити'); return; }
    if (gun.att.mag) return this.startRounds(p, gun.att.mag.uid, false, gun.uid);
    if (mags.length) return this.startRounds(p, mags[0].uid, false, gun.uid); this.say(p, `Потрібен магазин: ${ITEMS[magFor(gun.item)].name}`);
  }
  startSwap(p, gun, mag) {
    if (p.action || steering(this, p) || !fitsAtt(gun, 'mag', mag)) return; const dur = ITEMS[gun.item].reload * (ITEMS[mag.item].mod?.reload ?? 1) * ease(p, 'aim', 'reload');
    if (hasItem(p, gun.uid)) this.hold(p, gun.uid); // магазин із рук іде в сумку або під ноги, звідки його й візьме
    p.action = { type: 'reload', uid: gun.uid, mag: mag.uid, t: 0, dur }; this.emit({ type: 'reload', player: p.id, dur });
  }
  finishSwap(p, gun, uid) {
    const f = this.locate(p, uid), old = gun.att.mag; if (!f || f.where.kind === 'att') return;
    this.detach(p, f); if (old) { old.ammo = gun.ammo; this.kindOf(old, gun.shell); gun.att.mag = null; } this.seat(gun, f.it); if (old && !this.stow(p, old, false)) this.dropNear(p, old); this.tidy(p);
  }
  /** Заряджає (або out: розряджає) магазин чи зброю по одному набою. gun: куди вставити готовий магазин, max: не більше стількох набоїв. */
  startRounds(p, uid, out = false, gun = null, max = Infinity, want = null) {
    const f = this.locate(p, uid), it = f?.it; if (!it || p.action || steering(this, p)) return;
    const d = ITEMS[it.item]; if (!d.cap && !d.mag) return;
    if (!hasItem(p, uid)) { this.say(p, d.cap ? 'Спершу візьми магазин' : 'Спершу візьми зброю'); return; }
    if (fed(it.item)) { if (it.att.mag) this.startRounds(p, it.att.mag.uid, out, uid, max, want); else this.say(p, 'Магазин уже вийнято'); return; } // магазин виходить у руки, а потім вертається
    const host = f.where?.kind === 'att' ? f.where.owner : it, cap = d.cap ?? weaponStats(it).mag, have = host.ammo, kind = out ? host.shell ?? d.ammo : this.pickRound(p, it, want, have, host.shell), n = Math.min(max > 0 ? max : Infinity, out ? have : Math.min(cap - have, kind ? this.roundsFor(p, kind) : 0));
    if (n <= 0) { this.say(p, out ? 'Порожньо' : have >= cap ? (d.cap ? 'Магазин повний' : 'Уже заряджено') : this.noRound(p, it, have, host.shell)); return; }
    if (d.cap) { if (p.gear.carry !== it) this.put(p, uid, { kind: 'gear', slot: 'carry' }); if (p.gear.carry !== it) return; if (p.held !== null) this.hold(p, null); } else this.hold(p, uid); // лише в руках
    const [lead, each, tail] = LOADING[d.cap ? 'mag' : d.load].map((v) => v * ease(p, 'aim', 'reload'));
    p.action = { type: 'rounds', uid, out, gun, ammo: kind, t: 0, at: lead + each, left: n, lead, each, tail, dur: lead + n * each + tail, label: `${out ? 'Розряджаю' : d.cap ? 'Набиваю' : 'Заряджаю'}: ${d.name}${ITEMS[kind].round in KINDS_OF_ROUND ? `, ${ITEMS[kind].slug ? ITEMS[kind].name.toLowerCase() : KINDS_OF_ROUND[ITEMS[kind].round].name}` : ''}` };
  }
  stepRounds(p, dt) {
    const a = p.action, it = hasItem(p, a.uid), d = it && ITEMS[it.item], cap = d && (d.cap ?? weaponStats(it).mag); if (!it) { p.action = null; return; }
    for (a.t += dt; a.left > 0 && a.t >= a.at; a.at += a.each) {
      if (a.out ? it.ammo > 0 : it.ammo < cap && this.spend(p, a.ammo, 1)) { if (!a.out) this.kindOf(it, a.ammo); it.ammo += a.out ? -1 : 1; if (a.out) this.pour(p, a.ammo, 1); this.emit({ type: 'round', player: p.id }); a.left--; } else { a.left = 0; a.dur = a.t + a.tail; }
      if (p.action !== a) return; // набій не вліз у сумку й посунув ношу
    }
    if (a.left > 0 || a.t < a.dur - 1e-6) return;
    p.action = null; this.tidy(p); const gun = a.gun && hasItem(p, a.gun); if (gun) this.startSwap(p, gun, it); else if (d.cap && !a.out && this.gunFor(p, it)) this.say(p, it.ammo >= d.cap ? 'Магазин повний. R: вставити у зброю' : 'Набої скінчилися. R: вставити магазин');
  }
  /** Висипає набої в сумку, до стосу поруч або на землю. */
  pour(p, item, n) {
    const it = this.make(item, n); mergeInto(p, it);
    for (const l of this.nearbyLoot(p)) if (it.count && l.it.item === item && l.it.count < maxStack(it)) { const k = Math.min(it.count, maxStack(it) - l.it.count); l.it.count += k; it.count -= k; }
    if (it.count && !this.stow(p, it, false)) this.dropNear(p, it);
  }
  bagsOf(p) { return [...allItems(p)].filter((i) => i.item === 'bloodbag'); }
  unknownBag(p) { return this.bagsOf(p).find((b) => !b.known) ?? null; }

  finishAction(p) {
    const a = p.action; p.action = null; if (a.type === 'raise') return finishRaise(this, p, a.id); if (a.type === 'belt') return finishBelt(this, p); if (a.type === 'pods') return finishPods(this, p); if (a.type === 'shells') return finishShells(this, p); if (a.type === 'tube') return finishTube(this, p, a.n); if (a.type === 'grab') return finishGrab(this, p, a); if (a.type === 'study') return finishStudy(this, p, a);
    if (a.type === 'eject') return this.finishEject(p, a.uid); if (a.type === 'craft') return this.finishCraft(p, a.id, a.cloth); if (a.type === 'raze') return razeFort(this, p, a.id); if (a.type === 'mend') return finishMend(this, p, a.id); if (a.type === 'strip') return finishStrip(this, p, a.id);
    if (a.type === 'trap') return finishTrap(this, p, a); if (a.type === 'disarm') return finishDisarm(this, p, a); if (a.type === 'unsnag') { p.snag = 0; return; } if (a.type === 'dig') return finishDig(this, p, a.id);
    if (a.type === 'cap') return finishCap(this, p, a); if (a.type === 'cells') return finishCells(this, p, a); if (a.type === 'paint') return finishPaint(this, p, a); if (a.type === 'lid') return finishLid(this, p, a);
    if (a.type === 'wheel') { grow(this, p, 'repair', SKILL.xp.wrench); return finishWheel(this, p, a); }
    if (a.type === 'wrench') { grow(this, p, 'repair', SKILL.xp.wrench); return this.finishWrench(p, a); }
    if (a.type === 'skin') return this.finishSkin(p, a.id);
    if (a.type === 'forage') return a.wild ? this.finishWild(p, a) : this.finishForage(p, a.id);
    if (a.type === 'yard') return finishYard(this, p, a); if (a.type === 'memo') return finishMemo(this, p, a); if (a.type === 'tend') return finishTend(this, p, a);
    if (a.type === 'open') return this.finishOpen(p, a.id, a.pick);
    if (a.type === 'sleep') return wakeUp(this, p);
    if (a.type === 'build') return this.finishBuild(p, a);
    const it = hasItem(p, a.uid) ?? (ITEMS[a.item]?.vol ? this.locate(p, a.uid)?.it : null); // з казана їдять просто над вогнем
    if (!it) return;
    if (a.type === 'play') { p.stamina = 100; if (p.byFire) { p.hp = Math.min(100, p.hp + GADGET.cheer); this.say(p, 'На душі стало тепліше'); } return; }
    if (a.type === 'unjam') { it.jam = false; return; }
    if (a.type === 'check') { const d = ITEMS[it.item], w = roughly(it.ammo, d.cap ?? weaponStats(it).mag), k = it.ammo > 0 && ITEMS[loadOf(it)].name.toLowerCase(), u = second(it, ITEMS); this.say(p, `${d.cap || fed(it.item) ? 'У магазині' : 'Заряджено'}: ${w}${k ? `, ${k}` : ''}${u ? `. Під стволом: ${u.it.ammo > 0 ? `${ITEMS[u.it.shell ?? u.d.gun.ammo].name.toLowerCase()}, ${u.it.ammo}` : 'порожньо'}` : ''}`); return; }
    if (a.type === 'reload' && a.mag) return this.finishSwap(p, it, a.mag);
    if (a.type === 'reload') { const u = second(it, ITEMS); if (!u || !a.sub) return; const n = this.spend(p, a.sub, u.d.gun.mag - (u.it.ammo ?? 0)); if (n) { this.kindOf(u.it, a.sub); u.it.ammo = (u.it.ammo ?? 0) + n; } this.tidy(p); return; }
    const d = ITEMS[it.item];
    if (d.vol) { sip(this, p, it); return; }
    if (d.teach) { (p.know ??= {})[d.teach] = true; this.say(p, `${LORE[d.teach][0]}. ${LORE[d.teach][1]}`); deed(this, p, 'book'); return; }
    if (d.kind === 'keep') { this.say(p, d.say); if (!p.trove?.[it.item]) { (p.trove ??= {})[it.item] = true; deed(this, p, 'keep'); } return; }
    if (d.gauge) { this.say(p, gaugeWord(p)); return; }
    if (d.kind === 'service') {
      const v = this.nearbyCars(p)[0]; if (!v) return; if (d.alarm) { if (!fitAlarm(this, p, v)) return; if (!--it.count) this.detach(p, this.locate(p, it.uid)); this.tidy(p); return; }
      v.hp = Math.min(100, v.hp + d.repair * edge(p, 'repair', 'care')); mend(v); grow(this, p, 'repair', SKILL.xp.service);
      this.say(p, `Стан автомобіля: ${Math.round(v.hp)}%`);
    }
    p.food = clamp(p.food + (d.food ?? 0) * (knows(p, 'cook') ? 1.15 : 1) * (d.food > 0 ? edge(p, 'cook', 'dish') : 1), 0, 100); if (COOKED.has(it.item)) relish(this, p);
    if (d.water > 0) quaff(this, p, d.water); else p.water = clamp(p.water + (d.water ?? 0), 0, 100);
    p.hp = clamp(p.hp + (d.heal ?? 0), 0, 100);
    if (d.kind === 'medical') { const bad = medTrouble(this, p, it, has); if (bad) { this.say(p, bad); return; } }
    const meds = { ...p.meds }, give = d.kind === 'medical' || d.raw ? treat(this, p, it) : []; if (d.kind === 'medical' && !d.gauge) { const k = edge(p, 'heal', 'last'); for (const m in p.meds) if (p.meds[m] > (meds[m] ?? 0)) p.meds[m] = (meds[m] ?? 0) + (p.meds[m] - (meds[m] ?? 0)) * k; if (d.stopBleed || d.patch || d.splint) p.hp = Math.min(100, p.hp + SKILL.gain.mend * skill(p, 'heal')); grow(this, p, 'heal', SKILL.xp.med); } if (d.kind !== 'medical') nourish(this, p, d.raw ? { ...d, med: null } : d); if (d.needs) takeItem(p, d.needs, 1); if (d.probe) { this.tidy(p); return; } if (p.down > 0 && revives(d)) rise(this, p, DOWN.self);
    if (it.dirty && !p.badWater && this.rng.chance(CAMP.dirty)) p.badWater = this.rng.range(25, 60);
    if (d.care) { const g = hasItem(p, a.target), was = g?.cond ?? 100; if (!g || careTrouble(it, g)) return; g.cond = Math.max(was, Math.min(d.care.max, was + d.care.add * edge(p, 'repair', 'care'))); g.jam = false; grow(this, p, 'repair', SKILL.xp.care); this.say(p, `${ITEMS[g.item].name}: стан ${condWord(g.cond)}`); }
    if (d.uses && (it.left = (it.left ?? d.uses) - 1) > 0) return;
    if (!--it.count) this.detach(p, this.locate(p, it.uid));
    if (d.leaves) this.giveOrDrop(p, this.make(d.leaves));
    for (const [i, extra] of give) this.giveOrDrop(p, this.make(i, 1, extra));
    this.tidy(p);
  }

  // ---------- взаємодія ----------
  /** Відчинені шафи, скрині й контейнери на відстані руки. */
  /** Чи лежить річ на чужій приватній території або в замкненій скрині. */
  foreign(p, o) { if (o.box?.startsWith?.('vault:')) return !!vaultTrouble(p, o.box.slice(6)); if (!this.homes.length) return false; if (o.box?.startsWith?.('home:')) { const f = this.forts.find((q) => q.kind === 'chest' && `home:${q.home}` === o.box); return !!f && !passes(this, p, f); } return !!closed(this, p, o.x, o.y, o.z); }
  nearbyBoxes(p) { if (p.room) return Object.values(this.carOf(p)?.house?.store ?? {}); const rides = p.vehicle !== null ? [] : nearbyRides(this, p); return p.vehicle !== null || !this.boxes.size ? rides : [...rides, ...this.boxes.values()].filter((b) => !this.foreign(p, b) && (b.line || Math.abs(b.x - p.x) < 3 && Math.abs(b.z - p.z) < 3 && Math.abs(b.y - p.y) < 1.7 && Math.hypot(b.x - p.x, b.z - p.z) < BOXES.reach + (b.pockets[0] > 7 ? 0.6 : 0))).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); }
  /** Авто, яке механік бачить зі свого місця: у крамницю машину не заведеш. */
  nearbyFixable(p) { return this.vehicles.filter((v) => Math.hypot(v.x - p.x, v.z - p.z) < 16 && Math.abs(v.speed ?? 0) < 0.5).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null; }
  nearbyCars(p) { if (p.room) return [this.carOf(p)].filter(Boolean); return this.vehicles.filter((v) => p.vehicle === v.uid || (Math.abs(p.y - v.y) < 2 && carDistance(v, p.x, p.z) < 1.9 && !barred(p, v) && !this.foreign(p, v))).sort((a, b) => carDistance(a, p.x, p.z) - carDistance(b, p.x, p.z)); }

  /** На що дивиться гравець. Клієнт бере це для підказки. */
  /** Чи нічого не затуляє точку на речі. Сама річ не рахується: упритул точка буває всередині неї. */
  seesPart(ex, ey, ez, x, y, z, brk) { const l = Math.hypot(x - ex, y - ey, z - ez) || 1, h = this.map.col.raycast(ex, ey, ez, (x - ex) / l, (y - ey) / l, (z - ez) / l, l * 0.93); return !h || h.col?.brk === brk; }
  findInteract(p) {
    if (p.room) return aimRoom(this, p); if (p.vehicle !== null) { const v = this.carOf(p); return { kind: 'exit', ref: v, seat: v && aimSeat(v, p) }; } if (p.ride) return { kind: 'off', ref: p.ride };
    const eye = p.y + eyeOf(p), cp = Math.cos(p.pitch);
    const dx = -Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cp;
    let best = null, score = 0.86;
    const test = (kind, ref, x, y, z, reach) => {
      const vx = x - p.x, vy = y - eye, vz = z - p.z, d = Math.hypot(vx, vy, vz);
      if (d > reach) return;
      const dot = (vx * dx + vy * dy + vz * dz) / (d || 1);
      if (dot > score) { score = dot; best = { kind, ref }; }
    };
    if (p.down > 0) return null; for (const q of casualties(this, p)) for (const k of [0.2, 0.8, 1.4]) test('mate', q, q.x + Math.sin(q.yaw) * k, q.y + 0.25, q.z + Math.cos(q.yaw) * k, 3.2);
    if (best) return best; { const f = wireSpot(this, p, eye, dx, dy, dz); if (f) return f; }
    for (const l of this.loot.values()) if (l.fuse === undefined && Math.abs(l.x - p.x) < 3 && Math.abs(l.z - p.z) < 3) test('loot', l, l.x, l.y + 0.08, l.z, PLAYER.reach);
    if (best) return best;
    if (inPocket(p.x)) for (const [i, e] of EPOCHS.entries()) if (memoOpen(this, i)) { const c = at(e, 'root'); test('memo', { i }, c.x, this.map.terrain.height(c.x, c.z) + 1.3, c.z, 3); }
    for (const f of this.map.folk ?? []) if (Math.abs(f.x - p.x) < 4 && Math.abs(f.z - p.z) < 4 && Math.abs(f.y - p.y) < 2) test('folk', f, f.x, clamp(eye, f.y + 0.6, f.y + 1.6), f.z, 3.6);
    for (const z of this.zombies) if (z.side && Math.abs(z.x - p.x) < 4 && Math.abs(z.z - p.z) < 4 && Math.abs(z.y - p.y) < 2 && talkable(z, p)) test('folk', faceOf(z), z.x, clamp(eye, z.y + 0.6, z.y + 1.6), z.z, 3.6);
    for (const b of this.map.banks ?? []) if (Math.abs(b.x - p.x) < 4 && Math.abs(b.z - p.z) < 4) test('bank', b, b.x, b.y + 0.7, b.z, 2.6);
    for (const f of this.forts) if (Math.abs(f.x - p.x) < 5 && Math.abs(f.z - p.z) < 5 && Math.abs(f.y - p.y) < 3.2 && f.kind !== 'boards') { const [fx, fz] = f.w ? [clamp(p.x + dx * 1.2, f.x - Math.abs(Math.cos(f.rot)) * f.w / 2, f.x + Math.abs(Math.cos(f.rot)) * f.w / 2), clamp(p.z + dz * 1.2, f.z - Math.abs(Math.sin(f.rot)) * f.w / 2, f.z + Math.abs(Math.sin(f.rot)) * f.w / 2)] : [f.x, f.z]; test('fort', f, fx, f.w ? clamp(eye, f.y + 0.3, f.y + 2) : f.kind === 'bulb' ? f.y - 0.3 : f.y + 0.4, fz, BASE.take); }
    if (best?.kind === 'fort' && onLock(this, p, best.ref, eye, dx, dy, dz)) best = { kind: 'lock', ref: best.ref };
    if (!best) for (const f of this.forts) if (f.kind === 'boards' && Math.abs(f.x - p.x) < 3 && Math.abs(f.z - p.z) < 3) test('fort', f, f.x, clamp(eye, f.y, f.y + f.h), f.z, 2.2);
    if (!best) { const o = leafAt(this, p, eye, dx, dy, dz); if (o) return { kind: 'leaf', ref: o }; }
    for (const b of this.map.buildings) if (b.vault && Math.abs(b.vault.x - p.x) < 4 && Math.abs(b.vault.z - p.z) < 4) test('vault', b.vault, b.vault.x, b.vault.y + 0.5, b.vault.z, 2.4);
    for (const b of this.nearbyBoxes(p)) if (b.kind === 'evcrate') test('crate', b, b.x, b.y + 0.4, b.z, 3);
    if (best) return best;
    for (const f of this.fires) test('fire', f, f.x, f.y + 0.2, f.z, 3);
    for (const s of p.stashes ?? []) if (Math.hypot(s.x - p.x, s.z - p.z) < 4) test('stash', s, s.x, this.map.terrain.height(s.x, s.z) + 0.1, s.z, 3);
    for (const b of this.map.buildings) if (b.yard && Math.abs(b.x - p.x) < 12 && Math.abs(b.z - p.z) < 12) { const Y = b.yard, key = Y.key; test('yard', { key, what: 'egg' }, Y.nest.x, Y.nest.y, Y.nest.z, 2.6); for (const h of Y.hives) test('yard', { key, what: 'honey' }, h.x, h.y, h.z, 2.4); for (const a of this.animals) if (a.pen === key && a.type === 'goat' && a.state !== 'dead' && a.pace < 0.6) test('yard', { key, what: 'milk' }, a.x, a.y + 0.5, a.z, 2.3); }
    for (const b of this.beds) if (Math.hypot(b.x - p.x, b.z - p.z) < 4) for (let i = 0; i < b.plots.length; i++) { const [x, z] = plotAt(b, i); test('plot', { bed: b, i }, x, b.y + 0.15, z, 2.8); }
    for (const c of this.map.col.near(p.x, p.z, 3.4)) { const w = c.brk !== undefined && this.map.breakables[c.brk]?.wild; if (w && !this.pickedOf(w.key)) test('wild', w, w.x, w.y + 0.12, w.z, 2.5); }
    for (const a of this.animals) if (a.state === 'dead' && Math.abs(a.x - p.x) < 4 && Math.abs(a.z - p.z) < 4) test('animal', a, a.x, a.y + 0.25, a.z, 3);
    for (const b of this.nearbyBodies(p, 3)) test('body', b, b.x, b.y + 0.2, b.z, 3);
    if (best) return best;
    for (const w of this.map.wells) test('well', w, w.x, w.y + 0.8, w.z, 3);
    for (const w of this.map.pumps) if (!this.broken.has(w.prop.brk)) test('pump', w, w.x, w.y + 1.1, w.z, 2.6);
    if (best) return best;
    if (!p.climb) for (const l of this.map.ladders) if (Math.abs(l.x - p.x) < 2.5 && Math.abs(l.z - p.z) < 2.5 && this.onLadder(p, l, 1.7)) test('ladder', l, l.x, clamp(eye, l.y0 + 0.4, l.y1), l.z, 2.8);
    if (best) return best;
    { const f = towSpot(this, p, eye, dx, dy, dz) ?? aimPort(this, p, eye, dx, dy, dz); if (f) return f; }
    for (const t of this.trains) if (Math.abs(t.x - p.x) < 40 && Math.abs(t.z - p.z) < 40 && trainGap(this.map, t, p) < 1.5 && trainGap(this.map, t, { x: p.x + dx * 1.6, z: p.z + dz * 1.6 }) < 0.3) return { kind: 'ride', ref: t };
    { const h = aimHeli(this, p, eye, dx, dy, dz); if (h) return h; }
    { let t = 3.2, ref = null; for (const r of this.rides) if (!isHeli(r) && Math.abs(r.x - p.x) < 5 && Math.abs(r.z - p.z) < 5 && Math.abs(r.y - p.y) < 2) { const cart = r.kind === 'trailer', L = RIDES[r.kind].boat ? 1.5 : cart ? 1 : 0.55, sn = Math.sin(r.yaw), cs = Math.cos(r.yaw); for (const d of cart ? [0, 0.5, -0.5, 1, -1, -1.5, -1.95] : [0, L / 2, -L / 2, L, -L]) for (const h of [0.4, 0.8]) { const vx = r.x + sn * d - p.x, vy = r.y + h - eye, vz = r.z + cs * d - p.z, k = vx * dx + vy * dy + vz * dz; if (k > 0 && k < t && Math.hypot(vx - dx * k, vy - dy * k, vz - dz * k) < (RIDES[r.kind].boat || cart ? 0.75 : 0.35)) { t = k; ref = r; } } } if (ref) return { kind: 'ride', ref }; }
    { const g = aimWheel(this, p, eye, dx, dy, dz) ? null : houseSpot(this, p, eye, dx, dy, dz); if (g) return g; }
    { const g = aimGun(this, p, eye, dx, dy, dz); if (g) return { kind: 'gunrack', ref: g.v, slot: g.slot }; }
    { const g = aimWheel(this, p, eye, dx, dy, dz); if (g) return { kind: 'wheel', ref: g.v, slot: g.slot }; }
    for (const v of this.vehicles) { if (Math.abs(v.x - p.x) > 7.5 || Math.abs(v.z - p.z) > 7.5) continue; const a = aimCar(v, p.x, eye, p.z, dx, dy, dz); if (a) return { kind: 'car', ref: v, ...(v.att.seat === null ? {} : a) }; }
    const far = ITEMS[p.gear.carry?.item]?.test ? ITEMS[p.gear.carry.item].throw : 0; if (dy < (far ? -0.09 : -0.25) && eye < 3 + far * 0.4) { const t = eye / -dy, x = p.x + dx * t, z = p.z + dz * t; if (t < Math.max(3.4, far) && this.map.terrain.height(x, z) < -0.1) return { kind: 'pond', ref: { x, z } }; }
    for (const c of [...this.map.soft.near(p.x, p.z, 1.6), ...this.map.col.near(p.x, p.z, 1.6)]) { // кущ, з якого ламають палиці, і каміння під ногами
      const o = c.brk !== undefined && !c.gone && this.map.breakables[c.brk]; if (!o || !FORAGE[o.kind]) continue;
      const s = o.s ?? 1; if (isFruit(o.kind)) { test(o.kind, o, o.x, clamp(eye, o.y + 0.8, o.y + 2.2), o.z, 2.3); continue; } if (o.berry && !this.pickedOf(o.berry.key)) { test('wild', o.berry, o.x, o.y + 0.75 * s, o.z, 2.1 + s * 0.6); continue; } test(o.kind, o, o.x, o.y + (o.kind === 'bush' ? 0.75 : 0.35) * s, o.z, 2.1 + s * 0.6);
    }
    if (best) return best;
    for (const c of [...this.map.col.near(p.x, p.z, 2.3), ...this.map.soft.near(p.x, p.z, 2.3)]) { // шафи, скрині, крани
      const o = c.brk !== undefined && !c.gone && this.map.breakables[c.brk]; if (o && (isLabDoor(o.kind) || o.kind === 'labpower') && Math.abs(o.y - p.y) < 1.6) { test('lab', o, ...aimAt(o, p.x, eye, p.z, dx, dy, dz), 2.6); continue; } if (!o || (!STORES[o.kind] && !TAPS[o.kind]) || (TAPS[o.kind] && !STORES[o.kind] && o.ruin)) continue;
      const [x, y, z] = aimAt(o, p.x, eye, p.z, dx, dy, dz), was = best; test(STORES[o.kind] ? 'box' : 'tap', o, x, y, z, BOXES.reach + 0.1); if (best !== was && !this.seesPart(p.x, eye, p.z, x, y, z, c.brk)) { best = was; score = was ? score : 0.86; }
    }
    if (best) return best;
    for (const c of [...this.map.col.near(p.x, p.z, 2), ...this.map.soft.near(p.x, p.z, 2)]) { const o = c.brk !== undefined && !c.gone && this.map.breakables[c.brk]; if (!o || o.ruin || !REST[o.kind] || Math.abs(o.y - p.y) > 1.6) continue; if (p.sit?.id === o.id) { if (!best && SLEEP.beds.includes(o.kind)) best = { kind: 'bed', ref: o }; continue; } const [x, y, z] = o.cols?.length ? aimAt(o, p.x, eye, p.z, dx, dy, dz) : [o.x, o.y + 0.5, o.z]; test('bed', o, x, Math.min(y, o.y + 0.7), z, 2.4); }
    if (!best && this.homes.length) { const o = mendAt(this, p, eye, dx, dy, dz); if (o) return { kind: 'mend', ref: o }; }
    if (!best) { const o = windowAt(this, p, eye, dx, dy, dz); if (o) { const f = this.forts.find((q) => q.pane && q.pane === paneKey(o.pane)); return f ? { kind: 'fort', ref: f } : { kind: 'window', ref: o }; } }
    if (!best) { const f = gateway(this, p); if (f) return { kind: 'ward', ref: f }; } // межа чужої території: набрати код
    return best;
  }

  /** hold: E затиснуто (сісти в авто або вийти з нього). */
  interact(p, hold = false) {
    if (p.action?.type === 'fluid') { p.action = null; return; } if (p.action?.type === 'fish') return reel(this, p); const f = this.findInteract(p);
    if (!f || p.action) return; if (f.kind === 'mate') return startRaise(this, p, f.ref);
    if (f.kind === 'ward' || f.kind === 'lock') return this.emit({ type: 'keypad', player: p.id, id: f.ref.id });
    if (!['folk', 'fort', 'exit', 'off', 'crate'].includes(f.kind) && this.homes.length && Number.isFinite(f.ref?.x) && closed(this, p, f.ref.x, f.ref.y ?? p.y, f.ref.z)) { this.say(p, 'Це чужа приватна територія'); return; }
    if (f.kind === 'folk') { const r = f.ref; if (!TRADERS[r.kind] && !givesWork(r)) chat(this, p, r); else { if (TRADERS[r.kind]) counterOf(this, r); this.emit({ type: 'shop', player: p.id, id: f.ref.id }); } return; }
    if (f.kind === 'bank') return this.openBank(p, f.ref); if (f.kind === 'vault') return openVault(this, p, f.ref.side, f.ref);
    if (f.kind === 'crate') return this.emit({ type: 'open', player: p.id, uid: f.ref.uid, mat: 'metal', big: false, x: f.ref.x, y: f.ref.y + 0.5, z: f.ref.z });
    if (f.kind === 'fort') return useFort(this, p, f.ref); if (f.kind === 'leaf') return useLeaf(this, p, f.ref); if (f.kind === 'window') return useWindow(this, p, f.ref); if (f.kind === 'mend') return startMend(this, p, f.ref);
    if (f.kind === 'bed') { const same = p.sit?.id === f.ref.id; if (!same && !sitDown(this, p, f.ref)) return; if (SLEEP.beds.includes(f.ref.kind) && (same || REST[f.ref.kind].lie)) lieDown(this, p); return; }
    if (f.kind === 'exit') return getOut(this, p, hold); if (f.kind === 'heli') return useHeli(this, p, f, hold); if (f.kind === 'off' && isHeli(p.ride)) return heliKey(this, p, hold); if (f.kind === 'off') return Math.abs(p.ride.v) > 4.5 && !RIDES[p.ride.kind].rail ? this.say(p, 'Спершу загальмуй') : dismount(this, p); if (f.kind === 'ride') return useRide(this, p, f.ref);
    if (f.kind === 'car') return f.part ? useLid(this, p, f.ref, f.part) : f.door ? this.useSide(p, f.ref, f, hold) : barred(p, f.ref) ? rattle(this, p, f.ref) : this.say(p, 'Глянь на двері, капот або багажник');
    if (f.kind === 'camper') return useRoom(this, p, f, hold); if (f.kind === 'gunrack') return useGun(this, p, f); if (f.kind === 'wheel') return useWheel(this, p, f); if (f.kind === 'tow') return useTow(this, p, f); if (f.kind === 'wire') return useWire(this, p, f);
    if (f.kind === 'port') return usePort(this, p, f.ref, f.what);
    if (f.kind === 'ladder') return this.grabLadder(p, f.ref);
    if (f.kind === 'well') return this.drinkAt(p, false);
    if (f.kind === 'tap') return this.useTap(p, f.ref);
    if (f.kind === 'lab') return isLabDoor(f.ref.kind) ? labDoor(this, p, f.ref) : labSwitch(this, p, f.ref); if (f.kind === 'box') return this.startOpen(p, f.ref);
    if (f.kind === 'pond') {
      if (ITEMS[p.gear.carry?.item]?.test) return cast(this, p, f.ref);
      if (!this.map.zone) { this.say(p, 'Морська вода солона'); return; } return this.drinkAt(p, true);
    }
    if (f.kind === 'animal') return this.butcher(p, f.ref.id);
    if (f.kind === 'body') return; // обшук: екран інвентарю показує тіло поруч
    if (f.kind === 'fire') return this.useFire(p, f.ref);
    if (f.kind === 'stash') return digStash(this, p, f.ref);
    if (f.kind === 'memo') return touchMemo(this, p, f.ref.i); if (f.kind === 'yard') return useYard(this, p, f.ref); if (f.kind === 'plot') return tend(this, p, f.ref);
    if (f.kind === 'wild') { p.action = { type: 'forage', wild: f.ref, t: 0, dur: FORAGE.wild * ease(p, 'gather', 'pluck'), label: `Збираю: ${ITEMS[f.ref.item].name.toLowerCase()}` }; this.emit({ type: 'rustle', x: f.ref.x, y: f.ref.y + 0.2, z: f.ref.z, kind: 'bush' }); return; }
    if (FORAGE[f.kind]) {
      if (this.pickedOf(f.ref.id) >= FORAGE[f.kind].max) { this.say(p, isFruit(f.kind) ? 'Плоди вже зібрано, нові виростуть згодом' : f.kind === 'bush' ? 'З цього куща вже все обламано' : 'Дрібного каміння тут більше немає'); return; }
      p.action = { type: 'forage', id: f.ref.id, high: isFruit(f.kind), t: 0, dur: FORAGE[f.kind].time * ease(p, 'gather', 'pluck'), label: isFruit(f.kind) ? 'Збираю плоди' : f.kind === 'bush' ? 'Ламаю палицю' : 'Збираю каміння' }; this.emit({ type: 'rustle', x: f.ref.x, y: f.ref.y + 0.6, z: f.ref.z, kind: f.kind }); return;
    }
    if (f.kind === 'pump') return usePump(this, p, this.vehicles.filter((c) => carDistance(c, f.ref.x, f.ref.z) < 6 && !barred(p, c)).sort((a, b) => carDistance(a, f.ref.x, f.ref.z) - carDistance(b, f.ref.x, f.ref.z)));
    this.takeItem(p, { it: f.ref.it, where: { kind: 'ground', loot: f.ref } });
  }

  /** Чи забите вікно дошками. */
  boarded(q) { return !!q.nailed || this.sealed.size > 0 && this.sealed.has(paneKey(q)); }
  // ---------- вода й сховища ----------
  /** Набирає посудину або п'є з рук. Брудну воду знезаражує таблетка, якщо вона є. */
  drinkAt(p, dirty) {
    if (dirty && p.field > 0.08) { // вода в брудному місці сама фонить
      if (meterOf(p) && METERS[meterOf(p).item].alarm && !(this.time - (p.waterWarned ?? -9) < 0.12)) { p.waterWarned = this.time; p.cool = 0.5; this.say(p, 'Прилад тріщить над водою: пити її не можна. Натисни ще раз, якщо байдуже'); return; }
      if (!this.canFill(p)) swallow(this, p, { inner: p.field * RAD.water });
    }
    if (this.fillVessel(p, dirty)) return; const pure = dirty && takeItem(p, 'chlorine', 1) > 0; if (dirty) drinkRaw(this, p, pure); else quaff(this, p, TAP.sip);
    if (pure) { this.say(p, 'Знезаразив воду таблеткою'); this.tidy(p); } this.emit({ type: 'use', player: p.id, kind: 'drink' }); p.cool = 0.5;
  }
  useTap(p, o) {
    if (p.cool > 0) return; const w = tapWater(o); this.emit({ type: 'tap', x: o.x, y: o.y + 0.9, z: o.z, kind: w === null ? 'dry' : o.kind }); p.cool = 0.5; this.noise(o.x, o.z, 5, p);
    if (w === null) { this.say(p, 'Труби сухі, кран лише сичить'); return; } if (w === 'dirty' && !this.canFill(p) && p.water <= 99 && !has(p, 'chlorine')) this.say(p, 'Вода іржава й тхне: краще скип\'ятити або кинути таблетку'); this.drinkAt(p, w === 'dirty');
  }
  /** Чи є тут де вмитися, і вода з пляшки, якщо нема. */
  nearWater(p) { return p.swim > 0 || p.y < 0.6 && this.map.terrain.height(p.x, p.z) < 0.5 || this.map.wells.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3.5) || this.map.col.near(p.x, p.z, 2).some((c) => { const o = c.brk !== undefined && this.map.breakables[c.brk]; return o && TAPS[o.kind] && !o.ruin && tapWater(o) !== null; }); }
  rinse(p) { if (!this.nearWater(p) && takeItem(p, 'water', 1)) this.giveOrDrop(p, this.make('bottle')); p.wet = Math.min(1, p.wet + 0.2); }
  /** Кран на кухонній тумбі: окрема дія, бо E відчиняє саму тумбу. */
  tapNear(p, id) { const o = this.map.breakables[id]; if (o && TAPS[o.kind] && !o.ruin && !this.broken.has(id) && Math.hypot(o.x - p.x, o.z - p.z) < BOXES.reach + 0.8 && Math.abs(o.y - p.y) < 1.7) this.useTap(p, o); }
  /** Особистий сховок у безпечній зоні: речі чекають тут і після смерті. */
  openBank(p, o) {
    const id = `bank:${o.haven}`; let b = this.boxes.get(id); if (!b) this.boxes.set(id, b = { uid: this.newId(), box: id, kind: 'bank', name: 'Особистий сховок', pockets: HAVEN.bank, cargo: [], att: {}, x: o.x, y: o.y, z: o.z, t: this.time, mine: true }); Object.assign(b, { x: o.x, y: o.y, z: o.z });
    this.emit({ type: 'open', player: p.id, uid: b.uid, mat: 'metal', big: false, x: o.x, y: o.y + 0.7, z: o.z });
  }
  startOpen(p, o) {
    if (p.action) return; if (o.kind === 'fridge' && p.gear.carry?.item === 'battery' && !o.ruin) { const b = openStore(this, o); if (!b.att.battery) { b.att.battery = p.gear.carry; p.gear.carry = null; b.mine = true; this.tidy(p); this.emit({ type: 'click', player: p.id }); this.say(p, 'Акумулятор підключено: холодильник холодить'); return; } } const K = STORES[o.kind], seen = this.boxes.has(o.id);
    const pick = K.tool && !seen && has(p, 'lockpick'); if (K.tool && !seen && !pick && !has(p, K.tool)) { this.say(p, `${K.name} замкнено: потрібна ${ITEMS[K.tool].name.toLowerCase()} або відмички`); return; }
    if (pick) { p.action = { type: 'open', id: o.id, pick: true, t: 0, dur: PICKS.time * deft(p, 'locks') * ease(p, 'locks', 'pick'), label: 'Підбираю відмичку' }; this.emit({ type: 'click', player: p.id }); return; }
    p.action = { type: 'open', id: o.id, t: 0, dur: seen ? 0.2 : (o.ruin ? K.time * 0.6 : K.time) * (K.tool ? ease(p, 'locks', 'pick') : 1), label: K.tool && !seen ? 'Ламаю замок' : `Відчиняю: ${K.name.toLowerCase()}` }; if (K.time > 1 && !seen) this.emit({ type: 'rustle', x: o.x, y: o.y + 0.6, z: o.z });
  }
  finishOpen(p, id, pick) {
    if (pick && !this.boxes.has(id)) { if (!has(p, 'lockpick')) return; if (!can(p, 'steelpick') && this.rng.chance(PICKS.snap * (knows(p, 'locks') ? 0.33 : 1) * ease(p, 'locks', 'snap'))) { grow(this, p, 'locks', SKILL.xp.fail); takeItem(p, 'lockpick', 1); this.tidy(p); this.say(p, 'Відмичка зламалася'); this.emit({ type: 'snap', x: p.x, y: p.y + 1, z: p.z }); return; } deed(this, p, 'pick2'); grow(this, p, 'locks', SKILL.xp.pick); }
    const o = this.map.breakables[id]; if (!o || this.broken.has(id) || Math.hypot(o.x - p.x, o.z - p.z) > 4) return; const K = STORES[o.kind]; if (K.tool && !pick && !this.boxes.has(id)) grow(this, p, 'locks', SKILL.xp.fail); const b = openStore(this, o); if (o.kind === 'stove' && !o.ruin) hobOf(this, o);
    this.emit({ type: 'open', player: p.id, uid: b.uid, mat: K.mat, big: K.time > 1, x: o.x, y: o.y + 0.7, z: o.z }); this.noise(o.x, o.z, can(p, 'softpick') && K.tool ? 1 : pick ? PICKS.noise : K.tool ? 22 : K.mat === 'metal' ? 9 : 6, p);
  }
  spill(id) { const o = this.map.breakables[id]; if (o) spill(this, o); }

  // ---------- табір ----------
  nearbyFires(p) { if (p.room) return this.fires.filter((f) => f.car === p.vehicle); return p.vehicle !== null ? [] : this.fires.filter((f) => f.car === undefined && Math.abs(f.y - p.y) < 1.5 && Math.hypot(f.x - p.x, f.z - p.z) < 3); }
  /** Скільки вже взято з цього куща чи каменя. */
  pickedOf(id) { const q = this.picked.get(id); return !q || (this.time - q.t) * TIME.secondsPerHour > FORAGE.regrow ? 0 : q.n; }
  finishWild(p, { wild: w }) { if (this.pickedOf(w.key) || Math.hypot(w.x - p.x, w.z - p.z) > 4) return; const n = HARVEST[w.item]; this.picked.set(w.key, { n, t: this.time }); deed(this, p, 'pick'); this.giveOrDrop(p, this.make(w.item, Math.max(1, n + this.rng.int(-1, 1)) + this.bonus(p))); grow(this, p, 'gather', SKILL.xp.pluck * 1.5); this.tidy(p); this.emit({ type: 'pickup', player: p.id }); }
  /** Чи на цьому місці вже нема чого брати: так це знає й картинка. */
  /** Під снігом ні грибів, ні ягід, ні яблук. */
  get frozen() { return (this.weather.snow ?? 0) > 0.35; }
  bare(key) { if (this.frozen && (typeof key === 'string' || isFruit(this.map.breakables[key]?.kind))) return true; const n = this.pickedOf(key); return typeof key === 'string' ? n > 0 : n >= (FORAGE[this.map.breakables[key]?.kind]?.max ?? Infinity); }
  /** Вправний збирач часом бере на одне більше. */
  bonus(p) { return can(p, 'keen') || this.rng.chance(SKILL.gain.yield * skill(p, 'gather')) ? 1 : 0; }
  finishForage(p, id) {
    const o = this.map.breakables[id], F = o && FORAGE[o.kind], n = this.pickedOf(id); if (!F || this.broken.has(id) || n >= F.max || Math.hypot(o.x - p.x, o.z - p.z) > 4) return;
    this.picked.set(id, { n: n + F.n, t: this.time }); if (isFruit(o.kind)) deed(this, p, 'pick'); this.giveOrDrop(p, this.make(F.item, F.n + this.bonus(p))); grow(this, p, 'gather', SKILL.xp.pluck); this.noise(o.x, o.z, 9, p); this.emit({ type: 'forage', id, kind: o.kind, x: o.x, y: o.y + 0.7, z: o.z }); this.tidy(p); this.emit({ type: 'pickup', player: p.id });
  }
  /** Що піде під воду: те, що в руках, а коли пити не хочеться, то будь-яка порожня посудина. */
  /** Кидає таблетку в брудну воду: у вказану посудину або в першу-ліпшу з собою. */
  purify(p, uid = null) {
    const all = [...allItems(p)], it = uid === null ? all.find((i) => i.dirty) : this.locate(p, uid)?.it; if (!it?.dirty) { this.say(p, 'Немає брудної води. Набери її у флягу чи пляшку'); return; }
    if (!takeItem(p, 'chlorine', 1)) { this.say(p, 'Немає таблеток. Воду можна скип\'ятити на вогні'); return; } it.dirty = false; this.emit({ type: 'use', player: p.id, kind: 'drink' }); this.say(p, `${ITEMS[it.item].name}: вода тепер чиста`); this.tidy(p);
  }
  canFill(p) { const room = (i) => i && !i.soup && (i.item === 'bottle' || holdsWater(i) > (i.water ?? 0)), hand = burden(p); return room(hand) ? hand : p.water > 90 ? [...allItems(p)].find(room) ?? null : null; }
  fillVessel(p, dirty) {
    const it = this.canFill(p); if (!it) return false;
    if (it.item === 'bottle') it.item = 'water'; else { it.water = holdsWater(it); it.boil = 0; } it.dirty = dirty;
    this.emit({ type: 'use', player: p.id, kind: 'drink' }); this.say(p, `${ITEMS[it.item].name}: набрано ${dirty ? 'брудної води, її треба скип\'ятити' : 'води'}`); p.cool = 0.5; return true;
  }
  lightTorch(p, it) {
    if (p.vehicle !== null || p.action) return; if (p.gear.carry !== it) { this.put(p, it.uid, { kind: 'gear', slot: 'carry' }); if (p.gear.carry !== it) return; }
    if (it.lit) { if (it.item === 'flare') this.say(p, 'Фальшфеєр не гасне: кинь його'); else it.lit = false; return; }
    if (it.item === 'lamp' && it.left <= 0) { this.say(p, 'У лампі немає жиру'); return; }
    if (it.item !== 'flare' && !this.nearbyFires(p).some((f) => f.fuel > 0) && !this.spend(p, 'matches', 1)) { this.say(p, 'Потрібні сірники або вогонь поруч'); return; }
    it.left ??= burnOf(it); it.lit = true; this.emit({ type: 'ignite', x: p.x, y: p.y + 1, z: p.z }); this.tidy(p);
  }
  /** Гілка, поліно чи жир у вогонь; згасле треба ще й підпалити. */
  feed(p, F) {
    const cold = F.fuel <= 0, fire = !cold || !!p.gear.carry?.lit; if (!fire && !this.roundsFor(p, 'matches')) { this.say(p, 'Потрібні сірники'); return; }
    if (F.fuel > maxFuel(F) - 40) { this.say(p, 'Палива вже досить'); return; }
    const i = Object.keys(FUEL).find((k) => !(cold && k === 'fat') && this.roundsFor(p, k)); if (!i) { this.say(p, 'Потрібні дрова або палиці'); return; }
    this.spend(p, i, 1); if (!fire) this.spend(p, 'matches', 1); if (cold) this.emit({ type: 'ignite', x: F.x, y: F.y, z: F.z });
    F.fuel = Math.min(maxFuel(F), Math.max(0, F.fuel) + FUEL[i]); this.emit({ type: 'use', player: p.id, kind: 'service' }); this.tidy(p);
  }
  useFire(p, F) {
    const c = burden(p); if (F.gas) { if (c && ITEMS[c.item].gas && F.car === undefined) return F.att.gas ? this.say(p, 'Балон уже підключено') : this.put(p, c.uid, { kind: 'att', owner: F.uid, slot: 'gas' }); if (!c && !F.att.gas && F.car === undefined) return this.emit({ type: 'panel', player: p.id }); if (!c) return void turnHob(this, p, F); }
    const free = (it) => fireSlots(F).find((s) => !s.startsWith('dry') && !F.att[s] && fitsAtt(F, s, it)) ?? fireSlots(F).find((s) => !F.att[s] && fitsAtt(F, s, it)), hang = (it) => this.put(p, it.uid, { kind: 'att', owner: F.uid, slot: free(it) });
    if (c && ITEMS[c.item].kind === 'camp') return free(c) ? hang(c) : this.say(p, 'Місце для цього модуля зайняте');
    if (c && ITEMS[c.item].dried && !ITEMS[c.item].cooked && free(c)) return hang(c);
    if (c && (ITEMS[c.item].cook || (ITEMS[c.item].boils && c.water > 0))) { if (free(c)) hang(c); else this.say(p, fireSlots(F).some((s) => /^(pot|grill)/.test(s)) ? 'Місце для посуду зайняте' : 'Місце на жарі зайняте: потрібна тринога, решітка або піч'); return; }
    if (F.fuel > 0 && c && ITEMS[c.item].onStick) { this.say(p, 'Тримай палицю над вогнем, м\'ясо смажиться саме'); return; }
    const raw = F.fuel > 0 && this.rawFood(p); if (!raw) return this.feed(p, F);
    if (free(raw)) return hang(raw); if (raw.item === 'rawmeat' && this.roundsFor(p, 'stick')) return this.craft(p, 'skewer');
    this.say(p, 'М\'ясу потрібна палиця, вільний рожен, решітка або посуд');
  }
  /** Кнопки вікна вогнища: do: feed підкинути, out загасити, up скласти наступний рівень. */
  tendFire(p, { uid, do: what }) {
    const F = this.nearbyFires(p).find((f) => f.uid === uid); if (!F || p.action) return;
    if (F.gas) { if (what === 'feed' || what === 'out') turnHob(this, p, F, what === 'feed'); return; }
    if (what === 'feed') return this.feed(p, F);
    if (what === 'out') { if (F.fuel > 0) { F.fuel = 0; this.emit({ type: 'fireout', x: F.x, y: F.y, z: F.z }); } return; }
    const bad = this.buildTrouble(p, F), next = FIRE_LEVELS[F.level + 1]; if (what !== 'up' || bad) { if (bad) this.say(p, bad); return; }
    this.hold(p, null); p.action = { type: 'build', fire: uid, level: F.level + 1, t: 0, dur: next.time, label: next.build }; this.emit({ type: 'use', player: p.id, kind: 'service' });
  }
  buildTrouble(p, F) {
    const M = FIRE_LEVELS[F.level + 1]; if (!M) return 'Краще вже не складеш';
    for (const [i, n] of Object.entries(M.need)) if (this.roundsFor(p, i) < n) return `Потрібно: ${ITEMS[i].name} ×${n}`; return null;
  }
  finishBuild(p, a) {
    const F = this.nearbyFires(p).find((f) => f.uid === a.fire); if (!F || F.level + 1 !== a.level || this.buildTrouble(p, F)) return;
    for (const [i, n] of Object.entries(FIRE_LEVELS[a.level].need)) this.spend(p, i, n); F.level = a.level; this.tidy(p); this.emit({ type: 'build', x: F.x, y: F.y, z: F.z });
  }

  // ---------- ремесло, полювання, каміння ----------
  /** Витрачає з рук, сумок, а тоді (near) з землі поруч. */
  spend(p, item, n, near = true) {
    let got = takeItem(p, item, n);
    if (near) for (const l of this.nearbyLoot(p)) if (got < n && l.it.item === item) { const k = Math.min(n - got, l.it.count); l.it.count -= k; got += k; if (!l.it.count) this.loot.delete(l.id); }
    return got;
  }
  /** Додає річ до тієї, що в руках. id обирає, що саме робити, коли варіантів кілька. */
  combine(p, uid, id) {
    if (p.action || seated(p)) return;
    const b = this.locate(p, uid)?.it, a = inHands(this, p); if (!b) return;
    const list = combos(this, p, b), c = id ? list.find((q) => q.id === id) : list[0];
    if (!c) { this.say(p, a ? 'Це не поєднується' : 'Спершу візьми щось у руки'); return; }
    if (!c.ok) { this.say(p, c.why); return; }
    const gun = ITEMS[a.item].mag ? a : b, add = gun === a ? b : a;
    if (c.kind === 'craft') return this.craft(p, c.id, c.cloth);
    if (c.kind === 'clip') { const w = ITEMS[a.item].kind === 'wear' ? a : b; return this.put(p, (w === a ? b : a).uid, { kind: 'att', owner: w.uid, slot: c.slot }); }
    if (c.kind === 'pour') { const to = c.to === a.uid ? a : b, from = to === a ? b : a; if (pour(from, to, this.time)) this.emit({ type: 'use', player: p.id, kind: 'drink' }); return; }
    if (c.kind === 'pure') { const [dirt, pill] = a.item === 'chlorine' ? [b, a] : [a, b]; dirt.dirty = false; if (!--pill.count) this.detach(p, this.locate(p, pill.uid)); this.say(p, 'Вода чиста'); this.tidy(p); return; }
    if (c.kind === 'att') return this.put(p, add.uid, { kind: 'att', owner: gun.uid, slot: ITEMS[add.item].att });
    if (c.kind === 'stack') { const k = Math.min(b.count, maxStack(a) - a.count); a.count += k; b.count -= k; if (!b.count) this.detach(p, this.locate(p, uid)); this.tidy(p); this.emit({ type: 'pickup', player: p.id }); return; }
    if (['fill', 'reload', 'sub'].includes(c.kind)) { const [box, to] = ITEMS[a.item].kind === 'ammo' ? [a, b] : [b, a]; return c.kind === 'sub' ? this.startSub(p, to, box.item) : this.startRounds(p, to.uid, false, null, Infinity, box.item); }
    if (c.kind === 'use') return this.useItem(p, c.uid);
    const tool = ITEMS[a.item].care ? a : b, arm = tool === a ? b : a; p.action = { type: 'use', uid: tool.uid, item: tool.item, target: arm.uid, t: 0, dur: ITEMS[tool.item].time }; this.emit({ type: 'use', player: p.id, kind: 'care' });
  }
  /** Те, на що дивишся: поєднати з річчю в руках або взяти в руки. */
  join(p) {
    if (p.action || seated(p)) return;
    const f = this.findInteract(p), c = burden(p);
    if (f?.kind === 'car' && c && (c.item === 'water' || holdsWater(c)) && !c.soup) return startPour(this, p, f.ref.uid, 'water', c.uid);
    if (f?.kind === 'car' && c) return this.useItem(p, c.uid);
    if (f?.kind !== 'loot') return;
    const { it } = f.ref; if (combos(this, p, it).length) this.combine(p, it.uid); else this.put(p, it.uid, { kind: 'gear', slot: 'carry' });
  }
  craft(p, id, cloth) {
    if (p.action || seated(p) || !RECIPES[id] || !canCraft(p, id, nearItems(this, p), cloth)) return;
    if (RECIPES[id].place && this.map.terrain.height(p.x, p.z) < 0.3) { this.say(p, 'Тут мокро'); return; }
    if (RECIPES[id].plot && !bedSpot(this, p)) { this.say(p, 'Стань перед вільною рівною землею без дороги й дерев'); return; }
    if (RECIPES[id].fort) { const s = fortSpot(this, p, RECIPES[id].fort); if (typeof s === 'string') { this.say(p, s); return; } }
    if ((RECIPES[id].frame || RECIPES[id].ride) && !this.frameSpot(p)) { this.say(p, 'Стань перед рівним вільним місцем'); return; }
    const h = this.heldItem(p)?.item, R = RECIPES[id]; if (!h || !(R.tool ?? R.with) || !isTool(R.tool ?? R.with, { item: h })) this.hold(p, null); // інструмент лишається в руці
    p.action = { type: 'craft', id, cloth, t: 0, dur: craftTime(p, RECIPES[id]), label: RECIPES[id].name }; this.emit({ type: 'use', player: p.id, kind: 'service' });
  }
  finishCraft(p, id, uid) {
    const rag = RECIPES[id].cloth && this.locate(p, uid ?? clothOf(p)?.uid); if ((rag && !isCloth(rag.it)) || !canCraft(p, id, nearItems(this, p), rag)) return;
    const R = RECIPES[id], at = (R.frame || R.ride) && this.frameSpot(p); if ((R.frame || R.ride) && !at) { this.say(p, 'Тут замало місця'); return; } if (rag) this.detach(p, rag); if (R.fort && !buildFort(this, p, R.fort)) return;
    for (const [i, n] of Object.entries(R.need)) this.spend(p, i, n); if (R.cat !== 'strip' && can(p, 'thrifty') && this.rng.chance(SKILL.perk.spare)) { const l = Object.entries(R.need).filter(([, n]) => n > 1).map(([i]) => i); if (l.length) { const i = l[Math.floor(this.rng.next() * l.length)]; this.giveOrDrop(p, this.make(i, 1)); this.say(p, `Заощаджено: ${ITEMS[i].name.toLowerCase()}`); } } deed(this, p, R.cat === 'strip' ? 'strip' : 'craft'); grow(this, p, R.cat === 'food' ? 'cook' : 'repair', Math.min(9, R.time * SKILL.xp.craft));
    if (R.out) { const it = this.make(...R.out, { dye: ITEMS[R.out[0]].panel && ['raw', 0], ammo: ITEMS[R.out[0]].mag ? 0 : undefined }), I = ITEMS[it.item]; if ((I.onStick || I.kind === 'light') && !p.gear.carry && p.vehicle === null) { this.hold(p, null); p.gear.carry = it; } else this.giveOrDrop(p, it); if (it.count && !hasItem(p, it.uid)) this.say(p, `${ITEMS[it.item].name}: на землі, руки зайняті`); }
    for (const [i, n] of R.extra ?? []) this.giveOrDrop(p, this.make(i, n)); if (R.back) this.giveOrDrop(p, this.make(R.back)); if (R.plot) { const s = bedSpot(this, p); if (s) digBed(this, p, s); }
    if (at && R.ride) this.rides.push(makeRide(this, { ...at, kind: R.ride, yaw: p.yaw })); else if (at) this.vehicles.push(makeCar(this, { ...at, type: R.frame, frame: true, yaw: p.yaw + Math.PI / 2 }, false));
    if (R.place) { let x = p.x - Math.sin(p.yaw) * 1.3, z = p.z - Math.cos(p.yaw) * 1.3; if (!this.map.col.clear(p.x, p.y + 0.5, p.z, x, p.y + 0.5, z)) { x = p.x; z = p.z; } this.fires.push(makeFire(this, x, Math.max(this.map.terrain.height(x, z), p.y - 0.4), z)); }
    this.tidy(p); this.emit({ type: 'pickup', player: p.id });
  }
  /** Сира їжа, яку можна посмажити. */
  rawFood(p) { for (const it of allItems(p)) if (ITEMS[it.item].cooked) return it; return null; }
  /** Туша звіра або тіло зомбі поруч. */
  carcass(p, id) { const a = this.animals.find((q) => q.id === id) ?? this.zombies.find((q) => q.id === id); return a?.state === 'dead' && Math.hypot(a.x - p.x, a.z - p.z) < 4 ? a : null; }
  butcher(p, id) {
    const a = this.carcass(p, id); if (!a || p.action || p.vehicle !== null) return; if (a.side || a.body) { this.say(p, 'Це людина. Обшукати можна, різати ні'); return; }
    if (!Object.keys(ITEMS).some((t) => ITEMS[t].sharp && has(p, t))) { this.say(p, 'Потрібне щось гостре: ніж, сокира, мачете'); return; }
    const S = SPECIES[a.type], n = S ? Object.values(S.give).reduce((q, k) => q + k, 0) : 7;
    p.action = { type: 'skin', id, t: 0, dur: (2 + n * 0.25) * deft(p, 'hunt') * ease(p, 'hunt', 'skin'), label: `Розбираю: ${S?.name ?? KINDS[a.kind].name}` }; this.emit({ type: 'use', player: p.id, kind: 'service' });
  }
  finishSkin(p, id) {
    const a = this.carcass(p, id); if (!a) return;
    const S = SPECIES[a.type], big = a.kind === 'brute' ? 2 : 1, list = S ? this.animals : this.zombies, lay = (it) => this.placeLoot(it, a.x + this.rng.range(-0.8, 0.8), a.y + 0.4, a.z + this.rng.range(-0.8, 0.8)); let left = 0;
    list.splice(list.indexOf(a), 1); grow(this, p, 'hunt', S ? SKILL.xp.skin : SKILL.xp.skin / 3); if (S?.give.rawmeat && (can(p, 'butcher') || this.rng.chance(SKILL.gain.trophy * skill(p, 'hunt')))) { const it = this.make('rawmeat'); if (!this.stow(p, it, false)) lay(it); } if (S?.give.rawmeat && knows(p, 'hunt')) { const it = this.make('rawmeat'); if (!this.stow(p, it, false)) lay(it); }
    for (const [i, n] of Object.entries(S?.give ?? { rotmeat: 3 * big, rotorgan: 1, bone: 2 * big, fat: big })) for (let k = n, m = ITEMS[i].stack ?? 1; k > 0; k -= m) { const it = this.make(i, Math.min(m, k)); if (!this.stow(p, it, false)) { lay(it); left++; } }
    if (!S) { for (const it of [...Object.values(a.att), ...a.cargo]) if (it) lay(it); if (!p.gear.hands) { soil(p, 30); this.say(p, 'Без рукавиць: гниль потрапила в подряпини, потрібен антисептик'); } }
    if (left) this.say(p, 'Не все влізло: решта лежить поруч'); this.tidy(p); this.emit({ type: 'gut', x: a.x, y: a.y, z: a.z }); this.emit({ type: 'pickup', player: p.id });
  }
  /** Кидок відвертає увагу: шум там, де річ упала. Летить дрібна річ із рук, а коли руки порожні або зі зброєю, то камінець. */
  throwStone(p) {
    if ((p.vehicle !== null && !p.room?.up) || p.action || p.cool > 0) return; if (ITEMS[(burden(p) ?? {}).item]?.blast && forbids(this, p, 'Тільки не тут! Прибери це')) return;
    const c0 = burden(p); if (c0) {
      if (bulky(c0)) { this.say(p, 'Завелике, щоб кинути'); return; } if (ITEMS[c0.item].blast && !light(this, p, c0)) return; const own = c0 === p.gear.carry, one = own && c0.count > 1 ? this.make(c0.item) : c0; if (one !== c0) c0.count--; else if (own) p.gear.carry = null;
      const [dx, dz] = drift(this, p), k = Math.cos(p.pitch + 0.2), v = GADGET.throwUp, l = this.placeLoot(one, p.x, p.y + 1, p.z); p.cool = 0.9; if (one.lit) one.left ??= burnOf(one);
      Object.assign(l, { y: p.y + eyeOf(p) - 0.1, vx: -Math.sin(p.yaw) * k * v + p.vx + dx, vy: Math.sin(p.pitch + 0.2) * v, vz: -Math.cos(p.yaw) * k * v + p.vz + dz, grounded: false, fly: true, thrown: true }); if (ITEMS[one.item].blast && ITEMS[one.item].kind !== 'ammo') arm(p, l); this.tidy(p); this.emit({ type: 'throw', player: p.id, x: p.x, y: p.y, z: p.z }); return;
    }
    p.cool = 0.9; const [dx, dz] = drift(this, p), c = Math.cos(p.pitch + 0.12), eye = p.y + eyeOf(p);
    this.stones.push({ id: this.newId(), x: p.x, y: eye - 0.1, z: p.z, vx: -Math.sin(p.yaw) * c * 17 + p.vx + dx, vy: Math.sin(p.pitch + 0.12) * 17, vz: -Math.cos(p.yaw) * c * 17 + p.vz + dz, grounded: false, t: 0, hits: 0 });
    this.emit({ type: 'throw', player: p.id, x: p.x, y: p.y, z: p.z });
  }
  stepThings(dt) {
    const col = this.map.col;
    for (const s of this.stones) {
      s.t += dt; if (s.by && !s.grounded && s.hits < 1 && stoneHits(this, s)) { s.t = 9; continue; } const l = Math.hypot(s.vx, s.vy, s.vz) || 1, h = s.grounded ? null : col.raycast(s.x, s.y, s.z, s.vx / l, s.vy / l, s.vz / l, l * dt + 0.05);
      if (!s.grounded) for (const q of panesOnRay(this, s.x, s.y, s.z, s.vx / l, s.vy / l, s.vz / l, h ? h.t : l * dt + 0.05)) if (q.mat === 'glass') { smash(this, q.id, s.vx / l, s.vz / l, 4); s.vx *= 0.75; s.vz *= 0.75; }
      if (h) { s.hits++; if (s.soil) { crumble(this, s); continue; } this.noise(s.x, s.z, SENSES.stone / s.hits); this.emit({ type: 'stone', x: s.x, y: s.y, z: s.z, k: 1 / s.hits }); if (h.kind === 'ground') { s.vy = Math.abs(s.vy) * 0.35; s.vx *= 0.5; s.vz *= 0.5; } else { s.vx *= -0.3; s.vz *= -0.3; } if (s.hits > 3) s.grounded = true; }
      else if (!s.grounded) { s.vy -= 12 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; }
    }
    this.stones = this.stones.filter((s) => s.t < 8);
    stepBlasts(this, dt); stepDarts(this, dt);
    for (const l of this.loot.values()) if (l.fly || l.fuse !== undefined) {
      if (l.fuse !== undefined && stepFuse(this, l, dt)) continue; if (!l.fly) continue;
      if (l.glide) { l.y = Math.max(this.map.terrain.floor(l.x, l.z, l.y) + 0.1, l.y - BLAST.signal.sink * dt); l.x += this.weather.wind ? Math.sin(l.id) * 0.4 * dt : 0; continue; } // ракета спускається на парашуті
      col.move(l, 0.1, 0.12, 0.03, BLAST[ITEMS[l.it.item].blast]?.fall ?? 12, dt); l.rot += Math.hypot(l.vx, l.vz) * dt * 1.6;
      if (l.grounded && l.thrown) { delete l.thrown; const glass = l.it.item === 'bottle' || l.it.item === 'water'; this.noise(l.x, l.z, glass ? GADGET.shatter : SENSES.stone); if (glass) { this.loot.delete(l.id); this.emit({ type: 'glass', x: l.x, y: l.y + 0.05, z: l.z }); continue; } }
      if (l.grounded) { if (l.landing > 1.4) { l.vy = l.landing * 0.32; l.grounded = false; this.emit({ type: 'drop', x: l.x, y: l.y, z: l.z }); } const k = Math.exp(-dt * 9); l.vx *= k; l.vz *= k; if (Math.hypot(l.vx, l.vz) < 0.05 && l.grounded) { for (const q of ['vx', 'vy', 'vz', 'fly', 'grounded', 'landing']) delete l[q]; } }
    }
    stepFires(this, dt); stepHousehold(this, dt); if ((this.bedsIn = (this.bedsIn ?? 0) - dt) < 0) { this.bedsIn = 2; growBeds(this); }
    for (const a of this.animals) stepAnimal(this, a, dt);
    this.animals = this.animals.filter((a) => a.state !== 'dead' || a.dead < ANIMALS.carcass);
    for (let i = this.animalRespawns.length - 1; i >= 0; i--) { const q = this.animalRespawns[i]; if ((q.t -= dt) < 0) { this.animalRespawns.splice(i, 1); spawnAnimals(this, q.type, 1, 100); } }
  }
  hurtAnimal(a, dmg, p, dx, dz) { hurtAnimal(this, a, dmg, p, dx, dz); }

  /** Двері, на які дивиться гравець: коротке E відчиняє й зачиняє, довге (hold) сідає. */
  useSide(p, v, f, hold) {
    if (barred(p, v)) return rattle(this, p, v); if (Math.abs(v.speed) > 1.5) return this.say(p, 'Авто їде');
    if (hold || (f.seat && v.att[f.door] === null)) { const seat = f.seat ?? seatBy(v, f.door); if (!seat || sitter(v, seat) !== null) return this.say(p, 'Місце зайняте'); if (v.att[seat] === null) return this.say(p, seat === 'seat' ? 'Немає сидіння водія' : 'Крісла тут немає'); swingDoor(this, v, f.door, true); return board(this, p, v, seat, f.door); }
    if (v.att[f.door] === null) return this.say(p, 'Дверей немає'); swingDoor(this, v, f.door, !v.open?.[f.door]);
  }
  /** Миттєво в салон. calm: двигун сам не заводиться (так сідає гравець), без нього одразу працює (тести й чит-меню). */
  enterCar(p, v, seat = 'seat', calm = false) {
    standUp(p);
    if (sitter(v, seat) !== null) return; if (barred(p, v)) return rattle(this, p, v); const drives = seat === 'seat'; p.board = null;
    if (drives && v.att.seat === null) { this.say(p, 'Немає сидіння водія'); return; } if (v.att[seat] === null) return this.say(p, 'Крісла тут немає');
    const c = p.gear.carry; if (c) { p.gear.carry = null; if (!this.stow(p, c, true, false)) { if (bulky(c)) this.dropNear(p, c); else p.gear.carry = c; } } p.action = null;
    p.seat = seat; if (drives) { v.driver = p.id; v.cut = calm && !(v.idle > 0); v.settled = false; v.sel = 1; } else (v.riders ??= {})[seat] = p.id; p.vehicle = v.uid; p.aisle = null; p.crouched = p.prone = false; p.vx = p.vz = p.vy = 0; this.hold(p, null);
    const ran = v.idle > 0; this.emit({ type: 'enter', player: p.id, x: v.x, y: v.y, z: v.z, ran: ran || !drives || v.cut }); if (!drives) return; const t = carTrouble(v); if (!t && !ran && !v.cut) spark(v); this.say(p, t ?? `${VEHICLES[v.type].name}: ${DRIVES[DRIVE[v.type].drive]} привід${v.cut ? '. R: завести двигун' : ''}`); if (v.idle > 0) v.idle = 0;
  }
  leaveCar(p) {
    if (p.room) return goOutside(this, p);
    const v = this.carOf(p); p.vehicle = null; p.board = null;
    if (!v) return;
    const seat = p.seat ?? 'seat', ran = v.driver === p.id && running(v); if (v.driver === p.id) { v.driver = null; v.throttle = 0; v.horn = false; if (ran) { keepRunning(v); if (p.alive) this.say(p, v.alarm ? 'Двигун працює. Замкни авто брелком, і він заглухне' : 'Двигун працює: заглушити можна в меню авто (Alt)'); } } else if (v.riders) for (const k of Object.keys(v.riders)) if (v.riders[k] === p.id) delete v.riders[k]; p.seat = null;
    if (v.lash?.k === 'r' || this.rides.some((r) => hasHold(r) && inBay(r, v))) { const r = this.rides.find((q) => (v.lash ? q.uid === v.lash.uid : hasHold(q) && inBay(q, v))); if (r && p.alive) { swingDoor(this, v, exitDoor(v, seat), true); stepOut(p, v, r, seatOf(v.type, seat).at[0] < 0 ? -1 : 1, exitAt(v, seat)); return this.emit({ type: 'enter', player: p.id, x: v.x, y: v.y, z: v.z }); } }
    const d = VEHICLES[v.type], side = (d.wid / 2 + 0.55) * (seatOf(v.type, seat).at[0] < 0 ? -1 : 1), mid = exitAt(v, seat); swingDoor(this, v, exitDoor(v, seat), true); const rolls = Math.abs(v.speed) > 1.5; if (rolls && seat === 'seat') v.coast = SEATS.coast;
    for (const [lx, lz] of [[side, mid], [-side, mid], [0, d.len / 2 + 0.6], [0, -d.len / 2 - 0.6]]) {
      const [x, z] = toWorld(v, lx, lz);
      if (!this.map.col.clear(v.x, v.y + 1.1, v.z, x, v.y + 1.1, z)) continue;
      p.x = x; p.z = z; break;
    }
    p.y = Math.max(this.map.terrain.height(p.x, p.z), v.y); p.grounded = false; p.vy = 0; if (rolls) { p.vx = v.vx * 0.7; p.vz = v.vz * 0.7; }
    if (Math.abs(v.speed) > 7) this.hurt(p, (Math.abs(v.speed) - 7) * 3.5, 'fall');
    this.emit({ type: 'enter', player: p.id, x: v.x, y: v.y, z: v.z });
  }

  /** Тіла зомбі, які можна обшукати. */
  nearbyBodies(p, d = 2.4) { return p.vehicle !== null ? [] : this.zombies.filter((b) => b.pockets && b.deadFor > 0.6 && Math.abs(b.y - p.y) < 1.6 && Math.hypot(b.x - p.x, b.z - p.z) < d).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); }

  /** Речі на відстані руки, для списку «Поруч». */
  nearbyLoot(p) {
    const out = [];
    for (const l of this.loot.values()) if (l.fuse === undefined && !l.it.armed && Math.abs(l.x - p.x) < 3 && Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) < PLAYER.reach && this.map.col.clear(p.x, p.y + 1, p.z, l.x, l.y + 0.15, l.z) && !this.foreign(p, l)) out.push(l);
    return out;
  }

  // ---------- драбини ----------
  /** Чи може гравець звідси взятися за драбину: знизу або збоку з лиця, зверху з-за краю. */
  onLadder(p, l, reach) {
    if (l.prop && this.broken.has(l.prop.brk)) return false;
    const dx = p.x - l.x, dz = p.z - l.z, out = dx * l.nx + dz * l.nz, side = Math.abs(dx * l.nz - dz * l.nx); if (side > 0.7) return false;
    return p.y > l.y1 - 1.1 ? p.y < l.y1 + 0.5 && out > -l.over - reach && out < 0.7 : p.y > l.y0 - 0.7 && out > -0.1 && out < reach;
  }
  grabLadder(p, l) {
    if (p.action) return; if (burden(p) && bulky(p.gear.carry)) { this.say(p, 'З великою річчю в руках не полізеш'); return; }
    p.climb = l; p.crouched = p.prone = false; p.vx = p.vy = p.vz = 0; p.mantle = null; p.y = clamp(p.y, l.y0, l.y1 - 0.25); this.emit({ type: 'rung', player: p.id, x: l.x, y: p.y, z: l.z });
  }
  /** Рух по драбині: вперед угору, назад униз, стрибок відпускає руки. */
  stepClimb(p, I, dt) {
    const l = p.climb, c = PLAYER, off = (vx, vz, vy) => { p.climb = null; p.climbWait = 0.5; p.grounded = false; p.landing = 0; p.vx = vx; p.vz = vz; p.vy = vy; };
    if (l.prop && this.broken.has(l.prop.brk)) return off(0, 0, 0);
    if (I.jump && !p.jumped) { p.jumped = true; return off(l.nx * 2.6, l.nz * 2.6, 1.5); }
    p.jumped = I.jump; if (p.stamina <= 0) p.winded = true; else if (p.stamina > 25) p.winded = false;
    const fast = I.sprint && I.mz && !p.winded, v = I.mz * (fast ? c.climbFast : c.climb) * (p.broken ? 0.5 : 1), k = Math.min(1, dt * 12), x = l.x + l.nx * 0.4, z = l.z + l.nz * 0.4;
    p.stamina = clamp(p.stamina + (fast ? -c.climbTire : c.staminaRegen * 0.5) * dt, 0, 100); p.x += (x - p.x) * k; p.z += (z - p.z) * k; p.vx = p.vy = p.vz = 0; p.y += v * dt; p.pace = Math.abs(v); p.grounded = true; p.landing = 0;
    const was = p.rung ?? 0; p.rung = Math.floor(p.y / 0.62); if (p.rung !== was) this.emit({ type: 'rung', player: p.id, x, y: p.y, z });
    if (v > 0 && p.y >= l.y1) { p.climb = null; p.climbWait = 0.5; p.x = l.x - l.nx * l.over; p.z = l.z - l.nz * l.over; p.y = l.y1 + 0.02; }
    else if (v < 0 && p.y <= Math.max(l.y0, this.map.terrain.floor(p.x, p.z, p.y))) { p.y = Math.max(l.y0, this.map.terrain.floor(p.x, p.z, p.y)); p.climb = null; p.climbWait = 0.5; }
  }

  // ---------- шкода ----------
  hurt(p, dmg, cause, bleed = false, from = null, bite = 1) {
    if (!p.alive || p.cheat?.god) return; if (p.haven && (cause === 'zombie' || cause === 'quill' || cause === 'bullet' || cause === 'player' || SPECIES[cause])) return;
    if (cause === 'zombie' || cause === 'quill' || cause === 'bullet' || cause === 'guard' || cause === 'player' || SPECIES[cause]) {
      const v = cause === 'bullet' || cause === 'guard' || cause === 'player' ? null : this.carOf(p); if (p.room && v) { if (!clawsIn(v, p, from?.x ?? v.x, from?.z ?? v.z)) { maul(this, v, from?.x ?? v.x, from?.z ?? v.z, dmg); return; } } else if (v) { const had = v.att.doorL; if (!maul(this, v, from?.x ?? v.x, from?.z ?? v.z, dmg)) { if (had && !v.att.doorL) this.say(p, 'Твої двері вибито!'); return; } } // у кабіні дістають лише крізь вибиті двері водія
      if ((cause === 'bullet' || cause === 'guard' || cause === 'player') && isHeli(p.ride) && !(dmg = soak(this, p, dmg))) return;
      const a = Math.min(0.92, this.armorOf(p) * bite);
      for (const g of struck(p, this.rng.next(), SPECIES[cause]?.h < 1.2)) { for (const n of batter(g, dmg * 0.8)) this.say(p, `${n}: подерто вщент`); if (guardOf(g) > 0.12) break; } // броня не пускає удар далі
      if (SPECIES[cause]?.dirt) p.dust = Math.min(100, (p.dust ?? 0) + SPECIES[cause].dirt * (1 - a)); dmg *= (1 - a) * (can(p, 'thick') && cause !== 'bullet' && cause !== 'guard' && cause !== 'player' ? SKILL.perk.thick : 1) * (p.gift?.hurt ?? 1) * (p.meds.stone ? 0.6 : 1); if (bleed && this.rng.chance(a)) bleed = false;
    }
    if (p.down > 0) { this.emit({ type: 'hurt', player: p.id, dmg, x: from?.x, z: from?.z }); return finishOff(this, p, dmg, cause); }
    p.hp -= dmg; if (p.hp > 0) jar(this, p, cause, dmg);
    if (bleed) { p.bleeding = Math.min(3, p.bleeding + 1); p.blood = Math.max(0, p.blood - PLAYER.bloodHit); soil(p, cause === 'zombie' ? this.rng.range(20, 45) : SPECIES[cause] ? 25 : 8); }
    this.emit({ type: 'hurt', player: p.id, dmg, x: from?.x, z: from?.z });
    if (p.hp <= 0 && !yielded(this, p) && !fell(this, p, cause)) this.kill(p, cause);
  }

  /** Зіштовхує з усього, на чому сидить чи їде. */
  fallOff(p) { dismount(this, p); standUp(p); }
  kill(p, cause) {
    if (p.vehicle !== null) this.leaveCar(p);
    dismount(this, p); standUp(p); p.hp = 0; p.alive = false; p.strike = null; p.climb = p.mantle = p.on = null; p.snag = 0; p.board = null; p.emote = null; if (p.duel) forfeit(this, p); p.cause = cause; p.action = null; p.held = null; p.diedAt = this.time;
    if (p.haul || p.hauled) { const q = this.players.get(p.haul ?? p.hauled); if (q) q.haul = q.hauled = null; } p.down = 0; p.haul = p.hauled = null; layBody(this, p, makeZombie); for (const slot of Object.keys(p.gear)) p.gear[slot] = null;
    this.emit({ type: 'death', player: p.id, cause });
  }

  /** Онлайн: кожен крок руху робиться рівно з тим введенням, з яким його вже зробив екран гравця, тож обидва збігаються. queue: [{ n, I, acts }], turns: запас кроків, щоб ніхто не бігав швидше за час. */
  follow(p, dt) {
    const Q = p.queue; p.turns = Math.min(12, (p.turns ?? 0) + 1.05); let n = Q.length > 6 ? 3 : Q.length > 3 ? 2 : 1, sprint = false, fire = false;
    if (!Q.length && (p.mute = (p.mute ?? 0) + 1) > 30) { p.turns = Math.min(p.turns, 2); p.input = { ...NO_INPUT, yaw: p.yaw, pitch: p.pitch, crouch: p.crouched, prone: p.prone }; return this.advance(p, p.input, dt); } // зв'язок завис: стоїть, а не висить у повітрі
    while (n-- > 0 && Q.length && p.turns >= 1) { p.turns--; p.mute = 0; const q = Q.shift(); p.input = q.I; fire ||= q.I.fire; sprint = this.advance(p, q.I, dt); p.ack = q.n; for (const a of q.acts ?? []) this.action(p.id, a); if (!p.alive) break; }
    p.input = { ...p.input, fire }; return sprint;
  }
  /** Один крок руху: авто, яке він веде, і він сам. */
  advance(p, I, dt) { const v = p.vehicle === null ? null : this.carOf(p); if (v?.driver === p.id) this.drive(v, dt); return this.movePlayer(p, I, dt); }
  /** Крок авто: водій не заїде на чужу приватну територію. */
  drive(v, dt) { if (v.lash?.free) return rollAboard(this, v, dt, () => stepCar(this, v, dt)); if (v.lash) { const q = v.driver !== null && this.players.get(v.driver); if (q) wake(this, q, v); return; } const { x, z } = v; stepCar(this, v, dt); if (v.driver !== null && this.homes.length) { const p = this.players.get(v.driver); if (p) hold(this, p, v, x, z); } }

  stepPlayer(p, dt) {
    const c = PLAYER;
    if (!p.alive) { p.pace = 0; if (p.queue?.length) { p.ack = p.queue.at(-1).n; p.queue.length = 0; } return; }
    topUp(p); const sprint = p.queue ? this.follow(p, dt) : this.movePlayer(p, p.input, dt); if (!p.alive) return;
    this.livePlayer(p, sprint, dt);
  }

  /** Сам рух, без решти життя: його ж повторює екран гравця онлайн. Повертає, чи біжить. */
  movePlayer(p, I, dt) {
    if (p.down > 0) { p.crouched = p.prone = true; I = { ...I, sprint: false, jump: false, sink: false, prone: true, crouch: true, lean: 0, bow: 0, ...(p.hauled ? { mx: 0, mz: 0 } : {}) }; } if (p.board) I = { ...NO_INPUT, yaw: I.yaw, pitch: I.pitch, crouch: p.crouched, prone: p.prone };
    const c = PLAYER; let sprint = false; p.yaw = I.yaw; p.pitch = clamp(I.pitch, -1.54, 1.54);
    const v = p.vehicle === null ? null : this.carOf(p), free = !v && !p.cheat?.fly && !p.ride && !p.climb && !p.mantle && !p.sit; let fromX = p.x, fromZ = p.z;
    if (p.on && !free) p.on = null; else if (carry(this, p)) { const [vx, vz] = drift(this, p); if (Math.hypot(vx, vz) > 0.3) { fromX = p.x; fromZ = p.z; } } // стоїть на авто: спершу їде разом із ним
    if (v || p.ride || p.climb || p.mantle || p.cheat?.fly) p.swim = 0; // у човні, на драбині чи в польоті вже не пливе
    if (p.room && v && roomOf(v)) stepRoom(this, p, v, I, dt);
    else if (v) {
      p.x = v.x; p.y = v.y; p.z = v.z; p.vx = p.vy = p.vz = 0; p.pace = 0; p.grounded = true; if (Math.abs(v.speed) > 0.5) deed(this, p, 'drive', Math.abs(v.speed) * dt); p.stamina = Math.min(100, p.stamina + c.staminaRegen * dt); stepAisle(this, p, v, I, dt);
    } else if (p.cheat?.fly) { p.vehicle = null; stepFly(this, p, dt); }
    else if (p.ride) stepRide(this, p, I, dt);
    else if (p.climb) { p.vehicle = null; this.stepClimb(p, I, dt); }
    else if (p.mantle) { stepMantle(this, p, dt); p.jumped = I.jump; if (!p.mantle) rest(this, p); }
    else if (p.sit && stepSit(p, I, dt)) p.vehicle = null;
    else {
      p.vehicle = null;
      const dry = !p.swim, top = swimState(this, p, I), wading = p.swim > 0, under = p.swim === 2; if (dry && wading && p.vy < -4) this.emit({ type: 'splash', x: p.x, y: top, z: p.z });
      if (I.prone && !p.prone && !wading && p.grounded) { p.prone = p.crouched = true; p.vx *= 0.3; p.vz *= 0.3; } else if ((!I.prone || wading) && p.prone && this.map.col.clear(p.x, p.y + 0.4, p.z, p.x, p.y + c.crouchHeight, p.z)) p.prone = false;
      if (I.crouch && !p.crouched) p.crouched = true;
      else if (!I.crouch && !under && !p.prone && p.crouched && this.map.col.clear(p.x, p.y + 0.9, p.z, p.x, p.y + c.height, p.z)) p.crouched = p.prone = false;

      if (p.snag && !p.action) p.action = { type: 'unsnag', t: 0, dur: TRAP.free, label: 'Розтискаю капкан' }; let { mx, mz } = p.snag ? NO_INPUT : I;
      const l = Math.hypot(mx, mz);
      if (l > 1) { mx /= l; mz /= l; }
      const moving = l > 0.1;
      if (p.stamina <= 0) p.winded = true; else if (p.stamina > 25) p.winded = false;
      const load = burden(p) && bulky(p.gear.carry);
      sprint = I.sprint && moving && mz > 0.3 && !p.crouched && !p.winded && (!I.ads || this.weaponOf(p).melee) && !wading && p.action?.type !== 'use' && !load && !p.haul && !p.cart;
      let speed = wading ? c.swim * finned(p) : p.prone ? c.crawl : p.crouched ? c.crouch : sprint ? c.sprint : c.walk;
      if ((I.ads && !this.weaponOf(p).melee) || p.action) speed *= 0.62; else if (load) speed *= 1 - (1 - HANDS.slow) * ease(p, 'force', 'load');
      if (p.cheat?.fast) speed *= 3; speed *= (1 - wornStats(p).slow) * (p.gift?.speed ?? 1); if (p.hp < 25 && !numb(p)) speed *= 0.85;
      if (p.down > 0) speed = Math.min(speed, DOWN.crawl); if (p.haul) speed *= DOWN.haul; if (p.cart) speed *= TOW.cart; if (p.knit?.leg) speed *= limp(p); if (p.broken) { speed *= limp(p); if (!p.meds.morphine) sprint = false; }
      if (sprint && ['rounds', 'fluid'].includes(p.action?.type)) p.action = null; // побіг: набивати ніколи
      const steep = p.grounded ? this.map.terrain.floor(p.x, p.z, p.y) >= p.y - 0.05 ? this.map.terrain.slope(p.x, p.z) : 0 : 0; if (steep > 0.5) speed *= wading ? 1 : Math.max(0.35, 1.5 - steep); // круті схили сповільнюють
      p.stamina = clamp(p.stamina + (sprint ? (p.meds.rush ? 0 : -c.staminaDrain * ease(p, 'endure', 'drain') * (can(p, 'tireless') ? 0.5 : 1)) : (moving ? 0.7 : 1) * c.staminaRegen * (p.wind ?? 1) * edge(p, 'endure', 'wind')) * dt, 0, 100);

      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      const wx = (mx * cos - mz * sin) * speed, wz = (-mx * sin - mz * cos) * speed;
      const k = Math.min(1, dt * (p.grounded ? 11 : 2.2));
      if (under) swimMove(p, I, mx, mz, speed, top, dt); else { p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k; p.sink = 0; }
      if (I.jump && !p.snag && p.grounded && !p.crouched && !wading && !p.broken && p.stamina > 8 && !p.jumped) {
        if (!tryMantle(this, p, sprint)) { p.vy = c.jump * Math.sqrt((p.gift?.jump ?? 1) * (p.meds.spring ? 1.5 : 1)); p.grounded = false; p.stamina -= 8; }
      }
      else if (I.jump && !p.grounded && !p.snag && !wading && mz > 0.3 && p.vy < 3.5 && p.stamina > 8) tryMantle(this, p, sprint); // у стрибку руки самі хапаються за край
      p.jumped = I.jump; if (p.mantle) return sprint;
      // Упираєшся в драбину чи падаєш повз неї: руки хапаються самі
      if ((p.climbWait = Math.max(0, (p.climbWait ?? 0) - dt)) === 0 && !p.action && !p.broken && mz > 0.3) for (const L of this.map.ladders) if (Math.abs(L.x - p.x) < 1 && Math.abs(L.z - p.z) < 1 && p.y < L.y1 - 1.1 && sin * L.nx + cos * L.nz > 0.7 && Math.abs((p.x - L.x) * L.nz - (p.z - L.z) * L.nx) < 0.4 && this.onLadder(p, L, 0.62) && !(burden(p) && bulky(p.gear.carry))) { this.grabLadder(p, L); break; }
      const ox = p.x, oz = p.z, stood = p.grounded, fell = p.vy;
      const buoyed = float(p, top, dt); this.map.col.move(p, c.radius, p.prone ? c.proneHeight : p.crouched ? c.crouchHeight : c.height, c.step, c.gravity, dt);
      for (const q of this.vehicles) if (Math.abs(q.x - p.x) < 5 && Math.abs(q.z - p.z) < 5) meetCar(q, p, c.radius, c.step, stood, fell); for (const q of this.rides) if (q.kind === 'trailer' && q.uid !== p.cart && Math.abs(q.x - p.x) < 3 && Math.abs(q.z - p.z) < 3) meetTrailer(q, p, c.radius, c.step, stood, fell); else if (hasHold(q)) { if (Math.abs(q.x - p.x) < 16 && Math.abs(q.z - p.z) < 16) meetHold(q, p, c.radius, c.step, stood, fell, p.on?.uid === q.uid); } else if (isHeli(q) && Math.abs(q.x - p.x) < 7 && Math.abs(q.z - p.z) < 7) pushFromHeli(q, p, c.radius); for (const t of this.trains) pushFromTrain(this.map, t, p, c.radius);
      if (buoyed) { p.landing = 0; p.grounded = true; } // вода тримає, як земля: руками можна працювати
      rest(this, p);
      p.pace = Math.hypot(p.x - ox, p.z - oz) / dt; leanStep(this, p, sprint || wading || !p.grounded ? 0 : I.lean, dt, sprint || wading || !p.grounded ? 0 : I.bow); if (p.grounded && p.pace > 0.3 && p.pace < 15) deed(this, p, 'walk', p.pace * dt); if (p.cheat?.soft && p.grounded) { p.landing = 0; p.cheat.soft = false; } // після польоту приземлення м'яке
      if (p.landing > 4) this.noise(p.x, p.z, SENSES.land * this.quietness(p), p);
      if (p.landing > 9.5) { const v0 = p.landing; this.hurt(p, (v0 - 9.5) * 11 * (p.gift?.fall ?? 1) * (p.meds.spring ? 0.4 : 1), 'fall'); if (p.alive) tumble(this, p, v0); }
    }
    if (!v && this.homes.length) { const { x, z } = p; hold(this, p, p, fromX, fromZ); if (p.ride && (p.x !== x || p.z !== z)) { p.ride.x += p.x - x; p.ride.z += p.z - z; p.ride.v = 0; } } return sprint;
  }

  /** Решта життя: чуття, хвороби, голод, справи, зброя. */
  livePlayer(p, sprint, dt) {
    const c = PLAYER;
    if ((p.senseIn = (p.senseIn ?? 0) - dt) < 0) { p.senseIn = 0.1; stepHaven(this, p); stepTasks(this, p, 0.1); stepMates(this, p); stepLight(this, p, 0.1); p.exposure = exposure(this, p) * ease(p, 'stealth', 'seen'); sneak(this, p, 0.1); p.watched = this.zombies.reduce((m, z) => Math.max(m, z.state === 'chase' && z.target === p.id && z.lost < 1 ? 2 : z.state === 'alert' && Math.hypot(z.x - p.x, z.z - p.z) < 40 ? Math.min(1, z.aware) : 0), 0); }
    stepHelp(this, p); if (p.down > 0) return stepDown(this, p, dt); stepBones(this, p, dt);
    p.loud = Math.max(0, (p.loud ?? 0) - (6 + p.loud * 1.6) * dt);
    if ((p.stepIn = (p.stepIn ?? 0) - dt) < 0) { p.stepIn = 0.4; const n = footNoise(this, p); if (n) this.noise(p.x, p.z, n, p); }
    if (p.sit && this.broken.has(p.sit.id)) standUp(p);
    if ((p.benchIn = (p.benchIn ?? 0) - dt) < 0) { p.benchIn = 0.3; p.benches = benchesAt(this, p); }
    stepSurvival(this, p, dt); stepDive(this, p, dt); if (!p.alive) return; stepDirty(this, p, dt); stepHands(this, p, dt); let radio = null; for (const i of allItems(p)) if (i.on && i.item === 'radio') radio = i; stepRadio(this, p, dt, radio);
    const ill = stepHealth(this, p, dt), rift = stepRift(this, p, dt), haze = stepHaze(this, p, dt, lifted(p) ? 0 : wornStats(p).air), effort = sprint ? 1.8 : 1; if (!p.alive) return; p.wind = ill.wind * rift.wind;
    const thrift = ease(p, 'endure', 'thrift'); if (sprint) grow(this, p, 'endure', SKILL.xp.run * dt); { const v = p.vehicle === null ? null : this.carOf(p), s = v ? Math.abs(v.speed) : 0; if (s > 4) grow(this, p, 'drive', SKILL.xp.road * s * dt); }
    p.food = Math.max(0, p.food - (p.sated > 0 ? 0 : c.foodPerSec) * effort * thrift * ill.hunger * rift.hunger * dt);
    p.water = Math.max(0, p.water - c.waterPerSec * effort * thrift * ill.thirst * rift.thirst * dt);
    let dh = ill.dh + rift.dh + haze, cause = rift.cause ?? (haze ? (p.haze ? 'acid' : 'psy') : ill.cause ?? 'starve');
    if (!p.food) dh -= c.starvePerSec;
    if (!p.water) { dh -= c.starvePerSec; cause = 'thirst'; }
    if (p.warmth < SURVIVAL.coldAt) { dh -= SURVIVAL.coldPerSec * (1 - p.warmth / SURVIVAL.coldAt); cause = 'cold'; }
    const flow = flowing(p);
    p.blood = clamp(p.blood + (flow ? -c.bloodPerSec * flow * rift.bleed : p.food > 30 && p.water > 30 && !p.ills.sky ? c.bloodRegen * (p.meds.marrow ? 4 : 1) * (can(p, 'marrow') ? SKILL.perk.blood : 1) * vigour(p) : 0) * dt - (p.rad > 80 && !p.meds.marrow ? 0.05 * dt : 0), 0, 100);
    if (p.blood < c.bloodLow) { dh -= c.bloodFaint * (1 - p.blood / c.bloodLow); cause = 'bleed'; }
    if (!dh && p.food > 45 && p.water > 45 && !Object.keys(p.ills).length && p.warmth > 35) dh = c.regenPerSec * (can(p, 'knit') ? SKILL.perk.regen : 1); if (p.sated > 0) p.sated -= dt; if ((p.puff = Math.max(0, (p.puff ?? 0) - dt)) === 0 && p.stamina < 4 && can(p, 'second')) { p.stamina = SKILL.perk.second[0]; p.puff = SKILL.perk.second[1]; this.say(p, 'Друге дихання'); }
    p.hp = p.cheat?.god ? 100 : Math.min(100, p.hp + dh * dt);
    if (p.hp <= 0) { if (!fell(this, p, cause)) this.kill(p, cause); return; }

    stepBoard(this, p, dt); if (p.action?.type === 'rounds') this.stepRounds(p, dt); else if (p.action?.type === 'fluid') stepPour(this, p, dt); else if (p.action?.type === 'fish' && (stepFish(this, p, dt), true)); else if (p.action && (p.action.t += dt / (p.action.type === 'use' ? 1 : shaky(p) ** 0.6)) >= p.action.dur) this.finishAction(p);
    shutLid(this, p); p.cool -= dt;
    if (rocketeer(p)) { if (p.input.fire && p.haven && forbids(this, p)) p.cool = 0.3; stepPods(this, p, dt); }
    if (!steering(this, p) && !p.climb && !p.mantle && !gripping(p) && !(p.swim === 2 && !this.weaponOf(p).melee) && !(p.ride?.pedal && p.ride.seat === 0)) { if (p.queue && this.rewind && p.input.fire) this.rewind(p, () => this.stepWeapon(p, sprint, dt)); else this.stepWeapon(p, sprint, dt); }
  }

  stepWeapon(p, sprint, dt) {
    if (mounted(p)) { p.strike = null; p.burst = 0; if (p.input.fire && p.haven && forbids(this, p)) { p.cool = 0.3; return; } return stepMount(this, p, dt); } if (atPost(p)) { p.strike = null; p.burst = 0; return stepTurret(this, p, dt); }
    if (p.strike && (p.strike.t -= dt) <= 0) { const { def, item, uid } = p.strike; p.strike = null; this.strike(p, def, item, uid); }
    const I = p.input, def = this.weaponOf(p), hard = !!def.melee && !!I.ads && !I.fire, press = I.fire || hard, fresh = press && !p.trigger; // ПКМ з холодною зброєю: сильний удар
    p.trigger = press;
    if (fresh && p.action?.type === 'rounds') { p.action = null; p.cool = Math.max(p.cool, 0.3); return; } // досить набивати, магазин лишається в руках
    if ((!press && !(p.burst > 0)) || p.cool > 0 || p.action) return;
    const car = gunner(this, p), load = burden(p); if (car && ((!def.mag && !(p.room && load)) || (load && !p.room && !ITEMS[load.item].cap))) return; if (load) { if (fresh && I.fire) { p.cool = 0.4; this.useItem(p, load.uid); } return; } // вжити те, що в руках
    if (p.haven && forbids(this, p)) { p.cool = 0.3; p.burst = 0; return; }
    if (def.mag && I.low) { p.burst = 0; if (fresh && !(p.lowSaid > this.ticks)) { p.lowSaid = this.ticks + 240; this.say(p, 'Зброю опущено: тримай ПКМ, щоб підняти'); } return; }
    let from = null; if (car) { const cp = Math.cos(p.pitch), q = (p.room ? roomPort : portOf)(car, p, -Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp); if (q.wait) { p.burst = 0; if (fresh) this.say(p, q.wait); return; } from = q.at; } // крізь вікно авто
    if (isHeli(p.ride) && def.mag) { const cp = Math.cos(p.pitch), q = heliPort(this, p, -Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp); if (q.wait) { p.burst = 0; if (fresh) this.say(p, q.wait); return; } from = q.at; } else if (isHeli(p.ride)) return; else if (p.on?.k === 'r' && def.mag) { const cp = Math.cos(p.pitch), no = holdShot(this, p, -Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp); if (no) { p.burst = 0; if (fresh) this.say(p, no); return; } }
    const mode = def.auto ? modeOf(this.heldItem(p)) : null; if (fresh) p.burst = mode === 'burst' ? 3 : 0;
    if (!def.melee && !fresh && mode !== 'auto' && !(mode === 'burst' && p.burst > 0)) return; if (p.burst) p.burst--;
    const s = this.heldItem(p), own = subOn(s)?.it ?? s, load0 = own && def.mag ? own.shell ?? def.ammo : null;
    if (def.mag) {
      if (s.jam && !def.sub) { if (fresh) { this.emit({ type: 'empty', player: p.id }); this.say(p, 'Заклинило: натисни R'); } return; }
      if (!(own.ammo > 0)) { if (fresh) { this.emit({ type: 'empty', player: p.id }); this.startReload(p, true); } return; }
      const free = p.cheat?.ammo; if (!free) { own.ammo--; s.cond = Math.max(0, (s.cond ?? 100) - (def.auto ? 0.09 : 0.25) * (def.wear ?? 1)); }
      const mz = def.sub ? null : s.att?.muzzle, life = mz && ITEMS[mz.item].life; if (life && !free && (mz.left = (mz.left ?? life) - 1) <= 0) { s.att.muzzle = null; this.say(p, `${ITEMS[mz.item].name}: розвалився`); this.emit({ type: 'click', player: p.id }); }
      if (!free && !def.sub && s.cond < 75 && this.rng.chance(((75 - s.cond) / 75) ** 2 * 0.07 * (def.tough ?? 1) * ease(p, 'aim', 'jam'))) s.jam = true;
    } else if (p.stamina < (hard ? def.tire * HEAVY.tire : 6)) return; else p.stamina -= def.tire * (hard ? HEAVY.tire : 1) * ease(p, 'force', 'tire');
    p.cool = def.rate * (hard ? HEAVY.rate : 1);
    if (def.melee) { p.strike = { t: p.cool * (def.wind ?? 0.28), hard, def: hard ? { ...def, damage: def.damage * HEAVY.damage, range: def.range + HEAVY.reach, noise: def.noise * 1.4, hard } : def, item: s && def.name !== FISTS.name ? s.item : 'fists', uid: s?.uid }; this.emit({ type: 'windup', player: p.id, item: p.strike.item, hard, long: p.cool, x: p.x, y: p.y, z: p.z }); return; } // удар влучає після замаху

    const eye = from ? from[1] : p.y + eyeOf(p), fx = from ? from[0] : headX(p), fz = from ? from[2] : headZ(p);
    if (def.lob) { // граната летить дугою й рветься, щойно торкнеться землі
      const k = Math.cos(p.pitch + 0.06), l = this.placeLoot(this.make(load0), fx, eye, fz); Object.assign(l, { y: eye - 0.08, vx: -Math.sin(p.yaw) * k * def.lob + p.vx, vy: Math.sin(p.pitch + 0.06) * def.lob, vz: -Math.cos(p.yaw) * k * def.lob + p.vz, grounded: false, fly: true, thrown: true }); arm(p, l);
      this.emit({ type: 'shot', player: p.id, item: own.item, quiet: false, kick: def.kick * shaky(p) ** 0.5, x: p.x, y: eye, z: p.z, hits: [] }); return this.noise(p.x, p.z, def.noise, p);
    }
    let spread = def.spread;
    if (!def.fixedSpread) spread *= (I.ads ? 1 : 1.9) * (sprint ? 2 : p.pace > 1 ? 1.5 : 1) * (p.prone ? 0.5 : p.crouched ? 0.75 : 1);
    if (def.mag && !I.ads && !def.fixedSpread) spread = Math.max(spread, 0.65);
    if (car) spread += Math.min(1.6, Math.abs(car.speed) * 0.05); // на ходу трясе
    if (def.mag && (p.warmth < 35 || p.fever)) spread += 0.6; // тремтять руки
    if (def.mag) spread = spread * shaky(p) + (p.arm ? 0.7 : 0) + (p.down > 0 ? 1.2 : 0); spread *= ease(p, 'aim', 'spread') * (!I.ads && !def.melee && can(p, 'hip') ? SKILL.perk.hip : 1); const hits = []; this.through = [];
    for (let i = 0; i < (def.pellets ?? 1); i++) {
      const a = this.rng.range(0, Math.PI * 2), r = Math.sqrt(this.rng.next()) * spread * Math.PI / 180;
      const yaw = p.yaw + Math.cos(a) * r, pitch = p.pitch + Math.sin(a) * r, cp = Math.cos(pitch);
      hits.push(this.trace(p, fx, eye, fz, -Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp, def));
    }
    { const h = hits.find((q) => q.kind === 'flesh'); if (h) grow(this, p, 'aim', (hits.some((q) => q.head) ? SKILL.xp.head : SKILL.xp.hit) * clamp(Math.hypot(h.x - p.x, h.z - p.z) / 35, 0.5, 2.5)); }
    if (def.silent && hits[0].kind && hits[0].kind !== 'glass' && this.rng.chance(0.7)) this.placeLoot(this.make(load0), hits[0].x, hits[0].y, hits[0].z); // стрілу можна підібрати
    this.emit({ type: 'shot', player: p.id, item: own.item, quiet: def.silent || !!def.hush || (!def.sub && !!ITEMS[s.att?.muzzle?.item]?.hush), kick: def.kick * ease(p, 'aim', 'kick') * shaky(p) ** 0.5, x: p.x, y: eye, z: p.z, hits: [...hits, ...this.through] });
    this.noise(p.x, p.z, def.noise, p);
  }

  /** Мить, коли зброя ближнього бою долітає до цілі. */
  strike(p, def, item, uid) {
    const eye = p.y + eyeOf(p), cp = Math.cos(p.pitch); this.through = [];
    const h = this.trace(p, headX(p), eye, headZ(p), -Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp, { ...def, damage: def.damage * edge(p, 'force', 'blow') * grip(p) }); if (h.kind === 'flesh') grow(this, p, 'force', SKILL.xp.blow);
    this.emit({ type: 'melee', player: p.id, item, x: p.x, y: eye, z: p.z, hits: [h, ...this.through] }); this.noise(p.x, p.z, def.noise, p);
    const it = h.kind && uid && hasItem(p, uid); if (!it) return; it.cond = Math.max(0, (it.cond ?? 100) - 0.35 * (def.wear ?? 1)); // лезо тупиться, держак тріскає
    if (!it.cond && def.brittle) { this.detach(p, this.locate(p, uid)); this.tidy(p); this.say(p, `${ITEMS[it.item].name}: зламалося`); this.emit({ type: 'snap', x: p.x, y: p.y + 1, z: p.z }); }
  }

  /** Куля летить дугою: відрізки по 45 м, ствол пристріляно на 100 м. */
  trace(p, x, y, z, dx, dy, dz, def) {
    const max = def.range ?? def.far ?? 320, speed = def.melee || def.pellets ? 0 : def.speed ?? 700, up = speed ? 9.8 * (def.zero ?? 100) / (2 * speed * speed) : 0;
    let gone = 0, h = null; const hl = Math.hypot(dx, dz) || 1;
    if (!speed) return this.traceLine(p, x, y, z, dx, dy, dz, def, max, 0);
    while (gone < max) {
      const l = Math.min(45, max - gone), drop = (s) => up * s - 9.8 * s * s / (2 * speed * speed), sy = dy + (drop(gone + l) - drop(gone)) / l, n = Math.hypot(dx, sy, dz);
      h = this.traceLine(p, x, y, z, dx / n, sy / n, dz / n, def, l, gone); if (h.kind) return h;
      x = h.x; y = h.y; z = h.z; gone += l;
    }
    return h;
  }
  traceLine(p, x, y, z, dx, dy, dz, def, max, gone, power = 1) {
    const solid = this.map.col.raycast(x, y, z, dx, dy, dz, max), thin = this.map.soft.raycast(x, y, z, dx, dy, dz, max), wall = thin?.col && !(solid && solid.t <= thin.t) ? thin : solid;
    let t = wall ? wall.t : max, kind = wall?.kind ?? null, victim = null, head = false, car = null, beast = null;
    for (const v of this.vehicles) { if (p.vehicle === v.uid) continue; const h = rayCar(v, x, y, z, dx, dy, dz); if (h !== null && h < t) { t = h; kind = 'metal'; car = v; } }
    let heli = null; for (const r of this.rides) if (isHeli(r) && p.ride?.uid !== r.uid && p.on?.uid !== r.uid) { const h = rayHeli(r, x, y, z, dx, dy, dz); if (h && h[0] < t) { t = h[0]; kind = 'metal'; car = null; heli = [r, h[1]]; } }
    for (const b of this.zombies) {
      if (b.state === 'dead') continue;
      const fx = b.x - x, fz = b.z - z, along = fx * dx + fz * dz;
      if (along < -1 || along > t + 1) continue;
      const K = KINDS[b.kind], f = K.low ? 0.62 : 0, hx = b.x - Math.sin(b.yaw) * f, hz = b.z - Math.cos(b.yaw) * f, sag = b.side && b.low ? 0.45 : 0; // у повзуна голова попереду
      const th = raySphere(x, y, z, dx, dy, dz, hx, b.y + (K.head ?? 1.6) - sag, hz, 0.19);
      const tb = rayCylinder(x, y, z, dx, dy, dz, { x: b.x, z: b.z, r: (K.r ?? 0.31) + (def.melee ? 0.24 : 0), minY: b.y, maxY: b.y + (K.top ?? 1.47) - sag });
      if (th !== null && th < t && (tb === null || th <= tb + 0.15)) { t = th; victim = b; head = true; kind = 'flesh'; }
      else if (tb !== null && tb < t) { t = tb; victim = b; head = false; kind = 'flesh'; }
    }
    for (const b of this.animals) {
      if (b.state === 'dead') continue;
      const along = (b.x - x) * dx + (b.z - z) * dz; if (along < -2 || along > t + 2) continue;
      const s = Math.sin(b.yaw), c = Math.cos(b.yaw), low = b.bend ? 0.45 : 1;
      for (const [f, hh, r, hd] of SPECIES[b.type].parts) { const q = raySphere(x, y, z, dx, dy, dz, b.x - s * f, b.y + hh * (hd ? low : 1), b.z - c * f, r + (def.melee ? 0.25 : 0)); if (q !== null && q < t) { t = q; beast = b; victim = null; head = !!hd; kind = 'flesh'; } }
    }
    const mate = p.gear && this.players.size > 1 ? rayMate(this, p, x, y, z, dx, dy, dz, !!def.melee, t) : null; if (mate) { t = mate.t; victim = beast = null; head = mate.head; kind = 'flesh'; }
    const fall = def.melee ? 1 : clamp(1.15 - (gone + t) / (def.pellets ? 45 : 400), 0.25, 1); let dmg = def.damage * power * fall * (head ? 3 * (!def.melee && p.gear && can(p, 'skull') ? SKILL.perk.skull : 1) : 1);
    const R = KINDS_OF_ROUND[def.round], thru = (m) => (R?.pierce && MATTER[m].pierce ? 1 - (1 - MATTER[m].pierce) * 0.35 : R ? 0 : MATTER[m].pierce); // бронебійна майже не слабшає, розривна рветься на першому ж
    for (const q of panesOnRay(this, x, y, z, dx, dy, dz, t)) { // шибки сиплються, двері тримаються довше й послаблюють кулю
      this.through.push({ x: x + dx * q.t, y: y + dy * q.t, z: z + dz * q.t, kind: q.mat });
      if (q.mat === 'glass') { smash(this, q.id, dx, dz, 6, p); if (def.name === FISTS.name && this.rng.chance(0.5)) { this.say(p, 'Порізався об скло'); this.hurt(p, 4, 'bleed', true); } }
      else { wound(this, q.id, def.damage * power * (def.chop ? 1.6 : 1), dx, dz, p); dmg *= thru(q.mat); }
    }
    if (mate) { hitMate(this, p, mate.who, dmg, head, def.name !== FISTS.name, R); return { x: x + dx * t, y: y + dy * t, z: z + dz * t, kind, head, dead: !mate.who.alive }; }
    if (!beast && !victim && !car && wall?.col?.folk) insult(this, p, wall.col.folk);
    if (heli && !beast && !victim && kind === 'metal') { if (!def.melee) shootHeli(this, heli[0], def.damage * power * (R?.pierce ? 1.6 : 1), heli[1]); return { x: x + dx * t, y: y + dy * t, z: z + dz * t, kind }; }
    if (beast) this.hurtAnimal(beast, dmg, p, dx, dz);
    else if (victim) {
      // Удар у спину тому, хто не помітив, вбиває одразу
      const sneak = def.melee && def.name !== FISTS.name && victim.state !== 'chase' && victim.aware < 0.6 && -Math.sin(victim.yaw) * dx - Math.cos(victim.yaw) * dz > 0.3; if (sneak) { dmg = 999; this.say(p, 'Тихе вбивство'); }
      this.hurtZombie(victim, dmg, p, dx, dz, def.hard ? HEAVY.stun : def.melee ? 1 : 0, head, Math.min(R?.armor ?? 1, def.pierce ?? 1)); if (def.shock) victim.stun = Math.max(victim.stun ?? 0, def.shock);
    } else if (car && t < max) { if (def.name !== FISTS.name) kind = hitCar(this, car, x + dx * (t + 0.01), y + dy * (t + 0.01), z + dz * (t + 0.01), def, p); jolt(this, car, p); }
    else if (wall?.col?.brk !== undefined && !(wall.col.tree && def.melee)) {
      const c = wall.col, left = def.melee ? 0 : thru(matterOf(c)) * power; wound(this, c.brk, def.damage * power * (def.chop && kind === 'wood' ? 1.6 : 1), dx, dz, p);
      if (left > 0.2) { // тонке дерево куля пробиває й летить далі слабшою
        this.through.push({ x: x + dx * t, y: y + dy * t, z: z + dz * t, kind }); const was = c.gone; c.gone = true; const r = this.traceLine(p, x, y, z, dx, dy, dz, def, max, gone, left); c.gone = was; return r;
      }
    }
    else if (wall?.col?.tree && def.chop) this.chop(p, wall.col);
    return { x: x + dx * t, y: y + dy * t, z: z + dz * t, kind: t < max ? kind : null, head, dead: (victim ?? beast)?.state === 'dead' };
  }
  chop(p, tree) {
    tree.chops = (tree.chops ?? 0) + 1;
    if (tree.chops % 4 === 0) this.giveOrDrop(p, this.make('wood'));
    if (tree.chops >= 24 && tree.brk !== undefined) smash(this, tree.brk, -Math.sin(p.yaw), -Math.cos(p.yaw), 3, p); // дерево падає від лісоруба
  }

  /** bite: яка частка броні діє на цю кулю (бронебійна 0.2, розривна понад 1). */
  hurtZombie(z, dmg, p, dx, dz, melee, head = false, bite = 1) {
    if (z.state === 'dead') return; const sly = !!p.gear && z.state !== 'chase' && !!melee; if (sly) dmg = can(p, 'fell') && !KINDS[z.kind]?.mutant && z.kind !== 'brute' ? Math.max(dmg, z.hp * 4) : dmg * edge(p, 'stealth', 'stab');
    const firm = KINDS[z.kind].firm ?? 1, guard = (s) => (z.att[s] ? guardOf(z.att[s]) : 0), worn = head ? z.att.head : z.att.vest ?? z.att.body; // шолом і бронежилет зомбі теж тримають удар
    z.hp -= dmg * (head ? 1 - Math.min(0.5, guard('head') * 3) * Math.min(1.5, bite) : 1 - Math.min(0.5, (guard('vest') + guard('body')) * 1.5) * Math.min(1.5, bite)); z.stun = (melee ? 0.5 * melee : 0.28) * firm; if (melee && p.gear && can(p, 'stagger')) z.stun = Math.max(z.stun, SKILL.perk.stagger * firm); z.vx += dx * 2.5 * firm * (melee || 1); z.vz += dz * 2.5 * firm * (melee || 1);
    if (worn) batter(worn, dmg * 0.6); if (melee && firm === 1) z.attack = 0;
    if (z.side) struckPerson(this, z, p); if (z.hp > 0) { if (z.side) return; if (p.id !== null) { z.state = 'chase'; z.target = p.id; z.lost = 0; z.tx = p.x; z.tz = p.z; } return; }
    if (p.gear && (sly || (z.state !== 'chase' && this.weaponOf(p).silent))) grow(this, p, 'stealth', SKILL.xp.stab);
    z.state = 'dead'; z.deadFor = 0; fillBody(this, z); if (z.side) { fallPerson(this, z, p); this.emit({ type: 'zdeath', id: z.id, kind: z.kind, head, x: z.x, y: z.y, z: z.z }); return; }
    p.kills++; if (p.gear) deed(this, p, KINDS[z.kind].mutant ? 'mutant' : 'zombie');
    if (!this.life) this.respawns.push(ZOMBIE.respawnTime); else if (z.chunk !== undefined) this.life.slain.push([z.chunk, this.time]); // на великій мапі вертаються на свою ділянку
    if (KINDS[z.kind].burst) burst(this, z); this.emit({ type: 'zdeath', id: z.id, kind: z.kind, head, x: z.x, y: z.y, z: z.z });
  }

  noise(x, z, r, who = null) { if (riftsNear(this, x, z, 7).some((a) => a.kind === 'hush' && Math.hypot(a.x - x, a.z - z) < a.r)) r *= 0.08; makeNoise(this, x, z, r, who); } // німе коло ковтає звук

  // ---------- лут і зомбі ----------
  placeLoot(it, x, y, z, spot = -1) {
    if (spot < 0) {
      let g = this.map.terrain.floor(x, z, y);
      for (const c of this.map.col.near(x, z, 0.1)) if (!c.cyl && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && c.maxY <= y + 0.05) g = Math.max(g, c.maxY);
      y = g;
    }
    const l = { it, id: it.uid, x, y, z, rot: this.rng.range(0, 6.28), spot };
    this.loot.set(l.id, l);
    return l;
  }

  spawnLootAt(i) { const s = this.map.lootSpots[i], l = rollLoot(s.table, this.rng), it = stuff(this, this.make(l.item, l.count, l), s.table); this.placeLoot(it, s.x, this.holds(s) ? s.y : this.map.terrain.height(s.x, s.z) + 0.1, s.z, i); }
  /** Чи ще ціле те, на чому лежав лут (полиця, стіл, ящик). */
  holds(s) { return !this.broken.size || s.y - this.map.terrain.height(s.x, s.z) < 0.3 || this.map.col.near(s.x, s.z, 0.1).some((c) => !c.cyl && c.maxY < s.y + 0.02 && c.maxY > s.y - 0.25); }

  farFromPlayers(x, z, d) { for (const p of this.players.values()) if (Math.hypot(p.x - x, p.z - z) < d) return false; return true; }

  spawnZombie(pack = null) {
    for (let i = 0; i < 40; i++) {
      const inTown = this.rng.chance(0.75);
      const p = this.rng.pick(this.map.places.filter((q) => q.kind !== 'cabin'));
      const a = this.rng.range(0, 6.28), r = this.rng.range(4, p.r + 10);
      const x = pack ? pack.x + this.rng.range(-7, 7) : inTown ? p.x + Math.cos(a) * r : this.rng.range(-380, 380), z = pack ? pack.z + this.rng.range(-7, 7) : inTown ? p.z + Math.sin(a) * r : this.rng.range(-380, 380);
      if (this.map.terrain.height(x, z) < 1.5 || havenAt(this.map, x, z, 12) || !this.farFromPlayers(x, z, 85) || this.map.col.near(x, z, 0.8).some((c) => c.cyl
        ? Math.hypot(c.x - x, c.z - z) < c.r + 0.5
        : x > c.minX - 0.5 && x < c.maxX + 0.5 && z > c.minZ - 0.5 && z < c.maxZ + 0.5)) continue;
      const at = this.map.places.find((q) => Math.hypot(q.x - x, q.z - z) < q.r + 25); this.zombies.push(rollZombie(this, x, z, at?.kind ?? null));
      return true;
    }
    return false;
  }

  step(dt = TICK) {
    this.time += dt / hourLength(this.hour);
    this.life?.step(dt);
    for (const v of this.vehicles) if (v.driver !== null && this.players.get(v.driver)?.queue) continue; else if (!this.life || v.driver !== null || !this.farFromPlayers(v.x, v.z, 300)) this.drive(v, dt);
    carryCargo(this);
    for (const p of this.players.values()) this.stepPlayer(p, dt);
    stepWeather(this, dt); stepStorm(this, dt); stepHappen(this, dt); stepWar(this, dt); stepPoints(this, dt, (t, x, z) => news(this, t, x, z)); stepLabs(this, dt); stepBodies(this, dt); stepBase(this, dt, dt / hourLength(this.hour)); stepCars(this, dt); stepTow(this, dt); stepWires(this, dt); stepRides(this); stepHelis(this, dt); stepRail(this, dt); stepAboard(this); stepYards(this, dt); stepTraps(this, dt); stepClouds(this, dt); this.stepThings(dt); stepGadgets(this, dt); stepFolk(this, dt); stepPost(this, dt); stepWalks(this.map, this.ticks); stepBreach(this, dt);
    for (const z of this.zombies) stepZombie(this, z, dt);
    const live = this.zombies.filter((z) => z.state !== 'dead');
    separateZombies(live);
    for (const v of this.vehicles) for (const z of [...live, ...this.animals]) if (Math.abs(z.x - v.x) < 5 && Math.abs(z.z - v.z) < 5) pushFromCar(v, z, ZOMBIE.radius);
    for (const r of this.rides) if (hasHold(r) && r.down) for (const z of [...live, ...this.animals]) if (Math.abs(z.x - r.x) < 12 && Math.abs(z.z - r.z) < 12) keepOff(r, z, ZOMBIE.radius);
    for (const p of this.players.values()) if (p.alive && p.vehicle === null) for (const z of live) {
      if (Math.abs(p.y - z.y) > 1.6) continue;
      const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 0.75) { z.x = p.x + dx / d * 0.75; z.z = p.z + dz / d * 0.75; }
    }
    if (this.homes.length) stepGuard(this, dt);
    this.zombies = this.zombies.filter((z) => (z.body ? !gone(this, z) : z.state !== 'dead' || z.deadFor < ZOMBIE.corpseTime));
    for (let i = this.respawns.length - 1; i >= 0; i--) if ((this.respawns[i] -= dt) < 0 && this.spawnZombie()) this.respawns.splice(i, 1);
    if (!this.life && (this.lootTimer -= dt) < 0) {
      this.lootTimer = LOOT.respawnEvery;
      const taken = new Set([...this.loot.values()].map((l) => l.spot)), i = this.rng.int(0, this.map.lootSpots.length - 1), s = this.map.lootSpots[i];
      if (!taken.has(i) && taken.size < this.map.lootSpots.length * 0.65 && this.farFromPlayers(s.x, s.z, LOOT.safeDistance)) this.spawnLootAt(i);
    }
  }

  // ---------- збереження ----------
  save() {
    const players = [...this.players.values()].concat([...this.away.values()]).map(({ input, action, mantle, queue, turns, mute, ack, asleep, ...p }) => p);
    const zone = this.life?.save();
    const bodies = keepBodies(this), boxes = [...this.boxes.values()].filter((b) => b.mine || this.time - b.t < LOOT.boxHours);
    return { v: 11, dug: 6, hills: 2, doors: [...this.doors], mended: [...this.mended], bodies, trade: [...this.trade], boxes, picked: [...this.picked].filter(([id]) => this.pickedOf(id)), fleet: 6, rare: this.rare, storm: this.storm, breach: this.breach ?? null, happen: this.happen, war: warSave(this), points: this.points, pointsN: this.pointsN, labs: this.labs ?? {}, homes: this.homes, forts: this.forts, wires: this.wires, taken: [...this.riftTaken], zone, slain: this.respawns, culled: this.animalRespawns, broken: [...this.broken], weather: this.weather, yearAt: this.yearAt ?? 0, rides: this.rides, pads: this.pads, yards: this.yards, trains: this.trains.map(({ live, crew, ...t }) => t), fires: this.fires, beds: this.beds, seed: this.map.cfg.seed, time: this.time, nextId: this.nextId, players, loot: [...this.loot.values()].filter((l) => !zone || this.life.keeps(l)), vehicles: this.vehicles.map((v) => ({ ...v, driver: null, riders: undefined, coast: 0, speed: 0, vx: 0, vy: 0, vz: 0, w: 0, pv: 0, rv: 0, settled: false })) };
  }

  /** Збереження до магазинів і хвороб: кожна зброя дістає свій магазин, стара «хвороба» стає отруєнням. */
  upgrade(data) {
    if (data.v < 11) this.renameScan(data); if (data.v < 10) this.renameWear(data); if (data.v < 9) this.rearm(data);
    this.nextId = Math.max(data.nextId, this.nextId);
    const old = data.v < 6, fix = (it) => { if (!it) return; legacyRod(this, it); if (ITEMS[it.item].cap) it.ammo ??= 0; if (old && fed(it.item)) { it.att ??= {}; const m = it.att.mag; if (!m || !fitsAtt(it, 'mag', m)) it.att.mag = this.make(magFor(it.item)); it.att.mag.ammo ??= 0; it.ammo = Math.min(it.ammo ?? 0, weaponStats(it).mag); } const d = ITEMS[it.item]; if (d.kind === 'weapon' || d.hp) it.cond ??= 100; if (Array.isArray(d.att)) it.att ??= {}; if (d.cargo) it.cargo ??= []; if (it.item === 'radio') tune(it); for (const c of [...it.cargo ?? [], ...Object.values(it.att ?? {})]) fix(c); };
    for (const p of data.players) { for (const g of Object.values(p.gear)) fix(g); if (p.sick > 0) p.ills = { poison: p.sick * 0.6 }; delete p.sick; }
    if (data.v < 8) for (const p of data.players) this.rehang(p);
    if (data.v < 10) this.reslot(data);
    for (const f of data.fires) { f.uid ??= f.id; f.fire = true; f.att ??= {}; this.modernFire(f); }
    for (const l of data.loot) fix(l.it); for (const v of data.vehicles) for (const c of v.cargo ?? []) fix(c); data.nextId = this.nextId;
  }
  /** Збереження до нового складу зброї: прибраних речей більше немає, замість них найближчі; модулі, яким бракує гнізда, лягають у сумку або поруч. */
  rearm(data) {
    const own = (o, out) => {
      if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { for (const q of o) own(q, out); return; }
      for (const k of ['item', 'gun']) if (typeof o[k] === 'string' && k !== 'uid' && GONE[o[k]]) { if (k === 'item' && ITEMS[GONE[o.item]].kind === 'weapon') { o.mode = 0; o.jam = false; delete o.shell; } o[k] = GONE[o[k]]; }
      for (const q of Object.values(o)) if (q && typeof q === 'object') own(q, out);
      const d = typeof o.item === 'string' && ITEMS[o.item]; if (!d) return; if (d.cap) o.ammo = Math.min(o.ammo ?? 0, d.cap);
      if (d.kind === 'weapon' && !d.melee) {
        for (const [s, a] of Object.entries(o.att ??= {})) if (a && !fitsAtt(o, s, a)) { delete o.att[s]; if (s !== 'mag') out.push(a); }
        if (fed(o.item) && !o.att.mag) { o.att.mag = this.make(magFor(o.item)); o.att.mag.ammo = 0; } o.ammo = Math.min(o.ammo ?? 0, weaponStats(o).mag);
      }
      if (Array.isArray(o.cargo) && d.cargo) this.repack(o, out);
    };
    this.sweep(data, own);
  }
  /** Проходить усе збереження: own(річ, out) лагодить, а що не вмістилося, лягає в те саме авто, скриню, біля гравця чи поруч на землю. */
  sweep(data, own) {
    for (const p of data.players) own(p, p.spill ??= []); for (const v of [...data.vehicles, ...data.bodies ?? [], ...data.boxes ?? []]) { const out = []; own(v, out); if (v.cargo) { this.repack(v, out); this.fitIn(v, out); } }
    for (const [k, q] of Object.entries(data)) if (!['players', 'vehicles', 'bodies', 'boxes', 'loot'].includes(k)) own(q, []); for (const l of [...data.loot]) { const out = []; own(l, out); for (const it of out) data.loot.push({ it, id: it.uid, x: l.x, y: l.y, z: l.z, rot: 0, spot: -1 }); }
  }
  /** Збереження до сканерів Сердець: замість прибраних детекторів артефактів лежать сканери того самого розміру. */
  renameScan(o) { if (!o || typeof o !== 'object') return; if (!Array.isArray(o) && typeof o.item === 'string' && GONE_SCAN[o.item]) o.item = GONE_SCAN[o.item]; for (const q of Object.values(o)) if (q && typeof q === 'object') this.renameScan(q); }
  /** Одяг і модулі, яких більше немає, стають найближчою заміною. */
  renameWear(o) { if (!o || typeof o !== 'object') return; if (!Array.isArray(o) && typeof o.item === 'string' && GONE_WEAR[o.item]) o.item = GONE_WEAR[o.item]; for (const q of Object.values(o)) if (q && typeof q === 'object') this.renameWear(q); }
  /** Збереження до класів одягу: модулі без гнізда переходять на іншу вдягнену річ або в сумку, вміст прибраних кишень теж, светр із сорочки стає кофтою. */
  reslot(data) {
    const own = (o, out) => {
      if (!o || typeof o !== 'object') return; for (const q of Object.values(o)) if (q && typeof q === 'object') own(q, out);
      const d = typeof o.item === 'string' && ITEMS[o.item]; if (!d || !['wear', 'module'].includes(d.kind)) return;
      const off = []; for (const [s, a] of Object.entries(o.att ?? {})) if (a && !fitsAtt(o, s, a)) { delete o.att[s]; off.push(a); } for (const a of off) { const s = freeSlot(o, a); if (s) o.att[s] = a; else out.push(a); }
      if (!o.cargo) return; if (d.cargo || d.cells) this.repack(o, out); else { out.push(...o.cargo.filter(Boolean)); delete o.cargo; }
    };
    this.sweep(data, own);
    for (const p of data.players) {
      const G = p.gear, l = p.spill ?? []; p.spill = [];
      for (const [s, g] of Object.entries(G)) { const at = g && !['carry', 'holster', 'melee'].includes(s) && ITEMS[g.item].kind === 'wear' && ITEMS[g.item].slots; if (!at || at.includes(s)) continue; G[s] = null; if (at[0] in G && !G[at[0]]) G[at[0]] = g; else l.push(g); }
      const worn = Object.entries(G).filter(([s, g]) => g && s !== 'carry' && ITEMS[g.item].kind === 'wear').map(([, g]) => g), rest = [];
      for (const it of l) { const g = ITEMS[it.item].kind === 'module' && worn.find((q) => freeSlot(q, it)); if (g) (g.att ??= {})[freeSlot(g, it)] = it; else rest.push(it); }
      this.rehang(p); this.tuck(p, rest);
    }
  }
  /** Речі, що втратили місце: у сумку, а як не влізло, падають поруч. */
  tuck(p, out) { for (const it of out) { const c = containersOf(p).map((o) => [o, !loaded(it) && findSpace(o, it)]).find(([, s]) => s); if (c) putInCargo(c[0], it, c[1].x, c[1].y, c[1].r); else (p.spill ??= []).push(it); } }
  /** Речі, що змінили розмір, перекладає; що не влізло, віддає в out. */
  repack(o, out) { const l = o.cargo.filter(Boolean); o.cargo = []; const late = []; for (const it of l) if (canPlace(o, it, it.cx, it.cy, it.cr)) o.cargo.push(it); else late.push(it); this.fitIn(o, late); out.push(...late); }
  fitIn(o, l) { for (const it of l.splice(0)) { const s = !loaded(it) && findSpace(o, it); if (s) putInCargo(o, it, s.x, s.y, s.r); else l.push(it); } }
  /**
   * Збереження до кишень і кобур. Футболка переходить під низ, пістолет і ніж дістають кобуру й піхви, підсумок стає з комірками на стільки
   * магазинів, скільки в ньому було. Що більше не вміщається, шукає собі місце, а як його нема, падає поруч: `lost`.
   */
  rehang(p) {
    const G = p.gear, out = [], late = (it) => out.push(it), fits = (g, base, it) => { const s = freeSlot(g, it); if (s?.replace(/\d$/, '') === base) g.att[s] = it; return g.att[s] === it; };
    if (G.body && ITEMS[G.body.item].slots[0] === 'under') { G.under = G.body; G.body = null; }
    const worn = () => Object.entries(G).filter(([s, g]) => g && s !== 'carry' && ITEMS[g.item].kind === 'wear').map(([, g]) => g);
    for (const g of worn()) for (const [s, a] of Object.entries(g.att ?? {})) if (a && ITEMS[a.item].kind === 'weapon') { const slot = s === 'side' ? 'holster' : 'melee'; g.att[s] = this.make(s === 'side' ? 'gunholster' : 'knifesheath'); if (G[slot]) late(a); else G[slot] = a; }
    for (const [slot, base] of [['holster', 'side'], ['melee', 'sheath']]) { const it = G[slot]; if (!it || wearable(p, slot, it)) continue;
      const m = this.make(slot === 'holster' ? 'gunholster' : ITEMS[it.item].grip === 'knife' ? 'knifesheath' : 'toolloop'); if (worn().some((g) => (g.att ??= {}, fits(g, base, m)))) continue;
      if (!G.waist || G.waist.item === 'ropebelt') { if (G.waist) G.waist.item = 'tacbelt'; else G.waist = this.make('tacbelt'); if (fits(G.waist, base, m)) continue; } G[slot] = null; late(it); }
    for (const c of worn().flatMap((g) => [g, ...Object.values(g.att ?? {}).filter((a) => a?.cargo)])) {
      if (c.item === 'magpouch' && c.cargo.length > 1) c.item = c.cargo.length > 2 ? 'magpouch3' : 'magpouch2'; if (!c.cargo?.length || !(ITEMS[c.item].cells || pocketsOf(c))) continue;
      const l = c.cargo; c.cargo = []; for (const it of l) if (canPlace(c, it, it.cx, it.cy, it.cr)) c.cargo.push(it); else { const s = findSpace(c, it); if (s) putInCargo(c, it, s.x, s.y, s.r); else late(it); }
    }
    this.tuck(p, out);
  }
  /** Вогнище до появи рівнів: добудоване стає рівнем або модулем, посуд переїжджає на свої нові місця. */
  modernFire(f) {
    if (f.level) return; const up = f.up ?? {}, A = f.att, { pot, pot2 } = A; f.level = up.stove ? 3 : up.ring ? 2 : 1; delete f.up;
    if (up.spit) A.fover = this.make(pot && !up.stove && !['spit1', 'spit2', 'spit3'].some((s) => A[s]) ? 'tripod' : 'spit'); if (up.roof) A.froof = this.make('canopy'); if (up.log) A.fside1 = this.make('logseat');
    if (up.stove) { delete A.pot; A.pot2 = pot ?? null; A.pot3 = pot2 ?? null; }
  }
  load(data) {
    if (data?.v === 3) data = { ...data, v: 4, broken: [] }; // збереження до фізики руйнувань
    if (![4, 5, 6, 7, 8, 9, 10, 11].includes(data?.v) || data.seed !== this.map.cfg.seed) return false;
    data = lift(this, data); this.breach = data.breach ?? null; this.map.pocket = this.breach?.n ?? 0; this.beds = data.beds ?? []; this.upgrade(data); this.picked = new Map(data.picked ?? []); this.boxes = new Map((data.boxes ?? []).map((b) => [b.box, b]));
    for (const v of data.vehicles) v.wear ??= freshWear();
    this.labs = data.labs ?? {}; const moved = !data.labs ? ['lab', 'sarcophagus', 'gallery', 'reactor', ...DUG] : (data.dug ?? 0) < 1 ? DUG : []; if (this.life && (data.dug ?? 0) < 6) { const cells = new Set((data.dug ?? 0) >= 2 ? [] : this.map.plan.structs.filter((s) => moved.includes(s.type)).map((s) => this.map.index(s.x, s.z))); for (const c of (data.dug ?? 0) < 2 ? ringCells(this.map) : []) cells.add(c); if ((data.dug ?? 0) < 4) for (const c of baseCells(this.map)) cells.add(c); for (const c of fortCells(this.map)) cells.add(c); /* бази фракцій */ const old = (id) => !cells.has(Math.floor(id / 16384)); data = { ...data, broken: data.broken.filter(old), doors: data.doors?.filter(([id]) => old(id)), mended: data.mended?.filter(([id]) => old(id)), zone: { ...data.zone, taken: data.zone.taken.filter(([id]) => old(id)) } }; this.picked = new Map([...this.picked].filter(([id]) => typeof id !== 'number' || old(id))); for (const id of this.boxes.keys()) if (!old(id)) this.boxes.delete(id); } /* там, де тепер лабораторії, номери речей зсунулися */ if (this.life) { this.life.load(data.zone); this.rare = data.rare ?? rareFor(this, data.vehicles, this.life.seen); } const park = this.life && (data.dug ?? 0) < 4;
    for (const id of data.broken) { const o = this.map.breakables[id]; if (!o) { if (this.life) this.broken.add(id); continue; } this.broken.add(id); for (const c of o.cols) c.gone = true; } this.doors = new Map(data.doors ?? []); settleDoors(this); this.mended = new Map(data.mended ?? []); settleMends(this);
    this.trade = new Map(data.trade ?? []); this.time = data.time; this.weather = data.weather; this.yearAt = data.yearAt ?? -(data.time - data.time % 24); this.fires = data.fires; if (data.storm) this.storm = data.storm; if (data.happen) { this.happen = data.happen; wakeHappen(this); } warLoad(this, data.war); this.points = data.points ?? []; this.pointsN = data.pointsN ?? this.storm.n; settlePoints(this); this.homes = data.homes ?? []; this.forts = data.forts ?? []; this.wires = data.wires ?? null; wakeBase(this); this.riftTaken = new Set(data.taken ?? []);
    this.loot = new Map(data.loot.map((l) => [l.id, l]));
    this.nextId = Math.max(data.nextId, this.nextId);
    if (!this.wires) wireUp(this);
    if (park) { // на КПП і бази приїхали замкнені авто служби, покинуті каркаси звідти прибрано; dug: 4: справжні бронетранспортери замість нерухомих макетів
      if ((data.dug ?? 0) < 3) data.vehicles = data.vehicles.filter((v) => v.alarm || v.cargo?.length || ![[-1034, 11736], [-1066, 11744], [-762, 12779], [-850, 12796], [-1632, 12779.5], [-1752, 12794]].some(([x, z]) => Math.hypot(v.x - x, v.z - z) < 3));
      for (const c of this.map.plan.cars) if (c.own && ((data.dug ?? 0) < 3 || VEHICLES[c.type].post) && this.life.seen.has(this.map.index(c.x, c.z)) && !data.vehicles.some((v) => Math.hypot(v.x - c.x, v.z - c.z) < 4)) data.vehicles.push(makeCar(this, c, true));
    }
    for (const p of data.players) {
      const q = this.addPlayer(p.id, p); if (!lamps(this, q).length && !q.lampGiven) { q.lampGiven = true; this.stow(q, this.make('penlight')); } this.vehicles = data.vehicles; const car = p.vehicle !== null && this.vehicles.find((v) => v.uid === p.vehicle);
      for (const it of q.spill ?? []) this.lost = [...this.lost ?? [], [it, q]]; delete q.spill; q.board = null; if (car && p.room && roomOf(car)) { q.vehicle = car.uid; q.seat = p.seat; placeInside(q, car); } else { delete q.room; if (car) { q.vehicle = car.uid; q.seat = p.seat ?? 'seat'; this.leaveCar(q); } }
      if (data.v < 6) for (const i of ['map', 'compass']) { const it = this.make(i); if (!this.stow(q, it, false)) this.lost = [...this.lost ?? [], [it, q]]; } // раніше мапа й компас були завжди
    }
    for (const v of this.vehicles) if (VEHICLES[v.type].electric) for (const s of ['carb', 'gen', 'rad', 'plug']) delete v.att[s]; // колись «Тихоня» була гібридом
    for (const v of this.vehicles) for (const s of slotsOf(v.type)) if (v.att[s] === undefined) v.att[s] = /^spare\d/.test(s) || (v.raw && isChair(s)) ? null : this.make(partFor(s)); for (const v of this.vehicles) for (const s of racksOf(v.type)) v.att[s] ??= null; for (const v of this.vehicles) evict(this, v, slotsOf(v.type)); // раніше двері, капот і двигун не були окремими речами
    if (!this.life && (data.fleet ?? 0) < 6) for (const s of this.map.carSpots) if ((s.late === 6 || (s.late === 4 && (data.fleet ?? 0) < 5) || (s.late === 3 && (data.fleet ?? 0) < 4) || (s.late && (data.fleet ?? 0) < 3 && (!data.fleet || s.late === 2))) && !this.vehicles.some((v) => Math.hypot(v.x - s.x, v.z - s.z) < 7) && this.farFromPlayers(s.x, s.z, 7)) this.vehicles.push(makeCar(this, s, s.ready)); // збереження до появи нових авто
    this.yards = data.yards ?? {}; this.trains = (data.trains ?? []).map((t) => ({ ...t, live: false, crew: {} })); this.rides = (data.rides ?? []).filter((r) => RIDES[r.kind] && !RIDES[r.kind].rail); /* чит колись клав дрезину просто на землю, і гра зависала */ for (const q of [...this.players.values(), ...this.away.values()]) if (q.ride && !(this.players.has(q.id) && keepAloft(this, q))) dismount(this, q); for (const r of this.rides) r.crew = {}; for (const q of this.players.values()) if (q.ride) this.rides.find((r) => r.uid === q.ride.uid).crew[q.ride.seat] = q.id; this.pads = data.pads ?? {};
    if (this.life && (data.dug ?? 0) < 6) clearForts(this);
    for (const [it, q] of this.lost ?? []) this.dropNear(q, it); delete this.lost;
    if (!this.life) { this.respawns = data.slain ?? []; this.animalRespawns = data.culled ?? []; this.zombies.splice(0, this.respawns.length); for (const q of this.animalRespawns) { const i = this.animals.findIndex((a) => a.type === q.type); if (i >= 0) this.animals.splice(i, 1); } } // вбиті лишаються вбитими, поки не мине час
    this.zombies = this.zombies.filter((z) => this.farFromPlayers(z.x, z.z, 30)); this.animals = this.animals.filter((z) => this.farFromPlayers(z.x, z.z, 30)); this.zombies.push(...(data.bodies ?? []));
    return true;
  }
}
