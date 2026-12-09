// Score marks (marks-01): gate part 'scoreMarks'
//   const { T } = await import('/src/devtest-def.js'); await T.regress('scoreMarks')
//   - every mark draws itself on: more ink as it goes, nothing at the start
//   - the bucket picks the mark: a dunk an eagle, a green a check, a swish three a splash, three in a row a flame...
//   - your made jumper practising: a mark over you; in a game, once the score moves
import { markCanvas, pickMark, MARK_KINDS } from './render/score-marks.js';

const H0 = { x: 71.25, y: 91 };
const inkOf = (c) => { if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n; };

export function marksParts(T) {
  const G = () => window.game, P = () => window.player;
  T.scoreMarksTests = () => {
    const out = {};
    // ---- the drawings
    out.draw = Object.fromEntries(MARK_KINDS.map((k) => [k, [inkOf(markCanvas(k, 0)), inkOf(markCanvas(k, 0.3)), inkOf(markCanvas(k, 1))]]));
    // ---- which one
    const rec = (o) => ({ cat: 'mid', pts: 2, tech: 'set', ...o });
    out.pick = {
      dunk: pickMark(rec({ cat: 'dunk' })), green: pickMark(rec({ green: true })), swishThree: pickMark(rec({ cat: 'three', pts: 3 }), { kind: 'swish' }),
      three: pickMark(rec({ cat: 'three', pts: 3 }), { kind: 'rim, in' }), onFire: pickMark(rec({}), {}, { streak: 3 }), tough: pickMark(rec({}), {}, { tough: true }),
      offAMove: pickMark(rec({}), {}, { afterMove: true }), floater: pickMark(rec({ cat: 'layup', tech: 'floater' })), euro: pickMark(rec({ cat: 'layup', tech: 'euro' })),
      layup: pickMark(rec({ cat: 'layup', tech: 'layup' })), mid: pickMark(rec({})), gamePoint: pickMark(rec({}), {}, { gamePoint: true }), winner: pickMark(rec({ cat: 'dunk' }), {}, { winner: true }),
    };
    // ---- for real: your made jumper practising (a perfect release), then one in a game
    const SM = G().scoreMarks, made = (fn) => { const n0 = SM.log.length; fn(); return SM.log.slice(n0).map((e) => e.kind + (e.big ? '!' : '')); };
    out.practice = made(() => {
      const p = P(); T.clearOpp(); T.useProfile('baseline'); T.reset(H0.x + 15, H0.y, Math.PI, true); p.sc.noError = true;
      try { T.run(3.4, (t) => ({ moves: t >= 0.3 && t < 0.3 + 1 / 60 ? ['shot'] : [], shootHeld: t >= 0.3 && t < 0.38, faceAt: Math.PI })); } finally { p.sc.noError = false; }
    });
    out.game = made(() => {
      const m = T.startMatch(() => ({})), p = P();
      T.resetAthlete(p, m.hoop.x + m.hoop.dir * 15, m.hoop.y, m.hoop.dir > 0 ? Math.PI : 0, true); m.poss.off = p; m.poss.state = 'live'; p.sc.noError = true;
      try { T.play(3.4, (t) => (t >= 0.3 && t < 0.38 ? { moves: t < 0.317 ? ['shot'] : [], shootHeld: true } : {})); } finally { p.sc.noError = false; }
      window.toggleMatch?.();
    });
    T.clearOpp(); T.useProfile('baseline');
    const D = Object.values(out.draw), K = out.pick;
    out.checks = {
      drawsOn: D.every(([a, b, c]) => a === 0 && b > 0 && c > b),
      eachBucketItsMark: K.dunk === 'eagle' && K.green === 'check' && K.swishThree === 'splash' && K.three === 'crown' && K.onFire === 'flame' && K.tough === 'star' && K.offAMove === 'swirl' && K.floater === 'feather' && K.euro === 'swirl' && K.layup === 'bolt' && K.mid === 'dollar' && K.gamePoint === 'ice' && K.winner === 'crown',
      overYouPractising: out.practice.length === 1 && out.practice[0] === 'dollar',
      overYouInAGame: out.game.length === 1,
    };
    out.ok = Object.values(out.checks).every(Boolean);
    return out;
  };
  return { scoreMarks: () => { const r = T.scoreMarksTests(); return { ok: !!r.ok, ...r.checks }; } };
}
