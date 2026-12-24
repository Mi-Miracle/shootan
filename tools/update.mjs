// Оновлює гру з GitHub перед запуском. Будь-яка невдача не заважає грати.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } }).trim();
const lock = () => { try { return readFileSync(join(root, 'package-lock.json'), 'utf8'); } catch { return ''; } };
const before = lock();

if (existsSync(join(root, '.git'))) {
  let step = 'fetch';
  try {
    console.log('Перевіряю оновлення...');
    git('fetch', '--quiet'); step = 'merge';
    const n = +git('rev-list', '--count', 'HEAD..@{u}');
    if (n) { git('merge', '--ff-only', '--quiet', '@{u}'); console.log(`Гру оновлено, нових змін: ${n}.`); } else console.log('Остання версія.');
  } catch (e) {
    // Власні правки ніколи не затираємо: fast-forward сам відмовиться
    console.log(step === 'fetch' ? 'Оновлення недоступне, запускаю наявну версію.' : 'Є власні зміни у файлах гри, тому оновлення пропущено.');
    if (process.env.DEBUG) console.log(String(e.stderr || e.message));
  }
}
if (!existsSync(join(root, 'node_modules')) || lock() !== before) {
  console.log('Встановлюю бібліотеки...');
  try { execFileSync('npm install', { cwd: root, stdio: 'inherit', shell: true }); } catch { process.exitCode = 1; }
}
