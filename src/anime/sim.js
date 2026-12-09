// One frame of the anime game's simulation. The page (main.js) and the headless tests (tests/harness.js) both run
// exactly this, so what a test proves is what you play.
//
//   S = { world, balls, hooks, match, onCatch }      match: the 1v1 Match (update()) or a team game (runs from the
//                                                    world's own stage/event bus) or null
//   simFrame(S, dt, sdt, present)                    dt: real seconds, sdt: sim seconds (0 while frozen)
//                                                    present(events): the page's effects, before events are cleared
//
// Order (ENGINE-MAP-SIM.md s.1): controllers once -> hooks.inputs (rewrite world.frameInputs) -> substeps (world
// stages run inside: contact, then the Styles' stage) -> fence + rescue -> ball life -> mod life -> catches
// -> the match's rules -> hooks.events (this frame's world events) -> events cleared -> hooks.frame.
import { catchBalls } from '../game/catch.js';
import { fenceBalls } from '../game/ballfence.js';
import { rescueBalls } from './arena.js';

export const SUBSTEP = 1 / 120;
const run = (list, ...a) => { if (list) for (const f of list) f(...a); };

export function simFrame(S, dt, sdt, present) {
  const { world, balls, hooks } = S, match = S.match;
  world.pollInputs(sdt);
  run(hooks.inputs, world, sdt);
  if (sdt > 0) {
    const n = Math.max(1, Math.ceil(sdt / SUBSTEP)), h = sdt / n;
    for (let i = 0; i < n; i++) { world.step(h, i === 0, i); run(hooks.substep, h, i); }
    fenceBalls(balls, match?.half && match.ownsBall ? match : null); rescueBalls(balls);
  }
  for (let i = balls.length - 1; i >= 0; i--) if (balls[i].life <= 0 && !balls[i].heldBy) balls.splice(i, 1);
  for (const a of world.athletes) a.ath.update(sdt);
  // (no stamina in the anime game: nobody tires - fatigueReset at each game start keeps everyone fresh)
  if (sdt > 0) { catchBalls(world, S.onCatch); match?.update?.(sdt); }
  present?.(world.events);
  run(hooks.events, world.events);
  world.events.length = 0;
  run(hooks.frame, dt, sdt);
}
