// anim/dribble3.js - the dribble / crossover SEGMENT library (Agent 09, directive 10 s.6.2, s.6.8, s.8.10, s.9.8;
// docs/anime/anim.md s.13.3). Presentation only: visual poses (pose.js render proxies) that also place the DRAWN ball,
// so the ball goes hand -> floor -> hand with the body. The sim's ball is never moved; the held ball is drawn where
// the segment says (pose.js `B`), blended with the engine's own by the pose weight.
//
//   dribble(p, id, { dur, side, amp, tempo, clock })   play one segment on athlete p -> a pose handle
//   chainEvents(role, list, at0, o) -> { events, dur }  timeline 'pose' events for a list of segments, back to back
//   ballAt(id, u, side) -> { f, r, z, hand, grip }      the segment's ball at u (body frame: ft x kH, z ft up)
//   segmentDur(id), SEGMENT_IDS, GOLD_CHAIN, ACE_LOOSE, THIEF_ROUGH, pickSegment(p, list, key)
//
// SMOOTH ATTACHMENT. A segment never snaps the ball to its own start: on its first frame it takes the ball from
// wherever the previous segment (or the engine) last drew it and slides onto its own path over ATTACH s, while the
// pose system cross-blends the body. So a chain of segments (Gold's Chain Handles driven segment by segment by the
// sim, Ace's seven crossovers) is one continuous ball line.
//
// Authoring: a segment is written for side 1 (the ball starts in the LEFT hand for a left-to-right crossover);
// opts.side = -1 mirrors it. Keyframes [u, f, r, z, hand, grip]: hand -1 / 1 holds it (grip 0..1), hand 0 = in the
// air or on the floor. z = 0.4 is the floor contact (the ball's radius). Between keys the ball falls accelerating
// and rises decelerating, the way a dribble does.
import { definePose, H, F, B, pose as poseNow } from './pose.js';
import { clamp, smooth, easeIn, easeOut, wrapAng } from './util.js';

export const ATTACH = 0.1;               // s: a new segment slides the ball from where it was onto its own path
const FLOOR = 0.4;
// last drawn ball per athlete (body frame), so the next segment starts from it
const LAST = new WeakMap();

// ---------------------------------------------------------------- the segments
// body(P, u, s, o): the body at u (side s, amplitude o.amp). Keep crouch / lean / plants in the vocabulary of pose.js.
const amp = (o) => (Number.isFinite(o?.amp) ? o.amp : 1);
const bar = (P, s, f = 0.9, z = -0.6) => H(P, s, f, s * 0.25, z, 1, 1);        // the off arm forward: the bar
const SEG = {
  // left-to-right crossover: lean into the fake (left), then the ball whips across low and the body follows
  crossLR: { dur: 0.32, keys: [[0, 0.55, -0.85, 2.5, -1, 1], [0.45, 0.65, -0.1, FLOOR, 0, 0], [1, 0.55, 0.85, 2.5, 1, 1]],
    body(P, u, s, o) { const k = smooth(clamp((u - 0.3) / 0.5, 0, 1)), a = amp(o);
      P.crouch = 0.82; P.lf = 0.3; P.lr = s * (-0.35 + 0.8 * k) * a; P.twist = s * (-0.25 + 0.5 * k) * a; P.nod = 0.15; P.wide = 0.34;
      F(P, -s, 0.1, -s * 0.6, 0.6 * (1 - k)); F(P, s, 0.25, s * 0.65, 0.6 * k); } },
  // between the legs: the lead foot forward, the ball bounced through the stance to the other hand
  btwLegs: { dur: 0.34, keys: [[0, 0.3, 0.8, 2.4, 1, 1], [0.5, 0.35, 0.0, FLOOR, 0, 0], [1, 0.2, -0.8, 2.4, -1, 1]],
    body(P, u, s, o) { const a = amp(o);
      P.crouch = 0.88; P.lf = 0.32 * a; P.lr = 0; P.nod = 0.2; P.wide = 0.42; P.twist = -s * 0.1;
      F(P, s, 0.85, s * 0.35, 0.9); F(P, -s, -0.55, -s * 0.4, 0.9); } },
  // low hesitation: stay low, the ball held out in front, a slow bounce, the head comes up as if to go
  hesitation: { dur: 0.38, keys: [[0, 0.8, 0.5, 2.0, 1, 1], [0.35, 0.95, 0.55, FLOOR, 0, 0], [0.75, 0.9, 0.5, 1.9, 1, 1], [1, 0.85, 0.5, 2.0, 1, 1]],
    body(P, u, s, o) { const up = Math.sin(clamp(u / 0.7, 0, 1) * Math.PI) * amp(o);
      P.crouch = 0.92 - 0.25 * up; P.lf = 0.25 - 0.3 * up; P.lr = 0; P.nod = 0.25 - 0.4 * up; P.wide = 0.4; bar(P, -s, 0.8, -0.4 + 0.3 * up); } },
  // short spin: a full turn away from the defender, the ball pulled tight to the hip
  spin: { dur: 0.36, keys: [[0, 0.5, 0.75, 2.4, 1, 1], [0.5, -0.1, 0.8, 2.5, 1, 1], [1, 0.5, 0.75, 2.4, 1, 1]],
    body(P, u, s, o) { const k = smooth(clamp((u - 0.08) / 0.82, 0, 1));
      P.spin = wrapAng(-s * Math.PI * 2 * k); P.crouch = 0.75; P.lf = 0.2; P.nod = 0.2; P.wide = 0.2; P.twist = -s * 0.3 * Math.sin(k * Math.PI) * amp(o);
      H(P, -s, 0.3, -s * 0.8, -0.2, 1, 1); } },
  // pullback: the ball dragged back from the front, the body hops back onto the plant
  pullback: { dur: 0.3, keys: [[0, 1.0, 0.45, 2.2, 1, 1], [0.35, 0.9, 0.5, FLOOR, 0, 0], [0.7, -0.2, 0.6, 1.8, 1, 1], [1, -0.4, 0.6, 2.2, 1, 1]],
    body(P, u, s, o) { const k = smooth(clamp((u - 0.3) / 0.45, 0, 1)), a = amp(o);
      P.crouch = 0.85; P.lf = (0.45 - 0.9 * k) * a; P.lr = 0; P.nod = 0.15; P.wide = 0.3;
      F(P, -s, -0.4 * k, -s * 0.5, 0.7 * k); F(P, s, 0.3 - 0.5 * k, s * 0.5, 0.7 * k); bar(P, -s, 0.7 - 0.3 * k); } },
  // body feint: the shoulders and head sell the other side, the ball stays home
  feint: { dur: 0.28, keys: [[0, 0.5, 0.75, 2.3, 1, 1], [0.5, 0.55, 0.8, FLOOR, 0, 0], [1, 0.5, 0.75, 2.3, 1, 1]],
    body(P, u, s, o) { const k = Math.sin(clamp(u / 0.85, 0, 1) * Math.PI) * amp(o);
      P.crouch = 0.8; P.lf = 0.25 + 0.2 * k; P.lr = -s * 0.6 * k; P.twist = -s * 0.45 * k; P.turn = -s * 0.5 * k; P.nod = 0.2; P.wide = 0.34;
      F(P, -s, 0.4 * k, -s * 0.7, 0.8 * k); bar(P, -s); } },
  // forward burst: the ball pushed out ahead on a long low bounce, chest over the toes
  burst: { dur: 0.3, keys: [[0, 0.6, 0.6, 2.4, 1, 1], [0.4, 1.7, 0.45, FLOOR, 0, 0], [1, 1.1, 0.55, 2.3, 1, 1]],
    body(P, u, s, o) { const a = amp(o);
      P.crouch = 0.68; P.lf = 0.85 * a; P.lr = 0; P.nod = 0.25; P.wide = 0.1;
      H(P, -s, -0.4, -s * 0.5, -1.1, 1, 2); F(P, -s, -0.7, -s * 0.3, 0.6); } },
  // snatchback: sell the drive, plant, rip the ball back and hop back to space (Gold's Fake Drive)
  snatchback: { dur: 0.42, keys: [[0, 0.7, 0.55, 2.3, 1, 1], [0.3, 1.5, 0.5, FLOOR, 0, 0], [0.5, 1.1, 0.55, 2.0, 1, 1], [0.78, -0.55, 0.6, 2.4, 1, 1], [1, -0.4, 0.6, 2.5, 1, 1]],
    body(P, u, s, o) { const go = smooth(clamp(u / 0.4, 0, 1)), back = smooth(clamp((u - 0.45) / 0.3, 0, 1)), a = amp(o);
      P.crouch = 0.8 - 0.15 * back; P.lf = (0.8 * go - 1.35 * back) * a; P.lr = 0; P.nod = 0.2 - 0.25 * back; P.wide = 0.3;
      F(P, s, 0.8 * go - 0.2 * back, s * 0.4, 0.8); F(P, -s, -0.6 * back, -s * 0.45, 0.8 * back); bar(P, -s, 0.8 - 0.6 * back); } },

  // ---- ACE: loose streetball (asymmetric, the ball at unusual places, irregular timing)
  // asymmetric lean: the body leans one way, the ball rides wide and low on the other
  aceLean: { dur: 0.36, keys: [[0, 0.5, 0.7, 2.3, 1, 1], [0.3, 0.6, -0.9, FLOOR, 0, 0], [0.62, 0.45, -1.3, 1.0, -1, 1], [1, 0.55, -0.85, 2.0, -1, 1]],
    body(P, u, s, o) { const k = smooth(clamp(u / 0.6, 0, 1)), a = amp(o);
      P.crouch = 0.78; P.lf = 0.2; P.lr = s * 0.55 * k * a; P.twist = s * 0.35 * k * a; P.turn = s * 0.4 * k; P.nod = 0.1; P.wide = 0.38; P.jit = 0.008;
      F(P, s, 0.2, s * 0.75, 0.8 * k); H(P, s, 0.6, s * 0.6, -0.3, 1, 1); } },
  // shoulder feint: a hard dip of the lead shoulder, the ball stays low and late
  aceShoulder: { dur: 0.26, keys: [[0, 0.5, -0.8, 2.2, -1, 1], [0.55, 0.65, -0.7, FLOOR, 0, 0], [1, 0.45, -0.8, 2.1, -1, 1]],
    body(P, u, s, o) { const k = Math.sin(clamp(u / 0.7, 0, 1) * Math.PI) * amp(o);
      P.crouch = 0.84; P.lf = 0.3 + 0.25 * k; P.lr = s * 0.45 * k; P.twist = s * 0.7 * k; P.turn = s * 0.45 * k; P.nod = 0.15 + 0.2 * k; P.wide = 0.36;
      F(P, s, 0.5 * k, s * 0.7, 0.9 * k); bar(P, s, 0.7, -0.4 - 0.4 * k); } },
  // behind the back: right hand -> around the back -> left hand, chest still to the defender
  aceBehind: { dur: 0.34, keys: [[0, 0.3, 0.85, 2.3, 1, 1], [0.35, -0.5, 0.55, 1.6, 1, 0.6], [0.6, -0.55, -0.2, FLOOR, 0, 0], [1, 0.3, -0.85, 2.2, -1, 1]],
    body(P, u, s, o) { const a = amp(o), k = Math.sin(clamp(u, 0, 1) * Math.PI);
      P.crouch = 0.8; P.lf = 0.15; P.lr = -s * 0.2 * k * a; P.twist = s * 0.4 * k * a; P.nod = 0.1; P.wide = 0.36; } },
  // low wrap: the ball circled round the hip at knee height, the body nearly sitting into it
  aceLowWrap: { dur: 0.38, keys: [[0, 0.6, 0.6, 2.1, 1, 1], [0.3, 0.7, 1.15, 1.1, 1, 1], [0.6, -0.2, 1.1, 1.0, 1, 0.8], [0.8, -0.1, 0.7, FLOOR, 0, 0], [1, 0.5, 0.7, 2.1, 1, 1]],
    body(P, u, s, o) { const k = Math.sin(clamp(u, 0, 1) * Math.PI) * amp(o);
      P.crouch = 0.9; P.drop = 0.25 * k; P.lf = 0.1; P.lr = -s * 0.35 * k; P.twist = s * 0.5 * k; P.turn = -s * 0.3 * k; P.nod = 0.05; P.wide = 0.45; P.jit = 0.01;
      bar(P, -s, 0.6, -0.2); } },

  // ---- THIEF: rough forward between-the-legs (less elegant than Gold: lunging, jerky, a heavier plant)
  thiefBtw: { dur: 0.3, keys: [[0, 0.5, 0.8, 2.3, 1, 1], [0.45, 0.95, 0.05, FLOOR, 0, 0], [1, 0.8, -0.8, 2.2, -1, 1]],
    body(P, u, s, o) { const k = smooth(clamp(u / 0.5, 0, 1)), a = amp(o);
      P.crouch = 0.86; P.lf = (0.35 + 0.35 * k) * a; P.lr = s * 0.1; P.nod = 0.3; P.wide = 0.4; P.jit = 0.03; P.twist = -s * 0.2;
      F(P, s, 1.1 * k, s * 0.35, 0.9); F(P, -s, -0.5, -s * 0.45, 0.9); H(P, -s, -0.2, -s * 0.9, -0.5, 1, 2); } },
  // the second one: the other leg forward, a harder push (it accelerates out of it)
  thiefBtw2: { dur: 0.28, keys: [[0, 0.8, -0.8, 2.2, -1, 1], [0.45, 1.2, -0.05, FLOOR, 0, 0], [1, 1.05, 0.8, 2.1, 1, 1]],
    body(P, u, s, o) { const k = smooth(clamp(u / 0.5, 0, 1)), a = amp(o);
      P.crouch = 0.8; P.lf = (0.55 + 0.4 * k) * a; P.lr = -s * 0.15; P.nod = 0.35; P.wide = 0.36; P.jit = 0.035; P.twist = s * 0.25;
      F(P, -s, 1.2 * k, -s * 0.35, 0.9); F(P, s, -0.7, s * 0.4, 0.9); H(P, s, -0.3, s * 0.9, -0.6, 1, 2); } },
};
// right-to-left: the mirror of left-to-right
SEG.crossRL = { ...SEG.crossLR, mirror: true };

export const SEGMENT_IDS = Object.freeze(Object.keys(SEG));
export const GOLD_CHAIN = Object.freeze(['crossLR', 'crossRL', 'btwLegs', 'hesitation', 'spin', 'pullback', 'feint', 'burst']);
export const ACE_LOOSE = Object.freeze(['aceLean', 'aceShoulder', 'aceBehind', 'aceLowWrap']);
export const THIEF_ROUGH = Object.freeze(['thiefBtw', 'thiefBtw2']);
// Too Easy's seven, in the directive's order (s.6.8): low left + shoulder fake, aggressive right, between the legs,
// a short backward hesitation, a forward feint, a sharp lateral, the explosive change into the takeoff
export const TOO_EASY_SEGMENTS = Object.freeze([
  { id: 'aceShoulder', side: 1 }, { id: 'crossLR', side: 1 }, { id: 'btwLegs', side: -1 }, { id: 'pullback', side: 1 },
  { id: 'feint', side: -1 }, { id: 'crossRL', side: 1 }, { id: 'burst', side: 1 },
]);
export const segmentDur = (id) => SEG[id]?.dur ?? 0.3;

// ---------------------------------------------------------------- the ball path
const lerp = (a, b, k) => a + (b - a) * k;
const OUT = { f: 0, r: 0, z: 0, hand: 0, grip: 0 };
export function ballAt(id, u, side = 1, out = null) {
  const sg = SEG[id]; if (!sg) return null;
  const s = (sg.mirror ? -1 : 1) * (side === -1 ? -1 : 1), K = sg.keys, o = out || { ...OUT };
  u = clamp(u, 0, 1);
  let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], lu = clamp((u - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1);
  // falling: accelerating; rising: decelerating (a dribble); flat: smooth
  const kz = b[3] < a[3] - 0.05 ? easeIn(lu) : b[3] > a[3] + 0.05 ? easeOut(lu) : smooth(lu), kh = smooth(lu);
  o.f = lerp(a[1], b[1], kh); o.r = s * lerp(a[2], b[2], kh); o.z = lerp(a[3], b[3], kz);
  const near = lu < 0.5 ? a : b;
  o.hand = (near[4] || 0) * s; o.grip = lu < 0.5 ? (a[5] || 0) * (1 - smooth(lu * 2)) : (b[5] || 0) * smooth(lu * 2 - 1);
  if (a[4] && a[4] === b[4]) { o.hand = a[4] * s; o.grip = lerp(a[5] || 0, b[5] || 0, lu); }   // carried hand to hand: held throughout
  if (!o.hand) o.grip = 0;
  return o;
}

// ---------------------------------------------------------------- the poses: one per segment ('drib.<id>')
const TMP = { ...OUT };
function segPose(id) {
  const sg = SEG[id];
  return { in: 0.06, out: 0.1, dur: sg.dur, at(p, u, t, o, P, R) {
    const s = (sg.mirror ? -1 : 1) * (o?.side === -1 ? -1 : 1);
    sg.body(P, u, s, o || {});
    const b = ballAt(id, u, o?.side === -1 ? -1 : 1, TMP);
    // smooth attachment: on the first frame take the ball from where it was last drawn, then slide onto the path
    // (only from a pose still blending out: the previous segment; otherwise the engine's own ball eases in by weight)
    const st = R ? (R.__drib || (R.__drib = { from: R.prev && !R.prev.done && LAST.get(p) ? { ...LAST.get(p) } : null, t0: t })) : null;
    let f = b.f, r = b.r, z = b.z;
    if (st?.from) { const k = 1 - smooth((t - st.t0) / ATTACH); f += (st.from.f - b.f) * k; r += (st.from.r - b.r) * k; z += (st.from.z - b.z) * k; }
    B(P, f, r, z, b.hand, b.grip);                          // (pose.js pulls the gripping hand onto it)
    let L = LAST.get(p); if (!L) { L = { f: 0, r: 0, z: 0 }; LAST.set(p, L); }
    L.f = f; L.r = r; L.z = z;
  } };
}
for (const id of SEGMENT_IDS) definePose(`drib.${id}`, segPose(id));

// ---------------------------------------------------------------- playing them
// one segment now (Style fx.js on a sim event: e.g. gold:chain { seg: 'crossLR' }). tempo > 1 = faster.
export function dribble(p, id, o = {}) {
  if (!p || !SEG[id]) return null;
  const dur = (o.dur ?? SEG[id].dur) / (o.tempo || 1);
  return poseNow(p, `drib.${id}`, dur, { clock: o.clock || 'sim', side: o.side, amp: o.amp, in: o.in, out: o.out });
}
// timeline pose events for a list ([id | { id, side, dur, amp }]) from authored time at0, back to back
export function chainEvents(role, list, at0 = 0, o = {}) {
  const events = []; let t = at0;
  for (const it of list) {
    const x = typeof it === 'string' ? { id: it } : it;
    if (!SEG[x.id]) continue;
    const d = (x.dur ?? SEG[x.id].dur) * (o.pace || 1);
    events.push({ type: 'pose', who: role, name: `drib.${x.id}`, at: t, pdur: d, opts: { side: x.side, amp: x.amp ?? o.amp } });
    t += d;
  }
  return { events, dur: t - at0, end: t };
}
// a deterministic pick (pose variation without Math.random): the same athlete and key pick the same segment
export function hashOf(...xs) { let h = 0x811c9dc5 >>> 0; for (const x of xs) { const s = String(x ?? ''); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } } return h >>> 0; }
export function pickSegment(p, list, key = 0) { return list[hashOf(p?.name, key) % list.length]; }
export const lastBall = (p) => LAST.get(p) || null;
