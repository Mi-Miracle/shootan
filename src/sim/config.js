// Баланс гри в одному місці. Міняй числа тут.
export const TICK = 1 / 60;
export const WORLD = { seed: 2026, size: 1000, cells: 250 };

export const PLAYER = {
  radius: 0.35, height: 1.8, crouchHeight: 1.15, proneHeight: 0.62, proneEye: 0.36, crawl: 0.8, lean: 0.46, leanDrop: 0.09, bow: 0.42, recline: 0.3, bowDrop: 0.13, eye: 1.65, crouchEye: 1.0,
  walk: 3.9, sprint: 6.8, crouch: 1.8, swim: 1.9, jump: 5.2, gravity: 15, step: 0.45,
  climb: 1.7, climbFast: 2.6, climbTire: 7, // драбина: м/с, швидко (Shift) і скільки витривалості на це йде
  hotbar: 8, start: { under: 'tshirt', body: 'hoodie', legs: 'jeans', feet: 'sneakers', waist: 'ropebelt', shoulder: 'ak', melee: 'knife' }, fitted: { waist: ['knifesheath'] }, // fitted: модулі на стартовому одязі
  pockets: [['magak', 1, 30], ['ammo545', 30], ['bandage', 2], ['matches', 8], ['apple', 2], ['map', 1], ['compass', 1], ['penlight', 1], ['cells', 2]], trunk: ['axe', 'jerrycan', 'toolbox', 'water', 'stew'],
  foodPerSec: 100 / (30 * 60), waterPerSec: 100 / (22 * 60),
  starvePerSec: 0.45,
  bloodPerSec: 0.55, bloodRegen: 0.12, bloodLow: 50, bloodFaint: 1.1, bloodHit: 4, // кров: втрата на рану за секунду, відновлення, від якої позначки падає здоров'я і як швидко, втрата від кривавого удару
  regenPerSec: 0.35,
  staminaDrain: 11, staminaRegen: 13, reach: 2.7,
};

export const ZOMBIE = {
  count: 70, radius: 0.35, height: 1.75, hp: 100,
  walk: 0.8, runMin: 4.3, runMax: 5.7,
  sight: 28, chaseSight: 1.55, loseAfter: 5,
  damage: [6, 12], bleedChance: 0.28, windup: 0.42, cooldown: 1.15,
  activeRange: 170, reachUp: 1.3, // вище від себе не дістає: з даху авто чи плит гравця не вдарить
  corpseTime: 420, respawnTime: 1800, hordes: 2, horde: [6, 9], // скільки секунд лежить тіло, через скільки замість убитого приходить інший; орди на острові
};

// Помітність. run/walk/sneak: на скільки метрів чутно кроки; focus/side: косинуси половини кута зору
export const SENSES = { run: 11, walk: 4.5, sneak: 1.2, land: 7, focus: 0.8, side: 0.2, stone: 15 };
export const ANIMALS = { active: 170, respawn: 1800, carcass: 600, herd: { deer: [3, 3], boar: [3, 2], wolf: [2, 3], hare: [6, 1], cow: [2, 2], chicken: [3, 3], fox: [3, 1], dog: [1, 3], moose: [2, 1], horse: [1, 4], bear: [1, 1] }, outside: { near: 1100, odds: [0.68, 0.34], shy: 260, herd: { deer: [25, 3], hare: [20, 2], fox: [13, 1], boar: [11, 3], moose: [9, 1], horse: [9, 4], wolf: [6, 3], bear: [3, 1] } } }; // outside: звірі за периметром (near довкола Дитяток, м; odds частка ділянок поблизу й далі; shy ближче до людей хижаків немає; herd: [вага, скільки в гурті]); respawn: за скільки секунд вертається вбита; [груп, у групі]
// Речі в руках: від скількох клітинок річ важка (не бігаєш) і як вона сповільнює
/** Сильний удар (ПКМ з холодною зброєю): у скільки разів більше шкоди, втоми й часу, на скільки метрів далі. */
export const HEAVY = { damage: 1.75, tire: 2.1, rate: 1.55, reach: 0.15, stun: 1.7 };
export const HANDS = { heavy: 12, slow: 0.75, wheelOff: 3, wheelOn: 3.5, spare: 1.2 }; // wheel…, spare: скільки секунд зняти й поставити колесо, узяти чи покласти запаску
// Рани, хвороби, переливання. germs: бруд у рані (росте, поки вона відкрита; з germsFrom може загноїтись), infect і chill: шанс за секунду,
// draw…: здавання крові, bagHours: скільки ігрових годин кров придатна, dirtyWater: шанс холери від води з річки
export const HEALTH = { germsOpen: 0.12, germsClean: 0.03, germsFrom: 20, infect: 0.0001, chill: 0.004, dirtyWater: 0.35, drawFrom: 60, drawn: 35, bag: 45, bagHours: 48,
  first: [4, 8], skyRetch: [11, 20], glut: 45, digest: 0.4 }; // first: за скільки секунд після початку хвороби знудить уперше, skyRetch: як часто після заграви; glut: скільки води понад повний шлунок виходить назад, digest: як швидко вона вкладається
// Набої по одному, секунд: [підготувати, на кожен набій, закрити]. mag: магазин у руках, решта за видом зброї (load)
export const LOADING = { mag: [0.35, 0.32, 0], break: [0.7, 0.6, 0.5], drum: [0.6, 0.36, 0.45], shells: [0.4, 0.5, 0.5], bolt: [0.75, 0.42, 0.6] };
// Переломи (wounds.js). from, per, max: від якої шкоди удар ламає, шанс за кожну одиницю понад це й стеля; by: наскільки легко ламає кожна причина; arm: частка рук; high: швидкість падіння, з якої ламають і руку; knit: секунд у шині; shake, weak: у скільки разів гірше слухається зламана рука й рука в шині
export const LIMB = { from: 13, per: 0.022, max: 0.5, arm: 0.5, high: 12, knit: 420, shake: 2.3, weak: 1.3, limp: 0.82, by: { zombie: 1, bullet: 0.35, player: 0.45, crash: 1.1, blast: 1, beast: 1.1, fall: 0, bleed: 0, trap: 0, sky: 0, zap: 0, flames: 0, bolt: 0, quill: 0, acid: 0, storm: 0, psy: 0 } };
// Тяжко поранений: time секунд до смерті, bleed: у скільки разів швидше з незав'язаною раною, hit: скільки секунд забирає одиниця шкоди, over: настільки сильніший за життя удар вбиває одразу; raise: секунд, щоб підняти; hp: здоров'я після цього без бинта й з бинтом; self: після власних ліків; heal: які ліки підіймають; crawl: швидкість; haul: частка швидкості того, хто тягне
export const DOWN = { time: 100, bleed: 1.5, hit: 1.1, over: 55, raise: 6, hp: [14, 38], self: 30, heal: 30, crawl: 0.42, haul: 0.45, call: 120 };
// Тіло загиблого: шанс, що встане, через скільки ігрових годин, його міцність; keep і empty: ігрових годин лежить із речами й порожнє; marks: скільки місць пам'ятає мапа
export const BODY = { rise: 0.55, after: [1.6, 4.5], hp: 120, keep: 96, empty: 3, marks: 3 };
export const SURVIVAL = { comfort: 9, coldAt: 25, coldPerSec: 0.3 };
// Вогнище й кухня, секунд: start: скільки горить нове, max: найбільше пального, roast на рожні, fry у сухому посуді, burn: коли згорить, stick на палиці в руках (і stickReach м до вогню),
// rest: здоров'я за секунду на колоді біля вогню; dry: м'ясо й шкура на сушарці; boil: вода чиста, soup: юшка готова; rich: наскільки юшка ситніша; sip: ковток води; dirty: шанс холери з брудного ковтка
export const CAMP = { keeps: 10, hotSip: 14, start: 240, max: 600, roast: 25, fry: 18, burn: 60, stick: 13, stickBurn: 32, stickReach: 2.1, boil: 20, soup: 35, rich: 1.25, sip: 22, dirty: 0.35, torch: 180, rest: 0.3, dry: 75 };
// Рація: межі частот у десятих МГц, пауза між передачами, скільки почутого пам'ятає блокнот
// Залазання: high звідки дістають руки з землі, air у стрибку; look на яку відстань шукати край; room, slim: скільки місця треба зігнутому тілу; thin: тонше за це перелазять, drop: якщо за перешкодою глибше, лишаються зверху;
// base + per × висота: секунди; tire + tireUp × висота: витривалість; oneArm: висота, на яку вилізе й зламана рука; loud: шум від приземлення; shake: на якій швидкості авто скидає з даху, м/с
export const CLIMB = { high: 2.25, air: 1.75, look: [0.5, 0.75, 1], room: 1.05, slim: 0.24, thin: 0.75, drop: 3.4, base: 0.3, per: 0.36, tire: 4, tireUp: 6, oneArm: 1.1, loud: 0.6 };
/** На борту (aboard.js): safe: з якої швидкості, м/с, зістрибнути ще не боляче, hurt: шкода за кожен м/с понад неї; margin і high: доки стрибок ще вважається над кузовом, м; torn: далі від свого місця гравця вже перенесли деінде; landed: не вище над землею, щоб зняти кріплення. */
export const ABOARD = { safe: 7, hurt: 3.5, margin: 0.45, high: 7, torn: 1.6, landed: 0.7 };
export const RADIO = { min: 1360, max: 1740, step: 0.05, pause: [25, 45], log: 30 };
// Дрібні речі, секунд: на скільки заводять будильник, скільки він дзвонить і як далеко (м), мелодія на гармошці й скільки сил вона дає біля вогню, фальшфеєр і як далеко його видно, лампа на повному жирі; throwUp: з якою силою кидають річ
// Що кидають: fuse секунд до спрацювання, r метрів, dmg шкода в центрі, noise як далеко чутно; burn: скільки горить пляшка, dmg і self за секунду зомбі й гравцеві; last: скільки тримається дим
export const BLAST = { petard: { fuse: 1.8, r: 3, stun: 0.6, noise: 70 }, grenade: { fuse: 3.4, r: 8, dmg: 230, noise: 130 }, molotov: { fuse: 9, r: 2.4, burn: 15, dmg: 34, self: 16, noise: 24 }, smokecan: { fuse: 1.4, r: 5.5, last: 32, noise: 9 }, gren40: { fuse: 7, r: 6, dmg: 190, noise: 130 }, rgd: { fuse: 3.2, r: 6.5, dmg: 190, noise: 120 }, flashbang: { fuse: 2.2, r: 11, stun: 5, noise: 90 }, firebomb: { fuse: 2.6, r: 3.4, burn: 24, noise: 40 }, shellsmoke: { fuse: 7, noise: 9 }, shellfire: { fuse: 7, r: 2.8, burn: 16, noise: 40 }, rocket: { fuse: 6, r: 8.5, dmg: 420, car: 420, noise: 200, fall: 2.2 }, airrocket: { r: 6, dmg: 210, car: 260, noise: 190 }, signal: { fuse: 1.25, burn: 32, sink: 1.5, fall: 7 }, mine: { r: 6.5, dmg: 260, noise: 140 }, shell23: { r: 2.4, dmg: 85, car: 60, noise: 90 } };
// Відмички: time секунд на замок, snap шанс зламати (замок лишається замкненим), noise як далеко чутно
export const PICKS = { time: 9, snap: 0.42, noise: 4 };
export const GADGET = { alarm: [15, 30, 60, 180], ring: 12, loud: 45, tune: 6, cheer: 8, flare: 60, flareSeen: 30, lamp: 900, throwUp: 12, shatter: 26 };
// Зсуви й радіація. cell: сторона клітини, у якій може бути гніздо (острів, Зона), chance: як часто; reveal: з якої відстані камертон виводить знахідку, hear: звідки він гуде;
// scorch: як швидко росте опік загравою (ILLS.sky); dose: набирання за секунду в найгарячішому місці, fade: сама минає, hurtAt: з якої позначки болить; warn, peak: скільки триває заграва, calm: перерва між ними, skyDose і skyHurt просто неба
// Розлом (breach.js). wait: через скільки секунд гри відкриється перший, first і next: як далеко від селища й від гравця; reach: як близько підійти до портала;
// rest: скільки секунд після переходу портал не чіпає; close: скільки триває закриття, коли всередині хтось є, calm: коли нікого; toss: шкода тому, кого викинуло; air: градусів у замерзлому світі
export const BREACH = { wait: 25, first: [380, 900], next: [700, 2600], reach: 1.5, rest: 2.5, close: 75, calm: 8, toss: 12, air: -14, root: 4, rootAir: 9, beat: 42, faster: 2.5, warn: 5, blow: [16, 38], touch: 4 };
export const RIFT = { cell: [170, 380], chance: [0.42, 0.4], hear: 38, reveal: 2.4, dose: 1.5, fade: 0.05, hurtAt: 45, hurt: 0.9, pill: 0.45, warn: 90, peak: 60, calm: [1500, 2700], skyDose: 2.6, skyHurt: 2.2, scorch: 6,
  // заграва (storm.js): на якій секунді піку б'ють хвилі, шкода кожної хвилі гравцеві просто неба, шкода людям, шанс убити зомбі; mercy: скільки секунд небо не чіпає того, хто щойно з'явився посеред заграви; bare: скільки неба в будинку без даху; leak: [за скільки метрів світить вибите вікно, скільки неба біля нього]; run: як далеко біжать під дах; rage: скільки секунд потім лютують зомбі, fury: у скільки разів; prowl: скільки мутантів приходить
  waves: [12, 30, 48], wave: [22, 60, 110], waveFolk: [40, 95], waveKill: 0.22, mercy: 45, bare: 0.8, leak: [8, 0.32], run: 160, rage: 100, fury: 1.25, prowl: [0, 2],
  // every: раз на скільки секунд зсув сам ущухає, still: на скільки; полум'я Жар-ями: скільки палає, відпочиває, шкода; Гніт: як тягне й чавить; калюжа; луна кидає на [від, до] м
  every: [55, 90], still: [11, 16], flare: [1.3, 1.7, 34], press: [30, 34], acid: 5, echo: [9, 17], black: 0.1, rare: 0.28 };
// Укриття (placeShelters у stalker.js): за скільки метрів від дороги й від будь-якої суші має бути дах. За RIFT.warn секунд біжать десь 450 м
export const SHELTER = { near: 320, wild: 470 };
// Риболовля й сильця, секунд. bite: коли клює, window: скільки є часу підсікти, bait: у скільки разів швидше з наживкою; snare: за скільки щось попадеться і як далеко треба відійти
export const MUTANT = { leap: [14, 22], psyRange: 26, psy: 4.5, cloud: 4.2, cloudTime: 14, pop: 34, fumes: 6, dig: 1.4, rip: 0.75, clod: [12, 19], crumb: [2, 4] }; // шкода стрибка, на скільки метрів тисне шептун і скільки забирає, хмара пухиря: радіус, секунди, удар, їдкість; жбурляч: секунд від нахилу до кидка (dig), за скільки до кидка вирвав брилу (rip), удар брили й грудки
// Радіація (radiation.js). gamma: частка променів у дозі; settle: як осідає пил; dustDose, innerDose: скільки додає за секунду повний пил чи повне нутро; breath: як вдихається; далі: що і як швидко змиває;
// dirtyHands: частка пилу, що йде в рот з їжею; water: скільки всередину дає вода з гарячого місця; weakAt: з якої дози слабшає кровотворення; drop: крові на пробу; cell, chance, spot: плями (острів, Зона), їхній радіус; trail: «Рудий слід»: довжина, пів ширини, фон; aura: метрів довкола мутанта
export const RAD = { gamma: 0.7, settle: 1.15, dustDose: 0.34, dustFade: 0.02, rain: 0.45, wade: 2.2, breath: 0.95, innerDose: 0.36, innerFade: 0.035, bind: 0.75, dirtyHands: 0.07, water: 60, weakAt: 30, drop: 1.5, cell: [175, 300], chance: [0.34, 0.2], spot: [8, 22], trail: [4600, 420, 0.24], aura: 8 };
// Мутовані звірі (beasts.js). keen: у скільки разів далі сліпий чує кроки; rage: як лютує, коли здоров'я менше rageAt; plate: що лишається від удару в лоб; shell: що лишається від удару в панцир, soft: у роззявлену пащу; wind, ram, gasp: секунд рикає, мчить, хапає повітря; голки: здалеку, як часто, швидкість, удар; odds: шанс стада на гарячій ділянці й деінде; isle: скільки гуртів на острові
export const BEAST = { keen: 3, rage: 1.3, rageAt: 0.45, plate: 0.35, shell: 0.28, soft: 1.5, wind: 0.75, ram: 1.7, gasp: 2.4, ramEvery: [1.5, 3], quillFar: 17, quillEvery: [2.2, 3.6], quillSpeed: 19, quill: [5, 9], odds: [0.7, 0.05], isle: 3 };
// Випадкові події (happenings.js). first, every: секунд до першої й між подіями; far, close: за скільки метрів від гравця; haven, home: не ближче до безпечних зон і домів; hours: ігрових годин до прибирання; relic: шанс артефакту в супутнику; thanks: повага Ріфтерів за порятунок
export const HAPPEN = { first: [260, 460], every: [420, 840], far: [150, 300], close: [95, 130], haven: 190, home: 170, hours: 11, relic: 0.35, thanks: 12 };
// Навички (skills.js). base, curve: досвід на рівень l це base × l^curve; keep: частка після смерті; gain: найбільший вплив на десятому рівні; xp: скільки дає одна справа; sneakBy: як близько має бути ворог
export const SKILL = { base: 16, curve: 1.8, keep: 0.65, sneakBy: 24, gain: { spread: 0.65, kick: 0.6, reload: 0.5, jam: 0.8, wrench: 0.6, care: 1, craft: 0.5, medic: 0.6, last: 1, mend: 30, seen: 0.5, step: 0.65, stab: 2,
  drain: 0.55, wind: 1, thrift: 0.4, blow: 1, tire: 0.6, load: 0.85, fuel: 0.45, crash: 0.65, skin: 0.65, trophy: 0.8, bite: 0.6, pluck: 0.6, yield: 0.8, pick: 0.65, snap: 0.75, dish: 0.6 },
  // вміння: skull і hip множники, spare шанс заощадити, regen здоров'я за секунду, second [сили, перерва], stagger секунд, thick частка удару, full годин без голоду
  perk: { skull: 1.33, hip: 0.5, spare: 0.5, regen: 2, blood: 3, second: [50, 90], stagger: 1.5, thick: 0.75, tasty: [30, 8], full: 600 }, xp: { hit: 5, head: 11, wrench: 12, care: 9, service: 22, craft: 0.7, med: 11, sneak: 0.9, stab: 16, run: 0.16, blow: 4, road: 0.012, skin: 14, fish: 12, pluck: 3, reap: 6, pick: 16, fail: 4, meal: 5 } };
// Власний дім (base.js). area: найбільша будівля, м²; yard: на скільки метрів навколо хати можна будувати; reach: як далеко сягає погляд; door, gate: найширший проріз; most: речей на дім; chest: сітка скрині; tank, burn: пальне генератора, літрів і літрів за ігрову годину; calm: не ближче цього з'являються зомбі; back: гніздо звуків
/** Двері будівель: частка зачинених спершу, як далеко дістати, як голосно, раз на скільки секунд грюкає зомбі й скільки шкодить стулці. */
/* Вікна (windows.js): w і h: які завширшки й заввишки мають стулки, swing: на скільки радіан відчиняються, noise: як далеко чути */
export const WINDOWS = { swing: 1.5, w: [0.55, 3.2], h: 1.9, noise: 5 };
/* Ремонт меблів удома (refurbish.js): need: на одну частку, per: скільки м³ матеріалу в частці, most: щонайбільше часток, lift, time і each: секунди */
export const MENDING = { wood: { need: { board: 1, nails: 3 }, per: 0.06, most: 4 }, metal: { need: { scrap: 1, nails: 2 }, per: 0.025, most: 3 }, concrete: { need: { glue: 1 }, per: 0.02, most: 1 }, lift: 1.5, time: 2.5, each: 1, reach: 2.4, noise: 14, xp: 5,
  tools: ['hammer', 'crowbar', 'axe'], parts: { bed: { cloth: 2, spring: 1 }, sofa: { cloth: 3, spring: 2 }, armchair: { cloth: 2, spring: 1 }, cot: { cloth: 1 }, medbed: { cloth: 1 }, crib: { cloth: 1 }, gurney: { cloth: 1 }, tv: { circuit: 1, wire: 2 }, fridge: { wire: 2 }, washer: { wire: 2, spring: 1 }, console: { circuit: 2, wire: 3 }, lamp: { wire: 1 }, piano: { wire: 3 } } } /* parts: що ще лишається з розібраного */;
export const DOORS = { swing: 1.62, case: 0.045, shut: 0.5, reach: 2.3, noise: 7, knock: 0.95, claw: [22, 38] };
export const BASE = { area: 420, yard: 24, reach: 2.8, door: 1.75, gate: 5.6, most: 90, chest: [10, 9], tank: 40, burn: 0.9, calm: 9, take: 2.6 };
// Охоронний пристрій і кодові замки (guard.js). ring: на скільки метрів навколо хати територія; room: те саме для квартири; near: коли господар дізнається про чужого, tell: не частіше ніж раз на стільки секунд; tries, wait: спроб і секунд блокування; noise: як голосно кричить замок
export const GUARD = { ring: 6, room: 0.1, near: 5, tell: 60, tries: 3, wait: 30, noise: 30 };
// Сигналізація авто (carlock.js). range: метрів від брелка, near: від господаря без брелка; siren: секунд, noise: на скільки метрів чути, find: сигнал «де ти»; time: секунд на встановлення; idle: скільки секунд двигун крутиться без водія, burn: літрів за секунду, warm: скільки тепла за секунду прогріває салон; sky: частка неба крізь салон [зачинено, вікна відчинені]; shut: на якій швидкості кришки самі зачиняються
export const ALARM = { range: 120, page: 2,  near: 4, siren: 25, noise: 95, find: 30, time: 9, idle: 300, burn: 0.004, warm: 0.12, sky: [0.4, 0.65], shut: 6 };
// Салон авто. horn: скільки секунд тримається сигнал, hornNoise: на скільки метрів його чують зомбі; near + гучність × loud: на скільки метрів чути магнітолу, shut: частка крізь зачинені вікна, lure: частка цієї відстані для зомбі, every: як часто вони її чують; news: секунд між вістями
/** Вода й мастило в авто: water, oil літрів у середнього авто; oilLife, waterLife: на скільки секунд їзди на повному газі вистачає; low, dry: з якої частки гріється й зношується; hot, boil, cool: межі нагріву; calm, rise: як швидко холоне й перегрівається. */
export const FLUID = { water: 7, oil: 4, unit: 0.5, bottle: 0.5, rate: { water: 1.5, oil: 1, fuel: 3 }, tilt: 0.7, cap: 1.3, clamp: 1.8, lid: 0.9, reach: 2.7, aim: 0.17, spill: 6, splash: 0.03, oilLife: 5400, waterLife: 7200, leak: 4, low: 0.35, dry: 0.12, wear: 0.5, hot: 1.3, boil: 1.65, cool: 0.9, calm: 80, rise: 110, harm: 6, plug: 240, pass: 0.12 }; // plug: секунд на повний заряд електромобіля, pass: яку частку батареї дає акумулятор з рук
/** Житлова будка «Чумака» (camper.js). Заряд акумулятора 0..1 за секунду: charge від двигуна чи генератора, fridge, light, heater, stove скільки беруть; genFuel: літрів за секунду, genNoise: на скільки метрів чути генератор; tank: порцій води, rain: порцій за секунду зливи, sip, drink: ковток з крана; heat: градусів від обігрівача, sky: частка неба крізь стіни; pace: хода проти звичайної; leak: шанс, що куля крізь стінку когось зачепить. */
export const CAMPER = { charge: 1 / 420, fridge: 1 / 7200, light: 1 / 9000, heater: 1 / 2400, stove: 1 / 1200, genFuel: 0.004, genNoise: 32, tank: 40, rain: 0.02, bottle: 2, sip: 1, drink: 20, wash: 40, heat: 13, sky: 0.12, pace: 0.62, reach: 2.1, leak: 0.12 };
/**
 * Бронетранспортери (apc.js). gun: автоматична гармата башти: rate секунд між пострілами, belt снарядів у стрічці, slew на скільки радіанів за секунду повертається башта, hot нагрів за постріл, cool холоне за секунду, load секунд на нову стрічку, use заряд батареї за секунду, noise метрів;
 * smoke: скільки гранат у касетах (tubes), скільки летить за раз (salvo), на скільки метрів (far), розкид (arc), затримка між залпами (wait), секунд на одну гранату в касету (load).
 * arm: дістає на reach метрів, speed швидкість кисті, grip: як близько до знахідки, grab секунд тягти з живого зсуву й з того, що вщух (still), see: на скільки метрів прилад чує знахідку під землею, use заряд за секунду.
 * lab: time секунд на вивчення, use заряд за все; raw, curse, leak: на яку частку слабшає шкода вивченої знахідки, gain: у скільки разів дорожчає.
 */
export const APC = {
  gun: { rate: 0.28, belt: 60, slew: 1.5, spread: 0.22, hot: 0.07, cool: 0.12, load: 7, use: 1 / 5400, noise: 190, damage: 150, speed: 950, range: 420 }, smoke: { tubes: 6, salvo: 3, far: 11, arc: 0.75, wait: 1.2, load: 1.5 },
  arm: { reach: 7, speed: 2.6, grip: 0.8, grab: 6.5, still: 2, see: 14, use: 1 / 1500 }, lab: { time: 20, use: 0.05, raw: 0.5, curse: 0.5, leak: 0.7, gain: 1.6 },
};
/** Голос онлайн: near і over: на скільки метрів чути живий голос і чужу рацію; radio: доки рацію чути чисто і де вона замовкає; noise: як далеко голос чують зомбі (тихо, криком); gate: поріг для розмови без клавіші; lag: запас проти ривків мережі, с. */
export const VOICE = { near: 48, over: 16, radio: [4500, 11000], noise: [5, 34], gate: 0.09, lag: 0.1, tap: 260 };
// left: скільки секунд двигун крутиться після того, як водій вийшов (доки є пальне). Акумулятор: gain заряд за секунду з двигуном, start за один запуск, low: менше не заведеться, drain: розряд за секунду без двигуна
export const BATTERY = { gain: 0.0025, start: 0.015, low: 0.06, drain: { radio: 0.00006, lights: 0.0007, high: 0.0011, dome: 0.00012, blink: 0.0002, siren: 0.0006, horn: 0.0012 } };
export const CABIN = { left: 36000, horn: 8, hornNoise: 110, wail: 240, near: 8, loud: 12, shut: 0.55, lure: 0.6, every: 1.5, news: 13, track: 200, queue: 40 };
export const HUNT = { snare: [200, 480], away: 16, luck: 0.75, wear: 0.3 };
// Риболовля. bite: секунд до клювання, bait і float: множники від наживки й поплавця; calm, run: скільки секунд риба йде спокійно й скільки рветься; reel: метрів за секунду; breath: скільки сил у риби;
// slack: скільки можна не підмотувати; snap: скільки волосіні забирає обрив, wear, wearKg: знос за кожну рибу; net: до якої відстані риба сама йде в садок; trap: секунд, поки верша наловить
export const FISHING = { bite: [9, 26], bait: 0.45, float: 1.6, window: 1.3, lure: 0.55, snag: 0.05, calm: [1.6, 3.6], run: [0.8, 1.9], reel: 1.25, reach: 22, breath: 9, slack: 3.2, snap: 34, wear: 2.5, wearKg: 5, rod: 7, rodCatch: 0.6, net: 6, trap: [220, 460], trapWear: 14 };
// Сон: годин щонайбільше вдень, коли вставати, за годину: голод, спрага, здоров'я, кров; quiet: зомбі ближче не дадуть заснути
/** Дроти: len довжина подовжувача, aim як близько до вилки треба дивитися, gen скільки ват тягне генератор, далі хто скільки бере. */
export const WIRE = { len: 16, aim: 0.09, gen: 3000, car: 2200, charger: 300, fridge: 150, bulb: 60 };
/** Побут: charge і fridge частка заряду за ігрову годину, gas секунд горить балон, cooler: у сумці-холодильнику їжа старіє вдвічі повільніше, rest: сидячи сили вертаються швидше, очі над сидінням. */
export const HOUSE = { charge: 0.25, fridge: 0.022, gas: 2700, flame: 60, cooler: 0.5, rest: 1.8, sitEye: 0.72, lieEye: 0.24 };
export const SLEEP = { nap: 3, wake: 6.5, food: 2.4, water: 3.1, hp: 7, blood: 4, quiet: 35, fall: 4.5, beds: ['bed', 'cot', 'medbed', 'sofa', 'mattress', 'gurney'] };
// Куди сягає рука по гілки й каміння: скільки дає один кущ чи камінь, за скільки секунд відростає (знаходиться) знову
export const FORAGE = { bush: { item: 'stick', n: 1, max: 3, time: 1.7 }, rock: { item: 'stone', n: 2, max: 10, time: 1.5 }, appletree: { item: 'apple', n: 2, max: 8, time: 1.4 }, peartree: { item: 'pear', n: 2, max: 8, time: 1.4 }, cherrytree: { item: 'cherry', n: 5, max: 20, time: 1.6 }, plumtree: { item: 'plum', n: 4, max: 16, time: 1.5 }, wild: 1.3, regrow: 1800 };
// Город: gap: метрів між рослинами; dry: за скільки ігрових годин висихає полита грядка; thirsty: як росте на сухому; fed: множник від добрива; jug: скільки вологи дає порція води
export const GARDEN = { gap: 0.62, dry: 9, thirsty: 0.22, fed: 1.4, jug: 0.5 };

/*
 * Матеріали. hard: наскільки мнуть кузов; bounce: відскок; pierce: яка частка сили кулі лишається після пробиття (0: не пробити).
 * Міцність речі = матеріал × об'єм: tough: кДж удару на 1 м³, hp: запас проти куль і зброї на 1 м³,
 * guard: слабші за це удари не шкодять зовсім (кулаки 18, ніж 36, АК 44, сокира 58, гвинтівка 115).
 */
export const MATTER = {
  concrete: { hard: 1.15, bounce: 0.1, pierce: 0, tough: 400, hp: 8000, guard: 50 }, brick: { hard: 1.05, bounce: 0.1, pierce: 0, tough: 300, hp: 6000, guard: 40 }, metal: { hard: 0.95, bounce: 0.2, pierce: 0, tough: 250, hp: 40000, guard: 25 },
  wood: { hard: 0.8, bounce: 0.15, pierce: 0.6, tough: 100, hp: 1600, guard: 6 }, glass: { hard: 0.1, bounce: 0, pierce: 0.95, tough: 0, hp: 1, guard: 0 }, hay: { hard: 0.2, bounce: 0.03, pierce: 0.3, tough: 4, hp: 200, guard: 0 },
  sand: { hard: 0.55, bounce: 0.02, pierce: 0, tough: 40, hp: 2500, guard: 10 }, rubber: { hard: 0.35, bounce: 0.45, pierce: 0, tough: 12, hp: 4000, guard: 30 },
};
/*
 * Що ламається: усе, крім будівель, а в будівлях двері й вікна. vol: об'єм самого матеріалу в м³ (бочка порожня, тож мала),
 * noise: як далеко чути; soft: [радіус, висота] для речей, крізь які можна пройти. Дерева, каміння й бетонні секції рахують об'єм за розміром.
 */
// Сховища. empty: шанс, що порожньо, stuffed: чи є щось у знайденій переносній скрині, spill: чи висиплеться щось із розбитої, яку не відчиняли
export const BOXES = { empty: 0.3, stuffed: 0.6, spill: 0.5, reach: 2.2, mat: { toolchest: 'metal', dumpster: 'metal', seabox: 'metal', safe: 'metal', drum: 'rubber', waterpump: 'metal' } };
// Крани в будинках: частка сухих і тих, де вода іржава й брудна; sip: скільки води за раз
export const TAP = { dry: 0.15, dirty: 0.35, sip: 20 };
export const BREAK = {
  labdoor: { mat: 'metal', vol: 60, noise: 50 }, labcode: { mat: 'metal', vol: 90, noise: 50 }, labpower: { mat: 'metal', vol: 60, noise: 40 },
  chest: { mat: 'wood', vol: 0.09, noise: 22 }, nightstand: { mat: 'wood', vol: 0.03, noise: 16 }, ammobox: { mat: 'wood', vol: 0.07, noise: 22 }, toolchest: { mat: 'metal', vol: 0.03, noise: 28 }, drum: { mat: 'rubber', vol: 0.03, noise: 20 }, dumpster: { mat: 'metal', vol: 0.12, noise: 34 }, seabox: { mat: 'metal', vol: 3, noise: 60 }, rainbarrel: { mat: 'metal', vol: 0.02, noise: 26 }, waterpump: { mat: 'metal', vol: 0.06, noise: 30 },
  pane: { mat: 'glass', vol: 0.01, noise: 24 }, door: { mat: 'wood', vol: 0.11, noise: 26 },
  fence: { mat: 'wood', vol: 0.03, noise: 22 }, wall: { mat: 'concrete', vol: 1, noise: 60 }, pole: { mat: 'wood', vol: 0.6, noise: 45 }, tree: { mat: 'wood', vol: 0.75, noise: 45 }, bush: { mat: 'wood', vol: 0.012, noise: 8, tender: true, soft: [0.5, 0.8] }, rock: { mat: 'concrete', vol: 2.7, noise: 50, soft: [0.8, 0.7] }, well: { mat: 'concrete', vol: 0.6, noise: 50 },
  crate: { mat: 'wood', vol: 0.05, noise: 22 }, table: { mat: 'wood', vol: 0.05, noise: 18 }, chair: { mat: 'wood', vol: 0.012, noise: 14, soft: [0.24, 0.9] }, shelf: { mat: 'wood', vol: 0.07, noise: 20 }, bed: { mat: 'wood', vol: 0.1, noise: 18 }, wardrobe: { mat: 'wood', vol: 0.14, noise: 24 }, sofa: { mat: 'wood', vol: 0.12, noise: 16 }, workbench: { mat: 'wood', vol: 0.12, noise: 20 }, counter: { mat: 'wood', vol: 0.2, noise: 22 }, bench: { mat: 'wood', vol: 0.04, noise: 18, soft: [0.5, 0.75] }, woodpile: { mat: 'wood', vol: 0.8, noise: 24 }, junk: { mat: 'wood', vol: 0.015, noise: 12, soft: [0.5, 0.25] }, boat: { mat: 'wood', vol: 0.3, noise: 24, soft: [0.8, 0.6] }, tower: { mat: 'wood', vol: 1.3, noise: 60 },
  // Побут і установи
  cot: { mat: 'metal', vol: 0.02, noise: 20 }, medbed: { mat: 'metal', vol: 0.02, noise: 20 }, crib: { mat: 'metal', vol: 0.006, noise: 16 }, gurney: { mat: 'metal', vol: 0.012, noise: 20 }, surgery: { mat: 'metal', vol: 0.05, noise: 26 }, sideboard: { mat: 'wood', vol: 0.2, noise: 26 }, armchair: { mat: 'wood', vol: 0.07, noise: 14 }, desk: { mat: 'wood', vol: 0.05, noise: 18 }, cabinet: { mat: 'wood', vol: 0.09, noise: 22 }, kitchen: { mat: 'wood', vol: 0.1, noise: 22 }, piano: { mat: 'wood', vol: 0.4, noise: 40 },
  sink: { mat: 'concrete', vol: 0.012, noise: 22 }, toilet: { mat: 'concrete', vol: 0.012, noise: 22 }, bath: { mat: 'metal', vol: 0.05, noise: 30 }, washer: { mat: 'metal', vol: 0.02, noise: 24 }, safe: { mat: 'metal', vol: 0.3, noise: 40 }, console: { mat: 'metal', vol: 0.05, noise: 28 }, barstand: { mat: 'wood', vol: 0.4, noise: 24 },
  barrel: { mat: 'metal', vol: 0.004, noise: 34 }, bin: { mat: 'metal', vol: 0.002, noise: 26 }, stove: { mat: 'metal', vol: 0.03, noise: 26 }, fridge: { mat: 'metal', vol: 0.03, noise: 26 }, tv: { mat: 'metal', vol: 0.006, noise: 22 }, locker: { mat: 'metal', vol: 0.02, noise: 28 }, lamp: { mat: 'metal', vol: 0.001, noise: 14, soft: [0.16, 1.6] }, pump: { mat: 'metal', vol: 0.06, noise: 40 }, wreck: { mat: 'metal', vol: 1, noise: 60 },
  hay: { mat: 'hay', vol: 1.4, noise: 8 }, hayroll: { mat: 'hay', vol: 2.8, noise: 10 }, tyres: { mat: 'rubber', vol: 0.12, noise: 12 }, sandbags: { mat: 'sand', vol: 1.5, noise: 14 },
};
/* Пошкодження авто: from: швидкість удару (м/с), з якої лишаються вм'ятини; depth: метрів на 1 м/с; решта: пороги для деталей. */
export const CRASH = { from: 2.5, depth: 0.021, maxDepth: 0.5, dents: 16, holes: 24, lamp: 4, mirror: 3, window: 10, bumperLoose: 5, bumperOff: 9, hoodUp: 7, hoodOff: 14, windshield: 9.5, tyre: 9, bend: 8, doorOff: 13, flatDrop: 0.075, pane: 90, web: [14, 6] };
// Зомбі й звірі б'ють по авто: скільки ударів (за шкодою) тримають вікно й двері, найглибша вм'ятина, частка шкоди двигуну, шанс тріснути лобовому
/** Броньоване авто (armor у VEHICLES): скільки шкоди витримує бокова чи задня шибка, у скільки разів довше її б'ють зомбі й частка куль по салону, що дістають людей за бронею. */
// Що дає клас авто («Простий», «Робочий», «Міський», «Потужний», «Топ»). sturdy: у скільки разів менше шкодять удари, кулі й зомбі; glass: у скільки разів довше тримає скло; tyre: скільки шкоди від куль тримає шина (0: пробиває перша); kerb: наскільки сильніший удар потрібен, щоб пробити колесо; mine: шанс, що міна зніме колесо; slots: найбільше місць обвісу (скрині, запаски, зброя; запаска й скриня на одному місці рахуються разом), «Топ» без межі
export const CLASS = { sturdy: [1.6, 2.2, 1.85, 2.6, 4], glass: [1, 1, 1, 1.3, 1.8], tyre: [0, 0, 0, 45, 150], kerb: [1, 1, 1, 1.15, 1.5], mine: [0.5, 0.5, 0.5, 0.4, 0.2], slots: [2, 3, 3, 4, Infinity] };
export const ARMOR = { glass: 650, maul: 6, leak: 0.06 };
export const MAUL = { glass: 65, door: 130, dent: 0.075, motor: 0.3, front: 0.25 };

/** Пори року: days ігрових діб у році, settle і melt: як швидко лягає й тане сніг. */
export const YEAR = { days: 20, settle: 0.0055, melt: 0.00035, grip: 0.42 };
/** Гроза: gap секунд між ударами, near частка близьких, r і damage для тих, хто стоїть поруч. */
export const BOLT = { gap: [5, 22], near: 0.07, r: 5, damage: 70, burn: 24, noise: 90 };
/** Погода: звично ясно, раз на добу (chance) буває щось інше: last ігрових годин, odds що саме в яку пору року. Розклад рахує planWeather у weather.js. */
export const WEATHER = {
  last: [2, 5], chance: { summer: 0.5, autumn: 0.8, winter: 0.7, spring: 0.65 },
  odds: { summer: { rain: 4, thunder: 4, wind: 1.2, fog: 0.6 }, autumn: { rain: 5, fog: 4, wind: 3, thunder: 0.4 }, winter: { rain: 5, blizzard: 3.5, fog: 1.2, wind: 1 }, spring: { rain: 5, fog: 2.5, wind: 2, thunder: 1.5 } },
};
// Від сходу (dawn) до заходу (dusk) минає справжня година, ніч триває пів години: day і night це секунди на ігрову годину. Сонце на небі (sunAngle) іде за тими ж числами. secondsPerHour: середнє за добу, для строків у годинах
export const TIME = { startHour: 9, dawn: 5.5, dusk: 20.5 };
TIME.day = 3600 / (TIME.dusk - TIME.dawn); TIME.night = 1800 / (24 - TIME.dusk + TIME.dawn);
/** Кут сонця: 0 схід, PI/2 полудень, PI захід, далі під землею. */
export const sunAngle = (h) => (h >= TIME.dawn && h < TIME.dusk ? (h - TIME.dawn) / (TIME.dusk - TIME.dawn) : 1 + (h - TIME.dusk + 24) % 24 / (24 - TIME.dusk + TIME.dawn)) * Math.PI;
TIME.secondsPerHour = ((TIME.dusk - TIME.dawn) * TIME.day + (24 - TIME.dusk + TIME.dawn) * TIME.night) / 24;
/** Скільки справжніх секунд триває ця ігрова година. */
export const hourLength = (h) => (h >= TIME.dawn && h < TIME.dusk ? TIME.day : TIME.night);
/** Скільки ігрових годин минає за стільки справжніх (без сну). */
export const realHours = (n) => n * 3600 * 24 / ((TIME.dusk - TIME.dawn) * TIME.day + (24 - TIME.dusk + TIME.dawn) * TIME.night);
/** Забране й спорожнені сховища наповнюються знову за годину справжнього часу; back: не ближче до гравця, ніж на стільки метрів. */
export const LOOT = { spotChance: 0.6, respawnEvery: 25, safeDistance: 70, zoneChance: 0.3, zoneHours: realHours(1), boxHours: realHours(1), back: 14 };
// Велика мапа: ближні ділянки (у клітинках від гравця), скільки зомбі тримати водночас, на якій частці ділянок ходить орда, з якої відстані звірів прибирати
export const ZONE_LIFE = { active: 1, zombies: 80, horde: 0.07, herdLost: 460 };
/** Пастки (traps.js), секунд: set, wire скільки ставити, own, off знімати свою й чужу, wait коли насторожиться, fuse запал розтяжки, rest пауза сигналки, free розтиснути капкан, hold скільки він тримає зомбі; bite, maim, beast шкода гравцеві, зомбі, звірові, bone шанс перелому; cans, heard, seen, scan метрів; wary частка людей Зони, що помічають пастку. */
export const TRAP = { set: 3.4, wire: 4.2, own: 2, off: 5.5, wait: 2.5, fuse: 0.65, rest: 5, free: 4.5, hold: 9, bite: 24, maim: 60, beast: 85, bone: 0.35, cans: 34, heard: 170, seen: 400, scan: 7.5, wary: 0.5 };
/** Легкий транспорт (rides.js). bikes, boats: шанс на ділянці з хатами чи берегом; moto, motor: яка частка з двигуном; fall: від якої швидкості удару вилітаєш із сідла, hurt: шкода за кожен м/с понад це. */
/** Буксирування (tow.js). rope: довжина троса, cable: троса лебідки, reel: м/с намотування, hold і pull: найбільше прискорення від троса й лебідки, strain: секунд до перегріву, drain: частка заряду за секунду без двигуна, free: як швидко витягує з багна, shaft: від дишла до осі причепа, reach: звідки чіпляється, fold: найбільший злам, empty і thing: вага порожнього причепа й однієї речі, cart: хода з причепом. */
export const TOW = { rope: 4.6, cable: 26, reel: 0.75, hold: 30, pull: 13, strain: 5, drain: 0.0035, noise: 34, free: 0.7, shaft: 1.95, reach: 2.4, fold: 1.2, empty: 260, thing: 14, cart: 0.62,
  shove: 1150, brisk: 1.7, sweat: 3.5 }; // shove: сила, з якою людина штовхає авто, Н; brisk: до якої швидкості, м/с; sweat: витрата сил за секунду
/**
 * Гелікоптер (heli.js). rotor: радіус гвинта, warm: скільки секунд розкручується, up і fall: найбільша швидкість підйому й спуску, tilt і brake: нахил на W і S, turn: поворот на місці, ceil: де рідшає повітря й стеля,
 * wind: найсильніший вітер м/с, soft: швидкість м'якої посадки, burn: літрів за секунду, noise: як далеко чути, boom: шкода екіпажу від вибуху, cover: яку частку куль бере на себе кабіна, back: через скільки ігрових годин замість згорілої машини стоїть інша, pads: де стоять [x, z, поворот].
 */
export const HELI = { rotor: 4.6, warm: 8, up: 7, fall: 6.5, tilt: 0.42, brake: 0.3, turn: 1.25, ceil: [480, 640], wind: 11, soft: 2.7, burn: 0.085, noise: 190, boom: 160, cover: 0.6, back: 72, pads: [[871, 9250, 0.6], [-2593, 1531, 1.57], [-5502, 1844, 0], [-6392, -8840, 2.4]], drag: 1, most: 1.5, nimble: 1, tough: 1, over: 12 }; // over: на скільки метрів над пагорбами тримається машина з утриманням висоти
/**
 * Середній транспортний гелікоптер «Хрущ»: ті самі числа, але повільніший, млявіший і міцніший. drag опір повітря, most найбільша тяга, nimble як швидко слухається, tough яка частка шкоди доходить.
 * rare: шанс, що на майданчику справді стоїть машина; back: через скільки ігрових годин кидок повторять. belt: набоїв у стрічці, gun: бортовий кулемет (arc: на скільки радіанів повертається від борту, up і down: угору й униз, hot: нагрів за постріл).
 */
export const CARRIER = { ...HELI, rotor: 7.4, warm: 12, up: 5.2, fall: 5.5, tilt: 0.34, brake: 0.24, turn: 0.8, soft: 3.1, burn: 0.2, noise: 250, boom: 170, cover: 0.75, drag: 1.3, most: 1.32, nimble: 0.58, tough: 0.42, rare: 0.35, belt: 200, gun: { arc: 1.05, up: 0.35, down: 0.9, rate: 0.086, spread: 0.5, hot: 0.017, cool: 0.22, load: 5 }, pads: [[-2588, 1452, 0], [-5605, 1889, 1.57], [-3497, -7189, 0]] };
/**
 * Важкий вантажний гелікоптер «Рогач»: ще повільніший і міцніший. heft: скільки найбільшої тяги з'їдає кожна тонна вантажу, lag: на скільки млявішим робить, ramp: секунд на рампу.
 * rare, back: як у «Хруща», але на всю Зону щонайбільше один.
 */
export const HAULER = { ...HELI, rotor: 10.6, warm: 17, up: 4.2, fall: 4.8, tilt: 0.28, brake: 0.2, turn: 0.55, soft: 3.3, burn: 0.34, noise: 300, boom: 180, cover: 0.85, drag: 1.45, most: 1.34, nimble: 0.42, tough: 0.26, heft: 0.018, lag: 0.03, ramp: 3.2, rare: 0.4, back: 96, pads: [[-2704, 1556, -0.79], [-11348, -4942, 0.39]] };
/**
 * Бойовий гелікоптер «Ґедзь»: швидший за «Хруща», міцніший за «Бабку», два турельні кулемети в дверях і ракети. Числа й рідкість як у «Рогача»: один на всю Зону.
 * ROCKETS: pod ракет у блоці, rate секунд між пусками, speed м/с, fall як провисає, fuse скільки летить, spread розкид у градусах, side, up, down на скільки радіанів блок повертається за поглядом, load секунд на ракету.
 */
export const GUNSHIP = { ...HELI, rotor: 6.4, warm: 10, up: 6.2, fall: 6, tilt: 0.4, brake: 0.28, turn: 1, soft: 3, burn: 0.16, noise: 230, boom: 170, cover: 0.8, drag: 1.1, most: 1.42, nimble: 0.8, tough: 0.45, rare: 0.3, back: 96, belt: 200, gun: CARRIER.gun, pads: [[6288, -3206, 0.8], [-5472, 1854, 0], [-9699, 2907, 1.57]] };
export const ROCKETS = { pod: 19, rate: 0.24, speed: 150, fall: 3, fuse: 5, spread: 0.8, side: 0.14, up: 0.1, down: 0.42, load: 0.3, noise: 150 };
export const RIDE = { trailer: 0.24,  bikes: 0.34, moto: 0.36, boats: 0.9, motor: 0.3, fall: 6.5, hurt: 4.2 };
/**
 * Люди Зони. sight: наскільки далеко бачать гравця вдень, shout: на яку відстань загін чує своїх, damage: частка шкоди набою, що дістається гравцеві, aim: скільки секунд ціляться до першого пострілу,
 * lose: за скільки секунд гублять слід, enemy: нижче цього ставлення угруповання стріляє, *Rep: як міняють ставлення поранення, вбивство й убивство їхнього ворога,
 * ambush, roam: шанс засідки й мандрівного загону на ділянці за день, back: через скільки ігрових годин замість загиблого приходить інший.
 */
export const PEOPLE = { sight: 85, active: 190, shout: 55, hp: [90, 125], damage: 0.42, bleed: 0.3, aim: 0.7, lose: 16, enemy: -20, hurtRep: 6, killRep: 25, thankRep: 3, ambush: 0.055, roam: 0.06, back: 14 };
/** Завдання. most: скільки можна взяти разом, hours: ігрових годин на виконання. */
/** Гравці між собою: ask відстань запрошення, wait секунд на відповідь, count відлік дуелі, ring радіус дуелі, mercy здоров'я після програшу, wound множник шкоди від гравця, head межа влучання в голову, near де справа одного рахується гурту, cut частка плати за спільне завдання. */
export const MATES = { ask: 14, wait: 30, count: 5, ring: 70, mercy: 25, wound: 0.75, head: 95, bleed: 0.45, team: 6, tasks: 5, near: 250, cut: 0.7 };
export const TASKS = { root: 1.8, most: 5, hours: 72, daily: 3 };
/** Безпечні зони: охорона стріляє по зомбі за reach метрів, хибить кожен третій раз; push: на скільки метрів углиб межа ще відпихає зомбі. */
/** Пост на КПП: за скільки метрів попереджають і де вже червона межа, скільки секунд на роздуми, як часто перевіряють, стрільба вартових, час ходу стулки й стріли. */
export const POST = { warn: 32, red: 17, near: 15, grace: 7, leave: 45, again: 14, every: 0.2, reach: 62, aim: [0.8, 1.7], hit: 0.5, damage: [15, 26], gate: 4.5, boom: 1.6 };
export const HAVEN = { reach: 52, rim: 20, aim: [0.7, 1.5], hit: 0.66, damage: 60, push: 4, scold: 2.5, seen: 230, bank: [10, 7], vault: [10, 12] };
/**
 * Торгівля в купонах. sell: яку частку ціни дає торговець, buy: скільки просить; [для новачка, для свого]. trust: на скільки купонів наторгувати, щоб стати своїм.
 * want: у скільки разів дорожче беруть те, що сьогодні потрібне. Після будь-яких змін продаж має лишатися дешевшим за купівлю (є тест).
 */
export const TRADE = { fob: 180, gas: 60, sell: [0.45, 0.55], buy: [1.25, 1.1], odd: 0.3, trust: 20000, want: 1.7, wants: 3, reach: 3.7, grudge: 1, fix: 0.95, fuel: 6, car: 9, heal: 25, wash: 30, purge: 9, meal: 45, back: 40 };

// Посадка в авто й вихід (seats.js), секунди. time: сісти чи встати; shut: двері зачиняться за сидячим; wait: скільки вони чекають відчинені зсередини; leap: за скільки повторити E, щоб вистрибнути на ходу.
export const SEATS = { time: 0.95, jump: 0.5, coast: 14, pace: 0.6 }; // jump: стрибок на ходу, coast: скільки секунд покинуте на ходу авто ще котиться; pace: яка частка звичайного кроку в проході автобуса

/**
 * Життя Зони (war.js) і тактика (tactics.js). groups: скільки загонів якої сторони ходить мапою; pace: м/с на марші; show, hide: з якої відстані до гравця загін стає живими людьми і коли знову згортається;
 * meet: на якій відстані вороги далеко від гравців сходяться в бій; every: секунд між кроками далекого життя; trip: метрів, як далеко зазвичай ходять; raid: шанс, що вільний загін піде брати табір; grow: ігрових годин на одного новобранця;
 * wait: ігрових годин, скільки порожній табір чекає господаря; look: скільки місць оглядає людина, шукаючи укриття; join: яке ставлення треба, щоб узяли до загону; pay: купонів на день своєму, ranks: за скільки спільних справ росте звання.
 */
export const WAR = { groups: { loner: 24, bandit: 15, order: 13, free: 10, liq: 11, inst: 6, merid: 8, stone: 5, tuty: 6 }, size: { loner: [1, 3], bandit: [2, 4], order: [3, 5], free: [2, 5], liq: [3, 5], inst: [2, 3], merid: [3, 4], stone: [2, 4], tuty: [2, 3] }, pace: 1.7, show: 210, hide: 330, meet: 90, every: 1, trip: 4200, raid: 0.16, grow: 5, wait: 3, look: 22, news: 14, quit: -40, pay: [60, 110, 170, 240, 320], ranks: [0, 5, 15, 35, 70], vault: 1, off: 0.9, bonus: 0.12 };
/** Спірні точки після заграви (points.js). count скільки; ring радіус кола; take секунд самому, щоб узяти; gift ігрових годин між поповненнями ящика; pay купонів за звання; far з якої відстані загони йдуть на точку; go шанс; hold скільки годин стоять; rush скільки загонів рушає одразу. */
export const POINTS = { count: 3, ring: 12, take: 40, every: 0.5, gift: 5, pay: [80, 110, 150, 200, 260], rep: 4, far: 7000, go: 0.4, hold: [3, 7], rush: 5 };
/** Наймані загони «Меридіана» (war.js). bots скільки їх у Зоні, hours на скільки годин найм, rank з якого звання наймає гравець, cost і heart купонів (на точку; до Розлому), n людей, near з якої відстані підходять, rest годин між наймами. */
export const HIRE = { bots: 3, far: 11000, hours: 30, rank: 2, cost: 450, heart: 700, n: 4, near: [350, 520], rest: 8 };
/** Поліпшення в Інституті (tune.js). cost і звання (-1: вистачить довіри rep) за рівнем; find: з якого рівня треба ще й знахідку; hear, traps: скільки додає сканерові кожен рівень; seal, lead, slow: костюмові. */
export const TUNE = { max: 3, rep: 15, rank: [-1, 1, 3], cost: [300, 700, 1500], find: 2, hear: 0.22, traps: 0.3, seal: 0.05, lead: 0.035, slow: 0.01 };
/** Цілі загонів за лором (aims.js). far, near: з якої відстані сходяться до Розлому; sealAfter: ігрових годин після появи, коли Ліквідатори беруться його закрити; seal: скільки годин стоять; dive: скільки Ріфтери всередині; lost: шанс не повернутись одному; scent: звідки Діти Каменя чують Серце. */
export const AIMS = { far: 9000, near: 4500, sealAfter: 30, seal: 0.35, dive: [1.5, 3.5], lost: 0.3, scent: 2500 };
/** Завдання фракцій біля Розлому й супровід. ring: як близько стояти до порталу; foes: за скільки секунд приходять чужі й скільки їх; escort: [найближча, найдальша] точка, lag: як далеко можна відстати. rival: скільки довіри губиться у ворогів за кожну справу, floor: нижче якої вона без вступу не падає. */
export const DUTY = { ring: 15, foesAt: 12, foes: [3, 4], escort: [250, 1100], lag: 40, rival: 3, floor: -15, heartRep: 18 };

/* Підземні лабораторії й ЧАЕС (labplan.js, labs.js). back: ігрових годин, за скільки споруду знову заселено; power: скільки тримається струм; hum, doorNoise: на скільки метрів чути генератор і двері;
   red: яскравість аварійного світла без струму. */
/** Пірнання (dive.js). hold: на скільки секунд стане подиху; back: як швидко вертається; rise: м/с угору; drown: шкода за секунду без повітря; float: на скільки метрів ноги нижче поверхні, коли пливеш; lift: з якою швидкістю вода виштовхує. */
export const DIVE = { hold: 42, back: 30, rise: 1.5, float: 1.3, lift: 1.8, drown: 11, chill: 5 };
/** Колектор під Прип'яттю (tunnels.js). drain: за скільки ігрових годин насоси відкачують воду (і за скільки вона вертається). */
export const TUNNEL = { drain: 45 / TIME.secondsPerHour };
export const LABS = { back: 60, power: 600 / TIME.secondsPerHour, hum: 60, doorNoise: 14, red: 0.35 };

// Залізниця угруповань: show/hide де екіпаж стає живим, hop на якій швидкості ще можна залізти, stay ігрових годин на зупинці, back через скільки годин приганяють нову машину, hit шкода за метр на секунду
export const RAILWAY = { show: 330, hide: 400, speed: { drezyna: 11, train: 9 }, pull: 0.7, brake: 1.7, coast: 0.5, hop: 1.2, stay: 0.11, back: 8, hit: 13, toot: 0.03, hp: { drezyna: 160, train: 420 } };
// Господарство в таборах: lay яєць від курки за ігрову годину, eggs найбільше на курку, milk і bees за годину, breed через скільки годин прибуває голова, trust з якого ставлення беруть своє, theft і kill скільки коштує чуже
export const YARD = { show: 150, lay: 0.05, eggs: 1.5, milk: 0.1, bees: 0.05, honey: 3, breed: 14, trust: 15, theft: 4, kill: 14, hand: 4, sting: 7, time: { egg: 2.2, milk: 4.5, honey: 5 } };
