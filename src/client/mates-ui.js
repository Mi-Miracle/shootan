import { MATES } from '../sim/config.js';
import { EMOTES, PVP, TITLES, teamOf } from '../sim/mates.js';

const make = (tag, text, data = {}) => { const e = document.createElement(tag); if (text) e.textContent = text; Object.assign(e.dataset, data); return e; };
/** Вікно жестів і гурту (O). Імена чужі, тому на екран лише через textContent. */
export class MatesUI {
  constructor(root, act) {
    this.act = act; this.sig = ''; root.insertAdjacentHTML('beforeend', `<div class="kpad folk" id="mates" hidden><aside><h3>Жести</h3><div class="gest" id="m-gest">${Object.entries(EMOTES).map(([k, [name]], i) => `<button data-e="${k}"><kbd>${(i + 1) % 10}</kbd>${name}</button>`).join('')}</div></aside><aside id="m-side"></aside></div>`);
    this.box = root.querySelector('#mates'); this.side = root.querySelector('#m-side'); this.box.addEventListener('click', (e) => { const D = e.target.closest('[data-e],[data-do]')?.dataset; if (!D) return; if (D.e) this.gesture(D.e); else this.act({ type: 'mate', do: D.do, id: D.id, kind: D.kind, task: D.task }); this.sig = ''; });
  }
  show(on) { this.box.hidden = !on; this.sig = ''; }
  gesture(k) { this.act({ type: 'emote', k }); this.done?.(); }
  key(c) { const m = /^(?:Digit|Numpad)(\d)$/.exec(c); if (!m) return false; const k = Object.keys(EMOTES)[(+m[1] + 9) % 10]; if (k) this.gesture(k); return true; }
  update(world, me) {
    if (this.box.hidden) return; const team = teamOf(world, me), near = [...world.players.values()].filter((q) => q !== me && q.alive && q.x !== undefined && Math.hypot(q.x - me.x, q.z - me.z) < MATES.ask * 3).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)), can = (q) => Math.hypot(q.x - me.x, q.z - me.z) < MATES.ask, sig = JSON.stringify([world.rules, me.asks, me.team, me.duel?.foe, team.map((q) => q.name), near.map((q) => [q.id, can(q), q.team]), me.tasks?.map((t) => [t.id, t.joint])]);
    if (sig === this.sig) return; this.sig = sig; const S = this.side; S.replaceChildren(make('h3', world.online ? 'Гравці' : 'Гра наодинці')); if (!world.online) { S.append(make('p', 'Гурт, дуелі й спільні завдання з\'являться у грі з друзями: її запускає host.bat')); return; }
    S.append(make('p', PVP[world.rules?.pvp] ?? PVP.duel)); const row = (l, name, ...b) => { const li = make('li'), d = make('div'); d.append(...b); li.append(make('span', name), d); l.append(li); }, btn = (t, data, off) => { const b = make('button', t, data); b.disabled = !!off; return b; };
    if (me.asks?.length) { const l = make('ul'); for (const k of me.asks) row(l, `${k.name}: ${TITLES[k.kind]}`, btn('Згода', { do: 'yes', id: k.from, kind: k.kind }), btn('Ні', { do: 'no', id: k.from })); S.append(l); }
    if (me.duel) S.append(make('p', `Дуель: ${me.duel.name}`), btn('Здатися', { do: 'quit' }));
    if (near.length) { const l = make('ul'); for (const q of near) row(l, q.name + (can(q) ? '' : ', задалеко'), ...(me.team && q.team === me.team ? [] : [btn('У гурт', { do: 'team', id: q.id }, !can(q))]), btn('Дуель', { do: 'duel', id: q.id }, !can(q) || world.rules?.pvp === 'off' || !!me.duel)); S.append(l); } else S.append(make('p', 'Поруч нікого'));
    if (team.length) { S.append(make('h3', 'Гурт'), make('p', team.map((q) => q.name).join(', '))); const l = make('ul'); for (const t of me.tasks ?? []) row(l, t.title, t.joint ? make('small', 'спільне') : btn('Поділитися', { do: 'share', task: t.id })); S.append(l, btn('Вийти з гурту', { do: 'leave' })); }
  }
}
