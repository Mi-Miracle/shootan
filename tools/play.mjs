// Запускає гру власною програмою (tools/app, Electron). Якщо її не вдалося встановити, відкриває вікно браузера без вкладок.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 5173, URL = `http://localhost:${PORT}/`; // збереження прив'язані до цієї адреси й до браузера, тому обидва не міняємо
const root = realpathSync.native(join(dirname(fileURLToPath(import.meta.url)), '..')); // повний шлях: за скороченим (C:\Users\ІМ'Я~1) Vite вважає власні файли чужими й не віддає їх

/** Програма з рядка реєстру: "C:\...\chrome.exe" --single-argument %1 */
export const exeOf = (cmd) => /"([^"]+\.exe)"/i.exec(cmd)?.[1] ?? /(\S+\.exe)/i.exec(cmd)?.[1] ?? null;
/** Браузери, які вміють вікно без вкладок (--app). */
export const appable = (exe) => /[\\/](chrome|msedge|brave|vivaldi|chromium|thorium)\.exe$/i.test(exe ?? '');

const reg = (...a) => { try { return execFileSync('reg', ['query', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }); } catch { return ''; } };
/** Спершу браузер за замовчуванням: у ньому лежать наявні збереження. Далі Edge, він є в кожній Windows. */
function browser() {
  const id = /ProgId\s+REG_SZ\s+(\S+)/.exec(reg('HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice', '/v', 'ProgId'))?.[1];
  const own = id && exeOf(reg(`HKCR\\${id}\\shell\\open\\command`, '/ve')); if (appable(own) && existsSync(own)) return own;
  const { ProgramFiles: a = '', 'ProgramFiles(x86)': b = '', LOCALAPPDATA: c = '' } = process.env;
  return [b, a].map((d) => join(d, 'Microsoft/Edge/Application/msedge.exe')).concat([a, b, c].map((d) => join(d, 'Google/Chrome/Application/chrome.exe'))).find((f) => existsSync(f)) ?? null;
}
/** Відкриває вікно гри. false: такого браузера немає, хай відкриє звичайний. */
export function openWindow(url) {
  const exe = process.env.SHUTAN_BROWSER_EXE ?? (process.platform === 'win32' ? browser() : null); if (!exe) return false;
  try { spawn(exe, [`--app=${url}`, '--window-size=1600,900'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); return true; } catch { return false; }
}
/** Шлях до програми. Перший раз завантажує її (близько 100 МБ). null: не вдалося, гратимемо в браузері. */
function shell() {
  if (process.env.SHUTAN_BROWSER) return null; const need = createRequire(import.meta.url), find = () => { try { const p = need('electron'); return typeof p === 'string' && existsSync(p) ? p : null; } catch { return null; } };
  let dir; try { dir = dirname(need.resolve('electron/package.json')); } catch { return null; } const have = existsSync(join(dir, 'path.txt')) ? find() : null; if (have) return have;
  console.log('Завантажую програму гри. Це один раз, близько 100 МБ...'); try { execFileSync(process.execPath, [join(dir, 'install.js')], { stdio: 'inherit', timeout: 15 * 60000, windowsHide: true }); } catch { console.log('Не вдалося завантажити, цього разу гра відкриється в браузері.'); return null; } return find();
}
/** Відкриває гру своєю програмою, а як не вийде, то вікном браузера. end: коли програму закрито. false: відкрий сам. */
export function openGame(url, end = () => {}, shown = () => {}) {
  const exe = shell(); if (!exe) return openWindow(url) && 'browser'; const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env, t = Date.now();
  const back = () => { console.log('Програма не запустилася, відкриваю в браузері.'); if (!openWindow(url)) console.log(`Відкрий у браузері: ${url}`); };
  const p = spawn(exe, [...(process.env.SHUTAN_APP_ARGS?.split(' ') ?? []), join(root, 'tools/app/main.mjs'), url], { cwd: root, env, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }); p.on('message', (m) => { if (m === 'shown') shown(); else if (process.env.DEBUG) console.log(m); }); let over = false; p.on('error', () => { if (!over) { over = true; back(); } }); p.on('exit', (code) => { if (over) return; over = true; if (code && Date.now() - t < 8000) back(); else end(); }); return 'app';
}
const running = async () => { try { return (await (await fetch(URL, { signal: AbortSignal.timeout(1500) })).text()).includes('<title>Шутан</title>'); } catch { return false; } };

/** opened(): сторінка гри вже у вікні. */
export async function play(opened) {
  const { createServer } = await import('vite');
  if (await running()) { // гру вже запущено: другий сервер дав би іншу адресу і порожні збереження
    console.log('Гра вже запущена, відкриваю вікно.'); if (!openGame(URL)) console.log(`Відкрий у браузері: ${URL}`); opened?.(); return;
  }
  const server = await createServer({ root, server: { port: PORT, strictPort: true } });
  try { await server.listen(); } catch (e) { console.log(`Порт ${PORT} зайнятий іншою програмою. Закрий її і спробуй ще раз.`); if (process.env.DEBUG) console.log(e.message); await server.close(); process.exitCode = 1; return; }
  let told = false; const show = () => { if (!told) { told = true; opened?.(); } }, how = openGame(URL, async () => { await server.close(); process.exit(0); }, show); if (process.env.DEBUG) { server.ws.on('connection', () => console.log('[ws]')); server.httpServer.on('upgrade', (q) => console.log(`[upgrade] ${q.headers.host} ${q.headers.origin} ${q.headers['sec-websocket-protocol']}`)); } if (how) console.log(opened ? 'Відкриваю гру...' : 'Гру відкрито. Це вікно закриється саме, коли закриєш гру.'); else { server.openBrowser(); console.log(`Гра: ${URL}`); }
  // Вікно гри закрили: сервер більше не потрібен. Запас часу, щоб пережити перезавантаження сторінки
  let seen = false, idle = 0;
  setInterval(async () => { const on = server.ws.clients.size > 0; if (on) show(); seen ||= on; idle = on ? 0 : idle + 1; if (seen && idle >= 24) { await server.close(); process.exit(0); } }, 500);
}
if (fileURLToPath(import.meta.url).toLowerCase() === process.argv[1]?.toLowerCase()) { if (process.argv.includes('--get')) shell(); else await play(); }
