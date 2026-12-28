/*
 * Вікно гри: власна програма (Electron) замість браузера. Запускає її openGame() з tools/play.mjs, адресу дає першим аргументом.
 * Сторінку роздає той самий локальний сервер, тут лише вікно: повний екран без Esc, F11, вихід, ярлик, одноразове перенесення збережень із браузера.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, Menu, app, ipcMain, nativeImage, session, shell } from 'electron';
import { openWindow } from '../play.mjs';
import { ico } from './ico.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), url = process.argv.find((a) => /^http:\/\/localhost:\d+\/$/.test(a)); if (!url) { console.log('Запускай гру через play.bat'); app.exit(1); }
const { origin, port } = new URL(url);
app.setName('Шутан'); app.setPath('userData', process.env.SHUTAN_APP_DATA ?? join(app.getPath('appData'), 'Shutan', port === '5173' ? 'solo' : `online-${port}`)); // гра наодинці й сервер можуть бути відкриті разом
app.setAppUserModelId('ua.shutan.game');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('disable-background-timer-throttling');
const file = (n) => join(app.getPath('userData'), n), read = (n, or) => { try { return { ...or, ...JSON.parse(readFileSync(file(n), 'utf8')) }; } catch { return or; } }, write = (n, v) => { try { writeFileSync(file(n), JSON.stringify(v)); } catch { /* не критично */ } };

/** Просить колишній браузер віддати збереження цієї адреси. null: не відповів. */
function fromBrowser() {
  return new Promise((ok) => {
    const key = randomBytes(24).toString('hex'); let size = 0; const parts = [], done = (v) => { clearTimeout(late); http.close(); http.closeAllConnections(); ok(v); }, late = setTimeout(() => done(null), 25000);
    const http = createServer((q, r) => { if (q.method !== 'POST' || q.url !== `/${key}` || q.headers.origin !== origin) { r.writeHead(403); r.end(); return; } q.on('data', (d) => { if ((size += d.length) > 60e6) q.destroy(); else parts.push(d); }); q.on('end', () => { r.writeHead(204, { connection: 'close' }); r.end(() => { try { done(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { done(null); } }); }); });
    http.on('error', () => done(null)); http.listen(0, '127.0.0.1', () => { if (!openWindow(`${origin}/move.html?to=${http.address().port}&key=${key}`)) done(null); });
  });
}
/** Раз для кожної адреси. Те, що вже є у програмі, не зачіпає. */
async function bring(win) {
  const M = read('moved.json', {}), was = M[port] ?? 0; if (was === true || was >= 3) return; await win.loadURL(`${origin}/move.html`); await win.webContents.executeJavaScript('document.getElementById("t").textContent = "Переношу збереження з браузера..."'); win.show();
  const got = await fromBrowser(); if (got && typeof got === 'object') await win.webContents.executeJavaScript(`for (const [k, v] of Object.entries(${JSON.stringify(got)})) if (k.startsWith('shutan-') && typeof v === 'string' && localStorage.getItem(k) === null) localStorage.setItem(k, v)`); write('moved.json', { ...M, [port]: got ? true : was + 1 }); if (!win.isDestroyed()) win.focus();
}

/** Сторінка Ютубу в магнітолі (src/client/tube.js): єдиний webview, який пускаємо. Своя тека даних, жодних дозволів, ходить лише сайтом Ютубу й сторінками його згоди та входу. */
const YT = 'persist:tube', ours = (to) => { try { const u = new URL(to); return u.protocol === 'https:' && (/(^|\.)youtube\.com$/.test(u.hostname) || /^(accounts|consent)\.google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(u.hostname)); } catch { return false; } };
/** Чи адреса веде на сторінку входу (а не тихо поновлює вхід). */
const signing = (to) => { try { const u = new URL(to); return u.hostname === 'accounts.google.com' && u.searchParams.get('passive') !== 'true'; } catch { return false; } };
/** Вхід у власний акаунт: окреме звичайне вікно з тією самою текою даних, що й сторінка Ютубу. У заголовку видно справжню адресу. Гра не бачить ні пароля, ні сторінки: дізнається лише, що вхід закінчено. */
let door = null;
function signIn(parent, to) {
  if (door) { door.w.focus(); return door.p; } const w = new BrowserWindow({ parent, width: 520, height: 720, autoHideMenuBar: true, backgroundColor: '#ffffff', title: 'Вхід', webPreferences: { partition: YT, nodeIntegration: false, contextIsolation: true, sandbox: true } }), c = w.webContents, may = (u) => ours(u) || /^https:\/\/([a-z0-9-]+\.)*google\.com\//.test(u);
  const p = new Promise((done) => {
    let ok = false; const stay = (e, u) => { if (!may(u)) e.preventDefault(); }, seen = (e, u) => { w.setTitle(`Вхід: ${new URL(u).hostname}`); if (/^https:\/\/(www|music)\.youtube\.com\/(?!signin)/.test(u)) { ok = true; w.close(); } };
    w.on('page-title-updated', (e) => e.preventDefault()); c.on('will-navigate', stay); c.on('will-redirect', (e, u, same, main) => { if (main) stay(e, u); }); c.on('did-navigate', seen); c.setWindowOpenHandler(({ url: u }) => { if (may(u)) c.loadURL(u).catch(() => {}); return { action: 'deny' }; }); w.on('closed', () => { door = null; done(ok); });
    c.loadURL(to && signing(to) ? to : 'https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2Fsignin%3Faction_handle_signin%3Dtrue%26next%3D%252F').catch(() => {});
  }); door = { w, p }; return p;
}
function tube(c) {
  const S = session.fromPartition(YT); S.setUserAgent(S.getUserAgent().replace(/ (?!Chrome|Safari|AppleWebKit)[^\s()/]+\/[\d.]+/g, '')); /* інакше Ютуб Мюзік каже, що браузер застарий */ S.setPermissionRequestHandler((w, what, ok) => ok(false)); S.setPermissionCheckHandler(() => false); S.on('will-download', (e) => e.preventDefault());
  c.on('will-attach-webview', (e, prefs, params) => { if (params.partition !== YT || !ours(params.src)) return e.preventDefault(); delete prefs.preload; Object.assign(prefs, { nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false, autoplayPolicy: 'no-user-gesture-required' }); });
  c.on('did-attach-webview', (e, g) => {
    const stay = (q, to) => { if (!ours(to)) q.preventDefault(); }, enter = (to) => signIn(BrowserWindow.fromWebContents(c), to).then((ok) => { if (ok && !g.isDestroyed()) g.reload(); }); g.on('will-navigate', (q, to) => { if (signing(to)) { q.preventDefault(); enter(to); } else stay(q, to); }); g.on('will-redirect', (q, to, same, main) => { if (main) stay(q, to); }); g.setWindowOpenHandler(({ url: to }) => { if (signing(to)) enter(to); else if (ours(to)) g.loadURL(to).catch(() => {}); return { action: 'deny' }; });
    g.on('before-input-event', (q, k) => { if (k.type !== 'keyDown' || !['Escape', 'AltLeft', 'F11'].includes(k.code)) return; q.preventDefault(); c.focus(); if (!k.isAutoRepeat) c.send('tubekey', k.code); }); // Esc і Alt закривають меню авто й тоді, коли клацнули в сторінку
  });
}
let win = null;
if (!app.requestSingleInstanceLock({ port })) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start); // чекати тут через await не можна: Electron не стане готовим, доки цей файл не виконано до кінця
}
async function start() {
  Menu.setApplicationMenu(null); const W = read('window.json', { full: true, width: 1600, height: 900 }), icon = nativeImage.createFromPath(join(here, 'icon.png'));
  // Мікрофон для голосу, захоплення миші й повний екран; усе лише для самої гри
  const may = (from, what) => { try { return new URL(from).origin === origin && ['media', 'pointerLock', 'fullscreen', 'keyboardLock', 'clipboard-sanitized-write'].includes(what); } catch { return false; } }; session.defaultSession.setPermissionRequestHandler((w, what, ok, d) => ok(may(d.requestingUrl, what) && !d.mediaTypes?.includes('video'))); session.defaultSession.setPermissionCheckHandler((w, what, from) => may(from, what));
  win = new BrowserWindow({ width: W.width, height: W.height, minWidth: 800, minHeight: 500, show: false, title: 'Шутан', icon, backgroundColor: '#12130f', autoHideMenuBar: true, webPreferences: { preload: join(here, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false, webviewTag: true } });
  const c = win.webContents, turn = () => { W.full = !win.isFullScreen(); win.setFullScreen(W.full); write('window.json', W); return W.full; };
  c.setWindowOpenHandler(() => ({ action: 'deny' })); c.on('will-navigate', (e, to) => { if (new URL(to).origin !== origin) e.preventDefault(); }); win.on('page-title-updated', (e) => e.preventDefault());
  tube(c);
  if (process.env.DEBUG) { const tell = (t) => process.send?.(`[page] ${t}`); c.on('console-message', (e) => tell(`${e.level} ${String(e.message).slice(0, 300)}`)); c.on('did-fail-load', (e, code, why, at) => tell(`${why} ${at}`)); c.on('did-finish-load', () => tell(`є ${c.getURL()}`)); c.on('render-process-gone', (e, d) => tell(`${d.reason} ${d.exitCode}`)); } // журнал сторінки для перевірки
  c.on('before-input-event', (e, k) => { if (k.type !== 'keyDown') return; if (k.code === 'F11') { e.preventDefault(); if (!k.isAutoRepeat) turn(); } else if (k.code === 'F12' && k.control && k.shift) c.toggleDevTools(); }); // меню немає, тож немає й комбінацій браузера: Ctrl+W чи Ctrl+R нічого не закриють
  c.on('render-process-gone', () => { if (!win.isDestroyed()) win.loadURL(url); }); win.on('resize', () => { if (!win.isFullScreen() && !win.isMaximized()) [W.width, W.height] = win.getSize(); }); win.on('close', () => write('window.json', W));
  const mine = (e) => e.senderFrame && new URL(e.senderFrame.url).origin === origin; ipcMain.on('quit', (e) => { if (mine(e)) win.close(); }); ipcMain.handle('signin', (e) => (mine(e) ? signIn(win) : false)); ipcMain.handle('full', (e) => (mine(e) ? turn() : null)); ipcMain.handle('isFull', () => win.isFullScreen());
  const lnk = join(app.getPath('desktop'), port === '5173' ? 'Шутан.lnk' : 'Шутан з друзями.lnk'), link = () => { if (process.platform !== 'win32') return false; writeFileSync(file('game.ico'), ico(icon.resize({ width: 256, height: 256 }).toPNG())); const solo = port === '5173'; return shell.writeShortcutLink(lnk, 'create', { ...(solo ? { target: process.execPath, args: `"${join(root, 'tools/app/splash.mjs')}"` } : { target: process.env.ComSpec ?? 'C:\\Windows\\System32\\cmd.exe', args: `/c start "" /min "${join(root, 'host.bat')}"` }), cwd: root, icon: file('game.ico'), iconIndex: 0, description: 'Шутан' }); }; ipcMain.handle('shortcut', (e) => (mine(e) ? link() : false));
  if (process.env.SHUTAN_INSTALL) { try { link(); } catch { /* ярлик можна зробити і з меню */ } if (!existsSync(file('moved.json'))) write('moved.json', { [port]: true }); } // щойно встановлено через Shutan.bat: збережень у браузері ще немає
  else if (port === '5173' && process.platform === 'win32' && existsSync(lnk)) { try { const l = shell.readShortcutLink(lnk); if (l.target.toLowerCase() !== process.execPath.toLowerCase() && `${l.args} ${l.cwd}`.toLowerCase().includes(root.toLowerCase())) link(); } catch { /* не критично */ } } // колишній ярлик відкривав консоль
  await bring(win).catch((e) => console.log(`Збереження з браузера не перенеслися: ${e.message}`)); if (!win.isDestroyed()) { await win.loadURL(url); win.show(); process.send?.('shown'); // віконце «Завантаження» більше не потрібне
    if (W.full) win.setFullScreen(true); }
}
