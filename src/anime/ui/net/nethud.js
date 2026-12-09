// ui/net/nethud.js - the in-match network HUD (directive 09 s.29): the connection widget (ping, signal bars, a
// warning word), name tags over human-controlled players, the notification feed, the CATCHING UP banner, the
// RECONNECTING overlay and RELOAD NEEDED. Presentation only: it reads client.state.
import { C, TXT, text, tw, fit, rect, frame, dither, bitmap, GLYPH, bars, meter, button, clean } from './gfx.js';

const KIND = { info: C.blue, join: C.green, leave: C.dim, warn: C.warn, bad: C.red, you: C.gold };
export const FEED_MAX = 6, FEED_LIFE = 5.5, FEED_KEEP = 12;

// the link's quality from the client's numbers
export function linkOf(st, stats = {}) {
  const rtt = Number.isFinite(st.rtt) ? st.rtt : null, jit = Number.isFinite(st.jitter) ? st.jitter : 0;
  const loss = Number.isFinite(st.loss) ? st.loss : Number.isFinite(stats.loss) ? stats.loss : 0;
  const bars = rtt == null ? 0 : rtt < 50 ? 4 : rtt < 90 ? 3 : rtt < 150 ? 2 : rtt < 250 ? 1 : 0;
  let warn = null;
  if (st.hashOk === false) warn = ['RESYNCING', 'bad'];
  else if (st.phase === 'catchup') warn = ['CATCHING UP', 'warn'];
  else if (loss >= 0.05) warn = ['PACKET LOSS', 'bad'];
  else if (rtt != null && rtt >= 150) warn = ['HIGH PING', rtt >= 250 ? 'bad' : 'warn'];
  else if (jit >= 40) warn = ['UNSTABLE LINK', 'warn'];
  return { rtt, bars, warn, col: bars >= 3 ? C.green : bars === 2 ? C.warn : C.red, pal: bars >= 3 ? TXT.green : bars === 2 ? TXT.warn : TXT.red };
}

export function createNetHud(env) {
  const catchPeak = { v: 0 };
  const track = (st) => { catchPeak.v = st.phase === 'catchup' ? Math.max(catchPeak.v, st.behind || 0) : 0; };

  function plate(ctx, x, y, w, h, stripe) { rect(ctx, C.ink, x - 1, y - 1, w + 2, h + 2); rect(ctx, C.panel, x, y, w, h); if (stripe) rect(ctx, stripe, x, y, 2, h); }

  // ---------------------------------------------------------------- the connection widget (top right)
  function widget(ctx, W) {
    const st = env.client.state, L = linkOf(st, env.client.stats);
    const mode = env.settings.widget; if (mode === 'off') return;
    if (mode === 'warn' && !L.warn) return;
    const label = L.rtt == null ? '-- MS' : `${Math.round(L.rtt)} MS`, w = 15 + 6 + tw(label) + 8, x = W - 6 - w, y = 6;
    plate(ctx, x, y, w, 12);
    bars(ctx, x + 4, y + 2, L.bars, L.col);
    text(ctx, label, x + 4 + 15 + 6, y + 3, L.pal);
    if (L.warn) {
      const [word, kind] = L.warn, ww = tw(word) + 18, wx = W - 6 - ww, wy = y + 15;
      plate(ctx, wx, wy, ww, 12, kind === 'bad' ? C.red : C.warn);
      bitmap(ctx, GLYPH.warn, wx + 6, wy + 3, kind === 'bad' ? C.red : C.warn);
      text(ctx, word, wx + 14, wy + 3, kind === 'bad' ? TXT.red : TXT.warn);
    }
  }

  // ---------------------------------------------------------------- the feed
  function feed(ctx, W, H, top) {
    if (!env.settings.feed) return;
    const t = env.t, live = env.feed.filter((n) => t - n.t0 < n.life).slice(-FEED_MAX);
    let y = top;
    for (const n of live) {
      const s = fit(n.text, Math.min(W - 24, 230)), w = tw(s) + 12, age = t - n.t0, fading = n.life - age < 0.5;
      rect(ctx, C.ink, 5, y - 1, w + 2, 13);
      if (fading) dither(ctx, C.panel, 0.5, 6, y, w, 11); else rect(ctx, C.panel, 6, y, w, 11);
      rect(ctx, KIND[n.kind] || C.blue, 6, y, 2, 11);
      text(ctx, s, 12, y + 2, n.kind === 'bad' ? TXT.red : n.kind === 'warn' ? TXT.warn : n.kind === 'you' ? TXT.gold : TXT.white);
      y += 13;
    }
    return y;
  }

  // ---------------------------------------------------------------- name tags (over the players)
  function tags(ctx, W, H) {
    for (const g of env.tagList) {
      const s = clean(g.text, 14, ''); if (!s) continue;
      const small = g.kind === 'ai' || g.kind === 'watch', w = tw(s) + (small ? 4 : 8), h = small ? 9 : 11;
      const x = Math.max(2, Math.min(W - w - 2, Math.round(g.x - w / 2))), y = Math.max(2, Math.min(H - h - 2, Math.round(g.y - h)));
      // (g.edge: the world's plates pick their own edge - the team colour, the lobby's grey, yours gold)
      const edge = g.kind === 'recovery' ? C.warn : g.edge || (g.self ? C.gold : C.team[g.team === 1 ? 1 : 0]);
      rect(ctx, C.ink, x - 1, y - 1, w + 2, h + 2);
      rect(ctx, C.panel, x, y, w, h - 1);
      rect(ctx, small && !g.edge ? C.edge : edge, x, y + h - 1, w, 1);
      // (the team colour as an accent on the plate itself: jerseys off in a match)
      if (g.accent) rect(ctx, edge, x, y, 2, h - 1);
      text(ctx, s, x + Math.floor((w - tw(s)) / 2) + (g.accent ? 1 : 0), y + (small ? 1 : 2), g.kind === 'recovery' || g.kind === 'pending' ? TXT.warn : g.self ? TXT.gold : small ? TXT.faint : TXT.white);
      // yours: a small gold pointer under the plate
      if (g.self) { const cx = x + (w >> 1); rect(ctx, C.ink, cx - 3, y + h + 1, 7, 2); rect(ctx, C.ink, cx - 2, y + h + 3, 5, 1); rect(ctx, C.gold, cx - 2, y + h + 1, 5, 1); rect(ctx, C.gold, cx - 1, y + h + 2, 3, 1); rect(ctx, C.gold, cx, y + h + 3, 1, 1); }
    }
  }

  // ---------------------------------------------------------------- banners
  function centre(ctx, W, H, w, h, y, edge = C.edgeHi) {
    const x = Math.floor((W - w) / 2); rect(ctx, C.ink, x - 1, y - 1, w + 2, h + 2); frame(ctx, x, y, w, h, C.panel, edge); return x;
  }
  function catchup(ctx, W, H) {
    const st = env.client.state, behind = Math.max(0, st.behind || 0);
    const k = catchPeak.v > 0 ? 1 - behind / catchPeak.v : 0, w = 156, h = 38, y = Math.max(24, Math.floor(H * 0.22)), x = centre(ctx, W, H, w, h, y, C.gold);
    text(ctx, 'CATCHING UP', x + Math.floor(w / 2), y + 6, TXT.gold, 'center');
    meter(ctx, x + 10, y + 17, w - 20, 5, k, C.gold);
    text(ctx, `${(behind / 60).toFixed(1)} S BEHIND THE MATCH`, x + Math.floor(w / 2), y + 27, TXT.faint, 'center');
  }
  function reconnecting(ctx, W, H) {
    dither(ctx, C.ink, 0.4, 0, 0, W, H);
    const n = env.attempt(), dots = '.'.repeat(1 + Math.floor(env.t * 2.5) % 3), offline = env.client.state.phase === 'offline';
    const w = 176, h = 44, y = Math.floor(H / 2) - 26, x = centre(ctx, W, H, w, h, y, C.warn);
    text(ctx, offline ? 'CONNECTION LOST' : 'RECONNECTING' + dots, x + Math.floor(w / 2), y + 8, TXT.warn, 'center');
    text(ctx, `ATTEMPT ${n}`, x + Math.floor(w / 2), y + 20, TXT.white, 'center');
    text(ctx, 'YOUR SEAT IS HELD FOR YOU', x + Math.floor(w / 2), y + 31, TXT.faint, 'center');
  }
  function reload(ctx, W, H) {
    rect(ctx, C.bg, 0, 0, W, H);
    const w = 196, h = 54, y = Math.floor(H / 2) - 30, x = centre(ctx, W, H, w, h, y, C.red);
    text(ctx, 'RELOAD NEEDED', x + Math.floor(w / 2), y + 8, TXT.red, 'center');
    text(ctx, 'THE GAME WAS UPDATED', x + Math.floor(w / 2), y + 20, TXT.white, 'center');
    const bw = tw('ENTER RELOAD THE PAGE') + 10; button(ctx, x + Math.floor((w - bw) / 2), y + 33, 'ENTER RELOAD THE PAGE', { on: true });
  }

  // a side with nobody on it (every seat open): the room waits for a player
  function waiting(ctx, W, H) {
    const w = 190, h = 30, y = Math.max(22, Math.floor(H * 0.16)), x = centre(ctx, W, H, w, h, y, C.gold);
    text(ctx, 'WAITING FOR A PLAYER' + '.'.repeat(1 + Math.floor(env.t * 2) % 3), x + Math.floor(w / 2), y + 6, TXT.gold, 'center');
    text(ctx, 'TAB THEN F ADDS AN AI', x + Math.floor(w / 2), y + 18, TXT.faint, 'center');
  }

  return { track, reload, widget, feed, tags, catchup, reconnecting, waiting };
}
