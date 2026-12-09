// Dribble into pass (play/input.js stepBuffer; parity input.bufferPass; directive 09 section 16.5):
//   node tools/anime-test.mjs play-dribble-pass
// A human's pass pressed early in a dribble move's burst (0.45 s) used to be dropped when the 0.15 s press buffer ran
// out. What it must show: the pass waits for the burst to end and is thrown then; with the long buffer off the old
// drop comes back; an AI's pass keeps the short buffer (its timing is its own).
import { makeSim } from './harness.js';
import { P, override, clearOverrides } from '../parity/index.js';
import { ACT, INPUT } from '../play/contracts.js';
import { DEV } from '../balance.js';
import { teleport } from '../play/match.js';

const NO_STOP = { stopAtOver: false };
const brain = () => ({ read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false }) });

async function go({ bufferPass = null, human = true, at = 0.08 }) {
  const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
  if (bufferPass != null) { DEV.on = true; override('input.bufferPass', bufferPass); }
  try {
    const m = sim.play.match.start({ mode: '2v2', sim, rules: { inbound: 'off' }, brainFor: brain });
    sim.match = m;
    sim.until(() => m.state === 'live', 5);
    const me = m.teams[0][0], mate = m.teams[0][1], I = sim.play.input, A = sim.play.actions;
    for (const f of m.teams[1]) teleport(f, 30, 30, 0);
    teleport(me, 100, 91, 0); teleport(mate, 118, 91, Math.PI);
    if (!me.ball) m.give(me, 'restart');
    sim.run(0.2, null, NO_STOP);
    // (the mouse stays on the team-mate; an AI aims its buffered pass when it presses)
    if (human) I.setHuman(me, () => ({ down: new Set(), pressed: [], released: [], mouse: { x: mate.pos.x, y: mate.pos.y, t: sim.play.now() } }));
    I.setAim(me, { x: mate.pos.x, y: mate.pos.y });
    const d = I.press(me, INPUT.DRIBBLE, { dir: { x: 0, y: 1 }, src: 'stick' });
    sim.run(at, null, NO_STOP);
    const inBurst = A.is(me, ACT.DRIBBLE), t0 = sim.play.now();
    const r = I.press(me, INPUT.PASS, {});
    let thrownAt = null;
    for (let i = 0; i < 60 && thrownAt == null; i++) { sim.run(1 / 60, null, NO_STOP); if (!me.ball) thrownAt = sim.play.now() - t0; }
    sim.run(1.2, null, NO_STOP);
    const out = { dribble: !!d.ok, inBurst, buffered: !!r.buffered, thrownAt: thrownAt == null ? null : +thrownAt.toFixed(3), caught: !!mate.ball };
    m.stop(); sim.match = null;
    return out;
  } finally { clearOverrides(); DEV.on = false; sim.dispose(); }
}

export const tests = {
  async passWaitsForTheBurst() {
    const on = await go({}), off = await go({ bufferPass: 0 }), ai = await go({ human: false });
    const burst = P('dribble.active');
    const ok = on.dribble && on.inBurst && on.buffered && on.thrownAt != null && on.thrownAt > P('input.buffer') && on.thrownAt <= burst + 0.2 && on.caught
      && off.buffered && off.thrownAt == null
      && ai.thrownAt == null && P('input.bufferPass') >= burst;
    return { ok, on, off, ai, burst };
  },
};
