import { LIST, dropList, findSongs, newList, toggleSong } from './openmusic.js';

/* Програвач у меню авто: пошук вільної музики, популярне, черга магнітоли й переліки гравця. Натиснув пісню: у магнітолу йде весь список від неї. */
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, make = (tag, o = {}) => Object.assign(document.createElement(tag), o);
export class PlayerUI {
  constructor(el, act) {
    this.el = el; this.act = act; this.view = 'top'; this.into = 0; this.found = []; this.word = ''; this.sig = ''; this.now = null; this.queue = [];
    el.innerHTML = '<form class="link" id="c-find"><input type="search" id="c-words" placeholder="Пісня або виконавець" aria-label="Пошук музики" autocomplete="off" spellcheck="false" maxlength="100"><button type="submit">Знайти</button></form><p>Пісні, які автори самі виклали для всіх: без реклами й акаунта. Натисни на пісню, і вона заграє, а за нею решта списку.</p><div class="lists" id="c-lists"></div><div class="songs" id="c-songs"></div><form class="link" id="c-new" hidden><input type="text" id="c-nname" placeholder="Назва переліку" aria-label="Назва переліку" maxlength="30" autocomplete="off"><button type="submit">Створити</button></form>';
    this.$ = (id) => el.querySelector(`#${id}`);
    this.$('c-find').addEventListener('submit', (e) => { e.preventDefault(); const q = this.$('c-words').value.trim(); this.$('c-words').blur(); this.view = q ? 'found' : 'top'; this.search(q); });
    this.$('c-new').addEventListener('submit', (e) => { e.preventDefault(); this.into = newList(this.$('c-nname').value); this.view = this.into; this.$('c-nname').value = ''; this.$('c-nname').blur(); this.$('c-new').hidden = true; this.draw(); });
    this.$('c-lists').addEventListener('click', (e) => {
      const b = e.target.closest('button'), v = b?.dataset.v; if (!v) return; b.blur(); if (v === 'new') { const F = this.$('c-new'); F.hidden = !F.hidden; if (!F.hidden) this.$('c-nname').focus(); return; } if (v === 'drop') { dropList(this.view); this.into = 0; this.view = 'top'; return this.search(''); }
      this.view = /^\d+$/.test(v) ? +v : v; if (typeof this.view === 'number') this.into = this.view; if (v === 'top') this.search(''); else this.draw();
    });
    this.$('c-songs').addEventListener('click', (e) => {
      const b = e.target.closest('button'), i = +b?.dataset.i; if (!b) return; b.blur(); const l = this.rows(); if (!l[i]) return;
      if (b.dataset.add !== undefined) { if (!LIST.all.length) this.into = newList('Мій перелік'); toggleSong(typeof this.view === 'number' ? this.view : this.into, l[i]); return this.draw(); }
      if (this.view === 'queue') this.act({ type: 'cabin', do: 'radio', what: 'song', n: i }); else this.play(l, i);
    });
  }
  play(l, n) { this.act({ type: 'cabin', do: 'radio', what: 'open', list: l.map(({ id, name, len }) => ({ id, name, len })), n }); }
  rows() { return this.view === 'queue' ? this.queue : typeof this.view === 'number' ? LIST.all[this.view]?.list ?? [] : this.found; }
  async search(q) {
    this.stop?.abort(); const c = (this.stop = new AbortController()); this.found = []; this.word = 'Шукаю...'; this.asked = true; this.draw(); const late = setTimeout(() => c.abort(), 12000);
    try { const l = await findSongs(q, c.signal); if (this.stop !== c) return; this.found = l; this.word = l.length ? '' : 'Нічого не знайшлося. Спробуй інші слова'; } catch { if (this.stop !== c) return; this.word = 'Каталог не відповідає. Перевір інтернет і натисни «Знайти» ще раз'; } finally { clearTimeout(late); } this.draw();
  }
  draw() {
    const chip = (v, name) => { const b = make('button', { type: 'button', textContent: name, title: name }); b.dataset.v = v; b.classList.toggle('on', String(this.view) === String(v)); return b; };
    this.$('c-lists').replaceChildren(chip('top', 'Популярне'), ...(this.view === 'found' ? [chip('found', 'Знайдене')] : []), ...(this.queue.length ? [chip('queue', 'Зараз грає')] : []), ...LIST.all.map((q, i) => chip(i, q.name)), chip('new', '+ Перелік'), ...(typeof this.view === 'number' ? [chip('drop', 'Прибрати перелік')] : []));
    const l = this.rows(), mine = new Set(LIST.all[typeof this.view === 'number' ? this.view : this.into]?.list.map((q) => q.id)), into = LIST.all[this.into]?.name ?? 'Мій перелік';
    this.$('c-songs').replaceChildren(...l.map((s, i) => { const row = make('div', { className: 'song' }), b = make('button', { type: 'button', title: s.name }), a = make('button', { type: 'button', textContent: mine.has(s.id) ? '−' : '+', title: mine.has(s.id) ? 'Прибрати з переліку' : `Додати в «${into}»` }); b.append(make('span', { textContent: s.name }), make('i', { textContent: mmss(s.len) })); b.dataset.i = a.dataset.i = i; a.dataset.add = ''; b.classList.toggle('on', s.id === this.now); a.setAttribute('aria-label', a.title); row.append(b, a); return row; }));
    if (!l.length) this.$('c-songs').textContent = typeof this.view === 'number' ? 'Порожньо. Знайди пісню й натисни + біля неї' : this.word;
  }
  /** Відкрили вкладку, а черги ще немає: грає популярне, щойно список прийде. */
  start() { this.wish = true; }
  /** r: магнітола; now: номер пісні, що грає. */
  update(r, now) { if (!this.asked) this.search(''); if (r.q?.length) this.wish = false; else if (this.wish && this.found.length) { this.wish = false; this.play(this.found, 0); } const s = `${now}|${(r.q ?? []).map((q) => q.id).join()}`; if (s === this.sig) return; this.sig = s; this.now = now; this.queue = r.q ?? []; if (this.view === 'queue' && !this.queue.length) this.view = 'top'; this.draw(); }
}
