// The dunk library. A dunk is a path for the ball through the athlete's own body frame - origin at
// the middle of the shoulders, f = where the torso faces, r = toward the hand that has the ball,
// u = up, all in ARM LENGTHS so every body gets its own size of windmill - plus which hand(s) hold
// it on each stretch, how the legs and torso move, and how long it takes. The last stretch of every
// path runs into the "pre-slam" point over the front of the rim (back / up of it, per dunk), then
// the slam drives it down through.
//
//   keys: [at (0..1 of the wind-up), f, r, u, grip, who]   who: 's' ball hand / 'o' other / 'b' both
//         grips: 'two' (hands at the sides), 'palm' (on top / behind), 'sling' (one hand, ball out at
//         the end of the arm: a windmill), 'cuff' (wrist curled round it), 'under' (palm up)
//   time:  nominal wind-up seconds (x the athlete's wind-up scale x their skill with it)
//   pre:   where the last stretch comes from: back (away from the rim) / up of the slam point (ft)
//   hands: hands on the ball at the slam; swap: the OTHER hand dunks it (after a transfer)
//   margin: extra height it needs; power / flash: its character (-1..1); diff: inherent difficulty
//   appeal: how readily a neutral athlete picks it; simpler: what it degrades to without the time
//   rot:   degrees of rotation in the air; cap: which per-technique capability set it uses
//   legs(k, c) / lean(k): cues through the wind-up (k 0..1); c = { free, take, s } leg sides
//   circle: the path is a big arm circle (shown tilted toward the camera when seen end-on)
//   swing: one hand whips the ball round - the grip can fail (palmed / cuffed, see dunk/tracks.js);
//          g: the pull on the hand at its normal pace (in g; rushing it grows with the square of the speed)
//
// PROVISIONAL numbers (timing, margins, appeal) until the official statistics index exists.

const L = (o) => o;   // (readability)

// leg / torso cue helpers
const knee = (side, amt) => ({ side, amt });
const ramp = (k, a, b) => Math.max(0, Math.min(1, (k - a) / Math.max(1e-3, b - a)));
const bell = (k, a, b, c) => (k < b ? ramp(k, a, b) : 1 - ramp(k, b, c));

export const DUNKS = {
  // ------------------------------------------------------------ fundamentals
  oneHand: L({ label: 'one-hand dunk', hands: 1, time: 0.16, margin: 0, power: 0.1, flash: 0, diff: 1, appeal: 1,
    keys: [[0.55, 0.2, 0.25, 0.85, 'palm', 's']], pre: { back: 0.3, up: 0.45 } }),
  twoHand: L({ label: 'two-hand dunk', hands: 2, time: 0.16, margin: 0.05, power: 0.4, flash: 0.1, diff: 1, appeal: 0.96,
    keys: [[0.55, 0.1, 0, 0.9, 'two', 'b']], pre: { back: 0.3, up: 0.45 } }),
  standing: L({ label: 'standing dunk', hands: 2, time: 0.16, margin: 0.03, power: 0.3, flash: -0.2, diff: 0.95, appeal: 1, standing: true,
    keys: [[0.55, 0.1, 0, 0.9, 'two', 'b']], pre: { back: 0.3, up: 0.45 } }),
  dropIn: L({ label: 'drop-in dunk', hands: 1, time: 0.12, margin: -0.06, power: -0.7, flash: -0.6, diff: 1.25, appeal: 0.7,
    keys: [], pre: { back: 0.15, up: 0.25 }, slamK: 0.35 }),
  extend: L({ label: 'extended-arm dunk', hands: 1, time: 0.18, margin: 0.05, power: 0.2, flash: 0.45, diff: 1.35, appeal: 0.75,
    keys: [[0.5, 0.35, 0.25, 0.9, 'palm', 's']], pre: { back: 0.25, up: 0.4 },
    lean: (k) => ({ f: 0.1 + 0.2 * k, r: 0 }) }),
  reverse: L({ label: 'reverse dunk', hands: 1, time: 0.22, margin: 0.15, power: 0.3, flash: 0.6, diff: 1.6, appeal: 0.8, under: true,
    keys: [[0.5, -0.05, 0.25, 0.95, 'palm', 's']], pre: { back: 0.3, up: 0.55 },
    legs: (k, c) => ({ back: { side: 0, amt: 0.35 } }), lean: (k) => ({ f: -0.25, r: 0 }) }),
  reverse2: L({ label: 'two-hand reverse', hands: 2, time: 0.24, margin: 0.2, power: 0.7, flash: 0.55, diff: 1.55, appeal: 0.75, under: true, cap: 'reverse',
    keys: [[0.5, -0.1, 0, 0.95, 'two', 'b']], pre: { back: 0.35, up: 0.6 },
    legs: (k, c) => ({ back: { side: 0, amt: 0.4 } }), lean: (k) => ({ f: -0.3, r: 0 }) }),

  // ------------------------------------------------------------ power
  power: L({ label: 'two-hand power slam', hands: 2, time: 0.24, margin: 0.25, power: 1, flash: 0.35, diff: 1.05, appeal: 0.84,
    keys: [[0.4, -0.2, 0, 0.9, 'two', 'b'], [0.78, -0.3, 0, 0.85, 'two', 'b']], pre: { back: 0.55, up: 0.7 }, slamK: 1.15,
    legs: (k, c) => ({ tuck: 0.3 + 0.2 * k, wide: 0.35 }), lean: (k) => ({ f: k < 0.8 ? -0.2 : 0.5, r: 0 }) }),
  tomahawk: L({ label: 'tomahawk', swing: true, g: 22, swing: true, hands: 1, time: 0.3, margin: 0.2, power: 0.85, flash: 0.6, diff: 1.35, appeal: 0.78, simpler: ['oneHand'],
    keys: [[0.3, 0.0, 0.2, 0.95, 'palm', 's'], [0.62, -0.55, 0.2, 0.72, 'palm', 's'], [0.82, -0.5, 0.2, 0.8, 'palm', 's']], pre: { back: 0.5, up: 0.75 }, slamK: 1.1,
    // free knee high, takeoff leg trailing back, body arched like a bow - then everything snaps forward
    legs: (k, c) => ({ knee: knee(c.free, 0.95), back: { side: c.take, amt: 0.7 * (1 - ramp(k, 0.85, 1)) } }),
    lean: (k) => ({ f: k < 0.82 ? -0.28 * ramp(k, 0.2, 0.6) : 0.5, r: 0 }) }),
  tomahawk2: L({ label: 'two-hand tomahawk', swing: true, g: 24, swing: true, hands: 2, time: 0.32, margin: 0.28, power: 1, flash: 0.55, diff: 1.3, appeal: 0.74, simpler: ['power', 'twoHand'], cap: 'tomahawk',
    keys: [[0.3, 0.0, 0, 0.95, 'two', 'b'], [0.62, -0.5, 0, 0.72, 'two', 'b'], [0.82, -0.45, 0, 0.8, 'two', 'b']], pre: { back: 0.55, up: 0.8 }, slamK: 1.2,
    legs: (k, c) => ({ knee: knee(c.free, 0.85), back: { side: c.take, amt: 0.6 * (1 - ramp(k, 0.85, 1)) } }),
    lean: (k) => ({ f: k < 0.82 ? -0.3 * ramp(k, 0.2, 0.6) : 0.55, r: 0 }) }),
  cockBack: L({ label: 'cock-back', swing: true, g: 34, swing: true, hands: 1, time: 0.4, margin: 0.25, power: 0.95, flash: 0.75, diff: 1.45, appeal: 0.7, simpler: ['tomahawk', 'oneHand'], cap: 'cockBack',
    keys: [[0.25, 0.0, 0.25, 0.95, 'palm', 's'], [0.5, -0.72, 0.28, 0.55, 'palm', 's'], [0.84, -0.72, 0.28, 0.6, 'palm', 's']], pre: { back: 0.55, up: 0.8 }, slamK: 1.2,
    legs: (k, c) => ({ knee: knee(c.free, 1), back: { side: c.take, amt: 0.8 * (1 - ramp(k, 0.86, 1)) } }),
    lean: (k) => ({ f: k < 0.84 ? -0.34 * ramp(k, 0.15, 0.5) : 0.55, r: 0 }) }),
  clutch: L({ label: 'double clutch', hands: 1, time: 0.46, margin: 0.2, power: 0.6, flash: 0.75, diff: 1.5, appeal: 0.62, simpler: ['tomahawk', 'oneHand'],
    // up to the rim, pulled back down to the waist (the pump), up again and in
    keys: [[0.22, 0.45, 0.15, 0.85, 'two', 'b'], [0.48, 0.35, 0.05, -0.3, 'two', 'b'], [0.7, 0.1, 0.15, 0.6, 'two', 'b'], [0.86, 0.05, 0.25, 0.9, 'palm', 's']], pre: { back: 0.35, up: 0.5 },
    legs: (k, c) => ({ tuck: 0.35 + 0.25 * bell(k, 0.3, 0.5, 0.8), knee: knee(c.free, 0.6) }), lean: (k) => ({ f: k < 0.5 ? 0.15 : -0.05, r: 0 }) }),
  sideArm: L({ label: 'side-arm slam', swing: true, g: 10, swing: true, hands: 1, time: 0.32, margin: 0.18, power: 0.7, flash: 0.5, diff: 1.3, appeal: 0.6, simpler: ['oneHand'],
    keys: [[0.35, 0.05, 0.95, 0.05, 'sling', 's'], [0.7, 0.3, 0.75, 0.55, 'sling', 's']], pre: { back: 0.3, up: 0.5 }, slamK: 1.05,
    legs: (k, c) => ({ knee: knee(c.free, 0.7), wide: 0.25 }), lean: (k) => ({ f: 0.1, r: -0.25 * bell(k, 0.1, 0.4, 0.9) }) }),

  // ------------------------------------------------------------ style
  windmill: L({ label: 'windmill', swing: true, g: 35, swing: true, hands: 1, time: 0.44, margin: 0.25, power: 0.75, flash: 0.9, diff: 1.55, appeal: 0.62, simpler: ['tomahawk', 'oneHand'], circle: true,
    // the straight arm sweeps a full circle on the ball side: down in front, past the hip, up behind, over
    keys: [[0.15, 0.55, 0.3, 0.55, 'sling', 's'], [0.33, 0.9, 0.45, -0.15, 'sling', 's'], [0.5, 0.25, 0.55, -0.8, 'sling', 's'], [0.66, -0.55, 0.55, -0.45, 'sling', 's'], [0.82, -0.6, 0.45, 0.5, 'sling', 's']],
    pre: { back: 0.45, up: 0.7 }, slamK: 1.1,
    legs: (k, c) => ({ knee: knee(c.free, 0.8), tuck: 0.2 + 0.3 * bell(k, 0.2, 0.55, 0.95) }),
    lean: (k) => ({ f: k < 0.85 ? -0.12 : 0.45, r: 0 }) }),
  backscratcher: L({ label: 'backscratcher', swing: true, g: 25, swing: true, hands: 1, time: 0.36, margin: 0.25, power: 0.6, flash: 0.75, diff: 1.45, appeal: 0.62, simpler: ['tomahawk', 'oneHand'], cap: 'backscratcher',
    // the ball dropped down the back behind the head, then whipped up and over
    keys: [[0.3, 0.0, 0.2, 0.95, 'palm', 's'], [0.62, -0.42, 0.1, 0.05, 'palm', 's'], [0.82, -0.35, 0.15, 0.6, 'palm', 's']], pre: { back: 0.5, up: 0.7 },
    legs: (k, c) => ({ back: { side: 0, amt: 0.5 * bell(k, 0.2, 0.6, 0.95) }, knee: knee(c.free, 0.5) }),
    lean: (k) => ({ f: k < 0.8 ? -0.32 * ramp(k, 0.2, 0.6) : 0.45, r: 0 }) }),
  cradle: L({ label: 'rock the cradle', swing: true, g: 45, swing: true, hands: 1, time: 0.5, margin: 0.28, power: 0.55, flash: 0.95, diff: 1.65, appeal: 0.55, simpler: ['windmill', 'tomahawk', 'oneHand'], circle: true,
    // cradled against the forearm: rocked down across the body, round on the ball side, up and over
    keys: [[0.2, 0.55, 0.05, -0.15, 'cuff', 's'], [0.4, 0.45, -0.1, -0.65, 'cuff', 's'], [0.58, 0.05, 0.4, -0.85, 'cuff', 's'], [0.76, -0.45, 0.5, -0.1, 'cuff', 's'], [0.9, -0.35, 0.35, 0.75, 'cuff', 's']],
    pre: { back: 0.45, up: 0.7 },
    legs: (k, c) => ({ tuck: 0.4 + 0.2 * bell(k, 0.2, 0.5, 0.9), back: { side: c.take, amt: 0.35 } }), lean: (k) => ({ f: k < 0.5 ? 0.15 : -0.1, r: 0 }) }),
  liberty: L({ label: 'Statue of Liberty', hands: 1, time: 0.3, margin: 0.12, power: 0.4, flash: 0.8, diff: 1.35, appeal: 0.6, simpler: ['extend', 'oneHand'],
    // the ball up on a straight arm from takeoff, held high all the way in
    keys: [[0.25, 0.15, 0.2, 0.98, 'palm', 's'], [0.8, 0.25, 0.2, 0.97, 'palm', 's']], pre: { back: 0.2, up: 0.5 },
    legs: (k, c) => ({ knee: knee(c.free, 0.9), back: { side: c.take, amt: 0.75 } }), lean: (k) => ({ f: -0.1, r: 0 }) }),

  // ------------------------------------------------------------ transfers (the other hand dunks it)
  switchHands: L({ label: 'switch hands', hands: 1, swap: true, time: 0.32, margin: 0.18, power: 0.35, flash: 0.6, diff: 1.4, appeal: 0.6, simpler: ['oneHand'], cap: 'switchHands',
    keys: [[0.3, 0.5, 0.0, 0.1, 'two', 'b'], [0.55, 0.2, -0.3, 0.65, 'palm', 'o'], [0.8, 0.1, -0.25, 0.95, 'palm', 'o']], pre: { back: 0.3, up: 0.5 },
    legs: (k, c) => ({ tuck: 0.35, knee: knee(c.free, 0.6) }) }),
  behindBack: L({ label: 'behind the back', swing: true, g: 32, swing: true, hands: 1, swap: true, time: 0.5, margin: 0.28, power: 0.35, flash: 1, diff: 1.75, appeal: 0.5, simpler: ['switchHands', 'oneHand'],
    keys: [[0.22, -0.05, 0.6, -0.7, 'palm', 's'], [0.42, -0.5, 0.0, -0.85, 'two', 'b'], [0.6, -0.05, -0.6, -0.65, 'palm', 'o'], [0.8, 0.1, -0.3, 0.8, 'palm', 'o']],
    pre: { back: 0.35, up: 0.55 },
    legs: (k, c) => ({ tuck: 0.45 * bell(k, 0.1, 0.42, 0.8), back: { side: 0, amt: 0.25 } }), lean: (k) => ({ f: 0.18 * bell(k, 0.1, 0.42, 0.75), r: 0 }) }),
  betweenLegs: L({ label: 'between the legs', swing: true, g: 36, swing: true, hands: 1, swap: true, time: 0.56, margin: 0.32, power: 0.4, flash: 1, diff: 1.85, appeal: 0.48, simpler: ['switchHands', 'oneHand'],
    // the ball-side knee comes up high; the ball goes down outside that thigh, under it between the
    // legs to the other hand, and up the other side (the Eastbay)
    keys: [[0.2, 0.35, 0.5, -0.78, 'palm', 's'], [0.42, 0.4, 0.05, -0.92, 'two', 'b'], [0.6, 0.3, -0.5, -0.8, 'palm', 'o'], [0.8, 0.15, -0.3, 0.8, 'palm', 'o']],
    pre: { back: 0.35, up: 0.55 },
    legs: (k, c) => ({ knee: knee(c.s, 1.05 * bell(k, 0.05, 0.3, 0.7)), back: { side: -c.s, amt: 0.35 }, tuck: 0.15 }),
    lean: (k) => ({ f: 0.28 * bell(k, 0.05, 0.4, 0.75), r: 0 }) }),

  // ------------------------------------------------------------ rotation (F, or chosen; combine with the others)
  d360: L({ label: '360', hands: 1, rot: 360, time: 0.3, margin: 0.22, power: 0.5, flash: 0.95, diff: 1.6, appeal: 0.55, simpler: ['d180', 'oneHand'], cap: 'd360',
    // tucked tight against the chest while the head and shoulders lead the turn, then up and in
    keys: [[0.15, 0.4, 0.0, -0.1, 'two', 'b'], [0.7, 0.4, 0.0, -0.05, 'two', 'b'], [0.86, 0.1, 0.2, 0.85, 'palm', 's']], pre: { back: 0.3, up: 0.5 },
    legs: (k, c) => ({ tuck: 0.55 * bell(k, 0.05, 0.4, 0.85) }) }),
  d180: L({ label: '180', hands: 2, rot: 180, time: 0.26, margin: 0.22, power: 0.6, flash: 0.7, diff: 1.45, appeal: 0.58, simpler: ['twoHand'], cap: 'd180',
    keys: [[0.2, 0.35, 0, -0.05, 'two', 'b'], [0.7, 0.0, 0, 0.9, 'two', 'b']], pre: { back: 0.35, up: 0.55 },
    legs: (k, c) => ({ tuck: 0.4 * bell(k, 0.05, 0.4, 0.85), back: { side: 0, amt: 0.3 * ramp(k, 0.6, 1) } }), lean: (k) => ({ f: -0.25 * ramp(k, 0.5, 1), r: 0 }) }),

  // ============================================================ the realism overhaul's additions (docs/requests/03-scoring.md
  // section 20): each one its own path through the body frame and its own body cues - a different silhouette
  // in the air, not a renamed or mirrored copy. `cap` points at the existing skill family it draws on.

  // ------------------------------------------------------------ quick finishes
  flush: L({ label: 'quick flush', hands: 1, time: 0.13, margin: -0.02, power: 0.35, flash: -0.2, diff: 1, appeal: 0.85, cap: 'oneHand',
    // carried tight at the chest, snapped straight up and through - no lift overhead
    keys: [[0.45, 0.3, 0.25, 0.1, 'palm', 's'], [0.75, 0.25, 0.25, 0.7, 'palm', 's']], pre: { back: 0.25, up: 0.35 }, slamK: 1.05 }),
  flush2: L({ label: 'two-hand flush', hands: 2, time: 0.14, margin: 0.03, power: 0.55, flash: -0.15, diff: 1, appeal: 0.85, cap: 'twoHand',
    keys: [[0.45, 0.35, 0, 0.1, 'two', 'b'], [0.75, 0.25, 0, 0.7, 'two', 'b']], pre: { back: 0.25, up: 0.35 }, slamK: 1.1,
    legs: (k, c) => ({ tuck: 0.25 }) }),
  standing1: L({ label: 'standing one-hander', hands: 1, time: 0.15, margin: 0, power: 0.3, flash: -0.1, diff: 0.95, appeal: 0.95, standing: true, cap: 'standing',
    keys: [[0.55, 0.15, 0.25, 0.9, 'palm', 's']], pre: { back: 0.3, up: 0.45 } }),
  standingPower: L({ label: 'standing power slam', hands: 2, time: 0.22, margin: 0.12, power: 0.95, flash: 0.1, diff: 1.05, appeal: 0.85, standing: true, cap: 'power',
    // gathered down low between the knees, then exploded up on two hands
    keys: [[0.3, 0.25, 0, -0.35, 'two', 'b'], [0.72, 0.0, 0, 0.9, 'two', 'b']], pre: { back: 0.35, up: 0.55 }, slamK: 1.15,
    legs: (k, c) => ({ tuck: 0.35 * (1 - ramp(k, 0.3, 0.8)), wide: 0.35 }) }),

  // ------------------------------------------------------------ power
  throwdown: L({ label: 'two-hand throwdown', hands: 2, time: 0.28, margin: 0.2, power: 0.95, flash: 0.3, diff: 1.1, appeal: 0.78, cap: 'power', simpler: ['power', 'twoHand'],
    // swung up from the waist on straight arms in front of the body, over the top, and thrown down
    keys: [[0.3, 0.5, 0, -0.6, 'two', 'b'], [0.62, 0.6, 0, 0.45, 'two', 'b'], [0.86, 0.15, 0, 0.9, 'two', 'b']], pre: { back: 0.45, up: 0.65 }, slamK: 1.2,
    legs: (k, c) => ({ tuck: 0.3, wide: 0.3 }), lean: (k) => ({ f: k < 0.6 ? 0.2 : -0.1, r: 0 }) }),
  pumpPower: L({ label: 'double-pump power slam', hands: 2, time: 0.46, margin: 0.25, power: 0.95, flash: 0.55, diff: 1.4, appeal: 0.6, cap: 'clutch', simpler: ['power', 'twoHand'],
    // up toward the rim, pumped back down to the chest on two hands, then thrown down hard
    keys: [[0.25, 0.45, 0, 0.85, 'two', 'b'], [0.5, 0.4, 0, 0.05, 'two', 'b'], [0.82, -0.15, 0, 0.85, 'two', 'b']], pre: { back: 0.45, up: 0.7 }, slamK: 1.2,
    legs: (k, c) => ({ tuck: 0.3 + 0.3 * bell(k, 0.3, 0.5, 0.8) }), lean: (k) => ({ f: k < 0.5 ? 0.15 : -0.15, r: 0 }) }),
  cockBack2: L({ label: 'two-hand cock-back', swing: true, g: 36, hands: 2, time: 0.42, margin: 0.3, power: 1, flash: 0.7, diff: 1.5, appeal: 0.6, simpler: ['tomahawk2', 'power', 'twoHand'], cap: 'cockBack',
    keys: [[0.25, 0.0, 0, 0.95, 'two', 'b'], [0.5, -0.7, 0, 0.5, 'two', 'b'], [0.84, -0.7, 0, 0.6, 'two', 'b']], pre: { back: 0.6, up: 0.85 }, slamK: 1.25,
    legs: (k, c) => ({ knee: knee(c.free, 0.95), back: { side: c.take, amt: 0.75 * (1 - ramp(k, 0.86, 1)) } }),
    lean: (k) => ({ f: k < 0.84 ? -0.36 * ramp(k, 0.15, 0.5) : 0.55, r: 0 }) }),
  superman: L({ label: 'superman', hands: 2, time: 0.24, margin: 0.12, power: 0.5, flash: 0.6, diff: 1.4, appeal: 0.55, cap: 'extend', simpler: ['extend', 'twoHand'],
    // laid out flat toward the rim, both arms stretched straight ahead, legs trailing
    keys: [[0.45, 0.8, 0, 0.6, 'two', 'b'], [0.85, 0.6, 0, 0.85, 'two', 'b']], pre: { back: 0.15, up: 0.35 },
    legs: (k, c) => ({ back: { side: 0, amt: 0.75 * ramp(k, 0, 0.4) } }), lean: (k) => ({ f: 0.45 * ramp(k, 0, 0.5), r: 0 }) }),

  // ------------------------------------------------------------ the tomahawk family
  sideHawk: L({ label: 'side-cocked tomahawk', swing: true, g: 24, hands: 1, time: 0.32, margin: 0.2, power: 0.85, flash: 0.65, diff: 1.4, appeal: 0.62, cap: 'tomahawk', simpler: ['tomahawk', 'oneHand'],
    // cocked out to the side and back at shoulder height (not over the head), swung round and down
    keys: [[0.3, 0.05, 0.8, 0.75, 'palm', 's'], [0.6, -0.3, 0.75, 0.75, 'palm', 's'], [0.84, -0.3, 0.5, 0.85, 'palm', 's']], pre: { back: 0.45, up: 0.7 }, slamK: 1.1,
    legs: (k, c) => ({ knee: knee(c.free, 0.8), back: { side: c.take, amt: 0.5 * (1 - ramp(k, 0.85, 1)) } }),
    lean: (k) => ({ f: k < 0.84 ? -0.15 : 0.45, r: -0.22 * bell(k, 0.1, 0.5, 0.9) }) }),
  cuffHawk: L({ label: 'cuffed tomahawk', swing: true, g: 26, hands: 1, time: 0.34, margin: 0.2, power: 0.85, flash: 0.65, diff: 1.45, appeal: 0.55, cap: 'tomahawk', simpler: ['tomahawk', 'oneHand'],
    // cuffed against the wrist down at the hip, swung up past the ear and back, then over
    keys: [[0.25, 0.35, 0.45, -0.45, 'cuff', 's'], [0.55, -0.2, 0.35, 0.65, 'cuff', 's'], [0.8, -0.45, 0.25, 0.8, 'cuff', 's']], pre: { back: 0.5, up: 0.75 }, slamK: 1.1,
    legs: (k, c) => ({ knee: knee(c.free, 0.85), back: { side: c.take, amt: 0.6 * (1 - ramp(k, 0.85, 1)) } }),
    lean: (k) => ({ f: k < 0.8 ? -0.25 * ramp(k, 0.3, 0.7) : 0.5, r: 0 }) }),
  reachHawk: L({ label: 'long tomahawk', swing: true, g: 22, hands: 1, time: 0.32, margin: 0.15, power: 0.8, flash: 0.7, diff: 1.45, appeal: 0.55, cap: 'tomahawk', simpler: ['tomahawk', 'extend', 'oneHand'],
    // the tomahawk from far out: cocked back, then reached way out in front over the rim
    keys: [[0.3, 0.0, 0.2, 0.95, 'palm', 's'], [0.6, -0.5, 0.2, 0.75, 'palm', 's'], [0.86, 0.3, 0.2, 0.95, 'palm', 's']], pre: { back: 0.15, up: 0.35 }, slamK: 1.05,
    legs: (k, c) => ({ knee: knee(c.free, 0.9), back: { side: c.take, amt: 0.8 } }),
    lean: (k) => ({ f: k < 0.6 ? -0.25 * ramp(k, 0.2, 0.6) : 0.55, r: 0 }) }),

  // ------------------------------------------------------------ windmills
  windmill2: L({ label: 'two-hand windmill', swing: true, g: 30, hands: 2, time: 0.48, margin: 0.3, power: 0.9, flash: 0.9, diff: 1.65, appeal: 0.55, cap: 'windmill', simpler: ['tomahawk2', 'power', 'twoHand'], circle: true,
    // both hands on the ball, the full circle down in front, between the knees, up behind and over
    keys: [[0.15, 0.55, 0, 0.55, 'two', 'b'], [0.33, 0.85, 0, -0.2, 'two', 'b'], [0.5, 0.3, 0, -0.85, 'two', 'b'], [0.66, -0.5, 0, -0.4, 'two', 'b'], [0.82, -0.55, 0, 0.5, 'two', 'b']],
    pre: { back: 0.5, up: 0.75 }, slamK: 1.2,
    legs: (k, c) => ({ wide: 0.45 * bell(k, 0.25, 0.5, 0.75), tuck: 0.2 + 0.25 * bell(k, 0.2, 0.55, 0.95) }), lean: (k) => ({ f: k < 0.85 ? -0.1 : 0.45, r: 0 }) }),
  reverseMill: L({ label: 'reverse windmill', swing: true, g: 37, hands: 1, time: 0.48, margin: 0.28, power: 0.7, flash: 0.95, diff: 1.7, appeal: 0.5, cap: 'windmill', simpler: ['windmill', 'tomahawk', 'oneHand'], circle: true,
    // the circle the other way round: up over the top, down behind the back, forward under the hip, up in front
    keys: [[0.15, 0.3, 0.35, 0.95, 'sling', 's'], [0.32, -0.45, 0.5, 0.6, 'sling', 's'], [0.48, -0.55, 0.55, -0.4, 'sling', 's'], [0.64, 0.1, 0.55, -0.85, 'sling', 's'], [0.8, 0.7, 0.45, -0.05, 'sling', 's'], [0.9, 0.45, 0.3, 0.75, 'palm', 's']],
    pre: { back: 0.25, up: 0.45 },
    legs: (k, c) => ({ knee: knee(c.free, 0.75), tuck: 0.2 + 0.3 * bell(k, 0.3, 0.6, 0.95) }), lean: (k) => ({ f: k < 0.5 ? -0.15 : 0.25, r: 0 }) }),
  sideMill: L({ label: 'side windmill', swing: true, g: 33, hands: 1, time: 0.46, margin: 0.26, power: 0.6, flash: 0.9, diff: 1.65, appeal: 0.5, cap: 'windmill', simpler: ['sideArm', 'windmill', 'oneHand'], circle: true,
    // the arm circles across the front of the body instead of beside it: out wide, down, across the hips, up the far side, over
    keys: [[0.15, 0.3, 0.6, 0.85, 'sling', 's'], [0.32, 0.3, 0.95, 0.0, 'sling', 's'], [0.48, 0.35, 0.5, -0.8, 'sling', 's'], [0.62, 0.4, -0.25, -0.65, 'sling', 's'], [0.76, 0.3, -0.45, 0.35, 'sling', 's'], [0.88, 0.15, 0.1, 0.95, 'palm', 's']],
    pre: { back: 0.3, up: 0.5 },
    legs: (k, c) => ({ knee: knee(c.free, 0.6), wide: 0.3 }), lean: (k) => ({ f: 0.1, r: -0.25 * bell(k, 0.1, 0.35, 0.6) + 0.2 * bell(k, 0.5, 0.7, 0.9) }) }),
  bigMill: L({ label: 'extended windmill', swing: true, g: 38, hands: 1, time: 0.52, margin: 0.3, power: 0.75, flash: 0.95, diff: 1.7, appeal: 0.5, cap: 'windmill', simpler: ['windmill', 'extend', 'oneHand'], circle: true,
    // the windmill drawn big and late, finished with the arm stretched out over the rim
    keys: [[0.12, 0.6, 0.35, 0.7, 'sling', 's'], [0.3, 1.0, 0.5, -0.1, 'sling', 's'], [0.48, 0.3, 0.6, -0.9, 'sling', 's'], [0.64, -0.6, 0.6, -0.5, 'sling', 's'], [0.8, -0.7, 0.5, 0.6, 'sling', 's'], [0.92, 0.3, 0.35, 0.98, 'palm', 's']],
    pre: { back: 0.2, up: 0.4 },
    legs: (k, c) => ({ knee: knee(c.free, 0.85), back: { side: c.take, amt: 0.5 } }), lean: (k) => ({ f: k < 0.8 ? -0.12 : 0.55, r: 0 }) }),
  doubleMill: L({ label: 'double windmill', swing: true, g: 42, hands: 1, time: 0.82, margin: 0.38, power: 0.7, flash: 1, diff: 2.15, appeal: 0.35, cap: 'windmill', simpler: ['windmill', 'tomahawk', 'oneHand'], circle: true,
    // two full circles before it goes in: only a huge, long hang time has room for it
    keys: [[0.08, 0.55, 0.3, 0.55, 'sling', 's'], [0.18, 0.9, 0.45, -0.15, 'sling', 's'], [0.27, 0.25, 0.55, -0.8, 'sling', 's'], [0.36, -0.55, 0.55, -0.45, 'sling', 's'], [0.45, -0.3, 0.45, 0.8, 'sling', 's'],
      [0.55, 0.6, 0.35, 0.5, 'sling', 's'], [0.64, 0.9, 0.45, -0.15, 'sling', 's'], [0.73, 0.25, 0.55, -0.8, 'sling', 's'], [0.82, -0.55, 0.55, -0.45, 'sling', 's'], [0.91, -0.6, 0.45, 0.5, 'sling', 's']],
    pre: { back: 0.45, up: 0.7 }, slamK: 1.1,
    legs: (k, c) => ({ knee: knee(c.free, 0.8), tuck: 0.3 + 0.2 * Math.sin(k * Math.PI * 4) ** 2 }), lean: (k) => ({ f: k < 0.9 ? -0.12 : 0.45, r: 0 }) }),

  // ------------------------------------------------------------ clutches, scratches, the cradle's cousins
  hangClutch: L({ label: 'hanging double clutch', hands: 1, time: 0.58, margin: 0.25, power: 0.55, flash: 0.85, diff: 1.65, appeal: 0.5, cap: 'clutch', simpler: ['clutch', 'oneHand'],
    // pulled all the way down to the knees, the body folded round it, hung there, then up and in
    keys: [[0.2, 0.45, 0, 0.8, 'two', 'b'], [0.5, 0.3, 0, -0.85, 'two', 'b'], [0.68, 0.3, 0, -0.8, 'two', 'b'], [0.88, 0.1, 0.15, 0.9, 'palm', 's']], pre: { back: 0.35, up: 0.55 },
    legs: (k, c) => ({ tuck: 0.35 + 0.35 * bell(k, 0.25, 0.55, 0.85) }), lean: (k) => ({ f: 0.3 * bell(k, 0.2, 0.55, 0.85), r: 0 }) }),
  tripleClutch: L({ label: 'triple clutch', hands: 1, time: 0.72, margin: 0.3, power: 0.55, flash: 0.95, diff: 1.95, appeal: 0.38, cap: 'clutch', simpler: ['clutch', 'oneHand'],
    // pumped down to the waist and back up three times before it goes in
    keys: [[0.15, 0.45, 0, 0.8, 'two', 'b'], [0.32, 0.35, 0, -0.2, 'two', 'b'], [0.5, 0.45, 0, 0.75, 'two', 'b'], [0.68, 0.35, 0, -0.3, 'two', 'b'], [0.9, 0.1, 0.2, 0.9, 'palm', 's']], pre: { back: 0.35, up: 0.5 },
    legs: (k, c) => ({ tuck: 0.3 + 0.25 * Math.sin(k * Math.PI * 3) ** 2, knee: knee(c.free, 0.5) }), lean: (k) => ({ f: 0.12, r: 0 }) }),
  backscratcher2: L({ label: 'two-hand backscratcher', swing: true, g: 28, hands: 2, time: 0.38, margin: 0.3, power: 0.8, flash: 0.75, diff: 1.5, appeal: 0.55, simpler: ['tomahawk2', 'power', 'twoHand'], cap: 'backscratcher',
    keys: [[0.3, 0.0, 0, 0.95, 'two', 'b'], [0.62, -0.42, 0, 0.05, 'two', 'b'], [0.82, -0.35, 0, 0.6, 'two', 'b']], pre: { back: 0.55, up: 0.75 }, slamK: 1.15,
    legs: (k, c) => ({ back: { side: 0, amt: 0.55 * bell(k, 0.2, 0.6, 0.95) }, knee: knee(c.free, 0.5) }),
    lean: (k) => ({ f: k < 0.8 ? -0.35 * ramp(k, 0.2, 0.6) : 0.45, r: 0 }) }),
  scoopDunk: L({ label: 'scoop dunk', hands: 1, time: 0.3, margin: 0.12, power: 0.15, flash: 0.55, diff: 1.4, appeal: 0.5, cap: 'extend', simpler: ['oneHand'],
    // scooped up from below the waist palm-up, and flipped over the rim at the top
    keys: [[0.3, 0.5, 0.25, -0.55, 'under', 's'], [0.62, 0.5, 0.2, 0.55, 'under', 's'], [0.86, 0.25, 0.2, 0.92, 'palm', 's']], pre: { back: 0.25, up: 0.45 }, slamK: 0.9,
    legs: (k, c) => ({ knee: knee(c.free, 0.7) }), lean: (k) => ({ f: 0.2 * bell(k, 0, 0.3, 0.7), r: 0 }) }),

  // ------------------------------------------------------------ transfers
  switchBack: L({ label: 'switch-hand tomahawk', swing: true, g: 24, hands: 1, swap: true, time: 0.42, margin: 0.22, power: 0.65, flash: 0.75, diff: 1.55, appeal: 0.5, simpler: ['switchHands', 'oneHand'], cap: 'switchHands',
    // handed across to the other hand in front of the chest, which cocks it back and hammers it
    keys: [[0.25, 0.4, 0, 0.15, 'two', 'b'], [0.5, 0.05, -0.3, 0.85, 'palm', 'o'], [0.72, -0.45, -0.25, 0.72, 'palm', 'o'], [0.88, -0.3, -0.2, 0.85, 'palm', 'o']], pre: { back: 0.45, up: 0.7 }, slamK: 1.05,
    legs: (k, c) => ({ tuck: 0.3, knee: knee(c.free, 0.7) }), lean: (k) => ({ f: k < 0.72 ? -0.2 * ramp(k, 0.4, 0.7) : 0.45, r: 0 }) }),
  underSwitch: L({ label: 'under-the-rim switch', hands: 1, swap: true, under: true, time: 0.36, margin: 0.22, power: 0.35, flash: 0.75, diff: 1.6, appeal: 0.55, simpler: ['reverse', 'oneHand'], cap: 'switchHands',
    // carried under the rim, switched to the far hand, and reversed in on the other side
    keys: [[0.3, 0.35, 0, 0.15, 'two', 'b'], [0.62, 0.0, -0.35, 0.6, 'palm', 'o'], [0.86, -0.1, -0.25, 0.95, 'palm', 'o']], pre: { back: 0.3, up: 0.55 },
    legs: (k, c) => ({ back: { side: 0, amt: 0.35 } }), lean: (k) => ({ f: -0.25 * ramp(k, 0.3, 0.8), r: 0 }) }),
  legsReverse: L({ label: 'reverse between the legs', swing: true, g: 38, hands: 1, swap: true, time: 0.58, margin: 0.34, power: 0.4, flash: 1, diff: 1.95, appeal: 0.4, simpler: ['betweenLegs', 'switchHands', 'oneHand'], cap: 'betweenLegs',
    // the other way through: from behind the raised knee, under it front-ward to the other hand, and up
    keys: [[0.2, -0.25, 0.45, -0.7, 'palm', 's'], [0.42, 0.0, 0.0, -0.95, 'two', 'b'], [0.6, 0.35, -0.45, -0.75, 'palm', 'o'], [0.8, 0.15, -0.3, 0.8, 'palm', 'o']],
    pre: { back: 0.35, up: 0.55 },
    legs: (k, c) => ({ knee: knee(c.s, 1.05 * bell(k, 0.05, 0.3, 0.7)), back: { side: -c.s, amt: 0.35 }, tuck: 0.15 }),
    lean: (k) => ({ f: 0.28 * bell(k, 0.05, 0.4, 0.75), r: 0 }) }),

  // ------------------------------------------------------------ rotation
  d360two: L({ label: 'two-hand 360', hands: 2, rot: 360, time: 0.32, margin: 0.28, power: 0.75, flash: 0.95, diff: 1.65, appeal: 0.5, simpler: ['d180', 'twoHand'], cap: 'd360',
    // held on two hands tight to the chest through the turn, then thrown down with both
    keys: [[0.15, 0.4, 0, -0.1, 'two', 'b'], [0.7, 0.4, 0, -0.05, 'two', 'b'], [0.86, 0.1, 0, 0.85, 'two', 'b']], pre: { back: 0.35, up: 0.55 }, slamK: 1.1,
    legs: (k, c) => ({ tuck: 0.55 * bell(k, 0.05, 0.4, 0.85) }) }),
  d180one: L({ label: 'one-hand 180', hands: 1, rot: 180, time: 0.24, margin: 0.18, power: 0.45, flash: 0.65, diff: 1.4, appeal: 0.55, simpler: ['oneHand'], cap: 'd180',
    keys: [[0.2, 0.35, 0.1, -0.05, 'two', 'b'], [0.7, 0.0, 0.25, 0.9, 'palm', 's']], pre: { back: 0.3, up: 0.5 },
    legs: (k, c) => ({ tuck: 0.35 * bell(k, 0.05, 0.4, 0.85), back: { side: 0, amt: 0.3 * ramp(k, 0.6, 1) } }), lean: (k) => ({ f: -0.22 * ramp(k, 0.5, 1), r: 0 }) }),
};

// how much a dunk asks of the body beyond the jump itself - the arms, the core, the coordination in the air
// (0 = a straight drop-in, ~1 = a double windmill): athlete/condition.js can charge it on top of the jump
// (the jump is charged by the jump; this is only the extra), and the same number feeds nothing else
for (const D of Object.values(DUNKS)) D.effort ??= +Math.max(0, Math.min(1, 0.08 + 0.45 * (D.diff - 1) + 0.12 * Math.max(0, D.power) + 0.08 * D.hands + (D.rot || 0) / 360 * 0.25 + (D.swing ? 0.08 : 0))).toFixed(2);

// the hold-arrow / double-tap variants, and combos built on the fly (F + another dunk)
export const COMBO_ROT = { windmill: 360, tomahawk: 360, cockBack: 360, betweenLegs: 360, oneHand: 360, twoHand: 180, reverse: 180, reverse2: 180, power: 180 };
// the spun versions a showman with time to burn may pick on their own (dunk/select.js; any dunk spins with F).
// The turn comes first, tucked, and the move happens as it comes round - so only the shorter moves go all the
// way round; each pairing here was measured to fit a big flight (devtest-dunks.js), and the flight in hand
// decides every time
export const SPINS = { windmill: [180, 360], tomahawk: [180, 360], cockBack: [180, 360], betweenLegs: [180, 360], power: [180, 360],
  tomahawk2: [180], cockBack2: [180], clutch: [180], backscratcher: [180], backscratcher2: [180], cradle: [180], liberty: [180, 360],
  switchHands: [180], behindBack: [180], sideArm: [180], extend: [180, 360], reverseMill: [180], sideMill: [180], windmill2: [180],
  bigMill: [180], sideHawk: [180, 360], cuffHawk: [180, 360], reachHawk: [180, 360], throwdown: [180, 360], pumpPower: [180],
  superman: [180, 360], switchBack: [180], scoopDunk: [180, 360], flush: [180, 360], flush2: [180, 360], hangClutch: [180] };

export function dunkLabel(tech, rot = 0) {
  const D = DUNKS[tech]; if (!D) return tech;
  const own = D.rot || 0;
  if (rot === own) return D.label;
  if (own) return rot ? `${rot}` : 'one-hand dunk';            // (a 360 cut down to a 180)
  return `${rot} ${D.label}`;
}

// the per-technique capability set for a dunk (+ rotation): skill, error, time, demand, comfort
// (a dunk outside the athlete's package - dunk/select.js dunkPackage: physically possible, never practised -
// is attempted with less skill, a wider error, a slower wind-up, and little liking for it)
function familiar(d, tech, T) {
  if (!d.dunkPkg || d.dunkPkg.has(tech)) return T;
  return { ...T, skill: T.skill * 0.8, sig: T.sig * 1.35, time: T.time * 1.1, comfort: T.comfort * 0.55, unpractised: true };
}
export function techCaps(d, tech, rot = 0) {
  const D = DUNKS[tech] || DUNKS.oneHand, base = familiar(d, tech, d.dunk.tech[D.cap || tech] || d.dunk.tech.oneHand);
  const own = D.rot || 0;
  if (!rot || rot === own) return base;
  const rk = rot >= 300 ? 'd360' : 'd180', R = familiar(d, rk, d.dunk.tech[rk] || base);
  // a combo is as hard as both: the weaker skill, both error sources, the longer timing
  return { skill: Math.min(base.skill, R.skill), sig: base.sig * Math.sqrt(R.sig), time: Math.max(base.time, R.time), demand: Math.max(base.demand, R.demand) * 1.1, comfort: Math.min(base.comfort, R.comfort) };
}

// how long the wind-up needs (s) for this athlete: the path, any rotation (at their spin rate,
// plus getting the ball back up after it), their wind-up speed and their skill with it
// (a rotation added to another dunk: the turn comes first, tucked tight, and the move happens as it
// comes round - spinning AND swinging the arm out at once would tear the ball out of any hand - so a
// 360 windmill needs most of a windmill's time on top of the turn: only a huge jump has it)
export function techTime(d, tech, rot = 0) {
  const D = DUNKS[tech] || DUNKS.oneHand, T = techCaps(d, tech, rot);
  const turn = rot ? (rot * Math.PI / 180) / d.spinRate + 0.14 : 0, move = D.time * d.dunk.windUp * T.time;
  if (rot && rot !== (D.rot || 0)) return turn + 0.75 * move;
  return Math.max(move, turn);
}
export function spinShare(d, tech, rot) {
  const D = DUNKS[tech] || DUNKS.oneHand;
  if (!rot || rot === (D.rot || 0)) return 0;
  const turn = (rot * Math.PI / 180) / d.spinRate + 0.1;
  return Math.max(0.25, Math.min(0.7, turn / techTime(d, tech, rot)));
}
