// Request 14 - special-ability protection and ball transactions (play/contest.js; docs/anime/play-defense.md §8).
// The mandatory protected-dunk test for every protected dunk that can be staged here (Curse King's Malevolent Dunk,
// Honored One's Infinity Dunk, Psychic's Blitz and True Power): ordinary defenders in front try legitimate blocks and
// steals - by human key presses and by the play AI - and the finish scores exactly once; then a verified special
// counter is let through and an incorrect one is refused, by the same decision block.js / steal.js use. Then the
// counterplay rules (Goat's Full Court Green counters live, Silver's Titan Smash hardened, King's Self Alley toss
// exposed), the possession invariants from the request-14 audit (E1-E5, E7, E8: PROT.CINE, reservations, the keyed
// ball reserve, score transactions), a restart ending a ball-tied run, the protected-loss refund, local-time windows.
//   node tools/anime-test.mjs q14-protect
import { makeSim } from './harness.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { rimOf, launch, flightTime } from '../play/shoot.js';
import { createPlayAI } from '../ai/play/brain.js';
import { registerAbility } from '../core/ability.js';
import { registerStyle } from '../core/style.js';
import { COURT } from '../../config.js';
import '../styles/curseking/index.js';
import '../styles/honoredone/index.js';
import '../styles/psychic/index.js';
import '../styles/goat/index.js';
import '../styles/silver/index.js';
import '../styles/king/index.js';
import '../styles/skarp/index.js';
import '../styles/perfection/index.js';
import { DRIB as PF_DRIB, SLAM as PF_SLAM } from '../styles/perfection/config.js';
import { SHOT as PS_SHOT } from '../styles/psychic/config.js';
import { AWAKEN as CK_AWAKEN, MDUNK } from '../styles/curseking/config.js';
import { AWAKEN as HO_AWAKEN, IDUNK } from '../styles/honoredone/config.js';
import { AWAKEN as PS_AWAKEN, TRUE, BLITZ } from '../styles/psychic/config.js';
import { TITAN } from '../styles/silver/config.js';
import { GREEN } from '../styles/goat/config.js';

const NS = { stopAtOver: false };
const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;

// a 2v2 match: you (style) + an idle mate against two defenders - idle, or the play AI (ai: difficulty object)
async function inMatch(style, { ai = null, seed = 7 } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball: false, brain: 'idle' } });
  const AI = ai ? createPlayAI(sim.play, { difficulty: 'hard', seed }) : null;
  const brainFor = (a, info) => (AI && info.team === 1 ? AI.brainFor(a, { ...info, difficulty: ai }) : IDLE);
  const m = sim.play.match.start({ mode: '2v2', sim, brainFor }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 6);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p);
    const [A, B] = E.opponentsOf(p), M = E.teammatesOf ? E.teammatesOf(p)[0] : sim.world.athletes.find((a) => a !== p && E.sameTeam(a, p));
    return await fn({ sim, m, p, L, E, pl, h, A, B, M });
  } finally { m?.stop(); sim.match = null; AI?.dispose(); sim.dispose(); }
}

// the human path: every frame a free defender near the finisher presses the keys a player would - JUMP at an airborne
// or finishing holder, STEAL at a grounded one (the same play.input.press the keyboard uses)
function harass(o, who, { from = 7, steal = true } = {}) {
  const { sim, pl, L, p } = o, c = { jump: 0, steal: 0 };
  const fn = () => {
    if (!p.ball) return;
    for (const D of who) {
      if (!D || D.down || L.status?.noControl?.(D) || (pl.ragdoll?.active?.() || []).includes(D)) continue;
      if ((D.play?.runs || []).some((r) => !r.done)) continue;
      const d = D2(D.pos, p.pos); if (d > from) continue;
      D.facing = D.bodyFacing = Math.atan2(p.pos.y - D.pos.y, p.pos.x - D.pos.x);
      const air = p.grounded === false || (p.z || 0) > 0.5 || pl.actions.is(p, ACT.DUNK) || pl.actions.is(p, ACT.LAYUP);
      if (air) { if (pl.input.press(D, ACT.JUMP, {})?.ok) c.jump++; }
      else if (steal && d < 5 && pl.input.press(D, ACT.STEAL, { ang: D.facing })?.ok) c.steal++;
    }
  };
  sim.hooks.frame.push(fn);
  c.off = () => { const i = sim.hooks.frame.indexOf(fn); if (i >= 0) sim.hooks.frame.splice(i, 1); };
  return c;
}
// what happened to the finisher's ball: every steal / block / loose / opponent transfer against him, the scores
function watch(o) {
  const { sim, E, p } = o, w = { lost: 0, blocks: 0, steals: 0, awards: [], refused: 0, attempts: { jump: 0, steal: 0 }, dunks: 0 };
  const bus = sim.layer.bus, offs = [], live = () => !w.awards.length;       // (after the basket the ball changes hands anyway)
  const why = (k, e) => { w.lost++; (w.how ||= []).push(`${k}:${e.how || e.why || '?'}:${e.who?.name}@${sim.play.now().toFixed(2)}`); };
  // (a take from his hands; a rebound of the ball the dunk put through the rim before the match credits it is not one)
  offs.push(bus.on(EV.TRANSFER, (e) => { if (live() && e.from === p && e.who && !E.sameTeam(e.who, p) && !['rebound', 'recover', 'collect', 'restart'].includes(e.how)) why('transfer', e); }));
  offs.push(bus.on(EV.LOOSE, (e) => { if (live() && (e.from === p || e.holder === p) && e.who && e.who !== p && !E.sameTeam(e.who, p)) why('loose', e); }));
  offs.push(bus.on(EV.BLOCK, (e) => { if (e.shooter === p) w.blocks++; }));
  offs.push(bus.on(EV.STEAL, (e) => { if (e.result === 'steal' && e.victim === p) w.steals++; }));
  offs.push(bus.on('match:score', (e) => { w.awards.push(e.pts); }));
  offs.push(bus.on('play:contest', (e) => { if (e.who === p) w.refused++; }));
  offs.push(bus.on(EV.ACT_START, (e) => { if (e.who !== p && !E.sameTeam(e.who, p) && (e.act === ACT.JUMP || e.act === ACT.STEAL)) w.attempts[e.act]++; if (e.who === p && e.act === ACT.DUNK) w.dunks++; }));
  w.off = () => offs.forEach((f) => f());
  return w;
}
// the counters, asked of the one decision at the first frame the finisher is in his dunk with the ball
function countersAtDunk(o, D) {
  const { sim, pl, p } = o, got = { seen: false };
  const fn = () => {
    if (got.seen || !p.ball || !pl.actions.is(p, ACT.DUNK)) return;
    got.seen = true;
    const q = (kind, x) => pl.contest.preview(kind, { defender: D, target: p, ...x });
    got.ordinaryBlock = q('block', { ability: false }).out;
    got.ordinarySteal = q('steal', { ability: false }).out;                                  // (refused, or punished: an ankle)
    got.wrongCounter = q('block', { ability: true, counter: 'giant.snatch' }).out;          // an ability block: not one of its counters
    got.wrongSteal = q('steal', { ability: true, attack: 'steal.ability' }).out;
    got.special = q('steal', { ability: true, attack: 'skarp.thunderClap' }).out;           // the developer-authorised exception
  };
  sim.hooks.frame.push(fn);
  return got;
}
const countersOk = (c) => c.seen && c.ordinaryBlock === 'refused' && (c.ordinarySteal === 'refused' || c.ordinarySteal === 'punish') && c.wrongCounter === 'refused' && c.wrongSteal === 'refused' && c.special === 'open';

// the ordinary defender in front: the first frame the finisher is in his dunk, B is set 3 ft ahead of him on his line
// to the rim, facing him (a staging step - from there B's keys / B's AI do the rest)
function frontAtDunk(o, D) {
  const { sim, pl, E, p } = o, st = { set: false, frozen: null };
  const fn = () => {
    if (st.set || !p.ball || !pl.actions.is(p, ACT.DUNK)) return;
    st.set = true;
    const c = rimOf(E.attackHoop(p)), d = D2(c, p.pos) || 1, u = { x: (c.x - p.pos.x) / d, y: (c.y - p.pos.y) / d }, k = Math.min(3, d * 0.6);
    place(sim, D, p.pos.x + u.x * k, p.pos.y + u.y * k, Math.atan2(-u.y, -u.x));
    st.frozen = !!(pl.time?.frozen?.(D) || o.L.status?.noControl?.(D));
  };
  sim.hooks.frame.push(fn);
  st.off = () => { const i = sim.hooks.frame.indexOf(fn); if (i >= 0) sim.hooks.frame.splice(i, 1); };
  return st;
}
// one protected dunk, staged by `setup`, run with the defenders `B` (and `A` if he can still act) going for it
async function protectedDunk(style, setup, { ai = null, pts, secs = 4.5 } = {}) {
  return inMatch(style, { ai }, async (o) => {
    const { sim, m, p, A, B } = o;
    const r = await setup(o);
    m.needClear = [false, false]; if (m.rules) m.rules.clearBack = false;
    const team = m.teamOf(p), s0 = [...m.score];
    const w = watch(o), c = countersAtDunk(o, B), fr = frontAtDunk(o, B), hr = ai ? null : harass(o, [A, B]);
    const go = r.go();
    sim.run(secs, null, NS);
    w.off(); hr?.off(); fr.off();
    const gain = m.score[team] - s0[team], other = m.score[1 - team] - s0[1 - team];
    const tries = hr ? hr.jump + hr.steal : w.attempts.jump + w.attempts.steal;
    // (a defender the move itself froze / stunned can't try: Infinity Dunk's domain - then nobody has to)
    const ok = !!go?.ok && gain === pts && other === 0 && w.awards.length === 1 && w.lost === 0 && w.blocks === 0 && countersOk(c) && fr.set && (tries > 0 || fr.frozen);
    return { ok, go: go?.ok ? 'ok' : go?.reason, gain, awards: w.awards, lost: w.lost, how: w.how || null, blocks: w.blocks, tries, frozen: fr.frozen, attempts: w.attempts, refused: w.refused, counters: c };
  });
}
// the four staged dunks (their own Style tests' staging, plus a second defender B at the rim in the lane)
const atRim = (o, D, d = 3.5) => place(o.sim, D, o.h.x + o.h.dir * d, o.h.y + 0.6, o.h.dir > 0 ? 0 : Math.PI);
const STAGES = {
  mdunk: { style: 'curseking', pts: MDUNK.pts, async setup(o) {
    const { sim, p, L, pl, h, A, B } = o;
    pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
    L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(CK_AWAKEN.hold + 0.25, null, NS);
    place(sim, p, h.x + h.dir * 24, h.y, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * 18, h.y + 1, 0); atRim(o, B);
    sim.run(0.05, null, NS);
    return { go: () => L.activate(p, 'a3', {}) };
  } },
  idunk: { style: 'honoredone', pts: IDUNK.pts, async setup(o) {
    const { sim, p, L, pl, h, A, B } = o;
    pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NS);
    L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(HO_AWAKEN.hold + 0.25, null, NS);
    pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
    place(sim, p, h.x + h.dir * 24, h.y, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * 18, h.y + 1, 0); atRim(o, B);
    sim.run(0.05, null, NS);
    return { go: () => L.activate(p, 'a3', {}) };
  } },
  truePower: { style: 'psychic', pts: TRUE.pts, async setup(o) {
    const { sim, p, L, pl, h, A, B } = o;
    pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
    L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(PS_AWAKEN.hold + 0.25, null, NS);
    pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NS);
    place(sim, p, h.x + h.dir * 14, h.y, 0); place(sim, A, h.x + h.dir * 21, h.y + 2, 0); atRim(o, B);
    sim.run(0.05, null, NS);
    return { go: () => L.activate(p, 'a3', {}) };
  } },
  blitz: { style: 'psychic', pts: 2, async setup(o) {
    const { sim, p, L, pl, h, A, B } = o;
    L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(PS_AWAKEN.hold + 0.25, null, NS);
    pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NS);
    place(sim, p, h.x + h.dir * 30, h.y, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * 19, h.y, 0); atRim(o, B);
    sim.run(0.05, null, NS);
    p.facing = p.bodyFacing = Math.atan2(A.pos.y - p.pos.y, A.pos.x - p.pos.x);
    return { go: () => L.activate(p, 'a1', {}) };
  } },
};
async function dunkCase(key, { ai = null } = {}) {
  const S = STAGES[key];
  return protectedDunk(S.style, S.setup, { ai, pts: S.pts, secs: key === 'blitz' ? BLITZ.dur + BLITZ.flyMax + 3 : 4.5 });
}
// a base court for the invariants (practice, idle bodies): A (team 0, the ball), B (1), C (0), D (1)
async function court(seed, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { brain: 'idle', ball: true } });
  try {
    const A = sim.you; A.animeTeam = 0;
    const B = sim.add({ name: 'B', x: CX + 2, y: CY, brain: 'idle', ball: false }); B.animeTeam = 1;
    const C = sim.add({ name: 'C', x: CX - 6, y: CY + 6, brain: 'idle', ball: false }); C.animeTeam = 0;
    const D = sim.add({ name: 'D', x: CX + 6, y: CY + 6, brain: 'idle', ball: false }); D.animeTeam = 1;
    sim.run(0.2, null, NS);
    place(sim, A, CX, CY, 0); place(sim, B, CX + 1.6, CY, Math.PI); place(sim, C, CX - 8, CY + 8); place(sim, D, CX + 8, CY + 8);
    sim.run(0.1, null, NS);
    return await fn({ sim, pl: sim.play, L: sim.layer, E: sim.layer.engine, A, B, C, D });
  } finally { sim.dispose(); }
}
// a practice court for one Style: you (the ball) at d ft from your rim, one idle defender A at `a` (d, s)
async function styleCourt(style, { d = 14, a = { d: 10, s: 0 }, seed = 7 } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball: true, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play, c = rimOf(h);
    const A = sim.add({ name: 'A', x: h.x + h.dir * a.d, y: h.y + (a.s || 0), brain: 'idle', ball: false }); A.animeTeam = 1;
    sim.run(0.1, null, NS);
    place(sim, p, h.x + h.dir * d, h.y, Math.atan2(c.y - h.y, c.x - (h.x + h.dir * d)));
    place(sim, A, h.x + h.dir * a.d, h.y + (a.s || 0), 0);
    sim.run(0.05, null, NS);
    return await fn({ sim, p, L, E, h, pl, A });
  } finally { sim.dispose(); }
}
// a steal by A, the human way (play.input.press), `t` s after the press of `slot`; A is first set 2.5 ft in front of
// the holder, facing him -> what the steal did, and who holds the ball `after` s later
function stealAt(o, slot, t, { after = 0.6, side = 0 } = {}) {
  const { sim, p, L, pl, A } = o;
  const got = [];
  // (each result tagged '@dunk' when it resolved on a holder already rising in a dunk: a deflect there is a block)
  // (the state of the frame before: the deflect itself ends the dunk before it is reported)
  let rising = false; const fr = () => { rising = pl.actions.is(p, ACT.DUNK) && (p.grounded === false || (p.z || 0) > 0.3); };
  sim.hooks.frame.push(fr);
  const off0 = sim.layer.bus.on(EV.STEAL, (e) => { if (e.who === A) got.push(e.result + (rising ? '@dunk' : '')); });
  const off = () => { off0(); const i = sim.hooks.frame.indexOf(fr); if (i >= 0) sim.hooks.frame.splice(i, 1); };
  const r = L.activate(p, slot, {});
  sim.run(t, null, NS);
  const run = L.abilities.running(p).find((x) => !x.done), phase = run?.phase ?? null, held0 = !!p.ball, air = p.grounded === false || (p.z || 0) > 0.3;
  const acts = (p.play?.runs || []).filter((x) => !x.done).map((x) => `${x.id}:${x.phase ?? ''}`);
  const f = (p.facing ?? 0) + side;          // side: 0 in front, PI/2 beside him, PI behind
  place(sim, A, p.pos.x + Math.cos(f) * 2.5, p.pos.y + Math.sin(f) * 2.5, f + Math.PI);
  const pr = pl.input.press(A, ACT.STEAL, { ang: f + Math.PI });
  sim.run(after, null, NS); off();
  return { r: r.ok ? 'ok' : r.reason, phase, acts, held0, air, press: pr?.ok ?? pr?.reason, steal: got, holder: pl.holder()?.name ?? null };
}

async function bareMatch(seed, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { brain: 'idle' } });
  const pl = sim.play;
  sim.you.ball = null; sim.world.remove(sim.you); for (const b of [...sim.balls]) sim.balls.splice(sim.balls.indexOf(b), 1);
  sim.world.add(sim.you, null);
  const m = pl.match.start({ mode: '1v1', sim, seed: 9, brainFor: () => IDLE }); sim.match = m;
  try { sim.until(() => m.state === 'live', 10); return await fn({ sim, pl, m, L: sim.layer, p: m.teams[0][0], q: m.teams[1][0] }); }
  finally { m?.stop(); sim.match = null; sim.dispose(); }
}

let longReg = false;
export const tests = {
  // ---------------------------------------------------------------- the mandatory protected-dunk tests
  async mdunkHuman() { return dunkCase('mdunk'); },
  async mdunkAI() { return dunkCase('mdunk', { ai: { protRespect: 0, react: 0.05 } }); },
  async idunkHuman() { return dunkCase('idunk'); },
  async idunkAI() { return dunkCase('idunk', { ai: { protRespect: 0, react: 0.05 } }); },
  async truePowerHuman() { return dunkCase('truePower'); },
  async truePowerAI() { return dunkCase('truePower', { ai: { protRespect: 0, react: 0.05 } }); },
  async blitzHuman() { return dunkCase('blitz'); },
  async blitzAI() { return dunkCase('blitz', { ai: { protRespect: 0, react: 0.05 } }); },

  // ---------------------------------------------------------------- counterplay
  // Full Court Green: an ordinary jump block and a non-counter ability block are refused; Emperor's Reach lands
  async fullCourtGreenCounters() {
    const one = (source) => inMatch('goat', {}, async (o) => {
      const { sim, p, L, pl, h, B, m } = o;
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(2, null, NS);
      place(sim, p, h.x + h.dir * 60, h.y, h.dir > 0 ? Math.PI : 0); place(sim, B, h.x + h.dir * 57, h.y + 0.5, 0);
      sim.run(0.05, null, NS); m.needClear = [false, false];
      const w = watch(o);
      const off = source ? pl.block.addStance(B, { range: 4, outcome: 'capture', until: pl.now() + 4, source }) : null;
      const hr = source ? null : harass(o, [B], { from: 12, steal: false });
      const slot = ['a1', 'a2', 'a3'].find((k) => L.abilities.current(p, k) === 'goat.fullCourtGreen');
      const r = slot ? L.activate(p, slot, {}) : { ok: false, reason: 'no slot' };
      sim.run(5, null, NS);
      w.off(); hr?.off(); off?.();
      return { r: r.ok ? 'ok' : r.reason, blocks: w.blocks, tries: hr ? hr.jump : null, awards: w.awards, holder: pl.holder()?.name ?? null, lost: w.lost };
    });
    const jump = await one(null), wrong = await one('king.kingsBlock'), right = await one('emperor.reach');
    const ok = jump.r === 'ok' && jump.blocks === 0 && jump.lost === 0 && wrong.r === 'ok' && wrong.blocks === 0 && wrong.lost === 0 && right.r === 'ok' && right.blocks === 1 && right.awards.length === 0;
    return { ok, counters: GREEN.counters, jump, wrong, right };
  },
  // Titan Smash: hardened - the ordinary block is not refused but hardened (front, apex, half reach); ability blocks open
  async titanSmashHardened() {
    return court(71, async ({ sim, pl, A, B }) => {
      pl.block.harden(A, { dur: 2, source: 'silver.titanSmash', ...TITAN.harden });
      const ord = pl.contest.preview('block', { defender: B, target: A, ability: false });
      const abl = pl.contest.preview('block', { defender: B, target: A, ability: true, counter: 'giant.snatch' });
      const stl = pl.contest.preview('steal', { defender: B, target: A });
      const ok = TITAN.blockBy === 'harden' && ord.out === 'harden' && ord.harden.mul === TITAN.harden.mul && ord.harden.needSide === 'front' && ord.cls === 'hardened' && abl.out === 'open' && stl.out === 'open';
      return { ok, ord: { out: ord.out, harden: ord.harden, cls: ord.cls }, ability: abl.out, steal: stl.out };
    });
  },
  // Self Alley: the toss is a block candidate (exposed: an ordinary tip is open) - after the catch, ordinary blocks are
  // refused (the side rule is King's own)
  async selfAlleyTossExposed() {
    return inMatch('king', {}, async (o) => {
      const { sim, p, L, pl, h, B, m } = o;
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
      place(sim, p, h.x + h.dir * 16, h.y, h.dir > 0 ? Math.PI : 0); place(sim, B, h.x + h.dir * 30, h.y + 12, 0);
      sim.run(0.05, null, NS); m.needClear = [false, false];
      const seen = { toss: null, caught: null };
      const off = sim.layer.bus.on('king:selfAlley', (e) => {
        const fb = sim.balls.find((b) => !b.heldBy);
        if (e.stage === 'toss') seen.toss = { cand: pl.block.candidates ? null : null, tip: pl.contest.preview('tip', { defender: B, target: p, ball: fb, held: false, ability: false }).out };
        if (e.stage === 'dunk') seen.caught = pl.contest.preview('block', { defender: B, target: p, held: true, ability: false }).out;
      });
      const slot = ['a1', 'a2', 'a3'].find((k) => L.abilities.current(p, k) === 'king.selfAlley');
      const r = slot ? L.activate(p, slot, {}) : { ok: false, reason: 'no slot' };
      sim.run(4, null, NS); off();
      const ok = r.ok && seen.toss?.tip === 'open' && seen.caught === 'refused';
      return { ok, r: r.ok ? 'ok' : r.reason, seen };
    });
  },

  // ---------------------------------------------------------------- possession invariants (the request-14 audit)
  // E1: PROT.CINE stops the ordinary steal, the ability steal and the ordinary block
  async cineIsACategory() {
    return court(11, async ({ sim, pl, A, B }) => {
      pl.protect.open(A, PROT.CINE, { dur: 5, source: 'audit.cine' });
      const abil = pl.steal.resolveAbility(B, A);
      pl.actions.start(B, ACT.STEAL, { ang: Math.PI }, { force: true });
      let st = null; const off = sim.layer.bus.on(EV.STEAL, (e) => { st = st || e.result; });
      const offS = pl.block.addSource(() => (A.ball ? [{ ball: A.ball, by: A, kind: 'dunk', held: true }] : []));
      const offV = pl.block.addVolume(B, () => ({ x: A.ball?.x ?? A.pos.x, y: A.ball?.y ?? A.pos.y, z0: 0, z1: 14, r: 2 }), { until: pl.now() + 1, ability: false, sides: false, source: 'audit.ordinary' });
      let bl = null; const offB = sim.layer.bus.on(EV.BLOCK, (e) => { bl = bl || e.outcome; });
      sim.run(0.6, null, NS); off(); offS(); offV(); offB();
      const ok = !abil.ok && st !== 'steal' && bl == null && pl.holder() === A;
      return { ok, ability: abil.reason, steal: st, block: bl, holder: pl.holder()?.name ?? null };
    });
  },
  // E2: a reservation without 'ballLost' lets go of a ball knocked loose from outside - it is collectable at once
  async reservationLetsGo() {
    return court(21, async ({ sim, pl, A, B }) => {
      const t = pl.reserve.take({ by: A, who: [A], ball: true, kind: 'audit.cine', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [A], dur: 4 });
      const lo = pl.ball.loose(A, { by: B, why: 'block', vel: { vx: 4, vy: 0, vz: 1 }, contest: { out: 'open' } });
      const t0 = pl.now(); let got = null;
      const off = sim.layer.bus.on(EV.TRANSFER, (e) => { if (got == null) got = { t: pl.now() - t0, who: e.who?.name }; });
      sim.run(2, () => { const b = sim.balls.find((x) => !x.heldBy); if (!b || got) return; for (const p of [B, A]) { p.pos.x = b.x + (p === A ? -0.3 : 0.3); p.pos.y = b.y; p.vel.x = p.vel.y = 0; } }, NS);
      off();
      const ok = t.ok && lo.ok && !!got && got.t < 1;
      return { ok, R: t.R?.state, got };
    });
  },
  // every reservation is capped in time
  async reservationCapped() {
    return court(22, async ({ sim, pl, A }) => {
      const t = pl.reserve.take({ by: A, who: [A], ball: true, kind: 'audit.forever', prio: 3, allow: [], cancelOn: [], stunOk: [A], dur: Infinity });
      sim.run(16, null, NS);
      const ok = t.ok && t.R.state !== 'live';
      return { ok, state: t.R.state, why: t.R.why ?? null };
    });
  },
  // E4 + the keyed reserve: a self-pass miss drops only its own reserve, never a teammate's set meanwhile
  async keyedReserve() {
    return court(41, async ({ sim, pl, A, C }) => {
      const sp = pl.aerial.selfPass(A, { vel: { vx: 0, vy: 0, vz: 10 }, catch: { window: 0.6 } });
      pl.ball.reserve(C, 5);
      let missed = null; const off = sim.layer.bus.on('play:aerial.miss', (e) => { missed = missed || e.why; });
      sim.run(1.2, () => { A.pos.x += 0.4; }, NS); off();
      const r = pl.ball.state().reserved;
      const ok = !!sp.ok && r?.who === C && !!missed;
      return { ok, reserved: r?.who?.name ?? null, missed };
    });
  },
  // E3: a consumed ball (picked up / stolen) is marked, and a transfer of the stale object is refused
  async consumedBallMarked() {
    return court(31, async ({ sim, pl, A, B }) => {
      const rel = pl.ball.release(A, 'toss', { vel: { vx: 0, vy: 0, vz: 2 } });
      const fb = rel.ball || sim.balls.find((b) => !b.heldBy);
      if (!fb) return { ok: false, why: 'no free ball', rel: rel.ok || rel.reason };
      B.pos.x = fb.x; B.pos.y = fb.y;
      const t1 = pl.ball.transfer(fb, B, 'recover', { force: true });
      const t2 = pl.ball.transfer(fb, A, 'recover', { force: true });
      const ok = !!fb && t1.ok && !t2.ok && pl.holder() === B;
      return { ok, first: t1.ok, stale: t2.ok ? 'ok' : t2.reason, gone: !!fb?.gone, holder: pl.holder()?.name ?? null };
    });
  },
  // E5: a score transaction closes on the other team's basket - it cannot award after the restart
  async scoreClosesOnBasket() {
    return bareMatch(51, async ({ sim, pl, m, p, q }) => {
      const T = pl.score.open({ by: p, pts: 3, source: 'audit', kind: 'audit', dur: 9 });
      m.scored({ by: q, pts: 2 });
      sim.run(3, null, NS);
      const aw = T.award();
      const ok = T.state === 'cancelled' && !aw.ok && m.score[m.teamOf(p)] === 0;
      return { ok, state: T.state, award: aw.ok ? aw.pts : aw.reason, score: [...m.score] };
    });
  },
  // E8: a shot bound with onMiss 'award' that is BLOCKED does not award (the transaction closes 'blocked')
  async blockedShotNoAward() {
    return bareMatch(81, async ({ sim, pl, m, p, q, L }) => {
      const E = L.engine, h = E.attackHoop(p), c = rimOf(h);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
      place(sim, p, h.x + h.dir * 15, h.y, h.dir > 0 ? Math.PI : 0); place(sim, q, h.x + h.dir * 40, h.y + 10);
      sim.run(0.05, null, NS);
      const T = pl.score.open({ by: p, pts: 3, source: 'audit.sure', kind: 'audit', dur: 6 });
      const u = { x: (c.x - p.pos.x) / D2(c, p.pos), y: (c.y - p.pos.y) / D2(c, p.pos) };
      const R = { x: p.pos.x + u.x * 0.4, y: p.pos.y + u.y * 0.4, z: 8 };
      const rec = launch(pl, p, { R, T: { x: c.x, y: c.y, z: c.z }, tau: flightTime(D2(c, R)), hoop: h, kind: 'test' });
      const bound = T.bindShot(sim.balls.find((b) => !b.heldBy && b.shot) || rec.rec, { onMiss: 'award' });
      sim.run(0.08, null, NS);
      const lo = pl.ball.loose(null, { by: q, why: 'block', vel: { vx: -h.dir * 6, vy: 0, vz: 2 }, contest: { out: 'open' } });
      sim.run(3, null, NS);
      const ok = bound && lo.ok && T.state === 'cancelled' && m.score[m.teamOf(p)] === 0;
      return { ok, bound, loose: lo.ok || lo.reason, state: T.state, why: T.why ?? null, score: [...m.score] };
    });
  },
  // E7: a dunk under a reservation without 'ballLost', blocked from outside: the ball goes, the blocker's side collects
  async reservedDunkBlocked() {
    return court(72, async ({ sim, pl, A, B }) => {
      const t = pl.reserve.take({ by: A, who: [A], ball: true, kind: 'audit.res', prio: 3, allow: [ACT.DUNK], cancelOn: ['leave', 'dead'], stunOk: [A], dur: 4 });
      const lo = pl.ball.loose(A, { by: B, why: 'block', vel: { vx: 3, vy: 0, vz: 1 }, contest: { out: 'open' } });
      let got = null; const off = sim.layer.bus.on(EV.TRANSFER, (e) => { got = got || e.who?.name; });
      sim.run(2, () => { const b = sim.balls.find((x) => !x.heldBy); if (!b || got) return; B.pos.x = b.x; B.pos.y = b.y; B.vel.x = B.vel.y = 0; }, NS);
      off();
      const ok = t.ok && lo.ok && got === 'B';
      return { ok, got, R: t.R.state };
    });
  },
  // the loose gate: a Style knock at a holder under PROT.CINE is refused (no ball moves); a teammate's handoff is not
  async looseGate() {
    return court(91, async ({ sim, pl, A, B, D }) => {
      pl.protect.open(A, PROT.CINE, { dur: 3, source: 'audit.cine' });
      const knock = pl.ball.loose(A, { by: B, why: 'knock', vel: { vx: 3, vy: 0, vz: 1 } });
      const take = pl.ball.transfer(A, B, 'steal', { force: true });
      const dev = pl.ball.transfer(A, B, 'steal', { force: true, anyPhase: true, attack: 'skarp.thunderClap' });   // the developer tier
      sim.run(0.05, null, NS);
      const hand = pl.ball.transfer(B, D, 'handoff', { force: true, teammate: true });                                             // own team: never gated
      const ok = !knock.ok && !take.ok && dev.ok && hand.ok && pl.holder() === D;
      return { ok, knock: knock.reason ?? 'ok', take: take.reason ?? 'ok', dev: dev.ok || dev.reason, hand: hand.ok || hand.reason, holder: pl.holder()?.name ?? null };
    });
  },
  // a restart ends the ball-tied ability runs (requires the ball) and the open score transactions
  async restartEndsBallWork() {
    if (!longReg) {
      longReg = true;
      registerAbility({ id: 'q14.ballLong', name: 'BALL LONG', cooldown: 1, requires: { ball: 'own', live: false }, phases: [['a', 6]] });
      registerStyle({ id: 'q14S', name: 'Q14', hidden: true, slots: { a1: 'q14.ballLong' } });
    }
    const sim = await makeSim({ seed: 61, mode: 'practice', play: true, you: { style: 'q14S', brain: 'idle' } });
    const pl = sim.play;
    sim.you.ball = null; sim.world.remove(sim.you); for (const b of [...sim.balls]) sim.balls.splice(sim.balls.indexOf(b), 1);
    sim.world.add(sim.you, null);
    const m = pl.match.start({ mode: '1v1', sim, seed: 9, brainFor: () => IDLE }); sim.match = m;
    try {
      sim.until(() => m.state === 'live', 10);
      const p = sim.you, L = sim.layer, q = m.teams[1][0];
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
      const r = L.activate(p, 'a1', {});
      sim.run(0.1, null, NS);
      const before = L.abilities.running(p).map((x) => x.ab.id);
      m.scored({ by: q, pts: 2 });
      sim.until(() => m.state === 'live', 10); sim.run(0.1, null, NS);
      const after = L.abilities.running(p).filter((x) => !x.done).map((x) => x.ab.id);
      const ok = r.ok && before.includes('q14.ballLong') && !after.includes('q14.ballLong');
      return { ok, r: r.ok ? 'ok' : r.reason, before, after };
    } finally { m?.stop(); sim.match = null; sim.dispose(); }
  },
  // the safety net: a protected holder losing the ball on a path that skipped the decision (the engine, directly)
  // is counted and his committed move refunded
  async protectedLossRefund() {
    return court(93, async ({ sim, pl, L, E, A, B }) => {
      pl.protect.open(A, PROT.CINE, { dur: 3, source: 'audit.cine' });
      const s0 = pl.contest.stats().protectedLoss;
      let refund = 0; const off = sim.layer.bus.on(EV.INTEGRITY, (e) => { if (e.kind === 'protectedLoss') refund++; });
      const ev = E.steal(A, B);                                  // (the engine's own steal: no play.contest on this path)
      sim.run(0.05, null, NS); off();
      const s1 = pl.contest.stats().protectedLoss, held = pl.holder() === A;
      // closed (the play layer's hand filter vetoes engine hands) - or, if it got through, counted and refunded
      const ok = held ? !ev?.ok : s1 - s0 >= 1 && refund >= 1;
      return { ok, engine: ev?.ok ? 'took' : ev?.reason ?? ev?.why ?? 'vetoed', held, protectedLoss: s1 - s0, events: refund };
    });
  },
  // ---------------------------------------------------------------- campaign finds (q14-protect2)
  // Ordinary Shot: the ball floats up out of his hand during the lift - an ordinary steal can't reach it there (only an
  // ordinary jump block can, while it rises). Scripted: a steal pressed 0.35 s into the lift, from 2.5 ft in front.
  async ordinaryShotLiftNoSteal() {
    const runs = [];
    for (const t of [0.05, 0.2, 0.35, 0.45]) for (const side of [0, Math.PI / 2, Math.PI]) {
      const x = await styleCourt('psychic', { d: 20, a: { d: 30, s: 12 } }, async (o) => stealAt(o, 'a1', t, { after: 0.3, side }));
      runs.push({ t, side: +side.toFixed(2), r: x.r, held0: x.held0, acts: x.acts.join(','), steal: x.steal.join(','), holder: x.holder });
    }
    const ok = runs.every((x) => x.r === 'ok' && x.held0 && !x.steal.includes('steal') && !x.steal.includes('deflect') && x.holder !== 'A');
    return { ok, lift: PS_SHOT.lift, bad: runs.filter((x) => x.steal.includes('steal') || x.steal.includes('deflect') || x.holder === 'A'), results: [...new Set(runs.map((x) => x.steal))] };
  },
  // the same lift: an ordinary jump block still can (the documented counter); an ability block can't
  async ordinaryShotLiftJumpBlockOpen() {
    return styleCourt('psychic', { d: 20, a: { d: 30, s: 12 } }, async (o) => {
      const { sim, p, L, pl, A } = o;
      L.activate(p, 'a1', {}); sim.run(0.3, null, NS);
      const blk = pl.contest.preview('block', { defender: A, target: p, held: true, ability: false }).out;
      const abl = pl.contest.preview('block', { defender: A, target: p, held: true, ability: true, counter: 'giant.snatch' }).out;
      return { ok: blk === 'open' && abl === 'refused', ordinary: blk, ability: abl };
    });
  },
  // Perfect Slam: its steal frames cover the gather and the drive (and now the dunk's gather on the ground); a steal
  // press that resolves once he is rising in the dunk is a deflect = an ordinary block, which the slam does not promise
  // to stop (perfectSlamDunkBlockable) - the campaign's "steal 0.46 s in" is that. Steals scripted through the move.
  async perfectSlamNoStealGap() {
    const at = (t) => styleCourt('perfection', { d: 13, a: { d: 30, s: 12 } }, async (o) => {
      const { sim, p, L, pl, h } = o;
      L.activate(p, 'a1', {}); sim.run(PF_DRIB.dur + 0.12, null, NS);
      place(sim, p, h.x + h.dir * 13, h.y, h.dir > 0 ? Math.PI : 0); sim.run(0.02, null, NS);
      return stealAt(o, 'a2', t, { after: 0.5 });
    });
    const runs = [];
    for (const t of [0.1, 0.25, 0.4, 0.46, 0.55]) runs.push({ t, ...(await at(t)) });
    // a take is only ever a deflect on the dunk's rise (an ordinary block, which the slam does not promise to stop)
    const ok = runs.every((x) => x.r === 'ok' && x.steal.every((k) => k === 'refused' || k === 'whiff' || k === 'deflect@dunk' || k === 'refused@dunk'))
      && runs.some((x) => x.steal.includes('refused'));
    return { ok, gather: PF_SLAM.gather, runs: runs.map((x) => ({ t: x.t, air: x.air, acts: x.acts, steal: x.steal, holder: x.holder })) };
  },
  // Perfect Slam's dunk has no block promise (the "the ordinary block can't touch" line is THE PERFECT SHOT's): an
  // ordinary jump block at the slam is decided open - as documented
  async perfectSlamDunkBlockable() {
    return styleCourt('perfection', { d: 13, a: { d: 30, s: 12 } }, async (o) => {
      const { sim, p, L, pl, h, A } = o;
      L.activate(p, 'a1', {}); sim.run(PF_DRIB.dur + 0.12, null, NS);
      place(sim, p, h.x + h.dir * 13, h.y, h.dir > 0 ? Math.PI : 0); sim.run(0.02, null, NS);
      let dec = null;
      const fn = () => { if (!dec && p.ball && pl.actions.is(p, ACT.DUNK) && (p.z || 0) > 0.5) dec = pl.contest.preview('block', { defender: A, target: p, held: true, ability: false }).out; };
      sim.hooks.frame.push(fn);
      const r = L.activate(p, 'a2', {});
      sim.run(2, null, NS);
      sim.hooks.frame.splice(sim.hooks.frame.indexOf(fn), 1);
      return { ok: r.ok && dec === 'open', r: r.ok ? 'ok' : r.reason, ordinaryBlockAtSlam: dec };
    });
  },
  // protection follows the holder's own clock: a window under a half-speed time scale lasts twice as long in world time
  async localTimeWindows() {
    return court(95, async ({ sim, pl, A }) => {
      const w = pl.protect.open(A, PROT.STEAL, { dur: 0.5, source: 'audit.slow' });
      const was = pl.time?.scaleOf;
      if (!pl.time) return { ok: false, why: 'no play.time' };
      pl.time.scaleOf = (p, k) => (p === A ? 0.5 : was ? was.call(pl.time, p, k) : 1);
      try {
        sim.run(0.7, null, NS);
        const mid = pl.protect.has(A, PROT.STEAL);
        sim.run(0.5, null, NS);
        const end = pl.protect.has(A, PROT.STEAL);
        return { ok: mid && !end, mid, end, t1: w?.t1 ?? null };
      } finally { pl.time.scaleOf = was; }
    });
  },
};
