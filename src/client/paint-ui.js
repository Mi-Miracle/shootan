import { ARTS, PAINTS, airbrushed, lookOf, paintTrouble, suitsCar } from '../sim/paints.js';
import { VEHICLES } from '../sim/vehicles.js';
import { thumbs } from './airbrush.js';

/* Вікно аерографа (режим hud.open: paint). Вибір одразу приміряється на авто (`trial` бере CarView), камера кружляє довкола; тягни мишею, щоб обійти самому. Дія paint іде лише з кнопки. */
export class PaintUI {
  constructor(root, act) {
    this.act = act; this.uid = null; this.trial = null; this.sig = ''; this.yaw = 0; this.lift = 0.28; this.idle = 9;
    const dot = (P) => `background:${P.to ? `linear-gradient(115deg, ${P.c} 30%, ${P.to} 75%)` : P.c}`;
    root.insertAdjacentHTML('beforeend', `<div class="paint" id="paintbox" hidden><div class="turn" id="pt-turn"></div><section><h2 id="pt-name"></h2>
      <h3>Фарба <b id="pt-c"></b></h3><div class="pts" role="radiogroup" aria-label="Фарба">${Object.entries(PAINTS).map(([k, P]) => `<button role="radio" class="${P.fin}" data-pt="${k}" title="${P.name}" aria-label="${P.name}" style="${dot(P)}"></button>`).join('')}</div>
      <h3 id="pt-art">Аерографія</h3><div class="arts" role="radiogroup" aria-label="Аерографія">${Object.entries(ARTS).map(([k, A]) => `<button role="radio" data-art="${k}"><i></i><span>${A.name}</span></button>`).join('')}</div>
      <button class="spray" id="pt-go">Пофарбувати</button><p id="pt-note" role="status"></p></section></div>`);
    this.el = root.querySelector('#paintbox'); this.$ = (id) => root.querySelector(`#${id}`);
    this.el.addEventListener('click', (e) => { const D = e.target.closest('button')?.dataset; if (!D || !this.trial) return; e.target.closest('button').blur(); if (D.pt) this.trial.c = D.pt; else if (D.art) this.trial.art = D.art; else { this.act({ type: 'paint', uid: this.uid, c: this.trial.c, art: this.trial.art }); this.done?.(); } this.sig = ''; });
    const T = this.$('pt-turn'); T.addEventListener('pointerdown', (e) => T.setPointerCapture(e.pointerId)); T.addEventListener('pointermove', (e) => { if (!e.buttons) return; this.idle = 0; this.yaw -= e.movementX * 0.007; this.lift = Math.max(0.02, Math.min(1.1, this.lift + e.movementY * 0.005)); });
  }
  show(on) { this.el.hidden = !on; this.sig = ''; if (!on) this.trial = null; }
  aim(v, yaw) { this.uid = v.uid; this.trial = { uid: v.uid, c: null, art: 'none', ...lookOf(v) }; this.yaw = yaw; this.lift = 0.28; this.idle = 0; }
  /** false: авто вже далеко або аерографа немає. */
  update(world, me, dt) {
    const v = world.vehicles.find((q) => q.uid === this.uid); if (!v || !this.trial || paintTrouble(world, me, v)) return false; this.idle += dt; if (this.idle > 3) this.yaw += dt * 0.22;
    const { c, art } = this.trial, now = lookOf(v), same = !c || (now?.c === c && now.art === art), sig = `${c}|${art}|${same}|${v.type}`; if (sig === this.sig) return true; this.sig = sig;
    this.$('pt-name').textContent = VEHICLES[v.type].name; this.$('pt-c').textContent = PAINTS[c]?.name ?? 'Заводська'; this.$('pt-go').disabled = same; this.$('pt-note').textContent = same ? 'Таким авто є зараз. Вибирай, воно приміряє одразу' : `Триває ${art === 'none' ? 'п\'ять' : 'вісім'} секунд, рухатися не можна`;
    for (const e of this.el.querySelectorAll('[data-pt]')) e.setAttribute('aria-checked', e.dataset.pt === c); for (const e of this.el.querySelectorAll('[data-art]')) { e.setAttribute('aria-checked', e.dataset.art === art); e.firstChild.style.backgroundColor = PAINTS[c]?.c ?? ''; }
    if (this.type !== v.type) { this.type = v.type; const top = airbrushed(v.type); this.$('pt-art').hidden = this.el.querySelector('.arts').hidden = !top; for (const e of this.el.querySelectorAll('[data-pt]')) e.hidden = !suitsCar(v.type, e.dataset.pt, 'none'); for (const e of this.el.querySelectorAll('[data-art] i')) e.replaceChildren(); if (top) thumbs(v.type, Object.keys(ARTS).filter((k) => k !== 'none'), (type, k, img) => { if (this.type === type) this.el.querySelector(`[data-art="${k}"] i`).replaceChildren(img); }); }
    return true;
  }
}
