import * as THREE from 'three';
import { VEHICLES } from '../sim/vehicles.js';
import { lerp } from '../sim/rng.js';
import { MATS, P, ball, box, cap, carPaint, cyl, lathe, merge, profile, torus } from './parts.js';
import { itemGeo, wheelParts } from './items3d.js';
import { letters } from './props3d.js';

const H = Math.PI / 2, CH = '#b9bbb8', DK = '#1c1d1e', IN = '#3a332a', PALETTE = ['#7a2f26', '#3f5d3c', '#c2bba6', '#365a78', '#a88a3e', '#5b6a63', '#8d9492'];
const b = (m, w, h, d, c, p, r, bev = 0.012) => P(m, box(w, h, d, Math.min(bev, w / 2.1, h / 2.1, d / 2.1)), c, p, r);
const arch = (zc, r, y0, R) => { const a0 = Math.asin(Math.max(-1, (y0 - r) / R)); return Array.from({ length: 13 }, (_, i) => { const a = a0 + (Math.PI - 2 * a0) * i / 12; return [zc + Math.cos(a) * R, r + Math.sin(a) * R]; }); };
const slab = (m, z0, y0, z1, y1, w, t, c) => P(m, box(w, Math.hypot(z1 - z0, y1 - y0), t), c, [0, (y0 + y1) / 2, (z0 + z1) / 2], [Math.atan2(z1 - z0, y1 - y0), 0, 0]);

/*
 * Контури збоку [z, y], ніс у -z. F/R: передній і задній край; hood: верх капота спереду;
 * ws: низ лобового скла, wt: верх; rt: кінець даху; rb: низ заднього скла; belt: підвіконня; windows: бокові вікна.
 */
const SHAPE = {
  niva: { F: -1.82, R: 1.82, sill: 0.36, hood: 0.9, belt: 0.99, ws: -0.66, wt: -0.2, roof: 1.6, rt: 1.42, rb: 1.76, in: 0.2, deck: null, windows: [[[-0.44, 1.05], [0.42, 1.05], [0.42, 1.49], [-0.12, 1.49]], [[0.54, 1.05], [1.42, 1.05], [1.24, 1.49], [0.54, 1.49]]], doors: [[-0.62, 0.48]], rear: 1 },
  volga: { F: -2.32, R: 2.32, sill: 0.32, hood: 0.84, belt: 0.93, ws: -0.72, wt: -0.14, roof: 1.45, rt: 1.0, rb: 1.5, in: 0.24, deck: 0.9, windows: [[[-0.46, 0.99], [0.3, 0.99], [0.3, 1.34], [-0.04, 1.34]], [[0.4, 0.99], [1.1, 0.99], [0.92, 1.34], [0.4, 1.34]]], doors: [[-0.66, 0.35], [0.35, 1.22]], rear: 1 },
  bus: { F: -2.12, R: 2.15, sill: 0.42, hood: 1.0, belt: 1.32, ws: -2.04, wt: -1.78, roof: 2.03, rt: 2.02, rb: 2.12, in: 0.13, deck: null, windows: [[[-1.8, 1.38], [-0.88, 1.38], [-0.88, 1.84], [-1.62, 1.84]], [[-0.6, 1.4], [0.06, 1.4], [0.06, 1.82], [-0.6, 1.82]], [[0.26, 1.4], [0.96, 1.4], [0.96, 1.82], [0.26, 1.82]], [[1.14, 1.4], [1.86, 1.4], [1.86, 1.82], [1.14, 1.82]]], doors: [[-1.92, -0.76], [0.12, 1.1]], rear: 1 },
};
const cache = {};
function build(type) {
  if (cache[type]) return cache[type];
  const V = VEHICLES[type], S = SHAPE[type], w = V.wid, hw = w / 2, ax = V.base / 2, r = V.wheelR, bus = type === 'bus', A = r + 0.075, out = [], glass = [], fw = bus ? S.F + 0.24 : S.ws + 0.12;
  const narrow = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.max(0, p.getY(i) - S.belt); p.setX(i, p.getX(i) * (1 - k * S.in)); } return g; };
  const under = [...arch(ax, r, S.sill, A), ...arch(-ax, r, S.sill, A)];
  const line = [[S.F, S.sill + 0.06], [S.F - 0.0, S.hood - 0.09], [S.F + 0.06, S.hood], [S.ws, S.belt], [S.wt, S.roof - 0.03], [S.wt + 0.12, S.roof], [S.rt - 0.12, S.roof], [S.rt, S.roof - 0.04], [S.rb, S.belt], ...(S.deck ? [[S.R - 0.1, S.deck], [S.R, S.deck - 0.08]] : [[S.R, S.belt - 0.06]]), [S.R, S.sill + 0.06], [S.R - 0.06, S.sill]];
  // Боковини з вирізами під вікна й колеса
  for (const s of [-1, 1]) {
    out.push(narrow(P('paint', profile([...line, ...under, [S.F + 0.06, S.sill]], 0.05, 0.016, S.windows), '#fff', [s * (hw - 0.025), 0, 0])));
    for (const q of S.windows) { glass.push(narrow(P('glass', profile(q, 0.006, 0), '#c5d6d4', [s * (hw - 0.03), 0, 0]))); q.forEach((a, i) => { const e = q[(i + 1) % q.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]); out.push(narrow(P('matte', box(0.012, l + 0.02, 0.02), DK, [s * (hw - 0.002), (a[1] + e[1]) / 2, (a[0] + e[0]) / 2], [Math.atan2(e[0] - a[0], e[1] - a[1]), 0, 0]))); }); }
    for (const [z0, z1] of S.doors) { for (const z of [z0, z1]) { const y1 = S.belt; out.push(b('matte', 0.006, y1 - S.sill - 0.08, 0.011, '#0d0e0e', [s * (hw + 0.0005), (y1 + S.sill + 0.05) / 2, z])); } out.push(b('metal', 0.03, 0.022, 0.13, CH, [s * (hw + 0.014), S.belt - 0.12, z1 - 0.14])); }
    if (!bus) out.push(b('metal', 0.012, 0.018, S.R - S.F - 0.2, CH, [s * (hw + 0.004), S.belt - 0.2, 0])); else out.push(b('metal', 0.014, 0.02, S.R - S.F - 0.12, '#8a8d8a', [s * (hw + 0.004), S.belt - 0.06, 0]));
    out.push(P('metal', cap(0.008, 0.14), DK, [s * (hw + 0.05), S.belt + 0.04, S.windows[0][0][0] + 0.06], [0, 0, -s * 1.1]), b('matte', 0.17, 0.12, 0.035, DK, [s * (hw + 0.16), S.belt + 0.1, S.windows[0][0][0] + 0.04], [0, s * 0.15, 0], 0.03));
    for (const z of [-ax, ax]) out.push(P('matte', new THREE.TorusGeometry(A + 0.004, 0.017, 8, 28, Math.PI * 0.98), DK, [s * (hw - 0.004), r, z], [0, H, 0])); // окантовка арок
  }
  const inner = w - 0.09, chop = (pts) => profile(pts, inner, 0.02);
  // Моторний відсік, підлога, дах, корма
  out.push(P('paint', chop([[S.F + 0.01, S.sill + 0.04], [S.F + 0.01, S.hood - 0.09], [S.F + 0.07, S.hood + 0.008], [bus ? fw : S.ws, bus ? S.hood + 0.02 : S.belt + 0.01], [fw, S.belt - 0.04], [fw, S.sill], ...(bus ? [] : arch(-ax, r, S.sill, A + 0.02).filter(([z]) => z < fw - 0.02))]), '#fff'));
  if (bus) out.push(P('paint', profile([[S.F + 0.01, S.hood - 0.02], [S.ws + 0.01, S.belt + 0.05], [S.ws + 0.06, S.belt + 0.05], [S.F + 0.08, S.hood - 0.02]], inner, 0.01), '#fff'));
  if (S.deck) out.push(P('paint', chop([[S.rb - 0.3, S.sill], [S.rb - 0.3, S.belt - 0.02], [S.rb, S.belt + 0.01], [S.R - 0.1, S.deck + 0.01], [S.R - 0.01, S.deck - 0.08], [S.R - 0.01, S.sill + 0.05], ...arch(ax, r, S.sill, A + 0.02)]), '#fff'));
  else { out.push(b('paint', inner, S.belt - S.sill - 0.02, 0.05, '#fff', [0, (S.belt + S.sill) / 2, S.R - 0.03])); out.push(b('matte', 0.008, S.belt - S.sill - 0.1, 0.01, DK, [bus ? 0 : hw - 0.16, (S.belt + S.sill) / 2, S.R + 0.002])); }
  for (const s of [-1, 1]) for (const z of S.deck ? [] : [ax]) out.push(b('matte', 0.24, 0.42, A * 2, IN, [s * (hw - 0.17), 0.55, z], [0, 0, 0], 0.08));
  out.push(b('matte', w - 0.14, 0.06, (S.deck ? S.rb : S.R) - fw, '#25211c', [0, S.sill + 0.04, ((S.deck ? S.rb - 0.2 : S.R) + fw) / 2]));
  const arc = (t) => [lerp(S.wt + 0.0, S.rt, t), S.roof - 0.015 + Math.sin(t * Math.PI) * 0.035];
  out.push(narrow(P('paint', profile([...Array.from({ length: 11 }, (_, i) => arc(i / 10)), ...Array.from({ length: 11 }, (_, i) => { const [z, y] = arc(1 - i / 10); return [z, y - 0.045]; })], w - 0.05, 0.012), '#fff')));
  glass.push(narrow(slab('glass', S.ws + 0.02, S.belt + 0.01, S.wt + 0.01, S.roof - 0.045, w - 0.14, 0.006, '#c5d6d4')), narrow(slab('glass', S.rb - 0.01, S.belt + 0.01, S.rt - 0.01, S.roof - 0.05, w - 0.14, 0.006, '#c5d6d4')));
  for (const [z0, y0, z1, y1] of [[S.ws + 0.012, S.belt + 0.005, S.wt, S.roof - 0.04], [S.rb, S.belt, S.rt, S.roof - 0.045]]) { for (const s of [-1, 1]) { const q = slab('paint', z0, y0, z1, y1, 0.06, 0.03, '#fff'); q.translate(s * (hw - 0.06), 0, 0); out.push(narrow(q)); } const l = b('matte', w - 0.12, 0.022, 0.03, DK, [0, y0 + 0.012, z0]); out.push(l); }
  if (bus) { out.push(narrow(slab('paint', S.ws + 0.0, S.belt, S.wt, S.roof - 0.03, 0.05, 0.03, '#fff'))); }
  // Перед
  const zF = S.F - 0.005, yL = S.hood - (bus ? 0.12 : 0.2), xL = hw - (bus ? 0.28 : 0.22);
  if (bus) { for (const s of [-1, 1]) out.push(P('metal', cyl(0.115, 0.115, 0.05, 26), CH, [s * xL, yL, zF], [H, 0, 0])); for (let i = 0; i < 5; i++) out.push(b('matte', 0.62, 0.022, 0.02, DK, [0, yL - 0.12 + i * 0.05, zF])); }
  else { out.push(b('matte', w - 0.7, 0.2, 0.03, DK, [0, yL, zF])); const nB = type === 'volga' ? 22 : 7; for (let i = 0; i < nB; i++) out.push(type === 'volga' ? b('metal', 0.016, 0.2, 0.02, CH, [(i / (nB - 1) - 0.5) * (w - 0.76), yL, zF - 0.012]) : b('metal', w - 0.72, 0.01, 0.02, '#6d706f', [0, yL - 0.09 + i * 0.03, zF - 0.012])); for (const s of [-1, 1]) out.push(P('metal', cyl(0.108, 0.108, 0.05, 26), CH, [s * xL, yL, zF], [H, 0, 0])); }
  out.push(b('metal', w + 0.02, 0.11, 0.09, bus ? '#4d5254' : CH, [0, S.sill + 0.1, S.F - 0.06], [0, 0, 0], 0.03), b('metal', w + 0.02, 0.11, 0.09, bus ? '#4d5254' : CH, [0, S.sill + 0.1, S.R + 0.06], [0, 0, 0], 0.03));
  for (const [z, ry] of [[S.F - 0.112, Math.PI], [S.R + 0.112, 0]]) { out.push(b('matte', 0.5, 0.11, 0.008, '#d9d6c8', [0, S.sill + 0.1, z])); const n = { niva: 'ВХ 2217', volga: 'АА 1970', bus: 'СК 0469' }[type]; out.push(...letters(n, 0.07, '#1b1c1e', [0, S.sill + 0.05, 0.0]).map((g) => g.rotateY(ry).translate(0, 0, z + (ry ? -0.0 : 0.0)))); }
  for (const s of [-1, 1]) { out.push(b('matte', 0.1, 0.05, 0.02, '#c77a22', [s * xL, yL - 0.17, zF])); out.push(b('matte', 0.07, bus ? 0.2 : 0.17, 0.025, '#7a1a14', [s * (hw - 0.12), S.belt - 0.27, S.R + 0.006]), b('matte', 0.07, 0.06, 0.027, '#c77a22', [s * (hw - 0.12), S.belt - 0.14, S.R + 0.006])); }
  if (type === 'niva') out.push(b('metal', 1.2, 0.03, 0.03, DK, [0, S.roof + 0.09, 0.2]), b('metal', 1.2, 0.03, 0.03, DK, [0, S.roof + 0.09, 0.95]), ...[-0.55, 0, 0.55].map((x) => b('metal', 0.025, 0.025, 1.0, DK, [x, S.roof + 0.1, 0.58])), ...[-0.55, 0.55].flatMap((x) => [0.2, 0.95].map((z) => b('metal', 0.025, 0.09, 0.025, DK, [x, S.roof + 0.05, z]))));
  out.push(P('metal', cyl(0.025, 0.025, 0.4, 12), RU, [hw - 0.4, S.sill - 0.03, S.R - 0.1], [H, 0, 0]), ...[-ax, ax].map((z) => P('metal', cyl(0.045, 0.045, V.track, 10), DK, [0, r, z], [0, 0, H])), ...[-ax, ax].flatMap((z) => [-1, 1].map((s) => P('metal', cyl(0.12, 0.12, 0.06, 18), '#5d4a38', [s * (V.track / 2 - 0.08), r, z], [0, 0, H]))));
  if (!bus) for (const s of [-0.32, 0.2]) out.push(P('metal', cap(0.005, 0.42), DK, [s, S.belt + 0.05, S.ws + 0.0], [0.6, 0, 1.25]));
  // Салон
  const [sx, sy, sz] = V.seat, seatY = sy - 0.72, seat = (x, z) => [b('matte', 0.5, 0.16, 0.5, IN, [x, seatY + 0.02, z], [0.05, 0, 0], 0.05), b('matte', 0.48, 0.58, 0.13, IN, [x, seatY + 0.34, z + 0.27], [0.16, 0, 0], 0.05), b('matte', 0.4, seatY - S.sill, 0.4, DK, [x, (seatY + S.sill) / 2, z])], dz = sz - 0.62, dy = sy - 0.36;
  out.push(...seat(sx, sz + 0.05), ...seat(-sx, sz + 0.05)); if (type !== 'bus') out.push(b('matte', w - 0.5, 0.16, 0.5, IN, [0, seatY, 1.0 - (type === 'niva' ? 0.1 : 0)], [0, 0, 0], 0.05), b('matte', w - 0.5, 0.5, 0.13, IN, [0, seatY + 0.3, 1.25 - (type === 'niva' ? 0.1 : 0)], [0.18, 0, 0], 0.05)); else for (const s of [-1, 1]) out.push(b('matte', 0.4, 0.12, 1.9, IN, [s * 0.66, 0.92, 0.7], [0, 0, 0], 0.04));
  out.push(b('matte', w - 0.16, 0.24, 0.3, '#2a2722', [0, dy - 0.02, dz - 0.16], [0.1, 0, 0], 0.05), b('matte', 0.34, 0.12, 0.02, '#0e0f10', [sx, dy + 0.06, dz + 0.012], [-0.4, 0, 0]), ...[-0.08, 0.08].map((x) => P('matte', cyl(0.045, 0.045, 0.012, 20), '#d6d1bd', [sx + x, dy + 0.065, dz + 0.023], [H - 0.4, 0, 0])), ...[-0.08, 0.08].map((x) => P('matte', cyl(0.036, 0.036, 0.013, 20), '#17191a', [sx + x, dy + 0.065, dz + 0.0235], [H - 0.4, 0, 0])), ...[-0.08, 0.08].map((x) => b('matte', 0.004, 0.034, 0.002, '#e0532f', [sx + x - 0.008, dy + 0.071, dz + 0.029], [-0.4, 0, 0.6])), P('metal', cap(0.012, 0.28), DK, [0, S.sill + 0.24, dz + 0.25], [-0.2, 0, 0]), P('matte', ball(0.028), DK, [0, S.sill + 0.4, dz + 0.22]));
  const lamps = merge([-1, 1].map((s) => P('matte', ball(0.095, 3), '#fff', [s * xL, yL, zF - 0.012], [0, 0, 0], [1, 1, 0.35]))), tail = merge([-1, 1].map((s) => P('matte', box(0.072, 0.09, 0.03), '#fff', [s * (hw - 0.12), S.belt - 0.29, S.R + 0.008])));
  const rim = merge([P('matte', torus(0.19, 0.0135, 30), '#17181a'), ...[0.5, 2.64, H * 3].map((a) => b('metal', 0.17, 0.02, 0.012, '#3b3d3e', [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], [0, 0, a])), P('matte', cyl(0.045, 0.05, 0.03, 18), '#17181a', [0, 0, 0], [H, 0, 0])]);
  return (cache[type] = { body: merge(out), glass: merge(glass), lamps, tail, rim, rimAt: [sx, dy + 0.06, dz + 0.17], wheel: merge(wheelParts(r, 0.2)), spare: null, lampAt: [xL, yL, zF] });
}
const RU = '#5d3a26';
const glassMat = new THREE.MeshStandardMaterial({ color: '#a9c0bd', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
const lampOff = new THREE.MeshStandardMaterial({ color: '#cfd2c8', roughness: 0.15, metalness: 0.3 }), lampOn = new THREE.MeshBasicMaterial({ color: '#fff3cf', toneMapped: false }), tailOff = new THREE.MeshStandardMaterial({ color: '#7a1a14', roughness: 0.3 }), tailOn = new THREE.MeshBasicMaterial({ color: '#ff3a22', toneMapped: false });

export function carModel(v) {
  const G = build(v.type), V = VEHICLES[v.type], root = new THREE.Group(), body = new THREE.Group(), color = PALETTE[Math.floor(v.color * PALETTE.length) % PALETTE.length]; root.rotation.order = 'YXZ'; root.add(body);
  const paint = carPaint(color, 0.3), M = [...MATS]; M[5] = paint;
  const add = (g, m, sh = true) => { const q = new THREE.Mesh(g, m); q.castShadow = sh; q.receiveShadow = true; body.add(q); return q; };
  add(G.body, M); const glass = add(G.glass, glassMat, false); glass.renderOrder = 2; const lamps = add(G.lamps, lampOff, false), tail = add(G.tail, tailOff, false), rim = new THREE.Group(); rim.position.set(...G.rimAt); rim.rotation.x = -0.55; const rimMesh = new THREE.Mesh(G.rim, MATS); rim.add(rimMesh); body.add(rim);
  const wheels = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => { const g = new THREE.Group(), q = new THREE.Mesh(G.wheel, MATS); q.castShadow = true; g.position.set(x * V.track / 2, V.wheelR, z * V.base / 2); g.add(q); root.add(g); return g; });
  return { root, body, glass, lamps, tail, rim: rimMesh, wheels, paint, lampAt: G.lampAt };
}

export class CarView {
  constructor(scene) { this.scene = scene; this.map = new Map(); this.light = new THREE.SpotLight('#fff0cc', 0, 90, 0.52, 0.6, 0.7); scene.add(this.light, this.light.target); for (const t of Object.keys(VEHICLES)) build(t); }
  update(world, cam, dt, pos = null, mineUid = null, inside = false) {
    let lit = null, best = 80;
    for (const v of world.vehicles) {
      let m = this.map.get(v.uid); if (m && m.type !== v.type) { this.scene.remove(m.root); m = null; }
      if (!m) { m = carModel(v); m.type = v.type; this.map.set(v.uid, m); this.scene.add(m.root); }
      const d = Math.hypot(v.x - cam.x, v.z - cam.z); m.root.visible = d < 260; if (!m.root.visible) continue;
      const mine = v.uid === mineUid, P0 = mine && pos ? pos : v;
      m.root.position.set(P0.x, P0.y, P0.z); m.root.rotation.set(v.pitch, v.yaw, v.roll);
      // Крен кузова в поворотах і дрижання двигуна
      const lean = Math.max(-1, Math.min(1, v.steer * v.speed * 0.18)), run = v.driver !== null && v.fuel > 0 ? 1 : 0, k = Math.min(1, dt * 7); m.lean = lerp(m.lean ?? 0, lean, k); m.squat = lerp(m.squat ?? 0, (v.throttle ?? 0) * 0.012, k);
      m.body.rotation.set(m.squat, 0, m.lean * 0.045); m.body.position.y = run * Math.sin(performance.now() * 0.09) * 0.0016;
      m.glass.visible = !(mine && inside); const flat = [1, 2, 3, 4].map((i) => !v.att[`wheel${i}`]); m.wheels.forEach((w, i) => { w.visible = !flat[i]; w.rotation.set(-v.spin, 0, 0); w.rotation.order = 'YXZ'; if (i < 2) w.rotation.y = -v.steer; });
      m.rim.rotation.z = -v.steer * 2.6; m.lamps.material = v.lights ? lampOn : lampOff; m.tail.material = v.lights || (mine && v.throttle < 0) ? tailOn : tailOff; m.paint.userData.rust = m.paint.userData.rust ?? 0;
      if (v.lights && d < best) { best = mine ? -1 : d; lit = m; }
    }
    this.light.intensity = lit ? 34 : 0; if (lit) { lit.root.updateMatrixWorld(); this.light.position.copy(lit.root.localToWorld(new THREE.Vector3(0, lit.lampAt[1] + 0.05, lit.lampAt[2] - 0.05))); this.light.target.position.copy(lit.root.localToWorld(new THREE.Vector3(0, lit.lampAt[1] - 1.1, lit.lampAt[2] - 16))); }
  }
  get(uid) { return this.map.get(uid); }
  clear() { for (const m of this.map.values()) this.scene.remove(m.root); this.map.clear(); }
}
/** Іржавий кістяк для декорацій. */
export const wreckGeo = () => { const g = build('volga').body.clone(); g.translate(0, -0.2, 0); return g; };
export const wreckMats = () => { const M = [...MATS]; M[5] = carPaint('#6e6a5c', 0.62); return M; };
export { itemGeo };
