import * as THREE from 'three';
import { inPocket } from '../sim/breachdata.js';
import { RIFTS } from '../sim/rift.js';
import { pathTo } from '../sim/scanpath.js';

/*
 * Екран приладів: один на всіх, малюється лише коли прилад у руках. p.scan рахує listen() у scanners.js (сканери Сердець) або stepMeters() («Призма»).
 * «Флюгер»: стрілка до Серця. «Штурман»: мінікарта, угорі те, що перед гравцем: стіни й вода довкола, стежка (scanpath.js) і зсуви червоним.
 */
const N = 192, FINE = 2, VIEW = 62, INK = '#bfeaff', WALL = '#4d6f80', HOT = '#ff6a3c', GOLD = '#ffd76a'; // N: у яких одиницях малюємо, FINE: у скільки разів полотно дрібніше; VIEW: метрів до краю мінікарти
const WORD = { heart: 'СЕРЦЕ', gate: 'РОЗЛОМ', exit: 'ВИХІД', memo: 'КАМІНЬ' }, metres = (d) => (d < 1000 ? `${Math.round(d)} м` : `${(d / 1000).toFixed(1).replace('.', ',')} км`);
let c = null, g = null, tex = null, last = 0, way = null;
export function scanTex() {
  if (tex) return tex; c = document.createElement('canvas'); c.width = c.height = N * FINE; g = c.getContext('2d'); g.scale(FINE, FINE); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; paint(null, 0); return tex;
}
const text = (s, x, y, size, color, align = 'left') => { g.font = `bold ${size}px "Arial Narrow", Arial, sans-serif`; g.textAlign = align; g.lineWidth = 4; g.strokeStyle = '#06131a'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); };
function paint(p, t, map) {
  const id = p?.gear?.carry?.item; if (id === 'spectro') return field(p, t); g.fillStyle = '#06131a'; g.fillRect(0, 0, N, N); if (id === 'helm') chart(p, t, map); else dial(p, t); tex.needsUpdate = true;
}
/** «Флюгер»: стрілка й поділки, що показують силу відлуння. */
function dial(p, t) {
  const m = N / 2, G = p?.scan?.goal; g.strokeStyle = '#23485a'; g.lineWidth = 2; g.beginPath(); g.arc(m, 84, 72, 0, 7); g.stroke(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = i % 6 ? 66 : 58; g.beginPath(); g.moveTo(m + Math.sin(a) * r, 84 - Math.cos(a) * r); g.lineTo(m + Math.sin(a) * 72, 84 - Math.cos(a) * 72); g.stroke(); }
  const a = G ? turn(p, G) + Math.sin(t * 9) * 0.025 : t * 0.9; g.save(); g.translate(m, 84); g.rotate(a); g.fillStyle = G ? INK : '#2b4c5a'; g.beginPath(); g.moveTo(0, -56); g.lineTo(20, 26); g.lineTo(0, 12); g.lineTo(-20, 26); g.fill(); g.restore();
  const k = G ? Math.ceil(Math.max(0.05, p.hum) * 8) : 0; for (let i = 0; i < 8; i++) { g.fillStyle = i < k ? (i > 5 ? GOLD : INK) : '#173240'; g.fillRect(6 + i * 10.5, 184 - 6 - i * 1.6, 8, 6 + i * 1.6); } text(G ? WORD[G.kind] : 'ТИША', N - 6, 184, 19, G ? INK : '#4d6f80', 'right');
}
/** Кут до точки відносно погляду: 0 просто попереду, додатний праворуч. */
const turn = (p, o) => { const dx = o.x - p.x, dz = o.z - p.z, s = Math.sin(p.yaw), k = Math.cos(p.yaw); return Math.atan2(dx * k - dz * s, -(dx * s + dz * k)); };
/** Стежку шукаємо заново, коли ціль, зсуви чи сам гравець не там, де були. */
function trail(p, t, map) {
  const G = p.scan.goal; if (!G || !map) return (way = null); const sig = p.scan.list.filter((a) => !a.still).length, off = way ? Math.min(...way.path.map((q, i) => (i ? apart(p, way.path[i - 1], q) : Infinity))) : Infinity;
  if (!way || t < way.t || off > 5 || way.sig !== sig || Math.hypot(way.x - G.x, way.z - G.z) > 3 || t - way.t > 8) way = { t, sig, x: G.x, z: G.z, path: pathTo(map, p, G, p.scan.list, inPocket(p.x)) };
  let n = 1, best = Infinity; way.path.forEach((q, i) => { const d = i ? apart(p, way.path[i - 1], q) : Infinity; if (d < best) { best = d; n = i; } }); return [[p.x, p.z], ...way.path.slice(n)];
}
const apart = (p, a, b) => { const x = b[0] - a[0], z = b[1] - a[1], k = Math.max(0, Math.min(1, ((p.x - a[0]) * x + (p.z - a[1]) * z) / (x * x + z * z || 1))); return Math.hypot(a[0] + x * k - p.x, a[1] + z * k - p.z); };
/** «Штурман»: мінікарта. */
function chart(p, t, map) {
  const S = p.scan, m = N / 2, k = m / VIEW; if (!S) { text('ТИША', m, m, 24, '#4d6f80', 'center'); return; }
  g.save(); g.translate(m, m); g.scale(k, k); g.rotate(p.yaw); g.translate(-p.x, -p.z); const R = VIEW * 1.45; // далі малюємо просто в метрах світу
  if (map) {
    g.fillStyle = '#0d3347'; const x0 = Math.floor((p.x - R) / 6) * 6, z0 = Math.floor((p.z - R) / 6) * 6; for (let x = x0; x < p.x + R; x += 6) for (let z = z0; z < p.z + R; z += 6) if (map.terrain.height(x + 3, z + 3) < 0.3) g.fillRect(x - 0.1, z - 0.1, 6.2, 6.2);
    g.fillStyle = WALL; for (const o of map.col.near(p.x, p.z, R)) { if (o.leaf || o.maxY < p.y + 0.9 || o.minY > p.y + 2.2 || (o.cyl && o.r < 0.6)) continue; if (o.cyl) { g.beginPath(); g.arc(o.x, o.z, o.r, 0, 7); g.fill(); } else g.fillRect(o.minX - 0.15, o.minZ - 0.15, o.maxX - o.minX + 0.3, o.maxZ - o.minZ + 0.3); }
  }
  for (const a of S.list) { g.globalAlpha = a.still ? 0.25 : 0.4 + 0.12 * Math.sin(t * 5 + a.x); g.fillStyle = HOT; g.beginPath(); g.arc(a.x, a.z, a.r, 0, 7); g.fill(); g.globalAlpha = a.still ? 0.4 : 1; g.strokeStyle = HOT; g.lineWidth = 0.9; g.stroke(); } g.globalAlpha = 1;
  const l = trail(p, t, map); if (l) { g.strokeStyle = GOLD; g.lineWidth = 1.5; g.lineJoin = g.lineCap = 'round'; g.setLineDash([3, 3.4]); g.lineDashOffset = -t * 5; g.beginPath(); l.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); g.setLineDash([]); } g.restore();
  const G = S.goal; if (G) { // сама ціль, а як вона далі за край, то позначка на краю в її бік
    const d = Math.hypot(G.x - p.x, G.z - p.z), a = turn(p, G), r = Math.min(d * k, m - 15), x = m + Math.sin(a) * r, y = m - Math.cos(a) * r, b = 7 + Math.sin(t * 6) * 1.5; g.fillStyle = G.kind === 'exit' ? '#8dffb0' : '#7fd4ff'; g.strokeStyle = '#06131a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - b * 1.4); g.lineTo(x + b, y); g.lineTo(x, y + b * 1.4); g.lineTo(x - b, y); g.closePath(); g.stroke(); g.fill();
    text(WORD[G.kind], 6, 20, 18, INK); text(metres(d), N - 6, 20, 18, INK, 'right');
  } else text('ТИША', 6, 20, 18, '#4d6f80');
  g.fillStyle = '#fff'; g.strokeStyle = '#06131a'; g.lineWidth = 2; g.beginPath(); g.moveTo(m, m - 9); g.lineTo(m + 6, m + 7); g.lineTo(m, m + 3); g.lineTo(m - 6, m + 7); g.closePath(); g.stroke(); g.fill();
  let near = null, best = Infinity; for (const a of S.list) { const d = Math.max(0, Math.hypot(a.x - p.x, a.z - p.z) - a.r); if (!a.still && Math.abs(turn(p, a)) < 1.05 && d < best) { best = d; near = a; } } // пастка попереду
  if (near) { const close = best < 7; if (close && Math.sin(t * 12) > 0) { g.strokeStyle = HOT; g.lineWidth = 7; g.strokeRect(3, 3, N - 6, N - 6); } text(`${RIFTS[near.kind].name} ${metres(best)}`, m, N - 9, 18, HOT, 'center'); }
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
export function drawScan(p, on, t, map) { if (!tex || !['vane', 'helm', 'spectro'].includes(p.gear.carry?.item) || t - last < 0.07 && t > last) return; last = t; paint(p, t, map); }
