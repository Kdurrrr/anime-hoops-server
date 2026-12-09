// The lobby's ball machine, drawn (the user's requests 2026-12-07; the sim half is play/match.js LobbyMatch.machineWatch /
// machineStep). Soft, minimal pixel art in a storybook palette (warm brown outlines, never black; cream, sage,
// copper, wicker), at the world's 8 px / ft, standing at match.machine {x, y}: a rounded cream cabinet on wooden
// wheels with a porthole, a wicker basket of balls behind, and a dome turret whose copper barrel turns toward the
// player it will serve next (match.machine.aimAt), kicks back and puffs when it fires (match.machine.last).
// A small "E  BALL" tag floats over it while you have no ball. Presentation only: it reads the sim, never writes it.
//
//   machineDraw(getMatch, getMe?) -> { ground, under, air }   for anime.hooks.draw.* (depth-sorted with the players)
import { pixelText, PAL } from '../../render/pixelfont.js';

const PPF = 8;
const K = Object.freeze({
  line: '#3d2f2a', shadow: 'rgba(40,30,25,0.22)',
  cream: '#f1e6cc', creamHi: '#fbf5e6', creamLo: '#d8c6a2',
  sage: '#8fac86', sageHi: '#b4cba9', sageLo: '#6b8a66',
  wood: '#93623f', woodLo: '#6e4630',
  copper: '#c7864a', copperHi: '#eab47a', copperLo: '#8f5a32',
  wick: '#c39a62', wickLo: '#9c7442',
  glass: '#9fc7c9', glassHi: '#dff0ee',
  ball: '#df7a3a', ballHi: '#f2a66a', ballLo: '#a8522a',
  puff: 'rgba(250,246,236,0.85)',
});

const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

// a small ball (5 px): soft highlight, no hard seams at this size
function ball(c, x, y) {
  px(c, x + 1, y, 3, 5, K.ballLo); px(c, x, y + 1, 5, 3, K.ballLo);
  px(c, x + 1, y + 1, 3, 3, K.ball); px(c, x + 1, y + 1, 1, 1, K.ballHi);
}
// a rounded box with a warm outline: fill, a light left / top edge, a shaded right / bottom edge
function rbox(c, x, y, w, h, fill, hi, lo) {
  px(c, x + 1, y, w - 2, h, K.line); px(c, x, y + 1, w, h - 2, K.line);
  px(c, x + 1, y + 1, w - 2, h - 2, fill);
  px(c, x + 1, y + 2, 1, h - 4, hi); px(c, x + 2, y + 1, w - 4, 1, hi);
  px(c, x + w - 2, y + 2, 1, h - 4, lo); px(c, x + 2, y + h - 2, w - 4, 1, lo);
}
// the barrel: a short thick copper tube from (x, y) along screen angle a (depth squashed), recoil k (0..1)
function barrel(c, x, y, a, k) {
  const dx = Math.cos(a), dy = Math.sin(a) * 0.55, len = 9 - k * 3;
  const pts = [];
  for (let i = 2; i <= len; i++) pts.push([x + dx * i, y + dy * i]);
  for (const [bx, by] of pts) px(c, bx - 2, by - 2, 4, 4, K.line);
  for (const [bx, by] of pts) px(c, bx - 1, by - 1, 2, 2, K.copper);
  for (const [bx, by] of pts) px(c, bx - 1, by - 1, 1, 1, K.copperHi);
  const [ex, ey] = pts[pts.length - 1] || [x, y];
  px(c, ex - 2, ey - 2, 4, 4, K.copperLo); px(c, ex - 1, ey - 1, 2, 2, K.line);       // the muzzle ring
  return [ex, ey];
}

function drawMachine(c, x, y, a, kick, puff, tag) {
  // soft ground shadow
  px(c, x - 15, y - 1, 30, 4, K.shadow); px(c, x - 12, y + 3, 24, 1, K.shadow);
  // the wicker basket behind (balls peeking over the rim)
  const by = y - 30;
  ball(c, x - 13, by - 3); ball(c, x - 8, by - 4); ball(c, x - 3, by - 2);
  rbox(c, x - 15, by, 16, 9, K.wick, K.wick, K.wickLo);
  for (let i = 0; i < 3; i++) px(c, x - 13, by + 2 + i * 2, 12, 1, K.wickLo);
  // wheels: two wooden rounds
  for (const wx of [x - 11, x + 6]) { rbox(c, wx, y - 5, 6, 6, K.wood, K.wood, K.woodLo); px(c, wx + 2, y - 3, 2, 2, K.woodLo); }
  // the cabinet: cream, a sage band, a round porthole with a ball inside
  const top = y - 24;
  rbox(c, x - 13, top, 26, 21, K.cream, K.creamHi, K.creamLo);
  px(c, x - 12, top + 14, 24, 3, K.sage); px(c, x - 12, top + 14, 24, 1, K.sageHi); px(c, x - 12, top + 16, 24, 1, K.sageLo);
  rbox(c, x - 4, top + 4, 9, 8, K.glass, K.glassHi, K.glass);
  ball(c, x - 2, top + 6);
  px(c, x + 7, top + 6, 2, 2, puff > 0 ? K.copperHi : K.sageLo);                  // the little ready light
  // the turret: a sage collar, a cream dome, the barrel toward who's next
  const ty = top - 2 + Math.round(kick);
  rbox(c, x - 7, ty - 2, 14, 5, K.sage, K.sageHi, K.sageLo);
  const back = Math.sin(a) < 0;                                                        // aiming away: barrel behind the dome
  let muzzle = null;
  if (back) muzzle = barrel(c, x, ty - 4, a, kick);
  rbox(c, x - 5, ty - 8, 10, 8, K.cream, K.creamHi, K.creamLo);
  px(c, x - 2, ty - 6, 2, 1, K.creamHi);
  if (!back) muzzle = barrel(c, x, ty - 4, a, kick);
  // the puff when it fires
  if (puff > 0 && muzzle) {
    const r = Math.round(2 + (1 - puff) * 4), [mx, my] = muzzle;
    c.save(); c.globalAlpha = puff;
    px(c, mx - r, my - 1, r * 2, 3, K.puff); px(c, mx - 1, my - r, 3, r * 2, K.puff);
    c.restore();
  }
  if (tag) {
    const t = pixelText('E  BALL', PAL.white);
    c.drawImage(t, Math.round(x - t.width / 2), Math.round(top - 26 - (Math.floor(performance.now() / 450) % 2)));
  }
}

export function machineDraw(getMatch, getMe = null) {
  const view = new WeakMap();                             // machine -> { a } (the turret's shown angle, eased)
  let lastT = performance.now(), drawn = true;
  const toCam = (c, cam) => c.setTransform(1, 0, 0, 1, -cam.x, -cam.y);
  function paint(c) {
    const m = getMatch?.();
    const M = m?.lobby ? m.machine : null;
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    if (!M || !Number.isFinite(M.x) || !Number.isFinite(M.y)) return;
    let V = view.get(M); if (!V) view.set(M, (V = { a: Math.sin(M.face ?? 0) < 0 ? -Math.PI / 2 : Math.PI / 2 }));
    // aim: at whoever is next, else straight at the court
    const q = M.aimAt;
    const want = q?.pos ? Math.atan2(q.pos.y - M.y, q.pos.x - M.x) : (Math.sin(M.face ?? 0) < 0 ? -Math.PI / 2 : Math.PI / 2);
    const age = M.last ? (m.time ?? 0) - M.last.t : Infinity;
    const firing = age >= 0 && age < 0.3;
    const target = firing && Number.isFinite(M.last.ang) ? M.last.ang : want;
    const d = Math.atan2(Math.sin(target - V.a), Math.cos(target - V.a));
    V.a += d * Math.min(1, dt * 9);
    const kick = firing ? 2 * (1 - age / 0.3) : 0, puff = age >= 0 && age < 0.35 ? 1 - age / 0.35 : 0;
    const me = getMe?.();
    const tag = !!me && !me.ball && Math.hypot(me.pos.x - M.x, me.pos.y - M.y) < 45 && !(M.queue || []).includes(me);
    c.save();
    drawMachine(c, Math.round(M.x * PPF), Math.round(M.y * PPF), V.a, kick, puff, tag);
    c.restore();
  }
  const machineY = () => { const m = getMatch?.(); return m?.lobby && m.machine ? m.machine.y : null; };
  // depth: drawn just before the first group of players standing in front of it (draw.under), else after them all
  return {
    ground() { drawn = false; },
    under(c, rigs, cam) {
      const y = machineY();
      if (drawn || y == null || !cam || !rigs?.some((r) => (r.pos?.y ?? -Infinity) > y)) return;
      drawn = true; c.save(); toCam(c, cam); paint(c); c.restore();
    },
    air(c, cam) { if (drawn) return; drawn = true; c.save(); toCam(c, cam); paint(c); c.restore(); },
  };
}
