// Клавіші читаємо за фізичним положенням (event.code), тож розкладка не має значення.
export class Input {
  constructor(el, on) {
    this.el = el; this.on = on; this.keys = new Set(); this.yaw = 0; this.pitch = 0; this.dx = 0; this.dy = 0; this.fire = false; this.ads = false; this.crouch = false; this.sens = 1; this.active = false; this.locked = false; this.dragLook = false; this.zoom = 1; this.wheel = false; // wheel: відкрито меню авто, але кермо й педалі слухаються
    addEventListener('keydown', (e) => {
      if ((['Tab', 'F1', 'AltLeft', 'AltRight'].includes(e.code) || (e.code === 'Space' && !e.target.matches?.('input, select, button'))) && on.playing()) e.preventDefault();
      if (e.repeat) return; this.keys.add(e.code); on.key(e.code);
      if (e.code === 'KeyC' && this.active) this.crouch = !this.crouch;
    });
    addEventListener('keyup', (e) => { if (e.code.startsWith('Alt') && on.playing()) e.preventDefault(); this.keys.delete(e.code); on.up?.(e.code); });
    addEventListener('blur', () => { this.keys.clear(); this.fire = this.ads = false; on.blur?.(); });
    addEventListener('mousemove', (e) => {
      if (!this.active || !(this.locked || this.dragLook)) return;
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // стрибки курсора в деяких браузерах
      const k = 0.0021 * this.sens * this.zoom;
      this.yaw -= e.movementX * k; this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch - e.movementY * k)); this.dx += e.movementX; this.dy += e.movementY;
    });
    el.addEventListener('mousedown', (e) => { if (!this.active) return; if (!this.locked) { this.lock(); if (!this.dragLook) return; } if (e.button === 0) this.fire = true; if (e.button === 2) this.ads = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.ads = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => this.active && on.wheel(Math.sign(e.deltaY)), { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked && !this.active) document.exitPointerLock(); /* захоплення запізнилося: вже відкрито інвентар чи меню */ if (was && !this.locked && this.active) on.unlock(); });
  }
  async lock() {
    try { await this.el.requestPointerLock(); this.dragLook = false; }
    catch { if (!document.pointerLockElement) this.dragLook = true; } // вбудований перегляд без захоплення миші
  }
  setActive(v) { this.active = v; if (v) this.lock(); else { this.fire = this.ads = false; if (document.pointerLockElement) document.exitPointerLock(); } }
  read() {
    const k = (c) => (this.active || this.wheel) && this.keys.has(c), ax = (a, b) => (k(a) ? 1 : 0) - (k(b) ? 1 : 0);
    if (k('Space')) this.crouch = false;
    return { mx: ax('KeyD', 'KeyA'), mz: ax('KeyW', 'KeyS'), yaw: this.yaw, pitch: this.pitch, jump: k('Space'), sprint: k('ShiftLeft') || k('ShiftRight'), crouch: this.crouch, fire: this.active && this.fire, ads: this.active && this.ads };
  }
  takeDelta() { const d = [this.dx, this.dy]; this.dx = this.dy = 0; return d; }
}
