// Body language: short gestures layered on the arms and head - never the legs, never the ball, never
// instead of something the athlete is doing. A move, a sprint, the ball in the hands, leaving the floor
// or going down ends a gesture at once (it's dropped, not finished), so it can't cost a step or a frame
// of anything that matters (flashy handoff 19/20: interruptible, after the landing, no added latency).
//   flex    both arms curled up beside the head          roar   both arms up and out
//   point   one arm out at the opponent (or the crowd)   fist   a fist pump
//   shrug   palms out low ("too easy" / "what?")         clap   hands together in front (getting going)
//   hips    hands on the hips (frustrated)               head   hands on the head (disbelief)
//   down    head down, arms hanging (embarrassed)        stare  just looking at them (head only)
// Taunts:
//   lookAt   staring and pointing down at a fallen player   shush    a finger to the lips
//   wave     bye-bye                                        tooSmall a hand patting down at waist height
//   cantSee  a hand waved across the face                   shimmy   shoulders and arms shaking
//   brush    brushing off a shoulder                        yap      a hand flapping like a mouth at them
//   mockCry  fists rubbing the eyes                         phone    a hand to the ear ("call somebody")
//   goggles  rings at the eyes, elbows out (a three)        chefKiss fingers kissed, then sprung away
//   holdPose the shooting follow-through, held high
// Reactions:
//   facepalm a hand over the face, head down                laugh    doubled over a little, shoulders bouncing
//   thumbsUp                                                salute
//   what     arms wide, palms up ("what?!")                 calmDown both palms patting the air down
//   yawn     a hand over the mouth, head back, a stretch    pointUp  pointing to the sky
//   dap      a hand out to someone; two athletes both in a dap within reach slap hands in the middle
// Screams (the body; the words - "I'M HIMMM", "AUUUGHH" - are the speech bubble's job):
//   screamHype  the most-muscular crunch, chin up         screamAnger hunched, fists shaking at the chest
//   screamSky   head back at the sky, arms flung down     andOne      flexed down, leaning in
// Hype: chestPound gorilla kissBicep raiseRoof crowdUp cupEar bowArrow dab crown belt popJersey iceVeins
//   nightNight shotMime pumpUp moneyRain cook scoreboard heartHands blowKiss bow micDrop dustHands hotHand
//   fanSelf tapWatch tapHead airplane
// More taunts: fingerWag comeOn talkHand waveOff zipLips watching loser chicken travel pointFloor slowClap
//   armsCross nails pointBack
// Anger: punchPalm swat pullHair shakeFist
// More reactions: coverFace coverMouth handsUp pray handHeart headShake nodYes scratchHead chinStroke
//   wipeSweat shakeOut rubHands timeout peace stretch
// Two people (like dap): highFive (overhead) fistBump (chest)
// GESTURE_GROUPS lists them by what they say (scream, hype, taunt, angry, down, respect...).
// `at` is a point or an athlete (anything with a pos): the gesture tracks a moving athlete.
// Who does what, and how often, comes from the personality (game/highlights.js): this file only knows
// how each one looks.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const GESTURES = {
  flex: 1.1, roar: 1.0, point: 1.0, fist: 0.8, shrug: 1.0, clap: 0.9, hips: 1.7, head: 1.3, down: 1.5, stare: 1.3, knees: 2.2,
  lookAt: 1.6, shush: 1.3, wave: 1.2, tooSmall: 1.3, cantSee: 1.4, shimmy: 1.2, brush: 1.3, yap: 1.4, mockCry: 1.6, phone: 1.5, goggles: 1.4, chefKiss: 1.2, holdPose: 1.6,
  facepalm: 1.5, laugh: 1.6, thumbsUp: 1.0, salute: 1.2, what: 1.2, calmDown: 1.5, yawn: 1.8, pointUp: 1.3, dap: 1.8,
  screamHype: 1.7, screamAnger: 1.6, screamSky: 1.7, andOne: 1.4,
  chestPound: 1.3, gorilla: 1.3, kissBicep: 1.6, raiseRoof: 1.4, crowdUp: 1.8, cupEar: 1.6, bowArrow: 1.6, dab: 0.9, crown: 1.5, belt: 1.5,
  popJersey: 1.2, iceVeins: 1.6, nightNight: 1.6, shotMime: 1.5, pumpUp: 1.2, moneyRain: 1.6, cook: 1.6, scoreboard: 1.3, heartHands: 1.4,
  blowKiss: 1.3, bow: 1.6, micDrop: 1.6, dustHands: 1.1, hotHand: 1.5, fanSelf: 1.3, tapWatch: 1.5, tapHead: 1.2, airplane: 1.8,
  fingerWag: 1.3, comeOn: 1.3, talkHand: 1.4, waveOff: 1.2, zipLips: 1.4, watching: 1.5, loser: 1.4, chicken: 1.4, travel: 1.2,
  pointFloor: 1.3, slowClap: 1.8, armsCross: 2.0, nails: 1.8, pointBack: 1.3,
  punchPalm: 1.3, swat: 0.9, pullHair: 1.5, shakeFist: 1.3,
  coverFace: 1.6, coverMouth: 1.4, handsUp: 1.3, pray: 1.4, handHeart: 1.5, headShake: 1.1, nodYes: 1.0, scratchHead: 1.4, chinStroke: 1.8,
  wipeSweat: 1.2, shakeOut: 1.3, rubHands: 1.3, timeout: 1.3, peace: 1.3, stretch: 1.8, highFive: 1.8, fistBump: 1.8,
  // the expression framework's built-out moves (expr/physical.js): helping a fallen player up, standing over
  // them, a chest bump, slapping the floor in a stance, spinning the ball on a finger, shorts, headband, a shoe,
  // sitting down on the court
  helpUp: 2.6, standOver: 1.9, chestBump: 1.5, slapFloor: 1.4, ballSpin: 2.6, shortsTug: 1.0, headbandFix: 1.1, tieShoe: 3.4, sitDown: 5,
  // recovering from exertion (athlete/rest.js picks them from the body's condition, the person and the moment):
  // hands on the hips catching the breath, bent over with the hands on the thighs, a brief crouch, flat out on the back
  catchBreath: 2.6, bendOver: 2.8, crouchRest: 2.6, flatOut: 9,
};
// whole-body moves done standing still: any step, or wanting to move, ends them
export const STILL = new Set(['knees', 'tieShoe', 'sitDown', 'slapFloor', 'helpUp', 'standOver', 'bendOver', 'crouchRest', 'flatOut']);
// moves done with the ball in the hands (the rest drop the moment the ball is there)
const WITH_BALL = new Set(['ballSpin']);
// ...and ones done either way (on the phone - main.js sets it while the menu is open: not in GESTURES, so
// nothing picks it as an expression)
const EITHER = new Set(['texting']);
// The same kinds by what they say, for whoever picks one (a kind may sit in more than one list).
export const GESTURE_GROUPS = {
  scream: ['screamHype', 'screamAnger', 'screamSky', 'andOne', 'roar'],
  hype: ['flex', 'roar', 'fist', 'chestPound', 'gorilla', 'kissBicep', 'raiseRoof', 'crowdUp', 'cupEar', 'popJersey', 'pumpUp', 'pointUp', 'scoreboard', 'airplane', 'crown', 'belt', 'dab', 'bowArrow', 'shotMime', 'holdPose', 'goggles', 'iceVeins', 'nightNight', 'moneyRain', 'cook', 'hotHand', 'fanSelf', 'tapWatch', 'pointBack', 'blowKiss', 'bow', 'micDrop', 'heartHands'],
  taunt: ['point', 'stare', 'shrug', 'lookAt', 'shush', 'wave', 'tooSmall', 'cantSee', 'shimmy', 'brush', 'yap', 'mockCry', 'phone', 'goggles', 'chefKiss', 'holdPose', 'fingerWag', 'comeOn', 'talkHand', 'waveOff', 'zipLips', 'watching', 'loser', 'chicken', 'travel', 'pointFloor', 'slowClap', 'armsCross', 'nails', 'dustHands', 'tapHead', 'laugh', 'yawn', 'stretch', 'calmDown'],
  angry: ['screamAnger', 'screamSky', 'punchPalm', 'swat', 'pullHair', 'shakeFist', 'hips', 'what'],
  down: ['down', 'head', 'facepalm', 'coverFace', 'headShake', 'knees'],
  shocked: ['head', 'coverMouth', 'what', 'handsUp'],
  respect: ['clap', 'thumbsUp', 'salute', 'pray', 'handHeart', 'nodYes', 'peace', 'heartHands'],
  innocent: ['handsUp', 'what', 'shrug', 'timeout'],
  thinking: ['scratchHead', 'chinStroke', 'tapHead', 'rubHands'],
  tired: ['knees', 'wipeSweat', 'shakeOut', 'stretch', 'yawn'],
  pair: ['dap', 'highFive', 'fistBump', 'chestBump'],
  care: ['helpUp'],
  ritual: ['slapFloor', 'shortsTug', 'headbandFix', 'tieShoe', 'shakeOut', 'rubHands'],
  ball: ['ballSpin'],
  rest: ['sitDown', 'knees', 'stretch'],
  over: ['standOver', 'lookAt'],
};
// two-person gestures: a partner is the athlete at `at` (or, given a point, whoever's nearest) with the
// same gesture of its own going, within reach. `up`: where the hands meet (chest or overhead).
const PAIR_REACH = 4.5;
const PAIRS = { dap: { up: 'chest', dz: 0.3 }, fistBump: { up: 'chest', dz: 0.1 }, highFive: { up: 'high', dz: 0 }, chestBump: { up: 'chest', dz: 0 } };
function pairPartner(p, g) {
  const cand = g.at?.pos ? [g.at] : p.sc?.env?.athletes || [];
  let best = null, bd = PAIR_REACH;
  for (const q of cand) {
    if (q === p || q.gesture?.kind !== g.kind || q.gesture.t < 0 || !q.J?.sh) continue;
    const dd = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    if (dd < bd) { bd = dd; best = q; }
  }
  return best;
}

export function startGesture(p, kind, { at = null, delay = 0 } = {}) {
  if (!GESTURES[kind] || p.gesture) return false;
  const ex = p.d.persona?.expressive ?? 0.35;
  p.gesture = { kind, t: -delay, dur: GESTURES[kind] * (0.75 + 0.5 * ex), at };
  return true;
}

// called by the rig once its own pose for this frame is known; returns the overlay to use
// head-only micro expressions (expr/expressive.js HEAD): a nod, a head shake, a stare, a glance at the sky.
// The head alone, so they are fine during live play and with the ball; they never move the arms, and
// they never take the head from gameplay (only where nothing else is pointing it). Gone after `dur`.
export const MICRO = { nod: 0.6, shake: 0.7, stareDown: 1.0, glanceSky: 0.8, chinUp: 0.8, headDrop: 0.9, tilt: 0.7, lookAway: 0.8, scan: 1.2 };
export function startMicro(p, kind, { at = null } = {}) {
  if (!MICRO[kind]) return false;
  p.micro = { kind, t: 0, dur: MICRO[kind], at };
  return true;
}
function microOverlay(p, ov, dt) {
  const m = p.micro; m.t += dt;
  if (m.t > m.dur || p.down) { p.micro = null; return ov; }
  const u = m.t / m.dur, env = Math.sin(Math.PI * Math.min(1, u));
  const at = m.at?.pos || m.at, toAt = at ? Math.atan2(at.y - p.pos.y, at.x - p.pos.x) : null;
  const ta = p.torsoAng ?? p.facing ?? 0;
  let nod = null, headAbs = null;
  switch (m.kind) {
    case 'nod': nod = 0.28 * Math.max(0, Math.sin(u * Math.PI * 2)) * env; break;
    case 'shake': headAbs = ta + 0.35 * Math.sin(u * Math.PI * 4) * env; break;
    case 'stareDown': if (toAt != null) headAbs = toAt; nod = 0.06 * env; break;
    case 'glanceSky': nod = -0.38 * env; break;
    case 'chinUp': nod = -0.22 * env; break;
    case 'headDrop': nod = 0.36 * env; break;
    case 'tilt': nod = 0.12 * env; if (toAt != null) headAbs = toAt; break;
    case 'lookAway': if (toAt != null) headAbs = toAt + Math.PI * 0.6; break;
    case 'scan': headAbs = ta + 0.9 * Math.sin(u * Math.PI * 2); break;
  }
  const res = { ...ov };
  if (headAbs != null && ov.headAbs == null) res.headAbs = headAbs;
  if (nod != null && ov.nod == null) res.nod = nod;
  return res;
}

// how the body is carried between plays (expr/expressive.js POSTURE): 'strut' - chest out, chin up, a little
// back; 'slump' - head down, shoulders forward. Head and torso only, while walking or standing; a sprint, a
// move or leaving the floor ends it (the director sets it only between plays)
export function startPosture(p, kind, dur = 4) { if (kind !== 'strut' && kind !== 'slump') return false; p.posture = { kind, t: 0, dur }; return true; }
function postureOverlay(p, ov, input, dt) {
  const q = p.posture; q.t += dt;
  if (q.t > q.dur || p.down || !p.grounded || p.move || input?.sprint) { p.posture = null; return ov; }
  const env = smooth(Math.min(q.t / 0.4, (q.dur - q.t) / 0.5));
  const res = { ...ov };
  if (q.kind === 'strut') { if (ov.nod == null) res.nod = -0.12 * env; if (!ov.lean) res.lean = { f: -0.08 * env, r: 0.03 * Math.sin(p.time * 3) * env }; if (!ov.shrug) res.shrug = { [-1]: -0.1 * env, 1: -0.1 * env }; }
  else { if (ov.nod == null) res.nod = 0.3 * env; if (!ov.lean) res.lean = { f: 0.12 * env, r: 0 }; if (!ov.shrug) res.shrug = { [-1]: 0.25 * env, 1: 0.25 * env }; }
  return res;
}

export function gestureOverlay(p, ov, input, dt) {
  if (p.micro) ov = microOverlay(p, ov, dt);
  if (p.posture && !p.gesture) ov = postureOverlay(p, ov, input, dt);
  const g = p.gesture;
  // (a lingering feeling shows in the head when nothing else is going on: embarrassed, it hangs a little)
  if (!g) {
    const emb = p.mood?.embarrassment || 0;
    if (emb > 0.3 && !p.ball && !input?.def && !p.move && Math.hypot(p.vel.x, p.vel.y) < 9 && ov.nod == null) return { ...ov, nod: clamp((emb - 0.3) * 0.8, 0, 0.35) };
    return ov;
  }
  g.t += dt;
  const either = EITHER.has(g.kind), withBall = WITH_BALL.has(g.kind) || (either && !!p.ball);
  if (g.t > g.dur || p.move || p.down || !p.grounded || (!either && (p.ball ? !withBall : withBall)) || p.hangState || input?.sprint || input?.moves?.length) { p.gesture = null; return ov; }
  if (STILL.has(g.kind) && g.t > 0 && (Math.hypot(p.vel.x, p.vel.y) > 1.6 || Math.hypot(input?.dir?.x || 0, input?.dir?.y || 0) > 0.1)) { p.gesture = null; return ov; }
  if (g.t < 0 || (ov.hands && !withBall && !either)) return ov;
  const J = p.J, d = p.d; if (!J?.sh || !J.hipC) return ov;
  const ta = p.torsoAng, f = { x: Math.cos(ta), y: Math.sin(ta) }, r = { x: -f.y, y: f.x }, A = d.armLen, shZ = J.sh[1].z;
  const S = (s, fw, side, up) => ({ x: J.sh[s].x + f.x * fw * A + r.x * s * side * A, y: J.sh[s].y + f.y * fw * A + r.y * s * side * A, z: shZ + up * A });
  const u = g.t / g.dur, hands = {};
  let headAbs = null, nod = null, pole = null;
  // (elbows out to the side: a curl, hands on the hips or the head)
  const out = (zz) => ({ [-1]: { x: -r.x, y: -r.y, z: zz }, 1: { x: r.x, y: r.y, z: zz } });
  const atP = g.at?.pos || g.at, at = atP ? { x: atP.x, y: atP.y } : null;
  const toAt = at ? Math.atan2(at.y - p.pos.y, at.x - p.pos.x) : null;
  // (the newer gestures: wrist flex, shoulder lift, a torso twist, a small lean, their own hand speed)
  let wrist = null, shrug = null, twist = null, lean = null, hk = 12;
  const dh = d.hand === -1 ? -1 : 1;
  // a point on the face (head frame: fw ahead of the head's centre, side toward side s, up), a pole
  // direction in the torso frame, a head that turns toward them (rate-limited, no owl turns), and an
  // envelope that eases the head in and out instead of snapping it
  const hA = p.headAng ?? ta, hf = { x: Math.cos(hA), y: Math.sin(hA) }, hr = { x: -hf.y, y: hf.x }, R = d.headR || 0.44;
  const F = (s, fw, side, up) => ({ x: J.head.x + hf.x * fw + hr.x * s * side, y: J.head.y + hf.y * fw + hr.y * s * side, z: J.head.z + up });
  const Pl = (s, fw, side, zz) => ({ x: f.x * fw + r.x * s * side, y: f.y * fw + r.y * s * side, z: zz });
  const turnTo = (a) => hA + clamp(wrap(a - hA), -9 * dt, 9 * dt);
  const look = (a, lim = 1.2) => (a == null ? null : turnTo(ta + clamp(wrap(a - ta), -lim, lim)));
  const env = smooth(Math.min(g.t / 0.18, (g.dur - g.t) / 0.22));
  const hipHand = (s) => ({ x: J.hipC.x + r.x * s * (d.hipHalf + 0.12), y: J.hipC.y + r.y * s * (d.hipHalf + 0.12), z: J.hipC.z + 0.15 });
  // (more places, in feet: around the head but in the torso's frame, out from the chest; a blend; both sides)
  const Ft = (s, fw, side, up) => ({ x: J.head.x + f.x * fw + r.x * s * side, y: J.head.y + f.y * fw + r.y * s * side, z: J.head.z + up });
  const Ch = J.chest || J.shC, C = (s, fw, side, up) => ({ x: Ch.x + f.x * fw + r.x * s * side, y: Ch.y + f.y * fw + r.y * s * side, z: Ch.z + up });
  const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
  const poles = (fn) => ({ [-1]: fn(-1), 1: fn(1) }), sym = (v) => ({ [-1]: v, 1: v });
  // toward them (within what the body can reach without turning), and a hand sent that way from a shoulder
  const aim = toAt != null ? ta + clamp(wrap(toAt - ta), -0.9, 0.9) : ta;
  const reachTo = (s, a, dist, up) => ({ x: J.sh[s].x + Math.cos(a) * dist, y: J.sh[s].y + Math.sin(a) * dist, z: shZ + up });
  switch (g.kind) {
    case 'flex': for (const s of [-1, 1]) hands[s] = S(s, 0.05, 0.45, 0.45); pole = out(-0.5); break;
    case 'roar': for (const s of [-1, 1]) hands[s] = S(s, 0.15, 0.45, 0.85); pole = out(-0.6); nod = -0.25; break;
    case 'point': {
      const a = toAt ?? ta, s = Math.sin(a - ta) >= 0 ? 1 : -1, sh = J.sh[s];
      hands[s] = { x: sh.x + Math.cos(a) * A * 0.95, y: sh.y + Math.sin(a) * A * 0.95, z: shZ + 0.25 * A };
      headAbs = a; break;
    }
    case 'fist': { const pump = Math.abs(Math.sin(g.t * 9)); hands[1] = S(1, 0.35, 0.1, -0.1 + 0.55 * pump); nod = 0.1 * pump; break; }
    case 'shrug': for (const s of [-1, 1]) hands[s] = S(s, 0.3, 0.55, -0.45); break;
    case 'clap': { const gap = 0.06 + 0.25 * Math.abs(Math.sin(g.t * 11)), C = J.shC || J.sh[1]; for (const s of [-1, 1]) hands[s] = { x: C.x + f.x * 0.6 * A + r.x * s * gap, y: C.y + f.y * 0.6 * A + r.y * s * gap, z: shZ - 0.15 * A }; break; }
    case 'hips': for (const s of [-1, 1]) hands[s] = { x: J.hipC.x + r.x * s * (d.hipHalf + 0.12), y: J.hipC.y + r.y * s * (d.hipHalf + 0.12), z: J.hipC.z + 0.15 }; pole = out(0.1); nod = 0.12; break;
    case 'head': for (const s of [-1, 1]) hands[s] = { x: J.head.x + r.x * s * 0.22, y: J.head.y + r.y * s * 0.22, z: J.head.z + 0.28 }; pole = out(0.4); nod = -0.15; break;
    case 'down': nod = 0.35 * Math.min(1, u * 4); break;
    case 'stare': headAbs = toAt; break;
    // worn out: bent over, hands on the knees (a pose of the whole body, so any step ends it)
    case 'knees': {
      if (Math.hypot(p.vel.x, p.vel.y) > 1.5 || Math.hypot(input?.dir?.x || 0, input?.dir?.y || 0) > 0.1) { p.gesture = null; return ov; }
      for (const s of [-1, 1]) { const k = J.knee?.[s] || J.hip[s]; hands[s] = { x: k.x + f.x * 0.25, y: k.y + f.y * 0.25, z: k.z + 0.35 }; }
      pole = out(0); nod = 0.25; break;
    }

    // ---------------------------------------------------------------- recovering (athlete/rest.js)
    // hands on the hips, head down, the shoulders lifting with each breath (walking slowly is fine)
    case 'catchBreath': {
      for (const s of [-1, 1]) hands[s] = hipHand(s);
      const cl = p.cond?.look, br = p.cond?.breath ?? 0.4;
      pole = out(0.1); nod = (0.18 + 0.22 * br) * env; hk = 8;
      shrug = sym((cl ? Math.max(0, Math.sin(p.time * 2.4 + cl.phase)) : 0) * 0.2 * (0.3 + br) * env); lean = { f: (0.06 + 0.1 * br) * env, r: 0 };
      break;
    }
    // bent forward from the hips, hands braced on the thighs just above the knees, head hanging
    case 'bendOver': {
      for (const s of [-1, 1]) { const k = J.knee?.[s] || J.hip[s], hp = J.hip[s]; hands[s] = { x: hp.x + (k.x - hp.x) * 0.72 + f.x * 0.18, y: hp.y + (k.y - hp.y) * 0.72 + f.y * 0.18, z: hp.z + (k.z - hp.z) * 0.72 + 0.12 }; }
      const br = p.cond?.breath ?? 0.5;
      pole = out(0); nod = (0.3 + 0.15 * br) * env; hk = 7; lean = { f: (0.52 + 0.1 * br) * env, r: 0 };
      break;
    }
    // a brief crouch: squatting down, forearms resting on the knees, head down
    case 'crouchRest': {
      for (const s of [-1, 1]) { const k = J.knee?.[s] || J.hip[s]; hands[s] = { x: k.x + f.x * 0.35 + r.x * s * -0.05, y: k.y + f.y * 0.35 + r.y * s * -0.05, z: k.z - 0.05 }; }
      pole = out(-0.2); nod = 0.42 * env; hk = 7;
      break;
    }
    // flat on the back after a brutal session, hands on the belly (only where that's appropriate)
    case 'flatOut': {
      const k = d.kH || 1;
      for (const s of [-1, 1]) hands[s] = { x: p.pos.x - f.x * 0.55 * k + r.x * s * 0.14, y: p.pos.y - f.y * 0.55 * k + r.y * s * 0.14, z: 0.8 };
      pole = poles((s) => Pl(s, 0, 0.8, 0.2)); hk = 6;
      break;
    }

    // ---------------------------------------------------------------- taunts
    // standing over a fallen player: staring down at them, pointing (a couple of jabs), a hand on the hip
    case 'lookAt': {
      const a = toAt ?? ta, s = Math.sin(a - ta) >= 0 ? 1 : -1, sh = J.sh[s];
      const tz = g.at?.J?.hipC ? Math.min(1.5, g.at.J.hipC.z) : 0.4;
      const T = at || { x: p.pos.x + f.x * 3, y: p.pos.y + f.y * 3 };
      let dx = T.x - sh.x, dy = T.y - sh.y, dz = tz - sh.z;
      const hz = Math.hypot(dx, dy) || 1e-3; if (dz < -1.3 * hz) dz = -1.3 * hz;     // (never so steep it reads as a hanging arm)
      const L = Math.hypot(dx, dy, dz), jab = g.t < 0.9 ? 0.06 * Math.max(0, Math.sin(g.t * 10)) : 0, reach = A * (0.9 + jab);
      hands[s] = { x: sh.x + (dx / L) * reach, y: sh.y + (dy / L) * reach, z: sh.z + (dz / L) * reach };
      hands[-s] = hipHand(-s); pole = { [-s]: out(0.1)[-s] };
      headAbs = look(a); nod = 0.32 * env; lean = { f: 0.08 * env, r: 0 }; hk = 16; break;
    }
    case 'shush': {
      // the wrist under the chin, the forearm up: the hand lies across the lips
      const s = dh; hands[s] = F(s, R + 0.22, 0.05, -0.52); pole = { [s]: Pl(s, 0.3, 0.5, -1) };
      headAbs = look(toAt); nod = 0.06 * env; lean = { f: 0.06 * env, r: 0 }; break;
    }
    case 'wave': {
      const s = dh, w = Math.sin(g.t * 12) * smooth(g.t / 0.2);
      hands[s] = S(s, 0.25, 0.32 + 0.14 * w, 0.5); pole = { [s]: Pl(s, 0.1, 0.8, -1) };
      headAbs = look(toAt); hk = 22; break;
    }
    case 'tooSmall': {
      // a flat hand held low out front ("this tall"), patting down
      const s = dh, pat = Math.abs(Math.sin(g.t * 7.5));
      hands[s] = { ...S(s, 0.5, 0.32, 0), z: J.hipC.z + 0.02 + 0.22 * pat }; pole = { [s]: Pl(s, -0.4, 0.6, -0.6) };
      headAbs = look(toAt); nod = 0.14 * env; hk = 20; break;
    }
    case 'cantSee': {
      // the hand (palm in) swept back and forth across the face
      const s = dh, sw = Math.sin(g.t * 9) * smooth(g.t / 0.2);
      hands[s] = F(s, R + 0.36, 0.34 * sw, -0.32); pole = { [s]: Pl(s, 0.3, 0.6, -1) };
      headAbs = look(toAt); hk = 20; break;
    }
    case 'shimmy': {
      // shoulders shaking one against the other, elbows out, hands in front of the chest
      const w = Math.sin(g.t * 30) * env;
      for (const s of [-1, 1]) hands[s] = S(s, 0.4 + 0.1 * w * s, 0.2, -0.55);
      pole = poles((s) => Pl(s, -0.4, 0.45, -1)); twist = 0.16 * w; shrug = { [-1]: 0.3 - 0.3 * w, 1: 0.3 + 0.3 * w };
      nod = -0.08 * env; headAbs = look(toAt); hk = 30; break;
    }
    case 'brush': {
      // the hand brushes off the far shoulder twice, looking down at it; then a look back at them
      const s = dh, o = J.sh[-s], c = (g.t * 2.6) % 1, k = c < 0.55 ? smooth(c / 0.55) : 1 - smooth((c - 0.55) / 0.45), on = u < 0.72;
      if (on) hands[s] = { x: o.x + f.x * 0.3 + r.x * -s * (-0.1 + 0.45 * k), y: o.y + f.y * 0.3 + r.y * -s * (-0.1 + 0.45 * k), z: o.z + 0.02 - 0.12 * k };
      else hands[s] = S(s, 0.35, 0.1, -0.7);
      pole = { [s]: Pl(s, 0.6, 0.15, -1) };
      headAbs = on ? hA + clamp(wrap(ta - s * 0.75 - hA), -9 * dt, 9 * dt) : look(toAt); nod = (on ? 0.22 : 0) * env; hk = on ? 22 : 12; break;
    }
    case 'yap': {
      // a hand held up toward them, the wrist flapping like a mouth going on and on
      const s = dh, a = toAt != null ? ta + clamp(wrap(toAt - ta), -0.9, 0.9) : ta, U = { x: Math.cos(a), y: Math.sin(a) }, sh = J.sh[s];
      hands[s] = { x: sh.x + U.x * 0.62 * A + r.x * s * 0.12 * A, y: sh.y + U.y * 0.62 * A + r.y * s * 0.12 * A, z: shZ + 0.22 * A };
      pole = { [s]: Pl(s, -0.1, 0.6, -1) };
      wrist = { [s]: (0.15 + 0.6 * (0.5 + 0.5 * Math.sin(g.t * 30))) * env };
      headAbs = look(toAt); nod = 0.05 * Math.sin(g.t * 17) * env; break;
    }
    case 'mockCry': {
      // both fists grinding at the eyes, the head and shoulders sobbing
      const sob = 0.5 + 0.5 * Math.sin(g.t * 10);
      for (const s of [-1, 1]) { const ph = g.t * 15 + (s > 0 ? 0 : Math.PI); hands[s] = F(s, R + 0.2, 0.2 + 0.05 * Math.cos(ph), -0.36 + 0.06 * Math.sin(ph)); }
      pole = { [-1]: Pl(-1, 0.3, 0.5, -1), 1: Pl(1, 0.3, 0.5, -1) };
      nod = (0.12 + 0.06 * sob) * env; shrug = { [-1]: 0.35 * sob * env, 1: 0.35 * sob * env }; headAbs = look(toAt); hk = 22; break;
    }
    case 'phone': {
      // thumb and pinky at the ear: "call somebody"
      const s = dh; hands[s] = F(s, 0.08, R + 0.14, -0.32); pole = { [s]: Pl(s, 0.5, 0.6, -0.8) };
      headAbs = look(toAt); break;
    }
    case 'goggles': {
      // rings of fingers round the eyes, elbows up and out wide (a three, made)
      for (const s of [-1, 1]) hands[s] = F(s, R + 0.12, 0.3, -0.1);
      pole = poles((s) => Pl(s, 0.55, 0.8, 0.25)); nod = (-0.1 + 0.04 * Math.sin(g.t * 8)) * env; headAbs = look(toAt); break;
    }
    case 'chefKiss': {
      // fingers to the lips, then sprung away out front, chin up
      const s = dh, k = smooth((u - 0.45) / 0.14), m = F(s, R + 0.2, 0.05, -0.5), o = S(s, 0.7, 0.3, 0.2);
      hands[s] = { x: m.x + (o.x - m.x) * k, y: m.y + (o.y - m.y) * k, z: m.z + (o.z - m.z) * k };
      pole = { [s]: Pl(s, 0.3, 0.5, -1) }; nod = (0.05 - 0.2 * k) * env; headAbs = look(toAt); hk = u > 0.4 && u < 0.65 ? 24 : 12; break;
    }
    case 'holdPose': {
      // the follow-through held: shooting arm up toward the rim (at), wrist dropped, guide hand off to the side
      const s = dh, a = toAt != null ? ta + clamp(wrap(toAt - ta), -0.6, 0.6) : ta, U = { x: Math.cos(a), y: Math.sin(a) }, sh = J.sh[s];
      const arm = (d.upperArm + d.foreArm) * 0.96, el = 1.2, kA = d.armScale || 1;
      hands[s] = { x: sh.x + U.x * (Math.cos(el) * arm + 0.08), y: sh.y + U.y * (Math.cos(el) * arm + 0.08), z: sh.z + Math.sin(el) * arm };
      hands[-s] = { x: J.sh[-s].x + (U.x * 0.55 - r.x * s * 0.45) * kA, y: J.sh[-s].y + (U.y * 0.55 - r.y * s * 0.45) * kA, z: J.sh[-s].z + 0.55 * kA };
      pole = { [s]: { x: -U.x * 0.4 + r.x * s * 0.45, y: -U.y * 0.4 + r.y * s * 0.45, z: -1 } };
      wrist = { [s]: smooth(g.t / 0.12) }; headAbs = look(a); nod = -0.15 * env; hk = 18; break;
    }

    // ---------------------------------------------------------------- reactions
    case 'facepalm': {
      // the palm over the eyes, the elbow down in front, the head dropping into it
      // (the other hand on the hip: exasperated)
      const s = dh; hands[s] = F(s, R + 0.2, 0.04, -0.22); pole = { [s]: Pl(s, 0.8, 0.2, -1) };
      hands[-s] = hipHand(-s); pole[-s] = out(0.1)[-s];
      nod = 0.34 * env; lean = { f: 0.05 * env, r: 0 }; break;
    }
    case 'laugh': {
      // doubled over a little, a hand on the stomach, the shoulders bouncing; the other hand points at
      // them (or slaps the thigh)
      const s = dh, b = Math.abs(Math.sin(g.t * 14)) * env;
      const mz = (J.hipC.z + J.chest.z) / 2, mx = (J.hipC.x + J.chest.x) / 2, my = (J.hipC.y + J.chest.y) / 2;
      hands[s] = { x: mx + f.x * 0.45 + r.x * s * 0.05, y: my + f.y * 0.45 + r.y * s * 0.05, z: mz + 0.05 };
      pole = { [s]: Pl(s, -0.2, 0.7, -0.6) };
      if (at) { const sh = J.sh[-s], a = ta + clamp(wrap(toAt - ta), -0.8, 0.8); hands[-s] = { x: sh.x + Math.cos(a) * A * 0.9, y: sh.y + Math.sin(a) * A * 0.9, z: shZ - 0.15 * A }; }
      else { const k = J.knee?.[-s] || J.hip[-s], hp = J.hip[-s]; hands[-s] = { x: (k.x + hp.x) / 2 + f.x * 0.3, y: (k.y + hp.y) / 2 + f.y * 0.3, z: (k.z + hp.z) / 2 + 0.25 + 0.2 * b }; }
      lean = { f: (0.1 + 0.08 * b) * env, r: 0 }; nod = (0.04 + 0.1 * b) * env; shrug = { [-1]: 0.5 * b, 1: 0.5 * b };
      headAbs = look(toAt); hk = 20; break;
    }
    case 'thumbsUp': {
      // a fist out front, the forearm upright (thumb up), pushed out once, with a nod
      const s = dh, push = Math.sin(Math.PI * clamp(g.t / 0.3, 0, 1));
      hands[s] = S(s, 0.5 + 0.08 * push, 0.12, -0.12); pole = { [s]: Pl(s, 0, 0.35, -1) };
      nod = 0.12 * Math.sin(Math.PI * clamp((g.t - 0.15) / 0.35, 0, 1)); headAbs = look(toAt); break;
    }
    case 'salute': {
      // the hand to the brow, elbow out at shoulder height; snapped away at the end
      const s = dh, k = smooth((u - 0.75) / 0.15), b = F(s, R * 0.75, 0.42, 0.12), o = S(s, 0.55, 0.6, 0.3);
      hands[s] = { x: b.x + (o.x - b.x) * k, y: b.y + (o.y - b.y) * k, z: b.z + (o.z - b.z) * k };
      pole = { [s]: Pl(s, 0.25, 1, 0.1) }; nod = -0.05 * env; headAbs = look(toAt); hk = 18; break;
    }
    case 'what': {
      // arms flung wide, palms up, shoulders up, chin out: "what?!" (pumped a couple of times)
      const pm = Math.max(0, Math.sin(g.t * 10)) * (g.t < 0.65 ? 1 : 0.3);
      for (const s of [-1, 1]) hands[s] = S(s, 0.4, 0.72, -0.28 + 0.08 * pm);
      pole = { [-1]: Pl(-1, -0.2, 0.1, -1), 1: Pl(1, -0.2, 0.1, -1) };
      shrug = { [-1]: 0.6 * env, 1: 0.6 * env }; nod = -0.12 * env; lean = { f: 0.05 * env, r: 0 }; headAbs = look(toAt); hk = 18; break;
    }
    case 'calmDown': {
      // both palms out front, patting the air down: easy, easy
      const b = Math.sin(g.t * 9);
      for (const s of [-1, 1]) hands[s] = S(s, 0.62, 0.12, -0.38 + 0.07 * b);
      pole = { [-1]: Pl(-1, -0.2, 0.6, -1), 1: Pl(1, -0.2, 0.6, -1) }; nod = 0.05 * env; headAbs = look(toAt); hk = 16; break;
    }
    case 'yawn': {
      // a hand over the mouth, the head back, the other arm stretched up overhead
      const s = dh; hands[s] = F(s, R + 0.14, 0.03, -0.48); pole = { [s]: Pl(s, 0.4, 0.4, -1) };
      hands[-s] = S(-s, -0.05, 0.25, 0.92);
      nod = -0.3 * env; hk = 8; break;
    }
    case 'pointUp': {
      // pointing to the sky, eyes up
      const s = dh, pm = 0.05 * Math.max(0, Math.sin(g.t * 9)) * (g.t < 0.7 ? 1 : 0);
      hands[s] = S(s, 0.12, 0.12, 0.95 + pm); nod = -0.35 * env; hk = 16; break;
    }
    // ---------------------------------------------------------------- screams (the words are the bubble's job)
    case 'screamHype': {
      // "I'M HIMMM": the most-muscular crunch - fists together at the belt, elbows out and forward,
      // traps up round the ears, chin up, shaking with it
      const q = Math.sin(g.t * 38) * smooth(g.t / 0.18);
      for (const s of [-1, 1]) hands[s] = { x: J.hipC.x + f.x * 0.62 + r.x * s * 0.14, y: J.hipC.y + f.y * 0.62 + r.y * s * 0.14, z: J.hipC.z + 0.62 + 0.04 * q };
      pole = poles((s) => Pl(s, 0.7, 1, 0.1));
      shrug = { [-1]: (0.75 + 0.15 * q) * env, 1: (0.75 - 0.15 * q) * env }; nod = -0.3 * env; lean = { f: 0.1 * env, r: 0 }; headAbs = look(toAt); hk = 22; break;
    }
    case 'screamAnger': {
      // "AUUUGHH": hunched, shoulders up, both fists clenched in front of the chest, shaking
      const q = Math.sin(g.t * 42) * smooth(g.t / 0.15);
      for (const s of [-1, 1]) hands[s] = S(s, 0.45, 0.12, -0.12 + 0.05 * q * s);
      pole = poles((s) => Pl(s, -0.1, 1, -0.6));
      shrug = sym(0.85 * env); nod = (0.12 + 0.03 * q) * env; lean = { f: 0.12 * env, r: 0 }; headAbs = look(toAt); hk = 24; break;
    }
    case 'screamSky': {
      // head thrown back at the sky, arms flung down and out wide, chest open, shaking
      const q = Math.sin(g.t * 36) * smooth(g.t / 0.2);
      for (const s of [-1, 1]) hands[s] = S(s, 0.12, 0.62, -0.55 + 0.03 * q);
      pole = poles((s) => Pl(s, -0.5, 0.3, -1));
      shrug = sym(0.45 * env); nod = -0.42 * env; lean = { f: -0.08 * env, r: 0 }; hk = 18; break;
    }
    case 'andOne': {
      // the flex-down scream: elbows bent and pulled back, fists by the waist, pumped down twice, leaning in
      const pm = g.t < 0.7 ? Math.max(0, Math.sin(g.t * 9)) : 0;
      for (const s of [-1, 1]) hands[s] = S(s, 0.3, 0.32, -0.7 - 0.08 * pm);
      pole = poles((s) => Pl(s, -0.7, 0.6, -0.3));
      shrug = sym(0.55 * env); nod = -0.12 * env; lean = { f: 0.14 * env, r: 0 }; headAbs = look(toAt); hk = 22; break;
    }

    // ---------------------------------------------------------------- hype
    case 'chestPound': {
      // a fist pounding the chest, chin up
      const s = dh, b = Math.max(0, Math.sin(g.t * 13));
      hands[s] = C(s, 0.5 + 0.4 * b, 0.22, 0.12 + 0.1 * b); pole = { [s]: Pl(s, 0.2, 0.8, -1) };
      nod = -0.12 * env; shrug = { [s]: 0.3 * b }; headAbs = look(toAt); hk = 26; break;
    }
    case 'gorilla': {
      // both fists beating the chest in turn, head back
      for (const s of [-1, 1]) { const b = Math.max(0, Math.sin(g.t * 16 + (s > 0 ? 0 : Math.PI))); hands[s] = C(s, 0.5 + 0.35 * b, 0.3, 0.1 + 0.08 * b); }
      pole = poles((s) => Pl(s, 0.1, 1, -0.7)); nod = -0.22 * env; shrug = sym(0.4 * env); lean = { f: -0.05 * env, r: 0 }; hk = 30; break;
    }
    case 'kissBicep': {
      // one arm curled up in a flex, the other on the hip; the head turns and dips to kiss the bicep
      const s = dh, kk = smooth((u - 0.35) / 0.15) * (1 - smooth((u - 0.75) / 0.12));
      hands[s] = S(s, 0.08, 0.42, 0.42); hands[-s] = hipHand(-s); pole = { [s]: out(-0.4)[s], [-s]: out(0.1)[-s] };
      headAbs = kk > 0.01 ? turnTo(ta + s * 1.0 * kk) : look(toAt); nod = 0.25 * kk; hk = 16; break;
    }
    case 'raiseRoof': {
      // both palms pushing up overhead, again and again
      const pump = 0.5 + 0.5 * Math.sin(g.t * 11);
      for (const s of [-1, 1]) hands[s] = S(s, 0.15, 0.22, 0.5 + 0.38 * pump);
      pole = poles((s) => Pl(s, 0, 0.9, -1)); nod = -0.15 * env; hk = 24; break;
    }
    case 'crowdUp': {
      // "get loud": arms out to the sides, palms up, lifted again and again, looking round the crowd
      const l = Math.abs(Math.sin(g.t * 7));
      for (const s of [-1, 1]) hands[s] = S(s, 0.25, 0.75, -0.35 + 0.45 * l);
      pole = poles((s) => Pl(s, -0.3, 0.2, -1)); nod = -0.1 * env; shrug = sym(0.3 * l * env);
      headAbs = turnTo(ta + 0.6 * Math.sin(g.t * 2.5)); hk = 20; break;
    }
    case 'cupEar': {
      // "I can't hear you": a hand cupped behind the ear, elbow out high, that ear turned to them
      const s = dh; hands[s] = F(s, -0.08, R + 0.16, -0.02); pole = { [s]: Pl(s, 0.2, 1, 0.25) };
      headAbs = turnTo(ta + clamp(wrap((toAt ?? ta) - s * 0.6 - ta), -1.2, 1.2)); lean = { f: 0.03 * env, r: s * 0.06 * env }; nod = 0.05 * env; break;
    }
    case 'bowArrow': {
      // the bow arm straight out at them, the drawing hand pulled back to the cheek, elbow high; loosed at 60%
      const s = dh, o = -s, rel = smooth((u - 0.6) / 0.08);
      hands[o] = reachTo(o, aim, 0.95 * A, 0.05 * A);
      hands[s] = mix(F(s, 0.12, 0.3, -0.3), S(s, -0.35, 0.55, 0.05), rel);
      pole = { [s]: Pl(s, -0.7, 0.5, 0.35) }; twist = s * 0.45 * env; headAbs = look(aim); hk = rel > 0 && rel < 1 ? 30 : 14; break;
    }
    case 'dab': {
      // the straight arm up and out; the bent arm across the face, the face dipped into its elbow
      const s = dh, o = -s;
      hands[s] = S(s, 0.2, 0.68, 0.55); hands[o] = Ft(s, 0.3, 0.45, 0.2); pole = { [o]: Pl(o, 1, 0.5, 0.4) };
      headAbs = turnTo(ta + o * 0.5); nod = 0.35 * env; hk = 30; break;
    }
    case 'crown': {
      // both hands lift an imaginary crown and set it on the head
      const k = smooth((u - 0.15) / 0.45);
      for (const s of [-1, 1]) hands[s] = Ft(s, 0.1, 0.38 - 0.08 * k, 0.95 - 0.45 * k);
      pole = out(-0.3); nod = (-0.1 + 0.18 * k) * env; hk = 14; break;
    }
    case 'belt': {
      // the title belt: both hands run along the waistband out to the hips, looking down at it
      const k = smooth(((g.t * 1.8) % 1) / 0.7);
      for (const s of [-1, 1]) { const fw = 0.55 - 0.25 * k, sd = 0.12 + 0.45 * k; hands[s] = { x: J.hipC.x + f.x * fw + r.x * s * sd, y: J.hipC.y + f.y * fw + r.y * s * sd, z: J.hipC.z + 0.3 }; }
      pole = out(-0.2); nod = 0.2 * env; hk = 20; break;
    }
    case 'popJersey': {
      // pinching the front of the jersey and popping it out at them, twice
      const pop = Math.max(0, Math.sin(g.t * 9));
      for (const s of [-1, 1]) hands[s] = C(s, 0.5 + 0.3 * pop, 0.28, 0.05);
      pole = poles((s) => Pl(s, -0.2, 0.9, -0.8)); nod = -0.18 * env; shrug = sym(0.4 * env); lean = { f: -0.04 * env, r: 0 }; headAbs = look(toAt); hk = 26; break;
    }
    case 'iceVeins': {
      // the other forearm held out palm up; two fingers drawn along it from the elbow to the wrist, twice
      const s = dh, o = -s, k = smooth(((g.t * 1.6) % 1) / 0.75), e = J.elbow?.[o], w = J.hand?.[o];
      hands[o] = S(o, 0.55, -0.02, -0.38);
      hands[s] = e && w ? { x: e.x + (w.x - e.x) * k, y: e.y + (w.y - e.y) * k, z: e.z + (w.z - e.z) * k + 0.14 } : C(o, 0.8, 0.1, -0.2);
      pole = { [o]: Pl(o, -0.5, 0.2, -1), [s]: Pl(s, 0.2, 0.7, -0.6) }; nod = 0.22 * env; headAbs = turnTo(ta + o * 0.3); hk = 20; break;
    }
    case 'nightNight': {
      // palms together under a tilted head: off to sleep
      const s = dh; hands[s] = Ft(s, 0.22, R + 0.12, -0.25); hands[-s] = Ft(s, 0.32, R + 0.02, -0.42);
      pole = { [s]: Pl(s, 0.4, 0.6, -1), [-s]: Pl(-s, 0.9, 0.2, -1) };
      headAbs = turnTo(ta + s * 0.35); nod = 0.1 * env; lean = { f: 0, r: s * 0.06 * env }; break;
    }
    case 'shotMime': {
      // the jumper mimed ("cash"): set at the forehead, up through the release, the wrist snapped, twice
      const s = dh, c = (g.t * 1.6) % 1, k = smooth((c - 0.1) / 0.22), U = { x: Math.cos(aim), y: Math.sin(aim) }, sh = J.sh[s], arm = A * 0.96;
      const set = { x: sh.x + U.x * 0.3 * A - r.x * s * 0.1 * A, y: sh.y + U.y * 0.3 * A - r.y * s * 0.1 * A, z: shZ + 0.4 * A };
      const rel = { x: sh.x + U.x * Math.cos(1.15) * arm, y: sh.y + U.y * Math.cos(1.15) * arm, z: sh.z + Math.sin(1.15) * arm };
      hands[s] = mix(set, rel, k); hands[-s] = k < 0.4 ? { x: set.x - r.x * s * 0.35, y: set.y - r.y * s * 0.35, z: set.z } : S(-s, 0.3, 0.45, 0.3);
      pole = { [s]: { x: -U.x * 0.4 + r.x * s * 0.45, y: -U.y * 0.4 + r.y * s * 0.45, z: -1 }, [-s]: out(-0.3)[-s] };
      wrist = { [s]: smooth((c - 0.3) / 0.08) }; headAbs = look(aim); nod = -0.12 * env; hk = 24; break;
    }
    case 'pumpUp': {
      // "LET'S GO": both fists pumping up and down in turn
      for (const s of [-1, 1]) { const b = Math.max(0, Math.sin(g.t * 11 + (s > 0 ? 0 : Math.PI))); hands[s] = S(s, 0.38, 0.3, -0.35 + 0.55 * b); }
      pole = poles((s) => Pl(s, -0.4, 0.6, -1)); nod = -0.12 * env; shrug = sym(0.3 * env); headAbs = look(toAt); hk = 26; break;
    }
    case 'moneyRain': {
      // a stack held out in one hand, the other flicking bills off it at the crowd
      const s = dh, o = -s, c = (g.t * 3.2) % 1, k = c < 0.35 ? smooth(c / 0.35) : 1 - smooth((c - 0.35) / 0.65);
      hands[o] = S(o, 0.55, 0.05, -0.32);
      const st = J.hand?.[o] ? { x: J.hand[o].x, y: J.hand[o].y, z: J.hand[o].z + 0.1 } : S(o, 0.55, 0, -0.25);
      hands[s] = mix(st, S(s, 0.6, 0.55, 0.05), k); wrist = { [s]: 0.6 * (1 - k) };
      pole = { [o]: Pl(o, -0.5, 0.3, -1), [s]: Pl(s, -0.2, 0.7, -0.8) }; headAbs = turnTo(ta + 0.5 * Math.sin(g.t * 2)); hk = 28; break;
    }
    case 'cook': {
      // "let him cook": stirring a big pot out front, a hand on its rim, looking down into it
      const s = dh, th = g.t * 11, cx = J.hipC.x + f.x * 0.85, cy = J.hipC.y + f.y * 0.85, rr = 0.28;
      hands[s] = { x: cx + (f.x * Math.cos(th) + r.x * Math.sin(th)) * rr, y: cy + (f.y * Math.cos(th) + r.y * Math.sin(th)) * rr, z: J.hipC.z + 0.62 };
      hands[-s] = { x: cx - r.x * s * 0.5 - f.x * 0.05, y: cy - r.y * s * 0.5 - f.y * 0.05, z: J.hipC.z + 0.55 };
      pole = poles((t) => Pl(t, -0.4, 0.5, -1)); nod = 0.28 * env; hk = 26; break;
    }
    case 'scoreboard': {
      // both hands jabbing up at the scoreboard over there
      const jb = g.t < 0.9 ? Math.max(0, Math.sin(g.t * 10)) : 0;
      for (const s of [-1, 1]) hands[s] = reachTo(s, aim, (0.42 + 0.06 * jb) * A, (0.72 + 0.08 * jb) * A);
      pole = poles((s) => Pl(s, 0, 0.6, -1)); headAbs = look(aim); nod = -0.25 * env; hk = 22; break;
    }
    case 'heartHands': {
      // the hands joined in a heart, held up at them
      for (const s of [-1, 1]) hands[s] = C(s, 0.8, 0.09, 0.55);
      pole = out(-0.6); headAbs = look(toAt); nod = -0.05 * env; hk = 14; break;
    }
    case 'blowKiss': {
      // a kiss off the fingertips, thrown wide
      const s = dh, k = smooth((u - 0.35) / 0.2);
      hands[s] = mix(F(s, R + 0.2, 0.05, -0.5), S(s, 0.45, 0.8, 0.3), k); pole = { [s]: Pl(s, 0.2, 0.6, -0.8) };
      nod = (0.05 - 0.15 * k) * env; headAbs = turnTo(ta + s * 0.5 * k); hk = u > 0.3 && u < 0.6 ? 22 : 12; break;
    }
    case 'bow': {
      // a bow: one arm across the waist, the other swept out to the side, bending forward
      const s = dh, k = smooth(u / 0.3) * (1 - smooth((u - 0.75) / 0.2));
      hands[s] = { x: J.hipC.x + f.x * 0.55 - r.x * s * 0.2, y: J.hipC.y + f.y * 0.55 - r.y * s * 0.2, z: J.hipC.z + 0.55 };
      hands[-s] = S(-s, -0.25, 0.7, -0.4); pole = { [s]: Pl(s, 0.4, 0.5, -1) };
      lean = { f: 0.25 * k, r: 0 }; nod = 0.3 * k; hk = 14; break;
    }
    case 'micDrop': {
      // the mic held out at the side... let go, and a look away
      const s = dh, k = smooth((u - 0.5) / 0.06);
      hands[s] = S(s, 0.35, 0.62, 0.05 + 0.04 * k); pole = { [s]: Pl(s, 0, 0.5, -1) }; wrist = { [s]: 0.7 * (1 - k) };
      headAbs = u < 0.5 ? look(toAt) : turnTo(ta - s * 0.9); nod = (u < 0.5 ? 0.05 : -0.1) * env; hk = 16; break;
    }
    case 'dustHands': {
      // "too easy": palms brushed off against each other, looking down at them
      const w = Math.sin(g.t * 15) * env;
      for (const s of [-1, 1]) hands[s] = C(s, 0.7 + 0.12 * w * s, 0.06, -0.55);
      pole = poles((s) => Pl(s, -0.3, 0.7, -1)); nod = 0.18 * env; hk = 30; break;
    }
    case 'hotHand': {
      // blowing on the fingertips, then shaking the hand out: too hot
      const s = dh, k = smooth((u - 0.45) / 0.1), q = Math.sin(g.t * 32);
      hands[s] = mix(F(s, R + 0.24, 0.04, -0.42), S(s, 0.35, 0.4 + 0.06 * q * k, -0.45), k); wrist = { [s]: k * (0.35 + 0.35 * q) };
      pole = { [s]: Pl(s, 0.2, 0.5, -1) }; nod = 0.06 * env; headAbs = look(toAt); hk = 24; break;
    }
    case 'fanSelf': {
      // fanning the face: on fire
      const s = dh, q = Math.sin(g.t * 16);
      hands[s] = Ft(s, 0.45, 0.4 + 0.08 * q, -0.25); pole = { [s]: Pl(s, 0.3, 0.6, -1) }; wrist = { [s]: 0.3 + 0.3 * q };
      nod = -0.12 * env; headAbs = look(toAt); hk = 26; break;
    }
    case 'tapWatch': {
      // tapping the wrist: it's my time
      const s = dh, o = -s, tap = Math.max(0, Math.sin(g.t * 12)), e = J.elbow?.[o], w = J.hand?.[o];
      hands[o] = C(o, 0.75, -0.05, -0.15);
      const wt = e && w ? mix(w, e, 0.18) : hands[o];
      hands[s] = { x: wt.x, y: wt.y, z: wt.z + 0.12 + 0.12 * tap };
      pole = { [o]: Pl(o, -0.3, 0.5, -1), [s]: Pl(s, 0, 0.7, -0.6) };
      nod = (u < 0.6 ? 0.2 : 0) * env; headAbs = u < 0.6 ? turnTo(ta + o * 0.25) : look(toAt); hk = 26; break;
    }
    case 'tapHead': {
      // a finger tapping the temple: a step ahead of you
      const s = dh, tap = Math.max(0, Math.sin(g.t * 12));
      hands[s] = Ft(s, 0.12, R + 0.12 + 0.06 * tap, -0.1); pole = { [s]: Pl(s, 0.2, 1, 0.1) };
      headAbs = look(toAt); nod = -0.05 * env; hk = 24; break;
    }
    case 'airplane': {
      // arms out like wings, banking one way and the other
      const b = Math.sin(g.t * 3.2) * env;
      for (const s of [-1, 1]) hands[s] = S(s, -0.05, 0.97, -0.08 - s * 0.22 * b);
      lean = { f: 0.04 * env, r: 0.08 * b }; nod = -0.1 * env; break;
    }

    // ---------------------------------------------------------------- more taunts
    case 'fingerWag': {
      // "not in my house": a raised finger wagged side to side, the head shaking along
      const s = dh, w = Math.sin(g.t * 15) * smooth(g.t / 0.15);
      hands[s] = S(s, 0.42, 0.12 + 0.1 * w, 0.32); pole = { [s]: Pl(s, -0.1, 0.6, -1) };
      headAbs = turnTo(ta + clamp(wrap((toAt ?? ta) - ta), -1, 1) + 0.25 * Math.sin(g.t * 9) * env); nod = -0.08 * env; hk = 26; break;
    }
    case 'comeOn': {
      // "bring it": both hands out front, palms up, fingers beckoning them in
      const b = Math.abs(Math.sin(g.t * 8));
      for (const s of [-1, 1]) hands[s] = S(s, 0.55 - 0.12 * b, 0.32, -0.32 + 0.08 * b);
      pole = poles((s) => Pl(s, -0.4, 0.4, -1)); wrist = sym(0.6 * b); nod = -0.12 * env; lean = { f: -0.04 * env, r: 0 }; headAbs = look(toAt); hk = 24; break;
    }
    case 'talkHand': {
      // talk to the hand: the arm straight out at them, the head turned away
      const s = toAt != null ? (Math.sin(toAt - ta) >= 0 ? 1 : -1) : dh;
      hands[s] = reachTo(s, aim, 0.95 * A, 0.08 * A); headAbs = turnTo(ta - s * 0.9); nod = -0.12 * env; hk = 18; break;
    }
    case 'waveOff': {
      // waving them off: a backhand flick out and away, twice, the head turned away
      const s = dh, c = (g.t * 2.6) % 1, k = c < 0.35 ? smooth(c / 0.35) : 1 - smooth((c - 0.35) / 0.65);
      hands[s] = mix(S(s, 0.35, -0.05, -0.35), S(s, 0.42, 0.62, -0.22), k); wrist = { [s]: 0.5 * (1 - k) };
      pole = { [s]: Pl(s, -0.2, 0.6, -1) }; headAbs = turnTo(ta - s * 0.7); nod = -0.06 * env; hk = 26; break;
    }
    case 'zipLips': {
      // the lips zipped shut, then the key thrown away
      const s = dh, z1 = smooth((u - 0.1) / 0.3), k = smooth((u - 0.5) / 0.12);
      hands[s] = mix(F(s, R + 0.2, -0.18 + 0.38 * z1, -0.48), S(s, 0.35, 0.75, -0.15), k);
      pole = { [s]: Pl(s, 0.3, 0.5, -1) }; headAbs = look(toAt); nod = 0.04 * env; hk = k > 0 && k < 1 ? 26 : 16; break;
    }
    case 'watching': {
      // two fingers to my eyes, then at you, twice: I'm watching you
      const s = dh, k = smooth(0.5 + 0.9 * Math.sin(g.t * 6 - Math.PI / 2));
      hands[s] = mix(F(s, R + 0.28, 0.05, -0.15), reachTo(s, aim, 0.9 * A, 0.2 * A), k);
      pole = { [s]: Pl(s, 0.2, 0.6, -1) }; headAbs = look(toAt); hk = 22; break;
    }
    case 'loser': {
      // an L on the forehead, the other hand on the hip, the head wobbling
      const s = dh; hands[s] = Ft(s, R + 0.22, 0.02, 0.15); hands[-s] = hipHand(-s);
      pole = { [s]: Pl(s, 0.6, 0.6, 0), [-s]: out(0.1)[-s] };
      headAbs = turnTo(ta + clamp(wrap((toAt ?? ta) - ta), -1, 1) + 0.18 * Math.sin(g.t * 10) * env); nod = 0.04 * env; hk = 16; break;
    }
    case 'chicken': {
      // scared: elbows flapping like wings, hands tucked in at the armpits, the head pecking
      const fl = Math.sin(g.t * 16);
      for (const s of [-1, 1]) hands[s] = C(s, 0.35, 0.42, 0.22);
      pole = poles((s) => Pl(s, -0.3, 1, -0.4 + 0.9 * fl)); nod = 0.1 * Math.max(0, Math.sin(g.t * 8)) * env; headAbs = look(toAt); hk = 20; break;
    }
    case 'travel': {
      // the travelling call: forearms rolled round each other in front of the chest
      const cc = C(1, 0.75, 0, -0.2);
      for (const s of [-1, 1]) {
        const th = g.t * 14 + (s > 0 ? 0 : Math.PI), fw = Math.cos(th) * 0.16;
        hands[s] = { x: cc.x + r.x * s * 0.12 + f.x * fw, y: cc.y + r.y * s * 0.12 + f.y * fw, z: cc.z + Math.sin(th) * 0.16 };
      }
      pole = poles((s) => Pl(s, -0.3, 0.8, -1)); headAbs = look(toAt); hk = 30; break;
    }
    case 'pointFloor': {
      // "MY HOUSE": both index fingers jabbing down at the floor out front, leaning into it
      const jb = Math.max(0, Math.sin(g.t * 10));
      for (const s of [-1, 1]) hands[s] = S(s, 0.42, 0.15, -0.78 + 0.1 * jb);
      pole = poles((s) => Pl(s, -0.5, 0.8, 0)); shrug = sym(0.45 * env); nod = 0.12 * env; lean = { f: 0.1 * env, r: 0 }; headAbs = look(toAt); hk = 24; break;
    }
    case 'slowClap': {
      // the sarcastic slow clap
      const gap = 0.05 + 0.32 * Math.abs(Math.sin(g.t * 4.2)), cc = J.shC || J.sh[1];
      for (const s of [-1, 1]) hands[s] = { x: cc.x + f.x * 0.55 * A + r.x * s * gap, y: cc.y + f.y * 0.55 * A + r.y * s * gap, z: shZ - 0.42 * A };
      nod = 0.06 * env; headAbs = look(toAt); hk = 18; break;
    }
    case 'armsCross': {
      // arms folded across the chest, chin up: not impressed
      for (const s of [-1, 1]) hands[s] = C(-s, 0.52, 0.48, -0.28 + 0.07 * s);
      pole = poles((s) => Pl(s, 0.5, 0.5, -1)); nod = -0.1 * env; headAbs = look(toAt); break;
    }
    case 'nails': {
      // checking the fingernails, bored of them; a glance up at the end
      const s = dh, late = u > 0.75;
      hands[s] = S(s, 0.45, -0.05, -0.15); pole = { [s]: Pl(s, -0.2, 0.4, -1) }; wrist = { [s]: 0.55 };
      headAbs = late ? look(toAt) : turnTo(ta + s * 0.25); nod = (late ? 0.05 : 0.28) * env; break;
    }
    case 'pointBack': {
      // both thumbs over the shoulders at the name on the back
      for (const s of [-1, 1]) hands[s] = { x: J.sh[s].x + f.x * 0.2 - r.x * s * 0.05, y: J.sh[s].y + f.y * 0.2 - r.y * s * 0.05, z: J.sh[s].z + 0.3 };
      pole = poles((s) => Pl(s, 1, 0.4, 0)); nod = -0.18 * env; shrug = sym(0.3 * env); headAbs = look(toAt); hk = 16; break;
    }

    // ---------------------------------------------------------------- anger, frustration
    case 'punchPalm': {
      // a fist smacked into the other palm, twice
      const s = dh, o = -s, c = (g.t * 2.2) % 1, k = c < 0.3 ? smooth(c / 0.3) : 1 - smooth((c - 0.3) / 0.7);
      hands[o] = C(o, 0.78, 0.02, -0.08);
      const pm = J.hand?.[o] || hands[o];
      hands[s] = mix(S(s, 0.35, 0.45, -0.35), { x: pm.x + r.x * s * 0.16, y: pm.y + r.y * s * 0.16, z: pm.z + 0.02 }, k);
      pole = { [o]: Pl(o, -0.3, 0.6, -1), [s]: Pl(s, -0.3, 0.8, -0.6) }; shrug = sym(0.4 * env); nod = 0.15 * env; headAbs = look(toAt); hk = 30; break;
    }
    case 'swat': {
      // a frustrated swipe down at the air, then the head drops
      const s = dh, k = smooth((g.t - 0.1) / 0.18);
      hands[s] = mix(S(s, 0.35, 0.35, 0.55), S(s, 0.45, -0.15, -0.72), k); pole = { [s]: Pl(s, -0.2, 0.7, -1) };
      nod = 0.25 * k * env; hk = k > 0 && k < 1 ? 34 : 16; break;
    }
    case 'pullHair': {
      // both hands clawed into the top of the head, pulling, the head bowed and shaking
      const q = Math.sin(g.t * 7);
      for (const s of [-1, 1]) hands[s] = F(s, -0.05, 0.26, 0.38 + 0.05 * q);
      pole = out(0.5); nod = 0.28 * env; headAbs = turnTo(ta + 0.2 * Math.sin(g.t * 6) * env); shrug = sym(0.5 * env); hk = 18; break;
    }
    case 'shakeFist': {
      // a fist raised and shaken at the sky
      const s = dh, q = Math.sin(g.t * 26) * smooth(g.t / 0.15);
      hands[s] = S(s, 0.28, 0.25, 0.72 + 0.05 * q); pole = { [s]: Pl(s, 0, 0.7, -1) };
      nod = -0.3 * env; shrug = { [s]: 0.6 * env }; hk = 28; break;
    }

    // ---------------------------------------------------------------- more reactions
    case 'coverFace': {
      // both hands over the face, head down: can't look
      for (const s of [-1, 1]) hands[s] = F(s, R + 0.2, 0.1, -0.28);
      pole = poles((s) => Pl(s, 0.6, 0.35, -1)); nod = 0.32 * env; lean = { f: 0.06 * env, r: 0 }; shrug = sym(0.3 * env); break;
    }
    case 'coverMouth': {
      // both hands over the mouth, head back: oh no
      for (const s of [-1, 1]) hands[s] = F(s, R + 0.2, 0.07, -0.5);
      pole = poles((s) => Pl(s, 0.4, 0.4, -1)); nod = -0.1 * env; lean = { f: -0.05 * env, r: 0 }; headAbs = look(toAt); break;
    }
    case 'handsUp': {
      // both hands up, palms out: I didn't touch him
      for (const s of [-1, 1]) hands[s] = S(s, 0.12, 0.42, 0.32);
      pole = poles((s) => Pl(s, -0.1, 0.8, -1)); nod = -0.06 * env; lean = { f: -0.05 * env, r: 0 }; headAbs = look(toAt); break;
    }
    case 'pray': {
      // palms together under the chin: thank you / please
      const b = 0.04 * Math.sin(g.t * 6);
      for (const s of [-1, 1]) hands[s] = Ft(s, R + 0.3 + b, 0.03, -0.78);
      pole = poles((s) => Pl(s, 0.2, 0.6, -1)); nod = 0.15 * env; headAbs = look(toAt); break;
    }
    case 'handHeart': {
      // a hand over the heart
      const s = dh; hands[s] = C(-1, 0.52, 0.28, 0.12); pole = { [s]: Pl(s, 0.4, 0.5, -1) };
      nod = 0.12 * env; headAbs = look(toAt); break;
    }
    case 'headShake': { headAbs = turnTo(aim + 0.4 * Math.sin(g.t * 11) * env); nod = 0.06 * env; break; }
    case 'nodYes': { headAbs = look(toAt); nod = 0.22 * Math.max(0, Math.sin(g.t * 9)) * env; break; }
    case 'scratchHead': {
      // scratching the side of the head: huh?
      const s = dh, q = Math.sin(g.t * 18);
      hands[s] = F(s, 0, 0.32 + 0.03 * q, 0.35 + 0.03 * q); pole = { [s]: Pl(s, 0.4, 0.8, 0.1) };
      headAbs = turnTo(ta + s * 0.2); nod = 0.08 * env; hk = 26; break;
    }
    case 'chinStroke': {
      // thinking: a hand stroking the chin, the other forearm across under its elbow, looking off
      const s = dh, o = -s, q = Math.sin(g.t * 5);
      hands[s] = Ft(s, R + 0.24, 0.02, -0.62 + 0.04 * q); hands[o] = C(s, 0.55, 0.3, -0.45);
      pole = { [s]: Pl(s, 0.4, 0.15, -1), [o]: Pl(o, 0.2, 0.5, -1) }; headAbs = turnTo(ta + o * 0.3); nod = -0.06 * env; break;
    }
    case 'wipeSweat': {
      // the back of the wrist wiped across the forehead, then flicked off
      const s = dh, k = smooth((u - 0.15) / 0.35), fl = smooth((u - 0.6) / 0.12);
      hands[s] = mix(Ft(s, R + 0.2, -0.3 + 0.7 * k, 0.12), S(s, 0.3, 0.7, -0.2), fl);
      pole = { [s]: Pl(s, 0.7, 0.5, 0.2) }; nod = 0.1 * env; hk = 18; break;
    }
    case 'shakeOut': {
      // loosening up: both arms shaken out at the sides, shoulders rolling
      const q = Math.sin(g.t * 13) * env;
      for (const s of [-1, 1]) hands[s] = S(s, 0.1, 0.28 + 0.06 * Math.sin(g.t * 28 + s), -0.9 + 0.06 * Math.cos(g.t * 31 + s));
      shrug = { [-1]: 0.3 + 0.3 * q, 1: 0.3 - 0.3 * q }; nod = 0.04 * Math.sin(g.t * 9) * env; hk = 30; break;
    }
    case 'rubHands': {
      // rubbing the hands together: this is going to be good
      const w = Math.sin(g.t * 16) * env;
      for (const s of [-1, 1]) hands[s] = C(s, 0.66 + 0.1 * w * s, 0.04, -0.12);
      pole = poles((s) => Pl(s, -0.3, 0.6, -1)); nod = 0.08 * env; headAbs = look(toAt); hk = 30; break;
    }
    case 'timeout': {
      // the T: one forearm upright, the other hand flat across its fingertips
      const s = dh, o = -s;
      hands[o] = C(o, 0.78, 0.02, 0.02); hands[s] = C(s, 0.8, 0.3, 0.42);
      pole = { [o]: Pl(o, 0, 0.3, -1), [s]: Pl(s, -0.2, 1, -0.1) }; headAbs = look(toAt); break;
    }
    case 'peace': {
      // a V by the face, the head tipped
      const s = dh; hands[s] = F(s, R + 0.08, 0.48, -0.05); pole = { [s]: Pl(s, 0.2, 0.7, -1) };
      headAbs = turnTo(aim - s * 0.2); nod = -0.06 * env; break;
    }
    case 'stretch': {
      // a big bored stretch, both arms up overhead
      const k = smooth(u / 0.3);
      for (const s of [-1, 1]) hands[s] = S(s, 0, 0.1, 0.55 + 0.42 * k);
      nod = -0.2 * env; lean = { f: -0.05 * env, r: 0.05 * Math.sin(g.t * 2) * env }; hk = 8; break;
    }

    // ---------------------------------------------------------------- the framework's built-out moves
    // a hand down to a fallen player (the partner at `at`): bent at the hips, reaching for their hand; once
    // they are getting up, the hand comes up with them
    case 'helpUp': {
      const q = g.at?.pos ? g.at : null, a = toAt ?? ta, s = Math.sin(a - ta) >= 0 ? 1 : -1;
      const up = q && q.bal?.state === 'getup' ? smooth(q.bal.t / (q.bal.getT || 0.8)) : 0;
      const qd = q ? Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) : 2;
      const reach = Math.min(A * 0.95, Math.max(0.6, qd - 0.6));
      hands[s] = { x: J.sh[s].x + Math.cos(a) * reach, y: J.sh[s].y + Math.sin(a) * reach, z: shZ - (1.6 - 1.2 * up) * A };
      hands[-s] = hipHand(-s);
      lean = { f: (0.32 - 0.25 * up) * env, r: 0 }; nod = (0.3 - 0.2 * up) * env; headAbs = look(toAt); hk = 10;
      pole = { [s]: Pl(s, -0.2, 0.6, -0.6), [-s]: Pl(-s, -0.3, 0.8, 0.1) };
      if (q && !q.down && q.bal?.state === 'ok' && g.t > 0.6) g.dur = Math.min(g.dur, g.t + 0.4);
      break;
    }
    // standing over a fallen player: hands on the hips, looking straight down at them
    case 'standOver': {
      for (const s of [-1, 1]) hands[s] = hipHand(s);
      pole = out(0.1); headAbs = look(toAt); nod = 0.32 * env; lean = { f: 0.06 * env, r: 0 }; shrug = sym(-0.08 * env); break;
    }
    // slapping the floor in a defensive stance: low, both hands down, two slaps, then up into the stance
    case 'slapFloor': {
      const slap = Math.abs(Math.sin(g.t * 9)), lowK = env;
      for (const s of [-1, 1]) hands[s] = { x: J.sh[s].x + f.x * 0.55 * A + r.x * s * 0.25, y: J.sh[s].y + f.y * 0.55 * A + r.y * s * 0.25, z: Math.max(0.35, shZ - (1.7 - 0.35 * slap) * A * lowK) };
      pole = out(0); lean = { f: 0.38 * lowK, r: 0 }; nod = -0.2 * lowK; hk = 22; break;
    }
    // the ball spinning on a finger over the head (ballctl.js keeps it on the fingertip while ov.spinBall is set)
    // on the phone: both hands on it in front of the chest, thumbs going, head down - or, with the ball, the
    // phone in the good hand and the ball held against the hip in the other (ballctl.js keeps it there)
    case 'texting': {
      const tap = 0.018 * Math.sin(g.t * 13), scroll = 0.03 * Math.sin(g.t * 1.7);
      if (p.ball) {
        const s = dh, hb = hipHand(-s);
        hands[s] = C(s, 0.78, 0.06, -0.52 + tap + scroll);
        hands[-s] = { x: hb.x + f.x * 0.12, y: hb.y + f.y * 0.12, z: hb.z + 0.12 };
        g.palmAt = { x: hands[-s].x - r.x * s * 0.3 + f.x * 0.08, y: hands[-s].y - r.y * s * 0.3 + f.y * 0.08, z: hands[-s].z - 0.05 };
        pole = { [s]: Pl(s, 0.3, 0.35, -1), [-s]: Pl(-s, -0.2, 1, -0.3) };
      } else {
        hands[1] = C(1, 0.76, 0.1, -0.5 + tap + scroll); hands[-1] = C(-1, 0.72, 0.1, -0.53 - tap + scroll);
        pole = { [-1]: Pl(-1, 0.3, 0.35, -1), 1: Pl(1, 0.3, 0.35, -1) }; g.palmAt = null;
      }
      nod = 0.5 * env; hk = 10; break;
    }
    case 'ballSpin': {
      const hs = dh, wob = 0.05 * Math.sin(g.t * 7);
      hands[hs] = { x: J.sh[hs].x + f.x * 0.25 * A + r.x * hs * 0.08, y: J.sh[hs].y + f.y * 0.25 * A + r.y * hs * 0.08, z: shZ + 0.95 * A + wob };
      if (g.t < 0.4 || g.t > g.dur - 0.4) hands[-hs] = { x: hands[hs].x - r.x * hs * 0.3, y: hands[hs].y - r.y * hs * 0.3, z: hands[hs].z - 0.1 };
      nod = -0.32 * env; pole = { [hs]: Pl(hs, 0.1, 0.8, -1) }; g.spinAt = { x: hands[hs].x, y: hands[hs].y, z: hands[hs].z + 0.42 }; hk = 14; break;
    }
    // pulling the shorts up
    case 'shortsTug': { const pull = Math.max(0, Math.sin(u * Math.PI * 2)); for (const s of [-1, 1]) { const h = hipHand(s); hands[s] = { x: h.x + f.x * 0.05, y: h.y + f.y * 0.05, z: h.z + 0.05 + 0.18 * pull }; } pole = out(0.1); nod = 0.15 * env; break; }
    // fixing the headband: both hands to the temples, pushing it back
    case 'headbandFix': { const push = smooth(u * 2) * (1 - smooth(u * 2 - 1)); for (const s of [-1, 1]) hands[s] = F(s, R * 0.7 - 0.25 * push, R * 0.8, 0.08 + 0.04 * push); pole = { [-1]: Pl(-1, 1, 0.45, -0.6), 1: Pl(1, 1, 0.45, -0.6) }; nod = 0.1 * env; hk = 16; break; }
    // crouched down tying a shoe (a whole-body pose: any step ends it)
    case 'tieShoe': {
      const ft = p.feet?.[0] || { x: p.pos.x, y: p.pos.y }, tie = Math.sin(g.t * 6) * 0.06;
      for (const s of [-1, 1]) hands[s] = { x: ft.x + f.x * 0.25 + r.x * s * (0.1 + tie), y: ft.y + f.y * 0.25 + r.y * s * (0.1 + tie), z: 0.45 + Math.abs(tie) };
      pole = out(0); nod = 0.4 * env; hk = 10; break;
    }
    // sitting down on the court: hips on the floor, legs out, leaning back on the hands (wanting to move ends it)
    case 'sitDown': {
      for (const s of [-1, 1]) hands[s] = { x: J.hipC.x - f.x * 0.75 + r.x * s * 0.75, y: J.hipC.y - f.y * 0.75 + r.y * s * 0.75, z: 0.25 };
      pole = poles((s) => Pl(s, 0.4, 0.6, 0)); nod = 0.15; hk = 8; break;
    }
    // ---------------------------------------------------------------- two people
    // dap / fistBump / highFive: reach out toward them; once both are doing the same one within reach, both
    // hands meet at the midpoint between the shoulders (chest height, or overhead for a high five), then drop
    case 'chestBump': {
      if (!g.q) { const q = pairPartner(p, g); if (q) { g.q = q; g.pt = 0; g.dur = Math.max(g.dur, g.t + 0.8); } }
      const bump = g.q ? (g.pt += dt, Math.max(0, Math.sin(Math.min(1, g.pt / 0.5) * Math.PI))) : 0;
      for (const s of [-1, 1]) hands[s] = { x: J.hipC.x - f.x * 0.3 + r.x * s * (d.hipHalf + 0.45), y: J.hipC.y - f.y * 0.3 + r.y * s * (d.hipHalf + 0.45), z: J.hipC.z + 0.35 };
      pole = out(-0.2); headAbs = look(toAt); nod = -0.15 * env; lean = { f: (0.1 + 0.32 * bump) * env, r: 0 }; shrug = sym(-0.15 * env); hk = 18;
      if (g.q && g.pt > 0.75) { p.gesture = null; return ov; }
      break;
    }
    case 'dap': case 'fistBump': case 'highFive': {
      const P2 = PAIRS[g.kind], high = P2.up === 'high';
      if (g.side == null) g.side = toAt != null && Math.sin(toAt - ta) < -0.6 ? -1 : 1;
      const s = g.side, sh = J.sh[s];
      if (!g.q) { const q = pairPartner(p, g); if (q) { g.q = q; g.qs = q.gesture.side ?? (Math.sin(Math.atan2(p.pos.y - q.pos.y, p.pos.x - q.pos.x) - q.torsoAng) < -0.6 ? -1 : 1); g.pt = 0; g.dur = Math.max(g.dur, g.t + 0.7); } }
      if (g.q) {
        g.pt += dt;
        const q = g.q, qs = q.J.sh[g.qs] || q.J.sh[1];
        const Aq = q.d?.armLen || A;
        const M = { x: (sh.x + qs.x) / 2, y: (sh.y + qs.y) / 2, z: high ? (sh.z + qs.z) / 2 + 0.72 * Math.min(A, Aq) : (J.chest.z + (q.J.chest?.z ?? J.chest.z)) / 2 + P2.dz };
        let nx = qs.x - sh.x, ny = qs.y - sh.y; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        // (the wrists stop short of the midpoint so the hands, not the wrists, meet; then a slap through)
        const pt = g.pt, inn = pt < 0.2 ? -0.18 : pt < 0.34 ? -0.06 : -0.3, drop = smooth((pt - 0.34) / 0.25);
        hands[s] = { x: M.x + nx * inn - nx * 0.4 * drop, y: M.y + ny * inn - ny * 0.4 * drop, z: M.z - 1.2 * drop };
        if (pt > 0.62) { p.gesture = null; return ov; }
        hk = pt < 0.34 ? 22 : 14;
      } else {
        const a = toAt ?? ta;
        hands[s] = high ? { x: sh.x + Math.cos(a) * 0.3 * A, y: sh.y + Math.sin(a) * 0.3 * A, z: shZ + 0.8 * A } : { x: sh.x + Math.cos(a) * 0.62 * A, y: sh.y + Math.sin(a) * 0.62 * A, z: J.chest.z + 0.1 + P2.dz * 0.5 };
      }
      pole = { [s]: Pl(s, -0.3, 0.6, -1) }; headAbs = look(toAt); hk = Math.max(hk, 14); break;
    }
  }
  const res = { ...ov };
  if (Object.keys(hands).length) { res.hands = hands; res.handK = hk; if (pole) res.elbowPole = pole; }
  if (headAbs != null && ov.headAbs == null) res.headAbs = headAbs;
  if (nod != null && ov.nod == null) res.nod = nod;
  if (g.kind === 'knees') { res.crouch = 0.4; res.lean = { f: 0.35, r: 0 }; }
  if (g.kind === 'tieShoe') { res.crouch = 0.85 * env; res.lean = { f: 0.5 * env, r: 0 }; }
  if (g.kind === 'slapFloor') res.crouch = 0.6 * env;
  if (g.kind === 'helpUp') res.crouch = 0.3 * env;
  if (g.kind === 'bendOver') res.crouch = 0.08 + 0.22 * env;
  if (g.kind === 'crouchRest') { res.crouch = 0.92 * env; res.lean = { f: 0.22 * env, r: 0 }; }
  if (g.kind === 'flatOut' && g.t > 0.45) {
    const ta2 = p.torsoAng, f2 = { x: Math.cos(ta2), y: Math.sin(ta2) }, r2 = { x: -f2.y, y: f2.x }, k2 = d.kH || 1, leg = d.thigh + d.shin;
    res.sit = { x: p.pos.x, y: p.pos.y, z: 0.05, a: ta2 }; res.lie = true; res.crouch = 0; res.nod = 0; res.headAbs = ta2;
    res.leanAbs = { x: -f2.x * 2.4 * k2, y: -f2.y * 2.4 * k2 };
    res.feet = { 1: { x: p.pos.x + f2.x * leg * 0.9 + r2.x * 0.22, y: p.pos.y + f2.y * leg * 0.9 + r2.y * 0.22, z: 0.12 }, '-1': { x: p.pos.x + f2.x * leg * 0.86 - r2.x * 0.26, y: p.pos.y + f2.y * leg * 0.86 - r2.y * 0.26, z: 0.12 } };
    res.kneeHint = { x: 0, y: 0, z: 1 };
  }
  if (g.kind === 'sitDown' && g.t > 0.25) { const ta2 = p.torsoAng, f2 = { x: Math.cos(ta2), y: Math.sin(ta2) }, r2 = { x: -f2.y, y: f2.x }; res.sit = { x: p.pos.x, y: p.pos.y, z: 0.05, a: ta2 }; res.feet = { 1: { x: p.pos.x + f2.x * 1.9 + r2.x * 0.45, y: p.pos.y + f2.y * 1.9 + r2.y * 0.45, z: 0 }, '-1': { x: p.pos.x + f2.x * 1.7 - r2.x * 0.45, y: p.pos.y + f2.y * 1.7 - r2.y * 0.45, z: 0 } }; res.lean = { f: -0.25, r: 0 }; }
  if (g.kind === 'ballSpin' && g.spinAt) res.spinBall = g.spinAt;
  if (g.kind === 'texting' && p.ball && g.palmAt) res.palmBall = g.palmAt;
  if (wrist && !ov.wrist) res.wrist = wrist;
  if (shrug && !ov.shrug) res.shrug = shrug;
  if (twist != null && ov.torsoTwist == null) res.torsoTwist = twist;
  if (lean && !ov.lean) res.lean = lean;
  return res;
}
