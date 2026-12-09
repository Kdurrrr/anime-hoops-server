// Jumps and blocks (A4; directive 07 §14, §27 situations 3, 4, 7; docs/anime/play-defense.md). B:Z: Space without the
// ball is a jump; it has a cooldown (parity jump.cooldown, from landing); a block makes a LOOSE ball (block.outcome);
// dunks are blockable from the front, sometimes from the side (a band that narrows with the jump's timing: no roll),
// never from behind (block.dunk, contracts.js approachSide); defenders intercept passes by jumping into the lane (A6's pass.interceptRule sweeps reachVolume).
//
// ACT.JUMP: load (jump.load) -> air (until the body lands) -> land (jump.land). The body jumps with the engine's own
// physics (p.requestJump), its takeoff speed set to the parity jump (jump.height with the engine gravity: airtime
// jump.air for everyone). The block volume is live from block.active.from to .to after takeoff: a cylinder of
// block.r around the jumper, from p.z + block.z0 to p.z + block.reach - jump.height (= block.reach at the apex), so it
// rises and falls with the jumper. Each substep the resolve pass ('block' slot, before the ball moves) sweeps every
// blockable ball's path for this substep (engine.sweep: segment vs cylinder, no tunnelling at any speed) through
// every live volume. One block per jump (block.perJump). A jump never blocks again before it lands, and the next jump
// waits for the cooldown.
//
// What is blockable comes from A5's shoot.blockableNow(p) -> { ball, kind?, held?, mul? } (mul: a fade's
// fade.blockMul on the radius); until A5's SHOOT is registered, any rising, unjudged shot ball counts. Abilities and
// tests can add sources (addSource). Protection: PROT.BLOCK (ordinary volumes) / PROT.BLOCK_ABILITY (ability volumes)
// and PROT.BALL on the shooter, or on the released ball's ctx.protect. Request 14: decided by play.contest (contest.js:
// also PROT.CINE / score.cine, a window's special-counter list, a committed score; a HARDENED window lets an ordinary
// block through only from the front, near the jump's apex, with a smaller reach - Silver's Titan Smash).
//
//   install(play) -> play.block
//     reachVolume(p) -> { x, y, z0, z1, r } | null     p's hands while airborne in the block window
//     addVolume(p, vol | (p) => vol, { until, source, counter = source, ability = true, sides, once, kinds, outcome,
//                                      filter }) -> off()   (counter: the special-counter id a window's counters list names)
//                                                     an ability's extra block volume (LOCK's dome). Directive 08:
//                                                     outcome 'capture' (the blocker takes the ball: Snatch Block,
//                                                     Emperor's Reach) | 'loose' | 'deflect' | null (parity
//                                                     block.outcome, the default); filter(c) -> bool per candidate
//                                                     { ball, by, kind, held }
//     addStance(p, { range, kinds, outcome = 'capture', until, source, filter, z1 }) -> off()   a reactive stance:
//                                                     catches (or blocks) eligible shots / dunks of opponents whose
//                                                     ball passes within `range` ft of p while it lasts (an ability
//                                                     volume: PROT.BLOCK_ABILITY / PROT.BALL protect against it)
//     unblockable(p, { by = 'ordinary' | 'all', dur, source, counters, untilAct }) -> window   p's shots / finishes can't be
//                                                     blocked by ordinary (jump) blocks - 'all': by ability volumes
//                                                     either; counters: the special counters that still go through;
//                                                     untilAct: tied to that action's run (play.protect.open)
//     harden(p, { dur, to, source, mul, needApex, needSide, untilAct }) -> window   "difficult to block" (request 14): an
//                                                     ordinary block lands only from needSide, at a timing >= needApex,
//                                                     with the reach x mul; ability blocks as usual
//     dunkSide(dunker, blocker) -> 'front' | 'side' | 'rear'
//     addSource(fn) -> off()                           fn(play) -> [{ ball, by, kind, held, mul }]
//     jumping(p) -> { phase, airT, blocks } | null     stats(p)
// Events: EV.BLOCK { who, shooter, kind, side, ability, outcome, at, source }.
// Space with the ball: a plain jump only where play.finish.kind(p) says 'jump' (a layup or dunk spot is A5's finish:
// the press is refused 'bad spot' once A5's LAYUP / DUNK are registered).
import { P } from '../parity/index.js';
import { ACT, REASON, EV, PROT, PROT_KIND, approachSide, angDiff } from './contracts.js';
import { registerAction, getAction } from './actions.js';
import { defStats } from './steal.js';
import { G } from '../../mathx.js';

const FINISH_ACTS = [ACT.SHOOT, ACT.PUMP_FAKE, ACT.LAYUP, ACT.DUNK];
// (directive 10: the jumper's own jump height - a pp.jump.height mod, STAR's Animalistic - sets his takeoff speed)
const jv = (p = null) => Math.sqrt(2 * G * P('jump.height', p));
// the jumper's apex time: the parity air time scaled by his jump (exactly jump.air / 2 without a mod)
const apexOf = (p = null) => (P('jump.air') / 2) * Math.sqrt(P('jump.height', p) / P('jump.height'));

registerAction({
  id: ACT.JUMP,
  requires: { ball: 'any', grounded: true, live: true },
  check(c) {
    const p = c.p;
    if (p.jumpState && p.jumpState.phase !== 'land') return REASON.BUSY;
    if (p.move?.shot) return REASON.BUSY;
    if (p.ball) {
      let k = 'jump';
      try { k = c.play.finish?.kind?.(p) || 'jump'; } catch { k = 'jump'; }
      if (k !== 'jump' && getAction(k === 'dunk' ? ACT.DUNK : ACT.LAYUP)) return REASON.BAD_SPOT;
    }
    return null;
  },
  phases: (c) => [['load', c.P('jump.load')], ['air', c.P('jump.air') + 0.5], ['land', c.P('jump.land')]],
  move: { load: 'slow:0.5', air: 'free', land: 'free' },
  takes: { moves: ['jump'] },
  legacy: ['jump'],
  enter: {
    load(c) {
      c.data.blocks = 0; c.data.tookOff = false; c.data.landed = false;
      c.p.requestJump(1, { loadT: c.P('jump.load'), jv: jv(c.p) });
      defStats(c.play, c.p).jumps++;
    },
    land(c) { landed(c); },
  },
  step(c, h) {
    const p = c.p, d = c.data;
    if (!d.tookOff && p.grounded === false) {
      // the parity takeoff speed, whatever the athlete's crouch or wobble (one substep of gravity already applied)
      d.tookOff = true; d.t0air = c.play.now() - h;
      p.vz = jv(p) - G * h; p.z = Math.max(p.z, 0.01 + p.vz * h);
      if (!p.ball) airPush(c);
    }
    if (c.phase === 'load' && !d.tookOff && c.phaseT > c.phaseDur + 0.2) c.play.actions.end(p, 'noTakeoff', ACT.JUMP);
    if (c.phase === 'air' && d.tookOff && p.grounded) c.run.phaseT = Math.max(c.run.phaseT, c.phaseDur);
    // the lunge holds through the air (the airborne grip would bleed it): the along-direction speed is kept at
    // block.airPush.hold x speed until landing
    if (d.push && d.tookOff && !p.grounded) {
      const A = c.P('block.airPush'), along = p.vel.x * d.push.x + p.vel.y * d.push.y, keep = A.speed * A.hold;
      if (along < keep) { p.vel.x += d.push.x * (keep - along); p.vel.y += d.push.y * (keep - along); }
    }
  },
  end(c) { landed(c); },
});
// The block lunge (user request 2026-12-04, an original top-down adaptation): a jump without the ball pushes the
// jumper a little the way he goes - toward args.toward (the AI's shooter / lane point), else the move keys held,
// else his run; standing still, straight up - so a contest closes the gap and a guarded three is harder to get off. The air keeps the velocity
// (rig grip 0.1 airborne). The along-direction speed is raised to at least block.airPush.speed, capped at .max.
function airPush(c) {
  const p = c.p, A = c.P('block.airPush');
  if (!A || !(A.speed > 0)) return;
  let dx = 0, dy = 0;
  const to = c.args?.toward;
  if (to) { dx = to.x - p.pos.x; dy = to.y - p.pos.y; }
  // (the held keys and the run count for a human only: the AI says where it lunges, args.toward, or goes straight up)
  const human = !!c.play.input?.isHuman?.(p);
  if (human && Math.hypot(dx, dy) < 0.5) { const s = c.play.world.frameInputs?.get(p)?.dir; dx = s?.x || 0; dy = s?.y || 0; }   // the held move keys
  if (human && Math.hypot(dx, dy) < 1e-3) { dx = p.vel.x; dy = p.vel.y; if (Math.hypot(dx, dy) < A.minRun) { dx = 0; dy = 0; } }
  // (standing still with nothing held: straight up - a jump in a passing lane stays in the lane)
  const l = Math.hypot(dx, dy); if (l < 1e-3) return;
  const ux = dx / l, uy = dy / l;
  const along = p.vel.x * ux + p.vel.y * uy, add = Math.max(0, Math.min(A.max, Math.max(along, A.speed)) - along);
  p.vel.x += ux * add; p.vel.y += uy * add;
  c.data.push = { x: ux, y: uy, add };
  c.play.emit?.('play:block.push', { who: p, dir: { x: ux, y: uy }, add });
}

function landed(c) {
  if (c.data.landed) return;
  c.data.landed = true;
  if (c.data.tookOff || c.phase !== 'load') c.play.actions.setCooldown(c.p, ACT.JUMP, c.P('jump.cooldown'));
}

export function install(play) {
  const world = play.world, E = play.engine;
  const now = () => play.now();
  const volumes = [], sources = [];

  const jumpRun = (p) => p?.play?.runs?.find((r) => r.id === ACT.JUMP && !r.done) || null;
  // (directive 10: the block window is the jumper's own - pp.block.active.from / .to, Animalistic's longer window)
  function inWindow(run, p = null) {
    if (!run?.data?.tookOff) return false;
    const t = now() - run.data.t0air;
    return t >= P('block.active.from', p) - 1e-9 && t <= P('block.active.to', p) + 1e-9;
  }
  function reachVolume(p) {
    const run = jumpRun(p);
    if (!run || p.grounded !== false || p.down || !inWindow(run, p)) return null;
    const z = p.z || 0;
    return { x: p.pos.x, y: p.pos.y, r: P('block.r', p), z0: z + P('block.z0'), z1: z + P('block.reach', p) - P('jump.height') };
  }
  function addVolume(p, vol, { until = Infinity, source = null, counter = null, ability = true, sides = null, once = false, kinds = null, outcome = null, filter = null } = {}) {
    const V = { p, vol, until, source, counter: counter ?? source, ability, sides: sides ?? P('block.ability.sides'), once, kinds, outcome, filter, id: Symbol('vol') };
    volumes.push(V);
    return () => { const i = volumes.indexOf(V); if (i >= 0) volumes.splice(i, 1); };
  }
  function heading(q) {
    const v = q.vel || { x: 0, y: 0 };
    if (Math.hypot(v.x, v.y) > 2) return Math.atan2(v.y, v.x);
    const h = play.attackHoop(q);
    if (h) return Math.atan2(h.y - q.pos.y, h.x - q.pos.x);
    return q.facing ?? 0;
  }
  const dunkSide = (dunker, blocker) => approachSide(dunker.pos, blocker.pos, heading(dunker), P('block.dunk'));

  // what can be blocked this substep
  function kindOf(q) { return play.actions.is(q, ACT.DUNK) ? 'dunk' : play.actions.is(q, ACT.LAYUP) ? 'layup' : 'shot'; }
  function candidates() {
    const out = [], seen = new Set();
    for (const q of world.athletes) {
      let info = null;
      try { info = play.shoot?.blockableNow?.(q) || null; } catch (e) { play.report(e, 'shoot.blockableNow'); }
      if (!info?.ball || seen.has(info.ball)) continue;
      seen.add(info.ball);
      out.push({ ball: info.ball, by: q, kind: info.kind || kindOf(q), held: info.held ?? q.ball === info.ball, mul: info.mul ?? 1 });
    }
    for (const fn of sources) {
      let got = null;
      try { got = fn(play); } catch (e) { play.report(e, 'block source'); }
      for (const c of got || []) if (c?.ball && c.by && !seen.has(c.ball)) { seen.add(c.ball); out.push({ kind: 'shot', held: c.by.ball === c.ball, mul: 1, ...c }); }
    }
    if (!getAction(ACT.SHOOT)) {
      // (until A5 lands: a rising, unjudged shot ball)
      for (const b of E.gameBalls()) {
        if (b.heldBy || !b.shot || b.shot.judged || !(b.vz > 0) || seen.has(b)) continue;
        const by = b.shot.by || b.by;
        if (by) { seen.add(b); out.push({ ball: b, by, kind: 'shot', held: false, mul: 1 }); }
      }
    }
    return out;
  }
  function stillThere(c) {
    if (c.held) return c.by.ball === c.ball;
    if (!world.balls.includes(c.ball) || c.ball.heldBy) return false;
    return !c.ball.shot || !c.ball.shot.judged;
  }
  // the one decision (request 14: play.contest) - quiet: the claims are gathered every substep
  function decision(c, W) {
    const o = { defender: W.p, target: c.by, ball: c.ball, held: c.held, ability: !!W.ability, counter: W.V?.counter ?? null, quiet: true };
    if (play.contest?.preview) return play.contest.preview(c.held || c.kind !== 'tip' ? 'block' : 'tip', o);
    return { out: 'open' };
  }
  // the dunk rule: front yes, rear never, the side band by geometry and timing - no roll. Inside the side band
  // (block.dunk front..side, from the dunker's heading) the hands only reach the ball across a part of the band that
  // shrinks with how far the contact is from the jump's apex: at the apex the whole band, at the edge of the block
  // window only the front. An ability volume (no jump) counts as perfectly timed.
  function sideOk(c, blocker, run) {
    if (c.kind !== 'dunk') return { ok: true, side: null };
    const D = P('block.dunk'), side = dunkSide(c.by, blocker);
    if (side === 'front') return { ok: true, side };
    if (side === 'rear') return { ok: false, side };
    const a = Math.abs(angDiff(Math.atan2(blocker.pos.y - c.by.pos.y, blocker.pos.x - c.by.pos.x), heading(c.by)));
    const q = timing(run, blocker);
    return { ok: a <= D.front + (D.side - D.front) * q + 1e-9, side, q, a };
  }
  // 1 at the apex of the jump, 0 at the edges of the block window (a run of null: an ability volume, 1)
  function timing(run, p = null) {
    if (!run?.data?.tookOff) return 1;
    const t = now() - run.data.t0air, apex = apexOf(p);
    const half = Math.max(apex - P('block.active.from', p), P('block.active.to', p) - apex, 1e-6);
    return Math.max(0, Math.min(1, 1 - Math.abs(t - apex) / half));
  }

  function doBlock(blocker, c, V, run, side, hit, d = null) {
    if (!stillThere(c) || blocker.down) return false;
    if (run && run.data.blocks >= P('block.perJump')) return false;
    if (V && !volumes.includes(V)) return false;
    const outcome = V?.outcome || P('block.outcome'), b = c.ball, pop = P('block.pop');
    let dx = b.x - blocker.pos.x, dy = b.y - blocker.pos.y, l = Math.hypot(dx, dy);
    if (l < 1e-6) { dx = Math.cos(blocker.facing ?? 0); dy = Math.sin(blocker.facing ?? 0); l = 1; }
    const vel = { vx: (dx / l) * pop.back, vy: (dy / l) * pop.back, vz: pop.up };
    const at = { x: hit.x, y: hit.y, z: hit.z };
    let r;
    // (decided once more at the moment it applies, counted: the contest token goes with the ball move)
    const dec = play.contest?.attempt ? play.contest.attempt('block', { defender: blocker, target: c.by, ball: b, held: c.held, ability: !!V?.ability, counter: V?.counter ?? null }) : { out: 'open' };
    if (dec.out !== 'open' && dec.out !== 'harden') return false;
    if (outcome === 'capture') r = play.ball.transfer(c.held ? c.by : b, blocker, 'block', { force: !!V, contest: dec });
    else r = play.ball.loose(c.held ? c.by : b, { by: blocker, why: outcome === 'deflect' ? 'deflect' : 'block', vel, contest: dec });
    if (!r?.ok) return false;
    if (c.held) for (const rr of [...(c.by.play?.runs || [])]) if (FINISH_ACTS.includes(rr.id)) play.actions.end(c.by, 'blocked', rr.id);
    if (run) run.data.blocks++;
    if (V?.once) { const i = volumes.indexOf(V); if (i >= 0) volumes.splice(i, 1); }
    defStats(play, blocker).blocks++; defStats(play, c.by).blockedOn++;
    const info = { who: blocker, shooter: c.by, kind: c.kind, side, ability: !!V?.ability, outcome, at, source: V?.source ?? 'jump', held: c.held, cls: dec.cls };
    play.emit(EV.BLOCK, info);
    return { blocked: c.kind, side, outcome };
  }

  function claims(pl, h) {
    if (!E.isLive()) return null;
    const t = now();
    for (let i = volumes.length - 1; i >= 0; i--) if (t >= volumes[i].until - 1e-9 || !world.athletes.includes(volumes[i].p)) volumes.splice(i, 1);
    const vols = [];
    for (const p of world.athletes) {
      const v = reachVolume(p);
      if (v) { const run = jumpRun(p); if (run.data.blocks < P('block.perJump')) vols.push({ p, v, V: null, run, key: `run${run.seq ?? ''}@${run.t0}`, ability: false, sides: true }); }
    }
    for (const V of volumes) {
      const v = typeof V.vol === 'function' ? V.vol(V.p) : V.vol;
      if (v) vols.push({ p: V.p, v, V, run: null, key: V.id.toString() + V.p.seed, ability: V.ability, sides: V.sides, kinds: V.kinds, filter: V.filter });
    }
    if (!vols.length) return null;
    const cands = candidates();
    if (!cands.length) return null;
    const out = [];
    for (const c of cands) {
      const b = c.ball, path = c.held ? { x: b.x, y: b.y, z: b.z, vx: c.by.vel.x, vy: c.by.vel.y, vz: c.by.vz || 0 } : b;
      const speed = Math.hypot(path.vx || 0, path.vy || 0, path.vz || 0);
      for (const W of vols) {
        if (W.p === c.by || E.sameTeam(W.p, c.by) || W.p.down) continue;
        if (W.kinds && !W.kinds.includes(c.kind)) continue;
        if (W.filter) { let ok = false; try { ok = !!W.filter(c); } catch (e) { play.report(e, 'block filter'); } if (!ok) continue; }
        const dec = decision(c, W);
        if (dec.out !== 'open' && dec.out !== 'harden') continue;
        const H = dec.out === 'harden' ? dec.harden : null;
        const vol = { ...W.v, r: W.v.r * (c.mul ?? 1) * (H ? H.mul : 1) };
        const hit = E.sweep(path, h, vol);
        if (!hit) continue;
        const s = W.sides ? sideOk(c, W.p, W.run) : { ok: true, side: c.kind === 'dunk' ? dunkSide(c.by, W.p) : null };
        if (!s.ok) continue;
        // a hardened finish: only from the front (dunkSide, else the shooter's facing), only near the jump's apex
        if (H) {
          const side = s.side || approachSide(c.by.pos, W.p.pos, heading(c.by), P('block.dunk'));
          if (H.needSide === 'front' && side !== 'front') continue;
          if (timing(W.run, W.p) < H.needApex - 1e-9) continue;
        }
        out.push({ by: W.p, target: c.by, d: hit.t * speed * h, kind: W.ability ? 'blockAbility' : 'block', apply: () => doBlock(W.p, c, W.V, W.run, s.side, hit, dec) });
      }
    }
    return out.length ? out : null;
  }
  const off = play.resolve.register('block', 'block.volume', claims);

  // a reactive stance (Emperor's Reach): a tall cylinder of `range` around p, an ability volume that captures
  function addStance(p, { range = 4, kinds = ['shot', 'dunk', 'layup'], outcome = 'capture', until = Infinity, source = null, filter = null, z1 = 14, sides = false } = {}) {
    return addVolume(p, (q) => (q.down ? null : { x: q.pos.x, y: q.pos.y, r: range, z0: 0, z1 }), { until, source, ability: true, sides, kinds, outcome, filter });
  }
  function unblockable(p, { by = 'ordinary', dur = null, to = null, source = 'unblockable', counters = null, untilAct = null } = {}) {
    const w = play.protect.open(p, PROT.BLOCK, { dur, to, source, counters, untilAct });
    if (by === 'all') play.protect.open(p, PROT.BLOCK_ABILITY, { dur, to, source, counters, untilAct });
    return w;
  }
  // "difficult to block" (request 14 §15): the ordinary block is not refused, it is hardened
  function harden(p, { dur = null, to = null, source = 'harden', mul, needApex, needSide, untilAct = null } = {}) {
    const H = {}; if (mul != null) H.mul = mul; if (needApex != null) H.needApex = needApex; if (needSide != null) H.needSide = needSide;
    return play.protect.open(p, PROT.BLOCK, { dur, to, source, kind: PROT_KIND.HARDEN, harden: H, untilAct });
  }

  return {
    reachVolume, addVolume, addStance, unblockable, harden, dunkSide, timing,
    addSource(fn) { sources.push(fn); return () => { const i = sources.indexOf(fn); if (i >= 0) sources.splice(i, 1); }; },
    volumes: () => volumes.map((V) => ({ p: V.p, until: V.until, source: V.source, ability: V.ability, outcome: V.outcome || null })),
    jumping(p) {
      const r = jumpRun(p); if (!r) return null;
      return { phase: r.phases[r.i]?.[0], airT: r.data.tookOff ? now() - r.data.t0air : null, blocks: r.data.blocks || 0, window: inWindow(r, p), from: P('block.active.from', p), to: P('block.active.to', p), jv: jv(p) };
    },
    stats: (p) => ({ ...defStats(play, p) }),
    reset() { volumes.length = 0; },
    dispose() { off(); volumes.length = 0; sources.length = 0; },
  };
}
