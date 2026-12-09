// KING AI hints (request 13 s.9 "AI": team passing, transition scoring, help defense, rim protection, coordinated
// finishing). The driver adds reaction time, difficulty and personality and calls layer.activate. Pure: no randomness,
// no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// King plays for the team: the No Look Pass to a teammate set up near the arc (the forced shot) or open; the Flop only
// on a handler driving straight at him; Self Alley inside the arc when nobody stands in front of his lane-side;
// Turnover on a handler in his half; King's Block only on a live dunk he can reach.
import { NOLOOK, FLOP, ALLEY, TURNOVER, KBLOCK } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { unit, D2, spot, angDiff } from './court.js';
import { noLookMate, forceSpot, enemyHolder, turnoverTarget, blockTarget } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
// the nearest defender to q (how open he is)
const openness = (v, q) => Math.min(99, ...oppsOf(v).map((o) => D2(o.pos, q.pos)));
// the receiver the No Look Pass would go to, if it is worth it
function passPlan(v) {
  const p = v.p, E = v.engine;
  if (!p.ball || !live(v)) return null;
  const q = noLookMate(p, E, v.layer);
  if (!q) return null;
  const open = openness(v, q), force = forceSpot(q, E, { min: NOLOOK.forceMin, max: NOLOOK.forceMax });
  const own = !spot(p, E)?.front;
  if (force && own && open > 4) return { q, w: 0.85, why: 'a teammate set at the arc from his own half: the 80% forced shot' };
  if (force && open > 6) return { q, w: 0.65, why: 'a teammate open at the arc: the pass forces the shot' };
  const pressed = oppsOf(v).some((o) => !o.down && D2(o.pos, p.pos) < 5);
  if (pressed && open > 8) return { q, w: 0.5, why: 'pressed, and a teammate is open: the protected pass' };
  return null;
}
// a handler driving straight at him (Flop only pays off on real contact)
function flopPlan(v) {
  const p = v.p, E = v.engine;
  if (p.ball || p.down || !live(v)) return null;
  const H = enemyHolder(p, E);
  if (!H || H.down) return null;
  const d = D2(H.pos, p.pos), vx = H.vel?.x || 0, vy = H.vel?.y || 0, sp = Math.hypot(vx, vy);
  if (d > 9 || d < FLOP.contact * 0.6 || sp < FLOP.minSpeed + 2) return null;
  const toK = Math.atan2(p.pos.y - H.pos.y, p.pos.x - H.pos.x);
  if (Math.abs(angDiff(Math.atan2(vy, vx), toK)) > FLOP.cone * 0.7) return null;
  if (d / sp > FLOP.window * 0.8) return null;
  return { w: 0.7, why: 'the handler is driving straight into him: draw the contact' };
}
export const PLAY_ONLY = new Set(['king.noLookPass', 'king.flop', 'king.selfAlley', 'king.turnover', 'king.kingsBlock']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'king.noLookPass': {
    cat: 'pass', risk: 0.1,
    why: 'team passing: to a teammate set at the arc (the forced shot), or out of pressure to an open man',
    want(v) { const f = passPlan(v); return f ? f.w : 0; },
    reason(v) { const f = passPlan(v); return f ? f.why : ''; },
    intent(v) { const f = passPlan(v); return f ? { to: f.q } : {}; },
  },
  'king.flop': {
    cat: 'steal', risk: 0.35,
    why: 'help defense: only on a handler driving straight at him (no contact = a second stunned)',
    want(v) { const f = flopPlan(v); return f ? f.w : 0; },
    reason(v) { const f = flopPlan(v); return f ? f.why : ''; },
    intent: () => ({}),
  },
  'king.selfAlley': {
    cat: 'score', risk: 0.25,
    why: 'inside the arc: the toss and the dunk - only the side can block it, so not with a defender at his hip',
    want(v) {
      const p = v.p, E = v.engine, s = spot(p, E);
      if (!p.ball || !live(v) || !s || !s.front || s.three || s.D > ALLEY.maxD) return 0;
      const h = E.attackHoop(p), F = unit(h.x - p.pos.x, h.y - p.pos.y);
      // a defender beside his path (the side band) is the one who can stop it
      const side = oppsOf(v).some((o) => { if (o.down) return false; const dx = o.pos.x - p.pos.x, dy = o.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (d > 9) return false; const a = Math.abs(angDiff(Math.atan2(dy, dx), Math.atan2(F.y, F.x))); return a > 0.7 && a < 2.0; });
      return side ? 0.15 : 0.7;
    },
    intent: () => ({}),
  },
  'king.turnover': {
    cat: 'steal', risk: 0.15,
    why: 'awakened: the handler in his half - lock him down and run the floor for the dunk (transition)',
    want(v) { const T = turnoverTarget(v.p, v.engine); return T.q ? 0.85 : 0; },
    intent: () => ({}),
  },
  'king.kingsBlock': {
    cat: 'block', risk: 0.2,
    why: 'awakened rim protection: a live dunk inside the arc within his reach - the chase-down',
    want(v) { return blockTarget(v.p, v.engine, v.layer) ? 0.95 : 0; },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'the playmaker: wants it to start the offence',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.4, genericWantsBall(v)) : 0.4;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE KING needs the ball: awaken with it (then Turnover on defence, King\'s Block at the rim)',
    want(v) { const p = v.p; if (!live(v) || !p.ball || p.down) return 0; return 0.65; },
    intent: () => ({}),
  },
  zone: {
    why: 'MAJESTIC: faster passes on offence, wider blocks and reach on unblockable dunks on defence',
    want(v) { const p = v.p; return live(v) && !p.down ? 0.55 : 0.1; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'king.majestic': AI.zone };

// what the driver should fear from a KING it has seen: a pass that can't be stolen and a forced shot at the arc
// (close out the man at the arc), the self alley inside the arc (block from his SIDE, not in front), the flop (don't
// run straight into him with the ball)
export const COUNTER = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'pass', protected: true, ready: ready('king.noLookPass'), counter: 'closeout', at: [NOLOOK.forceMin, NOLOOK.forceMax] });
      out.push({ kind: 'dunk', range: ALLEY.maxD, ready: ready('king.selfAlley'), counter: 'sideBlock' });
    } else {
      out.push({ kind: 'charge', r: FLOP.contact, ready: ready('king.flop'), counter: 'noContact' });
    }
    if (q.anime?.awaken?.active) out.push({ kind: 'block', r: KBLOCK.range, steal: TURNOVER.range });
    return out;
  },
};
// KING's temperament (adaptation): commanding, unselfish, physical
export const PERSONALITY = { risk: 0.45, tilt: 0.15, patience: 0.65, aggression: 0.6, teamwork: 0.85, hold: 0.5 };
