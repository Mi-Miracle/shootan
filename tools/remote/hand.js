/*
 * Розширення для браузера гравця: клацає у вкладці Ютубу там, де гравець клацнув на екрані авто. Кліки мають бути справжніми (Ютуб не зважає на складені скриптом), тому йдуть через chrome.debugger.
 * Межі: слухаємо лише сторінку гри cast.html, чіпаємо лише вкладку youtube.com, яку гравець сам показує; під'єднуємось із першим кліком, від'єднуємось разом із показом. Ні куків, ні паролів, ні тексту сторінки не читаємо.
 * Котру вкладку показують, каже мітка (capture handle): ставимо її на вкладки Ютубу, а прочитати може лише сторінка гри, якій цю вкладку віддали.
 */
const YT = /^https:\/\/(www|music)\.youtube\.com\//, GAME = /^http:\/\/localhost(:\d+)?\/cast\.html/, HOME = 'https://www.youtube.com/', MUSIC = 'https://music.youtube.com/', held = new Set(), games = new Map();
const D = (tabId, method, params = {}) => chrome.debugger.sendCommand({ tabId }, method, params), run = (tabId, func, args = [], world = 'MAIN') => chrome.scripting.executeScript({ target: { tabId }, world, func, args }).then((q) => q[0]?.result);
const mark = (tab, origins) => { if (origins.length && YT.test(tab.url ?? '')) run(tab.id, (handle, permittedOrigins) => { try { navigator.mediaDevices.setCaptureHandleConfig({ handle, permittedOrigins }); } catch { /* сторінка ще не готова */ } }, [`shutan-${tab.id}`, origins]).catch(() => {}); };
const origins = () => [...new Set(games.values())];
async function grab(id) { if (held.has(id)) return; try { await chrome.debugger.attach({ tabId: id }, '1.3'); } catch (e) { if (!/already attached/i.test(e.message)) throw e; } held.add(id); }
const free = () => { for (const id of held) chrome.debugger.detach({ tabId: id }).catch(() => {}); held.clear(); };
/** x, y: частки ширини й висоти вкладки. */
async function mouse(id, { k, x, y, n = 1, dy = 0 }) {
  await grab(id); const [w, h] = await run(id, () => [innerWidth, innerHeight], [], 'ISOLATED'), z = await chrome.tabs.getZoom(id), at = { x: Math.min(1, Math.max(0, x)) * w * z, y: Math.min(1, Math.max(0, y)) * h * z };
  if (k === 'wheel') return D(id, 'Input.dispatchMouseEvent', { type: 'mouseWheel', ...at, deltaX: 0, deltaY: Math.max(-600, Math.min(600, dy)) }); const hold = k === 'down' || k === 'drag';
  return D(id, 'Input.dispatchMouseEvent', { type: k === 'down' ? 'mousePressed' : k === 'up' ? 'mouseReleased' : 'mouseMoved', ...at, button: k === 'move' ? 'none' : 'left', buttons: hold ? 1 : 0, clickCount: k === 'down' || k === 'up' ? Math.min(3, n) : 0 });
}
const press = (sel) => { document.querySelector(sel)?.click(); };
async function go(tab, { what, text }) {
  const id = tab.id, music = tab.url.startsWith(MUSIC), to = (url) => chrome.tabs.update(id, { url });
  if (what === 'home') return to(HOME); if (what === 'music') return to(MUSIC); if (what === 'page' || (what === 'prev' && !music)) return chrome.tabs.goBack(id); if (what === 'prev') return run(id, press, ['ytmusic-player-bar .previous-button']);
  if (what === 'next') return run(id, press, ['ytmusic-player-bar .next-button, .ytp-next-button']); if (what === 'play') return run(id, () => { const v = [...document.querySelectorAll('video')].find((o) => o.currentTime > 0) ?? document.querySelector('video'); if (v) v.paused ? v.play() : v.pause(); });
  if (what === 'find') { const q = String(text ?? '').trim().slice(0, 300); if (YT.test(q)) return to(q); if (q) return to(music ? `${MUSIC}search?q=${encodeURIComponent(q)}` : `${HOME}results?search_query=${encodeURIComponent(q)}`); }
}
chrome.runtime.onConnect.addListener((port) => {
  const url = port.sender?.url ?? ''; if (!GAME.test(url)) return port.disconnect(); games.set(port, new URL(url).origin); chrome.tabs.query({}).then((all) => { for (const t of all) mark(t, origins()); port.postMessage({ here: true }); });
  let line = Promise.resolve(), queued = 0; // кліки строго по черзі; зайві рухи миші викидаємо
  port.onMessage.addListener((m) => {
    if (m.k === 'bye') return free(); if (m.k === 'here') return port.postMessage({ here: true }); if (m.k === 'move' && queued > 1) return; const id = +/^shutan-(\d+)$/.exec(m.tab ?? '')?.[1]; if (!id) return; queued++;
    line = line.then(async () => { const tab = await chrome.tabs.get(id); if (!YT.test(tab.url ?? '')) return; if (m.k === 'go') await go(tab, m); else if (['move', 'drag', 'down', 'up', 'wheel'].includes(m.k)) await mouse(id, m); }).catch((e) => port.postMessage({ bad: String(e.message).slice(0, 120) })).finally(() => { queued--; });
  });
  port.onDisconnect.addListener(() => { games.delete(port); if (!games.size) free(); });
});
chrome.debugger.onDetach.addListener(({ tabId }) => held.delete(tabId)); chrome.tabs.onUpdated.addListener((id, d, tab) => { if (d.status) mark(tab, origins()); });
// Щойно встановлено, а сторінка гри вже відкрита: перевантажувати її не треба, показ не урветься
chrome.runtime.onInstalled.addListener(async () => { for (const t of await chrome.tabs.query({ url: 'http://localhost/cast.html' })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['ear.js'] }).catch(() => {}); });
