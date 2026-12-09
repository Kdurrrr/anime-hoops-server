// Cinematic holds in a room (directive 09, A03; MP-PLAN decision 2; docs/anime/net-core.md s.6). A super cinematic -
// an Awakening, a director timeline's hold (Copycat's Copy Chain, the Emperor's ultimate) - is part of the sim: when
// one starts, the room counts a fixed number of ticks in which the world doesn't step, the same on every replica and
// independent of any presentation setting (quality, reduced motion, skip keys). Everyone watches it together; the
// client paces its cutscene with room.sim.hold. Short effects (hit-stop, slow motion, the dunk camera, director holds
// played by a page's own presentation director) are presentation only: the room never reads hooks.freeze.
//
//   const H = createHolds({ bus, director, rules })     rules: { awaken: true, timelines: true } (config)
//   H.state             { active, left, total, kind: 'awaken' | 'timeline', who, name, startTick, endTick, tl }
//   H.take(tick)        at the start of a tick: true = a hold tick (the sim doesn't step; left counts down)
//   H.after(tick)       after a simulated tick: starts the holds that tick earned
//   H.involves(p)       p is in the cinematic being held (seat controller 'cinematic'; no takeover)
// The seconds are the Styles' authored cinematic lengths (sim config, never scaled by presentation settings).

export const TICK_RATE = 60;
// awakening cinematic -> seconds (the Style's AWAKEN cine length: flash / giant / copycat / phantom config.js
// AWAKEN.cine, lock config awaken.cine, sniper CFG.awaken.cineDur, jackpot cine.js DUR, emperor: the awakening
// template's default holds, as anim/templates.js plays it). tests/net-hold.test.js checks them against the configs.
export const AWAKEN_HOLD = Object.freeze({
  'flash.iAmSpeed': 3.6, 'giant.awaken': 3.8, 'lock.onlyDefender': 4.0, 'sniper.starAlignment': 3.9, 'jackpot.allIn': 3.6,
  'copycat.perfectCopy': 3.2, 'phantom.vanishingPoint': 3.3, 'emperor.awaken': 3.2,
  // directive 10 (A09's scenes, anim/templates3.js AWAKEN3 holds = the sum of each scene's phases)
  'ace.bestOfTheBest': 3.2, 'star.brightestStar': 3.3, 'gold.differentLevel': 3.3, 'thief.usurpation': 3.3,
});
export const DEFAULT_AWAKEN_HOLD = 3.5;
// anime-34 (Styles vol IV, docs/anime/styles4-core.md s.14): a Style gives its own hold as style.awakening.hold
// (seconds) - no edit of this table. The table still wins for the twelve it lists.
export const awakenHoldOf = (cine, style = null) => AWAKEN_HOLD[cine] ?? (Number.isFinite(style?.awakening?.hold) ? style.awakening.hold : DEFAULT_AWAKEN_HOLD);
export const ticksOf = (s) => Math.max(0, Math.round(s * TICK_RATE));

export function createHolds({ bus, director = null, rules = {} } = {}) {
  const R = { awaken: true, timelines: true, ...rules };
  const state = { active: false, left: 0, total: 0, kind: null, who: null, name: null, startTick: -1, endTick: -1, tl: null, count: 0 };
  const queue = [], tracked = [];
  const offs = [];
  if (R.awaken && bus) {
    offs.push(bus.on('awaken:start', (e) => {
      const cine = e.cine || e.awakening?.cine || e.style?.awakening?.cine || e.who?.anime?.style?.awakening?.cine || null;
      queue.push({ kind: 'awaken', who: e.who || null, name: cine, ticks: ticksOf(awakenHoldOf(cine, e.style || e.who?.anime?.style)), tl: null });
    }));
  }
  // the director's timelines started by sim code (Styles): their holds, as they pass
  let play0 = null;
  if (R.timelines && director) {
    play0 = director.play;
    director.play = (def) => { const tl = play0(def); if (tl && tl.ok !== false && tl.holds) tracked.push(tl); return tl; };
  }
  const H = {
    state, queue,
    take(tick) {
      if (state.left <= 0) return false;
      state.left--;
      if (state.left === 0) { state.active = false; state.endTick = tick + 1; }
      return true;
    },
    after(tick) {
      for (let i = tracked.length - 1; i >= 0; i--) {
        const tl = tracked[i];
        for (const h of tl.holds) {
          if (!h.done || h.__roomHold) continue;
          h.__roomHold = true;
          const n = ticksOf(h.dur);
          if (n > 0) queue.push({ kind: 'timeline', who: tl.lead || null, name: tl.name, ticks: n, tl });
        }
        if (tl.ended) tracked.splice(i, 1);
      }
      if (!queue.length) return;
      const n = queue.reduce((s, q) => s + q.ticks, 0), q0 = queue[0];
      queue.length = 0;
      if (n <= 0) return;
      Object.assign(state, { active: true, left: state.left + n, total: n, kind: q0.kind, who: q0.who, name: q0.name, startTick: tick + 1, endTick: -1, tl: q0.tl });
      state.count++;
    },
    involves(p) {
      if (!state.active || !p) return false;
      if (state.who === p) return true;
      return !!state.tl?.members?.includes?.(p);
    },
    inTimeline(p) { for (const tl of tracked) if (!tl.ended && tl.members?.includes?.(p)) return true; return false; },
    dispose() { for (const o of offs) o(); offs.length = 0; if (play0 && director) director.play = play0; },
  };
  return H;
}
