import { GUARD } from './config.js';
import { homeAt, useFort, within } from './base.js';
import { takeItem } from './inventory.js';

/*
 * Захист дому: охоронний пристрій (fort ward) і кодові замки на дверях, воротах і скрині (f.lock, f.code, f.pals).
 * Пристрій робить дім із подвір'ям (GUARD.ring метрів довкола хати, або саму квартиру) приватним: чужий не може зайти, заїхати, відчинити, узяти чи розбити шибку, зомбі й звірі теж лишаються за межею.
 * Дорога попри хату вільна. Свої: господар і h.mates. Друг стає своїм, коли набере код пристрою; код знає лише сервер (HIDE у host.js).
 * hold() виконується і на екрані гравця онлайн, тому нічого випадкового. Дія lock: { id, do: try | set | off | kick, code, who }.
 */
export const LOCKABLE = ['door', 'gate', 'chest'];
export const kin = (h, p) => h.owner === p.id || h.mates.includes(p.id);
export const wardOf = (world, h) => world.forts.find((f) => f.kind === 'ward' && f.home === h.id) ?? null;
/** Чи належить точка до території дому. m: на скільки метрів далі за межу. */
export function claims(world, h, x, y, z, m = 0) {
  if (h.unit) return within(h, x, y, z, GUARD.room + m); if (!within(h, x, y, z, GUARD.ring + m)) return false;
  return within(h, x, y, z, 0.3) || (!world.map.isRoad(x, z) && !world.homes.some((o) => o !== h && within(o, x, y, z, 0.3)));
}
/** Чия приватна територія не пускає сюди цього гравця, або null. */
export const closed = (world, p, x, y, z, m = 0) => world.homes.find((h) => !(p?.gear && kin(h, p)) && claims(world, h, x, y, z, m) && wardOf(world, h)) ?? null;
/** Чи відчинить він ці двері, ворота, скриню. */
export const passes = (world, p, f, h = world.homes.find((q) => q.id === f.home)) => !h || kin(h, p) || (!wardOf(world, h) && (!f.lock || !!f.pals?.includes(p.id)));
/** Що питати в чужого: код пристрою, а як його нема, то самого замка. */
export const askAt = (world, f) => { const h = world.homes.find((q) => q.id === f.home); return (h && wardOf(world, h)) ?? f; };
/** Межа поруч із чужим: щоб набрати код, стоячи за нею. */
export function gateway(world, p) { const h = world.homes.length ? closed(world, p, p.x, p.y, p.z, 1.4) : null; return h && wardOf(world, h); }

const told = new WeakMap(), since = (world, o, key, wait) => { const m = told.get(o) ?? told.set(o, {}).get(o), t = world.ticks ?? 0; if (m[key] !== undefined && t - m[key] < wait && t >= m[key]) return false; m[key] = t; return true; };
const owner = (h) => h.names?.[h.owner];
const warn = (world, p, h) => { if (world.replica || !since(world, p, `no${h.id}`, 5)) return; world.say(p, `Приватна територія${owner(h) ? `: ${owner(h)}` : ''}. Далі не пускає охоронний пристрій`); world.emit({ type: 'buzz', x: p.x, y: p.y + 0.6, z: p.z }); };
/** Після кроку: чужий, що був за межею, там і лишається, але вздовж неї йде вільно. o: сам гравець або його авто, x, z: звідки він ішов. */
export function hold(world, p, o, x, z) {
  for (const h of world.homes) {
    if (kin(h, p) || !claims(world, h, o.x, o.y, o.z) || claims(world, h, x, o.y, z) || !wardOf(world, h)) continue;
    if (!claims(world, h, o.x, o.y, z)) { o.z = z; o.vz = 0; } else if (!claims(world, h, x, o.y, o.z)) { o.x = x; o.vx = 0; } else { o.x = x; o.z = z; o.vx = o.vz = 0; }
    if (o !== p) { o.vx = o.vz = 0; o.w = 0; o.speed = 0; } warn(world, p, h);
  }
}
/** Чи тримає пристрій цю шибку або річ від удару. by: хто б'є. */
export const shielded = (world, o, by) => world.homes?.length > 0 && !!closed(world, by, o.x, o.y - 1, o.z);

/** Найближче місце за межею. far: не далі ніж. */
function edge(world, h, q, far) {
  const m = (h.unit ? GUARD.room : GUARD.ring) + 0.06; let at = null, bd = far;
  for (const r of h.rects) for (const [x, z] of [[r.minX - m, q.z], [r.maxX + m, q.z], [q.x, r.minZ - m], [q.x, r.maxZ + m]]) { const d = Math.hypot(x - q.x, z - q.z); if (d < bd && !claims(world, h, x, q.y, z)) { bd = d; at = [x, z]; } } return at;
}
export function stepGuard(world, dt) {
  const list = world.homes.filter((h) => wardOf(world, h)); world.free ??= new Map();
  for (const h of list) { const R = h.rects[0]; for (const l of [world.zombies, world.animals]) for (const q of l) if (q.state !== 'dead' && Math.abs(q.x - R.minX) < 70 && Math.abs(q.z - R.minZ) < 70 && claims(world, h, q.x, q.y, q.z)) { const at = edge(world, h, q, h.unit ? 1.2 : 40); if (at) [q.x, q.z] = at; } }
  if ((world.guardIn = (world.guardIn ?? 0) - dt) > 0) return; world.guardIn = 0.5;
  for (const p of world.players.values()) {
    if (!p.alive) continue; const h = list.length ? closed(world, p, p.x, p.y, p.z) : null; if (!h) { if (p.vehicle === null) world.free.set(p.id, { x: p.x, y: p.y, z: p.z }); }
    else { // стояв усередині, коли пристрій увімкнули, або вийшов з гри тут
      if (p.vehicle !== null) world.leaveCar(p); const e = h.unit ? null : edge(world, h, p, 60), f = world.free.get(p.id), at = e ? { x: e[0], y: world.map.terrain.height(...e) + 0.05, z: e[1] } : f && !closed(world, p, f.x, f.y, f.z) ? f : world.life ? world.zoneSpawn() : null;
      if (at) Object.assign(p, { x: at.x, y: at.y ?? world.map.terrain.height(at.x, at.z), z: at.z, vx: 0, vy: 0, vz: 0, climb: null, action: null }); warn(world, p, h);
    }
    for (const q of list) if (!kin(q, p) && claims(world, q, p.x, p.y, p.z, GUARD.near) && since(world, q, `at${p.id}`, GUARD.tell)) for (const o of world.players.values()) if (kin(q, o)) { world.say(o, `Охоронний пристрій: біля дому чужий${p.name ? `, ${p.name}` : ''}`); world.emit({ type: 'geiger', player: o.id }); }
  }
}

const befriend = (h, p) => { if (!kin(h, p)) h.mates.push(p.id); (h.names ??= {})[p.id] = p.name ?? 'Друг'; };
/** Друг відчинив скриню незамкненого дому або набрав код. */
export function welcome(world, p, h) { befriend(h, p); world.say(p, 'Тепер це і твій дім: після смерті можна повернутися сюди'); }

export function lockAct(world, p, a) {
  const f = world.forts.find((q) => q.id === a.id), h = f && world.homes.find((q) => q.id === f.home); if (!h || p.vehicle !== null || (f.kind !== 'ward' && !LOCKABLE.includes(f.kind))) return;
  const ward = f.kind === 'ward', near = Math.hypot(f.x - p.x, f.z - p.z) < 5 && Math.abs(f.y - p.y) < 3.5, back = (ok, why) => { world.say(p, why); world.emit({ type: 'locked', player: p.id, id: f.id, ok, x: p.x, y: p.y + 1.2, z: p.z }); }, code = /^\d{4}$/.test(a.code ?? '') ? a.code : null;
  if (a.do === 'try') {
    if (passes(world, p, f, h) || (!ward && !near) || (ward && !near && !claims(world, h, p.x, p.y, p.z, 2.5))) return; if (!f.code) return back(false, 'Код ще не встановлено. Впустити може лише господар');
    const T = (f.tries ??= {})[p.id] ??= { n: 0, t: -1e9 }, now = world.ticks ?? 0; if (now < T.t) return back(false, `Замок мовчить. Зачекай ${Math.ceil(T.t - now)} с`);
    if (code !== f.code) { if (++T.n % GUARD.tries === 0) { T.t = now + GUARD.wait; world.emit({ type: 'buzz', x: f.x, y: f.y + 1, z: f.z, loud: true }); world.noise(f.x, f.z, GUARD.noise, p); return back(false, `Код не той. Замок заблоковано на ${GUARD.wait} с`); } return back(false, 'Код не той'); }
    delete f.tries[p.id]; if (ward) { back(true, 'Код прийнято'); return welcome(world, p, h); } (f.pals ??= []).push(p.id); (h.names ??= {})[p.id] = p.name ?? 'Друг'; back(true, 'Код прийнято: замок тебе запам\'ятав'); if (f.kind !== 'chest' || !f.open) useFort(world, p, f); return;
  }
  if (!kin(h, p) || !near) return;
  if (a.do === 'set') {
    if (!code) return back(false, 'Код це чотири цифри'); if (ward ? h.owner !== p.id : false) return back(false, 'Код пристрою міняє лише господар'); const first = !ward && !f.lock; if (first && !takeItem(p, 'codelock', 1)) return back(false, 'Потрібен кодовий замок');
    f.code = code; f.lock = true; f.pals = []; delete f.tries; if (first) world.tidy(p); return back(true, first ? 'Кодовий замок стоїть. Свої відчиняють без коду' : ward ? 'Код пристрою змінено. Назви його тим, кого пускаєш' : 'Код змінено: хто знав старий, введе новий');
  }
  if (a.do === 'off' && f.lock) { delete f.lock; delete f.code; delete f.pals; delete f.tries; if (!ward) world.giveOrDrop(p, world.make('codelock')); return back(true, ward ? 'Код прибрано: нових друзів пристрій не впустить' : 'Замок знято'); }
  if (a.do === 'kick' && h.owner === p.id && a.who !== p.id) { h.mates = h.mates.filter((q) => q !== a.who); for (const q of world.forts) if (q.home === h.id && q.pals) q.pals = q.pals.filter((w) => w !== a.who); world.say(p, `${h.names?.[a.who] ?? 'Гравець'} більше не має доступу. Зміни код, якщо його знають`); }
}
/** Дім, у якому стоїть гравець, коли він свій: для вікна замка. */
export const homeHere = (world, p) => { const h = homeAt(world, p.x, p.y, p.z, 1); return h && kin(h, p) ? h : null; };
