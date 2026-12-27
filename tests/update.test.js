import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lay, pull } from '../tools/update.mjs';
import { hub } from './windows/hub.mjs';

test('Оновлення без Git: ставить, оновлює, прибирає зайве, не чіпає своє, грає без інтернету', async () => {
  const box = mkdtempSync(join(tmpdir(), 'upd-')), src = join(box, 'src'), dst = join(box, 'гра'), said = [], say = (t) => said.push(t), put = (n, t) => { mkdirSync(join(src, n, '..'), { recursive: true }); writeFileSync(join(src, n), t); }, text = (n) => readFileSync(join(dst, n), 'utf8');
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { cwd: src }), commit = () => { git('add', '-A'); git('commit', '-qm', 'x'); }; mkdirSync(src); git('init', '-q');
  const long = `src/${'дуже-довга-назва-'.repeat(8)}.js`; put('play.bat', '1'); put('old.js', 'old'); put('music/ПРОЧИТАЙ.txt', 'грай'); put(long, 'довго'); put('empty.txt', ''); commit(); const H = await hub(src);
  mkdirSync(dst); assert.equal(await pull(dst, 'http://127.0.0.1:1', say), false); assert.ok(!existsSync(join(dst, '.version')));
  assert.equal(await pull(dst, H.url, say), true); assert.equal(text('music/ПРОЧИТАЙ.txt'), 'грай'); assert.equal(text(long), 'довго'); assert.equal(text('empty.txt'), '');
  mkdirSync(join(dst, 'server')); writeFileSync(join(dst, 'server/world.json'), 'світ'); writeFileSync(join(dst, 'music/моя.mp3'), 'ля'); rmSync(join(src, 'old.js')); put('play.bat', '2'); commit();
  assert.equal(await pull(dst, H.url, say), true); assert.equal(text('play.bat'), '2'); assert.ok(!existsSync(join(dst, 'old.js'))); assert.equal(text('server/world.json'), 'світ'); assert.equal(text('music/моя.mp3'), 'ля'); assert.ok(!existsSync(join(dst, '.update')));
  await pull(dst, H.url, say); assert.equal(said.at(-1), 'Остання версія.'); H.stop(); assert.equal(await pull(dst, H.url, say), true); assert.match(said.at(-1), /наявну версію/); assert.equal(text('play.bat'), '2'); rmSync(box, { recursive: true, force: true });
});
test('Оновлення без Git: файли поза текою гри й чужі теки не пише', () => {
  const dst = mkdtempSync(join(tmpdir(), 'upd-')); for (const name of ['../evil.txt', '/etc/evil', 'server/world.json', 'runtime/node.exe', '.git/config']) assert.throws(() => lay(dst, [{ name, data: Buffer.from('x') }]), /зайвий/); rmSync(dst, { recursive: true, force: true });
});
test('Файл встановлення: рядки Windows, сума Node на місці', () => { const t = readFileSync(new URL('../Shutan.bat', import.meta.url), 'utf8'); assert.ok(!/[^\r]\n/.test(t)); assert.match(t, /SUM=[0-9a-f]{64}"/); assert.ok(!/goto|^:/mi.test(t)); });
