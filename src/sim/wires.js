import { WIRE } from './config.js';
import { barred, rattle } from './carlock.js';
import { aimPort, electric, portAt } from './fluids.js';
import { closed } from './guard.js';
import { VEHICLES } from './vehicles.js';

/*
 * Дроти: струм іде лише туди, куди дотягнуто подовжувач. world.wires: [{ id, a, b, at: { b12: [x, y, z] }, pts: [[x, y, z]…], len }], a і b це кінці: f<номер знаряддя дому>, v<номер авто>, b<номер крихкої речі: холодильник із мапи>.
 * Гнізда дають генератор, розетковий блок і лампа (крізь неї струм іде далі), решта лише бере. at: місця кінців, яких немає в world.forts. pts: де дріт огинає стіни й меблі.
 * p.wire: { key, at, pts } один кінець уже ввімкнено, другий у руках разом із річчю cable (p.gear.carry). Поки гравець іде, stepWires запам'ятовує кути. Вийнята вилка вертає дріт у руки.
 * Лампа має власний шнур: стелею до найближчої стіни й униз, вмикають його кінець (f.foot).
 */
/** Скільки вилок уміщає і скільки бере, Вт. */
const GEAR = { gen: { n: 2, give: true }, strip: { n: 5, give: true }, bulb: { n: 2, give: true, use: WIRE.bulb }, fridge: { n: 1, use: WIRE.fridge }, charger: { n: 1, use: WIRE.charger }, car: { n: 1, use: WIRE.car } };
export const isGear = (f) => f.kind !== 'car' && f.kind in GEAR;
const list = (world) => world.wires ?? [], fortBy = (world, key) => world.forts.find((f) => `f${f.id}` === key), carOf = (world, key) => world.vehicles.find((v) => `v${v.uid}` === key), kindOf = (world, key) => (key[0] === 'v' ? 'car' : key[0] === 'b' ? 'fridge' : fortBy(world, key)?.kind);
export const wiresOf = (world, key) => list(world).filter((w) => w.a === key || w.b === key);
const turn = (f, x, z) => { const s = Math.sin(f.rot ?? 0), c = Math.cos(f.rot ?? 0); return [f.x + x * c + z * s, f.z - x * s + z * c]; };
/** Де стирчить вилка: n це яка вона за ліком у цій речі. null: речі вже немає. */
export function plugAt(world, key, n = 0, at = null) {
  if (key[0] === 'b') return at; if (key[0] === 'v') { const v = carOf(world, key); return v && electric(v) ? portAt(v, 'fuel') : null; } const f = fortBy(world, key); if (!f) return null;
  const P = { gen: [0.1 + n * 0.09, 0.3, 0.27], strip: [-0.16 + n * 0.08, 0.05, 0], fridge: [-0.12, 0.12, -0.27], charger: [0.08, 0.06, -0.1] }[f.kind]; if (f.kind === 'bulb') return f.foot ? [f.foot[0], f.foot[1] + n * 0.08, f.foot[2]] : [f.x, f.y - 0.05, f.z]; if (!P) return null; const [x, z] = turn(f, P[0], P[2]); return [x, f.y + P[1], z];
}
/** Кінці дроту у світі, або null, якщо котрогось уже немає. */
export function endsOf(world, w) { const end = (k) => plugAt(world, k, wiresOf(world, k).indexOf(w), w.at?.[k]), a = end(w.a), b = a && end(w.b); return b ? [a, b] : null; }
const span = (l) => { let d = 0; for (let i = 1; i < l.length; i++) d += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1], l[i][2] - l[i - 1][2]); return d; };
/** Шнур лампи: точка на стіні біля підлоги, куди його спущено, і кут під стелею. */
export function hangCord(world, f) {
  const col = world.map.col, y = f.y - 0.06; let best = null; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = col.raycast(f.x, y, f.z, dx, 0, dz, 7); if (h?.col && !h.col.cyl && (!best || h.t < best.t)) best = { t: h.t, dx, dz }; }
  if (!best) return; const k = best.t - 0.03, x = f.x + best.dx * k, z = f.z + best.dz * k, d = col.raycast(x, y, z, 0, -1, 0, 5); f.foot = [x, y - (d ? d.t : 2.4) + 0.3, z].map((q) => Math.round(q * 1000) / 1000);
}

// ---------- струм ----------
const hungry = (world, key) => { const v = key[0] === 'v' && carOf(world, key); return v ? v.fuel < VEHICLES[v.type].tank * 0.995 : key[0] === 'f' && fortBy(world, key)?.kind === 'charger' ? (fortBy(world, key).bat?.charge ?? 1) < 1 : true; };
/** Усе, що під струмом: Set ключів. tripped: генератори, яким забагато. */
export function grid(world, tripped = null) {
  const live = new Set(), W = list(world), next = new Map(), link = (a, b) => { if (!next.has(a)) next.set(a, []); next.get(a).push(b); }; for (const w of W) { link(w.a, w.b); link(w.b, w.a); }
  for (const g of world.forts) if (g.kind === 'gen' && g.on && g.fuel > 0 && !live.has(`f${g.id}`)) {
    const gens = [], todo = [`f${g.id}`]; let load = 0; live.add(todo[0]); while (todo.length) { const k = todo.pop(), f = fortBy(world, k), kind = kindOf(world, k); if (kind === 'gen') { if (!(f.on && f.fuel > 0)) continue; gens.push(f); } else if (hungry(world, k)) load += GEAR[kind]?.use ?? 0; if (kind === 'strip' && f.off) continue; if (!GEAR[kind]?.give) continue; for (const q of next.get(k) ?? []) if (!live.has(q)) { live.add(q); todo.push(q); } }
    if (tripped && load > WIRE.gen * gens.length) tripped.push(...gens);
  } return live;
}
export const fedBy = (world, key) => list(world).some((w) => w.a === key || w.b === key) && grid(world).has(key);
export const wired = (world, key) => list(world).some((w) => w.a === key || w.b === key);
/** Чому нема струму: коротко для підказки. */
export const dryWord = (world, key) => (wired(world, key) ? 'дріт є, струму немає' : 'не ввімкнено в розетку');

// ---------- що робить E ----------
const keyOf = (f) => (f.kind === 'port' ? `v${f.ref.uid}` : `f${f.ref.id}`);
/** Вилка чи гніздо, на яке дивиться гравець. */
export function wireSpot(world, p, eye, dx, dy, dz) {
  const off = (x, y, z, reach) => { const X = x - p.x, Y = y - eye, Z = z - p.z, t = X * dx + Y * dy + Z * dz; return t > 0 && t < reach ? Math.hypot(X - dx * t, Y - dy * t, Z - dz * t) : 9; };
  if (p.gear.carry?.item !== 'cable') { let best = null, d0 = WIRE.aim; for (const w of list(world)) { const e = endsOf(world, w); if (e) e.forEach((q, i) => { const d = off(...q, 2.6); if (d < d0) { d0 = d; best = { kind: 'wire', ref: { x: q[0], y: q[1], z: q[2] }, id: w.id, key: i ? w.b : w.a, do: 'pull' }; } }); } return best; }
  const c = aimPort(world, p, eye, dx, dy, dz); let hit = c?.what === 'fuel' && electric(c.ref) ? { key: `v${c.ref.uid}`, x: c.ref.x, y: c.ref.y, z: c.ref.z } : null, d0 = 1;
  if (!hit) for (const f of world.forts) if (isGear(f) && Math.abs(f.x - p.x) < 4 && Math.abs(f.z - p.z) < 4) { const spots = f.kind === 'bulb' ? [[f.x, f.y - 0.3, f.z, 0.3], ...(f.foot ? [[...f.foot, 0.3]] : [])] : [[f.x, f.y + { gen: 0.36, strip: 0.04, fridge: 0.5, charger: 0.12 }[f.kind], f.z, { gen: 0.42, strip: 0.24, fridge: 0.45, charger: 0.24 }[f.kind]]]; for (const [x, y, z, r] of spots) { const d = off(x, y, z, 3) / r; if (d < d0) { d0 = d; hit = { key: `f${f.id}`, x: f.x, y: f.y, z: f.z }; } } }
  if (!hit) for (const q of world.map.col.near(p.x, p.z, 2.6)) { const o = q.brk !== undefined && !q.gone && world.map.breakables[q.brk]; if (!o || o.kind !== 'fridge' || o.ruin || world.broken.has(o.id)) continue; const d = off(o.x, o.y + 0.7, o.z, 3) / 0.6; if (d < d0) { d0 = d; const k = Math.hypot(p.x - o.x, p.z - o.z) || 1; hit = { key: `b${o.id}`, x: o.x, y: o.y, z: o.z, at: [o.x + (p.x - o.x) / k * 0.42, o.y + 0.1, o.z + (p.z - o.z) / k * 0.42] }; } }
  if (!hit) return null; const { key, at, ...ref } = hit; return { kind: 'wire', ref, key, at, do: !p.wire ? 'start' : p.wire.key === key ? 'stow' : 'join' };
}
const NAMES = { gen: 'генератор', strip: 'розетковий блок', bulb: 'лампа', fridge: 'холодильник', charger: 'зарядний пристрій' }, nameOf = (world, key) => (key[0] === 'v' ? VEHICLES[carOf(world, key)?.type]?.name ?? 'авто' : NAMES[kindOf(world, key)] ?? '');
export const wireWord = (world, p, f) => ({ start: `Увімкнути вилку: ${nameOf(world, f.key)}</span><span class="sub">далі донеси другий кінець, дроту ${WIRE.len} м`, join: `Під'єднати: ${nameOf(world, f.key)}`, stow: `Вийняти вилку: ${nameOf(world, f.key)}`, pull: `Вийняти вилку: ${nameOf(world, f.key)}` })[f.do];
/** Чому сюди не ввімкнути, або null. */
function wrong(world, key, other = null) {
  const G = GEAR[kindOf(world, key)]; if (!G) return 'Сюди не вмикають'; if (wiresOf(world, key).length >= G.n) return G.give ? 'Вільних гнізд немає' : 'Сюди вже ввімкнено дріт'; if (!other) return null;
  const O = GEAR[kindOf(world, other)]; if (!O) return 'Другого кінця вже немає'; if (!G.give && !O.give) return 'Струму звідси не взяти: один кінець має бути в генераторі, розетковому блоці чи лампі'; if (kindOf(world, key) === 'gen' && kindOf(world, other) === 'gen') return 'Генератор у генератор не вмикають'; if (list(world).some((w) => (w.a === key && w.b === other) || (w.b === key && w.a === other))) return 'Ці двоє вже з\'єднані'; return null;
}
const flap = (world, w) => { for (const k of [w.a, w.b]) { const v = k[0] === 'v' && carOf(world, k); if (v?.cap) { v.cap = { ...v.cap }; delete v.cap.fuel; v.plug = false; } } };
const click = (world, q) => world.emit({ type: 'plugged', x: q.x, y: q.y + 0.3, z: q.z }), LAST = new WeakMap(), r2 = (v) => Math.round(v * 100) / 100, here = (p) => [r2(p.x), r2(p.y + 0.02), r2(p.z)];
export function useWire(world, p, f) {
  const say = (t) => world.say(p, t); if (p.action) return; const v = f.key[0] === 'v' && carOf(world, f.key); if (v && barred(p, v)) return rattle(world, p, v); if (f.key[0] === 'f' && closed(world, p, f.ref.x, f.ref.y, f.ref.z)) return say('Це чужа приватна територія');
  if (f.do === 'stow') { p.wire = null; return click(world, f.ref); }
  if (f.do === 'pull') {
    const w = list(world).find((q) => q.id === f.id); if (!w) return; if (p.gear.carry) return say('Звільни руки, щоб узяти дріт'); world.hold(p, null); const first = f.key === w.a, key = first ? w.b : w.a, at = w.at?.[key]; world.wires = list(world).filter((q) => q !== w); flap(world, w);
    const it = world.make('cable'); p.gear.carry = it; p.wire = { key, ...(at ? { at } : {}), pts: first ? [...w.pts].reverse() : w.pts }; LAST.delete(p); click(world, f.ref); return say('Дріт у руках. E на іншій розетці: увімкнути, сховати в сумку: змотати');
  }
  const no = wrong(world, f.key, f.do === 'join' ? p.wire.key : null); if (no) return say(no); if (p.held !== null) world.hold(p, null); LAST.delete(p);
  if (f.do === 'start') { const [x, , z] = here(p), d = Math.hypot(x - f.ref.x, z - f.ref.z) || 1, k = Math.min(1, 0.7 / d); p.wire = { key: f.key, ...(f.at ? { at: f.at } : {}), pts: f.key[0] === 'v' ? [here(p)] : [[r2(f.ref.x + (x - f.ref.x) * k), r2(p.y + 0.02), r2(f.ref.z + (z - f.ref.z) * k)]] }; click(world, f.ref); return; }
  const L = p.wire, at = { ...(L.at ? { [L.key]: L.at } : {}), ...(f.at ? { [f.key]: f.at } : {}) }, w = { id: world.newId(), a: L.key, b: f.key, at, pts: [...L.pts, here(p)] }; world.wires = [...list(world), w]; const e = endsOf(world, w); w.len = r2(Math.max(WIRE.len, e ? span([e[0], ...w.pts, e[1]]) : 0)); p.wire = null; p.gear.carry = null; world.tidy(p); click(world, f.ref);
  if (v) { v.cap = { ...v.cap, fuel: true }; v.settled = false; } say(grid(world).has(f.key) ? (v ? 'Заряджається' : 'Є струм') : 'Під\'єднано. Струму ще немає: заведи генератор або доведи дріт до нього');
}

// ---------- крок світу ----------
/** Дріт відпав: лягає поруч мотком. */
function fall(world, w, x, y, z) { world.wires = list(world).filter((q) => q !== w); world.placeLoot(world.make('cable'), x, y + 0.2, z); flap(world, w); }
/** Знаряддя розібрали: його дроти лягають поруч. */
export function cutWires(world, f) { for (const w of wiresOf(world, `f${f.id}`)) fall(world, w, f.x, f.kind === 'bulb' ? (f.foot?.[1] ?? f.y - 2) : f.y, f.z); }
export function stepWires(world, dt) {
  if ((world.wireIn = (world.wireIn ?? 0) - dt) < 0) {
    world.wireIn = 0.5; for (const f of world.forts) if (f.kind === 'bulb' && !f.foot && [...world.players.values()].some((p) => Math.hypot(p.x - f.x, p.z - f.z) < 40)) hangCord(world, f);
    if (list(world).length) { const over = []; grid(world, over); for (const g of over) { g.on = false; world.emit({ type: 'gen', on: false, x: g.x, y: g.y + 0.5, z: g.z }); for (const p of world.players.values()) if (Math.hypot(p.x - g.x, p.z - g.z) < 30) world.say(p, 'Генератор заглух: забагато всього ввімкнено'); } }
  }
  for (const w of list(world)) {
    const e = endsOf(world, w), gone = [w.a, w.b].find((k) => k[0] === 'b' && world.broken.has(+k.slice(1))); if (e && !gone) { const v = [w.a, w.b].map((k) => k[0] === 'v' && carOf(world, k)).find(Boolean); if (!v) continue; if (span([e[0], ...w.pts, e[1]]) <= w.len + 0.4) { if (!v.cap?.fuel) v.cap = { ...v.cap, fuel: true }; continue; } fall(world, w, v.x + 1.6, v.y, v.z); world.emit({ type: 'twang', x: v.x, y: v.y + 0.6, z: v.z }); const p = world.players.get(v.driver); if (p) world.say(p, 'Вирвало зарядний кабель'); continue; }
    const f = fortBy(world, w.a) ?? fortBy(world, w.b), at = e?.[0] ?? w.pts[0] ?? (f && [f.x, f.y, f.z]); if (at) fall(world, w, ...at); else world.wires = list(world).filter((q) => q !== w);
  }
  for (const p of world.players.values()) if (p.wire) {
    const L = p.wire, a = plugAt(world, L.key, wiresOf(world, L.key).length, L.at); if (!a || !p.alive || p.down > 0 || p.vehicle !== null || p.ride || p.gear.carry?.item !== 'cable') { p.wire = null; LAST.delete(p); continue; }
    const col = world.map.col, me = here(p), see = (q, s) => col.clear(q[0], q[1] + 0.1, q[2], s[0], s[1] + 0.1, s[2]); let pts = L.pts; const end = pts.at(-1), last = LAST.get(p);
    if (!see(end, me)) { if (last && Math.hypot(last[0] - end[0], last[2] - end[2]) > 0.15) pts = [...pts, last]; } else if (pts.length > 1 && see(pts.at(-2), me) && Math.hypot(me[0] - end[0], me[2] - end[2]) < 1.2) pts = pts.slice(0, -1); LAST.set(p, me); if (pts !== L.pts) p.wire = { ...L, pts };
    if (span([a, ...pts, me]) > WIRE.len || pts.length > 40) { p.wire = null; LAST.delete(p); world.emit({ type: 'twang', x: a[0], y: a[1], z: a[2] }); world.say(p, 'Дроту не вистачило, вилка вискочила. Далі тягни через розетковий блок'); }
  }
}
/** Збереження до появи дротів: що живилося від генератора поруч, те й лишається ввімкненим. */
export function wireUp(world) {
  world.wires = []; for (const f of world.forts) { if (!['bulb', 'fridge', 'charger'].includes(f.kind)) continue; let g = null; for (const q of world.forts) if (q.kind === 'gen' && Math.abs(q.y - f.y) < 12 && (f.kind === 'bulb' ? q.home === f.home : Math.hypot(q.x - f.x, q.z - f.z) < 14) && (!g || Math.hypot(q.x - f.x, q.z - f.z) < Math.hypot(g.x - f.x, g.z - f.z))) g = q; if (g) world.wires.push({ id: world.newId(), a: `f${g.id}`, b: `f${f.id}`, at: {}, pts: [], len: 99 }); }
}
