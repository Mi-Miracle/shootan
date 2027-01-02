import { ARMORY_PRICE } from './armory.js';
import { DIVEPRICE } from './divegear.js';
import { giveFob, myAlarms, stripAlarm } from './carlock.js';
import { APC, HIRE, TRADE, TUNE, WAR } from './config.js';
import { dayRng, forbids, havenAt, havensOf } from './haven.js';
import { freshHealth } from './health.js';
import { deed } from './journal.js';
import { ITEMS } from './items.js';
import { mend } from './damage.js';
import { clamp } from './rng.js';
import { KEEPSAKES } from './sundries.js';
import { VEHICLES, cooled } from './vehicles.js';
import { levelOf } from './fluids.js';
import { FACTIONS } from './factions.js';
import { rankIn, rankOf, wareRank } from './union.js';
import { gainWord, tunable, tuneTrouble } from './tune.js';
import { folkBy, talkable } from './people.js';
import { hireList, hireOut, rumour } from './war.js';
import { countItem, inside, takeItem } from './inventory.js';

/*
 * Торгівля: ціни в купонах, товар на прилавках, обмін і послуги.
 * Ціна речі (value) однакова для всіх, торговець лише множить її: дає менше (sell), просить більше (buy). Що більше наторгуєш (p.trust), то кращі умови.
 * Прилавок (world.trade: торговець → { day, cash, stock, back }) щодня новий і залежить від зерна й дня; back: що здали гравці, його можна викупити до завтра.
 */
const KEEP = Object.fromEntries(KEEPSAKES.map((k) => [k, 90]));
/** Ціни, які не вгадати з властивостей речі. */
export const PRICE = {
  coupon: 1, ...KEEP, ...ARMORY_PRICE, ...DIVEPRICE, silvercoin: 220, medal: 260, pocketwatch: 240, ring: 300, porcelain: 130, badge: 60, stamps: 80,
  bandage: 30, plaster: 8, sponge: 45, splint: 50, tourniquet: 70, suture: 170, medkit: 420, spirit: 60, iodine: 60, pills: 70, painkillers: 25, charcoal: 20, vitamins: 20, salts: 25, morphine: 260, adrenaline: 280, bloodkit: 90, bloodbag: 240, saline: 120, bloodtest: 60, chlorine: 12, ivset: 60, ointment: 70, syrup: 60, heatpack: 35, ammonia: 30, glucose: 15, thermometer: 60,
  dosstrip: 40, bloodmeter: 900, iodide: 45, sorbent: 70, flush: 90, marrow: 480, settler: 45, wardpen: 420, soap: 35, decon: 220, iodar: 80, wolfbrew: 150, shadebrew: 220, springbrew: 200, calmbrew: 200, stonebrew: 220,
  water: 25, canteen: 90, waterskin: 60, thermos: 110, mre: 170, ration: 130, salt: 6, sugar: 8, tealeaf: 3, coffee: 14, mint: 3, chamomile: 3, fireweed: 3, rosehip: 3, flour: 12, buckwheat: 12, deathcap: 1, flyagaric: 1, rotmeat: 1, charred: 1, skewburnt: 1, glowfin: 90, glowfillet: 60, seabass: 70, catfish: 60, pike: 50, carp: 45, energy: 45, tonic: 60,
  map: 40, compass: 50, lighter: 45, firesteel: 60, screwdriver: 45, pliers: 55, handsaw: 80, multitool: 380, stashnote: 120, passmil: 340, passsci: 300, torch: 8, flare: 40, lamp: 70, penlight: 60, torchlight: 160, searchlight: 380, dosimeter: 260, cricket: 340, vane: 1100, helm: 2600, radiometer: 620, spectro: 1500, clicker: 120, alarm: 60, harmonica: 90, digstick: 12, rod: 110, spinrod: 260, fishtrap: 60, snare: 30,
  cells: 25, circuit: 45, spring: 12, rubber: 15, thread: 10, bulb: 15, plastic: 10, motor: 70, lens: 40, paper: 5, lockpick: 70, wheat: 6, compost: 6, jar: 10, haunch: 60, wood: 10, stick: 2, stone: 1, rope: 45, towrope: 120, bottle: 5, tin: 5, hide: 45, tanned: 90, cloth: 12, board: 14, nails: 2, wire: 15, glue: 30, powder: 25, bone: 8, guts: 8, fat: 14, feather: 2, antler: 70, scrap: 14, matches: 2, gutline: 15, fishline: 40, braidline: 120, bonehook: 6, fishhook: 8, spoonlure: 35, bobber: 10, worm: 2, maggot: 2,
  veilgland: 420, springtendon: 360, thirdeye: 460, bilesac: 320, floatbone: 380, lancet: 30, twinfang: 140, glowantler: 260, bearmarrow: 320, quill: 45, rotorgan: 60,
  blackpebble: 7500, binocs: 480, monocle: 300, bookcraft: 260, bookmedic: 260, bookhunt: 220, bookcook: 200, bookauto: 240, booklocks: 320, codelock: 260, landmine: 380, tripmine: 460, beartrap: 160, cantrap: 45, flaretrap: 75, minefinder: 900, caralarm: 680, airbrush: 520, keyfob: 60, bookgarden: 180,
  cleankit: 180, gunoil: 90, gunkit: 380, whetstone: 50, tape: 30, sewkit: 80, armorkit: 260, pot: 90, tinpot: 25, tripod: 60, spit: 50, grill: 80, rack: 60, logseat: 30, canopy: 90,
  engine: 1800, carb: 420, gen: 480, rad: 420, door: 260, hood: 240, trunk: 220, seat: 160, battery: 520, gascyl: 140, gasstove: 320, genset: 1500, minifridge: 760, charger: 380, cable: 90, powerstrip: 110, rotfood: 1, plug: 90, wheel: 340, jerrycan: 260, motoroil: 190, coolant: 160, watercan: 150, toolbox: 420,
  keepnet: 50, worktable: 260, cooktable: 220, medtable: 220, gunbench: 300, sewtable: 260, toolcase: 120, cooler: 160, plasticbox: 110, ammocrate: 240, woodchest: 200, metalchest: 340, drumbox: 220, roofbox: 520,
  phone: 90, remote: 40, calculator: 50, handheld: 120, camera: 150, cassetteplayer: 110, receiver: 110, laptop: 260, wallclock: 70, kettle: 45, iron: 40, hairdryer: 45, fan: 60, drill: 130, desklamp: 40, toycar: 35, rubberboot: 20, sewbox: 70,
  radio: 320, nvg1: 1600, nvg: 3200, nvg3: 6200, headset: 520, earmuffs: 140, carabiner: 25, drinktube: 60, sleevepouch: 90, kevpad: 420, steelplate: 330, ceramic: 1100, softplate: 380, hogplate: 260, chitin: 380, filter: 90, filterdust: 60, filtergas: 160, filtercombo: 320, filterrag: 12, oxycell: 420, spark1: 700, spark2: 1600, spark3: 2500, spark4: 3600, spark5: 5200, leadcase: 260, leadshell: 420, leadtwin: 900, leadtri: 1300, leadfive: 330, leadsix: 420, leadseven: 520, leadeight: 640, leadnine: 780, leadten: 950, leadlining: 480, altyn: 3200, panomask: 700, rebreather: 2600, barrier: 5200, sarcophag: 6800, barrierpants: 2600, sarcopants: 3200, seekerbelt: 900, leadbelt: 2400,
};
/** Ціна цілої нової речі. */
export function price(id) {
  if (PRICE[id] !== undefined) return PRICE[id]; const d = ITEMS[id], cells = d.size[0] * d.size[1];
  switch (d.kind) {
    case 'weapon': return Math.round((d.damage * (d.brittle ? 1 : 3.6) + (d.chop ? 40 : 0)) / 5) * 5;
    case 'mag': return 40 + d.cap * 5;
    case 'wear': return Math.round([60, 190, 620, 1900][d.tier ?? 0] * (0.55 + (d.armor ?? 0) * 3.2 + (d.cargo ? d.cargo[0] * d.cargo[1] / 45 : 0)) / 5) * 5;
    case 'module': return Math.round((60 + (d.armor ?? 0) * 3000 + (d.cargo ? d.cargo[0] * d.cargo[1] * 14 : 0)) / 5) * 5;
    case 'food': case 'drink': return Math.max(2, Math.round((d.food ?? 0) * 0.95 + Math.max(0, d.water ?? 0) * 0.45 + 2));
    case 'find': return id === 'rootheart' ? 14500 : d.heart ? 7800 : d.rare ? 4200 : 1100;
    case 'seed': return 6;
    default: return 20 + cells * 8;
  }
}
/** Скільки лишилося в речі, з якої витрачають потроху: 0..1. */
const rest = (it, d) => { const all = d.gas ? 1 : d.uses ?? d.life ?? d.sparks ?? d.litres; return all && it.left !== undefined ? clamp(it.left / all, 0.05, 1) : 1; };
const state = (it) => (it.cond === undefined ? 1 : 0.25 + 0.75 * clamp(it.cond, 0, 100) / 100);
/** Повна ціна речі разом із модулями, набоями й тим, що всередині. */
export function value(it) {
  const d = ITEMS[it.item]; let v = price(it.item) * (it.studied ? APC.lab.gain : 1) * (d.kind === 'money' ? 1 : state(it) * rest(it, d)) * it.count;
  if (it.ammo && d.ammo) v += price(d.ammo) * it.ammo; for (const a of Object.values(it.att ?? {})) if (a) v += value(a); for (const c of it.cargo ?? []) v += value(c); return v;
}

// ---------- торговці ----------
/** Хто чим торгує. buys: що бере за повну ціну; sure: що є завжди; pool: з чого щодня набирає n речей; cash: скільки купонів має зранку. */
const TRADERS = {
  general: { name: 'Крамниця в підвалі', text: 'Усього потроху, для початку вистачить. Бере все', any: true, buys: ['food', 'drink', 'tool', 'junk', 'keep', 'book', 'light', 'camp', 'cookware', 'optic', 'box', 'material'], cash: 5000, n: 18, fix: ['wear'],
    sure: [['water', 4], ['stew', 4], ['bandage', 6], ['matches', 20], ['cells', 6], ['ammo9', 30], ['ammo12', 10], ['pistol', 1], ['magpm', 1], ['nails', 20], ['rope', 1]],
    pool: ['bread', 'chocolate', 'canfish', 'noodles', 'cookies', 'map', 'compass', 'lighter', 'penlight', 'canteen', 'radio', 'schoolbag', 'backpack', 'raincoat', 'sweater', 'jacket', 'workjacket', 'hiking', 'cargopants', 'leathergloves', 'woolgloves', 'ushanka', 'gasmask', 'tinpot', 'snare', 'screwdriver', 'lockpick', 'tape', 'nails', 'cloth', 'plasticbox', 'fishhook', 'rod', 'sewkit', 'axe', 'shovel', 'jerrycan', 'soap', 'iodine', 'charcoal', 'painkillers', 'dosstrip', 'filter', 'sawnoff', 'ammo25', 'knife', 'cleankit', 'codelock', 'pilotka', 'toolbelt', 'framepack', 'huntvest', 'tactee', 'petalmask', 'carabiner', 'skullmask'] },
  arms: { name: 'Зброяр', text: 'Просте й надійне. Серйозного тут не буває', buys: ['weapon', 'att', 'mag', 'ammo', 'throw', 'care', 'optic', 'armor'], cash: 6000, n: 12, fix: ['weapon'],
    sure: [['ammo9', 60], ['ammo12', 24], ['ammo545', 30], ['magpm', 2], ['cleankit', 1], ['pistol', 1]],
    pool: ['tt', 'tec9', 'sawnoff', 'shotgun', 'win1200', 'step', 'rifle', 'aksu', 'xbow', 'flaregun', 'sigred', 'siggreen', 'ammo25', 'ammo357', 'ammo919', 'ammo39', 'ammo762', 'ammo9ap', 'ammo9he', 'ammo12ap', 'bolt', 'magtt', 'magtec', 'extpm', 'shortak', 'magak', 'magxbow', 'brake', 'grip', 'gunlight', 'bottlesil', 'gunoil', 'whetstone', 'petard', 'chestrig', 'policevest', 'softplate', 'magpouch', 'magpouch2', 'ammobag1', 'ammobag2', 'gunholster', 'knifesheath', 'toolloop', 'knife', 'bat', 'crowbar', 'integral', 'magintegral', 'bipod', 'comp', 'flashhider', 'choke', 'griprub', 'stockfold', 'rgd', 'smokecan', 'smokered', 'smokegreen', 'bandolier', 'tactee', 'mitts', 'earmuffs', 'tacbelt'] },
  medic: { name: 'Медпункт', text: 'Ліки й перев\'язка. Лікує на місці', buys: ['medical', 'herb'], cash: 3000, n: 9, heal: true, sure: [['bandage', 10], ['iodine', 1], ['charcoal', 4], ['painkillers', 6], ['pills', 2], ['splint', 1]],
    pool: ['suture', 'tourniquet', 'saline', 'bloodkit', 'bloodtest', 'spirit', 'ointment', 'sponge', 'plaster', 'syrup', 'vitamins', 'salts', 'glucose', 'heatpack', 'iodide', 'settler', 'chlorine', 'gauze', 'respirator', 'medpouch', 'bookmedic', 'thermometer', 'soap'] },
  mech: { name: 'Механік', text: 'Запчастини, пальне, ремонт авто', buys: ['part', 'home', 'service', 'tool', 'junk', 'metal'], cash: 4000, n: 10, car: true, sure: [['jerrycan', 1], ['motoroil', 1], ['coolant', 1], ['toolbox', 1], ['wheel', 2], ['plug', 2], ['battery', 1], ['gascyl', 2], ['charger', 1], ['genset', 1], ['cable', 3], ['powerstrip', 1], ['airbrush', 1]],
    pool: ['carb', 'gen', 'rad', 'door', 'hood', 'trunk', 'seat', 'wheel', 'wire', 'scrap', 'nails', 'glue', 'rubber', 'spring', 'circuit', 'motor', 'pliers', 'handsaw', 'screwdriver', 'wrench', 'crowbar', 'hammer', 'roofbox', 'drumbox', 'workpants', 'workboots', 'hardhat', 'bookauto', 'cells', 'caralarm', 'codelock', 'gasstove', 'minifridge', 'towrope', 'toolbelt', 'axe', 'sledge'] },
  sci: { name: 'Науковець', text: 'Знахідки, трофеї мутантів, прилади', buys: ['find', 'trophy', 'gadget', 'book', 'medical'], cash: 9000, n: 8, wash: true, sure: [['dosimeter', 1], ['filter', 2], ['iodide', 3], ['dosstrip', 5]],
    pool: ['cricket', 'vane', 'gasmask', 'respirator', 'drinktube', 'filterdust', 'liquidcoat', 'liquidpants', 'sealgloves', 'sealboots', 'sorbent', 'flush', 'tacbelt', 'spark1', 'leadcase', 'leadfive', 'leadsix', 'utilpouch', 'cells', 'lens', 'circuit', 'bookgarden'] },
  bar: { name: 'Шинок', text: 'Гаряча їжа, напої, чутки', buys: ['food', 'drink', 'cookware', 'keep', 'seed'], cash: 2500, n: 10, meal: true, sure: [['water', 6], ['bread', 4], ['stew', 4], ['meat', 2], ['kvass', 2]],
    pool: ['cola', 'compote', 'energy', 'juice', 'mineral', 'sausage', 'lard', 'cheese', 'dumplings', 'pancakes', 'pie', 'pickles', 'jarmeat', 'jarfish', 'friedfillet', 'bakedpotato', 'honey', 'coffee', 'tealeaf', 'sugar', 'salt', 'flour', 'buckwheat', 'chocolate', 'jerky', 'seedcabbage', 'seedcucumber', 'seedpumpkin', 'seedcarrot', 'bookcook', 'harmonica'] },
  loner: { name: 'Обмін', text: 'Що в рюкзаку, те й на обмін', any: true, buys: ['food', 'drink', 'medical', 'ammo'], cash: 320, n: 5, sure: [['ammo12', 4], ['bandage', 1]],
    pool: ['bread', 'stew', 'jerky', 'matches', 'water', 'charcoal', 'painkillers', 'ammo9', 'ammo39', 'ammo545', 'cells', 'map', 'compass', 'rope', 'knife', 'dosstrip', 'filterrag', 'lighter', 'snare', 'iodide', 'hide', 'stashnote'] },
};
Object.assign(TRADERS, {
  quarter: { name: 'Комора', text: 'Кращий товар лише для своїх і за званням', any: true, buys: ['weapon', 'ammo', 'mag', 'medical', 'find', 'food', 'armor'], cash: 6000, n: 5, sure: [], pool: ['bandage', 'water', 'stew', 'bread', 'cells', 'matches', 'painkillers', 'rope', 'cloth', 'cleankit', 'charcoal', 'tape'] },
  echo: { name: 'Речі з учора', text: 'Міняє те, чого вже давно немає', any: true, buys: ['keep', 'find', 'book'], cash: 900, n: 3, sure: [['pocketwatch', 1], ['pilotka', 1]], pool: ['harmonica', 'wallclock', 'camera', 'telnyashka', 'filmsuit', 'kirza', 'frostbead', 'mirrorchip', 'stormseed', 'spark1'] },
});
/** Бази за периметром торгують серйозніше за селище: своє слово, більше грошей і кращий товар. */
export const SPECIAL = {
  orest: { sure: [['passsci', 3]] },
  kovtun: { only: true, text: 'Армійський склад: стволи й магазини. Є те, чого в селищі не побачиш', cash: 16000, n: 22, sure: [['passmil', 3], ['ak', 1], ['magak', 3], ['ammo545', 90], ['ammo545ap', 30], ['grenade', 2], ['cleankit', 2], ['shell23', 40], ['airrocket', 8]], pool: ['ak12', 'akm', 'ak47', 'm4', 'svd', 'pkm', 'vss', 'mp5', 'glock', 'colt', 'saiga', 'fort221', 'sks', 'ammo39', 'ammo556', 'ammo762', 'ammo939', 'ammo12', 'ammo919', 'ammo45', 'ammo762ap', 'ammo556ap', 'bigmag', 'drumak', 'magakm', 'extakm', 'mag556', 'ext556', 'magsvd', 'boxpkm', 'magvss', 'magmp5', 'magsaiga', 'magglock', 'magcolt', 'flashbang', 'rgd', 'smokecan', 'gunkit'] },
  dziuba: { only: true, text: 'Набої ящиками й усе, що чіпляють на ствол', cash: 12000, n: 20, sure: [['ammo545', 120], ['ammo762', 60], ['ammo12', 24], ['ammo9', 60], ['gunoil', 2], ['reddot', 1]], pool: ['scope', 'silencer', 'comp', 'brake', 'flashhider', 'bipod', 'grip', 'gunlight', 'griprub', 'stockfold', 'ammo39', 'ammo556', 'ammo939', 'ammo919', 'ammo45', 'ammo545ap', 'ammo762ap', 'ammo556ap', 'ammo12ap', 'ammo9ap', 'magak', 'magakm', 'mag556', 'magsvd', 'magvss', 'boxpkm', 'bigmag', 'drumak', 'grenade', 'rgd', 'smokecan', 'flashbang', 'sigred', 'siggreen', 'cleankit', 'whetstone'] },
  ilona: { only: true, text: 'Купуємо все, що народжує Зона. Продаємо те, у чому туди йдуть', cash: 22000, n: 16, sure: [['passsci', 3], ['dosimeter', 1], ['cricket', 1], ['filtercombo', 2], ['iodide', 5], ['leadcase', 1], ['marrow', 1]], pool: ['vane', 'helm', 'radiometer', 'spectro', 'hosemask', 'panomask', 'rebreather', 'ecosuit', 'ecopants', 'barrier', 'barrierpants', 'sealgloves', 'sealboots', 'filtergas', 'filterdust', 'sorbent', 'flush', 'wardpen', 'decon', 'spark2', 'spark3', 'spark4', 'leadshell', 'leadtwin', 'leadtri', 'leadseven', 'leadeight', 'leadnine', 'bloodmeter', 'lens', 'circuit', 'oxycell', 'seekerbelt', 'leadlining'] },
  savych: { text: 'Аптека й шпиталь при науковому корпусі', cash: 8000, n: 20, sure: [['medkit', 2], ['suture', 2], ['morphine', 1], ['saline', 2]], pool: ['adrenaline', 'bloodbag', 'marrow', 'flush', 'bloodmeter', 'ivset', 'medpack'] },
  oksana: { text: 'Санчастина. Поранені без черги', cash: 5000, n: 13, sure: [['medkit', 1], ['tourniquet', 3], ['morphine', 1]], pool: ['adrenaline', 'bloodbag', 'suture', 'medpack', 'ivset'] },
  tymish: { only: true, text: 'Наукове майно: захист, прилади, їжа в дорогу', cash: 9000, n: 20, sure: [['water', 6], ['ration', 4], ['mre', 2], ['gasmask', 1], ['filter', 3], ['cells', 8], ['medcoat', 1]], pool: ['respirator', 'panomask', 'petalmask', 'filterdust', 'filtergas', 'filterrag', 'ecosuit', 'ecopants', 'liquidcoat', 'liquidpants', 'sealgloves', 'sealboots', 'rubbergloves', 'gumboots', 'dosimeter', 'radiometer', 'clicker', 'dosstrip', 'lens', 'circuit', 'binocs', 'headlamp', 'penlight', 'lamp', 'thermos', 'canteen', 'waterskin', 'multitool', 'screwdriver', 'expedition', 'winterparka', 'hiking', 'radio', 'compass', 'map', 'chocolate', 'condensed', 'stew', 'canfish', 'coffee', 'energy', 'bookgarden', 'bookmedic', 'soap', 'plasticbox'] },
  sych: { only: true, text: 'Речове майно: броня, форма, розвантаження. Під підпис', cash: 12000, n: 24, sure: [['passmil', 3], ['platevest', 1], ['helmet', 1], ['boots', 1], ['mre', 4], ['magpouch2', 2]], pool: ['carrier', 'kevlar', 'sfera', 'highcut', 'opscore', 'kevjacket', 'gorka', 'gorkapants', 'tacgloves', 'tacbelt', 'steelplate', 'ceramic', 'nvg1', 'armorkit', 'magpouch3', 'ammobag2', 'ammobag3', 'medpouch', 'utilpouch', 'gunholster', 'knifesheath', 'chestrig', 'bandolier', 'tactee', 'earmuffs', 'ration', 'milcoat', 'milpants', 'fieldjacket', 'boots', 'milpack', 'raidpack', 'torchlight', 'searchlight', 'binocs', 'multitool', 'canteen', 'gasmask', 'framepack', 'radio', 'metalchest', 'ammocrate'] },
  rud: { text: 'Автопарк. Усе, що їздить, їздить завдяки мені', cash: 9000, n: 16, sure: [['engine', 1], ['jerrycan', 2], ['wheel', 4], ['battery', 2]], pool: ['airbrush', 'caralarm', 'steelplate', 'metalchest', 'bookauto'] },
  halya: { text: 'Їдальня для своїх і для тих, хто чемний', cash: 4500, n: 16 }, bublyk: { text: 'Польова кухня: каша, компот, добавка' },
};
/** Крамниця цієї людини: загальна для її справи, а на базах ще й своє. only: лише своє, без загального. */
/** Комірник фракції: товар із factions.js, дещо лише за званням (wareRank). */
const depots = new Map();
const depotOf = (f) => depots.get(f.side) ?? depots.set(f.side, { ...TRADERS.quarter, ...FACTIONS[f.side].serve, name: `Комора: ${FACTIONS[f.side].name}`, sure: FACTIONS[f.side].wares.flat().map((id) => [id, (ITEMS[id].stack ?? 1) > 1 ? Math.min(30, ITEMS[id].stack) : ITEMS[id].kind === 'mag' ? 2 : 1]) }).get(f.side);
export const shopOf = (f) => { if (f.kind === 'quarter') return depotOf(f); const T = TRADERS[f.kind], S = SPECIAL[f.id]; return !T || !S ? T : S.only ? { ...T, ...S, pool: S.pool.filter((i) => ITEMS[i]) } : { ...T, ...S, sure: [...(S.sure ?? []), ...T.sure.filter(([i]) => !S.sure?.some(([k]) => k === i))], pool: [...new Set([...(S.pool ?? []).filter((i) => ITEMS[i]), ...(S.n > 15 && f.kind === 'arms' ? [] : T.pool)])] }; };
export { TRADERS };
const HERBS = new Set(['chlorine', 'ivset', 'mint', 'chamomile', 'fireweed', 'rosehip', 'bearmarrow']), METAL = new Set(['scrap', 'wire', 'nails', 'glue', 'rubber', 'spring', 'circuit', 'motor', 'cells', 'rope', 'plastic', 'bulb', 'tape']), TROPHY = new Set(['veilgland', 'springtendon', 'thirdeye', 'bilesac', 'floatbone', 'lancet', 'twinfang', 'glowantler', 'bearmarrow', 'quill', 'rotorgan', 'glowfin', 'glowfillet', 'glowcap', 'filter', 'filterdust', 'filtergas', 'filtercombo', 'leadcase', 'leadfive', 'leadsix', 'leadseven', 'leadeight', 'leadnine', 'leadten']);
/** Чи це його товар. */
export function wantsKind(kind, id) {
  const T = TRADERS[kind], d = ITEMS[id]; if (T.buys.includes(d.kind)) return true;
  return (T.buys.includes('armor') && ['wear', 'module'].includes(d.kind) && (d.armor ?? 0) >= 0.08) || (T.buys.includes('herb') && HERBS.has(id)) || (T.buys.includes('metal') && METAL.has(id)) || (T.buys.includes('trophy') && TROPHY.has(id));
}
/** Що сьогодні беруть дорожче: три речі, які справді трапляються. */
const WANTS = {
  general: ['canteen', 'thermos', 'backpack', 'jacket', 'cloth', 'wood', 'hide', 'meat', 'laptop', 'camera', 'wallclock', 'honey', 'tanned', 'pocketwatch', 'binocs', 'fish', 'cells', 'sewbox'], arms: ['ak', 'mp5', 'shotgun', 'pistol', 'aksu', 'ammo762', 'ammo545', 'reddot', 'scope', 'grenade', 'steelplate', 'helmet', 'gunoil', 'sks', 'tt', 'silencer'],
  medic: ['bandage', 'medkit', 'morphine', 'adrenaline', 'suture', 'spirit', 'saline', 'chamomile', 'rosehip', 'pills', 'iodine', 'bloodbag', 'ointment'], mech: ['battery', 'wheel', 'carb', 'gen', 'rad', 'scrap', 'wire', 'motor', 'circuit', 'drill', 'toolbox', 'fan', 'rubber'],
  sci: ['veilgland', 'springtendon', 'thirdeye', 'bilesac', 'floatbone', 'lancet', 'twinfang', 'glowantler', 'quill', 'rotorgan', 'frostbead', 'stormseed', 'emberheart', 'glowfin', 'mirrorchip', 'greenbile'], loner: ['bandage', 'water', 'stew', 'cells', 'matches', 'ammo12', 'ammo39', 'bread', 'charcoal'], bar: ['meat', 'fish', 'pike', 'carp', 'honey', 'porcini', 'potato', 'cabbage', 'jam', 'wheat', 'apple', 'haunch', 'coffee', 'liver', 'lard', 'pumpkin'],
};
WANTS.quarter = [...WANTS.arms, ...WANTS.medic]; WANTS.echo = ['cells', 'bread', 'honey', 'coffee', 'chocolate', 'camera', 'wallclock'];
export { WANTS };
export const wantsOf = (world, f) => { const r = dayRng(world, f.id, 3), l = [...WANTS[f.kind]], out = []; while (out.length < TRADE.wants) out.push(l.splice(r.int(0, l.length - 1), 1)[0]); return out; };
/** Наскільки гравець свій: 0..1. */
export const trustOf = (p) => clamp((p.trust ?? 0) / TRADE.trust, 0, 1);
const lerp = ([a, b], k) => a + (b - a) * k;
/** Скільки торговець дасть за одну штуку. Щонайменше нуль: сміття він не бере. */
export function payFor(world, f, p, it) {
  const T = TRADERS[f.kind], own = wantsKind(f.kind, it.item); if (it.item === 'coupon' || (!own && !T.any && !wantsOf(world, f).includes(it.item))) return 0;
  const k = lerp(TRADE.sell, trustOf(p)); return value(it) / it.count * (wantsOf(world, f).includes(it.item) ? k * TRADE.want : own ? k : TRADE.odd);
}
export const askFor = (p, it, f = null) => value(it) / it.count * lerp(TRADE.buy, trustOf(p)) * (f?.kind === 'quarter' && rankIn(p, f.side) >= 4 ? WAR.off : 1);
/** Чого бракує, щоб комірник продав цю річ: рядок або null. */
export const lockedWare = (p, f, item) => { if (f.kind !== 'quarter') return null; const k = wareRank(f.side, item); return k > 0 && rankIn(p, f.side) < k ? `Лише зі звання «${FACTIONS[f.side].ranks[k]}»` : null; };
/** Суми округлюємо на користь торговця, тож на копійках не наживешся. */
export const payout = (each, n) => Math.floor(each * n + 1e-6), charge = (each, n) => Math.max(1, Math.ceil(each * n - 1e-6));

const fresh = (world, id, n, r) => { const d = ITEMS[id], it = world.make(id, n, d.cap || d.mag ? { ammo: d.cap ?? d.mag } : {}); if (it.cond !== undefined) it.cond = r.int(d.kind === 'weapon' ? 65 : 75, 100); return it; };
/** Прилавок на сьогодні. Рахується, коли хтось до нього підійшов. */
export function counterOf(world, f) {
  const day = Math.floor(world.time / 24), old = world.trade.get(f.id); if (old?.day === day) return old; const T = shopOf(f), r = dayRng(world, f.id), stock = [], put = (id, n) => { const m = ITEMS[id].stack ?? 1; for (let left = n; left > 0; left -= m) stock.push(fresh(world, id, Math.min(m, left), r)); };
  for (const [id, n] of T.sure) put(id, n); const l = T.pool.filter((id) => !T.sure.some(([i]) => i === id)); for (let i = 0; i < T.n && l.length; i++) { const id = l.splice(r.int(0, l.length - 1), 1)[0], m = ITEMS[id].stack ?? 1; put(id, m > 1 ? Math.max(1, Math.round(m * r.range(0.3, 1))) : 1); }
  for (const [k, q] of world.trade) if (q.day < day) world.trade.delete(k); const s = { day, cash: Math.round(T.cash * r.range(0.85, 1.2)), stock, back: [] }; world.trade.set(f.id, s); return s;
}

// ---------- що можна здати ----------
/** Усе, що гравець може продати з себе й з авто поруч: { it, worn, car }. Повну сумку спершу треба спорожнити. */
export function* goods(world, p) {
  const bag = function* (o, more) { for (const c of o.cargo ?? []) if (c.item !== 'coupon') { yield { it: c, ...more }; yield* bag(c, more); } for (const a of Object.values(o.att ?? {})) if (a?.cargo) yield* bag(a, more); };
  for (const g of Object.values(p.gear)) if (g) { if (g.item !== 'coupon') yield { it: g, worn: ITEMS[g.item].kind === 'wear' }; yield* bag(g, {}); }
  for (const v of world.nearbyCars(p)) yield* bag(v, { car: true });
}
const full = (it) => [...inside(it)].some((q) => q.cargo?.length) || !!it.soup;
export const vendorNear = (world, p, id) => { const f = folkBy(world, id); return f && f.kind !== 'guard' && !(f.man && !talkable(f.man, p)) && p.vehicle === null && Math.hypot(f.x - p.x, f.z - p.z) < TRADE.reach && Math.abs(f.y - p.y) < 2 ? f : null; };
export const grudgeOf = (world, p, f) => { const t = p.grudge?.[f.haven]; return t !== undefined && world.time - t < TRADE.grudge; };

/** Рахує кошик, нічого не міняючи: { sell, buy, give (дістане гравець), take (платить), trouble }. */
export function weigh(world, p, f, a) {
  const S = counterOf(world, f), own = new Map([...goods(world, p)].map((g) => [g.it.uid, g])), all = new Map([...S.stock, ...S.back].map((it) => [it.uid, it])), sell = [], buy = []; let give = 0, take = 0, trouble = null;
  const list = (l) => { const m = new Map(); for (const q of Array.isArray(l) ? l.slice(0, 200) : []) if (Number.isFinite(q?.n) && q.n >= 1) m.set(q.uid, Math.floor(q.n)); return m; };
  for (const [uid, n] of list(a.sell)) { const g = own.get(uid); if (!g) { trouble ??= 'Цієї речі вже немає при собі'; continue; } const k = Math.min(n, g.it.count), each = payFor(world, f, p, g.it); if (full(g.it)) { trouble ??= `${ITEMS[g.it.item].name}: спершу спорожни`; continue; } if (!payout(each, k)) { trouble ??= `${ITEMS[g.it.item].name}: такого не беру`; continue; } sell.push({ ...g, n: k }); give += payout(each, k); }
  for (const [uid, n] of list(a.buy)) { const it = all.get(uid); if (!it) { trouble ??= 'Цього вже немає на прилавку'; continue; } const k = Math.min(n, it.count), lock = S.stock.includes(it) ? lockedWare(p, f, it.item) : null; if (lock) { trouble ??= `${ITEMS[it.item].name}: ${lock.toLowerCase()}`; continue; } buy.push({ it, n: k }); take += charge(askFor(p, it, f), k); }
  const net = give - take; if (!sell.length && !buy.length) trouble ??= 'Кошик порожній'; if (-net > countItem(p, 'coupon')) trouble ??= 'Не вистачає купонів'; if (net > S.cash) trouble ??= 'У торговця стільки купонів немає. Візьми щось навзамін'; return { sell, buy, give, take, net, trouble };
}
const part = (world, it, n) => { if (n >= it.count) return it; it.count -= n; const { uid, count, cx, cy, cr, ...more } = it; return { ...structuredClone(more), uid: world.newId(), count: n }; };
function hand(world, p, it) { delete it.cx; delete it.cy; delete it.cr; if (world.stow(p, it, true, false)) return true; world.dropNear(p, it); return false; }
export function payOut(world, p, n) { let all = true; for (; n > 0; n -= 500) all = hand(world, p, world.make('coupon', Math.min(500, n))) && all; return all; }

/** Дія trade: { with, sell: [{uid, n}], buy: [{uid, n}] }. */
export function trade(world, p, a) {
  const f = vendorNear(world, p, a.with), no = (t) => { world.say(p, t); world.emit({ type: 'traded', player: p.id, with: a.with, ok: false, text: t }); }; if (!f) return no('Підійди до торговця ближче');
  if (grudgeOf(world, p, f)) return no('З тобою зараз не торгують'); if (a.service) return serve(world, p, f, a, no); const q = weigh(world, p, f, a), S = counterOf(world, f); if (q.trouble) return no(q.trouble);
  for (const g of q.sell) { let it = g.it; if (g.n < it.count) it = part(world, it, g.n); else world.detach(p, world.locate(p, it.uid)); delete it.cx; delete it.cy; delete it.cr; it.lit = it.on = false; mergeBack(S.back, it); } while (S.back.length > TRADE.back) S.back.shift();
  if (q.net < 0) takeItem(p, 'coupon', -q.net); S.cash -= q.net; let fits = true; for (const { it, n } of q.buy) { const l = S.stock.includes(it) ? S.stock : S.back; if (n >= it.count) l.splice(l.indexOf(it), 1); fits = hand(world, p, part(world, it, n)) && fits; } if (q.net > 0) fits = payOut(world, p, q.net) && fits;
  p.trust = (p.trust ?? 0) + q.give + q.take; deed(world, p, 'trade', q.give + q.take); world.tidy(p); world.emit({ type: 'traded', player: p.id, with: f.id, ok: true, net: q.net, text: fits ? 'Домовились' : 'Домовились. Не все влізло, решта на землі' }); if (!fits) world.say(p, 'Не все влізло в сумки, решта на землі');
}
function mergeBack(l, it) { const m = ITEMS[it.item].stack ?? 1; if (m > 1 && it.left === undefined) for (const o of l) if (o.item === it.item && o.left === undefined && o.count < m && it.count > 0) { const k = Math.min(it.count, m - o.count); o.count += k; it.count -= k; } if (it.count > 0) l.push(it); }

// ---------- послуги ----------
/** Чого бракує речі до цілої, у купонах. */
export const fixCost = (it) => (it?.cond === undefined || it.cond > 99 ? 0 : Math.ceil(price(it.item) * 0.75 * (100 - it.cond) / 100 * TRADE.fix));
/** Послуги цього торговця: [{ id, name, note, cost, uid?, off? }]. */
export function services(world, p, f) {
  const T = shopOf(f), out = [];
  if (T.heal) { const n = Object.keys(p.ills ?? {}).length, c = Math.ceil((100 - p.hp) * 1.6 + (100 - p.blood) * 1.4 + p.bleeding * 30 + n * 90 + (p.broken ? 120 : 0) + (p.arm ? 120 : 0) + (p.knit ? 40 : 0)); out.push({ id: 'heal', name: 'Вилікувати', note: 'Рани, кров, перелом, хвороби', cost: c ? c + TRADE.heal : 0, off: c ? null : 'Ти здоровий' }); }
  if (T.wash) { const d = p.dust ?? 0, r = (p.rad ?? 0) + (p.inner ?? 0); out.push({ id: 'wash', name: 'Змити пил', note: 'Радіоактивний пил зі шкіри й одягу', cost: Math.ceil(TRADE.wash + d), off: d > 1 ? null : 'Пилу немає' }, { id: 'purge', name: 'Вивести радіацію', note: 'Крапельниця: доза й те, що всередині', cost: Math.ceil(80 + r * TRADE.purge), off: r > 1 ? null : 'Нема чого виводити' }); }
  if (T.meal) out.push({ id: 'meal', name: 'Гарячий обід', note: 'Борщ, хліб і чай: ситий і зігрітий', cost: TRADE.meal, off: p.food > 95 && p.water > 95 ? 'Ти ситий' : null });
  if (T.car) { const v = world.nearbyFixable(p); if (!v) out.push({ id: 'car', name: 'Полагодити авто', note: 'Постав машину поруч із механіком', cost: 0, off: 'Авто поруч немає' }); else { const N = VEHICLES[v.type].name, need = Math.ceil((100 - v.hp) * TRADE.car + (v.wear?.dents?.length ?? 0) * 6 + (v.wear?.holes?.length ?? 0) * 10), gas = Math.floor(VEHICLES[v.type].tank - v.fuel); out.push({ id: 'car', name: 'Полагодити авто', note: `${N}: кузов і двигун. Відсутні деталі купуй окремо`, cost: need, off: need > 0 ? null : 'Авто ціле' }, { id: 'fuel', name: VEHICLES[v.type].electric ? 'Зарядити батарею' : 'Залити бак', note: `${N}: ще ${Math.max(0, gas)} ${VEHICLES[v.type].electric ? 'кВт·год' : 'л'}`, cost: gas * TRADE.fuel, off: gas > 0 ? null : 'Повний' }, { id: 'fluids', name: 'Долити воду й мастило', note: `${N}: радіатор і двигун під кришку`, cost: Math.ceil((1 - levelOf(v, 'oil')) * 170 + (cooled(v.type) ? (1 - levelOf(v, 'water')) * 90 : 0)), off: levelOf(v, 'oil') < 0.97 || (cooled(v.type) && levelOf(v, 'water') < 0.97) ? null : 'Усе повне' }); } }
  if (T.car) for (const v of myAlarms(world, p)) { const N = VEHICLES[v.type].name; out.push({ id: 'fob', uid: v.uid, name: 'Новий брелок', note: `${N}: старі брелоки теж працюють`, cost: TRADE.fob, off: null }); if (world.nearbyFixable(p) === v) out.push({ id: 'unalarm', uid: v.uid, name: 'Зняти сигналізацію', note: `${N}: набір із замком повернеться тобі`, cost: TRADE.fob, off: null }); }
  if (T.car) for (const { it } of goods(world, p)) if (ITEMS[it.item].gas && (it.left ?? 1) < 0.95) out.push({ id: 'gas', uid: it.uid, item: it.item, name: 'Заправити газовий балон', note: `Лишилося ${Math.round(it.left * 100)}%`, cost: Math.ceil(TRADE.gas * (1 - it.left)), off: null });
  if (T.fix) for (const { it } of goods(world, p)) if (T.fix.includes(ITEMS[it.item].kind) && fixCost(it) > 0) out.push({ id: 'fix', uid: it.uid, item: it.item, name: `Полагодити: ${ITEMS[it.item].name}`, note: `Стан ${Math.round(it.cond)}%`, cost: fixCost(it) });
  if (T.tune) { const find = cheapFind(world, p); for (const { it } of goods(world, p)) if (tunable(it.item)) { const n = it.up ?? 0; if (n < TUNE.max) out.push({ id: 'tune', uid: it.uid, item: it.item, name: `Поліпшити: ${ITEMS[it.item].name}`, note: `Рівень ${n + 1} з ${TUNE.max}: ${gainWord(it.item, n + 1)}${n + 1 >= TUNE.find && find ? `. Піде знахідка: ${ITEMS[find].name}` : ''}`, cost: TUNE.cost[n], off: tuneTrouble(p, it, find) }); } }
  if (T.hire && p.union?.side === 'merid') { const wait = (p.hiredAt ?? -1e9) + HIRE.rest - world.time, off = rankOf(p) < HIRE.rank ? `Потрібне вище звання (${HIRE.rank + 1} з 5)` : wait > 0 ? `Наступний загін за ${Math.ceil(wait)} год` : null, l = hireList(world); for (const q of l) out.push({ id: 'hire', uid: q.uid, name: `Найняти загін. ${q.name}`, note: q.note, cost: q.cost, off }); if (!l.length) out.push({ id: 'hire', name: 'Найняти загін', note: '', cost: 0, off: 'Зараз нема куди: чекай заграви або Розлому' }); }
  return out;
}
/** Найдешевша знахідка гравця: піде на осердя поліпшення. */
const cheapFind = (world, p) => [...new Set([...goods(world, p)].map((g) => g.it.item))].filter((id) => ITEMS[id].kind === 'find' && countItem(p, id) > 0).sort((a, b) => (PRICE[a] ?? 0) - (PRICE[b] ?? 0))[0] ?? null;
function serve(world, p, f, a, no) {
  const s = services(world, p, f).find((q) => q.id === a.service && (q.uid ?? null) === (a.uid ?? null)); if (!s) return no('Такого тут не роблять'); if (s.off) return no(s.off); if (countItem(p, 'coupon') < s.cost) return no('Не вистачає купонів');
  const made = s.id === 'tune' && [...goods(world, p)].find((q) => q.it.uid === s.uid)?.it, core = made && (made.up ?? 0) + 1 >= TUNE.find ? cheapFind(world, p) : null;
  takeItem(p, 'coupon', s.cost); counterOf(world, f).cash += s.cost; world.tidy(p);
  if (s.id === 'heal') { const { bloodType, bloodKnown, meds, germs } = p; Object.assign(p, freshHealth(world.rng), { bloodType, bloodKnown, meds, germs, hp: 100, blood: 100, broken: false, arm: false, knit: null }); }
  else if (s.id === 'wash') p.dust = 0; else if (s.id === 'purge') { p.rad = 0; p.inner = 0; } else if (s.id === 'meal') { p.food = Math.min(100, p.food + 70); p.water = Math.min(100, p.water + 60); p.warmth = Math.max(p.warmth, 80); }
  else if (s.id === 'car') { const v = world.nearbyFixable(p); v.hp = 100; mend(v); } else if (s.id === 'fuel') { const v = world.nearbyFixable(p); v.fuel = VEHICLES[v.type].tank; } else if (s.id === 'fluids') { const v = world.nearbyFixable(p); v.water = v.oil = 1; if (v.boiled) { v.boiled = false; v.heat = 0.8; } } else if (s.id === 'fix') { const g = [...goods(world, p)].find((q) => q.it.uid === s.uid); g.it.cond = 100; g.it.jam = false; }
  if (s.id === 'fob' || s.id === 'unalarm') { const v = world.vehicles.find((q) => q.uid === s.uid); if (s.id === 'fob') giveFob(world, p, v); else stripAlarm(world, p, v); }
  if (made) { if (core) takeItem(p, core, 1); made.up = (made.up ?? 0) + 1; } if (s.id === 'hire') hireOut(world, p, hireList(world).find((q) => q.uid === s.uid));
  if (s.id === 'gas') [...goods(world, p)].find((q) => q.it.uid === s.uid).it.left = 1;
  p.trust = (p.trust ?? 0) + s.cost; deed(world, p, 'trade', s.cost); world.emit({ type: 'use', player: p.id, kind: s.id === 'meal' ? 'food' : s.id === 'heal' || s.id === 'purge' ? 'medical' : 'service' }); world.emit({ type: 'traded', player: p.id, with: f.id, ok: true, net: -s.cost, text: 'Готово' });
}

// ---------- розмови ----------
const LINES = {
  novice: ['Павук сидить у підвалі, під насипом. Гукни його, як щось треба', 'Мій перший тиждень тут. А здається, що рік', 'Не лізь у мерехтіння. Дочекайся, доки вщухне, тоді йди', 'Дід Гнат каже, що за залізницею знову вештається Вороння', 'Сідай до вогню, ноги відпочинуть', 'Хочеш грошей, то питай роботу: у кожного тут щось болить', 'Заграву перечікуй під дахом, а краще в підвалі'],
  tysha: ['Ніна каже, житиму', 'Тихіше... Голова гуде'], sonya: ['Дай доспати. Я з нічної варти'],
  order: ['Тримайся дороги й не роби дурниць', 'Периметр тримаємо ми. За окрему плату ще й відчиняємо', 'Лісові тобі не друзі, запам\'ятай. Присягу вони зламали', 'Полковник Кремінь у Військових коморах. Шукаєш діла, то до нього'],
  free: ['Я теж колись стояв на периметрі. Вистачило', 'Стороною проходив? То сідай, не бійся', 'Отаман Вихор біля Лісництва роботу дає всім', 'Звідки зброя, не питай. Стріляє, і добре'],
  liq: ['Кожен Розлом це рана. Рани зашивають', 'Серце не товар. Серце треба знищити', 'Наша частина в Чорнобилі. Старі ворота, червоний прапор', 'Ріфтери торгують тим, що нас усіх уб\'є'],
  stone: ['Він один. Ми всі його уламки', 'Чуєш гул під ногами? Він кличе', 'Не тримай Серце довго. Воно не любить чужих рук'],
  inst: ['Ми ведемо реєстр Розломів. Якщо вижили всередині, зайдіть, запишемо', 'Не стійте між приладом і Розломом', 'Професор Остапчук у Чорнобилі-2 купує все, що світиться', 'Дані чесні. Це люди підганяють висновки'],
  merid: ['Гуманітарна місія. Усмішка входить у комплект', 'Маєте Серце? Маємо рахунок', 'Координаторка Вальд не любить питань. І я не люблю', 'Інститут заздрить нашому бюджету'],
  tuty: ['Ми тут ще до стіни жили. І після неї житимемо', 'Болотом не йди, обійди через луг', 'Заходь у Черевач, Баба Явдоха нагодує', 'Від Тріщин добре допомагає піти геть'],
  bandit: ['Лісові сказали, що ти нормальний. Побачимо', 'Навіщо лізти в Розлом, як можна зачекати біля нього', 'Руки тримай, щоб я бачив'],
  echo: ['Годинник іде назад. Це нормально', 'Я бачив, як ти звідси підеш', 'Тут була вулиця. Ось вона, глянь. Ні, вже немає', 'Твій голос я чув учора. У приймачі'],
  guard: ['Зброю в кобуру, і проблем не буде', 'Зомбі сюди не пускаємо. Вороння теж', 'Крамниця в підвалі, сходи з боку дороги', 'Заганяєш до нас мерців, то прибираємо ми', 'Ніч перечекай тут, надворі неспокійно'],
  post: ['Документи показувати не треба, просто не роби дурниць', 'За стіною Зона. Сюди мерці не доходять', 'Машину постав так, щоб не заважала', 'Стіна шістнадцять метрів. Лізти марно, вже пробували', 'Ворота на КПП одні, обходу немає'],
  soldier: ['Тут порядок. Тримай зброю за спиною', 'Зброя в штабі «Дитяток-4», у старшини Ковтуна. Броня й форма в Сича', 'Без перепустки на КПП не сунься, стріляють без розмов', 'Перепустку випише Ковтун або Сич, не безкоштовно', 'Машину лагодить Рудь, його ангар на півдні бази', 'Відслужу й поїду на море', 'Вночі за стіною таке виє, що й чай не лізе', 'На стрільбище без інструктора не ходи', 'Майор сьогодні добрий. Це насторожує'],
  scientist: ['Не чіпайте колби, прошу вас', 'Перепустку в Зону дає Професорка Ілона. На КПП без неї стріляють', 'Професорка Ілона купує знахідки. І трофеї мутантів теж', 'Три дні без сну, зате графік красивий', 'Під куполом тепло, як у тропіках. І фонить менше, ніж на кухні', 'Зсуви рухаються після кожної заграви. Ми досі не знаємо чому', 'У Галі сьогодні сирники, раджу поспішити', 'Дозиметр мовчить, і це найкраща музика'],
  koval: ['Я майор Коваль. Тут мої правила: не стріляти, не красти, не скиглити', 'Стіну тримаємо ми. Що за нею, те вже твоя справа'], hai: ['Тридцять років вивчаю Зону, і вона досі вивчає мене', 'Артефакти без контейнера не носіть. Я серйозно'], son1: ['Тихо... я з наряду'], son2: ['Ще п\'ять хвилин'], stepan: ['Я не сплю, я аналізую'] };
export const chat = (world, p, f) => { const heard = world.rng.chance(0.45) && rumour(world, p); world.say(p, `${f.name}: ${heard || world.rng.pick(LINES[f.id] ?? LINES[f.side] ?? LINES[f.kind === 'guard' && f.haven !== 'novice' ? 'post' : f.kind] ?? LINES.guard)}`); };
/** Оголошення торгової хвилі: куди йти й що сьогодні беруть дорожче. */
export function advert(world, p) {
  const H = havensOf(world.map).filter((h) => h.folk.some((q) => TRADERS[q.kind])).map((h) => [h, Math.hypot(h.x - p.x, h.z - p.z)]).sort((a, b) => a[1] - b[1]); if (!H.length) return null; const [h, d] = H[0], f = world.rng.pick(h.folk.filter((q) => TRADERS[q.kind]));
  return { h, d, text: `${f.name}, ${TRADERS[f.kind].name.toLowerCase()}, сьогодні дорого бере: ${wantsOf(world, f).map((i) => ITEMS[i].name.toLowerCase()).join(', ')}` };
}
