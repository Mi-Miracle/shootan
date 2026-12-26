import { HAVEN } from './config.js';
import { SPECIES } from './animals.js';
import { KINDS } from './zombies.js';
import { hash2, makeRng } from './rng.js';

/*
 * Безпечні зони: круг біля крамниці, де не стріляють, куди не заходять зомбі та хижаки й де стоять торговці.
 * folk: хто де стоїть. in: усередині споруди (місце й куди дивиться, у її власних координатах); at: приблизне місце на майдані від середини зони,
 * точне шукає settle() під час складання мапи. Усе залежить лише від мапи, тож у збереженні про це нічого немає.
 * Прилавки й люди стають останніми, після номерів крихких речей: давні збереження не зсуваються.
 */
export const HAVENS = {
  isle: [
    { id: 'roadside', name: 'Ярмарок на заправці', x: 124, z: 62, r: 36, folk: [
      { id: 'zoya', kind: 'general', name: 'Зоя Крамарка', in: { type: 'shop', at: [4.3, -0.6], face: [-1, 0] } }, { id: 'tolik', kind: 'mech', name: 'Толік Ключ', in: { type: 'garage', at: [0.7, 0.4], face: [0, 1] } },
      { id: 'barsuk', kind: 'arms', name: 'Дід Барсук', at: [12, 12] }, { id: 'lida', kind: 'medic', name: 'Фельдшерка Ліда', at: [12, -10] },
    ], guards: 3, bank: [4, 14] },
    { id: 'homestead', name: 'Хутірський торг', x: -235, z: -150, r: 38, folk: [
      { id: 'stepan', kind: 'bar', name: 'Степан Господар', at: [-3, 5] }, { id: 'orest', kind: 'sci', name: 'Доцент Орест', at: [8, 6] },
    ], guards: 3, bank: [2, -14] },
  ],
  zone: [
    { id: 'outpost', name: 'Ринок «Застава»', x: -978, z: 10265, r: 55, folk: [
      { id: 'pavuk', kind: 'general', name: 'Павук', in: { type: 'bunker', at: [5.85, 1.2], face: [-1, 0] } }, { id: 'nina', kind: 'medic', name: 'Лікарка Ніна', at: [-6, 6] }, { id: 'hvynt', kind: 'mech', name: 'Гвинт', at: [10, 10] },
    ], guards: 4, bank: [0, 14] },
    { id: 'sprout', name: 'Вільний торг «Паросток»', x: 2705, z: 1925, r: 55, folk: [
      { id: 'mlynar', kind: 'bar', name: 'Мельник', in: { type: 'bunker', at: [5.85, 1.2], face: [-1, 0] } }, { id: 'porokh', kind: 'arms', name: 'Порох', at: [-12, -6] }, { id: 'domkrat', kind: 'mech', name: 'Домкрат', at: [12, -8] }, { id: 'myla', kind: 'general', name: 'Мила', at: [0, -14] },
    ], guards: 4, bank: [-8, 4] },
    { id: 'depot', name: 'Комора зброяра', x: -2683, z: 1425, r: 46, folk: [
      { id: 'zatvor', kind: 'arms', name: 'Прапорщик Затвор', in: { type: 'bunker', at: [5.85, 1.2], face: [-1, 0] } }, { id: 'yod', kind: 'medic', name: 'Йод', at: [-8, 10] },
    ], guards: 4, bank: [4, 12] },
    { id: 'amber', name: 'Польова станція', x: -8540, z: -2560, r: 46, folk: [
      { id: 'halyna', kind: 'sci', name: 'Професорка Галина', at: [-8, 14] }, { id: 'pavlo', kind: 'medic', name: 'Санітар Павло', at: [2, 14] },
    ], guards: 4, bank: [10, 14] },
    { id: 'backwater', name: 'Причал «Стара заводь»', x: 525, z: -4000, r: 48, folk: [
      { id: 'boroda', kind: 'bar', name: 'Борода', in: { type: 'ship', at: [9.85, 0], face: [-1, 0] } }, { id: 'nestor', kind: 'general', name: 'Нестор Рибалка', at: [-12, 6] },
    ], guards: 4, bank: [-12, -8] },
  ],
};
export const havensOf = (map) => (map.zone ? HAVENS.zone : HAVENS.isle);
/** Зона, у якій лежить точка; m: ще стільки метрів за її межею. */
export function havenAt(map, x, z, m = 0) { for (const h of havensOf(map)) if (Math.abs(h.x - x) < h.r + m && Math.hypot(h.x - x, h.z - z) < h.r + m) return h; return null; }
export const havenBy = (map, id) => havensOf(map).find((h) => h.id === id) ?? null;

// ---------- розставляння ----------
const TURN = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // куди дивиться прилавок, повернутий на k чвертей
const turn = (k, x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]][k];
export const STALL = { w: 2.6, d: 2.4, counter: [2.4, 0.98, 0.6], front: 0.5, shelf: [2.4, 1.7, 0.36], back: -1.25, stand: -0.42 };
const BANK = [1.5, 1.15, 0.7];

/**
 * Ставить торговців, охорону, прилавки, сховок і межові стовпчики.
 * A: { buildings, terrain, isRoad, near(x, z, r), add(колайдер), prop(річ), mine(x, z): чи наша це ділянка, room(x, z): чи не надто близько до її краю, lane(x, z): проїзна дорога }. Повертає { folk, banks }.
 */
export function settle(A, havens) {
  const folk = [], banks = [], T = A.terrain;
  const flat = (x, z, r) => { const y = T.height(x, z); return y > 1.3 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(T.height(x + a, z + b) - y) < 0.12 + r * 0.16); };
  const free = (x, z, r, road = false) => A.room(x, z) && flat(x, z, r) && !A.lane(x, z) && (road || !A.isRoad(x, z)) && !A.buildings.some((b) => b.inside && x > b.inside.minX - r && x < b.inside.maxX + r && z > b.inside.minZ - r && z < b.inside.maxZ + r) && !A.near(x, z, r).some((c) => c.maxY > T.height(x, z) + 0.12 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
  const seek = (h, [dx, dz], r) => { const X = h.x + dx, Z = h.z + dz; for (const road of [false, true]) for (let l = 0; l < h.r * 0.8; l += 1.5) for (let i = 0, n = l ? Math.max(6, Math.round(l * 1.6)) : 1; i < n; i++) { const a = i / n * 6.283 + l, x = X + Math.cos(a) * l, z = Z + Math.sin(a) * l; if (Math.hypot(x - h.x, z - h.z) < h.r - 5 && free(x, z, r, road)) return [x, z]; } return null; };
  const block = (x, y, z, k, [ox, oz], [w, hh, d], mat = 'wood') => { const [a, b] = turn(k, ox, oz), W = k % 2 ? d : w, D = k % 2 ? w : d; A.add({ minX: x + a - W / 2, maxX: x + a + W / 2, minZ: z + b - D / 2, maxZ: z + b + D / 2, minY: y - 0.5, maxY: y + hh, mat }); };
  const stand = (h, o, x, y, z, yaw) => { const f = { ...o, haven: h.id, x, y, z, yaw }; delete f.in; delete f.at; folk.push(f); const c = { cyl: true, x, z, r: 0.3, minY: y - 0.2, maxY: y + 1.75, mat: 'wood', folk: f.id }; A.add(c); };
  const facing = (h, x, z) => { const dx = h.x - x, dz = h.z - z; return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2; };
  for (const h of havens) {
    for (const o of h.folk) {
      if (o.in) {
        const b = A.buildings.find((q) => q.type === o.in.type && Math.hypot(q.x - h.x, q.z - h.z) < h.r); if (!b) continue; const [a, c] = turn(b.rot, ...o.in.at), [fx, fz] = turn(b.rot, ...o.in.face);
        stand(h, { ...o, indoors: true }, b.x + a, b.y + (o.in.type === 'ship' ? 0.3 : 0.1), b.z + c, Math.atan2(-fx, -fz)); continue;
      }
      if (!A.mine(h.x + o.at[0], h.z + o.at[1])) continue; const q = seek(h, o.at, 1.9); if (!q) continue; const [x, z] = q, k = facing(h, x, z), y = T.height(x, z), [sx, sz] = turn(k, 0, STALL.stand);
      A.prop({ type: `stall:${o.kind}`, x, y, z, rot: k * Math.PI / 2 }); block(x, y, z, k, [0, STALL.front], STALL.counter); block(x, y, z, k, [0, STALL.back], STALL.shelf); stand(h, o, x + sx, y, z + sz, Math.atan2(-TURN[k][0], -TURN[k][1]));
    }
    if (A.mine(h.x + h.bank[0], h.z + h.bank[1])) { const q = seek(h, h.bank, 1.1); if (q) { const [x, z] = q, k = facing(h, x, z), y = T.height(x, z); A.prop({ type: 'havenbank', x, y, z, rot: k * Math.PI / 2 }); block(x, y, z, k, [0, 0], BANK, 'metal'); banks.push({ haven: h.id, x, y, z }); } }
    for (let i = 0; i < h.guards; i++) { // охорона на краю, обличчям назовні
      const a = (i + 0.5) / h.guards * 6.283, at = [Math.cos(a) * h.r * 0.74, Math.sin(a) * h.r * 0.74]; if (!A.mine(h.x + at[0], h.z + at[1])) continue; const q = seek(h, at, 0.6); if (!q) continue;
      stand(h, { id: `${h.id}-g${i}`, kind: 'guard', name: 'Охоронець' }, q[0], T.height(...q), q[1], Math.atan2(-(q[0] - h.x), -(q[1] - h.z)));
    }
    const n = Math.round(h.r * 6.283 / HAVEN.posts); for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = h.x + Math.cos(a) * h.r, z = h.z + Math.sin(a) * h.r; if (A.mine(x, z) && T.height(x, z) > 0.6 && !A.lane(x, z) && !A.near(x, z, 0.3).some((c) => c.maxY > T.height(x, z) + 0.2 && (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + 0.3 : x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3))) A.prop({ type: i % 4 ? 'havenpost' : 'havensign', x, y: T.height(x, z), z, rot: Math.atan2(x - h.x, z - h.z) }); }
  }
  return { folk, banks };
}

// ---------- правила ----------
/** Де зараз гравець. Кличе stepPlayer десять разів на секунду. */
export function stepHaven(world, p) {
  const h = havenAt(world.map, p.x, p.z), id = h?.id ?? null; if (id === (p.haven ?? null)) return; p.haven = id;
  world.say(p, h ? `${h.name}: безпечна зона. Зброю сховай, тут торгують` : 'Безпечна зона лишилася позаду'); world.emit({ type: 'haven', player: p.id, id });
}
/** Чи забороняє зона цю дію; гравець чує чому, але не частіше ніж раз на кілька секунд. */
export function forbids(world, p, text = 'Охорона дивиться. Тут не б\'ються') {
  if (!p.haven) return false; const now = world.ticks ?? 0; if (!(now - (p.scoldAt ?? -9) < HAVEN.scold) || now < p.scoldAt) { p.scoldAt = now; world.say(p, text); } return true;
}
/** Зомбі й звірі не переступають межі: край відпихає їх назовні. Хто вже опинився глибше, тим займеться охорона. */
export function fence(world, b) {
  const h = havenAt(world.map, b.x, b.z); if (!h) return; const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz); if (d < h.r - HAVEN.push) return;
  b.x = h.x + dx / d * h.r; b.z = h.z + dz / d * h.r; if (b.tx !== undefined && havenAt(world.map, b.tx, b.tz)) { b.tx = b.x + dx / d * 12; b.tz = b.z + dz / d * 12; }
}
/** Влучили в торговця чи охоронця: з такими годину не торгують. */
export function insult(world, p, id) {
  if (p.id === null || !p.gear) return; const f = world.map.folk?.find((q) => q.id === id); if (!f) return; p.grudge = { ...p.grudge, [f.haven]: world.time }; world.say(p, 'Стріляти по своїх? Торгувати з тобою поки не хочуть'); p.trust = Math.max(0, (p.trust ?? 0) - 2000);
}

/** Охорона: бачить зомбі й хижаків біля межі, цілиться й стріляє. */
export function stepFolk(world, dt) {
  if ((world.folkIn = (world.folkIn ?? 0) - dt) > 0) return; const step = 0.2; world.folkIn += step; if (world.folkIn < -1) world.folkIn = 0; const L = world.map.folk; if (!L?.length) return;
  const foes = new Map();
  for (const f of L) {
    if (f.kind !== 'guard' || world.farFromPlayers(f.x, f.z, HAVEN.seen)) continue; const S = world.watch.get(f.id) ?? { cool: 0.5 }; world.watch.set(f.id, S);
    const h = havenBy(world.map, f.haven), near = (b) => b.state !== 'dead' && Math.hypot(b.x - h.x, b.z - h.z) < h.r + HAVEN.rim;
    if (!foes.has(h)) foes.set(h, [...world.zombies.filter(near), ...world.animals.filter((a) => SPECIES[a.type].hunter && near(a))]);
    let foe = null, best = HAVEN.reach; for (const b of foes.get(h)) { const d = Math.hypot(b.x - f.x, b.z - f.z); if (b.state !== 'dead' && d < best && world.map.col.clear(f.x - Math.sin(f.yaw) * 0.1, f.y + 1.9, f.z, b.x, b.y + 1, b.z)) { best = d; foe = b; } }
    if (!foe) { S.foe = null; S.cool = Math.max(S.cool - step, 0.4); continue; } S.foe = foe.id; S.x = foe.x; S.z = foe.z; if ((S.cool -= step) > 0) continue; S.cool = world.rng.range(...HAVEN.aim);
    const dx = (foe.x - f.x) / best, dz = (foe.z - f.z) / best, hit = world.rng.chance(HAVEN.hit), y = f.y + 1.4, who = { id: null, kills: 0, x: f.x, z: f.z };
    const at = { x: foe.x + (hit ? 0 : dx * 3 + world.rng.range(-0.7, 0.7)), z: foe.z + (hit ? 0 : dz * 3 + world.rng.range(-0.7, 0.7)), y: hit ? foe.y + 1.1 : world.map.terrain.height(foe.x + dx * 3, foe.z + dz * 3), kind: hit ? 'flesh' : 'ground' };
    if (hit) { if (KINDS[foe.kind]) world.hurtZombie(foe, HAVEN.damage, who, dx, dz, 0); else world.hurtAnimal(foe, HAVEN.damage, who, dx, dz); at.dead = foe.state === 'dead'; }
    world.emit({ type: 'shot', player: null, folk: f.id, item: 'ak', x: f.x + dx * 0.5, y, z: f.z + dz * 0.5, kick: 0, hits: [at] });
  }
}
export const lootless = (map, s) => !!havenAt(map, s.x, s.z);
/** Випадок торговця: свій на кожен день. */
export const dayRng = (world, id, salt = 0) => makeRng(Math.floor(hash2([...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) % 99991, Math.floor(world.time / 24) + salt * 977, world.map.cfg.seed + 5) * 2 ** 31));
