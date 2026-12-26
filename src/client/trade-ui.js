import { ITEMS } from '../sim/items.js';
import { countItem } from '../sim/inventory.js';
import { TRADE } from '../sim/config.js';
import { TRADERS, askFor, charge, counterOf, goods, grudgeOf, payFor, payout, services, trustOf, vendorNear, wantsOf, weigh } from '../sim/trade.js';
import { itemKey } from './items3d.js';

const num = (v) => Math.round(v).toLocaleString('uk-UA'), ICON = 6; // стільки значків домальовуємо за кадр
/** Вікно торгівлі: ліворуч своє, праворуч прилавок, посередині рахунок. Нічого не міняє, доки гравець не домовиться. */
export class TradeUI {
  constructor(root, icons, act, inv, close) {
    this.icons = icons; this.act = act; this.inv = inv; this.with = null; this.sell = new Map(); this.buy = new Map(); this.note = null; this.sig = ''; this.tab = 'all';
    root.insertAdjacentHTML('beforeend', `<div class="shop" id="shop" hidden>
      <header><div><h2 id="t-name"></h2><p id="t-kind"></p></div><div class="wants"><span>Сьогодні бере дорожче</span><div id="t-wants"></div></div><div class="faith" title="Що більше торгуєш, то кращі ціни"><span>Довіра</span><i><u id="t-trust"></u></i></div><button id="t-x">Закрити <kbd>E</kbd></button></header>
      <section class="side"><h3>Твої речі<span id="t-cash"></span></h3><div class="wares" id="t-mine"></div></section>
      <section class="bill"><h3>Рахунок</h3><div class="lines" id="t-lines"></div><div class="total" id="t-total"></div><p class="word" id="t-note" role="status"></p><button class="deal" id="t-deal">Обміняти</button><div class="jobs" id="t-jobs"></div></section>
      <section class="side"><h3>Прилавок<span id="t-till"></span></h3><div class="wares" id="t-stock"></div></section>
      <p class="help"><kbd>ЛКМ</kbd>додати одну <kbd>Shift+ЛКМ</kbd>усю купку <kbd>ПКМ</kbd>забрати з рахунку</p><div class="tip" id="t-tip" hidden></div></div>`);
    this.$ = (id) => root.querySelector(`#${id}`); this.el = this.$('shop'); this.$('t-x').onclick = close; this.$('t-deal').onclick = () => this.deal();
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.el.addEventListener('mousedown', (e) => { const T = e.target.closest?.('[data-uid]'); if (!T) return; const { side } = T.closest('[data-side]').dataset, uid = +T.dataset.uid; if (e.target.closest('[data-n]')) this.change(side, uid, +e.target.closest('[data-n]').dataset.n); else this.change(side, uid, e.button === 2 ? -1 : 1, e.shiftKey); });
    this.el.addEventListener('click', (e) => { const j = e.target.closest?.('[data-job]')?.dataset; if (j && !e.target.closest('button').disabled) this.act({ type: 'trade', with: this.with, service: j.job, uid: j.item ? +j.item : undefined }); });
    this.el.addEventListener('mousemove', (e) => { const T = e.target.closest?.('.ware[data-uid]'), t = this.$('t-tip'); const it = T && this.find(+T.dataset.uid); t.hidden = !it; if (!it) return; if (this.over !== T.dataset.uid) { this.over = T.dataset.uid; t.innerHTML = this.inv.describe(it) + (T.dataset.why ? `<span class="why">${T.dataset.why}</span>` : ''); } t.style.left = `${Math.min(e.clientX + 16, innerWidth - t.offsetWidth - 10)}px`; t.style.top = `${Math.min(e.clientY + 14, innerHeight - t.offsetHeight - 10)}px`; });
    this.el.addEventListener('mouseleave', () => { this.$('t-tip').hidden = true; });
  }
  show(v) { this.el.hidden = !v; this.sell.clear(); this.buy.clear(); this.note = null; this.sig = ''; this.over = null; this.wait = 0; this.$('t-tip').hidden = true; if (v) { this.$('t-mine').scrollTop = this.$('t-stock').scrollTop = 0; } }
  find(uid) { return this.own?.get(uid)?.it ?? this.ware?.get(uid); }
  /** Додає чи знімає з рахунку. all: одразу все. */
  change(side, uid, n, all) {
    const m = side === 'mine' ? this.sell : this.buy, l = this.packs?.get(uid); if (!l) return; if (n > 0 && side === 'mine' && this.shut.has(uid)) { this.say(this.shut.get(uid), false); return; }
    const put = (it, k) => { if (k > 0) m.set(it.uid, k); else m.delete(it.uid); }, at = (it) => m.get(it.uid) ?? 0; if (all) for (const it of l) put(it, n > 0 ? it.count : 0); else { const it = n > 0 ? l.find((q) => at(q) < q.count) : l.findLast((q) => at(q) > 0); if (it) put(it, at(it) + n); } this.note = null; this.wait = 0;
  }
  /** Однакові речі показуємо однією купкою. rows: [{ it, each, why, ... }] */
  pack(rows, m) {
    const by = new Map(); for (const r of rows) { const k = [itemKey(r.it), r.it.count > 1 || (ITEMS[r.it.item].stack ?? 1) > 1 ? '' : r.it.ammo, r.each.toFixed(3), r.why, r.worn, r.car, r.it.cargo?.length].join(); if (by.has(k)) by.get(k).l.push(r.it); else by.set(k, { ...r, l: [r.it] }); }
    return [...by.values()].map((r) => { for (const it of r.l) this.packs.set(it.uid, r.l); return { ...r, all: r.l.reduce((a, q) => a + q.count, 0), n: r.l.reduce((a, q) => a + (m.get(q.uid) ?? 0), 0), sum: (f) => r.l.reduce((a, q) => a + (m.get(q.uid) ? f(r.each, m.get(q.uid)) : 0), 0) }; });
  }
  list(m) { return [...m].map(([uid, n]) => ({ uid, n })); }
  deal() { this.act({ type: 'trade', with: this.with, sell: this.list(this.sell), buy: this.list(this.buy) }); }
  say(text, ok) { this.note = { text, ok }; this.wait = 0; }
  result(e) { if (e.ok) { this.sell.clear(); this.buy.clear(); } this.say(e.text, e.ok); }

  src(it) { const k = itemKey(it), s = this.icons.cache[k]; if (s) return `src="${s}"`; this.lazy.set(k, it); return `data-key="${k.replace(/"/g, '')}"`; }
  tile({ it, each, n, why, all }, total) {
    const d = ITEMS[it.item], c = it.cond === undefined ? '' : `<i class="cond${it.cond < 40 ? ' bad' : ''}" style="width:${Math.round(it.cond)}%"></i>`;
    return `<div class="ware${n ? ' in' : ''}${why ? ' no' : ''}" data-uid="${it.uid}"${why ? ` data-why="${why}"` : ''}><img draggable="false" alt="" ${this.src(it)}>${all > 1 ? `<em>${all}</em>` : ''}${n ? `<strong>${n}</strong>` : ''}<b>${d.name}</b><span>${why ? 'не бере' : num(total(each, 1) || 0) === '0' ? '< 1' : num(total(each, 1))}</span>${c}</div>`;
  }
  update(world, me, dt) {
    if (this.el.hidden) return; for (const img of [...this.el.querySelectorAll('img[data-key]')].slice(0, ICON)) { const it = this.lazy.get(img.dataset.key) ?? null; if (it) img.src = this.icons.get(it); delete img.dataset.key; }
    if (this.wait-- > 0) return; this.wait = 8; const f = vendorNear(world, me, this.with); if (!f) return; const S = counterOf(world, f), T = TRADERS[f.kind], cash = countItem(me, 'coupon'), mine = [...goods(world, me)];
    this.own = new Map(mine.map((g) => [g.it.uid, g])); this.ware = new Map([...S.stock, ...S.back].map((it) => [it.uid, it])); for (const [m, all] of [[this.sell, this.own], [this.buy, this.ware]]) for (const [uid, n] of m) { const q = all.get(uid), k = Math.min(n, q?.it?.count ?? q?.count ?? 0); if (k) m.set(uid, k); else m.delete(uid); }
    const jobs = services(world, me, f), sour = grudgeOf(world, me, f), sig = JSON.stringify([f.id, cash, S.cash, S.day, me.trust, mine.map((g) => [g.it.uid, g.it.count, g.it.cond | 0, g.it.ammo, g.it.cargo?.length]), S.stock.length, S.back.length, [...this.ware.values()].map((i) => i.count), this.list(this.sell), this.list(this.buy), this.note, jobs, sour]); if (sig === this.sig) return; this.sig = sig; this.lazy = new Map(); this.over = null;
    const want = wantsOf(world, f), q = weigh(world, me, f, { sell: this.list(this.sell), buy: this.list(this.buy) }), $ = this.$; this.shut = new Map();
    $('t-name').textContent = f.name; $('t-kind').textContent = `${T.name}. ${T.text}`; $('t-wants').innerHTML = want.map((id) => `<span><img alt="" ${this.src({ item: id, att: {}, count: 9, ammo: 0 })}>${ITEMS[id].name}</span>`).join(''); $('t-trust').style.width = `${Math.round(trustOf(me) * 100)}%`;
    $('t-cash').textContent = `${num(cash)} куп.`; $('t-till').textContent = `у касі ${num(S.cash)} куп.`;
    // Своє: що дорожче бере, те вище; вдягнене й авто окремо
    const row = (g) => { const each = payFor(world, f, me, g.it), full = g.it.cargo?.length || Object.values(g.it.att ?? {}).some((a) => a?.cargo?.length), why = full ? 'Спершу спорожни' : each * g.it.count < 1 ? 'Такого не бере' : ''; if (why) this.shut.set(g.it.uid, `${ITEMS[g.it.item].name}: ${why.toLowerCase()}`); return { ...g, each, why }; };
    this.packs = new Map(); const rows = this.pack(mine.map(row).sort((a, b) => !!a.why - !!b.why || want.includes(b.it.item) - want.includes(a.it.item) || b.each - a.each), this.sell), ware = (l) => this.pack(l.map((it) => ({ it, each: askFor(me, it), why: '' })), this.buy), stock = ware([...S.stock].sort((a, b) => (ITEMS[a.item].kind + ITEMS[a.item].name).localeCompare(ITEMS[b.item].kind + ITEMS[b.item].name, 'uk'))), back = ware(S.back);
    const part = (name, l, total) => (l.length ? `<h4>${name}</h4><div class="cells">${l.map((r) => this.tile(r, total)).join('')}</div>` : '');
    this.fill('t-mine', 'mine', part('При собі', rows.filter((r) => !r.worn && !r.car), payout) + part('В авто поруч', rows.filter((r) => r.car), payout) + part('Вдягнене', rows.filter((r) => r.worn), payout) || '<p class="none">Продати нічого. Неси сюди лут: беруть усе, від консервів до зброї.</p>');
    this.fill('t-stock', 'stock', part('Товар на сьогодні', stock, charge) + part('Здали гравці', back, charge) || '<p class="none">Усе розкупили. Завтра привезуть нове.</p>');
    const line = (side, r, total) => `<div class="ln" data-side="${side}"><div data-uid="${r.it.uid}"><span>${ITEMS[r.it.item].name}</span><button data-n="-1" aria-label="Менше">−</button><b>${r.n}</b><button data-n="1" aria-label="Більше"${r.n >= r.all ? ' disabled' : ''}>+</button><u>${num(r.sum(total))}</u></div></div>`, give = rows.filter((r) => r.n), take = [...stock, ...back].filter((r) => r.n);
    $('t-lines').innerHTML = (give.length ? `<h4>Віддаєш<span>+${num(q.give)}</span></h4>${give.map((r) => line('mine', r, payout)).join('')}` : '') + (take.length ? `<h4>Береш<span>−${num(q.take)}</span></h4>${take.map((r) => line('stock', r, charge)).join('')}` : '') || '<p class="none">Обирай речі ліворуч і праворуч: можна платити купонами або міняти річ на річ.</p>';
    const empty = !q.sell.length && !q.buy.length; $('t-total').hidden = empty; $('t-total').innerHTML = `<span>${q.net >= 0 ? 'Отримаєш' : 'Заплатиш'}</span><b>${num(Math.abs(q.net))}</b>`; $('t-deal').disabled = !!q.trouble || sour; const N = sour ? { text: `Тут пам'ятають твій постріл. Приходь за ${Math.max(1, Math.ceil(TRADE.grudge - (world.time - me.grudge[f.haven])))} год` } : this.note ?? (!empty && q.trouble ? { text: q.trouble } : null); $('t-note').textContent = N?.text ?? ''; $('t-note').className = `word${N?.ok ? ' ok' : ''}`;
    $('t-jobs').innerHTML = jobs.length ? `<h4>Послуги</h4>${jobs.map((s) => `<button data-job="${s.id}"${s.uid ? ` data-item="${s.uid}"` : ''}${s.off || sour || s.cost > cash ? ' disabled' : ''}><span>${s.name}<small>${s.off ?? s.note}</small></span><b>${s.off ? '' : num(s.cost)}</b></button>`).join('')}` : '';
  }
  /** Переписує список, не гублячи прокрутки. */
  fill(id, side, html) { const e = this.$(id), y = e.scrollTop; e.dataset.side = side; e.innerHTML = html; e.scrollTop = y; }
}
