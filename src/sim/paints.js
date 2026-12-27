import { ITEMS } from './items.js';
import { allItems } from './inventory.js';

/*
 * Фарба й аерографія для авто класу «Топ». Вигляд авто: v.paint { c: фарба, art: малюнок }; доки його не фарбували, вигляд рахує STOCK із v.color.
 * PAINTS: c колір, fin оздоблення (gloss лак, matte мат, metal металік, candy глибокий лак, flip хамелеон із другим кольором to). ARTS: малюнки, малює їх src/client/livery.js.
 * Фарбують річчю airbrush (аерограф): у руки, ЛКМ біля авто, вибір у вікні, далі дія paint.
 */
export const PAINTS = {
  black: { name: 'Чорний лак', c: '#08090b', fin: 'gloss' }, graphite: { name: 'Графіт мат', c: '#2b2e32', fin: 'matte' }, pearl: { name: 'Білі перли', c: '#e4e8ea', fin: 'metal' }, silver: { name: 'Рідке срібло', c: '#9da4aa', fin: 'metal' },
  sand: { name: 'Пустеля мат', c: '#a88f62', fin: 'matte' }, olive: { name: 'Олива мат', c: '#474e30', fin: 'matte' }, cherry: { name: 'Стигла вишня', c: '#6d0710', fin: 'candy' }, orange: { name: 'Жар', c: '#c8470f', fin: 'candy' },
  blue: { name: 'Глибина', c: '#0b2f86', fin: 'candy' }, lime: { name: 'Отрута', c: '#6d9e12', fin: 'candy' }, teal: { name: 'Морська хвиля', c: '#0b5a5c', fin: 'metal' }, violet: { name: 'Хамелеон ніч', c: '#2a1160', to: '#0a8f8a', fin: 'flip' }, copper: { name: 'Хамелеон жар-птиця', c: '#7a1d10', to: '#c79a1c', fin: 'flip' }, emerald: { name: 'Хамелеон скарабей', c: '#06402c', to: '#5a2fb0', fin: 'flip' },
};
export const ARTS = {
  none: { name: 'Без малюнка' }, falcon: { name: 'Крила сапсана' }, fire: { name: 'Справжній вогонь' }, wolf: { name: 'Вовча ніч' }, skull: { name: 'Череп у диму' }, storm: { name: 'Заграва' }, dragon: { name: 'Луска дракона' }, claws: { name: 'Слід пазурів' }, petryk: { name: 'Петриківка' }, neon: { name: 'Неон' }, space: { name: 'Туманність' }, race: { name: 'Гоночні смуги' },
};
/** Що вийшло з майстерні: одне з цього за номером v.color. */
const STOCK = {
  raptor2: [['graphite', 'falcon'], ['black', 'fire'], ['blue', 'wolf'], ['violet', 'space'], ['black', 'skull'], ['graphite', 'storm'], ['cherry', 'claws'], ['black', 'petryk']],
  raptor3: [['black', 'fire'], ['pearl', 'race'], ['emerald', 'dragon'], ['graphite', 'neon'], ['silver', 'claws'], ['copper', 'falcon'], ['black', 'storm'], ['blue', 'skull']],
};
export const paintable = (type) => type in STOCK;
/** Теперішній вигляд авто { c, art } або null: звичайне авто. */
export function lookOf(v) { if (!paintable(v.type) || v.raw) return null; if (v.paint) return v.paint; const [c, art] = STOCK[v.type][Math.floor((v.color ?? 0) * 997) % STOCK[v.type].length]; return { c, art }; }

const kit = (p) => [...allItems(p)].find((i) => i.item === 'airbrush');
const near = (world, p, uid = null) => world.nearbyCars(p).filter((v) => paintable(v.type) && (uid === null || v.uid === uid));
/** Чому зараз не пофарбувати, або null. */
export function paintTrouble(world, p, v) {
  if (!kit(p)) return 'Потрібен аерограф: його продає механік, трапляється в гаражах'; if (!v || !near(world, p, v.uid).length) return 'Підійди до «Сапсана» або «Яструба»: лише в них рівні панелі під аерографію';
  if (v.raw) return 'Спершу збери й вирихтуй кузов'; return Math.abs(v.speed) > 0.3 || v.driver !== null ? 'Авто має стояти порожнє' : null;
}
/** Аерограф у руках і ЛКМ: вікно вибору. */
export function openPaint(world, p) { const v = near(world, p)[0], bad = paintTrouble(world, p, v); if (bad) return world.say(p, bad); world.emit({ type: 'paintbox', player: p.id, uid: v.uid }); }
export function startPaint(world, p, a) {
  if (p.action || p.vehicle !== null || !Object.hasOwn(PAINTS, a.c) || !Object.hasOwn(ARTS, a.art)) return; const v = near(world, p, a.uid)[0], bad = paintTrouble(world, p, v); if (bad) return world.say(p, bad); const L = lookOf(v); if (L.c === a.c && L.art === a.art) return world.say(p, 'Воно вже таке');
  world.hold(p, null); p.action = { type: 'paint', car: v.uid, c: a.c, art: a.art, t: 0, dur: a.art === 'none' ? 5 : 8, label: `Фарбую: ${ARTS[a.art].name.toLowerCase()}` }; world.emit({ type: 'use', player: p.id, kind: 'spray' });
}
export function finishPaint(world, p, a) {
  const v = near(world, p, a.car)[0], it = kit(p); if (!v || !it || paintTrouble(world, p, v)) return; v.paint = { c: a.c, art: a.art }; for (const q of Object.values(v.att)) if (q) delete q.dye;
  it.left = (it.left ?? ITEMS.airbrush.uses) - 1; if (it.left <= 0) { world.detach(p, world.locate(p, it.uid)); world.say(p, 'Готово. Фарба в аерографі скінчилася'); } else world.say(p, `Готово. Фарби ще на ${it.left} ${it.left === 1 ? 'раз' : 'рази'}`); world.tidy(p);
}
