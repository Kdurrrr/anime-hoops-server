// JACKPOT's tests (directive section 19 "Jackpot" + the shared systems that touch it): `node tools/anime-test.mjs
// jackpot`. Real headless games through the harness (the page's own frame), plus the layer's stage stepped on its own
// for the big probability runs. Every game checks possession every frame: never two holders, never a shared or lost
// ball. Each test returns { ok, ...details }.
import { makeSim } from './harness.js';
import { DEV, STACK_CAPS } from '../balance.js';
import { getAbility } from '../core/ability.js';
import { MOD_ID } from '../core/status.js';
import { createStylesAI } from '../ai/index.js';
import { handContact } from '../../contact/hands.js';
import { getStyle } from '../core/style.js';
import { arenaSurface } from '../arena.js';
import { PROFILES } from '../../athlete/profiles.js';
import { startTeamGame } from '../modes/team.js';
import '../styles/jackpot/index.js';
import { IDS, STATUS, planBounce, isLuckyPass } from '../styles/jackpot/index.js';
import { BOUNCE, STEAL, STUN, DICE, JACKPOT, ZONE777, DASH } from '../styles/jackpot/config.js';
import { AI } from '../styles/jackpot/ai.js';

const SUB = 1 / 120;
const r2 = (v) => Math.round(v * 100) / 100;
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const IDLE = 'idle';

// ---------------------------------------------------------------- possession watch (every frame of every game)
// (a team game takes the ball off the floor between possessions: there only the game's own balls count, and none is
// not 'lost')
function watcher(sim, nBalls = 1, team = null) {
  const W = { frames: 0, doubleHold: 0, shared: 0, lost: 0, extra: 0, outside: 0 };
  W.check = () => {
    W.frames++;
    const h = sim.world.athletes.filter((a) => a.ball);
    if (h.length > 1 && nBalls === 1) W.doubleHold++;
    if (new Set(h.map((a) => a.ball)).size < h.length) W.shared++;
    const free = team ? sim.balls.filter((b) => !b.test && (!team.ownsBall || team.ownsBall(b))) : sim.balls;
    const total = h.length + free.length;
    if (total < nBalls && !team) W.lost++;
    if (total > nBalls) { W.extra++; if (team && (W.ex ||= []).length < 4) W.ex.push({ t: +sim.world.time.toFixed(2), h: h.map((a) => a.name), free: free.map((b) => ({ why: b.why, by: b.by?.name, z: +b.z.toFixed(1), shot: !!b.shot, j: !!b.shot?.judged, own: team.ownsBall ? team.ownsBall(b) : null })), phase: team.phase ?? team.tg?.state }); }
  };
  W.ok = () => W.doubleHold === 0 && W.shared === 0 && W.lost === 0 && W.extra === 0;
  W.sum = () => ({ frames: W.frames, doubleHold: W.doubleHold, shared: W.shared, lost: W.lost, extra: W.extra, ...(W.ex ? { ex: W.ex } : {}) });
  return W;
}
const run = (sim, W, secs, fn = null, opts = {}) => sim.run(secs, (s) => { W.check(); return fn ? fn(s) : undefined; }, opts);
const until = (sim, W, pred, secs) => { let hit = false; sim.run(secs, (s) => { W.check(); if (pred(s)) { hit = true; return false; } }); return hit; };

// a practice court: you (Jackpot) facing the near hoop, others placed relative to you along `f` (toward the hoop)
async function court({ seed = 3, ball = true, brain = IDLE, fps } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { style: 'jackpot', brain, ball } });
  const you = sim.you, h = sim.hoops[0];
  you.animeTeam = 0;
  const f = { x: h.dir * -1, y: 0 };            // toward hoop 0 (it sits at the low-x end)
  const at = (fw, side) => ({ x: you.pos.x + f.x * fw - f.y * side, y: you.pos.y + f.y * fw + f.x * side });
  const add = (o) => { const pt = at(o.fw ?? 5, o.side ?? 0); const a = sim.add({ name: o.name, x: pt.x, y: pt.y, brain: o.brain ?? IDLE, ball: !!o.ball, facing: Math.atan2(you.pos.y - pt.y, you.pos.x - pt.x) }); a.animeTeam = o.team ?? 1; if (o.style) sim.layer.equip(a, o.style); return a; };
  you.facing = Math.atan2(f.y, f.x);
  const W = watcher(sim);
  return { sim, you, h, f, at, add, L: sim.layer, E: sim.layer.engine, W };
}
const inside = (E, p, m = 0.3) => { const B = E.bounds(); return p.pos.x > B.x0 + m && p.pos.x < B.x1 - m && p.pos.y > B.y0 + m && p.pos.y < B.y1 - m; };
const slotId = (L, p, s) => { const S = L.state(p)?.slots?.[s]; return S ? (S.followup ? S.followup.id : S.id) : null; };
const events = (L, type) => { const list = []; L.bus.on(type, (e) => list.push(e)); return list; };
// put the user's ability state on cooldown (to see a reset)
const onCooldown = (L, p, id, cd = 30) => { const st = L.abilities.stateOf(p, getAbility(id)); st.charges = 0; st.cd = cd; st.cdMax = cd; return st; };
// awaken for the awakened moves (meters filled through the dev switch, the ball in hand)
async function awaken(c) { return withDev(() => { c.L.dev.refill(c.you, 'awaken', 1); return c.L.activate(c.you, 'awaken'); }); }

// one Lucky Bounce against a defender `fw` ft in front, `side` ft across; stick `dir` (or none)
async function bounceCase({ seed = 3, fw = 5, side = 0, dir = null, youAt = null, mates = 0 } = {}) {
  const c = await court({ seed });
  const { sim, you, L, E, W } = c;
  if (youAt) E.blink(you, youAt.x, youAt.y, { anywhere: true, stop: true, face: you.facing });
  const d = c.add({ name: 'Def', fw, side });
  const mateList = [];
  for (let i = 0; i < mates; i++) mateList.push(c.add({ name: `Mate${i}`, fw: -6, side: i ? 12 : -12, team: 0 }));
  run(sim, W, 0.4);
  const f0 = unitTo(you, d), P = planBounce(you, d, { dir }, E);
  const stuns = events(L, 'status:apply').filter ? null : null;
  let stunned = false; L.bus.on('status:apply', (e) => { if (e.who === d && e.status.id === STATUS.bounceStun) stunned = true; });
  const res = L.activate(you, 'a1', dir ? { dir } : {});
  let out = 0, held = true, minGap = 99, sideSeen = 0;
  run(sim, W, 1.1, () => {
    if (!inside(E, you)) out++;
    if (you.ball == null) held = false;
    minGap = Math.min(minGap, Math.hypot(you.pos.x - d.pos.x, you.pos.y - d.pos.y));
    const lat = (you.pos.x - d.pos.x) * -f0.y + (you.pos.y - d.pos.y) * f0.x;
    if (Math.abs(lat) > Math.abs(sideSeen)) sideSeen = lat;
  });
  const past = (you.pos.x - d.pos.x) * f0.x + (you.pos.y - d.pos.y) * f0.y;
  return { c, res, P, stunned, out, held, past: r2(past), minGap: r2(minGap), side: Math.sign(sideSeen), followup: slotId(L, you, 'a1'), W, mates: mateList, d };
}
const unitTo = (a, b) => { const x = b.pos.x - a.pos.x, y = b.pos.y - a.pos.y, l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };

// an AI game: 1v1, both Jackpot, the Styles AI driving both; meters refilled every 6 s (dev). `used` counts the
// abilities each side started (and 'awaken' / 'zone'); sig = every roll and the final positions
async function aiGame({ seed, secs, used }) {
  const sim = await makeSim({ seed, mode: '1v1', you: { style: 'jackpot', brain: 'ai' }, opp: { style: 'jackpot' } });
  return driveAI(sim, { seed, secs, used });
}
async function aiTeam({ seed, secs, used, force = true }) {
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle', ball: false } });
  const ctx = { world: sim.world, balls: sim.balls, hoops: sim.hoops, env: sim.env, hooks: sim.hooks, surfaceAt: arenaSurface, hookFx: null, profiles: PROFILES, humanController: null };
  const g = startTeamGame(ctx, { size: 2, seed, to: 99, youAI: true, you: sim.you });
  sim.match = g;
  for (const q of g.players) sim.layer.equip(q, 'jackpot');
  // (dev: every steal that comes off rolls the pass, so the outlet comes up often enough to see the AI take it)
  if (force) sim.layer.bus.on('ability:start', (e) => { if (e.ab?.id === IDS.steal) sim.layer.dev.force(e.who, IDS.steal, 'pass'); });
  const r = await driveAI(sim, { seed, secs, used, team: g });
  return r;
}
async function driveAI(sim, { seed, secs, used, team = null }) {
  const L = sim.layer;
  const ai = createStylesAI({ layer: L, world: sim.world, getMatch: () => sim.match, isHuman: () => false, seed, difficulty: 'hard', hooks: sim.hooks, autoLoad: false });
  const rolls = [];
  L.bus.on('ability:start', (e) => { const k = e.slot === 'awaken' ? 'awaken' : e.ab?.id; if (k) used[k] = (used[k] || 0) + 1; });
  L.bus.on('awaken:start', () => { used.awaken = (used.awaken || 0) + 1; });
  L.bus.on('zone:on', () => { used.zone = (used.zone || 0) + 1; });
  L.bus.on('slot:roll', (e) => { rolls.push(`${e.who?.name}:${e.key}=${e.value}`); if (e.key === IDS.steal) used['roll:' + e.value] = (used['roll:' + e.value] || 0) + 1; });
  const W = watcher(sim, 1, team);
  let t = 0;
  sim.run(secs, () => {
    W.check(); t += 1 / 60;
    if (t >= 6) { t = 0; for (const rec of L.recs()) L.dev.refill(rec.p, 'both'); }
  }, { stopAtOver: false });
  const sig = rolls.join('|') + '#' + sim.world.athletes.map((a) => `${a.pos.x.toFixed(3)},${a.pos.y.toFixed(3)}`).join(';');
  ai.dispose(); team?.stop?.(); sim.dispose();
  return { poss: W.ok(), sum: W.sum(), rolls, sig };
}

export const tests = {
  // ---------------------------------------------------------------- Lucky Bounce
  async bounceRequires() {
    const a = await court({ ball: false });
    a.add({ name: 'Def', fw: 5 });
    a.sim.run(0.3);
    const noBall = a.L.check(a.you, 'a1').reason;
    a.sim.dispose();
    const b = await court();
    b.sim.run(0.3);
    const noDef = b.L.check(b.you, 'a1').reason;
    b.add({ name: 'Behind', fw: -5 });
    b.sim.run(0.2);
    const behind = b.L.check(b.you, 'a1').reason;
    const tooClose = (() => { const q = b.add({ name: 'Close', fw: 1 }); const r = planBounce(b.you, q, {}, b.E); return r; })();
    b.sim.dispose();
    return { ok: noBall === 'need ball' && noDef === 'no defender' && behind === 'no defender' && tooClose === null, noBall, noDef, behind, tooClose };
  },

  // the user goes round the defender, comes out past him, keeps the ball, never leaves the court; the defender is
  // stunned; the stick picks the side, else the safest side
  async bounceAround() {
    const rows = [];
    for (const [name, o] of [['none', {}], ['stickLeft', { dir: { x: -1, y: -0.8 } }], ['stickRight', { dir: { x: -1, y: 0.8 } }], ['offset', { side: 1.2 }]]) {
      const r = await bounceCase(o);
      const wantSide = o.dir ? (planBounce(r.c.you, r.d, o, r.c.E) ? null : null) : null;
      rows.push({ name, started: r.res.ok || r.res.reason, past: r.past, out: r.out, held: r.held, stunned: r.stunned, side: r.side, planSide: r.P?.s, why: r.P?.why, poss: r.W.ok(), ...(wantSide || {}) });
      r.c.sim.dispose();
    }
    const ok = rows.every((x) => x.started === true && x.past > 1.5 && x.out === 0 && x.held && x.stunned && x.poss && x.side === x.planSide)
      && rows[1].why === 'stick' && rows[2].why === 'stick' && rows[1].planSide !== rows[2].planSide;
    return { ok, rows };
  },

  // next to the sideline: the side toward the line is illegal, so it goes the other way (even with the stick
  // pointing at the line), and never out
  async bounceEdge() {
    const c0 = await court();
    const B = c0.E.bounds(); c0.sim.dispose();
    const y = B.y0 + 2.6;
    const r = await bounceCase({ youAt: { x: 100, y }, dir: { x: -1, y: -1 } });
    const ok = r.res.ok && r.out === 0 && r.held && r.past > 1.5 && r.c.you.pos.y > B.y0 && r.P && r.P.why === 'safest';
    r.c.sim.dispose();
    return { ok, started: r.res.ok || r.res.reason, out: r.out, past: r.past, why: r.P?.why, side: r.P?.s };
  },

  // ---------------------------------------------------------------- Lucky Pass
  // a Bounce with a teammate unlocks LUCKY PASS in the C slot; it goes to the teammate the stick aims at (else the
  // nearest one) and he catches it; without a teammate the Bounce unlocks nothing (documented rule)
  async passUnlockAndMate() {
    const solo = await bounceCase({});
    const soloFollow = solo.followup;
    solo.c.sim.dispose();
    const r = await bounceCase({ mates: 2 });
    const { sim, you, L, W } = r.c, [m0, m1] = r.mates;
    const unlocked = r.followup;
    run(sim, W, 0.3);
    const aim = unitTo(you, m1);
    const act = L.activate(you, 'a1', { dir: aim });
    const got = until(sim, W, () => m1.ball || m0.ball, 3);
    const aimed = { act: act.ok || act.reason, to: m1.ball ? 'aimed' : m0.ball ? 'other' : 'none' };
    // the nearest, with no stick: give the ball back to you and unlock it again
    sim.layer.engine.withFullCourt(null, () => 0);
    const holder = m1.ball ? m1 : m0;
    sim.frame(); const back = L.engine.steal(holder, you, { teammate: true, anyPhase: true });
    run(sim, W, 0.4);
    L.abilities.unlockFollowup(you, 'a1', getAbility(IDS.bounce), IDS.pass, 6);
    const near = [m0, m1].sort((a, b) => Math.hypot(a.pos.x - you.pos.x, a.pos.y - you.pos.y) - Math.hypot(b.pos.x - you.pos.x, b.pos.y - you.pos.y))[0];
    const act2 = L.activate(you, 'a1', {});
    until(sim, W, () => m1.ball || m0.ball, 3);
    const nearest = near.ball ? 'nearest' : 'other';
    sim.dispose();
    const ok = soloFollow === IDS.bounce && unlocked === IDS.pass && act.ok && got && aimed.to === 'aimed' && back.ok && act2.ok && nearest === 'nearest' && W.ok();
    return { ok, soloFollow, unlocked, aimed, nearest, poss: W.sum() };
  },

  // the counter (directive 6.3 / 12): opposing hands on the pass's path touch an ordinary pass, never a Lucky Pass;
  // a special interceptor (Lock's Intercept stand-in: status flag `intercept`) still gets his hands on it, and an
  // interception by the engine's grab (how an Intercept ability takes a ball) takes it
  async passLockCounter() {
    const one = async (mode) => {
      const c = await court({ seed: 9 });
      const { sim, you, L, E, W } = c;
      const mate = c.add({ name: 'Mate', fw: 18, team: 0 });
      const opp = c.add({ name: 'Opp', fw: 7, side: 1.6 });
      if (mode === 'flag') L.status.apply(opp, { id: 'lock.intercept.test', cat: 'buff', flags: { intercept: true }, dur: 5 });
      run(sim, W, 0.4);
      let P = null;
      const hand = () => {
        const b = sim.balls.find((b) => b.why === 'pass' && b.by === you);
        if (!b) return;
        if (!P) { const t = 0.08; P = { x: b.x + b.vx * t, y: b.y + b.vy * t, z: b.z + b.vz * t - 16.1 * t * t }; }
        if (opp.J?.hand?.[1]) { Object.assign(opp.J.hand[1], P); (opp._handPrev ||= {})[1] = { ...P }; }
      };
      sim.world.stages.splice(sim.world.stages.indexOf(handContact), 0, hand);
      let touched = 0, lucky = false;
      sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'touch' && e.by === opp && !e.holder) touched++; });
      let grabbed = null;
      // (an ordinary pass leaves only from the hand: wait for the dribble ball to come up)
      if (mode === 'plain') { until(sim, W, () => !you.move && you.dr.phase !== 'flight', 2); E.pass(you, mate, 'hard'); }
      else {
        L.abilities.unlockFollowup(you, 'a1', getAbility(IDS.bounce), IDS.pass, 6);
        L.activate(you, 'a1', { dir: unitTo(you, mate) });
      }
      if (mode === 'grab') {
        // an Intercept-like ability resolving on the protected ball: the engine's grab, through the one-change rule
        until(sim, W, () => sim.balls.some((b) => isLuckyPass(b)), 1);
        const b = sim.balls.find((b) => isLuckyPass(b));
        lucky = !!b; sim.frame();
        grabbed = b ? E.grab(opp, b, { how: 'intercept' }).ok : false;
      } else until(sim, W, () => { if (sim.balls.some((b) => isLuckyPass(b))) lucky = true; return mate.ball || opp.ball; }, 3);
      run(sim, W, 0.3);
      const out = { mode, touched, lucky, mate: !!mate.ball, opp: !!opp.ball, grabbed, poss: W.ok() };
      sim.dispose();
      return out;
    };
    const plain = await one('plain'), lucky = await one('lucky'), flag = await one('flag'), grab = await one('grab');
    const ok = plain.touched > 0 && lucky.touched === 0 && lucky.mate && lucky.lucky && flag.touched > 0 && grab.grabbed === true && grab.opp && [plain, lucky, flag, grab].every((x) => x.poss);
    return { ok, plain, lucky, flag, grab };
  },
  // ---------------------------------------------------------------- Jackpot Steal
  // what it goes for: an opposing carrier, a loose ball, an opposing pass in the air; never a teammate's ball; a
  // successful steal unlocks exactly one follow-up in the V slot, a failed one unlocks nothing
  async stealTargets() {
    const out = {};
    // a carrier 6 ft in front
    {
      const c = await court({ ball: false }); const { sim, you, L, W } = c;
      const q = c.add({ name: 'Carrier', fw: 6, ball: true });
      run(sim, W, 0.3);
      const a = L.activate(you, 'a2', {});
      until(sim, W, () => you.ball, 1.2);
      out.carrier = { act: a.ok || a.reason, got: !!you.ball, lost: !q.ball, follow: slotId(L, you, 'a2'), poss: W.ok() };
      sim.dispose();
    }
    // a loose ball 7 ft away (knocked out of a carrier's hands)
    {
      const c = await court({ ball: false }); const { sim, you, L, E, W } = c;
      const q = c.add({ name: 'Carrier', fw: 9, side: 3, ball: true });
      run(sim, W, 0.3);
      const u = unitTo(q, you); E.knockLoose(q, null, { vx: u.x * 5, vy: u.y * 5, vz: 1 });
      run(sim, W, 0.3);
      const kind = (await import('../styles/jackpot/index.js')).stealTarget(you, E, STEAL.range)?.kind;
      const a = L.activate(you, 'a2', {});
      until(sim, W, () => you.ball, 1.2); run(sim, W, 0.4);
      out.loose = { kind, act: a.ok || a.reason, got: !!you.ball, follow: slotId(L, you, 'a2'), poss: W.ok() };
      sim.dispose();
    }
    // an opposing pass across in front of you
    {
      const c = await court({ ball: false }); const { sim, you, L, E, W } = c;
      const q1 = c.add({ name: 'Passer', fw: 5, side: -14, ball: true }), q2 = c.add({ name: 'Target', fw: 5, side: 14 });
      run(sim, W, 0.3);
      until(sim, W, () => !q1.move && q1.dr.phase !== 'flight', 1);
      E.pass(q1, q2, 'normal');
      until(sim, W, () => sim.balls.some((b) => b.why === 'pass' && !b.heldBy && b.z > 3.5 && Math.hypot(b.x - you.pos.x, b.y - you.pos.y) < STEAL.range - 1), 1.5);
      const kind = (await import('../styles/jackpot/index.js')).stealTarget(you, E, STEAL.range)?.kind;
      const a = L.activate(you, 'a2', {});
      until(sim, W, () => you.ball || q2.ball, 1.5);
      out.air = { kind, act: a.ok || a.reason, got: !!you.ball, follow: slotId(L, you, 'a2'), poss: W.ok() };
      sim.dispose();
    }
    // a teammate's ball: refused (nothing else near)
    {
      const c = await court({ ball: false }); const { sim, you, L, W } = c;
      c.add({ name: 'Mate', fw: 5, ball: true, team: 0 });
      run(sim, W, 0.3);
      out.mate = { why: L.check(you, 'a2').reason };
      sim.dispose();
    }
    // a protected carrier (noStrip): the steal fails and unlocks nothing; the slot keeps the steal on its whiff cooldown
    {
      const c = await court({ ball: false }); const { sim, you, L, W } = c;
      const q = c.add({ name: 'Carrier', fw: 6, ball: true });
      L.status.apply(q, { id: 'test.noStrip', cat: 'immune', flags: { noStrip: true }, dur: 5 });
      run(sim, W, 0.3);
      let res = null; L.bus.on('ability:resolve', (e) => { if (e.who === you) res = e.run.result; });
      L.activate(you, 'a2', {});
      run(sim, W, 1.0);
      const st = L.abilities.stateOf(you, getAbility(IDS.steal));
      out.failed = { reason: res?.reason, kept: !!q.ball, follow: slotId(L, you, 'a2'), cd: r2(st.cd), poss: W.ok() };
      sim.dispose();
    }
    const FOL = [IDS.dash, IDS.stun, IDS.passSteal];
    const ok = out.carrier.got && out.carrier.lost && [IDS.dash, IDS.stun].includes(out.carrier.follow) && out.carrier.poss
      && out.loose.kind === 'loose' && out.loose.got && FOL.includes(out.loose.follow) && out.loose.poss
      && out.air.kind === 'air' && out.air.got && FOL.includes(out.air.follow) && out.air.poss
      && out.mate.why === 'too far'
      && out.failed.kept && out.failed.follow === IDS.steal && out.failed.cd > 10 && out.failed.cd <= STEAL.whiffCooldown && out.failed.poss;
    return { ok, ...out };
  },

  // a dribbler who makes a move as the steal comes and stays just out of reach crosses you up (cause
  // 'failedStealAnkle'); an Unbreakable-like immunity to that cause resists it
  async stealCrossed() {
    const one = async (immune) => {
      const c = await court({ ball: false }); const { sim, you, L, W } = c;
      const q = c.add({ name: 'Dribbler', fw: 6, ball: true });
      if (immune) L.status.apply(you, { id: 'test.unbreakable', cat: 'immune', immune: { failedStealAnkle: true }, dur: 5 });
      run(sim, W, 0.3);
      // the dribbler keeps 4.6 ft off you (out of reach), and makes a dribble move once the steal has started
      const keep = () => { const u = unitTo(you, q); const x = you.pos.x + u.x * 4.6, y = you.pos.y + u.y * 4.6; q.pos.x = x; q.pos.y = y; q.vel.x = 0; q.vel.y = 0; };
      const st0 = sim.world.stages.indexOf(sim.layer.stage);
      sim.world.stages.splice(st0, 0, keep);
      const a = L.activate(you, 'a2', {});
      sim.run(0.08); q.db.hist.push({ name: 'crossover', src: 'test', t: q.time });
      let down = false, resist = false;
      L.bus.on('status:resist', (e) => { if (e.who === you && e.cause === 'failedStealAnkle') resist = true; });
      run(sim, W, 0.8, () => { if (L.status.hasFlag(you, 'fallen')) down = true; });
      const out = { act: a.ok || a.reason, down, resist, kept: !!q.ball, poss: W.ok() };
      sim.dispose();
      return out;
    };
    const plain = await one(false), immune = await one(true);
    return { ok: plain.down && plain.kept && !immune.down && immune.resist && plain.poss && immune.poss, plain, immune };
  },

  // each follow-up forced through the dev switch (Lucky Dash / Stun / Pass): it is the one in the V slot, it works, and
  // using it resets Lucky Bounce's cooldown
  async stealFollowups() {
    return withDev(async () => {
      const rows = {};
      for (const want of ['dash', 'stun', 'pass']) {
        const c = await court({ ball: false }); const { sim, you, L, E, W } = c;
        const q = c.add({ name: 'Carrier', fw: 6, ball: true });
        const mate = want === 'pass' ? c.add({ name: 'Mate', fw: -10, side: 8, team: 0 }) : null;
        run(sim, W, 0.3);
        L.dev.force(you, IDS.steal, want);
        L.activate(you, 'a2', {});
        until(sim, W, () => you.ball, 1.2);
        run(sim, W, 0.45);
        const follow = slotId(L, you, 'a2');
        onCooldown(L, you, IDS.bounce, 30);
        const r = { follow, stolen: !!you.ball };
        if (want === 'dash') {
          const from = { x: you.pos.x, y: you.pos.y }, dir = { x: -c.f.x, y: -c.f.y };   // away from the hoop end: room
          r.act = L.activate(you, 'a2', { dir }).ok;
          let out = 0; run(sim, W, 1.4, () => { if (!inside(E, you, 0)) out++; });
          r.travel = r2(Math.hypot(you.pos.x - from.x, you.pos.y - from.y)); r.out = out; r.held = !!you.ball;
        } else if (want === 'stun') {
          let t0 = null, t1 = null;
          L.bus.on('status:apply', (e) => { if (e.who === q && e.status.id === STATUS.luckyStun) t0 = L.now(); });
          L.bus.on('status:expire', (e) => { if (e.who === q && e.status.id === STATUS.luckyStun) t1 = L.now(); });
          r.act = L.activate(you, 'a2', {}).ok;
          run(sim, W, 3.6);
          r.stunDur = t0 != null && t1 != null ? r2(t1 - t0) : null;
        } else {
          r.act = L.activate(you, 'a2', { dir: unitTo(you, mate) }).ok;
          until(sim, W, () => mate.ball, 2);
          r.mate = !!mate.ball;
        }
        r.bounceCd = r2(L.abilities.stateOf(you, getAbility(IDS.bounce)).cd);
        r.poss = W.ok();
        rows[want] = r;
        sim.dispose();
      }
      const ok = rows.dash.follow === IDS.dash && rows.stun.follow === IDS.stun && rows.pass.follow === IDS.passSteal
        && Object.values(rows).every((r) => r.act && r.stolen && r.bounceCd === 0 && r.poss)
        && rows.dash.travel > DASH.dist * 0.8 && rows.dash.out === 0 && rows.dash.held
        && Math.abs(rows.stun.stunDur - STUN.dur) < 0.05 && rows.pass.mate;
      return { ok, rows };
    });
  },

  // ---------------------------------------------------------------- the Awakening: ALL IN, Loaded Dice, JACKPOT
  async diceFaces() {
    return withDev(async () => {
      const out = {};
      // the shot face: a sure shot from well outside (no defender)
      {
        const c = await court(); const { sim, you, L, W } = c;
        run(sim, W, 0.3);
        out.awoke = (await awaken(c)).ok;
        run(sim, W, 0.2);
        L.dev.force(you, IDS.dice, 'shot');
        let rolls = 0; L.bus.on('slot:roll', (e) => { if (e.key === IDS.dice) rolls++; });
        out.diceAct = L.activate(you, 'a1', {}).ok;
        run(sim, W, DICE.roll + 0.1);
        out.shotSlot = slotId(L, you, 'a1');
        out.rolls = rolls;
        let rec = null;
        out.shotAct = L.activate(you, 'a1', {}).ok;
        out.from = r2(Math.hypot(you.pos.x - c.h.x, you.pos.y - c.h.y));
        until(sim, W, () => { const b = sim.balls.find((x) => x.shot); if (b) rec = b.shot; return rec?.judged; }, 4);
        out.made = rec ? !!rec.scored : null;
        out.shotPoss = W.ok();
        sim.dispose();
      }
      // the pull face: the ball pulled in from 30 ft away
      {
        const c = await court(); const { sim, you, L, E, W } = c;
        run(sim, W, 0.3);
        await awaken(c);
        run(sim, W, 0.2);
        L.dev.force(you, IDS.dice, 'pull');
        L.activate(you, 'a1', {});
        run(sim, W, DICE.roll + 0.1);
        out.pullSlot = slotId(L, you, 'a1');
        E.dropBall(you, { vx: -c.f.x * 30, vy: -c.f.y * 30, vz: 4 }, 'test');
        run(sim, W, 0.9);
        out.ballD = r2(Math.hypot(sim.balls[0].x - you.pos.x, sim.balls[0].y - you.pos.y));
        out.pullAct = L.activate(you, 'a1', {}).ok;
        out.caught = until(sim, W, () => you.ball, 2.5);
        out.pullPoss = W.ok();
        sim.dispose();
      }
      const ok = out.awoke && out.diceAct && out.shotSlot === IDS.shot && out.rolls === 1 && out.shotAct && out.made === true && out.shotPoss
        && out.pullSlot === IDS.pull && out.ballD > 10 && out.pullAct && out.caught && out.pullPoss;
      return { ok, ...out };
    });
  },

  // Lucky Shot can still be blocked (a hand on its path touches it, and it doesn't go in clean); Lucky Pull takes a live
  // shot out of the air without ever making a second ball
  async shotBlockAndPull() {
    return withDev(async () => {
      const out = {};
      {
        const c = await court(); const { sim, you, L, W } = c;
        const opp = c.add({ name: 'Blocker', fw: 3 });
        run(sim, W, 0.3);
        await awaken(c); run(sim, W, 0.2);
        L.dev.force(you, IDS.dice, 'shot'); L.activate(you, 'a1', {}); run(sim, W, DICE.roll + 0.1);
        let P = null, touched = 0, rec = null;
        const hand = () => {
          const b = sim.balls.find((x) => x.shot && x.by === you) || sim.balls.find((x) => x.shot);
          if (!b) return;
          if (!P) { const t = 0.07; P = { x: b.x + b.vx * t, y: b.y + b.vy * t, z: b.z + b.vz * t - 16.1 * t * t }; }
          if (opp.J?.hand?.[1]) { Object.assign(opp.J.hand[1], P); (opp._handPrev ||= {})[1] = { ...P }; }
        };
        sim.world.stages.splice(sim.world.stages.indexOf(handContact), 0, hand);
        sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'touch' && e.by === opp) touched++; });
        out.blockAct = L.activate(you, 'a1', {}).ok;
        until(sim, W, () => { const b = sim.balls.find((x) => x.shot); if (b) rec = b.shot; return rec?.judged; }, 4);
        out.touched = touched; out.blockedScored = rec ? !!rec.scored : null; out.blockPoss = W.ok();
        sim.dispose();
      }
      {
        // an opponent's long shot in the air; you pull it
        const c = await court({ ball: false }); const { sim, you, L, E, W } = c;
        const q = c.add({ name: 'Shooter', fw: -8, side: 6, ball: true });
        run(sim, W, 0.3);
        L.dev.refill(you, 'awaken'); you.anime.meter.awaken = 1;
        // (ALL IN needs the ball: start it with a borrowed ball, then hand it back)
        E.steal(q, you, { anyPhase: true }); sim.frame();
        await awaken(c); run(sim, W, 0.2);
        L.dev.force(you, IDS.dice, 'pull'); L.activate(you, 'a1', {}); run(sim, W, DICE.roll + 0.1);
        sim.frame(); E.steal(you, q, { anyPhase: true }); run(sim, W, 0.3);
        out.pullSlot = slotId(L, you, 'a1');
        E.launchExact(q, sim.hoops[0], { fullCourt: true, timeout: 3 });
        until(sim, W, () => sim.balls.some((b) => b.shot && !b.shot.judged && b.z > 6), 2);
        const n0 = sim.balls.length + sim.world.athletes.filter((a) => a.ball).length;
        out.pullAct = L.activate(you, 'a1', {}).ok;
        out.caught = until(sim, W, () => you.ball, 3);
        out.balls = [n0, sim.balls.length + sim.world.athletes.filter((a) => a.ball).length];
        out.pullPoss = W.ok();
        sim.dispose();
      }
      const ok = out.blockAct && out.touched > 0 && out.blockedScored === false && out.blockPoss
        && out.pullSlot === IDS.pull && out.pullAct && out.caught && out.balls[0] === 1 && out.balls[1] === 1 && out.pullPoss;
      return { ok, ...out };
    });
  },

  // JACKPOT: WIN = +speed and ordinary steals at the cap for 30 s, LOSE = -10% speed for 10 s; each expires on time
  async jackpotOutcomes() {
    return withDev(async () => {
      const rows = {};
      for (const want of ['win', 'lose']) {
        const c = await court(); const { sim, you, L, W } = c;
        run(sim, W, 0.3);
        await awaken(c); run(sim, W, 0.2);
        const base = you.ath.base.runSpeed, st0 = you.d.def?.steal;
        L.dev.force(you, IDS.jackpot, want);
        const id = want === 'win' ? STATUS.win : STATUS.lose;
        let tOn = null, off = null;
        L.bus.on('status:apply', (e) => { if (e.who === you && e.status.id === id && tOn == null) tOn = L.now(); });
        L.bus.on('status:expire', (e) => { if (e.who === you && e.status.id === id) off = L.now(); });
        let rolls = 0; L.bus.on('slot:roll', (e) => { if (e.key === IDS.jackpot) rolls++; });
        const act = L.activate(you, 'a3', {}).ok;
        run(sim, W, JACKPOT.spin + JACKPOT.reveal + 0.1);
        const has = () => L.status.list(you).some((s) => s.id === id);
        const r = { act, rolls, on: has(), speed: r2(you.d.runSpeed / base), steal0: r2(st0), steal: r2(you.d.def?.steal) };
        const again = L.activate(you, 'a3', {});
        r.again = again.ok || again.reason;
        run(sim, W, (want === 'win' ? JACKPOT.winDur : JACKPOT.loseDur) + 0.5, null, { stopAtOver: false });
        r.lasted = off != null && tOn != null ? r2(off - tOn) : null;
        r.offAfter = !has(); r.speedAfter = r2(you.d.runSpeed / base); r.poss = W.ok();
        rows[want] = r;
        sim.dispose();
      }
      const w = rows.win, l = rows.lose;
      const ok = w.act && w.rolls === 1 && w.on && w.speed >= JACKPOT.winSpeed - 0.02 && w.steal > w.steal0 && w.again !== true
        && Math.abs(w.lasted - JACKPOT.winDur) < 0.2 && w.offAfter
        && l.act && l.rolls === 1 && l.on && l.speed <= JACKPOT.loseSpeed * 1.03 && Math.abs(l.lasted - JACKPOT.loseDur) < 0.2 && l.offAfter
        && w.poss && l.poss;
      return { ok, win: w, lose: l };
    });
  },

  // the WIN's dribble breaks ankles: a real dribble move (scripted arrow) knocks down an opponent close in front,
  // once per lockout, and never without the WIN
  async winAnkles() {
    return withDev(async () => {
      const one = async (win) => {
        let press = 0;
        const c = await court({ brain: () => (press-- > 0 ? { arrows: ['ArrowLeft'] } : {}) }); const { sim, you, L, W } = c;
        const q = c.add({ name: 'Def', fw: 3.5 });
        run(sim, W, 0.3);
        await awaken(c); run(sim, W, 0.2);
        if (win) { L.dev.force(you, IDS.jackpot, 'win'); L.activate(you, 'a3', {}); run(sim, W, 0.5); }
        let downs = 0; L.bus.on('status:apply', (e) => { if (e.who === q && e.status.id === STATUS.ankles && !e.refreshed) downs++; });
        const h0 = you.db.hist.length;
        press = 3; run(sim, W, 1.0);
        press = 3; run(sim, W, 1.0);           // a second move inside the 3 s lockout: no second knockdown
        return { moves: you.db.hist.length - h0, downs, poss: W.ok(), dispose: () => sim.dispose() };
      };
      const w = await one(true), n = await one(false);
      w.dispose(); n.dispose(); delete w.dispose; delete n.dispose;
      return { ok: w.moves >= 1 && w.downs === 1 && n.downs === 0 && w.poss && n.poss, win: w, none: n };
    });
  },

  // the 777 Zone: each forced outcome gives its own effects and keeps them for the whole Zone
  async zone777() {
    return withDev(async () => {
      const rows = {};
      for (const want of ['blue', 'yellow', 'triple']) {
        const c = await court(); const { sim, you, L, W } = c;
        run(sim, W, 0.3);
        const base = you.ath.base.runSpeed, r0 = you.d.shotRange;
        L.dev.refill(you, 'zone'); L.dev.force(you, IDS.zone, want);
        const z = L.activate(you, 'zone');
        run(sim, W, 0.1);
        const ids = () => L.status.list(you).map((s) => s.id).filter((i) => i.startsWith('jackpot.777')).sort().join(',');
        const r = { outcome: z.outcome, ids: ids(), speed: r2(you.d.runSpeed / base), range: r0 ? r2(you.d.shotRange / r0) : null };
        run(sim, W, ZONE777.dur - 1, null, { stopAtOver: false });
        r.late = ids(); r.outcomeLate = you.anime.zone.outcome;
        run(sim, W, 1.5, null, { stopAtOver: false });
        r.after = ids(); r.poss = W.ok();
        rows[want] = r;
        sim.dispose();
      }
      const ok = rows.blue.outcome === 'blue' && rows.blue.ids === STATUS.zSpeed && rows.blue.speed > 1.1
        && rows.yellow.outcome === 'yellow' && rows.yellow.ids === STATUS.zRange && rows.yellow.speed < 1.1
        && rows.triple.outcome === 'triple' && rows.triple.ids === [STATUS.zDribble, STATUS.zRange, STATUS.zSpeed].sort().join(',')
        && Object.values(rows).every((r) => r.late === r.ids && r.outcomeLate === r.outcome && r.after === '' && r.poss);
      return { ok, rows };
    });
  },

  // stacking: the WIN and BLUE FLASH are one speed family (the stronger counts: 1.25, not 1.5); BUST times BLUE FLASH
  // = 1.08; nothing past the caps
  async stacking() {
    return withDev(async () => {
      const c = await court(); const { sim, you, L, W } = c;
      run(sim, W, 0.3);
      const mod = () => you.ath.mods.find((m) => m.id === MOD_ID)?.caps || {};
      await awaken(c); run(sim, W, 0.2);
      L.dev.refill(you, 'zone'); L.dev.force(you, IDS.zone, 'triple'); L.activate(you, 'zone');
      L.dev.force(you, IDS.jackpot, 'win'); L.activate(you, 'a3', {}); run(sim, W, 0.5);
      const winZone = r2(mod().runSpeed?.mul ?? 1);
      L.status.remove(you, STATUS.win); L.status.remove(you, STATUS.winHands);
      L.status.apply(you, { id: STATUS.lose, cat: 'slow', family: 'speed', caps: { runSpeed: { mul: JACKPOT.loseSpeed } }, dur: 5 });
      run(sim, W, 0.05);
      const loseZone = r2(mod().runSpeed?.mul ?? 1);
      const capR = STACK_CAPS.shotRange.mul[1], capV = STACK_CAPS.shotVmax.mul[1];
      const range = mod().shotRange?.mul, vmax = mod().shotVmax?.mul;
      sim.dispose();
      const ok = winZone === JACKPOT.winSpeed && loseZone === r2(ZONE777.speed * JACKPOT.loseSpeed) && range <= capR && vmax <= capV;
      return { ok, winZone, loseZone, range, vmax };
    });
  },

  // ---------------------------------------------------------------- the odds (each table >= 2000 real rolls)
  // within 4 standard deviations of the stated odds; every roll is one activation's one draw
  async odds() {
    return withDev(async () => {
      const N = +(globalThis.process?.env?.JP_N || 2000), out = {};
      const within = (cnt, w) => { const tot = Object.values(w).reduce((a, b) => a + b, 0), n = Object.values(cnt).reduce((a, b) => a + b, 0); return Object.keys(w).every((k) => { const p = w[k] / tot, sd = Math.sqrt(n * p * (1 - p)); return Math.abs((cnt[k] || 0) - n * p) <= 4 * sd; }); };
      const frac = (cnt) => { const n = Object.values(cnt).reduce((a, b) => a + b, 0); const o = {}; for (const k in cnt) o[k] = +(cnt[k] / n).toFixed(3); o.n = n; return o; };
      // Loaded Dice and JACKPOT: real activations while awake (stage stepped; the run ended after its roll)
      {
        const c = await court(); const { sim, you, L, W } = c;
        run(sim, W, 0.3); await awaken(c); run(sim, W, 0.1);
        const dice = {}, jp = {}; let wrong = 0;
        L.bus.on('slot:roll', (e) => { if (e.who !== you) return; if (e.key === IDS.dice) dice[e.value] = (dice[e.value] || 0) + 1; else if (e.key === IDS.jackpot) jp[e.value] = (jp[e.value] || 0) + 1; else wrong++; });
        for (let i = 0; i < N; i++) {
          for (const slot of ['a1', 'a3']) {
            you.anime.awaken.left = 30;
            L.abilities.expireFollowups(you, 'test'); L.dev.resetCooldowns(you);
            if (!L.activate(you, slot, {}).ok) wrong++;
            L.stage(sim.world, SUB);
            L.abilities.endAll(you, 'test');
          }
        }
        out.dice = frac(dice); out.jackpot = frac(jp); out.diceOk = within(dice, DICE.odds); out.jackpotOk = within(jp, JACKPOT.odds); out.wrong = wrong;
        sim.dispose();
      }
      // the 777 Zone: real Zone activations
      {
        const c = await court(); const { sim, you, L, W } = c;
        run(sim, W, 0.2);
        const z = {};
        for (let i = 0; i < N; i++) { L.dev.refill(you, 'zone'); const r = L.activate(you, 'zone'); z[r.outcome] = (z[r.outcome] || 0) + 1; L.meters.endZone(you, 'test'); }
        out.zone = frac(z); out.zoneOk = within(z, ZONE777.odds);
        sim.dispose();
      }
      // Jackpot Steal's follow-up: real steals from a carrier 2 ft away, with a teammate (all three possible)
      {
        const c = await court({ ball: false }); const { sim, you, L, E, W } = c;
        const q = c.add({ name: 'Carrier', fw: 2.5, ball: true }); c.add({ name: 'Mate', fw: -12, side: 10, team: 0 });
        run(sim, W, 0.3);
        const home = { x: you.pos.x, y: you.pos.y }, qh = { x: q.pos.x, y: q.pos.y }, fac = you.facing;
        const f = {}; let miss = 0; const dbg = [];
        let nf = 0;
        L.bus.on('slot:roll', (e) => { if (e.who === you && e.key === IDS.steal) { f[e.value] = (f[e.value] || 0) + 1; nf++; } });
        let tries = 0;
        for (let i = 0; nf < N && i < N * 1.2; i++) {
          tries++;
          L.abilities.expireFollowups(you, 'test'); L.dev.resetCooldowns(you);
          { const r = L.activate(you, 'a2', {}); if (!r.ok) { miss++; if (dbg.length < 8) dbg.push([i, r.reason, !!you.ball, !!q.ball, q.down]); } }
          // (to the resolve: the roll is made there)
          let k = 0; while (L.abilities.running(you).length && k++ < 90) sim.frame();
          if (!you.ball) { miss++; if (dbg.length < 8) dbg.push([i, 'res', you.anime.slots.a2.lastFail?.reason, +Math.hypot(you.pos.x - q.pos.x, you.pos.y - q.pos.y).toFixed(2), !!q.ball, q.down, you.down]); }
          L.abilities.endAll(you, 'test');
          // the ball back to the carrier, both up, both home
          for (let j = 0; j < 300 && !(q.ball && !q.down && !you.down); j++) {
            sim.frame();
            if (you.ball) E.steal(you, q, { anyPhase: true, teammate: true });
            else if (!q.ball && sim.balls.length) E.grab(q, sim.balls[0], { anyPhase: true });
          }
          E.blink(you, home.x, home.y, { anywhere: true, stop: true, face: fac }); E.blink(q, qh.x, qh.y, { anywhere: true, stop: true });
          L.status.clear(q); L.status.clear(you);
          // (let the arms come back from the reach before the next press: a hand still out strips the give-back)
          for (let j = 0, calm = 0; j < 300 && calm < 20; j++) {
            sim.frame();
            calm = q.ball && !q.down && !you.down && !you.ball ? calm + 1 : 0;
            if (you.ball) E.steal(you, q, { anyPhase: true, teammate: true });
            else if (!q.ball && sim.balls.length) E.grab(q, sim.balls[0], { anyPhase: true });
            if (!calm) { E.blink(you, home.x, home.y, { anywhere: true, stop: true, face: fac }); E.blink(q, qh.x, qh.y, { anywhere: true, stop: true }); }
          }
          W.check();
        }
        out.steal = frac(f); out.stealOk = within(f, STEAL.weights); out.stealTries = tries; out.stealMiss = miss; out.dbg = dbg; out.stealPoss = W.ok();
        sim.dispose();
      }
      const ok = out.diceOk && out.jackpotOk && out.zoneOk && out.stealOk && out.dice.n >= N && out.jackpot.n >= N && out.zone.n >= N && out.steal.n >= N && out.stealMiss <= out.stealTries * 0.05 && out.wrong === 0 && out.stealPoss;
      return { ok, ...out };
    });
  },

  // forced outcomes are developer-only: with the dev switch off nothing can be queued and the roll is the seed's
  async forcesDevOnly() {
    const c = await court(); const { sim, you, L, W } = c;
    run(sim, W, 0.2);
    const was = DEV.on; DEV.on = false;
    let refused, refill, pending;
    try {
      refused = [IDS.steal, IDS.dice, IDS.jackpot, IDS.zone].map((k) => L.dev.force(you, k, 'x'));
      refill = L.dev.refill(you, 'zone');
      pending = [IDS.steal, IDS.dice, IDS.jackpot, IDS.zone].map((k) => L.rng.pending(you, k));
    } finally { DEV.on = was; }
    const forces = getStyle?.('jackpot')?.dev?.forces || [];
    sim.dispose();
    return { ok: refused.every((x) => x === false) && refill === false && pending.every((x) => x === 0) && forces.length === 10, refused, refill, pending, forces: forces.length };
  },

  // ---------------------------------------------------------------- the AI (src/anime/ai) plays the whole kit
  async aiUsesKit() {
    return withDev(async () => {
      const used = {};
      // 1v1: both sides Jackpot; meters refilled now and then so the awakened kit and the Zone come up
      const g1 = await aiGame({ seed: 5, secs: 240, used });
      // 2v2: Lucky Pass (both kinds) needs a teammate
      const g2 = await aiTeam({ seed: 6, secs: 200, used });
      const want = [IDS.bounce, IDS.steal, IDS.dash, IDS.stun, IDS.dice, IDS.shot, IDS.pull, IDS.jackpot, IDS.pass, IDS.passSteal, 'awaken', 'zone'];
      const missing = want.filter((k) => !used[k]);
      return { ok: missing.length === 0 && g1.poss && g2.poss, used, missing, g1: g1.sum, g2: g2.sum };
    });
  },

  // the 2v2 that once made a second ball (two defenders' hands stripping the same carrier in one substep, fixed in
  // contact/hands.js): unforced, never a second ball
  async teamOneBall() {
    return withDev(async () => {
      const g = await aiTeam({ seed: 6, secs: 200, used: {}, force: false });
      return { ok: g.poss, sum: g.sum };
    });
  },

  // determinism: the same seed plays the same game (every roll, every position)
  async determinism() {
    return withDev(async () => {
      const a = await aiGame({ seed: 12, secs: 40, used: {} }), b = await aiGame({ seed: 12, secs: 40, used: {} });
      return { ok: a.sig === b.sig && a.rolls.length > 0, rolls: a.rolls.length, same: a.sig === b.sig };
    });
  },

  // ---------------------------------------------------------------- shared systems
  async shared() {
    return withDev(async () => {
      const out = {};
      // spam: ten presses in one frame start one steal
      {
        const c = await court({ ball: false }); const { sim, you, L, W } = c;
        c.add({ name: 'Carrier', fw: 6, ball: true }); run(sim, W, 0.3);
        let starts = 0; L.bus.on('ability:start', (e) => { if (e.who === you) starts++; });
        for (let i = 0; i < 10; i++) L.activate(you, 'a2', {});
        run(sim, W, 0.1);
        out.spamStarts = starts;
        sim.dispose();
      }
      // cancel: stunned in the windup (before the commit) costs nothing
      {
        const c = await court({ ball: false }); const { sim, you, L, E, W } = c;
        c.add({ name: 'Carrier', fw: 9, ball: true }); run(sim, W, 0.3);
        let cancel = false; L.bus.on('ability:cancel', (e) => { if (e.who === you) cancel = true; });
        L.activate(you, 'a2', {}); sim.frame();
        E.stun(you, 0.5);
        run(sim, W, 0.2);
        out.cancel = cancel; out.cancelCd = r2(L.abilities.stateOf(you, getAbility(IDS.steal)).cd);
        sim.dispose();
      }
      // reset: a reset layer leaves no Jackpot status, modifier, follow-up or run behind
      {
        const c = await court(); const { sim, you, L, W } = c;
        run(sim, W, 0.2); await awaken(c); run(sim, W, 0.1);
        L.dev.force(you, IDS.jackpot, 'win'); L.activate(you, 'a3', {}); L.dev.refill(you, 'zone'); L.activate(you, 'zone');
        run(sim, W, 0.5);
        const before = L.status.list(you).length;
        L.reset();
        out.reset = { before, after: L.status.list(you).length, mod: you.ath.mods.some((m) => m.id === MOD_ID), runs: L.abilities.running(you).length, slot: slotId(L, you, 'a1') };
        sim.dispose();
      }
      // frame rates: the same steal at 20 and 144 fps gets the ball, possession whole
      out.fps = {};
      for (const fps of [20, 144]) {
        const c = await court({ ball: false }); const { sim, you, L, W } = c;
        c.add({ name: 'Carrier', fw: 6, ball: true }); run(sim, W, 0.3, null, { fps });
        L.activate(you, 'a2', {});
        let got = false; run(sim, W, 1.2, () => { if (you.ball) got = true; }, { fps });
        out.fps[fps] = got && W.ok();
        sim.dispose();
      }
      // several in one frame: the Zone and Lucky Bounce together
      {
        const c = await court(); const { sim, you, L, W } = c;
        c.add({ name: 'Def', fw: 5 }); run(sim, W, 0.3);
        L.dev.refill(you, 'zone');
        const z = L.activate(you, 'zone'), b = L.activate(you, 'a1', {});
        run(sim, W, 1.0);
        out.together = { zone: z.ok, bounce: b.ok, held: !!you.ball, poss: W.ok() };
        sim.dispose();
      }
      const ok = out.spamStarts === 1 && out.cancel && out.cancelCd === 0 && out.reset.before > 0 && out.reset.after === 0 && !out.reset.mod && out.reset.runs === 0 && out.reset.slot === IDS.bounce
        && out.fps[20] && out.fps[144] && out.together.zone && out.together.bounce && out.together.held && out.together.poss;
      return { ok, ...out };
    });
  },
};
