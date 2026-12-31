import { CLIMB } from './config.js';
import { VEHICLES, pushFromCar, toLocal, toWorld } from './vehicles.js';
import { pushFromTrailer } from './tow.js';

/*
 * Верх кожного авто, щоб на ньому можна було стояти. top [z, y]: капот, лобове, дах, багажник від носа до корми (ніс у -z, висота від землі);
 * bed [z0, z1, y]: дно кузова пікапа чи вантажівки. Числа взято з форми кузова (SPEC у carspecs.js), збіг перевіряє tests/climb.test.js.
 */
export const DECKS = {
  niva: { top: [[-1.8, 0.89], [-1.2, 0.93], [-0.62, 0.96], [-0.3, 1.56], [1, 1.58], [1.55, 1.55], [1.7, 0.96], [1.8, 0.96]] },
  volga: { top: [[-2.3, 0.8], [-2.1, 0.84], [-0.75, 0.9], [-0.68, 0.9], [-0.3, 1.39], [0.8, 1.41], [1.15, 1.38], [1.4, 0.9], [2.3, 0.84]] },
  bus: { top: [[-2.13, 1.3], [-2.02, 1.3], [-1.95, 1.93], [0.5, 2], [2.1, 1.96], [2.13, 1.3]] },
  zhiguli: { top: [[-1.99, 0.8], [-1.85, 0.82], [-0.74, 0.87], [-0.3, 1.36], [0.8, 1.38], [1.1, 1.36], [1.34, 0.88], [1.99, 0.85]] },
  lanos: { top: [[-1.99, 0.62], [-1.8, 0.7], [-1.45, 0.79], [-0.96, 0.88], [-0.2, 1.33], [0.8, 1.36], [1.45, 1.27], [1.72, 0.93], [1.97, 0.92]] },
  pickup: { top: [[-2.45, 0.96], [-2.25, 1.02], [-1, 1.1], [-0.4, 1.66], [0.55, 1.7], [0.85, 1.66], [0.96, 1.13], [2.45, 1.12]], bed: [1.08, 2.36, 0.72] },
  van: { top: [[-2.32, 0.84], [-2.15, 0.92], [-1.6, 1.08], [-0.9, 1.83], [1.2, 1.89], [2.2, 1.86], [2.24, 1.12], [2.32, 1.12]] },
  zaz: { top: [[-1.82, 0.76], [-1.6, 0.79], [-0.8, 0.84], [-0.4, 1.32], [0.6, 1.34], [0.95, 1.31], [1.1, 0.86], [1.82, 0.78]] },
  golf: { top: [[-1.99, 0.77], [-1.8, 0.82], [-0.86, 0.89], [-0.3, 1.33], [0.8, 1.37], [1.55, 1.32], [1.76, 0.91], [1.96, 0.91]] },
  uaz: { top: [[-1.98, 1.06], [-1.6, 1.1], [-0.68, 1.13], [-0.5, 1.8], [1, 1.84], [1.9, 1.79], [1.98, 1.13]] },
  raptor: { top: [[-2.94, 1.13], [-2.75, 1.2], [-1.5, 1.27], [-1.34, 1.28], [-0.65, 1.86], [0.5, 1.92], [0.98, 1.88], [1.06, 1.32], [2.92, 1.33]], bed: [1.16, 2.78, 0.9] },
  raptor3: { top: [[-2.34, 1.33], [-2.12, 1.39], [-1.3, 1.45], [-1.2, 1.45], [-0.5, 2], [0.5, 2.05], [0.9, 2.01], [1.02, 1.48], [2.62, 1.49]], bed: [1.12, 2.51, 1.06] },
  raptor2: { top: [[-2.92, 1.3], [-2.55, 1.35], [-1.6, 1.39], [-1.36, 1.39], [-0.6, 1.91], [0.55, 1.96], [1.02, 1.93], [1.08, 1.4], [2.92, 1.41]], bed: [1.18, 2.78, 0.95] },
  rhino: { top: [[-2.6, 1.18], [-2.38, 1.215], [-1.5, 1.25], [-1.45, 1.26], [-0.94, 1.86], [0.9, 1.87], [0.98, 1.32], [2.6, 1.32]], bed: [1.04, 2.5, 0.86] },
  nomad: { top: [[-2.42, 1.22], [-2.2, 1.3], [-1.35, 1.37], [-1.24, 1.38], [-0.5, 1.92], [0, 1.99], [0.5, 1.99], [0.9, 1.94], [1.02, 1.42], [2.6, 1.44]], bed: [1.14, 2.5, 1] },
  dune: { top: [[-2.38, 1.12], [-2.05, 1.22], [-1.5, 1.29], [-1.06, 1.28], [-0.2, 1.77], [0.1, 1.85], [0.35, 1.855], [0.62, 1.78], [0.84, 1.29], [1.5, 1.33], [2.42, 1.31]], bed: [0.92, 2.02, 0.92] },
  coach: { top: [[-3.2, 1.4], [-3.08, 1.4], [-2.95, 2.37], [1, 2.45], [3.1, 2.41], [3.2, 1.4]] },
  hybrid: { top: [[-2.2, 0.68], [-2, 0.77], [-1.65, 0.85], [-1.16, 0.92], [-0.2, 1.38], [0.7, 1.43], [1.4, 1.32], [1.95, 0.96], [2.2, 0.96]] },
  truck: { top: [[-3.35, 1.87], [-3.24, 1.87], [-3.15, 2.59], [-1.95, 2.67], [-1.56, 2.63], [-1.52, 1.88], [3.4, 2]], bed: [-1.14, 3.26, 1.42] },
  chumak: { top: [[-3.8, 1.82], [-3.36, 1.92], [-3.26, 2.68], [-2, 2.75], [-1.66, 2.71], [-1.44, 3.5], [3.74, 3.5], [3.8, 1.5], [4, 1.5]] },
};
const WALL = 0.14, TRAILER = { hx: 0.7, hz: 1.05, bed: 0.55, rail: 0.93 };
const line = (T, z) => { let i = 1; while (i < T.length - 1 && z > T[i][0]) i++; const [a, y] = T[i - 1], [b, w] = T[i]; return y + (w - y) * Math.max(0, Math.min(1, (z - a) / (b - a))); };

/** Висота верху авто v у його власній точці (lx, lz) від землі або null, якщо точка поза кузовом. */
export function deckY(type, lx, lz) {
  const d = VEHICLES[type], D = DECKS[type]; if (Math.abs(lx) > d.wid / 2 || Math.abs(lz) > d.len / 2) return null;
  return D.bed && lz > D.bed[0] && lz < D.bed[1] && Math.abs(lx) < d.wid / 2 - WALL ? D.bed[2] : line(D.top, lz);
}
/** Те саме для точки світу: справжня висота з нахилом кузова. */
export function carTop(v, x, z) { const [lx, lz] = toLocal(v, x, z), h = deckY(v.type, lx, lz); return h === null ? null : v.y + h - lz * (v.pitch ?? 0) + lx * (v.roll ?? 0); }
/** Верх причепа: дно кузова або борт. */
export function trailerTop(r, x, z) { const [lx, lz] = toLocal(r, x, z), T = TRAILER; return Math.abs(lx) > T.hx || Math.abs(lz) > T.hz ? null : r.y + (Math.abs(lx) < T.hx - WALL && Math.abs(lz) < T.hz - WALL ? T.bed : T.rail); }

/** Ставить тіло на верх h, якщо воно туди опустилося. was: чи стояло до кроку. */
function land(b, h, was, vy) {
  if (b.vy > 0 || b.y > h + (was ? 0.35 : 0)) return; if (!b.grounded) b.landing = was ? 0 : Math.max(0, -vy); b.y = h; b.vy = 0; b.grounded = true;
}
/** Найвище місце кузова на крок уперед чи назад: крута шибка для ніг така ж стіна, як і борт. */
const steep = (v, lx, lz, h) => { for (const d of [-0.25, 0.25]) { const [x, z] = toWorld(v, lx, lz + d), q = carTop(v, x, z); if (q > h) h = q; } return h; };
/** Авто проти гравця: стоїть зверху, їде разом із ним, поки те повзе, впирається в кабіну з капота або не проходить крізь борт. was, vy: чи стояв і як падав до кроку. */
export function meetCar(v, b, r, step, dt, was, vy) {
  let h = carTop(v, b.x, b.z); const [lx, lz] = toLocal(v, b.x, b.z);
  if (h !== null && b.y >= steep(v, lx, lz, h) - step) {
    if (b.y > h + 0.4) return false; land(b, h, was, vy); if (!b.grounded || b.y !== h) return false;
    b.x += v.vx * dt; b.z += v.vz * dt;
    if (Math.hypot(v.vx, v.vz) > CLIMB.shake) { const s = Math.sign(lx || 1) * 2.4; b.vx = v.vx * 0.8 + Math.cos(v.yaw) * s; b.vz = v.vz * 0.8 - Math.sin(v.yaw) * s; b.vy = 2.6; b.grounded = false; } // авто рушило: на даху не втриматись
    return true;
  }
  if (h !== null && b.y > v.y + 0.5) { // стоїть на капоті чи в кузові й уперся в кабіну
    for (let k = 1; k < 9; k++) for (const [dx, dz] of [[0, k], [0, -k], [-Math.sign(lx) * k, 0]]) { const X = lx + dx * 0.06, Z = lz + dz * 0.06, [x, z] = toWorld(v, X, Z), q = carTop(v, x, z); if (q !== null && b.y >= steep(v, X, Z, q) - step && b.y < q + 0.4) { b.x = x; b.z = z; land(b, q, was, vy); return true; } }
  }
  if (h === null) { const d = VEHICLES[v.type], [x, z] = toWorld(v, Math.max(-d.wid / 2, Math.min(d.wid / 2, lx)), Math.max(-d.len / 2, Math.min(d.len / 2, lz))); h = carTop(v, x, z); if (h !== null && b.y >= h - 0.12) return false; } // сходить із краю
  return pushFromCar(v, b, r);
}
/** Причіп проти гравця: у кузові можна стояти. */
export function meetTrailer(t, b, r, step, was, vy) {
  const h = trailerTop(t, b.x, b.z); if (h !== null && b.y >= h - step) { if (b.y <= h + 0.4) land(b, h, was, vy); return; }
  if (h === null && b.y >= t.y + TRAILER.bed) return; pushFromTrailer(t, b, r);
}
