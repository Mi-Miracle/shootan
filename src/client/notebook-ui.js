import { FACTIONS, FOES, repOf } from '../sim/factions.js';
import { RANKS, rankOf } from '../sim/union.js';
import { LAB_SITES, codeOf } from '../sim/labdata.js';
import { PERKS, SKILLS, mastery, TOP, level, needFor } from '../sim/skills.js';
import { SKILL } from '../sim/config.js';
import { CATS, RECIPES, canCraft, cargoCount, clothOf, hasTool } from '../sim/survival.js';
import { nearItems, toolName } from '../sim/combine.js';
import { ITEMS } from '../sim/items.js';
import { BENCHES, craftTime } from '../sim/benches.js';
import { DEEDS, GOALS } from '../sim/journal.js';
import { repName } from '../sim/people.js';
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

/** Розділи блокнота: закладки ліворуч, підзакладки згори сторінки. У рецептів підзакладки це CATS, у рації станції, які вже чули. */
const TABS = {
  craft: ['Рецепти', { all: 'Усе', fav: 'Обране', ...CATS }], tasks: ['Завдання', { mine: 'Взяті', sides: 'Угруповання' }], deeds: ['Журнал', { life: 'Прожите', goals: 'Віхи', places: 'Коди й схованки', fish: 'Риба' }],
  skills: ['Навички', {}], log: ['Почуте', {}], own: ['Мої записи', { '': 'Усі', place: 'Місця', plan: 'Плани', trade: 'Торг і борги', other: 'Інше' }],
}, TOPICS = Object.entries(TABS.own[1]).filter(([k]) => k), OWN = 200, SPAN = 1200; // скільки власних записів і яка довжина кожного
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const SIDE = ['північ', 'північний схід', 'схід', 'південний схід', 'південь', 'південний захід', 'захід', 'північний захід'], wayTo = (me, q) => { const d = Math.hypot(q.x - me.x, q.z - me.z); return d < 15 ? 'тут' : `${d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} км` : `${Math.round(d / 10) * 10} м`}, ${SIDE[(Math.round(Math.atan2(q.x - me.x, -(q.z - me.z)) / (Math.PI / 4)) + 8) % 8]}`; };

/** Блокнот: закладки, ліворуч перелік, праворуч сторінка вибраного. Власні записи лежать поруч із позначками мапи цієї гри. */
export class NotebookUI {
  constructor(root, icons, act) {
    this.icons = icons; this.act = act; this.tab = 'craft'; this.subs = { craft: 'all', tasks: 'mine', deeds: 'life', log: '', own: '' }; this.pick = 'fire'; this.find = ''; this.can = false; this.sig = ''; this.own = []; this.key = null; this.note = null; try { this.fav = JSON.parse(localStorage.getItem('shutan-fav')) ?? []; } catch { this.fav = []; } this.use('shutan-marks-zone');
    root.insertAdjacentHTML('beforeend', `<div class="note" id="note" hidden><div class="pad"><nav id="n-cats"></nav><section class="page left"><div class="subs" id="n-subs"></div><header><input id="n-find" type="search" placeholder="Знайти річ або матеріал" aria-label="Пошук у блокноті"><button id="n-can" title="Лише те, на що вистачає матеріалів">Можу зараз</button></header><div class="list" id="n-list"></div></section><section class="page right" id="n-page"></section></div></div>`);
    this.$ = (id) => root.querySelector(`#${id}`); this.el = this.$('note');
    this.$('n-find').oninput = (e) => { this.find = e.target.value.trim().toLowerCase(); this.sig = ''; }; this.$('n-can').onclick = () => { this.can = !this.can; this.sig = ''; };
    this.el.addEventListener('click', (e) => { const b = e.target.closest?.('[data-tab], [data-sub], [data-r], [data-craft], [data-fav], [data-own], [data-pen]'), D = b?.dataset; if (!D) return; if (D.tab) { this.tab = D.tab; this.$('n-list').scrollTop = this.$('n-page').scrollTop = 0; } else if (D.sub !== undefined) { this.subs[this.tab] = D.sub; this.$('n-list').scrollTop = 0; } else if (D.r) { this.pick = D.r; } else if (D.craft) this.act({ type: 'craft', id: D.craft }); else if (D.own) this.note = +D.own; else if (D.pen) this.pen(D.pen, D.v, b); else if (D.fav) { this.fav = this.fav.includes(D.fav) ? this.fav.filter((q) => q !== D.fav) : [...this.fav, D.fav]; try { localStorage.setItem('shutan-fav', JSON.stringify(this.fav)); } catch { /* сховище недоступне */ } } this.sig = ''; });
    this.el.addEventListener('dblclick', (e) => { const id = e.target.closest?.('[data-r]')?.dataset.r; if (id) this.act({ type: 'craft', id }); });
    this.el.addEventListener('input', (e) => { const n = this.mine(), k = e.target.dataset?.ink; if (!n || !k) return; n[k] = e.target.value.slice(0, SPAN); this.save(); const b = this.$('n-list').querySelector(`[data-own="${n.id}"] b`); if (b) b.textContent = n.name || 'Без назви'; });
  }
  show(v) { this.el.hidden = !v; this.sig = ''; if (!v) { this.$('n-find').blur(); if (this.el.contains(document.activeElement)) document.activeElement.blur(); this.own = this.own.filter((n) => n.name || n.text); this.save(); } }
  /** Записи якої гри показувати: ключ той самий, що й у позначок мапи. */
  use(marks) { this.key = marks.replace('marks', 'notes'); this.note = null; try { const l = JSON.parse(localStorage.getItem(this.key)); this.own = Array.isArray(l) ? l.filter((n) => n && typeof n.text === 'string') : []; } catch { this.own = []; } this.sig = ''; }
  save() { if (this.key) try { localStorage.setItem(this.key, JSON.stringify(this.own)); } catch { /* сховище недоступне */ } }
  mine() { return this.own.find((n) => n.id === this.note) ?? null; }
  /** Дії з власними записами: new, topic, rub (двома натисками). */
  pen(what, v, b) {
    const n = this.mine(); if (what === 'new') { if (this.own.length >= OWN) return; const me = this.me, q = { id: Math.max(0, ...this.own.map((o) => o.id)) + 1, topic: this.subs.own || 'other', name: '', text: '', t: this.world.time, x: Math.round(me.x), z: Math.round(me.z) }; this.own.unshift(q); this.note = q.id; this.save(); setTimeout(() => this.el.querySelector('[data-ink=name]')?.focus(), 220); return; }
    if (!n) return; if (what === 'topic') n.topic = v; else if (what === 'rub') { if (!this.sure) { this.sure = true; return; } this.own = this.own.filter((o) => o !== n); this.note = null; } this.sure = false; this.save();
  }
  update(world, me) {
    this.world = world; this.me = me; if (this.el.hidden || (this.last && performance.now() - this.last < 160 && this.sig)) return; this.last = performance.now(); const near = nearItems(world, me), ok = {}; for (const id in RECIPES) ok[id] = canCraft(me, id, near); const T = this.tab, sub = this.subs[T] ?? '';
    const sig = JSON.stringify([ok, needs(me, this.pick, near), me.log?.length, me.log?.[0]?.t, T === 'skills' && Object.values(me.skills ?? {}).map(Math.round), T === 'deeds' && [Object.values(me.deeds ?? {}).map(Math.round), me.stashes?.length, me.codes?.length, me.goals?.length, Math.floor(world.time * 6)], !!me.action, me.benches, T === 'tasks' && [me.rep, (me.tasks ?? []).map((t) => [t.id, progress(me, t), Math.round(Math.hypot((t.at?.x ?? 0) - me.x, (t.at?.z ?? 0) - me.z) / 50)])], me.tasks?.length, this.own.length]); if (sig === this.sig) return; if (T === 'own' && this.sig && document.activeElement?.dataset?.ink) return; /* поки пише, сторінку не перемальовуємо */ this.sig = sig;
    const ready = Object.values(ok).filter(Boolean).length, count = { craft: ready, tasks: me.tasks?.length, log: me.log?.length, own: this.own.length }, L = this.$('n-list'), P = this.$('n-page'), top = L.scrollTop;
    this.$('n-cats').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-tab="${k}" class="${T === k ? 'on' : ''}">${n}${count[k] ? `<i>${count[k]}</i>` : ''}</button>`).join('');
    const said = T === 'log' ? [...new Set((me.log ?? []).map((q) => q.name || 'Нерозбірливо'))] : [], list = T === 'log' ? said.length > 1 ? [['', 'Усе'], ...said.map((n) => [n, n])] : [] : Object.entries(TABS[T][1]), have = (k) => (T !== 'craft' || k === 'all' || k === 'fav' ? 0 : Object.keys(RECIPES).filter((id) => RECIPES[id].cat === k && ok[id]).length);
    this.$('n-subs').innerHTML = list.map(([k, n]) => `<button data-sub="${esc(k)}" class="${sub === k ? 'on' : ''}">${esc(n)}${have(k) ? `<i>${have(k)}</i>` : ''}</button>`).join(''); this.$('n-can').classList.toggle('on', this.can); this.el.classList.toggle('log', T !== 'craft'); this.el.classList.toggle('ink', T === 'own');
    if (T === 'skills') { L.innerHTML = this.skills(me); P.innerHTML = '<h2>Навички</h2><p>Їх не обирають: що робиш, те й виходить дедалі краще. На четвертому й восьмому рівнях відкривається вміння. Після смерті пам\'ять рук слабшає на третину.</p><p>Книги додають своє поверх навичок.</p>'; return; }
    if (T === 'tasks') { const a = this.tasks(world, me), b = this.sides(me); L.innerHTML = sub === 'sides' ? b : a; P.innerHTML = sub === 'sides' ? `<h2>Взяті завдання</h2>${a}` : b; return; }
    if (T === 'deeds') { L.innerHTML = sub === 'goals' ? this.goals(me) : this.deeds(world, me, sub); P.innerHTML = sub === 'goals' ? `<h2>Журнал</h2>${this.deeds(world, me, 'life')}` : this.goals(me); return; }
    if (T === 'log') { L.innerHTML = this.log(me, said.includes(sub) ? sub : ''); P.innerHTML = '<h2>Почуте в рації</h2><p>Сюди потрапляє все, що вдалося почути: погода, орди, криниці, покинуті авто, координати числової станції. Закладки згори розділяють почуте за станціями.</p><p><kbd>K</kbd>рація</p>'; return; }
    if (T === 'own') { L.innerHTML = this.inked(sub); P.innerHTML = this.sheet(me); return; }
    const hit = (id) => { const R = RECIPES[id], q = this.find; return !q || [R.name, R.about, ...Object.keys(R.need).map((i) => ITEMS[i].name), R.out && ITEMS[R.out[0]].name].join(' ').toLowerCase().includes(q); };
    const ids = Object.keys(RECIPES).filter((id) => (this.find || sub === 'all' || (sub === 'fav' ? this.fav.includes(id) : RECIPES[id].cat === sub)) && (!this.can || ok[id]) && hit(id)); if (ids.length && !ids.includes(this.pick)) this.pick = ids[0];
    const row = (id) => `<button data-r="${id}" class="${ok[id] ? 'ok' : ''}${id === this.pick ? ' on' : ''}"><img alt="" src="${this.icons.get({ item: pic(id), count: 9, att: {} })}"><span>${RECIPES[id].name}</span></button>`, by = sub === 'all' && !this.find ? Object.entries(CATS).map(([k, n]) => [n, ids.filter((id) => RECIPES[id].cat === k)]).filter(([, l]) => l.length) : [['', ids]];
    L.innerHTML = by.map(([n, l]) => `${n ? `<h3>${n}</h3>` : ''}<div class="rows">${l.map(row).join('')}</div>`).join('') + (ids.length ? '' : `<p>${this.can ? 'Зараз ні на що не вистачає матеріалів.' : sub === 'fav' ? 'Познач рецепт на правій сторінці, і він буде тут.' : 'Такого рецепта немає.'}</p>`); L.scrollTop = top;
    P.innerHTML = this.page(me, this.pick, near, ok[this.pick]);
  }
  /** Перелік власних записів. */
  inked(topic) {
    const l = this.own.filter((n) => !topic || n.topic === topic); if (!l.some((n) => n.id === this.note)) this.note = l[0]?.id ?? null;
    return `<button class="star" data-pen="new" ${this.own.length >= OWN ? 'disabled' : ''}>Новий запис</button>${l.length ? `<div class="inks">${l.map((n) => `<button data-own="${n.id}" class="${n.id === this.note ? 'on' : ''}"><b>${esc(n.name || 'Без назви')}</b><span>${TABS.own[1][n.topic] ?? 'Інше'}, день ${Math.floor(n.t / 24) + 1}, ${clock(n.t)}</span></button>`).join('')}</div>` : '<p>Тут порожньо. Занотуй, де сховав речі, кому що винен або куди йти завтра.</p>'}`;
  }
  sheet(me) {
    const n = this.mine(); if (!n) return '<h2>Мої записи</h2><p>Кожен запис пам\'ятає день, годину й місце, де його зроблено. У кожної збереженої гри свій блокнот.</p>';
    return `<input class="ink" data-ink="name" type="text" maxlength="60" placeholder="Назва" aria-label="Назва запису" value="${esc(n.name)}"><div class="subs">${TOPICS.map(([k, t]) => `<button data-pen="topic" data-v="${k}" class="${n.topic === k ? 'on' : ''}">${t}</button>`).join('')}</div><textarea class="ink" data-ink="text" maxlength="${SPAN}" placeholder="Що записати" aria-label="Текст запису">${esc(n.text)}</textarea><p class="uses">День ${Math.floor(n.t / 24) + 1}, ${clock(n.t)}. Де записано: ${wayTo(me, n)}.</p><button class="star" data-pen="rub">${this.sure ? 'Вирвати назавжди' : 'Вирвати сторінку'}</button>`;
  }
  page(me, id, near, can) {
    const R = RECIPES[id], out = R.out, l = needs(me, id, near), uses = out ? Object.entries(RECIPES).filter(([k, q]) => k !== id && (out[0] in q.need || q.tool === out[0])).slice(0, 6) : [];
    return `<h2>${R.name}</h2><div class="draw"><img alt="" src="${this.icons.get({ item: pic(id), count: 9, att: {} })}">${out?.[1] > 1 ? `<b>× ${out[1]}</b>` : ''}</div><p>${R.about}.</p><h3>Потрібно</h3><ul>${l.map((q) => `<li class="${q.ok ? 'ok' : ''}"><img alt="" src="${this.icons.get({ item: q.item, count: 9, att: {} })}"><span>${q.name}</span><b>${q.n ? `${q.have} з ${q.n}` : q.ok ? 'є' : 'немає'}</b></li>`).join('')}</ul>
      <div class="go2"><button data-craft="${id}" ${can && !me.action ? '' : 'disabled'}>${me.action?.type === 'craft' ? 'Роблю…' : 'Зробити'}</button><button class="star" data-fav="${id}">${this.fav.includes(id) ? 'Прибрати з обраного' : 'В обране'}</button><small>${String(craftTime(me, R)).replace('.', ',')} с${craftTime(me, R) < R.time ? ', удвічі швидше біля стола' : ''}${R.place ? ', ставиться на землю перед тобою' : ''}</small></div>${uses.length ? `<h3>Знадобиться для</h3><p class="uses">${uses.map(([k, q]) => `<button data-r="${k}">${q.name}</button>`).join('')}</p>` : ''}`;
  }
  /** Взяті завдання: що зробити, скільки лишилося й куди нести. */
  tasks(world, me) {
    const way = (q) => wayTo(me, q);
    return me.tasks?.length ? `<ol>${me.tasks.map((t) => { const g = giverAt(world, t), ok = ready(me, t); return `<li><b>${t.title}</b><p>${goalText(t)}${t.n > 1 ? `. Зроблено ${progress(me, t)} з ${t.n}` : ''}.${t.at && !ok ? ` ${way(t.at)}.` : ''}</p><p>${ok ? 'Готово. ' : ''}${t.who} дасть ${t.pay} купонів${g ? `: ${way(g)}` : ''}.${t.due ? ` Лишилося ${Math.max(0, Math.ceil(t.due - world.time))} год.` : ''}</p></li>`; }).join('')}</ol>` : '<p>Завдань немає. У селищі новачків робота є майже в кожного: Павук у підвалі, Дід Гнат у хаті наприкінці вулиці. Угруповання теж шукають помічників.</p>';
  }
  sides(me) {
    const U = me.union, list = (l) => l.map((k) => FACTIONS[k].name).join(', ');
    return `<h2>Угруповання</h2><p>${U ? `Ти в рядах: ${FACTIONS[U.side].name}. Звання: ${RANKS[U.side][rankOf(me)]}.` : 'Ти сам по собі. Щоб вступити, поговори з ватажком на базі: він дасть вступне завдання. Бути можна лише в одній фракції.'} Робота для одних сердить їхніх ворогів.</p><ul class="tally">${Object.entries(FACTIONS).map(([k, F]) => `<li><span><i class="fban" style="background:${F.color}"></i>${F.name}<small>${F.text} База: ${F.where}.${FOES[k].length ? ` Вороги: ${list(FOES[k])}.` : ' Ворогів не мають.'}</small></span><b>${U?.side === k ? 'свої' : repName(repOf(me, k))}<small>${Math.round(repOf(me, k))}</small></b></li>`).join('')}</ul>`;
  }
  /** Журнал: прожите, справи, схованки, рекорди риб. */
  deeds(world, me, sub) {
    const D = me.deeds ?? {}, num = (k) => { const [, , per] = DEEDS[k], v = D[k] ?? 0; return per ? (v / per).toFixed(1).replace('.', ',') : k === 'sleep' ? v.toFixed(1).replace('.', ',') : v; }, days = Math.floor((world.time - me.bornAt) / 24), hours = Math.floor((world.time - me.bornAt) % 24), line = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`, fish = Object.entries(me.catches ?? {}).sort((a, b) => b[1].kg - a[1].kg);
    if (sub === 'fish') return fish.length ? `<h3>Найбільша риба</h3><ul class="tally">${fish.map(([k, c]) => line(`${ITEMS[k].name}, спіймано ${c.n}`, kgText(c.kg))).join('')}</ul>` : '<p>Ще нічого не спіймано. Вудка, волосінь, гачок і трохи терпіння.</p>';
    if (sub !== 'places') return `<h3>За це життя</h3><ul class="tally">${line('Прожито', `${days ? `${days} дн. ` : ''}${hours} год`)}${Object.entries(DEEDS).filter(([k]) => (D[k] ?? 0) > 0).map(([k, [n, unit]]) => line(n, `${num(k)} ${unit}`)).join('')}</ul>`;
    return `<h3>Коди дверей</h3>${me.codes?.length ? `<ol>${me.codes.map((k) => `<li><b>${LAB_SITES[k].name}</b><p>${codeOf(k)}</p></li>`).join('')}</ol>` : '<p>Під «Агросвітом», Бурштиновим, Тінистим яром і «Сатурном» є лабораторії, а під Прип\'яттю колектор. Коди лежать там у службових записках.</p>'}
      <h3>Схованки за записками</h3>${me.stashes?.length ? `<ol>${me.stashes.map((s) => `<li><b>${STASHES[s.kind].name}</b><p>«${STASHES[s.kind].text}» ${s.where}.</p></li>`).join('')}</ol>` : '<p>Записки трапляються в кишенях мертвих. Прочитай, і місце з\'явиться на мапі.</p>'}`;
  }
  /** Навички: рівень, скільки до наступного, що це дає зараз. */
  skills(me) {
    return `<ul class="skills">${Object.entries(SKILLS).map(([k, S]) => { const l = level(me, k), xp = me.skills?.[k] ?? 0, a = needFor(l), z = needFor(l + 1), part = l >= TOP ? 1 : (xp - a) / (z - a); return `<li><b>${S.name}</b><i>${l} з ${TOP}</i><div class="bar" role="progressbar" aria-valuenow="${Math.round(part * 100)}" aria-label="${S.name}: до наступного рівня"><span style="width:${Math.round(part * 100)}%"></span></div><p>${l ? `Зараз ${S.gives(mastery(l), SKILL.gain).join(', ')}.` : `Перший рівень дасть: ${S.gives(mastery(1), SKILL.gain).join(', ')}.`}</p><ul class="perks">${PERKS[k].map(([at, , name, text]) => `<li class="${l >= at ? 'ok' : ''}"><b>${name}</b> ${l >= at ? 'є' : `з ${at} рівня`}: ${text}</li>`).join('')}</ul><small>${S.how}</small></li>`; }).join('')}</ul>`;
  }
  goals(me) {
    const got = new Map((me.goals ?? []).map((g) => [g.name, g.t])), D = me.deeds ?? {}; return `<h2>Віхи</h2><p>Досягнуто ${got.size} з ${GOALS.length}. Рахуються за одне життя.</p><ul class="tally goals">${GOALS.map(([k, n, name]) => { const per = DEEDS[k][2] ?? 1, at = Math.min(D[k] ?? 0, n) / per, t = n / per, f = (v) => (Number.isInteger(v) ? v : v.toFixed(1).replace('.', ',')); return `<li class="${got.has(name) ? 'ok' : ''}"><span>${name}<small>${DEEDS[k][0].toLowerCase()}</small></span><b>${got.has(name) ? 'є' : `${f(at)} з ${f(t)}`}</b></li>`; }).join('')}</ul>`;
  }
  log(me, name) { return me.log?.length ? `<ol>${me.log.filter((q) => !name || (q.name || 'Нерозбірливо') === name).map((q) => `<li><b>${clock(q.t)}</b><span>${q.name || 'Нерозбірливо'}, ${mhz(q.f)}</span><p>${q.text}</p></li>`).join('')}</ol>` : '<p>Поки порожньо. Увімкни рацію й послухай канали.</p>'; }
}
