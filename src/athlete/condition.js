// The physical condition of an athlete: ONE place that knows how tired a body is, why, and what that
// does to it. Movement, jumping, shooting, dribbling, defense, contact, animation, sound, the AI's pacing,
// the HUD and the developer tools all read this; nothing else keeps its own stamina.
//
//   long-term attributes   p.d.cond (capabilities.js, from the conditioning ratings + background)
//   runtime state          p.cond   (this file: changes every 1/120 s substep, frame-rate independent)
//
// Layers (each its own state, interacting - not one bar):
//   imm     immediate energy: the store for anything above the sustainable pace (sprints, bursts, jumps,
//           hard cuts). Drains above critical speed, refills below it in tens of seconds. Its ceiling
//           (cap) is lowered by accumulated exhaustion: a short rest refills the bar, not the body.
//   hr      cardiovascular strain (a heart-rate-like 0..1): follows the demand with a ~20-35 s lag
//   legs / upper / core   muscular fatigue: from jumps, stops, cuts, landings, stance, contact. Fades over
//           minutes, not seconds, and barely at all while still working hard
//   exh     accumulated exhaustion: the toll of a long hard session; fades over tens of minutes
//   mental  concentration and composure wearing down (resisted by mental toughness)
//   breath  breathing: follows RECENT exertion (a sprint just now), not the stamina percentage
//   ready   warm-up readiness (cold bodies are a little slower to fire)        hyd  hydration (slow)
//
// Demand D is in units of the athlete's own critical speed (cs: the hardest pace held for minutes). The
// critical-power / W' idea it borrows is a standard exercise-physiology model (Monod & Scherrer 1965;
// Skiba et al. 2012); the time constants are game approximations in the ranges reported for
// phosphocreatine recovery (fast component half-times of roughly 20-60 s) - not measured fits.
// Every constant here is provisional: tune through COND and the conditioning ratings, not code edits.
import { sky } from '../sky.js';
import { weather } from '../weather.js';
import { FOREST } from '../config.js';
import { MOVE_NAMES } from './schema.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = 32;                       // ft/s^2 (the rig's gravity)

// configuration: balance a mode without rewriting the system
export const COND = {
  enabled: true,
  rate: 1,                 // how fast everything tires (1 = real time; never touched by sim speed)
  recoveryRate: 1,         // how fast everything comes back
  hydration: true,         // track hydration (its effects stay mild and slow)
  heat: true,              // the weather and the sun change the work
  risk: true,              // severe fatigue makes landings and footing less sure (no injuries are modelled)
  effects: 1,              // scale of every performance effect (0 = simulate only, change nothing)
  // the work of basketball actions (accelerations, cuts, stance, contact, dribble moves, shots, jumps) - not
  // steady running, which is anchored to critical speed. The game's athletes act more often per second than
  // real players; 0.8 calibrates a real AI one-on-one (docs/STAMINA.md). A deliberate simplification.
  work: 0.8,
};

// what a stage looks like (6 stages blended from one continuous value, with hysteresis)
export const STAGES = ['fresh', 'mild', 'moderate', 'heavy', 'severe', 'extreme'];
const STAGE_AT = [0.16, 0.31, 0.47, 0.63, 0.8];
// the movement-intensity spectrum (continuous speed, named in ten bands)
export const BANDS = ['', 'standing', 'relaxed walk', 'walk', 'brisk walk', 'light jog', 'comfortable run', 'fast run', 'sprint', 'max sprint', 'exhausted max effort'];
const SURF_COST = { sand: [1.8, 1.35], grass: [1.08, 1.06], puddle: [1.05, 1.04], wood: [1, 1], water: [2.2, 1.8] };   // [walking, running] vs a hard court

export function condOf(p) { return p.cond || (p.cond = freshCond()); }
function freshCond(ready = 0.75) {
  return {
    imm: 1, cap: 1, hr: 0.12, legs: 0, upper: 0, core: 0, exh: 0, mental: 0, breath: 0.08, ready, hyd: 1,
    D: 0.08, Dlast: 0.08, effort: 0, strain: 0, req: 1, band: 1, bandRaw: 1, bandT: 0, act: 'rest',
    look: { tired: 0, V: 0, stage: 0, breathAmp: 0.03, breathHz: 0.382, phase: 0, shoulders: 0, lean: 0, drop: 0, nod: 0, liftK: 1, armK: 1, strain: 0, mask: 0 },
    perf: { vAvail: Infinity, vTop: Infinity, vSus: 0, g: 1, jumpK: 1, accelK: 1, focus: 1 },
    pv: null, ext: null, pAl: 0, pPe: 0, wasAir: false, airVz: 0, lastShot: null, lastRec: null, recentJ: 0, ctHit: 0, ctPush: 0, ctRate: 0,
    modT: -9, modKey: '', envT: -9, env: { heat: 0, tempC: 26, hum: 0.7, sun: 0 }, histT: 0, hist: [], why: [], t: 0,
    stats: freshStats(),
    load: { aerobicMin: 0, hardMin: 0, sprints: 0, jumps: 0, maxJumps: 0, contact: 0, cuts: 0, bballMin: 0 },
  };
}
function freshStats() {
  return {
    dist: { walk: 0, jog: 0, run: 0, sprint: 0 }, bandT: new Array(11).fill(0), sprints: 0, maxSpeed: 0, accels: 0, cuts: 0, active: 0, rest: 0,
    jumps: 0, maxJumps: 0, jumpPerf: 0, dunks: 0, dunksMade: 0, explosive: 0,
    energy: { move: 0, accel: 0, transition: 0, defense: 0, dribble: 0, shot: 0, jump: 0, rebound: 0, dunk: 0, contact: 0, over: 0 }, total: 0,
    stageT: new Array(6).fill(0), overT: 0, peak: { exh: 0, legs: 0, tired: 0 }, perfSum: 0, perfN: 0,
    recov: [], recovFrom: null, pace: { asked: 0, sprintNeedless: 0, conserved: 0, pushed: 0, rested: 0 },
  };
}

// a fresh body (a new day, a test): `ready` 1 = fully warmed up
export function conditionReset(p, { ready = 0.75 } = {}) { p.cond = freshCond(ready); p.ath?.removeMod('fatigue'); return p.cond; }

// set the condition directly (tests, scenarios): any of imm, legs, upper, core, exh, mental, breath, hr, ready, hyd
export function conditionSet(p, vals) { const c = condOf(p); for (const [k, v] of Object.entries(vals)) if (k in c && typeof v === 'number') c[k] = v; c.cap = Math.min(c.cap, 1); updatePerf(p, c, p.d.cond); c.look.tired = c.look.V = visual(c); c.modT = -9; applyMods(p, c, p.d.cond, true); return c; }

// ------------------------------------------------------------ environment
// Miami beach: warm and humid; the forest valley: shaded and cooler. Night and rain cool it.
// (ENV.tempC / ENV.humidity override: a future indoor arena, a cold morning, a test)
export const ENV = { tempC: null, humidity: null, sun: null };
function envNow(c, t) {
  if (t - c.envT < 1 && c.envT >= 0) return c.env;
  c.envT = t;
  const sun = !COND.heat ? 0 : ENV.sun ?? clamp((sky.sunElev ?? 0.3) * 2.2, 0, 1) * (1 - (weather.cover ?? 0) * 0.7) * (FOREST ? 0.35 : 1);
  const tempC = ENV.tempC ?? (FOREST ? 20 : 27) + 5 * sun - 3 * (weather.rain ?? 0) - 3 * (sky.night ?? 0);
  const hum = ENV.humidity ?? clamp((FOREST ? 0.62 : 0.72) + 0.2 * (weather.rain ?? 0), 0, 1);
  const heat = COND.heat ? clamp((tempC - 20) / 14, 0, 1.3) * (0.6 + 0.6 * hum) + 0.25 * sun : 0;
  c.env = { heat, tempC, hum, sun, cold: clamp((12 - tempC) / 12, 0, 1) };
  return c.env;
}

// ------------------------------------------------------------ the step (called once per 1/120 s substep)
export function conditionStep(p, h, input) {
  if (!COND.enabled || !p.ath || !p.d.cond || h <= 0) return;
  const c = condOf(p), K = p.d.cond, B = p.ath.base, R = B.runSpeed;
  c.t += h;
  const v = p.vel, sp = Math.hypot(v.x, v.y), env = envNow(c, c.t);
  // the sustainable pace today: hydration and heat take a little off the engine
  const hydK = COND.hydration ? 1 - 0.1 * sstep(0.75, 0.3, c.hyd) : 1;
  const heatK = 1 - 0.05 * Math.max(0, env.heat - 0.4);
  const cs = K.cs * hydK * heatK;
  // -------- 1. demand (critical-speed units): what the body does, each thing counted once
  const grounded = p.grounded && !p.hangState;
  const gtype = p.gaitS?.type || 'walk', surf = SURF_COST[p.surface] || null;
  let slopeK = 1, downhill = 0;
  if (p.groundAt && sp > 0.5 && grounded) {
    const gz0 = p.groundAt(p.pos.x, p.pos.y), gz1 = p.groundAt(p.pos.x + (v.x / sp) * 0.6, p.pos.y + (v.y / sp) * 0.6), gr = clamp((gz1 - gz0) / 0.6, -0.4, 0.4);
    slopeK = gr >= 0 ? 1 + 4.5 * gr : Math.max(0.65, 1 + 2.5 * gr); downhill = Math.max(0, -gr);
  }
  let loc = 0;
  if (grounded) {
    const walkD = (0.08 + 0.0062 * sp * sp) * (12.9 / cs), runD = 0.05 + 0.92 * sp / cs;
    loc = sp < 6 ? Math.min(walkD, Math.max(runD, walkD * 0.9)) : runD;
    loc *= surf ? (sp < 6 ? surf[0] : surf[1]) : 1;
    // basketball movement: a slide or backpedal costs more per foot than running forward
    // (lateral shuffling and backpedalling cost more per foot than running forward: ~+20% here, an approximation)
    if (gtype === 'slide') loc *= (1 + 0.2 * sstep(1.0 * R, 0.6 * R, sp)) * K.sport; else if (gtype === 'backpedal') loc *= 1.15 * K.sport; else if (gtype === 'chop') loc *= 1.05 * K.sport;
    // near top speed the cost climbs steeply (an all-out sprint can't be held for long, whatever the engine:
    // the phosphagen and glycolytic systems carry it, not the aerobic one)
    const vmaxF = R * (B.sprintMul || 1.32);
    loc += 2.5 * sstep(0.8 * vmaxF, vmaxF, sp) * Math.max(0, vmaxF / cs - 1);
    loc *= slopeK;
  } else loc = p.hangState ? 0.55 : 0.12;
  // sitting or lying costs a little less than standing (and lets the long-term fatigue fade a bit faster)
  const seatK = p.ov?.sit ? (p.ov.lie ? 0.7 : 0.82) : 1;
  if (sp < 0.4) loc *= seatK;
  // acceleration, braking and redirection: the kinetic-energy changes the legs produce (~0.29 would be 25%
  // muscle efficiency against a running cost of ~1 kcal/kg/km, in these units). Impulses from contact or
  // takeoffs (huge one-step changes) and the air are not the legs' doing.
  // What counts is the legs' OWN velocity change (contact shoves and collisions, which the rig reports in
  // c.ext, are taken out), as signed power smoothed over ~0.25 s: the speed wobble and side sway inside every
  // stride average out (they're part of the running cost already), sustained speeding up, slowing down and
  // turning remain.
  let accW = 0, brkW = 0, cutW = 0;
  const pv = c.pv || v, ex = c.ext || (c.ext = { x: 0, y: 0 });
  const ox = v.x - pv.x - ex.x, oy = v.y - pv.y - ex.y; ex.x = 0; ex.y = 0;
  c.pv = { x: v.x, y: v.y };
  const jump = Math.hypot(ox, oy) / h > 400;                              // (a takeoff push: not the stride's work)
  const kl = 1 - Math.exp(-h / 0.25);
  let pAl = 0, pPe = 0;
  if (grounded && !jump && sp > 0.3) {
    const hx = v.x / sp, hy = v.y / sp;
    pAl = (ox * hx + oy * hy) * sp / h; pPe = (ox * -hy + oy * hx) * sp / h;
  }
  c.pAl = (c.pAl || 0) + (pAl - (c.pAl || 0)) * kl; c.pPe = (c.pPe || 0) + (pPe - (c.pPe || 0)) * kl;
  if (c.pAl > 0) accW = c.pAl * h; else brkW = -c.pAl * h;
  cutW = Math.abs(c.pPe) * h;
  // Calibration (a deliberate gameplay simplification, docs/STAMINA.md): an accelerated-running estimate in
  // the style of di Prampero et al. (2005) gives ~0.15 here; the game's athletes stop and go more often
  // and harder than real players, so the coefficients are about half that - tuned so an average pro in a
  // real AI one-on-one is moderately tired after a few minutes, not gassed in one.
  const accD = COND.work * (0.07 * accW + 0.025 * brkW + 0.045 * cutW * K.sport) / cs / h;
  // what kinematics can't see: holding a low defensive stance (isometric), working the ball, boxing out,
  // hanging on the rim, the arm work of a dribble move
  let extra = 0;
  const def = input?.def && !p.ball && grounded;
  extra += COND.work * 0.07 * clamp((c.ctRate || 0) / 12, 0, 1) / Math.max(0.6, B.stability || 1) * K.sport;     // (leaning on a body)
  if (def) extra += COND.work * (0.1 * clamp(p.crouch, 0, 1) * K.sport + (input.def.boxOut ? 0.3 * K.sport : 0));
  if (p.ball && !p.move?.shot) extra += COND.work * (p.move?.dribble ? 0.14 * K.sport : 0.03);
  // defense the kinematics don't see: hands held up in a contest
  if (def && input.def.handsUp) extra += COND.work * 0.05 * K.sport;
  // shooting: the jump is counted with jumps; deep and hard shots ask for more leg drive and arm work
  let imp = 0, impKind = null, impC = 0;
  // a reach for the ball (arm and trunk; the lunge itself is in the kinematics)
  const dm = p.move && !p.move.shot && !p.move.dribble ? p.move : null;
  if (dm && dm !== c.lastDefMove && dm.name === 'swipe') { imp += COND.work * 0.18 * K.sport; c.upper = clamp(c.upper + 0.0015 * K.upperEnd, 0, 1); impKind = 'defense'; }
  c.lastDefMove = dm;
  if (p.move?.shot && p.move !== c.lastShot) {
    c.lastShot = p.move; const pl = p.move.plan || {};
    const Dft = pl.ctx?.D ?? pl.D ?? 15;
    imp += COND.work * (0.22 + 0.03 * Math.max(0, Dft - 18)); impKind = 'shot';
    c.upper = clamp(c.upper + 0.0015 * K.upperEnd, 0, 1);
  } else if (!p.move?.shot) c.lastShot = null;
  // contact (contact/body.js -> rig.contactHit / push): a real collision is an impulse the body absorbs; the
  // steady lean of two bodies pressed together (many tiny exchanges a second) is held, isometric work -
  // a rate with a ceiling, not a sum of collisions
  const stab = Math.max(0.6, B.stability || 1);
  if (c.ctHit > 0) {
    const ci = c.ctHit / stab; c.ctHit = 0;
    impC = COND.work * 0.12 * ci * K.sport; imp += impC;
    c.upper = clamp(c.upper + 0.0016 * ci * K.upperEnd, 0, 1); c.core = clamp(c.core + 0.0022 * ci * K.upperEnd, 0, 1);
  }
  c.ctRate = (c.ctRate || 0) * Math.exp(-h / 0.5) + (c.ctPush || 0) / 0.5; c.ctPush = 0;
  const lean = clamp(c.ctRate / 12, 0, 1) / stab;
  if (lean > 0.01) {
    c.upper = clamp(c.upper + 0.0004 * lean * h * K.upperEnd, 0, 1); c.core = clamp(c.core + 0.0007 * lean * h * K.upperEnd, 0, 1);
  }
  // a takeoff: the work of THIS jump for THIS body. Relative effort r = how close to what the legs can
  // give right now; near-maximal efforts cost disproportionately more (and fatigue the legs more)
  const air = !grounded && !p.hangState;
  if (air && !c.wasAir && p.vz > 2) {
    const hgt = (p.vz * p.vz) / (2 * G), r = clamp(p.vz / Math.max(1, p.d.jumpVel), 0, 1.2);
    const rep = clamp(c.recentJ, 0, 3);
    // (9.34 h: g*h at ~25% efficiency in these units; x0.55: a ~0.25 s burst with elastic return - a maximal
    // jump takes ~4-6% of an average store, near-maximal efforts disproportionately more)
    const E = COND.work * 0.55 * (9.34 * hgt / cs) * (1 + 0.6 * Math.pow(r, 4)) * K.sport * (1 + 0.18 * rep);
    imp += E;
    const pl = p.move?.plan;
    impKind = pl?.family === 'dunk' ? 'dunk' : p.move?.shot ? 'shot' : input?.def ? 'defense' : rebounding(p) ? 'rebound' : 'jump';
    c.legs = clamp(c.legs + 0.009 * (0.25 + 1.75 * r * r * r) * K.jumpEnd * (1 + 0.35 * rep) * COND.rate, 0, 1);
    c.recentJ += 1;
    const st = c.stats; st.jumps++; if (r > 0.9) st.maxJumps++; st.jumpPerf += p.d.jumpVel / Math.max(1, B.jumpVel);
    if (impKind === 'dunk') st.dunks++;
    c.load.jumps++; if (r > 0.9) c.load.maxJumps++;
    c.airVz = p.vz;
  }
  if (!air && c.wasAir && grounded) {
    // the landing: the legs absorb it (eccentric work)
    const impact = Math.abs(c.airVz) || 10;
    c.legs = clamp(c.legs + 0.003 * Math.pow(impact / 20, 2) * K.legEnd * (1.3 - 0.6 * (B.landing ?? 0.6)) * COND.rate, 0, 1);
  }
  c.wasAir = air;
  if (p.hangState) c.upper = clamp(c.upper + 0.02 * h * K.upperEnd * COND.rate, 0, 1);
  c.recentJ *= Math.exp(-h / 6);
  // overexertion: asking for more than the body can give right now - the trying itself is expensive
  const fresh = R * (B.sprintMul || 1.32);
  const wantDir = !!(input?.dir && (input.dir.x || input.dir.y));
  const reqTop = !wantDir ? 0 : input.speed != null ? Math.min(input.speed, fresh) : input.walk ? B.walkSpeed : input.sprint ? fresh : R;
  c.req = reqTop;
  c.strain = wantDir && reqTop > 0.8 * R ? clamp((reqTop - c.perf.vAvail) / reqTop, 0, 1) : 0;
  c.effort = clamp(reqTop / fresh, 0, 1);
  const overD = c.strain > 0.02 ? c.strain * (0.6 + 0.8 * c.effort) * (1 + c.exh) : 0;
  // the total (economy and terrain scale the movement parts; impulses arrive as energy)
  // Two kinds of demand, kept apart so nothing depends on the step length: a continuous rate (critical-speed
  // units) and impulses (critical-speed seconds: a jump, a shot, a collision) that land on the store at once.
  const Dc = (loc + extra) * K.econ + accD * K.econ * slopeK + overD;
  c.impRate = (c.impRate || 0) * Math.exp(-h / 2) + imp / 2;               // (recent explosive work, per second)
  const Dx = Dc + c.impRate, D = Dc;
  c.D = Dx;
  // -------- 2. the layers
  const rate = COND.rate, rrate = COND.recoveryRate;
  c.cap = clamp(1 - 0.45 * c.exh - 0.15 * c.legs * c.legs, 0.3, 1);
  const above = D - 1;
  if (imp > 0) c.imm -= imp / K.store * rate * (1 + 0.35 * c.exh);
  if (above > 0) c.imm -= above * h / K.store * rate * (1 + 0.35 * c.exh);
  else {
    const tau = K.tauImm * (1 + 1.1 * c.exh) * (0.6 + 0.9 * Math.pow(clamp(Dx, 0, 1), 2)) * (1 + 0.3 * env.heat) / rrate;
    c.imm += (c.cap - c.imm) * (1 - Math.exp(-h / tau)) * (c.imm < c.cap ? 1 : 0);
  }
  if (c.imm > c.cap) c.imm += (c.cap - c.imm) * (1 - Math.exp(-h / 6));        // (the ceiling falls; the bar follows, not instantly)
  c.imm = clamp(c.imm, 0, 1);
  // the heart follows the work with a lag; heat and depletion push it up
  const hrT = clamp(0.12 + 0.75 * (1 - Math.exp(-1.25 * Math.min(Dx, 3))) + 0.1 * c.exh + 0.07 * env.heat + 0.25 * Math.max(0, 0.35 - c.imm) + (1 - hydK) * 0.6, 0, 1);
  c.hr += (hrT - c.hr) * (1 - Math.exp(-h / (hrT > c.hr ? K.hrTau : K.hrTau * 1.8 / rrate)));
  // accumulated exhaustion: long stretches of hard work, digging into the store, and straining
  const dExh = (0.0018 * Math.pow(Math.max(0, c.hr - 0.55), 1.5) + (above > 0 ? 0.0011 * Math.min(above, 3) : 0) + 0.003 * c.strain) * K.exhRate * rate;
  c.exh += dExh * h + 0.0011 * imp * K.exhRate * rate;
  if (D < 0.6) c.exh -= c.exh * h / (K.exhRec * (D < 0.3 ? seatK : 2.5)) * rrate;
  // muscles: stops, cuts, sprint strides; fading over minutes, barely while still working
  c.legs += (1.1e-5 * (brkW + 0.6 * cutW + 0.25 * accW) * K.legEnd * K.sport + (gtype === 'sprint' || sp > 1.05 * R ? 0.00012 * h : 0) + (def ? 0.00035 * clamp(p.crouch, 0, 1) * h * K.legEnd : 0) + downhill * 0.0004 * h * sp / 10) * rate;
  if (c.strain > 0.05) c.legs += 0.0018 * c.strain * h * K.legEnd * rate;
  const mr = (Dx < 0.4 ? 1 : Dx < 0.8 ? 3 : 8) * K.muscRec / rrate;
  c.legs -= c.legs * h / mr; c.upper -= c.upper * h / mr; c.core -= c.core * h / mr;
  // the mind: hard work, distress and a demanding job (handling against pressure, guarding the ball)
  const focusLoad = (p.move?.dribble ? 0.00018 : 0) + (def && input.def.onBall ? 0.00015 : 0);
  c.mental += (0.00032 * c.hr * c.hr + 0.0022 * Math.max(0, 0.3 - c.imm) + focusLoad + 0.0012 * c.strain) * h * K.mental * rate;
  if (D < 0.35) c.mental -= c.mental * h / 260 * rrate;
  // breathing: what was just done (the depleted store, the heart), settling at the athlete's own rate
  const bT = clamp(0.05 + 0.62 * Math.max(0, c.hr - 0.15) / 0.75 + 0.6 * clamp(1 - c.imm / Math.max(0.3, c.cap), 0, 1) * c.cap + 0.12 * c.exh, 0, 1);
  c.breath += (bT - c.breath) * (1 - Math.exp(-h / (bT > c.breath ? 2.2 : K.calm * (1 + 0.8 * c.exh) / rrate)));
  // warm-up: moderate movement readies the body; long stillness (and cold) undo it
  if (Dx > 0.22 && Dx < 1.6) c.ready += (1 - c.ready) * h / (K.warm * (1 + 0.8 * env.cold));
  else if (D < 0.15) c.ready -= (c.ready - 0.5) * h / (900 / (1 + 2 * env.cold));
  // hydration: sweat over a long time (a 3% body-mass loss = 0). Basketball sweat rates are commonly
  // reported around 1-2.5 L/h; here ~0.3 L/h at rest to ~2 L/h going hard in the heat (approximation)
  if (COND.hydration) { const L = (0.3 + 1.4 * Math.pow(Math.max(0, Math.min(Dx, 2) - 0.1), 0.8)) * (0.7 + 0.6 * env.heat); c.hyd -= L / 3600 * h / (0.03 * (p.ath.attrs.weightLb || 205) * 0.4536) * rate; }
  // (never an invalid value: a NaN from anywhere is caught here and logged once, not spread through the body)
  for (const k of ['imm', 'legs', 'upper', 'core', 'exh', 'mental', 'breath', 'hr', 'ready', 'hyd']) {
    if (!Number.isFinite(c[k])) { if (!c.badLogged) { c.badLogged = true; console.warn('condition: invalid', k, 'reset', p.name); } c[k] = k === 'imm' || k === 'ready' || k === 'hyd' ? 1 : 0; }
    c[k] = clamp(c[k], 0, 1);
  }
  // -------- 3. performance, body language, bookkeeping
  updatePerf(p, c, K, cs);
  bodyLook(p, c, h);
  bands(p, c, h, sp, input);
  bookkeep(p, c, h, sp, Dc, imp, impC, impKind, accD * K.econ * slopeK, overD, input, def, cutW / h, accW / h);
  if (c.t - c.modT > 0.12) applyMods(p, c, K);
  // the old view (p.fatigue: the HUD, talk, call-outs, the AI's self-model), kept current
  if (c.t - (c.viewT ?? -9) > 0.1) { c.viewT = c.t; const lv = legsView(p); p.fatigue = Object.assign(p.fatigue || {}, lv, { level: lv.f }); }
}

function rebounding(p) { const m = p.world?.matchOf?.(p); const st = m?.poss?.state; return st === 'shot' || st === 'rebound'; }

// ------------------------------------------------------------ what the body can give right now
// Fresh bodies get everything (every effect is exactly zero until fatigue is real: a mildly tired player
// stays fully functional). Different abilities fade at different rates from different layers.
function updatePerf(p, c, K, cs = K.cs) {
  const B = p.ath.base, R = B.runSpeed, fresh = R * (B.sprintMul || 1.32), e = COND.effects, tol = K.tol;
  // power from the store: full while there's a reserve, falling to the sustainable pace as it empties
  const g = sstep(0.02, 0.6, c.imm), lack = (1 - g) * e;
  const legsT = Math.pow(c.legs, 1.5) * tol * e, exhT = Math.pow(c.exh, 1.5) * tol * e;
  const vSus = Math.min(fresh, cs / (K.econ || 1));
  const vTop = vSus + (fresh - vSus) * (1 - lack);
  const vAvail = Math.max(0.55 * vSus, vTop * (1 - 0.18 * legsT) * (1 - 0.1 * exhT));
  const P = c.perf;
  P.g = g; P.vSus = vSus; P.vTop = fresh; P.vAvail = vAvail >= fresh * 0.999 ? Infinity : vAvail;
  P.jumpK = (1 - 0.08 * Math.pow(c.legs, 1.3) * tol * e) * (1 - 0.05 * lack) * (1 - 0.03 * c.exh * e) * (0.985 + 0.015 * sstep(0.4, 0.9, c.ready));
  P.accelK = (1 - 0.14 * lack - 0.08 * legsT - 0.04 * c.exh * e) * (0.97 + 0.03 * sstep(0.4, 0.9, c.ready));
  P.focus = 1 - 0.3 * Math.pow(c.mental, 1.5) * e;
  P.risk = COND.risk ? clamp(0.6 * Math.pow(c.legs, 2) + 0.3 * c.strain + 0.25 * Math.max(0, 0.5 - c.ready) + 0.2 * c.exh * c.exh, 0, 1) : 0;
}

// the effective capabilities through the athlete's modifier slot ('fatigue'): everything that reads p.d
// (dunk reach, the AI's self-model, the shot's jump, the defense's slide) sees the same tired body.
// Rebuilt at most ~8 times a simulated second and only when something moved by a visible amount.
function applyMods(p, c, K, force = false) {
  c.modT = c.t;
  const P = c.perf, e = COND.effects, tol = K.tol, lack = (1 - P.g) * e, legsT = Math.pow(c.legs, 1.2) * tol * e;
  const q = (x) => Math.round(x * 250) / 250;
  const m = {
    accel: q(P.accelK), decel: q(1 - 0.06 * legsT - 0.04 * lack), cut: q(1 - 0.08 * legsT - 0.04 * lack),
    jumpVel: q(P.jumpK), jumpOne: q(P.jumpK), slideMul: q(1 - 0.1 * legsT - 0.07 * lack), backpedalMul: q(1 - 0.08 * legsT - 0.05 * lack),
    'def.stanceDrop': q(1 - 0.5 * clamp(c.look.tired - 0.15, 0, 1) * e), 'def.closeout': q(1 - 0.06 * lack - 0.05 * legsT),
    stability: q(1 - 0.06 * legsT - 0.08 * c.core * tol * e - 0.04 * c.exh * e), 'ct.mass': q(1 - 0.05 * c.core * e - 0.04 * c.upper * e),
    reactionTime: q(1 + 0.15 * Math.pow(c.mental, 1.5) * e), 'def.lag': q(1 + 0.15 * Math.pow(c.mental, 1.5) * e),
    moveSpeed: q(1 - 0.06 * lack - 0.05 * legsT), plainPrecision: q(1 + 0.3 * Math.pow(0.5 * c.mental + 0.5 * c.legs * (1 - P.g * 0.5), 2) * tol * e),
    landing: q(1 - 0.15 * P.risk * e), recover: q(1 - 0.08 * legsT - 0.06 * c.mental * e),
  };
  // the hands with the ball (realism-04): slower hands, looser placement, a weaker weak hand, less speed the
  // dribble can be kept at, a slower and flatter push-off out of every move. Skill stays: the move is still
  // known, it just comes out slower and looser. (Every factor is exactly 1 when fresh.)
  const hk = 1 - 0.06 * Math.pow(c.upper, 1.2) * tol * e - 0.05 * Math.pow(c.mental, 1.5) * e - 0.03 * lack;
  const mp = 1 + 0.3 * Math.pow(0.5 * c.mental + 0.5 * c.legs * (1 - P.g * 0.5), 2) * tol * e;
  Object.assign(m, {
    // (handSpeed itself also carries the ball through the shooting motion - shots have their own fatigue, shotFatigue -
    // so it's the hands WORKING the ball that slow: live handling)
    handSpeedLive: q(hk), lossPatience: q(1 - 0.1 * Math.pow(c.mental, 1.5) * e),
    weakK: q(1 + 0.15 * Math.pow(0.5 * c.mental + 0.5 * c.legs, 2) * tol * e),
    moveControlSpeed: q(1 - 0.06 * legsT - 0.04 * lack), dribbleControlSpeed: q(1 - 0.06 * legsT - 0.04 * lack),
  });
  for (const n of MOVE_NAMES) { m[`mv.${n}.tempo`] = q(1 + 0.1 * legsT + 0.05 * lack); m[`mv.${n}.precision`] = q(mp); m[`mv.${n}.exit`] = q(1 - 0.12 * legsT - 0.06 * lack); }
  const key = Object.values(m).join(',');
  if (!force && key === c.modKey) return;
  c.modKey = key;
  if (Object.values(m).every((x) => x === 1)) { p.ath.removeMod('fatigue'); return; }
  const caps = {}; for (const [k, x] of Object.entries(m)) if (x !== 1) caps[k] = { mul: x };
  p.ath.addMod({ id: 'fatigue', source: 'condition', caps });
}

// ------------------------------------------------------------ how it looks
// One continuous visual fatigue value (fast parts: breath; slow parts: legs, exhaustion), smoothed, then
// six named stages with hysteresis so nobody flickers between tired and fresh at a boundary.
function visual(c) { return clamp(0.48 * c.breath + 0.4 * Math.pow(c.exh, 0.85) + 0.22 * c.legs + 0.25 * Math.pow(1 - c.imm, 2) * c.breath + 0.1 * c.mental, 0, 1); }
function bodyLook(p, c, h) {
  const L = c.look, V = visual(c);
  L.V = V;
  L.tired += (V - L.tired) * (1 - Math.exp(-h / (V > L.tired ? 1.2 : 2.6)));
  // stage (hysteresis). Being out of breath after one long possession can look heavy; severe needs real
  // accumulated fatigue (exhaustion or dead legs) and extreme needs deep overexertion
  let s = L.stage;
  while (s < 5 && L.tired > STAGE_AT[s] + 0.025 && (s < 3 || (s === 3 ? c.exh > 0.22 || c.legs > 0.55 : c.exh > 0.5))) s++;
  while (s > 0 && L.tired < STAGE_AT[s - 1] - 0.025) s--;
  L.stage = s;
  // personality: a stoic, tough body hides some of it (never the breathing)
  const P = p.d.persona || {};
  L.mask = 0.45 * (1 - (P.expressive ?? 0.35)) * (p.d.cond?.tough ?? 0.6);
  // (every effect is exactly zero for a fresh body: the resting breath keeps the rig's old rhythm, 23 a
  // minute, and posture only starts to change once fatigue is real)
  const T = clamp((L.tired * (1 - L.mask) - 0.12) / 0.88, 0, 1), xb = Math.max(0, c.breath - 0.1);
  L.breathHz = 2.4 / (2 * Math.PI) + 0.55 * xb;            // ~23 to ~50 breaths a minute
  L.phase = (L.phase + h * (L.breathHz * 2 * Math.PI - 2.4)) % (2 * Math.PI);   // (an offset on the rig's own clock)
  L.breathAmp = 0.03 + 0.065 * xb;
  L.shoulders = sstep(0.1, 0.4, c.breath);                 // the shoulders join in once breathing is heavy
  L.lean = 0.42 * Math.pow(T, 1.6);                        // forward lean (ft at the shoulders)
  L.drop = 0.1 * T;                                        // shoulders lowered
  L.nod = 0.28 * Math.pow(T, 1.4);                          // head down
  L.liftK = 1 - 0.38 * Math.pow(clamp(c.legs * 0.7 + T * 0.3 - 0.05, 0, 1), 1.2);   // heavy legs: lower knee lift
  L.armK = 1 - 0.3 * T;
  L.strain += (c.strain - L.strain) * (1 - Math.exp(-h / 0.3));
}

// the movement-intensity band (with a short dwell so a speed hovering at a boundary doesn't flicker)
function bandOf(p, c, sp) {
  const B = p.ath.base, R = B.runSpeed, W = B.walkSpeed || 4.7, fresh = R * (B.sprintMul || 1.32);
  if (sp < 0.4) return 1;
  if (sp < 0.75 * W) return 2;
  if (sp < 1.05 * W) return 3;
  if (sp < 0.408 * R) return 4;
  if (sp < 0.6 * R) return 5;
  if (sp < 0.801 * R) return 6;
  if (sp < 1.114 * R) return c.strain > 0.15 && c.effort > 0.9 ? 10 : 7;
  if (sp < 0.96 * fresh) return c.strain > 0.15 ? 10 : 8;
  return 9;
}
function bands(p, c, h, sp, input) {
  const raw = bandOf(p, c, sp);
  if (raw !== c.bandRaw) { c.bandRaw = raw; c.bandT = 0; } else c.bandT += h;
  if (c.bandT > 0.2 || Math.abs(raw - c.band) > 2) c.band = raw;
  void input;
}
// what the input asked for (for the dev tools)
export function requestedBand(p) {
  const c = condOf(p), B = p.ath.base;
  return c.req <= 0 ? 1 : c.req <= (B.walkSpeed || 4.7) * 1.05 ? 3 : c.req < 0.801 * B.runSpeed ? 6 : c.req <= B.runSpeed * 1.01 ? 7 : 9;
}

// ------------------------------------------------------------ telemetry (all from the simulation itself)
function bookkeep(p, c, h, sp, D, imp, impC, impKind, accEn, overD, input, def, cutRate, accRate) {
  const st = c.stats, B = p.ath.base, R = B.runSpeed;
  const step = sp * h;
  if (sp < (B.walkSpeed || 4.7) * 1.1) st.dist.walk += step; else if (sp < 0.801 * R) st.dist.jog += step; else if (sp < 1.114 * R) st.dist.run += step; else st.dist.sprint += step;
  st.bandT[c.band] += h;
  if (sp > st.maxSpeed) st.maxSpeed = sp;
  if (c.band >= 8 && !c._inSprint) { c._inSprint = true; st.sprints++; c.load.sprints++; } else if (c.band <= 6) c._inSprint = false;
  if (D + (c.impRate || 0) > 0.3) st.active += h; else st.rest += h;
  // the activity this energy goes to (counted ONCE: the label never adds energy)
  const act = def ? 'defense' : p.ball ? 'dribble' : sp > 0.95 * R ? 'transition' : 'move';
  c.act = def ? (input.def.boxOut ? 'boxing out' : 'defending') : p.ball ? (p.move?.dribble ? 'dribble move' : 'dribbling') : !p.grounded ? 'in the air' : sp > 0.95 * R ? 'running hard' : sp > 1 ? 'moving' : 'resting';
  const cont = Math.max(0, D - accEn - overD) * h;
  st.energy[act] += cont; st.energy.accel += accEn * h; st.energy.over += overD * h;
  if (impC > 0) st.energy.contact += impC;
  if (imp - impC > 0) st.energy[impKind || 'move'] = (st.energy[impKind || 'move'] || 0) + imp - impC;
  // (leaning on a body: its isometric share of the continuous demand, reported as contact)
  const leanD = 0.07 * clamp((c.ctRate || 0) / 12, 0, 1) / Math.max(0.6, B.stability || 1) * (p.d.cond?.sport || 1) * (p.d.cond?.econ || 1) * h;
  if (leanD > 0) { st.energy.contact += leanD; st.energy[act] -= Math.min(st.energy[act], leanD); }
  st.total += D * h + imp;
  // explosive events: hard accelerations and cuts (crossing a threshold, counted once each)
  // (a burst: the legs' propulsive power, a*v, above ~60% of what an average athlete makes at mid speed)
  if (accRate > 160 && !c._inAcc) { c._inAcc = true; st.accels++; } else if (accRate < 60) c._inAcc = false;
  if (cutRate > 260 && !c._inCut) { c._inCut = true; st.cuts++; c.load.cuts++; } else if (cutRate < 90) c._inCut = false;
  st.stageT[c.look.stage] += h;
  if (c.strain > 0.05) st.overT += h;
  st.peak.exh = Math.max(st.peak.exh, c.exh); st.peak.legs = Math.max(st.peak.legs, c.legs); st.peak.tired = Math.max(st.peak.tired, c.look.tired);
  const perfNow = (c.perf.vAvail === Infinity ? 1 : c.perf.vAvail / c.perf.vTop) * 0.5 + c.perf.jumpK * 0.3 + c.perf.accelK * 0.2;
  st.perfSum += perfNow * h; st.perfN += h;
  // recovery time after intense activity: from breathing hard (>0.6) to settled (<0.3)
  if (c.breath > 0.6 && st.recovFrom == null) st.recovFrom = c.t;
  if (st.recovFrom != null && c.breath < 0.3) { st.recov.push(+(c.t - st.recovFrom).toFixed(1)); if (st.recov.length > 20) st.recov.shift(); st.recovFrom = null; }
  // dunks that went in
  const rec = p.sc?.log?.[p.sc.log.length - 1];
  if (rec && rec !== c.lastRec && rec.outcome) { c.lastRec = rec; if (rec.cat === 'dunk' && rec.outcome.made) st.dunksMade++; }
  // training load (a foundation for future development systems: nothing adapts yet)
  const L = c.load;
  if (c.hr > 0.6) L.aerobicMin += h / 60;
  if (D > 1.2) L.hardMin += h / 60;
  if (p.ball || def) L.bballMin += h / 60;
  // the "why" history: a sample every quarter second (60 s kept) for the inspector's graph
  c.histT += h;
  if (c.histT >= 0.25) {
    c.histT = 0;
    c.hist.push([+c.imm.toFixed(3), +c.cap.toFixed(3), +c.legs.toFixed(3), +c.exh.toFixed(3), +c.breath.toFixed(3), +Math.min(3, c.D).toFixed(2), +(perfNow).toFixed(3)]);
    if (c.hist.length > 240) c.hist.shift();
  }
}

// ------------------------------------------------------------ readers for every other system
// a contact absorbed or produced (contact/body.js through the rig): its size, in velocity change
export function conditionContact(p, dv, dvx = 0, dvy = 0) { const c = p.cond; if (!c) return; dv = Math.abs(dv); if (dv > 1.5) c.ctHit += dv; else c.ctPush += dv; const e = c.ext || (c.ext = { x: 0, y: 0 }); e.x += dvx; e.y += dvy; }

// how tired, for the HUD and the old callers: `energy` is what's in the legs now, `cap` the ceiling
// accumulated fatigue leaves it (the bar refills to the cap, not to the top)
export function legsView(p) {
  const c = p.cond; if (!c) return { energy: 1, cap: 1, f: 0, stage: 0 };
  const energy = clamp(0.62 * c.imm + 0.38 * (1 - c.exh) * (1 - 0.5 * c.legs), 0, 1);
  const cap = clamp(0.62 * c.cap + 0.38 * (1 - c.exh) * (1 - 0.5 * c.legs), 0, 1);
  return { energy, cap, f: clamp(1 - energy, 0, 1), stage: c.look.stage };
}

// the shot (shoot/accuracy.js): a looser release - lower-body force first (and from deep), then
// rhythm/consistency (mind, arms). Elite, consistent shooters and the fatigue-tolerant lose least.
// Open shots stay makeable: a severely exhausted shooter's error grows ~30-40%, a mildly tired one's ~1-3%.
export function shotFatigue(p, cat, D) {
  const c = p.cond; if (!c || !COND.effects) return null;
  const K = p.d.cond, cons = 1.15 - 0.3 * (p.ath.attrs.shotConsistency ?? 60) / 99, tol = (K?.tol ?? 1) * cons * COND.effects;
  const distK = cat === 'three' || cat === 'deep' ? 1.6 : cat === 'mid' ? 1.1 : cat === 'layup' ? 0.6 : 0.8;
  const legs = c.legs, lack = 1 - (c.perf.g ?? 1);
  const s = tol * (distK * (0.11 * legs * legs + 0.14 * lack * lack) + 0.08 * Math.pow(c.mental, 2) + 0.06 * c.upper * c.upper + 0.05 * c.exh * c.exh);
  if (s < 0.015) return null;
  const biasS = D > 15 ? -0.008 * (0.6 * legs + 0.4 * lack) * Math.min(1.5, D / 22) * tol : 0;
  return { mul: 1 + s, biasS, cause: `tired ${legs > lack ? 'legs' : 'lungs'}` };
}

// one summary for the AI and the future team intelligence (substitutions, assignments, pace): what this
// body can do right now and what it needs. Every value comes from the simulation above.
export function conditionReport(p) {
  const c = condOf(p), P = c.perf, B = p.ath?.base || p.d;
  const speedPct = P.vAvail === Infinity ? 1 : P.vAvail / P.vTop;
  return {
    stage: STAGES[c.look.stage], tired: c.look.tired, imm: c.imm, cap: c.cap, legs: c.legs, upper: c.upper, core: c.core, exh: c.exh, mental: c.mental, breath: c.breath, hr: c.hr, ready: c.ready, hyd: c.hyd,
    topSpeed: P.vAvail === Infinity ? P.vTop : P.vAvail, speedPct, jumpPct: P.jumpK, accelPct: P.accelK, focus: P.focus,
    sustainable: P.vSus, canBurst: P.g > 0.6, canMaxJump: P.jumpK > 0.95 && c.imm > 0.25,
    needsRest: c.look.stage >= 3 || c.exh > 0.55, wantsSub: c.look.stage >= 4 || (c.exh > 0.6 && (p.d.cond?.iq ?? 0.6) > 0.5),
    canPressure: P.g > 0.5 && c.legs < 0.5, effective: speedPct * 0.5 + P.jumpK * 0.3 + P.accelK * 0.2, maxJumpFt: Math.pow((B.jumpVel || 14) * P.jumpK, 2) / (2 * G),
  };
}

// why is this athlete tired (or not): plain-language causes for the inspector
export function conditionWhy(p) {
  const c = condOf(p), K = p.d.cond || {}, st = c.stats, out = [];
  const E = st.energy, tot = Math.max(1e-6, st.total);
  const top = Object.entries(E).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, v]) => v > 0.02 * tot).map(([k, v]) => `${k} ${Math.round(100 * v / tot)}%`);
  if (top.length) out.push('energy went to: ' + top.join(', '));
  if (K.cs) out.push(`engine: holds ${K.cs.toFixed(1)} ft/s (critical speed), store ${K.store.toFixed(0)} s, refill ${K.tauImm.toFixed(0)} s`);
  if (K.econ > 1.05) out.push(`inefficient movement (x${K.econ.toFixed(2)} cost)`);
  if (K.sport > 1.05) out.push(`unused to basketball movement (x${K.sport.toFixed(2)} on slides, cuts, jumps)`);
  if (c.strain > 0.05) out.push(`overexerting: asking ${c.req.toFixed(1)} ft/s, body gives ${(c.perf.vAvail === Infinity ? c.req : c.perf.vAvail).toFixed(1)}`);
  if (c.exh > 0.25) out.push(`accumulated exhaustion ${(c.exh * 100).toFixed(0)}% caps the bar at ${(c.cap * 100).toFixed(0)}%`);
  if (c.legs > 0.25) out.push(`heavy legs ${(c.legs * 100).toFixed(0)}% (${st.jumps} jumps, ${st.maxJumps} near-max)`);
  if (c.env.heat > 0.6) out.push(`heat ${c.env.tempC.toFixed(0)}C, humidity ${(c.env.hum * 100).toFixed(0)}%`);
  if (c.hyd < 0.75) out.push(`dehydrating (${(c.hyd * 100).toFixed(0)}%)`);
  if (c.ready < 0.6) out.push('not warmed up yet');
  return out;
}
