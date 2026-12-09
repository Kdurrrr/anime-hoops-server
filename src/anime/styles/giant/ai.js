// GIANT AI hints (directive 08 s.7, s.13 "Giant AI"; docs/anime/giant.md s.9). The driver (A10) adds reaction time,
// difficulty, personality and the counterplay read, and calls layer.activate. Everything here is pure: no randomness,
// no side effects, nothing changes the sim.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { POST, CHARGE, SNATCH, NAM, CONTACT } from './config.js';
import { unit, rimDist, inTwoPoint } from './court.js';
import { genericWantsBall } from '../../ai/generic.js';

const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const nearest = (v, r = Infinity) => { let b = null, bd = r; for (const q of oppsOf(v)) { const d = D2(q.pos, v.p.pos); if (d < bd) { bd = d; b = q; } } return b ? { q: b, d: bd } : null; };
const followup = (v) => v.state?.slots?.a1?.followup?.id || null;
const CHARGE_LEN = CHARGE.speed * CHARGE.dash;

// a straight Charge lane: the end stays on the court and in front of the rim; who is in the corridor
function chargeLane(v, dir) {
  const p = v.p, B = v.engine.bounds(), end = { x: p.pos.x + dir.x * CHARGE_LEN, y: p.pos.y + dir.y * CHARGE_LEN };
  const inside = end.x > B.x0 + 2 && end.x < B.x1 - 2 && end.y > B.y0 + 2 && end.y < B.y1 - 2;
  let inPath = 0;
  for (const q of oppsOf(v)) {
    const rx = q.pos.x - p.pos.x, ry = q.pos.y - p.pos.y, along = rx * dir.x + ry * dir.y;
    if (along < 0 || along > CHARGE_LEN + 1) continue;
    if (Math.abs(rx * -dir.y + ry * dir.x) < CHARGE.hitR) inPath++;
  }
  return { inside, inPath, end };
}

export const AI = {
  'giant.postForm': {
    cat: 'move', risk: 0.25,
    why: 'a defender is on his hip inside the arc: back him down toward the rim, then finish',
    want(v) {
      const p = v.p, h = hoopOf(v);
      if (!p.ball || !h || !p.grounded) return 0;
      const n = nearest(v, POST.range);
      if (!n) return 0;
      const d = rimDist(p, h);
      if (d > 24) return 0;                                        // too far out to walk him to anything
      return d < POST.hookR + 4 ? 0.8 : 0.45;
    },
    intent() { return {}; },
  },
  // the finish follows the court: the driver only presses C while the right one shows (the slot picks it)
  'giant.postDunk': { cat: 'shot', risk: 0.15, why: 'under the rim mid-post: shove and dunk', want: (v) => (followup(v) === 'giant.postDunk' ? 0.95 : 0), intent: () => ({}) },
  'giant.postHook': {
    cat: 'shot', risk: 0.25, why: 'the hook from the block once he stops giving ground (late in the back-down)',
    want(v) { if (followup(v) !== 'giant.postHook') return 0; const left = v.state?.slots?.a1?.followup?.left ?? 1; return left < 0.9 ? 0.85 : 0.35; },
    intent: () => ({}),
  },
  'giant.postStep': {
    cat: 'shot', risk: 0.3, why: 'too far for a hook, or he is sealed off: step back into the jumper',
    want(v) { if (followup(v) !== 'giant.postStep') return 0; const left = v.state?.slots?.a1?.followup?.left ?? 1; return left < 0.7 ? 0.7 : 0.25; },
    intent: () => ({}),
  },
  'giant.charge': {
    cat: 'move', risk: 0.3,
    why: 'a wall between him and the rim: run through it (each body in the lane goes down once)',
    want(v) {
      const p = v.p, h = hoopOf(v);
      if (!p.ball || !h || !p.grounded) return 0;
      const d = rimDist(p, h);
      if (d < 8 || d > 34) return 0;
      const L = chargeLane(v, unit(h.x - p.pos.x, h.y - p.pos.y));
      if (!L.inside) return 0;
      // only against a real obstacle (someone in the corridor): never a run at nothing, never facing away from play
      return L.inPath ? 0.75 : 0;
    },
    intent(v) { const p = v.p, h = hoopOf(v); return h ? { dir: unit(h.x - p.pos.x, h.y - p.pos.y) } : {}; },
  },
  'giant.snatch': {
    cat: 'block', risk: 0.35,
    why: 'an opponent starts a shot, layup or dunk close by: jump with it and take the ball out of the air',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !p.grounded) return 0;
      // the shot motion as GIANT has SEEN it (ai/perceive.js, after his reaction delay; a bare view: the body); a
      // shooter squaring up close inside his range is the prediction: be set (grounded, near) before the release
      const shot = typeof v.recent === 'function' ? v.recent(0.6, (ev) => ev.type === 'shot' && ev.who === H).length > 0 : !!(H?.move?.shot || H?.sc?.pending);
      if (H && !E.sameTeam(H, p) && D2(H.pos, p.pos) <= SNATCH.lockRange && shot) return 0.95;
      const b = v.ball;
      if (b && !b.heldBy && b.shot && !b.shot.judged && b.vz > 0 && D2(b, p.pos) < SNATCH.lockRange * 0.6) return 0.6;
      // (any time, the user's tuning): an opponent's pass flying past within reach of the jump - snatch it
      if (SNATCH.grabPasses && b && !b.heldBy && !b.shot && b.by && !E.sameTeam(b.by, p) && D2(b, p.pos) < SNATCH.r + 1.5) return 0.55;
      return 0;
    },
    intent: () => ({}),
  },
  'giant.nam': {
    cat: 'shot', risk: 0.15,
    why: 'awakened, a defender on him within range of the rim: NOTHING AGAINST ME (once)',
    want(v) { const p = v.p, h = hoopOf(v); if (!p.ball || !h || rimDist(p, h) > NAM.maxRim) return 0; return nearest(v, NAM.range) ? 0.9 : 0; },
    intent: () => ({}),
  },
  'giant.contactDunk': {
    cat: 'shot', risk: 0.15,
    why: 'awakened near the rim: pull the nearest man in and dunk on him (two of them per Awakening)',
    want(v) { const p = v.p, h = hoopOf(v); if (!p.ball || !h || rimDist(p, h) > CONTACT.maxRim) return 0; return nearest(v, CONTACT.pullRange) ? 0.85 : 0; },
    intent: () => ({}),
  },
  // feed the post: GIANT sealed inside the arc near the rim with Post-Form ready wants it; else the generic rule
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder, h = hoopOf(v);
      if (p.ball || !H || !E.sameTeam(H, p) || !h || v.me?.half === 'defend') return 0;
      const d = rimDist(p, h), S = v.state?.slots?.a1;
      if (d < POST.hookR + 6 && S?.ready && (S.id === 'giant.postForm' || S.followup == null)) return nearest(v, POST.range) ? 0.6 : 0.5;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },

  awaken: {
    why: 'NOTHING AGAINST ME needs the ball: awaken with it, closer to the rim the better',
    want(v) { const p = v.p, h = hoopOf(v); if (!p.ball || !v.engine.isLive?.() || p.down || !h) return 0; const d = rimDist(p, h); return d < 22 ? 0.85 : 0.4; },
    intent: () => ({}),
  },
  zone: {
    why: 'POSTERIZER pays inside the arc with the ball: the speed and the unblockable dunk',
    want(v) { const p = v.p, h = hoopOf(v); if (!h) return 0; return p.ball && inTwoPoint(p.pos.x, p.pos.y, h) ? 0.85 : p.ball ? 0.4 : 0.1; },
    intent: () => ({}),
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'giant.posterizer': AI.zone };

// what the driver should fear from a GIANT it has seen: a back-down close to him with the ball, a Charge lane in
// front of him, a jump at your shot if he is near (don't shoot over him on a ready Snatch), and the awakened dunks
export const COUNTER = {
  threats(q, seen = {}, ctx = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'post', r: POST.range, ready: ready('giant.postForm'), escape: POST.escape.on ? [POST.escape.from, POST.escape.to] : null });
      out.push({ kind: 'charge', dir: { x: Math.cos(q.facing), y: Math.sin(q.facing) }, len: CHARGE_LEN, w: CHARGE.hitR, ready: ready('giant.charge') });
    } else out.push({ kind: 'block', r: SNATCH.lockRange, reach: SNATCH.reach, ready: ready('giant.snatch'), capture: true });
    if (seen.awaken) out.push({ kind: 'dunk', r: CONTACT.pullRange, unblockable: true, live: true });
    if (seen.zone) out.push({ kind: 'dunk', unblockable: 'ordinary' });
    return out;
  },
};
// GIANT's temperament (invented): patient, physical, lazy off the ball until a shot goes up, keeps it inside
export const PERSONALITY = { risk: 0.45, tilt: 0.3, patience: 0.7, aggression: 0.65, teamwork: 0.35, hold: 0.75 };
