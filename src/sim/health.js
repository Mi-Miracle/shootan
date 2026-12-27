import { LIMB, HEALTH } from './config.js';
import { hurtBones, setBones } from './wounds.js';
import { ITEMS } from './items.js';
import { clamp } from './rng.js';
import { probe, scrub, stripColour, swallow } from './radiation.js';

/*
 * Кров, рани, хвороби й ліки.
 * p.ills: { назва: важкість 0..100 }, p.meds: { дія: скільки ще секунд }, p.germs: бруд у рані 0..100, p.tie: секунд до ослаблення джгута.
 * Група крові: 'A+', 'O-' … Чужу кров можна лише тоді, коли в ній немає нічого, чого немає у власній.
 */
const GROUP = { O: 'I (0)', A: 'II (A)', B: 'III (B)', AB: 'IV (AB)' };
const SHARE = [['A+', 34], ['O+', 32], ['B+', 15], ['AB+', 6], ['A-', 5], ['O-', 5], ['B-', 2], ['AB-', 1]];
export const bloodName = (t) => `${GROUP[t.slice(0, -1)]} Rh${t.at(-1) === '+' ? '+' : '−'}`;
export function rollBlood(rng) { let r = rng.next() * SHARE.reduce((s, q) => s + q[1], 0); for (const [t, w] of SHARE) if ((r -= w) <= 0) return t; return 'O+'; }
export const suits = (from, to) => [...from.replace('-', '').replace('O', '')].every((c) => to.includes(c));

/*
 * worse: як швидко важчає без лікування, better: як швидко минає само або від ліків cure (за секунду);
 * hurt: шкода здоров'ю за секунду на найважчій стадії, з якої позначки hurtAt вона починається; fever: жар; wind: як відновлюється витривалість.
 */
export const ILLS = {
  cold: { name: 'Застуда', about: 'Кашель чути здалеку. Минає в теплі, вітаміни прискорюють. На холоді переходить у запалення легень', cough: true, wind: 0.8 },
  lungs: { name: 'Запалення легень', about: 'Потрібні антибіотики', cough: true, fever: true, wind: 0.55, worse: 0.12, cure: 'abx', better: 0.5, hurt: 0.45, hurtAt: 25, cause: 'ill' },
  poison: { name: 'Отруєння', about: 'Минає само, вугілля прискорює. Пий більше, щоб не зневоднитись', sickly: true, better: 0.2, cure: 'coal', fast: 1.6, hurt: 0.2, hurtAt: 75, wind: 0.8, cause: 'ill' },
  cholera: { name: 'Холера', about: 'Від брудної води. Антибіотики, багато пити, регідрон', sickly: true, thirst: 4, worse: 0.12, cure: 'abx', better: 0.5, hurt: 0.3, hurtAt: 60, wind: 0.7, cause: 'ill' },
  wound: { name: 'Зараження рани', about: 'На початку вистачить антисептика, далі лише антибіотики', fever: true, worse: 0.16, cure: 'abx', better: 0.5, hurt: 0.9, hurtAt: 35, wind: 0.75, cause: 'sepsis' },
  sky: { name: 'Опік загравою', about: 'Нудить і йде кров. Минає само під дахом, пігулки від нудоти помагають. Пий, їж і відлежись', sickly: true, better: 0.6, cure: 'settle', fast: 1.1, bleeds: 0.12, wind: 0.7 },
  drunk: { name: 'Хміль', about: 'Веде з боку в бік і мажеш. Перебереш, то знудить. Минає само', sickly: true, sickAt: 60, better: 0.22, wind: 0.85, stages: ['напідпитку', 'добряче напідпитку', 'перебрав'] },
  reaction: { name: 'Несумісна кров', about: 'Минає за хвилину. Адреналін рятує одразу', sickly: true, better: 1.2, cure: 'rush', fast: 12, hurt: 1.8, hurtAt: 0, wind: 0.6, cause: 'blood' },
};
export const MEDS = { syrup: 'Мікстура тамує кашель', abx: 'Антибіотики діють', pain: 'Знеболено', morphine: 'Морфін діє', rush: 'Адреналін діє', vitamins: 'Вітаміни діють', pep: 'Бадьорість: сили відновлюються швидше', coal: 'Вугілля діє', shield: 'Йодар виводить радіацію', veil: 'Тебе майже не видно', spring: 'Ноги пружинять', calm: 'Думки захищені', stone: 'Шкіра мов кора', block: 'Йодид: пил не засвоюється', bind: 'Сорбент виводить радіацію зсередини', marrow: 'Кровотворення підсилено', settle: 'Нудоти нема', ward: 'Доза вдвічі менша' };
export const stage = (level, k) => (ILLS[k]?.stages ?? ['легка форма', 'середня', 'важка'])[level < 35 ? 0 : level < 70 ? 1 : 2];
export const illName = (k, level) => (k === 'wound' && level >= 80 ? 'Сепсис' : ILLS[k].name);
export const freshHealth = (rng) => ({ ills: {}, meds: {}, germs: 0, tie: 0, blood: 100, bleeding: 0, bloodType: rollBlood(rng), bloodKnown: false, vomitIn: 12, glut: 0, coughIn: 6, healthIn: 1, fever: false });

export function fallIll(world, p, k, level) {
  const was = p.ills[k] ?? 0; p.ills[k] = Math.min(100, Math.max(was, level)); if (was) return; world.say(p, `${ILLS[k].name}: ${ILLS[k].about.split('. ')[0].toLowerCase()}`); if (ILLS[k].sickly) p.vomitIn = Math.min(p.vomitIn, world.rng.range(...HEALTH.first));
}
/** Блює: втрачає їжу й воду, спиняє справу, чутно довкола. blood: скільки крові виходить із цим. */
export function retch(world, p, { food = 6, water = 8, blood = 0 } = {}) {
  p.food = Math.max(0, p.food - food); p.water = Math.max(0, p.water - water); p.blood = Math.max(1, p.blood - blood); p.stamina = Math.min(p.stamina, 45); if (p.action?.type === 'use') p.action = null; world.noise(p.x, p.z, 9, p);
  world.emit({ type: 'vomit', player: p.id, x: p.x, y: p.y, z: p.z, dx: -Math.sin(p.yaw), dz: -Math.cos(p.yaw), blood: blood > 0, car: p.vehicle !== null });
}
/** Випиті n води. Усе понад повний шлунок стоїть у горлі (p.glut) і врешті виходить назад. */
export function quaff(world, p, n) {
  const over = p.water + n - 100; p.water = clamp(p.water + n, 0, 100); if (over <= 0) return; const was = p.glut ?? 0; p.glut = was + over;
  if (p.glut >= HEALTH.glut) { p.glut = 0; world.say(p, 'Забагато води за раз'); retch(world, p, { food: 8, water: 28 }); } else if (was < HEALTH.glut * 0.4 && p.glut >= HEALTH.glut * 0.4) world.say(p, 'Вода вже стоїть у горлі');
}
/** Випив міцного: хміль додається до вже випитого. */
export function tipple(world, p, n) { const was = p.ills.drunk ?? 0; fallIll(world, p, 'drunk', was + n); if (was < ILLS.drunk.sickAt && p.ills.drunk >= ILLS.drunk.sickAt) { p.vomitIn = world.rng.range(...HEALTH.first); world.say(p, 'Перебрав. Зараз знудить'); } }
/** Рана від зубів чи пазурів брудна: згодом може загноїтися. */
export const soil = (p, n) => { p.germs = Math.min(100, p.germs + n); };
/** Джгут спиняє кров, поки не ослаб. */
export const flowing = (p) => (p.tie > 0 ? 0 : p.bleeding);
/** Наскільки зламана нога сповільнює: знеболювальне дає йти. */
export const limp = (p) => (!p.broken ? (p.knit?.leg ? LIMB.limp : 1) : p.meds.morphine ? 0.95 : p.meds.pain ? 0.7 : 0.42);
export const numb = (p) => !!(p.meds.morphine || p.meds.pain);

/** Крок хвороб і ліків. Повертає { dh, cause, hunger, thirst, wind }: шкода, від чого, множники голоду, спраги й відновлення сил. */
export function stepHealth(world, p, dt) {
  const r = world.rng, C = HEALTH, out = { dh: 0, cause: null, hunger: 1, thirst: 1, wind: 1 };
  for (const k in p.meds) if ((p.meds[k] -= dt) <= 0) delete p.meds[k];
  if (p.tie > 0 && (p.tie -= dt) <= 0) { p.tie = 0; if (p.bleeding) world.say(p, 'Джгут довелося зняти, рана знову кровоточить'); }
  if (p.meds.pep) { out.wind *= 1.7; out.thirst *= 1.15; }
  p.germs = clamp(p.germs + (p.bleeding ? C.germsOpen : -C.germsClean) * dt, 0, 100);
  // Сите, тепле й невтомлене тіло стримує хворобу саме
  const strong = !(p.rad > 45) && p.food > 60 && p.water > 60 && p.blood > 60 && p.warmth > 50, guard = (p.meds.vitamins ? 0.4 : 1) * (1 + Math.max(0, (p.rad ?? 0) - 30) / 35); p.fever = false;
  if ((p.healthIn -= dt) <= 0) {
    p.healthIn += 1;
    if (!p.ills.wound && p.germs >= C.germsFrom && r.chance(p.germs * C.infect * guard)) { fallIll(world, p, 'wound', 10); p.germs = 0; }
    if (!p.ills.cold && !p.ills.lungs && (p.warmth < 30 || (p.wet > 0.7 && p.warmth < 60)) && r.chance(C.chill * guard)) fallIll(world, p, 'cold', 12);
  }
  let cough = false, sickly = false; p.glut = Math.max(0, (p.glut ?? 0) - C.digest * dt);
  for (const k of Object.keys(p.ills)) {
    const I = ILLS[k], cure = I.cure && p.meds[I.cure]; let v = p.ills[k];
    if (k === 'cold') { v += (p.warmth < 45 || p.wet > 0.6 ? 0.22 : p.meds.syrup ? -0.55 : p.meds.vitamins ? -0.4 : -0.12) * dt; if (v >= 100) { delete p.ills.cold; fallIll(world, p, 'lungs', 20); continue; } }
    else if (cure) v -= (I.fast ?? I.better) * dt; else if (I.worse) v += (strong ? -0.03 : I.worse * (0.5 + guard / 2)) * dt; else v -= I.better * dt;
    if (v <= 0) { delete p.ills[k]; world.say(p, k === 'reaction' ? 'Відпустило' : `Минуло: ${I.name.toLowerCase()}`); continue; }
    p.ills[k] = v = Math.min(100, v);
    if (I.hurt && v >= I.hurtAt) { out.dh -= I.hurt * v / 100; out.cause = I.cause; }
    if (I.fever && v > 25 && !p.meds.pain) p.fever = true;
    if (I.cough && v > 15 && !p.meds.syrup) cough = true; if (I.sickly && v >= (I.sickAt ?? 0)) sickly = true;
    if (I.bleeds) p.blood = Math.max(1, p.blood - I.bleeds * v / 100 * dt);
    if (I.thirst) out.thirst *= 1 + (I.thirst - 1) * v / 100; out.wind *= 1 - (1 - I.wind) * Math.min(1, v / 50);
  }
  if (Object.keys(p.ills).length) out.hunger = 1.4; if (p.fever) out.thirst *= 1.5;
  if (cough && (p.coughIn -= dt) < 0) { p.coughIn = r.range(9, 20); world.noise(p.x, p.z, 9, p); world.emit({ type: 'cough', player: p.id }); }
  if (sickly && !p.meds.settle && (p.vomitIn -= dt) < 0) { const s = p.ills.sky ?? 0; p.vomitIn = s ? r.range(...C.skyRetch) : r.range(22, 45); retch(world, p, { water: s ? 4 : 8, blood: s ? 3 + s * 0.02 : 0 }); if (p.ills.drunk) p.ills.drunk = Math.max(1, p.ills.drunk - 6); }
  return out;
}

/** Що каже градусник: тепло тіла й чи є жар. */
export const gaugeWord = (p) => { const t = p.fever ? 38.4 + Math.max(0, ...Object.values(p.ills)) / 60 : 36.6 - Math.max(0, 55 - p.warmth) / 16, sick = Object.keys(p.ills).map((k) => illName(k, p.ills[k]).toLowerCase()); return `Температура ${t.toFixed(1).replace('.', ',')}°${t < 35.5 ? ': ти замерзаєш' : t > 37.5 ? ': жар' : ''}${sick.length ? `. Ознаки: ${sick.join(', ')}` : t >= 35.5 && t <= 37.5 ? ': усе гаразд' : ''}`; };
/** Чому цю річ зараз не вжити, або null. */
export function medTrouble(world, p, it, has) {
  const d = ITEMS[it.item];
  if (d.needs && !has(p, d.needs)) return `Потрібно: ${ITEMS[d.needs].name}`;
  if (d.draw && p.blood < HEALTH.drawFrom) return 'Замало власної крові, щоб її здавати';
  if ((d.tie || d.patch) && !p.bleeding) return 'Кров не йде';
  if (d.splint && !d.heal && !hurtBones(p)) return 'Кістки цілі';
  if (d.warms && p.warmth > 92) return 'Тобі й так тепло';
  if (d.test && p.bloodKnown && !world.unknownBag(p)) return `Твоя група вже відома: ${bloodName(p.bloodType)}`;
  if (d.scrub && (p.dust ?? 0) < 3) return 'Пилу на тобі немає';
  if (d.wash && !world.nearWater(p) && !has(p, 'water')) return 'Мило без води не допоможе: стань біля води чи візьми пляшку';
  if (d.clean && !d.stopBleed && !p.germs && !p.ills.wound) return 'Рани чисті';
  return null;
}
/** Дія ліків. Повертає речі, які треба віддати гравцеві: [[предмет, поля]]. */
export function treat(world, p, it) {
  const d = ITEMS[it.item], give = [];
  if (d.patch) { p.bleeding = Math.max(0, p.bleeding - 1); p.germs *= 0.85; }
  if (d.warms) p.warmth = Math.min(100, p.warmth + d.warms); if (d.pep) { p.stamina = Math.min(100, p.stamina + d.pep); p.winded = false; }
  if (d.scrub) { scrub(world, p, d.scrub); if (d.wash) world.rinse(p); }
  if (d.strip) world.say(p, `Картка стала ${stripColour(p.rad ?? 0)}`);
  if (d.flush) { p.rad = Math.max(0, p.rad - d.flush[0]); p.inner = Math.max(0, (p.inner ?? 0) - d.flush[1]); world.say(p, 'Кров промито: доза впала'); }
  if (d.probe) probe(world, p, illName);
  if (d.raw) swallow(world, p, d);
  if (d.blood) p.blood = Math.min(100, p.blood + d.blood);
  if (d.stopBleed) { p.bleeding = 0; p.tie = 0; p.germs *= 0.7; }
  if (d.clean) { p.germs = 0; if (p.ills.wound) { if (p.ills.wound < 35) { delete p.ills.wound; world.say(p, 'Рану очищено'); } else world.say(p, 'Запущено: потрібні антибіотики'); } }
  if (d.tie) p.tie = d.tie;
  if (d.splint) setBones(world, p);
  for (const [k, t] of Object.entries(d.med ?? {})) p.meds[k] = Math.min(t * 3, (p.meds[k] ?? 0) + t);
  if (d.med?.rush) { p.stamina = 100; p.winded = false; }
  if (d.raw && !d.toxic && world.rng.chance(d.dose ? 0.1 : ['potato', 'porcini', 'chanterelle', 'birchbolete', 'dough'].includes(it.item) ? 0.25 : 0.6)) fallIll(world, p, 'poison', 60); if (d.rotten && !p.ills.cholera) fallIll(world, p, 'cholera', 30);
  if (d.draw) { p.blood = Math.max(1, p.blood - HEALTH.drawn); give.push(['bloodbag', { blood: p.bloodType, own: true, known: p.bloodKnown, made: world.time }]); world.say(p, 'Кров здано. Поїж, щоб відновитися'); }
  if (d.test) { const bag = p.bloodKnown && world.unknownBag(p); if (bag) { bag.known = true; world.say(p, `У пакеті: ${bloodName(bag.blood)}`); } else { p.bloodKnown = true; for (const b of world.bagsOf(p)) if (b.own) b.known = true; world.say(p, `Твоя група: ${bloodName(p.bloodType)}`); } }
  if (it.item === 'bloodbag') {
    if (spoiled(world, it)) { fallIll(world, p, 'reaction', 50); fallIll(world, p, 'wound', 40); }
    else if (!suits(it.blood, p.bloodType)) { fallIll(world, p, 'reaction', 75); p.blood = Math.max(1, p.blood - HEALTH.bag * 0.8); } // чужі клітини руйнуються
    else world.say(p, 'Кров прижилася');
  }
  return give;
}
export const spoiled = (world, it) => world.time - (it.made ?? world.time) > HEALTH.bagHours;
/** Вода просто з річки: таблетка робить її чистою. */
export function drinkRaw(world, p, pure) { quaff(world, p, 20); if (!pure && world.rng.chance(HEALTH.dirtyWater * (p.meds.vitamins ? 0.5 : 1))) p.badWater = world.rng.range(25, 60); }
export function stepDirty(world, p, dt) { if (p.badWater && (p.badWater -= dt) <= 0) { p.badWater = 0; if (!p.ills.cholera) fallIll(world, p, 'cholera', 25); } }
