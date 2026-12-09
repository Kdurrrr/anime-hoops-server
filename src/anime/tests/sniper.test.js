// SNIPER (Agent 05) tests: `node tools/anime-test.mjs sniper`. Real headless games through the harness (1v1 and
// practice) and team games built the way main.js builds them (modes/team.js). Every test game checks possession every
// frame (never two holders, never a shared ball, never a second game ball, the ball always somewhere).
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { validateStyle } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { handContact } from '../../contact/hands.js';
import { arenaSurface } from '../arena.js';
import { PROFILES } from '../../athlete/profiles.js';
import { startTeamGame } from '../modes/team.js';
import { createStylesAI, registerHints } from '../ai/index.js';
import { isThree } from '../../shoot/context.js';
import { IDS, masteryOf, masterySpeed, relayContext } from '../styles/sniper/index.js';
import * as SNIPER_AI from '../styles/sniper/ai.js';
import { CFG } from '../styles/sniper/config.js';

registerHints('sniper', { ...SNIPER_AI, src: 'sniper.test' });
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const r3 = (v) => (v == null ? v : +v.toFixed(3));

// ---------------------------------------------------------------- possession guard (every frame of every test game)
function guard(sim, getMatch = () => sim.match) {
  const G = { frames: 0, doubleHold: 0, shared: 0, extraBalls: 0, noBall: 0, maxBalls: 0 };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.doubleHold++;
    if (new Set(holders.map((a) => a.ball)).size < holders.length) G.shared++;
    const m = getMatch();
    const free = sim.balls.filter((b) => !b.test && (!m?.ownsBall || m.ownsBall(b)));
    const n = holders.length + free.length;
    G.maxBalls = Math.max(G.maxBalls, n);
    if (n > 1) G.extraBalls++;
    if (n === 0 && (!m || m.phase === 'live')) G.noBall++;            // (a dead ball between plays may be off the floor)
  });
  G.ok = () => G.doubleHold === 0 && G.shared === 0 && G.extraBalls === 0;
  G.brief = () => ({ frames: G.frames, doubleHold: G.doubleHold, shared: G.shared, extraBalls: G.extraBalls, noBall: G.noBall });
  return G;
}

// a practice court: you (Sniper, holding still) with the ball
async function practice({ seed = 3, zone, brain } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { style: 'sniper', zone, brain: brain || (() => ({ hold: true })) } });
  const G = guard(sim);
  return { sim, p: sim.you, L: sim.layer, h: sim.hoops[0], G };
}
// stand at D ft straight out from the rim (offset dy), facing it (or `face` radians off)
function place(sim, p, D, { dy = 0, face = 0 } = {}) {
  const h = sim.hoops[0], x = h.x + h.dir * Math.sqrt(Math.max(0, D * D - dy * dy)), y = h.y + dy;
  sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: Math.atan2(h.y - y, h.x - x) + face });
  p.facing = Math.atan2(h.y - y, h.x - x) + face;
  return { x, y };
}
// the next judged shot of p: { made, t, rec }
function judgedOf(sim, p) {
  const out = { made: null, t: null, rec: null, n: 0 };
  sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'judged' && (e.by === p || e.rec?.by === p)) { out.n++; if (out.made == null) { out.made = e.made; out.t = sim.world.time; out.rec = e.rec; } } });
  return out;
}
// the ball back in p's hands (a test helper: the engine's own grab of the free ball)
// wait out p's shot: the motion over, every shot ball judged
function settle(sim, p) {
  sim.until(() => !sim.layer.abilities.running(p).length && !p.move?.shot && !sim.layer.engine.exactPending(p) && !sim.balls.some((b) => b.shot && !b.shot.judged), 10);
}
// settle, then take the ball back once it is low enough to catch
function getBall(sim, p) { settle(sim, p); return sim.until(() => regain(sim, p), 6); }
function regain(sim, p) {
  if (p.ball) return true;
  const fb = sim.balls.find((b) => !b.heldBy);
  if (!fb || fb.z > 4) return false;                   // (taken low, where hands are)
  return sim.layer.engine.grab(p, fb, { anyPhase: true }).ok;
}


// a team game (2v2 / 3v3) on the harness's world, built as main.js builds it; everybody standing still unless told
const STILL = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
async function team({ size = 2, seed = 7, still = true } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle', ball: false } });
  const ctx = { world: sim.world, balls: sim.balls, hoops: sim.hoops, env: sim.env, hooks: sim.hooks, surfaceAt: arenaSurface, hookFx: null, profiles: PROFILES, humanController: null };
  const g = startTeamGame(ctx, { size, seed, to: 99, youAI: true, you: sim.you });
  sim.match = g;
  if (still) for (const q of g.players) q.ctrl = STILL;
  const G = guard(sim, () => g);
  const tg = g.tg;
  const live = (holder) => { tg.giveBall(holder); tg.setPossession(g.teamOf(holder), 'test'); tg.setState('live', 'test'); tg.inb = null; };
  const put = (a, x, y) => { const h = g.hoopOf(a) || sim.hoops[0]; tg.teleport(a, x, y, Math.atan2(h.y - y, h.x - x)); a.facing = Math.atan2(h.y - y, h.x - x); };
  return { sim, g, tg, L: sim.layer, G, live, put, done: () => { g.stop(); sim.dispose(); } };
}
async function awaken(L, p, sim) { L.dev.refill(p, 'awaken'); const r = L.activate(p, 'awaken'); sim.run(1 / 60); return r; }

export const tests = {
  // ---------------------------------------------------------------- the Style is whole
  registered() {
    const bad = validateStyle('sniper');
    const abs = Object.values(IDS).filter((id) => /perfectArc|quickRelease|fullCourt|starRelay|starShot/.test(id)).map((id) => getAbility(id));
    return { ok: !bad.length && abs.every((a) => a && a.name && a.icon && a.icon.px.length <= 9 && a.icon.px.every((r) => r.length <= 9)), bad };
  },

  // ---------------------------------------------------------------- Perfect Arc: a real exact ball from range, scored on arrival
  async arcMakes() {
    return withDev(async () => {
      const { sim, p, L, G } = await practice();
      const out = [];
      for (const D of [12, 18, 24, 30, 36]) {
        getBall(sim, p); place(sim, p, D); sim.run(0.4);
        L.dev.resetCooldowns(p);
        const J = judgedOf(sim, p);
        let relT = null, relZ = null, apex = 0;
        const off = L.bus.on('sniper:release', (e) => { if (e.who === p) { relT = sim.world.time; relZ = e.ball?.z; } });
        const t0 = sim.world.time, r = L.activate(p, 'a1');
        sim.until(() => { const b = sim.balls.find((q) => q.shot && !q.shot.judged); if (b) apex = Math.max(apex, b.z); return J.made != null; }, 9);
        off();
        out.push({ D, ok: r.ok, made: J.made, release: r3(relT - t0), flight: r3(J.t - relT), apex: r3(apex), relZ: r3(relZ) });
        sim.run(1);
      }
      sim.dispose();
      // made every time, scored on arrival (a real flight), a high arc (the apex well over the rim)
      const ok = out.every((o) => o.ok && o.made === true && o.flight > 0.9 && o.apex > 14) && G.ok();
      return { ok, out, guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- Perfect Arc respects court eligibility
  async arcEligibility() {
    return withDev(async () => {
      const out = {};
      const { sim, p, L } = await practice();
      place(sim, p, 20, { face: Math.PI * 0.8 }); sim.run(0.2); p.facing = Math.atan2(sim.hoops[0].y - p.pos.y, sim.hoops[0].x - p.pos.x) + Math.PI * 0.8;
      out.facingAway = L.check(p, 'a1').reason;
      place(sim, p, 5); sim.run(0.2); out.tooClose = L.check(p, 'a1').reason;
      place(sim, p, 20); sim.run(0.2); out.ok = L.check(p, 'a1').ok;
      sim.dispose();
      // team modes: the opponent's half only
      const T = await team({ size: 2, seed: 9 });
      const s = T.g.home[1]; T.L.equip(s, 'sniper'); T.live(s);
      const atk = T.g.hoopOf(s);
      T.put(s, atk.x + atk.dir * 55, atk.y); T.sim.run(0.3);
      out.ownHalf = T.L.check(s, 'a1').reason;
      T.put(s, atk.x + atk.dir * 24, atk.y); T.sim.run(0.3);
      out.attackHalf = T.L.check(s, 'a1').ok;
      T.put(T.g.home[0], atk.x + atk.dir * 30, atk.y + 10); T.live(T.g.home[0]); T.sim.run(0.2);
      out.noBall = T.L.check(s, 'a1').reason;
      T.done();
      const ok = out.facingAway === 'not facing' && out.tooClose === 'too close' && out.ok === true && out.ownHalf === 'wrong half' && out.attackHalf === true && out.noBall === 'need ball';
      return { ok, ...out };
    });
  },

  // ---------------------------------------------------------------- guaranteed accuracy does not bypass a legitimate block
  async arcBlockable() {
    return withDev(async () => {
      const { sim, p, L, h, G } = await practice({ seed: 6 });
      const { x, y } = place(sim, p, 18);
      const blocker = sim.add({ name: 'Blocker', x: x - h.dir * 3, y: y + 1.5, brain: 'idle', ball: false });
      sim.run(0.5);
      L.dev.force(p, IDS.forceMastery, 3);                 // (mastery 2 going in: a block resets it)
      let P = null;
      const hand = () => {
        if (!P) { const b = sim.balls.find((b) => b.shot && b.by === p); if (b) { const t = 0.12; P = { x: b.x + b.vx * t, y: b.y + b.vy * t, z: b.z + b.vz * t - 16.1 * t * t }; } }
        if (P && blocker.J?.hand?.[1]) { Object.assign(blocker.J.hand[1], P); (blocker._handPrev ||= {})[1] = { ...P }; }
      };
      sim.world.stages.splice(sim.world.stages.indexOf(handContact), 0, hand);
      let block = null;
      L.bus.on('ball:block', (e) => { if (e.by === blocker) block = e; });
      const J = judgedOf(sim, p);
      const r = L.activate(p, 'a1');
      sim.until(() => masteryOf(L, p) === 2, 1);
      const before = masteryOf(L, p);
      sim.until(() => J.made != null, 8); sim.run(0.1);
      const after = masteryOf(L, p), st = L.abilities.stateOf(p, getAbility(IDS.arc));
      sim.dispose();
      return { ok: r.ok && !!block && J.made === false && before === 2 && after === 0 && st.cd > 30 && G.ok(), blocked: !!block, made: J.made, masteryBefore: before, masteryAfter: after, cooldownLeft: r3(st.cd) };
    });
  },

  // ---------------------------------------------------------------- each make speeds the next one up, to the cap
  async arcProgression() {
    return withDev(async () => {
      const { sim, p, L, G } = await practice({ seed: 4 });
      const rows = [];
      for (let i = 0; i < 6; i++) {
        getBall(sim, p); place(sim, p, 22); sim.run(0.5);
        L.dev.resetCooldowns(p);
        const n = masteryOf(L, p), J = judgedOf(sim, p);
        let rel = null; const off = L.bus.on('sniper:release', (e) => { if (e.who === p && rel == null) rel = sim.world.time; });
        const t0 = sim.world.time; L.activate(p, 'a1');
        sim.until(() => J.made != null, 8); off(); sim.run(0.2);
        rows.push({ mastery: n, speed: masterySpeed(n), release: r3(rel - t0), made: J.made });
      }
      sim.dispose();
      const m = rows.map((r) => r.mastery), t = rows.map((r) => r.release);
      const motion = t.map((x) => x - CFG.arc.aim);
      const sp = rows.map((r) => r.speed).join();
      const ok = rows.every((r) => r.made) && m.join() === '0,1,2,3,4,5' && sp === '0,0.08,0.16,0.24,0.28,0.28' && rows[5].speed === CFG.arc.masteryCap
        && motion[1] < motion[0] && motion[2] < motion[1] && motion[3] < motion[2] && motion[4] <= motion[3] && Math.abs(motion[5] - motion[4]) < 0.02
        && motion[4] / motion[0] > 1 - CFG.arc.masteryCap - 0.1 && G.ok();
      return { ok, rows };
    });
  },

  // ---------------------------------------------------------------- Quick Release: 2 points only, and quick
  async quickRange() {
    return withDev(async () => {
      const { sim, p, L, G } = await practice({ seed: 8 });
      place(sim, p, 26); sim.run(0.3);
      const three = L.check(p, 'a2').reason;
      place(sim, p, 6); sim.run(0.3);
      const close = L.check(p, 'a2').reason;
      // an ordinary jumper from 16 ft, then a Quick Release from there
      const timeShot = (fn) => { getBall(sim, p); place(sim, p, 16); sim.run(0.6); let rel = null; const t0 = sim.world.time; const J = judgedOf(sim, p);
        const off = sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'free' && e.by === p && e.why === 'shot' && rel == null) rel = sim.world.time; }); void off;
        fn(); sim.until(() => J.made != null, 6); sim.run(0.3); return { release: r3(rel - t0), made: J.made }; };
      const normal = timeShot(() => p.tryMove('shot'));
      L.dev.resetCooldowns(p);
      const quick = timeShot(() => L.activate(p, 'a2'));
      sim.dispose();
      const ok = three === 'two only' && close === 'too close' && quick.made === true && quick.release < 0.32 && quick.release < normal.release * 0.5 && G.ok();
      return { ok, three, close, normal, quick };
    });
  },

  // ---------------------------------------------------------------- Full Court (1v1): from the deep band, a real flight, scored once
  async fullCourt1v1() {
    return withDev(async () => {
      const sim = await makeSim({ seed: 12, mode: '1v1', rules: { check: false }, you: { style: 'sniper', brain: () => ({ hold: true }) }, opp: { brain: 'idle' } });
      const p = sim.you, L = sim.layer, h = sim.hoops[0], m = sim.match, G = guard(sim);
      m.poss.state = 'live';                 // (the test skips the check-up: the ball is live in your hands)
      if (!p.ball) getBall(sim, p);
      sim.layer.engine.blink(sim.opp, h.x + h.dir * 5, h.y + 14, { anywhere: true, stop: true });
      const aw = await awaken(L, p, sim);
      place(sim, p, 25); sim.run(0.2);
      const tooClose = L.check(p, 'a3').reason;
      place(sim, p, 37); sim.run(0.3);
      const J = judgedOf(sim, p), scores = [];
      L.bus.on('play:score', (e) => { if (e.who === p) scores.push({ pts: e.pts, t: sim.world.time }); });
      let relT = null, apex = 0, lifted = false; L.bus.on('sniper:release', (e) => { if (e.who === p && e.kind === 'full') relT = sim.world.time; });
      const s0 = m.score?.you ?? m.score?.human ?? null;
      const r = L.activate(p, 'a3');
      sim.until(() => { const b = sim.balls.find((q) => q.shot && !q.shot.judged); if (b) { apex = Math.max(apex, b.z); if (Object.prototype.hasOwnProperty.call(m, 'half')) lifted = true; } return J.made != null; }, 10);
      const flight = J.t - relT;
      const scoredAtRelease = scores.some((s) => s.t <= relT + 1e-6);
      sim.run(4);
      const restored = !Object.prototype.hasOwnProperty.call(m, 'half');
      const again = L.check(p, 'a3').reason, awake = !!p.anime.awaken.active;
      sim.dispose();
      const ok = aw.ok && tooClose === 'too close' && r.ok && J.made === true && J.n === 1 && scores.length === 1 && scores[0].pts === 3 && !scoredAtRelease
        && flight > 1.5 && apex > 25 && lifted && restored && !awake && again !== undefined && G.ok();
      return { ok, awakened: aw.ok, tooClose, started: r.ok, made: J.made, judgedTimes: J.n, scores, flight: r3(flight), apex: r3(apex), lifted, restored, awakeAfter: awake, again, s0 };
    });
  },

  // ---------------------------------------------------------------- Full Court (2v2): from your own half only; one score
  async fullCourtTeam() {
    return withDev(async () => {
      const T = await team({ size: 2, seed: 21 });
      const s = T.g.home[1], L = T.L; L.equip(s, 'sniper'); T.live(s);
      const atk = T.g.hoopOf(s);
      for (const o of T.g.away) T.put(o, atk.x + atk.dir * 6, atk.y + (o === T.g.away[0] ? -12 : 12));
      T.put(T.g.home[0], atk.x + atk.dir * 20, atk.y - 15);
      T.put(s, atk.x + atk.dir * 30, atk.y); T.sim.run(0.3);
      const aw = await awaken(L, s, T.sim);
      const attackHalf = L.check(s, 'a3').reason;
      T.put(s, atk.x + atk.dir * 62, atk.y + 4); T.sim.run(0.3);
      const J = judgedOf(T.sim, s); let scores = 0; L.bus.on('play:score', (e) => { if (e.who === s) scores++; });
      const sc0 = T.g.score.home;
      let relT = null; L.bus.on('sniper:release', (e) => { if (e.who === s && e.kind === 'full') relT = T.sim.world.time; });
      const r = L.activate(s, 'a3');
      T.sim.until(() => J.made != null, 10);
      const flight = J.t - relT;
      T.sim.run(4);
      const pts = T.g.score.home - sc0;
      T.done();
      const ok = aw.ok && attackHalf === 'own half only' && r.ok && J.made === true && J.n === 1 && scores === 1 && pts === 3 && flight > 2 && T.G.ok();
      return { ok, attackHalf, started: r.ok, made: J.made, judged: J.n, scores, pts, flight: r3(flight), guard: T.G.brief() };
    });
  },

  // ---------------------------------------------------------------- the chemical reaction: a relay caught in the air, shot at once
  async relayStarShot() {
    return withDev(async () => {
      const T = await team({ size: 2, seed: 31 });
      const [h0, s] = T.g.home, L = T.L; L.equip(s, 'sniper'); T.live(h0);
      const atk = T.g.hoopOf(s);
      for (const o of T.g.away) T.put(o, atk.x + atk.dir * 5, atk.y + (o === T.g.away[0] ? -14 : 14));
      T.put(h0, atk.x + atk.dir * 34, atk.y - 12); T.put(s, atk.x + atk.dir * 25, atk.y + 7); T.sim.run(0.4);
      const before = L.check(s, 'a2').reason;               // not awakened: Quick Release needs the ball
      const aw = await awaken(L, s, T.sim); T.sim.run(0.1);
      const surfaced = L.state(s).slots.a2.followup?.id;
      const J = judgedOf(T.sim, s), ev = [];
      for (const k of ['sniper:relayCall', 'sniper:relayPass', 'sniper:relayLeap', 'sniper:relay', 'sniper:shot']) L.bus.on(k, (e) => { if (e.who === s) ev.push({ k, t: r3(T.sim.world.time), air: !s.grounded, why: e.why, kind: e.kind }); });
      const r = L.activate(s, 'a2');
      T.sim.until(() => J.made != null, 6);
      const star = ev.find((e) => e.k === 'sniper:shot' && e.kind === 'star');
      const used = relayContext(L, s);
      T.done();
      const ok = aw.ok && surfaced === IDS.relay && r.ok && !!star && star.air && J.made === true && T.G.ok();
      return { ok, before, surfaced, started: r.ok, made: J.made, events: ev, after: used, guard: T.G.brief() };
    });
  },

  // ---------------------------------------------------------------- coordinated passing fails safely if no pass arrives
  async relayNoPass() {
    return withDev(async () => {
      const T = await team({ size: 3, seed: 33 });
      const [h0, s, m2] = T.g.home, L = T.L; L.equip(s, 'sniper');
      // a keyboard-driven holder (chooseShot) who never passes: the relay never throws a human's ball
      h0.ctrl = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], chooseShot: true }) };
      T.live(h0);
      const atk = T.g.hoopOf(s);
      for (const o of T.g.away) T.put(o, atk.x + atk.dir * 5, atk.y + 20);
      T.put(h0, atk.x + atk.dir * 34, atk.y - 12); T.put(s, atk.x + atk.dir * 25, atk.y + 7); T.put(m2, atk.x + atk.dir * 12, atk.y - 18); T.sim.run(0.4);
      await awaken(L, s, T.sim); T.sim.run(0.1);
      const fails = []; L.bus.on('sniper:relay', (e) => { if (e.who === s) fails.push(e.ok ? 'ok' : e.why); });
      let shots = 0; L.bus.on('sniper:shot', (e) => { if (e.who === s) shots++; });
      const r1 = L.activate(s, 'a2');
      T.sim.run(2.4);
      const kept = !!h0.ball, balls = T.sim.balls.filter((b) => !b.heldBy).length;
      const cd = L.abilities.stateOf(s, getAbility(IDS.relay)).cd;
      // after the short cooldown it can be called again; this time the holder throws it to the OTHER teammate
      T.sim.run(Math.max(0, cd) + 0.2);
      const r2 = L.activate(s, 'a2');
      let thrown = false;
      h0.ctrl = { read: (q) => { if (q.ball && !thrown) { thrown = true; return { dir: { x: 0, y: 0 }, moves: ['pass'], arrows: [], chooseShot: true, passTo: { x: m2.pos.x, y: m2.pos.y, z: 4.2, who: m2, style: 'normal' } }; } return { dir: { x: 0, y: 0 }, moves: [], arrows: [], chooseShot: true }; } };
      T.sim.run(2.6);
      const out = { first: r1.ok, second: r2.ok, fails, shots, holderKept: kept, freeBalls: balls, m2Has: !!m2.ball, sniperHas: !!s.ball, guard: T.G.brief() };
      T.done();
      out.ok = r1.ok && fails[0] === 'no pass' && kept && balls === 0 && shots === 0 && r2.ok && fails.length === 2 && !out.sniperHas && T.G.ok();
      return out;
    });
  },

  // ---------------------------------------------------------------- the Zones apply and expire exactly
  async zonesExpire() {
    return withDev(async () => {
      const out = {};
      for (const zone of [IDS.limitless, IDS.quickDraw]) {
        const { sim, p, L, G } = await practice({ seed: 14, zone });
        sim.run(0.2);
        const base = { range: p.d.shot.range, vmax: p.d.shot.vmax, prep: p.d.shot.prep, three: p.d.shot.skill.three, load: p.d.loadTime };
        L.dev.refill(p, 'zone'); const r = L.activate(p, 'zone'); sim.run(0.1);
        const on = { range: p.d.shot.range, vmax: p.d.shot.vmax, prep: p.d.shot.prep, three: p.d.shot.skill.three, load: p.d.loadTime };
        const zl = p.anime.zone.left;
        sim.run(zl + 0.3);
        const off = { range: p.d.shot.range, vmax: p.d.shot.vmax, prep: p.d.shot.prep, three: p.d.shot.skill.three, load: p.d.loadTime };
        const left = L.status.list(p).filter((s) => s.source === zone).length, zoneOn = !!p.anime.zone.active;
        sim.dispose();
        const same = Object.keys(base).every((k) => Math.abs(base[k] - off[k]) < 1e-9);
        const changed = zone === IDS.limitless ? on.range > base.range * 1.4 && on.vmax > base.vmax * 1.25 && on.three > base.three : on.prep < base.prep * 0.65 && on.load < base.load * 0.65;
        out[zone] = { ok: r.ok && changed && same && left === 0 && !zoneOn && G.ok(), base, on, off, statusesLeft: left };
      }
      return { ok: Object.values(out).every((o) => o.ok), ...out };
    });
  },

  // ---------------------------------------------------------------- Quick Draw: ordinary jumpers leave the hands about twice as fast
  async quickDrawFaster() {
    return withDev(async () => {
      const rel = async (zoneOn) => {
        const { sim, p, L } = await practice({ seed: 15, zone: IDS.quickDraw });
        if (zoneOn) { L.dev.refill(p, 'zone'); L.activate(p, 'zone'); }
        place(sim, p, 18); sim.run(0.6);
        let t = null; sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'free' && e.by === p && e.why === 'shot' && t == null) t = sim.world.time; });
        const t0 = sim.world.time; p.tryMove('shot'); sim.until(() => t != null, 3);
        const deg = p.sc.last?.launchDeg ?? null; sim.dispose();
        return { release: r3(t - t0), launchDeg: deg == null ? null : r3(deg) };
      };
      const a = await rel(false), b = await rel(true);
      return { ok: b.release < a.release * 0.62 && b.launchDeg != null, normal: a, quickDraw: b, ratio: r3(a.release / b.release) };
    });
  },

  // ---------------------------------------------------------------- Limitless: deep shots fall more often (the accuracy model, no guarantee)
  async limitlessDeep() {
    return withDev(async () => {
      const N = 60, rate = async (zoneOn) => {
        const { sim, p, L, G } = await practice({ seed: 16, zone: IDS.limitless });
        let made = 0;
        for (let i = 0; i < N; i++) {
          if (zoneOn && !p.anime.zone.active) { L.dev.refill(p, 'zone'); L.activate(p, 'zone'); }
          getBall(sim, p); place(sim, p, 34, { dy: (i % 7) - 3 }); sim.run(0.5);
          const J = judgedOf(sim, p); p.tryMove('shot'); sim.until(() => J.made != null, 8); if (J.made) made++;
          sim.run(0.2);
        }
        sim.dispose();
        return { made, pct: r3(made / N), guard: G.ok() };
      };
      const off = await rate(false), on = await rate(true);
      return { ok: on.pct > off.pct + 0.1 && on.pct < 1 && off.guard && on.guard, shots: N, off, on };
    });
  },

  // ---------------------------------------------------------------- shared: spam, cancellation, possession change in the windup
  async spamAndCancel() {
    return withDev(async () => {
      const { sim, p, L, G } = await practice({ seed: 17 });
      place(sim, p, 20); sim.run(0.4);
      const rs = []; for (let i = 0; i < 12; i++) rs.push(L.activate(p, 'a1'));
      sim.run(1 / 60); for (let i = 0; i < 6; i++) rs.push(L.activate(p, 'a1'));
      const runs = L.abilities.running(p).length, oks = rs.filter((r) => r.ok).length;
      settle(sim, p);
      // the ball knocked away during the aim: cancelled for free (the cooldown is not spent)
      getBall(sim, p); place(sim, p, 20); sim.run(0.4); L.dev.resetCooldowns(p);
      let cancel = null; L.bus.on('ability:cancel', (e) => { if (e.who === p) cancel = e.why; });
      const second = L.activate(p, 'a1'); sim.run(0.05);
      const dropped = L.engine.dropBall(p);
      sim.run(0.3);
      const st = L.abilities.stateOf(p, getAbility(IDS.arc));
      const shots = sim.balls.filter((b) => b.shot && b.by === p && !b.shot.judged).length;
      sim.dispose();
      return { ok: oks === 1 && runs === 1 && cancel === 'ball lost' && st.charges === 1 && st.cd === 0 && shots === 0 && G.ok(), activations: oks, runs, cancel, dropped: dropped.ok, second: second.ok, balls: sim.balls.map((b) => `${b.why}:${r3(b.z)}`), charges: st.charges, cd: r3(st.cd) };
    });
  },

  // ---------------------------------------------------------------- shared: a new game mid Full Court flight leaves nothing behind
  async restartMidFlight() {
    return withDev(async () => {
      const sim = await makeSim({ seed: 18, mode: '1v1', rules: { check: false }, you: { style: 'sniper', brain: () => ({ hold: true }) }, opp: { brain: 'idle' } });
      let p = sim.you, L = sim.layer, h = sim.hoops[0], m = sim.match;
      m.poss.state = 'live';
      L.engine.blink(sim.opp, h.x + h.dir * 5, h.y + 14, { anywhere: true, stop: true });
      await awaken(L, p, sim); L.dev.force(p, IDS.forceMastery, 4);
      place(sim, p, 36); sim.run(0.3);
      L.activate(p, 'a3');
      sim.until(() => sim.balls.some((b) => b.shot && !b.shot.judged && b.z > 15), 4);
      const lifted = Object.prototype.hasOwnProperty.call(m, 'half');
      sim.newGame(); sim.run(0.5);
      p = sim.you; m = sim.match;
      const after = { lifted: Object.prototype.hasOwnProperty.call(m, 'half'), statuses: L.status.list(p).length, mastery: masteryOf(L, p), awake: !!p.anime.awaken.active, exact: L.engine.exactPending(p), errors: L.errors.length };
      sim.dispose();
      return { ok: lifted && !after.lifted && after.statuses === 0 && after.mastery === 0 && !after.awake && !after.exact && after.errors === 0, liftedDuring: lifted, after };
    });
  },

  // ---------------------------------------------------------------- shared: the same at 30 and 144 frames a second; a paused sim stands still
  async framerates() {
    return withDev(async () => {
      const one = async (fps) => {
        const { sim, p, L } = await practice({ seed: 19 });
        place(sim, p, 22); sim.run(0.5, null, { fps });
        let rel = null; L.bus.on('sniper:release', (e) => { if (e.who === p) rel = sim.world.time; });
        const J = judgedOf(sim, p), t0 = sim.world.time; L.activate(p, 'a1');
        sim.until(() => J.made != null, 8, { fps });
        sim.dispose();
        return { release: r3(rel - t0), made: J.made };
      };
      const a = await one(30), b = await one(144);
      // a paused sim (hooks.freeze 0): nothing advances, the run waits
      const { sim, p, L } = await practice({ seed: 19 });
      place(sim, p, 22); sim.run(0.5); L.activate(p, 'a1');
      sim.hooks.freeze.push(() => 0);
      const t = L.abilities.running(p)[0]?.t; sim.run(1); const t2 = L.abilities.running(p)[0]?.t;
      sim.dispose();
      return { ok: a.made && b.made && Math.abs(a.release - b.release) < 1 / 30 + 1e-6 && t === t2, fps30: a, fps144: b, pausedRunT: [t, t2] };
    });
  },

  // ---------------------------------------------------------------- AI vs AI: two Snipers in a long 1v1 use their kit, sensibly
  async aiLong1v1() {
    const play = async (seed) => {
      const sim = await makeSim({ seed, mode: '1v1', you: { style: 'sniper', zone: IDS.limitless }, opp: { style: 'sniper', zone: IDS.quickDraw } });
      const G = guard(sim);
      const ai = createStylesAI({ layer: sim.layer, getMatch: () => sim.match, isHuman: () => false, seed, hooks: sim.hooks, autoLoad: false });
      const used = {}, refused = {}, shots = [];
      sim.layer.bus.on('ability:start', (e) => { used[e.ab.id] = (used[e.ab.id] || 0) + 1; });
      sim.layer.bus.on('awaken:start', () => { used.awaken = (used.awaken || 0) + 1; });
      sim.layer.bus.on('zone:on', (e) => { used[e.zone.id] = (used[e.zone.id] || 0) + 1; });
      sim.layer.bus.on('sniper:shot', (e) => shots.push({ kind: e.kind, D: r3(Math.hypot(e.hoop.x - e.who.pos.x, e.hoop.y - e.who.pos.y)) }));
      sim.layer.bus.on('ability:fail', (e) => { if (!e.rejected) refused[e.reason] = (refused[e.reason] || 0) + 1; });
      sim.run(240, null, { stopAtOver: false });
      const score = sim.match ? `${sim.match.score?.you ?? '?'}-${sim.match.score?.ai ?? '?'}` : null;
      const out = { used, failed: refused, shots: shots.length, arcFrom: shots.filter((s) => s.kind === 'arc').map((s) => s.D), score, errors: sim.layer.errors.length + ai.errors.length, guard: G.brief(), gok: G.ok() };
      ai.dispose(); sim.dispose();
      return out;
    };
    const a = await play(41), b = await play(41);
    const same = JSON.stringify(a) === JSON.stringify(b);
    const sensible = a.arcFrom.every((d) => d >= CFG.arc.minDist);
    return { ok: (a.used[IDS.arc] || 0) >= 2 && (a.used[IDS.quick] || 0) >= 1 && a.errors === 0 && a.gok && same && sensible, deterministic: same, ...a };
  },

  // ---------------------------------------------------------------- AI 2v2: Snipers on both teams, awakened kit used (Full Court, the relay)
  async aiTeam() {
    return withDev(async () => {
      const T = await team({ size: 2, seed: 43, still: false });
      const ai = createStylesAI({ layer: T.L, getMatch: () => T.g, isHuman: () => false, seed: 43, hooks: T.sim.hooks, autoLoad: false });
      for (const q of T.g.players) T.L.equip(q, 'sniper', { zone: q.rec.team ? IDS.quickDraw : IDS.limitless });
      const used = {};
      T.L.bus.on('ability:start', (e) => { used[e.ab.id] = (used[e.ab.id] || 0) + 1; });
      T.L.bus.on('awaken:start', () => { used.awaken = (used.awaken || 0) + 1; });
      T.L.bus.on('sniper:relay', (e) => { const k = e.ok ? 'relayOk' : `relay:${e.why}`; used[k] = (used[k] || 0) + 1; });
      // (the meters filled every 40 s so the awakened kit comes up in a 4-minute test; the AI decides when)
      for (let k = 0; k < 6; k++) { if (k) for (const q of T.g.players) T.L.dev.refill(q, 'both'); T.sim.run(40, null, { stopAtOver: false }); }
      const out = { used, score: `${T.g.score.home}-${T.g.score.away}`, errors: T.L.errors.length + ai.errors.length, guard: T.G.brief(), aiStats: ai.stats };
      const gok = T.G.ok();
      ai.dispose(); T.done();
      out.ok = gok && out.errors === 0 && (used[IDS.arc] || 0) >= 2 && (used.awaken || 0) >= 1;
      return out;
    });
  },
};
