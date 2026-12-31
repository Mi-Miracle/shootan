import { MATES } from './config.js';
import { eyeOf } from './household.js';
import { headX, headZ } from './stance.js';
import { rayCylinder, raySphere } from './physics.js';

/*
 * Гравці між собою: гурт, дуелі, жести, спільні завдання. Дія mate: { do: team|duel|yes|no|leave|quit|share, id, task }, дія emote: { k }.
 * Чи можна ранити іншого, вирішує may(): правило сервера world.rules.pvp ('duel' лише дуель за згодою, 'on' усюди, крім безпечної зони й свого гурту, 'off' ніколи).
 * p.team: номер гурту, p.asks: хто й на що кличе [{ from, name, kind, till }], p.duel: { foe, name, at, x, z } (бій починається з мить at), p.emote: { k, at, till }.
 */
export const PVP = { duel: 'Поранити одне одного можна лише на дуелі', on: 'Гравці можуть нападати одне на одного', off: 'Гравці не можуть ранити одне одного' };
export const TITLES = { team: 'кличе до гурту', duel: 'кличе на дуель' };
/** Жести: [назва, секунд (0: доки не рушиш), номер клавіші йде за порядком]. */
export const EMOTES = { wave: ['Помахати', 2.8], point: ['Показати туди', 3.5], come: ['Кликати до себе', 3], halt: ['Стій', 3], nod: ['Так', 1.8], nope: ['Ні', 1.8], clap: ['Поплескати', 3.5], salute: ['Віддати честь', 2.6], hands: ['Руки вгору', 0], dance: ['Танцювати', 0] };

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), others = (world, p) => [...world.players.values()].filter((q) => q !== p);
export const teamOf = (world, p) => (p.team ? others(world, p).filter((q) => q.team === p.team) : []);
export const duelling = (world, a, b) => a.duel?.foe === b.id && b.duel?.foe === a.id && world.ticks >= a.duel.at;
/** Чи може a ранити b. */
export function may(world, a, b) {
  if (a === b || !b.alive) return false; if (duelling(world, a, b)) return true; if (world.rules?.pvp !== 'on') return false;
  return !a.haven && !b.haven && !(a.team && a.team === b.team);
}

/** Найближчий гравець на лінії пострілу: { t, who, head } або null. */
export function rayMate(world, p, x, y, z, dx, dy, dz, melee, max) {
  let hit = null; for (const q of world.players.values()) {
    if (q === p || !q.alive || q.x === undefined || (q.vehicle ?? null) !== null) continue; const along = (q.x - x) * dx + (q.z - z) * dz; if (along < -2 || along > max + 2) continue;
    const eye = q.y + eyeOf(q), lie = q.prone, th = raySphere(x, y, z, dx, dy, dz, headX(q), eye + 0.05, headZ(q), 0.18); let tb = null;
    if (lie) for (const k of [0.35, 0.8, 1.25]) { const t = raySphere(x, y, z, dx, dy, dz, q.x + Math.sin(q.yaw) * k, q.y + 0.2, q.z + Math.cos(q.yaw) * k, 0.26 + (melee ? 0.2 : 0)); if (t !== null && (tb === null || t < tb)) tb = t; } else tb = rayCylinder(x, y, z, dx, dy, dz, { x: q.x, z: q.z, r: 0.3 + (melee ? 0.24 : 0), minY: q.y, maxY: eye - 0.14 });
    const head = th !== null && (tb === null || th <= tb + 0.15), t = head ? th : tb; if (t !== null && t < max && (!hit || t < hit.t)) hit = { t, who: q, head };
  } return hit;
}
/** Влучання в гравця. Удар рукою не вбиває одразу, шолом і броня рахуються в hurt. */
export function hitMate(world, p, q, dmg, head, sharp, R = null) {
  if (world.replica || !may(world, p, q)) return; const D = dmg * MATES.wound; q.lastFoe = p.name; world.hurt(q, head ? Math.min(D, MATES.head) : D, 'player', sharp && D > 6 && world.rng.chance(R?.bleed ? 0.9 : MATES.bleed), p, R?.armor ?? 1); if (!q.alive) { world.emit({ type: 'chat', text: `${p.name} вбиває: ${q.name}` }); }
}

/** Замість смерті на дуелі програш: true, якщо гравець лишається живий. */
export function yielded(world, p) {
  const q = p.duel && world.players.get(p.duel.foe); if (!q || !duelling(world, p, q)) return false; end(world, q, p, 'перемагає в дуелі'); return true;
}
function end(world, win, lose, how) {
  for (const p of [win, lose]) { p.duel = null; p.bleeding = 0; } lose.hp = Math.max(lose.hp, MATES.mercy); if (win.hp > 0) win.hp = Math.max(win.hp, MATES.mercy); win.won = (win.won ?? 0) + 1;
  world.emit({ type: 'chat', text: `${win.name} ${how}: ${lose.name}` }); for (const p of [win, lose]) world.emit({ type: 'duel', player: p.id, do: 'end', win: p === win });
}
/** Гравець виходить із гри, гине чи тікає: дуель закінчено, інший переміг. */
export function forfeit(world, p) { const q = p.duel && world.players.get(p.duel.foe); if (q?.duel?.foe === p.id) end(world, q, p, 'перемагає в дуелі'); p.duel = null; }

export function mateAct(world, p, a) {
  if (!world.online || !p.alive) return; const say = (t) => world.say(p, t);
  if (a.do === 'leave') { if (!p.team) return; const l = teamOf(world, p); p.team = null; for (const q of l) world.say(q, `${p.name}: більше не у твоєму гурті`); if (l.length === 1) l[0].team = null; return say('Ти знову сам по собі'); }
  if (a.do === 'quit') { if (p.duel) forfeit(world, p); return; }
  if (a.do === 'share') {
    const t = p.tasks?.find((q) => q.id === a.task), l = teamOf(world, p); if (!t) return; if (!l.length) return say('Спершу поклич когось до гурту'); let n = 0;
    for (const q of l) { q.tasks ??= []; q.done ??= {}; if (q.tasks.some((k) => k.id === t.id) || q.done[t.id] !== undefined || q.tasks.length >= MATES.tasks) continue; q.tasks.push({ ...structuredClone(t), told: false, joint: true, from: (q.deeds?.[t.key] ?? 0) - ((p.deeds?.[t.key] ?? 0) - (t.from ?? 0)) }); world.say(q, `${p.name} кличе на спільну справу: ${t.title}`); world.emit({ type: 'goal', player: q.id }); n++; }
    if (n) t.joint = true; return say(n ? `Тепер це спільна справа: ${t.title}` : 'У друзів ця справа вже є або забагато інших');
  }
  const q = world.players.get(a.id); if (!q || q === p) return;
  if (a.do === 'no') { p.asks = (p.asks ?? []).filter((k) => k.from !== q.id); world.say(q, `${p.name}: відмова`); return; }
  if (!q.alive || gap(p, q) > MATES.ask) return say('Задалеко. Підійди ближче');
  if (a.do === 'yes') {
    const k = p.asks?.find((s) => s.from === q.id && (!a.kind || s.kind === a.kind)); if (!k) return; p.asks = p.asks.filter((s) => s !== k);
    if (k.kind === 'team') { if (teamOf(world, q).length + 1 >= MATES.team) return say('Їхній гурт уже повний'); if (p.team && p.team !== q.team) mateAct(world, p, { do: 'leave' }); q.team ??= `${q.id}.${Math.round(world.ticks)}`; p.team = q.team; for (const m of [p, ...teamOf(world, p)]) world.say(m, `У гурті: ${[m, ...teamOf(world, m)].map((s) => s.name).join(', ')}`); return; }
    if (!fit(world, p, q, say)) return; const at = world.ticks + MATES.count, x = (p.x + q.x) / 2, z = (p.z + q.z) / 2; for (const [m, f] of [[p, q], [q, p]]) { m.asks = (m.asks ?? []).filter((s) => s.kind !== 'duel'); m.duel = { foe: f.id, name: f.name, at, x, z }; world.emit({ type: 'duel', player: m.id, do: 'start', name: f.name, in: MATES.count }); } world.emit({ type: 'chat', text: `Дуель: ${q.name} і ${p.name}` }); return;
  }
  if (a.do !== 'team' && a.do !== 'duel') return; if (a.do === 'team' && q.team && q.team === p.team) return say('Ви вже в одному гурті'); if (a.do === 'duel' && !fit(world, p, q, say)) return;
  q.asks = (q.asks ?? []).filter((s) => s.from !== p.id || s.kind !== a.do).slice(-3); q.asks.push({ from: p.id, name: p.name, kind: a.do, till: world.ticks + MATES.wait }); say(`${q.name}: чекаємо на відповідь`); world.emit({ type: 'asked', player: q.id, kind: a.do, name: p.name });
}
function fit(world, p, q, say) { if (world.rules?.pvp === 'off') return say('На цьому сервері не б\'ються'), false; if (p.haven || q.haven) return say('У безпечній зоні не б\'ються. Вийдіть за околицю'), false; if (p.duel || q.duel) return say('Дуель уже йде'), false; return true; }

/** Кожні 0.1 с: прострочені запрошення, втеча з дуелі, кінець жесту. */
export function stepMates(world, p) {
  if (p.asks?.some((k) => k.till < world.ticks)) p.asks = p.asks.filter((k) => k.till >= world.ticks); const E = p.emote, I = p.input; if (E && (world.ticks > E.till || I.mx || I.mz || I.fire || I.ads || I.jump || p.action || p.vehicle !== null)) p.emote = null;
  if (!p.duel) return; const q = world.players.get(p.duel.foe); if (!q || q.duel?.foe !== p.id) { p.duel = null; return; } const d = Math.hypot(p.x - p.duel.x, p.z - p.duel.z); if (d > MATES.ring || p.haven) { world.say(p, 'Ти покинув місце дуелі'); forfeit(world, p); } else if (d > MATES.ring - 12 && (p.duel.warn ?? 0) < world.ticks) { p.duel.warn = world.ticks + 4; world.say(p, 'Далі відступати нікуди: ще трохи, і це поразка'); }
}
export function emote(world, p, k) { const E = Object.hasOwn(EMOTES, k) && EMOTES[k]; if (!E || !p.alive || p.vehicle !== null || p.ride || p.climb || p.sit || p.prone) return; p.emote = { k, at: world.ticks, till: world.ticks + (E[1] || 600) }; }

/** Справа одного рахується всьому гурту, хто поруч. */
export function shareDeed(world, p, key, n) { for (const q of teamOf(world, p)) if (q.alive && gap(p, q) < MATES.near) for (const t of q.tasks ?? []) if (t.joint && t.kind === 'hunt' && t.key === key) t.from -= n; }
/** Ті з гурту, хто взяв ту саму справу. */
export const partners = (world, p, t) => (t.joint ? teamOf(world, p).filter((q) => q.tasks?.some((k) => k.id === t.id && k.joint)) : []);
