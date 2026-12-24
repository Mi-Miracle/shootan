// Паперова мапа: коліщатко наближає, миша тягне, подвійний клік ставить позначку.
const KEY = 'shutan-marks', N = 1600, K = N / 1000, LET = 'АБВГДЕЖЗИК';
export class MapView {
  constructor(root, map, island) {
    root.insertAdjacentHTML('beforeend', `<div class="mapv" id="map" hidden><canvas></canvas><aside><h2>Острів</h2><p id="m-pos"></p><ul><li><i class="me"></i>ти</li><li><i class="car"></i>твій автомобіль</li><li><i class="well"></i>криниця</li><li><i class="gas"></i>пальне</li><li><i class="mk"></i>позначка</li></ul><p>Коліщатко наближає, миша тягне. Подвійний клік ставить або знімає позначку.</p><button id="m-c">До мене</button><button id="m-x">Прибрати позначки</button></aside></div>`);
    this.el = root.querySelector('#map'); this.cv = this.el.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.map = map; this.pos = root.querySelector('#m-pos'); this.z = 1; this.c = [0, 0]; this.marks = []; try { this.marks = JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { /* немає */ }
    this.base = this.paint(map, island); let d = null;
    this.cv.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { d = null; });
    addEventListener('pointermove', (e) => { if (this.el.hidden) return; if (d) { this.c[0] -= (e.clientX - d[0]) / this.s; this.c[1] -= (e.clientY - d[1]) / this.s; d = [e.clientX, e.clientY]; this.clamp(); } this.mouse = this.world(e); });
    this.cv.addEventListener('wheel', (e) => { const a = this.world(e); this.z = Math.max(1, Math.min(9, this.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2))); this.scale(); const b = this.world(e); this.c[0] += a[0] - b[0]; this.c[1] += a[1] - b[1]; this.clamp(); });
    this.cv.addEventListener('dblclick', (e) => { const p = this.world(e), i = this.marks.findIndex((m) => Math.hypot(m[0] - p[0], m[1] - p[1]) < 14 / this.s); if (i >= 0) this.marks.splice(i, 1); else if (Math.abs(p[0]) < 500 && Math.abs(p[1]) < 500) this.marks.push(p.map(Math.round)); this.save(); });
    root.querySelector('#m-c').onclick = () => { this.c = [this.me.x, this.me.z]; this.z = Math.max(this.z, 3); this.scale(); this.clamp(); }; root.querySelector('#m-x').onclick = () => { this.marks = []; this.save(); };
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.marks)); } catch { /* недоступно */ } }
  show(v) { this.el.hidden = !v; if (v) { this.cv.width = innerWidth; this.cv.height = innerHeight; this.z = 1; this.c = [0, 0]; this.scale(); } }
  scale() { this.s = Math.min(innerWidth, innerHeight) / 1000 * this.z; }
  clamp() { this.c = this.c.map((v) => Math.max(-500, Math.min(500, v))); }
  world(e) { return [(e.clientX - innerWidth / 2) / this.s + this.c[0], (e.clientY - innerHeight / 2) / this.s + this.c[1]]; }
  static square(x, z) { const i = Math.floor((x + 500) / 100), j = Math.floor((z + 500) / 100); return i < 0 || j < 0 || i > 9 || j > 9 ? 'за межами' : `${LET[i]}${j + 1}`; }
  paint(map, island) {
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), T = map.terrain, H = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = T.height(x / K - 500, y / K - 500);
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
  draw(me, car) {
    this.me = me; const g = this.g, s = this.s, W = innerWidth, Ht = innerHeight, X = (x) => (x - this.c[0]) * s + W / 2, Y = (z) => (z - this.c[1]) * s + Ht / 2, font = (n, w = 600) => { g.font = `${w} ${n}px Bahnschrift, "Arial Narrow", sans-serif`; };
    if (this.cv.width !== W || this.cv.height !== Ht) { this.cv.width = W; this.cv.height = Ht; this.scale(); }
    g.fillStyle = '#96acae'; g.fillRect(0, 0, W, Ht); g.imageSmoothingQuality = 'high'; g.drawImage(this.base, X(-500), Y(-500), 1000 * s, 1000 * s);
    g.lineWidth = 1; g.strokeStyle = 'rgba(40,36,26,.3)'; g.beginPath(); for (let i = 0; i <= 10; i++) { const v = -500 + i * 100; g.moveTo(X(v), Y(-500)); g.lineTo(X(v), Y(500)); g.moveTo(X(-500), Y(v)); g.lineTo(X(500), Y(v)); } g.stroke();
    font(14); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(35,31,22,.8)'; for (let i = 0; i < 10; i++) { g.fillText(LET[i], X(-450 + i * 100), Math.max(14, Y(-500) + 12)); g.fillText(i + 1, Math.max(14, X(-500) + 12), Y(-450 + i * 100)); }
    const dot = (x, z, r, c) => { g.fillStyle = c; g.strokeStyle = '#f3ecd6'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(x), Y(z), r, 0, 7); g.fill(); g.stroke(); }; for (const w of this.map.wells) dot(w.x, w.z, 4.5, '#2f6da8'); for (const p of this.map.pumps.slice(0, 1)) dot(p.x, p.z, 5.5, '#c27a1c');
    font(Math.min(24, 14 + this.z * 2)); g.lineWidth = 4; g.strokeStyle = 'rgba(236,228,204,.92)'; g.fillStyle = '#241f17'; for (const p of this.map.places) if (p.name) { const y = Y(p.z - p.r * 0.72); g.strokeText(p.name, X(p.x), y); g.fillText(p.name, X(p.x), y); }
    for (const m of this.marks) { const x = X(m[0]), y = Y(m[1]); g.fillStyle = '#b3261e'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 14, y - 16, x - 8, y - 28, x, y - 28); g.bezierCurveTo(x + 8, y - 28, x + 14, y - 16, x, y); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - 18, 3.5, 0, 7); g.fill(); }
    if (car) { g.save(); g.translate(X(car.x), Y(car.z)); g.rotate(-car.yaw); g.fillStyle = '#1f5c4a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-5, -9, 10, 18, 3); g.fill(); g.stroke(); g.restore(); }
    g.save(); g.translate(X(me.x), Y(me.z)); g.rotate(-me.yaw); g.fillStyle = '#d2341f'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -13); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
    const m = this.mouse, t = `Ти в квадраті ${MapView.square(me.x, me.z)}${m ? `, курсор ${MapView.square(...m)}, ${Math.round(Math.hypot(m[0] - me.x, m[1] - me.z))} м` : ''}`; if (t !== this.txt) this.pos.textContent = this.txt = t;
  }
}
