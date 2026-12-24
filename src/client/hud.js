import { ITEMS } from '../sim/items.js';
import { PLAYER } from '../sim/config.js';
import { countItem } from '../sim/inventory.js';

const SHAPES = {
  hp: 'M12 21C5 15.5 2.5 12 2.5 8.3 2.5 5.3 4.8 3 7.6 3 9.4 3 11 3.9 12 5.4 13 3.9 14.6 3 16.4 3c2.8 0 5.1 2.3 5.1 5.3C21.5 12 19 15.5 12 21z',
  water: 'M12 2c4 5.2 6.8 8.700 6.800 12.600A6.800 6.800 0 0 1 5.200 14.600C5.200 10.700 8 7.200 12 2z',
  food: 'M12 6.500C13 3.500 14.500 2.500 16.500 2.300 16.500 4.300 15.500 5.700 13.700 6.500 17.500 5.600 20.500 8 20.500 12.500 20.500 17.500 17 22 14.500 22 13.500 22 13 21.500 12 21.500S10.500 22 9.500 22C7 22 3.500 17.500 3.500 12.500 3.500 8 7 5.500 12 6.500z',
};
const CAUSE = { zombie: 'Тебе загризли зомбі', starve: 'Смерть від голоду', thirst: 'Смерть від спраги', bleed: 'Смерть від втрати крові', fall: 'Смертельне падіння' };
const clock = (h) => `${String(Math.floor(h % 24)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export const lived = (h) => { const d = Math.floor(h / 24), r = Math.floor(h % 24); return `${d ? `${d} дн. ` : ''}${r} год.`; };

export class Hud {
  constructor(root, icons, map, island, act) {
    this.icons = icons; this.map = map; this.act = act; this.root = root;
    root.innerHTML = `
      <div class="hud" hidden>
        <div class="vig" id="vig"></div><div class="vig blood" id="blood"></div>
        <div class="compass"><div id="tape"></div><i></i></div><div class="clock" id="clock"></div>
        <div class="cross" id="cross"><b></b><b></b><b></b><b></b></div><div class="mark" id="mark"></div><div class="dir" id="dir"></div>
        <div class="prompt" id="prompt"></div><div class="say" id="say" role="status"></div>
        <div class="act" id="act"><span></span><div><i></i></div></div>
        <div class="stats"><div class="bleed" id="bleed" hidden>Кровотеча</div>${Object.entries(SHAPES).map(([k, d]) => `<svg viewBox="0 0 24 24" id="s-${k}"><defs><clipPath id="c-${k}"><rect x="0" y="0" width="24" height="24"/></clipPath></defs><path class="bg" d="${d}"/><path class="fg" d="${d}" clip-path="url(#c-${k})"/></svg>`).join('')}</div>
        <div class="stam"><i id="stam"></i></div>
        <div class="bar" id="bar"></div><div class="ammo" id="ammo"></div>
      </div>
      <div class="panel inv" id="inv" hidden><section><h2>Поруч</h2><div class="near" id="near"></div></section><section><h2 id="invt">Інвентар</h2><div class="grid" id="grid"></div><p class="tip" id="tip"></p></section></div>
      <div class="panel map" id="map" hidden><canvas width="900" height="900"></canvas></div>
      <div class="dead" id="dead" hidden><h1>Ти загинув</h1><p id="cause"></p><button id="again">Почати знову</button></div>`;
    this.$ = (id) => root.querySelector(`#${id}`); this.hud = root.querySelector('.hud'); this.sig = {}; this.paintMap(island);
    const names = ['Пн', 'ПнСх', 'Сх', 'ПдСх', 'Пд', 'ПдЗх', 'Зх', 'ПнЗх'];
    this.$('tape').innerHTML = [...Array(17)].map((_, i) => `<span class="${i % 2 ? 'm' : ''}">${names[i % 8]}</span>`).join('');
    this.$('again').onclick = () => act.respawn();
    this.dragSlots();
  }

  // ---------- інвентар ----------
  slotHtml(s, i) {
    const n = i < PLAYER.hotbar ? `<em>${i + 1}</em>` : '';
    if (!s) return n;
    const d = ITEMS[s.item], c = d.mag ? `${s.ammo}/${d.mag}` : s.count > 1 ? s.count : '';
    return `${n}<img src="${this.icons[s.item]}" alt="${d.name}" draggable="false"><small>${c}</small>`;
  }
  dragSlots() {
    const grid = this.$('grid'), at = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-i]'); return el ? +el.dataset.i : null; };
    let from = null, ghost = null, start = null;
    grid.addEventListener('pointerdown', (e) => {
      const i = at(e); if (i === null || !this.me.slots[i]) return;
      if (e.button === 2) { this.act.do({ type: 'drop', slot: i }); return; }
      if (e.button === 0) { from = i; start = [e.clientX, e.clientY]; }
    });
    addEventListener('pointermove', (e) => {
      if (from !== null && !ghost && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5 && this.me.slots[from]) { ghost = document.createElement('img'); ghost.className = 'ghost'; ghost.src = this.icons[this.me.slots[from].item]; this.root.append(ghost); }
      if (ghost) ghost.style.translate = `${e.clientX - 32}px ${e.clientY - 32}px`;
      if (!this.$('inv').hidden) { const i = at(e), s = i === null ? null : this.me.slots[i]; this.$('tip').textContent = s ? this.describe(s) : 'Клік: взяти в руки або вжити. Правий клік: викинути. Тягни, щоб перекласти.'; }
    });
    addEventListener('pointerup', (e) => {
      if (from === null) return; const f = from, to = at(e); from = null;
      if (ghost) { ghost.remove(); ghost = null; if (to !== null && to !== f) this.act.do({ type: 'move', from: f, to }); else if (to === null && !e.target.closest?.('.inv')) this.act.do({ type: 'drop', slot: f }); }
      else if (to === f) this.act.do({ type: 'use', slot: f });
    });
    this.$('near').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) this.act.do({ type: 'take', id: +b.dataset.id }); });
  }
  describe(s) {
    const d = ITEMS[s.item], b = [];
    if (d.damage) b.push(`шкода ${d.pellets ? `${d.damage}×${d.pellets}` : d.damage}`); if (d.ammo) b.push(ITEMS[d.ammo].name.toLowerCase()); if (d.food) b.push(`їжа +${d.food}`); if (d.water) b.push(`вода +${d.water}`); if (d.heal) b.push(`здоров'я +${d.heal}`); if (d.stopBleed) b.push('спиняє кров'); if (d.kind === 'bag') b.push(`${PLAYER.backpackSlots} комірок`);
    return d.name + (b.length ? `: ${b.join(', ')}` : '');
  }
  show(id, v) { this.$(id).hidden = !v; if (id === 'inv') this.sig = {}; }
  set(key, val, fn) { if (this.sig[key] !== val) { this.sig[key] = val; fn(val); } }

  // ---------- мапа ----------
  paintMap(island) {
    const g = this.root.querySelector('#map canvas').getContext('2d'), n = 900, k = n / 1000; this.k = k;
    const base = document.createElement('canvas'); base.width = base.height = n; const b = base.getContext('2d'), T = this.map.terrain;
    b.fillStyle = '#b9c4bd'; b.fillRect(0, 0, n, n); b.drawImage(island, 0, 0, n, n);
    const im = b.getImageData(0, 0, n, n), q = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, h = T.height(x / k - 500, y / k - 500); q[x] = h;
      if (h < 0) { const s = h > -0.7 ? 0.72 : 1; im.data[i] = 158 * s; im.data[i + 1] = 176 * s; im.data[i + 2] = 174 * s; continue; }
      const l = (h - T.height((x - 2) / k - 500, (y - 2) / k - 500)) * 16, line = Math.floor(h / 6) !== Math.floor(T.height((x + 1) / k - 500, y / k - 500) / 6) || Math.floor(h / 6) !== Math.floor(T.height(x / k - 500, (y + 1) / k - 500) / 6) ? -26 : 0;
      for (let c = 0; c < 3; c++) im.data[i + c] = im.data[i + c] * 0.45 + [208, 198, 168][c] * 0.6 + l + line;
    }
    b.putImageData(im, 0, 0);
    b.fillStyle = 'rgba(58,78,44,.5)'; for (const t of this.map.trees) { b.beginPath(); b.arc((t.x + 500) * k, (t.z + 500) * k, 1.9, 0, 7); b.fill(); }
    b.fillStyle = '#4b3a30'; for (const h of this.map.buildings) if (h.inside) { const o = h.inside; b.fillRect((o.minX + 500) * k, (o.minZ + 500) * k, (o.maxX - o.minX) * k, (o.maxZ - o.minZ) * k); }
    b.fillStyle = '#2f6da8'; for (const w of this.map.wells) { b.beginPath(); b.arc((w.x + 500) * k, (w.z + 500) * k, 3, 0, 7); b.fill(); }
    b.textAlign = 'center'; b.font = '600 19px Bahnschrift, "Arial Narrow", sans-serif'; b.lineWidth = 4; b.strokeStyle = 'rgba(226,218,192,.9)'; b.fillStyle = '#2b2620';
    for (const p of this.map.places) if (p.name) { const x = (p.x + 500) * k, y = (p.z + 500 - p.r * 0.62) * k; b.strokeText(p.name, x, y); b.fillText(p.name, x, y); }
    this.mapBase = base; this.mapG = g;
  }
  drawMap(me) {
    const g = this.mapG, k = this.k; g.drawImage(this.mapBase, 0, 0); g.save(); g.translate((me.x + 500) * k, (me.z + 500) * k); g.rotate(-me.yaw);
    g.fillStyle = '#b3261e'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
  }

  // ---------- щокадру ----------
  say(t) { const e = this.$('say'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  hitmark(kind) { const e = this.$('mark'); e.className = 'mark'; void e.offsetWidth; e.className = `mark on ${kind}`; }
  hurt(a) { this.flash = 1; if (a !== null) { const e = this.$('dir'); e.style.rotate = `${a}rad`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); } }

  update(world, me, dt, { ads, spread, prompt }) {
    this.me = me;
    for (const [k, v] of [['hp', me.hp], ['water', me.water], ['food', me.food]]) this.set(k, Math.ceil(v), (n) => {
      this.$(`c-${k}`).firstChild.setAttribute('y', 24 - 1.5 - n * 0.21); const e = this.$(`s-${k}`); e.classList.toggle('low', n < 35); e.classList.toggle('crit', n < 15); e.setAttribute('aria-label', `${{ hp: "Здоров'я", water: 'Вода', food: 'Їжа' }[k]} ${n}`);
    });
    this.set('bl', me.bleeding, (n) => { this.$('bleed').hidden = !n; });
    this.set('st', Math.round(me.stamina), (n) => { const e = this.$('stam'); e.style.width = `${n}%`; e.parentNode.style.opacity = n > 98 ? 0 : 1; }); this.set('wi', me.winded, (v) => this.$('stam').classList.toggle('w', v));
    this.set('ck', clock(world.hour), (v) => { this.$('clock').textContent = v; });
    const turn = ((-me.yaw / (Math.PI * 2) + 0.5) % 1 + 1) % 1 + 0.5; // 1 = північ посередині стрічки
    this.$('tape').style.translate = `${-turn * 8 * 64}px`;
    const slots = me.slots.map((s, i) => this.slotHtml(s, i));
    this.set('bar', `${me.equipped}${slots.slice(0, 5)}`, () => { this.$('bar').innerHTML = slots.slice(0, 5).map((h, i) => `<div class="slot ${i === me.equipped ? 'on' : ''}">${h}</div>`).join(''); });
    const w = me.slots[me.equipped], d = w && ITEMS[w.item];
    this.set('am', d?.mag ? `<b>${w.ammo}</b> ${countItem(me.slots, d.ammo)}<span>${d.name}</span>` : `<span>${d ? d.name : ''}</span>`, (v) => { this.$('ammo').innerHTML = v; });
    if (!this.$('inv').hidden) {
      this.set('grid', `${me.equipped}${slots}`, () => { this.$('grid').innerHTML = slots.map((h, i) => `<div class="slot ${i === me.equipped ? 'on' : ''}" data-i="${i}">${h}</div>`).join(''); this.$('invt').textContent = me.backpack ? 'Інвентар і рюкзак' : 'Інвентар'; });
      const near = world.nearbyLoot(me);
      this.set('near', near.map((l) => `${l.id}:${l.count}`).join(), () => { this.$('near').innerHTML = near.map((l) => `<button data-id="${l.id}"><img src="${this.icons[l.item]}" alt="">${ITEMS[l.item].name}${l.count > 1 ? ` <small>${l.count}</small>` : ''}</button>`).join('') || '<p>Тут нічого немає</p>'; });
    }
    if (!this.$('map').hidden) this.drawMap(me);
    this.set('pr', prompt, (v) => { this.$('prompt').innerHTML = v; });
    const c = this.$('cross'); c.style.opacity = ads || !me.alive ? 0 : 0.8; c.style.setProperty('--s', `${spread}px`);
    const a = me.action, A = this.$('act'); this.set('ac', !!a, (v) => A.classList.toggle('on', v)); if (a) { A.firstChild.textContent = a.type === 'reload' ? 'Перезарядка' : ITEMS[a.item].name; A.querySelector('i').style.width = `${a.t / a.dur * 100}%`; }
    this.flash = Math.max(0, (this.flash ?? 0) - dt * 1.6); this.$('blood').style.opacity = Math.min(1, this.flash * 0.8 + Math.max(0, 1 - me.hp / 40) * 0.55);
    this.set('dead', me.alive, (v) => { this.$('dead').hidden = v; if (!v) this.$('cause').textContent = `${CAUSE[me.cause] ?? ''}. Прожито ${lived((me.diedAt ?? world.time) - me.bornAt)}, убито зомбі: ${me.kills}`; });
  }
}
