// PHANTOM on the Styles layer (directive 08 §17 "Phantom"; docs/anime/phantom.md): the registry and metadata,
// visibility per observer, AI perception (last known only), control of the hidden character, the engine-path touch
// pass, every cancellation (Zone, stun, dead ball, the safety cap), no stacking, Phantom Drive's target rule and its
// court edges, Phantom Oop's paint rule and its random pick, Dime (the right receiver, no stacking), Shadow off the
// standard pool, the Star reaction registered (available once STAR is built). Every sim test watches possession on every substep.
//   node tools/anime-test.mjs phantom
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { getStyle, validateStyle, getZone, copyPool } from '../core/style.js';
import { getAbility, canCopy, copyInfo, resolveEntry } from '../core/ability.js';
import { VIS } from '../core/visibility.js';
import { createPerception } from '../ai/perceive.js';
import { reactionAvailable, listReactions } from '../play/reactions.js';
import { HOOPS, COURT } from '../../config.js';
import { where as courtWhere } from '../../team/court.js';
import { STAR_REACTION, DIME_STATUS, oopEligible } from '../styles/phantom/index.js';
import { FIRST, DRIVE, BULLET, OOP, DIME, SHADOW, REACTION, VSRC, FORCE } from '../styles/phantom/config.js';
import * as PH_AI from '../styles/phantom/ai.js';

const NO_STOP = { stopAtOver: false };
const H0 = HOOPS[0];
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r3 = (v) => (v == null ? v : Math.round(v * 1000) / 1000);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };

function watch(sim) {
  const W = { substeps: 0, double: 0, shared: 0, lost: 0, extra: 0, n0: null };
  sim.world.stages.push((w) => {
    W.substeps++;
    const hs = w.athletes.filter((a) => a.ball);
    if (hs.length > 1) W.double++;
    if (new Set(hs.map((a) => a.ball)).size < hs.length) W.shared++;
    const n = sim.balls.filter((b) => !b.test).length + hs.length;
    if (W.n0 == null) W.n0 = n;
    if (n < W.n0) W.lost++; if (n > W.n0) W.extra++;
  });
  W.ok = () => W.double === 0 && W.shared === 0 && W.lost === 0 && W.extra === 0;
  W.sum = () => ({ substeps: W.substeps, double: W.double, shared: W.shared, lost: W.lost, extra: W.extra });
  return W;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// a practice court: you (PHANTOM, team 0) and the listed athletes [{ name, x, y, team, ball, face, style }]
async function court({ seed = 7, ball = false, at = null, face = 0, others = [], brain = 'idle', play = false, zone } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'phantom', ball, brain, zone } });
  const p = sim.you; p.animeTeam = 0;
  const out = { sim, p, L: sim.layer, E: sim.layer.engine };
  for (const o of others) {
    const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: o.brain || 'idle', ball: !!o.ball, facing: o.face ?? 0, style: o.style });
    a.animeTeam = o.team ?? 0; out[o.name] = a;
  }
  sim.run(0.1, null, NO_STOP);
  place(sim, p, at?.x ?? H0.x + 25, at?.y ?? H0.y, face);
  for (const o of others) place(sim, out[o.name], o.x, o.y, o.face ?? 0);
  sim.run(0.05, null, NO_STOP);
  out.W = watch(sim);
  return out;
}
const hidden = (V, obs, p) => V.alpha(obs, p);

export const tests = {
  // ---------------------------------------------------------------- the registry, slots, metadata
  async registry() {
    await import('../styles/star/index.js');   // directive 10: STAR is built, so the reaction is available
    const S = getStyle('phantom'), bad = validateStyle('phantom');
    const ids = ['phantom.first', 'phantom.drive', 'phantom.bulletPass', 'phantom.oop'];
    const cds = Object.fromEntries(ids.map((id) => [id, getAbility(id)?.cooldown]));
    const copy = Object.fromEntries(ids.map((id) => [id, canCopy(id, { by: 'copycat.copy' })]));
    const pool = copyPool('phantom', { kind: 'any' });
    const onB = resolveEntry(S.slots.a1, { ball: {} }), offB = resolveEntry(S.slots.a1, { ball: null });
    const shadowReg = !!getZone('phantom.shadow'), shadowPool = S.zones.includes('phantom.shadow');
    const avail = reactionAvailable(STAR_REACTION), listed = listReactions().some((d) => d.id === REACTION.id);
    const ok = bad.length === 0 && S.rarity === 'epic' && onB === 'phantom.drive' && offB === 'phantom.first' && S.slots.a2 === 'phantom.bulletPass'
      && S.awakening.slots.a3 === 'phantom.oop' && S.awakening.name === 'VANISHING POINT'
      && cds['phantom.first'] === 60 && cds['phantom.drive'] === 60 && cds['phantom.bulletPass'] === 75 && getAbility('phantom.oop').uses === 1
      && copy['phantom.first'] === null && copy['phantom.drive'] === null && copy['phantom.bulletPass'] === null && copy['phantom.oop'] !== null
      && copyInfo('phantom.first').src === 'def' && pool.ids.length === 3
      && shadowReg && !shadowPool && SHADOW.enabled === false && S.zones[0] === 'phantom.dime'
      && listed && avail === null && BULLET.category === 'protected';
    return { ok, bad, onB, offB, cds, copy, pool: pool.ids, shadowReg, shadowPool, avail };
  },

  // ---------------------------------------------------------------- visibility per observer
  async visibilityPerObserver() {
    const { sim, p, L, M, O, W } = await court({ others: [{ name: 'M', x: H0.x + 30, y: H0.y + 8, team: 0 }, { name: 'O', x: H0.x + 20, y: H0.y - 6, team: 1, ball: true }] });
    const V = L.visibility;
    const r = L.activate(p, 'a1');
    sim.run(0.1, null, NO_STOP);
    const fade = { opp: r3(hidden(V, O, p)), self: r3(hidden(V, p, p)) };
    sim.run(0.3, null, NO_STOP);
    const vis = { opp: hidden(V, O, p), oppTeam: hidden(V, { team: 'a1' }, p), self: hidden(V, p, p), mate: hidden(V, M, p), spectator: hidden(V, null, p) };
    const st = L.state(p).slots.a1;
    const tangible = sim.world.athletes.includes(p);
    const ok = r.ok && fade.opp > 0 && fade.opp < 1 && vis.opp === 0 && vis.oppTeam === 0 && Math.abs(vis.self - FIRST.selfAlpha) < 1e-6 && Math.abs(vis.mate - FIRST.mateAlpha) < 1e-6 && vis.spectator === 1
      && V.canSee(M, p) && !V.canSee(O, p) && st.cd > 59 && tangible && W.ok();
    sim.dispose();
    return { ok, r, fade, vis, cd: r3(st.cd), poss: W.sum() };
  },

  // ---------------------------------------------------------------- opponents' AI: last known position only
  async aiLastKnownOnly() {
    const { sim, p, L, M, O } = await court({ others: [{ name: 'M', x: H0.x + 30, y: H0.y + 8, team: 0 }, { name: 'O', x: H0.x + 18, y: H0.y - 6, team: 1, ball: true }] });
    const Bo = { p: O, react0: 0.1, blindUntil: -Infinity, key: 'bo', seed: 1, L: { react: 0.1, reactSpread: 0 } };
    const Bm = { p: M, react0: 0.1, blindUntil: -Infinity, key: 'bm', seed: 2, L: { react: 0.1, reactSpread: 0 } };
    const per = createPerception({ layer: L, world: sim.world, brainsOf: () => [Bo, Bm], delayFor: () => 0.05, now: () => L.now() });
    per.frame();
    sim.run(0.2, () => per.frame(), NO_STOP);
    L.activate(p, 'a1');
    sim.run(0.4, () => per.frame(), NO_STOP);
    const x0 = p.pos.x, y0 = p.pos.y;
    L.engine.blink(p, x0 + 9, y0 + 6);
    sim.run(0.5, () => per.frame(), NO_STOP);
    const oLag = per.lagged(p, 0.05, Bo), mLag = per.lagged(p, 0.05, Bm);
    per.dispose();
    const ok = !!oLag?.hidden && D2(oLag, { x: x0, y: y0 }) < 1.5 && D2(mLag, p.pos) < 0.6 && !mLag.hidden;
    sim.dispose();
    return { ok, oLag: oLag && { x: r3(oLag.x), y: r3(oLag.y), hidden: oLag.hidden }, real: { x: r3(p.pos.x), y: r3(p.pos.y) }, mLag: mLag && { x: r3(mLag.x), y: r3(mLag.y) } };
  },

  // ---------------------------------------------------------------- the user steers the hidden character
  async controlWhileHidden() {
    let dir = { x: 0, y: 0 };
    const { sim, p, L, O } = await court({ brain: () => ({ dir }), others: [{ name: 'O', x: H0.x + 12, y: H0.y - 10, team: 1, ball: true }] });
    L.activate(p, 'a1');
    sim.run(0.4, null, NO_STOP);
    const x0 = p.pos.x, y0 = p.pos.y;
    dir = { x: 0, y: 1 };
    sim.run(0.8, null, NO_STOP);
    const moved = p.pos.y - y0;
    const still = L.visibility.alpha(O, p) === 0 && L.visibility.alpha(p, p) > 0.3;
    const ok = moved > 4 && Math.abs(p.pos.x - x0) < 2 && still;
    sim.dispose();
    return { ok, moved: r3(moved), still };
  },

  // ---------------------------------------------------------------- engine path: a teammate's pass redirected
  async engineTouchPass() {
    const { sim, p, L, E, A, M, O, W } = await court({ face: Math.PI / 2, others: [
      { name: 'A', x: H0.x + 25, y: H0.y - 14, team: 0, ball: true, face: Math.PI / 2 },
      { name: 'M', x: H0.x + 25, y: H0.y + 14, team: 0 },
      { name: 'O', x: H0.x + 8, y: H0.y, team: 1 }] });
    const ev = listen(sim, ['phantom:first', 'vis:reveal']);
    L.activate(p, 'a1');
    sim.run(0.4, null, NO_STOP);
    const hid = L.visibility.alpha(O, p) === 0;
    E.pass(A, p);
    let held = 0;
    sim.run(3, () => { if (p.ball) held++; return M.ball ? false : undefined; }, NO_STOP);
    ev.off();
    const re = ev.find((e) => e.type === 'phantom:first' && e.stage === 'reappear');
    const ok = hid && !!re && re.to === M && re.ok && M.ball && L.visibility.alpha(O, p) > 0 && held < 40 && W.ok() && !L.abilities.running(p).some((r) => r.ab.id === 'phantom.first');
    sim.dispose();
    return { ok, hid, reappear: re && { to: re.to?.name, ok: re.ok }, holder: M.ball ? 'M' : p.ball ? 'P' : 'none', heldFrames: held, poss: W.sum() };
  },

  // ---------------------------------------------------------------- no teammate under the aim: he keeps it (never lost)
  async engineNoTeammateFallback() {
    const { sim, p, L, E, A, O, W } = await court({ face: Math.PI, others: [
      { name: 'A', x: H0.x + 25, y: H0.y - 14, team: 0, ball: true, face: Math.PI / 2 },
      { name: 'O', x: H0.x + 8, y: H0.y + 10, team: 1 }] });
    const ev = listen(sim, ['phantom:first']);
    L.activate(p, 'a1');
    sim.run(0.4, null, NO_STOP);
    p.facing = p.bodyFacing = 0;                   // aiming at nobody (A is behind him, to the side)
    E.pass(A, p);
    sim.until(() => !!p.ball, 3);
    sim.run(0.5, null, NO_STOP);
    ev.off();
    const re = ev.find((e) => e.stage === 'reappear');
    const ok = !!re && !re.ok && re.fallback === 'keep' && !!p.ball && L.visibility.alpha(O, p) > 0 && W.ok();
    sim.dispose();
    return { ok, re: re && { ok: re.ok, fallback: re.fallback }, holds: !!p.ball, poss: W.sum() };
  },

  // ---------------------------------------------------------------- cancellations: Zone, stun, dead ball, the cap
  async cancellations() {
    const out = {};
    // the Zone (community: "activating your Zone ends it")
    {
      const { sim, p, L, O } = await court({ others: [{ name: 'O', x: H0.x + 10, y: H0.y, team: 1, ball: true }] });
      L.activate(p, 'a1'); sim.run(0.4, null, NO_STOP);
      const before = L.visibility.alpha(O, p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone'); sim.run(0.4, null, NO_STOP);
      out.zone = { before, z: z.ok, after: L.visibility.alpha(O, p), running: L.abilities.running(p).some((r) => r.ab.id === 'phantom.first') };
      sim.dispose();
    }
    // a stun (Jackpot's stuns, any noControl)
    {
      const { sim, p, L, E, O } = await court({ others: [{ name: 'O', x: H0.x + 10, y: H0.y, team: 1, ball: true }] });
      L.activate(p, 'a1'); sim.run(0.4, null, NO_STOP);
      E.stun(p, 0.5, { by: O, source: 'test.stun', name: 'STUN' }); sim.run(0.1, null, NO_STOP);
      out.stun = { after: L.visibility.alpha(O, p), running: L.abilities.running(p).some((r) => r.ab.id === 'phantom.first') };
      sim.dispose();
    }
    // the safety cap: no contact, no reveal - over at FIRST.maxHidden
    {
      const { sim, p, L, O } = await court({ others: [{ name: 'O', x: H0.x + 10, y: H0.y, team: 1, ball: true }] });
      L.activate(p, 'a1'); sim.run(FIRST.maxHidden - 0.5, null, NO_STOP);
      const mid = L.visibility.alpha(O, p);
      sim.run(1.2, null, NO_STOP);
      out.cap = { mid, after: L.visibility.alpha(O, p), running: L.abilities.running(p).some((r) => r.ab.id === 'phantom.first') };
      sim.dispose();
    }
    const ok = out.zone.before === 0 && out.zone.z && out.zone.after > 0 && !out.zone.running
      && out.stun.after > 0 && !out.stun.running && out.cap.mid === 0 && out.cap.after > 0 && !out.cap.running;
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- no permanent invisibility by stacking
  async noStacking() {
    const { sim, p, L, O } = await court({ others: [{ name: 'O', x: H0.x + 10, y: H0.y, team: 1, ball: true }] });
    L.activate(p, 'a1'); sim.run(0.4, null, NO_STOP);
    L.abilities.resetCooldown(p, 'phantom.first');
    const again = L.activate(p, 'a1');
    const entries = L.visibility.state(p).entries.length;
    sim.run(FIRST.maxHidden + 1, null, NO_STOP);
    const after = L.visibility.alpha(O, p);
    const ok = !again.ok && /hidden/.test(again.reason) && entries === 1 && after > 0;
    sim.dispose();
    return { ok, again, entries, after };
  },

  // ---------------------------------------------------------------- Phantom Drive: a defender in front, or nothing
  async driveNeedsTarget() {
    const out = {};
    {
      const { sim, p, L } = await court({ ball: true, face: Math.PI });
      const r = L.activate(p, 'a1');
      out.alone = { ok: r.ok, reason: r.reason, cd: L.state(p).slots.a1.cd, name: L.state(p).slots.a1.id };
      sim.dispose();
    }
    {
      // a defender beside him (not in front): refused too
      const { sim, p, L } = await court({ ball: true, face: Math.PI, others: [{ name: 'Q', x: H0.x + 25, y: H0.y + 5, team: 1, face: 0 }] });
      const r = L.activate(p, 'a1');
      out.beside = { ok: r.ok, reason: r.reason };
      sim.dispose();
    }
    {
      // square in front: he goes past, the defender is LOST, Phantom keeps the ball and reappears behind him
      const { sim, p, L, E, Q, W } = await court({ ball: true, face: Math.PI, others: [{ name: 'Q', x: H0.x + 20, y: H0.y, team: 1, face: 0 }] });
      const ev = listen(sim, ['phantom:drive']);
      const r = L.activate(p, 'a1');
      let minA = 1;
      sim.run(0.25, () => { minA = Math.min(minA, L.visibility.alpha(Q, p)); }, NO_STOP);
      const lost = L.status.noControl(Q);
      sim.run(0.8, null, NO_STOP);
      ev.off();
      const F = { x: -1, y: 0 }, past = (p.pos.x - Q.pos.x) * F.x + (p.pos.y - Q.pos.y) * F.y;
      out.front = { ok: r.ok, minA: r3(minA), lost, past: r3(past), ball: !!p.ball, alpha: L.visibility.alpha(Q, p), stages: ev.map((e) => e.stage), inCourt: E.inCourt(p.pos.x, p.pos.y), poss: W.sum(), pOK: W.ok() };
      sim.dispose();
    }
    const ok = !out.alone.ok && out.alone.reason === DRIVE.toast && out.alone.cd === 0 && out.alone.name === 'phantom.drive'
      && !out.beside.ok && out.beside.reason === DRIVE.toast
      && out.front.ok && out.front.minA < 0.5 && out.front.lost && out.front.past > 1 && out.front.ball && out.front.alpha === 1 && out.front.inCourt && out.front.pOK
      && out.front.stages.join() === 'feint,slip,reappear';
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- Phantom Drive never exits the court
  async driveCourtEdge() {
    const out = {};
    {
      // the defender against the sideline: the near side's exit would leave the court, so he takes the other side
      const y = COURT.y + 3;
      const { sim, p, L, E, Q, W } = await court({ ball: true, face: Math.PI, at: { x: H0.x + 25, y }, others: [{ name: 'Q', x: H0.x + 20, y, team: 1, face: 0 }] });
      const ev = listen(sim, ['phantom:drive']);
      const r = L.activate(p, 'a1');
      sim.run(0.8, null, NO_STOP);
      ev.off();
      const ex = ev.find((e) => e.stage === 'slip')?.exit;
      out.side = { ok: r.ok, exit: ex && { x: r3(ex.x), y: r3(ex.y) }, inside: !!ex && ex.y > COURT.y + DRIVE.margin - 1e-6 && ex.y < COURT.y + COURT.h, at: { x: r3(p.pos.x), y: r3(p.pos.y) }, pOK: W.ok() };
      sim.dispose();
    }
    {
      // the defender on the baseline: no exit past him inside the court -> refused, nothing spent
      const { sim, p, L, Q } = await court({ ball: true, face: Math.PI, at: { x: COURT.x + 8, y: H0.y + 8 }, others: [{ name: 'Q', x: COURT.x + 3, y: H0.y + 8, team: 1, face: 0 }] });
      const r = L.activate(p, 'a1');
      out.baseline = { ok: r.ok, reason: r.reason, cd: L.state(p).slots.a1.cd };
      sim.dispose();
    }
    const ok = out.side.ok && out.side.inside && out.side.pOK && !out.baseline.ok && out.baseline.reason === 'no room' && out.baseline.cd === 0;
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- Phantom Oop: the ball, the paint, a random teammate
  async oopPaintRule() {
    const { sim, p, L, E, A, B, W } = await court({ ball: true, at: { x: H0.x + 25, y: H0.y }, others: [{ name: 'A', x: H0.x + 22, y: H0.y + 12, team: 0 }, { name: 'B', x: H0.x + 30, y: H0.y - 10, team: 0 }] });
    L.meters.add(p, 'awaken', 1);
    const aw = L.activate(p, 'awaken');
    sim.run(0.1, null, NO_STOP);
    const out = L.activate(p, 'a3');
    place(sim, p, H0.x + H0.dir * 8, H0.y, Math.PI);
    sim.run(0.6, null, NO_STOP);              // (past the refusal lock: a press right after a refusal is refused quietly)
    const paint = courtWhere(H0, p.pos.x, p.pos.y).paint;
    const ev = listen(sim, ['phantom:oop']);
    const inP = L.activate(p, 'a3');
    sim.run(3.5, null, NO_STOP);
    ev.off();
    const call = ev.find((e) => e.stage === 'call');
    const used = L.state(p).slots.a3.uses;
    const again = L.activate(p, 'a3');
    const ok = aw.ok && !out.ok && out.reason === 'not in the paint' && paint && inP.ok && !!call?.mate && [A, B].includes(call.mate) && used === 0 && !again.ok && W.ok();
    sim.dispose();
    return { ok, aw: aw.ok, out, paint, inP, mate: call?.mate?.name, pool: call?.pool, used, again: again.reason, poss: W.sum() };
  },

  // the teammate is RANDOM among the eligible (rolled once on Phantom's seeded stream): the same seed picks the same
  // one, different seeds spread over the pool, and the nearest isn't a rule
  async oopRandomPick() {
    const picks = [];
    for (let seed = 1; seed <= 12; seed++) {
      const { sim, p, L } = await court({ seed, ball: true, at: { x: H0.x + H0.dir * 8, y: H0.y }, others: [
        { name: 'N', x: H0.x + H0.dir * 12, y: H0.y + 6, team: 0 }, { name: 'F1', x: H0.x + H0.dir * 26, y: H0.y + 14, team: 0 }, { name: 'F2', x: H0.x + H0.dir * 24, y: H0.y - 16, team: 0 }] });
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['phantom:oop']);
      L.activate(p, 'a3'); sim.run(0.05, null, NO_STOP);
      ev.off();
      picks.push(ev.find((e) => e.stage === 'call')?.mate?.name ?? null);
      sim.dispose();
    }
    // the same seed again: the same pick
    const { sim, p, L } = await court({ seed: 3, ball: true, at: { x: H0.x + H0.dir * 8, y: H0.y }, others: [
      { name: 'N', x: H0.x + H0.dir * 12, y: H0.y + 6, team: 0 }, { name: 'F1', x: H0.x + H0.dir * 26, y: H0.y + 14, team: 0 }, { name: 'F2', x: H0.x + H0.dir * 24, y: H0.y - 16, team: 0 }] });
    L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP);
    const ev = listen(sim, ['phantom:oop']);
    L.activate(p, 'a3'); sim.run(0.05, null, NO_STOP);
    ev.off();
    const again = ev.find((e) => e.stage === 'call')?.mate?.name;
    sim.dispose();
    const distinct = new Set(picks).size, nearest = picks.filter((x) => x === 'N').length;
    const ok = picks.every(Boolean) && distinct >= 2 && nearest < picks.length && again === picks[2];
    return { ok, picks, distinct, nearest, again };
  },

  // a forced pick (dev): the index into the eligible list
  async oopForcedPick() {
    return withDev(async () => {
      const { sim, p, L } = await court({ ball: true, at: { x: H0.x + H0.dir * 8, y: H0.y }, others: [{ name: 'A', x: H0.x + H0.dir * 14, y: H0.y + 8, team: 0 }, { name: 'B', x: H0.x + H0.dir * 20, y: H0.y - 8, team: 0 }] });
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP);
      const pool = oopEligible(p, L).map((q) => q.name);
      L.rng.force(p, FORCE.oopPick, 1);
      const ev = listen(sim, ['phantom:oop']);
      L.activate(p, 'a3'); sim.run(0.05, null, NO_STOP);
      ev.off();
      const pick = ev.find((e) => e.stage === 'call')?.mate?.name;
      sim.dispose();
      return { ok: pick === pool[1], pool, pick };
    });
  },

  // ---------------------------------------------------------------- Dime: the right receiver, refreshed, never stacked
  async dimeEngine() {
    const { sim, p, L, E, M, O, W } = await court({ ball: true, face: Math.PI / 2, others: [{ name: 'M', x: H0.x + 25, y: H0.y + 14, team: 0 }, { name: 'O', x: H0.x + 10, y: H0.y - 10, team: 1 }] });
    L.meters.add(p, 'zone', 1);
    const z = L.activate(p, 'zone');
    E.pass(p, M);
    sim.until(() => !!M.ball, 3); sim.run(0.05, null, NO_STOP);
    const s1 = L.status.list ? L.status.list(M).find((s) => s.id === DIME_STATUS) : M.anime.statuses.find((s) => s.id === DIME_STATUS);
    const onSelf = p.anime.statuses.some((s) => s.id === DIME_STATUS), onOpp = O.anime?.statuses?.some((s) => s.id === DIME_STATUS) ?? false;
    const hiddenM = L.visibility.alpha(O, M);
    // a second pass: back and forth, the same boost refreshed (one status, no second modifier)
    E.pass(M, p); sim.until(() => !!p.ball, 3); sim.run(1.0, null, NO_STOP);
    const left1 = M.anime.statuses.find((s) => s.id === DIME_STATUS)?.left;
    E.pass(p, M); sim.until(() => !!M.ball, 3); sim.run(0.05, null, NO_STOP);
    const n = M.anime.statuses.filter((s) => s.id === DIME_STATUS).length, left2 = M.anime.statuses.find((s) => s.id === DIME_STATUS)?.left;
    // another speed Zone's buff in the same family: only the strongest counts (no stacking)
    L.status.apply(M, { id: 'test.zone.fast', family: 'speed', cat: 'buff', caps: { runSpeed: { mul: 1.15 } }, dur: 5, source: 'test' });
    const mod = M.ath?.mods?.find?.((m) => m.id === 'anime.status') || null;
    const run = mod?.caps?.runSpeed?.mul ?? null;
    const ok = z.ok && !!s1 && s1.family === DIME.family && !onSelf && !onOpp && hiddenM === 1 && n === 1 && left2 > left1 && (run == null || Math.abs(run - Math.max(DIME.boost, 1.15)) < 1e-6) && W.ok();
    sim.dispose();
    return { ok, z: z.ok, s1: s1 && { family: s1.family, dur: s1.dur }, onSelf, onOpp, n, left1: r3(left1), left2: r3(left2), run, poss: W.sum() };
  },

  // ---------------------------------------------------------------- AI: a playmaker, aims before the hidden contact
  async aiHints() {
    const { sim, p, L, E, A, M, O } = await court({ others: [
      { name: 'A', x: H0.x + 30, y: H0.y - 8, team: 0, ball: true },
      { name: 'M', x: H0.x + 10, y: H0.y + 6, team: 0 },
      { name: 'O', x: H0.x + 26, y: H0.y + 12, team: 1 }] });
    const v = { p, layer: L, engine: E, holder: A, hoop: E.attackHoop(p), mates: [A, M], opps: [O] };
    const wFirst = PH_AI.AI['phantom.first'].want(v), iFirst = PH_AI.AI['phantom.first'].intent(v);
    const oop0 = PH_AI.AI['phantom.oop'].want(v);
    const ok = wFirst > 0.2 && iFirst.to && iFirst.to !== p && oop0 === 0 && PH_AI.PERSONALITY.teamwork > 0.8;
    sim.dispose();
    return { ok, wFirst, to: iFirst.to?.name, oop0 };
  },
};
