// The evasive dribble and its charges (A3; directive §8, docs/anime/GAMEPLAY-PLAN.md part 1.4 and 2.3,
// docs/anime/play-move.md). Basketball: Zero's dribble is an evasive resource, not the bounce: the ordinary bounce
// never costs anything (the engine keeps doing it); the dribble action is a short protected burst.
//
//   - It needs the ball, a charge and the ground. It commits ONE charge (only when it really starts: a refused press -
//     busy, cooldown, no ball, no charges - costs nothing), then bursts in the pressed direction relative to the aim:
//     forward / back / left / right / diagonals, distances from parity (back farthest). A diagonal never travels
//     farther than the longer of its two neighbouring straight moves. No direction: parity 'dribble.neutral'.
//   - The burst is an engine drive with the ball palmed ('carry'): nothing to fumble. The body keeps facing the aim,
//     and stops on a planted foot when the parity distance is reached (dribble.plant).
//   - Its active phase opens dribble frames (PROT.STEAL, kind PROT_KIND.DRIBBLE; also steal.ability when parity
//     dribble.protect.ability): a steal into them fails and ankle-breaks the stealer (A4 resolves that).
//   - Charges come back ALL AT ONCE on a timer (parity dribble.regen.*), never because you stopped moving. Event refills
//     (a catch, a steal, a score...) only where parity 'dribble.refresh' says so: all off by default.
//   - A dribble pressed during the previous one's recovery chains (the recovery is cancelled, parity matrix) and
//     travels dribble.chainMul as far; none can start before the burst is over (cooldown dribble.minGap).
//
//   play.dribble.evade(p, { dir, src, free, dist, distMul }) -> { ok, reason, buffered }
//        = play.input.press(p, ACT.DRIBBLE, args). dir: a world vector {x, y}, a word relative to the aim
//        ('forward' | 'back' | 'left' | 'right'), or null (neutral). free: no charge (an ability's own evasive
//        dribble); dist / distMul: an ability's distance.
//   play.dribble.charges(p) -> { n, max, refillAt }    refillAt: sim time the charges come back (null when full)
//   play.dribble.refill(p, why) -> bool               an event refill, only if parity dribble.refresh[why]
//   play.dribble.set(p, n)                            (dev / tests) set the count; no timer change
//   play.dribble.burst(p) -> { dir, rel, dist, T, chained, t0, x0, y0 } | null    the burst running now
// Events (the Styles bus): EV.CHARGES { who, n, max, refillAt, why } on every change ('spend' | 'regen' | 'refill' |
// 'max' | 'set' | 'refund'); DRIBBLE_EV { who, phase: 'burst' | 'plant' | 'end', dir, rel, dist, T, chained } for the
// presentation's ball sync (the hand swap, the trail); act:fail { reason } from actions.js for a refused press.
import { P } from '../parity/index.js';
import { ACT, REASON, PROT, PROT_KIND, EV, relDir, norm } from './contracts.js';
import { registerAction } from './actions.js';

export const DRIBBLE_EV = 'play:dribble';          // (proposed for contracts.js EV.DRIBBLE)
const ST = new WeakMap();                          // play -> this module's internals (the action hooks find them)
const DIRS = { forward: 0, back: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };

// the burst distance (ft) for a direction relative to the aim: cardinal from parity; a diagonal from parity, never
// more than the longer of its two neighbours
export function burstDist(rel, d, p = null) {
  const f = P('dribble.dist.forward', p), b = P('dribble.dist.back', p), s = P('dribble.dist.side', p);
  if (rel === 'forward' || rel === 'neutral') return f;
  if (rel === 'back') return b;
  if (rel === 'left' || rel === 'right') return s;
  // a diagonal: forward-ish or back-ish by the sign of the projection on the aim
  const cap = d && d.fwd < 0 ? Math.max(b, s) : Math.max(f, s);
  return Math.min(P('dribble.dist.diag', p), cap);
}

// directive 10 (A07): the dribble's execution speed (pp.dribble.speedMul: GOLD Vision's faster dribbles) divides every
// phase, the gap and the protection window; its distance (pp.dribble.distMul) is separate. Exactly 1 without a mod.
export const dribbleSpeed = (p) => Math.max(0.25, P('dribble.speedMul', p));
registerAction({
  id: ACT.DRIBBLE,
  requires: { ball: 'own', grounded: true, live: true },
  check: (ctx) => { const s = ST.get(ctx.play); return s ? s.check(ctx) : REASON.NOT_BUILT; },
  phases: (ctx) => { const k = dribbleSpeed(ctx?.p); return [['startup', P('dribble.startup') / k], ['active', P('dribble.active') / k], ['recovery', P('dribble.recovery') / k]]; },
  commitAt: 'startup',
  cooldown: (ctx) => P('dribble.minGap', ctx.p) / dribbleSpeed(ctx.p),
  commit: (ctx) => ST.get(ctx.play)?.commit(ctx),
  move: (ctx) => (ctx.phase === 'active' ? 'scripted' : ctx.phase === 'recovery' ? P('dribble.recoveryMove') : 'locked'),
  protect: [{ cat: PROT.STEAL, kind: PROT_KIND.DRIBBLE, phase: 'active', from: (c) => P('dribble.protect.from') / dribbleSpeed(c?.p), to: (c) => P('dribble.protect.to') / dribbleSpeed(c?.p) }],
  takes: { arrows: true },
  legacy: ['arrows'],
  enter: {
    active: (ctx) => ST.get(ctx.play)?.burstStart(ctx),
    recovery: (ctx) => ST.get(ctx.play)?.burstEnd(ctx, 'phase'),
  },
  step: (ctx, h) => ST.get(ctx.play)?.step(ctx, h),
  end: (ctx, why) => ST.get(ctx.play)?.end(ctx, why),
});

export function install(play) {
  const E = play.engine, now = () => play.now();
  const chainAt = new Map();                       // p -> sim time its last dribble's recovery was cancelled by a press
  const bursts = new Map();                        // p -> the running burst

  // ---------------------------------------------------------------- charges
  const maxOf = (p) => Math.max(0, Math.round(P('dribble.charges', p)));
  function emit(p, c, why) { play.emit(EV.CHARGES, { who: p, n: c.n, max: c.max, refillAt: c.refillAt, why }); }
  function rec(p) {
    const r = play.rec(p), max = maxOf(p);
    let c = r.charges;
    if (!c) { c = r.charges = { n: max, max, refillAt: null, last: null, runFrom: null }; return c; }
    if (c.max !== max) {
      // a Zone / Style raising the maximum gives the new charge at once; lowering it trims what is left
      const d = max - c.max; c.max = max; c.n = Math.max(0, Math.min(max, c.n + Math.max(0, d)));
      if (c.n >= max) c.refillAt = null;
      emit(p, c, 'max');
    }
    return c;
  }
  function full(p, c, why) { c.n = c.max; c.refillAt = null; c.runFrom = null; emit(p, c, why); }
  function spend(p, c) {
    const t = now();
    c.n = Math.max(0, c.n - 1); c.last = t;
    const empty = P('dribble.regen.empty', p), partial = P('dribble.regen.partial', p);
    if (P('dribble.regen.trigger') === 'empty') {
      if (c.runFrom == null) c.runFrom = t;
      c.refillAt = c.n === 0 ? t + empty : c.runFrom + partial;
    } else c.refillAt = t + (c.n === 0 ? empty : partial);
    emit(p, c, 'spend');
  }
  function tick(t) {
    for (const p of play.world.athletes) {
      const c = p.play?.charges; if (!c) continue;
      rec(p);                                                         // (the maximum may have moved)
      if (c.refillAt == null || t < c.refillAt - 1e-9) continue;
      if (P('dribble.regen.mode') === 'perCharge') {
        c.n = Math.min(c.max, c.n + 1);
        c.refillAt = c.n < c.max ? c.refillAt + P('dribble.regen.partial', p) : null;
        if (c.n >= c.max) c.runFrom = null;
        emit(p, c, 'regen');
      } else full(p, c, 'regen');
    }
  }
  // the regen clock: a world stage (it runs before the play stage; its time is the end of the substep, the same clock
  // play.now() gives inside the play stage)
  const stage = (w, h) => { if (w === play.world && !play.disposed) tick(w.time + h); };
  play.world.stages.push(stage);

  // ---------------------------------------------------------------- direction
  function aimAng(p) { const a = play.input.aim(p); return a?.ang ?? p.facing ?? 0; }
  function resolveDir(p, args) {
    const aim = aimAng(p);
    let d = args.dir;
    if (typeof d === 'string') d = d in DIRS ? { x: Math.cos(aim + DIRS[d]), y: Math.sin(aim + DIRS[d]) } : null;
    if (d && Math.hypot(d.x, d.y) > 1e-6) {
      const u = norm(d.x, d.y), rel = relDir(u, aim);
      return { u, rel, fwd: u.x * Math.cos(aim) + u.y * Math.sin(aim) };
    }
    const nm = P('dribble.neutral');
    if (nm === 'refuse') return null;
    const a = nm === 'back' ? aim + Math.PI : nm === 'facing' ? p.facing ?? aim : aim;
    return { u: { x: Math.cos(a), y: Math.sin(a) }, rel: nm === 'back' ? 'back' : 'neutral', fwd: nm === 'back' ? -1 : 1, inPlace: nm === 'inPlace' };
  }

  // ---------------------------------------------------------------- the action's hooks
  const S = {
    check(ctx) {
      const { p, args } = ctx;
      if (!args.free && rec(p).n < 1) return REASON.NO_CHARGES;
      if (!resolveDir(p, args)) return REASON.NO_TARGET;
      if (p.move) return REASON.BUSY;                                   // an engine move (a shot, a pass) owns the body
      if (E.driving(p) && !bursts.has(p)) return REASON.BUSY;           // someone else's drive (an ability dash)
      return null;
    },
    commit(ctx) {
      const { p, args, data } = ctx;
      const d = resolveDir(p, args);
      const chained = chainAt.get(p) === now();
      chainAt.delete(p);
      let dist = args.dist ?? burstDist(d.rel, d, p);
      if (d.inPlace) dist = 0;
      dist *= (args.distMul ?? 1) * P('dribble.distMul', p) * (chained ? P('dribble.chainMul', p) : 1);
      Object.assign(data, { dir: d.u, rel: d.rel, dist, chained, free: !!args.free, T: ctx.run.phases.find((ph) => ph[0] === 'active')?.[1] ?? P('dribble.active') });
      if (!args.free) spend(p, rec(p));
    },
    burstStart(ctx) {
      const { p, data, run } = ctx;
      if (P('dribble.protect.ability')) { const k = dribbleSpeed(p); play.protect.open(p, PROT.STEAL_ABILITY, { from: P('dribble.protect.from') / k, to: P('dribble.protect.to') / k, kind: PROT_KIND.DRIBBLE, source: `run#${run.seq}`, act: ACT.DRIBBLE }); }
      const B = { dir: data.dir, rel: data.rel, dist: data.dist, T: data.T, chained: data.chained, t0: now(), x0: p.pos.x, y0: p.pos.y, handle: null, planted: false, run };
      bursts.set(p, B);
      play.emit(DRIBBLE_EV, { who: p, phase: 'burst', dir: B.dir, rel: B.rel, dist: B.dist, T: B.T, chained: B.chained });
      if (B.dist <= 1e-6 || B.T <= 1e-6) { B.planted = true; return; }
      const r = play.move.dash(p, { dir: B.dir, speed: B.dist / B.T, dur: B.T, ball: 'carry', face: 'aim', act: ACT.DRIBBLE });
      if (!r.ok) {
        // the engine refused after the checks (rare): give the charge back and end without a burst
        bursts.delete(p);
        if (!data.free) { const c = rec(p); c.n = Math.min(c.max, c.n + 1); if (c.n >= c.max) c.refillAt = null; emit(p, c, 'refund'); }
        play.emit(EV.ACT_FAIL, { who: p, act: ACT.DRIBBLE, reason: r.reason || REASON.BUSY, cell: null });
        play.rec(p).lastFail = { act: ACT.DRIBBLE, reason: r.reason || REASON.BUSY, t: now() };
        play.actions.end(p, 'refused', ACT.DRIBBLE);
        return;
      }
      B.handle = r.handle;
    },
    // the burst is over (its distance reached, its phase over, or the action ended): stop on a planted foot
    burstEnd(ctx, why) {
      const p = ctx.p, B = bursts.get(p);
      if (!B || B.planted) return;
      B.planted = true;
      if (B.handle && !B.handle.done) B.handle.stop('burst');
      if (P('dribble.plant')) { p.vel.x = 0; p.vel.y = 0; }
      B.moved = (p.pos.x - B.x0) * B.dir.x + (p.pos.y - B.y0) * B.dir.y;
      play.emit(DRIBBLE_EV, { who: p, phase: 'plant', why, dir: B.dir, rel: B.rel, dist: B.dist, moved: B.moved, T: B.T, chained: B.chained });
    },
    step(ctx) {
      if (ctx.phase !== 'active') return;
      const p = ctx.p, B = bursts.get(p);
      if (!B || B.planted) return;
      const moved = (p.pos.x - B.x0) * B.dir.x + (p.pos.y - B.y0) * B.dir.y;
      if (moved >= B.dist - 1e-6 || (B.handle && B.handle.done)) S.burstEnd(ctx, moved >= B.dist - 1e-6 ? 'dist' : 'drive');
    },
    end(ctx, why) {
      const p = ctx.p;
      if (why === 'cancel' && ctx.phase === 'recovery') chainAt.set(p, now());
      const B = bursts.get(p);
      if (B && B.run === ctx.run) {
        if (!B.planted) S.burstEnd(ctx, why);
        bursts.delete(p);
        play.emit(DRIBBLE_EV, { who: p, phase: 'end', why, dir: B.dir, rel: B.rel, dist: B.dist, moved: B.moved, T: B.T, chained: B.chained });
      }
    },
  };
  ST.set(play, S);

  return {
    evade(p, args = {}) { return play.input.press(p, ACT.DRIBBLE, args); },
    charges(p) { const c = rec(p); return { n: c.n, max: c.max, refillAt: c.refillAt }; },
    refill(p, why) {
      const tab = P('dribble.refresh') || {};
      if (!tab[why]) return false;
      const c = rec(p);
      if (c.n >= c.max && c.refillAt == null) return true;
      full(p, c, 'refill');
      return true;
    },
    set(p, n) { const c = rec(p); c.n = Math.max(0, Math.min(c.max, Math.round(n))); if (c.n >= c.max) c.refillAt = null; emit(p, c, 'set'); return c.n; },
    burst(p) { const B = bursts.get(p); return B ? { dir: B.dir, rel: B.rel, dist: B.dist, T: B.T, chained: B.chained, t0: B.t0, x0: B.x0, y0: B.y0, planted: B.planted } : null; },
    burstDist,
    reset() { chainAt.clear(); bursts.clear(); },
    dispose() {
      const i = play.world.stages.indexOf(stage); if (i >= 0) play.world.stages.splice(i, 1);
      chainAt.clear(); bursts.clear();
      if (ST.get(play) === S) ST.delete(play);
    },
  };
}
