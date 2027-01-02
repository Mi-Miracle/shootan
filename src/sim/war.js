import { CAMP, DUTY, WAR, HIRE, POINTS } from './config.js';
import { CLAIM, flagOf, pointFor } from './points.js';
import { makeFire } from './camp.js';
import { HAVENS, havenAt } from './haven.js';
import { AIM, aim, arrived, done, rush, stepEchoes } from './aims.js';
import { FACTIONS, SETTLED } from './factions.js';
import { SIDES, SQUADS, baseOf, muster, roomy } from './people.js';
import { clamp } from './rng.js';
import { sideOf } from './radio.js';

/*
 * Зона живе своїм життям. Загони фракцій ходять усією мапою незалежно від гравця: у своїх справах (цілі за лором в aims.js), у патруль, по здобич, у гості до своїх, брати чужі табори, а ночують біля вогню.
 * Далеко від гравців загін це один запис у world.war.groups { id, side, n, x, z, goal, path, stay }: іде дорогами (Atlas), б'ється кістьми (clash). Ближче за WAR.show він стає живими людьми (muster),
 * і далі все вирішує справжній бій; хто вцілів, той піде далі. Табори SQUADS переходять з рук у руки: world.war.camps { ключ: { side, n, t } }.
 * Новини (war.news) чує рація на хвилі мандрівників, їх же розповідають зустрічні.
 */
const STEP = 256;
/** Груба мапа прохідності: клітинка 256 м, дороги дешевші, вода лише мостом. Спільна для всіх світів на тій самій мапі. */
class Atlas {
  constructor(map) {
    this.map = map; const N = (this.n = map.n), T = map.terrain, H = N * STEP / 2, m = N * 2 + 1, rough = T.rough(m); this.half = H; this.cost = new Float32Array(N * N).fill(1.6); this.at = new Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, mid = rough[(j * 2 + 1) * m + i * 2 + 1]; let wet = 0; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) if (rough[(j * 2 + b) * m + i * 2 + a] < 1.4) wet++; this.at[k] = [(i + 0.5) * STEP - H, (j + 0.5) * STEP - H]; if (mid < 1.4 || wet > 2) this.cost[k] = Infinity; else if (wet) this.cost[k] = 6; }
    for (const r of map.roads) if (r.kind !== 'rail' && !r.late) for (const [x, z] of r.pts) { const k = this.key(x, z), c = this.at[k]; this.cost[k] = r.kind === 'dirt' ? 0.75 : 0.6; const old = c.road; if (!old || Math.hypot(x - c.mx, z - c.mz) < old) Object.assign(c, { road: Math.hypot(x - ((k % N + 0.5) * STEP - H), z - ((Math.floor(k / N) + 0.5) * STEP - H)), mx: (k % N + 0.5) * STEP - H, mz: (Math.floor(k / N) + 0.5) * STEP - H, 0: x, 1: z }); }
  }
  key(x, z) { const f = (v) => clamp(Math.floor((v + this.half) / STEP), 0, this.n - 1); return f(z) * this.n + f(x); }
  dry(x, z) { return this.cost[this.key(x, z)] < 50; }
  path(x, z, X, Z) {
    const N = this.n, a = this.key(x, z), b = this.key(X, Z); if (this.cost[b] === Infinity) return null; if (a === b) return [[X, Z]]; const G = new Map([[a, 0]]), from = new Map(), open = [[0, a]], done = new Set(), bi = b % N, bj = (b / N) | 0; let guard = 0;
    while (open.length && guard++ < 5000) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [, c] = open[m]; open[m] = open.at(-1); open.pop(); if (done.has(c)) continue; done.add(c);
      if (c === b) { const out = [[X, Z]]; for (let k = from.get(c); k !== undefined && k !== a; k = from.get(k)) out.push([this.at[k][0], this.at[k][1]]); return out.reverse(); }
      const i = c % N, j = (c / N) | 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const p = i + u, q = j + v; if ((!u && !v) || p < 0 || q < 0 || p >= N || q >= N) continue; const k = q * N + p, w = this.cost[k]; if (w === Infinity || done.has(k)) continue; if (u && v && (this.cost[j * N + p] === Infinity || this.cost[q * N + i] === Infinity)) continue; const g = G.get(c) + w * (u && v ? 1.414 : 1); if (g < (G.get(k) ?? Infinity)) { G.set(k, g); from.set(k, c); open.push([g + Math.hypot(p - bi, q - bj) * 0.6, k]); } }
    }
    return null;
  }
}
const atlases = new WeakMap();
export const atlasOf = (map) => atlases.get(map) ?? atlases.set(map, new Atlas(map)).get(map);

/** Табір із теперішнім господарем (null: порожній). Екран гравця онлайн знає лише world.camps. */
export const campOf = (world, key) => { const s = SQUADS.find((q) => q.key === key), c = world.camps?.[key]; return { ...s, side: c === undefined ? s.side : c }; };
const owners = (world) => { world.camps = Object.fromEntries(Object.entries(world.war.camps).map(([k, c]) => [k, c.side])); };
/** Скільки людей зараз у таборі. */
export const garrison = (world, s) => { const c = world.war?.camps[s.key]; return !c?.side ? 0 : Math.max(0, (c.n ?? s.n) - (world.life?.fallen.get(s.key)?.length ?? 0)); };
/** Ватажок сидить лише у своєму таборі. */
const HOLY = { has: (key) => SQUADS.some((s) => s.key === key && s.boss) };

export function makeWar(world, rng) {
  const W = { camps: Object.fromEntries(SQUADS.map((s) => [s.key, { side: s.side, n: s.n, t: 0 }])), groups: [], news: [], id: 0, next: 0 }; for (const [side, n] of Object.entries(WAR.groups)) for (let i = 0; i < n; i++) enlist(world, W, side, rng, true); return W;
}
/** Новий загін виходить зі свого табору або, на початку гри, вже десь у дорозі. */
function enlist(world, W, side, r, scattered = false) {
  const A = atlasOf(world.map), homes = side === 'stone' ? [baseOf(world, side)] : SQUADS.filter((s) => W.camps[s.key].side === side), pl = world.map.places.filter((q) => q.name); let x, z;
  for (let i = 0; i < 30; i++) { const s = !scattered && homes.length ? r.pick(homes) : r.chance(0.35) && homes.length ? r.pick(homes) : r.pick(pl), a = r.range(0, 6.283), d = scattered ? r.range(200, 1500) : r.range(30, 90); x = s.x + Math.cos(a) * d; z = s.z + Math.sin(a) * d; if (A.dry(x, z) && Math.abs(x) < A.half - 300 && Math.abs(z) < A.half - 300 && Math.hypot(x - HAVENS[0].start.x, z - HAVENS[0].start.z) > 500 && world.farFromPlayers(x, z, 380)) break; }
  const g = { id: ++W.id, side, n: r.int(...WAR.size[side]), x, z, goal: 'rest', path: null, stay: r.range(0, 0.5), luck: 0 }; W.groups.push(g); return g;
}

const NIGHT = (world) => world.hour > 21 || world.hour < 5;
/** Куди тепер. */
function choose(world, W, g, r) {
  const A = atlasOf(world.map), camps = SQUADS.map((s) => ({ s, c: W.camps[s.key], d: Math.hypot(s.x - g.x, s.z - g.z) })), mine = camps.filter((q) => q.c.side === g.side).sort((a, b) => a.d - b.d), foes = camps.filter((q) => q.c.side !== g.side && !HOLY.has(q.s.key) && (!q.c.side || SIDES[g.side].foes.includes(q.c.side)) && q.d < WAR.trip * 2).sort((a, b) => a.d - b.d);
  const set = (goal, x, z, to = null) => { const path = A.path(g.x, g.z, x, z); if (!path) return false; Object.assign(g, { goal, to, path, stay: 0, gx: x, gz: z }); return true; }, near = (q, m) => [q.x + r.range(-m, m), q.z + r.range(-m, m)];
  if (g.order) { const s = SQUADS.find((q) => q.key === g.order); if (W.camps[g.order].side !== g.side && set('raid', s.x, s.z, s.key)) return; g.order = null; }
  if (g.hired && world.time > g.until) { news(world, `${NAME[g.side]} відпрацювали на «Меридіана» і знову самі по собі`, g.x, g.z); delete g.hired; delete g.until; delete g.job; }
  done(world, W, g, (t, x, z) => news(world, t, x, z)); if (g.job && hired(world, g, set)) return; if (!g.haul && !g.inside && g.n > 1 && CLAIM.includes(g.side) && r.chance(POINTS.go * (g.hired ? 1.6 : 1))) { const q = pointFor(world, g, r); if (q && set('point', q.x + r.range(-2, 2), q.z + r.range(-2, 2), q.id)) return; } if (!NIGHT(world) || g.haul || g.side === 'stone' || g.side === 'bandit') { if (aim(world, W, g, r, set)) return; }
  const calm = SETTLED.has(g.side); if (g.n < WAR.size[g.side][0] + 1 && mine.length && r.chance(0.35) && set('home', ...near(mine[0].s, 40), mine[0].s.key)) return;
  const empty = foes.find((q) => !q.c.side || !garrison(world, q.s)); if (!calm && empty && g.n > 1 && r.chance(0.5) && set('raid', empty.s.x, empty.s.z, empty.s.key)) return;
  if (!calm && g.n >= 3 && foes.length && r.chance(WAR.raid)) { const q = foes[r.int(0, Math.min(2, foes.length - 1))]; if (set('raid', q.s.x, q.s.z, q.s.key)) { const pal = W.groups.filter((o) => o !== g && o.side === g.side && !o.live && o.goal !== 'raid' && Math.hypot(o.x - g.x, o.z - g.z) < 3500).slice(0, 2); for (const o of pal) { const p = A.path(o.x, o.z, q.s.x, q.s.z); if (p) Object.assign(o, { goal: 'raid', to: q.s.key, path: p, stay: 0, gx: q.s.x, gz: q.s.z }); } return; } }
  if ((g.side === 'loner' || g.side === 'tuty') && r.chance(0.2)) { const h = HAVENS[0]; if (Math.hypot(h.x - g.x, h.z - g.z) < 9000 && set('trade', h.x + r.pick([-1, 1]) * (h.r + 14), h.z + r.range(-12, 12))) return; }
  for (let i = 0; i < 12; i++) { // місця поруч: у села й на заводи по здобич, у поле на полювання
    const pl = world.map.places.filter((q) => { const d = Math.hypot(q.x - g.x, q.z - g.z); return d < WAR.trip && d > 200; }), q = pl.length && r.chance(0.75) ? r.pick(pl) : { x: g.x + r.range(-2000, 2000), z: g.z + r.range(-2000, 2000), r: 60, wild: true }, [x, z] = near(q, Math.min(q.r, 150)); if (Math.abs(x) > A.half - 260 || Math.abs(z) > A.half - 260 || havenAt(world.map, x, z, 30)) continue;
    if (camps.some((k) => k.c.side && k.c.side !== g.side && SIDES[g.side].foes.includes(k.c.side) && Math.hypot(k.s.x - x, k.s.z - z) < 260)) continue; if (set(q.wild ? 'hunt' : 'loot', x, z)) return;
  }
  g.stay = 0.5; g.goal = 'rest';
}
const GOAL = { point: 'ідуть на точку', rob: 'перехоплюють чужу здобич', raid: 'ідуть брати', loot: 'шукають здобич', hunt: 'полюють', trade: 'ідуть торгувати', home: 'вертаються до своїх', rest: 'відпочивають', camp: 'стали на ночівлю', ...AIM };
export const goalWord = (g) => GOAL[g.goal] ?? GOAL.rest;

/** Сторона словом: хто й кого. Слова завжди в множині. */
const NAME = Object.fromEntries(Object.entries(FACTIONS).map(([k, F]) => [k, F.they])), OF = Object.fromEntries(Object.entries(FACTIONS).map(([k, F]) => [k, F.them])), did = (side, many) => `${NAME[side]} ${many}`, big = (s) => s.replace(/^[«]?./, (c) => c.toUpperCase());
/** Новина для рації й розмов. */
export function news(world, text, x, z) { const W = world.war; if (W.news.some((q) => q.text === text && world.time - q.t < 6)) return; W.news.push({ t: world.time, text, x: Math.round(x), z: Math.round(z) }); if (W.news.length > WAR.news) W.news.shift(); }
const placeName = (world, x, z) => { const q = world.map.places.filter((p) => p.name).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; return q.name.replace(/ \(.+\)/, ''); };

/** Бій далеко від гравців: кожен удар за чисельністю, вишколом і випадком. Повертає втрати [a, b]. */
function clash(r, aSide, a, bSide, b, wall = 1) {
  const pa = SIDES[aSide].skill, pb = SIDES[bSide].skill * wall, A0 = a, B0 = b; for (let i = 0; i < 40 && a > 0 && b > 0; i++) { if (r.chance(a * pa / (a * pa + b * pb))) b--; else a--; if (a <= A0 * 0.3 || b <= B0 * 0.25 && wall === 1) break; } return [A0 - a, B0 - b];
}
/** Табір узято. */
export function take(world, key, side, n) {
  const W = world.war, s = SQUADS.find((q) => q.key === key), was = W.camps[key].side; W.camps[key] = { side, n: clamp(n, 1, s.n), t: world.time }; world.life?.fallen.delete(key); if (was !== side) news(world, `${s.name}: тепер тут ${NAME[side]}${was ? `, ${OF[was]} вибито` : ''}`, s.x, s.z);
  for (const p of world.players.values()) for (const t of p.tasks ?? []) { if (t.kind === 'raid' && t.squad === key && side === t.side) t.got = 1; if (t.kind === 'clear' && t.squad === key && side !== (t.foe ?? 'bandit')) t.got = t.n; }
  owners(world); world.emit({ type: 'camp', key, side, x: s.x, z: s.z, far: true });
}
/** Нікого зі сторожі не лишилося: табір порожній, поки хтось не прийде. */
function fallen(world, s) { const c = world.war.camps[s.key]; if (!c.side) return; news(world, `${s.name}: ${OF[c.side]} розбито, місце порожнє`, s.x, s.z); world.war.camps[s.key] = { side: null, n: 0, t: world.time }; world.life?.fallen.delete(s.key); owners(world); for (const p of world.players.values()) for (const t of p.tasks ?? []) if (t.kind === 'clear' && t.squad === s.key) t.got = t.n; }

/** Члени загону, що зараз живі у світі. */
const alive = (world, key) => world.zombies.filter((z) => z.squad?.key === key && z.state !== 'dead');
function show(world, g) {
  const s = { key: `g${g.id}`, side: g.side, kind: 'walk', x: g.x, z: g.z, n: g.n, way: 0, group: g }; const n = muster(world, s, g.escort ? 0 : 90); if (!n) return false; g.live = true; const l = alive(world, s.key), S = l[0].squad; S.group = g; S.raid = g.goal === 'raid'; g.n = n; for (const z of l) { z.meds = world.rng.int(0, 2); z.nades = world.rng.chance(SETTLED.has(g.side) ? 0.1 : 0.3) ? 1 : 0; } return true;
}
/** Куди загонові йти тепер: наступна точка шляху; для людей на екрані. */
export function march(world, S, z) {
  const g = S.group; if (!g) return null; if (g.stay > 0) return { rest: true, x: g.sx ?? g.x, z: g.sz ?? g.z }; const l = alive(world, S.key), lead = l[0] ?? z; g.x = lead.x; g.z = lead.z; if (g.escort && !guarded(world, g)) return { rest: true, x: g.sx ?? (g.sx = lead.x), z: g.sz ?? (g.sz = lead.z) }; if (g.escort) { delete g.sx; delete g.sz; }
  while (g.path?.length && Math.hypot(g.path[0][0] - lead.x, g.path[0][1] - lead.z) < 7) g.path.shift(); if (!g.path?.length) { arrive(world, g); return march2(g); }
  if (z !== lead && Math.hypot(z.x - lead.x, z.z - lead.z) > 14) return { x: lead.x, z: lead.z, hurry: true }; if (z === lead && (g.lag ?? 0) < world.ticks && l.some((q) => { const d = Math.hypot(q.x - z.x, q.z - z.z); return d > 22 && d < 60; })) { if (g.lag && world.ticks - g.lag > 12) g.lag = world.ticks + 40; else { g.lag ??= world.ticks; return { x: z.x, z: z.z }; } } /* чекає відсталих, але не довго */ return { x: g.path[0][0], z: g.path[0][1] };
}
/** Супровід: загін іде лише тоді, коли хтось із тих, хто взявся, поруч. */
const guarded = (world, g) => [...world.players.values()].some((p) => p.alive && p.tasks?.some((t) => t.gid === g.id) && Math.hypot(p.x - g.x, p.z - g.z) < DUTY.lag);
/** Живі тіла загону зникають з очей, запис лишається. */
const hide = (world) => (g) => { world.zombies = world.zombies.filter((z) => z.squad?.key !== `g${g.id}` || z.state === 'dead'); g.live = false; };
const march2 = (g) => ({ rest: g.stay > 0, x: g.sx ?? g.x, z: g.sz ?? g.z });
function arrive(world, g) {
  const W = world.war, r = world.rng; g.path = null; g.sx = g.x; g.sz = g.z; g.stay = r.range(0.4, 1.6);
  if (g.escort) { for (const p of world.players.values()) for (const t of p.tasks ?? []) if (t.gid === g.id) t.got = 1; g.escort = false; g.goal = 'rest'; return; } const own = arrived(world, g, hide(world)); if (own !== null) { g.stay = own; return; }
  if (g.goal === 'raid') { const s = SQUADS.find((q) => q.key === g.to), c = W.camps[g.to]; if (g.live) { g.stay = 0.2; if (!alive(world, g.to).length && (!c.side || garrison(world, s) === 0 || c.side === g.side || world.map.chunkAt?.(s.x, s.z))) settle(world, g, s); } else if (c.side === g.side || !garrison(world, s)) settle(world, g, s); return; }
  if (g.goal === 'home' && !g.live) { const c = W.camps[g.to]; if (c?.side === g.side && g.n < WAR.size[g.side][1]) g.n++; } if (g.goal === 'loot') g.luck++; if (NIGHT(world)) { g.goal = 'camp'; g.stay = (29 - world.hour) % 24 || 1; }
}
/** Загін лишається в таборі: частина стає залогою. */
function settle(world, g, s) {
  const W = world.war, own = W.camps[s.key].side === g.side, stay = Math.min(g.n, s.n); if (!own) take(world, s.key, g.side, stay); g.order = null; if (own) { g.stay = 0.5; return; }
  if (g.live) for (const [i, z] of alive(world, `g${g.id}`).entries()) if (i < stay) { const S = world.zombies.find((q) => q.squad?.key === s.key && q.squad.kind === 'camp' && q.state !== 'dead')?.squad ?? (g.post ??= { key: s.key, side: g.side, kind: 'camp', x: s.x, z: s.z, n: s.n, tx: s.x, tz: s.z, next: 0, foes: new Set() }); z.squad = S; z.no = i; z.homeX = s.x + Math.cos(i * 2.1) * 4; z.homeZ = s.z + Math.sin(i * 2.1) * 4; }
  g.n -= stay; if (g.n <= 0) W.groups = W.groups.filter((q) => q !== g);
}

/** Крок життя Зони. */
export function stepWar(world, dt) {
  const W = world.war; if (!W || world.replica) return; if ((world.warIn = (world.warIn ?? 0) - dt) > 0) return; const s = WAR.every; world.warIn += s; if (world.warIn < 0) world.warIn = 0; const r = world.rng, h = world.time - (world.warAt ?? world.time); world.warAt = world.time; const calm = world.storm.phase === 'calm', ps = [...world.players.values()], dist = (g) => ps.reduce((m, p) => Math.min(m, Math.hypot(p.x - g.x, p.z - g.z)), Infinity), A = atlasOf(world.map); let busy = 0;
  const skip = h > 0.06 ? h / 0.0067 : 1; // проспали ніч: далекі загони пройшли свою дорогу
  rush(world, W, (g, goal, x, z) => { const path = A.path(g.x, g.z, x, z); if (path) Object.assign(g, { goal, to: null, path, stay: 0, gx: x, gz: z }); }); toPoints(world, W, A, r); stepEchoes(world);
  for (const g of [...W.groups]) {
    if (g.live) { // живі люди: лічимо, хто лишився
      const l = alive(world, `g${g.id}`); if (l.length) { g.n = l.length; g.x = l[0].x; g.z = l[0].z; } else { if (world.zombies.some((z) => z.squad?.key === `g${g.id}`) || g.n) { W.groups = W.groups.filter((q) => q !== g); continue; } }
      if (g.stay > 0 && !l.some((z) => z.state === 'chase')) { g.stay -= h; if (g.stay <= 0) choose(world, W, g, r); if (g.goal === 'camp' && !g.fire && calm) hearth(world, g, l); } if (!g.path && g.stay <= 0) choose(world, W, g, r); if (l[0]) l[0].squad.raid = g.goal === 'raid';
      if (l.length && dist(g) > WAR.hide) { world.zombies = world.zombies.filter((z) => z.squad?.key !== `g${g.id}` || z.state === 'dead'); g.live = false; } continue;
    }
    if (g.escort) { if (!ps.some((p) => p.tasks?.some((t) => t.gid === g.id))) { g.escort = false; g.stay = 0.1; } else if (Math.hypot(g.x - g.gx, g.z - g.gz) < 30) { arrive(world, g); continue; } else if (dist(g) > WAR.show) continue; } const d = dist(g); if (d < WAR.show && !g.inside && (g.escort || d > 95) && world.map.chunkAt(g.x, g.z) && !world.fast && busy < 1) { busy++; if (show(world, g)) continue; }
    if (g.stay > 0) { g.stay -= h; if (g.stay <= 0) choose(world, W, g, r); continue; } if (!calm) continue; if (!g.path?.length) { if (g.path) arrive(world, g); else choose(world, W, g, r); continue; }
    let go = WAR.pace * s * skip; while (go > 0 && g.path.length) { const [x, z] = g.path[0], l = Math.hypot(x - g.x, z - g.z); if (l <= go) { g.x = x; g.z = z; go -= l; g.path.shift(); } else { g.x += (x - g.x) / l * go; g.z += (z - g.z) / l * go; go = 0; } } if (!g.path.length && g.goal !== 'raid') arrive(world, g);
    else if (!g.path.length) { // штурм далеко від гравців
      const t = SQUADS.find((q) => q.key === g.to), c = W.camps[g.to], def = garrison(world, t); if (!c.side || c.side === g.side || !def) { g.path = null; settle(world, g, t); continue; } if (dist(t) < 260 || alive(world, t.key).length) { g.path = [[t.x, t.z]]; g.x += r.range(-3, 3); continue; }
      const pals = W.groups.filter((q) => q.side === g.side && !q.live && Math.hypot(q.x - t.x, q.z - t.z) < 300), n = pals.reduce((m, q) => m + q.n, 0), [a, b] = clash(r, g.side, n, c.side, def, 1.5); let lose = a; for (const q of pals) { const k = Math.min(q.n, lose); q.n -= k; lose -= k; } c.n = Math.max(0, (c.n ?? t.n) - b); W.groups = W.groups.filter((q) => q.n > 0);
      if (garrison(world, t) <= 0) { const q = pals.find((o) => o.n > 0); if (q) settle(world, q, t); else fallen(world, t); } else { news(world, `${t.name}: ${did(c.side, 'відбили')} напад, ${did(g.side, 'відступили')}`, t.x, t.z); for (const q of pals) { q.path = null; q.order = null; q.stay = 0.01; } }
    }
  }
  for (const p of ps) if (p.union && p.alive) for (const t of SQUADS) if (Math.abs(t.x - p.x) < 40 && Math.abs(t.z - p.z) < 40 && !HOLY.has(t.key) && W.camps[t.key].side !== p.union.side && !alive(world, t.key).length && !garrison(world, t)) { take(world, t.key, p.union.side, 2); world.say(p, `${t.name}: тепер це наш табір`); } // гравець сам вибив усіх для своїх
  // Зустрічі ворогів, яких ніхто не бачить
  if ((W.next -= s) <= 0) {
    W.next = 5; const l = W.groups.filter((g) => !g.live); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.n <= 0 || b.n <= 0 || a.inside || b.inside || a.escort || b.escort || Math.abs(a.x - b.x) > WAR.meet || Math.abs(a.z - b.z) > WAR.meet || !SIDES[flagOf(a)].foes.includes(flagOf(b))) continue; if (dist(a) < 420) continue; const [x, y] = clash(r, a.side, a.n, b.side, b.n); a.n -= x; b.n -= y; const win = a.n * SIDES[a.side].skill > b.n * SIDES[b.side].skill ? a : b, lost = win === a ? b : a; lost.path = null; lost.stay = 0.01; news(world, `${placeName(world, a.x, a.z)}: стрілянина, ${did(win.side, 'взяли', 'взяла')} гору, ${did(lost.side, 'відступили', 'відступила')}`, a.x, a.z); }
    recruit(world, W, r);
    W.groups = W.groups.filter((g) => g.n > 0 || g.live); for (const [side, n] of Object.entries(WAR.groups)) if (W.groups.filter((g) => g.side === side).length < n && r.chance(0.12 * Math.min(30, skip))) enlist(world, W, side, r);
    for (const t of SQUADS) { // табори поповнюються, порожні чекають на господаря
      const c = W.camps[t.key]; if (c.side) { if (c.n < t.n && world.time - c.t > WAR.grow && !alive(world, t.key).length) { c.n++; c.t = world.time; } const F = world.life.fallen.get(t.key)?.length ?? 0; if (F >= (c.n ?? t.n) && !HOLY.has(t.key) && !alive(world, t.key).length) fallen(world, t); continue; }
      if (world.time - c.t < WAR.wait) continue; const near = W.groups.filter((g) => !g.live && g.n > 1 && !SETTLED.has(g.side) && !g.inside && Math.hypot(g.x - t.x, g.z - t.z) < 6000).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0]; if (near && near.to !== t.key && !near.escort) { const p = A.path(near.x, near.z, t.x, t.z); if (p) Object.assign(near, { goal: 'raid', to: t.key, path: p, stay: 0 }); c.t = world.time - WAR.wait + 1.5; }
    }
  }
}
/** Ночівля: вогнище посеред загону. */
function hearth(world, g, l) { const z = l[0]; g.fire = true; if (world.map.terrain.height(z.x, z.z) < 1.5 || world.map.isRoad(z.x, z.z) || world.map.buildingAt?.(z.x, z.z)) return; const x = z.x + 1.2, q = z.z; if (world.fires.some((f) => Math.hypot(f.x - x, f.z - q) < 8 && f.fuel > 0)) return; world.fires.push(makeFire(world, x, world.map.terrain.height(x, q), q, CAMP.max)); g.sx = x; g.sz = q; }

/** Щойно з'явилися нові точки: найближчі загони різних фракцій кидають справи й рушають до них. */
function toPoints(world, W, A, r) {
  if (!world.points || W.pointRush === world.pointsN) return; W.pointRush = world.pointsN; for (const q of world.points) { const seen = new Set(), l = W.groups.filter((g) => CLAIM.includes(g.side) && !g.live && !g.inside && !g.haul && !g.escort && !g.job && g.goal !== 'point').sort((a, b) => d2(a, q) - d2(b, q)); for (const g of l) { const side = flagOf(g); if (seen.size >= POINTS.rush) break; if (seen.has(side) || d2(g, q) > POINTS.far) continue; const path = A.path(g.x, g.z, q.x + r.range(-2, 2), q.z + r.range(-2, 2)); if (!path) continue; seen.add(side); Object.assign(g, { goal: 'point', to: q.id, path, stay: 0, gx: q.x, gz: q.z }); } }
}
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- найманці «Меридіана» ----------
/** «Меридіан» наймає чужі загони: на людях свої знаки, а працюють на нього (g.hired). */
function recruit(world, W, r) {
  if (W.groups.filter((g) => g.hired && !g.job).length >= HIRE.bots || !r.chance(0.12)) return; const M = baseOf(world, 'merid'), g = W.groups.filter((q) => HIRES.includes(q.side) && !q.hired && !q.live && !q.haul && !q.inside && !q.escort && !q.order && q.n > 1 && d2(q, M) < HIRE.far).sort((a, b) => d2(a, M) - d2(b, M))[0]; if (!g) return;
  g.hired = 'merid'; g.until = world.time + HIRE.hours; g.path = null; g.stay = 0.02; news(world, `«Меридіан» найняв загін: ${NAME[g.side]} тепер за гроші`, g.x, g.z);
}
const HIRES = ['loner', 'bandit', 'free'];
/** Справа, яку замовив гравець: тримати точку або підхід до Розлому. */
function hired(world, g, set) {
  const q = g.job === 'breach' ? world.breach?.phase === 'open' && world.breach : world.points?.find((o) => o.id === g.job); if (!q) { g.until = 0; delete g.job; return false; } return g.job === 'breach' ? set('prey', q.x + world.rng.range(-18, 18), q.z + world.rng.range(-18, 18)) : set('point', q.x + world.rng.range(-3, 3), q.z + world.rng.range(-3, 3), q.id);
}
/** Куди «Меридіан» пошле найманців за гроші гравця: [{ uid, name, x, z, job, cost }]. */
export const hireList = (world) => [...(world.points ?? []).filter((q) => q.side !== 'merid').map((q) => ({ uid: 1 + world.points.indexOf(q), name: q.name, note: `Відбити точку й тримати ${HIRE.hours} год`, x: q.x, z: q.z, job: q.id, cost: HIRE.cost })), ...(world.breach?.phase === 'open' ? [{ uid: 99, name: 'До Розлому', note: 'Стерегти підхід до порталу', x: world.breach.x, z: world.breach.z, job: 'breach', cost: HIRE.heart }] : [])];
/** Загін, найнятий гравцем: підходить здалеку й діє сам, за гравцем не бігає. */
export function hireOut(world, p, q) {
  const W = world.war, r = world.rng, A = atlasOf(world.map), g = { id: ++W.id, side: r.pick(HIRES), n: HIRE.n, x: q.x, z: q.z, goal: 'rest', path: null, stay: 0.02, luck: 0, hired: 'merid', until: world.time + HIRE.hours, job: q.job };
  for (let i = 0; i < 40; i++) { const a = r.range(0, 6.283), d = r.range(...HIRE.near), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (A.dry(x, z) && Math.abs(x) < A.half - 200 && Math.abs(z) < A.half - 200 && world.farFromPlayers(x, z, 100)) { g.x = x; g.z = z; break; } }
  W.groups.push(g); p.hiredAt = world.time; news(world, `«Меридіан» послав найманців. ${q.name}`, q.x, q.z); return g;
}

/** Загін на прохання ватажка: іде брати табір разом із гравцем. */
export function dispatch(world, side, key, from) {
  const W = world.war, g = enlist(world, W, side, world.rng); Object.assign(g, { n: 5, x: from.x + 30, z: from.z + 12, order: key, stay: 0.02, goal: 'rest', path: null }); return g;
}
export const warSave = (world) => world.war && { ...world.war, groups: world.war.groups.map(({ live, post, fire, lag, ...g }) => g) };
export function warLoad(world, d) { if (d?.camps) { world.war = { ...d, camps: { ...world.war.camps, ...d.camps } }; for (const s of SQUADS) if (s.boss && world.war.camps[s.key].side !== s.side) world.war.camps[s.key] = { side: s.side, n: s.n, t: 0 }; /* старі збереження: бази фракцій завжди за своїми */ for (const g of world.war.groups) { delete g.live; delete g.post; } owners(world); } }

/** Що розповість зустрічний або рація: свіжа новина з-під рук. */
export function rumour(world, p) {
  const W = world.war; if (!W) return null; const l = W.news.filter((q) => world.time - q.t < 30); if (l.length && world.rng.chance(0.65)) { const q = world.rng.pick(l.slice(-6)); return `${q.text}. Це ${sideOf(q.x - p.x, q.z - p.z)}, ${(Math.hypot(q.x - p.x, q.z - p.z) / 1000).toFixed(1).replace('.', ',')} км`; }
  const g = W.groups.map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z)]).filter(([q, d]) => d > 150 && d < 3500).sort((a, b) => a[1] - b[1])[world.rng.int(0, 2)]; if (!g) return null; return `${big(NAME[g[0].side])}, ${g[0].n === 1 ? 'один чоловік' : `${g[0].n} людей`}, ${goalWord(g[0])}: ${sideOf(g[0].x - p.x, g[0].z - p.z)}, десь ${(g[1] / 1000).toFixed(1).replace('.', ',')} км`;
}

/** Загін, який ведуть завданням escort: стоїть біля того, хто просив, і рушає з гравцем. */
export function convoy(world, side, f, x, z) {
  const W = world.war, path = atlasOf(world.map).path(f.x, f.z, x, z); if (!path) return null; const [X, Z] = path[0], a = Math.atan2(Z - f.z, X - f.x); let s = { x: f.x + 4, z: f.z + 4 }; // збираються за околицею бази, щоб не петляти між тинами
  out: for (let d = 26; d < 90; d += 5) for (const k of [0, 0.4, -0.4, 0.8, -0.8]) { const x = f.x + Math.cos(a + k) * d, z = f.z + Math.sin(a + k) * d; if (roomy(world, x, z, 2.5)) { s = { x, z }; break out; } }
  const g = enlist(world, W, side, world.rng); Object.assign(g, { n: 3, ...s, goal: 'escort', path, stay: 0, escort: true, gx: x, gz: z }); return g;
}
/** Чужі йдуть туди, де гравець тримає Розлом або веде загін. */
export function trouble(world, side, x, z, n) { const r = world.rng, a = r.range(0, 6.283), g = enlist(world, world.war, side, r); Object.assign(g, { n, x: x + Math.cos(a) * 115, z: z + Math.sin(a) * 115, goal: 'loot', path: [[x, z]], stay: 0 }); return g; }
