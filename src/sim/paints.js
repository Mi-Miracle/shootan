import { ITEMS } from './items.js';
import { allItems } from './inventory.js';

/*
 * Фарба для всіх авто й аерографія для класу «Топ». Вигляд авто: v.paint { c: фарба, art: малюнок }; доки його не фарбували, топове бере вигляд зі STOCK за v.color, а звичайне заводський колір (carColor у carspecs.js).
 * PAINTS: c колір, fin оздоблення (plain звичайна емаль для звичайних авто; gloss лак, matte мат, metal металік, candy глибокий лак, flip хамелеон із другим кольором to). ARTS: малюнки, малює їх src/client/livery.js.
 * Фарбують річчю airbrush (аерограф): у руки, ЛКМ біля авто, вибір у вікні, далі дія paint.
 */
export const PAINTS = {
  black: { name: 'Чорний лак', c: '#08090b', fin: 'gloss' }, graphite: { name: 'Графіт мат', c: '#2b2e32', fin: 'matte' }, pearl: { name: 'Білі перли', c: '#e4e8ea', fin: 'metal' }, silver: { name: 'Рідке срібло', c: '#9da4aa', fin: 'metal' },
  sand: { name: 'Пустеля мат', c: '#a88f62', fin: 'matte' }, amber: { name: 'Сигнальна жовта', c: '#c8920f', fin: 'matte' }, olive: { name: 'Олива мат', c: '#474e30', fin: 'matte' }, cherry: { name: 'Стигла вишня', c: '#6d0710', fin: 'candy' }, orange: { name: 'Жар', c: '#c8470f', fin: 'candy' },
  blue: { name: 'Глибина', c: '#0b2f86', fin: 'candy' }, lime: { name: 'Отрута', c: '#6d9e12', fin: 'candy' }, teal: { name: 'Морська хвиля', c: '#0b5a5c', fin: 'metal' }, violet: { name: 'Хамелеон ніч', c: '#2a1160', to: '#0a8f8a', fin: 'flip' }, copper: { name: 'Хамелеон жар-птиця', c: '#7a1d10', to: '#c79a1c', fin: 'flip' }, emerald: { name: 'Хамелеон скарабей', c: '#06402c', to: '#5a2fb0', fin: 'flip' },
  white: { name: 'Біла', c: '#d8d8d2', fin: 'plain' }, cream: { name: 'Кремова', c: '#c9bd96', fin: 'plain' }, yellow: { name: 'Жовта', c: '#c4931c', fin: 'plain' }, carrot: { name: 'Морквяна', c: '#b9531c', fin: 'plain' }, red: { name: 'Червона', c: '#9c1f19', fin: 'plain' },
  wine: { name: 'Бордова', c: '#541820', fin: 'plain' }, brown: { name: 'Шоколадна', c: '#4f3423', fin: 'plain' }, khaki: { name: 'Хакі', c: '#5b5d3c', fin: 'plain' }, green: { name: 'Зелена', c: '#27552f', fin: 'plain' }, mint: { name: 'М\'ятна', c: '#7aa38f', fin: 'plain' },
  sky: { name: 'Блакитна', c: '#6b95b5', fin: 'plain' }, navy: { name: 'Синя', c: '#1c3763', fin: 'plain' }, grey: { name: 'Сіра', c: '#6c7175', fin: 'plain' }, coal: { name: 'Чорна', c: '#17181a', fin: 'plain' },
};
export const ARTS = {
  none: { name: 'Без малюнка' }, falcon: { name: 'Крила сапсана' }, fire: { name: 'Справжній вогонь' }, wolf: { name: 'Вовча ніч' }, skull: { name: 'Череп у диму' }, storm: { name: 'Заграва' }, dragon: { name: 'Луска дракона' }, claws: { name: 'Слід пазурів' }, petryk: { name: 'Петриківка' }, neon: { name: 'Неон' }, space: { name: 'Туманність' }, race: { name: 'Гоночні смуги' }, rally: { name: 'Ралі з номером' }, raid: { name: 'Пустельний марафон' }, milky: { name: 'Чумацький шлях' }, police: { name: 'Поліція' }, forest: { name: 'Лісовий камуфляж' }, desert: { name: 'Пустельний камуфляж' }, science: { name: 'Наукова експедиція' },
};
/** Що вийшло з майстерні: одне з цього за номером v.color. */
const STOCK = {
  raptor2: [['graphite', 'falcon'], ['black', 'fire'], ['blue', 'wolf'], ['violet', 'space'], ['black', 'skull'], ['graphite', 'storm'], ['cherry', 'claws'], ['black', 'petryk']],
  raptor3: [['black', 'fire'], ['pearl', 'race'], ['emerald', 'dragon'], ['graphite', 'neon'], ['silver', 'claws'], ['copper', 'falcon'], ['black', 'storm'], ['blue', 'skull']],
  rhino: [['olive', 'none'], ['olive', 'forest'], ['sand', 'desert']],
  nomad: [['sand', 'none'], ['graphite', 'none'], ['pearl', 'none'], ['teal', 'none'], ['orange', 'none'], ['olive', 'none']],
  dune: [['sand', 'raid'], ['pearl', 'raid'], ['blue', 'raid'], ['graphite', 'raid'], ['orange', 'raid']],
  hybrid: [['pearl', 'police']],
  chumak: [['blue', 'milky'], ['graphite', 'milky'], ['cherry', 'milky'], ['pearl', 'rally'], ['orange', 'rally']],
  apc: [['olive', 'forest'], ['olive', 'none'], ['sand', 'desert']],
  apclab: [['pearl', 'science'], ['amber', 'science']],
  truck: [['orange', 'rally'], ['blue', 'rally'], ['pearl', 'rally'], ['graphite', 'storm'], ['cherry', 'fire'], ['olive', 'claws']],
};
/** Чи кладуть на це авто аерографію. Решту фарбують звичайною емаллю в один колір. */
export const airbrushed = (type) => type in STOCK;
/** Чи пасує ця фарба й малюнок цьому авто. */
export const suitsCar = (type, c, art) => Object.hasOwn(PAINTS, c) && Object.hasOwn(ARTS, art) && (airbrushed(type) ? PAINTS[c].fin !== 'plain' : PAINTS[c].fin === 'plain' && art === 'none');
/** Поліцейське авто: на даху блимавки, водій вмикає їх у меню авто (v.beacon, cabin.js). */
export const patrol = (v) => lookOf(v)?.art === 'police';
/** Теперішній вигляд авто { c, art } або null: звичайне авто в заводському кольорі. */
export function lookOf(v) { if (v.raw) return null; if (v.paint) return v.paint; if (!airbrushed(v.type)) return null; const [c, art] = STOCK[v.type][Math.floor((v.color ?? 0) * 997) % STOCK[v.type].length]; return { c, art }; }

const kit = (p) => [...allItems(p)].find((i) => i.item === 'airbrush');
const near = (world, p, uid = null) => world.nearbyCars(p).filter((v) => (uid === null || v.uid === uid));
/** Чому зараз не пофарбувати, або null. */
export function paintTrouble(world, p, v) {
  if (!kit(p)) return 'Потрібен аерограф: його продає механік, трапляється в гаражах'; if (!v || !near(world, p, v.uid).length) return 'Підійди до авто, яке хочеш пофарбувати';
  if (v.raw) return 'Спершу збери й вирихтуй кузов'; return Math.abs(v.speed) > 0.3 || v.driver !== null ? 'Авто має стояти порожнє' : null;
}
/** Аерограф у руках і ЛКМ: вікно вибору. */
export function openPaint(world, p) { const v = near(world, p)[0], bad = paintTrouble(world, p, v); if (bad) return world.say(p, bad); world.emit({ type: 'paintbox', player: p.id, uid: v.uid }); }
export function startPaint(world, p, a) {
  if (p.action || p.vehicle !== null || !Object.hasOwn(PAINTS, a.c) || !Object.hasOwn(ARTS, a.art)) return; const v = near(world, p, a.uid)[0], bad = paintTrouble(world, p, v); if (bad) return world.say(p, bad); if (!suitsCar(v.type, a.c, a.art)) return; const L = lookOf(v); if (L?.c === a.c && L.art === a.art) return world.say(p, 'Воно вже таке');
  world.hold(p, null); p.action = { type: 'paint', car: v.uid, c: a.c, art: a.art, t: 0, dur: a.art === 'none' ? 5 : 8, label: `Фарбую: ${(a.art === 'none' ? PAINTS[a.c] : ARTS[a.art]).name.toLowerCase()}` }; world.emit({ type: 'use', player: p.id, kind: 'spray' });
}
export function finishPaint(world, p, a) {
  const v = near(world, p, a.car)[0], it = kit(p); if (!v || !it || paintTrouble(world, p, v)) return; v.paint = { c: a.c, art: a.art }; for (const q of Object.values(v.att)) if (q) delete q.dye;
  it.left = (it.left ?? ITEMS.airbrush.uses) - 1; if (it.left <= 0) { world.detach(p, world.locate(p, it.uid)); world.say(p, 'Готово. Фарба в аерографі скінчилася'); } else world.say(p, `Готово. Фарби ще на ${it.left} ${it.left === 1 ? 'раз' : 'рази'}`); world.tidy(p);
}
