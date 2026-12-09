// EMPEROR AI hints (directive 08 s.5, s.13). The driver (A10) adds reaction time, difficulty, personality and the
// counterplay read, and calls layer.activate. Everything here is pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// Emperor plays calm: he waits for the confronted defender, takes the Fade only off a Drive that ends at the arc,
// passes to the team-mate who can shoot, and holds the Reach stance on the ball handler he is facing.
import { DRIBBLE, DRIVE, FADE, UPASS, FORCED, ULAYUP, REACH, NUTMEG, DEFENSE, ULT, VISION } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, fwdOf, angleBetween, threeLineDist, opponentsInFront, inPaint, looksAt } from './court.js';

const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rim = (h) => (h?.rimCenter ? h.rimCenter() : h);
const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const slotHas = (v, slot, id) => v.state?.slots?.[slot]?.followup?.id === id || v.state?.slots?.[slot]?.override?.id === id || v.layer?.abilities?.current?.(v.p, slot) === id;
// (visibility-honest: an opponent hidden from Emperor's team is not "in front" of him for the AI - view.canSee)
const front = (v, R, cone, needFacing = null) => opponentsInFront(v.p, v.engine, v.layer?.status, { R, cone, needFacing }).filter((x) => !v.canSee || v.canSee(x.q));
// the holder's shot motion as Emperor has SEEN it (ai/perceive.js, after his reaction delay); a bare view (tests): the body
const seenShot = (v, H) => (typeof v.recent === 'function' ? v.recent(0.8, (ev) => ev.type === 'shot' && ev.who === H).length > 0 : !!H.move?.shot);
const openOf = (v, q) => { let d = Infinity; for (const o of oppsOf(v)) d = Math.min(d, D2(o.pos, q.pos)); return d; };

export const AI = {
  'emperor.dribble': {
    cat: 'move', risk: 0.2,
    why: 'a defender squares up close: break his ankles and open the chain',
    want(v) {
      const p = v.p;
      if (!p.ball || p.grounded === false) return 0;
      const f = front(v, DRIBBLE.range, DRIBBLE.cone, DRIBBLE.facing)[0];
      if (!f) return 0;
      return f.d < DRIBBLE.range * 0.7 ? 0.7 : 0.45;
    },
    intent() { return {}; },
  },
  'emperor.drive': {
    cat: 'move', risk: 0.25,
    why: 'the chain is open: feint left, drive right toward the arc',
    want(v) { return v.p.ball && slotHas(v, 'a1', 'emperor.drive') ? 0.85 : 0; },
    intent() { return {}; },
  },
  'emperor.fade': {
    cat: 'shot', risk: 0.2,
    why: 'the Drive ended at the arc: the certain fadeaway',
    want(v) {
      const h = v.hoop || v.engine.attackHoop(v.p);
      if (!v.p.ball || !h || !slotHas(v, 'a1', 'emperor.fade')) return 0;
      return D2(rim(h), v.p.pos) <= FADE.range ? 0.9 : 0;
    },
    intent() { return {}; },
  },
  'emperor.ultimatePass': {
    cat: 'pass', risk: 0.2,
    why: 'a team-mate inside shooting range: give him the ball and the Zone, then force the shot',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball) return 0;
      let best = 0;
      const guarded = oppsOf(v).some((o) => D2(o.pos, p.pos) < 6);
      for (const q of v.mates || E.teammatesOf(p)) {
        if (!E.inPlay(q) || D2(q.pos, p.pos) > UPASS.range) continue;
        const hq = E.attackHoop(q); if (!hq) continue;
        const dh = D2(rim(hq), q.pos);
        // open (nobody within 5 ft of him) and close enough for the Forced Shot / the return layup
        const open = !oppsOf(v).some((o) => D2(o.pos, q.pos) < 5);
        // an open team-mate in range while Emperor himself is guarded IS the play: 0.7, over Emperor's 0.6 threshold (qa
        // F1: at a flat 0.6 only noise crossed it). Unguarded, Emperor keeps it (0.6): the chain is his own option, and
        // every Ultimate Pass sequence stops the floor for a moment (play-qa.pageAI3v3 idle share)
        if (dh <= FORCED.maxHoopDist && open) best = Math.max(best, guarded ? 0.7 : 0.6);
        else if (dh <= FORCED.maxHoopDist) best = Math.max(best, 0.3);
      }
      return best;
    },
    // the team-mate who can shoot: inside Forced Shot range, the most open first, then the nearest the rim
    intent(v) {
      const p = v.p, E = v.engine;
      const mates = (v.mates || E.teammatesOf(p)).filter((q) => E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= UPASS.range && E.attackHoop(q));
      const score = (q) => { const dh = D2(rim(E.attackHoop(q)), q.pos); return (dh <= FORCED.maxHoopDist ? 10 : 0) + Math.min(openOf(v, q), 12) - dh * 0.1; };
      mates.sort((a, b) => score(b) - score(a));
      const q = mates[0];
      return q ? { dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), to: q } : {};
    },
  },
  'emperor.forcedShot': {
    cat: 'shot', risk: 0.3,
    why: 'the receiver faces the hoop inside range: make him shoot now',
    want(v) {
      if (!slotHas(v, 'a1', 'emperor.forcedShot')) return 0;
      const E = v.engine, q = v.holder;
      if (!q || !E.sameTeam(q, v.p)) return 0;
      const h = E.attackHoop(q), c = rim(h);
      const facing = angleBetween(fwdOf(q.bodyFacing ?? q.facing ?? 0), { x: c.x - q.pos.x, y: c.y - q.pos.y }) <= FORCED.facingTol;
      const blocker = oppsOf(v).some((o) => D2(o.pos, q.pos) < 4);
      return D2(c, q.pos) <= FORCED.maxHoopDist && facing && !blocker ? 0.8 : 0;
    },
    intent() { return {}; },
  },
  'emperor.ultimateLayup': {
    cat: 'shot', risk: 0.2,
    why: 'Emperor is near the rim: the protected return pass and the layup',
    want(v) {
      if (!slotHas(v, 'a2', 'emperor.ultimateLayup')) return 0;
      const h = v.engine.attackHoop(v.p);
      return h && D2(rim(h), v.p.pos) <= ULAYUP.maxHoopDist * 0.8 ? 0.85 : 0;
    },
    intent() { return {}; },
  },
  'emperor.reach': {
    cat: 'field', risk: 0.2,
    why: 'the ball handler is about to shoot near him: the catching stance, eyes on him',
    want(v) {
      const p = v.p, H = v.holder, E = v.engine;
      if (p.ball || !H || E.sameTeam(H, p)) return 0;
      const d = D2(H.pos, p.pos);
      if (d > REACH.range + 3 || !looksAt(p, H, REACH.lookCone)) return 0;
      const hq = E.attackHoop(H);
      return hq && D2(rim(hq), H.pos) < 26 ? (seenShot(v, H) ? 0.9 : 0.55) : 0;
    },
    intent() { return {}; },
  },
  'emperor.nutmeg': {
    cat: 'move', risk: 0.2,
    why: 'the catch is made and a defender stands in front: through his legs',
    want(v) { return v.p.ball && slotHas(v, 'a2', 'emperor.nutmeg') && front(v, NUTMEG.range, NUTMEG.cone).length ? 0.85 : 0; },
    intent() { return {}; },
  },
  'emperor.defense': {
    cat: 'steal', risk: 0.3,
    why: 'a driver in his paint (the sure steal) or the shooter in range (the sphere)',
    want(v) {
      const p = v.p, H = v.holder, E = v.engine;
      if (p.ball || !H || E.sameTeam(H, p)) return 0;
      const dh = E.attackHoop(H);
      if (dh && inPaint(H, dh, DEFENSE.paintDepth, DEFENSE.paintHalfW) && D2(H.pos, p.pos) <= DEFENSE.paintRange) return 0.9;
      return D2(H.pos, p.pos) <= DEFENSE.range * 0.6 && seenShot(v, H) ? 0.6 : 0;
    },
    intent() { return {}; },
  },
  'emperor.emperor': {
    cat: 'shot', risk: 0.3,
    why: 'awakened with the ball, defenders in front, inside range: Emperor.',
    want(v) {
      const p = v.p, h = v.hoop || v.engine.attackHoop(p);
      if (!p.ball || !h || v.engine.half(p) !== 'attack') return 0;
      if (D2(rim(h), p.pos) > ULT.hoopRange) return 0;
      const n = front(v, ULT.front, ULT.frontCone).length;
      return n >= 2 ? 0.95 : n === 1 ? 0.75 : 0;
    },
    intent() { return {}; },
  },
  // the ball to Emperor: open inside his Fade range (the chain starts from the catch), else the generic rule
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      const h = v.hoop || E.attackHoop(p);
      const open = typeof v.openness === 'function' ? v.openness(p) : 0;
      if (h && open > 7 && D2(rim(h), p.pos) <= FADE.range && v.state?.slots?.a1?.ready) return 0.55;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },

  awaken: {
    cat: 'buff', risk: 0.1,
    why: 'with the ball in the attacking half (it needs the ball)',
    want(v) { return v.p.ball && v.engine.half(v.p) === 'attack' ? 0.7 : 0; },
    intent() { return {}; },
  },
  zone: {
    cat: 'buff', risk: 0.1,
    why: 'an opponent about to shoot near him, or his team bringing the ball up',
    want(v) {
      const p = v.p, H = v.holder, E = v.engine;
      if (H && !E.sameTeam(H, p) && D2(H.pos, p.pos) <= VISION.radius) return 0.7;
      return p.ball ? 0.45 : 0.2;
    },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'emperor.vision': AI.zone };

// what the driver should fear from an Emperor it has seen (A10's COUNTER contract): his Dribble breaks the man who
// squares up close in front; off the ball his Reach catches the shot of whoever he faces; awakened in your paint he
// takes the ball for sure; near him your shots miss more (Vision)
export const COUNTER = {
  threats(q, seen = {}, ctx = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) out.push({ kind: 'ankle', r: DRIBBLE.range, dir: { x: Math.cos(q.facing), y: Math.sin(q.facing) }, ready: ready('emperor.dribble') });
    else out.push({ kind: 'catch', r: REACH.range, dir: { x: Math.cos(q.facing), y: Math.sin(q.facing) }, ready: ready('emperor.reach') });
    if (seen.awaken && !q.ball) out.push({ kind: 'steal', r: DEFENSE.paintRange, ready: ready('emperor.defense'), live: true });
    if (seen.zone) out.push({ kind: 'miss', r: VISION.radius, chance: VISION.missChance, live: true });
    return out;
  },
};
// EMPEROR's temperament (invented): calm, patient, team-first, takes the certain option
export const PERSONALITY = { risk: 0.35, tilt: 0.1, patience: 0.8, aggression: 0.5, teamwork: 0.75, hold: 0.5 };
export { DRIVE };
