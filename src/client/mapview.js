// Паперова мапа: розгортається за згинами, коліщатко наближає, миша тягне, подвійний клік ставить позначку.
// Без компаса видно лише приблизне місце, обведене олівцем.
import { POND, RIVERS, redness, woods } from '../sim/geography.js';
import { havensOf } from '../sim/haven.js';
import { hash2 } from '../sim/rng.js';

const FOLDS = 6, EDGE = 20, N = 1600, LET = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩ';
const BIG = { panel: '#6b665c', hall: '#7a5b3f', store: '#3f5d7a', culture: '#7a3f35', reactor: '#4a4c50', sarcophagus: '#4a4038', turbines: '#4a4c50', works: '#5c5147', pool: '#3f6d7a', church: '#8a6a2a', duga: '#333', cooling: '#55534c', wheel: '#b3861c', wagon: '#5b3a2c' };
export class MapView {
  constructor(root, map, island) {
    this.S = map.cfg.size; this.H = this.S / 2; this.Q = map.zone ? 1000 : 100; this.K = N / this.S; this.key = map.zone ? 'shutan-marks-zone' : 'shutan-marks';
    root.insertAdjacentHTML('beforeend', `<div class="mapv" id="map" hidden><div class="sheet"><canvas></canvas><div class="folds"></div><aside><h2>${map.zone ? 'Чорнобильська зона' : 'Острів'}</h2><p id="m-pos"></p><ul><li id="m-me"><i class="me"></i><span>ти</span></li><li><i class="car"></i>твій автомобіль</li><li><i class="well"></i>криниця</li><li><i class="gas"></i>пальне</li><li><i class="hv"></i>безпечна зона</li><li><i class="mk"></i>позначка</li></ul><p>Коліщатко наближає, миша тягне. Подвійний клік ставить або знімає позначку. Квадрат: ${map.zone ? '1 км' : '100 м'}.</p><button id="m-c">До мене</button><button id="m-x">Прибрати позначки</button></aside></div><div class="leaves"></div></div>`);
    this.el = root.querySelector('#map'); this.cv = this.el.querySelector('canvas'); this.sheet = this.el.querySelector('.sheet'); this.leaves = this.el.querySelector('.leaves'); this.W = 1; this.T = 1; this.g = this.cv.getContext('2d'); this.map = map; this.pos = root.querySelector('#m-pos'); this.z = 1; this.c = [0, 0]; this.marks = []; try { this.marks = JSON.parse(localStorage.getItem(this.key)) ?? []; } catch { /* немає */ }
    this.base = map.zone ? this.paintZone(map) : this.paint(map, island); let d = null;
    this.cv.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { d = null; });
    addEventListener('pointermove', (e) => { if (this.el.hidden) return; if (d) { this.c[0] -= (e.clientX - d[0]) / this.s; this.c[1] -= (e.clientY - d[1]) / this.s; d = [e.clientX, e.clientY]; this.clamp(); } this.mouse = this.world(e); });
    this.cv.addEventListener('wheel', (e) => { const a = this.world(e); this.z = Math.max(1, Math.min(map.zone ? 90 : 9, this.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); this.scale(); const b = this.world(e); this.c[0] += a[0] - b[0]; this.c[1] += a[1] - b[1]; this.clamp(); });
    this.cv.addEventListener('dblclick', (e) => { const p = this.world(e); if (this.warp?.(...p)) return; const i = this.marks.findIndex((m) => Math.hypot(m[0] - p[0], m[1] - p[1]) < 14 / this.s); if (i >= 0) this.marks.splice(i, 1); else if (Math.abs(p[0]) < this.H && Math.abs(p[1]) < this.H) this.marks.push(p.map(Math.round)); this.save(); });
    root.querySelector('#m-c').onclick = () => { const R = this.sure === false ? (map.zone ? 260 : 45) : 1; this.c = [Math.round(this.me.x / R) * R, Math.round(this.me.z / R) * R]; this.z = Math.max(this.z, map.zone ? 14 : 3); this.scale(); this.clamp(); }; root.querySelector('#m-x').onclick = () => { this.marks = []; this.save(); };
  }
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.marks)); } catch { /* недоступно */ } }
  show(v) { this.el.hidden = !v; if (v) { this.fit(); this.z = 1; this.scale(); this.c = [-Math.max(0, Math.min(138, (this.W - this.T) / 2)) / this.s, 0]; this.fresh = true; } else { this.leaves.innerHTML = ''; this.el.classList.remove('folding'); } }
  fit() { this.W = this.cv.width = Math.max(1, this.sheet.clientWidth - EDGE * 2); this.T = this.cv.height = Math.max(1, this.sheet.clientHeight - EDGE * 2); }
  /** Розгортає аркуш гармошкою: шість смуг, кожна висить на попередній. */
  unfold() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const w = this.sheet.clientWidth / FOLDS, h = this.sheet.clientHeight, k = 0.5; let host = this.leaves; host.innerHTML = ''; this.el.classList.add('folding');
    for (let i = 0; i < FOLDS; i++) {
      const p = document.createElement('div'), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); g.fillStyle = '#e4d8b4'; g.fillRect(0, 0, c.width, c.height); g.drawImage(this.cv, (EDGE - i * w) * k, EDGE * k, this.W * k, this.T * k);
      p.className = 'leaf'; Object.assign(p.style, { width: `${w}px`, height: `${h}px`, left: i ? `${w}px` : '0' }); p.style.setProperty('--a', `${i ? (i % 2 ? 172 : -172) : 0}deg`); p.append(c); host.append(p); host = p;
    }
    clearTimeout(this.timer); this.timer = setTimeout(() => { this.leaves.innerHTML = ''; this.el.classList.remove('folding'); }, 720);
  }
  scale() { this.s = Math.min(this.W, this.T) / this.S * this.z; }
  clamp() { this.c = this.c.map((v) => Math.max(-this.H, Math.min(this.H, v))); }
  world(e) { const b = this.cv.getBoundingClientRect(); return [(e.clientX - b.left - this.W / 2) / this.s + this.c[0], (e.clientY - b.top - this.T / 2) / this.s + this.c[1]]; }
  square(x, z) { const i = Math.floor((x + this.H) / this.Q), j = Math.floor((z + this.H) / this.Q), n = Math.ceil(this.S / this.Q); return i < 0 || j < 0 || i >= n || j >= n ? 'за межами' : `${LET[i]}${j + 1}`; }
  /** Основа великої мапи: ліси, вода, рельєф. Дороги й будинки домальовує draw, щоб були чіткі на будь-якому збільшенні. */
  paintZone(map) {
    const c = document.createElement('canvas'), n = 1024, m = 257, H = map.terrain.rough(m), k = this.S / n; c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), D = im.data;
    const at = (x, y) => { const X = Math.min(m - 1.001, x / n * (m - 1)), Y = Math.min(m - 1.001, y / n * (m - 1)), i = X | 0, j = Y | 0, a = X - i, b = Y - j, q = j * m + i; return (H[q] * (1 - a) + H[q + 1] * a) * (1 - b) + (H[q + m] * (1 - a) + H[q + m + 1] * a) * b; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, X = (x + 0.5) * k - this.H, Z = (y + 0.5) * k - this.H, h = at(x, y), l = Math.max(-26, Math.min(22, (h - at(Math.max(0, x - 2), Math.max(0, y - 2))) * 7)), f = woods(X, Z), r = redness(X, Z);
      D[i] = 214 - f * 46 + r * 34 + l; D[i + 1] = 206 - f * 18 - r * 44 + l; D[i + 2] = 172 - f * 44 - r * 28 + l; D[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  }
  // Річки, дороги, забудова: лише те, що потрапляє у вікно
  drawZone(g, X, Y, s, W, Ht) {
    const line = (pts) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.stroke(); }, seen = (x, z, r) => X(x) > -r * s && X(x) < W + r * s && Y(z) > -r * s && Y(z) < Ht + r * s; g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#8fa9ad'; for (const r of RIVERS) { g.lineWidth = Math.max(1.4, r.w * 2 * s); line(r.line ?? r.pts); } g.lineWidth = POND.w * 2 * s; line([POND.a, POND.b]);
    for (const [out, col] of [[2.4, '#6b5a40'], [0, null]]) for (const r of this.map.roads) { if (r.street && this.z < 3) continue; if (r.kind === 'rail') { if (out) { g.lineWidth = Math.max(1, 2.4 * s); g.strokeStyle = '#3c3830'; line(r.pts); } continue; } const w = Math.max(r.street ? 0.8 : r.kind === 'asphalt' ? 2.2 : 1.1, r.w * 2 * s); g.lineWidth = w + (r.street && this.z < 8 ? 0 : out); g.strokeStyle = col ?? (r.kind === 'dirt' ? '#d8c79a' : r.street ? '#efe6c8' : '#e6c27a'); line(r.pts); }
    if (this.z > 2.5) for (const b of this.map.plan.structs) { if (!seen(b.x, b.z, 260) || b.type === 'bridge') continue; if (b.type === 'pylon') { if (this.z > 6) { g.fillStyle = '#555'; g.fillRect(X(b.x) - 1.5, Y(b.z) - 1.5, 3, 3); } continue; } if (b.w < 7 && this.z < 14) continue; g.fillStyle = BIG[b.type] ?? '#5a3a2c'; const w = Math.max(1.6, b.w * s), d = Math.max(1.6, b.d * s); if (['cooling', 'stack', 'wheel'].includes(b.type)) { g.beginPath(); g.arc(X(b.x), Y(b.z), w / 2, 0, 7); g.fill(); } else g.fillRect(X(b.x) - w / 2, Y(b.z) - d / 2, w, d); }
  }
  paint(map, island) {
    const K = this.K, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), T = map.terrain, H = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = T.height(x / K - 500, y / K - 500);
    g.drawImage(island, 0, 0, N, N); const im = g.getImageData(0, 0, N, N), D = im.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = y * N + x, i = p * 4, h = H[p]; if (h < 0) { const s = h > -0.6 ? 0.74 : h > -2.5 ? 1.06 : 1; D[i] = 150 * s; D[i + 1] = 172 * s; D[i + 2] = 174 * s; continue; }
      const a = H[Math.max(0, p - 2 - N * 2)], r = H[Math.min(N * N - 1, p + 1)], b = H[Math.min(N * N - 1, p + N)], f = Math.floor(h / 4), line = f !== Math.floor(r / 4) || f !== Math.floor(b / 4) ? (f % 5 ? -16 : -34) : 0, l = Math.max(-34, Math.min(30, (h - a) * 20));
      D[i] = D[i] * 0.34 + 146 + l + line; D[i + 1] = D[i + 1] * 0.36 + 136 + l + line; D[i + 2] = D[i + 2] * 0.3 + 112 + l + line;
    }
    g.putImageData(im, 0, 0); const X = (v) => (v + 500) * K;
    g.lineCap = g.lineJoin = 'round'; for (const [w, s] of [[2.2, '#6b5a40'], [0, '#e8dcb6']]) for (const r of map.roads) { g.lineWidth = r.w * 1.9 + w; g.strokeStyle = s; g.beginPath(); r.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), X(p[1]))); g.stroke(); }
    for (const t of map.trees) { g.fillStyle = t.type === 'pine' ? 'rgba(52,78,44,.55)' : 'rgba(110,124,56,.5)'; g.beginPath(); g.arc(X(t.x), X(t.z), 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(95,92,86,.8)'; for (const r of map.rocks) { g.beginPath(); g.arc(X(r.x), X(r.z), 1.6 * r.s, 0, 7); g.fill(); }
    for (const b of map.buildings) { if (b.fence) { g.strokeStyle = '#5b4d3d'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(b.fence.x0), X(b.fence.z0)); g.lineTo(X(b.fence.x1), X(b.fence.z1)); g.stroke(); } if (b.inside) { const o = b.inside; g.fillStyle = { barracks: '#4d5540', hangar: '#4d5540', shop: '#3f5d7a', garage: '#5c5147' }[b.type] ?? '#5a3a2c'; g.fillRect(X(o.minX), X(o.minZ), (o.maxX - o.minX) * K, (o.maxZ - o.minZ) * K); g.strokeStyle = '#2b2018'; g.lineWidth = 1; g.strokeRect(X(o.minX), X(o.minZ), (o.maxX - o.minX) * K, (o.maxZ - o.minZ) * K); } }
    return c;
  }
  /** exact: є компас, тож місце й напрямок точні. */
  draw(me, car, exact = true) {
    this.me = me; const g = this.g, s = this.s, W = this.W, Ht = this.T, X = (x) => (x - this.c[0]) * s + W / 2, Y = (z) => (z - this.c[1]) * s + Ht / 2, font = (n, w = 600) => { g.font = `${w} ${n}px Bahnschrift, "Arial Narrow", sans-serif`; };
    if (Math.abs(this.sheet.clientWidth - EDGE * 2 - W) > 1 || Math.abs(this.sheet.clientHeight - EDGE * 2 - Ht) > 1) { this.fit(); this.scale(); return this.draw(me, car, exact); }
    g.fillStyle = this.map.zone ? '#d8cda8' : '#96acae'; g.fillRect(0, 0, W, Ht); g.imageSmoothingQuality = 'high'; g.drawImage(this.base, X(-this.H), Y(-this.H), this.S * s, this.S * s); if (this.map.zone) this.drawZone(g, X, Y, s, W, Ht);
    g.lineWidth = 1; g.strokeStyle = 'rgba(40,36,26,.3)'; g.beginPath(); const h = this.H, q = this.Q, cells = Math.ceil(this.S / q); for (let i = 0; i <= cells; i++) { const v = Math.min(h, -h + i * q); g.moveTo(X(v), Y(-h)); g.lineTo(X(v), Y(h)); g.moveTo(X(-h), Y(v)); g.lineTo(X(h), Y(v)); } g.stroke();
    font(14); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(35,31,22,.8)'; for (let i = 0; i < Math.floor(this.S / q); i++) { g.fillText(LET[i], X(-h + (i + 0.5) * q), Math.max(14, Y(-h) + 12)); g.fillText(i + 1, Math.max(14, X(-h) + 12), Y(-h + (i + 0.5) * q)); }
    const dot = (x, z, r, c) => { g.fillStyle = c; g.strokeStyle = '#f3ecd6'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(x), Y(z), r, 0, 7); g.fill(); g.stroke(); }; const big = this.map.zone; for (const w of big ? (this.z > 10 ? this.map.plan.wells : []) : this.map.wells) dot(w.x, w.z, 4.5, '#2f6da8'); for (const p of big ? this.map.plan.structs.filter((b) => b.type === 'canopy') : this.map.pumps.slice(0, 1)) dot(p.x, p.z, 5.5, '#c27a1c');
    font(Math.min(24, (big ? 12 : 14) + this.z * (big ? 1 : 2))); g.lineWidth = 4; g.strokeStyle = 'rgba(236,228,204,.92)'; g.fillStyle = '#241f17'; const busy = [], rank = ['city', 'npp', 'town', 'duga', 'village', 'redforest']; // назви не лізуть одна на одну: спершу важливіші
    for (const p of big ? [...this.map.places].sort((a, b) => (rank.indexOf(a.kind) + 9) % 9 - (rank.indexOf(b.kind) + 9) % 9) : this.map.places) if (p.name) { const y = Y(p.z - p.r * 0.72), x = X(p.x), w = g.measureText(p.name).width / 2 + 5; if (big) { if (busy.some((q) => Math.abs(q[0] - x) < q[2] + w && Math.abs(q[1] - y) < 18)) continue; busy.push([x, y, w]); } g.strokeText(p.name, X(p.x), y); g.fillText(p.name, X(p.x), y); }
    for (const h of havensOf(this.map)) { const x = X(h.x), y = Y(h.z); g.fillStyle = 'rgba(63,122,74,.2)'; g.strokeStyle = '#2f6239'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, Math.max(7, h.r * s), 0, 7); g.fill(); g.stroke(); g.fillStyle = '#2f6239'; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 8, y - 5.5); g.quadraticCurveTo(x + 8, y + 5, x, y + 9); g.quadraticCurveTo(x - 8, y + 5, x - 8, y - 5.5); g.closePath(); g.fill(); g.strokeStyle = '#f3ecd6'; g.stroke(); } // безпечні зони
    for (const s of me.stashes ?? []) { const x = X(s.x), y = Y(s.z); for (const [c, w] of [['#f3ecd6', 7], ['#a3271c', 3.5]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 6); g.moveTo(x + 6, y - 8); g.lineTo(x - 7, y + 7); g.stroke(); } }
    for (const m of this.marks) { const x = X(m[0]), y = Y(m[1]); g.fillStyle = '#b3261e'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 14, y - 16, x - 8, y - 28, x, y - 28); g.bezierCurveTo(x + 8, y - 28, x + 14, y - 16, x, y); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - 18, 3.5, 0, 7); g.fill(); }
    if (car) { g.save(); g.translate(X(car.x), Y(car.z)); g.rotate(-car.yaw); g.fillStyle = '#1f5c4a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-5, -9, 10, 18, 3); g.fill(); g.stroke(); g.restore(); }
    if (exact) {
      g.save(); g.translate(X(me.x), Y(me.z)); g.rotate(-me.yaw); g.fillStyle = '#d2341f'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
    } else { // олівцем: десь у цьому колі
      const R = this.map.zone ? 260 : 45, cx = (Math.floor(me.x / R) + 0.5) * R + (hash2(Math.floor(me.x / R), Math.floor(me.z / R), 3) - 0.5) * R * 0.5, cz = (Math.floor(me.z / R) + 0.5) * R + (hash2(Math.floor(me.x / R), Math.floor(me.z / R), 4) - 0.5) * R * 0.5, r = Math.max(15, R * 1.05 * s);
      g.strokeStyle = 'rgba(38,36,40,.8)'; g.lineWidth = 2.2; g.beginPath(); for (let a = 0; a < 13.4; a += 0.16) { const k = r * (1 + Math.sin(a * 1.7) * 0.05 + (a > 6.3 ? 0.06 : 0)); g.lineTo(X(cx) + Math.cos(a) * k, Y(cz) + Math.sin(a) * k * 0.94); } g.stroke();
      g.fillStyle = 'rgba(38,36,40,.9)'; g.font = 'italic 600 17px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('десь тут', X(cx), Y(cz) + r + 15);
    }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#efe3c4'; g.fillRect(0, 0, W, Ht); g.globalCompositeOperation = 'source-over'; // пожовклий папір
    const m = this.mouse, t = exact ? `Ти в квадраті ${this.square(me.x, me.z)}${m ? `, курсор ${this.square(...m)}, ${Math.round(Math.hypot(m[0] - me.x, m[1] - me.z))} м` : ''}` : `Без компаса місце лише приблизне${m ? `. Курсор ${this.square(...m)}` : ''}`; if (t !== this.txt) this.pos.textContent = this.txt = t;
    if (exact !== this.sure) { this.sure = exact; this.el.querySelector('#m-me').lastChild.textContent = exact ? 'ти' : 'ти десь тут'; }
    if (this.fresh) { this.fresh = false; this.unfold(); }
  }
}
