// PHANTOM on the play layer (directive 08 §8, §17 "Phantom"; docs/anime/phantom.md): the touch pass through the ball
// authority (a teammate's pass, an interception, a loose ball; atomic: the catch and the redirect in one substep, one
// ball, revealed first), the keep fallback, Bullet Pass in the PROTECTED category (no interception of any kind, steal
// i-frames through the flip), Phantom Oop with a real teammate (the points once to him, the assist to Phantom) and solo
// (a layup), Dime through the pass catch (boosted, refreshed, never stacked), Phantom Drive with the play actions, the
// Star x Phantom reaction (never for a non-Star receiver; a stand-in partner Style proves its conditions), the stun cancel and a
// borrowed Phantom First (Copycat) cleaning its visibility up. Every test guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-phantom
import { makeSim } from './harness.js';
import { ACT, EV, PASS_CAT, PROT } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { reactionAvailable, registerReaction, unregisterReaction } from '../play/reactions.js';
import { P } from '../parity/index.js';
import { VIS } from '../core/visibility.js';
import { STAR_REACTION, DIME_STATUS, starPhantomSpec } from '../styles/phantom/index.js';
import { BULLET, FIRST } from '../styles/phantom/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// the ball's integrity every frame: one holder at most, one ball, the authority's own check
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
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
// a practice court with the play layer: you (PHANTOM, team 0) and the listed athletes. Positions are given in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'phantom' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: o.brain || 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 0; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.holder = () => pl.holder()?.name ?? null;
    out.transfers = () => pl.ball.transfers.map((t) => `${t.how}:${t.to?.name}`);
    return await fn(out);
  } finally { sim.dispose(); }
}
// the stub-safe jump reach (play-pass.test.js: A4's block may be absent): an airborne athlete reaches pass.intercept.r
function forceFallback(sim) { const real = sim.play.block; sim.play.block = {}; return () => { sim.play.block = real; }; }
// hide Phantom (C off the ball, aimed at `to`) and wait until he is hidden
function hide(o, to) {
  const r = o.L.activate(o.p, 'a1', to ? { to } : {});
  o.sim.run(FIRST.fade + 0.1, null, NO_STOP);
  return { r, mode: o.L.visibility.state(o.p)?.mode };
}

export const tests = {
  // a teammate's pass to the hidden Phantom: in the SAME substep he catches (a transfer through the authority), is
  // revealed, and the ball leaves toward the aimed teammate; he never holds it at a frame's end; one ball throughout
  async touchFromTeammate() {
    return court({ others: [{ name: 'A', d: 38, s: 0, ball: true }, { name: 'M', d: 12, s: 10 }, { name: 'O', d: 20, s: -12, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, A, M, O, G } = o;
      const hid = hide(o, M);
      const hiddenFor = { O: L.visibility.alpha(O, p), M: L.visibility.alpha(M, p), self: L.visibility.alpha(p, p) };
      let atTouch = null, heldFrames = 0;
      const ev = listen(sim, [EV.TRANSFER, EV.TOUCH_PASS, 'phantom:first']);
      const offT = sim.layer.bus.on(EV.TOUCH_PASS, (e) => { if (e.who === p) { const F = pl.ball.flight(); atTouch = { mode: L.visibility.state(p)?.mode ?? null, seenByO: L.visibility.alpha(O, p), flightTo: F?.to?.name ?? null, cat: F?.category ?? null, holds: !!p.ball }; } });
      sim.hooks.frame.push(() => { if (p.ball) heldFrames++; });
      const th = pl.pass.throw(A, { to: p });
      sim.run(2.0, null, NO_STOP);
      offT(); ev.off();
      const tIn = ev.find((e) => e.type === EV.TRANSFER && e.who === p), tp = ev.find((e) => e.type === EV.TOUCH_PASS);
      const re = ev.find((e) => e.type === 'phantom:first' && e.stage === 'reappear');
      const running = L.abilities.running(p).some((r) => r.ab.id === 'phantom.first' && !r.done);
      const ok = hid.r.ok && hid.mode === VIS.HIDDEN && hiddenFor.O === 0 && hiddenFor.M > 0 && hiddenFor.self > 0 && th.ok
        && !!tIn && !!tp && Math.abs(tp.t - tIn.t) < 1e-9 && tp.to === M && tp.ok && atTouch?.mode !== VIS.HIDDEN && atTouch?.seenByO > 0
        && atTouch?.flightTo === 'M' && atTouch?.cat === FIRST.touchCategory && !atTouch?.holds && heldFrames === 0 && o.holder() === 'M'
        && !!re && re.to === M && !running && G.ok();
      return { ok, hid, hiddenFor, throw: th.ok, sameT: tIn && tp ? r3(tp.t - tIn.t) : null, atTouch, heldFrames, holder: o.holder(), transfers: o.transfers(), running, guard: G.brief() };
    });
  },

  // an interception: the hidden Phantom JUMPS into the opponents' lane (the universal rule: no auto-absorb), takes the
  // pass and redirects it at once to his teammate; his team never "holds" it on Phantom
  async touchFromInterception() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'O1', d: 34, s: 0, team: 1, ball: true }, { name: 'O2', d: 10, s: 0, team: 1 }, { name: 'M', d: 22, s: 16 }] }, async (o) => {
      const { sim, p, pl, O1, O2, M, G } = o;
      const restore = forceFallback(sim);
      try {
        hide(o, M);
        const ev = listen(sim, [EV.TRANSFER, EV.TOUCH_PASS, EV.PASS_INTERCEPT]);
        const th = pl.pass.throw(O1, { to: O2 });
        p.tryMove('jump');
        sim.run(2.0, null, NO_STOP);
        ev.off();
        const tIn = ev.find((e) => e.type === EV.TRANSFER && e.who === p), tp = ev.find((e) => e.type === EV.TOUCH_PASS && e.who === p);
        const ok = th.ok && tIn?.how === 'intercept' && !!tp && Math.abs(tp.t - tIn.t) < 1e-9 && tp.to === M && o.holder() === 'M' && G.ok();
        return { ok, throw: th.ok, how: tIn?.how ?? null, touch: tp && { to: tp.to?.name, how: tp.how }, holder: o.holder(), transfers: o.transfers(), guard: G.brief() };
      } finally { restore(); }
    });
  },

  // a loose ball: the hidden Phantom collects it and it is redirected in the same substep
  async touchFromLooseBall() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'O', d: 25, s: 0, team: 1, ball: true }, { name: 'M', d: 12, s: 12 }] }, async (o) => {
      const { sim, p, pl, O, M, G, pos } = o;
      hide(o, M);
      const ev = listen(sim, [EV.TRANSFER, EV.TOUCH_PASS]);
      const lo = pl.ball.loose(O, { by: O, why: 'deflect', vel: { vx: (p.pos.x - O.pos.x) * 2, vy: 0, vz: 3 } });
      place(sim, O, pos({ d: 40, s: -14 }).x, pos({ d: 40, s: -14 }).y, 0);
      sim.run(2.0, null, NO_STOP);
      ev.off();
      const tIn = ev.find((e) => e.type === EV.TRANSFER && e.who === p), tp = ev.find((e) => e.type === EV.TOUCH_PASS && e.who === p);
      const ok = lo.ok && !!tIn && !!tp && Math.abs(tp.t - tIn.t) < 1e-9 && tp.to === M && o.holder() === 'M' && G.ok();
      return { ok, loose: lo.ok, how: tIn?.how ?? null, touch: tp && { to: tp.to?.name, ok: tp.ok }, holder: o.holder(), transfers: o.transfers(), guard: G.brief() };
    });
  },

  // nobody to aim at: the documented fallback 'keep' - he catches, is revealed, and simply holds the ball
  async noTeammateKeeps() {
    return court({ others: [{ name: 'A', d: 40, s: 0, ball: true }, { name: 'O', d: 18, s: -12, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, A, O, G } = o;
      hide(o, null);
      const ev = listen(sim, [EV.TOUCH_PASS, 'phantom:first']);
      const away = Math.atan2(A.pos.y - p.pos.y, A.pos.x - p.pos.x) + Math.PI;     // aimed away from his only teammate
      pl.input.setAim?.(p, away);
      pl.pass.throw(A, { to: p });
      sim.run(1.5, (S) => { S.play.input.setAim?.(p, away); }, NO_STOP);
      ev.off();
      const tp = ev.find((e) => e.type === EV.TOUCH_PASS && e.who === p), re = ev.find((e) => e.type === 'phantom:first' && e.stage === 'reappear');
      const ok = !!tp && !tp.ok && tp.fallback === 'keep' && o.holder() === 'You' && L.visibility.alpha(O, p) > 0.99 && !!re && G.ok();
      return { ok, touch: tp && { ok: tp.ok, fallback: tp.fallback, reason: tp.reason }, holder: o.holder(), seen: r3(L.visibility.alpha(O, p)), reappear: !!re, guard: G.brief() };
    });
  },

  // Bullet Pass: the flight is PROTECTED (2026 wiki), no counter may take it (LOCK's INTERCEPT, Jackpot's steal), a
  // JUMPING defender in the lane can't take it; the flip is steal-proof (i-frames for both steal kinds); very fast
  async bulletProtected() {
    return court({ ball: true, at: { d: 42, s: 0 }, others: [{ name: 'M', d: 10, s: 0 }, { name: 'O', d: 26, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, M, O, G } = o;
      const restore = forceFallback(sim);
      try {
        let flight = null, flip = null;
        const offR = sim.layer.bus.on('phantom:bullet', (e) => {
          if (e.stage !== 'release') return;
          const F = pl.ball.flight();
          flight = F && { cat: F.category, protect: [...F.protect], lock: pl.pass.counterAllowed('lock.intercept', F), jackpot: pl.pass.counterAllowed('jackpot.jackpotSteal', F), t0: pl.now() };
          O.tryMove('jump');
        });
        const r = L.activate(p, 'a2', { to: M });
        sim.run(0.1, null, NO_STOP);
        flip = { steal: !!pl.protect.has(p, PROT.STEAL), stealAb: !!pl.protect.has(p, PROT.STEAL_ABILITY) };
        const ev = listen(sim, [EV.PASS_CATCH, EV.PASS_INTERCEPT]);
        sim.run(1.5, null, NO_STOP);
        offR(); ev.off();
        const c = ev.find((e) => e.type === EV.PASS_CATCH && e.who === M);
        const ok = r.ok && flip.steal && flip.stealAb && flight?.cat === PASS_CAT.PROTECTED && flight.lock === false && flight.jackpot === false
          && flight.protect.includes(PROT.INTERCEPT) && flight.protect.includes(PROT.INTERCEPT_ABILITY) && !ev.some((e) => e.type === EV.PASS_INTERCEPT)
          && o.holder() === 'M' && c?.flightT != null && c.flightT < 0.4 && G.ok();
        return { ok, r: r.ok, flip, flight, flightT: r3(c?.flightT), speed: BULLET.speed, ordinary: P('pass.speed'), holder: o.holder(), guard: G.brief() };
      } finally { restore(); }
    });
  },

  // Phantom Oop with a teammate: rolled once, reserved, lobbed (cinematic); HE finishes: the points once to him, the
  // assist to Phantom; the ball's integrity holds through the reservation
  async oopTeammate() {
    return court({ ball: true, at: { d: 6, s: 0 }, others: [{ name: 'A', d: 22, s: 12 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      L.meters.add(p, 'awaken', 1);
      const aw = L.activate(p, 'awaken');
      sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['phantom:oop', SHOOT_EV.SCORED, 'play:score', 'play:assist', EV.RESERVE_START, EV.RESERVE_END, EV.ACT_START]);
      const r = L.activate(p, 'a3');
      sim.run(5.0, null, NO_STOP);
      ev.off();
      const call = ev.find((e) => e.type === 'phantom:oop' && e.stage === 'call');
      const scores = ev.filter((e) => e.type === 'play:score'), scored = ev.filter((e) => e.type === SHOOT_EV.SCORED);
      const assist = ev.find((e) => e.type === 'play:assist');
      const fin = ev.find((e) => e.type === EV.ACT_START && e.who === A && (e.act === ACT.DUNK || e.act === ACT.LAYUP));
      const ok = aw.ok && r.ok && call?.mate === A && !!ev.find((e) => e.type === EV.RESERVE_START) && !!fin
        && scores.length === 1 && scores[0].who === A && scored.length === 1 && assist?.who === p && G.ok();
      return { ok, aw: aw.ok, r: r.ok, mate: call?.mate?.name ?? null, finish: fin?.act ?? null, scores: scores.map((e) => `${e.who?.name}:${e.pts}`), scored: scored.length, assist: assist?.who?.name ?? null, transfers: o.transfers(), guard: G.brief() };
    });
  },

  // solo (practice, no teammate): the explicit adaptation - his own lob finished as a layup (play.finish's 1v1 rule)
  async oopSolo() {
    return court({ ball: true, at: { d: 6, s: 0 }, others: [] }, async (o) => {
      const { sim, p, L, G } = o;
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['phantom:oop', EV.ACT_START]);
      const r = L.activate(p, 'a3');
      sim.run(3.0, null, NO_STOP);
      ev.off();
      const call = ev.find((e) => e.type === 'phantom:oop' && e.stage === 'call'), lob = ev.find((e) => e.type === 'phantom:oop' && e.stage === 'lob');
      const lay = ev.find((e) => e.type === EV.ACT_START && e.who === p && e.act === ACT.LAYUP);
      const ok = r.ok && call?.solo === true && lob?.solo === true && !!lay && L.state(p).slots.a3.uses !== 1 && G.ok();
      return { ok, r: r.ok, solo: call?.solo, layup: !!lay, uses: L.state(p).slots.a3.uses, guard: G.brief() };
    });
  },

  // Dime through the pass catch: the receiver's run speed (parity move.run) goes up; a second pass refreshes the one
  // status (no second modifier); never on Phantom or an opponent
  async dimePlay() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'M', d: 30, s: 14 }, { name: 'O', d: 14, s: -10, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, M, O, G } = o;
      const base = P('move.run', M);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      const toM = Math.atan2(M.pos.y - p.pos.y, M.pos.x - p.pos.x);
      pl.input.setAim?.(p, toM); sim.run(0.1, (S) => { S.play.input.setAim?.(p, toM); }, NO_STOP);
      const a = pl.input.press(p, ACT.PASS, { aim: toM });
      sim.until(() => !!M.ball, 2); sim.run(0.05, null, NO_STOP);
      const boosted = P('move.run', M), n1 = M.anime.statuses.filter((s) => s.id === DIME_STATUS).length;
      // back and forth: the same status refreshed
      const toP = Math.atan2(p.pos.y - M.pos.y, p.pos.x - M.pos.x);
      pl.input.press(M, ACT.PASS, { aim: toP }); sim.until(() => !!p.ball, 2); sim.run(1.0, null, NO_STOP);
      const left1 = M.anime.statuses.find((s) => s.id === DIME_STATUS)?.left;
      pl.input.press(p, ACT.PASS, { aim: toM }); sim.until(() => !!M.ball, 2); sim.run(0.05, null, NO_STOP);
      const left2 = M.anime.statuses.find((s) => s.id === DIME_STATUS)?.left, n2 = M.anime.statuses.filter((s) => s.id === DIME_STATUS).length;
      const again = P('move.run', M), onSelf = p.anime.statuses.some((s) => s.id === DIME_STATUS), onOpp = (O.anime?.statuses || []).some((s) => s.id === DIME_STATUS);
      const ok = z.ok && a.ok && boosted > base * 1.1 && n1 === 1 && n2 === 1 && left2 > left1 && Math.abs(again - boosted) < 1e-9 && !onSelf && !onOpp && G.ok();
      return { ok, z: z.ok, pass: a.ok, base: r3(base), boosted: r3(boosted), again: r3(again), n: [n1, n2], left: [r3(left1), r3(left2)], onSelf, onOpp, guard: G.brief() };
    });
  },

  // Phantom Drive on the play layer: the dash (play.move.dash) past the defender, he keeps the ball, ends in the court
  // beyond the defender, the defender is LOST; the faded window ends revealed
  async drivePlay() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 24, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, E, Q, h, G } = o;
      const ev = listen(sim, ['phantom:drive']);
      const d0 = D2(p.pos, h);
      const r = L.activate(p, 'a1');
      let minA = 1;
      sim.run(0.9, () => { minA = Math.min(minA, L.visibility.alpha(Q, p)); }, NO_STOP);
      ev.off();
      const stages = ev.map((e) => e.stage), slip = ev.find((e) => e.stage === 'slip'), lost = !!slip && !slip.resisted;
      const ok = r.ok && stages.join() === 'feint,slip,reappear' && D2(p.pos, h) < D2(Q.pos, h) && D2(p.pos, h) < d0 && o.holder() === 'You' && E.inCourt(p.pos.x, p.pos.y)
        && minA < 0.5 && L.visibility.alpha(Q, p) > 0.99 && lost && G.ok();
      return { ok, r: r.ok, stages, d: [r3(d0), r3(D2(p.pos, h)), r3(D2(Q.pos, h))], minA: r3(minA), after: r3(L.visibility.alpha(Q, p)), holder: o.holder(), lost, inCourt: E.inCourt(p.pos.x, p.pos.y), guard: G.brief() };
    });
  },

  // Star x Phantom with STAR built (directive 10, A04): the reaction is available, but a Bullet Pass to a teammate who
  // is not a sprinting STAR is never advertised or found as one; it stays the ordinary protected Bullet Pass
  async starReactionInert() {
    await import('../styles/star/index.js');
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'M', d: 10, s: 4 }] }, async (o) => {
      const { sim, p, L, pl, M, G } = o;
      const avail = reactionAvailable(STAR_REACTION), adv = pl.reactions.advertised(p).map((d) => d.id), found = pl.reactions.find(p, 'phantom.bulletPass');
      const ev = listen(sim, [EV.REACTION, 'phantom:bullet']);
      const r = L.activate(p, 'a2', { to: M });
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const rel = ev.find((e) => e.type === 'phantom:bullet' && e.stage === 'release');
      const ok = avail === null && !adv.includes(STAR_REACTION.id) && !found && r.ok && rel?.category === PASS_CAT.PROTECTED && !rel.reaction && !ev.some((e) => e.type === EV.REACTION) && o.holder() === 'M' && G.ok();
      return { ok, avail, adv, found: !!found, category: rel?.category, holder: o.holder(), guard: G.brief() };
    });
  },

  // the reaction's conditions against a stand-in partner Style (FLASH and its dash stand in for Star; test only,
  // unregistered after), under the researched rule (directive 10: the partner on the attacking half, in his dash
  // window, heading to the hoop; no passer-position gate): dashing at the hoop -> the pass turns cinematic and the
  // partner finishes, wherever the passer stands (beyond or inside the arc); dashing away from the hoop -> no reaction
  async reactionStandIn() {
    const id = 'test.phantom-standin';
    registerReaction(starPhantomSpec({ id, partnerStyle: 'flash', partnerAbility: 'flash.dash' }));
    try {
      const go = (passerD, toHoop = true) => court({ ball: true, at: { d: passerD, s: 0 }, others: [{ name: 'F', d: 9, s: 6, style: 'flash' }] }, async (o) => {
        const { sim, p, L, pl, F, h, G } = o;
        const adv = pl.reactions.advertised(p).map((d) => d.id);
        const ev = listen(sim, [EV.REACTION, 'phantom:bullet', EV.ACT_START]);
        const dx = h.x - F.pos.x, dy = h.y - F.pos.y, n = Math.hypot(dx, dy) || 1, k = toHoop ? 1 : -1;
        const dash = L.activate(F, 'a1', { dir: { x: (k * dx) / n, y: (k * dy) / n } });
        sim.run(0.05, null, NO_STOP);
        const r = L.activate(p, 'a2', { to: F });
        sim.run(3.0, null, NO_STOP);
        ev.off();
        const rel = ev.find((e) => e.type === 'phantom:bullet' && e.stage === 'release');
        const fin = ev.find((e) => e.type === EV.ACT_START && e.who === F && (e.act === ACT.DUNK || e.act === ACT.LAYUP));
        return { adv: adv.includes(id), dash: dash.ok, r: r.ok, reaction: ev.some((e) => e.type === EV.REACTION && e.id === id), category: rel?.category ?? null, finish: fin?.act ?? null, integrity: G.ok() };
      });
      const far = await go(32), near = await go(14), away = await go(32, false);
      const ok = far.adv && far.dash && far.r && far.reaction && far.category === PASS_CAT.CINEMATIC && !!far.finish && far.integrity
        && near.r && near.reaction && near.category === PASS_CAT.CINEMATIC && !!near.finish && near.integrity
        && away.dash && away.r && !away.reaction && away.category === PASS_CAT.PROTECTED && away.integrity;
      return { ok, far, near, away };
    } finally { unregisterReaction(id); }
  },

  // a stun cancels the hide on the play layer: revealed, the run over, the touch pass gone (no stale redirect)
  async stunCancelPlay() {
    return court({ others: [{ name: 'M', d: 12, s: 10 }, { name: 'O', d: 20, s: -10, team: 1 }] }, async (o) => {
      const { sim, p, L, E, pl, O, G } = o;
      hide(o, null);
      const before = { mode: L.visibility.state(p)?.mode, touches: pl.pass.touchPasses().filter((t) => t.who === p).length };
      E.stun(p, 0.4, { name: 'TEST' });
      sim.run(0.3, null, NO_STOP);
      const after = { seen: L.visibility.alpha(O, p), touches: pl.pass.touchPasses().filter((t) => t.who === p).length, running: L.abilities.running(p).some((r) => r.ab.id === 'phantom.first' && !r.done) };
      const ok = before.mode === VIS.HIDDEN && before.touches === 1 && after.seen > 0 && after.touches === 0 && !after.running && G.ok();
      return { ok, before, after: { ...after, seen: r3(after.seen) }, guard: G.brief() };
    });
  },

  // a borrowed Phantom First (Copycat's way: layer.abilities.borrow) hides the borrower, registers his touch pass, and
  // when the borrowed run ends (the safety cap here) every visibility entry and the touch pass are cleaned up
  async borrowedFirstCleans() {
    return court({ style: 'flash', at: { d: 30, s: 0 }, others: [{ name: 'M', d: 14, s: 10 }, { name: 'O', d: 20, s: -10, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, O, G } = o;
      const b = L.abilities.borrow(p, 'phantom.first', { slot: 'a1', by: 'copycat.copy', origin: 'phantom' });
      const r = L.activate(p, 'a1');
      sim.run(FIRST.fade + 0.2, null, NO_STOP);
      const mid = { seen: L.visibility.alpha(O, p), touches: pl.pass.touchPasses().filter((t) => t.who === p).length };
      sim.run(FIRST.maxHidden + 0.5, null, NO_STOP);
      const st = L.visibility.state(p);
      const after = { seen: L.visibility.alpha(O, p), entries: (st?.entries || []).filter((e) => String(e.source || '').startsWith('phantom.')).length, touches: pl.pass.touchPasses().filter((t) => t.who === p).length, running: L.abilities.running(p).some((x) => x.ab.id === 'phantom.first' && !x.done) };
      const ok = b.ok && r.ok && mid.seen === 0 && mid.touches === 1 && after.seen > 0.99 && after.entries === 0 && after.touches === 0 && !after.running && G.ok();
      return { ok, borrow: b.ok, r: r.ok, mid, after: { ...after, seen: r3(after.seen) }, guard: G.brief() };
    });
  },
};
