import { clamp } from './rng.js';

/*
 * Вантажний відсік гелікоптера «Рогач» (kind hauler): підлога, рампа, стіни. Без імпортів світу: звідси беруть міру фізика авто, рух гравця й модель (hauler3d.js, габарити мають збігатися).
 * Осі машини: x праворуч, y угору від землі під шасі, z назад. Тангаж і крен враховано точно (toHull, outOf), тому ніхто не відстає від підлоги, коли машина нахиляється.
 * r.ramp: рампу опускають (true) чи піднімають, r.slope 0..1 скільки її вже опущено. Піднята рампа це задня стіна.
 * wall: пів ширини відсіку, aisle: пів ширини проходу між лавками екіпажу спереду, nose: далі вперед уже крісла пілотів, belly: низ корпусу, out: борт зовні, roof: верх корпусу.
 * hatch: бокові двері [z0, z1, y0, y1] з обох бортів (r.doorL, r.doorR), на землі під ними сходинки (stair: на скільки вони відходять від борту); pod, bulge: обтічники над колесами [z0, z1] і як далеко вони стирчать.
 */
export const HOLD = { floor: 0.85, wall: 1.75, z0: -4, z1: 4.6, aisle: 0.95, nose: -6.7, belly: 0.4, out: 2.05, snout: -9.1, roof: 5.15, tall: 3.6, ramp: 4.4, shut: 0.96, lip: 0.02, panel: [-1.7, 1.45, 3.75], hatch: [-6.46, -5.66, 0.9, 2.96], stair: 0.62, pod: [-2.5, 3.9], bulge: 3.1 };
const OPEN = -Math.asin((HOLD.floor - HOLD.lip) / HOLD.ramp);
/** Нахил рампи: вгору, коли піднята, донизу, коли лежить на землі. */
export const rampTurn = (r) => HOLD.shut + (OPEN - HOLD.shut) * clamp(r.slope ?? 0, 0, 1);
/** Де кінчається рампа: z. */
export const rampEnd = (r) => HOLD.z1 + HOLD.ramp * Math.cos(rampTurn(r));
/** Рампа лежить: нею ходять і їздять. */
export const lowered = (r) => (r.slope ?? 0) > 0.97;
/** Має вантажний відсік. */
export const hasHold = (r) => r?.kind === 'hauler';

/** Точка машини у світі разом із тангажем і креном. */
export function outOf(r, x, y, z) { const cl = Math.cos(r.lean ?? 0), sl = Math.sin(r.lean ?? 0), cp = Math.cos(r.pitch ?? 0), sp = Math.sin(r.pitch ?? 0), X = x * cl - y * sl, Y = x * sl + y * cl, Z = Y * sp + z * cp, s = Math.sin(r.yaw), c = Math.cos(r.yaw); return [r.x + X * c + Z * s, r.y + Y * cp - z * sp, r.z - X * s + Z * c]; }
/** Навпаки: точка світу в осях машини. */
export function toHull(r, x, y, z) {
  const dx = x - r.x, dz = z - r.z, dy = y - r.y, s = Math.sin(r.yaw), c = Math.cos(r.yaw), X = dx * c - dz * s, Z = dx * s + dz * c, cl = Math.cos(r.lean ?? 0), sl = Math.sin(r.lean ?? 0), cp = Math.cos(r.pitch ?? 0), sp = Math.sin(r.pitch ?? 0), Y = dy * cp + Z * sp;
  return [X * cl + Y * sl, Y * cl - X * sl, Z * cp - dy * sp];
}
/** Підлога чи рампа на цьому z: висота в осях машини, або null за рампою. */
export function deckAt(r, z) { if (z < HOLD.nose - 0.6) return null; if (z <= HOLD.z1) return HOLD.floor; return lowered(r) && z < rampEnd(r) ? HOLD.floor + Math.tan(rampTurn(r)) * (z - HOLD.z1) : null; }
/** Підлога просто під точкою світу (x, z): { y: висота у світі, x, z: місце в осях машини } або null. */
export function deckUnder(r, x, z, wide = HOLD.wall) {
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw), dx = x - r.x, dz = z - r.z, X = dx * c - dz * s, Z = dx * s + dz * c; if (Math.abs(X) > wide + 1 || Z < HOLD.nose - 2 || Z > HOLD.z1 + HOLD.ramp + 2) return null;
  const cl = Math.cos(r.lean ?? 0), sl = Math.sin(r.lean ?? 0), cp = Math.cos(r.pitch ?? 0), sp = Math.sin(r.pitch ?? 0); let y = HOLD.floor, lx = X, lz = Z, Y = y;
  for (let i = 0; i < 3; i++) { lx = (X + y * sl) / cl; Y = lx * sl + y * cl; lz = (Z - Y * sp) / cp; const d = deckAt(r, lz); if (d === null) return null; y = d; }
  return Math.abs(lx) > wide ? null : { y: r.y + Y * cp - lz * sp, x: lx, z: lz };
}
/** Відсік чи рампа, на яких стоїть авто (або має ось-ось стати): машина або null. */
export function bayFor(world, v) { for (const r of world.rides ?? []) if (hasHold(r) && Math.abs(r.x - v.x) < 16 && Math.abs(r.z - v.z) < 16 && Math.abs(r.y - v.y) < 4) return r; return null; }
/** Висота дороги під колесом: рампа й підлога відсіку теж дорога. y: де зараз авто, збоку на рампу воно не вистрибне. */
export function roadAt(r, x, z, y, land) { const d = r && deckUnder(r, x, z); return d && d.y > land && y > d.y - 0.45 ? d.y : land; }
/** Стіни для авто, ящики в осях машини: [x0, x1, z0, z1]. */
export function wallsFor(r) {
  const H = HOLD, l = [[-H.out, -H.wall, H.z0, H.z1], [H.wall, H.out, H.z0, H.z1], [-H.bulge + 0.1, -H.out, H.pod[0] + 0.4, H.pod[1] - 0.4], [H.out, H.bulge - 0.1, H.pod[0] + 0.4, H.pod[1] - 0.4], [-H.out, H.out, H.snout, H.z0]]; if (!lowered(r)) l.push([-H.out, H.out, H.z1, Math.min(rampEnd(r), H.z1 + 2.2)]); return l;
}
/** Чи точка (в осях машини) у відсіку або над рампою. air: скільки можна бути над підлогою. */
export function aboardAt(r, [x, y, z], air = 3.9) { const d = deckAt(r, z); return d !== null && Math.abs(x) <= HOLD.out && y > d - 0.5 && y < d + air; }

/** Чи відчинено бокові двері з того боку, де x. */
export const ajar = (r, x) => !!r[x < 0 ? 'doorL' : 'doorR'];
/** Проріз відчинених бокових дверей: підлога, далі сходинки до землі. Висота в осях машини, або null, коли це не проріз. */
export function sillAt(r, x, z) {
  const H = HOLD, [z0, z1] = H.hatch, a = Math.abs(x); if (z < z0 - 0.02 || z > z1 + 0.02 || a < H.wall - 0.4 || !ajar(r, x)) return null; if (a <= H.out - 0.05) return H.floor;
  const k = (a - H.out + 0.05) / H.stair; return r.down && k < 1.08 ? H.floor * (1 - Math.min(1, k)) : null;
}
/** Гравець проти машини: усередині стоїть на підлозі й не проходить крізь борти, ззовні не проходить у корпус. was, vy: чи стояв і як падав до кроку, inn: до кроку був на борту. */
export function meetHold(r, b, rad, step, was, vy, inn = false) {
  const H = HOLD; let [x, y, z] = toHull(r, b.x, b.y, b.z); if (Math.abs(x) > H.bulge + rad || z < H.snout - rad || z > H.z1 + H.ramp + 0.3) return false;
  const [h0, h1] = H.hatch, sill = sillAt(r, x, z); if (sill !== null && y >= sill - step - 0.1 && y < sill + 2 && (inn || was || y < sill + 0.4)) { // у прорізі бокових дверей: підлога, сходинки й одвірки
    if (Math.abs(x) > H.wall - rad) { const to = clamp(z, h0 + rad, h1 - rad); z += clamp(to - z, -0.06, 0.06); } if (y <= sill + (was && b.vy <= 0 ? 0.35 : 0) && b.vy <= 0) { if (!b.grounded) b.landing = was ? 0 : Math.max(0, -vy); y = sill; b.vy = 0; b.grounded = true; } y = Math.max(y, sill); [b.x, b.y, b.z] = outOf(r, x, y, z); return b.grounded && y === sill;
  }
  if (Math.abs(x) >= H.out - 0.05 && z > h0 - 0.1 && z < h1 + 0.1 && ajar(r, x) && !r.down) return false; // вистрибнув крізь двері
  const d = deckAt(r, clamp(z, H.nose, 99)), on = (z > H.nose - 0.5 || inn) && d !== null && y >= d - step - (inn ? 0.5 : 0) && y < d + H.tall && (inn || z > H.z1 || Math.abs(x) < H.wall);
  if (on) {
    if (z < H.z1 || !lowered(r)) { const bay = z > h0 - 0.25 && z < h1 + 0.25 && Math.abs(x) > H.aisle; if (bay) z = clamp(z, h0 - 0.05, h1 + 0.05); const w = (z < H.z0 && !bay ? H.aisle + rad : H.wall) - rad; x = clamp(x, -w, w); z = clamp(z, H.nose + 0.3, lowered(r) ? 99 : H.z1 - rad); } else if (Math.abs(x) > H.wall) return false;
    const f = deckAt(r, z) ?? H.floor; if (y <= f + (was && b.vy <= 0 ? 0.35 : 0) && b.vy <= 0) { if (!b.grounded) b.landing = was ? 0 : Math.max(0, -vy); y = f; b.vy = 0; b.grounded = true; } y = Math.max(y, f);
    [b.x, b.y, b.z] = outOf(r, x, y, z); return b.grounded && y === f;
  }
  if (inn && z > H.z1 - rad && !lowered(r) && Math.abs(x) <= H.out) { // рампа піднімається під ногами: з'їжджає всередину
    z = Math.max(H.z1 - rad, z - 0.14); y = Math.max(y, H.floor + Math.tan(rampTurn(r)) * Math.max(0, z - H.z1)); b.vy = 0; b.grounded = true; [b.x, b.y, b.z] = outOf(r, x, y, z); return true;
  }
  return keepOff(r, b, rad);
}
/** Не пускає крізь корпус ззовні: людину, зомбі, мотоцикл. */
export function keepOff(r, b, rad) {
  const H = HOLD, tail = lowered(r) ? H.z1 : Math.min(rampEnd(r), H.z1 + 1.9), [x, y, z] = toHull(r, b.x, b.y, b.z); if (y > H.roof || y + 1.7 < H.belly) return false; let box = [H.snout, tail];
  if (lowered(r) && z > H.z1 && z < rampEnd(r) - 0.6 && Math.abs(x) < H.wall + rad && y < deckAt(r, z) - 0.3) box = [H.z1, rampEnd(r)]; // під опущену рампу не залізти
  const side = Math.abs(z - (H.pod[0] + H.pod[1]) / 2) < (H.pod[1] - H.pod[0]) / 2 - 0.5 && y < 1.9; if (side) box = [H.pod[0] + 0.5, H.pod[1] - 0.5]; // обтічник над колесами
  const hx = (side ? H.bulge - 0.2 : H.out) + rad, m = (box[0] + box[1]) / 2, hz = (box[1] - box[0]) / 2 + rad; if (Math.abs(x) >= hx || Math.abs(z - m) >= hz) return false;
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw), px = hx - Math.abs(x), pz = hz - Math.abs(z - m), mx = px < pz ? Math.sign(x || 1) * px : 0, mz = px < pz ? 0 : Math.sign(z - m || 1) * pz; b.x += mx * c + mz * s; b.z += -mx * s + mz * c; return true;
}
/** Чи вилетить куля з відсіку: лише крізь отвір опущеної рампи. o, d в осях машини. Повертає відстань до отвору або null. */
export function throughRamp(r, o, d) { if (!lowered(r) || d[2] <= 0.05) return null; const t = (HOLD.z1 - o[2]) / d[2], x = o[0] + d[0] * t, y = o[1] + d[1] * t; return o[2] >= HOLD.z1 ? 0 : Math.abs(x) < HOLD.wall && y > HOLD.floor && y < HOLD.floor + HOLD.tall ? t : null; }
/** Те саме крізь відчинені бокові двері. */
export function throughDoor(r, o, d) { if (Math.abs(d[0]) < 0.05 || !ajar(r, d[0])) return null; const H = HOLD, t = (Math.sign(d[0]) * H.out - o[0]) / d[0], y = o[1] + d[1] * t, z = o[2] + d[2] * t, [z0, z1, y0, y1] = H.hatch; return Math.abs(o[0]) >= H.out ? 0 : z > z0 && z < z1 && y > y0 && y < y1 ? t : null; }
/** Напрям світу в осях машини (без нахилу: його дає погляд самого гравця). */
export const turned = (r, dx, dy, dz) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw); return [dx * c - dz * s, dy, dx * s + dz * c]; };
