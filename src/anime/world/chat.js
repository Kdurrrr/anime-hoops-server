// Chat (the user's request 2026-12-07: "add a chat feature where u can send msgs"): Enter opens a line at the top
// left, Enter sends it to everybody in your room or plaza (client.chat -> the server relays it as 'chat'), Esc closes
// it. The last lines stay on screen for a while and fade; all of them show while you type. Drawn with the net UI's
// pixel text (ui/net/gfx.js). While it is open the game gets no keys (net-main.js asks isOpen first).
//
//   createChat({ client, gfx: { text, tw, rect, clean, C, TXT }, now? }) -> chat
//     chat.open() / close() / isOpen      chat.key(e) -> true when it used the key (only while open)
//     chat.draw(ctx, W, H)                 screen space          chat.dispose()

const KEEP = 8, SHOW_S = 12, FADE_S = 2, MAX = 120;

export function createChat({ client, gfx, now = () => performance.now() / 1000 }) {
  const { text, tw, rect, clean, C, TXT } = gfx;
  const lines = [];
  let open = false, draft = '', caretT = 0, input = null;

  const onChat = (m) => {
    if (!m || !m.text) return;
    lines.push({ name: clean(m.name || 'player', 16, 'player'), text: clean(m.text, MAX, ''), self: !!m.self, t: now() });
    while (lines.length > KEEP) lines.shift();
  };
  const offChat = client?.on?.('chat', onChat) || null;

  // a hidden text field takes the typing (keyboard layouts, paste, IME); the canvas shows what it holds
  function field() {
    if (input || typeof document === 'undefined') return input;
    input = document.createElement('input');
    Object.assign(input, { type: 'text', maxLength: MAX, autocomplete: 'off', spellcheck: false });
    Object.assign(input.style, { position: 'fixed', left: '-9999px', top: '0', opacity: '0', width: '10px' });
    input.addEventListener('input', () => { draft = input.value.slice(0, MAX); });
    document.body.appendChild(input);
    return input;
  }
  const api = {
    get isOpen() { return open; },
    open() {
      open = true; draft = ''; caretT = now();
      const f = field(); if (f) { f.value = ''; f.focus(); }
    },
    close() { open = false; draft = ''; if (input) { input.value = ''; input.blur(); } },
    key(e) {
      if (!open) return false;
      if (e.code === 'Escape') { api.close(); return true; }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        const t = (input ? input.value : draft).trim();
        if (t) client?.chat?.(t);
        api.close();
        return true;
      }
      return true;                                        // (every other key types: the game gets none)
    },
    draw(c, W, H) {
      // top left (the ability HUD owns the bottom left): the lines oldest first, then the line being typed
      const t = now(), x = 6, lh = 11;
      let y = 8;
      const shown = lines.filter((L) => open || t - L.t <= SHOW_S);
      for (const L of shown) {
        const a = open ? 1 : Math.max(0, Math.min(1, (SHOW_S - (t - L.t)) / FADE_S));
        if (a <= 0) continue;
        c.save(); c.globalAlpha = a;
        const nm = `${L.name}:`, nw = tw(nm), w = Math.min(W - 12, nw + tw(L.text) + 12);
        rect(c, 'rgba(11,10,20,0.62)', x - 1, y - 1, w + 2, lh + 1);
        text(c, nm, x + 2, y + 1, L.self ? TXT.gold : TXT.green, 'left');
        text(c, L.text, x + 2 + nw + 4, y + 1, TXT.white, 'left');
        c.restore();
        y += lh + 1;
      }
      if (open) {
        const s = `SAY: ${clean(draft, MAX, '')}${Math.floor((t - caretT) * 2) % 2 ? '' : '_'}`;
        const w = Math.min(W - 12, Math.max(140, tw(s) + 10));
        y += 2;
        rect(c, C.ink, x - 1, y - 1, w + 2, lh + 3); rect(c, C.gold, x - 1, y + lh + 1, w + 2, 1); rect(c, C.panel, x, y, w, lh + 1);
        text(c, s, x + 4, y + 2, TXT.white, 'left');
      }
    },
    dispose() { offChat?.(); input?.remove?.(); input = null; },
  };
  return api;
}
