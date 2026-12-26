import { ITEMS } from './items.js';
import { buildingAt } from './senses.js';
import { deed } from './journal.js';
import { hasTool } from './survival.js';
import { nearItems } from './combine.js';

/*
 * Схованки за записками. Записка (річ stashnote) стає місцем, коли її прочитати: p.stashes = [{ id, x, z, kind, text }].
 * Місце видно на мапі хрестиком, у блокноті описом, на землі горбиком із позначкою. Далі потрібна лопата чи копачка.
 */
export const STASHES = {
  army: { name: 'Солдатська схованка', text: 'Братику, як прийдуть забирати, бери звідси. Сержант думає, що згоріло.', give: [['ammo545', 20, 30], ['mre', 1, 1], ['flare', 1, 1], ['medkit', 1, 1], ['cleankit', 1, 1]] },
  hunter: { name: 'Мисливська схованка', text: 'Набої тримай сухими, а сіль окремо. На зиму вистачить.', give: [['ammo12', 8, 14], ['jerky', 2, 4], ['salt', 2, 3], ['snare', 1, 2], ['rope', 2, 3]] },
  granny: { name: 'Бабусина схованка', text: 'Онучку, це тобі, щоб не голодував. Банки поверни!', give: [['jam', 1, 1], ['pickles', 1, 1], ['compote', 1, 1], ['seedtomato', 3, 5], ['seedcabbage', 3, 5], ['sugar', 2, 4]] },
  medic: { name: 'Схованка фельдшера', text: 'Склад опечатали, а людей лікувати треба. Закопав, що встиг винести.', give: [['medkit', 1, 1], ['pills', 2, 3], ['painkillers', 1, 2], ['bandage', 2, 4], ['adrenaline', 1, 1]] },
  seeker: { name: 'Схованка шукача', text: 'Три ходки за одну ніч. Четверта буде остання, тож нехай лежить тут.', give: [['spark1', 1, 1], ['tossbolt', 6, 10], ['leadshell', 1, 1], ['iodar', 1, 1], ['cells', 1, 2]] },
  thief: { name: 'Злодійська схованка', text: 'Половина моя. Хто візьме все, того знайду.', give: [['tt', 1, 1], ['ammo762', 12, 20], ['tape', 1, 2], ['chocolate', 1, 2], ['energy', 1, 2]] },
};
const SIDES = ['північ', 'північний схід', 'схід', 'південний схід', 'південь', 'південний захід', 'захід', 'північний захід'];
/** Гравець читає записку: місце з'являється на мапі й у блокноті. */
export function readNote(world, p, f) {
  const r = world.rng, T = world.map.terrain, H = world.map.cfg.size / 2 - 60; if ((p.stashes ??= []).length >= 5) { world.say(p, 'У блокноті вже п\'ять схованок: спершу викопай ті'); return; }
  for (let i = 0; i < 200; i++) {
    const a = r.range(0, 6.283), d = r.range(70, 200 + i * 2), x = p.x + Math.sin(a) * d, z = p.z - Math.cos(a) * d; if (Math.abs(x) > H || Math.abs(z) > H || T.height(x, z) < 2.2 || T.slope(x, z) > 0.3 || world.map.isRoad(x, z) || buildingAt(world, x, z) || world.map.col.near(x, z, 1.2).length) continue;
    const kind = r.pick(Object.keys(STASHES)), where = `${Math.round(d / 10) * 10} м на ${SIDES[Math.round(a / (Math.PI / 4)) % 8]} від місця, де знайдено записку`; p.stashes.push({ id: world.newId(), x, z, kind, where }); world.detach(p, f); world.emit({ type: 'use', player: p.id, kind: 'service' }); world.say(p, `«${STASHES[kind].text}» Місце позначено на мапі`); return;
  }
  world.say(p, 'Почерк розплився, нічого не розібрати');
}
export function digStash(world, p, s) {
  if (!hasTool(p, 'dig', nearItems(world, p))) { world.say(p, 'Потрібна лопата або палиця-копачка'); return; }
  p.action = { type: 'dig', id: s.id, t: 0, dur: 6, label: 'Копаю' }; world.noise(s.x, s.z, 14, p); world.emit({ type: 'rustle', x: s.x, y: world.map.terrain.height(s.x, s.z), z: s.z, kind: 'rock' });
}
export function finishDig(world, p, id) {
  const s = p.stashes?.find((q) => q.id === id); if (!s || Math.hypot(s.x - p.x, s.z - p.z) > 4) return; p.stashes = p.stashes.filter((q) => q !== s); const S = STASHES[s.kind], r = world.rng, y = world.map.terrain.height(s.x, s.z);
  for (const [item, a, b] of S.give) for (let n = r.int(a, b); n > 0;) { const k = Math.min(n, ITEMS[item].stack ?? 1); world.placeLoot(world.make(item, k), s.x + r.range(-0.6, 0.6), y + 0.2, s.z + r.range(-0.6, 0.6)); n -= k; }
  world.say(p, S.name); deed(world, p, 'stash'); world.emit({ type: 'pickup', player: p.id });
}
