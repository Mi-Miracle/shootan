import { agape } from '../sim/seats.js';
import { ALARM } from '../sim/config.js';
import { hasWinch } from '../sim/tow.js';
import { fobCars, locked } from '../sim/carlock.js';
import { kin } from '../sim/guard.js';
import { CLASSES, VEHICLES, carTrouble, chargeOf, live } from '../sim/vehicles.js';

const WHAT = { door: 'Двері', gate: 'Ворота', chest: 'Скриня дому', ward: 'Охоронний пристрій' }, esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const ico = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
export const ICONS = {
  shut: 'M7 10V7a5 5 0 0 1 10 0v3h1.500v11h-13V10zm2.200 0h5.600V7a2.800 2.800 0 0 0-5.600 0z', open: 'M7 10V6.500A5 5 0 0 1 16.600 5l-2 1A2.800 2.800 0 0 0 9.200 7v3h9.300v11h-13V10z', win: 'M4 13 7.500 5H20v14H4zm2.400.500H18V7H8.800zM8 16h3v1.500H8z', hood: 'M3 17h18v2H3zm1-2L19 4l1.200 1.600L9.500 13.500H21V15z', trunk: 'M21 17H3v2h18zm-1-2L5 4 3.800 5.600 14.500 13.500H3V15z',
  bell: 'M12 2a6.500 6.500 0 0 1 6.500 6.500V14l2 3.500h-17l2-3.500V8.500A6.500 6.500 0 0 1 12 2zM9.500 19h5a2.500 2.500 0 0 1-5 0z',
  engine: 'M12 3a9 9 0 0 1 6.400 15.400L17 17a7 7 0 1 0-10 0l-1.400 1.400A9 9 0 0 1 12 3zm-1 4h2v7h-2z', find: 'M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.500A2.500 2.500 0 1 0 12 11.500 2.500 2.500 0 0 0 12 6.500z', panic: 'M12 2 1.500 21h21zm-1 7h2v6h-2zm0 7.500h2v2h-2z',
};

/** Клавіатура кодового замка й пульт брелка. Відкриває main.js (E по замку, ЛКМ із брелком у руках), режими hud.open: lock і fob. */
export class KeysUI {
  constructor(root, act) {
    this.act = act; this.id = null; this.code = ''; this.setting = false; this.sel = null; this.sig = '';
    root.insertAdjacentHTML('beforeend', `<div class="kpad lock" id="kpad" hidden><div class="case"><h2 id="k-name"></h2><div class="disp" id="k-code" role="status" aria-label="Набраний код"></div><div class="nums">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'OK'].map((n) => `<button data-k="${n}">${n}</button>`).join('')}</div></div><aside id="k-side"></aside></div>
      <div class="kpad fob" id="fob" hidden><div class="case"><i class="loop"></i><div class="disp" id="f-lcd" role="status"></div><div class="nums" id="f-keys"></div></div><aside id="f-side"></aside></div>`);
    this.pad = root.querySelector('#kpad'); this.fob = root.querySelector('#fob'); this.$ = (id) => root.querySelector(`#${id}`);
    this.pad.addEventListener('click', (e) => { const D = e.target.closest('[data-k],[data-lock],[data-kick]')?.dataset; if (!D) return; if (D.k !== undefined) this.press(D.k); else if (D.kick) this.act({ type: 'lock', id: this.id, do: 'kick', who: +D.kick }); else if (D.lock === 'set') { this.setting = true; this.code = ''; } else this.act({ type: 'lock', id: this.id, do: D.lock }); this.sig = ''; });
    this.fob.addEventListener('click', (e) => { const D = e.target.closest('[data-car],[data-f]')?.dataset; if (!D) return; if (D.car) this.sel = +D.car; else if (this.sel !== null) this.act(/^reel/.test(D.f) ? { type: 'car', do: 'reel', n: D.f === 'reelin' ? -1 : 1, uid: this.sel } : { type: 'car', do: D.f, uid: this.sel }); this.sig = ''; });
  }
  show(o) { this.pad.hidden = o !== 'lock'; this.fob.hidden = o !== 'fob'; this.code = ''; this.sig = ''; }
  /** Перед відкриттям: який замок. */
  aim(world, me, f) { const h = world.homes.find((q) => q.id === f.home); this.door = null; this.id = f.id; this.setting = !!h && kin(h, me) && f.lock !== true && f.kind !== 'ward'; }
  /** Двері лабораторії: лише набрати код. */
  lab(world, id) { this.id = null; this.door = world.map.breakables[id]; this.setting = false; }
  press(k) {
    if (k === 'C') this.code = this.code.slice(0, -1); else if (k === 'OK') { if (this.code.length === 4 && this.door) { this.act({ type: 'labcode', id: this.door.id, code: this.code }); this.code = ''; } else if (this.code.length === 4) { this.act({ type: 'lock', id: this.id, do: this.setting ? 'set' : 'try', code: this.code }); this.code = ''; } } else if (this.code.length < 4) this.code += k; this.beep?.(k); this.sig = '';
  }
  /** Цифри з клавіатури. true, якщо клавіша наша. */
  key(c) { const m = /^(?:Digit|Numpad)(\d)$/.exec(c); if (m) this.press(m[1]); else if (c === 'Backspace') this.press('C'); else if (c === 'Enter' || c === 'NumpadEnter') this.press('OK'); else return false; return true; }
  /** false: вікно час закрити (відійшов, двері зняли). */
  update(world, me) {
    if (!this.pad.hidden && this.door) {
      const o = this.door; if (world.broken.has(o.id) || Math.hypot(o.x - me.x, o.z - me.z) > 3.5) return false; if (this.sig === this.code + '|') return true; this.sig = this.code + '|';
      this.$('k-name').textContent = 'Двері лабораторії'; this.$('k-code').innerHTML = [0, 1, 2, 3].map((i) => `<b class="${i === this.code.length ? 'at' : ''}">${this.code[i] ?? '_'}</b>`).join(''); for (const b of this.pad.querySelectorAll('[data-k]')) b.disabled = false; this.$('k-side').innerHTML = '<p>Код хтось записав. Шукай службові записки в кімнатах, прочитана лишається в блокноті.</p>'; return true;
    }
    if (!this.pad.hidden) {
      const f = world.forts.find((q) => q.id === this.id), h = f && world.homes.find((q) => q.id === f.home); if (!h || Math.hypot(f.x - me.x, f.z - me.z) > (f.kind === 'ward' ? 60 : 5) || me.vehicle !== null) return false;
      const own = kin(h, me), boss = h.owner === me.id, kit = !!f.lock || f.kind === 'ward', fresh = f.lock === 'new', can = own && (f.kind !== 'ward' || boss), typing = !own || this.setting, sig = JSON.stringify([this.code, this.setting, f.lock, own, kit, h.mates, h.names]); if (sig === this.sig) return true; this.sig = sig;
      this.$('k-name').textContent = WHAT[f.kind]; this.$('k-code').innerHTML = typing ? [0, 1, 2, 3].map((i) => `<b class="${i === this.code.length ? 'at' : ''}">${this.code[i] ?? '_'}</b>`).join('') : `<span>${f.lock === true ? 'Замкнено' : 'Без коду'}</span>`; for (const b of this.pad.querySelectorAll('[data-k]')) b.disabled = !typing || (own && !kit);
      const mates = f.kind === 'ward' && boss ? h.mates.map((id) => `<li><span>${esc(h.names?.[id] ?? `Гравець ${id}`)}</span><button data-kick="${id}">Прибрати</button></li>`).join('') : '';
      this.$('k-side').innerHTML = !own ? `<p>${f.kind === 'ward' ? `Приватна територія${h.names?.[h.owner] ? `: ${esc(h.names[h.owner])}` : ''}. Код пускає всередину й додає тебе до друзів дому.` : 'Знаєш код? Набери чотири цифри. Замок запам\'ятає тебе.'}</p>`
        : `<p>${f.kind === 'ward' ? (f.lock ? 'Код діє: хто його набере на межі, стане другом дому.' : 'Без коду сюди не зайде ніхто, крім тебе й друзів. Постав код, щоб впускати інших.') : fresh ? 'Новий замок. Придумай чотири цифри й натисни ОК.' : 'Свої відчиняють без коду, чужий мусить набрати чотири цифри.'}</p>${can && kit ? `<div class="do">${!fresh ? `<button data-lock="set">${f.lock ? 'Змінити код' : 'Поставити код'}</button>` : ''}${f.lock ? `<button data-lock="off">${f.kind === 'ward' ? 'Прибрати код' : 'Зняти замок'}</button>` : ''}</div>` : ''}${f.kind === 'ward' ? `<h3>Кого пускає</h3>${mates ? `<ul>${mates}</ul>` : '<p>Лише господаря.</p>'}` : ''}`;
      return true;
    }
    if (!this.fob.hidden) {
      const list = fobCars(world, me), q = list.find((o) => o.v.uid === this.sel) ?? list[0]; if (!q) return false; this.sel = q.v.uid; const { v, d, ok } = q, V = VEHICLES[v.type], dead = !live(v), on = ok && !dead, O = v.open ?? {}, mets = d < 20 ? Math.round(d) : Math.round(d / 5) * 5;
      const sig = JSON.stringify([list.map((o) => [o.v.uid, Math.round(o.d / 5)]), this.sel, mets, on, v.alarm, O, v.siren > 0, v.idle > 0, v.winch?.run, !!v.winch, Math.round(v.fuel), !!carTrouble(v), Math.round((v.heat ?? 0) * 5), Math.round(chargeOf(v) * 50)]); if (sig === this.sig) return true; this.sig = sig;
      this.$('f-lcd').innerHTML = `<div><span>${V.name}</span><span>${mets} м</span></div><strong>${dead ? 'Не відповідає' : !ok ? 'Далеко' : v.siren > 0 ? 'Тривога!' : locked(v) ? 'Замкнено' : 'Відімкнено'}</strong><div><span>${ok && !dead ? `${v.idle > 0 ? 'двигун працює' : v.driver !== null ? 'за кермом хтось є' : 'двигун спить'}, ${Math.round(v.fuel)} л, заряд ${Math.round(chargeOf(v) * 100)}%` : dead ? (v.att.battery ? 'акумулятор сів' : 'немає акумулятора') : `брелок бере ${ALARM.range} м`}</span><span>${ok && !dead ? [agape(v) && 'двері', O.win && 'вікна', O.hood && 'капот', O.trunk && 'багажник'].filter(Boolean).join(', ') : ''}</span></div>`;
      const b = (k, icon, name, lit = false, off = false) => `<button data-f="${k}" class="${lit ? 'on' : ''}" ${on && !off ? '' : 'disabled'}>${ico(ICONS[icon])}<span>${name}</span></button>`;
      this.$('f-keys').innerHTML = b('lock', v.alarm.on ? 'shut' : 'open', v.siren > 0 ? 'Тихо' : v.alarm.on ? 'Відімкнути' : 'Замкнути', v.alarm.on) + b('guard', 'bell', v.alarm.mute ? 'Сигналізація: вимк.' : 'Сигналізація: увімк.', !v.alarm.mute) + b('engine', 'engine', v.idle > 0 ? 'Заглушити' : 'Завести', v.idle > 0, !V.remote) + b('win', 'win', O.win ? 'Підняти вікна' : 'Опустити вікна', O.win) + b('hood', 'hood', 'Капот', O.hood, !V.hood || v.att.hood === null) + b('trunk', 'trunk', 'Багажник', O.trunk, v.att.trunk === null) + b('find', 'find', 'Де авто') + b('panic', 'panic', 'Тривога', v.siren > 0) + (hasWinch(v) ? b('reelin', 'engine', v.winch?.run < 0 ? 'Стоп' : 'Лебідка: тягнути', v.winch?.run < 0, !v.winch) + b('reelout', 'engine', v.winch?.run > 0 ? 'Стоп' : 'Лебідка: попустити', v.winch?.run > 0, !v.winch) : '');
      this.$('f-side').innerHTML = `<h3>Мої авто</h3><ul>${list.map((o) => `<li><button data-car="${o.v.uid}" class="${o.v.uid === this.sel ? 'on' : ''}">${VEHICLES[o.v.type].name}<small>${Math.round(o.d)} м</small></button></li>`).join('')}</ul><p>Клас «${CLASSES[V.cls]}». ${V.remote ? 'Заводиться з брелка: салон встигне нагрітися, але пальне йде.' : 'Двигун із брелка заводиться лише в авто класу «Топ».'}</p><p>Брелок у руках: ЛКМ замикає й відмикає, ПКМ відкриває цей пульт. Замкнене авто кричить від удару чи чужої руки, а брелок пищить.</p>`; return true;
    } return true;
  }
}
