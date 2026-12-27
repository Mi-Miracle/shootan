import { LABS, TIME } from './config.js';
import { LAB_SITES, codeOf, isLabDoor } from './labdata.js';
import { KINDS, rollZombie } from './zombies.js';
import { makeAnimal } from './animals.js';

/* Життя лабораторій і ЧАЕС: мешканці, струм, двері з кодом, записки. Як вони складені: labplan.js. */
export { LAB_SITES, codeOf, isLabDoor };

const sites = (world) => world.map.buildings.filter((b) => b.lab) ?? [];
export const labAt = (world, x, y, z) => { const b = world.map.buildingAt?.(x, z, y); return b?.lab && (b.deep || y < b.y + 27) ? b : null; };
export const powered = (world, key) => (world.labs?.[key]?.on ?? 0) > world.time;
/** Випромінювання всередині споруд. */
export function glowAt(world, x, y, z) { const b = world.map.buildingAt?.(x, z, y); let v = 0; for (const [X, Y, Z, r, k] of b?.hot ?? []) { const d = Math.hypot(x - X, (y - Y) * 1.6, z - Z); if (d < r) v = Math.max(v, k * (1 - d / r) ** 1.3); } return v; }

/** Раз на пів секунди: заселяє споруду, коли підходить гравець, і кладе записки. */
export function stepLabs(world, dt) {
  if (!world.life || (world.labIn = (world.labIn ?? 0) - dt) > 0) return; world.labIn = 0.5; const L = (world.labs ??= {}), ps = [...world.players.values()].filter((p) => p.alive);
  for (const b of sites(world)) {
    const I = b.inside, d = ps.reduce((m, p) => Math.min(m, Math.hypot(Math.max(I.minX - p.x, 0, p.x - I.maxX), Math.max(I.minZ - p.z, 0, p.z - I.maxZ))), Infinity); if (d > 45 || !b.lair) continue; const S = (L[b.lair.key] ??= { on: 0, t: -1e9, n: 0 }), key = `lab:${b.lair.key}`, mine = world.zombies.filter((z) => z.lair === key);
    if (mine.some((z) => z.state !== 'dead')) S.busy = true; else if (S.busy && mine.length) { S.busy = false; S.t = world.time; }
    if (!mine.length && world.time - S.t > LABS.back) { S.t = world.time - LABS.back + 1; S.busy = true; for (const [x, y, z, kind] of b.lair.list) { if (!world.farFromPlayers(x, z, 7)) continue; const q = rollZombie(world, x, z, 'lab'), K = KINDS[kind]; Object.assign(q, { kind, hp: K.hp, speed: world.rng.range(...K.speed), y, lair: key, homeX: x, homeZ: z, chunk: world.map.index(b.x, b.z) }); world.zombies.push(q); }
      for (const [x, y, z, n] of b.rats ?? []) for (let i = 0; i < n; i++) { const q = makeAnimal(world, 'rat', x + world.rng.range(-1.2, 1.2), z + world.rng.range(-1.2, 1.2)); world.animals.push(Object.assign(q, { y, herd: `${key}:${x}` })); } }
    if (!S.paper || world.time - S.paper > LABS.back) { S.paper = world.time; for (const [x, y, z, k] of b.notes ?? []) if (![...world.loot.values()].some((l) => l.it.lab === k && Math.hypot(l.x - x, l.z - z) < 1)) world.placeLoot(world.make('labnote', 1, { lab: k }), x, y + 0.05, z); }
  }
  for (const [k, S] of Object.entries(L)) if (S.on && S.on <= world.time) { S.on = 0; world.emit({ type: 'labpower', key: k, on: false, far: true }); }
}

/** E по дверях чи рубильнику. code: набрані цифри. */
export function labDoor(world, p, o, code = null) {
  const b = world.map.buildingAt(o.x, o.z, o.y); if (!b?.lab || world.broken.has(o.id)) return;
  if (o.kind === 'labcode') { if (!powered(world, b.lab)) return world.say(p, 'Кодовий замок мертвий: потрібен струм. Десь тут має бути рубильник'); if (code === null && !p.codes?.includes(b.lab)) return world.emit({ type: 'labpad', player: p.id, id: o.id }); if (code !== null && code !== codeOf(b.lab)) { if ((p.padAt ?? 0) > world.ticks) return; p.padAt = world.ticks + 1.5; world.emit({ type: 'nope', player: p.id }); world.noise(o.x, o.z, 16, p); return world.say(p, 'Код не той'); } }
  world.broken.add(o.id); for (const c of o.cols) c.gone = true; world.emit({ type: 'labopen', id: o.id, x: o.x, y: o.y + 1, z: o.z, code: o.kind === 'labcode' }); world.noise(o.x, o.z, LABS.doorNoise, p);
}
export function labSwitch(world, p, o) {
  const b = world.map.buildingAt(o.x, o.z, o.y); if (!b?.lab) return; const S = ((world.labs ??= {})[b.lab] ??= { on: 0, t: -1e9, n: 0 }); if (S.on > world.time) return world.say(p, `Струм є ще хвилин на ${Math.max(1, Math.round((S.on - world.time) * TIME.secondsPerHour / 60))}`);
  S.on = world.time + LABS.power; world.emit({ type: 'labpower', key: b.lab, on: true, x: o.x, y: o.y + 1, z: o.z }); world.noise(o.x, o.z, LABS.hum, p); world.say(p, 'Старий генератор загув. Світло протримається недовго, а шум почули всі');
}
/** Прочитати записку: код лишається в блокноті. */
export function readLab(world, p, it) { const L = LAB_SITES[it.lab]; if (!L) return; p.codes = [...new Set([...(p.codes ?? []), it.lab])]; world.say(p, `${L.name}. Код дверей: ${codeOf(it.lab)}. Записано в блокнот`); world.emit({ type: 'use', player: p.id, kind: 'service' }); }
