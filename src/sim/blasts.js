import { blastHeli, isHeli, rayHeli } from './heli.js';
import { joltTrains } from './railway.js';
import { BLAST } from './config.js';
import { ITEMS } from './items.js';
import { rayCar } from './vehicles.js';
import { hitCar, panesOnRay, smash, wound } from './damage.js';
import { hurtAnimal } from './animals.js';

/*
 * Те, що кидають: петарда гримить, граната рве, пляшка розливає вогонь, шашка димить. Числа в BLAST.
 * Поки летить: у речі на землі l.fuse (секунд до спрацювання) і l.by (хто кинув). Живе: world.blazes (вогонь на землі), world.smokes (дим).
 */
const NOBODY = { id: null, kills: 0, x: 0, z: 0 };

/** Чи вдалося запалити перед кидком. Витрачає сірник. */
export function light(world, p, it) {
  if (!ITEMS[it.item].flame || world.nearbyFires(p).some((f) => f.fuel > 0) || world.spend(p, 'matches', 1)) return true;
  world.say(p, 'Потрібні сірники або запальничка'); return false;
}
export function arm(p, l) { const B = BLAST[ITEMS[l.it.item].blast]; l.by = p.id; l.fuse = B.fuse; }

/** Що спрацьовує від дотику, а не за часом. */
const CONTACT = new Set(['molotov', 'gren40', 'shellsmoke', 'shellfire', 'rocket']);
/** Скільки метрів до авто, зомбі чи звіра на шляху, або t, якщо ближче нікого. */
function meets(world, l, dx, dy, dz, t) {
  for (const c of world.vehicles) if (Math.abs(c.x - l.x) < 9 && Math.abs(c.z - l.z) < 9) { const h = rayCar(c, l.x, l.y, l.z, dx, dy, dz); if (h !== null && h < t) t = h; }
  for (const q of [...world.zombies, ...world.animals]) if (q.state !== 'dead') { const k = (q.x - l.x) * dx + (q.z - l.z) * dz; if (k > 0 && k < t + 0.4 && Math.hypot(q.x - l.x - dx * k, q.z - l.z - dz * k) < 0.5 && l.y + dy * k > q.y && l.y + dy * k < q.y + 1.9) t = Math.min(t, k); }
  return t;
}
/** Ракета з повітря: чи влучить у щось на наступних max метрах. Тоді стає на місці влучання. own: машина, що її пустила. */
export function struck(world, l, max, own) {
  const v = Math.hypot(l.vx, l.vy, l.vz), dx = l.vx / v, dy = l.vy / v, dz = l.vz / v; let t = meets(world, l, dx, dy, dz, world.map.col.raycast(l.x, l.y, l.z, dx, dy, dz, max)?.t ?? max);
  for (const r of world.rides) if (isHeli(r) && r.uid !== own && r.hp > 0) { const h = rayHeli(r, l.x, l.y, l.z, dx, dy, dz); if (h && h[0] < t) t = h[0]; } for (const p of world.players.values()) if (p.alive && p.vehicle === null && p.ride?.uid !== own) { const k = (p.x - l.x) * dx + (p.z - l.z) * dz; if (k > 0 && k < t && Math.hypot(p.x - l.x - dx * k, p.z - l.z - dz * k) < 0.5 && l.y + dy * k > p.y && l.y + dy * k < p.y + 1.9) t = k; }
  if (t >= max) return false; const s = Math.max(0, t - 0.12); l.x += dx * s; l.y += dy * s; l.z += dz * s; return true;
}
/** Чи зачепило щось за цей крок: стіну, авто, істоту. Свого ставить одразу на місце удару. */
function bumps(world, l, dt) {
  const v = Math.hypot(l.vx ?? 0, l.vy ?? 0, l.vz ?? 0); if (!l.fly || v < 3) return false; const dx = l.vx / v, dy = l.vy / v, dz = l.vz / v, max = v * dt + 0.15; let t = world.map.col.raycast(l.x, l.y, l.z, dx, dy, dz, max)?.t ?? max;
  t = meets(world, l, dx, dy, dz, t);
  if (t >= max) return false; const s = Math.max(0, t - 0.12); l.x += dx * s; l.y += dy * s; l.z += dz * s; return true;
}

/** Крок запалу. true, якщо речі вже немає. */
export function stepFuse(world, l, dt) {
  const kind = ITEMS[l.it.item].blast, B = BLAST[kind], landed = CONTACT.has(kind) && (l.grounded || bumps(world, l, dt)); if ((l.fuse -= dt) > 0 && !landed) return false;
  if (kind === 'signal') { delete l.fuse; delete l.thrown; l.it.lit = true; l.glide = true; world.emit({ type: 'whoosh', x: l.x, y: l.y, z: l.z }); return false; } // ракета спалахує в небі й спускається сама
  world.loot.delete(l.id); const by = world.players.get(l.by);
  if (kind === 'molotov') pourFire(world, l.x, l.y, l.z, by); else if (kind === 'firebomb' || kind === 'shellfire') { world.emit({ type: 'boom', kind: 'petard', x: l.x, y: l.y, z: l.z }); pourFire(world, l.x, l.y, l.z, by, B); } else if (kind === 'smokecan' || kind === 'shellsmoke') { (world.smokes ??= []).push({ id: l.id, x: l.x, y: l.y, z: l.z, t: 0, c: ITEMS[l.it.item].tint }); world.emit({ type: 'fizz', x: l.x, y: l.y, z: l.z }); world.noise(l.x, l.z, B.noise, null); } else explode(world, l.x, l.y + 0.15, l.z, B, by, kind);
  return true;
}

export function explode(world, x, y, z, B, by, kind = 'grenade') {
  world.emit({ type: 'boom', kind, x, y, z }); world.noise(x, z, B.noise, null); joltTrains(world, x, y, z, B); if (!B.dmg) { for (const q of world.zombies) if (q.state !== 'dead' && Math.hypot(q.x - x, q.z - z) < B.r && (kind === 'petard' || world.map.col.clear(x, y + 0.25, z, q.x, q.y + 1, q.z))) { q.stun = Math.max(q.stun ?? 0, B.stun * (kind === 'petard' ? 1 : 1.2 - 0.7 * Math.hypot(q.x - x, q.z - z) / B.r)); if (q.side) q.fear = 1; } return; } // світлошумова сліпить лише тих, хто її бачить
  const open = (o, h) => world.map.col.clear(x, y + 0.25, z, o.x, o.y + h, o.z), at = (o) => { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, o.y - y, dz); return [d, dx / (d || 1), dz / (d || 1), Math.max(0, 1 - d / B.r)]; };
  for (const q of [...world.zombies]) if (q.state !== 'dead' && Math.abs(q.x - x) < B.r) { const [, dx, dz, k] = at(q); if (k && open(q, 1)) world.hurtZombie(q, B.dmg * k, by ?? { ...NOBODY, x, z }, dx, dz, 2 * k); }
  for (const a of [...world.animals]) if (a.state !== 'dead' && Math.abs(a.x - x) < B.r) { const [, dx, dz, k] = at(a); if (k && open(a, 0.5)) hurtAnimal(world, a, B.dmg * k, by ?? { ...NOBODY, x, z }, dx, dz); }
  for (const p of world.players.values()) if (p.alive && p.vehicle === null) { const [, , , k] = at(p); if (k && open(p, 0.9)) world.hurt(p, B.dmg * k * 0.75, 'blast', k > 0.25, { x, z }); }
  for (const v of world.vehicles) if (Math.hypot(v.x - x, v.z - z) < B.r) for (let i = 0; i < 8; i++) { const a = i * 0.785; if (Math.hypot(v.x - x, v.z - z) < B.r * 0.75) hitCar(world, v, v.x + (x - v.x) * 0.4 + Math.cos(a) * 0.4, v.y + 0.5 + (i % 3) * 0.35, v.z + (z - v.z) * 0.4 + Math.sin(a) * 0.4, { damage: B.car ?? 90 }, by); }
  for (const r of world.rides) if (isHeli(r) && r.hp > 0) { const [, , , k] = at(r); if (k) blastHeli(world, r, B.dmg * k); }
  const hit = new Set(); for (const c of world.map.col.near(x, z, B.r * 0.6)) if (c.brk !== undefined && !c.gone && !hit.has(c.brk)) { hit.add(c.brk); const o = world.map.breakables[c.brk], [d, dx, dz] = at({ x: o.x, y, z: o.z }); wound(world, c.brk, B.dmg * 2.4 * Math.max(0.15, 1 - d / B.r), dx, dz, by); }
  for (let i = 0; i < 24; i++) { const a = i * 0.2618; for (const q of panesOnRay(world, x, y + 1, z, Math.cos(a), 0, Math.sin(a), B.r * 1.5)) if (q.mat === 'glass') smash(world, q.id, Math.cos(a), Math.sin(a), 6, by); }
}
/** Калюжа вогню. Дощ її вкорочує. */
export function pourFire(world, x, y, z, by, B = BLAST.molotov) { (world.blazes ??= []).push({ id: world.newId(), x, y, z, r: B.r, t: B.burn * (1 - world.weather.rain * 0.55), by: by?.id, tick: 0 }); world.emit({ type: 'glass', x, y: y + 0.05, z }); world.emit({ type: 'whoosh', x, y, z }); world.noise(x, z, B.noise, null); }

export function stepBlasts(world, dt) {
  if (world.blazes?.length) {
    for (const f of world.blazes) {
      f.t -= dt; if ((f.tick -= dt) > 0) continue; f.tick = 0.5; const B = BLAST.molotov, by = world.players.get(f.by) ?? { ...NOBODY, x: f.x, z: f.z }, inFire = (o) => Math.hypot(o.x - f.x, o.z - f.z) < f.r && Math.abs(o.y - f.y) < 1.4;
      for (const q of [...world.zombies]) if (q.state !== 'dead' && inFire(q)) world.hurtZombie(q, B.dmg / 2, by, 0, 0, 0); for (const a of [...world.animals]) if (a.state !== 'dead' && inFire(a)) hurtAnimal(world, a, B.dmg / 2, by, 0, 0);
      for (const p of world.players.values()) if (p.alive && p.vehicle === null && inFire(p)) world.hurt(p, B.self / 2, 'flames');
    }
    world.blazes = world.blazes.filter((f) => f.t > 0);
  }
  if (world.smokes?.length) { for (const s of world.smokes) s.t += dt; world.smokes = world.smokes.filter((s) => s.t < BLAST.smokecan.last); }
}
/** Наскільки розійшовся дим, метрів. */
export const smokeSize = (s) => { const B = BLAST.smokecan; return B.r * Math.min(1, s.t / 3.5) * Math.min(1, (B.last - s.t) / 4); };
/** Чи стоїть дим між двома точками. */
export const smoked = (world, a, b) => !!world.smokes?.some((s) => { const R = smokeSize(s), dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / l2)); return Math.abs(s.y - a.y) < 4 && Math.hypot(a.x + dx * k - s.x, a.z + dz * k - s.z) < R * 0.85; });
