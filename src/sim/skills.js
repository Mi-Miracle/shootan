import { SKILL } from './config.js';

/*
 * Навички ростуть від справ: влучив, полагодив, перев'язав, прокрався. p.skills: { назва: досвід }.
 * Рівень 0..10 рахує level(), частку майстерності 0..1 дає skill(); числа впливу лежать у SKILL.gain і множаться в місцях дії через ease() та edge().
 * На рівнях 4 і 8 відкривається вміння (PERKS): нова можливість, а не відсоток; перевіряє її can(p, назва).
 * Після смерті лишається SKILL.keep досвіду. Нова навичка: запис у SKILLS, числа в SKILL.gain, виклик grow() там, де роблять справу.
 */
const cut = (v) => `на ${Math.round(v * 100)}%`;
export const SKILLS = {
  aim: { name: 'Стрільба', how: 'Росте від влучань: далі й у голову дає більше.', gives: (k, G) => [`розкид менший ${cut(G.spread * k)}`, `віддача менша ${cut(G.kick * k)}`, `перезарядка швидша ${cut(G.reload * k)}`, `заклинює рідше ${cut(G.jam * k)}`] },
  repair: { name: 'Ремонт', how: 'Росте від догляду за зброєю, роботи з авто й майстрування.', gives: (k, G) => [`робота з авто швидша ${cut(G.wrench * k)}`, `догляд дає більше ${cut(G.care * k)}`, `майстрування швидше ${cut(G.craft * k)}`] },
  heal: { name: 'Лікування', how: 'Росте, коли перев\'язуєш, приймаєш ліки, лікуєшся від ран і хвороб.', gives: (k, G) => [`лікуєш швидше ${cut(G.medic * k)}`, `ліки діють довше ${cut(G.last * k)}`, `перев'язка повертає ${Math.round(G.mend * k)} здоров'я`] },
  stealth: { name: 'Скрадання', how: 'Росте, коли прокрадаєшся навпочіпки повз ворогів і вбиваєш непомітно.', gives: (k, G) => [`впадаєш в око менше ${cut(G.seen * k)}`, `кроки тихіші ${cut(G.step * k)}`, `удар зненацька сильніший ${cut(G.stab * k)}`] },
  endure: { name: 'Витривалість', how: 'Росте від бігу.', gives: (k, G) => [`біг забирає менше сил ${cut(G.drain * k)}`, `сили вертаються швидше ${cut(G.wind * k)}`, `голод і спрага повільніші ${cut(G.thrift * k)}`] },
  force: { name: 'Рукопаш', how: 'Росте від ударів по ворогах.', gives: (k, G) => [`удар сильніший ${cut(G.blow * k)}`, `замах забирає менше сил ${cut(G.tire * k)}`, `важке в руках сповільнює менше ${cut(G.load * k)}`] },
  drive: { name: 'Водіння', how: 'Росте з кожним кілометром за кермом.', gives: (k, G) => [`витрата пального менша ${cut(G.fuel * k)}`, `аварії шкодять менше ${cut(G.crash * k)}`] },
  hunt: { name: 'Мисливство', how: 'Росте, коли розбираєш туші, ловиш рибу й береш здобич із сильця.', gives: (k, G) => [`туші розбираєш швидше ${cut(G.skin * k)}`, `зайвий шматок м'яса: шанс ${Math.round(G.trophy * k * 100)}%`, `риба клює швидше ${cut(G.bite * k)}`] },
  gather: { name: 'Збиральництво', how: 'Росте, коли збираєш плоди, гриби, палиці, каміння й урожай.', gives: (k, G) => [`збираєш швидше ${cut(G.pluck * k)}`, `одне зайве: шанс ${Math.round(G.yield * k * 100)}%`] },
  locks: { name: 'Зламування', how: 'Росте від замків: відмичкою більше, ламом менше.', gives: (k, G) => [`замки піддаються швидше ${cut(G.pick * k)}`, `відмички ламаються рідше ${cut(G.snap * k)}`] },
  cook: { name: 'Кухарство', how: 'Росте, коли готуєш і їси приготоване.', gives: (k, G) => [`їжа ситніша ${cut(G.dish * k)}`] },
};
/** Вміння: навичка → [[рівень, ключ, назва, що дає]]. */
export const PERKS = {
  aim: [[4, 'skull', 'Точно в голову', 'влучання в голову шкодять ще на третину більше'], [8, 'hip', 'Стрілець від стегна', 'без прицілу кулі лягають удвічі купніше']],
  repair: [[4, 'thrifty', 'Ощадливі руки', 'часто заощаджуєш один матеріал, коли майструєш'], [8, 'anywhere', 'Майстерня в голові', 'всюди майструєш так швидко, як біля верстата']],
  heal: [[4, 'knit', 'Загоєння', 'рани гояться самі вдвічі швидше'], [8, 'marrow', 'Міцна кров', 'кров відновлюється втричі швидше']],
  stealth: [[4, 'hush', 'М\'яка хода', 'навпочіпки твоїх кроків не чути зовсім'], [8, 'fell', 'Тихий удар', 'удар зненацька валить звичайного зомбі й людину одразу']],
  endure: [[4, 'second', 'Друге дихання', 'коли сили скінчились, половина їх вертається, раз на півтори хвилини'], [8, 'tireless', 'Невтомний', 'біг забирає ще вдвічі менше сил']],
  force: [[4, 'stagger', 'Важкий кулак', 'удар збиває ворога з ніг: він довше не може вдарити'], [8, 'thick', 'Міцна статура', 'удари й укуси болять на чверть менше']],
  drive: [[4, 'brace', 'Уміє гальмувати', 'в аварії ти сам не калічишся'], [8, 'mudder', 'Витягне звідусіль', 'твоє авто не загрузає в багні']],
  hunt: [[4, 'butcher', 'Жодного змарнованого шматка', 'з кожної туші є зайве м\'ясо'], [8, 'packkin', 'Свій у лісі', 'хижаки не нападають, доки їх не зачепиш']],
  gather: [[4, 'keen', 'Гостре око', 'зайве знаходиться щоразу'], [8, 'harvest', 'Щедра земля', 'з грядки врожаю вдвічі більше']],
  locks: [[4, 'softpick', 'Без брязкоту', 'замки відмикаєш і ламаєш нечутно'], [8, 'steelpick', 'Чуття замка', 'відмички не ламаються']],
  cook: [[4, 'tasty', 'Смакота', 'приготована їжа вертає сили й трохи здоров\'я'], [8, 'filling', 'Ситно надовго', 'після приготованого десять хвилин не голоднієш']],
};
/** Чи має гравець уміння. */
const WHERE = Object.fromEntries(Object.entries(PERKS).flatMap(([k, l]) => l.map(([at, id]) => [id, [k, at]])));
export const can = (p, id) => level(p, WHERE[id][0]) >= WHERE[id][1];
export const TOP = 10;
/** Скільки досвіду треба на рівень l. */
export const needFor = (l) => Math.round(SKILL.base * l ** SKILL.curve);
export function level(p, key) { const xp = p.skills?.[key] ?? 0; let l = 0; while (l < TOP && xp >= needFor(l + 1)) l++; return l; }
/** Майстерність 0..1: перші рівні дають найбільше, щоб їх було відчутно одразу. */
export const mastery = (l) => (l / TOP) ** 0.75;
export const skill = (p, key) => mastery(level(p, key));
/** Множник, що зменшує: час, розкид, шум. */
export const ease = (p, key, what) => 1 - SKILL.gain[what] * skill(p, key);
/** Множник, що збільшує: користь, силу. */
export const edge = (p, key, what) => 1 + SKILL.gain[what] * skill(p, key);
export function grow(world, p, key, n) {
  if (!p.gear || !(n > 0)) return; const was = level(p, key); (p.skills ??= {})[key] = Math.min(needFor(TOP), (p.skills[key] ?? 0) + n); const now = level(p, key);
  if (now > was) {
    world.say(p, `${SKILLS[key].name}: рівень ${now}. ${SKILLS[key].gives(mastery(now), SKILL.gain)[0].replace(/^./, (c) => c.toUpperCase())}`); world.emit({ type: 'goal', player: p.id });
    for (const [at, , name, text] of PERKS[key]) if (was < at && now >= at) world.say(p, `Нове вміння «${name}»: ${text}`);
  }
}
/** Що лишається після смерті. */
export const kept = (p) => Object.fromEntries(Object.entries(p.skills ?? {}).map(([k, v]) => [k, Math.round(v * SKILL.keep)]));
/** Крадеться навпочіпки поруч із ворогом, який ще не помітив. */
export function sneak(world, p, dt) { if (!p.crouched || p.pace < 0.5 || p.vehicle !== null || p.watched >= 2) return; if (world.zombies.some((z) => z.state !== 'dead' && z.state !== 'chase' && Math.abs(z.x - p.x) < SKILL.sneakBy && Math.abs(z.z - p.z) < SKILL.sneakBy)) grow(world, p, 'stealth', SKILL.xp.sneak * dt); }

/** Поїв приготованого: досвід і вміння кухаря. */
export function relish(world, p) { grow(world, p, 'cook', SKILL.xp.meal); if (can(p, 'tasty')) { p.stamina = Math.min(100, p.stamina + SKILL.perk.tasty[0]); p.hp = Math.min(100, p.hp + SKILL.perk.tasty[1]); } if (can(p, 'filling')) p.sated = SKILL.perk.full; }
