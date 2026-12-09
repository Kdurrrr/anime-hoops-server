// Protection windows and the immunity hierarchy (lead; docs/anime/GAMEPLAY-PLAN.md part 2.5).
//
// Protection = "this athlete can't be targeted by <category> right now" (an evasive dribble vs an ordinary steal).
// Immunity  = "this effect doesn't land on me" (Unbreakable vs the failed-steal ankle break); it stays in the Styles
// layer's statuses (immune: { cause: true }) and is only read here.
//
//   play.protect.open(p, cat, { from = 0, to, dur, kind, source, act })  -> window { id, cat, kind, t0, t1, source }
//                    from / to are seconds from now (to = from + dur if dur is given); cat may end in '.*' or be '*'
//                    kind: contracts.js PROT_KIND - DRIBBLE (dribble frames: a steal into them ankle-breaks the
//                    stealer) or IFRAME (the default: the steal just fails)
//                    exposed: approach sides (contracts.js approachSide over parity steal.sides: 'front' | 'side' |
//                    'rear') the window does NOT cover against a steal - Basketball God's Shammgod, open from behind
//                    request 14 (play/contest.js, docs/anime/play-defense.md §8): counters: [counter ids] - the special
//                    counters that go THROUGH this window (a block volume's source, a running ability or Zone id of
//                    the defender: Goat's Full Court Green lists its four); harden: { mul, needApex, needSide } with
//                    kind PROT_KIND.HARDEN - an ordinary block still lands, but only with that reach, timing and side
//                    untilAct: an action id (or ids) - the window is TIED TO THAT RUN (request 14 §15, q14-protect3):
//                    it holds while p's next (or current) run of that action lasts and closes when it ends, whenever
//                    that is; dur / to is only the grace for a run that never starts (then it closes, 'no run'); a
//                    run that is seen keeps it open to its end, capped at PROTECT_RUN_CAP s after the open
//   play.protect.close(p, id), closeSource(p, source)              (an action's windows close when it ends)
//   play.protect.has(p, cat, t = now) -> the window or null        t0 <= t < t1; 'steal.*' and '*' windows match
//   play.protect.list(p), all()                                    (overlays, tests)
//   play.protect.immune(p, cause) -> bool                         statuses + parity 'immunity.implies'
//   play.protect.stealOutcome(stealer, target, { ability, pierce }) -> { out, window }
//                    out: STEAL_OUT.OPEN (the steal may land), ANKLE (dribble frames: the stealer goes down - unless
//                    immune to CAUSE.FAILED_STEAL_ANKLE, then REFUSED), REFUSED (i-frames). pierce: kinds this steal
//                    cuts through (Jackpot Steal: [PROT_KIND.IFRAME]). Decides nothing by itself: steal.js applies it.
//   play.protect.step(h)                                           expires windows (the play stage, every substep).
//                    Request 14: a window runs on its athlete's own clock (play/time.js 'actions' part) - a slowed or
//                    frozen dunker's protection is extended by (1 - scale) * h each substep, so it never expires
//                    mid-finish while the finish itself is slowed
import { P } from '../parity/index.js';
import { EV, PROT, PROT_KIND, STEAL_OUT, CAUSE, approachSide } from './contracts.js';

// (a window tied to a run never outlives its open by more than this: one missed end can't leave a dunker protected)
export const PROTECT_RUN_CAP = 8;

export function createProtect(play) {
  let seq = 0;
  const now = () => play.now();
  const covers = (wcat, cat) => wcat === cat || wcat === '*' || (wcat.endsWith('.*') && cat.startsWith(wcat.slice(0, -1)));
  // a window tied to a run (untilAct): the first live run of its action it sees is its run - from then on it lasts
  // to that run's end (t1 = the cap), and step() closes it when the run is gone -> true while it should stay open
  const runOf = (p, w) => (p?.play?.runs || []).find((r) => !r.done && w.until.includes(r.id) && (w.runSeq == null || r.seq === w.runSeq)) || null;
  function bindRun(p, w) {
    const r = runOf(p, w);
    if (r) { if (w.runSeq == null) { w.runSeq = r.seq; w.t1 = Math.max(w.t1, w.cap); } return true; }
    return w.runSeq == null;
  }
  const W = {
    open(p, cat, { from = 0, to = null, dur = null, kind = PROT_KIND.IFRAME, source = null, act = null, exposed = null, counters = null, harden = null, untilAct = null } = {}) {
      const t = now(), t0 = t + from, t1 = t + (dur != null ? from + dur : to != null ? to : Infinity);
      const w = { id: ++seq, cat, kind: kind || PROT_KIND.IFRAME, t0, t1, source, act, opened: false, exposed: exposed && exposed.length ? [...exposed] : null };
      if (counters && counters.length) w.counters = [...counters];
      if (harden) w.harden = { ...harden };
      if (untilAct) { w.until = Array.isArray(untilAct) ? [...untilAct] : [untilAct]; w.runSeq = null; w.cap = t + PROTECT_RUN_CAP; bindRun(p, w); }
      play.rec(p).prot.push(w);
      if (t0 <= t + 1e-12) { w.opened = true; play.emit(EV.PROT_OPEN, { who: p, cat, kind: w.kind, t0, t1, source }); }
      return w;
    },
    close(p, id, why = 'closed') {
      const L = p?.play?.prot; if (!L) return false;
      const i = L.findIndex((w) => w.id === id); if (i < 0) return false;
      const [w] = L.splice(i, 1);
      if (w.opened) play.emit(EV.PROT_CLOSE, { who: p, cat: w.cat, kind: w.kind, why, source: w.source });
      return true;
    },
    closeSource(p, source, why = 'closed') {
      const L = p?.play?.prot; if (!L) return 0;
      let n = 0;
      for (const w of [...L]) if (w.source === source) { W.close(p, w.id, why); n++; }
      return n;
    },
    has(p, cat, t = now()) {
      for (const w of p?.play?.prot || []) if (t >= w.t0 - 1e-12 && t < w.t1 - 1e-12 && covers(w.cat, cat)) return w;
      return null;
    },
    list(p) { return (p?.play?.prot || []).map((w) => ({ ...w })); },
    all() { const out = []; for (const p of play.world.athletes) for (const w of p.play?.prot || []) out.push({ who: p, ...w }); return out; },
    immune(p, cause) {
      const st = play.layer?.status;
      if (st?.immuneTo?.(p, cause)) return true;
      const imp = P('immunity.implies') || {};
      for (const [k, list] of Object.entries(imp)) if (list.includes(cause) && st?.immuneTo?.(p, k)) return true;
      return false;
    },
    stealOutcome(stealer, target, { ability = false, pierce = [] } = {}) {
      const cat = ability ? PROT.STEAL_ABILITY : PROT.STEAL;
      // dribble frames first (they punish), then i-frames; a pierced kind doesn't count
      let hit = null;
      for (const w of target?.play?.prot || []) {
        const t = now();
        if (!(t >= w.t0 - 1e-12 && t < w.t1 - 1e-12 && covers(w.cat, cat)) || pierce.includes(w.kind)) continue;
        if (w.exposed && stealer?.pos && target?.pos && w.exposed.includes(approachSide(target.pos, stealer.pos, target.facing ?? 0, P('steal.sides')))) continue;
        if (w.kind === PROT_KIND.DRIBBLE) { hit = w; break; }
        hit = hit || w;
      }
      if (!hit) return { out: STEAL_OUT.OPEN, window: null };
      if (hit.kind === PROT_KIND.DRIBBLE && !W.immune(stealer, CAUSE.FAILED_STEAL_ANKLE)) return { out: STEAL_OUT.ANKLE, window: hit };
      return { out: STEAL_OUT.REFUSED, window: hit };
    },
    step(h = 0) {
      const t = now();
      for (const p of play.world.athletes) {
        const L = p.play?.prot; if (!L || !L.length) continue;
        // (request 14: the athlete's own clock - a slowed / frozen athlete's windows wait for him)
        const k = h > 0 && play.time?.scaleOf ? Math.max(0, Math.min(1, play.time.scaleOf(p, 'actions'))) : 1;
        if (k < 1) for (const w of L) { const lag = (1 - k) * h; if (Number.isFinite(w.t1)) w.t1 += lag; if (w.t0 > t + 1e-12) w.t0 += lag; }
        for (const w of [...L]) {
          if (!w.opened && t >= w.t0 - 1e-12) { w.opened = true; play.emit(EV.PROT_OPEN, { who: p, cat: w.cat, kind: w.kind, t0: w.t0, t1: w.t1, source: w.source }); }
          if (w.until && !bindRun(p, w)) { W.close(p, w.id, 'run end'); continue; }
          if (t >= w.t1 - 1e-12) W.close(p, w.id, w.until && w.runSeq == null ? 'no run' : 'expired');
        }
      }
    },
    reset() { for (const p of play.world.athletes) if (p.play) p.play.prot.length = 0; },
  };
  return W;
}
