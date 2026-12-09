// Defensive responsibilities (realism-02, spec 02 section 6): what a defender is FOR, independent of who
// is choosing for them (the AI brain, the K assist, a future coach). One-on-one has one responsibility -
// the ball - and the brain handles it in full (ai/brain.js defend, ai/defense/contain.js); team play
// will hand every defender one of these and read a target back. Built now so a 2v2..5v5 can assign
// defense without rewriting it; tested in a small controlled scenario (devtest-defense.js, test 20).
//
//   ball      guard the ball handler: the containment spot (contain.js)
//   man       guard a player away from the ball: between them and the rim, sagging toward the ball by
//             how far they are from it and by this defender's help reading
//   shooter   the same, but tight - a shooter who must not get a clean look (no sag)
//   deny      in the passing lane between the ball and the man
//   paint     protect the rim: a spot in front of the basket on the ball's side; step up to meet a drive
//             only once it enters help range (by this defender's help reading and the ball's speed)
//   boxOut    find the assigned man when a shot goes up and get between them and the rim
// A target is a place, a facing, a reason and how urgent it is; the physical body still does the moving
// (arrive in contain.js), with every limit it always had.
import { containSpot, arrive } from '../ai/defense/contain.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
export const RESPONSIBILITIES = ['ball', 'man', 'shooter', 'deny', 'paint', 'boxOut'];

export function assign(p, resp) { p.defAssign = { kind: 'ball', ...resp }; return p.defAssign; }

// where this defender should be for its responsibility (ctx: { hoop, ball: {x,y} or the handler, handler })
export function assignmentTarget(p, resp, ctx) {
  const hp = ctx.hoop, ballAt = ctx.handler?.pos || ctx.ball, help = p.d.def?.help ?? 0.6;
  const faceBall = ballAt ? Math.atan2(ballAt.y - p.pos.y, ballAt.x - p.pos.x) : null;
  if (resp.kind === 'ball' && ctx.handler) {
    const spot = containSpot(p, { pos: ctx.handler.pos, vel: ctx.handler.vel, ball: ctx.handler.ball }, hp, null, {});
    return { ...spot, faceAt: Math.atan2(ctx.handler.pos.y - p.pos.y, ctx.handler.pos.x - p.pos.x), why: `on the ball (gap ${spot.gap.toFixed(1)})`, urgent: false };
  }
  if ((resp.kind === 'man' || resp.kind === 'shooter' || resp.kind === 'boxOut') && resp.man) {
    const M = resp.man.pos, u = unit(hp.x - M.x, hp.y - M.y), D = Math.hypot(hp.x - M.x, hp.y - M.y);
    const toBall = ballAt ? Math.hypot(ballAt.x - M.x, ballAt.y - M.y) : 0;
    // one pass away: stay closer; farther from the ball, sag toward it (help) - a shooter gets no sag
    const sag = resp.kind === 'shooter' ? 0 : clamp((toBall - 10) / 25, 0, 0.45) * (0.5 + 0.8 * help);
    const off = resp.kind === 'boxOut' ? 1.6 : resp.kind === 'shooter' ? 2.8 : Math.min(D * 0.35, 6);
    let T = { x: M.x + u.x * off, y: M.y + u.y * off };
    if (ballAt && sag > 0) T = { x: T.x + (ballAt.x - T.x) * sag, y: T.y + (ballAt.y - T.y) * sag };
    return { x: T.x, y: T.y, faceAt: resp.kind === 'boxOut' ? Math.atan2(p.pos.y - M.y, p.pos.x - M.x) : faceBall, why: `${resp.kind} (sag ${sag.toFixed(2)})`, urgent: resp.kind === 'boxOut' };
  }
  if (resp.kind === 'deny' && resp.man && ballAt) {
    const M = resp.man.pos, k = 0.35;
    return { x: M.x + (ballAt.x - M.x) * k, y: M.y + (ballAt.y - M.y) * k, faceAt: faceBall, why: 'deny the lane', urgent: false };
  }
  if (resp.kind === 'paint' && ballAt) {
    // in front of the rim on the ball's side; a drive that gets close enough (a good helper reads it
    // earlier, a fast one sooner) pulls the protector up to meet it at the edge of the restricted area
    const u = unit(ballAt.x - hp.x, ballAt.y - hp.y), D = Math.hypot(ballAt.x - hp.x, ballAt.y - hp.y);
    const v = ctx.handler?.vel || { x: 0, y: 0 }, closing = -(v.x * u.x + v.y * u.y);
    const helpR = 11 + 5 * help + clamp(closing, 0, 18) * 0.25;
    const stepUp = D < helpR ? clamp((helpR - D) / 6, 0, 1) : 0;
    const k = 4 + stepUp * Math.max(0, Math.min(D - 2.5, 8) - 4);
    return { x: hp.x + u.x * k, y: hp.y + u.y * k, faceAt: faceBall, why: stepUp > 0 ? `help: step up (${D.toFixed(0)} ft)` : 'protect the rim', urgent: stepUp > 0.5, stepUp };
  }
  return { x: p.pos.x, y: p.pos.y, faceAt: faceBall, why: 'no responsibility', urgent: false };
}

// an input for this defender's responsibility (the same input any controller gives: the body does the rest)
export function assignmentInput(p, resp, ctx) {
  const T = assignmentTarget(p, resp, ctx);
  const mv = arrive(p, T, { faceAt: T.faceAt, sprintOk: !!T.urgent, slack: 0.3 });
  return { ...mv, moves: [], arrows: [], def: { handler: ctx.handler ? { x: ctx.handler.pos.x, y: ctx.handler.pos.y } : null, ball: null, handsUp: 0, onBall: resp.kind === 'ball', boxOut: resp.kind === 'boxOut' && resp.man ? { x: resp.man.pos.x, y: resp.man.pos.y } : undefined }, why: T.why };
}
