// Movement (A3; directive §6, docs/anime/GAMEPLAY-PLAN.md part 1.2 and 2.3, docs/anime/play-move.md).
// Arcade locomotion for every athlete while the play layer is on: the same speeds for everyone (parity move.*), near
// instant starts, stops and turns, diagonals no faster than straight lines, no stamina. Movement, aim and facing are
// separate: the stick says where you go, play.input.aim(p) says where you point, and the body faces the aim while it
// is pointed on purpose (parity 'move.face'), so you can back-pedal or strafe while aiming at the basket.
// Each action phase declares its movement mode (actions.js moveMode): free | slow:k | locked | scripted.
//
// How (no engine file changes):
//   1. an athlete modifier 'anime.play.move' (p.ath.addMod) puts the parity speeds into p.d, so the rig's own
//      locomotion wants the same thing we do (no slide / back-pedal / ball-sprint penalties from attributes);
//   2. an input filter (play.input.addFilter): dir normalised, `speed` from parity and the movement mode, `faceAt`
//      from the aim; the rig integrates that;
//   3. a world stage (after the Styles stage, before the play stage) that sets p.vel toward the target each substep
//      at parity accel / decel - what engine.drive does for dashes - so what the rig's grip and balance would add
//      never shows. Skipped while the body isn't ours: down, stunned, airborne, in an engine move, or on a drive.
//
//   play.move.apply(p, input) -> input        the filter body (also usable by tests)
//   play.move.dash(p, { dir | to, dist, dur, speed, ball, face, plant, protect, fullCourt, onEnd }) -> { ok, reason, T, speed, handle }
//        a scripted burst through the Styles engine's drive (ball 'carry': palmed, nothing to lose). face: 'aim' or an
//        angle keeps the body facing it (default: the run). plant: stop dead at the end (default: keep the momentum).
//        protect: [{ cat, kind, from, to }] windows for the dash (seconds from its start; to defaults to its end).
//   play.move.blink(p, { x, y, face, stop, vel, anywhere, margin }) -> { ok, x, y }    a position jump (collides)
//   play.move.script(p, { vx, vy, face } | null)   the velocity a 'scripted' phase uses (fades, lunges); face as dash
//   play.move.top(p) -> ft/s                       the parity top speed p would get from its input right now
//   play.move.target(p) -> { x, y } | null         the velocity the stage is steering p to (overlays, tests)
//   play.move.driving(p) -> { speed, face, T } | null      a dash / dribble burst started through dash()
import { P } from '../parity/index.js';
import { REASON, norm } from './contracts.js';
import { parseMode } from './actions.js';

export const MOD_ID = 'anime.play.move';
const AIM_SRC = new Set(['mouse', 'face', 'set']);

export function install(play) {
  const world = play.world, E = play.engine;
  const modded = new Map();                       // p -> signature of the parity values in its modifier
  const scripts = new Map();                      // p -> { vx, vy, face }
  const drives = new Map();                       // p -> { id, speed, face, T }  (our own dashes and bursts)
  const outs = new Map();                         // p -> { inp, dir, top }  what the filter produced this frame
  let seq = 0;

  // ---------------------------------------------------------------- 1. the athlete modifier
  function modCaps() {
    const run = P('move.run'), any = P('move.sprintAnyDir'), sm = P('move.sprintMul');
    const set = (v) => ({ mul: 0, add: v });
    // the rig caps an explicit speed at runSpeed * slide/back-pedal multiplier when facing away from the run: keep
    // that cap at or above what we ask (our own back / side multipliers are applied in the filter)
    const k = Math.max(1, any ? sm : 1) * Math.max(P('move.sideMul'), P('move.backMul'), 1);
    return {
      runSpeed: set(run), walkSpeed: set(P('move.walk')), sprintMul: set(sm), accel: set(P('move.accel')), decel: set(P('move.decel')),
      turnRate: set(P('move.turnRate')), cut: set(3), slideMul: set(k), backpedalMul: set(k), ballSprintK: set(1), weakSprintK: set(1),
    };
  }
  function ensureMod(p) {
    if (!p.ath?.addMod) return;
    const caps = modCaps(), sig = JSON.stringify(caps);
    if (modded.get(p) === sig) return;
    p.ath.addMod({ id: MOD_ID, source: 'anime.play', caps });
    modded.set(p, sig);
  }

  // ---------------------------------------------------------------- facing
  function aimAngle(p) { try { return play.input.aim(p)?.ang ?? null; } catch { return null; } }
  function faceOf(p, spec) { return spec === 'aim' ? aimAngle(p) : typeof spec === 'number' ? spec : null; }
  // the angle the body should face this frame, or null (face the run / leave the controller's own faceAt)
  function wantFace(p, inp, moving) {
    const sc = scripts.get(p);
    if (sc?.face != null) return faceOf(p, sc.face);
    const pol = P('move.face');
    if (pol === 'move') return inp.faceAt ?? null;
    const aim = play.input.aim(p);
    if (pol === 'always' || AIM_SRC.has(aim?.src)) return aim?.ang ?? null;
    if (!moving && p.ball && aim) return aim.ang;            // standing with the ball: square up to where you point
    return inp.faceAt ?? null;
  }

  // ---------------------------------------------------------------- 2. the input filter
  function freeTop(p, inp, dir, face) {
    let top;
    if (inp.walk) top = P('move.walk', p);
    else top = P(p.ball ? 'move.ballRun' : 'move.run', p) * (inp.sprint ? P('move.sprintMul', p) : 1);
    const l = Math.hypot(dir.x, dir.y);
    if (face != null && l > 1e-6) {
      const rel = Math.cos(Math.atan2(dir.y, dir.x) - face);
      if (rel <= 0.55) {
        if (inp.sprint && !inp.walk && !P('move.sprintAnyDir')) top /= P('move.sprintMul', p);
        top *= rel > -0.4 ? P('move.sideMul', p) : P('move.backMul', p);
      }
    }
    if (inp.speed != null) top = Math.min(top, inp.speed);   // an AI asking to jog: its choice, never faster
    return top;
  }
  function apply(p, inp) {
    if (!inp || play.disposed) return inp;
    ensureMod(p);
    const out = { ...inp };
    const mine = drives.get(p);
    if (E.driving(p)) {
      // a drive owns the body (engine.drive sets the velocity): tell the rig the same speed so it doesn't pull
      const di = E.driveInput(p);
      if (di) Object.assign(out, { dir: di.dir, moves: [], arrows: [], sprint: false, walk: false, speed: mine?.speed ?? undefined });
      // (the controller's own stick, kept for gate.stick: a move a human steers mid-dash - ACE's free drive - reads it)
      out.stick = inp.stick ?? inp.dir;
      // (no faceAt to the rig here: it would cap the drive at its back-pedal speed; the stage turns the body instead)
      delete out.faceAt;
      outs.set(p, { inp: out, src: inp, dir: out.dir, top: out.speed ?? 0, drive: true });
      return out;
    }
    let dir = inp.dir || { x: 0, y: 0 };
    const l = Math.hypot(dir.x, dir.y);
    if (l > 1) dir = { x: dir.x / l, y: dir.y / l };        // diagonals: never faster than a straight line
    const moving = Math.hypot(dir.x, dir.y) > 1e-6;
    const face = wantFace(p, inp, moving);
    const top = freeTop(p, inp, dir, face);
    const m = play.actions.moveMode(p);
    const t = steer(p, dir, top, m);
    const tl = Math.hypot(t.x, t.y);
    out.dir = tl > 1e-9 ? { x: t.x / tl, y: t.y / tl } : { x: 0, y: 0 };
    out.speed = tl;
    if (m.mode === 'locked' || m.mode === 'scripted') { out.sprint = false; out.walk = false; }
    if (face != null) out.faceAt = face; else delete out.faceAt;
    outs.set(p, { inp: out, src: inp, dir, top, drive: false });
    return out;
  }
  // the target velocity for a stick dir (length <= 1), a free top speed and a movement mode
  function steer(p, dir, top, m) {
    if (m.mode === 'locked') return { x: 0, y: 0 };
    if (m.mode === 'scripted') { const s = scripts.get(p); return s ? { x: s.vx || 0, y: s.vy || 0 } : { x: 0, y: 0 }; }
    const k = m.mode === 'slow' ? Math.max(0, m.k) : 1;
    return { x: dir.x * top * k, y: dir.y * top * k };
  }
  const offFilter = play.input.addFilter((p, inp) => apply(p, inp));

  // ---------------------------------------------------------------- 3. the stage: arcade velocity
  const targets = new Map();
  function stage(w, h) {
    if (w !== world || play.disposed) return;
    targets.clear();
    for (const p of world.athletes) {
      const o = outs.get(p);
      if (!o) continue;
      const mine = drives.get(p);
      if (E.driving(p)) {
        const f = mine ? faceOf(p, mine.face) : null;
        if (f != null) turnBody(p, f);
        // a scripted burst of ours never trips over a body it meets (arcade: contact stops you, it doesn't floor you
        // or shake the ball loose - the engine falls at stumble 1 and fumbles at 0.95)
        if (mine && P('move.burstSteady') && p.bal && p.bal.stumble > P('move.burstSteadyMax')) p.bal.stumble = P('move.burstSteadyMax');
        continue;
      }
      if (o.drive) continue;                                          // (the drive ended this frame: the body has it)
      if (world.frameInputs.get(p) !== o.inp) continue;             // the gate took this body (stun, pass, launch...)
      if (p.down || !p.grounded || p.move || play.layer?.status?.noControl?.(p)) continue;
      const t = steer(p, o.dir, o.top, play.actions.moveMode(p));
      targets.set(p, t);
      const v = p.vel, dx = t.x - v.x, dy = t.y - v.y, dl = Math.hypot(dx, dy);
      if (dl < 1e-9) continue;
      const sp = Math.hypot(v.x, v.y), along = sp > 1e-6 ? (dx * v.x + dy * v.y) / sp : 1;
      const rate = (along < 0 || Math.hypot(t.x, t.y) < sp ? P('move.decel', p) : P('move.accel', p)) * h;
      const k = dl > rate ? rate / dl : 1;
      v.x += dx * k; v.y += dy * k;
    }
  }
  world.stages.push(stage);
  // a scripted body keeps facing f (engine.drive turns it to the run every substep; this comes after it)
  function turnBody(p, f) { p.facing = p.bodyFacing = f; if (p.torsoAng != null) p.torsoAng = f; if (p.headAng != null) p.headAng = f; }

  // after the Styles gate (hooks.inputs, pushed last): the gate hands a driving body engine.driveInput, which has no
  // speed, so the rig would pull our dash toward run speed. Put the dash's own speed back. (Asked of the lead:
  // driveInput could carry speed itself - docs/anime/play-move.md §7.)
  const postGate = () => {
    if (play.disposed) return;
    for (const [p, d] of drives) {
      if (!E.driving(p)) continue;
      const cur = world.frameInputs.get(p);
      if (cur && cur.speed !== d.speed) world.frameInputs.set(p, { ...cur, speed: d.speed, sprint: false });
    }
  };
  if (play.hooks?.inputs) play.hooks.inputs.push(postGate);

  // ---------------------------------------------------------------- dash / blink / script
  function dash(p, o = {}) {
    if (!p || !world.athletes.includes(p)) return { ok: false, reason: REASON.UNKNOWN };
    if (p.down) return { ok: false, reason: REASON.DOWN };
    const speed = o.speed ?? P('move.dash.speed');
    let dist = o.dist, dur = o.dur;
    if (o.to) { const l = Math.hypot(o.to.x - p.pos.x, o.to.y - p.pos.y); if (dist == null) dist = l; }
    if (dist == null && dur == null) dist = P('move.dash.dist');
    const T = dur ?? dist / Math.max(1e-6, speed);
    let dir = o.dir;
    if (!o.to && dir && typeof dir === 'object') dir = norm(dir.x, dir.y);
    const id = ++seq, rec = { id, speed, face: o.face ?? null, T, t0: play.now() };
    const source = `dash#${id}`;
    let done = false;
    const onEnd = (why) => {
      if (done) return; done = true;
      if (drives.get(p) === rec) drives.delete(p);
      play.protect.closeSource(p, source, why);
      const fe = faceOf(p, rec.face);
      if (fe != null) turnBody(p, fe);
      if (o.plant) { p.vel.x = 0; p.vel.y = 0; }
      // the rest of this frame: ordinary movement again (the filter's drive input would keep pushing the old way)
      const o2 = outs.get(p);
      // (the gate re-runs as the drive's status ends and puts back a drive-shaped input: this comes after it)
      if (o2?.drive && !E.driving(p) && world.frameInputs.get(p)) world.frameInputs.set(p, apply(p, o2.src));
      try { o.onEnd?.(why); } catch (e) { play.report(e, 'dash onEnd'); }
    };
    const r = E.drive(p, { dir, to: o.to, speed, dist: o.to ? dist : dur != null ? undefined : dist, dur, ball: o.ball ?? 'carry', fullCourt: o.fullCourt, onEnd });
    if (!r?.ok) return { ok: false, reason: r?.reason || REASON.BUSY };
    if (!done) drives.set(p, rec);
    if (!done) for (const w of o.protect || []) play.protect.open(p, w.cat, { from: w.from ?? 0, to: w.to ?? T, kind: w.kind, source, act: o.act ?? 'dash' });
    const f = faceOf(p, rec.face);
    if (f != null && !done) turnBody(p, f);
    // the frame's input must follow at once (the filter ran before this press)
    const cur = world.frameInputs.get(p), o0 = outs.get(p);
    if (cur && !done) world.frameInputs.set(p, apply(p, o0 && o0.inp === cur ? o0.src : cur));
    return { ok: true, reason: null, T, speed, handle: r.handle, source };
  }
  function blink(p, o = {}) {
    if (!p || o.x == null || o.y == null) return { ok: false, reason: REASON.UNKNOWN };
    const face = faceOf(p, o.face);
    return E.blink(p, o.x, o.y, { anywhere: o.anywhere, margin: o.margin, vel: o.vel, stop: o.stop ?? !o.vel, face: face ?? undefined });
  }
  function script(p, s) { if (s) scripts.set(p, { vx: s.vx || 0, vy: s.vy || 0, face: s.face ?? null }); else scripts.delete(p); }

  const api = {
    apply, dash, blink, script,
    top(p) { const inp = world.frameInputs.get(p) || {}; const o = outs.get(p); return freeTop(p, inp, o?.dir || inp.dir || { x: 1, y: 0 }, null); },
    target(p) { return targets.get(p) || null; },
    driving(p) { const d = drives.get(p); return d && E.driving(p) ? { speed: d.speed, face: d.face, T: d.T } : null; },
    parseMode,
    reset() { scripts.clear(); outs.clear(); targets.clear(); },
    dispose() {
      offFilter();
      const i = world.stages.indexOf(stage); if (i >= 0) world.stages.splice(i, 1);
      const k = play.hooks?.inputs ? play.hooks.inputs.indexOf(postGate) : -1; if (k >= 0) play.hooks.inputs.splice(k, 1);
      for (const p of modded.keys()) p.ath?.removeMod?.(MOD_ID);
      modded.clear(); scripts.clear(); drives.clear(); outs.clear(); targets.clear();
    },
  };
  return api;
}
