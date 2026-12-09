// What the AI can see of the others, and when (docs/anime/ai.md s.3). No perfect reactions to hidden information:
//
//   visible, after the observer's reaction delay:   abilities others start (and end), their statuses (the auras),
//                                                   Zones turning on/off and a Zone's rolled outcome, Awakenings,
//                                                   shot starts, passes, a change of possession
//   hidden:                                         cooldowns, charges, meters, rolls not yet made, intents, targets
//
// Each observer (an AI athlete's brain) draws its own delay for each salient event from its own seeded stream when
// the event happens (index.js reactDelay), so two AIs see the same play at different moments. An opponent's salient
// event also opens the observer's "reaction window": it makes no new decision until it has seen it (index.js).
// Cooldowns of others are ESTIMATED from the uses this observer saw and the ability's published cooldown (what a
// player who knows the Style would track), with a per-observer error.
// Visibility (directive 08 §8.3, core/visibility.js): an athlete hidden from an observer's team is not perceived -
// his events are never seen by that observer, and lagged(q, d, B) gives B the LAST KNOWN sample (where he was when he
// vanished, with that moment's velocity: hidden: true) instead of where he is. No omniscience.
import { getAbility } from '../core/ability.js';

const HISTORY = 1.0;          // (s) physical samples kept per athlete (the lagged snapshot reads back this far)
const LOG_KEEP = 40;          // (s) events kept in the log
// statuses an observer can't "see" (the engine's own bookkeeping: a dash shows as motion, not as an aura)
const invisible = (s) => s?.source === 'engine' || s?.id === 'engine.drive';

export function createPerception({ layer, world, brainsOf, delayFor, now }) {
  const bus = layer.bus, E = layer.engine;
  let log = [], seq = 0;
  const hist = new Map();                    // athlete -> [{ t, x, y, vx, vy, z, ball, shooting, airborne, dribbling }]
  const prev = new Map();                    // athlete -> last frame's { shooting, ball }
  const offs = [];
  const V = layer.visibility || null;
  const lastKnown = new Map();               // athlete -> the sample when he was last hidden
  const sampleOf = (q) => ({ t: now(), x: q.pos.x, y: q.pos.y, vx: q.vel.x, vy: q.vel.y, z: q.z || 0, ball: !!q.ball, shooting: !!q.move?.shot, airborne: !q.grounded, dribbling: !!q.move?.dribble, protect: !!q.input?.protect });
  const hiddenFrom = (B, q) => !!V && V.any() && !!B?.p && !V.canSee(B.p, q);
  if (V) offs.push(bus.on('vis:set', (e) => { if (e.who && e.mode === 'hidden') lastKnown.set(e.who, sampleOf(e.who)); }));

  // an event every observer will see after its own delay
  function note(type, who, extra = {}, salient = false) {
    if (!who) return null;
    const ev = { id: ++seq, type, who, t0: now(), seen: new Map(), endT: null, endSeen: new Map(), salient, ...extra };
    for (const B of brainsOf()) {
      if (B.p === who) { ev.seen.set(B, ev.t0); continue; }
      if (hiddenFrom(B, who)) { ev.seen.set(B, Infinity); continue; }      // (hidden from B: B never sees it)
      const d = delayFor(B, ev);
      ev.seen.set(B, ev.t0 + d);
      if (salient && !E.sameTeam(B.p, who)) B.blindUntil = Math.max(B.blindUntil, ev.t0 + d), B.lastReact = { type, who: who.name, at: ev.t0, delay: d };
    }
    log.push(ev);
    return ev;
  }
  function end(match, endT = now()) {
    for (let i = log.length - 1; i >= 0; i--) {
      const ev = log[i];
      if (ev.endT == null && match(ev)) {
        ev.endT = endT;
        for (const B of brainsOf()) ev.endSeen.set(B, endT + (ev.seen.get(B) ?? ev.t0) - ev.t0);
        return ev;
      }
    }
    return null;
  }
  const seenAt = (ev, B) => ev.seen.get(B) ?? ev.t0 + (B.react0 ?? 0.3);
  const endSeenAt = (ev, B) => (ev.endT == null ? Infinity : ev.endSeen.get(B) ?? ev.endT + (B.react0 ?? 0.3));

  offs.push(bus.on('ability:start', (e) => note('ability', e.who, { ab: e.ab, slot: e.slot, run: e.run, dir: e.run?.target?.dir || null }, true)));
  offs.push(bus.on('ability:end', (e) => end((ev) => ev.type === 'ability' && ev.run === e.run)));
  offs.push(bus.on('status:apply', (e) => { if (!e.refreshed && !invisible(e.status)) note('status', e.who, { status: e.status }, e.status.cat === 'field'); }));
  offs.push(bus.on('status:expire', (e) => end((ev) => ev.type === 'status' && ev.status === e.status)));
  offs.push(bus.on('zone:on', (e) => note('zone', e.who, { zone: e.zone, outcome: e.outcome }, true)));
  offs.push(bus.on('zone:off', (e) => end((ev) => ev.type === 'zone' && ev.who === e.who)));
  offs.push(bus.on('awaken:start', (e) => note('awaken', e.who, { style: e.style }, true)));
  offs.push(bus.on('awaken:end', (e) => end((ev) => ev.type === 'awaken' && ev.who === e.who)));
  offs.push(bus.on('layer:reset', () => reset()));

  // ------------------------------------------------------------ once a frame: physical samples and their events
  function frame() {
    const t = now();
    for (const q of world.athletes) {
      const shooting = !!q.move?.shot, ball = !!q.ball;
      let H = hist.get(q); if (!H) hist.set(q, (H = []));
      H.push({ t, x: q.pos.x, y: q.pos.y, vx: q.vel.x, vy: q.vel.y, z: q.z || 0, ball, shooting, airborne: !q.grounded, dribbling: !!q.move?.dribble, protect: !!q.input?.protect });
      while (H.length > 2 && t - H[0].t > HISTORY) H.shift();
      const P = prev.get(q);
      if (P) {
        if (shooting && !P.shooting) note('shot', q, {}, true);
        if (ball && !P.ball) note('gotBall', q, {}, true);
      }
      prev.set(q, { shooting, ball });
    }
    for (const q of [...hist.keys()]) if (!world.athletes.includes(q)) { hist.delete(q); prev.delete(q); }
    if (log.length > 64) log = log.filter((ev) => t - (ev.endT ?? ev.t0) < LOG_KEEP || (ev.endT == null && t - ev.t0 < LOG_KEEP * 3));
  }

  // ------------------------------------------------------------ what observer B sees of q now
  // the body as it was `delay` s ago (the latest sample at or before then)
  function lagged(q, delay, B = null) {
    if (hiddenFrom(B, q)) { const k = lastKnown.get(q); return k ? { ...k, hidden: true } : null; }
    const H = hist.get(q); if (!H || !H.length) return null;
    const t = now() - delay;
    let s = H[0];
    for (const x of H) { if (x.t <= t + 1e-9) s = x; else break; }
    return s;
  }
  function seen(B, q) {
    const t = now(), out = { p: q, running: [], statuses: [], zone: null, awaken: null, lastUse: {}, shots: 0 };
    for (const ev of log) {
      if (ev.who !== q || seenAt(ev, B) > t + 1e-9) continue;
      const on = endSeenAt(ev, B) > t + 1e-9;
      if (ev.type === 'ability') {
        out.lastUse[ev.ab.id] = Math.max(out.lastUse[ev.ab.id] ?? -Infinity, ev.t0);
        if (on) out.running.push({ id: ev.ab.id, ab: ev.ab, slot: ev.slot, kind: ev.ab.kind, since: ev.t0, age: t - ev.t0, dir: ev.dir });
      } else if (ev.type === 'status' && on) out.statuses.push(ev.status);
      else if (ev.type === 'zone' && on) out.zone = { id: ev.zone?.id, name: ev.zone?.name, outcome: ev.outcome, since: ev.t0 };
      else if (ev.type === 'awaken' && on) out.awaken = { since: ev.t0 };
    }
    return out;
  }
  // the estimated cooldown left of q's ability (s): 0 = looks ready (or never seen used)
  function cdGuess(B, seenQ, abId) {
    const ab = getAbility(abId); if (!ab) return 0;
    const last = seenQ.lastUse[abId]; if (last == null) return 0;
    let cd = typeof ab.cooldown === 'function' ? safe(() => ab.cooldown(seenQ.p), 0) : ab.cooldown || 0;
    return Math.max(0, last + cd * (B.cdK ?? 1) - now());
  }
  // salient events B has seen in the last `win` s (for hints that react to "what just happened")
  function recent(B, win = 1.5, filter = null) {
    const t = now(), out = [];
    for (const ev of log) { const s = seenAt(ev, B); if (s <= t + 1e-9 && t - s <= win && (!filter || filter(ev))) out.push(ev); }
    return out;
  }
  function reset() { log = []; hist.clear(); prev.clear(); lastKnown.clear(); }
  function dispose() { for (const off of offs.splice(0)) off(); reset(); }
  return { frame, lagged, seen, cdGuess, recent, reset, dispose, note, canSee: (B, q) => !hiddenFrom(B, q), lastKnown: (q) => lastKnown.get(q) || null, get log() { return log; } };
}

function safe(fn, dflt) { try { return fn(); } catch { return dflt; } }
