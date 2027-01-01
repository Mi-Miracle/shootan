/*
 * Прилади гелікоптера на полотні: авіагоризонт, швидкість, висота над землею, вертикальна швидкість, оберти, пальне, стан автопілота. Один малюнок і на дошці в кабіні, і внизу екрана.
 */
const INK = '#dfe7e2', DIM = '#6f7d79', WARN = '#ffb03a', BAD = '#ff5a45', OK = '#63d68a', FONT = '600 %px "Segoe UI", system-ui, sans-serif';
/** Що показують прилади. S стан польоту, r машина, hgt висота над землею. */
export const readings = (S, r, hgt, tank) => ({ pitch: S.pitch ?? 0, lean: S.lean ?? 0, kmh: Math.round(Math.abs(Math.hypot(S.vx ?? 0, S.vz ?? 0)) * 3.6), alt: Math.max(0, Math.round(hgt)), vs: Math.round((S.vy ?? 0) * 10) / 10, rpm: Math.round((S.rpm ?? 0) * 100), fuel: Math.round(r.fuel / tank * 100), eng: Math.round(r.eng), rot: Math.round(r.rot), yaw: S.yaw ?? 0, run: !!S.run, hover: !!S.hover, hold: S.alt !== null && S.alt !== undefined, stab: !!S.stab, down: !!S.down });
export class Panel {
  constructor(w, h, canvas = null) { this.canvas = canvas ?? document.createElement('canvas'); if (!canvas) { this.canvas.width = w; this.canvas.height = h; } this.g = this.canvas.getContext('2d'); this.last = 0; }
  /** true, якщо перемальовано (не частіше ніж 20 разів на секунду). */
  draw(d) {
    const now = performance.now(); if (now - this.last < 48) return false; this.last = now; const g = this.g, W = this.canvas.width, H = this.canvas.height, u = H / 384, font = (n) => { g.font = FONT.replace('%', Math.round(n * u)); }, text = (s, x, y, n, c = INK, al = 'center') => { font(n); g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#0c1011'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = 150 * u, R = 126 * u;
    // Авіагоризонт
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip(); g.translate(cx, cy); g.rotate(d.lean); g.translate(0, d.pitch * 210 * u); g.fillStyle = '#3c7fae'; g.fillRect(-R * 3, -R * 4, R * 6, R * 4); g.fillStyle = '#7a5a36'; g.fillRect(-R * 3, 0, R * 6, R * 4); g.fillStyle = INK; g.fillRect(-R * 3, -1.5 * u, R * 6, 3 * u); for (const a of [-20, -10, 10, 20]) { const y = -a * Math.PI / 180 * 210 * u, w = a % 20 ? 24 : 38; g.fillRect(-w * u, y - u, w * 2 * u, 2 * u); } g.restore();
    g.strokeStyle = '#2a3133'; g.lineWidth = 6 * u; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.strokeStyle = WARN; g.lineWidth = 5 * u; g.beginPath(); g.moveTo(cx - 62 * u, cy); g.lineTo(cx - 20 * u, cy); g.lineTo(cx, cy + 14 * u); g.lineTo(cx + 20 * u, cy); g.lineTo(cx + 62 * u, cy); g.stroke(); const deg = ((Math.round(-d.yaw * 180 / Math.PI) % 360) + 360) % 360; g.fillStyle = '#0c1011cc'; g.fillRect(cx - 42 * u, cy - R + 6 * u, 84 * u, 30 * u); text(`${['Пн', 'ПнС', 'Сх', 'ПдС', 'Пд', 'ПдЗ', 'Зх', 'ПнЗ'][Math.round(deg / 45) % 8]} ${deg}`, cx, cy - R + 22 * u, 20);
    // Ліворуч хід, праворуч висота
    const L = cx - R - (cx - R) / 2, Q = W - L; text('км/год', L, 46 * u, 21, DIM); text(d.kmh, L, 94 * u, 62); text('оберти', L, 152 * u, 21, DIM); text(`${d.rpm}%`, L, 184 * u, 34, d.rpm > 93 ? OK : d.rpm > 5 ? WARN : DIM); bar(L, 214, d.rpm / 100, d.rpm > 93 ? OK : WARN); text('над землею, м', Q, 46 * u, 21, DIM); text(d.alt, Q, 94 * u, 62, !d.down && d.alt < 8 ? WARN : INK); text('підйом, м/с', Q, 152 * u, 21, DIM); text(`${d.vs > 0 ? '+' : ''}${d.vs.toFixed(1)}`, Q, 184 * u, 34, d.vs < -4 && d.alt < 25 && !d.down ? BAD : INK); text(`пальне ${d.fuel}%`, Q, 226 * u, 21, d.fuel < 15 ? BAD : DIM); bar(Q, 250, d.fuel / 100, d.fuel < 15 ? BAD : OK);
    text('двигун', L - 44 * u, 246 * u, 18, DIM); text('гвинт', L + 46 * u, 246 * u, 18, DIM); text(`${d.eng}%`, L - 44 * u, 270 * u, 22, d.eng < 40 ? BAD : d.eng < 75 ? WARN : INK); text(`${d.rot}%`, L + 46 * u, 270 * u, 22, d.rot < 40 ? BAD : d.rot < 75 ? WARN : INK);
    // Автопілот
    [['ДВИГУН', d.run], ['СТАБІЛІЗАЦІЯ', d.stab], ['ВИСОТА', d.hold], ['ЗАВИСАННЯ', d.hover]].forEach(([s, on], i) => { const w = (W - 40 * u) / 4, x = 14 * u + i * (w + 4 * u); g.fillStyle = on ? '#1f5a3a' : '#191f20'; g.beginPath(); g.roundRect(x, 318 * u, w, 48 * u, 8 * u); g.fill(); text(s, x + w / 2, 343 * u, 17, on ? '#c9f5d8' : DIM); }); return true;
    function bar(x, y, k, c) { g.fillStyle = '#222a2b'; g.fillRect(x - 62 * u, y * u, 124 * u, 8 * u); g.fillStyle = c; g.fillRect(x - 62 * u, y * u, 124 * u * Math.max(0, Math.min(1, k)), 8 * u); }
  }
}
