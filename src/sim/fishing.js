import { deed } from './journal.js';
import { FISHING, SKILL } from './config.js';
import { ease, grow } from './skills.js';
import { ITEMS } from './items.js';
import { allItems, findSpace, putInCargo, takeItem } from './inventory.js';
import { clamp } from './rng.js';

/*
 * Риболовля. Вудка носить снасть у гніздах: line волосінь, hook гачок або блешня, float поплавець; усе це рветься, гнеться й губиться.
 * Дія p.action типу 'fish': спершу чекання (bite: коли клюне, on: клює зараз), після підсікання боротьба fight: { id, kg, dist, pull, run, t, over, slack }.
 */
const BAIT = { worm: 'worm', maggot: 'worm', dough: 'dough', bread: 'dough', guts: 'meat', rotmeat: 'meat', offal: 'meat', rawmeat: 'meat' };
/** kg: вага від і до; at: на що бере (частка охоти); hour: коли активна; deep: від якої глибини; sea: морська; cut: скільки філе. */
export const FISH = {
  fish: { kg: [0.2, 0.9], at: { worm: 9, dough: 9, meat: 2 } },
  roach: { kg: [0.1, 0.5], at: { worm: 8, dough: 7, lure: 1 }, hour: 'day' },
  perch: { kg: [0.2, 1.2], at: { worm: 7, meat: 5, lure: 7 } },
  bream: { kg: [0.8, 3.4], at: { worm: 4, dough: 6 }, hour: 'dawn', deep: 0.7 },
  carp: { kg: [1.8, 9], at: { dough: 5, worm: 2 }, hour: 'dawn', deep: 0.9, cut: 3 },
  pike: { kg: [1.2, 8], at: { lure: 8, meat: 3 }, hour: 'dawn', cut: 3 },
  catfish: { kg: [3, 22], at: { meat: 6, worm: 1.5, lure: 1 }, hour: 'night', deep: 1.1, cut: 5 },
  glowfin: { kg: [0.6, 3], at: { worm: 1, meat: 1.6, lure: 1.6, dough: 1 }, hot: true },
  goby: { kg: [0.1, 0.5], at: { worm: 9, meat: 8, dough: 3 }, sea: true },
  mullet: { kg: [0.5, 2.6], at: { dough: 7, worm: 5, lure: 2 }, sea: true, hour: 'day' },
  flounder: { kg: [0.4, 2.8], at: { worm: 5, meat: 6 }, sea: true, deep: 0.7 },
  seabass: { kg: [1.4, 9], at: { lure: 8, meat: 3 }, sea: true, hour: 'dawn', cut: 3 },
};
const awake = (kind, h) => (!kind ? 1 : kind === 'dawn' ? ((h > 4.5 && h < 9) || (h > 17.5 && h < 21.5) ? 1.7 : 0.55) : kind === 'night' ? (h > 20.5 || h < 5.5 ? 2 : 0.35) : h > 7 && h < 19 ? 1.2 : 0.4);
/** Яка риба візьме тут і зараз, або null. */
export function whoBites(world, bait, depth, hot = 0) {
  const l = Object.entries(FISH).filter(([, f]) => (f.hot ? hot > 0.04 || world.storm.phase !== 'calm' : !!f.sea === !world.map.zone)).map(([id, f]) => [id, (f.at[bait] ?? 0) * awake(f.hour, world.hour) * (depth < (f.deep ?? 0) ? 0.12 : 1)]).filter(([, w]) => w > 0);
  let sum = l.reduce((n, [, w]) => n + w, 0) * world.rng.next(); for (const [id, w] of l) if ((sum -= w) <= 0) return id; return l.at(-1)?.[0] ?? null;
}
/** Вага: дрібна частіше, глибина й дощ дають більшу. */
export const weigh = (rng, id, depth, rain = 0) => { const [a, b] = FISH[id].kg, k = rng.next() ** clamp(2.9 - depth * 0.5 - rain * 0.5, 1.4, 2.9); return Math.round((a + (b - a) * k) * 100) / 100; };
export const kgText = (kg) => (kg < 1 ? `${Math.round(kg * 1000 / 10) * 10} г` : `${kg.toFixed(1).replace('.', ',')} кг`);

const stat = (rod, k, or) => ITEMS[rod.att?.[k]?.item]?.[k === 'line' ? 'hold' : k] ?? or;
/** Скільки кілограмів тримає снасть зараз: стара волосінь слабша, вудка не дає більше за свій тест. */
export const strength = (rod) => Math.min(stat(rod, 'line', 0) * (0.45 + 0.55 * (rod.att?.line?.cond ?? 100) / 100), ITEMS[rod.item].test * (0.5 + 0.5 * (rod.cond ?? 100) / 100));
/** Порожні гнізда займає те, що є в сумці. Повертає, чого бракує. */
export function rig(world, p, rod) {
  rod.att ??= {}; for (const s of ['line', 'hook', 'float']) if (!rod.att[s]) { const it = [...allItems(p)].filter((i) => ITEMS[i.item].kind === 'tackle' && ITEMS[i.item].att === s && !Object.values(rod.att).includes(i)).sort((a, b) => (ITEMS[b.item].rank ?? 0) - (ITEMS[a.item].rank ?? 0))[0]; if (it) { if (it.count > 1) { it.count--; rod.att[s] = world.make(it.item); } else { world.detach(p, world.locate(p, it.uid)); rod.att[s] = it; } world.say(p, `Чіпляю: ${ITEMS[it.item].name.toLowerCase()}`); } }
  return !rod.att.line ? 'Немає волосіні: сплети з кишок або знайди' : !rod.att.hook ? 'Немає гачка: зігни з дроту чи виріж із кістки' : null;
}
const rodOf = (p) => (ITEMS[p.gear.carry?.item]?.test ? p.gear.carry : null);
const depthAt = (world, x, z) => -world.map.terrain.height(x, z);
const move = (a) => { a.at.x = a.from.x + a.dir[0] * a.dist; a.at.z = a.from.z + a.dir[1] * a.dist; };

/** Закидає снасть туди, куди дивиться гравець; хто дивиться під ноги, кидає вперед. */
export function cast(world, p, near) {
  const rod = rodOf(p); if (!rod || p.action || p.cool > 0) return; const bad = rig(world, p, rod); if (bad) { world.tidy(p); world.say(p, bad); return; }
  const R = ITEMS[rod.item], lure = !!ITEMS[rod.att.hook.item].lure, dx = near.x - p.x, dz = near.z - p.z, d0 = Math.hypot(dx, dz) || 1, dir = [dx / d0, dz / d0]; let dist = d0; while (d0 < 3 && dist < R.throw * 0.6 && depthAt(world, p.x + dir[0] * (dist + 0.5), p.z + dir[1] * (dist + 0.5)) > 0.25) dist += 0.5;
  const bait = lure ? 'lure' : Object.keys(BAIT).find((k) => ITEMS[k] && takeItem(p, k, 1)); world.tidy(p); p.cool = 0.5;
  const a = p.action = { type: 'fish', t: 0, dur: 150, from: { x: p.x, z: p.z }, dir, dist, at: { x: 0, z: 0 }, bait: lure ? 'lure' : BAIT[bait] ?? null, float: !!rod.att.float, spin: lure }; move(a); a.depth = depthAt(world, a.at.x, a.at.z);
  a.bite = world.rng.range(...FISHING.bite) * (a.bait ? FISHING.bait : 1) * ease(p, 'hunt', 'bite') * (world.weather.rain > 0.15 ? 0.75 : 1); a.label = lure ? 'Веду блешню: тримай ЛКМ і підмотуй' : bait ? `Рибалю: наживка ${ITEMS[bait].name.toLowerCase()}` : 'Рибалю на порожній гачок'; world.emit({ type: 'cast', player: p.id, x: a.at.x, y: 0, z: a.at.z });
}
const lose = (world, p, rod, s, text) => { rod.att[s] = null; if (text) world.say(p, text); };
const end = (world, p) => { p.action = null; p.cool = 0.6; };
function snap(world, p, rod) {
  const l = rod.att.line; l.cond = (l.cond ?? 100) - FISHING.snap; const gone = l.cond <= 0; if (gone) rod.att.line = null; rod.att.hook = null; if (rod.att.float && world.rng.chance(0.4)) rod.att.float = null;
  end(world, p); world.emit({ type: 'snap', player: p.id }); world.say(p, gone ? 'Волосінь луснула вся: риба пішла з гачком' : 'Обрив! Риба пішла з гачком');
}
/** Щомиті, поки снасть у воді. */
export function stepFish(world, p, dt) {
  const a = p.action, rod = rodOf(p), F = FISHING; if (!rod || p.pace > 1.6) { end(world, p); world.say(p, 'Вудку змотано'); return; } a.t += dt; const pull = !!p.input.fire;
  if (a.fight) return struggle(world, p, rod, a, pull, dt);
  if (a.spin && !a.on) { // блешня працює, лише коли її ведуть; довела до берега: закинути знов
    if (pull) { a.dist -= F.lure * dt; move(a); a.reeling = true; } else { a.reeling = false; a.bite += dt * 0.7; } if (a.dist < 1.8) { end(world, p); world.say(p, 'Порожньо. Закинь ще раз'); if (world.rng.chance(F.snag)) lose(world, p, rod, 'hook', 'Зачеп: блешня лишилася на дні'); return; }
  }
  if (a.t > a.dur && !a.on) { end(world, p); world.say(p, 'Тут не клює. Закинь ще раз'); return; }
  if (!a.on && a.t > a.bite) { a.who = whoBites(world, a.bait ?? 'worm', a.depth, p.field ?? 0); a.on = true; a.since = a.t; world.emit({ type: 'nibble', player: p.id, x: a.at.x, y: 0, z: a.at.z }); world.say(p, a.float ? 'Поплавець пішов під воду! Тисни E' : 'Смикає! Тисни E'); }
  if (a.on && a.t > a.since + F.window * (a.float ? F.float : 1)) { a.on = false; a.bite = a.t + world.rng.range(...F.bite); if (a.bait && !a.spin && world.rng.chance(0.4)) { a.bait = null; a.label = 'Рибалю на порожній гачок'; world.say(p, 'Зірвалося, наживку з\'їдено'); } else world.say(p, 'Зірвалося. Чекай далі'); }
}
/** Підсікти або змотати. */
export function reel(world, p) {
  const a = p.action, rod = rodOf(p); if (a.fight) return; world.emit({ type: 'reel', player: p.id, x: a.at.x, y: 0, z: a.at.z }); if (!a.on || !rod) { const early = a.t > 1 && !a.spin; end(world, p); world.say(p, early ? 'Зарано: рибу сполохано' : 'Вудку змотано'); return; }
  const kg = weigh(world.rng, a.who, a.depth, world.weather.rain); a.on = false; a.dist = Math.max(a.dist, 2.5) + Math.min(5, kg); a.reeling = false; a.fight = { id: a.who, kg, pull: 0.25, run: kg > 0.7 ? 1.2 : 0, t: 0, over: 0, slack: 0, breath: FISHING.breath * (0.5 + kg / 5) }; a.label = 'Є! Веди рибу'; a.bar = 0.25;
}
/** Боротьба: ЛКМ підмотує. Коли риба рветься, підмотувати не можна: натяг росте, і волосінь лусне. */
function struggle(world, p, rod, a, on, dt) {
  const F = FISHING, f = a.fight, R = ITEMS[rod.item], load = f.kg / Math.max(0.1, strength(rod)), r = world.rng; f.t += dt; f.breath -= dt * (f.pull > 0.45 ? 1.4 : 0.7); const tired = f.breath < 0;
  if (f.run > 0) { if ((f.run -= dt) <= 0) f.calm = r.range(...F.calm) * (tired ? 1.8 : 1); } else if (f.kg > 0.35 && (f.calm = (f.calm ?? r.range(...F.calm)) - dt) <= 0) { f.run = r.range(...F.run) * (tired ? 0.5 : 1); world.emit({ type: 'thrash', player: p.id, x: a.at.x, y: 0, z: a.at.z, kg: f.kg }); }
  const hard = f.run > 0, k = tired ? 0.65 : 1, want = on ? (hard ? 0.55 + load * 1.5 * k : 0.2 + load * 0.62 * k) : hard ? 0.12 + load * 0.62 * k : 0.05; f.pull += (want - f.pull) * Math.min(1, dt * (want > f.pull ? 2.1 : 3.4)); a.bar = clamp(f.pull, 0, 1); a.hard = hard; a.reeling = on;
  a.dist += dt * (on ? (hard ? -0.15 : -F.reel * R.reel / (1 + load * 0.5)) : hard ? 0.5 + Math.min(1.6, f.kg * 0.16) * k : 0.08); move(a); a.label = hard ? 'Рветься! Відпусти ЛКМ' : f.pull > 0.8 ? 'Волосінь дзвенить!' : 'Підмотуй: тримай ЛКМ';
  rod.cond = Math.max(0, (rod.cond ?? 100) - (f.pull > 0.85 ? F.rod * dt : 0)); if (rod.cond <= 0) { const at = rod.att; p.gear.carry = null; end(world, p); for (const it of [at.line, at.float]) if (it) world.giveOrDrop(p, it); world.giveOrDrop(p, world.make('stick')); world.tidy(p); world.emit({ type: 'snap', player: p.id }); world.say(p, 'Вудка тріснула навпіл'); return; }
  f.over = f.pull > 1 ? f.over + dt : 0; if (f.over > 0.4 || a.dist > F.reach + R.throw) return snap(world, p, rod);
  f.slack = !on && !hard ? f.slack + dt : Math.max(0, f.slack - dt * 2); if (f.slack > F.slack) { end(world, p); world.say(p, 'Волосінь провисла, і риба зійшла'); return; }
  if (a.dist < 1.6) land(world, p, rod, f);
}
/** Витягнуто: риба йде в садок поруч, у сумку або на берег. */
function land(world, p, rod, f) {
  const F = FISHING, l = rod.att.line, H = ITEMS[rod.att.hook.item], at = p.action.at, name = ITEMS[f.id].name; end(world, p); l.cond = Math.max(0, (l.cond ?? 100) - F.wear - f.kg * F.wearKg / ITEMS[l.item].hold); rod.cond = Math.max(1, (rod.cond ?? 100) - F.rodCatch);
  const it = world.make(f.id); if (ITEMS[f.id].stack === 1) it.kg = f.kg; const net = [...world.loot.values()].map((q) => q.it.item === 'keepnet' && Math.hypot(q.x - p.x, q.z - p.z) < F.net && q.it).find((n) => n && findSpace(n, it));
  if (net) { const s = findSpace(net, it); putInCargo(net, it, s.x, s.y, s.r); } else world.giveOrDrop(p, it);
  const best = (p.catches ??= {})[f.id], rec = !best || f.kg > best.kg; p.catches[f.id] = { n: (best?.n ?? 0) + 1, kg: Math.max(best?.kg ?? 0, f.kg) }; deed(world, p, 'fish'); grow(world, p, 'hunt', SKILL.xp.fish);
  world.say(p, `${name}, ${kgText(f.kg)}${best && rec ? ': твій рекорд!' : net ? ': у садку' : ''}`); if (l.cond <= 0) lose(world, p, rod, 'line', 'Волосінь зовсім перетерлася'); if (world.rng.chance(H.frail * (0.5 + f.kg / 4))) lose(world, p, rod, 'hook', `${H.name}: зламано`);
  world.tidy(p); world.emit({ type: 'landed', player: p.id, x: at.x, y: 0, z: at.z, kg: f.kg }); world.emit({ type: 'pickup', player: p.id });
}

/** Верша: стоїть на мілкому й ловить сама. */
export function setTrap(world, p, f) {
  if (p.vehicle !== null || p.action) return; const spot = [1.2, 2, 2.8, 3.4].map((d) => [p.x - Math.sin(p.yaw) * d, p.z - Math.cos(p.yaw) * d]).find(([x, z]) => { const d = depthAt(world, x, z); return d > 0.25 && d < 1.7; });
  if (!spot) { world.say(p, 'Вершу ставлять у воду біля берега'); return; } const { it } = f, bait = Object.keys(BAIT).find((k) => ITEMS[k] && takeItem(p, k, 1)); if (it.catch) return; world.detach(p, f); it.set = world.rng.range(...FISHING.trap) * (bait ? 0.6 : 1);
  world.placeLoot(it, spot[0], -0.05, spot[1]); world.tidy(p); world.say(p, bait ? 'Верша з наживкою стоїть. Повернися за кілька хвилин' : 'Верша стоїть без наживки: чекати доведеться довше'); world.emit({ type: 'cast', player: p.id, x: spot[0], y: 0, z: spot[1] });
}
export function stepTrap(world, l, step) {
  const { it } = l; if (!(it.set > 0) || (it.set -= step) > 0) return; it.set = 0; const n = world.rng.int(1, 3), d = depthAt(world, l.x, l.z);
  it.catch = Array.from({ length: n }, () => whoBites(world, world.rng.chance(0.5) ? 'worm' : 'dough', Math.min(d, 0.6))).filter((id) => id && !FISH[id].cut);
}
/** Виймає рибу з верші. true: верша лишається на місці. */
export function emptyTrap(world, p, f) {
  const { it } = f; if (it.item !== 'fishtrap') return false; const l = it.catch; delete it.catch; if (!l) { if (it.set > 0) world.say(p, 'Вершу знято'); delete it.set; return false; } delete it.set;
  if (!l.length) { world.say(p, 'Верша порожня'); return false; } for (const id of l) world.giveOrDrop(p, world.make(id)); world.say(p, `У верші ${l.map((i) => ITEMS[i].name.toLowerCase()).join(', ')}`); world.emit({ type: 'reel', player: p.id, x: p.x, y: 0, z: p.z }); it.cond = (it.cond ?? 100) - FISHING.trapWear; if (it.cond > 0) return false; world.detach(p, f); world.say(p, 'Верша розлізлася'); return true;
}
/** Старі вудки без гнізд дістають просту снасть. */
export const legacyRod = (world, it) => { if (ITEMS[it.item].test && !it.att) it.att = Object.fromEntries(ITEMS[it.item].rig.map((id) => [ITEMS[id].att, world.make(id)])); };
