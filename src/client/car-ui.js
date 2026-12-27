import { WAVES, deckOf, odometer, playlist, running, srcOf } from '../sim/cabin.js';
import { patrol } from '../sim/paints.js';
import { VEHICLES, carTrouble, chargeOf, live as charged } from '../sim/vehicles.js';
import { hasWinch } from '../sim/tow.js';
import { CarRadio } from './carradio.js';
import { MEDIA, askMedia, warmUp } from './media.js';
import { ICONS, ico } from './keys-ui.js';

/*
 * Меню авто: Alt за кермом. Кермо й педалі тим часом слухаються, тож магнітолу можна крутити на ходу.
 * Кнопки шлють дії cabin (світло, радіо, двигун) і car (вікна, кришки, замок). Сигнал звучить, доки його тримаєш.
 */
Object.assign(ICONS, {
  off: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 2.400a5.600 5.600 0 1 1 0 11.200 5.600 5.600 0 0 1 0-11.200z', low: 'M13 5c5 0 8 3 8 7s-3 7-8 7zM3 7l7-1.500v2L3 9zm0 4 7-1v2l-7 1zm0 4 7-.500v2L3 17z', high: 'M13 5c5 0 8 3 8 7s-3 7-8 7zM3 6h7v2H3zm0 3.500h7v2H3zM3 13h7v2H3zm0 3.500h7v2H3z',
  left: 'M10 4 2 12l8 8v-5h11V9H10z', right: 'M14 4l8 8-8 8v-5H3V9h11z', haz: 'M12 3 1.500 21h21zm0 4.500L19 19H5zm0 3.500-3.500 6.500h7z', dome: 'M4 6h16v3a8 8 0 0 1-16 0zm7 13h2v3h-2zM5 17l1.500 1.300L4 21l-1.500-1.300zm14 0 2.500 2.700L20 21l-2.500-2.700z', horn: 'M3 9v6h4l8 5V4L7 9zm14-1v8a4.500 4.500 0 0 0 0-8zm1-4v2a7 7 0 0 1 0 12v2a9 9 0 0 0 0-16z',
  cop: 'M6 18v-5a6 6 0 0 1 12 0v5h2v2H4v-2zM11 2h2v3h-2zM3.500 5.500 5 4l2 2-1.500 1.500zM19 4l1.500 1.500L18.500 7.500 17 6z',
  prev: 'M6 5h2.500v14H6zm13 0v14L9.500 12z', next: 'M15.500 5H18v14h-2.500zM5 5v14l9.500-7z',
});
export class CarUI {
  constructor(root, act) {
    this.act = act; this.sig = ''; const cab = (what, n) => act({ type: 'cabin', do: what, n }), b = (k, icon, name) => `<button data-c="${k}">${ico(ICONS[icon])}<span>${name}</span></button>`;
    root.insertAdjacentHTML('beforeend', `<div class="cabin" id="cabin" hidden>
      <section><h3>Світло</h3><div class="seg">${b('l0', 'off', 'Вимкнено')}${b('l1', 'low', 'Ближнє')}${b('l2', 'high', 'Дальнє')}</div><div class="row four">${b('bL', 'left', 'Лівий')}${b('bH', 'haz', 'Аварійка')}${b('bR', 'right', 'Правий')}${b('dome', 'dome', 'У салоні')}</div><div id="c-cop" style="margin-top:12px"><h3>Блимавки</h3><div class="seg">${b('cop0', 'off', 'Вимкнено')}${b('cop1', 'cop', 'Лише світло')}${b('cop2', 'horn', 'Із сиреною')}</div></div></section>
      <section class="deck"><div class="lcd" id="c-lcd" role="status"></div><div class="tune"><button data-c="prev" aria-label="Попередня станція">${ico(ICONS.prev)}</button><button data-c="power" class="pow">Увімкнути</button><button data-c="next" aria-label="Наступна станція">${ico(ICONS.next)}</button></div><div class="band" role="tablist">${['Зона FM', 'Тека', 'Інтернет'].map((n, i) => `<button role="tab" data-src="${i}">${n}</button>`).join('')}<button data-c="mix" title="Грати записи упереміш">Упереміш</button></div><div class="sts" id="c-sts"></div><label class="vol"><span>Гучність</span><input id="c-vol" type="range" min="1" max="10" step="1"><b id="c-v"></b></label></section>
      <section><h3 id="c-name"></h3><div class="row">${b('engine', 'engine', 'Двигун')}${b('horn', 'horn', 'Сигнал')}${b('win', 'win', 'Вікна')}${b('hood', 'hood', 'Капот')}${b('trunk', 'trunk', 'Багажник')}${b('lock', 'shut', 'Замок')}${b('panic', 'panic', 'Тривога')}</div><div id="c-winch" style="margin-top:12px"><h3>Лебідка</h3><div class="row">${b('in', 'low', 'Тягнути')}${b('out', 'high', 'Попустити')}</div></div><p id="c-note"></p></section></div>`);
    this.el = root.querySelector('#cabin'); this.$ = (id) => root.querySelector(`#${id}`); this.horning = false;
    this.el.addEventListener('click', (e) => {
      const D = e.target.closest('[data-c],[data-st],[data-src]')?.dataset; if (!D) return; this.sig = ''; e.target.closest('button').blur(); if (D.st !== undefined) return this.pick(+D.st); if (D.src !== undefined) return act({ type: 'cabin', do: 'radio', what: 'src', n: +D.src }); const k = D.c;
      if (k[0] === 'l' && k.length === 2) cab('lights', +k[1]); else if (k.startsWith('cop')) cab('beacon', +k[3]); else if (k[0] === 'b') cab('blink', k[1]); else if (k === 'dome' || k === 'engine') cab(k); else if (k === 'power') act({ type: 'cabin', do: 'radio', what: 'power' }); else if (k === 'prev' || k === 'next') this.step(k === 'prev' ? -1 : 1); else if (k === 'mix') act({ type: 'cabin', do: 'radio', what: 'mix', n: Math.max(0, this.R?.st ?? 0) }); else if (k === 'in' || k === 'out') act({ type: 'car', do: 'reel', n: k === 'in' ? -1 : 1 }); else if (k !== 'horn') act({ type: 'car', do: k });
    });
    const h = this.el.querySelector('[data-c=horn]'); h.addEventListener('pointerdown', () => { this.horning = true; cab('horn', 1); }); addEventListener('pointerup', () => { if (this.horning) { this.horning = false; cab('horn', 0); } });
    this.$('c-vol').addEventListener('input', (e) => { act({ type: 'cabin', do: 'radio', what: 'vol', n: +e.target.value }); this.sig = ''; }); this.$('c-vol').addEventListener('change', (e) => e.target.blur());
    this.el.addEventListener('pointerover', (e) => { const st = e.target.closest('[data-st]')?.dataset.st; if (st !== undefined && this.R?.from === 'net') warmUp(+st); });
    this.el.addEventListener('wheel', (e) => { if (this.v && !e.target.closest('.sts.tape, .sts.net')) { act({ type: 'cabin', do: 'radio', what: 'vol', n: deckOf(this.v).vol - Math.sign(e.deltaY) }); this.sig = ''; } }, { passive: true });
  }
  show(on) { this.el.hidden = !on; if (on && this.v && srcOf(deckOf(this.v)) === 'net') warmUp(deckOf(this.v).net ?? 0); this.sig = ''; if (!on && this.horning) { this.horning = false; this.act({ type: 'cabin', do: 'horn', n: 0 }); } }
  /** Станція або запис за номером у тому джерелі, яке зараз відкрито. */
  pick(n) { const from = this.v ? srcOf(deckOf(this.v)) : 'fm', max = { fm: WAVES, tape: MEDIA.tracks, net: MEDIA.stations }[from].length; if (n < max) this.act({ type: 'cabin', do: 'radio', what: { fm: 'st', tape: 'tape', net: 'net' }[from], n }); }
  step(d) {
    const r = this.v ? deckOf(this.v) : {}, from = srcOf(r); if (from === 'fm') return this.act({ type: 'cabin', do: 'radio', what: 'step', n: d }); const n = MEDIA[from === 'tape' ? 'tracks' : 'stations'].length; if (!n || !this.R) return;
    if (from === 'net') return this.pick((this.R.st + d + n) % n); const l = playlist(n, r.mix); this.pick(l[((this.R.k ?? 0) + d + n) % n]);
  }
  /** Цифри 1..9 вибирають станцію чи запис. true, якщо клавіша наша. */
  key(c) { const m = /^(?:Digit|Numpad)([1-9])$/.exec(c); if (!m) return false; this.pick(m[1] - 1); return true; }
  stations(R) {
    const l = R.from === 'fm' ? WAVES.map((w) => [(w.f / 10).toFixed(1).replace('.', ','), w.name]) : R.from === 'tape' ? MEDIA.tracks.map((t) => [t.name, '']) : MEDIA.stations.map((t) => [t.name, '']), E = this.$('c-sts'), sig = R.from + l.map((q) => q[0]).join('|'); if (sig === this.lsig) return; this.lsig = sig; E.className = `sts ${R.from}`; E.replaceChildren(...l.map(([t, n], i) => Object.assign(document.createElement('button'), { textContent: t, title: n || t }))); [...E.children].forEach((e, i) => { e.dataset.st = i; });
    if (!l.length) E.textContent = R.from === 'tape' ? 'Поклади mp3 у теку music, що лежить біля гри. Файли з\'являться тут самі.' : 'Список станцій порожній або немає зв\'язку з грою.';
  }
  update(v, ticks = 0) {
    if (this.el.hidden) return; this.v = v; askMedia(); const V = VEHICLES[v.type], O = v.open ?? {}, live = charged(v), bad = carTrouble(v), run = running(v), R = (this.R = CarRadio.label(v, ticks)), A = v.alarm, sig = JSON.stringify([v.lights, v.high, v.blink, v.dome, v.beacon, patrol(v), O, live, bad, run, R, A?.on, v.siren > 0, v.uid, Math.round(chargeOf(v) * 50), Math.abs(v.speed) > 1, v.winch?.run, !!v.winch, MEDIA.tracks.length, MEDIA.stations.length]); if (sig === this.sig) return; this.sig = sig;
    const set = (k, on, off = false, name) => { const e = this.el.querySelector(`[data-c="${k}"]`); e.classList.toggle('on', !!on); e.disabled = !!off; if (e.dataset.c !== 'power') e.setAttribute('aria-pressed', !!on); if (name) (e.querySelector('span') ?? e).textContent = name; };
    set('l0', !v.lights, !live); set('l1', v.lights && !v.high, !live); set('l2', v.lights && v.high, !live); for (const s of ['L', 'R', 'H']) set(`b${s}`, v.blink === s, !live); set('dome', v.dome, !live); this.$('c-cop').hidden = !patrol(v); for (const n of [0, 1, 2]) set(`cop${n}`, (v.beacon ?? 0) === n, !live);
    set('power', R.on, !live, R.on ? 'Вимкнути' : 'Увімкнути'); set('prev', false, !live); set('next', false, !live); this.stations(R); for (const e of this.el.querySelectorAll('[data-st]')) { const on = R.on && +e.dataset.st === R.st; e.disabled = !live; if (on && !e.classList.contains('on')) e.scrollIntoView({ block: 'nearest' }); e.classList.toggle('on', on); } for (const e of this.el.querySelectorAll('[data-src]')) { const on = +e.dataset.src === ['fm', 'tape', 'net'].indexOf(R.from); e.disabled = !live; e.classList.toggle('on', on); e.setAttribute('aria-selected', on); } set('mix', R.mix, !live); this.el.querySelector('[data-c=mix]').hidden = R.from !== 'tape' || MEDIA.tracks.length < 3; this.$('c-vol').disabled = !live; if (+this.$('c-vol').value !== R.vol) this.$('c-vol').value = R.vol; this.$('c-v').textContent = R.vol; this.el.querySelector('.deck').classList.toggle('silent', !R.on);
    const W = R.on ? [R.freq, R.unit, R.from === 'tape' ? R.time || R.station : R.station, R.song] : ['--,-', 'FM', live ? 'Вимкнено' : v.att.battery ? 'Акумулятор сів' : 'Немає акумулятора', live ? 'Цифри 1..9 вибирають станцію чи запис' : '']; this.$('c-lcd').innerHTML = '<div><strong></strong><span></span><em></em></div><p></p>'; ['strong', 'span', 'em', 'p'].forEach((q, i) => { this.$('c-lcd').querySelector(q).textContent = W[i]; }); // назви файлів і станцій чужі: лише як текст
    this.$('c-name').textContent = V.name; set('engine', run, !!bad, run ? 'Заглушити' : 'Завести'); set('horn', false, !live); set('win', O.win, !live || (v.att.doorL === null && v.att.doorR === null), O.win ? 'Підняти вікна' : 'Опустити вікна'); this.$('c-winch').hidden = !hasWinch(v); set('in', v.winch?.run < 0, !live || !v.winch, v.winch?.run < 0 ? 'Стоп' : 'Тягнути'); set('out', v.winch?.run > 0, !live || !v.winch, v.winch?.run > 0 ? 'Стоп' : 'Попустити'); const go = Math.abs(v.speed) > 1; set('hood', O.hood, go || !V.hood || v.att.hood === null); set('trunk', O.trunk, go || v.att.trunk === null); set('lock', A?.on, !A || !live, A?.on ? 'Відімкнути' : 'Замкнути'); set('panic', v.siren > 0, !A || !live);
    this.$('c-note').textContent = `${bad ? `${bad}. ` : ''}${v.att.battery ? `Акумулятор ${Math.round(chargeOf(v) * 100)}%${run ? ', заряджається' : ''}. ` : ''}${bad ? '' : A ? `Пробіг ${Math.round(odometer(v))} км` : 'Замок і тривога працюють, коли на авто стоїть сигналізація'}`;
  }
}
