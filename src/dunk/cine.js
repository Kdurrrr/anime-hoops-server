// The cinematic layer for dunks. Everything here is triggered by what physically happened and scaled
// by how impressive it was - an ordinary dunk gets an ordinary response, a contest dunk gets the show.
//
//   C cycles the level:  grounded  (no time tricks: shake and sound only)
//                        subtle    (default: a hit-pause on the slam, an impact pulse, the camera
//                                   leaning to the rim, ball trails, afterimages on big dunks)
//                        full      (+ slow motion around the slam of an exceptional dunk, bigger pulse)
//
// Time: a hit-pause freezes the simulation for a few hundredths of a second on the slam (longer for a
// harder one); slow motion eases in just before an exceptional slam and back out after it. The
// camera never zooms (non-integer zoom would smear the pixel art): it leans and lifts.
import { PPF, HZ, RIM_Z } from '../config.js';
import { line, rect } from '../pixel.js';
import { glow } from '../lighting.js';
import { impressiveness } from './fx.js';

const LEVELS = ['grounded', 'subtle', 'full'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const cine = {
  level: 1,
  pause: 0,            // hit-pause left (real seconds)
  slowK: 1,            // simulation time scale (eased)
  slowAfter: 0,        // slow motion held a moment after an exceptional slam (real seconds)
  pulse: 0, at: null, shockR: 0,      // compositor impact pulse
  flash: 0,            // rim flash (light buffer)
  trail: [], burst: [],
  camK: 0, lastSwing: -9,
};
export const cineLevelName = () => LEVELS[cine.level];
export function cycleCine() { cine.level = (cine.level + 1) % 3; return LEVELS[cine.level]; }

// how impressive the dunk being thrown is going to be (for anticipation: the slow motion has to
// start BEFORE the slam): the same measure the crowd uses afterwards, from the plan + the flight
function expectWow(p, plan) {
  if (plan.wowExpect != null) return plan.wowExpect;
  const apex = p.z + Math.max(0, p.vz) ** 2 / (2 * 32.17);
  plan.wowExpect = impressiveness({ dunk: { tech: plan.tech, rot: plan.rot, spin: plan.rot, height: apex, head: apex + p.d.H, speed: Math.hypot(p.vel.x, p.vel.y), power: plan.power, contest: plan.sel?.sit?.contest || 0 }, scored: true });
  return plan.wowExpect;
}
const dunkPlan = (p) => { const m = p.move?.shot ? p.move.plan : null; return m?.family === 'dunk' ? m : null; };

// once per real frame: the simulation's time scale for this frame (0 = held)
export function cineStep(realDt, ps) {
  ps = Array.isArray(ps) ? ps : [ps];
  cine.pulse = Math.max(0, cine.pulse - realDt * 5);
  cine.flash = Math.max(0, cine.flash - realDt * 6);
  cine.shockR += realDt * 420;
  if (cine.pause > 0) { cine.pause -= realDt; return 0; }
  let target = 1;
  for (const p of ps) {
    const plan = dunkPlan(p);
    if (cine.level === 2 && plan?.slamAt != null && (plan.phase === 'wind' || plan.phase === 'slam')) {
      const toSlam = plan.slamAt - p.time;
      if (expectWow(p, plan) > 1.0 && toSlam < 0.3) target = 0.3;
    }
  }
  if (cine.slowAfter > 0) { cine.slowAfter -= realDt; target = Math.min(target, 0.35); }
  cine.slowK += (target - cine.slowK) * clamp(realDt * (target < cine.slowK ? 14 : 5), 0, 1);
  return cine.slowK;
}

// the slam: freeze a beat, punch the image, flash the iron, rays off the rim
export function cineImpact(e, hoop, p) {
  const k = clamp((e.lb - 120) / 420, 0, 1.4);
  const plan = dunkPlan(p) || p.sc?.last;
  const wow = plan ? expectWow(p, plan) : 0.5;
  cine.burst.push({ x: hoop.x, y: hoop.y, z: RIM_Z, life: 0.2, max: 0.2, n: Math.round(6 + 6 * k + 6 * clamp(wow - 0.6, 0, 1)), len: 1.2 + 1.4 * k, a0: Math.random() * 6.28 });
  if (cine.level === 0) return;
  cine.pause = (0.03 + 0.05 * Math.min(1, k)) * (cine.level === 2 ? 1.3 : 1);
  cine.pulse = clamp(0.3 + 0.35 * k + 0.3 * clamp(wow - 0.7, 0, 1), 0, 1) * (cine.level === 2 ? 1 : 0.65);
  cine.at = { x: hoop.x, y: hoop.y, z: RIM_Z }; cine.shockR = 0; cine.flash = 0.6 + 0.4 * Math.min(1, k);
  if (cine.level === 2 && wow > 1.0) cine.slowAfter = 0.35;
}

// per simulation frame: trails off a fast-moving ball, afterimages on a big dunk, swing whooshes
export function cineTrack(ps, dt, onSwing) {
  for (const list of [cine.trail, cine.burst]) for (let i = list.length - 1; i >= 0; i--) { list[i].life -= dt; if (list[i].life <= 0) list.splice(i, 1); }
  for (const p of Array.isArray(ps) ? ps : [ps]) trackOne(p, onSwing);
}
function trackOne(p, onSwing) {
  const plan = dunkPlan(p), b = p.ball;
  p.ghostForce = false;
  if (!plan || !b || p.grounded || (plan.phase !== 'wind' && plan.phase !== 'slam' && plan.phase !== 'rise')) return;
  // the ball's own speed (relative to the body flying with it)
  const rv = Math.hypot(b.vx - p.vel.x, b.vy - p.vel.y, b.vz - p.vz);
  if (cine.level > 0 && rv > 12) cine.trail.push({ x: b.x, y: b.y, z: b.z, life: 0.14, max: 0.14, w: rv > 26 ? 2 : 1 });
  if (cine.trail.length > 60) cine.trail.shift();
  // a whoosh as the arm whips through (pitched by the swing speed), at most every 0.18 s
  if (rv > 22 && p.time - cine.lastSwing > 0.18) { cine.lastSwing = p.time; onSwing?.(p, rv); }
  // afterimages: big dunks (subtle), most dunks (full)
  if (plan.tech && cine.level > 0) p.ghostForce = expectWow(p, plan) > (cine.level === 2 ? 0.7 : 1.0);
}

// the camera: lean toward the rim while a dunk is in the air and lift with the athlete (no zoom)
export function cineFocus(focus, p, hoop, dt) {
  const plan = dunkPlan(p);
  const on = plan && !p.grounded && plan.phase !== 'after' ? 1 : plan?.phase === 'hang' ? 1 : 0;
  cine.camK += (on - cine.camK) * Math.min(1, dt * (on ? 4 : 2));
  if (cine.camK < 0.01 || !hoop) return focus;
  const lean = (cine.level === 0 ? 0.15 : 0.35) * cine.camK;
  return { x: focus.x + (hoop.x - focus.x) * lean, y: focus.y + (hoop.y - focus.y) * lean - p.z * HZ * 0.55 * cine.camK };
}

// the compositor's impact pulse, in drawing-buffer pixels (GL's y runs up)
export function cinePulse(cam, H) {
  if (!cine.at || cine.pulse <= 0.001) return { k: 0, x: 0, y: 0, r: 0 };
  const sx = cine.at.x * PPF - cam.x, sy = (cine.at.y - cine.at.z * HZ) * PPF - cam.y;
  return { k: cine.pulse, x: sx, y: H - sy, r: cine.shockR };
}

// world-space drawing (camera transform set): ball trails, rays off the rim; the flash in the light buffer
export function drawCine(ctx, lctx) {
  for (const s of cine.trail) {
    const u = s.life / s.max;
    ctx.globalAlpha = 0.55 * u;
    const x = s.x * PPF, y = (s.y - s.z * HZ) * PPF;
    rect(ctx, Math.round(x - s.w / 2), Math.round(y - s.w / 2), s.w, s.w, u > 0.6 ? '#fff4d6' : '#ffb35c');
  }
  for (const b of cine.burst) {
    const u = 1 - b.life / b.max, cx = b.x * PPF, cy = (b.y - b.z * HZ) * PPF;
    ctx.globalAlpha = 0.75 * (1 - u);
    for (let i = 0; i < b.n; i++) {
      const a = b.a0 + (i / b.n) * Math.PI * 2, r0 = (0.9 + u * b.len) * PPF, r1 = r0 + (0.5 + 0.6 * (1 - u)) * PPF;
      line(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.6, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.6, '#fff4d6', 1);
    }
  }
  ctx.globalAlpha = 1;
  if (cine.flash > 0.02 && cine.at) glow(lctx, cine.at.x * PPF, (cine.at.y - cine.at.z * HZ) * PPF, 26 + 20 * cine.flash, [255, 214, 150], 0.55 * cine.flash);
}
