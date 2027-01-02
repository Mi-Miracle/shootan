import { POCKET, at, coreAt, inPocket, midOf } from './breachdata.js';
import { EPOCHS } from './rootdata.js';
import { openBreach, pass as enter } from './breach.js';
import { mendAll } from './refurbish.js';
import { settleDoors } from './doors.js';
import { isPane } from './windows.js';
import { tunnelMouths } from './tunnels.js';
import { RIDES, makeRide } from './rides.js';
import { bringTrain } from './railway.js';
import { sideOf } from './radio.js';
import { breakLimb } from './wounds.js';
import { SKILLS, level, needFor } from './skills.js';
import { paneKey, buildFort, fortify } from './base.js';
import { KINDS as HAPPENINGS, happen } from './happenings.js';
import { CARRIER, GUNSHIP, LABS, PEOPLE, ROCKETS, TRADE, TUNE, WAR } from './config.js';
import { goods } from './trade.js';
import { tunable } from './tune.js';
import { codeOf } from './labdata.js';
import { havensOf } from './haven.js';
import { SPECIES, makeAnimal } from './animals.js';
import { clamp } from './rng.js';
import { allItems } from './inventory.js';
import { setWeather, strike } from './weather.js';
import { SEASONS, airAt, turnTo } from './season.js';
import { ITEMS, fitsAtt, partFor } from './items.js';
import { fallIll, freshHealth, tipple } from './health.js';
import { freshWear } from './damage.js';
import { spotsNear, stainAt } from './radiation.js';
import { VEHICLES, carDistance, makeCar, slotsOf } from './vehicles.js';
import { spareClash } from './racks.js';
import { RIFTS, nestsNear, startStorm } from './rift.js';
import { KINDS, rollZombie } from './zombies.js';
import { FACTIONS, FOES, repOf } from './factions.js';
import { SIDES, baseOf, muster, SQUADS } from './people.js';
import { dispatch, hireOut } from './war.js';
import { openPoints } from './points.js';
import { RANKS, rankOf } from './union.js';
import { goalText, ready } from './tasks.js';

/*
 * Чит-меню для тестів. Працює, лише коли world.cheats === true: це вмикає LocalConnection.
 * На онлайн-сервері прапорець лишається вимкненим, і дія cheat нічого не робить.
 */
export const FLAGS = {
  god: ['Безсмертя', 'Нічого не забирає здоров\'я'], calm: ['Без голоду, втоми й холоду', 'Кров, вода, їжа й сили завжди повні'], ghost: ['Невидимість', 'Зомбі й звірі тебе не помічають'],
  ammo: ['Нескінченні набої', 'Зброя не порожніє, не клинить і не зношується'], fast: ['Швидкий біг', 'Утричі швидше'], fly: ['Політ крізь стіни', 'Пробіл вгору, C вниз, Shift швидше'],
};
/** Готові набори: що вдягнути й що покласти. `cat`: підвкладка в чит-меню (`kit` у TABS з cheatlist.js). */
export const KITS = {
  combat: { cat: 'fight', name: 'Штурмовик', wear: ['opscore', 'warmask', 'armorshirt', 'armorjacket', 'armorgloves', 'armorpants', 'assaultboots', 'carrier', 'raidpack', 'tacbelt'], mods: ['nvg', 'helmlamp2', 'visor', 'headset', 'helmetcover', 'kevpad', 'kevpad', 'sleevepouch', 'carabiner', 'ceramic', 'ceramic', 'magpouch3', 'magpouch2', 'ammobag3', 'medpouch', 'cargobag', 'cargobag', 'sidebag', 'utilpouch', 'gunholster', 'knifesheath', 'kneepads', 'elbowpads', 'radio'], items: [['ak'], ['reddot'], ['silencer'], ['magak'], ['magak'], ['magak'], ['ammo545', 60], ['bandage', 4], ['medkit']] },
  pistols: { cat: 'fight', name: 'Зброя: пістолети', wear: ['raidpack'], items: [['hawk'], ['deagle'], ['tt'], ['aps'], ['glock'], ['glock20'], ['colt'], ['fiveseven'], ['tec9'], ['flaregun'], ['sigred', 3], ['siggreen', 3], ['sigwhite', 3], ['ammo357', 30], ['ammo50ae', 20], ['ammo25', 40], ['ammo9', 40], ['ammo919', 50], ['ammo10', 40], ['ammo45', 40], ['ammo57', 50]] },
  smgs: { cat: 'fight', name: 'Зброя: пістолети-кулемети', wear: ['raidpack'], items: [['integral'], ['mp5'], ['p90'], ['vector'], ['mp40'], ['thompson'], ['mac10'], ['extmp5'], ['drummp5'], ['drumthompson'], ['ammo919', 50], ['ammo57', 50], ['ammo45', 40]] },
  shotguns: { cat: 'fight', name: 'Зброя: дробовики', wear: ['raidpack'], items: [['shotgun'], ['sawnoff'], ['win1200'], ['mossberg'], ['m1014'], ['pump'], ['spas'], ['striker'], ['saiga'], ['aa12'], ['drumsaiga'], ['drumaa12'], ['choke'], ['tubelong'], ['ammo12', 40], ['ammo12ap', 20], ['ammo12he', 20]] },
  rifles: { cat: 'fight', name: 'Зброя: автомати', wear: ['raidpack'], items: [['aksu'], ['ak47'], ['ak12'], ['akm'], ['vss'], ['m4'], ['scar'], ['g36'], ['hk416'], ['fort221'], ['aug'], ['mk18'], ['ammo545', 60], ['ammo39', 60], ['ammo556', 60], ['ammo939', 40], ['ammo308', 40]] },
  mgs: { cat: 'fight', name: 'Зброя: кулемети', wear: ['raidpack'], items: [['pkm'], ['m240'], ['browning'], ['dp28'], ['mg4'], ['bren'], ['bipod'], ['ammo762', 30], ['ammo308', 40], ['ammo556', 60]] },
  snipers: { cat: 'fight', name: 'Зброя: гвинтівки', wear: ['raidpack'], items: [['rifle'], ['sks'], ['step'], ['svd'], ['alligator'], ['m416'], ['berkut'], ['tur'], ['lynx'], ['m700'], ['m14'], ['longscope'], ['nightscope'], ['thermoscope'], ['ammo762', 30], ['ammo308', 40], ['ammo145', 5], ['ammo127', 10], ['ammo39', 40]] },
  heavy: { cat: 'fight', name: 'Зброя: гранатомети й арбалет', wear: ['raidpack'], items: [['zhban'], ['rpg'], ['xbow'], ['ubgl'], ['ubshot'], ['m4'], ['gren40', 4], ['gren40smoke', 4], ['gren40fire', 4], ['rocket'], ['rocket'], ['rocket'], ['bolt', 12], ['ammo12', 20]] },
  gunmods: { cat: 'fight', name: 'Зброя: модулі', wear: ['raidpack'], items: [['silencer'], ['tacsil'], ['flashhider'], ['comp'], ['brake'], ['choke'], ['reddot'], ['holo'], ['scope'], ['lpvo'], ['longscope'], ['nightscope'], ['thermoscope'], ['grip'], ['anglegrip'], ['bipod'], ['ubgl'], ['ubshot'], ['gunlight'], ['gunlight2'], ['laser'], ['stock'], ['stockfold'], ['stocksniper'], ['gripergo'], ['griprub'], ['tubeext'], ['tubelong']] },
  rounds: { cat: 'fight', name: 'Зброя: бронебійні й розривні набої', wear: ['raidpack'], items: [['ak'], ['magak'], ['ammo545', 60], ['ammo545ap', 30], ['ammo545he', 30], ['pistol'], ['ammo9ap', 25], ['ammo9he', 25], ['svd'], ['ammo762ap', 15], ['ammo762he', 15]] },
  ox: { cat: 'suit', name: 'Екзокостюм «Віл»', wear: ['bastion', 'irongrin', 'exosuit', 'mur', 'exogloves', 'exolegs', 'mercboots', 'framepack', 'tacbelt'], mods: ['nvg3', 'helmlamp2', 'visor', 'headset', 'ceramic', 'ceramic', 'magpouch3', 'magpouch3', 'ammobag3', 'cargobag', 'cargobag', 'knifesheath', 'kneepads', 'elbowpads'], items: [] },
  merc: { cat: 'suit', name: 'Найманець', wear: ['pilotka', 'skullmask', 'mercjacket', 'gunnerrig', 'mitts', 'mercpants', 'mercboots', 'framepack', 'toolbelt'], items: [] },
  scrap: { cat: 'suit', name: 'Саморобна броня', wear: ['scraphelm', 'hidearmor', 'scrapvest', 'hidepants', 'furboots', 'sack'], items: [['wolfhat'], ['tyrevest'], ['furcoat'], ['scrapplate'], ['tyrepads']] },
  dive: { cat: 'suit', name: 'Пірнання', wear: ['divemask', 'wetsuit', 'wetpants', 'flippers', 'scuba'], mods: ['airtank'], items: [['airtank'], ['penlight']] },
  tow: { cat: 'car', name: 'Буксирування', items: [['towrope', 2], ['toolbox'], ['wheel', 2], ['scrap', 8], ['board', 8], ['nails', 20]] },
  base: { cat: 'home', name: 'Власний дім', items: [['toolbox'], ['hammer'], ['board', 40], ['nails', 60], ['scrap', 16], ['wire', 8], ['bulb', 4], ['cable'], ['cable'], ['cable'], ['powerstrip'], ['gen'], ['plug'], ['jerrycan', 2]] },
  guard: { cat: 'home', name: 'Замки й сигналізація', items: [['screwdriver'], ['codelock', 1], ['codelock', 1], ['codelock', 1], ['caralarm', 1], ['circuit', 6], ['wire', 6], ['cells', 8], ['scrap', 8]] },
  paint: { cat: 'car', name: 'Аерографія', items: [['airbrush'], ['airbrush'], ['toolbox']] },
  apc: { cat: 'car', name: 'Бронетранспортери', items: [['shell23', 20], ['shell23', 20], ['shell23', 20], ['smokecan', 3], ['smokered', 3], ['toolbox'], ['jerrycan'], ['leadcase'], ['bandage', 4], ['woodchest']] },
  gunship: { cat: 'car', name: 'Бойовий гелікоптер', items: [...Array(5).fill(['airrocket', 4]), ['ammo762', 60], ['ammo762', 60], ['toolbox'], ['jerrycan']] },
  camper: { cat: 'car', name: 'Будинок на колесах', items: [['pot'], ['canteen'], ['woodchest'], ['ak'], ['rawmeat', 3], ['potato', 4], ['bandage', 4], ['scrap', 6], ['board', 6], ['nails', 30], ['jerrycan']] },
  medic: { cat: 'live', name: 'Медик', items: [['medkit'], ['bandage', 5], ['tourniquet'], ['suture'], ['pills', 4], ['painkillers', 4], ['charcoal', 3], ['bloodbag'], ['ivset'], ['bloodtest']] },
  camp: { cat: 'live', name: 'Табір', items: [['axe'], ['knife'], ['pot'], ['canteen'], ['matches', 10], ['wood', 6], ['stone', 18], ['tripod'], ['spit'], ['grill'], ['rack'], ['logseat'], ['canopy'], ['hide', 2], ['rope', 2], ['rawmeat', 3]] },
  craft: { cat: 'misc', name: 'Майстер', items: [['toolbox'], ['hammer'], ['sewkit'], ['knife'], ['axe'], ['scrap', 8], ['wire', 6], ['nails', 40], ['cloth', 20], ['tanned', 8], ['rope', 4], ['board', 4], ['powder', 8], ['glue', 3], ['tin', 4], ['fat', 4], ['stick', 5]] },
  relics: { cat: 'zone', name: 'Знахідки: активатори й контейнери', wear: ['leadbelt'], mods: ['spark5', 'leadtri', 'leadtwin'], items: [['spark1'], ['spark2'], ['spark3'], ['spark4'], ['leadshell'], ['leadcase'], ['leadfive'], ['leadsix'], ['leadseven'], ['leadeight'], ['leadnine'], ['leadten'], ['frostbead'], ['stormseed'], ['airstone'], ['mirrorchip'], ['worldweight'], ['suncore']] },
  rift: { cat: 'zone', name: 'Зсуви й промені', wear: ['leadbelt'], mods: ['spark4', 'leadtwin', 'leadtwin'], items: [['helm'], ['vane'], ['cricket'], ['emberheart'], ['worldweight'], ['suncore'], ['dosimeter'], ['leadcase'], ['iodar', 4], ['stone', 6], ['gasmask'], ['filter']] },
  rad: { cat: 'zone', name: 'Радіація: прилади й ліки', items: [['spectro'], ['radiometer'], ['dosimeter'], ['clicker'], ['bloodmeter'], ['lancet', 10], ['dosstrip', 5], ['iodar', 4], ['iodide', 4], ['sorbent', 4], ['flush'], ['ivset'], ['marrow', 2], ['settler', 4], ['wardpen', 2], ['decon'], ['soap']] },
  masks: { cat: 'suit', name: 'Протигази й фільтри', items: [['gauze'], ['petalmask'], ['respirator'], ['gasmask'], ['hosemask'], ['panomask'], ['rebreather'], ['oxycell'], ['filter'], ['filterdust'], ['filtergas'], ['filtercombo'], ['filterrag'], ['drinktube']] },
  liquid: { cat: 'suit', name: 'Ліквідатор', wear: ['chemhood', 'gasmask', 'liquidcoat', 'sealgloves', 'liquidpants', 'gumboots', 'leadapron'], mods: ['filterdust'], items: [['dosimeter']] },
  eco: { cat: 'suit', name: 'Костюм «Еколог»', wear: ['chemhood', 'panomask', 'ecosuit', 'sealgloves', 'ecopants', 'sealboots'], mods: ['filtercombo', 'filterdust', 'leadlining'], items: [['radiometer']] },
  barrier: { cat: 'suit', name: 'Костюм «Бар\'єр»', wear: ['chemhood', 'panomask', 'barrier', 'sealgloves', 'barrierpants', 'sealboots'], mods: ['filtercombo', 'filtercombo', 'leadlining'], items: [['spectro']] },
  sarco: { cat: 'suit', name: 'Костюм «Саркофаг»', wear: ['chemhood', 'rebreather', 'sarcophag', 'sealgloves', 'sarcopants', 'sealboots', 'leadapron'], mods: ['oxycell', 'filtercombo', 'leadlining'], items: [['spectro']] },
  pouches: { cat: 'suit', name: 'Підсумки, сумки, кобура', wear: ['ubacs', 'milcoat', 'cargopants', 'tacbelt', 'chestrig', 'milpack'], mods: ['gunholster', 'knifesheath', 'magpouch', 'magpouch2', 'magpouch3', 'ammobag3', 'ammobag1', 'cargobag', 'sidebag', 'utilpouch', 'sidebag'], items: [['pistol'], ['knife'], ['magpm'], ['magak'], ['magak'], ['ammo545', 60], ['ammo9', 40], ['toolloop'], ['axe']] },
  civil: { cat: 'suit', name: 'Цивільний', wear: ['cap', 'petalmask', 'shirt', 'sweater', 'huntvest', 'leathergloves', 'jeans', 'sneakers', 'schoolbag'], items: [['hoodie'], ['shorts'], ['motohelmet'], ['hardhat'], ['panama'], ['valenky']] },
  class1: { cat: 'suit', name: 'Тактичне, клас 1', wear: ['helmet', 'gasmask', 'tactee', 'milcoat', 'chestrig', 'mitts', 'milpants', 'boots', 'sling', 'ropebelt'], mods: ['helmetcover', 'headlamp', 'filter', 'drinktube', 'fleece', 'flagpatch', 'membrane', 'kneepads', 'knifesheath'], items: [['earmuffs'], ['tankhelmet']] },
  class2: { cat: 'suit', name: 'Тактичне, клас 2', wear: ['highcut', 'hosemask', 'ubacs', 'kevjacket', 'platevest', 'tacgloves', 'kevpants', 'desertboots', 'assaultpack', 'tacbelt'], mods: ['nvg', 'helmetcover', 'helmlamp', 'headset', 'filterdust', 'filtergas', 'drinktube', 'fleece', 'elbowpads', 'flagpatch', 'kevpad', 'kneepads', 'membrane', 'steelplate', 'gunholster', 'knifesheath', 'carabiner', 'sidebag'], items: [['canteen']] },
  class3: { cat: 'suit', name: 'Тактичне, клас 3', wear: ['altyn', 'rebreather', 'armorshirt', 'armorjacket', 'assaultvest', 'armorgloves', 'armorpants', 'assaultboots', 'raidpack', 'leadbelt'], mods: ['nvg3', 'helmlamp2', 'visor', 'headset', 'helmetcover', 'flagpatch', 'oxycell', 'filtercombo', 'filtercombo', 'drinktube', 'fleece', 'elbowpads', 'medpatch', 'flagpatch', 'kevpad', 'sleevepouch', 'kneepads', 'membrane', 'kevpad', 'ceramic', 'ceramic', 'collar', 'groin', 'gunholster', 'knifesheath', 'carabiner', 'cargobag'], items: [['canteen']] },
  light: { cat: 'suit', name: 'Світло й ніч', wear: ['opscore'], mods: ['nvg3'], items: [['penlight'], ['torchlight'], ['searchlight'], ['cells', 8], ['headlamp'], ['helmlamp'], ['helmlamp2'], ['nvg1'], ['nvg'], ['gunlight2'], ['bandlamp']] },
  wild: { cat: 'live', name: 'Сильця, сон, ночівля', items: [['snare', 3], ['bedroll'], ['matches', 5], ['wood', 6], ['spit'], ['fish', 2]] },
  fishing: { cat: 'live', name: 'Рибалка', items: [['spinrod'], ['rod'], ['keepnet'], ['tacklebox'], ['fishtrap'], ['fishline'], ['braidline'], ['fishhook', 6], ['spoonlure', 3], ['bobber', 2], ['worm', 20], ['maggot', 10], ['knife']] },
  garden: { cat: 'live', name: 'Город', items: [['shovel'], ['potato', 8], ['onion', 6], ['corn', 6], ['wheat', 12], ['seedcarrot', 6], ['seedcabbage', 6], ['seedtomato', 6], ['seedcucumber', 6], ['seedpumpkin', 6], ['compost', 4], ['canteen'], ['water']] },
  kitchen: { cat: 'live', name: 'Кухня', items: [['cooktable'], ['pot'], ['pan'], ['matches', 10], ['wood', 8], ['jar', 4], ['salt', 5], ['sugar', 8], ['flour', 6], ['potato', 8], ['beet', 3], ['cabbage'], ['coffee', 3], ['mint', 5], ['raspberry', 16], ['water'], ['mre'], ['energy', 2]] },
  stash: { cat: 'zone', name: 'Схованки', items: [['stashnote'], ['stashnote'], ['stashnote'], ['shovel']] },
  benches: { cat: 'home', name: 'Столи', items: [['worktable'], ['medtable'], ['gunbench'], ['sewtable'], ['cooktable'], ['hammer'], ['board', 4], ['nails', 40]] },
  toys: { cat: 'misc', name: 'Дрібниці', items: [['radio'], ['alarm'], ['harmonica'], ['lamp'], ['lighter'], ['flare', 1], ['flare', 1], ['torch']] },
  haul: { cat: 'home', name: 'Вантаж і вода', items: [['woodchest'], ['metalchest'], ['drumbox'], ['ammocrate'], ['roofbox'], ['cooler'], ['toolcase'], ['canteen'], ['pot'], ['chlorine', 4], ['matches', 5], ['wood', 4], ['crowbar']] },
  tools: { cat: 'misc', name: 'Знаряддя, книги, оптика', items: [['screwdriver'], ['pliers'], ['handsaw'], ['multitool'], ['firesteel'], ['lockpick', 10], ['thermos'], ['binocs'], ['monocle'], ['bookcraft'], ['bookmedic'], ['bookhunt'], ['bookcook'], ['bookauto'], ['booklocks'], ['bookgarden']] },
  traps: { cat: 'fight', name: 'Пастки й міни', items: [['landmine', 2], ['tripmine', 2], ['beartrap'], ['beartrap'], ['cantrap', 3], ['flaretrap', 2], ['minefinder'], ['pliers']] },
  blast: { cat: 'fight', name: 'Гранати й дим', items: [['petard', 5], ['molotov', 4], ['grenade', 4], ['rgd', 4], ['flashbang', 4], ['firebomb', 4], ['smokecan', 2], ['smokered', 2], ['smokegreen', 2], ['smokeyellow', 2], ['smokeblue', 2], ['smokeviolet', 2], ['smokeblack', 2], ['matches', 10]] },
  shop: { cat: 'live', name: 'Крамниця й ліки', items: [['sausage'], ['lard'], ['cheese', 2], ['canfish'], ['cancorn'], ['noodles', 2], ['popcorn'], ['honey'], ['cookies', 3], ['chips', 2], ['juice'], ['kvass'], ['mineral'], ['pepperdram'], ['plaster', 8], ['sponge', 2], ['spirit'], ['ointment'], ['syrup'], ['heatpack', 4], ['ammonia', 2], ['glucose', 3], ['thermometer']] },
  junk: { cat: 'misc', name: 'Мотлох на деталі', items: [['screwdriver'], ['phone'], ['remote'], ['calculator'], ['handheld'], ['camera'], ['cassetteplayer'], ['receiver'], ['laptop'], ['wallclock'], ['kettle'], ['iron'], ['hairdryer'], ['fan'], ['drill'], ['desklamp'], ['toycar'], ['rubberboot'], ['sewbox']] },
  keeps: { cat: 'misc', name: 'Речі на згадку', items: [['badge'], ['stamps'], ['silvercoin'], ['motanka'], ['puzzle'], ['cassette'], ['teddy'], ['medal'], ['pocketwatch'], ['oldphoto'], ['pysanka'], ['chessknight'], ['porcelain'], ['ring']] },
  money: { cat: 'misc', name: 'На базар', items: [['coupon', 500], ['coupon', 500], ['coupon', 500], ['coupon', 500], ['coupon', 500], ['coupon', 500], ['laptop'], ['camera'], ['veilgland'], ['medal']] },
  life: { cat: 'home', name: 'Побут удома', items: [['genset'], ['cable'], ['cable'], ['cable'], ['powerstrip'], ['jerrycan'], ['gascyl', 1], ['gasstove'], ['minifridge'], ['charger'], ['battery'], ['pot'], ['pan'], ['rawmeat', 4], ['milk']] },
  wires: { cat: 'home', name: 'Дроти', items: [['genset'], ['jerrycan'], ['cable'], ['cable'], ['cable'], ['cable'], ['cable'], ['cable'], ['powerstrip'], ['powerstrip'], ['bulb', 3], ['wire', 6], ['minifridge'], ['charger'], ['battery'], ['board', 10], ['nails', 12], ['hammer']] },
  tech: { cat: 'car', name: 'Механік', items: [['toolbox'], ['jerrycan'], ['motoroil'], ['coolant'], ['watercan'], ['battery'], ['plug'], ['gunkit'], ['sewkit'], ['armorkit'], ['tape', 3]] },
};

const near = (p, r, i = 0) => { const a = p.yaw + i; return [p.x - Math.sin(a) * r, p.z - Math.cos(a) * r]; };
const blocked = (w, x, z, r) => w.map.col.near(x, z, r + 0.5).some((c) => (c.cyl ? Math.hypot(c.x - x, c.z - z) < c.r + r : x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r));
/** Вільне місце попереду гравця, а як нема, то хоч десь поруч. */
function spot(w, p, r, gap) { for (let k = 0; k < 4; k++) for (let i = 0; i < 12; i++) { const [x, z] = near(p, r + k * 2.5, (i % 2 ? 1 : -1) * i * 0.26); if (w.map.terrain.height(x, z) > 0.4 && !blocked(w, x, z, gap) && w.vehicles.every((v) => carDistance(v, x, z) > gap + 0.5)) return [x, z]; } return null; }

const full = (w, id, n) => { const d = ITEMS[id]; return w.make(id, clamp(Math.round(n) || 1, 1, Math.max(99, d.stack ?? 1)), d.cap || d.mag ? { ammo: d.cap ?? d.mag } : {}); };
const pack = (w, p, it) => { if (!w.stow(p, it, true, false)) w.dropNear(p, it); };

function give(w, p, id, n = 1) {
  const d = ITEMS[id]; if (!d) return; const many = d.stack > 1 ? 1 : clamp(Math.round(n), 1, 10);
  for (let i = 0; i < many; i++) pack(w, p, full(w, id, d.stack > 1 ? n : 1)); w.say(p, `Отримано: ${d.name}`);
}
function kit(w, p, id) {
  const K = KITS[id]; if (!K) return; const old = [];
  for (const i of K.wear ?? []) { const s = ITEMS[i].slots[0]; if (p.gear[s]) old.push(p.gear[s]); p.gear[s] = w.make(i); }
  for (const m of K.mods ?? []) for (const g of Object.values(p.gear)) if (g && ITEMS[g.item].kind === 'wear') { const it = w.make(m), s = ITEMS[g.item].att?.find((k) => !g.att[k] && fitsAtt(g, k, it)); if (s) { g.att[s] = it; break; } }
  for (const o of old) w.dropNear(p, o); // старий одяг із речами лишається поруч
  for (const [i, n] of K.items) pack(w, p, full(w, i, n ?? 1)); w.tidy(p); w.say(p, `Набір «${K.name}» видано`);
}
function heal(w, p) {
  const { bloodType, bloodKnown } = p; Object.assign(p, freshHealth(w.rng), { bloodType, bloodKnown, hp: 100, blood: 100, food: 100, water: 100, stamina: 100, winded: false, warmth: 90, wet: 0, broken: false, arm: false, knit: null, down: 0, badWater: 0, rad: 0, dust: 0, inner: 0 });
}
function repair(w, p) {
  const fix = (it) => { if (!it) return; if (it.cond !== undefined) { it.cond = 100; it.jam = false; } for (const a of Object.values(it.att ?? {})) fix(a); };
  for (const it of allItems(p)) fix(it); for (const g of Object.values(p.gear)) fix(g);
  const v = w.carOf(p) ?? w.nearbyCars(p)[0]; if (v) { for (const s of slotsOf(v.type)) if (!spareClash(v, s)) v.att[s] ??= w.make(partFor(s)); Object.assign(v, { hp: 100, fuel: VEHICLES[v.type].tank, raw: false, wear: freshWear() }); }
  w.say(p, v ? 'Речі й авто полагоджено' : 'Речі полагоджено');
}
function go(w, p, x, z) {
  delete p.sit;
  const H = w.map.cfg.size / 2 - 30; if (!Number.isFinite(x) || !Number.isFinite(z)) return; if (!inPocket(x)) { x = clamp(x, -H, H); z = clamp(z, -H, H + (w.map.cfg.south ?? 0)); }
  if (p.vehicle !== null) w.leaveCar(p); if (w.life) { w.life.visit(x, z); w.life.fresh = true; }
  let at = [x, z]; for (let r = 0; r < 60; r += 2) { const l = [...Array(r ? 12 : 1)].map((_, i) => [x + Math.cos(i * 0.52) * r, z + Math.sin(i * 0.52) * r]).find(([a, b]) => w.map.terrain.height(a, b) > 0.3 && !blocked(w, a, b, 0.6)); if (l) { at = l; break; } }
  Object.assign(p, { x: at[0], z: at[1], y: w.map.terrain.height(...at), vx: 0, vy: 0, vz: 0, climb: null, action: null, landing: 0, grounded: true });
}

/** Найближчий зсув, у якому ще не стоїш поруч. */
function nearestRift(w, p, kind) { for (const d of [150, 500, 1500]) { const l = nestsNear(w, p.x, p.z, d, true).flatMap((q) => q.list).filter((a) => Math.hypot(a.x - p.x, a.z - p.z) > 20 && (!kind || a.kind === kind)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (l.length) return l[0]; } return null; }
/** Дія cheat. Невідоме просто пропускаємо. */
export function cheat(w, p, a) {
  if (!w.cheats) return; const f = (p.cheat ??= {});
  switch (a.do) {
    case 'set': if (FLAGS[a.key]) { f[a.key] = !!a.on; if (a.key === 'fly' && !a.on) f.soft = true; if (a.key === 'fly' && a.on) p.climb = p.mantle = null; if (a.key === 'ghost' && a.on) for (const b of [...w.zombies, ...w.animals]) if (b.target === p.id && b.state !== 'dead') { b.state = SPECIES[b.type] ? 'graze' : 'idle'; b.target = null; b.timer = 3; b.aware = 0; } } break;
    case 'heal': heal(w, p); w.say(p, 'Здоров\'я відновлено'); break;
    case 'hurt': { const god = f.god; f.god = false; w.hurt(p, 25, 'bleed', true); f.god = god; break; }
    case 'give': give(w, p, a.item, a.n); break;
    case 'kit': kit(w, p, a.id); break;
    case 'fix': repair(w, p); break;
    case 'grow': for (const b of w.beds) { b.wet = 1; for (const q of b.plots) if (q) q.k = Math.min(1, q.k + 0.5); } w.picked.clear(); w.say(p, 'Грядки підросли, кущі й дерева знову повні'); break;
    case 'skills': { const top = Object.keys(SKILLS).every((k) => level(p, k) >= 10); p.skills = Object.fromEntries(Object.keys(SKILLS).map((k) => [k, top ? 0 : needFor(10)])); w.say(p, top ? 'Навички скинуто' : 'Усі навички на десятому рівні'); break; }
    case 'home': { const f = buildFort(w, p, 'chest'); if (f) fortify(w, w.homes.find((h) => h.id === f.home)); break; }
    case 'mend': { const n = mendAll(w, p); w.say(p, n ? `Полагоджено меблів: ${n}` : 'Тут немає твоїх побитих меблів. Спершу займи дім'); break; }
    case 'airing': { const l = w.map.panes.filter((o) => isPane(o) && !w.broken.has(o.id) && Math.hypot(o.x - p.x, o.z - p.z) < 14 && Math.abs(o.y - p.y) < 2.5 && !w.boarded(o.pane) && !w.forts.some((f) => f.pane === paneKey(o.pane))), on = l.some((o) => !o.open); for (const o of l) w.doors.set(o.id, on ? 1 : 0); w.vents = (w.vents ?? 0) + 1; settleDoors(w, l); w.say(p, !l.length ? 'Поруч немає цілих вікон зі стулками' : on ? 'Вікна поруч відчинено' : 'Вікна поруч зачинено'); break; }
    case 'breach': { // what: 'in' до порталу (немає: відкриває), 'heart' просто до Серця, 'new' новий Розлом просто перед гравцем
      if (!w.life) break; let b = w.breach; if (a.what === 'new') { if (inPocket(p.x)) { w.say(p, 'Спершу вийди назовні'); break; } const s = spot(w, p, 9, 3.2); if (!s) { w.say(p, 'Тут немає вільного місця для порталу'); break; } openBreach(w, { x: s[0], z: s[1], yaw: Math.atan2(p.x - s[0], p.z - s[1]), ...(a.kind === 'root' ? { kind: 'root' } : {}) }); break; }
      if (a.what === 'memo') { if (b?.kind !== 'root' || b.phase !== 'open') b = openBreach(w, null, 'root'); if (!b) break; if (!inPocket(p.x)) enter(w, p, true); const i = EPOCHS.findIndex((_, k) => !(b.lit >> k & 1)); if (i < 0) { const c = coreAt('root'); go(w, p, c.x, c.z + 5); p.yaw = 0; w.say(p, 'Серце Каменя просто перед тобою'); break; } const c = at(EPOCHS[i], 'root'), k = Math.hypot(EPOCHS[i].x, EPOCHS[i].z); go(w, p, c.x - EPOCHS[i].x / k * 2.2, c.z - EPOCHS[i].z / k * 2.2); p.yaw = Math.atan2(p.x - c.x, p.z - c.z); w.say(p, `${EPOCHS[i].name}: торкнися каменя`); break; }
      if (!b || b.phase !== 'open') b = openBreach(w); if (!b) { w.say(p, 'Не знайшлося місця для Розлому'); break; } if (a.what === 'heart') { if (!inPocket(p.x)) enter(w, p, true); if (b.kind === 'root') { b.lit = 63; if (!b.heart) { enter(w, p, false); enter(w, p, true); } } const c = coreAt(b.kind); go(w, p, c.x, c.z + (b.kind === 'root' ? 4 : 7)); p.yaw = 0; w.say(p, 'Серце просто перед тобою'); break; }
      if (inPocket(p.x)) { w.say(p, 'Ти вже за порталом'); break; } go(w, p, b.x + Math.sin(b.yaw) * 9, b.z + Math.cos(b.yaw) * 9); p.yaw = Math.atan2(p.x - b.x, p.z - b.z); w.say(p, 'Розлом просто перед тобою'); break;
    }
    case 'point': { // по черзі до спірних точок; немає жодної: підіймає їх, ніби щойно минула заграва; 'storm' нові точки
      if (!w.life) break; if (!w.points?.length || a.what === 'new') { w.storm.n++; openPoints(w); } if (!w.points.length) { w.say(p, 'Не знайшлося місця для точок'); break; }
      const q = w.points[(p.pointNo = ((p.pointNo ?? -1) + 1) % w.points.length)]; go(w, p, q.x, q.z + 6); p.yaw = 0; w.say(p, `${q.name}. ${q.side ? FACTIONS[q.side].name : 'Нічия'}${p.union ? '' : '. Щоб брати точки, вступи у фракцію'}`); break;
    }
    case 'tune': { const l = [...goods(w, p)].map((g) => g.it).filter((i) => tunable(i.item)); for (const i of l) i.up = (i.up ?? 0) >= TUNE.max ? 0 : (i.up ?? 0) + 1; w.say(p, l.length ? `Поліпшено до рівня ${l[0].up}: ${l.length}` : 'При тобі немає ні сканера, ні захисного костюма'); break; }
    case 'hire': { // найманий загін «Меридіана» просто поруч іде на найближчу точку
      if (!w.war) break; if (!w.points?.length) { w.storm.n++; openPoints(w); } const q = [...w.points].sort((b, c) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0]; if (!q) break; hireOut(w, p, { x: q.x, z: q.z, name: q.name, job: q.id }); go(w, p, q.x, q.z + 16); w.say(p, `Найманці «Меридіана» йдуть сюди: ${q.name}`); break; }
    case 'happen': { const e = happen(w, p, a.kind || null); w.say(p, e ? `Подія: ${HAPPENINGS[e.kind].name}, ${Math.round(Math.hypot(e.x - p.x, e.z - p.z))} м` : 'Поруч немає вільного місця'); break; }
    case 'storm': if (w.storm.phase === 'calm') startStorm(w); else w.storm.t = 0; break;
    case 'rift': { const K = Object.keys(RIFTS), k = K[(p.riftNo = ((p.riftNo ?? -1) + 1) % K.length)], a = nearestRift(w, p, k) ?? nearestRift(w, p); if (!a) { w.say(p, 'Поблизу немає зсувів'); break; } go(w, p, a.x + a.r + 5, a.z); Object.assign(p, { yaw: Math.atan2(p.x - a.x, p.z - a.z) }); w.say(p, `Поруч: ${RIFTS[a.kind].name}`); break; }
    case 'spot': { let s = null; for (const d of [200, 500, 1500, 4000]) { s = spotsNear(w.map, p.x, p.z, d).filter((q) => Math.hypot(q.x - p.x, q.z - p.z) > q.r + 12).sort((q, o) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(o.x - p.x, o.z - p.z))[0]; if (s) break; } if (!s) { w.say(p, 'Поблизу немає гарячих плям'); break; } go(w, p, s.x + s.r + 6, s.z); p.yaw = Math.atan2(p.x - s.x, p.z - s.z); w.say(p, `Попереду гаряча пляма, фон ${Math.round(stainAt(w.map, s.x, s.z) * 100)}%`); break; }
    case 'yard': { const l = (w.map.plan?.structs ?? []).filter((s) => s.type === 'yard'); if (!l.length) break; const s = l[(p.yardNo = ((p.yardNo ?? -1) + 1) % l.length)]; go(w, p, s.x + 11, s.z + 11); w.say(p, `Господарство: ${SQUADS.find((q) => q.key === s.opt.key).name}`); break; }
    case 'train': { const l = w.trains; if (!l.length) break; const t = l[(p.trainNo = ((p.trainNo ?? -1) + 1) % l.length)], a = t.yaw; go(w, p, t.x + Math.cos(a) * 9, t.z - Math.sin(a) * 9); w.say(p, `${t.name}: ${SIDES[t.side].name}`); break; }
    case 'tunnel': { // по черзі до входів колектора, з третього разу зі струмом
      const l = tunnelMouths, k = (p.tunNo = ((p.tunNo ?? -1) + 1) % l.length), [x, z] = l[k]; if (!w.map.zone) break; go(w, p, x, z); p.yaw = 0; p.codes = [...new Set([...(p.codes ?? []), 'pripyat'])]; if (k === 2) ((w.labs ??= {}).pripyat ??= { t: -1e9, n: 0 }).on = w.time + LABS.power; w.say(p, `Вхід ${k + 1} до колектора. Код дверей: ${codeOf('pripyat')}`); break;
    }
    case 'sunk': { const l = (w.map.plan?.structs ?? []).filter((s) => s.type === 'sunken').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)), s = l.find((q) => Math.hypot(q.x - p.x, q.z - p.z) > 40); if (!s) break; go(w, p, s.x + 5, s.z + 5); Object.assign(p, { x: s.x + 3, y: -1.3, z: s.z + 3, vy: 0 }); w.say(p, 'Під тобою щось лежить на дні. Тримай Ctrl, щоб пірнути'); break; }
    case 'lab': { // по черзі до кожної лабораторії й ЧАЕС, одразу зі струмом і кодами
      const l = w.map.plan?.structs.filter((s) => s.type === 'lab' || s.type === 'sarcophagus') ?? []; if (!l.length) break; const s = l[(p.labNo = ((p.labNo ?? -1) + 1) % l.length)]; go(w, p, s.x, s.z); const b = w.map.buildings.find((q) => q.lab && q.x === s.x && q.z === s.z); if (!b) break;
      if (b.hatch) Object.assign(p, { x: b.hatch.x, z: b.hatch.z, y: w.map.terrain.height(b.hatch.x, b.hatch.z) }); else Object.assign(p, { x: b.x + 2, z: b.z + 37, y: b.y + 0.2 }); ((w.labs ??= {})[b.lab] ??= { t: -1e9, n: 0 }).on = w.time + LABS.power; p.codes = [...new Set([...(p.codes ?? []), b.lab])]; w.say(p, `${b.name}: струм є, код ${codeOf(b.lab)}`); break;
    }
    case 'haven': { const l = havensOf(w.map), h = l[(p.havenNo = ((p.havenNo ?? -1) + 1) % l.length)]; go(w, p, h.x, h.z); w.say(p, `${h.name}: ти тут`); break; }
    case 'trust': p.trust = (p.trust ?? 0) >= TRADE.trust ? 0 : TRADE.trust; p.grudge = {}; w.trade.clear(); w.say(p, p.trust ? 'Торговці вважають тебе своїм. Товар оновлено' : 'Для торговців ти знову чужий. Товар оновлено'); break;
    case 'goal': { const l = (p.tasks ?? []).filter((t) => t.at && !ready(p, t)), t = l[(p.goalNo = ((p.goalNo ?? -1) + 1) % (l.length || 1))]; if (!t) { w.say(p, 'Немає завдання з місцем на мапі'); break; } go(w, p, t.at.x + Math.min(60, t.at.r * 0.7), t.at.z); w.say(p, goalText(t)); break; }
    case 'done': for (const t of p.tasks ?? []) { t.got = t.n; if (t.kind === 'hunt') t.from = (p.deeds[t.key] ?? 0) - t.n; if (t.kind === 'bring' && t.item) give(w, p, t.item, t.n); if (t.kindOf) give(w, p, Object.keys(ITEMS).find((i) => ITEMS[i].kind === t.kindOf)); if (t.kind === 'fetch') { const it = w.make('parcel'); it.task = t.id; t.put = it.uid; pack(w, p, it); } } w.say(p, p.tasks?.length ? 'Лишилося віддати завдання' : 'Завдань немає'); break;
    case 'rep': { const v = (p.rep?.order ?? 0) > 0 ? -60 : 60; p.rep = Object.fromEntries(Object.keys(SIDES).map((k) => [k, v])); for (const z of w.zombies) z.squad?.foes.clear(); w.say(p, v > 0 ? 'Для всіх угруповань ти свій' : 'Усі угруповання вважають тебе ворогом'); break; }
    case 'squad': if (SIDES[a.kind]) { const s = spot(w, p, 22, 1); if (s) muster(w, { key: `cheat${w.newId()}`, side: a.kind, kind: 'camp', x: s[0], z: s[1], n: clamp(a.n ?? 3, 1, 8) }, 0); } break;
    case 'war': { // загін ворогів найближчого табору виходить на нього просто зараз
      if (!w.war) break; const s = SQUADS.filter((q) => !q.boss && w.camps[q.key]).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0], side = SIDES[w.camps[s.key]].foes.find((k) => k !== 'loner') ?? 'bandit'; const g = dispatch(w, side, s.key, { x: s.x + 150, z: s.z + 60 }); go(w, p, s.x + 95, s.z - 70); w.say(p, `${s.name}: ${SIDES[side].name}, ${g.n} людей, ідуть на штурм`); break; }
    case 'union': { // без kind: вище звання; з kind: одразу у фракцію, а як уже там, на базу
      const side = SIDES[a.kind] && !FACTIONS[a.kind].closed ? a.kind : null; if (!side || p.union?.side === side) { if (!p.union) { w.say(p, 'Спершу обери фракцію'); break; } p.union.done = WAR.ranks[Math.min(WAR.ranks.length - 1, rankOf(p) + 1)]; w.say(p, `Звання: ${RANKS[p.union.side][rankOf(p)]}`); break; }
      p.union = { side, since: w.time, paid: Math.floor(w.time / 24) - 1, done: 0 }; p.intro = { ...p.intro, [side]: 1 }; p.rep = { ...p.rep, [side]: 60, ...Object.fromEntries(FOES[side].map((k) => [k, -60])) }; w.say(p, `${FACTIONS[side].name}: тепер ти ${RANKS[side][0].toLowerCase()}`); break; }
    case 'seat': { const s = SIDES[a.kind] && baseOf(w, a.kind); if (!s) break; if (repOf(p, a.kind) <= PEOPLE.enemy) p.rep = { ...p.rep, [a.kind]: 20 }; go(w, p, s.x + 7, s.z + 5); if (!w.zombies.some((z) => z.squad?.key === s.key)) muster(w, { kind: 'camp', ...s }, 0); w.say(p, `${s.name}: ${FACTIONS[a.kind].name}`); break; }
    case 'down': p.cheat.god = false; w.hurt(p, p.hp + 5, 'zombie'); break; case 'bone': breakLimb(w, p, p.broken ? 'arm' : 'leg'); break;
    case 'booze': tipple(w, p, 35); break;
    case 'scorch': fallIll(w, p, 'sky', (p.ills.sky ?? 0) + 35); break;
    case 'dose': p.rad = clamp((p.rad ?? 0) + 20, 0, 100); p.dust = clamp((p.dust ?? 0) + 30, 0, 100); p.inner = clamp((p.inner ?? 0) + 25, 0, 100); w.say(p, 'Доза +20, пил +30, всередині +25'); break;
    case 'zombie': for (let i = 0; i < clamp(a.n ?? 1, 1, 12); i++) { const s = spot(w, p, 9 + i, 0.5); if (!s) break; const z = rollZombie(w, ...s); if (KINDS[a.kind]) Object.assign(z, { kind: a.kind, hp: KINDS[a.kind].hp, speed: w.rng.range(...KINDS[a.kind].speed) }); w.zombies.push(z); } break;
    case 'animal': if (SPECIES[a.kind]) { const herd = w.newId(); for (let i = 0; i < clamp(a.n ?? 1, 1, 12); i++) { const s = spot(w, p, 14 + i, 0.8); if (!s) break; w.animals.push(Object.assign(makeAnimal(w, a.kind, ...s), { herd })); } } break;
    case 'car': if (p.vehicle !== null) { w.say(p, 'Спершу вийди з авто'); break; } if (VEHICLES[a.kind]) { const s = spot(w, p, 7, 2.6); if (!s) { w.say(p, 'Тут немає рівного місця для авто'); break; } const v = makeCar(w, { type: a.kind, x: s[0], z: s[1], yaw: p.yaw + Math.PI / 2 }, true); v.hp = 100; v.fuel = VEHICLES[a.kind].tank; w.vehicles.push(v); w.say(p, `Поруч: ${VEHICLES[a.kind].name}`); } break;
    case 'clear': { const far = (b) => Math.hypot(b.x - p.x, b.z - p.z) > 200; w.zombies = w.zombies.filter(far); w.animals = w.animals.filter((b) => far(b) || !SPECIES[b.type].hunter); w.say(p, 'Зомбі та хижаків поруч прибрано'); break; }
    case 'time': if (Number.isFinite(a.h)) { const t = Math.floor(w.time / 24) * 24 + clamp(a.h, 0, 23.99); w.time = t > w.time ? t : t + 24; } break; // час іде лише вперед
    case 'rain': { const r = clamp(+a.v || 0, 0, 1); Object.assign(w.weather, { kind: r ? 'rain' : 'clear', fall: r, rain: r, to: r, next: 400, film: r, mud: r, fog: 0, fogTo: 0, snowing: 0 }); break; }
    case 'sky': { setWeather(w.weather, a.id, w.rng); Object.assign(w.weather, { next: 400, fall: w.weather.to, fog: w.weather.fogTo, wind: w.weather.windTo, bolt: 2 }); break; }
    case 'season': turnTo(w, a.id); w.say(p, `Тепер ${SEASONS[a.id]?.name ?? ''}, ${Math.round(airAt(w))}°`); break;
    case 'ride': {
      if (!RIDES[a.kind]) break; const K = RIDES[a.kind];
      if (K.rail) { const b = bringTrain(w, a.kind, p); if (!b) { w.say(p, 'Тут немає залізниці'); break; } w.say(p, `${b.t.name} на колії, ${Math.round(b.d)} м ${b.d > 60 ? `на ${sideOf(b.x - p.x, b.z - p.z)}. Рейки не прокладеш, тож він лише на них` : 'від тебе'}`); break; }
      if (p.vehicle !== null) { w.say(p, 'Спершу вийди з авто'); break; } let s = null; if (K.boat) for (let d = 3; d < 16 && !s; d += 1.5) for (let i = 0; i < 16 && !s; i++) { const q = near(p, d, (i % 2 ? 1 : -1) * i * 0.2); if (w.map.terrain.height(...q) < -0.9) s = q; } // вода поруч: одразу на неї, інакше на берег, як авто
      s ??= spot(w, p, a.kind === 'hauler' ? 19 : a.kind === 'carrier' || a.kind === 'gunship' ? 14 : K.air ? 9 : 3.4, a.kind === 'hauler' ? 11 : a.kind === 'carrier' || a.kind === 'gunship' ? 8 : K.air ? 5 : K.boat ? 1.4 : 1); if (!s) { w.say(p, 'Тут немає рівного місця'); break; } const r = makeRide(w, { kind: a.kind, x: s[0], z: s[1], yaw: p.yaw }); r.hp = K.hp; r.fuel = K.tank ?? 0; if (a.kind === 'carrier') r.beltL = r.beltR = CARRIER.belt; if (a.kind === 'gunship') Object.assign(r, { beltL: GUNSHIP.belt, beltR: GUNSHIP.belt, rockL: ROCKETS.pod, rockR: ROCKETS.pod }); w.rides.push(r); w.say(p, `Поруч: ${K.name}${K.boat && r.y > 0 ? '. Біля берега E стягне його на воду' : ''}`); break;
    }
    case 'bolt': strike(w, true); break;
    case 'go': go(w, p, +a.x, +a.z); break;
  }
}
/** Повні запаси, поки ввімкнено. */
export const topUp = (p) => { if (p.cheat?.calm) Object.assign(p, { food: 100, water: 100, stamina: 100, warmth: 90, wet: 0, winded: false }); };
/** Політ: рух за поглядом, стіни не заважають. */
export function stepFly(w, p, dt) {
  const I = p.input, v = I.sprint ? 60 : 14, cp = Math.cos(p.pitch), s = Math.sin(p.yaw), c = Math.cos(p.yaw), oldX = p.x, oldZ = p.z, far = inPocket(p.x), cx = far ? midOf(p.x) : 0, H = far ? POCKET.half - 14 : w.map.cfg.size / 2 - 5; // у світі Розлому свої межі
  p.x = clamp(p.x + (I.mx * c - I.mz * s * cp) * v * dt, cx - H, cx + H); p.z = clamp(p.z + (-I.mx * s - I.mz * c * cp) * v * dt, -H, H + (far ? 0 : w.map.cfg.south ?? 0));
  p.y = clamp(p.y + (I.mz * Math.sin(p.pitch) + (I.jump ? 1 : 0) - (I.crouch ? 1 : 0)) * v * dt, Math.max(-0.5, w.map.terrain.height(p.x, p.z)), 400);
  p.vx = p.vy = p.vz = 0; p.landing = 0; p.grounded = false; p.crouched = p.prone = false; p.mantle = null; p.pace = 0; return Math.hypot(p.x - oldX, p.z - oldZ);
}
