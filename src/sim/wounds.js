import { BODY, DOWN, LIMB, SKILL } from './config.js';
import { SPECIES } from './animals.js';
import { hasItem } from './inventory.js';
import { ITEMS } from './items.js';
import { ease, edge, grow } from './skills.js';
import { has } from './survival.js';
import { RIDES } from './rides.js';

/*
 * Тяжкі рани. Переломи: p.broken (нога) і p.arm (рука), шина переводить їх у зростання p.knit { leg, arm } (секунд лишилося).
 * Поранений: p.down скільки секунд ще протримається (0: на ногах), p.downBy від чого впав. Лежить, повзе, може лікувати себе й стріляти з пістолета.
 * Друг підіймає (дія raise) або тягне (haul): хто тягне, має p.haul, кого тягнуть, той p.hauled. Рух тут лише в livePlayer: на екрані гравця онлайн нічого не вирішується.
 * Тіло загиблого: зомбі зі станом dead і полем body { who, name, at, rise }: контейнер із його речами, що може встати.
 */
const FALLS = new Set(['zombie', 'quill', 'bullet', 'guard', 'player', 'bleed', 'fall', 'crash', 'trap', 'blast', 'flames', 'bolt']); // решта вбиває одразу
export const LIMBS = { leg: { key: 'broken', name: 'Зламана нога', tell: 'Зламано ногу, потрібна шина', well: 'Нога зрослася' }, arm: { key: 'arm', name: 'Зламана рука', tell: 'Зламано руку: зброя ходить ходором. Потрібна шина', well: 'Рука зрослася' } };

// ---------- переломи ----------
export function breakLimb(world, p, limb) {
  const L = LIMBS[limb]; if (world.replica || p[L.key] || p.cheat?.god) return false; p[L.key] = true; if (p.knit) delete p.knit[limb]; world.say(p, L.tell); world.emit({ type: 'bone', player: p.id, x: p.x, y: p.y + 0.8, z: p.z }); return true;
}
/** Удар може зламати кістку: що сильніший, то певніше. Куля рідше, ніж кийок чи лапа. */
export function jar(world, p, cause, dmg) {
  const k = LIMB.by[cause] ?? (SPECIES[cause] ? LIMB.by.beast : 0), c = Math.min(LIMB.max, (dmg - LIMB.from) * LIMB.per * k); if (c > 0 && world.rng.chance(c)) breakLimb(world, p, world.rng.chance(LIMB.arm) ? 'arm' : 'leg');
}
/** Невдале приземлення: спершу нога, з великої висоти й рука. */
export function tumble(world, p, v) {
  const k = (p.gift?.fall ?? 1) * (p.meds.spring ? 0.4 : 1); if (world.rng.chance((v - 9) * 0.3 * k)) breakLimb(world, p, 'leg'); if (v > LIMB.high && world.rng.chance((v - LIMB.high) * 0.2 * k)) breakLimb(world, p, 'arm');
}
/** Шина: кістка на місці й починає зростатися. */
export function setBones(world, p) {
  const l = Object.keys(LIMBS).filter((k) => p[LIMBS[k].key]); if (!l.length) return; for (const k of l) { p[LIMBS[k].key] = false; (p.knit ??= {})[k] = LIMB.knit; } world.say(p, l.length > 1 ? 'Рука й нога в шині: бережи їх, поки зростуться' : l[0] === 'leg' ? 'Нога в шині: можна йти, але бережи її' : 'Рука в шині: слухається, але ще слабка');
}
export const hurtBones = (p) => !!(p.broken || p.arm);
/** Наскільки зброя ходить у пораненій руці й наскільки довша кожна справа: 1 усе гаразд. */
export const shaky = (p) => { const k = p.arm ? LIMB.shake : p.knit?.arm ? LIMB.weak : 1; return k > 1 && (p.meds.morphine || p.meds.pain) ? 1 + (k - 1) * 0.45 : k; };
/** Сила удару рукою. */
export const grip = (p) => (p.arm ? 0.55 : p.knit?.arm ? 0.8 : 1);
export function stepBones(world, p, dt) {
  if (!p.knit) return; const k = p.food > 40 && p.water > 40 ? 1 : 0.5; for (const l of Object.keys(p.knit)) if ((p.knit[l] -= dt * k) <= 0) { delete p.knit[l]; world.say(p, LIMBS[l].well); } if (!Object.keys(p.knit).length) delete p.knit;
}

// ---------- поранений ----------
/** Замість смерті падає пораненим. false: рана смертельна. */
export function fell(world, p, cause) {
  if (p.down > 0 || !FALLS.has(cause) && !SPECIES[cause] || p.hp < -DOWN.over || p.swim || RIDES[p.ride?.kind]?.air && !p.ride.down) return false; // у повітрі рятувати нікому
  if (p.vehicle !== null) world.leaveCar(p); world.fallOff(p); if (p.gear.carry) { const c = p.gear.carry; p.gear.carry = null; world.dropNear(p, c); }
  Object.assign(p, { hp: 1, down: DOWN.time, downBy: cause, prone: true, crouched: true, action: null, strike: null, climb: null, emote: null, board: null, sit: null, vx: 0, vz: 0, lean: 0, bow: 0 }); if (p.blood < 15) p.blood = 15; const g = world.heldItem(p); if (g && !small(g)) world.hold(p, null);
  world.emit({ type: 'downed', player: p.id }); world.say(p, 'Тебе тяжко поранено'); for (const q of world.players.values()) if (q !== p && q.alive && Math.hypot(q.x - p.x, q.z - p.z) < DOWN.call) world.say(q, `${p.name ?? 'Друг'}: поранений і стікає кров'ю`); return true;
}
/** Зброя, яку тримають однією рукою. */
const small = (it) => (ITEMS[it.item].slots ?? []).includes('holster');
/** Що поранений може зробити зі своїми речами. */
export function crippled(world, p, a) {
  if (['reload', 'check', 'yield', 'mate', 'mode', 'light', 'emote'].includes(a.type)) return false; const uid = a.type === 'hot' ? p.hotbar[a.i] : a.uid, it = uid && hasItem(p, uid), d = it && ITEMS[it.item];
  if ((a.type === 'hot' || a.type === 'use') && d && (d.kind === 'medical' || (d.kind === 'weapon' && small(it)))) return false; if (a.type === 'put' && a.to?.kind === 'ground' || a.type === 'drop') return false; if (d) world.say(p, 'Не до того: вистачить сил хіба на ліки й пістолет'); return true;
}
/** Ліки, що ставлять на ноги: аптечка чи адреналін. */
export const revives = (d) => !!(d.med?.rush || (d.heal >= DOWN.heal && d.stopBleed));
export function rise(world, p, hp, by = null) {
  p.down = 0; p.downBy = null; p.hp = Math.max(p.hp, hp); if (p.hauled) free(world, p); p.stamina = 20; p.winded = true; world.emit({ type: 'risen', player: p.id }); world.say(p, by ? `${by.name ?? 'Друг'} ставить тебе на ноги` : 'Ти знову на ногах, ледве');
}
/** Крок пораненого: час спливає, рана без пов'язки жене його швидше. */
export function stepDown(world, p, dt) {
  p.down -= dt * (p.bleeding && !(p.tie > 0) ? DOWN.bleed : 1) * (p.helped > world.ticks ? 0 : 1); p.blood = Math.max(1, p.blood - (p.bleeding ? dt * 0.2 : 0)); if (p.down <= 0) { world.kill(p, p.downBy ?? 'bleed'); return; }
  if (p.action?.type === 'rounds') world.stepRounds(p, dt); else if (p.action && (p.action.t += dt) >= p.action.dur) world.finishAction(p); p.cool -= dt; if (p.alive && p.down > 0 && world.heldItem(p)) world.stepWeapon(p, false, dt);
}
/** Лежачого поранено ще раз. */
export function finishOff(world, p, dmg, cause) { p.down -= dmg * DOWN.hit; if (p.down <= 0) world.kill(p, p.downBy ?? cause); }

/** Кому допомогти: поранений перед очима. */
export const casualties = (world, p) => [...world.players.values()].filter((q) => q !== p && q.alive && q.down > 0 && Math.abs(q.x - p.x) < 3.5 && Math.abs(q.z - p.z) < 3.5 && Math.abs(q.y - p.y) < 1.8);
export function startRaise(world, p, q) {
  if (p.action || p.down > 0 || p.vehicle !== null || !q?.alive || !(q.down > 0)) return; if (p.haul) free(world, q); if (q.helped > world.ticks) return world.say(p, 'Йому вже допомагають');
  world.hold(p, null); p.action = { type: 'raise', id: q.id, t: 0, dur: DOWN.raise * ease(p, 'heal', 'medic'), label: `Підіймаю: ${q.name ?? 'друг'}` }; world.emit({ type: 'use', player: p.id, kind: 'medical' });
}
export function finishRaise(world, p, id) {
  const q = world.players.get(id); if (!q?.alive || !(q.down > 0) || Math.hypot(q.x - p.x, q.z - p.z) > 2.6) return; const cloth = has(p, 'bandage') ? 'bandage' : null; if (cloth) { world.spend(p, cloth, 1); q.bleeding = 0; q.tie = 0; }
  rise(world, q, Math.round((cloth ? DOWN.hp[1] : DOWN.hp[0]) * edge(p, 'heal', 'last')), p); grow(world, p, 'heal', SKILL.xp.med * 2); if (!cloth && q.bleeding) world.say(p, 'Рана ще кровить: потрібен бинт');
}
/** Узяти під руки й тягти або відпустити. */
export function haul(world, p, id) {
  if (p.haul) return free(world, world.players.get(p.haul) ?? { hauled: p.id }); const q = world.players.get(id); if (!q?.alive || !(q.down > 0) || q.hauled || p.action || p.down > 0 || p.vehicle !== null || Math.hypot(q.x - p.x, q.z - p.z) > 2.8) return;
  if (p.arm) return world.say(p, 'Зі зламаною рукою не втягнеш'); world.hold(p, null); if (p.gear.carry) { const c = p.gear.carry; p.gear.carry = null; world.dropNear(p, c); } p.haul = q.id; q.hauled = p.id; world.say(q, `${p.name ?? 'Друг'} тягне тебе`);
}
function free(world, q) { const p = q && world.players.get(q.hauled); if (p) p.haul = null; if (q) q.hauled = null; }
/** Кожен крок того, хто тягне: поранений їде слідом, рятівник не може нічого іншого. Також спиняє час тому, кого саме підіймають. */
export function stepHelp(world, p) {
  if (p.action?.type === 'raise') { const q = world.players.get(p.action.id); if (!q?.alive || !(q.down > 0) || Math.hypot(q.x - p.x, q.z - p.z) > 2.6) p.action = null; else q.helped = world.ticks + 0.3; }
  if (p.hauled && world.players.get(p.hauled)?.haul !== p.id) p.hauled = null; if (!p.haul) return; const q = world.players.get(p.haul);
  if (!q?.alive || !(q.down > 0) || p.vehicle !== null || p.climb || p.ride || p.down > 0 || p.held !== null || Math.hypot(q.x - p.x, q.z - p.z) > 3.5) { free(world, q ?? { hauled: p.id }); p.haul = null; return; }
  const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), L = 1.15; if (d <= L) return; const x = p.x + dx / d * L, z = p.z + dz / d * L; if (!world.map.col.clear(q.x, q.y + 0.5, q.z, x, q.y + 0.5, z)) return; q.x = x; q.z = z; q.yaw = Math.atan2(dx, dz); q.y = Math.max(world.map.terrain.floor(x, z, Math.max(p.y, q.y) + 0.3), Math.min(p.y, q.y)); if (Math.abs(p.y - q.y) < 0.6) q.y = p.y;
}

// ---------- тіло ----------
/** Тіло загиблого з усіма його речами. */
export function layBody(world, p, make) {
  const z = make(world, p.x, p.z, 'walker'), r = world.rng, att = {}; for (const [s, it] of Object.entries(p.gear)) if (it) att[s] = it;
  Object.assign(z, { uid: z.id, y: p.y, yaw: p.yaw, att, cargo: [], pockets: [6, 3], state: 'dead', deadFor: 0, hp: 0, clothed: true, vx: (p.vx ?? 0) * 0.4, vz: (p.vz ?? 0) * 0.4, job: 'loner', name: p.name ?? 'Твоє тіло', look: 0, body: { who: p.id, name: p.name ?? null, at: world.time, rise: r.chance(BODY.rise) ? world.time + r.range(...BODY.after) : null } }); if (p.she) z.she = 1;
  world.zombies.push(z); (p.graves = [...(p.graves ?? []), { x: Math.round(p.x), z: Math.round(p.z), id: z.id, t: world.time }].slice(-BODY.marks)); return z;
}
const empty = (z) => !z.cargo.length && !Object.values(z.att).some(Boolean);
/** Чи тілу вже час зникнути. */
export const gone = (world, z) => (empty(z) ? world.time - z.body.at > BODY.empty : world.time - z.body.at > BODY.keep);
/** Мертві встають: із усім, що на них. */
export function stepBodies(world, dt) {
  if ((world.bodiesIn = (world.bodiesIn ?? 0) - dt) > 0) return; world.bodiesIn = 1;
  for (const z of world.zombies) if (z.body && z.state === 'dead' && z.body.rise !== null && world.time >= z.body.rise) {
    if (world.farFromPlayers(z.x, z.z, 200)) continue; if (z.y < -0.9) { z.body.rise = null; continue; } // устає лише там, де є хтось живий
    Object.assign(z, { state: 'idle', hp: BODY.hp, deadFor: 0, timer: 1.5, stun: 1.8, homeX: z.x, homeZ: z.z, tx: z.x, tz: z.z, aware: 0, target: null, attack: 0, vx: 0, vz: 0, risen: 1 }); z.body.rise = null; world.emit({ type: 'growl', id: z.id, kind: z.kind, x: z.x, y: z.y, z: z.z, angry: true });
  }
}
/** Для збереження: самі тіла, живі чи ні. */
export const keepBodies = (world) => world.zombies.filter((z) => z.body && !gone(world, z)).map(({ pack, nav, path, foe, ...z }) => ({ ...z, target: null, state: z.state === 'dead' ? 'dead' : 'idle' }));
