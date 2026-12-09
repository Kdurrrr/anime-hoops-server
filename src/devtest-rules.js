// Court-06: the game's own rules and flow, from your side. Gate part 'courtRules':
//   const { T } = await import('/src/devtest-def.js'); await T.regress('courtRules')
//   - between possessions (a dead ball, the check-up) you carry the ball and WALK it up - no pivoting on the spot
//   - street rules call the blatant travel: standing with the ball, a jump and back down still holding it
//   - a dribble out of bounds is out - on you, their ball
//   - your game over: off the court by yourself a few seconds later
//   - your own loose ball is always yours to pick up, whatever game started or ended round it (court-07)
// and gate part 'courtPeople' (real play: the people at the court, a warm start):
//   - somebody coming to ask you never follows you: you walking off, they stay put and let it go
//   - you standing, they come into calling range and ask from there (not up in your face)
//   - people who came for a run ask each other too - and only each other while you're in a game
import { ScriptedController } from './control/scripted.js';
import { people, act, nextTask, leaveSeat } from './people.js';
import { FreeBall } from './hoop.js';

export function rulesParts(T) {
  const G = () => window.game, P = () => window.player;
  const street = { makeItTakeIt: true, check: true, oob: 'strict', fouls: 'record', footwork: 'blatant' };
  const whistles = (fn) => { const out = [], w = G().world, push = w.events.push.bind(w.events); w.events.push = (...es) => { for (const e of es) if (e.k === 'whistle') out.push({ kind: e.kind, on: e.on === P() ? 'you' : 'ai', result: e.result }); return push(...es); }; try { fn(); } finally { w.events.push = push; } return out; };
  T.courtRulesTests = () => {
    const out = {};
    // ---- the check-up: the ball is yours, 15 ft from the top - WASD walks it up there
    {
      const m = T.startMatch(() => ({}), { rules: street }), p = P(), cs = m.checkSpot;
      T.resetAthlete(p, cs.x - m.hoop.dir * 2, cs.y + 15, Math.PI / 2, true);
      m.poss.set('check', p, 'test');
      const y0 = p.pos.y; let orbit = 0;
      T.play(1.4, () => ({ dir: { x: 0, y: -1 }, chooseShot: true }), () => { if (p.ov?.orbit || p.ov?.facingAbs != null && p.input?.carry === undefined) orbit++; return false; });
      out.checkUp = { walked: +(y0 - p.pos.y).toFixed(1), hasBall: !!p.ball, carry: !!p.input?.carry, state: m.poss.state };
      window.toggleMatch?.();
    }
    // ---- standing with the ball (held), a jump and back down holding it: travelling, their ball
    {
      const m = T.startMatch(() => ({}), { rules: street }), p = P();
      T.resetAthlete(p, m.hoop.x + m.hoop.dir * 18, m.hoop.y + 4, Math.PI, true); m.poss.off = p; m.poss.state = 'live';
      T.play(0.6, () => ({ hold: true, chooseShot: true }));
      const W = whistles(() => T.play(1.6, (t) => ({ hold: true, moves: t < 0.017 ? ['jump'] : [], chooseShot: true })));
      out.jumpTravel = { whistles: W, ball: m.poss.off === p ? 'you' : 'ai' };
      // ...and the same jump by somebody dribbling (the ball gathered in the air, a jump stop): nothing
      const m2 = (window.toggleMatch?.(), T.startMatch(() => ({}), { rules: street })), p2 = P();
      T.resetAthlete(p2, m2.hoop.x + m2.hoop.dir * 18, m2.hoop.y + 4, Math.PI, true); m2.poss.off = p2; m2.poss.state = 'live';
      T.play(0.8, () => ({ chooseShot: true }));
      const W2 = whistles(() => T.play(1.6, (t) => ({ moves: t < 0.017 ? ['jump'] : [], chooseShot: true })));
      out.dribbleJump = { whistles: W2.map((w) => w.kind) };
      window.toggleMatch?.();
    }
    // ---- dribbling over the sideline: out, on you
    {
      const m = T.startMatch(() => ({}), { rules: street }), p = P();
      T.resetAthlete(p, m.hoop.x + m.hoop.dir * 20, m.hoop.y + 18, Math.PI / 2, true); m.poss.off = p; m.poss.state = 'live';
      const W = whistles(() => T.play(3, () => ({ dir: { x: 0, y: 1 }, walk: true, chooseShot: true }), () => m.poss.state !== 'live'));
      out.dribbleOut = { whistles: W, state: m.poss.state, next: m.poss.off === p ? 'you' : 'ai' };
      window.toggleMatch?.();
    }
    // ---- your own ball, left in another game's scene (a game between two others started or ended while it was loose -
    // court-07): still yours - walk up and pick it up
    {
      T.clearOpp(); const p = P(); T.resetAthlete(p, 100, 90, 0, false);
      const b = new FreeBall(106, 90, 1, 0, 0, 0); Object.assign(b, { keep: true, age: 5, by: p, lastTouch: p, scene: { kind: 'game2' } }); G().world.balls.push(b);
      let got = false; T.run(2.2, () => ({ dir: { x: 1, y: 0 }, walk: true }), (m, pp) => { if (pp.ball) got = true; });
      out.ownBall = { got };
      const i = G().world.balls.indexOf(b); if (i >= 0) G().world.balls.splice(i, 1);
      T.resetAthlete(p, 100, 90, 0, true);
    }
    // ---- your game over: a few seconds later you're off the court (the harness keeps it: let it go for this one)
    {
      const m = T.startMatch(() => ({}), { rules: street }), was = window.__testing;
      m.poss.set('over', m.human, 'test');
      let left = null;
      window.__testing = false;
      try { for (let i = 0; i < 60 * 8 && left == null; i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(1); if (!G().match || G().match !== m) left = +(i / 60).toFixed(1); } } finally { window.__testing = was; window.__input = { dir: { x: 0, y: 0 } }; }
      out.autoLeave = { leftAfter: left };
      if (G().match === m) window.toggleMatch?.();
    }
    T.clearOpp(); T.useProfile('baseline');
    out.checks = {
      checkUpWalks: out.checkUp.walked > 5 && out.checkUp.hasBall,
      jumpAndLandIsATravel: out.jumpTravel.whistles.some((w) => w.kind === 'travelling' && w.on === 'you') && out.jumpTravel.ball === 'ai',
      dribbleJumpIsAJumpStop: !out.dribbleJump.whistles.includes('travelling'),
      dribbleOutIsOut: out.dribbleOut.whistles.some((w) => w.kind === 'out of bounds' && w.on === 'you') && out.dribbleOut.next === 'ai',
      ownBallAlwaysYours: out.ownBall.got,
      gameOverLeaves: out.autoLeave.leftAfter != null && out.autoLeave.leftAfter > 4 && out.autoLeave.leftAfter < 7.5,
    };
    out.ok = Object.values(out.checks).every(Boolean);
    return out;
  };
  // ---- the people (court-06)
  T.courtPeopleTests = () => {
    const E = G().embody, p = P(), sky = window.sky, hourWas = sky.hour, seedWas = E.seed, was = window.__testFreeze, out = {};
    window.__testFreeze = false;
    const step = (n, dir = { x: 0, y: 0 }) => { for (let i = 0; i < n; i++) { window.__input = { dir, walk: true }; window.__step(1); } };
    // one of them, sent to ask you from `d` ft off
    const asker = (d) => {
      const npc = [...E.npcs.values()].find((n) => n.role === 'player' && !n.promoted && people.includes(n) && n.person?.profile && n.visit);
      if (!npc) return null;
      leaveSeat(npc); npc.spot = null;                  // (off their seat first: a seat holds whoever's on it)
      npc.rig.pos.x = p.pos.x + d; npc.rig.pos.y = p.pos.y; npc.rig.vel.x = npc.rig.vel.y = 0;
      npc.visit.intent = 'challenge'; npc.apChosen = true; npc.apTarget = null;
      npc.tasks = [act('approach', 40)]; npc.state = 'walk'; nextTask(npc);
      return npc;
    };
    try {
      E.clear(); E.seed = 7400; E.enc = E.newModel(); sky.hour = 17.2;
      E.warmStart({ player: p, match: null, vgame: null });
      T.resetAthlete(p, 112, 90, Math.PI, false);
      // you walk off: they don't come after you
      {
        T.resetAthlete(p, 96, 90, 0, false);
        const npc = asker(-22); E.lastInvite = -99; E.invite = null;
        const x0 = npc ? { x: npc.rig.pos.x, y: npc.rig.pos.y } : null; let gaveUp = null, closest = 99, moved = null;
        for (let i = 0; i < 60 * 11 && npc; i++) {
          step(1, { x: 1, y: 0 });                        // (a walk: ~45 ft off across the court, never to the world's edge)
          closest = Math.min(closest, Math.hypot(npc.rig.pos.x - p.pos.x, npc.rig.pos.y - p.pos.y));
          if (gaveUp == null && npc.task?.kind !== 'approach') { gaveUp = +(i / 60).toFixed(1); moved = Math.hypot(npc.rig.pos.x - x0.x, npc.rig.pos.y - x0.y); }
        }
        out.walkOff = npc ? { moved: +(moved ?? Math.hypot(npc.rig.pos.x - x0.x, npc.rig.pos.y - x0.y)).toFixed(1), gaveUp, closest: +closest.toFixed(1), invited: !!E.invite } : null;
      }
      // you stand: they come into calling range and ask from there
      {
        E.invite = null; E.lastInvite = -99; T.resetAthlete(p, 112, 90, Math.PI, false);
        const npc = asker(-30); let askedAt = null;
        for (let i = 0; i < 60 * 14 && npc && !askedAt; i++) { step(1); if (E.invite?.npc === npc) askedAt = +Math.hypot(npc.rig.pos.x - p.pos.x, npc.rig.pos.y - p.pos.y).toFixed(1); }
        out.callOver = { askedFrom: askedAt };
        E.invite = null;
      }
      // who somebody who came for a run asks: you or others - and while you're in a game, only others
      {
        const cand = [...E.npcs.values()].filter((n) => n.role === 'player' && !n.promoted && people.includes(n) && n.person?.profile && n.visit);
        const npc = cand[0]; let you = 0, others = 0, othersInGame = 0, inGame = 0;
        if (npc) {
          npc.visit.intent = 'askToRun'; npc.visit.rematch = false; npc.visit.agreed = false;
          for (const o of cand.slice(1)) { o.state = 'act'; o.task = { kind: 'hangOut' }; o.visit.intent = 'shootAround'; o.apTarget = null; o.askedBy = null; o.pairedWith = null; }
          for (let i = 0; i < 200; i++) { E.chooseAsk(npc, false); if (npc.apTarget) { others++; npc.apTarget.askedBy = null; } else you++; }
          for (let i = 0; i < 100; i++) { E.chooseAsk(npc, true); if (npc.apTarget) { othersInGame++; npc.apTarget.askedBy = null; } inGame++; }
          npc.apTarget = null;
        }
        out.asks = { candidates: Math.max(0, cand.length - 1), you, others, othersInGame, inGame };
      }
    } finally { E.clear(); E.seed = seedWas; E.enc = E.newModel(); sky.hour = hourWas; window.__testFreeze = was; window.__input = null; }
    const W = out.walkOff, A = out.asks;
    out.checks = {
      notFollowed: !!W && W.moved < 8 && W.gaveUp != null && W.gaveUp < 10.5 && !W.invited,
      askedFromCallingRange: out.callOver.askedFrom != null && out.callOver.askedFrom > 8,
      othersGetAsked: A.candidates > 0 && A.others > 60 && A.you > 40,
      onlyOthersWhileYouPlay: A.candidates > 0 && A.othersInGame === A.inGame,
    };
    out.ok = Object.values(out.checks).every(Boolean);
    return out;
  };
  void ScriptedController;
  return { courtRules: () => { const r = T.courtRulesTests(); return { ok: !!r.ok, ...r.checks }; }, courtPeople: () => { const r = T.courtPeopleTests(); return { ok: !!r.ok, ...r.checks }; } };
}
