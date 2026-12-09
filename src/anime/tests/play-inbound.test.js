// The inbound after a basket (play/inbound.js; the user's rule, 2026-12-05; docs/anime/play-match.md "The inbound"):
//   node tools/anime-test.mjs play-inbound
// What it must show: on a full court with team-mates the team that was SCORED ON gets the ball, one of its players
// (they take turns) has it under his own basket with both teams in their own halves; he can't move, dribble, shoot,
// jump or use an ability, only pass; nobody can steal it from him; the pass ends the inbound and he is free again; an
// inbounder who never passes has it passed for him; the AI passes it in by itself; 'scorer' is make-it-take-it; half
// courts and 1v1 keep the old restart.
import { makeSim } from './harness.js';
import { P } from '../parity/index.js';
import { EV, ACT, REASON, PROT } from '../play/contracts.js';
import { rules } from '../play/modes.js';
import { teleport } from '../play/match.js';
import { MID } from '../play/court.js';

const NO_STOP = { stopAtOver: false };
const hyp = Math.hypot;
// every scripted player walks along `push` (0 = stands still)
const push = { x: 0, y: 0 };
const pushBrain = () => ({ read: () => ({ dir: { x: push.x, y: push.y }, moves: [], arrows: [], sprint: true }) });

async function withMatch(mode, fn, { seed = 5, rules: R = {}, ai = false, styles } = {}) {
  push.x = push.y = 0;
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: ai ? 'ai' : 'idle' }, play: true, playAI: ai });
  try {
    const m = sim.play.match.start({ mode, sim, rules: R, brainFor: ai ? (a, info) => sim.playAI.brainFor(a, info) : pushBrain, styles });
    sim.match = m;
    if (ai) sim.playAI.attach(sim.you, { team: 0, slot: 0 });     // (the match adopts 'you' as home[0]: he plays too)
    try { return await fn(sim, m); } finally { m?.stop(); sim.match = null; push.x = push.y = 0; }
  } finally { sim.dispose(); }
}
function listen(sim, prefix = EV.MATCH) {
  const got = [];
  const bus = sim.layer.bus, emit0 = bus.emit.bind(bus);
  bus.emit = (type, payload) => { if (String(type).startsWith(prefix)) got.push({ type, ...payload }); return emit0(type, payload); };
  got.off = () => { bus.emit = emit0; };
  return got;
}
const toLive = (sim, m) => sim.until(() => m.state === 'live', 5);
// p scores, and the dead time passes: the restart has happened
function score(sim, m, p) {
  const r = sim.play.match.scored({ by: p, pts: 2, hoop: m.hoopOf(p), rec: { by: p, pts: 2 } });
  sim.run(P('match.scoreReset') + 0.1, null, NO_STOP);
  return r;
}
// the other team scores on `team`, the dead time passes: `team` is inbounding. -> the inbounder
function scoredOn(sim, m, team) {
  score(sim, m, m.teams[1 - team][0]);
  return sim.play.inbound.current()?.who || null;
}
const ownHalf = (m, q) => { const own = m.attack[1 - m.teamOf(q)]; return (q.pos.x - MID.x) * (own.x - MID.x) > 0; };

export const tests = {
  // home scores: AWAY has the ball, its last slot under away's own basket, everyone in his own half; then away
  // scores and home inbounds at the other end; the inbounders take turns (last slot first, then the one before)
  async scoredOnInbounds() {
    return withMatch('3v3', async (sim, m) => {
      toLive(sim, m);
      const got = listen(sim);
      const r = score(sim, m, m.teams[0][2]);
      const I = sim.play.inbound.current(), g = sim.holders()[0], p = I?.who;
      const own = m.attack[0], s = P('match.inbound.spot'), C = sim.play.court;         // away defends attack[0]
      const a = C.place(own, s[0], s[1]), b = C.place(own, s[0], -s[1]);
      const atSpot = p ? Math.min(hyp(p.pos.x - a.x, p.pos.y - a.y), hyp(p.pos.x - b.x, p.pos.y - b.y)) : 99;
      const fromRim = p ? hyp(p.pos.x - own.x, p.pos.y - own.y) : 99;
      const halves = m.players.every((q) => ownHalf(m, q));
      const nearestFoe = p ? Math.min(...m.teams[0].map((q) => hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y))) : 0;
      const first = { who: p?.name, team: I?.team, slot: m.teams[1].indexOf(p), poss: m.possTeam, score: [...m.score] };
      // away scores next: home inbounds under home's basket
      const r2 = score(sim, m, m.teams[1][1]);
      const I2 = sim.play.inbound.current(), g2 = sim.holders()[0], q = I2?.who;
      const second = { team: I2?.team, slot: m.teams[0].indexOf(q), poss: m.possTeam, fromRim: q ? +hyp(q.pos.x - m.attack[1].x, q.pos.y - m.attack[1].y).toFixed(1) : 99 };
      // home scores again: away's next inbounder
      score(sim, m, m.teams[0][0]);
      const I3 = sim.play.inbound.current(), third = { team: I3?.team, slot: m.teams[1].indexOf(I3?.who) };
      got.off();
      const evs = got.map((e) => e.type);
      const live = got.filter((e) => e.type === EV.MATCH + 'live' && e.why === 'restart');
      const ok = r.ok && g === p && first.team === 1 && first.slot === 2 && first.poss === 1 && first.score[0] === 2 && atSpot < 1 && fromRim < 12 && halves && nearestFoe > 40
        && r2.ok && g2 === q && second.team === 0 && second.slot === 2 && second.poss === 0 && second.fromRim < 12 && third.team === 1 && third.slot === 1
        && evs.includes(EV.MATCH + 'inbound') && live.length === 3 && live.every((e) => e.inbound === true) && sim.holders().length === 1 && P('match.inbound.who') === 'rotate';
      return { ok, first, atSpot: +atSpot.toFixed(2), fromRim: +fromRim.toFixed(1), halves, nearestFoe: +nearestFoe.toFixed(1), second, third, evs: [...new Set(evs)] };
    });
  },

  // rooted: he doesn't move while a team-mate with the same input does; every action but the pass is refused with
  // 'pass it in', and so is an ability; nothing costs him the ball
  async rootedPassOnly() {
    return withMatch('3v3', async (sim, m) => {
      toLive(sim, m);
      const p = scoredOn(sim, m, 0), mate = m.teams[0].find((q) => q !== p && q !== sim.you);
      const A = sim.play.actions, reasons = {};
      for (const a of [ACT.DRIBBLE, ACT.SHOOT, ACT.PUMP_FAKE, ACT.LAYUP, ACT.DUNK, ACT.JUMP]) reasons[a] = A.can(p, a, {}).reason;
      const pass = A.can(p, ACT.PASS, { to: mate });
      const shot = sim.play.input.press(p, ACT.SHOOT, {});
      const ab = sim.layer.activate(p, 'a1');
      const mode = A.moveMode(p).mode, mateMode = A.moveMode(mate).mode;
      const p0 = { ...p.pos }, q0 = { ...mate.pos };
      push.x = m.attack[0].x > p.pos.x ? 1 : -1;
      sim.run(1.2, null, NO_STOP);
      push.x = 0;
      const moved = hyp(p.pos.x - p0.x, p.pos.y - p0.y), mateMoved = hyp(mate.pos.x - q0.x, mate.pos.y - q0.y);
      const still = !!p.ball && sim.play.inbound.is(p) && !A.is(p, ACT.SHOOT);
      const ok = Object.values(reasons).every((x) => x === REASON.INBOUND) && pass.reason !== REASON.INBOUND && !shot.ok && !ab?.ok && ab?.reason === REASON.INBOUND
        && mode === 'locked' && mateMode !== 'locked' && moved < 0.5 && mateMoved > 6 && still;
      return { ok, reasons, pass: pass.ok, shot: shot.reason, ability: ab?.reason, mode, moved: +moved.toFixed(2), mateMoved: +mateMoved.toFixed(1), still };
    }, { styles: { home: ['flash', 'sniper', 'lock'], away: ['jackpot', 'flash', 'sniper'] } });
  },

  // a defender at his hip reaching again and again never gets it; the pass ends the inbound, the protection closes,
  // the receiver has the ball and the scorer can move again
  async noStealThenPass() {
    return withMatch('3v3', async (sim, m) => {
      toLive(sim, m);
      const p = scoredOn(sim, m, 0), mate = m.teams[0].find((q) => q !== p && q !== sim.you), foe = m.teams[1][0];
      const got = listen(sim);
      const up = m.attack[0].x > p.pos.x ? 1 : -1;
      teleport(foe, p.pos.x + up * 2.6, p.pos.y, up > 0 ? Math.PI : 0);
      teleport(mate, p.pos.x + up * 20, p.pos.y + 9, 0);
      const reach = [];
      let lost = false;
      for (let i = 0; i < 8; i++) {
        sim.play.input.setAim(foe, { x: p.pos.x, y: p.pos.y });
        const r = sim.play.input.press(foe, ACT.STEAL, { target: p });
        reach.push(r.ok ? 'ok' : r.reason);
        sim.run(0.3, null, NO_STOP);
        if (!p.ball) lost = true;
      }
      const prot = !!sim.play.protect.has(p, PROT.BALL), during = sim.play.inbound.is(p);
      // out of the reacher's way, then the pass
      teleport(foe, p.pos.x + up * 4, p.pos.y - 14, 0);
      sim.play.input.setAim(p, { x: mate.pos.x, y: mate.pos.y });
      const pr = sim.play.input.press(p, ACT.PASS, { to: mate });
      const caught = sim.until(() => !!mate.ball, 3);
      const after = { inbound: sim.play.inbound.current(), prot: !!sim.play.protect.has(p, PROT.BALL), mode: sim.play.actions.moveMode(p).mode };
      const p0 = { ...p.pos };
      push.x = up; sim.run(1, null, NO_STOP); push.x = 0;
      const moved = hyp(p.pos.x - p0.x, p.pos.y - p0.y);
      got.off();
      const end = got.find((e) => e.type === EV.MATCH + 'inboundEnd');
      const ok = !lost && prot && during && reach.includes('ok') && pr.ok && caught && after.inbound === null && !after.prot && after.mode !== 'locked'
        && end?.why === 'passed' && end.forced === false && moved > 4 && m.possTeam === 0;
      return { ok, reach, lost, prot, pass: pr.ok || pr.reason, caught, after: { ...after, inbound: !!after.inbound }, end: end && { why: end.why, held: +end.held.toFixed(2) }, moved: +moved.toFixed(1) };
    });
  },

  // the inbounder never passes: at match.inbound.max the ball is passed for him, a team-mate ends up with it, the restart never hangs
  async timeLimit() {
    return withMatch('2v2', async (sim, m) => {
      toLive(sim, m);
      const p = scoredOn(sim, m, 1), mate = m.teams[1].find((q) => q !== p);
      const got = listen(sim);
      const max = P('match.inbound.max'), left0 = sim.play.inbound.left();
      sim.run(max - 0.5, null, NO_STOP);
      const before = { has: !!p.ball, is: sim.play.inbound.is(p), left: +sim.play.inbound.left().toFixed(2) };
      const gotIt = sim.until(() => !!mate.ball, P('match.inbound.grace') + 4);
      got.off();
      const end = got.find((e) => e.type === EV.MATCH + 'inboundEnd');
      const ok = !!p && before.has && before.is && left0 > max - 0.3 && before.left < 0.6 && gotIt && !sim.play.inbound.current() && !!end && end.forced === true
        && (end.why === 'forced' || end.why === 'handed') && end.held >= max - 1e-6 && end.held <= max + P('match.inbound.grace') + 0.1 && sim.holders().length === 1 && m.state === 'live';
      return { ok, before, gotIt, end: end && { why: end.why, held: +end.held.toFixed(2), forced: end.forced }, holder: sim.holders()[0]?.name };
    });
  },

  // the AI plays it by itself (3v3, two seeds): every inbound is passed in time, none is handed over, most are caught
  // by the inbounder's team, one ball and one holder throughout
  async aiInbounds() {
    const rows = [];
    for (const seed of [3, 11]) {
      rows.push(await withMatch('3v3', async (sim, m) => {
        toLive(sim, m);
        const ends = [];
        let pending = null, kept = 0, judged = 0, twoHolders = 0;
        const bus = sim.layer.bus, emit0 = bus.emit.bind(bus);
        bus.emit = (type, payload) => { if (type === EV.MATCH + 'inboundEnd') { ends.push(payload); if (payload.why !== 'dead') pending = { team: payload.team, t: sim.world.time }; } return emit0(type, payload); };
        sim.run(170, () => {
          if (sim.holders().length > 1) twoHolders++;
          if (pending) {
            const h = sim.holders()[0];
            if (h && !sim.play.inbound.current()) { judged++; if (m.teamOf(h) === pending.team) kept++; pending = null; }
            else if (sim.world.time - pending.t > 6) pending = null;
          }
        }, NO_STOP);
        bus.emit = emit0;
        const whys = {}; for (const e of ends) whys[e.why] = (whys[e.why] || 0) + 1;
        return { seed, n: ends.length, whys, kept, judged, twoHolders, maxHeld: +Math.max(0, ...ends.map((e) => e.held)).toFixed(2), score: [...m.score], errors: sim.play.errors?.length ?? 0 };
      }, { seed, ai: true }));
    }
    const n = rows.reduce((a, r) => a + r.n, 0), passed = rows.reduce((a, r) => a + (r.whys.passed || 0), 0), handed = rows.reduce((a, r) => a + (r.whys.handed || 0), 0);
    const kept = rows.reduce((a, r) => a + r.kept, 0), judged = rows.reduce((a, r) => a + r.judged, 0);
    const ok = n >= 6 && handed === 0 && passed / n >= 0.85 && judged > 0 && kept / judged >= 0.7 && rows.every((r) => r.twoHolders === 0 && r.maxHeld <= P('match.inbound.max') + P('match.inbound.grace') + 0.1);
    return { ok, n, passed, handed, kept, judged, rows };
  },

  // where the rule applies: full court with team-mates. 1v1 and the half court keep the old restart
  async modesAndOff() {
    const R = (n, o) => rules(n, o).inbound;
    const table = { '5v5': R('5v5'), '3v3': R('3v3'), '2v2': R('2v2'), ranked3v3: R('ranked3v3'), '1v1': R('1v1'), ranked1v1: R('ranked1v1'), ranked2v2: R('ranked2v2'), off: R('3v3', { inbound: 'off' }), forcedHalf: R('ranked2v2', { inbound: 'scoredOn' }) };
    const one = await withMatch('1v1', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], t = m.teamOf(h);
      score(sim, m, h);
      const g = sim.holders()[0];
      return { next: m.teamOf(g) === 1 - t, inbound: !!sim.play.inbound.current(), mode: sim.play.actions.moveMode(g).mode };
    });
    const off = await withMatch('3v3', async (sim, m) => {
      toLive(sim, m);
      const p = m.teams[0][2];
      score(sim, m, p);
      const g = sim.holders()[0];
      return { next: m.teamOf(g) === 1, slot: m.teams[1].indexOf(g), inbound: !!sim.play.inbound.current() };
    }, { rules: { inbound: 'off' } });
    // 'scorer': make-it-take-it, the scorer passes it in under his own basket
    const mtt = await withMatch('3v3', async (sim, m) => {
      toLive(sim, m);
      const p = m.teams[0][2];
      score(sim, m, p);
      return { holder: sim.holders()[0] === p, who: sim.play.inbound.current()?.who === p, poss: m.possTeam, fromRim: +hyp(p.pos.x - m.attack[1].x, p.pos.y - m.attack[1].y).toFixed(1) };
    }, { rules: { inbound: 'scorer' } });
    const ok = table['5v5'] === 'scoredOn' && table['3v3'] === 'scoredOn' && table['2v2'] === 'scoredOn' && table.ranked3v3 === 'scoredOn' && table['1v1'] === 'off' && table.ranked1v1 === 'off'
      && table.ranked2v2 === 'off' && table.off === 'off' && table.forcedHalf === 'off' && P('match.inbound') === 'scoredOn'
      && one.next && !one.inbound && one.mode !== 'locked' && off.next && off.slot === 0 && !off.inbound
      && mtt.holder && mtt.who && mtt.poss === 0 && mtt.fromRim < 12;
    return { ok, table, one, off, makeItTakeIt: mtt };
  },
};
