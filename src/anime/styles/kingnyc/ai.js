// KING OF NYC AI hints (request 13 s.12 "AI": defensive positioning, left/right separation, valid Clash targets, QTE
// timing, floater opportunities, crown expiration). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// The QTE itself is played by the shared challenge's seeded 'skill' policy (CLASH.aiHit): the hint only decides WHEN
// to try it - a handler who is close, not mid-dribble burst (his dribble frames would make it fail) and not running away.
import { REDLINE, COUNTER, CLASH, DRIVE, CLUTCH } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { unit, D2, spot, angDiff } from './court.js';
import { rimAng, redlineSpot, counterTarget, clashTarget, driveSpot, oppHalf, clutchTarget } from './targets.js';
import { ACT } from '../../play/contracts.js';

const CROWN_STATUS_ID = 'kingnyc.crown';   // (index.js CROWN_STATUS: ai.js can't import index.js)

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
// the nearest standing defender between him and the rim, and how far
function pressure(v) {
  const p = v.p, E = v.engine, a = rimAng(p, E);
  let best = null, bd = Infinity;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > 1.2) continue; if (d < bd) { bd = d; best = q; } }
  return { q: best, d: bd };
}
// the side with more room: +1 / -1 along his lateral (toward the side away from the nearest other defender)
function roomSide(v) {
  const p = v.p, a = rimAng(v.p, v.engine), R = { x: -Math.sin(a), y: Math.cos(a) };
  let s = 0;
  for (const q of oppsOf(v)) { if (q.down) continue; const d = D2(q.pos, p.pos); if (d > 14) continue; s -= Math.sign((q.pos.x - p.pos.x) * R.x + (q.pos.y - p.pos.y) * R.y) / Math.max(2, d); }
  const side = s >= 0 ? 1 : -1;
  return { x: R.x * side, y: R.y * side };
}
const dribbling = (pl, q) => !!q?.play?.runs?.some((r) => !r.done && r.id === ACT.DRIBBLE);
export const PLAY_ONLY = new Set(['kingnyc.redline', 'kingnyc.counterStep', 'kingnyc.clash', 'kingnyc.libertyDrive', 'kingnyc.libertyFloater', 'kingnyc.libertyCrown', 'kingnyc.clutch']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'kingnyc.redline': {
    cat: 'shot', risk: 0.25,
    why: 'left/right separation at the arc: a defender close in front - the crossovers stun him, the dash goes to the open side',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || !redlineSpot(p, v.engine)) return 0;
      const P = pressure(v);
      return P.q && P.d < REDLINE.stunR ? 0.75 : P.d > 12 ? 0.35 : 0.2;
    },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'kingnyc.counterStep': {
    cat: 'move', risk: 0.2,
    why: 'a defender set right in front of him: wrap around him and leave him stunned',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const q = counterTarget(p, v.engine);
      if (!q) return 0;
      const s = spot(p, v.engine), d = D2(q.pos, p.pos);
      return d < COUNTER.range * 0.75 && s?.front ? 0.7 : 0.35;
    },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'kingnyc.clash': {
    cat: 'steal', risk: 0.4,
    why: 'a valid Clash target: the handler close, not in a dribble burst (his frames would trip me), not running away',
    want(v) {
      const p = v.p, E = v.engine;
      if (p.ball || p.down || !live(v)) return 0;
      const T = clashTarget(p, E);
      if (!T.q || dribbling(playOf(v.layer), T.q)) return 0;
      const q = T.q, d = D2(q.pos, p.pos), vx = q.vel?.x || 0, vy = q.vel?.y || 0, sp = Math.hypot(vx, vy);
      const away = sp > 6 && (vx * (q.pos.x - p.pos.x) + vy * (q.pos.y - p.pos.y)) / Math.max(1e-6, sp * d) > 0.6;
      if (away) return 0.1;
      return d < CLASH.range * 0.6 ? 0.7 : 0.4;
    },
    intent: () => ({}),
  },
  'kingnyc.libertyDrive': {
    cat: 'move', risk: 0.15,
    why: 'awakened at the arc: the long drive that sets up the Liberty Floater',
    want(v) { const p = v.p; return p.ball && live(v) && driveSpot(p, v.engine) ? 0.7 : 0; },
    intent: () => ({}),
  },
  'kingnyc.libertyFloater': {
    cat: 'shot', risk: 0.15,
    why: 'a floater opportunity: after the drive, on their half - it knocks down whoever is next to him',
    want(v) { const p = v.p; return p.ball && live(v) && oppHalf(p, v.engine) ? 0.9 : 0; },
    intent: () => ({}),
  },
  'kingnyc.libertyCrown': {
    cat: 'buff', risk: 0.05,
    why: 'awakened off the ball: the crown (30 s of speed) when the play is about to need legs - not when one is still on',
    want(v) {
      const p = v.p;
      if (p.ball || p.down || !live(v)) return 0;
      if ((p.anime?.statuses || []).some((s) => s.id === CROWN_STATUS_ID)) return 0;
      return v.holder && v.engine.sameTeam(v.holder, p) ? 0.6 : 0.45;
    },
    intent: () => ({}),
  },
  'kingnyc.clutch': {
    cat: 'shot', risk: 0.1,
    why: 'the standoff: at the arc with a defender set in front - the ankles and the three',
    want(v) { const p = v.p; return p.ball && live(v) && !clutchTarget(p, v.engine).why ? 0.9 : 0; },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'the scorer: wants it at the arc',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.4, genericWantsBall(v)) : 0.45;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'KING OF NEW YORK needs the ball: awaken with it (then the drive and floater, the crown, the Clutch)',
    want(v) { const p = v.p; if (!live(v) || !p.ball || p.down) return 0; return 0.65; },
    intent: () => ({}),
  },
  zone: {
    why: 'LIBERTY: inside the arc his jump shots become floaters - on offence, with the ball, near the paint',
    want(v) { const p = v.p, s = spot(p, v.engine); return live(v) && !p.down ? (p.ball && s?.front && s.D < 24 ? 0.7 : 0.3) : 0.1; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'kingnyc.liberty': AI.zone };

// what the driver should fear from a KING OF NYC it has seen: crossovers that stun at the arc (don't crowd him in
// front), the wrap (stay off his hip), the Clash (dribble when he bursts in: the frames trip him)
export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'stun', r: REDLINE.stunR, ready: ready('kingnyc.redline'), counter: 'space' });
      out.push({ kind: 'wrap', r: COUNTER.range, ready: ready('kingnyc.counterStep'), counter: 'giveRoom' });
    } else out.push({ kind: 'steal', r: CLASH.range, ready: ready('kingnyc.clash'), counter: 'dribble' });
    if (q.anime?.awaken?.active) out.push({ kind: 'shot', at: [CLUTCH.minD, CLUTCH.maxD], floater: DRIVE.len });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
// KING OF NYC's temperament (adaptation): confident, crafty, patient with the ball
export const PERSONALITY = { risk: 0.5, tilt: 0.1, patience: 0.7, aggression: 0.65, teamwork: 0.6, hold: 0.65 };
void unit;
