// STAR AI hints (directive 10 s.7 "Star AI"). The driver (A10) adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// Star is the finisher and the athlete: he leaps only for a ball he can credibly reach, sprints for pursuit and for
// Phantom's Bullet Pass (the chemical reaction), keeps Sprint away from a handler who is dribbling (that is how he gets
// ankle-broken), throws Meteor Strike only from the 2-point area and Self-Oop only from the 3-point area, and spends Star
// Drive only with an open teammate.
import { SKY, SPRINT, DRIVE, METEOR, SELFOOP, STARDRIVE, STARPASS, REACTION } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { unit, D2, spot, inTwo, inThree, defenderInFront } from './court.js';
import { G } from '../../../mathx.js';

const matesOf = (v) => (v.mates || v.engine?.teammatesOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
function openness(v, q) { let d = Infinity; for (const o of oppsOf(v)) d = Math.min(d, D2(o.pos, q.pos)); return d; }

// ---------------------------------------------------------------- Sky Leap: a credible aerial ball
// Where a free ball will be when his hands get there: the crouch (SKY.windup) plus the rise to the height of the ball.
// The plan is honest about his reach: the ball must pass inside SKY.catchR of where he can drift to (SKY.drift) at a
// height between catchZMin and the leap's apex + catchZMax. A ball that would fall to him anyway is not worth 65 s.
export function skyPlan(v) {
  const p = v.p, E = v.engine;
  if (p.ball || !p.grounded || p.down || !E || !playOf(v.layer)) return null;
  // (A10) the leap as the sim flies it: vz0 = G T / 2 (apex G T^2 / 8), the drift toward the named point covers
  // SKY.drift over the whole air time, so by tUp it is drift * tUp / T. The ball is flown ballistically (no drag)
  const T = SKY.airTime, vz0 = (G * T) / 2;
  const F = playOf(v.layer)?.ball?.flight?.() || null;
  let best = null;
  for (const b of E.gameBalls?.() || []) {
    if (b.heldBy) continue;
    const shot = b.shot && !b.shot.judged, by = shot ? (b.shot.by || b.by) : F && F.ball === b ? F.by : null;
    // never his own team's shot or pass (no swats at his own team's ball, no stealing a teammate's pass)
    if (by && E.sameTeam(by, p)) continue;
    for (let tUp = 0.1; tUp <= T - 0.1 + 1e-9; tUp += 0.1) {
      const t = SKY.windup + tUp;
      const bz = b.z + b.vz * t - 0.5 * G * t * t;
      if (bz < 0) break;                                              // (it lands first)
      const bx = b.x + b.vx * t, by2 = b.y + b.vy * t;
      if (!E.inCourt?.(bx, by2, 0) && E.inCourt) continue;
      const myZ = Math.max(0, vz0 * tUp - 0.5 * G * tUp * tUp);
      if (bz < myZ + SKY.catchZMin || bz > myZ + SKY.catchZMax) continue;
      const d = Math.hypot(bx - p.pos.x, by2 - p.pos.y);
      if (d > SKY.drift * (tUp / T) + SKY.catchR) continue;
      // a ball low enough to be caught standing (8.5 ft reach + a step) is not a Sky Leap ball, nor a ball a teammate
      // is right under
      if (bz < 9.5) continue;
      if (matesOf(v).some((m) => m !== p && Math.hypot(m.pos.x - bx, m.pos.y - by2) < 3)) continue;
      const w = shot ? 0.75 : by ? 0.72 : 0.65;
      if (!best || w > best.w) best = { w, toward: { x: bx, y: by2 }, why: shot ? 'a shot in flight inside his aerial reach' : by ? 'an enemy pass over the top: high enough for no one else' : 'a high ball nobody else can reach' };
      break;
    }
  }
  return best;
}
// a dribbling handler: the contact steal would ankle-break Star (the documented counter)
function dribbling(v, q) {
  const pl = playOf(v.layer);
  if (!q?.ball) return false;
  if (pl?.dribble?.protectedNow?.(q)) return true;
  return !!(q.move?.dribble || q.dr?.move);
}
// Sprint: pursuit of a handler who is NOT dribbling (a pass catch, a gather, a standing holder), the chase of a loose
// ball, the run for Phantom's Bullet Pass, or a fast break
function sprintPlan(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || !live(v) || p.down) return null;
  if (H && !E.sameTeam(H, p)) {
    const d = D2(p.pos, H.pos);
    if (d < 14 && d > SPRINT.contactR && !dribbling(v, H)) return { w: 0.6, to: { x: H.pos.x, y: H.pos.y }, why: 'run through a handler who is not dribbling: the contact steal' };
    return null;
  }
  // the chemical reaction: a PHANTOM teammate with the ball and his Bullet Pass up, Star on the attacking half
  if (H && H !== p && E.sameTeam(H, p) && v.layer?.styleOf?.(H)?.id === 'phantom') {
    const h = v.hoop || E.attackHoop(p), s = spot(p, E);
    if (h && s?.front && s.D < 40) return { w: 0.65, to: { x: h.x, y: h.y }, why: 'sprint to the rim: PHANTOM can bullet-pass into the reaction' };
  }
  const loose = (E.looseBalls?.() || []).find((b) => D2(p.pos, b) < 30);
  if (loose && !H) return { w: 0.45, to: { x: loose.x, y: loose.y }, why: 'the chase of a loose ball' };
  return null;
}

// (A10) the moves that refuse without the play layer ('needs the play layer'): never wanted on the Styles-only page
export const PLAY_ONLY = new Set(['star.skyLeap', 'star.superDunk', 'star.drive', 'star.meteor', 'star.selfOop', 'star.starDrive', 'star.starPass']);
const gatePlay = (id, h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'star.skyLeap': {
    cat: 'defense', risk: 0.4,
    why: 'off the ball: only for a ball he can credibly reach in the air (a high pass, a rebound, a shot); 65 s and a long windup',
    want(v) { const s = skyPlan(v); return s ? s.w : 0; },
    reason(v) { const s = skyPlan(v); return s ? s.why : ''; },
    intent(v) { const s = skyPlan(v); return s ? { toward: s.toward } : {}; },
  },
  'star.superDunk': {
    cat: 'score', risk: 0.3,
    why: 'with the ball inside the arc, out of easy dunk range or against a big in the lane: the long leap to the rim',
    want(v) {
      const p = v.p, E = v.engine, s = spot(p, E);
      if (!p.ball || !s || !inTwo(p, E) || s.D < 2.5) return 0;
      const h = s.h, f = defenderInFront(p, E, unit(h.x - p.pos.x, h.y - p.pos.y), { range: Math.min(s.D, 10), cone: 0.6 });
      return s.D > 8 ? 0.7 : f ? 0.55 : 0.2;
    },
    intent: () => ({}),
  },
  'star.sprint': {
    cat: 'move', risk: 0.3,
    why: 'pursuit of a handler who is not dribbling, a loose ball, a fast break, the run for PHANTOM\'s Bullet Pass; never into a dribble (ankle break)',
    want(v) { const s = sprintPlan(v); return s ? s.w : 0; },
    reason(v) { const s = sprintPlan(v); return s ? s.why : ''; },
    // (dir: the heading the chemical reaction reads while he is still accelerating)
    intent(v) { const s = sprintPlan(v), p = v.p; return s?.to ? { toward: s.to, dir: unit(s.to.x - p.pos.x, s.to.y - p.pos.y) } : {}; },
  },
  'star.drive': {
    cat: 'move', risk: 0.25,
    why: 'with the ball: past the man in front toward the rim, or a crossover-spin into open floor; the auto-dunk only from a real dunk spot',
    want(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop?.(p);
      if (!p.ball || !h || !live(v)) return 0;
      const d = D2(p.pos, h), f = defenderInFront(p, E, unit(h.x - p.pos.x, h.y - p.pos.y), { range: DRIVE.frontRange, cone: DRIVE.frontCone });
      if (f) return 0.55;
      return d < 30 && d > DRIVE.autoDunkD ? 0.4 : 0.1;
    },
    intent(v) { const p = v.p, h = v.hoop || v.engine.attackHoop(p); return h ? { dir: unit(h.x - p.pos.x, h.y - p.pos.y) } : {}; },
  },
  'star.meteor': {
    cat: 'score', risk: 0.2,
    why: 'awakened, in the 2-point area with room in front of the glass: METEOR STRIKE (once)',
    want(v) { const p = v.p, E = v.engine, s = spot(p, E); return p.ball && s && inTwo(p, E) && s.depth >= METEOR.minDepth && s.D >= METEOR.minD ? 0.85 : 0; },
    intent: () => ({}),
  },
  'star.selfOop': {
    cat: 'score', risk: 0.2,
    why: 'awakened, beyond the arc within reach of the glass: SELF-OOP (once; worth 2, so not when a 3 is needed)',
    want(v) {
      const p = v.p, E = v.engine, s = spot(p, E);
      if (!p.ball || !s || !inThree(p, E) || s.D > SELFOOP.maxD) return 0;
      const need3 = v.game?.needThree?.(p) ?? false;
      return need3 ? 0.1 : 0.75;
    },
    intent: () => ({}),
  },
  'star.starDrive': {
    cat: 'pass', risk: 0.2,
    why: 'awakened, with an open teammate ahead: pass and advance together, then STAR PASS for the under-the-leg dunk',
    want(v) {
      const p = v.p;
      if (!p.ball) return 0;
      const q = matesOf(v).filter((m) => m !== p && !m.ball).sort((a, b) => openness(v, b) - openness(v, a))[0];
      return q && openness(v, q) >= 6 && D2(p.pos, q.pos) <= 40 ? 0.6 : 0;
    },
    intent(v) { const p = v.p, q = matesOf(v).filter((m) => m !== p && !m.ball).sort((a, b) => openness(v, b) - openness(v, a))[0]; return q ? { to: q } : {}; },
  },
  'star.starPass': {
    cat: 'pass', risk: 0.1,
    why: 'after Star Drive, as soon as the teammate holds the ball and Star is in finishing range: force it back',
    want(v) {
      const p = v.p, E = v.engine, pl = playOf(v.layer), L = pl?.link?.of?.(p);
      if (!L || L.kind !== 'star.starDrive' || L.state !== 'open' || !L.holds?.(L.partner)) return 0;
      const s = spot(p, E);
      // (A10) in finishing range at once; otherwise still called back while the link's window is open (a link left to
      // time out wastes the use)
      return s && inTwo(p, E) && s.D <= STARPASS.finishD ? 0.9 : 0.62;
    },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'the finisher: wants it inside the arc (Super Dunk / Meteor range) and on the break',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      const s = spot(p, E);
      if (s && inTwo(p, E) && openness(v, p) >= 5) return 0.7;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE BRIGHTEST STAR needs the ball: awaken with it on the attacking half, then Meteor / Self-Oop / Star Drive',
    want(v) { const p = v.p, E = v.engine; if (!live(v) || !p.ball || p.down) return 0; const s = spot(p, E); return s?.front ? 0.7 : 0.3; },
    intent: () => ({}),
  },
  zone: {
    why: 'ANIMALISTIC: higher jump, faster, longer block window; for a stretch of defense at the rim or a run of finishes',
    want(v) { const p = v.p; return live(v) && !p.down ? 0.6 : 0; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(id, AI[id]);
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'star.animalistic': AI.zone };
// unused constants kept honest for A10's review (the windows the hints reason about)
export const HINTS = { skyWindup: SKY.windup, sprintContact: SPRINT.contactR, starDriveUses: STARDRIVE.uses, reactionRange: REACTION.finishD };

// what the driver should fear from a Star it has seen (A10's COUNTER contract): off the ball, a leap at any high ball
// near him and a sprint through a non-dribbling handler (keep dribbling when he comes); with the ball, a dunk from
// anywhere inside the arc and a drive past the man in front
export const COUNTER = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (!q.ball) {
      out.push({ kind: 'aerial', reach: SKY.catchZMax + (G * SKY.airTime * SKY.airTime) / 8, windup: SKY.windup, ready: ready('star.skyLeap') });
      out.push({ kind: 'contactSteal', counter: 'dribble', r: SPRINT.contactR, ready: ready('star.sprint') });
      // (A10) a seen Sprint is a steal coming at a standing handler: dribble (the documented counter: a protected
      // dribble ankle-breaks the sprinter) - the defence reads it as a live steal threat
      if (running('star.sprint')) out.push({ kind: 'steal', r: 6, live: true, ready: true, src: 'star.sprint', counter: 'dribble' });
    } else {
      out.push({ kind: 'dunk', area: 'two', ready: ready('star.superDunk') });
      out.push({ kind: 'drive', ready: ready('star.drive') });
    }
    return out;
  },
};
// STAR's temperament (adaptation): confident, aggressive, a finisher who still passes when Star Drive calls for it
export const PERSONALITY = { risk: 0.6, tilt: 0.4, patience: 0.4, aggression: 0.8, teamwork: 0.6, hold: 0.5 };
