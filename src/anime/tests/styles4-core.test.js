// Styles vol IV shared machinery (anime-34; docs/anime/styles4-core.md): per-player time, timed-input challenges,
// special scoring transactions, swaps / position history / rewind, forms (props, body proportions), cosmetic actors,
// tethers, the committed-action feed, the protection matrix, forced actions (reservation steering), runtime movesets,
// observer-only effects, the registry (every vol IV id, missing folders skipped) and the hold / live / ult hooks.
// Small test-only abilities in hidden test Styles ('s4t*'); no vol IV Style is needed.
//   node tools/anime-test.mjs styles4-core
import { makeSim } from './harness.js';
import { registerAbility } from '../core/ability.js';
import { registerStyle, getStyle } from '../core/style.js';
import { EV, PROT, PROT_KIND } from '../play/contracts.js';
import { TIME } from '../play/time.js';
import { FORCE } from '../play/reserve.js';
import { GUARD_CATS, registerAttack, registerGuardRule } from '../play/guard.js';
import { SPACE } from '../play/space.js';
import { ACTORS } from '../play/actors.js';
import { STYLE_IDS, ALL_STYLE_IDS, VOL123_IDS, loadStyles, missingStyles, NOT_THERE } from '../styles/index.js';
import { awakenHoldOf, AWAKEN_HOLD, DEFAULT_AWAKEN_HOLD } from '../net/hold.js';
import { COURT } from '../../config.js';
import '../styles/flash/index.js';

const NO_STOP = { stopAtOver: false };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const FREE = { live: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);

registerAbility({ id: 's4tA.zap', name: 'ZAP', cooldown: 4, requires: FREE, phases: [['wind', 0.2], ['act', 0.2]], commitAt: 'act', resolveAt: { phase: 'act', at: 0 }, resolve: () => ({ ok: true }) });
registerAbility({ id: 's4tA.idle', name: 'IDLE', cooldown: 1, requires: FREE, phases: [['go', 0.05]] });
registerStyle({ id: 's4tA', name: 'S4TA', hidden: true, slots: { a1: 's4tA.zap', a2: 's4tA.idle' }, awakening: { id: 's4tA.awaken', requires: null, dur: 5, hold: 2.25, slots: {} } });

async function withSim(opts, fn) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function people(sim, list) {
  const out = { you: sim.you };
  sim.you.animeTeam = 0;
  for (const o of list) { const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: 'idle', facing: o.facing ?? 0, ball: o.ball ?? false, style: o.style }); a.animeTeam = o.team ?? 0; out[o.name] = a; }
  sim.run(0.1, null, NO_STOP);
  return out;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
const PRACTICE = (seed, ball = false) => ({ seed, mode: 'practice', play: true, you: { brain: 'idle', ball } });
// a scripted human: presses the given codes on the frames want(t) says
function human(sim, p, want) { sim.play.input.setHuman(p, () => ({ down: new Set(), pressed: want(sim.play.now()) || [], released: [], mouse: null })); }

export const tests = {
  // ---------------------------------------------------------------- §1 per-player time
  async timeScale() {
    return withSim(PRACTICE(401), async (sim) => {
      const L = sim.layer, pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX - 8, y: CY + 6, team: 1 }]);
      L.equip(V, 's4tA');
      place(sim, V, CX - 8, CY - 6); place(sim, T, CX - 8, CY + 6);
      const ev = listen(sim, ['time:apply', 'time:end']);
      const en = pl.time.apply(V, { scale: 0.5, by: T, source: 's4t.slow', dur: 2 });
      const scale = pl.time.scaleOf(V), cdScale = pl.time.scaleOf(V, 'cooldowns');
      const x0 = V.pos.x, t0 = T.pos.x;
      for (let i = 0; i < 30; i++) { V.vel.x = 12; T.vel.x = 12; sim.run(1 / 60, null, NO_STOP); }
      const dv = V.pos.x - x0, dt = T.pos.x - t0;
      // freeze wins over the slow; a frozen athlete starts no ability and is pinned
      const fz = pl.time.apply(V, { scale: 0, by: T, source: 's4t.freeze', dur: 1 });
      const at = V.pos.x;
      V.vel.x = 15; sim.run(0.3, null, NO_STOP);
      const pinned = Math.abs(V.pos.x - at) < 1e-6, frozen = pl.time.frozen(V);
      const act = L.activate(V, 'a1');
      // source:cleanup of the placer ends his entries; the clamp
      sim.play.emit(EV.MATCH + 'roster', { who: T, change: 'leave' });
      const after = pl.time.list(V).length;
      const long = pl.time.apply(V, { scale: 0.3, dur: 99, source: 's4t.long' });
      const clamped = r3(long.until - long.t0);
      pl.reset();
      const ok = scale === 0.5 && cdScale === 1 && dv > 0 && dv < dt * 0.75 && pinned && frozen && !act.ok && act.reason === 'frozen'
        && after === 0 && clamped === TIME.maxDur && pl.time.all().length === 0 && ev.some((e) => e.type === 'time:end' && e.why !== 'time') && !!en && !!fz;
      return { ok, scale, cdScale, dv: r3(dv), dt: r3(dt), pinned, frozen, act: act.reason, after, clamped };
    });
  },

  // a slowed athlete's ability phases run at his rate; his cooldown doesn't (default parts)
  async timeAbilities() {
    return withSim(PRACTICE(402), async (sim) => {
      const L = sim.layer, pl = sim.play, V = sim.you;
      L.equip(V, 's4tA'); sim.run(0.1, null, NO_STOP);
      pl.time.apply(V, { scale: 0.5, source: 's4t.slow', dur: 5 });
      const a = L.activate(V, 'a1');
      sim.run(0.3, null, NO_STOP);
      const running = L.abilities.running(V).map((r) => r.id ?? r.ab?.id), mid = running.length > 0;   // 0.3 s at x0.5 = 0.15 of a 0.4 s move
      sim.run(0.6, null, NO_STOP);
      const done = L.abilities.running(V).length === 0;
      const cd = L.state(V).slots?.a1?.cd ?? L.state(V).cooldowns?.['s4tA.zap'] ?? null;
      return { ok: a.ok && mid && done, mid, done, cd: r3(cd) };
    });
  },

  // a free ball held in the air and released with its velocity
  async timeBall() {
    return withSim(PRACTICE(403, true), async (sim) => {
      const pl = sim.play, V = sim.you;
      sim.run(0.1, null, NO_STOP);
      const r = pl.ball.release(V, 'toss', { vel: { x: 4, y: 0, z: 9 } });
      const b = r.ball || sim.balls.find((x) => !x.heldBy);
      place(sim, V, CX - 20, CY + 10);                   // (out of reach: nobody catches it)
      b.z = 7; b.vz = 6; b.vx = 3;                      // (up in the air, still rising)
      sim.run(0.02, null, NO_STOP);
      const v0 = { vx: b.vx, vz: b.vz }, z0 = b.z;
      const H = pl.time.pinBall(b, { source: 's4t.pin', dur: 0.5 });
      sim.run(0.3, null, NO_STOP);
      const held = Math.abs(b.z - z0) < 0.02;            // (reset every substep before the world moves it: one substep of gravity at most)
      sim.run(0.3, null, NO_STOP);
      const moved = Math.abs(b.z - z0) > 1e-3 || b.heldBy;
      return { ok: r.ok && !!H && held && !!moved && pl.time.balls().length === 0, held, moved: !!moved, v0: { vx: r3(v0.vx), vz: r3(v0.vz) } };
    });
  },

  // ---------------------------------------------------------------- §2 challenges
  async challengeQte() {
    return withSim(PRACTICE(404), async (sim) => {
      const L = sim.layer, pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }]);
      L.equip(V, 's4tA'); L.equip(T, 's4tA');
      let t0 = null;
      human(sim, V, (t) => (t0 != null && Math.abs(t - (t0 + 0.5)) < 0.01 ? ['KeyK'] : []));
      const ev = listen(sim, ['challenge:input', 'challenge:end']);
      let res = null;
      const C = pl.challenge.open({ kind: 'qte', by: T, source: 's4t.qte', who: [V, T], beats: [{ at: 0.5, key: 'K' }, { at: 1.0, key: 'J', who: T }], ai: 'perfect', onEnd: (C0, r) => { res = r; } });
      t0 = C.t0;
      const busy = pl.challenge.open({ kind: 'qte', by: V, who: [V], beats: [{ at: 0.2, key: 'K' }] });
      const blocked = L.activate(V, 'a1');
      sim.run(1.6, null, NO_STOP);
      const perV = res?.per.find((x) => x.who === V), perT = res?.per.find((x) => x.who === T);
      const ok = !!C && busy === null && !blocked.ok && blocked.reason === 'challenge' && res?.outcome === 'success' && perV?.hits === 1 && perT?.hits >= 1
        && ev.some((e) => e.type === 'challenge:input' && e.who === V) && pl.challenge.list().length === 0;
      return { ok, outcome: res?.outcome, perV: perV && { h: perV.hits, m: perV.misses }, perT: perT && { h: perT.hits, m: perT.misses }, blocked: blocked.reason, inputs: ev.filter((e) => e.type === 'challenge:input').length };
    });
  },

  // the wheel, the vote, an AI that fails, and cleanup on the source leaving
  async challengeKinds() {
    return withSim(PRACTICE(405), async (sim) => {
      const pl = sim.play, { you: V, T, U } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }, { name: 'U', x: CX - 6, y: CY + 4, team: 1 }]);
      let wheel = null, vote = null, fail = null;
      pl.challenge.open({ kind: 'wheel', by: V, source: 's4t.w', who: [T], wheel: { period: 1, zone: [0.4, 0.6], tries: 1 }, ai: 'perfect', onEnd: (C0, r) => { wheel = r; } });
      sim.run(1.2, null, NO_STOP);
      pl.challenge.open({ kind: 'vote', by: V, source: 's4t.v', who: [T, U], vote: { options: { K: 'shoot', J: 'pass' }, dur: 0.6 }, ai: (view, q) => (q === T ? 'K' : 'J'), onEnd: (C0, r) => { vote = r; } });
      sim.run(0.8, null, NO_STOP);
      const C = pl.challenge.open({ kind: 'qte', by: V, source: 's4t.f', who: [T], beats: [{ at: 0.3, key: 'K' }], ai: 'fail', onEnd: (C0, r) => { fail = r; } });
      sim.run(0.6, null, NO_STOP);
      let gone = null;
      pl.challenge.open({ kind: 'qte', by: V, source: 's4t.c', who: [T], beats: [{ at: 2, key: 'K' }], onEnd: (C0, r) => { gone = r; } });
      pl.emit(EV.MATCH + 'roster', { who: V, change: 'leave' });
      const ok = wheel?.outcome === 'success' && vote?.vote && Object.values(vote.vote.counts || {}).reduce((a, b) => a + b, 0) === 2 && fail?.outcome === 'fail' && gone?.outcome === 'cancelled' && !!C;
      return { ok, wheel: wheel?.outcome, vote: vote?.vote, fail: fail?.outcome, gone: gone?.why };
    });
  },

  // ---------------------------------------------------------------- §3 special scoring
  async scoreTransaction() {
    return withSim({ seed: 406, mode: '2v2', play: true }, async (sim) => {
      const pl = sim.play, m = pl.match.current();
      sim.run(4, null, NO_STOP);
      const a = pl.match.current().teams?.[0]?.[0] || sim.world.athletes[0];
      const before = [...m.score];
      const ev = listen(sim, ['score:award', 'score:cancel']);
      const T = pl.score.open({ by: a, team: 1, pts: 3, source: 's4t.score' });
      const r1 = T.award(), r2 = T.award();
      const after = [...m.score];
      const T2 = pl.score.open({ by: a, team: 0, pts: 2, source: 's4t.cancel' });
      T2.cancel('test');
      const r3x = T2.award();
      const ok = !!r1?.ok && !r2?.ok && after[1] - before[1] === 3 && after[0] === before[0] && !r3x?.ok && ev.filter((e) => e.type === 'score:award').length === 1;
      return { ok, before, after, r1: r1?.ok, r2: r2?.reason, r3: r3x?.reason, state: m.state };
    });
  },

  // ---------------------------------------------------------------- §4 swap, history, rewind
  async swapRewind() {
    return withSim(PRACTICE(407, true), async (sim) => {
      const pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX + 10, y: CY + 5, team: 1 }]);
      place(sim, V, CX - 10, CY - 5); place(sim, T, CX + 10, CY + 5, Math.PI);
      sim.run(0.1, null, NO_STOP);
      const A = { x: V.pos.x, y: V.pos.y }, B = { x: T.pos.x, y: T.pos.y };
      const s = pl.space.swap(V, T, { by: V, source: 's4t.swap', ball: 'spot' });
      const swapped = Math.hypot(V.pos.x - B.x, V.pos.y - B.y) < 0.5 && Math.hypot(T.pos.x - A.x, T.pos.y - A.y) < 0.5;
      const ballMoved = !!T.ball && !V.ball;
      // history: walk, then rewind 1 s
      sim.run(0.2, null, NO_STOP);
      const p0 = { x: T.pos.x, y: T.pos.y };
      for (let i = 0; i < 60; i++) { T.vel.x = 10; sim.run(1 / 60, null, NO_STOP); }
      const rw = pl.space.rewind(T, 1, { by: T, source: 's4t.rewind' });
      const back = Math.hypot(T.pos.x - p0.x, T.pos.y - p0.y) < 1.2;
      const far = pl.space.rewind(T, SPACE.span + 1);
      pl.space.newEpoch('test');
      const other = pl.space.rewind(T, 0.5);
      const same = pl.space.swap(V, V);
      const ok = s.ok && swapped && ballMoved && rw.ok && back && far.reason === 'too far' && other.reason === 'no history' && same.reason === 'same';
      return { ok, swapped, ballMoved, back, far: far.reason, other: other.reason, hist: pl.space.history(V).length };
    });
  },

  // ---------------------------------------------------------------- §5 forms (body proportions, props, cleanup)
  async formsBody() {
    return withSim(PRACTICE(408), async (sim) => {
      const pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }]);
      const H0 = V.d.H, reach0 = V.d.standReach, attrs0 = JSON.stringify(V.ath.profile.attrs);
      const ev = listen(sim, ['form:start', 'form:end']);
      const F = pl.forms.set(V, { id: 's4t.tall', source: 's4t', body: { heightIn: (V.ath.profile.attrs.heightIn || 78) + 18, wingspanIn: (V.ath.profile.attrs.wingspanIn || 80) + 24 }, dur: 1,
        look: { tint: '#40c0ff', outline: '#ffffff' }, props: [{ kind: 'box', at: 'handR', col: '#ffcc00' }, { kind: 'tails', at: 'back', n: 3 }] });
      sim.run(0.2, null, NO_STOP);
      const H1 = V.d.H, reach1 = V.d.standReach, view = pl.forms.of(V)[0];
      const P = pl.forms.set(T, { id: 's4t.prop', by: V, source: 's4t', props: [{ kind: 'disc', at: 'head' }], dur: 5 });
      sim.run(1, null, NO_STOP);
      const restored = JSON.stringify(V.ath.profile.attrs) === attrs0 && Math.abs(V.d.H - H0) < 1e-9 && Math.abs(V.d.standReach - reach0) < 1e-9;
      pl.emit(EV.MATCH + 'roster', { who: V, change: 'leave' });       // the placer leaves: his form on T goes
      const tGone = !pl.forms.has(T, 's4t.prop');
      const ok = !!F && !!P && H1 > H0 + 0.5 && reach1 > reach0 + 0.5 && view?.props?.length === 2 && restored && tGone && ev.filter((e) => e.type === 'form:end').length === 2;
      return { ok, H0: r3(H0), H1: r3(H1), reach0: r3(reach0), reach1: r3(reach1), restored, tGone };
    });
  },

  // ---------------------------------------------------------------- §6 actors
  async actors() {
    return withSim(PRACTICE(409), async (sim) => {
      const pl = sim.play, V = sim.you;
      sim.run(0.1, null, NO_STOP);
      const A = pl.actors.spawn({ owner: V, source: 's4t.clone', offset: { dx: 3, dy: 0 }, dur: 0.5, look: { alpha: 0.5, tint: '#ff80ff' } });
      for (let i = 0; i < 20; i++) { V.vel.x = 8; sim.run(1 / 60, null, NO_STOP); }
      const follows = Math.abs(A.pos.x - (V.pos.x + 3)) < 0.5;
      const many = []; for (let i = 0; i < ACTORS.max + 3; i++) many.push(pl.actors.spawn({ owner: V, source: 's4t.many', dur: 5 }));
      const bounded = pl.actors.list().length <= ACTORS.max;
      sim.run(0.6, null, NO_STOP);
      const ended = A.state !== 'live';
      const notAthletes = !sim.world.athletes.some((a) => pl.actors.list().includes(a));
      pl.reset();
      const ok = !!A && follows && bounded && ended && notAthletes && pl.actors.list().length === 0;
      return { ok, follows, bounded, ended, notAthletes };
    });
  },

  // ---------------------------------------------------------------- §7 tethers
  async tethers() {
    return withSim(PRACTICE(410), async (sim) => {
      const pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX + 12, y: CY, team: 1 }]);
      place(sim, V, CX - 6, CY); place(sim, T, CX + 12, CY);
      const ev = listen(sim, ['tether:attach', 'tether:break', 'tether:end']);
      const Tt = pl.tether.open({ from: V, to: T, kind: 'web', maxLen: 30, extend: 120, pull: { speed: 14, who: 'to', stopAt: 3 }, by: V, source: 's4t.web', dur: 3 });
      const d0 = Math.hypot(T.pos.x - V.pos.x, T.pos.y - V.pos.y);
      sim.run(1.2, null, NO_STOP);
      const d1 = Math.hypot(T.pos.x - V.pos.x, T.pos.y - V.pos.y);
      // a tether that breaks: the far end runs away past breakAt
      const T2 = pl.tether.open({ from: V, to: { x: V.pos.x + 5, y: V.pos.y, z: 3 }, kind: 'elastic', extend: 0, breakAt: 4, by: V, source: 's4t.snap' });
      sim.run(0.05, null, NO_STOP);
      const tooFar = pl.tether.open({ from: V, to: T, maxLen: 1, extend: 0, by: V, source: 's4t.short' });
      pl.reset();
      const ok = !!Tt && ev.some((e) => e.type === 'tether:attach') && d1 < d0 - 3 && !!T2 && ev.some((e) => e.type === 'tether:break') && pl.tether.list().length === 0;
      return { ok, d0: r3(d0), d1: r3(d1), events: ev.map((e) => e.type), short: tooFar?.state ?? null };
    });
  },

  // ---------------------------------------------------------------- §8 committed-action feed
  async feed() {
    return withSim(PRACTICE(411), async (sim) => {
      const L = sim.layer, pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }]);
      L.equip(T, 's4tA');
      let reached = null;
      const W = pl.feed.watch(T, { kinds: ['ability', 'move'], by: V, source: 's4t.kira', until: { ability: 2 }, onReach: (w, k) => { reached = k; } });
      L.activate(T, 'a1'); sim.run(0.6, null, NO_STOP);
      L.activate(T, 'a2'); sim.run(0.2, null, NO_STOP);
      for (let i = 0; i < 30; i++) { T.vel.x = 10; sim.run(1 / 60, null, NO_STOP); }
      const counts = { ...W.counts };
      pl.emit(EV.MATCH + 'roster', { who: V, change: 'leave' });
      const ok = counts.ability === 2 && reached === 'ability' && pl.feed.list().length === 0;
      return { ok, counts, reached };
    });
  },

  // ---------------------------------------------------------------- §9 the protection / counter matrix
  async guardMatrix() {
    return withSim(PRACTICE(412, true), async (sim) => {
      const pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }]);
      pl.protect.open(V, PROT.STEAL, { dur: 1, kind: PROT_KIND.DRIBBLE });
      const steal = pl.guard.check(V, PROT.STEAL, { attacker: T });
      pl.protect.open(V, PROT.CINE, { dur: 1 });
      const disp = pl.guard.check(V, GUARD_CATS.DISPLACE, { attacker: T });
      const swap = pl.space.swap(T, V, { by: T, attack: GUARD_CATS.DISPLACE });
      const slow = pl.time.apply(V, { scale: 0.5, by: T, attack: GUARD_CATS.TIME });
      const offA = registerAttack('s4t.pierce', { family: 'displace', against: [GUARD_CATS.DISPLACE, PROT.CINE] });
      const offR = registerGuardRule('s4t.pierce', PROT.CINE, 'pass');
      const pierce = pl.guard.check(V, 's4t.pierce', { attacker: T });
      offA(); offR();
      const unknown = pl.guard.check(V, 's4t.none');
      const ok = steal.out === 'punish' && disp.out === 'refused' && swap.reason === 'protected' && slow === null && pierce.out === 'open' && unknown.out === 'open';
      return { ok, steal: steal.out, disp: disp.out, swap: swap.reason, slow, pierce: pierce.out };
    });
  },

  // ---------------------------------------------------------------- §10 forced actions (reservation steering)
  async forcedSteer() {
    return withSim(PRACTICE(413), async (sim) => {
      const L = sim.layer, pl = sim.play, { you: V, T } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }]);
      place(sim, T, CX + 6, CY);
      const r = pl.reserve.take({ by: V, who: [V, T], kind: 's4t.force', dur: 60 });
      const R = r.R;
      const x0 = T.pos.x;
      R.steer(T, { dir: { x: 1, y: 0 }, moves: [], arrows: [], sprint: true, walk: false, hold: false, protect: false });
      sim.run(0.6, null, NO_STOP);
      const moved = T.pos.x - x0;
      const capped = r3(R.t1 - R.t0);
      R.steer(T, null);
      const x1 = T.pos.x; sim.run(0.5, null, NO_STOP);
      const settled = Math.abs(T.vel.x) < 2;
      R.end('done');
      const ok = r.ok && moved > 1 && capped <= FORCE.maxDur + 1e-9 && settled && !pl.reserve.of(T) && R.controllers?.get?.(T) != null;
      return { ok, moved: r3(moved), capped, settled, after: r3(T.pos.x - x1), ctl: R.controllers?.get?.(T) };
    });
  },

  // ---------------------------------------------------------------- §11 runtime movesets
  async moveset() {
    return withSim(PRACTICE(414, true), async (sim) => {
      const L = sim.layer, V = sim.you;
      L.equip(V, 's4tA'); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['moveset:start', 'moveset:end']);
      const none = L.moveset.set(V, 'nope');
      const r = L.moveset.set(V, 'flash', { source: 's4t.creator', dur: 1 });
      const flashA1 = getStyle('flash').slots.a1;
      const slot = L.state(V).moveset?.slots?.a1;
      const style = L.styleOf(V)?.id;
      sim.run(1.2, null, NO_STOP);
      const ended = L.moveset.of(V) === null;
      const ok = none.reason === 'not loaded' && r.ok && slot === flashA1 && style === 's4tA' && ended && ev.length === 2;
      return { ok, none: none.reason, slot, flashA1, style, ended };
    });
  },

  // ---------------------------------------------------------------- §12 observer-only effects
  async observerEffects() {
    return withSim(PRACTICE(415), async (sim) => {
      const L = sim.layer, V0 = L.visibility, { you: V, T, M } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }, { name: 'M', x: CX - 6, y: CY, team: 0 }]);
      const e = V0.effect({ observers: 'opponents', by: V, kind: 'invert', dur: 0.5, source: 's4t.inv' });
      const opp = V0.effectsFor(T).length, mate = V0.effectsFor(M).length, self = V0.effectsFor(V).length, spect = V0.effectsFor(null).length;
      const bad = V0.effect({ kind: 'nope' });
      sim.run(0.7, null, NO_STOP);
      const expired = V0.effectsFor(T).length === 0;
      V0.effect({ observers: [M], by: T, kind: 'desat', dur: 5 });
      L.cleanupSource?.(T, 'leave');
      sim.play.emit(EV.MATCH + 'roster', { who: T, change: 'leave' });
      const cleared = V0.effectsFor(M).length === 0;
      const ok = !!e && opp === 1 && mate === 0 && self === 0 && spect === 0 && bad === null && expired && cleared;
      return { ok, opp, mate, self, spect, expired, cleared };
    });
  },

  // ---------------------------------------------------------------- §13 the registry and the hooks
  async registry() {
    const vol4 = ALL_STYLE_IDS.slice(12);
    await loadStyles((e) => { throw e; });
    const miss = missingStyles();
    const live = STYLE_IDS.slice(), absent = vol4.filter((id) => !getStyle(id));
    const pruned = absent.every((id) => !live.includes(id) && miss[id] === 'missing');
    const hold = { own: awakenHoldOf('s4tA.cine', getStyle('s4tA')), table: awakenHoldOf('flash.iAmSpeed', getStyle('s4tA')) === AWAKEN_HOLD['flash.iAmSpeed'], none: awakenHoldOf('x.y', null) === DEFAULT_AWAKEN_HOLD };
    const { registerLiveScript, SCRIPTS, CINE_STYLE } = await import('../live/scripts/index.js');
    const off = registerLiveScript({ id: 's4tA', name: 's4tA.cine', dur: 1, pal: {} }, ['s4tA.awaken']);
    const live1 = SCRIPTS.s4tA && CINE_STYLE['s4tA.cine'] === 's4tA' && CINE_STYLE['s4tA.awaken'] === 's4tA';
    off();
    const live2 = !SCRIPTS.s4tA && !CINE_STYLE['s4tA.cine'];
    const regex = ['Module not found in bundle: ./x/index.js', 'Failed to fetch dynamically imported module', "Cannot find module 'x'"].every((m) => NOT_THERE.test(m));
    const ok = ALL_STYLE_IDS.length === 57 && new Set(ALL_STYLE_IDS).size === 57 && VOL123_IDS.length === 12 && vol4.length === 45 && pruned
      && hold.own === 2.25 && hold.table && hold.none && live1 && live2 && regex && ALL_STYLE_IDS.every((id) => /^[a-z]+$/.test(id));
    return { ok, all: ALL_STYLE_IDS.length, live: live.length, absent: absent.length, hold, live1, live2, regex };
  },

  // ---------------------------------------------------------------- everything at once, twice: the same game
  async deterministic() {
    const run = () => withSim({ seed: 416, mode: '2v2', play: true }, async (sim) => {
      const pl = sim.play, L = sim.layer, A = sim.world.athletes;
      sim.run(2, null, NO_STOP);
      pl.time.apply(A[1], { scale: 0.4, source: 'd.slow', dur: 2 });
      pl.challenge.open({ kind: 'qte', by: A[0], source: 'd.qte', who: [A[2], A[3]], beats: [{ at: 0.4, key: 'K' }, { at: 0.8, key: 'J' }] });
      pl.forms.set(A[2], { id: 'd.form', source: 'd', body: { heightIn: 90 }, dur: 2 });
      pl.tether.open({ from: A[0], to: A[3], kind: 'tendril', pull: { speed: 8 }, by: A[0], source: 'd.t', dur: 2 });
      pl.actors.spawn({ owner: A[1], source: 'd.a', offset: { dx: -2, dy: 1 }, dur: 2 });
      L.visibility.effect({ observers: 'opponents', by: A[0], kind: 'dark', dur: 2 });
      sim.run(3, null, NO_STOP);
      pl.space.swap(A[0], A[2], { by: A[0], source: 'd.swap' });
      sim.run(2, null, NO_STOP);
      return A.map((p) => `${p.pos.x.toFixed(5)},${p.pos.y.toFixed(5)},${p.ball ? 1 : 0}`).join('|') + `|${sim.play.match.current()?.score?.join('-')}`;
    });
    const a = await run(), b = await run();
    return { ok: a === b, same: a === b, a: a.slice(0, 80) };
  },

  // with nothing started, the vol IV modules hold nothing
  async defaultOff() {
    return withSim(PRACTICE(417, true), async (sim) => {
      const pl = sim.play, L = sim.layer;
      sim.run(1, null, NO_STOP);
      const state = { time: pl.time.all().length, ch: pl.challenge.list().length, forms: pl.forms.all().length, actors: pl.actors.list().length, tether: pl.tether.list().length,
        feed: pl.feed.list().length, mv: L.moveset.of(sim.you), fx: L.visibility.effectsFor(sim.you).length, wrapped: Object.prototype.hasOwnProperty.call(sim.you, 'update') };
      const ok = Object.values(state).every((v) => v === 0 || v === null || v === false);
      return { ok, state };
    });
  },
};
