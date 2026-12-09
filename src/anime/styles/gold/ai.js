// GOLD AI hints (directive 10 §12 "GOLD AI"). The driver (A10) adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. Gold is a controlling playmaker: every hint creates or uses a
// passing chance first and keeps the moves for the moment they change the possession; nothing here turns him into a
// selfish shooter.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee? }
// Visibility-honest: only the athletes the driver hands over (v.opps / v.mates, filtered by v.canSee when given).
import { STREET, ELBOW, NEEDLE, PRESSURE, CATCH, HANDLES, DRIVE, FAKE, GOLDEN_EYE, IM_BETTER } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2, rimOf, toHoop, opponentsInFront } from './court.js';

const seen = (v, q) => !v.canSee || v.canSee(q);
const matesOf = (v) => (v.mates || v.engine?.teammatesOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down && seen(v, q));
const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && seen(v, q));
// (A10) a move in ANY slot (a THIEF who pillaged Pressure holds Catch, its follow-up, in his own C slot)
const SLOTS = ['a1', 'a2', 'a3'];
const slotHas = (v, slot, id) => SLOTS.some((s) => v.state?.slots?.[s]?.followup?.id === id || v.layer?.abilities?.current?.(v.p, s) === id);
const playOn = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
// (A10) Chain Handles' stick: toward the rim with the lane there (the Drive branch); away when the man in front sags off
// toward the rim and the arc is close (Fake Drive: the snatchback three); sideways (crossovers) when he is tight
export function handlesSteer(v) {
  const p = v.p, E = v.engine, u = toHoop(p, E), c = rimOf(v.hoop || E.attackHoop(p));
  if (!u || !c) return null;
  const f = opponentsInFront(p, E, v.layer?.status, u, { R: 10, cone: 0.8 })[0] || null;
  const fd = f ? D2(f.q?.pos || f.pos || p.pos, p.pos) : Infinity;
  const crowd = oppsOf(v).filter((q) => !q.down && D2(q.pos, c) < 8).length;
  const hd = D2(p.pos, c);
  // (one picture per distance band, no flip-flop as he moves: a man sagging 4-10 ft in front stays the fake's man while
  // the stick walks Gold back from him)
  if (!f) return { dir: u, branch: 'gold.drive', why: 'the lane is there: drive' };
  if (fd >= 4 && hd <= 27 && FAKE.enabled !== false) return { dir: { x: -u.x, y: -u.y }, branch: 'gold.fakeDrive', why: 'he sags toward the rim: sell the drive, snatch it back' };
  if (fd >= 4 && crowd <= 1) return { dir: u, branch: 'gold.drive', why: 'too far out for the snatchback: drive at him' };
  const R = { x: -u.y, y: u.x }, s = (((f.q?.pos || f.pos).x - p.pos.x) * R.x + ((f.q?.pos || f.pos).y - p.pos.y) * R.y) > 0 ? -1 : 1;
  return { dir: { x: u.x * 0.3 + R.x * s, y: u.y * 0.3 + R.y * s }, branch: 'gold.drive', why: 'tight on him: cross away from his shoulder' };
}
const live = (v) => v.engine?.isLive?.() !== false;
const hoopD = (v) => { const c = rimOf(v.hoop || v.engine?.attackHoop(v.p)); return c ? D2(v.p.pos, c) : Infinity; };
function nearOpps(v, R) { return oppsOf(v).filter((q) => !q.down && D2(q.pos, v.p.pos) <= R); }
// how open a teammate is: the distance to his nearest opponent (ft)
function openness(v, q) { let d = Infinity; for (const o of oppsOf(v)) d = Math.min(d, D2(o.pos, q.pos)); return d; }
// the receiver worth a pass: open, ideally closer to the basket than Gold
function bestMate(v, { range = NEEDLE.range, minGain = 0 } = {}) {
  const p = v.p, c = rimOf(v.hoop || v.engine?.attackHoop(p));
  let best = null, bs = -Infinity;
  for (const q of matesOf(v)) {
    const d = D2(p.pos, q.pos);
    if (d > range || d < 2) continue;
    const gain = c ? D2(p.pos, c) - D2(q.pos, c) : 0;
    if (gain < minGain) continue;
    const s = Math.min(openness(v, q), 12) + gain * 0.3;
    if (s > bs) { bs = s; best = q; }
  }
  return best;
}
const pressed = (v, R = 6) => nearOpps(v, R).length > 0;

// (A10) refuses without the play layer (the engine keeps no pass-flight records): never wanted on the Styles-only page
export const PLAY_ONLY = ['gold.goldenEye'];

export const AI = {
  'gold.streetDribble': {
    cat: 'move', risk: 0.15,
    why: 'a defender on him: break him down and open the Elbow -> Return chain (not with nobody near: the chain is 75 s)',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || p.grounded === false) return 0;
      const close = nearOpps(v, STREET.ankleRadius);
      if (!close.length) return 0;
      // with a teammate the chain pays twice (the ankle break, then the give-and-go); alone (1v1) the ankle break is
      // the play - the closer he is, the better it lands (A10)
      if (matesOf(v).length) return 0.7;
      return 0.58 + (close.some((q) => D2(q.pos, p.pos) < 5) ? 0.08 : 0);
    },
    intent(v) { return { dir: toHoop(v.p, v.engine) }; },
  },
  'gold.elbowPass': {
    cat: 'pass', risk: 0.05,
    why: 'the chain is open: the protected elbow pass to the nearest teammate (then call it back)',
    want(v) { return v.p.ball && slotHas(v, 'a1', 'gold.elbowPass') && matesOf(v).some((q) => D2(q.pos, v.p.pos) <= ELBOW.range) ? 0.85 : 0; },
    intent() { return {}; },
  },
  'gold.forcePass': {
    cat: 'pass', risk: 0.05,
    why: 'the give-and-go: call the ball back once Gold has beaten his man (the receiver must still hold that ball)',
    want(v) {
      if (v.p.ball || !slotHas(v, 'a1', 'gold.forcePass')) return 0;
      // back to Gold when he is the better option: open, or closer to the basket than the receiver
      const H = v.holder;
      if (!H || !v.engine.sameTeam(H, v.p)) return 0;
      const c = rimOf(v.hoop || v.engine.attackHoop(v.p));
      const better = !c || D2(v.p.pos, c) < D2(H.pos, c) + 3 || openness(v, v.p) > openness(v, H);
      return better ? 0.8 : 0.35;
    },
    intent() { return {}; },
  },
  'gold.needlePass': {
    cat: 'pass', risk: 0.05,
    why: 'a pass that matters: through pressure or a contested lane to an open teammate, who then runs x1.2 for 5 s',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const q = bestMate(v, { minGain: 4 });
      if (!q) return 0;
      // (A10) pressed with the man open is the pass that matters: level with Street Dribble (0.7), so the read of the
      // moment (noise, personality) picks between the pass and the Elbow chain; pressed alone, or a man wide open well
      // ahead of him, still worth it
      const open = openness(v, q), gain = D2(v.p.pos, rimOf(v.hoop || v.engine?.attackHoop(p)) || v.p.pos) - D2(q.pos, rimOf(v.hoop || v.engine?.attackHoop(p)) || q.pos);
      if (pressed(v)) return open > 6 ? 0.7 : 0.62;
      return open > 8 && gain >= 8 ? 0.6 : open > 8 ? 0.4 : 0.15;
    },
    reason(v) { const q = bestMate(v, { minGain: 4 }); return q ? `to ${q.name}` : ''; },
    intent(v) { const q = bestMate(v, { minGain: 4 }); return q ? { to: q } : {}; },
  },
  'gold.pressure': {
    cat: 'steal', risk: 0.3,
    why: 'the enemy handler is close and not dribbling: knock it loose, then Catch (a dribbling handler counters it: wait)',
    want(v) {
      const H = v.holder, p = v.p;
      if (p.ball || !H || v.engine.sameTeam(H, p) || !live(v) || !seen(v, H)) return 0;
      const d = D2(H.pos, p.pos);
      if (d > PRESSURE.reach + 1.5) return 0;
      // his dribble beats it: only when he is standing on it (no evasive dribble running)
      const dribbling = !!(v.layer?.play?.actions?.is?.(H, 'dribble'));
      return dribbling ? 0.1 : 0.7;
    },
    intent() { return {}; },
  },
  'gold.catch': {
    cat: 'recover', risk: 0.05,
    why: 'the ball is loose after Pressure: go and get it (only in range)',
    want(v) {
      if (v.p.ball || v.holder || !slotHas(v, 'a2', 'gold.catch')) return 0;
      const b = v.ball;
      return b && Math.hypot(b.x - v.p.pos.x, b.y - v.p.pos.y) <= CATCH.range ? 0.95 : 0;
    },
    intent() { return {}; },
  },
  'gold.chainHandles': {
    cat: 'move', risk: 0.1,
    why: 'awakened with the ball under pressure: steal-proof handles that branch into Drive or Fake Drive',
    want(v) { return v.p.ball && live(v) ? (pressed(v, 9) ? 0.7 : 0.35) : 0; },
    // the stick: toward the basket (the Drive branch) unless the paint is crowded and the arc is open (Fake Drive)
    intent(v) { return { dir: toHoop(v.p, v.engine) }; },
    // (A10) it takes its branch from the stick as it starts: the stick goes first (the driver's lead), then C
    lead(v) { if (!v.p.ball || !playOn(v)) return null; return handlesSteer(v)?.dir || null; },
    // (A10) while it runs the stick picks each segment and the branch in C: steer it by the defence
    during(v) { if (!v.p.ball || !playOn(v)) return null; const S = handlesSteer(v); return S ? { steer: S.dir, why: S.why } : null; },
  },
  'gold.drive': {
    cat: 'move', risk: 0.2,
    why: 'the lane is there: drive side to side, stun the men he passes, dunk on contact',
    want(v) {
      if (!v.p.ball || !slotHas(v, 'a1', 'gold.drive')) return 0;
      if (handlesSteer(v)?.branch === 'gold.fakeDrive') return 0.25;
      const crowd = oppsOf(v).filter((q) => D2(q.pos, rimOf(v.engine.attackHoop(v.p)) || v.p.pos) < 8).length;
      return crowd <= 1 ? 0.8 : 0.45;
    },
    intent(v) { return { dir: toHoop(v.p, v.engine) }; },
  },
  'gold.fakeDrive': {
    cat: 'shot', risk: 0.25,
    why: 'the defender is sagging toward the rim: sell the drive, snatch it back to the arc and shoot',
    want(v) {
      if (!v.p.ball || !slotHas(v, 'a1', 'gold.fakeDrive')) return 0;
      const f = opponentsInFront(v.p, v.engine, v.layer?.status, toHoop(v.p, v.engine), { R: FAKE.knockR, cone: 1.1 });
      if (f.length) return 0.75;
      // (A10) the handles were steered away for it (his man sagged): the snatchback still buys the shot inside the arc's
      // reach even when the man is past the knock radius
      return handlesSteer(v)?.branch === 'gold.fakeDrive' && hoopD(v) <= 27 ? 0.62 : 0.3;
    },
    intent(v) { const u = toHoop(v.p, v.engine); return { dir: { x: -u.x, y: -u.y } }; },
  },
  'gold.goldenEye': {
    cat: 'intercept', risk: 0.1,
    why: 'once per Awakening: an enemy pass just left the hand within range - snatch it',
    want(v) {
      const F = playOn(v)?.ball?.flight?.();
      if (!F || !F.by || v.engine.sameTeam(F.by, v.p) || v.p.ball) return 0;
      const b = F.ball, t = v.layer.now() - F.t0;
      if (t > GOLDEN_EYE.recency || Math.hypot(b.x - v.p.pos.x, b.y - v.p.pos.y) > GOLDEN_EYE.range) return 0;
      return 0.9;
    },
    intent() { return {}; },
  },
  'gold.imBetter': {
    cat: 'finish', risk: 0.05,
    why: "once per Awakening: a defender in front, inside the arc's range - I'm Better (2 points and the blast)",
    want(v) {
      const p = v.p;
      if (!p.ball || hoopD(v) > IM_BETTER.maxHoopDist) return 0;
      const f = opponentsInFront(p, v.engine, v.layer?.status, toHoop(p, v.engine), { R: IM_BETTER.frontRange, cone: IM_BETTER.frontCone });
      return f.length ? 0.85 : 0;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      // the playmaker wants it to run the offense: a little more than the generic rule
      return v.me ? Math.min(1, genericWantsBall(v) + 0.1) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'ON A DIFFERENT LEVEL: needs the ball; then Chain Handles, Golden Eye on their passes, I\'m Better in range',
    want(v) { if (!live(v) || v.p.down || !v.p.ball) return 0; return hoopD(v) < 30 ? 0.7 : 0.45; },
    intent() { return {}; },
  },
  zone: {
    why: 'GOLD VISION pays with the ball in his hands: faster passes and dribbles, one more dribble',
    want(v) { return v.p.ball ? 0.75 : 0.15; },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'gold.vision': AI.zone };

// what the driver should fear from a Gold it has SEEN (A10's COUNTER contract): with the ball, the ankle-breaking
// chain and passes nobody can intercept (don't jump the lane: dribble or contest the receiver); without it, Pressure on
// a standing handler (keep dribbling: the dribble counters it) and, awakened, Golden Eye on a fresh pass
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'ankle', r: STREET.ankleRadius, ready: ready('gold.streetDribble') });
      out.push({ kind: 'pass', protected: true, ready: ready('gold.needlePass') });
      // (A10) seen handles running: steal-proof (dribble frames): no reach
      if (running('gold.chainHandles') || running('gold.streetDribble')) out.push({ kind: 'drive', noSteal: true, live: true, ready: true, src: 'gold.handles' });
    } else {
      out.push({ kind: 'strip', r: PRESSURE.reach, counter: 'dribble', ready: ready('gold.pressure') });
      // (A10) Pressure seen coming: a live steal threat (the dribble counters it)
      if (running('gold.pressure')) out.push({ kind: 'steal', r: PRESSURE.reach, live: true, ready: true, src: 'gold.pressure', counter: 'dribble' });
      // awakened (seen): Golden Eye reads a lazy pass near him - passers keep their lanes away from him. (The old
      // `seen.awakened` field doesn't exist: the perceived Awakening is seen.awaken)
      if (seen.awaken || seen.awakened) out.push({ kind: 'intercept', r: GOLDEN_EYE.range, lane: 9, ready: ready('gold.goldenEye'), src: 'gold.goldenEye' });
    }
    return out;
  },
};
// GOLD's temperament (adaptation): confident, controlling, a team player who keeps the ball moving
export const PERSONALITY = { risk: 0.45, tilt: 0.25, patience: 0.65, aggression: 0.55, teamwork: 0.85, hold: 0.35 };
// (re-exported for the dev panel: the handles' segment rules are the sim's; nothing here reads input)
export const HANDLES_INFO = { beat: HANDLES.beat, dur: HANDLES.dur, drive: DRIVE.stunRadius, unit };
