// Shots, pump fakes and fadeaways (A5; directive 07 §11-13, §19.2; docs/anime/play-shoot.md).
// B:Z (docs/research/bbz-gameplay.md §9-11): the shoot key HELD past parity shoot.tapMax is a shot and TAPPED is a
// pump fake; no timing meter; the release is automatic near the apex; the aim is the player's (on target when the aim
// line passes the backboard box); after a fake the faker is rooted (phase root, MOVE.LOCKED) until a shot or a pass;
// fades go left, right or back only (a forward-moving shot is a normal jump shot); a wall pass is a shot aimed at a
// wall; 2 or 3 is decided at the release (shoot.scoreRef).
//
// The engine's ShotController is never used (release error, meter, green, passive contest, nearest-hoop aim, 64 deg
// cap): the ball leaves through play.ball.release(p, 'shot', { launch }) (p.onShoot) with a velocity solved here on
// the engine's own flight physics (shoot/release.js flyTo) toward an explicit point; from then on it is the engine's
// ball - same rim, net, judge and points (AnimeMatch scores the world's 'judged' events).
//
// install(play) -> play.shoot
//   begin(p, { aim, hold = true, tap, dir, protect }) -> { ok, reason }   a shot (or, tap: a pump fake) through play.input.press
//                                                    (protect: phase windows - finish.js protectFinish(rows, { phases: SHOT_PHASES }))
//                       aim: an angle or { x, y } (default: play.input.aim(p)); dir: the stick at the press (fades)
//   blockableNow(p, blocker?) -> { ball, held, x, y, z, kind, phase, act, mul, dunk, side, facing, by } | null
//                       the held ball a blocker can touch this substep: a shot in its rise (takeoff to release), a
//                       layup / dunk per parity (finish.js). kind 'shot' | 'fade' | 'layup' | 'dunk'; mul = the block
//                       volume factor (fade.blockMul); side (dunks, with a blocker) from A4's block.dunkSide
//   isFake(p) -> bool   p is in a pump fake (the motion or the root after it)
//   rooted(p) -> bool   p is in the root after a fake (only a shot or a pass gets out)
//   plan(p, { aim, fade, speed }) -> the shot p would release now: { D, band, odds, onTarget, target, tau, pts, missBy,
//                       factors: { base, contest, move, assist, contestBy, contestD, speed, fade } } (AI, overlays)
//   band(D, p), odds(D, p), log (the last 64 releases), scored (made shots and finishes of ours, claimed once),
//   track(rec) (watch a rec of an ability's own launch the same way)
// Exported helpers (finish.js, Styles): rimOf, flightTime, solveFlight, launch, airborne, faceBody, steady, SHOOT_EV.
// Actions: ACT.SHOOT (prep / rise / follow) and ACT.PUMP_FAKE (fake / root). Accuracy (directive §11.3; "depends on
// distance, contest, and movement", basketballzero.wiki): distance odds (shoot.make.*) x a contest (shoot.contest.*: a
// defender close and in front at the release, never an aura) x movement (shoot.move.*); the aim assist forgives its
// share of every miss chance (1 = sure). One roll per shot on the seeded stream play.shoot. The reason a miss would
// have (missBy: aim | range | distance | contest | move | fade) and the factors ride on SHOOT_EV.DECIDE (a preview) and
// SHOOT_EV.RELEASE.
import { P } from '../parity/index.js';
import { ACT, INPUT, EV, REASON, PROT, PROT_KIND, angDiff, norm } from './contracts.js';
import { registerAction } from './actions.js';
import { flyTo } from '../../shoot/release.js';
import { gradeRelease, GRADE_TEXT } from '../../shoot/green.js';
import { G } from '../../mathx.js';
import { RIM_Z } from '../../config.js';

export const SHOOT_EV = Object.freeze({ RELEASE: 'play:shoot.release', DECIDE: 'play:shoot.decide', SCORED: 'play:shoot.scored', METER: 'play:shoot.meter' });
const ST = new WeakMap();                      // play -> this module's internals (the action hooks find them)
const I = (c) => ST.get(c.play);
const EPS = 1e-9;
const ZERO = Object.freeze({ x: 0, y: 0, z: 0 });
const FADE_OFF = { back: Math.PI, left: -Math.PI / 2, right: Math.PI / 2, forward: 0 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- shared helpers (finish.js and Styles use them)
export const rimOf = (hoop) => (hoop?.rimCenter ? hoop.rimCenter() : { x: hoop.x, y: hoop.y, z: RIM_Z });
// release to the rim: parity shoot.flight min at the rim, max at the base shoot.range.max (a Zone's deep shot flies
// the max time)
export function flightTime(D) {
  const F = P('shoot.flight'), k = clamp(D / Math.max(1, P('shoot.range.max')), 0, 1);
  return F.min + (F.max - F.min) * k;
}
// the launch velocity that brings the ball from R down through T (T.z, coming down) in about tau seconds, on the
// engine's real flight (drag, the target hoop's glass): Newton on the horizontal miss, a few dry flights
export function solveFlight(R, T, tau, hoop = null) {
  const V = { x: (T.x - R.x) / tau, y: (T.y - R.y) / tau, z: (T.z - R.z) / tau + (G * tau) / 2 };
  let err = Infinity, t = tau;
  for (let it = 0; it < 12; it++) {
    const c = flyTo(R, V, ZERO, hoop, T.z);
    if (!c) { V.z *= 1.05; continue; }
    const ex = T.x - c.x, ey = T.y - c.y;
    err = Math.hypot(ex, ey); t = c.t;
    if (err < 0.004) break;
    V.x += ex / c.t; V.y += ey / c.t;
  }
  return { vx: V.x, vy: V.y, vz: V.z, err, t };
}
// let the ball go: a rec the world judges (and AnimeMatch scores), the 2 / 3 stamped at `at` by the match (A7)
export function launch(play, p, { R, T, tau, hoop, kind, at = null, info = {}, vel = null }) {
  const v = vel ? { ...vel, err: 0, t: null } : solveFlight(R, T, tau, hoop);
  const c = rimOf(hoop), D = Math.hypot(c.x - R.x, c.y - R.y), u = norm(c.x - R.x, c.y - R.y);
  const rec = {
    hoop, dir: { x: u.x || 1, y: u.y }, from: { x: R.x, y: R.y }, D: +D.toFixed(1), pts: 2, cat: kind, tech: `anime ${kind}`, anime: kind, t: p.time,
    play: { kind, tau, flightT: v.t, solveErr: v.err, ...info },
  };
  const spot = at || { x: p.pos.x, y: p.pos.y };
  try { play.match?.noteRelease?.(p, { rec, x: spot.x, y: spot.y, hoop }); } catch (e) { play.report(e, 'shoot noteRelease'); }
  if (rec.matchPts != null) rec.pts = rec.matchPts;
  rec.three = rec.pts === 3;
  const L = { x: R.x, y: R.y, z: R.z, vx: v.vx, vy: v.vy, vz: v.vz, w: { ...ZERO }, rec };
  const r = play.ball?.release ? play.ball.release(p, 'shot', { launch: L, hoop, scoreRef: rec.pts }) : (p.onShoot(p, L), { ok: !p.ball });
  return { ...r, rec, launch: L };
}
// the body leaves the floor with vz (no engine jump: the rig integrates gravity until it lands)
export function airborne(p, vz) {
  p.grounded = false; p.jumpState = null; p.z = Math.max(p.z || 0, 0.01); p.vz = vz;
  for (const f of p.feet || []) { f.planted = false; f.stepping = false; }
  p.world?.events?.push({ k: 'takeoff', by: p, vz, t: p.world.time });
}
// the body faces `ang` (in the air the rig barely turns: we hold the aim ourselves)
export function faceBody(p, ang) { if (ang == null) return; p.facing = p.bodyFacing = ang; if (p.torsoAng != null) p.torsoAng = ang; if (p.headAng != null) p.headAng = ang; }
// a scripted body (a fade, a finish) that meets another body stops there but never falls or fumbles - A3's rule for
// its bursts (parity move.burstSteady): engine contact would floor a 25 ft/s dunker; B:Z shows no such falls
export function steady(p) { if (P('move.burstSteady') && p.bal && p.bal.stumble > P('move.burstSteadyMax')) p.bal.stumble = P('move.burstSteadyMax'); }
// a direction relative to the aim, in four: forward | back | left | right (null = neutral)
export function fadeRel(dir, aim, min = 0) {
  if (!dir || Math.hypot(dir.x, dir.y) <= Math.max(1e-6, min)) return null;
  const d = angDiff(Math.atan2(dir.y, dir.x), aim), a = Math.abs(d);
  if (a < Math.PI / 4) return 'forward';
  if (a > (Math.PI * 3) / 4) return 'back';
  return d > 0 ? 'right' : 'left';
}

// ---------------------------------------------------------------- the actions
registerAction({
  id: ACT.SHOOT,
  requires: { ball: 'own', grounded: true, live: true },
  check: (c) => (I(c) ? null : REASON.NOT_BUILT),
  // prep is never shorter than the tap threshold: a tap is decided on the floor, so it can never launch
  phases: (c) => [['prep', Math.max(c.P('shoot.prep'), c.P('shoot.tapMax'))], ['rise', c.P('shoot.release')], ['follow', c.P('shoot.follow')]],
  move: { prep: 'locked', rise: 'scripted', follow: 'locked' },
  takes: { shot: true },
  legacy: ['shot'],
  enter: { prep: (c) => I(c)?.prep(c), rise: (c) => I(c)?.takeoff(c), follow: (c) => I(c)?.release(c) },
  step: (c, h) => I(c)?.step(c, h),
  end: (c, why) => I(c)?.end(c, why),
});
registerAction({
  id: ACT.PUMP_FAKE,
  requires: { ball: 'own', grounded: true, live: true },
  phases: (c) => {
    const root = c.P('fake.root') ? (c.P('fake.rootMax') > 0 ? c.P('fake.rootMax') : Infinity) : 0;
    const fake = c.args.rootOnly ? 0 : Math.max(0, c.P('fake.dur') - (c.args.elapsed || 0));
    return [['fake', fake], ['root', root]];
  },
  move: { fake: 'locked', root: 'locked' },
  // i-frames through the fake motion only (the root is open: standing rooted is no shield); none for a chained tap
  protect: [{ cat: PROT.STEAL, kind: PROT_KIND.IFRAME, phase: 'fake', to: (c) => (c.args.rootOnly || !P('fake.protect') ? 0 : c.phaseDur) }],
  enter: { fake: (c) => I(c)?.fakeStart(c) },
  step: (c) => { if (!c.p.ball) c.play.actions.end(c.p, 'lost', ACT.PUMP_FAKE); },
  end: (c, why) => I(c)?.fakeEnd(c, why),
});

export function install(play) {
  const now = () => play.now();
  const per = new Map();                         // p -> { chainN, fakeEnd: { t, why } }
  const S = (p) => { let s = per.get(p); if (!s) per.set(p, (s = { chainN: 0, fakeEnd: null })); return s; };
  const log = [];
  let scored = 0;
  const OURS = [ACT.SHOOT, ACT.PUMP_FAKE, ACT.LAYUP, ACT.DUNK];

  function aimOf(p, a) {
    if (typeof a === 'number') return { ang: a, x: null, y: null, src: 'arg' };
    if (a && a.x != null) return { ang: Math.atan2(a.y - p.pos.y, a.x - p.pos.x), x: a.x, y: a.y, src: 'arg' };
    return play.input.aim(p) || { ang: p.facing ?? 0, x: null, y: null, src: 'context' };
  }
  const band = (D, p) => (D <= P('shoot.range.close', p) ? 'close' : D <= P('shoot.range.mid', p) ? 'mid' : D <= P('shoot.range.three', p) ? 'three' : D <= P('shoot.range.max', p) ? 'deep' : 'beyond');
  // the distance odds of an open, set shot on target (make.close -> make.three -> make.deep; 0 beyond range.max)
  function odds(D, p) {
    const close = P('shoot.range.close', p), three = Math.max(close, P('shoot.range.three', p)), max = Math.max(three, P('shoot.range.max', p));
    const c = P('shoot.make.close', p), t = P('shoot.make.three', p), dp = P('shoot.make.deep', p);
    if (D > max + EPS) return 0;
    const o = D <= close ? c : D <= three ? c + (t - c) * ((D - close) / Math.max(1e-6, three - close)) : t + (dp - t) * ((D - three) / Math.max(1e-6, max - three));
    return clamp(o, 0, 1);
  }
  // the nearest opponent close and in front of the release (toward the rim): k 0..1 (directive §11.3: no aura)
  function contestOf(p, R, c) {
    const near = P('shoot.contest.near', p), far = Math.max(near + 1e-6, P('shoot.contest.far', p)), cone = P('shoot.contest.cone', p);
    const toRim = Math.atan2(c.y - R.y, c.x - R.x);
    let best = null;
    for (const q of play.engine?.opponentsOf?.(p) || []) {
      if (!q?.pos || q.down) continue;
      const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
      if (d > far || (d > 1e-6 && Math.abs(angDiff(Math.atan2(dy, dx), toRim)) > cone)) continue;
      const k = clamp((far - d) / (far - near), 0, 1);
      if (!best || k > best.k) best = { k, by: q, d };
    }
    return best || { k: 0, by: null, d: null };
  }
  // every miss chance of a release: distance, contest, movement; the aim assist forgives its share of all of them.
  // Returns the odds and the main reason a miss would have ('distance' | 'contest' | 'move' | 'fade')
  function accuracy(p, { D, R, c, fade = null, speed = 0 }) {
    const base = odds(D, p);
    const con = contestOf(p, R, c);
    const cPen = clamp(P('shoot.contest.max', p) * con.k, 0, 1);
    const free = P('shoot.move.free', p), full = Math.max(free + 1e-6, P('shoot.move.full', p));
    const mPen = fade ? clamp(P('shoot.move.fade', p), 0, 1) : clamp(P('shoot.move.max', p) * clamp((speed - free) / (full - free), 0, 1), 0, 1);
    const assist = clamp(P('shoot.aimAssist', p), 0, 1);
    const raw = base * (1 - cPen) * (1 - mPen);
    const o = base <= 0 ? 0 : 1 - (1 - raw) * (1 - assist);
    const parts = { distance: 1 - base, contest: cPen, [fade ? 'fade' : 'move']: mPen };
    const main = Object.entries(parts).sort((a, b) => b[1] - a[1])[0];
    return { odds: clamp(o, 0, 1), base, contest: +cPen.toFixed(3), move: +mPen.toFixed(3), assist, by: main[1] > 0 ? main[0] : null, contestBy: con.by, contestD: con.d };
  }
  const releasePoint = (p, face) => ({ x: p.pos.x + Math.cos(face) * 0.5, y: p.pos.y + Math.sin(face) * 0.5, z: (p.z || 0) + P('shoot.relZ', p) });

  // what p's shot would do released now (no randomness drawn: `roll` decides a deep shot; null = report the odds)
  function plan(p, { aim = null, hoop = null, R = null, roll = null, fade = null, speed = null, green = false } = {}) {
    hoop = hoop || play.attackHoop(p);
    if (!hoop) return null;
    const A = aimOf(p, aim), c = rimOf(hoop);
    R = R || releasePoint(p, A.ang);
    const D = Math.hypot(c.x - R.x, c.y - R.y), toRim = Math.atan2(c.y - R.y, c.x - R.x), err = Math.abs(angDiff(A.ang, toRim));
    const assist = clamp(P('shoot.aimAssist', p), 0, 1);
    const lateral = err >= Math.PI / 2 ? Infinity : D * Math.sin(err);
    const onTarget = A.src === 'context' || assist >= 1 || lateral * (1 - assist) <= P('shoot.aimBox', p);
    const spd = speed ?? Math.hypot(p.vel?.x || 0, p.vel?.y || 0);
    const acc = accuracy(p, { D, R, c, fade, speed: spd });
    // (the green meter: a green multiplies the miss chance by shoot.greenMeter.boost - on target and in range only)
    const gb = green && onTarget && acc.odds > 0 && acc.odds < 1 ? clamp(P('shoot.greenMeter.boost', p), 0, 1) : 1;
    const b = band(D, p), u = norm(c.x - R.x, c.y - R.y), max = P('shoot.range.max', p);
    let o = onTarget ? 1 - (1 - acc.odds) * gb : 0;
    // a heave (the user's request 2026-12-07): past the range it can still go in - almost never, unless the game clock
    // is about to run out (a buzzer beater, where a green helps too)
    const m = play.match, buzzer = !!(m?.rules?.clock && m.clock > 0 && m.clock <= P('shoot.heave.buzzerT', p) && m.state !== 'over');
    const heave = b === 'beyond' && onTarget && !!P('shoot.heave', p);
    if (heave) {
      const fullD = Math.max(max + 1, 90), k = clamp((D - max) / (fullD - max), 0, 1);
      const base = buzzer ? P('shoot.heave.buzzer', p) : P('shoot.heave.odds', p) * (1 - 0.5 * k);
      o = buzzer && green ? 1 - (1 - base) * clamp(P('shoot.greenMeter.boost', p), 0, 1) : base;
    }
    let T, intended, why;
    if (!onTarget) {
      // where the aim goes: the aim point if there is one (a wall pass), else as far as the rim, along the aim line
      const far = Math.min(A.x != null ? Math.hypot(A.x - R.x, A.y - R.y) : D, max);
      T = { x: R.x + Math.cos(A.ang) * far, y: R.y + Math.sin(A.ang) * far, z: RIM_Z }; intended = false; why = 'aim';
    } else if (b === 'beyond' && !heave) {
      const s = Math.max(P('shoot.shortMin'), D - max);
      T = { x: c.x - u.x * s, y: c.y - u.y * s, z: c.z }; intended = false; why = 'range';
    } else if (o < 1 && roll) {
      const r = roll();
      if (r < o) { T = { x: c.x, y: c.y, z: c.z }; intended = true; why = 'roll made'; }
      else { const off = P('shoot.missOff') * (roll() < 0.5 ? 1 : -1); T = { x: c.x + u.x * off, y: c.y + u.y * off, z: c.z }; intended = false; why = 'roll missed'; }
    } else { T = { x: c.x, y: c.y, z: c.z }; intended = o >= 1 ? true : null; why = o >= 1 ? 'in range' : 'odds'; }
    // the understandable reason a miss has (directive §11.3): 'aim' | 'range' | 'distance' | 'contest' | 'move' | 'fade'
    const missBy = !onTarget ? 'aim' : b === 'beyond' && !heave ? 'range' : heave && o < 1 ? 'range' : o < 1 ? acc.by : null;
    const td = Math.hypot(T.x - R.x, T.y - R.y);
    const tau = heave ? flightTime(max) * (1 + 0.6 * clamp((td - max) / 60, 0, 1)) : flightTime(td);     // (a heave hangs longer)
    const pts = play.match?.classify ? play.match.classify(p, p.pos.x, p.pos.y, hoop)?.pts ?? null : null;
    const factors = { base: +acc.base.toFixed(3), contest: acc.contest, move: acc.move, assist: acc.assist, contestBy: acc.contestBy?.name ?? null, contestD: acc.contestD == null ? null : +acc.contestD.toFixed(2), speed: +spd.toFixed(2), fade, green: gb < 1 };
    return { hoop, aim: A, R, D, band: b, odds: o, onTarget, lateral: Number.isFinite(lateral) ? lateral : null, target: T, intended, why, missBy, factors, tau, pts };
  }

  // ---------------------------------------------------------------- ACT.SHOOT
  const shot = {
    prep(c) {
      const p = c.p, d = c.data, t = now(), a = c.args, s = S(p);
      d.hoop = play.attackHoop(p);
      const held = play.input.held(p, INPUT.SHOOT), rel = play.input.releasedAt(p, INPUT.SHOOT);
      // the key: held now, or let go inside the buffer life (a tap during a catch, fired from the buffer) - else no key
      // at all (an AI or ability press): a shot
      d.key = held >= 0 || (rel != null && t - rel <= P('input.buffer') + EPS);
      d.decided = a.hold || a.legacy || !d.key ? 'shot' : null;
      d.chained = s.fakeEnd && s.fakeEnd.why === 'cancel' && Math.abs(s.fakeEnd.t - t) < EPS ? s.chainN : 0;
      const aim = aimOf(p, a.aim).ang;
      const stick = a.dir || play.world.frameInputs.get(p)?.dir || null;
      const rel4 = fadeRel(stick, aim, P('fade.minStick'));
      d.fade = rel4 && P('fade.dirs').includes(rel4) ? rel4 : null;
      d.forward = rel4 === 'forward';
      d.v0 = { x: p.vel.x, y: p.vel.y };
      meter.start(c);
      if (d.decided) play.emit(SHOOT_EV.DECIDE, { who: p, as: 'shot', fade: d.fade, ...preview(c) });
    },
    decide(c) {
      const d = c.data;
      if (d.decided) return;
      const held = play.input.held(c.p, INPUT.SHOOT);
      if (held >= c.P('shoot.tapMax') - EPS) { d.decided = 'shot'; play.emit(SHOOT_EV.DECIDE, { who: c.p, as: 'shot', fade: d.fade, ...preview(c) }); }
      else if (held < 0) shot.toFake(c);
    },
    toFake(c) {
      const p = c.p, d = c.data, s = S(p);
      d.decided = 'fake';
      meter.drop(p, c.run);
      const n = d.chained + 1, rootOnly = n > Math.round(c.P('fake.chain'));
      if (!rootOnly) s.chainN = n;
      play.emit(SHOOT_EV.DECIDE, { who: p, as: 'fake', chain: n, rootOnly });
      play.actions.start(p, ACT.PUMP_FAKE, { fromShoot: true, elapsed: c.run.t, rootOnly, chain: n }, { force: true });
    },
    takeoff(c) {
      const p = c.p, d = c.data;
      if (!d.decided) { if (play.input.held(p, INPUT.SHOOT) >= 0) d.decided = 'shot'; else { shot.toFake(c); return; } }
      if (!p.ball) return;
      d.takeoff = { x: p.pos.x, y: p.pos.y };
      airborne(p, (G * (c.P('shoot.release') + c.P('shoot.follow'))) / 2);
      const aim = aimOf(p, c.args.aim).ang;
      // a forward-moving jump shot carries part of its run forward (along the aim); fades drift in step()
      const along = d.forward ? d.v0.x * Math.cos(aim) + d.v0.y * Math.sin(aim) : 0;
      const k = Math.max(0, along) * c.P('shoot.carry');
      d.carry = { x: Math.cos(aim) * k, y: Math.sin(aim) * k };
      shot.drift(c, 0);
    },
    drift(c, tIn) {
      const p = c.p, d = c.data, aim = aimOf(p, c.args.aim).ang;
      let v = d.carry || { x: 0, y: 0 };
      if (d.fade) {
        const dur = Math.max(1e-3, Math.min(c.P('fade.dur'), c.P('shoot.release'))), sp = c.P('fade.dist') / dur, a = aim + FADE_OFF[d.fade];
        v = tIn < dur - EPS ? { x: Math.cos(a) * sp, y: Math.sin(a) * sp } : { x: 0, y: 0 };
      }
      p.vel.x = v.x; p.vel.y = v.y;
      play.move?.script?.(p, { vx: v.x, vy: v.y, face: 'aim' });
      faceBody(p, aim);
    },
    step(c) {
      const p = c.p, d = c.data;
      if (!p.ball && !d.released) { play.actions.end(p, lostWhy(), ACT.SHOOT); return; }
      if (c.phase !== 'prep') steady(p);
      if (c.phase === 'prep') shot.decide(c);
      else if (c.phase === 'rise') shot.drift(c, c.phaseT);
      else if (c.phase === 'follow') { p.vel.x = 0; p.vel.y = 0; }
    },
    release(c) {
      const p = c.p, d = c.data;
      if (!p.ball || d.decided !== 'shot') return;
      const aim = aimOf(p, c.args.aim);
      const M = meter.grade(c);
      const pl = plan(p, { aim: c.args.aim ?? null, hoop: d.hoop, R: releasePoint(p, aim.ang), roll: () => play.rng(p, 'shoot').next(), fade: d.fade, speed: runSpeed(d), green: !!M?.green });
      if (!pl) return;
      const at = P('shoot.scoreRef') === 'takeoff' && d.takeoff ? d.takeoff : null;
      const kind = d.fade ? 'fade' : 'jump';
      const r = launch(play, p, { R: pl.R, T: pl.target, tau: pl.tau, hoop: pl.hoop, kind, at, info: { band: pl.band, odds: +pl.odds.toFixed(3), onTarget: pl.onTarget, intended: pl.intended, why: pl.why, missBy: pl.missBy, factors: pl.factors, fade: d.fade, takeoff: d.takeoff, at: { x: p.pos.x, y: p.pos.y } } });
      d.released = r.ok;
      if (r.ok) track(r.rec);
      p.vel.x = 0; p.vel.y = 0;
      play.move?.script?.(p, { vx: 0, vy: 0, face: 'aim' });
      S(p).chainN = 0;
      const entry = { t: now(), who: p, kind, D: pl.D, band: pl.band, odds: pl.odds, onTarget: pl.onTarget, intended: pl.intended, why: pl.why, missBy: pl.missBy, factors: pl.factors, pts: r.rec.pts, from: { ...r.rec.from }, takeoff: d.takeoff, fade: d.fade, rec: r.rec, ok: r.ok };
      log.push(entry); if (log.length > 64) log.shift();
      play.emit(SHOOT_EV.RELEASE, { who: p, kind, band: pl.band, onTarget: pl.onTarget, odds: pl.odds, intended: pl.intended, why: pl.why, missBy: pl.missBy, factors: pl.factors, pts: r.rec.pts, D: pl.D, fade: d.fade, rec: r.rec, meter: M });
    },
    end(c) { play.move?.script?.(c.p, null); if (!c.data.released) meter.drop(c.p, c.run); },
  };
  // ---------------------------------------------------------------- the green meter (the user's request 2026-12-06)
  // Sim state, decided from the replicated K timing, so every replica agrees: play.rec(p).shotMeter =
  //   { run, t0, T, win, center, res: { grade, green, dt, text, t } | null }   (presentation draws it, never writes it)
  // Only a human's own K press (play.input.isHuman, and the key really down at the press): never the AI, an ability's
  // launch or a test's press. The window: shoot.greenMeter.window, shrunk by the contest at the press.
  const meter = {
    start(c) {
      const p = c.p, d = c.data, R = play.rec(p);
      R.shotMeter = null;
      if (!P('shoot.greenMeter', p) || !d.key || !play.input.isHuman?.(p)) return;
      const T = Math.max(c.P('shoot.prep'), c.P('shoot.tapMax')) + c.P('shoot.release');
      const pv = plan(p, { aim: c.args.aim ?? null, hoop: d.hoop, fade: d.fade, speed: runSpeed(d) });
      const cMax = Math.max(1e-6, P('shoot.contest.max', p)), k = pv ? clamp((pv.factors.contest || 0) / cMax, 0, 1) : 0;
      const win = Math.max(0, P('shoot.greenMeter.window', p)) / Math.pow(1 + P('shoot.greenMeter.contest', p) * k, 2);
      const t0 = now();
      R.shotMeter = { run: c.run.seq, t0, T, win: +win.toFixed(4), center: t0 + T - win, res: null };
    },
    grade(c) {
      const p = c.p, R = play.rec(p), M = R.shotMeter;
      if (!M || M.run !== c.run.seq || M.res) return null;
      const held = play.input.held(p, INPUT.SHOOT) >= 0, rel = play.input.releasedAt(p, INPUT.SHOOT);
      const up = !held && rel != null && rel >= M.t0 - EPS ? rel : null;
      // held through the release: late (the release is automatic at the top)
      const dt = up == null ? Math.max(M.win * 1.01, now() - M.center) : up - M.center;
      const grade = up == null ? 'slightlyLate' : gradeRelease(dt, M.win);
      const green = grade === 'excellent' && M.win > 0;
      M.res = { grade, green, dt: +dt.toFixed(4), text: GRADE_TEXT[grade], t: now(), rel: up == null ? 1 : clamp((up - M.t0) / M.T, 0, 1) };
      play.emit(SHOOT_EV.METER, { who: p, grade, green, dt: M.res.dt, win: M.win });
      return { grade, green, dt: M.res.dt, win: M.win };
    },
    drop(p, run) { const R = play.rec(p), M = R.shotMeter; if (M && !M.res && M.run === run?.seq) R.shotMeter = null; },
  };
  // the run speed the shot carries (taken at the press; prep is locked, so the body has stopped by the release)
  function runSpeed(d) { return d.v0 ? Math.hypot(d.v0.x, d.v0.y) : 0; }
  // what the shot looks like at the decision (no roll drawn; the release re-checks the contest where it goes up)
  function preview(c) {
    const pl = plan(c.p, { aim: c.args.aim ?? null, hoop: c.data.hoop, fade: c.data.fade, speed: runSpeed(c.data) });
    return pl ? { odds: +pl.odds.toFixed(3), missBy: pl.missBy, factors: pl.factors, band: pl.band } : {};
  }
  function lostWhy() { const m = play.ball?.state?.().mark; return m?.why === 'block' ? 'blocked' : 'lost'; }

  // ---------------------------------------------------------------- ACT.PUMP_FAKE
  const fake = {
    fakeStart(c) {
      const s = S(c.p);
      if (!c.args.fromShoot) s.chainN = 1;
      const prot = !c.args.rootOnly && !!P('fake.protect');
      play.emit(EV.FAKE, { who: c.p, chain: c.args.chain ?? 1, rootOnly: !!c.args.rootOnly, protected: prot });
    },
    fakeEnd(c, why) { const s = S(c.p); s.fakeEnd = { t: now(), why }; if (why !== 'cancel') s.chainN = 0; },
  };
  ST.set(play, { ...shot, ...fake });

  // our actions hold the ball in the hands (no bounce while shooting, faking or finishing)
  const offFilter = play.input.addFilter((p, inp) => (p.ball && OURS.some((id) => play.actions.is(p, id)) ? { ...inp, hold: true } : inp));
  // our shots and finishes in the air until the world judges them. A make is claimed once (A6's claimScore) and
  // announced (SHOOT_EV.SCORED); the points are AnimeMatch's (it scores the world's judged events). Watched here, every
  // substep, rather than on EV.BALL_SCORE: that one is missed when the ball is collected in the frame it scores.
  const pending = new Set();
  function track(rec) { if (rec) pending.add(rec); }
  const offJudge = play.resolve.register('custom', 'shoot.judge', () => (pending.size ? [{ by: null, d: 0, kind: 'shootJudge', apply: () => {
    for (const rec of [...pending]) {
      if (!rec.judged) continue;
      pending.delete(rec);
      if (rec.play) rec.play.made = !!rec.scored;
      if (rec.scored && play.ball?.claimScore?.(rec)) { scored++; play.emit(SHOOT_EV.SCORED, { who: rec.by ?? null, kind: rec.anime, pts: rec.pts, rec }); }
    }
    return false;
  } }] : null));

  const api = {
    begin(p, { aim = undefined, hold = true, tap = false, dir = undefined, protect = null } = {}) {
      if (tap) return play.input.press(p, ACT.PUMP_FAKE, {});
      const args = {};
      if (aim !== undefined) args.aim = aim;
      if (dir !== undefined) args.dir = dir;
      if (hold) args.hold = true;
      // (request 14: a special move's protection carried into the shot it starts - phase windows, play/actions.js)
      if (protect?.length) args.protect = [...protect];
      return play.input.press(p, ACT.SHOOT, args);
    },
    blockableNow(p, blocker = null) {
      if (!p?.ball || !p.play?.runs?.length) return null;
      for (const run of p.play.runs) {
        if (run.done) continue;
        const ph = run.phases[run.i]?.[0];
        if (run.id === ACT.SHOOT) {
          if (ph !== P('shoot.blockFrom') || run.data.released || run.data.decided !== 'shot') return null;
          const f = p.facing ?? 0, R = releasePoint(p, f);
          return { ball: p.ball, x: R.x, y: R.y, z: R.z, kind: run.data.fade ? 'fade' : 'shot', phase: ph, act: run.id, held: true, mul: run.data.fade ? P('fade.blockMul') : 1, dunk: false, side: null, facing: f, by: p };
        }
        if (run.id === ACT.LAYUP || run.id === ACT.DUNK) return play.finish?.blockable?.(p, run, blocker) ?? null;
      }
      return null;
    },
    isFake: (p) => play.actions.is(p, ACT.PUMP_FAKE),
    rooted: (p) => (p?.play?.runs || []).some((r) => r.id === ACT.PUMP_FAKE && r.phases[r.i]?.[0] === 'root'),
    plan, band, odds, accuracy,
    log,
    get scored() { return scored; },
    reset() { per.clear(); log.length = 0; scored = 0; pending.clear(); },
    track,
    dispose() { offFilter(); offJudge(); per.clear(); pending.clear(); },
  };
  return api;
}
