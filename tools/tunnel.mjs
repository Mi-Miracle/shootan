/* Гра через інтернет: тимчасова адреса trycloudflare.com. Програму cloudflared бере з теки server або встановлену в системі; завантажити її вміє сама, але лише коли попросили (fetchTunnel). */
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const own = join(dirname(fileURLToPath(import.meta.url)), '..', 'server', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
const FROM = 'https://github.com/cloudflare/cloudflared/releases/latest/download/', KIT = { 'win32-x64': 'cloudflared-windows-amd64.exe', 'win32-arm64': 'cloudflared-windows-amd64.exe', 'win32-ia32': 'cloudflared-windows-386.exe', 'linux-x64': 'cloudflared-linux-amd64', 'linux-arm64': 'cloudflared-linux-arm64' };
/** Чи є програма. */
export const hasTunnel = () => existsSync(own) || spawnSync('cloudflared', ['--version'], { stdio: 'ignore', windowsHide: true }).status === 0;
/** Завантажує її з офіційної сторінки Cloudflare на GitHub, близько 60 МБ. step(частка): скільки вже є. */
export async function fetchTunnel(step = () => {}, { file = own, get = fetch, kit = KIT[`${process.platform}-${process.arch}`] } = {}) {
  if (!kit) throw new Error('Для цієї системи встанови cloudflared сам'); const r = await get(FROM + kit, { signal: AbortSignal.timeout(15 * 60000) }); if (!r.ok || !r.body) throw new Error('Не вдалося завантажити програму зв\'язку');
  const all = +(r.headers.get('content-length') ?? 0), parts = []; let n = 0; for await (const b of r.body) { parts.push(b); n += b.length; if (n > 200e6) throw new Error('Завантажилося щось не те'); if (all) step(n / all); }
  const b = Buffer.concat(parts), sign = b.toString('latin1', 0, 4); if (all && n !== all) throw new Error('Завантаження урвалося'); if (!(kit.endsWith('.exe') ? sign.startsWith('MZ') : sign === '\x7fELF')) throw new Error('Завантажилося щось не те');
  mkdirSync(dirname(file), { recursive: true }); const part = `${file}.part`; try { writeFileSync(part, b); if (process.platform !== 'win32') chmodSync(part, 0o755); renameSync(part, file); } catch (e) { rmSync(part, { force: true }); throw e; }
}
/** Відкриває адресу для друзів. on(адреса): можна заходити; off(): програма зупинилася або її немає (missing). */
export function tunnel(port, { on, off = () => {}, exe = existsSync(own) ? own : 'cloudflared' }) {
  let url = null, told = false, tail = ''; const tell = () => { if (url && !told) { told = true; on(url); } }, p = spawn(exe, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const hear = (d) => { if (told) return; tail = (tail + d).slice(-4000); if (!url) { url = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(tail)?.[0] ?? null; if (url) setTimeout(tell, 8000).unref(); } if (/Registered tunnel connection/i.test(tail)) tell(); };
  let over = false; const end = (missing) => { if (!over) { over = true; url = null; off(missing); } }; p.on('error', (e) => end(e.code === 'ENOENT')); p.on('exit', () => end(false)); p.stdout.on('data', hear); p.stderr.on('data', hear); return p;
}
