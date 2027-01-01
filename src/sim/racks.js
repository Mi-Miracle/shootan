/*
 * Багажні місця авто: куди стає скриня, ящик чи діжка. Свої для кожної моделі: у легковика дах, у пікапа кузов, у бусика два місця на даху й два всередині за сидіннями.
 * [гніздо, назва, x, y, z, найбільша ширина, висота, довжина]; y: на чому стоїть. Гнізда живуть у v.att поруч із деталями, але деталями не рахуються.
 */
import { SPARE, VEHICLES } from './vehicles.js';
import { bayOf, baysOf } from './chairs.js';
import { HOUSE_GUNS, HOUSE_RACKS } from './camperdata.js';
import { APC_GUNS, APC_RACKS } from './apcdata.js';
import { findSpace, loaded, putInCargo } from './inventory.js';
import { ITEMS } from './items.js';

const roof = (y, l, w = 1.05) => l.map((z, i) => [`rack${i + 1}`, l.length > 1 ? `Дах ${i + 1}` : 'Дах', 0, y, z, w, 1, 1.4]);
export const RACKS = {
  niva: roof(1.7, [0.56]), volga: roof(1.53, [0.28]), zhiguli: roof(1.49, [0.3]), lanos: roof(1.48, [0.34]), zaz: roof(1.45, [0.22], 0.85), golf: roof(1.47, [0.34]),
  bus: roof(2.15, [-0.75, 0.72]), van: [...roof(2.02, [0.2]), ['rack3', 'Багажник, скриня', -0.4, 0.44, 1.5, 0.72, 0.62, 1], ['rack4', 'Багажник, діжка', 0.4, 0.44, 1.5, 0.72, 1, 1]], uaz: [['rack1', 'Дах 1', 0, 1.94, 0.12, 1.1, 1, 0.84], ['rack2', 'Дах 2', 0, 1.94, 0.98, 1.1, 1, 0.84]],
  pickup: [['rack1', 'Кузов 1', -0.31, 0.74, 1.53, 0.6, 1, 0.86], ['rack2', 'Кузов 2', 0.31, 0.74, 1.53, 0.6, 1, 0.86], ['rack3', 'Кузов, край', 0, 0.74, 2.14, 1.4, 1, 0.42]],
  raptor: [['rack1', 'Кузов 1', -0.42, 0.93, 1.62, 0.8, 1, 0.9], ['rack2', 'Кузов 2', 0.42, 0.93, 1.62, 0.8, 1, 0.9], ['rack3', 'Кузов, край', 0, 0.93, 2.38, 1.5, 1, 0.58], ['rack4', 'Дах', 0, 2.04, 0.18, 1.1, 0.7, 1.4]],
  raptor3: [['rack1', 'Кузов 1', -0.4, 1.09, 1.62, 0.76, 0.9, 0.8], ['rack2', 'Кузов 2', 0.4, 1.09, 1.62, 0.76, 0.9, 0.8], ['rack3', 'Кузов, край', 0, 1.09, 2.3, 1.4, 0.9, 0.42]],
  rhino: [['rack1', 'Кузов 1', -0.42, 0.89, 1.56, 0.78, 0.9, 0.86], ['rack2', 'Кузов 2', 0.42, 0.89, 1.56, 0.78, 0.9, 0.86], ['rack3', 'Кузов, край', 0, 0.89, 2.29, 1.5, 0.9, 0.42]],
  nomad: [['rack1', 'Дах, перед', 0, 2.07, 0, 1.36, 0.9, 0.8], ['rack2', 'Дах, зад', 0, 2.07, 0.81, 1.36, 0.9, 0.8], ['rack3', 'Кузов 1', -0.42, 1.03, 1.5, 0.82, 0.9, 0.66], ['rack4', 'Кузов 2', 0.42, 1.03, 1.5, 0.82, 0.9, 0.66], ['rack5', 'Кузов, край', 0, 1.03, 2.29, 1.5, 0.9, 0.42]],
  dune: [['rack1', 'Ніша за кабіною', 0, 0.95, 1.45, 1.18, 0.8, 0.98]],
  chumak: HOUSE_RACKS, apc: APC_RACKS.apc, apclab: APC_RACKS.apclab,
  coach: roof(2.6, [-1.6, 0, 1.6], 1.2), hybrid: roof(1.55, [0.34]),
  truck: [...[-0.44, 0.76, 1.96].flatMap((z, i) => [-1, 1].map((s) => [`rack${i * 2 + (s < 0 ? 1 : 2)}`, `Кузов ${i * 2 + (s < 0 ? 1 : 2)}`, s * 0.53, 1.45, z, 1, 1.2, 1.14])), ['rack7', 'Кузов, край', 0, 1.45, 2.88, 2, 1.2, 0.62]],
  raptor2: [['rack1', 'Кузов 1', -0.43, 0.98, 1.64, 0.82, 1, 0.9], ['rack2', 'Кузов 2', 0.43, 0.98, 1.64, 0.82, 1, 0.9], ['rack3', 'Кузов, край', 0, 0.98, 2.42, 1.55, 1, 0.58], ['rack4', 'Дах', 0, 2.08, 0.22, 1.1, 0.7, 1.4]],
};
/**
 * Запаски: пікап класу «Топ» возить дві (гнізда spare1 і spare2, такі самі деталі, як колеса), пікап нижчого класу одну, на правій половині кузова лише скриня. Стоять сторч поруч одразу за кабіною, протектором назад, під червоними ременями.
 * at [x, y, z]: середина колеса; clash: яке багажне місце займає кожна. Новий пікап потребує запису.
 * «Бархан» возить одну: лежить у ніші за кабіною, tilt: перед піднято на стільки радіанів. Один у «Тихоні» лежить у багажнику (boot: дістати лише з піднятою лядою), у бронетранспортерів висить на лівому борту (flank, малює apc3d.js).
 */
const ONE = ['pickup', 'raptor'];
const SPARES = { hybrid: { tilt: 0, boot: true, spare1: [0, 0.5, 1.72], clash: {} }, apc: { flank: true, spare1: [-1.47, 2.1, 2.8], clash: {} }, apclab: { flank: true, spare1: [-1.47, 2.1, 2.8], clash: {} }, dune: { tilt: 0.34, spare1: [0, 1.27, 1.45], clash: { spare1: ['rack1'] } }, ...Object.fromEntries(Object.entries({
  pickup: [0.165, 1.12, 1.51], raptor: [0.2, 1.38, 1.64], raptor2: [0.215, 1.44, 1.66], raptor3: [0.205, 1.57, 1.605], rhino: [0.21, 1.34, 1.63], nomad: [0.21, 1.5, 1.615, 'rack3', 'rack4'],
}).map(([t, [x, y, z, l = 'rack1', r = 'rack2']]) => [t, ONE.includes(t) ? { spare1: [-x, y, z], clash: { spare1: [l] } } : { spare1: [-x, y, z], spare2: [x, y, z], clash: { spare1: [l], spare2: [r] } }])) };
export const bedSpares = (type) => SPARES[type] ?? null;
/** Чи зайняте місце запаски скринею. */
export const spareClash = (v, slot) => !!SPARES[v.type]?.clash[slot]?.some((s) => v.att[s]);
/** Чи зайняте багажне місце запаскою. */
const underSpare = (v, slot) => { const S = SPARES[v.type]; return !!S && Object.keys(S.clash).some((s) => v.att[s] && S.clash[s].includes(slot)); };
/** Тримачі зброї є лише в класу «Топ»: зовні на задньому склі, у «Тихоні» за спинкою заднього дивана, у «Чумака» й бронетранспортерів усередині. Гніздо → [x, y, z] середини зброї. Гнізда gun1, gun2 лежать у v.att, дивиться на них gunrack.js. */
export const GUNRACKS = { rhino: { gun1: [0, 1.72, 1.03], gun2: [0, 1.5, 1.04] }, raptor2: { gun1: [0, 1.88, 1.08], gun2: [0, 1.64, 1.13] }, raptor3: { gun1: [0, 1.94, 0.99], gun2: [0, 1.7, 1.06] }, nomad: { gun1: [0, 1.84, 1.03], gun2: [0, 1.6, 1.09] }, dune: { gun1: [0, 1.64, 0.79], gun2: [0, 1.43, 0.9] },
  truck: { gun1: [0, 2.6, -1.44], gun2: [0, 2.38, -1.42] }, hybrid: { gun1: [0, 0.94, 1.36], gun2: [0, 0.72, 1.36] }, chumak: HOUSE_GUNS, apc: APC_GUNS.apc, apclab: APC_GUNS.apclab };
/** Чи не дістати до того, що в багажнику: ляду зачинено, гравець не позаду або дивиться на самий поріг, там E зачиняє ляду. o, d: погляд в осях авто. */
export const inBoot = (v, o, d) => { const V = VEHICLES[v.type], L = V.len / 2; return !!SPARES[v.type]?.boot && ((!!v.att.trunk && !v.open?.trunk) || o[2] < L - 0.3 || (o[2] > L && o[1] + (d[1] * (L - o[2])) / (d[2] || -1e-6) < V.belt - 0.09)); };
const all = {};
/** Усі місця моделі: багажні й ті, що звільняють зняті крісла (chairs.js). */
export const placesOf = (type) => (all[type] ??= [...RACKS[type] ?? [], ...baysOf(type)]);
export const racksOf = (type) => [...placesOf(type).map((r) => r[0]), ...Object.keys(GUNRACKS[type] ?? {})];
export const rackAt = (type, slot) => placesOf(type).find((r) => r[0] === slot) ?? null;
/** Чи можна зараз сюди ставити: замість крісла лише тоді, як його знято. */
export const rackFree = (v, slot) => { const c = bayOf(slot); return v.att[slot] === null && (!c || v.att[c] === null) && !underSpare(v, slot); };
/** Як стане ящик: 'along' довшим боком уздовж авто, 'across' упоперек, null: завеликий. */
export function rackFits(type, slot, d) {
  const R = rackAt(type, slot); if (!R || !d.dim) return null; const [w, h, l] = d.dim, [, , , , , W, H, L] = R; if (h > H) return null;
  const a = w <= W && l <= L, b = l <= W && w <= L; return a && (!b || W >= L || l > w) ? 'across' : b ? 'along' : a ? 'across' : null;
}
/** Місця обвісу моделі за видами. places: скільки їх разом (запаска й скриня на спільному місці рахуються разом), межу за класом дає CLASS.slots. */
export function kitOf(type) {
  const S = SPARES[type], spares = S ? Object.keys(S).filter((s) => /^spare\d$/.test(s)) : [], chest = (RACKS[type] ?? []).length, gun = Object.keys(GUNRACKS[type] ?? {}).length, shared = new Set(spares.flatMap((s) => S.clash[s] ?? [])).size;
  const own = SPARE.includes(type) ? 1 : 0; return { chest, spare: spares.length + own, gun, places: chest + gun + own + Math.max(0, spares.length - shared) };
}
/** Збереження до рангів: річ із місця, якого в цієї моделі більше немає, переходить на інше вільне місце авто, тоді в багажник, а не влізла, лягає поруч із бортом. */
export function evict(world, v, slots) {
  const keep = new Set([...slots, ...racksOf(v.type)]); for (const s of Object.keys(v.att)) {
    if (keep.has(s)) continue; const it = v.att[s]; delete v.att[s]; if (!it) continue; const d = ITEMS[it.item], rack = d.dim && RACKS[v.type].find(([r]) => rackFree(v, r) && rackFits(v.type, r, d)); if (rack) { v.att[rack[0]] = it; continue; }
    const q = !loaded(it) && findSpace(v, it); if (q) { putInCargo(v, it, q.x, q.y, q.r); continue; } const c = Math.cos(v.yaw), k = Math.sin(v.yaw); world.placeLoot(it, v.x + c * 1.7, v.y + 0.4, v.z - k * 1.7);
  }
}
