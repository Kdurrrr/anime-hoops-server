// input/gamepad.js - controllers for the anime game (P1, docs/portable/SHARED-DEVICE.md). The browser's Gamepad API
// read once a frame and turned into the game's LOGICAL key codes, fed to a player's encoder through
// input/local-players.js padInput(), so a pad and the keyboard are the same InputFrame bits (nothing new on the wire).
// Only the "standard" mapping is read (Xbox / PlayStation layouts as browsers report them); a pad with another
// mapping is listed but not used. No Gamepad API (or a policy that blocks it): no pads, no errors.
//
//   const pads = createPads({ getPads })      getPads: () => navigator.getGamepads() (default) or a test stand-in
//   pads.poll() -> [{ index, id, codes: [logical codes held], menu: bool (Start went down this poll) }]
//   padCodes(pad) -> { codes, menu }          one pad's snapshot (pure)
//
// Layout (standard mapping button numbers):
//   left stick / -        move (W A S D)           A (0)  jump / dunk (Space)     X (2)  shoot / defend (K, hold)
//   RT (7)                sprint (Shift)           B (1)  pass / call (E)         Y (3)  ability 3 (B)
//   LT (6)                face the hoop (Q)        LB (4) ability 1 (C)           RB (5) ability 2 (V)
//   d-pad / right stick   dribble moves (arrows)   L3 (10) zone (T)               R3 (11) dribble stick (L)
//   Back / View (8)       awaken (G)               Start / Menu (9) the menu
export const PAD_BUTTONS = Object.freeze({
  0: 'Space', 1: 'KeyE', 2: 'KeyK', 3: 'KeyB', 4: 'KeyC', 5: 'KeyV', 6: 'KeyQ', 7: 'ShiftLeft', 8: 'KeyG', 10: 'KeyT', 11: 'KeyL',
  12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight',
});
export const PAD_MENU = 9;
export const DEAD = 0.35, FLICK = 0.6;
const down = (b) => !!b && (b.pressed === true || (typeof b.value === 'number' && b.value > 0.5));

export function padCodes(pad) {
  const codes = new Set();
  if (!pad || pad.mapping !== 'standard') return { codes: [], menu: false };
  const B = pad.buttons || [], A = pad.axes || [];
  for (const [i, code] of Object.entries(PAD_BUTTONS)) if (down(B[i])) codes.add(code);
  const lx = +A[0] || 0, ly = +A[1] || 0;
  if (Math.hypot(lx, ly) > DEAD) {
    // 8 directions: each axis counts when it is at least 40% of the stick's push
    const m = Math.max(Math.abs(lx), Math.abs(ly));
    if (lx < -0.4 * m && Math.abs(lx) > DEAD * 0.5) codes.add('KeyA');
    if (lx > 0.4 * m && Math.abs(lx) > DEAD * 0.5) codes.add('KeyD');
    if (ly < -0.4 * m && Math.abs(ly) > DEAD * 0.5) codes.add('KeyW');
    if (ly > 0.4 * m && Math.abs(ly) > DEAD * 0.5) codes.add('KeyS');
  }
  const rx = +A[2] || 0, ry = +A[3] || 0;
  if (Math.max(Math.abs(rx), Math.abs(ry)) > FLICK) codes.add(Math.abs(rx) >= Math.abs(ry) ? (rx < 0 ? 'ArrowLeft' : 'ArrowRight') : (ry < 0 ? 'ArrowUp' : 'ArrowDown'));
  return { codes: [...codes].sort(), menu: down(B[PAD_MENU]) };
}

export function createPads({ getPads = null } = {}) {
  const read = getPads || (() => {
    try { return typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []; } catch { return []; }
  });
  const menuWas = new Map();
  return {
    poll() {
      let list = [];
      try { list = Array.from(read() || []); } catch { list = []; }
      const out = [];
      for (const pad of list) {
        if (!pad || pad.connected === false) continue;
        const s = padCodes(pad), was = menuWas.get(pad.index) || false;
        menuWas.set(pad.index, s.menu);
        out.push({ index: pad.index, id: String(pad.id || 'pad').slice(0, 60), standard: pad.mapping === 'standard', codes: s.codes, menu: s.menu && !was });
      }
      return out.sort((a, b) => a.index - b.index);
    },
  };
}
