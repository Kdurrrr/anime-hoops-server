// Cosmetic clones and cinematic actors (Styles vol IV, anime-34; docs/anime/styles4-core.md §6). An actor is a
// position, a facing and a look that fx/v4.js draws WITH THE OWNER'S OWN RENDERER (his real customised puppet, its
// live pose or a snapshot of it) - never a drawn stand-in. Actors are sim records so every replica and a late joiner
// see the same ones, but they are not athletes: no collider, no hands, no catch, no score, no interception, and the
// AI never sees them. (A gameplay-capable temporary entity is not built here: the Style that truly needs one builds
// it locally and says so.)
//
//   install(play) -> play.actors
//     spawn({ owner, kind = 'cosmetic' | 'cine', source, by, at: { x, y } | null (the owner's spot), offset: { dx, dy },
//             follow: 'owner' | 'none' | fn(A, t) -> { x, y, facing? } (sim code, deterministic), facing, dur,
//             look: { alpha = 0.6, tint: '#hex' | null, tintA, mirror: false, pose: 'live' | 'snapshot', add: false },
//             observers: 'all' | 'opponents' | 'team', onEnd(A, why) }) -> A | null
//     A: { id, owner, kind, source, pos: { x, y }, facing, look, t0, until, state }   A.move(x, y, facing) ; A.end(why)
//     of(owner) -> [A] ; list() -> [A] ; end(id, why) ; clearBy({ by, source, owner }, why)
//   Events: 'actor:spawn' { who: owner, A }, 'actor:end' { who: owner, A, why }
// Bounded: ACTORS.max live at once (the oldest goes 'crowded'), ACTORS.maxDur each. Cleanup: dur, the owner leaving,
// 'source:cleanup' of the owner, play.reset, the match ending.
export const ACTORS = Object.freeze({ max: 24, maxDur: 20 });

export function install(play) {
  const world = play.world, now = () => play.now();
  const live = [];
  let seq = 0;

  function spawn(o = {}) {
    const p = o.owner;
    if (!p || !world.athletes.includes(p)) return null;
    while (live.length >= ACTORS.max) end(live[0], 'crowded');
    const base = o.at || { x: p.pos.x, y: p.pos.y }, off = o.offset || { dx: 0, dy: 0 };
    const A = { id: ++seq, owner: p, kind: o.kind === 'cine' ? 'cine' : 'cosmetic', source: o.source || null, by: o.by || p,
      pos: { x: base.x + (off.dx || 0), y: base.y + (off.dy || 0) }, off: { dx: off.dx || 0, dy: off.dy || 0 }, facing: o.facing ?? p.facing ?? 0,
      follow: o.follow || (o.at ? 'none' : 'owner'), look: { alpha: 0.6, tint: null, tintA: 0.5, mirror: false, pose: 'live', add: false, ...(o.look || {}) },
      observers: o.observers || 'all', t0: now(), until: now() + Math.min(o.dur ?? ACTORS.maxDur, ACTORS.maxDur), state: 'live', onEnd: o.onEnd || null };
    A.move = (x, y, f) => { A.pos.x = x; A.pos.y = y; if (f != null) A.facing = f; };
    A.end = (why = 'ended') => end(A, why);
    live.push(A);
    play.emit('actor:spawn', { who: p, A, kind: A.kind, source: A.source });
    return A;
  }
  function end(A, why) {
    if (!A || A.state !== 'live') return false;
    A.state = 'ended';
    const i = live.indexOf(A); if (i >= 0) live.splice(i, 1);
    try { A.onEnd?.(A, why); } catch (e) { play.report(e, 'actor onEnd'); }
    play.emit('actor:end', { who: A.owner, A, why });
    return true;
  }
  const match = (A, f) => (!f.by || A.by === f.by) && (!f.source || A.source === f.source) && (!f.owner || A.owner === f.owner);
  function clearBy(f = {}, why = 'cleared') { let n = 0; for (const A of [...live]) if (match(A, f) && end(A, why)) n++; return n; }

  function step() {
    const t = now();
    for (const A of [...live]) {
      if (!world.athletes.includes(A.owner)) { end(A, 'left'); continue; }
      if (t >= A.until - 1e-9) { end(A, 'time'); continue; }
      if (A.follow === 'owner') { A.pos.x = A.owner.pos.x + A.off.dx; A.pos.y = A.owner.pos.y + A.off.dy; A.facing = A.owner.facing; }
      else if (typeof A.follow === 'function') {
        try { const r = A.follow(A, t - A.t0); if (r) { A.pos.x = r.x; A.pos.y = r.y; if (r.facing != null) A.facing = r.facing; } } catch (e) { play.report(e, 'actor follow'); end(A, 'error'); }
      }
    }
  }
  const offStep = play.resolve.register('custom', 'actors.step', () => (live.length ? [{ by: null, d: 0, kind: 'actorsStep', apply: () => { step(); return false; } }] : null));
  const offs = [
    play.bus.on('source:cleanup', (e) => { if (e.who) clearBy({ owner: e.who }, e.why || 'cleanup'); }),
    ...['results', 'stopped'].map((s) => play.bus.on('match:' + s, () => clearBy({}, 'match end'))),
  ];
  return {
    spawn, clearBy,
    end: (id, why = 'ended') => end(live.find((A) => A.id === id), why),
    of: (p) => live.filter((A) => A.owner === p),
    list: () => [...live],
    reset() { clearBy({}, 'reset'); },
    dispose() { clearBy({}, 'dispose'); offStep(); for (const o of offs) o(); },
  };
}
