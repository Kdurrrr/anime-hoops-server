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
//   play.protect.close(p, id), closeSource(p, source)              (an action's windows close when it ends)
//   play.protect.has(p, cat, t = now) -> the window or null        t0 <= t < t1; 'steal.*' and '*' windows match
//   play.protect.list(p), all()                                    (overlays, tests)
//   play.protect.immune(p, cause) -> bool                         statuses + parity 'immunity.implies'
//   play.protect.stealOutcome(stealer, target, { ability, pierce }) -> { out, window }
//                    out: STEAL_OUT.OPEN (the steal may land), ANKLE (dribble frames: the stealer goes down - unless
//                    immune to CAUSE.FAILED_STEAL_ANKLE, then REFUSED), REFUSED (i-frames). pierce: kinds this steal
//                    cuts through (Jackpot Steal: [PROT_KIND.IFRAME]). Decides nothing by itself: steal.js applies it.
//   play.protect.step()                                            expires windows (the play stage, every substep)
import { P } from '../parity/index.js';
import { EV, PROT, PROT_KIND, STEAL_OUT, CAUSE, approachSide } from './contracts.js';

export function createProtect(play) {
  let seq = 0;
  const now = () => play.now();
  const covers = (wcat, cat) => wcat === cat || wcat === '*' || (wcat.endsWith('.*') && cat.startsWith(wcat.slice(0, -1)));
  const W = {
    open(p, cat, { from = 0, to = null, dur = null, kind = PROT_KIND.IFRAME, source = null, act = null, exposed = null } = {}) {
      const t = now(), t0 = t + from, t1 = t + (dur != null ? from + dur : to != null ? to : Infinity);
      const w = { id: ++seq, cat, kind: kind || PROT_KIND.IFRAME, t0, t1, source, act, opened: false, exposed: exposed && exposed.length ? [...exposed] : null };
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
    step() {
      const t = now();
      for (const p of play.world.athletes) {
        const L = p.play?.prot; if (!L || !L.length) continue;
        for (const w of [...L]) {
          if (!w.opened && t >= w.t0 - 1e-12) { w.opened = true; play.emit(EV.PROT_OPEN, { who: p, cat: w.cat, kind: w.kind, t0: w.t0, t1: w.t1, source: w.source }); }
          if (t >= w.t1 - 1e-12) W.close(p, w.id, 'expired');
        }
      }
    },
    reset() { for (const p of play.world.athletes) if (p.play) p.play.prot.length = 0; },
  };
  return W;
}
