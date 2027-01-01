import { RIDES } from '../sim/rides.js';
import { FORM, under } from '../sim/heli.js';
import { readings } from './flightdeck.js';
import { flightDeck } from './heli3d.js';

/*
 * Політ очима гравця: клавіші пілота, попередження про землю й перешкоди, вітер від гвинта, дим побитого двигуна. Саму фізику рахує sim/heli.js.
 */
const KEYS = { KeyR: 'engine', KeyX: 'hover', KeyH: 'alt', KeyB: 'stab', KeyQ: 'seat', KeyG: 'ramp' };
/** Дія за клавішею в кабіні або null. */
export const flightKey = (me, c) => (!RIDES[me.ride?.kind]?.air || !KEYS[c] || (c === 'KeyG' ? (me.ride.kind === 'gunship' ? me.ride.seat > 0 : me.ride.kind !== 'hauler' || me.ride.seat > 1) : me.ride.seat > 0 && c !== 'KeyQ') ? null : { type: 'heli', do: KEYS[c] });
/** Висота над тим, що внизу. */
export const heightOf = (w, B) => B.y - Math.max(0, under(w, B));
/** Про що попереджає машина: { text, rush } або null. rush 0..1: як часто пищати. */
export function danger(w, B, r) {
  if (B.down || r.hp <= 0) return null; const h = heightOf(w, B), fast = Math.hypot(B.vx, B.vz); if (B.rpm > 0.2 && B.rpm < 0.8 && !B.run) return { text: 'Двигун стоїть: Ctrl униз, біля землі Пробіл', rush: 0.7 };
  if (B.vy < -2.9 && h / -B.vy < 3.2) return { text: 'Земля близько: гаси спуск', rush: Math.min(1, 1.2 - h / -B.vy / 3.2) };
  if (fast > 6) { const dx = B.vx / fast, dz = B.vz / fast, far = Math.min(190, fast * 3.6), hit = w.map.col.raycast(B.x + dx * 3, B.y + 1.2, B.z + dz * 3, dx, B.vy / fast, dz, far); let t = hit ? hit.t : Infinity; const T = w.map.terrain; for (let d = 10; d < Math.min(far, t); d += 9) if (T.height(B.x + dx * d, B.z + dz * d) > B.y + B.vy / fast * d - 0.6) { t = d; break; } if (t < far) return { text: 'Попереду перешкода', rush: Math.min(1, 1.15 - t / far) }; }
  if (r.fuel < RIDES[r.kind].tank * 0.08) return { text: 'Пального майже немає', rush: 0 }; if (r.rot < 40) return { text: 'Гвинт побито: сідай', rush: 0 }; return r.eng < 40 ? { text: 'Двигун побито: тягне слабко', rush: 0 } : null;
}
export class Flight {
  constructor(sound, fx, hud) { Object.assign(this, { sound, fx, hud, stick: null, beep: 0, puff: 0, ask: 0, warn: null }); }
  /** view: модель гелікоптера гравця або null. */
  update(w, me, view, third, cam, dt, go) {
    const S = RIDES[me.ride?.kind]?.air && me.alive ? me.ride : null, r = S && w.rides.find((q) => q.uid === S.uid), B = S && (S.seat ? r : S), data = r ? readings(B, r, heightOf(w, B), RIDES[r.kind].tank) : null; if (r && (this.ask -= dt) < 0) { this.ask = 0.15; this.warn = danger(w, B, r); } if (!r) this.warn = null;
    if (view && data) flightDeck(view, data); this.hud.flight(data, S, this.warn, third, r, this.stick, w, me); if (!go) return; if (r && S.seat < 2 && this.warn?.rush > 0 && (this.beep -= dt) < 0) { this.beep = 0.62 - this.warn.rush * 0.46; this.sound.tone(0.07, 1320, 1320, 0.11, { type: 'square' }); }
    if ((this.puff -= dt) > 0) return; this.puff = 0.045; for (const q of w.rides) {
      if (!RIDES[q.kind].air || Math.hypot(q.x - cam.x, q.z - cam.z) > 180) continue; const sn = Math.sin(q.yaw), cs = Math.cos(q.yaw), F = FORM[q.kind], up = F.top - 0.25;
      if (q.hp > 0 && q.eng < 45 && (q.rpm > 0.1 || q.eng <= 0 && !q.down) && Math.random() < 0.5) this.fx.smoke(q.x + sn * 1.8, q.y + up, q.z + cs * 1.8, q.eng < 15 ? '#1c1b1a' : '#77746e', 0.5, 2.2, 1.1, 0.5); if (q.hp <= 0 && w.time - (q.dead ?? w.time) < 2 && Math.random() < 0.35) this.fx.smoke(q.x, q.y + 1, q.z, '#1a1918', 1.1, 3.4, 2.2, 0.5);
      const h = heightOf(w, q); if (!(q.rpm > 0.55) || h > 16 || Math.random() > 1.1 - h / 16) continue; const a = Math.random() * 6.283, d = F.C.rotor * (0.6 + Math.random() * 0.7), X = q.x + Math.cos(a) * d, Z = q.z + Math.sin(a) * d, T = w.map.terrain, y = T.height(X, Z); if (y < -0.1) this.fx.matter({ x: X, y: 0.1, z: Z, dx: Math.cos(a), dz: Math.sin(a) }, 'water', 2, 2.4); else this.fx.smoke(X, y + 0.25, Z, w.weather.snow > 0.3 ? '#e6ebee' : w.map.isRoad(X, Z) ? '#a9a59a' : '#8f7d5e', 0.9, 1.3, 0.35, 0.26 * (1 - h / 18) * (w.weather.film > 0.3 ? 0.4 : 1));
    }
  }
}
