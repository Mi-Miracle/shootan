import { buildMenu, search } from './cheatlist.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Чит-меню (F1). Що де лежить, каже cheatlist.js; тут лише екран. Шле дії cheat, усе вирішує світ. */
export class CheatMenu {
  constructor(root, icons, map, act) {
    this.icons = icons; this.act = (a) => { act({ type: 'cheat', ...a }); this.paint(); }; this.warp = false; this.queue = []; this.cards = []; this.n = 1;
    this.menu = buildMenu(map.places); this.tab = this.menu[0]; this.sub = Object.fromEntries(this.menu.map((t) => [t.id, t.subs[0]])); // у кожній вкладці пам'ятаємо свою підвкладку
    root.insertAdjacentHTML('beforeend', `<div class="cheat" id="cheat" hidden>
      <header><h2>Чит-меню</h2><input id="ch-q" type="search" placeholder="Знайти річ, авто, істоту, місце чи дію" aria-label="Пошук у чит-меню" autocomplete="off"><button data-close>Закрити</button></header>
      <nav class="ch-tabs" role="tablist" aria-label="Вкладки">${this.menu.map((t) => `<button role="tab" data-tab="${t.id}">${t.name}</button>`).join('')}</nav>
      <section><nav class="ch-subs" id="ch-subs" role="tablist" aria-label="Підвкладки"></nav><div class="ch-body" id="ch-i"></div>
      <footer><p id="ch-say" role="status">Клацни картку</p><div class="ch-n" id="ch-n" role="group" aria-label="Скільки створити">Скільки: ${[1, 3, 8].map((n) => `<button data-n="${n}">${n}</button>`).join('')}</div></footer></section></div>`);
    const $ = this.$ = (id) => root.querySelector(`#${id}`); this.el = $('cheat'); $('ch-q').oninput = () => this.list();
    this.el.addEventListener('click', (e) => {
      const d = e.target.closest('button')?.dataset; if (!d) return;
      if ('close' in d) this.close?.(); else if (d.tab) { this.tab = this.menu.find((t) => t.id === d.tab); this.fresh(); } else if (d.sub) { this.sub[this.tab.id] = this.tab.subs.find((s) => s.id === d.sub); this.fresh(); }
      else if (d.n) { this.n = +d.n; this.paint(); } else if (d.c) this.press(this.cards[+d.c]);
    });
  }
  press(c) {
    if (c.flag) this.act({ do: 'set', key: c.flag, on: !this.me?.cheat?.[c.flag] }); else if (c.warp) { this.warp = !this.warp; this.paint(); } else this.act(c.many ? { ...c.act, n: this.n } : c.act);
    if (c.close) this.close?.();
  }
  show(v, me) { this.el.hidden = !v; if (v) { this.me = me; if (this.cards.length) this.paint(); else this.list(); } }
  fresh() { this.$('ch-q').value = ''; this.list(); }
  /** Що ввімкнено: режими, кількість. */
  paint() {
    for (const e of this.el.querySelectorAll('[data-c].flag')) { const c = this.cards[+e.dataset.c]; e.setAttribute('aria-pressed', c.warp ? this.warp : !!this.me?.cheat?.[c.flag]); }
    for (const e of this.$('ch-n').children) e.setAttribute('aria-pressed', +e.dataset.n === this.n);
  }
  /** Відповідь світу («Отримано: …») видно тут, бо решту екрана приховано. */
  say(t) { this.$('ch-say').textContent = t; }
  list() {
    const q = this.$('ch-q').value.trim(), sub = this.sub[this.tab.id], parts = q ? search(this.menu, q) : sub.parts, cards = this.cards = [];
    for (const b of this.el.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', !q && b.dataset.tab === this.tab.id);
    this.$('ch-subs').innerHTML = q ? '' : this.tab.subs.map((s) => `<button role="tab" data-sub="${s.id}" aria-selected="${s === sub}">${s.name}<i>${s.count}</i></button>`).join('');
    const tile = (c) => { const i = cards.push(c) - 1; return c.icon ? `<button class="thing" data-c="${i}" title="${esc(c.name)}"><img alt="" draggable="false"><span>${esc(c.name)}</span></button>` : `<button class="${c.flag || c.warp ? 'flag' : ''}" data-c="${i}"><b>${esc(c.name)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</button>`; };
    this.$('ch-i').innerHTML = parts.map(([t, l]) => `${t ? `<h3>${esc(t)}</h3>` : ''}${[true, false].map((pic) => l.filter((c) => !!c.icon === pic)).filter((g) => g.length).map((g) => `<div class="${g[0].icon ? 'ch-pics' : 'ch-acts'}">${g.map(tile).join('')}</div>`).join('')}`).join('') || '<p>Нічого не знайдено.</p>';
    this.queue = [...this.$('ch-i').querySelectorAll('.thing')]; this.$('ch-i').scrollTop = 0; this.$('ch-n').hidden = !cards.some((c) => c.many); this.paint();
  }
  /** Іконки малюємо по кілька за кадр, щоб список відкривався одразу. */
  step() { if (this.el.hidden) return; const t = performance.now(); while (this.queue.length && performance.now() - t < 8) { const b = this.queue.shift(); if (b.isConnected) b.firstChild.src = this.icons.get({ item: this.cards[+b.dataset.c].icon, att: {}, count: 1, ammo: 0 }); } }
}
