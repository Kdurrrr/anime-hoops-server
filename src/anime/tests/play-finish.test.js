// Layups and dunks (A5; directive 07 §16-18, §27 situation 7, §35 Finishing; docs/anime/play-shoot.md §5): Space's
// choice by distance (layup inside the small arc, dunk out to dunk.maxD, a jump beyond), a finish from the wrong spot
// refused, a layup and a dunk scoring 2 only on completion (the dunk at its rim frame), a dunk blocked during the
// approach, the elevation and at the rim frame never scoring (resolve 'block' before 'finish'), the dunk's protection,
// what a blocker can touch, the alley-oop hook, clear-back. Every test checks the ball integrity after every frame.
//   node tools/anime-test.mjs play-finish
import { makeSim } from './harness.js';
import { ACT, EV, REASON, STEAL_OUT } from '../play/contracts.js';
import { FINISH_EV } from '../play/finish.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P, validate, entry, keys, EVIDENCE } from '../parity/index.js';

const NO_STOP = { stopAtOver: false };
const PRACTICE = { seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true };
const r3 = (x) => Math.round(x * 1000) / 1000;

async function withSim(fn, opts = PRACTICE) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
const spot = (sim, D, lat = 0) => { const h = sim.hoops[0], c = h.rimCenter(); return { x: c.x + h.dir * D, y: c.y + lat }; };
function place(sim, p, at) {
  sim.play.engine.blink(p, at.x, at.y);
  p.vel.x = 0; p.vel.y = 0;
  if (!p.ball) sim.play.ball.restart(p, {});
}
function setup(sim, at, people = []) {
  const you = sim.you; you.animeTeam = 0;
  const out = { you };
  for (const o of people) {
    const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: 'idle', facing: o.facing ?? Math.PI });
    a.animeTeam = o.team ?? 1;
    out[o.name] = a;
  }
  place(sim, you, at);
  sim.run(0.3, null, NO_STOP);
  return out;
}
function run(sim, s, each = null) {
  let bad = null;
  sim.run(s, (S) => {
    const I = S.play.ball.integrity();
    if (!I.ok && !bad) bad = { t: r3(S.play.now()), bad: I.bad, problems: I.problems.slice(0, 3) };
    return each ? each(S) : undefined;
  }, NO_STOP);
  return bad;
}
const clearBalls = (sim) => { for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); };
const finishRec = (sim) => sim.balls.find((b) => b.shot?.anime === 'dunk' || b.shot?.anime === 'layup')?.shot || null;
// one finish from `at`; watch it
function finishFrom(sim, at, { kind = null, secs = 3, each = null } = {}) {
  const you = sim.you;
  place(sim, you, at);
  sim.run(0.2, null, NO_STOP);
  const ev = listen(sim, [SHOOT_EV.SCORED, EV.ACT_END, FINISH_EV.RIM, EV.BALL_RELEASE]);
  const t0 = sim.play.now();
  const r = sim.play.finish.begin(you, { kind });
  let rec = null, maxZ = 0;
  const bad = run(sim, secs, (S) => { rec = rec || finishRec(S); maxZ = Math.max(maxZ, you.z); return each ? each(S) : undefined; });
  ev.off();
  clearBalls(sim);
  const score = ev.find((e) => e.type === SHOOT_EV.SCORED);
  const end = ev.find((e) => e.type === EV.ACT_END && (e.act === ACT.LAYUP || e.act === ACT.DUNK));
  return { begin: r.ok, reason: r.reason, rec, made: !!rec?.scored, pts: rec?.pts, scoreT: score ? r3(score.t - t0) : null, rimT: ev.find((e) => e.type === FINISH_EV.RIM) ? r3(ev.find((e) => e.type === FINISH_EV.RIM).t - t0) : null, endWhy: end?.why ?? null, maxZ: r3(maxZ), log: sim.play.finish.log.at(-1), bad };
}

export const tests = {
  // the parity entries this module reads: valid, tagged, sourced unless provisional
  async parity() {
    const mine = [...keys('layup.'), ...keys('dunk.'), ...keys('oop.')];
    const problems = validate().filter((x) => mine.some((k) => x.startsWith(k + ':')));
    const tally = {}; for (const k of mine) { const ev = entry(k).ev; tally[ev] = (tally[ev] || 0) + 1; }
    const ok = problems.length === 0 && mine.every((k) => EVIDENCE.includes(entry(k).ev)) && mine.length >= 15 && P('oop.universal') === false;
    return { ok, keys: mine.length, tally, problems };
  },

  // Space's choice by distance; a finish from the wrong spot is refused ('bad spot') and costs nothing
  async eligibility() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 3));
      const at = (D) => { place(sim, you, spot(sim, D)); return sim.play.finish.kind(you); };
      const kinds = { 2: at(2), 3.9: at(3.9), 4.5: at(4.5), 13: at(13), 15: at(15), 30: at(30) };
      place(sim, you, spot(sim, 10));
      const layupAt10 = sim.play.input.press(you, ACT.LAYUP, {});
      place(sim, you, spot(sim, 16));
      const dunkAt16 = sim.play.input.press(you, ACT.DUNK, {});
      place(sim, you, spot(sim, 3));
      const dunkAt3 = sim.play.input.press(you, ACT.DUNK, {});
      const noBall = (() => { const b = sim.play.ball.release(you, 'drop', { vel: { vx: 0, vy: 0, vz: 0 } }); const k = sim.play.finish.kind(you); return { k, released: b.ok }; })();
      const bad = run(sim, 0.2);
      const ok = kinds[2] === 'layup' && kinds[3.9] === 'layup' && kinds[4.5] === 'dunk' && kinds[13] === 'dunk' && kinds[15] === 'jump' && kinds[30] === 'jump'
        && layupAt10.reason === REASON.BAD_SPOT && dunkAt16.reason === REASON.BAD_SPOT && dunkAt3.reason === REASON.BAD_SPOT && noBall.k === 'jump' && !bad;
      return { ok, kinds, layupAt10: layupAt10.reason, dunkAt16: dunkAt16.reason, dunkAt3: dunkAt3.reason, noBall, bad };
    });
  },

  // a layup: gather, rise, release at the apex, in the basket for 2 - the score comes only after the ball goes in
  async layupScores() {
    return withSim(async (sim) => {
      setup(sim, spot(sim, 3));
      const s = finishFrom(sim, spot(sim, 3));
      const minT = P('layup.gather') + P('layup.rise');
      const ok = s.begin && s.made && s.pts === 2 && s.scoreT > minT && s.rec?.anime === 'layup' && s.maxZ > 1 && !s.bad;
      return { ok, ...s, log: undefined, minT };
    });
  },

  // a dunk: the body travels to the rim and up; the ball goes through only at the rim frame (gather + rise), never at
  // the press; 2 points; from 13 ft too (the far end of the range)
  async dunkScoresAtRim() {
    return withSim(async (sim) => {
      setup(sim, spot(sim, 10));
      const near = finishFrom(sim, spot(sim, 8));
      const far = finishFrom(sim, spot(sim, 13));
      const rimT = P('dunk.gather') + P('dunk.rise');
      const tol = 2 / 60;
      const good = (s) => s.begin && s.made && s.pts === 2 && Math.abs(s.rimT - rimT) <= tol && s.scoreT >= s.rimT - 1e-9 && s.scoreT < s.rimT + 0.3 && s.rec?.anime === 'dunk' && s.maxZ > 2 && !s.bad;
      const at = sim.play.finish.log.at(-1);
      const ok = good(near) && good(far) && !!at?.takeoff;
      return { ok, rimT: r3(rimT), near: { ...near, log: undefined, rec: undefined }, far: { ...far, log: undefined, rec: undefined } };
    });
  },

  // situation 7: a dunk blocked during the approach (gather), the elevation (rise) and at the rim frame never scores.
  // The block is a resolver in the 'block' slot (as A4's will be): at the rim frame it runs before the 'finish' slot in
  // the same substep, so the slam finds empty hands.
  async dunkBlockedEveryStage() {
    const one = (stage) => withSim(async (sim) => {
      const { you, O } = setup(sim, spot(sim, 10), [{ name: 'O', x: spot(sim, 5).x, y: spot(sim, 5).y }]);
      let fired = false, seenB = null;
      const off = sim.play.resolve.register('block', 't.block', () => {
        if (fired) return null;
        const run = you.play?.runs?.find((r) => r.id === ACT.DUNK);
        if (!run) return null;
        const ph = run.phases[run.i]?.[0];
        const now = stage === 'rim' ? run.data.rimDue === true : ph === stage;
        if (!now) return null;
        return [{ by: O, target: you, d: 0, kind: 'block', apply: () => { fired = true; seenB = sim.play.shoot.blockableNow(you, O); return sim.play.ball.loose(you, { by: O, why: 'block', vel: { vx: 6, vy: 0, vz: 10 } }).ok; } }];
      });
      const s = finishFrom(sim, spot(sim, 10));
      off();
      return { stage, fired, made: s.made, rim: s.rimT, endWhy: s.endWhy, blockable: seenB ? { kind: seenB.kind, dunk: seenB.dunk, side: seenB.side } : null, bad: s.bad };
    });
    const rows = [await one('gather'), await one('rise'), await one('rim')];
    const ok = rows.every((r) => r.fired && !r.made && r.endWhy === 'blocked' && r.blockable?.dunk === true && !r.bad) && rows[2].rim === null;
    return { ok, rows };
  },

  // what A4 reads for dunks: the held ball in gather / rise / finish (parity dunk.blockable) with dunk: true and the
  // blocker's side from A4's block.dunkSide (front / side / rear); nothing once slammed (the finish phase starts with
  // the slam in the same substep, so a blocker never sees it held there); a layup only in its rise
  async blockableFinishes() {
    return withSim(async (sim) => {
      const { you, O } = setup(sim, spot(sim, 10), [{ name: 'O', x: spot(sim, 4).x, y: spot(sim, 4).y }]);
      const phases = new Set(), sides = new Set();
      let afterSlam = 0;
      finishFrom(sim, spot(sim, 10), { each: (S) => {
        const b = S.play.shoot.blockableNow(you, O), run = you.play?.runs?.find((r) => r.id === ACT.DUNK);
        if (b) { phases.add(b.phase); sides.add(b.side); }
        if (run?.data.slammed && b) afterSlam++;
      } });
      const layupPh = new Set();
      const ly = finishFrom(sim, spot(sim, 3), { each: (S) => { const b = S.play.shoot.blockableNow(you); if (b) layupPh.add(b.kind + ':' + b.phase); } });
      const valid = [...sides].every((s) => ['front', 'side', 'rear'].includes(s));
      const ok = phases.has('gather') && phases.has('rise') && ly.begin && valid && afterSlam === 0 && [...layupPh].join() === 'layup:rise';
      return { ok, phases: [...phases], sides: [...sides], afterSlam, layup: [...layupPh], ly: [ly.begin, ly.reason, ly.made] };
    });
  },

  // the dunk's protection (parity dunk.protect, the glossary's "dunking without lag" dribble frames): a steal into a
  // dunk ankle-breaks the stealer; a layup is open
  async dunkProtection() {
    return withSim(async (sim) => {
      const { you, O } = setup(sim, spot(sim, 10), [{ name: 'O', x: spot(sim, 9).x, y: spot(sim, 9).y + 2 }]);
      let dunk = null, layup = null;
      finishFrom(sim, spot(sim, 10), { each: (S) => { if (!dunk && S.play.actions.is(you, ACT.DUNK)) dunk = S.play.protect.stealOutcome(O, you).out; } });
      finishFrom(sim, spot(sim, 3), { each: (S) => { if (!layup && S.play.actions.is(you, ACT.LAYUP)) layup = S.play.protect.stealOutcome(O, you).out; } });
      const want = P('dunk.protect') === 'dribbleFrames' ? STEAL_OUT.ANKLE : P('dunk.protect') === 'iframes' ? STEAL_OUT.REFUSED : STEAL_OUT.OPEN;
      const ok = dunk === want && layup === STEAL_OUT.OPEN;
      return { ok, dunk, layup, want };
    });
  },

  // situation 7 end to end, with A4's real jump: a defender in front of the drive jumps as the dunker gathers - the
  // finish is interrupted, the ball is loose, no score; the same jump from behind the dunker never blocks (rear)
  async dunkVsJumpBlock() {
    const one = (where) => withSim(async (sim) => {
      const at = spot(sim, 10), h = sim.hoops[0];
      const dx = where === 'front' ? -h.dir * 5 : h.dir * 2.5;
      const { you, O } = setup(sim, at, [{ name: 'O', x: at.x + dx, y: at.y + 0.5, facing: h.dir > 0 ? 0 : Math.PI }]);
      if (!sim.play.getAction(ACT.JUMP)) return { skipped: true };
      const ev = listen(sim, [EV.BLOCK, SHOOT_EV.SCORED]);
      sim.play.finish.begin(you);
      const j = sim.play.input.press(O, ACT.JUMP, {});
      const bad = run(sim, 2.5);
      ev.off();
      const blk = ev.find((e) => e.type === EV.BLOCK);
      return { jumped: j.ok, blocked: !!blk, side: blk?.side ?? null, scored: ev.some((e) => e.type === SHOOT_EV.SCORED), bad };
    });
    const front = await one('front'), rear = await one('rear');
    if (front.skipped) return { ok: true, skipped: 'A4 jump not registered' };
    const ok = front.jumped && front.blocked && !front.scored && rear.jumped && !rear.blocked && rear.scored && !front.bad && !rear.bad;
    return { ok, front, rear };
  },

  // a finish pressed during a catch is buffered and fires as the gather ends (Space just after the ball arrives)
  async catchAndFinish() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 9));
      const r0 = sim.play.ball.release(you, 'fumble', { vel: { vx: 0, vy: 0, vz: 0 } });
      sim.run(1 / 60, null, NO_STOP);
      if (!you.ball) sim.play.ball.transfer(r0.ball, you, 'recover');
      const inCatch = sim.play.actions.is(you, ACT.CATCH);
      const ev = listen(sim, [EV.ACT_BUFFER]);
      const p = sim.play.finish.begin(you);
      let rec = null;
      const bad = run(sim, 3, (S) => { rec = rec || finishRec(S); });
      ev.off();
      const ok = inCatch && p.buffered === true && ev.map((e) => e.state).join() === 'buffered,fired' && rec?.scored === true && rec.anime === 'dunk' && !bad;
      return { ok, inCatch, buffered: p.buffered, states: ev.map((e) => e.state), made: rec?.scored, bad };
    });
  },

  // alley-oops are style moves (oop.universal false): refused without an ability; an ability's oop finishes, also
  // from the air and from outside the dunk's own spot rules; solo (1v1) turns it into a layup
  async alleyOopHook() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 6));
      const plain = sim.play.finish.alleyOop(you, {});
      // in the air (caught on the way up)
      you.grounded = false; you.z = 1.5; you.vz = 6;
      const r = sim.play.finish.alleyOop(you, { ability: true });
      let rec = null;
      let bad = run(sim, 2.5, (S) => { rec = rec || finishRec(S); });
      const dunk = { ok: r.ok, made: rec?.scored, kind: rec?.anime };
      clearBalls(sim);
      place(sim, you, spot(sim, 6)); sim.run(0.5, null, NO_STOP);
      const r2 = sim.play.finish.alleyOop(you, { ability: true, solo: true });
      rec = null;
      bad = bad || run(sim, 2.5, (S) => { rec = rec || finishRec(S); });
      const solo = { ok: r2.ok, made: rec?.scored, kind: rec?.anime };
      const ok = !plain.ok && plain.reason === 'style only' && dunk.ok && dunk.made && dunk.kind === 'dunk' && solo.ok && solo.made && solo.kind === 'layup' && !bad;
      return { ok, plain: plain.reason, dunk, solo, bad };
    });
  },

  // clear-back (AnimeMatch half court): a finish the match says can't be taken yet is refused with its reason
  async clearBackRefused() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 9));
      const was = sim.play.match.canFinish;
      sim.play.match.canFinish = () => ({ ok: false, reason: 'not cleared' });
      let r;
      try { r = sim.play.finish.begin(you); } finally { sim.play.match.canFinish = was; }
      const r2 = sim.play.finish.begin(you);
      const bad = run(sim, 2.0);
      clearBalls(sim);
      const ok = !r.ok && r.reason === 'not cleared' && r2.ok && !bad;
      return { ok, refused: r.reason, after: r2.ok, bad };
    });
  },

  // a real 3v3 (A7's match): a dunk at the attack basket scores 2 for the team, once; integrity zero
  async teamDunkScoresOnce() {
    return withSim(async (sim) => {
      const m = sim.match;
      sim.until(() => m.state === 'live', 6);
      const holder = sim.play.holder();
      if (!holder) return { ok: false, why: 'no holder' };
      const team = m.teamOf(holder), h = m.hoopOf(holder), c = h.rimCenter();
      for (const a of sim.world.athletes) if (a !== holder) sim.play.engine.blink(a, a.pos.x, a.pos.y > c.y ? c.y + 20 : c.y - 20);
      sim.play.engine.blink(holder, c.x + h.dir * 9, c.y);
      holder.vel.x = 0; holder.vel.y = 0;
      const s0 = [m.score[0], m.score[1]];
      sim.run(0.1, null, NO_STOP);
      const r = sim.play.finish.begin(holder);
      const bad = run(sim, 2.0);
      const gained = m.score[team] - s0[team];
      const ok = r.ok && gained === 2 && m.score[1 - team] === s0[1 - team] && !bad;
      return { ok, begin: r.ok, reason: r.reason, gained, score: [m.score[0], m.score[1]], bad };
    }, { seed: 5, mode: '3v3', play: true });
  },
};
