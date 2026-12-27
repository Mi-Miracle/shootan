// Клавіші читаємо за фізичним положенням (event.code), тож розкладка не має значення.
export class Input {
  constructor(el, on, binds) {
    this.binds = binds; this.el = el; this.on = on; this.keys = new Set(); this.yaw = 0; this.pitch = 0; this.dx = 0; this.dy = 0; this.fire = false; this.ads = false; this.crouch = this.prone = false; this.sens = 1; this.aim = 1; this.flip = 1; this.raw = false; this.tapAim = this.tapRun = this.holdCrouch = this.running = false; this.active = false; this.locked = false; this.dragLook = false; this.zoom = 1; this.wheel = false; // wheel: відкрито меню авто, але кермо й педалі слухаються
    addEventListener('keydown', (e) => {
      if ((['Tab', 'F1', 'AltLeft', 'AltRight'].includes(e.code) || e.altKey || (e.code === 'Space' && !e.target.matches?.('input, select, button'))) && on.playing()) e.preventDefault();
      if (e.repeat) return; const c = binds.logic(e.code); if (!c) return; if (['Tab', 'F1', 'AltLeft', 'Space'].includes(c) && on.playing() && !e.target.matches?.('input, select, button')) e.preventDefault(); this.keys.add(c); on.key(c);
      if (c === 'KeyL' && this.active) { this.prone = !this.prone; this.crouch = false; } if (c === 'KeyC' && this.active) { this.crouch = this.holdCrouch || this.prone || !this.crouch; this.prone = false; } if (c === 'ShiftLeft' && this.active) this.running = !this.running;
    });
    addEventListener('keyup', (e) => { if (e.code.startsWith('Alt') && on.playing()) e.preventDefault(); const c = binds.logic(e.code); if (c) { this.keys.delete(c); if (c === 'KeyC' && this.holdCrouch) this.crouch = false; on.up?.(c); } });
    addEventListener('blur', () => { this.keys.clear(); this.fire = this.ads = false; on.blur?.(); });
    addEventListener('mousemove', (e) => {
      if (!this.active || !(this.locked || this.dragLook)) return;
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // стрибки курсора в деяких браузерах
      const k = 0.0021 * this.sens * (this.ads ? this.aim : 1) * this.zoom;
      this.yaw -= e.movementX * k; this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch - e.movementY * k * this.flip)); this.dx += e.movementX; this.dy += e.movementY;
    });
    // коліщатко й бокові кнопки миші теж можуть бути клавішами
    const side = (e) => (e.button === 1 || e.button > 2 ? binds.back.get(`Mouse${e.button}`) : null);
    addEventListener('mousedown', (e) => { const c = side(e); if (!c || !on.playing()) return; e.preventDefault(); this.keys.add(c); on.key(c); }); addEventListener('mouseup', (e) => { const c = side(e); if (!c) return; if (on.playing()) e.preventDefault(); this.keys.delete(c); on.up?.(c); });
    el.addEventListener('mousedown', (e) => { if (!this.active) return; if (!this.locked) { this.lock(); if (!this.dragLook) return; } if (e.button === 0) this.fire = true; if (e.button === 2) this.ads = this.tapAim ? !this.ads : true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2 && !this.tapAim) this.ads = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => this.active && on.wheel(Math.sign(e.deltaY)), { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked && !this.active) document.exitPointerLock(); /* захоплення запізнилося: вже відкрито інвентар чи меню */ if (was && !this.locked && this.active) on.unlock(); });
  }
  async lock() {
    try { if (this.raw) await this.el.requestPointerLock({ unadjustedMovement: true }).catch(() => this.el.requestPointerLock()); else await this.el.requestPointerLock(); this.dragLook = false; }
    catch { if (!document.pointerLockElement) this.dragLook = true; } // вбудований перегляд без захоплення миші
  }
  setActive(v) { this.active = v; if (v) this.lock(); else { this.fire = this.ads = false; if (document.pointerLockElement) document.exitPointerLock(); } }
  read() {
    const k = (c) => (this.active || this.wheel) && this.keys.has(c), ax = (a, b) => (k(a) ? 1 : 0) - (k(b) ? 1 : 0);
    if (k('Space')) this.crouch = this.prone = false; const peek = !this.wheel && k('AltLeft'), lean = Math.sign((peek ? ax('KeyD', 'KeyA') : 0) + ax('Period', 'Comma')); if (!k('KeyW') && !k('KeyS') && !k('KeyA') && !k('KeyD')) this.running = false;
    return { lean, prone: this.prone, mx: peek ? 0 : ax('KeyD', 'KeyA'), mz: ax('KeyW', 'KeyS'), yaw: this.yaw, pitch: this.pitch, jump: k('Space'), sprint: this.tapRun ? this.running : k('ShiftLeft') || k('ShiftRight'), crouch: this.crouch, fire: this.active && this.fire, ads: this.active && this.ads };
  }
  takeDelta() { const d = [this.dx, this.dy]; this.dx = this.dy = 0; return d; }
}
