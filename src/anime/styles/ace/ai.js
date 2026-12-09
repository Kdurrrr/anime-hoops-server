// ACE AI hints (directive 10 §6, §17). The driver (A10) adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. Ace is a selfish creator: every hint looks for his own shot or
// drive first, but never wastes a 60 s C or a one-use ultimate where it can't pay.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { DRIVE, INSTINCT, FADE, HUNDRED, TOO_EASY, MISSILE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2, rimDist, inPaint, ownSide, opponentInFront } from './court.js';
import { rimOf } from '../../play/shoot.js';
import { ACT } from '../../play/contracts.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const hoopOf = (v) => v.hoop || v.engine?.attackHoop?.(v.p) || null;
const toRim = (v) => { const h = hoopOf(v); if (!h) return null; const c = rimOf(h); return unit(c.x - v.p.pos.x, c.y - v.p.pos.y); };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
// (A10) the play layer, when it is on: 100% Drive and Too Easy refuse without it ('needs the play layer'), so the
// Styles-only page never wants them
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
// a defender close and closing on the ball (an ordinary steal coming): the Drive's dribble frames turn it into HIS ankle
// break - the moment to go
function stealThreat(v) {
  const p = v.p;
  for (const q of oppsOf(v)) {
    const d = D2(q.pos, p.pos);
    if (d > 6) continue;
    const closing = ((p.pos.x - q.pos.x) * q.vel.x + (p.pos.y - q.pos.y) * q.vel.y) / (d || 1);
    if (d < 3.5 || closing > 3) return true;
  }
  return false;
}

// the Drive's lane: the open direction toward the rim (bent away from the man in front), or null when the lane is a
// wall of bodies (a waste of 60 s)
export function driveLane(v) {
  const p = v.p, E = v.engine, u = toRim(v);
  if (!u) return null;
  const d = rimDist(p, E);
  if (d < DRIVE.autoDunkRange) return null;                         // already there: finish instead
  const f = opponentInFront(p, E, u, { range: 10, cone: 0.5 });
  if (!f) return { dir: u, why: 'an open lane to the rim: the drive ends in the dunk' };
  // a man square in front: go past his shoulder (the drive knocks down the one it meets; steals break their ankles)
  const R = { x: -u.y, y: u.x }, s = ((f.q.pos.x - p.pos.x) * R.x + (f.q.pos.y - p.pos.y) * R.y) > 0 ? -1 : 1;
  return { dir: unit(u.x + R.x * s * 0.45, u.y + R.y * s * 0.45), why: 'a defender in front: drive past his shoulder (he goes down if he stays)' };
}
// the fade spot: near or past the arc, in range, a defender close enough that a plain shot is contested
function fadeWant(v) {
  const p = v.p, d = rimDist(p, v.engine), near = nearOpp(v);
  if (!p.ball || d > FADE.range || d < FADE.assistFrom - 2) return 0;
  if (near > 9) return 0.3;                                           // open: a plain shot is as good (save it)
  return near < 4.5 ? 0.75 : 0.6;
}
// the ball Instinct Dash would chase, and how good the chase is
function instinctWant(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || !live(v)) return 0;
  const loose = E.looseBalls?.() || [], air = E.flightBalls?.() || [];
  for (const b of [...air, ...loose]) {
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d < INSTINCT.speed * INSTINCT.maxDur * 0.9 && d > 4) return b.shot && !b.shot.judged ? 0.65 : 0.75;   // a shot to chase (then jump) / a loose ball
  }
  if (H && !E.sameTeam(H, p)) {
    const d = D2(H.pos, p.pos);
    // a carrier with dribbles left can break the pursuit ("Dribbleable"): chase only a carrier out of them or far away
    const ch = v.layer?.play?.dribble?.charges?.(H);
    if (d > 12 && d < INSTINCT.speed * INSTINCT.maxDur) return ch && ch.n > 0 ? 0.3 : 0.55;
  }
  return 0;
}

// (A10) the moves that refuse without the play layer: the Styles-only page never wants them (tests skip them there)
export const PLAY_ONLY = ['ace.hundred', 'ace.tooEasy'];

export const AI = {
  'ace.drive': {
    cat: 'move', risk: 0.25,
    why: 'with the ball and a lane: the long drive (the man in front goes down, a steal breaks the stealer, near the rim it dunks)',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const L = driveLane(v), d = rimDist(p, v.engine);
      if (!L) return 0;
      // the drive carries ~45 ft: from the arc or the wing it reaches the dunk ring; from deep it is a run up the floor.
      // A defender reaching for the ball makes it better (his steal meets the dribble frames: his ankles break)
      return Math.min(0.9, (d < 34 ? 0.68 : 0.42) + (stealThreat(v) ? 0.15 : 0));
    },
    reason(v) { return driveLane(v)?.why || ''; },
    intent(v) { const L = driveLane(v); return L ? { dir: L.dir } : {}; },
  },
  'ace.instinct': {
    cat: 'defense', risk: 0.15,
    why: 'off the ball: chase a loose ball, a shot to block (jump at the end) or a carrier without dribbles',
    want: instinctWant,
    intent() { return {}; },
    // (A10) "Can jump mid-dash to block": a shot in flight within reach of his hands - the real jump (the dash never
    // holds the action slot, so the jump is legal)
    during(v, run) {
      const p = v.p, E = v.engine;
      if (p.ball || !p.grounded || !playOf(v)) return null;
      for (const b of E.flightBalls?.() || []) {
        if (!b.shot || b.shot.judged || (b.by && E.sameTeam(b.by, p))) continue;
        const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
        if (d < 3.2 && b.z > 7 && b.z < 12.5) return { act: ACT.JUMP, why: 'mid-dash: the shot is over him - jump to block' };
      }
      void run;
      return null;
    },
  },
  'ace.fade': {
    cat: 'shot', risk: 0.2,
    why: 'near or past the arc with a defender close: cross him twice, dash to the side, the assisted release',
    want: fadeWant,
    intent(v) { const u = toRim(v); return u ? { dir: { x: -u.y, y: u.x } } : {}; },
  },
  'ace.hundred': {
    cat: 'move', risk: 0.05,
    why: 'awakened, ball on our own side: plan a route into the paint (the same length / turn / timeout limits a player has) - a dunk if it ends there',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || !playOf(v) || !ownSide(p, v.engine, HUNDRED.halfcourtDepth)) return 0;
      // the paint must be reachable inside the route length (47 ft) from here
      const d = rimDist(p, v.engine);
      return d <= HUNDRED.maxLen + 6 ? 0.85 : 0.2;
    },
    intent() { return {}; },        // the planner (index.js hundredAiSteer) bends the route around the defenders
    // (A10) the route is planned on a frozen court: confirm it (a C re-press, like a player's) as soon as its end is in
    // the paint near the rim and long enough to be valid - never sit out the timeout with everyone held
    during(v, run) {
      const pl = playOf(v), P = pl?.plan?.of?.(v.p);
      if (!P || P.state !== 'planning' || run.phase !== 'plan') return null;
      const c = rimOf(hoopOf(v) || {});
      const near = c && P.end ? Math.hypot(P.end.x - c.x, P.end.y - c.y) : Infinity;
      if (P.len >= HUNDRED.minLen + 1 && P.endPaint && near <= 9) return { press: true, why: 'the route ends in the paint: lock it in' };
      // (a route that can't reach the paint before it runs out: take what there is rather than hold the court)
      if (P.len >= HUNDRED.maxLen - 2 || (P.left != null && P.left < 0.4 && P.len >= HUNDRED.minLen + 1)) return { press: true, why: 'the route is as long as it gets' };
      return null;
    },
  },
  'ace.tooEasy': {
    cat: 'finish', risk: 0.05,
    why: 'awakened, ball in the paint, a defender on me: seven crossovers and the leap over him',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || !playOf(v) || !inPaint(p, v.engine)) return 0;
      return nearOpp(v) <= TOO_EASY.close ? 0.9 : 0;
    },
    intent() { return {}; },
  },
  'ace.missile': {
    cat: 'shot', risk: 0.05,
    why: 'awakened, in range: the throw nobody can jump at (2 or 3) - kept from deep, never from too far',
    want(v) {
      const p = v.p, d = rimDist(p, v.engine);
      if (!p.ball || !live(v) || d > MISSILE.range) return 0;
      // a lock / giant / emperor block stance near me is the one counter: wait for it to pass
      const st = v.layer?.play?.block?.volumes?.() || [];
      if (st.some((V) => V.ability && V.p && !v.engine.sameTeam(V.p, p) && D2(V.p.pos, p.pos) < 12)) return 0.1;
      return d >= 22 ? 0.75 : 0.5;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js): a creator, he wants it on the wing',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      const base = v.me ? genericWantsBall(v) : 0;
      return Math.min(1, base + 0.1);
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE BEST OF THE BEST needs the ball: awaken with it, then 100% Drive from our side, Too Easy in the paint, Missile in range',
    want(v) { return v.p.ball && live(v) ? 0.7 : 0; },
    intent() { return {}; },
  },
  zone: {
    why: 'STREET DRIBBLER pays with the ball: an extra dribble and more speed on the drive',
    want(v) { return v.p.ball ? 0.8 : 0.1; },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'ace.streetDribbler': AI.zone, 'ace.formless': AI.zone };

// what the driver should fear from an Ace it can see (A10's COUNTER contract), and the counters (directive §6):
//   Drive        don't reach for the ball in it (a steal into its dribble frames breaks YOUR ankles); step out of its
//                path (the first man met goes down); a block on the dunk at its end still counts
//   Instinct     an evasive dribble while he closes in breaks his pursuit ("Dribbleable")
//   Fade         a contest at the release still counts (the assist forgives only part of the miss)
//   100% Drive   nothing stops the run (Judgement's Gavel Slam, the one named counter, is not in this game); stand off
//                the route's end: only the paint ending scores
//   Too Easy     nothing once it starts; keep him out of the paint
//   Missile      only an ABILITY block (Lock's Hands Up / dome, Giant's Snatch Block stance, Emperor's Reach) meets it
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    // (A10) only what was SEEN: his running moves (seen.running) and his Awakening (seen.awaken) - never q.anime
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      // a seen Athletic Drive: nobody reaches in (a steal breaks the stealer's ankles); its dash is cut off instead
      out.push({ kind: 'drive', noSteal: true, live: running('ace.drive'), ready: ready('ace.drive') });
      if (running('ace.drive')) out.push({ kind: 'dash', dir: seen.lagged ? unit(seen.lagged.vx, seen.lagged.vy) : null, noSteal: true });
      out.push({ kind: 'shot', assisted: true, ready: ready('ace.fade') });
      if (seen.awaken) out.push({ kind: 'missile', abilityBlockOnly: true }, { kind: 'route', paintOnly: true }, { kind: 'cine', inPaint: true });
    } else {
      // Instinct Dash closing on the ball: the evasive dribble beats it ("Dribbleable") - a live steal-like threat
      out.push({ kind: 'chase', beatBy: 'dribble', ready: ready('ace.instinct') });
      if (running('ace.instinct')) out.push({ kind: 'steal', r: INSTINCT.dribbleR, live: true, ready: true, src: 'ace.instinct' });
    }
    return out;
  },
  // a defender facing an Ace drive: hold off the steal (an ankle break) and give ground off his line
  avoidSteal(q, seen = {}) { return (seen.running || []).some((r) => r.id === 'ace.drive'); },
};
// ACE's temperament (adaptation): bold, selfish, impatient, high variance
export const PERSONALITY = { risk: 0.75, tilt: 0.4, patience: 0.3, aggression: 0.8, teamwork: 0.35, hold: 0.7 };
