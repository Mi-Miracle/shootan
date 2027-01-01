import { havenAt } from './haven.js';
import { RAD, RIFT } from './config.js';
import { BEASTS } from './beasts.js';
import { allItems } from './inventory.js';
import { ITEMS } from './items.js';
import { clamp, hash2 } from './rng.js';
import { wornStats } from './wear.js';

/*
 * Радіація приходить трьома шляхами, і від кожного рятує інше:
 *   промені довкола: лише поки ти там; спиняє свинець (lead), кузов авто, стіни, відстань;
 *   пил на шкірі й одязі (p.dust 0..100): осідає в брудному місці й світить далі, коли ти вже пішов; не пускає герметичний костюм (seal), змивають вода, мило, розчин;
 *   те, що всередині (p.inner 0..100): вдихнуте, з'їдене, випите; не пускає маска з цілим фільтром (hot); дозиметр цього не бачить, лише проба крові.
 * Усе разом дає p.dose за секунду, вона накопичується в p.rad. Чисте поле: p.field, рахує fieldAt у rift.js.
 */
const HOT = { npp: 0.55, redforest: 0.4, dump: 0.45, lab: 0.25, duga: 0.2 };
export const SAFE = new Set(['village', 'station', 'cabin', 'checkpoint', 'camp', 'farm', 'base']);

// ---------- де фонить ----------
/** Гаряча пляма в клітині мапи: { x, z, r, level } або null. Лише від зерна, заграва її не рухає. */
function spot(map, i, j) {
  const big = !!map.zone, cell = RAD.cell[big ? 1 : 0], seed = map.cfg.seed, h = (k) => hash2(i * 11 + k, j * 17 - k, seed + 900 + k * 13), H = map.cfg.size / 2 - 40, x = (i + 0.15 + h(1) * 0.7) * cell, z = (j + 0.15 + h(2) * 0.7) * cell;
  if (Math.abs(x) > H || Math.abs(z) > H || h(3) > RAD.chance[big ? 1 : 0] + ground(map, x, z) * 2.2) return null;
  const r = RAD.spot[0] + h(4) ** 1.6 * (RAD.spot[1] - RAD.spot[0]); if (map.places.some((p) => SAFE.has(p.kind) && Math.hypot(p.x - x, p.z - z) < p.r + r + 12) || map.spawns?.some((s) => Math.hypot(s.x - x, s.z - z) < r + 35)) return null;
  if (havenAt(map, x, z, r + 12)) return null; return { id: `${i},${j}`, x, z, r, level: 0.22 + h(5) * 0.4 };
}
/** Плями довкола точки. На острові відсіюємо ті, що у воді. */
export function spotsNear(map, x, z, d) {
  const cell = RAD.cell[map.zone ? 1 : 0], C = (map.hotSpots ??= new Map()), out = [];
  for (let j = Math.floor((z - d) / cell); j <= Math.floor((z + d) / cell); j++) for (let i = Math.floor((x - d) / cell); i <= Math.floor((x + d) / cell); i++) { const k = `${i},${j}`; let s = C.get(k); if (s === undefined) { s = spot(map, i, j); if (s && map.terrain.height(s.x, s.z) < 1) s = null; C.set(k, s); } if (s && Math.hypot(s.x - x, s.z - z) < d + s.r) out.push(s); }
  return out;
}
/** Фон без плям: гарячі місця мапи й «Рудий слід», що тягнеться від станції на захід. */
function ground(map, x, z) {
  let v = 0, npp = null; for (const p of map.places) { const h = HOT[p.kind]; if (p.kind === 'npp') npp = p; if (h) v = Math.max(v, h * clamp(1.15 - Math.hypot(p.x - x, p.z - z) / (p.r * 0.8), 0, 1)); }
  if (npp) { const k = (npp.x - x) / RAD.trail[0]; if (k > 0 && k < 1) { const off = Math.abs(z - npp.z - Math.sin(k * 5) * 260) / (RAD.trail[1] * (0.5 + k)); if (off < 1) v = Math.max(v, RAD.trail[2] * (1 - off * off) * (1 - k * 0.6)); } }
  return v;
}
/** Сталий фон 0..1: не залежить від заграви й годиться для тварин. */
export function stainAt(map, x, z) {
  if (havenAt(map, x, z, 10) || map.places.some((p) => SAFE.has(p.kind) && Math.hypot(p.x - x, p.z - z) < p.r + 20)) return 0;
  let v = ground(map, x, z); for (const s of spotsNear(map, x, z, 0)) v = Math.max(v, s.level * clamp(1.25 - Math.hypot(s.x - x, s.z - z) / s.r, 0, 1)); return v;
}
/** Фон від мутованих звірів поруч: і живих, і вбитих. */
export function auraAt(world, x, z) { let v = 0; for (const a of world.animals) { const A = BEASTS[a.type]?.aura; if (A) v = Math.max(v, A * clamp(1.1 - Math.hypot(a.x - x, a.z - z) / RAD.aura, 0, 1)); } return v; }

// ---------- фільтри ----------
/** Фільтри й патрони у вдягненій масці. */
export const filtersOf = (p) => { const m = p.gear.face; return m ? Object.values(m.att ?? {}).filter((a) => a && ITEMS[a.item].life && ['filter', 'oxy'].includes(ITEMS[a.item].att)) : []; };
export const filterLeft = (it) => clamp((it.left ?? ITEMS[it.item].life) / ITEMS[it.item].life, 0, 1);
/** Фільтр забивається лише тоді, коли повітря брудне. */
function stepFilters(world, p, dt, air) {
  const l = filtersOf(p).filter((f) => filterLeft(f) > 0); if (!l.length) return; const bad = Math.max(air, p.haze ?? 0); if (bad < 0.04) return;
  for (const f of l) { const d = ITEMS[f.item], was = filterLeft(f); f.left = Math.max(0, (f.left ?? d.life) - dt * (0.6 + bad * 1.6) / l.length); const now = filterLeft(f); if (was > 0.15 && now <= 0.15) world.say(p, `${d.name}: скоро вичерпається, дихати важче`); if (now <= 0) world.say(p, `${d.name}: вичерпано. Заміни, він більше нічого не тримає`); }
}

/** Чи п'є крізь питну трубку в масці. */
export const sipping = (p, d) => d.kind === 'drink' && !!p.gear.face?.att?.drink && !!ITEMS[p.gear.face.att.drink.item].tube;
/** Маску відхилено: їсть, або п'є без питної трубки. Тоді вона не береже легень. */
export function lifted(p) { const d = p.action?.type === 'use' && ITEMS[p.action.item], m = p.gear.face; return !!d && ['food', 'drink'].includes(d.kind) && !!m && ((ITEMS[m.item].fit ?? 0) > 0.5 || (ITEMS[m.item].hot ?? 0) > 0) && !sipping(p, d); }

// ---------- крок ----------
export const freshRad = () => ({ rad: 0, dose: 0, dust: 0, inner: 0, field: 0, bloodReport: null });
/** Рахує дозу за секунду й усі три канали. cover: 1 просто неба, менше під дахом і в авто; sky: заграва 0..1; G: дія знахідок. */
export function stepRadiation(world, p, dt, cover, sky, G) {
  p.dust ??= 0; p.inner ??= 0; const W = wornStats(p), M = p.meds, wet = p.open === 1 ? world.weather.rain : 0, run = p.pace > 5 ? 1.5 : 1, car = p.vehicle !== null;
  const roof = car ? Math.min(0.3, cover * 0.6) : p.open > 0.5 ? 1 : 0.35, dusty = p.field * roof + sky * 0.5, air = dusty * (1 - wet * 0.6), up = lifted(p); if (up && air > 0.15 && world.time - (p.lidSaid ?? -9) > 1) { p.lidSaid = world.time; world.say(p, 'Маску відхилено, і в легені йде брудне повітря. Пити крізь протигаз можна з питною трубкою'); }
  stepFilters(world, p, dt, air); p.air0 = air;
  const settle = dusty * RAD.settle * (1 - W.seal) * run; let off = RAD.dustFade; if (wet) off += wet * RAD.rain; if (!car && !p.ride && (p.swim || p.y < 0.05 && world.map.terrain.height(p.x, p.z) < -0.2)) off += RAD.wade * (p.field > 0.1 ? 0.2 : 1);
  p.dust = clamp(p.dust + (settle - off) * dt, 0, 100);
  const breath = air * RAD.breath * (1 - (up ? 0 : W.hot)) * run * (M.block ? 0.2 : 1); p.inner = clamp(p.inner + (breath - RAD.innerFade - (M.bind ? RAD.bind : 0)) * dt, 0, 100);
  const outer = p.field * cover * RAD.gamma * (1 - W.lead), skin = p.dust / 100 * RAD.dustDose * (1 - W.lead * 0.6), deep = p.inner / 100 * RAD.innerDose, storm = sky * RIFT.skyDose * (1 - W.lead) * (1 - W.seal * 0.55) * (1 - W.hot * 0.25);
  const k = M.ward ? 0.45 : 1; p.doses = { outer: outer * k, skin: skin * k, deep: deep * k, storm: storm * k, find: G.rad }; p.dose = (outer + skin + deep + storm) * k + G.rad;
  p.rad = clamp(p.rad + (p.dose - (M.shield ? RIFT.pill : 0) - G.sink - RIFT.fade) * dt, 0, 100); if (p.cheat?.god) p.rad = p.dust = p.inner = 0;
  if (p.dust > 35 && world.time - (p.dustSaid ?? -9) > 2) { p.dustSaid = world.time; world.say(p, 'На одязі осів пил, від нього поколює шкіру. Треба змити'); }
  if (p.inner > 45 && !p.bloodReport && world.time - (p.innerSaid ?? -9) > 3) { p.innerSaid = world.time; world.say(p, 'Слабкість без причини. Дозиметр цього не покаже, потрібна проба крові'); }
  return W;
}
/** Наскільки доза гальмує тіло: 1 здорове, 0 кровотворення стало. */
export const vigour = (p) => (p.meds.marrow ? 1 : clamp(1 - ((p.rad ?? 0) - RAD.weakAt) / 45, 0, 1));
/** Їв чи пив брудними руками: пил потрапляє всередину. */
export function swallow(world, p, d) {
  let n = (d.inner ?? 0) + ((d.food || d.water) && !sipping(p, d) ? (p.dust ?? 0) * RAD.dirtyHands : 0); if (p.meds.block) n *= 0.35; if (n <= 0) return; p.inner = clamp((p.inner ?? 0) + n, 0, 100);
  if (!d.inner && n > 2) world.say(p, 'Їси руками в пилу: частина потрапила всередину. Спершу вмийся');
}
/** Зняти з себе пил: мило чи розчин. */
export function scrub(world, p, n) { const was = p.dust ?? 0; p.dust = clamp(was - n, 0, 100); world.say(p, p.dust < 5 ? 'Пил змито' : 'Стало чистіше, але пил ще є'); return was - p.dust; }

// ---------- прилади ----------
/*
 * click: клацає; field: число фону; body: доза в тілі; dust: пил на одязі окремо; alarm: пищить на межі й попереджає про воду; map: екран із плямами, коли в руках.
 */
export const METERS = {
  clicker: { lvl: 1, click: true }, dosimeter: { lvl: 2, click: true, field: true, body: true }, radiometer: { lvl: 3, click: true, field: true, body: true, dust: true, alarm: true }, spectro: { lvl: 4, click: true, field: true, body: true, dust: true, alarm: true, map: true, hear: 90 },
};
/** Найкращий увімкнений прилад із собою. */
export function meterOf(p) { let best = null; for (const it of allItems(p)) if (it.on && METERS[it.item] && (!best || METERS[it.item].lvl > METERS[best.item].lvl)) best = it; return best; }
export const fieldWord = (v) => (v < 0.04 ? 'чисто' : v < 0.15 ? 'фонить' : v < 0.35 ? 'брудно' : 'гаряче, не стій тут');
const num = (v) => (Math.round(v * 100) / 100).toString().replace('.', ',');
/** Що каже прилад: рядки для підказки, [текст, чи погано]. */
export function reading(p, it) {
  const M = METERS[it.item], D = p.doses ?? {}, l = []; if (M.lvl === 1) return [[p.dose > 0.5 ? 'тріщить без упину' : p.dose > 0.15 ? 'часто клацає' : p.dose > 0.02 ? 'клацає' : 'мовчить', p.dose > 0.15]];
  if (M.dust) l.push([`довкола ${(D.outer ?? 0) + (D.storm ?? 0) < 0.01 ? 'чисто' : `+${num((D.outer ?? 0) + (D.storm ?? 0))}/с`}`, D.outer > 0.1], [`на одязі ${p.dust < 3 ? 'чисто' : `${Math.round(p.dust)}%`}`, p.dust > 25]); else { const o = p.dose - (D.deep ?? 0); l.push([`фон ${o < 0.02 ? 'чистий' : `+${num(o)}/с`}`, o > 0.15]); }
  if (M.body) l.push([`у тілі ${Math.round(p.rad ?? 0)}`, p.rad > 45]); return l;
}
/** Сигнал приладів і екран «Призми». Викликається раз на чверть секунди. */
export function stepMeters(world, p) {
  const it = meterOf(p), M = it && METERS[it.item]; if (M?.alarm) { const hot = p.field > 0.12 || p.dust > 40; if (hot && !p.alarmed) { world.emit({ type: 'geiger', player: p.id }); world.say(p, `${ITEMS[it.item].name}: ${p.field > 0.12 ? 'попереду гаряче' : 'на тобі забагато пилу'}`); } p.alarmed = hot; }
  const c = p.gear.carry, S = c?.on && METERS[c.item]?.map ? METERS[c.item] : null; if (!S || p.vehicle !== null) return;
  p.scan = { hear: S.hear, rad: true, field: p.field, list: [...spotsNear(world.map, p.x, p.z, S.hear).map((s) => ({ x: s.x, z: s.z, r: s.r, hot: s.level })), ...world.animals.filter((a) => BEASTS[a.type]?.aura && a.state !== 'dead' && Math.hypot(a.x - p.x, a.z - p.z) < S.hear * 0.75).map((a) => ({ x: a.x, z: a.z, beast: true }))] };
}

// ---------- проба крові ----------
/** Бере краплю й запам'ятовує звіт: p.bloodReport. */
export function probe(world, p, illName) {
  p.blood = Math.max(1, p.blood - RAD.drop); p.bloodKnown = true; const v = vigour(p);
  const R = p.bloodReport = { t: world.time, rad: Math.round(p.rad), inner: Math.round(p.inner ?? 0), blood: Math.round(p.blood), cells: Math.round(v * 100), germs: p.germs > 25, water: !!p.badWater, ills: Object.keys(p.ills).map((k) => illName(k, p.ills[k])) };
  world.emit({ type: 'probe', player: p.id }); world.say(p, `Аналіз: доза ${R.rad}, всередині ${R.inner}%${v < 0.7 ? ', кровотворення пригнічене' : ''}. ${advice(R)}`);
}
/** Що робити з таким аналізом. */
export function advice(R) {
  if (R.inner >= 20) return 'Потрібен сорбент «Синька»: він виводить те, що всередині'; if (R.rad >= 60) return 'Терміново: крапельниця «Промивка» або йодар'; if (R.cells < 70) return 'Допоможе «Кровотвір»'; if (R.water) return 'У крові зараза з води: антибіотики напоготові'; if (R.germs) return 'Рана починає гноїтися: обробити'; if (R.rad >= 25) return 'Йодар і чисте місце'; return 'Кров у нормі';
}
export const stripColour = (v) => (v < 8 ? 'зелена: чисто' : v < 25 ? 'жовта: доза невелика' : v < 45 ? 'помаранчева: помітна доза, час іти звідси' : v < 70 ? 'червона: променева хвороба' : 'чорна: смертельна доза');
