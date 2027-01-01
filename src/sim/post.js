import { POST } from './config.js';
import { PERIMETER } from './geography.js';
import { BOOM, GATE } from './perimeter.js';
import { lower, raise } from './guests.js';
import { allItems } from './inventory.js';
import { ITEMS } from './items.js';
import { hitCar, plated } from './damage.js';

/*
 * Пропускний режим на КПП «Дитятки»: без перепустки вартові не пускають ні в Зону, ні з неї, а хто не слухає, у того стріляють.
 * Перепустка це річ із полем pass (items.js): passmil від військових, passsci від науковців; годиться будь-яка, у руках чи в будь-якій сумці.
 * Відсувна стулка воріт і шлагбаум: world.post = { gate, boom }, кожне { open, at, from }: куди рушило, коли (world.ticks) і з якого місця.
 * Положення рахує shift() із годинника, тому колізії (settlePost) однакові на сервері й у гравця онлайн. Малює BoomView у perimeter3d.js.
 */
const { wall, fence, yard } = PERIMETER;
/** Стулка: ширша за прохід, стоїть перед пілонами з боку Зони й від'їжджає на схід. */
export const LEAF = { w: 13.2, h: 7, z: wall.south - 2.75, slide: 13.4 };
const BAR = { z: fence.south - 1.5, y: 1 };
export const hasPass = (p) => { for (const it of allItems(p)) if (ITEMS[it.item].pass) return true; return false; };
/** Наскільки відчинено: 0..1. */
export const shift = (s, ticks, time) => { if (!s) return 0; const d = Math.max(0, ticks - s.at) / time; return s.open ? Math.min(1, s.from + d) : Math.max(0, s.from - d); };
export const gateAt = (world) => shift(world.post?.gate, world.ticks ?? 0, POST.gate);
export const boomAt = (world) => shift(world.post?.boom, world.ticks ?? 0, POST.boom);

/** Де стоїть гравець щодо поста: 0 деінде, 1 близько (попереджають), 2 там, куди без перепустки не можна. */
export function ground(x, z) {
  if (x > yard[0] && x < yard[1] && z > wall.south && z < fence.south) return 2; const d = z <= wall.south ? Math.hypot(x - GATE.x, z - wall.south) : Math.hypot(x - BOOM.x, z - fence.south) + (z > fence.south ? 8 : 99);
  return d < POST.red ? 2 : d < POST.warn ? 1 : 0;
}

/** Ставить колізії стулки й стріли туди, де вони зараз. */
export function settlePost(world) {
  const map = world.map, T = map.terrain; if (!map.zone) return; if (!map.chunkAt(GATE.x, LEAF.z)) return lower(map, 'kpp'); /* далеко: двору на мапі немає, то й воріт */ const was = map.guests?.has('kpp') ? map.kpp : null, g = gateAt(world), b = boomAt(world) < 0.55; if (was && was[0] === g && was[1] === b) return;
  const x = GATE.x + g * LEAF.slide, y = T.height(GATE.x, LEAF.z), l = [{ minX: x - LEAF.w / 2, maxX: x + LEAF.w / 2, minZ: LEAF.z - 0.17, maxZ: LEAF.z + 0.17, minY: y - 1, maxY: y + LEAF.h + 0.6, mat: 'metal' }];
  if (b) { const q = T.height(BOOM.x, BAR.z) + BAR.y; l.push({ minX: BOOM.x - BOOM.w / 2, maxX: BOOM.x + BOOM.w / 2, minZ: BAR.z - 0.06, maxZ: BAR.z + 0.06, minY: q - 0.12, maxY: q + 0.12, mat: 'metal' }); } // під стрілою можна проповзти, авто не проїде
  raise(map, 'kpp', l); map.kpp = [g, b];
}

/** Крок поста, лише на сервері. */
export function stepPost(world, dt) {
  if (!world.map.zone) return; settlePost(world); if ((world.postIn = (world.postIn ?? 0) - dt) > 0) return; const step = POST.every; world.postIn = step;
  const near = [...world.players.values()].filter((p) => p.alive && Math.abs(p.x - GATE.x) < 190 && p.z > wall.south - 90 && p.z < fence.south + 90), want = { gate: false, boom: false }; world.stops ??= new Map(); for (const id of world.stops.keys()) if (!near.some((p) => p.id === id)) world.stops.delete(id);
  for (const p of near) {
    const ok = hasPass(p), g = ground(p.x, p.z), y = world.map.terrain.height(p.x, p.z), low = Math.abs(p.y - y) < 5; let S = world.stops.get(p.id); if (!S) world.stops.set(p.id, (S = { t: 0, said: -99, hot: false, grace: g === 2 ? POST.leave : POST.grace })); if (!g) S.grace = POST.grace; else if (ok) S.grace = POST.leave; // хто вже був усередині, тому дають час дійти до шлагбаума
    if (low && Math.hypot(p.x - GATE.x, p.z - wall.south) < POST.near && ok) want.gate = true; if (low && Math.hypot(p.x - BOOM.x, p.z - fence.south) < POST.near && (ok || p.z < BAR.z - 0.2)) want.boom = true; // назовні випускають кожного
    if (ok || !g || p.down > 0) { if (ok && g === 2 && !S.ok) world.say(p, 'Вартовий: перепустка в порядку, проходь'); S.ok = ok && g === 2; S.t = 0; S.hot = false; continue; } S.ok = false;
    if (g === 1) { S.t = Math.max(0, S.t - step); if (S.hot) fire(world, p, S, step); else if (world.ticks - S.said > POST.again) { S.said = world.ticks; world.say(p, 'Вартовий: далі лише з перепусткою, від військових або від науковців. Без неї стріляємо'); } continue; }
    if (!S.t) { S.said = world.ticks; world.say(p, `Вартовий: стій! Перепустки немає. ${Math.round(S.grace)} секунд, щоб піти геть`); world.emit({ type: 'halt', player: p.id }); } S.t += step; if (S.t < S.grace) continue;
    if (!S.hot) { S.hot = true; world.say(p, 'Вартовий: вогонь!'); } fire(world, p, S, step);
  }
  for (const [id, W] of world.watch) if (W.till < world.ticks) world.watch.delete(id);
  const door = (k, more) => { const s = (world.post ??= {})[k], T = POST[k], now = shift(s, world.ticks ?? 0, T), open = want[k] || (now > 0 && more()); if (!!s?.open === open) return; world.post = { ...world.post, [k]: { open, at: world.ticks ?? 0, from: now } }; const at = k === 'gate' ? [GATE.x, LEAF.z] : [BOOM.x, BAR.z]; world.emit({ type: 'gate', big: k === 'gate', x: at[0], y: world.map.terrain.height(...at) + 1.4, z: at[1] }); };
  const inWay = (x, z, hw, hd) => [...near, ...world.vehicles, ...world.rides].some((o) => Math.abs(o.x - x) < hw && Math.abs(o.z - z) < hd); // стулка нікого не затисне
  door('gate', () => inWay(GATE.x, LEAF.z, 9, 6)); door('boom', () => inWay(BOOM.x, BAR.z, 7, 6));
}

/** Вартові стріляють у порушника: кожен, хто його бачить. */
function fire(world, p, S, step) {
  const r = world.rng, v = p.vehicle !== null ? world.carOf(p) : null, h = p.prone ? 0.3 : p.crouched ? 0.75 : 1.2, ty = v ? v.y + 1.1 : p.y + h;
  for (const f of world.map.folk ?? []) {
    if (f.haven !== 'kpp' || f.kind !== 'guard') continue; const d = Math.hypot(p.x - f.x, p.z - f.z), key = `${f.id}`; if (d > POST.reach || !world.map.col.clear(f.x, f.y + 1.85, f.z, p.x, ty, p.z)) { if (world.watch.get(key)?.foe === p.id) world.watch.delete(key); continue; }
    const W = world.watch.get(key) ?? { cool: r.range(0.3, 1) }; world.watch.set(key, W); W.foe = p.id; W.x = p.x; W.z = p.z; W.till = world.ticks + 1.2; if ((W.cool -= step) > 0) continue; W.cool = r.range(...POST.aim);
    const dx = (p.x - f.x) / (d || 1), dz = (p.z - f.z) / (d || 1), hit = r.chance(POST.hit * (d > 30 ? 0.7 : 1) * (p.prone ? 0.6 : 1)), at = { x: p.x + (hit ? 0 : dx * 3 + r.range(-0.8, 0.8)), z: p.z + (hit ? 0 : dz * 3 + r.range(-0.8, 0.8)), y: hit ? ty : world.map.terrain.height(p.x + dx * 3, p.z + dz * 3), kind: hit ? 'flesh' : 'ground' };
    if (hit) { const dmg = r.range(...POST.damage), from = { x: f.x, z: f.z }; if (v) { at.kind = hitCar(world, v, p.x, v.y + r.range(0.5, 1.2), p.z, ITEMS.ak, { id: null, kills: 0, ...from }) ?? 'metal'; if (r.chance(plated(v, f.x, f.z) ? 0.1 : 0.4)) world.hurt(p, dmg, 'guard', r.chance(0.3), from); } else world.hurt(p, dmg, 'guard', r.chance(0.35), from); }
    else if (!v) world.emit({ type: 'whizz', player: p.id, x: p.x, y: p.y + 1.6, z: p.z });
    world.emit({ type: 'shot', player: null, folk: f.id, item: 'ak', x: f.x + dx * 0.5, y: f.y + 1.4, z: f.z + dz * 0.5, kick: 0, hits: [at] }); if (!p.alive || p.down > 0) break;
  }
}
