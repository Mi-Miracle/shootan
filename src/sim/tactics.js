import { PEOPLE, WAR } from './config.js';
import { arm } from './blasts.js';
import { ITEMS } from './items.js';
import { clamp } from './rng.js';
import { wrap } from './senses.js';
import { CLOSE, mark, roomy, shoot } from './people.js';

/*
 * Як люди Зони воюють. Загін думає раз на секунду (command): хто тримає ворога вогнем (hold), хто обходить збоку (flank), коли відступати.
 * Кожен сам (fight): шукає укриття, з-за якого видно ворога стоячи й не видно присівши, визирає, стріляє чергою, ховається; під вогнем сидить довше;
 * поранений перев'язується, порожній магазин міняє за стіною, засілого ворога викурює гранатою, загубленого шукає там, де востаннє бачив.
 * Поля людини: post { x, z, low, t } місце, duck: скільки ще сидіти, fear: як притиснуто вогнем 0..1, meds: бинти, nades: гранати, role, low: 1 навпочіпки (видно на екрані).
 */
const near = (z) => CLOSE[z.gun] ?? 20;
const gang = (world, z) => (z.squad ? world.zombies.filter((q) => q.squad === z.squad && q.state !== 'dead') : [z]);

/** Раз на секунду: ролі й дух загону. */
function command(world, z, F) {
  const S = z.squad; if (!S || (S.thinkAt ?? 0) > world.ticks) return; S.thinkAt = world.ticks + 1; const l = gang(world, z), hurt = l.reduce((s, q) => s + clamp(q.hp / 100, 0, 1), 0); S.peak = Math.max(S.peak ?? 0, l.length);
  const foes = F.b?.side ? world.zombies.filter((q) => q.side === F.b.side && q.state !== 'dead' && Math.hypot(q.x - F.x, q.z - F.z) < 30).length : 1, brave = { bandit: 0.34, loner: 0.3, order: 0.16, free: 0.2, liq: 0.18, stone: 0.05, inst: 0.45, merid: 0.18, tuty: 0.45 }[z.side] ?? 0.3;
  if (S.kind !== 'camp' && !S.raid && S.peak > 1 && !S.fleeing && hurt < S.peak * brave && hurt < foes) { // сил більше немає: відходять разом
    const a = Math.atan2(z.x - F.x, z.z - F.z); S.fleeing = world.ticks + 14; S.fx = z.x + Math.sin(a) * 70; S.fz = z.z + Math.cos(a) * 70; world.emit({ type: 'shout', x: z.x, y: z.y + 1.5, z: z.z, she: z.she, mood: 'fear' }); for (const p of world.players.values()) if (Math.hypot(p.x - z.x, p.z - z.z) < 45) world.say(p, `${z.name}: ${world.rng.pick(['Відходимо!', 'Назад, назад!', 'Їх забагато, тікаймо!'])}`);
  }
  if (S.fleeing && S.fleeing < world.ticks) S.fleeing = 0;
  l.sort((a, b) => a.id - b.id).forEach((q, i) => { q.role = l.length > 1 && i % 2 ? 'flank' : 'hold'; q.wing = i % 4 < 2 ? 1 : -1; });
}

/** Найкраще місце для стрільби довкола: сховок від ворога, зручна відстань, свої не поруч, обхід збоку. */
function choosePost(world, z, F) {
  const c = world.map.col, want = clamp(near(z) * (z.role === 'flank' ? 0.55 : 0.8), 7, 34), mates = gang(world, z), base = Math.atan2(z.x - F.x, z.z - F.z), r = world.rng; let best = null, bs = -Infinity;
  for (let i = 0; i < WAR.look; i++) {
    let x, q; if (i < WAR.look * 0.6) { const a = r.range(0, 6.283), l = r.range(1.5, 13); x = z.x + Math.cos(a) * l; q = z.z + Math.sin(a) * l; } else { const a = base + (z.role === 'flank' ? z.wing * r.range(0.4, 1.3) : r.range(-0.35, 0.35)), l = want * r.range(0.7, 1.2); x = F.x + Math.sin(a) * l; q = F.z + Math.cos(a) * l; if (Math.hypot(x - z.x, q - z.z) > 26) continue; }
    if (!roomy(world, x, q)) continue; const y = world.map.terrain.floor(x, q, z.y), d = Math.hypot(x - F.x, q - F.z), tall = c.clear(x, y + 1.45, q, F.x, F.y + F.eye, F.z), low = tall && !c.clear(x, y + 0.75, q, F.x, F.y + F.eye, F.z);
    let s = -Math.abs(d - want) * 0.07 - Math.hypot(x - z.x, q - z.z) * 0.06; if (low) s += 2.2; else if (!tall) s -= z.role === 'flank' ? 0.4 : 1.4; if (d < 5) s -= 2; if (mates.some((m) => m !== z && Math.hypot((m.post?.x ?? m.x) - x, (m.post?.z ?? m.z) - q) < 2.4)) s -= 1.6;
    if (z.role === 'flank') s += Math.min(1.2, Math.abs(wrap(Math.atan2(x - F.x, q - F.z) - (z.squad?.axis ?? base))) * 0.9); if (s > bs) { bs = s; best = { x, z: q, low, t: r.range(4, 9) }; }
  }
  return best;
}
/** Місце поруч, де ворог не дістане зовсім. */
function hole(world, z, F) { let best = null, bd = 99; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + z.id, d = 2 + (i % 4) * 2.6, x = z.x + Math.cos(a) * d, q = z.z + Math.sin(a) * d; if (d < bd && roomy(world, x, q) && !world.map.col.clear(F.x, F.y + F.eye, F.z, x, z.y + 0.9, q)) { best = [x, q]; bd = d; } } return best; }
/** Граната в того, хто засів. */
function lob(world, z, x, y, q, d) {
  const l = world.placeLoot(world.make(world.rng.chance(0.75) ? 'rgd' : 'flashbang'), z.x, z.y + 1, z.z), t = clamp(d / 11, 0.7, 1.7); Object.assign(l, { y: z.y + 1.6, vx: (x - z.x) / t * 0.92, vz: (q - z.z) / t * 0.92, vy: (y - z.y - 1.4) / t + 6 * t, grounded: false, fly: true, thrown: true }); arm({ id: null }, l); z.nades--; z.nadeAt = world.ticks + 14; z.cool = 1.2;
  world.emit({ type: 'throw', folk: z.face.id, x: z.x, y: z.y, z: z.z }); world.emit({ type: 'shout', x: z.x, y: z.y + 1.5, z: z.z, she: z.she, mood: 'rage' }); for (const p of world.players.values()) if (Math.hypot(p.x - z.x, p.z - z.z) < 40) world.say(p, `${z.name}: Граната!`);
}
/** Кулі поруч: притискають до землі. */
export function pinned(world, z, k) { if (!z.side || z.state === 'dead') return; z.fear = Math.min(1, (z.fear ?? 0) + k); if (z.post?.low || z.fear > 0.6) z.duck = Math.max(z.duck ?? 0, 0.6 + z.fear * 1.6); }
/** Чи летить поруч запалена граната. */
const danger = (world, z) => { for (const l of world.loot.values()) if (l.fuse !== undefined && ['grenade', 'rgd', 'flashbang', 'firebomb'].includes(l.it.item) && Math.hypot(l.x - z.x, l.z - z.z) < 8.5) return l; return null; };

export function fight(world, z, dt) {
  const F = mark(world, z), r = world.rng, G = ITEMS[z.gun], S = z.squad; z.low = 0;
  if (!F || (z.lost += dt) > PEOPLE.lose) { const was = z.lost < 90; Object.assign(z, { state: was ? 'search' : 'idle', target: null, foe: null, timer: was ? 12 : 2, vis: false, aware: 0.4, load: 0, post: null, patch: 0, hide: null }); return { gx: z.tx, gz: z.tz, speed: 0 }; }
  command(world, z, F); z.fear = Math.max(0, (z.fear ?? 0) - dt * 0.28); z.duck = (z.duck ?? 0) - dt; z.cool -= dt; z.ready = z.vis ? z.ready + dt : Math.max(0, z.ready - dt);
  const wild = !F.p && !F.b?.side, d = Math.hypot(F.x - z.x, F.z - z.z) || 0.1, nr = near(z), face = Math.atan2(-(z.vis ? F.x - z.x : z.tx - z.x), -(z.vis ? F.z - z.z : z.tz - z.z)), stay = (low = 0) => { z.low = low; return { gx: z.x, gz: z.z, speed: 0, face }; }, go = (x, q, speed) => { const l = Math.hypot(x - z.x, q - z.z); return l < 0.55 ? null : { gx: x, gz: q, speed, face: speed > 3.6 ? undefined : face }; };
  const fire = (steady = 0) => {
    const off = Math.abs(wrap(face - z.yaw)); if (z.ready > PEOPLE.aim * (steady ? 0.8 : 1) && z.cool <= 0 && z.stun <= 0 && off < 0.2 && d < nr * 3.2 && z.ammo > 0 && world.map.col.clear(z.x, z.y + 1.45, z.z, F.x, F.y + F.eye, F.z) && !between(world, z, F, d)) {
      shoot(world, z, F, d); if (z.burst <= 0) z.burst = G.auto ? d < 14 ? r.int(4, 7) : r.int(2, 4) : 1; z.cool = --z.burst > 0 ? Math.max(0.1, G.rate * 1.25) : G.auto ? r.range(0.7, 1.7) : Math.max(G.rate * 1.2, r.range(0.55, 1.3)); if (!z.burst && z.post?.low && r.chance(0.45)) z.duck = r.range(0.7, 1.7);
    }
  };
  // Граната під ногами: геть від неї
  const g = danger(world, z); if (g) { const a = Math.atan2(z.x - g.x, z.z - g.z); z.post = null; return { gx: z.x + Math.sin(a) * 9, gz: z.z + Math.cos(a) * 9, speed: 4.8 }; }
  if (S?.fleeing) { if (z.vis && d < 12) fire(); z.post = null; return go(S.fx + z.no * 1.5, S.fz, 4.3) ?? stay(1); }
  if (z.patch > 0) { if ((z.patch -= dt) <= 0) { z.hp = Math.min(100, z.hp + 45); z.meds--; z.hide = null; } return (z.hide && go(...z.hide, 3.6)) ?? stay(1); }
  if (z.hp < 42 && (z.meds ?? 1) > 0 && !wild) { z.meds ??= 1; z.hide = hole(world, z, F); if (z.hide || !z.vis) { z.patch = 4.2; z.post = null; return stay(1); } }
  if (z.load > 0) { if ((z.load -= dt) <= 0) { z.ammo = G.mag; z.hide = null; } return (z.hide && go(...z.hide, 3.6)) ?? stay(wild ? 0 : 1); }
  if (z.ammo <= 0) { z.load = (G.reload ?? 2.4) * 1.35; z.burst = 0; z.hide = wild ? null : hole(world, z, F); world.emit({ type: 'foereload', x: z.x, y: z.y + 1.3, z: z.z }); return stay(1); }
  if (wild) { // зомбі й звірі: не підпускати, відступаючи
    if (z.vis) fire(); else if (z.lost > 1.4) return go(z.tx, z.tz, 2.4) ?? stay();
    if (d < 7) { const a = Math.atan2(z.x - F.x, z.z - F.z), x = z.x + Math.sin(a) * 4, q = z.z + Math.cos(a) * 4; return { gx: x, gz: q, speed: 3, face }; } return d > nr * 1.4 ? go(F.x, F.z, 2.4) ?? stay() : stay();
  }
  if (S && (S.axis === undefined || !S.axisAt || S.axisAt < world.ticks)) { S.axis = Math.atan2(z.x - F.x, z.z - F.z); S.axisAt = world.ticks + 12; }
  if (!z.vis) { // ворог сховався
    const L = Math.hypot(z.tx - z.x, z.tz - z.z); if ((z.nades ?? 0) > 0 && z.lost > 2 && z.lost < 9 && L > 9 && L < 27 && !(z.nadeAt > world.ticks) && !(S?.nadeAt > world.ticks) && !world.zombies.some((q) => q.side === z.side && q.state !== 'dead' && Math.hypot(q.x - z.tx, q.z - z.tz) < 9)) { if (S) S.nadeAt = world.ticks + 9; lob(world, z, z.tx, world.map.terrain.floor(z.tx, z.tz, z.y), z.tz, L); return stay(); }
    if (z.lost < 1.6 || (z.role === 'hold' && z.lost < 6.5)) return stay(z.post?.low && z.duck > 0 ? 1 : 0); // цілиться туди, де востаннє бачив
    if (z.role === 'flank' && z.lost < 11) { const a = Math.atan2(z.x - z.tx, z.z - z.tz) + z.wing * 1.1, l = Math.min(L, 12); return go(z.tx + Math.sin(a) * l * 0.7, z.tz + Math.cos(a) * l * 0.7, 3.4) ?? stay(); } return go(z.tx, z.tz, z.lost > 8 ? 1.7 : 2.8) ?? stay();
  }
  if (z.post && ((z.post.t -= dt) < 0 || d < 4)) z.post = null;
  if (!z.post && (z.postIn ?? 0) < world.ticks) { z.postIn = world.ticks + 0.8 + r.next() * 0.6; z.post = choosePost(world, z, F); }
  if (z.post) { const m = go(z.post.x, z.post.z, z.fear > 0.5 || d < 12 ? 4.2 : 3.2); if (m) { if (d < nr) { m.face = face; m.speed = Math.min(m.speed, 3); fire(); } return m; } if (z.duck > 0 && z.post.low) return stay(1); }
  else if (z.fear > 0.75) return stay(1);
  fire(1); return stay();
}
/** Чи стоїть свій на лінії вогню. */
function between(world, z, F, d) { const dx = (F.x - z.x) / d, dz = (F.z - z.z) / d; return world.zombies.some((q) => { if (q === z || q.side !== z.side || q.state === 'dead') return false; const a = (q.x - z.x) * dx + (q.z - z.z) * dz; return a > 0.6 && a < d - 0.5 && Math.abs((q.x - z.x) * dz - (q.z - z.z) * dx) < 0.45; }); }

const DEAR = { sawnoff: 1, pistol: 1, tt: 1, tec9: 2, mac10: 2, integral: 3, shotgun: 3, win1200: 3, mossberg: 3, pump: 3, step: 4, rifle: 4, sks: 4, mp5: 4, saiga: 4, aksu: 5, akm: 6, ak: 6, m4: 6, ak12: 7, fort221: 7, m14: 7, mg4: 8, pkm: 8 };
/** Після бою: обшукати полеглих, узяти кращу зброю, набої й бинти. Рух або null, коли нічого шукати. */
export function plunder(world, z, dt) {
  if (z.prey) {
    const b = z.prey; if (b.robbed && b.robbed !== z.id || !world.zombies.includes(b)) { z.prey = null; return null; } b.robbed = z.id; if (Math.hypot(b.x - z.x, b.z - z.z) > 1.4) { if ((z.preyT -= dt) < 0) { z.prey = null; return null; } return { gx: b.x, gz: b.z, speed: 1.8 }; }
    z.low = 1; if ((z.rob = (z.rob ?? 3) - dt) > 0) return { gx: z.x, gz: z.z, speed: 0, face: Math.atan2(-(b.x - z.x), -(b.z - z.z)) }; z.rob = undefined; z.prey = null;
    const f = b.side && [...world.loot.values()].find((l) => l.it.item === b.gun && l.spot < 0 && Math.hypot(l.x - b.x, l.z - b.z) < 2.5); if (f && (DEAR[b.gun] ?? 0) > (DEAR[z.gun] ?? 0)) { const old = world.make(z.gun, 1, { cond: 40, ammo: 0 }); world.loot.delete(f.id); world.placeLoot(old, b.x, b.y + 0.4, b.z); z.gun = b.gun; z.ammo = ITEMS[z.gun].mag; }
    b.cargo = (b.cargo ?? []).filter((it) => !['coupon', 'bandage'].includes(it.item) && ITEMS[it.item].kind !== 'ammo'); z.meds = Math.min(2, (z.meds ?? 0) + 1); return null;
  }
  if ((z.preyIn = (z.preyIn ?? 2) - dt) > 0) return null; z.preyIn = 3; const b = world.zombies.find((q) => q.state === 'dead' && q.deadFor > 4 && q.pockets && !q.robbed && Math.hypot(q.x - z.x, q.z - z.z) < 18 && world.farFromPlayers(q.x, q.z, 4)); if (b) { z.prey = b; z.preyT = 16; b.robbed = z.id; } return null;
}
