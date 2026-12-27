/*
 * Віконце «Завантаження» і запуск гри без консолі: на нього дивиться ярлик, його ж відкриває play.bat. Саму роботу робить tools/start.mjs прихованим процесом Node.
 * Зв'язок лише через файл game.log: віконце закривається раніше за гру, тож труб між ними бути не може.
 */
import { spawn } from 'node:child_process';
import { closeSync, existsSync, openSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, Menu, app, nativeImage } from 'electron';

const here = dirname(fileURLToPath(import.meta.url)), root = realpathSync.native(join(here, '../..')), log = join(root, 'game.log');
// Повний шлях: за скороченим (C:\Users\RUNNER~1) Vite не віддає своїх файлів, і сторінка лишилася б без зв'язку з сервером
app.setName('Шутан'); app.setPath('userData', join(process.env.SHUTAN_APP_DATA ?? join(app.getPath('appData'), 'Shutan'), 'start')); app.setAppUserModelId('ua.shutan.game');
const PAGE = `<!doctype html><meta charset="utf-8"><title>Шутан</title><style>html{height:100%;background:#12130f;color:#e8e3d3;font:15px system-ui,sans-serif;-webkit-app-region:drag;user-select:none}body{margin:0;height:100%;display:flex;flex-direction:column;justify-content:center;padding:0 34px;box-sizing:border-box}h1{margin:0 0 10px;font-size:34px}p{margin:0;min-height:3em;line-height:1.4;color:#b9b39f}i{display:block;height:3px;margin-top:14px;background:linear-gradient(90deg,#c98a3a 30%,#2b2c25 30%);background-size:200% 100%;animation:m 1.6s linear infinite}.bad i{animation:none;background:#a33}button{display:none;-webkit-app-region:no-drag;margin-top:14px;align-self:flex-start;font:inherit;padding:7px 16px;border:0;background:#e8e3d3;color:#12130f}.bad button{display:block}@keyframes m{from{background-position:130% 0}to{background-position:-70% 0}}</style><h1>Шутан</h1><p id="t" role="status">Запускаю...</p><i></i><button onclick="window.close()">Закрити</button>`;
/** Останній рядок для людини: у журналі є ще й чужі, англійські. */
const last = (text) => text.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[А-ЯІЇЄҐ«]/.test(l)).at(-1) ?? '';

app.on('window-all-closed', () => app.quit()); if (!app.requestSingleInstanceLock()) app.quit(); else app.whenReady().then(() => {
  Menu.setApplicationMenu(null); const win = new BrowserWindow({ width: 440, height: 240, frame: false, resizable: false, maximizable: false, show: false, title: 'Шутан', icon: nativeImage.createFromPath(join(here, 'icon.png')), backgroundColor: '#12130f', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  let shown = '', over = false; const js = (c) => { if (!win.isDestroyed()) win.webContents.executeJavaScript(c).catch(() => {}); }, put = (t) => { if (t && t !== shown) { shown = t; js(`document.getElementById('t').textContent = ${JSON.stringify(t)}`); } };
  const read = () => { try { return readFileSync(log, 'utf8'); } catch { return ''; } }, bad = (t) => { over = true; put(t); js('document.body.classList.add("bad")'); };
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`).then(() => { win.show(); go(); });
  function go() {
    const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env, own = join(root, 'runtime/node.exe'); let fd; try { fd = openSync(log, 'w'); } catch { bad('Не можу писати в теку гри. Перенеси її в інше місце.'); return; }
    const p = spawn(existsSync(own) ? own : 'node', [join(root, 'tools/start.mjs')], { cwd: root, env, stdio: ['ignore', fd, fd], detached: true, windowsHide: true }); p.unref(); closeSync(fd); // detached: у Windows звичайний дочірній процес гине разом із віконцем. Консолі в нього немає, тому всі програми, які він запускає сам, мають windowsHide
    p.on('error', () => bad('Не знайдено Node.js. Запусти Shutan.bat, він усе поставить.')); p.on('exit', (code) => { if (over) return; if (code) bad(last(read()) || 'Гра не запустилася. Подробиці у файлі game.log.'); else app.quit(); });
    setInterval(() => { if (over) return; const t = read(); if (/^\[(open|free)\]/m.test(t)) { over = true; setTimeout(() => app.quit(), 300); return; } put(last(t)); }, 150);
  }
});
