import { DIVE, PLAYER } from './config.js';
import { ITEMS } from './items.js';
import { edge } from './skills.js';
import { surfaceAt } from './water.js';

/*
 * Плавання й пірнання. p.swim: 0 на суші, 1 на плаву (або вода по груди), 2 під водою. Рух (swimStep) виконується і в гравця онлайн: нічого випадкового.
 * Глибше за зріст вода тримає сама (float): голова над поверхнею, дно лишається внизу. Присісти означає пірнути: далі пливеш, куди дивишся; Ctrl тримати (sink) тягне вниз,
 * стрибок або погляд угору біля поверхні вертає нагору, без присідання спливаєш сам. Під стелею спливти нікуди.
 * Повітря: p.breath 0..100, далі захлинаєшся. З апаратом за спиною (scuba) і маскою на обличчі дихає балон airtank; ізолювальний апарат теж тримає, поки є кисневий патрон.
 */
export const finned = (p) => ITEMS[p.gear?.feet?.item]?.fins ?? 1;
/** Чим дихати під водою: балон (річ) або null. */
export function lungOf(p) {
  const t = p.gear?.back?.item === 'scuba' && ITEMS[p.gear.face?.item]?.dive ? p.gear.back.att?.airtank : p.gear?.face?.item === 'rebreather' ? p.gear.face.att?.oxy : null; return t && (t.left ?? ITEMS[t.item].life) > 0 ? t : null;
}
/** Перед рухом: чи плавець у воді, чи під водою. Повертає рівень води. */
export function swimState(world, p, I) {
  const top = surfaceAt(world, p.x, p.z, p.y), deep = top - p.y, up = I.jump || I.mz > 0.1 && p.pitch > 0.3 && !I.sink; if (deep <= 0.9) { p.swim = 0; return top; } if (p.swim !== 2) p.swim = 1;
  if (p.swim === 1) { if (I.crouch && !up && deep > 1.15 && !p.haul && !p.cart && !(p.down > 0)) p.swim = 2; } else if ((!I.crouch || up) && deep <= 1.34 && world.map.col.clear(p.x, p.y + 0.9, p.z, p.x, p.y + PLAYER.height + 0.05, p.z)) p.swim = 1;
  if (p.swim === 2) p.crouched = true; return top;
}
/** На плаву: вода виштовхує до рівня очей над поверхнею, а того, хто впав із розгону, спершу гасить. grounded знімаємо, інакше move() притягне назад до дна. Повертає, чи тримає вода (на мілкому стоять ногами). */
export function float(p, top, dt) {
  const deep = top - p.y; if (p.swim !== 1 || deep <= DIVE.float - 0.05) return false;
  const want = Math.max(-0.6, Math.min(DIVE.lift, (deep - DIVE.float) * 4)); p.vy += (want - p.vy) * Math.min(1, dt * 7) + PLAYER.gravity * dt; p.grounded = false; return true;
}
/** Швидкості під водою замість звичайних: пливеш туди, куди дивишся. */
export function swimMove(p, I, mx, mz, speed, top, dt) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), cp = Math.cos(p.pitch), f = mz * (mz > 0 ? cp : 1), k = Math.min(1, dt * 4), up = (mz > 0.1 ? Math.sin(p.pitch) * mz * speed : 0) + (I.jump ? DIVE.rise : I.sink ? -DIVE.rise : I.crouch ? 0 : DIVE.rise * 0.8);
  p.vx += ((mx * c - f * s) * speed - p.vx) * k; p.vz += ((-mx * s - f * c) * speed - p.vz) * k; p.sink = (p.sink ?? 0) + (up - (p.sink ?? 0)) * k;
  p.vy = p.sink + PLAYER.gravity * dt; p.grounded = false; if (p.y > top - 1.2 && p.sink > 0) p.vy = Math.max(-1, (top - 1.2 - p.y) / dt) + PLAYER.gravity * dt;
}
/** Подих, холод води й усе, що під водою не працює. */
export function stepDive(world, p, dt) {
  const D = DIVE; p.breath ??= 100; if (p.swim !== 2) { p.breath = Math.min(100, p.breath + D.back * dt); p.lung = 0; if ((p.breath < 100) !== !!p.gasp) { p.gasp = p.breath < 100; } return; }
  const c = p.gear.carry; if (c?.lit) { c.lit = false; world.emit({ type: 'hiss', x: p.x, y: p.y + 1, z: p.z }); } const t = lungOf(p), life = t && ITEMS[t.item].life;
  if (t) { const was = t.left ?? life; t.left = Math.max(0, was - dt); p.lung = t.left / life; p.breath = Math.min(100, p.breath + D.back * dt); if (was > life * 0.15 && t.left <= life * 0.15) world.say(p, 'Повітря в балоні кінчається'); if (!t.left) world.say(p, 'Балон порожній'); }
  else { p.lung = 0; const was = p.breath; p.breath = p.cheat?.god ? 100 : Math.max(0, was - 100 / (D.hold * edge(p, 'endure', 'wind')) * (p.pace > 1.2 ? 1.25 : 1) * dt); if (was > 30 && p.breath <= 30) world.say(p, 'Повітря на денці, спливай'); if (!p.breath) world.hurt(p, D.drown * dt, 'drown'); }
}
