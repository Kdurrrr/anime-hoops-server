// Movement (A3; directive 07 §6, docs/anime/play-move.md): arcade speeds from parity for everyone, diagonals no faster,
// near-instant starts and stops, aim separate from movement (back-pedal while aiming at the basket), every action
// phase's movement mode obeyed (locked, slow, scripted - the stick can't override it), dash and blink.
//   node tools/anime-test.mjs play-move
import { makeSim } from './harness.js';
import { registerAction, unregisterAction } from '../play/actions.js';
import { PROT, PROT_KIND, STEAL_OUT } from '../play/contracts.js';
import { P } from '../parity/index.js';
import { MOD_ID } from '../play/move.js';
import { SUBSTEP } from '../sim.js';

const NO_STOP = { stopAtOver: false };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-9, Math.abs(b));
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// a practice sim: `you` (the ball) driven by `brain` (fn(t, p, world) -> input); everyone else added by the test
const practice = (brain = 'idle', extra = {}) => makeSim({ seed: 7, mode: 'practice', you: { brain, ...extra }, play: true });
async function withSim(opts, fn) { const sim = await opts; try { return await fn(sim); } finally { sim.dispose(); } }
async function withActions(defs, fn) {
  for (const d of defs) registerAction({ requires: { live: false }, ...d });
  try { return await fn(); } finally { for (const d of defs) unregisterAction(d.id); }
}
const place = (p, x, y) => { p.pos.x = x; p.pos.y = y; p.vel.x = 0; p.vel.y = 0; for (const f of p.feet || []) { f.x = x; f.y = y; } };
// metres over `secs` after `warm` seconds of the same input
function speedOver(sim, p, warm, secs) {
  sim.run(warm, null, NO_STOP);
  const x0 = p.pos.x, y0 = p.pos.y;
  sim.run(secs, null, NO_STOP);
  return Math.hypot(p.pos.x - x0, p.pos.y - y0) / secs;
}

export const tests = {
  // every state's speed is the parity value (+-2%): off-ball run, on-ball run, sprint both ways, walk; a diagonal
  // stick is no faster than a straight one; two different athlete profiles move the same (no attributes)
  async speedsByState() {
    const cases = [
      ['run', false, { dir: { x: 1, y: 0 } }, () => P('move.run')],
      ['sprint', false, { dir: { x: 1, y: 0 }, sprint: true }, () => P('move.run') * P('move.sprintMul')],
      ['walk', false, { dir: { x: 1, y: 0 }, walk: true }, () => P('move.walk')],
      ['diagonal', false, { dir: { x: 1, y: 1 } }, () => P('move.run')],
      ['diagonalSprint', false, { dir: { x: -1, y: 1 }, sprint: true }, () => P('move.run') * P('move.sprintMul')],
      ['ballRun', true, { dir: { x: 1, y: 0 } }, () => P('move.ballRun')],
      ['ballSprint', true, { dir: { x: 1, y: 0 }, sprint: true }, () => P('move.ballRun') * P('move.sprintMul')],
    ];
    const got = {};
    for (const [name, ball, inp, want] of cases) {
      got[name] = await withSim(practice(), async (sim) => {
        let p = sim.you;
        if (!ball) { p = sim.add({ name: 'M', brain: () => inp, ball: false }); }
        else sim.you.ctrl.script = () => inp;
        place(p, 95, 85);
        const v = speedOver(sim, p, 0.4, 1);
        return { v: r4(v), want: r4(want()), ok: rel(v, want()) <= 0.02 && (!ball || !!p.ball), errors: sim.play.errors.length };
      });
    }
    // two profiles, same speed
    const profiles = await withSim(practice(), async (sim) => {
      const a = sim.add({ name: 'A', brain: () => ({ dir: { x: 1, y: 0 } }), ball: false, y: 75, x: 90 });
      const b = sim.add({ name: 'B', brain: () => ({ dir: { x: 1, y: 0 } }), ball: false, y: 100, x: 90, profile: 'you' });
      place(a, 90, 75); place(b, 90, 100);
      sim.run(0.4, null, NO_STOP);
      const xa = a.pos.x, xb = b.pos.x;
      sim.run(1, null, NO_STOP);
      return { a: r4(a.pos.x - xa), b: r4(b.pos.x - xb), base: [r4(a.ath.base.runSpeed), r4(b.ath.base.runSpeed)] };
    });
    const ok = Object.values(got).every((g) => g.ok && !g.errors) && near(profiles.a, profiles.b, 0.02 * profiles.a) && near(profiles.a, P('move.run'), 0.02 * P('move.run'));
    return { ok, got, profiles };
  },

  // arcade response: from a stand to 95% of run speed, and from run speed to a stop, inside about one parity
  // accel / decel time (the stage steers the velocity, not the rig's grip)
  async startStopResponse() {
    return withSim(practice(), async (sim) => {
      let go = false;
      const p = sim.add({ name: 'M', brain: () => (go ? { dir: { x: 1, y: 0 } } : {}), ball: false });
      place(p, 90, 85);
      sim.run(0.3, null, NO_STOP);
      go = true;
      const t0 = sim.play.now(); let tTop = null;
      sim.run(0.5, (s) => { if (tTop == null && Math.hypot(p.vel.x, p.vel.y) >= 0.95 * P('move.run')) tTop = s.play.now() - t0; }, NO_STOP);
      go = false;
      const t1 = sim.play.now(); let tStop = null;
      sim.run(0.5, (s) => { if (tStop == null && Math.hypot(p.vel.x, p.vel.y) <= 0.05 * P('move.run')) tStop = s.play.now() - t1; }, NO_STOP);
      const upMax = P('move.run') / P('move.accel') + 2 / 60, downMax = P('move.run') / P('move.decel') + 2 / 60;
      const ok = tTop != null && tTop <= upMax && tStop != null && tStop <= downMax;
      return { ok, tTop: tTop && r4(tTop), upMax: r4(upMax), tStop: tStop && r4(tStop), downMax: r4(downMax) };
    });
  },

  // aim is not movement: aiming at the basket (the mouse) while running away from it back-pedals at parity speed with
  // the body facing the aim; strafing across it keeps the facing too; without an aim the body faces the run
  async aimSeparateFromMovement() {
    const run = async (dir, mouse) => withSim(practice(), async (sim) => {
      const p = sim.add({ name: 'M', brain: () => ({ dir }), ball: false });
      place(p, 110, 91);
      const target = { x: 150, y: 91 };
      if (mouse) sim.play.input.setHuman(p, () => ({ mouse: { x: target.x, y: target.y, t: sim.play.now() } }));
      const v = speedOver(sim, p, 0.4, 1);
      const aim = sim.play.input.aim(p), vAng = Math.atan2(p.vel.y, p.vel.x);
      // (the rig opens the hips toward a sideways run; the chest - torsoAng - stays on the aim)
      return { v: r4(v), facing: r4(p.facing), aim: r4(aim.ang), src: aim.src, faceErr: r4(Math.abs(angDiff(p.torsoAng, aim.ang))), runErr: r4(Math.abs(angDiff(p.facing, vAng))) };
    });
    const back = await run({ x: -1, y: 0 }, true), side = await run({ x: 0, y: 1 }, true), free = await run({ x: -1, y: 0 }, false);
    const ok = back.src === 'mouse' && rel(back.v, P('move.run') * P('move.backMul')) <= 0.02 && back.faceErr < 0.15
      && rel(side.v, P('move.run') * P('move.sideMul')) <= 0.02 && side.faceErr < 0.15
      && free.src !== 'mouse' && free.runErr < 0.15 && rel(free.v, P('move.run')) <= 0.02;
    return { ok, back, side, free };
  },

  // every action phase's movement mode: locked stands still against the stick, slow:0.5 halves the speed, scripted
  // follows the action's own velocity and ignores the stick (a fade's drift); free returns as the action ends
  async actionMovementModes() {
    return withActions([
      { id: 't.lock', phases: [['a', 0.6]], move: { a: 'locked' } },
      { id: 't.slow', phases: [['a', 1.2]], move: { a: 'slow:0.5' } },
      { id: 't.script', phases: [['a', 1.2]], move: { a: 'scripted' } },
    ], () => withSim(practice(), async (sim) => {
      const p = sim.add({ name: 'M', brain: () => ({ dir: { x: 1, y: 0 } }), ball: false });
      const out = {};
      place(p, 80, 85);
      sim.play.actions.start(p, 't.lock');
      { const x0 = p.pos.x; sim.run(0.5, null, NO_STOP); out.locked = r4(p.pos.x - x0); }
      sim.run(0.2, null, NO_STOP);                          // lock over: free again
      out.freeV = r4(speedOver(sim, p, 0.2, 0.5));
      sim.play.actions.start(p, 't.slow');
      out.slowV = r4(speedOver(sim, p, 0.2, 0.8));
      sim.run(0.3, null, NO_STOP);
      place(p, 100, 85);
      sim.play.move.script(p, { vx: 0, vy: 6 });
      sim.play.actions.start(p, 't.script');
      { const x0 = p.pos.x, y0 = p.pos.y; sim.run(0.2, null, NO_STOP); const x1 = p.pos.x, y1 = p.pos.y; sim.run(0.8, null, NO_STOP); out.scripted = { dx: r4(p.pos.x - x1), dy: r4(p.pos.y - y1), vy: r4((p.pos.y - y1) / 0.8) }; void x0; void y0; }
      sim.play.move.script(p, null);
      const ok = Math.abs(out.locked) < 0.05 && rel(out.freeV, P('move.run')) <= 0.02 && rel(out.slowV, 0.5 * P('move.run')) <= 0.03
        && Math.abs(out.scripted.dx) < 0.1 && rel(out.scripted.vy, 6) <= 0.03;
      return { ok, ...out };
    }));
  },

  // dash: a scripted burst (the engine drive) of the asked distance (+-5%), the stick ignored, facing kept on the aim,
  // its declared protection open only while it runs; blink jumps the body (and the ball) to a spot
  async dashAndBlink() {
    return withSim(practice(), async (sim) => {
      const p = sim.you;
      sim.you.ctrl.script = () => ({ dir: { x: 0, y: 1 } });          // the stick pushes sideways the whole time
      place(p, 100, 91);
      sim.run(0.3, null, NO_STOP);
      const foe = sim.add({ name: 'F', x: 130, y: 91, brain: 'idle', ball: false });
      place(p, 100, 91);
      const x0 = p.pos.x, y0 = p.pos.y, aim0 = sim.play.input.aim(p).ang;
      const r = sim.play.move.dash(p, { dir: { x: -1, y: 0 }, dist: 10, speed: 25, face: 'aim', protect: [{ cat: PROT.STEAL, kind: PROT_KIND.DRIBBLE }] });
      const mid = []; let ended = null;
      sim.run(0.6, (s) => {
        const d = s.play.move.driving(p);
        if (d) mid.push({ out: s.play.protect.stealOutcome(foe, p).out, faceErr: Math.abs(angDiff(p.facing, s.play.input.aim(p).ang)) });
        else if (ended == null) ended = { x: p.pos.x, y: p.pos.y, t: s.play.now() };
      }, NO_STOP);
      const moved = ended ? Math.hypot(ended.x - x0, ended.y - y0) : null, side = ended ? Math.abs(ended.y - y0) : null;
      const after = sim.play.protect.stealOutcome(foe, p).out;
      // blink
      const b = sim.play.move.blink(p, { x: 120, y: 80 });
      const blinkOk = b.ok && near(p.pos.x, 120, 0.3) && near(p.pos.y, 80, 0.3) && !!p.ball && Math.hypot(p.ball.x - p.pos.x, p.ball.y - p.pos.y) < 4;
      const ok = r.ok && moved != null && rel(moved, 10) <= 0.05 && side < 0.5 && mid.length > 0 && mid.every((m) => m.out === STEAL_OUT.ANKLE && m.faceErr < 0.2)
        && after === STEAL_OUT.OPEN && blinkOk && !!p.ball && sim.play.integrity.twoHolders === 0;
      return { ok, moved: moved && r4(moved), side: side && r4(side), T: r.T, frames: mid.length, protectedAll: mid.every((m) => m.out === STEAL_OUT.ANKLE), after, blinkOk, aim0: r4(aim0) };
    });
  },

  // the play layer's movement is its own: the athlete modifier is on while play runs and gone after dispose (the
  // profile's own speed comes back); the stage and the filter are removed
  async cleanUp() {
    const sim = await practice();
    const p = sim.add({ name: 'M', brain: () => ({ dir: { x: 1, y: 0 } }), ball: false });
    sim.run(0.2, null, NO_STOP);
    const on = { mod: p.ath.mods.some((m) => m.id === MOD_ID), run: r4(p.d.runSpeed), base: r4(p.ath.base.runSpeed) };
    const stages = sim.world.stages.length;
    sim.dispose();
    const off = { mod: p.ath.mods.some((m) => m.id === MOD_ID), run: r4(p.d.runSpeed), stagesGone: stages - sim.world.stages.length };
    const ok = on.mod && near(on.run, P('move.run'), 1e-6) && !off.mod && near(off.run, on.base, 1e-6) && off.stagesGone >= 3;
    return { ok, on, off };
  },
};
void SUBSTEP;
