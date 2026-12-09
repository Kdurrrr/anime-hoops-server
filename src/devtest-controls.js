// The controls (controls-01 ...): what your keys choose. Gate part 'controls':
//   const { T } = await import('/src/devtest-def.js'); await T.regress('controls')
// Everything goes through the real frame loop and controller (T.run, window.__input), marked as the
// keyboard's input (chooseShot: main.js readInput) - and once unmarked, the way an AI's or a script's
// movement comes in, which must not choose anything.
import { moveLabel } from './render/player-fx.js';
import { jfakeTests } from './devtest-jfake.js';
import { readTells, intentOf } from './ai/features.js';
import { AIBrain } from './ai/brain.js';
import { PROFILES, profileClone } from './athlete/profiles.js';

const H0 = { x: 71.25, y: 91 };                    // (the test hoop, as in devtest.js)
const E = { x: 1, y: 0 }, W = { x: -1, y: 0 }, N = { x: 0, y: -1 }, S = { x: 0, y: 1 }, STILL = { x: 0, y: 0 };
const toRim = (p) => Math.atan2(H0.y - p.pos.y, H0.x - p.pos.x);

export function controlsParts(T) {
  const P = () => window.player;
  // K pressed with `dir` held from 0.3 s, a tap, from D ft east of the rim (west is toward it)
  T.choiceShot = (dir, { D = 15, mark = true, noError = true, seed = 3 } = {}) => {
    const p = P();
    T.clearOpp(); T.useProfile('baseline');
    T.reset(H0.x + D, H0.y, Math.PI, true); p.reseed?.(seed);
    p.sc.noError = noError; p.sc.last = null;
    // (the shot log is capped: what came after its last entry, not what's past its old length)
    const tally0 = { ...p.sc.tally }, L0 = p.sc.log || [], last0 = L0[L0.length - 1];
    let tech = null;
    T.run(3.4, (t) => {
      if (p.move?.shot && !tech) tech = p.move.plan.tech;
      const on = t >= 0.3, press = on && t < 0.3 + 1 / 60;
      return { dir: on ? dir : STILL, moves: press ? ['shot'] : [], shootHeld: on && t < 0.38, chooseShot: mark, faceAt: toRim(p) };
    });
    const Ln = p.sc.log || [], last = p.sc.last || {}, rec = Ln.slice(Ln.lastIndexOf(last0) + 1).pop();
    p.sc.noError = false; p.sc.tally = tally0;
    return { tech: last.tech ?? tech, why: last.why || '', made: !!rec?.outcome?.made, drift: !!last.pushSide };
  };
  // ---- holding the ball (controls-03): jab, rocker step, jab and go, pivots, up-fake, the pump fake's pickup.
  // From a catch: the ball held (N) and the footwork told it was never dribbled - a dribble before it would make
  // any go a double dribble (that case is checked too)
  const held = (fresh = true) => { const p = P(); T.clearOpp(); T.useProfile('baseline'); T.reset(H0.x + 16, H0.y, Math.PI, true); p.pickedUp = false; p.jabAt = null; if (p.fw) p.fw.calls = []; return { p, fresh }; };
  const keepFresh = (p, t, fresh) => { if (fresh && t > 0.3 && t < 0.36 && p.fw) p.fw.dribbled = false; };
  const calls = (p) => (p.fw?.calls || []).map((c) => c.kind);
  T.holdMoves = () => {
    const R = {};
    { // jab to the left (S: the body's left, facing west), the pivot stays down
      const { p } = held(); let jab = null, lean = 0, piv = 0, f0 = null;
      T.run(1.6, (t) => {
        keepFresh(p, t, true); const press = t >= 0.6 && t < 0.6 + 1 / 60;
        if (p.move?.name === 'jab') { jab ||= { free: p.move.free }; lean = Math.max(lean, Math.hypot(p.J.chest.x - p.J.hipC.x, p.J.chest.y - p.J.hipC.y)); const i = p.move.pivot > 0 ? 1 : 0; f0 ||= { x: p.feet[i].x, y: p.feet[i].y }; piv = Math.max(piv, Math.hypot(p.feet[i].x - f0.x, p.feet[i].y - f0.y)); }
        return { dir: press ? S : STILL, hold: true, moves: press ? ['fake'] : [], chooseShot: true };
      });
      R.jab = { did: !!jab, lean: +lean.toFixed(2), pivotMoved: +piv.toFixed(3), calls: calls(p), label: p.lastFake?.name };
    }
    { // J, J: a rocker step - back from the jab and up into a shot look
      const { p } = held(); let rock = false, top = 0;
      T.run(1.8, (t) => {
        keepFresh(p, t, true); const j1 = t >= 0.6 && t < 0.6 + 1 / 60, j2 = t >= 0.72 && t < 0.72 + 1 / 60;
        if (p.move?.name === 'jab' && p.move.rock) { rock = true; top = Math.max(top, (p.ball?.z ?? 0) - p.J.head.z); }
        return { dir: STILL, hold: true, moves: j1 || j2 ? ['fake'] : [], chooseShot: true };
      });
      R.rocker = { rock, ballOverHead: +top.toFixed(2), label: p.lastFake?.name, calls: calls(p) };
    }
    { // jab, then WASD toward it: go (legal: the first dribble is out before the pivot lifts)
      const { p } = held(); const x0 = { ...p.pos }; let went = null;
      T.run(2.2, (t) => {
        keepFresh(p, t, true); const press = t >= 0.6 && t < 0.6 + 1 / 60;
        if (went == null && p.dr.phase === 'flight' && t > 0.85) went = +t.toFixed(2);
        return { dir: t >= 0.9 || press ? S : STILL, hold: true, moves: press ? ['fake'] : [], chooseShot: true };
      });
      R.jabGo = { dribbled: went != null, ft: +(p.pos.y - x0.y).toFixed(1), calls: calls(p) };
    }
    { // the same after a dribble picked up: no go (a double dribble) - it stays a pivot
      const { p } = held(false); const x0 = { ...p.pos };
      T.run(2.2, (t) => { const press = t >= 0.6 && t < 0.6 + 1 / 60; return { dir: t >= 0.9 || press ? S : STILL, hold: true, moves: press ? ['fake'] : [], chooseShot: true }; });
      R.jabGoPickedUp = { stillHeld: p.dr.phase === 'gather', ft: +Math.hypot(p.pos.x - x0.x, p.pos.y - x0.y).toFixed(2) };
    }
    { // pivot: holding, push north (90 deg to the right of west-facing): turn on the pivot, don't walk
      const { p } = held(); const f0 = p.bodyFacing, x0 = { ...p.pos };
      T.run(1.4, (t) => { keepFresh(p, t, true); return { dir: t >= 0.4 ? N : STILL, hold: true, chooseShot: true }; });
      R.pivot = { turned: +Math.abs(Math.atan2(Math.sin(p.bodyFacing - f0), Math.cos(p.bodyFacing - f0))).toFixed(2), moved: +Math.hypot(p.pos.x - x0.x, p.pos.y - x0.y).toFixed(2), calls: calls(p) };
    }
    { // K, then J before the feet leave: an up-fake (a pump fake), the ball stays picked up, nothing goes up
      const { p } = held(); const L0 = p.sc.log || [], last0 = L0[L0.length - 1]; let pump = false;
      T.run(1.8, (t) => {
        const k = t >= 0.5 && t < 0.5 + 1 / 60, j = t >= 0.58 && t < 0.58 + 1 / 60;
        if (p.move?.name === 'pumpFake') pump = true;
        return { dir: STILL, moves: k ? ['shot'] : j ? ['fake'] : [], shootHeld: t >= 0.5 && t < 0.56, chooseShot: true };
      });
      const Ln = p.sc.log || [];
      R.upFake = { pump, label: p.lastFake?.name, stillHeld: p.dr.phase === 'gather' && !!p.ball, shots: Ln.length - 1 - Ln.lastIndexOf(last0) };
    }
    { // a pump fake out of the dribble: yours stays picked up; an AI's (unmarked input) is its own business
      const pf = (mark) => { const { p } = held(false); T.run(1.4, (t) => ({ dir: STILL, moves: t >= 0.5 && t < 0.5 + 1 / 60 ? ['spin'] : [], chooseShot: mark })); return { held: p.dr.phase === 'gather', picked: !!p.pickedUp }; };
      R.pumpPickup = { yours: pf(true), ai: pf(false) };
    }
    // the defense reads a jab by its own discipline (ai/features.js intentOf with its bite): how far its belief
    // swings to the jab's side, with and without the jab, for a gambler and a disciplined defender
    const read = (defProf) => {
      const run = (withJ) => {
        const m = T.startMatch(() => ({}), { profile: 'elite-handler' }), h = m.hoop, p = P();
        const at = { x: h.x + h.dir * 22, y: h.y + 1 };
        T.resetAthlete(p, at.x, at.y, Math.atan2(h.y - at.y, h.x - at.x), true); p.pickedUp = false; p.jabAt = null;
        const u = T.toHoop(p, h), Rt = { x: -u.y, y: u.x };
        { const prof = PROFILES.byId[defProf]; if (prof) T.opp.setProfile(profileClone(prof)); }
        T.resetAthlete(T.opp, at.x + u.x * 5, at.y + u.y * 5, Math.atan2(-u.y, -u.x), false);
        T.opp.ctrl = new AIBrain();
        const o = T.opp, bite = o.d.def?.bite ?? 1;
        let s = 0, n = 0;
        for (let i = 0; i < 108; i++) {
          const press = i === 54, side = { x: (u.x + Rt.x) * 0.707, y: (u.y + Rt.y) * 0.707 };
          window.__input = { dir: press ? side : STILL, hold: true, chooseShot: true, moves: withJ && press ? ['fake'] : [] };
          window.__step(1);
          if (i < 57) continue;
          const tl = o.ctrl.per ? readTells(o.ctrl.per, p) : null, it = intentOf(tl, bite);
          s += (it.x * Rt.x + it.y * Rt.y) * it.conf; n++;
        }
        window.__input = { dir: STILL };
        return s / Math.max(1, n);
      };
      const j = run(true), c = run(false);
      return { swing: +(j - c).toFixed(2) };
    };
    R.read = { gambler: read('def-gambler'), disciplined: read('def-weak-technical') };
    T.clearOpp(); T.useProfile('baseline');
    return R;
  };
  T.controlsTests = () => {
    const out = {};
    const pick = (dir, o) => T.choiceShot(dir, o);
    out.shots = {
      none: pick(STILL), away: pick(E), sideS: pick(S), sideN: pick(N), awaySide: pick({ x: 0.707, y: 0.707 }),
      toward: pick(W, { D: 19 }), unmarkedAway: pick(E, { mark: false }),
    };
    const s = out.shots;
    // the label over your head for the moves there are
    const L = (move, plan) => moveLabel({ time: 0, move: plan ? { shot: true, plan } : move });
    out.labels = {
      hesi: L({ name: 'hesitation' }), cross: L({ name: 'crossover' }), pump: L({ name: 'pumpFake' }),
      fade: L(null, { tech: 'fade' }), side: L(null, { tech: 'sideStep' }), euro: L(null, { family: 'layup', tech: 'euro' }), plain: L(null, { tech: 'set' }),
      shoulder: moveLabel({ time: 1, lastFake: { name: 'shoulder', t: 1 } }), rocker: L({ name: 'hesitation', dribble: true, fake: 'rocker' }),
      jab: moveLabel({ time: 1, lastFake: { name: 'jab', t: 1 } }), upFake: moveLabel({ time: 1, lastFake: { name: 'upFake', t: 1 } }),
    };
    // J while dribbling (controls-02: devtest-jfake.js) - hesitation from a jog and a walk, go out of it, the
    // shoulder fake's tells over the defender's thresholds, the step-back dribble, the rocker, the defender's read
    const jf = jfakeTests(T);
    out.jfake = { pass: !!jf.pass, failed: jf.failed || [] };
    const H = (out.hold = T.holdMoves());
    out.checks = {
      kAloneSquaresUp: s.none.tech === 'set',
      sAtKFades: s.away.tech === 'fade',
      sideAtKSideSteps: s.sideS.tech === 'sideStep' && s.sideN.tech === 'sideStep',
      diagonalFadeDrifts: s.awaySide.tech === 'fade' && s.awaySide.drift,
      towardIsUnchanged: s.toward.tech !== 'fade' && s.toward.tech !== 'sideStep',
      aiMovementChoosesNothing: s.unmarkedAway.tech !== 'fade',
      perfectReleasesGoIn: [s.none, s.away, s.sideS, s.sideN, s.awaySide].every((x) => x.made),
      labels: out.labels.hesi === 'hesi' && out.labels.cross === 'cross' && out.labels.pump === 'pump fake' && out.labels.fade === 'fade' && out.labels.side === 'side-step' && out.labels.euro === 'euro' && out.labels.plain === 'jumper' && out.labels.shoulder === 'shoulder fake' && out.labels.rocker === 'rocker' && out.labels.jab === 'jab' && out.labels.upFake === 'up-fake',
      jWhileDribbling: out.jfake.pass,
      jabKeepsThePivot: H.jab.did && H.jab.pivotMoved < 0.05 && H.jab.lean > 0.12 && H.jab.calls.length === 0 && H.jab.label === 'jab',
      rockerStepRisesToAShotLook: H.rocker.rock && H.rocker.ballOverHead > -0.3 && H.rocker.label === 'rockerStep' && H.rocker.calls.length === 0,
      jabAndGoIsLegal: H.jabGo.dribbled && H.jabGo.ft > 4 && H.jabGo.calls.length === 0,
      noGoAfterAPickup: H.jabGoPickedUp.stillHeld && H.jabGoPickedUp.ft < 0.5,
      pivotTurnsNotWalks: H.pivot.turned > 1 && H.pivot.moved < 0.4 && H.pivot.calls.length === 0,
      upFakeIsAPumpFake: H.upFake.pump && H.upFake.label === 'upFake' && H.upFake.stillHeld && H.upFake.shots === 0,
      pumpFakePicksItUp: H.pumpPickup.yours.picked && H.pumpPickup.yours.held && !H.pumpPickup.ai.picked,
      jabBitesByDiscipline: H.read.gambler.swing > 0.08 && H.read.gambler.swing > H.read.disciplined.swing + 0.04,
    };
    out.ok = Object.values(out.checks).every(Boolean);
    return out;
  };
  return { controls: () => { const r = T.controlsTests(); return { ok: !!r.ok, ...r.checks, picks: Object.fromEntries(Object.entries(r.shots).map(([k, v]) => [k, v.tech])), jFailed: r.jfake.failed }; } };
}
