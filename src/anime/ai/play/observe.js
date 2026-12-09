// What a Basketball: Zero brain can see, and when (A9; directive 07 §28.2 "do not allow the AI to read hidden player
// inputs"; docs/anime/play-ai.md §2). One observer per play layer, shared by every brain.
//
// Visible (each brain learns it after its own reaction delay, seeded per brain and event):
//   'burst'     an evasive dribble starting (the low crossover is on screen: dribble.js DRIBBLE_EV 'burst')
//   'shot'      a shot motion starting (act:start shoot; a tapped fake looks the same until it is a fake)
//   'fake'      the pump fake motion (EV.FAKE)            'rise'   the shooter leaving the floor (act:phase rise)
//   'finish'    a layup / dunk gather (act:start)          'pass'   a pass windup (act:start pass)
//   'steal'     a steal lunge (act:start steal)            'jump'   a jump (act:start jump)
//   'gotBall'   someone gaining the ball (sampled once a frame)
//   bodies      positions and velocities, read back `delay` seconds (lagged)
// Hidden (never read): dribble charges (p.play.charges), cooldowns, held keys, buffers, aims, the Styles' meters.
// A brain COUNTS the evasive dribbles it saw since the handler's last estimated refill (the public rules: parity
// dribble.charges / regen.* / refresh) - that is all it knows of anyone's charges.
// Visibility (directive 08 §8.3, core/visibility.js): an athlete hidden from B's team is not observed - an event he
// makes while hidden is never seen by that team, and body(B, q) is his LAST KNOWN sample (position and velocity when
// he vanished, hidden: true). The ball stays visible (a pass to him, a loose ball he picks up: he is revealed).
import { EV, ACT } from '../../play/contracts.js';
import { DRIBBLE_EV } from '../../play/dribble.js';
import { hash32 } from '../../core/rng.js';
import { P } from '../../parity/index.js';

const KEEP = 12;            // (s) events kept
const HIST = 1.0;           // (s) body samples kept
const GAP = 0.1;            // (s) a gap in the sampling longer than this drops the samples (no brain was reading)

export function createObserver(play) {
  const bus = play.bus, world = play.world;
  const log = [];
  const hist = new Map();               // athlete -> [{ t, x, y, vx, vy, z, ball }]
  let seq = 0, lastHolder = null, frameT = -1;
  const offs = [];
  const now = () => play.now();
  const V = play.layer?.visibility || null, E = play.engine;
  const lastKnown = new Map();
  const hiddenFrom = (B, q) => !!V && V.any() && !!B?.p && q !== B.p && !V.canSee(B.p, q);
  // the teams that can't see `who` right now (stored on each event: what was hidden then stays unseen)
  function blindTeams(who) {
    if (!V || !V.any() || !V.state(who)) return null;
    const out = new Set();
    for (const q of world.athletes) { const k = E.teamOf(q); if (!out.has(k) && !V.canSee(q, who)) out.add(k); }
    return out.size ? out : null;
  }
  const note = (type, who, data = {}) => { if (!who) return; log.push({ id: ++seq, type, who, t0: now(), blind: blindTeams(who), ...data }); };
  if (V) offs.push(bus.on('vis:set', (e) => { const q = e.who; if (q && e.mode === 'hidden') lastKnown.set(q, { t: now(), x: q.pos.x, y: q.pos.y, vx: q.vel.x, vy: q.vel.y, z: q.z || 0, ball: !!q.ball }); }));

  offs.push(bus.on(DRIBBLE_EV, (e) => { if (e.phase === 'burst') note('burst', e.who, { T: e.T }); }));
  offs.push(bus.on(EV.FAKE, (e) => note('fake', e.who)));
  offs.push(bus.on(EV.ACT_START, (e) => {
    const a = e.act;
    // (a tapped shot becomes a pump fake mid-motion: still the one shot motion on screen, noted once)
    if (a === ACT.SHOOT || a === ACT.PUMP_FAKE) { if (!log.some((ev) => ev.who === e.who && ev.type === 'shot' && now() - ev.t0 < 0.6)) note('shot', e.who); }
    else if (a === ACT.LAYUP || a === ACT.DUNK) note('finish', e.who, { kind: a });
    else if (a === ACT.PASS) note('pass', e.who);
    else if (a === ACT.STEAL) note('steal', e.who);
    else if (a === ACT.JUMP) note('jump', e.who);
  }));
  offs.push(bus.on(EV.ACT_PHASE, (e) => { if (e.act === ACT.SHOOT && e.phase === 'rise') note('rise', e.who); }));

  // once a frame (the first brain to think calls it): body samples, possession changes, the log trimmed
  function frame() {
    const t = world.time;
    if (t === frameT) return;
    // (directive 09: brains come and go at run time. If no brain looked for a while - every seat human, then an AI
    // attached - the samples from before the gap are stale: drop them, so a body reads as it is now, not as it was
    // when the last brain left. A frame-by-frame sim never has a gap this long)
    if (frameT >= 0 && t - frameT > GAP) hist.clear();
    frameT = t;
    for (const q of world.athletes) {
      let H = hist.get(q); if (!H) hist.set(q, (H = []));
      H.push({ t, x: q.pos.x, y: q.pos.y, vx: q.vel.x, vy: q.vel.y, z: q.z || 0, ball: !!q.ball });
      while (H.length > 2 && t - H[0].t > HIST) H.shift();
    }
    for (const q of [...hist.keys()]) if (!world.athletes.includes(q)) hist.delete(q);
    const h = play.holder();
    if (h && h !== lastHolder) note('gotBall', h);
    lastHolder = h;
    while (log.length && t - log[0].t0 > KEEP) log.shift();
  }

  // the delay before brain B knows event ev: its base and a seeded spread (hash of the brain and the event, so the
  // order brains ask in never matters); a teammate's event is called out (0.6x); his own is instant
  function delay(B, ev) {
    if (ev.who === B.p) return 0;
    const u = hash32(`${B.key}|${ev.id}`, B.seed) / 4294967296;
    let d = B.L.react + (u * 2 - 1) * B.L.reactSpread;
    if (play.engine.sameTeam(ev.who, B.p)) d *= 0.6;
    return Math.max(0.05, d);
  }
  const seen = (B, ev) => !(ev.blind && ev.who !== B.p && ev.blind.has(E.teamOf(B.p))) && ev.t0 + delay(B, ev) <= now() + 1e-9;
  // the events B has seen: newest first
  function events(B, filter = null, win = KEEP) {
    const t = now(), out = [];
    for (let i = log.length - 1; i >= 0; i--) {
      const ev = log[i];
      if (t - ev.t0 > win) break;
      if ((!filter || filter(ev)) && seen(B, ev)) out.push(ev);
    }
    return out;
  }
  const last = (B, who, type) => { for (let i = log.length - 1; i >= 0; i--) { const ev = log[i]; if (ev.who === who && ev.type === type && seen(B, ev)) return ev; } return null; };

  // q's body as B sees it (B's reaction base back in time)
  function body(B, q) {
    if (hiddenFrom(B, q)) { const k = lastKnown.get(q); if (k) return { ...k, hidden: true }; }
    const H = hist.get(q);
    if (!H || !H.length || q === B.p) return { x: q.pos.x, y: q.pos.y, vx: q.vel.x, vy: q.vel.y, z: q.z || 0 };
    const t = now() - B.L.react * 0.5;              // (bodies are read faster than events: continuous motion)
    let s = H[0];
    for (const x of H) { if (x.t <= t + 1e-9) s = x; else break; }
    return s;
  }

  // what B believes of handler q's dribbles: { left, max, seen, protUntil, lastBurst }
  //   left        charges q still has, by B's count (max - the bursts seen since the estimated refill)
  //   protUntil   the end of the dribble window B has seen start (burst start + parity dribble.protect.to)
  function dribbles(B, q) {
    const max = P('dribble.charges'), t = now();
    const trig = P('dribble.regen.trigger'), empty = P('dribble.regen.empty'), part = P('dribble.regen.partial');
    const refresh = P('dribble.refresh') || {};
    let n = 0, lastT = null, protUntil = -Infinity, refillAt = null;
    // oldest first: count the bursts seen, refilling where the public rules say the bar came back
    const evs = events(B, (ev) => ev.who === q && (ev.type === 'burst' || (ev.type === 'gotBall' && refresh.catch))).reverse();
    for (const ev of evs) {
      if (refillAt != null && ev.t0 >= refillAt) { n = 0; refillAt = null; }
      if (ev.type === 'gotBall') { n = 0; refillAt = null; continue; }
      n = Math.min(max, n + 1); lastT = ev.t0;
      protUntil = Math.max(protUntil, ev.t0 + P('dribble.protect.to'));
      refillAt = trig === 'empty' && n < max ? null : ev.t0 + (n >= max ? empty : part);
    }
    if (refillAt != null && t >= refillAt) n = 0;
    return { left: Math.max(0, max - n), max, seen: n, protUntil, lastBurst: lastT };
  }

  // q's position as team k may know it (the coach's matchups): his body, or his last known spot while hidden from k
  function teamPos(k, q) {
    if (V && V.any() && E.teamOf(q) !== k && !V.canSee({ team: k }, q)) { const L = lastKnown.get(q); if (L) return { x: L.x, y: L.y, hidden: true }; }
    return { x: q.pos.x, y: q.pos.y };
  }

  function reset() { log.length = 0; hist.clear(); lastHolder = null; frameT = -1; lastKnown.clear(); }
  function dispose() { for (const off of offs.splice(0)) off(); reset(); }
  return { frame, delay, seen, events, last, body, teamPos, dribbles, reset, dispose, canSee: (B, q) => !hiddenFrom(B, q), lastKnown: (q) => lastKnown.get(q) || null, get log() { return log; } };
}
