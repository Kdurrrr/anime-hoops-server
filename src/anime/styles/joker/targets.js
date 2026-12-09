// JOKER's targets (pure reads of the court and the ball's record: the abilities' checks and the AI share them; no
// randomness, no side effects). Kept apart from index.js so ai.js can import them without a cycle.
import { WILD, LAUGH, DUCKY } from './config.js';
import { D2, spot } from './court.js';

// the opponent with the ball (null if a teammate has it or it is loose)
export function enemyHolder(p, E) { for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q; return null; }

// WILD CARD: when p last LOST the ball (the other team got it after he had it), from the ball's own records - the last
// change of hands that names him:
//   it went FROM him: to the other team = lost then (a steal); to anyone else (a pass, a restart) = not lost;
//   it came TO him: the first change of hands after that - to the other team = lost (his blocked / stripped ball
//   recovered by them), to anyone else = not lost; nothing yet and the ball free = the mark of a block / strip /
//   deflection by an opponent since then (also when he had it from the start, before any change of hands was logged).
// -> the sim time of the loss, or null
const LOOSE_WHY = ['block', 'deflect', 'steal', 'strip', 'loose', 'fumble'];
export function lostAt(pl, p, E) {
  const T = pl?.ball?.transfers || [];
  const opp = (q) => !!q && !E.sameTeam(q, p);
  let i = T.length - 1;
  while (i >= 0 && T[i].to !== p && T[i].from !== p) i--;
  if (i >= 0 && T[i].from === p) return T[i].how !== 'restart' && opp(T[i].to) ? T[i].t : null;
  const gain = i >= 0 ? T[i].t : -Infinity;
  for (let k = i + 1; k < T.length; k++) {
    const x = T[k];
    if (x.how === 'restart') return null;
    return opp(x.to) ? x.t : null;
  }
  // still free: a block / strip / deflection of his ball by an opponent since he had it
  const S = pl.ball.state?.(), m = S?.mark;
  if (p.ball || S?.holder || !m || m.t < gain || !opp(m.by) || !LOOSE_WHY.includes(m.why)) return null;
  return i >= 0 || S.prevOwner === p ? m.t : null;
}
// WILD CARD's eligibility -> { t } (the loss) | { why }
export function wildWindow(pl, p, E, now) {
  if (p.ball) return { why: WILD.toastWindow };
  const t = lostAt(pl, p, E);
  if (t == null || now - t > WILD.window + 1e-9) return { why: WILD.toastWindow };
  return { t };
}

// LAUGH BREAKER: the opponents close round him (any side) - those it stuns
export function laughVictims(p, E) {
  const out = [];
  for (const q of E.opponentsOf(p)) if (E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= LAUGH.stunR) out.push(q);
  return out;
}

// DUCKY: on the half he attacks, beyond the arc -> { D } | { why }
export function duckySpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front) return { why: DUCKY.toastSide };
  if (s.D < DUCKY.minD) return { why: DUCKY.toastClose };
  return { D: s.D };
}
// the opponent the duck is thrown at: the nearest standing one within throwR (null: it lands on the floor ahead)
export function duckTarget(p, E) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const d = D2(q.pos, p.pos);
    if (d <= DUCKY.throwR && d < bd) { bd = d; best = q; }
  }
  return best;
}
