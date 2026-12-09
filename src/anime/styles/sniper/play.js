// SNIPER through the play layer (directive 07 §21.3, §22; docs/anime/sniper.md §8). Used only when the play layer is
// on (makeSim({ play: true }), anime.html?play=1): with it off, index.js keeps the old path (engine.launchExact) and
// nothing here is created.
//
// A Sniper shot is the universal shot with extensions:
//   - it occupies the play action slot ('ability:<id>', play.actions.occupy) for its whole run, so the matrix, the
//     movement modes and the protection windows apply to it: aim (the ability's anticipation) -> prep (on the floor)
//     -> rise (takeoff to release) -> follow;
//   - the ball leaves through the play layer's own launch (play/shoot.js launch -> play.ball.release): no 64 deg cap,
//     the arc solved to the rim centre in the shot's own flight time (Perfect Arc ~3.25 s, the video's); guaranteed
//     (no aim or range roll) where the ability says so;
//   - each kind declares its block windows (blockableNow below, fed to play.block.addSource): the held ball in the
//     listed phases, the free ball for blockFlight s after the release. No Sniper shot is unblockable; Full Court is
//     protected (PROT.BLOCK / BLOCK_ABILITY / STEAL i-frames) in its anticipation and prep, then blockable in its rise.
// Randomness: none (a guaranteed shot rolls nothing).
import { ABILITY_PREFIX } from '../../play/contracts.js';
import { launch, rimOf, airborne, faceBody, steady, flightTime, solveFlight } from '../../play/shoot.js';
import { P } from '../../parity/index.js';
import { G } from '../../../mathx.js';
import { CFG } from './config.js';

// the play layer this Styles layer runs with (null = the old path). The lead attaches it as layer.play.
export const playOf = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };
export const slotId = (abId) => ABILITY_PREFIX + abId;

const INST = new WeakMap();                    // play -> { shots: Map<p, S>, ... }
let seq = 0;

// per play layer, made on first use: the stage that runs the shots (after the play stage), the block source, the
// hold filter (the ball stays in the hands from the aim to the release)
function inst(play) {
  let I = INST.get(play);
  if (I) return I;
  I = { shots: new Map() };
  INST.set(play, I);
  const world = play.world;
  I.stage = (w, h) => {
    if (play.disposed) { const i = world.stages.indexOf(I.stage); if (i >= 0) world.stages.splice(i, 1); return; }
    for (const S of [...I.shots.values()]) { try { tick(S, h); } catch (e) { play.report(e, `sniper ${S.kind}`); abort(S, 'error'); } }
  };
  world.stages.push(I.stage);
  I.offSource = play.block?.addSource?.(() => {
    const out = [];
    for (const S of I.shots.values()) { const b = blockable(S); if (b) out.push(b); }
    return out;
  }) || null;
  I.offFilter = play.input.addFilter((p, inp) => { const S = I.shots.get(p); return S && !S.released && !S.done && p.ball ? { ...inp, hold: true } : inp; });
  return I;
}

const phaseOf = (S) => (S.run && !S.run.done ? S.run.phases[S.run.i]?.[0] ?? null : null);
const phaseIdx = (S) => (S.run && !S.run.done ? S.run.i : -1);

// what a blocker can touch of this shot right now (the shape of play.shoot.blockableNow, for block.addSource)
function blockable(S) {
  if (S.done) return null;
  const p = S.p, sp = S.spec;
  if (!S.released) {
    if (!p.ball || !sp.blockable.includes(phaseOf(S))) return null;
    return { ball: p.ball, by: p, kind: 'shot', held: true, mul: 1, ability: S.abId, phase: phaseOf(S) };
  }
  const b = S.ball;
  if (!b || !sp.blockFlight || S.play.now() - S.tRel > sp.blockFlight + 1e-9) return null;
  if (b.heldBy || b.shot?.judged || !S.play.world.balls.includes(b)) return null;
  return { ball: b, by: p, kind: 'shot', held: false, mul: 1, ability: S.abId, phase: 'flight' };
}
// the Sniper's own shot that a blocker could touch now, or null (tests, overlays, the AI)
export function blockableNow(play, p) { const S = INST.get(play)?.shots.get(p); return S ? blockable(S) : null; }
export function shotOf(play, p) { const S = INST.get(play)?.shots.get(p); return S && !S.done ? S : null; }

// the shot's timeline and windows (config.js CFG.play[kind]); k = the speed-up (mastery, Awakening)
function specOf(kind, p, k) {
  const C = CFG.play[kind];
  const prep = (C.prep === 'parity' ? P('shoot.prep', p) : C.prep) * k;
  const rise = (C.rise === 'parity' ? P('shoot.release', p) : C.rise) * k;
  const follow = C.follow === 'parity' ? P('shoot.follow', p) : C.follow;
  return { ...C, prep, rise, follow, air: C.air ?? true };
}
const declare = (list) => (list || []).map(([cat, kind, phase]) => ({ cat, kind, phase }));

// Take the slot: the ability's anticipation ('aim', held open until go()), then the shot. -> { ok, reason, S }
export function startShot(ctx, play, kind, { k = 1, hoop, onJudged = null, onLost = null } = {}) {
  const p = ctx.p, abId = ctx.ab.id, I = inst(play);
  const sp = specOf(kind, p, k);
  const old = I.shots.get(p);
  if (old && !old.done && !old.released) return { ok: false, reason: 'shooting' };
  const phases = [['aim', CFG.play.aimHold], ['prep', sp.prep], ['rise', sp.rise], ['follow', sp.follow]];
  const r = play.actions.occupy(p, abId, { phases, protect: declare(sp.protect), move: { aim: sp.aimMove || 'locked', prep: 'locked', rise: 'scripted', follow: 'locked' } });
  if (!r.ok) return { ok: false, reason: r.reason || 'busy' };
  if (old) finish(old);
  const S = { id: ++seq, p, play, layer: ctx.layer, kind, abId, spec: sp, k, hoop, run: r.run, go: false, took: false, released: false, rec: null, ball: null, tRel: null, done: false, fc: false, onJudged, onLost, aim: null };
  I.shots.set(p, S);
  return { ok: true, S };
}
// the ability resolved: the anticipation ends now (the run moves into prep at its next step)
export function go(S) {
  if (!S || S.done) return { ok: false, reason: 'aborted' };
  if (S.run.done) { abort(S, 'interrupted'); return { ok: false, reason: 'interrupted' }; }
  S.go = true;
  if (phaseOf(S) === 'aim') {
    S.run.phaseT = Math.max(S.run.phaseT, S.run.phases[0][1]);
    // the anticipation's windows were opened for its ceiling (aimHold): they end with it, now (prep opens its own)
    const src = `run#${S.run.seq}`;
    for (const w of S.play.protect.list(S.p)) if (w.source === src) S.play.protect.close(S.p, w.id, 'aim end');
  }
  return { ok: true };
}
// the ability ended before it resolved (cancelled, stunned, the ball lost): give the slot back, nothing flies
export function abort(S, why) {
  if (!S || S.done) return;
  if (!S.released) { S.play.actions.release(S.p, S.abId, why); S.play.move?.script?.(S.p, null); }
  if (!S.released) S.onLost?.(S.p, why, S.layer);
  finish(S, why);
}
function finish(S) {  // (the shot is over for the Style: judged, lost or replaced)
  if (S.done) return;
  S.done = true;
  if (S.fc) { S.layer.engine.popFullCourt(S.fc); S.fc = false; }
  const I = INST.get(S.play);
  if (I && I.shots.get(S.p) === S) I.shots.delete(S.p);
}

function aimAt(S) { const c = rimOf(S.hoop), p = S.p; return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); }

function tick(S, h) {
  if (S.done) return;
  const p = S.p, play = S.play;
  if (!S.released) {
    if (!play.world.athletes.includes(p)) return abort(S, 'gone');
    if (!p.ball) { const m = play.ball?.state?.().mark; return abort(S, m?.why === 'block' ? 'blocked' : m?.why === 'deflect' ? 'deflected' : 'lost'); }
    if (S.run.done) return abort(S, 'interrupted');
    if (p.down || play.layer.status?.noControl?.(p)) return abort(S, 'interrupted');
    const i = phaseIdx(S);
    if (i >= 1 && !S.go) return abort(S, 'no resolve');
    if (i >= 1) faceBody(p, aimAt(S));
    if (i >= 2 && !S.took) takeoff(S);
    if (i >= 2) {
      steady(p);
      p.vel.x = 0; p.vel.y = 0;
      play.move?.script?.(p, { vx: 0, vy: 0, face: 'aim' });
    }
    if (i >= 3 && !S.released) release(S);
    return;
  }
  // in the air: the world's one judgment of the ball
  const rec = S.rec;
  if (rec?.judged) {
    const made = !!rec.scored;
    S.onJudged?.(p, made, rec, S.layer);
    S.layer.bus.emit('sniper:judged', { who: p, kind: S.kind, made, ball: S.ball, rec });
    return finish(S);
  }
  if (play.now() - S.tRel > S.spec.flightMax) { S.onLost?.(p, 'no judgment', S.layer); finish(S); }
}

function takeoff(S) {
  const p = S.p;
  S.took = true;
  if (S.spec.air && p.grounded !== false) airborne(p, (G * (S.spec.rise + P('shoot.follow', p))) / 2);
}

// the launch that really takes `tau` s to come down through the rim: solveFlight aims its vertical speed without drag,
// so a long, high arc lands early (3.25 s asked -> 2.9 s flown); a few secant steps on the asked time fix that
function flightFor(R, T, tau, hoop) {
  let ask = tau, v = solveFlight(R, T, ask, hoop), best = v;
  for (let i = 0; i < 4 && v.t != null && Math.abs(v.t - tau) > 0.01; i++) {
    ask = Math.max(0.3, ask + (tau - v.t));
    v = solveFlight(R, T, ask, hoop);
    if (v.err < 0.05 && Math.abs(v.t - tau) < Math.abs(best.t - tau)) best = v;
  }
  return best.err < 0.05 ? best : v;
}

function release(S) {
  const p = S.p, play = S.play, sp = S.spec, hoop = S.hoop;
  const face = aimAt(S), c = rimOf(hoop);
  const R = { x: p.pos.x + Math.cos(face) * 0.5, y: p.pos.y + Math.sin(face) * 0.5, z: (p.z || 0) + P('shoot.relZ', p) };
  const D = Math.hypot(c.x - R.x, c.y - R.y);
  const tau = sp.flightT ?? flightTime(D) * (sp.flightK ?? 1);
  if (sp.fullCourt) { const m = S.layer.engine.match; if (S.layer.engine.pushFullCourt(m)) S.fc = m; }
  const band = play.shoot?.band ? play.shoot.band(D, p) : null;
  const T = { x: c.x, y: c.y, z: c.z }, v = flightFor(R, T, tau, hoop);
  const r = launch(play, p, { R, T, tau, hoop, vel: { vx: v.vx, vy: v.vy, vz: v.vz }, kind: `sniper.${S.kind}`, info: { band, odds: 1, onTarget: true, intended: true, why: 'sniper', sniper: S.kind, ability: S.abId, flightT: v.t, solveErr: v.err } });
  p.vel.x = 0; p.vel.y = 0;
  play.move?.script?.(p, { vx: 0, vy: 0, face: 'aim' });
  if (!r.ok) { S.released = false; return abort(S, r.reason || 'no release'); }
  S.released = true; S.rec = r.rec; S.ball = r.ball || null; S.tRel = play.now(); S.tau = tau; S.D = D;
  play.shoot?.track?.(r.rec);
  S.layer.bus.emit('sniper:release', { who: p, kind: S.kind, ball: S.ball, plan: null, tau, D, play: true });
}
