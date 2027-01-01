// Клавіші читаємо за фізичним положенням (event.code), тож розкладка не має значення.
const LONG = 0.32, typing = (e) => e.target.matches?.('input, textarea, select'); // LONG: з якої миті натиск уже «тримає»
/**
 * Ctrl: коротко присісти чи встати, довго лягти чи встати. Зброю тримають опущеною: ПКМ підіймає, Shift тим часом міняє «від бедра» й «від плеча» (shoulder пам'ятається).
 * drive: за кермом Shift і Ctrl міняють передачі, а не сідають і не біжать.
 * fly: веде гелікоптер, Ctrl знижує, Z і C хилять убік. stick: ручка під мишею { on, x, y } (-1..1): миша рухає її, а не погляд; Alt дає озирнутися, ПКМ ставить рівно. pace: хід машини, м/с: на ходу ручка вбік повертає, на місці хилить.
 * gun: у руках вогнепальна зброя, wet: у польоті Ctrl лише знижує, swim: у воді Ctrl пірнає, затиснутий тягне глибше, Пробіл вертає нагору. Поля щокадру ставить main.js.
 */
export class Input {
  constructor(el, on, binds) {
    this.binds = binds; this.el = el; this.on = on; this.keys = new Set(); this.yaw = 0; this.pitch = 0; this.dx = 0; this.dy = 0; this.fire = false; this.ads = false; this.crouch = this.prone = false; this.sens = 1; this.aim = 1; this.flip = 1; this.raw = false; this.tapAim = this.tapRun = this.running = false; this.active = false; this.locked = false; this.dragLook = false; this.stick = { on: false, x: 0, y: 0 }; this.pace = 0; this.steady = true; this.zoom = 1; this.wheel = false; // wheel: відкрито меню авто, але кермо й педалі слухаються
    this.gun = this.wet = this.drive = this.fly = false; this.swim = 0; this.shoulder = true; this.duck = null; this.since = 0; this.retry = 0; this.esc = false; this.ever = false; this.tries = 0;
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.esc = true; if (on.playing() && !typing(e) && (['Tab', 'F1', 'AltLeft', 'AltRight'].includes(e.code) || e.altKey || e.ctrlKey || (e.code === 'Space' && !e.target.matches?.('button')))) e.preventDefault();
      if (e.repeat) return; let c = binds.logic(e.code); if (c === 'KeyC' && !this.fly) c = 'ControlLeft'; if (!c) return; if (['Tab', 'F1', 'AltLeft', 'Space'].includes(c) && on.playing() && !e.target.matches?.('input, select, button')) e.preventDefault(); if (!typing(e)) this.keys.add(c); on.key(c); if (!this.active || this.drive) return;
      if (c === 'ControlLeft') { if (this.swim) this.crouch = true; else if (this.wet) this.crouch = !this.crouch; else this.duck = performance.now(); } if (c === 'ShiftLeft') { if (this.raised) { this.shoulder = !this.shoulder; on.style?.(this.shoulder); } else this.running = !this.running; }
    });
    addEventListener('keyup', (e) => { if (e.code === 'Escape') this.esc = false; if (e.code.startsWith('Alt') && on.playing()) e.preventDefault(); let c = binds.logic(e.code); if (c === 'KeyC' && !this.keys.delete('KeyC')) c = 'ControlLeft'; if (c) { this.keys.delete(c); if (c === 'ControlLeft') this.squat(false); on.up?.(c); } });
    addEventListener('blur', () => { this.keys.clear(); this.duck = null; this.esc = false; this.fire = this.ads = false; on.blur?.(); });
    addEventListener('mousemove', (e) => {
      if (!this.active) return; // без захоплення теж: доки браузер його повертає, погляд не завмирає
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // стрибки курсора в деяких браузерах
      if (this.flies && !this.keys.has('AltLeft')) { const q = 0.0026 * this.sens, S = this.stick, lim = (v) => Math.max(-1, Math.min(1, v)); S.x = lim(S.x + e.movementX * q); S.y = lim(S.y - e.movementY * q * this.flip); return; }
      const k = 0.0021 * this.sens * (this.aiming ? this.aim : 1) * this.zoom;
      this.yaw -= e.movementX * k; this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch - e.movementY * k * this.flip)); this.dx += e.movementX; this.dy += e.movementY;
    });
    // коліщатко й бокові кнопки миші теж можуть бути клавішами
    const side = (e) => (e.button === 1 || e.button > 2 ? binds.back.get(`Mouse${e.button}`) : null);
    addEventListener('mousedown', (e) => { const c = side(e); if (!c || !on.playing()) return; e.preventDefault(); this.keys.add(c); on.key(c); }); addEventListener('mouseup', (e) => { const c = side(e); if (!c) return; if (on.playing()) e.preventDefault(); this.keys.delete(c); on.up?.(c); });
    addEventListener('mousedown', (e) => { if (!this.active) return; if (!this.locked && !this.dragLook) { this.lock(); if (performance.now() - this.since > 1500) return; } if (e.button === 0) this.fire = true; if (e.button === 2 && this.flies) { this.level(); return; } if (e.button === 2 && !on.alt?.()) this.ads = this.tapAim ? !this.ads : true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2 && !this.tapAim) this.ads = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => this.active && on.wheel(Math.sign(e.deltaY)), { passive: true });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) { this.ever = true; this.tries = 0; } if (this.locked && !this.active) document.exitPointerLock(); /* захоплення запізнилося: вже відкрито інвентар чи меню */
      if (was && !this.locked && this.active) { if (performance.now() - this.since < 600) this.retry = performance.now() + 120; else on.unlock(); } // Esc, що закрив вікно, не має ще й відкривати меню
    });
  }
  /** Мишею зараз ведуть гелікоптер. */
  get flies() { return this.active && this.fly && this.stick.on; }
  /** Ручка рівно. */
  level() { this.stick.x = this.stick.y = 0; }
  /** Куди тягне ручку: [вбік (нахил), вперед, поворот]. Біля середини мертва зона. */
  pull() { const S = this.stick, z = (v) => (Math.abs(v) < 0.09 ? 0 : (v - Math.sign(v) * 0.09) / 0.91), x = z(S.x), k = Math.max(0, Math.min(1, (this.pace - 5) / 9)); return this.flies ? [x * (1 - k), z(S.y), x * k] : [0, 0, 0]; }
  /** Зброю піднято до стрільби. */
  get raised() { return this.active && this.gun && this.ads; }
  /** Цілиться: зі зброєю лише від плеча, з біноклем і холодною зброєю завжди. */
  get aiming() { return this.active && this.ads && (!this.gun || this.shoulder); }
  /** Примружився: картинка трохи ближча. */
  get squint() { return this.active && this.keys.has('Mouse1'); }
  async lock() {
    this.retry = performance.now() + 220;
    try { if (this.raw) await this.el.requestPointerLock({ unadjustedMovement: true }).catch(() => this.el.requestPointerLock()); else await this.el.requestPointerLock(); this.dragLook = false; }
    catch { if (!document.pointerLockElement && !this.ever && ++this.tries > 8) this.dragLook = true; } // вбудований перегляд без захоплення миші; після Esc браузер відмовляє десь секунду, тому пробуємо ще
  }
  /** Щокадру: повертає захоплення миші, якщо браузер його не дав або забрав. */
  /** Зайшов у воду, вийшов чи виринув: присідання, лишене з берега, не тягне під воду, а лишене з-під води не садить на березі. */
  water(swim) { if (!swim !== !this.swim || swim === 1 && this.swim === 2) { this.crouch = this.prone = false; this.duck = null; } this.swim = swim; }
  tick(dt = 0) { if (!this.fly) this.level(); else if (!this.steady) { const k = Math.exp(-dt * 6); this.stick.x *= k; this.stick.y *= k; } // без стабілізації ручка сама вертається: інакше машину перекинуло б
    if (this.active && !this.locked && !this.dragLook && !this.esc && document.hasFocus() && performance.now() > this.retry) this.lock(); if (this.duck !== null && performance.now() - this.duck > LONG * 1000) this.squat(true); }
  squat(long) { if (this.duck === null) return; this.duck = null; if (long) { this.prone = !this.prone; this.crouch = false; } else { this.crouch = this.prone || !this.crouch; this.prone = false; } }
  setActive(v) { if (v && !this.active) this.since = performance.now(); this.active = v; document.body.classList.toggle('aimed', v); if (v) { if (!this.esc) this.lock(); } else { this.fire = this.ads = false; this.duck = null; if (document.pointerLockElement) document.exitPointerLock(); } }
  read() {
    const k = (c) => (this.active || this.wheel) && this.keys.has(c), ax = (a, b) => (k(a) ? 1 : 0) - (k(b) ? 1 : 0), up = this.raised;
    if (k('Space')) this.crouch = this.prone = false; const one = (v) => Math.max(-1, Math.min(1, v)), P = this.pull(), peek = !this.wheel && !this.fly && k('AltLeft'), lean = this.fly ? one(ax('KeyC', 'KeyZ') + P[0]) : Math.sign((peek ? ax('KeyD', 'KeyA') : 0) + ax('Period', 'Comma')); const bow = peek && !this.prone && !this.swim ? ax('KeyW', 'KeyS') : 0; if (!k('KeyW') && !k('KeyS') && !k('KeyA') && !k('KeyD')) this.running = false;
    return { lean, bow, prone: this.prone, mx: peek ? 0 : one(ax('KeyD', 'KeyA') + P[2]), mz: bow ? 0 : one(ax('KeyW', 'KeyS') + P[1]), yaw: this.yaw, pitch: this.pitch, jump: k('Space'), sprint: !up && (this.tapRun ? this.running : k('ShiftLeft') || k('ShiftRight')), crouch: this.crouch, fire: this.active && this.fire, ads: this.aiming, low: this.gun && !up, sink: (this.swim > 0 || this.fly) && !this.wheel && k('ControlLeft') };
  }
  takeDelta() { const d = [this.dx, this.dy]; this.dx = this.dy = 0; return d; }
}
