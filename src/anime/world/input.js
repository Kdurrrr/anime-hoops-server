// world/input.js - the key pipeline of the multiplayer page with the phone (directive 11, wave 2; WORLD-PLAN "Phone"):
// what the phone takes, what it keeps from the game, and that no key stays held in the input frame when it opens,
// starts typing, or closes. No DOM: the page feeds it key codes, so the tests drive it headless.
//
//   const gate = createInputGate({ enc, phone, ui })
//     gate.down(code, { repeat, key }) -> 'phone' | 'blocked' | 'ui' | 'game' | 'repeat'
//     gate.up(code)                    -> the same kinds (a key the game never saw down is never released to it)
//     gate.sync()                      every frame, before the input frame is taken: a key the game holds that the
//                                      phone blocks now (it opened, or a text field took the keys) is let go in the
//                                      encoder - so the frame sent to the server holds only what may reach the game
//     gate.mouseOk()                   aim with the mouse only while the phone is closed
//     gate.blur()                      the window lost focus: everything up
//     gate.held                        the codes the game sees held (a Set)
// enc: net/input.js createInputEncoder (keydown, keyup, blur); phone: ui/phone createPhone (key, inputBlocked, isOpen);
// ui: the net screens (ui/net: key(code, down, repeat) -> true = taken). Order: the phone first, then the screens, then
// the game.
export function createInputGate({ enc, phone = null, ui = null } = {}) {
  const held = new Set();          // codes passed down to the encoder and not released yet
  const blocked = (code) => !!phone && phone.inputBlocked(code);
  const release = (code) => { if (held.delete(code)) enc.keyup(code); };
  return {
    held,
    down(code, { repeat = false, key = null } = {}) {
      if (phone && phone.key(code, true, key)) { if (blocked(code)) release(code); return 'phone'; }
      if (blocked(code)) return 'blocked';
      if (ui && ui.key(code, true, repeat)) return 'ui';
      if (repeat) return 'repeat';
      held.add(code); enc.keydown(code);
      return 'game';
    },
    up(code) {
      if (phone) phone.key(code, false);
      if (ui) ui.key(code, false);
      if (held.has(code)) { release(code); return 'game'; }
      return 'blocked';
    },
    sync() { for (const code of [...held]) if (blocked(code)) release(code); },
    mouseOk: () => !phone || !phone.isOpen,
    blur() { held.clear(); enc.blur(); },
  };
}
