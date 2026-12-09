// Shot techniques as PARAMETERS of the one universal shot (gather -> load -> takeoff -> air ->
// release -> follow-through -> landing). A technique says how hard to brake during the gather,
// whether a hop creates the space, how much momentum the takeoff keeps or adds, how the legs and
// torso ride in the air, and how it lands. The athlete's capabilities and form scale all of it;
// distance scales the effort (deeper load, earlier release, lower set point when it gets far).
import { clamp, lerp } from '../mathx.js';

// (provisional shape constants, per technique)
const JUMPERS = {
  set: { brake: 0, keep: 0.2, power: 0.66, prep: 1.0, tuck: 0.12 },
  pullUp: { brake: 0, keep: 0.32, power: 0.72, prep: 0.92, tuck: 0.18 },
  moving: { brake: 1, keep: 0.82, power: 0.62, prep: 0.95, tuck: 0.1 },
  fade: { brake: 0.6, keep: 0.6, power: 0.78, prep: 1.0, tuck: 0 },
  stepback: { brake: 0, keep: 0.15, power: 0.7, prep: 1.05, tuck: 0.2, hop: 'back' },
  sideStep: { brake: 0, keep: 0.2, power: 0.68, prep: 1.0, tuck: 0.18, hop: 'side' },
  turnaround: { brake: 0, keep: 0.25, power: 0.72, prep: 1.12, tuck: 0.15, pivot: true },
  air: { brake: 1, keep: 1, power: 0, prep: 0.8, tuck: 0.1 },
};

export function planShot(sel, ctx, p) {
  const d = p.d, sh = d.shot, form = d.form, T = sh.tech[sel.tech] || sh.tech.set, J = JUMPERS[sel.tech] || JUMPERS.set;
  const effort = clamp(ctx.D / sh.range, 0, 1.4);
  const far = Math.max(0, effort - 0.6);
  const dip01 = (form.dip + 1) / 2;
  const prep = sh.prep * T.prep * J.prep;
  const plan = {
    tech: sel.tech, why: sel.why, cands: sel.cands, ctx,
    hoop: ctx.hoop, hand: d.hand, effort, prep,
    brake: J.brake, keep: J.keep, hop: J.hop || null,
    recentMove: ctx.recent && ctx.recentAgo < 0.9 ? ctx.recent : null,
    // gather: bring the ball into the pocket (a deeper dip takes a moment longer)
    gatherT: clamp(0.1 * prep * (1 + 0.3 * dip01), 0.05, 0.35),
    // legs: long shots load deeper and jump a little less (the legs go into the ball instead)
    crouchLoad: clamp(0.42 + 0.32 * effort * effort + 0.12 * dip01, 0.35, 0.85),
    power: clamp(J.power - 0.14 * far, 0.4, 0.95),
    loadT: d.loadTime * (0.75 + 0.4 * Math.min(1, effort)) * (1 + 0.2 * dip01) * Math.sqrt(T.prep),
    // release moment (fraction of the time to the top of the jump): on the way up for long shots
    timingFrac: clamp(0.82 + 0.17 * form.timing - 0.3 * far, 0.45, 1.05),
    oneMotion: form.motion > 0.25,
    // set point above the top of the head (ft); far shots drop toward a push
    setUp: (lerp(0.3, 0.9, (form.setPoint + 1) / 2) - 0.35 * far) * d.armScale,
    relElev: ((lerp(70, 56, Math.min(1, effort)) + 4 * form.setPoint) * Math.PI) / 180,
    extT: clamp(0.085 * sh.prep, 0.05, 0.13),
    followT: 0.45 + 0.3 * form.follow,
    lean: 0, fadeAmt: 0, air: { tuck: J.tuck * (1 + 0.5 * far), reach: 0.86 - 0.3 * J.tuck }, landFirst: null,
    demand: T.demand,
  };
  // a fade: the takeoff pushes back, the chest leans back over the hips, the legs either kick out
  // (one-leg fade, the kicking leg on the shooting side, toes toward the rim) or ride together
  if (sel.tech === 'fade' || (sel.tech === 'turnaround' && (sel.fade || ctx.vA < -1.5 || (form.favoredShot?.fade || 0) > 0.3))) {
    const away = Math.max(0, -ctx.vA);
    // (asked for with S at K from a standstill: a full fade, not the token one a still body would give)
    plan.fadeAmt = clamp(0.4 + away / 8 + (sel.fade ? Math.max(0, 0.35 - away / 8) : 0), 0.4, 1);
    plan.pushBack = Math.max(0, sh.fadePush * plan.fadeAmt - away * 0.4);
    // (S with A or D held too: the fade drifts that way)
    if (sel.side) { const k = 0.6 * sh.fadePush * plan.fadeAmt; plan.pushSide = { x: ctx.perp.x * sel.side * k, y: ctx.perp.y * sel.side * k }; }
    plan.lean = -0.26 * plan.fadeAmt;
    const kick = form.legKick * plan.fadeAmt;
    plan.air = { kick: { side: plan.hand, amt: kick }, tuck: (1 - form.legKick) * 0.4 * plan.fadeAmt, reach: 0.8 };
    if (kick > 0.35) plan.landFirst = -plan.hand;
    plan.keep = Math.max(plan.keep, 0.6);
  }
  if (sel.tech === 'pullUp') plan.lean = 0.05 + 0.06 * Math.max(0, form.drift);
  if (sel.tech === 'turnaround') {
    const turn = Math.sign(ctx.faceOff) || 1;   // faceOff = facing - toRim: turn the other way
    plan.pivotSide = -turn;
  }
  if (plan.hop) {
    const dir = plan.hop === 'back' ? { x: -ctx.u.x, y: -ctx.u.y } : (() => { const sgn = sel.side || Math.sign(ctx.vL) || -ctx.hand; return { x: ctx.perp.x * sgn, y: ctx.perp.y * sgn }; })();
    plan.hopPush = { x: dir.x * sh.hopPush, y: dir.y * sh.hopPush };
  }
  // the earliest this athlete can release it cleanly (anything quicker is rushed)
  plan.minPrep = (plan.hop ? 0.12 : plan.gatherT) + plan.loadT + 0.12 * prep;
  return plan;
}
