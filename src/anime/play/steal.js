// Steals (A4; directive 07 §9, §13.3, §27; docs/anime/play-defense.md). B:Z: E without the ball (K here).
//
// The STEAL action: startup -> active (the hitbox is live, one result per attempt) -> recovery, all sim seconds from
// parity; the cooldown starts at the press. Results are decided only in the resolve pass ('steal' slot):
//   - success: the ball goes straight to the stealer through play.ball.transfer(holder, stealer, 'steal'); the victim's
//     ball actions end, the stealer skips his recovery (steal into fast break);
//   - into dribble frames (protect.stealOutcome ANKLE): the stealer is ankle-broken (play.ankle.trigger, cause
//     failedStealAnkle) - no roll; an immune stealer (Unbreakable) is just refused;
//   - into i-frames (a pump fake, an ability window) or PROT.BALL: refused - a plain recovery, nobody falls;
//   - an airborne holder's ball (a shooter in the air): a deflection (parity steal.air), a block-class event that
//     respects block protection - never a steal. Request 14 (play.contest): the same decision as an ordinary jump
//     block - PROT.BLOCK, PROT.CINE / score.cine, a committed score, a hardened window (a swipe never meets its apex
//     rule) - and the dunk side rule (never from behind); a refused one is a plain recovery;
//   - nothing in reach for the whole window: a whiff - a plain recovery (steal.whiffAnkle off).
// The hitbox: the handler within steal.range x steal.dirMul[front|side|rear] (where the stealer stands relative to the
// handler's facing), inside the stealer's reach cone around his lunge direction, the ball no higher than steal.maxZ
// above the stealer's feet (a jump raises it: jump + steal runs concurrently, matrix 'jump.*.steal' = C). Airborne, the
// lunge's 1.5 ft is in the reach from the start plus steal.airReach (a ground lunge can't move a body in the air).
//
//   install(play) -> play.steal
//     resolveAbility(stealer, target, { pierce, force }) -> { ok, reason, out }   a Style ability's steal (its own
//                    geometry) through the same protection rules and the same transfer
//     hitbox(stealer, target, dir?) -> { hit, d, side, range, inCone, z }         the geometry, for the AI and overlays
//     stats(p) -> { attempts, steals, whiffs, ankled, refused, deflects }
// Events: EV.STEAL { who, target, result: 'steal' | 'whiff' | 'ankle' | 'refused' | 'deflect', side, ability }.
import { P } from '../parity/index.js';
import { ACT, REASON, EV, PROT, STEAL_OUT, CAUSE, angDiff, approachSide } from './contracts.js';
import { registerAction } from './actions.js';
import { addHandFilter } from '../core/engine.js';

const BALL_ACTS = [ACT.DRIBBLE, ACT.SHOOT, ACT.PUMP_FAKE, ACT.LAYUP, ACT.DUNK, ACT.PASS, ACT.CATCH];

// the defensive record of an athlete (play/index.js newRec data; cleared with the play record)
export function defStats(play, p) {
  const d = play.rec(p).data;
  return d.defense || (d.defense = { attempts: 0, steals: 0, whiffs: 0, ankled: 0, refused: 0, deflects: 0, jumps: 0, blocks: 0, ankles: 0, stolenFrom: 0, blockedOn: 0 });
}

// where a steal reaches: the player's aim (mouse, face lock, an AI's setAim); with only the context aim, at the ball
// as it is now (the frame's aim was computed before this press moved anything)
function lungeAim(play, p) {
  const a = play.input.aim(p);
  if (a && a.src !== 'context') return a.ang;
  const b = play.gameBall();
  if (b && b !== p.ball && Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > 1e-6) return Math.atan2(b.y - p.pos.y, b.x - p.pos.x);
  return a?.ang ?? p.facing ?? 0;
}

registerAction({
  id: ACT.STEAL,
  requires: { ball: 'none', live: true },
  phases: (c) => [['startup', c.P('steal.startup')], ['active', c.P('steal.active')], ['recovery', c.P('steal.recovery')]],
  commitAt: 'startup',
  cooldown: (c) => c.P('steal.cooldown'),
  move: (c) => (c.phase === 'active' ? 'scripted' : `slow:${c.P('steal.slow')}`),
  takes: { moves: ['swipe'], def: true },
  legacy: ['swipe'],
  enter: {
    startup(c) {
      const a = c.args?.dir;
      c.data.ang = typeof a === 'number' ? a : a && (a.x || a.y) ? Math.atan2(a.y, a.x) : lungeAim(c.play, c.p);
      c.data.result = null;
      defStats(c.play, c.p).attempts++;
    },
    active(c) {
      const v = c.P('steal.lunge') / Math.max(1e-3, c.phaseDur);
      c.play.move?.script?.(c.p, { vx: Math.cos(c.data.ang) * v, vy: Math.sin(c.data.ang) * v, face: c.data.ang });
    },
    recovery(c) {
      c.play.move?.script?.(c.p, null);
      if (c.data.result) return;
      c.data.result = 'whiff';
      defStats(c.play, c.p).whiffs++;
      c.play.emit(EV.STEAL, { who: c.p, target: null, result: 'whiff', side: null, ability: false });
      if (c.P('steal.whiffAnkle')) c.play.ankle?.trigger?.(c.p, null, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: { x: Math.cos(c.data.ang), y: Math.sin(c.data.ang) } });
    },
  },
  end(c) { c.play.move?.script?.(c.p, null); },
});

export function install(play) {
  const world = play.world, E = play.engine;
  const now = () => play.now();
  const live = (q) => world.athletes.includes(q);

  function hitbox(p, q, ang = null) {
    const out = { hit: false, d: Infinity, side: null, range: 0, inCone: false, z: null };
    if (!p || !q?.ball) return out;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    const side = approachSide(q.pos, p.pos, q.facing ?? 0, P('steal.sides'));
    // in the air the lunge can't move the body, so its reach is added at once, plus the jump's own extension
    // (jump + steal "extends defensive pressure": never shorter than the grounded steal)
    const air = p.grounded === false;
    const range = P('steal.range', p) * (P('steal.dirMul')[side] ?? 1) + (air ? P('steal.lunge') + P('steal.airReach', p) : 0);
    const a = ang ?? lungeAim(play, p);
    const inCone = d < 0.5 || Math.abs(angDiff(Math.atan2(dy, dx), a)) <= P('steal.cone', p) + 1e-9;
    const z = q.ball.z ?? 0, zOk = z <= (p.z || 0) + P('steal.maxZ', p) + 1e-9;
    const sideOk = side !== 'rear' || P('steal.rearOk');
    Object.assign(out, { d, side, range, inCone, z, hit: d <= range + 1e-9 && inCone && zOk && sideOk });
    return out;
  }
  const activeRun = (p) => p.play?.runs?.find((r) => r.id === ACT.STEAL && r.phases[r.i]?.[0] === 'active' && !r.data.result) || null;
  // skip the rest of the active window (a refused or deflected steal goes straight to its recovery)
  const toRecovery = (run) => { if (run.phases[run.i]?.[0] === 'active') run.phaseT = Math.max(run.phaseT, run.phases[run.i][1]); };
  const airborne = (q) => q.grounded === false || (q.z || 0) > 0.3;
  function endBallRuns(q, why) {
    for (const r of [...(q.play?.runs || [])]) if (BALL_ACTS.includes(r.id)) play.actions.end(q, why, r.id);
  }
  function report(p, q, result, side, ability, extra = {}) {
    const S = defStats(play, p);
    if (result === 'steal') { S.steals++; if (q) defStats(play, q).stolenFrom++; }
    else if (result === 'ankle') S.ankled++;
    else if (result === 'refused') S.refused++;
    else if (result === 'deflect') S.deflects++;
    play.emit(EV.STEAL, { who: p, target: q, result, side, ability, ...extra });
  }
  // what an ordinary (or ability) steal does to q's ball right now: { out: OPEN | ANKLE | REFUSED, why, dec }
  // (request 14: decided by play.contest - the steal windows, dribble frames, exposed sides, PROT.BALL, PROT.CINE,
  // score.cine and a committed score; the shot rules below stay the steal's own)
  function outcome(p, q, { ability = false, pierce = [], attack = null } = {}) {
    const dec = play.contest?.attempt ? play.contest.attempt('steal', { defender: p, target: q, ability, pierce, attack }) : null;
    if (dec) {
      if (dec.out === 'punish') return { out: STEAL_OUT.ANKLE, why: dec.why, dec };
      if (dec.out === 'refused') return { out: STEAL_OUT.REFUSED, why: dec.why === PROT.BALL ? 'ball' : dec.why || 'protected', dec };
    } else {
      if (play.protect.has(q, PROT.BALL)) return { out: STEAL_OUT.REFUSED, why: 'ball' };
      const o = play.protect.stealOutcome(p, q, { ability, pierce });
      if (o.out !== STEAL_OUT.OPEN) return { out: o.out, why: o.window?.kind || 'protected' };
    }
    if (!ability) {
      // the rules the research gives for shots, belt and braces (A5 opens the windows itself)
      // (the fake motion only: the root after it is stealable - bbz-gameplay §11, A5's i-frame window covers 'fake')
      const fk = q.play?.runs?.find((r) => r.id === ACT.PUMP_FAKE && !r.done);
      if (fk && fk.phases[fk.i]?.[0] === 'fake' && P('fake.protect')) return { out: STEAL_OUT.REFUSED, why: 'pumpFake' };
      if (play.actions.is(q, ACT.SHOOT) && !P('steal.shotPrep')) return { out: STEAL_OUT.REFUSED, why: 'shotPrep' };
    }
    return { out: STEAL_OUT.OPEN, why: null, dec };
  }

  function resolveSteal(p, q, run, g) {
    if (run.done || run.data.result || run.phases[run.i]?.[0] !== 'active') return false;
    if (!q.ball || p.ball || p.down || !live(q) || E.sameTeam(p, q)) return false;
    if (airborne(q)) {
      // the ball in the air with its holder: a block-class deflection, never a steal
      if (P('steal.air') !== 'deflect') return false;
      const refuse = (why) => { run.data.result = 'refused'; toRecovery(run); report(p, q, 'refused', g.side, false, { why }); return { result: 'refused', side: g.side }; };
      const dec = play.contest?.attempt ? play.contest.attempt('deflect', { defender: p, target: q, ability: false }) : { out: play.protect.has(q, PROT.BLOCK) || play.protect.has(q, PROT.BALL) ? 'refused' : 'open' };
      if (dec.out !== 'open') return refuse(dec.out === 'harden' ? 'hardened' : 'block');
      // (the dunk side rule of the block: a dunk is never deflected from behind)
      if (play.actions.is(q, ACT.DUNK) && play.block?.dunkSide?.(q, p) === 'rear') return refuse('side');
      const dx = q.ball.x - p.pos.x, dy = q.ball.y - p.pos.y, l = Math.hypot(dx, dy) || 1, pop = P('block.pop');
      const r = play.ball.loose(q, { by: p, why: 'deflect', vel: { vx: (dx / l) * pop.back, vy: (dy / l) * pop.back, vz: pop.up }, contest: dec });
      if (!r.ok) return false;
      endBallRuns(q, 'deflected');
      run.data.result = 'deflect'; toRecovery(run);
      report(p, q, 'deflect', g.side, false);
      return { result: 'deflect', side: g.side };
    }
    const o = outcome(p, q);
    if (o.out === STEAL_OUT.ANKLE) {
      run.data.result = 'ankle';
      report(p, q, 'ankle', g.side, false, { why: o.why });
      play.ankle?.trigger?.(p, q, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: { x: Math.cos(run.data.ang), y: Math.sin(run.data.ang) }, source: 'steal' });
      return { result: 'ankle', side: g.side };
    }
    if (o.out === STEAL_OUT.REFUSED) {
      run.data.result = 'refused'; toRecovery(run);
      report(p, q, 'refused', g.side, false, { why: o.why });
      return { result: 'refused', side: g.side };
    }
    const r = play.ball.transfer(q, p, 'steal', { contest: o.dec || { out: 'open' } });
    if (!r.ok) {
      // (q14-protect3: a gate that says no for good - a reservation's ball - answers 'refused' at once; anything else
      // was contested this frame: the window stays open)
      if (r.reason === REASON.RESERVED || r.reason === 'ball reserved' || r.reason === 'protected') {
        run.data.result = 'refused'; toRecovery(run);
        report(p, q, 'refused', g.side, false, { why: r.reason === 'protected' ? 'protected' : 'reserved' });
        return { result: 'refused', side: g.side };
      }
      return false;
    }
    run.data.result = 'steal';
    endBallRuns(q, 'stolen');
    play.actions.end(p, 'stole', ACT.STEAL);
    report(p, q, 'steal', g.side, false);
    return { result: 'steal', side: g.side };
  }

  function claims() {
    const qs = play.multiBall?.() ? play.holders() : [play.holder()].filter(Boolean);    // (the lobby: any holder)
    if (!qs.length) return null;
    const out = [];
    for (const q of qs) for (const p of world.athletes) {
      if (p === q || p.ball) continue;
      const run = activeRun(p);
      if (!run || E.sameTeam(p, q)) continue;
      const g = hitbox(p, q, run.data.ang);
      if (!g.hit) continue;
      out.push({ by: p, target: q, d: g.d, kind: 'steal', apply: () => resolveSteal(p, q, run, g) });
    }
    return out.length ? out : null;
  }
  const off = play.resolve.register('steal', 'steal.ordinary', claims);
  // the engine's physical hands never touch the ball in this world (no strips, pokes or hand blocks): steals and
  // blocks are these actions now. Through the engine's hand filter, scoped to this world, removed on dispose.
  // (Not takes.hands / world.noHands: play/index.js engineOff saves `true` as the 'previous' value on its second
  // frame and puts it back on dispose - reported to the lead.)
  const offHands = addHandFilter(() => false, world);

  function resolveAbility(p, q, { pierce = [], attack = null } = {}) {
    if (!p || !q?.ball || q === p) return { ok: false, reason: REASON.NO_TARGET, out: null };
    if (p.ball) return { ok: false, reason: REASON.HAS_BALL, out: null };
    const o = outcome(p, q, { ability: true, pierce, attack });
    if (o.out === STEAL_OUT.ANKLE) {
      report(p, q, 'ankle', null, true, { why: o.why });
      play.ankle?.trigger?.(p, q, { cause: CAUSE.FAILED_STEAL_ANKLE, source: 'ability' });
      return { ok: false, reason: 'ankle', out: o.out };
    }
    if (o.out === STEAL_OUT.REFUSED) { report(p, q, 'refused', null, true, { why: o.why }); return { ok: false, reason: 'protected', out: o.out }; }
    const r = play.ball.transfer(q, p, 'steal', { contest: o.dec || { out: 'open' } });
    if (!r.ok) return { ok: false, reason: r.reason, out: o.out };
    endBallRuns(q, 'stolen');
    defStats(play, p).attempts++;
    report(p, q, 'steal', null, true);
    return { ok: true, reason: null, out: o.out };
  }

  return {
    resolveAbility, hitbox,
    stats: (p) => ({ ...defStats(play, p) }),
    reset() {},
    dispose() { off(); offHands(); },
  };
}
