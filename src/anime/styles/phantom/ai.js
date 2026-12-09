// PHANTOM AI hints (directive 08 §11 "Phantom AI"). The driver (A10) adds reaction time, difficulty and personality and
// calls layer.activate. Pure: no randomness, no side effects. Phantom is a playmaker: every hint looks for a teammate
// first; nothing here makes him a selfish scorer.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// Visibility-honest: these hints read only Phantom's own team and the opponents the driver hands over (A10 filters
// hidden athletes out of v.opps and gives their last known spots in v.hidden); nothing here looks through anyone's
// invisibility.
import { DRIVE, BULLET } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2, inPaint, defenderInFront } from './court.js';

const matesOf = (v) => (v.mates || v.engine?.teammatesOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);

// how open a teammate is: the distance to the nearest opponent (ft)
function openness(v, q) { let d = Infinity; for (const o of oppsOf(v)) d = Math.min(d, D2(o.pos, q.pos)); return d; }
// the best receiver: open and closer to the hoop than Phantom
function bestMate(v, { range = BULLET.range, minGain = 0 } = {}) {
  const p = v.p, h = v.hoop || v.engine?.attackHoop(p);
  let best = null, bs = -Infinity;
  for (const q of matesOf(v)) {
    const d = D2(p.pos, q.pos);
    if (d > range || d < 2) continue;
    const gain = h ? D2(p.pos, h) - D2(q.pos, h) : 0;
    if (gain < minGain) continue;
    const s = Math.min(openness(v, q), 12) + gain * 0.3;
    if (s > bs) { bs = s; best = q; }
  }
  return best;
}
// a passing lane of the opponents' ball: Phantom between the holder and one of his teammates
function inLane(v) {
  const p = v.p, H = v.holder;
  if (!H || v.engine?.sameTeam(H, p)) return false;
  for (const q of oppsOf(v)) {
    if (q === H) continue;
    const dx = q.pos.x - H.pos.x, dy = q.pos.y - H.pos.y, L = Math.hypot(dx, dy);
    if (L < 4) continue;
    const t = ((p.pos.x - H.pos.x) * dx + (p.pos.y - H.pos.y) * dy) / (L * L);
    if (t < 0.15 || t > 0.85) continue;
    const off = Math.abs((p.pos.x - H.pos.x) * dy - (p.pos.y - H.pos.y) * dx) / L;
    if (off < 4) return true;
  }
  return false;
}

// the Bullet Pass plan: the teammate and why (null = keep it). Its 75 s cooldown means it isn't the ordinary pass: it
// is for the moments where the ordinary one fails - a steal on me (it can't be stolen in the flip), a sphere on me
// (EMPEROR's Defense kills my ordinary passes: the protected one goes through), a lane through traffic (or through a
// spot where a hidden Phantom was last seen: an ordinary pass there gets touched), a long outlet up the floor, or the
// assist to a teammate open in scoring range while I'm guarded. -> { q, w, why } | null
export function bulletPlan(v) {
  const p = v.p, E = v.engine;
  if (!p.ball || p.move?.shot || (E.isLive && !E.isLive())) return null;
  const h = v.hoop || E.attackHoop?.(p), myH = h ? D2(p.pos, h) : 0;
  const opps = oppsOf(v), ghosts = (v.hidden || []).filter((g) => g.age == null || g.age < 2.5).map((g) => g.at);
  let near = Infinity, closing = false;
  for (const o of opps) {
    const d = D2(o.pos, p.pos); near = Math.min(near, d);
    // a man closing on me fast inside reach (his seen body), not one who just stands there: that is the drive's case
    if (d < 4.5 && o.vel && ((p.pos.x - o.pos.x) * o.vel.x + (p.pos.y - o.pos.y) * o.vel.y) / Math.max(0.5, d) > 4) closing = true;
  }
  const pressure = closing || (typeof v.recent === 'function' && v.recent(0.6, (ev) => ev.type === 'ability' && ev.ab?.target?.kind === 'ballCarrier' && !E.sameTeam(ev.who, p)).length > 0);
  const sphere = !!v.me?.sphere?.inside;
  let best = null;
  for (const q of matesOf(v)) {
    if (q.ball) continue;
    const d = D2(p.pos, q.pos);
    if (d < 6 || d > BULLET.range) continue;
    const open = openness(v, q), qH = h ? D2(q.pos, h) : 0, gain = myH - qH;
    // bodies in the lane (seen ones, and fresh last-known spots of hidden ones)
    let traffic = 0;
    const ux = (q.pos.x - p.pos.x) / d, uy = (q.pos.y - p.pos.y) / d;
    for (const o of [...opps.map((x) => x.pos), ...ghosts]) {
      const rx = o.x - p.pos.x, ry = o.y - p.pos.y, a = rx * ux + ry * uy;
      if (a > 1 && a < d - 1 && Math.abs(rx * uy - ry * ux) < 3.5) traffic++;
    }
    let w = 0, why = '';
    if (sphere && open >= 4) { w = 0.85; why = 'a sphere on me: the protected pass gets out of it'; }
    else if (pressure && open >= 6) { w = 0.8; why = 'a steal on me: the pass that cannot be stolen'; }
    else if (traffic && open >= 6 && gain > -6) { w = 0.7; why = 'the lane is contested: a pass nobody can intercept'; }
    else if (d > 30 && gain > 15 && open >= 8) { w = 0.7; why = 'the long outlet up the floor'; }
    else if (open >= 8 && qH <= 22 && gain >= 4 && near < 7) { w = 0.65; why = 'the assist: he is open in range, I am guarded'; }
    if (!w) continue;
    w += Math.min(0.1, Math.max(0, open - 8) * 0.01);
    if (!best || w > best.w) best = { q, w: Math.min(0.95, w), why };
  }
  return best;
}

export const AI = {
  'phantom.first': {
    cat: 'utility', risk: 0.1,
    why: 'off the ball: become the open passing option (aimed at a better teammate), or wait unseen in a passing lane',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !E.isLive?.() || p.down) return 0;
      if (H && E.sameTeam(H, p) && H !== p) return bestMate(v, { minGain: 2 }) ? 0.55 : 0.3;   // a touch-pass outlet
      if (H && !E.sameTeam(H, p)) return inLane(v) ? 0.6 : 0.15;                           // an interception lane
      return 0.1;
    },
    // aim toward a teammate before the hidden contact (directive §11)
    intent(v) { const q = bestMate(v, { minGain: 0 }); return q ? { to: q } : {}; },
  },
  'phantom.drive': {
    cat: 'move', risk: 0.2,
    why: 'a defender square in front: slip past him toward the rim (never without a target)',
    want(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop(p);
      if (!p.ball || !h) return 0;
      const toH = unit(h.x - p.pos.x, h.y - p.pos.y);
      const f = defenderInFront(p, E, v.layer?.status, toH, { range: DRIVE.frontRange, cone: DRIVE.frontCone });
      if (!f || (v.canSee && !v.canSee(f.q))) return 0;
      // a pass to an open teammate comes first: the drive only when nobody better is open
      return bestMate(v, { minGain: 6 }) ? 0.25 : 0.6;
    },
    intent(v) { const p = v.p, h = v.hoop || v.engine.attackHoop(p); return h ? { dir: unit(h.x - p.pos.x, h.y - p.pos.y) } : {}; },
  },
  'phantom.bulletPass': {
    cat: 'pass', risk: 0.1,
    why: 'kept (75 s) for a pass that matters: out of pressure or a sphere, through a contested lane, the long outlet, the assist to an open scorer',
    want(v) { const b = bulletPlan(v); return b ? b.w : 0; },
    reason(v) { const b = bulletPlan(v); return b ? `${b.why} (to ${b.q.name})` : ''; },
    intent(v) { const b = bulletPlan(v); return b ? { to: b.q } : {}; },
  },
  'phantom.oop': {
    cat: 'pass', risk: 0.05,
    why: 'awakened with the ball in the paint: the Oop (a teammate finishes)',
    want(v) { const p = v.p; return p.ball && inPaint(p, v.engine) ? 0.95 : 0; },
    intent() { return {}; },
  },
  // a playmaker wants it to make the play: in the paint with the Oop ready, else as the generic rule (open, closer)
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      if (v.state?.slots?.a3?.ready && v.state.slots.a3.id === 'phantom.oop' && inPaint(p, E)) return 0.8;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },

  awaken: {
    why: 'VANISHING POINT: awaken when live; then head for the paint with the ball for the Oop',
    want(v) { const E = v.engine; if (!E.isLive?.() || v.p.down) return 0; return v.p.ball ? 0.6 : 0.35; },
    intent() { return {}; },
  },
  zone: {
    why: 'DIME pays when your team moves the ball: turn it on with the ball or as a teammate handles',
    want(v) { const H = v.holder; return H && v.engine.sameTeam(H, v.p) ? 0.75 : 0.1; },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'phantom.dime': AI.zone, 'phantom.shadow': AI.zone };

// what the driver should fear from a Phantom it has SEEN (A10's COUNTER contract): a hidden Phantom is a touch-pass
// threat wherever he was last seen; with the ball, a drive past the man in front and a pass that can't be stolen
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (!q.ball) out.push({ kind: 'lane', at: seen.lastKnown || null, ready: ready('phantom.first') });
    if (q.ball) { out.push({ kind: 'drive', ready: ready('phantom.drive') }); out.push({ kind: 'pass', protected: true, ready: ready('phantom.bulletPass') }); }
    return out;
  },
};
// PHANTOM's temperament (adaptation): patient, a team player, low risk, gives the ball up
export const PERSONALITY = { risk: 0.3, tilt: 0.2, patience: 0.8, aggression: 0.3, teamwork: 0.95, hold: 0.2 };
