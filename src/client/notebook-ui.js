import { LAB_SITES, codeOf } from '../sim/labdata.js';
import { SKILLS, TOP, level, needFor } from '../sim/skills.js';
import { SKILL } from '../sim/config.js';
import { CATS, RECIPES, canCraft, cargoCount, clothOf, hasTool } from '../sim/survival.js';
import { nearItems, toolName } from '../sim/combine.js';
import { ITEMS } from '../sim/items.js';
import { BENCHES, craftTime } from '../sim/benches.js';
import { DEEDS, GOALS } from '../sim/journal.js';
import { SIDES, repName } from '../sim/people.js';
import { giverAt, goalText, progress, ready } from '../sim/tasks.js';
import { STASHES } from '../sim/stash.js';
import { kgText } from '../sim/fishing.js';
import { mhz } from '../sim/radio.js';

/** Що треба для рецепта: [{ item, name, have, n, ok }]. */
export function needs(me, id, near) {
  const R = RECIPES[id], l = Object.entries(R.need).map(([i, n]) => { const have = Math.min(n, cargoCount(me, i, near)); return { item: i, name: ITEMS[i].name, have, n, ok: have >= n }; });
  if (R.tool) l.push({ item: R.tool === 'dig' ? 'shovel' : R.tool, name: toolName(R.tool), tool: true, ok: hasTool(me, R.tool, near) }); if (R.cloth) l.push({ item: 'tshirt', name: 'зайва річ із тканини', tool: true, ok: !!clothOf(me) }); if (R.fire) l.push({ item: 'matches', name: 'вогонь поруч', tool: true, ok: !!me.byFire }); if (R.bench) l.push({ item: Object.keys(ITEMS).find((k) => ITEMS[k].bench === R.bench), name: `${BENCHES[R.bench].name} поруч`, tool: true, ok: !!me.benches?.includes(R.bench) }); return l;
}
/** Кнопка рецепта для вікна рук. */
export function recipeButton(world, me, id) {
  const R = RECIPES[id], near = nearItems(world, me), l = needs(me, id, near); return `<button data-craft="${id}" ${canCraft(me, id, near) ? '' : 'disabled'}><b>${R.name}</b><span>${l.map((q) => `<i class="${q.ok ? 'ok' : ''}">${q.name}${q.n ? ` ${q.have}/${q.n}` : ''}</i>`).join(', ')}</span></button>`;
}
const PIC = { fire: 'wood', brushfire: 'stick', raft: 'board', bed: 'carrot', homechest: 'woodchest', homedoor: 'hammer', homegate: 'scrap', homeboards: 'board', homegen: 'gen', homebulb: 'bulb', homeward: 'circuit' }, pic = (id) => RECIPES[id].out?.[0] ?? PIC[id] ?? Object.keys(RECIPES[id].need)[0] ?? 'cloth';
const clock = (h) => `${String(Math.floor(h % 24)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

/** Блокнот: ліворуч перелік рецептів за розділами, праворуч сторінка вибраного. Останній розділ: записи з рації. */
export class NotebookUI {
  constructor(root, icons, act) {
    this.icons = icons; this.act = act; this.cat = 'all'; this.pick = 'fire'; this.find = ''; this.can = false; this.sig = ''; try { this.fav = JSON.parse(localStorage.getItem('shutan-fav')) ?? []; } catch { this.fav = []; }
    root.insertAdjacentHTML('beforeend', `<div class="note" id="note" hidden><div class="pad"><nav id="n-cats"></nav><section class="page left"><header><input id="n-find" type="search" placeholder="Знайти річ або матеріал" aria-label="Пошук у блокноті"><button id="n-can" title="Лише те, на що вистачає матеріалів">Можу зараз</button></header><div class="list" id="n-list"></div></section><section class="page right" id="n-page"></section></div></div>`);
    this.$ = (id) => root.querySelector(`#${id}`); this.el = this.$('note');
    this.$('n-find').oninput = (e) => { this.find = e.target.value.trim().toLowerCase(); this.sig = ''; }; this.$('n-can').onclick = () => { this.can = !this.can; this.sig = ''; };
    this.el.addEventListener('click', (e) => { const b = e.target.closest?.('[data-cat], [data-r], [data-craft], [data-fav]'), D = b?.dataset; if (!D) return; if (D.cat) { this.cat = D.cat; this.$('n-list').scrollTop = 0; } else if (D.r) this.pick = D.r; else if (D.craft) this.act({ type: 'craft', id: D.craft }); else if (D.fav) { this.fav = this.fav.includes(D.fav) ? this.fav.filter((q) => q !== D.fav) : [...this.fav, D.fav]; try { localStorage.setItem('shutan-fav', JSON.stringify(this.fav)); } catch { /* сховище недоступне */ } } this.sig = ''; });
    this.el.addEventListener('dblclick', (e) => { const id = e.target.closest?.('[data-r]')?.dataset.r; if (id) this.act({ type: 'craft', id }); });
  }
  show(v) { this.el.hidden = !v; this.sig = ''; if (!v) this.$('n-find').blur(); }
  update(world, me) {
    if (this.el.hidden || (this.last && performance.now() - this.last < 160 && this.sig)) return; this.last = performance.now(); const near = nearItems(world, me), ok = {}; for (const id in RECIPES) ok[id] = canCraft(me, id, near);
    const sig = JSON.stringify([ok, needs(me, this.pick, near), me.log?.length, me.log?.[0]?.t, this.cat === 'skills' && Object.values(me.skills ?? {}).map(Math.round), this.cat === 'deeds' && [Object.values(me.deeds ?? {}).map(Math.round), me.stashes?.length, me.codes?.length, me.goals?.length, Math.floor(world.time * 6)], !!me.action, me.benches, this.cat === 'tasks' && [me.rep, (me.tasks ?? []).map((t) => [t.id, progress(me, t), Math.round(Math.hypot((t.at?.x ?? 0) - me.x, (t.at?.z ?? 0) - me.z) / 50)])], me.tasks?.length]); if (sig === this.sig) return; this.sig = sig; const ready = Object.values(ok).filter(Boolean).length;
    const tab = (k, n, c = '') => `<button data-cat="${k}" class="${this.cat === k ? 'on' : ''}">${n}${c ? `<i>${c}</i>` : ''}</button>`; this.$('n-cats').innerHTML = tab('all', 'Усе', ready) + tab('fav', 'Обране') + Object.entries(CATS).map(([k, n]) => tab(k, n, Object.keys(RECIPES).filter((id) => RECIPES[id].cat === k && ok[id]).length)).join('') + tab('tasks', 'Завдання', me.tasks?.length) + tab('skills', 'Навички') + tab('deeds', 'Журнал', me.stashes?.length) + tab('log', 'Записи з рації');
    this.$('n-can').classList.toggle('on', this.can); this.el.classList.toggle('log', ['log', 'deeds', 'tasks', 'skills'].includes(this.cat)); if (this.cat === 'skills') { this.$('n-list').innerHTML = this.skills(me); this.$('n-page').innerHTML = '<h2>Навички</h2><p>Їх не обирають: що робиш, те й виходить дедалі краще. Після смерті пам\'ять рук слабшає на третину.</p><p>Книги додають своє поверх навичок.</p>'; return; } if (this.cat === 'tasks') { this.$('n-list').innerHTML = this.tasks(world, me); this.$('n-page').innerHTML = this.sides(me); return; } if (this.cat === 'deeds') { this.$('n-list').innerHTML = this.deeds(world, me); this.$('n-page').innerHTML = this.goals(me); return; } if (this.cat === 'log') { this.$('n-list').innerHTML = this.log(me); this.$('n-page').innerHTML = '<h2>Записи з рації</h2><p>Сюди потрапляє все, що вдалося почути: погода, орди, криниці, покинуті авто, координати числової станції.</p><p><kbd>K</kbd>рація</p>'; return; }
    const hit = (id) => { const R = RECIPES[id], q = this.find; return !q || [R.name, R.about, ...Object.keys(R.need).map((i) => ITEMS[i].name), R.out && ITEMS[R.out[0]].name].join(' ').toLowerCase().includes(q); };
    const ids = Object.keys(RECIPES).filter((id) => (this.find || this.cat === 'all' || (this.cat === 'fav' ? this.fav.includes(id) : RECIPES[id].cat === this.cat)) && (!this.can || ok[id]) && hit(id)), top = this.$('n-list').scrollTop; if (ids.length && !ids.includes(this.pick)) this.pick = ids[0];
    const row = (id) => `<button data-r="${id}" class="${ok[id] ? 'ok' : ''}${id === this.pick ? ' on' : ''}"><img alt="" src="${this.icons.get({ item: pic(id), count: 9, att: {} })}"><span>${RECIPES[id].name}</span></button>`, by = this.cat === 'all' && !this.find ? Object.entries(CATS).map(([k, n]) => [n, ids.filter((id) => RECIPES[id].cat === k)]).filter(([, l]) => l.length) : [['', ids]];
    this.$('n-list').innerHTML = by.map(([n, l]) => `${n ? `<h3>${n}</h3>` : ''}<div class="rows">${l.map(row).join('')}</div>`).join('') + (ids.length ? '' : `<p>${this.can ? 'Зараз ні на що не вистачає матеріалів.' : this.cat === 'fav' ? 'Познач рецепт на правій сторінці, і він буде тут.' : 'Такого рецепта немає.'}</p>`); this.$('n-list').scrollTop = top;
    this.$('n-page').innerHTML = this.page(me, this.pick, near, ok[this.pick]);
  }
  page(me, id, near, can) {
    const R = RECIPES[id], out = R.out, l = needs(me, id, near), uses = out ? Object.entries(RECIPES).filter(([k, q]) => k !== id && (out[0] in q.need || q.tool === out[0])).slice(0, 6) : [];
    return `<h2>${R.name}</h2><div class="draw"><img alt="" src="${this.icons.get({ item: pic(id), count: 9, att: {} })}">${out?.[1] > 1 ? `<b>× ${out[1]}</b>` : ''}</div><p>${R.about}.</p><h3>Потрібно</h3><ul>${l.map((q) => `<li class="${q.ok ? 'ok' : ''}"><img alt="" src="${this.icons.get({ item: q.item, count: 9, att: {} })}"><span>${q.name}</span><b>${q.n ? `${q.have} з ${q.n}` : q.ok ? 'є' : 'немає'}</b></li>`).join('')}</ul>
      <div class="go2"><button data-craft="${id}" ${can && !me.action ? '' : 'disabled'}>${me.action?.type === 'craft' ? 'Роблю…' : 'Зробити'}</button><button class="star" data-fav="${id}">${this.fav.includes(id) ? 'Прибрати з обраного' : 'В обране'}</button><small>${String(craftTime(me, R)).replace('.', ',')} с${craftTime(me, R) < R.time ? ', удвічі швидше біля стола' : ''}${R.place ? ', ставиться на землю перед тобою' : ''}</small></div>${uses.length ? `<h3>Знадобиться для</h3><p class="uses">${uses.map(([k, q]) => `<button data-r="${k}">${q.name}</button>`).join('')}</p>` : ''}`;
  }
  /** Взяті завдання: що зробити, скільки лишилося й куди нести. */
  tasks(world, me) {
    const dir = (x, z) => ['північ', 'північний схід', 'схід', 'південний схід', 'південь', 'південний захід', 'захід', 'північний захід'][(Math.round(Math.atan2(x - me.x, -(z - me.z)) / (Math.PI / 4)) + 8) % 8], way = (q) => { const d = Math.hypot(q.x - me.x, q.z - me.z); return `${d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} км` : `${Math.round(d / 10) * 10} м`}, ${dir(q.x, q.z)}`; };
    return me.tasks?.length ? `<ol>${me.tasks.map((t) => { const g = giverAt(world, t), ok = ready(me, t); return `<li><b>${t.title}</b><p>${goalText(t)}${t.n > 1 ? `. Зроблено ${progress(me, t)} з ${t.n}` : ''}.${t.at && !ok ? ` ${way(t.at)}.` : ''}</p><p>${ok ? 'Готово. ' : ''}${t.who} дасть ${t.pay} купонів${g ? `: ${way(g)}` : ''}.${t.due ? ` Лишилося ${Math.max(0, Math.ceil(t.due - world.time))} год.` : ''}</p></li>`; }).join('')}</ol>` : '<p>Завдань немає. У селищі новачків робота є майже в кожного: Павук у підвалі, Дід Гнат у хаті наприкінці вулиці. Угруповання теж шукають помічників.</p>';
  }
  sides(me) { return `<h2>Угруповання</h2><p>Хто як до тебе ставиться. Допомагаєш одним, гніваєш інших.</p><ul class="tally">${Object.entries(SIDES).map(([k, S]) => `<li><span>${S.name}<small>${{ bandit: 'грабують на дорогах, з ними не домовишся', loner: 'ходять самі, міняються речами біля вогню', order: 'військові, хочуть закрити Зону. База: Військові комори', free: 'вільні люди. База: завод «Паросток»' }[k]}</small></span><b>${k === 'bandit' ? 'ворог' : repName(me.rep?.[k] ?? 0)}</b></li>`).join('')}</ul>`; }
  /** Журнал: прожите, справи, схованки, рекорди риб. */
  deeds(world, me) {
    const D = me.deeds ?? {}, num = (k) => { const [, , per] = DEEDS[k], v = D[k] ?? 0; return per ? (v / per).toFixed(1).replace('.', ',') : k === 'sleep' ? v.toFixed(1).replace('.', ',') : v; }, days = Math.floor((world.time - me.bornAt) / 24), hours = Math.floor((world.time - me.bornAt) % 24), line = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`, fish = Object.entries(me.catches ?? {}).sort((a, b) => b[1].kg - a[1].kg);
    return `<h3>За це життя</h3><ul class="tally">${line('Прожито', `${days ? `${days} дн. ` : ''}${hours} год`)}${Object.entries(DEEDS).filter(([k]) => (D[k] ?? 0) > 0).map(([k, [n, unit]]) => line(n, `${num(k)} ${unit}`)).join('')}</ul>
      <h3>Коди дверей</h3>${me.codes?.length ? `<ol>${me.codes.map((k) => `<li><b>${LAB_SITES[k].name}</b><p>${codeOf(k)}</p></li>`).join('')}</ol>` : '<p>Під «Агросвітом», Бурштиновим, Тінистим яром і «Сатурном» є лабораторії, а під Прип\'яттю колектор. Коди лежать там у службових записках.</p>'}
      <h3>Схованки за записками</h3>${me.stashes?.length ? `<ol>${me.stashes.map((s) => `<li><b>${STASHES[s.kind].name}</b><p>«${STASHES[s.kind].text}» ${s.where}.</p></li>`).join('')}</ol>` : '<p>Записки трапляються в кишенях мертвих. Прочитай, і місце з\'явиться на мапі.</p>'}
      ${fish.length ? `<h3>Найбільша риба</h3><ul class="tally">${fish.map(([k, c]) => line(`${ITEMS[k].name}, спіймано ${c.n}`, kgText(c.kg))).join('')}</ul>` : ''}`;
  }
  /** Навички: рівень, скільки до наступного, що це дає зараз. */
  skills(me) {
    return `<ul class="skills">${Object.entries(SKILLS).map(([k, S]) => { const l = level(me, k), xp = me.skills?.[k] ?? 0, a = needFor(l), z = needFor(l + 1), part = l >= TOP ? 1 : (xp - a) / (z - a); return `<li><b>${S.name}</b><i>${l} з ${TOP}</i><div class="bar" role="progressbar" aria-valuenow="${Math.round(part * 100)}" aria-label="${S.name}: до наступного рівня"><span style="width:${Math.round(part * 100)}%"></span></div><p>${l ? `Зараз ${S.gives(l / TOP, SKILL.gain).join(', ')}.` : 'Поки без користі.'}</p><small>${S.how}</small></li>`; }).join('')}</ul>`;
  }
  goals(me) {
    const got = new Map((me.goals ?? []).map((g) => [g.name, g.t])), D = me.deeds ?? {}; return `<h2>Віхи</h2><p>Досягнуто ${got.size} з ${GOALS.length}. Рахуються за одне життя.</p><ul class="tally goals">${GOALS.map(([k, n, name]) => { const per = DEEDS[k][2] ?? 1, at = Math.min(D[k] ?? 0, n) / per, t = n / per, f = (v) => (Number.isInteger(v) ? v : v.toFixed(1).replace('.', ',')); return `<li class="${got.has(name) ? 'ok' : ''}"><span>${name}<small>${DEEDS[k][0].toLowerCase()}</small></span><b>${got.has(name) ? 'є' : `${f(at)} з ${f(t)}`}</b></li>`; }).join('')}</ul>`;
  }
  log(me) { return me.log?.length ? `<ol>${me.log.map((q) => `<li><b>${clock(q.t)}</b><span>${q.name || 'Нерозбірливо'}, ${mhz(q.f)}</span><p>${q.text}</p></li>`).join('')}</ol>` : '<p>Поки порожньо. Увімкни рацію й послухай канали.</p>'; }
}
