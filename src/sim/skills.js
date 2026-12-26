import { SKILL } from './config.js';

/*
 * Навички ростуть від справ: влучив, полагодив, перев'язав, прокрався. p.skills: { назва: досвід }.
 * Рівень 0..10 рахує level(), частку майстерності 0..1 дає skill(); числа впливу лежать у SKILL.gain і множаться в місцях дії через ease() та edge().
 * Після смерті лишається SKILL.keep досвіду. Нова навичка: запис у SKILLS, числа в SKILL.gain, виклик grow() там, де роблять справу.
 */
const cut = (v) => `на ${Math.round(v * 100)}%`;
export const SKILLS = {
  aim: { name: 'Стрільба', how: 'Росте від влучань: далі й у голову дає більше.', gives: (k, G) => [`розкид менший ${cut(G.spread * k)}`, `віддача менша ${cut(G.kick * k)}`, `перезарядка швидша ${cut(G.reload * k)}`, `заклинює рідше ${cut(G.jam * k)}`] },
  repair: { name: 'Ремонт', how: 'Росте від догляду за зброєю, роботи з авто й майстрування.', gives: (k, G) => [`робота з авто швидша ${cut(G.wrench * k)}`, `догляд дає більше ${cut(G.care * k)}`, `майстрування швидше ${cut(G.craft * k)}`] },
  heal: { name: 'Лікування', how: 'Росте, коли перев\'язуєш, приймаєш ліки, лікуєшся від ран і хвороб.', gives: (k, G) => [`лікуєш швидше ${cut(G.medic * k)}`, `ліки діють довше ${cut(G.last * k)}`, `перев'язка повертає ${Math.round(G.mend * k)} здоров'я`] },
  stealth: { name: 'Скрадання', how: 'Росте, коли прокрадаєшся навпочіпки повз ворогів і вбиваєш непомітно.', gives: (k, G) => [`впадаєш в око менше ${cut(G.seen * k)}`, `кроки тихіші ${cut(G.step * k)}`, `удар зненацька сильніший ${cut(G.stab * k)}`] },
};
export const TOP = 10;
/** Скільки досвіду треба на рівень l. */
export const needFor = (l) => Math.round(SKILL.base * l ** SKILL.curve);
export function level(p, key) { const xp = p.skills?.[key] ?? 0; let l = 0; while (l < TOP && xp >= needFor(l + 1)) l++; return l; }
/** Майстерність 0..1. */
export const skill = (p, key) => level(p, key) / TOP;
/** Множник, що зменшує: час, розкид, шум. */
export const ease = (p, key, what) => 1 - SKILL.gain[what] * skill(p, key);
/** Множник, що збільшує: користь, силу. */
export const edge = (p, key, what) => 1 + SKILL.gain[what] * skill(p, key);
export function grow(world, p, key, n) {
  if (!p.gear || !(n > 0)) return; const was = level(p, key); (p.skills ??= {})[key] = Math.min(needFor(TOP), (p.skills[key] ?? 0) + n); const now = level(p, key);
  if (now > was) { world.say(p, `${SKILLS[key].name}: рівень ${now}. ${SKILLS[key].gives(now / TOP, SKILL.gain)[0].replace(/^./, (c) => c.toUpperCase())}`); world.emit({ type: 'goal', player: p.id }); }
}
/** Що лишається після смерті. */
export const kept = (p) => Object.fromEntries(Object.entries(p.skills ?? {}).map(([k, v]) => [k, Math.round(v * SKILL.keep)]));
/** Крадеться навпочіпки поруч із ворогом, який ще не помітив. */
export function sneak(world, p, dt) { if (!p.crouched || p.pace < 0.5 || p.vehicle !== null || p.watched >= 2) return; if (world.zombies.some((z) => z.state !== 'dead' && z.state !== 'chase' && Math.abs(z.x - p.x) < SKILL.sneakBy && Math.abs(z.z - p.z) < SKILL.sneakBy)) grow(world, p, 'stealth', SKILL.xp.sneak * dt); }
