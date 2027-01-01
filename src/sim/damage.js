import { ARMOR, BREAK, CLASS, CRASH, MATTER, MAUL } from './config.js';
import { KINDS_OF_ROUND } from './armory.js';
import { jolt } from './carlock.js';
import { shielded } from './guard.js';
import { lookOf } from './paints.js';
import { VEHICLES, STURDY, frontLid, sturdy, toLocal, toWorld } from './vehicles.js';

/* Руйнування: матеріали, крихкі речі у світі, вм'ятини, скло й деталі автомобілів. */

const WALL = { freshW: 'brick', freshG: 'brick', plasterW: 'brick', plasterY: 'brick', plasterB: 'brick', brick: 'brick', wood: 'wood', trim: 'concrete', roofR: 'wood', roofG: 'wood', roofB: 'wood', floor: 'wood' };
/** Назва матеріалу перешкоди. */
export const matterOf = (c) => { const m = c?.stuff ?? c?.mat; return MATTER[m] ? m : WALL[m] ?? 'concrete'; };

// ---------- світ ----------
/** Скільки кілоджоулів треба, щоб зламати перешкоду: матеріал × об'єм. Стіни будинків не ламаються. */
export const breakForce = (world, c) => { if (c.brk === undefined) return Infinity; const o = world.map.breakables[c.brk]; return MATTER[o.mat].tough * o.vol; };

/** Ламає річ. dx, dz: куди летять уламки, power: швидкість удару. */
/** Річ зникла: те, що лежало на ній, падає. */
export function unseat(world, o) { for (const l of world.loot.values()) if (!l.fly && o.cols.some((c) => !c.cyl && l.x > c.minX - 0.1 && l.x < c.maxX + 0.1 && l.z > c.minZ - 0.1 && l.z < c.maxZ + 0.1 && Math.abs(l.y - c.maxY) < 0.2)) Object.assign(l, { vx: 0, vy: 0, vz: 0, grounded: false, fly: true }); }
export function smash(world, id, dx = 0, dz = 0, power = 4, by = null) {
  if (world.replica || world.broken.has(id)) return false;
  const o = world.map.breakables[id], B = BREAK[o.kind]; if (shielded(world, o, by)) return false; world.broken.add(id); world.brokenHp.delete(id); for (const c of o.cols) c.gone = true;
  world.emit({ type: 'break', id, kind: o.kind, mat: B.mat, x: o.x, y: o.y, z: o.z, dx, dz, power }); world.noise(o.x, o.z, B.noise, by); world.spill?.(id);
  unseat(world, o);
  if (B.mat === 'wood' && !B.tender && o.kind !== 'tree' && world.rng.chance(Math.min(1, o.vol * 14))) world.placeLoot(world.make('wood', o.vol > 0.5 ? 3 : 1), o.x + 0.3, o.y + 0.3, o.z);
  if (B.mat === 'metal' && !B.soft) world.placeLoot(world.make('scrap', o.kind === 'wreck' ? 4 : o.vol > 0.01 ? 2 : 1), o.x + 0.3, o.y + 0.3, o.z);
  return true;
}

/** Удар зброєю чи кулею. Слабкий для цього матеріалу не лишає й сліду: бетон кулаком не зламати. */
export function wound(world, id, dmg, dx, dz, by) {
  const o = world.map.breakables[id], M = MATTER[o.mat], hit = dmg - M.guard; if (hit <= 0 || BREAK[o.kind].tender || world.broken.has(id) || shielded(world, o, by)) return false;
  const left = (world.brokenHp.get(id) ?? M.hp * o.vol) - hit; if (left <= 0) smash(world, id, dx, dz, 5, by); else world.brokenHp.set(id, left); return true;
}

/** Шибки й двері, крізь які проходить відрізок довжиною max. */
export function panesOnRay(world, x, y, z, dx, dy, dz, max) {
  const out = [];
  for (const p of world.map.panes) {
    if (Math.abs(p.x - x) > max + 1 || Math.abs(p.z - z) > max + 1 || p.shut || p.open || world.broken.has(p.id)) continue; /* зачинені двері це справжня перешкода, їх знаходить raycast; крізь відчинене вікно вільно */
    const nx = Math.sin(p.rot), nz = Math.cos(p.rot), k = dx * nx + dz * nz; if (Math.abs(k) < 1e-4) continue;
    const t = ((p.x - x) * nx + (p.z - z) * nz) / k; if (t < 0 || t > max) continue;
    if (Math.abs(y + dy * t - p.y) < p.h / 2 && Math.abs((x + dx * t - p.x) * nz - (z + dz * t - p.z) * nx) < p.w / 2) out.push({ id: p.id, t, mat: p.mat });
  }
  return out.sort((a, b) => a.t - b.t);
}

// ---------- авто ----------
/* dents: [x, y, z, напрям x, напрям z, глибина, радіус]; web: тріщини лобового [x, y, сила]; holes: сліди куль [x, y, z, грань];
   glass: 1, якщо вибито; off: 1 деталь висить, 2 відлетіла; bent: кермо тягне вбік. */
export const freshWear = () => ({ dents: [], web: [], holes: [], glass: { front: 0, rear: 0, left: 0, right: 0 }, off: {}, bent: 0 });
export const flatTyres = (v) => [1, 2, 3, 4].map((i) => !!v.att[`wheel${i}`]?.flat);

/** Колір, який панель забирає з собою, коли її зняли. */
export const paintOf = (v) => { if (v.raw) return ['raw', 0]; const L = lookOf(v); return L ? [v.type, v.color, L.c] : [v.type, v.color]; };
const part = (world, v, name, stage, lx, y, lz) => {
  const W = v.wear; if ((W.off[name] ?? 0) >= stage) return; W.off[name] = stage;
  const [x, z] = toWorld(v, lx, lz), it = v.att[name];
  if (stage > 1 && it) { // капот чи двері відлітають справжньою річчю, її можна підібрати й поставити назад
    v.att[name] = null; it.dye ??= paintOf(v); if (world.placeLoot) Object.assign(world.placeLoot(it, x, v.y + y, z), { y: v.y + y + 0.3, vx: v.vx * 0.7, vz: v.vz * 0.7, vy: 3, grounded: false, fly: true });
  }
  world.emit({ type: 'part', uid: v.uid, part: name, lost: stage > 1, x, y: v.y + y, z, vx: v.vx, vz: v.vz });
};
const glassGone = (world, v, side, lx, y, lz) => {
  if (v.wear.glass[side]) return; v.wear.glass[side] = 1; if (side === 'front') v.wear.web = [];
  const [x, z] = toWorld(v, lx, lz); world.emit({ type: 'glass', x, y: v.y + y, z, vx: v.vx, vz: v.vz, big: true }); world.noise(x, z, 20);
};
/** У скільки разів скло цього авто міцніше за звичайне. */
const tough = (d) => (d.armor ? 3 : CLASS.glass[d.cls]);
/** Лобове скло клеєне: вкривається павутинням і вилітає лише після кількох ударів. Бокове й заднє тримають кілька куль (CRASH.pane, у броньованих ARMOR.glass), тоді сиплються. */
function crackFront(world, v, lx, y, power) {
  const W = v.wear, d = VEHICLES[v.type]; if (W.glass.front) return;
  W.web.push([lx, y, Math.min(1, power)]); const [x, z] = toWorld(v, lx, d.cabin[0]); world.emit({ type: 'glass', x, y: v.y + y, z, vx: v.vx, vz: v.vz });
  if (W.web.length > CRASH.web[0] * Math.max(1, tough(d) * 0.67) || W.web.reduce((s, w) => s + w[2], 0) > CRASH.web[1]) glassGone(world, v, 'front', 0, (d.belt + d.h) / 2, d.cabin[0]);
}
/** Збите тіло закидає на лобове скло. */
export function crackSome(world, v, x, z, speed) {
  const d = VEHICLES[v.type], [lx, lz] = toLocal(v, x, z); if (lz < 0 && world.rng.chance(0.35)) crackFront(world, v, Math.max(-0.55, Math.min(0.55, lx)), d.belt + 0.18, speed / 45 / tough(d));
}

/**
 * Удар по кузову в точці світу (x, z); (nx, nz): куди вминає; hit: швидкість; mat: матеріал перешкоди; wide: її півширина.
 * Глибина залежить від твердості матеріалу й маси авто, широка стіна мне весь перед, стовп лишає жолоб.
 */
export function crumple(world, v, x, z, nx, nz, hit, mat, wide = 0.9) {
  const M = MATTER[mat], d = VEHICLES[v.type], W = v.wear, force = (hit - CRASH.from) * M.hard / Math.sqrt(sturdy(v) / STURDY[0]); if (force <= 0) return;
  const [lx, lz] = toLocal(v, x, z), s = Math.sin(v.yaw), c = Math.cos(v.yaw), ix = nx * c - nz * s, iz = nx * s + nz * c, deep = Math.min(CRASH.maxDepth, force * CRASH.depth * Math.sqrt(1300 / d.mass)), r = Math.min(0.95, wide + 0.22 + force * 0.012);
  const X = Math.max(-d.wid / 2, Math.min(d.wid / 2, lx)), Z = Math.max(-d.len / 2, Math.min(d.len / 2, lz));
  const same = W.dents.find((q) => Math.hypot(q[0] - X, q[2] - Z) < 0.35 && q[3] * ix + q[4] * iz > 0.8);
  if (same) { same[5] = Math.min(CRASH.maxDepth, Math.hypot(same[5], deep)); same[6] = Math.max(same[6], r); }
  else { if (W.dents.length >= CRASH.dents) W.dents.splice(W.dents.reduce((m, q, i, a) => (q[5] < a[m][5] ? i : m), 0), 1); W.dents.push([X, d.belt * 0.68, Z, ix, iz, deep, r]); }
  W.rev = (W.rev ?? 0) + 1;

  const F = force + CRASH.from, hx = d.wid / 2, front = iz > 0.55, rear = iz < -0.55, sides = Math.abs(X) < 0.35 && F > CRASH.lamp * 1.7 ? [-1, 1] : [Math.sign(X) || 1], nm = (q) => (q < 0 ? 'L' : 'R');
  if (front || rear) {
    if (F > CRASH.lamp) for (const q of sides) { const n = `${front ? 'lamp' : 'tail'}${nm(q)}`; if (!W.off[n]) { W.off[n] = 2; const [gx, gz] = toWorld(v, q * (hx - 0.2), front ? -d.len / 2 : d.len / 2); world.emit({ type: 'glass', x: gx, y: v.y + d.belt * 0.75, z: gz, vx: v.vx, vz: v.vz }); } }
    if (F > CRASH.bumperLoose) part(world, v, front ? 'bumperF' : 'bumperR', F > CRASH.bumperOff ? 2 : 1, 0, 0.45, (front ? -1 : 1) * d.len / 2);
    if (front) {
      if (F > CRASH.hoodUp && d.hood && v.att[frontLid(v.type)] !== null) part(world, v, frontLid(v.type), F > CRASH.hoodOff ? 2 : 1, 0, d.belt, -d.len / 2 + 0.6);
      if (F > CRASH.windshield) crackFront(world, v, world.rng.range(-0.45, 0.45), world.rng.range(d.belt + 0.1, d.h - 0.2), (F - 5) / 11);
      if (F > CRASH.bend) W.bent = Math.max(-0.07, Math.min(0.07, W.bent + (Math.sign(X) || 1) * (F - CRASH.bend) * -0.006));
    } else if (F > CRASH.window) glassGone(world, v, 'rear', 0, d.belt + 0.25, d.cabin[1]);
  } else {
    const q = Math.sign(X) || 1, side = q < 0 ? 'left' : 'right';
    if (F > CRASH.mirror && Z < 0.3) part(world, v, `mirror${nm(q)}`, 2, q * hx, d.belt + 0.1, d.cabin[0] + 0.25);
    if (F > CRASH.doorOff && Z > d.cabin[0] - 0.2 && Z < d.cabin[0] + 1.4 && v.att[`door${nm(q)}`]) part(world, v, `door${nm(q)}`, 2, q * (hx + 0.5), 0.5, d.cabin[0] + 0.7);
    if (F > CRASH.window) glassGone(world, v, side, q * hx, d.belt + 0.25, 0.2);
  }
  if (F > CRASH.tyre * CLASS.kerb[d.cls]) { const i = (Z < 0 ? 1 : 3) + (X > 0 ? 1 : 0); if (Math.abs(Math.abs(Z) - d.base / 2) < 0.95 && Math.abs(X) > hx * 0.4) popTyre(world, v, i); }
}
/** Куля в шину: у міцних класів гума тримає кілька влучань (it.torn), у броньованих удвічі більше, у решти спускає одразу. */
function shred(world, v, i, dmg) { const t = v.att[`wheel${i}`], d = VEHICLES[v.type]; if (t.flat) return; t.torn = (t.torn ?? 0) + dmg; if (t.torn >= CLASS.tyre[d.cls] * (d.armor ? 2 : 1)) popTyre(world, v, i); }
export function popTyre(world, v, i) {
  const t = v.att[`wheel${i}`], d = VEHICLES[v.type]; if (!t || t.flat) return; t.flat = true; delete t.torn; v.settled = false;
  const [x, z] = toWorld(v, (i % 2 ? -1 : 1) * d.track / 2, (i < 3 ? -1 : 1) * d.base / 2); world.emit({ type: 'pop', x, y: v.y + 0.3, z }); world.noise(x, z, 26);
}

/**
 * Зомбі чи звір б'є по авто з точки світу (x, z). Дістається тому, біля чого він стоїть: спершу сиплеться вікно, далі гнуться двері, аж поки їх не виб'ють.
 * true: удар дістає водія. Так буває лише крізь отвір його власних дверей: удари по багажнику чи з іншого боку шкодять тільки машині.
 */
export function maul(world, v, x, z, dmg) {
  const d = VEHICLES[v.type], W = v.wear, [lx, lz] = toLocal(v, x, z), hx = d.wid / 2, hz = d.len / 2, over = Math.abs(lx) - hx > Math.abs(lz) - hz, q = Math.sign(lx) || 1, near = over && lz > d.seat[2] - 0.95 && lz < d.seat[2] + 0.75, slot = q < 0 ? 'doorL' : 'doorR', door = v.att[slot];
  if (near && q === Math.sign(d.seat[0]) && (!door || v.open?.[slot])) return true;
  const X = over ? q * hx : Math.max(-hx + 0.2, Math.min(hx - 0.2, lx)), Z = over ? Math.max(-hz + 0.2, Math.min(hz - 0.2, lz)) : Math.sign(lz) * hz, deep = Math.min(MAUL.dent, dmg * 0.0016), [gx, gz] = toWorld(v, X, Z);
  world.emit({ type: 'thump', x: gx, y: v.y + 0.8, z: gz, car: true }); world.noise(gx, gz, 16); jolt(world, v, null);
  const same = W.dents.find((o) => Math.hypot(o[0] - X, o[2] - Z) < 0.4); if (same) same[5] = Math.max(same[5], Math.min(MAUL.dent, same[5] + deep)); else if (W.dents.length < CRASH.dents) W.dents.push([X, d.belt * world.rng.range(0.55, 0.85), Z, over ? -q : 0, over ? 0 : -Math.sign(lz), deep, 0.3]); W.rev = (W.rev ?? 0) + 1;
  if (over) {
    const side = q < 0 ? 'left' : 'right'; W.beat ??= {}; W.beat[side] = (W.beat[side] ?? 0) + dmg; if (W.beat[side] > MAUL.glass * (d.armor ? ARMOR.maul : tough(d)) && lz > d.cabin[0] - 0.2 && lz < d.cabin[1] + 0.2) glassGone(world, v, side, q * hx, d.belt + 0.25, Z);
    if (near && door && (door.bash = (door.bash ?? 0) + dmg) >= MAUL.door * sturdy(v)) { door.bash = MAUL.door * 0.5; part(world, v, slot, 2, q * (hx + 0.5), 0.5, d.seat[2]); W.off[slot] = 0; world.noise(gx, gz, 30); }
  } else if (lz < 0 && Math.abs(lz) - hz < 1 && world.rng.chance(MAUL.front)) crackFront(world, v, Math.max(-0.5, Math.min(0.5, lx)), d.belt + 0.2, 0.35 / tough(d));
  if (!over && (d.rear ? lz > 0 : lz < 0)) v.hp = Math.max(0, v.hp - dmg * MAUL.motor / sturdy(v)); return false;
}

/** Влучання кулі або удар зброєю в точку світу. Повертає матеріал, у який влучило. */
export function hitCar(world, v, x, y, z, def, by) {
  const d = VEHICLES[v.type], W = v.wear, [lx, lz] = toLocal(v, x, z), ly = y - v.y, hx = d.wid / 2, hz = d.len / 2, side = Math.abs(lx) / hx > Math.abs(lz) / hz, up = ly > d.belt + 0.03 && !(d.house && lz > d.house[0] - 0.05), cabin = lz > d.cabin[0] - 0.1 && lz < d.cabin[1] + 0.1;
  if (up && cabin && ly < d.h - 0.1) {
    const q = Math.min(Math.abs(lz - d.cabin[0]), Math.abs(lz - d.cabin[1])) < 0.06 ? (lz < 0 ? 'front' : 'rear') : lx < 0 ? 'left' : 'right';
    const A = d.armor; if (!W.glass[q] && q !== 'front') { W.shot ??= {}; W.shot[q] = (W.shot[q] ?? 0) + (def.melee ? def.damage * 0.3 : def.damage * (KINDS_OF_ROUND[def.round]?.metal ?? 1)); if (W.shot[q] < (A ? ARMOR.glass : CRASH.pane * tough(d))) { W.holes.push([lx, ly, lz, q === 'rear' ? 0 : Math.sign(lx), q === 'rear' ? 1 : 0]); if (W.holes.length > CRASH.holes) W.holes.shift(); W.rev = (W.rev ?? 0) + 1; return 'glass'; } } // скло тримає, лише вкривається слідами
    if (!W.glass[q]) { if (q === 'front') crackFront(world, v, lx, ly, (def.melee ? 0.6 : 0.45) / tough(d)); else glassGone(world, v, q, lx, ly, lz); return 'glass'; }
    return 'metal';
  }
  if (side && ly < 0.72) for (let i = 1; i < 5; i++) if (Math.sign(lx) === (i % 2 ? -1 : 1) && Math.hypot(Math.abs(lz - (i < 3 ? -1 : 1) * d.base / 2), ly - d.wheelR) < d.wheelR) { if (v.att[`wheel${i}`]) { if (!def.melee || def.damage > 25) shred(world, v, i, def.damage * (KINDS_OF_ROUND[def.round]?.metal ?? 1)); return 'rubber'; } }
  if (!side && lz < 0 && Math.abs(Math.abs(lx) - (d.lamp?.[0] ?? hx - 0.22)) < 0.14 && Math.abs(ly - (d.lamp?.[1] ?? d.belt - 0.25)) < 0.16) W.off[`lamp${lx < 0 ? 'L' : 'R'}`] = 2;
  if (def.melee) return 'metal';
  v.hp = Math.max(0, v.hp - def.damage * (KINDS_OF_ROUND[def.round]?.metal ?? 1) * ((d.rear ? lz > d.cabin[1] : lz < d.cabin[0]) ? 0.09 : 0.02) / sturdy(v)); // влучання в мотор
  W.holes.push([lx, ly, lz, side ? Math.sign(lx) : 0, side ? 0 : Math.sign(lz)]); if (W.holes.length > CRASH.holes) W.holes.shift(); W.rev = (W.rev ?? 0) + 1;
  return 'metal';
}

/** Чи прикриває броня того, хто сидить: авто броньоване, скло з боку стрільця ціле, двері зачинені. (x, z): звідки стріляють. */
export function plated(v, x, z) {
  const d = VEHICLES[v.type]; if (!d.armor) return false; const [lx, lz] = toLocal(v, x, z), side = Math.abs(lx) / d.wid > Math.abs(lz) / d.len, q = side ? (lx < 0 ? 'left' : 'right') : lz < 0 ? 'front' : 'rear', k = lx < 0 ? 'L' : 'R';
  return !v.wear.glass[q] && !(side && (v.open?.win || v.open?.[`door${k}`] || v.open?.[`rear${k}`] || v.att[`door${k}`] === null));
}
/** Набір інструментів рихтує кузов, ставить скло, фари й бампери, латає шини, фарбує все в один колір. */
export function mend(v) {
  const W = v.wear; W.dents = W.dents.map((q) => [...q.slice(0, 5), q[5] * 0.35, q[6]]).filter((q) => q[5] > 0.03);
  Object.assign(W, { web: [], holes: [], off: {}, bent: 0, glass: freshWear().glass, rev: (W.rev ?? 0) + 1 }); delete W.shot;
  delete v.raw; for (const it of Object.values(v.att)) if (it) { delete it.dye; delete it.bash; } delete W.beat;
  for (const i of [1, 2, 3, 4]) if (v.att[`wheel${i}`]) { delete v.att[`wheel${i}`].flat; delete v.att[`wheel${i}`].torn; }
}
