// FLASH through the play layer (directive 07 §21.5, §22; docs/anime/flash.md §8): Dash as play.move.dash in the action
// slot (walls, steady footing, its i-frames, the slot given back at the plant: Dash then a dribble, Dash into a dunk),
// phasing through bodies kept, the Quickstep as the universal evasive dribble (free) with the universal ankle break and
// the Eurostep into the universal finish, SHOOT! as the universal shot made certain by pp caps (still blockable),
// I HAVE ALREADY WON as an ability steal by the steal and protect rules (a protected dribble beats it), the crash into
// LOCK's dome settled by the block volume rules, the Zone and Awakening on the universal keys, and the old path
// untouched with the flag off. Every test checks, every frame, one ball and at most one holder.
//   node tools/anime-test.mjs play-flash
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P } from '../parity/index.js';
import '../styles/flash/index.js';
import { slotId } from '../styles/flash/play.js';
import { PLAY } from '../styles/flash/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    if (!sim.play) return;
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
// you: FLASH, standing still, alone in practice with the play layer (the ball unless ball: false)
async function withPractice({ seed = 5, zone, play = true, ball = true } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'flash', zone, brain: () => ({ hold: true }) } });
  if (play && !sim.layer.play) sim.layer.play = sim.play;            // (until the lead attaches it in createPlay)
  sim.you.animeTeam = 0;
  const G = play ? guard(sim) : null;
  try {
    if (!ball && sim.you.ball) { sim.play.ball.loose(sim.you, {}); for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); }
    return await fn({ sim, p: sim.you, L: sim.layer, h: sim.hoops[0], G });
  } finally { sim.dispose(); }
}
// stand D ft straight out from the rim (lat across), facing it
function place(sim, p, D, lat = 0, { ball = true } = {}) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat;
  const f = Math.atan2(c.y - y, c.x - x);
  sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
  p.facing = p.bodyFacing = f; p.vel.x = 0; p.vel.y = 0;
  if (ball && sim.play && !p.ball && !sim.world.athletes.some((a) => a.ball)) sim.play.ball.restart(p, {});
  return { x, y, f };
}
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r3(sim.world.time), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function other(sim, at, { name = 'D', team = 1, facing = Math.PI } = {}) {
  const a = sim.add({ name, x: at.x, y: at.y, brain: 'idle', facing });
  a.animeTeam = team;
  sim.layer.engine.blink(a, at.x, at.y, { anywhere: true, stop: true, face: facing });
  return a;
}
const toRim = (sim, p) => { const c = sim.hoops[0].rimCenter(), l = dist(c, p.pos); return { x: (c.x - p.pos.x) / l, y: (c.y - p.pos.y) / l }; };
const slotOn = (sim, p, id) => sim.play.actions.runs(p).some((r) => r.id === slotId(id));
const awaken = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });

export const tests = {
  // C: play.move.dash in segments, the slot from the compression to the deceleration (i-frames vs ordinary steals in
  // accel and burst), given back at the plant; ~14.5 ft; the ball kept
  async dashThroughPlay() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 30, 0); sim.run(0.3, null, NO_STOP);
      const a = { ...p.pos };
      const r = L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
      const seen = {};
      let slotAtPlant = null;
      sim.run(0.8, (S) => {
        const run = S.play.actions.runs(p).find((x) => x.id === slotId('flash.dash'));
        if (run && !seen[run.phase] && run.phaseT >= run.phaseDur / 2) seen[run.phase] = { steal: !!S.play.protect.has(p, PROT.STEAL), driving: !!S.play.move.driving(p) };
        const cur = L.abilities.running(p)[0];
        if (cur?.ab.id === 'flash.dash' && cur.ctx.phase === 'plant' && slotAtPlant == null) slotAtPlant = slotOn(S, p, 'flash.dash');
      }, NO_STOP);
      const moved = dist(a, p.pos);
      const ok = r.ok && seen.prep && !seen.prep.steal && seen.accel?.steal && seen.burst?.steal && seen.burst.driving && seen.decel && !seen.decel.steal
        && slotAtPlant === false && !slotOn(sim, p, 'flash.dash') && moved > 11 && moved < 18 && !!p.ball && !p.down && G.ok();
      return { ok, seen, slotAtPlant, moved: r3(moved), ball: !!p.ball, guard: G.brief() };
    });
  },

  // Dash then a dribble: the evasive dribble goes at once after the plant; Dash into a dunk: Space at the end of a dash
  // toward the rim is the universal dunk, and it scores
  async dashThenDribbleAndDunk() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 30, -8); sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
      sim.until(() => !slotOn(sim, p, 'flash.dash') && !sim.play.move.driving(p), 1);
      const evd = listen(sim, ['play:dribble']);
      const dr = sim.play.dribble.evade(p, { dir: 'back' });
      sim.run(1.2, null, NO_STOP); evd.off();
      const burst = evd.find((e) => e.phase === 'plant');
      // the dunk: from 24 ft, a dash at the rim, Space as it plants
      L.dev.resetCooldowns(p);
      place(sim, p, 24, 0); sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [SHOOT_EV.SCORED, EV.ACT_START]);
      const r = L.activate(p, 'a1', { dir: toRim(sim, p) });
      sim.until(() => !slotOn(sim, p, 'flash.dash') && !sim.play.move.driving(p), 1);
      const dRim = dist(sim.hoops[0].rimCenter(), p.pos);
      const dk = sim.play.input.press(p, ACT.DUNK, {});
      sim.run(2.5, null, NO_STOP); ev.off();
      const scored = ev.find((e) => e.type === SHOOT_EV.SCORED);
      const ok = dr.ok && burst?.moved > 5 && r.ok && dk.ok && ev.some((e) => e.type === EV.ACT_START && e.act === ACT.DUNK) && scored?.kind === 'dunk' && G.ok();
      return { ok, dribble: dr.ok, dribbleMoved: r3(burst?.moved), dunk: dk.ok ? 'ok' : dk.reason, dRim: r3(dRim), scored: scored?.kind ?? null, guard: G.brief() };
    }));
  },

  // the walls: a dash at the sideline stops inside the play layer's walls; phasing: a dash through a standing
  // defender slips past him (the body pair filter kept)
  async dashWallsAndPhase() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      const W = sim.play.loose.walls();
      place(sim, p, 30, 0); sim.run(0.3, null, NO_STOP);
      const side = Math.sign(W.y1 - p.pos.y) || 1;
      sim.layer.engine.blink(p, p.pos.x, side > 0 ? W.y1 - 8 : W.y0 + 8, { anywhere: true, stop: true });
      L.activate(p, 'a1', { dir: { x: 0, y: side } });
      sim.run(0.8, null, NO_STOP);
      const inside = p.pos.x > W.x0 && p.pos.x < W.x1 && p.pos.y > W.y0 && p.pos.y < W.y1;
      // phasing
      L.dev.resetCooldowns(p);
      place(sim, p, 30, 0); sim.run(0.2, null, NO_STOP);
      const d = other(sim, { x: p.pos.x, y: p.pos.y - 6 });
      sim.run(0.2, null, NO_STOP);
      L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
      sim.run(0.8, null, NO_STOP);
      const past = p.pos.y < d.pos.y - 1;
      const ok = inside && past && !p.down && !!p.ball && G.ok();
      return { ok, inside, at: { x: r3(p.pos.x), y: r3(p.pos.y) }, walls: W, past, guard: G.brief() };
    }));
  },

  // V: the universal evasive dribble (free: no charge), the variant's distance, the defender in front goes down by the
  // universal ankle break (cause abilityAnkle); near the rim the Eurostep's dribble ends in the universal finish
  async quickstepPlay() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      const at = place(sim, p, 26, 0);
      const d = other(sim, { x: at.x + Math.cos(at.f) * 3.5, y: at.y + Math.sin(at.f) * 3.5 }, { facing: at.f + Math.PI });
      sim.run(0.3, null, NO_STOP);
      const n0 = sim.play.dribble.charges(p).n, a = { ...p.pos };
      const ev = listen(sim, [EV.ANKLE, 'play:dribble', EV.ACT_START]);
      L.dev.force(p, 'flash.quickstep.variant', 'left');
      const r = L.activate(p, 'a2', {});
      sim.run(1.2, null, NO_STOP); ev.off();
      const plant = ev.find((e) => e.type === 'play:dribble' && e.phase === 'plant');
      const ankle = ev.find((e) => e.type === EV.ANKLE && e.who === d);
      const cross = { started: ev.some((e) => e.type === EV.ACT_START && e.act === ACT.DRIBBLE), moved: r3(dist(a, p.pos)), plantDist: r3(plant?.dist), charges: sim.play.dribble.charges(p).n, ankle: ankle?.cause ?? null };
      // the Eurostep from 9 ft
      L.dev.resetCooldowns(p);
      sim.world.remove(d);
      for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1);
      place(sim, p, 9, 0); sim.run(0.5, null, NO_STOP);
      const ev2 = listen(sim, [EV.ACT_START, SHOOT_EV.SCORED]);
      L.dev.force(p, 'flash.quickstep.variant', 'euro');
      const r2 = L.activate(p, 'a2', {});
      sim.run(3, null, NO_STOP); ev2.off();
      const fin = ev2.find((e) => e.type === EV.ACT_START && (e.act === ACT.LAYUP || e.act === ACT.DUNK));
      const ok = r.ok && cross.started && cross.charges === n0 && Math.abs(plant?.dist - PLAY.quick.dist.left) < 0.01 && cross.ankle === 'abilityAnkle'
        && r2.ok && !!fin && ev2.some((e) => e.type === SHOOT_EV.SCORED) && G.ok();
      return { ok, cross, euro: { ok: r2.ok, finish: fin?.act ?? null, scored: ev2.some((e) => e.type === SHOOT_EV.SCORED) }, guard: G.brief() };
    }));
  },

  // SHOOT! (awakened, after a Dash ending near the 3-point line): the blinks, then the universal shot (ACT.SHOOT) made
  // certain by the pp caps (odds 1, on target), blockable in its rise like any shot
  async shootFollowupPlay() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      await awaken(L, p); sim.run(0.3, null, NO_STOP);
      place(sim, p, 24, -12); sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(0.7, null, NO_STOP);
      const fu = L.abilities.current(p, 'a1');
      const ev = listen(sim, [SHOOT_EV.RELEASE, EV.ACT_START, 'sniper:release']);
      const r = L.activate(p, 'a1', {});
      let blockable = false;
      sim.run(3.5, (S) => { if (S.play.shoot.blockableNow(p)) blockable = true; }, NO_STOP); ev.off();
      const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE);
      const ok = fu === 'flash.shoot' && r.ok && ev.some((e) => e.type === EV.ACT_START && e.act === ACT.SHOOT) && rel?.odds === 1 && rel.onTarget && blockable && G.ok();
      return { ok, followup: fu, activate: r.ok, reason: r.reason, odds: rel?.odds, onTarget: rel?.onTarget, D: r3(rel?.D), band: rel?.band, blockable, guard: G.brief() };
    }));
  },

  // I HAVE ALREADY WON: an ability steal by the universal rules - against a standing carrier the ball comes to Flash
  // (play.ball.transfer 'steal'); against a carrier in his evasive dribble's frames Flash is ankle-broken and the
  // carrier keeps it
  async alreadyWonPlay() {
    const run = (protect) => withDev(() => withPractice({ ball: false }, async ({ sim, p, L, G }) => {
      await awaken(L, p); sim.run(0.3, null, NO_STOP);
      place(sim, p, 12, 10, { ball: false });
      const q = other(sim, { x: 0, y: 0 });
      place(sim, q, 16, -4);
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [EV.STEAL, EV.ANKLE]);
      const r = L.activate(p, 'a3', {});
      if (protect) { sim.run(0.2, null, NO_STOP); sim.play.dribble.evade(q, { dir: 'back' }); }
      sim.run(1.5, null, NO_STOP); ev.off();
      const st = ev.find((e) => e.type === EV.STEAL && e.who === p);
      return { activate: r.ok, reason: r.reason, result: st?.result ?? null, ability: st?.ability ?? null, flashBall: !!p.ball, carrierBall: !!q.ball, flashDown: ev.some((e) => e.type === EV.ANKLE && e.who === p && e.state === 'down'), guard: G.ok() };
    }));
    const open = await run(false), prot = await run(true);
    const ok = open.activate && open.result === 'steal' && open.ability && open.flashBall && !open.carrierBall && open.guard
      && prot.activate && prot.result === 'ankle' && !prot.flashBall && prot.carrierBall && prot.flashDown && prot.guard;
    return { ok, open, protectedDribble: prot };
  },

  // LOCK's dome, settled by the block volume rules: the field holder stays solid (no phasing through him), the dash's
  // steady footing keeps Flash up with the ball (a carried ball is not blockable); a shot inside the dome's volume is
  // an ability block like any other
  async domeCrash() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 30, 0); sim.run(0.2, null, NO_STOP);
      const lock = other(sim, { x: p.pos.x, y: p.pos.y - 7 });
      L.status.apply(lock, { id: 'test.dome', source: 'test', by: lock, cat: 'field', name: 'DOME', dur: 10, show: false });
      const off = sim.play.block.addVolume(lock, (q) => ({ x: q.pos.x, y: q.pos.y, r: 8, z0: 0, z1: 14 }), { source: 'lock.dome', ability: true });
      sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK]);
      L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
      sim.run(0.8, null, NO_STOP);
      const dash = { past: p.pos.y < lock.pos.y - 1, gap: r3(dist(p.pos, lock.pos)), ball: !!p.ball, down: !!p.down, lockDown: !!lock.down, lockStumble: r3(lock.bal?.stumble), blocked: ev.length };
      sim.run(0.3, null, NO_STOP);
      const sb = sim.play.shoot.begin(p, {});
      sim.run(1.5, null, NO_STOP); ev.off(); off();
      const blk = ev.find((e) => e.type === EV.BLOCK);
      const ok = !dash.past && dash.ball && !dash.down && dash.blocked === 0 && blk?.ability === true && blk.source === 'lock.dome' && blk.shooter === p && G.ok();
      return { ok, dash, shot: { begin: sb.ok || sb.reason, blocked: !!blk, ability: blk?.ability, source: blk?.source }, guard: G.brief() };
    }));
  },

  // the Zone and the Awakening on the universal keys (pp caps): SPEED DRIBBLE 1.4x each dribble's distance and 1.2x the
  // run with the ball; I AM SPEED the acceleration. Flag off: none of those keys.
  async zoneAndAwakenPP() {
    return withDev(async () => {
      const on = await withPractice({ zone: 'flash.speedDribble' }, async ({ sim, p, L, G }) => {
        L.dev.refill(p, 'zone'); const r = L.activate(p, 'zone'); sim.run(0.3, null, NO_STOP);
        await awaken(L, p); sim.run(0.3, null, NO_STOP);
        return { ok: r.ok && G.ok(), side: r3(P('dribble.dist.side', p)), back: r3(P('dribble.dist.back', p)), ballRun: r3(P('move.ballRun', p)), accel: r3(P('move.accel', p)) };
      });
      const off = await withPractice({ zone: 'flash.speedDribble', play: false }, async ({ sim, p, L }) => {
        L.dev.refill(p, 'zone'); L.activate(p, 'zone'); sim.run(0.3, null, NO_STOP);
        return { pp: (p.anime.statuses || []).some((s) => Object.keys(s.caps || {}).some((k) => k.startsWith('pp.'))) };
      });
      const ok = on.ok && on.side === r3(P('dribble.dist.side') * 1.4) && on.back === r3(P('dribble.dist.back') * 1.4) && on.ballRun === r3(P('move.ballRun') * 1.2) && on.accel === r3(P('move.accel') * 1.12) && !off.pp;
      return { ok, on, flagOff: off };
    });
  },

  // with the flag off: no slot, the engine's drive (the old path)
  async flagOffOldPath() {
    return withPractice({ play: false }, async ({ sim, p, L }) => {
      place(sim, p, 30, 0); sim.run(0.3, null, NO_STOP);
      const a = { ...p.pos };
      const r = L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
      sim.run(0.8, null, NO_STOP);
      const ok = r.ok && !L.play && !p.play && dist(a, p.pos) > 11;
      return { ok, moved: r3(dist(a, p.pos)), play: !!p.play };
    });
  },
};
