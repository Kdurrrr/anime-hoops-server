// play/view/readability.js - who is who and what is happening, readable under any aura (A8; directive 07 §5.1, §8.6,
// §10.4, §14.11, §15, §29.4). Drawn by the view's own hooks:
//   ground  team rings under the feet, the ball owner's ring, jump shadows (the body lifts off its shadow), the
//           protection cue (dribble frames: a bright broken ring; i-frames: a dotted pale one), the rooted fake
//   air     ball trails (shot / pass), overhead markers (you: an arrow; teammates: a diamond; opponents: a triangle;
//           in the team colour, ink-outlined, the ball owner with a ball pip), the pass target bracket, the
//           request marker, the ankle-broken status marker, block contact marks, the ball highlight, the block cue
// The air layer runs LAST (index.js keeps it at the end of hooks.draw.air) so auras never cover a marker.
// Presentation only: it reads athletes, balls and p.play, never writes them.
// Visibility (directive 08 §8.3, core/visibility.js): someone hidden from your team gets no ring, marker, owner arcs,
// protection cue or jump shadow; a translucent one (or your own / a teammate's ghost) gets them at his alpha.
import { ACT } from '../contracts.js';
import { tri, ring, disc, line, pattern, star4, lighten, darken } from '../../fx/raster.js';
import { COL } from './presets.js';
import { wx, wy, PPF, TAU, runOf, headTop, headXY, clamp } from './util.js';
import { crowdFactor } from './levels.js';

const INK = '#0c0b16';

// small sprites drawn once per colour (team rings, markers): one drawImage per athlete instead of a raster each frame
const SPR = new Map();
function sprite(key, w, h, ox, oy, paint) {
  let e = SPR.get(key);
  if (e === undefined) {
    e = null;
    if (typeof document !== 'undefined' && document.createElement) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d');
      if (g) { g.imageSmoothingEnabled = false; paint(g, ox, oy); e = { cv, ox, oy }; }
    }
    SPR.set(key, e);
    if (SPR.size > 200) SPR.delete(SPR.keys().next().value);
  }
  return e;
}
// draw `paint` centred at (X, Y) through the cache (or straight onto c when there is no canvas to cache in)
function cached(c, key, w, h, X, Y, paint) {
  const ox = w >> 1, oy = h >> 1, e = sprite(key, w, h, ox, oy, paint);
  if (e) c.drawImage(e.cv, Math.round(X) - e.ox, Math.round(Y) - e.oy);
  else paint(c, Math.round(X), Math.round(Y));
}

export function createReadability(V) {
  const protect = new Map();         // p -> Map(source -> { kind, t1, cat })
  const ankles = new Map();          // p -> { until, variant, ang, em }
  const requests = new Map();        // p -> until
  const rooted = new Set();
  const ownerFlash = new Map();      // p -> sim time
  const marks = [];                  // block contact marks { x, y, z, t0, t1 }
  const trails = [];                 // { ball, kind, col, xs, ys, zs, n, t0, max }
  let hl = { passer: null, target: null }, ballHiUntil = -1, clock = 0;

  // ---------------------------------------------------------------- state (from reactions.js)
  const R = {
    protectOn(p, cat, kind, t1, source) { let m = protect.get(p); if (!m) protect.set(p, m = new Map()); m.set(source || cat, { kind, t1, cat }); },
    protectOff(p, cat, source) { const m = protect.get(p); if (!m) return; m.delete(source || cat); if (!m.size) protect.delete(p); },
    ankleOn(p, o) { const old = ankles.get(p); if (old?.em) old.em.stop?.(); ankles.set(p, { ...o, em: null }); },
    ankleEmitter(p, em) { const a = ankles.get(p); if (a) a.em = em; else em?.stop?.(); },
    ankleOff(p) { const a = ankles.get(p); if (a?.em) a.em.stop?.(); ankles.delete(p); },
    requestOn(p, until) { requests.set(p, until); },
    requestOff(p) { requests.delete(p); },
    rootOn(p) { rooted.add(p); }, rootOff(p) { rooted.delete(p); },
    flashOwner(p) { ownerFlash.set(p, V.now()); },
    highlightBall(s) { ballHiUntil = V.now() + s; },
    contactMark(at, s) { marks.push({ x: at.x, y: at.y, z: at.z || 0, t0: V.now(), t1: V.now() + s }); if (marks.length > 6) marks.shift(); },
    highlight(passer, target) { if (passer === V.you()) hl = { passer, target }; },
    jumpCue() {},
    trail(ball, kind, col) {
      if (!ball || typeof ball.x !== 'number') return;
      const max = Math.max(4, Math.round(10 * Math.max(0.6, crowdFactor(V.world.athletes.length))));
      for (let i = trails.length - 1; i >= 0; i--) if (trails[i].ball === ball) trails.splice(i, 1);
      trails.push({ ball, kind, col: col || (kind === 'shot' ? '#ffb060' : '#ffffff'), xs: new Float32Array(max), ys: new Float32Array(max), zs: new Float32Array(max), n: 0, head: 0, t0: V.now(), life: kind === 'shot' ? 2.2 : 1.6, max });
      if (trails.length > 4) trails.shift();
    },
    counts: () => ({ protect: protect.size, ankles: ankles.size, requests: requests.size, rooted: rooted.size, marks: marks.length, trails: trails.length }),
    reset() { for (const a of ankles.values()) a.em?.stop?.(); protect.clear(); ankles.clear(); requests.clear(); rooted.clear(); ownerFlash.clear(); marks.length = 0; trails.length = 0; hl = { passer: null, target: null }; ballHiUntil = -1; },
    isProtected: (p) => protect.has(p), ankleOf: (p) => ankles.get(p) || null, requestOf: (p) => requests.get(p) ?? null,
  };

  // ---------------------------------------------------------------- per frame (after the sim)
  R.tick = (dt) => {
    clock += dt;
    const t = V.now(), live = V.world.athletes;
    for (const [p, m] of protect) { if (!live.includes(p)) { protect.delete(p); continue; } for (const [k, w] of m) if (t > w.t1 + 0.05) m.delete(k); if (!m.size) protect.delete(p); }
    for (const [p, a] of ankles) if (!live.includes(p) || t > a.until + 0.1) R.ankleOff(p);
    for (const [p, u] of requests) if (!live.includes(p) || t > u) requests.delete(p);
    for (const p of rooted) if (!live.includes(p) || !runOf(p, ACT.PUMP_FAKE)) rooted.delete(p);
    for (let i = marks.length - 1; i >= 0; i--) if (t > marks[i].t1) marks.splice(i, 1);
    if (hl.passer && (hl.passer !== V.you() || !hl.passer.ball)) hl = { passer: null, target: null };
    // trails: sample the ball while it flies free
    for (let i = trails.length - 1; i >= 0; i--) {
      const T = trails[i], b = T.ball, free = V.world.balls?.includes(b);
      if (!free || t - T.t0 > T.life) { T.fade = (T.fade ?? 0) + dt; if (T.fade > 0.15) trails.splice(i, 1); continue; }
      T.head = (T.head + 1) % T.max; T.xs[T.head] = b.x; T.ys[T.head] = b.y; T.zs[T.head] = b.z || 0; T.n = Math.min(T.max, T.n + 1);
    }
  };

  // ---------------------------------------------------------------- team identity
  function teamInfo(p) {
    const id = V.identity(p);
    if (id) return id;
    return null;
  }

  // what you see of p (1 = all; 0 = hidden from your team)
  const seeOf = (p) => { const vis = V.play?.layer?.visibility; return vis && vis.any() ? vis.alpha(V.you(), p) : 1; };

  // ---------------------------------------------------------------- ground
  R.drawGround = (c) => {
    const t = V.now(), you = V.you(), holder = V.holder();
    for (const p of V.world.athletes) {
      if (!p.pos || !p.J) continue;
      const va = seeOf(p);
      if (va <= 0.01) continue;
      c.globalAlpha = va < 1 ? va : 1;
      const X = wx(p.pos.x), Y = wy(p.pos.y), z = p.z || 0;
      // the jump shadow: a dithered ellipse on the floor that shrinks as the body rises off it
      if (z > 0.25 && !p.down) {
        const k = clamp(1 - z / 14, 0.45, 1), pf = pattern(INK, 0.55);
        if (pf) { c.fillStyle = pf; disc(c, X, Y, 1.05 * PPF * k, 0.55 * PPF * k); }
      }
      const id = teamInfo(p);
      const col = id?.col || null;
      if (col) {
        const w2 = p === you ? 2 : 1;
        cached(c, `ring${col}${w2}`, 26, 16, X, Y, (g, x, y) => {
          g.fillStyle = darken(col, 0.45); ring(g, x, y + 1, 1.25 * PPF, 0.62 * PPF, 1);
          g.fillStyle = col; ring(g, x, y, 1.25 * PPF, 0.62 * PPF, w2);
        });
      }
      if (p === holder) {
        // the ball owner: four bright arcs turning around the team ring
        const r = 1.6 * PPF, a0 = clock * 2.2, fl = ownerFlash.get(p), hot = fl != null && t - fl < 0.5;
        c.fillStyle = hot ? '#ffffff' : lighten(col || '#ffffff', 0.45);
        for (let i = 0; i < 4; i++) { const a = a0 + (i * TAU) / 4; ring(c, X, Y, r, r * 0.5, hot ? 2 : 1, a, a + 0.9); }
      }
      // protection: dribble frames = a bright broken ring spinning fast; i-frames = a dotted pale ring
      const pm = protect.get(p);
      if (pm) {
        let drib = false; for (const w of pm.values()) if (w.kind === 'dribble') drib = true;
        const r = 1.0 * PPF, blink = Math.floor(clock * 20) % 2;
        if (drib) {
          c.fillStyle = blink ? COL.protect : '#ffffff';
          for (let i = 0; i < 3; i++) { const a = -clock * 9 + (i * TAU) / 3; ring(c, X, Y, r, r * 0.55, 1, a, a + 1.4); }
        } else {
          c.fillStyle = COL.iframe;
          for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10 + clock; c.fillRect(Math.round(X + Math.cos(a) * r), Math.round(Y + Math.sin(a) * r * 0.55), 1, 1); }
        }
      }
      if (rooted.has(p)) {
        // the rooted fake: two little brackets pinning the feet
        c.fillStyle = '#d8d8f0';
        for (const s of [-1, 1]) { const x = X + s * 5; c.fillRect(x - (s > 0 ? 0 : 2), Y + 1, 3, 1); c.fillRect(x, Y - 1, 1, 3); }
      }
    }
    c.globalAlpha = 1;
  };

  // ---------------------------------------------------------------- air (last: over every aura)
  function arrow(c, X, Y, col) {     // pointing down at the head, ink-outlined
    c.fillStyle = INK; tri(c, X - 5, Y - 6, X + 5, Y - 6, X, Y + 1);
    c.fillStyle = col; tri(c, X - 3, Y - 5, X + 3, Y - 5, X, Y - 1);
  }
  function diamondMk(c, X, Y, col) {
    c.fillStyle = INK; for (let j = -3; j <= 3; j++) { const w = 3 - Math.abs(j); c.fillRect(X - w - 1, Y + j, w * 2 + 3, 1); }
    c.fillStyle = col; for (let j = -2; j <= 2; j++) { const w = 2 - Math.abs(j); c.fillRect(X - w, Y + j, w * 2 + 1, 1); }
  }
  function triUp(c, X, Y, col) {     // an opponent: a small triangle pointing up (distinct shape, not only colour)
    c.fillStyle = INK; tri(c, X - 4, Y + 3, X + 4, Y + 3, X, Y - 4);
    c.fillStyle = col; tri(c, X - 2, Y + 2, X + 2, Y + 2, X, Y - 2);
  }
  function ballPip(c, X, Y) {
    c.fillStyle = INK; disc(c, X, Y, 3, 3);
    c.fillStyle = COL.ball; disc(c, X, Y, 2, 2);
    c.fillStyle = COL.ballHi; c.fillRect(X - 1, Y - 1, 1, 1);
  }
  R.drawAir = (c) => {
    const t = V.now(), you = V.you(), holder = V.holder(), bob = Math.round(Math.sin(clock * 5) * 1);
    // ball trails (oldest faint, newest bright)
    for (const T of trails) {
      if (T.n < 2) continue;
      const fade = 1 - clamp((T.fade ?? 0) / 0.15, 0, 1);
      for (let k = 0; k < T.n - 1; k++) {
        const i = (T.head - k + T.max) % T.max, j = (T.head - k - 1 + T.max) % T.max, u = k / (T.n - 1);
        c.globalAlpha = Math.round((1 - u) * 4 * fade) / 4; if (c.globalAlpha <= 0) continue;
        c.fillStyle = u < 0.25 ? '#ffffff' : T.col;
        line(c, wx(T.xs[i]), wy(T.ys[i], T.zs[i]), wx(T.xs[j]), wy(T.ys[j], T.zs[j]), u < 0.4 ? 2 : 1);
      }
      c.globalAlpha = 1;
    }
    // the ball highlight (a steal): a white ring flicking around the ball
    if (t < ballHiUntil) {
      const b = holder?.ball || V.play.gameBall?.();
      if (b) { c.fillStyle = Math.floor(clock * 24) % 2 ? '#ffffff' : COL.gold; ring(c, wx(b.x), wy(b.y, b.z || 0), 5, 5, 1); }
    }
    // block contact marks: an X and a ring exactly where the ball was stopped
    for (const m of marks) {
      const u = (t - m.t0) / (m.t1 - m.t0), X = wx(m.x), Y = wy(m.y, m.z), r = 3 + u * 4;
      c.fillStyle = u < 0.5 ? '#ffffff' : '#ffe6a0';
      line(c, X - 3, Y - 3, X + 3, Y + 3, 1); line(c, X - 3, Y + 3, X + 3, Y - 3, 1);
      if (u < 0.7) ring(c, X, Y, r, r, 1);
    }
    for (const p of V.world.athletes) {
      if (!p.pos || !p.J) continue;
      const va = seeOf(p);
      if (va <= 0.01) continue;
      c.globalAlpha = va < 1 ? va : 1;
      const h = headXY(p), X = wx(h.x), Y = wy(h.y, headTop(p)) - 7 + (p === you ? bob : 0);
      const id = teamInfo(p), col = id?.col || null;
      const fl = ownerFlash.get(p), hot = fl != null && t - fl < 0.5;
      if (col) {
        const mc = hot ? '#ffffff' : p === you ? COL.you : col;
        if (p === you) cached(c, `arrow${mc}`, 13, 10, X, Y - 3, (g, x, y) => arrow(g, x, y + 3, mc));
        else if (id.mate) cached(c, `dia${mc}`, 11, 9, X, Y - 2, (g, x, y) => diamondMk(g, x, y, mc));
        else cached(c, `tri${mc}`, 11, 10, X, Y - 2, (g, x, y) => triUp(g, x, y, mc));
      } else if (p === you) cached(c, `arrow${COL.you}`, 13, 10, X, Y - 3, (g, x, y) => arrow(g, x, y + 3, COL.you));
      if (p === holder) cached(c, 'ballpip', 9, 9, X + 7, Y - 3, (g, x, y) => ballPip(g, x, y));
      // the block cue: a defender in the air with a jump running -> two bright bars over the hands
      const jr = runOf(p, ACT.JUMP);
      if (jr && !p.ball && (p.z || 0) > 0.4) {
        c.fillStyle = '#ffffff';
        for (const s of [-1, 1]) { const hd = p.J.hand?.[s]; if (hd) { const hx = wx(hd.x), hy = wy(hd.y, hd.z || 0); c.fillRect(hx - 1, hy - 4, 3, 1); c.fillRect(hx, hy - 6, 1, 2); } }
      }
      // asking for the ball: a pixel hand-up bubble, blinking slowly (teammates of yours and you)
      if (requests.has(p) && (!you || V.sameTeam(p, you))) {
        const bx = X - 10, by = Y - 6, on = Math.floor(clock * 4) % 2;
        c.fillStyle = INK; c.fillRect(bx - 1, by - 1, 7, 9);
        c.fillStyle = on ? '#ffffff' : COL.gold; c.fillRect(bx, by, 5, 7);
        c.fillStyle = INK; c.fillRect(bx + 2, by + 1, 1, 3); c.fillRect(bx + 2, by + 5, 1, 1);
      }
      // ankle-broken: three small stars turning over the head until the get-up
      const an = ankles.get(p);
      if (an && t < an.until) {
        const zz = Math.max(1.6, (p.J.head?.z || 2) + 0.6), cx = wx(h.x), cy = wy(h.y, zz);
        for (let i = 0; i < 3; i++) {
          const a = clock * 5 + (i * TAU) / 3, sxp = Math.round(cx + Math.cos(a) * 6), syp = Math.round(cy - 2 + Math.sin(a) * 2);
          c.fillStyle = i === 0 ? '#ffffff' : '#bcd6ff'; star4(c, sxp, syp, 2);
        }
      }
    }
    c.globalAlpha = 1;
    // the pass target (yours): ink-backed corner brackets around the highlighted teammate
    if (hl.target && hl.passer === you && you?.ball && V.world.athletes.includes(hl.target) && seeOf(hl.target) > 0.01) {
      const q = hl.target, h = headXY(q), X = wx(q.pos.x), Y0 = wy(h.y, headTop(q)) - 2, Y1 = wy(q.pos.y) + 2, w = 7;
      const pulse = Math.floor(clock * 8) % 2;
      for (const [col, o] of [[INK, 1], [pulse ? '#ffffff' : COL.gold, 0]]) {
        c.fillStyle = col;
        for (const s of [-1, 1]) {
          const x = X + s * (w + o);
          c.fillRect(Math.min(x, x - s * 3), Y0 - o, 4, 1); c.fillRect(x, Y0 - o, 1, 4);
          c.fillRect(Math.min(x, x - s * 3), Y1 + o, 4, 1); c.fillRect(x, Y1 + o - 3, 1, 4);
        }
      }
    }
  };
  return R;
}
