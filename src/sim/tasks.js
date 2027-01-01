import { MATES, TASKS } from './config.js';
import { dayRng, havensOf } from './haven.js';
import { allItems, countItem, takeItem } from './inventory.js';
import { ITEMS } from './items.js';
import { deed } from './journal.js';
import { partners } from './mates.js';
import { BOSSES, SIDES, SQUADS, addRep, folkBy } from './people.js';
import { buildingAt } from './senses.js';
import { payOut, price, vendorNear } from './trade.js';
import { campOf, dispatch } from './war.js';

/*
 * Завдання. Щодня кожен, хто має роботу (WORK), пропонує кілька нових, вони залежать від зерна й дня. Історії (STORY) ідуть крок за кроком і не залежать від дня.
 * Види: bring (принести n речей item), hunt (n разів зробити справу key з журналу), clear (вибити загін squad), visit (дійти до місця), fetch (забрати пакунок у місці й принести).
 * Взяті лежать у p.tasks: { id, by, who, kind, title, text, n, got, pay, due, … at: { x, z, r, name } }. p.story: на якому кроці чия історія, p.done: що вже зроблено сьогодні.
 */
const at = (x, z, r, name) => ({ x, z, r, name });
/** Куди посилають недосвідченого: усе в межах кількох кілометрів від селища. */
const NEAR = [at(900, 9300, 130, 'Автобаза'), at(-1040, 11610, 40, 'дорога перед КПП'), at(-700, 11050, 170, 'Черевач'), at(1500, 7700, 260, 'Залісся'), at(3000, 7350, 70, 'Стара ферма'), at(1900, 5200, 130, 'Брухтовище'), at(-3350, 5650, 70, 'Лісництво'), at(-5200, 9000, 40, 'хатина на заході'), at(3600, 11200, 40, 'хатина на сході')];
/** Денна робота: [вид, що, скільки, назва, текст, надбавка]. */
const WORK = {
  general: { say: ['Є кілька справ. Не золоті гори, але чесно', 'Хочеш заробити? Дивись сам'], jobs: [
    ['bring', 'cloth', [6, 10], 'Ганчір\'я', 'Тканина завжди потрібна: латати, перев\'язувати, чистити'], ['bring', 'cells', [3, 5], 'Батарейки', 'Без світла в підвалі сумно'], ['bring', 'rope', [2, 3], 'Мотузка', 'Навантаження вʼяжемо, а мотузка скінчилася'], ['bring', 'camera', [1, 1], 'Фотоапарат', 'Один збирач дає за робочий фотоапарат добрі гроші'],
    ['fetch', null, [1, 1], 'Загублений пакунок', 'Мій носій не дійшов. Пакунок лишився там, де він ночував. Не розгортай'], ['fetch', null, [1, 1], 'Чужа посилка', 'Є люди, які платять за мовчанку. Забери пакунок і принеси сюди'], ['clear', null, [1, 1], 'Борг бандитам', 'Вони обібрали мій караван. Хай більше не буде кому'], ['visit', null, [1, 1], 'Глянути й розказати', 'Сходи, роззирнися й вертайся. Хочу знати, чи туди можна возити товар']] },
  medic: { say: ['Ліків мало, хворих багато. Допоможеш?', 'Добре, що зайшов. Є прохання'], jobs: [
    ['bring', 'chamomile', [6, 9], 'Ромашка', 'Росте на галявинах. Для відвару потрібен цілий оберемок'], ['bring', 'rosehip', [6, 9], 'Шипшина', 'Кущі вздовж лісу. Вітаміни для Тиші'], ['bring', 'spirit', [1, 2], 'Спирт', 'Чистий, не для Мельника'], ['bring', 'bandage', [5, 8], 'Бинти', 'Після вчорашнього нічого не лишилось'], ['bring', 'suture', [1, 2], 'Шовний матеріал', 'Шити вже нічим'], ['fetch', null, [1, 1], 'Аптечка з машини', 'Наша швидка заглухла по дорозі. Ліки досі там']] },
  arms: { say: ['Зброю люблять чисту, а завдання виконані', 'Є робота для того, хто вміє цілитись'], jobs: [
    ['hunt', 'zombie', [8, 14], 'Почистити околиці', 'Мерці підходять надто близько. Прибери, скільки зможеш'], ['clear', null, [1, 1], 'Бандитське гніздо', 'Стріляють по наших. Поясни їм, що так не можна'], ['hunt', 'bandit', [3, 5], 'Полювання на бандитів', 'Плачу за кожного, хто більше не ходитиме з обрізом'], ['bring', 'powder', [3, 5], 'Порох', 'Споряджаю набої сам, пороху бракує'], ['bring', 'scrap', [5, 8], 'Залізо', 'Будь-яке. Піде на пружини й мушки'], ['bring', 'ammo762', [15, 25], 'Гвинтівкові набої', 'Для вартових на дальніх постах']] },
  mech: { say: ['Руки є, а запчастин нема', 'Тягни залізяки, розрахуємось'], jobs: [
    ['bring', 'wire', [4, 6], 'Дріт', 'Проводка в усіх авто гнила'], ['bring', 'plug', [2, 3], 'Свічки', 'Дві машини стоять через дрібницю'], ['bring', 'motor', [1, 2], 'Електромотори', 'З вентиляторів, дрилів, чого завгодно'], ['bring', 'rubber', [3, 5], 'Гума', 'На прокладки'], ['bring', 'battery', [1, 1], 'Акумулятор', 'Живий. Мертвих у мене самого купа'], ['fetch', null, [1, 1], 'Ящик з інструментом', 'Лишив, коли тікав від зграї. Принеси, буде знижка на добре слово']] },
  bar: { say: ['Гості їсти просять, а комора порожня', 'Сідай. Маю справу'], jobs: [
    ['bring', 'meat', [3, 5], 'Свіжина', 'Смажене м\'ясо, яке завгодно, аби не з мерця'], ['bring', 'fish', [2, 3], 'Риба', 'До пива'], ['bring', 'potato', [6, 10], 'Картопля', 'На деруни'], ['bring', 'porcini', [4, 6], 'Білі гриби', 'Юшка без них не юшка'], ['hunt', 'hunt', [2, 4], 'Мисливець', 'Вовки й кабани лізуть до самих хат'], ['bring', 'honey', [1, 1], 'Мед', 'Для Діда Гната, у нього кашель']] },
  sci: { say: ['Наука не стоїть, вона лежить без зразків', 'О, ви вчасно. Потрібні руки й ноги'], jobs: [
    ['hunt', 'mutant', [1, 2], 'Зразок поведінки', 'Уполюйте мутанта. Мене цікавить, чи впаде'], ['hunt', 'beast', [1, 2], 'Хвора фауна', 'Мутовані звірі біля гарячих плям. Чим менше їх, тим краще'], ['bring', 'circuit', [2, 4], 'Плати', 'Прилади самі себе не полагодять'], ['bring', 'lens', [1, 2], 'Лінзи', 'Мій мікроскоп осліп'], ['visit', null, [1, 1], 'Заміри на місці', 'Дійдіть туди з приладом, постійте хвилину й повертайтеся'], ['bring', 'filter', [2, 3], 'Фільтри', 'Наші скінчились, а працювати треба']] },
  elder: { say: ['Сідай, чаю наллю. Є розмова', 'Живий? То й добре. Дивись, що треба зробити'], jobs: [
    ['bring', 'wood', [5, 8], 'Дрова', 'Ночі холодні, а в хатах люди'], ['bring', 'water', [3, 5], 'Чиста вода', 'Криниця підводить'], ['hunt', 'zombie', [6, 10], 'Тиха околиця', 'Щоб хлопці могли до лісу ходити'], ['visit', null, [1, 1], 'Подивитись дорогу', 'Пройди туди й назад. Розкажеш, чи дорога чиста']] },
  loner: { say: ['Є одна думка на двох'], jobs: [] },
  boss: { say: ['Говори коротко', 'Дивимося, чого ти вартий'], jobs: [
    ['hunt', 'bandit', [4, 7], 'Менше бандитів', 'Вони заважають усім. Плачу за кожного'], ['clear', null, [1, 1], 'Штурм', 'Там засіли бандити. Щоб більше не сиділи'], ['hunt', 'zombie', [12, 20], 'Чистий периметр', 'Довкола бази надто багато ходячих'], ['bring', 'ammo545', [40, 60], 'Набої', 'Стріляємо багато, підвозять мало'], ['bring', 'medkit', [1, 2], 'Аптечки', 'Поранених вистачає']] },
};
/** Історії: крок відкривається, коли зроблено попередній. gift: речі на додачу, rep: ставлення угруповання. */
export const STORY = {
  hnat: [
    { kind: 'bring', item: 'wood', n: 4, title: 'Перша ніч', text: 'Новенький? Правило просте: гріється той, хто носить дрова. Принеси чотири поліна, а я подивлюся, що ти за людина', pay: 70, gift: [['matches', 20], ['bread', 1]] },
    { kind: 'visit', at: at(900, 9300, 190, 'Автобаза'), title: 'Очі й вуха', text: 'На автобазі за два кілометри на північний схід хтось палить вогонь. Підійди так, щоб бачити, і повертайся. Стріляти не треба', pay: 160, gift: [['compass', 1], ['bandage', 3]] },
    { kind: 'clear', squad: 'atp', title: 'Автобаза', text: 'Бандити. Вони доять кожного новачка, що йде дорогою. Без них тут буде легше дихати. Візьми когось або бери головою', pay: 520, gift: [['shotgun', 1], ['ammo12', 12], ['passsci', 1]] },
    { kind: 'fetch', at: at(-1080, 11720, 60, 'КПП «Дитятки»'), title: 'Зниклий провідник', text: 'Мій друг водив людей через блокпост на півдні й не повернувся. Знайди хоч його речі. Я маю знати. Перепустку ти вже маєш, тримай її при собі: без неї там стріляють', pay: 420, gift: [['medkit', 1], ['dosimeter', 1]] },
    { kind: 'visit', at: at(-4600, -300, 180, 'НДІ «Агросвіт»'), title: 'Дорога на північ', text: 'У паперах мого друга мапа до «Агросвіту». Там тепер «Сторожа». Дійди до них, і вважай, що ти вже не новачок. Пішки далеко, шукай колеса', pay: 1100, gift: [['platevest', 1]], rep: ['order', 10] },
  ],
  pavuk: [
    { kind: 'fetch', at: at(1500, 7700, 280, 'Залісся'), title: 'Товар із Залісся', text: 'Перевіримо, чи не втечеш. У Заліссі лежить мій пакунок. Принеси цілим, і далі говоритимемо інакше', pay: 260, gift: [['backpack', 1]] },
    { kind: 'bring', kindOf: 'find', n: 1, title: 'Перший артефакт', text: 'Зона родить дивні речі. Стань біля мерехтіння й чекай: щохвилини воно вщухає, і тоді земля віддає сховане. Хапай і неси мені. Платять за таке добре', pay: 1900, gift: [['cricket', 1]] },
    { kind: 'clear', squad: 'junk', title: 'Конкуренти', text: 'На брухтовищі сидить ватага, що перехоплює мій товар. Зроби так, щоб дорога була моя', pay: 1500, gift: [['aksu', 1], ['ammo545', 60]] },
  ],
  kremin: [
    { kind: 'clear', squad: 'darkv', title: 'Тінистий яр', text: 'Бандити тримають яр на північному сході. Для «Сторожі» це справа честі, для тебе перевірка', pay: 2200, gift: [['ak', 1], ['magak', 2]], rep: ['order', 25] },
    { kind: 'visit', at: at(-5920, 2330, 260, 'РЛС «Дуга»'), title: 'Під антенами', text: 'Біля «Дуги» зникають патрулі. Підійди, подивись і повернись живим, більшого не прошу', pay: 1600, gift: [['nvg1', 1]], rep: ['order', 15] },
  ],
  vykhor: [
    { kind: 'bring', item: 'stew', n: 6, title: 'Хлопці голодні', text: 'Вольниця без вечері довго не протримається. Шість банок тушонки, і ти наш гість', pay: 350, gift: [['akm', 1], ['ammo39', 30]], rep: ['free', 25] },
    { kind: 'fetch', at: at(-1800, 4400, 40, 'хатина на Уші'), title: 'Листи', text: 'Один із наших жив у хатині на південь звідси. Його папери не мають дістатися «Сторожі»', pay: 1300, gift: [['scope', 1]], rep: ['free', 15] },
  ],
};
/** Чи є в цієї людини робота. */
export const givesWork = (f) => !!WORK[f.kind]?.jobs.length || !!STORY[f.id];
export const greeting = (world, f) => { const l = WORK[f.kind]?.say ?? ['Чого тобі?'], r = dayRng(world, f.id, 21); return r.pick(l); };

const round = (v) => Math.max(20, Math.round(v / 10) * 10);
const far = (f, a) => Math.hypot(f.x - a.x, f.z - a.z);
/** Що дають за завдання: ціна речей із надбавкою, плата за дорогу або за небезпеку. */
function pay(f, t) {
  if (t.kind === 'bring') return round(price(t.item) * t.n * 1.5 + 40); if (t.kind === 'hunt') return round({ zombie: 22, bandit: 95, hunt: 60, mutant: 420, beast: 300 }[t.key] * t.n + 30);
  const d = far(f, t.at); return round(t.kind === 'clear' ? t.n * 130 + d * 0.05 : t.kind === 'fetch' ? 110 + d * 0.07 : 60 + d * 0.055);
}
/** Завдання цієї людини на сьогодні: крок історії й кілька щоденних. Уже взяті й зроблені не показує. */
export function offers(world, p, f) {
  const out = [], day = Math.floor(world.time / 24), had = (id) => p.tasks?.some((t) => t.id === id) || p.done?.[id] !== undefined, S = STORY[f.id]?.[p.story?.[f.id] ?? 0], base = (t) => ({ by: f.id, who: f.name, got: 0, n: 1, ...t });
  if (S) { const id = `${f.id}:${p.story?.[f.id] ?? 0}`, q = S.squad && SQUADS.find((s) => s.key === S.squad); if (!had(id)) out.push(base({ ...S, id, story: true, ...(q && { n: q.n, at: at(q.x, q.z, 60, q.name) }) })); }
  const J = WORK[f.kind]?.jobs ?? [], r = dayRng(world, f.id, 7), l = [...J]; for (let i = 0; i < TASKS.daily && l.length; i++) {
    const [kind, what, [a, b], title, text] = l.splice(r.int(0, l.length - 1), 1)[0], id = `${f.id}@${day}.${i}`, t = base({ id, kind, title, text, n: r.int(a, b) });
    if (kind === 'bring') t.item = what; else if (kind === 'hunt') t.key = what; else if (kind === 'clear') { const c = SQUADS.map((s) => campOf(world, s.key)).filter((s) => s.side === 'bandit').sort((x, y) => far(f, x) - far(f, y)).slice(0, 3); if (!c.length) continue; const s = r.pick(c); if (world.life?.fallen.get(s.key)?.length || p.tasks?.some((q) => q.squad === s.key)) continue; Object.assign(t, { squad: s.key, n: s.n, at: at(s.x, s.z, 60, s.name) }); }
    else { const c = [...(BOSSES.some((q) => q.id === f.id) ? world.map.places.filter((q) => q.name && q.r < 400).map((q) => at(q.x, q.z, q.r, q.name)) : NEAR)].filter((q) => far(f, q) > 300).sort((x, y) => far(f, x) - far(f, y)).slice(0, 7); t.at = r.pick(c); }
    t.pay = pay(f, t); if (!had(id)) out.push(t);
  }
  if (f.kind === 'boss' && p.union?.side === f.side) { // свої посилають брати чужий табір, а загін іде разом
    const foe = SQUADS.map((s) => campOf(world, s.key)).filter((s) => s.side !== f.side && !SQUADS.find((q) => q.key === s.key).boss && (!s.side || SIDES[f.side].foes.includes(s.side))).sort((x, y) => far(f, x) - far(f, y))[0], id = `${f.id}#${day}`;
    if (foe && !had(id)) { const t = base({ id, kind: 'raid', side: f.side, squad: foe.key, title: 'Наш табір', text: foe.side ? `${foe.name}: там сидять чужі. П'ятеро наших уже збираються, іди з ними й візьміть місце` : `${foe.name} стоїть порожнє. Прийди з нашими перший, поки не зайняли інші`, at: at(foe.x, foe.z, 60, foe.name) }); t.pay = round(foe.n * 170 + far(f, foe) * 0.06); out.unshift(t); }
  }
  return out;
}
/** Скільки вже зроблено. */
export function progress(p, t) {
  if (t.kind === 'bring') return Math.min(t.n, t.kindOf ? [...allItems(p)].filter((i) => ITEMS[i.item].kind === t.kindOf).length : countItem(p, t.item)); if (t.kind === 'hunt') return Math.min(t.n, Math.floor((p.deeds?.[t.key] ?? 0) - t.from));
  if (t.kind === 'fetch') return [...allItems(p)].some((i) => i.task === t.id) ? 1 : 0; return Math.min(t.n, t.got ?? 0);
}
export const ready = (p, t) => progress(p, t) >= t.n;
/** Коротко: що саме зробити. */
export const goalText = (t) => (t.kind === 'bring' ? `Принести: ${t.kindOf ? 'будь-який артефакт' : ITEMS[t.item].name.toLowerCase()}${t.n > 1 ? ` (${t.n})` : ''}` : t.kind === 'hunt' ? `${{ zombie: 'Убити зомбі', bandit: 'Убити бандитів', hunt: 'Вполювати звірів', mutant: 'Убити мутантів', beast: 'Убити мутованих звірів' }[t.key]}: ${t.n}` : t.kind === 'raid' ? `Узяти табір: ${t.at.name}` : t.kind === 'clear' ? `Вибити бандитів: ${t.at.name}` : t.kind === 'fetch' ? `Забрати пакунок: ${t.at.name}` : `Дійти: ${t.at.name}`);

/** Дія task: { do: take|drop|finish, with, id }. */
export function taskAct(world, p, a) {
  const say = (t, ok = false) => { world.say(p, t); world.emit({ type: 'tasked', player: p.id, ok, text: t }); }; p.tasks ??= []; p.story ??= {}; p.done ??= {};
  if (a.do === 'drop') { const i = p.tasks.findIndex((t) => t.id === a.id); if (i >= 0) { const [t] = p.tasks.splice(i, 1); if (!t.story) p.done[t.id] = world.time; say(`Відмовився: ${t.title}`); } return; }
  const f = vendorNear(world, p, a.with); if (!f) return say('Підійди ближче');
  if (a.do === 'take') {
    const t = offers(world, p, f).find((q) => q.id === a.id); if (!t) return say('Цієї роботи вже немає'); if (p.tasks.length >= TASKS.most) return say('Забагато справ одразу. Спершу закінчи якусь');
    if (t.kind === 'clear') t.got = campOf(world, t.squad).side !== 'bandit' ? t.n : Math.min(t.n, world.life?.fallen.get(t.squad)?.length ?? 0); if (t.kind === 'raid' && world.war) dispatch(world, t.side, t.squad, f); p.tasks.push({ ...t, from: p.deeds?.[t.key] ?? 0, due: t.story ? null : world.time + TASKS.hours }); return say(`Нове завдання: ${t.title}`, true);
  }
  if (a.do !== 'finish') return; const t = p.tasks.find((q) => q.id === a.id && q.by === f.id); if (!t) return; if (!ready(p, t)) return say('Ще не все зроблено');
  if (t.kind === 'bring') { if (t.kindOf) { const it = [...allItems(p)].filter((i) => ITEMS[i.item].kind === t.kindOf).sort((x, y) => price(x.item) - price(y.item))[0]; world.detach(p, world.locate(p, it.uid)); } else takeItem(p, t.item, t.n); }
  if (t.kind === 'fetch') { const it = [...allItems(p)].find((i) => i.task === t.id); world.detach(p, world.locate(p, it.uid)); }
  const l = partners(world, p, t); for (const q of [p, ...l]) reward(world, q, q.tasks.find((k) => k.id === t.id), f, l.length > 0, q === p ? null : p.name);
}
/** Розрахунок із кожним, хто робив справу. by: хто з гурту її здав. */
function reward(world, p, t, f, joint, by) {
  const say = (x) => { world.say(p, x); world.emit({ type: 'tasked', player: p.id, ok: true, text: x }); }, sum = joint && !t.story ? round(t.pay * MATES.cut) : t.pay; p.story ??= {}; p.done ??= {};
  p.tasks.splice(p.tasks.indexOf(t), 1); if (t.story) { if (t.id === `${t.by}:${p.story[t.by] ?? 0}`) p.story[t.by] = (p.story[t.by] ?? 0) + 1; p.done[t.id] = world.time; } else p.done[t.id] = world.time; world.tidy(p); let fits = payOut(world, p, sum);
  for (const [id, n] of t.gift ?? []) { const d = ITEMS[id], m = d.stack ?? 1; for (let k = n; k > 0; k -= m) { const it = world.make(id, Math.min(m, k), d.cap || d.mag ? { ammo: d.cap ?? d.mag } : {}); if (!world.stow(p, it, true, false)) { world.dropNear(p, it); fits = false; } } }
  p.trust = (p.trust ?? 0) + sum * 2; if (f.side && p.union?.side === f.side) p.union.done++; const side = t.rep ?? (f.side ? [f.side, 6] : null); if (side) addRep(p, ...side); deed(world, p, 'task'); world.tidy(p); world.emit({ type: 'goal', player: p.id }); say(`Готово: ${t.title}${by ? `, здає ${by}` : ''}. ${sum} купонів${t.gift ? ' і дещо на додачу' : ''}${fits ? '' : '. Не все влізло, решта на землі'}`);
}

/** Кладе пакунок там, де його шукати: у найближчій будівлі або просто неба біля цілі. */
function lay(world, t) {
  const m = world.map, seed = [...t.id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0, l = [...m.chunks.values()].flatMap((ch) => ch.spots).filter(([x, , z]) => Math.hypot(x - t.at.x, z - t.at.z) < t.at.r * 0.85 && buildingAt(world, x, z)); let x, y, z;
  if (l.length) [x, y, z] = l[seed % l.length]; else { for (let i = 0; i < 60; i++) { const a = seed % 63 / 10 + i * 0.9, d = 2 + i * 0.4; x = t.at.x + Math.cos(a) * d; z = t.at.z + Math.sin(a) * d; if (m.terrain.height(x, z) > 1.5 && !m.col.near(x, z, 0.6).length) break; } y = m.terrain.height(x, z); }
  const it = world.make('parcel'); it.task = t.id; world.placeLoot(it, x, y + 0.6, z); t.spot = { x, z }; t.put = it.uid;
}
/** Стежить за взятими завданнями: дійшов до місця, поклав пакунок, минув строк. */
export function stepTasks(world, p, dt) {
  if (!p.tasks?.length || (p.taskIn = (p.taskIn ?? 0) - dt) > 0) return; p.taskIn = 0.5;
  for (const t of [...p.tasks]) {
    if (t.due && world.time > t.due) { p.tasks.splice(p.tasks.indexOf(t), 1); p.done[t.id] = world.time; world.say(p, `Час вийшов: ${t.title}`); continue; }
    const d = t.at ? Math.hypot(p.x - t.at.x, p.z - t.at.z) : Infinity; if (t.kind === 'visit' && !t.got && d < Math.max(30, t.at.r * 0.8)) { t.got = 1; for (const q of partners(world, p, t)) q.tasks.find((k) => k.id === t.id).got = 1; world.say(p, `${t.at.name}: побачене розкажи. ${t.who} чекає`); world.emit({ type: 'goal', player: p.id }); }
    if (t.kind === 'fetch' && !t.put && d < t.at.r + 60 && world.map.chunkAt(t.at.x, t.at.z)) { lay(world, t); for (const q of partners(world, p, t)) Object.assign(q.tasks.find((k) => k.id === t.id), { put: t.put, spot: t.spot }); }
    if (!t.told && ready(p, t)) { t.told = true; if (t.kind !== 'visit') world.say(p, `${t.title}: зроблено. Повертайся: ${t.who}`); } else if (t.told && !ready(p, t)) t.told = false;
  }
  for (const [id, at] of Object.entries(p.done ?? {})) if (world.time - at > 30) delete p.done[id];
}
/** Де шукати того, хто дав завдання. */
export function giverAt(world, t) { const f = folkBy(world, t.by); if (f) return f; const b = BOSSES.find((q) => q.id === t.by); return b ?? havensOf(world.map)[0] ?? null; }
