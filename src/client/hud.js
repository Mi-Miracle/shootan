import { ITEMS } from '../sim/items.js';
import { countItem, hasItem } from '../sim/inventory.js';
import { VEHICLES, carTrouble } from '../sim/vehicles.js';
import { InventoryUI } from './inventory-ui.js';
import { MapView } from './mapview.js';

const SHAPES = {
  water: 'M12 2c4 5.2 6.8 8.7 6.8 12.6A6.8 6.8 0 0 1 5.2 14.600C5.200 10.700 8 7.200 12 2z',
  food: 'M12 6.500C13 3.500 14.500 2.500 16.500 2.300 16.500 4.300 15.500 5.700 13.700 6.500 17.500 5.600 20.500 8 20.500 12.500 20.500 17.500 17 22 14.500 22 13.500 22 13 21.500 12 21.500S10.500 22 9.500 22C7 22 3.500 17.500 3.500 12.500 3.500 8 7 5.500 12 6.500z',
  hp: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
};
const NAMES = { hp: 'Здоров\'я', water: 'Вода', food: 'Їжа' };
const CAUSE = { zombie: 'Тебе загризли зомбі', starve: 'Смерть від голоду', thirst: 'Смерть від спраги', bleed: 'Смерть від втрати крові', fall: 'Смертельне падіння', crash: 'Загибель в аварії' };
const clock = (h) => `${String(Math.floor(h % 24)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export const lived = (h) => { const d = Math.floor(h / 24), r = Math.floor(h % 24); return `${d ? `${d} дн. ` : ''}${r} год.`; };

export class Hud {
  constructor(root, icons, map, island, act) {
    this.icons = icons; this.root = root;
    root.innerHTML = `
      <div class="hud" hidden>
        <div class="vig" id="vig"></div><div class="vig blood" id="blood"></div><div class="lens" id="lens" hidden><i></i><b></b><u></u></div>
        <div class="compass"><div id="tape"></div><i></i></div><div class="clock" id="clock"></div>
        <div class="cross" id="cross"><b></b><b></b><b></b><b></b></div><div class="mark" id="mark"></div><div class="dir" id="dir"></div>
        <div class="prompt" id="prompt"></div><div class="say" id="say" role="status"></div><div class="hint" id="hint"><kbd>Tab</kbd>інвентар <kbd>M</kbd>мапа <kbd>Esc</kbd>усі клавіші</div>
        <div class="act" id="act"><span></span><div><i></i></div></div>
        <div class="stats"><div class="bleed" id="bleed" hidden><svg viewBox="0 0 24 24"><path d="${SHAPES.water}"/></svg><span></span></div>${Object.entries(SHAPES).map(([k, d]) => `<div class="st" id="s-${k}"><u></u><svg viewBox="0 0 24 24"><defs><clipPath id="c-${k}"><rect x="0" y="0" width="24" height="24"/></clipPath></defs><path class="bg" d="${d}"/><path class="fg" d="${d}" clip-path="url(#c-${k})"/></svg></div>`).join('')}</div>
        <div class="stam"><i id="stam"></i></div><div class="bar" id="bar"></div><div class="ammo" id="ammo"></div>
        <div class="dash" id="dash" hidden><div class="spd"><b id="d-s">0</b>км/год</div><div class="meter"><i id="d-f"></i></div><p id="d-t"></p><p class="k"><kbd>E</kbd>вийти <kbd>V</kbd>камера <kbd>F</kbd>фари <kbd>H</kbd>сигнал <kbd>Пробіл</kbd>ручник</p></div>
      </div>
      <nav class="tabs" id="tabs" hidden><button data-t="inv">Інвентар</button><button data-t="map">Мапа</button><button data-t="">Закрити</button></nav>
      <div class="dead" id="dead" hidden><h1>Ти загинув</h1><p id="cause"></p><button id="again">Почати знову</button></div>`;
    this.$ = (id) => root.querySelector(`#${id}`); this.hud = root.querySelector('.hud'); this.sig = {}; this.inv = new InventoryUI(root, icons, act.do); this.mapv = new MapView(root, map, island); root.append(this.$('tabs'), this.$('dead'));
    const names = ['Пн', 'ПнСх', 'Сх', 'ПдСх', 'Пд', 'ПдЗх', 'Зх', 'ПнЗх'];
    this.$('tape').innerHTML = [...Array(17)].map((_, i) => `<span class="${i % 2 ? 'm' : ''}">${names[i % 8]}</span>`).join('');
    this.$('again').onclick = () => act.respawn(); this.$('tabs').onclick = (e) => { const t = e.target.dataset.t; if (t !== undefined) act.open(t || null); };
    this.trend = { t: 0 };
  }
  open(o) { this.inv.show(o === 'inv'); this.mapv.show(o === 'map'); this.$('tabs').hidden = !o; for (const b of this.$('tabs').children) b.classList.toggle('on', b.dataset.t === o); this.hud.classList.toggle('under', !!o); }
  set(key, val, fn) { if (this.sig[key] !== val) { this.sig[key] = val; fn(val); } }
  say(t) { const e = this.$('say'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  hint() { const e = this.$('hint'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  hitmark(kind) { const e = this.$('mark'); e.className = 'mark'; void e.offsetWidth; e.className = `mark on ${kind}`; }
  hurt(a) { this.flash = 1; if (a !== null) { const e = this.$('dir'); e.style.rotate = `${a}rad`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); } }

  update(world, me, dt, { ads, spread, prompt, scope, t, car, lastCar }) {
    const T = this.trend; if ((T.t -= dt) < 0) { T.t = 1.5; for (const k of ['hp', 'water', 'food']) { const d = me[k] - (T[k] ?? me[k]); T[k] = me[k]; const s = d > 5 ? '↑↑' : d > 0.15 ? '↑' : d < -5 ? '↓↓' : d < -0.15 || (k !== 'hp' && me[k] < 35) ? '↓' : ''; this.set(`t${k}`, s, (v) => { this.$(`s-${k}`).firstChild.textContent = v; }); } }
    for (const k of ['hp', 'water', 'food']) this.set(k, Math.ceil(me[k]), (n) => { this.$(`c-${k}`).firstChild.setAttribute('y', 24 - 1.5 - n * 0.21); const e = this.$(`s-${k}`); e.classList.toggle('low', n < 35); e.classList.toggle('crit', n < 15); e.setAttribute('aria-label', `${NAMES[k]} ${n}`); });
    this.set('bl', me.bleeding, (n) => { const e = this.$('bleed'); e.hidden = !n; e.lastChild.textContent = n > 1 ? n : ''; });
    this.set('st', Math.round(me.stamina), (n) => { const e = this.$('stam'); e.style.width = `${n}%`; e.parentNode.style.opacity = n > 98 ? 0 : 1; }); this.set('wi', me.winded, (v) => this.$('stam').classList.toggle('w', v));
    this.set('ck', clock(world.hour), (v) => { this.$('clock').textContent = v; });
    const turn = ((-me.yaw / (Math.PI * 2) + 0.5) % 1 + 1) % 1 + 0.5; this.$('tape').style.translate = `${-turn * 8 * 64}px`; // 1 = північ посередині стрічки
    const bar = me.hotbar.map((u, i) => { const it = u && hasItem(me, u); if (!it) return `<div class="slot"><em>${i + 1}</em></div>`; const d = ITEMS[it.item], n = d.mag ? it.ammo : countItem(me, it.item) > 1 ? countItem(me, it.item) : ''; return `<div class="slot ${me.held === u ? 'on' : ''}"><em>${i + 1}</em><img src="${this.icons.get(it)}" alt="${d.name}"><small>${n}</small></div>`; }).join('');
    this.set('bar', bar, (v) => { this.$('bar').innerHTML = v; });
    const w = world.heldItem(me), d = w && ITEMS[w.item];
    this.set('am', car ? '' : d?.mag ? `<b>${w.ammo}</b> ${countItem(me, d.ammo)}<span>${d.name}</span>` : `<span>${d ? d.name : ''}</span>`, (v) => { this.$('ammo').innerHTML = v; });
    this.set('dc', !!car, (v) => { this.$('dash').hidden = !v; });
    if (car) { const D = VEHICLES[car.type], bad = carTrouble(car); this.set('ds', Math.round(Math.abs(car.speed) * 3.6 * 1.4), (v) => { this.$('d-s').textContent = v; }); this.set('df', Math.round(car.fuel / D.tank * 100), (v) => { const e = this.$('d-f'); e.style.width = `${v}%`; e.classList.toggle('w', v < 15); }); this.set('dt', bad ?? `${D.name}: пальне ${Math.round(car.fuel)} л, стан ${Math.round(car.hp)}%`, (v) => { this.$('d-t').textContent = v; }); this.$('d-t').classList.toggle('bad', !!bad); }
    this.inv.update(world, me, t); if (!this.mapv.el.hidden) this.mapv.draw(me, lastCar);
    this.set('pr', prompt, (v) => { this.$('prompt').innerHTML = v; }); this.set('sc', scope, (v) => { this.$('lens').hidden = !v; });
    const c = this.$('cross'); c.style.opacity = ads || !me.alive || car ? 0 : 0.8; c.style.setProperty('--s', `${spread}px`);
    const a = me.action, A = this.$('act'); this.set('ac', !!a, (v) => A.classList.toggle('on', v)); if (a) { A.firstChild.textContent = a.type === 'reload' ? 'Перезарядка' : ITEMS[a.item].name; A.querySelector('i').style.width = `${a.t / a.dur * 100}%`; }
    this.flash = Math.max(0, (this.flash ?? 0) - dt * 1.6); this.$('blood').style.opacity = Math.min(1, this.flash * 0.8 + Math.max(0, 1 - me.hp / 40) * 0.55);
    this.set('dead', me.alive, (v) => { this.$('dead').hidden = v; if (!v) this.$('cause').textContent = `${CAUSE[me.cause] ?? ''}. Прожито ${lived((me.diedAt ?? world.time) - me.bornAt)}, убито зомбі: ${me.kills}`; });
  }
}
