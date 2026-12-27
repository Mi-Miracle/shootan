import * as THREE from 'three';
import { MATS, P, ball, box, cyl, merge, torus } from './parts.js';
import { clodGeo } from './clods3d.js';
import { MUTANT } from '../sim/config.js';
import { clothMat, faceMat, skinMat, tinted } from './human.js';

/*
 * Вигляд і рухи мутантів. look: тіло для Human; size: розмах кореня; add(h, mesh): нарости на кістках; tint: колір шкіри; pose: поверх ходи зомбі (або замість неї, коли own).
 * Тінник тане: ghost() міняє матеріали на прозорі копії, лишається легке мерехтіння й очі.
 */
const H = Math.PI / 2, geos = {}, geo = (k, f) => (geos[k] ??= merge(f())), mats = {}, skin = (k, c) => (mats[k] ??= [tinted(faceMat, c), tinted(clothMat, c), tinted(skinMat, c)]);
const bald = (top, pants, tone, o = {}) => ({ top, cut: 'bare', pants, leg: 'shorts', hair: null, skin: tone, gore: true, seed: 9, ...o });
const spike = (p, l, r, rot, c) => P('matte', new THREE.ConeGeometry(r, l, 7), c, p, rot);
const eyes = (c, r = 0.0068, e = 0.0315, y = 0.098, z = -0.0815) => [-1, 1].map((s) => P('glow', ball(r, 2), c, [s * e, y, z]));
/** Каміння, що кружляє довкола жбурляча. */
function pebbles(h) { const halo = new THREE.Group(); halo.position.y = 0.18; for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(geo(`peb${i % 3}`, () => [P('matte', new THREE.DodecahedronGeometry(0.045 - (i % 3) * 0.011), '#83898a')]), MATS); q.castShadow = true; halo.add(q); } h.b.chest.add(halo); h.halo = halo; }
export const MUT = {
  shade: {
    look: bald('#4c4a50', '#26262a', '#57545c'), size: [0.94, 1.09, 0.94], tint: '#8f8c98', add: (h, on) => {
      on('head', 'shadeH', () => [...eyes('#e9f3d0', 0.0075), ...[0, 1, 2, 3, 4].map((i) => spike([0, 0.2 - i * 0.036, 0.055 + i * 0.013], 0.075 - i * 0.008, 0.012, [1.9 + i * 0.2, 0, 0], '#2b2930')), ...[-1, 1].map((s) => P('matte', ball(0.02, 2), '#3a3740', [s * 0.052, 0.045, -0.05], [0, s * 0.5, 0.4 * s], [0.6, 1.6, 0.8]))]);
      on('chest', 'shadeC', () => [...[0, 1, 2, 3, 4].map((i) => spike([0, 0.2 - i * 0.062, 0.12 - Math.abs(i - 1.5) * 0.006], 0.09 - i * 0.006, 0.014, [2.0, 0, 0], '#2b2930')), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => P('matte', torus(0.075, 0.0052, 14, 1.7), '#6b6874', [s * 0.055, 0.075 - i * 0.045, -0.052], [0.25, s * 0.35, s > 0 ? -0.5 : 2], [1, 1, 1.1])))]);
      for (const s of ['L', 'R']) { h.b[`fore${s}`].scale.set(0.86, 1.28, 0.86); on(`hand${s}`, 'shadeN', () => [0, 1, 2, 3].map((i) => spike([(i - 1.5) * 0.019, -0.172 - (i % 3 ? 0.01 : 0), -0.012], 0.07, 0.0065, [Math.PI - 0.25, 0, 0], '#17161a'))); }
    },
    pose: (B, z, dt, t) => { const b = B.h.b, v = z.veil ?? 0; b.spine.rotation.x -= 0.18; b.chest.rotation.x -= 0.14; b.neck.rotation.x += 0.28; b.head.rotation.z += Math.sin(t * 7.3 + z.id) * 0.05 * (1 - v); if (z.attack <= 0) { b.armL.rotation.set(0.35 + B.chase * 0.35, 0, -0.32); b.armR.rotation.set(0.3 + B.chase * 0.3, 0, 0.32); b.foreL.rotation.x = 0.95; b.foreR.rotation.x = 1.0; } B.ghost(v); },
  },
  leaper: {
    skin: { rough: 0.7 },
    look: bald('#8d7a63', '#3b3a30', '#94806a'), size: [1, 1, 1], tint: '#c9ab8c', own: true, add: (h, on) => {
      on('head', 'leapH', () => [...eyes('#ffb648', 0.0062), P('matte', ball(0.045, 2), '#7a5f4a', [0, 0.022, -0.055], [0, 0, 0], [0.95, 0.75, 1.25]), ...[-1, 1].flatMap((s) => [spike([s * 0.018, 0.0, -0.1], 0.042, 0.0055, [0.25, 0, s * 0.15], '#cfc4a0'), spike([s * 0.03, 0.002, -0.088], 0.03, 0.0045, [0.2, 0, s * 0.2], '#cfc4a0'), spike([s * 0.095, 0.115, 0.03], 0.095, 0.017, [-0.9, 0, -s * 0.7], '#8a6d56')])]);
      on('chest', 'leapC', () => [0, 1, 2, 3, 4, 5].map((i) => spike([0, 0.2 - i * 0.055, 0.115 - Math.abs(i - 2) * 0.005], 0.05, 0.016, [2.3, 0, 0], '#5d4938')));
      for (const s of ['L', 'R']) { h.b[`arm${s}`].scale.set(1.12, 1.24, 1.12); h.b[`fore${s}`].scale.set(1.0, 1.22, 1.0); on(`hand${s}`, 'leapN', () => [0, 1, 2, 3].map((i) => spike([(i - 1.5) * 0.021, -0.165, -0.03], 0.06, 0.008, [Math.PI - 0.9, 0, 0], '#3a2f26'))); }
    },
    pose(B, z, dt, t) {
      const b = B.h.b, dead = z.state === 'dead', q = Math.min(1, dt * (dead ? 6 : 14)), to = (o, x, y = 0, zz = 0) => { o.rotation.x += (x - o.rotation.x) * q; o.rotation.y += (y - o.rotation.y) * q; o.rotation.z += (zz - o.rotation.z) * q; }, run = Math.min(1, z.pace / 5), amp = Math.min(1, z.pace / 1.2); B.phase += dt * (z.pace > 0.15 ? 4 + run * 8.5 : 0);
      const s = Math.sin(B.phase), s2 = Math.sin(B.phase + (run > 0.5 ? 0.7 : Math.PI)), c = Math.cos(B.phase), wind = z.windup > 0 ? 1 : 0, air = !dead && z.leap > 0 && !wind ? 1 : 0, hit = z.attack > 0 ? Math.sin((1 - z.attack / 0.42) * Math.PI) : 0, breath = Math.sin(t * 4 + z.id) * 0.02;
      const Y = dead ? 0.17 : 0.71 - wind * 0.2 + Math.abs(c) * 0.06 * run + breath; b.hips.position.y += (Y - b.hips.position.y) * q; if (dead) { to(b.hips, -1.5, 0, B.tilt > 0 ? 1.3 : -1.3); to(b.spine, -0.15); to(b.chest, -0.1); to(b.neck, 0.2, 0.3); to(b.head, 0.2, 0.4); to(b.armL, 1.0, 0, -0.3); to(b.armR, 1.7, 0, 0.3); to(b.foreL, 0.4); to(b.foreR, 0.8); to(b.legL, 0.8); to(b.legR, 0.3); to(b.shinL, -1.1); to(b.shinR, -0.5); return; }
      to(b.hips, -1.28 + s * 0.13 * run + wind * 0.12 + air * 0.35, 0, 0); to(b.spine, 0.02 - s * 0.16 * run - wind * 0.1, 0, Math.sin(t * 1.1 + z.id) * 0.04); to(b.chest, 0.05 - s * 0.12 * run + hit * 0.35 + air * 0.2, s * 0.05, 0); to(b.neck, 0.62, Math.sin(t * 0.9 + z.id) * 0.25 * (1 - run)); to(b.head, 0.72 - wind * 0.15 + hit * 0.2, 0, Math.sin(t * 1.7 + z.id) * 0.12 * (1 - run));
      const arm = (k) => 1.3 + k * 0.62 * amp, leg = (k) => 1.95 + k * 0.6 * amp;
      to(b.armL, air ? 2.6 : arm(s) + hit * 0.9 - wind * 0.3, 0, -0.14 - wind * 0.12); to(b.armR, air ? 2.5 : arm(run > 0.5 ? s * 0.9 : -s) - wind * 0.3, 0, 0.14 + wind * 0.12); to(b.foreL, air ? 0.2 : 0.1 + Math.max(0, c) * 0.8 * amp + wind * 0.75); to(b.foreR, air ? 0.2 : 0.1 + Math.max(0, run > 0.5 ? c : -c) * 0.8 * amp + wind * 0.75); to(b.handL, -0.55); to(b.handR, -0.55);
      to(b.legL, air ? 0.55 : leg(run > 0.5 ? -s2 : -s) + wind * 0.45, 0, -0.16); to(b.legR, air ? 0.4 : leg(run > 0.5 ? -s2 * 0.9 : s) + wind * 0.45, 0, 0.16); to(b.shinL, air ? -0.35 : -1.45 - Math.max(0, run > 0.5 ? -c : c) * 0.6 * amp - wind * 0.5); to(b.shinR, air ? -0.5 : -1.45 - Math.max(0, run > 0.5 ? -c : -c) * 0.6 * amp - wind * 0.5); to(b.footL, 0.55); to(b.footR, 0.55);
    },
  },
  whisper: {
    skin: { rough: 0.62, tint: '#c9b3b0' },
    look: bald('#8b8794', '#3a3642', '#b7afc0', { cut: 'coat', top: '#3c3645', leg: 'pants' }), size: [0.93, 1.0, 0.93], tint: '#d9cfe6', add: (h, on) => {
      h.b.head.scale.set(1.34, 1.3, 1.42); on('head', 'whisH', () => [...eyes('#b48cff', 0.0072), ...[0, 1, 2, 3, 4, 5, 6].map((i) => P('glow', torus(0.07 + (i % 3) * 0.012, 0.0013, 16, 1.5), '#8a63d6', [0, 0.135, 0.008], [i * 0.5, i * 0.9, i * 0.4])), P('matte', ball(0.05, 3), '#a698b8', [0.022, 0.19, 0.025], [0, 0, 0], [1.1, 0.7, 1]), P('matte', ball(0.042, 3), '#9d8fb0', [-0.03, 0.185, 0.0], [0, 0, 0], [1, 0.7, 1.1])]);
      on('chest', 'whisC', () => [0, 1, 2].map((i) => P('matte', torus(0.12 + i * 0.012, 0.02, 24), '#2c2733', [0, 0.225 - i * 0.02, 0.005], [H + 0.12, 0, 0], [1, 0.82, 1])));
    },
    pose: (B, z, dt, t) => { const b = B.h.b, k = (B.cast = (B.cast ?? 0) + ((z.cast > 0 ? 1 : 0) - (B.cast ?? 0)) * Math.min(1, dt * 6)); z.cast = Math.max(0, (z.cast ?? 0) - dt); if (k > 0.02) { b.armL.rotation.set(0.12 + 1.1 * k, 0, 0.1 - 0.75 * k); b.armR.rotation.set(0.12 + 1.1 * k, 0, -0.1 + 0.75 * k); b.foreL.rotation.set(0.3 + 1.75 * k, 0, 0.5 * k); b.foreR.rotation.set(0.3 + 1.75 * k, 0, -0.5 * k); b.head.rotation.x += 0.12 * k; b.head.rotation.z = Math.sin(t * 17) * 0.05 * k; } },
  },
  bloat: { // синці й виразки, на череві й спині світні нариви
    more: (h, on) => { const L = [[0.13, 0.05, -1], [-0.17, 0.12, -1], [0.02, 0.17, -1], [-0.08, -0.04, -1], [0.22, 0.16, -1], [0.15, 0.1, 1], [-0.12, 0.2, 1], [0.03, 0.02, 1], [-0.22, 0.06, 1]], at = h.onSkin('spine', L); on('spine', 'bloatR', () => at.flatMap(([x, y, z, s], i) => { const r = 0.026 + (i * 0.37 % 1) * 0.026; return [P('matte', ball(r * 1.3, 2), '#6d3f42', [x, y, z], [0, 0, 0], [1, 1, 0.55]), P('glow', ball(r * 0.72, 2), '#6f7330', [x, y, z + s * r * 0.24], [0, 0, 0], [1, 1, 0.7])]; })); },
    skin: { rough: 0.55, tint: '#d9d2bf', skin: 'float bl = pN(vObj * 5.3), ps = pN(vObj * 15. + 4.) * pN(vObj * 27.); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .42, .55), smoothstep(.35, .85, bl)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.8, .92, .55), smoothstep(.6, .15, bl) * .8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .05, .04), smoothstep(.42, .75, ps) * .85);' },
    look: bald('#a08f86', '#4b4436', '#a89a90', { fat: 1 }), size: [1.12, 0.98, 1.16], tint: '#d8c6bd', add: (h, on) => {
      const boil = (list) => list.flatMap(([x, y, z, r]) => [P('matte', ball(r * 1.25, 2), '#7a4a4c', [x, y, z], [0, 0, 0], [1, 1, 0.8]), P('glow', ball(r * 0.72, 2), '#b4c840', [x, y, z - Math.sign(-z) * r * 0.62])]);
      on('head', 'bloatH', () => [...eyes('#e8f06a', 0.006), ...boil([[0.05, 0.16, -0.07, 0.016], [-0.06, 0.07, -0.05, 0.02], [0.03, 0.2, 0.02, 0.022]])]); on('spine', 'bloatS', () => boil([[0.1, 0.02, -0.235, 0.045], [-0.09, -0.05, -0.25, 0.036], [0.02, 0.1, -0.235, 0.028], [-0.14, 0.08, -0.18, 0.033], [0.17, -0.06, -0.15, 0.03], [0.06, 0.05, 0.17, 0.05], [-0.09, -0.02, 0.16, 0.042]])); on('chest', 'bloatC', () => boil([[-0.1, 0.13, 0.13, 0.042], [0.08, 0.17, 0.12, 0.034], [0.12, 0.05, -0.17, 0.03]]));
    },
    pose: (B, z, dt, t) => { const b = B.h.b, f = z.fuse !== undefined ? 1 - Math.max(0, z.fuse) / 0.75 : 0, p = 1 + Math.sin(t * (3 + f * 26)) * (0.02 + f * 0.05) + f * 0.16; b.spine.scale.set(p, 1, p); b.armL.rotation.z -= 0.22; b.armR.rotation.z += 0.22; },
  },
  hurler: {
    skin: { rough: 0.75, tint: '#b3bcb8', skin: 'float bl = pN(vObj * 4.1); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(.86, .95, 1.), .45 + .3 * bl);' },
    more: (h) => pebbles(h),
    look: bald('#5e7078', '#33302b', '#71858c', { cut: 'bare', leg: 'pants' }), size: [1.02, 0.94, 1.02], tint: '#a9c0c8', add: (h, on) => {
      h.b.head.scale.set(1.12, 1.02, 1.12); on('head', 'hurlH', () => [...eyes('#7fe0ff', 0.007), ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => P('matte', new THREE.DodecahedronGeometry(0.022 - i * 0.004), '#7d8486', [s * (0.07 + i * 0.012), 0.15 + i * 0.026, 0.005 + i * 0.012], [i, s, 0.4])))]);
      on('chest', 'hurlC', () => [...Array(13)].map((_, i) => { const s = i % 2 ? 1 : -1, k = i / 13; return P('matte', new THREE.DodecahedronGeometry(0.036 - (i % 3) * 0.007), ['#73797a', '#8b9290', '#5f6566'][i % 3], [s * (0.06 + (i * 0.37 % 1) * 0.12), 0.23 - k * 0.12, 0.05 + (i * 0.53 % 1) * 0.06], [i, i * 2, i * 0.5]); }));
      pebbles(h);
    },
    /** Нахилився, занурив руки в землю, вирвав брилу над головою, кинув. m: скільки ще до кидка. */
    pose: (B, z, dt, t) => {
      const b = B.h.b, dead = z.state === 'dead', m = z.lift > 0 ? z.lift : 0, R = MUTANT.rip, ease = Math.min(1, dt * 11), low = m > R ? Math.min(1, (MUTANT.dig - m) / 0.32) : 0, high = m > 0 && m <= R ? Math.min(1, (R - m) / 0.28) : 0, wind = m > 0 && m < 0.22 ? 1 - m / 0.22 : 0;
      B.low = (B.low ?? 0) + (low - (B.low ?? 0)) * ease; B.up = (B.up ?? 0) + (high - (B.up ?? 0)) * ease; if (B.had && !m && !dead) B.fling = 0.3; B.had = m > 0; B.fling = Math.max(0, (B.fling ?? 0) - dt); const D = B.low, k = B.up, tug = D * Math.sin(t * 34) * 0.035, F = B.fling / 0.3;
      B.h.halo.visible = !dead; B.h.halo.children.forEach((q, i) => { const a = t * (0.9 + (i % 3) * 0.25) + i * 1.05, r = 0.42 - k * 0.12; q.position.set(Math.cos(a) * r, -0.35 + Math.sin(t * 1.3 + i) * 0.08 + k * 0.95, Math.sin(a) * r); q.rotation.set(t + i, t * 0.7, 0); });
      b.hips.position.y -= 0.3 * D; b.hips.rotation.x -= 0.35 * D; b.spine.rotation.x -= 0.42 * D - 0.1 * k + wind * -0.12 + F * 0.3; b.chest.rotation.x -= 0.2 + 0.28 * D - 0.3 * k + F * 0.35 + tug; b.neck.rotation.x += 0.25 + 0.55 * D - 0.1 * k;
      if (D > 0.02) for (const q of ['L', 'R']) { b[`leg${q}`].rotation.x += 1.05 * D; b[`shin${q}`].rotation.x -= 1.15 * D; b[`foot${q}`].rotation.x += 0.42 * D; }
      const A = Math.max(D, k, F); if (A > 0.02) { const x = 1.5 * D + (2.55 + wind * 0.35) * k + 1.3 * F * (1 - k), side = 0.3 * D - 0.3 * k; for (const [q, s] of [['L', 1], ['R', -1]]) { b[`arm${q}`].rotation.set(0.12 * (1 - A) + x + tug, 0, side * s); b[`fore${q}`].rotation.set(0.3 * (1 - A) + 0.25 * D + 0.55 * k, 0, 0); } }
      const show = !dead && m > 0 && m <= R; if (show && !B.clod) { B.clod = new THREE.Mesh(clodGeo(z.soil ?? 'earth'), MATS); B.clod.castShadow = true; B.h.root.add(B.clod); } if (B.clod) { B.clod.visible = show; if (show) { const e = Math.min(1, (R - m) / 0.34), q = 1 - (1 - e) ** 2; B.clod.geometry = clodGeo(z.soil ?? 'earth'); B.clod.position.set(0, 0.1 + 2.25 * q, -0.75 + 0.55 * q + wind * 0.15); B.clod.rotation.set(q * 0.4, z.id + q * 0.8, Math.sin(t * 9) * 0.05); } }
    },
  },
};
/** Одягає мутанта в шкіру й нарости. */
export function mutate(body, kind) {
  const M = MUT[kind], h = body.h; body.extra = [];
  if (!h.ready) { const S = skin(kind, M.tint); h.headMesh.material = S[0]; h.body.material = S[1]; for (const q of h.hands) q.material = S[2]; h.eyes.visible = false; }
  (h.ready ? M.more ?? (() => {}) : M.add)(h, (bone, key, f) => { const q = new THREE.Mesh(geo(key, f), MATS); q.castShadow = true; h.b[bone].add(q); body.extra.push(q); }); return M;
}
/** Прозорість: копії матеріалів, один раз на мутанта. */
export function ghost(body, v) {
  const on = v > 0.03; if (on !== body.faded) { body.faded = on; body.solid ??= []; if (on) { const once = new Map(), clear = (m) => { if (!once.has(m)) { const q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; q.transparent = true; q.depthWrite = false; once.set(m, q); } return once.get(m); }; body.solid = []; body.root.traverse((q) => { if (q.isMesh) { body.solid.push([q, q.material]); q.material = Array.isArray(q.material) ? q.material.map(clear) : clear(q.material); q.castShadow = false; } }); body.thin = [...once.values()]; } else { for (const [q, m] of body.solid) { q.material = m; q.castShadow = true; } for (const m of body.thin ?? []) m.dispose(); body.thin = null; } }
  if (on) for (const m of body.thin) m.opacity = Math.max(m.isMeshBasicMaterial ? 0.22 : 0.06, (1 - v) ** 1.5);
}
/** Готує сітки мутантів заздалегідь. */
export const warmMutants = (make) => Object.keys(MUT).map((k) => () => make(k));
