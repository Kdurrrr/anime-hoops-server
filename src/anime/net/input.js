// The human InputFrame (directive 09, A03; docs/anime/net-core.md s.3; MP-AUDIT s.4): one human seat's input for one
// tick, 5 to 10 bytes. The page builds it from key state (createInputEncoder: no DOM here - the page feeds it codes),
// the network carries it, and every replica (the authority too) turns the DECODED frame back into the sim's input
// path: play.input.setHuman's source, the movement read and, at one fixed hooks.inputs position, the ability presses
// and the Copycat menu pick (room.js).
//
//   frame = { held, pressed, released, mouse: { x, y } | null, pick: null | 0..9 }
//     held      bits: W A S D Shift Q (what is down now)
//     pressed   bits: K J Space E L Up Down Left Right C V B T G (went down since the last frame)
//     released  bits: K (went up since the last frame: the shot's hold)
//     mouse     world feet, 1/64 ft (present = moved this tick; the sim stamps it with the tick's sim time)
//     pick      Copycat's 100% COPY menu: 1-9 a row, 0 close (the digit keys)
//   bytes: u8 held, u16 pressed, u8 released, u8 flags (1 mouse, 2 pick), [i16 x, i16 y], [u8 pick]
//
//   writeInput(w, frame) / readInput(r)      (strict: unknown bits are refused)
//   createInputEncoder()                      the page side: keydown(code) keyup(code) blur() mouse(x, y) pick(k) take()
//   dirFromHeld(held)                         the movement direction, from literal constants (never Math.hypot)
//   NetHumanSource                            the sim side: push(frame, now), source (for play.input.setHuman), ctrl
//                                             (the engine controller: movement), takeAbilities(), takePick()
// Within one tick the order of different keys' presses is the bit order above (a 16 ms tie), and a key pressed twice
// inside one tick counts once.

export const HELD_KEYS = Object.freeze(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Shift', 'KeyQ']);
export const PRESS_KEYS = Object.freeze(['KeyK', 'KeyJ', 'Space', 'KeyE', 'KeyL', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG']);
export const RELEASE_KEYS = Object.freeze(['KeyK']);
export const ABILITY_SLOTS = Object.freeze({ KeyC: 'a1', KeyV: 'a2', KeyB: 'a3', KeyT: 'zone', KeyG: 'awaken' });
const ABILITY_FIRST = PRESS_KEYS.indexOf('KeyC'), ABILITY_MASK = 0x1f << ABILITY_FIRST, PLAY_MASK = (1 << ABILITY_FIRST) - 1;
const HELD_ALL = (1 << HELD_KEYS.length) - 1, PRESS_ALL = (1 << PRESS_KEYS.length) - 1, RELEASE_ALL = (1 << RELEASE_KEYS.length) - 1;
export const Q_MOUSE = 64;
const QMAX = 32767 / Q_MOUSE;

export const emptyInput = () => ({ held: 0, pressed: 0, released: 0, mouse: null, pick: null });

const fail = (r, msg) => { if (r.fail) r.fail(msg); throw new Error(msg); };
export function writeInput(w, f) {
  const held = f?.held | 0, pressed = f?.pressed | 0, released = f?.released | 0;
  if (held & ~HELD_ALL || pressed & ~PRESS_ALL || released & ~RELEASE_ALL) throw new RangeError('InputFrame: unknown key bits');
  const m = f?.mouse && Number.isFinite(f.mouse.x) && Number.isFinite(f.mouse.y) ? f.mouse : null;
  const pk = f?.pick;
  if (pk != null && !(Number.isInteger(pk) && pk >= 0 && pk <= 9)) throw new RangeError('InputFrame: pick 0-9');
  w.u8(held).u16(pressed).u8(released).u8((m ? 1 : 0) | (pk != null ? 2 : 0));
  if (m) w.i16(qm(m.x)).i16(qm(m.y));
  if (pk != null) w.u8(pk);
}
const qm = (v) => Math.round(Math.max(-QMAX, Math.min(QMAX, v)) * Q_MOUSE);
export function readInput(r) {
  const held = r.u8(), pressed = r.u16(), released = r.u8(), flags = r.u8();
  if (held & ~HELD_ALL) fail(r, `held bits ${held}`);
  if (pressed & ~PRESS_ALL) fail(r, `pressed bits ${pressed}`);
  if (released & ~RELEASE_ALL) fail(r, `released bits ${released}`);
  if (flags & ~3) fail(r, `input flags ${flags}`);
  const f = { held, pressed, released, mouse: null, pick: null };
  if (flags & 1) { const x = r.i16(), y = r.i16(); f.mouse = { x: x / Q_MOUSE, y: y / Q_MOUSE }; }
  if (flags & 2) { const k = r.u8(); if (k > 9) fail(r, `pick ${k}`); f.pick = k; }
  return f;
}

// ---------------------------------------------------------------- direction from the held bits
// (the page's readInput: x = D - A, y = S - W, divided by Math.hypot(x, y); 1 / Math.hypot(1, 1) is this literal)
const DIAG = 0.7071067811865475;
const DIRS = (() => {
  const out = [];
  for (let b = 0; b < 16; b++) {
    const x = ((b >> 3) & 1) - ((b >> 1) & 1), y = ((b >> 2) & 1) - (b & 1);
    out.push(Object.freeze(x && y ? { x: x * DIAG, y: y * DIAG } : { x, y }));
  }
  return Object.freeze(out);
})();
export const dirFromHeld = (held) => DIRS[held & 15];
export const sprintHeld = (held) => !!(held & 16);

// ---------------------------------------------------------------- the page side: key state -> one frame per tick
export function createInputEncoder() {
  let held = 0, pressed = 0, released = 0, mouse = null, pick = null;
  const heldBit = (code) => { const c = code === 'ShiftLeft' || code === 'ShiftRight' ? 'Shift' : code; const i = HELD_KEYS.indexOf(c); return i < 0 ? 0 : 1 << i; };
  const E = {
    // (the caller drops auto-repeat keydowns, and keys swallowed by its own UI - before encoding, never after)
    keydown(code) {
      held |= heldBit(code);
      const i = PRESS_KEYS.indexOf(code); if (i >= 0) pressed |= 1 << i;
      // (digits are picks only while a menu is open: the caller decides, and calls pick(k))
    },
    keyup(code) {
      held &= ~heldBit(code);
      const i = RELEASE_KEYS.indexOf(code); if (i >= 0) released |= 1 << i;
    },
    blur() { held = 0; released |= RELEASE_ALL; },
    mouse(x, y) { mouse = { x, y }; },
    pick(k) { pick = k; },
    get held() { return held; },
    // this tick's frame; clears the edges
    take() {
      const f = { held, pressed, released, mouse, pick };
      pressed = 0; released = 0; mouse = null; pick = null;
      return f;
    },
  };
  return E;
}

// ---------------------------------------------------------------- the sim side: one human seat
// Frames are pushed in (room.apply, before the sim steps); the sim reads them when it runs. Edges accumulate until
// they are read, so a tap during a cinematic hold (ticks where the sim doesn't step) is still delivered after it - the
// ability keys' taps excepted: the room answers those in the hold tick itself (net/room.js holdPresses, request 14).
export class NetHumanSource {
  // abilityKeys: C V B T G go to play.input in the source struct (play.input.abilityKeys on: the press buffer) instead
  // of takeAbilities()
  constructor({ abilityKeys = false } = {}) {
    this.abilityKeys = !!abilityKeys;
    this.held = 0; this.pressed = 0; this.released = 0; this.mouse = null; this.pickK = null;
    this.source = () => this.read();
    const self = this;
    // the engine controller (World.pollInputs): movement only, as main.js's ?play=1 playHuman
    this.ctrl = { info: { role: '-', state: 'human' }, net: true, read() { return self.move(); } };
  }
  push(f, now) {
    this.held = f.held;
    this.pressed |= f.pressed; this.released |= f.released;
    if (f.mouse) this.mouse = { x: f.mouse.x, y: f.mouse.y, t: now };
    if (f.pick != null) this.pickK = f.pick;
  }
  move() {
    return { dir: dirFromHeld(this.held), sprint: sprintHeld(this.held), walk: false, faceAt: null, lookAt: null, moves: [], arrows: [], shootHeld: false, pass: 0 };
  }
  // play.input's source: { down, pressed, released, mouse } in key codes (the play keys; the ability keys stay for
  // takeAbilities)
  read() {
    const down = new Set();
    for (let i = 0; i < HELD_KEYS.length; i++) if (this.held & (1 << i)) down.add(HELD_KEYS[i] === 'Shift' ? 'ShiftLeft' : HELD_KEYS[i]);
    const mask = this.abilityKeys ? PRESS_ALL : PLAY_MASK, pressed = [], released = [], P = this.pressed & mask;
    for (let i = 0; i < PRESS_KEYS.length; i++) if (P & (1 << i)) pressed.push(PRESS_KEYS[i]);
    for (let i = 0; i < RELEASE_KEYS.length; i++) if (this.released & (1 << i)) released.push(RELEASE_KEYS[i]);
    this.pressed &= ~mask; this.released = 0;
    return { down, pressed, released, mouse: this.mouse };
  }
  takeAbilities() {
    const out = [], A = this.pressed & ABILITY_MASK;
    if (!A) return out;
    for (let i = ABILITY_FIRST; i < PRESS_KEYS.length; i++) if (A & (1 << i)) out.push(ABILITY_SLOTS[PRESS_KEYS[i]]);
    this.pressed &= ~ABILITY_MASK;
    return out;
  }
  takePick() { const k = this.pickK; this.pickK = null; return k; }
  // (a controller change: nothing carries over to the next owner of the seat)
  clear() { this.held = 0; this.pressed = 0; this.released = 0; this.mouse = null; this.pickK = null; }
}
