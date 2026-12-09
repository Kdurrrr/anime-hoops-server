// KING on the play layer (request 13 s.9; docs/anime/king.md): No Look Pass (a protected pass; the receiver at the arc
// shoots at once - the 80% roll from King's own half; inside the arc no forced shot), Flop (a runner straight into
// him falls and loses the ball; nobody comes: King is stunned), Self Alley (the real toss, the catch, the dunk; out of
// range refused; blocked only from the SIDE), Turnover (the handler on King's side loses it, King runs the floor and
// dunks; refused on the other side / with the ball), King's Block (a live dunk swatted: the ball King's, the dunker
// down, no basket), Majestic (block reach and pass speed), freedom, a determinism hash and the no-leak checks. Every
// sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { NOLOOK, FLOP, ALLEY, TURNOVER, KBLOCK, MAJESTIC } from '../styles/king/config.js';

await import('../styles/king/index.js');

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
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
// a practice court with the play layer: you (KING unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'king' } = {}, fn) {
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
    out.awaken = () => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };
    out.kingStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('king.') || String(s.source || '').startsWith('king.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one).
// `at` = { d, s }: feet out from the rim KING attacks, sideways; `ball`: KING gets the ball
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'king', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'king') L.equip(p, 'king');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const others = sim.world.athletes.filter((a) => a !== p);
    if (ball) pl.ball.restart(p, { why: 'test' });
    place(sim, p, pos(at).x, pos(at).y, Math.atan2(c.y - pos(at).y, c.x - pos(at).x));
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 18 : -18), 0));
    sim.run(0.1, null, NO_STOP);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, pos, G: guard(sim) };
    out.team = m.teamOf(p);
    out.mates = others.filter((a) => m.teamOf(a) === out.team);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    out.score = () => m.score[out.team];
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.holder = () => pl.holder();
    out.kingStatusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('king.') || String(x.source || '').startsWith('king.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const scoredBy = (ev, who) => ev.filter((e) => e.type === SHOOT_EV.SCORED && e.who === who);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

export const tests = {
  // ---------------------------------------------------------------- C on ball: NO LOOK PASS
  // from King's own half to a teammate set at the arc: the look away, a PROTECTED pass, the catch, the forced shot at
  // once (the 80% make: the seeded roll decides, and a make scores); a teammate inside the arc just catches it
  async noLookPassForcesShot() {
    return team({ ball: true, at: { d: 52, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const q = o.mates[0], spot = pos({ d: 24, s: 3 });
      place(sim, q, spot.x, spot.y, 0);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['king:noLookPass', EV.PASS_CATCH, SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      let prot = null;
      const r = L.activate(p, 'a1');
      sim.run(4, () => { const F = pl.ball.flight?.(); if (F && !F.done && !prot) prot = [...(F.protect || [])]; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:noLookPass'), force = ev.find((e) => e.stage === 'force'), rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === q);
      const made = scoredBy(ev, q).length;
      const ok = r.ok && ['look', 'release', 'force'].every((x) => st.includes(x)) && force?.shooter === q && !!rel
        && (prot || []).includes(PROT.INTERCEPT_ABILITY) && (!force.make || made === 1) && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, make: force?.make, released: !!rel, made, prot, guard: G.brief() };
    });
  },
  async noLookPassInsideNoForce() {
    return team({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pos, G } = o;
      const q = o.mates[0], spot = pos({ d: 9, s: -4 });
      place(sim, q, spot.x, spot.y, 0);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['king:noLookPass', SHOOT_EV.RELEASE]);
      const r = L.activate(p, 'a1');
      sim.run(2, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:noLookPass');
      const ok = r.ok && st.includes('catch') && !st.includes('force') && !ev.some((e) => e.type === SHOOT_EV.RELEASE) && q.ball && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, qBall: !!q.ball };
    });
  },
  // ---------------------------------------------------------------- C off ball: FLOP
  // the handler runs straight into King's brace: both go down (King's fall is drawn, he keeps his feet in the sim),
  // the ball is King's
  async flopSteals() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'H', d: 29, s: 0, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, H, G, pl } = o;
      const ev = listen(sim, ['king:flop', 'play:ragdoll.start']);
      const r = L.activate(p, 'a1');
      H.ctrl = new ScriptedController((t, me) => { const dx = p.pos.x - me.pos.x, dy = p.pos.y - me.pos.y, l = Math.hypot(dx, dy) || 1; return { dir: { x: dx / l, y: dy / l }, sprint: true }; });
      sim.run(2.2, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:flop'), c = ev.find((e) => e.stage === 'contact');
      const ok = r.ok && st.includes('contact') && c?.stole === true && c?.fell === true && !!p.ball && !st.includes('fail') && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, contact: c && { stole: c.stole, fell: c.fell, why: c.why }, holder: o.holder(), guard: G.brief() };
    });
  },
  async flopFailsStuns() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'H', d: 32, s: 6, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, H, G } = o;
      const none = L.activate(o.H, 'a1');
      const ev = listen(sim, ['king:flop']);
      const r = L.activate(p, 'a1');
      let stunned = 0;
      sim.run(2.6, () => { if ((p.anime?.statuses || []).some((x) => x.cat === 'stun' && x.source === 'king.flop')) stunned++; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:flop');
      const ok = r.ok && st.includes('fail') && !st.includes('contact') && stunned > 0 && !!H.ball && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, stunnedFrames: stunned, holder: o.holder(), none: none.reason };
    });
  },
  // ---------------------------------------------------------------- V: SELF ALLEY
  async selfAlleyDunks() {
    return court({ ball: true, at: { d: 16, s: 3 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['king:selfAlley', SHOOT_EV.SCORED, 'play:aerial.catch']);
      const r = L.activate(p, 'a2');
      let maxZ = 0;
      sim.run(3, () => { maxZ = Math.max(maxZ, p.z || 0); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:selfAlley');
      const ok = r.ok && ['drive', 'toss', 'leap', 'catch', 'dunk'].every((x) => st.includes(x)) && scoredBy(ev, p).length === 1 && maxZ > 2 && G.ok() && cdOf(L, p, 'a2') > 50;
      return { ok, r: r.ok || r.reason, stages: st, scored: scoredBy(ev, p).length, maxZ: r3(maxZ), guard: G.brief() };
    });
  },
  async selfAlleyRange() {
    return court({ ball: true, at: { d: 27, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const r = L.activate(p, 'a2');
      return { ok: !r.ok && r.reason === ALLEY.toast && cdOf(L, p, 'a2') === 0, r: r.reason };
    });
  },
  // only the side blocks it: a defender beside the rim (King's side band) jumping at some moment of the dunk blocks
  // it at least once over a sweep of jump timings; a defender in front of him (under the rim) never does
  async selfAlleySideOnly() {
    const tryOne = (where, delay) => court({ ball: true, at: { d: 16, s: 0 }, others: [{ name: 'S', d: 30, s: 20, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, h, S } = o;
      const c = rimOf(h), dir = h.dir;
      const at = where === 'side' ? { x: c.x + dir * 1.3, y: c.y + 2.3 } : { x: c.x - dir * 0.2, y: c.y };
      place(sim, S, at.x, at.y, Math.atan2(p.pos.y - at.y, p.pos.x - at.x));
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['king:selfAlley', SHOOT_EV.SCORED, EV.BLOCK]);
      const r = L.activate(p, 'a2');
      let t0 = null, jumped = false;
      sim.run(3, () => {
        const toss = ev.find((e) => e.stage === 'toss');
        if (toss && t0 == null) t0 = toss.t;
        if (t0 != null && !jumped && sim.play.now() >= t0 + delay) { jumped = true; pl.actions.start(S, ACT.JUMP, {}); }
      }, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:selfAlley');
      return { r: r.ok, blocked: st.includes('blocked'), scored: scoredBy(ev, p).length, side: ev.find((e) => e.type === EV.BLOCK)?.side ?? null };
    });
    const delays = [0.2, 0.28, 0.36, 0.44, 0.52, 0.6];
    const side = [], front = [];
    for (const d of delays) { side.push(await tryOne('side', d)); front.push(await tryOne('front', d)); }
    const ok = side.some((x) => x.blocked && x.side === 'side') && front.every((x) => !x.blocked && x.scored === 1) && side.every((x) => x.r) && front.every((x) => x.r);
    return { ok, side: side.map((x) => `${x.blocked ? 'B' : '-'}${x.scored}`), front: front.map((x) => `${x.blocked ? 'B' : '-'}${x.scored}`) };
  },
  // ---------------------------------------------------------------- awakened C: TURNOVER
  // the handler on King's side, King 10 ft off him: locked down, the ball pops to King's teammate, King runs the
  // floor, gets it back and dunks (+2); refused with the ball, and on the other side of the court
  async turnoverRunsTheFloor() {
    return team({ ball: true, at: { d: 64, s: 4 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const aw = o.awaken();
      const q = o.opps[0], m = o.mates[0];
      const withBall = L.activate(p, 'a1');
      const qa = pos({ d: 74, s: 0 }), ma = pos({ d: 56, s: -12 });
      place(sim, q, qa.x, qa.y, 0); place(sim, m, ma.x, ma.y, 0);
      pl.ball.transfer(p, q, 'test', { force: true });
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['king:turnover', SHOOT_EV.SCORED]);
      const s0 = o.score();
      const r = L.activate(p, 'a1');
      sim.run(4.5, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:turnover');
      const ok = aw.ok && !withBall.ok && withBall.reason === TURNOVER.toastBall && r.ok && ['lock', 'strip', 'run', 'giveBack', 'dunk'].every((x) => st.includes(x))
        && scoredBy(ev, p).length === 1 && o.score() - s0 === 2 && L.abilities.usesLeft(p, 'king.turnover') === 0 && pl.reserve.list().length === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, withBall: withBall.reason, r: r.ok || r.reason, stages: st, dScore: o.score() - s0, R: pl.reserve.list().length, guard: G.brief() };
    });
  },
  async turnoverOtherSideRefused() {
    return team({ ball: true, at: { d: 20, s: 4 } }, async (o) => {
      const { sim, p, L, pl, pos } = o;
      o.awaken();
      const q = o.opps[0], qa = pos({ d: 14, s: 0 });
      place(sim, q, qa.x, qa.y, 0);
      pl.ball.transfer(p, q, 'test', { force: true });
      sim.run(0.05, null, NO_STOP);
      const r = L.activate(p, 'a1');
      return { ok: !r.ok && r.reason === TURNOVER.toastSide && L.abilities.usesLeft(p, 'king.turnover') === 1, r: r.reason };
    });
  },
  // ---------------------------------------------------------------- awakened B: KING'S BLOCK
  // an opponent rises for a dunk at his basket; King, 14 ft off, chases it down: the ball is King's, the dunker is
  // ragdolled, no basket; with no dunk on, it is refused
  async kingsBlockSwats() {
    return team({ ball: true, at: { d: 60, s: 4 } }, async (o) => {
      const { sim, p, L, pl, G, E } = o;
      o.awaken();
      const q = o.opps[0], hq = E.attackHoop(q), cq = rimOf(hq);
      const qa = { x: hq.x + hq.dir * 7, y: cq.y + 1 };
      place(sim, q, qa.x, qa.y, Math.atan2(cq.y - qa.y, cq.x - qa.x));
      place(sim, p, hq.x + hq.dir * 17, cq.y + 8, 0);
      pl.ball.transfer(p, q, 'test', { force: true });
      sim.run(0.05, null, NO_STOP);
      const none = L.activate(p, 'a3');
      const ev = listen(sim, ['king:kingsBlock', SHOOT_EV.SCORED, EV.BLOCK, 'play:ragdoll.start']);
      const sOpp0 = o.m.score[o.m.teamOf(q)];
      const d = pl.actions.start(q, ACT.DUNK, {});
      sim.run(0.08, null, NO_STOP);
      const r = L.activate(p, 'a3');
      sim.run(2, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'king:kingsBlock'), sw = ev.find((e) => e.stage === 'swat');
      const ok = !none.ok && none.reason === KBLOCK.toast && (d.ok || d.buffered) && r.ok && st.includes('swat') && sw?.outcome === 'capture' && sw?.fell === true
        && scoredBy(ev, q).length === 0 && o.m.score[o.m.teamOf(q)] === sOpp0 && !!p.ball && ev.some((e) => e.type === EV.BLOCK && e.who === p) && G.ok();
      return { ok, none: none.reason, dunk: d.ok || d.reason, r: r.ok || r.reason, stages: st, swat: sw && { outcome: sw.outcome, fell: sw.fell }, kingBall: !!p.ball, oppScored: scoredBy(ev, q).length, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- T: MAJESTIC
  // the caps (block reach, pass speed) and the compatibility category: an opponent's dunk made unblockable to
  // ORDINARY blocks is blocked by King's jump (at some timing of a sweep), while the same dunk made unblockable to
  // abilities too ('all') never is
  async majesticReach() {
    const caps = await court({ at: { d: 20, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const b0 = P('block.r', p), s0 = P('pass.speed', p);
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      return { z: z.ok || z.reason, blockR: r3(P('block.r', p) / b0), pass: r3(P('pass.speed', p) / s0) };
    });
    const tryOne = (by, delay) => court({ at: { d: 3, s: 2.2 }, others: [{ name: 'Q', d: 12, s: 0, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, h, Q } = o;
      const c = rimOf(h);
      place(sim, Q, h.x + h.dir * 8, c.y, Math.atan2(0, -h.dir));
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone');
      sim.run(0.05, null, NO_STOP);
      pl.block.unblockable(Q, { by, dur: 3, source: 'test' });
      const ev = listen(sim, ['king:majestic', SHOOT_EV.SCORED]);
      const d = pl.actions.start(Q, ACT.DUNK, {});
      sim.run(delay, null, NO_STOP);
      pl.actions.start(p, ACT.JUMP, {});
      sim.run(2, null, NO_STOP);
      ev.off();
      return { d: d.ok || d.reason, blocked: stages(ev, 'king:majestic').includes('block'), scored: scoredBy(ev, Q).length };
    });
    const delays = [0, 0.08, 0.16, 0.24, 0.32];
    const ord = [], all = [];
    for (const dl of delays) { ord.push(await tryOne('ordinary', dl)); all.push(await tryOne('all', dl)); }
    const ok = caps.z === true && Math.abs(caps.blockR - MAJESTIC.blockR) < 1e-6 && Math.abs(caps.pass - MAJESTIC.passSpeed) < 1e-6
      && ord.some((x) => x.blocked) && all.every((x) => !x.blocked);
    return { ok, caps, ord: ord.map((x) => `${x.blocked ? 'B' : '-'}${x.scored}${x.d === true ? '' : x.d}`), all: all.map((x) => `${x.blocked ? 'B' : '-'}${x.scored}`) };
  },
  // ---------------------------------------------------------------- freedom
  // the moves need no target beyond what they say: Self Alley alone works; no new keys
  async freedom() {
    return court({ ball: true, at: { d: 14, s: -4 } }, async (o) => {
      const { sim, p, L, G } = o;
      const sa = L.activate(p, 'a2'); sim.run(2.5, null, NO_STOP);
      const keys = Object.keys(L.state(p).slots);
      const ok = sa.ok && keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k)) && G.ok();
      return { ok, selfAlley: sa.ok || sa.reason, keys };
    });
  },
  // ---------------------------------------------------------------- determinism
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 50, s: 3 } }, async (o) => {
      const { sim, p, L, pos } = o;
      const q = o.mates[0], sp = pos({ d: 24, s: -6 });
      place(sim, q, sp.x, sp.y, 0);
      const ev = listen(sim, ['king:noLookPass', 'king:selfAlley', SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const trace = [];
      let f = 0;
      L.activate(p, 'a1');
      sim.run(3, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(q.pos.x), r3(q.pos.y), r3(q.z || 0)]); }, NO_STOP);
      const at = pos({ d: 15, s: 2 });
      sim.play.ball.restart(p, { why: 'test' }); place(sim, p, at.x, at.y, Math.atan2(o.c.y - at.y, o.c.x - at.x));
      L.activate(p, 'a2');
      sim.run(2.5, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, e.make ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 4, a, b };
  },
  async noLeaks() {
    return team({ ball: true, at: { d: 64, s: 4 } }, async (o) => {
      const { sim, p, L, pl, pos } = o;
      const q = o.opps[0];
      const all = () => sim.world.athletes.flatMap((a) => o.kingStatusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      o.awaken();
      const qa = pos({ d: 74, s: 0 });
      place(sim, q, qa.x, qa.y, 0);
      pl.ball.transfer(p, q, 'test', { force: true });
      sim.run(0.05, null, NO_STOP);
      const tr = L.activate(p, 'a1'); sim.run(0.2, null, NO_STOP);
      out.turnover = tr.ok || tr.reason;
      out.midR = pl.reserve.list().length;
      L.meters.endAwaken(p, 'test');
      sim.run(4, null, NO_STOP);
      out.awaken = { statuses: all(), R: pl.reserve.list().length, time: pl.time.all().length };
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zoneOn = all().length; out.zr = zr.ok || zr.reason;
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      out.zone = { statuses: all(), mods: sim.world.athletes.reduce((n, a) => n + pl.mods.list(a).length, 0) };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, time: pl.time.all().length };
      L.equip(p, 'king'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.turnover === true && out.midR === 1 && out.awaken.statuses.length === 0 && out.awaken.R === 0 && out.awaken.time === 0 && out.zoneOn > 0
        && out.zone.statuses.length === 0 && out.zone.mods === 0 && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.time === 0
        && out.end.statuses.length === 0 && out.end.R === 0;
      return { ok, ...out };
    });
  },
};
