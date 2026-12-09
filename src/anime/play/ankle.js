// Ankle breaks (A4; directive 07 §10; docs/anime/play-defense.md). B:Z: about 2.0 s on the floor (parity ankle.down
// 1.4 s + ankle.getup 0.6 s, observed), no movement (ankle.slowMul 0).
//
// ACT.ANKLE is a forced action: it ends whatever the victim was running (steal, jump, dribble, an ability), locks
// movement for 'down' and (slowMul 0) 'getup', and the matrix (ankleBroken.*.* = X) plus the engine knockdown status
// (fallen = no control, p.down) refuse every steal, jump and block while it runs. Control comes back when it ends.
// The body falls through engine.knockdown (seed saved and restored: no p.rng draw), toward `dir`.
//
// Immunity is per cause (contracts.js CAUSE, lowest to highest: failedStealAnkle, abilityAnkle, stun, knockback,
// cine), read through protect.immune (statuses + parity immunity.implies). An Unbreakable-type Zone grants
// failedStealAnkle only, so it shrugs off a failed steal but still falls to an ability ankle break. Someone already
// down is only re-triggered by a higher cause (parity ankle.restack 'higher').
//
//   install(play) -> play.ankle
//     trigger(p, by, { cause = abilityAnkle, dur, down, getup, dir, source }) -> { ok, reason, dur }
//     isDown(p) -> the running ankle { cause, by, phase, left } | null
//     stats(p) -> the defensive record (steal.js defStats)
//     softened(p) -> bool            contact softening (below): the athlete modifier CONTACT_MOD is on p
// Events: EV.ANKLE { who, by, cause, dur, state: 'down' | 'up' | 'resist', why }; the engine's own 'ankle' (fx).
import { P } from '../parity/index.js';
import { ACT, REASON, EV, CAUSE } from './contracts.js';
import { registerAction } from './actions.js';
import { defStats } from './steal.js';

const STATUS_ID = 'play.ankle';
export const CONTACT_MOD = 'anime.play.contact';
const rank = (cause) => { const o = P('immunity.order'); const i = o.indexOf(cause); return i < 0 ? 0 : i; };

registerAction({
  id: ACT.ANKLE,
  forced: true,
  interruptible: false,
  requires: { ball: 'any', live: false, down: true },
  phases: (c) => [['down', c.args.down ?? c.P('ankle.down')], ['getup', c.args.getup ?? c.P('ankle.getup')]],
  move: (c) => { if (c.phase !== 'getup') return 'locked'; const k = c.P('ankle.slowMul'); return k > 0 ? `slow:${k}` : 'locked'; },
  step(c) {
    // cleansed early (an ability removed the knockdown): control comes back now
    const left = c.run.phases.slice(c.run.i).reduce((s, ph) => s + ph[1], 0) - c.run.phaseT;
    if (c.data.applied && left > 0.05 && !c.play.layer.status.has(c.p, STATUS_ID)) c.play.actions.end(c.p, 'cleansed', ACT.ANKLE);
  },
  end(c, why) {
    const p = c.p, play = c.play, swap = c.data.swap;
    if (swap) return;                                       // (a higher cause took over: its knockdown stays)
    play.layer.status.remove(p, STATUS_ID, why);
    if (why !== 'done' && p.bal && p.bal.state !== 'ok') {
      // interrupted (a restart, a reset): back on the feet at once
      p.bal.state = 'getup'; p.bal.getT = 0; p.bal.t = 1;
    }
    const after = P('ankle.after');
    if (why === 'done' && after > 0) play.layer.status.apply(p, { id: 'play.ankle.after', cat: 'immune', dur: after, immune: { [c.args.cause]: true }, show: false });
    play.emit(EV.ANKLE, { who: p, by: c.args.by || null, cause: c.args.cause, state: 'up', why });
  },
});

export function install(play) {
  const world = play.world, E = play.engine;

  const running = (p) => p?.play?.runs?.find((r) => r.id === ACT.ANKLE && !r.done) || null;

  function trigger(p, by = null, { cause = CAUSE.ABILITY_ANKLE, dur = null, down = null, getup = null, dir = null, source = null } = {}) {
    if (!p || !world.athletes.includes(p)) return { ok: false, reason: REASON.NO_TARGET };
    if (play.protect.immune(p, cause)) {
      play.emit(EV.ANKLE, { who: p, by, cause, state: 'resist', why: 'immune' });
      return { ok: false, reason: 'immune' };
    }
    const old = running(p), mode = P('ankle.restack');
    if (old && (mode === 'never' || (mode === 'higher' && rank(cause) <= rank(old.args.cause)))) return { ok: false, reason: REASON.DOWN };
    let d0 = down ?? P('ankle.down'), g0 = getup ?? P('ankle.getup');
    if (dur != null) { const k = dur / Math.max(1e-6, d0 + g0); d0 *= k; g0 *= k; }
    const total = d0 + g0;
    if (old) old.data.swap = true;
    const r = play.actions.start(p, ACT.ANKLE, { cause, by, down: d0, getup: g0, source }, { force: true });
    if (!r.ok) return { ok: false, reason: r.reason };
    const fallDir = dir && (dir.x || dir.y) ? dir : by ? { x: p.pos.x - by.pos.x, y: p.pos.y - by.pos.y } : null;
    if (old) play.layer.status.remove(p, STATUS_ID, 'restack');
    const s = E.knockdown(p, total, fallDir, { by, cause, ankle: true, id: STATUS_ID, name: 'ANKLES', source: source || 'play.ankle' });
    if (!s) {
      play.actions.end(p, 'resisted', ACT.ANKLE);
      return { ok: false, reason: 'immune' };
    }
    r.run.data.applied = true;
    const S = defStats(play, p); S.ankles++;
    play.emit(EV.ANKLE, { who: p, by, cause, dur: total, state: 'down', source });
    return { ok: true, reason: null, dur: total };
  }

  // ---- contact softening: the engine floors a runner who meets a body at arcade speed (stumble reaches 1 on
  // contact). B:Z shows no such falls. An athlete modifier sets ct.brace (contact/body.js -> rig contactHit divides
  // the contact instability by it) to parity contact.brace for every play athlete; dispose() takes it off.
  const softened = new Map();
  function soften() {
    const on = P('contact.soften'), brace = P('contact.brace');
    for (const p of world.athletes) {
      if (!p.ath?.addMod) continue;
      if (!on) { if (softened.has(p)) { p.ath.removeMod(CONTACT_MOD); softened.delete(p); } continue; }
      if (softened.get(p) === brace && p.ath.mods?.some((m) => m.id === CONTACT_MOD)) continue;
      p.ath.addMod({ id: CONTACT_MOD, source: 'anime.play', caps: { 'ct.brace': { mul: 0, add: brace } } });
      softened.set(p, brace);
    }
  }
  const stage = (w) => { if (w === world && !play.disposed) soften(); };
  world.stages.push(stage);
  soften();

  return {
    trigger,
    isDown(p) {
      const r = running(p); if (!r) return null;
      const left = r.phases.slice(r.i).reduce((s, ph) => s + ph[1], 0) - r.phaseT;
      return { cause: r.args.cause, by: r.args.by || null, phase: r.phases[r.i]?.[0], left };
    },
    stats: (p) => ({ ...defStats(play, p) }),
    softened: (p) => softened.has(p),
    reset() {},
    dispose() {
      const i = world.stages.indexOf(stage); if (i >= 0) world.stages.splice(i, 1);
      for (const p of softened.keys()) p.ath?.removeMod?.(CONTACT_MOD);
      softened.clear();
    },
  };
}
