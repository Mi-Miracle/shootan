import { CAMP } from './config.js';
import { ITEMS } from './items.js';

/*
 * Що виходить у казані з того, що туди поклали. Перше, що підійшло, і є стравою. has: чи є там таке, all: чи там лише таке.
 * rich: множник ситості; water, warms, pep, med: що дає порція на додачу.
 */
const set = (...l) => { const S = new Set(l); return (i) => S.has(i); };
const fruit = set('apple', 'pear', 'cherry', 'plum', 'raspberry', 'blackberry', 'strawberry', 'driedfruit', 'rosehip', 'sugar'), tea = set('fireweed', 'mint', 'chamomile', 'tealeaf', 'rosehip', 'sugar'), herbs = set('fireweed', 'mint', 'chamomile', 'tealeaf'), mush = set('porcini', 'chanterelle', 'birchbolete', 'drymush', 'friedmush', 'glowcap'), bad = set('flyagaric', 'deathcap');
const roots = set('potato', 'carrot', 'beet', 'onion', 'cabbage', 'tomato', 'cucumber', 'pumpkin', 'corn', 'bakedpotato', 'bakedcorn'), meat = (i) => ['meat', 'offal', 'jerky', 'pemmican', 'stew'].includes(i) || ITEMS[i].cooked === 'meat' || ITEMS[i].cooked === 'offal', fish = (i) => !!ITEMS[i].fish || ['fillet', 'friedfish', 'friedfillet', 'dryfish'].includes(i);
export const DISHES = [
  { name: 'Кава', test: (q) => q.has('coffee') && q.all((i) => i === 'coffee' || i === 'sugar'), water: 20, warms: 25, pep: 40, med: { pep: 200 }, time: 14 },
  { name: 'Трав\'яний чай', test: (q) => q.some(herbs) && q.all(tea), water: 24, warms: 30, pep: 15, med: { vitamins: 60 }, time: 14 },
  { name: 'Узвар', test: (q) => (q.has('driedfruit') || q.has('rosehip')) && q.all(fruit), water: 24, warms: 20, pep: 20, med: { vitamins: 120 }, time: 22 },
  { name: 'Компот', test: (q) => q.all(fruit), water: 26, warms: 10, pep: 20, time: 22 },
  { name: 'Борщ', test: (q) => q.has('beet') && (q.has('cabbage') || q.has('potato')) && q.some((i) => meat(i) || i === 'onion' || i === 'carrot' || i === 'tomato'), rich: 1.9, water: 16, warms: 28, pep: 25, med: { vitamins: 120 } },
  { name: 'Каша з м\'ясом', test: (q) => q.has('buckwheat') && q.some(meat), rich: 1.6, water: 6, warms: 22, pep: 15 }, { name: 'Гречана каша', test: (q) => q.has('buckwheat'), rich: 1.4, water: 6, warms: 20 },
  { name: 'Рибна юшка', test: (q) => q.some(fish), rich: 1.5, water: 16, warms: 24 }, { name: 'Грибна юшка', test: (q) => q.some(mush) && !q.some(meat), rich: 1.6, water: 16, warms: 24 }, { name: 'Печеня', test: (q) => q.some(meat) && q.some(roots), rich: 1.55, water: 10, warms: 26 }, { name: 'М\'ясна юшка', test: (q) => q.some(meat), rich: 1.25, water: 10, warms: 20 }, { name: 'Овочева юшка', test: (q) => q.some(roots), rich: 1.6, water: 16, warms: 22 },
];
/** Скільки ситості дає ще не зварене: крупа й трави самі не їстівні. */
const worthOf = (i) => (i === 'buckwheat' ? 26 : i === 'flour' ? 16 : (ITEMS[ITEMS[i].cooked] ?? ITEMS[i]).food ?? 0);
export function dishOf(list) { const kinds = [...new Set(list.map((i) => i.item))], q = { has: (k) => kinds.includes(k), some: (f) => kinds.some(f), all: (f) => kinds.every(f) }; return DISHES.find((D) => D.test(q)) ?? { name: 'Юшка', rich: CAMP.rich, water: 10, warms: 15 }; }
/** Страва з усього, що в посуді: { name, left, food, water, warms, pep, med, toxic }. На порцію води щонайбільше чотири порції їжі. */
export function boilDown(list) {
  const D = dishOf(list), n = list.reduce((s, i) => s + i.count, 0), food = list.reduce((s, i) => s + worthOf(i.item) * i.count, 0), drink = !D.rich, left = drink ? Math.max(1, Math.min(4, Math.ceil(n / 2))) : Math.max(1, Math.min(6, Math.ceil(food * D.rich / 42)));
  const s = { name: D.name, left, food: Math.round(food * (D.rich ?? 0.6) / left), water: D.water, warms: D.warms, pep: D.pep ?? 0 }; if (D.med) s.med = D.med; const T = Math.max(0, ...list.map((i) => (bad(i.item) ? ITEMS[i.item].toxic : 0))); if (T) s.toxic = Math.round(T * 0.8); return s;
}
export const boilTime = (list) => dishOf(list).time ?? CAMP.soup;
/** Порція з казана. */
export const wordFor = (s) => s.name ?? 'Юшка';
