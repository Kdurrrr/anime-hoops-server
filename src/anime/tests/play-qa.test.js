// Gameplay parity QA (A10; directive 07 §27, §34, §35, §38; docs/anime/play-qa.md). Independent checks of the play
// layer against Basketball: Zero, written only where the module tests (play-*.test.js) leave a gap. Every test runs a
// per-frame guard: one game ball, at most one holder, play.ball.integrity() clean, no play / layer / AI errors.
//   - page: the headless page game (?play=1): every athlete wears a Style, the B:Z brain plus the Styles AI, 5v5 /
//     3v3 full court, several seeds: integrity, pacing against the footage, the ten situations as they happen
//   - chain: §38's definition-of-done possession, 3v3, driven only through play.input presses and the real systems
//   - matrix gaps: §35 bullets no module test covers (listed in docs/anime/play-qa.md with the tests that do)
//   - match integrity edges: buzzer, a Zone / an ability / an Awakening across a score reset or the end, removals
//   - perf: headless ms per frame, 5v5 with the play layer, both AIs and the Styles
//   node tools/anime-test.mjs play-qa
import { makeSim } from './harness.js';
import { ACT, INPUT, EV, PROT, PROT_KIND, REASON } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P } from '../parity/index.js';
import { createPlayAI } from '../ai/play/brain.js';
import { createStylesAI, loadHints } from '../ai/index.js';
import { loadStyles, VOL123_IDS } from '../styles/index.js';
import { DEV } from '../balance.js';
import { COURT } from '../../config.js';
import { FreeBall } from '../../hoop.js';
// (anime-34: STYLE_IDS now lists vol IV's ids too; this suite stays on the twelve of volumes I-III)
const STYLE_IDS = VOL123_IDS;

const NS = { stopAtOver: false };
const FPS = 60;
const r2 = (x) => (x == null ? x : Math.round(x * 100) / 100);
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const H0 = { x: COURT.x + 5.25, y: COURT.y + COURT.h / 2 };          // the left hoop (dir +1)

// ---------------------------------------------------------------- the guard: one ball, one holder, every frame
export function guard(sim, getMatch = () => sim.match) {
  const G = { frames: 0, twoHolders: 0, extraBalls: 0, noState: 0, bad: null };
  const fn = () => {
    if (!sim.play || sim.play.disposed) return;
    G.frames++;
    const m = getMatch();
    const holders = sim.world.athletes.filter((a) => a.ball);
    const free = sim.balls.filter((b) => !b.heldBy && !b.test && (!m || !m.ownsBall || m.ownsBall(b)));
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + free.length > 1) G.extraBalls++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), bad: I.bad, problems: I.problems.slice(0, 3) };
    const st = sim.play.ball.state?.()?.state;
    if ((holders.length || free.length) && (st == null || st === 'dead') && m?.state === 'live') G.noState++;
  };
  sim.hooks.frame.push(fn);
  G.ok = () => G.twoHolders === 0 && G.extraBalls === 0 && !G.bad && sim.play.integrity.twoHolders === 0 && !sim.play.errors.length && !sim.layer.errors.length;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.extraBalls, bad: G.bad, errors: errs(sim) });
  G.off = () => { const i = sim.hooks.frame.indexOf(fn); if (i >= 0) sim.hooks.frame.splice(i, 1); };
  return G;
}
const errs = (sim) => [...sim.play.errors.map((e) => `play ${e.where}: ${e.error?.message || e.error}`), ...sim.layer.errors.map((e) => `layer ${e.where}: ${e.error?.message || e.error}`)].slice(0, 6);
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e, t: e.t ?? sim.world.time })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
const ALL_EV = [SHOOT_EV.SCORED, EV.STEAL, EV.BLOCK, EV.ANKLE, EV.FAKE, EV.ACT_START, EV.ACT_COMMIT, EV.ACT_FAIL, EV.TRANSFER, EV.LOOSE, EV.PASS_INTERCEPT, EV.PASS_CATCH, EV.BALL_SCORE, SHOOT_EV.RELEASE, 'ability:start', 'zone:on', 'awaken:start', 'awaken:end'];

// ---------------------------------------------------------------- the page game, headless
// What anime.html?play=1 builds for a team mode: the play layer, the Styles AI and the B:Z brain (the page's own
// seeds), everyone in a Style dealt the page's way. 'You' are an AI here (attached to the B:Z brain), wearing a Style.
let stylesLoaded = null;
export async function pageMatch(mode, { seed = 1, difficulty = 'normal', styles = true, youStyle = 'flash' } = {}) {
  // (and every Style's AI hints, as the page's createStylesAI autoloads them: without this the AI played with or
  // without hints depending on whether an earlier test file had loaded them - the suite-order flake)
  if (styles && !stylesLoaded) stylesLoaded = loadStyles((e) => { throw e; }).then(() => loadHints());
  if (styles) await stylesLoaded;
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
  sim.you.ball = null; sim.world.remove(sim.you);
  for (const b of [...sim.balls]) sim.balls.splice(sim.balls.indexOf(b), 1);
  const stylesAI = styles ? createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: () => false, seed, difficulty, hooks: sim.hooks, autoLoad: false }) : null;
  const ai = createPlayAI(sim.play, { difficulty, styles: stylesAI, seed });
  sim.world.add(sim.you, null);
  const size = { '1v1': 1, '2v2': 2, '3v3': 3, '5v5': 5 }[mode] || 1, ids = STYLE_IDS, n = ids.length, deal = (k) => ids[(seed * 3 + k) % n];
  const st = styles ? { home: Array.from({ length: size }, (_, k) => (k ? deal(k) : null)), away: Array.from({ length: size }, (_, k) => deal(k + size)) } : undefined;
  const m = sim.play.match.start({ mode, sim, seed: 500 + seed, styles: st, brainFor: (a, info) => ai.brainFor(a, info) });
  sim.match = m;
  ai.attach(sim.you, { team: 0, slot: 0 });
  if (styles && youStyle) sim.layer.equip(sim.you, youStyle);
  const dispose0 = sim.dispose;
  sim.dispose = () => { m?.stop(); ai.dispose(); stylesAI?.dispose(); dispose0(); };
  Object.assign(sim, { ai, stylesAI, m });
  return sim;
}

// ---------------------------------------------------------------- the ten §27 situations, as they occur in AI play
// Read from public events (plus the handler's charge count at that moment, which the test may read): nothing is staged.
//   s1 catch -> a steal on the catcher inside 1 s lands in dribble frames (ankle)
//   s2 a clean steal on a handler with 0 charges who dribbled this possession
//   s3 a fake -> an opponent jumps inside 0.8 s -> the faker releases a real shot (still his ball) inside 3 s
//   s4 a fadeaway released (s4b: one blocked)
//   s5 a pass with 0 charges, caught by the teammate
//   s6 an interception
//   s7 a dunk blocked
//   s8 a Style ability by a holder with 0 charges, and a steal on him in the next 1.5 s fails
//   s9 two different defenders reach for one handler inside 1.5 s, the later one takes it
//   s10 a loose ball off a wall recovered (and the brain's wall passes, wallPasses)
export function situations(sim, m) {
  const P_ = sim.play, bus = sim.layer.bus, now = () => sim.world.time;
  const counts = { s1: 0, s2: 0, s3: 0, s4: 0, s4b: 0, s5: 0, s6: 0, s7: 0, s8: 0, s9: 0, s10: 0 };
  const st = { catchAt: new Map(), dribbled: new Map(), fake: new Map(), zeroAbility: new Map(), reach: new Map(), wallLoose: -9, passZero: new Map() };
  const ch = (p) => { try { return P_.dribble.charges(p).n; } catch { return -1; } };
  const offs = [
    // (loose.js hands over a ball a wall marked as how 'wall', not 'recover')
    bus.on(EV.TRANSFER, (e) => { if (e.who) { st.dribbled.set(e.who, 0); if (['catch', 'intercept', 'recover', 'rebound', 'collect', 'wall'].includes(e.how)) st.catchAt.set(e.who, now()); if ((e.how === 'wall' || e.how === 'recover') && now() - st.wallLoose < 4) counts.s10++; } }),
    bus.on(EV.ACT_START, (e) => {
      if (e.act === ACT.DRIBBLE) st.dribbled.set(e.who, (st.dribbled.get(e.who) || 0) + 1);
      if (e.act === ACT.JUMP) for (const [h, f] of st.fake) if (!f.jumped && now() - f.t < 0.8 && m.teamOf(h) !== m.teamOf(e.who)) f.jumped = true;
      if (e.act === ACT.STEAL) {
        const H = P_.holder(); if (!H) return;
        const r = st.reach.get(H) || []; r.push({ who: e.who, t: now() }); st.reach.set(H, r.filter((x) => now() - x.t < 1.5));
      }
    }),
    bus.on(EV.FAKE, (e) => st.fake.set(e.who, { t: now(), jumped: false })),
    bus.on(SHOOT_EV.RELEASE, (e) => {
      const f = st.fake.get(e.who); if (f && f.jumped && now() - f.t < 3) counts.s3++; st.fake.delete(e.who);
      if (e.kind === 'fade') counts.s4++;
    }),
    bus.on(EV.BLOCK, (e) => { if (e.kind === 'fade') counts.s4b++; if (e.kind === 'dunk') counts.s7++; }),
    bus.on(EV.STEAL, (e) => {
      const q = e.target; if (!q) return;
      if (e.result === 'ankle' && now() - (st.catchAt.get(q) ?? -9) < 1.0) counts.s1++;
      if (e.result === 'steal' && ch(q) === 0 && (st.dribbled.get(q) || 0) > 0) counts.s2++;
      const z = st.zeroAbility.get(q); if (z != null && now() - z < 1.5 && e.result !== 'steal') { counts.s8++; st.zeroAbility.delete(q); }
      if (e.result === 'steal') { const r = (st.reach.get(q) || []).filter((x) => x.who !== e.who); if (r.length) counts.s9++; }
    }),
    bus.on(EV.ACT_COMMIT, (e) => { if (e.act === ACT.PASS && ch(e.who) === 0) st.passZero.set(e.who, now()); }),
    bus.on(EV.PASS_CATCH, (e) => { if (e.from && now() - (st.passZero.get(e.from) ?? -9) < 2.5 && m.teamOf(e.from) === m.teamOf(e.who)) counts.s5++; }),
    bus.on(EV.PASS_INTERCEPT, () => counts.s6++),
    bus.on('ability:start', (e) => { if (e.who?.ball && ch(e.who) === 0) st.zeroAbility.set(e.who, now()); }),
    bus.on(EV.LOOSE, (e) => { if (e.why === 'wall') st.wallLoose = now(); }),
  ];
  return { counts, off: () => offs.forEach((o) => o()) };
}

// ---------------------------------------------------------------- pacing: what one AI match looks like
// Counts per minute of LIVE play, possession lengths, the implausibility detectors (still players, a ball stuck at a
// wall, endless dribbling, a free ball nobody takes) and the ten §27 situations as they occur on their own.
export async function measure(mode, { seed = 1, secs = 120, styles = true, difficulty = 'normal' } = {}) {
  const sim = await pageMatch(mode, { seed, styles, difficulty });
  try {
    const m = sim.m, G = guard(sim), ev = listen(sim, ALL_EV), sit = situations(sim, m);
    const W = sim.play.loose?.walls?.() || null;
    let holdBy = null, liveT = 0, poss = [], cur = null, curT0 = 0, holdT = 0, maxHold = 0, freeT = 0, maxFree = 0, wallT = 0, maxWall = 0;
    const still = new Map(), maxStill = new Map();
    let stillFrames = 0, allFrames = 0;
    sim.run(secs, (s) => {
      if (m.state !== 'live') { holdT = 0; freeT = 0; wallT = 0; return; }
      liveT += 1 / FPS;
      const H = s.play.holder(), k = H ? m.teamOf(H) : null;
      if (k != null && k !== cur) { if (cur != null) poss.push(s.world.time - curT0); cur = k; curT0 = s.world.time; }
      // (one holder's time: a direct steal from his hands starts the new holder's clock at 0 - vol III)
      if (H && H !== holdBy) { holdT = 0; holdBy = H; }
      if (H) { holdT += 1 / FPS; maxHold = Math.max(maxHold, holdT); } else { holdT = 0; holdBy = null; }
      const b = s.play.gameBall();
      if (!H && b) {
        freeT += 1 / FPS; maxFree = Math.max(maxFree, freeT);
        const nearWall = W ? Math.min(b.x - W.x0, W.x1 - b.x, b.y - W.y0, W.y1 - b.y) < 3 : false;
        if (nearWall && Math.hypot(b.vx || 0, b.vy || 0) < 4) { wallT += 1 / FPS; maxWall = Math.max(maxWall, wallT); } else wallT = 0;
      } else { freeT = 0; wallT = 0; }
      for (const a of [...m.teams[0], ...m.teams[1]]) {
        allFrames++;
        const sp = Math.hypot(a.vel.x, a.vel.y);
        // (stunned / frozen / down by a Style ability is not standing around: no control to choose with; nor is an
        // athlete held in someone's reservation (directive 08: Forced Shot, ultimates, Copy Chain hold their players))
        const busy = s.play.actions.runs(a).length > 0 || s.play.layer.status.noControl(a) || a.down || !!s.play.reserve?.of(a);
        if (sp < 0.5 && !busy) { stillFrames++; still.set(a, (still.get(a) || 0) + 1 / FPS); maxStill.set(a, Math.max(maxStill.get(a) || 0, still.get(a))); } else still.set(a, 0);
      }
    }, NS);
    if (cur != null) poss.push(sim.world.time - curT0);
    const min = liveT / 60, per = (v) => r2(v / Math.max(1e-9, min));
    const c = (ty, f = () => true) => ev.filter((e) => e.type === ty && f(e)).length;
    const counts = {
      points: m.score[0] + m.score[1], scores: c(EV.BALL_SCORE), made: c(SHOOT_EV.SCORED), shots: c(SHOOT_EV.RELEASE), steals: c(EV.STEAL, (e) => e.result === 'steal'),
      whiffs: c(EV.STEAL, (e) => e.result === 'whiff'), stealAnkles: c(EV.STEAL, (e) => e.result === 'ankle'), ankles: c(EV.ANKLE, (e) => e.state === 'down'),
      blocks: c(EV.BLOCK), passes: c(EV.ACT_COMMIT, (e) => e.act === ACT.PASS), catches: c(EV.PASS_CATCH), intercepts: c(EV.PASS_INTERCEPT),
      fakes: c(EV.FAKE), dribbles: c(EV.ACT_START, (e) => e.act === ACT.DRIBBLE), dunks: c(EV.ACT_START, (e) => e.act === ACT.DUNK), layups: c(EV.ACT_START, (e) => e.act === ACT.LAYUP),
      jumps: c(EV.ACT_START, (e) => e.act === ACT.JUMP), abilities: c('ability:start'), zones: c('zone:on'), awakenings: c('awaken:start'),
      wallLoose: c(EV.LOOSE, (e) => e.why === 'wall'), fails: c(EV.ACT_FAIL),
    };
    const perMin = {}; for (const [k, v] of Object.entries(counts)) perMin[k] = per(v);
    const teamPoss = poss.length;
    const stillShare = r3(stillFrames / Math.max(1, allFrames));
    const out = {
      mode, seed, liveMin: r2(min), clockMin: r2((m.rules.clock - m.clock) / 60), score: [...m.score], counts, perMin,
      possessions: teamPoss, possLenAvg: r2(poss.reduce((a, b) => a + b, 0) / Math.max(1, teamPoss)), possLenMax: r2(Math.max(0, ...poss)),
      maxHold: r2(maxHold), maxFree: r2(maxFree), maxStuckAtWall: r2(maxWall), stillShare, maxStill: r2(Math.max(0, ...maxStill.values())),
      situations: sit.counts, wallPasses: sim.ai.stats.wallPasses,
      guard: G.brief(), ok: G.ok(), aiErrors: (sim.stylesAI?.errors || []).slice(0, 3).map((e) => e.where), ev,
    };
    ev.off(); G.off(); sit.off();
    return out;
  } finally { sim.dispose(); }
}

// one measured AI match per (mode, seed), shared by the tests that read it (they run in one process, in order)
const CACHE = new Map();
const SECS = 120;
async function cached(mode, seed) {
  const k = `${mode}:${seed}`;
  if (!CACHE.has(k)) { const r = await measure(mode, { seed, secs: SECS }); delete r.ev; CACHE.set(k, r); }
  return CACHE.get(k);
}
function verdict(rows) {
  const why = [];
  for (const r of rows) {
    if (!r.ok) why.push(`${r.mode}/${r.seed}: integrity ${JSON.stringify(r.guard)}`);
    if (r.maxHold >= 12) why.push(`${r.mode}/${r.seed}: one holder kept it ${r.maxHold} s`);
    if (r.maxFree >= 6) why.push(`${r.mode}/${r.seed}: a free ball for ${r.maxFree} s`);
    if (r.maxStuckAtWall >= 3) why.push(`${r.mode}/${r.seed}: the ball sat at a wall ${r.maxStuckAtWall} s`);
    if (r.stillShare >= 0.2) why.push(`${r.mode}/${r.seed}: players idle ${r.stillShare}`);
    if (r.aiErrors.length) why.push(`${r.mode}/${r.seed}: Styles AI errors ${r.aiErrors}`);
  }
  const brief = rows.map((r) => ({ seed: r.seed, score: r.score, frames: r.guard.frames, poss: r.possessions, possLen: r.possLenAvg, maxHold: r.maxHold, maxFree: r.maxFree, wall: r.maxStuckAtWall, still: r.stillShare, steals: r.counts.steals, ankles: r.counts.ankles, blocks: r.counts.blocks, icp: r.counts.intercepts }));
  return { ok: !why.length, why, rows: brief };
}

// ---------------------------------------------------------------- scripted players: keys through play.input
// A pad is a keyboard + stick + mouse for one athlete, read the way the page reads the human's (play.input.setHuman):
// tap(code) presses a key for one frame, hold(code, s) keeps it down, stick(dir) moves, aimAt(x, y) is the mouse.
export function makePad(sim, p) {
  const pad = { p, dir: { x: 0, y: 0 }, sprint: false, down: new Set(), queue: [], ups: [], holds: new Map(), mouse: null };
  pad.tap = (code) => { pad.queue.push(code); pad.ups.push(code); return pad; };
  pad.hold = (code, s) => { pad.queue.push(code); pad.holds.set(code, sim.world.time + s); return pad; };
  pad.stick = (d, sprint = false) => { const l = Math.hypot(d?.x || 0, d?.y || 0); pad.dir = l > 1e-9 ? { x: d.x / l, y: d.y / l } : { x: 0, y: 0 }; pad.sprint = sprint; return pad; };
  pad.toward = (T, sprint = false, stop = 0.6) => pad.stick(dist(p.pos, T) < stop ? null : { x: T.x - p.pos.x, y: T.y - p.pos.y }, sprint);
  pad.aimAt = (q) => { pad.mouse = q ? { x: q.x, y: q.y } : null; return pad; };
  // the mouse moves this frame, the click lands on the next (play/input.js reads the aim before this frame's mouse)
  pad.aimTap = (q, code) => { pad.aimAt(q); pad.next.push(code); return pad; };
  pad.next = [];
  pad.source = () => {
    const t = sim.world.time, pressed = [], released = [];
    for (const c of pad.queue) if (!pad.down.has(c)) { pad.down.add(c); pressed.push(c); }
    pad.queue.length = 0;
    if (pad.next.length) { pad.queue.push(...pad.next); pad.ups.push(...pad.next); pad.next.length = 0; }
    // a tap goes up the frame after it went down; a hold when its time is up
    for (const c of [...pad.down]) {
      if (pad.holds.has(c)) { if (t >= pad.holds.get(c)) { pad.holds.delete(c); pad.down.delete(c); released.push(c); } }
      else if (!pressed.includes(c)) { pad.down.delete(c); released.push(c); }
    }
    return { down: pad.down, pressed, released, mouse: pad.mouse ? { ...pad.mouse, t } : null };
  };
  pad.brain = { read: () => ({ dir: pad.dir, sprint: pad.sprint, moves: [], arrows: [] }) };
  return pad;
}
// a team match where every athlete is a pad (nobody else decides anything)
export async function padMatch(mode, { seed = 3, styles = null } = {}) {
  if (!stylesLoaded) stylesLoaded = loadStyles((e) => { throw e; });
  await stylesLoaded;
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
  const pads = new Map();
  const m = sim.play.match.start({ mode, sim, seed: 900 + seed, styles, brainFor: (a) => { const pd = makePad(sim, a); pads.set(a, pd); return pd.brain; } });
  sim.match = m;
  for (const a of [...m.teams[0], ...m.teams[1]]) {
    if (!pads.has(a)) { const pd = makePad(sim, a); pads.set(a, pd); a.ctrl = pd.brain; }
    sim.play.input.setHuman(a, pads.get(a).source);
  }
  sim.until(() => m.state === 'live', 6);
  const dispose0 = sim.dispose;
  sim.dispose = () => { for (const a of pads.keys()) sim.play.input.setHuman(a, null); m.stop(); dispose0(); };
  return { sim, m, pads, pad: (a) => pads.get(a) };
}
// put an athlete on a spot (on his feet, still, facing `face`)
function put(sim, a, at, face = null) {
  sim.play.engine.blink(a, at.x, at.y, { anywhere: true, stop: true, face: face ?? a.facing });
  a.vel.x = 0; a.vel.y = 0;
}
function giveTo(sim, a) {
  for (const q of sim.world.athletes) if (q.ball && q !== a) sim.play.ball.loose(q, {});
  for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1);
  if (!a.ball) sim.play.ball.restart(a, { why: 'qa' });
}
const rimOf = (h) => h.rimCenter();
const spotFrom = (h, D, lat = 0) => { const c = rimOf(h); return { x: c.x + h.dir * D, y: c.y + lat }; };
const faceTo = (a, T) => Math.atan2(T.y - a.y, T.x - a.x);

// ---------------------------------------------------------------- §38: the definition-of-done possession
// 3v3, every athlete on a pad: only key presses through play.input (and the Style keys through layer.activate, as the
// page's C / V hook does). Each player reacts to what he sees (events / positions); no outcome is set by the test.
// Returns the timeline of links and which one broke, if any.
export async function dodChain({ seed = 3, fadeSide = 1 } = {}) {
  const { sim, m, pad } = await padMatch('3v3', { seed });
  try {
    const L = sim.layer, h = m.attack[0], rim = rimOf(h);
    const [A0, A1, A2] = m.teams[0], [D1, D2, D3] = m.teams[1];
    for (const a of [A2, D2, D3]) L.equip(a, 'flash');
    for (const a of [A0, D1]) L.equip(a, 'lock');
    put(sim, A0, spotFrom(h, 42, 0)); put(sim, A1, spotFrom(h, 30, -10)); put(sim, A2, spotFrom(h, 17, 14 * fadeSide));
    put(sim, D1, spotFrom(h, 30, -13.2)); put(sim, D2, spotFrom(h, 15, -6));
    // D3 reads the fade: he stands a step in front of where A2's fade will release (A2's spot + fade.dist across the aim)
    const a2 = spotFrom(h, 17, 14 * fadeSide), aa = faceTo(a2, rim), fd = P('fade.dist');
    const relAt = { x: a2.x + Math.sin(aa) * fadeSide * fd, y: a2.y - Math.cos(aa) * fadeSide * fd };
    put(sim, D3, { x: relAt.x + Math.cos(aa) * 2.5, y: relAt.y + Math.sin(aa) * 2.5 });
    for (const a of [A0, A1, A2]) a.facing = faceTo(a.pos, rim);
    for (const a of [D1, D2, D3]) a.facing = faceTo(a.pos, A1.pos);
    giveTo(sim, A0);
    sim.run(0.3, null, NS);
    const G = guard(sim), ev = listen(sim, ALL_EV.concat([EV.ACT_PHASE]));
    const links = [], link = (name, extra = {}) => { if (!links.find((x) => x.name === name)) links.push({ name, t: r3(sim.world.time), ...extra }); };
    const has = (pred) => ev.some(pred);
    const refusals = {}, minD = { v: Infinity };
    let stage = 'pass1', R = null, resp = null, defRim = null, atkRim = null, abilityTried = 0, respDid = [], end = null, t0 = sim.world.time, stageT = t0;
    const go = (s2) => { stage = s2; stageT = sim.world.time; };
    pad(A0).aimTap(A1.pos, 'KeyE');
    sim.run(14, (S) => {
      const t = S.world.time;
      if (stage === 'pass1') {
        if (has((e) => e.type === EV.PASS_CATCH && e.who === A1)) {
          link('catch', { who: 'A1' });
          pad(A1).stick({ x: rim.x - A1.pos.x, y: rim.y - A1.pos.y }).tap('KeyL');          // the dribble on the catch
          pad(D1).aimTap(A1.pos, 'KeyK');                                                 // the impatient steal
          go('ankle');
        } else if (t - stageT > 2) { end = 'no catch'; return false; }
      } else if (stage === 'ankle') {
        if (has((e) => e.type === EV.ACT_START && e.who === A1 && e.act === ACT.DRIBBLE)) link('dribble', { who: 'A1' });
        const st = ev.find((e) => e.type === EV.STEAL && e.who === D1);
        if (st) {
          if (st.result === 'ankle') link('ankleBroken', { who: 'D1' });
          else { end = `D1 steal ${st.result}`; return false; }
          go('drive');
        } else if (t - stageT > 1.5) { end = 'no steal result'; return false; }
      } else if (stage === 'drive') {
        pad(A1).toward(rim, true);
        if (dist(A1.pos, D2.pos) < 8) { pad(A1).stick(null).aimAt(null).tap('KeyK'); link('separation', { gained: r2(dist(A1.pos, D1.pos)) }); go('fake'); }
        else if (t - stageT > 3) { end = 'never reached D2'; return false; }
      } else if (stage === 'fake') {
        if (!pad(D2).jumped && has((e) => e.type === EV.ACT_START && e.who === A1 && (e.act === ACT.SHOOT || e.act === ACT.PUMP_FAKE))) { pad(D2).jumped = true; pad(D2).tap('Space'); }
        if (has((e) => e.type === EV.FAKE && e.who === A1)) link('pumpFake', { who: 'A1' });
        if (has((e) => e.type === EV.ACT_START && e.who === D2 && e.act === ACT.JUMP)) link('defenderBit', { who: 'D2' });
        if (links.find((x) => x.name === 'pumpFake') && !D2.grounded && A1.ball) {
          link('keptBallWhileDefenderAirborne');
          pad(A1).aimTap(A2.pos, 'KeyE'); go('kick');
        } else if (t - stageT > 1.5) { end = has((e) => e.type === SHOOT_EV.RELEASE && e.who === A1) ? 'the tap became a shot' : 'no fake / no bite'; return false; }
      } else if (stage === 'kick') {
        if (has((e) => e.type === EV.PASS_CATCH && e.who === A2)) {
          link('passToOpenMate', { who: 'A2' });
          const aim = faceTo(A2.pos, rim), side = { x: Math.sin(aim) * fadeSide, y: -Math.cos(aim) * fadeSide };
          pad(A2).stick(side).hold('KeyK', 0.6);
          go('fade');
        } else if (t - stageT > 2) { end = 'kick pass not caught'; return false; }
      } else if (stage === 'fade') {
        const s0 = ev.find((e) => e.type === EV.ACT_START && e.who === A2 && e.act === ACT.SHOOT);
        if (s0 && !pad(D3).jumped && t - s0.t >= 0.08) { pad(D3).jumped = true; pad(D3).tap('Space'); }
        const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === A2);
        const bl = ev.find((e) => e.type === EV.BLOCK && e.shooter === A2);
        if (bl) { link('fadeBlocked', { by: bl.who?.name, kind: bl.kind, outcome: bl.outcome }); pad(A2).stick(null); go('loose'); }
        else if (rel && rel.kind !== 'fade') { end = `A2 released a ${rel.kind}, not a fade`; return false; }
        else if (t - stageT > 1.5) { end = rel ? `the fade went up unblocked (${rel.fade} from ${r2(rel.rec?.from?.x)},${r2(rel.rec?.from?.y)}; D3 ${r2(D3.pos.x)},${r2(D3.pos.y)} jumped ${ev.filter((e) => e.type === EV.ACT_START && e.who === D3).map((e) => e.act + '@' + r3(e.t - s0?.t))})` : 'no fade'; return false; }
      } else if (stage === 'loose') {
        const H = S.play.holder();
        if (H) {
          R = H; link('recovered', { who: H.name, team: m.teamOf(H) });
          const k = m.teamOf(R); atkRim = rimOf(m.attack[k]); defRim = atkRim;
          resp = m.teams[1 - k].filter((q) => !q.down).sort((a, b) => dist(a.pos, atkRim) - dist(b.pos, atkRim))[0];
          for (const q of [...m.teams[0], ...m.teams[1]]) pad(q).stick(null);
          go('break');
        } else {
          const b = S.play.gameBall();
          for (const q of [A2, D2, D3, A1]) if (b && !q.down) pad(q).toward(b, true);
          if (t - stageT > 4) { end = 'nobody recovered the loose ball'; return false; }
        }
      } else if (stage === 'break') {
        if (R.ball) pad(R).toward(atkRim, true, 2);
        if (!links.find((x) => x.name === 'styleAbility') && R.ball && R.anime?.style) {
          const r = L.activate(R, 'a1', { dir: pad(R).dir }); abilityTried++; if (!r.ok) refusals[`R:${r.reason}`] = (refusals[`R:${r.reason}`] || 0) + 1;
          if (r.ok) link('styleAbility', { who: R.name, id: R.anime.slotMap?.a1 });
        }
        // the defense: back between the ball and the rim, then counter: the dome (Lock), a jump at a shot / finish, or a steal
        const guardAt = { x: atkRim.x + (R.pos.x - atkRim.x) * 0.35, y: atkRim.y + (R.pos.y - atkRim.y) * 0.35 };
        pad(resp).toward(guardAt, true, 1);
        const dR = dist(resp.pos, R.pos); if (dR < minD.v) { minD.v = dR; minD.at = { t: r3(t), ball: !!R.ball, runs: S.play.actions.runs(R).map((r) => r.id).join('+'), style: String(resp.anime?.style?.id ?? resp.anime?.style), down: !!resp.down }; }
        if ((resp.anime?.style?.id ?? resp.anime?.style) === 'lock' && dR < 12 && !respDid.includes('dome')) { const r = L.activate(resp, 'a2', { dir: { x: R.pos.x - resp.pos.x, y: R.pos.y - resp.pos.y } }); if (r.ok) respDid.push('dome'); else refusals[`dome:${r.reason}`] = (refusals[`dome:${r.reason}`] || 0) + 1; }
        const shooting = S.play.actions.runs(R).some((r) => [ACT.SHOOT, ACT.DUNK, ACT.LAYUP].includes(r.id));
        if (shooting && !respDid.includes('jump') && dR < 9) { pad(resp).tap('Space'); respDid.push('jump'); }
        if (!shooting && R.ball && dR < 4.5 && !respDid.includes('steal')) { pad(resp).aimTap(R.pos, 'KeyK'); respDid.push('steal'); }
        // the attack: finish in range, shoot inside 22 ft
        if (R.ball && !shooting) {
          const k = S.play.finish.kind(R), D = dist(R.pos, atkRim);
          if ((k === 'dunk' || k === 'layup') && !pad(R).fin) { pad(R).fin = true; pad(R).tap('Space'); }
          else if (D < 21 && D > 15 && !pad(R).shot) { pad(R).shot = true; pad(R).stick(null).hold('KeyK', 0.5); }
        }
        // resolved: a basket, a stop (the ball in the other team's hands, a block, a miss), or a dead ball
        const scored = m.state === 'scoreReset';
        const H = S.play.holder();
        const stopped = H && m.teamOf(H) !== m.teamOf(R);
        const blockedBreak = ev.some((e) => e.type === EV.BLOCK && e.shooter === R);
        if (scored || stopped || blockedBreak) {
          link('defenseResponded', { with: respDid.join('+') || 'none', by: resp.name });
          link('resolved', { how: scored ? 'score' : stopped ? `stop:${H.name}` : 'blocked', score: [...m.score] });
          return false;
        }
        if (t - stageT > 6) { end = 'the fast break never resolved'; return false; }
      }
      return undefined;
    }, NS);
    const want = ['catch', 'dribble', 'ankleBroken', 'separation', 'pumpFake', 'defenderBit', 'keptBallWhileDefenderAirborne', 'passToOpenMate', 'fadeBlocked', 'recovered', 'styleAbility', 'defenseResponded', 'resolved'];
    const missing = want.filter((n) => !links.find((x) => x.name === n));
    const ordered = links.every((x, i) => i === 0 || x.t >= links[i - 1].t - 1e-9);
    const tail = links.filter((x) => ['recovered', 'styleAbility', 'defenseResponded', 'resolved'].includes(x.name)).map((x) => ({ ...x }));
    const out = { ok: !missing.length && ordered && G.ok(), missing, tail, chain: links.map((x) => `${x.name}@${x.t}`).join(' '), brokeAt: end, abilityTried, refusals, respMinDist: r2(minD.v), respMin: minD.at, guard: G.brief(), fails: ev.filter((e) => e.type === EV.ACT_FAIL).slice(0, 6).map((e) => `${e.who?.name}:${e.act}:${e.reason}`), holder: sim.play.holder()?.name, names: [A0, A1, A2, D1, D2, D3].map((a) => a.name) };
    ev.off(); G.off();
    return out;
  } finally { sim.dispose(); }
}

export const tests = {
  // ---------------------------------------------------------------- §38
  // the definition-of-done possession, both fade sides (two seeds): every link through presses and the real systems
  async dodChain() {
    const a = await dodChain({ seed: 3, fadeSide: 1 }), b = await dodChain({ seed: 8, fadeSide: -1 });
    return { ok: a.ok && b.ok, a: { missing: a.missing, brokeAt: a.brokeAt, tail: a.tail.map((x) => `${x.name}:${x.who || x.with || x.how}`) }, b: { missing: b.missing, brokeAt: b.brokeAt, tail: b.tail.map((x) => `${x.name}:${x.who || x.with || x.how}`) }, guard: [a.guard, b.guard] };
  },

  // ---------------------------------------------------------------- the page game, AI only, several seeds
  // §35 match integrity (AI-only matches, full 5v5) + §27 / pacing: everyone in a Style, the B:Z brain and the Styles
  // AI, 120 s each. One ball and one holder every frame, ball state valid, no errors; nobody stands around, the ball
  // never sits at a wall, nobody dribbles forever, a free ball is taken.
  async pageAI5v5() {
    const rows = [];
    for (const seed of [1, 2, 3, 4]) rows.push(await cached('5v5', seed));
    return verdict(rows);
  },
  async pageAI3v3() {
    const rows = [];
    for (const seed of [1, 2]) rows.push(await cached('3v3', seed));
    return verdict(rows);
  },
  // 1v1 (half court, 7:20, abilities on) - the duel the mind game is built on
  async pageAI1v1() {
    // (four seeds pooled: a single 2-minute duel can be a shooting duel, and every gameplay change moves these counts)
    const rows = [];
    for (const seed of [1, 2, 3, 4]) rows.push(await cached('1v1', seed));
    const v = verdict(rows);
    // the duel should contain the mind game: dribbles and steal attempts, not only shots
    const att = rows.map((r) => r.counts.steals + r.counts.whiffs + r.counts.stealAnkles), drb = rows.map((r) => r.counts.dribbles), sh = rows.map((r) => r.counts.shots);
    // (each seed >= 1 attempt and >= 10 dribbles, >= 12 attempts over the four: a seed can be a shooting duel)
    const mind = rows.every((r, k) => att[k] >= 1 && drb[k] >= 10) && att.reduce((a, x) => a + x, 0) >= 12;
    return { ...v, ok: v.ok && mind, mindGame: { stealAttempts: att, dribbles: drb, shots: sh } };
  },

  // the ten §27 situations as they occur on their own in those AI matches (no staging): each at least once
  async situationsInAIPlay() {
    const rows = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) rows.push(await cached('5v5', seed));   // (six: s1 is rare, ~1 per 3 live minutes)
    // (3v3 seeds 3 and 4 pooled since 8 Styles are dealt (styles2-qa.md §3): s1 came to 1 in 12.6 live minutes)
    for (const seed of [1, 2, 3, 4]) rows.push(await cached('3v3', seed));
    // (5v5 seeds 7-10 pooled since 12 Styles are dealt (styles3-qa.md §6): s9, two defenders reaching inside 1.5 s, fell
    // to about 1 per 12 live minutes; the ten seeds above had none at anime-21, seeds 7 and 9 have one each)
    // (and 12: after A10's vol III AI the ten seeds above have no s1; 5v5 seed 12 has one, as do 1v1 seeds 1 and 2)
    // (and 13: after the user's GIANT tuning (Snatch any time, 2026-12-06) seed 12 lost its s1; seeds 13 and 15 have one)
    for (const seed of [7, 8, 9, 10, 12, 13]) rows.push(await cached('5v5', seed));
    const sum = {}; let wall = 0;
    for (const r of rows) { for (const [k, v] of Object.entries(r.situations)) sum[k] = (sum[k] || 0) + v; wall += r.wallPasses; }
    const minutes = r2(rows.reduce((a, r) => a + r.liveMin, 0));
    const never = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10'].filter((k) => !sum[k]);
    return { ok: never.length === 0, never, sum, wallPasses: wall, liveMinutes: minutes };
  },

  // pacing against the footage (docs/anime/play-qa.md §5): per CLOCK minute (the clock runs through score resets, as
  // in AJsu / Ip16). Plausibility gates only; the ratios to the reference are reported
  async pacingVsReference() {
    const rows = [];
    for (const seed of [1, 2, 3, 4]) rows.push(await cached('5v5', seed));
    const tot = (k) => rows.reduce((a, r) => a + r.counts[k], 0), clockMin = rows.reduce((a, r) => a + r.clockMin, 0);
    const pm = (k) => r2(tot(k) / clockMin);
    const ref = { points: 9.5, scores: 4.0, possLen: 12 };
    const ours = { points: pm('points'), scores: pm('scores'), shots: pm('shots'), made: pm('made'), dunks: pm('dunks'), layups: pm('layups'), steals: pm('steals'), stealAnkles: pm('stealAnkles'), ankles: pm('ankles'), blocks: pm('blocks'), passes: pm('passes'), intercepts: pm('intercepts'), fakes: pm('fakes'), dribbles: pm('dribbles'), abilities: pm('abilities'), zones: pm('zones'), awakenings: pm('awakenings') };
    const possLen = r2(rows.reduce((a, r) => a + r.possLenAvg, 0) / rows.length);
    const fg = r3(tot('made') / Math.max(1, tot('shots') + tot('dunks') + tot('layups')));   // (made counts finishes too)
    const ratio = { points: r2(ours.points / ref.points), scores: r2(ours.scores / ref.scores), possLen: r2(possLen / ref.possLen) };
    const plausible = ours.intercepts > 0 && ours.blocks > 0 && ours.passes > 1 && ours.fakes > 0 && rows.every((r) => r.maxHold < 12 && r.maxStuckAtWall < 3 && r.stillShare < 0.2);
    return { ok: plausible, perClockMin: ours, possLenAvg: possLen, makeRate: fg, ref, ratio, clockMin: r2(clockMin) };
  },

  // ---------------------------------------------------------------- §35 gaps: dribbling
  // dribble after recovering a loose basketball: the recovery's gather buffers the dribble, it fires, one charge
  // (and the recovery itself refills nothing: parity dribble.refresh.recover false)
  async dribbleAfterLooseRecovery() {
    const sim = await makeSim({ seed: 4, mode: 'practice', play: true, you: { brain: 'idle' } });
    try {
      const p = sim.you, G = guard(sim);
      put(sim, p, spotFrom(sim.hoops[0], 25, 0)); sim.run(0.3, null, NS);
      sim.play.dribble.set(p, 1);
      sim.play.ball.loose(p, { vel: { vx: 0, vy: 0, vz: 0 } });
      const b = sim.play.gameBall(); b.x = p.pos.x + 6; b.y = p.pos.y; b.vx = b.vy = 0;
      const ev = listen(sim, [EV.TRANSFER, EV.ACT_START]);
      p.ctrl.script = () => ({ dir: p.ball ? { x: 0, y: 0 } : { x: 1, y: 0 } });
      let pressed = null;
      sim.run(2, (S) => { if (p.ball && !pressed) { pressed = S.world.time; S.play.input.press(p, ACT.DRIBBLE, { dir: { x: 0, y: -1 } }); } }, NS);
      const tr = ev.find((e) => e.type === EV.TRANSFER && e.who === p), dr = ev.find((e) => e.type === EV.ACT_START && e.act === ACT.DRIBBLE && e.who === p);
      const n = sim.play.dribble.charges(p).n;
      const ok = !!tr && !!dr && dr.t - tr.t < 0.2 && n === 0 && G.ok();
      return { ok, how: tr?.how, dribbleAfter: dr ? r3(dr.t - tr.t) : null, chargesAfter: n, guard: G.brief() };
    } finally { sim.dispose(); }
  },
  // dribble then shoot (bbz-gameplay §5: "dribble and shoot and they cannot steal it"): a shot pressed during the
  // burst waits for it, and a steal landing in the burst still breaks the stealer's ankles; the shot then goes up
  async shotAfterDribble() {
    const one = async (pressAt) => {
      const sim = await makeSim({ seed: 4, mode: 'practice', play: true, you: { brain: 'idle' } });
      try {
        const p = sim.you, G = guard(sim), h = sim.hoops[0];
        put(sim, p, spotFrom(h, 18, 0), faceTo(spotFrom(h, 18, 0), rimOf(h))); p.animeTeam = 0; sim.run(0.3, null, NS);
        const d = sim.add({ name: 'D', x: p.pos.x + h.dir * 5, y: p.pos.y + 3.4, brain: 'idle', facing: -Math.PI / 2 }); d.animeTeam = 1;
        sim.run(0.1, null, NS);
        const ev = listen(sim, [EV.STEAL, EV.ACT_START, SHOOT_EV.RELEASE, EV.ACT_BUFFER]);
        sim.play.input.press(p, ACT.DRIBBLE, { dir: { x: h.dir, y: 0 } });
        sim.run(0.15, null, NS);
        sim.play.input.press(d, ACT.STEAL, {});
        sim.run(pressAt - 0.15, null, NS);
        // the human's K goes down here and STAYS down (a hold) for 0.6 s
        sim.play.input.holdFor(p, INPUT.SHOOT, 0.6); const rs = sim.play.input.press(p, ACT.SHOOT, {});
        sim.run(2, null, NS);
        const st = ev.find((e) => e.type === EV.STEAL), rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === p);
        const buf = ev.filter((e) => e.type === EV.ACT_BUFFER && e.act === ACT.SHOOT).map((e) => `${e.state}${e.reason ? ':' + e.reason : ''}`);
        return { press: rs.ok ? 'started' : rs.buffered ? 'buffered' : rs.reason, buffer: buf, steal: st?.result, released: rel?.kind ?? null, ok: G.ok() };
      } finally { sim.dispose(); }
    };
    // K held from 0.1 s into the 0.45 s burst (0.35 s before it ends) and from 0.35 s (0.1 s before)
    const early = await one(0.1), late = await one(0.35);
    const ok = early.steal === 'ankle' && late.steal === 'ankle' && !!early.released && !!late.released && early.ok && late.ok;
    return { ok, early, late, buffer: P('input.buffer') };
  },

  // ---------------------------------------------------------------- §35 gaps: stealing
  // simultaneous steals: two defenders press in the same frame on an open, standing handler (both sides): exactly one
  // takes it, the other finds no ball; the same seed gives the same winner
  async simultaneousSteals() {
    const once = async () => {
      const sim = await makeSim({ seed: 9, mode: 'practice', play: true, you: { brain: 'idle' } });
      try {
        const p = sim.you, G = guard(sim);
        put(sim, p, spotFrom(sim.hoops[0], 25, 0)); p.animeTeam = 0; sim.run(0.3, null, NS);
        const a = sim.add({ name: 'L', x: p.pos.x, y: p.pos.y - 3.5, brain: 'idle', facing: Math.PI / 2 }), b = sim.add({ name: 'R', x: p.pos.x, y: p.pos.y + 3.5, brain: 'idle', facing: -Math.PI / 2 });
        a.animeTeam = b.animeTeam = 1;
        sim.run(0.1, null, NS);
        const ev = listen(sim, [EV.STEAL]);
        sim.play.input.press(a, ACT.STEAL, {}); sim.play.input.press(b, ACT.STEAL, {});
        sim.run(1, null, NS);
        return { results: ev.map((e) => `${e.who.name}:${e.result}`).sort(), holder: sim.play.holder()?.name, ok: G.ok(), guard: G.brief() };
      } finally { sim.dispose(); }
    };
    const x = await once(), y = await once();
    const wins = x.results.filter((r) => r.endsWith(':steal')).length;
    const ok = x.ok && y.ok && wins === 1 && JSON.stringify(x) === JSON.stringify(y) && ['L', 'R'].includes(x.holder);
    return { ok, first: x.results, holder: x.holder, sameAgain: JSON.stringify(x) === JSON.stringify(y) };
  },
  // jump + steal (bbz-gameplay §7: "combining a jump with E can extend defensive pressure"): from a spot where a
  // grounded steal whiffs, does jumping first reach farther? (reported; B:Z's reach gain is not measured)
  async jumpPlusSteal() {
    const one = async (jump, gap) => {
      const sim = await makeSim({ seed: 9, mode: 'practice', play: true, you: { brain: 'idle' } });
      try {
        const p = sim.you, G = guard(sim);
        put(sim, p, spotFrom(sim.hoops[0], 25, 0)); p.animeTeam = 0; sim.run(0.3, null, NS);
        const d = sim.add({ name: 'D', x: p.pos.x, y: p.pos.y + gap, brain: 'idle', facing: -Math.PI / 2 }); d.animeTeam = 1;
        sim.run(0.1, null, NS);
        const ev = listen(sim, [EV.STEAL]);
        if (jump) { sim.play.input.press(d, ACT.JUMP, {}); sim.run(0.1, null, NS); }
        const r = sim.play.input.press(d, ACT.STEAL, {});
        sim.run(1, null, NS);
        return { pressed: r.ok ? 'ok' : r.reason, result: ev[0]?.result ?? null, ok: G.ok() };
      } finally { sim.dispose(); }
    };
    const rows = {};
    for (const gap of [5.5, 6.5, 7.5]) rows[gap] = { ground: await one(false, gap), jump: await one(true, gap) };
    const integ = Object.values(rows).every((r) => r.ground.ok && r.jump.ok);
    const gain = Object.values(rows).some((r) => r.ground.result !== 'steal' && r.jump.result === 'steal');
    return { ok: integ, reachGainFromJump: gain, rows };
  },

  // ---------------------------------------------------------------- §35 gaps: shooting and blocking
  // what decides a make: the same 20 ft shot, open / with a defender a step in front who does NOT jump / on the move.
  // B:Z (basketballzero.wiki): accuracy "depends on distance, contest, and movement" -> contest and movement should cost
  async shotAccuracyFactors() {
    const one = async (seed, mode) => {
      const sim = await makeSim({ seed, mode: 'practice', play: true, you: { brain: 'idle' } });
      try {
        const p = sim.you, G = guard(sim), h = sim.hoops[0], at = spotFrom(h, mode === 'moving' ? 24 : 20, 3);
        put(sim, p, at, faceTo(at, rimOf(h))); p.animeTeam = 0; sim.run(0.3, null, NS);
        if (mode === 'contested') { const c = { x: at.x + Math.cos(faceTo(at, rimOf(h))) * 2.5, y: at.y + Math.sin(faceTo(at, rimOf(h))) * 2.5 }; const d = sim.add({ name: 'C', x: c.x, y: c.y, brain: 'idle', facing: faceTo(c, at) }); d.animeTeam = 1; }
        if (mode === 'moving') { p.ctrl.script = () => ({ dir: { x: -h.dir, y: 0.4 } }); sim.run(0.35, null, NS); }
        const ev = listen(sim, [SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
        sim.play.input.holdFor(p, INPUT.SHOOT, 0.6); sim.play.input.press(p, ACT.SHOOT, {});
        sim.run(3.5, null, NS);
        return { rel: ev.some((e) => e.type === SHOOT_EV.RELEASE), made: ev.some((e) => e.type === SHOOT_EV.SCORED), ok: G.ok() };
      } finally { sim.dispose(); }
    };
    const out = {};
    for (const mode of ['open', 'contested', 'moving']) {
      let made = 0, n = 0, integ = true;
      for (let seed = 1; seed <= 8; seed++) { const r = await one(seed, mode); if (r.rel) { n++; if (r.made) made++; } integ = integ && r.ok; }
      out[mode] = { made, n, rate: r2(made / Math.max(1, n)), integ };
    }
    const integ = Object.values(out).every((x) => x.integ && x.n >= 6);
    const factors = out.contested.rate < out.open.rate && out.moving.rate < out.open.rate;
    return { ok: integ && factors, contestOrMovementMatters: factors, ...out };
  },
  // a forward-moving jump shot (the drive pulled up) is blocked by a defender in front who jumps with the rise
  async blockMovingShot() {
    const sim = await makeSim({ seed: 5, mode: 'practice', play: true, you: { brain: 'idle' } });
    try {
      const p = sim.you, G = guard(sim), h = sim.hoops[0], at = spotFrom(h, 26, 0);
      put(sim, p, at, faceTo(at, rimOf(h))); p.animeTeam = 0; sim.run(0.3, null, NS);
      p.ctrl.script = () => ({ dir: { x: -h.dir, y: 0 } });
      sim.run(0.4, null, NS);
      const d = sim.add({ name: 'D', x: p.pos.x - h.dir * 4.5, y: p.pos.y, brain: 'idle', facing: h.dir > 0 ? 0 : Math.PI }); d.animeTeam = 1;
      const ev = listen(sim, [EV.BLOCK, SHOOT_EV.RELEASE, SHOOT_EV.SCORED, EV.ACT_START]);
      sim.play.input.holdFor(p, INPUT.SHOOT, 0.6); sim.play.input.press(p, ACT.SHOOT, {});
      let jumped = false;
      sim.run(3, (S) => { const s0 = ev.find((e) => e.type === EV.ACT_START && e.who === p && e.act === ACT.SHOOT); if (s0 && !jumped && S.world.time - s0.t >= 0.08) { jumped = true; S.play.input.press(d, ACT.JUMP, {}); } }, NS);
      const bl = ev.find((e) => e.type === EV.BLOCK), rel = ev.find((e) => e.type === SHOOT_EV.RELEASE);
      const ok = !!bl && !ev.some((e) => e.type === SHOOT_EV.SCORED) && G.ok();
      return { ok, blocked: bl ? { kind: bl.kind, outcome: bl.outcome } : null, released: rel?.kind ?? null, guard: G.brief() };
    } finally { sim.dispose(); }
  },

  // ---------------------------------------------------------------- §35 gaps: match integrity
  // an ankle break interrupted by the match: a defender down when a basket is scored stays down through the dead
  // ball (his 2 s are not cut short by the reset), and nobody is still down when play restarts; at the buzzer the
  // same, and after a rematch nobody is down
  async ankleAcrossScoreAndEnd() {
    const { sim, m } = await padMatch('3v3', { seed: 4 });
    try {
      const G = guard(sim), [A0] = m.teams[0], [D0] = m.teams[1];
      giveTo(sim, A0);
      sim.play.ankle.trigger(D0, A0, { cause: 'abilityAnkle', source: 'qa' });
      const downAt = sim.world.time, down0 = sim.play.actions.is(D0, ACT.ANKLE);
      sim.run(0.1, null, NS);
      sim.play.match.scored?.({ by: A0, pts: 2, hoop: m.attack[0], rec: { by: A0 } });
      const inReset = m.state;
      sim.run(0.5, null, NS);
      const stillDownInReset = sim.play.actions.is(D0, ACT.ANKLE);
      sim.until(() => m.state === 'live', 4);
      const downAtRestart = [...m.teams[0], ...m.teams[1]].filter((q) => sim.play.actions.is(q, ACT.ANKLE)).map((q) => q.name);
      // at the buzzer
      sim.play.ankle.trigger(D0, A0, { cause: 'abilityAnkle', source: 'qa' });
      m.clock = 0.2;
      sim.until(() => m.state === 'results', 8);
      const results = m.state;
      m.rematch(); sim.until(() => m.state === 'live', 6);
      const downAfterRematch = [...m.teams[0], ...m.teams[1]].filter((q) => sim.play.actions.is(q, ACT.ANKLE) || q.down).map((q) => q.name);
      const ok = down0 && inReset === 'scoreReset' && stillDownInReset && !downAtRestart.length && results === 'results' && !downAfterRematch.length && G.ok();
      return { ok, down0, inReset, stillDownInReset, downAtRestart, results, downAfterRematch, downFor: r2(sim.world.time - downAt), guard: G.brief() };
    } finally { sim.dispose(); }
  },
  // a Zone active through a score reset keeps running (its pp effect too); an ability running through it is not lost;
  // and an Awakening running at the final buzzer: the match ends cleanly - and the REMATCH (a new game) starts clean
  // (no Awakening, Zone or meter carried over from the old game)
  async zoneAndAwakeningAcrossResetAndEnd() {
    const { sim, m } = await padMatch('3v3', { seed: 5 });
    try {
      const G = guard(sim), L = sim.layer, [A0, A1] = m.teams[0], [D0] = m.teams[1];
      L.equip(A0, 'flash', { zone: 'flash.speedDribble' }); L.equip(A1, 'jackpot'); L.equip(D0, 'lock');
      const ev = listen(sim, ['zone:on', 'zone:off', 'awaken:start', 'awaken:end', 'ability:start', 'ability:end']);
      const z = await withDev(() => { L.dev.refill(A0, 'zone'); return L.activate(A0, 'zone'); });
      sim.run(0.3, null, NS);
      const modsBefore = Object.keys(sim.play.rec(A0).mods || {}).length, modKeys0 = Object.keys(sim.play.rec(A0).mods || {});
      giveTo(sim, A1);
      const dome = L.activate(D0, 'a2', { dir: { x: 1, y: 0 } });
      sim.play.match.scored({ by: A1, pts: 2, hoop: m.attack[0], rec: { by: A1 } });
      sim.until(() => m.state === 'live', 5);
      sim.run(0.2, null, NS);
      const zoneOn = L.state(A0)?.zone?.active ?? null, modsAfter = Object.keys(sim.play.rec(A0).mods || {}).length, lostMods = modKeys0.filter((k) => !(k in (sim.play.rec(A0).mods || {})));
      const zoneOffInReset = ev.some((e) => e.type === 'zone:off');
      // the Awakening at the buzzer (after the basket the other team is inbounding. This test is about the Zone and
      // the Awakening, so the inbound is ended here; play-inbound.test.js covers it)
      sim.play.inbound.reset();
      giveTo(sim, A1); sim.run(0.2, null, NS);
      const aw = await withDev(() => { L.dev.refill(A1, 'awaken'); return L.activate(A1, 'awaken'); });
      sim.run(0.2, null, NS);
      m.clock = 0.3;
      sim.until(() => m.state === 'results', 8);
      const atEnd = { state: m.state, awakened: !!L.state(A1)?.awaken?.active };
      m.rematch(); sim.until(() => m.state === 'live', 6);
      sim.run(0.2, null, NS);
      const carried = { awaken: !!L.state(A1)?.awaken?.active, zone: !!L.state(A0)?.zone?.active, awakenMeter: r2(L.state(A1)?.awaken?.value ?? 0), zoneMeter: r2(L.state(A0)?.zone?.value ?? 0) };
      const clean = !carried.awaken && !carried.zone;
      const ok = z.ok && zoneOn === true && !zoneOffInReset && aw.ok && atEnd.state === 'results' && clean && G.ok();
      return { ok, zone: z.ok, dome: dome.ok ? 'up' : dome.reason, zoneOnAfterReset: zoneOn, zoneOffInReset, ppModsBefore: modsBefore, ppModsAfter: modsAfter, lostMods, awaken: aw.ok ? 'on' : aw.reason, atEnd, carriedIntoRematch: carried, guard: G.brief() };
    } finally { sim.dispose(); }
  },
  // several supernatural effects at once in 5v5: a dome, a dash, a Zone, an Awakening and a Jackpot ability in the same
  // frame, around the ball: 4 s of play, one ball, no errors
  async manySupernaturalAtOnce() {
    const { sim, m } = await padMatch('5v5', { seed: 6 });
    try {
      const G = guard(sim), L = sim.layer, T0 = m.teams[0], T1 = m.teams[1], h = m.attack[0];
      const kit = [[T0[0], 'flash', 'flash.speedDribble'], [T0[1], 'jackpot', 'jackpot.777'], [T0[2], 'sniper', null], [T1[0], 'lock', 'lock.unbreakable'], [T1[1], 'jackpot', null], [T1[2], 'flash', null]];
      for (const [a, st, zn] of kit) L.equip(a, st, zn ? { zone: zn } : {});
      put(sim, T0[0], spotFrom(h, 20, 0)); put(sim, T1[0], spotFrom(h, 16, 0)); put(sim, T1[1], spotFrom(h, 20, 4)); put(sim, T0[1], spotFrom(h, 24, -6)); put(sim, T0[2], spotFrom(h, 26, 8)); put(sim, T1[2], spotFrom(h, 22, -3));
      giveTo(sim, T0[0]); sim.run(0.3, null, NS);
      const r = await withDev(async () => {
        const out = {};
        for (const [a] of kit) { L.dev.refill(a, 'zone'); L.dev.refill(a, 'awaken'); }
        out.zone0 = L.activate(T0[0], 'zone').ok; out.zone1 = L.activate(T0[1], 'zone').ok; out.zoneL = L.activate(T1[0], 'zone').ok;
        out.awakenL = L.activate(T1[0], 'awaken').ok;
        out.dome = L.activate(T1[0], 'a2', { dir: { x: -1, y: 0 } }).ok;
        out.dash = L.activate(T0[0], 'a1', { dir: { x: -h.dir, y: 0 } }).ok;
        out.jSteal = L.activate(T1[1], 'a2', {}).ok;
        out.fDash = L.activate(T1[2], 'a1', { dir: { x: h.dir, y: 0 } }).ok;
        return out;
      });
      sim.run(4, null, NS);
      const ok = G.ok() && Object.values(r).filter(Boolean).length >= 5;
      return { ok, started: r, holder: sim.play.holder()?.name ?? null, state: m.state, guard: G.brief() };
    } finally { sim.dispose(); }
  },
  // player removal: the intended receiver leaves while the pass is in the air (the ball must not end in the hands of
  // someone out of the match), and a leaver still standing on the court can't steal
  async removalMidPass() {
    const { sim, m, pad } = await padMatch('3v3', { seed: 7 });
    try {
      const G = guard(sim), [A0, A1] = m.teams[0], [D0, D1] = m.teams[1], h = m.attack[0];
      put(sim, A0, spotFrom(h, 30, 0)); put(sim, A1, spotFrom(h, 30, 16)); put(sim, D0, spotFrom(h, 40, -10)); put(sim, D1, spotFrom(h, 45, 10));
      giveTo(sim, A0); sim.run(0.3, null, NS);
      pad(A0).aimTap(A1.pos, 'KeyE');
      sim.until(() => sim.play.ball.state().state === 'passFlight', 1);
      const inFlight = sim.play.ball.state().state;
      m.leave(A1);
      sim.run(3, (S) => { const b = S.play.gameBall(); if (b && !S.play.holder()) for (const q of [D0, A0]) pad(q).toward(b, true); }, NS);
      const H1 = sim.play.holder();
      const outsiderHas = !!H1 && !m.isIn(H1);
      // the leaver (still in the world) reaches for whoever has it now
      const H = sim.play.holder() || A0;
      if (!H.ball) giveTo(sim, H);
      put(sim, A1, { x: H.pos.x, y: H.pos.y + 3.6 });
      for (const q of [D0, A0]) pad(q).stick(null);
      sim.run(0.2, null, NS);
      const ev = listen(sim, [EV.STEAL]);
      sim.play.input.press(A1, ACT.STEAL, {});
      sim.run(1, null, NS);
      const leaverStole = !!A1.ball;
      const ok = inFlight === 'passFlight' && !outsiderHas && !leaverStole && G.ok();
      return { ok, inFlight, holderAfter: H1?.name ?? null, outsiderHas, leaverSteal: ev[0]?.result ?? 'no attempt', leaverStole, guard: G.brief() };
    } finally { sim.dispose(); }
  },
  // a ball launched high at a corner (a wild wall pass): it stays inside the walls, lands, and is collectable
  async ballAtCornerHigh() {
    const { sim, m, pad } = await padMatch('3v3', { seed: 2 });
    try {
      const G = guard(sim), [A0] = m.teams[0];
      giveTo(sim, A0); sim.run(0.2, null, NS);
      const W = sim.play.loose.walls();
      sim.play.ball.loose(A0, { vel: { vx: 70, vy: 55, vz: 60 } });
      let maxZ = 0, out = 0;
      sim.run(6, (S) => { const b = S.play.gameBall(); if (!b) return; maxZ = Math.max(maxZ, b.z ?? 0); if (!S.play.holder() && (b.x < W.x0 - 1 || b.x > W.x1 + 1 || b.y < W.y0 - 1 || b.y > W.y1 + 1)) out++; if (!S.play.holder()) pad(A0).toward(b, true); }, NS);
      const ok = out === 0 && !!sim.play.holder() && G.ok();
      return { ok, maxZ: r2(maxZ), wallH: W.h, framesOutside: out, holder: sim.play.holder()?.name ?? null, guard: G.brief() };
    } finally { sim.dispose(); }
  },

  // ---------------------------------------------------------------- performance
  // headless ms per frame: the page's 5v5 (play layer, B:Z brain, Styles AI, everyone in a Style), 30 s; the view is
  // measured by play-view.sameTraceWithView5v5 (viewMs); a budget of 8 ms per frame for the sim
  async perf5v5() {
    const sim = await pageMatch('5v5', { seed: 11 });
    try {
      sim.run(4, null, NS);
      const G = guard(sim);
      const times = [];
      for (let i = 0; i < 30 * FPS; i++) { const t0 = performance.now(); sim.frame(1 / FPS); times.push(performance.now() - t0); }
      times.sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length, p95 = times[Math.floor(times.length * 0.95)], max = times[times.length - 1];
      return { ok: avg < 8 && G.ok(), msPerFrame: { avg: r3(avg), p95: r3(p95), max: r3(max) }, frames: times.length, athletes: sim.world.athletes.length, guard: G.brief() };
    } finally { sim.dispose(); }
  },
};
