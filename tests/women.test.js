import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ZoneMap } from '../src/sim/zone.js';
import { JOBS, jobName, rollZombie } from '../src/sim/zombies.js';
import { makePerson } from '../src/sim/people.js';
import { RATE, voice } from '../src/client/voices.js';

const world = new World({ map: new ZoneMap(), seed: 7 });
test('серед зомбі й людей Зони є жінки, і звуть їх по-жіночому', () => {
  const z = Array.from({ length: 400 }, () => rollZombie(world, 0, 0, 'city')), she = z.filter((q) => q.she); assert.ok(she.length > 80 && she.length < 260, `жінок ${she.length} з 400`);
  assert.ok(!she.some((q) => q.kind === 'brute')); const civ = she.find((q) => q.job === 'civ'); assert.equal(jobName(civ), 'жителька'); assert.equal(jobName({ job: 'civ' }), JOBS.civ.name);
  const folk = Array.from({ length: 80 }, () => makePerson(world, 'loner', 0, 0)); assert.ok(folk.some((q) => q.she) && folk.some((q) => !q.she)); for (const q of folk) assert.equal(q.face.name, q.name);
});
/** Висота голосу: на якому зсуві звук найбільше схожий сам на себе. */
const pitch = (d) => { const a = Math.floor(d.length * 0.3), L = 4000; let best = 0, f = 0; for (let lag = Math.floor(RATE / 400); lag < RATE / 45; lag++) { let c = 0, e = 0, g = 0; for (let i = a; i < a + L && i + lag < d.length; i++) { c += d[i] * d[i + lag]; e += d[i] ** 2; g += d[i + lag] ** 2; } const r = c / Math.sqrt(e * g || 1); if (r > best * 1.08) { best = r; f = RATE / lag; } } return f; };
test('жіночий голос вищий за чоловічий', () => {
  for (const kind of ['man', 'walker']) { let he = 0, she = 0; for (let s = 1; s <= 6; s++) { const b = voice(`${kind}_w`, 'talk', s); assert.ok(b.length > 1000 && b.every(Number.isFinite)); he += pitch(voice(kind, 'talk', s)); she += pitch(b); } assert.ok(she > he * 1.35, `${kind}: ${he} і ${she}`); }
});
