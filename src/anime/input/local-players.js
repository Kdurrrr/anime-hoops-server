// input/local-players.js - one or two players at one device (P1, docs/portable/SHARED-DEVICE.md): physical keys and
// gamepads routed to each player's own input encoder (net/input.js createInputEncoder). No DOM: the page feeds it key
// codes and pad snapshots, so the tests drive it headless.
//
//   const lp = createLocalPlayers({ encoders: [enc1, enc2], bindings, layout: 'solo' | 'shared' })
//   lp.down(code, repeat) -> the player index the key went to, or -1 (not a game key in this layout)
//   lp.up(code)           -> the player index, or -1
//   lp.blur()             every key and pad button up, for every player
//   lp.setBindings(b) / lp.setLayout(layout)      (keys held across the change are let go first)
//   lp.padInput(player, source, logicalCodesDown) a pad's state this frame (input/gamepad.js): the logical codes it
//                         holds; edges are made here, merged with the keyboard
//   lp.players            how many players the layout has
//
// Several sources (two keys bound to one action, a key and a pad button) can hold one logical key: it goes down when
// the first does and up when the last lets go, so a player never loses a held sprint because another key was released.
import { routes as routesOf, LAYOUTS } from './bindings.js';

export function createLocalPlayers({ encoders, bindings, layout = 'solo' }) {
  if (!Array.isArray(encoders) || !encoders.length) throw new Error('createLocalPlayers: encoders required');
  let B = bindings, L = LAYOUTS[layout] ? layout : 'solo', R = routesOf(B, L);
  // per player: logical code -> Set of sources holding it ('k:<physical>' or 'p:<pad>')
  const holds = encoders.map(() => new Map());
  const keyDown = new Map();          // physical code -> { player, code } as routed when it went down
  const padDown = new Map();          // `${player}|${source}` -> Set of logical codes

  function press(player, code, source) {
    const enc = encoders[player]; if (!enc) return;
    let s = holds[player].get(code);
    if (!s) { s = new Set(); holds[player].set(code, s); }
    const first = s.size === 0;
    s.add(source);
    if (first) enc.keydown(code);
  }
  function release(player, code, source) {
    const enc = encoders[player]; if (!enc) return;
    const s = holds[player].get(code);
    if (!s || !s.delete(source)) return;
    if (s.size === 0) enc.keyup(code);
  }
  function releaseAll() {
    for (const [phys, r] of keyDown) release(r.player, r.code, 'k:' + phys);
    keyDown.clear();
    for (const [k, set] of padDown) { const [p, src] = k.split('|'); for (const c of set) release(+p, c, src); }
    padDown.clear();
  }

  const api = {
    get layout() { return L; },
    get players() { return Math.min(LAYOUTS[L], encoders.length); },
    get bindings() { return B; },
    route(code) { const r = R.get(code); return r && r.player < api.players ? r : null; },
    down(code, repeat = false) {
      const r = api.route(code);
      if (!r) return -1;
      if (repeat || keyDown.has(code)) return r.player;       // (auto-repeat: already down)
      keyDown.set(code, r);
      press(r.player, r.code, 'k:' + code);
      return r.player;
    },
    up(code) {
      const r = keyDown.get(code);
      if (!r) return -1;
      keyDown.delete(code);
      release(r.player, r.code, 'k:' + code);
      return r.player;
    },
    blur() { releaseAll(); for (const e of encoders) e.blur(); for (const h of holds) h.clear(); },
    setBindings(b) { releaseAll(); B = b; R = routesOf(B, L); },
    setLayout(layout) { if (!LAYOUTS[layout]) return; releaseAll(); L = layout; R = routesOf(B, L); },
    padInput(player, source, codes) {
      if (player >= api.players) return;
      const key = `${player}|p:${source}`, before = padDown.get(key) || new Set(), now = new Set(codes);
      for (const c of before) if (!now.has(c)) release(player, c, 'p:' + source);
      for (const c of now) if (!before.has(c)) press(player, c, 'p:' + source);
      if (now.size) padDown.set(key, now); else padDown.delete(key);
    },
    // (tests) what each player's encoder holds as logical codes
    heldCodes(player) { return [...(holds[player] || new Map())].filter(([, s]) => s.size).map(([c]) => c).sort(); },
  };
  return api;
}
