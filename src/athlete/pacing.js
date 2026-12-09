// Effort and rest: what a person CHOOSES to spend, given what their body has left (athlete/condition.js
// says what it has; this file is the will). Two parts, both run once a frame from the world's input poll:
//
//   paceInput   AI only (never a human's input, never a scripted test's): the brain asked for a speed and
//               a sprint for tactical reasons; this weighs how much it matters right now against what it
//               costs this body and who this person is. Intelligent energy managers walk to the check spot
//               and save the sprint for the play that needs it; reckless ones sprint everywhere; tired,
//               unmotivated ones give up earlier. When the moment really matters (a loose ball, a game
//               point, getting beaten) nobody conserves - the body then decides what it can actually give.
//   restBehave  anyone, human included, but only as automatic body language when standing idle between
//               plays: hands on the hips, bent over, hands on the knees, a crouch, sitting or lying down -
//               chosen from the condition, the personality and whether the moment allows it (never in live
//               play; sitting and lying only when the game is over or there's no game).
//
// Personality changes what they try, never how well it works.
import { condOf, STAGES } from './condition.js';
import { startGesture } from '../gesture.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function liveOf(m) { const ph = m?.phase; return !!m && ph !== 'dead' && ph !== 'check' && ph !== 'over'; }

// how much it matters to go hard right now (0..1), and why
function urgency(p, inp, m) {
  if (!m) return [inp.sprint ? 0.45 : 0.25, 'no game'];
  if (m.phase === 'over') return [0.05, 'game over'];
  if (!liveOf(m)) return [0.12, 'dead ball'];
  let u = inp.sprint ? 0.72 : 0.55, why = inp.sprint ? 'live play, wants speed' : 'live play';
  const st = m.poss?.state;
  if (st === 'loose' || st === 'rebound') { u = Math.max(u, 0.86); why = 'loose ball'; }
  const sc = m.score, to = m.rules?.to || 11;
  if (sc) {
    const hi = Math.max(sc.human ?? 0, sc.ai ?? 0), close = Math.abs((sc.human ?? 0) - (sc.ai ?? 0)) <= 2;
    if (hi >= to - 1) { u += 0.12; why += ', game point'; } else if (close && hi >= to * 0.6) { u += 0.06; why += ', close game'; }
  }
  return [clamp(u, 0, 1), why];
}

export function paceInput(p, inp, world) {
  if (!inp || !p.d?.cond || !p.cond) return inp;
  const m = world.matchOf ? world.matchOf(p) : world.match;
  if (!m) return inp;                          // (no game: the brain's own speeds - shoot-arounds, tests)
  const c = condOf(p), K = p.d.cond, P = p.d.persona || {}, B = p.ath.base;
  let [u, why] = urgency(p, inp, m);
  // competitive people feel the big moments more
  if (u > 0.5) u = clamp(u + 0.12 * (K.compete - 0.6), 0, 1);
  // what's left, as THIS person reads it (body awareness: the aware feel it before it shows)
  const left = clamp(0.6 * c.imm + 0.4 * (1 - c.exh) - 0.1 * (K.aware - 0.6) * (1 - c.imm), 0, 1);
  const reck = P.reckless ?? 0.15, motor = P.motor ?? 0.5, motiv = P.motivation ?? 0.2, iq = K.iq ?? 0.6;
  // the urgency it takes before they go all out: energy managers raise it as they tire, the reckless
  // don't care, high motors and the eager go anyway, the unmotivated need more
  const thr = clamp(0.24 + 0.7 * iq * (1 - left) + 0.12 * (K.pacing - 0.6) - 0.45 * reck - 0.25 * (motor - 0.5) - 0.15 * motiv + 0.25 * Math.max(0, -motiv) * (1 - left), 0.03, 0.95);
  const st = c.stats.pace, out = { ...inp };
  c.paceWhy = `${why} (urgency ${u.toFixed(2)}, threshold ${thr.toFixed(2)})`;
  if (inp.sprint) {
    st.asked++;
    if (u < thr && u < 0.84) { out.sprint = false; if (out.speed != null) out.speed = Math.min(out.speed, B.runSpeed); st.conserved++; c.paceWhy += ': not worth a sprint'; }
    else if (u < 0.35) st.sprintNeedless++;
    else if (c.look.stage >= 3) { st.pushed++; c.paceWhy += ': pushing through it'; }
  }
  // in play, when it isn't critical: a tired energy manager runs at a pace it can hold instead of flat out
  // (the reckless never do; when it matters - a loose ball, getting beaten - nobody holds back)
  if (liveOf(m) && !out.sprint && u < 0.7) {
    const capK = 1 - 0.28 * iq * sstep(0.6, 0.15, left) * (1 - reck) * (1 - 0.5 * Math.max(0, motor - 0.5));
    if (capK < 0.995) {
      const R = B.runSpeed, asked = out.speed ?? R;
      if (asked > R * capK) { out.speed = R * capK; c.paceWhy += `: holds ${(capK * 100).toFixed(0)}% pace`; st.held = (st.held || 0) + 1; }
    }
  }
  // between plays: a walk or a jog, unless they're reckless or can't keep still
  if (!liveOf(m)) {
    const W = B.walkSpeed || 4.7, R = B.runSpeed;
    let cap = R * clamp(0.5 + 0.55 * reck + 0.3 * (motor - 0.5) + 0.15 * motiv - 0.25 * iq * (1 - left), 0.3, 1.1);
    if (c.look.stage >= 2 && reck < 0.6) cap = Math.min(cap, W * (1.05 + 0.25 * reck));
    cap = Math.max(cap, W * 0.9);
    if (cap < R * 1.05) {
      const asked = out.speed ?? (out.sprint ? R * (B.sprintMul || 1.32) : R);
      if (asked > cap) { out.speed = cap; out.sprint = false; c.paceWhy += `: ${cap <= W * 1.3 ? 'walks' : 'jogs'} it`; }
    }
  }
  return out;
}

// ------------------------------------------------------------ resting body language
// its own random stream (never the athlete's: tests and decisions downstream stay the same)
function rnd(c, seed) { let t = (c.rs = ((c.rs ?? (seed * 2654435761) >>> 0) + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

export function restBehave(p, inp, world, dt) {
  const c = p.cond; if (!c || !p.d?.cond || p.down || !p.grounded || p.move || p.hangState) return;
  c.restT = (c.restT ?? 0) + dt; c.restCool = Math.max(0, (c.restCool ?? 0) - dt);
  if (c.restT < 0.5) return;
  c.restT = 0;
  const stage = c.look.stage;
  if (stage < 1 || p.gesture || c.restCool > 0) return;
  const idle = Math.hypot(p.vel.x, p.vel.y) < 1.2 && !(inp?.dir?.x || inp?.dir?.y) && !(inp?.moves?.length);
  const slowWalk = Math.hypot(p.vel.x, p.vel.y) < 5.5 && !inp?.sprint;
  const m = world.matchOf ? world.matchOf(p) : world.match;
  const live = liveOf(m), over = !m || m.phase === 'over';
  if (live) return;
  if (p.ball && !over) return;                 // (holding the ball for the check-up: not now)
  const human = !!p.ctrl?.constructor && p.ctrl.constructor.name === 'HumanController';
  const P = p.d.persona || {}, mask = c.look.mask, ex = P.expressive ?? 0.35;
  // how much they show it: the condition, the person (a tough stoic hides some), and the moment
  const showK = (0.35 + 0.9 * ex) * (1 - 0.7 * mask);
  const rate = [0, 0.05, 0.14, 0.3, 0.5, 0.7][stage] * showK;      // chance per half second
  if (rnd(c, p.seed || 7) > rate) return;
  // the menu of poses by how deep the fatigue runs; sitting and lying only when nothing is at stake
  const opts = [];
  if (stage >= 1 && idle) opts.push(['wipeSweat', 1], ['shakeOut', 0.5 + (P.restless ?? 0.3)]);
  if (stage >= 2 && slowWalk) opts.push(['catchBreath', 2]);
  if (stage >= 3 && idle) opts.push(['bendOver', 1.6], ['knees', 1.4]);
  if (stage >= 4 && idle) opts.push(['crouchRest', 0.8]);
  if (over && idle && !human) {
    const sitW = (stage >= 4 ? 1.5 : stage >= 3 ? 0.4 : 0) * (1.2 - (p.d.cond.pacing ?? 0.6)) * (0.6 + ex);
    if (sitW > 0) opts.push(['sitDown', sitW]);
    if (stage >= 5) opts.push(['flatOut', 1.2 * (0.5 + (P.reckless ?? 0.15))]);
  }
  if (!opts.length) return;
  let s = opts.reduce((a, o) => a + o[1], 0) * rnd(c, p.seed || 7), kind = opts[0][0];
  for (const [k, w] of opts) { s -= w; if (s <= 0) { kind = k; break; } }
  if (startGesture(p, kind)) {
    // deeper fatigue, longer recoveries (and lying down lasts a while)
    p.gesture.dur *= 1 + 0.35 * Math.max(0, stage - 2) + (kind === 'flatOut' ? 1 : 0);
    c.restCool = 2.5 + 4 * rnd(c, p.seed || 7);
    c.stats.pace.rested++;
    c.lastRest = { kind, stage: STAGES[stage], t: c.t };
  }
}
