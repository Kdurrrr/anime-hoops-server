// Vertical play (directive 10 §4.4, §7.3-7.9, A07; docs/anime/styles3-core.md §7): aerial catches that move with an
// elevated athlete, self-passes with the ONE real ball reserved to the passer, the backboard self-pass (thrown at
// the glass, the rebound predicted with the engine's own ball physics, the same ball caught in the air) and a rise /
// hang override for special leaps. Sim state only; src/hoop.js is read (ballAccel, contactImpulse, PHYS), never edited.
//
//   install(play) -> play.aerial
//     catchVolume(p, { zMin, zMax, r, until, R, ball, source, onCatch(e), allowFlight, delay, descending }) -> V { off(), done }
//         (delay: s before it opens; descending: only a ball on its way down - a self-pass uses 0.15 s and true)
//         hands from p.z + zMin to p.z + zMax, within r ft: the free game ball inside is caught (resolve slot 'collect',
//         before any grounded collector); through R.transfer when a reservation holds the ball
//     selfPass(p, { vel, catch: { zMin, zMax, r, window }, dur, kind, source, keepReserve, allow, allowAbilities,
//                   onCatch(e), onMiss(why) }) -> { ok, reason, R, V, ball }
//         the ball tossed (release 'toss') under a ball reservation of p alone: nobody else can take it until it is
//         caught or the window runs out (onMiss('time'); the reservation ends, the ball is anybody's)
//         request 14: expose (true | s): the toss is an EXPOSED ball (King's Self Alley) - while it flies to the catch it
//         is a block candidate (kind 'shot', not held: play.contest decides like any block), and a tip by anyone else
//         ends the self-pass (onMiss('tipped')); after the catch the move's own protection applies
//     boardThrow(p, hoop, { aimZ, speed, aimY, from }) -> { vx, vy, vz }   a throw at the glass above the rim
//     predictBoard(state, hoop, { catchZ, maxT, dt }) -> { hitT, hit, catchT, at, apex, path } | null   (pure)
//     predictFall(state, { catchZ, maxT, dt }) -> { t, at, apex, path } | null   (pure: a ball already off the glass;
//         path: its way down, every step, until catchZ)
//     boardPass(p, { hoop, aimZ, speed, catchZ, catch, ...selfPass }) -> selfPass result + { prediction }
//     rise(p, { height | vz, hang, toward, speed, source }) -> { stop(), state } | null    leap (if grounded) then
//         hold at the apex for `hang` s; toward/speed steer the body in the air
//     rising(p) -> state | null
// Events: 'play:aerial.catch' { who, ball, at, source }, 'play:aerial.miss' { who, why, source },
//         'play:aerial.selfPass' { who, vel, kind, source }, 'play:aerial.rise' { who, vz, hang }.
import { ballAccel, contactImpulse, PHYS, BALL_R } from '../../hoop.js';
import { G } from '../../mathx.js';
import { ACT, EV } from './contracts.js';
import { airborne } from './shoot.js';

export function install(play) {
  const world = play.world, E = play.engine, now = () => play.now();
  const vols = [], rises = new Map();
  let seq = 0;

  const gameFree = () => { try { return E.gameBalls().filter((b) => !b.heldBy); } catch { return []; } };
  function inVolume(V, b) {
    const p = V.p, z = p.z || 0;
    if (Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > V.r + 1e-9) return false;
    return b.z >= z + V.zMin - 1e-9 && b.z <= z + V.zMax + 1e-9;
  }
  function live(V) { return !V.done && now() <= V.until + 1e-9 && world.athletes.includes(V.p) && !V.p.down && !V.p.ball; }
  // (open yet: after its delay, and - descending - only a ball on its way down)
  const open = (V, b) => now() >= V.from - 1e-9 && (!V.descending || (b.vz ?? 0) <= 0);
  function catchVolume(p, o = {}) {
    const V = {
      id: ++seq, p, zMin: o.zMin ?? 3, zMax: o.zMax ?? 10.5, r: o.r ?? 3, until: o.until ?? now() + (o.window ?? 2), R: o.R || null,
      source: o.source || null, onCatch: o.onCatch || null, allowFlight: !!o.allowFlight, done: false, from: now() + (o.delay ?? 0), descending: !!o.descending,
    };
    V.off = () => { V.done = true; const i = vols.indexOf(V); if (i >= 0) vols.splice(i, 1); };
    vols.push(V);
    return V;
  }
  // the 'collect' slot, claims first (d = -1): an airborne catch beats a grounded collector in the same substep
  const offCatch = play.resolve.register('collect', 'aerial.catch', () => {
    if (!vols.length || !E.isLive()) return null;
    const out = [];
    for (const V of vols) {
      if (!live(V)) continue;
      const F = play.ball.flight?.();
      for (const b of gameFree()) {
        if (!V.allowFlight && F && F.ball === b) continue;
        if (!inVolume(V, b) || !open(V, b)) continue;
        out.push({ by: V.p, d: -1, kind: 'aerialCatch', apply: () => {
          if (!live(V) || b.heldBy || !inVolume(V, b)) return false;
          const at = { x: b.x, y: b.y, z: b.z };
          const r = V.R && V.R.state === 'live' ? V.R.transfer(b, V.p, 'catch', { force: true }) : play.ball.transfer(b, V.p, 'catch', { force: true });
          if (!r?.ok) return false;
          V.off();
          play.emit('play:aerial.catch', { who: V.p, ball: V.p.ball, at, source: V.source });
          try { V.onCatch?.({ who: V.p, at, ball: V.p.ball, V }); } catch (e) { play.report(e, 'aerial onCatch'); }
          return { how: 'aerialCatch' };
        } });
      }
    }
    return out.length ? out : null;
  });

  // ---------------------------------------------------------------- self-pass
  const pending = new Map();         // p -> { R, V, until, onMiss, source }
  function selfPass(p, o = {}) {
    if (!p?.ball) return { ok: false, reason: 'need ball' };
    if (!E.isLive()) return { ok: false, reason: 'dead ball' };
    const C = o.catch || {}, window = C.window ?? o.window ?? 2.5;
    const t = play.reserve.take({
      by: p, ball: true, kind: o.kind || 'selfPass', dur: o.dur ?? window + 0.5, cancelOn: ['stun', 'leave', 'dead', 'score'],
      allow: o.allow || [ACT.DUNK, ACT.LAYUP, ACT.JUMP], allowAbilities: o.allowAbilities || [],
    });
    if (!t.ok) return { ok: false, reason: t.reason };
    const R = t.R;
    const vel = o.vel || { vx: 0, vy: 0, vz: 12 };
    const rel = R.release(p, 'toss', { vel });
    if (!rel?.ok) { R.cancel('refused'); return { ok: false, reason: rel?.reason || 'not released' }; }
    const resKey = { selfPass: p };
    play.ball.reserve?.(p, window, { source: resKey });
    const S = { p, R, resKey, until: now() + window, onMiss: o.onMiss || null, source: o.source || null, done: false, ball: rel.ball };
    if (o.expose) {
      const exUntil = o.expose === true ? S.until : now() + +o.expose;
      S.offSrc = play.block?.addSource?.(() => (!S.done && now() <= exUntil + 1e-9 && S.ball && !S.ball.heldBy && gameFree().includes(S.ball) ? [{ ball: S.ball, by: p, kind: 'shot', held: false, toss: true }] : []));
      S.offTip = play.bus.on(EV.LOOSE, (e) => { if (!S.done && e.ball === S.ball && e.who && e.who !== p) miss(S, 'tipped'); });
    }
    S.V = catchVolume(p, { zMin: C.zMin, zMax: C.zMax, r: C.r, until: S.until, R, source: o.source, delay: C.delay ?? 0.15, descending: C.descending !== false, onCatch: (e) => {
      S.done = true; pending.delete(p); unexpose(S);
      if (!o.keepReserve && R.state === 'live') R.end('caught');
      try { o.onCatch?.({ ...e, R }); } catch (err) { play.report(err, 'selfPass onCatch'); }
    } });
    R.onEnd = (why) => { if (!S.done) miss(S, why); };
    pending.set(p, S);
    play.emit('play:aerial.selfPass', { who: p, vel, kind: o.kind || 'selfPass', source: o.source || null });
    return { ok: true, reason: null, R, V: S.V, ball: rel.ball };
  }
  function unexpose(S) { if (S.offSrc) { S.offSrc(); S.offSrc = null; } if (S.offTip) { S.offTip(); S.offTip = null; } }
  function miss(S, why) {
    if (S.done) return;
    S.done = true; pending.delete(S.p); S.V.off(); unexpose(S);
    if (S.R.state === 'live') S.R.end('missed');
    play.ball.unreserve?.(S.resKey);                // (request 14: its own reserve only, never another's)
    play.emit('play:aerial.miss', { who: S.p, why, source: S.source });
    try { S.onMiss?.(why); } catch (e) { play.report(e, 'selfPass onMiss'); }
  }

  // ---------------------------------------------------------------- the backboard
  // a throw from `from` (default p's ball) at the glass: the point on the board's face above the rim (aimZ), aimY ft
  // across from the rim line toward the thrower; flight time = distance / speed, gravity only (the prediction below
  // adds drag and spin)
  function boardThrow(p, hoop, { aimZ = 12, speed = 30, aimY = null, from = null } = {}) {
    const b = from || p.ball || { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 5 };
    const side = Math.sign(p.pos.y - hoop.y) || 1, y = hoop.y + (aimY ?? Math.max(-1.2, Math.min(1.2, (p.pos.y - hoop.y) * 0.15))) * (aimY == null ? 1 : side);
    const T = { x: hoop.boardX + hoop.dir * BALL_R, y, z: aimZ };
    const dx = T.x - b.x, dy = T.y - b.y, dz = T.z - b.z, d = Math.hypot(dx, dy, dz), tau = Math.max(0.15, d / Math.max(1, speed));
    return { vx: dx / tau, vy: dy / tau, vz: (dz + 0.5 * G * tau * tau) / tau };
  }
  // pure: a copy of the ball flown with the engine's air model and the glass's contact; -> where it meets the board
  // and where, after the board, it comes down through catchZ (or its apex if it never gets that high again)
  function predictBoard(s, hoop, { catchZ = 9.5, maxT = 2.5, dt = 1 / 120 } = {}) {
    const b = { x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, wx: s.wx || 0, wy: s.wy || 0, wz: s.wz || 0 };
    const acc = { x: 0, y: 0, z: 0 }, r = BALL_R, path = [];
    let t = 0, hit = null, hitT = null, apex = null, catchT = null, at = null;
    while (t < maxT) {
      ballAccel(b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, acc);
      const pvz = b.vz;
      b.vx += acc.x * dt; b.vy += acc.y * dt; b.vz += acc.z * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; t += dt;
      if (!hit && Math.abs(b.y - hoop.y) < 3 + r && b.z > 9.5 - r && b.z < 13.5 + r) {
        const side = (b.x - hoop.boardX) * hoop.dir;
        if (side < r && side > -0.5) {
          b.x = hoop.boardX + hoop.dir * r;
          if (contactImpulse(b, hoop.dir, 0, 0, PHYS.boardE, PHYS.boardMu) > 0) { hit = { x: b.x - hoop.dir * r, y: b.y, z: b.z }; hitT = t; }
        }
      }
      if (hit) {
        if (pvz > 0 && b.vz <= 0) apex = { x: b.x, y: b.y, z: b.z, t };
        if (b.vz < 0 && b.z <= catchZ && catchT == null) { catchT = t; at = { x: b.x, y: b.y, z: b.z }; break; }
      }
      if ((path.length === 0 || t - path[path.length - 1].t >= 0.05)) path.push({ x: b.x, y: b.y, z: b.z, t });
      if (b.z < r) break;
    }
    if (!hit) return null;
    if (!at && apex) { at = { x: apex.x, y: apex.y, z: apex.z }; catchT = apex.t; }
    return { hitT, hit, catchT, at, apex, path };
  }
  // pure: the ball as it is now (after the glass), flown with the air model -> where it comes down through catchZ (or its
  // apex if it never gets that high again); the self-pass re-aims at this once the real bounce is known
  function predictFall(s, { catchZ = 9.5, maxT = 2.5, dt = 1 / 120 } = {}) {
    const b = { x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, wx: s.wx || 0, wy: s.wy || 0, wz: s.wz || 0 };
    const acc = { x: 0, y: 0, z: 0 };
    let t = 0, apex = null;
    const path = [];
    while (t < maxT && b.z > BALL_R) {
      ballAccel(b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, acc);
      const pvz = b.vz;
      b.vx += acc.x * dt; b.vy += acc.y * dt; b.vz += acc.z * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; t += dt;
      if (pvz > 0 && b.vz <= 0) apex = { x: b.x, y: b.y, z: b.z, t };
      if (b.vz < 0) path.push({ x: b.x, y: b.y, z: b.z, t });
      if (b.vz < 0 && b.z <= catchZ) return { t, at: { x: b.x, y: b.y, z: b.z }, apex, path };
    }
    return apex ? { t: apex.t, at: { x: apex.x, y: apex.y, z: apex.z }, apex, path } : null;
  }
  function boardPass(p, o = {}) {
    const hoop = o.hoop || play.attackHoop(p);
    if (!hoop) return { ok: false, reason: 'no hoop' };
    if (!p?.ball) return { ok: false, reason: 'need ball' };
    const vel = boardThrow(p, hoop, o);
    const from = p.ball;
    const prediction = predictBoard({ x: from.x, y: from.y, z: from.z, vx: vel.vx, vy: vel.vy, vz: vel.vz }, hoop, { catchZ: o.catchZ ?? 9.5 });
    const r = selfPass(p, { ...o, vel, kind: o.kind || 'boardPass' });
    return { ...r, prediction, vel };
  }

  // ---------------------------------------------------------------- rise / hang
  function rise(p, o = {}) {
    if (!p || p.down) return null;
    const vz = o.vz ?? Math.sqrt(2 * G * Math.max(0.1, o.height ?? 4));
    if (p.grounded !== false) airborne(p, vz); else p.vz = Math.max(p.vz || 0, vz);
    const S = { p, phase: 'up', hang: Math.max(0, o.hang ?? 0), hangLeft: Math.max(0, o.hang ?? 0), apexZ: null, toward: o.toward || null, speed: o.speed ?? null, source: o.source || null, t0: now() };
    rises.set(p, S);
    play.emit('play:aerial.rise', { who: p, vz, hang: S.hang, source: S.source });
    return { state: S, stop: (why = 'stopped') => { if (rises.get(p) === S) { rises.delete(p); S.phase = 'done'; S.why = why; } } };
  }
  function stepRises(h) {
    for (const [p, S] of [...rises]) {
      if (!world.athletes.includes(p) || p.down) { rises.delete(p); continue; }
      if (S.toward && S.speed != null) {
        const dx = S.toward.x - p.pos.x, dy = S.toward.y - p.pos.y, l = Math.hypot(dx, dy), v = Math.min(S.speed, l / Math.max(h, 1e-6));
        p.vel.x = l > 1e-6 ? (dx / l) * v : 0; p.vel.y = l > 1e-6 ? (dy / l) * v : 0;
      }
      if (S.phase === 'up') {
        if (p.grounded) { rises.delete(p); S.phase = 'done'; continue; }
        if ((p.vz || 0) <= 0) { S.apexZ = p.z; S.phase = S.hang > 0 ? 'hang' : 'fall'; }
      }
      if (S.phase === 'hang') {
        p.vz = 0; p.z = S.apexZ;
        S.hangLeft -= h;
        if (S.hangLeft <= 1e-9) S.phase = 'fall';
      }
      if (S.phase === 'fall' && p.grounded) { rises.delete(p); S.phase = 'done'; }
    }
  }
  // the 'custom' slot: rises, and self-passes whose window ran out
  const offStep = play.resolve.register('custom', 'aerial.step', (pl, h) => [{ by: null, d: 0, kind: 'aerialStep', apply: () => {
    if (rises.size) stepRises(h);
    for (const S of [...pending.values()]) if (!S.done && now() > S.until + 1e-9) miss(S, 'time');
    for (let i = vols.length - 1; i >= 0; i--) if (!live(vols[i])) vols.splice(i, 1);
    return false;
  } }]);

  const offClean = play.bus.on('source:cleanup', (e) => {
    const S = pending.get(e.who); if (S) miss(S, e.why || 'cleanup');
    rises.delete(e.who);
    for (const V of [...vols]) if (V.p === e.who) V.off();
  });
  return {
    catchVolume, selfPass, boardThrow, predictBoard, predictFall, boardPass, rise,
    rising: (p) => { const S = rises.get(p); return S ? { phase: S.phase, apexZ: S.apexZ, hangLeft: S.hangLeft, source: S.source } : null; },
    pendingOf: (p) => { const S = pending.get(p); return S ? { until: S.until, source: S.source, R: S.R } : null; },
    volumes: () => vols.filter(live).map((V) => ({ id: V.id, p: V.p, zMin: V.zMin, zMax: V.zMax, r: V.r, until: V.until, source: V.source })),
    reset() { for (const S of [...pending.values()]) miss(S, 'reset'); vols.length = 0; rises.clear(); },
    dispose() { offCatch(); offStep(); offClean(); vols.length = 0; rises.clear(); pending.clear(); },
  };
}

