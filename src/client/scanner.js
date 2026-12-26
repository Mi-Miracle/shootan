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
export function drawScan(p, on, t) { if (!tex || !['seeker', 'oracle'].includes(p.gear.carry?.item) || t - last < 0.07 && t > last) return; last = t; paint(p, t); }
