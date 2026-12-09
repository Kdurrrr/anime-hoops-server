// Team modes: the passes the Styles AI asks an AI ball handler to throw (docs/anime/ai.md s.7). They go through the
// game's own pass path - modes/human-team.js passInput(p, q, style) written into world.frameInputs, the same input a
// TeamBrain or your E key produces - never a scripted engine pass and never a ball moved by hand:
//   - a teammate is running an ability that needs the team's ball (requires.ball 'team', or ab.ai.callForPass: the
//     Sniper chemical reaction): the AI holder passes to him once it has SEEN it start (a teammate's reaction delay)
//   - a teammate wants the ball (his Style's AI.$wantsBall(view), else a ready sure-shot and an open look) and the
//     lane is open: the holder may give it up (a decision, seeded, by personality.teamwork)
// The pass is kept asked for up to STICKY s (mid-dribble it waits for the hand), as the human controller does.
import { passInput } from '../modes/human-team.js';

export const STICKY = 0.6;             // (s) a requested pass is kept asked for this long
export const PASS_GAP = 2.5;           // (s) at least this long between two voluntary passes from one AI holder

export function createPasser(ctx) {
  const { layer, world } = ctx, E = layer.engine;

  function request(B, q, style = 'normal', why = '') {
    if (!B.p.ball || !q || q === B.p || !E.sameTeam(B.p, q) || !E.inPlay(q)) return false;
    B.passReq = { q, style, why, t0: layer.now(), frames: 0 };
    return true;
  }
  // once a frame for an AI holder with a request: write the pass into its input until the ball is out
  function apply(B) {
    const R = B.passReq, p = B.p;
    if (!R) return false;
    const t = layer.now();
    if (!p.ball) {
      if (R.frames) { B.passes.push({ t, to: R.q.name, why: R.why }); if (B.passes.length > 20) B.passes.shift(); ctx.onPass?.(B, R); }
      B.passReq = null; return false;
    }
    if (t - R.t0 > STICKY || !E.inPlay(R.q) || R.q.down || p.move?.shot || p.sc?.pending || !E.isLive()) { B.passReq = null; return false; }
    const P = passInput(p, R.q, R.style), cur = world.frameInputs.get(p) || {};
    const again = !p.move && p.queued !== 'pass' && p.grounded;
    world.frameInputs.set(p, { ...cur, passTo: P.passTo, faceAt: P.faceAt, shootHeld: false, moves: [...(cur.moves || []).filter((m) => m !== 'shot' && m !== 'toss' && m !== 'pass'), ...(again ? ['pass'] : [])] });
    R.frames++;
    return true;
  }
  // a teammate's seen running ability that calls for the ball
  function calledFor(B) {
    for (const q of E.teammatesOf(B.p)) {
      if (!E.inPlay(q) || q.down) continue;
      const s = ctx.per.seen(B, q);
      for (const r of s.running) if (r.ab.requires?.ball === 'team' || r.ab.ai?.callForPass) return { q, style: r.ab.ai?.passStyle || 'normal', why: `${r.id} called for it` };
    }
    return null;
  }
  return { request, apply, calledFor };
}
