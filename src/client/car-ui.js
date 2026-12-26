import { WAVES, deckOf, odometer, running } from '../sim/cabin.js';
import { VEHICLES, carTrouble } from '../sim/vehicles.js';
import { CarRadio } from './carradio.js';
import { ICONS, ico } from './keys-ui.js';

/*
 * Меню авто: Alt за кермом. Кермо й педалі тим часом слухаються, тож магнітолу можна крутити на ходу.
 * Кнопки шлють дії cabin (світло, радіо, двигун) і car (вікна, кришки, замок). Сигнал звучить, доки його тримаєш.
 */
Object.assign(ICONS, {
  off: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 2.400a5.600 5.600 0 1 1 0 11.200 5.600 5.600 0 0 1 0-11.200z', low: 'M13 5c5 0 8 3 8 7s-3 7-8 7zM3 7l7-1.500v2L3 9zm0 4 7-1v2l-7 1zm0 4 7-.500v2L3 17z', high: 'M13 5c5 0 8 3 8 7s-3 7-8 7zM3 6h7v2H3zm0 3.500h7v2H3zM3 13h7v2H3zm0 3.500h7v2H3z',
  left: 'M10 4 2 12l8 8v-5h11V9H10z', right: 'M14 4l8 8-8 8v-5H3V9h11z', haz: 'M12 3 1.500 21h21zm0 4.500L19 19H5zm0 3.500-3.500 6.500h7z', dome: 'M4 6h16v3a8 8 0 0 1-16 0zm7 13h2v3h-2zM5 17l1.500 1.300L4 21l-1.500-1.300zm14 0 2.500 2.700L20 21l-2.500-2.700z', horn: 'M3 9v6h4l8 5V4L7 9zm14-1v8a4.500 4.500 0 0 0 0-8zm1-4v2a7 7 0 0 1 0 12v2a9 9 0 0 0 0-16z',
  prev: 'M6 5h2.500v14H6zm13 0v14L9.500 12z', next: 'M15.500 5H18v14h-2.500zM5 5v14l9.500-7z',
});
export class CarUI {
  constructor(root, act) {
    this.act = act; this.sig = ''; const cab = (what, n) => act({ type: 'cabin', do: what, n }), b = (k, icon, name) => `<button data-c="${k}">${ico(ICONS[icon])}<span>${name}</span></button>`;
    root.insertAdjacentHTML('beforeend', `<div class="cabin" id="cabin" hidden>
      <section><h3>Світло</h3><div class="seg">${b('l0', 'off', 'Вимкнено')}${b('l1', 'low', 'Ближнє')}${b('l2', 'high', 'Дальнє')}</div><div class="row four">${b('bL', 'left', 'Лівий')}${b('bH', 'haz', 'Аварійка')}${b('bR', 'right', 'Правий')}${b('dome', 'dome', 'У салоні')}</div></section>
      <section class="deck"><div class="lcd" id="c-lcd" role="status"></div><div class="tune"><button data-c="prev" aria-label="Попередня станція">${ico(ICONS.prev)}</button><button data-c="power" class="pow">Увімкнути</button><button data-c="next" aria-label="Наступна станція">${ico(ICONS.next)}</button></div><div class="sts">${WAVES.map((w, i) => `<button data-st="${i}" title="${w.name}">${(w.f / 10).toFixed(1).replace('.', ',')}</button>`).join('')}</div><label class="vol"><span>Гучність</span><input id="c-vol" type="range" min="1" max="10" step="1"><b id="c-v"></b></label></section>
      <section><h3 id="c-name"></h3><div class="row">${b('engine', 'engine', 'Двигун')}${b('horn', 'horn', 'Сигнал')}${b('win', 'win', 'Вікна')}${b('hood', 'hood', 'Капот')}${b('trunk', 'trunk', 'Багажник')}${b('lock', 'shut', 'Замок')}${b('panic', 'panic', 'Тривога')}</div><p id="c-note"></p></section></div>`);
    this.el = root.querySelector('#cabin'); this.$ = (id) => root.querySelector(`#${id}`); this.horning = false;
    this.el.addEventListener('click', (e) => {
      const D = e.target.closest('[data-c],[data-st]')?.dataset; if (!D) return; this.sig = ''; e.target.closest('button').blur(); if (D.st !== undefined) return act({ type: 'cabin', do: 'radio', what: 'st', n: +D.st }); const k = D.c;
      if (k[0] === 'l' && k.length === 2) cab('lights', +k[1]); else if (k[0] === 'b') cab('blink', k[1]); else if (k === 'dome' || k === 'engine') cab(k); else if (k === 'power') act({ type: 'cabin', do: 'radio', what: 'power' }); else if (k === 'prev' || k === 'next') act({ type: 'cabin', do: 'radio', what: 'step', n: k === 'prev' ? -1 : 1 }); else if (k !== 'horn') act({ type: 'car', do: k });
    });
    const h = this.el.querySelector('[data-c=horn]'); h.addEventListener('pointerdown', () => { this.horning = true; cab('horn', 1); }); addEventListener('pointerup', () => { if (this.horning) { this.horning = false; cab('horn', 0); } });
    this.$('c-vol').addEventListener('input', (e) => { act({ type: 'cabin', do: 'radio', what: 'vol', n: +e.target.value }); this.sig = ''; }); this.$('c-vol').addEventListener('change', (e) => e.target.blur());
    this.el.addEventListener('wheel', (e) => { if (this.v) { act({ type: 'cabin', do: 'radio', what: 'vol', n: deckOf(this.v).vol - Math.sign(e.deltaY) }); this.sig = ''; } }, { passive: true });
  }
  show(on) { this.el.hidden = !on; this.sig = ''; if (!on && this.horning) { this.horning = false; this.act({ type: 'cabin', do: 'horn', n: 0 }); } }
  /** Цифри 1..6 перемикають станції. true, якщо клавіша наша. */
  key(c) { const m = /^(?:Digit|Numpad)([1-6])$/.exec(c); if (!m) return false; this.act({ type: 'cabin', do: 'radio', what: 'st', n: m[1] - 1 }); return true; }
  update(v) {
    if (this.el.hidden) return; this.v = v; const V = VEHICLES[v.type], O = v.open ?? {}, live = v.att.battery !== null, bad = carTrouble(v), run = running(v), R = CarRadio.label(v), A = v.alarm, sig = JSON.stringify([v.lights, v.high, v.blink, v.dome, O, live, bad, run, R, A?.on, v.siren > 0, v.uid, Math.abs(v.speed) > 1]); if (sig === this.sig) return; this.sig = sig;
    const set = (k, on, off = false, name) => { const e = this.el.querySelector(`[data-c="${k}"]`); e.classList.toggle('on', !!on); e.disabled = !!off; if (e.dataset.c !== 'power') e.setAttribute('aria-pressed', !!on); if (name) (e.querySelector('span') ?? e).textContent = name; };
    set('l0', !v.lights, !live); set('l1', v.lights && !v.high, !live); set('l2', v.lights && v.high, !live); for (const s of ['L', 'R', 'H']) set(`b${s}`, v.blink === s, !live); set('dome', v.dome, !live);
    set('power', R.on, !live, R.on ? 'Вимкнути' : 'Увімкнути'); set('prev', false, !live); set('next', false, !live); for (const e of this.el.querySelectorAll('[data-st]')) { e.disabled = !live; e.classList.toggle('on', R.on && +e.dataset.st === R.st); } this.$('c-vol').disabled = !live; if (+this.$('c-vol').value !== R.vol) this.$('c-vol').value = R.vol; this.$('c-v').textContent = R.vol; this.el.querySelector('.deck').classList.toggle('silent', !R.on);
    this.$('c-lcd').innerHTML = R.on ? `<div><strong>${R.freq}</strong><span>FM</span><em>${R.station}</em></div><p>${R.song}</p>` : `<div><strong>--,-</strong><span>FM</span><em>${live ? 'Вимкнено' : 'Немає акумулятора'}</em></div><p>${live ? 'Станції перемикають цифри 1..6' : ''}</p>`;
    this.$('c-name').textContent = V.name; set('engine', run, !!bad, run ? 'Заглушити' : 'Завести'); set('horn', false, !live); set('win', O.win, !live || (v.att.doorL === null && v.att.doorR === null), O.win ? 'Підняти вікна' : 'Опустити вікна'); const go = Math.abs(v.speed) > 1; set('hood', O.hood, go || !V.hood || v.att.hood === null); set('trunk', O.trunk, go || v.att.trunk === null); set('lock', A?.on, !A || !live, A?.on ? 'Відімкнути' : 'Замкнути'); set('panic', v.siren > 0, !A || !live);
    this.$('c-note').textContent = bad ?? (A ? `Пробіг ${Math.round(odometer(v))} км` : 'Замок і тривога працюють, коли на авто стоїть сигналізація');
  }
}
