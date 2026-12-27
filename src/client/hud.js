import { doorOpen, exitDoor } from '../sim/seats.js';
import { homeOf } from '../sim/base.js';
import { knownTo } from '../sim/happenings.js';
import { ITEMS } from '../sim/items.js';
import { allItems, countItem, hasItem } from '../sim/inventory.js';
import { footing, VEHICLES, carTrouble } from '../sim/vehicles.js';
import { has } from '../sim/survival.js';
import { ILLS, illName, stage } from '../sim/health.js';
import { filterLeft, filtersOf, meterOf, reading } from '../sim/radiation.js';
import { CAMP } from '../sim/config.js';
import { InventoryUI } from './inventory-ui.js';
import { CheatMenu } from './cheatmenu.js';
import { MapView } from './mapview.js';
import { NotebookUI } from './notebook-ui.js';
import { KeysUI } from './keys-ui.js';
import { MatesUI } from './mates-ui.js';
import { CarUI } from './car-ui.js';
import { PaintUI } from './paint-ui.js';
import { kmh } from '../sim/cabin.js';
import { RadioUI, myRadio } from './radio-ui.js';
import { TradeUI } from './trade-ui.js';
import { havenBy } from '../sim/haven.js';

const SHAPES = {
  blood: 'M12 2c4 5.2 6.8 8.7 6.8 12.6A6.8 6.8 0 0 1 5.2 14.600C5.200 10.700 8 7.200 12 2z',
  water: 'M9.500 1.500h5v3h-.7v2.300c0 .9 3.200 2 3.200 5V20.500a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11.800c0-3 3.200-4.100 3.200-5V4.500h-.7z',
  food: 'M12 6.500C13 3.500 14.500 2.500 16.500 2.300 16.500 4.300 15.500 5.700 13.700 6.500 17.500 5.600 20.500 8 20.500 12.500 20.500 17.500 17 22 14.500 22 13.500 22 13 21.500 12 21.500S10.500 22 9.500 22C7 22 3.500 17.500 3.500 12.500 3.500 8 7 5.500 12 6.500z',
  hp: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
};
const NAMES = { blood: 'Кров', hp: 'Здоров\'я', water: 'Вода', food: 'Їжа' };
/** Маски з оглядовим склом: видно оправу. */
const VISOR = { gasmask: 'two', hosemask: 'two', panomask: 'wide', rebreather: 'wide' };
const CAUSE = { player: 'Тебе вбиває інший гравець', bullet: 'Тебе застрелили', blast: 'Тебе розірвало вибухом', trap: 'Ти загинув у капкані', flames: 'Ти згорів у власному вогні', bolt: 'Тебе вбила блискавка', zombie: 'Тебе загризли зомбі', starve: 'Смерть від голоду', thirst: 'Смерть від спраги', bleed: 'Смерть від втрати крові', fall: 'Смертельне падіння', crash: 'Загибель в аварії', cold: 'Смерть від холоду', ill: 'Смерть від хвороби', rad: 'Смерть від радіації', sky: 'Тебе спопелила заграва', zap: 'Тебе вбив сухий грім', hush: 'Задуха в німому колі', psy: 'Шепіт забрав твій розум', burn: 'Ти згорів у Жар-ямі', press: 'Тебе розчавив Гніт', acid: 'Тебе роз\'їла зелена калюжа', sepsis: 'Смерть від зараження крові', blood: 'Смерть від несумісної крові', wolf: 'Тебе загризли вовки', boar: 'Тебе вбив кабан', dog: 'Тебе загризли здичавілі пси', bear: 'Тебе вбив ведмідь', moose: 'Тебе вбив лось', twinwolf: 'Тебе загризли двоголови', blindboar: 'Тебе затоптав сліпий січкар', ratwolf: 'Тебе загризла зграя щурвовків', humpbear: 'Тебе розірвав горбань', shellback: 'Тебе збив і розтоптав панцирник', quilldog: 'Тебе загриз голкопес', quill: 'Тебе прошили голки голкопса' };
const EYE = 'M12 5C6.500 5 2.700 9.300 1.500 12c1.200 2.700 5 7 10.500 7s9.300-4.300 10.500-7C21.300 9.300 17.500 5 12 5zm0 11.500a4.500 4.500 0 1 1 0-9 4.500 4.500 0 0 1 0 9zm0-2.300a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z', EAR = 'M12 2a7 7 0 0 0-7 7h2.500a4.500 4.500 0 1 1 9 0c0 2.300-1.200 3.300-2.500 4.500-1.300 1.200-2.500 2.500-2.500 4.500a1.800 1.800 0 0 1-3.300 1L6 20.300A4.300 4.300 0 0 0 14 18c0-1 .600-1.600 1.700-2.700C17.200 14 19 12.300 19 9a7 7 0 0 0-7-7zm0 4a3 3 0 0 0-3 3h2.200a.800.800 0 1 1 1.300.600L11 11l1.500 1.700 1.500-1.400A3 3 0 0 0 12 6z';
const ILL = { filter: ['', 'M4 6h16v3H4zM5.500 10.200h13V17a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM9 2.500h6v2.300H9zM8 12v5h1.500v-5zM11.300 12v5h1.500v-5zM14.500 12v5H16v-5zM9 20.200h6v1.500H9z'], heat: ['', 'M12 2a2.500 2.500 0 0 0-2.500 2.500V13a5 5 0 1 0 5 0V4.500A2.500 2.500 0 0 0 12 2zM11 9h2v5.200a3 3 0 1 1-2 0zM17 5h4v1.600h-4zM17 8.500h3v1.600h-3z'], cold: ['Холодно', 'M11 2h2v4l2.500-2 1.200 1.600L13 8.500v2.600l2.300-1.300.500-4.500 2 .200-.300 3.200 3-1.700 1 1.700-3 1.700 3 1.400-.900 1.800-4.100-1.900L14 12l2.500 1.500 4.100-1.900.900 1.800-3 1.400 3 1.700-1 1.700-3-1.700.300 3.200-2 .200-.500-4.500L13 13.900v2.600l3.700 2.900-1.200 1.600L13 19v3h-2v-3l-2.500 2-1.200-1.600 3.700-2.900v-2.600l-2.300 1.500-.500 4.500-2-.200.300-3.200-3 1.700-1-1.700 3-1.700-3-1.400.900-1.800L7.500 13.500 10 12 7.500 10.500l-4.100 1.900-.900-1.800 3-1.400-3-1.700 1-1.700 3 1.700-.300-3.200 2-.200.500 4.500L11 11.100V8.500L7.300 5.600 8.500 4 11 6z'], wet: ['Промок', 'M6.500 2c2 2.600 3.400 4.400 3.400 6.300a3.400 3.400 0 0 1-6.800 0C3.100 6.400 4.500 4.600 6.500 2zM17 5c2 2.600 3.400 4.400 3.400 6.300a3.400 3.400 0 0 1-6.800 0C13.600 9.400 15 7.600 17 5zM9.500 13c2 2.600 3.400 4.400 3.400 6.300a3.400 3.400 0 0 1-6.800 0c0-1.900 1.400-3.700 3.400-6.300z'], tie: ['Джгут: перев\'яжи рану', 'M4 9h16v6H4zM9 5h6v3H9zM9 16h6v3H9z'], rad: ['', 'M12 10.200a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600zM9.200 7.200 7 3.400a10 10 0 0 1 10 0L14.800 7.200a5.600 5.600 0 0 0-5.600 0zM17.600 12H22a10 10 0 0 1-5 8.660l-2.200-3.800A5.600 5.600 0 0 0 17.600 12zM6.400 12H2a10 10 0 0 0 5 8.660l2.200-3.800A5.600 5.600 0 0 1 6.400 12z'], storm: ['', 'M13 2 5 13.500h5.500L9 22l9-12.500h-6z'], sick: ['', 'M12 2a8 8 0 0 0-8 8c0 3 1.500 5 3.500 6.300V20h9v-3.700C18.500 15 20 13 20 10a8 8 0 0 0-8-8zM8.500 9a1.700 1.700 0 1 1 0 3.400 1.700 1.700 0 0 1 0-3.400zm7 0a1.700 1.700 0 1 1 0 3.400 1.700 1.700 0 0 1 0-3.400z'], broken: ['Перелом', 'M5 3a3 3 0 0 1 3 2.200L9.500 9 7 11l-3-4.200A2.500 2.500 0 0 1 5 3zm4 8 2-1.500 1.500 2.500 2.500-.500 3.500 5.300A2.800 2.800 0 1 1 15 20.500L12 14.500l-2 .300z'] };
const clock = (h) => `${String(Math.floor(h % 24)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export const lived = (h) => { const d = Math.floor(h / 24), r = Math.floor(h % 24); return `${d ? `${d} дн. ` : ''}${r} год.`; };

/** Куди до найближчого укриття: стрілка відносно погляду й відстань. */
const way = (me) => { const D = me.den; if (!D) return ''; const a = Math.atan2(D.x - me.x, -(D.z - me.z)) + me.yaw, k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return `. Укриття ${'↑↗→↘↓↙←↖'[k]} ${Math.max(5, Math.round(Math.hypot(D.x - me.x, D.z - me.z) / 5) * 5)} м`; };
export class Hud {
  constructor(root, icons, map, act) {
    this.icons = icons; this.root = root; this.binds = act.binds;
    root.innerHTML = `
      <div class="hud" hidden>
        <div class="vig" id="vig"></div><div class="visor" id="visor"></div><div class="vig blood" id="blood"></div><div class="lens" id="lens" hidden><i></i><b></b><u></u></div>
        <div class="compass" id="compass"><div id="tape"></div><i></i></div><div class="clock" id="clock"></div><div class="haven" id="haven" hidden><b>Безпечна зона</b><span></span></div>
        <div class="cross" id="cross"><b></b><b></b><b></b><b></b></div><div class="mark" id="mark"></div><div class="dir" id="dir"></div>
        <div class="prompt" id="prompt"></div><div class="say" id="say" role="status"></div><div class="radio" id="radio" role="status"><svg viewBox="0 0 24 24"><path d="M8 8V2h1.600v6H16v14H6V8zm0 3v3h6v-3zm0 5v1.200h6V16zm0 2.500v1.200h6v-1.200zM18 9a4 4 0 0 1 0 6l-.900-1.100a2.600 2.600 0 0 0 0-3.800zm2-2.300a7 7 0 0 1 0 10.600l-.900-1.100a5.600 5.600 0 0 0 0-8.400z"/></svg><span></span></div><div class="hint" id="hint"><kbd>Tab</kbd>інвентар <kbd>J</kbd>блокнот <kbd>B</kbd>перевірити магазин <kbd>Esc</kbd>усі клавіші</div>
        <div class="act" id="act"><span></span><div><i></i></div></div>
        <div class="stats">${Object.entries(SHAPES).map(([k, d]) => `<div class="st" id="s-${k}"><u></u><svg viewBox="0 0 24 24"><defs><clipPath id="c-${k}"><rect x="0" y="0" width="24" height="24"/></clipPath></defs><path class="bg" d="${d}"/><path class="fg" d="${d}" clip-path="url(#c-${k})"/></svg></div>`).join('')}</div>
        <div class="ills" id="ills"></div><div class="sense" id="sense"><div id="eye"><svg viewBox="0 0 24 24"><path d="${EYE}"/></svg><i></i></div><div id="ear"><svg viewBox="0 0 24 24"><path d="${EAR}"/></svg><i></i></div></div><div class="stam"><i id="stam"></i></div><div class="bar" id="bar"></div>
        <div class="dash" id="dash" hidden><div class="spd"><b id="d-s">0</b>км/год</div><div class="meter"><i id="d-f"></i></div><p id="d-t"></p><p class="k"><kbd>E</kbd><span id="d-out">відчинити двері</span> <kbd>Alt</kbd>меню авто <kbd>V</kbd>камера <kbd>F</kbd>фари <kbd>H</kbd>сигнал <kbd>Пробіл</kbd>ручник</p></div>
      </div>
      <nav class="tabs" id="tabs" hidden><button data-t="inv">Інвентар</button><button data-t="notes">Блокнот</button><button data-t="radio">Рація</button><button data-t="map">Мапа</button><button data-t="">Закрити</button></nav>
      <div class="nap" id="nap"></div>
      <div class="chat" id="chat"><div id="lines" role="log"></div><div id="voice"></div><input id="saytext" type="search" maxlength="160" placeholder="Написати всім, Enter надсилає" aria-label="Чат" autocomplete="off" hidden></div>
      <div class="dead" id="dead" hidden><h1>Ти загинув</h1><p id="cause"></p><button id="athome" hidden>Повернутися додому</button><button id="again">Почати знову</button></div>`;
    this.$ = (id) => root.querySelector(`#${id}`); this.hud = root.querySelector('.hud'); this.sig = {}; this.inv = new InventoryUI(root, icons, act.do); this.notes = new NotebookUI(root, icons, act.do); this.rig = new RadioUI(root, act.do, act.binds); this.keys = new KeysUI(root, act.do); this.mates = new MatesUI(root, act.do); this.car = new CarUI(root, act.do); this.paint = new PaintUI(root, act.do); this.paint.done = () => act.open(null); this.shop = new TradeUI(root, icons, act.do, this.inv, () => act.open(null)); this.mapv = new MapView(root, map); this.cheats = new CheatMenu(root, icons, map, act.do); this.cheats.close = () => act.open(null); this.mapv.warp = (x, z) => this.cheats.warp && (act.do({ type: 'cheat', do: 'go', x, z }), act.open(null), true); root.append(this.$('tabs'), this.$('dead'));
    const names = ['Пн', 'ПнСх', 'Сх', 'ПдСх', 'Пд', 'ПдЗх', 'Зх', 'ПнЗх'];
    this.$('tape').innerHTML = [...Array(17)].map((_, i) => `<span class="${i % 2 ? 'm' : ''}">${names[i % 8]}</span>`).join('');
    this.$('again').onclick = () => act.respawn(); this.$('athome').onclick = () => act.respawn(true); this.$('tabs').onclick = (e) => { const t = e.target.dataset.t; if (t !== undefined) act.open(t || null); };
    this.trend = { t: 0 };
  }
  open(o) { this.inv.show(o === 'inv'); this.mapv.show(o === 'map'); this.notes.show(o === 'notes'); this.rig.show(o === 'radio'); this.keys.show(o); this.mates.show(o === 'mates'); this.car.show(o === 'car'); this.paint.show(o === 'paint'); this.shop.show(o === 'trade'); this.cheats.show(o === 'cheat', this.me); { const q = this.$('saytext'), on = o === 'chat'; q.hidden = !on; if (on) { q.value = ''; q.focus(); } else q.blur(); } this.$('tabs').hidden = !o || o === 'cheat' || o === 'chat' || o === 'trade' || o === 'lock' || o === 'fob' || o === 'car' || o === 'paint'; for (const b of this.$('tabs').children) b.classList.toggle('on', b.dataset.t === o); this.hud.classList.toggle('under', !!o); this.hud.classList.toggle('tests', o === 'cheat'); this.hud.classList.toggle('trade', o === 'trade'); this.hud.classList.toggle('wheel', o === 'car'); }
  set(key, val, fn) { if (this.sig[key] !== val) { this.sig[key] = val; fn(val); } }
  say(t) { this.cheats.say(t); const e = this.$('say'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  /** Голос із рації: рядок угорі, що тримається довше за звичайні підказки. */
  radio(t, name) { if (!this.rig.el.hidden) return; const e = this.$('radio'); e.lastChild.innerHTML = '<b></b> <span></span>'; e.lastChild.firstChild.textContent = name ? `${name}.` : ''; e.lastChild.lastChild.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  /** Рядок чату: name немає, коли це новина сервера. */
  /** Хто говорить: own 0 мовчу, 1 голосом, 2 у рацію; l: [{ name, radio }]. */
  voice(own, l, freq, open = false) {
    const sig = own + freq + open + l.map((q) => q.name + q.radio).join('|'); if (sig === this.vsig) return; this.vsig = sig; this.rig.talk = l.filter((q) => q.radio).map((q) => q.name).join(', ') || (own === 2 ? 'передача' : ''); const row = (t, cls) => Object.assign(document.createElement('div'), { textContent: t, className: cls }); this.$('voice').replaceChildren(...l.map((q) => row(q.name, q.radio ? 'air' : 'near')), ...(own ? [row(own === 2 ? `Говориш у рацію, ${freq} МГц` : 'Говориш', own === 2 ? 'air own' : 'near own')] : open ? [row('Мікрофон увімкнено', 'near idle')] : []));
  }
  chat(name, text) { const l = document.createElement('div'); if (name) { const b = document.createElement('b'); b.textContent = `${name}: `; l.append(b); } else l.className = 'news'; l.append(text); this.$('lines').append(l); while (this.$('lines').children.length > 7) this.$('lines').firstChild.remove(); setTimeout(() => l.classList.add('old'), 14000); }
  hint() { const e = this.$('hint'); e.innerHTML = this.binds.text(this.hinted ??= e.innerHTML); const k = this.el0 ??= this.root.querySelector('#dash .k'); k.innerHTML = this.binds.text(this.dashed ??= k.innerHTML); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  sick() { this.queasy = 1; }
  /** Після сну очі розплющуються поволі. */
  slept() { this.nap = 1.3; }
  hitmark(kind) { if (this.nomark) return; const e = this.$('mark'); e.className = 'mark'; void e.offsetWidth; e.className = `mark on ${kind}`; }
  hurt(a) { this.flash = 1; if (a !== null) { const e = this.$('dir'); e.style.rotate = `${a}rad`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); } }

  update(world, me, dt, { ads, spread, prompt, scope, t, car, lastCar }) {
    const T = this.trend; if ((T.t -= dt) < 0) { T.t = 1.5; for (const k of ['blood', 'hp', 'water', 'food']) { const d = me[k] - (T[k] ?? me[k]); T[k] = me[k]; if (k === 'blood' && me.bleeding) { this.sig.tblood = null; continue; } const s = d > 5 ? '↑↑' : d > 0.15 ? '↑' : d < -5 ? '↓↓' : d < -0.15 || (k !== 'hp' && k !== 'blood' && me[k] < 35) ? '↓' : ''; this.set(`t${k}`, s, (v) => { this.$(`s-${k}`).firstChild.textContent = v; }); } }
    for (const k of ['blood', 'hp', 'water', 'food']) this.set(k, Math.ceil(me[k]), (n) => { this.$(`c-${k}`).firstChild.setAttribute('y', 24 - 1.5 - n * 0.21); const e = this.$(`s-${k}`); e.classList.toggle('low', n < 35); e.classList.toggle('crit', n < 15); e.setAttribute('aria-label', `${NAMES[k]} ${n}`); });
    this.set('bl', me.bleeding, (n) => { const e = this.$('s-blood'); e.classList.toggle('run', n > 0); e.firstChild.textContent = '↓'.repeat(n); T.t = 0; }); // рана: крапля блимає, стрілок стільки, скільки ран
    this.set('st', Math.round(me.stamina), (n) => { const e = this.$('stam'); e.style.width = `${n}%`; e.parentNode.style.opacity = n > 98 ? 0 : 1; }); this.set('wi', me.winded, (v) => this.$('stam').classList.toggle('w', v));
    // Помітність: око показує, наскільки гравця видно й чи хтось дивиться, вухо показує гучність
    const see = Math.round(Math.min(1, me.exposure ?? 0) * 20) * 5, loud = Math.round(Math.min(1, Math.sqrt((me.loud ?? 0) / 60)) * 20) * 5, look = me.watched >= 2 ? 'hunt' : me.watched > 0 ? 'spot' : '';
    this.set('ey', see, (v) => { const e = this.$('eye'); e.lastChild.style.width = `${v}%`; e.style.opacity = 0.45 + v / 180; }); this.set('ea', loud, (v) => { const e = this.$('ear'); e.lastChild.style.width = `${v}%`; e.style.opacity = 0.45 + v / 180; }); this.set('lk', look, (v) => { this.$('eye').className = v; });
    const S = world.storm, M = meterOf(me), told = M ? reading(me, M) : [], F = filtersOf(me), left = F.length ? Math.max(...F.map(filterLeft)) : null; this.set('vz', VISOR[me.gear.face?.item] ?? '', (v) => { this.$('visor').className = `visor ${v}`; }); this.set('nap', Math.round((this.nap = Math.max(me.action?.type === 'sleep' ? Math.min(1, me.action.t / me.action.dur * 1.05) : 0, (this.nap ?? 0) - dt * 0.35)) * 50), (v) => { this.$('nap').style.opacity = v / 50; });
    const ills = [me.warmth < 45 && ['cold', me.warmth < 25], me.wet > 0.3 && ['wet', me.wet > 0.75], me.broken && ['broken', true], me.tie > 0 && ['tie', me.tie < 30], ...(M || me.rad > 45 ? [['rad', me.rad > 45 || told.some((q) => q[1]), M ? told.map((q) => q[0]).join(', ').replace(/^./, (c) => c.toUpperCase()) : 'Нудить, у роті смак металу']] : []), left !== null && left < 0.25 && ['filter', true, left <= 0 ? 'Фільтр забитий: зміни' : `Фільтра лишилося ${Math.ceil(left * 100)}%`], S.phase !== 'calm' && ['storm', true, S.phase === 'warn' ? `Заграва за ${Math.ceil(S.t / 5) * 5} с${way(me)}` : me.open ? `Заграва! Шукай дах${way(me)}` : 'Заграва: перечекай тут'], ...Object.entries(me.ills).filter(([, l]) => l > 5).map(([k, l]) => [ILLS[k].fever || k === 'cold' ? 'heat' : 'sick', l >= 35, `${illName(k, l)}, ${stage(l)}`])].filter(Boolean);
    this.set('il', JSON.stringify(ills), () => { this.$('ills').innerHTML = ills.map(([k, bad, name]) => `<div class="${bad ? 'bad' : ''}"><svg viewBox="0 0 24 24"><path d="${ILL[k][1]}"/></svg><span>${name ?? ILL[k][0]}</span></div>`).join(''); });
    this.set('hv', me.haven ?? '', (v) => { const e = this.$('haven'); e.hidden = !v; if (v) e.lastChild.textContent = havenBy(world.map, v)?.name ?? ''; });
    this.set('ck', clock(world.hour), (v) => { this.$('clock').textContent = v; });
    const turn = ((-me.yaw / (Math.PI * 2) + 0.5) % 1 + 1) % 1 + 0.5; this.$('tape').style.translate = `${-turn * 8 * 64}px`; // 1 = північ посередині стрічки
    const bar = me.hotbar.map((u, i) => { const it = u && hasItem(me, u); if (!it) return `<div class="slot"><em>${i + 1}</em></div>`; const d = ITEMS[it.item], n = d.mag || d.cap ? '' : countItem(me, it.item) > 1 ? countItem(me, it.item) : ''; return `<div class="slot ${me.held === u ? 'on' : ''}"><em>${i + 1}</em><img src="${this.icons.get(it)}" alt="${d.name}"><small>${n}</small></div>`; }).join('');
    const gps = has(me, 'compass'), chart = has(me, 'map'), rig = !!myRadio(me); this.set('rg', rig, (v) => { this.$('tabs').querySelector('[data-t="radio"]').disabled = !v; }); this.set('gp', gps, (v) => { this.$('compass').hidden = !v; }); this.set('mp', chart, (v) => { this.$('tabs').querySelector('[data-t="map"]').disabled = !v; });
    this.set('bar', bar, (v) => { this.$('bar').innerHTML = v; });
    this.set('dc', !!car, (v) => { this.$('dash').hidden = !v; }); if (car) this.set('dout', doorOpen(car, exitDoor(car, me.seat ?? 'seat')), (v) => { this.$('d-out').textContent = v ? 'вийти' : 'відчинити двері'; });
    if (car) { const D = VEHICLES[car.type], bad = carTrouble(car); this.car.update(car, world.ticks); this.$('dash').classList.toggle('in', !!this.inside); this.set('ds', Math.round(kmh(car)), (v) => { this.$('d-s').textContent = v; }); this.set('df', Math.round(car.fuel / D.tank * 100), (v) => { const e = this.$('d-f'); e.style.width = `${v}%`; e.classList.toggle('w', v < 15); }); this.set('dt', bad || (car.cut && car.driver !== null && 'Двигун заглушено: завести можна в меню авто') || (car.driver !== null && footing(world, car)) || (this.inside ? '' : `${D.name}: пальне ${Math.round(car.fuel)} л, стан ${Math.round(car.hp)}%`), (v) => { this.$('d-t').textContent = v; }); this.$('d-t').classList.toggle('bad', !!bad); }
    this.me = me; this.cheats.step(); this.inv.update(world, me, t); this.notes.update(world, me); this.rig.update(world, me); this.shop.update(world, me); if (!this.mapv.el.hidden) { this.mapv.events = knownTo(world, me); this.mapv.home = homeOf(world, me); this.mapv.camps = world.camps; this.mapv.draw(me, lastCar, gps); }
    this.set('pr', prompt, (v) => { this.$('prompt').innerHTML = v; }); this.set('sc', scope, (v) => { const l = this.$('lens'); l.hidden = !v; l.className = `lens ${v === true ? '' : v || ''}`; });
    const c = this.$('cross'); c.style.opacity = ads || !me.alive || car || this.nocross ? 0 : 0.8; c.style.setProperty('--s', `${spread}px`);
    const a = me.action, A = this.$('act'), meat = !a && me.roasting && me.gear.carry; this.set('ac', !!a || !!meat, (v) => A.classList.toggle('on', v)); if (a) { A.firstChild.textContent = a.label ?? (a.type === 'reload' ? 'Перезарядка' : a.type === 'unjam' ? 'Усуваю заклин' : a.type === 'check' ? 'Дивлюся, скільки набоїв' : ITEMS[a.item]?.name ?? ''); A.querySelector('i').style.width = `${(a.bar ?? (a.type === 'fish' ? 0 : a.t / a.dur)) * 100}%`; this.set('tens', a.bar > 0.8 ? 2 : a.hard ? 1 : 0, (v) => { A.classList.toggle('taut', v === 2); A.classList.toggle('pulls', v === 1); }); } else if (meat) { const raw = meat.item === 'skewraw'; A.firstChild.textContent = raw ? 'Смажиться' : 'Готово. Забирай, бо згорить'; A.querySelector('i').style.width = `${Math.min(1, (meat.heat ?? 0) / (raw ? CAMP.stick : CAMP.stickBurn)) * 100}%`; }
    this.flash = Math.max(0, (this.flash ?? 0) - dt * 1.6); this.$('blood').style.opacity = Math.min(1, this.flash * 0.8 + Math.max(0, 1 - me.hp / 40) * 0.55);
    this.queasy = Math.max(0, (this.queasy ?? 0) - dt * 0.6); const psy = me.alive ? me.psy ?? 0 : 0; this.set('fv', `${Math.round(Math.max(this.queasy, me.fever ? 0.35 + Math.sin(t * 1.3) * 0.15 : 0, (me.haze ?? 0) * 0.5) * 20)},${Math.round(psy * (8 + Math.sin(t * 2.3) * 2.5))}`, (k) => { const [v, q] = k.split(',').map(Number); document.querySelector('#view').style.filter = v || q ? `blur(${(v * 0.09 + q * 0.07).toFixed(2)}px) saturate(${Math.max(0.2, 1 - v * 0.02 - q * 0.05).toFixed(2)}) hue-rotate(${q * 4}deg) contrast(${1 + q * 0.05})` : ''; }); // жар, нудота, дим і шепіт у голові
    this.set('dead', me.alive, (v) => { this.$('dead').hidden = v; this.$('athome').hidden = !homeOf(world, me); if (!v) this.$('cause').textContent = `${CAUSE[me.cause] ?? ''}. Прожито ${lived((me.diedAt ?? world.time) - me.bornAt)}, убито зомбі: ${me.kills}`; });
  }
}
