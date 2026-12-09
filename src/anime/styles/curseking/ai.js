// CURSE KING AI hints (request 11 §23, §30: "punishes positioning, uses cutting attacks as counters"). The driver adds
// reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
// With the ball: World Red Slash when men crowd him, Red Line Dribble to break into his range (then the Red Line Shot);
// off the ball: Rebound on his team's miss, Dismantle the moment a man near him shoots; awakened: The King of Curses
// at once (the long buff), Cleave Throw from his half, the Malevolent Dunk on a close defender on their half.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { REBOUND, WSLASH, DISMANTLE, RLD, KING, CLEAVE, MDUNK } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, beyondArc } from './court.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const nearest = (v, pt) => oppsOf(v).reduce((m, q) => Math.min(m, D2(q.pos, pt)), Infinity);
const countNear = (v, r) => oppsOf(v).filter((q) => D2(q.pos, v.p.pos) <= r).length;
// a missed shot of his team lying free near him
function missNear(v) {
  const pl = playOf(v); if (!pl) return false;
  const st = pl.ball.state(), b = st.ball, c = st.ctx;
  if (!b || st.holder || b.heldBy || b.scored || pl.ball.flight()) return false;
  if (!c || c.kind !== 'shot' || !c.by || !(c.by === v.p || v.engine.sameTeam(c.by, v.p))) return false;
  if (b.shot && !b.shot.judged) return false;
  return D2(b, v.p.pos) <= REBOUND.r - 5;
}
// an opponent near him shooting right now (in the hands)
function shooterNear(v) {
  const pl = playOf(v); if (!pl) return false;
  return oppsOf(v).some((q) => { if (D2(q.pos, v.p.pos) > DISMANTLE.r - 4) return false; try { return !!pl.shoot.blockableNow(q); } catch { return false; } });
}

export const PLAY_ONLY = ['curseking.rebound', 'curseking.slashLayup', 'curseking.worldSlash', 'curseking.dismantle', 'curseking.redLineDribble', 'curseking.redLineShot', 'curseking.kingOfCurses', 'curseking.cleaveThrow', 'curseking.malevolentDunk'];

export const AI = {
  'curseking.rebound': {
    cat: 'recover', risk: 0.1,
    why: "our shot missed and lies free: it flies into his hands - then the slash to the rim",
    want(v) { const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0; return missNear(v) ? 0.8 : 0; },
    intent() { return {}; },
  },
  'curseking.slashLayup': {
    cat: 'finish', risk: 0.2,
    why: 'the rebound is his and he is inside the arc: slash straight to the rim',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; return beyondArc(p, v.engine) ? 0 : 0.8; },
    intent() { return {}; },
  },
  'curseking.worldSlash': {
    cat: 'control', risk: 0.1,
    why: 'two men on him (or one in his face): cut them all and keep the ball',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; const n = countNear(v, WSLASH.r); return n >= 2 ? 0.7 : nearest(v, p.pos) <= 5 ? 0.45 : 0; },
    intent() { return {}; },
  },
  'curseking.dismantle': {
    cat: 'block', risk: 0.1,
    why: 'a man near him is shooting: cut the ball out of the air (too late or too early and it is wasted)',
    want(v) { const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0; return shooterNear(v) ? 0.85 : 0; },
    intent() { return {}; },
  },
  'curseking.redLineDribble': {
    cat: 'move', risk: 0.1,
    why: 'outside his range with a lane: the red line takes him in, and the Red Line Shot waits there',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; const d = rimDist(p, v.engine); return d > RLD.range && d < RLD.range + RLD.legs * RLD.legD - 4 ? 0.45 : 0; },
    intent(v) { const c = v.hoop?.rimCenter ? v.hoop.rimCenter() : null; return c ? { aim: Math.atan2(c.y - v.p.pos.y, c.x - v.p.pos.x) } : {}; },
  },
  'curseking.redLineShot': {
    cat: 'shot', risk: 0.25,
    why: 'the line ended in range: step back through space and shoot',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; return nearest(v, p.pos) > 3 ? 0.75 : 0.4; },
    intent() { return {}; },
  },
  'curseking.kingOfCurses': {
    cat: 'buff', risk: 0.05,
    why: 'awakened with the ball: throw them all down and keep the ball for 20 s',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; return countNear(v, KING.r) >= 1 ? 0.7 : 0.3; },
    intent() { return {}; },
  },
  'curseking.cleaveThrow': {
    cat: 'shot', risk: 0.05,
    why: 'awakened on his half: the cleave goes in - better from beyond the arc',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; const d = rimDist(p, v.engine); if (d > CLEAVE.maxD) return 0; return beyondArc(p, v.engine) ? 0.7 : 0.35; },
    intent() { return {}; },
  },
  'curseking.malevolentDunk': {
    cat: 'finish', risk: 0.05,
    why: 'awakened, a defender right on him on their half: the shrine - three points over him',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; return nearest(v, p.pos) <= MDUNK.r - 4 && rimDist(p, v.engine) <= MDUNK.half ? 0.85 : 0; },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a cutter and a finisher: he wants it inside the arc',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE STRONGEST IN HISTORY needs the ball: take it in his hands',
    want(v) { const p = v.p; if (!live(v) || !p.ball) return 0; return nearest(v, p.pos) > 5 ? 0.6 : 0.35; },
    intent() { return {}; },
  },
  zone: {
    why: 'MALEVOLENT VISION: on defense, blocks come easier and the blocked man kneels',
    want(v) { return v.p.ball ? 0.1 : 0.6; },
    intent() { return {}; },
  },
};
export const ZONES = { 'curseking.malevolentVision': AI.zone };

// how to play against him (other Styles' AI reads it):
//   World Red Slash  keep apart: it cuts every man near him
//   Dismantle        fake first: a pump fake or a held ball makes him spend it
//   Red Line Shot    it can be blocked: stay with him at the end of the line
//   King of Curses   ordinary steals do nothing for 20 s - use an ability or wait
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) out.push({ kind: 'control', ready: ready('curseking.worldSlash'), range: WSLASH.r });
    else out.push({ kind: 'block', ready: ready('curseking.dismantle'), range: DISMANTLE.r });
    return out;
  },
  spread: WSLASH.r,
  fakeFirst: true,
};
// CURSE KING's temperament (adaptation): arrogant, ruthless, patient for the cut
export const PERSONALITY = { risk: 0.7, tilt: 0.1, patience: 0.5, aggression: 0.8, teamwork: 0.3, hold: 0.6 };
