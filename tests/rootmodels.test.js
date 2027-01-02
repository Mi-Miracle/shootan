import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { rootProps } from '../src/sim/rootdata.js';

test('Моделі «Кореня Каменя» складаються й збігаються з колізіями', async () => {
  const { PROPS } = await import('../src/client/props3d.js'); await import('../src/client/root3d.js'); const seen = new Map(), own = /^(root|memo|first|tusk|old|menhir|bones|clay|kiln|big|log|bell|wood|cart|watch|cannon|gabion|bag|hedge|tank|burnt|panel|swings|lamp|gondola|phone|epoch)/; let tri = 0;
  for (const p of rootProps()) { const [k, ...a] = p.type.split(':'); if (!own.test(k)) continue; assert.ok(PROPS[k], k); let g = seen.get(p.type); if (!g) { g = PROPS[k](...a); g.computeBoundingBox(); seen.set(p.type, g); } tri += g.attributes.position.count / 3; if (!p.box) continue; const B = g.boundingBox, t = Math.round(p.rot / Math.PI * 2) & 1, w = (t ? p.box[1] : p.box[0]), l = (t ? p.box[0] : p.box[1]), s = B.getSize(new THREE.Vector3()); assert.ok(s.x / 2 > w * 0.75 && s.x / 2 < w * 1.6 + 0.9 && s.z / 2 > l * 0.6 && s.z / 2 < l * 1.7 + 0.9, `${p.type}: ${(s.x / 2).toFixed(2)}×${(s.z / 2).toFixed(2)} проти ${w}×${l}`); assert.ok(s.y > p.h * 0.75, `${p.type} нижча за колізію`); }
  assert.ok(tri < 900000, `трикутників ${tri}`); console.log('трикутників', tri | 0, 'моделей', seen.size);
});
