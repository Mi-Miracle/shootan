// Справжнє встановлення на чистій Windows: node tests/windows/setup.mjs. Запускає .github/workflows/setup.yml.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { hub } from './hub.mjs';

const root = resolve(import.meta.dirname, '../..'), dir = join(mkdtempSync(join(tmpdir(), 'shutan-')), 'Тека друга з пробілом'), log = (t) => console.log(`== ${t}`); let rev = 'HEAD'; const H = await hub(root, () => rev);
// Лише системні шляхи: ні Node, ні Git у друга немає
const { SystemRoot: W } = process.env, env = { ...process.env, Path: `${W}\\System32;${W};${W}\\System32\\WindowsPowerShell\\v1.0`, SHUTAN_DIR: dir, SHUTAN_FROM: H.url, DEBUG: '1' }; delete env.PATH; delete env.NODE_OPTIONS;
const out = openSync(join(tmpdir(), 'shutan-setup.log'), 'w'), text = (f) => { try { return readFileSync(f, 'utf8'); } catch { return '(немає)'; } }; // у файл: гра, що лишилася жити, тримала б вивід перевірки відкритим
/** Невдача: показати журнали, тоді зупинити все запущене з теки гри, щоб завдання не зависло. */
process.on('uncaughtException', (e) => {
  try { console.log(execFileSync('powershell', ['-NoProfile', '-Command', 'Get-Process | Sort-Object CPU -Descending | Select-Object -First 8 Name,Id,CPU,WS,MainWindowTitle | Format-Table -AutoSize | Out-String -Width 160']).toString()); } catch { /* немає */ }
  const tail = (t) => t.split(/[\r\n]+/).filter((l) => l.trim() && !l.includes('%')).slice(-25).join('\n'), logs = `${e.stack}\n--- Shutan.bat\n${tail(text(join(tmpdir(), 'shutan-setup.log')))}\n--- game.log\n${tail(text(join(dir, 'game.log')))}`; console.log(logs); console.log(`::error::${logs.replaceAll('%', '%25').replaceAll('\n', '%0A')}`);
  try { execFileSync('taskkill', ['/f', '/t', '/im', 'electron.exe'], { stdio: 'ignore' }); } catch { /* немає */ } try { execFileSync('powershell', ['-NoProfile', '-Command', 'Get-Process node | ? { $_.Path -like "*\\runtime\\node.exe" } | Stop-Process -Force'], { stdio: 'ignore' }); } catch { /* немає */ } process.exit(1);
});
const wait = async (what, ms, f) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await f(); if (v) { log(`є: ${what}`); return v; } } catch { /* ще ні */ } await new Promise((ok) => setTimeout(ok, 1000)); } throw new Error(`не дочекався: ${what}`); };
const page = async () => { const t = await (await fetch('http://localhost:5173/')).text(); return t.includes('<title>Шутан</title>'); }, apps = () => execFileSync('tasklist', ['/fi', 'imagename eq electron.exe', '/nh']).toString().includes('electron.exe');
const run = () => { const p = spawn('cmd.exe', ['/d', '/c', join(root, 'Shutan.bat')], { cwd: tmpdir(), env, stdio: ['ignore', out, out] }); let over = false; p.on('exit', () => { over = true; }); return () => over; };
/** Закриває вікно, як гравець хрестиком: вбита одразу після запуску програма змусила б гру відкрити браузер. */
const shut = async (over) => { log('закриваю гру'); await new Promise((ok) => setTimeout(ok, 10000)); await wait('гра закрилася', 90000, () => { try { execFileSync('taskkill', ['/im', 'electron.exe'], { stdio: 'ignore' }); } catch { /* уже закрито */ } return over() && !apps(); }); await wait('сервер зупинився', 60000, async () => { try { await page(); return false; } catch { return true; } }); };
/** Жодного нового вікна консолі, поки гра йде; лишається тільки вікно самої гри. */
const windows = () => execFileSync('powershell', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Process | ? { $_.MainWindowHandle -ne 0 } | % { "$($_.Id)|$($_.ProcessName)|$($_.MainWindowTitle)" }']).toString().split(/\r?\n/).filter(Boolean), before = new Set(windows().map((l) => l.split('|')[0]));
const quiet = async () => {
  await wait('гру відкрито', 120000, () => /\[open\]/.test(readFileSync(join(dir, 'game.log'), 'utf8'))); await new Promise((ok) => setTimeout(ok, 3000)); const now = windows().filter((l) => !before.has(l.split('|')[0])); log(`нові вікна: ${now.join(', ')}`);
  assert.ok(!now.some((l) => /^\d+\|(cmd|node|conhost|WindowsTerminal|OpenConsole)\|/.test(l)), 'консоль видно'); assert.equal(now.filter((l) => l.includes('|electron|')).length, 1, 'має лишитися одне вікно гри');
  { const r = await fetch('http://localhost:5173/@vite/client'), t = await r.text(); assert.ok(t.includes('[vite] connecting'), `зв'язок сторінки з сервером: ${r.status} ${t.slice(0, 600)}`); }
  await wait('сторінка гри ожила', 90000, () => /\[ws\]/.test(text(join(dir, 'game.log')))); console.log(text(join(dir, 'game.log'))); // без цього зв'язку сервер не дізнався б, що вікно браузера закрито
};

log('перше встановлення'); const one = run(); await wait('сторінка гри', 8 * 60000, page); await wait('вікно програми', 2 * 60000, apps); const v1 = JSON.parse(readFileSync(join(dir, '.version'), 'utf8'));
const link = join(process.env.USERPROFILE ?? homedir(), 'Desktop', 'Шутан.lnk'); await wait('ярлик', 60000, () => existsSync(link)); assert.ok(existsSync(join(dir, 'music', 'ПРОЧИТАЙ.txt')), 'українські назви файлів'); await quiet(); await shut(one);

log('другий запуск з оновленням'); writeFileSync(join(dir, 'music', 'моя.txt'), 'x'); rev = execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'next'], { cwd: root }).toString().trim();
const two = run(); await wait('нова версія', 3 * 60000, () => JSON.parse(readFileSync(join(dir, '.version'), 'utf8')).sha === rev); assert.notEqual(v1.sha, rev); await wait('сторінка гри', 3 * 60000, page); assert.ok(existsSync(join(dir, 'music', 'моя.txt')), 'своє лишилося'); await wait('вікно програми', 60000, apps); await quiet(); await shut(two);

log('ярлик, без інтернету'); H.stop(); execFileSync('cmd.exe', ['/d', '/c', 'start', '', link], { env, cwd: tmpdir(), stdio: ['ignore', out, out] }); const three = () => true; await wait('сторінка гри', 3 * 60000, page); await wait('вікно програми', 60000, apps); await quiet(); await shut(three); log('усе працює'); process.exit(0);
