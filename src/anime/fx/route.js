// fx/route.js - fx3 (directive 10 s.6.7): the route ribbon of ACE's 100% Drive. The sim owns the route (planning,
// clamping, eligibility); this only draws what it is given, on REAL time (the planning state may freeze the sim).
//
//   const r = v3.route(ace, { id: 'ace' })
//   r.set(points, { eligible })   points [{ x, y }] in feet (the sim's clamped route); eligible = the sim's verdict on
//                                 the endpoint (in the paint). Call again whenever the plan changes.
//   r.execute(progress?)          the run: progress 0..1 along the route, or omitted = the athlete's nearest point
//   r.end()                       collapse and fade (0.45 s); r.alive, r.state ('plan' | 'run' | 'fade'), r.length (ft)
//
// Planning look: a dark navy dithered glow band, a cobalt band, a white-blue 1 px core; curved chevrons and small
// particles travelling forward; a start ring; the endpoint: eligible = a bright closed double ring with four ticks
// closing in (the finishing indication), not eligible = a dim broken ring (never shows a basket that isn't there).
// Execution look: the ribbon doubles in width and brightens, the travelled part burns out behind the athlete, white
// electrical flashes at sharp turns (profile 'ace' impact routeTurn), floor sparks at plants (routePlant) and a
// sequence of afterimages along the way (budget v3Ghosts per second). The low quality keeps the whole ribbon and both
// markers (a pass line / telegraph); it only drops the travelling particles and the ghosts.
import { line, ring as ringPx, disc, diamond } from './raster.js';
import { dith } from './prims.js';
import { LAYER } from './layers.js';
import { dOf } from './dscale.js';
import { ACE_PAL } from './profiles3.js';
import { motionScale } from './quality.js';
import { TAU } from './util.js';

const MAXP = 160;
export function createRoutes(core, deps) {
  const list = [];
  const A = ACE_PAL;

  function route(p, o = {}) {
    const R = {
      p, o, d: o.d || dOf(p), pts: new Float32Array(MAXP * 2), cum: new Float32Array(MAXP), n: 0, L: 0, eligible: false, state: 'plan',
      t: 0, fade: 0, prog: 0, turns: [], plants: [], fired: new Set(), ghostT: 0, sparkT: 0, alive: true,
      cols: o.cols || { glow: A.navy, band: A.cobalt, hot: A.blue, core: A.core, ok: A.cyan, dim: A.indigo },
      set(points, opt = {}) { setPts(R, points); R.eligible = !!opt.eligible; return R; },
      execute(progress) { if (R.state === 'plan') { R.state = 'run'; R.fired.clear(); } if (typeof progress === 'number') R.prog = Math.max(R.prog, Math.min(1, progress)); else R.prog = Math.max(R.prog, nearest(R)); return R; },
      end() { if (R.state !== 'fade') { R.state = 'fade'; R.fade = 0; } return R; },
      get length() { return R.L; },
    };
    list.push(R);
    return R;
  }
  // resample into the buffer (up to MAXP points, at least 0.25 D apart), with cumulative length, turns and plants
  function setPts(R, points) {
    R.n = 0; R.L = 0; R.turns.length = 0; R.plants.length = 0;
    if (!points || !points.length) return;
    const step = Math.max(0.05, 0.25 * R.d);
    let lx = points[0].x, ly = points[0].y;
    push(R, lx, ly);
    for (let i = 1; i < points.length && R.n < MAXP; i++) {
      const x = points[i].x, y = points[i].y, dd = Math.hypot(x - lx, y - ly);
      if (dd < step && i < points.length - 1) continue;
      push(R, x, y); lx = x; ly = y;
    }
    // sharp turns: heading change over ~1 D > 0.6 rad; plants every ~2.2 D
    const look = Math.max(1, Math.round(R.d / step));
    let nextPlant = 2.2 * R.d;
    for (let i = look; i < R.n - look; i++) {
      const h0 = Math.atan2(R.pts[i * 2 + 1] - R.pts[(i - look) * 2 + 1], R.pts[i * 2] - R.pts[(i - look) * 2]);
      const h1 = Math.atan2(R.pts[(i + look) * 2 + 1] - R.pts[i * 2 + 1], R.pts[(i + look) * 2] - R.pts[i * 2]);
      const dh = Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)));
      if (dh > 0.6 && (!R.turns.length || R.cum[i] - R.cum[R.turns[R.turns.length - 1]] > R.d)) R.turns.push(i);
      if (R.cum[i] >= nextPlant) { R.plants.push(i); nextPlant += 2.2 * R.d; }
    }
  }
  function push(R, x, y) {
    const k = R.n;
    if (k > 0) R.L += Math.hypot(x - R.pts[k * 2 - 2], y - R.pts[k * 2 - 1]);
    R.pts[k * 2] = x; R.pts[k * 2 + 1] = y; R.cum[k] = R.L; R.n++;
  }
  // the point at arc length s (feet) -> out {x, y, h}
  const P = { x: 0, y: 0, h: 0 };
  function at(R, s) {
    if (R.n < 2) { P.x = R.pts[0]; P.y = R.pts[1]; P.h = 0; return P; }
    s = Math.max(0, Math.min(R.L, s));
    let i = 1;
    while (i < R.n - 1 && R.cum[i] < s) i++;
    const s0 = R.cum[i - 1], s1 = R.cum[i], f = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
    const x0 = R.pts[i * 2 - 2], y0 = R.pts[i * 2 - 1], x1 = R.pts[i * 2], y1 = R.pts[i * 2 + 1];
    P.x = x0 + (x1 - x0) * f; P.y = y0 + (y1 - y0) * f; P.h = Math.atan2(y1 - y0, x1 - x0);
    return P;
  }
  function nearest(R) {
    const p = R.p;
    if (!p || !p.pos || R.n < 2 || R.L <= 0) return R.prog;
    let best = R.prog * R.L, bd = 1e9;
    for (let i = 0; i < R.n; i++) {
      if (R.cum[i] < R.prog * R.L - R.d) continue;                 // never backwards past a body length
      const dd = Math.hypot(R.pts[i * 2] - p.pos.x, R.pts[i * 2 + 1] - p.pos.y);
      if (dd < bd) { bd = dd; best = R.cum[i]; }
    }
    return best / R.L;
  }

  function update(dtR) {
    const B = core.Q.budget;
    for (let i = list.length - 1; i >= 0; i--) {
      const R = list[i];
      R.t += dtR;
      if (R.state === 'fade') { R.fade += dtR / 0.45; if (R.fade >= 1) { R.alive = false; list.splice(i, 1); } continue; }
      if (R.state !== 'run' || R.n < 2) continue;
      const s = R.prog * R.L;
      // turns and plants the athlete has passed fire once
      for (const k of R.turns) if (R.cum[k] <= s && !R.fired.has(k)) { R.fired.add(k); const q = at(R, R.cum[k]); deps.impact && deps.impact('routeTurn', { x: q.x, y: q.y, z: 0, dir: q.h }, R.p); }
      for (const k of R.plants) if (R.cum[k] <= s && !R.fired.has(-1 - k)) { R.fired.add(-1 - k); const q = at(R, R.cum[k]); deps.impact && deps.impact('routePlant', { x: q.x, y: q.y, z: 0, dir: q.h }, R.p); }
      // afterimages along the route, and energy fragments at the head
      R.ghostT -= dtR;
      if (R.ghostT <= 0 && B.v3Ghosts > 0 && deps.afterimage && R.p && R.p.J) { R.ghostT = 1 / Math.max(1, B.v3Ghosts * 2); deps.afterimage(R.p, R.cols.band, { life: 0.3, alpha: 0.55, add: true, rt: true }); }
      R.sparkT -= dtR;
      if (R.sparkT <= 0 && deps.burst) { R.sparkT = 0.05; const q = at(R, s); deps.burst('ace.spark', q.x, q.y, 0.3, { n: 2, dir: q.h + Math.PI, d: R.d, rt: true }); }
    }
  }

  function draw(c, L) {
    if (!list.length || (L !== LAYER.groundAura && L !== LAYER.air)) return;
    const Pr = deps.prims;
    Pr.setupProj();
    const S = Pr.S(), B = core.Q.budget, ms = motionScale();
    for (const R of list) {
      if (R.n < 2) continue;
      const fadeK = R.state === 'fade' ? 1 - R.fade : 1, run = R.state !== 'plan', W = R.d * S * (run ? 0.55 : 0.32), head = R.prog * R.L, col = R.cols;
      if (L === LAYER.groundAura) {
        // the bands, segment by segment (the travelled part burns out behind the athlete)
        for (let i = 1; i < R.n; i++) {
          const x0 = Pr.PX(R.pts[i * 2 - 2]), y0 = Pr.PY(R.pts[i * 2 - 1], 0), x1 = Pr.PX(R.pts[i * 2]), y1 = Pr.PY(R.pts[i * 2 + 1], 0);
          const behind = run ? Math.max(0, head - R.cum[i]) / (2.5 * R.d) : 0, k = fadeK * (behind > 0 ? Math.max(0, 1 - behind) : run ? 0.75 : 0.85);
          if (k <= 0.02) continue;
          if (dith(c, col.glow, 0.55 * k)) line(c, x0, y0, x1, y1, Math.max(3, Math.round(W)));
          c.globalAlpha = Math.round(0.9 * k * 8) / 8; c.fillStyle = behind > 0 ? col.hot : col.band; line(c, x0, y0, x1, y1, Math.max(1, Math.round(W * 0.45)));
          c.fillStyle = col.core; line(c, x0, y0, x1, y1, W > 6 ? 2 : 1);
        }
        // the start ring
        const sx = Pr.PX(R.pts[0]), sy = Pr.PY(R.pts[1], 0), rs = 0.35 * R.d * S;
        c.globalAlpha = Math.round(0.9 * fadeK * 8) / 8; c.fillStyle = col.band; ringPx(c, sx, sy, rs, rs * 0.6, 1); c.fillStyle = col.core; diamond(c, sx, sy, 1, 1);
        // the endpoint: eligible (bright closed double ring, ticks closing in) or not (dim broken ring)
        const ex = Pr.PX(R.pts[(R.n - 1) * 2]), ey = Pr.PY(R.pts[(R.n - 1) * 2 + 1], 0), re = 0.55 * R.d * S;
        if (R.eligible) {
          const pul = 1 + 0.08 * Math.sin(R.t * 8 * ms);
          c.globalAlpha = Math.round(fadeK * 8) / 8; c.fillStyle = col.ok; ringPx(c, ex, ey, re * pul, re * pul * 0.6, 2);
          c.fillStyle = col.core; ringPx(c, ex, ey, re * 0.65, re * 0.65 * 0.6, 1);
          const ph = ((R.t * 1.5 * ms) % 1), rr = re * (1.6 - 0.6 * ph);
          for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + R.t * 0.8 * ms, ca = Math.cos(a), sa = Math.sin(a); line(c, ex + ca * rr, ey + sa * rr * 0.6, ex + ca * (rr - 3), ey + sa * (rr - 3) * 0.6, 1); }
        } else {
          c.globalAlpha = Math.round(0.6 * fadeK * 8) / 8; c.fillStyle = col.dim;
          for (let k = 0; k < 6; k++) { const a0 = k * TAU / 6; ringPx(c, ex, ey, re, re * 0.6, 1, a0, a0 + TAU / 12); }
        }
      } else {
        // chevrons and travelling particles (air layer, so they sit over the bodies' feet)
        const sp = 1.1 * R.d, off = (R.t * (run ? 3.2 : 1.6) * R.d * ms) % sp;
        c.globalAlpha = Math.round(0.85 * fadeK * 8) / 8; c.fillStyle = col.core;
        for (let s = off; s < R.L; s += sp) {
          if (run && s < head) continue;
          const q = at(R, s), X = Pr.PX(q.x), Y = Pr.PY(q.y, 0), cl = Math.max(2, W * 0.6);
          line(c, X, Y, X + Math.cos(q.h + 2.5) * cl, Y + Math.sin(q.h + 2.5) * cl * 0.6, 1);
          line(c, X, Y, X + Math.cos(q.h - 2.5) * cl, Y + Math.sin(q.h - 2.5) * cl * 0.6, 1);
        }
        const nd = B.routeDots;
        for (let k = 0; k < nd; k++) {
          const s = (((k / nd) + R.t * 0.3 * ms) % 1) * R.L;
          if (run && s < head) continue;
          const q = at(R, s), X = Pr.PX(q.x), Y = Pr.PY(q.y, 0.15);
          c.fillStyle = col.ok; disc(c, X, Y, 1, 1); c.fillStyle = col.hot; line(c, X, Y, X - Math.cos(q.h) * 3, Y - Math.sin(q.h) * 2, 1);
        }
      }
    }
    c.globalAlpha = 1;
  }
  return { route, update, draw, list, get count() { return list.length; }, clear() { list.length = 0; } };
}
