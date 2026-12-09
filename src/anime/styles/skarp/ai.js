// SKARP AI hints (request 13 s.18 "AI"): Skarp is never dealt to an AI (access.js); these hints play him only where a
// developer or a private room put him on a seat. Each move for a reason, within its real cooldown (the driver only
// presses what is ready): the slap when the handler is in reach, Thunder Clap on a handler far away (and through a move
// he is in the middle of), the drive and its finish, the dash at the rim. Only what any player sees: no hidden state.
// The driver adds reaction time, difficulty and personality and calls layer.activate. Pure: no randomness.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { SLAP, CLAP, DASH, RUMBLE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { rimOf } from './court.js';
import { slapTarget, clapTarget, rumbleKind, defenderAhead } from './targets.js';

const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const rimD = (p, E) => { const h = E.attackHoop(p); if (!h) return Infinity; const c = rimOf(h); return Math.hypot(c.x - p.pos.x, c.y - p.pos.y); };
const busyRun = (q) => (q?.anime?.runs || []).some((r) => !r.done);
export const PLAY_ONLY = new Set(['skarp.lightningSlap', 'skarp.thunderSwarm', 'skarp.rumbleAndFlash', 'skarp.dash', 'skarp.thunderClap']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'skarp.lightningSlap': {
    cat: 'steal', risk: 0.2,
    why: 'their handler is within a lunge: slap the ball loose, he lies there',
    want(v) {
      const p = v.p;
      if (p.ball || !live(v) || p.down) return 0;
      const S = slapTarget(p, v.engine);
      if (S.why) return 0;
      return S.d < SLAP.reach * 0.6 ? 0.9 : 0.6;
    },
    intent: () => ({}),
  },
  'skarp.thunderClap': {
    cat: 'steal', risk: 0.1,
    why: 'their handler is far from me (or in the middle of a move): across the court and take it',
    want(v) {
      const p = v.p;
      if (p.ball || !live(v) || p.down) return 0;
      const S = clapTarget(p, v.engine, playOf(v.layer));
      if (S.why) return 0;
      // the special interaction first: a handler running a move or a cinematic; else only when the slap can't reach
      if (busyRun(S.q)) return 0.95;
      return S.d > SLAP.reach ? (S.d < CLAP.range * 0.6 ? 0.7 : 0.5) : 0.2;
    },
    intent: () => ({}),
  },
  'skarp.thunderSwarm': {
    cat: 'move', risk: 0.15,
    why: 'a defender in front of me: drive past him, then finish with Rumble and Flash',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v)) return 0;
      const d = rimD(p, E);
      if (d > 34) return 0;
      return defenderAhead(p, E, { range: 9, cone: 0.9 }) ? 0.75 : 0.35;
    },
    intent: () => ({}),
  },
  'skarp.rumbleAndFlash': {
    cat: 'score', risk: 0.1,
    why: 'the drive is done: the layup at the rim or the sure shot from range',
    want(v) { const p = v.p; if (!p.ball || !live(v)) return 0; return rumbleKind(p, v.engine).why ? 0 : 0.95; },
    intent: () => ({}),
  },
  'skarp.dash': {
    cat: 'move', risk: 0.1,
    why: 'within a dash of the rim: the dash becomes the layup nobody can block',
    want(v) {
      const p = v.p, d = rimD(p, v.engine);
      if (!p.ball || !live(v)) return 0;
      return d <= DASH.dist + DASH.layupR - 2 && d > RUMBLE.layupR ? 0.8 : 0;
    },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'an all-rounder: wants it anywhere',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.4, genericWantsBall(v)) : 0.4;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'no Awakening (none is documented)',
    want: () => 0,
    intent: () => ({}),
  },
  zone: {
    why: 'PapayaVision: with the ball near the arc, the no-look threes and the ankle breaks',
    want(v) { const p = v.p; if (!live(v) || !p.ball) return 0; const d = rimD(p, v.engine); return d > 20 && d < 30 ? 0.6 : 0.15; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = {};

// what the driver should fear from a SKARP it has seen: everything - keep the ball moving, don't hold it near him
export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) out.push({ kind: 'drive', r: DASH.dist, ready: ready('skarp.dash'), counter: 'contest' });
    else {
      out.push({ kind: 'steal', r: SLAP.reach, ready: ready('skarp.lightningSlap'), counter: 'passAway' });
      out.push({ kind: 'steal', r: CLAP.range, ready: ready('skarp.thunderClap'), counter: 'passAway' });
    }
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
// SKARP's temperament (adaptation): calm, decisive, never wasteful
export const PERSONALITY = { risk: 0.5, tilt: 0, patience: 0.6, aggression: 0.7, teamwork: 0.4, hold: 0.4 };
