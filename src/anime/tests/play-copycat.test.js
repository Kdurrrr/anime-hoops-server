// COPYCAT through the play layer (directive 07 + 08 s.6; docs/anime/copycat.md "The play layer"): Copy in the action
// slot with its i-frame windows, a borrowed move running as the play layer runs it for its owner, Flowstep as the
// universal evasive dribble (free) with an unprotected end lag and BURST unlocked, BURST's two variants and the shot
// started mid-move through play.shoot, 100% Copy, and Copy Chain under a reservation finishing through play.finish
// and scoring once. Every test checks, every frame, one ball and at most one holder.
//   node tools/anime-test.mjs play-copycat
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { ACT, PROT } from '../play/contracts.js';
import { getAbility } from '../core/ability.js';
import '../styles/jackpot/index.js';
import '../styles/sniper/index.js';
import '../styles/lock/index.js';
import '../styles/flash/index.js';
import { IDS, menu100, choose100 } from '../styles/copycat/index.js';
import { slotId } from '../styles/copycat/play.js';
import { FORCE, FLOW } from '../styles/copycat/config.js';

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
// you: COPYCAT, standing still, in practice with the play layer (the ball unless ball: false)
async function withPractice({ seed = 5, ball = true } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'copycat', brain: () => ({ hold: true }) } });
  if (!sim.layer.play) sim.layer.play = sim.play;
  sim.you.animeTeam = 0;
  const G = guard(sim);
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
// someone else on the court: idle, on a team, with a Style
function other(sim, at, { name = 'D', team = 1, style = null, face = null } = {}) {
  const p = sim.you, f = face ?? Math.atan2(p.pos.y - at.y, p.pos.x - at.x);
  const a = sim.add({ name, x: at.x, y: at.y, brain: 'idle', facing: f });
  a.animeTeam = team;
  sim.layer.engine.blink(a, at.x, at.y, { anywhere: true, stop: true, face: f });
  if (style) sim.layer.equip(a, style);
  return a;
}
const toRim = (sim, p) => { const c = sim.hoops[0].rimCenter(), l = dist(c, p.pos); return { x: (c.x - p.pos.x) / l, y: (c.y - p.pos.y) / l }; };
const ahead = (sim, p, d, lat = 0) => { const u = toRim(sim, p); return { x: p.pos.x + u.x * d - u.y * lat, y: p.pos.y + u.y * d + u.x * lat }; };
const awaken = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });

export const tests = {
  // Copy in the action slot: steals and ability steals refused in focus / scan / absorb (its i-frames), the slot given
  // back at the end; the copied move then runs as the play layer runs it for its owner (FLASH's Dash: play.move.dash)
  async copyThroughPlay() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 28, 0); sim.run(0.2, null, NO_STOP);
      const F = other(sim, ahead(sim, p, 9), { name: 'F', style: 'flash' });
      sim.run(0.1, null, NO_STOP);
      await withDev(() => L.dev.force(p, FORCE.pick, 'flash.dash'));
      const seen = {};
      const off = sim.hooks.frame.push(() => {
        const run = sim.play.actions.runs(p).find((r) => r.id === slotId(IDS.copy));
        if (run && !seen[run.phase]) seen[run.phase] = { steal: !!sim.play.protect.has(p, PROT.STEAL), ability: !!sim.play.protect.has(p, PROT.STEAL_ABILITY) };
      });
      const r = L.activate(p, 'a1', { who: F });
      sim.run(0.5, null, NO_STOP);
      const after = { slot: sim.play.actions.runs(p).some((x) => x.id === slotId(IDS.copy)), steal: !!sim.play.protect.has(p, PROT.STEAL) };
      const s = L.state(p).slots.a1;
      // the borrowed Dash: play.move.dash, the ball kept
      const a = { ...p.pos };
      const u = L.activate(p, 'a1', { dir: toRim(sim, p) });
      let drove = false;
      sim.run(0.8, () => { if (sim.play.move.driving(p)) drove = true; }, NO_STOP);
      const moved = dist(a, p.pos);
      const ok = r.ok && ['focus', 'scan', 'absorb'].every((ph) => seen[ph]?.steal && seen[ph]?.ability) && !after.slot && !after.steal
        && s.id === 'flash.dash' && u.ok && drove && moved > 8 && !!p.ball && G.ok();
      return { ok, r: r.ok, seen, after, slot: s.id, u: u.ok, drove, moved: r3(moved), ball: !!p.ball, guard: G.brief() };
    });
  },

  // Flowstep: the two steps are the universal evasive dribble (free) in the stick's direction, the end lag holds the
  // slot with movement locked and NO protection (it can be stolen); BURST is then in V for 3 s
  async flowstepThroughPlay() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 28, 0); sim.run(0.2, null, NO_STOP);
      const a = { ...p.pos };
      const ev = listen(sim, ['copycat:flow']);
      const seen = {};
      sim.hooks.frame.push(() => {
        const run = sim.play.actions.runs(p).find((r) => r.id === slotId(IDS.flow));
        if (run && !seen[run.phase]) seen[run.phase] = { steal: !!sim.play.protect.has(p, PROT.STEAL), move: sim.play.actions.moveMode?.(p) ?? null };
        if (sim.play.actions.is(p, ACT.DRIBBLE) && !seen.dribble) seen.dribble = true;
      });
      const r = L.activate(p, 'a2', { dir: toRim(sim, p) });
      sim.run(1.9, null, NO_STOP);
      const moved = dist(a, p.pos), st = L.state(p).slots.a2;
      ev.off();
      const ok = r.ok && moved > 9 && seen.dribble && seen.endLag && !seen.endLag.steal && st.followup?.id === IDS.burst && !!p.ball && G.ok();
      return { ok, r: r.ok, moved: r3(moved), seen, followup: st.followup?.id, stages: ev.map((e) => e.stage), guard: G.brief() };
    });
  },

  // BURST: the class from the target's Style decides the line (slasher: through; shooter: sideways); the shot asked
  // with the press starts in the carry through play.shoot; the target is stunned and moved
  async burstVariantsAndShot() {
    const run = (style, shoot) => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 24, 0); sim.run(0.2, null, NO_STOP);
      const D = other(sim, ahead(sim, p, 6), { name: 'D', style });
      sim.run(0.1, null, NO_STOP);
      L.abilities.unlockFollowup(p, 'a2', getAbility(IDS.flow), IDS.burst, FLOW.burstWindow);
      const a = { ...p.pos }, u = toRim(sim, p), d0 = { ...D.pos };
      const ev = listen(sim, ['copycat:burst']);
      let shooting = false;
      const r = L.activate(p, 'a2', { dir: u, shoot });
      sim.run(1.2, () => { if (sim.play.actions.is(p, ACT.SHOOT)) shooting = true; }, NO_STOP);
      ev.off();
      const carry = ev.find((e) => e.stage === 'carry')?.at || p.pos;
      const fwd = (carry.x - a.x) * u.x + (carry.y - a.y) * u.y, side = Math.abs(-(carry.x - a.x) * u.y + (carry.y - a.y) * u.x);
      return { r: r.ok, cls: ev[0]?.cls, fwd: r3(fwd), side: r3(side), pushed: r3(dist(d0, D.pos)), shooting, shot: ev.some((e) => e.stage === 'shot'), guard: G.ok() };
    });
    const sl = await run('flash', false), sh = await run('sniper', true);
    const ok = sl.r && sh.r && sl.cls === 'slasher' && sh.cls === 'shooter' && sl.fwd > 7 && sl.side < 2.5 && sh.side > 5 && sh.fwd < 3
      && sl.pushed > 1.5 && sh.pushed > 1.5 && sh.shooting && sh.shot && !sl.shooting && sl.guard && sh.guard;
    return { ok, slasher: sl, shooter: sh };
  },

  // 100% Copy on the play layer: the menu, a pick, the borrowed awakened move in C
  async copy100ThroughPlay() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 28, 0); sim.run(0.2, null, NO_STOP);
      other(sim, ahead(sim, p, 9), { name: 'K', style: 'lock' });
      sim.run(0.1, null, NO_STOP);
      const aw = await awaken(L, p);
      sim.run(0.1, null, NO_STOP);
      const list = menu100(L, p).filter((e) => e.compatible).map((e) => e.id);
      const r = L.activate(p, 'a1');
      sim.run(0.3, null, NO_STOP);
      const c = choose100(p, 'lock.clamps');
      sim.run(0.5, null, NO_STOP);
      const s = L.state(p).slots.a1;
      const ok = aw.ok && list.includes('lock.clamps') && r.ok && c.ok && s.id === 'lock.clamps' && s.borrowed?.by === IDS.copy100 && G.ok();
      return { ok, aw: aw.ok || aw.reason, list, r: r.ok || r.reason, c: c.ok || c.reason, slot: s.id, guard: G.brief() };
    });
  },

  // Copy Chain under a reservation: the defenders beaten in turn, the finish through play.finish, ONE score, one
  // ball the whole way; with a single defender too
  // q14-protect3 (n68): the rival straight in front of him while the aim (the mouse) points away - Copy Chain is not
  // refused "Someone must be infront of you!" (the aim first, then his facing, then the way to the rim); with nobody
  // anywhere near, it still is
  async copyChainFrontByFacing() {
    const run = (withRival) => withPractice({ seed: 21 }, async ({ sim, p, L }) => {
      place(sim, p, 26, 0); sim.run(0.2, null, NO_STOP);
      if (withRival) other(sim, ahead(sim, p, 5), { name: 'Rival', style: 'flash' });
      sim.run(0.1, null, NO_STOP);
      const aw = await awaken(L, p); sim.run(0.1, null, NO_STOP);
      if (!p.ball) sim.play.ball.restart(p, {});
      const back = (p.facing ?? 0) + Math.PI;
      p.play.aim = { ang: back, x: p.pos.x + Math.cos(back) * 10, y: p.pos.y + Math.sin(back) * 10, src: 'mouse' };
      const c = L.check(p, 'a3', {});
      return { aw: aw.ok, aim: sim.play.input.aim(p)?.src ?? null, check: c.ok ? 'ok' : c.reason };
    });
    const a = await run(true), b = await run(false);
    const ok = a.aw && a.aim === 'mouse' && a.check === 'ok' && b.check !== 'ok';
    return { ok, rival: a, nobody: b };
  },
  async copyChainThroughPlay() {
    const run = (n) => withPractice({ seed: 7 + n }, async ({ sim, p, L, G }) => {
      place(sim, p, 26, 0); sim.run(0.2, null, NO_STOP);
      other(sim, ahead(sim, p, 6), { name: 'D1', style: 'flash' });
      if (n > 1) other(sim, ahead(sim, p, 12, 4), { name: 'D2', style: 'lock' });
      if (n > 2) other(sim, ahead(sim, p, 16, -4), { name: 'D3', style: 'sniper' });
      sim.run(0.1, null, NO_STOP);
      const aw = await awaken(L, p);
      const ev = listen(sim, ['play:score', 'copycat:chain', 'ability:resolve']);
      const r = L.activate(p, 'a3', { dir: toRim(sim, p) });
      sim.run(8, null, NO_STOP);
      ev.off();
      const scores = ev.filter((e) => e.type === 'play:score').length, beats = ev.filter((e) => e.type === 'copycat:chain' && e.stage === 'beat').length;
      const res = ev.find((e) => e.type === 'ability:resolve' && e.ab?.id === IDS.chain);
      return { aw: aw.ok, r: r.ok || r.reason, scores, beats, res: !!res?.ok, dunk: ev.find((e) => e.stage === 'dunk')?.ok ?? null, uses: p.anime.abil.get(IDS.chain)?.uses, again: L.check(p, 'a3').reason, guard: G.ok(), brief: G.brief() };
    });
    const a = await run(3), b = await run(1);
    const ok = a.r === true && a.scores === 1 && a.beats === 3 && a.res && a.guard && a.uses === 0 && b.uses === 0 && b.r === true && b.scores === 1 && b.beats === 1 && b.res && b.guard;
    return { ok, three: a, one: b };
  },
};
