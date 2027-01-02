import { GATE, HEART, POCKET, at, coreAt, heartItem, inPocket, isPocket, kindAt } from './breachdata.js';
import { EPOCHS, TRUNK } from './rootdata.js';
import { ITEMS } from './items.js';
import { BREACH } from './config.js';
import { beyond } from './geography.js';
import { HAVENS, havenAt } from './haven.js';
import { allItems } from './inventory.js';
import { sos } from './radio.js';
import { nestsNear } from './rift.js';
import { STEP } from './zone.js';
import { clamp } from './rng.js';

/*
 * Розлом: портал у Зоні, крізь який пішки заходять в окремий світ (breachdata.js: земля, розклад, крижані речі; breachland.js складає ділянки).
 * world.breach: { n номер, phase: 'open' | 'closing' | 'shut', x, y, z, yaw, t скільки секунд до закриття, heart чи вже покладено Серце, next після якої заграви відкриється новий }.
 * У світі одне Серце: річ frostheart з полем breach (номер Розлому). Хто винесе її крізь портал, той закриває Розлом: решта має BREACH.close секунд, тоді світ викидає всіх і все назовні.
 * b.kind 'root': рідкісний світ «Корінь Каменя» (rootdata.js). Серце там проступає, коли торкнутися всіх шести каменів пам'яті (b.lit, біт на епоху), а Корінь раз у раз б'є хвилею: хто стоїть відкрито, того ранить.
 * Працює лише на сервері (в одиночній грі це та сама програма); гравцеві онлайн стан іде полем breach із WHOLE, перехід подією breach.
 */
export { HEART };
const TAU = Math.PI * 2;
/** Куди виводить портал: перед ним, обличчям від нього. inner: зворотний портал у світі Розлому. */
function exitOf(world, inner, k = 0) {
  const b = world.breach, g = inner ? at(GATE, b.kind) : b, yaw = inner ? Math.PI : b.yaw, d = inner ? 6.5 : 3.4, a = yaw + (k % 5 - 2) * 0.22, x = g.x + Math.sin(a) * d, z = g.z + Math.cos(a) * d;
  return { x, z, y: world.map.terrain.height(x, z) + 0.05, yaw: yaw + Math.PI };
}
/** Сам портал, крізь який зараз можна пройти з точки x: { x, y, z, yaw } або null. Для екрана й для підказок. */
export function gateNear(world, x) {
  const b = world.breach; if (!b || b.phase === 'shut') return null; if (!inPocket(x)) return b; const g = at(GATE, kindAt(x)); return { ...g, y: world.map.terrain.height(g.x, g.z), yaw: Math.PI, n: b.n, phase: b.phase, t: b.t };
}

/** Вільне рівне місце в дикому полі. */
function findSite(world, from, [lo, hi]) {
  const m = world.map, T = m.terrain, r = world.rng, H = m.cfg.size / 2 - 120;
  for (let i = 0; i < 900; i++) {
    const a = r.range(0, TAU), d = r.range(lo, hi * (1 + i / 300)), x = clamp(from.x + Math.cos(a) * d, -H, H), z = clamp(from.z + Math.sin(a) * d, -H, H); if (!T.wild(x, z, 14) || beyond(x, z, -40) || T.slope(x, z) > 0.16 || havenAt(m, x, z, 90) || world.homes.some((h) => Math.hypot(h.x - x, h.z - z) < 90) || (world.breach && world.breach.x !== undefined && Math.hypot(world.breach.x - x, world.breach.z - z) < 300)) continue;
    if (Array.from({ length: 12 }, (_, k) => T.height(x + Math.cos(k * TAU / 12) * 5, z + Math.sin(k * TAU / 12) * 5)).some((h) => h < 2.6 || Math.abs(h - T.height(x, z)) > 1.1) || nestsNear(world, x, z, 110, true).some((q) => q.list.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 50))) continue;
    const ci = m.index(x, z), ch = m.chunks.get(ci) ?? m.build(ci), yaw = r.range(0, TAU), fx = x + Math.sin(yaw) * 3.4, fz = z + Math.cos(yaw) * 3.4, hit = (c, X, Z, R) => (c.cyl ? Math.hypot(c.x - X, c.z - Z) < c.r + R : X > c.minX - R && X < c.maxX + R && Z > c.minZ - R && Z < c.maxZ + R);
    if (Math.abs(x - ch.x) > 118 || Math.abs(z - ch.z) > 118 || [...ch.cols, ...ch.softs].some((c) => hit(c, x, z, 2.6) || hit(c, fx, fz, 2))) continue; return { x, z, y: T.height(x, z), yaw };
  }
  return null;
}
/** Відкриває новий Розлом. site: точне місце (чит-меню, тести). */
export function openBreach(world, site = null, want = null) {
  if (!world.life) return null; const was = world.breach, first = !was, ps = [...world.players.values()].filter((p) => p.alive && !inPocket(p.x)), from = first || !ps.length ? HAVENS[0].start : world.rng.pick(ps), s = site ?? findSite(world, Array.isArray(from) ? { x: from[0], z: from[1] } : from, first ? BREACH.first : BREACH.next); if (!s) return null;
  if (was && was.phase !== 'shut') shut(world); const n = (was?.n ?? 0) + 1, kind = want ?? site?.kind ?? (n % BREACH.root === 0 ? 'root' : 'ice'), deep = kind === 'root'; world.breach = { n, phase: 'open', x: s.x, y: s.y ?? world.map.terrain.height(s.x, s.z), z: s.z, yaw: s.yaw ?? 0, t: 0, heart: false, next: 0, ...(deep ? { kind, lit: 0, beat: BREACH.beat } : {}), at: world.time }; world.map.pocket = n;
  world.emit({ type: 'breach', do: 'open', x: s.x, y: world.breach.y, z: s.z, far: true }); for (const p of world.players.values()) world.say(p, deep ? 'Земля загула: відкрився Розлом до самого Кореня Каменя. Таке буває рідко. Місце видно на мапі' : 'Десь у Зоні розійшлося повітря: відкрився Розлом. Місце видно на мапі'); sos(world, deep ? 'Усім, хто чує. За новим Розломом прилади бачать сам Корінь. Він б\'ється, як серце. Почуєте гул, ховайтеся за камінь. Місце на мапах' : 'Усім, хто чує. Прилади бачать Розлом, за ним чужий холод. Місце передаємо на мапи. Без теплого одягу туди не ходіть'); return world.breach;
}

/** Чому гравець не може ввійти просто зараз: рядок або null. */
function hindered(p) { return p.cart ? 'Спершу відпусти причіп' : p.line ? 'Спершу відпусти трос' : p.wire ? 'Спершу відпусти дріт' : null; }
/** Переносить гравця крізь портал. */
export function pass(world, p, into) {
  const from = { x: p.x, y: p.y, z: p.z }, e = exitOf(world, into, world.pass = ((world.pass ?? 0) + 1) % 5); for (const q of world.players.values()) if (q.hauled === p.id) q.hauled = null;
  Object.assign(p, { x: e.x, y: e.y, z: e.z, yaw: e.yaw, vx: 0, vy: 0, vz: 0, landing: 0, grounded: true, on: null, climb: null, mantle: null, action: null, haul: null, hauled: null, emote: null, den: null, swim: 0, warp: BREACH.rest }); delete p.sit; if (p.input) p.input.yaw = e.yaw;
  world.life?.visit(p.x, p.z); if (into && !world.breach.heart && (world.breach.kind !== 'root' || allLit(world.breach))) layHeart(world);
  world.emit({ type: 'breach', do: 'pass', player: p.id, into, yaw: e.yaw, x: p.x, y: p.y, z: p.z }); world.emit({ type: 'breach', do: 'cross', ...from }); world.emit({ type: 'breach', do: 'cross', x: p.x, y: p.y, z: p.z });
}
const own = (world, it) => !!ITEMS[it.item].heart && it.breach === world.breach.n;
function layHeart(world) { const k = world.breach.kind, c = coreAt(k), it = world.make(heartItem(k)); it.breach = world.breach.n; world.breach.heart = true; world.placeLoot(it, c.x, world.map.terrain.height(c.x, c.z) + 1.1, c.z); }
const within = (it, test) => test(it) || (it.cargo ?? []).some((i) => within(i, test)) || Object.values(it.att ?? {}).some((i) => i && within(i, test));
/** Чи Серце досі десь є: на землі, в гравця, в тілі, в ящику чи в авто. */
function heartLives(world) {
  const t = (i) => own(world, i), any = (o) => (o.cargo ?? []).some((i) => within(i, t)) || Object.values(o.att ?? {}).some((i) => i?.item && within(i, t));
  return [...world.loot.values()].some((l) => within(l.it, t)) || [...world.players.values(), ...world.away.values()].some((p) => [...allItems(p)].some(t)) || world.zombies.some(any) || [...world.boxes.values()].some(any) || world.vehicles.some(any) || world.rides.some(any);
}
/** Серце винесли: світ почав розвалюватись. */
function closing(world, text = null) {
  const b = world.breach, inside = [...world.players.values()].filter((p) => p.alive && inPocket(p.x)); Object.assign(b, { phase: 'closing', t: inside.length ? BREACH.close : BREACH.calm }); world.emit({ type: 'breach', do: 'closing', x: b.x, y: b.y, z: b.z, far: true });
  for (const p of world.players.values()) world.say(p, inPocket(p.x) ? `${text ? 'Розлом закривають ззовні' : 'Серце винесли, і світ тріщить'}. Є ${BREACH.close} секунд, щоб вийти` : text ?? 'Серце забрали. Розлом закривається');
}
/** Світ зник: усе, що в ньому лишалося, опиняється там, де був портал. */
function shut(world) {
  const b = world.breach, r = world.rng, out = (o, d) => { const a = r.range(0, TAU), R = r.range(1, d); o.x = b.x + Math.cos(a) * R; o.z = b.z + Math.sin(a) * R; o.y = world.map.terrain.height(o.x, o.z); }; b.phase = 'shut'; b.t = 0; b.next = world.storm.n + 1;
  for (const p of world.players.values()) if (inPocket(p.x)) { if (p.alive) { pass(world, p, false); p.stamina = Math.min(p.stamina, 20); world.hurt(p, BREACH.toss, 'cold'); world.say(p, 'Розлом викинув тебе назовні'); } else out(p, 3); } for (const p of world.away.values()) expel(world, p);
  for (const [id, l] of world.loot) if (inPocket(l.x)) { if (l.spot >= 0) world.loot.delete(id); else { out(l, 4); l.y += 0.02; Object.assign(l, { vx: 0, vy: 0, vz: 0 }); } }
  for (const z of world.zombies) if (inPocket(z.x)) out(z, 4); world.animals = world.animals.filter((a) => !inPocket(a.x)); world.fires = world.fires.filter((f) => !inPocket(f.x)); for (const p of [...world.players.values(), ...world.away.values()]) for (const g of p.graves ?? []) if (inPocket(g.x)) Object.assign(g, { x: Math.round(b.x), z: Math.round(b.z) });
  // Номери речей цього світу більше нікому не потрібні
  const old = (id) => typeof id === 'number' && isPocket(Math.floor(id / STEP)); for (const S of [world.broken, world.doors, world.mended, world.boxes]) for (const id of [...S.keys()]) if (old(id)) S.delete(id); const L = world.life; for (const id of [...L.taken.keys()]) if (old(id)) L.taken.delete(id); for (const ci of [...L.seen]) if (isPocket(ci)) L.seen.delete(ci); for (const ci of [...L.active.keys()]) if (isPocket(ci)) L.active.delete(ci);
  for (const k of [...world.picked.keys()]) if (isPocket(Math.floor(+`${k}`.replace(/^\D+/, '') / STEP))) world.picked.delete(k);
  world.emit({ type: 'breach', do: 'shut', x: b.x, y: b.y, z: b.z, far: true });
}
/** Гравець, що вийшов із гри всередині або вернувся вже після закриття, опиняється коло порталу. */
export function expel(world, p) { if (!inPocket(p.x) || !world.breach) return; const e = exitOf(world, false); Object.assign(p, { x: e.x, y: e.y, z: e.z, yaw: e.yaw, vx: 0, vy: 0, vz: 0, on: null }); delete p.sit; if (world.breach.phase === 'open' && [...allItems(p)].some((i) => own(world, i))) closing(world); }

// ---------- Корінь Каменя ----------
export const litOf = (b) => EPOCHS.reduce((n, _, i) => n + (b.lit >> i & 1), 0);
const allLit = (b) => litOf(b) === EPOCHS.length;
/** Камінь пам'яті під руками: чи він ще мовчить. */
export const memoOpen = (world, i) => world.breach?.kind === 'root' && world.breach.phase === 'open' && !(world.breach.lit >> i & 1);
export function touchMemo(world, p, i) { if (!memoOpen(world, i)) return; p.action = { type: 'memo', i, t: 0, dur: BREACH.touch, label: 'Слухаю камінь' }; }
export function finishMemo(world, p, { i }) {
  const b = world.breach, e = EPOCHS[i]; if (!e || !memoOpen(world, i)) return; b.lit |= 1 << i; const n = litOf(b), c = at(e, 'root'); world.say(p, `${e.name}. ${e.text}`); world.emit({ type: 'breach', do: 'memo', i, x: c.x, y: world.map.terrain.height(c.x, c.z) + 1.4, z: c.z });
  for (const q of world.players.values()) if (inPocket(q.x)) world.say(q, n < EPOCHS.length ? `Відгукнулося каменів: ${n} з ${EPOCHS.length}` : 'Усі пам\'яті зійшлися. Під Коренем проступило Серце Каменя'); if (n === EPOCHS.length && !b.heart) layHeart(world);
}
/** Чи прикрито гравця від Кореня: між ними на рівні грудей є щось тверде. */
export function rootShelter(world, p) {
  const dx = POCKET.root - p.x, dz = -p.z, d = Math.hypot(dx, dz), l = Math.min(24, d - TRUNK - 0.6); if (l < 0.5) return false; const y = p.y + (p.prone ? 0.3 : p.crouched ? 0.75 : 1.15); return !world.map.col.clear(p.x, y, p.z, p.x + dx / d * l, y, p.z + dz / d * l);
}
function stepRoot(world, b, dt) {
  const was = b.beat; b.beat -= dt; if (![...world.players.values()].some((p) => inPocket(p.x))) { if (b.beat < BREACH.warn + 1) b.beat = BREACH.beat; return; } const c = { x: POCKET.root, z: 0, y: world.map.terrain.height(POCKET.root, 0) + 6 };
  if (was > BREACH.warn && b.beat <= BREACH.warn) world.emit({ type: 'breach', do: 'warn', ...c }); if (b.beat > 0) return; b.beat = BREACH.beat - litOf(b) * BREACH.faster; world.emit({ type: 'breach', do: 'beat', ...c });
  for (const p of world.players.values()) if (p.alive && inPocket(p.x) && !rootShelter(world, p)) { const k = 1 - Math.min(1, Math.hypot(p.x - c.x, p.z) / 150); p.stamina = Math.min(p.stamina, 15); world.hurt(p, BREACH.blow[0] + (BREACH.blow[1] - BREACH.blow[0]) * k, 'root'); if (!p.toldRoot) { p.toldRoot = true; world.say(p, 'Корінь б\'є хвилею. Почуєш гул, стань за камінь, стіну чи корінь, щоб закрили тебе від нього'); } }
}

export function stepBreach(world, dt) {
  if (!world.life || world.replica) return; const b = world.breach;
  if (!b) { if (world.players.size && (world.breachIn = (world.breachIn ?? BREACH.wait) - dt) < 0) { world.breachIn = 20; openBreach(world); } return; }
  if (b.phase === 'open' && b.end) { closing(world, b.end); delete b.end; } // b.end: хтось закрив його ззовні (Ліквідатори в aims.js, завдання seal у tasks.js)
  if (b.phase === 'shut') { if (world.storm.n >= b.next && world.players.size && (world.breachIn = (world.breachIn ?? 0) - dt) < 0) { world.breachIn = 20; openBreach(world); } return; }
  if (b.kind === 'root') stepRoot(world, b, dt);
  const g = gateNear(world, b.kind === 'root' ? POCKET.root : POCKET.x), low = Math.ceil(b.t);
  for (const p of world.players.values()) {
    if (p.warp > 0) { p.warp -= dt; continue; } if (!p.alive || p.vehicle !== null || p.ride || p.room || p.cheat?.fly) continue; const into = !inPocket(p.x), o = into ? b : g, dx = p.x - o.x, dz = p.z - o.z; if (dx * dx + dz * dz > BREACH.reach ** 2 || Math.abs(p.y - o.y) > 3) continue;
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw); if (Math.abs(dx * s + dz * c) > 0.55) continue; // портал пласкою стіною: торкнутися треба самої тріщини
    const no = hindered(p); if (no) { if (!((p.warpSay ?? -1) > world.ticks)) { p.warpSay = world.ticks + 4; world.say(p, no); } continue; }
    pass(world, p, into); if (into) world.say(p, b.phase === 'closing' ? 'Цей світ уже розпадається' : b.kind === 'root' ? `Корінь Каменя. Тут лежать уламки всіх часів. Торкнися шести каменів пам'яті, а коли загуде, ховайся${b.lit ? `. Відгукнулося ${litOf(b)} з 6` : ''}` : 'Тут усе завмерло. Холод забирає тепло, у хатах тепліше'); else if (b.phase === 'open' && [...allItems(p)].some((i) => own(world, i))) closing(world);
  }
  if (world.breach.phase === 'closing') { b.t -= dt; for (const k of [30, 10]) if (low > k && Math.ceil(b.t) <= k) for (const p of world.players.values()) if (inPocket(p.x)) world.say(p, `До закриття ${k} секунд`); if (b.t <= 0) shut(world); return; }
  if ((b.look = (b.look ?? 5) - dt) < 0) { b.look = 5; if (b.heart && !heartLives(world)) { b.heart = false; if ([...world.players.values()].some((p) => inPocket(p.x))) layHeart(world); } }
}
