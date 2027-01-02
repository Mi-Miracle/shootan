import { AIMS, POINTS } from './config.js';
import { FACTIONS } from './factions.js';
import { inPocket } from './breachdata.js';
import { DUGA } from './geography.js';
import { nestsNear } from './rift.js';
import { SQUADS, baseOf, lairOf, makePerson } from './people.js';
import { hash2 } from './rng.js';

/*
 * Чого хоче кожна фракція в Зоні: цілі загонів поверх звичайних (war.js). Загін це запис { side, n, x, z, goal, stay, … }; далеко від гравців тут лише кілька чисел раз на хвилини.
 * seal: Ліквідатори йдуть закрити Розлом; dive: Ріфтери заходять у нього (g.inside) і вертаються зі здобиччю (g.haul); prey: Вороння чатує біля виходу; measure: виміри Інституту; deal: «Меридіан» скуповує здобич;
 * caravan: обоз Тутів між хуторами; post: блокпост Засліну на дорозі; arms: Лісові везуть зброю Воронню; pilgrim і chase: проща Дітей Каменя й полювання на того, хто несе Серце.
 */
export const AIM = { seal: 'ідуть закривати Розлом', dive: 'ідуть у Розлом', prey: 'чатують біля Розлому', measure: 'ведуть виміри', deal: 'їдуть скуповувати здобич', caravan: 'ведуть обоз', post: 'стоять блокпостом', arms: 'везуть зброю', pilgrim: 'ідуть на прощу', chase: 'шукають того, хто несе Серце', escort: 'ідуть із супроводом', guard: 'стережуть Розлом' };
const open = (world) => (world.breach?.phase === 'open' ? world.breach : null), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Перший Розлом, той, що біля новачків, не чіпають: туди ходять лише шукачі й учені. */
const ripe = (world) => { const b = open(world); return b && b.n > 1 ? b : null; };
const ring = (b, r, d) => { const a = r.range(0, 6.283); return [b.x + Math.cos(a) * d, b.z + Math.sin(a) * d]; };

/** Чи є в загону своя мета просто зараз. set(goal, x, z, to) прокладає шлях і каже, чи вийшло. */
export function aim(world, W, g, r, set) {
  const b = open(world), B = ripe(world), close = (q, far) => q && d2(q, g) < far;
  if (g.hired) { const l = W.groups.filter((q) => q.haul && !q.hired && q !== g && d2(q, g) < AIMS.far).sort((p, q) => d2(p, g) - d2(q, g))[0]; if (l && r.chance(0.5)) return set('rob', l.x, l.z); if (close(B, AIMS.near) && r.chance(0.4)) return set('prey', ...ring(B, r, r.range(40, 70))); return false; }
  switch (g.side) {
    case 'liq': if (close(B, AIMS.far) && world.time - (B.at ?? 0) > AIMS.sealAfter && r.chance(0.6)) return set('seal', B.x, B.z); break;
    case 'loner': if (g.haul) return set('home', ...home(world, g, r), FACTIONS.loner.base); if (close(b, AIMS.far) && r.chance(0.3)) return set('dive', b.x, b.z); break;
    case 'bandit': if (close(B, AIMS.near) && r.chance(0.5)) return set('prey', ...ring(B, r, r.range(55, 85))); break;
    case 'inst': if (close(b, AIMS.far) && r.chance(0.5)) return set('measure', ...ring(b, r, 16)); { const l = nestsNear(world, g.x, g.z, 700, true).slice(0, 12); if (l.length && r.chance(0.5)) { const q = r.pick(l); return set('measure', ...ring(q, r, 40)); } } break;
    case 'merid': if (r.chance(0.4)) { const l = W.groups.filter((q) => q.haul && d2(q, g) < AIMS.far).sort((p, q) => d2(p, g) - d2(q, g))[0]; if (l) return set('deal', l.x, l.z); const c = r.pick(SQUADS.filter((s) => W.camps[s.key].side === 'loner')); if (c && close(c, AIMS.far)) return set('deal', c.x + 24, c.z + 24); } break;
    case 'tuty': { const l = SQUADS.filter((s) => W.camps[s.key].side === 'tuty' && d2(s, g) > 400); if (l.length && r.chance(0.75)) { const q = r.pick(l); return set('caravan', q.x + 14, q.z + 14); } break; }
    case 'order': if (r.chance(0.3)) { const l = world.map.roads.filter((q) => q.kind === 'asphalt' && !q.late && !q.street); for (let i = 0; i < 6 && l.length; i++) { const q = r.pick(r.pick(l).pts), p = { x: q[0], z: q[1] }; if (close(p, AIMS.near) && d2(p, { x: -896, z: 10299 }) > 1500) return set('post', p.x + 7, p.z + 7); } } break;
    case 'free': if (r.chance(0.3)) { const l = SQUADS.filter((s) => W.camps[s.key].side === 'bandit').sort((p, q) => d2(p, g) - d2(q, g))[0]; if (l) return set('arms', l.x + 20, l.z + 20, l.key); } break;
    case 'stone': { const p = [...world.players.values()].filter((q) => q.hearted && q.alive && q.union?.side !== 'stone' && !inPocket(q.x) && !q.haven && d2(q, g) < AIMS.scent).sort((a, c) => d2(a, g) - d2(c, g))[0]; if (p) return set('chase', p.x, p.z); if (close(B, AIMS.near) && r.chance(0.4)) return set('guard', ...ring(B, r, 22)); if (r.chance(0.5)) return set('pilgrim', DUGA[0] + r.range(-90, 90), DUGA[1] + r.range(-90, 90)); return set('home', lairOf(world).x + 15, lairOf(world).z + 15); }
  }
  return false;
}
const home = (world, g, r) => { const q = baseOf(world, g.side); return [q.x + r.range(-30, 30), q.z + r.range(-30, 30)]; };
/** Прийшли: скільки тут пробути (ігрових годин) або null, якщо мета звичайна. hide: прибрати живі тіла з очей. */
export function arrived(world, g, hide) {
  const b = open(world), at = b && d2(b, g) < 120;
  switch (g.goal) {
    case 'seal': return at ? AIMS.seal : 0.05;
    case 'dive': if (!at) return 0.1; g.inside = b.n; if (g.live) { hide(g); world.emit({ type: 'breach', do: 'cross', x: b.x, y: b.y, z: b.z }); } return world.rng.range(...AIMS.dive);
    case 'prey': case 'guard': return world.rng.range(1.5, 3); case 'measure': return world.rng.range(0.7, 1.4); case 'post': return world.rng.range(3, 6); case 'caravan': case 'arms': case 'deal': return world.rng.range(0.6, 1.2); case 'pilgrim': return world.rng.range(1, 2); case 'point': return world.rng.range(...POINTS.hold); case 'rob': return 0.2; case 'chase': return 0.03;
  }
  return null;
}
/** Постояли своє: чим скінчилося. news(текст, x, z) пише новину. */
export function done(world, W, g, tell) {
  const b = open(world);
  if (g.inside) { const ok = b?.n === g.inside; g.inside = 0; if (ok && b) { g.x = b.x; g.z = b.z; } if (world.rng.chance(AIMS.lost) && g.n > 1) g.n--; g.haul = 1; g.goal = 'rest'; tell('Ріфтери вийшли з Розлому живі й не з порожніми руками', g.x, g.z); return; }
  if (g.goal === 'seal' && b && d2(b, g) < 120) { g.goal = 'rest'; tell('Ліквідатори закрили Розлом', b.x, b.z); b.end = 'Ліквідатори закрили Розлом. Він згортається'; return; }
  if (g.goal === 'deal') { const q = W.groups.find((o) => o.haul && !o.live && d2(o, g) < 400); if (q) { q.haul = 0; tell('«Меридіан» викупив здобич у Ріфтерів', g.x, g.z); } }
  if (g.goal === 'rob') { const q = W.groups.find((o) => o.haul && !o.live && d2(o, g) < 500); if (q) { q.haul = 0; if (q.n > 1) q.n--; tell('Найманці «Меридіана» перехопили здобич у Ріфтерів', g.x, g.z); } }
  if (g.goal === 'arms') { const c = W.camps[g.to], s = SQUADS.find((q) => q.key === g.to); if (c?.side === 'bandit' && c.n < s.n) { c.n++; } tell('Лісові привезли Воронню зброю', g.x, g.z); }
  if (g.goal === 'home' && g.haul) { g.haul = 0; tell('Ріфтери принесли на базу здобич із Розлому', g.x, g.z); }
  if (g.goal === 'caravan') tell('Обоз Тутів дійшов до своїх', g.x, g.z);
}
/** Новий Розлом: найближчі загони кидають свої справи й сходяться до нього. send(загін, мета, x, z). */
export function rush(world, W, send) {
  const b = open(world); if (!b || W.rush === b.n) return; W.rush = b.n; const l = [['loner', 'dive', 2], ['inst', 'measure', 1]]; if (b.n > 1) l.push(['bandit', 'prey', 1], ['liq', 'seal', 1], ['stone', 'guard', 1], ['merid', 'deal', 1]);
  for (const [side, goal, n] of l) for (const g of W.groups.filter((q) => q.side === side && !q.live && !q.inside && !q.escort && q.goal !== 'raid' && d2(q, b) < AIMS.far).sort((p, q) => d2(p, b) - d2(q, b)).slice(0, n)) { const [x, z] = goal === 'dive' || goal === 'seal' ? [b.x, b.z] : ring(b, world.rng, goal === 'prey' ? 70 : 20); send(g, goal, x, z); }
}
/** Відлунята: уночі біля відкритого Розлому, коли гравець поруч; на світанку їх немає. */
export function stepEchoes(world) {
  const b = open(world), night = world.hour > 21.5 || world.hour < 4.5, l = world.zombies.filter((z) => z.side === 'echo'); if (l.length && (!b || !night || l.some((z) => z.fade) || l.every((z) => world.farFromPlayers(z.x, z.z, 230)))) { for (const z of l) world.emit({ type: 'breach', do: 'cross', x: z.x, y: z.y, z: z.z }); world.zombies = world.zombies.filter((z) => z.side !== 'echo'); if (l.some((z) => z.fade)) world.echoAt = world.time + 20; return; }
  if (l.length || !b || !night || world.time < (world.echoAt ?? 0) || world.farFromPlayers(b.x, b.z, 200) || !world.map.chunkAt(b.x, b.z)) return; const S = { key: `echo.${b.n}`, side: 'echo', kind: 'camp', x: b.x, z: b.z, n: 2, tx: b.x, tz: b.z, next: 0, foes: new Set() };
  for (let i = 0; i < 2; i++) for (let k = 0; k < 24; k++) { const a = b.yaw + Math.PI / 2 + i * Math.PI + k * 0.5, d = 9 + k * 0.5, x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (world.map.terrain.height(x, z) < 1.6 || world.map.col.near(x, z, 0.8).length) continue; world.zombies.push(makePerson(world, 'echo', x, z, S, i, i ? null : { id: 'echo', name: 'Годинникар' })); break; }
}
/** З кого падає здобич: загін, що вийшов із Розлому. */
export const haulOf = (z) => (z.squad?.group?.haul && z.no === 0 ? ['frostbead', 'mirrorchip', 'stormseed', 'greenbile'][Math.floor(hash2(z.id, 3, 5) * 4)] : null);
