/*
 * Ютуб у магнітолі. У власній програмі гри (window.desktop.tube) це справжня сторінка Ютубу: TubePage, тег webview, правила для нього в tools/app/main.mjs. У браузері сайт показати себе всередині гри не дає, там лише програвач за посиланням: Tube.
 * Програвач це звичайна вбудована сторінка в рамці (iframe): чужий код живе лише в ній і до гри не дістається, а розмовляємо з нею повідомленнями.
 * Що грає й відколи, лежить у v.radio (vid, t0), тож у всіх, хто сидить в авто, той самий ролик. Водій вийшов, а ролик грає далі, лише тихіше з відстанню (clip у main.js), доки магнітолу не вимкнуть. Де є монітор (TRIMS.era 'new'), рамка лягає просто на нього, інакше її видно тільки в меню авто.
 * Сторінка завжди намальована в тому самому розмірі PAGE, у меню її лише зменшує scale: нічого не розгортається й не перескладається. Ютуб Мюзік це та сама сторінка з іншою адресою (MUSIC), TUBE.music каже, котра відкрита. Щоразу гра починає зі звичайного Ютубу: у Мюзіку замість кліпів здебільшого самі обкладинки.
 * Перелік роликів у кожного гравця свій, лежить у браузері.
 */
import { Cast } from './cast.js';

const KEY = 'shutan-tube', FROM = 'https://www.youtube-nocookie.com', MOST = 60, W = 640, H = 360, QUIET = 14000;
/** Номер ролика з посилання будь-якого виду або null. */
export function tubeId(text) {
  const s = String(text ?? '').trim(); if (/^[\w-]{11}$/.test(s)) return s; let u; try { u = new URL(/^https?:/i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), id = host === 'youtu.be' ? u.pathname.split('/')[1] : host === 'youtube.com' || host === 'youtube-nocookie.com' ? u.searchParams.get('v') ?? /^\/(?:shorts|live|embed|v)\/([^/]+)/.exec(u.pathname)?.[1] : null; return /^[\w-]{11}$/.test(id ?? '') ? id : null;
}
const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
/** Перелік роликів гравця: [{ id, name }]. */
export const TUBE = { list: (() => { try { const l = JSON.parse(store()?.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter((q) => tubeId(q?.id) === q?.id && q.id).map((q) => ({ id: q.id, name: String(q.name ?? '').slice(0, 120) })).slice(0, MOST) : []; } catch { return []; } })(), state: 'off', name: '', at: 0, len: 0, music: false, tip: '', cast: false, hand: false };
const save = () => { try { store()?.setItem(KEY, JSON.stringify(TUBE.list)); } catch { /* сховище зайняте: перелік лишиться до кінця гри */ } };
export function keepTube(id, name = '') { const q = TUBE.list.find((o) => o.id === id); if (q) { if (!name || q.name === name) return; q.name = name.slice(0, 120); } else { TUBE.list.push({ id, name: name.slice(0, 120) }); if (TUBE.list.length > MOST) TUBE.list.shift(); } save(); }
export function dropTube(id) { TUBE.list = TUBE.list.filter((q) => q.id !== id); save(); }
/** Наступний після цього в переліку; один ролик грає по колу. */
export function nextTube(id, d = 1) { const l = TUBE.list, i = l.findIndex((q) => q.id === id); return l.length ? l[(Math.max(i, d > 0 ? -1 : 0) + d + l.length) % l.length].id : id; }

/** Посилання на ролик або перелік: { id, list, music } чи null. Адресу сторінки складаємо самі, з чужого рядка беремо лише номери. */
export function tubeLink(text) {
  const s = String(text ?? '').trim(); let u; try { u = new URL(/^https?:/i.test(s) ? s : `https://${s}`); } catch { return null; } const h = u.hostname.toLowerCase(); if (!/^((www|m|music)\.)?youtube\.com$|^youtu\.be$/.test(h)) return null;
  const id = tubeId(s), l = u.searchParams.get('list'), list = /^[\w-]{2,64}$/.test(l ?? '') ? l : null; return id || list ? { id, list, music: h === 'music.youtube.com' } : null;
}

/** Чотири кути рамки w×h на чотирьох точках екрана (зліва згори за годинниковою) як matrix3d. */
export function warp(w, h, [a, b, c, d]) {
  const x1 = b[0] - c[0], y1 = b[1] - c[1], x2 = d[0] - c[0], y2 = d[1] - c[1], sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1], D = x1 * y2 - x2 * y1, g = (sx * y2 - x2 * sy) / D, k = (x1 * sy - sx * y1) / D;
  return [(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h, 0, 0, 1, 0, a[0], a[1], 0, 1];
}
export class Tube {
  /** root: куди класти рамку, act: дія гравця (перемкнути на наступний). */
  constructor(root, act) {
    this.box = Object.assign(document.createElement('div'), { className: 'tubebox', hidden: true }); root.append(this.box); this.act = act; this.key = null; this.f = null;
    addEventListener('message', (e) => { if (!this.f || e.source !== this.f.contentWindow || e.origin !== FROM) return; let m; try { m = JSON.parse(e.data); } catch { return; } this.hear(m); });
    addEventListener('blur', () => setTimeout(() => { if (this.f && document.activeElement === this.f) this.back = 900; }, 0)); // клацнули в ролик: клавіші треба повернути грі
  }
  say(func, ...args) { this.f?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), FROM); }
  hear(m) {
    const i = m.info; this.heard = true; if (m.event === 'onError') { TUBE.state = 'bad'; return; } if (m.event !== 'infoDelivery' && m.event !== 'initialDelivery' || !i || typeof i !== 'object') return;
    if (Number.isFinite(i.currentTime)) TUBE.at = i.currentTime; if (Number.isFinite(i.duration)) TUBE.len = i.duration; if (typeof i.videoData?.title === 'string' && i.videoData.title) { TUBE.name = i.videoData.title; if (this.mine) keepTube(this.vid, TUBE.name); }
    if (Number.isFinite(i.playerState)) { if (i.playerState === 0 && !this.over) { this.over = true; const n = nextTube(this.vid); if (this.mine && n !== this.vid) this.act({ type: 'cabin', do: 'radio', what: 'tube', id: n, uid: this.uid }); else { this.over = false; this.say('seekTo', 0, true); this.say('playVideo'); } } TUBE.state = i.playerState === 1 ? 'on' : i.playerState === 2 ? 'still' : TUBE.state === 'on' ? 'on' : 'wait'; }
  }
  open(vid, from) {
    this.close(); this.vid = vid; this.over = this.heard = false; this.since = performance.now(); this.vol = -1; Object.assign(TUBE, { state: 'wait', name: TUBE.list.find((q) => q.id === vid)?.name ?? '', at: from, len: 0 });
    const f = (this.f = document.createElement('iframe')), q = new URLSearchParams({ autoplay: 1, controls: 0, disablekb: 1, enablejsapi: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0, start: Math.floor(from), origin: location.origin });
    Object.assign(f, { src: `${FROM}/embed/${vid}?${q}`, allow: 'autoplay; encrypted-media', referrerPolicy: 'strict-origin-when-cross-origin', width: W, height: H, title: 'Ролик у магнітолі' }); f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation'); f.onload = () => { f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), FROM); this.say('playVideo'); }; this.box.replaceChildren(f);
  }
  close() { if (!this.f) return; this.f.remove(); this.f = null; this.key = null; this.box.hidden = true; TUBE.state = 'off'; }
  /** r: стан магнітоли (грає ютуб) або null. mine: чи цей гравець крутить магнітолу; spot: де показати ({ quad } кути монітора, { rect } місце в меню або null). */
  update(r, ticks, { mine = true, volume = 1, spot = null, uid = 0 } = {}, dt = 0) {
    if (!r?.vid) return this.close(); this.mine = mine; this.uid = uid; const key = `${r.vid},${r.t0}`; if (key !== this.key) { this.open(r.vid, Math.max(0, ticks - (r.t0 ?? 0)) < 3 ? 0 : ticks - r.t0); this.key = key; }
    if (!this.heard && performance.now() - this.since > QUIET) TUBE.state = 'mute'; else if (!this.heard && (this.knock = (this.knock ?? 0) - dt) < 0) { this.knock = 0.5; this.f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), FROM); }
    const v = Math.round(Math.max(0, Math.min(1, volume)) * 100); if (v !== this.vol && this.heard) { this.vol = v; this.say('unMute'); this.say('setVolume', v); } if (this.back > 0 && (this.back -= dt * 1000) <= 0) { this.f.blur(); window.focus(); }
    const B = this.box, S = B.style; B.hidden = false; if (!spot) { S.visibility = 'hidden'; return; } S.visibility = 'visible'; B.classList.toggle('panel', !!spot.rect); B.classList.toggle('under', !spot.rect);
    if (spot.rect) { const { left, top, width } = spot.rect; S.transform = `translate(${left}px, ${top}px) scale(${width / W})`; } else S.transform = `matrix3d(${warp(W, H, spot.quad).map((n) => +n.toFixed(9)).join()})`;
  }
}
/**
 * Звук сторінки йде з машини. Скрипт ставимо раз на документ: усі ролики й записи сторінки (їх там кілька: головний, перегляд під курсором, реклама) пропускаємо через один ланцюг: глухість кузова, гучність, бік.
 * Повзунок гучності самої сторінки лишається її власним, наша гучність окремо, тож сторінка не може вернути звук на повну. Чужий файл без дозволу крізь ланцюг пустити не можна (вийде тиша): йому міняємо саму гучність.
 */
export const WIRE_IN = `(() => { if (window.__shutan) return; const M = HTMLMediaElement.prototype, S = window.__shutan = { set: new Set(), done: new WeakSet(), base: new WeakMap(), q: { k: 0, cut: 20000, pan: 0 } }, play = M.play, vol = Object.getOwnPropertyDescriptor(M, 'volume');
  const own = (el) => { const u = el.currentSrc || el.src || ''; return u.startsWith('blob:') || u.startsWith(location.origin + '/') || u.startsWith('data:'); };
  const route = (el) => { if (S.done.has(el) || !own(el)) return; if (!S.ctx) { const c = S.ctx = new AudioContext(); S.f = c.createBiquadFilter(); S.g = c.createGain(); S.p = c.createStereoPanner(); S.f.type = 'lowpass'; S.f.frequency.value = 20000; S.g.gain.value = 0; S.f.connect(S.g).connect(S.p).connect(c.destination); } if (S.ctx.state !== 'running') { S.ctx.resume(); return; } try { S.ctx.createMediaElementSource(el).connect(S.f); S.done.add(el); vol.set.call(el, S.base.get(el) ?? vol.get.call(el)); } catch { S.done.add(el); S.lost = el; } };
  Object.defineProperty(M, 'volume', { configurable: true, enumerable: true, get() { return S.base.get(this) ?? vol.get.call(this); }, set(x) { S.base.set(this, Math.min(1, Math.max(0, +x || 0))); S.level(this); } });
  S.level = (el) => { const b = S.base.get(el) ?? (S.base.set(el, vol.get.call(el)), vol.get.call(el)); vol.set.call(el, S.done.has(el) && el !== S.lost ? b : b * S.q.k); };
  S.tune = (q) => { S.q = q; for (const el of document.querySelectorAll('video, audio')) S.set.add(el); for (const el of S.set) { if (!el.isConnected && el.paused) { S.set.delete(el); continue; } S.level(el); if (!el.paused) route(el); S.level(el); } if (S.ctx) { const t = S.ctx.currentTime; S.g.gain.setTargetAtTime(q.k, t, 0.07); S.f.frequency.setTargetAtTime(q.cut, t, 0.08); S.p.pan.setTargetAtTime(q.pan, t, 0.07); } };
  M.play = function () { S.set.add(this); S.level(this); return play.call(this); }; })();`;
/** Що робиться на сторінці: рядок виконує вона сама. q: { k, cut, pan } звук, full: ролик на весь екран монітора. */
const LOOK = (q, full) => `${WIRE_IN} (() => { window.__shutan.tune(${JSON.stringify(q)}); const all = [...document.querySelectorAll('video')], v = all.find((o) => !o.paused && o.currentTime > 0) ?? document.querySelector('video.html5-main-video, #movie_player video, video'), h = document.documentElement; const on = ${!!full} && !!v && (location.hostname === 'music.youtube.com' ? v.videoWidth > 16 && !v.paused : /[?&]v=|\\/shorts\\//.test(location.href)), box = on ? v.closest('#movie_player') : null; h.classList.toggle('shutan-full', !!box); if (box ? !box.parentElement.classList.contains('shutan-up') : document.querySelector('.shutan-up')) { for (const e of document.querySelectorAll('.shutan-up')) e.classList.remove('shutan-up'); for (let e = box?.parentElement; e && e !== h; e = e.parentElement) e.classList.add('shutan-up'); } return v ? { at: v.currentTime, len: Number.isFinite(v.duration) ? v.duration : 0, still: v.paused, name: document.title.replace(/^\\(\\d+\\) /, '').replace(/ [-|] YouTube( Music)?$/, '') } : null; })()`;
// Ролик на весь монітор. .shutan-up це все, у що вкладено програвач: transform чи contain на будь-якому з них замкнули б його у своєму кутку, і замість ролика видно було б порожнє
const FULL = 'html.shutan-full .shutan-up { transform: none !important; translate: none !important; filter: none !important; backdrop-filter: none !important; perspective: none !important; contain: none !important; container-type: normal !important; content-visibility: visible !important; will-change: auto !important; clip-path: none !important; opacity: 1 !important; visibility: visible !important; overflow: visible !important; z-index: 99999 !important; } html.shutan-full, html.shutan-full body { overflow: hidden !important; } html.shutan-full #movie_player { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 99999 !important; background: #000 !important; } html.shutan-full #movie_player video { width: 100vw !important; height: 100vh !important; left: 0 !important; top: 0 !important; object-fit: contain !important; } html.shutan-full #masthead-container, html.shutan-full ytd-popup-container { display: none !important; }';
const PAGE = [960, 540], HOME = 'https://www.youtube.com/', MUSIC = 'https://music.youtube.com/', home = () => (TUBE.music ? MUSIC : HOME), watch = (id, t = 0) => `${home()}watch?v=${id}${t > 3 ? `&t=${Math.floor(t)}s` : ''}`;
export class TubePage {
  /** act: дія гравця; key: клавіша, яку натиснули, коли курсор був у сторінці. */
  constructor(root, act, key, ctx = () => null) { this.cast = new Cast(ctx); this.box = Object.assign(document.createElement('div'), { className: 'tubebox', hidden: true }); root.append(this.box); this.act = act; this.f = null; this.w = this.h = 0; this.past = []; this.ahead = []; window.desktop.tube(key); window.desktop.want?.(() => { if (!this.cast.ask && !this.cast.on) this.own(); }); }
  site(music) { TUBE.music = music; }
  run(js) { if (this.ready) this.f.executeJavaScript(js).catch(() => {}); }
  /** Свій акаунт: Google пускає лише у звичайний браузер, тож Ютуб грає там, а вкладку він передає сюди (cast.js). Уже грає звідти: від'єднати. Ще ні: відкриваємо сторінку, хоч би скільки разів натиснули. */
  own() { if (this.cast.on) { this.cast.stop(); TUBE.tip = ''; return; } this.cast.ask = true; this.cast.listen(); window.desktop.browse?.(); }
  link(text) {
    const q = tubeLink(text); if (!q) return false; if (!this.ready) return false;
    this.site(q.music); this.f.loadURL(q.id ? `${watch(q.id)}${q.list ? `&list=${q.list}` : ''}` : `${home()}playlist?list=${q.list}`).catch(() => {}); return true;
  }
  /** Стрибок до ролика зі своєї історії: seen не запише його як новий. */
  jump(id) { this.hop = id; this.f.loadURL(watch(id)).catch(() => {}); }
  /** Попередній ролик. У Мюзіку спершу його власна кнопка: там своя черга. Історії немає: ролик спочатку. */
  prev() {
    const was = this.at, back = () => { const id = this.past.pop(); if (id) { this.ahead.push(this.at); this.jump(id); } return !!id; }; if (!TUBE.music) { if (!back()) this.run('(() => { const v = document.querySelector("video"); if (v) { v.currentTime = 0; v.play(); } })()'); return; }
    this.hop = '*'; const f = this.f; this.run('(() => { const v = document.querySelector("video"); if (v) v.currentTime = 0; document.querySelector("ytmusic-player-bar .previous-button")?.click(); })()'); setTimeout(() => { if (this.hop === '*') this.hop = null; if (this.f === f && this.ready && this.at === was) back(); }, 2500);
  }
  go(what, text = '') {
    if (what === 'own') return this.own(); if (this.cast.on && this.cast.hand) return this.cast.tell({ k: 'go', what, text: String(text).slice(0, 300) }); if (this.cast.on) { if (['prev', 'play', 'next'].includes(what)) window.desktop.media?.(what); return; } if (!this.ready) return; const f = this.f;
    if (what === 'find') { if (this.link(text)) return; const q = encodeURIComponent(String(text).trim().slice(0, 100)); if (q) f.loadURL(TUBE.music ? `${MUSIC}search?q=${q}` : `${HOME}results?search_query=${q}`).catch(() => {}); return; }
    if (what === 'page') { if (f.canGoBack()) f.goBack(); } else if (what === 'prev') this.prev(); else if (what === 'next') { const id = this.ahead.pop(); if (id) { if (this.at) this.past.push(this.at); this.jump(id); } else this.run('document.querySelector("ytmusic-player-bar .next-button, .ytp-next-button")?.click()'); }
    else if (what === 'home' || what === 'music') { const clip = what === 'home' && TUBE.music && TUBE.state === 'on' && this.at; this.site(what === 'music'); f.loadURL(clip ? watch(this.at, TUBE.at) : home()).catch(() => {}); } // із Мюзіку: той самий запис, але вже з відео
    else if (what === 'play') this.run('(() => { const v = document.querySelector("video"); if (v) v.paused ? v.play() : v.pause(); })()');
  }
  open(vid, from) {
    this.close(); const f = (this.f = document.createElement('webview')); this.ready = false; this.still = null; this.next = 0; Object.assign(TUBE, { state: 'wait', name: '', at: from, len: 0 }); f.setAttribute('partition', 'persist:tube'); f.setAttribute('src', vid ? watch(vid, from) : home()); this.at = this.want = vid;
    const seen = (e) => { if (e.isMainFrame === false) return; if (/^https:\/\/(music|www)\.youtube\.com\//.test(e.url)) this.site(e.url.startsWith(MUSIC)); const id = /[?&]v=|\/shorts\//.test(e.url) ? tubeId(e.url) : null; if (!id || id === this.at) return; if (this.hop === id || this.hop === '*') this.hop = null; else { if (this.at) this.past.push(this.at); if (this.past.length > 50) this.past.shift(); this.ahead = []; } this.at = id; if (this.mine) this.act({ type: 'cabin', do: 'radio', what: 'tube', id, uid: this.uid }); };
    f.addEventListener('dom-ready', () => { this.ready = true; f.insertCSS(FULL).catch(() => {}); }); f.addEventListener('did-navigate', seen); f.addEventListener('did-navigate-in-page', seen); f.addEventListener('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3) TUBE.state = 'mute'; }); f.addEventListener('did-start-loading', () => { if (TUBE.state === 'mute') TUBE.state = 'wait'; }); this.box.replaceChildren(f);
  }
  close() { if (!this.f) { this.box.hidden = true; TUBE.state = 'off'; return; } this.f.remove(); this.f = null; this.ready = false; this.box.hidden = true; this.uid = null; TUBE.state = 'off'; }
  /** Ті самі дані, що й у Tube.update; uid: авто, у якому сидимо. */
  update(r, ticks, { mine = true, volume = 1, air = null, spot = null, uid = 0 } = {}, dt = 0) {
    const C = this.cast; if (r && !C.seek && window.desktop.browse) C.listen(); TUBE.cast = C.on; TUBE.hand = C.on && C.hand; TUBE.tip = TUBE.hand ? 'Клацай просто по картинці: вона слухається, як у браузері. Подвійний клік розгортає ролик' : C.on ? 'Щоб клацати по картинці з гри, один раз додай розширення: на сторінці гри в браузері розгорни «Керувати Ютубом мишкою»' : C.ask ? 'У браузері відкрилася сторінка гри: натисни на ній «Показати в грі» і вибери вкладку з Ютубом. Доки не вибрано, Ютуб грає лише в браузері' : ''; C.sound(r && C.on ? Math.max(0, Math.min(1, volume)) : 0, air);
    if (r && C.on) { if (this.f) this.close(); if (C.pic.parentNode !== this.box) this.box.replaceChildren(C.pic); if (spot) C.draw((spot.rect ? spot.rect.width : Math.max(Math.hypot(spot.quad[1][0] - spot.quad[0][0], spot.quad[1][1] - spot.quad[0][1]), Math.hypot(spot.quad[2][0] - spot.quad[3][0], spot.quad[2][1] - spot.quad[3][1]))) * (globalThis.devicePixelRatio || 1)); this.box.classList.toggle('live', C.hand); this.box.hidden = false; Object.assign(TUBE, { state: 'on', name: 'Твій браузер', at: 0, len: 0 }); return this.lay(spot); }
    if (!r) { if (this.f && this.mine && this.at) this.left = { id: this.at, at: TUBE.at }; return this.close(); } this.mine = mine;
    if (!this.f || this.uid !== uid) { const back = r.vid && this.left?.id === r.vid ? this.left.at : 0; this.open(r.vid ?? null, mine ? back : Math.max(0, ticks - (r.t0 ?? 0))); this.uid = uid; } else if (r.vid && r.vid !== this.want) { this.want = r.vid; if (r.vid !== this.at && this.ready && (this.at = r.vid)) this.f.loadURL(watch(r.vid, Math.max(0, ticks - (r.t0 ?? 0)))).catch(() => {}); }
    const vol = Math.round(Math.max(0, Math.min(1, volume)) * 1000) / 1000, R = spot?.rect; this.box.hidden = false;
    if (this.ready && this.still !== (vol < 0.004)) { this.still = vol < 0.004; try { this.f.setAudioMuted(this.still); } catch { this.still = null; } } // далі, ніж чути: мовчить уся сторінка
    if (this.ready && (this.next -= dt) < 0) { this.next = air ? 0.12 : 0.4; const f = this.f; f.executeJavaScript(LOOK({ k: vol, cut: Math.round(air?.cut ?? 20000), pan: +(air?.pan ?? 0).toFixed(2) }, !R)).then((q) => { if (this.f !== f) return; if (!q) { if (TUBE.state !== 'mute') TUBE.state = 'page'; return; } Object.assign(TUBE, { state: q.still ? 'still' : 'on', at: +q.at || 0, len: +q.len || 0, name: String(q.name ?? '').slice(0, 120) }); }).catch(() => {}); }
    this.lay(spot);
  }
  /** Кладе сторінку чи вкладку на монітор або в меню. */
  lay(spot) {
    const B = this.box, S = B.style, R = spot?.rect, [w, h] = PAGE; if (w !== this.w || h !== this.h) { this.w = w; this.h = h; S.width = `${w}px`; S.height = `${h}px`; }
    B.classList.toggle('panel', !!R); B.classList.toggle('under', !!spot?.quad); if (!spot) { S.visibility = 'hidden'; return; } S.visibility = 'visible'; S.transform = R ? `translate(${Math.round(R.left)}px, ${Math.round(R.top)}px) scale(${R.width / w})` : `matrix3d(${warp(w, h, spot.quad).map((n) => +n.toFixed(9)).join()})`;
  }
}
/** Чия магнітола грає ролик у вухах: авто, де сидимо; те, що вже грало (не замовкає, хоч би як далеко відійшли); інакше найближче, яке чути. cars: [{ uid, d відстань, range, vid }], у яких увімкнено ютуб. */
export function whoseTube(cars, inside, kept) {
  if (cars.some((q) => q.uid === inside)) return inside; const near = cars.filter((q) => q.vid && q.d < q.range).sort((a, b) => a.d - b.d); if (kept === null) return near[0]?.uid ?? null; return near.some((q) => q.uid === kept) || !near.length ? kept : near[0].uid;
}
/** Кліп із теки music на моніторі авто або в меню: картинка того самого запису, який звучить. */
export class Film {
  constructor(root) { this.box = Object.assign(document.createElement('div'), { className: 'tubebox film', hidden: true }); root.append(this.box); }
  update(el, spot) {
    const B = this.box; if (!el || !spot) { B.hidden = true; return; } if (el.parentNode !== B) B.replaceChildren(el); B.hidden = false; const R = spot.rect;
    B.style.transform = R ? `translate(${Math.round(R.left)}px, ${Math.round(R.top)}px) scale(${R.width / W})` : `matrix3d(${warp(W, H, spot.quad).map((n) => +n.toFixed(9)).join()})`; B.classList.toggle('panel', !!R); B.classList.toggle('under', !R);
  }
}
export const hasPage = () => typeof globalThis.window?.desktop?.tube === 'function';
/** Напис про ролик для магнітоли. */
export const tubeWord = () => ({ off: '', wait: 'Завантажую ролик...', page: 'Вибери ролик на сторінці', still: hasPage() ? 'Пауза' : 'Зупинено: натисни на ролик у меню авто', bad: 'Цей ролик не дозволяють показувати поза сайтом, вибери інший', mute: 'Немає зв\'язку з Ютубом', on: '' })[TUBE.state] ?? '';
