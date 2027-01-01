import { APC, BLAST, TIME } from './config.js';
import { ARM, TURRET } from './apcdata.js';
import { doorway, furnish, guests, juice, outOf, placeInside, roomOf } from './camper.js';
import { allItems, findSpace, putInCargo, trunkCount, trunkTake } from './inventory.js';
import { SMOKES } from './armory.js';
import { ITEMS } from './items.js';
import { RIFTS, charged, riftsNear } from './rift.js';
import { VEHICLES, toWorld } from './vehicles.js';
import { agape, keepRunning } from './seats.js';
import { explode } from './blasts.js';
import { forbids } from './haven.js';
import { hash2 } from './rng.js';
import { deed } from './journal.js';
import { ease, grow } from './skills.js';

/*
 * Бронетранспортери 8×8: військовий «Валун» із баштою й димовими гранатами, науковий «Ковчег» з маніпулятором і лабораторним столом.
 * Відсік це та сама будка, що й у «Чумака» (camper.js), розкладка в apcdata.js, числа APC у config.js, вигляд apc3d.js.
 * За пультом: p.room.post. Башта v.tur [поворот, нахил] в осях авто, v.belt снарядів у стрічці, v.hot нагрів, v.tubes димових гранат у касетах. Маніпулятор v.arm [x, y, z] кисть в осях авто, null складено.
 * p.spot: що чує прилад маніпулятора { x, y, z, n: назва, deep: під землею, ok: кисть дістає }. Вивчена знахідка має it.studied: фонить і шкодить слабше, коштує дорожче.
 */
const SHELL = 'shell23', R2 = (n) => Math.round(n * 100) / 100, R3 = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const isApc = (v) => !!v && !!VEHICLES[v.type].post;
const has = (v, what) => VEHICLES[v.type].post === what;
export const atPost = (p) => !!p.room?.post;
/** Напрям світу в осях кузова, з нахилом: обернене до outOf у camper.js. */
export function inward(v, dx, dy, dz) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), x2 = dx * c - dz * s, z2 = dx * s + dz * c, cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), y1 = dy * cp + z2 * sp, z = -dy * sp + z2 * cp, cr = Math.cos(v.roll), sr = Math.sin(v.roll); return [x2 * cr + y1 * sr, -x2 * sr + y1 * cr, z];
}
const outward = (v, d) => { const o = outOf(v, 0, 0, 0), q = outOf(v, ...d); return q.map((n, i) => n - o[i]); };
const ray = (yaw, pitch) => { const c = Math.cos(pitch); return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c]; };
/** Куди навідник хоче повернути башту [поворот, нахил] в осях авто, у межах нахилу. */
export function wanted(v, yaw, pitch) { const [x, y, z] = inward(v, ...ray(yaw, pitch)); return [Math.atan2(-x, -z), clamp(Math.asin(clamp(y, -1, 1)), -TURRET.down, TURRET.up)]; }
/** Точка башти (в її власних осях) у світ. */
export function turretOut(v, a, x, y, z) { const P = TURRET.pivot, c = Math.cos(a), s = Math.sin(a); return outOf(v, P[0] + x * c + z * s, P[1] + y, P[2] - x * s + z * c); }
/** Звідки дивиться той, хто за пультом: приціл башти або камера на щоглі маніпулятора. */
export const postEye = (v, tur = v.tur) => (has(v, 'turret') ? turretOut(v, tur?.[0] ?? 0, ...TURRET.eye) : outOf(v, ...ARM.eye));

// ---------- крісла, пульт, перехід до кабіни ----------
export function usePost(world, p, v, T, id) {
  if (p.room.post) return leavePost(world, p, v); if (guests(v).some((g) => g !== p.id && world.players.get(g)?.room?.post)) return world.say(p, 'За пультом уже хтось є'); if (!juice(v)) return world.say(p, 'Пульт не світиться: заведи двигун, щоб зарядити батарею');
  if (p.gear.carry) return world.say(p, 'Спершу звільни руки'); p.action = null; world.hold(p, null); p.room = { x: T.post[0], z: T.post[1], post: true }; if (has(v, 'turret')) v.tur ??= [0, 0]; else v.arm ??= [...REST]; placeInside(p, v); world.emit({ type: 'sat', player: p.id, post: VEHICLES[v.type].post, yaw: v.yaw + (v.tur?.[0] ?? 0), x: p.x, y: p.y, z: p.z });
}
export function leavePost(world, p, v) { delete p.room.post; p.spot = null; if (['shells', 'grab'].includes(p.action?.type)) p.action = null; if (v && has(v, 'arm')) v.arm = null; world.emit({ type: 'click', player: p.id }); }
export function takeSeat(world, p, v, T, id) {
  if (p.room.sit === id) { standUp(p, T); return; } if (guests(v).some((g) => g !== p.id && world.players.get(g)?.room?.sit === id)) return world.say(p, 'Місце зайняте'); p.room = { x: T.sit[0], z: T.sit[2], sit: id }; placeInside(p, v); world.emit({ type: 'sat', player: p.id, yaw: v.yaw + (T.sit[0] < 0 ? -Math.PI / 2 : Math.PI / 2), x: p.x, y: p.y, z: p.z });
}
export function standUp(p, T) { delete p.room.sit; p.room.x = T.sit[0] < 0 ? T.box[1] + 0.24 : T.box[0] - 0.24; p.room.z = T.sit[2]; }
/** З відсіку в кабіну, не виходячи надвір. */
export function goForward(world, p, v, seat) {
  if ((seat === 'seat' ? v.driver : v.riders?.[seat] ?? null) !== null) return world.say(p, 'Місце зайняте'); if (v.att[seat] === null) return world.say(p, 'Крісла тут немає'); delete v.riders[p.seat]; delete p.room; p.vehicle = null; p.seat = null; world.enterCar(p, v, seat, true); if (p.vehicle === null) goBack(world, p, v);
}
/** З кабіни у відсік. */
export function goBack(world, p, v) {
  const R = roomOf(v); if (!R) return; const keep = { engine: v.driver === p.id && !v.cut }; if (v.driver === p.id) { if (Math.abs(v.speed) > 1.5) return world.say(p, 'Спершу зупинися'); v.driver = null; v.throttle = 0; v.horn = false; if (keep.engine) keepRunning(v); } for (const k of Object.keys(v.riders ?? {})) if (v.riders[k] === p.id) delete v.riders[k];
  furnish(world, v); p.vehicle = v.uid; p.seat = `room${p.id}`; (v.riders ??= {})[p.seat] = p.id; p.room = { x: 0, z: R.z0 + 0.3 }; p.action = null; p.grounded = true; p.crouched = p.prone = false; placeInside(p, v); world.noise(v.x, v.z, 4);
}

// ---------- башта ----------
/** Крок того, хто за пультом. Кличе stepWeapon замість власної зброї гравця. */
export function stepPost(world, p, dt) {
  const v = world.carOf(p), I = p.input, fresh = I.fire && !p.trigger; p.trigger = I.fire; if (!v) return; if (!juice(v)) { if (fresh) world.say(p, 'Батарея відсіку сіла: заведи двигун'); return; } if (has(v, 'arm')) return stepArm(world, p, v, dt);
  const G = APC.gun, [a, b] = wanted(v, p.yaw, p.pitch), T = (v.tur ??= [0, 0]), step = G.slew * dt, da = turn(a - T[0]), db = b - T[1]; v.tur = [R3(turn(T[0] + clamp(da, -step, step))), R3(T[1] + clamp(db, -step, step))];
  if (!I.fire || p.cool > 0 || p.action) return; if (p.haven && forbids(world, p)) { p.cool = 0.3; return; } if (Math.abs(da) > step + 0.05 || Math.abs(db) > step + 0.05) return; // башта ще довертається
  if (v.boil) { if (fresh) world.say(p, 'Ствол розжарився, дай охолонути'); return; } if (!(v.belt > 0)) { if (fresh) world.emit({ type: 'empty', player: p.id }); if (fresh || trunkCount(around(v), isShell)) startShells(world, p); return; } // порожня стрічка сама береться з багажника
  if (!p.cheat?.ammo) v.belt--; p.cool = G.rate; v.hot = R2((v.hot ?? 0) + G.hot); if (v.hot >= 1) { v.boil = true; world.say(p, 'Ствол розжарився, дай охолонути'); }
  const q = world.rng.range(0, 6.283), w = Math.sqrt(world.rng.next()) * G.spread * Math.PI / 180, d = outward(v, ray(v.tur[0] + Math.cos(q) * w, v.tur[1] + Math.sin(q) * w)), m = muzzleOf(v);
  world.through = []; const h = world.trace(p, ...m, ...d, { name: 'Гармата', damage: G.damage, range: G.range, speed: G.speed, pierce: 0.2, round: 'he', zero: 150 }); world.emit({ type: 'shot', player: p.id, item: 'alligator', turret: v.uid, kick: 1.6, quiet: false, x: m[0], y: m[1], z: m[2], hits: [h, ...world.through] }); world.noise(v.x, v.z, G.noise, p);
  if (h.kind) explode(world, h.x - d[0] * 0.2, h.y - d[1] * 0.2, h.z - d[2] * 0.2, BLAST.shell23, p, 'shell23');
}
/** Дуло башти у світі. */
export function muzzleOf(v, tur = v.tur ?? [0, 0]) { const c = Math.cos(tur[1]), l = TURRET.barrel; return turretOut(v, tur[0], 0, Math.sin(tur[1]) * l, -c * l); }
const isShell = (i) => i.item === SHELL, isCan = (i) => !!SMOKES[i.item];
/** Багажник, скрині на місцях і шафи відсіку. */
const around = (v) => [v.cargo, ...Object.values(v.att).filter((a) => a?.cargo).map((a) => a.cargo), ...Object.values(v.house?.store ?? {}).map((s) => s.cargo)];
/** R за пультом: нова стрічка зі снарядів у скринях відсіку, у багажнику чи в речах. */
export function startShells(world, p) {
  const v = world.carOf(p); if (p.action || !v || !has(v, 'turret')) return; if ((v.belt ?? 0) >= APC.gun.belt) return world.say(p, 'Стрічка повна'); if (!trunkCount(around(v), isShell) && ![...allItems(p)].some(isShell)) return world.say(p, 'Потрібні снаряди 23 мм: у багажнику, у скрині відсіку або з собою');
  const dur = APC.gun.load * ease(p, 'aim', 'reload'); p.action = { type: 'shells', t: 0, dur, label: 'Заряджаю стрічку' }; world.emit({ type: 'reload', player: p.id, dur });
}
export function finishShells(world, p) {
  const v = world.carOf(p); if (!v || !atPost(p)) return; v.belt = (v.belt ?? 0) + trunkTake(around(v), isShell, APC.gun.belt - (v.belt ?? 0));
  if (v.belt < APC.gun.belt) v.belt += world.spend(p, SHELL, APC.gun.belt - v.belt) || 0; world.tidy(p); world.say(p, v.belt >= APC.gun.belt ? 'Стрічка повна' : 'Стрічку подовжено');
}
export function checkShells(world, p) { const v = world.carOf(p); if (!v || !has(v, 'turret')) return; const n = (v.belt ?? 0) / APC.gun.belt; world.say(p, !n ? 'Стрічка порожня' : n < 0.25 ? 'Стрічка майже скінчилася' : n < 0.55 ? 'Лишилося десь пів стрічки' : n < 0.95 ? 'Понад половина стрічки' : 'Стрічка повна'); }

// ---------- димова завіса ----------
/** Залп димових гранат віялом туди, куди дивиться башта. Тисне навідник або водій. */
export function launchSmoke(world, p, v) {
  const S = APC.smoke, say = (t) => world.say(p, t); if (!v || !has(v, 'turret')) return; if (!juice(v)) return say('Батарея відсіку сіла: заведи двигун'); if ((v.puff ?? 0) > world.ticks) return; if (!(v.tubes > 0)) return atPost(p) ? loadTube(world, p, v) : say('Касети порожні: навідник ставить димові гранати з багажника');
  const n = Math.min(S.salvo, v.tubes), yaw = v.yaw + (v.tur?.[0] ?? 0); v.puff = world.ticks + S.wait; if (!p.cheat?.ammo) v.tubes -= n;
  for (let i = 0; i < n; i++) { const a = yaw + (n > 1 ? (i / (n - 1) - 0.5) * 2 * S.arc : 0), far = S.far * (1 + (i % 2) * 0.12), o = [v.x, v.y + 2.6, v.z], t = world.map.col.raycast(...o, -Math.sin(a), 0, -Math.cos(a), far)?.t ?? far, x = v.x - Math.sin(a) * Math.max(4, t - 0.5), z = v.z - Math.cos(a) * Math.max(4, t - 0.5); (world.smokes ??= []).push({ id: world.newId(), x, y: world.map.terrain.floor?.(x, z, v.y + 3) ?? world.map.terrain.height(x, z), z, t: 0.4 }); }
  world.emit({ type: 'puff', uid: v.uid, n, yaw, x: v.x, y: v.y + 3, z: v.z }); world.noise(v.x, v.z, 30, p);
}
const canOf = (p) => [...allItems(p)].find(isCan), cansOf = (p, v) => trunkCount(around(v), isCan) + [...allItems(p)].filter(isCan).reduce((n, i) => n + i.count, 0);
/** Касети заряджають на залп за раз: спершу з багажника, тоді з речей. */
export function loadTube(world, p, v) { if (p.action) return; if (v.tubes >= APC.smoke.tubes) return world.say(p, 'Касети повні'); const n = Math.min(APC.smoke.salvo, APC.smoke.tubes - (v.tubes ?? 0), cansOf(p, v)), dur = APC.smoke.load * n; if (!n) return world.say(p, 'Потрібні димові гранати: у багажнику або з собою'); p.action = { type: 'tube', t: 0, dur, n, label: n > 1 ? 'Ставлю димові гранати' : 'Ставлю димову гранату' }; world.emit({ type: 'reload', player: p.id, dur }); }
export function finishTube(world, p, n = 1) { const v = world.carOf(p); if (!v || !p.room) return; n = Math.min(n, APC.smoke.tubes - (v.tubes ?? 0)); let got = trunkTake(around(v), isCan, n); for (let it; got < n && (it = canOf(p)); got++) world.spend(p, it.item, 1); v.tubes = (v.tubes ?? 0) + got; world.tidy(p); world.say(p, `Димових гранат у касетах: ${v.tubes} з ${APC.smoke.tubes}`); }

// ---------- маніпулятор ----------
/** Де лежить складена кисть: уздовж даху. */
export const REST = [0.5, 3.35, -1.5];
/** Куди показує погляд оператора: точка землі в осях авто, у межах вильоту стріли й не в самому корпусі. */
export function armGoal(world, v, yaw, pitch) {
  const e = postEye(v), d = ray(yaw, pitch), T = world.map.terrain, A = APC.arm, B = ARM.base; let t = 1.5; for (; t < 16; t += 0.2) if (e[1] + d[1] * t <= (T.floor?.(e[0] + d[0] * t, e[2] + d[2] * t, e[1]) ?? T.height(e[0] + d[0] * t, e[2] + d[2] * t))) break;
  let [x, , z] = inward(v, e[0] + d[0] * t - v.x, 0, e[2] + d[2] * t - v.z); const l = Math.hypot(x - B[0], z - B[2]) || 1, k = Math.min(1, A.reach / l); x = B[0] + (x - B[0]) * k; z = B[2] + (z - B[2]) * k; const V = VEHICLES[v.type], W = V.wid / 2 + 0.35, L = V.len / 2 + 0.35;
  if (Math.abs(x) < W && Math.abs(z) < L) { if (W - Math.abs(x) < L - Math.abs(z)) x = W * (x < B[0] - 0.4 ? -1 : 1); else z = L * Math.sign(z || 1); } const [X, Z] = toWorld(v, x, z); return [x, (T.floor?.(X, Z, v.y + 2) ?? T.height(X, Z)) - v.y, z];
}
/** Знахідки довкола авто: ті, що вже проступили, й ті, що ще під землею живого зсуву. */
function targets(world, v) {
  const l = []; for (const q of world.loot.values()) if (Math.hypot(q.x - v.x, q.z - v.z) < APC.arm.see) l.push({ loot: q, x: q.x, y: q.y, z: q.z, item: q.it.item, find: ITEMS[q.it.item].kind === 'find' });
  for (const a of riftsNear(world, v.x, v.z, APC.arm.see)) if (a.find && !world.riftTaken.has(a.id)) l.push({ rift: a, x: a.find.x, y: a.y, z: a.find.z, item: a.find.item, find: true, deep: true }); return l;
}
const near = (l, x, z) => l.map((q) => [q, Math.hypot(q.x - x, q.z - z)]).sort((a, b) => a[1] - b[1])[0] ?? null;
function stepArm(world, p, v, dt) {
  const I = p.input, A = APC.arm, grabbing = p.action?.type === 'grab'; if (Math.abs(v.speed) > 0.5) { if (v.arm) { v.arm = null; world.say(p, 'На ходу маніпулятор складено'); } p.spot = null; if (grabbing) p.action = null; return; }
  const g = armGoal(world, v, p.yaw, p.pitch), at = v.arm ?? REST, over = [g[0], g[1] + (grabbing ? 0.12 : 0.5), g[2]], d = over.map((q, i) => q - at[i]), l = Math.hypot(...d), k = l > 1e-3 ? Math.min(1, A.speed * dt / l) : 0; if (!grabbing || l < 2) v.arm = at.map((q, i) => R2(q + d[i] * k));
  const [x, z] = toWorld(v, v.arm[0], v.arm[2]); if ((p.spotIn = (p.spotIn ?? 0) - dt) < 0) { p.spotIn = 0.2; const all = targets(world, v), n = near(all.filter((q) => q.find), x, z), c = near(all, x, z), q = c && c[1] < A.grip ? c : n; p.spot = q ? { x: R2(q[0].x), y: R2(q[0].y), z: R2(q[0].z), n: q[0].item, deep: !!q[0].deep, ok: q[1] < A.grip } : null; }
  if (!I.fire) { if (grabbing) { p.action = null; world.say(p, 'Кисть розтиснуто'); } return; } if (p.action || p.cool > 0) return; p.cool = 0.5;
  const c = near(targets(world, v), x, z); if (!c || c[1] > A.grip) return world.say(p, p.spot ? 'Кисть ще не над знахідкою' : 'Під кистю нічого немає'); const q = c[0], night = world.hour >= TIME.dusk || world.hour < TIME.dawn;
  if (q.deep && ITEMS[q.item].rare && !night) return world.say(p, 'Ця сидить надто глибоко: вдень її не витягти, виходить лише вночі'); if (q.find && !spaceFor(v, q.item)) return world.say(p, 'Сейф для артефактів повний');
  const dur = q.deep && !charged(world, q.rift) ? A.grab : A.still; p.action = { type: 'grab', t: 0, dur, label: `Дістаю: ${ITEMS[q.item].name.toLowerCase()}`, id: q.loot?.id ?? null, rift: q.rift?.id ?? null }; world.emit({ type: 'claw', uid: v.uid, x: q.x, y: q.y, z: q.z, deep: !!q.deep }); if (q.deep && dur === A.grab) world.say(p, `${RIFTS[q.rift.kind].name} опирається. Тримай ЛКМ`);
}
const spaceFor = (v, item) => findSpace(v.house.store.vault, { item, count: 1, uid: -1 });
export function finishGrab(world, p, a) {
  const v = world.carOf(p); if (!v?.house || !atPost(p)) return; const vault = v.house.store.vault; let it = null;
  const up = a.rift && world.riftTaken.has(a.rift) && [...world.loot.values()].find((l) => l.it.uid === world.lulls?.get(a.rift)?.find); if (up) a = { id: up.id }; // поки тягли, зсув ущух, і знахідка проступила сама
  if (a.rift) { const q = riftsNear(world, v.x, v.z, APC.arm.see + 2).find((r) => r.id === a.rift); if (!q?.find || world.riftTaken.has(q.id)) return world.say(p, 'Знахідка вислизнула'); it = world.make(q.find.item); const s = findSpace(vault, it); if (!s) return; world.riftTaken.add(q.id); putInCargo(vault, it, s.x, s.y, s.r); deed(world, p, 'find'); world.emit({ type: 'reveal', x: q.find.x, y: q.y + 0.3, z: q.find.z }); }
  else { const l = world.loot.get(a.id); if (!l) return world.say(p, 'Вислизнуло'); it = l.it; const box = ITEMS[it.item].kind === 'find' ? vault : v, s = findSpace(box, it); if (!s) return world.say(p, box === vault ? 'Сейф для артефактів повний' : 'У багажнику немає місця'); world.loot.delete(l.id); putInCargo(box, it, s.x, s.y, s.r); }
  grow(world, p, 'gather', 4); world.emit({ type: 'claw', uid: v.uid, x: v.x, y: v.y + 1, z: v.z, got: true }); world.say(p, ITEMS[it.item].kind === 'find' ? `${ITEMS[it.item].name}: у сейфі` : `${ITEMS[it.item].name}: у багажнику`);
}

// ---------- лабораторний стіл ----------
const fresh = (it) => it && ITEMS[it.item].kind === 'find' && !it.studied;
/** Що лежить на черзі: знахідка в руках, тоді в сейфі, тоді в речах. */
export const sample = (p, v) => (fresh(p.gear.carry) ? p.gear.carry : v.house?.store.vault?.cargo.find(fresh) ?? [...allItems(p)].find(fresh) ?? null);
export function startStudy(world, p, v) {
  if (p.action) return; const it = sample(p, v), h = v.house; if (!it) return world.say(p, 'Вивчати нічого: потрібен артефакт у сейфі або з собою'); if (!h.gen && h.power < APC.lab.use) return world.say(p, 'Замало заряду: заведи двигун або генератор');
  const dur = APC.lab.time * ease(p, 'repair', 'wrench'); p.action = { type: 'study', t: 0, dur, uid: it.uid, label: `Вивчаю: ${ITEMS[it.item].name.toLowerCase()}` }; world.emit({ type: 'study', player: p.id, x: p.x, y: p.y + 1, z: p.z });
}
export function finishStudy(world, p, a) {
  const v = world.carOf(p), it = [...(v?.house?.store.vault?.cargo ?? []), ...allItems(p)].find((q) => q.uid === a.uid); if (!p.room || !fresh(it)) return; it.studied = true; v.powerAt = Math.max(0, (v.powerAt ?? v.house.power) - APC.lab.use); grow(world, p, 'repair', 20); deed(world, p, 'study');
  world.emit({ type: 'goal', player: p.id }); world.say(p, `${ITEMS[it.item].name}: вивчено. Шкодить удвічі слабше, коштує дорожче`);
}

// ---------- життя ----------
/** Чверть секунди: ствол холоне, прилади їдять заряд, покинутий маніпулятор складається. Повертає, скільки заряду за секунду беруть прилади. */
export function stepApc(world, v, step) {
  if (!isApc(v)) return 0; const who = guests(v).map((id) => world.players.get(id)).find((p) => p?.room?.post); if (has(v, 'turret')) { v.belt ??= 0; v.tubes ??= 0; if (v.hot > 0) { v.hot = R2(Math.max(0, v.hot - APC.gun.cool * step)); if (v.boil && v.hot < 0.45) v.boil = false; } return who ? APC.gun.use : 0; }
  if (v.arm && !who) v.arm = null; return who ? APC.arm.use : 0;
}
/** Стрічка й касети щойно поставленої машини (кличе makeCar): справна повна, покинута яка вже є. */
export function stockApc(v, ready) { if (!has(v, 'turret')) return; const h = (k) => hash2(v.x, v.z, k); v.tur = [0, 0]; v.belt = ready ? APC.gun.belt : Math.floor(h(71) * 25); v.tubes = ready ? APC.smoke.tubes : Math.floor(h(72) * 4); v.hot = 0; }

/** Яка частка променів проходить крізь броню до цього гравця: відчинено двері чи люк, і машина як будь-яке авто. */
export function shieldOf(world, p) {
  const v = world.carOf(p), s = v && VEHICLES[v.type].shield; if (s === undefined || !v) return 0.5; return p.room?.up || v.open?.win || agape(v) || doorway(v) || Object.values(v.wear.glass).some(Boolean) ? 0.5 : s;
}
/** Підказки біля пульта, крісел, касет і столу. */
export function apcWord(world, p, v, id, T, sub) {
  if (p.action) return '';
  if (T.post) return p.room.post ? 'Встати з-за пульта' : T.name; if (T.sit) return p.room.sit === id ? 'Встати' : 'Сісти'; if (T.pass) return `Перейти в кабіну: ${T.name.toLowerCase()}`;
  if (id === 'tubes') return `Поставити димову гранату${sub(`у касетах ${v.tubes ?? 0} з ${APC.smoke.tubes}`)}`; if (id === 'lab') { const it = sample(p, v); return it ? `Вивчити: ${ITEMS[it.item].name.toLowerCase()}${sub('знахідка менше шкодитиме і дорожче коштуватиме')}` : `Лабораторний стіл${sub('потрібен артефакт у сейфі або з собою')}`; } return null;
}
