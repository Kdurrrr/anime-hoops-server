// Live rosters (play/roster.js; directive 09 sections 6-11, 30; docs/anime/play-roster.md):
//   node tools/anime-test.mjs play-roster
// What it must show: a human takes an AI athlete as he is (same body, ball, cooldowns, meters; the AI stops at once),
// a change during a committed action waits for the first safe tick, a human leaving hands the athlete back with the
// ball (a released shot flies on), leaving and coming back refreshes nothing, a live join and a 2v2 -> 3v3 expansion
// reset nothing and the next restart uses the new size, positions are one per seat with refusals, exactly one input
// authority per athlete at every tick under a random fuzz, two sims given the same roster script stay identical, and a
// match with no roster operation runs exactly as it does without the roster.
import { makeSim } from './harness.js';
import { ACT, EV, REASON } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P } from '../parity/index.js';
import { createPlayAI, PlayBrain } from '../ai/play/brain.js';
import { createStylesAI, loadHints } from '../ai/index.js';
import { loadStyles, VOL123_IDS } from '../styles/index.js';
import { HumanSeat } from '../play/roster.js';
// (anime-34: STYLE_IDS now lists vol IV's ids too; this suite stays on the twelve of volumes I-III)
const STYLE_IDS = VOL123_IDS;

const NS = { stopAtOver: false };
const hyp = Math.hypot;
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);

let stylesLoaded = null;
// a room's match: everyone spawned by the match (no adopted 'you'), the B:Z AI on every seat through the roster's AI
// adapter, the Styles AI asking the roster who is human, the Styles dealt to all
async function room(mode, { seed = 1, styles = true } = {}) {
  if (styles && !stylesLoaded) stylesLoaded = loadStyles((e) => { throw e; }).then(() => loadHints());
  if (styles) await stylesLoaded;
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
  sim.you.ball = null; sim.world.remove(sim.you);
  for (const b of [...sim.balls]) sim.balls.splice(sim.balls.indexOf(b), 1);
  const stylesAI = styles ? createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: (p) => sim.play.roster.isHuman(p), seed, difficulty: 'normal', hooks: sim.hooks, autoLoad: false }) : null;
  const ai = createPlayAI(sim.play, { difficulty: 'normal', styles: stylesAI, seed });
  const size = { '1v1': 1, '2v2': 2, '3v3': 3, '5v5': 5 }[mode] || 1, n = STYLE_IDS.length, deal = (k) => STYLE_IDS[(seed * 3 + k) % n];
  const st = styles ? { home: Array.from({ length: size }, (_, k) => deal(k)), away: Array.from({ length: size }, (_, k) => deal(k + size)) } : undefined;
  const m = sim.play.match.start({ mode, sim, you: null, seed: 500 + seed, styles: st, brainFor: (a, info) => ai.brainFor(a, info) });
  sim.match = m;
  sim.play.roster.useAI({ attach: (p, info) => ai.attach(p, info), detach: (p) => { if (ai.brains.get(p) === p.ctrl) ai.brains.delete(p); } });
  const dispose0 = sim.dispose;
  sim.dispose = () => { m?.stop(); ai.dispose(); stylesAI?.dispose(); dispose0(); };
  Object.assign(sim, { ai, stylesAI, m, R: sim.play.roster, deal });
  return sim;
}
async function withRoom(mode, o, fn) { const sim = await room(mode, o); try { return await fn(sim, sim.m, sim.R); } finally { sim.dispose(); } }

// scripted human sources: a pure function of how many times it was read (once a frame)
function scripted(fn) { let n = 0; const src = () => fn(n++); src.reads = () => n; return src; }
const NONE = () => ({ down: new Set(), pressed: [], released: [], mouse: null });
const idle = () => scripted(NONE);
// a busy human: walks a square, holds K for a shot (or a steal without the ball), passes, taps a fake, jumps
function busyHuman(k = 0) {
  const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
  return scripted((n) => {
    const ph = (n + k * 37) % 240, down = new Set([keys[Math.floor((n + k * 11) / 50) % 4]]), pressed = [], released = [];
    if (ph === 0) pressed.push('KeyK');
    if (ph < 40) down.add('KeyK');
    if (ph === 40) released.push('KeyK');
    if (ph === 120) pressed.push('KeyE');
    if (ph === 180) { pressed.push('KeyK'); released.push('KeyK'); }
    if (ph === 200) pressed.push('Space');
    if (ph === 220 && k % 2) pressed.push('ArrowLeft');
    return { down, pressed, released, mouse: null };
  });
}
// a deterministic number stream for the test's own choices (never Math.random)
function lcg(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

// the state a replica must agree on (exact float bits, FNV-1a)
const f64 = new Float64Array(1), u8 = new Uint8Array(f64.buffer);
function stateHash(sim) {
  let h = 0x811c9dc5 >>> 0;
  const b = (x) => { h ^= x; h = Math.imul(h, 0x01000193) >>> 0; };
  const n = (v) => { if (v == null || typeof v === 'boolean') { b(v == null ? 0xfe : v ? 1 : 0); return; } f64[0] = +v; for (let i = 0; i < 8; i++) b(u8[i]); };
  const s = (v) => { const t = String(v ?? '~'); for (let i = 0; i < t.length; i++) b(t.charCodeAt(i) & 255); b(0); };
  const w = sim.world, m = sim.match;
  n(w.time); n(w.athletes.length);
  for (const p of w.athletes) {
    s(p.name); n(p.pos.x); n(p.pos.y); n(p.vel.x); n(p.vel.y); n(p.z); n(p.facing); n(!!p.ball); n(!!p.down);
    const st = sim.layer.state(p);
    if (st) { for (const k of ['a1', 'a2', 'a3']) { const q = st.slots[k]; if (q) { n(q.cd); n(q.charges); } } if (st.awaken) n(st.awaken.value); if (st.zone) n(st.zone.value); }
    for (const [k, v] of Object.entries(p.play?.cds || {})) { s(k); n(v); }
  }
  for (const x of w.balls) { n(x.x); n(x.y); n(x.z); n(x.vx); n(x.vy); }
  if (m) { s(m.state); n(m.score[0]); n(m.score[1]); n(m.clock); n(m.possTeam); }
  for (const q of sim.play.roster.seats()) { n(q.slot); s(q.kind); s(q.pos); s(q.name); }
  return h >>> 0;
}
// what a takeover must not change: the body, the ball, cooldowns, meters, statuses, charges
function snap(sim, p) {
  const st = sim.layer.state(p);
  return JSON.stringify({
    pos: [p.pos.x, p.pos.y, p.z], vel: [p.vel.x, p.vel.y, p.vz], facing: p.facing, ball: !!p.ball, team: p.animeTeam, pt: p.playTeam,
    cds: p.play?.cds, runs: (p.play?.runs || []).map((r) => [r.id, r.i, r.phaseT]), charges: sim.play.dribble.charges(p),
    slots: st ? Object.fromEntries(['a1', 'a2', 'a3'].map((k) => [k, st.slots[k] ? { cd: st.slots[k].cd, ch: st.slots[k].charges, uses: st.slots[k].uses } : null])) : null,
    awaken: st?.awaken?.value ?? null, zone: st?.zone?.value ?? null, statuses: (st?.statuses || []).map((x) => [x.id, x.left]), style: sim.layer.styleOf(p)?.id ?? null,
  });
}
const errs = (sim) => [...sim.play.errors.map((e) => `play ${e.where}: ${e.error?.message || e.error}`), ...sim.layer.errors.map((e) => `layer ${e.where}: ${e.error?.message || e.error}`)].slice(0, 6);
const live = (sim) => sim.until(() => sim.m.state === 'live', 10);
// run until an athlete of `team` (any if null) holds the ball in live play, nothing committed, not inbounding
function holderReady(sim, team = null, max = 60) {
  const ok = sim.until(() => { const h = sim.play.holder(); return !!h && sim.m.state === 'live' && (team == null || sim.m.teamOf(h) === team) && !sim.R.busy(h) && !sim.play.inbound.is(h) && !sim.play.actions.runs(h).length; }, max);
  return ok ? sim.play.holder() : null;
}

export const tests = {
  // a human takes the AI athlete with the ball: same entity and body to the bit, ball kept, cooldowns / meters /
  // charges untouched, and the AI never presses for him again (brain reads 0, presses 0, ability activations 0)
  async takeoverKeepsEverything() {
    return withRoom('3v3', { seed: 2 }, async (sim, m, R) => {
      live(sim);
      const p = holderReady(sim, null, 40);
      if (!p) return { ok: false, why: 'no holder' };
      const seat = R.seatOf(p), brain = p.ctrl, ball = p.ball, before = snap(sim, p);
      let reads = 0; const read0 = brain.read; brain.read = function (...a) { reads++; return read0.apply(this, a); };
      let presses = 0, acts = 0, inbound = 0;
      const press0 = sim.play.input.press, act0 = sim.layer.activate;
      sim.play.input.press = function (q, ...a) { if (q === p) { if (sim.play.inbound.current()?.forced) inbound++; else presses++; } return press0.call(this, q, ...a); };
      sim.layer.activate = function (q, ...a) { if (q === p) acts++; return act0.call(this, q, ...a); };
      const src = idle();
      const r = R.setController(seat.slot, 'human', { source: src, session: 's1' });
      const after = snap(sim, p);
      const same = before === after && p.ball === ball && R.seatOf(p).kind === 'human' && p.ctrl instanceof HumanSeat && sim.play.input.isHuman(p);
      const t0 = sim.world.time;
      sim.frame(1 / 60);
      const keptBall = p.ball === ball || !!p.ball;
      sim.run(3, null, NS);
      sim.play.input.press = press0; sim.layer.activate = act0;
      const frames = Math.round((sim.world.time - t0) * 60);
      const evs = R.log.filter((e) => e.slot === seat.slot).map((e) => e.type);
      const ok = r.ok && r.when === 'now' && same && keptBall && reads === 0 && presses === 0 && acts === 0 && src.reads() === frames && R.check().length === 0 && evs.includes('takeover') && !errs(sim).length;
      return { ok, when: r.when, same, keptBall, brainReads: reads, aiPresses: presses, aiActivations: acts, inboundPresses: inbound, sourceReads: src.reads(), frames, evs, errors: errs(sim) };
    });
  },

  // a takeover asked for while the AI is shooting (prep / rise) waits: the AI keeps authority until the shot's run is
  // over, then the human gets the athlete; the event 'deferred' is emitted. Measured over two seeds. The shot ends as
  // the AI meant it: usually released, but the AI's decide can turn it into a pump fake (a fake's root is not a
  // committed state, play-roster.md), so a shot run that ended without a release passes too, as long as the change
  // landed only after that end (with 12 Styles dealt, seed 3 / 6 gets such a shooter)
  async takeoverDeferredInAction() {
    const out = [];
    for (const seed of [3, 6]) {
      out.push(await withRoom('3v3', { seed }, async (sim, m, R) => {
        live(sim);
        let shooter = null, startT = null;
        const off = sim.layer.bus.on(EV.ACT_START, (e) => { if (!shooter && e.act === ACT.SHOOT && e.who) { shooter = e.who; startT = sim.world.time; } });
        sim.until(() => !!shooter, 120);
        off();
        if (!shooter) return { seed, ok: false, why: 'no shot' };
        const released = []; const offR = sim.layer.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === shooter) released.push(sim.world.time); });
        let shotEnd = null; const offS = sim.layer.bus.on(EV.ACT_END, (e) => { if (e.who === shooter && e.act === ACT.SHOOT && shotEnd == null) shotEnd = sim.world.time; });
        const offF = sim.layer.bus.on(EV.ACT_FAIL, (e) => { if (e.who === shooter && e.act === ACT.SHOOT && shotEnd == null) shotEnd = sim.world.time; });
        const got = []; const offE = sim.layer.bus.on(EV.MATCH + 'roster', (e) => got.push(e));
        const seat = R.seatOf(shooter), brain = shooter.ctrl;
        const r = R.setController(seat.slot, 'human', { source: idle(), session: 'h' });
        const pend = R.seat(seat.slot);
        const heldByAI = shooter.ctrl === brain && !sim.play.input.isHuman(shooter) && pend.controller === 'cinematic' && pend.pending?.kind === 'human';
        const tReq = sim.world.time, k0 = R.tick;
        const applied = sim.until(() => R.seat(seat.slot)?.kind === 'human', 10);
        const waitTicks = R.tick - k0, waitS = sim.world.time - tReq;
        const tApplied = sim.world.time;
        offR(); offE(); offS(); offF();
        const shotOver = (released.length >= 1 && released[0] <= tApplied + 1e-9) || (shotEnd != null && shotEnd <= tApplied + 1e-9);
        const ok = r.ok && r.when === 'deferred' && r.reason === 'shot' && heldByAI && applied && shotOver
          && got.some((e) => e.change === 'deferred') && got.some((e) => e.change === 'takeover') && R.check().length === 0 && !errs(sim).length;
        return { seed, ok, when: r.when, reason: r.reason, heldByAI, applied, waitTicks, waitS: r3(waitS), released: released.length, shotEnded: shotEnd != null ? r3(shotEnd - tReq) : null, appliedAfter: r3(tApplied - tReq), since: r3(tReq - startT), maxDeferTicks: R.stats.maxDeferTicks };
      }));
    }
    return { ok: out.every((x) => x.ok), runs: out, longestS: Math.max(...out.map((x) => x.waitS || 0)) };
  },

  // a human with the ball leaves: the AI gets the same athlete with the ball and plays on; the possession is the same
  async leaveToAIKeepsPossession() {
    return withRoom('3v3', { seed: 4 }, async (sim, m, R) => {
      live(sim);
      const p = holderReady(sim, null, 40);
      if (!p) return { ok: false, why: 'no holder' };
      const seat = R.seatOf(p);
      R.setController(seat.slot, 'human', { source: idle(), session: 'a' });
      sim.run(0.5, null, NS);
      const h = holderReady(sim, null, 0.1) || p;
      const hadBall = !!p.ball, poss = m.possTeam, ball = p.ball, before = snap(sim, p);
      const r = R.setController(seat.slot, 'ai', { session: 'a' });
      const same = snap(sim, p) === before && p.ball === ball && m.possTeam === poss;
      const brain = p.ctrl;
      let reads = 0; const read0 = brain.read; brain.read = function (...a) { reads++; return read0.apply(this, a); };
      const p0 = { ...p.pos };
      sim.run(2, null, NS);
      const moved = hyp(p.pos.x - p0.x, p.pos.y - p0.y);
      const ok = r.ok && r.when === 'now' && hadBall && same && brain?.playBrain === true && !sim.play.input.isHuman(p) && reads >= 100 && R.seatOf(p).kind === 'ai' && R.check().length === 0 && !errs(sim).length;
      return { ok, h: h === p, hadBall, when: r.when, same, brainReads: reads, moved: r3(moved), errors: errs(sim) };
    });
  },

  // the human holds K and lets the shot go, and leaves while the ball is in the air: the change is at once (the shot is
  // past its release) and the shot flies on to be judged; leaving during the prep instead waits for the release
  async releasedShotContinues() {
    const runs = [];
    for (const [seed, early] of [[5, false], [7, true], [9, true]]) {
      runs.push(await withRoom('3v3', { seed }, async (sim, m, R) => {
        live(sim);
        const p = holderReady(sim, null, 40);
        if (!p) return { seed, ok: false, why: 'no holder' };
        const seat = R.seatOf(p);
        // K down for 0.7 s (a held shot), nothing else
        const src = scripted((n) => ({ down: new Set(n < 42 ? ['KeyK'] : []), pressed: n === 0 ? ['KeyK'] : [], released: n === 42 ? ['KeyK'] : [], mouse: null }));
        R.setController(seat.slot, 'human', { source: src, session: 'x' });
        let rel = null, judged = null, ballRef = null, ended = null, appliedT = null;
        const offR = sim.layer.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p && !rel) { rel = sim.world.time; ballRef = e.ball || null; } });
        const offE = sim.layer.bus.on(EV.ACT_END, (e) => { if (e.who === p && e.act === ACT.SHOOT && !ended) ended = { t: sim.world.time, why: e.why }; });
        const offA = sim.layer.bus.on(EV.MATCH + 'roster', (e) => { if (e.who === p && e.change === 'release' && appliedT == null) appliedT = sim.world.time; });
        sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'judged' && rel && judged == null && (e.by === p || e.rec?.by === p)) judged = { t: sim.world.time, made: !!e.made }; });
        let r = null;
        if (early) {
          sim.until(() => sim.play.actions.is(p, ACT.SHOOT), 2);
          sim.run(0.2, null, NS);
          r = R.setController(seat.slot, 'ai', { session: 'x' });
        } else {
          sim.until(() => rel != null, 3);
          r = R.setController(seat.slot, 'ai', { session: 'x' });
        }
        const pendingAtCall = !!R.seat(seat.slot)?.pending;
        sim.until(() => judged != null || (ended && !rel && R.seatOf(p)?.kind === 'ai'), 6);
        offR(); offE(); offA();
        const back = R.seatOf(p)?.kind === 'ai';
        // released: it flies on and is judged; not released (blocked, stolen): the play ended it, never the change, and
        // the change landed only after the shot was over or past its release
        const flew = rel != null ? judged != null : ended != null && ended.why !== 'controller';
        const order = !early || (appliedT != null && (rel != null ? appliedT >= rel - 1e-9 : appliedT >= ended.t - 1e-9));
        const ok = flew && order && back && r.ok && (early ? r.when === 'deferred' && pendingAtCall : r.when === 'now') && R.check().length === 0 && !errs(sim).length;
        return { seed, early, ok, when: r?.when, reason: r?.reason, released: r3(rel), judged, shotEnd: ended && { t: r3(ended.t), why: ended.why }, appliedT: r3(appliedT), back };
      }));
    }
    return { ok: runs.every((x) => x.ok), runs };
  },

  // leave and come back (and again, and again): cooldowns, meters, charges are never refreshed. At each boundary the
  // state is identical; across a leave of 0.5 s an ability cooldown runs down by exactly the time that passed
  async rejoinNoRefresh() {
    return withRoom('3v3', { seed: 8 }, async (sim, m, R) => {
      live(sim);
      // (a change that has to wait for a safe tick is waited for: settle)
      const settle = (slot, kind, o) => { const r = R.setController(slot, kind, o); sim.until(() => R.seat(slot).kind === kind && !R.seat(slot).pending, 15); return r; };
      const cdOf = (p) => { const st = sim.layer.state(p); let best = null; for (const k of ['a1', 'a2', 'a3']) { const c = st?.slots[k]?.cd ?? 0; if (c > 1.5 && (!best || c > best.cd)) best = { k, cd: c }; } return best; };
      // AI play until an athlete has an ability cooling down (the AI used it)
      let p = null, slotK = null;
      sim.until(() => { for (const q of m.players) { const c = cdOf(q); if (c && !R.busy(q)) { p = q; slotK = c.k; return true; } } return false; }, 90);
      if (!p) return { ok: false, why: 'no cooldown seen' };
      const seat = R.seatOf(p);
      settle(seat.slot, 'human', { source: idle(), session: 'me' });
      const cd0 = sim.layer.state(p).slots[slotK].cd, t0 = sim.world.time;
      // at each boundary (no step between): leave, come back - twelve times, recovery among them
      let same = 0, tries = 0;
      for (let i = 0; i < 12; i++) {
        if (R.busy(p)) sim.until(() => !R.busy(p), 10);
        const a = snap(sim, p);
        const r1 = R.setController(seat.slot, i % 3 === 2 ? 'recovery' : 'ai', { session: 'me' });
        const b = snap(sim, p);
        const r2 = R.setController(seat.slot, 'human', { source: idle(), session: 'me' });
        const c = snap(sim, p);
        tries++; if (a === b && b === c && r1.when === 'now' && r2.when === 'now') same++;
      }
      // across time: 0.4 s of AI, then back - the cooldown ran down by the time that passed, no more, no less
      settle(seat.slot, 'ai', { session: 'me' });
      sim.run(0.4, null, NS);
      settle(seat.slot, 'human', { source: idle(), session: 'me' });
      const cd1 = sim.layer.state(p).slots[slotK].cd, dt = sim.world.time - t0;
      const ranDown = Math.abs(cd0 - dt - cd1) < 0.03 || (cd0 - dt <= 0 && cd1 >= 0);
      // recovery: the seat is kept for him (another human is refused), he comes back, and after the grace it is 'ai'
      settle(seat.slot, 'recovery', { session: 'me' });
      const other = R.setController(seat.slot, 'human', { source: idle(), session: 'someone' });
      const back = settle(seat.slot, 'human', { source: idle(), session: 'me' });
      settle(seat.slot, 'recovery', { session: 'me' });
      const k0 = R.seat(seat.slot).kind;
      sim.run(P('roster.recovery.grace') + 0.2, null, NS);
      const graceKind = R.seat(seat.slot).kind;
      const ok = same === tries && ranDown && cd0 > 0 && other.reason === REASON.RESERVED && back.ok && k0 === 'recovery' && graceKind === 'ai' && R.check().length === 0 && !errs(sim).length;
      return { ok, who: p.name, slot: slotK, identicalAtBoundaries: `${same}/${tries}`, cd0: r3(cd0), cd1: r3(cd1), elapsed: r3(dt), ranDown, otherRefused: other.reason, back: back.when, graceKind, errors: errs(sim) };
    });
  },

  // a live join into a 2v2: nobody else moves, the score, clock, holder and ball are what they were; the new athlete
  // stands in his own half clear of bodies and the ball; a join during a shot at the rim waits for the shot
  async liveJoinNoReset() {
    return withRoom('2v2', { seed: 9 }, async (sim, m, R) => {
      live(sim);
      sim.run(20, null, NS);
      sim.until(() => !R.joinBlock(), 20);
      const before = { score: [...m.score], clock: m.clock, holder: sim.play.holder(), others: sim.world.athletes.map((q) => [q.name, q.pos.x, q.pos.y, q.vel.x, q.vel.y]), balls: sim.world.balls.map((b) => [b.x, b.y, b.z]) };
      const s = R.add(0, { controller: 'ai', styleId: sim.deal(7) });
      const a = s.athlete;
      const unchanged = JSON.stringify([m.score, m.clock, sim.play.holder()?.name, sim.world.athletes.filter((q) => q !== a).map((q) => [q.name, q.pos.x, q.pos.y, q.vel.x, q.vel.y]), sim.world.balls.map((b) => [b.x, b.y, b.z])])
        === JSON.stringify([before.score, before.clock, before.holder?.name, before.others, before.balls]);
      const own = m.attack[1], ownHalf = (a.pos.x - own.x) * (m.attack[0].x - own.x) >= 0 && hyp(a.pos.x - own.x, a.pos.y - own.y) < hyp(m.attack[0].x - own.x, m.attack[0].y - own.y) / 2 + 1;
      const nearBody = Math.min(...sim.world.athletes.filter((q) => q !== a).map((q) => hyp(q.pos.x - a.pos.x, q.pos.y - a.pos.y)));
      const h = sim.play.holder(), nearBall = h ? hyp(h.pos.x - a.pos.x, h.pos.y - a.pos.y) : 99;
      const stealRefused = sim.play.actions.can(a, ACT.STEAL, {}).reason;
      // the deferred one: wait for a shot in the air, then add to the away team
      sim.until(() => m.shotInAir(), 90);
      const shot = m.shotInAir();
      const d = R.add(1, { controller: 'ai' });
      const pendingNow = d.when === 'deferred' && !d.athlete;
      const joined = sim.until(() => !!R.seat(d.slot)?.athlete, 15);
      const shotDone = !m.shotInAir();
      sim.run(10, null, NS);
      const ok = s.ok && s.when === 'now' && unchanged && ownHalf && nearBody >= P('roster.join.clearBody') - 1e-6 && nearBall >= P('roster.join.clearBall') - 1e-6 && stealRefused === REASON.JOINING
        && m.teams[0].length === 3 && (!shot || (pendingNow && d.reason === 'shot' && joined && shotDone)) && m.teams[1].length === 3 && m.rules.size === 3 && R.check().length === 0 && !errs(sim).length && sim.play.integrity.twoHolders === 0;
      return { ok, when: s.when, unchanged, ownHalf, nearBody: r3(nearBody), nearBall: r3(nearBall), stealRefused, shot, deferred: { when: d.when, reason: d.reason, joined, shotDone }, sizes: [m.teams[0].length, m.teams[1].length], mode: m.mode, errors: errs(sim) };
    });
  },

  // 2v2 -> 3v3 live: score, clock and holder unchanged; the mode is 3v3; at the next restart everyone stands on the
  // 3v3 formation and the inbound takes its turn over three; then minutes of AI-only play with no error, and both new
  // athletes touch the ball
  async expand2v2to3v3() {
    const runs = [];
    for (const seed of [4, 11]) {
      runs.push(await withRoom('2v2', { seed }, async (sim, m, R) => {
        live(sim);
        sim.run(25, null, NS);
        const s0 = { score: [...m.score], clock: m.clock, holder: sim.play.holder()?.name ?? null };
        const r = R.resize(3, { styles: { home: [sim.deal(5)], away: [sim.deal(6)] } });
        const same = r.added.every((x) => x.when !== 'now') || JSON.stringify([m.score, m.clock, sim.play.holder()?.name ?? null]) === JSON.stringify([s0.score, s0.clock, s0.holder]);
        sim.until(() => m.teams[0].length === 3 && m.teams[1].length === 3, 20);
        const added = r.added.map((x) => R.seat(x.slot)?.athlete).filter(Boolean);
        // the next restart: positions at the moment it goes live
        let check = null;
        const off = sim.layer.bus.on(EV.MATCH + 'live', (e) => {
          if (check || e.why !== 'restart') return;
          const inb = e.inbound ? e.who : null, tab = P('match.spawn.full')[3];
          let worst = 0;
          for (const t of [0, 1]) m.teams[t].forEach((q, k) => { if (inb === q) return; const sp = sim.play.court.place(m.attack[1 - t], tab[k][0], tab[k][1]); worst = Math.max(worst, hyp(q.pos.x - sp.x, q.pos.y - sp.y)); });
          const team = e.team, T = m.teams[team], n = m.inbounds[team] - 1;
          check = { worst: r3(worst), inbounder: inb?.name ?? null, expected: T[T.length - 1 - (n % T.length)]?.name, team, turn: n };
        });
        sim.until(() => !!check, 120);
        off();
        // AI-only soak
        const touched = new Set();
        const offT = sim.layer.bus.on(EV.TRANSFER, (e) => { if (e.how !== 'restart' && added.includes(e.who)) touched.add(e.who.name); });
        sim.run(240, null, NS);
        offT();
        const ok = r.ok && r.added.length === 2 && same && m.rules.size === 3 && m.mode === '3v3' && !!check && check.worst < 0.6 && check.inbounder === check.expected
          && touched.size === 2 && !errs(sim).length && sim.play.integrity.twoHolders === 0 && R.check().length === 0;
        return { seed, ok, added: r.added.map((x) => [x.slot, x.when, x.reason]), same, mode: m.mode, restart: check, touched: [...touched], score: [...m.score], clock: r3(m.clock), errors: errs(sim) };
      }));
    }
    return { ok: runs.every((x) => x.ok), runs };
  },

  // 3v3 -> 2v2: the AI seats last in leave when they can (never with the ball), humans stay; then play on
  async shrinkVacates() {
    return withRoom('3v3', { seed: 12 }, async (sim, m, R) => {
      live(sim);
      const home2 = R.seats().find((s) => s.team === 0 && s.index === 2);
      R.setController(home2.slot, 'human', { source: busyHuman(1), session: 'stay' });
      sim.run(10, null, NS);
      const r = R.resize(2);
      const done = sim.until(() => m.teams[0].length === 2 && m.teams[1].length === 2, 30);
      const humanStays = !!R.seat(home2.slot) && R.seat(home2.slot).kind === 'human';
      const refused = R.resize(0).reason;
      sim.run(60, null, NS);
      const ok = r.ok && done && humanStays && m.rules.size === 2 && m.mode === '2v2' && refused === REASON.BAD_POS && R.check().length === 0 && !errs(sim).length && sim.play.integrity.twoHolders === 0;
      return { ok, removed: r.removed, done, humanStays, sizes: [m.teams[0].length, m.teams[1].length], mode: m.mode, left: R.log.filter((e) => e.type === 'leave').length, errors: errs(sim) };
    });
  },

  // positions: one seat per position per team, refusals with a reason, swaps inside a team only; a full team; the
  // spectator's view (positions, summary)
  async positionsAndSwap() {
    return withRoom('3v3', { seed: 1, styles: false }, async (sim, m, R) => {
      live(sim);
      const home = R.seats().filter((s) => s.team === 0), away = R.seats().filter((s) => s.team === 1);
      const start = home.map((s) => s.pos).join(' ');
      const c = R.setPos(home[1].slot, 'C'), taken = R.setPos(home[2].slot, 'PG'), bad = R.setPos(home[2].slot, 'XX');
      const sw = R.swap(home[0].slot, home[1].slot), cross = R.swap(home[0].slot, away[0].slot);
      const after = R.seats().filter((s) => s.team === 0).map((s) => s.pos).join(' ');
      const pt = home[0].athlete.playTeam.pos;
      const positions = R.positions(0).map((x) => `${x.pos}:${x.state}`).join(' ');
      const add4 = R.add(0, { controller: 'ai', pos: 'C' });        // C is taken
      const add4b = R.add(0, { controller: 'ai' });
      sim.until(() => m.teams[0].length === 4, 20);
      const add5 = R.add(0, { controller: 'ai' });
      sim.until(() => m.teams[0].length === 5, 20);
      const full = R.add(0, { controller: 'ai' });
      const slots = R.seats().map((s) => s.slot), unique = new Set(slots).size === slots.length;
      const sum = R.summary();
      const ok = start === 'PG SG PF' && c.ok && taken.reason === REASON.POS_TAKEN && bad.reason === REASON.BAD_POS && sw.ok && cross.reason === REASON.BAD_POS
        && after === 'C PG PF' && pt === 'C' && add4.reason === REASON.POS_TAKEN && add4b.ok && add5.ok && full.reason === REASON.TEAM_FULL && unique
        && new Set(R.seats().filter((s) => s.team === 0).map((s) => s.pos)).size === 5 && sum.ai[0] === 5 && sum.recommend === 1 && !errs(sim).length;
      return { ok, start, after, playTeamPos: pt, refusals: [taken.reason, bad.reason, cross.reason, add4.reason, full.reason], positions, slots, summary: sum, errors: errs(sim) };
    });
  },

  // the fuzz: random controller changes every 10-40 ticks for 3 minutes of a 3v3 (humans with busy scripted keys);
  // at every tick each athlete has exactly one authority (the roster's check, and no frame in which both a brain and
  // a human source were read for one athlete), the sim never throws, and the longest deferral is measured
  async oneAuthority() {
    const runs = [];
    for (const seed of [5, 13]) {
      runs.push(await withRoom('3v3', { seed }, async (sim, m, R) => {
        live(sim);
        const rnd = lcg(seed * 7919);
        const brainReads = new Map(), humanReads = new Map();
        const read0 = PlayBrain.prototype.read;
        PlayBrain.prototype.read = function (p, ...a) { brainReads.set(p, (brainReads.get(p) || 0) + 1); return read0.call(this, p, ...a); };
        const hread0 = HumanSeat.prototype.read;
        HumanSeat.prototype.read = function (p, ...a) { humanReads.set(p, (humanReads.get(p) || 0) + 1); return hread0.call(this, p, ...a); };
        let bad = 0, both = 0, ops = 0, deferred = 0, refused = 0, first = null, ticks = 0, next = 10;
        const kinds = ['human', 'ai', 'recovery', 'human'];
        try {
          sim.run(180, () => {
            ticks++;
            for (const p of sim.world.athletes) if ((brainReads.get(p) || 0) && (humanReads.get(p) || 0)) both++;
            brainReads.clear(); humanReads.clear();
            const probs = R.check();
            if (probs.length) { bad++; if (!first) first = probs[0]; }
            if (--next <= 0) {
              next = 10 + Math.floor(rnd() * 30);
              const seats = R.seats(), s = seats[Math.floor(rnd() * seats.length)], k = kinds[Math.floor(rnd() * kinds.length)];
              const r = R.setController(s.slot, k, { source: busyHuman(ops), session: `u${Math.floor(rnd() * 3)}` });
              ops++; if (r.when === 'deferred') deferred++; if (!r.ok) refused++;
            }
          }, NS);
        } finally { PlayBrain.prototype.read = read0; HumanSeat.prototype.read = hread0; }
        const ok = bad === 0 && both === 0 && !errs(sim).length && sim.play.integrity.twoHolders === 0 && ops > 300;
        return { seed, ok, ticks, ops, deferred, refused, checkFailures: bad, first, bothRead: both, maxDeferTicks: R.stats.maxDeferTicks, maxDeferS: r3(R.stats.maxDeferS), forced: R.stats.forced, score: [...m.score], errors: errs(sim) };
      }));
    }
    return { ok: runs.every((x) => x.ok), runs, longestDeferS: Math.max(...runs.map((x) => x.maxDeferS)) };
  },

  // how long "safe" takes: AI-only 3v3 with Styles, and every time an athlete is in a committed action a takeover is
  // asked for (then handed back at once when it lands): the wait, per reason, over two seeds of 3 minutes. The
  // numbers go in docs/anime/play-roster.md; the gate is only that every wait ended well before roster.deferMax
  async deferralSoak() {
    const per = {}, all = [];
    let errors = [];
    for (const seed of [2, 14]) {
      await withRoom('3v3', { seed }, async (sim, m, R) => {
        live(sim);
        let k = 0;
        sim.run(180, () => {
          if (++k % 6) return;
          for (const q of [...m.players]) {
            const s = R.seatOf(q);
            if (!s || s.pending) continue;
            if (s.kind === 'human') { R.setController(s.slot, 'ai', { session: 'soak' }); continue; }
            if (R.busy(q)) R.setController(s.slot, 'human', { source: idle(), session: 'soak' });
          }
        }, NS);
        const open = new Map();
        for (const e of R.log) {
          if (e.type === 'deferred' && !e.join && !e.vacate) open.set(e.slot, e);
          else if ((e.type === 'takeover' || e.type === 'release') && open.has(e.slot)) {
            const d = open.get(e.slot); open.delete(e.slot);
            const w = (e.tick - d.tick) / 60, r = d.why;
            const P_ = per[r] || (per[r] = { n: 0, max: 0, sum: 0 });
            P_.n++; P_.sum += w; P_.max = Math.max(P_.max, w); all.push(w);
          }
        }
        errors = errors.concat(errs(sim));
        if (R.stats.forced) errors.push(`forced ${R.stats.forced}`);
      });
    }
    all.sort((a, b) => a - b);
    const q = (f) => r3(all[Math.min(all.length - 1, Math.floor(f * all.length))] ?? 0);
    const reasons = Object.fromEntries(Object.entries(per).map(([k, v]) => [k, { n: v.n, mean: r3(v.sum / v.n), max: r3(v.max) }]));
    const ok = all.length > 50 && all[all.length - 1] < P('roster.deferMax') && !errors.length;
    return { ok, deferrals: all.length, p50: q(0.5), p95: q(0.95), max: q(1), reasons, errors: errors.slice(0, 4) };
  },

  // two sims, the same roster script at the same ticks (takeovers by scripted humans, a leave, recovery, a 2v2 ->
  // 3v3 resize, a join, positions, a vacate): their state traces are identical at every 30th tick
  async determinism() {
    const script = (sim) => {
      const R = sim.R, at = new Map();
      const seat = (team, index) => R.seats().find((s) => s.team === team && s.index === index)?.slot;
      at.set(120, () => R.setController(seat(0, 0), 'human', { source: busyHuman(1), session: 'a' }));
      at.set(400, () => R.setController(seat(1, 1), 'human', { source: busyHuman(2), session: 'b' }));
      at.set(900, () => R.resize(3, { styles: { home: ['flash'], away: ['lock'] } }));
      at.set(1300, () => R.setController(seat(0, 0), 'recovery', { session: 'a' }));
      at.set(1500, () => R.setController(seat(0, 0), 'human', { source: busyHuman(3), session: 'a' }));
      at.set(1700, () => R.setPos(seat(1, 2), 'C'));
      at.set(2000, () => R.setController(seat(1, 1), 'ai', { session: 'b' }));
      at.set(2300, () => R.remove(seat(0, 1), { vacate: true }));
      at.set(2600, () => R.add(0, { controller: 'human', source: busyHuman(4), session: 'c' }));
      return at;
    };
    const trace = async () => withRoom('2v2', { seed: 21 }, async (sim) => {
      live(sim);
      const at = script(sim), hs = [];
      let k = 0;
      sim.run(55, () => { k++; at.get(k)?.(); if (k % 30 === 0) hs.push(stateHash(sim)); }, NS);
      return { hs, log: sim.R.log.map((e) => `${e.tick}:${e.type}:${e.slot}`).join(' '), score: [...sim.m.score], seats: sim.R.seats().map((s) => `${s.slot}${s.kind[0]}${s.pos}`).join(' '), errors: errs(sim) };
    });
    const A = await trace(), B = await trace();
    const diff = A.hs.findIndex((h, i) => h !== B.hs[i]);
    const ok = A.hs.length > 100 && diff < 0 && A.log === B.log && A.seats === B.seats && !A.errors.length && A.log.includes('join') && A.log.includes('leave');
    return { ok, samples: A.hs.length, firstDiff: diff, last: [A.hs[A.hs.length - 1], B.hs[B.hs.length - 1]], seats: A.seats, score: A.score, events: A.log.split(' ').length, errors: A.errors };
  },

  // a match with no roster operation runs exactly as without the roster: the same seed with play.roster disposed
  // (its frame hook and its gate gone) gives the identical trace; reading seats() / summary() / busy() changes nothing
  async untouchedIsIdentical() {
    const trace = async (withRoster) => withRoom('2v2', { seed: 3 }, async (sim, m, R) => {
      if (!withRoster) R.dispose();
      const hs = [];
      let k = 0;
      sim.run(60, () => { k++; if (withRoster && k % 20 === 0) { R.seats(); R.summary(); R.positions(0); for (const p of sim.world.athletes) R.busy(p); } if (k % 30 === 0) hs.push(stateHashNoSeats(sim)); }, NS);
      return { hs, score: [...m.score] };
    });
    const A = await trace(true), B = await trace(false);
    const diff = A.hs.findIndex((h, i) => h !== B.hs[i]);
    return { ok: A.hs.length === 120 && diff < 0, samples: A.hs.length, firstDiff: diff, last: A.hs[A.hs.length - 1], score: A.score };
  },
};

// (the trace without the seats: one of the two runs has no roster to ask)
function stateHashNoSeats(sim) {
  const R = sim.play.roster, seats0 = R.seats;
  R.seats = () => [];
  try { return stateHash(sim); } finally { R.seats = seats0; }
}
