import { RADIO } from '../sim/config.js';
import { allItems } from '../sim/inventory.js';
import { STATIONS, TALK, freqOf, mhz, tune } from '../sim/radio.js';

/** Рація, яка є з собою: спершу ввімкнена. */
export const myRadio = (me) => { let r = null; for (const i of allItems(me)) if (i.item === 'radio' && (!r || i.on)) r = i; return r; };
/** Панель рації (K): живлення, канали, частота, пошук, гучність. Клавіші працюють і тут. */
export class RadioUI {
  constructor(root, act) {
    this.act = act; root.insertAdjacentHTML('beforeend', `<div class="rig" id="rig" hidden><div class="set"><i class="ant"></i><i class="led" id="r-led"></i><button class="pow" data-do="power" id="r-pow" title="P">Живлення</button>
      <div class="lcd" id="r-lcd"><div><span id="r-ch"></span><span id="r-vol"></span></div><b id="r-f"></b><div class="scale"><u id="r-n"></u></div><div><span id="r-st"></span><span class="sig" id="r-sig"></span></div></div>
      <div class="pads"><button data-do="ch" data-n="-1" title="[">‹ Канал</button><button data-do="ch" data-n="1" title="]">Канал ›</button><button data-do="freq" data-n="-1">− 0,1</button><button data-do="freq" data-n="1">+ 0,1</button><button data-do="scan" data-n="-1">‹ Пошук</button><button data-do="scan" data-n="1">Пошук ›</button></div>
      <div class="chs" id="r-chs"></div><button class="vol" data-do="vol">Гучність</button><div class="mesh"></div></div><aside><h2>Ефір</h2><div id="r-log"></div><p>Щоб поговорити з друзями, виставте однакову частоту й тримайте клавішу <kbd>~</kbd> під Esc. Перший канал у всіх рацій спільний і вільний від станцій. Чисто чути до 4,5 км, далі крізь шум, під землею гірше.</p><p>Станцій шість, чотири вже записано на канали, решту знайди пошуком. Динамік чують і зомбі, і той, хто стоїть поруч; гарнітура на шоломі це прибирає.</p><p><kbd>~</kbd>говорити <kbd>P</kbd>живлення <kbd>[</kbd><kbd>]</kbd>канал <kbd>−</kbd><kbd>=</kbd>частота</p></aside></div>`);
    this.$ = (id) => root.querySelector(`#${id}`); this.el = this.$('rig'); this.sig = '';
    this.el.addEventListener('click', (e) => { const D = e.target.closest?.('[data-do]')?.dataset; if (D && this.r) this.act({ type: 'gadget', uid: this.r.uid, do: D.do, n: D.n === undefined ? undefined : +D.n }); });
  }
  show(v) { this.el.hidden = !v; this.sig = ''; }
  /** true, якщо клавіша належить рації. */
  key(c, me) { const a = { KeyP: ['power'], BracketLeft: ['ch', -1], BracketRight: ['ch', 1], Minus: ['freq', -1], Equal: ['freq', 1] }[c], r = a && myRadio(me); if (!r || (!r.on && a[0] !== 'power')) return false; this.act({ type: 'gadget', uid: r.uid, do: a[0], n: a[1] }); return true; }
  update(world, me) {
    if (this.el.hidden) return; const r = (this.r = myRadio(me)); if (!r) return; tune(r); const air = r.on ? me.air : null, sig = JSON.stringify([r.on, r.ch, r.mem, r.vol, air?.id, air && Math.round(air.k * 5), me.log?.[0]?.t, this.talk]); if (sig === this.sig) return; this.sig = sig; const f = freqOf(r);
    this.el.classList.toggle('off', !r.on); this.$('r-pow').classList.toggle('on', !!r.on); this.$('r-ch').textContent = `КАНАЛ ${r.ch + 1}`; this.$('r-vol').textContent = `ГУЧН ${'▮'.repeat(r.vol)}${'▯'.repeat(3 - r.vol)}`; this.$('r-f').textContent = mhz(f); this.$('r-n').style.left = `${(f - RADIO.min) / (RADIO.max - RADIO.min) * 100}%`;
    this.$('r-st').textContent = !air ? '' : this.talk ? this.talk : !air.id ? (f === TALK ? 'спільний канал' : 'вільна частота') : air.k > 0.7 ? STATIONS[air.id].name : 'щось чути крізь шум'; this.$('r-sig').innerHTML = [1, 2, 3, 4, 5].map((i) => `<i class="${air?.id && Math.round(air.k * 5) >= i ? 'on' : ''}"></i>`).join('');
    this.$('r-chs').innerHTML = r.mem.map((q, i) => `<button data-do="to" data-n="${i}" class="${i === r.ch ? 'on' : ''}">${i + 1}<small>${mhz(q)}</small></button>`).join(''); this.$('r-log').innerHTML = (me.log ?? []).slice(0, 4).map((q) => `<p><b>${q.name || 'Нерозбірливо'}</b> ${q.text}</p>`).join('') || '<p>Поки тиша.</p>';
  }
}
