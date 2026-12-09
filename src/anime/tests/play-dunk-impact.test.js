// The destructive dunk's gameplay side (A08, directive 09 §18-19.4, §23, §35 scenarios 17-19; docs/anime/
// play-dunk-impact.md): one impact per made dunk (never for a blocked one), the radial knockback by tier with falloff,
// destinations clamped to the court and apart, the ragdoll lifecycle and every way out of it, restart safety, a dunk at
// the buzzer, determinism (same seed, same affected list and positions), recent() for late joiners, the dunk
// classification, and a many-seed AI soak in which nobody stays ragdolled past its duration.
//   node tools/anime-test.mjs play-dunk-impact
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { IMPACT_EV } from '../play/impact.js';
import { RAGDOLL_EV, RAGDOLL_STATUS, PHASES, ragdollView } from '../play/ragdoll.js';
import { P, keys, entry, validate, isProvisional } from '../parity/index.js';
import { pageMatch } from './play-qa.test.js';
import { tickPoses, beginRenderFrame, rigFor, currentPose, clearAll } from '../anim/pose.js';
import { tickRagdolls, clearRagdolls } from '../anim/ragdoll.js';

const NO_STOP = { stopAtOver: false };
const PRACTICE = { seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
const MARGIN = 0.1;                         // s: a ragdoll ends within its duration + this

async function withSim(fn, opts = PRACTICE) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// every ragdoll START has exactly one END, within its duration (+ MARGIN) unless something ended it early
function pairs(ev) {
  const open = new Map(), out = [];
  for (const e of ev) {
    if (e.type === RAGDOLL_EV.START) open.set(e.rid, e);
    if (e.type === RAGDOLL_EV.END) { const s = open.get(e.rid); open.delete(e.rid); out.push({ who: e.who?.name, tier: e.tier, why: e.why, len: s ? r3(e.t - s.t) : null, dur: s ? r3(s.dur) : null, late: s ? e.t - s.t > s.dur + MARGIN : true }); }
  }
  return { ended: out, open: [...open.values()].map((e) => e.who?.name), ok: open.size === 0 && out.every((x) => !x.late) };
}
// the court the bodies must end inside (the walls' box) and apart from each other
function valid(sim, bodies) {
  const B = sim.play.court.bounds(), out = [];
  for (const q of bodies) {
    const inside = q.pos.x > B.x0 && q.pos.x < B.x1 && q.pos.y > B.y0 && q.pos.y < B.y1;
    const near = Math.min(...sim.world.athletes.filter((a) => a !== q).map((a) => dist(a.pos, q.pos)));
    const rag = !!sim.layer.status.get(q, RAGDOLL_STATUS), ctl = !sim.layer.status.noControl(q);
    out.push({ name: q.name, inside, sep: r3(near), rag, ctl, ok: inside && near > 1.2 && !rag && ctl && !q.down });
  }
  return { ok: out.every((o) => o.ok), bodies: out };
}
function guard(sim) {
  const G = { bad: null, frames: 0 };
  sim.hooks.frame.push(() => { G.frames++; const I = sim.play.ball.integrity(); if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) }; });
  G.ok = () => !G.bad && sim.play.integrity.twoHolders === 0 && !sim.play.errors.length;
  return G;
}

// a practice dunk: you D ft out from the left rim (lat across), people around the rim at { name, d (out from the rim
// along the dunk line), lat, team }; Space; watch
function scene(sim, { D = 9, lat = 0, people = [], secs = 3, before = null } = {}) {
  const h = sim.hoops[0], c = h.rimCenter(), you = sim.you;
  you.animeTeam = 0;
  const out = { you };
  for (const o of people) {
    const x = c.x + h.dir * o.d, y = c.y + (o.lat || 0);
    const a = sim.add({ name: o.name, x, y, brain: 'idle', facing: Math.atan2(y - c.y, x - c.x) + Math.PI });
    a.animeTeam = o.team ?? 1;
    sim.play.engine.blink(a, x, y, { anywhere: true, stop: true });
    out[o.name] = a;
  }
  sim.play.engine.blink(you, c.x + h.dir * D, c.y + lat, { stop: true });
  if (!you.ball) sim.play.ball.restart(you, {});
  sim.run(0.3, null, NO_STOP);
  before?.(out);
  const ev = listen(sim, [IMPACT_EV.DUNK, RAGDOLL_EV.START, RAGDOLL_EV.END, SHOOT_EV.SCORED, EV.BLOCK, EV.LOOSE]);
  const r = sim.play.finish.begin(you, {});
  out.begin = r;
  return { ...out, ev, h, c, run: (s = secs, each = null) => sim.run(s, each, NO_STOP) };
}
const tierIdx = (t) => P('dunk.victimOrder').indexOf(t);
const brief = (a) => ({ who: a.who.name, tier: a.tier, dist: r3(a.dist), dur: r3(a.dur), to: { x: r3(a.to.x), y: r3(a.to.y) } });

export const tests = {
  // the dunk.* entries this module adds: valid, all 'adaptation' (not B:Z values), sourced, every tier present
  async parity() {
    const mine = keys('dunk.').filter((k) => entry(k).area === 'dunk');
    const problems = validate().filter((x) => mine.some((k) => x.startsWith(k + ':')));
    const tiers = P('dunk.tierOrder').every((t) => P('dunk.tier')[t]?.radius > 0 && P('dunk.crater.radius')[t]);
    const victims = P('dunk.victimOrder').every((t) => { const K = P('dunk.knock')[t], F = P('dunk.ragdoll.phases')[t]; return K && K.dur[0] > 0 && K.dur[1] >= K.dur[0] && K.dist[1] >= K.dist[0] && F && PHASES.every((ph) => F[ph] != null); });
    const ranges = P('dunk.knock').light.dur[0] >= 0.15 - 1e-9 && P('dunk.knock').ultimate.dur[1] <= 1.8 + 1e-9;
    const ok = problems.length === 0 && mine.length >= 20 && mine.every((k) => entry(k).ev === 'adaptation' && isProvisional(entry(k).ev) && entry(k).src) && tiers && victims && ranges;
    return { ok, keys: mine.length, problems, tiers, victims, ranges };
  },

  // scenario 17: a made dunk - one score, one impact (the contract's fields), opponents inside the radius displaced by
  // tier with falloff (closest hardest), a teammate a short stumble at most, nobody outside the radius or the dunker;
  // every ragdoll starts after the impact and ends once inside its duration; all recover in valid, separate spots
  async madeDunk() {
    return withSim(async (sim) => {
      const G = guard(sim);
      const S = scene(sim, { people: [{ name: 'A', d: 2.5, lat: 1 }, { name: 'B', d: 5, lat: -2 }, { name: 'C', d: 9.5, lat: 4 }, { name: 'X', d: 18 }, { name: 'M', d: 3, lat: -3.5, team: 0 }] });
      S.run(3.2);
      S.ev.off();
      const imp = S.ev.filter((e) => e.type === IMPACT_EV.DUNK), scored = S.ev.filter((e) => e.type === SHOOT_EV.SCORED);
      const e = imp[0] || {};
      const fields = ['id', 't', 'tick', 'who', 'hoop', 'pos', 'dir', 'kind', 'tier', 'intensity', 'style', 'radius', 'seed', 'affected'].every((k) => k in e) && 'originStyle' in e;
      const A = (n) => e.affected?.find((a) => a.who.name === n) || null;
      const order = S.ev.findIndex((x) => x.type === IMPACT_EV.DUNK) < S.ev.findIndex((x) => x.type === RAGDOLL_EV.START);
      const ranges = (e.affected || []).every((a) => { const K = P('dunk.knock')[a.tier]; return a.cosmetic || (a.dur >= K.dur[0] - 1e-6 && a.dur <= K.dur[1] + 1e-6 && a.dist <= K.dist[1] + 1e-6); });
      const fall = A('A') && A('B') && tierIdx(A('A').tier) >= tierIdx(A('B').tier) && A('A').dist > A('B').dist && A('A').dur > A('B').dur;
      const who = (e.affected || []).map((a) => a.who.name).sort().join(',');
      const mate = A('M') && A('M').friendly && tierIdx(A('M').tier) <= tierIdx(P('dunk.knock.friendly').maxTier);
      const pr = pairs(S.ev);
      const v = valid(sim, [S.A, S.B, S.C, S.M]);
      const atTo = ['A', 'B'].every((n) => dist(S[n].pos, A(n).to) < 0.6);
      const ok = S.begin.ok && scored.length === 1 && scored[0].kind === 'dunk' && imp.length === 1 && fields && e.kind === 'dunk' && e.who === sim.you
        && Math.abs(Math.hypot(e.dir.x, e.dir.y) - 1) < 1e-3 && e.intensity >= 0 && e.intensity <= 1 && e.seed === e.seed >>> 0 && e.radius === P('dunk.tier')[e.tier].radius
        && who === 'A,B,M' && fall && mate && ranges && order && pr.ok && pr.ended.length === 3 && v.ok && atTo && G.ok() && sim.play.ball.counts.doubleScoreAttempts == null;
      return { ok, scored: scored.length, impacts: imp.length, fields, kind: e.kind, tier: e.tier, intensity: e.intensity, radius: e.radius, affected: (e.affected || []).map(brief), fall, mate, ranges, order, ragdolls: pr, valid: v, atTo, guard: G.bad };
    });
  },

  // scenario 18: a blocked dunk - a real jump in front of the drive: the block happens, no score, no impact, no
  // ragdoll on anyone (the defenders under the rim stay where they are), the ball loose and then someone's
  async blockedDunk() {
    return withSim(async (sim) => {
      if (!sim.play.getAction(ACT.JUMP)) return { ok: true, skipped: 'no jump action' };
      const G = guard(sim);
      const h = sim.hoops[0];
      const S = scene(sim, { D: 10, people: [{ name: 'O', d: 5, lat: 0.5 }, { name: 'A', d: 2.5, lat: 2 }, { name: 'B', d: 3, lat: -2.5 }] });
      const facing = h.dir > 0 ? 0 : Math.PI; S.O.facing = S.O.bodyFacing = facing;
      const at = { A: { ...S.A.pos }, B: { ...S.B.pos } };
      const j = sim.play.input.press(S.O, ACT.JUMP, {});
      S.run(3);
      S.ev.off();
      const blk = S.ev.filter((e) => e.type === EV.BLOCK), loose = S.ev.some((e) => e.type === EV.LOOSE);
      const scored = S.ev.filter((e) => e.type === SHOOT_EV.SCORED), imp = S.ev.filter((e) => e.type === IMPACT_EV.DUNK), rag = S.ev.filter((e) => e.type === RAGDOLL_EV.START);
      const still = dist(S.A.pos, at.A) < 0.8 && dist(S.B.pos, at.B) < 0.8;
      const log = sim.play.finish.log.at(-1);
      const ok = j.ok && blk.length >= 1 && blk[0].kind === 'dunk' && scored.length === 0 && imp.length === 0 && rag.length === 0 && still && log?.result === 'blocked' && loose && sim.play.impacts.count === 0 && G.ok();
      return { ok, jumped: j.ok, blocks: blk.length, kind: blk[0]?.kind, scored: scored.length, impacts: imp.length, ragdolls: rag.length, still, result: log?.result, loose, guard: G.bad };
    });
  },

  // scenario 19 (the sim half): the same dunk twice from the same seed - the identical impact (id, tier, intensity,
  // seed) and affected list (who, tier, to, dur), and the identical final positions of everyone
  async deterministic() {
    const once = () => withSim(async (sim) => {
      const S = scene(sim, { D: 11, lat: 2, people: [{ name: 'A', d: 2, lat: 0.5 }, { name: 'B', d: 4, lat: -1 }, { name: 'C', d: 5.5, lat: 3 }, { name: 'M', d: 6, lat: -4, team: 0 }] });
      S.run(3);
      S.ev.off();
      const e = S.ev.find((x) => x.type === IMPACT_EV.DUNK);
      return JSON.stringify({ e: e ? { id: e.id, tick: e.tick, kind: e.kind, tier: e.tier, intensity: e.intensity, seed: e.seed, pos: e.pos, dir: e.dir, aff: e.affected.map((a) => ({ who: a.who.name, tier: a.tier, to: a.to, dur: a.dur, dist: a.dist })) } : null,
        pos: sim.world.athletes.map((a) => [a.name, a.pos.x.toFixed(6), a.pos.y.toFixed(6)]) });
    });
    const a = await once(), b = await once();
    const ok = a === b && JSON.parse(a).e && JSON.parse(a).e.aff.length >= 3;
    return { ok, same: a === b, sample: JSON.parse(a).e?.aff?.slice(0, 2) };
  },

  // boundary: a heavy push from under the rim toward the baseline corner is clamped inside the court, turned along
  // the wall rather than eaten by it, and ends in a valid spot (resolve's plan and the body's real end agree)
  async cornerClamp() {
    return withSim(async (sim) => {
      const G = guard(sim);
      const h = sim.hoops[0], c = h.rimCenter(), B = sim.play.court.bounds(), m = P('dunk.knock.margin');
      // a victim between the rim and the baseline, toward the corner
      const v = sim.add({ name: 'V', x: c.x - h.dir * 2.5, y: c.y + 2.5, brain: 'idle' }); v.animeTeam = 1;
      sim.play.engine.blink(v, c.x - h.dir * 2.5, c.y + 2.5, { anywhere: true, stop: true });
      sim.you.animeTeam = 0; sim.play.engine.blink(sim.you, c.x + h.dir * 12, c.y, { stop: true });
      sim.run(0.2, null, NO_STOP);
      const cls = { kind: 'dunk', tier: 'ultimate', intensity: 1 };
      const plan = sim.play.impacts.resolve(sim.you, { x: c.x, y: c.y }, cls, { seed: 5 });
      const a = plan.find((x) => x.who === v);
      const L = P('dunk.knock')[a.tier].dist[1], R = P('dunk.knock.redirect');
      const inside = (p) => p.x >= B.x0 + m - 1e-6 && p.x <= B.x1 - m + 1e-6 && p.y >= B.y0 + m - 1e-6 && p.y <= B.y1 - m + 1e-6;
      const ev = listen(sim, [RAGDOLL_EV.START, RAGDOLL_EV.END]);
      sim.play.ragdoll.hit(v, { by: sim.you, tier: a.tier, dir: a.dir, to: a.to, dur: a.dur, seed: a.seed });
      sim.run(a.dur + 0.5, null, NO_STOP); ev.off();
      const pr = pairs(ev), val = valid(sim, [v]);
      // the raw push would leave the court; the redirected one keeps most of its length
      const raw = { x: v.pos.x, y: v.pos.y };
      const wouldLeave = !inside({ x: a.from.x + a.dir.x * L * 0.9, y: a.from.y + a.dir.y * L * 0.9 });
      const ok = a.tier === 'ultimate' && inside(a.to) && wouldLeave && a.dist >= L * 0.45 && inside(raw) && dist(raw, a.to) < 0.6 && pr.ok && val.ok && G.ok();
      return { ok, tier: a.tier, from: { x: r3(a.from.x), y: r3(a.from.y) }, to: { x: r3(a.to.x), y: r3(a.to.y) }, dist: r3(a.dist), L, wouldLeave, end: { x: r3(raw.x), y: r3(raw.y) }, bounds: B, ragdolls: pr, valid: val, redirect: R };
    });
  },

  // hit again mid-ragdoll: the first ends ('rehit') and the second starts from where the body is; one END per START;
  // nobody stuck. A ragdolled body taken by an engine fall (an ankle break) yields to it at once.
  async rehitAndYield() {
    return withSim(async (sim) => {
      const G = guard(sim);
      const h = sim.hoops[0], c = h.rimCenter();
      const v = sim.add({ name: 'V', x: c.x + h.dir * 8, y: c.y, brain: 'idle' }); v.animeTeam = 1;
      const w = sim.add({ name: 'W', x: c.x + h.dir * 14, y: c.y + 8, brain: 'idle' }); w.animeTeam = 1;
      sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, [RAGDOLL_EV.START, RAGDOLL_EV.END]);
      const R = sim.play.ragdoll;
      R.hit(v, { by: sim.you, tier: 'heavy', dir: { x: h.dir, y: 0 }, to: { x: v.pos.x + h.dir * 5, y: v.pos.y }, dur: 1.0, seed: 1 });
      sim.run(0.4, null, NO_STOP);
      const mid = ragdollView(v);
      const p1 = { ...v.pos };
      R.hit(v, { by: sim.you, tier: 'medium', dir: { x: 0, y: 1 }, to: { x: v.pos.x, y: v.pos.y + 3 }, dur: 0.6, seed: 2 });
      const fromSecond = sim.layer.status.get(v, RAGDOLL_STATUS)?.data.from;
      sim.run(1.2, null, NO_STOP);
      // the yield: W ragdolled, then an ankle break takes him
      R.hit(w, { by: sim.you, tier: 'heavy', dir: { x: 0, y: -1 }, to: { x: w.pos.x, y: w.pos.y - 4 }, dur: 1.2, seed: 3 });
      sim.run(0.2, null, NO_STOP);
      const ak = sim.play.ankle.trigger(w, sim.you, { dur: 0.8 });
      sim.run(0.1, null, NO_STOP);
      const yielded = !sim.layer.status.get(w, RAGDOLL_STATUS);
      sim.run(2.5, null, NO_STOP); ev.off();
      const pr = pairs(ev);
      const whys = pr.ended.map((x) => `${x.who}:${x.why}`);
      const val = valid(sim, [v, w]);
      const ok = !!mid && mid.phase !== 'hit' && whys.includes('V:rehit') && whys.includes('V:time') && whys.includes('W:yield') && ak.ok && yielded
        && dist(fromSecond, p1) < 0.05 && pr.ok && pr.ended.length === 3 && val.ok && G.ok();
      return { ok, midPhase: mid?.phase, whys, ankle: ak.ok, yielded, ragdolls: pr, valid: val };
    });
  },

  // a match dunk: the score goes up by 2 exactly once, one impact; restart safety - a gameplay ragdoll still running when
  // the next possession goes live is ended first ('restart'), so nobody is down at the live ball
  async matchRestartSafety() {
    return withSim(async (sim) => {
      const m = sim.play.match.start({ mode: '2v2', sim, brainFor: () => IDLE }); sim.match = m;
      try {
        const G = guard(sim);
        sim.until(() => m.state === 'live', 6);
        const p = sim.play.holder(), team = m.teamOf(p), h = sim.play.attackHoop(p), c = h.rimCenter();
        const opp = m.teams[1 - team], mate = m.teams[team].find((a) => a !== p);
        const out = (d, lat) => ({ x: c.x + h.dir * d, y: c.y + lat });
        sim.play.engine.blink(p, out(9, 0).x, out(9, 0).y, { stop: true });
        opp.forEach((q, k) => { const s = out(2.5 + k * 2.5, k ? -2 : 1.5); sim.play.engine.blink(q, s.x, s.y, { stop: true }); });
        if (mate) { const s = out(20, 10); sim.play.engine.blink(mate, s.x, s.y, { stop: true }); }
        sim.run(0.2, null, NO_STOP);
        const score0 = m.score[0] + m.score[1];
        const ev = listen(sim, [IMPACT_EV.DUNK, RAGDOLL_EV.START, RAGDOLL_EV.END, SHOOT_EV.SCORED, EV.MATCH + 'live', EV.MATCH + 'restart', EV.MATCH + 'score']);
        let atLive = null;
        const offLive = sim.layer.bus.on(EV.MATCH + 'live', () => { if (atLive == null) atLive = { rag: sim.play.ragdoll.active().map((q) => q.name), noCtl: [...m.teams[0], ...m.teams[1]].filter((q) => sim.layer.status.noControl(q)).map((q) => q.name) }; });
        const r = sim.play.finish.begin(p, {});
        // the long one: a ragdoll applied during the dead ball that would outlast it
        let long = null;
        sim.run(5, (S) => { if (!long && m.state === 'scoreReset') { const q = opp[opp.length - 1]; long = S.play.ragdoll.hit(q, { by: p, tier: 'ultimate', dir: { x: h.dir, y: 0 }, to: { x: q.pos.x, y: q.pos.y }, dur: 6, seed: 9 }); } }, NO_STOP);
        ev.off(); offLive();
        const pts = m.score[0] + m.score[1] - score0;
        const imp = ev.filter((e) => e.type === IMPACT_EV.DUNK), sc = ev.filter((e) => e.type === EV.MATCH + 'score');
        const pr = pairs(ev);
        const longEnd = pr.ended.find((x) => x.dur === 6);
        const ok = r.ok && pts === 2 && sc.length === 1 && imp.length === 1 && imp[0].affected.length >= 1 && !!long?.ok && longEnd?.why === 'restart'
          && atLive && atLive.rag.length === 0 && atLive.noCtl.length === 0 && open0(pr) && m.state === 'live' && G.ok();
        return { ok, began: r.ok, pts, scores: sc.length, impacts: imp.length, affected: imp[0]?.affected.map(brief), long: long?.ok, longEnd, atLive, ragdolls: pr.ended, state: m.state };
      } finally { m.stop(); sim.match = null; }
    });
  },

  // a dunk at the buzzer: released before 0:00, judged after - it counts once, the impact goes out once, the match
  // ends, and every knockback plays out over the results and ends by its time, with nobody left without control
  async buzzerDunk() {
    return withSim(async (sim) => {
      const m = sim.play.match.start({ mode: '2v2', sim, brainFor: () => IDLE }); sim.match = m;
      try {
        const G = guard(sim);
        sim.until(() => m.state === 'live', 6);
        const p = sim.play.holder(), team = m.teamOf(p), h = sim.play.attackHoop(p), c = h.rimCenter();
        const opp = m.teams[1 - team];
        sim.play.engine.blink(p, c.x + h.dir * 9, c.y, { stop: true });
        opp.forEach((q, k) => sim.play.engine.blink(q, c.x + h.dir * (2.5 + k * 2), c.y + (k ? -2 : 1.5), { stop: true }));
        sim.run(0.2, null, NO_STOP);
        const score0 = m.score[0] + m.score[1];
        const ev = listen(sim, [IMPACT_EV.DUNK, RAGDOLL_EV.START, RAGDOLL_EV.END, SHOOT_EV.SCORED, EV.MATCH + 'ending', EV.MATCH + 'results', EV.MATCH + 'score']);
        // the rim frame comes dunk.gather + dunk.rise after the press: the buzzer goes just after it
        m.clock = P('dunk.gather') + P('dunk.rise') + 0.02;
        const r = sim.play.finish.begin(p, {});
        sim.run(4, null, NO_STOP); ev.off();
        const pts = m.score[0] + m.score[1] - score0;
        const imp = ev.filter((e) => e.type === IMPACT_EV.DUNK), pr = pairs(ev);
        const results = ev.some((e) => e.type === EV.MATCH + 'results'), buzzer = ev.find((e) => e.type === EV.MATCH + 'score')?.buzzer;
        const all = [...m.teams[0], ...m.teams[1]];
        const stuck = all.filter((q) => sim.layer.status.get(q, RAGDOLL_STATUS) || sim.layer.status.noControl(q)).map((q) => q.name);
        const ok = r.ok && pts === 2 && imp.length === 1 && imp[0].affected.length >= 1 && results && buzzer === true && pr.ok && pr.ended.length === imp[0].affected.length && pr.ended.every((x) => x.why === 'time') && stuck.length === 0 && G.ok();
        return { ok, began: r.ok, pts, impacts: imp.length, affected: imp[0]?.affected.length, results, buzzer, ragdolls: pr.ended, stuck, state: m.state };
      } finally { m.stop(); sim.match = null; }
    });
  },

  // recent(): the impact stays for parity dunk.crater.life seconds (sim state for a late joiner), then it's gone
  async recentImpacts() {
    return withSim(async (sim) => {
      const S = scene(sim, { people: [{ name: 'A', d: 3, lat: 1 }] });
      S.run(1.2);
      S.ev.off();
      const e = S.ev.find((x) => x.type === IMPACT_EV.DUNK);
      const now1 = sim.play.impacts.recent();
      const life = P('dunk.crater.life'), left = life - (sim.play.now() - e.t);
      sim.run(left - 0.3, null, NO_STOP);
      const before = sim.play.impacts.recent().length;
      sim.run(0.6, null, NO_STOP);
      const after = sim.play.impacts.recent().length;
      const ok = !!e && now1.length === 1 && now1[0].id === e.id && now1[0].who === sim.you && before === 1 && after === 0;
      return { ok, life, first: now1.length, before, after };
    });
  },

  // the dunk's kind / tier / intensity from its source: Space, a sprint, an oop, a Style's named dunks (GIANT, PHANTOM
  // OOP through the mate's reservation, COPYCAT's chain), a borrowed move keeps its origin Style, the Awakening one
  // tier up (never to ultimate), a Zone adds intensity
  async classify() {
    return withSim(async (sim) => {
      const C = (src) => sim.play.impacts.classify(sim.you, { style: 'giant', speed: 0, ...src });
      const rows = {
        space: C({ style: 'flash' }),
        sprint: C({ style: 'flash', speed: 20 }),
        oop: C({ style: 'flash', oop: true }),
        postDunk: C({ abilities: [{ id: 'giant.postDunk' }] }),
        contact: C({ abilities: [{ id: 'giant.contactDunk' }], awakened: true }),
        nam: C({ abilities: [{ id: 'giant.nam' }], awakened: true }),
        phantomOop: C({ style: 'lock', oop: true, reservation: { kind: 'phantom.oop', style: 'phantom' } }),
        chain: C({ style: 'copycat', abilities: [{ id: 'copycat.copyChain' }] }),
        borrowed: C({ style: 'copycat', abilities: [{ id: 'giant.contactDunk', origin: 'giant' }] }),
        posterizer: C({ zone: 'giant.posterizer' }),
        awakenedSpace: C({ style: 'flash', awakened: true, speed: 20 }),
      };
      const ok = rows.space.kind === 'dunk' && rows.space.tier === 'ordinary' && rows.sprint.tier === 'power' && rows.sprint.intensity > rows.space.intensity
        && rows.oop.kind === 'oop' && rows.postDunk.kind === 'giant.postDunk' && rows.postDunk.tier === 'power'
        && rows.contact.kind === 'contact' && rows.contact.tier === 'super' && rows.nam.tier === 'ultimate' && rows.nam.kind === 'giant.nam'
        && rows.phantomOop.kind === 'oop' && rows.phantomOop.tier === 'super' && rows.phantomOop.originStyle === 'phantom'
        && rows.chain.kind === 'copycat.copyChain' && rows.borrowed.originStyle === 'giant' && rows.borrowed.style === 'copycat' && rows.borrowed.kind === 'contact'
        && rows.posterizer.kind === 'posterizer' && rows.awakenedSpace.tier === 'super'
        && Object.values(rows).every((r) => r.intensity >= 0 && r.intensity <= 1);
      return { ok, rows: Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, `${r.kind}/${r.tier}/${r.intensity}${r.originStyle ? '/' + r.originStyle : ''}`])) };
    });
  },

  // GIANT's Post Dunk through the play layer: the Style's own dunk emits the impact (kind giant.postDunk, power) once,
  // with the shoved defender left to GIANT's own displacement while it slides, and everyone recovers
  async styleDunkEmits() {
    const sim = await makeSim({ seed: 5, mode: 'practice', play: true, you: { style: 'giant', brain: () => ({ hold: true }) } });
    try {
      if (!sim.layer.play) sim.layer.play = sim.play;
      const G = guard(sim), L = sim.layer, p = sim.you, h = sim.hoops[0], c = h.rimCenter();
      p.animeTeam = 0;
      sim.layer.engine.blink(p, c.x + h.dir * 8, c.y, { anywhere: true, stop: true, face: h.dir > 0 ? Math.PI : 0 });
      if (!p.ball) sim.play.ball.restart(p, {});
      const d = sim.add({ name: 'D', x: c.x + h.dir * 5.5, y: c.y, brain: 'idle' }); d.animeTeam = 1;
      const e2 = sim.add({ name: 'E', x: c.x + h.dir * 3, y: c.y - 4, brain: 'idle' }); e2.animeTeam = 1;
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [IMPACT_EV.DUNK, RAGDOLL_EV.START, RAGDOLL_EV.END, SHOOT_EV.SCORED]);
      L.activate(p, 'a1', {});
      sim.until(() => L.abilities.current(p, 'a1') === 'giant.postDunk', 2.5);
      const r = L.activate(p, 'a1', {});
      sim.run(4, null, NO_STOP); ev.off();
      const imp = ev.filter((e) => e.type === IMPACT_EV.DUNK), sc = ev.filter((e) => e.type === SHOOT_EV.SCORED);
      const pr = pairs(ev), val = valid(sim, [d, e2]);
      const ok = r.ok && sc.length === 1 && imp.length === 1 && imp[0].kind === 'giant.postDunk' && imp[0].tier === 'power' && imp[0].style === 'giant' && pr.ok && val.ok && G.ok();
      return { ok, activated: r.ok, scored: sc.length, impacts: imp.map((e) => `${e.kind}/${e.tier}/${e.intensity}`), affected: imp[0]?.affected.map(brief), ragdolls: pr.ended, valid: val };
    } finally { sim.dispose(); }
  },

  // the procedural ragdoll pose (presentation, §23.5): it follows the sim state only - started by the driver when the
  // sim ragdolls someone, through every phase (lifted off the shadow in the air, rolled, flat on the floor in the
  // slide, back up at the getup), never an error, gone when the state ends; and the sim is the same with it or without
  async ragdollPose() {
    const one = (withPose) => withSim(async (sim) => {
      const h = sim.hoops[0], c = h.rimCenter();
      const v = sim.add({ name: 'V', x: c.x + h.dir * 10, y: c.y, brain: 'idle' }); v.animeTeam = 1;
      sim.run(0.2, null, NO_STOP);
      clearAll(); clearRagdolls();
      sim.play.ragdoll.hit(v, { by: sim.you, tier: 'ultimate', dir: { x: h.dir, y: 0 }, to: { x: v.pos.x + h.dir * 8, y: v.pos.y }, dur: 1.6, seed: 1234 });
      const seen = {}, err = [];
      const offErr = globalThis.__reportError; globalThis.__reportError = (e) => err.push(String(e));
      try {
        sim.run(2.2, (S) => {
          if (!withPose) return;
          tickPoses(1 / 60, 1 / 60, S.world.athletes); tickRagdolls(S.world.athletes); beginRenderFrame();
          const st = ragdollView(v), q = rigFor(v);
          if (!st) { seen.after = seen.after || { pose: currentPose(v) }; return; }
          const lift = (q.z ?? 0) - (v.z || 0), yaw = Math.abs(Math.atan2(Math.sin((q.bodyFacing ?? 0) - (v.bodyFacing ?? 0)), Math.cos((q.bodyFacing ?? 0) - (v.bodyFacing ?? 0))));
          const hip = q !== v ? q.J?.hipC?.z ?? null : null;
          const S0 = seen[st.phase] || (seen[st.phase] = { n: 0, maxLift: 0, maxYaw: 0, proxy: false, minHip: Infinity });
          S0.n++; S0.maxLift = Math.max(S0.maxLift, lift); S0.maxYaw = Math.max(S0.maxYaw, yaw); S0.proxy ||= q !== v; if (hip != null) S0.minHip = Math.min(S0.minHip, hip);
        }, NO_STOP);
      } finally { globalThis.__reportError = offErr; }
      sim.run(0.5, (S) => { if (withPose) { tickPoses(1 / 60, 1 / 60, S.world.athletes); tickRagdolls(S.world.athletes); } }, NO_STOP);
      const gone = withPose ? currentPose(v) === null : true;
      clearAll(); clearRagdolls();
      return { seen, err, gone, end: [r3(v.pos.x), r3(v.pos.y)] };
    });
    const a = await one(true), b = await one(false);
    const S = a.seen, phases = PHASES.every((ph) => S[ph]?.n > 0 && S[ph].proxy);
    const hip0 = S.hit.minHip;
    const ok = phases && S.air.maxLift > 1 && S.hit.maxLift < 0.2 && S.slide.maxYaw > 0.5 && S.slide.minHip < hip0 - 1 && a.gone && !a.err.length && JSON.stringify(a.end) === JSON.stringify(b.end);
    return { ok, phases, hitHip: r3(hip0), air: S.air && { lift: r3(S.air.maxLift), yaw: r3(S.air.maxYaw) }, slide: S.slide && { yaw: r3(S.slide.maxYaw), hip: r3(S.slide.minHip) }, getup: S.getup && { hip: r3(S.getup.minHip) }, gone: a.gone, err: a.err.slice(0, 2), sameSim: JSON.stringify(a.end) === JSON.stringify(b.end) };
  },

  // the AI soak (§23.6): AI 2v2 / 3v3 matches over many seeds with knockbacks thrown in every few seconds on top of the
  // real dunks - every ragdoll ends inside its duration (or earlier, at a restart / a yield), nobody stays without
  // control afterwards, the AI plays on (each knocked athlete moves again), one ball, no errors
  async aiSoak() {
    const rows = [];
    for (const [mode, seed] of [['2v2', 1], ['2v2', 2], ['3v3', 3], ['3v3', 4], ['2v2', 5], ['3v3', 6]]) {
      const sim = await pageMatch(mode, { seed });
      try {
        const m = sim.m, G = guard(sim), ev = listen(sim, [RAGDOLL_EV.START, RAGDOLL_EV.END, IMPACT_EV.DUNK]);
        const all = [...m.teams[0], ...m.teams[1]];
        const tiers = P('dunk.victimOrder'), rng = sim.play.rng(null, 'test.soak');
        const lastEnd = new Map(), moved = new Map(), liveSince = new Map();   // liveSince: live play since his last ragdoll
        const offEnd = sim.layer.bus.on(RAGDOLL_EV.END, (e) => { lastEnd.set(e.who, sim.world.time); moved.set(e.who, false); liveSince.set(e.who, 0); });
        let nextHit = 3, overLock = 0;
        sim.run(90, (S) => {
          const t = S.world.time;
          if (m.state === 'live' && t >= nextHit) {
            nextHit = t + 2.5 + rng.next() * 2;
            const q = all[rng.int(all.length)], tier = tiers[rng.int(tiers.length)], K = P('dunk.knock')[tier];
            const u = rng.next() * Math.PI * 2, L = K.dist[1], to = S.play.engine.clampToBounds(q.pos.x + Math.cos(u) * L, q.pos.y + Math.sin(u) * L, 1.5);
            if (!q.down) S.play.ragdoll.hit(q, { by: null, tier, dir: { x: Math.cos(u), y: Math.sin(u) }, to, dur: K.dur[1], seed: rng.int(1 << 30) });
          }
          for (const q of all) {
            const v = ragdollView(q);
            if (m.state === 'live' && liveSince.has(q)) liveSince.set(q, liveSince.get(q) + 1 / 60);   // (sim.run steps at 60 fps)
            if (v && v.t > v.dur + MARGIN) overLock++;
            if (!v && moved.get(q) === false && Math.hypot(q.vel.x, q.vel.y) > 0.5) moved.set(q, true);
          }
        }, NO_STOP);
        ev.off(); offEnd();
        const pr = pairs(ev);
        // (a ragdoll still open at the end of the run is fine if it is still inside its duration)
        const openLate = all.filter((q) => { const v = ragdollView(q); return v && v.t > v.dur + MARGIN; }).length;
        // (an athlete whose last ragdoll ended in the final seconds may not have moved yet; a dead ball - a score reset -
        // does not count: he waits for the restart standing)
        const frozen = all.filter((q) => moved.get(q) === false && sim.world.time - (lastEnd.get(q) ?? 0) > 3 && (liveSince.get(q) ?? 0) > 3).map((q) => q.name);
        const stillRag = all.filter((q) => sim.layer.status.get(q, RAGDOLL_STATUS) && ragdollView(q).t > ragdollView(q).dur + MARGIN).map((q) => q.name);
        rows.push({ mode, seed, hits: pr.ended.length, impacts: ev.filter((e) => e.type === IMPACT_EV.DUNK).length, open: pr.open.length, openLate, late: pr.ended.filter((x) => x.late).length, overLock, frozen, stillRag, why: [...new Set(pr.ended.map((x) => x.why))], score: [...m.score], ok: pr.ended.every((x) => !x.late) && !openLate && overLock === 0 && !frozen.length && !stillRag.length && G.ok() && pr.ended.length >= 8 });
      } finally { sim.dispose(); }
    }
    return { ok: rows.every((r) => r.ok), rows };
  },
};
function open0(pr) { return pr.open.length === 0 && pr.ended.every((x) => !x.late); }
