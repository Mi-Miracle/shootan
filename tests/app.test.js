import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ico } from '../tools/app/ico.mjs';
const text = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Програма: значок збирається, а сторінка просить лише те, що вікно вміє', () => {
  const png = readFileSync(new URL('../tools/app/icon.png', import.meta.url)), b = ico(png); assert.equal(b.readUInt16LE(2), 1); assert.equal(b.readUInt32LE(14), png.length); assert.deepEqual(b.subarray(b.readUInt32LE(18)), png); assert.equal(png.readUInt32BE(16), 256);
  const pre = text('tools/app/preload.cjs'), main = text('tools/app/main.mjs'); for (const [, k] of text('src/client/main.js').matchAll(/desktop\.(\w+)/g)) assert.ok(new RegExp(`\\b${k}:`).test(pre), k); for (const [, k] of pre.matchAll(/(?:send|invoke)\('(\w+)'\)/g)) assert.ok(new RegExp(`ipcMain\\.(on|handle)\\('${k}'`).test(main), k);
  assert.ok(!/^\s*await app\.whenReady/m.test(main)); assert.ok(!text('src/client/main.js').includes('requestFullscreen'));
});
