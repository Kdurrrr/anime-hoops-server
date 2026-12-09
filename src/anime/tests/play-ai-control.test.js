// Control authority for the multiplayer AI (A05, directive 09 §9-11, §31; docs/anime/ai-control.md): attach and detach
// at any tick, exactly one input authority per athlete, team sizes that change mid-match, the AI as a team-mate of
// humans (calls for the ball, free passes), the 'recovery' controller and mixed / uneven teams.
//   node tools/anime-test.mjs play-ai-control
//
// "Human" seats are scripted pads (play-qa.test.js makePad): keys through play.input.setHuman and a stick through the
// athlete's controller - exactly what a person's input frames do on a replica. The roster (Agent 04's play/roster.js)
// isn't in this tree: seats are swapped here the way its adapter would (ai.adapter() / ai.attach({ takeover }) and
// ai.detach), and a third player per team is benched with match.leave and brought back with match.join (see
// sizeChangeFormations).
import { makeSim } from './harness.js';
import { pageMatch, makePad, guard } from './play-qa.test.js';
import { ACT, INPUT, EV } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { teleport } from '../play/match.js';
import { P } from '../parity/index.js';
import { createPlayAI, PlayBrain, RECOVERY } from '../ai/play/brain.js';
import { aiBarred } from '../ai/play/authority.js';
import { MP_LEVELS } from '../ai/play/difficulty.js';

const NS = { stopAtOver: false };
const FPS = 60;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const errs = (sim) => [...sim.play.errors.map((e) => `play ${e.where}: ${e.error?.message || e.error}`), ...sim.layer.errors.map((e) => `layer ${e.where}: ${e.error?.message || e.error}`)].slice(0, 6);
// a seeded stream for the test's own choices (never Math.random)
const lcg = (s) => { let x = (s >>> 0) || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };

// ---------------------------------------------------------------- the authority guard
// Counts every play.input call (press, setAim, holdFor, release) made from inside a PlayBrain's read, and every
// layer.activate made from inside a brain or the Styles AI's frame: one that targets an athlete the AI doesn't hold
// the authority over (a human seat, a detached one, another athlete) is a violation. A brain's read returning any
// intent for an athlete it doesn't control is a violation too.
function authorityGuard(sim, ai, stylesAI = null) {
  const I = sim.play.input, L = sim.layer;
  const c = { aiCalls: 0, bad: 0, badIntent: 0, badAbility: 0, abilityCalls: 0, list: [] };
  let ctx = null, sctx = false;
  const note = (what) => { if (c.list.length < 6) c.list.push(`${r3(sim.world.time)} ${what}`); };
  const read0 = PlayBrain.prototype.read;
  PlayBrain.prototype.read = function (p, w, dt) {
    const prev = ctx; ctx = this;
    try {
      const out = read0.call(this, p, w, dt);
      if (!ai.isAI(p) && out && (out.dir?.x || out.dir?.y || out.sprint || out.moves?.length)) { c.badIntent++; note(`intent ${p.name}`); }
      return out;
    } finally { ctx = prev; }
  };
  const offs = [() => { PlayBrain.prototype.read = read0; }];
  for (const name of ['press', 'setAim', 'holdFor', 'release']) {
    const f = I[name];
    I[name] = function (p, ...a) {
      if (ctx) { c.aiCalls++; if (p !== ctx.p || !ai.isAI(p) || I.isHuman(p)) { c.bad++; note(`${name} ${p?.name}`); } }
      return f.call(this, p, ...a);
    };
    offs.push(() => { I[name] = f; });
  }
  if (stylesAI) {
    const f = stylesAI.inputs, g = (...a) => { sctx = true; try { return f(...a); } finally { sctx = false; } };
    const i = sim.hooks.inputs.indexOf(f); if (i >= 0) sim.hooks.inputs[i] = g;
    offs.push(() => { const j = sim.hooks.inputs.indexOf(g); if (j >= 0) sim.hooks.inputs[j] = f; });
  }
  const act0 = L.activate;
  L.activate = function (p, ...a) {
    if (ctx || sctx) { c.abilityCalls++; if (I.isHuman(p) || !ai.isAI(p) || aiBarred(p, L)) { c.badAbility++; note(`ability ${p?.name}`); } }
    return act0.call(this, p, ...a);
  };
  offs.push(() => { L.activate = act0; });
  c.off = () => { for (const o of offs.splice(0).reverse()) o(); };
  c.violations = () => c.bad + c.badIntent + c.badAbility;
  return c;
}

// ---------------------------------------------------------------- seats
// a human seat: the AI lets go (the roster's detach), a pad drives him (keys through play.input, stick through ctrl)
function toHuman(sim, ai, p) {
  ai.detach(p);
  const pad = makePad(sim, p);
  p.ctrl = pad.brain;
  sim.play.input.setHuman(p, pad.source);
  return pad;
}
// back to the AI (a human leaves or drops): his source goes, a brain takes the seat where he is
function toAI(sim, ai, p, opts = {}) {
  sim.play.input.setHuman(p, null);
  return ai.adapter().attach(p, { team: p.playTeam?.team, slot: p.playTeam?.slot, pos: p.playTeam?.pos, ...opts });
}
// a scripted person on a pad: 'idle' (stands), 'basic' (plays plainly: drives and shoots, gets open and calls for it,
// guards the nearest man), 'random' (mashes keys and stick: the fuzz)
function humanBot(sim, p, pad, rnd, kind) {
  let nextT = 0, callT = -9, shotFor = null, gotT = null;
  return () => {
    const t = sim.world.time, play = sim.play;
    if (kind === 'idle') { pad.stick(null); return; }
    if (kind === 'random') {
      if (t < nextT) return;
      nextT = t + 0.12 + rnd() * 0.6;
      const a = rnd() * 6.283;
      pad.stick(rnd() < 0.2 ? null : { x: Math.cos(a), y: Math.sin(a) }, rnd() < 0.3);
      const r = rnd();
      if (r < 0.14) pad.tap('KeyK'); else if (r < 0.24) pad.hold('KeyK', 0.05 + rnd() * 0.6); else if (r < 0.34) pad.tap('KeyE');
      else if (r < 0.4) pad.tap('Space'); else if (r < 0.48) pad.tap('KeyL'); else if (r < 0.52) pad.tap('KeyJ');
      if (rnd() < 0.3) pad.aimAt({ x: p.pos.x + (rnd() - 0.5) * 60, y: p.pos.y + (rnd() - 0.5) * 40 }); else pad.aimAt(null);
      return;
    }
    // 'basic'
    const m = sim.match, hoop = play.attackHoop(p), c = hoop ? rimOf(hoop) : null, h = play.holder();
    if (!c || m?.state !== 'live') { pad.stick(null); return; }
    if (p.ball) {
      gotT ??= t;
      const D = dist(p.pos, c);
      if (play.inbound?.is?.(p)) { if (t - gotT > 1) { pad.aimAt(null); pad.tap('KeyE'); } return; }
      if (D < 22 && t - gotT > 0.5 && shotFor !== gotT) { shotFor = gotT; pad.stick(null); pad.hold('KeyK', 0.4); return; }
      pad.toward(c, false, 4);
      return;
    }
    gotT = null;
    if (h && play.engine.sameTeam(h, p)) {
      const side = p.pos.y >= c.y ? 1 : -1, spot = { x: c.x + hoop.dir * 14, y: c.y + side * 14 };
      pad.toward(spot, false, 1.5);
      if (t - callT > 1.5 && dist(p.pos, h.pos) > 10) { callT = t; pad.tap('KeyE'); }
    } else if (h) {
      const dh = play.defendHoop?.(p) || play.engine.defendHoop?.(p), dc = dh ? rimOf(dh) : c;
      let man = null, bd = Infinity; for (const q of play.engine.opponentsOf(p)) { const d = dist(q.pos, p.pos); if (d < bd) { bd = d; man = q; } }
      if (man) { const u = { x: dc.x - man.pos.x, y: dc.y - man.pos.y }, L = Math.hypot(u.x, u.y) || 1; pad.toward({ x: man.pos.x + u.x / L * 3, y: man.pos.y + u.y / L * 3 }, bd > 10, 0.8); }
      if (man === h && bd < 4 && rnd() < 0.02) pad.tap('KeyK');
    } else { const b = play.gameBall(); if (b) pad.toward(b, true, 0.3); }
  };
}
// the ball's state is legal this frame: one holder at most, one game ball at most, held or free
function ballLegal(sim, m) {
  const holders = sim.world.athletes.filter((a) => a.ball);
  const free = sim.balls.filter((b) => !b.heldBy && !b.test && m.ownsBall(b));
  return holders.length <= 1 && holders.length + free.length <= 1;
}
// a trace of the whole state (positions, the ball, the score)
function tracer() {
  let h = 0x811c9dc5 >>> 0;
  const mix = (v) => { h ^= (Math.round(v * 1e3) | 0); h = Math.imul(h, 0x01000193) >>> 0; };
  return { step(sim, m) { for (const a of sim.world.athletes) { mix(a.pos.x); mix(a.pos.y); mix(a.ball ? 1 : 0); } mix(m.score[0]); mix(m.score[1]); }, get hex() { return h.toString(16); } };
}
// the presses made on p (any source) over a window: sim.play.input.press wrapped
function pressLog(sim) {
  const I = sim.play.input, f = I.press, log = [];
  I.press = function (p, a, args) { const inbound = !!sim.play.inbound?.is?.(p); const r = f.call(this, p, a, args); log.push({ t: sim.world.time, who: p, act: a, ok: !!(r.ok || r.buffered), inbound }); return r; };
  log.off = () => { I.press = f; };
  return log;
}
const live = (sim, m, s = 8) => sim.until(() => m.state === 'live', s);
// a holder of the ball, standing in live play with no action running (an AI)
const quietHolder = (sim, m, team = null) => {
  const h = sim.play.holder();
  return h && m.state === 'live' && (team == null || m.teamOf(h) === team) && !sim.play.inbound?.is?.(h) && !sim.play.actions.current(h) && h.ctrl?.playBrain ? h : null;
};

// ---------------------------------------------------------------- one AI match with a scripted seat plan
// plan: { [team]: ['ai' | 'idle' | 'basic' | 'random', ...] } by slot; returns the measurements
async function mixedMatch(mode, { seed = 1, plan = {}, secs = null, styles = false, difficulty = 'normal' } = {}) {
  const sim = await pageMatch(mode, { seed, styles, difficulty });
  try {
    const m = sim.m, ai = sim.ai, G = guard(sim), A = authorityGuard(sim, ai, sim.stylesAI), rnd = lcg(seed * 977 + 13);
    const bots = [];
    for (const team of [0, 1]) (plan[team] || []).forEach((kind, k) => {
      const p = m.teams[team][k]; if (!p || kind === 'ai') return;
      const pad = toHuman(sim, ai, p); bots.push(humanBot(sim, p, pad, rnd, kind));
    });
    const tr = tracer();
    let holdT = 0, maxHold = 0, freeT = 0, maxFree = 0, badBall = 0, liveT = 0, poss = 0, last = null;
    const n = secs ?? (m.rules.clock + 30);
    sim.run(n, (s) => {
      for (const b of bots) b();
      if (!ballLegal(s, m)) badBall++;
      tr.step(s, m);
      if (m.state !== 'live') { holdT = 0; freeT = 0; return m.isOver ? false : undefined; }
      liveT += 1 / FPS;
      const H = s.play.holder(), k = H ? m.teamOf(H) : null;
      if (k != null && k !== last) { poss++; last = k; }
      if (H) { holdT += 1 / FPS; maxHold = Math.max(maxHold, holdT); freeT = 0; } else { holdT = 0; freeT += 1 / FPS; maxFree = Math.max(maxFree, freeT); }
      return undefined;
    }, NS);
    A.off(); G.off();
    return { mode, seed, state: m.state, clock: r3(m.clock), score: [...m.score], poss, liveMin: r3(liveT / 60), maxHold: r3(maxHold), maxFree: r3(maxFree), badBall, guardOk: G.ok(), violations: A.violations(), aiCalls: A.aiCalls, vlist: A.list, denied: ai.stats.denied, errors: errs(sim), hash: tr.hex, stats: { answered: ai.stats.answered, unasked: ai.stats.unasked, redeals: ai.stats.redeals } };
  } finally { sim.dispose(); }
}

// ---------------------------------------------------------------- the fuzz: random attach / detach for minutes
async function fuzz({ seed = 3, mode = '3v3', secs = 180, styles = true } = {}) {
  const sim = await pageMatch(mode, { seed, styles });
  try {
    const m = sim.m, ai = sim.ai, G = guard(sim), A = authorityGuard(sim, ai, sim.stylesAI), rnd = lcg(seed * 7919 + 1);
    const all = [...m.teams[0], ...m.teams[1]], bots = new Map();
    const tr = tracer(), log = [];
    let nextSwap = 2, badBall = 0, swaps = 0, recov = 0, maxHold = 0, holdT = 0, threw = null;
    live(sim, m);
    sim.run(secs, (s) => {
      try {
        const t = s.world.time;
        if (t >= nextSwap) {
          nextSwap = t + 0.4 + rnd() * 2.2;
          const p = all[Math.floor(rnd() * all.length)];
          if (bots.has(p)) { bots.delete(p); const rec = rnd() < 0.35; if (rec) recov++; toAI(s, ai, p, { recovery: rec }); log.push(`${r3(t)} ai ${p.name}${rec ? ' (recovery)' : ''}`); }
          else { const pad = toHuman(s, ai, p); bots.set(p, humanBot(s, p, pad, rnd, rnd() < 0.7 ? 'random' : 'idle')); log.push(`${r3(t)} human ${p.name}`); }
          swaps++;
        }
        for (const b of bots.values()) b();
        if (!ballLegal(s, m)) badBall++;
        if (m.state === 'live' && s.play.holder()) { holdT += 1 / FPS; maxHold = Math.max(maxHold, holdT); } else holdT = 0;
        tr.step(s, m);
      } catch (e) { threw = String(e?.stack || e); return false; }
      return undefined;
    }, NS);
    A.off(); G.off();
    return { secs, swaps, recov, humansAtEnd: bots.size, violations: A.violations(), bad: A.bad, badIntent: A.badIntent, badAbility: A.badAbility, aiCalls: A.aiCalls, abilityCalls: A.abilityCalls, vlist: A.list, denied: ai.stats.denied, badBall, guardOk: G.ok(), guard: G.brief(), maxHold: r3(maxHold), threw, score: [...m.score], hash: tr.hex, log: log.slice(0, 4), errors: errs(sim) };
  } finally { sim.dispose(); }
}

// ---------------------------------------------------------------- staged plays (practice: the play-ai stage)
async function stage({ seed = 5, difficulty = 'normal' } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
  sim.you.ball = null; sim.world.remove(sim.you);
  const ai = createPlayAI(sim.play, { difficulty, seed });
  const dispose0 = sim.dispose;
  sim.dispose = () => { ai.dispose(); dispose0(); };
  sim.ai = ai;
  return sim;
}
function put(sim, { name, x, y, team, brain = 'idle', ball = false, diff = undefined, slot = 0 }) {
  const a = sim.add({ name, x, y, ball, brain: 'idle' });
  a.animeTeam = team;
  if (brain === 'ai') sim.ai.attach(a, { team, slot, difficulty: diff ?? sim.ai.difficulty });
  return a;
}

export const tests = {
  // the API as the roster sees it, and the difficulty keys for playing with humans
  async api() {
    const sim = await pageMatch('2v2', { seed: 2, styles: false });
    try {
      const ai = sim.ai, A = ai.adapter(), p = sim.m.teams[1][1];
      const shape = ['attach', 'detach', 'isAI', 'kindOf'].every((k) => typeof A[k] === 'function');
      const k0 = ai.kindOf(p);
      const d = A.detach(p), k1 = ai.kindOf(p), barred = aiBarred(p, sim.layer);
      sim.play.input.setHuman(p, () => ({})); const k2 = ai.kindOf(p);
      sim.play.input.setHuman(p, null);
      const B = A.attach(p, { recovery: true }), k3 = ai.kindOf(p), ctrlOk = p.ctrl === B && B.recovery === true;
      const B2 = A.attach(p, {}), k4 = ai.kindOf(p), oldOff = B.active === false && B.authority() === false && B2.authority();
      const ordered = Object.values(MP_LEVELS).every((t) => t.easy <= t.normal && t.normal <= t.hard);
      const ok = shape && k0 === 'ai' && d.ok && d.had && k1 === 'none' && barred && k2 === 'human' && k3 === 'recovery' && ctrlOk && k4 === 'ai' && oldOff && ordered && RECOVERY.abilityEff === 0;
      return { ok, kinds: [k0, k1, k2, k3, k4], barred, oldOff, ordered };
    } finally { sim.dispose(); }
  },

  // §9.2, §9.3: a takeover in the middle of a dribble (an AI's, then a person's own): the ball stays his, the dribble
  // runs to its end ('done'), the new brain presses nothing in its settle time, then plays on
  async attachMidDribbleKeepsBall() {
    const sim = await pageMatch('2v2', { seed: 6, styles: false });
    try {
      const m = sim.m, ai = sim.ai, G = guard(sim), A = authorityGuard(sim, ai), presses = pressLog(sim), ends = [];
      sim.layer.bus.on(EV.ACT_END, (e) => ends.push({ ...e, t: sim.world.time }));
      live(sim, m);
      const cases = [];
      for (let k = 0; k < 4; k++) {
        let h = null, seq = null, t0r = null, from = '';
        if (k % 2 === 0) {
          // an AI's dribble: swapped to a fresh brain (AI -> recovery -> AI over the cases) mid-burst
          if (!sim.until(() => { const q = sim.play.holder(); const c = q && sim.play.actions.current(q); return !!c && c.id === ACT.DRIBBLE && c.phase !== 'recovery' && q.ctrl?.playBrain; }, 40)) break;
          h = sim.play.holder(); seq = sim.play.actions.current(h).seq; t0r = sim.play.actions.current(h).t0; from = 'ai';
          ai.detach(h);
        } else {
          // a person's dribble: he gets a quiet ball, presses L with the stick toward the rim, then drops 3 frames in
          if (!sim.until(() => !!quietHolder(sim, m), 40)) break;
          h = quietHolder(sim, m);
          const pad = toHuman(sim, ai, h), c = rimOf(sim.play.attackHoop(h));
          pad.toward(c); pad.tap('KeyL');
          if (!sim.until(() => sim.play.actions.is(h, ACT.DRIBBLE), 0.4)) { toAI(sim, ai, h); continue; }
          seq = sim.play.actions.current(h).seq; t0r = sim.play.actions.current(h).t0; sim.run(3 / FPS, null, NS); from = 'human';
        }
        const t0 = sim.world.time, B = toAI(sim, ai, h, { recovery: k === 2 }), settle = B.settleUntil - t0;
        let kept = true, still = true;
        const n0 = presses.length;
        sim.run(Math.max(settle, 0.05), (s) => { if (!h.ball) kept = false; if (s.play.actions.current(h)?.seq !== seq && s.play.actions.is(h, ACT.DRIBBLE)) still = false; }, NS);
        const inSettle = presses.slice(n0).filter((x) => x.who === h).length;
        sim.until(() => !sim.play.actions.runs(h).some((r) => r.seq === seq), 2);
        // the dribble's own end: run to 'done', or cut short only after the settle by the brain's next press ('cancel': a
        // dribble's recovery gives way to the next action) or by a steal ('interrupted') - never at the takeover
        const E1 = ends.find((e) => e.who === h && e.act === ACT.DRIBBLE && e.t0 === t0r), why = E1?.why ?? null, endAfter = E1 ? r3(E1.t - t0) : null;
        const n1 = presses.length; sim.run(4, null, NS);
        const after = presses.slice(n1).filter((x) => x.who === h && x.ok).length + (B.last ? 1 : 0);
        cases.push({ from, kept, still, settle: r3(settle), inSettle, why, endAfter, playsOn: after > 0 });
      }
      presses.off(); A.off(); G.off();
      const ok = cases.length >= 3 && cases.some((c) => c.from === 'human') && cases.every((c) => c.kept && c.still && c.inSettle === 0 && c.settle >= 0.1 && (c.why === 'done' || c.why === 'interrupted' || (c.why === 'cancel' && c.endAfter >= c.settle - 1e-6)) && c.playsOn) && A.violations() === 0 && G.ok();
      return { ok, cases, violations: A.violations(), vlist: A.list, guard: G.brief() };
    } finally { sim.dispose(); }
  },

  // §9.3: in the air (a jump shot after its takeoff) and in a shot's hold. A person holding K drops before the tap /
  // hold is decided: the brain inherits the held key (the sim's own record) and the shot goes as a shot, then K is up;
  // a person who drops after the shot is decided: the brain lets the stale key up at once
  async attachInAirAndShotHold() {
    const sim = await pageMatch('2v2', { seed: 8, styles: false });
    try {
      const m = sim.m, ai = sim.ai, G = guard(sim), A = authorityGuard(sim, ai), rel = [], dec = [];
      sim.layer.bus.on(SHOOT_EV.RELEASE, (e) => rel.push({ who: e.who, t: sim.world.time }));
      // (the shot's tap-or-hold outcome: 'shot' = it rose (takeoff), 'fake' = it became a pump fake)
      sim.layer.bus.on(SHOOT_EV.DECIDE, (e) => { if (e.as === 'fake') dec.push({ who: e.who, as: 'fake', t: sim.world.time }); });
      sim.layer.bus.on(EV.ACT_PHASE, (e) => { if (e.act === ACT.SHOOT && e.phase === 'rise') dec.push({ who: e.who, as: 'shot', t: sim.world.time }); });
      live(sim, m);
      const out = {};
      // (a) in the air: an AI's jump shot after takeoff -> taken over (a fresh brain): the shot is released, the ball
      // never dropped before it
      if (sim.until(() => { const q = sim.play.holder(); return !!q && sim.play.actions.current(q)?.id === ACT.SHOOT && (q.z || 0) > 0.3 && q.ctrl?.playBrain; }, 60)) {
        const h = sim.play.holder(), t0 = sim.world.time, n = rel.length;
        ai.detach(h); toAI(sim, ai, h);
        let dropped = false;
        sim.until(() => { if (!h.ball && rel.length === n) dropped = true; return rel.length > n || !h.ball; }, 2);
        out.air = { released: rel.slice(n).some((r) => r.who === h), dropped, after: r3(sim.world.time - t0) };
      }
      // (b) a person holding K, dropped 2 frames in (before shoot.tapMax): inherited -> a shot, not a fake
      const hold = async (framesIn) => {
        if (!sim.until(() => !!quietHolder(sim, m), 40)) return null;
        const h = quietHolder(sim, m), pad = toHuman(sim, ai, h), n = rel.length, nd = dec.length;
        pad.stick(null); pad.hold('KeyK', 5);
        sim.until(() => sim.play.actions.is(h, ACT.SHOOT), 0.3);
        sim.run(framesIn / FPS, null, NS);
        const heldAt = sim.play.input.held(h, INPUT.SHOOT);
        const B = toAI(sim, ai, h);                                         // (his source is gone: no release ever comes)
        sim.until(() => dec.slice(nd).some((d) => d.who === h), 2);
        sim.run(0.6, null, NS);
        return { heldAt: r3(heldAt), inherited: B.mem.inherited ?? null, as: dec.slice(nd).filter((d) => d.who === h).map((d) => d.as), released: rel.slice(n).some((r) => r.who === h), keyUp: sim.play.input.held(h, INPUT.SHOOT) < 0 };
      };
      out.early = await hold(2);
      out.late = await hold(Math.ceil((P('shoot.tapMax') + 0.1) * FPS));
      A.off(); G.off();
      const ok = !!out.air && out.air.released && !out.air.dropped
        && !!out.early && out.early.inherited === 'shot' && out.early.as.includes('shot') && !out.early.as.includes('fake') && out.early.keyUp
        && !!out.late && out.late.inherited === 'released' && !out.late.as.includes('fake') && out.late.keyUp
        && A.violations() === 0 && G.ok();
      return { ok, ...out, violations: A.violations(), guard: G.brief() };
    } finally { sim.dispose(); }
  },

  // §9.4, §31: a detached brain stops at once - nothing pressed, no intent returned (the roster left p.ctrl on it here,
  // the harder case), nothing of his left in the coach's roles or matchups, the Styles AI lets him go; his team-mates
  // re-deal (and no AI waits for him to come to an inbound)
  async detachStopsEverything() {
    const sim = await pageMatch('3v3', { seed: 4, styles: true });
    try {
      const m = sim.m, ai = sim.ai, G = guard(sim), A = authorityGuard(sim, ai, sim.stylesAI), presses = pressLog(sim);
      live(sim, m); sim.run(15, null, NS);
      const p = m.teams[0][1], B = ai.brains.get(p), redeal0 = ai.stats.redeals;
      ai.detach(p);                                                          // (p.ctrl is still B)
      let intent = 0, inRoles = 0, inbounds = 0, met = 0;
      const C = ai.coach;
      const inb = sim.layer.bus.on('match:inbound', (e) => { if (m.teamOf(e.who) === 0 && e.who !== p) inbounds++; });
      // (a vacant seat is never passed to: the AI's passes name a receiver, args.to)
      let passesTo = 0;
      const offP = sim.layer.bus.on(EV.ACT_START, (e) => { if (e.act === ACT.PASS && e.args?.to === p) passesTo++; });
      const n0 = presses.length;
      sim.run(40, (s) => {
        const out = B.read(p, s.world, 1 / FPS);
        if (out.dir.x || out.dir.y || out.sprint || out.moves.length) intent++;
        if (C.assign.has(p) || C.help.has(p) || C.chasers.has(p) || C.rebounders.has(p) || [...C.onBall.values(), ...C.second.values(), ...C.rimProt.values()].includes(p)) inRoles++;
        const ib = s.play.inbound?.current?.();
        if (ib && m.teamOf(ib.who) === 0 && ib.who !== p && s.world.time - ib.t0 > 1.2) { const metBy = m.teams[0].some((q) => q !== ib.who && q !== p && dist(q.pos, ib.who.pos) < 12); if (metBy) met++; }
      }, NS);
      inb(); offP();
      // (the presses on him: none from any AI - the guard counts those - and none at all but the play layer's own inbound
      // rule, which passes the ball for anyone who holds it past match.inbound.max)
      const mine = presses.slice(n0).filter((x) => x.who === p && !x.inbound).length;
      const stylesHas = !!sim.stylesAI.brainOf(p);
      A.off(); G.off();
      const ok = intent === 0 && mine === 0 && inRoles === 0 && passesTo === 0 && !ai.brains.has(p) && !stylesHas && B.active === false && ai.kindOf(p) === 'none' && ai.stats.redeals > redeal0 && A.violations() === 0 && ai.stats.denied === 0 && G.ok();
      return { ok, intent, presses: mine, inRoles, passesTo, stylesHas, redeals: ai.stats.redeals - redeal0, inbounds, metFrames: met, violations: A.violations(), denied: ai.stats.denied, guard: G.brief() };
    } finally { sim.dispose(); }
  },

  // §9.4: three minutes of random takeovers, hand-backs and recovery seats across all six athletes of a 3v3 with the
  // Styles on, the human seats driven by a key-mashing pad (or idle): no throw, no AI call on a human seat, the ball
  // always legal
  async oneAuthorityFuzz() {
    const r = await fuzz({ seed: 3, secs: 180 });
    const ok = !r.threw && r.violations === 0 && r.denied === 0 && r.badBall === 0 && r.guardOk && r.swaps >= 60 && r.aiCalls > 1000 && !r.errors.length;
    return { ok, ...r };
  },

  // §11, §11.3: a 3v3 played as 2v2 (one per team benched before the tip: match.leave + out of the world - the honest
  // stand-in for a vacant seat, roster.js isn't in this tree), then the two come back (match.join, placed on their own
  // half, the AI attached with { takeover }). From the next frame the AI plays a three-man shape: three distinct
  // formation places, every opponent with his own defender, the spacing of three, the matchups re-dealt at once
  async sizeChangeFormations() {
    const sim = await pageMatch('3v3', { seed: 5, styles: false });
    try {
      const m = sim.m, ai = sim.ai, G = guard(sim), A = authorityGuard(sim, ai);
      const bench = [m.teams[0][2], m.teams[1][2]];
      for (const a of bench) { ai.detach(a); m.leave(a); sim.world.remove(a); }
      live(sim, m);
      // the shape in a team of n: the off-ball AI's formation places and the defenders' men
      const shape = () => {
        const out = { idx: [], sizes: [m.teams[0].length, m.teams[1].length], men: [], help: 0 };
        for (const t of [0, 1]) {
          const idx = m.teams[t].map((q) => ai.brains.get(q)?.formIndex()).filter((x) => x != null);
          out.idx.push([...idx].sort());
          const men = m.teams[t].map((q) => ai.coach.assign.get(q)).filter(Boolean);
          out.men.push(new Set(men).size);
        }
        out.help = ai.coach.help.size;
        return out;
      };
      const spacing = { 2: [], 3: [] };
      const sample = (s) => {
        const H = s.play.holder(); if (!H || m.state !== 'live' || s.play.inbound?.is?.(H)) return;
        const t = m.teamOf(H), off = m.teams[t].filter((q) => q !== H);
        if (off.length < 1) return;
        let mn = Infinity; for (const q of off) mn = Math.min(mn, dist(q.pos, H.pos)); for (let i = 0; i < off.length; i++) for (let j = i + 1; j < off.length; j++) mn = Math.min(mn, dist(off[i].pos, off[j].pos));
        (spacing[m.teams[t].length] ||= []).push(mn);
      };
      sim.run(30, sample, NS);
      const before = shape(), score0 = [...m.score], clock0 = m.clock, redeal0 = ai.stats.redeals;
      // the two come back mid-play, each on his own half (the roster's safe entry), the AI in their seats
      const H = sim.play.court.hoops();
      bench.forEach((a, t) => {
        const own = m.attack[1 - t], spot = sim.play.court.place(own, 0.3, t ? 0.3 : -0.3);
        teleport(a, spot.x, spot.y, Math.atan2(m.attack[t].y - spot.y, m.attack[t].x - spot.x));
        const r = m.join(a, t);
        if (r.ok) ai.adapter().attach(a, { team: t, slot: a.playTeam.slot, pos: a.playTeam.pos });
      });
      const joinT = sim.world.time, scoreKept = m.score[0] === score0[0] && m.score[1] === score0[1], clockKept = Math.abs(m.clock - clock0) < 1e-6;
      sim.run(2 / FPS, null, NS);
      const right = shape(), redealt = ai.stats.redeals > redeal0;
      sim.run(40, sample, NS);
      const after = shape();
      const avg = (a) => (a.length ? r3(a.reduce((x, y) => x + y, 0) / a.length) : null);
      A.off(); G.off();
      const three = (s) => s.idx.every((x) => x.join() === '0,1,2') && s.men.every((n) => n === 3) && s.help === 0;
      const ok = before.sizes.join() === '2,2' && before.idx.every((x) => x.join() === '0,1') && three(right) && three(after) && redealt && scoreKept && clockKept
        && avg(spacing[3]) > 9 && m.score[0] + m.score[1] > score0[0] + score0[1] && A.violations() === 0 && G.ok();
      return { ok, how: 'benched with match.leave + world.remove before the tip, back with match.join + ai.adapter().attach at t=' + r3(joinT), before, right, after, redealt, scoreKept, clockKept, spacing: { two: avg(spacing[2]), three: avg(spacing[3]), n2: spacing[2].length, n3: spacing[3].length }, score: [...m.score], violations: A.violations(), guard: G.brief() };
    } finally { sim.dispose(); }
  },

  // §31: a human team-mate who calls for the ball (E without it) gets it when the pass is on - L.reqPass per call,
  // ordered by difficulty; pooled over seeds (2v2: you are an AI, home[1] is a person who gets open and calls)
  async passToRequestingHuman() {
    const res = {};
    for (const difficulty of ['easy', 'normal', 'hard']) {
      const R = res[difficulty] = { calls: 0, answered: 0, onCalls: 0, onAnswered: 0, stat: 0 };
      for (const seed of [1, 2, 3, 4]) {
        const sim = await pageMatch('2v2', { seed, styles: false, difficulty });
        try {
          const m = sim.m, ai = sim.ai, hu = m.teams[0][1], mate = m.teams[0][0], pad = toHuman(sim, ai, hu), bot = humanBot(sim, hu, pad, lcg(seed), 'basic');
          const open = [];
          sim.layer.bus.on(EV.PASS_REQUEST, (e) => {
            if (e.who !== hu || e.state !== 'on' || !mate.ball) return;
            // (on: the pass is there to be made - in range, and no opponent within 2.6 ft of the lane)
            const d = dist(hu.pos, mate.pos), clear = m.teams[1].every((q) => { const dx = hu.pos.x - mate.pos.x, dy = hu.pos.y - mate.pos.y, L2 = dx * dx + dy * dy || 1, u = ((q.pos.x - mate.pos.x) * dx + (q.pos.y - mate.pos.y) * dy) / L2; return u < 0.08 || u > 1.02 || Math.hypot(mate.pos.x + dx * u - q.pos.x, mate.pos.y + dy * u - q.pos.y) >= 2.6; });
            open.push({ t: sim.world.time, until: e.until, on: d <= P('pass.range', mate) && d >= 4 && clear, answered: false });
          });
          sim.layer.bus.on(EV.ACT_START, (e) => {
            if (e.act !== ACT.PASS || e.who !== mate || e.args?.to !== hu) return;
            const c = [...open].reverse().find((x) => !x.answered && sim.world.time <= x.until + 0.5);
            if (c) c.answered = true;
          });
          sim.run(150, () => { bot(); }, NS);
          R.calls += open.length; R.answered += open.filter((x) => x.answered).length;
          R.onCalls += open.filter((x) => x.on).length; R.onAnswered += open.filter((x) => x.on && x.answered).length;
          R.stat += ai.stats.answered;
        } finally { sim.dispose(); }
      }
      R.rate = r3(R.answered / Math.max(1, R.calls)); R.onRate = r3(R.onAnswered / Math.max(1, R.onCalls));
    }
    const E = res.easy, N = res.normal, H = res.hard;
    // (gated on the calls when the pass was on - in range, the lane clear: a denied lane is the defence's doing. The raw
    // rate over every call is reported too)
    // (16-24 such calls a level: one binomial sigma of a rate is about 0.1, so neighbouring levels may cross by that
    // much - on the merged tree normal answered 21/24 and hard 12/16; easy must still be clearly below hard)
    const ok = [E, N, H].every((x) => x.onCalls >= 15) && E.onRate <= N.onRate + 0.05 && N.onRate <= H.onRate + 0.2 && E.onRate < H.onRate - 0.1 && H.onRate >= 0.5 && N.onRate >= 0.45;
    return { ok, ...res };
  },

  // §31: set up for a human inbounder - when a person passes it in after a basket, the nearest AI team-mate comes to meet
  // him (the election among the AI only: a human team-mate may or may not come); and an AI inbounder gives it to a
  // human team-mate who calls for it, the lane clear
  async humanInbounder() {
    const out = { inbounds: 0, met: 0, meetT: [], aiInbounds: 0, toCaller: 0, callerOn: 0 };
    for (const seed of [1, 2, 3]) {
      const sim = await pageMatch('2v2', { seed, styles: false });
      try {
        const m = sim.m, ai = sim.ai, hu = m.teams[0][1], pad = toHuman(sim, ai, hu), bot = humanBot(sim, hu, pad, lcg(seed), 'basic');
        let cur = null;
        sim.layer.bus.on('match:inbound', (e) => { if (m.teamOf(e.who) === 0) cur = { who: e.who, t: sim.world.time, met: null, callT: null }; });
        sim.layer.bus.on(EV.ACT_START, (e) => { if (cur && e.act === ACT.PASS && e.who === cur.who && cur.who !== hu && cur.callT != null && !cur.passed && e.args?.to === hu && sim.play.inbound?.is?.(e.who)) { cur.passed = true; out.toCaller++; } });
        sim.run(200, () => {
          if (cur && sim.play.inbound?.is?.(cur.who)) {
            const t = sim.world.time - cur.t;
            if (cur.who === hu) {
              // (he holds it 2 s while he looks: the AI must come)
              if (t < 2) pad.stick(null);
              const mate = m.teams[0].find((q) => q !== hu);
              if (cur.met == null && mate && dist(mate.pos, hu.pos) < P('match.inbound.meet') * 1.4) cur.met = t;
              if (t >= 2 && t < 2 + 1 / FPS) { out.inbounds++; if (cur.met != null) { out.met++; out.meetT.push(r3(cur.met)); } }
              if (t >= 2.2) bot();
              return;
            }
            // an AI inbounder: the person calls for it once, 0.5 s in, from where he stands
            if (cur.callT == null && t >= 0.5) { cur.callT = t; out.aiInbounds++; pad.tap('KeyE'); const d = dist(hu.pos, cur.who.pos); if (d <= P('pass.range', cur.who) && d >= 4) out.callerOn++; }
            return;
          }
          bot();
        }, NS);
      } finally { sim.dispose(); }
    }
    out.metRate = r3(out.met / Math.max(1, out.inbounds));
    out.callerRate = r3(out.toCaller / Math.max(1, out.callerOn));
    const ok = out.inbounds >= 3 && out.metRate >= 0.75 && out.aiInbounds >= 3 && out.toCaller >= 1 && out.toCaller <= out.aiInbounds;
    return { ok, ...out };
  },

  // §14.3, §31: a person throws a FREE pass (manual passing: no receiver, to a spot). (a) an AI team-mate near the
  // landing point goes for it and has it; (b) an AI defender standing off the lane reads it (L.freeRead) and jumps it -
  // more often the harder he is
  async freePassReactions() {
    const out = { mate: { n: 0, got: 0 }, idleMate: { n: 0, got: 0 }, lane: {} };
    // (a) the team-mate (and the control: the same throw to a team-mate who stands still)
    for (let k = 0; k < 16; k++) {
      const idle = k >= 8, sim = await stage({ seed: 40 + (k % 8) });
      try {
        const H = put(sim, { name: 'Passer', x: 100, y: 80, team: 0, ball: true });
        const pad = makePad(sim, H); H.ctrl = pad.brain; sim.play.input.setHuman(H, pad.source); sim.play.pass.setAssist(H, 0);
        const M = put(sim, { name: 'Mate', x: 100 - 26, y: 80 + (k % 2 ? 9 : -9), team: 0, brain: idle ? 'idle' : 'ai', slot: 1 });
        put(sim, { name: 'Far', x: 140, y: 80 + (k % 3 - 1) * 10, team: 1, brain: 'ai' });
        sim.run(0.5, null, NS);
        const T = { x: M.pos.x + (k % 2 ? -4 : 3), y: M.pos.y + (k % 2 ? -6 : 7) };
        pad.aimTap(T, 'KeyE');
        let got = false;
        sim.run(3, () => { if (M.ball) got = true; }, NS);
        const o = idle ? out.idleMate : out.mate; o.n++; if (got) o.got++;
      } finally { sim.dispose(); }
    }
    // (b) the defender in the lane, by difficulty
    for (const difficulty of ['easy', 'normal', 'hard']) {
      const R = out.lane[difficulty] = { n: 0, intercepts: 0, jumps: 0, reads: 0 };
      for (let k = 0; k < 14; k++) {
        const sim = await stage({ seed: 60 + k, difficulty });
        try {
          const H = put(sim, { name: 'Passer', x: 110, y: 80, team: 0, ball: true });
          const pad = makePad(sim, H); H.ctrl = pad.brain; sim.play.input.setHuman(H, pad.source); sim.play.pass.setAssist(H, 0);
          // (off the line by 2-5 ft, 22-30 ft down it: far enough that a jump seen in time can meet the ball - the
          // reaction time decides, as for any interception: pass.intercept 'jump')
          const off = 2 + (k % 4), along = 22 + (k % 5) * 2;
          const D = put(sim, { name: 'Lane', x: 110 - along, y: 80 + (k % 2 ? off : -off), team: 1, brain: 'ai' });
          sim.run(0.05, null, NS);
          const ev = [];
          sim.layer.bus.on(EV.PASS_INTERCEPT, (e) => ev.push(e));
          sim.layer.bus.on(EV.ACT_START, (e) => { if (e.who === D && e.act === ACT.JUMP) R.jumps++; });
          pad.aimTap({ x: 110 - 44, y: 80 }, 'KeyE');
          sim.run(2, null, NS);
          R.n++; if (ev.some((e) => e.who === D)) R.intercepts++;
          R.reads += sim.ai.stats.freeReads;
        } finally { sim.dispose(); }
      }
      R.rate = r3(R.intercepts / R.n);
    }
    const L = out.lane;
    out.mate.rate = r3(out.mate.got / out.mate.n); out.idleMate.rate = r3(out.idleMate.got / out.idleMate.n);
    const ok = out.mate.rate >= 0.75 && out.idleMate.rate < out.mate.rate && L.easy.reads <= L.normal.reads && L.normal.reads <= L.hard.reads && L.easy.rate <= L.hard.rate && L.hard.intercepts > 0;
    return { ok, ...out };
  },

  // §10.2: the recovery controller holds a dropped person's seat and spends nothing of his: no ability, Zone or
  // Awakening started, no pump fake, no wall pass; his slots that were ready are still ready, his meters not spent.
  // The same seat played by the ordinary AI (control) does use abilities. Pooled over seeds
  async recoveryWithholds() {
    const run = async (seed, recovery) => {
      const sim = await pageMatch('3v3', { seed, styles: true });
      try {
        const m = sim.m, ai = sim.ai, p = m.teams[0][1], c = { abilities: 0, zones: 0, awakens: 0, fakes: 0, presses: 0, passes: 0 };
        live(sim, m); sim.run(6, null, NS);
        const pad = toHuman(sim, ai, p); sim.run(2, () => pad.stick(null), NS);
        const st0 = sim.layer.state(p), ready0 = Object.fromEntries(['a1', 'a2', 'a3'].map((s) => [s, !!st0?.slots?.[s]?.ready]));
        const zone0 = st0?.zone ? { ready: !!st0.zone.ready, active: !!st0.zone.active } : null, aw0 = st0?.awaken ? { ...st0.awaken } : null;
        const bus = sim.layer.bus;
        bus.on('ability:start', (e) => { if (e.who === p) c.abilities++; });
        bus.on('zone:on', (e) => { if (e.who === p) c.zones++; });
        bus.on('awaken:start', (e) => { if (e.who === p) c.awakens++; });
        bus.on(EV.FAKE, (e) => { if (e.who === p) c.fakes++; });
        bus.on(EV.ACT_START, (e) => { if (e.who === p) { c.presses++; if (e.act === ACT.PASS) c.passes++; } });
        const wall0 = ai.stats.wallPasses;
        const B = toAI(sim, ai, p, { recovery });
        sim.run(45, null, NS);
        const st1 = sim.layer.state(p);
        const stillReady = Object.entries(ready0).filter(([, r]) => r).every(([s]) => !!st1?.slots?.[s]?.ready);
        return { ...c, wall: B.mem.wallT > -Infinity ? 1 : 0, stillReady, ready0, zone0, aw0: aw0 ? { ready: !!aw0.ready } : null, awakenReady: st1?.awaken ? !!st1.awaken.ready : null, recovery: B.recovery, L: { stealRush: B.L.stealRush, abilityEff: B.L.abilityEff } };
      } finally { sim.dispose(); }
    };
    const rec = [], ctl = [];
    for (const seed of [2, 3, 5]) { rec.push(await run(seed, true)); ctl.push(await run(seed, false)); }
    const sum = (rs, k) => rs.reduce((a, r) => a + (r[k] || 0), 0);
    const R = { abilities: sum(rec, 'abilities'), zones: sum(rec, 'zones'), awakens: sum(rec, 'awakens'), fakes: sum(rec, 'fakes'), wall: sum(rec, 'wall'), presses: sum(rec, 'presses'), passes: sum(rec, 'passes'), stillReady: rec.every((r) => r.stillReady) };
    const C = { abilities: sum(ctl, 'abilities') + sum(ctl, 'zones') + sum(ctl, 'awakens'), fakes: sum(ctl, 'fakes'), presses: sum(ctl, 'presses') };
    const ok = R.abilities === 0 && R.zones === 0 && R.awakens === 0 && R.fakes === 0 && R.wall === 0 && R.stillReady && R.presses > 10 && C.abilities > 0;
    return { ok, recovery: R, control: C, perSeed: rec.map((r) => ({ ready0: r.ready0, stillReady: r.stillReady, presses: r.presses, passes: r.passes })) };
  },

  // §31: mixed and uneven teams for whole matches (the 7:20 clock to the buzzer): 3 AI vs 1 person + 2 AI, 2 idle people
  // + 1 AI vs 3 AI, and all-AI at 1, 2, 3 and 5 a side - no error, the ball always legal, no stuck possession, both teams
  // scoring (the idle people's team excepted: it may not), the authority never broken
  async mixedTeamsSoak() {
    const runs = [];
    runs.push(await mixedMatch('3v3', { seed: 2, plan: { 1: ['basic'] } }));
    runs.push(await mixedMatch('3v3', { seed: 3, plan: { 0: ['idle', 'idle'] } }));
    for (const [mode, seed] of [['1v1', 4], ['2v2', 5], ['3v3', 6], ['5v5', 7]]) runs.push(await mixedMatch(mode, { seed }));
    const brief = runs.map((r) => `${r.mode}#${r.seed} ${r.state} ${r.score.join('-')} poss ${r.poss} hold ${r.maxHold} free ${r.maxFree} bad ${r.badBall} v ${r.violations} err ${r.errors.length} ans ${r.stats.answered}`);
    const fine = (r, i) => r.state === 'results' && r.badBall === 0 && r.guardOk && r.violations === 0 && r.denied === 0 && !r.errors.length && r.maxHold < 30 && r.maxFree < 12 && r.poss >= 10 && (i === 1 ? r.score[1] > 0 : r.score[0] > 0 && r.score[1] > 0);
    const ok = runs.every(fine);
    return { ok, failed: runs.map((r, i) => (fine(r, i) ? null : i)).filter((x) => x != null), runs: brief, errors: runs.flatMap((r) => r.errors).slice(0, 3) };
  },

  // the same seed and the same attach / detach script give the same match, frame for frame (a different script doesn't)
  async determinism() {
    const a = await fuzz({ seed: 9, secs: 60, styles: true });
    const b = await fuzz({ seed: 9, secs: 60, styles: true });
    const c = await fuzz({ seed: 10, secs: 60, styles: true });
    const ok = a.hash === b.hash && a.hash !== c.hash && !a.threw && !b.threw && a.violations === 0 && b.violations === 0;
    return { ok, a: a.hash, b: b.hash, other: c.hash, swaps: a.swaps, score: a.score };
  },
};
