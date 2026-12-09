// QUICK's Awakening, "LET ME BE SPEED", as a live cinematic with the real player, and his live ultimate overlay
// (Speed). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this file.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched (the run is the pose
// proxy's slide: the real athlete never moves).
//
// (q14) The idea: SUSTAINED ACCELERATION - a sprint start, not a burst. The air is still; he sets like a sprinter on a
// line; he goes, and every stride is shorter in time than the last (the strides are spaced by DISTANCE along the run,
// so they quicken on their own as the run accelerates). The air he drags streams off his head and hands as long
// ribbons that follow the curve he steers, he banks through a hairpin, and at the top of his speed he breaks the air
// (a cone of pressure arcs opens off his chest: the one impact frame). He stops dead on his spot - skid marks - and
// THEN the air he dragged arrives: it blows past him and on toward the defender, his hair whipping forward.
// Reference: observed 36OohJUiGvA (research file s.2) for his moves' look; the cutscene's beats are an adaptation
// (no cutscene found); the palette is the request's (magenta, rose-red, pale pink, white, burgundy).
// The six phases (3.2 s, the Style's hold):
//   ESTABLISHMENT 0 - 0.55    a wide still frame on him and the rim (z 0.74); still air, hanging motes; he shakes out
//   ANTICIPATION  0.55 - 1.12 the set: down on a line, hands to the floor, rear foot back; the lights drop; the camera
//                             goes low; a creep in; he rises onto his hands (the held beat)
//   ESCALATION    1.12 - 2.05 the drive: the rear foot fires (a dust fan), strides quickening by distance, arms pumping,
//                             hips swinging per stride, the body facing the line he steers; airflow ribbons from the
//                             head and both hands trail along the real curve; the camera dollies OUT as he speeds up and
//                             banks with the turn
//   CLIMAX        2.05        the barrier: a cone of pressure arcs off his chest, the world drained grey for a beat (no impact frame: the cone IS the climax)
//   AFTERMATH     2.32 - 2.85 the dead stop on his spot (skid marks, brake dust), then the dragged air overtakes him and
//                             runs on to the defender; his hair whips forward; the frame opens on the defender
//   RETURN        2.85 - 3.2  camera, light and body home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt, BRIEF } from '../../live/ult.js';
import { sat, hsh } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#FFC6D8', mid: '#E8307A', rose: '#FF5A78', deep: '#6A1030', dark: '#3A0A1C', ink: '#14060C', bright: '#E8307A' };
const DUST = ['#d8c8c0', '#a89890', '#6a5a58'];
const DUR = AWAKEN.hold;                                    // 3.2 (= the room's hold)
const T_WIDE = 0.45, T_SET = 0.62, T_RISE = 0.95, T_GO = 1.12, T_BOOM = 2.05, T_STOP = 2.32, T_TITLE = 2.42, T_HOME = 2.85;
const RUN = T_STOP - T_GO;

// ---------------------------------------------------------------- the run (stage feet: x toward the side he faced, y
// toward the camera): out across the front of the court, a banked hairpin, and back onto the spot he left heading at
// the defender (a cubic loop), so the stop
// lands on his real body (his Style's aura and shadow stay where he really stands)
const L1 = [13, 13], L2 = [-14, 9];
const path = (u) => { const v = 1 - u, b = 3 * u * v * v, c = 3 * u * u * v; return [b * L1[0] + c * L2[0], b * L1[1] + c * L2[1]]; };
const dpath = (u) => { const v = 1 - u; return [3 * v * v * L1[0] + 6 * u * v * (L2[0] - L1[0]) - 3 * u * u * L2[0], 3 * v * v * L1[1] + 6 * u * v * (L2[1] - L1[1]) - 3 * u * u * L2[1]]; };
// progress: one continuous acceleration (no burst): u = s^1.7 of the run's clock
const runU = (T) => Math.pow(sat((T - T_GO) / RUN), 1.7);
const headAng = (u) => { const d = dpath(Math.max(0.002, Math.min(0.998, u))); return Math.atan2(d[1], d[0]); };      // stage heading (rad)
// the body faces the line: face 0 = the camera, pi/2 = the side he faced (stage +x)
const faceOf = (u) => Math.PI / 2 - headAng(u);
// strides spaced by DISTANCE along the path (so the rhythm quickens on its own)
const ARC = [0]; { let s = 0, q = path(0); for (let i = 1; i <= 400; i++) { const r = path(i / 400); s += Math.hypot(r[0] - q[0], r[1] - q[1]); ARC.push(s); q = r; } }
const LEN = ARC[400], STRIDE = 3.9;
const uAtS = (s) => { let i = 0; while (i < 400 && ARC[i + 1] < s) i++; return (i + sat((s - ARC[i]) / ((ARC[i + 1] - ARC[i]) || 1))) / 400; };
const tAtU = (u) => T_GO + RUN * Math.pow(sat(u), 1 / 1.7);
const STEPS = []; for (let s = STRIDE * 0.6; s < LEN - 1; s += STRIDE) { const t = tAtU(uAtS(s)); if (t < T_STOP - 0.1) STEPS.push(t); }   // (q14: the last step lands before the brace keys)
const BOOM_U = runU(T_BOOM);

// tracks built from the run
const SLIDE = [[0, [0, 0]], [T_GO, [0, 0]]];
for (let i = 1; i <= 24; i++) { const t = T_GO + RUN * (i / 24); SLIDE.push([t, path(runU(t))]); }
SLIDE.push([DUR, [0, 0]]);
const F0 = faceOf(0.002), FEND = faceOf(0.998) + 2 * Math.PI * Math.round((F0 - faceOf(0.998)) / (2 * Math.PI));
const FACE = [[0, 0.25], [T_WIDE, 0.3], [T_SET, F0, 'io'], [T_GO, F0]];
{ let prev = F0; for (let i = 1; i <= 16; i++) { const t = T_GO + RUN * (i / 16); let f = faceOf(runU(t)); f += 2 * Math.PI * Math.round((prev - f) / (2 * Math.PI)); prev = f; FACE.push([t, f, 'lin']); } }
FACE.push([2.55, FACE[FACE.length - 1][1]], [2.75, FEND - (FEND > 0 ? 1 : -1) * 0.2 + (Math.PI * 2) * Math.round((0.2 - FEND) / (Math.PI * 2)), 'io'], [DUR, 0.25, 'io']);
// the camera banks into the turn (the heading's rate of change)
const ROLL = [[0, 0], [T_GO, 0]];
for (let i = 1; i <= 10; i++) { const t = T_GO + RUN * (i / 10), u0 = runU(t - 0.03), u1 = runU(t); let d = headAng(u1) - headAng(u0); d = Math.atan2(Math.sin(d), Math.cos(d)); ROLL.push([t, Math.max(-3.2, Math.min(3.2, -d * 40)), 'io']); }
ROLL.push([T_STOP + 0.02, 1.2, 'snap'], [2.6, 0, 'out3']);

// strides: the planting foot comes down forward, the other swings back and up; arms pump against the legs; the hips
// swing to the planting side
const fS = [[0, [0.05, 0.5, 0]], [T_SET, [0.55, 0.35, 0], 'io'], [T_GO, [0.55, 0.35, 0]]], fW = [[0, [0.05, 0.5, 0]], [T_SET, [-1.5, 0.35, 0], 'io'], [T_GO, [-1.5, 0.35, 0]]];
const hS = [[0, [0.2, 0.45, -1.8]], [0.2, [0.3, 0.55, -1.5], 'io'], [0.38, [0.15, 0.45, -1.9], 'io'], [T_SET, [0.9, 0.3, -2.9], 'out3'], [T_RISE, [0.85, 0.3, -2.8]], [T_GO, [0.9, 0.3, -2.7]]];
const hW = [[0, [0.2, 0.45, -1.8]], [0.2, [0.1, 0.5, -1.9], 'io'], [0.38, [0.3, 0.55, -1.5], 'io'], [T_SET, [0.9, 0.3, -2.9], 'out3'], [T_RISE, [0.85, 0.3, -2.8]], [T_GO, [0.9, 0.3, -2.7]]];
const HIP = [[0, 0], [T_GO, 0]];
STEPS.forEach((t, i) => {
  const S = i % 2 === 0, mid = i + 1 < STEPS.length ? (t + STEPS[i + 1]) / 2 : Math.min(t + 0.04, T_STOP - 0.06);
  const plant = [0.75, 0.3, 0], back = [-0.85, 0.3, 0.55], under = [0.1, 0.3, 0.7];
  (S ? fS : fW).push([t, plant, 'in'], [mid, [-0.25, 0.3, 0], 'lin']);
  (S ? fW : fS).push([t, back, 'out'], [mid, under, 'io']);
  (S ? hS : hW).push([t, [-0.45, 0.35, -1.0], 'io']);
  (S ? hW : hS).push([t, [0.75, 0.3, -0.2], 'io']);
  HIP.push([t, S ? 0.22 : -0.22, 'io']);
});
// the dead stop: both feet down wide, braced; then the dragged air shoves him a step's worth forward and he settles
fS.push([T_STOP - 0.04, [0.6, 0.45, 0.2], 'io'], [T_STOP, [0.7, 0.5, 0], 'snap'], [2.7, [0.3, 0.5, 0], 'io'], [DUR, [0.05, 0.5, 0], 'io']);
fW.push([T_STOP - 0.04, [-0.4, 0.45, 0.25], 'io'], [T_STOP + 0.03, [-0.6, 0.55, 0], 'snap'], [2.7, [-0.2, 0.5, 0], 'io'], [DUR, [0.05, 0.5, 0], 'io']);
hS.push([T_STOP, [0.5, 0.75, -0.9], 'snap'], [2.5, [0.25, 0.6, -1.5], 'out3'], [DUR, [0.15, 0.45, -1.9], 'io']);
hW.push([T_STOP, [0.2, 0.85, -0.6], 'snap'], [2.5, [0.1, 0.6, -1.5], 'out3'], [DUR, [0.15, 0.45, -1.9], 'io']);
HIP.push([T_STOP, -0.35, 'snap'], [2.6, 0.1, 'back'], [DUR, 0, 'io']);

// ---------------------------------------------------------------- effect helpers
const at = (C, st) => [C.x + C.m * st[0], C.y + st[1]];                                        // stage -> world feet
const hdW = (C, u) => { const d = dpath(Math.max(0.002, Math.min(0.998, u))), L = Math.hypot(d[0], d[1]) || 1; return [C.m * d[0] / L, d[1] / L]; };   // world heading
const J = {};
const jnt = (C, n) => (C.joint ? C.joint(n, J) : { x: C.hx, y: C.hy, z: 3.2 });
// an airflow ribbon: the joint's place now, carried back along the real path (the curve he steered), waving, tapering
function ribbon(g, C, T, name, back, amp, seed, cols, w0) {
  const j = jnt(C, name), jx = j.x - C.hx, jy = j.y - C.hy, jz = j.z, N = 12;
  const uNow = runU(T), k = sat((T - T_GO - 0.08) / 0.15) * (1 - sat((T - T_STOP + 0.02) / 0.05));
  if (k <= 0) return;
  let px = j.x, py = j.y, pz = jz;
  for (let i = 1; i <= N; i++) {
    const s = i / N, u = runU(T - back * s); if (u <= 0 && uNow <= 0) break;
    const b = at(C, path(u)), h = hdW(C, u), wav = Math.sin(s * 5 + T * 14 + seed) * amp * s;
    const x = b[0] + jx * (1 - s * 0.3) - h[1] * wav, y = b[1] + jy * (1 - s * 0.3) + h[0] * wav * 0.6, z = jz - s * 0.35 + Math.sin(s * 3 + seed) * 0.15;
    const a = k * (1 - s * 0.85);
    g.taper({ x0: px, y0: py, z0: pz, x1: x, y1: y, z1: z, w0: Math.max(1, w0 * (1 - s)), w1: Math.max(1, w0 * (1 - s - 1 / N)), col: s < 0.25 ? cols[0] : s < 0.6 ? cols[1] : cols[2], alpha: a });
    px = x; py = y; pz = z;
  }
}

const script = {
  id: 'quick', name: AWAKEN.cine, dur: DUR, tail: 1.6, pal: P,
  title: { t: T_TITLE, d: 0.7, text: AWAKEN.name, scale: 2, y: 0.18, pal: ['#ffffff', P.mid], bar: P.ink },

  // ---------------------------------------------------------------- the body: shake out, the set, the drive, the stop
  body: {
    face: FACE,
    slide: SLIDE,
    // loose bounce on his toes; down into the set; up onto his hands; the drive; braced on the stop; shoved forward
    crouch: [[0, 0.12], [0.12, 0.25, 'io'], [0.24, 0.1, 'io'], [0.36, 0.25, 'io'], [0.48, 0.12, 'io'], [T_SET, 0.85, 'out3'], [T_RISE, 0.88], [T_GO - 0.05, 0.62, 'io'], [T_GO + 0.06, 0.5, 'snap'], [T_BOOM, 0.38], [T_STOP - 0.04, 0.4], [T_STOP, 0.92, 'snap'], [2.62, 0.45, 'out3'], [DUR, 0.12, 'io']],
    lf: [[0, 0.02], [T_SET, 0.75, 'out3'], [T_RISE, 0.6], [T_GO - 0.04, 0.95, 'io'], [T_GO + 0.1, 0.85], [T_BOOM, 0.7], [T_STOP - 0.04, 0.65], [T_STOP, -0.35, 'snap'], [2.45, 0.4, 'back'], [2.7, 0.1, 'io'], [DUR, 0, 'io']],
    lr: [[0, 0], [T_STOP, 0], [T_STOP + 0.06, -0.12, 'snap'], [2.6, 0, 'io']],
    nod: [[0, 0.05], [T_SET, 0.6, 'out3'], [T_RISE, 0.35, 'io'], [T_GO, 0.15], [T_BOOM, 0.3], [T_STOP, -0.2, 'snap'], [2.6, 0.05, 'io'], [DUR, 0]],
    wide: [[0, 0.2], [T_SET, 0.45], [T_GO, 0.4], [T_STOP, 0.95, 'snap'], [2.7, 0.45, 'out3'], [DUR, 0.2, 'io']],
    hip: HIP, hipLag: 0.05, hipFollow: 0.8,
    hS, hW, pS: [[0, 2]], pW: [[0, 2]],
    fS, fW, fSon: [[0, 0], [0.5, 0], [T_SET, 1, 'io'], [2.75, 1], [DUR, 0, 'io']], fWon: [[0, 0], [0.5, 0], [T_SET, 1, 'io'], [2.75, 1], [DUR, 0, 'io']],
    // the hair streams back through the run and whips forward when the dragged air arrives
    hair: [[0, 0.6], [T_GO, 1.2], [T_STOP, 1.9], [2.8, 1.2], [DUR, 0.8]],
  },

  // ---------------------------------------------------------------- the camera: wide and still; low on the set; a dolly
  // OUT as he accelerates (the frame cannot keep up), banking into the turn; snap at the barrier; open on the defender
  lens: {
    follow: 0.92,
    z: [[0, 1], [T_WIDE, 0.74, 'crit'], [T_SET, 0.76], [0.85, 1.32, 'crit'], [T_GO - 0.02, 1.42, 'push'], [T_GO + 0.08, 1.2, 'snap'], [T_BOOM - 0.04, 0.98, 'io'], [T_BOOM, 1.55, 'snap'], [T_STOP, 1.45, 'io'], [T_STOP + 0.05, 1.62, 'snap'], [2.62, 1.12, 'crit'], [3.05, 1, 'io']],
    target: [[0, 'hero'], [T_WIDE, 'pair:rim', 'crit'], [T_SET, 'pair:rim'], [0.85, 'hero', 'crit'], [2.5, 'hero'], [2.66, 'pair:defender', 'crit'], [T_HOME, 'pair:defender'], [3.08, 'hero', 'io']],
    roll: ROLL,
    fz: [[0, 2.6], [T_SET, 2.4], [0.85, 1.5, 'io'], [T_GO, 1.7], [T_BOOM, 2.6, 'io'], [T_STOP, 2.2], [DUR, 2.6, 'io']],
  },
  kick: [{ t: T_GO, amp: 3, dir: 'back', f: 10 }, { t: T_BOOM, amp: 7, dir: 'back', f: 8, damp: 0.5, roll: 1.4 }, { t: T_STOP, amp: 4, dir: 'down', f: 13 }, { t: 2.44, amp: 3, dir: 'foe', f: 7 }],
  shake: [{ t: T_BOOM + 0.02, amp: 1.0, f: 28, d: 12 }],

  stage: {
    col: '#0c0408',
    dark: [[0, 0], [T_WIDE, 0.28, 'crit'], [T_SET, 0.32], [0.85, 0.82, 'io'], [T_GO, 0.86], [T_GO + 0.1, 0.72, 'out3'], [T_BOOM - 0.02, 0.8], [T_BOOM, 0.92, 'snap'], [T_STOP, 0.8], [T_HOME, 0.55], [3.12, 0, 'io']],
    pool: [[0, 70], [T_SET, 64], [0.85, 40, 'io'], [T_GO, 36], [T_BOOM, 58, 'io'], [T_STOP, 44], [T_HOME, 66], [3.12, 80]],
    rimCol: P.hot, rim: [[0, 0], [T_SET, 0], [0.85, 0.7], [T_BOOM, 1, 'snap'], [2.7, 0.5], [3.12, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_GO, 0.1], [T_STOP, 0.45, 'snap'], [2.8, 0.15], [DUR, 0]],
    floorR: [[0, 2.5], [T_STOP, 4.5, 'snap'], [DUR, 3]],
    vignCol: '#08030a', vign: [[0, 0], [0.85, 0.45], [T_HOME, 0.45], [3.12, 0]],
    mono: [[0, 0], [T_BOOM - 0.01, 0], [T_BOOM, 0.7, 'snap'], [T_BOOM + 0.12, 0, 'io']],
  },
  aura: {
    // (the aura grows off the athlete where he really stands, not the run's slid pose: out while he is away)
    k: [[0, 0], [T_SET, 0.12, 'io'], [T_GO - 0.02, 0.3], [T_GO + 0.04, 0, 'io'], [T_STOP - 0.02, 0], [T_STOP, 0.95, 'snap'], [2.7, 0.45], [3.12, 0, 'io']],
    h: 8, amp: 2.6, speed: 2.4, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.hot, P.rose, P.mid],
  },
  // the run's own strides: a scuff of dust and a slap at every foot contact the tracks make
  plant: {
    fx: [{ d: 0.4, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => { if (it.plant.t < T_GO || it.plant.t > T_STOP + 0.1) return; const h = hdW(C, runU(it.plant.t)); g.parts({ x: it.x, y: it.y, z: 0.1, lt, n: 5, seed: C.seed + 40 + it.plant.i, shape: 'px', dir: Math.atan2(-h[1], -h[0]), spread: 0.9, speed: [2, 6], up: [0.5, 2], grav: 6, drag: 3, life: [0.2, 0.35], size: [1, 2], cols: DUST, split: true }); } }],
  },

  cues: [
    { t: 0.0, sfx: 'live.quick.still', v: 0.8 },
    { t: T_SET, sfx: 'live.quick.set', v: 0.8 },
    { t: T_RISE, sfx: 'live.quick.inhale', v: 0.7 },
    { t: T_GO, sfx: 'live.quick.go', v: 1 },
    { t: T_GO + 0.02, sfx: 'live.quick.wind', v: 0.8 },
    ...STEPS.map((t, i) => ({ t, sfx: 'live.quick.step', v: 0.45 + 0.45 * (i / STEPS.length), pitch: 1 + 0.5 * (i / STEPS.length) })),
    { t: T_BOOM - 0.01, sfx: 'live.quick.boom', v: 1 },
    { t: T_STOP, sfx: 'live.quick.skid', v: 0.9 },
    { t: 2.4, sfx: 'live.quick.wash', v: 0.85 },
    { t: T_BOOM, ghost: { col: P.mid, tint: 0.7, life: 0.32, alpha: 0.55, add: true }, at: T_BOOM - 0.06 },
    { t: T_BOOM + 0.1, ghost: { col: P.rose, tint: 0.7, life: 0.26, alpha: 0.45 }, at: T_BOOM + 0.03 },
  ],

  fx: [
    // -- ESTABLISHMENT: still air - motes hanging round him, barely drifting; the drive tears them back off the line
    { t: 0, d: T_GO + 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const n = 22, tear = sat((lt - T_GO) / 0.45), a0 = 1 - sat((lt - T_GO - 0.25) / 0.25), h0 = hdW(C, 0.01);
      for (let i = 0; i < n; i++) {
        const r = 1.2 + hsh(C.seed, i) * 4.5, an = hsh(C.seed, i, 1) * 6.283, z = 0.3 + hsh(C.seed, i, 2) * 4.5;
        let x = C.x + Math.cos(an) * r + Math.sin(lt * 0.6 + i) * 0.08, y = C.y + Math.sin(an) * r * 0.6;
        x -= h0[0] * tear * tear * 9 * (0.5 + hsh(C.seed, i, 3)); y -= h0[1] * tear * tear * 9 * (0.5 + hsh(C.seed, i, 3));
        g.c.globalAlpha = 0.75 * sat(lt / 0.3) * a0; g.c.fillStyle = i % 3 ? P.hot : P.core;
        g.c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, z)), tear > 0.1 ? 2 : 1, 1);
      }
      g.c.globalAlpha = 1;
    } },
    // -- ANTICIPATION: chalk off the line under his hands as he sets; a faint start line on the floor
    { t: T_SET, d: 0.5, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const a = jnt(C, 'handS'); g.dust({ x: a.x, y: a.y, lt, n: 6, seed: C.seed + 2, r0: [0.1, 0.3], r1: [0.6, 1.2], life: [0.3, 0.45], size: [1, 2], cols: DUST, alpha: 0.5, rise: 0.3, split: true }); } },
    { t: T_SET, d: T_GO - T_SET + 0.3, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const h = hdW(C, 0.01), a = 0.55 * sat(lt / 0.2) * (1 - sat((lt - (T_GO - T_SET)) / 0.3)), x = C.x + h[0] * 1.2, y = C.y + h[1] * 1.2; g.floorLine({ x0: x - h[1] * 1.4, y0: y + h[0] * 1.4 * 0.62, x1: x + h[1] * 1.4, y1: y - h[0] * 1.4 * 0.62, u: sat(lt / 0.2), col: P.hot, w: 1, alpha: a, dash: 0.3 }); } },
    // -- the push-off: the rear foot fires a fan of dust back along the line and a scorch-scuff on the floor
    { t: T_GO, d: 0.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const h = hdW(C, 0.01), f = { x: C.x - h[0] * 1.4, y: C.y - h[1] * 1.4 }, dir = Math.atan2(-h[1], -h[0]); g.parts({ x: f.x, y: f.y, z: 0.1, lt, n: 18, seed: C.seed + 3, shape: 'px', dir, spread: 0.8, speed: [5, 14], up: [0.5, 3], grav: 8, drag: 2.2, life: [0.35, 0.7], size: [1, 3], cols: DUST, split: true }); g.dust({ x: f.x - h[0], y: f.y - h[1], lt, n: 8, seed: C.seed + 4, r0: [0.2, 0.6], r1: [1.5, 3.2], life: [0.5, 0.8], size: [2, 4], cols: DUST, alpha: 0.4, rise: 0.4, split: true }); } },
    { t: T_GO, d: 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const h = hdW(C, 0.01), a = 0.7 * (1 - sat((lt - 0.6) / 1.0)); g.floorLine({ x0: C.x - h[0] * 1.5, y0: C.y - h[1] * 1.5, x1: C.x - h[0] * 3.2, y1: C.y - h[1] * 3.2, u: 1, col: '#2a1418', w: 2, alpha: a }); } },
    // -- ESCALATION: the air he drags - long ribbons from the head and both hands along the curve he steers
    { t: T_GO, d: RUN + 0.05, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const T = T_GO + lt;
      ribbon(g, C, T, 'head', 0.3, 0.5, 1, [P.core, P.hot, P.rose], 3);
      ribbon(g, C, T, 'handW', 0.24, 0.35, 4, [P.hot, P.rose, P.mid], 2);
      ribbon(g, C, T, 'shW', 0.34, 0.7, 7, [P.hot, P.mid, P.deep], 2);
    } },
    { t: T_GO, d: RUN + 0.05, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const T = T_GO + lt; ribbon(g, C, T, 'handS', 0.24, 0.35, 2, [P.core, P.hot, P.rose], 2); ribbon(g, C, T, 'shS', 0.3, 0.6, 9, [P.hot, P.rose, P.mid], 1); } },
    // the floor's own wake: a thin pale line drawn along the path behind him
    { t: T_GO, d: RUN + 0.9, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = Math.min(T_STOP, T_GO + lt), uN = runU(T), fade = 1 - sat((T_GO + lt - T_STOP) / 0.8), N = 30;
      for (let i = 0; i < N; i++) { const u0 = uN * (i / N), u1 = uN * ((i + 1) / N), a = at(C, path(u0)), b = at(C, path(u1)), age = 1 - (i + 1) / N; g.floorLine({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], u: 1, col: age < 0.2 ? P.hot : P.mid, w: 1, alpha: fade * (1 - age) * 0.7 }); }
    } },
    // -- CLIMAX: the barrier - nested pressure arcs open off his chest (a cone dragged with him), streaks shot ahead
    { t: T_BOOM, d: 0.45, pass: 'front', tag: 'waves', fn: (g, lt, C) => {
      const T = T_BOOM + lt, u = runU(Math.min(T, T_STOP - 0.01)), h = hdW(C, u), ang = Math.atan2(h[1] / 0.62, h[0]), ch = jnt(C, 'chest');
      for (let k = 0; k < 5; k++) {
        const q = sat((lt - k * 0.035) / 0.4); if (q <= 0 || q >= 1) continue;
        const r = 1 + Math.sqrt(q) * (5 + k * 2.4), back = r * 0.6, w = Math.max(1, 5 - k);
        g.curved({ x: ch.x - h[0] * back, y: ch.y - h[1] * back, z: ch.z - 0.2, r: r + 0.08, a0: ang - 1.05, span: 2.1, w: w + 2, sq: 0.62, col: P.deep, alpha: (1 - q) * 0.7 });
        g.curved({ x: ch.x - h[0] * back, y: ch.y - h[1] * back, z: ch.z - 0.2, r, a0: ang - 1.05, span: 2.1, w, sq: 0.62, col: k ? (k > 2 ? P.rose : P.hot) : P.core, alpha: 1 - q * q });
      }
    } },
    { t: T_BOOM, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = hdW(C, BOOM_U), ch = jnt(C, 'chest'); g.parts({ x: ch.x, y: ch.y, z: [ch.z - 1.5, ch.z + 0.6], lt, n: 22, seed: C.seed + 5, shape: 'streak', dir: Math.atan2(h[1], h[0]), spread: 0.5, speed: [18, 34], up: [-1, 1], drag: 2.5, life: [0.12, 0.3], len: 0.04, size: [1, 1], cols: [P.core, P.hot, P.rose], core: P.core, split: true }); } },
    // -- AFTERMATH: the dead stop - skid marks under both feet, brake dust thrown forward
    { t: T_STOP - 0.04, d: 2.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const h = hdW(C, 0.995), a = 0.8 * (1 - sat((lt - 1.2) / 1.0)), L = 2.6 * sat(lt / 0.06), nx = -h[1] * 0.45, ny = h[0] * 0.45 * 0.62;
      for (const s of [-1, 1]) g.floorLine({ x0: C.x + nx * s - h[0] * L, y0: C.y + ny * s - h[1] * L, x1: C.x + nx * s + h[0] * 0.3, y1: C.y + ny * s + h[1] * 0.3, u: 1, col: '#1c0c10', w: 2, alpha: a });
      g.floorLine({ x0: C.x - h[0] * L, y0: C.y - h[1] * L, x1: C.x, y1: C.y, u: 1, col: P.mid, w: 1, alpha: a * 0.5 * (1 - sat(lt / 0.5)) });
    } },
    { t: T_STOP, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const h = hdW(C, 0.995); g.dust({ x: C.x + h[0] * 0.8, y: C.y + h[1] * 0.8, lt, n: 12, seed: C.seed + 6, r0: [0.3, 0.8], r1: [2, 4.5], life: [0.6, 1.0], size: [2, 4], cols: DUST, alpha: 0.45, rise: 0.5, split: true }); } },
    // then the air he dragged ARRIVES: long streaks run past him from behind and on toward the defender
    { t: 2.38, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const h = hdW(C, 0.995), nx = -h[1], ny = h[0];
      for (let i = 0; i < 16; i++) {
        const born = hsh(C.seed, i, 5) * 0.22, tau = lt - born; if (tau < 0 || tau > 0.42) continue;
        const off = (hsh(C.seed, i, 6) - 0.5) * 4.4, z = 0.4 + hsh(C.seed, i, 7) * 5, d = -5 + tau * 34, L = 2.2 + hsh(C.seed, i, 8) * 2.4;
        const x1 = C.hx + h[0] * d + nx * off, y1 = C.hy + (h[1] * d + ny * off) * 0.62, a = (1 - tau / 0.42);
        if ((ny * off > 0) !== (g.pass === 'front')) continue;
        g.taper({ x0: x1, y0: y1, z0: z, x1: x1 - h[0] * L, y1: y1 - h[1] * L * 0.62, z1: z, w0: 2, w1: 1, cols: [P.core, P.hot, P.rose], alpha: a });
      }
    } },
    { t: 2.38, d: 0.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = hdW(C, 0.995); g.parts({ x: C.x - h[0] * 2, y: C.y - h[1] * 2, z: [0.2, 3], lt, n: 14, seed: C.seed + 7, shape: 'px', dir: Math.atan2(h[1], h[0]), spread: 0.5, speed: [10, 18], up: [-0.5, 1.5], drag: 1.6, life: [0.35, 0.6], size: [1, 2], cols: [P.hot, P.rose, ...DUST], colMode: 'random', split: true }); } },
  ],

  sounds: {
    // still air: a faint room tone and nothing else
    'live.quick.still': (s) => { s.noise(0.6, { type: 'bandpass', f0: 260, q: 0.7, gain: 0.018, attack: 0.25 }); s.osc('sine', 55, 50, 0.6, { gain: 0.02, attack: 0.3 }); return 0.6; },
    // the set: two shoe squeaks on the line and a chalk tap
    'live.quick.set': (s) => { s.osc('square', 2300, 2700, 0.05, { gain: 0.022, lp: 5200 }); s.osc('square', 2500, 2900, 0.04, { gain: 0.018, lp: 5200, at: 0.09 }); s.noise(0.03, { type: 'bandpass', f0: 1800, q: 2, gain: 0.05, at: 0.06 }); return 0.16; },
    // the held beat: one breath in (the only sound)
    'live.quick.inhale': (s) => { s.noise(0.18, { type: 'bandpass', f0: 900, f1: 1800, q: 1.6, gain: 0.03, attack: 0.15 }); s.noise(0.16, { type: 'highpass', f0: 3200, gain: 0.008, attack: 0.12 }); return 0.18; },
    // the drive: a rubber bite and a thump from the rear foot, the air torn
    'live.quick.go': (s) => { s.osc('sine', 150, 55, 0.18, { gain: 0.3 }); s.noise(0.05, { type: 'lowpass', f0: 1600, gain: 0.16, attack: 0.0006 }); s.noise(0.25, { type: 'bandpass', f0: 700, f1: 2600, q: 1.1, gain: 0.06, attack: 0.02 }); return 0.26; },
    // the airflow bed: rising with the speed (the band climbs, the level grows), cut dead by the stop
    'live.quick.wind': (s) => { s.noise(0.95, { type: 'bandpass', f0: 350, f1: 3800, q: 0.8, gain: 0.11, attack: 0.85 }); s.noise(0.9, { type: 'highpass', f0: 2600, gain: 0.025, attack: 0.8 }); return 0.95; },
    // a foot contact: a short rubber slap (pitched by the cue as the strides quicken)
    'live.quick.step': (s) => { s.osc('sine', 130, 70, 0.045, { gain: 0.18 }); s.noise(0.018, { type: 'bandpass', f0: 2200, q: 1.4, gain: 0.08, attack: 0.0004 }); return 0.05; },
    // the barrier: an N-wave double crack and a low rolling body
    'live.quick.boom': (s) => { s.noise(0.012, { type: 'highpass', f0: 1800, gain: 0.32, attack: 0.0003 }); s.noise(0.012, { type: 'highpass', f0: 1500, gain: 0.26, attack: 0.0003, at: 0.045 }); s.osc('sine', 72, 30, 0.6, { gain: 0.3, at: 0.01 }); s.noise(0.5, { type: 'lowpass', f0: 500, f1: 160, gain: 0.08, at: 0.02 }); return 0.65; },
    // the dead stop: a long rubber squeal falling in pitch and a planted thud
    'live.quick.skid': (s) => { s.noise(0.32, { type: 'bandpass', f0: 3200, f1: 1900, q: 9, gain: 0.07, attack: 0.004 }); s.osc('square', 1900, 1500, 0.28, { gain: 0.012, lp: 4000 }); s.osc('sine', 110, 50, 0.16, { gain: 0.26 }); return 0.34; },
    // the dragged air passing: a whoosh that sweeps down as it goes by
    'live.quick.wash': (s) => { s.noise(0.55, { type: 'bandpass', f0: 3200, f1: 420, q: 1.1, gain: 0.12, attack: 0.08 }); s.noise(0.4, { type: 'lowpass', f0: 600, gain: 0.04, attack: 0.05 }); return 0.55; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Speed): the SLIPSTREAM
// Speed is a 20 s state, so its overlay is the activation: no ring. The air goes still and then rips back off him - a
// cone of pressure arcs opens ahead of his chest, a long fan of dust thrown back from his feet along the line he faces,
// airflow streamers peeling off his head and hands, the slipstream behind him while it lasts.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const dirOf = (C) => { const w = C.who; const a = w ? (w.bodyFacing ?? w.facing ?? 0) : 0; return [Math.cos(a), Math.sin(a)]; };
const UJ = {};
const ujnt = (C, n) => (C.joint ? C.joint(n, UJ) : { x: C.hx, y: C.hy, z: 3.2 });
function kit(P2) {
  // the streamers: from a joint, back against where he faces, waving
  const streamer = (C, name, len, seed, k, lt) => {
    const j = ujnt(C, name), d = dirOf(C), nx = -d[1], ny = d[0]; let px = j.x, py = j.y, pz = j.z;
    for (let i = 1; i <= 8; i++) { const s = i / 8, wv = Math.sin(s * 5 + lt * 16 + seed) * 0.35 * s, x = j.x - d[0] * len * s + nx * wv, y = j.y - d[1] * len * s * 0.62 + ny * wv * 0.62, z = j.z - s * 0.3; g0.taper({ x0: px, y0: py, z0: pz, x1: x, y1: y, z1: z, w0: Math.max(1, 3 * (1 - s)), w1: 1, col: s < 0.3 ? P2.core : s < 0.7 ? P2.hot : P2.rose, alpha: k * (1 - s) }); px = x; py = y; pz = z; }
  };
  let g0 = null;
  return {
    stage: { dark: 0.32, pool: 56, rim: 0.55, rimCol: P2.hot, floor: 0.15, floorCol: P2.mid },
    trail: { col: P2.rose, tint: 0.55, life: 0.4, alpha: 0.45, step: 1.2 },
    fx: [{ t: 0, pass: 'back', tag: 'energy', fn: (g, lt, C) => { if (C.env <= 0.03) return; g0 = g; const sp = Math.min(1, (C.spd || 0) / 14), k = C.env * (0.35 + 0.65 * sp); streamer(C, 'head', 2.2 + sp * 3, 1, k, lt); streamer(C, 'handW', 1.6 + sp * 2.4, 4, k * 0.8, lt); streamer(C, 'handS', 1.6 + sp * 2.4, 2, k * 0.8, lt); } }],
    start: () => [
      // the cone: pressure arcs opening ahead of his chest
      it(0, 0.5, 'front', (g, lt, C, b) => { const d = dirOf(C), ang = Math.atan2(d[1] / 0.62, d[0]), ch = ujnt(C, 'chest'); for (let k = 0; k < 4; k++) { const q = sat((lt - k * 0.05) / 0.34); if (q <= 0 || q >= 1) continue; const r = 0.5 + q * (2 + k * 1.2); g.curved({ x: ch.x - d[0] * r * 0.5, y: ch.y - d[1] * r * 0.5 * 0.62, z: ch.z, r, a0: ang - 1.05, span: 2.1, w: Math.max(1, 3 - k), sq: 0.62, col: k ? P2.hot : P2.core, alpha: 1 - q }); } }, 'waves'),
      // the dust fan thrown back from his feet along the line he faces
      it(0, 0.9, 'split', (g, lt, C, b) => { const d = dirOf(C); g.parts({ x: b.x - d[0] * 0.8, y: b.y - d[1] * 0.8, z: 0.1, lt, n: 20, seed: b.seed + 1, shape: 'px', dir: Math.atan2(-d[1], -d[0]), spread: 0.9, speed: [5, 15], up: [0.5, 3], grav: 8, drag: 2.2, life: [0.35, 0.7], size: [1, 3], cols: DUST, split: true }); g.dust({ x: b.x - d[0] * 2, y: b.y - d[1] * 2, lt, n: 8, seed: b.seed + 2, r0: [0.2, 0.6], r1: [1.5, 3.5], life: [0.5, 0.8], size: [2, 4], cols: DUST, alpha: 0.4, rise: 0.4, split: true }); }, 'dust'),
      // and streaks shot forward past him
      it(0.02, 0.4, 'split', (g, lt, C, b) => { const d = dirOf(C); g.parts({ x: b.x, y: b.y, z: [0.5, 5], lt, n: 18, seed: b.seed + 3, shape: 'streak', dir: Math.atan2(d[1], d[0]), spread: 0.4, speed: [18, 32], up: [-0.5, 0.5], drag: 2.5, life: [0.12, 0.28], len: 0.04, cols: [P2.core, P2.hot, P2.rose], core: P2.core, split: true }); }, 'sparks'),
    ],
    step: () => [it(0, 0.35, 'split', (g, lt, C, b) => { const d = dirOf(C); g.parts({ x: b.x, y: b.y, z: 0.1, lt, n: 6, seed: b.seed + 4, shape: 'px', dir: Math.atan2(-d[1], -d[0]), spread: 0.9, speed: [2, 6], up: [0.5, 2], grav: 6, drag: 3, life: [0.2, 0.35], size: [1, 2], cols: DUST, split: true }); }, 'dust')],
    hit: () => [it(0, 0.3, 'front', (g, lt, C, b) => { const d = dirOf(C), ang = Math.atan2(d[1] / 0.62, d[0]), q = sat(lt / 0.26); g.curved({ x: b.x, y: b.y, z: (b.z || 0) + 3, r: 0.5 + q * 2, a0: ang - 0.9, span: 1.8, w: 2, sq: 0.62, col: P2.hot, alpha: 1 - q }); }, 'waves')],
    finish: () => [
      // the air catching up: streaks running past him and on, a skid on the floor
      it(0, 0.6, 'split', (g, lt, C, b) => { const d = dirOf(C), nx = -d[1], ny = d[0]; for (let i = 0; i < 12; i++) { const born = hsh(b.seed, i, 5) * 0.18, tau = lt - born; if (tau < 0 || tau > 0.4) continue; const off = (hsh(b.seed, i, 6) - 0.5) * 4, z = 0.4 + hsh(b.seed, i, 7) * 4.6, dd = -4 + tau * 30, x1 = b.x + d[0] * dd + nx * off, y1 = b.y + (d[1] * dd + ny * off) * 0.62; if ((ny * off > 0) !== (g.pass === 'front')) continue; g.taper({ x0: x1, y0: y1, z0: z, x1: x1 - d[0] * 2.6, y1: y1 - d[1] * 2.6 * 0.62, z1: z, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.rose], alpha: 1 - tau / 0.4 }); } }, 'energy'),
      it(0, 1.6, 'ground', (g, lt, C, b) => { const d = dirOf(C), a = 0.7 * (1 - sat((lt - 0.7) / 0.9)), nx = -d[1] * 0.45, ny = d[0] * 0.45 * 0.62; for (const s of [-1, 1]) g.floorLine({ x0: b.x + nx * s - d[0] * 2.4, y0: b.y + ny * s - d[1] * 2.4, x1: b.x + nx * s, y1: b.y + ny * s, u: 1, col: '#1c0c10', w: 2, alpha: a }); }, 'ground'),
    ],
    dash: () => [it(0, 0.5, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P2.hot, w: 1, alpha: 0.7 * (1 - sat(lt / 0.5)) }), 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'quick live sfx'); }
  registerUlt('quick', kit, { impactFrames: false });
  // Speed is a 20 s state, not a staged move: its overlay is the activation only (the stage never sits on him for 20 s)
  BRIEF.set('quick.speed', 0.9);
  return script;
}
export default script;
