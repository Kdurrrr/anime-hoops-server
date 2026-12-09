// The shot meter (meter-01): gate part 'meter'
//   const { T } = await import('/src/devtest-def.js'); await T.regress('meter')
// Through the real frame loop and controller (T.run, window.__input), marked as the keyboard's input
// (chooseShot) - K held into the jumper and let go at a chosen moment against the shot's own ideal one.
//   - a tap is the shot's own natural release: no meter, no green, nothing lost
//   - let go on the moment: GREEN (from the top, the wing, the corner, a fade, deep) - a boost: the release error
//     halved, so it goes in more often (meter-02)
//   - early and late: graded, not green; an early one really leaves early - and costs nothing: the shooter's odds
//   - the window is the shooter's: rating, the shot, the contest, the range (shoot/green.js)
//   - an unmarked input (an AI's, a script's) is never metered
//   - the meter's own states (render/player-fx.js), the celebration picked by the persona (game/green-moment.js)
import { greenWindow, gradeRelease } from './shoot/green.js';
import { PlayerFx } from './render/player-fx.js';
import { pickCelebration } from './game/green-moment.js';
import { mulberry32 } from './ai/rng.js';

const H0 = { x: 71.25, y: 91 };
const STILL = { x: 0, y: 0 };
const toRim = (p) => Math.atan2(H0.y - p.pos.y, H0.x - p.pos.x);

export function meterParts(T) {
  const P = () => window.player;
  // one jumper from (x, y): K pressed at 0.3 s and held; let go `off` s from the ideal moment (null: a tap)
  T.meterShot = ({ at = [H0.x + 24, H0.y], off = 0, dir = null, mark = true, seed = 5, watch = null } = {}) => {
    const p = P();
    T.clearOpp(); T.useProfile('baseline');
    const face = Math.atan2(H0.y - at[1], H0.x - at[0]);
    T.reset(at[0], at[1], face, true); p.reseed?.(seed); p.sc.last = null;
    p.sc.armHit = null;              // (every test restarts the clock at 100 s: an arm hit left from an earlier one would look fresh)
    const L0 = p.sc.log || [], last0 = L0[L0.length - 1], tally0 = { ...p.sc.tally };
    let let_ = false, plan = null;
    const DT = 1 / 60;
    T.run(3.6, (t) => {
      const pl = p.move?.shot ? p.move.plan : null; if (pl) plan = pl;
      const press = t >= 0.3 && t < 0.3 + DT;
      let held = t >= 0.3 && off !== null;
      if (off === null && t >= 0.3 + 0.08) held = false;
      // (the body reads this frame's time after it moves on one step: let go on the frame nearest the moment)
      if (pl && pl.tTake != null && pl.phase === 'air' && off !== null && p.time + DT - pl.tTake >= pl.tPref + off - DT / 2) let_ = true;
      if (let_ || (pl && pl.phase !== 'air' && pl.tTake != null)) held = held && !let_ && pl.phase === 'air';
      if (let_) held = false;
      return { dir: dir && t >= 0.3 ? dir : STILL, moves: press ? ['shot'] : [], shootHeld: held, chooseShot: mark, faceAt: toRim(p) };
    }, watch ? (m, pp, t) => watch(pp, t) : undefined);
    const Ln = p.sc.log || [], rec = Ln.slice(Ln.lastIndexOf(last0) + 1).pop();
    p.sc.tally = tally0;
    return rec ? { metered: rec.metered, green: rec.green, grade: rec.timing?.grade || null, ms: rec.timing?.ms ?? null, win: rec.timing?.win ?? null, made: !!rec.outcome?.made, pts: rec.pts, tech: rec.tech, early: (rec.timing?.ms ?? 0) < -50, held: rec.held, sigS: rec.sig?.s, timingCost: (rec.sig?.causes || []).some((c) => c.startsWith('timing')) } : { none: true, tech: plan?.tech };
  };

  T.meterTests = () => {
    const out = {}, p = P();
    // ---- a tap: the old shot, untouched
    out.tap = T.meterShot({ off: null });
    // ---- green on the moment, from everywhere a three is taken, and a mid-range and a fade
    const spots = { top: [H0.x + 24.5, H0.y], wing: [H0.x + 19, H0.y + 16.5], corner: [H0.x + 3, H0.y + 23.2], mid: [H0.x + 15, H0.y], deep: [H0.x + 27.5, H0.y] };
    out.greens = {};
    for (const [k, at] of Object.entries(spots)) for (const seed of [5, 6, 7]) {
      const r = T.meterShot({ at, off: 0, seed });
      out.greens[`${k}${seed}`] = { green: r.green, made: r.made, ms: r.ms, win: r.win, pts: r.pts };
    }
    { const r = T.meterShot({ at: [H0.x + 23, H0.y], off: 0, dir: { x: 1, y: 0 } }); out.fade = { tech: r.tech, green: r.green, made: r.made, ms: r.ms, win: r.win }; }
    // ---- a green is a boost: the same shot (spot, seed), the release error halved - and more of them go in
    {
      let gm = 0, tm = 0, ratio = null;
      for (let seed = 11; seed < 23; seed++) {
        const gr = T.meterShot({ off: 0, seed }), tp = T.meterShot({ off: null, seed });
        if (gr.made) gm++; if (tp.made) tm++;
        if (ratio == null && gr.green && gr.sigS && tp.sigS) ratio = +(gr.sigS / tp.sigS).toFixed(3);
      }
      out.boost = { greenMade: gm, tapMade: tm, of: 12, sigmaRatio: ratio };
    }
    // ---- early / late: graded, not green
    out.early = T.meterShot({ off: -0.09 });
    out.slightlyLate = T.meterShot({ off: 0.035 });
    out.late = T.meterShot({ off: 0.16 });
    // ---- an unmarked input never gets the meter
    out.unmarked = T.meterShot({ off: 0, mark: false });
    // ---- the window is the shooter's (shoot/green.js, straight)
    {
      T.clearOpp(); T.useProfile('baseline'); T.reset(H0.x + 24, H0.y, Math.PI, true); p.sc.armHit = null;
      const sh = p.d.shot, keep = { ...sh.skill };
      const st = { D: 24, vAlong: 0, vLat: 0, yawRate: 0, inst: 0, tRel: 0.3, tPref: 0.3, rush: 0, weak: false, afterMove: false, reachOver: 0, contest: 0, armHit: 0 };
      const W = (o = {}, pl = { cat: 'three', tech: 'set' }) => +(greenWindow(p, pl, { ...st, ...o }) * 1000).toFixed(1);
      const at = (skill) => { sh.skill.three = skill; const v = W(); sh.skill.three = keep.three; return v; };
      out.window = {
        r40: at(40 / 99), r60: W(), r80: at(80 / 99), r99: at(0.99),
        fade: W({}, { cat: 'three', tech: 'fade' }), drifting: W({ vLat: 6 }),
        light: W({ contest: 1.2 * 0.1 }), heavy: W({ contest: 1.2 * 0.55 }), smothered: W({ contest: 1.2 * 0.85 }),
        pastRange: W({ D: sh.range * 1.4 }), armHit: W({ armHit: 8 }),
      };
      out.grades = [-0.12, -0.04, -0.01, 0, 0.012, 0.04, 0.12].map((d) => gradeRelease(d, 0.016));
    }
    // ---- the meter's states while it runs (a fresh PlayerFx, so the game's own one keeps its own)
    {
      const pf = new PlayerFx({ layer: document.createElement('div') }); pf.on.cue = true;
      const seen = { live: 0, band: 0, maxFill: 0, res: null, upAt: null };
      const peek = (pp, t) => { const was = window.__testing; window.__testing = false; try { const m = pf.meterState(pp, pp.sc, 1 / 60); if (m && seen.upAt == null) seen.upAt = +t.toFixed(3); if (m && !m.res) { seen.live++; if (m.win > 0) seen.band++; seen.maxFill = Math.max(seen.maxFill, m.fill); } if (m?.res && !seen.res) seen.res = { state: m.res.state, text: m.res.text, rel: +m.res.rel.toFixed(2) }; } finally { window.__testing = was; } };
      // (a couple of shots first: the tempo is learned shot by shot - then the same jumper fills at the same speed)
      const tempos = [];
      for (let k = 0; k < 3; k++) { let Tm = null; T.meterShot({ off: 0, seed: 30 + k, watch: (pp) => { const was = window.__testing; window.__testing = false; try { const m = pf.meterState(pp, pp.sc, 1 / 60); if (m?.T) Tm = m.T; } finally { window.__testing = was; } } }); tempos.push(+(Tm ?? 0).toFixed(3)); }
      T.meterShot({ off: 0, watch: peek });
      out.meterGreen = { ...seen, maxFill: +seen.maxFill.toFixed(2), tempos };
      const tapSeen = { live: 0, res: null };
      const pf2 = new PlayerFx({ layer: document.createElement('div') }); pf2.on.cue = true;
      T.meterShot({ off: null, watch: (pp) => { const was = window.__testing; window.__testing = false; try { const m = pf2.meterState(pp, pp.sc, 1 / 60); if (m && !m.res && pp.move?.plan?.phase === 'air') tapSeen.live++; if (m?.res) tapSeen.res = m.res.state; } finally { window.__testing = was; } } });
      out.meterTap = tapSeen;
    }
    // ---- the celebration by who you are
    {
      const tally = (persona, o) => { const rng = mulberry32(9), c = {}; for (let i = 0; i < 600; i++) { const k = pickCelebration(rng, persona, o); c[k] = (c[k] || 0) + 1; } return c; };
      const cool = tally({ ego: 0, flair: 0, composure: 0.95 }, { three: true }), flashy = tally({ ego: 0.6, flair: 0.9, composure: 0.3 }, { three: true });
      const two = tally({ composure: 0.6 }, { three: false }), hot = tally({ composure: 0.6 }, { three: true, streak: 3 });
      const share = (c, ks) => +(ks.reduce((s, k) => s + (c[k] || 0), 0) / 600).toFixed(2);
      out.celebrate = { coolCalm: share(cool, ['iceVeins', 'holdPose']), flashyCalm: share(flashy, ['iceVeins', 'holdPose']), flashyShow: share(flashy, ['goggles', 'shimmy', 'nightNight', 'moneyRain', 'shotMime', 'cook']), coolShow: share(cool, ['goggles', 'shimmy', 'nightNight', 'moneyRain', 'shotMime', 'cook']), twoKinds: Object.keys(two).sort(), hotHand: share(hot, ['hotHand', 'fanSelf']) };
    }
    T.clearOpp(); T.useProfile('baseline');
    const G = Object.values(out.greens), w = out.window;
    out.checks = {
      tapIsTheOldShot: out.tap.metered === false && out.tap.green === false && out.tap.grade === null,
      onTheMomentIsGreen: G.every((g) => g.green),
      greenIsABoost: out.boost.sigmaRatio != null && Math.abs(out.boost.sigmaRatio - 0.5) < 0.02 && out.boost.greenMade >= out.boost.tapMade + 2,
      missesAreTheirOdds: [out.early, out.slightlyLate, out.late].every((r) => !r.timingCost) && Math.abs(out.slightlyLate.sigS / out.tap.sigS - 1) < 0.08,
      threesAreThrees: out.greens.top5.pts === 3 && out.greens.wing5.pts === 3 && out.greens.corner5.pts === 3 && out.greens.mid5.pts === 2,
      fadeTimedGreens: out.fade.tech === 'fade' && out.fade.green,
      earlyIsEarly: out.early.metered && !out.early.green && out.early.grade === 'veryEarly' && out.early.early,
      lateGraded: out.slightlyLate.grade === 'slightlyLate' && !out.slightlyLate.green && out.late.grade === 'veryLate',
      unmarkedNeverMetered: out.unmarked.metered === false && out.unmarked.green === false,
      windowByRating: w.r40 < w.r60 && w.r60 < w.r80 && w.r80 < w.r99 && w.r60 > 19 && w.r60 < 29 && w.r99 > 40 && w.r40 < 17,
      harderShotsSmaller: out.fade.win < out.greens.top5.win && w.drifting < w.r60,
      contestShrinks: w.light < w.r60 && w.heavy < w.r60 * 0.4 && w.smothered < w.r60 * 0.25,
      closedPastRangeAndOnAHit: w.pastRange === 0 && w.armHit < w.r60 * 0.25,
      gradesInOrder: out.grades.join() === 'veryEarly,slightlyEarly,excellent,excellent,excellent,slightlyLate,veryLate',
      meterRunsAndGreens: out.meterGreen.live > 10 && out.meterGreen.band > 5 && out.meterGreen.maxFill > 0.7 && out.meterGreen.res?.state === 'green' && out.meterGreen.res?.text === 'EXCELLENT' && Math.abs(out.meterGreen.res.rel - 0.84) < 0.06,      // (let go on the moment: right at the line - the tempo knows this shooter)
      noMeterOnATap: out.meterTap.live === 0 && out.meterTap.res === null,
      meterUpAtThePress: out.meterGreen.upAt != null && out.meterGreen.upAt <= 0.3 + 2 / 60,
      steadyTempo: out.meterGreen.tempos.length === 3 && Math.abs(out.meterGreen.tempos[2] - out.meterGreen.tempos[1]) < 0.01,
      celebrationByPersona: out.celebrate.coolCalm > out.celebrate.flashyCalm + 0.2 && out.celebrate.flashyShow > out.celebrate.coolShow + 0.2 && !out.celebrate.twoKinds.includes('goggles') && out.celebrate.hotHand > 0.25,
    };
    out.ok = Object.values(out.checks).every(Boolean);
    return out;
  };
  return { meter: () => { const r = T.meterTests(); return { ok: !!r.ok, ...r.checks }; } };
}
