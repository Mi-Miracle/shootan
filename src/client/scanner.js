import * as THREE from 'three';

/*
 * Екран детекторів: один на всіх, малюється лише коли детектор у руках. p.scan рахує listen() у rift.js:
 * знахідки (find) показано крапками, рідкісні ромбами, самі зсуви (бачить тільки «Око») кільцями. Угорі те, що перед гравцем.
 */
const N = 192, INK = '#7dff9a', DIM = '#1d5a33', HOT = '#ffb24a';
let c = null, g = null, tex = null, last = 0;
export function scanTex() {
  if (tex) return tex; c = document.createElement('canvas'); c.width = c.height = N; g = c.getContext('2d'); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; paint(null, 0); return tex;
}
function paint(p, t) {
  if (p?.gear?.carry?.item === 'spectro') return field(p, t);
  const m = N / 2, R = m - 10, S = p?.scan; g.fillStyle = '#07140c'; g.fillRect(0, 0, N, N); g.lineWidth = 1.5; g.strokeStyle = DIM; for (const k of [1 / 3, 2 / 3, 1]) { g.beginPath(); g.arc(m, m, R * k, 0, 7); g.stroke(); }
  g.beginPath(); g.moveTo(m, m - R); g.lineTo(m, m + R); g.moveTo(m - R, m); g.lineTo(m + R, m); g.stroke();
  const a = (t * 1.7) % 6.283; for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(90,255,140,${0.3 * (1 - i / 14)})`; g.beginPath(); g.moveTo(m, m); g.lineTo(m + Math.sin(a - i * 0.05) * R, m - Math.cos(a - i * 0.05) * R); g.stroke(); }
  let near = null; if (S) for (const o of S.list) {
    const dx = o.x - p.x, dz = o.z - p.z, s = Math.sin(p.yaw), k = Math.cos(p.yaw), x = (dx * k - dz * s) / S.hear * R, y = (dx * s + dz * k) / S.hear * R, d = Math.hypot(dx, dz); if (d > S.hear + (o.r ?? 0)) continue;
    if (!o.find) { g.strokeStyle = o.still ? DIM : HOT; g.lineWidth = 2; g.beginPath(); g.arc(m + x, m + y, Math.max(5, o.r / S.hear * R), 0, 7); g.stroke(); continue; }
    near = Math.min(near ?? 1e9, d); g.fillStyle = INK; g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 7); g.beginPath(); if (o.rare) { g.moveTo(m + x, m + y - 9); g.lineTo(m + x + 8, m + y); g.lineTo(m + x, m + y + 9); g.lineTo(m + x - 8, m + y); } else g.arc(m + x, m + y, 6, 0, 7); g.fill(); g.globalAlpha = 1;
  }
  g.fillStyle = INK; g.beginPath(); g.moveTo(m, m - 7); g.lineTo(m + 5, m + 6); g.lineTo(m - 5, m + 6); g.fill(); g.font = 'bold 21px monospace'; g.textAlign = 'right'; g.fillText(near === null ? '--' : `${near.toFixed(near < 10 ? 1 : 0)}м`, N - 6, N - 8); tex.needsUpdate = true;
}
const heat = (v) => (v > 0.35 ? '#ff5a3a' : v > 0.15 ? '#ffb24a' : v > 0.04 ? '#d8e05a' : INK);
/** «Призма»: гарячі плями довкола плямами світла, мутанти хрестиками, унизу фон тут. */
function field(p, t) {
  const m = N / 2, R = m - 10, S = p.scan?.rad ? p.scan : { hear: 90, list: [], field: p.field }, s = Math.sin(p.yaw), k = Math.cos(p.yaw); if (!p.gear.carry.on) { g.fillStyle = '#080b0d'; g.fillRect(0, 0, N, N); tex.needsUpdate = true; return; } g.fillStyle = '#0a1016'; g.fillRect(0, 0, N, N); g.save(); g.beginPath(); g.arc(m, m, R, 0, 7); g.clip(); g.fillStyle = '#101c26'; g.fillRect(0, 0, N, N);
  for (const o of S.list) {
    const dx = o.x - p.x, dz = o.z - p.z, x = m + (dx * k - dz * s) / S.hear * R, y = m + (dx * s + dz * k) / S.hear * R;
    if (o.beast) { g.strokeStyle = '#ff7ad8'; g.lineWidth = 3; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6); g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); g.globalAlpha = 1; continue; }
    const q = Math.max(6, o.r / S.hear * R), G = g.createRadialGradient(x, y, 0, x, y, q); G.addColorStop(0, heat(o.hot)); G.addColorStop(0.55, `${heat(o.hot)}88`); G.addColorStop(1, `${heat(o.hot)}00`); g.fillStyle = G; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill();
  }
  g.restore(); g.strokeStyle = '#3f6a84'; g.lineWidth = 1.5; for (const q of [1 / 3, 2 / 3, 1]) { g.beginPath(); g.arc(m, m, R * q, 0, 7); g.stroke(); }
  g.fillStyle = '#dff2ff'; g.beginPath(); g.moveTo(m, m - 8); g.lineTo(m + 5, m + 6); g.lineTo(m - 5, m + 6); g.fill();
  const v = S.field ?? 0; g.fillStyle = '#0a1016'; g.fillRect(0, N - 26, N, 26); g.fillStyle = heat(v); g.font = 'bold 21px monospace'; g.textAlign = 'left'; g.fillText(v < 0.005 ? 'ЧИСТО' : `ФОН ${Math.round(v * 100)}`, 8, N - 6); g.fillRect(N - 74, N - 19, Math.min(66, v * 90), 12); tex.needsUpdate = true;
}
export function drawScan(p, on, t) { if (!tex || !['seeker', 'oracle', 'spectro'].includes(p.gear.carry?.item) || t - last < 0.07 && t > last) return; last = t; paint(p, t); }
