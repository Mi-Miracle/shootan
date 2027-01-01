/*
 * Крісла авто: кожне окрема деталь у власному гнізді v.att (seat водій, pass поруч, r1L, r1R, r2L… ззаду), у всіх це предмет seat. Без імпортів, щоб не було кола.
 * Порожнє гніздо (null): крісло знято, сісти нема на що, зате на його місце стає скриня чи діжка: багажне місце bay_<крісло> у racks.js.
 * ROWS: z задніх рядів, мають збігатися з rows (в автобуса salon) у src/client/carspecs.js. Нове авто потребує запису.
 */
export const ROWS = { niva: [0.92], volga: [1], bus: [0.25, 1.15], zhiguli: [0.86], lanos: [0.86], pickup: [0.46], van: [0.42], zaz: [0.72], golf: [0.86], uaz: [0.86], raptor: [0.6], raptor2: [0.62], raptor3: [0.55], rhino: [0.42], nomad: [0.55], dune: [], coach: [-1.05, 0.98, 1.74, 2.5], hybrid: [0.88], truck: [], chumak: [], apc: [], apclab: [] };
const made = {};
/** Крісла моделі, крім водійського. */
export const chairsOf = (type) => (made[type] ??= ['pass', ...ROWS[type].flatMap((_, i) => [`r${i + 1}L`, `r${i + 1}R`])]);
export const isChair = (slot) => slot === 'seat' || slot === 'pass' || /^r\d[LR]$/.test(slot);
/** Чи знято це крісло. Прохід автобуса кріслом не є. */
export const noChair = (v, id) => v.att[id] === null;
export const chairName = (id) => (id === 'seat' ? 'Крісло водія' : id === 'pass' ? 'Крісло поруч' : `${+id[1] > 1 ? `Ряд ${id[1]}` : 'Заднє'} ${id[2] === 'L' ? 'ліве' : 'праве'}`);
const bays = {};
/** Місця на підлозі, які звільняють зняті крісла: так само, як рядки RACKS. x і z ставить модель за самим кріслом, y за підлогою. */
export const baysOf = (type) => (bays[type] ??= chairsOf(type).map((s) => [`bay_${s}`, `Замість: ${chairName(s).toLowerCase()}`, 0, 0, 0, 0.58, 0.95, type === 'coach' ? 0.72 : 0.84]));
export const bayOf = (slot) => (slot.startsWith('bay_') ? slot.slice(4) : null);
