// A green, and after it (meter-01): what happens round your player when you green a jumper - presentation
// only; the shot is already perfect (controller.js) and nothing here touches it.
//  - the release: the meter flashes and says EXCELLENT (render/player-fx.js), the green sting, the pad ticks
//  - the follow-through stays up (controller.js) and, landed, is held while the ball is in the air (holdPose)
//  - the ball leaves a faint trail of green pixels on its way
//  - the make: a green burst at the net, then a celebration by who you are (your persona): the cool ones hold
//    the pose or tap the vein, the flashy ones goggle, shimmy, put them to sleep. A three gets the three ones;
//    a deep one the biggest; greens in a row heat up (the hot hand, fanning yourself)
// Everything on the body is a gesture (gesture.js: arms and head only, interruptible - a move, a sprint, the
// ball in your hands ends it at once).
import { startGesture } from '../gesture.js';
import { mulberry32 } from '../ai/rng.js';
import { RIM_Z } from '../config.js';

const pos = (v) => Math.max(0, v || 0);
// the celebrations, weighted by the persona (ego, flair, composure, expressive)
const THREE = {
  goggles: (P) => 1.3 + pos(P.flair), iceVeins: (P) => 0.4 + 1.4 * P.composure,
  nightNight: (P) => 0.15 + 1.2 * pos(P.ego), tapWatch: (P) => 0.2 + 0.8 * pos(P.ego), shimmy: (P) => 0.2 + 1.3 * pos(P.flair),
  shotMime: (P) => 0.25 + 0.6 * pos(P.flair), holdPose: (P) => 0.3 + 0.8 * P.composure, moneyRain: (P) => 0.1 + 0.6 * pos(P.flair) * (0.5 + pos(P.ego)),
  cook: (P) => 0.1 + 0.5 * pos(P.flair),
};
const DEEP = { nightNight: 1.6, goggles: 1.4, moneyRain: 1.7, shimmy: 1.2 };
const TWO = {
  holdPose: (P) => 0.8 + 0.6 * P.composure, iceVeins: (P) => 0.3 + 0.8 * P.composure, fist: (P) => 0.5 + 0.5 * (P.expressive ?? 0.35),
  brush: (P) => 0.2 + 0.6 * P.composure, chefKiss: (P) => 0.15 + 0.6 * pos(P.flair),
};
const HOT = { hotHand: 1.5, fanSelf: 1.1 };
// done at someone (the man who guarded it)
const AT_HIM = new Set(['nightNight', 'shimmy', 'tapWatch', 'goggles']);

export function pickCelebration(rng, persona, { three, deep, streak }) {
  const P = { ego: 0, flair: 0, composure: 0.6, expressive: 0.35, ...(persona || {}) };
  const w = {};
  for (const [k, f] of Object.entries(three ? THREE : TWO)) w[k] = Math.max(0, f(P));
  if (deep) for (const [k, m] of Object.entries(DEEP)) if (w[k] != null) w[k] *= m;
  if (streak >= 2) for (const [k, v] of Object.entries(HOT)) w[k] = v * (0.6 + 0.2 * Math.min(3, streak));
  let sum = 0; for (const v of Object.values(w)) sum += v;
  let r = rng() * sum;
  for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) return k; }
  return 'holdPose';
}

export class GreenMoments {
  // fx: the call-out layer (callout-fx.js: project, burst, fxEl); balls: () => the world's balls
  constructor({ fx, balls }) {
    this.fx = fx; this.balls = balls; this.rng = mulberry32(5150);
    this.list = []; this.streak = 0; this.log = [];
  }
  reset() { this.list = []; this.streak = 0; }
  // your green has left the hand
  released(p, rec) { this.list.push({ p, rec, t: 0, trailT: 0, posed: false, made: false, mt: 0, done: false, burst: false }); }
  // it went in (a green always does - unless it was blocked)
  judged(p, rec, made) {
    const g = this.list.find((x) => x.rec === rec);
    if (!made) { this.streak = 0; if (g) g.done = true; return; }
    this.streak++;
    if (g) { g.made = true; g.mt = 0; }
  }
  // a jumper that wasn't green ends the run
  shot(rec) { if (rec && !rec.green && rec.cat !== 'layup' && rec.cat !== 'dunk') this.streak = 0; }

  update(dt, view) {
    const fx = this.fx;
    for (const g of this.list) {
      g.t += dt; const p = g.p, rec = g.rec;
      // the trail: a few green pixels behind the ball while it flies
      const b = !g.made && !g.done ? this.balls().find((q) => q.shot === rec) : null;
      if (b && fx?.rect && view && (g.trailT += dt) > 0.035) {
        g.trailT = 0;
        const s = fx.project(b.x, b.y, b.z, view);
        const el = document.createElement('i'); el.className = 'pt pt-green';
        el.style.cssText = `left:${(s.x - fx.rect.left).toFixed(0)}px;top:${(s.y - fx.rect.top).toFixed(0)}px;--dx:${((Math.random() - 0.5) * 6).toFixed(0)}px;--dy:${(-3 - Math.random() * 5).toFixed(0)}px;--d:0.45s;opacity:.8`;
        fx.fxEl?.appendChild(el); setTimeout(() => el.remove(), 600);
      }
      // landed, while it's in the air: the follow-through held, at the rim
      const free = !p.move && p.grounded && !p.ball && !p.down;
      if (!g.made && !g.posed && free && !p.gesture) {
        const c = rec.hoop?.rimCenter?.() || rec.hoop;
        if (startGesture(p, 'holdPose', { at: c ? { x: c.x, y: c.y } : null })) { p.gesture.dur = Math.max(p.gesture.dur, 2.2); g.posed = true; }
      }
      if (!g.made) { if (g.t > 4) g.done = true; continue; }
      g.mt += dt;
      // the make: the net goes green
      if (!g.burst && fx?.rect && view) {
        g.burst = true;
        const c = rec.hoop?.rimCenter?.(); if (c) { const s = fx.project(c.x, c.y, RIM_Z, view); fx.burst('green', s.x - fx.rect.left, s.y - fx.rect.top, rec.pts === 3 ? 1.6 : 1); }
      }
      // ...then the celebration (it takes over the held pose, or whatever the moment started)
      if (!g.celebrated && g.mt > 0.15) {
        if (free && p.gesture?.kind !== 'texting') {
          const kind = pickCelebration(this.rng, p.d.persona, { three: rec.pts === 3, deep: rec.pts === 3 && rec.D >= 26.5, streak: this.streak });
          const opp = (p.sc?.env?.world?.athletes || []).filter((q) => q !== p && !q.scene).sort((a, b2) => Math.hypot(a.pos.x - p.pos.x, a.pos.y - p.pos.y) - Math.hypot(b2.pos.x - p.pos.x, b2.pos.y - p.pos.y))[0];
          p.gesture = null;
          startGesture(p, kind, { at: AT_HIM.has(kind) && opp ? opp : null, delay: 0 });
          g.celebrated = kind; this.log.push({ kind, three: rec.pts === 3, D: rec.D, t: +p.time.toFixed(2) }); if (this.log.length > 40) this.log.shift();
        }
        if (g.mt > 1.4) g.celebrated ||= 'none';
      }
      if (g.mt > 3) g.done = true;
    }
    this.list = this.list.filter((g) => !g.done);
  }
}
