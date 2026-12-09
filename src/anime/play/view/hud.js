// play/view/hud.js - the play layer's HUD pieces (A8; directive 07 §30), drawn on the game canvas in the pixel font.
// The lead mounts them (hooks.draw.screen); each is also callable alone:
//   charges.draw(ctx, W, H)     the dribble charges, ALWAYS visible (bottom left, above the bar's meters): one diamond per charge, a refill bar
//                               counting to the moment they all come back, Zone-raised extra charges in the Zone colour
//   fails.draw(ctx, W, H)       why your press did nothing: a small icon + a short word over your head for about a
//                               second, keyed by the act:fail reason, with a quiet blip (no stack of text)
//   scoreboard.draw(ctx, W, H)  team matches (AnimeMatch.hudState): the two scores in the team colours, the clock
//                               (red in the last 10 s), who has the ball, the match state (get ready, score, buzzer,
//                               results)
//   draw(ctx, W, H)             all three
// Presentation only: it reads p.play, the bus events and the match's hudState; it changes nothing.
import { pixelText } from '../../../render/pixelfont.js';
import { REASON, EV } from '../contracts.js';
import { COL } from './presets.js';
import { PP, sx, sy, headTop, headXY, clamp } from './util.js';

const INK = '#0b0a14', PANEL = '#191630', EDGE = '#3a3658';
const lt = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k)); return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`; };
const text = (ctx, s, x, y, pal, align = 'left') => {
  const c = pixelText(String(s), pal);
  const X = Math.round(align === 'center' ? x - c.width / 2 : align === 'right' ? x - c.width : x);
  ctx.drawImage(c, X, Math.round(y));
  return c.width;
};

// the failed-action icons: 7x7, '#' = the icon colour, 'o' = ink
const ICONS = {
  ball: ['..###..', '.#####.', '##.#.##', '#######', '##.#.##', '.#####.', '..###..'],
  noBall: ['#.###..', '.#####.', '##.#.##', '###.###', '##.#.##', '.#####.', '..###.#'],
  empty: ['...#...', '..#.#..', '.#...#.', '#.....#', '.#...#.', '..#.#..', '...#...'],
  target: ['.#.#.#.', '#.....#', '.......', '#..#..#', '.......', '#.....#', '.#.#.#.'],
  clock: ['.#####.', '#..#..#', '#..#..#', '#..###.', '#.....#', '#.....#', '.#####.'],
  cross: ['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'],
  hourglass: ['#######', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#.#.#.', '#######'],
  up: ['...#...', '..###..', '.#.#.#.', '#..#..#', '...#...', '...#...', '...#...'],
  down: ['...#...', '...#...', '...#...', '#..#..#', '.#.#.#.', '..###..', '...#...'],
  root: ['#.....#', '#.....#', '#.....#', '#######', '..#.#..', '..#.#..', '.##.##.'],
  pause: ['.......', '.##.##.', '.##.##.', '.##.##.', '.##.##.', '.##.##.', '.......'],
  star: ['...#...', '...#...', '.#####.', '..###..', '.##.##.', '.#...#.', '.......'],
  q: ['.####..', '#....#.', '....#..', '...#...', '...#...', '.......', '...#...'],
};
// reason -> [icon, label] (the words stay short; nothing for reasons the player can't act on)
export const FAIL_VIEW = Object.freeze({
  [REASON.NO_BALL]: ['noBall', 'NO BALL'], [REASON.HAS_BALL]: ['ball', 'HAS BALL'], [REASON.NO_CHARGES]: ['empty', 'NO DRIBBLES'],
  [REASON.NO_TARGET]: ['target', 'NO TARGET'], [REASON.NO_HIGHLIGHT]: ['target', 'NO TEAMMATE'], [REASON.COOLDOWN]: ['clock', 'COOLDOWN'],
  [REASON.BAD_SPOT]: ['cross', 'BAD SPOT'], [REASON.BUSY]: ['hourglass', 'BUSY'], [REASON.AIR]: ['up', 'IN THE AIR'],
  [REASON.GROUND]: ['down', 'ON THE FLOOR'], [REASON.ROOTED]: ['root', 'ROOTED'], [REASON.DEAD]: ['pause', 'DEAD BALL'],
  [REASON.DOWN]: ['star', 'DOWN'], [REASON.CONTROL]: ['star', 'NO CONTROL'], [REASON.INBOUND]: ['ball', 'PASS IT IN'],
});
const SILENT = new Set([REASON.NOT_BUILT, REASON.UNKNOWN, REASON.EXPIRED, REASON.CINE]);
function icon(ctx, name, X, Y, col) {
  const rows = ICONS[name] || ICONS.q;
  ctx.fillStyle = INK; ctx.fillRect(X - 1, Y - 1, 9, 9);
  ctx.fillStyle = col;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (rows[j][i] === '#') ctx.fillRect(X + i, Y + j, 1, 1);
}
function diamond(ctx, X, Y, r, fill, edge) {
  ctx.fillStyle = edge; for (let j = -r - 1; j <= r + 1; j++) { const w = r + 1 - Math.abs(j); ctx.fillRect(X - w, Y + j, w * 2 + 1, 1); }
  if (!fill) return;
  ctx.fillStyle = fill; for (let j = -r + 1; j <= r - 1; j++) { const w = r - 1 - Math.abs(j); ctx.fillRect(X - w, Y + j, w * 2 + 1, 1); }
}

export function createHud(V, opts = {}) {
  let tt = 0;
  const ch = { flash: new Map(), shine: -9, spent: [], rt0: null, rt1: null };
  const fail = { reason: null, t: -9, n: 0, lastSfx: -9 };
  const sb = { last: [0, 0], flash: [-9, -9] };

  // ---------------------------------------------------------------- events (index.js forwards them)
  function onEvent(type, e) {
    const you = V.you();
    if (type === EV.CHARGES && e.who === you) {
      if (e.why === 'spend') { ch.flash.set(e.n, tt); ch.rt0 = e.t ?? V.now(); ch.rt1 = e.refillAt ?? null; }
      else if (e.why === 'regen' || e.why === 'refill') { ch.shine = tt; ch.rt0 = ch.rt1 = null; V.sfx('play.charge', null, null, 0.5); }
      else if (e.why === 'max') { ch.shine = tt; ch.flash.set(e.max - 1, tt); }
      else if (e.why === 'refund') ch.flash.set(e.n - 1, tt);
    } else if (type === EV.ACT_FAIL && e.who === you) {
      if (SILENT.has(e.reason)) return;
      const now = V.now(), same = fail.reason === e.reason && now - fail.t < 0.5;
      fail.reason = e.reason; fail.t = now; fail.act = e.act; fail.n++;
      if (!same && now - fail.lastSfx > 0.4) { fail.lastSfx = now; V.sfx('play.fail', null, null, 0.5); }
    }
  }

  // ---------------------------------------------------------------- the dribble charges (always visible)
  function chargeState(p) {
    const base = Math.max(0, Math.round(PP('dribble.charges', null, 3) ?? 3));
    const c = p?.play?.charges;
    if (!c) { const m = Math.max(0, Math.round(PP('dribble.charges', p, base) ?? base)); return { n: m, max: m, base, refillAt: null }; }
    return { n: c.n, max: c.max, base, refillAt: c.refillAt ?? null };
  }
  const charges = {
    state: () => chargeState(V.you()),
    draw(ctx, W, H) {
      const you = V.you(); if (!you) return;
      const s = chargeState(you), now = V.now();
      // (above ui/bar.js's meters, and higher still while a two-line skill name makes the bar taller: bar.layout.top)
      const top = V.view?.bar?.layout?.top, x0 = opts.chargesX ?? 7, y0 = (opts.chargesY ?? Math.min(H - 58, Number.isFinite(top) ? top - 18 : H - 58));
      const n = Math.max(s.max, s.base), span = n * 10 + 2;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = INK; ctx.fillRect(x0 - 2, y0 - 12, Math.max(span, 46) + 4, 26);
      ctx.fillStyle = PANEL; ctx.fillRect(x0 - 1, y0 - 11, Math.max(span, 46) + 2, 24);
      text(ctx, 'DRIBBLE', x0 + 1, y0 - 11, you.ball ? ['#e6f8ff', COL.protectDim] : ['#8c88a8', '#6c688a']);
      for (let i = 0; i < n; i++) {
        const X = x0 + 5 + i * 10, Y = y0 + 5, extra = i >= s.base, have = i < s.n;
        const col = extra ? COL.zone : COL.protect, f = ch.flash.get(i), hot = f != null && tt - f < 0.25;
        const sh = tt - ch.shine < 0.3;
        diamond(ctx, X, Y, 3, have ? (hot || sh ? '#ffffff' : col) : null, have ? (extra ? '#2a6a8a' : '#2a5a6a') : hot ? '#ffffff' : EDGE);
        if (!have) { ctx.fillStyle = '#2a2640'; ctx.fillRect(X, Y, 1, 1); }
        if (extra) { ctx.fillStyle = COL.zone; ctx.fillRect(X - 1, Y - 6, 3, 1); ctx.fillRect(X, Y - 7, 1, 3); }
      }
      // the refill: every charge comes back at once, at refillAt
      if (s.refillAt != null && s.n < s.max) {
        const t0 = ch.rt0 ?? (s.refillAt - (PP('dribble.regen.empty', you, 4) ?? 4)), k = clamp((now - t0) / Math.max(0.05, s.refillAt - t0), 0, 1);
        const w = span - 2;
        ctx.fillStyle = '#05040c'; ctx.fillRect(x0 + 1, y0 + 11, w, 2);
        ctx.fillStyle = k > 0.85 && Math.floor(tt * 10) % 2 ? '#ffffff' : COL.protectDim; ctx.fillRect(x0 + 1, y0 + 11, Math.round(w * k), 2);
      }
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- failed-action feedback (subtle, keyed by reason)
  const fails = {
    state: () => ({ reason: fail.reason, t: fail.t, n: fail.n, act: fail.act ?? null, showing: fail.reason != null && V.now() - fail.t < 1.0 }),
    draw(ctx) {
      const you = V.you(), cam = V.view?.cam;
      if (!you || !cam || fail.reason == null) return;
      const age = V.now() - fail.t; if (age > 1.0 || age < 0) return;
      const [ic, label] = FAIL_VIEW[fail.reason] || ['q', String(fail.reason).toUpperCase()];   // (whole, never cut)
      const h = headXY(you), X = sx(h.x, cam), Y = sy(h.y, headTop(you), cam) - 22 - Math.round(Math.min(1, age / 0.12) * 3);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = age > 0.7 ? Math.round((1 - (age - 0.7) / 0.3) * 4) / 4 : 1;
      const w = (label.length * 6) + 12;
      icon(ctx, ic, X - Math.round(w / 2), Y, COL.fail);
      text(ctx, label, X - Math.round(w / 2) + 10, Y - 1, [COL.failHi, COL.fail]);
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- scoreboard and timer (team matches)
  const STATE_WORD = { prep: 'GET READY', tip: 'TIP', scoreReset: 'SCORE', restart: 'RESTART', ending: 'BUZZER' };
  const scoreboard = {
    state() {
      const m = V.play.getMatch?.();
      if (!m?.hudState || typeof m.clockText !== 'function' || m.lobby) return null;
      const s = m.hudState();
      if (s.lobby) return null;                    // (the world's lobby: no score, no clock - directive 11)
      return { home: s.you?.score ?? 0, away: s.them?.score ?? 0, cols: [s.you?.col, s.them?.col], clock: s.clock, state: s.state, poss: m.possTeam ?? null, over: s.over, mode: m.mode, left: m.clock };
    },
    draw(ctx, W) {
      const s = scoreboard.state(); if (!s) return;
      if (s.home !== sb.last[0]) { sb.flash[0] = tt; sb.last[0] = s.home; }
      if (s.away !== sb.last[1]) { sb.flash[1] = tt; sb.last[1] = s.away; }
      const cx = Math.round(W / 2), y = opts.scoreY ?? 4, bw = 34, cw = 36;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = INK; ctx.fillRect(cx - bw - cw / 2 - 1, y - 1, bw * 2 + cw + 2, 16);
      for (const [k, X] of [[0, cx - cw / 2 - bw], [1, cx + cw / 2]]) {
        const col = s.cols[k] || (k ? '#3a7fe2' : '#e2483a'), hot = tt - sb.flash[k] < 0.6 && Math.floor(tt * 8) % 2;
        ctx.fillStyle = hot ? '#ffffff' : col; ctx.fillRect(X, y, bw, 14);
        ctx.fillStyle = lt(col, 0.35); ctx.fillRect(X, y, bw, 1);
        text(ctx, String(k ? s.away : s.home), X + bw / 2, y + 2, ['#ffffff', '#f0f0f0'], 'center');
        if (s.poss === k) { ctx.fillStyle = '#ffffff'; const px = k ? X + bw - 5 : X + 2; for (let j = -2; j <= 2; j++) ctx.fillRect(k ? px + Math.abs(j) : px, y + 7 + j, 3 - Math.abs(j), 1); }
      }
      ctx.fillStyle = PANEL; ctx.fillRect(cx - cw / 2, y, cw, 14);
      const late = Number.isFinite(s.left) && s.left > 0 && s.left <= 10;
      if (s.clock) text(ctx, s.clock, cx, y + 2, late && Math.floor(tt * 4) % 2 ? ['#ffc0c0', '#ff4d6d'] : ['#ffffff', '#c8c6e0'], 'center');
      // the state line
      let word = STATE_WORD[s.state] || null;
      // the inbound after a basket (play/inbound.js): the scorer sees what to do and how long he has
      const I = V.play.inbound?.current?.();
      if (I && !word) word = I.who === V.you() ? `PASS IT IN ${Math.ceil(V.play.inbound.left())}` : 'INBOUND';
      if (s.over) word = s.over.tie ? 'DRAW' : s.over.winner === 0 ? 'HOME WINS' : 'AWAY WINS';
      if (word) text(ctx, word, cx, y + 16, ['#fff1a8', '#ffb627'], 'center');
      ctx.restore();
    },
  };

  return {
    onEvent, charges, fails, scoreboard,
    tick(dt) { tt += dt; for (const [k, v] of ch.flash) if (tt - v > 1) ch.flash.delete(k); },
    draw(ctx, W, H) { scoreboard.draw(ctx, W, H); charges.draw(ctx, W, H); fails.draw(ctx, W, H); },
    reset() { ch.flash.clear(); ch.shine = -9; ch.rt0 = ch.rt1 = null; fail.reason = null; fail.t = -9; fail.n = 0; sb.last = [0, 0]; sb.flash = [-9, -9]; },
  };
}
