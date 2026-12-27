import { RIDES } from '../sim/rides.js';
import { SEASONS } from '../sim/season.js';
import { FLAGS, KITS } from '../sim/cheats.js';
import { ITEMS } from '../sim/items.js';
import { SPECIES } from '../sim/animals.js';
import { CLASSES, VEHICLES } from '../sim/vehicles.js';
import { SIDES } from '../sim/people.js';
import { KINDS as EVENTS } from '../sim/happenings.js';
import { KINDS } from '../sim/zombies.js';

const TABS = {
  gun: ['Зброя', ['weapon', 'ammo', 'mag', 'att']], wear: ['Одяг', ['wear']], mod: ['Модулі', ['module']], med: ['Медицина', ['medical']], eat: ['Їжа', ['food', 'drink', 'cookware']], car: ['Авто', ['part', 'service']], rest: ['Інше', null],
};
const KNOWN = Object.values(TABS).flatMap(([, k]) => k ?? []), opt = (o) => Object.entries(o).map(([k, d]) => `<option value="${k}">${d.name}</option>`).join(''), esc = (s) => s.replace(/"/g, '&quot;');

/** Чит-меню (F1). Лише шле дії cheat, усе вирішує світ. */
export class CheatMenu {
  constructor(root, icons, map, act) {
    this.icons = icons; this.act = (a) => { act({ type: 'cheat', ...a }); this.paint(); }; this.tab = 'gun'; this.warp = false; this.queue = [];
    const named = map.places.filter((p) => p.name).sort((a, b) => a.name.localeCompare(b.name, 'uk')); this.places = named;
    root.insertAdjacentHTML('beforeend', `<div class="cheat" id="cheat" hidden>
      <section class="c-l"><h2>Чит-меню</h2>
        <h3>Гравець</h3><div class="flags">${Object.entries(FLAGS).map(([k, [n, about]]) => `<label title="${esc(about)}"><input type="checkbox" data-flag="${k}"><span>${n}</span></label>`).join('')}</div>
        <div class="row"><button data-do="heal">Вилікувати</button><button data-do="dose">Опромінити</button><button data-do="scorch">Опік загравою</button><button data-do="booze">Хміль</button><button data-do="down">Тяжко поранити</button><button data-do="bone">Зламати ногу, тоді руку</button><button data-do="hurt">Поранити</button><button data-do="fix">Полагодити речі й авто</button><button data-do="skills">Навички: усі або нічого</button></div>
        <h3>Набори</h3><div class="row">${Object.entries(KITS).map(([k, K]) => `<button data-kit="${k}">${K.name}</button>`).join('')}</div>
        <h3>Створити поруч</h3>
        <div class="make"><select id="ch-z" aria-label="Вид зомбі"><option value="">Будь-який зомбі</option>${opt(Object.fromEntries(Object.entries(KINDS).filter(([, K]) => !K.human)))}</select><button data-make="zombie">Один</button><button data-make="zombie" data-n="8">Вісім</button></div>
        <div class="make"><select id="ch-s" aria-label="Чий загін">${opt(SIDES)}</select><button data-make="squad" data-n="3">Загін поруч</button><button data-do="war">Штурм табору</button><button data-do="union">Угруповання</button></div>
        <div class="make"><select id="ch-a" aria-label="Тварина">${opt(SPECIES)}</select><button data-make="animal">Створити</button></div>
        <div class="make"><select id="ch-v" aria-label="Авто">${CLASSES.map((c, i) => `<optgroup label="Клас «${c}»">${opt(Object.fromEntries(Object.entries(VEHICLES).filter(([, d]) => d.cls === i)))}</optgroup>`).join('')}</select><button data-make="car">Створити</button></div>
        <div class="make"><select id="ch-r" aria-label="Велосипед, мотоцикл, човен">${opt(RIDES)}</select><button data-make="ride">Створити</button></div>
        <div class="make"><select id="ch-e" aria-label="Подія">${opt(EVENTS)}</select><button data-make="happen">Подія поруч</button></div>
        <div class="row"><button data-do="home">Зайняти цей дім</button><button data-do="clear">Прибрати зомбі та хижаків поруч</button></div>
        <h3>Час і погода</h3><div class="row">${[['Світанок', 5.5], ['День', 13], ['Вечір', 19.5], ['Ніч', 0]].map(([n, h]) => `<button data-h="${h}">${n}</button>`).join('')}</div><div class="row"><button data-rain="0">Ясно</button><button data-rain="0.5">Дощ</button><button data-rain="1">Злива</button>${[['thunder', 'Гроза'], ['fog', 'Туман'], ['wind', 'Вітер'], ['blizzard', 'Хуртовина']].map(([k, n]) => `<button data-sky="${k}">${n}</button>`).join('')}<button data-do="bolt">Блискавка поруч</button></div><div class="row">${Object.entries(SEASONS).map(([k, s]) => `<button data-season="${k}">${s.name[0].toUpperCase() + s.name.slice(1)}</button>`).join('')}<button data-do="storm">Заграва</button><button data-do="grow">Дозріти врожай</button></div>
        <h3>Перенестися</h3><div class="make"><select id="ch-p" aria-label="Місце">${named.map((p, i) => `<option value="${i}">${p.name}</option>`).join('')}</select><button data-go>Перенести</button></div><div class="row"><button data-do="yard">До господарства</button><button data-do="train">До потяга</button><button data-do="tunnel">До колектора</button><button data-do="sunk">До затонулого</button><button data-do="rift">До найближчого зсуву</button><button data-do="spot">До гарячої плями</button><button data-do="haven">До безпечної зони</button><button data-do="lab">До лабораторії</button><button data-do="trust">Свій для торговців</button><button data-do="goal">До цілі завдання</button><button data-do="done">Виконати взяті завдання</button><button data-do="rep">Угруповання: друг або ворог</button></div>
        <label class="warp"><input type="checkbox" id="ch-w"><span>Подвійне клацання по мапі (M) переносить туди</span></label>
      </section>
      <section class="c-r"><div class="find"><input id="ch-q" type="search" placeholder="Знайти річ" aria-label="Знайти річ" autocomplete="off"><button data-close>Закрити</button></div><div class="chips">${Object.entries(TABS).map(([k, [n]]) => `<button data-tab="${k}">${n}</button>`).join('')}</div><div class="things" id="ch-i"></div><p class="foot" id="ch-say" role="status">Клацни річ, щоб отримати її</p></section></div>`);
    const $ = this.$ = (id) => root.querySelector(`#${id}`); this.el = $('cheat');
    $('ch-q').oninput = () => this.list(); $('ch-w').onchange = (e) => { this.warp = e.target.checked; };
    this.el.addEventListener('change', (e) => { const k = e.target.dataset.flag; if (k) this.act({ do: 'set', key: k, on: e.target.checked }); });
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
      if ('close' in d) return this.close?.(); if (d.tab) { this.tab = d.tab; $('ch-q').value = ''; return this.list(); }
      if (d.do) this.act({ do: d.do }); else if (d.kit) this.act({ do: 'kit', id: d.kit }); else if (d.h) this.act({ do: 'time', h: +d.h }); else if (d.sky) this.act({ do: 'sky', id: d.sky }); else if (d.season) this.act({ do: 'season', id: d.season }); else if (d.rain) this.act({ do: 'rain', v: +d.rain });
      else if (d.item) this.act({ do: 'give', item: d.item, n: ITEMS[d.item].stack ?? 1 }); else if (d.make) this.act({ do: d.make, kind: $({ squad: 'ch-s', zombie: 'ch-z', animal: 'ch-a', car: 'ch-v', happen: 'ch-e', ride: 'ch-r' }[d.make]).value, n: +(d.n ?? 1) });
      else if ('go' in d) { const p = named[+$('ch-p').value]; this.act({ do: 'go', x: p.x, z: p.z + (p.r ?? 20) * 0.4 }); this.close?.(); }
    });
  }
  show(v, me) { this.el.hidden = !v; if (v) { this.me = me; this.paint(); if (!this.$('ch-i').children.length) this.list(); } }
  paint() { for (const e of this.el.querySelectorAll('[data-flag]')) e.checked = !!this.me?.cheat?.[e.dataset.flag]; }
  /** Відповідь світу («Отримано: …») видно тут, бо решту екрана приховано. */
  say(t) { this.$('ch-say').textContent = t; }
  list() {
    const q = this.$('ch-q').value.trim().toLowerCase(), kinds = TABS[this.tab][1], l = Object.entries(ITEMS).filter(([, d]) => (q ? d.name.toLowerCase().includes(q) : kinds ? kinds.includes(d.kind) : !KNOWN.includes(d.kind)));
    for (const b of this.el.querySelectorAll('[data-tab]')) b.classList.toggle('on', !q && b.dataset.tab === this.tab);
    this.$('ch-i').innerHTML = l.map(([id, d]) => `<button data-item="${id}" title="${esc(d.name)}"><img alt="" draggable="false"><span>${d.name}</span></button>`).join('') || '<p>Такої речі немає.</p>'; this.queue = [...this.$('ch-i').querySelectorAll('[data-item]')]; this.$('ch-i').scrollTop = 0;
  }
  /** Іконки малюємо по кілька за кадр, щоб список відкривався одразу. */
  step() { if (this.el.hidden) return; const t = performance.now(); while (this.queue.length && performance.now() - t < 8) { const b = this.queue.shift(); if (b.isConnected) b.firstChild.src = this.icons.get({ item: b.dataset.item, att: {}, count: 1, ammo: 0 }); } }
}
