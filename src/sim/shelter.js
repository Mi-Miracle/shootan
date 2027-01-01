import { inPocket } from './breachdata.js';
import { RIFT } from './config.js';
import { sideOf } from './radio.js';
import { hash2 } from './rng.js';
import { buildingAt } from './senses.js';

/*
 * Укриття від заграви. Повністю ховають підвали, бункери й кімнати з дахом, де жодне вибите й не забите вікно не дивиться просто на гравця.
 * Небо, що дістало крізь вікно, слабшає з відстанню (RIFT.leak); стіни його спиняють, тож ванна чи коридор без вікон теж рятують.
 * Де укриття стоять на мапі: сховки dens.js, місця їм шукає placeShelters у stalker.js; чи всюди до них можна добігти, перевіряє tests/shelter.test.js.
 */

/** У частини хат вибиті вікна давно забиті дошками: ставить позначку q.nailed і повертає перешкоди. Викликати, коли вже відомо, які шибки цілі. */
export function nailUp(buildings) {
  const out = []; for (const b of buildings) if (!b.home && /^(house|bighouse|shed|shop|barracks)$/.test(b.type) && hash2(b.x, b.z, 52) < 0.6) for (const q of b.panes) if (!q.whole) {
    q.nailed = true; const X = Math.abs(Math.cos(q.rot)) * q.w / 2 + Math.abs(Math.sin(q.rot)) * 0.09, Z = Math.abs(Math.sin(q.rot)) * q.w / 2 + Math.abs(Math.cos(q.rot)) * 0.09; out.push({ minX: q.x - X, maxX: q.x + X, minZ: q.z - Z, maxZ: q.z + Z, minY: q.y - q.h / 2, maxY: q.y + q.h / 2, mat: 'wood' });
  } return out;
}

/** Чи вікно пускає небо: вибите (або від початку порожнє) чи відчинене й не забите дошками. */
const gap = (world, q) => !(q.whole && !world.broken.has(q.brk) && world.doors?.get(q.brk) !== 1) && !world.boarded?.(q);

/** Скільки неба дістає до точки в будинку b: RIFT.bare, якщо над головою нема даху, інакше те, що світить крізь вікна. y: рівень ніг. */
export function skyIn(world, b, x, y, z) {
  const C = world.map.col; if (!C.raycast(x, y + 1.2, z, 0, 1, 0, 60)) return RIFT.bare; const [far, most] = RIFT.leak; let leak = 0;
  for (const q of b.panes ?? []) {
    const d = Math.hypot(q.x - x, q.z - z), k = most * (1 - d / far); if (k <= leak || Math.abs(q.y - y - 1) > 1.6 || !gap(world, q)) continue;
    const l = Math.max(0.3, d), sx = q.x + (x - q.x) / l * 0.3, sz = q.z + (z - q.z) / l * 0.3; if (C.clear(sx, q.y, sz, x, y + 1.3, z)) leak = k;
  } return leak;
}

/** Місце в будинку, куди небо не дістає зовсім: [x, y, z], або null. Дивимося нижній поверх. */
export function safeSpot(world, b) {
  const I = b.inside, C = world.map.col, y = b.y + 0.12, cx = (I.minX + I.maxX) / 2, cz = (I.minZ + I.maxZ) / 2; let at = null, best = Infinity; if (!I) return null;
  const nx = Math.min(12, Math.max(2, Math.round((I.maxX - I.minX) / 1.1))), nz = Math.min(12, Math.max(2, Math.round((I.maxZ - I.minZ) / 1.1)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = I.minX + 0.6 + (I.maxX - I.minX - 1.2) * i / (nx - 1), z = I.minZ + 0.6 + (I.maxZ - I.minZ - 1.2) * j / (nz - 1), d = Math.hypot(x - cx, z - cz); if (d >= best) continue;
    const up = C.raycast(x, y + 0.3, z, 0, 1, 0, 60); if (!up || up.t < 1.5 || skyIn(world, b, x, y, z) > 0) continue; best = d; at = [x, y, z];
  } return at;
}

/** Найближче укриття серед складених ділянок: { x, z, d, b } (x, z: двері), або null. На одну заграву кожен будинок рахуємо раз. */
export function nearestShelter(world, x, z, far = 700) {
  const S = world.storm, memo = S && world.shelters?.n === S.n && world.shelters.v === world.broken.size + world.forts.length + (world.vents ?? 0) * 1e6 ? world.shelters : (world.shelters = { n: S?.n, v: world.broken.size + world.forts.length + (world.vents ?? 0) * 1e6, m: new Map() });
  const list = []; for (const b of world.map.rooms ?? world.map.buildings) { if (!b.inside || !(b.doors.length || b.hatch)) continue; let d = Infinity, at = null; for (const q of b.hatch ? [{ ox: b.hatch.x, oz: b.hatch.z }] : b.doors) { const l = Math.hypot(q.ox - x, q.oz - z); if (l < d) { d = l; at = q; } } if (d < far) list.push({ b, d, x: at.ox, z: at.oz }); }
  for (const o of list.sort((a, b) => a.d - b.d)) { if (!memo.m.has(o.b)) memo.m.set(o.b, !!safeSpot(world, o.b)); if (memo.m.get(o.b)) return o; } return null;
}

/** Порада гравцеві перед загравою: куди бігти. Кладе p.den (його малюють мапа й край екрана). */
export function guide(world, p, aloud) {
  if (!p.alive || inPocket(p.x)) return; const b = p.vehicle === null ? buildingAt(world, p.x, p.z, p.y) : null, sky = p.mercy > 0 ? 1 : p.open ?? 1; if (sky <= 0) { p.den = null; if (aloud) world.say(p, 'Тут небо не дістане. Перечекай і не виходь'); return; }
  const o = nearestShelter(world, p.x, p.z); p.den = o ? { x: Math.round(o.x * 10) / 10, z: Math.round(o.z * 10) / 10 } : null; if (!aloud) return;
  if (b && sky < 0.4) world.say(p, o?.b === b ? 'Тут світить крізь вибите вікно: відійди вглиб від вікон або забий їх дошками' : 'Крізь вибиті вікна небо дістане. Забий їх дошками або шукай інший дах');
  else world.say(p, o ? `Найближче укриття: ${Math.max(5, Math.round(o.d / 10) * 10)} м ${sideOf(o.x - p.x, o.z - p.z)}` : 'Укриття поруч нема. В авто не пересидиш, але воно довезе: шукай дах або підвал');
}
