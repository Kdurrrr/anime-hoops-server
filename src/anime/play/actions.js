// The per-player action machine (lead; docs/anime/GAMEPLAY-PLAN.md part 2.3-2.4). Every universal action
// (dribble, shoot, steal, block...) and, from W3, every Style ability runs here: phases in sim seconds, a movement
// mode per phase, protection windows opened from the phases, the cost paid at the commit, and the compatibility
// matrix (parity 'matrix') deciding what a new press does to the running action.
//
//   registerAction(def)            once, at import (play modules)
//   def = {
//     id,                                          a contracts.js ACT id
//     requires: { ball: 'own'|'none'|'any', grounded: true|false|null, live: true, down: false },
//     check(ctx) -> null | REASON,                 more validation (no side effects)
//     phases: [[name, dur], ...] | (ctx) => [...] dur: seconds or (ctx) => seconds (read from parity at the start)
//     commitAt: phase name (default the first)    the cooldown starts and commit(ctx) pays the cost when it begins
//     cooldown: s | (ctx) => s,  commit(ctx),
//     move: { [phase]: 'free'|'slow:0.5'|'locked'|'scripted' } | (ctx) => mode     (move.js applies it)
//     protect: [{ cat, kind, phase, from: s = 0, to: s | 'end' = 'end', counters, harden }]   windows opened on that
//                                                  phase (kind: contracts.js PROT_KIND - dribble frames, i-frames, hardened)
//                                                  Request 14: any run may add its own in args.protect (a Style's special
//                                                  dunk passes its phase windows to the shared ACT.DUNK it starts, so they
//                                                  live exactly as long as the dunk's own gather / rise / finish)
//     takes: { moves: ['swipe'], arrows: true, hands: true, def: true, shot: true }  engine input this action replaces
//     legacy: ['swipe']                            engine moves the legacy AI bridge turns into a press of this action
//     enter: { [phase](ctx) }, step(ctx, h), end(ctx, why), interruptible: true, forced: false,
//   }
//   play.actions.can(p, id, args)    -> { ok, reason, cell }      (no side effects; the AI asks this)
//   play.actions.start(p, id, args, { force, quiet })  -> { ok, reason, cell, run }   (quiet: no act:fail on a refusal)
//   play.actions.end(p, why, id?)    end one action (or every running one)
//   play.actions.is(p, id), current(p), runs(p), moveMode(p), cooldownLeft(p, id)
//   play.actions.occupy(p, abilityId, { phases, protect, move }) / release(p, abilityId)    (a Style ability, W3)
//   play.actions.step(h)            the play stage, every substep
// Nothing here decides a gameplay outcome: results happen only in resolve.js.
import { P } from '../parity/index.js';
import { REASON, CELL, EV, ABILITY_PREFIX, actFamily } from './contracts.js';

const DEFS = new Map();
export function registerAction(def) {
  if (!def?.id) throw new Error('registerAction: an id is required');
  const d = { requires: {}, phases: [['active', 0]], move: null, protect: [], takes: {}, legacy: [], enter: {}, interruptible: true, forced: false, ...def };
  d.requires = { ball: 'any', grounded: null, live: true, down: false, ...(def.requires || {}) };
  DEFS.set(d.id, d);
  return d;
}
export const getAction = (id) => DEFS.get(id) || (id?.startsWith(ABILITY_PREFIX) ? ABILITY_DEF : null);
export const listActions = () => [...DEFS.keys()];
export const unregisterAction = (id) => DEFS.delete(id);

// a Style ability occupying the slot (occupy() passes its phases / protect / move in args)
const ABILITY_DEF = Object.freeze({
  id: 'ability', requires: { ball: 'any', grounded: null, live: false, down: true }, phases: (ctx) => ctx.args.phases || [['active', 0]],
  move: (ctx) => (ctx.args.move ? (typeof ctx.args.move === 'string' ? ctx.args.move : ctx.args.move[ctx.phase] || 'free') : 'free'),
  protect: [], takes: {}, legacy: [], enter: {}, interruptible: false, forced: false, ability: true,
});

// the matrix cell for pressing `to` while `from` is in `phase`
export function matrixCell(from, phase, to, table = P('matrix')) {
  const f = actFamily(from), t = actFamily(to);
  for (const k of [`${f}.${phase}.${t}`, `${f}.${phase}.*`, `${f}.*.${t}`, `${f}.*.*`, `*.*.${t}`]) if (table[k]) return table[k];
  return CELL.BUFFER;
}

const RANK = { free: 0, slow: 1, scripted: 2, locked: 3 };
export function parseMode(m) {
  if (!m) return { mode: 'free', k: 1 };
  if (typeof m === 'object') return { mode: m.mode || 'free', k: m.k ?? 1 };
  const [mode, k] = String(m).split(':');
  return { mode, k: k != null ? +k : mode === 'slow' ? 0.5 : 1 };
}

export function createActions(play) {
  let seq = 0;
  const now = () => play.now();
  const live = () => { try { return play.engine.isLive(); } catch { return true; } };

  function ctxOf(p, run) {
    const ph = run.phases[run.i] || ['done', 0];
    return {
      p, play, id: run.id, run, args: run.args, data: run.data, phase: ph[0], phaseT: run.phaseT, phaseDur: ph[1], t: now(),
      P: (k) => P(k, p), rng: play.rng(p, run.id), emit: (type, payload = {}) => play.emit(type, { who: p, act: run.id, ...payload }),
    };
  }
  function resolvePhases(def, p, args) {
    const pre = { p, play, id: def.id, args, data: {}, P: (k) => P(k, p), t: now() };
    const list = typeof def.phases === 'function' ? def.phases(pre) : def.phases;
    return list.map(([name, dur]) => [name, Math.max(0, +(typeof dur === 'function' ? dur(pre) : dur) || 0)]);
  }
  function requiresReason(def, p) {
    const R = def.requires;
    if (R.live && !live()) return REASON.DEAD;
    if (!R.down && p.down) return REASON.DOWN;
    if (R.ball === 'own' && !p.ball) return REASON.NO_BALL;
    if (R.ball === 'none' && p.ball) return REASON.HAS_BALL;
    if (R.grounded === true && !p.grounded) return REASON.AIR;
    if (R.grounded === false && p.grounded) return REASON.GROUND;
    return null;
  }

  const A = {
    can(p, id, args = {}, { force = false } = {}) {
      const def = getAction(id);
      if (!def) return { ok: false, reason: REASON.UNKNOWN };
      const rec = play.rec(p);
      if (!force && play.paused()) return { ok: false, reason: REASON.CINE };
      if (!force && !def.forced && play.layer?.status?.noControl?.(p)) return { ok: false, reason: REASON.CONTROL };
      let cell = CELL.CANCEL;
      if (!force) for (const r of rec.runs) {
        const c = matrixCell(r.id, r.phases[r.i]?.[0] ?? 'done', id);
        if (c === CELL.REFUSE) return { ok: false, reason: REASON.BUSY, cell: c };
        if (c === CELL.BUFFER) cell = CELL.BUFFER;
        else if (c === CELL.CONCURRENT && cell !== CELL.BUFFER) cell = CELL.CONCURRENT;
      }
      if (cell === CELL.BUFFER) return { ok: false, reason: REASON.BUSY, cell };
      const why = requiresReason(def, p);
      if (why && !force) return { ok: false, reason: why, cell };
      const left = (rec.cds[id] ?? -Infinity) - now();
      if (left > 1e-9 && !force) return { ok: false, reason: REASON.COOLDOWN, cell, left };
      if (def.check) {
        const r = def.check({ p, play, id, args, data: {}, P: (k) => P(k, p), t: now() });
        if (r) return { ok: false, reason: r, cell };
      }
      return { ok: true, reason: null, cell };
    },

    start(p, id, args = {}, { force = false, quiet = false } = {}) {
      const c = A.can(p, id, args, { force });
      if (!c.ok) { if (quiet) return c; play.emit(EV.ACT_FAIL, { who: p, act: id, reason: c.reason, cell: c.cell ?? null }); play.rec(p).lastFail = { act: id, reason: c.reason, t: now() }; return c; }
      const def = getAction(id), rec = play.rec(p);
      if (force) A.end(p, 'interrupted');
      else if (c.cell === CELL.CANCEL && rec.runs.length) A.end(p, 'cancel');
      const run = { id, def, args, data: {}, phases: resolvePhases(def, p, args), i: 0, phaseT: 0, t: 0, t0: now(), committed: false, done: false, seq: ++seq, forced: !!force || def.forced };
      rec.runs.push(run);
      play.emit(EV.ACT_START, { who: p, act: id, args, cell: c.cell });
      enterPhase(p, run);
      settle(p, run);
      return { ok: true, reason: null, cell: c.cell, run };
    },

    end(p, why = 'done', id = null) {
      const rec = p.play; if (!rec) return 0;
      let n = 0;
      for (const run of [...rec.runs]) {
        if (id && run.id !== id) continue;
        finish(p, run, why); n++;
      }
      return n;
    },
    is(p, id) { const rs = p?.play?.runs; if (!rs) return false; return rs.some((r) => r.id === id || (id === 'ability' && actFamily(r.id) === 'ability')); },
    runs(p) { return (p?.play?.runs || []).map(view); },
    current(p) { const r = p?.play?.runs?.[0]; return r ? view(r) : null; },
    cooldownLeft(p, id) { return Math.max(0, (p?.play?.cds?.[id] ?? -Infinity) - now()); },
    // how long pressing `id` now would wait on a buffer cell (B: "buffer until it ends") - the most the running B
    // actions have left (s); 0 if nothing buffers it or a run refuses it outright (X). The Styles layer's press buffer
    // waits this long for a busy slot (request 14 s.17: a press early in a crossover fires at its end; core/ability.js)
    waitLeft(p, id) {
      let left = 0;
      for (const r of p?.play?.runs || []) {
        const c = matrixCell(r.id, r.phases[r.i]?.[0] ?? 'done', id);
        if (c === CELL.REFUSE) return 0;
        if (c !== CELL.BUFFER) continue;
        let s = Math.max(0, (r.phases[r.i]?.[1] ?? 0) - (r.phaseT || 0));
        for (let j = r.i + 1; j < r.phases.length; j++) s += r.phases[j][1];
        left = Math.max(left, s);
      }
      return left;
    },
    setCooldown(p, id, s) { play.rec(p).cds[id] = now() + s; },
    moveMode(p) {
      let best = { mode: 'free', k: 1 };
      for (const r of p?.play?.runs || []) {
        const ph = r.phases[r.i]?.[0], m = r.def.move;
        const pm = parseMode(typeof m === 'function' ? m(ctxOf(p, r)) : m?.[ph]);
        if (RANK[pm.mode] > RANK[best.mode] || (pm.mode === 'slow' && best.mode === 'slow' && pm.k < best.k)) best = pm;
      }
      return best;
    },
    occupy(p, abilityId, opts = {}) { return A.start(p, ABILITY_PREFIX + abilityId, opts, { force: !!opts.force }); },
    release(p, abilityId, why = 'done') { return A.end(p, why, ABILITY_PREFIX + abilityId); },

    // the play stage: advance every run by h sim seconds
    step(h) {
      for (const p of play.world.athletes) {
        const rec = p.play; if (!rec || !rec.runs.length) continue;
        const lost = p.down || play.layer?.status?.noControl?.(p);
        // (anime-34: p's own clock - play/time.js; a frozen athlete's runs wait)
        const k = play.time?.scaleOf ? play.time.scaleOf(p, 'actions') : 1, hp = h * k;
        if (k <= 0) continue;
        for (const run of [...rec.runs]) {
          if (run.done) continue;
          if (lost && run.def.interruptible && !run.forced) { finish(p, run, 'interrupted'); continue; }
          run.phaseT += hp; run.t += hp;
          if (run.def.step) run.def.step(ctxOf(p, run), hp);
          settle(p, run);
        }
      }
    },
    reset() { for (const p of play.world.athletes) if (p.play) for (const run of [...p.play.runs]) finish(p, run, 'reset'); },
  };

  function view(r) { const ph = r.phases[r.i] || ['done', 0]; return { id: r.id, phase: ph[0], phaseT: r.phaseT, phaseDur: ph[1], t: r.t, t0: r.t0, args: r.args, data: r.data, committed: r.committed, seq: r.seq }; }
  // move through every phase whose time is up (zero-length phases pass at once)
  function settle(p, run) {
    while (!run.done && run.i < run.phases.length && run.phaseT >= run.phases[run.i][1] - 1e-9) {
      run.phaseT -= run.phases[run.i][1];
      if (run.phaseT < 0) run.phaseT = 0;
      run.i++;
      if (run.i >= run.phases.length) { finish(p, run, 'done'); return; }
      enterPhase(p, run);
    }
  }
  function enterPhase(p, run) {
    const def = run.def, ph = run.phases[run.i][0];
    play.emit(EV.ACT_PHASE, { who: p, act: run.id, phase: ph, dur: run.phases[run.i][1] });
    const commitAt = def.commitAt || run.phases[0][0];
    if (!run.committed && ph === commitAt) {
      run.committed = true;
      const ctx = ctxOf(p, run);
      const cd = typeof def.cooldown === 'function' ? def.cooldown(ctx) : def.cooldown;
      if (cd > 0) play.rec(p).cds[run.id] = now() + cd;
      def.commit?.(ctx);
      play.emit(EV.ACT_COMMIT, { who: p, act: run.id });
    }
    const own = Array.isArray(run.args?.protect) ? run.args.protect.filter((w) => w && typeof w === 'object' && w.cat && w.phase) : null;
    const decl = def.ability ? (run.args?.protect || def.protect) : own?.length ? [...(def.protect || []), ...own] : def.protect;
    for (const w of decl || []) {
      if (w.phase !== ph) continue;
      const dur = run.phases[run.i][1], from = typeof w.from === 'function' ? w.from(ctxOf(p, run)) : w.from ?? 0;
      const to = w.to == null || w.to === 'end' ? dur : typeof w.to === 'function' ? w.to(ctxOf(p, run)) : w.to;
      play.protect.open(p, w.cat, { from, to, kind: w.kind, source: `run#${run.seq}`, act: run.id, counters: w.counters || null, harden: w.harden || null });
    }
    def.enter?.[ph]?.(ctxOf(p, run));
  }
  function finish(p, run, why) {
    if (run.done) return;
    run.done = true;
    const rec = p.play, i = rec.runs.indexOf(run);
    if (i >= 0) rec.runs.splice(i, 1);
    play.protect.closeSource(p, `run#${run.seq}`, why);
    try { run.def.end?.(ctxOf(p, run), why); } finally { play.emit(EV.ACT_END, { who: p, act: run.id, why, t0: run.t0 }); }
  }
  return A;
}
