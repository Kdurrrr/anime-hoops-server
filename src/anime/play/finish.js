// Layups and dunks (A5; directive 07 §16-18, §27 situation 7; docs/anime/play-shoot.md §5).
// B:Z (docs/research/bbz-gameplay.md §13): Space with the ball picks by distance to the rim (contracts.js spaceKind
// with parity layup.maxD / dunk.maxD): a layup inside the small arc, a dunk outside it, a plain jump beyond. Both score
// 2. Dunks are blocked from the front, sometimes the side, never from behind (A4: block.dunkSide). Alley-oops are not
// universal (style moves; in 1v1 they become layups): a hook for the Styles.
//
// A finish is a timed sequence, never a score at the press:
//   layup  gather (grounded, steering at the rim) -> rise (airborne, scripted to the layup spot, apex at its end) ->
//          release a short arc at the rim (the ball is the engine's: rim, net, judge) -> follow (landing)
//   dunk   gather -> rise (to the dunk spot at the rim, apex at its end) -> the RIM FRAME (start of finish): the
//          resolve 'finish' slot slams the ball down through the ring - only if it is still in the hands then (the
//          'block' slot runs first in the same substep) -> finish (hanging), then the body falls
// A block knocks the held ball loose (A4: play.ball.loose); the run sees the empty hands and ends 'blocked': a blocked
// finish never scores.
//
// install(play) -> play.finish
//   kind(p) -> 'layup' | 'dunk' | 'jump'            what Space with the ball does here
//   begin(p, { kind }) -> { ok, reason }             Space with the ball: a layup / dunk press (play.input.press, so a
//                                                    finish pressed during a catch is buffered); 'jump' presses A4's ACT.JUMP
//   alleyOop(p, { ability, kind, solo }) -> { ok, reason }   the Styles' hook: refused unless parity oop.universal or
//                                                    `ability`; solo (1v1) turns it into a layup; works in the air
//   blockable(p, run, blocker?) -> the held ball for shoot.blockableNow (A4 calls that one)
//   log (the last 32 finishes: { kind, t0, takeoff, rimAt, result })
// Directive 09 (A08): a dunk's rec carries rec.play.dunk, its source (sourceOf: abilities, reservation, Zone,
// Awakening, approach speed) - impact.js turns the made dunk into play:dunk.impact from it.
import { P } from '../parity/index.js';
import { ACT, REASON, PROT, PROT_KIND, spaceKind, approachSide, norm } from './contracts.js';
import { registerAction } from './actions.js';
import { G } from '../../mathx.js';
import { rimOf, launch, airborne, faceBody, steady } from './shoot.js';

export const FINISH_EV = Object.freeze({ RIM: 'play:finish.rim' });
// Request 14 (§15 phase protection; docs/anime/play-defense.md §8): a special dunk / layup carries its protection INTO
// the shared finish it starts - protectFinish(rows, { counters, harden, phases }) turns [cat, kind] rows (a Style's
// PLAY table) into per-phase windows (gather, rise, finish) for alleyOop / begin({ protect }): they open and close with
// the finish's own phases, on the finisher's own clock, so nothing is lost between the Style giving back its slot and
// the rim frame (the reported Malevolent Dunk bug).
export const FINISH_PHASES = Object.freeze(['gather', 'rise', 'finish', 'follow']);
export function protectFinish(rows, { counters = null, harden = null, phases = FINISH_PHASES } = {}) {
  const out = [];
  for (const r of rows || []) {
    const cat = Array.isArray(r) ? r[0] : r?.cat ?? r, kind = (Array.isArray(r) ? r[1] : r?.kind) || PROT_KIND.IFRAME;
    for (const phase of phases) out.push({ cat, kind, phase, counters, harden });
  }
  return out;
}
// the committed-finish rows of a move "protected from ordinary defence" (request 14 §15 'protected' class, q14-protect3):
// the ordinary jump block and the ordinary steal are refused for the whole finish; ability blocks / steals (the special
// counters) still meet it. protectFinish(ORDINARY_FINISH) -> the phase windows for alleyOop / begin({ protect })
export const ORDINARY_FINISH = Object.freeze([Object.freeze([PROT.BLOCK, PROT_KIND.IFRAME]), Object.freeze([PROT.STEAL, PROT_KIND.IFRAME])]);
// the shared jump shot's phases (shoot.js ACT.SHOOT), for protectFinish(rows, { phases: SHOT_PHASES }) -> shoot.begin
export const SHOT_PHASES = Object.freeze(['prep', 'rise', 'follow']);
const ST = new WeakMap();
const I = (c) => ST.get(c.play);
const EPS = 1e-9;

const hooks = (kind) => ({
  requires: { ball: 'own', grounded: true, live: true },
  check: (c) => (I(c) ? I(c).check(c, kind) : REASON.NOT_BUILT),
  step: (c, h) => I(c)?.step(c, h),
  end: (c, why) => I(c)?.end(c, why),
});
registerAction({
  id: ACT.LAYUP, ...hooks('layup'),
  phases: (c) => [['gather', c.args.oop ? 0 : c.P('layup.gather')], ['rise', c.P('layup.rise')], ['follow', c.P('layup.follow')]],
  move: { gather: 'scripted', rise: 'scripted', follow: 'locked' },
  enter: { gather: (c) => I(c)?.gather(c), rise: (c) => I(c)?.takeoff(c), follow: (c) => I(c)?.layup(c) },
});
// (directive 10: a special dunk's rise / hang override - args.rise / args.hang in s, from alleyOop or start - else the
// athlete's own pp.dunk.rise / pp.dunk.finish)
registerAction({
  id: ACT.DUNK, ...hooks('dunk'),
  phases: (c) => [['gather', c.args.oop ? 0 : c.args.gather ?? c.P('dunk.gather')], ['rise', c.args.rise ?? c.P('dunk.rise')], ['finish', c.args.hang ?? c.P('dunk.finish')]],
  move: { gather: 'scripted', rise: 'scripted', finish: 'locked' },
  enter: { gather: (c) => I(c)?.gather(c), rise: (c) => I(c)?.takeoff(c), finish: (c) => I(c)?.rimFrame(c) },
});

export function install(play) {
  const now = () => play.now(), E = play.engine;
  const log = [];
  const rimDist = (p, hoop) => { const c = rimOf(hoop); return Math.hypot(p.pos.x - c.x, p.pos.y - c.y); };

  function kind(p) {
    const hoop = p ? play.attackHoop(p) : null;
    if (!p?.ball || !hoop) return 'jump';
    return spaceKind(rimDist(p, hoop), { layupMax: P('layup.maxD', p), dunkMax: P('dunk.maxD', p) });
  }
  // the body's spot at the end of the rise: `reach` ft from the rim centre on the finisher's side (or where he is,
  // if already closer)
  function spotFor(p, hoop, reach) {
    const c = rimOf(hoop), dx = p.pos.x - c.x, dy = p.pos.y - c.y, d = Math.hypot(dx, dy);
    if (d <= reach) return { x: p.pos.x, y: p.pos.y };
    const u = d > 1e-6 ? { x: dx / d, y: dy / d } : { x: hoop.dir, y: 0 };
    return { x: c.x + u.x * reach, y: c.y + u.y * reach };
  }
  const faceRim = (p, hoop) => { const c = rimOf(hoop); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
  function setVel(p, v) { p.vel.x = v.x; p.vel.y = v.y; play.move?.script?.(p, { vx: v.x, vy: v.y, face: null }); }
  function lostWhy() { const m = play.ball?.state?.().mark; return m?.why === 'block' ? 'blocked' : 'lost'; }
  const entryOf = (c) => c.data.entry;
  // what a dunk comes from (directive 09; impact.js classify reads it from rec.play.dunk): the Styles abilities the
  // dunker is running (a borrowed one with its origin), the reservation he is in, his Zone and Awakening, the approach
  // speed. Taken at the gather (c) and merged again at the rim frame (prev): an ability that ended in between counts
  function sourceOf(p, c, prev = null) {
    const rec = p.anime, L = play.layer;
    const abilities = [...(prev?.abilities || [])];
    for (const r of L?.abilities?.running?.(p) || []) if (!abilities.some((a) => a.id === r.ab.id)) abilities.push({ id: r.ab.id, origin: r.borrowed?.origin || null });
    const R = play.reserve?.of?.(p);
    const reservation = R ? { kind: R.kind, style: L?.styleOf?.(R.by)?.id ?? null } : prev?.reservation || null;
    return {
      who: p, abilities, reservation,
      zone: rec?.zone?.active ? rec.zoneId : prev?.zone || null,
      awakened: !!rec?.awaken?.active || !!prev?.awakened,
      style: L?.styleOf?.(p)?.id ?? prev?.style ?? null,
      speed: prev ? prev.speed : Math.hypot(p.vel.x, p.vel.y),
      oop: prev ? prev.oop : !!c?.args?.oop,
      from: prev ? prev.from : { x: p.pos.x, y: p.pos.y },
    };
  }

  const F = {
    check(c, k) {
      if (!c.args.oop && kind(c.p) !== k) return REASON.BAD_SPOT;
      const cf = play.match?.canFinish?.(c.p);
      if (cf && !cf.ok) return cf.reason || REASON.BAD_SPOT;
      return null;
    },
    gather(c) {
      const p = c.p, d = c.data, k = c.id === ACT.DUNK ? 'dunk' : 'layup';
      d.kind = k; d.hoop = play.attackHoop(p);
      d.spot = spotFor(p, d.hoop, P(k === 'dunk' ? 'dunk.spot' : 'layup.reach', p));
      d.entry = { kind: k, who: p, t0: now(), from: { x: p.pos.x, y: p.pos.y }, takeoff: null, rimAt: null, result: null };
      log.push(d.entry); if (log.length > 32) log.shift();
      // the dunk's source for its impact (directive 09, impact.js classify): what the dunker is in at the gather
      if (k === 'dunk') d.src = sourceOf(p, c);
      // dunks: protection from the gather to the end (parity dunk.protect: the glossary lists dunks as dribble frames)
      const pk = P('dunk.protect');
      if (k === 'dunk' && pk !== 'none') {
        const T = c.run.phases.reduce((s, ph) => s + ph[1], 0);
        play.protect.open(p, PROT.STEAL, { dur: T, kind: pk === 'iframes' ? PROT_KIND.IFRAME : PROT_KIND.DRIBBLE, source: `run#${c.run.seq}`, act: c.id });
      }
      F.steerGather(c);
    },
    // the gather keeps the approach speed, steered at the spot, never past it by the takeoff
    steerGather(c) {
      const p = c.p, d = c.data, dx = d.spot.x - p.pos.x, dy = d.spot.y - p.pos.y, l = Math.hypot(dx, dy);
      const left = Math.max(EPS, c.phaseDur - c.phaseT) + c.run.phases[1][1];
      const sp = Math.min(Math.hypot(p.vel.x, p.vel.y), l / left);
      setVel(p, l > 1e-6 ? { x: (dx / l) * sp, y: (dy / l) * sp } : { x: 0, y: 0 });
      faceBody(p, faceRim(p, d.hoop));
    },
    takeoff(c) {
      const p = c.p, d = c.data;
      if (!p.ball) return;
      d.entry.takeoff = { x: p.pos.x, y: p.pos.y };
      // the apex at the end of the rise (the rim frame / the layup release)
      if (p.grounded) airborne(p, G * c.phaseDur);
      else p.vz = Math.max(p.vz, G * c.phaseDur * 0.5);
      F.steerRise(c, 0);
    },
    steerRise(c, h) {
      const p = c.p, d = c.data, left = c.phaseDur - c.phaseT;
      const dx = d.spot.x - p.pos.x, dy = d.spot.y - p.pos.y;
      setVel(p, left > h + EPS ? { x: dx / left, y: dy / left } : { x: 0, y: 0 });
      faceBody(p, faceRim(p, d.hoop));
    },
    step(c, h) {
      const p = c.p, d = c.data;
      if (!p.ball && !d.released) { if (d.entry) d.entry.result = lostWhy(); play.actions.end(p, lostWhy(), c.id); return; }
      steady(p);
      if (c.phase === 'gather') F.steerGather(c);
      else if (c.phase === 'rise') F.steerRise(c, h);
      else if (c.phase === 'finish') { p.z = d.hangZ ?? p.z; p.vz = 0; setVel(p, { x: 0, y: 0 }); }
      else if (c.phase === 'follow') setVel(p, { x: 0, y: 0 });
    },
    // the layup: a short arc at the rim, released at the apex
    layup(c) {
      const p = c.p, d = c.data;
      setVel(p, { x: 0, y: 0 });
      if (!p.ball) return;
      const hoop = d.hoop, rim = rimOf(hoop), u = norm(rim.x - p.pos.x, rim.y - p.pos.y);
      const R = { x: p.pos.x + u.x * 0.6, y: p.pos.y + u.y * 0.6, z: (p.z || 0) + P('layup.relZ', p) };
      const at = P('shoot.scoreRef') === 'takeoff' && d.entry.takeoff ? d.entry.takeoff : null;
      const r = launch(play, p, { R, T: { x: rim.x, y: rim.y, z: rim.z }, tau: P('layup.flight', p), hoop, kind: 'layup', at, info: { oop: !!c.args.oop } });
      d.released = r.ok; d.entry.rimAt = now(); d.entry.result = r.ok ? 'released' : 'refused'; d.entry.rec = r.rec;
      if (r.ok) play.shoot?.track?.(r.rec);
    },
    // the dunk's rim frame: from here the resolve 'finish' slot slams it this substep (after the 'block' slot)
    rimFrame(c) { const d = c.data; d.rimDue = true; d.hangZ = c.p.z; setVel(c.p, { x: 0, y: 0 }); },
    slam(p, run) {
      const d = run.data;
      if (run.done || d.slammed || !p.ball) return false;
      d.slammed = true;
      // (slammed a hair off the exact centre, toward the dunker: hoop.js stepBall's rim torus has no nearest ring point
      // for a ball at dx = dy = 0 and bounces it off the centre)
      const hoop = d.hoop, c = rimOf(hoop), u = norm(p.pos.x - c.x, p.pos.y - c.y), off = 0.2;
      const at = P('shoot.scoreRef') === 'takeoff' && d.entry.takeoff ? d.entry.takeoff : null;
      const src = sourceOf(p, null, d.src);
      const r = launch(play, p, { R: { x: c.x + (u.x || hoop.dir) * off, y: c.y + u.y * off, z: c.z + 0.55 }, T: null, tau: 0, hoop, kind: 'dunk', at, vel: { vx: 0, vy: 0, vz: -P('dunk.drop') }, info: { oop: !!run.args.oop, dunk: src } });
      d.released = r.ok; d.entry.rimAt = now(); d.entry.result = r.ok ? 'slammed' : 'refused'; d.entry.rec = r.rec;
      if (r.ok) play.shoot?.track?.(r.rec);
      play.emit(FINISH_EV.RIM, { who: p, kind: 'dunk', ok: r.ok, rec: r.rec });
      return r.ok ? { kind: 'dunk', rec: r.rec } : false;
    },
    end(c, why) {
      play.move?.script?.(c.p, null);
      const e = entryOf(c);
      if (e && !e.result) e.result = why;
    },
    blockable(p, run, blocker = null) {
      const ph = run.phases[run.i]?.[0], d = run.data;
      if (!p.ball || d.released || d.slammed) return null;
      const dunk = run.id === ACT.DUNK;
      if (dunk ? !P('dunk.blockable')?.[ph] : ph !== 'rise') return null;
      const f = p.facing ?? 0, z = (p.z || 0) + (ph === 'gather' ? 4 : P('layup.relZ', p));
      let side = null;
      if (dunk && blocker) {
        side = play.block?.dunkSide ? play.block.dunkSide(p, blocker) : null;
        if (!side) { const B = P('block.dunk'); side = approachSide(p.pos, blocker.pos, f, { front: B.front, side: B.side }); }
      }
      return { ball: p.ball, x: p.pos.x + Math.cos(f) * 0.6, y: p.pos.y + Math.sin(f) * 0.6, z, kind: dunk ? 'dunk' : 'layup', phase: ph, act: run.id, held: true, mul: 1, dunk, side, facing: f, by: p };
    },
  };
  ST.set(play, F);

  // the rim frame, in the 'finish' slot (after 'block' in the same substep)
  const offRim = play.resolve.register('finish', 'finish.rim', () => {
    let out = null;
    for (const p of play.world.athletes) {
      for (const run of p.play?.runs || []) {
        if (run.id !== ACT.DUNK || run.done || !run.data.rimDue || run.data.slammed) continue;
        (out || (out = [])).push({ by: p, d: 0, kind: 'dunk', apply: () => F.slam(p, run) });
      }
    }
    return out;
  });

  const api = {
    kind,
    begin(p, { kind: k = null, protect = null } = {}) {
      const want = k || kind(p);
      if (want === 'jump') return play.input.press(p, ACT.JUMP, {});
      return play.input.press(p, want === 'layup' ? ACT.LAYUP : ACT.DUNK, protect ? { protect } : {});
    },
    alleyOop(p, { ability = false, kind: k = null, solo = false, rise = null, hang = null, args = null, protect = null } = {}) {
      if (!P('oop.universal') && !ability) return { ok: false, reason: 'style only' };
      if (!p?.ball) return { ok: false, reason: REASON.NO_BALL };
      if (!E.isLive()) return { ok: false, reason: REASON.DEAD };
      const want = solo ? 'layup' : k || 'dunk';
      const a = { oop: true, ...(args || {}) };
      if (protect) a.protect = [...(a.protect || []), ...protect];
      if (rise != null) a.rise = Math.max(0.05, +rise);
      if (hang != null) a.hang = Math.max(0, +hang);
      return play.actions.start(p, want === 'layup' ? ACT.LAYUP : ACT.DUNK, a, { force: !p.grounded || !!a.force });
    },
    blockable: (p, run, blocker) => F.blockable(p, run, blocker),
    log,
    reset() { log.length = 0; },
    dispose() { offRim(); },
  };
  return api;
}
