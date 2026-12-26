import test from 'node:test';
import assert from 'node:assert/strict';
import { Bindings, KEYS, nameOf } from '../src/client/bindings.js';

test('Клавіші: зміна, обмін зайнятої, сталі клавіші, повернення', () => {
  const b = new Bindings(); assert.equal(b.logic('KeyY'), 'KeyY'); assert.equal(b.set('KeyY', 'KeyO'), null); assert.equal(b.logic('KeyO'), 'KeyY'); assert.equal(b.logic('KeyY'), null, 'стара клавіша мовчить');
  assert.equal(b.set('KeyY', 'KeyE'), 'KeyE'); assert.equal(b.logic('KeyE'), 'KeyY'); assert.equal(b.logic('KeyO'), 'KeyE'); assert.equal(b.name('KeyE'), 'O'); assert.equal(b.set('KeyY', 'Escape'), false); assert.equal(b.set('KeyY', 'Mouse4'), null); assert.equal(nameOf('Mouse4'), 'Миша 5');
  assert.equal(b.text('<kbd>E</kbd>взяти <kbd>Tab</kbd>'), '<kbd>O</kbd>взяти <kbd>Tab</kbd>'); assert.equal(b.logic('Digit3'), 'Digit3'); assert.equal(b.logic('ShiftRight'), 'ShiftLeft'); const saved = new Bindings(JSON.parse(JSON.stringify(b.own))); for (const k of KEYS) assert.equal(saved.real(k), b.real(k)); assert.equal(new Set(KEYS.map((k) => b.real(k))).size, KEYS.length, 'жодна клавіша не має двох справ');
  b.reset(); for (const k of KEYS) assert.equal(b.logic(k), k); new Bindings(null); new Bindings({ KeyY: 5, junk: 'KeyA' });
});
