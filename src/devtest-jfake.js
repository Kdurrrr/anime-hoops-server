// J (the fake key) while dribbling - controls stage 2. Every case drives the real input path: window.__input
// with moves: ['fake'] on one frame, the WASD direction (dir), Shift (sprint) and walk, exactly as main.js
// builds them, through T.run (the human controller and the rig's tryMove included).
//   const { T } = await import('/src/devtest-def.js');
//   const { jfakeTests } = await import('/src/devtest-jfake.js');
//   jfakeTests(T)            -> { pass, failed, cases: { hesiJog, hesiWalk, goW, goShift, shoulder(Left), retreat, rocker(Early/Late), read(Disciplined) } }
// Directions are in the body frame of a handler running east (facing 0): forward = D (+x), the body's
// right = S (+y), its left = W (-y), away = A (-x).
import { readTells, intentOf } from './ai/features.js';
import { AIBrain } from './ai/brain.js';
import { PROFILES, profileClone } from './athlete/profiles.js';

const E = { x: 1, y: 0 }, A = { x: -1, y: 0 }, Z = { x: 0, y: 0 };
const nrm = (v) => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const r2 = (v) => (typeof v === 'number' ? +v.toFixed(2) : v);
const GAIT = { walk: { walk: true }, jog: { speed: 8 }, run: {}, sprint: { sprint: true } };
const frame = (t) => Math.round(t * 60);

// the dribble moves that started during a run, and every fake (p.lastFake) that began
function tracker(p) {
  const R = { moves: [], fakes: [] };
  let lastMove = null, lastFake = p.lastFake || null;
  let lastMf = null;
  R.step = (t) => {
    const m = p.move?.dribble ? p.move : null;
    if (m && m !== lastMove) R.moves.push({ t: r2(t), name: m.name, fake: m.fake || null });
    else if (m && (m.fake || null) !== lastMf && R.moves.length) R.moves[R.moves.length - 1].fake = m.fake || null;   // (made into a rocker mid-ride)
    lastMove = m; lastMf = m?.fake || null;
    if (p.lastFake && p.lastFake !== lastFake) { R.fakes.push({ t: r2(t), name: p.lastFake.name, side: p.lastFake.side ?? 0 }); lastFake = p.lastFake; }
  };
  return R;
}

// J at `jAt` while moving east at `gait`; `after(t, tJ, st)` can change the input after the press
function jRun(T, { gait = 'jog', jAt = 1.2, secs = 2.6, jDir = E, jHold = 0.35, after = null, second = null, x = 60 } = {}) {
  T.reset(x, 85, 0, true);
  const p = window.player, tr = tracker(p), st = {};
  const m = T.run(secs, (t) => {
    const base = { dir: E, ...GAIT[gait] };
    const moves = frame(t) === frame(jAt) || (second != null && frame(t) === frame(jAt + second)) ? ['fake'] : [];
    let inp = t >= jAt && t < jAt + jHold ? { ...base, dir: jDir } : base;
    if (after && t >= jAt) inp = { ...inp, ...(after(t, jAt, st, p) || {}) };
    return { ...inp, moves };
  }, (mm, pp, t) => tr.step(t));
  return { m, tr, p };
}

// ---------------------------------------------------------------- the four J cases (+ a walk, a rocker)
function hesi(T, gait) {
  const { m, tr } = jRun(T, { gait, jDir: E });
  const h = tr.moves.find((x) => x.t >= 1.2 && x.fake === 'hesitation' && x.name === 'hesitation');
  return { pass: !!h && !m.lost && !m.falls, delay: h ? r2(h.t - 1.2) : null, moves: tr.moves.filter((x) => x.t >= 1.1), fakes: tr.fakes, lost: m.lost, falls: m.falls };
}

// J with WASD let go, then W (forward) again once the hesitation shows: the explode out of it
function goAfter(T, how) {
  const { m, tr } = jRun(T, {
    gait: 'jog', jDir: how === 'W' ? Z : E, jHold: how === 'W' ? 0.25 : 0.01,
    after: (t, jAt, st, p) => {
      if (st.h == null && p.move?.fake === 'hesitation') st.h = t;
      if (st.h == null || t < st.h + 0.12) return how === 'W' ? { dir: Z } : null;
      return how === 'W' ? { dir: E } : { sprint: true };
    },
  });
  const h = tr.moves.find((x) => x.t >= 1.2 && x.fake === 'hesitation'), g = h && tr.moves.find((x) => x.t > h.t && x.name === 'go');
  return { pass: !!h && !!g && g.t - h.t < 1.2 && !m.lost, hesiAt: h?.t ?? null, goAt: g?.t ?? null, moves: tr.moves.filter((x) => x.t >= 1.1), lost: m.lost };
}

// J + the body's right (S held with D: the diagonal a player actually presses): the body sells right, the ball
// stays on its path. Body tells read straight off the skeleton, the way perception snapshots it (chest vs hip,
// shoulders and head vs the direction of motion), against a control run with the same keys and no J.
function shoulder(T, side = 1) {
  const jDir = nrm({ x: 1, y: side });
  const meas = (withJ) => {
    T.reset(60, 85, 0, true);
    const p = window.player, tr = tracker(p);
    const M = { lean: 0, leanT: 0, sh: 0, head: 0, ballLat: 0, hands: 0, hand: p.dr.hand };
    T.run(2.4, (t) => {
      const moves = withJ && frame(t) === frame(1.2) ? ['fake'] : [];
      return { dir: t >= 1.2 && t < 1.55 ? jDir : E, speed: 8, moves };
    }, (mm, pp, t) => {
      tr.step(t);
      if (t < 1.2 || t > 2.0) return;
      const J = p.J, F = { x: Math.cos(p.bodyFacing), y: Math.sin(p.bodyFacing) }, R = { x: -F.y, y: F.x };
      const lean = { x: J.chest.x - J.hipC.x, y: J.chest.y - J.hipC.y };
      const lat = (lean.x * R.x + lean.y * R.y) * side;          // toward the fake side, ft
      const mot = Math.hypot(p.vel.x, p.vel.y) > 0.5 ? Math.atan2(p.vel.y, p.vel.x) : p.bodyFacing;
      M.lean = Math.max(M.lean, lat); if (lat > 0.12) M.leanT += 1 / 60;
      M.sh = Math.max(M.sh, wrap(p.torsoAng - mot) * side); M.head = Math.max(M.head, wrap(p.headAng - mot) * side);
      if (p.ball) M.ballLat = Math.max(M.ballLat, Math.abs((p.ball.x - p.pos.x) * R.x + (p.ball.y - p.pos.y) * R.y));
      if (p.dr.hand !== M.hand) { M.hands++; M.hand = p.dr.hand; }
    });
    return { M, tr, p };
  };
  const ctl = meas(false), j = meas(true);
  const f = j.tr.fakes.find((x) => x.name === 'shoulder');
  // (the ball: the same hand all the way, and no wider out beside the body than without the fake)
  const ball = { hands: j.M.hands, handsControl: ctl.M.hands, lat: r2(j.M.ballLat), latControl: r2(ctl.M.ballLat) };
  const tells = { lean: r2(j.M.lean), leanHeld: r2(j.M.leanT), shoulders: r2(j.M.sh), head: r2(j.M.head) };
  const control = { lean: r2(ctl.M.lean), leanHeld: r2(ctl.M.leanT), shoulders: r2(ctl.M.sh), head: r2(ctl.M.head) };
  const pass = !!f && f.side === side && tells.lean > 0.12 && tells.leanHeld >= 0.3 && tells.shoulders > 0.5 && tells.head > 0.5
    && !j.tr.moves.some((x) => x.t >= 1.2 && x.fake) && ball.hands === ball.handsControl && ball.lat < ball.latControl + 0.35;   // (no ball move came out of it)
  return { pass, side, delay: f ? r2(f.t - 1.2) : null, tells, control, ball, moves: j.tr.moves.filter((x) => x.t >= 1.1) };
}

// J + away (A: let go of D, press A): the step-back dribble
function retreat(T) {
  const { m, tr } = jRun(T, { gait: 'jog', jDir: A, jHold: 0.6 });
  const r = tr.moves.find((x) => x.t >= 1.2 && x.name === 'retreat' && x.fake === 'retreat');
  return { pass: !!r && !m.lost, delay: r ? r2(r.t - 1.2) : null, moves: tr.moves.filter((x) => x.t >= 1.1), fakes: tr.fakes, lost: m.lost };
}

// J, J (0.15 s apart): one hesitation that sells the drive first (chest out over the hips, toward the
// defender), then rocks back (chest behind the hips). Whether the second J lands before or after the first
// one's contact, it is the same rocker.
function rocker(T, second = 0.15) {
  let sell = -9, back = 9, t0 = null;
  const { m, tr } = jRun(T, { gait: 'jog', jDir: E, second, after: (t, jAt, st, p) => {
    if (t0 == null && p.lastFake?.name === 'rocker') t0 = t;
    if (t0 == null) return null;
    const J = p.J, F = { x: Math.cos(p.bodyFacing), y: Math.sin(p.bodyFacing) }, lf = (J.chest.x - J.hipC.x) * F.x + (J.chest.y - J.hipC.y) * F.y;
    if (t < t0 + 0.35) sell = Math.max(sell, lf); else if (t < t0 + 1.0) back = Math.min(back, lf);
    return null;
  } });
  const f = tr.fakes.find((x) => x.name === 'rocker'), h = tr.moves.find((x) => x.t >= 1.2 && x.fake === 'rocker' && x.name === 'hesitation');
  const one = tr.moves.filter((x) => x.t >= 1.2 && x.t < 1.9 && x.name === 'hesitation').length === 1;
  return { pass: !!f && !!h && one && sell > 0.2 && back < sell - 0.2 && !m.lost, rockerAt: f?.t ?? null, sellLean: r2(sell), rockLean: r2(back), moves: tr.moves.filter((x) => x.t >= 1.1), fakes: tr.fakes, lost: m.lost };
}

// ---------------------------------------------------------------- what an AI defender reads
// A handler walks at the rim with an AI defender in front; J + the body's right (tapped) at 0.9 s. Over the next 0.9 s:
// how far the defender's believed direction (ai/features.js intentOf, its own bite) swings to that side on
// average, and how far it moves that way, against the same walk without J.
function read(T, defProf = 'def-gambler') {
  const run = (withJ) => {
    const m = T.startMatch(() => ({}), { profile: 'elite-handler' });
    const h = m.hoop, p = window.player;
    const P = { x: h.x + h.dir * 22, y: h.y + 1 };
    T.resetAthlete(p, P.x, P.y, Math.atan2(h.y - P.y, h.x - P.x), true);
    const u = T.toHoop(p, h), R = { x: -u.y, y: u.x };
    { const prof = PROFILES.byId[defProf]; if (prof) T.opp.setProfile(profileClone(prof)); }
    T.resetAthlete(T.opp, P.x + u.x * 5, P.y + u.y * 5, Math.atan2(-u.y, -u.x), false);
    T.opp.ctrl = new AIBrain();
    const o = T.opp, bite = o.d.def?.bite ?? 1, o0 = { x: o.pos.x, y: o.pos.y };
    const out = { intent: 0, n: 0, shift: 0 };
    for (let i = 0, n = Math.round(1.8 * 60); i < n; i++) {
      const t = i / 60;
      const dir = i === frame(0.9) ? nrm({ x: u.x + R.x, y: u.y + R.y }) : u;      // (J + D tapped together: one frame)
      window.__input = { dir, walk: true, moves: withJ && i === frame(0.9) ? ['fake'] : [] };
      window.__step(1);
      if (t < 0.95) continue;
      const tl = o.ctrl.per ? readTells(o.ctrl.per, p) : null, it = intentOf(tl, bite);
      out.intent += (it.x * R.x + it.y * R.y) * it.conf; out.n++;
      out.shift = Math.max(out.shift, (o.pos.x - o0.x) * R.x + (o.pos.y - o0.y) * R.y);
    }
    window.__input = { dir: { x: 0, y: 0 } };
    return { intent: r2(out.intent / Math.max(1, out.n)), shift: r2(out.shift), fake: p.lastFake?.name ?? null, bite: r2(bite) };
  };
  const ctl = run(false), j = run(true);
  T.clearOpp(); T.useProfile('baseline');
  return { pass: j.fake === 'shoulder' && j.intent > ctl.intent + 0.05, def: defProf, withJ: j, control: ctl };
}

export function jfakeTests(T) {
  T.useProfile('baseline'); T.clearOpp();
  const cases = {
    hesiJog: hesi(T, 'jog'),
    hesiWalk: hesi(T, 'walk'),
    goW: goAfter(T, 'W'),
    goShift: goAfter(T, 'Shift'),
    shoulder: shoulder(T, 1),
    shoulderLeft: shoulder(T, -1),
    retreat: retreat(T),
    rockerEarly: rocker(T, 0.03),
    rocker: rocker(T, 0.15),
    rockerLate: rocker(T, 0.25),
    read: read(T, 'def-gambler'),
    readDisciplined: read(T, 'def-weak-technical'),
  };
  // the defense bites by its own discipline: a gambler goes with the sell further than a disciplined defender
  // (whose own read is informational: it is allowed to barely move)
  const g = cases.read, dd = cases.readDisciplined, gs = g.withJ.shift - g.control.shift, ds = dd.withJ.shift - dd.control.shift;
  cases.biteContrast = { pass: gs > ds + 0.3, gambler: r2(gs), disciplined: r2(ds) };
  const must = ['hesiJog', 'hesiWalk', 'goW', 'goShift', 'shoulder', 'shoulderLeft', 'retreat', 'rockerEarly', 'rocker', 'rockerLate', 'read', 'biteContrast'];
  return { pass: must.every((k) => cases[k].pass), failed: must.filter((k) => !cases[k].pass), cases };
}
export { jRun, shoulder as jShoulder, read as jRead };
