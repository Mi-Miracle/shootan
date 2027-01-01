/*
 * Знахідки зі зсувів: лише дані. Кожна має добру й погану властивість.
 * rad: доза за секунду в активаторі. gift: що робить в активаторі на ремені (activator у wear.js).
 * Гола (у руках, кишені, сумці, без контейнера й активатора) шкодить: одні обпікають променями (raw, у RAW рази дужче), інші псують тіло (curse, без променів).
 * Множники: bleed, wind, quiet, fall, thirst, hunger, hurt (удари зомбі й звірів), speed, seen (як далеко видно), jump, ward (шкода від зсувів).
 * Додається за секунду: heal, blood, cold (скільки тепла забирає, мінус гріє), sink (скільки радіації вбирає).
 * rare: камертон і «Маячок» таких не беруть.
 */
const R = (name, rad, gift, rare = false) => ({ name, kind: 'find', size: [1, 1], rad, gift, rare });
export const RELICS = {
  frostbead: R('Паморозяна намистина', 0.1, { bleed: 0.3, cold: 0.12 }), stormseed: R('Зерно грому', 0.12, { wind: 1.7, thirst: 1.7 }),
  hushstone: R('Німий камінь', 0.11, { quiet: 0.35, hunger: 1.7 }), airstone: R('Леткий камінь', 0.12, { fall: 0.2, wind: 0.8 }),
  emberheart: R('Жарина', 0.12, { cold: -0.16, thirst: 1.6 }), leadtear: R('Важка сльоза', 0.1, { hurt: 0.75, speed: 0.93 }),
  greenbile: R('Зелена крапля', 0, { sink: 0.35, bleed: 1.8 }), mirrorchip: R('Скалка луни', 0.13, { seen: 0.65, thirst: 1.4 }),
  icelung: R('Крижана легеня', 0.22, { wind: 1.4, thirst: 0.4, cold: 0.2 }, true), thundereye: R('Око грому', 0.24, { speed: 1.12, ward: 0.6, seen: 1.4 }, true),
  voidbell: R('Глухий дзвін', 0.22, { quiet: 0.12, seen: 0.75, wind: 0.7 }, true), skyfeather: R('Небесне перо', 0.2, { jump: 1.3, fall: 0.1, hurt: 1.35 }, true),
  suncore: R('Ядро жару', 0.3, { heal: 0.3, cold: -0.25, hunger: 1.9 }, true), worldweight: R('Осердя ваги', 0.25, { hurt: 0.5, speed: 0.84, jump: 0.8 }, true),
  bitterroot: R('Гіркий корінь', 0.2, { blood: 0.18, sink: 0.15, hunger: 1.6 }, true), twinshard: R('Скалка-близнюк', 0.26, { seen: 0.45, quiet: 0.7, bleed: 1.7 }, true),
  // Серце Розлому: уламок Першокаменя, одне на весь світ за порталом (breach.js), у зсувах його немає
  frostheart: { ...R('Крижане Серце', 0.16, { hurt: 0.6, bleed: 0.2, wind: 1.3, cold: 0.1, thirst: 1.3 }, true), heart: true },
  // майже лихо: випадає замість іншої
  blackpebble: R('Чорна галька', 0.45, { ward: 0.3, heal: -0.25, wind: 0.75 }),
};
export const RAW = 2.5;
const CURSES = {
  frostheart: { cold: 0.3, speed: 0.95 },
  frostbead: { cold: 0.45, speed: 0.92 }, hushstone: { quiet: 1.8, seen: 1.3 }, airstone: { fall: 2, wind: 0.55 }, emberheart: { heal: -0.25, thirst: 2 }, leadtear: { speed: 0.78, jump: 0.7 },
  greenbile: { bleed: 2.2, blood: -0.12 }, mirrorchip: { seen: 1.7 }, icelung: { cold: 0.6, wind: 0.6 }, voidbell: { quiet: 2.2, hunger: 2 }, skyfeather: { hurt: 1.6 }, worldweight: { speed: 0.62, jump: 0.5 }, twinshard: { bleed: 2, heal: -0.2 },
};
for (const [id, d] of Object.entries(RELICS)) if (CURSES[id]) d.curse = CURSES[id]; else d.raw = d.rad * RAW;
/** [ключ, що добре, що погано]: словами для опису; число підставляється замість #. */
const WORDS = {
  bleed: ['Рани кровоточать слабше: #', 'Рани кровоточать дужче: #'], wind: ['Сили відновлюються швидше: #', 'Сили відновлюються повільніше: #'], quiet: ['Кроки тихіші: #', 'Кроки гучніші: #'], fall: ['Падіння м\'якше: #', 'Падіння болючіше: #'],
  thirst: ['Пити хочеться рідше: #', 'Пити хочеться частіше: #'], hunger: ['Їсти хочеться рідше: #', 'Їсти хочеться частіше: #'], hurt: ['Удари слабші: #', 'Удари болючіші: #'], speed: ['Рухаєшся швидше: #', 'Рухаєшся повільніше: #'],
  seen: ['Тебе видно гірше: #', 'Тебе видно краще: #'], jump: ['Стрибок вищий: #', 'Стрибок нижчий: #'], ward: ['Зсуви шкодять слабше: #', 'Зсуви шкодять дужче: #'],
  heal: ['Загоює рани', 'Потроху забирає здоров\'я'], blood: ['Відновлює кров', 'Потроху забирає кров'], sink: ['Вбирає радіацію', ''], cold: ['Весь час гріє', 'Весь час студить'],
};
const MORE = new Set(['wind', 'speed', 'jump']); // де більше означає краще
/** Опис знахідки: [[текст, добре чи ні]]. */
export const traits = (id, of = RELICS[id].gift) => Object.entries(of).map(([k, v]) => {
  const add = ['heal', 'blood', 'sink', 'cold'].includes(k), good = add ? (k === 'cold' ? v < 0 : v > 0) : MORE.has(k) ? v > 1 : v < 1, p = Math.round((v - 1) * 100);
  return [WORDS[k][good ? 0 : 1].replace('#', `${p > 0 ? '+' : '−'}${Math.abs(p)}%`), good];
}).sort((a, b) => b[1] - a[1]);
// Шукачі: hear метрів, reveal: зблизька виводить на світло, rare: чи бере рідкісні, screen: чи малює, rifts: чи показує самі зсуви
export const SEEKERS = {
  tuner: { hear: 38, reveal: 2.4, rare: false }, beeper: { hear: 30, reveal: 2, rare: false }, seeker: { hear: 45, reveal: 2.4, rare: true, screen: true }, oracle: { hear: 60, reveal: 3, rare: true, screen: true, rifts: true },
};
/** Чим шкодить гола знахідка: рядок для опису. */
export const harm = (id) => (RELICS[id].raw ? 'сильно фонить' : traits(id, RELICS[id].curse).map(([t]) => t[0].toLowerCase() + t.slice(1)).join(', '));
