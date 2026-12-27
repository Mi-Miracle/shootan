import { addressOf, shortOf } from '../net/address.js';
import { ask, lobbyDo, lobbyState, myName, remember, stale, visited } from './net.js';
import { PVP } from '../sim/mates.js';
import { NET } from '../net/wire.js';

/*
 * Вікно «Грати з друзями» в меню: ліворуч зайти до друга, праворуч запустити свій сервер. Чужі назви й адреси на екран лише через textContent.
 * act: { enter(адреса, відповідь сервера, ім'я, пароль) кидає помилку з поясненням, back() }.
 */
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const button = (text, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const field = (label, o = {}) => { const l = el('label', 'fr-field'), i = Object.assign(document.createElement('input'), { autocomplete: 'off', spellcheck: false, ...o }); l.append(el('span', '', label), i); return [l, i]; };
const people = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'гравець' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'гравці' : 'гравців'}`;

/** Файл, що сам ставить гру на Windows (його викладає .github/workflows/setup.yml). */
const SETUP = 'https://github.com/Mi-Miracle/shootan/releases/latest/download/Shutan.bat';

/** Рядок із адресою й кнопкою «Скопіювати». */
function line(title, base, shown = shortOf(base)) {
  const d = el('div', 'fr-line'), code = el('output', '', shown), b = button('Скопіювати', async () => {
    const text = shown === shortOf(base) ? shown : base; let ok = true; try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea'); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); }
    b.textContent = ok ? 'Скопійовано' : 'Не вийшло'; setTimeout(() => { b.textContent = 'Скопіювати'; }, 1600);
  }, 'alt'); d.append(el('span', '', title), code, b); return d;
}
/** Адреси запущеного сервера і кнопка для інтернету. Те саме показує пауза під час спільної гри. */
export function invites(s, again) {
  const box = el('div', 'fr-invites'), N = s.net; for (const a of s.lan) box.append(line(s.lan.length > 1 ? 'У твоїй мережі' : 'Друзям у твоїй мережі (той самий Wi-Fi)', `http://${a}:${s.port}`)); if (!s.lan.length) box.append(el('p', 'fr-note', 'Домашньої мережі не видно. Друзі зайдуть через інтернет'));
  if (N.state === 'on') box.append(line('Друзям через інтернет', N.url), el('p', 'fr-note', 'Ця адреса діє, доки працює сервер. Наступного разу буде нова'));
  else if (N.state === 'off') box.append(button('Адреса для інтернету', async () => { again(await lobbyDo('net')); }, 'alt'), el('p', N.error ? 'oops' : 'fr-note', N.error || 'Для друзів не з твоєї мережі. Перший раз гра завантажить безплатну програму Cloudflare, близько 60 МБ'));
  else box.append(el('p', 'fr-note', N.state === 'load' ? `Завантажую програму зв'язку: ${Math.round((N.part ?? 0) * 100)}%` : 'Отримую адресу для інтернету...'));
  box.append(line('Хто ще не має гри: хай завантажить і запустить цей файл', SETUP, 'Shutan.bat')); return box;
}

export function friendsUI(root, act, why = '') {
  let dead = false, state = null, sig = '', near = null; const page = el('div', 'friends'), join = el('section'), own = el('section'), out = el('p', 'oops'); out.setAttribute('role', 'status'); out.id = 'fr-say'; out.textContent = why;
  const [nameL, name] = field('Твоє ім\'я', { maxLength: 18, value: myName(), id: 'fr-name' }), [atL, where] = field('Адреса від друга', { maxLength: 200, id: 'fr-at', placeholder: '192.168.0.5 або слова-через-дефіс' }), [passL, pass] = field('Пароль сервера', { type: 'password', id: 'fr-pass' }); passL.hidden = true;
  const say = (t) => { out.textContent = t; }, busy = (v) => { for (const b of page.querySelectorAll('button')) b.disabled = v; };
  /** Заходить за адресою: спершу питає сервер, чи потрібен пароль. */
  async function go(base, key) {
    if (!base) { say(where.value.trim() ? 'Це не схоже на адресу. Попроси друга скопіювати її з вікна гри' : 'Встав адресу, яку надіслав друг'); where.focus(); return; } if (!name.value.trim()) { say('Напиши своє ім\'я'); name.focus(); return; }
    busy(true); say('Шукаю сервер...'); const s = await ask(base); if (dead) return;
    try {
      if (!s) throw new Error('Там ніхто не відповідає. Перевір адресу і чи не закрив друг гру'); if (stale(s)) throw new Error('У вас різні версії гри. Закрийте її обоє й відкрийте знову: вона оновиться сама');
      if (s.locked && !(key ?? pass.value)) { where.value = shortOf(base); passL.hidden = false; busy(false); say(`Сервер «${s.name}» просить пароль`); pass.focus(); return; }
      say('Заходжу...'); await act.enter(base, s, name.value.trim(), s.locked ? key ?? pass.value : ''); dead = true; remember(base, s.name);
    } catch (e) { if (s?.locked) passL.hidden = false; busy(false); say(e.message); }
  }
  const form = el('form', 'fr-form'), ok = el('button', '', 'Підключитися'); ok.id = 'fr-join'; form.append(nameL, atL, passL, ok); form.onsubmit = (e) => { e.preventDefault(); go(addressOf(where.value)); };
  const list = el('ul', 'fr-list'), row = (title, sub, base) => { const li = el('li'), d = el('div'); d.append(el('strong', '', title), el('span', '', sub)); li.append(d, button('Зайти', () => { if (base !== addressOf(where.value)) pass.value = ''; where.value = shortOf(base); go(base); })); return li; };
  const drawList = () => { const L = near ?? [], known = visited().filter((q) => !L.some((s) => `http://${s.address}` === q.at)); list.replaceChildren(...L.map((s) => row(s.name, `У твоїй мережі, ${people(s.players)}${s.locked ? ', з паролем' : ''}`, `http://${s.address}`)), ...known.map((q) => row(q.name, `Був тут раніше: ${shortOf(q.at)}`, q.at))); if (near && !near.length) list.append(el('li', 'fr-none', 'У твоїй мережі відкритих ігор не знайшлося')); };
  const seek = button('Знайти в мережі', async () => { seek.disabled = true; seek.textContent = 'Шукаю...'; const r = await lobbyDo('find'); if (dead) return; near = r?.found ?? []; seek.disabled = false; seek.textContent = 'Знайти в мережі'; drawList(); }, 'alt'); seek.id = 'fr-find';
  join.append(el('h2', '', 'Зайти до друга'), form, seek, list); drawList();

  function drawOwn() {
    const s = state, next = JSON.stringify(s); if (next === sig) return; sig = next; const head = el('h2', '', 'Свій сервер');
    if (!s) { own.replaceChildren(head, el('p', 'fr-note', 'Запустити сервер можна, коли гру відкрито з ярлика або через play.bat')); return; }
    if (s.state === 'on') {
      own.replaceChildren(head, el('p', '', `«${s.name}» працює. ${s.password ? 'Пароль скажи друзям сам' : 'Пароля немає'}`), invites(s, take)); const bar = el('div', 'fr-bar'); let sure = false; bar.append(Object.assign(button('Зайти самому', () => go(`http://localhost:${s.port}`, s.password)), { id: 'fr-self' }), button('Зупинити сервер', async (e) => { if (!sure) { sure = true; e.target.textContent = 'Зупинити й зберегти світ'; return; } take(await lobbyDo('stop')); }, 'alt')); own.append(bar, el('p', 'fr-note', 'Сервер працює, доки відкрито гру. Закриєш її, і світ збережеться сам')); return;
    }
    if (s.state !== 'off') { own.replaceChildren(head, el('p', '', s.state === 'stop' ? 'Зберігаю світ...' : 'Запускаю сервер...')); return; }
    const f = el('form', 'fr-form'), [nL, n] = field('Назва', { maxLength: 30, value: s.name, id: 'fr-title' }), [pL, p] = field('Пароль, якщо потрібен', { maxLength: 40, value: s.password, id: 'fr-key' }), l = el('label', 'fr-field'), pick = el('select'); pick.id = 'fr-pvp'; for (const [k, t] of [['duel', 'лише дуель за згодою'], ['on', 'дозволені'], ['off', 'заборонені']]) { const o = el('option', '', t); o.value = k; pick.append(o); } pick.value = s.pvp; l.append(el('span', '', 'Бої між гравцями'), pick);
    const run = el('button', '', 'Запустити сервер'); run.id = 'fr-start'; f.append(nL, pL, l, run); f.onsubmit = async (e) => { e.preventDefault(); run.disabled = true; say(''); take(await lobbyDo('start', { name: n.value, password: p.value, pvp: pick.value })); };
    own.replaceChildren(head, el('p', 'fr-note', `Спільний світ окремий від гри наодинці. Разом до ${NET.max} гравців. Якщо Windows спитає про доступ до мережі, дозволь`), f); if (s.error) own.append(el('p', 'oops', s.error));
  }
  const take = (s) => { if (s && !dead) { state = s; drawOwn(); } };
  page.append(join, own); const end = el('div', 'setend'), back = button('Назад', () => { stop(); act.back(); }); back.id = 'fr-back'; end.append(back); root.replaceChildren(el('h1', 'fr-h', 'Грати з друзями'), page, out, end); root.scrollTop = 0;
  const poll = async () => { if (dead) return; const s = await lobbyState(); if (dead) return; if (s || state) { if (s) take(s); } else drawOwn(); setTimeout(poll, state && !['on', 'off'].includes(state.state) || state?.net.state === 'load' || state?.net.state === 'wait' ? 500 : 2500); }; lobbyState().then((s) => { if (dead) return; state = s; drawOwn(); seek.hidden = !s; if (s) { seek.click(); setTimeout(poll, 600); } }); (name.value ? where : name).focus();
  function stop() { dead = true; } return stop;
}
/** Рядок про правила сервера. */
export const rulesOf = (s) => `Спільна гра «${s.name}», зараз у Зоні: ${s.players}. ${PVP[s.pvp] ?? ''}`;
