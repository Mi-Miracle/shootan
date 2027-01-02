import { atLatch } from '../sim/windows.js';
import { mendable, mendWord, stripAt, stripWord } from '../sim/refurbish.js';
import { roomOf, roomWord, seated } from '../sim/camper.js';
import { boarding, settle } from './boarding.js';
import { surfaceAt } from '../sim/water.js';
import { applianceWord, eyeOf, hobWord } from '../sim/household.js';
import { REST } from '../sim/homeware.js';
import { homeState, lit } from '../sim/base.js';
import { plotAction } from '../sim/garden.js';
import { yardAction } from '../sim/yards.js';
import { isFruit } from '../sim/wild.js';
import * as THREE from 'three';
import { loadPeople } from './people.js';
import { loadGhouls } from './ghouls.js';
import { loadGuns } from './gunkit.js';
import { loadHerd } from './herd.js';
import { loadWalls } from './textures.js';
import { ITEMS } from '../sim/items.js';
import { muffOf, wornStats } from '../sim/wear.js';
import { hasItem } from '../sim/inventory.js';
import { BLAST, FORAGE, PLAYER, RIFT } from '../sim/config.js';
import { bowReach } from '../sim/stance.js';
import { generateZone } from '../sim/zone.js';
import { buildingAt } from '../sim/senses.js';
import { lerp } from '../sim/rng.js';
import { BUSES, Sound } from './audio.js';
import { LocalConnection } from './connection.js';
import { SLOTS, about, free, list as slotList, marksKey, wipe } from './saves.js';
import { SEASONS } from '../sim/season.js';
import { lod, setLevel, steady } from './lod.js';
import { RideView } from './rides3d.js';
import { BoomView, LampView } from './perimeter3d.js';
import { TrainView } from './railway3d.js';
import { trapWord } from '../sim/traps.js';
import { findLedge } from '../sim/climb.js';
import { PLACES, RIDES, gripping, rideWord } from '../sim/rides.js';
import { STAND, heliWord, mounted, swivel } from '../sim/heli.js';
import { ARM, TURRET } from '../sim/apcdata.js';
import { atPost, turretOut } from '../sim/apc.js';
import { towWord } from '../sim/tow.js';
import { dryWord, wireWord } from '../sim/wires.js';
import { WireView, leftOf } from './wires3d.js';
import { TowView } from './tow3d.js';
import { MateView } from './mates3d.js';
import { join as joinServer, lobbyState, myName, serverAt, serverHere, setServer } from './net.js';
import { friendsUI, invites, rulesOf } from './friends-ui.js';
import { otherMedia } from './media.js';
import { Debris } from './debris.js';
import { Effects } from './effects.js';
import { Mirrors } from './mirrors.js';
import { Post } from './post.js';
import { WORLD_TONE } from './grade.js';
import { meterOf } from '../sim/radiation.js';
import { Hud } from './hud.js';
import { drawScan } from './scanner.js';
import { Input } from './input.js';
import { Icons, groundMesh, itemKey, makeEnv } from './items3d.js';
import { DRIVE, VEHICLES, carTrouble, rubOf, surface as grip } from '../sim/vehicles.js';
import { buildZone } from './zonescene.js';
import { Sky } from './sky.js';
import { STASHES } from '../sim/stash.js';
import { TITLES } from '../sim/mates.js';
import { choreItem, choreOf, gestOf } from './chores.js';
import { ViewModel } from './viewmodel.js';
import { CarView } from './vehicles3d.js';
import { AnimalView } from './animals3d.js';
import { World3D } from './world3d.js';
import { Rifts3D } from './rifts3d.js';
import { BreachView } from './breach3d.js';
import { rootbeat } from './root3d.js';
import { propMats } from './props3d.js';
import { propGeo } from './scenery.js';
import { airIn, inPocket, kindAt } from '../sim/breachdata.js';
import { EPOCHS } from '../sim/rootdata.js';
import { BaseView } from './base3d.js';
import { HappenView } from './happen3d.js';
import { PointView } from './points3d.js';
import { RocketView } from './rockets3d.js';
import { landing, rocketeer } from '../sim/rockets.js';
import { LabView } from './labs3d.js';
import { WaterView } from './underwater.js';
import { SeasonView } from './season.js';
import { BoltView, Tracks } from './tracks3d.js';
import { gunner } from '../sim/gunport.js';
import { MOTORS } from './motors.js';
import { Flight, flightKey } from './flight.js';
import { Rotors } from './rotor.js';
import { Press } from './press.js';
import { Pits } from './clods3d.js';
import { Spew } from './spew.js';
import { airAt } from '../sim/season.js';
import { labAt, isLabDoor, powered } from '../sim/labs.js';
import { TAPS, boxTitle } from '../sim/boxes.js';
import { SPECIES } from '../sim/animals.js';
import { KINDS, jobName } from '../sim/zombies.js';
import { has } from '../sim/survival.js';
import { combos } from '../sim/combine.js';
import { ZombieView } from './zombies3d.js';
import { FolkView } from './folk3d.js';
import { deckOf, radioRange, srcOf } from '../sim/cabin.js';
import { live as juiced } from '../sim/vehicles.js';
import { TRIMS } from './cabin3d.js';
import { CarRadio } from './carradio.js';
import { Film, Tube, TubePage, hasPage, whoseTube } from './tube.js';
import { Voice } from './voice.js';
import { ACTIONS, Bindings, KEYS, nameOf } from './bindings.js';
import { Governor, SHADOWS, restore } from './settings.js';
import { settingsUI } from './settings-ui.js';
import { portPlan } from '../sim/fluids.js';
import { mhz } from '../sim/radio.js';
import { HOWLERS } from '../sim/geography.js';
import { fobCars, fobFor, ownCar, barred } from '../sim/carlock.js';
import { aimPart, partWord, wheelWord } from '../sim/mechanic.js';
import { gunWord } from '../sim/gunrack.js';
import { agape, doorOpen, seatBy, seatOf, sitter, spotOf } from '../sim/seats.js';
import { deckOf as underfoot } from '../sim/aboard.js';
import { kin } from '../sim/guard.js';
import { myRadio } from './radio-ui.js';
import { SIDES } from '../sim/people.js';
import { TRADERS, vendorNear } from '../sim/trade.js';

const canvas = document.querySelector('#view'), ui = document.querySelector('#ui');
const load = document.createElement('div'); load.className = 'load'; ui.append(load);

const dpr = () => devicePixelRatio || 1; let saved = null; try { saved = JSON.parse(localStorage.getItem('shutan-opts')); } catch { /* типові */ }
const opts = restore(saved, dpr()), governor = new Governor();
const binds = new Bindings(opts.keys);

await Promise.all([loadPeople(), loadHerd(), loadGhouls(), loadGuns(), loadWalls()]); load.textContent = 'Створюю Зону…'; await new Promise((r) => setTimeout(r, 40));
const map = generateZone();
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, /* крізь виріз видно сторінку в магнітолі: post.hole */ antialias: opts.aa > 0, powerPreference: 'high-performance' });
renderer.toneMapping = WORLD_TONE; renderer.toneMappingExposure = 0.95; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, 0.08, 7000); camera.rotation.order = 'YXZ'; scene.add(camera);
const env = makeEnv(renderer); scene.environment = env;
let reelIn = 0;
const mirrors = new Mirrors(renderer, scene);
const sky = new Sky(scene), scenery = buildZone(map, scene, renderer, sky), zombies = new ZombieView(scene), cars = new CarView(scene), rides = new RideView(scene, map), trains = new TrainView(scene, map), booms = new BoomView(scene, map), veins = new PointView(scene, map), tows = new TowView(scene, map), wires = new WireView(scene, map), fx = new Effects(scene, map), darts = new RocketView(scene, map, fx), debris = new Debris(scene, map, fx), post = new Post(renderer), animals = new AnimalView(scene), extra = new World3D(scene, map), rifts = new Rifts3D(scene, map), breaches = new BreachView(scene, map, propMats, propGeo), events = new HappenView(scene), base = new BaseView(scene), mates = new MateView(scene), folk = new FolkView(scene, map), vm = new ViewModel(env), sound = new Sound(), radio = new CarRadio(sound), voice = new Voice(sound, (t) => hud.say(t));
const labs = new LabView(scene), lamps = new LampView(scene, map, labs.lights), seasons = new SeasonView(map), tracks = new Tracks(scene, map), press = new Press(), bolts = new BoltView(scene), pits = new Pits(scene, map), spew = new Spew(scene, map, fx);
const amp = new THREE.AmbientLight('#dfe8d8', 0); scene.add(amp); let seeing = 0; const NV = [[0.95, 0], [1.9, 0.6], [2.6, 0.95], [3, 1.35], [0.8, 0.5]], BEAM_AT = { gun: [0.12, -0.12, -0.3], head: [0.02, 0.12, 0], hand: [0.2, -0.22, -0.2], pocket: [-0.18, -0.25, 0] }; // підсилювач світла приладу нічного бачення
const torch = new THREE.SpotLight('#fff0d0', 0, 60, 0.56, 0.7, 0.75); torch.position.set(0.15, -0.15, 0); torch.target.position.set(0, -0.05, -5); camera.add(torch, torch.target);

let conn = new LocalConnection(map); const layer = document.createElement('div'); ui.append(layer);
let mode = 'menu', open = null; // open: inv | notes | radio | map | trade | cheat | lock | fob
const hud = new Hud(layer, new Icons(), map, { binds, do: (a) => { conn.act(a); if (a.type === 'cheat' && ['spot', 'rift'].includes(a.do)) face(); }, open: (o) => setOpen(o), respawn: (home) => { sound.calm(); conn.act({ type: 'respawn', home: !!home }); face(); setOpen(null); hud.hint(); } });
const deeps = new WaterView(scene, scenery.time ?? { value: 0 }, hud); // вода під землею й погляд з-під води
const QUIET = Object.fromEntries(['frost', 'static', 'hush', 'lift', 'burn', 'press', 'acid', 'echo'].map((k) => [k, 0])), BEEPS = { cricket: 1450, vane: 1900, helm: 2350 }; // тиша зсувів; висота писку сканерів
const HOLD = 0.35; const RAILFX = { exhaust: (p, v, burn) => fx.smoke(p.x, p.y, p.z, burn ? (Math.random() < 0.3 ? '#ff7a2a' : '#2b2826') : '#4b4844', burn ? 0.9 : 0.35, burn ? 2.6 : 1.8, burn ? 1.6 : 1.1, burn ? 0.6 : v ? 0.34 : 0.2) }; let grab = null; // E на речі чи тілі: коротко або з затримкою { kind, ref, t }
let tip = 0, nose = 0, rideYaw = null, rideSeat = null, deckYaw = null, spot1 = null, pedalling = 0, third = false, lastCar = null, carYaw = null, idleLook = 0;
/** Тіло в кріслі: на гальмах голову хилить уперед, у повороті назовні, на вибоїнах підкидає. x, z: зсув очей у салоні, м; roll: нахил. */
/* lag: голова має вагу, тож кузов повертається трохи раніше за погляд */ const sway = { lag: 0, d: 0, x: 0, z: 0, y: 0, v: 0, a: 0, l: 0, susp: null, uid: null };
function lurch(car, dt) {
  if (sway.uid !== car.uid) Object.assign(sway, { uid: car.uid, x: 0, z: 0, y: 0, v: car.speed, a: 0, l: 0, susp: [...car.susp] }); if (dt <= 0) return sway; const k = 1 - Math.exp(-dt * 6), a = Math.max(-14, Math.min(14, (car.speed - sway.v) / dt)); sway.v = car.speed;
  sway.a += (a - sway.a) * k; sway.l += (Math.max(-12, Math.min(12, -(car.ay ?? 0))) - sway.l) * k; let hit = 0; car.susp.forEach((q, i) => { hit = Math.max(hit, (q - sway.susp[i]) / Math.max(dt, 0.012)); sway.susp[i] = q; });
  sway.z = sway.a * 0.0058 * opts.shake; sway.x = sway.l * 0.0075 * opts.shake; sway.y += (-Math.min(0.03, Math.max(0, hit - 0.35) * 0.02) * opts.shake - sway.y) * (1 - Math.exp(-dt * 16)); if (hit > 0.75 && (sway.quiet = (sway.quiet ?? 0) - dt) < 0 && Math.abs(car.speed) > 2) { sway.quiet = 0.16; sound.thud(Math.min(1, (hit - 0.6) / 2)); } else sway.quiet = (sway.quiet ?? 0) - dt;
  // Дрож дороги: асфальт ледь чути, ґрунтівка й поле трясуть, у простих авто сильніше; колеса, що гребуть землю, теж трусять кузов
  const S = grip(conn.world, car), D = DRIVE[car.type], run = Math.abs(car.speed); sway.d = (sway.d + run * dt) % 1e4; sway.jit = (Math.sin(sway.d * 2.9) + 0.6 * Math.sin(sway.d * 6.7 + 1)) * Math.min(1, run / 14) * (S.paved ? 0.0007 : S.road ? 0.0017 : 0.0024) * (0.45 + D.play * 1.5) * (D.ride?.eat ?? 1) * opts.shake + Math.sin(performance.now() * 0.075) * Math.max(car.spinout ?? 0, (car.skid ?? 0) * Math.min(1, run / 5)) * (S.paved ? 0.0007 : 0.0018) * opts.shake;
  return sway;
}
/** Колесо, що треться об землю, видно: на сухому асфальті дим гуми, на мокрому водяний пил, на землі курява або грудки багна летять туди, куди гребе колесо. */
function scrape(w, dt) {
  for (const v of w.vehicles) {
    if (!v.ws || Math.abs(v.x - camera.position.x) > 70 || Math.abs(v.z - camera.position.z) > 70) continue; if (Math.abs(v.vx) + Math.abs(v.vz) < 0.1 && !v.ws.some((q) => Math.abs(q) > 1)) continue;
    const rubs = rubOf(v), S = grip(w, v), D = VEHICLES[v.type], s = Math.sin(v.yaw), c = Math.cos(v.yaw), fwd = -(v.vx * s + v.vz * c);
    rubs.forEach((r, i) => {
      if (r < 0.4 || !v.att[`wheel${i + 1}`] || Math.random() > dt * Math.min(26, 5 + r * 5)) return; const x = (i % 2 ? 1 : -1) * D.track / 2, over = v.ws[i] - fwd, back = (i < 2 ? -1 : 1) * D.base / 2 + Math.sign(over) * D.wheelR * 0.8, X = v.x + x * c + back * s, Z = v.z - x * s + back * c, y = v.y + 0.12, k = Math.min(1, r / 6);
      if (S.paved) { if (S.film > 0.25) fx.smoke(X, y, Z, '#c3ccd1', 0.3 + k * 0.2, 0.7, 0.9, 0.25 + k * 0.15); else if (r > 1.6) fx.smoke(X, y, Z, '#c9c7c1', 0.3 + k * 0.35, 0.9 + k * 0.9, 0.5, 0.12 + k * 0.3); return; }
      if (S.film < 0.3) fx.smoke(X, y, Z, '#8f7d5e', 0.35 + k * 0.4, 1 + k * 0.9, 0.7, 0.2 + k * 0.28); if (Math.random() < (S.soft > 0.35 ? 0.8 : 0.3)) fx.matter({ x: X, y, z: Z, dx: s * Math.sign(over), dz: c * Math.sign(over), vx: v.vx * 0.6, vz: v.vz * 0.6 }, S.soft > 0.35 ? 'mud' : 'ground', 1 + Math.round(k * 2), 2 + k * 4);
    });
  }
}
const flight = new Flight(sound, fx, hud), rotors = new Rotors(sound);
const writing = () => !!document.activeElement?.matches?.('input[type=search], input[type=text], textarea');
const TALKS = { KeyY: 'near', Backquote: 'radio' }; // клавіші голосу
const input = new Input(canvas, {
  playing: () => mode === 'play', blur: () => voice.release(), up: (c) => { if (TALKS[c]) voice.key(TALKS[c], false); if (c === 'KeyE') useKey(false); if (c === 'KeyR') loadKey(false); if (c === 'KeyH' && seated(conn.me)) conn.act({ type: 'cabin', do: 'horn', n: 0 }); },
  style: (v) => { opts.shoulder = v; keep(); hud.say(v ? 'Від плеча' : 'Від бедра'); sound.click(0, 0.08); },
  alt: () => { const it = conn.me.gear.carry; if (mode !== 'play' || open || it?.item !== 'keyfob' || seated(conn.me)) return false; useFob(it.car); return true; },
  unlock: () => { if (mode === 'play' && !open && conn.me.alive) setMode('menu'); },
  wheel: (d) => { // лише зброя зі швидких комірок
    const me = conn.me, l = me.hotbar.map((u, i) => [u, i]).filter(([u]) => u && ITEMS[hasItem(me, u)?.item]?.kind === 'weapon'); if (!l.length || seated(me)) return;
    const k = l.findIndex(([u]) => u === me.held), n = l[k < 0 ? 0 : (k + d + l.length) % l.length]; if (n[0] !== me.held) conn.act({ type: 'hot', i: n[1] });
  },
  key: (c) => {
    if (mode !== 'play') return;
    if (c === 'Escape') { if (open === 'inv' && hud.inv.escape()) return; if (open) setOpen(null); else setMode('menu'); return; }
    if (!conn.me.alive) return;
    if (open === 'chat') { if (c === 'Enter' || c === 'NumpadEnter') { const s = hud.$('saytext').value.trim(); if (s) conn.chat(s); setOpen(null); } return; } if ((c === 'Enter' || c === 'NumpadEnter') && conn.online && !open) { setOpen('chat'); return; }
    if (TALKS[c] && !writing()) { if (conn.online) voice.key(TALKS[c], true, conn.me); else if (TALKS[c] === 'radio') hud.say('Говорити в рацію можна у спільній грі: «Грати з друзями» в меню'); return; }
    if (c === 'F1' && conn.online) { hud.say('На сервері чит-меню немає'); return; } if (c === 'F1') { setOpen(open === 'cheat' ? null : 'cheat'); return; } if (open === 'cheat') return; if (open === 'trade' && c === 'KeyE') { setOpen(null); return; } if (open === 'paint') { if (['KeyE', 'Tab'].includes(c)) setOpen(null); return; } if (open === 'lock' || open === 'fob') { if (open === 'lock' && hud.keys.key(c)) return; if (['KeyE', 'Tab'].includes(c)) setOpen(null); return; } // у чит-меню друкують назву речі
    if (c.startsWith('Alt') && (!open || open === 'car')) { if (seated(conn.me)) { setOpen(open ? null : 'car'); sound.click(0, 0.12); } return; } if (open === 'car' && hud.car.key(c)) return;
    if (open === 'radio') hud.rig.type(c); if (writing() && c !== 'Tab') return; // і в блокноті теж
    if (open === 'mates' && hud.mates.key(c)) return; if (c === 'KeyO' && (!open || open === 'mates')) { setOpen(open ? null : 'mates'); return; }
    if (c === 'Tab' || c === 'KeyI') setOpen(open === 'inv' ? null : 'inv'); else if (c === 'KeyJ') { setOpen(open === 'notes' ? null : 'notes'); sound.paper(); return; } else if (c === 'KeyK') { if (open !== 'radio' && !myRadio(conn.me)) hud.say('Рації немає. Трапляється у військових, у крамницях і в Ріфтерів'); else setOpen(open === 'radio' ? null : 'radio'); return; } else if (hud.rig.key(c, conn.me)) return; else if (c === 'KeyM') { if (open === 'map') setOpen(null); else openMap(); }
    if ((c === 'ShiftLeft' || c === 'ControlLeft') && (!open || open === 'car') && conn.world.carOf(conn.me)?.driver === conn.me.id) { conn.act({ type: 'cabin', do: 'shift', n: c === 'ShiftLeft' ? 1 : -1 }); return; }
    if ((c === 'KeyX' || c === 'KeyZ') && (!open || open === 'car') && conn.world.carOf(conn.me)?.driver === conn.me.id) { conn.act({ type: 'cabin', do: c === 'KeyX' ? 'park' : 'neutral' }); return; }
    if (open && !(open === 'car' && ['KeyF', 'KeyH', 'KeyV', 'KeyE'].includes(c))) { if (open === 'inv') hud.inv.key(c); return; }
    if (c === 'KeyG') { const v = conn.world.carOf(conn.me); if (v && VEHICLES[v.type].post === 'turret' && (atPost(conn.me) || v.driver === conn.me.id)) { conn.act(atPost(conn.me) ? { type: 'smoke' } : { type: 'cabin', do: 'smoke' }); return; } } // димова завіса бронетранспортера
    { const a = flightKey(conn.me, c); if (a) { if (a.do === 'hover') input.level(); conn.act(a); return; } if (input.fly && c === 'KeyT') { const on = (input.stick.on = !input.stick.on); input.level(); opts.stick = on; keep(); sound.click(0, 0.1); hud.say(on ? 'Миша веде гелікоптер: вперед ніс униз, убік поворот. Alt: озирнутися, ПКМ: ручка рівно' : 'Миша знову повертає погляд'); return; } if (input.fly && ['KeyG', 'KeyU', 'KeyZ', 'KeyC'].includes(c)) return; }
    if (/^Digit[1-8]$/.test(c)) conn.act({ type: 'hot', i: +c[5] - 1 }); else if (c === 'KeyV' && (seated(conn.me) || conn.me.ride)) third = !third;
    else if (c === 'KeyH') { if (seated(conn.me)) conn.act({ type: 'cabin', do: 'horn', n: 1 }); }
    else { if (c === 'KeyE' && useKey(true)) return; if (c === 'KeyR') return loadKey(true); const a = { KeyE: 'interact', KeyF: 'light', KeyG: 'drop', KeyT: 'throw', KeyX: 'holster', KeyB: 'check', KeyN: 'nv', KeyZ: 'mode', KeyU: 'part' }[c]; if (a) conn.act({ type: a }); else if (c === 'KeyQ') join(); }
  },
}, binds);
flight.stick = input.stick; voice.onMode = (m) => { opts.voice = m; keep(); };
/** Мапа паперова: розгортається, лише коли вона є з собою. */
let down = 0; // наскільки камера під землею
function openMap() { if (has(conn.me, 'map')) { setOpen('map'); sound.paper(); } else hud.say('Мапи немає. Шукай паперову в будинках, крамницях і на заправках'); }
/** Погляд того, хто сідає в авто чи встає: очі йдуть разом із тілом, голова сама повертається куди слід, миша лише додає. */
let boarded = false;
function ride(v, dt, s) {
  const me = conn.me, B = boarding(me, v), m = cars.get(v.uid); boarded = true; m.root.updateMatrixWorld(true); camera.position.copy(m.body.localToWorld(new THREE.Vector3(...B.eye)));
  const dip = Math.sin(Math.PI * B.k), to = v.yaw + B.turn, off = Math.atan2(Math.sin(to - input.yaw), Math.cos(to - input.yaw)), k = Math.min(1, dt * 7); input.yaw += off * k; input.pitch += (-0.06 - dip * 0.42 - input.pitch) * k; camera.rotation.set(input.pitch + (Math.random() - 0.5) * s, input.yaw, dip * 0.13 * B.side); if (me.emote?.k === 'nod') camera.rotation.x -= Math.max(0, Math.sin(t * 8)) * 0.07; else if (me.emote?.k === 'nope') camera.rotation.y += Math.sin(t * 8) * 0.09;
}
/** Приміряння фарби: камера кружляє довкола авто, воно стоїть праворуч від вікна вибору. */
function posing(w) {
  const v = open === 'paint' ? w.vehicles.find((q) => q.uid === hud.paint.uid) : null; if (!v) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
  const { yaw, lift } = hud.paint, D = VEHICLES[v.type], y = v.y + D.h * 0.55, cy = Math.cos(lift), dx = Math.sin(yaw) * cy, dy = Math.sin(lift), dz = Math.cos(yaw) * cy, far = D.len * 1.12, hit = w.map.col.raycast(v.x, y + 0.6, v.z, dx, dy, dz, far), l = Math.max(2.6, hit ? hit.t - 0.3 : far);
  camera.position.set(v.x + dx * l, y + dy * l, v.z + dz * l); camera.position.y = Math.max(camera.position.y, w.map.terrain.height(camera.position.x, camera.position.z) + 0.3); camera.lookAt(v.x, y, v.z); camera.fov = 52; camera.setViewOffset(innerWidth, innerHeight, -Math.min(200, innerWidth * 0.13), 0, innerWidth, innerHeight);
}
/** Пульт брелка: ПКМ, коли він у руках (ЛКМ одразу замикає чи відмикає). */
function useFob(uid = null) { const me = conn.me, w = conn.world; if (!fobCars(w, me).length) { hud.say('Ключа-брелока немає. Його дає замок із сигналізацією, поставлений на авто'); return; } if (uid !== null) hud.keys.sel = uid; setOpen('fob'); sound.click(0, 0.12); }
/** E: коротко кладе в інвентар (тіло: обшук, вогнище: підкинути чи смажити), довго бере в руки (тіло: розбирає ножем, вогнище: відкриває його вікно). true, якщо чекаємо на відпускання. */
function useKey(down) {
  if (down && (seated(conn.me) || RIDES[conn.me.ride?.kind]?.air)) { grab = { kind: 'exit', t: 0 }; return true; }
  if (down && conn.me.haul) { conn.act({ type: 'haul' }); return true; }
  if (down) { const me = conn.me, f = !seated(me) && !me.climb && !me.mantle ? conn.world.findInteract(me) : null; grab = ['loot', 'body', 'fire', 'fort', 'port', 'mate'].includes(f?.kind) || (f?.kind === 'car' && f.door && !barred(me, f.ref)) || (f?.kind === 'heli' && f.ref.hp > 0) || (f?.kind === 'box' && ((TAPS[f.ref.kind] && !f.ref.ruin) || mendable(conn.world, me, f.ref))) || (f?.kind === 'camper' && holdable(me, f)) ? { ...f, t: 0 } : null; return !!grab; }
  const g = grab; grab = null; if (!g || mode !== 'play' || open) return;
  if (g.kind === 'body') setOpen('inv'); else if (g.kind === 'exit' || g.kind === 'camper' || g.kind === 'car' || g.kind === 'heli' || g.kind === 'mate' || g.kind === 'fire' || g.kind === 'box' || g.kind === 'fort' || g.kind === 'port') conn.act({ type: 'interact' }); else if (ITEMS[g.ref.it.item].kind === 'box') { sound.open(conn.me, g.ref.it.item === 'woodchest' || g.ref.it.item === 'ammocrate' ? 'wood' : 'metal'); peek(g.ref.it.uid); } else conn.act(conn.world.locate(conn.me, g.ref.it.uid) ? { type: 'take', uid: g.ref.it.uid } : { type: 'interact' });
}
/** R: коротко зарядити (або вставити магазин, який у руках), довго розрядити: магазин іде в руку, а зброя ховається. */
let pull = null;
function loadKey(down) { { const v = conn.world.carOf(conn.me); if (v?.driver === conn.me.id) { if (down) conn.act({ type: 'cabin', do: 'engine' }); pull = null; return; } } if (down) { pull = 0; return; } if (pull !== null && mode === 'play' && !open) conn.act({ type: 'reload' }); pull = null; }
function holdLoad(dt) { if (pull === null) return 0; if (open || !conn.me.alive) { pull = null; return 0; } if ((pull += dt) < HOLD) return pull / HOLD; pull = null; conn.act({ type: 'eject' }); return 0; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** Чиє це тіло. */
const bodyName = (z, me) => (z.body.who === me.id ? 'твоє тіло' : `тіло, ${esc(z.body.name ?? 'невідомий')}`);
/** Інвентар одразу на потрібному сховищі. */
function peek(uid) { setOpen('inv'); hud.inv.tab = `b${uid}`; }
function holdKey(dt) {
  if (!grab || open || !conn.me.alive) { grab = null; return 0; } if ((grab.t += dt) < HOLD) return grab.t / HOLD;
  const g = grab; grab = null; if (g.kind === 'fire' || (g.kind === 'camper' && g.id === 'stove')) setOpen('inv'); else if (g.kind === 'exit' || g.kind === 'camper' || g.kind === 'car' || g.kind === 'heli') conn.act({ type: 'interact', hold: true }); else if (g.kind === 'mate') conn.act({ type: 'haul', id: g.ref.id }); else if (g.kind === 'port') conn.act(g.what === 'battery' ? { type: 'interact' } : { type: 'cap', uid: g.ref.uid, what: g.what }); else if (g.kind === 'fort') { if (ours(conn.world, g.ref)) conn.act({ type: 'raze', id: g.ref.id }); else conn.act({ type: 'interact' }); } else if (g.kind === 'box') conn.act({ type: mendable(conn.world, conn.me, g.ref) ? 'mend' : 'tap', id: g.ref.id }); else if (g.kind === 'body') conn.act({ type: 'butcher', id: g.ref.id }); else conn.act({ type: 'put', uid: g.ref.it.uid, to: { kind: 'gear', slot: 'carry' } }); return 0;
}
// Q: додати річ, на яку дивишся, до тієї, що в руках. Кілька варіантів: вибір в інвентарі
function join() {
  const me = conn.me, f = !seated(me) ? conn.world.findInteract(me) : null, l = f?.kind === 'loot' ? combos(conn.world, me, f.ref.it).filter((c) => c.ok) : [];
  if (l.length > 1) { setOpen('inv'); hud.inv.choose(f.ref.it, innerWidth / 2 - 90, innerHeight / 2 - 60); } else conn.act({ type: 'join' });
}
/** Чий голос: у жінок свій. */
const whose = (e) => e.kind + (w0().zombies.find((z) => z.id === e.id)?.she ? '_w' : '');
/** Позначки мапи й власні записи блокнота цієї гри. */
const book = (k) => { hud.mapv.use(k); hud.notes.use(k); };
const homeLine = (w, f) => { const h = w.homes.find((q) => q.id === f.home), s = h && homeState(w, h); return s ? `${h.name}: скриня, забито вікон ${s.boards} з ${s.windows}${s.doors ? `, дверей ${s.doors}` : ''}` : 'Скриня дому'; };
const ours = (w, f) => { const h = w.homes.find((q) => q.id === f.home); return !!h && kin(h, conn.me); }, coded = (w, f) => f.lock === true && !ours(w, f) && !f.pals?.includes(conn.id);
/** Що написати під прицілом про авто: водійське місце, кришка перед очима або замок. */
const carWord = (f) => { const v = f.ref, n = VEHICLES[v.type].name, lid = f.part; if (barred(conn.me, v)) return `Замкнено: ${n}</span><span class="sub">${!ownCar(conn.me, v) ? 'вікна й двері береже сигналізація' : fobFor(conn.me, v) ? 'відімкни брелком: візьми його в руки й тисни ЛКМ' : 'новий брелок зробить механік'}`; return lid ? `${v.open?.[lid] ? 'Зачинити' : 'Відчинити'} ${lid === 'hood' ? 'капот' : 'багажник'}: ${n}</span><span class="sub"><kbd>Tab</kbd>багажник, деталі й ремонт` : f.door ? `${v.att[f.door] === null ? 'Дверей немає' : doorOpen(v, f.door) ? 'Зачинити двері' : 'Відчинити двері'}: ${n}</span><span class="sub">${sitWord(v, f)}` : `Глянь на двері, капот чи багажник: ${n}</span><span class="sub"><kbd>Tab</kbd>багажник, деталі й ремонт`; }, sitWord = (v, f) => { const s = f.seat ?? seatBy(v, f.door); return !s || sitter(v, s) !== null ? 'місце зайняте' : `тримай <kbd>E</kbd>${/^stand/.test(s) ? 'зайти в салон' : `сісти ${seatOf(v.type, s).name}`}`; };
const portWord = (me, f) => { const q = portPlan(me, f.ref, f.what, w0()), sub = q.hold ? 'тримай <kbd>E</kbd>закрутити кришку на авто' : q.sub; return `${q.text}${sub ? `</span><span class="sub">${sub}` : ''}`; };
const mendLine = (w, me, o, mid = '</span><span class="sub">') => { const [a, b] = mendWord(w, me, o); return b ? `${mid === ': ' ? a.toLowerCase() : a}${mid === ': ' ? ', ' : mid}${b}` : a; };
const fortWord = (w, f) => (['stove', 'fridge', 'charger'].includes(f.kind) ? applianceWord(w, f) : coded(w, f) ? `Набрати код: ${{ chest: 'скриня', gate: 'ворота', door: 'двері' }[f.kind] ?? 'замок'}` : f.kind === 'ward' ? (ours(w, f) ? `Охоронний пристрій: ${f.lock ? 'код є' : 'без коду'}` : 'Приватна територія: набрати код') : f.kind === 'chest' ? homeLine(w, f) : f.kind === 'gen' ? (f.on ? `Заглушити генератор: ${Math.ceil(f.fuel)} л` : f.fuel > 0 ? `Завести генератор: ${Math.ceil(f.fuel)} л` : 'Заправити й завести генератор') : f.kind === 'bulb' ? (lit(w, f) ? 'Лампа' : `Лампа: ${dryWord(w, `f${f.id}`)}`) : f.kind === 'strip' ? `${f.off ? 'Увімкнути' : 'Вимкнути'} розетковий блок${lit(w, f) ? '' : `: ${dryWord(w, `f${f.id}`)}`}` : f.kind === 'boards' ? `${f.open ? 'Зачинити' : 'Відчинити'} забите вікно` : `${f.open ? 'Зачинити' : 'Відчинити'} ${f.kind === 'gate' ? 'ворота' : 'двері'}`);
const labWord = (w, me, o) => { const b = labAt(w, o.x, o.y, o.z), on = b && powered(w, b.lab); return !isLabDoor(o.kind) ? (on ? 'Струм є' : 'Рубильник: дати струм') : o.kind === 'labdoor' ? 'Відчинити двері' : !on ? 'Кодовий замок: немає струму' : me.codes?.includes(b.lab) ? 'Відчинити: код у блокноті' : 'Кодовий замок: набрати код'; };
const face = () => { input.yaw = conn.me.yaw; input.pitch = 0; input.crouch = input.prone = false; };

// ---------- меню ----------
const menu = document.createElement('div'); menu.className = 'menu'; ui.append(menu);
let started = false, shadowEvery = 1, reachNow = 1, frames = 0;
const meter = document.createElement('div'); meter.className = 'meterbox'; ui.append(meter);
let server = null, meeting = null; serverHere().then((s) => { if (!s || server) return; server = s; if (!started) drawMenu(); }); // meeting: відкрито вікно «Грати з друзями», виклик його закриває
/** Меню сторінки, яку роздав сервер: ім'я і вхід. why: чому вийшли. */
function netMenu(why = '') {
  const $ = (s) => menu.querySelector(s), go = $('.go'); if (started) { go.innerHTML = '<button id="cont">Продовжити</button><button id="quit" class="alt">Вийти з сервера</button>'; $('#cont').onclick = () => begin(false); $('#quit').onclick = () => location.reload(); if (serverAt()) lobbyState().then(function show(s) { if (s?.state !== 'on' || new URL(serverAt()).port !== String(s.port) || new URL(serverAt()).hostname !== 'localhost' || !go.isConnected) return; let box = $('.fr-invites'); const fresh = invites(s, show); if (box) box.replaceWith(fresh); else go.after(fresh); if (!['on', 'off'].includes(s.net.state)) setTimeout(() => lobbyState().then(show), 700); }); return; }
  go.className = 'net'; go.innerHTML = `<input id="who" maxlength="18" placeholder="Твоє ім\'я" aria-label="Твоє ім\'я">${server.locked ? '<input id="pass" type="password" placeholder="Пароль сервера" aria-label="Пароль сервера">' : ''}<button id="join">Зайти на сервер</button><p class="oops" role="status"></p>`; go.insertAdjacentHTML('beforebegin', '<p id="srv"></p>'); $('#srv').textContent = rulesOf(server); $('#who').value = myName(); $('.oops').textContent = why; const btn = $('#join');
  btn.onclick = async () => { const name = $('#who').value.trim(); if (!name) { $('.oops').textContent = 'Напиши своє ім\'я'; $('#who').focus(); return; } btn.disabled = true; $('.oops').textContent = 'Заходжу...'; try { await enter(name, $('#pass')?.value ?? ''); } catch (e) { btn.disabled = false; $('.oops').textContent = e.message; } };
  go.onkeydown = (e) => { if (e.key === 'Enter') btn.click(); };
}
async function enter(name, key) { sound.start(); if (opts.voice !== 'off') voice.open(); conn = await joinServer(map, name, key, +(opts.she ?? 0)); voice.send = conn.speak; conn.onVoice = (b) => voice.receive(b); book('shutan-marks-online'); debris.clear(); scenery.build(9e9); begin(true); }
/** Вікно «Грати з друзями»: зайти на чужий сервер або запустити свій. */
function openFriends(why = '') {
  menu.classList.add('tuning', 'meet'); menu.onclick = null;
  meeting = friendsUI(menu, { back: closeFriends, enter: async (at, s, name, key) => { setServer(at); otherMedia(); try { await enter(name, key); server = s; drawMenu(); } catch (e) { setServer(''); otherMedia(); throw e; } } }, why);
}
function closeFriends() { meeting?.(); meeting = null; menu.classList.remove('tuning', 'meet'); drawMenu(); menu.querySelector('#pals')?.focus(); }
function drawMenu(why) {
  if (meeting) { meeting(); meeting = null; menu.classList.remove('tuning', 'meet'); }
  const can = started || LocalConnection.hasSave(), names = (k) => k.replace(/WASD/, 'W A S D').split(' ').map((n) => { const bare = n.replace(/,$/, ''), q = KEYS.find((c) => nameOf(c) === bare); return q ? n.replace(bare, binds.name(q)) : n; }).join(' ').replace(/^(\S) (\S) (\S) (\S)$/, '$1$2$3$4'), key = (k, t) => `<span><kbd>${names(k)}</kbd>${t}</span>`;
  menu.classList.toggle('front', !started); menu.innerHTML = `<h1>Шутан</h1><p>Чорнобильська зона після зараження, 24 км від краю до краю. Шукай їжу, воду та зброю, тримайся тихо і доживи до ранку.</p>
    <div class="go">${can ? '<button id="cont">Продовжити</button>' : ''}${started ? '<button id="leave" class="alt">Вийти в меню</button>' : `<button id="new" class="${can ? 'alt' : ''}">Нова гра</button>`}</div>
    <div class="bindbar"><button id="tune">Налаштування</button>${window.desktop ? `<button id="scr">Вікно чи весь екран</button>${window.desktop.windows ? '<button id="lnk">Ярлик на робочий стіл</button>' : ''}<button id="bye">Вийти з гри</button>` : ''}</div><details class="keybox" ${started ? 'open' : ''}><summary>Клавіші</summary><div class="keys">${[['WASD', 'рух'], ['Shift', 'біг'], ['Ctrl', 'сісти або встати, тихіше'], ['Ctrl тримати', 'лягти'], ['O', 'жести, гурт, дуель'], ['Alt + A, D', 'визирнути з-за рогу (або кома й крапка)'], ['Пробіл', 'стрибок, перелізти, відпустити драбину'], ['ЛКМ', 'удар, постріл'], ['Коліщатко (тримати)', 'примружитись: трохи наближує'], ['ПКМ', 'підняти зброю, сильний удар'], ['W, S за кермом', 'газ і гальма'], ['Shift, Ctrl за кермом', 'вища й нижча передача, після першої нейтраль і дві задні'], ['Shift із піднятою зброєю', 'від бедра чи від плеча'], ['R', 'змінити чи набити магазин, вставити його, заклин'], ['R тримати', 'розрядити: магазин іде в руку, і його можна набити'], ['B', 'глянути, скільки набоїв'], ['E', 'взяти в сумку, обшукати, сісти в авто, зламати палицю з куща'], ['E тримати', 'взяти в руки, розібрати тіло ножем, облаштувати вогнище, відкрити кран'], ['1–8', 'швидкі комірки'], ...(server ? [['Enter', 'чат'], ['Y тримати', 'говорити: чують ті, хто поруч'], ['Y коротко', 'мікрофон слухає весь час, увімкнути чи вимкнути'], ['~ тримати', 'говорити в рацію на своїй частоті']] : []), ['Q', 'поєднати з тим, що в руках'], ['X', 'прибрати з рук'], ['T', 'кинути камінь'], ['Tab', 'інвентар'], ['J', 'блокнот: рецепти й записи'], ['K', 'рація'], ['E', 'замок на дверях: панель коду'], ['ЛКМ', 'із брелком чи рацією в руках: їхня панель'], ['P, [ ]', 'рація: живлення, канал'], ['Z', 'режим вогню'], ['M', 'паперова мапа, якщо вона є'], ['F', 'ліхтарик, фари'], ['N', 'нічне бачення, якщо є на шоломі'], ['G', 'викинути з рук'], ['V', 'камера в авто'], ['Alt', 'меню авто: світло, радіо, двигун, вікна'], ['H', 'сигнал авто, поки тримаєш'], ['F1', 'чит-меню для тестів'], ['F11', 'на весь екран'], ['Esc', 'пауза']].map((a) => key(...a)).join('')}</div></details>`;
  if (server) netMenu(why); else { menu.querySelector('.go').insertAdjacentHTML('beforeend', '<button id="pals" class="alt">Грати з друзями</button>'); menu.querySelector('#pals').onclick = () => { if (!started) return openFriends(); conn.save(); sessionStorage.setItem('shutan-pals', ' '); location.reload(); }; }
  const $ = (s) => menu.querySelector(s); if (!started) whoBar(); $('#tune').onclick = () => openSettings(); if (window.desktop) { $('#scr').onclick = () => desktop.full(); $('#bye').onclick = () => { if (started) conn.save(); desktop.quit(); }; if ($('#lnk')) $('#lnk').onclick = async (e) => { const ok = await desktop.shortcut(); e.target.textContent = ok ? 'Ярлик готовий' : 'Ярлик не створено'; }; }
  if (server) return; if (started) { $('#cont').onclick = () => begin(false); $('#leave').onclick = () => { conn.save(); location.reload(); }; return; } slotBar();
}
/** Збережені ігри: продовжити останню, обрати іншу, стерти (двома натисками), почати нову зі своєю назвою й порою року. */
function slotBar() {
  const all = slotList(), last = all[0], $ = (s) => menu.querySelector(s), go = $('.go'), play = (s, she) => { if (!conn.open(s, she)) return say('Це збереження не читається, тож гра його не чіпає. Почни нову або зітри його'); book(marksKey(s.n)); debris.clear(); begin(true); }; if (last?.she !== undefined) { opts.she = last.she; menu.querySelector('.whobar')?.redraw(); }
  const say = (t) => { let p = $('#slotsay'); if (!p) { p = el('p', 'oops'); p.id = 'slotsay'; p.setAttribute('role', 'status'); go.after(p); } p.textContent = t; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, button = (text, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
  if (last) { $('#cont').onclick = () => play(last, +(opts.she ?? 0)); const l = el('ul', 'slots'); l.setAttribute('aria-label', 'Збережені ігри'); for (const s of all) { const li = el('li'), d = el('div'); d.append(el('strong', '', s.name), el('span', '', about(s))); let sure = false; li.append(d); if (s !== last) li.append(button('Грати', () => play(s))); li.append(button('Стерти', (e) => { if (!sure) { sure = true; e.target.textContent = 'Стерти назавжди'; return; } wipe(s.n); drawMenu(); menu.querySelector('#new')?.focus(); }, 'rub')); l.append(li); } go.after(l); }
  const open = () => {
    if (!free()) return say(`Усі ${SLOTS} місць зайнято. Зітри гру, яка вже не потрібна`);
    if ($('.fresh')) return; const f = el('form', 'fresh'), name = el('input'), bar = el('div', 'whobar'); let season = 'summer'; name.maxLength = 24; name.placeholder = `Гра ${free()}`; name.setAttribute('aria-label', 'Назва гри'); bar.setAttribute('role', 'radiogroup'); bar.setAttribute('aria-label', 'Пора року на початку');
    for (const [k, v] of Object.entries(SEASONS)) { const b = button(v.name[0].toUpperCase() + v.name.slice(1), () => { season = k; for (const q of bar.children) q.setAttribute('aria-checked', String(q === b)); }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === season)); bar.append(b); }
    const ok = el('button', '', 'Почати'); f.append(name, bar, ok); f.onsubmit = (e) => { e.preventDefault(); if (!conn.fresh(name.value.trim(), +(opts.she ?? 0), season)) return; book(marksKey(conn.slot)); hud.mapv.marks = []; debris.clear(); begin(true); }; go.after(f); name.focus();
  }; $('#new').onclick = open;
}
/** Хто грає: чоловік чи жінка. Діє і для нової гри, і для останньої збереженої. */
function whoBar() {
  const box = document.createElement('div'); box.className = 'whobar'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Персонаж'); box.innerHTML = '<button role="radio" data-she="0">Чоловік</button><button role="radio" data-she="1">Жінка</button>'; menu.querySelector('.go, .net').before(box);
  const draw = () => { for (const b of box.children) b.setAttribute('aria-checked', String(+b.dataset.she === +(opts.she ?? 0))); }; draw(); box.redraw = draw; box.onclick = (e) => { const s = e.target.dataset?.she; if (s === undefined) return; opts.she = +s; keep(); draw(); };
}
/** Екран налаштувань поверх меню. */
let tuning = false, waiting = null;
function openSettings() { tuning = true; menu.classList.add('tuning'); settingsUI(menu, { opts, dpr, apply: (k) => { apply(); if (k === 'voice' && opts.voice !== 'off') voice.open(); }, bind: bindMenu, online: !!server, back: closeSettings }); menu.scrollTop = 0; }
function closeSettings() { tuning = false; waiting = null; menu.onclick = null; menu.classList.remove('tuning'); drawMenu(); menu.querySelector('#tune')?.focus(); }
/** Зміна клавіш: натиснув на справу, далі на клавішу чи бокову кнопку миші. Зайнята клавіша міняється місцями. */
function bindMenu(host) {
  host.innerHTML = '<h3>Клавіші</h3><p id="bindsay" role="status"></p><div class="binds" id="binds"></div>'; const box = host.querySelector('#binds'), hint = 'Натисни на справу, далі нову клавішу або бокову кнопку миші. Esc скасовує', say = (t) => { host.querySelector('#bindsay').textContent = t; };
  const draw = () => { box.innerHTML = ACTIONS.map(([n, l]) => `<section><h4>${n}</h4>${l.map(([k, t]) => `<div><span>${t}</span><button data-bind="${k}" class="${binds.own[k] ? 'own' : ''}${waiting === k ? ' wait' : ''}">${waiting === k ? 'Натисни...' : binds.name(k)}</button></div>`).join('')}</section>`).join('') + '<section class="bindbar"><button id="unbind">Повернути звичні клавіші</button></section>'; box.querySelector('#unbind').onclick = () => { waiting = null; binds.reset(); done('Звичні клавіші повернуто'); }; }, done = (t) => { opts.keys = { ...binds.own }; keep(); draw(); say(t); };
  waiting = null; draw(); say(hint); box.onclick = (e) => { const k = e.target.dataset?.bind; if (k) { waiting = waiting === k ? null : k; e.target.blur(); draw(); } };
  bindMenu.take = (code) => { const k = waiting; waiting = null; if (code === 'Escape') { draw(); say(hint); return; } const r = binds.set(k, code), of = (q) => ACTIONS.flatMap(([, l]) => l).find(([c]) => c === q)[1]; if (r === false) { draw(); say(`${nameOf(code)} зайнято самою грою, обери іншу`); return; } done(r ? `Клавіші поміняно місцями: «${of(r)}» тепер ${binds.name(r)}` : `«${of(k)}»: ${binds.name(k)}`); };
}
for (const [type, code] of [['keydown', (e) => e.code], ['mousedown', (e) => (e.button === 1 || e.button > 2 ? `Mouse${e.button}` : null)]]) addEventListener(type, (e) => { const c = waiting && mode === 'menu' && code(e); if (!c) { if (tuning && type === 'keydown' && e.code === 'Escape') { e.preventDefault(); closeSettings(); } else if (meeting && type === 'keydown' && e.code === 'Escape') { e.preventDefault(); closeFriends(); } return; } e.preventDefault(); e.stopImmediatePropagation(); bindMenu.take(c); }, true);
/** У власній програмі Esc у меню паузи вертає в гру: браузер так не дозволяє. */
let pausedAt = 0; if (window.desktop) addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat && mode === 'menu' && started && !tuning && performance.now() - pausedAt > 300) setTimeout(() => { if (mode === 'menu' && !tuning) begin(false); }, 150); }); // той самий натиск Esc одразу відпустив би мишу знову
let fullUp = false;
function begin(turn) { started = true; if (turn) { face(); hud.sig = {}; } sound.start(); setMode('play'); if (turn) { hud.hint(); carYaw = null; } if (!conn.online && !conn.slot) conn.fresh(''); conn.save(); fullUp = false; }
function setMode(m) {
  mode = m; waiting = null; if (m === 'menu') pausedAt = performance.now(); if (tuning) closeSettings(); menu.hidden = m !== 'menu'; hud.hud.hidden = m === 'menu'; if (m === 'menu') { open = null; hud.open(null); sound.motors.update(conn.world, null, null, false); sound.road(0, true, 0, 0, false); hud.$('dead').hidden = true; hud.sig = {}; input.setActive(false); if (started) conn.save(); drawMenu(); } else input.setActive(conn.me.alive);
}
const tube = hasPage() ? new TubePage(document.body, (a) => conn.act(a), (k) => { if (k === 'F11') window.desktop.full(); else if (open === 'car') { setOpen(null); document.activeElement?.blur?.(); } }, () => sound.ctx) : new Tube(document.body, (a) => conn.act(a)), CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1]], corner = new THREE.Vector3(); ui.before(tube.box); hud.car.web = (w, text) => tube.go?.(w, text); const film = new Film(document.body); ui.before(film.box);
let tubeCar = null, tubeLast = null; const loudness = (r) => opts.volume * (opts.v_radio ?? 1) * (0.06 + 0.94 * (r.vol / 10) ** 1.5); // tubeCar: у чиїй магнітолі зараз ютуб
let pane = null; // екран авто, під яким зараз лежить ролик
/** Кути монітора авто на екрані або null, коли його не видно. Сторінка трохи ширша за екран: краї ховає виріз, тож на ямах не з'являється щілина. */
function monitor(car, me, third) {
  const m = cars.get(car.uid); if (mode !== 'play' || open || third || me.board || !m || TRIMS[car.type].era !== 'new') return null; const s = m.screens[1]; s.updateWorldMatrix(true, false); const { width, height } = s.geometry.parameters, W = innerWidth, H = innerHeight;
  const quad = CORNERS.map(([x, y]) => { corner.set(x * width * 0.507, y * height * 0.507, 0.001).applyMatrix4(s.matrixWorld).applyMatrix4(camera.matrixWorldInverse); if (corner.z > -0.06) return null; corner.applyMatrix4(camera.projectionMatrix); return [(corner.x + 1) / 2 * W, (1 - corner.y) / 2 * H]; }), on = (i, a, b) => quad.some((q) => q && q[i] > a && q[i] < b); if (quad.includes(null) || !on(0, 0, W) || !on(1, 0, H)) return null; pane = s; return quad;
}
/** Ролик із магнітоли чують усі поруч, хто б його не ввімкнув. У салоні його видно: у меню авто на місці екрана, а в авто з монітором просто на ньому. Відійшли далеко: сторінка грає далі без звуку, доки магнітолу не вимкнуть. */
function clip(w, me, car, third, dt) {
  pane = null;
  const ear = sound.ear ?? me, on = started ? w.vehicles.filter((v) => v.radio?.on && srcOf(v.radio) === 'tube' && juiced(v)).map((v) => ({ v, uid: v.uid, d: Math.hypot(v.x - ear.x, v.z - ear.z), range: radioRange(v), vid: v.radio.vid })) : [], inside = me.alive && car ? car.uid : null;
  const rect = inside !== null && mode === 'play' && open === 'car' ? hud.car.screen() : null, el = inside !== null ? CarRadio.film(inside) : null, quad = !rect && inside !== null && (el || on.some((q) => q.uid === inside)) ? monitor(car, me, third) : null, spot = rect ? { rect } : quad ? { quad } : null; film.update(el, spot);
  if (!started) { tubeCar = tubeLast = null; return tube.update(null); }
  if (tubeCar !== null && !on.some((q) => q.uid === tubeCar) && w.vehicles.some((v) => v.uid === tubeCar)) tubeCar = null; tubeCar = whoseTube(on, inside, tubeCar); if (tubeCar === null) { tubeLast = null; return tube.update(null); }
  const v = on.find((q) => q.uid === tubeCar)?.v, quiet = opts.away && !document.hasFocus(); if (!v) return tube.update(tubeLast, w.ticks ?? 0, { mine: false, volume: 0, uid: tubeCar }, dt); // авто вже так далеко, що його немає у світі гравця
  const r = (tubeLast = v.radio), first = Object.values(v.riders ?? {})[0]; if (v.uid === inside) return tube.update(r, w.ticks ?? 0, { mine: v.driver === me.id || (v.driver === null && first === me.id), volume: quiet ? 0 : loudness(r), spot, uid: v.uid }, dt);
  const wide = !!(agape(v) || v.open?.win), h = radio.hear(v, radioRange(v), false, wide); tube.update(r, w.ticks ?? 0, { mine: r.by === me.id && v.driver === null && first === undefined, volume: quiet ? 0 : loudness(r) * h.k * (wide ? 1 : 0.75), air: h, uid: v.uid }, dt);
}
function setOpen(o) { if (o === 'radio' && !myRadio(conn.me)) o = open; if (o === 'map' && !has(conn.me, 'map')) o = open; open = o; hud.open(o); input.wheel = o === 'car'; input.setActive(!o && conn.me.alive); }
/** Справжній розмір кадру: чіткість із налаштувань і те, на скільки її зараз знизив governor. */
function sharpen() { const q = opts.scale * governor.k * Math.min(2, dpr()); if (Math.abs(renderer.getPixelRatio() - q) > 1e-3) renderer.setPixelRatio(q); }
function apply() {
  const S = SHADOWS[opts.shadow]; sharpen(); mirrors.set(opts.mirror); post.set({ ao: opts.ao, bloom: opts.bloom, rays: opts.rays, aa: opts.aa, sharp: opts.sharp, color: opts.color, vig: opts.vig }); sky.setShadows(S); shadowEvery = S?.every ?? 1; lod.shadow = S?.range ?? 0;
  if (scenery.grass.density !== opts.grass) { scenery.grass.density = opts.grass; scenery.grass.last = null; } if (reachNow !== opts.far) scenery.setReach(reachNow = opts.far); zombies.range = opts.crowd; folk.range = Math.min(opts.crowd, 130); folk.near = opts.crowd + 20;
  Object.assign(input, { sens: opts.sens, aim: opts.aim, flip: opts.invert ? -1 : 1, raw: opts.raw, tapAim: opts.aimkey === 'tap', tapRun: opts.runkey === 'tap', shoulder: opts.shoulder !== false }); input.stick.on = !!opts.stick;
  sound.setMix({ ...Object.fromEntries(BUSES.map((k) => [k, opts[`v_${k}`]])), night: opts.night, mono: opts.mono }); hearing(); radio.mode = opts.airing; voice.mode = opts.voice; voice.volume = opts.voices;
  document.documentElement.style.setProperty('--hud', opts.hud); hud.nomark = !opts.mark; hud.$('compass').hidden = !opts.compass; meter.hidden = !opts.stats; resize();
  keep();
}
const hearing = () => sound.setVolume(opts.away && !document.hasFocus() ? 0 : opts.volume); addEventListener('blur', hearing); addEventListener('focus', hearing);
function keep() { try { localStorage.setItem('shutan-opts', JSON.stringify(opts)); } catch { /* сховище недоступне */ } }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { sharpen(); resize(); }); addEventListener('beforeunload', (e) => { if (!started) return; conn.save(); if (!window.desktop && input.drive && mode === 'play') e.preventDefault(); }); // у браузері Ctrl+W на ходу закрив би гру: нехай перепитає

// ---------- події світу ----------
let heave = 0, recoil = 0, back = 0, drift = 0, shake = 0; const PORT = new THREE.Vector3(0.02, 0.05, -0.08); const w0 = () => conn.world;
/** Світлошумова: що ближче й що пряміше дивишся на неї, то довше білий екран і дзвін у вухах. */
function dazzle(e, d) {
  const me = conn.me, R = BLAST.flashbang.r * 1.6; if (!me.alive || d > R) return; const c = camera.position, clear = w0().map.col.clear(e.x, e.y + 0.3, e.z, c.x, c.y, c.z); if (d < R * 0.8) sound.tone(1.5 + 3 * (1 - d / R), 3700, 3650, 0.1 * (1 - d / R), { top: 9000 }); if (!clear) return;
  const see = camera.getWorldDirection(new THREE.Vector3()).dot(new THREE.Vector3(e.x - c.x, e.y - c.y, e.z - c.z).normalize()), k = Math.min(1, (1 - d / R) * 1.6) * (see > 0.35 ? 1 : 0.4 + 0.3 * Math.max(0, see + 0.5)); hud.blind(k);
}
/** Тепловізор: усе живе (сітки зі скелетом) світиться білим. */
const warm = new Map(); let warmIn = 0;
function heatSight(on, dt) {
  if (!on) { for (const [m, [c, k]] of warm) { m.emissive.copy(c); m.emissiveIntensity = k; } warm.clear(); warmIn = 0; return; } if ((warmIn -= dt) > 0) return; warmIn = 0.4;
  scene.traverse((o) => { if (o.isSkinnedMesh) for (const m of [o.material].flat()) if (m.emissive && !warm.has(m)) { warm.set(m, [m.emissive.clone(), m.emissiveIntensity]); m.emissive.set('#ffffff'); m.emissiveIntensity = 0.75; } });
}
function handle(e) {
  const mine = e.player === conn.id, me = conn.me;
  switch (e.type) {
    case 'chat': hud.chat(e.name, e.text); if (e.name && !e.own) sound.click(0, 0.12); break;
    case 'spawn': if (mine && conn.online) { face(); setOpen(null); } break;
    case 'shot': {
      if (e.turret) { // гармата бронетранспортера
        const v = w0().vehicles.find((q) => q.uid === e.turret), from = new THREE.Vector3(e.x, e.y, e.z), h = e.hits[0], on = !!v && me.vehicle === v.uid; cars.get(e.turret)?.camp?.shot?.(); if (on) { sound.shot(e.item, false); shake = Math.min(1, shake + (mine ? 0.16 : 0.1)); } else sound.shot(e.item, false, e); sound.tone(0.16, 92, 40, on ? 0.4 : 0.5, on ? {} : { pos: e, range: 220 }); if (mine) { recoil += e.kick * 0.0035; drift += (Math.random() - 0.5) * 0.004; mark(e.hits); } else for (const q of e.hits) if (q.kind) fx.burst(q, 8);
        fx.shot(from, e.hits, false); const a = h ? Math.atan2(h.x - e.x, h.z - e.z) : 0; fx.smoke(from.x, from.y, from.z, '#b9b6ac', 0.25, 1.1, 0.5, 0.35); if (v) fx.casing(new THREE.Vector3(...turretOut(v, v.tur?.[0] ?? 0, 0.4, 0, -0.3)), new THREE.Vector3(-Math.cos(a), 0.2, Math.sin(a)), v.vx, v.vz); break;
      }
      if (e.mount) { // бортовий кулемет «Хруща»
        const own = e.player === conn.id, r = conn.world.players.get(e.player)?.ride, o = r && rides.get(r.uid), from = new THREE.Vector3(e.x, e.y, e.z); if (own) { sound.shot(e.item, false); recoil += e.kick * 0.006; drift += (Math.random() - 0.5) * e.kick * 0.004; shake = Math.min(1, shake + 0.025); } else sound.shot(e.item, false, e); if (o) for (const g of o.guns) if (g.side === e.mount) g.kick = 1;
        fx.shot(from, e.hits, false); if (own) mark(e.hits); else for (const h of e.hits) if (h.kind) fx.burst(h, 7); fx.casing(from.clone().lerp(new THREE.Vector3(r?.x ?? e.x, e.y, r?.z ?? e.z), 0.35), new THREE.Vector3(Math.random() - 0.5, 0.3, Math.random() - 0.5), me?.vx, me?.vz); break;
      }
      if (e.player && !mine) { // друг онлайн
        const h = e.hits[0], a = h ? Math.atan2(h.x - e.x, h.z - e.z) : 0; sound.shot(e.item, e.quiet, e); mates.shot(e.player); fx.shot(new THREE.Vector3(e.x + Math.sin(a) * 0.6, e.y - 0.15, e.z + Math.cos(a) * 0.6), e.hits, e.quiet); for (const q of e.hits) if (q.kind) fx.burst(q, 7); break;
      }
      if (e.folk) { sound.shot(e.item, false, e); folk.shot(e.folk); fx.shot(new THREE.Vector3(e.x, e.y, e.z), e.hits, false); for (const h of e.hits) if (h.kind) fx.burst(h, 7); break; } // стріляє охорона, а не гравець
      sound.shot(e.item, e.quiet); if (mine) { const k = e.kick; vm.shot(k, e.item); recoil += k * 0.011 * (input.aiming ? 0.75 : 1); drift += (Math.random() - 0.5) * k * 0.004; }
      fx.shot(mine ? camera.localToWorld(vm.onScreen(vm.muzzle.position, camera, 0.8)) : new THREE.Vector3(e.x, e.y - 0.15, e.z), e.hits, e.quiet); if (mine && vm.def?.load === 'mag' && !e.item.startsWith('ub') && e.item !== 'xbow') { const me = w0().players.get(conn.id); fx.casing(camera.localToWorld(vm.onScreen(PORT, camera, 0.5)), new THREE.Vector3(1, 0, 0.25).applyQuaternion(camera.quaternion), me?.vx, me?.vz); } mark(e.hits); break;
    }
    case 'gate': if (e.big) { for (let i = 0; i < 9; i++) sound.hiss(0.5, 420, 0.3, { type: 'bandpass', q: 2, end: 300, pos: e, range: 90, delay: i * 0.48 }); sound.tone(4.3, 62, 66, 0.22, { type: 'sawtooth', pos: e, range: 80, top: 420 }); sound.clank(e); sound.tone(0.5, 90, 40, 0.5, { pos: e, range: 120, delay: 4.35 }); } else { sound.tone(1.3, 140, 150, 0.08, { type: 'sawtooth', pos: e, range: 30, top: 700 }); sound.clank(e); } break;
    case 'halt': if (mine) { sound.click(0, 0.3); shake = Math.min(1, shake + 0.08); } break;
    case 'whizz': if (mine) { sound.hiss(0.09, 5200, 0.22, { type: 'bandpass', end: 1500, q: 2.5, pos: e }); shake = Math.min(1, shake + 0.12); } break;
    case 'foereload': if (Math.hypot(e.x - me.x, e.z - me.z) < 25) { sound.click(0.25, 0.1); sound.click(0.9, 0.16); } break;
    case 'shout': sound.speak(`human${e.she ? '_w' : ''}`, { rage: 'angry', fear: 'scream' }[e.mood] ?? 'angry', Math.floor(e.x * 7), 0.9, { pos: e, range: 75 }); break;
    case 'tasked': hud.shop.said(e); if (mine && e.ok) sound.paper(); break;
    case 'windup': if (!mine) mates.strike(e); else { sound.swing(e.hard); vm.melee(e.hard, e.long); } break;
    case 'melee': mark(e.hits); break;
    case 'rung': if (mine) sound.rung(1.3); break;
    case 'mantle': sound.haul(e.up, mine ? null : e); break;
    case 'bone': sound.hiss(0.05, 1700, 0.9, { type: 'bandpass', q: 1.4, pos: mine ? null : e, range: 26 }); sound.tone(0.12, 210, 70, 0.6, { type: 'triangle', pos: mine ? null : e, range: 26 }); sound.hiss(0.03, 3400, 0.5, { type: 'bandpass', q: 2, delay: 0.045, pos: mine ? null : e, range: 26 }); if (mine) { shake = 1; hud.hurt(null); } break;
    case 'downed': if (mine) { setOpen(null); shake = 1.2; hud.sick(); sound.heart(); } else { const q = w0().players.get(e.player); if (q) sound.hiss(0.25, 240, 0.5, { end: 90, pos: q, range: 40 }); } break;
    case 'risen': if (mine) { hud.slept(); input.crouch = true; input.prone = false; } break;
    case 'growl': sound.growl(e, e.angry, whose(e), e.id); break;
    case 'zdeath': if (!e.head) sound.dying(e, whose(e), e.id); break; // влучання в голову: ані звуку
    case 'wind': if (mine) sound.wind(); break;
    case 'ring': sound.ring(e); break;
    case 'cans': for (const [d, f] of [[0, 1900], [0.09, 2500], [0.17, 1650], [0.31, 2200], [0.45, 1800], [0.62, 2350]]) { sound.tone(0.1, f, f * 0.93, 0.13, { type: 'triangle', delay: d, pos: e, range: 170 }); sound.hiss(0.04, f * 1.6, 0.1, { type: 'bandpass', q: 5, delay: d, pos: e, range: 120 }); } break;
    case 'snap': sound.hiss(0.05, 3200, 0.9, { type: 'bandpass', q: 1.2, pos: e, range: 60 }); sound.tone(0.18, 640, 380, 0.4, { type: 'square', top: 2600, pos: e, range: 60 }); sound.tone(0.1, 120, 60, 0.6, { pos: e, range: 60 }); break;
    case 'click2': sound.hiss(0.03, 2800, 0.5, { type: 'bandpass', q: 3, pos: e, range: 26 }); break;
    case 'beep': sound.tone(0.05, 1250 + e.k * 900, 1250 + e.k * 900, 0.05 + e.k * 0.09, { type: 'square', top: 5000 }); break;
    case 'tune': sound.song(0.12, e.n, mine ? null : e); break;
    case 'scream': sound.scream(e, e.id); if (Math.hypot(e.x - me.x, e.z - me.z) < 12) shake = Math.min(1, shake + 0.4); break;
    case 'gut': sound.bite(e); fx.burst({ ...e, y: e.y + 0.2, kind: 'flesh' }, 16); break;
    case 'call': sound.animal(e.kind, e, e.scared, e.mood, e.id); break;
    case 'bite': sound.bite(e); if (e.kind) sound.animal(e.kind, e, false, 'angry', e.id); break;
    case 'stone': sound.stone(e, e.k); fx.burst({ ...e, kind: 'ground' }, 3); break;
    case 'drop': sound.stone(e, 0.35); break;
    case 'throw': if (e.folk) { folk.toss(e.folk); break; } if (!mine) { mates.toss(e.player); break; } sound.swing(); vm.melee(); break;
    case 'round': if (mine) sound.click(0, 0.1); break;
    case 'vomit': {
      const q = w0().players.get(e.player); sound.vomit(mine ? null : { ...e, y: e.y + 1.4 }, !!q?.she); if (mine) { heave = 1.3; shake = Math.min(1, shake + 0.7); hud.sick(); } else mates.retch(e.player); if (e.car && !mine) break;
      spew.start(e, () => { if (mine) { const c = Math.cos(input.yaw), s = Math.sin(input.yaw); return { x: camera.position.x - s * 0.1, y: camera.position.y - 0.13, z: camera.position.z - c * 0.1, dx: -s, dz: -c }; } return { x: e.x + e.dx * 0.42, y: e.y + 1.22, z: e.z + e.dz * 0.42, dx: e.dx, dz: e.dz }; }); break;
    }
    case 'zap': sound.zap(e); rifts.zap(e); fx.burst({ ...e, kind: 'metal' }, 14); if (mine || Math.hypot(e.x - me.x, e.z - me.z) < 4) shake = Math.min(1, shake + 0.5); break;
    case 'fling': sound.hiss(0.7, 300, 0.5, { type: 'bandpass', q: 0.8, end: 1400, pos: e }); fx.matter(e, 'leaf', 16); break;
    case 'track': fx.matter({ ...e, y: e.y + 0.04 }, 'ground', 2, 0.4); if (Math.hypot(e.x - me.x, e.z - me.z) < 14 && Math.random() < 0.3) sound.hiss(0.5, 420, 0.16, { type: 'bandpass', end: 900, pos: e, range: 14 }); break;
    case 'leap': sound.growl(e, true, 'leaper', e.id); sound.hiss(0.3, 700, 0.3, { type: 'bandpass', end: 1500, pos: e, range: 30 }); break;
    case 'hurl': sound.hiss(0.5, 240, 0.5, { type: 'bandpass', end: 1300, pos: e, range: 45 }); break;
    case 'dig': { const st = e.soil === 'stone'; pits.dig(e); for (let i = 0; i < 4; i++) fx.matter({ x: e.x, y: e.y + 0.15 + i * 0.3, z: e.z }, st ? 'concrete' : 'ground', 11, 0.6); fx.matter({ ...e, y: e.y + 0.3 }, st ? 'brick' : 'mud', 12); sound.hiss(0.75, 170, 0.9, { type: 'lowpass', end: 620, pos: e, range: 60 }); sound.tone(0.55, 62, 34, 0.6, { pos: e, range: 60 }); sound.hiss(0.5, st ? 1500 : 700, 0.4, { type: 'bandpass', delay: 0.16, end: 260, pos: e, range: 45 }); if (Math.hypot(e.x - me.x, e.z - me.z) < 14) shake = Math.min(1, shake + 0.25); break; }
    case 'clod': { const st = e.soil === 'stone'; fx.matter(e, st ? 'concrete' : 'ground', e.big ? 30 : 7, 0.5); if (!e.big) { if (st) sound.stone(e, 0.4); else sound.hiss(0.09, 420, 0.2, { end: 160, pos: e, range: 25 }); break; } if (!st) fx.matter(e, 'mud', 12); sound.hiss(0.3, st ? 1300 : 480, 0.9, { end: 110, pos: e, range: 55 }); sound.tone(0.18, 95, 42, 0.6, { pos: e, range: 55 }); if (st) sound.stone(e, 1); if (Math.hypot(e.x - me.x, e.z - me.z) < 2.2) shake = Math.min(1, shake + 0.7); break; }
    case 'pop': sound.hiss(0.5, 900, 1, { end: 90, pos: e, range: 80 }); sound.tone(0.35, 120, 36, 0.6, { pos: e, range: 80 }); fx.burst({ ...e, kind: 'flesh' }, 40); if (Math.hypot(e.x - me.x, e.z - me.z) < 8) shake = 1; break;
    case 'boom': { const big = e.kind !== 'petard' && e.kind !== 'flashbang', d = Math.hypot(e.x - me.x, e.z - me.z); if (e.kind === 'airrocket') darts.hit(e); sound.boom(e, big); fx.blast(e, big); if (d < (big ? 26 : 7)) shake = Math.min(1, shake + (big ? 1.3 - d / 26 : 0.35)); if (e.kind === 'flashbang') dazzle(e, d); break; }
    case 'volley': darts.launch(e); sound.hiss(0.5, 2600, mine ? 0.55 : 0.8, { type: 'bandpass', q: 0.6, end: 500, ...(mine ? {} : { pos: e, range: 320 }) }); sound.tone(0.14, 130, 55, 0.4, mine ? {} : { pos: e, range: 200 }); if (mine) shake = Math.min(1, shake + 0.05); break;
    case 'plane': sound.plane(e); break;
    case 'whoosh': sound.hiss(0.9, 500, 0.7, { end: 1800, pos: e, range: 45 }); sound.hiss(2.2, 900, 0.22, { type: 'bandpass', end: 400, pos: e, range: 30 }); fx.flare(e, 0.35); break;
    case 'fizz': sound.hiss(3.5, 4200, 0.2, { type: 'highpass', pos: e, range: 22 }); break;
    case 'flare': sound.flare(e); fx.burst({ ...e, y: e.y + 0.3, kind: 'metal' }, 18); if (Math.hypot(e.x - me.x, e.z - me.z) < 6) shake = Math.min(1, shake + 0.4); break;
    case 'sizzle': sound.sizzle(e); fx.matter({ ...e, y: e.y + 0.05 }, 'water', 4, 0.5); break;
    case 'fold': sound.fold(e.from); if (mine) { shake = 1; hud.sick(); } break;
    case 'settle': sound.settle(e.kind, e); fx.matter({ ...e, y: e.y + 0.1 }, { acid: 'water', lift: 'leaf' }[e.kind] ?? 'ground', 12, 0.8); break;
    case 'reveal': sound.tone(1.6, 1318, 1312, 0.12, { pos: e, top: 5000 }); sound.tone(1.9, 1976, 1970, 0.06, { pos: e, delay: 0.12, top: 5000 }); break;
    case 'geiger': if (mine) sound.alarm3(); break;
    case 'probe': if (mine) { sound.hiss(0.03, 3400, 0.12, { type: 'bandpass', q: 3 }); [0.25, 0.4, 0.55].forEach((d, i) => sound.tone(0.07, 880 + i * 220, 880 + i * 220, 0.07, { type: 'square', top: 4200, delay: d })); } break;
    case 'quills': for (let i = 0; i < 3; i++) sound.hiss(0.12, 2600, 0.3, { type: 'bandpass', q: 2.5, end: 5200, pos: e, range: 40, delay: i * 0.045 }); break;
    case 'breach': { // Розлом: відкрився, закривається, хтось пройшов
      const far = e.x === undefined ? 1 : Math.hypot(e.x - me.x, e.z - me.z), k = Math.max(0, 1 - far / 900);
      if (e.do === 'pass') { if (mine) { map.pocket = w0().breach?.n ?? map.pocket; input.yaw = e.yaw; eyeY = null; walked = 0; setOpen(null); hud.blind(0.75); shake = 0.9; sound.cross(); } }
      else if (e.do === 'warn') { sound.quake(5, 0.5); shake = Math.max(shake, 0.25); rootbeat.warn(5); } else if (e.do === 'beat') { sound.boom({ x: e.x, y: e.y, z: e.z }, true); sound.quake(1.6, 1); shake = Math.max(shake, 1); rootbeat.hit(); } else if (e.do === 'memo') { [392, 523, 659, 784].forEach((f, i) => sound.tone(2.2, f, f * 0.998, 0.07, { pos: e, delay: i * 0.28, top: 4000, range: 90 })); } else if (e.do === 'cross') { if (far > 2.5) sound.cross(e); } else { sound.rend(inPocket(me.x) ? 1 : k, e.do === 'shut'); if (far < 40 || inPocket(me.x)) shake = Math.max(shake, 0.8); } break; }
    case 'storm': if (e.phase === 'peak' && !inPocket(me.x)) { sound.surge(0.5); sky.flash = 0.6; } break;
    case 'fort': for (let i = 0; i < 3; i++) sound.hiss(0.05, 1500, 0.4, { type: 'bandpass', q: 2, end: 500, pos: e, range: 50, delay: i * 0.22 }); fx.matter(e, 'wood', 6, 0.5); break;
    case 'bash': sound.hiss(0.16, 240, 0.8, { end: 70, pos: e, range: 60 }); sound.tone(0.12, 95, 48, 0.3, { type: 'triangle', pos: e, range: 55 }); fx.matter(e, 'wood', 4, 0.5); break;
    case 'hinge': sound.tone(e.kind === 'gate' ? 0.8 : e.kind === 'window' ? 0.25 : 0.4, e.kind === 'window' ? 470 : 310, 420, 0.05, { type: 'sawtooth', pos: e, range: 25, top: 1500 }); sound.hiss(0.16, 420, 0.4, { end: 120, pos: e, range: 40, delay: e.open ? 0.05 : e.kind === 'gate' ? 0.6 : 0.3 }); break;
    case 'gen': if (e.on) for (let i = 0; i < 4; i++) sound.hiss(0.16, 260, 0.3, { type: 'bandpass', end: 110, pos: e, range: 40, delay: i * 0.17 }); else sound.tone(0.9, 95, 35, 0.2, { type: 'sawtooth', pos: e, range: 35, top: 400 }); break;
    case 'wave': sky.flash = 1; sound.surge(1, me.open < 0.4); shake = Math.min(1.4, shake + (me.open > 0.4 ? 1.4 : 0.55)); if (me.open > 0.4) hud.sick(); break;
    case 'cast': sound.swing(); sound.splash(e, 0.6); break;
    case 'nibble': sound.splash(e, 1); fx.matter({ ...e, y: 0.03 }, 'water', 8, 0.8); break;
    case 'thrash': sound.splash(e, 0.7 + Math.min(1, e.kg / 6)); fx.matter({ ...e, y: 0.05 }, 'water', 8 + Math.min(18, e.kg * 3), 1.1); break;
    case 'landed': sound.splash(e, 1); fx.matter({ ...e, y: 0.05 }, 'water', 16, 1.2); break;
    case 'snap': sound.hiss(0.05, 3200, 0.4, { type: 'bandpass', q: 2 }); sound.hiss(0.25, 900, 0.12, { type: 'bandpass', q: 1.2, end: 300, delay: 0.04 }); break;
    case 'watering': sound.splash(e, 0.5); sound.hiss(0.9, 2600, 0.12, { type: 'bandpass', q: 0.8, pos: e, range: 12 }); fx.matter({ ...e, y: e.y + 0.4 }, 'water', 12, 0.6); break;
    case 'reel': sound.splash(e, 0.8); for (let i = 0; i < 6; i++) sound.hiss(0.02, 2600, 0.1, { type: 'bandpass', q: 3, delay: 0.1 + i * 0.07 }); break;
    case 'hob': sound.hiss(0.5, 2600, 0.12, { type: 'bandpass', q: 1, end: 1300, pos: e }); sound.click?.(); break;
    case 'craftdesk': if (mine) { setOpen('notes'); hud.notes.tab = 'craft'; sound.paper(); } break;
    case 'panel': if (mine) setOpen('inv'); break;
    case 'puff': { for (let i = 0; i < e.n; i++) { const a = e.yaw + (e.n > 1 ? (i / (e.n - 1) - 0.5) * 1.3 : 0); sound.hiss(0.16, 900, 0.7, { end: 160, pos: e, range: 120, delay: i * 0.07 }); sound.tone(0.14, 170, 60, 0.45, { pos: e, range: 120, delay: i * 0.07 }); for (let k = 0; k < 4; k++) fx.smoke(e.x - Math.sin(a) * (1 + k * 0.7), e.y + k * 0.35, e.z - Math.cos(a) * (1 + k * 0.7), '#d8d8d2', 0.3 + k * 0.1, 1.1, 0.5, 0.45); } if (me.vehicle === e.uid) shake = Math.min(1, shake + 0.25); break; }
    case 'claw': { const c = cars.get(e.uid)?.camp; if (c) c.grab = !e.got; sound.clank(e); sound.tone(0.5, e.got ? 190 : 150, e.got ? 120 : 210, 0.08, { type: 'sawtooth', pos: e, range: 30, top: 900 }); if (e.deep) { fx.burst({ ...e, kind: 'ground' }, 12); sound.hiss(1.2, 420, 0.35, { end: 140, pos: e, range: 35 }); } break; }
    case 'study': sound.click(0, 0.14); sound.glide(e); for (const [i, f] of [880, 1100, 1320].entries()) sound.tone(0.09, f, f, 0.05, { pos: e, range: 12, delay: 0.3 + i * 0.16 }); break;
    case 'sat': sound.hiss(0.22, 700, 0.16, { type: 'lowpass', end: 260, pos: e, range: 12 }); if (mine) { input.yaw = e.yaw; input.pitch = e.lie ? 0.5 : e.post === 'arm' ? -0.45 : -0.05; } break;
    case 'slept': if (mine) hud.slept(); break;
    case 'cough': sound.cough(); shake = Math.min(1, shake + 0.4); break;
    case 'bolt': { if (inPocket(me.x)) break; const d = Math.hypot(e.x - me.x, e.z - me.z); bolts.strike(e.x, e.y, e.z, camera.position); sky.bolt = Math.max(sky.bolt ?? 0, e.k * Math.max(0.25, 1 - d / 2600)); sound.thunder(d, me.open < 0.4); if (d < 90) shake = Math.min(1.2, shake + 1 - d / 90); break; }
    case 'labpad': if (mine) { hud.keys.lab(w0(), e.id); setOpen('lock'); sound.key(); } break;
    case 'labopen': sound.open(e, 'metal'); sound.hiss(0.9, 260, 0.45, { type: 'bandpass', end: 120, pos: e, range: 40 }); if (e.code) { sound.code(true); if (mine || open === 'lock') setOpen(null); } break;
    case 'labpower': if (e.x !== undefined) { sound.hiss(2.6, 90, 0.8, { type: 'lowpass', end: 240, pos: e, range: 80 }); sound.rung(0.7); } break;
    case 'keypad': if (mine) { const f = w0().forts.find((q) => q.id === e.id); if (f) { hud.keys.aim(w0(), me, f); setOpen('lock'); sound.key(); } } break;
    case 'locked': if (mine) { sound.code(e.ok); if (e.ok && open === 'lock') setOpen(null); } break;
    case 'asked': if (mine) { sound.click(0, 0.16); hud.say(`${e.name} ${TITLES[e.kind]}. Відповісти: ${binds.name('KeyO')}`); } break; case 'duel': if (mine) { sound.click(0, 0.2); if (e.do === 'start') { setOpen(null); hud.say(`${e.name}: готуйся! До бою ${e.in} секунд`); setTimeout(() => { hud.say('Бій!'); sound.horn?.(); }, e.in * 1000); } else hud.say(e.win ? 'Перемога!' : 'Поразка. Живий, і то добре'); } break;
    case 'fobbeep': if (mine) sound.pager(); break;
    case 'paintbox': if (mine) { const v = w0().vehicles.find((q) => q.uid === e.uid); if (v) { hud.paint.aim(v, Math.atan2(me.x - v.x, me.z - v.z)); setOpen('paint'); sound.click(0, 0.12); } } break;
    case 'rig': if (mine && !open) { setOpen('radio'); sound.click(0, 0.12); } break;
    case 'buzz': sound.buzz(e, e.loud); if (Math.hypot(e.x - me.x, e.z - me.z) < 3) shake = Math.min(1, shake + 0.12); break;
    case 'toot': sound.toot(e, e.kind, e.n); break;
    case 'chirp': sound.chirp(e, e.n, e.loud); break;
    case 'lid': if (/^(door|rear)/.test(e.part)) { sound.carDoor(e, e.open); break; } sound.open(e, 'metal', true); if (!e.open) sound.hiss(0.18, 320, 0.5, { end: 80, pos: e, range: 45, delay: 0.32 }); break;
    case 'window': sound.glide(e); break;
    case 'start': sound.starter(e); break;
    case 'stall': sound.tone(0.7, 80, 30, 0.2, { type: 'sawtooth', pos: e, range: 40, top: 400 }); break;
    case 'map': if (mine) openMap(); break;
    case 'shop': if (mine) { hud.shop.with = e.id; setOpen('trade'); sound.paper(); } break;
    case 'traded': if (mine) { if (e.with) folk.sign(e.with, e.ok); hud.shop.result(e); if (e.ok) sound.coins(); else sound.click(0, 0.1); } break;
    case 'radio': if (mine) { hud.radio(e.text, e.name); sound.transmit(e.id, e.k, e.vol); } break;
    case 'check': if (mine) { sound.click(0.35, 0.12); sound.click(1.75, 0.16); } break;
    case 'rustle': sound.hiss(0.5, 2400, 0.12, { type: 'bandpass', q: 0.6, pos: e }); break;
    case 'forage': if (e.kind === 'bush') { sound.hiss(0.05, 1500, 0.4, { type: 'bandpass', q: 2, pos: e }); fx.matter(e, 'leaf', 14); } else sound.stone(e, 0.5); break;
    case 'ignite': sound.hiss(0.7, 900, 0.22, { end: 2600, pos: e }); break;
    case 'fireout': sound.hiss(1.4, 5200, 0.16, { type: 'highpass', pos: e }); fx.smoke(e.x, e.y + 0.4, e.z, '#8b8883', 0.5, 2.4, 0.9, 0.5); break;
    case 'build': sound.stone(e, 0.9); break;
    case 'snap': sound.break(e, 'wood', 0.5); break;
    case 'sizzle': sound.sizzle(e); break;
    case 'swing': sound.hiss(0.2, 400, 0.2, { type: 'bandpass', end: 900, pos: e }); break;
    case 'hurt': if (mine) { sound.hurt(); shake = Math.min(1, shake + e.dmg / 22); hud.hurt(e.x === undefined ? null : Math.atan2(e.x - me.x, -(e.z - me.z)) + me.yaw); } break;
    case 'say': if (mine) hud.say(e.text); break;
    case 'reload': { const g = w0().heldItem(me), d = g && ITEMS[g.item]; sound.reload(e.dur, !d || !('mag' in (g.att ?? {})) ? null : me.action?.type === 'eject' ? 'eject' : d.size[0] * d.size[1] <= 4 ? 'slide' : 'mag'); break; }
    case 'ramp': sound.tone(3.2, e.open ? 128 : 92, e.open ? 88 : 134, 0.1, { type: 'sawtooth', pos: e, range: 55, top: 620, trem: 7 }); sound.hiss(3.2, 900, 0.07, { type: 'bandpass', q: 1.6, end: e.open ? 620 : 1200, pos: e, range: 40 }); setTimeout(() => sound.clank(e), 3150); break;
    case 'ratchet': for (let i = 0; i < (e.on ? 5 : 1); i++) setTimeout(() => sound.click(0, 0.13), i * 55); break;
    case 'gear': sound.click(0, 0.16); sound.thud(0.12); break;
    case 'empty': case 'click': case 'equip': sound.click(); break;
    case 'pickup': case 'goal': sound.pickup(); break;
    case 'use': sound.use(e.kind); break;
    case 'break': debris.smash(scenery.look(e.id), e); sound.break(e, e.mat, e.kind === 'bush' ? 0.25 : Math.hypot(e.x - me.x, e.z - me.z) < 1.5 ? 0.7 : 1); break;
    case 'glass': fx.matter(e, 'glass', e.big ? 80 : 18); sound.break(e, 'glass', e.big ? 1 : 0.5); break;
    case 'part': sound.break(e, 'metal', 0.6); if (e.lost && !ITEMS[e.part.replace(/[LR]$/, '')]) debris.scrap(cars.scrap(e.uid, e.part), e); break;
    case 'splash': sound.hiss(0.7, 700, 0.4, { type: 'bandpass', q: 0.7, end: 1600, pos: e, range: 40 }); fx.matter(e, 'water', 20, 1.6); break;
    case 'mount': if (e.player && RIDES[e.kind]) { if (RIDES[e.kind].air) { sound.carDoor(e, false); break; } sound.rung(0.5); if (RIDES[e.kind].tank && e.kind === 'moto') sound.starter(e); break; } sound.break(e, 'metal', 0.35); break;
    case 'pop': sound.pop(e); fx.smoke(e.x, e.y, e.z, '#8f8a80', 0.3, 0.9, 0.4, 0.5); break;
    case 'clank': sound.clank(e); break; case 'plugged': sound.tone(0.05, 900, 380, 0.14, { type: 'square', pos: e, range: 16, top: 2600 }); sound.hiss(0.05, 2400, 0.25, { type: 'bandpass', q: 2, pos: e, range: 16, delay: 0.03 }); break; case 'twang': sound.twang(e); break;
    case 'crash': sound.crash(e, e.hit); fx.matter(e, 'metal', Math.min(40, 6 + e.hit * 2)); if (e.mat && e.mat !== 'metal') fx.matter(e, e.mat, 12); if (me.vehicle !== null || RIDES[me.ride?.kind]?.air && Math.hypot(e.x - me.x, e.z - me.z) < 7) shake = Math.min(1, shake + e.hit / 14); break;
    case 'skids': sound.bang(e); fx.smoke(e.x, e.y + 0.2, e.z, '#8f7d5e', 1.4, 1.2, 0.4, 0.2 + e.k * 0.3); if (RIDES[me.ride?.kind]?.air && Math.hypot(e.x - me.x, e.z - me.z) < 6) shake = Math.min(1, shake + 0.1 + e.k * 0.5); break;
    case 'slide': sound.carDoor(e, e.open); if (e.swing) break; sound.hiss(0.45, 420, 0.16, { type: 'bandpass', q: 1.4, end: e.open ? 760 : 300, pos: e, range: 25 }); break;
    case 'spool': sound.starter(e); break;
    case 'thump': if (e.car) { sound.bang(e); fx.matter(e, 'metal', 6); if (me.vehicle !== null && Math.hypot(e.x - me.x, e.z - me.z) < 4) shake = Math.min(1, shake + 0.22); break; } sound.hit(e); fx.burst({ ...e, kind: 'flesh' }, 8); break;
    case 'open': sound.open(e, e.mat, e.big); if (mine && !open) peek(e.uid); break;
    case 'screw': if (mine) sound.screw(); break;
    case 'glug': sound.glug(e, e.what); break;
    case 'tap': sound.tap(e, e.kind); if (e.kind !== 'dry') fx.matter(e, 'water', 10, 1.2); break;
    case 'boil': sound.hiss(3.2, 3800, 0.45, { type: 'highpass', pos: e, range: 45 }); sound.hiss(2, 700, 0.35, { type: 'bandpass', end: 250, pos: e, range: 40 }); for (let i = 0; i < 14; i++) fx.smoke(e.x + (Math.random() - 0.5), e.y + Math.random() * 0.4, e.z + (Math.random() - 0.5), '#e4e8e8', 0.6, 2.2, 1.8, 0.5); break;
    case 'carnews': { const D = Math.hypot(e.x - me.x, e.z - me.z), v = w0().vehicles.find((q) => q.uid === e.uid); if (D > e.range) break; sound.speak('man', 'talk', { weather: 1, army: 2, stalkers: 3, rescue: 4 }[e.id] ?? 0, 0.25 + (v ? deckOf(v).vol : 4) * 0.09, { pos: me.vehicle === e.uid ? undefined : e, range: e.range, band: 1350, delay: 0.2 }); if (D < Math.max(6, e.range * 0.5)) hud.radio(e.text, 'Вісті Зони'); break; }
    case 'enter': sound.hiss(0.22, 700, 0.16, { type: 'bandpass', q: 0.8, end: 260, pos: e, range: 20 }); if (e.player && me.vehicle !== null && !e.ran) { const v = w0().carOf(me); if (v && v.driver === e.player && !carTrouble(v)) sound.starter(); } break;
    case 'death': sound.calm(); setOpen(null); input.setActive(false); conn.save(); break;
  }
}
function mark(hits) {
  let best = null;
  for (const h of hits) { if (!h.kind) continue; fx.burst(h, h.kind === 'flesh' ? 9 : hits.length > 1 ? 3 : 7); if (h.kind === 'flesh') { if (!best) sound.hit(h); best = h.dead ? 'dead' : best === 'dead' ? best : h.head ? 'head' : best ?? 'body'; } }
  if (best) hud.hitmark(best);
}

// ---------- лут ----------
const lootMeshes = new Map(); let lootIn = 0;
function syncLoot(world, x, z) {
  for (const l of world.loot.values()) {
    const near = Math.abs(l.x - x) < 42 && Math.abs(l.z - z) < 42, key = near && itemKey(l.it); let m = lootMeshes.get(l.id); if (near && m && m.userData.key !== key) { scene.remove(m); m = null; } // набоїв поменшало чи побільшало
    if (m) setLevel(m, (m.userData.lv = steady(Math.hypot(l.x - x, l.z - z), m.userData.lv)));
    if (near && !m) { const g = groundMesh(l.it); g.userData.key = key; g.position.set(l.x, l.y, l.z); g.rotation.y = l.rot; scene.add(g); lootMeshes.set(l.id, g); } else if (!near && m) { scene.remove(m); lootMeshes.delete(l.id); }
  }
  for (const [id, g] of lootMeshes) if (!world.loot.has(id)) { scene.remove(g); lootMeshes.delete(id); }
}

// ---------- кадр ----------
const VIEW = (({ x, z }) => ({ x, z, y: map.terrain.height(x, z) }))(map.plan.structs.find((s) => s.type === 'wheel'));
let last = performance.now(), t = 0, eye = PLAYER.eye, eyeY = null, walked = 0, beat = 0, rungAt = 0, fps = 60, heft = 0;
/** Підказка, що сюди можна вилізти: лише коли перешкода справді вища за крок і під руками. */
let edge = { t: 0, word: '' };
function climbWord(w, me) {
  if (me.swim && me.alive && !open) return me.swim === 2 ? '<kbd>Space</kbd>Спливти</span><span class="sub">тримай <kbd>Ctrl</kbd>глибше' : surfaceAt(w, me.x, me.z, me.y) - me.y > 1.2 ? '<kbd>Ctrl</kbd>Пірнути' : '';
  if (!me.alive || open || !me.grounded || me.mantle || me.climb || me.action) return ''; if (--edge.t > 0) return edge.word;
  const L = findLedge(w, me); return (edge = { t: 8, word: L && L.ey - me.y > 0.6 ? `<kbd>Space</kbd>${L.over ? 'Перелізти' : 'Залізти'}` : '' }).word;
}
function surface(me) {
  if (me.on || me.vehicle !== null) return 'road'; if (me.swim || me.y < 0.1) return 'water';
  if (buildingAt(conn.world, me.x, me.z, me.y)) return 'road';
  if ((airIn(conn.world, me.x).snow ?? 0) > 0.3) return 'snow'; return map.isRoad(me.x, me.z) ? 'road' : 'grass';
}
/** Сирени й двигуни, що крутяться без водія. */
let squint = 0, peer = 0, carTick = 0, soar = 0, boxAsk = null; // boxAsk: якому авто вже сказано, яка коробка в налаштуваннях
/** Верхи чи в човні: камера їде із засобом, погляд повертається разом із ним. */
function onRide(w, me, p, dt, s, dx, dy) {
  const S = me.ride, K = RIDES[S.kind], o = (K.rail ? trains : rides).get(S.uid); if (!o) return; o.armed = me.held !== null; if (rideYaw !== null) input.yaw += Math.atan2(Math.sin(o.yaw - rideYaw), Math.cos(o.yaw - rideYaw)); rideYaw = o.yaw; idleLook = Math.abs(dx) + Math.abs(dy) > 0 ? 0 : idleLook + dt;
  if ((o.ramp ? S.seat > 1 : o.pods && S.seat > 3 && S.seat < STAND) && rideSeat !== S.seat && !S.go) { input.yaw = o.yaw + Math.sign(PLACES[S.kind][S.seat][0]) * Math.PI / 2; input.pitch = -0.1; } else if (o.guns && !o.pods && S.seat > 3 && S.seat < STAND && rideSeat !== S.seat) { input.yaw = o.yaw + (S.seat < 8 ? Math.PI : 0); input.pitch = -0.05; } else if (o.guns && mounted(me) && !S.go) { const side = mounted(me), c = o.yaw - side * Math.PI / 2; if (rideSeat !== S.seat) { input.yaw = c; input.pitch = -0.2; } const [a, b] = swivel({ yaw: o.yaw }, side, input.yaw, input.pitch); input.yaw = c + a; input.pitch = b; } rideSeat = S.seat;
  if (K.air && S.seat === 0 && input.flies && !input.keys.has('AltLeft')) { const off = Math.atan2(Math.sin(input.yaw - o.yaw), Math.cos(input.yaw - o.yaw)), k = Math.min(1, dt * 6); input.yaw -= off * k; input.pitch += ((third ? -0.06 : -0.14) - input.pitch) * k; } else if (S.seat === 0 && idleLook > 1.4 && Math.abs(S.v) > 2) { const off = Math.atan2(Math.sin(input.yaw - o.yaw), Math.cos(input.yaw - o.yaw)), k = Math.min(1, dt * 2.2); input.yaw -= off * k; input.pitch += (-0.06 - input.pitch) * k; }
  const B = K.air && S.go && !third ? o.steps?.get(me.id) : null; if (B) { // сідає чи встає: очі йдуть разом із тілом
    o.tilt.localToWorld(camera.position.set(...B.eye)); const dip = Math.sin(Math.PI * B.k), off = Math.atan2(Math.sin(o.yaw + B.turn - input.yaw), Math.cos(o.yaw + B.turn - input.yaw)), k = Math.min(1, dt * 7); input.yaw += off * k; input.pitch += (-0.08 - dip * 0.4 - input.pitch) * k; camera.rotation.set(input.pitch, input.yaw, dip * 0.12 * B.side); return;
  }
  if (third) { const cp = Math.cos(input.pitch - 0.12), L = o.ramp ? 30 : o.guns ? 21 : K.air ? 13 : K.boat ? 7 : 4.2, d = new THREE.Vector3(Math.sin(input.yaw) * cp, -Math.sin(input.pitch - 0.12), Math.cos(input.yaw) * cp), y = p.y + (o.ramp ? 4.6 : o.guns ? 3.4 : K.air ? 2.2 : 1.5), hit = map.col.raycast(p.x, y, p.z, d.x, d.y, d.z, L), l = Math.max(1, hit ? hit.t - 0.3 : L); camera.position.set(p.x + d.x * l, y + d.y * l, p.z + d.z * l); camera.position.y = Math.max(camera.position.y, map.terrain.height(camera.position.x, camera.position.z) + 0.4, 0.4); camera.rotation.set(input.pitch - 0.12, input.yaw, 0); return; }
  if (K.rail) { trains.eye(o, S.seat, K.eye, camera.position); camera.position.y += Math.sin(t * 17) * Math.min(1, Math.abs(o.v) / 9) * 0.006 * opts.shake; camera.rotation.set(input.pitch + (Math.random() - 0.5) * s, input.yaw, 0); return; }
  if (K.air) { // погляд закріплено в кабіні; ззаду він лишається рівним, бо звідти стріляють
    rides.eye(o, S.seat, camera.position, S); if (S.seat >= STAND) camera.position.y -= (me.crouched ? 0.45 : 0) - Math.sin(t * 8) * Math.min(1, (me.pace ?? 0) / 2) * 0.018; const jit = opts.shake * (o.rotor && !o.disc.visible ? 0 : 0.0008 + Math.min(1, Math.abs(S.v) / 55) * 0.0012); camera.position.y += Math.sin(t * 61) * jit; if (S.seat > 1) camera.rotation.set(input.pitch + (Math.random() - 0.5) * s, input.yaw, 0); else { camera.rotation.set(input.pitch + (Math.random() - 0.5) * s, input.yaw - o.yaw, 0); camera.quaternion.premultiply(o.tilt.quaternion).premultiply(o.root.quaternion); } return;
  }
  const rough = K.boat ? Math.sin(t * 5.3) * Math.min(1, Math.abs(S.v) / 9) * 0.02 : Math.sin(t * 23) * Math.min(1, Math.abs(S.v) / 14) * (map.isRoad(p.x, p.z) ? 0.003 : 0.012) * opts.shake; rides.eye(o, S.seat, camera.position); camera.position.y += rough; const q = input.yaw - o.yaw; camera.rotation.set(input.pitch + o.tilt.rotation.x * Math.cos(q) * 0.7 + (Math.random() - 0.5) * s, input.yaw, o.lean * Math.cos(q) * 0.6);
}
function rideSound(w, me, dt) {
  if (RIDES[me.ride.kind].air) { sound.motors.update(w, null, null, mode === 'play'); return sound.road(0, true, 0, 0, false); }
  if (RIDES[me.ride.kind].rail) { sound.motors.update(w, null, null, mode === 'play'); return sound.road(mode === 'play' ? Math.abs(me.ride.v) * 0.5 : 0, true, 0, 0, false); } const S = me.ride, K = RIDES[S.kind], r = w.rides.find((q) => q.uid === S.uid), v = Math.abs(S.v), on = mode === 'play' && !!r, run = on && K.tank && r.on && S.seat >= 0, gear = K.boat ? v / K.max : v < 0.5 ? 0 : ((v / 5.2) % 1) * 0.55 + 0.25 + v / K.max * 0.2; sound.motors.update(w, null, run ? { uid: S.uid, kind: S.kind, k: 0.16 + gear * 0.8, gas: S.pedal ? 0.7 : 0, speed: v } : null, mode === 'play'); sound.road(on && !K.boat ? v * (K.tank ? 0.8 : 0.45) : on ? v * 0.5 : 0, map.isRoad(me.x, me.z), 0, w.weather.film ?? 0, false); if (!on) return;
  const o = rides.get(S.uid); if (o?.dip) { o.dip = false; sound.hiss(0.45, 900, 0.16, { type: 'bandpass', q: 0.8, end: 1700 }); sound.tone(0.12, 170, 130, 0.05, { type: 'triangle' }); fx.matter({ x: me.x, y: 0.1, z: me.z }, 'water', 5, 0.6); }
  if (S.kind === 'bicycle' && v > 0.6 && !S.pedal && (pedalling -= dt * v * 3.2) < 0) { pedalling = 1; sound.click(0, 0.028); } if (S.kind === 'motorboat' && v > 3 && Math.random() < dt * v * 1.6) { const q = o?.yaw ?? S.yaw, k = Math.random() < 0.5 ? -1 : 1; fx.matter({ x: S.x + Math.cos(q) * k * 0.8 - Math.sin(q) * 0.6, y: 0.12, z: S.z - Math.sin(q) * k * 0.8 - Math.cos(q) * 0.6 }, 'water', 3, 1.4); }
}
function hearCars(w, cam, dt) {
  if ((carTick -= dt) > 0) return; carTick += 0.13; if (carTick < 0) carTick = 0; const n = Math.floor(t / 0.13);
  for (const v of w.vehicles) if ((v.heat > 1.3 || (v.boiled && v.heat > 0.95)) && Math.hypot(v.x - cam.x, v.z - cam.z) < 90 && Math.random() < dt * (v.boiled ? 20 : 9)) { const D = VEHICLES[v.type], l = (D.len / 2 - 0.7) * (D.rear ? 1 : -1), side = (Math.random() - 0.5) * 0.9, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw); fx.smoke(v.x + sn * l + cs * side, v.y + 0.95, v.z + cs * l - sn * side, '#e4e8e8', 0.4, 1.6, 1.6, 0.42); } // пара з-під капота
  for (const v of w.vehicles) if (v.house?.gen) { const d = Math.hypot(v.x - cam.x, v.z - cam.z); if (d < 45) sound.idle({ x: v.x + Math.sin(v.yaw) * 2.6, y: v.y + 2, z: v.z + Math.cos(v.yaw) * 2.6 }, 'gen'); }
  for (const v of w.vehicles) if (VEHICLES[v.type].post) { const c = cars.get(v.uid)?.camp; if (c?.moving > 0.12 && Math.hypot(v.x - cam.x, v.z - cam.z) < 30) { const f = 150 + Math.min(1.5, c.moving) * 60; sound.tone(0.18, f, f * 1.01, 0.05, { type: 'sawtooth', pos: { x: v.x, y: v.y + 3, z: v.z }, range: 26, top: 700 }); } } // привід башти й маніпулятора
  for (const r of w.trains) { const d = Math.hypot(r.x - cam.x, r.z - cam.z); if (d > 190) continue; const q = { x: r.x, y: r.y + 1.4, z: r.z }; if (r.on) sound.idle(q, r.kind); if (r.v && n % Math.max(2, Math.round(9.4 / Math.abs(r.v) / 0.13)) === 0) sound.clatter(q, Math.abs(r.v)); }
  for (const r of w.rides) if (r.on && !RIDES[r.kind].air && !MOTORS[r.kind] && conn.me.ride?.uid !== r.uid) { const d = Math.hypot(r.x - cam.x, r.z - cam.z); if (d < 70) sound.idle({ x: r.x, y: r.y + 0.5, z: r.z }, r.kind); }
  for (const v of w.vehicles) { if (!(v.siren > 0) && !(v.idle > 0)) continue; const d = Math.hypot(v.x - cam.x, v.z - cam.z), p = { x: v.x, y: v.y + 0.7, z: v.z }; if (v.siren > 0 && d < 220) sound.wail(p, n); if (v.idle > 0 && v.driver === null && d < 45) { if (Math.random() < 0.3 && !VEHICLES[v.type].electric) { const V = VEHICLES[v.type]; fx.smoke(v.x + Math.sin(v.yaw) * V.len / 2 + Math.cos(v.yaw) * 0.4, v.y + 0.3, v.z + Math.cos(v.yaw) * V.len / 2 - Math.sin(v.yaw) * 0.4, '#9a9a98', 0.12, 1.1, 0.4, 0.2); } } }
}
/** Камера в будці «Чумака»: місце плавно йде за гравцем в осях авто, погляд повертається разом із кузовом. */
let spot0 = null;
function indoors(v, me, dt, moved, s) {
  const m = cars.get(v.uid), R = roomOf(v); if (!m || !R) return; if (carYaw !== null) input.yaw += v.yaw - carYaw; carYaw = v.yaw; const q = me.room, f = R.floor + (q.up ? R.hatch.up : 0), at = (spot0 ??= { x: q.x, y: f, z: q.z }), k = Math.min(1, dt * 18); at.x = lerp(at.x, q.x, k); at.z = lerp(at.z, q.z, k); at.y = lerp(at.y, f, Math.min(1, dt * 9));
  m.root.updateMatrixWorld(true); if (q.post && m.camp) { // екран пульта: камера над прицілом башти або на щоглі маніпулятора
    const T = m.camp.turret, E = ARM.eye, c = Math.cos(input.pitch); camera.position.copy(T ? T.localToWorld(new THREE.Vector3(TURRET.eye[0], TURRET.eye[1] + 0.27, TURRET.eye[2])) : m.body.localToWorld(new THREE.Vector3(E[0], E[1] + 0.05, E[2]))); if (!T) camera.position.add(new THREE.Vector3(-Math.sin(input.yaw) * c, Math.sin(input.pitch), -Math.cos(input.yaw) * c).multiplyScalar(0.2)); camera.rotation.set(input.pitch + (Math.random() - 0.5) * s * 0.4, input.yaw + (Math.random() - 0.5) * s * 0.4, 0); eyeY = null; return;
  }
  camera.position.copy(m.body.localToWorld(new THREE.Vector3(at.x, at.y + eye + Math.abs(Math.sin(vm.bob)) * Math.min(me.pace, 4) * 0.006 * opts.bob, at.z))); const o = input.yaw - v.yaw; camera.rotation.x += v.pitch * Math.cos(o) - v.roll * Math.sin(o); camera.rotation.z += v.roll * Math.cos(o) + v.pitch * Math.sin(o); eyeY = null;
}
/** Що показати на екрані пульта: куди насправді дивиться ствол чи де кисть, де знахідка. */
const V4 = new THREE.Vector3(), onView = (x, y, z, hold) => { V4.set(x, y, z).project(camera); if (V4.z > 1) return null; return hold ? [Math.max(-0.92, Math.min(0.92, V4.x)), Math.max(-0.86, Math.min(0.86, V4.y))] : Math.abs(V4.x) < 1 && Math.abs(V4.y) < 1 ? [V4.x, V4.y] : null; };
function postView(w, me) {
  const v = w.carOf(me), c = v && cars.get(v.uid)?.camp; if (!c) return null;
  if (c.turret) { const [a, b] = c.at, aim = onView(...turretOut(v, a, 0, Math.sin(b) * 120, -Math.cos(b) * 120)); return { kind: 'turret', aim, ok: !!aim && Math.hypot(aim[0], aim[1]) < 0.06, line: '' }; }
  const S = me.spot, t = v.arm && cars.get(v.uid).body.localToWorld(new THREE.Vector3(...v.arm)), d = S && t ? Math.hypot(S.x - t.x, S.z - t.z) : 0; return { kind: 'arm', aim: t && onView(t.x, t.y, t.z), spot: S && onView(S.x, S.y + 0.1, S.z, true), ok: !!S?.ok, line: Math.abs(v.speed) > 0.5 ? 'На ходу маніпулятор складено' : !S ? 'Знахідок поруч не чути' : `${ITEMS[S.n].name}${S.deep ? ', під землею' : ''}: ${S.ok ? 'тримай ЛКМ' : `${d.toFixed(1)} м від кисті`}` };
}
/** Кільце пілота «Ґедзя»: куди впадуть ракети. Суцільне, якщо там є у що влучити. */
function rocketView(w, me) { const q = landing(w, me); return { kind: 'rocket', aim: onView(q.x, q.y, q.z), ok: q.hit, line: '' }; }
const holdable = (me, f) => (me.room ? f.id === 'stove' || (/^rack/.test(f.id) && !!f.ref.att[f.id]) : f.id === 'door' && !!f.ref.att.trunk && !!f.ref.open?.trunk);
function loop(now) {
  requestAnimationFrame(loop); if (opts.maxfps && now - last < 1000 / opts.maxfps - 1.5) return;
  if (!(import.meta.env.DEV && window.__manual)) frame(now); // __manual: кадри по одному для перевірок
}
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now; t += dt; fps = lerp(fps, 1 / Math.max(dt, 0.001), 0.05); frames++; if (governor.step(dt, mode === 'play' ? opts.hold : governor.k < 1 ? opts.hold : 0)) { sharpen(); resize(); } scenery.time.value = t;
  const [dx, dy] = input.takeDelta(); let me = conn.me;
  if (conn.online && conn.state === 'off' && started) { if (serverAt()) { sessionStorage.setItem('shutan-pals', conn.lost); location.reload(); return; } started = false; setMode('menu'); drawMenu(conn.lost); } // з ярлика: чистий старт меню з поясненням
  const go = mode === 'play' || (started && conn.online); // онлайн світ не чекає, поки ти в меню
  if (go) {
    { const g = me.held !== null && hasItem(me, me.held); input.gun = !!g && !!ITEMS[g.item].mag; input.wet = !!me.cheat?.fly; input.water(input.wet || !me.alive ? 0 : me.swim ?? 0); const v = me.vehicle === null ? null : conn.world.carOf(me); input.fly = RIDES[me.ride?.kind]?.air && me.ride.seat === 0; if (input.fly) { input.pace = Math.hypot(me.ride.vx, me.ride.vz); input.steady = me.ride.stab; } input.drive = v?.driver === me.id || input.fly; if (input.drive && v && !!v.man !== (opts.gearbox === 'hand') && boxAsk !== `${v.uid}${opts.gearbox}`) { boxAsk = `${v.uid}${opts.gearbox}`; conn.act({ type: 'cabin', do: 'gearbox', n: opts.gearbox === 'hand' ? 1 : 0 }); } if (!input.drive) boxAsk = null; } input.tick(dt); const I = input.read();
    conn.send(I);
    // Віддача підкидає приціл і частково повертається
    const up = recoil * Math.min(1, dt * 16); recoil -= up; back += up * 0.72; const side = drift * Math.min(1, dt * 16); drift -= side; input.yaw += side; const down = back * Math.min(1, dt * (recoil > 0.004 ? 1.5 : 6)); back -= down; input.pitch = Math.min(1.54, input.pitch + up - down); // постріл підкидає приціл, тоді він сам вертається майже на місце
    for (const e of conn.update(dt)) handle(e);
    for (const [id, g] of lootMeshes) { const l = conn.world.loot.get(id); if (l && (l.fly || g.userData.fly)) { g.position.set(l.x, l.y, l.z); g.rotation.y = l.rot; g.userData.fly = l.fly; } }
    me = conn.me;
  }
  const w = conn.world, p = conn.position(), home = me.room ? w.carOf(me) : null, car = me.vehicle === null || home ? null : w.carOf(me); if (car) lastCar = car; else if (!home) carYaw = null; if (lastCar && !w.vehicles.includes(lastCar)) lastCar = null;
  if (car && conn.online) for (const q of w.players.values()) if (q !== me && (q.on?.uid === car.uid || (q.room && q.vehicle === car.uid))) { q.x += p.x - car.x; q.y += p.y - car.y; q.z += p.z - car.z; } // своє авто намальовано між кроками, тож і ті, хто на ньому
  { const o = me.alive ? underfoot(w, me) : null; if (o && deckYaw?.uid === o.uid) input.yaw += Math.atan2(Math.sin(o.yaw - deckYaw.yaw), Math.cos(o.yaw - deckYaw.yaw)); deckYaw = o && { uid: o.uid, yaw: o.yaw }; } // стоїть на авто: погляд повертається разом із ним
  const st = w.weaponOf(me), view = me.held === null && !car && me.gear.carry ? ITEMS[me.gear.carry.item].view ?? 0 : 0, zoom = view || (me.held !== null && st.mag ? Math.max(1.32, st.zoom * (st.zoom > 1 ? 1.15 : 1.32)) : 1), scoped = vm.scope && vm.ads > 0.82 && (me.held !== null || view > 0) && (view > 4 ? 'twin' : view ? 'glass' : true);
  scenery.sync(w); cars.trial = open === 'paint' ? hud.paint.trial : null; cars.update(w, camera.position, dt, car ? p : null, car?.uid, !third, me.id);
  if (mode === 'menu' && !started) {
    // Титульний краєвид: село на острові або парк із колесом у Прип'яті
    const v = VIEW, a = t * 0.03 + 2.2, R = 75, x = v.x + Math.cos(a) * R, z = v.z + Math.sin(a) * R; map.focus([v], 2);
    camera.position.set(x, map.terrain.height(x, z) + 24, z); camera.lookAt(v.x, v.y + 11, v.z); camera.fov = 60; sky.ice = sky.root = false; sky.update(19.1, v, t);
  } else {
    const dead = !me.alive; eye = lerp(eye, dead ? 0.25 : eyeOf(me), Math.min(1, dt * (dead || me.prone || eye < 0.8 ? 5 : 11))); { const q = dead || me.climb || me.mantle ? 0 : 1, k = Math.min(1, dt * 14); tip = lerp(tip, (me.lean ?? 0) * q, k); nose = lerp(nose, (me.bow ?? 0) * q, k); }
    if (eyeY === null || Math.abs(p.y - eyeY) > 1.2 || !me.grounded || me.on) eyeY = p.y; else eyeY = lerp(eyeY, p.y, Math.min(1, dt * 16));
    if (heave > 0) { heave -= dt; if (!dead) input.pitch += (-0.8 - Math.max(0, Math.sin((1.3 - heave) * 7.5)) * 0.16 - input.pitch) * Math.min(1, dt * 7); } // нахиляється, коли блює
    const tipsy = dead ? 0 : Math.max(0, (me.ills.drunk ?? 0) - 15) / 85; if (tipsy && !open) { input.yaw += (Math.sin(t * 0.9) + Math.sin(t * 0.37 + 2) * 0.8) * tipsy * 0.11 * dt; input.pitch = Math.max(-1.5, Math.min(1.5, input.pitch + Math.sin(t * 0.71 + 1) * tipsy * 0.07 * dt)); } // хміль веде погляд, а з ним і приціл
    const hang = me.mantle && !dead ? Math.sin(Math.min(1, me.mantle.t / me.mantle.dur) * Math.PI) : 0; heft = lerp(heft, hang, Math.min(1, dt * 14));
    shake = Math.max(0, shake - dt * 3); const s = shake * shake * 0.05 * opts.shake, bob = me.grounded && !input.aiming ? Math.min(me.pace, 6) * 0.006 * opts.bob : 0;
    const crawl = vm.crawling * opts.bob, side = tip * PLAYER.lean + Math.sin(vm.stroke) * 0.035 * crawl, ahead = bowReach(nose); /* повзе: тіло перевалюється з ліктя на лікоть */ camera.position.set(p.x + Math.cos(input.yaw) * side - Math.sin(input.yaw) * ahead, eyeY + eye + Math.abs(Math.sin(vm.bob)) * bob * (1 - vm.crawling) + Math.abs(Math.cos(vm.stroke)) * 0.022 * crawl, p.z - Math.sin(input.yaw) * side - Math.cos(input.yaw) * ahead); camera.rotation.set(input.pitch - heft * 0.12 * opts.bob + (Math.random() - 0.5) * s, input.yaw + (Math.random() - 0.5) * s, heft * 0.05 * opts.bob + (dead ? 0.9 : (me.down > 0 ? 0.16 + Math.sin(t * 0.8) * 0.05 : 0) - tip * 0.2 - Math.sin(vm.stroke) * 0.03 * crawl + Math.sin(t * 0.63) * tipsy * 0.13) + (Math.random() - 0.5) * s);
    if (dead) { // зверху видно своє тіло; під дахом камера не вилазить крізь нього
      const b = w.zombies.find((z) => z.body?.who === me.id && Math.abs(z.x - p.x) < 4 && Math.abs(z.z - p.z) < 4); if (b) { const top = map.col.raycast(b.x, b.y + 0.5, b.z, 0, 1, 0, 3.2), h = Math.max(0.9, (top ? top.t : 3.2) - 0.15); soar = Math.min(1, soar + dt * 0.7); const k = soar * soar * (3 - 2 * soar); camera.position.set(b.x + Math.sin(b.yaw) * 0.9, b.y + 0.5 + h * k, b.z + Math.cos(b.yaw) * 0.9); camera.rotation.set(-1.45, b.yaw + t * 0.02, 0); }
    } else soar = 0;
    if (car) { // огляд з машини повертається разом з кузовом
      if (carYaw !== null) input.yaw += car.yaw - carYaw; carYaw = car.yaw; sway.lag = (sway.lag ?? 0) * Math.exp(-dt * 9) - Math.max(-2, Math.min(2, car.w ?? 0)) * dt * opts.shake; idleLook = Math.abs(dx) + Math.abs(dy) > 0 ? 0 : idleLook + dt;
      if (idleLook > 1.4 && Math.abs(car.speed) > 2 && !seatOf(car.type, me.seat).stand) { const fwd = -(Math.sin(car.yaw) * car.vx + Math.cos(car.yaw) * car.vz), slide = fwd > 4 ? Math.max(-0.35, Math.min(0.35, Math.atan2(car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw), fwd) * 0.6)) : 0, aim = car.yaw - slide, /* у заносі погляд тягнеться туди, куди авто справді їде */ off = Math.atan2(Math.sin(input.yaw - aim), Math.cos(input.yaw - aim)), k = Math.min(1, dt * 2.2); input.yaw -= off * k; input.pitch += (-0.04 - input.pitch) * k; }
      const m = cars.get(car.uid), D = VEHICLES[car.type];
      const B = lurch(car, dt); if (me.board) ride(car, dt, s); else if (!third) { const to = spotOf(car, me), at = me.aisle ? (spot1 ??= [...to]) : to; if (me.aisle) at.forEach((q, i) => { at[i] = lerp(q, to[i], Math.min(1, dt * 18)); }); else spot1 = null; const step = me.aisle ? Math.abs(Math.sin(vm.bob)) * Math.min(me.pace, 4) * 0.006 * opts.bob : 0; camera.position.copy(m.body.localToWorld(new THREE.Vector3(at[0] + B.x, at[1] + step + B.y + B.jit - Math.abs(B.x) * 0.25, at[2] + B.z))); const o = input.yaw - car.yaw; camera.rotation.set(input.pitch + car.pitch * Math.cos(o) + (Math.random() - 0.5) * s, input.yaw + (third ? 0 : sway.lag), car.roll * Math.cos(o) - B.x * 0.32 * Math.cos(o)); }
      else { const cp = Math.cos(input.pitch - 0.12), dir = new THREE.Vector3(Math.sin(input.yaw) * cp, -Math.sin(input.pitch - 0.12), Math.cos(input.yaw) * cp), y = p.y + D.h * 0.95, hit = map.col.raycast(p.x, y, p.z, dir.x, dir.y, dir.z, D.len * 1.55), l = Math.max(1.5, (hit ? hit.t - 0.3 : D.len * 1.55)); camera.position.set(p.x + dir.x * l, y + dir.y * l, p.z + dir.z * l); camera.position.y = Math.max(camera.position.y, map.terrain.height(camera.position.x, camera.position.z) + 0.4); camera.rotation.set(input.pitch - 0.12, input.yaw, 0); }
      if (car.hp < 30 && car.driver !== null && Math.random() < dt * 9) { const q = m.body.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.95, m.lampAt[2] + 0.5)); fx.smoke(q.x, q.y, q.z, car.hp < 12 ? '#1c1b1a' : '#8f8c86', 0.35, 1.6, 1.3, 0.45); }
      const S = grip(w, car), wheel = (back = 0) => m.root.localToWorld(new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * D.track / 2, 0.12, D.base / 2 + back)), run = Math.abs(car.speed);
      if (S.paved && S.film > 0.25 && run > 5 && Math.random() < dt * (10 + run) * S.film) { const q = wheel(0.35); fx.smoke(q.x, q.y, q.z, '#c3ccd1', 0.3 + run * 0.02, 0.7, 0.9 + run * 0.05, 0.22 + car.float * 0.2); } // водяний пил
      if (!S.paved && S.soft > 0.35 && run > 3 && Math.random() < dt * 18) { const q = wheel(0.25); fx.matter({ x: q.x, y: q.y, z: q.z, dx: Math.sin(car.yaw), dz: Math.cos(car.yaw), vx: car.vx, vz: car.vz }, 'mud', 3, 3.5); } // грудки з-під коліс
      if (run > 5 && !S.paved && S.film < 0.3 && Math.random() < dt * 14) { const q = m.root.localToWorld(new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * D.track / 2, 0.15, D.base / 2 + 0.3)); fx.smoke(q.x, q.y, q.z, '#8f7d5e', 0.4, 1.2, 0.4, 0.3); }
    }
    if (home && !dead) indoors(home, me, dt, dx || dy, s); else if (!home) spot0 = null;
    if (!car && me.board && !dead) { const v = w.vehicles.find((q) => q.uid === me.board.car); if (v && cars.get(v.uid)) ride(v, dt, s); }
    scrape(w, dt); veins.update(w, camera.position, dt, performance.now() / 1000); trains.update(w, camera.position, dt, 1 - sky.day, RAILFX); booms.update(w, camera.position, dt); darts.update(dt); rides.update(w, camera.position, dt, t, me, p, third, cars); rides.load(w, cars, car?.uid, camera); { const q = !car && !dead ? rides.shift(w, me.on, p) : null; if (q) { camera.position.x += q[0]; camera.position.y += q[1]; camera.position.z += q[2]; } } tows.update(w, camera.position, cars, me, p, input.yaw); wires.update(w, camera.position, me, p, input.yaw); if (me.ride && !dead) onRide(w, me, p, dt, s, dx, dy); else { rideYaw = null; rideSeat = null; } if (!me.board && boarded) { settle(me.id); boarded = false; eyeY = null; }
    { const own = RIDES[me.ride?.kind]?.air ? w.rides.find((r) => r.uid === me.ride.uid) : null, on = go && mode === 'play'; flight.update(w, me, own ? rides.get(own.uid) : null, third, camera.position, dt, on); rotors.update(w, own, !third && me.alive, camera.position, on); }
    if (me.ride && me.alive) rideSound(w, me, dt); else { const on = !!car && mode === 'play' && me.alive; sound.motors.update(w, on ? car : null, null, mode === 'play' && me.alive); if (on) { const S = grip(w, car); const rub = Math.max((car.skid ?? 0) * Math.min(1, Math.hypot(car.vx, car.vz) / 5), car.spinout ?? 0); sound.road(Math.abs(car.speed), S.paved, S.paved ? rub : 0, S.film, !third, S.paved ? rub * S.film * 0.6 : rub); } else sound.road(0, true, 0, 0, false); }
    const base = opts.fov * Math.PI / 360, fov = lerp(opts.fov, Math.atan(Math.tan(base) / zoom) * 360 / Math.PI, vm.ads) + (!opts.widen ? 0 : car ? 14 * (1 - Math.exp(-Math.abs(car.speed) / 22)) : me.pace > 5 ? 4 : 0); squint = lerp(squint, input.squint && me.alive ? 1 : 0, Math.min(1, dt * 9)); if (squint < 0.002) squint = 0; peer = lerp(peer, atPost(me) && me.alive && input.ads ? 1 : 0, Math.min(1, dt * 9)); const near = (1 + squint * lerp(0.6, 0.25, vm.ads)) * (1 + peer * (me.spot !== undefined && !w.carOf(me)?.tur ? 1 : 3.2)); /* примружився: трохи ближче */ camera.fov = lerp(camera.fov, Math.atan(Math.tan(fov * Math.PI / 360) / near) * 360 / Math.PI, Math.min(1, dt * 12)); input.zoom = lerp(1, 1 / zoom, vm.ads) / near;
    pits.update(dt); spew.update(dt); sky.under = lerp(sky.under, down, Math.min(1, dt * 2.5)); sky.flash = Math.max(0, (sky.flash ?? 0) - dt * 0.9); sky.ice = inPocket(p.x); sky.root = sky.ice && kindAt(p.x) === 'root'; sky.beat = rootbeat.k; sky.update(w.hour, p, t, airIn(w, p.x), w.storm.k); seasons.update(w, p, t); tracks.update(w, p, t); press.update(w, p, t); bolts.update(dt);
    if (me.climb) { if (Math.floor(me.y / 0.31) !== rungAt) { rungAt = Math.floor(me.y / 0.31); if (mode === 'play') sound.rung(me.pace > 2 ? 1 : 0.6); } }
    else if (mode === 'play' && me.grounded && me.pace > 0.5 && !me.ride) { walked += me.pace * dt; if (walked > (me.pace > 5 ? 2.5 : 1.75)) { walked = 0; sound.step(surface(me), me.prone ? 0.2 : me.crouched ? 0.35 : me.pace > 5 ? 1.3 : 0.8); } }
    if (me.alive && me.hp < 30 && mode === 'play' && (beat -= dt) < 0) { beat = 0.6 + me.hp / 45; sound.heart(); }
  }
  posing(w);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (conn.online) { const l = voice.update(w, me, conn.who); hud.voice(voice.on, l, me.air ? mhz(me.air.f) : '', voice.mode === 'open' && voice.state === 'ready'); }
  radio.update(w, car && !third ? car.uid : null, started, dt, !go); clip(w, me, car, third, dt);
  sound.whisper(started && mode === 'play' && me.alive ? me.psy ?? 0 : 0, dt); sound.ear = { x: p.x, z: p.z, yaw: input.yaw }; sound.wall ??= (q) => { const e = sound.ear, m = conn.me; return !w0().map.col.clear(q.x, (q.y ?? m.y) + 1.4, q.z, e.x, m.y + 1.6, e.z); }; const roof = !!buildingAt(w, p.x, p.z, p.y); sound.ambience(t, started && inPocket(p.x) ? 0 : 1 - sky.day, started ? airIn(w, p.x).rain : 0, roof || (!!car && !third) || (!!home && !me.room.up), started ? extra.near ?? 0 : 0, car && mode === 'play' && map.isRoad(car.x, car.z) ? (car.skid ?? 0) * 0.45 : 0, started && inPocket(p.x) ? -1 : w.weather.wind ?? 0.2);
  sound.air(started && mode === 'play' && me.alive ? me.air : null); const worn = wornStats(me), lens = started && me.alive && vm.scope && vm.ads > 0.82 && me.held !== null && mode === 'play' ? ITEMS[vm.att.optic?.item]?.sees : null, nv = lens === 'heat' ? 4 : lens === 'night' ? 3 : started && me.alive && me.nv ? worn.nv || 0 : 0; if (lens === 'heat' || warm.size) heatSight(lens === 'heat', dt); sound.keen = !!worn.hear; sound.muff = started ? muffOf(me) : 0; sound.mask(started && mode === 'play' && me.alive && ['gasmask', 'hosemask', 'panomask', 'rebreather'].includes(me.gear.face?.item) ? 1.6 - worn.breath : 0, dt, me.pace ?? 0);
  if (nv !== seeing) { seeing = nv; const [ex, am] = NV[nv]; amp.intensity = am; for (const k of [1, 2, 3, 4]) { renderer.domElement.classList.toggle(`nv${k}`, nv === k); document.body.classList.toggle(`nvon${k}`, nv === k); } }
  renderer.toneMappingExposure = NV[seeing][0] * opts.bright;
  { const B = started && me.alive && !car ? me.beam : null; if (B) { const o = BEAM_AT[B.at]; torch.position.set(...o); torch.distance = B.range; torch.angle = B.angle; torch.color.set(B.tint); torch.intensity = B.low && Math.sin(t * 31) * Math.sin(t * 7.3) > 0.55 ? B.power * 0.15 : B.power; } else torch.intensity = 0; } scenery.water.position.y = Math.sin(t * 0.5) * 0.04;
  if (scenery.grass.beds !== w.beds || scenery.grass.bedCount !== w.beds.length) { scenery.grass.beds = w.beds; scenery.grass.bedCount = w.beds.length; scenery.grass.last = null; }
  lod.k = opts.lod * Math.max(0.7, Math.min(1.6, innerHeight * renderer.getPixelRatio() / 1080)) * 2 ** Math.round(Math.log2(Math.max(1, Math.tan(opts.fov * Math.PI / 360) / Math.tan(camera.fov * Math.PI / 360)))); // у приціл далеке видно ближче
  scenery.update(camera.position); const glassy = opts.mirror && started && mode === 'play' && me.alive && car && !third && !me.board ? cars.get(car.uid) : null, deck = opts.mirror && started && mode === 'play' && me.alive && !third && me.ride?.seat < 2 && !me.ride.go ? rides.items.get(me.ride.uid) : null, wing = deck?.mirrors ? deck : null, f0 = camera.getWorldDirection(new THREE.Vector3()); if (glassy || wing) f0.set(0, 0, 0); /* у дзеркалах видно й тих, хто позаду */ zombies.update(w, { x: camera.position.x, z: camera.position.z, fx: f0.x, fz: f0.z }, go ? dt : 0, t); folk.update(w, { x: camera.position.x, y: camera.position.y, z: camera.position.z, fx: f0.x, fz: f0.z }, go ? dt : 0, t); animals.update(w, { x: camera.position.x, z: camera.position.z, fx: f0.x, fz: f0.z }, go ? dt : 0, t); extra.update(w, camera.position, dt, t, fx); events.update(w, camera.position, go ? dt : 0, t, fx, sound); mates.update(w, conn.id, camera.position, go ? dt : 0, t); for (const [id, m] of mates.map) { const q = w.players.get(id), d = q?.on?.k === 'r' ? rides.shift(w, q.on, q) : null; if (d) { m.root.position.x += d[0]; m.root.position.y += d[1]; m.root.position.z += d[2]; } } hud.mapv.mates = conn.online ? conn.who.filter((q) => q.id !== conn.id) : null; base.update(w, camera.position, go ? dt : 0, t, fx, sound, me); if (go) hearCars(w, camera.position, dt); down = extra.cellar(camera.position, dt, t); sky.deep = labs.update(w, camera.position, dt, t); lamps.update(camera, dt, 1 - sky.day, labs.lights.some((q) => q.intensity > 0 && labs.deep > 0.02)); sky.lit = labs.on; sky.wet = deeps.update(w, me, { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: input.yaw }, dt, sound, started && mode === 'play'); sky.clear = deeps.clear; down = Math.max(down, sky.deep); rifts.update(w, camera.position, sky, dt, t, camera.fov, renderer.domElement.height); breaches.update(w, camera.position, dt, t, sky.day, renderer.domElement.height / Math.tan(camera.fov * Math.PI / 360) / 2); sound.breach(started && mode === 'play' ? breaches.near : 0, started && mode === 'play' && inPocket(p.x), w.breach?.phase === 'closing', dt); { const on = started && mode === 'play' && me.alive; sound.howl(HOWLERS, on && map.zone && !inPocket(p.x) && (w.storm.phase === 'warn' || (w.storm.phase === 'peak' && w.storm.t > RIFT.peak - 5)) ? 1 : 0, sky.deep || down > 0.5 ? 0.1 : roof ? 0.45 : car ? 0.65 : 1); sound.rifts(on && !car ? rifts.near : QUIET, on && meterOf(me) ? 0.35 + (me.dose ?? 0) * 34 : null, on && !inPocket(p.x) ? w.storm.k * (roof ? 0.45 : 1) : 0, dt, on && me.riftKind === 'hush' && me.rift !== null, on && me.hum > 0 && BEEPS[me.gear.carry?.item] ? { k: me.hum, f: BEEPS[me.gear.carry.item] } : null); drawScan(me, on, t, map); } fx.update(dt); debris.update(go ? dt : 0, sound);
  if ((lootIn -= dt) < 0) { lootIn = 0.15; syncLoot(w, camera.position.x, camera.position.z); }

  if (frames % shadowEvery === 0) renderer.shadowMap.needsUpdate = true; renderer.info.reset(); mirrors.render(glassy ?? wing, glassy ? car.uid : me.ride?.uid, camera, glassy ? glassy.men[me.seat]?.root : rides.men.get(me.id)?.root); post.render(scene, camera, sky); if (pane) post.hole(pane, camera);
  const shooter = !!car && !third && !!gunner(w, me) && (me.held !== null || !!me.gear.carry || ['rounds', 'reload', 'eject', 'check', 'unjam'].includes(me.action?.type)); if (started && me.alive && (!car || shooter) && !me.board && open !== 'paint' && !gripping(me) && !mounted(me) && !atPost(me) && !me.ride?.go && !(me.ride && (third || (me.ride.seat === 0 && me.ride.pedal)))) {
    const chore = choreOf(me.action) ?? gestOf(me); vm.set(me.climb || me.mantle || me.swim === 2 || (me.swim && me.pace > 0.35 && !me.action && !input.raised) ? null : chore ? choreItem(me, chore) : me.action?.type === 'use' ? hasItem(me, me.action.uid) : me.action?.type === 'rounds' ? hasItem(me, me.action.uid) : me.gear.carry ?? w.heldItem(me), me.gear); vm.update(go ? dt : 0, me, { dx, dy, ads: input.aiming, low: input.gun && !input.raised, cam: camera }, sky, camera.aspect);
    extra.tip = vm.tip ? vm.toWorld(vm.tip, camera) : null; { const A = me.action, r = A?.type === 'fish' && A.reeling ? A.fight ? 9 + A.fight.pull * 8 : 7 : 0; if (r && (reelIn -= dt * r) < 0) { reelIn = 1; sound.hiss(0.014, 2300 + (A.fight?.pull ?? 0) * 1500, 0.07, { type: 'bandpass', q: 4 }); } }
    renderer.clearDepth(); renderer.render(vm.scene, vm.cam);
  }
  if (opts.stats && frames % 15 === 0) { const R = renderer.info.render; meter.textContent = `${Math.round(fps)} к/с${opts.stats > 1 ? `, кадр ${(1000 / fps).toFixed(1)} мс, ${renderer.domElement.width}×${renderer.domElement.height}\nтрикутників ${Math.round(R.triangles / 1000)} тис., викликів ${R.calls}${lod.waiting ? `\nспрощую моделей: ${lod.waiting}` : ''}` : ''}`; }
  if (mode === 'play') {
    if (conn.full && !fullUp) { fullUp = true; hud.say('Браузер не дає зберегти гру: сховище повне або вимкнене. Зітри зайву гру в меню'); }
    if (open === 'mates') { hud.mates.done = () => setOpen(null); hud.mates.update(w, me); }
    if ((open === 'lock' || open === 'fob') && !hud.keys.update(w, me)) setOpen(null);
    if (open === 'car' && !car) setOpen(null); if (open === 'paint' && !hud.paint.update(w, me, dt)) setOpen(null);
    if (open === 'trade' && !vendorNear(w, me, hud.shop.with)) setOpen(null); // відійшов від прилавка
    const f = me.alive && !open && !car && !me.climb && !me.mantle && !me.board && !me.ride ? w.findInteract(me) : null, name = (l) => `${ITEMS[l.it.item].name}${l.it.item === 'fishtrap' ? l.it.catch ? ': щось є' : l.it.set > 0 ? ': чекає' : '' : l.it.item === 'snare' ? l.it.caught ? ': є здобич' : l.it.sprung ? ': порожнє' : l.it.set > 0 ? ': чекає' : '' : ''}${l.it.count > 1 ? ` (${l.it.count})` : ''}`;
    const mix = f?.kind === 'loot' ? combos(w, me, f.ref.it)[0] : null;
    const chair = car && !open && !third && !me.board && !me.action && me.held === null ? [w.findInteract(me)?.seat].find((q) => q && (q === 'room' || car.driver !== me.id)) : null;
    const prompt = chair === 'room' ? '<kbd>E</kbd>Перейти у відсік' : chair ? `<kbd>E</kbd>Пересісти: ${seatOf(car.type, chair).name}` : me.swim === 2 && f?.kind === 'pond' ? '' : me.haul ? '<kbd>E</kbd>Відпустити' : f?.kind === 'mate' ? `<kbd>E</kbd>Поставити на ноги: ${esc(f.ref.name ?? 'друг')}${has(me, 'bandage') ? '' : ', без бинта рана кровитиме'}</span><span class="sub">тримай <kbd>E</kbd>тягти в укриття` : me.action?.type === 'fish' ? me.action.fight ? '' : `<kbd>E</kbd>${me.action.on ? 'Підсікти!' : 'Змотати вудку'}${me.action.spin && !me.action.on ? '</span><span class="sub">тримай ЛКМ: вести блешню' : ''}` : !f ? me.wire ? `Дроту лишилося ${Math.floor(leftOf(w, me))} м` : climbWord(w, me) : f.kind === 'car' && f.ref.att.seat === null ? `<kbd>Tab</kbd>Збирати: ${VEHICLES[f.ref.type].name}` : `<kbd>E</kbd>${f.kind === 'folk' ? TRADERS[f.ref.kind] && !f.ref.man ? `Торгувати: ${f.ref.name}, ${TRADERS[f.ref.kind].name.toLowerCase()}` : `Поговорити: ${f.ref.name}${f.ref.side ? `, ${SIDES[f.ref.side].one.toLowerCase()}` : ''}` : f.kind === 'loot' && f.ref.it.armed ? trapWord(f.ref.it, me) : f.kind === 'ride' ? rideWord(f.ref, me, w) : f.kind === 'heli' ? heliWord(me, f) : f.kind === 'camper' ? roomWord(w, me, f) : f.kind === 'gunrack' ? gunWord(f) : f.kind === 'wheel' ? wheelWord(me, f) : f.kind === 'tow' ? towWord(w, me, f) : f.kind === 'wire' ? wireWord(w, me, f) : f.kind === 'vault' ? 'Спільна скриня фракції' : f.kind === 'bank' ? 'Особистий сховок' : f.kind === 'leaf' ? (f.ref.shut ? 'Відчинити двері' : 'Зачинити двері') : f.kind === 'window' ? (w.boarded(f.ref.pane) ? 'Вікно забите дошками' : f.ref.open ? 'Зачинити вікно' : atLatch(me, f.ref) ? 'Відчинити вікно' : 'Вікно зачинене зсередини') : f.kind === 'mend' ? mendLine(w, me, f.ref) : f.kind === 'lab' ? labWord(w, me, f.ref) : f.kind === 'fort' ? `${fortWord(w, f.ref)}${ours(w, f.ref) ? `</span><span class="sub">тримай <kbd>E</kbd>розібрати` : ''}` : f.kind === 'lock' ? f.ref.lock === 'new' ? 'Кодовий замок: задати код' : 'Кодовий замок' : f.kind === 'ward' ? 'Приватна територія: набрати код' : f.kind === 'crate' ? `Відкрити: ${f.ref.name.toLowerCase()}` : f.kind === 'animal' ? `Розібрати: ${SPECIES[f.ref.type].name}` : f.kind === 'body' ? `Обшукати: ${f.ref.body ? bodyName(f.ref, me) : `${f.ref.name ?? KINDS[f.ref.kind].name}, ${jobName(f.ref)}`}${f.ref.side || f.ref.body ? '' : '</span><span class="sub">тримай <kbd>E</kbd>розібрати ножем'}` : f.kind === 'fire' && f.ref.gas ? `${hobWord(f.ref)}</span><span class="sub">тримай <kbd>E</kbd>балон, посуд` : f.kind === 'fire' ? `${f.ref.fuel > 0 ? w.rawFood(me) ? `Смажити: ${ITEMS[w.rawFood(me).item].name}` : 'Підкинути у вогонь' : 'Розпалити'}</span><span class="sub">тримай <kbd>E</kbd>посуд, модулі, каміння` : f.kind === 'bush' ? w.pickedOf(f.ref.id) >= FORAGE.bush.max ? 'Кущ обламано' : 'Зламати палицю' : f.kind === 'rock' ? w.pickedOf(f.ref.id) >= FORAGE.rock.max ? 'Дрібного каміння вже немає' : 'Набрати каміння' : f.kind === 'stash' ? `Копати: ${STASHES[f.ref.kind].name.toLowerCase()}` : f.kind === 'memo' ? `Торкнутися каменя пам'яті: ${EPOCHS[f.ref.i].name.toLowerCase()}` : f.kind === 'yard' ? yardAction(w, me, f.ref).text : f.kind === 'plot' ? plotAction(me, f.ref.bed, f.ref.i, airAt(w) < 1).text : f.kind === 'wild' ? `Зібрати: ${ITEMS[f.ref.item].name.toLowerCase()}` : isFruit(f.kind) ? w.bare(f.ref.id) ? 'Плоди вже зібрано' : `Зірвати: ${ITEMS[FORAGE[f.kind].item].name.toLowerCase()}` : f.kind === 'well' ? (w.canFill(me) ? 'Набрати води' : 'Пити з криниці') : f.kind === 'bed' ? me.sit ? 'Заснути тут</span><span class="sub"><kbd>W</kbd>встати' : REST[f.ref.kind].lie ? 'Лягти спати' : 'Сісти' : f.kind === 'pond' && ITEMS[me.gear.carry?.item]?.test ? 'Закинути вудку' : f.kind === 'pond' ? (true ? has(me, 'chlorine') ? 'Знезаразити воду й напитися' : 'Напитися: вода брудна' : 'Морська вода солона') : f.kind === 'ladder' ? 'Лізти драбиною</span><span class="sub"><kbd>W</kbd>вгору <kbd>S</kbd>вниз <kbd>Пробіл</kbd>відпустити' : f.kind === 'box' ? `${w.boxes.has(f.ref.id) ? 'Відчинити' : 'Обшукати'}: ${boxTitle(f.ref)}${TAPS[f.ref.kind] && !f.ref.ruin ? '</span><span class="sub">тримай <kbd>E</kbd>відкрити кран' : ''}${mendable(w, me, f.ref) ? `</span><span class="sub">тримай <kbd>E</kbd>${mendLine(w, me, f.ref, ': ')}` : ''}` : f.kind === 'tap' ? `${TAPS[f.ref.kind]}: ${w.canFill(me) ? 'набрати води' : 'напитися'}` : f.kind === 'pump' ? 'Заправити авто поруч' : f.kind === 'port' ? portWord(me, f) : f.kind === 'car' ? carWord(f) : `${ITEMS[f.ref.it.item].kind === 'box' ? 'Відкрити: ' : ''}${name(f.ref)}</span><span class="sub">тримай <kbd>E</kbd>в руки${mix ? ` <kbd>Q</kbd>${mix.ok ? mix.name : `${mix.name}. ${mix.why}`}` : ''}`}`; hud.$('prompt').style.setProperty('--hold', Math.max(holdKey(dt), holdLoad(dt)));
    const spot = me.alive && !open && !car && !home && !me.action && !me.ride ? aimPart(w, me) : null, job = spot && !barred(me, spot.v) ? partWord(w, me, spot) : null, junk = !spot && me.alive && !open && !car && !me.action && !me.ride ? stripAt(w, me) : null, wrenchWord = job ? `</span><span class="sub"><kbd>U</kbd>${job.on ? 'поставити' : 'зняти'}: ${job.name.toLowerCase()}${job.bad ? `. ${job.bad}` : ''}` : junk ? `</span><span class="sub"><kbd>U</kbd>${stripWord(w, me, junk)}` : '';
    hud.post(atPost(me) && me.alive ? postView(w, me) : rocketeer(me) && me.alive && !open && !me.ride.down ? rocketView(w, me) : null); hud.holding = me.down > 0 && !open && input.keys.has('Space'); hud.inside = !!car && !third; hud.update(w, me, dt, { prompt: binds.text(f?.kind === 'car' && prompt.includes('class="sub"') && climbWord(w, me) ? `${prompt} <kbd>Space</kbd>залізти` : prompt) + binds.text(wrenchWord), scope: scoped, t, car, lastCar });
  }
}
map.focus([VIEW], 99); scenery.build(9e9); // перший краєвид складаємо, поки видно напис
drawMenu(); { const why = sessionStorage.getItem('shutan-pals'); if (why !== null) { sessionStorage.removeItem('shutan-pals'); openFriends(why.trim()); } } hud.hud.hidden = true; apply(); renderer.compile(scene, camera); load.remove(); requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__game = { rides, mirrors, tracks, sound, radio, frame, handle, get conn() { return conn; }, mates, input, renderer, scene, camera, sky, map, vm, hud, cars, debris, fx, post, animals, extra, events, base, scenery, setMode, setOpen, begin, folk, get fps() { return fps; } };
