// The controller gate (CONTRACTS s.4, s.7). Abilities take control of a body by rewriting that athlete's entry in
// world.frameInputs after the controllers were read (hooks.inputs) - never by wrapping a controller, so an AIBrain
// keeps its pacing (world.pollInputs paces by constructor name) and keeps thinking while it is overridden.
//
// Per athlete, in priority order:
//   stunned / fallen / frozen      neutral input (no stick, no moves): the body only does what its balance does
//   an input hold (layer.inputHolds, directive 10: ACE's 100% Drive planning)   neutral input; gate.rawInput(p) still
//                                  gives the controller's own input (the planner steers with it)
//   a forced input (layer.inputOverrides, anime-34: play/reserve.js R.steer)   the reservation's input
//   an engine drive (dash)         the dash's stick + sprint, no moves (the dash sets the velocity itself)
//   an exact launch pending        the controller's input without shootHeld (no shot meter on a scripted shot)
//   a scripted pass pending        the controller's input with passTo kept until the ball leaves
// The gate runs in hooks.inputs every frame, and again for one athlete the moment a control-taking status starts or
// ends (layer.onControl): world.inputFor() reads frameInputs every substep, so the rest of the frame obeys at once.
export const NEUTRAL = Object.freeze({ dir: Object.freeze({ x: 0, y: 0 }), moves: Object.freeze([]), arrows: Object.freeze([]), sprint: false, walk: false, hold: false, protect: false });

export function createGate(layer) {
  const world = layer.world, orig = new Map();
  const neutral = () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false, walk: false, hold: false, protect: false });
  const gate = {
    // after world.pollInputs: remember each controller's input, then rewrite what must be
    all() {
      orig.clear();
      for (const p of world.athletes) {
        const inp = world.frameInputs.get(p);
        if (inp) orig.set(p, inp);
        if (p.anime?.layer === layer) gate.one(p);
      }
    },
    one(p) {
      const base = orig.get(p) ?? world.frameInputs.get(p);
      const out = gate.inputFor(p, base);
      if (out !== base) world.frameInputs.set(p, out);
      else if (base && world.frameInputs.get(p) !== base) world.frameInputs.set(p, base);
    },
    inputFor(p, base) {
      const S = layer.status, E = layer.engine;
      if (S.noControl(p)) return neutral();
      if (layer.inputHolds?.length && layer.inputHolds.some((f) => f(p))) return neutral();
      // anime-34: a forced input (play/reserve.js R.steer: a reservation drives a participant's stick and keys)
      if (layer.inputOverrides?.length) for (const f of layer.inputOverrides) { const o = f(p, base); if (o) return o; }
      const drive = E.driveInput(p);
      if (drive) return drive;
      let out = base;
      if (E.exactPending(p) && out?.shootHeld) out = { ...out, shootHeld: false };
      const T = E.passInput(p);
      // (a scripted pass asked for while the dribble ball was in the air was queued by rig.tryMove and then dropped -
      // the dribble only replays a queued shot / toss: so the pass move is asked again each frame until it goes)
      if (T && p.ball) out = { ...(out || neutral()), passTo: T, moves: !p.move && p.dr?.phase !== 'flight' ? ['pass'] : [] };
      return out;
    },
    rawInput(p) { return orig.get(p) ?? world.frameInputs.get(p) ?? null; },
    // the controller's own stick even while a dash drives the body (play/move.js keeps it as `stick`; rawInput's dir
    // is the dash's then) - for a move the human steers mid-dash (ACE's Athletic Drive)
    stick(p) { const i = gate.rawInput(p); return i ? (i.stick ?? i.dir ?? null) : null; },
    controlled(p) { return layer.status.noControl(p) || layer.engine.driving(p); },
  };
  return gate;
}
