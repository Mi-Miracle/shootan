import { HAVEN, PEOPLE, WAR } from './config.js';
import { FACTIONS, FOES, repOf } from './factions.js';
import { addRep } from './people.js';

/*
 * Гравець у фракції: p.union { side, since, paid (день останньої платні), done (скільки справ зроблено) }, p.intro { сторона: 1 } вступний квест зроблено.
 * Одночасно лише одна фракція. Звання рахується зі справ (WAR.ranks), назви у factions.js. Спільна скриня бази: world.boxes 'vault:<сторона>', її бачать лише свої від звання WAR.vault.
 */
export const RANKS = Object.fromEntries(Object.entries(FACTIONS).map(([k, F]) => [k, F.ranks]));
export const rankOf = (p) => { let k = 0; const n = p.union?.done ?? 0; WAR.ranks.forEach((q, i) => { if (n >= q) k = i; }); return k; };
/** Звання гравця саме в цій фракції; чужий має -1. */
export const rankIn = (p, side) => (side && p.union?.side === side ? rankOf(p) : -1);
/** З якого звання комірник продає річ: 0 будь-кому. */
export const wareRank = (side, item) => Math.max(0, FACTIONS[side]?.wares.findIndex((l) => l.includes(item)) ?? 0);
/** Чи відчиниться гравцеві спільна скриня: рядок, чому ні, або null. */
export const vaultTrouble = (p, side) => (rankIn(p, side) < 0 ? `Це скриня фракції: ${FACTIONS[side].name}. Чужим зась` : rankIn(p, side) < WAR.vault ? `Скриню відчиняють зі звання «${RANKS[side][WAR.vault]}»` : null);
export function openVault(world, p, side, at) {
  const no = vaultTrouble(p, side); if (no) return world.say(p, no); const id = `vault:${side}`; let b = world.boxes.get(id);
  if (!b) world.boxes.set(id, b = { uid: world.newId(), box: id, kind: 'bank', name: `Спільна скриня: ${FACTIONS[side].name}`, pockets: HAVEN.vault, cargo: [], att: {}, t: world.time, mine: true }); Object.assign(b, { x: at.x, y: at.y, z: at.z });
  world.emit({ type: 'open', player: p.id, uid: b.uid, mat: 'metal', big: false, x: at.x, y: at.y + 0.7, z: at.z });
}
/** Дія union: { do: join | leave | pay | vault, with }. */
export function unionAct(world, p, f, a) {
  const say = (t) => { world.say(p, `${f.name}: ${t}`); }, side = f.side, day = Math.floor(world.time / 24); if (a.do === 'vault' && side && ['boss', 'quarter'].includes(f.kind)) return openVault(world, p, side, f); if (f.kind !== 'boss') return;
  if (a.do === 'join') {
    if (p.union) return say(p.union.side === side ? 'Ти вже наш' : 'Спершу розберися зі своїми теперішніми'); if (!p.intro?.[side]) return say('Слів мало. Спершу зроби те, про що просимо новачків');
    p.union = { side, since: world.time, paid: day, done: 0 }; if (repOf(p, side) < 20) p.rep = { ...p.rep, [side]: 20 }; for (const k of FOES[side]) p.rep = { ...p.rep, [k]: Math.min(repOf(p, k), PEOPLE.enemy - 20) };
    world.emit({ type: 'goal', player: p.id }); return say(`Вітаю. Відтепер ти ${RANKS[side][0].toLowerCase()}, і наші вороги тепер твої`);
  }
  if (!p.union || p.union.side !== side) return; if (a.do === 'leave') { p.union = null; p.intro = { ...p.intro, [side]: 0 }; addRep(p, side, WAR.quit); p.tasks = (p.tasks ?? []).filter((t) => !t.inner || t.side !== side); return say('Іди. Але дороги назад так просто не буде'); }
  if (a.do === 'pay') { if (p.union.paid >= day) return say('Сьогодні платню вже видано'); const n = WAR.pay[rankOf(p)] * Math.min(3, day - p.union.paid); p.union.paid = day; world.giveOrDrop(p, world.make('coupon', n)); return say(`Твоя платня: ${n}`); }
}
/** Звання зросло: каже гравцеві, що йому відкрилося. */
export function credit(world, p, n = 1) {
  const was = rankOf(p); p.union.done += n; const k = rankOf(p); if (k <= was) return; const side = p.union.side;
  world.say(p, `Нове звання: ${RANKS[side][k]}. ${k === WAR.vault ? 'Тобі відкрито спільну скриню на базі' : 'Комірник покаже кращий товар, а ватажок важчі справи'}`); world.emit({ type: 'goal', player: p.id });
}
