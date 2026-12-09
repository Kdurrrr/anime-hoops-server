// input/bindings.js - which physical key does what, for one or two players on one keyboard (P1, contract s.2;
// docs/portable/SHARED-DEVICE.md). Pure: no DOM, no storage of its own (the caller passes one), headless-testable.
//
// The game's input encoder (net/input.js) takes LOGICAL key codes: the keys the game was built on (W A S D, K, J ...).
// A binding maps PHYSICAL key codes (KeyboardEvent.code) to (player, logical code). Solo play binds every action to
// its own key, so a player who never opens the controls screen plays exactly as before. The InputFrame, the network
// and the simulation never see a physical key.
//
//   ACTIONS                         the 20 actions: { id, code (logical), label, group }
//   LAYOUTS                         'solo' (1 player) | 'shared' (2 players on one keyboard)
//   defaultBindings()               { version, solo: [map], shared: [map, map] }; map = { actionId: [physical codes] }
//   validate(b)                     { ok, conflicts, reserved, unbound, unknown } for both layouts
//   rebind(b, layout, player, action, code, slot = 0)   a NEW bindings object; a key already used elsewhere in the
//                                   layout is SWAPPED (the other action takes this action's old key), so a rebind can
//                                   never create a conflict and never leaves an action without its key
//   routes(b, layout)               Map physical code -> { player, code (logical), action }
//   loadBindings(storage) / saveBindings(storage, b)   'anime.bindings' (JSON, cleaned; anything odd = defaults)
//   keyLabel(code)                  a short label the pixel font can draw ('W', 'SPACE', 'LSHIFT', 'UP', 'SEMI' ...)

export const ACTIONS = Object.freeze([
  { id: 'up', code: 'KeyW', label: 'MOVE UP', group: 'move' },
  { id: 'left', code: 'KeyA', label: 'MOVE LEFT', group: 'move' },
  { id: 'down', code: 'KeyS', label: 'MOVE DOWN', group: 'move' },
  { id: 'right', code: 'KeyD', label: 'MOVE RIGHT', group: 'move' },
  { id: 'sprint', code: 'ShiftLeft', label: 'SPRINT', group: 'move' },
  { id: 'face', code: 'KeyQ', label: 'FACE THE HOOP', group: 'move' },
  { id: 'shoot', code: 'KeyK', label: 'SHOOT / DEFEND', group: 'play' },
  { id: 'fake', code: 'KeyJ', label: 'PUMP FAKE', group: 'play' },
  { id: 'jump', code: 'Space', label: 'JUMP / DUNK', group: 'play' },
  { id: 'pass', code: 'KeyE', label: 'PASS / CALL', group: 'play' },
  { id: 'stick', code: 'KeyL', label: 'DRIBBLE STICK', group: 'play' },
  { id: 'dUp', code: 'ArrowUp', label: 'DRIBBLE UP', group: 'dribble' },
  { id: 'dDown', code: 'ArrowDown', label: 'DRIBBLE DOWN', group: 'dribble' },
  { id: 'dLeft', code: 'ArrowLeft', label: 'DRIBBLE LEFT', group: 'dribble' },
  { id: 'dRight', code: 'ArrowRight', label: 'DRIBBLE RIGHT', group: 'dribble' },
  { id: 'a1', code: 'KeyC', label: 'ABILITY 1', group: 'style' },
  { id: 'a2', code: 'KeyV', label: 'ABILITY 2', group: 'style' },
  { id: 'a3', code: 'KeyB', label: 'ABILITY 3', group: 'style' },
  { id: 'zone', code: 'KeyT', label: 'ZONE', group: 'style' },
  { id: 'awaken', code: 'KeyG', label: 'AWAKEN', group: 'style' },
]);
export const ACTION_IDS = Object.freeze(ACTIONS.map((a) => a.id));
const BY_ID = new Map(ACTIONS.map((a) => [a.id, a]));
export const actionOf = (id) => BY_ID.get(id) || null;
export const LAYOUTS = Object.freeze({ solo: 1, shared: 2 });
export const SLOTS = 2;                     // each action: a main key and an optional second one
export const VERSION = 1;
export const STORAGE_KEY = 'anime.bindings';

// keys the page keeps for itself: the menu (Esc), restart / confirm (Enter), the browser's own (F keys, OS keys)
export const RESERVED = Object.freeze(new Set(['Escape', 'Enter', 'NumpadEnter', 'Tab', 'MetaLeft', 'MetaRight', 'OSLeft', 'OSRight', 'ContextMenu',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'PrintScreen', 'ScrollLock', 'Pause', 'CapsLock', 'NumLock']));
const CODE_RE = /^[A-Za-z0-9]{1,24}$/;
export const bindable = (code) => typeof code === 'string' && CODE_RE.test(code) && !RESERVED.has(code);

// ---------------------------------------------------------------- the defaults
// solo: every action on its own key (exactly the game's keys), sprint on both Shifts
const SOLO = Object.fromEntries(ACTIONS.map((a) => [a.id, a.id === 'sprint' ? ['ShiftLeft', 'ShiftRight'] : [a.code]]));
// shared: player 1 on the left half, player 2 on the right half; no key in both. The ability keys of player 1 are the
// solo ones (C V B T G), so a solo player sitting on the left already knows them.
const SHARED_P1 = {
  up: ['KeyW'], left: ['KeyA'], down: ['KeyS'], right: ['KeyD'], sprint: ['ShiftLeft'], face: ['KeyQ'],
  shoot: ['KeyF'], fake: ['KeyR'], jump: ['Space'], pass: ['KeyE'], stick: ['KeyX'],
  dUp: ['Digit2'], dDown: ['Digit3'], dLeft: ['Digit1'], dRight: ['Digit4'],
  a1: ['KeyC'], a2: ['KeyV'], a3: ['KeyB'], zone: ['KeyT'], awaken: ['KeyG'],
};
const SHARED_P2 = {
  up: ['ArrowUp'], left: ['ArrowLeft'], down: ['ArrowDown'], right: ['ArrowRight'], sprint: ['ShiftRight'], face: ['KeyU'],
  shoot: ['KeyJ', 'Numpad0'], fake: ['KeyH'], jump: ['KeyK', 'NumpadDecimal'], pass: ['KeyL'], stick: ['KeyM'],
  dUp: ['Semicolon', 'Numpad8'], dDown: ['Period', 'Numpad5'], dLeft: ['Comma', 'Numpad4'], dRight: ['Slash', 'Numpad6'],
  a1: ['KeyI', 'Numpad1'], a2: ['KeyO', 'Numpad2'], a3: ['KeyP', 'Numpad3'], zone: ['KeyY'], awaken: ['KeyN'],
};
const copyMap = (m) => Object.fromEntries(ACTION_IDS.map((id) => [id, [...(m[id] || [])]]));
export function defaultBindings() {
  return { version: VERSION, solo: [copyMap(SOLO)], shared: [copyMap(SHARED_P1), copyMap(SHARED_P2)] };
}
export function cloneBindings(b) {
  return { version: VERSION, solo: b.solo.map(copyMap), shared: b.shared.map(copyMap) };
}

// ---------------------------------------------------------------- checks
// every physical key bound more than once in a layout (across actions AND players), reserved or malformed keys,
// actions with no key, unknown action ids
export function validate(b) {
  const out = { ok: true, conflicts: [], reserved: [], unbound: [], unknown: [] };
  if (!b || typeof b !== 'object') return { ...out, ok: false, unknown: ['(not an object)'] };
  for (const [layout, n] of Object.entries(LAYOUTS)) {
    const maps = b[layout];
    if (!Array.isArray(maps) || maps.length !== n) { out.unknown.push(`${layout}: ${n} player map(s) expected`); continue; }
    const seen = new Map();
    maps.forEach((m, player) => {
      for (const id of Object.keys(m || {})) if (!BY_ID.has(id)) out.unknown.push(`${layout} p${player + 1} ${id}`);
      for (const id of ACTION_IDS) {
        const codes = Array.isArray(m?.[id]) ? m[id] : [];
        if (!codes.length) out.unbound.push({ layout, player, action: id });
        if (codes.length > SLOTS) out.unknown.push(`${layout} p${player + 1} ${id}: more than ${SLOTS} keys`);
        for (const code of codes) {
          if (!bindable(code)) { out.reserved.push({ layout, player, action: id, code }); continue; }
          const prev = seen.get(code);
          if (prev) out.conflicts.push({ layout, code, a: prev, b: { player, action: id } });
          else seen.set(code, { player, action: id });
        }
      }
    });
  }
  out.ok = !out.conflicts.length && !out.reserved.length && !out.unbound.length && !out.unknown.length;
  return out;
}

// ---------------------------------------------------------------- changes
// Bind `code` to (layout, player, action, slot). A key already used elsewhere in the layout is swapped: that action
// takes this slot's old key (or loses that one key if this slot had none and it has another; if it would be left
// with none at all, the rebind is refused). Returns { ok, bindings, swapped, reason }.
export function rebind(b, layout, player, action, code, slot = 0) {
  if (!LAYOUTS[layout]) return { ok: false, reason: `layout ${layout}` };
  if (!BY_ID.has(action)) return { ok: false, reason: `action ${action}` };
  if (!bindable(code)) return { ok: false, reason: RESERVED.has(code) ? `${keyLabel(code)} IS KEPT BY THE GAME` : 'NOT A KEY' };
  if (slot < 0 || slot >= SLOTS) return { ok: false, reason: 'slot' };
  const nb = cloneBindings(b), maps = nb[layout];
  if (!maps[player]) return { ok: false, reason: `player ${player + 1}` };
  const mine = maps[player][action];
  const old = mine[slot] ?? null;
  if (old === code) return { ok: true, bindings: nb, swapped: null };
  let swapped = null;
  maps.forEach((m, p) => {
    for (const id of ACTION_IDS) {
      const list = m[id], i = list.indexOf(code);
      if (i < 0 || (p === player && id === action && i === slot)) continue;
      if (p === player && id === action) { list.splice(i, 1); continue; }           // (the same action's other slot)
      if (old) list[i] = old; else list.splice(i, 1);
      swapped = { player: p, action: id, code: old };
    }
  });
  if (slot < mine.length) mine[slot] = code; else mine.push(code);
  const v = validate(nb);
  if (v.unbound.length) return { ok: false, reason: `${actionOf(v.unbound[0].action).label} WOULD HAVE NO KEY` };
  return { ok: v.ok, bindings: nb, swapped, reason: v.ok ? null : 'conflict' };
}
// remove a slot's key (never the last key of an action)
export function unbindSlot(b, layout, player, action, slot) {
  const nb = cloneBindings(b), list = nb[layout]?.[player]?.[action];
  if (!list || slot >= list.length) return { ok: false, reason: 'nothing there' };
  if (list.length <= 1) return { ok: false, reason: 'AN ACTION KEEPS ONE KEY' };
  list.splice(slot, 1);
  return { ok: true, bindings: nb };
}
export function resetLayout(b, layout) {
  const d = defaultBindings(), nb = cloneBindings(b);
  nb[layout] = d[layout];
  return nb;
}

// ---------------------------------------------------------------- use
export function routes(b, layout) {
  const r = new Map();
  (b[layout] || []).forEach((m, player) => {
    for (const a of ACTIONS) for (const code of m[a.id] || []) if (!r.has(code)) r.set(code, { player, code: a.code, action: a.id });
  });
  return r;
}

// ---------------------------------------------------------------- storage (the caller's: localStorage or a stand-in)
export function loadBindings(storage) {
  let raw = null;
  try { raw = storage?.getItem?.(STORAGE_KEY) ?? null; } catch { raw = null; }
  if (!raw) return defaultBindings();
  try {
    const j = JSON.parse(raw);
    if (!j || j.version !== VERSION) return defaultBindings();
    const d = defaultBindings();
    const pick = (maps, defs) => defs.map((def, p) => Object.fromEntries(ACTION_IDS.map((id) => {
      const v = maps?.[p]?.[id];
      return [id, Array.isArray(v) && v.length && v.length <= SLOTS && v.every(bindable) ? [...v] : def[id]];
    })));
    const b = { version: VERSION, solo: pick(j.solo, d.solo), shared: pick(j.shared, d.shared) };
    // a stored layout that conflicts (edited by hand, or a key the defaults gained) falls back to its defaults
    for (const layout of Object.keys(LAYOUTS)) {
      const one = { version: VERSION, solo: layout === 'solo' ? b.solo : d.solo, shared: layout === 'shared' ? b.shared : d.shared };
      if (!validate(one).ok) b[layout] = d[layout];
    }
    return b;
  } catch { return defaultBindings(); }
}
export function saveBindings(storage, b) {
  if (!validate(b).ok) return false;
  try { storage?.setItem?.(STORAGE_KEY, JSON.stringify(b)); return true; } catch { return false; }
}

// ---------------------------------------------------------------- labels (the pixel font: A-Z 0-9 . , : ! ? ' " - + & / ( ) %)
const NAMED = {
  Space: 'SPACE', ShiftLeft: 'LSHIFT', ShiftRight: 'RSHIFT', ControlLeft: 'LCTRL', ControlRight: 'RCTRL', AltLeft: 'LALT', AltRight: 'RALT',
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Backspace: 'BKSP', Delete: 'DEL', Insert: 'INS', Home: 'HOME', End: 'END',
  PageUp: 'PGUP', PageDown: 'PGDN', Comma: ',', Period: '.', Slash: '/', Semicolon: 'SEMI', Quote: "'", BracketLeft: '(', BracketRight: ')',
  Backslash: 'BSLASH', Minus: '-', Equal: 'EQUAL', Backquote: 'TILDE', IntlBackslash: 'INTL', NumpadDecimal: 'NUM.', NumpadAdd: 'NUM+',
  NumpadSubtract: 'NUM-', NumpadMultiply: 'NUMX', NumpadDivide: 'NUM/',
};
export function keyLabel(code) {
  if (!code) return '-';
  if (NAMED[code]) return NAMED[code];
  let m = /^Key([A-Z])$/.exec(code); if (m) return m[1];
  m = /^Digit([0-9])$/.exec(code); if (m) return m[1];
  m = /^Numpad([0-9])$/.exec(code); if (m) return 'NUM' + m[1];
  return String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || '?';
}
