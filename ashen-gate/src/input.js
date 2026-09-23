// Teclado + mouse, controle (gamepad) e toque, com buffer de comandos estilo Souls.
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'roll', ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyE: 'interact', KeyR: 'flask', KeyQ: 'lock', Tab: 'lock', KeyF: 'heavy',
  Escape: 'pause', KeyP: 'pause', KeyM: 'mute',
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.buf = new Map();
    this.lookX = 0; this.lookY = 0;
    this.stick = { x: 0, y: 0 };
    this.padMove = { x: 0, y: 0 };
    this.sensitivity = 0.0024;
    this.locked = false;
    this.wantsLock = false;
    this.lastDevice = 'kb';
    this.padPrev = [];
    this.padB = 0;
    this.listeners = [];

    addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (a) {
        if (a === 'lock' || a === 'roll' || e.code === 'Tab') e.preventDefault();
        if (!e.repeat) this.press(a);
        this.held.add(a);
      }
      this.lastDevice = 'kb';
      this.emit('key', e);
    });
    addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (a) this.held.delete(a);
    });
    addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked && this.wantsLock) { this.requestLock(); return; }
      if (e.button === 0) this.press('attack');
      if (e.button === 2) this.press('heavy');
      if (e.button === 1) { e.preventDefault(); this.press('lock'); }
      this.lastDevice = 'kb';
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.lookX += e.movementX || 0;
      this.lookY += e.movementY || 0;
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked) this.emit('unlock');
    });
    document.addEventListener('pointerlockerror', () => { this.locked = false; });

    this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (this.touch) this.setupTouch();
  }

  on(fn) { this.listeners.push(fn); }
  emit(type, e) { for (const fn of this.listeners) fn(type, e); }

  requestLock() {
    if (this.touch) return;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && p.catch) p.catch(() => {});
    } catch { /* opcional */ }
  }
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock?.(); }

  press(action) { this.buf.set(action, performance.now()); this.emit('action', action); }
  // Consome um comando dado nos últimos `ms` milissegundos.
  consume(action, ms = 260) {
    const t = this.buf.get(action);
    if (t === undefined) return false;
    if (performance.now() - t > ms) { this.buf.delete(action); return false; }
    this.buf.delete(action);
    return true;
  }
  peek(action, ms = 260) {
    const t = this.buf.get(action);
    return t !== undefined && performance.now() - t <= ms;
  }
  clear() { this.buf.clear(); }
  isHeld(action) { return this.held.has(action) || (action === 'sprint' && this.padB > 0.35); }

  move() {
    let x = 0, y = 0;
    if (this.held.has('left')) x -= 1;
    if (this.held.has('right')) x += 1;
    if (this.held.has('up')) y += 1;
    if (this.held.has('down')) y -= 1;
    x += this.stick.x + this.padMove.x;
    y += this.stick.y + this.padMove.y;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  takeLook() {
    const r = { x: this.lookX * this.sensitivity, y: this.lookY * this.sensitivity };
    this.lookX = 0; this.lookY = 0;
    return r;
  }

  pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && [...pads].find((g) => g && g.connected);
    if (!p) { this.padMove.x = this.padMove.y = 0; return; }
    const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
    this.padMove.x = dz(p.axes[0]);
    this.padMove.y = -dz(p.axes[1]);
    const rx = dz(p.axes[2] ?? 0), ry = dz(p.axes[3] ?? 0);
    if (rx || ry) { this.lookX += rx * 900 * dt; this.lookY += ry * 700 * dt; }
    const down = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
    const edge = (i) => down(i) && !this.padPrev[i];
    // A: usar | B: rolar (segurar = correr) | X: frasco | RB: golpe | RT: forte | R3: mira | Start: pausa
    if (edge(0)) this.press('interact');
    if (edge(0)) this.press('confirm');
    if (edge(2)) this.press('flask');
    if (edge(5)) this.press('attack');
    if (edge(7)) this.press('heavy');
    if (edge(11) || edge(4)) this.press('lock');
    if (edge(9)) this.press('pause');
    if (edge(12)) this.emit('nav', -1);
    if (edge(13)) this.emit('nav', 1);
    if (down(1)) this.padB += dt;
    else { if (this.padB > 0 && this.padB < 0.35) { this.press('roll'); this.emit('back'); } this.padB = 0; }
    if (p.buttons.some((b) => b.pressed) || this.padMove.x || this.padMove.y) this.lastDevice = 'pad';
    this.padPrev = p.buttons.map((b) => b.pressed);
  }

  setupTouch() {
    const root = document.getElementById('touch');
    const stick = document.getElementById('stick');
    const knob = stick.querySelector('i');
    let stickId = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', (e) => {
      stickId = e.pointerId;
      const r = stick.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      stick.setPointerCapture(e.pointerId);
      moveStick(e);
    });
    const moveStick = (e) => {
      if (e.pointerId !== stickId) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const l = Math.hypot(dx, dy), max = 50;
      if (l > max) { dx = (dx / l) * max; dy = (dy / l) * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stick.x = dx / max; this.stick.y = -dy / max;
      this.held[Math.hypot(dx, dy) > 46 ? 'add' : 'delete']('sprint');
    };
    stick.addEventListener('pointermove', moveStick);
    const endStick = (e) => {
      if (e.pointerId !== stickId) return;
      stickId = null; this.stick.x = this.stick.y = 0; knob.style.transform = '';
      this.held.delete('sprint');
    };
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);

    root.querySelectorAll('button[data-act]').forEach((b) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.press(b.dataset.act); });
    });

    // Arrastar no resto da tela gira a câmera.
    let lookId = null, lx = 0, ly = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || lookId !== null) return;
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId) return;
      this.lookX += (e.clientX - lx) * 1.6; this.lookY += (e.clientY - ly) * 1.6;
      lx = e.clientX; ly = e.clientY;
    });
    const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
    addEventListener('pointerup', endLook);
    addEventListener('pointercancel', endLook);
  }
}
