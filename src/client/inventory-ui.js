import { CAMP } from '../sim/config.js';
import { FIRE_MODS, burnRate, cookRate, fireSlots, holdsWater, inside as liquid, maxFuel } from '../sim/camp.js';
import { ATT, GEAR, ITEMS, careTrouble, condWord, fitsAtt, freeSlot, partFor, quarters, weaponStats } from '../sim/items.js';
import { allItems, canPlace, cargoSize, hasItem, sizeOf } from '../sim/inventory.js';
import { VEHICLES, carTrouble, slotsOf } from '../sim/vehicles.js';
import { combos, inHands, nearItems, takesPart } from '../sim/combine.js';
import { RECIPES, canCraft, cargoCount, clothOf, has } from '../sim/survival.js';
import { ILLS, MEDS, bloodName, illName, spoiled, stage } from '../sim/health.js';
import { JOBS, KINDS } from '../sim/zombies.js';
import { MODULES, TIERS, WEARABLES, guardOf, wornStats } from '../sim/wear.js';
import { Doll } from './doll.js';

const C = 42, LEFT = ['head', 'face', 'body', 'hands', 'legs', 'feet'], RIGHT = ['shoulder', 'shoulder2', 'holster', 'melee', 'vest', 'back'];
const BUILD = [['Двигун', ['engine', 'carb', 'gen', 'rad', 'battery', 'plug']], ['Кузов', ['hood', 'trunk', 'doorL', 'doorR', 'seat']], ['Колеса', ['wheel1', 'wheel2', 'wheel3', 'wheel4']]];
/** Що дає модуль, якщо цього не видно з чисел. */
const ABOUT = { nvg: 'N: увімкнути нічне бачення', headset: 'Зомбі чутно за сотню метрів', filter: 'Маска захищає від отрути набагато краще', steelplate: 'Важка, але тримає довго', ceramic: 'Захищає найкраще, та швидше кришиться', softplate: 'Легкий, тримає слабше', bedroll: 'Під рюкзак', medpatch: 'Прикраса', flagpatch: 'Прикраса', helmetcover: 'Шолом не блищить і зливається з лісом' };
const esc = (s) => s.replace(/"/g, '&quot;');

/** Екран інвентарю: поруч, персонаж, спорядження. Тільки показує стан світу і шле дії. */
export class InventoryUI {
  constructor(root, icons, act) {
    this.icons = icons; this.act = act; this.doll = new Doll(icons); this.drag = null; this.sig = '';
    root.insertAdjacentHTML('beforeend', `<div class="inv" id="inv" hidden>
      <section class="col near" data-ground><h2>Поруч</h2><div class="body" id="i-near"></div></section>
      <section class="col me"><div class="gear" id="i-gl"></div><canvas id="i-doll" width="420" height="840"></canvas><div class="gear" id="i-gr"></div><div class="hands" id="i-hand" data-gear="carry"></div><div class="sum" id="i-sum"></div></section>
      <section class="col mine"><h2>Спорядження</h2><div class="body" id="i-mine"></div></section>
      <p class="help"><kbd>ЛКМ</kbd>тягнути <kbd>R</kbd>повернути <kbd>2×ЛКМ</kbd>вжити, взяти <kbd>ПКМ</kbd>меню <kbd>річ на річ у руках</kbd>поєднати <kbd>1–8</kbd>у швидку комірку</p></div><div class="tip" id="i-tip" hidden></div><div class="ctx" id="i-ctx" hidden></div>`);
    this.$ = (id) => root.querySelector(`#${id}`); this.el = this.$('inv'); this.root = root; this.ctx = this.$('i-doll').getContext('2d'); this.bind();
  }
  get open() { return !this.el.hidden; }
  show(v) { this.el.hidden = !v; this.sig = ''; if (!v) { this.stop(); this.$('i-tip').hidden = this.$('i-ctx').hidden = true; this.hover = null; } }

  // ---------- розмітка ----------
  img(it, r = 0) { const [w, h] = ITEMS[it.item].size; return `<img draggable="false" alt="${esc(ITEMS[it.item].name)}" src="${this.icons.get(it)}" style="width:${w * C}px;height:${h * C}px;${r ? `transform:translate(${h * C}px,0) rotate(90deg);transform-origin:0 0;` : ''}">`; }
  note(it) {
    const d = ITEMS[it.item]; if (d.cap) { const g = this.gunOf(it), n = quarters(g ? g.ammo : it.ammo, d.cap); return `<span class="lvl" title="Приблизно, на вагу">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`; }
    if (it.item === 'bloodbag') return it.known ? it.blood.replace('-', '−') : '?'; if (holdsWater(it)) return it.soup ? `юшка ${it.soup.left}` : it.water ? `${it.water}/${d.vol}` : ''; if (it.item === 'radio') return it.on ? 'увімк.' : ''; if (it.lit) return 'горить'; if (d.uses && it.left) return it.left; if (it.heat > 1 && (d.cooked || d.onStick)) return this.done(it);
    if (d.load === 'mag' && !it.att.mag) return 'без маг.'; return !d.mag && it.count > 1 ? it.count : ''; }
  /** Скільки вже просмажилося, у відсотках. */
  done(it, full) { const d = ITEMS[it.item], k = full ?? (d.onStick ? CAMP.stick : CAMP.roast); return d.cooked ? `${Math.min(99, Math.round((it.heat ?? 0) / k * 100))}%` : d.burns ? 'готове' : ''; }
  /** Зброя, у якій стоїть цей магазин. */
  gunOf(it) { const w = this.world.locate(this.me, it.uid)?.where; return w?.kind === 'att' ? w.owner : null; }
  /** Стан здоров'я: кров, рани, хвороби, ліки й що робити. */
  health() {
    const m = this.me, l = [], add = (bad, name, about = '') => l.push(`<li class="${bad ? 'bad' : ''}"><b>${name}</b>${about ? `<span>${about}</span>` : ''}</li>`);
    if (m.bleeding) add(true, `Відкриті рани: ${m.bleeding}`, m.tie > 0 ? `Джгут протримає ще ${Math.ceil(m.tie)} с, перев'яжи` : 'Бинт спинить кров, джгут дасть час'); if (m.blood < 60) add(m.blood < 45, 'Мало крові', 'Переливання: фізрозчин або сумісна кров');
    if (m.germs >= 20) add(m.germs > 50, 'Рана брудна', 'Обробити антисептиком, доки не загноїлась'); if (m.broken) add(true, 'Зламана нога', 'Потрібна шина. Знеболювальне дає ходити'); if (m.warmth < 45) add(m.warmth < 25, 'Замерзаєш', 'Вогонь, сухий одяг, дах');
    for (const [k, v] of Object.entries(m.ills)) add(v >= 35, `${illName(k, v)}, ${stage(v)}`, ILLS[k].about); for (const [k, t] of Object.entries(m.meds)) l.push(`<li class="ok"><b>${MEDS[k]}</b><span>ще ${t > 60 ? `${Math.round(t / 60)} хв` : `${Math.ceil(t / 5) * 5} с`}</span></li>`);
    return `<div class="box health"><h3>Стан<b>${m.bloodKnown ? `Група ${bloodName(m.bloodType)}` : 'Група крові невідома'}</b></h3>${l.length ? `<ul>${l.join('')}</ul>` : '<p>Здоров\'я в порядку.</p>'}</div>`;
  }
  /** Рівень речі (риски) і її стан (смужка внизу). */
  badge(it) { const d = ITEMS[it.item], c = it.cond ?? 100; return `${d.kind === 'wear' ? `<i class="tier t${d.tier}" title="Рівень ${d.tier} з 4">${TIERS[d.tier]}</i>` : ''}${d.hp && ['wear', 'module'].includes(d.kind) && c < 99.5 ? `<i class="wearbar ${c <= 0 ? 'dead' : c < 35 ? 'low' : c < 60 ? 'mid' : ''}"><u style="width:${Math.max(4, c)}%"></u></i>` : ''}`; }
  hot(it) { const i = this.me.hotbar.indexOf(it.uid); return i >= 0 ? `<em>${i + 1}</em>` : ''; }
  tile(it, style = '', r = 0) { const [w, h] = sizeOf(it, r); return `<div class="it${this.me.held === it.uid ? ' held' : ''}${this.mates?.has(it.uid) ? ' mate' : ''}" data-uid="${it.uid}" style="width:${w * C}px;height:${h * C}px;${style}">${this.img(it, r)}${this.hot(it)}${this.badge(it)}<small>${this.note(it)}</small></div>`; }
  grid(o) { const [w, h] = cargoSize(o); return `<div class="grid" data-grid="${o.uid}" style="width:${w * C}px;height:${h * C}px">${o.cargo.map((it) => this.tile(it, `left:${it.cx * C}px;top:${it.cy * C}px;`, it.cr)).join('')}</div>`; }
  fitImg(it) { return `<img class="fit" draggable="false" alt="${esc(ITEMS[it.item].name)}" src="${this.icons.get(it)}">`; }
  atts(o) { return `<div class="atts">${(o.fire ? fireSlots(o) : o.type ? Object.keys(o.att) : ITEMS[o.item].att).map((s) => { const a = o.att?.[s]; return `<div class="att" data-att="${s}" data-owner="${o.uid}"${a ? ` data-uid="${a.uid}"` : ''}>${a ? `${this.fitImg(a)}${o.fire || ITEMS[a.item].kind === 'module' ? `<small>${o.fire && !holdsWater(a) ? this.done(a) : this.note(a)}</small>${this.badge(a)}` : ''}` : ''}<span>${ATT[s]}</span></div>`; }).join('')}</div>`; }
  /** Коротко про річ на тобі: рівень, стан, зайняті гнізда. */
  fit(o) { const l = ITEMS[o.item].att ?? [], c = o.cond ?? 100; return `рівень ${TIERS[ITEMS[o.item].tier]}${c < 99.5 ? `, ${Math.ceil(c)}%` : ''}${l.length ? `, модулі ${l.filter((s) => o.att?.[s]).length}/${l.length}` : ''}`; }
  /** Одяг або рюкзак: кишені, модулі й уміст кожного підсумка. */
  wear(o) { const pouch = Object.values(o.att ?? {}).filter((a) => a?.cargo && ITEMS[a.item].kind === 'module'); return `${o.cargo ? this.grid(o) : ''}${ITEMS[o.item].att ? this.atts(o) : ''}${pouch.map((a) => `<h4>${ITEMS[a.item].name}</h4>${this.grid(a)}`).join('')}`; }
  /** Вогнище: пальне, посуд і рожен, що готується, що добудувати. */
  fire(f) {
    const near = nearItems(this.world, this.me), on = f.fuel > 0, min = Math.round(f.fuel / burnRate(this.world, f) / 6) * 6, slots = fireSlots(f), pots = Object.entries(f.att).filter(([s, a]) => a && s.startsWith('pot')).map(([, a]) => a);
    const state = (a) => (a.water > 0 && on ? (a.boil < CAMP.boil && a.dirty ? `закипає ${Math.round((a.boil ?? 0) / CAMP.boil * 100)}%` : a.cargo.length ? `вариться ${Math.min(99, Math.round((a.boil ?? 0) / CAMP.soup * 100))}%` : 'кипить') : a.cargo.length && on ? 'смажиться без води' : '');
    const mods = Object.entries(FIRE_MODS).filter(([k, M]) => !f.up[k] && (!M.after || f.up[M.after])).map(([k, M]) => { const need = Object.entries(M.need).map(([i, n]) => { const c = cargoCount(this.me, i, near); return [`${ITEMS[i].name} ${Math.min(n, c)}/${n}`, c >= n]; }); return `<button data-fire="${f.uid}" data-do="up" data-mod="${k}" ${need.every(([, ok]) => ok) ? '' : 'disabled'} title="${esc(M.about)}"><b>${M.name}</b><span>${need.map(([t, ok]) => `<i class="${ok ? 'ok' : ''}">${t}</i>`).join(', ')}. ${M.about}</span></button>`; }).join('');
    return `<div class="box fire"><h3>${f.up.stove ? 'Кам\'яна піч' : 'Вогнище'}<b>${on ? `горітиме ${min >= 60 ? `${Math.floor(min / 60)} хв ${min % 60} с` : `${Math.max(5, min)} с`}` : 'не горить'}</b></h3><div class="meter"><i style="width:${Math.max(0, f.fuel) / maxFuel(f) * 100}%"></i></div>${slots.length ? this.atts(f) : '<p>Щоб поставити казан чи повісити м\'ясо, збудуй рожен або піч.</p>'}${pots.map((a) => `<h4 class="row">${ITEMS[a.item].name}<b>${[holdsWater(a) ? liquid(a) : '', state(a)].filter(Boolean).join(', ')}</b></h4>${this.grid(a)}`).join('')}<div class="do"><button data-fire="${f.uid}" data-do="feed">${on ? 'Підкинути' : 'Розпалити'}</button>${on ? `<button data-fire="${f.uid}" data-do="out">Загасити</button>` : ''}</div>${mods ? `<h4>Облаштувати</h4><div class="craft">${mods}</div>` : ''}</div>`;
  }
  /** Збірка авто: що стоїть, чого бракує і що з цього вже є під рукою. */
  build(v) {
    const all = slotsOf(v.type), done = all.filter((s) => v.att[s]).length, tools = this.world.toolsNear(this.me), d = VEHICLES[v.type];
    const cell = (s) => { const a = v.att[s], id = partFor(s), name = s === 'hood' && d.rear ? 'Кришка двиг.' : ATT[s]; if (a) return `<div class="att" data-att="${s}" data-owner="${v.uid}" data-uid="${a.uid}">${this.fitImg(a)}<span>${name}</span></div>`;
      const near = this.world.partNear(this.me, s); return `<div class="att miss${near ? ' can' : ''}" data-att="${s}" data-owner="${v.uid}" title="${near ? 'Натисни, щоб встановити' : `Потрібно: ${esc(ITEMS[id].name)}`}">${this.fitImg({ item: id, att: {} })}${near ? `<button data-mount="${s}" data-car="${v.uid}">${name}</button>` : `<span>${name}</span>`}</div>`; };
    return `<h4 class="row">Збірка<b>${done} з ${all.length}</b></h4>${BUILD.map(([n, l]) => `<h5>${n}</h5><div class="atts">${l.filter((s) => all.includes(s)).map(cell).join('')}</div>`).join('')}<p>${tools ? 'Інструменти поруч. Подвійне клацання по деталі знімає її.' : 'Великі деталі ставить і знімає набір інструментів: поклади його в сумку, багажник або поруч.'}${v.raw ? ' Скло, фари, бампери й фарбу додасть ремонт набором інструментів.' : ''}</p>`;
  }
  recipe(id) {
    const R = RECIPES[id], me = this.me, near = nearItems(this.world, me), can = canCraft(me, id, near), need = Object.entries(R.need).map(([i, n]) => { const c = cargoCount(me, i, near); return [`${ITEMS[i].name} ${Math.min(n, c)}/${n}`, c >= n]; });
    if (R.tool) need.push([ITEMS[R.tool].name, has(me, R.tool, near)]); if (R.cloth) need.push(['зайвий одяг', !!clothOf(me)]);
    return `<button data-craft="${id}" ${can ? '' : 'disabled'} title="${esc(R.about)}"><b>${R.name}</b><span>${need.map(([t, ok]) => `<i class="${ok ? 'ok' : ''}">${t}</i>`).join(', ')}</span></button>`;
  }
  /** Велике вікно рук: що тримаєш, модулі або вміст цієї речі і з чим вона поєднується. */
  handBox() {
    const it = inHands(this.world, this.me); if (!it) return '<h3>В руках<b>порожньо</b></h3><p>Перетягни сюди будь-яку річ</p>'; const l = Object.entries(RECIPES).filter(([, R]) => takesPart(R, it)), d = ITEMS[it.item];
    return `<h3>В руках: ${d.name}<b>${this.note(it)}</b></h3><div class="view"><div class="pic" data-uid="${it.uid}">${this.fitImg(it)}</div>${d.kind === 'wear' ? this.wear(it) : Array.isArray(d.att) ? this.atts(it) : `${holdsWater(it) ? `<p>${liquid(it)}</p>` : ''}${it.cargo ? this.grid(it) : ''}`}${l.length ? `<div class="craft">${l.map(([id]) => this.recipe(id)).join('')}</div>` : ''}</div>`;
  }
  /** Тіло зомбі поруч: одяг, сумки з умістом, кишені. */
  body(z) {
    const worn = Object.entries(z.att).filter(([, a]) => a), cell = ([s, a]) => `<div class="att" data-att="${s}" data-owner="${z.uid}" data-uid="${a.uid}">${this.fitImg(a)}${this.badge(a)}<span>${GEAR[s]}</span></div>`;
    return `<div class="box"><h3>Тіло: ${KINDS[z.kind].name}<b>${JOBS[z.job].name}</b></h3>${worn.length ? `<div class="atts">${worn.map(cell).join('')}</div>` : ''}<h4>Кишені</h4>${this.grid(z)}${worn.filter(([, a]) => a.cargo?.length || Object.values(a.att ?? {}).some(Boolean)).map(([, a]) => `<h4>${ITEMS[a.item].name}</h4>${this.wear(a)}`).join('')}<div class="do"><button data-all="${z.uid}">Забрати все</button><button data-cut="${z.id}">Розібрати ножем</button></div></div>`;
  }
  slot(s) { const it = this.me.gear[s]; return `<div class="gs${it ? '' : ' empty'}${it && this.me.held === it.uid ? ' held' : ''}" data-gear="${s}"${it ? ` data-uid="${it.uid}"` : ''}>${it ? this.fitImg(it) + this.hot(it) + this.badge(it) + `<small>${this.note(it)}</small>` : `<span>${GEAR[s]}</span>`}</div>`; }

  update(world, me, t) {
    this.world = world; this.me = me; if (!this.open) return;
    if (!this.drag) {
      const near = world.nearbyLoot(me).map((l) => l.it), cars = world.nearbyCars(me).slice(0, 1), dead = world.nearbyBodies(me).slice(0, 3), fires = world.nearbyFires(me).slice(0, 1), sig = JSON.stringify([fires.map((f) => [f.uid, f.up, f.att, Math.round(f.fuel / 6)]), dead.map((z) => [z.uid, z.att, z.cargo]), me.gear, me.hotbar, me.held, near, cars.map((v) => [v.uid, v.att, v.cargo, Math.round(v.fuel), Math.round(v.hp), v.raw]), me.ills && Object.entries(me.ills).map(([k, v]) => [k, stage(v), v >= 80]), Object.entries(me.meds).map(([k, t]) => [k, Math.ceil(t / 5)]), me.bleeding, Math.ceil(me.tie), me.germs >= 20, me.germs > 50, me.blood < 60, me.blood < 45, me.broken, me.warmth < 45, me.warmth < 25, me.bloodKnown], (k, v) => (typeof v === 'number' && (k === 'heat' || k === 'boil' || (k === 'left' && v > 10)) ? Math.round(v * 2) : v)); // смаження міняється щомиті, перемальовуємо двічі на секунду
      if (sig !== this.sig) {
        this.sig = sig; this.doll.set(me); this.mates = new Set([...allItems(me), ...near].filter((it) => combos(world, me, it).some((c) => c.ok)).map((it) => it.uid));
        const keep = [this.$('i-near').scrollTop, this.$('i-mine').scrollTop];
        this.$('i-near').innerHTML = `${fires.map((f) => this.fire(f)).join('')}${dead.map((z) => this.body(z)).join('')}${cars.map((v) => { const d = VEHICLES[v.type], bad = carTrouble(v); return `<div class="box"><h3>${d.name}${v.raw ? ', каркас' : ''}<b>${Math.round(v.hp)}%</b></h3><div class="meter"><i style="width:${v.fuel / d.tank * 100}%"></i></div><p>Пальне ${Math.round(v.fuel)} з ${d.tank} л. ${bad ?? 'На ходу'}.</p>${this.build(v)}<h4>Багажник</h4>${this.grid(v)}</div>`; }).join('')}<div class="flow">${near.map((it) => this.tile(it)).join('')}</div>${near.length || cars.length || dead.length || fires.length ? '' : '<p>Тут нічого немає. Перетягни сюди річ, щоб викинути.</p>'}`;
        this.$('i-gl').innerHTML = LEFT.map((s) => this.slot(s)).join(''); this.$('i-gr').innerHTML = RIGHT.map((s) => this.slot(s)).join('');
        const guns = ['shoulder', 'shoulder2', 'holster'].map((s) => me.gear[s]).filter((g) => g && Array.isArray(ITEMS[g.item].att) && g.uid !== me.held), boxes = ['vest', 'back', 'body', 'legs', 'head', 'face', 'hands', 'feet'].map((s) => me.gear[s]).filter((o) => o && (o.cargo || ITEMS[o.item].att)); this.$('i-hand').innerHTML = this.handBox(); this.$('i-hand').classList.toggle('full', !!inHands(world, me));
        this.$('i-mine').innerHTML = guns.map((g) => `<div class="box gun"><h3>${ITEMS[g.item].name}<b>${this.note(g)}</b></h3><div class="big" data-uid="${g.uid}">${this.fitImg(g)}</div>${this.atts(g)}</div>`).join('') + boxes.map((o) => `<div class="box"><h3>${ITEMS[o.item].name}<b>${this.fit(o)}</b></h3>${this.wear(o)}</div>`).join('') || '<p>Одяг із кишенями дає місце для речей.</p>';
        this.$('i-mine').insertAdjacentHTML('afterbegin', this.health()); this.$('i-mine').insertAdjacentHTML('beforeend', `<div class="box craft"><h3>Майстрування</h3>${Object.keys(RECIPES).map((id) => this.recipe(id)).sort((a, b) => a.includes(' disabled ') - b.includes(' disabled ')).join('')}</div>`); // спершу те, що можна зробити зараз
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
    if (d.warm) b.push(`Тепло +${d.warm}°`); if (d.med) for (const k of Object.keys(d.med)) b.push({ abx: 'Проти запалення, холери й зараження. Для важкої форми потрібно дві', pain: 'Знімає біль і жар, зі зламаною ногою можна йти', morphine: 'Сильно знеболює: зі зламаною ногою можна бігти', rush: 'Повні сили на хвилину, рятує від несумісної крові', vitamins: 'Зміцнюють: рідше хворієш, застуда минає швидше', coal: 'Допомагає від отруєння' }[k]);
    if (d.clean) b.push('Знезаражує рани'); if (d.tie) b.push(`Миттю спиняє кров на ${d.tie} с, далі потрібен бинт`); if (d.draw) b.push('Бере 35% твоєї крові в пакет про запас'); if (d.needs) b.push(`Потрібно: ${ITEMS[d.needs].name}`); if (d.test) b.push('Показує твою групу, потім групу в пакеті без етикетки'); if (it.item === 'ivset') b.push('Для пакета крові або фізрозчину, на один раз'); if (it.item === 'chlorine') b.push('Річкову воду можна пити без ризику');
    if (it.item === 'bloodbag') b.push(it.known ? `Група ${bloodName(it.blood)}` : it.own ? 'Твоя кров, групу не перевірено' : 'Етикетка стерлася: перевір тестом', spoiled(this.world, it) ? 'Зіпсувалася: небезпечно' : 'Чужа несумісна кров шкодить');
    if (d.cap) b.push(`Набої: ${ITEMS[d.ammo].name}`); if (d.splint) b.push('Лікує перелом'); if (d.raw) b.push('Сире: може стати зле, посмаж'); if (d.kind === 'material') b.push('Для майстрування'); if (d.care) b.push({ gun: 'Для вогнепальної зброї: візьми її в руки й застосуй', blade: 'Гострить ножі, сокири, мачете', any: 'Підмотує держак чи приклад, лише до середнього стану. Йде й на саморобки, одяг і взуття', cloth: 'Зашиває одяг, взуття й рюкзаки. Без вибору бере найгіршу річ', armor: 'Лагодить шоломи, бронежилети, плити й щитки' }[d.care.on]); if (d.kind === 'module') b.push(MODULES[it.item] ? `Гніздо: ${ATT[d.att]?.toLowerCase() ?? ATT[`${d.att}1`]?.toLowerCase()}. ${ABOUT[it.item] ?? ''}` : it.item === 'radio' ? 'Чіпляється на груди. Увімкнена час від часу передає погоду, орди й місця поруч, але шумить' : `${{ mag: 'Лише магазини', medical: 'Лише ліки' }[d.only?.[0]] ?? 'Будь-які речі'}. Чіпляється на розвантаження, бронежилет, рюкзак`); if (d.kind === 'wear' && d.att) b.push(`Модулі (${d.att.filter((s) => it.att?.[s]).length} з ${d.att.length}): ${[...new Set(d.att.map((s) => ATT[s].toLowerCase()))].join(', ')}`); if (['wear', 'module'].includes(d.kind)) { if (d.dry) b.push(`Від дощу ${Math.round(d.dry * 100)}%`); if (d.air) b.push(`Від отрути ${Math.round(d.air * 100)}%`); if (d.hide) b.push(d.hide > 0 ? `Маскування: видно на ${Math.round(d.hide * 100)}% менше` : `Яскраве: видно на ${Math.round(-d.hide * 100)}% більше`); if (d.slow) b.push(`Важке: швидкість −${Math.round(d.slow * 1000) / 10}%`); if (d.rest) b.push('Біля вогню відпочинок удвічі швидший'); } if (holdsWater(it)) b.push(liquid(it)[0].toUpperCase() + liquid(it).slice(1), d.cook ? 'На вогні: вода й м\'ясо дають юшку, брудна вода стає чистою' : 'Набрати в колодязі чи водоймі: E'); if (it.dirty && !holdsWater(it)) b.push('Вода брудна: скип\'яти або знезаразь'); if (it.item === 'pan') b.push('На печі чи рожні смажить м\'ясо'); if (d.life) b.push(`Лишилося пострілів: ${(it.left ?? d.life) > d.life * 0.6 ? 'багато' : (it.left ?? d.life) > d.life * 0.25 ? 'небагато' : 'майже нічого'}`); if (it.item === 'map') b.push('M: розгорнути'); if (it.item === 'compass') b.push('Показує сторони світу вгорі екрана й точне місце на мапі'); if (it.item === 'stick') b.push('Для вогнища, рожна, смолоскипа, м\'яса. Довга: у руках ЛКМ ламає її на дрова'); if (d.onStick) b.push(d.cooked ? 'Візьми в руки й стань біля вогню' : 'Готове'); if (d.chop) b.push('Рубає дерева на дрова'); if (d.sharp && !d.chop) b.push('Гостре: можна білувати дичину'); if (d.silent) b.push('Майже безшумний, стріли можна підібрати'); if (d.tough > 1) b.push('Саморобка: зношується й клинить частіше');
    if (d.mod) for (const [k, v] of Object.entries(d.mod)) { const p = Math.round((v - 1) * 100); b.push({ spread: `Розкид ${p}%`, kick: `Віддача ${p}%`, noise: `Гучність ${p > 0 ? '+' : ''}${p}%`, damage: `Шкода ${p}%`, zoom: `Збільшення ${v}×`, reload: `Перезарядка +${p}%` }[k]); }
    if (d.light) b.push(d.kind === 'module' ? 'Ліхтарик світить майже удвічі яскравіше, клавіша F' : 'Світить удвічі яскравіше, клавіша F'); if (d.fits) b.push(`Для: ${d.fits.map((f) => ITEMS[f].name).join(', ')}`);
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
    if (d.kind === 'module' && this.world.locate(this.me, it.uid).where.kind !== 'att' && Object.values(this.me.gear).some((g) => g && g !== it && ITEMS[g.item].kind === 'wear' && freeSlot(g, it))) a.push(['Причепити', () => this.act({ type: 'use', uid: it.uid })]); else if (it.item === 'radio' && mine) a.push([it.on ? 'Вимкнути' : 'Увімкнути', () => this.act({ type: 'use', uid: it.uid })]);
    if (it.item === 'map' && mine) a.push(['Розгорнути', () => this.act({ type: 'use', uid: it.uid })]); if (d.kind === 'light' && mine) a.push([it.lit ? 'Погасити' : 'Запалити', () => this.act({ type: 'use', uid: it.uid })]); if (d.kind === 'cookware' && (it.soup || it.water)) a.push([it.soup ? 'З\'їсти порцію юшки' : 'Випити', () => this.act({ type: 'use', uid: it.uid })]);
    if (it.item === 'stick' && mine) a.push(['Зламати на дрова', () => this.act({ type: 'craft', id: 'snap' })]); if (mine && (inHand ? d.cap : d.mag && this.me.held === it.uid)) a.push(['Глянути, скільки набоїв', () => this.act({ type: 'check' })]);
    if (d.kind === 'food') a.push(['З\'їсти', () => this.act({ type: 'use', uid: it.uid })]); if (d.kind === 'drink') a.push(['Випити', () => this.act({ type: 'use', uid: it.uid })]);
    if (['medical', 'service', 'care'].includes(d.kind)) a.push(['Використати', () => this.act({ type: 'use', uid: it.uid })]);
    const gun = this.gunOf(it); if (mine && d.cap) { if ((gun ?? it).ammo < d.cap) a.push([inHand ? 'Набити набоями' : 'Взяти в руки й набити', () => this.act({ type: 'fill', uid: it.uid })], ['Додати один набій', () => this.act({ type: 'fill', uid: it.uid, n: 1 })]); if ((gun ?? it).ammo) a.push(['Розрядити', () => this.act({ type: 'unload', uid: it.uid })], ['Вийняти один набій', () => this.act({ type: 'unload', uid: it.uid, n: 1 })]); if (!gun) a.push(['Вставити у зброю', () => this.act({ type: 'seat', uid: it.uid })]); }
    if (mine && d.mag) { if (it.att?.mag) a.push(['Вийняти магазин', () => this.act({ type: 'take', uid: it.att.mag.uid })]); if (d.load !== 'mag' && it.ammo < weaponStats(it).mag) a.push(['Додати один набій', () => this.act({ type: 'fill', uid: it.uid, n: 1 })]); if (it.ammo) a.push(['Розрядити', () => this.act({ type: 'unload', uid: it.uid })], ['Вийняти один набій', () => this.act({ type: 'unload', uid: it.uid, n: 1 })]); }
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
    const m = this.$('i-ctx'); m.innerHTML = a.map(([n], i) => `<button data-n="${i}">${n}</button>`).join(''); m.hidden = false; m.style.left = `${Math.min(x, innerWidth - 190)}px`; m.style.top = `${Math.min(y, innerHeight - a.length * 36 - 12)}px`; m.onclick = (e) => { const n = e.target.dataset.n; if (n) a[n][1](); m.hidden = true; }; this.$('i-tip').hidden = true;
  }

  // ---------- миша ----------
  uidAt(e) { const q = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-uid]'); return q ? +q.dataset.uid : null; }
  item(uid) { return uid === null ? null : this.world.locate(this.me, uid)?.it ?? null; }
  owner(uid) { return this.world.nearbyCars(this.me).find((v) => v.uid === uid) ?? this.world.nearbyBodies(this.me).find((z) => z.uid === uid) ?? this.world.nearbyFires(this.me).find((f) => f.uid === uid) ?? this.item(uid); }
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
    for (const q of ['i-mine', 'i-hand']) this.$(q).addEventListener('click', (e) => this.craftClick(e));
    this.$('i-near').addEventListener('click', (e) => { const D = e.target.dataset, z = D.all; if (D.cut) this.act({ type: 'butcher', id: +D.cut }); if (z) this.act({ type: 'loot', uid: +z }); const F = e.target.closest?.('[data-fire]'); if (F && !F.disabled) this.act({ type: 'fire', uid: +F.dataset.fire, do: F.dataset.do, mod: F.dataset.mod }); const b = e.target.closest?.('[data-mount]'); if (b) this.act({ type: 'mount', owner: +b.dataset.car, slot: b.dataset.mount }); });
    let turn = null; const doll = this.$('i-doll'); doll.addEventListener('pointerdown', (e) => { turn = e.clientX; });
    this.el.addEventListener('pointerdown', (e) => { this.$('i-ctx').hidden = true; const it = this.item(this.uidAt(e)); if (!it) return; if (e.button === 2) this.menu(it, e.clientX, e.clientY); else if (e.button === 0) this.press = { it, x: e.clientX, y: e.clientY }; });
    this.el.addEventListener('dblclick', (e) => { const it = this.item(this.uidAt(e)); if (it) this.act({ type: hasItem(this.me, it.uid) ? (this.world.locate(this.me, it.uid).where.kind === 'att' ? 'take' : 'use') : 'take', uid: it.uid }); });
    addEventListener('pointermove', (e) => {
      if (!this.open) return; if (turn !== null) { this.doll.yaw += (e.clientX - turn) * 0.012; turn = e.clientX; }
      const p = this.press; if (p && !this.drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) { const el = document.createElement('div'); el.className = 'ghost'; this.root.append(el); this.drag = { it: p.it, r: p.it.cr ?? 0, el, x: e.clientX, y: e.clientY }; this.$('i-tip').hidden = true; this.ghost(); }
      if (this.drag) { this.move(e.clientX, e.clientY); return; }
      const uid = this.uidAt(e), it = this.item(uid), t = this.$('i-tip'); this.hover = it; t.hidden = !it || !this.$('i-ctx').hidden; if (it) { if (t.dataset.u !== `${uid}`) { t.dataset.u = uid; } t.innerHTML = this.describe(it); t.style.left = `${Math.min(e.clientX + 18, innerWidth - 290)}px`; t.style.top = `${Math.min(e.clientY + 18, innerHeight - t.offsetHeight - 8)}px`; }
    });
    addEventListener('pointerup', () => { turn = null; const D = this.drag; if (D) { const T = D.t; this.stop(); if (T?.mix) this.choose(T.mix, D.x, D.y); else if (T?.ok) this.act({ type: 'put', uid: D.it.uid, to: T.to }); } this.press = null; });
  }
  craftClick(e) { const b = e.target.closest?.('[data-craft]'); if (b && !b.disabled) this.act({ type: 'craft', id: b.dataset.craft }); }
  key(c) {
    if (c === 'KeyR' && this.drag) { this.drag.r = this.drag.r ? 0 : 1; this.ghost(); }
    if (/^Digit[1-8]$/.test(c) && this.hover && hasItem(this.me, this.hover.uid)) this.act({ type: 'assign', uid: this.hover.uid, i: +c[5] - 1 });
  }
}
