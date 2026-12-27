/*
 * Оновлює гру з GitHub перед запуском. Будь-яка невдача не заважає грати.
 * Два способи: тека з .git оновлюється через Git; гра, яку поставив Shutan.bat (мітка .version або SHUTAN_INSTALL), сама завантажує архів, без Git і без входу в GitHub.
 * Shutan.bat спершу завантажує лише цей файл і ним ставить усе інше, тому інших файлів гри він не імпортує.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const HOME = process.env.SHUTAN_FROM ?? 'https://github.com/Mi-Miracle/shootan';
const read = (f) => { try { return readFileSync(f); } catch { return null; } };

/** Файли з архіву tar: [{ name, data }]. Верхню теку, яку додає GitHub, відкидає. */
export function untar(b) {
  const out = [], str = (o, n) => { const e = b.indexOf(0, o); return b.toString('utf8', o, e < 0 || e > o + n ? o + n : e); }; let long = null;
  for (let o = 0; o + 512 <= b.length && b[o];) {
    const size = parseInt(str(o + 124, 12).trim() || '0', 8), kind = String.fromCharCode(b[o + 156] || 48), pre = str(o + 345, 155), data = b.subarray(o + 512, o + 512 + size); if (!(size >= 0) || data.length < size) throw new Error('архів пошкоджено');
    if (kind === 'x') { for (let i = 0; i < size;) { const sp = data.indexOf(32, i), n = +data.toString('latin1', i, sp); if (!(n > 0)) break; const [k, ...v] = data.toString('utf8', sp + 1, i + n - 1).split('='); if (k === 'path') long = v.join('='); i += n; } } // довгі й українські назви
    else if (kind === 'L') long = data.toString('utf8').replace(/\0+$/, '');
    else if (kind !== 'g') { const name = (long ?? (pre ? `${pre}/` : '') + str(o, 100)).split('/').slice(1).join('/'); long = null; if (kind === '0' && name) out.push({ name, data }); }
    o += 512 + Math.ceil(size / 512) * 512;
  } return out;
}
/** Кладе нову версію в теку гри: спершу все поруч, тоді швидко міняє. Чого нема в архіві й не було в минулій версії (збереження сервера, музика, бібліотеки), не чіпає. */
export function lay(root, files, was = []) {
  const base = resolve(root), at = (n) => { const f = resolve(base, n); if (!f.startsWith(base + sep) || /^(\.git|runtime|node_modules|server)([\\/]|$)/i.test(n)) throw new Error(`зайвий файл ${n}`); return f; };
  const fresh = files.map((f) => ({ ...f, to: at(f.name) })).filter((f) => !read(f.to)?.equals(f.data)), wait = join(base, '.update'); rmSync(wait, { recursive: true, force: true }); mkdirSync(wait, { recursive: true });
  fresh.forEach((f, i) => writeFileSync(join(wait, String(i)), f.data)); fresh.forEach((f, i) => { mkdirSync(dirname(f.to), { recursive: true }); renameSync(join(wait, String(i)), f.to); });
  const now = new Set(files.map((f) => f.name)); for (const n of was) if (!now.has(n)) { try { rmSync(at(n), { force: true }); } catch { /* не критично */ } } rmSync(wait, { recursive: true, force: true }); return fresh.length;
}
const get = async (url, ms) => { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(`відповідь ${r.status}`); return r; };
/** Оновлення без Git. Вертає, чи гра на місці. */
export async function pull(root, from = HOME, say = console.log) {
  const mark = join(root, '.version'); let was = {}; try { was = JSON.parse(readFileSync(mark, 'utf8')); } catch { /* перше встановлення */ }
  try {
    say(was.sha ? 'Перевіряю оновлення...' : 'Завантажую гру...'); const refs = await (await get(`${from}/info/refs?service=git-upload-pack`, 15000)).text(), sha = /([0-9a-f]{40}) refs\/heads\/master\n/.exec(refs)?.[1]; if (!sha) throw new Error('немає версії'); if (sha === was.sha) { say('Остання версія.'); return true; }
    if (was.sha) say('Є нова версія, завантажую...'); const files = untar(gunzipSync(Buffer.from(await (await get(`${from}/archive/${sha}.tar.gz`, 10 * 60000)).arrayBuffer()))); if (!files.some((f) => f.name === 'play.bat')) throw new Error('архів неповний');
    lay(root, files, was.files); writeFileSync(mark, JSON.stringify({ sha, files: files.map((f) => f.name) })); say(was.sha ? 'Гру оновлено.' : 'Гру завантажено.'); return true;
  } catch (e) { say(was.sha ? 'Оновлення недоступне, запускаю наявну версію.' : 'Не вдалося завантажити гру. Перевір інтернет і спробуй ще раз.'); if (process.env.DEBUG || !was.sha) say(String(e.cause?.message ?? e.message)); return !!was.sha; }
}

/** electron у package-lock: коли міняється, відкрита програма не дасть npm замінити свої файли. */
const shellOf = (text) => /"node_modules\/electron": \{\s*"version": "([^"]+)"/.exec(text)?.[1];
/** out: 'log' пише й npm у той самий журнал. swap(): перед заміною самої програми. */
export async function main({ out = 'inherit', swap = () => {} } = {}) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..'), lock = () => read(join(root, 'package-lock.json'))?.toString() ?? '', before = lock(), own = !existsSync(join(root, '.git')) && (existsSync(join(root, '.version')) || !!process.env.SHUTAN_INSTALL);
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }, windowsHide: true }).trim();
  if (own) { if (!await pull(root)) { process.exitCode = 1; return; } } else if (existsSync(join(root, '.git'))) {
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
  // Мітка в бібліотеках каже, що їх поставлено до кінця: обірване встановлення почнеться знову
  const libs = join(root, 'node_modules'), done = join(libs, '.shutan'), hash = () => createHash('sha256').update(lock()).digest('hex');
  if (!existsSync(libs) || lock() !== before || (own && read(done)?.toString() !== hash())) {
    console.log('Встановлюю бібліотеки...');
    if (shellOf(before) && shellOf(before) !== shellOf(lock())) await swap();
    try { execFileSync('npm install --no-audit --no-fund', { cwd: root, stdio: out === 'log' ? ['ignore', 1, 2] : 'inherit', shell: true, windowsHide: true }); if (own) writeFileSync(done, hash()); } catch { process.exitCode = 1; }
  }
}
if (fileURLToPath(import.meta.url).toLowerCase() === resolve(process.argv[1] ?? '').toLowerCase()) await main();
