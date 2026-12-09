// The Basketball: Zero brain (A9; directive 07 §27 situations 1-10, §28; docs/anime/play-ai.md):
// each of the ten mind-game situations staged with the brain on one side and a scripted athlete on the other; the
// difficulty ordering (fewer premature steals, fewer bites on fakes as it rises); AI-vs-AI 1v1, 3v3 and 5v5 matches
// with the ball's integrity checked every frame; the loose-ball chase (between the baseline and the wall);
// determinism; and a guard that the brain never reads anyone's hidden state.
//   node tools/anime-test.mjs play-ai
import { makeSim } from './harness.js';
import { ACT, INPUT, EV, PROT, PROT_KIND } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P, validate, entry, keys } from '../parity/index.js';
import { createPlayAI } from '../ai/play/brain.js';
import { levelOf } from '../ai/play/difficulty.js';
import { createStylesAI } from '../ai/index.js';
import { registerAbility } from '../core/ability.js';
import { registerStyle } from '../core/style.js';
import { FreeBall } from '../../hoop.js';
import { COURT } from '../../config.js';

const NS = { stopAtOver: false };
const H0 = { x: COURT.x + 5.25, y: COURT.y + COURT.h / 2 };          // the left hoop (dir +1): staged plays attack it
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const errs = (sim) => sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`);
const integ = (sim) => sim.play.integrity.twoHolders === 0 && sim.play.errors.length === 0;

// a practice sim without 'you' (removed), the play layer on, and the brain set up
async function stage({ seed = 5, difficulty = 'normal', styles = false } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
  sim.you.ball = null; sim.world.remove(sim.you);
  let stylesAI = null;
  if (styles) stylesAI = createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => null, isHuman: () => false, seed, hooks: sim.hooks, autoLoad: false });
  const ai = createPlayAI(sim.play, { difficulty, seed, styles: stylesAI });
  const dispose0 = sim.dispose;
  sim.dispose = () => { ai.dispose(); stylesAI?.dispose(); dispose0(); };
  sim.ai = ai;
  return sim;
}
async function withStage(opts, fn) { const sim = await stage(opts); try { return await fn(sim, sim.ai); } finally { sim.dispose(); } }
// an athlete on team `team`; brain: 'ai' (the B:Z brain, with `diff`), 'idle', or a script fn(t, p, sim) -> input
function put(sim, { name, x, y, team, brain = 'idle', ball = false, diff = undefined, slot = 0 }) {
  const fn = typeof brain === 'function' ? brain : null;
  const a = sim.add({ name, x, y, ball, brain: fn ? (t, p) => fn(t, p, sim) || {} : 'idle' });
  a.animeTeam = team;
  if (brain === 'ai') sim.ai.attach(a, { team, slot, difficulty: diff ?? sim.ai.difficulty });
  return a;
}
function listen(sim) {
  const got = [];
  for (const ty of [EV.STEAL, EV.BLOCK, EV.ANKLE, EV.FAKE, EV.ACT_START, SHOOT_EV.RELEASE, 'play:pass.intercept', 'play:pass.catch'])
    sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e }));
  return got;
}
const ofType = (ev, ty, who = null) => ev.filter((e) => e.type === ty && (!who || e.who === who));
const starts = (ev, act, who = null) => ev.filter((e) => e.type === EV.ACT_START && e.act === act && (!who || e.who === who));
// a scripted press, the way a human's keys arrive (play.input.press)
const press = (sim, p, a, args = {}) => sim.play.input.press(p, a, args);
const toward = (p, T, k = 1) => { const dx = T.x - p.pos.x, dy = T.y - p.pos.y, d = Math.hypot(dx, dy); return d < 0.6 ? { x: 0, y: 0 } : { x: (dx / d) * k, y: (dy / d) * k }; };

// the handler has had the ball a while (no catch reflex), standing; then the defender is set 3.4 ft in front of him
function setAfterCatch(sim, h, d) {
  const brain = h.ctrl; h.ctrl = null;
  sim.run(0.8, null, NS);
  h.ctrl = brain;
  Object.assign(brain.mem, { had: true, gotT: sim.play.now() - 5, catchDone: true });
  h.pos.x = H0.x + 17; h.pos.y = H0.y; h.vel.x = h.vel.y = 0;
  d.pos.x = H0.x + 13.6; d.pos.y = H0.y; d.vel.x = d.vel.y = 0;
  sim.play.dribble.set(h, P('dribble.charges'));
}

// one AI-vs-AI match of `mode` for `secs`: every frame one ball / one holder; the per-minute stats
async function aiMatch(mode, { seed = 3, secs = 60, difficulty = 'normal' } = {}) {
  return withStage({ seed, difficulty }, async (sim, ai) => {
    sim.world.add(sim.you, null);                                     // (back: the match adopts 'you' as home[0])
    const m = sim.play.match.start({ mode, sim, brainFor: (a, info) => ai.brainFor(a, info) });
    sim.match = m;
    ai.attach(sim.you, { team: 0, slot: 0 });
    const c = { steals: 0, ankles: 0, blocks: 0, passes: 0, intercepts: 0, shots: 0, whiffs: 0 };
    const bus = sim.layer.bus;
    bus.on(EV.STEAL, (e) => { if (e.result === 'steal') c.steals++; if (e.result === 'whiff') c.whiffs++; });
    bus.on(EV.ANKLE, (e) => { if (e.state === 'down') c.ankles++; });
    bus.on(EV.BLOCK, () => c.blocks++);
    bus.on(EV.ACT_COMMIT, (e) => { if (e.act === ACT.PASS) c.passes++; });
    bus.on('play:pass.intercept', () => c.intercepts++);
    bus.on(SHOOT_EV.RELEASE, () => c.shots++);
    let bad = 0, poss = 0, last = null, freeT = 0, maxFree = 0, h = 0x811c9dc5 >>> 0;
    const mix = (v) => { h ^= (Math.round(v * 1e3) | 0); h = Math.imul(h, 0x01000193) >>> 0; };
    sim.run(secs, (s) => {
      const holders = s.world.athletes.filter((a) => a.ball);
      const free = s.balls.filter((b) => m.ownsBall(b) && !b.heldBy).length;
      if (holders.length > 1 || holders.length + free > 1) bad++;
      const H = holders[0], k = H ? m.teamOf(H) : null;
      if (k != null && k !== last) { poss++; last = k; }
      if (!H && m.state === 'live') { freeT += 1 / 60; maxFree = Math.max(maxFree, freeT); } else freeT = 0;
      for (const a of s.world.athletes) { mix(a.pos.x); mix(a.pos.y); mix(a.ball ? 1 : 0); }
    }, NS);
    const min = secs / 60, per = (v) => +(v / min).toFixed(1);
    const st = { score: [...m.score], points: m.score[0] + m.score[1], poss, perMin: { points: per(m.score[0] + m.score[1]), poss: per(poss), steals: per(c.steals), ankles: per(c.ankles), blocks: per(c.blocks), passes: per(c.passes), shots: per(c.shots), intercepts: per(c.intercepts) }, c, maxFreeBall: +maxFree.toFixed(2), wallPasses: ai.stats.wallPasses };
    return { st, bad, integrity: { ...sim.play.integrity }, errors: errs(sim), hash: h.toString(16), m };
  });
}

// ---------------------------------------------------------------- the test Style for situation 8 (an evasive ability)
let PLAY = null;
registerAbility({
  id: 'aitest.evade', name: 'AI TEST EVADE', kind: 'base', cooldown: 6,
  requires: { ball: 'own' }, target: { kind: 'direction' },
  phases: [['active', 0.5], ['recovery', 0.1]], commitAt: 'active', resolveAt: { phase: 'active', at: 0 },
  enter: {
    active(ctx) {
      PLAY?.actions.occupy(ctx.p, 'aitest.evade', { phases: [['active', 0.5]], protect: [{ cat: PROT.STEAL, kind: PROT_KIND.DRIBBLE, phase: 'active' }], force: true });
      const r = ctx.engine.drive(ctx.p, { dir: ctx.target.dir, speed: 22, dur: 0.35 }); ctx.data.drive = r.ok ? r.handle : null;
    },
  },
  end(ctx) { ctx.data.drive?.stop('ability end'); PLAY?.actions.release(ctx.p, 'aitest.evade'); },
});
registerStyle({ id: 'aitest', name: 'AI TEST', title: 'play-ai test', rarity: 'common', hidden: true, palette: { main: '#888', awaken: '#fff', zone: '#aaa' }, slots: { a1: 'aitest.evade' }, zones: [] });

export const tests = {
  // the AI parity rows: tagged, sourced; difficulty tables ordered; nothing that reads like an immunity or a speed
  parity() {
    const ks = keys('ai.');
    const bad = ks.filter((k) => { const e = entry(k); return !e.ev || (e.ev !== 'provisional' && !e.src); });
    const problems = validate().filter((s) => s.startsWith('ai.'));
    const E = levelOf('easy'), N = levelOf('normal'), H = levelOf('hard');
    const ord = (k, up) => (up ? E[k] <= N[k] && N[k] <= H[k] : E[k] >= N[k] && N[k] >= H[k]);
    const order = { react: ord('react', false), stealRush: ord('stealRush', false), fakeBite: ord('fakeBite', false), protRespect: ord('protRespect', true), anticipate: ord('anticipate', true), conserve: ord('conserve', true), abilityEff: ord('abilityEff', true), laneRead: ord('laneRead', true), posErr: ord('posErr', false) };
    const forbidden = ks.filter((k) => /speed|immun|stamina|invuln|reach|range\b/i.test(k));
    const meta = ['ai.meta.waitThird', 'ai.meta.stealSide', 'ai.meta.laneAtThird', 'ai.meta.fakeBait', 'ai.meta.dunkFront', 'ai.meta.catchDribble'].every((k) => entry(k)?.ev === 'community' && P(k) === true);
    const mid = levelOf(0.5);
    const ok = !bad.length && !problems.length && Object.values(order).every(Boolean) && !forbidden.length && meta && Math.abs(mid.react - N.react) < 1e-9;
    return { ok, keys: ks.length, bad, problems, order, forbidden, meta };
  },

  // §27.1: the catch with a defender rushing at once: the brain dribbles on the catch, the steal lands in the dribble
  // frames, the stealer is ankle-broken, the handler goes on into the space
  async s1RushedCatch() {
    return withStage({ seed: 11 }, async (sim) => {
      const h = put(sim, { name: 'Hand', x: 100, y: 91, team: 0, brain: 'ai', ball: true, diff: { anticipate: 1 } });
      let pressed = false;
      const d = put(sim, { name: 'Rush', x: 96.8, y: 91, team: 1, brain: (t, p, s) => { if (!pressed && t >= 0.02) { pressed = true; s.play.input.setAim(p, { x: h.pos.x, y: h.pos.y }); press(s, p, ACT.STEAL); } return {}; } });
      const ev = listen(sim);
      const x0 = { x: h.pos.x, y: h.pos.y }, rim0 = dist(h.pos, H0);
      sim.run(1.6, null, NS);
      const st = ofType(ev, EV.STEAL, d)[0], dr = starts(ev, ACT.DRIBBLE, h)[0];
      const ankled = ofType(ev, EV.ANKLE).some((e) => e.who === d || e.victim === d) || sim.play.actions.is(d, ACT.ANKLE);
      const kept = !ofType(ev, EV.STEAL).some((e) => e.result === 'steal');
      const ok = !!dr && dr.t < 0.1 && st?.result === 'ankle' && ankled && kept && dist(h.pos, x0) > 5 && integ(sim);
      return { ok, dribbleAt: dr?.t, steal: st?.result, ankled, kept, moved: +dist(h.pos, x0).toFixed(1), rimFrom: +rim0.toFixed(1), rimNow: +dist(h.pos, H0).toFixed(1), errors: errs(sim) };
    });
  },

  // §27.2: the patient defender: a handler who burns his dribbles; the brain never reaches into a window it saw, waits
  // for the third, then steals the unprotected ball
  async s2PatientDefender() {
    return withStage({ seed: 12, difficulty: 'hard' }, async (sim) => {
      const T = [0.5, 1.4, 2.3], dirs = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
      let k = 0;
      const h = put(sim, { name: 'Burner', x: 100, y: 91, team: 0, ball: true, brain: (t, p, s) => { if (k < 3 && t >= T[k]) { press(s, p, ACT.DRIBBLE, { dir: dirs[k] }); k++; } return {}; } });
      const d = put(sim, { name: 'Wait', x: 94, y: 91, team: 1, brain: 'ai' });
      const ev = listen(sim);
      const tries = [];
      sim.layer.bus.on(EV.ACT_START, (e) => { if (e.who === d && e.act === ACT.STEAL) tries.push({ t: +e.t.toFixed(3), charges: sim.play.dribble.charges(h).n, prot: sim.play.protect.has(h, PROT.STEAL) }); });
      sim.run(5, null, NS);
      const res = ofType(ev, EV.STEAL, d).map((e) => e.result);
      const third = starts(ev, ACT.DRIBBLE, h)[2]?.t ?? Infinity;
      const intoProt = tries.filter((x) => x.prot).length, early = tries.filter((x) => x.t < third).length;
      const ok = res.includes('steal') && !res.includes('ankle') && intoProt === 0 && early === 0 && !!tries.find((x) => x.charges === 0) && integ(sim);
      return { ok, tries, results: res, third, holder: sim.play.holder()?.name, errors: errs(sim) };
    });
  },

  // §27.3: the pump fake: a set defender who jumps at any shot motion bites the brain's fake; the brain keeps the ball
  // (i-frames), waits out his block window, then takes the real shot - unblocked
  async s3PumpFake() {
    return withStage({ seed: 13 }, async (sim) => {
      const h = put(sim, { name: 'Faker', x: H0.x + 17, y: H0.y, team: 0, brain: 'ai', ball: true, diff: { shotSel: 1, createSpace: 0 } });
      let seenShot = null;
      const d = put(sim, { name: 'Biter', x: H0.x + 40, y: H0.y + 20, team: 1, brain: (t, p, s) => { if (seenShot != null && s.play.now() - seenShot >= 0.2 && s.play.actions.can(p, ACT.JUMP).ok) { seenShot = null; press(s, p, ACT.JUMP); } return {}; } });
      sim.layer.bus.on(EV.ACT_START, (e) => { if (e.who === h && (e.act === ACT.SHOOT || e.act === ACT.PUMP_FAKE) && seenShot == null) seenShot = e.t; });
      setAfterCatch(sim, h, d);
      const ev = listen(sim);
      sim.run(5, null, NS);                     // (1v1: he sizes his man up first, ai.sizeUp)
      const fake = ofType(ev, EV.FAKE, h)[0], jumps = starts(ev, ACT.JUMP, d), rel = ofType(ev, SHOOT_EV.RELEASE, h)[0];
      const blocked = ofType(ev, EV.BLOCK).length, stolen = ofType(ev, EV.STEAL).some((e) => e.result === 'steal');
      const ok = !!fake && jumps.length >= 1 && jumps[0].t > fake.t - 0.2 && !!rel && rel.t > jumps[0].t && rel.kind === 'jump' && !blocked && !stolen && integ(sim);
      return { ok, fakeAt: fake?.t, jumpAt: jumps.map((j) => +j.t.toFixed(3)), releaseAt: rel?.t, kind: rel?.kind, blocked, errors: errs(sim) };
    });
  },

  // §27.4: the fadeaway counter: a set defender who doesn't bite; the brain fades away from him, and the release is
  // really somewhere else (separation, not immunity); his late jump at the old spot blocks nothing
  async s4Fadeaway() {
    return withStage({ seed: 14 }, async (sim) => {
      const h = put(sim, { name: 'Fader', x: H0.x + 17, y: H0.y, team: 0, brain: 'ai', ball: true, diff: { shotSel: 1, createSpace: 0 } });
      let rise = null;
      const d = put(sim, { name: 'Stand', x: H0.x + 40, y: H0.y + 20, team: 1, brain: (t, p, s) => { if (rise != null && s.play.now() - rise >= 0.05 && s.play.actions.can(p, ACT.JUMP).ok) { rise = null; press(s, p, ACT.JUMP); } return {}; } });
      // (separation is measured from where the real shot was pressed: the handler may move before it)
      let x0 = null;
      sim.layer.bus.on(EV.ACT_PHASE, (e) => { if (e.who === h && e.act === ACT.SHOOT && e.phase === 'rise') rise = e.t; });
      sim.layer.bus.on(EV.ACT_START, (e) => { if (e.who === h && e.act === ACT.SHOOT) x0 = { x: h.pos.x, y: h.pos.y }; });
      setAfterCatch(sim, h, d);
      const ev = listen(sim);
      const d0 = { x: d.pos.x, y: d.pos.y };
      sim.run(5, null, NS);
      const rel = ofType(ev, SHOOT_EV.RELEASE, h)[0], fake = ofType(ev, EV.FAKE, h)[0];
      const from = rel?.rec?.from, sep0 = x0 ? dist(x0, d0) : 0, sep1 = from ? dist(from, d0) : 0;
      const ok = !!rel && rel.kind === 'fade' && sep1 - sep0 > 3 && !ofType(ev, EV.BLOCK).length && integ(sim);
      return { ok, faked: !!fake, kind: rel?.kind, fade: rel?.fade, sepBefore: +sep0.toFixed(1), sepAtRelease: +sep1.toFixed(1), last: sim.ai.debug(h)?.last, acts: ev.filter((e) => e.type === EV.ACT_START && e.who === h).map((e) => `${e.act}@${e.t.toFixed(2)}`), errors: errs(sim) };
    });
  },

  // §27.5: no dribbles left, two defenders closing: the brain passes to the open teammate, who catches with his own
  // full bar (charges are per player: the fresh opportunity)
  async s5ExhaustedPass() {
    return withStage({ seed: 15 }, async (sim) => {
      const h = put(sim, { name: 'Empty', x: 110, y: 91, team: 0, brain: 'ai', ball: true });
      sim.play.dribble.set(h, 0);
      const mate = put(sim, { name: 'Open', x: 127, y: 102, team: 0, brain: 'idle' });
      const chase = (t, p) => ({ dir: toward(p, h.pos), sprint: true });
      put(sim, { name: 'D1', x: 104.5, y: 87, team: 1, brain: chase });
      put(sim, { name: 'D2', x: 104.5, y: 95, team: 1, brain: chase });
      const ev = listen(sim);
      sim.run(2.5, null, NS);
      const pass = starts(ev, ACT.PASS, h)[0];
      const ok = !!pass && pass.t < 1.5 && mate.ball && sim.play.dribble.charges(mate).n === P('dribble.charges') && integ(sim);
      return { ok, passAt: pass?.t, mateHas: !!mate.ball, mateCharges: sim.play.dribble.charges(mate).n, why: sim.ai.brains.get(h)?.last?.why, errors: errs(sim) };
    });
  },

  // §27.6: the passing lane: the handler burns his third dribble under pressure, the brain (guarding the receiver)
  // steps into the lane, sees the pass leave and jumps it: an interception, and his team has the ball
  async s6LaneInterception() {
    return withStage({ seed: 16, difficulty: 'hard' }, async (sim) => {
      const T = [0.3, 1.2, 2.1], dirs = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
      let k = 0, passed = false;
      const R = { x: 0, y: 0 };
      const h = put(sim, { name: 'Pass', x: 110, y: 91, team: 0, ball: true, brain: (t, p, s) => {
        if (k < 3 && t >= T[k]) { press(s, p, ACT.DRIBBLE, { dir: dirs[k] }); k++; }
        if (!passed && t >= 3.2) { passed = true; s.play.input.setAim(p, rec.pos); press(s, p, ACT.PASS, { to: rec }); }
        return {};
      } });
      const rec = put(sim, { name: 'Recv', x: 78, y: 82, team: 0, brain: 'idle' });
      Object.assign(R, rec.pos);
      put(sim, { name: 'Press', x: 106.5, y: 91, team: 1, brain: (t, p) => ({ dir: dist(p.pos, h.pos) > 3 ? toward(p, h.pos) : { x: 0, y: 0 } }) });
      const lane = put(sim, { name: 'Lane', x: 84, y: 88, team: 1, brain: 'ai', diff: { base: 'hard', laneRead: 1 } });
      const ev = listen(sim);
      sim.run(4.5, null, NS);
      const icp = ofType(ev, 'play:pass.intercept'), jumped = starts(ev, ACT.JUMP, lane);
      const ok = (icp.some((e) => e.who === lane || e.by === lane) || lane.ball) && jumped.length >= 1 && !rec.ball && integ(sim);
      return { ok, intercepts: icp.map((e) => e.who?.name || e.by?.name), laneHas: !!lane.ball, holder: sim.play.holder()?.name, jumped: jumped.map((j) => +j.t.toFixed(2)), lanePos: { x: +lane.pos.x.toFixed(1), y: +lane.pos.y.toFixed(1) }, errors: errs(sim) };
    });
  },

  // §27.7: dunk versus block: a driver starts a dunk; the brain (beside the rim) gets in front and jumps on the
  // gather: a front block, the ball loose, no score
  async s7DunkBlock() {
    return withStage({ seed: 17 }, async (sim) => {
      let dunked = false;
      const a = put(sim, { name: 'Driver', x: H0.x + 24, y: H0.y + 2, team: 0, ball: true, brain: (t, p, s) => {
        if (!dunked && s.play.finish.kind(p) === 'dunk' && dist(p.pos, H0) < 12) { dunked = true; press(s, p, ACT.DUNK); }
        return dunked ? {} : { dir: toward(p, H0), sprint: true };
      } });
      const d = put(sim, { name: 'Rim', x: H0.x + 3, y: H0.y + 7, team: 1, brain: 'ai' });
      const ev = listen(sim);
      sim.run(3, null, NS);
      const bl = ofType(ev, EV.BLOCK)[0], j = starts(ev, ACT.JUMP, d)[0], dk = starts(ev, ACT.DUNK, a)[0];
      const ok = !!dk && !!j && !!bl && (bl.who === d) && bl.kind === 'dunk' && bl.side !== 'rear' && !sim.play.shoot.scored && integ(sim);
      return { ok, dunkAt: dk?.t, jumpAt: j?.t, block: bl ? { kind: bl.kind, side: bl.side, outcome: bl.outcome } : null, scored: sim.play.shoot.scored, errors: errs(sim) };
    });
  },

  // §27.8: no dribbles left, a defender coming for the easy steal: the brain asks the Styles AI for its evasive
  // ability; its protection beats the steal (the stealer is ankle-broken) and the handler keeps the ball
  async s8AbilityAfterDribbles() {
    return withStage({ seed: 18, styles: true }, async (sim) => {
      PLAY = sim.play;
      const h = put(sim, { name: 'Styled', x: 112, y: 91, team: 0, brain: 'ai', ball: true, diff: { abilityEff: 1 } });
      sim.layer.equip(h, 'aitest');
      sim.play.dribble.set(h, 0);
      let pressed = false;
      const d = put(sim, { name: 'Easy', x: 102, y: 92, team: 1, brain: (t, p, s) => {
        const dd = dist(p.pos, h.pos);
        if (!pressed && dd < 4.2) { pressed = true; s.play.input.setAim(p, { x: h.pos.x, y: h.pos.y }); press(s, p, ACT.STEAL); }
        return pressed ? {} : { dir: toward(p, h.pos), sprint: true };
      } });
      const ev = listen(sim);
      sim.run(2.5, null, NS);
      PLAY = null;
      const urged = sim.ai.styles.decisions.filter((x) => x.urged && x.id === 'aitest.evade');
      const st = ofType(ev, EV.STEAL, d)[0];
      const ok = urged.length >= 1 && sim.ai.stats.urges >= 1 && st && st.result !== 'steal' && h.ball && integ(sim);
      return { ok, urged: urged.map((x) => x.t), steal: st?.result, kept: !!h.ball, why: sim.ai.brains.get(h)?.last?.why, errors: errs(sim) };
    });
  },

  // §27.9: coordinated defense: two brains on a handler who dribbles whenever one closes in. The first pressures, the
  // second waits for the window to end; the dribbles run out and one of them takes it - nobody reached into a window
  async s9Coordinated() {
    return withStage({ seed: 19, difficulty: 'hard' }, async (sim) => {
      let lastD = -9;
      const h = put(sim, { name: 'Jittery', x: 110, y: 91, team: 0, ball: true, brain: (t, p, s) => {
        const near = s.world.athletes.some((q) => q.animeTeam === 1 && dist(q.pos, p.pos) < 5);
        if (near && t - lastD > 0.9 && s.play.dribble.charges(p).n > 0) { lastD = t; press(s, p, ACT.DRIBBLE, { dir: { x: 1, y: 0 } }); }
        return {};
      } });
      const a = put(sim, { name: 'First', x: 102, y: 88, team: 1, brain: 'ai', slot: 0 });
      const b = put(sim, { name: 'Second', x: 102, y: 95, team: 1, brain: 'ai', slot: 1 });
      const ev = listen(sim);
      const tries = [];
      sim.layer.bus.on(EV.ACT_START, (e) => { if ((e.who === a || e.who === b) && e.act === ACT.STEAL) tries.push({ who: e.who.name, t: +e.t.toFixed(2), prot: sim.play.protect.has(h, PROT.STEAL), charges: sim.play.dribble.charges(h).n }); });
      let got = null;
      sim.run(8, (s) => { if (!got && (a.ball || b.ball)) { got = { who: a.ball ? 'First' : 'Second', t: +s.world.time.toFixed(2) }; return false; } }, NS);
      const res = ofType(ev, EV.STEAL).map((e) => `${e.who.name}:${e.result}`);
      const ok = !!got && !res.some((r) => r.endsWith('ankle')) && tries.every((x) => !x.prot) && integ(sim);
      return { ok, got, tries, results: res, roles: [sim.ai.brains.get(a)?.role, sim.ai.brains.get(b)?.role], errors: errs(sim) };
    });
  },

  // §27.10: trapped with nothing (no dribbles, no pass, no shot, no ability): off the wall, chase it, recover it
  async s10WallRecovery() {
    return withStage({ seed: 20 }, async (sim) => {
      const h = put(sim, { name: 'Trapped', x: 113, y: 71, team: 0, brain: 'ai', ball: true });
      sim.play.dribble.set(h, 0);
      put(sim, { name: 'T1', x: 113, y: 74.5, team: 1 });
      put(sim, { name: 'T2', x: 116.5, y: 73, team: 1 });
      const ev = listen(sim);
      let off = null, back = null;
      sim.run(5, (s) => { if (!off && !h.ball) off = s.world.time; if (off && !back && h.ball) { back = s.world.time; return false; } }, NS);
      const shot = starts(ev, ACT.SHOOT, h)[0];
      const ok = sim.ai.stats.wallPasses >= 1 && !!shot && off != null && back != null && back - off < 4 && integ(sim);
      return { ok, wallPasses: sim.ai.stats.wallPasses, offAt: off, backAt: back, holder: sim.play.holder()?.name, why: sim.ai.brains.get(h)?.last?.why, errors: errs(sim) };
    });
  },

  // difficulty: the same handler (he dribbles only when a defender comes within reach), the same defender spot, many
  // seeds: premature steals (a reach while he still had dribbles, or into a window) fall as the difficulty rises
  async difficultyPremature() {
    const run = async (difficulty) => {
      let prem = 0, tries = 0, ankles = 0;
      for (let seed = 30; seed < 38; seed++) {
        await withStage({ seed, difficulty }, async (sim) => {
          let lastD = -9;
          const h = put(sim, { name: 'Calm', x: 110, y: 91, team: 0, ball: true, brain: (t, p, s) => {
            const q = s.world.athletes.find((x) => x.animeTeam === 1);
            if (q && dist(q.pos, p.pos) < 4.2 && t - lastD > 2.5 && s.play.dribble.charges(p).n > 0) { lastD = t; press(s, p, ACT.DRIBBLE, { dir: { x: 0, y: (seed & 1) ? 1 : -1 } }); }
            return {};
          } });
          const d = put(sim, { name: 'Def', x: 103, y: 91, team: 1, brain: 'ai' });
          sim.layer.bus.on(EV.ACT_START, (e) => { if (e.who === d && e.act === ACT.STEAL) { tries++; if (sim.play.dribble.charges(h).n > 0 || sim.play.protect.has(h, PROT.STEAL)) prem++; } });
          sim.layer.bus.on(EV.STEAL, (e) => { if (e.who === d && e.result === 'ankle') ankles++; });
          sim.run(6, (s) => (d.ball ? false : undefined), NS);
        });
      }
      return { prem, tries, ankles };
    };
    const E = await run('easy'), N = await run('normal'), H = await run('hard');
    const rate = (x) => (x.tries ? x.prem / x.tries : 0);
    for (const x of [E, N, H]) x.rate = +rate(x).toFixed(3);
    const ok = E.rate > N.rate && N.rate > H.rate && E.ankles >= H.ankles && H.tries > 0;
    return { ok, easy: E, normal: N, hard: H };
  },

  // difficulty: one fake per trial from a set handler (a K tap: the shot motion, then the fake); how often the brain
  // jumps at it
  async difficultyFakes() {
    const run = async (difficulty) => {
      let bites = 0, n = 0;
      for (let seed = 40; seed < 52; seed++) {
        await withStage({ seed, difficulty }, async (sim) => {
          const h = put(sim, { name: 'Fk', x: H0.x + 17, y: H0.y, team: 0, ball: true, brain: (t, p, s) => { if (t >= 0.5 && !p.fk) { p.fk = 1; s.play.input.holdFor(p, INPUT.SHOOT, 0.1); press(s, p, ACT.SHOOT); } return {}; } });
          const d = put(sim, { name: 'Bd', x: H0.x + 13.6, y: H0.y, team: 1, brain: 'ai' });
          let jumped = false, faked = false, reached = false;
          sim.layer.bus.on(EV.FAKE, (e) => { if (e.who === h) faked = true; });
          sim.layer.bus.on(EV.ACT_START, (e) => { if (e.who === d && e.act === ACT.JUMP) jumped = true; if (e.who === d && e.act === ACT.STEAL && !faked) reached = true; });
          sim.run(1.6, null, NS);
          // (a defender who reached before the fake was busy, not fooled or not: only free defenders count)
          if (faked && !reached) { n++; if (jumped) bites++; }
        });
      }
      return { bites, n };
    };
    // (a trial where the defender took the ball before the fake doesn't count: rates over the fakes made)
    const E = await run('easy'), N = await run('normal'), H = await run('hard');
    for (const x of [E, N, H]) x.rate = +(x.n ? x.bites / x.n : 0).toFixed(3);
    const ok = E.n >= 4 && N.n >= 6 && H.n >= 6 && E.rate > N.rate && N.rate > H.rate;
    return { ok, easy: E, normal: N, hard: H };
  },

  // a loose ball between the baseline and the wall (A6's report: 15 s with nobody chasing): in a live 3v3 it is
  // collected quickly, and no more than parity ai.chasers per team chase it
  async looseBallChase() {
    return withStage({ seed: 21 }, async (sim, ai) => {
      sim.world.add(sim.you, null);
      const m = sim.play.match.start({ mode: '3v3', sim, brainFor: (a, info) => ai.brainFor(a, info) });
      sim.match = m;
      ai.attach(sim.you, { team: 0, slot: 0 });
      sim.until(() => m.state === 'live', 6);
      sim.run(0.5, null, NS);
      m.clearBalls();
      const W = sim.play.loose.walls();
      const b = new FreeBall(COURT.x - 2, COURT.y + 12, 0.4, 0, 0, 0);
      sim.balls.push(b);
      let t = null, maxChasers = 0, crowd = 0;
      const t0 = sim.world.time;
      sim.run(6, (s) => {
        const per = new Map();
        for (const q of ai.coach.chasers) per.set(q.animeTeam, (per.get(q.animeTeam) || 0) + 1);
        maxChasers = Math.max(maxChasers, ...per.values(), 0);
        crowd = Math.max(crowd, s.world.athletes.filter((q) => Math.hypot(q.pos.x - b.x, q.pos.y - b.y) < 8).length);
        if (s.play.holder()) { t = s.world.time - t0; return false; }
      }, NS);
      const ok = t != null && t < 4 && maxChasers <= P('ai.chasers') && crowd <= 2 * P('ai.chasers') + 1 && integ(sim);
      return { ok, collectedAfter: t == null ? null : +t.toFixed(2), maxChasersPerTeam: maxChasers, crowdNearBall: crowd, wall: W.x0, ball: { x: b.x, y: b.y }, holder: sim.play.holder()?.name, errors: errs(sim) };
    });
  },

  // AI-vs-AI full matches: both sides score, possessions keep flowing, one ball / one holder every frame
  async match1v1() {
    const r = await aiMatch('1v1', { seed: 3, secs: 90 });
    const ok = r.bad === 0 && r.integrity.twoHolders === 0 && !r.errors.length && r.st.score[0] > 0 && r.st.score[1] > 0 && r.st.poss >= 8 && r.st.maxFreeBall < 6;
    return { ok, ...r.st, bad: r.bad, errors: r.errors };
  },
  async match3v3() {
    const r = await aiMatch('3v3', { seed: 4, secs: 90 });
    const ok = r.bad === 0 && r.integrity.twoHolders === 0 && !r.errors.length && r.st.score[0] > 0 && r.st.score[1] > 0 && r.st.poss >= 10 && r.st.maxFreeBall < 6;
    return { ok, ...r.st, bad: r.bad, errors: r.errors };
  },
  async match5v5() {
    const r = await aiMatch('5v5', { seed: 5, secs: 120 });
    const ok = r.bad === 0 && r.integrity.twoHolders === 0 && !r.errors.length && r.st.score[0] > 0 && r.st.score[1] > 0 && r.st.poss >= 15 && r.st.c.passes > 0 && r.st.maxFreeBall < 6;
    return { ok, ...r.st, bad: r.bad, errors: r.errors };
  },

  // the same seed twice: the same game
  async deterministic() {
    const a = await aiMatch('5v5', { seed: 6, secs: 20 }), b = await aiMatch('5v5', { seed: 6, secs: 20 });
    const ok = a.hash === b.hash && JSON.stringify(a.st) === JSON.stringify(b.st) && a.bad === 0;
    return { ok, a: a.hash, b: b.hash, score: a.st.score };
  },

  // the brain never reads hidden state: opponents' charges, cooldowns, held keys, buffers, aims, their engine input
  // (presses are exempt: the action runtime checks the presser's own eligibility). 5v5, 15 s.
  async hiddenStateGuard() {
    return withStage({ seed: 7 }, async (sim, ai) => {
      sim.world.add(sim.you, null);
      const m = sim.play.match.start({ mode: '5v5', sim, brainFor: (a, info) => ai.brainFor(a, info) });
      sim.match = m;
      ai.attach(sim.you, { team: 0, slot: 0 });
      const HIDDEN = new Set(['charges', 'cds', 'buf', 'held', 'holdUntil', 'released', 'aimSet', 'mouse', 'chord']);
      let cur = null; const reads = [];
      const wrapRec = (q) => {
        if (!q.play || q.play.__guard) return;
        const raw = q.play;
        q.play = new Proxy(raw, { get(o, k) { if (k === '__guard') return true; if (cur && cur.p !== q && !sim.play.engine.sameTeam(cur.p, q) && HIDDEN.has(k)) reads.push(`${cur.p.name} read ${q.name}.${String(k)}`); return o[k]; } });
      };
      const fi = sim.world.frameInputs, get0 = fi.get.bind(fi);
      fi.get = (q) => { if (cur && q !== cur.p && !sim.play.engine.sameTeam(cur.p, q)) reads.push(`${cur.p.name} read ${q.name}'s input`); return get0(q); };
      for (const B of ai.brains.values()) {
        const read0 = B.read.bind(B), press0 = B.press.bind(B), can0 = B.can.bind(B);
        B.read = (...a) => { cur = B; try { return read0(...a); } finally { cur = null; } };
        B.press = (...a) => { const c = cur; cur = null; try { return press0(...a); } finally { cur = c; } };
        B.can = (...a) => { const c = cur; cur = null; try { return can0(...a); } finally { cur = c; } };
      }
      sim.run(15, (s) => { for (const q of s.world.athletes) wrapRec(q); }, NS);
      fi.get = get0;
      const ok = reads.length === 0 && integ(sim) && ai.stats.decisions > 100;
      return { ok, reads: [...new Set(reads)].slice(0, 8), decisions: ai.stats.decisions, errors: errs(sim) };
    });
  },
};
