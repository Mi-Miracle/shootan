import * as THREE from 'three';
import { FISTS, ITEMS } from '../sim/items.js';
import { PLAYER } from '../sim/config.js';
import { generateWorld } from '../sim/worldgen.js';
import { lerp } from '../sim/rng.js';
import { Sound } from './audio.js';
import { LocalConnection } from './connection.js';
import { Effects } from './effects.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { groundMesh, renderIcons } from './items3d.js';
import { buildScenery } from './scenery.js';
import { Sky } from './sky.js';
import { paintIsland } from './textures.js';
import { ViewModel } from './viewmodel.js';
import { ZombieView } from './zombies3d.js';

const canvas = document.querySelector('#view'), ui = document.querySelector('#ui');
const load = document.createElement('div'); load.className = 'load'; load.textContent = 'Створюю острів…'; ui.append(load);
await new Promise((r) => setTimeout(r, 40));

const opts = { quality: 'mid', sens: 1, volume: 0.7 };
try { Object.assign(opts, JSON.parse(localStorage.getItem('shutan-opts'))); } catch { /* типові */ }

const map = generateWorld(), island = paintIsland(map);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1100); camera.rotation.order = 'YXZ'; scene.add(camera);
const sky = new Sky(scene), scenery = buildScenery(map, island, scene), zombies = new ZombieView(scene), fx = new Effects(scene, map), vm = new ViewModel(), sound = new Sound();
const torch = new THREE.SpotLight('#fff0d0', 0, 60, 0.56, 0.7, 0.75); torch.position.set(0.15, -0.15, 0); torch.target.position.set(0, -0.05, -5); camera.add(torch, torch.target);

const conn = new LocalConnection(map), layer = document.createElement('div'); ui.append(layer);
let mode = 'menu', open = null; // open: inv | map
const hud = new Hud(layer, renderIcons(), map, island, { do: (a) => conn.act(a), respawn: () => { conn.act({ type: 'respawn' }); face(); setOpen(null); } });
const input = new Input(canvas, {
  playing: () => mode === 'play',
  unlock: () => { if (mode === 'play' && !open && conn.me.alive) setMode('menu'); },
  wheel: (d) => conn.act({ type: 'equip', slot: (conn.me.equipped + d + PLAYER.hotbar) % PLAYER.hotbar }),
  key: (c) => {
    if (mode !== 'play') return;
    if (c === 'Escape') { if (open) setOpen(null); else setMode('menu'); return; }
    if (!conn.me.alive) return;
    if (c === 'Tab' || c === 'KeyI') setOpen(open === 'inv' ? null : 'inv'); else if (c === 'KeyM') setOpen(open === 'map' ? null : 'map');
    if (open) return;
    if (c.startsWith('Digit')) { const i = +c[5] - 1; if (i >= 0 && i < PLAYER.hotbar) conn.act({ type: 'equip', slot: i }); }
    else if (c === 'KeyE') conn.act({ type: 'interact' }); else if (c === 'KeyR') conn.act({ type: 'reload' }); else if (c === 'KeyF') conn.act({ type: 'light' }); else if (c === 'KeyG') conn.act({ type: 'drop', slot: conn.me.equipped });
  },
});
const face = () => { input.yaw = conn.me.yaw; input.pitch = 0; input.crouch = false; };

// ---------- меню ----------
const menu = document.createElement('div'); menu.className = 'menu'; ui.append(menu);
let started = false;
function drawMenu() {
  const can = started || LocalConnection.hasSave(), key = (k, t) => `<span><kbd>${k}</kbd>${t}</span>`;
  menu.innerHTML = `<h1>Шутан</h1><p>Острів після зараження. Шукай їжу, воду та зброю, тримайся тихо і доживи до ранку.</p>
    <div class="go">${can ? '<button id="cont">Продовжити</button>' : ''}<button id="new" class="${can ? 'alt' : ''}">Нова гра</button></div>
    <div class="opts"><label for="q">Графіка</label><select id="q"><option value="low">Низька</option><option value="mid">Середня</option><option value="high">Висока</option></select>
    <label for="se">Чутливість миші</label><input id="se" type="range" min="0.2" max="3" step="0.05"><label for="vo">Гучність</label><input id="vo" type="range" min="0" max="1" step="0.05"></div>
    <div class="keys">${[['WASD', 'рух'], ['Shift', 'біг'], ['C', 'присісти, тихіше'], ['Пробіл', 'стрибок'], ['ЛКМ', 'удар, постріл, вжити'], ['ПКМ', 'приціл'], ['R', 'перезарядка'], ['E', 'підняти, пити з криниці'], ['1–5', 'швидкі комірки'], ['Tab', 'інвентар'], ['M', 'мапа'], ['F', 'ліхтарик'], ['G', 'викинути'], ['Esc', 'пауза']].map((a) => key(...a)).join('')}</div>`;
  const $ = (s) => menu.querySelector(s); $('#q').value = opts.quality; $('#se').value = opts.sens; $('#vo').value = opts.volume;
  $('#q').onchange = (e) => { opts.quality = e.target.value; apply(); }; $('#se').oninput = (e) => { opts.sens = +e.target.value; apply(); }; $('#vo').oninput = (e) => { opts.volume = +e.target.value; apply(); };
  if (can) $('#cont').onclick = () => { if (!started) conn.reset(true); begin(!started); };
  let sure = !can; $('#new').onclick = (e) => { if (!sure) { sure = true; e.target.textContent = 'Стерти прогрес і почати'; return; } conn.reset(false); begin(true); };
}
function begin(turn) { started = true; if (turn) { face(); hud.sig = {}; } sound.start(); setMode('play'); conn.save(); }
function setMode(m) {
  mode = m; menu.hidden = m !== 'menu'; hud.hud.hidden = m === 'menu'; if (m === 'menu') { open = null; hud.show('inv', false); hud.show('map', false); hud.$('dead').hidden = true; hud.sig = {}; input.setActive(false); if (started) conn.save(); drawMenu(); } else input.setActive(conn.me.alive);
}
function setOpen(o) { open = o; hud.show('inv', o === 'inv'); hud.show('map', o === 'map'); input.setActive(!o && conn.me.alive); }
function apply() {
  const q = { low: [0.75, 0, 0.35], mid: [1, 60, 0.75], high: [Math.min(2, devicePixelRatio), 90, 1] }[opts.quality] ?? [1, 60, 0.75];
  renderer.setPixelRatio(q[0]); sky.sun.castShadow = q[1] > 0; if (q[1]) sky.setShadowRange(q[1]); scenery.grass.density = q[2]; scenery.grass.last = null; input.sens = opts.sens; sound.setVolume(opts.volume); resize();
  try { localStorage.setItem('shutan-opts', JSON.stringify(opts)); } catch { /* сховище недоступне */ }
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); addEventListener('beforeunload', () => started && conn.save());

// ---------- події світу ----------
let recoil = 0, shake = 0, usedClick = false;
function handle(e) {
  const mine = e.player === conn.id, me = conn.me;
  switch (e.type) {
    case 'shot': {
      sound.shot(e.item); if (mine) { const k = ITEMS[e.item].kick; vm.shot(k); recoil += k * 0.011 * (input.ads ? 0.75 : 1); input.yaw += (Math.random() - 0.5) * k * 0.006; }
      fx.shot(camera.localToWorld(new THREE.Vector3(input.ads ? 0 : 0.17, -0.1, -0.9)), e.hits); mark(e.hits); break;
    }
    case 'melee': if (mine) { sound.swing(); vm.melee(); } mark(e.hits); break;
    case 'growl': sound.growl(e, e.angry); break;
    case 'zdeath': sound.growl(e, false); break;
    case 'swing': sound.hiss(0.2, 400, 0.2, { type: 'bandpass', end: 900, pos: e }); break;
    case 'hurt': if (mine) { sound.hurt(); shake = Math.min(1, shake + e.dmg / 22); hud.hurt(e.x === undefined ? null : Math.atan2(e.x - me.x, -(e.z - me.z)) + me.yaw); } break;
    case 'say': if (mine) hud.say(e.text); break;
    case 'reload': sound.reload(e.dur); break;
    case 'empty': case 'click': case 'equip': sound.click(); break;
    case 'pickup': sound.pickup(); break;
    case 'use': sound.use(e.kind); break;
    case 'death': setOpen(null); input.setActive(false); conn.save(); break;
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
    const near = Math.abs(l.x - x) < 55 && Math.abs(l.z - z) < 55, m = lootMeshes.get(l.id);
    if (near && !m) { const g = groundMesh(l.item); g.position.set(l.x, l.y, l.z); g.rotation.y = l.rot; scene.add(g); lootMeshes.set(l.id, g); } else if (!near && m) { scene.remove(m); lootMeshes.delete(l.id); }
  }
  for (const [id, g] of lootMeshes) if (!world.loot.has(id)) { scene.remove(g); lootMeshes.delete(id); }
}

// ---------- кадр ----------
let last = performance.now(), t = 0, eye = PLAYER.eye, eyeY = null, walked = 0, beat = 0, fps = 60;
const roads = map.roads; let onRoad = false;
function surface(me) {
  if (me.y < 0.1) return 'water';
  if (map.buildings.some((b) => b.inside && me.x > b.inside.minX && me.x < b.inside.maxX && me.z > b.inside.minZ && me.z < b.inside.maxZ)) return 'wood';
  onRoad = roads.some((r) => r.pts.some((p, i) => i && Math.hypot(p[0] - me.x, p[1] - me.z) < 5)); return onRoad ? 'road' : 'grass';
}
function loop(now) {
  requestAnimationFrame(loop);
  if (!(import.meta.env.DEV && window.__manual)) frame(now); // __manual: кадри по одному для перевірок
}
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now; t += dt; fps = lerp(fps, 1 / Math.max(dt, 0.001), 0.05); scenery.time.value = t;
  const [dx, dy] = input.takeDelta(); let me = conn.me;
  if (mode === 'play') {
    const I = input.read(), held = me.slots[me.equipped], usable = held && ITEMS[held.item].kind !== 'weapon';
    if (usable) { if (I.fire && !usedClick) conn.act({ type: 'use', slot: me.equipped }); usedClick = I.fire; I.fire = false; I.ads = false; }
    conn.send(I);
    // Віддача підкидає приціл і частково повертається
    const up = recoil * Math.min(1, dt * 16); recoil -= up; input.pitch = Math.min(1.54, input.pitch + up);
    for (const e of conn.update(dt)) handle(e);
    me = conn.me;
  }
  const w = conn.world, p = conn.position();
  if (mode === 'menu' && !started) {
    const v = map.places[0], a = t * 0.03 + 2.2, x = v.x + Math.cos(a) * 62, z = v.z + Math.sin(a) * 62;
    camera.position.set(x, map.terrain.height(x, z) + 15, z); camera.lookAt(v.x, v.y + 3, v.z); camera.fov = 60; sky.update(16.9, v, t);
  } else {
    const dead = !me.alive; eye = lerp(eye, dead ? 0.25 : me.crouched ? PLAYER.crouchEye : PLAYER.eye, Math.min(1, dt * (dead ? 5 : 11)));
    if (eyeY === null || Math.abs(p.y - eyeY) > 1.2 || !me.grounded) eyeY = p.y; else eyeY = lerp(eyeY, p.y, Math.min(1, dt * 16));
    shake = Math.max(0, shake - dt * 3); const s = shake * shake * 0.05, bob = me.grounded && !input.ads ? Math.min(me.pace, 6) * 0.006 : 0;
    camera.position.set(p.x, eyeY + eye + Math.abs(Math.sin(vm.bob)) * bob, p.z); camera.rotation.set(input.pitch + (Math.random() - 0.5) * s, input.yaw + (Math.random() - 0.5) * s, (dead ? 0.9 : 0) + (Math.random() - 0.5) * s);
    const fov = lerp(72, 48, vm.ads) + (me.pace > 5 ? 4 : 0); camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 12)); input.zoom = lerp(1, 0.62, vm.ads);
    sky.update(w.hour, p, t);
    if (mode === 'play' && me.grounded && me.pace > 0.5) { walked += me.pace * dt; if (walked > (me.pace > 5 ? 2.5 : 1.75)) { walked = 0; sound.step(surface(me), me.crouched ? 0.35 : me.pace > 5 ? 1.3 : 0.8); } }
    if (me.alive && me.hp < 30 && mode === 'play' && (beat -= dt) < 0) { beat = 0.6 + me.hp / 45; sound.heart(); }
  }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  sound.ear = { x: p.x, z: p.z, yaw: input.yaw }; sound.ambience(t, 1 - sky.day);
  torch.intensity = me.flashlight && me.alive && started ? 13 : 0; scenery.water.position.set(0, Math.sin(t * 0.5) * 0.04, 0);
  scenery.grass.update(camera.position.x, camera.position.z); zombies.update(w, camera.position, mode === 'play' ? dt : 0, t); fx.update(dt);
  if ((lootIn -= dt) < 0) { lootIn = 0.15; syncLoot(w, camera.position.x, camera.position.z); }

  renderer.info.reset(); renderer.clear(); renderer.render(scene, camera);
  if (started && me.alive) {
    vm.set(me.slots[me.equipped]?.item ?? null); vm.update(mode === 'play' ? dt : 0, me, { dx, dy, ads: input.ads && input.active }, sky, camera.aspect);
    renderer.clearDepth(); renderer.render(vm.scene, vm.cam);
  }
  if (mode === 'play') {
    const f = me.alive && !open ? w.findInteract(me) : null, def = me.slots[me.equipped] ? ITEMS[me.slots[me.equipped].item] : FISTS;
    const prompt = !f ? '' : f.kind === 'well' ? '<kbd>E</kbd>Пити з криниці' : `<kbd>E</kbd>${ITEMS[f.ref.item].name}${f.ref.count > 1 ? ` (${f.ref.count})` : ''}`;
    hud.update(w, me, dt, { ads: vm.ads > 0.5, prompt, spread: def.mag ? 5 + (def.spread ?? 1) * 3 + Math.min(me.pace, 6) * 1.5 + vm.kick * 12 : 4 });
  }
}
drawMenu(); hud.hud.hidden = true; apply(); renderer.compile(scene, camera); load.remove(); requestAnimationFrame(loop);
if (import.meta.env.DEV) window.__game = { frame, conn, input, renderer, scene, camera, sky, map, vm, setMode, setOpen, begin, get fps() { return fps; } };
