import { chargeWord } from '../sim/light.js';
import { traits } from '../sim/relics.js';
import { radWord } from '../sim/rift.js';
import { CAMP } from '../sim/config.js';
import { FIRE_LEVELS, burnRate, foodSlots, holdsWater, inside as liquid, maxFuel, modSlots } from '../sim/camp.js';
import { controls, gadgetState } from '../sim/gadgets.js';
import { ATT, GEAR, ITEMS, careTrouble, condWord, fitsAtt, freeSlot, partFor, quarters, weaponStats } from '../sim/items.js';
import { allItems, canPlace, cargoSize, hasItem, sizeOf } from '../sim/inventory.js';
import { BENCHES } from '../sim/benches.js';
import { wordFor } from '../sim/cooking.js';
import { CROPS } from '../sim/garden.js';
import { FISH, kgText, strength } from '../sim/fishing.js';
import { TAPS } from '../sim/boxes.js';
import { RACKS, rackFits } from '../sim/racks.js';
import { VEHICLES, carTrouble, slotsOf } from '../sim/vehicles.js';
import { combos, inHands, nearItems, takesPart } from '../sim/combine.js';
import { recipeButton } from './notebook-ui.js';
import { CATS, RECIPES, cargoCount, has } from '../sim/survival.js';
import { ILLS, MEDS, bloodName, illName, spoiled, stage } from '../sim/health.js';
import { JOBS, KINDS } from '../sim/zombies.js';
import { MODULES, TIERS, WEARABLES, guardOf, wornStats } from '../sim/wear.js';
import { Doll } from './doll.js';

let C = 42; // бік клітинки: на низькому екрані менша
const LEFT = ['head', 'face', 'body', 'hands', 'legs', 'feet'], RIGHT = ['shoulder', 'shoulder2', 'holster', 'melee', 'vest', 'back', 'waist'];
const BUILD = [['Двигун', ['engine', 'carb', 'gen', 'rad', 'battery', 'plug']], ['Кузов', ['hood', 'trunk', 'doorL', 'doorR', 'seat']], ['Колеса', ['wheel1', 'wheel2', 'wheel3', 'wheel4']]];
/** Що дає модуль, якщо цього не видно з чисел. */
const ABOUT = { stashnote: 'Прочитай: місце схованки з\'явиться на мапі й у журналі. Далі потрібна лопата', nvg1: 'N: увімкнути. Рівень 1: вузько й зернисто', nvg: 'N: увімкнути нічне бачення. Рівень 2', nvg3: 'N: увімкнути. Рівень 3: чотири трубки, широко й чисто', headset: 'Зомбі чутно за сотню метрів', filter: 'Маска захищає від отрути набагато краще', steelplate: 'Важка, але тримає довго', ceramic: 'Захищає найкраще, та швидше кришиться', softplate: 'Легкий, тримає слабше', leadcase: 'Знахідки всередині не діють і не фонять', bedroll: 'Під рюкзак. На ньому можна спати', medpatch: 'Прикраса', spark1: 'На ремінь. Живить одну знахідку: діє лише те, що всередині', spark2: 'На ремінь. Живить дві знахідки', spark4: 'На ремінь. Живить чотири знахідки й трохи глушить їхні промені', leadshell: 'На ремінь. Знахідка всередині не фонить', leadtwin: 'На ремінь. Дві знахідки всередині не фонять', flagpatch: 'Прикраса', helmetcover: 'Шолом не блищить і зливається з лісом' };
const esc = (s) => s.replace(/"/g, '&quot;');

/** Екран інвентарю: поруч, персонаж, спорядження. Тільки показує стан світу і шле дії. */
export class InventoryUI {
  constructor(root, icons, act) {
    this.icons = icons; this.act = act; this.doll = new Doll(icons); this.drag = null; this.sig = ''; this.tab = ''; try { this.fold = JSON.parse(localStorage.getItem('shutan-fold')) ?? {}; } catch { this.fold = {}; }
    root.insertAdjacentHTML('beforeend', `<div class="inv" id="inv" hidden>
      <section class="col near" data-ground><h2>Поруч<span id="i-tabs" class="srcs"></span></h2><div class="body" id="i-near"></div></section>
      <section class="col me"><div class="gear" id="i-gl"></div><canvas id="i-doll" width="420" height="840"></canvas><div class="gear" id="i-gr"></div><div class="hands" id="i-hand" data-gear="carry"></div><div class="sum" id="i-sum"></div></section>
      <section class="col mine"><h2>Спорядження</h2><div class="body" id="i-mine"></div></section>
      <p class="help"><kbd>ЛКМ</kbd>тягнути <kbd>R</kbd>повернути <kbd>Shift+ЛКМ</kbd>швидко перекласти <kbd>2×ЛКМ</kbd>вжити, взяти <kbd>ПКМ</kbd>меню <kbd>річ на річ у руках</kbd>поєднати <kbd>1–8</kbd>у швидку комірку</p></div><div class="tip" id="i-tip" hidden></div><div class="ctx" id="i-ctx" hidden></div>`);
    this.$ = (id) => root.querySelector(`#${id}`); this.el = this.$('inv'); this.root = root; this.ctx = this.$('i-doll').getContext('2d'); this.bind();
  }
  get open() { return !this.el.hidden; }
  show(v) { this.el.hidden = !v; this.sig = ''; this.tab = ''; C = innerHeight < 800 || innerWidth < 1350 ? 36 : 42; this.root.style.setProperty('--c', `${C}px`); if (!v) { this.stop(); this.$('i-tip').hidden = this.$('i-ctx').hidden = true; this.hover = null; } }

  // ---------- розмітка ----------
  img(it, r = 0) { const [w, h] = ITEMS[it.item].size; return `<img draggable="false" alt="${esc(ITEMS[it.item].name)}" src="${this.icons.get(it)}" style="width:${w * C}px;height:${h * C}px;${r ? `transform:translate(${h * C}px,0) rotate(90deg);transform-origin:0 0;` : ''}">`; }
  note(it) {
    const d = ITEMS[it.item]; if (d.cap) { const g = this.gunOf(it), n = quarters(g ? g.ammo : it.ammo, d.cap); return `<span class="lvl" title="Приблизно, на вагу">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`; }
    if (it.kg) return kgText(it.kg); if (it.item === 'bloodbag') return it.known ? it.blood.replace('-', '−') : '?'; if (holdsWater(it)) return it.soup ? `${wordFor(it.soup).toLowerCase()} ${it.soup.left}` : it.water ? `${it.water}/${d.vol}` : ''; if (it.item === 'radio') return it.on ? 'увімк.' : ''; if (it.lit) return 'горить'; if (d.uses && it.left) return it.left; if (it.heat > 1 && (d.cooked || d.onStick)) return this.done(it);
    if (d.load === 'mag' && !it.att.mag) return 'без маг.'; return !d.mag && it.count > 1 ? it.count : ''; }
  /** Скільки вже просмажилося, у відсотках. */
  done(it, full) { const d = ITEMS[it.item], k = full ?? (d.onStick ? CAMP.stick : CAMP.roast); return d.cooked ? `${Math.min(99, Math.round((it.heat ?? 0) / k * 100))}%` : d.burns ? 'готове' : ''; }
  /** Зброя, у якій стоїть цей магазин. */
  gunOf(it) { const w = this.world.locate(this.me, it.uid)?.where; return w?.kind === 'att' ? w.owner : null; }
  /** Стан здоров'я: кров, рани, хвороби, ліки й що робити. */
  health() {
    const m = this.me, l = [], add = (bad, name, about = '') => l.push(`<li class="${bad ? 'bad' : ''}"><b>${name}</b>${about ? `<span>${about}</span>` : ''}</li>`);
    if (m.bleeding) add(true, `Відкриті рани: ${m.bleeding}`, m.tie > 0 ? `Джгут протримає ще ${Math.ceil(m.tie)} с, перев'яжи` : 'Бинт спинить кров, джгут дасть час'); if (m.blood < 60) add(m.blood < 45, 'Мало крові', 'Переливання: фізрозчин або сумісна кров');
    if (m.germs >= 20) add(m.germs > 50, 'Рана брудна', 'Обробити антисептиком, доки не загноїлась'); if (m.broken) add(true, 'Зламана нога', 'Потрібна шина. Знеболювальне дає ходити'); if (m.rad >= 15) add(m.rad > 45, `Радіація: ${radWord(m.rad)}`, m.rad > 45 ? 'Забирає здоров\'я. Йодар її виводить, сон трохи допомагає' : 'Мине сама, якщо піти звідси'); if (m.warmth < 45) add(m.warmth < 25, 'Замерзаєш', 'Вогонь, сухий одяг, дах');
    for (const [k, v] of Object.entries(m.ills)) add(v >= 35, `${illName(k, v)}, ${stage(v)}`, ILLS[k].about); for (const [k, t] of Object.entries(m.meds)) l.push(`<li class="ok"><b>${MEDS[k]}</b><span>ще ${t > 60 ? `${Math.round(t / 60)} хв` : `${Math.ceil(t / 5) * 5} с`}</span></li>`);
    const g = m.bloodKnown ? `Група ${bloodName(m.bloodType)}` : 'Група крові невідома'; return l.length ? `<div class="box health wide"><h3>Стан<b>${g}</b></h3><ul>${l.join('')}</ul></div>` : `<p class="fine wide">Здоров'я в порядку. ${g}.</p>`;
  }
  /** Рівень речі (риски) і її стан (смужка внизу). */
  badge(it) { const d = ITEMS[it.item], c = it.cond ?? 100; return `${d.kind === 'wear' ? `<i class="tier t${d.tier}" title="Рівень ${d.tier} з 4">${TIERS[d.tier]}</i>` : ''}${d.hp && ['wear', 'module'].includes(d.kind) && c < 99.5 ? `<i class="wearbar ${c <= 0 ? 'dead' : c < 35 ? 'low' : c < 60 ? 'mid' : ''}"><u style="width:${Math.max(4, c)}%"></u></i>` : ''}`; }
  hot(it) { const i = this.me.hotbar.indexOf(it.uid); return i >= 0 ? `<em>${i + 1}</em>` : ''; }
  tile(it, style = '', r = 0) { const [w, h] = sizeOf(it, r); return `<div class="it${this.me.held === it.uid ? ' held' : ''}${this.mates?.has(it.uid) ? ' mate' : ''}" data-uid="${it.uid}" style="width:${w * C}px;height:${h * C}px;${style}">${this.img(it, r)}${this.hot(it)}${this.badge(it)}<small>${this.note(it)}</small></div>`; }
  grid(o) { const [w, h] = cargoSize(o); return `<div class="grid" data-grid="${o.uid}" style="width:${w * C}px;height:${h * C}px">${o.cargo.map((it) => this.tile(it, `left:${it.cx * C}px;top:${it.cy * C}px;`, it.cr)).join('')}</div>`; }
  fitImg(it) { return `<img class="fit" draggable="false" alt="${esc(ITEMS[it.item].name)}" src="${this.icons.get(it)}">`; }
  atts(o) { return `<div class="atts">${(o.fire ? fireSlots(o) : o.type ? Object.keys(o.att) : ITEMS[o.item].att).map((s) => { const a = o.att?.[s]; return `<div class="att" data-att="${s}" data-owner="${o.uid}"${a ? ` data-uid="${a.uid}"` : ''}>${a ? `${this.fitImg(a)}${o.fire || ITEMS[a.item].kind === 'module' ? `<small>${o.fire && !holdsWater(a) ? this.done(a) : this.note(a)}</small>${this.badge(a)}` : ''}` : ''}<span>${ATT[s]}</span></div>`; }).join('')}</div>`; }
  /** Скільки клітинок зайнято. */
  room(o) { const [w, h] = cargoSize(o); return `${o.cargo.reduce((n, it) => { const [a, b] = ITEMS[it.item].size; return n + a * b; }, 0)}/${w * h}`; }
  isOpen(id, def) { return this.fold[id] ?? def; }
  /** Розділ, який можна згорнути. Стан пам'ятається. */
  part(id, title, about, html, { open = true, sort = null, cls = '' } = {}) { const on = this.isOpen(id, open); return `<div class="box ${cls}${on ? '' : ' shut'}"><h3 data-fold="${id}" data-def="${open ? 1 : ''}"><i class="tw"></i><span>${title}</span><b>${about}</b>${sort ? `<button data-sort="${sort}" title="Скласти докупи">Скласти</button>` : ''}</h3>${on ? html : ''}</div>`; }
  /** Гнізда модулів одним рядком: згорнуті показують лише зайняті. */
  mods(o, id = ITEMS[o.item].slots?.[0]) { const l = ITEMS[o.item].att; if (!l?.length) return ''; const on = this.isOpen(`m-${id}`, false), n = l.filter((s) => o.att?.[s]).length; return `<h4 class="fold${on ? '' : ' shut'}" data-fold="m-${id}" data-def=""><i class="tw"></i>Модулі ${n} з ${l.length}</h4>${on ? this.atts(o) : n ? `<div class="bits">${l.filter((s) => o.att?.[s]).map((s) => `<div class="att" data-att="${s}" data-owner="${o.uid}" data-uid="${o.att[s].uid}" title="${ATT[s]}">${this.fitImg(o.att[s])}${this.badge(o.att[s])}</div>`).join('')}</div>` : ''}`; }
  /** Коротко про річ на тобі: рівень і стан. */
  fit(o) { const c = o.cond ?? 100; return `${o.cargo ? `${this.room(o)} ` : ''}${TIERS[ITEMS[o.item].tier]}${c < 99.5 ? `, ${Math.ceil(c)}%` : ''}`; }
  /** Одяг або рюкзак: кишені, уміст кожного підсумка й модулі. */
  wear(o, id) { const pouch = Object.values(o.att ?? {}).filter((a) => a?.cargo && ITEMS[a.item].kind === 'module'); return `<div class="grids">${o.cargo ? this.grid(o) : ''}${pouch.map((a) => `<div title="${ITEMS[a.item].name}">${this.grid(a)}</div>`).join('')}</div>${this.mods(o, id)}`; }
  /** Перемикачі речі: рація, будильник, лампа, режим вогню. */
  knobs(it) { const l = controls(it), t = gadgetState(it); return l.length || t ? `<div class="knobs">${t ? `<p>${t[0].toUpperCase() + t.slice(1)}</p>` : ''}${l.map((c) => `<button data-gad="${it.uid}" data-do="${c.do}"${c.n === undefined ? '' : ` data-n="${c.n}"`} class="${c.on ? 'on' : ''}">${c.name}</button>`).join('')}</div>` : ''; }
  /** Вогнище: рівень, пальне, модулі, посуд і що готується. */
  fire(f) {
    const near = nearItems(this.world, this.me), on = f.fuel > 0, min = Math.round(f.fuel / burnRate(this.world, f) / 6) * 6, food = foodSlots(f), L = FIRE_LEVELS[f.level + 1], pots = Object.values(f.att).filter((a) => a && (ITEMS[a.item].cook || (ITEMS[a.item].boils && a.water > 0)));
    const state = (a) => (a.water > 0 && on ? (a.boil < CAMP.boil && a.dirty ? `закипає ${Math.round((a.boil ?? 0) / CAMP.boil * 100)}%`  : a.cargo?.length ? `вариться ${Math.min(99, Math.round((a.boil ?? 0) / CAMP.soup * 100))}%` : 'кипить') : a.cargo?.length && on ? 'смажиться без води' : '');
    const cell = (s) => { const a = f.att[s]; return `<div class="att" data-att="${s}" data-owner="${f.uid}"${a ? ` data-uid="${a.uid}"` : ''}>${a ? `${this.fitImg(a)}<small>${ITEMS[a.item].kind === 'camp' ? '' : !holdsWater(a) ? this.done(a, s.startsWith('dry') ? CAMP.dry : null) : this.note(a)}</small>` : ''}<span>${a && ITEMS[a.item].kind === 'camp' ? ITEMS[a.item].name : ATT[s]}</span></div>`; };
    const need = L && Object.entries(L.need).map(([i, n]) => { const c = cargoCount(this.me, i, near); return [`${ITEMS[i].name} ${Math.min(n, c)}/${n}`, c >= n]; });
    return `<div class="box fire"><h3><span>${FIRE_LEVELS[f.level].name}</span><b>рівень ${f.level} з 3</b></h3><div class="meter"><i style="width:${Math.max(0, f.fuel) / maxFuel(f) * 100}%"></i></div><p>${on ? `Горітиме ${min >= 60 ? `${Math.floor(min / 60)} хв ${min % 60} с` : `${Math.max(5, min)} с`}` : 'Не горить'}</p><div class="do"><button data-fire="${f.uid}" data-do="feed">${on ? 'Підкинути' : 'Розпалити'}</button>${on ? `<button data-fire="${f.uid}" data-do="out">Загасити</button>` : ''}</div>
      ${food.length ? `<h4>На вогні</h4><div class="atts">${food.map(cell).join('')}</div>` : ''}${pots.map((a) => `<h4 class="row">${ITEMS[a.item].name}<b>${[holdsWater(a) ? liquid(a) : '', state(a)].filter(Boolean).join(', ')}</b></h4>${a.cargo ? this.grid(a) : ''}`).join('')}
      <h4>Модулі: тринога, рожен, решітка, сушарка, колода, навіс</h4><div class="atts">${modSlots(f).map(cell).join('')}</div>${L ? `<div class="craft"><button data-fire="${f.uid}" data-do="up" ${need.every(([, ok]) => ok) ? '' : 'disabled'}><b>${L.build}: рівень ${f.level + 1}</b><span>${need.map(([t, ok]) => `<i class="${ok ? 'ok' : ''}">${t}</i>`).join(', ')}. ${L.about}</span></button></div>` : ''}</div>`;
  }
  /** Збірка авто: що стоїть, чого бракує і що з цього вже є під рукою. */
  build(v) {
    const all = slotsOf(v.type), done = all.filter((s) => v.att[s]).length, tools = this.world.toolsNear(this.me), d = VEHICLES[v.type];
    const cell = (s) => { const a = v.att[s], id = partFor(s), name = s === 'hood' && d.rear ? 'Кришка двиг.' : ATT[s]; if (a) return `<div class="att" data-att="${s}" data-owner="${v.uid}" data-uid="${a.uid}">${this.fitImg(a)}<span>${name}</span></div>`;
      const near = this.world.partNear(this.me, s); return `<div class="att miss${near ? ' can' : ''}" data-att="${s}" data-owner="${v.uid}" title="${near ? 'Натисни, щоб встановити' : `Потрібно: ${esc(ITEMS[id].name)}`}">${this.fitImg({ item: id, att: {} })}${near ? `<button data-mount="${s}" data-car="${v.uid}">${name}</button>` : `<span>${name}</span>`}</div>`; };
    return this.part(`car-${v.att.seat ? 'whole' : 'bare'}`, 'Збірка й деталі', `${done} з ${all.length}`, `${BUILD.map(([n, l]) => `<h5>${n}</h5><div class="atts">${l.filter((s) => all.includes(s)).map(cell).join('')}</div>`).join('')}<p>${tools ? 'Інструменти поруч. Подвійне клацання по деталі знімає її.' : 'Великі деталі ставить і знімає набір інструментів: поклади його в сумку, багажник або поруч.'}${v.raw ? ' Скло, фари, бампери й фарбу додасть ремонт набором інструментів.' : ''}</p>`, { open: !v.att.seat || done < all.length - 3 });
  }
  /** Багажні місця: дах, кузов, корма. Свої в кожного авто; під гніздами вміст того, що стоїть. */
  racks(v) {
    const R = RACKS[v.type]; if (!R) return ''; const on = R.map(([s, name]) => [name, v.att[s]]).filter(([, a]) => a), hand = inHands(this.world, this.me);
    const cells = R.map(([s, name]) => { const a = v.att[s], can = !a && hand && rackFits(v.type, s, ITEMS[hand.item]); return `<div class="att${can ? ' can' : ''}" data-att="${s}" data-owner="${v.uid}"${a ? ` data-uid="${a.uid}"` : ` title="${can ? 'Натисни, щоб поставити те, що в руках' : 'Перетягни сюди скриню, ящик або діжку'}"`}>${a ? this.fitImg(a) : ''}${can ? `<button data-rack="${s}" data-car="${v.uid}">${name}</button>` : `<span>${name}</span>`}</div>`; }).join('');
    return this.part('racks', 'Багажні місця', `${on.length} з ${R.length}`, `<div class="atts">${cells}</div>${on.map(([name, a]) => `<h4 class="row">${ITEMS[a.item].name}<b>${name}, ${this.room(a)}</b></h4>${this.grid(a)}`).join('') || '<p>Сюди стають скрині, ящики й діжки.</p>'}`);
  }
  /** Сховище: меблі, скриня, контейнер поруч або переносна скриня на землі. */
  store(b, name, about) { const tap = TAPS[b.kind] && b.box !== undefined; return `<div class="box"><h3><span>${name}</span><b>${about}${this.room(b)}</b>${b.cargo.length > 1 ? `<button data-sort="${b.uid}" title="Скласти докупи">Скласти</button>` : ''}</h3>${this.grid(b)}${b.cargo.length ? '' : '<p>Порожньо. Сюди можна скласти свої речі.</p>'}<div class="do"><button data-all="${b.uid}" ${b.cargo.length ? '' : 'disabled'}>Забрати все</button>${tap ? `<button data-tap="${b.box}">Відкрити кран</button>` : ''}</div></div>`; }
  recipe(id) { return recipeButton(this.world, this.me, id); }
  /** Велике вікно рук: що тримаєш, модулі або вміст цієї речі і з чим вона поєднується. */
  handBox() {
    const it = inHands(this.world, this.me); if (!it) return '<h3>В руках<b>порожньо</b></h3><p>Перетягни сюди будь-яку річ</p>'; const l = Object.entries(RECIPES).filter(([, R]) => takesPart(R, it)), d = ITEMS[it.item];
    return `<h3>В руках: ${d.name}<b>${this.note(it)}</b></h3><div class="view"><div class="pic" data-uid="${it.uid}">${this.fitImg(it)}</div>${d.kind === 'wear' ? `<div class="packs">${this.wear(it, 'hand')}</div>` : Array.isArray(d.att) ? this.atts(it) : `${holdsWater(it) ? `<p>${liquid(it)}</p>` : ''}${it.cargo ? this.grid(it) : ''}`}${this.knobs(it)}${l.length ? `<div class="craft">${l.map(([id]) => this.recipe(id)).join('')}</div>` : ''}</div>`;
  }
  /** Тіло зомбі поруч: одяг, сумки з умістом, кишені. */
  body(z) {
    const worn = Object.entries(z.att).filter(([, a]) => a), cell = ([s, a]) => `<div class="att" data-att="${s}" data-owner="${z.uid}" data-uid="${a.uid}">${this.fitImg(a)}${this.badge(a)}<span>${GEAR[s]}</span></div>`;
    return `<div class="box"><h3>Тіло: ${KINDS[z.kind].name}<b>${JOBS[z.job].name}</b></h3>${worn.length ? `<div class="atts">${worn.map(cell).join('')}</div>` : ''}<h4>Кишені</h4>${this.grid(z)}${worn.filter(([, a]) => a.cargo?.length || Object.values(a.att ?? {}).some(Boolean)).map(([, a]) => `<h4>${ITEMS[a.item].name}</h4>${this.wear(a, 'body')}`).join('')}<div class="do"><button data-all="${z.uid}">Забрати все</button><button data-cut="${z.id}">Розібрати ножем</button></div></div>`;
  }
  slot(s) { const it = this.me.gear[s]; return `<div class="gs${it ? '' : ' empty'}${it && this.me.held === it.uid ? ' held' : ''}" data-gear="${s}"${it ? ` data-uid="${it.uid}"` : ''}>${it ? this.fitImg(it) + this.hot(it) + this.badge(it) + `<small>${this.note(it)}</small>` : `<span>${GEAR[s]}</span>`}</div>`; }

  update(world, me, t) {
    this.world = world; this.me = me; if (!this.open) return;
    if (!this.drag) {
      const near = world.nearbyLoot(me).map((l) => l.it), cars = world.nearbyCars(me).slice(0, 1), dead = world.nearbyBodies(me).slice(0, 3), fires = world.nearbyFires(me).slice(0, 1), boxes = world.nearbyBoxes(me).slice(0, 4), crates = near.filter((it) => ITEMS[it.item].kind === 'box'), sig = JSON.stringify([boxes.map((b) => [b.uid, b.cargo]), fires.map((f) => [f.uid, f.level, f.att, Math.round(f.fuel / 6)]), dead.map((z) => [z.uid, z.att, z.cargo]), me.gear, this.fold, this.tab, me.hotbar, me.held, near, cars.map((v) => [v.uid, v.att, v.cargo, Math.round(v.fuel), Math.round(v.hp), v.raw]), me.ills && Object.entries(me.ills).map(([k, v]) => [k, stage(v), v >= 80]), Math.round((me.rad ?? 0) / 5), Object.entries(me.meds).map(([k, t]) => [k, Math.ceil(t / 5)]), me.bleeding, Math.ceil(me.tie), me.germs >= 20, me.germs > 50, me.blood < 60, me.blood < 45, me.broken, me.warmth < 45, me.warmth < 25, me.bloodKnown], (k, v) => (typeof v === 'number' && (k === 'heat' || k === 'boil' || (k === 'left' && v > 10) || k === 'wait' || k === 'ring') ? Math.round(v * 2) : v)); // смаження міняється щомиті, перемальовуємо двічі на секунду
      if (sig !== this.sig) {
        this.sig = sig; this.doll.set(me); this.mates = new Set([...allItems(me), ...near].filter((it) => combos(world, me, it).some((c) => c.ok)).map((it) => it.uid));
        const keep = [this.$('i-near').scrollTop, this.$('i-mine').scrollTop];
        const src = [near.length && ['loot', `Земля ${near.length}`, `<div class="box wide"><h3><span>На землі</span><button data-gather="1">Забрати все</button></h3><div class="flow">${near.map((it) => this.tile(it)).join('')}</div></div>`], ...fires.map((f) => ['fire', 'Вогонь', this.fire(f)]), ...boxes.map((b) => [`b${b.uid}`, b.name, this.store(b, b.name, '')]), ...crates.map((it) => [`b${it.uid}`, ITEMS[it.item].name, this.store(it, ITEMS[it.item].name, 'на землі, ')]), ...dead.map((z, i) => [`z${i}`, dead.length > 1 ? `Тіло ${i + 1}` : 'Тіло', this.body(z)]),
          ...cars.map((v) => { const d = VEHICLES[v.type], bad = carTrouble(v); return ['car', d.name, `<div class="box"><h3><span>${d.name}${v.raw ? ', каркас' : ''}</span><b>багажник ${this.room(v)}</b><button data-sort="${v.uid}" title="Скласти докупи">Скласти</button></h3>${this.grid(v)}<div class="meter"><i style="width:${v.fuel / d.tank * 100}%"></i></div><p>Пальне ${Math.round(v.fuel)} з ${d.tank} л, стан ${Math.round(v.hp)}%. ${bad ?? 'На ходу'}.</p>${this.racks(v)}${this.build(v)}</div>`]; })].filter(Boolean), only = src.find(([k]) => k === this.tab);
        if (dead.length && !near.length === false && !this.tab) src.sort((a, b) => b[0].startsWith('z') - a[0].startsWith('z')); // біля тіла спершу тіло
        this.$('i-tabs').innerHTML = src.length > 1 ? [['', 'Усе'], ...src].map(([k, n]) => `<button data-src="${k}" class="${(only ? this.tab : '') === k ? 'on' : ''}">${n}</button>`).join('') : ''; this.$('i-near').innerHTML = (only ? [only] : src).map(([, , h]) => h).join('') || '<p>Тут нічого немає. Перетягни сюди річ, щоб викинути.</p>';
        this.$('i-gl').innerHTML = LEFT.map((s) => this.slot(s)).join(''); this.$('i-gr').innerHTML = RIGHT.map((s) => this.slot(s)).join('');
        const G = (l) => l.map((s) => [s, me.gear[s]]).filter(([, g]) => g), guns = G(['shoulder', 'shoulder2', 'holster']).filter(([, g]) => Array.isArray(ITEMS[g.item].att) && g.uid !== me.held), bags = G(['waist', 'back', 'vest', 'body', 'legs']).filter(([, o]) => o.cargo || ITEMS[o.item].att), rest = G(['head', 'face', 'hands', 'feet']).filter(([, o]) => ITEMS[o.item].att?.length); this.$('i-hand').innerHTML = this.handBox(); this.$('i-hand').classList.toggle('full', !!inHands(world, me));
        this.$('i-mine').innerHTML = this.health() + (bags.map(([s, o]) => this.part(s, ITEMS[o.item].name, this.fit(o), this.wear(o, s), { sort: o.cargo ? o.uid : null })).join('') || '<p>Одяг із кишенями дає місце для речей.</p>')
          + (guns.length ? this.part('guns', 'Зброя', `${guns.length}`, guns.map(([, g]) => `<div class="gun"><div class="big" data-uid="${g.uid}">${this.fitImg(g)}<small>${this.note(g)}</small></div>${this.atts(g)}</div>`).join(''), { cls: 'wide' }) : '') + (rest.length ? this.part('rest', 'Модулі шолома, маски, рукавиць, взуття', `${rest.reduce((n, [, o]) => n + Object.values(o.att ?? {}).filter(Boolean).length, 0)}`, rest.map(([, o]) => `<h4>${ITEMS[o.item].name}</h4>${this.atts(o)}`).join(''), { open: false, cls: 'wide' }) : '');
        const n = [...allItems(me)].length; const W = wornStats(me); this.$('i-sum').textContent = `Захист ${Math.round(world.armorOf(me) * 100)}%${W.dry > 0.05 ? `, від дощу ${Math.round(Math.min(1, W.dry) * 100)}%` : ''}${W.air > 0.05 ? `, від отрути ${Math.round(Math.min(1, W.air) * 100)}%` : ''}${W.slow > 0.005 ? `, швидкість −${Math.round(W.slow * 100)}%` : ''}, речей ${n}, відчувається ${Math.round(me.felt)}°, тепло тіла ${Math.round(me.warmth)}%`;
        [this.$('i-near').scrollTop, this.$('i-mine').scrollTop] = keep;
      }
    }
    if (this.doll.h) this.doll.draw(this.ctx, t);
  }

  // ---------- опис і меню ----------
  describe(it) {
    const d = ITEMS[it.item], b = []; if (d.kind === 'weapon') { const s = weaponStats(it); b.push(`Шкода ${Math.round(s.damage)}${s.pellets ? ` × ${s.pellets}` : ''}`); if (s.mag) b.push(`Набої: ${ITEMS[s.ammo].name}`, `Розкид ${s.spread.toFixed(2)}°, віддача ${s.kick.toFixed(1)}`, `Чутно за ${Math.round(s.noise)} м`); if (s.zoom > 1) b.push(`Збільшення ${s.zoom}×`); }
    if (d.kind === 'wear') b.push(`Рівень ${d.tier} з 4`); if (d.hp && ['wear', 'module'].includes(d.kind)) b.push(`Міцність: ${Math.ceil(d.hp * (it.cond ?? 100) / 100)} з ${d.hp}${(it.cond ?? 100) <= 0 ? '. Розірване: не захищає й не гріє' : ''}`);
    if (it.cond !== undefined) b.unshift(`Стан: ${condWord(it.cond)}${it.jam ? ', заклинило' : it.cond < 60 && d.mag ? ', може клинити' : ''}`);
    if (d.warm) b.push(`Тепло +${d.warm}°`); if (d.med) for (const k of Object.keys(d.med)) b.push({ abx: 'Проти запалення, холери й зараження. Для важкої форми потрібно дві', pain: 'Знімає біль і жар, зі зламаною ногою можна йти', morphine: 'Сильно знеболює: зі зламаною ногою можна бігти', rush: 'Повні сили на хвилину, рятує від несумісної крові', vitamins: 'Зміцнюють: рідше хворієш, застуда минає швидше', coal: 'Допомагає від отруєння', veil: 'П\'ятдесят секунд тебе видно вчетверо гірше', pep: 'Сили відновлюються майже вдвічі швидше', spring: 'Стрибок у півтора раза вищий, падіння м\'якше', calm: 'Чотири хвилини шептун не дістане до думок', stone: 'Удари слабші на 40%' }[k]);
    if (d.med?.shield) b.push('Виводить радіацію півтори хвилини'); if (d.kind === 'find') b.push(...traits(it.item).map(([t]) => t), 'Діє лише в активаторі на ремені', d.rad ? 'Фонить: носи у свинці' : 'Не фонить');
    if (it.item === 'tuner') b.push('Тримай у руках: гуде дужче, що ближче знахідка у зсуві', 'За два кроки від неї вона проступає з землі', 'Рідкісних не бере'); if (it.item === 'beeper') b.push('Тримай у руках: пищить частіше, що ближче знахідка', 'Рідкісних не бере'); if (it.item === 'seeker') b.push('Екран показує, де знахідка й скільки до неї. Ромб: рідкісна'); if (it.item === 'oracle') b.push('Бачить знахідки, рідкісні теж, і самі зсуви кільцями за 60 м'); if (it.item === 'tossbolt') b.push('T: кинути. У зсуві змушує його спрацювати вхолосту, і 14 секунд там спокійно', 'Стрічка допомагає знайти й підняти'); if (it.item === 'dosimeter') b.push('Клацає там, де фонить, і показує дозу в тілі'); if (d.test) b.push(`Тримає рибу до ${d.test} кг, кидає на ${d.throw} м. Зараз снасть витримає ${kgText(strength(it))}`, 'Візьми в руки, глянь на воду, E закинути. Клюне: одразу E', 'Далі підмотуй ЛКМ, а коли риба рветься, відпускай', 'Черв\'яки, опариш, кишки чи м\'ясо в сумці підуть на наживку'); if (d.hold) b.push(`Тримає рибу до ${String(d.hold).replace('.', ',')} кг. Стара слабшає`); if (d.frail) b.push(d.lure ? 'Наживка не потрібна: веди її, тримаючи ЛКМ' : d.frail > 0.1 ? 'Часто ламається' : 'Ламається рідко'); if (it.item === 'bobber') b.push('Більше часу, щоб підсікти'); if (d.kind === 'tackle' && !d.att) b.push('Наживка: вудка візьме її сама'); if (it.kg) b.push(`Вага ${kgText(it.kg)}`); if (FISH[it.item]?.cut) b.push('Завелика для вогнища: розбери ножем на філе'); if (FISH[it.item]?.hot || d.dose) b.push('Світиться: трохи фонить, зате ноги потім як пружини'); if (d.seed) b.push(`Посади на грядці: ${CROPS[d.seed].name}, дозріває за ${CROPS[d.seed].hours} ігрових годин`); if (d.bench) b.push(`${BENCHES[d.bench].name[0].toUpperCase()}${BENCHES[d.bench].name.slice(1)}: постав на землю й май під боком, коли майструєш`, `Удвічі швидше: ${BENCHES[d.bench].cats.map((c) => CATS[c].toLowerCase()).join(', ')}`); if (d.toxic) b.push(d.toxic > 60 ? 'Смертельно отруйний' : 'Отруйний'); if (d.brew) b.push('Кинь у казан з водою: заварюється'); if (d.dried) b.push('Можна висушити на сушарці біля вогню'); if (d.pep) b.push('Одразу додає сил'); if (d.warms) b.push('Зігріває'); if (it.item === 'compost') b.push('Візьми в руки й натисни E біля рослин'); if (it.item === 'digstick') b.push('Копає грядку: рецепт у блокноті, розділ «Город»'); if (it.item === 'keepnet') b.push('Лише для риби. Стоїть поруч на березі: улов іде просто в нього'); if (it.item === 'fishtrap') b.push(it.catch ? 'У ній щось є' : 'Постав на мілкому, повернися за рибою за кілька хвилин. Наживка з сумки пришвидшить'); if (it.item === 'snare') b.push(it.caught ? 'Є здобич' : 'Постав у траві й відійди на кілька хвилин');
    if (d.clean) b.push('Знезаражує рани'); if (d.tie) b.push(`Миттю спиняє кров на ${d.tie} с, далі потрібен бинт`); if (d.draw) b.push('Бере 35% твоєї крові в пакет про запас'); if (d.needs) b.push(`Потрібно: ${ITEMS[d.needs].name}`); if (d.test) b.push('Показує твою групу, потім групу в пакеті без етикетки'); if (it.item === 'ivset') b.push('Для пакета крові або фізрозчину, на один раз'); if (it.item === 'chlorine') b.push('Кинь у пляшку, флягу чи казанок із брудною водою: за мить її можна пити'); if (d.kind === 'box') b.push('Можна поставити на землю, або на авто: дах чи кузов', `Габарити ${d.dim.map((k) => Math.round(k * 100)).join('×')} см`); if (d.boils) b.push('Металеву можна поставити на жар і закип\'ятити воду');
    if (it.item === 'bloodbag') b.push(it.known ? `Група ${bloodName(it.blood)}` : it.own ? 'Твоя кров, групу не перевірено' : 'Етикетка стерлася: перевір тестом', spoiled(this.world, it) ? 'Зіпсувалася: небезпечно' : 'Чужа несумісна кров шкодить');
    if (d.cap) b.push(`Набої: ${ITEMS[d.ammo].name}`); if (d.splint) b.push('Лікує перелом'); if (d.raw) b.push('Сире: може стати зле, посмаж'); if (d.kind === 'material') b.push('Для майстрування'); if (d.care) b.push({ gun: 'Для вогнепальної зброї: візьми її в руки й застосуй', blade: 'Гострить ножі, сокири, мачете', any: 'Підмотує держак чи приклад, лише до середнього стану. Йде й на саморобки, одяг і взуття', cloth: 'Зашиває одяг, взуття й рюкзаки. Без вибору бере найгіршу річ', armor: 'Лагодить шоломи, бронежилети, плити й щитки' }[d.care.on]); if (d.kind === 'module') b.push(MODULES[it.item] ? `Гніздо: ${ATT[d.att]?.toLowerCase() ?? ATT[`${d.att}1`]?.toLowerCase()}. ${ABOUT[it.item] ?? ''}` : it.item === 'radio' ? 'Чіпляється на груди. K: частоти й канали. Увімкнена шумить' : `${{ mag: 'Лише магазини', medical: 'Лише ліки', tackle: 'Лише снасті й наживка' }[d.only?.[0]] ?? 'Будь-які речі'}. Чіпляється на розвантаження, бронежилет, рюкзак`); if (d.kind === 'wear' && d.att) b.push(`Модулі (${d.att.filter((s) => it.att?.[s]).length} з ${d.att.length}): ${[...new Set(d.att.map((s) => ATT[s].toLowerCase()))].join(', ')}`); if (['wear', 'module'].includes(d.kind)) { if (d.dry) b.push(`Від дощу ${Math.round(d.dry * 100)}%`); if (d.air) b.push(`Від отрути ${Math.round(d.air * 100)}%`); if (d.hide) b.push(d.hide > 0 ? `Маскування: видно на ${Math.round(d.hide * 100)}% менше` : `Яскраве: видно на ${Math.round(-d.hide * 100)}% більше`); if (d.slow) b.push(`Важке: швидкість −${Math.round(d.slow * 1000) / 10}%`); if (d.rest) b.push('Біля вогню відпочинок удвічі швидший'); } if (holdsWater(it)) b.push(liquid(it)[0].toUpperCase() + liquid(it).slice(1), d.cook ? 'На вогні: вода й м\'ясо дають юшку, брудна вода стає чистою' : 'Набрати в колодязі чи водоймі: E'); if (it.dirty && !holdsWater(it)) b.push('Вода брудна: скип\'яти або знезаразь'); if (it.item === 'pan') b.push('На печі чи рожні смажить м\'ясо'); if (d.life) b.push(`Лишилося пострілів: ${(it.left ?? d.life) > d.life * 0.6 ? 'багато' : (it.left ?? d.life) > d.life * 0.25 ? 'небагато' : 'майже нічого'}`); if (it.item === 'map') b.push('M: розгорнути'); if (it.item === 'compass') b.push('Показує сторони світу вгорі екрана й точне місце на мапі'); if (it.item === 'stick') b.push('Для вогнища, рожна, смолоскипа, м\'яса. Довга: у руках ЛКМ ламає її на дрова'); if (d.onStick) b.push(d.cooked ? 'Візьми в руки й стань біля вогню' : 'Готове'); if (d.chop) b.push('Рубає дерева на дрова'); if (d.sharp && !d.chop) b.push('Гостре: можна білувати дичину'); if (d.silent) b.push('Майже безшумний, стріли можна підібрати'); if (d.tough > 1) b.push('Саморобка: зношується й клинить частіше');
    if (d.mod) for (const [k, v] of Object.entries(d.mod)) { const p = Math.round((v - 1) * 100); b.push({ spread: `Розкид ${p}%`, kick: `Віддача ${p}%`, noise: `Гучність ${p > 0 ? '+' : ''}${p}%`, damage: `Шкода ${p}%`, zoom: `Збільшення ${v}×`, reload: `Перезарядка +${p}%` }[k]); }
    if (d.beam) b.push(`Світло, рівень ${d.beam.lvl} з 3: б'є на ${d.beam.range} м. F: увімкнути`, `Батарейки: ${chargeWord(it)}`); if (d.nv) b.push(`Батарейки: ${chargeWord(it)}`); if (it.item === 'cells') b.push('Для ліхтарів і приладів нічного бачення: сіла стара, нову ставиш сам'); if (d.fits) b.push(`Для: ${d.fits.map((f) => ITEMS[f].name).join(', ')}`);
    if (d.food) b.push(`Їжа +${d.food}`); if (d.water) b.push(`Вода +${d.water}`); if (d.heal) b.push(`Здоров'я +${d.heal}`); if (d.blood) b.push(`Кров +${d.blood}`); if (d.stopBleed) b.push('Спиняє кров'); if (d.armor || (d.kind === 'wear' && guardOf(it) > 0.005)) { const g = Math.round(guardOf(it) * 100), n = Math.round((d.armor ?? 0) * 100); b.push(`Захист ${n}%${g !== n ? `, зараз ${g}%` : ''}`); } if (d.quiet) b.push('Тихі кроки'); if (d.cargo) b.push(`Місця: ${d.cargo[0]}×${d.cargo[1]}`); if (d.fuel) b.push(`Пальне +${d.fuel} л`); if (d.repair) b.push(`Ремонт авто +${d.repair}%`); if (d.kind === 'part') b.push('Деталь автомобіля'); if (d.mount) b.push(`Встановити: ${d.mount} с з набором інструментів`); if (d.on) b.push('Ставиться на двигун'); if (d.panel) b.push('Підходить до будь-якого авто'); if (d.slots?.includes('carry')) b.push('Велика: можна нести в руках'); if (d.uses) b.push(`Вистачить на разів: ${it.left ?? d.uses}`); if (d.repair) b.push('Деталі знімає й ставить без витрат');
    return `<b>${d.name}${it.count > 1 ? ` (${it.count})` : ''}</b>${b.map((x) => `<span>${x}</span>`).join('')}`;
  }
  menu(it, x, y) {
    if (!this.world.locate(this.me, it.uid)) return; const d = ITEMS[it.item], mine = !!hasItem(this.me, it.uid), inHand = this.me.gear.carry === it, worn = Object.values(this.me.gear).includes(it), a = [];
    if (!mine) a.push(['Взяти', () => this.act({ type: 'take', uid: it.uid })]);
    if (d.kind === 'weapon') a.push(this.me.held === it.uid ? ['Прибрати', () => this.act({ type: 'holster' })] : ['Взяти в руки', () => this.act({ type: 'use', uid: it.uid })]);
    for (const c of combos(this.world, this.me, it)) a.push([c.ok ? `З рук: ${c.name}` : `${c.name}. ${c.why}`, () => this.act({ type: 'combine', uid: it.uid, id: c.id })]);
    if (d.kind !== 'weapon' && !inHand && !this.world.heavy(this.world.locate(this.me, it.uid).where, it)) a.push(['Взяти в руки', () => this.act({ type: 'put', uid: it.uid, to: { kind: 'gear', slot: 'carry' } })]);
    if (inHand && this.me.held !== it.uid) a.push(['Прибрати в сумку', () => this.act({ type: 'holster' })]);
    if (d.kind === 'wear' && (!worn || inHand)) a.push(['Вдягнути', () => this.act({ type: 'use', uid: it.uid })]);
    if (d.kind === 'module' && this.world.locate(this.me, it.uid).where.kind !== 'att' && Object.values(this.me.gear).some((g) => g && g !== it && ITEMS[g.item].kind === 'wear' && freeSlot(g, it))) a.push(['Причепити', () => this.act({ type: 'use', uid: it.uid })]); 
    if (it.item === 'fishtrap' && mine) a.push(['Поставити вершу', () => this.act({ type: 'use', uid: it.uid })]); if (d.kind === 'tackle' && d.att && mine) a.push(['Причепити до вудки', () => this.act({ type: 'use', uid: it.uid })]); if (it.item === 'snare' && mine) a.push(['Поставити сильце', () => this.act({ type: 'use', uid: it.uid })]); if (it.item === 'map' && mine) a.push(['Розгорнути', () => this.act({ type: 'use', uid: it.uid })]); for (const c of controls(it)) if (!c.on || it.item !== 'radio' || c.do === 'power') a.push([`${c.on && c.do === 'mode' ? '✓ ' : ''}${c.name}`, () => this.act({ type: 'gadget', uid: it.uid, do: c.do, n: c.n })]); if (d.kind === 'cookware' && (it.soup || it.water)) a.push([it.soup ? 'З\'їсти порцію юшки' : 'Випити', () => this.act({ type: 'use', uid: it.uid })]);
    if (it.item === 'stick' && mine) a.push(['Зламати на дрова', () => this.act({ type: 'craft', id: 'snap' })]); if (mine && (inHand ? d.cap : d.mag && this.me.held === it.uid)) a.push(['Глянути, скільки набоїв', () => this.act({ type: 'check' })]);
    if (d.kind === 'food') a.push(['З\'їсти', () => this.act({ type: 'use', uid: it.uid })]); if (d.kind === 'drink') a.push(['Випити', () => this.act({ type: 'use', uid: it.uid })]);
    if (['medical', 'service', 'care'].includes(d.kind)) a.push(['Використати', () => this.act({ type: 'use', uid: it.uid })]);
    const gun = this.gunOf(it); if (mine && d.cap) { if ((gun ?? it).ammo < d.cap) a.push([inHand ? 'Набити набоями' : 'Взяти в руки й набити', () => this.act({ type: 'fill', uid: it.uid })], ['Додати один набій', () => this.act({ type: 'fill', uid: it.uid, n: 1 })]); if ((gun ?? it).ammo) a.push(['Розрядити', () => this.act({ type: 'unload', uid: it.uid })], ['Вийняти один набій', () => this.act({ type: 'unload', uid: it.uid, n: 1 })]); if (!gun) a.push(['Вставити у зброю', () => this.act({ type: 'seat', uid: it.uid })]); }
    if (mine && d.mag) { if (it.att?.mag) a.push(['Вийняти магазин', () => this.act({ type: 'take', uid: it.att.mag.uid })]); if (d.load !== 'mag' && it.ammo < weaponStats(it).mag) a.push(['Додати один набій', () => this.act({ type: 'fill', uid: it.uid, n: 1 })]); if (it.ammo) a.push(['Розрядити', () => this.act({ type: 'unload', uid: it.uid })], ['Вийняти один набій', () => this.act({ type: 'unload', uid: it.uid, n: 1 })]); }
    if (d.kind === 'box' && this.world.nearbyCars(this.me).some((v) => RACKS[v.type] && !Object.values(v.att).includes(it))) a.push(['Поставити на авто', () => this.act({ type: 'use', uid: it.uid })]);
    if (it.item === 'chlorine') a.push(['Кинути у воду', () => this.act({ type: 'use', uid: it.uid })]); if (it.dirty && has(this.me, 'chlorine')) a.push(['Знезаразити таблеткою', () => this.act({ type: 'purify', uid: it.uid })]);
    if (d.kind === 'att' || d.kind === 'part') a.push(['Встановити', () => this.act({ type: 'use', uid: it.uid })]);
    if (this.world.locate(this.me, it.uid)?.where.kind === 'att') a.push(['Зняти', () => this.act({ type: 'take', uid: it.uid })]);
    if (['wear', 'module'].includes(d.kind) && d.hp && (it.cond ?? 100) < 99.5) for (const k of [...allItems(this.me)].filter((q, i, l) => ITEMS[q.item].care && !careTrouble(q, it) && l.findIndex((o) => o.item === q.item) === i)) a.push([`Полагодити: ${ITEMS[k.item].name}`, () => this.act({ type: 'use', uid: k.uid, target: it.uid })]);
    if (it.count > 1) a.push(['Розділити навпіл', () => this.act({ type: 'split', uid: it.uid })], ['Відділити одну штуку', () => this.act({ type: 'split', uid: it.uid, n: 1 })]);
    if (mine) a.push(['Викинути', () => this.act({ type: 'drop', uid: it.uid })]);
    this.popup(a, x, y);
  }
  /** Меню з варіантами поєднання речі з тією, що в руках. */
  choose(it, x, y) {
    const l = combos(this.world, this.me, it).filter((c) => c.ok), go = (c) => this.act({ type: 'combine', uid: it.uid, id: c?.id });
    if (l.length < 2) go(l[0]); else this.popup(l.map((c) => [c.name, () => go(c)]), x, y);
  }
  popup(a, x, y) {
    const m = this.$('i-ctx'); a = a.slice(0, 18); m.innerHTML = a.map(([n], i) => `<button data-n="${i}">${n}</button>`).join(''); m.hidden = false; m.style.left = `${Math.min(x, innerWidth - 190)}px`; m.style.top = `${Math.min(y, innerHeight - a.length * 36 - 12)}px`; m.onclick = (e) => { const n = e.target.dataset.n; if (n) a[n][1](); m.hidden = true; }; this.$('i-tip').hidden = true;
  }

  // ---------- миша ----------
  uidAt(e) { const q = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-uid]'); return q ? +q.dataset.uid : null; }
  item(uid) { return uid === null ? null : this.world.locate(this.me, uid)?.it ?? null; }
  owner(uid) { return this.world.nearbyCars(this.me).find((v) => v.uid === uid) ?? this.world.nearbyBodies(this.me).find((z) => z.uid === uid) ?? this.world.nearbyFires(this.me).find((f) => f.uid === uid) ?? this.world.nearbyBoxes(this.me).find((b) => b.uid === uid) ?? this.item(uid); }
  target(x, y) {
    const D = this.drag, q = document.elementFromPoint(x, y); if (!q) return null; const g = q.closest('[data-grid]'), s = q.closest('[data-gear]'), a = q.closest('[data-att]');
    // Річ у руках і будь-яка інша поєднуються в обидва боки
    const u = q.closest('[data-uid]'), T = u && this.item(+u.dataset.uid), hand = inHands(this.world, this.me);
    if (T && hand && T !== D.it && (T === hand || D.it === hand)) { const other = T === hand ? D.it : T, l = combos(this.world, this.me, other); if (l.length) return { el: u, ok: l[0].ok, why: l[0].why, mix: other }; }
    if (g) { const o = this.owner(+g.dataset.grid), b = g.getBoundingClientRect(), [w, h] = sizeOf(D.it, D.r), k = Math.round((x - b.left) / C - w / 2), l = Math.round((y - b.top) / C - h / 2), S = o && cargoSize(o); if (!o) return null; const X = Math.max(0, Math.min(S[0] - w, k)), Y = Math.max(0, Math.min(S[1] - h, l)), cx = Math.floor((x - b.left) / C), cy = Math.floor((y - b.top) / C), same = o.cargo.find((c) => c !== D.it && c.item === D.it.item && (ITEMS[c.item].stack ?? 1) > c.count && cx >= c.cx && cy >= c.cy && cx < c.cx + sizeOf(c)[0] && cy < c.cy + sizeOf(c)[1]); return { el: g, box: [X * C, Y * C, w * C, h * C], ok: !!same || canPlace(o, D.it, X, Y, D.r), to: { kind: 'cargo', owner: o.uid, x: same ? cx : X, y: same ? cy : Y, r: D.r } }; }
    if (a) { const o = this.owner(+a.dataset.owner); return { el: a, ok: !!o && fitsAtt(o, a.dataset.att, D.it), to: { kind: 'att', owner: +a.dataset.owner, slot: a.dataset.att } }; }
    if (s) return { el: s, ok: s.dataset.gear === 'carry' || !!ITEMS[D.it.item].slots?.includes(s.dataset.gear), to: { kind: 'gear', slot: s.dataset.gear } };
    const big = q.closest('.gun .big'); if (big) { const o = this.owner(+big.dataset.uid), slot = ITEMS[D.it.item].att; return { el: big, ok: typeof slot === 'string' && fitsAtt(o, slot, D.it), to: { kind: 'att', owner: o?.uid, slot } }; }
    if (q.closest('[data-ground]') || !q.closest('.col')) return { el: this.el.querySelector('.near'), ok: true, to: { kind: 'ground' } };
    return null;
  }
  ghost() { const D = this.drag, [w, h] = sizeOf(D.it, D.r); D.el.innerHTML = this.img(D.it, D.r); D.el.style.width = `${w * C}px`; D.el.style.height = `${h * C}px`; this.move(D.x, D.y); }
  move(x, y) {
    const D = this.drag, [w, h] = sizeOf(D.it, D.r); D.x = x; D.y = y; D.el.style.translate = `${x - w * C / 2}px ${y - h * C / 2}px`; this.mark?.classList.remove('ok', 'no'); this.cell?.remove();
    const T = (D.t = this.target(x, y)); if (!T) return; if (T.box) { this.cell = document.createElement('div'); this.cell.className = `cell ${T.ok ? 'ok' : 'no'}`; Object.assign(this.cell.style, { left: `${T.box[0]}px`, top: `${T.box[1]}px`, width: `${T.box[2]}px`, height: `${T.box[3]}px` }); T.el.append(this.cell); } else { this.mark = T.el; T.el.classList.add(T.ok ? 'ok' : 'no'); }
  }
  stop() { this.drag?.el.remove(); this.drag = this.press = null; this.mark?.classList.remove('ok', 'no'); this.cell?.remove(); this.sig = ''; }
  bind() {
    this.$('i-hand').addEventListener('click', (e) => this.craftClick(e));
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest?.('[data-sort], [data-gather], [data-src], [data-gad]'), D = b?.dataset; if (D?.sort) this.act({ type: 'sort', uid: +D.sort }); else if (D?.gather) this.act({ type: 'gather' }); else if (D?.src !== undefined) this.tab = D.src; else if (D?.gad) this.act({ type: 'gadget', uid: +D.gad, do: D.do, n: D.n === undefined ? undefined : +D.n });
      const h = !b && e.target.closest?.('[data-fold]'); if (h) { const k = h.dataset.fold; this.fold = { ...this.fold, [k]: !this.isOpen(k, !!h.dataset.def) }; try { localStorage.setItem('shutan-fold', JSON.stringify(this.fold)); } catch { /* сховище недоступне */ } }
    });
    this.$('i-near').addEventListener('click', (e) => { const D = e.target.dataset, z = D.all; if (D.cut) this.act({ type: 'butcher', id: +D.cut }); if (z) this.act({ type: 'loot', uid: +z }); if (D.tap) this.act({ type: 'tap', id: +D.tap }); if (D.rack) { const it = inHands(this.world, this.me); if (it) this.act({ type: 'put', uid: it.uid, to: { kind: 'att', owner: +D.car, slot: D.rack } }); } const F = e.target.closest?.('[data-fire]'); if (F && !F.disabled) this.act({ type: 'fire', uid: +F.dataset.fire, do: F.dataset.do }); const b = e.target.closest?.('[data-mount]'); if (b) this.act({ type: 'mount', owner: +b.dataset.car, slot: b.dataset.mount }); });
    let turn = null; const doll = this.$('i-doll'); doll.addEventListener('pointerdown', (e) => { turn = e.clientX; });
    this.el.addEventListener('pointerdown', (e) => { this.$('i-ctx').hidden = true; const it = this.item(this.uidAt(e)); if (!it) return; if (e.button === 2) this.menu(it, e.clientX, e.clientY); else if (e.button === 0 && e.shiftKey) this.quick(it); else if (e.button === 0) this.press = { it, x: e.clientX, y: e.clientY }; });
    this.el.addEventListener('dblclick', (e) => { const it = this.item(this.uidAt(e)); if (it) this.act({ type: hasItem(this.me, it.uid) ? (this.world.locate(this.me, it.uid).where.kind === 'att' ? 'take' : 'use') : 'take', uid: it.uid }); });
    addEventListener('pointermove', (e) => {
      if (!this.open) return; if (turn !== null) { this.doll.yaw += (e.clientX - turn) * 0.012; turn = e.clientX; }
      const p = this.press; if (p && !this.drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) { const el = document.createElement('div'); el.className = 'ghost'; this.root.append(el); this.drag = { it: p.it, r: p.it.cr ?? 0, el, x: e.clientX, y: e.clientY }; this.$('i-tip').hidden = true; this.ghost(); }
      if (this.drag) { this.move(e.clientX, e.clientY); return; }
      const uid = this.uidAt(e), it = this.item(uid), t = this.$('i-tip'); this.hover = it; t.hidden = !it || !this.$('i-ctx').hidden; if (it) { if (t.dataset.u !== `${uid}`) { t.dataset.u = uid; } t.innerHTML = this.describe(it); t.style.left = `${Math.min(e.clientX + 18, innerWidth - 290)}px`; t.style.top = `${Math.min(e.clientY + 18, innerHeight - t.offsetHeight - 8)}px`; }
    });
    addEventListener('pointerup', () => { turn = null; const D = this.drag; if (D) { const T = D.t; this.stop(); if (T?.mix) this.choose(T.mix, D.x, D.y); else if (T?.ok) this.act({ type: 'put', uid: D.it.uid, to: T.to }); } this.press = null; });
  }
  /** Shift+ЛКМ: чуже в сумку, своє у відкрите сховище, багажник поруч або в рюкзак. */
  quick(it) {
    const f = this.world.locate(this.me, it.uid); if (!f) return; if (!hasItem(this.me, it.uid)) return this.act({ type: 'take', uid: it.uid });
    const W = this.world, near = [...W.nearbyBoxes(this.me), ...W.nearbyLoot(this.me).map((l) => l.it).filter((q) => ITEMS[q.item].kind === 'box')], car = near.find((b) => `b${b.uid}` === this.tab) ?? W.nearbyCars(this.me)[0] ?? near[0], back = this.me.gear.back, to = car ?? (back?.cargo && back !== it && f.where.owner !== back ? back : null); if (to) this.act({ type: 'stow', uid: it.uid, to: to.uid });
  }
  craftClick(e) { const b = e.target.closest?.('[data-craft]'); if (b && !b.disabled) this.act({ type: 'craft', id: b.dataset.craft }); }
  key(c) {
    if (c === 'KeyR' && this.drag) { this.drag.r = this.drag.r ? 0 : 1; this.ghost(); }
    if (/^Digit[1-8]$/.test(c) && this.hover && hasItem(this.me, this.hover.uid)) this.act({ type: 'assign', uid: this.hover.uid, i: +c[5] - 1 });
  }
}
