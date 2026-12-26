import { TABS, change, reset, show } from './settings.js';

/** Екран налаштувань у меню. act: { opts, dpr, apply, bind(вузол): клавіші, online, back }. */
export function settingsUI(root, act, tab = 'gfx') {
  const o = act.opts, field = (s) => {
    if (s.h) return s.online && !act.online ? '' : `<h3>${s.h}</h3>`; if (s.online && !act.online) return '';
    const id = `set-${s.k}`, v = o[s.k], tip = s.tip ? `<small>${s.tip}</small>` : '', name = `<label for="${id}">${s.name}${tip}</label>`;
    if (s.type === 'flag') return `<div class="option">${name}<input id="${id}" data-k="${s.k}" type="checkbox" role="switch"${v ? ' checked' : ''}></div>`;
    if (s.type === 'pick') return `<div class="option">${name}<select id="${id}" data-k="${s.k}">${s.opts.map(([q, n]) => `<option value="${q}"${q === v ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`;
    return `<div class="option">${name}<span class="slide"><input id="${id}" data-k="${s.k}" type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}"><output for="${id}">${show(s, v)}</output></span></div>`;
  };
  const list = TABS.find(([id]) => id === tab)[2];
  root.innerHTML = `<div class="setbar" role="tablist">${TABS.map(([id, n]) => `<button role="tab" data-tab="${id}" aria-selected="${id === tab}">${n}</button>`).join('')}</div><div class="sets" role="tabpanel">${list.map(field).join('')}${tab === 'ctl' ? '<div class="keysbox"></div>' : ''}</div><div class="setend"><button data-do="back">Готово</button><button data-do="reset" class="alt">Повернути звичне в цьому розділі</button></div>`;
  if (tab === 'ctl') act.bind(root.querySelector('.keysbox'));
  const box = root.querySelector('.sets'), fresh = () => { for (const s of list) { const e = s.k && root.querySelector(`#set-${s.k}`); if (!e) continue; if (s.type === 'flag') e.checked = o[s.k]; else e.value = o[s.k]; if (s.type === 'range') e.nextElementSibling.textContent = show(s, o[s.k]); } };
  box.oninput = (e) => { const s = list.find((q) => q.k && q.k === e.target.dataset.k); if (!s) return; const v = s.type === 'flag' ? e.target.checked : s.type === 'range' ? +e.target.value : s.opts.find(([q]) => String(q) === e.target.value)[0]; change(o, s.k, v, act.dpr()); fresh(); act.apply(s.k); };
  root.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) settingsUI(root, act, b.dataset.tab); else if (b.dataset.do === 'back') act.back(); else if (b.dataset.do === 'reset') { reset(o, tab, act.dpr()); fresh(); act.apply('reset'); } };
}
