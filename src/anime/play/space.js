// Positions as transactions (Styles vol IV, anime-34; docs/anime/styles4-core.md §4): an atomic two-player swap
// (Switcher, Luka's position plays), a bounded position history and a scoped rewind (Luka's Illusion). Sim state,
// deterministic, nothing on the wall clock.
//
//   install(play) -> play.space
//     swap(a, b, { by, source, ball = 'holder' | 'spot', vel = 'zero' | 'keep' | 'swap', facing = 'swap' | 'keep', attack })
//         -> { ok, reason }   both bodies move in the same call (engine.blink), feet / joints / held ball with them.
//         ball 'holder': the ball stays in its holder's hands (it moves with him); 'spot': possession stays where it
//         was - the athlete who lands on the holder's spot gets it (play.ball.transfer 'swap', forced).
//         Refused: 'not in the game', 'same', 'reserved' (either is in a reservation that isn't by's), 'down',
//         'protected' (attack: a guard category, e.g. 'displace', that the other athlete's protection stops).
//     history(p) -> [sample] newest first   at(p, ago) -> sample | null   (the newest sample at least `ago` s old)
//         sample: { t, tick (120 Hz), x, y, z, vx, vy, facing, epoch }
//     rewind(p, ago, { by, source, vel = 'zero' | 'restore', facing = true, maxAgo = SPACE.span }) -> { ok, reason, at }
//         only the position (and optionally the velocity / facing): never the score, the clock, cooldowns, the ball's
//         owner or any random outcome. Refused: 'no history', 'other match' (the sample is from before the last match
//         start / reset: a new epoch), 'too far' (ago > maxAgo).
//     epoch() / newEpoch(why)                 histories are cleared and stamped per epoch (match start, play.reset)
//   SPACE: { every: 0.05 s sampling, span: 6 s kept }
//   Events: 'space:swap' { who: a, other: b, by, source }, 'space:rewind' { who, by, source, from, to, ago }
export const SPACE = Object.freeze({ every: 0.05, span: 6 });

export function install(play) {
  const world = play.world, E = play.engine, now = () => play.now();
  const hist = new Map();             // p -> [sample] (oldest first, bounded)
  let epoch = 1, lastT = -Infinity;
  const max = Math.ceil(SPACE.span / SPACE.every) + 2;

  function sample(p, t) {
    return { t, tick: Math.round(t * 120), x: p.pos.x, y: p.pos.y, z: p.z ?? 0, vx: p.vel?.x ?? 0, vy: p.vel?.y ?? 0, facing: p.facing ?? 0, epoch };
  }
  function record(t) {
    for (const p of world.athletes) {
      let L = hist.get(p);
      if (!L) hist.set(p, (L = []));
      L.push(sample(p, t));
      if (L.length > max) L.splice(0, L.length - max);
    }
    for (const p of [...hist.keys()]) if (!world.athletes.includes(p)) hist.delete(p);
  }
  function newEpoch(why = 'epoch') { epoch++; hist.clear(); lastT = -Infinity; play.emit('space:epoch', { who: null, epoch, why }); return epoch; }

  function at(p, ago) {
    const L = hist.get(p); if (!L || !L.length) return null;
    const t = now() - ago;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].t <= t + 1e-9) return { ...L[i] };
    return null;
  }
  function rewind(p, ago, o = {}) {
    if (!p || !world.athletes.includes(p)) return { ok: false, reason: 'not in the game' };
    if (ago > (o.maxAgo ?? SPACE.span) + 1e-9) return { ok: false, reason: 'too far' };
    const s = at(p, ago);
    if (!s) return { ok: false, reason: 'no history' };
    if (s.epoch !== epoch) return { ok: false, reason: 'other match' };
    const from = { x: p.pos.x, y: p.pos.y };
    E.blink(p, s.x, s.y, { anywhere: true, stop: o.vel !== 'restore', vel: o.vel === 'restore' ? { x: s.vx, y: s.vy } : null, face: o.facing === false ? null : s.facing });
    play.time?.repin?.(p);
    play.emit('space:rewind', { who: p, by: o.by || null, source: o.source || null, from, to: { x: p.pos.x, y: p.pos.y }, ago });
    return { ok: true, reason: null, at: s };
  }

  function swap(a, b, o = {}) {
    if (!a || !b || !world.athletes.includes(a) || !world.athletes.includes(b)) return { ok: false, reason: 'not in the game' };
    if (a === b) return { ok: false, reason: 'same' };
    if (a.down || b.down) return { ok: false, reason: 'down' };
    for (const q of [a, b]) { const R = play.reserve?.of?.(q); if (R && R.by !== o.by && !(o.reservation && R === o.reservation)) return { ok: false, reason: 'reserved' }; }
    // (an attack category, checked on whichever of the two isn't `by`: play/guard.js)
    if (o.attack && play.guard?.check) for (const q of [a, b]) if (q !== o.by && play.guard.check(q, o.attack, { attacker: o.by }).out !== 'open') return { ok: false, reason: 'protected' };
    const A = { x: a.pos.x, y: a.pos.y, f: a.facing, v: { x: a.vel.x, y: a.vel.y } }, B = { x: b.pos.x, y: b.pos.y, f: b.facing, v: { x: b.vel.x, y: b.vel.y } };
    const fs = o.facing !== 'keep', vm = o.vel || 'zero';
    const velOf = (own, other) => (vm === 'keep' ? own.v : vm === 'swap' ? other.v : { x: 0, y: 0 });
    E.blink(a, B.x, B.y, { anywhere: true, vel: velOf(A, B), face: fs ? B.f : null });
    E.blink(b, A.x, A.y, { anywhere: true, vel: velOf(B, A), face: fs ? A.f : null });
    if (o.ball === 'spot') {
      const holder = a.ball ? a : b.ball ? b : null;
      if (holder) { const to = holder === a ? b : a; const R = play.reserve?.of?.(holder); const tr = R && R.ball ? R.transfer(holder, to, 'swap', { force: true }) : play.ball?.transfer?.(holder, to, 'swap', { force: true }); if (tr && !tr.ok) play.report(new Error(`space.swap ball: ${tr.reason}`), 'space.swap'); }
    }
    play.time?.repin?.(a); play.time?.repin?.(b);
    play.emit('space:swap', { who: a, other: b, by: o.by || null, source: o.source || null, ball: o.ball || 'holder' });
    return { ok: true, reason: null };
  }

  const offStep = play.resolve.register('custom', 'space.record', () => {
    const t = now();
    return t - lastT >= SPACE.every - 1e-9 ? [{ by: null, d: 0, kind: 'spaceRecord', apply: () => { lastT = t; record(t); return false; } }] : null;
  });
  const offs = [play.bus.on('match:prep', () => newEpoch('match'))];
  return {
    swap, at, rewind, newEpoch, epoch: () => epoch,
    history: (p) => (hist.get(p) || []).slice().reverse().map((s) => ({ ...s })),
    reset() { newEpoch('reset'); },
    dispose() { offStep(); for (const o of offs) o(); hist.clear(); },
  };
}
