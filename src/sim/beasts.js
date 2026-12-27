import { BEAST } from './config.js';
import { clamp } from './rng.js';

/*
 * Мутовані звірі: живуть там, де фонить, самі фонять (aura) і носять пил на шерсті (dirt: скільки лишає на тобі укус).
 * Кожен уміє своє: double кусає двічі; blind не бачить, зате чує кроки й мчить на звук, plated лобом тримає удар; rage лютує, коли поранений;
 * shell панцир тримає удари звідусіль, поки звір не роззявить пащу після розгону; quills здалеку метає голки; swarm малий, зате їх багато. М'ясо в них гаряче (hotmeat), а трофеї йдуть на ліки й модулі.
 */
export const BEASTS = {
  twinwolf: { name: 'Двоголов', about: 'Дві пащі: кусає двічі поспіль. Ходять парою', mutant: true, double: true, aura: 0.1, dirt: 5, hp: 125, r: 0.4, h: 1.0, walk: 1.3, run: 7.2, see: 30, give: { hotmeat: 3, hide: 1, bone: 2, twinfang: 2, guts: 1 }, bite: [8, 13], hunter: true, pack: true, parts: [[0.32, 0.68, 0.23], [0, 0.68, 0.22], [-0.38, 0.67, 0.2], [0.7, 0.86, 0.24, 1]] },
  blindboar: { name: 'Сліпий січкар', about: 'Очей немає, зате чує кожен крок. Лоб у наростах: бий збоку', mutant: true, blind: true, plated: true, aura: 0.12, dirt: 6, hp: 210, r: 0.45, h: 1.1, walk: 0.9, run: 7.8, see: 0, give: { hotmeat: 5, hide: 2, bone: 3, hogplate: 1, fat: 2 }, bite: [18, 28], hunter: true, knock: 9, parts: [[0.36, 0.66, 0.36], [-0.05, 0.64, 0.34], [-0.42, 0.6, 0.29], [0.82, 0.58, 0.22, 1]] },
  glowdeer: { name: 'Світляк', about: 'Сумирний, та роги світяться не дарма: ближче восьми метрів обпікає промінням', mutant: true, aura: 0.5, dirt: 0, hp: 110, r: 0.42, h: 1.55, walk: 1.0, run: 9.4, see: 34, give: { hotmeat: 4, hide: 2, bone: 2, glowantler: 2 }, parts: [[0.42, 0.98, 0.27], [0, 0.98, 0.27], [-0.42, 0.98, 0.28], [0.72, 1.35, 0.16], [0.95, 1.58, 0.15, 1]] },
  rat: { name: 'Щур', about: 'Підвальна зграя. Поодинці боїться, гуртом кусає. Тікає від вогню', swarm: true, home: true, size: 0.42, hp: 7, r: 0.12, h: 0.22, walk: 1.1, run: 4.4, see: 9, give: { rawmeat: 1 }, bite: [1.5, 3], hunter: true, pack: true, parts: [[0.07, 0.11, 0.07], [-0.06, 0.11, 0.07], [0.17, 0.13, 0.05, 1]] },
  ratwolf: { name: 'Щурвовк', about: 'Завбільшки з пса, бігають зграєю. Бояться вогню', mutant: true, swarm: true, aura: 0.06, dirt: 3, hp: 26, r: 0.22, h: 0.5, walk: 1.5, run: 7.4, see: 18, give: { hotmeat: 1, bone: 1 }, bite: [4, 7], hunter: true, pack: true, parts: [[0.17, 0.27, 0.13], [-0.14, 0.27, 0.13], [0.4, 0.31, 0.09, 1]] },
  humpbear: { name: 'Горбань', about: 'Поранений лютує: швидший і б\'є дужче. Клади одразу або тікай до авто', mutant: true, rage: true, aura: 0.16, dirt: 8, hp: 520, r: 0.62, h: 1.6, walk: 1.0, run: 7.2, see: 24, give: { hotmeat: 8, hide: 4, bone: 4, fat: 3, bearmarrow: 2 }, bite: [24, 36], hunter: true, knock: 9, parts: [[0.5, 1.0, 0.46], [0, 0.92, 0.42], [-0.55, 0.9, 0.4], [1.14, 0.98, 0.22, 1]] },
  shellback: { name: 'Панцирник', about: 'Панцир тримає кулі. Розганяється напролом: відскоч убік і бий, поки він хапає повітря з роззявленою пащею', mutant: true, shell: true, aura: 0.14, dirt: 7, hp: 280, r: 0.55, h: 1.5, walk: 1.1, run: 9.2, see: 24, give: { hotmeat: 3, bone: 2, chitin: 2, guts: 1 }, bite: [20, 30], hunter: true, knock: 11, parts: [[0.22, 1.18, 0.33], [-0.15, 1.2, 0.33], [-0.5, 1.15, 0.26], [0.58, 0.85, 0.24, 1]] },
  quilldog: { name: 'Голкопес', about: 'Тримається осторонь і метає голки. Сховайся за дерево або підійди впритул', mutant: true, quills: true, aura: 0.08, dirt: 4, hp: 70, r: 0.33, h: 0.85, walk: 1.3, run: 6.8, see: 26, give: { hotmeat: 2, hide: 1, bone: 1, quill: 4 }, bite: [6, 10], hunter: true, parts: [[0.24, 0.52, 0.2], [-0.02, 0.54, 0.2], [-0.28, 0.52, 0.18], [0.54, 0.66, 0.13, 1]] },
};
/** Скільки їх у гурті й як часто трапляються. */
export const HERDS = { twinwolf: [2, 22], blindboar: [1, 20], glowdeer: [2, 18], ratwolf: [6, 18], humpbear: [1, 8], shellback: [1, 11], quilldog: [2, 14] };
export function pickBeast(k) { let v = k * Object.values(HERDS).reduce((s, h) => s + h[1], 0); for (const [t, [, w]] of Object.entries(HERDS)) if ((v -= w) < 0) return t; return 'ratwolf'; }
/** Чи чує сліпий гравця на відстані d: гучність кроків, пострілів, а впритул і подих. */
export const hears = (p, d) => { const r = Math.min(70, (p.loud ?? 0) * BEAST.keen); return d < 2.5 ? 1 : d < r ? clamp(1.2 - d / r, 0.2, 1) : 0; };
/** Лють пораненого: множник швидкості й укусу. */
export const fury = (a) => (BEASTS[a.type]?.rage && a.hp < BEASTS[a.type].hp * BEAST.rageAt ? BEAST.rage : 1);
/** Удар у броньований лоб слабший: dx, dz напрямок удару. */
export const plate = (a, dx, dz) => (BEASTS[a.type]?.shell ? (a.gasp > 0 ? BEAST.soft : BEAST.shell) : BEASTS[a.type]?.plated && -(dx * -Math.sin(a.yaw) + dz * -Math.cos(a.yaw)) > 0.6 ? BEAST.plate : 1);
/** Панцирник: завмирає й рикає, тоді мчить по прямій, куди цілився, а після розгону хапає повітря. Повертає { gx, gz, speed } або null, коли просто наздоганяє. */
export function stepRam(world, a, q, l, dt) {
  const S = BEASTS[a.type], stay = { gx: q.x, gz: q.z, speed: 0 }; if (a.gasp > 0) { a.gasp -= dt; return stay; }
  if (a.wind > 0) { a.wind -= dt; if (a.wind <= 0) { a.ram = BEAST.ram; a.ramX = a.x + ((q.x - a.x) / l) * 60; a.ramZ = a.z + ((q.z - a.z) / l) * 60; } return stay; }
  if (a.ram > 0) { a.ram -= dt; if (a.ram <= 0 || a.bite > 0 || (a.stuck ?? 0) > 0.25) { a.ram = 0; a.gasp = BEAST.gasp; } return { gx: a.ramX, gz: a.ramZ, speed: S.run }; }
  a.ramIn = (a.ramIn ?? 0.6) - dt; if (a.ramIn < 0 && l > 4.5 && l < 20 && q.vehicle === null && world.map.col.clear(a.x, a.y + 0.9, a.z, q.x, q.y + 1.1, q.z)) { a.wind = BEAST.wind; a.ramIn = world.rng.range(...BEAST.ramEvery); world.emit({ type: 'call', id: a.id, kind: a.type, x: a.x, y: a.y, z: a.z, mood: 'angry' }); return stay; }
  return { gx: q.x, gz: q.z, speed: l > S.r + 0.8 ? S.run * 0.55 : 0 };
}
/** Голкопес кружляє й стріляє. Повертає { gx, gz, speed } або null, коли пора кусати. */
export function stepQuills(world, a, q, l, dt) {
  const r = world.rng, S = BEASTS[a.type]; a.shootIn = (a.shootIn ?? 1) - dt; if (l < 3.2 || q.vehicle !== null) return null;
  if (l < BEAST.quillFar && a.shootIn < 0 && world.map.col.clear(a.x, a.y + 0.8, a.z, q.x, q.y + 1.1, q.z)) {
    a.shootIn = r.range(...BEAST.quillEvery); a.bite = 0.35; const T = Math.max(0.18, l / BEAST.quillSpeed), y0 = a.y + 0.8;
    for (let i = -1; i < 2; i++) world.stones.push({ id: world.newId(), kind: 'quill', x: a.x, y: y0, z: a.z, vx: (q.x + q.vx * T * 0.6 - a.x) / T + i * 1.3, vy: (q.y + 1.1 - y0) / T + 6 * T + r.range(-0.6, 0.6), vz: (q.z + q.vz * T * 0.6 - a.z) / T - i * 1.3, grounded: false, t: 0, hits: 0, by: a.id });
    world.emit({ type: 'quills', id: a.id, x: a.x, y: y0, z: a.z });
  }
  const s = a.seed > 0.5 ? 1 : -1, k = l < 7 ? 1.5 : l > 14 ? 0.4 : 1; return { gx: q.x + (a.x - q.x) * k + (a.z - q.z) * s * 0.7, gz: q.z + (a.z - q.z) * k - (a.x - q.x) * s * 0.7, speed: S.run * (l > 14 || l < 6 ? 0.8 : 0.45) };
}
