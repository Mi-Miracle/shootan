import { stockApc } from './apc.js';
import { HOLD, bayFor, roadAt, toHull, wallsFor } from './hold.js';
import { BATTERY, CLASS, CRASH, MATTER, YEAR } from './config.js';
import { breakForce, crumple, crackSome, flatTyres, freshWear, matterOf, smash } from './damage.js';
import { partFor } from './items.js';
import { hash2 } from './rng.js';
import { chairsOf, isChair } from './chairs.js';
import { bedSpares, racksOf, spareClash } from './racks.js';
import { jolt } from './carlock.js';
import { can, ease } from './skills.js';

// len, wid, h: габарити; base: колісна база; off: швидкість поза дорогою; seat: очі водія [x, y, z], машина дивиться в -z
// armor: у скільки разів міцніший за свій клас (броня; шибки тримають ARMOR.glass шкоди, див. damage.js); cls: клас (CLASSES); remote: двигун заводиться з брелка (carlock.js); belt: низ вікон; cabin: від лобового до заднього скла; hood: чи є капот; lamp: [x, y] фари, якщо вона не на звичному місці; rear: двигун ззаду, повітряне охолодження; electric: замість бака батарея (tank у кВт·год, fuel лишок), без карбюратора, свічок, генератора, радіатора, мастила й передач; заряджає fluids.js
/** Класи авто за номером cls. Лише «Топ» заводиться з брелка (remote). */
export const CLASSES = ['Простий', 'Робочий', 'Міський', 'Потужний', 'Топ'];
/** Міцність за класом: у скільки разів менше шкодять удари, кулі й зомбі. */
export const STURDY = CLASS.sturdy;
export const sturdy = (v) => STURDY[VEHICLES[v.type].cls] * (VEHICLES[v.type].armor ?? 1);
export const VEHICLES = {
  niva: { mass: 1200, name: 'Лугова', cls: 0, len: 3.75, wid: 1.68, h: 1.64, base: 2.2, track: 1.42, wheelR: 0.34, max: 31, accel: 3.3, off: 0.85, belt: 0.99, cabin: [-0.62, 1.7], hood: true, cargo: [8, 4], tank: 42, seat: [-0.36, 1.2, 0.14] },
  volga: { mass: 1450, name: 'Десна', cls: 2, len: 4.75, wid: 1.8, h: 1.48, base: 2.8, track: 1.47, wheelR: 0.33, max: 38, accel: 4.9, off: 0.55, belt: 0.93, cabin: [-0.68, 1.4], hood: true, cargo: [8, 5], tank: 55, seat: [-0.38, 1.08, 0.2] },
  bus: { mass: 1900, name: 'Хлібниця', cls: 1, len: 4.4, wid: 1.94, h: 2.08, base: 2.3, track: 1.45, wheelR: 0.37, max: 26, accel: 4, off: 0.75, belt: 1.32, cabin: [-2.02, 2.1], hood: false, cargo: [8, 8], tank: 70, seat: [-0.45, 1.62, -1.15], lamp: [0.68, 0.88] },
  zhiguli: { mass: 1080, name: 'Синевир', cls: 0, len: 4.13, wid: 1.66, h: 1.44, base: 2.42, track: 1.38, wheelR: 0.31, max: 35, accel: 4, off: 0.55, belt: 0.91, cabin: [-0.74, 1.34], hood: true, cargo: [7, 4], tank: 39, seat: [-0.36, 1.06, 0.12] },
  lanos: { mass: 1070, name: 'Левада', cls: 2, len: 4.08, wid: 1.68, h: 1.43, base: 2.52, track: 1.42, wheelR: 0.3, max: 41, accel: 6.2, off: 0.45, belt: 0.94, cabin: [-0.96, 1.72], hood: true, cargo: [7, 4], tank: 48, seat: [-0.36, 1.07, 0.02] },
  pickup: { mass: 1950, name: 'Пікап', cls: 1, len: 5.05, wid: 1.8, h: 1.78, base: 2.95, track: 1.52, wheelR: 0.38, max: 36, accel: 2.7, off: 0.88, belt: 1.16, cabin: [-1.0, 0.96], hood: true, cargo: [10, 8], tank: 75, seat: [-0.4, 1.37, -0.08] },
  van: { mass: 1750, name: 'Бусик', cls: 1, len: 4.75, wid: 1.86, h: 1.95, base: 2.92, track: 1.58, wheelR: 0.33, max: 34, accel: 5.1, off: 0.55, belt: 1.16, cabin: [-1.6, 2.24], hood: true, cargo: [10, 9], tank: 80, seat: [-0.45, 1.42, -0.5], lamp: [0.63, 0.72] },
  zaz: { mass: 840, name: 'Січовик', cls: 0, len: 3.77, wid: 1.57, h: 1.4, base: 2.16, track: 1.26, wheelR: 0.3, max: 29, accel: 4.1, off: 0.72, belt: 0.88, cabin: [-0.8, 1.1], hood: true, rear: true, cargo: [6, 4], tank: 40, seat: [-0.33, 1.04, 0.1], lamp: [0.57, 0.63] },
  golf: { mass: 960, name: 'Крокет', cls: 2, len: 4.05, wid: 1.7, h: 1.42, base: 2.48, track: 1.43, wheelR: 0.3, max: 46, accel: 7.2, off: 0.5, belt: 0.93, cabin: [-0.86, 1.76], hood: true, cargo: [7, 5], tank: 55, seat: [-0.36, 1.07, 0.04], lamp: [0.585, 0.64] },
  uaz: { mass: 1650, name: 'Лісник', cls: 1, len: 4.1, wid: 1.76, h: 1.9, base: 2.38, track: 1.45, wheelR: 0.39, max: 29, accel: 4.2, off: 0.92, belt: 1.15, cabin: [-0.68, 1.9], hood: true, cargo: [8, 6], tank: 78, seat: [-0.4, 1.45, 0.06], lamp: [0.55, 0.87] },
  raptor: { mass: 2600, name: 'Хижак', cls: 3, len: 6, wid: 2.1, h: 2, base: 3.66, track: 1.8, wheelR: 0.45, max: 44, accel: 9.4, off: 0.95, belt: 1.34, cabin: [-1.34, 1.06], hood: true, cargo: [12, 8], tank: 98, seat: [-0.46, 1.6, -0.36], lamp: [0.8, 0.99] },
  raptor2: { mass: 2750, name: 'Сапсан', cls: 4, remote: true, len: 5.95, wid: 2.2, h: 2.05, base: 3.69, track: 1.88, wheelR: 0.46, max: 47, accel: 10.6, off: 0.97, belt: 1.42, cabin: [-1.36, 1.08], hood: true, cargo: [12, 8], tank: 110, seat: [-0.48, 1.67, -0.34], lamp: [0.8, 1.12] },
  raptor3: { mass: 2150, name: 'Яструб', cls: 4, remote: true, len: 5.2, wid: 2.04, h: 2.14, base: 3.42, track: 1.74, wheelR: 0.48, max: 50, accel: 12.4, off: 0.98, belt: 1.49, cabin: [-1.2, 1.02], hood: true, cargo: [11, 7], tank: 80, seat: [-0.44, 1.74, -0.24], lamp: [0.72, 1.19] },
  rhino: { mass: 3400, name: 'Носоріг', cls: 4, remote: true, armor: 1.8, len: 5.5, wid: 2.1, h: 2, base: 3.4, track: 1.72, wheelR: 0.45, max: 40, accel: 8.4, off: 0.96, belt: 1.34, cabin: [-1.42, 0.98], hood: true, cargo: [11, 7], tank: 120, seat: [-0.46, 1.62, -0.42], lamp: [0.75, 0.98] },
  nomad: { mass: 2350, name: 'Кочівник', cls: 4, remote: true, len: 5.3, wid: 2, h: 2.12, base: 3.3, track: 1.7, wheelR: 0.47, max: 43, accel: 9.8, off: 0.98, belt: 1.42, cabin: [-1.24, 1.02], hood: true, cargo: [12, 8], tank: 140, seat: [-0.44, 1.7, -0.28], lamp: [0.74, 1.08] },
  dune: { mass: 1950, name: 'Бархан', cls: 4, remote: true, len: 4.9, wid: 2.2, h: 1.92, base: 3, track: 1.85, wheelR: 0.47, max: 52, accel: 13.4, off: 0.99, belt: 1.27, cabin: [-1.06, 0.84], hood: true, cargo: [8, 5], tank: 130, seat: [-0.4, 1.53, 0.0], lamp: [0.68, 1.0] },
  coach: { mass: 4300, name: 'Маршрутка', cls: 2, len: 6.6, wid: 2.16, h: 2.62, base: 3.6, track: 1.78, wheelR: 0.42, max: 28, accel: 4.2, off: 0.5, belt: 1.42, cabin: [-3.08, 3.12], hood: false, cargo: [12, 9], tank: 105, seat: [-0.55, 1.76, -2.18], lamp: [0.76, 0.92] },
  hybrid: { mass: 1380, name: 'Тихоня', cls: 4, remote: true, electric: true, len: 4.5, wid: 1.78, h: 1.52, base: 2.7, track: 1.53, wheelR: 0.32, max: 48, accel: 13, off: 0.42, belt: 0.95, cabin: [-1.16, 1.95], hood: true, cargo: [9, 5], tank: 60, seat: [-0.37, 1.1, -0.1], lamp: [0.62, 0.7] },
  truck: { mass: 8200, name: 'Велет', cls: 4, remote: true, len: 7, wid: 2.5, h: 2.86, base: 4, track: 2.06, wheelR: 0.62, max: 33, accel: 6.6, off: 0.9, belt: 1.9, cabin: [-3.24, -1.52], hood: false, cargo: [12, 12], tank: 210, seat: [-0.62, 2.24, -2.3], lamp: [0.9, 1.24] },
  chumak: { mass: 10400, name: 'Чумак', cls: 4, remote: true, len: 8, wid: 2.5, h: 2.95, base: 4.5, track: 2.04, wheelR: 0.66, max: 30, accel: 5.8, off: 0.92, belt: 1.92, cabin: [-3.34, -1.62], hood: false, house: [-1.42, 3.74, 1.4, 3.5], cargo: [10, 8], tank: 260, seat: [-0.62, 2.28, -2.4], lamp: [0.9, 1.26] }, // house: житлова будка [z0, z1, y0, y1], camper.js
  apc: { mass: 12800, name: 'Валун', cls: 4, remote: true, armor: 3.2, post: 'turret', shield: 0.25, sky: 0.04, len: 7.9, wid: 2.84, h: 2.72, base: 4.9, mid: [-0.95, 0.95], track: 2.4, wheelR: 0.6, max: 27, accel: 5.2, off: 0.95, belt: 1.5, cabin: [-2.85, -1.2], hood: false, house: [-1.25, 3.85, 0.72, 2.72], cargo: [10, 7], tank: 300, seat: [-0.5, 2.06, -1.75], lamp: [0.92, 1.62] },
  apclab: { mass: 12200, name: 'Ковчег', cls: 4, remote: true, armor: 2.2, post: 'arm', shield: 0.04, sky: 0, len: 7.9, wid: 2.84, h: 2.72, base: 4.9, mid: [-0.95, 0.95], track: 2.4, wheelR: 0.6, max: 26, accel: 5.2, off: 0.95, belt: 1.5, cabin: [-2.85, -1.2], hood: false, house: [-1.25, 3.85, 0.72, 2.72], cargo: [10, 7], tank: 300, seat: [-0.5, 2.06, -1.75], lamp: [0.92, 1.62] }, // mid: z двох середніх осей (8×8); post: пульт у відсіку (apc.js); shield: яка частка променів проходить крізь броню, sky: скільки неба заграви
};
/** Заливні горловини [x, y, z] від середини авто: water радіатор, oil двигун, fuel бак; battery: акумулятор під капотом. Модель рахує їх із форми кузова (build() у vehicles3d.js): нове авто потребує запису, розбіжність пише в консоль ?v=cars. */
export const PORTS = {
  niva: { battery: [0.6, 0.853, -0.833], water: [0.18, 0.834, -1.5], oil: [0.05, 0.782, -0.919], fuel: [0.8, 0.747, 1.54] }, volga: { battery: [0.6, 0.733, -0.926], water: [0.18, 0.767, -1.896], oil: [0.05, 0.716, -1.21], fuel: [0.845, 0.662, 1.945] },
  bus: { water: [0.3, 1.12, -2.119], oil: [-0.3, 1.12, -2.119], fuel: [0.947, 1.09, 1.745] }, zhiguli: { battery: [0.6, 0.777, -0.951], water: [0.18, 0.757, -1.696], oil: [0.05, 0.705, -1.08], fuel: [0.783, 0.661, 1.73] },
  lanos: { battery: [0.6, 0.749, -1.189], water: [0.18, 0.64, -1.64], oil: [0.05, 0.588, -1.167], fuel: [0.807, 0.727, 1.44] }, pickup: { battery: [0.6, 0.953, -1.21], water: [0.18, 0.954, -2.068], oil: [0.05, 0.902, -1.417], fuel: [0.838, 0.913, 2.07] },
  van: { battery: [0.6, 0.861, -1.858], water: [0.18, 0.865, -1.98], oil: [0.05, 0.813, -1.671], fuel: [0.892, 0.76, 1.93] }, zaz: { battery: [0.6, 0.742, -1.032], oil: [0.05, 0.709, 1.705], fuel: [0.734, 0.579, -1.555] },
  golf: { battery: [0.6, 0.772, -1.076], water: [0.18, 0.746, -1.685], oil: [0.05, 0.694, -1.133], fuel: [0.804, 0.702, 1.655] }, uaz: { battery: [0.6, 0.986, -0.896], water: [0.18, 1.011, -1.685], oil: [0.05, 0.959, -1.056], fuel: [0.836, 0.915, 1.77] },
  raptor: { battery: [0.6, 1.1, -1.555], water: [0.18, 1.134, -2.526], oil: [0.05, 1.082, -1.84], fuel: [0.99, 1.118, 2.53] }, raptor2: { battery: [0.6, 1.235, -1.54], water: [0.18, 1.261, -2.518], oil: [0.05, 1.209, -1.83], fuel: [1.02, 1.198, 2.575] },
  raptor3: { battery: [0.6, 1.316, -1.401], water: [0.18, 1.322, -2], oil: [0.05, 1.27, -1.453], fuel: [0.947, 1.278, 2.2] },
  rhino: { battery: [0.6, 1.141, -1.639], water: [0.18, 1.137, -2.318], oil: [0.05, 1.085, -1.731], fuel: [0.954, 1.11, 2.4] },
  nomad: { battery: [0.6, 1.193, -1.435], water: [0.18, 1.216, -2.095], oil: [0.05, 1.164, -1.518], fuel: [0.914, 1.225, 2.26] },
  dune: { battery: [0.6, 1.208, -1.233], water: [0.18, 1.114, -2.031], oil: [0.05, 1.062, -1.399], fuel: [0.945, 0.86, 0.72] },
  coach: { water: [0.3, 1.12, -3.2], oil: [-0.3, 1.12, -3.2], fuel: [1.063, 1.19, 2.45] }, hybrid: { battery: [0.6, 0.804, -1.371], fuel: [0.854, 0.748, 1.64] }, truck: { water: [0.3, 1.66, -3.329], oil: [-0.3, 1.66, -3.329], fuel: [1.213, 1.79, 2.89] }, chumak: { water: [0.3, 1.66, -3.78], oil: [-0.3, 1.66, -3.78], fuel: [1.213, 1.29, 3.3] },
  apc: { water: [0.3, 1.727, -3.294], oil: [-0.3, 1.727, -3.294], fuel: [1.36, 1.72, 3.2] }, apclab: { water: [0.3, 1.727, -3.294], oil: [-0.3, 1.727, -3.294], fuel: [1.36, 1.72, 3.2] },
};
/**
 * Вдача кожного авто. drive: ведучі колеса; front: частка ваги спереду; brake: гальма, м/с²; grip: як чіпко шини й ходова тримають дорогу (1 добре; прості авто менше, «Топ» більше); play: люфт керма й розбита ходова (0 точне кермо, 1 авто гуляє по дорозі, а ями смикають кермо); tread: протектор (земля, багно);
 * turn: як круто бере кермо; quick: як швидко слухається; sway: хитання кузова (висота центру ваги й м'якість пружин); damp: амортизатори; soft: жорсткість пружин (1 звичайна, менше: м'якша й довший хід);
 * ride: дорога підвіска класу «Топ» { eat: яку частку нерівностей відчуває кузов, bar: стабілізатор проти крену, comp і reb: амортизатор на стиск м'якший, на відбій тугіший, dive: частка клювання носом, calm: як швидко кузов заспокоюється, deep: хід до відбійника, м };
 * thirst: у скільки разів більше п'є пального; gears: передачі (4, якщо не вказано), abs: колеса не блокуються на гальмах; quiet: у скільки разів тихіша за звичайну (зомбі й люди чують слабше); rev: форма тяги (менше 1: сильний знизу й швидко видихається, більше: тягне до самих обертів); note: опис для чит-меню та блокнота.
 */
export const DRIVE = {
  niva: { drive: 'awd', soft: 0.9, front: 0.56, grip: 0.82, play: 0.35, brake: 7.4, tread: 0.9, turn: 1, quick: 4.2, sway: 1.15, damp: 1.05, rev: 0.9, note: 'Повний привід, коротка база: майже не грузне, на швидкості вертлява' },
  volga: { drive: 'rwd', gears: 4, soft: 0.72, front: 0.54, grip: 0.8, play: 0.5, brake: 7, tread: 0.52, turn: 0.86, quick: 3.6, sway: 1.35, damp: 0.72, rev: 1.05, note: 'Задній привід, важка й м\'яка: пливе в поворотах, на мокрому зносить корму' },
  bus: { drive: 'awd', soft: 0.95, front: 0.52, grip: 0.72, play: 0.6, brake: 6.4, tread: 0.86, turn: 0.95, quick: 3, sway: 1.32, damp: 0.85, rev: 0.7, note: 'Повний привід, висока й валка: пролізе всюди, але повільно гальмує' },
  zhiguli: { drive: 'rwd', soft: 0.95, front: 0.53, grip: 0.77, play: 0.45, brake: 7.2, tread: 0.42, turn: 1.04, quick: 4.6, sway: 1, damp: 0.95, rev: 1, note: 'Задній привід, легка: на газу охоче йде боком' },
  lanos: { drive: 'fwd', gears: 5, soft: 1.15, front: 0.62, grip: 0.89, play: 0.2, brake: 8.6, tread: 0.34, turn: 0.96, quick: 5.8, sway: 0.85, damp: 1.1, rev: 1.3, note: 'Передній привід: чіпка на мокрому асфальті, у багні безпорадна' },
  pickup: { drive: 'awd', gears: 5, soft: 1.1, front: 0.58, grip: 0.85, play: 0.3, brake: 7.6, tread: 0.95, turn: 0.84, quick: 3.8, sway: 1.3, damp: 1, rev: 0.8, note: 'Повний привід і важка рама: найкраща в багні, порожня корма легка' },
  van: { drive: 'fwd', gears: 5, soft: 0.95, front: 0.65, grip: 0.8, play: 0.35, brake: 7, tread: 0.46, turn: 0.86, quick: 3.6, sway: 1.5, damp: 0.9, rev: 0.85, note: 'Передній привід, високий: у швидких поворотах тягне назовні' },
  zaz: { drive: 'rwd', soft: 0.85, front: 0.4, grip: 0.72, play: 0.6, brake: 6.2, tread: 0.62, turn: 1.12, quick: 4.8, sway: 0.95, damp: 0.8, rev: 0.8, note: 'Двигун ззаду над ведучими колесами: у багні тягне, на слизькому крутить дзиґою' },
  golf: { drive: 'fwd', gears: 5, abs: true, soft: 1.2, front: 0.63, grip: 0.95, play: 0.12, brake: 9.4, tread: 0.36, turn: 1.06, quick: 6.6, sway: 0.88, damp: 1.05, rev: 1.2, note: 'Передній привід, легкий і чіпкий: жвавий на асфальті, у багні слабкий' },
  uaz: { drive: 'awd', soft: 1.25, front: 0.54, grip: 0.76, play: 0.7, brake: 6.6, tread: 1, turn: 0.98, quick: 3.4, sway: 1.3, damp: 0.8, rev: 0.65, note: 'Повний привід, зубаста гума й коротка база: пролізе будь-де, але трясе й повільний' },
  raptor: { drive: 'awd', gears: 6, abs: true, soft: 0.75, thirst: 1.8, front: 0.57, grip: 1.02, play: 0.06, brake: 10.4, tread: 1, turn: 0.86, quick: 5.4, sway: 1.12, damp: 1.25, rev: 1.15, note: 'Повний привід і довга підвіска: найшвидший поза дорогою, але широкий, важкий і жере пальне' },
  raptor2: { drive: 'awd', gears: 6, abs: true, soft: 0.52, ride: { eat: 0.55, bar: 1.1, comp: 0.55, reb: 1.15, dive: 0.6, calm: 2.6, deep: 0.23 }, thirst: 2.1, front: 0.56, grip: 1.08, play: 0.03, brake: 11, tread: 1, turn: 0.84, quick: 6, sway: 1.02, damp: 1.4, rev: 1.2, note: 'Повний привід, найпотужніший двигун і довга розумна підвіска: летить по полю, не хитаючись, але п\'є пальне ще швидше за «Хижака»' },
  raptor3: { drive: 'awd', gears: 6, abs: true, thirst: 1.9, front: 0.54, grip: 1.14, play: 0.02, brake: 11.4, tread: 0.94, turn: 1, quick: 7.8, sway: 1.15, damp: 1.15, soft: 0.4, ride: { eat: 0.4, bar: 0.9, comp: 0.45, reb: 1.3, dive: 0.8, calm: 2.4, deep: 0.27 }, rev: 1.25, note: 'Гоночний: повний привід, злий двигун і найвища та найм\'якша підвіска з довгим ходом. Ковтає ями й стрибки, гостро слухається керма й у поворотах не валиться' },
  rhino: { drive: 'awd', gears: 6, abs: true, soft: 0.72, ride: { eat: 0.62, bar: 1, comp: 0.6, reb: 1.4, dive: 0.7, calm: 2.4, deep: 0.2 }, thirst: 2.4, front: 0.57, grip: 1.02, play: 0.04, brake: 9.6, tread: 1, turn: 0.88, quick: 5, sway: 1.1, damp: 1.3, rev: 0.75, note: 'Броньований: кулі й зомбі довго б\'ються об борти й скло, важкий ніс розкидає все на дорозі. Повний привід тягне з низів, та розганяється він повільніше за інших у класі й багато п\'є' },
  nomad: { drive: 'awd', gears: 6, abs: true, soft: 0.6, ride: { eat: 0.5, bar: 1, comp: 0.55, reb: 1.3, dive: 0.7, calm: 2.4, deep: 0.23 }, thirst: 1.5, front: 0.55, grip: 1.06, play: 0.03, brake: 10.4, tread: 1, turn: 0.96, quick: 6.4, sway: 1.12, damp: 1.25, rev: 0.95, note: 'Експедиційний: повний привід, висока посадка й великий бак. Найощадніший пікап у класі, везе дві скрині на даху й дві запаски в кузові, але не найшвидший' },
  dune: { drive: 'awd', gears: 6, abs: true, soft: 0.34, ride: { eat: 0.32, bar: 1, comp: 0.42, reb: 1.35, dive: 0.7, calm: 2.6, deep: 0.3 }, thirst: 2, front: 0.48, grip: 1.16, play: 0.02, brake: 11.6, tread: 0.98, turn: 1.04, quick: 8.2, sway: 0.92, damp: 1.2, rev: 1.2, note: 'Ралі-рейдова баггі: низька, широка, з найдовшим ходом підвіски. Летить крізь ями й бархани швидше за всіх, зате лише два місця, а вантажу майже нема куди класти' },
  coach: { drive: 'rwd', gears: 5, soft: 0.85, thirst: 1.7, front: 0.46, grip: 0.74, play: 0.45, brake: 6.4, tread: 0.5, turn: 0.78, quick: 3, sway: 1.55, damp: 0.95, rev: 0.7, note: 'Невеликий автобус на десять місць: задній привід, високий і валкий. Везе всю компанію, але на землі слабкий' },
  hybrid: { drive: 'fwd', gears: 1, abs: true, soft: 0.8, ride: { eat: 0.62, bar: 0.8, comp: 0.6, reb: 1.9, dive: 0.6, calm: 2.4 }, thirst: 1.05, front: 0.56, grip: 1.12, play: 0.02, brake: 10.8, tread: 0.34, turn: 1.04, quick: 7.4, sway: 0.72, damp: 1.15, rev: 0.7, quiet: 0.12, note: 'Поліцейський електромобіль: рве з місця без передач і майже без звуку, на гальмах повертає заряд. Живиться від розетки біля генератора, на заправці або від акумулятора в руках. Поза дорогою безпорадний' },
  truck: { drive: 'awd', gears: 6, abs: true, soft: 0.58, ride: { eat: 0.5, bar: 1, comp: 0.55, reb: 1.4, dive: 0.6, calm: 2.4, deep: 0.23 }, thirst: 2.8, front: 0.55, grip: 1, play: 0.05, brake: 9, tread: 1, turn: 0.74, quick: 4, sway: 1.35, damp: 1.3, rev: 0.7, note: 'Ралійна вантажівка: повний привід, величезні колеса, кузов на сім великих скринь. Розганяється важко, зате майже нічого не відчуває' },
  apc: { drive: 'awd', gears: 6, abs: true, soft: 0.5, ride: { eat: 0.5, bar: 1.3, comp: 0.6, reb: 1.5, dive: 0.5, calm: 2.8, deep: 0.24 }, thirst: 3.6, front: 0.5, grip: 0.98, play: 0.04, brake: 8.8, tread: 1, turn: 0.74, quick: 3.6, sway: 1.15, damp: 1.45, rev: 0.7, note: 'Бронетранспортер 8×8: усі вісім коліс ведучі, тягне скрізь' },
  apclab: { drive: 'awd', gears: 6, abs: true, soft: 0.5, ride: { eat: 0.55, bar: 1.2, comp: 0.55, reb: 1.45, dive: 0.5, calm: 2.9, deep: 0.25 }, thirst: 3.5, front: 0.5, grip: 0.97, play: 0.04, brake: 8.6, tread: 1, turn: 0.73, quick: 3.6, sway: 1.1, damp: 1.45, rev: 0.7, note: 'Пересувна лабораторія 8×8: м\'який хід, усі колеса ведучі' },
  chumak: { drive: 'awd', gears: 6, abs: true, soft: 0.52, ride: { eat: 0.45, bar: 1.15, comp: 0.55, reb: 1.45, dive: 0.55, calm: 2.6, deep: 0.25 }, thirst: 3.1, front: 0.52, grip: 0.97, play: 0.05, brake: 8.6, tread: 1, turn: 0.72, quick: 3.8, sway: 1.45, damp: 1.35, rev: 0.7, note: 'Ралійна вантажівка-будинок: повний привід, високий кліренс, а в будці ліжко, плита, холодильник, стіл і місце на все добро. Важка, тож розганяється неквапом' },
};
/** Хід підвіски: м'які пружини (soft менше 1) просідають і випрямляються більше. */
export const travel = (type) => { const k = DRIVE[type].soft ?? 1; return { sag: SAG / k, stop: Math.min(DRIVE[type].ride?.deep ?? 0.2, 0.13 / k ** 0.6), stiff: STIFF * k }; };
export const DRIVES = { awd: 'повний', rwd: 'задній', fwd: 'передній' };
/** Що під колесами. mu: зчеплення; side і along: кут і ковзання колеса, за яких гума тримає найміцніше (асфальт хапає й зривається різко, земля пливе поволі); slide: скільки тримає колесо, що вже ковзає; soft: наскільки розкисло. Мокрий асфальт слизький, земля після довгого дощу стає багном. */
export const surface = (world, v) => surfaceAt(world, v.type, wayAt(world.map, v.x, v.z));
/** Яка дорога в точці: 0 поле, 1 асфальт чи бетон, 2 ґрунтівка. */
export const wayAt = (map, x, z) => (map.wayAt ? map.wayAt(x, z) : map.isRoad(x, z) ? 1 : 0);
/** paved: асфальт; road: будь-яка дорога, і ґрунтівка теж. */
function surfaceAt(world, type, way) {
  const w = world.weather, D = DRIVE[type], film = Math.max(w.film ?? 0, (w.rain ?? 0) * 0.6), mud = w.mud ?? 0, snow = w.snow ?? 0, slick = 1 - snow * YEAR.grip * (1 - D.tread * 0.5);
  const road = way > 0, wear = (1 + D.grip) / 2; // пухкий ґрунт рівняє шини: там більше важить протектор
  if (way === 1) return { road, paved: true, film, soft: 0, side: 0.13 + film * 0.03, along: 0.11 + film * 0.03, slide: 0.8 - film * 0.12, mu: 1.24 * D.grip * (1 - film * 0.36) * slick };
  const loose = { road, paved: false, film, side: 0.23, along: 0.28, slide: 0.9 };
  if (road) return Object.assign(loose, { side: 0.2, along: 0.24, soft: mud * 0.4, mu: (0.76 + D.tread * 0.14) * wear * (1 - film * 0.1) * (1 - mud * (0.34 - D.tread * 0.2)) * (0.4 + slick * 0.6) });
  return Object.assign(loose, { soft: mud, mu: (0.64 + D.tread * 0.2) * wear * (1 - film * 0.1) * (1 - mud * (0.42 - D.tread * 0.34)) * (0.5 + slick * 0.5) });
}
/** Коротка підказка водієві, або порожньо. */
export function footing(world, v) {
  const s = surface(world, v), sp = Math.abs(v.speed); if (v.bog > 0.35) return 'Загрузли: розгойдуйте, міняючи першу й задню'; if (v.float > 0.25) return 'Машина пливе по воді, скиньте газ';
  if (v.driver !== null && v.neut && v.throttle > 0) return 'Нейтраль: двигун крутиться вхолосту'; if (v.driver !== null && parked(v)) return 'Ручник затягнуто'; if (s.paved) return s.film > 0.3 ? 'Мокра дорога' : ''; if (s.soft > 0.35) return 'Багно'; return v.spinout > 0.75 && sp < 6 ? 'Колеса буксують' : '';
}
export const CAR_SLOTS = ['engine', 'carb', 'gen', 'rad', 'battery', 'plug', 'hood', 'trunk', 'doorL', 'doorR', 'seat', 'wheel1', 'wheel2', 'wheel3', 'wheel4', 'spare', 'spare1', 'spare2'];
/** Де є кріплення під запаску: у «Січовика» в багажнику спереду, у «Лісника» на задніх дверях, у «Велета» за кабіною, у «Чумака» на задній стінці будки. Модель у vehicles3d.js. */
export const SPARE = ['zaz', 'uaz', 'truck', 'chumak'];
/** Гнізда цієї моделі: у «Запорожця» немає радіатора, у «Буханки» капота. */
export const slotsOf = (type) => [...CAR_SLOTS, ...chairsOf(type)].filter((s) => !(s === 'spare' && !SPARE.includes(type)) && !(/^spare\d/.test(s) && !bedSpares(type)?.[s]) && !(s === 'rad' && VEHICLES[type].rear) && !(VEHICLES[type].electric && ['carb', 'gen', 'rad', 'plug'].includes(s)) && !(s === 'hood' && !VEHICLES[type].hood));
/** Гніздо кришки спереду: у «Запорожця» там багажник. */
export const frontLid = (type) => (VEHICLES[type].rear ? 'trunk' : 'hood');
const NEED = { engine: 'двигуна', carb: 'карбюратора', gen: 'генератора', rad: 'радіатора', battery: 'акумулятора', plug: 'свічки запалювання', seat: 'сидіння водія' };
/** Заряд акумулятора 0..1; нема акумулятора: 0. Новий без запису повний. */
export const chargeOf = (v) => (v.att.battery ? v.att.battery.charge ?? 1 : 0);
/** Чи є струм у салоні. */
export const live = (v) => chargeOf(v) > 0;
export const wheelCount = (v) => [1, 2, 3, 4].filter((i) => v.att[`wheel${i}`]).length;

/** Чому не їде, або null. */
export function carTrouble(v) {
  for (const s in NEED) if (v.att[s] === null) return `Немає ${NEED[s]}`;
  if (chargeOf(v) < BATTERY.low) return 'Акумулятор сів: постав заряджений або заряди цей';
  if (v.hp <= 0) return 'Двигун розбитий, потрібен набір інструментів';
  if (wheelCount(v) < 4) return `Бракує коліс: ${4 - wheelCount(v)}`;
  if (v.fuel <= 0) return VEHICLES[v.type].electric ? 'Батарея розряджена: потрібна розетка або заряджений акумулятор' : 'Порожній бак';
  if (v.boiled) return 'Двигун закипів: дай охолонути й долий води';
  return null;
}

export const toLocal = (v, x, z) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = x - v.x, dz = z - v.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const toWorld = (v, lx, lz) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return [v.x + lx * c + lz * s, v.z - lx * s + lz * c]; };

/** Відстань від точки до борту. */
export function carDistance(v, x, z) {
  const d = VEHICLES[v.type], [lx, lz] = toLocal(v, x, z);
  return Math.hypot(Math.max(0, Math.abs(lx) - d.wid / 2), Math.max(0, Math.abs(lz) - d.len / 2));
}

/** Куди йти, щоб опинитися біля дверей водія: довкола кузова, від рогу до рогу. Другим: чи вже на місці. */
export function toDriverDoor(v, x, z) {
  const d = VEHICLES[v.type], [lx, lz] = toLocal(v, x, z), q = Math.sign(d.seat[0]), hx = d.wid / 2 + 0.5, hz = d.len / 2 + 0.55, near = lx * q > d.wid / 2 - 0.05, end = lz < d.seat[2] ? -1 : 1;
  const [gx, gz] = near ? [q * hx, d.seat[2]] : Math.abs(lz) > d.len / 2 - 0.05 ? [q * hx, Math.sign(lz) * hz] : [-q * hx, end * hz]; return [...toWorld(v, gx, gz), near && Math.abs(lz - d.seat[2]) < 0.75];
}

/** Виштовхує тіло з кузова. Повертає true, якщо було зіткнення. */
export function pushFromCar(v, b, r) {
  const d = VEHICLES[v.type];
  if (b.y > v.y + d.h || b.y + 1.7 < v.y) return false;
  const [lx, lz] = toLocal(v, b.x, b.z), hx = d.wid / 2 + r, hz = d.len / 2 + r;
  if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return false;
  const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
  [b.x, b.z] = px < pz ? toWorld(v, Math.sign(lx || 1) * hx, lz) : toWorld(v, lx, Math.sign(lz || 1) * hz);
  return true;
}

/** Промінь проти кузова в його власних координатах. */
export function rayCar(v, ox, oy, oz, dx, dy, dz) {
  const d = VEHICLES[v.type], [lx, lz] = toLocal(v, ox, oz), s = Math.sin(v.yaw), c = Math.cos(v.yaw), ldx = dx * c - dz * s, ldz = dx * s + dz * c;
  // Два ящики: низ з капотом і багажником та кабіна
  const box = (y0, y1, z0, z1) => {
    let t0 = 0, t1 = Infinity;
    for (const [o, k, lo, hi] of [[lx, ldx, -d.wid / 2, d.wid / 2], [oy, dy, v.y + y0, v.y + y1], [lz, ldz, z0, z1]]) {
      if (Math.abs(k) < 1e-9) { if (o < lo || o > hi) return Infinity; continue; }
      const a = (lo - o) / k, b = (hi - o) / k; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) return Infinity;
    }
    return t0;
  };
  const t = Math.min(box(0.1, d.belt, -d.len / 2, d.len / 2), box(d.belt, d.h, ...d.cabin), d.house ? box(d.house[2], d.house[3], d.house[0], d.house[1]) : Infinity); return t === Infinity ? null : t;
}

const RARE = [['carb', 0.22], ['gen', 0.18], ['rad', 0.18], ['engine', 0.08], ['doorL', 0.12], ['doorR', 0.18], ['hood', 0.16], ['trunk', 0.14], ['seat', 0.08]]; // чого може бракувати покинутому авто
/** Голий каркас: жодної деталі, скла, фар і бамперів, лише ґрунтовка. */
export function bareFrame(v) {
  for (const s of slotsOf(v.type)) v.att[s] = null;
  Object.assign(v, { hp: 40, fuel: 0, raw: true }); Object.assign(v.wear.glass, { front: 1, rear: 1, left: 1, right: 1 });
  for (const s of ['bumperF', 'bumperR', 'lampL', 'lampR', 'tailL', 'tailR']) v.wear.off[s] = 2;
}
/** Важку деталь треба знімати й ставити інструментами. Повертає, чому не вийде, або null. */
export function mountTrouble(v, slot, part, putting) {
  const has = (s) => v.att[s];
  if (v.driver !== null || Object.keys(v.riders ?? {}).length || Math.abs(v.speed) > 0.5) return 'Спершу зупини авто й вийди';
  if (putting && v.att[slot]) return 'Спершу зніми стару деталь';
  if (putting && isChair(slot) && v.att[`bay_${slot}`]) return 'Спершу забери те, що стоїть на місці крісла';
  if (/^spare\d/.test(slot)) { // запаски в кузові: місце ділять зі скринями
    if (putting && spareClash(v, slot)) return 'Спершу забери з кузова те, що стоїть на цьому місці';
  }
  if (putting && part.on && !has(part.on)) return 'Спершу постав двигун';
  if (!putting && slot === 'engine' && (has('carb') || has('gen'))) return 'Спершу зніми карбюратор і генератор';
  if (slot === 'engine' && v.att.hood && !v.open?.hood) return VEHICLES[v.type].rear ? 'Спершу відчини кришку двигуна' : 'Спершу відчини капот';
  return null;
}

/** Чи має двигун радіатор: без нього охолоджує повітря. */
export const cooled = (type) => slotsOf(type).includes('rad');
/** spot.own: авто служби на КПП чи базі: ціле, заправлене, замкнене сигналізацією, чий брелок у чергового, а не в гравця. */
export function makeCar(world, spot, ready) {
  const type = spot.type, v = { uid: world.newId(), type, x: spot.x, z: spot.z, y: world.map.terrain.height(spot.x, spot.z), yaw: spot.yaw, pitch: 0, roll: 0, vx: 0, vy: 0, vz: 0, w: 0, pv: 0, rv: 0, susp: VEHICLES[type].mid ? Array(8).fill(0) : [0, 0, 0, 0], slip: 0, speed: 0, steer: 0, spin: 0,
    hp: spot.own ? 100 : ready ? 85 : world.rng.int(35, 80), fuel: VEHICLES[type].tank * (spot.own ? 0.9 : ready ? 0.5 : world.rng.range(0.03, 0.3)), lights: false, driver: null, throttle: 0, color: hash2(spot.x, spot.z, 5), att: {}, cargo: [], wear: freshWear(), water: ready ? 0.95 : 0.05 + hash2(spot.x, spot.z, 61) * 0.8, oil: ready ? 0.9 : 0.1 + hash2(spot.x, spot.z, 62) * 0.8 };
  for (const s of racksOf(type)) v.att[s] = null; if (VEHICLES[type].post) stockApc(v, ready || !!spot.own);
  if (spot.frame) { bareFrame(v); return v; }
  const miss = ready ? [] : ['battery', 'plug', 'wheel1', 'wheel3'].filter(() => world.rng.chance(0.42));
  if (!ready) RARE.forEach(([s, c], i) => { if (hash2(spot.x, spot.z, 40 + i) < c) miss.push(s); }); if (!ready && hash2(spot.x, spot.z, 64) < 0.5) miss.push('spare'); if (!ready) { if (hash2(spot.x, spot.z, 65) < 0.45) miss.push('spare1', 'spare2'); else if (hash2(spot.x, spot.z, 66) < 0.6) miss.push('spare2'); }
  for (const s of slotsOf(type)) v.att[s] = miss.includes(s) ? null : world.make(partFor(s));
  if (v.att.battery && !ready) v.att.battery.charge = Math.round((0.03 + hash2(spot.x, spot.z, 63) * 0.9) * 100) / 100; // покинуте авто: акумулятор міг і сісти
  if (spot.own) { v.water = v.oil = 1; if (spot.paint) v.paint = { c: spot.paint, art: 'none' }; if (v.att.battery) v.att.battery.charge = 1; v.alarm = { on: true, owner: `own:${spot.own}`, mute: false }; }
  return v;
}

/*
 * Фізика: чотири пружини з амортизаторами, перенесення ваги, кожна шина окремо зі своїм ґрунтом і навантаженням, коробка передач,
 * обертання за інерцією та удари з імпульсом. Усе в розрахунку на одиницю маси.
 * w: швидкість повороту (додатна ліворуч), pv/rv: швидкості тангажа й крену, susp: стиск пружин.
 */
/** У скільки разів більше за колеса крутиться саме кермо на екрані. */
export const RIM = 2;
export const LOCK = 0.78, lockOf = (type) => LOCK * DRIVE[type].turn; // найбільший кут передніх коліс, рад (45°), для авто з turn 1
/** Найбільший кут коліс на ходу: до HELM.full м/с (100 км/год) повний, як на місці (так просив власник), далі плавно меншає: на HELM.half м/с понад це рівно вдвічі. */
const HELM = { full: 27.8, half: 22, bend: 1.5 };
export const helmAt = (type, pace) => lockOf(type) / (1 + (Math.max(0, pace - HELM.full) / HELM.half) ** HELM.bend);
const G = 9.8, SAG = 0.085, STIFF = G / (4 * SAG), DAMP = 2.0;
const WHEELS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const lerp = (a, b, k) => a + (b - a) * k, lim = (v, m) => Math.max(-m, Math.min(m, v));

/** Амортизатор: повільний рух (крен, клювання) тримає міцно, а різкий удар пропускає крізь клапан: s 0..1 скільки від нього лишається. */
const blowOff = (u, s) => Math.sign(u) * (Math.min(Math.abs(u), 0.35) + Math.max(0, Math.abs(u) - 0.35) * s * 0.6);
/** Нерівності під колесом, м: старий асфальт із тріщинами й рідкими вибоїнами, ґрунтівка з вибалками, поза дорогою купини. way: див. wayAt. Залежить лише від місця, тож у водія й на сервері однаково. */
export function ripple(x, z, way) {
  if (way === 2) { const k = hash2(Math.floor(x / 9), Math.floor(z / 9), 74); return 0.011 * Math.sin(x * 1.3 + Math.sin(z * 0.8) * 2) + 0.01 * Math.sin(z * 1.7 - Math.sin(x * 0.6) * 2) + (k < 0.4 ? 0.007 : 0.002) * Math.sin((x + z) * 4.6); } // ґрунтівка: вибалки, місцями «пральна дошка»
  if (!way) return 0.018 * Math.sin(x * 1.9 + Math.sin(z * 0.7) * 2) + 0.016 * Math.sin(z * 2.3 + Math.sin(x * 0.9) * 2) + 0.007 * Math.sin(x * 5.1 + z * 4.3);
  const i = Math.floor(x / 7), j = Math.floor(z / 7), k = hash2(i, j, 71); let y = 0.004 * Math.sin(x * 2.1 + z * 1.3) + 0.003 * Math.sin(z * 3.7 - x * 2.9);
  if (k < 0.1) { const r = 0.35 + k * 4, q = Math.hypot(x - (i + 0.2 + hash2(i, j, 72) * 0.6) * 7, z - (j + 0.2 + hash2(i, j, 73) * 0.6) * 7) / r; if (q < 1) y -= 0.055 * (1 - q * q); } return y;
}
/** Земля не всюди однакова: десь пухкіша, десь збита. Скільки зчеплення лишається під колесом саме тут; зубастий протектор (tread) відчуває це менше. */
const patch = (x, z, tread) => 1 - (0.5 + 0.5 * Math.sin(x * 0.37 + Math.sin(z * 0.21) * 2) * Math.sin(z * 0.43 + 1)) * (0.2 - tread * 0.1);
/** На скільки, рад, кермо саме відходить убік: авто з люфтом (play) гуляє по дорозі, а колесо, що вскочило в яму, смикає його. */
const stray = (v, D, pace) => { const k = lim((pace - 3) / 12, 1); return k <= 0 ? 0 : k * (D.play * 0.011 * Math.sin(v.x * 0.19 + v.z * 0.23) + (0.12 + D.play) * lim((v.susp[1] - v.susp[0]) * 0.55, 0.03)); };
/** Передачі: частка найбільшої швидкості, до якої тягне кожна. BACK: дві задні, повільна й швидка (в електромобіля одна). */
const BOX = { 1: [1.12], 4: [0.27, 0.48, 0.74, 1.1], 5: [0.2, 0.36, 0.55, 0.78, 1.12], 6: [0.17, 0.3, 0.45, 0.62, 0.82, 1.14] }, boxOf = (type) => BOX[DRIVE[type].gears ?? 4], BACK = [0.15, 0.3];
/** До якої швидкості, м/с, тягне передача g: 1.. уперед, -1 і -2 назад. */
export const gearTop = (type, g) => VEHICLES[type].max * (g > 0 ? boxOf(type)[g - 1] : VEHICLES[type].electric ? BACK[1] : BACK[-g - 1]);
/** Як швидко крутяться ведучі колеса, м/с: на буксуванні двигун реве дужче, ніж їде авто. */
const turnsOf = (v) => { if (v.ws?.length !== 4) return v.speed; const k = DRIVE[v.type].drive; return k === 'fwd' ? (v.ws[0] + v.ws[1]) / 2 : k === 'rwd' ? (v.ws[2] + v.ws[3]) / 2 : (v.ws[0] + v.ws[1] + v.ws[2] + v.ws[3]) / 4; };
/** Оберти 0..1 за передачею v.gear і швидкістю. */
export const rpmOf = (v) => Math.min(1.05, Math.abs(turnsOf(v)) / gearTop(v.type, v.gear || 1));
/** Чи затягнуто ручник: v.park false відпущено, true або ще не чіпано: затягнуто. */
export const parked = (v) => v.park !== false;
/** Скільки передач уперед. */
export const gearsOf = (type) => boxOf(type).length;
/** Чи перемикає передачі сам водій: ручна коробка, і передач більше за одну. */
export const manual = (v) => !!v.man && gearsOf(v.type) > 1;
/** Скільки задніх у ручній коробці. */
export const BACKS = 2;
/**
 * Передачу up (1 вища, -1 нижча) ставить лише водій (дія cabin, do: 'shift'): сама вона не скидається й задня сама не вмикається. Ряд: задня 2, задня 1, нейтраль, 1, 2, 3… Перемикається будь-коли, і на ходу теж (так просив власник): передача проти ходу чи занизька гальмує двигуном.
 * На автоматі той самий ряд коротший: задній хід, нейтраль, хід уперед. Повертає, чому не можна, або null.
 */
export function pickGear(v, up) {
  const hand = manual(v), n = hand ? gearsOf(v.type) : 1, g = v.sel ?? 1, quick = gearsOf(v.type) > 5 ? 0.09 : 0.17;
  if (v.neut) {
    if (up > 0) { let q = 1; while (q < n && v.speed > gearTop(v.type, q)) q++; v.sel = q; } else v.sel = -1; // з нейтралі на ходу бере ту передачу, яка тягне на цій швидкості
    v.neut = false; v.shift = quick; return null;
  }
  if ((up < 0 && g === 1) || (up > 0 && g === -1)) { v.neut = true; return null; }
  const q = g + up; if (q > n) return hand ? 'Це найвища передача' : 'Коробка вже веде вперед'; if (q < -(hand ? BACKS : 1)) return hand ? 'Це друга задня, далі нема' : 'Уже задній хід';
  v.sel = q; v.shift = quick; return null;
}
const LUG = [1, 0.5, 0.28, 0.16, 0.1, 0.07]; // яку частку тяги дає передача з самого низу обертів: з третьої з місця авто ледве повзе
/** Тягне двигун чи ні: v.gear на колеса, назад 0..1 тяги за обертами. Яку передачу вибрано, вирішує водій; автомат сам міняє лише вищу й нижчу того самого напрямку. */
function shiftGear(v, vf, gas, ok, dt) {
  const back = (v.sel ??= 1) < 0, hand = manual(v), n = back ? (VEHICLES[v.type].electric ? 1 : BACKS) : gearsOf(v.type), quick = gearsOf(v.type) > 5, run = back ? -vf : vf, at = (k) => run / gearTop(v.type, back ? -k : k);
  if (v.neut || !ok) { v.gear = 0; v.shift = 0; return 0; } if (v.shift > 0) v.shift = Math.max(0, v.shift - dt);
  let g = Math.min(n, Math.abs(hand ? v.sel : v.gear * v.sel > 0 ? v.gear : 1));
  if (!hand && !(v.shift > 0)) { if (g < n && at(g) > (gas ? 0.93 : 0.72)) { g++; v.shift = quick ? 0.12 : 0.3; } else if (g > 1 && at(g - 1) < (gas ? 0.72 : 0.42)) { g--; v.shift = quick ? 0.08 : 0.18; } }
  v.gear = back ? -g : g; const r = Math.max(0, at(g)); if (hand && r >= 1) return 0; const q = Math.min(1, r); // на червоній зоні двигун більше не тягне
  return (0.8 + 0.85 * q - 0.72 * q * q) * (hand && q < 0.36 ? lerp(LUG[g - 1], 1, q / 0.36) : 1) * (v.shift > 0 ? 0.1 : 1);
}

/** Імпульс у точці (rx, rz) відносно центру вздовж нормалі. Повертає силу удару. */
function strike(v, rx, rz, nx, nz, bounce, other = null, ox = 0, oz = 0) {
  const I = (d) => (d.len ** 2 + d.wid ** 2) / 12, d = VEHICLES[v.type], rn = rz * nx - rx * nz;
  let vn = (v.vx + v.w * rz) * nx + (v.vz - v.w * rx) * nz, k = 1 / d.mass + rn * rn / (I(d) * d.mass), on = 0, od = null;
  if (other) { od = VEHICLES[other.type]; on = oz * nx - ox * nz; vn -= (other.vx + other.w * oz) * nx + (other.vz - other.w * ox) * nz; k += 1 / od.mass + on * on / (I(od) * od.mass); }
  if (vn >= 0) return 0;
  const j = -(1 + bounce) * vn / k;
  v.vx += nx * j / d.mass; v.vz += nz * j / d.mass; v.w = lim(v.w + j * rn / (I(d) * d.mass), 4);
  if (other) { other.vx -= nx * j / od.mass; other.vz -= nz * j / od.mass; other.w = lim(other.w - j * on / (I(od) * od.mass), 4); other.settled = false; }
  return -vn;
}
const lim2 = (v, a, b) => Math.max(a, Math.min(b, v));
const circles = (v) => { const d = VEHICLES[v.type], r = d.wid / 2 * 0.96, off = d.len / 2 - r; return [r, [-off, 0, off].map((k) => toWorld(v, 0, k))]; };

/** Опір коченню, м/с²: на нейтралі авто котиться від найменшого поштовху й схилу, на передачі тримає ще й двигун. */
const ROLL = { free: 0.08, gear: 0.26 };
/**
 * Шина. Сила росте, доки колесо ледь ковзає, має вершину (k = 1) і спадає до slide, коли гума зірвалась. rear: задні тримають трохи міцніше, щоб авто саме не розвертало;
 * wheel і motor: маховик колеса й двигуна з трансмісією, у частках маси авто: через них колеса розкручуються й спиняються не вмить; steps: кроків шин на секунду.
 * lat: убік гума тримає міцніше, ніж уздовж; hold: як швидко гасне дуга, крутіша за хватку гуми;
 * front: у скільки разів міцніше тримають убік рульові колеса (так просив власник: повертають авто, а не сунуть його вперед); skid: бокова хватка, поки тягнуть ручник чи корму зірвано;
 * free: як швидко гасне обертання, коли кермо відпущено; bite: на скільки вершин ковзання насправді тягне вивернуте колесо, хоч би як далеко його викрутили; keep: яку частку ходу, з'їденого боковим ковзанням, вертати (менше 1, інакше авто розганялося б самим кермом); back: як швидко кермо вертається рівно;
 * launch: у скільки разів дужче за звичайне тягне двигун на старті, burn: до якої швидкості, м/с, цього вистачає, щоб шліфувати асфальт (так просив власник: колеса мають шліфувати на прискоренні); smoke: скільки тяги втрачає гума, що димить на асфальті;
 * loose: скільки хватки вбік втрачає зірвана корма, heal: за скільки секунд вона вертається, calm: як занос гасне об землю, drift: на затягнутому ручнику: скільки хватки він забирає в задніх коліс, тоді loose і calm замість звичайних.
 */
const TYRE = { rear: 1.22, stiff: 0.8, wheel: 0.012, motor: 0.03, low: 2.5, steps: 240, launch: 6, burn: 12, smoke: 0.22, sides: 1.05, lat: 4.7, front: 1.65, skid: 1.46, loose: 0.34, heal: 1.1, calm: 1.1, hold: 5, free: 3.5, bite: 1.1, keep: 0.985, back: 0.95, drift: [0.4, 0.5, 0.8] };
/**
 * Вага в повітрі, коли колеса відірвались. pull: у скільки разів дужче тягне вниз (heft: ще трохи за кожні 1000 кг понад 1200), drag: як опір повітря з'їдає хід за секунду,
 * nose: як швидко ніс хилиться туди, куди летить авто, front: наскільки важчий перед тягне його ще нижче, tilt: як гасне обертання; swing: з якої частки втраченої ваги все це діє; fall: м/с падіння без шкоди;
 * kick: найбільша швидкість, з якою пружини підкидають ніс після приземлення на передні колеса, рад/с, sit: як важкий перед гасить цей рух.
 */
const AIR = { pull: 1.6, heft: 0.12, drag: 0.09, nose: 5, front: 1.3, tilt: 1.8, swing: 0.35, fall: 7.8, kick: 1.4, sit: 9 };
const curve = (k, slide) => (k < 1 ? k * (2 - k) : slide + (1 - slide) / (1 + (k - 1) * (k - 1) * 0.5));
/** Кліренс, м: під кузовом пройде те, що не вище (низ порогів sill із carspecs.js мінус 5 см). Нове авто потребує запису. */
export const CLEAR = { niva: 0.32, volga: 0.26, bus: 0.38, zhiguli: 0.25, lanos: 0.22, pickup: 0.45, van: 0.28, zaz: 0.24, golf: 0.23, uaz: 0.45, raptor: 0.57, raptor2: 0.59, raptor3: 0.75, rhino: 0.45, nomad: 0.59, dune: 0.51, coach: 0.43, hybrid: 0.24, truck: 0.87, chumak: 0.9, apc: 0.6, apclab: 0.6 };
/** Низькі перешкоди (offroad.js) заввишки до SCRAPE переповзе й низьке авто, але чиркне дном: гальмує й трохи б'ється. */
const SCRAPE = 0.4, passes = (type, c) => c.over && c.h <= Math.max(CLEAR[type], SCRAPE);
/** Наскільки колесо піднято над землею: стоїть на камені, пеньку чи колоді. */
function ontop(map, type, x, z, ground) {
  let y = 0; for (const list of [map.col, map.soft]) for (const c of list.near(x, z, 1)) { if (!passes(type, c)) continue; const flat = c.r * 0.6, reach = c.r * 0.4 + 0.2 + c.h * 0.7, k = 1 - (Math.hypot(x - c.x, z - c.z) - flat) / reach; if (k > 0) y = Math.max(y, (c.maxY - ground) * (k >= 1 ? 1 : k * k * (3 - 2 * k))); } return y;
}
/** Скільки ковзає під колесом: [уздовж, убік] у частках вершини. ws: швидкість обода, u і q: швидкість самого колеса вздовж і вбік. */
const slipOf = (S, F, ws, u, q) => { const d = Math.max(Math.abs(u), Math.abs(ws) * 0.5, TYRE.low), y = -q / Math.max(Math.abs(u), TYRE.low) / (S.side * (F ? 1 : TYRE.stiff)); return [(ws - u) / d / S.along, y, d]; };
/** Педалі й ручник: нога тисне не вмить. */
const ease1 = (a, b, up, down, dt) => a + lim(b - a, (Math.abs(b) > Math.abs(a) && a * b >= 0 ? up : down) * dt);
/** Як швидко кожне колесо треться об землю, м/с: буксує, стоїть заблоковане чи їде боком. Живить пил, сліди й скрегіт на екрані; дрібне ковзання справної шини не рахується. */
export function rubOf(v) {
  const d = VEHICLES[v.type], D = DRIVE[v.type], s = Math.sin(v.yaw), c = Math.cos(v.yaw), vf = -(v.vx * s + v.vz * c), vs = v.vx * c - v.vz * s, ws = v.ws?.length === 4 ? v.ws : null, w = v.w ?? 0;
  return WHEELS.map(([sx], i) => {
    if (!ws || v.susp[i] <= -travel(v.type).sag) return 0; const F = i < 2, ui = vf + w * sx * d.track / 2, si = vs + w * d.base * (F ? D.front - 1 : D.front), a = F ? v.steer : 0, u = ui * Math.cos(a) + si * Math.sin(a), q0 = si * Math.cos(a) - ui * Math.sin(a), q = F ? lim(q0, Math.abs(u) * 0.2 + 0.5) : q0; // вивернуте на швидкості колесо не димить без упину
    return Math.max(0, Math.hypot(ws[i] - u, q) - 0.8 - Math.abs(u) * 0.16);
  });
}
/** Підлога відсіку в польоті: сухий метал, хоч би що було внизу під машиною. */
const HULL = { weather: {}, map: { wayAt: () => 1 } };
export function stepCar(world, v, dt) {
  const d = VEHICLES[v.type], D = DRIVE[v.type], p = v.driver === null ? null : world.players.get(v.driver), I = p?.board ? { ...p.input, mz: 0, mx: 0, jump: !p.board.fast } : p?.input, T = world.map.terrain, floor = v.lash ? HULL : world;
  if (!p && v.settled) return;
  const ok = p && !v.cut && !carTrouble(v), pedal = I?.mz ?? 0, dir = (v.sel ?? 1) < 0 ? -1 : 1; if (ok && pedal > 0 && !v.neut && Math.abs(v.speed) < 0.6) v.park = false; // рушив: ручник відпускається сам
  // W лише газ (куди, каже вибрана передача), S лише гальма
  const gas = ok && !v.neut && pedal > 0 ? pedal * dir : 0, braking = pedal < 0, near = bayFor(world, v), bay = near && (near.down || v.lash?.uid === near.uid) ? near : null, held0 = parked(v) && !(!p && (v.led || v.coast > 0)), hand = !!I?.jump || held0, h = d.h * 0.36;
  v.throttle = ok && v.neut ? Math.max(0, pedal) : gas; v.brake = braking; v.locked = hand && !!p; if (v.coast) v.coast = p || Math.abs(v.speed) < 0.5 ? 0 : Math.max(0, v.coast - dt); // вистрибнули на ходу: котиться саме

  // Підвіска: колеса обмацують справжню дорогу з її тріщинами й вибоїнами
  const t = d.track / 2, b = d.base / 2, sum = Math.abs(v.speed); let up = 0, tp = 0, tr = 0, paved = 0;
  const spring = travel(v.type), R = D.ride, flats = flatTyres(v), blown = flats.filter(Boolean).length, load = [0, 0, 0, 0], on = [], spots = [];
  WHEELS.forEach(([sx, sz], i) => {
    const lx = sx * t, lz = sz * b, [wx, wz] = toWorld(v, lx, lz); const way = wayAt(floor.map, wx, wz); on[i] = way > 0; paved += on[i] ? 0.25 : 0; spots[i] = surfaceAt(floor, v.type, way); if (way !== 1) spots[i].mu *= patch(wx, wz, D.tread);
    const low = v.att[`wheel${i + 1}`]?.flat ? CRASH.flatDrop : 0; // спущене колесо просідає
    const soil = T.height(wx, wz), land = bay ? roadAt(bay, wx, wz, v.y - lz * v.pitch + lx * v.roll, soil) : soil, c = land + (land > soil ? 0 : ontop(world.map, v.type, wx, wz, land) + ripple(wx, wz, way) * lim(sum / 4, 1)) - low - (v.y - lz * v.pitch + lx * v.roll), was = v.susp[i];
    v.susp[i] = Math.max(-spring.sag, c);
    const q = c < -spring.sag ? 0 : Math.max(0, spring.stiff * (c + spring.sag) + DAMP * D.damp * (R ? (v.susp[i] > was ? R.comp : R.reb) : 1) * blowOff(lim((v.susp[i] - was) / dt, 5), R?.eat ?? 0.8) + ((R && c > spring.stop * 0.6 ? STIFF * 1.4 * (c - spring.stop * 0.6) : 0) + (c > spring.stop ? STIFF * 5 * (c - spring.stop) : 0)) * (v.susp[i] >= was ? 1 : 0.25)); // відбійник з'їдає удар, а не підкидає авто назад
    const half = d.mid ? 0.5 : 1; up += q * half; tp += -lz * q * half; tr += lx * q * half; load[i] = q * half;
  });
  if (d.mid) WHEELS.forEach(([sx, sz], n) => { // 8×8: дві середні осі несуть другу половину ваги; їхня тяга додається сусідньому крайньому колесу
    const i = n + 4, lx = sx * t, lz = d.mid[sz < 0 ? 0 : 1], [wx, wz] = toWorld(v, lx, lz), way = wayAt(floor.map, wx, wz), y0 = v.y - lz * v.pitch + lx * v.roll, soil = T.height(wx, wz), land = bay ? roadAt(bay, wx, wz, y0, soil) : soil, c = land + (land > soil ? 0 : ontop(world.map, v.type, wx, wz, land) + ripple(wx, wz, way) * lim(sum / 4, 1)) - y0, was = v.susp[i] ?? 0;
    v.susp[i] = Math.max(-spring.sag, c); const q = c < -spring.sag ? 0 : Math.max(0, spring.stiff * (c + spring.sag) + DAMP * D.damp * blowOff(lim((v.susp[i] - was) / dt, 5), R?.eat ?? 0.8) + (c > spring.stop ? STIFF * 5 * (c - spring.stop) : 0)) * 0.5; up += q; tp += -lz * q; tr += lx * q; load[n] += q;
  });
  if (R) for (const i of [0, 2]) if (load[i] && load[i + 1]) tr -= 2 * t * R.bar * STIFF * 0.5 * lim(v.susp[i] - v.susp[i + 1], 0.25); // стабілізатор: зовнішнє колесо тисне на внутрішнє, і кузов не валиться
  const total = Math.min(1.8, up / G);
  { // Скільки ваги на кожному колесі: на газу осідає корма, на гальмах ніс, у повороті зовнішній бік; нерівності додають своє
    const nose = lim(D.front - 0.5 - (v.ax ?? 0) / G * h / d.base * 0.5, 0.38) + 0.5, out = lim((v.ay ?? 0) / G * h / d.track * D.sway * (R ? 0.7 : 0.85), 0.8);
    WHEELS.forEach(([sx, sz], i) => { load[i] = total < 0.12 ? 0 : G / 2 * (sz < 0 ? nose : 1 - nose) * (1 - sx * out) * Math.min(1, total * 1.3) * lim(0.6 + 0.4 * load[i] / (G / 4), 1.25); });
  }

  let fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); const rx = -fz, rz = fx;
  let vf = v.vx * fx + v.vz * fz, vs = v.vx * rx + v.vz * rz;
  const { road, paved: hard, film, soft, mu: mu0 } = surface(floor, v), pace = Math.abs(vf), mu = mu0 * (1 - blown * 0.09), max = d.max * (hard ? 1 : road ? 0.6 + d.off * 0.4 : d.off * (1 - soft * (0.5 - D.tread * 0.32))) * (v.hp < 25 ? 0.6 : 1) * (1 - blown * 0.13);
  // На глибокій воді передні колеса спливають: важчі авто тримаються довше
  v.float = hard && film > 0.35 ? lim(Math.max(0, pace - 13 - d.mass / 500) / 8, 1) * film : 0;

  // Кермо: руки крутять його з певною швидкістю. Кут, більший за межу зчеплення, лише зриває передок, тож на ходу кермо дають рівно стільки, скільки візьме гума
  const cs0 = b * 2 * (1 - D.front), pull = p && pace > 1 ? v.wear.bent + ((flats[1] ? 1 : 0) - (flats[0] ? 1 : 0)) * 0.035 : 0; // погнута підвіска або спущене переднє колесо
  const turnIn = I?.mx ?? 0, way = vf > 1 ? Math.atan2(vs - v.w * cs0, vf) : 0, tail = vs + v.w * b * 2 * D.front, drift = lim(Math.max(0, Math.abs(Math.atan2(tail, Math.max(vf, 0.1))) - 0.16) / 0.2, 1), roam = lim((pace - 3) / 5, 1); // tail: як швидко корма їде вбік; way: куди насправді їде передок; у заносі колеса самі тягне туди, як і в житті
  // Кут коліс залежить лише від швидкості: до сотні повний, далі плавно меншає, і в самому повороті не стрибає. Дуга, крутіша за хватку гуми, гасне в самому кузові (tight), а не смиканням керма
  const far = helmAt(v.type, pace), tight = lim(Math.max(0, Math.abs(v.w * vf) / (mu * TYRE.lat * G) - 0.92) / 0.3, 1), caster = p ? way * roam * (0.35 + drift * 0.5) : 0;
  // На ручнику колеса самі не вирівнюються (так просив власник): стоять, як їх вивернули, доки не крутнеш
  const aim = hand && p ? (turnIn ? turnIn * far : v.steer) : lim(turnIn * far + (turnIn ? way * drift * roam : caster) + pull + (p ? stray(v, D, pace) : 0), LOCK * 1.13), home = Math.abs(aim) < Math.abs(v.steer) || aim * v.steer < 0, reel = D.quick * (home ? TYRE.back : 0.36) / (1 + pace / 38);
  v.steer += lim((aim - v.steer) * Math.min(1, dt * D.quick * 2.2), reel * dt);

  // Коробка й двигун: тяга залежить від обертів, на перемиканні вона на мить зникає. Нога натискає педаль за чверть секунди, а коли колеса зірвались, водій простого авто трохи відпускає газ, доки гума не вчепиться
  const heft = d.mass / (d.mass + (v.lug ?? 0) * 0.8); v.foot = braking ? 0 : ease1(v.foot ?? 0, gas * (1 - (D.abs ? 0 : lim(Math.max(0, (v.spinout ?? 0) - 0.3) / 0.6, 1) * (hard ? 0.3 : 0.1))), 2.2 + D.quick * 0.35, 9, dt); v.stop = braking ? Math.min(1, (v.stop ?? 0) + dt * 5) : 0; v.grab = Math.max(0, Math.min(1, (v.grab ?? 0) + (hand ? dt * 6 : -dt * 3.5)));
  const drives = (i) => D.drive === 'awd' || (D.drive === 'fwd') === i < 2, rims = (v.ws?.length === 4 ? v.ws : [vf, vf, vf, vf]).slice(), whirl = () => { let n = 0, q = 0; for (let i = 0; i < 4; i++) if (drives(i)) { n++; q += rims[i]; } return q / n; };
  const spinning = whirl(), rise = shiftGear(v, vf, gas, ok, dt) * heft, power = Math.abs(v.foot);
  const last = gas < 0 ? gearTop(v.type, -BACKS) : max, need = Math.min(0.7, (0.35 + last * (hard ? 0.022 : road ? 0.045 : 0.07) + last * last * 0.0008) / (d.accel * 1.25)), fade = Math.max(0, 1 - Math.max(0, spinning * dir / last) ** D.rev * (1 - need)); // need: скільки тяги лишається на найбільшій швидкості, щоб її справді досягти
  const against = ok && !v.neut && vf * dir < -1, past = ok && !v.neut && !against && manual(v) ? pace / gearTop(v.type, v.gear || 1) - (dir < 0 ? 1 : 1.05) : 0, drags = against ? 1.6 : lim(Math.max(0, past) * 2.5, 2.2); // передача проти ходу або занизька: авто гальмує двигуном
  const torque = braking ? 0 : gas && !(past > 0) ? Math.sign(gas) * power * d.accel * (gas < 0 ? 0.75 : 1.3 * rise) * fade * (1 + (against ? 0 : TYRE.launch) * power * power * Math.max(0, 1 - pace / (hard ? TYRE.burn : 11)) * (d.electric ? 0.6 : 1)) // зчеплення кидають: рушаючи, двигун тягне дужче, ніж тримає гума
    * Math.max(0.12, 1 - Math.max(0, (spinning - vf) * Math.sign(gas) - (hard ? 8 : 10)) / (hard ? 8 : 10)) : ok && !v.neut && pace > 1.5 ? -Math.sign(vf) * (0.2 + (manual(v) ? 1.2 : 0.6) * rpmOf(v) + drags) : 0;
  const wheels = D.drive === 'awd' ? 4 : 2; let sumLoad = 0; for (const q of load) sumLoad += q; const press = braking ? D.brake * 1.15 * (0.4 + heft * 0.6) * v.stop : 0;

  // Шини, кожна окремо: колесо має власні оберти, тож буксує, блокується й чіпляється саме. Сила йде лише від ковзання: спершу зривається гума, тоді вже повертає кузов
  let cs = Math.cos(v.steer), sn = Math.sin(v.steer), lost = 0; const bF = cs0, bR = b * 2 * D.front, inert = (d.len ** 2 + d.wid ** 2) / 12 * TYRE.sides, n = Math.max(1, Math.round(dt * TYRE.steps)), hs = dt / n; // dip: лише газ і гальма, бо поворот ходу не з'їдає, тож і носом не клює
  let as = 0, dip = 0, skid = 0, slipR = 0, burn = 0, yaw = v.yaw;
  const hgt = (x, z) => (bay ? roadAt(bay, x, z, v.y, T.height(x, z)) : T.height(x, z)), slope = (hgt(v.x + fx * 1.5, v.z + fz * 1.5) - hgt(v.x - fx * 1.5, v.z - fz * 1.5)) / 3, side = (hgt(v.x + rx, v.z + rz) - hgt(v.x - rx, v.z - rz)) / 2, gx = -G * 0.75 * lim(slope, 0.8) * total, gs = -G * 0.75 * lim(side, 0.8) * total * (pace + Math.abs(vs) > 0.6 ? 1 : 0);
  // Корму зірвано (ручник, занос): гума не чіпляється назад умить, а повертає хватку десь за секунду
  const loose = (v.loose = Math.round(Math.max(0, Math.min(1, (v.loose ?? 0) + ((v.grab > 0.5 || drift > 0.6) && pace > 3 ? dt * 5 : -dt / TYRE.heal))) * 1000) / 1000);
  const holds = 1 - Math.max(v.grab, loose), bitten = TYRE.skid + (TYRE.lat - TYRE.skid) * holds; // додаткова хватка в поворотах не заважає ручнику зривати корму
  const tyres = WHEELS.map(([sx], i) => { const F = i < 2, S = spots[i], q = load[i]; return { F, S, lx: sx * t, lz: F ? -bF : bR, cap: S.mu * (flats[i] ? 0.64 : 1) * lim(1.06 - 0.06 * q / (G / 4), 1.1) * (F ? 1 : TYRE.rear * (1 - v.grab * TYRE.drift[0])) * (1 - v.float * (F ? 0.75 : 0.3)) * q, live: drives(i) && !v.neut }; });
  for (let k = 0; k < n; k++) {
    let X0 = 0, Y0 = 0, N0 = 0; lost = 0;
    if (Math.abs(vf) > 1) { // вивернуте далі за вершину ковзання колесо тягне так, ніби стоїть рівно на вершині: повний кут на швидкості повертає, а не орє
      const dir = Math.atan((vs - v.w * bF) / vf), peak = Math.atan(tyres[0].S.side * TYRE.bite * Math.max(1, TYRE.low / Math.abs(vf))), a = dir + lim(v.steer - dir, peak); cs = Math.cos(a); sn = Math.sin(a);
    }
    for (let i = 0; i < 4; i++) {
      const o = tyres[i], { F, S, lx, lz, cap } = o, ui = vf + v.w * lx, si = vs + v.w * lz, u = F ? ui * cs + si * sn : ui, q = F ? si * cs - ui * sn : si; if (!F && k === n - 1) slipR += q / 2;
      if (cap < 0.02) { rims[i] += lim((o.live ? torque / wheels / TYRE.motor : 0) * hs, 1); continue; }
      let push = o.live ? torque / wheels : 0; const mass = TYRE.wheel + (o.live && gas ? TYRE.motor : 0); let stop = press * load[i] / Math.max(0.1, sumLoad) * (F ? 1.06 : 0.9);
      if (D.abs || turnIn) stop = Math.min(stop, cap * (D.abs ? 0.97 : 1.02)); // без антиблокування колеса ковзають юзом; хто крутить кермо, той трохи відпускає гальма
      if (!F && v.grab) stop += v.grab * (cap * 1.5 + 1.5);
      let [kx, ky, d0] = slipOf(S, F, rims[i], u, q), rho = Math.hypot(kx, ky), f = rho > 1e-6 ? cap * curve(rho, S.slide) / rho : 0; const grip = cap * (rho < 1 ? 2 - rho : S.slide / rho + 0.15) / (d0 * S.along), gain = hs / (mass + hs * grip); // неявний крок: інакше колесо тремтить
      if (gas && o.live && (D.abs || pace > 5)) { // електроніка дорогих авто не дає колесам крутитись безмежно, але старт із димом і ґрунт з-під коліс лишає; у простих це робить нога водія, та гірше
        const spare = cap * Math.sqrt(Math.max(F ? 0.06 : 0.3, 1 - Math.min(1, ky * ky))), free = S.paved ? (d.electric ? 3 : lerp(8, 2.4, lim(pace / 18, 1))) : 9, over = Math.abs(rims[i] - u);
        push = lerp(push, lim(push, spare * lerp(S.paved && d.electric ? 1.02 : lerp(2.6, S.paved ? 1.08 : 1.8, lim(pace / 18, 1)), 0.8, lim(Math.max(0, over - free) / 2.5, 1))), D.abs ? 1 : 0.5);
      }
      let w1 = rims[i] + gain * (push - f * kx); if (stop) { const l = gain * stop, held = Math.abs(w1) <= l; w1 = held ? 0 : w1 - Math.sign(w1) * l; } rims[i] = lim(w1, 90);
      [kx, ky] = slipOf(S, F, rims[i], u, q); rho = Math.hypot(kx, ky); f = rho > 1e-6 ? cap * curve(rho, S.slide) / rho : 0; const X = f * kx * (gas && o.live && S.paved && !d.electric ? 1 - TYRE.smoke * (D.drive === 'awd' && !D.abs ? 2.8 : 1) * lim(Math.max(0, rho - 2) / 4, 1) : 1), Y = f * ky * bitten * (F ? 1 + (TYRE.front - 1) * holds : 1 - loose * lerp(TYRE.loose, TYRE.drift[1], v.grab)), Xb = F ? X * cs - Y * sn : X, Yb = F ? Y * cs + X * sn : Y; lost += Math.abs(Y * q); X0 += Xb; Y0 += Yb; dip += (F ? X * cs : X) / n;
      N0 += Yb * lz + Xb * lx - (on[i] ? 0 : (0.25 + S.soft * 0.6) * Math.sign(vf) * Math.min(1, pace / 6) * load[i] / G * 4 * lx * (paved > 0 && paved < 1 ? 1 : 0)); // колесо на узбіччі тягне туди ж
      if (k === n - 1) { const rub = Math.hypot(rims[i] - u, F ? lim(q, Math.abs(u) * S.side * 1.2 + 0.5) : q); skid = Math.max(skid, lim((rho - 0.8) / 1.4, 1) * Math.min(1, rub / 3) * (rho > 0.8 ? 1 : 0)); if (o.live && gas) burn = Math.max(burn, lim((Math.abs(rims[i]) - Math.abs(u) - Math.max(0.35, Math.abs(u) * S.along * 0.8)) / 4, 1)); }
    }
    if (D.abs || D.drive === 'awd') for (const a of [0, 2]) if (tyres[a].live) { const m = (rims[a] + rims[a + 1]) / 2, z = Math.min(1, hs * 9); rims[a] += (m - rims[a]) * z; rims[a + 1] += (m - rims[a + 1]) * z; } // блокування диференціала
    if (Math.abs(vf) > 4) X0 += Math.sign(vf) * lost * TYRE.keep * (1 - loose) * (1 - v.grab) / Math.abs(vf); // більшу частину ходу, яку з'їдає бокове ковзання, вертаю: поворот сам не гальмує, але й розігнати не може
    v.w += N0 / inert * hs; const turned = v.w * hs, c1 = Math.cos(turned), s1 = Math.sin(turned), a = vf + (X0 + gx) * hs, e = vs + (Y0 + gs) * hs; vf = a * c1 - e * s1; vs = e * c1 + a * s1; yaw += turned; as += Y0 / n;
  }
  if (loose) v.w -= v.w * Math.min(1, dt * lerp(TYRE.calm, TYRE.drift[2], v.grab) * loose);
  const spun = v.w;
  if (p && !turnIn && !hand) v.w -= v.w * Math.min(1, dt * TYRE.free * lim(pace / 6, 1) * (1 - lim(v.loose ?? 0, 1))); // відпустив кермо: цупка гума швидко спиняє обертання, і авто не дзиґує
  if (tight && !hand) v.w -= v.w * Math.min(1, dt * TYRE.hold * tight);
  if (D.abs && p && !hand && pace > 6) v.w -= v.w * Math.min(1, dt * 5 * lim(Math.max(0, Math.abs((vs + v.w * bR) / Math.max(1, vf)) - 0.12) / 0.2, 1)); // стабілізація: притримує корму
  { const askew = Math.abs(Math.atan2(vs, Math.abs(vf) + 0.1)); if (p) v.w -= v.w * Math.min(1, dt * 1.6 * lim(Math.max(0, askew - 0.35) / 0.5, 1)); } // розвернуте боком авто гребе всіма шинами, і дзиґою не крутиться
  if (Math.abs(vf) > 4) vf += Math.sign(vf) * inert * Math.max(0, spun * spun - v.w * v.w) / 2 * TYRE.keep * holds / Math.abs(vf); // погашене обертання теж узяте з ходу: вертаю і його
  v.spinout = lerp(v.spinout ?? 0, Math.max(0, burn), Math.min(1, dt * 14)); v.skid = Math.round(Math.max(0, skid) * 20) / 20; v.yaw = yaw; fx = -Math.sin(yaw); fz = -Math.cos(yaw); const rx1 = -fz, rz1 = fx;
  // Багно: буксуючи на місці, авто закопується; хід і зміна напрямку його витягують
  const sink = soft > 0.3 ? soft * (1.12 - D.tread) * (d.mass / 1300) * (0.34 / d.wheelR) ** 3 * (D.drive === 'awd' ? 0.55 : 1) : 0, rock = gas && v.lastGas && Math.sign(gas) !== v.lastGas; if (gas) v.lastGas = Math.sign(gas);
  if (p && can(p, 'mudder')) v.bog = 0; else v.bog = lim(Math.max(0, (v.bog ?? 0) + (sink > 0.12 && gas && pace < 2.5 && v.spinout > 0.2 ? sink * 0.09 : -(pace > 2.5 ? 0.9 : 0.04)) * dt - (rock ? 0.3 : 0)), Math.min(0.6, sink * 1.1));
  const roll = v.neut ? ROLL.free : ok ? 0.35 : ROLL.gear, drag = (((held0 && pace < 1.5) || (braking && pace < 0.5) ? 9 * mu : roll) + pace * (hard ? 0.022 : road ? 0.045 : 0.07) + vf * vf * 0.0008 + (hard ? film * 0.25 : soft * (1.15 - D.tread) * 0.8) + (v.bog ?? 0) * 3) * total + (v.y < -0.25 ? 12 : 0);
  vf = Math.sign(vf) * Math.max(0, Math.abs(vf) - drag * dt);
  if (Math.abs(vf) + Math.abs(vs) < 0.25 && !gas) { v.w *= 1 - Math.min(1, dt * 10); vs *= 1 - Math.min(1, dt * 10); }
  v.ax = Math.round(lerp(v.ax ?? 0, lim(dip, 14), Math.min(1, dt * 12)) * 100) / 100; v.ay = Math.round(lerp(v.ay ?? 0, lim(as, 16), Math.min(1, dt * 12)) * 100) / 100;
  v.ws = rims.map((q) => (Math.abs(q) < 0.02 ? 0 : Math.round(q * 1000) / 1000));
  v.slip = total > 0.2 ? Math.abs(slipR) + v.spinout * 4 : 0;
  v.vx = fx * vf + rx1 * vs; v.vz = fz * vf + rz1 * vs;
  if (world.replica && v.tug) { v.vx += v.tug[0] * dt; v.vz += v.tug[1] * dt; v.w += v.tug[2] * dt; }
  v.x += v.vx * dt; v.z += v.vz * dt;

  // Кузов: гальмування клює носом, поворот кренить назовні
  const fall = v.vy, air = Math.max(0, 1 - total / AIR.swing); // air: 1 усі колеса в повітрі
  const heavy = 1 + air * (AIR.pull - 1 + lim((d.mass - 1200) / 1000, 2) * AIR.heft); v.vy = (v.vy ?? 0) + (up - G * heavy) * dt; v.y += v.vy * dt;
  if (air && pace > 2) { // у польоті ніс іде за дугою й хилиться вниз під вагою двигуна, а розгін потроху з'їдає повітря
    const k = 1 - Math.min(1, AIR.drag * air * dt); v.vx *= k; v.vz *= k;
    if (vf > 2) { const aim = lim(Math.atan2(Math.min(0, v.vy), vf) - (D.front - 0.35) * 0.25 * AIR.front * lim(Math.max(0, -v.vy) / 3, 1), 0.5); v.pv += ((aim - v.pitch) * AIR.nose - v.pv * AIR.tilt) * air * dt; }
  }
  v.pv += (tp + lim(dip, 12) * h * 1.5 * D.sway * (R?.dive ?? 1)) / (d.len ** 2 / 10) * dt; v.rv += (tr + lim(lim(as * 1.15, 12) * h * D.sway, G * t * 0.42)) / (d.wid ** 2 / 4.2) * dt;
  v.pv *= 1 - Math.min(1, 1.2 * (R?.calm ?? 1) * dt); v.rv *= 1 - Math.min(1, 1.6 * (R?.calm ?? 1) * dt);
  if (v.pv > 0) { const rear = v.pitch - lim(slope, 0.8), hung = Math.max(v.susp[0], v.susp[1], v.susp[2], v.susp[3]) > -spring.sag && Math.min(v.susp[2], v.susp[3]) <= -spring.sag; if (hung) v.pv = Math.min(v.pv, AIR.kick); if (rear > 0) v.pv *= 1 - Math.min(1, AIR.sit * lim(rear / 0.1, 1) * dt); } // приземлився носом: важкий перед не дає пружинам закинути його вгору
  v.pitch = lim(v.pitch + v.pv * dt, 0.85); v.roll = lim(v.roll + v.rv * dt, 0.75);
  const g0 = hgt(v.x, v.z); if (v.y < g0 - 0.3) { v.y = g0 - 0.3; v.vy = Math.max(0, v.vy); }
  if (fall < -AIR.fall && total > 1.5 && !(v.bump > 0)) { v.bump = 1; v.hp = Math.max(0, v.hp + (fall + AIR.fall) * 3 / sturdy(v)); world.emit({ type: 'crash', x: v.x, y: v.y, z: v.z, hit: -fall }); }
  v.bump = Math.max(0, (v.bump ?? 0) - dt);

  // Удари об світ та інші машини
  const [r, ring] = circles(v);
  const blow = (hit, x, z, k, mat) => { if (hit > 2.5) { if (!p) jolt(world, v, null); const soft = p ? ease(p, 'drive', 'crash') : 1; v.hp = Math.max(0, v.hp - (hit - 2.5) * 2.5 * k * soft / sturdy(v)); world.emit({ type: 'crash', x, y: v.y + 0.6, z, hit, mat }); world.noise(x, z, 14 + hit * 2, p); if (p && hit > 10 && !can(p, 'brace')) world.hurt(p, (hit - 10) * 4 * k * soft, 'crash'); } };
  let scrape = 0;
  for (const at of ring) {
    let [cx, cz] = at;
    for (const c of world.map.soft.near(cx, cz, r)) if (Math.hypot(cx - c.x, cz - c.z) < r + c.r * 0.6 && c.maxY > v.y + 0.1 && c.minY < v.y + d.h && !passes(v.type, c)) { // стільці, кущі, лавки, двері: зносить, якщо вистачає сили
      const sp = Math.hypot(v.vx, v.vz), kj = d.mass * sp * sp / 2000, need = breakForce(world, c); if (sp < 1 || kj < need) continue;
      const k = Math.sqrt(1 - need / kj); smash(world, c.brk, v.vx / sp, v.vz / sp, sp, p); v.vx *= k; v.vz *= k; if (need > 2) blow(Math.min(sp, 2.6 + need * 0.1), c.x, c.z, 0.5, matterOf(c));
    }
    for (const c of world.map.col.near(cx, cz, r)) {
      if (passes(v.type, c)) { if (c.h > CLEAR[v.type] && Math.hypot(cx - c.x, cz - c.z) < d.wid / 2) scrape = Math.max(scrape, c.h - CLEAR[v.type]); continue; }
      if (c.maxY < v.y + 0.4 || c.minY > v.y + d.h) continue;
      const qx = c.cyl ? c.x : Math.max(c.minX, Math.min(c.maxX, cx)), qz = c.cyl ? c.z : Math.max(c.minZ, Math.min(c.maxZ, cz)), rr = r + (c.cyl ? c.r : 0);
      let nx = cx - qx, nz = cz - qz; const dist = Math.hypot(nx, nz);
      if (dist >= rr) continue;
      if (dist < 1e-4) { nx = v.x - (c.cyl ? c.x : (c.minX + c.maxX) / 2); nz = v.z - (c.cyl ? c.z : (c.minZ + c.maxZ) / 2); }
      const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const mat = matterOf(c), M = MATTER[mat], px = cx - nx * r - v.x, pz = cz - nz * r - v.z, vn = -((v.vx + v.w * pz) * nx + (v.vz - v.w * px) * nz), kj = vn > 0 ? d.mass * vn * vn / 2000 : 0, need = breakForce(world, c), wide = c.cyl ? c.r : 0.75;
      if (kj >= need) { // перешкода не витримала: забирає частину енергії, решту швидкості авто зберігає
        const lost = vn - Math.sqrt(Math.max(0, vn * vn - need * 2000 / d.mass)), felt = Math.min(vn, lost + vn * 0.16);
        v.vx += nx * lost; v.vz += nz * lost; v.w = lim(v.w + (pz * nx - px * nz) * lost * 0.12, 4); smash(world, c.brk, -nx, -nz, vn, p);
        blow(Math.max(2.6, felt), v.x + px, v.z + pz, M.hard * 0.8, mat); crumple(world, v, v.x + px, v.z + pz, nx, nz, felt, mat, wide); continue;
      }
      v.x += nx * (rr - dist); v.z += nz * (rr - dist); cx += nx * (rr - dist); cz += nz * (rr - dist);
      const hit = strike(v, cx - nx * r - v.x, cz - nz * r - v.z, nx, nz, M.bounce); blow(hit, cx - nx * r, cz - nz * r, M.hard, mat); crumple(world, v, cx - nx * r, cz - nz * r, nx, nz, hit, mat, wide);
    }
  }
  if (bay) for (const at of circles(v)[1]) for (const [x0, x1, z0, z1] of wallsFor(bay)) { // борти гелікоптера, зсередини й ззовні
    const [px, py, pz] = toHull(bay, at[0], v.y, at[1]); if (py > HOLD.roof || py + d.h < HOLD.belly) break; const qx = lim2(px, x0, x1), qz = lim2(pz, z0, z1); let nx = px - qx, nz = pz - qz, l = Math.hypot(nx, nz); if (l >= r) continue; if (l < 1e-4) { nx = Math.sign(px) || 1; nz = 0; l = 1e-4; } else { nx /= l; nz /= l; }
    const s = Math.sin(bay.yaw), c = Math.cos(bay.yaw), wx = nx * c + nz * s, wz = -nx * s + nz * c, hit = strike(v, at[0] - wx * l - v.x, at[1] - wz * l - v.z, wx, wz, 0.1); v.x += wx * (r - l); v.z += wz * (r - l); at[0] += wx * (r - l); at[1] += wz * (r - l); blow(hit, at[0] - wx * r, at[1] - wz * r, 0.7, 'metal'); crumple(world, v, at[0] - wx * r, at[1] - wz * r, wx, wz, hit, 'metal', 0.6);
  }
  if (scrape) { const sp = Math.hypot(v.vx, v.vz), k = 1 - Math.min(0.5, dt * scrape * 14); v.vx *= k; v.vz *= k; if (sp > 3 && !(v.bump > 0)) { v.bump = 0.7; v.hp = Math.max(0, v.hp - scrape * sp * 0.25 / sturdy(v)); world.emit({ type: 'crash', x: v.x, y: v.y + 0.2, z: v.z, hit: 2.8, mat: 'metal' }); } } // чиркнуло дном
  for (const o of world.vehicles) if (o !== v && (!o.lash || o.lash.k === 'r') && Math.abs(o.x - v.x) < 6 && Math.abs(o.z - v.z) < 6 && Math.abs(o.y - v.y) < 1.8) {
    const [q, other] = circles(o);
    for (const [ax, az] of circles(v)[1]) for (const [bx, bz] of other) {
      let nx = ax - bx, nz = az - bz; const l = Math.hypot(nx, nz) || 1; if (l >= r + q) continue; nx /= l; nz /= l;
      const k = (r + q - l) / 2; v.x += nx * k; v.z += nz * k; o.x -= nx * k; o.z -= nz * k; o.settled = false;
      const hit = strike(v, ax - nx * r - v.x, az - nz * r - v.z, nx, nz, 0.15, o, bx + nx * q - o.x, bz + nz * q - o.z); if (hit > 2.5) { blow(hit, ax - nx * r, az - nz * r, 0.7, 'metal'); jolt(world, o, p); o.hp = Math.max(0, o.hp - (hit - 2.5) * 2 / sturdy(o)); crumple(world, v, ax - nx * r, az - nz * r, nx, nz, hit * 0.8, 'metal', 0.5); crumple(world, o, bx + nx * q, bz + nz * q, -nx, -nz, hit * 0.8, 'metal', 0.5); }
    }
  }
  const edge = T.half - 14; v.x = lim(v.x, edge); v.z = Math.max(-edge, Math.min((T.south ?? T.half) - 14, v.z));

  fx = -Math.sin(v.yaw); fz = -Math.cos(v.yaw); v.speed = v.vx * fx + v.vz * fz; v.spin += v.speed / d.wheelR * dt;
  v.rest = !p && Math.hypot(v.vx, v.vz) < (hand ? 0.06 : 0.015) && Math.abs(v.vy) + Math.abs(v.pv) + Math.abs(v.rv) + Math.abs(v.w) < 0.05 ? (v.rest ?? 0) + dt : 0; v.settled = v.rest > 0.5;
  if (v.settled) { v.vx = v.vz = v.speed = 0; v.ws = [0, 0, 0, 0]; }

  if (ok) {
    if (d.electric && braking && pace > 2) v.fuel = Math.min(d.tank, v.fuel + pace * 0.0016 * dt); // гальмує двигуном і заряджається
    v.fuel = Math.max(0, v.fuel - (0.006 + Math.abs(gas) * 0.045) * (DRIVE[v.type].thirst ?? 1) * (p ? ease(p, 'drive', 'fuel') : 1) * dt);
    if ((v.noiseIn = (v.noiseIn ?? 0) - dt) < 0) { v.noiseIn = 0.6; world.noise(v.x, v.z, (gas ? 30 : 14) * (D.quiet ?? 1), p); }
    if (v.y < -0.7) v.hp = Math.max(0, v.hp - 6 * dt);
  }
  const fast = Math.hypot(v.vx, v.vz); if (fast < 3) return;
  const hitter = p ?? { id: null, x: v.x, z: v.z, kills: 0 };
  for (const [list, hurt] of [[world.zombies, 'hurtZombie'], [world.animals, 'hurtAnimal']]) for (const z of list) {
    if (z.state === 'dead' || Math.abs((z.y ?? v.y) - v.y) > 4 || Math.abs(z.x - v.x) > 4 || Math.abs(z.z - v.z) > 4 || carDistance(v, z.x, z.z) > 0.3) continue;
    world[hurt](z, fast * 11, hitter, v.vx / fast * fast * 0.35, v.vz / fast * fast * 0.35, true); if (z.state === 'dead') { z.vy = Math.min(5, fast * 0.32); z.grounded = false; }
    const m = z.type === 'cow' || z.type === 'deer' ? 0.72 : z.type ? 0.93 : 0.9; world.emit({ type: 'thump', x: z.x, y: z.y + 0.9, z: z.z }); if (fast > 8) crackSome(world, v, z.x, z.z, fast); v.vx *= m; v.vz *= m; v.hp = Math.max(0, v.hp - (m < 0.8 ? 8 : 1.2) / sturdy(v));
  }
}
