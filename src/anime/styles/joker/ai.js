// JOKER AI hints (request 13 s.13 "AI": create uncertainty; Smoke Trick for positioning; Wild Card only inside a
// legitimate recovery window; never knowing the roll). The driver adds reaction time, difficulty and personality and
// calls layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// Wild Card's hint reads only the window (the ball's records) - the 50% roll happens in the sim at the resolve, on the
// run's own stream, so the AI tries it exactly as a player would: not knowing.
import { LAUGH, MIRROR } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { D2, spot, angDiff, rimOf } from './court.js';
import { wildWindow, laughVictims, duckySpot } from './targets.js';

const SMOKE_STATUS_ID = 'joker.smoke', MIRROR_STATUS_ID = 'joker.mirror';   // (index.js: ai.js can't import index.js)

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const has = (p, id) => (p.anime?.statuses || []).some((s) => s.id === id);
const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
// the nearest standing defender between him and the rim, and how far
function pressure(v) {
  const p = v.p, a = rimAng(p, v.engine);
  let best = null, bd = Infinity;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > 1.2) continue; if (d < bd) { bd = d; best = q; } }
  return { q: best, d: bd };
}
// the side with more room: +1 / -1 along his lateral (away from the nearest other defenders)
function roomSide(v) {
  const p = v.p, a = rimAng(p, v.engine), R = { x: -Math.sin(a), y: Math.cos(a) };
  let s = 0;
  for (const q of oppsOf(v)) { if (q.down) continue; const d = D2(q.pos, p.pos); if (d > 14) continue; s -= Math.sign((q.pos.x - p.pos.x) * R.x + (q.pos.y - p.pos.y) * R.y) / Math.max(2, d); }
  const side = s >= 0 ? 1 : -1;
  return { x: R.x * side, y: R.y * side };
}
export const PLAY_ONLY = new Set(['joker.smokeTrick', 'joker.wildCard', 'joker.laughBreaker', 'joker.trickMirror', 'joker.ducky']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'joker.smokeTrick': {
    cat: 'move', risk: 0.2,
    why: 'positioning: a defender set in front - vanish (he loses me and the ball for 2 s) and slip to the open side',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || has(p, SMOKE_STATUS_ID)) return 0;
      const P = pressure(v), s = spot(p, v.engine);
      if (P.q && P.d < 9) return s?.front ? 0.65 : 0.45;
      return 0.1;
    },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'joker.wildCard': {
    cat: 'steal', risk: 0.3,
    why: 'a legitimate recovery window: I lost it within 5 s - flip the coin (I don\'t know how it lands)',
    want(v) {
      const p = v.p, pl = playOf(v.layer);
      if (p.ball || p.down || !live(v) || !pl) return 0;
      const W = wildWindow(pl, p, v.engine, v.layer.now());
      return W.why ? 0 : 0.8;
    },
    intent: () => ({}),
  },
  'joker.laughBreaker': {
    cat: 'move', risk: 0.2,
    why: 'defenders close round me: duck and cover, and they are all stunned',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const n = laughVictims(p, v.engine).filter((q) => D2(q.pos, p.pos) <= LAUGH.stunR * 0.85).length;
      return n >= 2 ? 0.8 : n === 1 ? 0.55 : 0;
    },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'joker.trickMirror': {
    cat: 'buff', risk: 0.1,
    why: 'awakened: a second me for them to guess at - when someone is watching me and none stands yet',
    want(v) {
      const p = v.p;
      if (!live(v) || p.down || has(p, MIRROR_STATUS_ID)) return 0;
      const near = oppsOf(v).some((q) => D2(q.pos, p.pos) < 16);
      return near ? 0.55 : 0.15;
    },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'joker.ducky': {
    cat: 'shot', risk: 0.1,
    why: 'awakened, on their half beyond the arc: the duck and the long two',
    want(v) { const p = v.p; return p.ball && live(v) && !duckySpot(p, v.engine).why ? 0.85 : 0; },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'the trickster: wants it to make them guess',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.35, genericWantsBall(v)) : 0.4;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'ONE HELL OF A TIME needs the ball: awaken with it (then the mirror and the duck)',
    want(v) { const p = v.p; if (!live(v) || !p.ball || p.down) return 0; return 0.6; },
    intent: () => ({}),
  },
  zone: {
    why: 'HAHA: on offence a second pump fake and longer dunks; on defence, near their handler, their moves cost more',
    want(v) {
      const p = v.p;
      if (!live(v) || p.down) return 0.1;
      if (p.ball) { const s = spot(p, v.engine); return s?.front && s.D < 26 ? 0.65 : 0.3; }
      const H = v.holder;
      return H && !v.engine.sameTeam(H, p) && D2(H.pos, p.pos) < 8 ? 0.5 : 0.15;
    },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'joker.haha': AI.zone };

// what the driver should fear from a JOKER it has seen: the vanish (don't commit to where he was), Laugh Breaker (don't
// crowd him), the clone (go to the one with the ball's true shadow), Wild Card after a steal (protect the ball 5 s)
export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'vanish', ready: ready('joker.smokeTrick'), counter: 'holdSpot' });
      out.push({ kind: 'stun', r: LAUGH.stunR, ready: ready('joker.laughBreaker'), counter: 'space' });
    } else out.push({ kind: 'recover', window: 5, ready: ready('joker.wildCard'), counter: 'protect' });
    if (q.anime?.awaken?.active) out.push({ kind: 'decoy', r: MIRROR.gap, counter: 'touch' });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
// JOKER's temperament (adaptation): unpredictable, showy, happy to gamble
export const PERSONALITY = { risk: 0.7, tilt: 0.2, patience: 0.4, aggression: 0.6, teamwork: 0.45, hold: 0.6 };
