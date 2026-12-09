// The controller (pad-01): a PlayStation pad (DualSense / DualShock) - or any pad with the standard mapping -
// plays exactly like the keyboard. Each button presses the key it stands for, as a synthetic keydown / keyup on
// window, so every handler that listens to keys (main.js, the phone, spectating) works unchanged, and keyboard
// and pad mix freely. The left stick is analog (main.js readInput: a light tilt walks, halfway jogs, all the way
// runs); the right stick presses the arrow keys (the ball goes where you point - a flick is a tap, held is held,
// back then side is the spin, all through dribble/gestures.js like the arrows).
//
//   left stick  move          right stick  the ball (arrows)       R2  sprint (Shift)     L2  fake (J)
//   square      shoot (K)     cross        jump / dunk (Space)     circle  pump fake (F)   triangle  Enter
//   L1          protect (B)   R1           hold the ball (N)       R3  face up (V)         touchpad  toss (X)
//   d-pad       up taunt (Q), down respect (E), left no thanks (R), right camera (C)      options   phone (Esc)
//
// Standard mapping indices (Chrome / Firefox): 0 cross, 1 circle, 2 square, 3 triangle, 4 L1, 5 R1, 6 L2, 7 R2,
// 8 create, 9 options, 10 L3, 11 R3, 12-15 d-pad up/down/left/right, 16 PS, 17 touchpad; axes 0/1 left stick,
// 2/3 right stick (x right, y down - the same way as the screen and WASD).
// Tests: window.__fakePad = { id, buttons: [{ pressed, value }], axes: [] } stands in for a real pad.
export const PAD_KEYS = { 0: 'Space', 1: 'KeyF', 2: 'KeyK', 3: 'Enter', 4: 'KeyB', 5: 'KeyN', 6: 'KeyJ', 7: 'ShiftLeft', 8: 'Tab', 9: 'Escape', 11: 'KeyV', 12: 'KeyQ', 13: 'KeyE', 14: 'KeyR', 15: 'KeyC', 17: 'KeyX' };
const TRIGGERS = new Set([6, 7]);
const KEYCHAR = { Space: ' ', Enter: 'Enter', Escape: 'Escape', ShiftLeft: 'Shift', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight' };
const DEAD = 0.2, ARROW_ON = 0.55, ARROW_OFF = 0.35;
// (while the phone is open these steer it instead: main.js gives the menu - pad-02)
const MENU_BUTTONS = { 0: 'activate', 1: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

export class Gamepad {
  constructor() {
    this.down = new Set();          // standard-mapping button indices held now
    this.arrows = new Set();        // arrow key codes the right stick is holding
    this.move = null;               // the left stick: { dir: {x, y}, mag 0..1 } or null (in the dead zone)
    this.connected = false; this.id = ''; this.name = ''; this.sony = false;
    this.lastDevice = 'keys';       // 'pad' after any pad input, 'keys' after a real key or the mouse
    this.menu = null;               // { isOpen, nav(dx, dy), activate(), back() } - set by main.js
    this.onConnect = null;          // (name, connected) => void
    this.stickNav = null;           // the left stick stepping through the phone: { dir, t }
    this.rumbleOn = true;           // (Setup: Rumble)
    if (typeof window !== 'undefined') {
      const human = (e) => { if (e.isTrusted) this.lastDevice = 'keys'; };
      window.addEventListener('keydown', human, true);
      window.addEventListener('mousemove', human, true);
      window.addEventListener('mousedown', human, true);
    }
  }
  pick() {
    if (typeof window !== 'undefined' && window.__fakePad) return window.__fakePad;
    const list = (typeof navigator !== 'undefined' && navigator.getGamepads?.()) || [];
    for (const g of list) if (g && g.connected !== false) return g;
    return null;
  }
  found(g) {
    this.connected = true; this.id = g.id || 'pad';
    this.sony = /054c|dualsense|dualshock|wireless controller|playstation/i.test(this.id);
    this.name = /dualsense/i.test(this.id) ? 'DualSense' : /dualshock|054c.*0(5c4|9cc)/i.test(this.id) ? 'DualShock 4' : this.sony ? 'PlayStation controller' : 'controller';
    this.onConnect?.(this.name, true);
  }
  lost() {
    for (const i of [...this.down]) { const c = PAD_KEYS[i]; if (c) this.key('keyup', c); }
    for (const c of [...this.arrows]) this.key('keyup', c);
    this.down.clear(); this.arrows.clear(); this.move = null;
    const n = this.name; this.connected = false; this.id = '';
    this.onConnect?.(n, false);
  }
  key(type, code) { window.dispatchEvent(new KeyboardEvent(type, { code, key: KEYCHAR[code] || code.replace(/^Key/, '').toLowerCase() })); }
  // once a frame, before main.js reads the input
  poll(now = 0) {
    const g = this.pick();
    if (!g) { if (this.connected) this.lost(); return; }
    if (!this.connected || g.id !== this.id) this.found(g);
    let touched = false;
    const menuOpen = !!this.menu?.isOpen;
    // ---- buttons: press / release the key each stands for (the triggers with a little hysteresis)
    for (let i = 0; i < (g.buttons?.length || 0); i++) {
      const b = g.buttons[i]; if (!b) continue;
      const v = TRIGGERS.has(i) ? +b.value || 0 : b.pressed ? 1 : 0, was = this.down.has(i);
      const on = was ? v > (TRIGGERS.has(i) ? 0.35 : 0.5) : v > 0.5;
      if (on === was) continue;
      touched = true;
      if (on) this.down.add(i); else this.down.delete(i);
      // (the phone open: the d-pad, cross and circle steer it)
      // (a release always reaches the game, so a key held when the phone opened can't stay stuck down)
      if (menuOpen && MENU_BUTTONS[i]) { if (on) this.menuDo(MENU_BUTTONS[i]); else if (PAD_KEYS[i]) this.key('keyup', PAD_KEYS[i]); continue; }
      const code = PAD_KEYS[i];
      if (code) this.key(on ? 'keydown' : 'keyup', code);
    }
    // ---- left stick: analog movement (radial dead zone, rescaled)
    const lx = g.axes?.[0] || 0, ly = g.axes?.[1] || 0, lm = Math.hypot(lx, ly);
    const mv = lm < DEAD ? null : { dir: { x: lx / lm, y: ly / lm }, mag: Math.min(1, (lm - DEAD) / (1 - DEAD)) };
    if (!!mv !== !!this.move || (mv && this.move && (Math.abs(mv.mag - this.move.mag) > 0.04 || Math.abs(mv.dir.x - this.move.dir.x) + Math.abs(mv.dir.y - this.move.dir.y) > 0.08))) touched = true;
    if (menuOpen) {
      // (in the phone the stick steps the highlight: once on the tilt, then repeating while held)
      this.move = null;
      if (mv && mv.mag > 0.5) {
        const d = Math.abs(mv.dir.x) > Math.abs(mv.dir.y) ? (mv.dir.x > 0 ? 'right' : 'left') : mv.dir.y > 0 ? 'down' : 'up';
        if (!this.stickNav || this.stickNav.dir !== d) { this.stickNav = { dir: d, t: now + 0.38 }; this.menuDo(d); }
        else if (now > this.stickNav.t) { this.stickNav.t = now + 0.14; this.menuDo(d); }
      } else this.stickNav = null;
    } else { this.move = mv; this.stickNav = null; }
    // ---- right stick: the arrow keys of the way it points (one or two: a diagonal is a chord)
    const rx = g.axes?.[2] || 0, ry = g.axes?.[3] || 0, rm = Math.hypot(rx, ry);
    const want = new Set();
    if (!menuOpen && (rm > ARROW_ON || (this.arrows.size && rm > ARROW_OFF))) {
      const k = 0.38 * rm;
      if (rx > k) want.add('ArrowRight'); else if (rx < -k) want.add('ArrowLeft');
      if (ry > k) want.add('ArrowDown'); else if (ry < -k) want.add('ArrowUp');
    }
    for (const c of [...this.arrows]) if (!want.has(c)) { this.arrows.delete(c); this.key('keyup', c); touched = true; }
    for (const c of want) if (!this.arrows.has(c)) { this.arrows.add(c); this.key('keydown', c); touched = true; }
    if (touched) this.lastDevice = 'pad';
  }
  menuDo(what) {
    const m = this.menu; if (!m) return;
    if (what === 'activate') m.activate?.();
    else if (what === 'back') m.back?.();
    else m.nav?.(what === 'left' ? -1 : what === 'right' ? 1 : 0, what === 'up' ? -1 : what === 'down' ? 1 : 0);
  }
  get usingPad() { return this.connected && this.lastDevice === 'pad'; }

  // ---- rumble (pad-03): a short shake for what you'd feel - a dunk, the rim, a bump, a fall, a release in the
  // gold, your own bucket. Only through a pad that can (vibrationActuator), never stacking (one at a time, a
  // dunk can cut in), and never while the switch in Setup is off. this.log keeps what was asked (tests).
  rumble(kind, k = 1) {
    this.log?.push(kind);
    if (!this.rumbleOn || !this.connected) return false;
    const act = this.pick()?.vibrationActuator;
    if (!act?.playEffect) return false;
    const E = { dunk: [190, 0.95, 0.6], rim: [55, 0.1, 0.35], bump: [90, 0.5, 0.3], fall: [170, 0.8, 0.45], good: [35, 0, 0.3], green: [85, 0.3, 0.8], score: [60, 0.25, 0.45] }[kind];
    if (!E) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (now < (this.busyUntil || 0) && kind !== 'dunk') return false;
    const s = Math.min(1, E[1] * k), w = Math.min(1, E[2] * k);
    const play = (delay) => { try { const r = act.playEffect('dual-rumble', { startDelay: delay, duration: E[0], strongMagnitude: s, weakMagnitude: w }); r?.catch?.(() => {}); } catch { /* (a pad that says it can but can't) */ } };
    play(0);
    if (kind === 'score') play(E[0] + 50);                    // (a double pulse)
    this.busyUntil = now + E[0] * (kind === 'score' ? 2 : 1) + 60;
    return true;
  }
}
