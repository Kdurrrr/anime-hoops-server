// Control authority for the anime AI (directive 09 §9.4, §31; docs/anime/ai-control.md). Exactly one input authority per
// athlete: a human session, the server's AI (a Basketball: Zero brain, ai/play/brain.js, plus the Styles AI that
// presses its abilities, ai/index.js), a cinematic, or the 'recovery' AI that holds a dropped human's seat. This module
// is the one place both AIs ask "may I act on p?". No imports: brain.js registers its play AI here, the Styles AI
// reads it (no import cycle).
//
//   register(play, ai) / unregister(play, ai)     brain.js (createPlayAI / dispose)
//   aiOf(play) -> the play AI | null
//   aiBarred(p, layer) -> bool     true when NO AI may act on p: a human input source is set on him
//                                  (play.input.setHuman), his play brain was detached, or the play AI released him
//   recoveryOf(p) -> bool          his attached brain plays the safe 'recovery' controller (withholds abilities)
//   settling(p, t) -> bool         his brain was attached mid-play less than its settle time ago (no presses yet)
//
// Everything here reads sim-side state only (the play layer's input sources, the brain registry the server keeps);
// nothing reads a clock, the DOM or Math.random.
const REG = new WeakMap();

export function register(play, ai) { if (play) REG.set(play, ai); }
export function unregister(play, ai) { if (play && REG.get(play) === ai) REG.delete(play); }
export const aiOf = (play) => (play && REG.get(play)) || null;

export function aiBarred(p, layer) {
  if (!p) return true;
  const play = layer?.play || null;
  if (play?.input?.isHuman?.(p)) return true;
  const c = p.ctrl;
  if (c?.playBrain && c.active === false) return true;
  const ai = aiOf(play);
  return !!ai && !!ai.released && ai.released.has(p);
}

export const recoveryOf = (p) => !!p?.ctrl?.playBrain && p.ctrl.active !== false && !!p.ctrl.recovery;
// a brain attached mid-play presses nothing for its settle time - the Styles AI waits it out too (no burst on takeover)
export const settling = (p, t) => !!p?.ctrl?.playBrain && t < (p.ctrl.settleUntil ?? -Infinity) - 1e-9;
