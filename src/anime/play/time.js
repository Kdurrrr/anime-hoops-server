// Per-player time (Styles vol IV, anime-34; docs/anime/styles4-core.md §1). Slow motion and freezes scoped to
// PLAYERS (and free balls): never the server tick, the room clock or the match clock. A scaled athlete's body steps
// with h * scale (his rig runs on his own clock: movement, gravity, animation), his play actions and his ability
// phases advance at the same rate; his ability cooldowns don't, unless the entry says so. A frozen athlete (scale 0)
// isn't stepped at all and is pinned where he stopped (his velocity is kept and resumes); his controller is read as
// neutral, and he starts no action or ability ('frozen'). Everything is sim state on sim time: deterministic, it
// replicates by input replication, a late joiner rebuilds it by replay.
//
//   install(play) -> play.time
//     apply(p, { scale = 0, parts = ['move', 'actions', 'abilities'], by, source, dur, name, attack }) -> entry | null
//         attack: a guard category ('time'): a protection window of the target refuses it (null, 'time:refused')
//         parts: 'move' (the body: rig, gravity, animation), 'actions' (play action phases), 'abilities' (ability
//         phases, follow-up / override windows), 'cooldowns' (ability cooldowns). dur is clamped to TIME.maxDur.
//         entry: { id, who, scale, parts, by, source, t0, until, end(why) }
//     scaleOf(p, part = 'move') -> the lowest scale of p's entries covering part (1 with none; 0 = frozen)
//     frozen(p) -> bool                      scaleOf(p, 'move') === 0
//     remove(p, { by, source }) -> n         clearBy({ by, source }, why) -> n        list(p) / all()
//     repin(p)                               a frozen body moved on purpose (swap / rewind) stays frozen there
//     pinBall(ball, { by, source, dur }) -> handle { end(why) }    a FREE ball held where it is (velocity kept and
//         restored, its shot timers paused); a ball that gets caught or held ends the pin ('caught')
//   Events: 'time:apply' { who, scale, parts, by, source, until }, 'time:end' { who, why, source },
//           'time:ball' { ball, state: 'pin' | 'release', why }
// Rules (adaptation; directive 11 §9.3, directive 12 §7.4): several entries on one athlete take the LOWEST scale per
// part (a freeze wins over a slow); no entry outlives TIME.maxDur; everything a source placed goes with
// 'source:cleanup' (leave / release / unequip), the match ending, play.reset and the layer's reset; an athlete who
// leaves the game loses his entries.
import { EV } from './contracts.js';

export const TIME = Object.freeze({ maxDur: 12, parts: Object.freeze(['move', 'actions', 'abilities', 'cooldowns']), defaultParts: Object.freeze(['move', 'actions', 'abilities']) });

export function install(play) {
  const world = play.world, layer = play.layer, now = () => play.now();
  const byP = new Map();              // p -> [entry]
  const wrapped = new Map();          // p -> { own, fn } (p.update as it was)
  const pins = new Map();             // p -> { x, y, z }   (frozen bodies)
  const balls = [];                   // pinned free balls
  let seq = 0;

  const covers = (en, part) => en.parts.includes(part);
  function scaleOf(p, part = 'move') {
    const L = byP.get(p); if (!L || !L.length) return 1;
    let s = 1;
    for (const en of L) if (covers(en, part) && en.scale < s) s = en.scale;
    return s;
  }
  const frozen = (p) => scaleOf(p, 'move') <= 0;

  // the body on its own clock: p.update(h * scale), or not at all while frozen
  function wrap(p) {
    if (wrapped.has(p)) return;
    const own = Object.prototype.hasOwnProperty.call(p, 'update'), fn = p.update;
    wrapped.set(p, { own, fn });
    p.update = function (h, inp) {
      const s = scaleOf(p, 'move');
      if (s >= 1) return fn.call(this, h, inp);
      if (s <= 0) return undefined;
      return fn.call(this, h * s, inp);
    };
  }
  function unwrap(p) {
    const w = wrapped.get(p); if (!w) return;
    wrapped.delete(p);
    if (w.own) p.update = w.fn; else delete p.update;
  }
  function refresh(p) {
    const L = byP.get(p);
    if (!L || !L.length) { byP.delete(p); unwrap(p); pins.delete(p); layer.onControl?.(p); return; }
    wrap(p);
    if (frozen(p)) { if (!pins.has(p)) pins.set(p, { x: p.pos.x, y: p.pos.y, z: p.z ?? 0 }); }
    else pins.delete(p);
    layer.onControl?.(p);
  }

  function apply(p, o = {}) {
    if (!p || !world.athletes.includes(p)) return null;
    // (an attack category: the target's protection windows may refuse it - play/guard.js)
    if (o.attack && play.guard?.check) { const g = play.guard.check(p, o.attack, { attacker: o.by }); if (g.out !== 'open') { play.emit('time:refused', { who: p, by: o.by || null, source: o.source || null, reason: 'protected', cat: g.window?.cat }); return null; } }
    const parts = (o.parts || TIME.defaultParts).filter((x) => TIME.parts.includes(x));
    const scale = Math.max(0, Math.min(1, o.scale ?? 0));
    const dur = Math.min(o.dur ?? TIME.maxDur, TIME.maxDur);
    const en = { id: ++seq, who: p, scale, parts, by: o.by || null, source: o.source || null, name: o.name || null, t0: now(), until: now() + dur, state: 'live' };
    en.end = (why = 'ended') => end(en, why);
    const L = byP.get(p) || []; L.push(en); byP.set(p, L);
    refresh(p);
    play.emit('time:apply', { who: p, scale, parts, by: en.by, source: en.source, until: en.until, entry: en });
    return en;
  }
  function end(en, why) {
    if (en.state !== 'live') return false;
    en.state = 'ended';
    const L = byP.get(en.who); if (L) { const i = L.indexOf(en); if (i >= 0) L.splice(i, 1); }
    refresh(en.who);
    play.emit('time:end', { who: en.who, why, source: en.source, by: en.by, entry: en });
    return true;
  }
  const match = (en, { by = null, source = null } = {}) => (!by || en.by === by) && (!source || en.source === source);
  function remove(p, f = {}, why = 'removed') { let n = 0; for (const en of [...(byP.get(p) || [])]) if (match(en, f) && end(en, why)) n++; return n; }
  function clearBy(f = {}, why = 'cleared') { let n = 0; for (const p of [...byP.keys()]) n += remove(p, f, why); for (const B of [...balls]) if (match(B, f)) releaseBall(B, why); return n; }
  function clearAll(why) { for (const p of [...byP.keys()]) remove(p, {}, why); for (const B of [...balls]) releaseBall(B, why); }

  // ---------------------------------------------------------------- free balls
  function pinBall(ball, o = {}) {
    if (!ball || ball.heldBy) return null;
    const old = balls.find((B) => B.ball === ball); if (old) releaseBall(old, 'replaced');
    const B = { ball, x: ball.x, y: ball.y, z: ball.z, v: { vx: ball.vx, vy: ball.vy, vz: ball.vz }, t: ball.t, age: ball.age, by: o.by || null, source: o.source || null,
      until: now() + Math.min(o.dur ?? TIME.maxDur, TIME.maxDur), state: 'live' };
    B.end = (why = 'ended') => releaseBall(B, why);
    balls.push(B);
    play.emit('time:ball', { who: B.by, ball, state: 'pin', source: B.source });
    return B;
  }
  function releaseBall(B, why) {
    if (B.state !== 'live') return false;
    B.state = 'ended';
    const i = balls.indexOf(B); if (i >= 0) balls.splice(i, 1);
    if (!B.ball.heldBy) { B.ball.vx = B.v.vx; B.ball.vy = B.v.vy; B.ball.vz = B.v.vz; }
    play.emit('time:ball', { who: B.by, ball: B.ball, state: 'release', why, source: B.source });
    return true;
  }

  // ---------------------------------------------------------------- every substep (the play stage's custom slot: after
  // the actions, before the world moves free balls)
  function step(h) {
    const t = now();
    for (const p of [...byP.keys()]) {
      if (!world.athletes.includes(p)) { remove(p, {}, 'left'); continue; }
      for (const en of [...byP.get(p)]) if (t >= en.until - 1e-9) end(en, 'time');
    }
    for (const [p, at] of pins) { p.pos.x = at.x; p.pos.y = at.y; if (p.z != null) p.z = at.z; }
    for (const B of [...balls]) {
      const b = B.ball;
      if (b.heldBy) { releaseBall(B, 'caught'); continue; }
      if (t >= B.until - 1e-9) { releaseBall(B, 'time'); continue; }
      b.x = B.x; b.y = B.y; b.z = B.z; b.vx = 0; b.vy = 0; b.vz = 0;
      if (b.t != null) b.t = B.t - h;            // (stepBall adds h back: the shot's own clock stands still)
      if (b.age != null) b.age = B.age - h;
    }
  }
  const offStep = play.resolve.register('custom', 'time.step', (pl, h) => (byP.size || balls.length ? [{ by: null, d: 0, kind: 'timeStep', apply: () => { step(h); return false; } }] : null));
  // a frozen athlete: neutral input, no action, no ability
  const hold = (q) => byP.has(q) && frozen(q);
  layer.inputHolds ||= [];
  layer.inputHolds.push(hold);
  const offGate = layer.addGate((q) => (hold(q) ? 'frozen' : null));
  layer.timeScale = (p, part) => (byP.size ? scaleOf(p, part) : 1);
  const offs = [
    play.bus.on('source:cleanup', (e) => { if (e.who) clearBy({ by: e.who }, e.why || 'cleanup'); }),
    ...['results', 'stopped'].map((s) => play.bus.on(EV.MATCH + s, () => clearAll('match end'))),
  ];

  return {
    apply, scaleOf, frozen, remove, clearBy, pinBall,
    // a frozen body moved on purpose (a swap, a rewind): it stays frozen where it now is
    repin(p) { if (pins.has(p)) pins.set(p, { x: p.pos.x, y: p.pos.y, z: p.z ?? 0 }); },
    list: (p) => (byP.get(p) || []).map((en) => ({ id: en.id, scale: en.scale, parts: [...en.parts], by: en.by, source: en.source, left: Math.max(0, en.until - now()) })),
    all: () => [...byP.entries()].flatMap(([p, L]) => L.map((en) => ({ who: p, id: en.id, scale: en.scale, parts: [...en.parts], source: en.source, left: Math.max(0, en.until - now()) }))),
    balls: () => balls.map((B) => ({ ball: B.ball, source: B.source, left: Math.max(0, B.until - now()) })),
    actionGate: (p, id, args, o = {}) => (!o.force && hold(p) ? 'frozen' : null),
    reset() { clearAll('reset'); },
    dispose() {
      clearAll('dispose'); offStep(); offGate(); for (const o of offs) o();
      const i = layer.inputHolds.indexOf(hold); if (i >= 0) layer.inputHolds.splice(i, 1);
      delete layer.timeScale;
    },
  };
}
