// GIANT through the play layer (directive 08 s.7, s.17 "Giant"; docs/anime/giant.md s.8): Post-Form in the action slot
// with its protection and its reservation, the three contextual finishes through the universal dunk / a launched hook /
// the universal shot, the jump escape, Charge's swept knockdowns (only opponents in the path, once each), Snatch Block
// as a capture volume on the block system, the awakened dunks (Nothing Against Me once, Contact Dunk twice), and
// POSTERIZER (ordinary blocks can't touch his dunks; the 2-point area speed boost on crossing). Every test checks,
// every frame, one ball and at most one holder, and that every displaced body ends in court, apart and in control.
//   node tools/anime-test.mjs play-giant
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { FINISH_EV } from '../play/finish.js';
import { postVariant, ZONE_SPEED } from '../styles/giant/index.js';
import { slotId } from '../styles/giant/play.js';
import { POST, CHARGE, NAM, CONTACT, ZONE } from '../styles/giant/config.js';
import * as DP from '../styles/giant/displace.js';
import { getAbility } from '../core/ability.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + sim.balls.filter((b) => !b.heldBy && !b.test).length > 1) G.balls++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, bad: G.bad });
  return G;
}
async function withPractice({ seed = 5 } = {}, fn) {
  const was = DEV.on; DEV.on = true;               // (dev: cooldown resets between the cases of one test)
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'giant', brain: () => ({ hold: true }) } });
  if (!sim.layer.play) sim.layer.play = sim.play;
  sim.you.animeTeam = 0;
  const G = guard(sim);
  try { return await fn({ sim, p: sim.you, L: sim.layer, h: sim.hoops[0], G }); } finally { sim.dispose(); DEV.on = was; }
}
// stand D ft straight out from the rim (lat across), facing it; the ball comes to p unless someone holds it
function place(sim, p, D, lat = 0, { ball = true } = {}) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat;
  const f = Math.atan2(c.y - y, c.x - x);
  sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
  p.facing = p.bodyFacing = f; p.vel.x = 0; p.vel.y = 0;
  if (ball && !p.ball && !sim.world.athletes.some((a) => a.ball)) { for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); sim.play.ball.restart(p, {}); }
  return { x, y, f };
}
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r3(sim.world.time), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function other(sim, D, lat = 0, { name = 'D', team = 1, brain = 'idle' } = {}) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat;
  const a = sim.add({ name, x, y, brain, facing: Math.atan2(y - c.y, x - c.x) });
  a.animeTeam = team;
  sim.layer.engine.blink(a, x, y, { anywhere: true, stop: true, face: Math.atan2(y - c.y, x - c.x) });
  return a;
}
const slotOn = (sim, p, id) => sim.play.actions.runs(p).some((r) => r.id === slotId(id));
const usesOf = (L, p, id) => L.abilities.stateOf(p, getAbility(id))?.uses;
const again = (L, p) => L.dev.resetCooldowns(p);     // (also clears the slot's refusal lock)
const awaken = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });
// every body a GIANT move displaced is back: on his feet, in control, inside the walls, not inside anyone
function recovered(sim, bodies) {
  const W = sim.play.loose.walls(), out = [];
  for (const q of bodies) {
    const st = sim.layer.status;
    const held = [DP.STATUS.posted, DP.STATUS.knock, DP.STATUS.cine, DP.STATUS.slide].filter((id) => st.has(q, id));
    const inside = q.pos.x > W.x0 && q.pos.x < W.x1 && q.pos.y > W.y0 && q.pos.y < W.y1;
    const others = sim.world.athletes.filter((a) => a !== q), near = Math.min(...others.map((a) => dist(a.pos, q.pos)));
    const who = others.find((a) => dist(a.pos, q.pos) === near)?.name;
    out.push({ name: q.name, down: !!q.down, held, inside, sep: r3(near), nearest: who, reg: !!DP.displaced(sim.layer, q), ok: !q.down && !held.length && inside && near > 1.2 && !DP.displaced(sim.layer, q) });
  }
  return { ok: out.every((o) => o.ok), bodies: out };
}

export const tests = {
  // C: valid targets - no defender in range, a teammate only: refused; an opponent within 7 ft: the post-up (slot,
  // reservation, steal i-frames through engage and push)
  async postFormTargets() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 12); sim.run(0.2, null, NO_STOP);
      const none = L.activate(p, 'a1', {});
      const mate = other(sim, 9.5, 0, { name: 'Mate', team: 0 }); sim.run(0.2, null, NO_STOP);
      again(L, p); const withMate = L.activate(p, 'a1', {});
      sim.world.remove(mate);
      const far = other(sim, 3, 0, { name: 'Far' }); sim.run(0.2, null, NO_STOP);
      again(L, p); const tooFar = L.activate(p, 'a1', {});
      sim.world.remove(far);
      const d = other(sim, 9.5); sim.run(0.2, null, NO_STOP);
      again(L, p); const r = L.activate(p, 'a1', {});
      const seen = {};
      sim.run(1.4, (S) => {
        const run = S.play.actions.runs(p).find((x) => x.id === slotId('giant.postForm'));
        if (run && !seen[run.phase]) seen[run.phase] = { steal: !!S.play.protect.has(p, PROT.STEAL), reserved: !!S.play.reserve.of(d) };
      }, NO_STOP);
      const ok = !none.ok && none.reason === 'no defender' && !withMate.ok && !tooFar.ok && r.ok && seen.engage?.steal && seen.push?.steal && seen.push.reserved && G.ok();
      return { ok, none: none.reason, mate: withMate.reason, tooFar: tooFar.reason, post: r.ok, seen, guard: G.brief() };
    });
  },

  // the back-down: ~2 s walking the defender toward the rim at the post speed; the defender stays in front, in contact
  // and never inside GIANT; the ball is kept; afterwards he is free (control, in court, apart)
  async postFormPush() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 16); const d = other(sim, 13.5); sim.run(0.3, null, NO_STOP);
      const c = sim.hoops[0].rimCenter(), d0 = dist(p.pos, c);
      const r = L.activate(p, 'a1', {});
      let minSep = Infinity, ahead = true;
      sim.run(POST.engage + POST.push + 0.1, () => {
        minSep = Math.min(minSep, dist(p.pos, d.pos));
        if (dist(d.pos, c) > dist(p.pos, c) + 0.05) ahead = false;
      }, NO_STOP);
      const moved = d0 - dist(p.pos, c);
      sim.run(0.6, null, NO_STOP);
      const rec = recovered(sim, [d]);
      const want = POST.speed * POST.push;
      const ok = r.ok && Math.abs(moved - want) < 1.2 && minSep > 1.6 && ahead && !!p.ball && rec.ok && G.ok();
      return { ok, moved: r3(moved), want: r3(want), minSep: r3(minSep), ahead, ball: !!p.ball, rec, guard: G.brief() };
    });
  },

  // the contextual finish is a pure function of the distance and the stick: dunk <= 6 ft, hook <= 14 ft, step-back
  // beyond or with the stick away from the rim; the slot shows it and follows it as he backs in
  async postVariants() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      const h = sim.hoops[0], away = { x: h.dir, y: 0 }, toward = { x: -h.dir, y: 0 };
      const pure = {};
      for (const D of [4, 6, 9, 14, 18]) { place(sim, p, D); pure[D] = { none: postVariant(p, L, { stick: null }).id, away: postVariant(p, L, { stick: away }).id, toward: postVariant(p, L, { stick: toward }).id }; }
      const same = postVariant(p, L, { stick: null }).id === postVariant(p, L, { stick: null }).id;
      // in play: from 11 ft the slot shows the hook, then the dunk once he is inside 6 ft
      place(sim, p, 11); const d = other(sim, 8.5); sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a1', {});
      const shown = [];
      sim.run(POST.engage + POST.push, () => { const id = L.abilities.current(p, 'a1'); if (shown[shown.length - 1] !== id) shown.push(id); }, NO_STOP);
      void d;
      const ok = pure[4].none === 'giant.postDunk' && pure[4].away === 'giant.postDunk' && pure[9].none === 'giant.postHook' && pure[9].away === 'giant.postStep'
        && pure[9].toward === 'giant.postHook' && pure[14].none === 'giant.postHook' && pure[18].none === 'giant.postStep' && same
        && shown.includes('giant.postHook') && shown.includes('giant.postDunk') && shown.indexOf('giant.postHook') < shown.indexOf('giant.postDunk') && G.ok();
      return { ok, pure, shown, guard: G.brief() };
    });
  },

  // Post Dunk: the defender shoved aside (knockback, then control back), the universal dunk, scored once
  async postDunkScoresOnce() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 8); const d = other(sim, 5.5); sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [SHOOT_EV.SCORED, EV.ACT_START, 'giant:finish', 'giant:displace']);
      L.activate(p, 'a1', {});
      sim.until(() => L.abilities.current(p, 'a1') === 'giant.postDunk', 2.5);
      const fu = L.abilities.current(p, 'a1');
      const r = L.activate(p, 'a1', {});
      sim.run(3, null, NO_STOP); ev.off();
      const scored = ev.filter((e) => e.type === SHOOT_EV.SCORED);
      const shove = ev.find((e) => e.type === 'giant:displace' && e.kind === 'knockback');
      const rec = recovered(sim, [d]);
      const ok = fu === 'giant.postDunk' && r.ok && !!shove && ev.some((e) => e.type === EV.ACT_START && e.act === ACT.DUNK && e.who === p) && scored.length === 1 && scored[0].kind === 'dunk' && rec.ok && G.ok();
      return { ok, followup: fu, finish: r.ok, shove: !!shove, scored: scored.map((e) => e.kind), rec, guard: G.brief() };
    });
  },

  // Post Hook: the turn away from the defender and a launched hook on its own arc (one seeded roll on its stream)
  async postHookReleases() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 13); const d = other(sim, 10.5); sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [SHOOT_EV.RELEASE, 'giant:finish']);
      L.activate(p, 'a1', {});
      sim.run(POST.engage + 0.3, null, NO_STOP);
      const fu = L.abilities.current(p, 'a1');
      const r = L.activate(p, 'a1', {});
      sim.run(3, null, NO_STOP); ev.off();
      const rel = ev.find((e) => e.type === 'giant:finish' && e.stage === 'release');
      const rec = recovered(sim, [d]);
      const ok = fu === 'giant.postHook' && r.ok && !!rel && rel.odds > 0.4 && rel.odds < 0.8 && !p.ball && rec.ok && G.ok();
      return { ok, followup: fu, finish: r.ok, release: rel ? { d: r3(rel.d), odds: r3(rel.odds), made: rel.made } : null, rec, guard: G.brief() };
    });
  },

  // Step-back: the stick away from the rim at 9 ft (inside hook range) picks it; the step makes separation, then the
  // universal jump shot
  async postStepBack() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      const h = sim.hoops[0];
      place(sim, p, 10); const d = other(sim, 7.5); sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a1', {});
      sim.run(POST.engage + 0.2, null, NO_STOP);
      const ev = listen(sim, [EV.ACT_START, 'giant:finish']);
      sim.world.frameInputs?.set?.(p, { dir: { x: h.dir, y: 0 } });
      const v = postVariant(p, L, { stick: { x: h.dir, y: 0 } }).id;
      sim.layer.abilities.unlockFollowup(p, 'a1', L.abilities.running(p)[0].ab, v, 1, {});
      const fu = L.abilities.current(p, 'a1');
      const r = L.activate(p, 'a1', {});
      const sep0 = dist(p.pos, d.pos);
      sim.run(2.5, null, NO_STOP); ev.off();
      const plant = ev.find((e) => e.type === 'giant:finish' && e.stage === 'plant');
      const sep = plant ? dist(plant.at, d.pos) : 0;
      const shot = ev.some((e) => e.type === EV.ACT_START && e.act === ACT.SHOOT && e.who === p);
      const rec = recovered(sim, [d]);
      const ok = fu === 'giant.postStep' && r.ok && sep - sep0 > 3 && shot && rec.ok && G.ok();
      return { ok, followup: fu, finish: r.ok, sep0: r3(sep0), sep: r3(sep), shot, rec, guard: G.brief() };
    });
  },

  // the escape (config POST.escape, on): a jump inside the window breaks the post-up - the finish is gone, GIANT keeps
  // the ball; a jump before the window does nothing
  async postEscape() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      const run = async (jumpAt) => {
        place(sim, p, 16); const d = other(sim, 13.5, 0, { name: `D${jumpAt}` }); sim.run(0.3, null, NO_STOP);
        const ev = listen(sim, ['giant:post']);
        L.dev.resetCooldowns(p);
        const r = L.activate(p, 'a1', {});
        sim.run(POST.engage + jumpAt, null, NO_STOP);
        const j = sim.play.input.press(d, ACT.JUMP);
        sim.run(0.4, null, NO_STOP);
        const fu = L.abilities.current(p, 'a1');
        sim.run(POST.push + 0.5, null, NO_STOP); ev.off();
        const esc = ev.some((e) => e.stage === 'escape');
        const out = { post: r.ok, jump: !!(j.ok || j.buffered), escaped: esc, slotAfter: fu, ball: !!p.ball, rec: recovered(sim, [d]).ok };
        sim.world.remove(d);
        return out;
      };
      const inWin = await run(POST.escape.from + 0.3);
      const early = await run(0.1);
      const ok = POST.escape.on && inWin.post && inWin.jump && inWin.escaped && inWin.slotAfter === 'giant.postForm' && inWin.ball && inWin.rec
        && early.post && early.jump && !early.escaped && early.ball && early.rec && G.ok();
      return { ok, inWin, early, guard: G.brief() };
    });
  },

  // V on ball: the swept dash knocks down the opponents in its path, each once; one off the path stays up; a teammate
  // in the path is never knocked down; the ball is kept; all of them get up in court, apart
  async chargeHitsPathOnce() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 24);
      const a = other(sim, 19, 0.4, { name: 'A' }), b = other(sim, 22, -6, { name: 'B' }), off = other(sim, 21, 7, { name: 'Off' });
      // the path: from 24 ft across the lane (-y), A ahead of him, B in the line further on, Off well wide
      sim.layer.engine.blink(a, p.pos.x, p.pos.y - 3.5, { anywhere: true, stop: true });
      sim.layer.engine.blink(b, p.pos.x + 0.5, p.pos.y - 7.5, { anywhere: true, stop: true });
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [EV.ANKLE, 'giant:charge']);
      const r = L.activate(p, 'a2', { dir: { x: 0, y: -1 } });
      sim.run(CHARGE.lower + CHARGE.dash + CHARGE.plant + 0.2, null, NO_STOP);
      const downs = (q) => ev.filter((e) => e.type === EV.ANKLE && e.who === q && e.state === 'down').length;
      const hits = ev.filter((e) => e.type === 'giant:charge' && e.stage === 'hit').map((e) => e.victim.name);
      sim.run(2.5, null, NO_STOP);
      const rec = recovered(sim, [a, b, off]);
      // a teammate standing in the lane
      L.dev.resetCooldowns(p);
      place(sim, p, 24);
      const mate = other(sim, 24, 0, { name: 'Mate', team: 0 });
      sim.layer.engine.blink(mate, p.pos.x, p.pos.y - 4, { anywhere: true, stop: true });
      sim.world.remove(a); sim.world.remove(b); sim.world.remove(off);
      sim.run(0.3, null, NO_STOP);
      const ev2 = listen(sim, [EV.ANKLE]);
      const r2 = L.activate(p, 'a2', { dir: { x: 0, y: -1 } });
      sim.run(1.2, null, NO_STOP); ev2.off(); ev.off();
      const ok = r.ok && downs(a) === 1 && downs(b) === 1 && downs(off) === 0 && hits.length === 2 && new Set(hits).size === 2 && rec.ok
        && r2.ok && !ev2.some((e) => e.who === mate) && !mate.down && !!p.ball && G.ok();
      return { ok, hits, downs: { A: downs(a), B: downs(b), Off: downs(off) }, rec, mate: { down: !!mate.down, hit: ev2.some((e) => e.who === mate) }, ball: !!p.ball, guard: G.brief() };
    });
  },

  // V off ball: Snatch Block needs an opponent's shot starting within range (refused otherwise); in time and close it
  // captures the ball through the block system (GIANT holds it); a late or far jump gets nothing (cooldown spent)
  async snatchTimingAndCapture() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      const s = other(sim, 15, 0, { name: 'Shooter' });
      place(sim, p, 11, 0, { ball: false });
      for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1);
      if (p.ball) sim.play.ball.loose(p, {});
      for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1);
      sim.play.ball.restart(s, {});
      sim.run(0.3, null, NO_STOP);
      // any time (the user's tuning 2026-12-06): with no shot he still jumps; let it land, then the real one
      const idle = L.activate(p, 'a2', {});
      sim.run(1.6, null, NO_STOP); place(sim, p, 11, 0, { ball: false }); sim.run(0.2, null, NO_STOP);
      again(L, p);
      const ev = listen(sim, [EV.BLOCK, 'giant:snatch', SHOOT_EV.RELEASE]);
      const c = sim.hoops[0].rimCenter();
      sim.play.shoot.begin(s, { aim: { x: c.x, y: c.y }, hold: false });
      sim.run(0.05, null, NO_STOP);
      const r = L.activate(p, 'a2', {});
      sim.run(1.6, null, NO_STOP);
      const blk = ev.find((e) => e.type === EV.BLOCK && e.who === p);
      const caught = { activate: r.ok, reason: r.reason, block: blk?.source ?? null, holds: !!p.ball, shooterHolds: !!s.ball };
      // a miss: from far away, GIANT can't reach the ball - nothing happens to it, the cooldown is spent
      L.dev.resetCooldowns(p);
      if (p.ball) sim.play.ball.loose(p, {});
      for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1);
      sim.play.ball.restart(s, {});
      place(sim, p, 30, 0, { ball: false });
      sim.run(0.4, null, NO_STOP);
      const ev2 = listen(sim, [EV.BLOCK, 'ability:resolve']);
      sim.play.shoot.begin(s, { aim: { x: c.x, y: c.y }, hold: false });
      sim.run(0.05, null, NO_STOP);
      const r2 = L.activate(p, 'a2', {});
      sim.run(1.6, null, NO_STOP); ev.off(); ev2.off();
      const res = ev2.find((e) => e.type === 'ability:resolve' && e.ab?.id === 'giant.snatch');
      const missed = { activate: r2.ok, reason: r2.reason, resolved: res ? res.ok : null, blocks: ev2.filter((e) => e.type === EV.BLOCK && e.who === p).length, holds: !!p.ball, cd: r3(L.abilities.stateOf(p, getAbility('giant.snatch'))?.cd ?? null) };
      const ok = idle.ok && caught.activate && caught.block === 'giant.snatch' && caught.holds && !caught.shooterHolds
        && missed.activate && missed.resolved === false && missed.blocks === 0 && !missed.holds && missed.cd > 0 && G.ok();
      return { ok, idle: idle.ok || idle.reason, caught, missed, guard: G.brief() };
    });
  },

  // the user's tuning (2026-12-06): Snatch any time, higher, a bigger area, and in the air it takes anything near -
  // an opponent's pass flying past him (an interception) and a loose ball in the air; a teammate's pass is left alone
  async snatchAnytimeGrabs() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      const clear = () => { if (p.ball) sim.play.ball.loose(p, {}); for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); };
      // 1. an opponent's pass across him: he presses as it comes, jumps, takes it in the air
      const A = other(sim, 20, -14, { name: 'A' }), B = other(sim, 20, 14, { name: 'B' });
      place(sim, p, 20, 0, { ball: false }); clear(); sim.play.ball.restart(A, {});
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, ['giant:snatch', EV.INTERCEPT].filter(Boolean));
      const t = sim.play.pass.throw(A, { to: B, speed: 22 });
      let r = null, zMax = 0;
      sim.run(1.6, () => {
        const F = sim.play.ball.flight?.();
        if (!r && F?.ball && Math.hypot(F.ball.x - p.pos.x, F.ball.y - p.pos.y) < 9) r = L.activate(p, 'a2', {});
        zMax = Math.max(zMax, p.z || 0);
      }, NO_STOP);
      const pass = { thrown: !!t?.ok, activate: r?.ok ?? null, reason: r?.reason ?? null, holds: !!p.ball, bHolds: !!B.ball, zMax: r3(zMax) };
      // 2. a loose ball popped up over him (a tip): he jumps and takes it
      again(L, p); sim.run(1.2, null, NO_STOP); clear();
      sim.play.ball.restart(A, {}); place(sim, A, 20, 2, { ball: false }); sim.run(0.1, null, NO_STOP);
      sim.play.ball.loose(A, { vel: { x: 0, y: -4, z: 14 } });
      sim.run(0.25, null, NO_STOP);
      const r2 = L.activate(p, 'a2', {});
      sim.run(1.6, null, NO_STOP);
      const loose = { activate: r2.ok, reason: r2.reason, holds: !!p.ball };
      // 3. nothing near, no shot: he still jumps (any time), lands, the cooldown is spent, nothing taken
      again(L, p); sim.run(1.2, null, NO_STOP); clear(); sim.play.ball.restart(A, {});
      place(sim, A, 40, -14, { ball: false }); place(sim, p, 20, 0, { ball: false }); sim.run(0.2, null, NO_STOP);
      let z3 = 0;
      const r3a = L.activate(p, 'a2', {});
      sim.run(1.6, () => { z3 = Math.max(z3, p.z || 0); }, NO_STOP);
      const idle = { activate: r3a.ok, zMax: r3(z3), holds: !!p.ball, aHolds: !!A.ball, landed: p.grounded !== false };
      ev.off();
      const caughtKinds = ev.filter((e) => e.type === 'giant:snatch' && e.stage === 'capture').map((e) => e.kind);
      const ok = pass.thrown && pass.activate && pass.holds && !pass.bHolds && loose.activate && loose.holds
        && idle.activate && idle.zMax > 3.5 && !idle.holds && idle.aHolds && idle.landed && G.ok();
      return { ok, pass, loose, idle, caughtKinds, guard: G.brief() };
    });
  },

  // NOTHING AGAINST ME: needs the Awakening; overpowers the defender to the rim, dunks (unblockable by anyone), pins
  // him; scores once; consumed - a second press is refused; he gets up in court, apart
  async namOnce() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 14); const d = other(sim, 11.5); sim.run(0.3, null, NO_STOP);
      const pre = L.abilities.current(p, 'a1');
      await awaken(L, p); sim.run(0.2, null, NO_STOP);
      place(sim, p, 14); sim.layer.engine.blink(d, sim.hoops[0].rimCenter().x + sim.hoops[0].dir * 11.5, d.pos.y, { anywhere: true, stop: true });
      sim.run(0.2, null, NO_STOP);
      const slot = L.abilities.current(p, 'a1');
      const ev = listen(sim, [SHOOT_EV.SCORED, 'giant:nam', EV.ANKLE, FINISH_EV.RIM]);
      let unblock = false;
      const r = L.activate(p, 'a1', {});
      sim.run(4, (S) => { if (S.play.protect.has(p, PROT.BLOCK_ABILITY)) unblock = true; }, NO_STOP);
      const scored = ev.filter((e) => e.type === SHOOT_EV.SCORED);
      const pinned = ev.some((e) => e.type === 'giant:nam' && e.stage === 'pin' && e.ok);
      const uses = usesOf(L, p, 'giant.nam');
      sim.run(1.5, null, NO_STOP);
      const rec = recovered(sim, [d]);
      place(sim, p, 10); sim.layer.engine.blink(d, sim.hoops[0].rimCenter().x + sim.hoops[0].dir * 7.5, d.pos.y, { anywhere: true, stop: true });
      sim.run(0.3, null, NO_STOP);
      again(L, p); const twice = L.activate(p, 'a1', {}); ev.off();
      const ok = pre === 'giant.postForm' && slot === 'giant.nam' && r.ok && unblock && scored.length === 1 && scored[0].kind === 'dunk' && pinned && uses === 0
        && !twice.ok && twice.reason === 'used' && rec.ok && G.ok();
      return { ok, pre, slot, nam: r.ok, reason: r.reason, unblockableByAll: unblock, scored: scored.map((e) => e.kind), pinned, uses, again: twice.reason, rec, guard: G.brief() };
    }));
  },

  // CONTACT DUNK: twice per Awakening (2 -> 1 -> 0), cooldown resets never give a use back; the nearest opponent is
  // pulled in front and dunked on; each dunk scores once; everyone recovers
  async contactDunkTwice() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 12); const d = other(sim, 25, 12); sim.run(0.3, null, NO_STOP);
      await awaken(L, p); sim.run(0.2, null, NO_STOP);
      const uses = [usesOf(L, p, 'giant.contactDunk')];
      const out = [];
      for (let i = 0; i < 3; i++) {
        L.dev.resetCooldowns(p);
        place(sim, p, 10, 0);
        sim.layer.engine.blink(d, sim.hoops[0].rimCenter().x + sim.hoops[0].dir * 25, sim.hoops[0].rimCenter().y + 12, { anywhere: true, stop: true });
        sim.run(0.3, null, NO_STOP);
        const ev = listen(sim, [SHOOT_EV.SCORED, 'giant:cd']);
        const from = { ...d.pos };
        const r = L.activate(p, 'a3', {});
        sim.run(3, null, NO_STOP); ev.off();
        const pull = ev.find((e) => e.type === 'giant:cd' && e.stage === 'pull');
        out.push({ ok: r.ok, reason: r.reason, scored: ev.filter((e) => e.type === SHOOT_EV.SCORED).length, pulled: r3(pull ? dist(from, pull.to) : 0) });
        uses.push(usesOf(L, p, 'giant.contactDunk'));
        sim.run(1.2, null, NO_STOP);
      }
      const rec = recovered(sim, [d]);
      const ok = uses[0] === CONTACT.uses && uses[1] === 1 && uses[2] === 0 && uses[3] === 0 && out[0].ok && out[1].ok && !out[2].ok
        && out[0].scored === 1 && out[1].scored === 1 && out[0].pulled > 10 && rec.ok && G.ok();
      return { ok, uses, runs: out, rec, guard: G.brief() };
    }));
  },

  // POSTERIZER: the speed boost on crossing into the 2-point area, off on crossing out, never stacked; his dunks carry
  // the ordinary-block protection (PROT.BLOCK) and not the ability one; an ordinary block jump at the dunk doesn't
  // block it
  async posterizer() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 30, 0); sim.run(0.2, null, NO_STOP);
      L.dev.refill(p, 'zone'); const z = L.activate(p, 'zone');
      sim.run(0.2, null, NO_STOP);
      const n = () => (sim.layer.status.list?.(p) || []).filter((s) => s.id === ZONE_SPEED).length || (sim.layer.status.has(p, ZONE_SPEED) ? 1 : 0);
      const ev = listen(sim, ['giant:zone']);
      const outside = n();
      place(sim, p, 15, 0); sim.run(0.1, null, NO_STOP);
      const inside = n();
      place(sim, p, 13, 0); sim.run(0.1, null, NO_STOP);
      const stillOne = n();
      place(sim, p, 30, 0); sim.run(0.1, null, NO_STOP);
      const outAgain = n();
      const cross = ev.filter((e) => e.stage === 'enter' || e.stage === 'exit').map((e) => e.stage);
      // a dunk with a shot-blocker under the rim who jumps at it
      place(sim, p, 9, 0);
      const d = other(sim, 4, 0.8, { name: 'Blocker' });
      sim.run(0.3, null, NO_STOP);
      const ev2 = listen(sim, [EV.BLOCK, SHOOT_EV.SCORED, EV.ACT_START]);
      const dk = sim.play.input.press(p, ACT.DUNK, {});
      let prot = { block: false, ability: false }, jumped = false;
      sim.run(2.5, (S) => {
        if (S.play.actions.is(p, ACT.DUNK)) { if (S.play.protect.has(p, PROT.BLOCK)) prot.block = true; if (S.play.protect.has(p, PROT.BLOCK_ABILITY)) prot.ability = true; }
        if (!jumped && S.play.actions.is(p, ACT.DUNK) && S.play.actions.can(d, ACT.JUMP).ok) { jumped = true; S.play.input.press(d, ACT.JUMP, { toward: { x: p.pos.x, y: p.pos.y } }); }
      }, NO_STOP);
      ev.off(); ev2.off();
      const blocks = ev2.filter((e) => e.type === EV.BLOCK).length, scored = ev2.filter((e) => e.type === SHOOT_EV.SCORED).length;
      const ok = z.ok && outside === 0 && inside === 1 && stillOne === 1 && outAgain === 0 && cross.join(',') === 'enter,exit' && (dk.ok || dk.buffered)
        && prot.block && !prot.ability && jumped && blocks === 0 && scored === 1 && G.ok();
      return { ok, zone: z.ok, speed: { outside, inside, stillOne, outAgain, mul: ZONE.speed }, cross, dunk: dk.ok ? 'ok' : dk.reason, prot, jumped, blocks, scored, guard: G.brief() };
    }));
  },

  // the rules every move shares: GIANT's abilities refuse each other while Post-Form runs ('busy'), and a defender held
  // by one move can't be taken by another (eligibility)
  async exclusivity() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 16); const d = other(sim, 13.5); sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a1', {});
      sim.run(POST.engage + 0.3, null, NO_STOP);
      const charge = L.activate(p, 'a2', { dir: { x: 0, y: -1 } });
      const held = DP.displaced(L, d)?.kind ?? null;
      sim.run(POST.push + 0.5, null, NO_STOP);
      const free = !DP.displaced(L, d);
      const ok = !charge.ok && held === 'pushback' && free && G.ok();
      return { ok, charge: charge.reason, held, free, guard: G.brief() };
    });
  },
};
