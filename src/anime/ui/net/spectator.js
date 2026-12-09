// ui/net/spectator.js - the spectator view (directive 09 s.30): a SPECTATING label, what the camera follows (the
// ball, a player, or free), and a prompt when a seat is free. The page reads `ui.spectate` and moves the camera.
//   , and .  follow the previous / next player    /  follow the ball    M  free camera     (only while spectating)
import { C, TXT, text, tw, fit, rect, clean } from './gfx.js';
import { seatView } from './roster.js';

export function createSpectator(env) {
  const follow = { mode: 'ball', slot: null };
  const seatList = () => (env.client.state.roster || []).map((e) => seatView(e, env.client.state)).sort((a, b) => a.slot - b.slot);

  function key(code) {
    if (env.client.state.role !== 'spectator') return false;
    const L = seatList();
    if (code === 'Comma' || code === 'Period') {
      if (!L.length) return true;
      const d = code === 'Period' ? 1 : -1, i = follow.mode === 'player' ? L.findIndex((s) => s.slot === follow.slot) : -1;
      const j = i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length;
      follow.mode = 'player'; follow.slot = L[j].slot; return true;
    }
    if (code === 'Slash') { follow.mode = 'ball'; follow.slot = null; return true; }
    if (code === 'KeyM') { follow.mode = 'free'; follow.slot = null; return true; }
    return false;
  }
  const freeSeats = () => seatList().filter((s) => s.takeable).length;

  // returns the y under what it drew (the feed starts there)
  function draw(ctx, W, H) {
    const st = env.client.state; if (st.role !== 'spectator') return 6;
    const L = seatList();
    if (follow.mode === 'player' && !L.some((s) => s.slot === follow.slot)) { follow.mode = 'ball'; follow.slot = null; }   // the player left
    const who = follow.mode === 'player' ? L.find((s) => s.slot === follow.slot) : null;
    const line = follow.mode === 'ball' ? 'FOLLOWING THE BALL' : follow.mode === 'free' ? 'FREE CAMERA' : `FOLLOWING ${fit(who?.name || (who?.kind === 'ai' ? 'AI' : who?.pos) || 'PLAYER', 80)}${who ? ' ' + who.pos : ''}`;
    const hint = ', . PLAYER  / BALL  M FREE';
    const w = Math.max(tw('SPECTATING') + 14, tw(line) + 10, tw(hint) + 10), x = 6, y = 6, h = 35;
    rect(ctx, C.ink, x - 1, y - 1, w + 2, h + 2); rect(ctx, C.panel, x, y, w, h); rect(ctx, C.blue, x, y, 2, h);
    text(ctx, 'SPECTATING', x + 8, y + 4, TXT.blue);
    text(ctx, line, x + 8, y + 14, TXT.white);
    text(ctx, hint, x + 8, y + 24, TXT.faint);
    // the prompt
    // (the world: the phone's Room app takes a seat - Tab opens nothing there)
    const free = freeSeats(), msg = env.world?.() ? (free ? 'ESC - ROOM APP TO TAKE A SEAT' : 'WATCHING - ESC FOR THE PHONE') : free ? 'PRESS TAB TO TAKE A SEAT' : 'ALL SEATS ARE TAKEN - TAB TO LOOK', pw = tw(msg) + 16, px = Math.floor((W - pw) / 2), py = H - 24;
    rect(ctx, C.ink, px - 1, py - 1, pw + 2, 15);
    rect(ctx, C.panel, px, py, pw, 13); rect(ctx, free ? C.gold : C.edge, px, py + 12, pw, 1);
    text(ctx, msg, px + 8, py + 3, free ? (Math.floor(env.t * 1.5) % 2 ? TXT.gold : TXT.white) : TXT.faint);
    return y + h + 4;
  }
  return { follow, key, draw, freeSeats };
}
