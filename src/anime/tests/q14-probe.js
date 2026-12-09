// Request 14 (q14-protect3): what the one defensive decision (play.contest) says about a finisher at the moment he is
// in a given action with the ball - the probe the Style play tests use for "is this finish protected, and against
// what". Not a test file: imported by play-<style>.test.js and q14-protect3.test.js.
//   probeAt(sim, p, D, { act = ACT.DUNK, when }) -> got   (got.seen, got.t, and the decisions below; got.off())
//     ordinaryBlock / ordinarySteal   an ordinary jump block / steal by D
//     abilityBlock / abilitySteal     an ability block (a volume that is no listed counter: giant.snatch) / steal by D
//   counterAt(sim, p, D, counter, { act }) -> got.out   an ability block whose source is `counter`
//   refusedOrPunish(out)            the steal outcomes that keep the ball ('punish': dribble frames ankle the stealer)
import { ACT } from '../play/contracts.js';

export const refusedOrPunish = (x) => x === 'refused' || x === 'punish';

export function probeAt(sim, p, D, { act = ACT.DUNK, when = null } = {}) {
  const pl = sim.play, got = { seen: false };
  const fn = () => {
    if (got.seen || !p.ball || !pl.actions.is(p, act) || (when && !when())) return;
    got.seen = true; got.t = Math.round(pl.now() * 1000) / 1000;
    const q = (kind, x) => pl.contest.preview(kind, { defender: D, target: p, ...x }).out;
    got.ordinaryBlock = q('block', { ability: false });
    got.ordinarySteal = q('steal', { ability: false });
    got.abilityBlock = q('block', { ability: true, counter: 'giant.snatch' });
    got.abilitySteal = q('steal', { ability: true });
  };
  sim.hooks.frame.push(fn);
  got.off = () => { const i = sim.hooks.frame.indexOf(fn); if (i >= 0) sim.hooks.frame.splice(i, 1); };
  return got;
}

export function counterAt(sim, p, D, counter, { act = ACT.DUNK } = {}) {
  const pl = sim.play, got = { seen: false, out: null };
  const fn = () => {
    if (got.seen || !p.ball || !pl.actions.is(p, act)) return;
    got.seen = true;
    got.out = pl.contest.preview('block', { defender: D, target: p, ability: true, counter }).out;
  };
  sim.hooks.frame.push(fn);
  got.off = () => { const i = sim.hooks.frame.indexOf(fn); if (i >= 0) sim.hooks.frame.splice(i, 1); };
  return got;
}
