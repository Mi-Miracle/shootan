import { RIDES } from './rides.js';
import { HOUSE, PLAYER } from './config.js';
import { REST, SPOIL } from './homeware.js';
import { cutWires, dryWord, fedBy } from './wires.js';
import { makeFire } from './camp.js';

/*
 * Побут: газові плити, холодильники, зарядка акумуляторів, псування їжі, стільці й ліжка.
 * Плита це вогнище з прапорцем gas (world.fires): гніздо gas під балон, два місця для посуду. prop: плита з мапи (номер крихкої речі), fort: газова плитка, яку поставив гравець.
 * Холодильник це сховище виду fridge: гніздо battery або генератор свого дому. Їжа має строк: it.by, година світу, коли вона зіпсується; у холоді строк відсувається.
 * Речі з полем place ставлять удома з рук (ЛКМ): place це вид у FORTS (base.js), розібравши, дістаєш ту саму річ.
 */
const steady = (v) => Math.round(v * 100) / 100;

// ---------- струм ----------
/** Кінець дроту для холодильника: поставлений гравцем або той, що був на мапі. Струм іде лише дротами (wires.js). */
const iceKey = (b) => (String(b.box).startsWith('fort:') ? `f${b.box.slice(5)}` : `b${b.box}`);
/** Звідки холодильник бере струм: 'gen', 'battery' або null. */
export const coldBy = (world, b) => (b.kind !== 'fridge' ? null : fedBy(world, iceKey(b)) ? 'gen' : b.att.battery && (b.att.battery.charge ?? 1) > 0 ? 'battery' : null);
export const chargerOn = (world, f) => fedBy(world, `f${f.id}`);

// ---------- їжа псується ----------
/** Скільки годин лишилося їжі, або null: ця не псується. */
export const freshFor = (world, it) => (!SPOIL[it.item] ? null : it.by === undefined ? SPOIL[it.item][0] : Math.max(0, it.by - world.time));
/** Дві купки змішали: строк бере старша. */
export const mixAge = (to, from) => { if (from.by !== undefined) to.by = Math.min(to.by ?? Infinity, from.by); };
function age(world, it, skip) {
  const S = SPOIL[it.item]; if (S) { if (it.by === undefined) it.by = steady(world.time + S[0]); else if (skip) it.by = steady(it.by + skip); if (world.time > it.by) { it.item = S[1]; delete it.by; delete it.heat; } } else if (it.by !== undefined) delete it.by;
  const k = it.item === 'cooler' ? HOUSE.cooler : 0; for (const c of it.cargo ?? []) age(world, c, Math.max(skip, k * world.larderStep)); for (const a of Object.values(it.att ?? {})) if (a) age(world, a, skip);
}
/** Раз на кілька секунд: строки їжі, холодильники, зарядка. За зерном розкладений лут і чужі шафи не чіпаємо: там усе свіже, поки не взяли. */
export function stepHousehold(world, dt) {
  if ((world.larderIn = (world.larderIn ?? 0) - dt) > 0) return; world.larderIn = 5; const h = Math.min(24, Math.max(0, world.time - (world.larderAt ?? world.time))); world.larderAt = world.time; world.larderStep = h;
  for (const f of world.forts) if (f.kind === 'charger' && f.bat && chargerOn(world, f)) { const c = f.bat.charge ?? 1; if (c < 1) f.bat.charge = Math.min(1, Math.round((c + h * HOUSE.charge) * 1000) / 1000); }
  for (const b of world.boxes.values()) { const by = coldBy(world, b); if (by === 'battery') b.att.battery.charge = Math.max(0, Math.round(((b.att.battery.charge ?? 1) - h * HOUSE.fridge) * 1000) / 1000); if (b.mine) for (const it of b.cargo) age(world, it, by ? h : 0); }
  for (const p of world.players.values()) for (const g of Object.values(p.gear)) if (g) age(world, g, 0);
  for (const l of world.loot.values()) if (l.spot < 0) age(world, l.it, 0);
  for (const v of world.vehicles) { for (const it of v.cargo ?? []) age(world, it, 0); for (const a of Object.values(v.att)) if (a?.cargo) age(world, a, 0); for (const [id, b] of Object.entries(v.house?.store ?? {})) for (const it of b.cargo) age(world, it, id === 'fridge' && (v.house.power > 0 || v.house.gen) ? h : 0); }
  for (const f of world.fires) for (const a of Object.values(f.att)) if (a?.cargo) for (const c of a.cargo) age(world, c, f.fuel > 0 ? h : 0);
}

// ---------- плита ----------
/** Конфорки плити з мапи: з'являються, коли до неї підійшли, і зникають, коли на ній нічого не лишили. */
export function hobOf(world, o) { let f = world.fires.find((q) => q.prop === o.id); if (!f) { world.fires.push(f = makeFire(world, o.x, o.y, o.z, 0)); Object.assign(f, { gas: true, level: 3, prop: o.id, rot: o.rot ?? 0, on: false }); } return f; }
export const gasLeft = (f) => (f.car !== undefined ? f.amp ?? 0 : f.att.gas ? f.att.gas.left ?? 1 : 0);
/** Вмикає або гасить конфорку. */
export function turnHob(world, p, f, on = !f.on) {
  if (on && f.car !== undefined && gasLeft(f) <= 0) { world.say(p, 'Немає струму: заведи генератор у будці'); return false; } if (on && !f.att.gas && f.car === undefined) { world.say(p, 'Потрібен газовий балон: перетягни його у гніздо плити або піднеси в руках'); return false; } if (on && gasLeft(f) <= 0) { world.say(p, 'Балон порожній. Новий продає механік, він же й заправляє'); return false; }
  f.on = on; f.fuel = on ? HOUSE.flame : 0; world.emit({ type: on ? 'hob' : 'fireout', x: f.x, y: f.y + 0.9, z: f.z }); return true;
}
export function stepHob(world, f, dt) {
  if (f.on && f.car !== undefined && f.amp > 0) f.fuel = HOUSE.flame; else if (f.on && f.car === undefined && gasLeft(f) > 0) { f.att.gas.left = Math.max(0, gasLeft(f) - dt / HOUSE.gas); f.fuel = HOUSE.flame; } else { if (f.on) { f.on = false; world.emit({ type: 'fireout', x: f.x, y: f.y + 0.9, z: f.z }); } f.fuel = 0; }
}
export const idleHob = (world, f) => f.gas && f.car === undefined && !f.fort && !Object.values(f.att).some(Boolean) && world.farFromPlayers(f.x, f.z, 4);
/** Плиту розбили чи розібрали: балон і посуд лягають поруч. */
export function dropHob(world, f) { for (const a of Object.values(f.att)) if (a) world.placeLoot(a, f.x + world.rng.range(-0.5, 0.5), f.y + 0.4, f.z + world.rng.range(-0.5, 0.5)); world.fires = world.fires.filter((q) => q !== f); }

// ---------- що стоїть удома ----------
export function raiseAppliance(world, f) {
  if (f.kind === 'stove') { const h = makeFire(world, f.x, f.y, f.z, 0); Object.assign(h, { gas: true, level: 3, fort: f.id, rot: f.rot, on: false }); world.fires.push(h); }
  if (f.kind === 'fridge') { const id = `fort:${f.id}`; world.boxes.set(id, { uid: world.newId(), box: id, kind: 'fridge', name: 'Холодильник', pockets: [5, 6], cargo: [], att: { battery: null }, x: f.x, y: f.y, z: f.z, t: world.time, mine: true }); }
}
export function razeAppliance(world, f) {
  cutWires(world, f);   const h = world.fires.find((q) => q.fort === f.id); if (h) dropHob(world, h); if (f.bat) world.placeLoot(f.bat, f.x, f.y + 0.4, f.z);
  const b = world.boxes.get(`fort:${f.id}`); if (b) { for (const it of [...b.cargo, b.att.battery]) if (it) world.placeLoot(it, f.x + world.rng.range(-0.6, 0.6), f.y + 0.4, f.z + world.rng.range(-0.6, 0.6)); world.boxes.delete(b.box); }
}
/** E по побутовій речі дому. */
export function useAppliance(world, p, f) {
  if (f.kind === 'stove') { const h = world.fires.find((q) => q.fort === f.id); if (h) world.useFire(p, h); return; }
  if (f.kind === 'fridge') { const b = world.boxes.get(`fort:${f.id}`), c = p.gear.carry; if (!b) return; if (c?.item === 'battery' && !b.att.battery) { p.gear.carry = null; b.att.battery = c; world.emit({ type: 'click', player: p.id }); world.tidy(p); return; } world.emit({ type: 'open', player: p.id, uid: b.uid, mat: 'metal', big: false, x: f.x, y: f.y + 0.7, z: f.z }); return; }
  const c = p.gear.carry; if (f.bat && !c) { const b = f.bat; f.bat = null; world.giveOrDrop(p, b); world.say(p, `Акумулятор знято: заряд ${Math.round((b.charge ?? 1) * 100)}%`); world.emit({ type: 'click', player: p.id }); return; }
  if (!f.bat && c?.item === 'battery') { p.gear.carry = null; f.bat = c; world.tidy(p); world.emit({ type: 'click', player: p.id }); world.say(p, chargerOn(world, f) ? 'Заряджається' : `Затискачі на клемах, та ${dryWord(world, `f${f.id}`)}`); return; }
  world.say(p, f.bat ? 'Звільни руки, щоб зняти акумулятор' : 'Візьми в руки автомобільний акумулятор');
}
export const applianceWord = (world, f) => (f.kind === 'charger' ? (f.bat ? `Зарядка: ${Math.round((f.bat.charge ?? 1) * 100)}%${chargerOn(world, f) ? ((f.bat.charge ?? 1) >= 1 ? ', готово' : '') : `, ${dryWord(world, `f${f.id}`)}`}` : 'Зарядний пристрій: порожній') : f.kind === 'fridge' ? `Холодильник: ${{ gen: 'холодить від генератора', battery: 'холодить від акумулятора' }[coldBy(world, world.boxes.get(`fort:${f.id}`) ?? { kind: '' })] ?? dryWord(world, `f${f.id}`)}` : hobWord(world.fires.find((q) => q.fort === f.id)));
export const hobWord = (h) => (!h?.att.gas ? 'Плита: без балона' : h.on ? 'Загасити плиту' : gasLeft(h) > 0 ? 'Запалити плиту' : 'Плита: балон порожній');

// ---------- сісти й лягти ----------
/** Місце на цій речі, найближче до точки (x, z): де сидіти й куди дивитися. */
export function placeOn(o, x, z) {
  const S = REST[o.kind], a = o.rot ?? 0, ux = Math.cos(a), uz = -Math.sin(a), fx = Math.sin(a), fz = Math.cos(a); let k = 0; if (S.n) { const t = (x - o.x) * ux + (z - o.z) * uz, m = (S.n - 1) / 2; k = (Math.max(-m, Math.min(m, Math.round(t / S.step + m) - m))) * S.step; }
  const b = -(S.head ?? S.back ?? 0); return { x: o.x + ux * k + fx * b, z: o.z + uz * k + fz * b, y: o.y + S.h, yaw: Math.atan2(-fx, -fz), slot: Math.round(k * 100) };
}
/** Сідає або лягає. false: місце зайняте. */
export function sitDown(world, p, o) {
  const S = REST[o.kind], q = placeOn(o, p.x, p.z), at = `${o.id}:${q.slot}`; if (p.action || p.vehicle !== null) return false; if ([...world.players.values()].some((u) => u !== p && u.alive && u.sit?.at === at) || world.map.folk?.some((f) => Math.hypot(f.x - q.x, f.z - q.z) < 0.6 && Math.abs(f.y - o.y) < 1.2)) { world.say(p, 'Тут уже хтось є'); return false; }
  p.sit = { at, id: o.id, lie: !!S.lie, x: q.x, y: q.y, z: q.z, yaw: q.yaw, fx: p.x, fy: p.y, fz: p.z, t: 0 }; p.x = q.x; p.z = q.z; p.vx = p.vy = p.vz = 0; p.crouched = p.prone = false; p.pace = 0; world.emit({ type: 'sat', player: p.id, lie: !!S.lie, yaw: q.yaw, x: q.x, y: q.y, z: q.z }); return true;
}
export function standUp(p) { const s = p.sit; if (!s) return; p.x = s.fx; p.y = s.fy; p.z = s.fz; p.vx = p.vy = p.vz = 0; delete p.sit; }
/** Крок сидячого: однаковий на сервері й на екрані гравця. true: далі рухати нема чого. */
export function stepSit(p, I, dt) {
  const s = p.sit; s.t += dt; if (s.t > 0.35 && (Math.hypot(I.mx, I.mz) > 0.3 || I.jump || I.crouch)) { standUp(p); return false; }
  p.x = s.x; p.z = s.z; p.y = s.fy; p.vx = p.vy = p.vz = 0; p.pace = 0; p.grounded = true; p.fall = 0; p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * HOUSE.rest * dt); return true;
}
/** Висота очей над ногами гравця. */
export const eyeOf = (p) => (p.ride ? RIDES[p.ride.kind].eye : p.room?.lie ? 0.52 + HOUSE.lieEye : p.room?.sit ? 1.16 : p.sit ? p.sit.y - p.y + (p.sit.lie ? HOUSE.lieEye : HOUSE.sitEye) : (p.prone ? PLAYER.proneEye : p.crouched ? PLAYER.crouchEye : PLAYER.eye) - Math.abs(p.lean ?? 0) * (p.prone ? 0 : PLAYER.leanDrop) - Math.abs(p.bow ?? 0) * PLAYER.bowDrop);
