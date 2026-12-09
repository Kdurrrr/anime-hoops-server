// The steal guard (play/input.js stealGuard; parity input.stealGuard; the user's bug, 2026-12-05):
//   node tools/anime-test.mjs play-steal-guard
// K is steal without the ball and shoot / pump fake with it. A player who taps K several times to steal used to turn
// the taps that landed after the ball arrived into a pump fake, and a pump fake roots you until you shoot or pass
// (parity fake.root): "when I steal the ball it doesn't let me move anywhere". What it must show: mashing K through a
// steal leaves no shot or fake running and the player walks away; with the guard off the old root comes back (so
// the test would catch a regression); after the guard the key shoots / fakes again.
import { makeSim } from './harness.js';
import { P, override, clearOverrides } from '../parity/index.js';
import { ACT } from '../play/contracts.js';
import { DEV } from '../balance.js';
import { teleport } from '../play/match.js';

const NO_STOP = { stopAtOver: false };
const push = { x: 0, y: 0 };
const brain = () => ({ read: () => ({ dir: { x: push.x, y: push.y }, moves: [], arrows: [], sprint: false }) });

async function mash({ guard }) {
  push.x = push.y = 0;
  const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
  if (guard != null) { DEV.on = true; override('input.stealGuard', guard); }
  try {
    const m = sim.play.match.start({ mode: '2v2', sim, rules: { inbound: 'off' }, brainFor: brain });
    sim.match = m;
    sim.until(() => m.state === 'live', 5);
    const me = m.teams[0][1], foe = m.teams[1][0], I = sim.play.input;
    const raw = { down: new Set(), pressed: [], released: [], mouse: null };
    I.setHuman(me, () => ({ down: raw.down, pressed: raw.pressed.splice(0), released: raw.released.splice(0), mouse: raw.mouse }));
    const tap = (code, frames = 3) => { raw.down.add(code); raw.pressed.push(code); sim.run(frames / 60, null, NO_STOP); raw.down.delete(code); raw.released.push(code); };
    let got = false, tries = 0;
    for (; tries < 12 && !got; tries++) {
      if (me.ball) break;
      if (!foe.ball) { m.give(foe, 'restart'); sim.run(0.1, null, NO_STOP); }
      teleport(foe, 100, 91, 0); teleport(me, 102.4, 91, Math.PI);
      I.setAim(me, { x: foe.pos.x, y: foe.pos.y });
      // ten quick taps, whatever happens (a player mashing the steal key)
      for (let i = 0; i < 10; i++) { tap('KeyK'); sim.run(3 / 60, null, NO_STOP); if (me.ball) got = true; }
      if (!got) sim.run(1.2, null, NO_STOP);
    }
    const A = sim.play.actions;
    const after = { ball: !!me.ball, fake: A.is(me, ACT.PUMP_FAKE), shoot: A.is(me, ACT.SHOOT), mode: A.moveMode(me).mode };
    const p0 = { ...me.pos };
    push.x = 1; sim.run(1, null, NO_STOP); push.x = 0;
    const moved = Math.hypot(me.pos.x - p0.x, me.pos.y - p0.y);
    // later the key is a shot / fake key again
    sim.run(P('input.stealGuard') + 0.2, null, NO_STOP);
    let later = null;
    if (me.ball && !A.is(me, ACT.PUMP_FAKE) && !A.is(me, ACT.SHOOT)) { tap('KeyK', 2); sim.run(0.15, null, NO_STOP); later = A.is(me, ACT.PUMP_FAKE) || A.is(me, ACT.SHOOT); }
    m.stop(); sim.match = null;
    return { got, tries, after, moved: +moved.toFixed(1), later };
  } finally { clearOverrides(); DEV.on = false; push.x = push.y = 0; sim.dispose(); }
}

export const tests = {
  async mashingThroughASteal() {
    const on = await mash({ guard: null }), off = await mash({ guard: 0 });
    const ok = on.got && on.after.ball && !on.after.fake && !on.after.shoot && on.after.mode !== 'locked' && on.moved > 6 && on.later === true
      && off.got && (off.after.fake || off.after.shoot) && off.moved < 2.5 && P('input.stealGuard') > 0;
    return { ok, on, off };
  },
};
