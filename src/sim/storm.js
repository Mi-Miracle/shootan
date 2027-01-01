import { inPocket } from './breachdata.js';
import { beyond } from './geography.js';
import { RIFT, ZONE_LIFE } from './config.js';
import { freeSpot } from './animals.js';
import { cabinSky } from './carlock.js';
import { havenAt } from './haven.js';
import { ITEMS } from './items.js';
import { pickMutant } from './mutants.js';
import { sideOf, sos } from './radio.js';
import { riftsNear } from './rift.js';
import { clamp } from './rng.js';
import { buildingAt } from './senses.js';
import { roomSky } from './camper.js';
import { skyIn } from './shelter.js';
import { wornStats } from './wear.js';
import { KINDS, makeZombie } from './zombies.js';

/*
 * Що робить заграва, крім самого неба (його веде stepStorm у rift.js).
 * За кілька хвилин її чує лише рація (callOut); warn: на ЧАЕС і в Прип'яті виють ревуни (HOWLERS), рація рахує секунди, люди біжать під дах, звірі тікають; peak: небо палить і кілька разів б'є ударною хвилею (RIFT.waves), хто лишився надворі, той гине;
 * потім: зсуви на нових місцях, просто неба лежать свіжі знахідки, зомбі якийсь час лютують (storm.rage), а з лісу виходять мутанти.
 * Ні авто, ні захисний костюм заграви не переживуть, лише дають трохи часу добігти. Дах рятує, але крізь вибиті вікна поруч небо дістає: відійди від вікна або забий його дошками.
 */

/** Скільки неба падає на гравця: 1 просто неба, в авто менше, коли зачинено (cabinSky), у будинку скільки світить крізь вибиті вікна (skyIn), 0 в укритті. */
export function openSky(world, p) {
  if (p.mercy > 0 || inPocket(p.x)) return 0; if (p.room) { const v = world.carOf(p); return v ? roomSky(v, p) : 1; }
  if (p.y < world.map.terrain.height(p.x, p.z) - 1.5 && !world.map.terrain.denAt?.(p.x, p.z)) return 0; const b = buildingAt(world, p.x, p.z, p.y); if (!b) { const v = p.vehicle === null ? null : world.carOf(p); return v ? cabinSky(v) : p.vehicle !== null ? 0.5 : 1; }
  return skyIn(world, b, p.x, p.y, p.z);
}

/** Початок: звірі тікають, загони чують сирени. */
export function alarm(world) { for (const a of world.animals) if (a.state !== 'dead') a.scare = { x: a.x + world.rng.range(-3, 3), z: a.z + world.rng.range(-3, 3), k: 1 }; }

/** Виклики по рації: [фаза, коли до її кінця лишилося стільки секунд, що кажуть]. Чути на будь-якій частоті, лише б рацію було ввімкнено. */
const CALLS = [
  ['calm', 300, (t) => `Пост на станції, усім на хвилі. Прилади пішли вгору. Заграва десь за ${Math.max(1, Math.round(t / 60))} хв, тримайтеся ближче до укриттів`],
  ['warn', RIFT.warn - 2, () => 'Увага, всім, хто чує! Заграва! Ревуни ввімкнено, є півтори хвилини. Під землю або під дах, подалі від вибитих вікон'],
  ['warn', 45, () => 'Сорок п\'ять секунд. Кидайте все й біжіть. В авто не пересидите, костюм не врятує'],
  ['warn', 15, () => 'П\'ятнадцять секунд. Хто лишиться надворі, той не вернеться'],
  ['peak', RIFT.peak - 3, () => 'Почалося. Не виходьте, що б ви не чули. Буде три удари'],
];
const ORDER = ['calm', 'warn', 'peak'];
/** Попередження по рації. S.call: котрий виклик наступний; ті, чий час уже минув, пропускаємо. */
export function callOut(world) {
  const S = world.storm; S.call ??= 0; while (S.call < CALLS.length) { const [phase, at, text] = CALLS[S.call], d = ORDER.indexOf(S.phase) - ORDER.indexOf(phase); if (d < 0 || (d === 0 && S.t > at)) return; S.call++; if (d === 0 && (S.call === CALLS.length || CALLS[S.call][0] !== phase || S.t > CALLS[S.call][1])) sos(world, text(S.t)); }
}
/** Відбій: заграва минула. */
export function standDown(world) { world.storm.call = 0; sos(world, 'Відбій. Заграва пройшла. Хто живий, озвіться. Зсуви переїхали, старим стежкам не вірте'); }

/** Одна ударна хвиля: по всіх, хто не під дахом. */
export function shockwave(world, n) {
  world.emit({ type: 'wave', n }); const nobody = (q) => ({ id: null, kills: 0, x: q.x, z: q.z }), r = world.rng;
  for (const p of world.players.values()) if (p.alive) { p.open = openSky(world, p); if (p.open > 0.02) { const W = wornStats(p); world.hurt(p, RIFT.wave[Math.min(n, RIFT.wave.length) - 1] * p.open * (1 - (W.seal ?? 0) * 0.4) * (1 - (W.lead ?? 0) * 0.4), 'sky'); if (p.open > 0.4) { p.stamina = Math.min(p.stamina, 25); p.vx += r.range(-3, 3); p.vz += r.range(-3, 3); } } }
  for (const z of [...world.zombies]) {
    if (z.state === 'dead' || buildingAt(world, z.x, z.z, z.y) || havenAt(world.map, z.x, z.z)) continue;
    if (z.side) { world.hurtZombie(z, r.range(...RIFT.waveFolk), nobody(z), 0, 0, 0); z.stun = 1.5; } else if (!KINDS[z.kind].mutant && r.chance(RIFT.waveKill)) world.hurtZombie(z, 999, nobody(z), 0, 0, 0);
  }
}

/** Найближчий дах для людини Зони, або null. Рахується раз на заграву. */
export function refuge(world, z) {
  if (z.den?.n === world.storm.n) return z.den.at; let at = null, bd = RIFT.run;
  for (const b of world.map.buildings) { const I = b.inside; if (!I || !b.doors.length || b.type === 'ruin') continue; for (const q of b.doors) { const d = Math.hypot(q.ox - z.x, q.oz - z.z); if (d < bd) { bd = d; const l = Math.hypot(q.ix - q.ox, q.iz - q.oz) || 1; at = [q.ix + (q.ix - q.ox) / l * 1.4 + (z.id % 3 - 1) * 0.8, q.iz + (q.iz - q.oz) / l * 1.4 + (z.id % 2) * 0.8]; if (at[0] < I.minX + 0.4 || at[0] > I.maxX - 0.4 || at[1] < I.minZ + 0.4 || at[1] > I.maxZ - 0.4) at = [clamp(at[0], I.minX + 0.6, I.maxX - 0.6), clamp(at[1], I.minZ + 0.6, I.maxZ - 0.6)]; } } }
  z.den = { n: world.storm.n, at }; return at;
}
/** Куди людині бігти під загравою: рух для stepPerson, або null, якщо живе своїм життям. */
export function hideStep(world, z) {
  const S = world.storm; if (S.phase === 'calm') return null; const inside = buildingAt(world, z.x, z.z, z.y), at = refuge(world, z); if (inside) { if (z.state === 'chase') return null; const l = at ? Math.hypot(at[0] - z.x, at[1] - z.z) : 0; return { gx: at?.[0] ?? z.x, gz: at?.[1] ?? z.z, speed: l > 0.8 && l < 12 ? 1.4 : 0, face: l > 0.8 ? undefined : z.yaw }; }
  if (z.state === 'chase' && S.phase === 'warn' && S.t > 35) return null; if (!at) return S.phase === 'peak' ? { gx: z.x, gz: z.z, speed: 0, face: z.yaw } : null;
  if (z.state === 'chase') Object.assign(z, { state: 'idle', target: null, foe: null, timer: 3, load: 0 }); return { gx: at[0], gz: at[1], speed: 3.8 };
}

/** Після заграви: свіжі знахідки просто неба, мутанти, люті зомбі. */
export function aftermath(world) {
  const r = world.rng; world.storm.rage = RIFT.rage;
  for (const p of world.players.values()) {
    if (!p.alive || inPocket(p.x)) continue; const near = riftsNear(world, p.x, p.z, 165).filter((a) => a.find && !world.riftTaken.has(a.id)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, r.chance(0.4) ? 2 : 1);
    near.forEach((a, i) => { world.riftTaken.add(a.id); const l = world.placeLoot(world.make(a.find.item), a.find.x, a.y + 3, a.find.z), d = Math.round(Math.hypot(l.x - p.x, l.z - p.z) / 10) * 10; l.fresh = true; world.emit({ type: 'reveal', x: l.x, y: l.y + 0.2, z: l.z }); if (!i) world.say(p, `Небо щось лишило просто неба: ${ITEMS[l.it.item].name.toLowerCase()}, ${d} м ${sideOf(l.x - p.x, l.z - p.z)}. Лежить у зсуві`); });
    if (havenAt(world.map, p.x, p.z, 120)) continue; const place = world.map.chunkAt?.(p.x, p.z)?.place;
    for (let n = r.int(...RIFT.prowl), i = 0; n > 0 && i < 30 && world.zombies.length < ZONE_LIFE.zombies + 6; i++) { const a = r.range(0, 6.283), d = r.range(80, 140), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (beyond(x, z, -3) || !freeSpot(world, x, z, 70)) continue; const b = makeZombie(world, x, z, pickMutant(r, place)); Object.assign(b, { state: 'search', tx: p.x + r.range(-25, 25), tz: p.z + r.range(-25, 25), timer: 25, aware: 0.4 }); world.zombies.push(b); n--; }
  }
}
/** У скільки разів зомбі зараз пильніші й швидші. */
export const fury = (world) => (world.storm.rage > 0 ? RIFT.fury : 1);
