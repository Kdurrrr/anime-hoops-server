// PLAYMAKER AI hints (request 11 §14). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. The Playmaker reads the defence: he nutmegs a defender who is
// squared up close in front of him (a defender sagging off or beside him is not worth the bounce), throws the oop only
// when a team-mate is inside the arc with a lane to the glass, and keeps the Push Off for a defender on his chest.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { NUTMEG, OOP, PUSH, LOCKDOWN } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist } from './court.js';
import { nutmegTarget, oopMate } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };

// (the moves that refuse without the play layer)
export const PLAY_ONLY = ['playmaker.nutmeg', 'playmaker.alleyOop', 'playmaker.pushOff'];

export const AI = {
  'playmaker.nutmeg': {
    cat: 'dribble', risk: 0.3,
    why: 'with the ball and a defender squared up close in front: the bounce goes under him and he is stunned while the Playmaker runs round',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      const t = nutmegTarget(p, E);
      if (!t) return 0;
      if (t.d > NUTMEG.range * 0.75) return 0.15;               // he is giving space: a drive is better
      // a team-mate open behind the defender makes it a pass too
      const behind = (v.mates || E.teammatesOf(p)).some((m) => m !== p && D2(m.pos, t.q.pos) < 8 && rimDist(m, E) < rimDist(t.q, E));
      return (t.d < 5 ? 0.6 : 0.4) + (behind ? 0.15 : 0);
    },
    intent() { return {}; },
  },
  'playmaker.alleyOop': {
    cat: 'pass', risk: 0.25,
    why: 'with the ball and a team-mate inside the arc whose defender is not between him and the rim: the glass and the dunk',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      const q = oopMate(p, E);
      if (!q) return 0;
      // his man's distance: a dunker with a defender on him gets blocked (the counter); open, it is two
      const guard = nearOpp(v, q.pos);
      if (guard < 3) return 0.12;
      return guard > 7 ? 0.7 : 0.45;
    },
    intent() { return {}; },
  },
  'playmaker.pushOff': {
    cat: 'shot', risk: 0.15,
    why: 'awakened, with the ball and a defender on his chest within reach of the stun: the false step, the push-back and the fade',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      const d = rimDist(p, E);
      if (d + PUSH.pullDist > PUSH.range || d < 6) return 0;
      const near = nearOpp(v);
      if (near > PUSH.stunR) return 0.25;                          // nobody to stun: a plain jumper is as good
      return near < 4 ? 0.85 : 0.6;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'the point guard: he wants the ball in his hands to make the play',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? Math.min(1, genericWantsBall(v) + 0.1) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: "YOU CAN'T STOP ME has no condition: awaken in the front court, with the ball or about to get it, so the Push Off is near",
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (!live(v)) return 0;
      if (p.ball) return rimDist(p, E) < 30 ? 0.7 : 0.2;
      return H && E.sameTeam(H, p) ? 0.3 : 0;
    },
    intent() { return {}; },
  },
  zone: {
    why: 'LOCKDOWN pays on defence: wear it while an enemy handler is within reach',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || E.sameTeam(H, p)) return 0.05;
      return D2(H.pos, p.pos) <= LOCKDOWN.near ? 0.8 : 0.3;
    },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zone, keyed by Zone id (ai/index.js zoneHint)
export const ZONES = { 'playmaker.lockdown': AI.zone };

// what the driver should fear from a Playmaker it can see (the counters):
//   Nutmeg       don't square up flat-footed within ~5 ft of him: sag off, or stay beside him (no defender in front,
//                no bounce); after it, chase the exposed ball - a special recovery still takes it
//   Alley Oop    stay home on his big inside the arc: a defender at the rim blocks the dunk
//   Push Off     give him room when he is awakened (the stun reaches ~8 ft), then contest the fade
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'dribble', ready: ready('playmaker.nutmeg'), keepOff: 5 });
      out.push({ kind: 'pass', ready: ready('playmaker.alleyOop'), lob: true });
      if (seen.awaken) out.push({ kind: 'shot', stun: PUSH.stunR, fade: PUSH.pullDist });
    } else out.push({ kind: 'steal', reach: LOCKDOWN.near });
    return out;
  },
  avoidSteal(q, seen = {}) { return false; },
  sagOff: 5,
  bigRange: OOP.maxD,
};
// PLAYMAKER's temperament (adaptation): patient and creative, team-first
export const PERSONALITY = { risk: 0.5, tilt: 0.15, patience: 0.6, aggression: 0.45, teamwork: 0.85, hold: 0.55 };
