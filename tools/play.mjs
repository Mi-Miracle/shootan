// Запускає гру в окремому вікні, як застосунок: без вкладок і рядка адреси.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 5173, URL = `http://localhost:${PORT}/`; // збереження прив'язані до цієї адреси й до браузера, тому обидва не міняємо
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Програма з рядка реєстру: "C:\...\chrome.exe" --single-argument %1 */
export const exeOf = (cmd) => /"([^"]+\.exe)"/i.exec(cmd)?.[1] ?? /(\S+\.exe)/i.exec(cmd)?.[1] ?? null;
/** Браузери, які вміють вікно без вкладок (--app). */
export const appable = (exe) => /[\\/](chrome|msedge|brave|vivaldi|chromium|thorium)\.exe$/i.test(exe ?? '');

const reg = (...a) => { try { return execFileSync('reg', ['query', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
/** Спершу браузер за замовчуванням: у ньому лежать наявні збереження. Далі Edge, він є в кожній Windows. */
function browser() {
  const id = /ProgId\s+REG_SZ\s+(\S+)/.exec(reg('HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice', '/v', 'ProgId'))?.[1];
  const own = id && exeOf(reg(`HKCR\\${id}\\shell\\open\\command`, '/ve')); if (appable(own) && existsSync(own)) return own;
  const { ProgramFiles: a = '', 'ProgramFiles(x86)': b = '', LOCALAPPDATA: c = '' } = process.env;
  return [b, a].map((d) => join(d, 'Microsoft/Edge/Application/msedge.exe')).concat([a, b, c].map((d) => join(d, 'Google/Chrome/Application/chrome.exe'))).find((f) => existsSync(f)) ?? null;
}
/** Відкриває вікно гри. false: такого браузера немає, хай відкриє звичайний. */
export function openWindow(url) {
  const exe = process.platform === 'win32' ? browser() : null; if (!exe) return false;
  try { spawn(exe, [`--app=${url}`, '--window-size=1600,900'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); return true; } catch { return false; }
}
const running = async () => { try { return (await (await fetch(URL, { signal: AbortSignal.timeout(1500) })).text()).includes('<title>Шутан</title>'); } catch { return false; } };

export async function play() {
  const { createServer } = await import('vite');
  if (await running()) { // гру вже запущено: другий сервер дав би іншу адресу і порожні збереження
    console.log('Гра вже запущена, відкриваю вікно.'); if (!openWindow(URL)) console.log(`Відкрий у браузері: ${URL}`); return;
  }
  const server = await createServer({ root, server: { port: PORT, strictPort: true } });
  try { await server.listen(); } catch (e) { console.log(`Порт ${PORT} зайнятий іншою програмою. Закрий її і спробуй ще раз.`); if (process.env.DEBUG) console.log(e.message); await server.close(); process.exitCode = 1; return; }
  if (openWindow(URL)) console.log('Гру відкрито в окремому вікні. Це вікно закриється саме, коли закриєш гру.'); else { server.openBrowser(); console.log(`Гра: ${URL}`); }
  // Вікно гри закрили: сервер більше не потрібен. Запас часу, щоб пережити перезавантаження сторінки
  let seen = false, idle = 0;
  setInterval(async () => { const on = server.ws.clients.size > 0; seen ||= on; idle = on ? 0 : idle + 1; if (seen && idle >= 12) { await server.close(); process.exit(0); } }, 1000);
}
if (fileURLToPath(import.meta.url).toLowerCase() === process.argv[1]?.toLowerCase()) await play();
