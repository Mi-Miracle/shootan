import { HANGERS, POUCHES } from './pouches3d.js';
import { GRIPMAG, TIPS } from './armory-moves.js';
import { FOODS } from '../sim/foods.js';
import { FISH } from '../sim/fishing.js';
import { RELICS } from '../sim/relics.js';
import { RADITEMS } from '../sim/radgear.js';
import * as THREE from 'three';
import { MATS, P, lathe, merge } from './parts.js';
import { LID_AT, OPTIC_LINE, gunOf, itemKey, itemModel, magMouth } from './items3d.js';
import { SUNDRY_HOLD } from './sundries3d.js';
import { CRAWL } from './moves.js';
import { CHORES, choreOf, gestOf } from './chores.js';
import { PALM, SKIN, WEAR, clothMat, gloveOf, handGeo, skinMat } from './human.js';
import { pattern } from './wardrobe.js';
import { clothOf } from './fabric.js';
import { ITEMS, weaponStats } from '../sim/items.js';
import { Flame } from './flame.js';
import { bulky } from '../sim/inventory.js';
import { clamp, lerp } from '../sim/rng.js';
import { GRIPS, LOADS, STAGE, STANCE, digPose, face, meleePose, punch, roundStage, smooth, track } from './motions.js';

const H = Math.PI / 2, sleeves = {}, sleeve = (c) => (sleeves[c] ??= merge([P('matte', lathe([[0.036, -0.005], [0.041, 0.0], [0.043, 0.02], [0.04, 0.035], [0.046, 0.07], [0.047, 0.1], [0.05, 0.13], [0.049, 0.17], [0.056, 0.22], [0.056, 0.28], [0.062, 0.36], [0.066, 0.5]], 24), c)]));
/** Рукав від одягу: колір, візерунок тканини, гола рука у футболці. */
const bare = () => (sleeves.bare ??= merge([P('matte', lathe(Array.from({ length: 24 }, (_, i) => { const y = i / 23, k = [0.0255, 0.0262, 0.031, 0.037, 0.0425, 0.045, 0.0455, 0.045], q = y * 7, j = Math.min(6, Math.floor(q)); return [lerp(k[j], k[j + 1], q - j), 0.005 + y * 0.42]; }), 28).scale(0.9, 1, 1.06), SKIN)]));
const naked = (id) => !WEAR[id]?.top || WEAR[id].cut === 'tee';
const sleeveMat = (id) => { const t = WEAR[id]?.tp; return ['camo', 'ubacs'].includes(t?.[0]) ? clothOf('ripstop', 1, 1, 1, t[2] ?? '') : clothMat; };
const cuff = (id) => {
  const w = WEAR[id]; if (naked(id)) return bare(); if (!w.tp) return sleeve(w.top); return (sleeves[id] ??= (() => {
    const g = merge([P('matte', lathe(Array.from({ length: 56 }, (_, i) => { const y = i / 55 * 0.5; return [0.04 + y * 0.052 + Math.sin(y * 60) * 0.0022 + (y < 0.03 ? 0.003 : 0), y]; }), 40), w.top)]), p = g.attributes.position, a = g.attributes.color, c = new THREE.Color(), base = new THREE.Color(w.top);
    for (let i = 0; i < p.count; i++) { c.copy(base); pattern(w.tp, 0.2 + p.getX(i), 1.35 - p.getY(i), p.getZ(i), c); const k = a.itemSize; a.array.set([c.r, c.g, c.b].map((v) => (a.normalized ? v * 255 : v)), i * k); } return g;
  })());
};
/** Ставить кисть: arm це напрямок передпліччя від зап'ястка, palm куди дивиться долоня. */
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
function orient(o, side, arm, palm) { Y.set(...arm).normalize(); X.set(...palm).multiplyScalar(-side); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }

const ELBOW = { R: [0.3, -0.5, 0.02], L: [-0.27, -0.5, 0] }, NEAR = { R: [0.28, -0.6, 0.02], L: [-0.27, -0.5, 0] }, CELBOW = { R: [0.36, -0.55, 0.04], L: [-0.24, -0.6, -0.02] }, GELBOW = { R: [0.24, -0.42, 0.42], L: [-0.32, -0.45, 0.2] }; // лікті: в камері й відносно зброї; CELBOW: лікті стрільця в камері, хоч куди повернуто зброю
/** Кисть у кулаку на держаку: at: точка держака, T: напрямок держака (куди великий палець), r: його радіус, elbow: де лікоть. */
function gripPose(side, at, T, r, elbow, push = 0.5, out = { p: new THREE.Vector3(), q: new THREE.Quaternion() }) {
  // держак майже вздовж передпліччя: тоді зап'ясток лишається за кистю (вістря вгору) або відходить убік разом із ліктем (вістря вперед), і долоня не вивертається до очей
  Z.copy(T).normalize().negate(); Y.set(...elbow).sub(at).normalize(); const k = Y.dot(Z) ** 2 * 1.6, f = Z.z * Z.z; Y.x += side * push * (0.15 + f) * k; Y.z += k * (1 - f); Y.addScaledVector(Z, -Y.dot(Z)).normalize();
  X.crossVectors(Y, Z); out.q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); out.p.set(-side * (PALM + r), -0.082, 0).applyQuaternion(out.q).negate().add(at); return out;
}
/** Кисть на зброї: зап'ясток туди, куди arm, долоня до осі T у точці at. */
function clasp(h, side, at, T, r, arm, out) { const e = out ?? { p: new THREE.Vector3(), q: new THREE.Quaternion() }; Z.copy(T).normalize().negate(); Y.set(...arm); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z); h.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); h.position.set(-side * (PALM + r), -0.082, 0).applyQuaternion(h.quaternion).negate().add(at); return e; }
const UPRIGHT = ['aug', 'striker', 'rpg']; // спереду вертикальне руків'я, а не цівка
/** Де цівка: знизу до неї промінь, збоку ще один. Вертає середину й радіус, на який лягає ліва долоня. */
const RAY = new THREE.Raycaster(), BOTH = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), FORE = {};
function foreOf(key, m, at) {
  return (FORE[key] ??= (() => {
    const l = m.children.filter((o) => o.isMesh && ['body', 'bolt', 'barrel'].includes(o.name)).map((o) => new THREE.Mesh(o.geometry, BOTH)), hit = (o, d) => { RAY.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); return RAY.intersectObjects(l, false)[0]?.point; };
    const y = hit([0.001, at[1] - 0.2, at[2]], [0, 1, 0])?.y; if (y === undefined || Math.abs(y - at[1]) > 0.045) return { y: at[1], r: 0.02 }; const w = Math.abs(hit([-0.2, y + 0.012, at[2]], [1, 0, 0])?.x ?? 0.02), r = clamp(w, 0.013, 0.03); return { y: y + r, r };
  })());
}
const Z0 = new THREE.Vector3(), Q0 = new THREE.Vector3(), ZERO = [0, 0, 0], AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), PAW = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, PA = new THREE.Vector3(), PM = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
/** Повертає рукав до ліктя: зап'ясток згинається, але не ламається. */
function bendWrist(h, elbow, HALF = 0.95) { const c = h.userData.c; PA.set(...elbow).sub(h.position).applyQuaternion(QA.copy(h.quaternion).invert()).normalize(); c.quaternion.setFromUnitVectors(AY, PA); const a = 2 * Math.acos(Math.min(1, Math.abs(c.quaternion.w))); if (a > HALF) c.quaternion.slerp(QA.identity(), 1 - HALF / a); }
const fist = (r) => `g${clamp(r, 0.009, 0.03)}`; // охопити річ радіуса r
const blend = (h, a, b, t) => { h.position.copy(a.p).lerp(b.p, t); h.quaternion.copy(a.q).slerp(b.q, t); }, poseOf = (h) => ({ p: h.position.clone(), q: h.quaternion.clone() });

/* Як тримати річ: wrap у кулаку, tray на долоні, handle за ручку, hug обома руками. turn: поворот моделі, щоб довга сторона стала вздовж кулака. */
const UP = { turn: [-H, 0, 0] }, HOLD = {
  ...SUNDRY_HOLD, beartrap: ['hug', { low: 0.05 }], minefinder: ['rod', { up: 0.1, dir: [-0.1, -0.35, -0.95] }], gascyl: ['handle'], gasstove: ['hug', { low: 0.1 }], genset: ['hug', { low: 0.25, near: 0 }], minifridge: ['hug', { low: 0.3, near: 0 }], charger: ['handle'], rotfood: ['tray'],
  water: ['wrap', { up: 0.05 }], cola: ['wrap'], stew: ['wrap'], beans: ['wrap'], pills: ['wrap'], grip: ['wrap'], gunlight: ['wrap', UP], gunlight2: ['wrap', UP], silencer: ['wrap', UP], scope: ['wrap', UP], stock: ['wrap', UP], splint: ['wrap', { ...UP, up: 0.15 }],
  ...Object.fromEntries(Object.entries(ITEMS).filter(([, d]) => ['ammo', 'att', 'throw'].includes(d.kind)).map(([k, d]) => [k, d.kind === 'throw' ? ['wrap'] : d.kind === 'att' && d.size[0] > 1 ? ['wrap', UP] : ['tray']])), rocket: ['hug', { near: 0, turn: [0, H, 0] }], airrocket: ['hug', { near: 0, turn: [0, H, 0] }],
  apple: ['tray', { ball: true }], ...Object.fromEntries(['reddot', 'brake', 'ammo9', 'ammo12', 'ammo762', 'ammo545', 'chocolate', 'bandage', 'rawmeat', 'meat', 'matches', 'cleankit', 'plug', 'gloves', 'ammo25', 'painkillers', 'charcoal', 'salts', 'chlorine', 'bloodtest', 'tourniquet', 'suture', 'ivset', 'liver', 'heart', 'kidney', 'offal', 'rotmeat', 'rotorgan', 'guts', 'fat', 'feather'].map((k) => [k, ['tray']])),
  ...Object.fromEntries(Object.keys(ITEMS).filter((k) => ITEMS[k].cap).map((k) => [k, ITEMS[k].size[0] > 1 && !/^drum/.test(k) ? ['hug', { near: 0 }] : ['wrap', { up: /^drum/.test(k) ? 0 : 0.16 }]])), bone: ['wrap', { ...UP, up: 0 }], antler: ['wrap', { ...UP, up: 0.12 }], vitamins: ['wrap'], iodine: ['wrap', { up: 0.1 }], morphine: ['wrap', { turn: [H, 0, 0] }], adrenaline: ['wrap', { turn: [H, 0, 0] }], bloodbag: ['wrap', { up: -0.28, yaw: 0.2 }], bloodkit: ['wrap', { up: -0.28, yaw: 0.2 }], saline: ['wrap', { up: -0.28, yaw: 0.2 }],
  medkit: ['handle'], toolbox: ['handle'], battery: ['handle'], jerrycan: ['handle', { turn: [0, H, 0] }],
  schoolbag: ['hug', { low: -0.05 }], backpack: ['hug', { low: -0.1 }], milpack: ['hug', { low: -0.1 }], chestrig: ['hug', { low: 0.3 }], wood: ['hug', { low: 0.3, near: 0 }], scrap: ['hug', { low: 0.25, near: 0 }],
  // довге в кулаку, як смолоскип: up: наскільки кисть нижча за середину, dir: куди дивиться верх
  stick: ['rod', { up: 0.2, dir: [-0.35, 0.75, -0.75] }], torch: ['rod', { up: 0.24, dir: [-0.12, 0.93, -0.3] }], ...Object.fromEntries(['skewraw', 'skewer', 'skewburnt'].map((k) => [k, ['rod', { up: 0.34, dir: [-0.22, 0.2, -1] }]])),
  bottlesil: ['wrap', UP], pipesil: ['wrap', UP], towrope: ['wrap'], cable: ['wrap'], powerstrip: ['wrap'], radio: ['wrap', { up: 0.12, turn: [0, Math.PI, 0] }], canteen: ['wrap', { up: 0.02 }], bottle: ['wrap', { up: 0.05 }], tin: ['wrap'], gunoil: ['wrap', { up: 0.1 }], whetstone: ['tray'], tape: ['tray'], rope: ['tray'], stone: ['tray'], charred: ['tray'], map: ['tray'], compass: ['tray'],
  ...Object.fromEntries(POUCHES.map((k) => [k, ['hug', { low: 0.1, turn: [0, Math.PI, 0] }]])), ...Object.fromEntries(HANGERS.map((k) => [k, ['wrap']])), pot: ['hug', { low: 0.05, near: 0, tilt: 0.12 }], tinpot: ['hug', { low: 0.05, near: 0, tilt: 0.12 }], gunkit: ['hug', { low: 0.1 }],
  ...Object.fromEntries([...Object.keys(RELICS), 'veilgland', 'springtendon', 'thirdeye', 'bilesac', 'floatbone', 'cricket', 'spark1', 'spark2', 'spark3', 'spark4', 'spark5', 'leadshell', 'leadtwin', 'leadtri', 'leadfive', 'leadsix', 'leadseven', 'leadeight', 'leadnine', 'leadten'].map((k) => [k, ['tray']])),
  penlight: ['rod', { up: 0.12, dir: [-0.12, 0.2, -1], at: [0.17, -0.15, -0.42] }], torchlight: ['rod', { up: 0.12, dir: [-0.12, 0.2, -1], at: [0.17, -0.16, -0.42] }], searchlight: ['handle'], cells: ['tray'], ...Object.fromEntries(['shadebrew', 'springbrew', 'calmbrew', 'stonebrew'].map((k) => [k, ['wrap', { up: 0.05 }]])),
  ...Object.fromEntries(Object.keys(FOODS).map((k) => [k, ['tray']])), digstick: ['rod', { up: 0.1, dir: [-0.35, 0.75, -0.75], at: [0.16, -0.14, -0.44] }], ...Object.fromEntries(['tonic', 'energy', 'coffee'].map((k) => [k, ['wrap', { up: 0.05 }]])), cabbage: ['hug'], pumpkin: ['hug'], pie: ['hug'], mre: ['hug'],
  rod: ['rod', { up: 0.46, dir: [-0.1, 0.62, -0.95] }], vane: ['hug', { tilt: 0.75, hip: [0.02, -0.1, -0.37], near: 0.52 }], helm: ['hug', { tilt: 0.75, hip: [0.02, -0.095, -0.38], near: 0.54 }], spinrod: ['rod', { up: 0.46, dir: [-0.1, 0.62, -0.95] }], keepnet: ['handle'], fishtrap: ['hug'], tacklebox: ['handle'], ...Object.fromEntries([...Object.keys(FISH).filter((k) => !FISH[k].cut), 'fillet', 'friedfillet', 'dryfish', 'glowfillet', 'gutline', 'fishline', 'braidline', 'fishhook', 'bonehook', 'spoonlure', 'bobber', 'worm', 'maggot'].map((k) => [k, ['tray']])), dosimeter: ['tray'], snare: ['tray'], iodar: ['wrap'], leadcase: ['tray'], friedfish: ['tray'],
  flare: ['rod', { up: 0.3, dir: [-0.12, 0.93, -0.3] }], lamp: ['tray'], ...Object.fromEntries(['lighter', 'alarm', 'jerky', 'pemmican', 'cloth', 'nails', 'wire', 'glue', 'powder', 'ammo39', 'ammo939'].map((k) => [k, ['tray']])), harmonica: ['tray'], waterskin: ['wrap', { up: 0.1 }], tanned: ['hug', { near: 0 }], board: ['hug', { near: 0, turn: [0, H, 0] }], grill: ['hug', { near: 0, tilt: 0.7 }], ...Object.fromEntries(['tripod', 'spit', 'rack', 'logseat', 'canopy'].map((k) => [k, ['hug', { near: 0, turn: [0, H, 0] }]])),
  ...Object.fromEntries(Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'box').map((k) => [k, k === 'toolcase' ? ['handle'] : ['hug', { low: 0.3, near: 0 }]])),
  ...Object.fromEntries(Object.keys(RADITEMS).map((k) => [k, ['tray']])), ...Object.fromEntries(['marrow', 'wardpen'].map((k) => [k, ['wrap', { turn: [H, 0, 0] }]])), flush: ['wrap', { up: 0.05 }], decon: ['wrap', { up: 0.05 }], wolfbrew: ['wrap', { up: 0.05 }], glowantler: ['wrap', { turn: [H, 0, 0], up: 0 }], hogplate: ['hug', { near: 0 }], leadlining: ['hug', { near: 0 }], ...Object.fromEntries(['filterdust', 'filtergas', 'filtercombo', 'filterrag'].map((k) => [k, ['tray']])), oxycell: ['wrap', { up: 0.05 }],
  door: ['hug', { turn: [0, H, 0], tilt: 0.95 }], hood: ['hug', { tilt: 0.95 }], trunk: ['hug', { tilt: 0.95 }], wheel: ['hug', { tilt: 0.9 }],
};
/** Де середина магазина за глибиною на висоті y. */
const geoZ = (geo, y) => { const a = geo.attributes.position; let lo = 9, hi = -9; for (let i = 0; i < a.count; i++) if (Math.abs(a.getY(i) - y) < 0.03) { lo = Math.min(lo, a.getZ(i)); hi = Math.max(hi, a.getZ(i)); } return hi < lo ? null : (lo + hi) / 2; };
/** Руки й зброя в окремій сцені, щоб не застрягали у стінах. */
export class ViewModel {
  constructor(env) {
    this.scene = new THREE.Scene(); this.scene.environment = env; this.cam = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
    this.hemi = new THREE.HemisphereLight('#fff', '#665', 1); this.sun = new THREE.DirectionalLight('#fff', 1); this.scene.add(this.hemi, this.sun);
    this.flash = new THREE.PointLight('#ffb765', 0, 3); this.scene.add(this.flash);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot); this.gun = new THREE.Group(); this.pivot.add(this.gun);
    [this.L, this.R] = [-1, 1].map((s) => { const g = new THREE.Group(), h = new THREE.Mesh(handGeo(0.75, s), skinMat), c = new THREE.Mesh(sleeve('#5c6470'), clothMat); c.position.y = 0.035; g.add(h, c); g.userData = { h, c, s }; this.pivot.add(g); return g; });
    this.muzzle = new THREE.Group(); const fm = new THREE.MeshBasicMaterial({ color: '#ffd890', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 5, 1, true), fm); c.rotation.set(-Math.PI / 2, i * 1.05, 0); c.position.z = -0.08; this.muzzle.add(c); }
    this.pivot.add(this.muzzle);
    this.round = new THREE.Group(); this.pivot.add(this.round); const slug = (x) => [P('matte', new THREE.CylinderGeometry(0.0094, 0.0094, 0.05, 14), '#a0281e', [x, 0, -0.012], [H, 0, 0]), P('metal', new THREE.CylinderGeometry(0.0102, 0.0102, 0.014, 14), '#b98d44', [x, 0, 0.018], [H, 0, 0])], shell = merge([...slug(-0.0125), ...slug(0.0125)]), solo = merge(slug(0)), one = merge([P('metal', new THREE.CylinderGeometry(0.0056, 0.0056, 0.034, 10), '#b98d44', [0, 0, 0.006], [H, 0, 0]), P('metal', new THREE.CylinderGeometry(0.0014, 0.005, 0.018, 10), '#a5663a', [0, 0, -0.02], [-H, 0, 0])]); this.rounds = { shell: new THREE.Mesh(shell, MATS), solo: new THREE.Mesh(solo, MATS), one: new THREE.Mesh(one, MATS) }; this.round.add(...Object.values(this.rounds));
    this.jet = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.009, 1, 10), new THREE.MeshStandardMaterial({ roughness: 0.12, transparent: true, opacity: 0.8 })); this.jet.visible = false; this.pivot.add(this.jet);
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.00058, 16), new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false, depthWrite: false })); this.scene.add(this.dot); this.lens = new THREE.Vector3();
    for (const c of [0.2, 0.3, 0.45, 0.6, 0.7, 0.85, 0.95, 1, 1.4]) for (const q of [-1, 1]) handGeo(c, q); // наперед, щоб гра не смикалась посеред бою
    this.crawling = 0; this.stroke = 0; this.flat = 0; this.elb = { L: GELBOW.L, R: GELBOW.R }; this.models = {}; this.jolt = [0, 0]; this.twist = 0; this.cyc = 9; this.part = {}; this.kick = 0; this.swing = 1; this.ads = 0; this.sway = [0, 0]; this.draw = 0; this.fl = 0; this.bob = 0; this.run = 0; this.kind = 'fists'; this.gear = '';
  }
  set(it, gear) {
    const g = `${(gear.body ?? gear.under)?.item}|${gear.hands?.item}`;
    if (g !== this.gear) { this.gear = g; for (const h of [this.L, this.R]) { h.userData.c.geometry = cuff((gear.body ?? gear.under)?.item); h.userData.c.material = naked((gear.body ?? gear.under)?.item) ? skinMat : sleeveMat((gear.body ?? gear.under)?.item); h.userData.tint = gloveOf(gear.hands); h.userData.curl = null; } }
    const key = it ? itemKey(it) : null; if (key === this.key) { this.it = it; return; }
    this.key = key; if (!it || this.it?.uid !== it.uid) this.draw = 0; this.swing = 1; this.gun.clear(); this.kind = it ? (ITEMS[it.item].kind === 'weapon' ? it.item : it === gear.carry && bulky(it) ? 'carry' : 'item') : 'fists'; this.def = it ? ITEMS[it.item] : null; this.loot = !!it && it === gear.carry; this.att = it?.att ?? {};
    this.short = !!this.def && this.def.slots?.[0] === 'holster' && !['sawnoff', 'mac10', 'tec9'].includes(this.kind); this.hold = null; this.part = {}; this.cyc = 9; this.it = it; this.round.visible = false; for (const h of [this.L, this.R]) h.userData.c.quaternion.identity(); if (it) { const m = (this.models[key] ??= itemModel(it)); m.removeFromParent(); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); this.gun.add(m); if (this.def.grip === 'knife') m.rotation.x = H; this.m = m; this.part = Object.fromEntries(['mag', 'bolt', 'barrel', 'arrow', 'taut', 'slack'].map((n) => [n, m.getObjectByName(n)]).filter(([, q]) => q)); for (const q of Object.values(this.part)) { q.position.set(0, 0, 0); q.rotation.set(0, 0, 0); q.visible = true; } if (this.part.mag && this.def.load === 'mag') this.part.mag.visible = !!it.att?.mag; if (this.kind === 'item' || this.kind === 'carry') this.grab(it, m); }
    const G = this.G = gunOf(it); this.tip = G ? G.muzzle[1] - ({ bottlesil: 0.18, pipesil: 0.19, ...TIPS }[this.att.muzzle?.item] ?? 0.07) : 0; if (G) this.muzzle.position.set(0, G.muzzle[0], this.tip);
    this.sight = G ? (this.att.optic ? G.optic[0] + OPTIC_LINE[this.att.optic.item] : G.sight) : 0; this.view = this.loot && this.def.view ? this.def.view : 0; this.scope = !!this.view || ['scope', 'longscope', 'lpvo', 'nightscope', 'thermoscope'].includes(this.att.optic?.item); this.dot.visible = ['reddot', 'holo'].includes(this.att.optic?.item); this.hasDot = this.dot.visible; if (this.hasDot) this.lens.set(0, this.sight, G.optic[1] - 0.02);
  }
  /** Зводить річ і кисті: де торкається долоня і як річ повернуто. Рахується раз, коли річ береться до рук. */
  grab(it, m) {
    const big = this.kind === 'carry', [type, o = {}] = HOLD[it.item] ?? ['hug'], pose = big && !['handle', 'rod'].includes(type) ? 'hug' : type, { gun, L, R } = this, V = (...a) => new THREE.Vector3(...a);
    for (const g of [this.pivot, gun]) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); } this.pivot.updateMatrixWorld(true); // міряти від нуля, а не там, де руки були щойно
    if (o.turn) m.rotation.set(...o.turn); this.pivot.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(V()), s = bb.getSize(V()), k = Math.min(1, (type === 'rod' ? 0.95 : big ? 0.56 : { wrap: 0.32, tray: 0.2, handle: 0.36, hug: 0.34 }[pose]) / Math.max(s.x, s.y, s.z)); s.multiplyScalar(k); m.scale.setScalar(k); m.position.copy(c).multiplyScalar(-k);
    gun.position.set(0, 0, 0); gun.rotation.set(0, 0, 0); R.position.set(0, 0, 0); L.position.set(0, 0, 0);
    const basis = (up, back) => { const y = up.normalize(), z = back.addScaledVector(y, -back.dot(y)).normalize(); gun.quaternion.setFromRotationMatrix(M.makeBasis(V().crossVectors(y, z), y, z)); }, palm = (h, x, y, z = 0) => V(x, y, z).applyQuaternion(h.quaternion), at = (g) => ({ p: g.position.clone(), q: g.quaternion.clone() });
    const H0 = { hip: big ? [0, -0.3, -0.8] : { wrap: [0.17, -0.17, -0.44], tray: [0.16, -0.2, -0.4], rod: [0, 0, 0], handle: [0.13, -0.11, -0.52], hug: [0, -0.2, -0.56] }[pose], curl: 0.4 }; if (o.hip) H0.hip = o.hip;
    if (pose === 'wrap') { // циліндр у кулаку: пальці обходять його з далекого боку
      const r = Math.min(s.x, s.z) / 2; orient(R, 1, [0.42, -0.2, 0.88], [-1, 0, 0]); basis(palm(R, 0, 0, -1), V(o.yaw ?? 0, 0, 1)); gun.position.copy(palm(R, -PALM - r, -0.082, 0)).addScaledVector(V(0, 1, 0).applyQuaternion(gun.quaternion), s.y * (o.up ?? 0)); H0.top = V(0, s.y / 2, 0).applyQuaternion(gun.quaternion).add(gun.position); H0.curl = Math.round(clamp((0.028 / (r + 0.009) - 0.18) / 1.05, 0.1, 0.95) * 20) / 20;
    } else if (pose === 'rod') { // довга палиця: кисть біля нижнього кінця, верх перед очима
      const T = V(...(o.dir ?? [-0.1, 0.9, -0.4])).normalize(), at = V(...(o.at ?? [0.2, -0.24, -0.4])), e = gripPose(1, at, T, 0.013, ELBOW.R); H0.hip = [0, 0, 0]; R.position.copy(e.p); R.quaternion.copy(e.q); bendWrist(R, ELBOW.R); H0.curl = 0.9;
      gun.quaternion.setFromUnitVectors(V(0, 0, -1), T); m.rotation.set(0, 0, 0); m.position.set(0, 0, 0); gun.position.copy(at).addScaledVector(T, s.z * o.up);
    } else if (pose === 'tray') { // на відкритій долоні
      orient(R, 1, [0.34, -0.36, 0.87], [-0.12, 1, 0]); basis(palm(R, -1, 0, 0), palm(R, 0, 1, 0)); gun.position.copy(palm(R, -PALM - s.y / 2 - (o.ball ? -0.004 : 0.002) - (o.lift ?? 0), o.ball ? -0.088 : -0.078, 0)); H0.curl = o.ball ? 0.4 : 0.1;
    } else if (pose === 'handle') { // висить на ручці
      orient(R, 1, [0.62, -0.42, 0.66], [0, -1, -0.2]); gun.rotation.set(0, 0.5, 0); gun.position.copy(palm(R, -PALM - 0.008, -0.09, 0)); gun.position.y -= s.y / 2 - (o.bar ?? 0.012) * k; H0.curl = 0.95;
    } else { // обома руками з боків, пальці під дном
      gun.rotation.set(o.tilt ?? 0.22, 0, 0); this.pivot.updateMatrixWorld(true); const ray = new THREE.Raycaster();
      for (const [h, e] of [[L, -1], [R, 1]]) {
        const from = V(e * 2, -s.y * (o.low ?? 0.15), s.z * (o.near ?? 0.12)).applyEuler(gun.rotation); from.x = e * 2; ray.set(from, V(-e, 0, 0)); const hit = ray.intersectObject(m, true)[0], x = hit && hit.point.x * e > s.x * 0.12 ? hit.point.x : e * s.x / 2;
        orient(h, e, [e * 0.3, -0.42, 0.86], [-e * 0.94, 0.34, 0]); h.position.set(x, from.y, from.z).sub(palm(h, -e * PALM, -0.088, 0));
      }
      H0.L = at(L); H0.curl = 0.25;
    }
    H0.R = at(R); H0.gun = at(gun); this.hold = H0;
  }
  /** Кисті тримають справжні щаблі драбини l: ліва парні, права непарні. cam: камера гри, тож місце на екрані збігається. */
  rungs(l, cam) {
    const step = l.step ?? 0.31, last = l.rungs ?? 1e6, y0 = l.r0 ?? l.y0 + 0.28, tx = l.nz, tz = -l.nx, u = (cam.position.y + 0.42 - y0) / step, Q = cam.quaternion.clone().invert(), w = new THREE.Vector3(), dir = (x, y, z) => w.set(x, y, z).applyQuaternion(Q).toArray();
    this.pivot.position.set(0, 0, 0); this.pivot.rotation.set(0, 0, 0); this.cam.fov = cam.fov;
    for (const [h, s] of [[this.L, -1], [this.R, 1]]) {
      const odd = s > 0 ? 1 : 0, top = last - 1 - ((last - 1 - odd) & 1), i = Math.floor((u - odd) / 2) * 2 + odd, f = (u - i) / 2, a = clamp(i - 2, odd, top), b = clamp(i, odd, top), m = clamp(f / 0.3, 0, 1), e = m * m * (3 - 2 * m), out = a === b ? 0 : Math.sin(m * Math.PI) * 0.09, side = s * 0.13;
      orient(h, s, dir(tx * s * 0.22 + l.nx * 0.5, -0.84, tz * s * 0.22 + l.nz * 0.5), dir(-l.nx, 0, -l.nz)); this.curl(h, a !== b && m > 0.1 && m < 0.85 ? 0.35 : 0.9); h.visible = true;
      w.set(l.x + tx * side + l.nx * out, y0 + lerp(a, b, e) * step, l.z + tz * side + l.nz * out).sub(cam.position).applyQuaternion(Q); h.position.copy(w).sub(new THREE.Vector3(-s * (PALM + 0.013), -0.09, 0).applyQuaternion(h.quaternion));
    }
  }
  /** Долоні лежать на краю, за який підтягується: m стан p.mantle. Коли тіло вже нагорі, руки відходять униз. */
  edge(m, cam) {
    const k = clamp(m.t / m.dur, 0, 1), l = Math.hypot(m.x - m.sx, m.z - m.sz) || 1, fx = (m.x - m.sx) / l, fz = (m.z - m.sz) / l, Q = cam.quaternion.clone().invert(), w = new THREE.Vector3(), dir = (x, y, z) => w.set(x, y, z).applyQuaternion(Q).toArray(), smooth3 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    this.pivot.position.set(0, 0, 0); this.pivot.rotation.set(0, 0, 0); this.cam.fov = cam.fov;
    for (const [h, s] of [[this.L, -1], [this.R, 1]]) {
      const grab = smooth3((k - (s > 0 ? 0 : 0.05)) / 0.14), leave = smooth3((k - (s > 0 ? 0.74 : 0.68)) / 0.22), side = s * 0.23, press = smooth3((k - 0.3) / 0.3);
      orient(h, s, dir(-fx * 0.8 - fz * s * 0.25, -0.55 + press * 0.95, -fz * 0.8 + fx * s * 0.25), dir(fx * 0.35, -0.94, fz * 0.35)); this.curl(h, 0.42 - press * 0.3); h.visible = k < 0.98;
      w.set(m.ex - fz * side + fx * 0.2, m.ey + 0.03 - (1 - grab) * 0.45 - leave * 0.5, m.ez + fx * side + fz * 0.2).sub(cam.position).applyQuaternion(Q); h.position.copy(w).sub(new THREE.Vector3(-s * (PALM + 0.013), -0.09, 0).applyQuaternion(h.quaternion));
    }
  }
  /** Куди на екрані припадає точка зброї at: те саме місце перед камерою гри cam на відстані far. */
  onScreen(at, cam, far) { this.scene.updateMatrixWorld(true); const p = this.pivot.localToWorld(at.clone()).project(this.cam), k = Math.tan(cam.fov * Math.PI / 360) * far; return p.set(p.x * k * cam.aspect, p.y * k, -far); }
  shot(kick, item) {
    const sub = { ubgl: 0.115, ubshot: 0.175 }[item], G = this.G, dim = ITEMS[this.att.muzzle?.item] ?? {}; if (G?.under && sub) this.muzzle.position.set(0, G.under[0] - 0.03, G.under[1] - sub); else if (G) this.muzzle.position.set(0, G.muzzle[0], this.tip); this.sub = !!sub;
    this.kick = Math.min(1.5, this.kick + 0.35 + kick * 0.13); this.jolt[1] += 5 + kick * 3.2; this.twist = (Math.random() - 0.5) * 0.16 - 0.05; this.cyc = 0; this.turn = (this.turn ?? 0) + 1; this.fl = this.kind === 'xbow' || (dim.hush && !sub) ? 0 : dim.dim && !sub ? 0.018 : 0.05; this.muzzle.rotation.z = Math.random() * 6; }
  melee(hard = false, long = 0) { this.hard = hard; this.long = long; this.swing = 0; this.guard = 2.6; this.side = -(this.side ?? 1); this.moves = (this.moves ?? -1) + 1; }
  /** Перезарядка, затвор після пострілу й усе рухоме у вогнепальній зброї. Кисті вже стоять на своїх місцях. */
  work(act) {
    const { L, R, part, kind } = this, C = LOADS[kind], how = this.def.load, by = act?.type === 'rounds' && act.uid === this.it?.uid && how !== 'mag' ? roundStage(how, act) : null, on = by ? by.on : act && ['reload', 'unjam', 'check', 'eject'].includes(act.type) ? clamp(act.t / act.dur, 0, 1) * (act.type === 'eject' ? 0.4 : 1) : -1, busy = on >= 0, look = act?.type === 'check', jam = act?.type === 'unjam' || look, P0 = this.pivot, home = { L: poseOf(L), R: poseOf(R) }, v = (a) => new THREE.Vector3(...a), empty = this.it?.ammo === 0;
    const put = (side, at, T, r = 0.008) => gripPose(side === 'R' ? 1 : -1, at.isVector3 ? at : v(at), v(T), r, GELBOW[side]), hand = (side, keys, t) => { const h = this[side]; let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++; blend(h, keys[i - 1][1], keys[i][1], smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))); bendWrist(h, this.elb[side]); };
    for (const q of Object.values(part)) { q.position.set(0, 0, 0); q.rotation.set(0, 0, 0); } this.round.visible = false;
    if (look && how === 'mag') return this.inspect(act, C, home, put);
    if (busy) { const S = STANCE[how], g = STAGE[how], e = track(on, [[0, 0], [g?.in ?? 0.1, 1], [g?.out ?? 0.88, 1], [1, 0]]), bump = g?.seat ? Math.max(0, 1 - Math.abs(on - g.seat) / 0.03) : 0; P0.rotation.x += S[0] * e + bump * 0.05; P0.rotation.y += S[1] * e; P0.rotation.z += S[2] * e; P0.position.x += S[3] * e; P0.position.y += S[4] * e + bump * 0.012; P0.position.z += S[5] * e; }
    const away = put('L', [-0.16, -0.42, 0.12], [0.2, 1, -0.2]);

    if (how === 'mag') {
      const g = STAGE.mag, K = C.rack, rack = g.rack, f = jam ? lerp(rack[0] - 0.02, 1, on) : on, back = K.r ? 0.9 : 1;
      let pull = busy ? track(f, [[rack[1], 0], [rack[2], 1], [rack[2] + 0.012, 1], [rack[3], 0]]) : Math.max(0, 1 - Math.abs(this.cyc - 0.028) / 0.03) * 0.85; if (K.lock && empty && (!busy || f < rack[2])) pull = Math.max(pull, back);
      if (part.bolt) part.bolt.position.z = pull * K.way; if (part.taut) { const wound = !empty && (busy || this.cyc > 0.22); part.taut.visible = wound; part.slack.visible = !wound; part.arrow.visible = wound; }
      if (busy) {
        const m = jam ? 0 : track(f, g.mag), T = [0, 1, GRIPMAG.includes(kind) ? 0.1 : -0.15], off = v([-0.1, -0.34, 0.1]).multiplyScalar(m); if (K.lock || C.mag.down || ['svd', 'mac10', 'vss'].includes(kind)) off.set(m * -0.06, -0.3 * m, 0.06 * m); if (C.mag.up) off.set(m * -0.16, 0.12 * Math.sin(m * Math.PI) - 0.2 * m, 0.1 * m); if (part.mag) { part.mag.position.copy(off); part.mag.visible = !!this.att.mag && f < 0.4 || !jam && f > 0.4 || jam && !!this.att.mag; }
        const onMag = put('L', v(C.mag.at).add(off), T, C.mag.r), reach = track(f, [[g.take[0], 0], [g.take[1], 1], [g.leave[0], 1], [g.leave[1], 0]]); if (!jam) { blend(L, home.L, onMag, reach); bendWrist(L, this.elb.L); if (reach > 0.5) this.curl(L, fist(C.mag.r)); }
        const at = v(K.at); at.z += (f > rack[3] - 0.01 ? 1 - smooth((f - rack[2]) / 0.02) * 0.6 : pull) * K.way * (f < rack[1] ? 0 : 1); const T2 = K.hand === 'R' ? [-1, 0.1, 0] : [1, 0.1, 0], grab = put(K.hand, at, T2, K.r ?? 0.006), w = track(f, [[rack[0], 0], [rack[1], 1], [rack[3], 1], [rack[4], 0]]), h = this[K.hand];
        if (w > 0) { blend(h, poseOf(h), grab, w); bendWrist(h, this.elb[K.hand]); if (w > 0.5) this.curl(h, fist(K.r ?? 0.009)); }
      }
    } else if (how === 'bolt') { // повздовжній затвор: вгору, назад, набої згори, вперед, униз
      const self = this.def.self, t = busy ? on : self ? 1 : this.cyc < 1.3 ? this.cyc / 1.3 : 1, up = self ? 0 : busy ? track(t, [[0.09, 0], [0.14, 1], [0.79, 1], [0.84, 0]]) : track(t, [[0.26, 0], [0.38, 1], [0.7, 1], [0.8, 0]]), z = !busy && self ? Math.max(0, 1 - Math.abs(this.cyc - 0.03) / 0.032) * 0.9 : busy ? track(t, [[0.14, 0], [0.21, 1], [0.7, 1], [0.79, 0]]) : track(t, [[0.38, 0], [0.5, 1], [0.54, 1], [0.7, 0]]), q = part.bolt, turn = up * 1.05;
      q.rotation.z = turn; q.position.set(Math.sin(turn) * C.axis, C.axis * (1 - Math.cos(turn)), z * C.way); const kx = C.knob[0], ky = C.knob[1] - C.axis, at = [kx * Math.cos(turn) - ky * Math.sin(turn), C.axis + kx * Math.sin(turn) + ky * Math.cos(turn), C.knob[2] + z * C.way], grab = put('R', at, [-0.8, 0.5, 0.2], 0.009), w = busy ? track(t, [[0.02, 0], [0.09, 1], [0.21, 1], [0.3, 0], [0.6, 0], [0.69, 1], [0.84, 1], [0.94, 0]]) : track(t, [[0.1, 0], [0.26, 1], [0.8, 1], [0.97, 0]]);
      if (w > 0) { blend(R, home.R, grab, w); bendWrist(R, this.elb.R); if (w > 0.4) this.curl(R, fist(0.009)); if (!busy) { P0.rotation.z -= w * 0.12; P0.rotation.x += w * 0.05; } } if (busy && !jam) this.feed(on, C.port, 4, 0.26, 0.64, 'one', home.L, away, hand, put, true); if (look && this.it.ammo > 0 && z > 0.5) { this.show('one'); this.round.position.set(C.port[0], C.port[1] - 0.022, C.port[2]); }
    } else if (how === 'shells') { // помпа
      const t = busy ? clamp((on - 0.82) / 0.13, 0, 1) : this.cyc < 0.7 ? clamp((this.cyc - 0.2) / 0.4, 0, 1) : 1, z = Math.sin(t * Math.PI) ** 0.8 || 0; if (C.lever) return this.lever(z, busy, on, jam, look, C, home, away, hand, put); part.bolt.position.z = z * C.way; if (!busy) { L.position.z += z * C.way; P0.rotation.x += z * 0.04; }
      else if (!jam) { this.feed(on, C.port, 4, 0.1, 0.72, 'one', home.L, away, hand, put, false); if (on > 0.8) L.position.z += z * C.way; this.rounds.one.visible = false; if (this.round.visible) this.rounds.solo.visible = true; } else { L.position.z += z * C.way; if (look && on > 0.18 && on < 0.8) { P0.rotation.z -= 0.5 * Math.min(1, (on - 0.18) * 8, (0.8 - on) * 8); if (this.it.ammo > 0) { this.show('solo'); this.round.position.set(...C.port); } } }
    } else if (C.muzzle) { // ракету вставляють у ствол спереду
      const q = part.arrow, s = busy && !jam ? track(on, [[0.3, 1], [0.5, 0.45], [0.62, 0]]) : 0; q.visible = busy && !jam ? on > 0.28 : !empty; q.position.set(-0.1 * smooth((s - 0.4) / 0.6), -0.3 * smooth((s - 0.4) / 0.6), -0.24 * Math.min(1, s * 2.2)); if (busy) P0.rotation.y -= 0.24 * track(on, [[0.05, 0], [0.25, 1], [0.75, 1], [0.95, 0]]);
      if (busy && !jam) { const grab = put('L', v([0, 0.024, -0.44]).add(q.position), [0.1, 0.2, -1], 0.03); hand('L', [[0.04, home.L], [0.2, away], [0.27, away], [0.34, grab], [0.68, grab], [0.86, home.L]], on); this.curl(L, 0.4); }
    } else if (how === 'break' || how === 'drum') {
      const g = STAGE[how], open = busy ? track(on, g.open) : 0, B = part.barrel, y0 = -0.004, z0 = -0.064, a = -open * 0.62;
      const swing = (p) => { const y = p.y - y0, z = p.z - z0; return new THREE.Vector3(p.x, y0 + y * Math.cos(a) - z * Math.sin(a), z0 + y * Math.sin(a) + z * Math.cos(a)); };
      if (B) { B.rotation.x = a; const o = swing(new THREE.Vector3()); B.position.copy(o); } if (how === 'drum') { const q = part.mag; q.position.set(-(C.out ?? 0.036) * open, -0.012 * open, 0); if (!busy) { const n = ((this.turn ?? 0) - 1 + smooth(this.cyc / 0.12)) * Math.PI / 3; q.rotation.z = n; q.position.set(Math.sin(n) * 0.0185, 0.0185 * (1 - Math.cos(n)), 0); } }
      if (busy) {
        const move = (e) => (B ? { p: swing(e.p), q: e.q.clone().premultiply(QA.setFromAxisAngle(AX, a)) } : { p: e.p, q: e.q }), fore = move(home.L), hole = how === 'drum' ? v([-(C.out ?? 0.036), 0.008, 0.012]) : swing(v(C.breech)), feed = put('L', hole.clone().add(v([-0.04, 0.004, 0.06])), [0.3, 1, 0.35], 0.012), wait = put('L', hole.clone().add(v([-0.07, 0.02, 0.14])), [0.3, 1, 0.35], 0.012);
        hand('L', [[g.away[0], fore], [g.away[1], away], [g.back[0], away], [g.back[1], wait], [g.push, feed], [g.leave[0], feed], [g.leave[1], fore], [1, fore]], jam ? 0 : on); this.curl(L, !jam && on > g.away[0] && on < g.leave[0] + 0.05 ? 0.45 : 0.6);
        if (look && this.it.ammo > 0 && open > 0.4 && how === 'break') { this.show(this.it.ammo > 1 ? 'shell' : 'solo'); this.round.position.copy(swing(v(C.breech).add(v([0, 0, 0.012])))); this.round.rotation.set(a, 0, 0); }
        if (look && how === 'drum') this.chambers(this.it.ammo, part.mag, open, C.big); else if (this.brass) this.brass.visible = false;
        if (!jam && (by ? by.full : on > g.away[1] && on < g.push + 0.01)) { this.show(how === 'drum' ? 'one' : by || C.shells === 1 ? 'solo' : 'shell'); this.round.position.copy(PA.set(PALM + 0.02, -0.128, -0.022).applyQuaternion(L.quaternion)).add(L.position); this.round.rotation.set(a, 0, 0); this.round.scale.setScalar(C.fat ?? (how === 'drum' && !C.big ? 0.8 : 1)); }
      }
    }
  }
  /** Підствольна зброя: ліва рука бере набій і подає його до її казенника. */
  slip(act) {
    const { L } = this, G = this.G, f = clamp(act.t / act.dur, 0, 1), e = track(f, [[0, 0], [0.12, 1], [0.86, 1], [1, 0]]), gl = this.att.under?.item === 'ubgl', P0 = this.pivot; P0.rotation.x += 0.16 * e; P0.rotation.z -= 0.34 * e; P0.position.x -= 0.04 * e; P0.position.y += 0.05 * e;
    const home = poseOf(L), put = (at) => gripPose(-1, new THREE.Vector3(...at), new THREE.Vector3(0.3, 1, 0.35), 0.014, GELBOW.L), hole = [0, G.under[0] - 0.034, G.under[1] + (gl ? -0.13 : 0.05)], away = put([-0.16, -0.42, 0.12]), feed = put([hole[0] - 0.02, hole[1] - 0.03, hole[2] - (gl ? 0.03 : 0)]);
    const keys = [[0, home], [0.18, away], [0.34, away], [0.56, feed], [0.72, feed], [0.96, home], [1, home]]; let i = 1; while (i < keys.length - 1 && f > keys[i][0]) i++; blend(L, keys[i - 1][1], keys[i][1], smooth((f - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))); bendWrist(L, this.elb.L); this.curl(L, 0.5);
    if (f > 0.3 && f < 0.64) { this.show('solo'); this.round.position.copy(PA.set(PALM + 0.02, -0.128, -0.022).applyQuaternion(L.quaternion)).add(L.position); this.round.scale.setScalar(gl ? 1.9 : 1); }
  }
  /** Важіль під руків'ям: права рука відкидає його вперед і вертає; набої ліва рука подає збоку. */
  lever(z, busy, on, jam, look, C, home, away, hand, put) {
    const { R, part } = this, a = -z * C.way, p = new THREE.Vector3(...C.lever), turn = (v) => v.sub(p).applyAxisAngle(AX, a).add(p); part.bolt.rotation.x = a; part.bolt.position.copy(turn(new THREE.Vector3()));
    if (busy && !jam) { this.feed(on, C.port, 4, 0.1, 0.72, 'one', home.L, away, hand, put, false); } else if (look && on > 0.18 && on < 0.8) { this.pivot.rotation.z -= 0.5 * Math.min(1, (on - 0.18) * 8, (0.8 - on) * 8); if (this.it.ammo > 0) { this.show('one'); this.round.position.set(...C.port); } }
    turn(R.position); R.quaternion.premultiply(QA.setFromAxisAngle(AX, a * 0.8)); this.pivot.rotation.x += z * 0.05;
  }
  /** Магазин виймають і повертають до очей торцем: у горловині видно верхні набої й те, як глибоко вони сидять. */
  inspect(act, C, home, put) {
    const { L, part } = this, t = act.t / act.dur, q = part.mag, P0 = this.pivot, m = track(t, [[0.05, 0], [0.24, 1], [0.76, 1], [0.94, 0]]), near = track(t, [[0.18, 0], [0.36, 1], [0.66, 1], [0.82, 0]]), id = this.att.mag?.item;
    P0.rotation.x += 0.12 * m; P0.rotation.z -= 0.3 * m; P0.position.y -= 0.07 * near; P0.updateMatrix();
    if (!q || !id) return; const geo = q.geometry, bb = geo.boundingBox ?? (geo.computeBoundingBox(), geo.boundingBox), c = bb.getCenter(new THREE.Vector3()), M = this.unlid(q, `${this.kind}|${id}`, this.it.ammo / weaponStats(this.it).mag, ITEMS[id].ammo, m > 0.3), top = new THREE.Vector3(...M.at);
    const down = new THREE.Vector3(-0.03, -0.2 * m, 0.05 * m).multiplyScalar(m), eye = new THREE.Vector3(-0.035, -0.035, -0.235).applyMatrix4(new THREE.Matrix4().copy(P0.matrix).invert()), turn = new THREE.Quaternion().copy(P0.quaternion).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(1.12, 0, 0.16))), rot = new THREE.Quaternion().slerp(turn, near);
    const from = top.clone().add(down), mid = from.lerp(eye, near); q.visible = true; q.quaternion.copy(rot); q.position.copy(mid).sub(top.clone().applyQuaternion(rot));
    const y = Math.max(bb.min.y + 0.03, bb.max.y - 0.11), low = new THREE.Vector3(c.x, y, geoZ(geo, y) ?? c.z), hold = new THREE.Vector3(...C.mag.at).lerp(low, near).applyQuaternion(rot).add(q.position), T = new THREE.Vector3(0, 1, -0.1).applyQuaternion(rot), on = put('L', hold, T.toArray(), C.mag.r), w = track(t, [[0, 0], [0.07, 1], [0.93, 1], [1, 0]]);
    blend(L, home.L, on, w); bendWrist(L, this.elb.L); if (w > 0.5) this.curl(L, fist(C.mag.r));
  }
  /** Знімає з магазина кришку на час огляду; update() щокадру повертає її назад. */
  unlid(mesh, key, k, ammo, show = true) {
    const M = magMouth(key, mesh.geometry, ammo); if (!show) return M; this.lid = [mesh, mesh.geometry, M.root]; mesh.geometry = M.geo; if (M.root.parent !== mesh) mesh.add(M.root); M.root.visible = true; M.fill(k); return M;
  }
  /** Набої в барабані револьвера, видно ззаду, коли його відкинуто. */
  chambers(n, drum, open, big = 1) {
    const B = (this.brass ??= (() => { const g = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: '#d9a94e', metalness: 0.75, roughness: 0.32 }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, q = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.004, 14), mt); q.rotation.x = H; q.position.set(Math.sin(a) * 0.0115, 0.0185 + Math.cos(a) * 0.0115, -0.0115); g.add(q); } return g; })());
    if (B.parent !== drum) drum.add(B); B.scale.set(big, big, 1); B.position.y = 0.0185 * (1 - big); B.visible = open > 0.05; B.children.forEach((q, i) => { q.visible = i < n; });
  }
  /** Лікті стоять у камері, хоч куди хитнуло зброю: E їхні місця. */
  elbows(E) { PM.compose(this.pivot.position, this.pivot.quaternion, ONE).invert(); for (const q of ['L', 'R']) this.elb[q] = PA.set(...E[q]).applyMatrix4(PM).toArray(); }
  /** Набивання магазина: ліва рука раз за разом кладе набій згори й дотискає (або виймає). */
  load(a, top) {
    const { L, R } = this, t = clamp(1 - (a.at - a.t) / a.each, 0, 1), k = a.out ? 1 - t : t, far = 1 - smooth(k / 0.55), push = smooth((k - 0.5) / 0.3) * (1 - smooth((k - 0.86) / 0.14)), U = new THREE.Vector3(0, 1, 0).applyQuaternion(this.gun.quaternion), at = top.clone().addScaledVector(U, 0.016 + far * 0.03 - push * 0.012); at.x -= 0.012 + far * 0.07; at.z += 0.012 + far * 0.03;
    orient(L, -1, [-0.78, -0.3, 0.55], [0.5, -0.85, -0.1]); L.position.copy(at).sub(PA.set(PALM + 0.02, -0.128, -0.022).applyQuaternion(L.quaternion)); L.userData.c.quaternion.identity(); this.curl(L, 0.45); L.visible = true; this.round.visible = false;
    if (k < 0.8) { this.show('one'); this.round.position.copy(at).addScaledVector(U, -0.004); this.round.quaternion.copy(this.gun.quaternion); this.round.position.z -= 0.012; } this.pivot.position.x -= 0.09; this.pivot.position.y += 0.04 - push * 0.004; this.pivot.position.z += 0.06;
  }
  show(name) { this.round.visible = true; this.round.scale.setScalar(1); this.round.rotation.set(0, 0, 0); for (const [n, m] of Object.entries(this.rounds)) m.visible = n === name; }
  /** Ліва рука n разів подає набій у вікно port, від f0 до f1. down: згори, інакше знизу. */
  feed(on, port, n, f0, f1, name, home, away, hand, put, down) {
    const at = new THREE.Vector3(...port), T = down ? [0.75, 0.6, 0.2] : [0.1, 1, 0.3], from = at.clone().add(new THREE.Vector3(-0.09, down ? 0.07 : -0.1, 0.07)), near = put('L', from, T, 0.012), push = put('L', at.clone().add(new THREE.Vector3(-0.04, down ? 0.03 : -0.03, 0.02)), T, 0.012), keys = [[f0 - 0.08, home], [f0, near]], w = (f1 - f0) / n;
    for (let i = 0; i < n; i++) keys.push([f0 + (i + 0.5) * w, push], [f0 + (i + 1) * w, i === n - 1 ? near : near]); keys.push([f1 + 0.09, home]); hand('L', keys, on); this.curl(this.L, on > f0 - 0.04 && on < f1 + 0.04 ? 0.45 : 0.6);
    const c = ((on - f0) / w) % 1; if (on > f0 && on < f1 && c < 0.52) { this.show(name); this.round.position.copy(PA.set(PALM + 0.02, -0.128, -0.02).applyQuaternion(this.L.quaternion)).add(this.L.position); }
  }
  /**
   * Порожні руки. Спокійно висять унизу, у ходьбі й бігу махають навперемінно, у стрибку розходяться.
   * Кулаки перед собою лише в бійці: guard секунд після удару.
   */
  freeHands(dt, me, pace, look) {
    this.guard = Math.max(0, (this.guard ?? 0) - dt); this.fight = lerp(this.fight ?? 0, this.guard > 0 ? 1 : 0, Math.min(1, dt * (this.guard > 0 ? 16 : 4))); this.stride = lerp(this.stride ?? 0, me.grounded && pace > 0.3 ? 1 : 0, Math.min(1, dt * 6)); this.fly = lerp(this.fly ?? 0, me.grounded ? 0 : 1, Math.min(1, dt * 7)); this.idle = (this.idle ?? 0) + dt;
    const act = choreOf(me.action) ?? (me.swim ? me.pace > 0.35 ? 'swim' : 'tread' : null), gest = act ? null : gestOf(me), own = !!CHORES[act] && !me.action, job = gest ?? (CHORES[act] ? act : null); if (job) { if ((gest || own) && this.chore !== job) this.gt = 0; this.gt = (this.gt ?? 0) + dt; this.chore = job; this.toil = gest || own ? this.gt : me.action.t; this.done = gest || own ? 0 : me.action.t / me.action.dur; } this.busy = this.chore ? lerp(this.busy ?? 0, job ? 1 : 0, Math.min(1, dt * 9)) : 0;
    const { L, R, run } = this, w = this.fight, breath = Math.sin(this.idle * 1.5) * 0.004, tmp = (this.tmp ??= { p: new THREE.Vector3(), q: new THREE.Quaternion() });
    for (const [h, q] of [[R, 1], [L, -1]]) {
      const sw = Math.sin(this.bob) * q * this.stride, front = Math.max(0, sw), slow = Math.sin(this.idle * 0.7 + q) * 0.004, f = this.side === q ? punch(this.swing) : 0, g = Math.max(0, f);
      // мах: уперед рука йде вгору й до середини, назад зникає за межею кадру
      const x = q * (0.2 - front * lerp(0.035, 0.075, run) + this.fly * 0.05), y = -0.3 + breath * (1 - run) + slow + front * lerp(0.05, 0.13, run) - Math.max(0, -sw) * 0.08 + this.fly * 0.07, z = -0.42 - sw * lerp(0.05, 0.09, run) - this.fly * 0.03;
      orient(h, q, [q * lerp(0.12, 0.34, run), lerp(-0.52, -0.72, run) + sw * 0.1, 0.8 - run * 0.2], [-q * 0.94, lerp(-0.3, 0.12, this.fly), lerp(0.18, 0, run)]); h.position.set(x, y, z);
      if (w > 0.01) { // стійка: удар випрямляє руку й повертає кулак
        tmp.p.copy(h.position); tmp.q.copy(h.quaternion); orient(h, q, [q * lerp(0.42, 0.3, g), lerp(-0.78, -0.3, g), lerp(0.5, 0.92, g)], [-q * lerp(0.9, 0.25, g), lerp(-0.1, -0.95, g), lerp(0.42, 0, g)]);
        PA.set(0, -0.09, 0).applyQuaternion(h.quaternion).negate(); PA.x += q * lerp(0.15, 0.03, g); PA.y += lerp(-0.13, -0.05, g) + breath * 2 + (this.side !== q ? 0.02 * punch(this.swing) : 0); if (this.hard) { PA.x -= q * 0.1 * Math.sin(Math.min(1, g) * Math.PI); PA.y += lerp(0, 0.1, g) - (f < 0 ? 0.16 : 0) * -f * 4; } PA.z += -0.42 - f * (this.hard ? 0.36 : 0.3); h.position.copy(tmp.p).lerp(PA, w); QA.copy(h.quaternion); h.quaternion.copy(tmp.q).slerp(QA, w);
      }
      const flat = this.flat * (1 - w); if (flat > 0.01) { const e = this.paw(q, look, PAW); h.position.lerp(e.p, flat); h.quaternion.slerp(e.q, flat); }
      if (this.busy > 0.01) { const c = CHORES[this.chore](q, this.toil, this.done); tmp.p.copy(h.position); tmp.q.copy(h.quaternion); orient(h, q, c.arm, c.palm); h.position.lerpVectors(tmp.p, PA.set(...c.p), this.busy); QA.copy(h.quaternion); h.quaternion.copy(tmp.q).slerp(QA, this.busy); if (this.busy > 0.5) { this.curl(h, c.curl); bendWrist(h, ELBOW[q > 0 ? 'R' : 'L']); continue; } }
      this.curl(h, flat > 0.5 ? (this.crawling > 0.3 && PAW.lift < 0.1 ? 0.3 : 0.15) : w > 0.6 ? 1.4 : w > 0.25 ? 0.7 : run > 0.5 ? 0.7 : run > 0.2 ? 0.45 : this.fly > 0.5 ? 0.2 : 0.3); bendWrist(h, ELBOW[q > 0 ? 'R' : 'L']);
    }
  }
  /**
   * Повзе лежачи: кисть q лягає на землю попереду, тягне тіло й переноситься далі; руки працюють по черзі, а нерухомі просто спираються.
   * Місце рахується від землі під очима, тож воно те саме, куди б гравець не дивився. Вертає в out позу в осях сцени, inPivot: в осях зброї.
   */
  paw(q, look, out, inPivot = false) {
    const c = (((this.stroke / (2 * Math.PI) + (q > 0 ? 0 : 0.5)) % 1) + 1) % 1, k = this.crawling, pull = c < 0.6 ? c / 0.6 : 1 - smooth((c - 0.6) / 0.4), lift = c < 0.6 ? 0 : Math.sin((c - 0.6) / 0.4 * Math.PI), h = (this.ghost ??= new THREE.Object3D());
    const x = q * lerp(0.15, 0.13 + pull * 0.05, k), y = -0.255 + lift * 0.075 * k, z = lerp(-0.6, -0.74 + pull * 0.4, k); QB.setFromAxisAngle(AX, -(look.cam?.rotation.x ?? 0));
    orient(h, q, [q * lerp(0.12, pull * 0.16 - 0.04, k), -0.42 + (pull * 0.2 + lift * 0.1) * k, 0.9], [-q * 0.12, -1, -0.1 - lift * 0.5 * k]); out.p.set(x, y, z).applyQuaternion(QB); out.q.copy(QB).multiply(h.quaternion); out.p.sub(PA.set(0, -0.09, 0).applyQuaternion(out.q)); out.lift = lift;
    if (inPivot) { PM.compose(this.pivot.position, this.pivot.quaternion, ONE).invert(); out.p.applyMatrix4(PM); out.q.premultiply(QB.setFromRotationMatrix(PM)); } return out;
  }
  curl(h, v) { const u = h.userData; if (u.curl === v) return; u.curl = v; u.h.geometry = handGeo(v, u.s, u.tint ?? null); u.h.material = u.tint ? clothMat : skinMat; }

  /** Вудка живе: замах, клювання, згин під рибою, ліва рука крутить котушку. tip: де кінчик на екрані. */
  angle(dt, me) {
    const D = this.hold && ITEMS[this.it?.item]?.test ? me.action?.type === 'fish' ? me.action : {} : null; this.tip = null; if (!D) { this.bent = 0; return; }
    const P0 = this.pivot, t = D.t ?? 9, f = D.fight, load = f ? Math.min(1.15, f.pull) : 0, shake = f ? (D.hard ? 0.02 : 0.006) * (0.4 + load) : 0; this.crank = (this.crank ?? 0) + (D.reeling ? dt * (f ? 9 : 5) : 0); this.near = lerp(this.near ?? 0, D.type ? 1 : 0, Math.min(1, dt * 5)); this.lean = lerp(this.lean ?? 0, f ? (D.reeling ? 0.16 : 0.05) : D.on ? 0.1 : 0, Math.min(1, dt * 6));
    P0.rotation.x += track(Math.min(t, 1), [[0, 0], [0.16, 0.75], [0.34, -0.42], [0.6, 0.04], [1, 0]]) * (D.type ? 1 : 0) + this.lean + Math.sin(this.cyc * 31) * shake + (D.on ? Math.max(0, Math.sin(this.cyc * 13)) * 0.02 : 0); P0.rotation.y += Math.sin(this.cyc * 2.3) * 0.05 * load + Math.sin(this.cyc * 23) * shake; P0.position.z += this.lean * 0.25;
    const want = f ? 0.12 + load * 0.5 : D.on ? 0.1 + Math.max(0, Math.sin(this.cyc * 13)) * 0.12 : t < 0.5 && D.type ? Math.sin(t * 13) * 0.3 : D.reeling ? 0.06 : 0; this.bent = lerp(this.bent ?? 0, want, Math.min(1, dt * 14)); const m = this.gun.children[0], mesh = m?.children[0]; if (!mesh) return;
    if (!mesh.userData.flat) { mesh.geometry = mesh.geometry.clone(); mesh.userData.flat = Float32Array.from(mesh.geometry.attributes.position.array); } const A = mesh.geometry.attributes.position, F = mesh.userData.flat, bend = (z) => (z < 0.2 ? this.bent * (0.2 - z) ** 2 : 0);
    if (Math.abs((mesh.userData.k ?? 0) - this.bent) > 0.002) { mesh.userData.k = this.bent; for (let i = 0; i < F.length; i += 3) { const d = bend(F[i + 2]); A.array[i + 1] = F[i + 1] - d; A.array[i + 2] = F[i + 2] + d * this.bent * 0.6; } A.needsUpdate = true; }
    if (this.near > 0.02) { const L = this.L, z = this.it.item === 'rod' ? 0.33 : 0.34, y = this.it.item === 'rod' ? 0.046 : -0.036, c = this.crank; this.gun.updateMatrix(); m.updateMatrix(); L.visible = true; this.curl(L, 1); L.position.set(-0.03, y + Math.cos(c) * 0.026, z + Math.sin(c) * 0.026).applyMatrix4(m.matrix).applyMatrix4(this.gun.matrix); orient(L, -1, [-0.42, -0.5, 0.76], [0.85, 0.35, 0.2]); L.position.x -= 0.035; L.position.y -= 0.03 + (1 - this.near) * 0.3; L.position.z += 0.07; }
    P0.updateMatrixWorld(true); const end = bend(-0.695); this.tip = (this.tipAt ??= new THREE.Vector3()).set(0, 0.03 - end, -0.695 + end * this.bent * 0.6).applyMatrix4(mesh.matrixWorld);
  }
  /** Точка сцени рук, перенесена у світ: там, де її видно на екрані. */
  toWorld(p, cam, far = 1.4) { const q = p.clone().applyMatrix4(this.cam.matrixWorldInverse).applyMatrix4(this.cam.projectionMatrix); q.z = 0.5; q.unproject(cam).sub(cam.position).normalize(); return q.multiplyScalar(far).add(cam.position); }
  /** Струмінь із шийки до горловини. */
  pour(what, from, to, t) {
    const J = this.jet; J.visible = true; J.material.color.set({ water: '#bcd6dc', oil: '#a8741c', fuel: '#d9c98a' }[what]); J.position.copy(from).add(to).multiplyScalar(0.5); const d = to.clone().sub(from), l = d.length(), k = 1 + Math.sin(t * 23) * 0.12; J.scale.set(k, l, k); J.quaternion.setFromUnitVectors(AY, d.divideScalar(-l));
  }
  update(dt, me, look, light, aspect) {
    this.jet.visible = false; if (this.lid) { const [m, g, r] = this.lid; m.geometry = g; r.visible = false; this.lid = null; } if (this.topping) { for (const o of this.topping.children) o.visible = true; this.topping = null; }
    const G = this.G, use = me.action?.type === 'use', wantAds = (G || this.view) && look.ads && !me.action ? 1 : 0;
    this.ads += (wantAds - this.ads) * Math.min(1, dt * 12); this.kick = lerp(this.kick, 0, Math.min(1, dt * 10)); this.swing = Math.min(1, this.swing + dt / (this.long || (this.def?.rate ?? 0.45))); this.draw = Math.min(1, this.draw + dt * 3.4); this.fl -= dt;
    this.low = lerp(this.low ?? 0, G && look.low && !me.action && !(this.fl > 0) && this.kick < 0.2 ? 1 : 0, Math.min(1, dt * (look.low ? 7 : 13)));
    this.sway[0] = lerp(this.sway[0], clamp(look.dx * 0.02, -1, 1), Math.min(1, dt * 9)); this.sway[1] = lerp(this.sway[1], clamp(look.dy * 0.02, -1, 1), Math.min(1, dt * 9));
    for (let n = 4; n--;) { const J = this.jolt, h = dt / 4; J[1] += (-J[0] * 420 - J[1] * 26) * h; J[0] += J[1] * h; } this.cyc += dt; // віддача: пружина, що трохи перелітає назад
    const lying = me.prone && !me.swim && !(me.down > 0), moving = lying && me.grounded && me.pace > 0.12; this.flat = lerp(this.flat, lying ? 1 : 0, Math.min(1, dt * 5)); this.crawling = lerp(this.crawling, moving ? 1 : 0, Math.min(1, dt * 6)); if (this.crawling < 0.01) this.crawling = 0; if (moving) this.stroke += dt * me.pace * CRAWL;
    const pace = me.grounded ? me.pace : 0; this.bob += dt * (pace > 5 ? 11.5 : pace > 0.3 ? 8 : 1.4);
    const a = this.ads, free = 1 - a * 0.9, creep = this.crawling * (1 - a) * (me.action ? 0 : 1), amp = (this.crawling > 0.5 ? 0.0022 : pace > 5 ? 0.024 : pace > 0.3 ? 0.01 : 0.0022) * free, bx = Math.cos(this.bob) * amp, by = -Math.abs(Math.sin(this.bob)) * amp, P0 = this.pivot, L = this.L, R = this.R;
    const hip = G?.hip ?? { item: this.hold?.hip, carry: this.hold?.hip }[this.kind] ?? [0, 0, 0];
    this.run = lerp(this.run, pace > 5 && !a && !me.action ? 1 : 0, Math.min(1, dt * 7)); const S = this.sway, dr = (1 - this.draw) ** 2;
    P0.position.set(lerp(hip[0], 0, a) + bx - S[0] * 0.025 * free, lerp(hip[1], G ? -this.sight : hip[1], a) + by + S[1] * 0.02 * free - dr * 0.35, lerp(hip[2], G?.ads ?? hip[2], a));
    const J = this.jolt[0], own = G || this.hold ? 1 : 0.25; P0.position.z += J * 0.1 * (1 - a * 0.4); P0.position.y -= this.run * (own < 1 ? 0.02 : 0);
    P0.rotation.set(J * 0.42 * (1 - a * 0.8) - dr * 0.8 - this.run * 0.22 * own, (G ? 0.035 * (1 - a) : 0) + this.run * 0.5 * own + S[0] * 0.05 * free, S[0] * 0.06 * free + J * this.twist * free);
    if (this.low > 0.001) { const w = this.low * this.low * (3 - 2 * this.low) * (1 - this.run * 0.55) * (1 - creep * 0.5), s = this.short; P0.rotation.x -= w * (s ? 0.62 : 0.5); P0.rotation.y += w * (s ? 0.16 : 0.42); P0.rotation.z += w * (s ? 0.05 : 0.16); P0.position.x -= w * (s ? 0.02 : 0.03); P0.position.y -= w * (s ? 0.05 : 0.055); P0.position.z += w * 0.03; } // зброю опущено дулом до землі
    if (creep && this.kind !== 'fists') { const s = Math.sin(this.stroke), g = Math.cos(this.stroke); P0.position.x += creep * s * 0.022; P0.position.y += creep * (Math.abs(g) * 0.022 - 0.012); P0.position.z += creep * g * 0.045; P0.rotation.z += creep * (s * 0.09 - (G && !this.short ? 0.28 : 0)); P0.rotation.y += creep * (s * 0.05 + (G && !this.short ? 0.2 : 0)); } // повзе зі зброєю: вона йде за правим ліктем
    // приземлення: руки просідають і вертаються; у польоті трохи відстають
    if (me.grounded && this.air > 0.25) this.thud = Math.min(1, this.air * 1.1); this.air = me.grounded ? 0 : (this.air ?? 0) + dt; this.thud = lerp(this.thud ?? 0, 0, Math.min(1, dt * 6)); this.hop = lerp(this.hop ?? 0, me.grounded || me.climb ? 0 : clamp((me.vy ?? 0) * 0.008, -0.045, 0.03), Math.min(1, dt * 8)); P0.position.y -= (this.thud * 0.07 + this.hop) * free; P0.rotation.x -= this.thud * 0.1 * free;
    this.gun.position.set(0, 0, 0); this.gun.rotation.set(0, 0, 0);

    if (G) {
const pistol = this.short, post = this.att.under?.item === 'grip' ? [G.under[0] - 0.055, G.under[1]] : UPRIGHT.includes(this.kind) ? [G.L[1] - 0.012, G.L[2]] : null, straight = !pistol && G.R[1] > -0.035 && G.R[2] > 0.07; // straight: шийка приклада замість пістолетного руків'я
      const rr = straight || pistol ? 0.019 : 0.0165, T = straight ? [0, 0.8, -0.6] : [0, 0.96, -0.28]; this.curl(R, `t${rr}`); clasp(R, 1, PA.set(0, G.R[1] + (straight ? 0.004 : -0.002), G.R[2] - 0.004), Z0.set(...T), rr, straight ? [0.62, -0.25, 0.75] : [0.3, -0.1, 0.95]); this.elbows(CELBOW); bendWrist(R, this.elb.R); L.visible = R.visible = true;
      if (post) { this.curl(L, 'g0.016'); clasp(L, -1, PA.set(0, ...post), Z0.set(0, 1, 0), 0.016, [-0.35, 0, 0.94]); }
      else if (pistol) { this.curl(L, 'g0.03'); clasp(L, -1, PA.set(0.002, G.R[1] - 0.014, G.R[2] - 0.012), Z0.set(0, 0.96, -0.28), 0.03, [-0.35, -0.1, 0.93]); }
      else { const f = foreOf(this.kind, this.m, G.L); this.curl(L, `g${f.r.toFixed(3)}`); orient(L, -1, [-0.62, -0.38, 0.7], [0.4, 0.92, 0]); L.position.copy(PA.set(PALM + f.r, -0.082, 0).applyQuaternion(L.quaternion)).negate().add(PA.set(0, f.y, G.L[2])); } bendWrist(L, this.elb.L);
      const sub = me.action?.sub; this.work(sub ? null : me.action); if (sub) this.slip(me.action);
    } else if (this.kind === 'fists') { 
      L.visible = R.visible = true; this.freeHands(dt, me, this.flat > 0.5 ? 0 : pace, look);
    } else if (this.hold) { // річ і кисті вже зведено в grab(): рухаються разом
      const h = this.hold; for (const [o, k] of [[this.gun, h.gun], [R, h.R], [L, h.L]]) if (k) { o.position.copy(k.p); o.quaternion.copy(k.q); } this.curl(R, h.curl); if (h.L) this.curl(L, h.curl); R.visible = true; L.visible = !!h.L;
      this.round.visible = false; if (me.action?.type === 'rounds' && h.top) this.load(me.action, h.top);
      if (me.action?.type === 'check' && this.def.cap) { // магазин у руці: торцем до очей
        const g = this.gun.children[0], mesh = g?.children[0], e = track(me.action.t / me.action.dur, [[0, 0], [0.25, 1], [0.8, 1], [1, 0]]);
        if (mesh) { const M = this.unlid(mesh, this.it.item, this.it.ammo / this.def.cap, this.def.ammo); for (const o of g.children) if (o !== mesh) o.visible = false; this.topping = g; const at = PA.set(...M.at).applyEuler(g.rotation).add(g.position), p = this.gun.position, c = at.applyQuaternion(this.gun.quaternion).add(p).clone(), Q = QA.setFromAxisAngle(AX, 0.95 * e); for (const o of [this.gun, R, h.L && L]) if (o) { o.position.sub(c).applyQuaternion(Q).add(c); o.quaternion.premultiply(Q); } P0.position.lerp(PA.set(0.01 - c.x, -0.035 - c.y, -0.25 - c.z), e); }
      }
      if (choreOf(me.action) === 'pour') { // нахиляє посудину над грядкою
        const F = me.action, e = F.type === 'fluid' ? Math.min(1, F.t / 0.7, Math.max(0, (F.dur - F.t) / 0.4)) : track(F.t / F.dur, [[0, 0], [0.3, 1], [0.78, 1], [1, 0]]), two = !!h.L, c = (two ? this.gun : R).position.clone(), ax = two ? PA.set(1, 0, 0) : PA.set(0, 1, 0).applyQuaternion(R.quaternion); // пляшку вертає передпліччя, казан хилять обома руками
        for (const [o, k] of two ? [[this.gun, -1.25], [R, -0.3], [L, -0.3]] : [[this.gun, 1.95], [R, 1.95]]) { QA.setFromAxisAngle(ax, k * e); if (!two || o !== this.gun) o.position.sub(c).applyQuaternion(QA).add(c); else o.position.y += 0.03 * e; if (!two && o === this.gun) o.position.sub(c).applyQuaternion(QA).add(c); o.quaternion.premultiply(QA); } P0.position.y += e * 0.07 + Math.sin(me.action.t * 7) * 0.004 * e; P0.position.x -= e * 0.06 * (h.L ? 0 : 1); P0.position.z -= e * 0.08;
        const at = F.type === 'fluid' && LID_AT[this.it?.item], m = this.gun.children[0]; if (at && m) { // шийка над самою горловиною, струмінь падає туди, куди дивиться приціл
          m.updateMatrix(); this.gun.updateMatrix(); PA.set(...at).applyMatrix4(m.matrix).applyMatrix4(this.gun.matrix); P0.position.lerp(Z0.set(0.03, 0.085 + Math.sin(F.t * 7) * 0.003, -0.62).sub(PA), e); if (e > 0.9) this.pour(F.what, PA, Z0.set(0, 0, -0.95).sub(P0.position), F.t);
        }
      }
      if (me.action?.type === 'lid' && LID_AT[this.it?.item]) { // ліва рука крутить кришку, права тримає каністру
        const A = me.action, e = track(A.t / A.dur, [[0, 0], [0.22, 1], [0.82, 1], [1, 0]]), m = this.gun.children[0], a = Math.sin(A.t * 11) * 0.5; if (m) { P0.position.y += e * 0.16; P0.position.x -= e * 0.1; P0.position.z -= e * 0.06; m.updateMatrix(); this.gun.updateMatrix(); L.visible = true; this.curl(L, 0.72); PA.set(...LID_AT[this.it.item]).applyMatrix4(m.matrix).applyMatrix4(this.gun.matrix); orient(L, -1, [-0.62 + a * 0.12, 0.05, 0.75], [0.35 + a * 0.4, -0.92, 0.1]); Z0.set(0, -0.098, 0).applyQuaternion(L.quaternion); L.position.copy(PA).sub(Z0); L.position.y += 0.035 + (1 - e) * -0.35; L.position.x -= (1 - e) * 0.2; }
      }
      if (choreOf(me.action) === 'dig') { const A = me.action, e = track(A.t / A.dur, [[0, 0], [0.08, 1], [0.94, 1], [1, 0]]), c = (A.t / 0.8) % 1, j = track(c, [[0, 0], [0.3, 1], [0.6, 0.6], [1, 0]]), at = R.position.clone(), Q = QA.setFromAxisAngle(AX, -1.75 * e); for (const o of [this.gun, R]) { o.position.sub(at).applyQuaternion(Q).add(at); } this.gun.quaternion.premultiply(Q); P0.position.y += e * (0.06 - j * 0.09); P0.position.z -= e * j * 0.1; P0.rotation.z += e * Math.sin(c * 6.283) * 0.05; }
      if (this.def.onStick) { this.dip = lerp(this.dip ?? 0, me.roasting && !use ? 1 : 0, Math.min(1, dt * 4)); P0.rotation.x -= this.dip * 0.2; P0.position.y -= this.dip * 0.03; if (this.dip > 0.05) P0.rotation.z += Math.sin(this.bob * 0.6) * 0.06 * this.dip; }
      if (use) { const f = me.action.t / me.action.dur, up = Math.min(1, Math.sin(f * Math.PI) * 2.6), eat = ['food', 'drink'].includes(this.def.kind); if (!h.L) P0.position.x -= up * 0.1; P0.position.y += up * (eat ? 0.1 : 0.03) + Math.sin(me.action.t * 9) * 0.006 * up; P0.position.z += up * (eat ? 0.1 : 0.02); P0.rotation.x += eat ? up * (this.def.kind === 'drink' ? 0.75 : 0.22) : Math.sin(me.action.t * 6) * 0.12 * up; }
    } else { // ближній бій: зброя йде за ключовими позами, кисті тримають держак, лікті майже на місці
      const D = GRIPS[this.kind], short = this.def.grip === 'knife', near = short ? NEAR : ELBOW; meleePose(this.def.grip, Math.max(0, this.moves ?? 0), this.swing, Q0, this.gun.quaternion, this.hard); if (choreOf(me.action) === 'dig') digPose(me.action.t / 1.4, Q0, this.gun.quaternion); if (creep && !short) { Q0.y -= creep * 0.03; this.gun.quaternion.slerp((this.trail ??= face([-0.62, 0.34, -0.7], [-0.4, -0.6, -0.7])), creep); } /* довге несе низько, а не сторч */ this.gun.position.copy(PA.set(0, D.R, 0).applyQuaternion(this.gun.quaternion)).negate().add(Q0); Z0.set(0, 1, 0).applyQuaternion(this.gun.quaternion); R.visible = true; L.visible = D.L !== undefined;
      if (choreOf(me.action) === 'skin') { const A = me.action, e = track(A.t / A.dur, [[0, 0], [0.12, 1], [0.9, 1], [1, 0]]), s = Math.sin(A.t * 7.5); P0.position.x -= e * (0.07 + s * 0.012); P0.position.y += e * (0.2 + s * 0.012); P0.position.z -= e * (0.1 + s * 0.045); P0.rotation.x -= e * 0.4; P0.rotation.z += e * 0.12 * Math.sin(A.t * 1.7); }
      this.elbows(near); for (const [h, q, y] of [[R, 1, D.R], [L, -1, D.L]]) if (y !== undefined) { this.curl(h, `g${D.r}`); const e = gripPose(q, PA.set(0, y, 0).applyQuaternion(this.gun.quaternion).add(this.gun.position).clone(), Z0, D.r, this.elb[q > 0 ? 'R' : 'L'], 0.6, h.userData.e ??= { p: new THREE.Vector3(), q: new THREE.Quaternion() }); h.position.copy(e.p); h.quaternion.copy(e.q); bendWrist(h, this.elb[q > 0 ? 'R' : 'L'], 1.15); }
    }
    if (creep > 0.01 && this.kind !== 'fists' && !(this.hold?.L) && !(this.fl > 0) && this.swing >= 1) { // ліва рука відпускає цівку й гребе по землі, права несе зброю
      const e = this.paw(-1, look, PAW, true), was = L.visible; if (!was) L.position.copy(e.p).add(PA.set(0, -0.3, 0)), L.quaternion.copy(e.q); L.visible = true; L.position.lerp(e.p, creep); L.quaternion.slerp(e.q, creep); this.elbows(CELBOW); bendWrist(L, this.elb.L); if (creep > 0.4) this.curl(L, e.lift < 0.1 ? 0.3 : 0.15);
    }
    this.angle(dt, me);
    const lit = this.hold && this.it?.lit; if (lit && !this.fire) this.fire = new Flame(0.05, 0.17); if (this.fire) { this.fire.root.visible = !!lit; if (lit) { const [y, z, k] = { flare: [0, -0.135, 0.55], lamp: [0.036, 0, 0.17] }[this.it.item] ?? [0, -0.325, 1]; if (this.fire.root.parent !== this.gun) this.gun.add(this.fire.root); this.fire.root.position.set(0, y, z); this.fire.root.scale.setScalar(k); this.fire.root.quaternion.copy(this.gun.quaternion).invert(); } }
    if (this.hasDot) { P0.updateMatrixWorld(true); PA.copy(this.lens).applyMatrix4(P0.matrixWorld); this.dot.position.set(0, 0, PA.z); this.dot.visible = a > 0.3 && Math.hypot(PA.x, PA.y) < 0.0195; } // марка світить туди, куди полетить куля, а не туди, куди хитнуло приціл
    this.muzzle.visible = this.fl > 0; this.flash.intensity = this.fl > 0 ? 3 : 0; this.flash.position.set(0.1, 0, -0.9); this.scene.environmentIntensity = light.env; this.pivot.visible = !(this.scope && a > 0.82);
    this.hemi.color.copy(light.hemi.color); this.hemi.intensity = light.hemi.intensity * 0.85 + (me.flashlight ? 0.35 : 0); this.sun.color.copy(light.sun.color); this.sun.intensity = light.sun.intensity * 0.7; this.sun.position.set(0.6, 1, 0.5);
    this.cam.fov = 58; if (me.climb && look.cam && this.kind === 'fists') this.rungs(me.climb, look.cam); if (me.mantle && look.cam && this.kind === 'fists') this.edge(me.mantle, look.cam);
    this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
  }
}
