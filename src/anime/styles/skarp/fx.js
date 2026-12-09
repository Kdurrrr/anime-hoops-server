// SKARP presentation (request 13 s.18 "Visual identity", request 14 s.34; docs/anime/skarp.md "Presentation"). The
// request proposes yellow lightning, white-hot cores, orange impact flashes and black contours; the footage watched
// (docs/research/bbz-styles4-skarp.md) reads whiter and bluer, so the bolts are white at the core, yellow-white in the
// glow, an orange edge on impacts and a thin cyan fleck.
//
// (q14) Skarp's own shape language - "limits removed" - is INK LIGHTNING: every bolt is a white-hot line inside a
// BLACK contour (so it reads in grayscale as white-on-black, never as a glow), and three devices no other Style uses:
//   - the CUT: a horizontal tear through the air where a hit lands (a white slit between two black lips whose halves
//     slip apart by a pixel), the move's climax instead of the shared silhouette impact frame;
//   - the LANE: the travel drawn as parallel slits at knee, hip and chest height along his real path, with a scorched
//     black streak on the floor that keeps a few white sparks for a second;
//   - CURRENT THROUGH THE BODY: short ink bolts that jump joint to joint (shoulder > elbow > hand, hip > knee > ankle)
//     on the real rig (anim.rigFor), on him before a move (anticipation) and on the victim after it (resolve).
// Body percussion in the sound (sfx.js): the slap is a slap, the clap is a clap, each under an electrical crack.
// No creatures, faces or drawn figures; PapayaVision is warm orange with thin geometric targeting lines. Every move is
// drawn from the 'skarp:*' events (exact sim positions). Presentation only: nothing here is read by the sim, and all
// randomness is hashed from sim time (no Math.random).
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C } from './config.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H } from '../../anim/pose.js';
const NOLOOK = 'skarp.papaya.noLook';                                    // (index.js's status id)

const TAU = Math.PI * 2;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
const BOLT = ['#ffffff', C.yellow, C.orange];                            // core, colour, glow
const COLD = ['#ffffff', C.cyan, C.yellow];                               // the footage's whiter, bluer bolt
const WARM = ['#ffffff', C.papaya, C.papayaPale];                         // PapayaVision
// a hash in [0, 1) (presentation only; seeded from sim time and a mark's own seed, never Math.random)
const hs = (n) => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
// the joint chains current runs along (a rig's J: sh / elbow / hand / hip / knee / ankle keyed -1 / 1, chest, head)
const ARM = (s) => [['sh', s], ['elbow', s], ['hand', s]];
const LEG = (s) => [['hip', s], ['knee', s], ['ankle', s]];
const ARMS = [['hand', -1], ['elbow', -1], ['sh', -1], ['sh', 1], ['elbow', 1], ['hand', 1]];
const VICTIM = [['hand', 1], ['elbow', 1], ['sh', 1], ['hip', -1], ['knee', -1]];

let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('skarp.spark', { kind: 'spark', colors: ['#ffffff', C.yellow, C.cyan], core: '#ffffff', life: [0.1, 0.22], size: [0.02, 0.04], speed: [4, 9], up: [1, 4], gravity: 14, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('skarp.flash', { kind: 'flare', colors: ['#ffffff', C.yellow], core: '#ffffff', life: [0.04, 0.07], size: [0.22, 0.32], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('skarp.shard', { kind: 'poly', sides: 3, colors: [C.black, C.steel], life: [0.25, 0.45], size: [0.05, 0.09], speed: [3, 7], up: [1.5, 4], gravity: 14, spin: [8, 16], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('skarp.ring', { kind: 'shock', colors: ['#ffffff', C.yellow, C.orange], core: '#ffffff', life: [0.14, 0.2], size: [0.7, 1.0], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('skarp.dust', { kind: 'smoke', colors: ['#7b7f8a', '#3e414a'], life: [0.25, 0.45], size: [0.16, 0.36], speed: [1, 2.6], dir: 'radial', up: [0.2, 0.6], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('skarp.ghost', { kind: 'afterimage', colors: ['#dff6ff'], life: [0.12, 0.2], alphaMax: 0.45 });
  defineV('skarp.papaya', { kind: 'flare', colors: [C.papayaPale, C.papaya], core: '#ffffff', life: [0.08, 0.12], size: [0.22, 0.3], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  // a foot plant at speed: a pinpoint white tick and a black pressure dot (the aura's react.footPlant)
  defineV('skarp.plant', { kind: 'spark', colors: ['#ffffff', C.yellow], core: '#ffffff', life: [0.05, 0.1], size: [0.02, 0.03], speed: [2, 5], up: [0.5, 1.5], gravity: 18, alpha: 'fadeOut', layer: 'air' });
  defineV('skarp.dot', { kind: 'shock', colors: [C.black, C.steel], core: C.black, life: [0.12, 0.18], size: [0.2, 0.3], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
}

// ------------------------------------------------------------ poses (on the real player; presentation only)
// the slap: the strong hand drawn back at the antic, then thrown flat across at hip height
definePose('skarp.slap', { in: 0.02, out: 0.1, dur: 0.3, at(p, u, t, o, P) {
  const k = Math.min(1, u * 2.2);
  H(P, 1, 0.15 + 0.85 * k, 0.9 - 1.5 * k, 0.55, 1, 0);
  P.crouch = 0.35; P.twist = 0.45 - 0.9 * k; P.lf = 0.35 * k;
} });
// the no-look: the body squared to the rim, the head turned away (PapayaVision's look, no face is drawn)
definePose('skarp.noLook', { in: 0.04, out: 0.12, dur: 0.5, at(p, u, t, o, P) { P.turn = 0.85; P.nod = -0.1; } });
// the crouch before a burst (Thunder Swarm, the dash's push-off)
definePose('skarp.coil', { in: 0.02, out: 0.06, dur: 0.12, at(p, u, t, o, P) { P.crouch = 0.85; P.lf = 0.3; P.nod = 0.3; } });
// (q14) the clap itself: the arms thrown wide while he sinks, then both hands slammed together in front of the chest
// (the flash comes out of the hands' meeting point)
definePose('skarp.clap', { in: 0.02, out: 0.1, dur: 0.24, at(p, u, t, o, P) {
  const k = u < 0.35 ? 0 : Math.min(1, (u - 0.35) / 0.12), r = 1.15 - 1.05 * k, f = 0.35 + 0.55 * k;
  H(P, 1, f, r, 0.55 - 0.1 * k, 1, 0); H(P, -1, f, -r, 0.55 - 0.1 * k, 1, 0);
  P.crouch = 0.6 - 0.25 * k; P.nod = 0.2; P.lf = 0.15 * k;
} });

// (q14 aura, fx.md s.18) ELECTRIC anchored on the BODY - the bolts hug his silhouette from hip to shoulder (no other
// Style wraps the torso: izure / cyber use the limbs, basketballgod / judgement the crown, kingnyc / silver / spider
// the ground) - re-cut very fast (a twitch, not a hum), drawn white over a heavy BLACK dithered contour (pressure, with
// cols[2] black), off most of the time at rest and nearly always on at a sprint; plus ATMOSPHERIC: his real silhouette
// left behind only at full speed (minSpeed 12: a sprint, a burst). PapayaVision recolours the current papaya.
function auraProfile(zone) {
  const cur = zone ? ['#ffffff', C.papaya, C.black] : ['#ffffff', C.yellow, C.black];
  return {
    id: zone ? 'skarp.papaya' : 'skarp', blend: 3, restrain: 2.2, style: 'skarp', palette: C, awakened: false,
    clocks: { fast: 6, med: 1.4, slow: 0.3, slowDepth: 0.12, expand: 0.04 },
    base: {
      outline: { cols: zone ? [C.papaya, C.papayaPale] : [C.black, '#ffffff'], thick: [0.1, 0.25], pulse: 0.7, protrude: [1, 1], alpha: [0.2, 0.6], add: !!zone },
      tongues: [],
      light: { col: zone ? C.papaya : C.cyan, r: [0.7, 1.1], k: [0.02, 0.08] },
    },
    family: [
      { type: 'electric', anchors: 'body', n: [1, 3], regen: [0.03, 0.07], segs: 6, jag: 0.3, branches: [0, 1], branchLen: 0.35, r: 0.8, reach: 1,
        duty: [0.2, 0.7], crawl: 22, w: [1, 2], pressure: 0.95, bend: 0.9, cols: cur, front: 0.6 },
      { type: 'atmospheric', front: 0.1, mist: null, smoke: null, light: null, ghost: { col: zone ? C.papayaPale : '#dff6ff', every: 0.05, life: 0.14, alpha: 0.4, minSpeed: 12 } },
    ],
    states: { idle: 0.2, walk: 0.45, sprint: 1, dribble: 0.65, ability: 0.6 },
    comps: [],
    motion: {},
    react: { footPlant: [{ v: 'skarp.plant', n: 2, z: 0.05 }, { v: 'skarp.dot', n: 1 }], takeoff: [{ v: 'skarp.dot', scale: 1.4 }], land: [{ v: 'skarp.dust', n: 2 }, { v: 'skarp.dot', scale: 1.6 }] },
    impacts: {},
  };
}

// ------------------------------------------------------------ pixel helpers (screen pixels)
const px = (c, x, y, col, a = 1, w = 1, h = 1) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(x, y, w, h); };
function line(c, a, b, col, alpha, w = 1, dash = 0) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
  c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i <= n; i++) { if (dash && Math.floor(i / dash) % 2) continue; c.fillRect(Math.round(a.x + (b.x - a.x) * i / n) - (w >> 1), Math.round(a.y + (b.y - a.y) * i / n) - (w >> 1), w, w); }
}
function floorRing(c, x, y, r, col, a, dash = 0, rot = 0) {
  const n = Math.max(12, Math.round(r * PPF * 2.4));
  c.globalAlpha = a; c.fillStyle = col;
  for (let i = 0; i < n; i++) { if (dash && Math.floor((i + rot) / dash) % 2) continue; const t = (i / n) * TAU, s = W2S(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.62, 0); c.fillRect(s.x, s.y, 1, 1); }
}
// a thin geometric reticle (PapayaVision's targeting): a dashed square turned 45 degrees with four ticks
function reticle(c, s, r, col, a, rot = 0) {
  const P = [0, 1, 2, 3].map((i) => ({ x: s.x + Math.round(Math.cos(rot + i * TAU / 4) * r), y: s.y + Math.round(Math.sin(rot + i * TAU / 4) * r * 0.62) }));
  for (let i = 0; i < 4; i++) line(c, P[i], P[(i + 1) % 4], col, a, 1, 2);
  for (const q of P) px(c, q.x - 1, q.y, col, a, 3, 1);
}
// a jagged polyline between two screen points (pinned ends), hashed from seed
const JP = [];
function jagPts(a, b, segs, amp, seed) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  JP.length = 0;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, o = i === 0 || i === segs ? 0 : (hs(seed + i * 31) - 0.5) * 2 * amp;
    JP.push({ x: Math.round(a.x + dx * u + nx * o), y: Math.round(a.y + dy * u + ny * o) });
  }
  return JP;
}
// INK LIGHTNING: a black contour, the colour, the white-hot core line
function ink(c, pts, col, alpha, w = 1, dark = 0.9) {
  for (let i = 1; i < pts.length; i++) line(c, pts[i - 1], pts[i], C.black, alpha * dark, w + 2);
  if (w > 1) for (let i = 1; i < pts.length; i++) line(c, pts[i - 1], pts[i], col, alpha, w);
  else for (let i = 1; i < pts.length; i++) line(c, pts[i - 1], pts[i], col, alpha * 0.8, 1);
  for (let i = 1; i < pts.length; i++) line(c, pts[i - 1], pts[i], '#ffffff', alpha, 1);
}
// a SLIT: the white-hot line with a black lip a few pixels above and below it (an opening in the picture, not a bar)
function slit(c, a, b, gap, col, al) {
  const o = gap + 1;
  line(c, { x: a.x, y: a.y - o }, { x: b.x, y: b.y - o }, C.black, 0.85 * al, 1); line(c, { x: a.x, y: a.y + o }, { x: b.x, y: b.y + o }, C.black, 0.85 * al, 1);
  if (col) line(c, a, b, col, 0.6 * al, Math.min(3, gap * 2 - 1));
  line(c, a, b, '#ffffff', al, 1);
}
function disc(c, x, y, r, col, a) { c.globalAlpha = a; c.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy))); c.fillRect(x - w, y + dy, w * 2 + 1, 1); } }

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v?.y ?? 0, v?.x ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const say = (p, text, pal = [C.yellow, C.orange], z = 7.5) => { if (!text) return; try { fx.label?.(text, p.pos.x, p.pos.y, z, { pal, follow: p }); } catch { /* */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const mine = (p) => p === anime.player;
  // the drawn body (a live pose's proxy when there is one): its joints are where the effects come from
  const rig = (p) => { try { return anime.anim?.rigFor?.(p) || p; } catch { return p; } };
  const jt = (p, name, side) => { const J = p && rig(p).J; if (!J) return null; const j = side == null ? J[name] : J[name]?.[side]; return j && Number.isFinite(j.x) ? j : null; };
  const handOf = (p, s = 1) => jt(p, 'hand', s) || { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 3.2 };
  const chestOf = (p) => jt(p, 'chest') || { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 3.6 };
  const shake = (a, d) => { try { fx.shake?.(a, d); } catch { /* */ } };
  const bolt = (a, b, o = {}) => { try { return fx.bolt(a, b, { cols: BOLT, dark: C.black, w: 2, life: [0.08, 0.16], regen: [0.03, 0.06], branches: [1, 3], disp: 0.2, layer: 'air', ...o }); } catch { return null; } };
  const crawl = (x, y, o = {}) => { try { fx.crawl(x, y, { cols: BOLT, dark: C.black, n: 4, len: 3.5, layer: 'ground', ...o }); } catch { /* */ } };
  const ballNear = (q) => { let best = null, d = 1e9; for (const b of anime.balls || []) { const dd = Math.hypot(b.x - q.x, b.y - q.y); if (dd < d) { d = dd; best = b; } } return d < 8 ? best : null; };

  const recs = new Map();
  const PROF = { base: auraProfile(false), zone: auraProfile(true) };
  let crackT = 0;
  function sync() {
    const t = now();
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, zone = !!st?.zone?.active;
      if (!r) { r = { au: null, zone: null, ready: 0 }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.zone !== zone) { r.au?.detach?.(); r.au = v3.aura(p, zone ? PROF.zone : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.zone = zone; }
      r.au?.setLevel?.(zone ? 'max' : (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('skarp.')) ? 'active' : 'hint');
      if (r.ready && (t > r.ready || !p.ball)) r.ready = 0;
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
    // Rumble and Flash is open: the current runs arm to arm across his shoulders, a short ink bolt every ~0.13 s
    if (t - crackT > 0.13) {
      crackT = t;
      for (const [p, r] of recs) if (r.ready && seen(p) && !p.down) mark({ kind: 'zap', who: p, chain: ARMS, life: 0.09, seed: (t * 977) | 0, amp: 2 });
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'skarp fx sync'); } });

  const ghosts = new Map();
  const ghostOn = (p, dur, max = 4, every = 0.03) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col: '#dff6ff', every, life: 0.2, alpha: 0.45, dur, max })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // short-lived drawings (sim time). air: zap (current along a joint chain), knot (charge at a joint), cut (the tear),
  // lane (slits along a path), rays (contact star), sweep (the slapping hand's arc), tail (a ball's ink trail), aim,
  // lock, look. ground: press (pressure ring + cracks), streak, scorch (burnt lane), skid.
  const marks = [];
  let seedN = 1;
  const mark = (m) => { marks.push({ t0: now(), seed: (seedN++ * 7919) | 0, ...m }); return m; };
  const zap = (who, chain, life, o = {}) => mark({ kind: 'zap', who, chain, life, amp: 3, ...o });
  const cut = (at, dir, len, life = 0.22, o = {}) => mark({ kind: 'cut', at, dir, len, life, ...o });
  const rays = (at, n, len, life = 0.16, o = {}) => mark({ kind: 'rays', at, n, len, life, rot: hs(seedN * 13) * TAU, ...o });
  const lane = (from, to, zs, life, o = {}) => { if (from && to) mark({ kind: 'lane', from, to, zs, life, ...o }); };
  const scorch = (from, to, life = 1.3) => { if (from && to) mark({ kind: 'scorch', from, to, life }); };
  const skid = (at, dir, life = 0.9) => { if (at) mark({ kind: 'skid', at, dir, life }); };
  const tail = (b, life, col = C.yellow) => { if (b) mark({ kind: 'tail', ball: b, life, col, pts: [] }); };
  // a score on the rim: one heavy ink bolt drops out of the sky ONTO the rim (not the floor), the tear through the
  // rim's height, a rim-sized contact star; a short crawl on the floor under it
  function rimStrike(R, p) {
    if (!R) return;
    const top = { x: R.x - 0.6, y: R.y, z: (R.z || 10) + 16 };
    bolt(top, R, { w: 3, branches: [2, 3], disp: 0.16, life: [0.14, 0.2] });
    cut({ x: R.x, y: R.y, z: R.z || 10 }, 0, 6 * PPF, 0.26);
    rays({ x: R.x, y: R.y, z: R.z || 10 }, 6, 2.4 * PPF, 0.18);
    crawl(R.x, R.y + 0.1, { n: 3, len: 2.5 });
    shake(2, 0.15); sfx('skarp.thunder', p, { v: 1 });
  }

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    if (!seen(p)) return;
    switch (e.type) {
      case 'skarp:lightningSlap':
        // anticipation: the current runs down the slapping arm into a charged knot at the hand; commit: the lunge as
        // slits and afterimages, the hand's own arc; resolve: the tear through the contact, the contact star, the
        // current through the victim's whole body, the ball knocked loose with an ink tail, his feet skidding
        if (S === 'antic') { pose(p, 'skarp.slap', 0.34); zap(p, ARM(1), 0.3, { amp: 3 }); mark({ kind: 'knot', who: p, j: ['hand', 1], life: 0.3, r: 2 }); sfx('skarp.charge', p, { v: 0.6 }); }
        else if (S === 'approach') { ghostOn(p, 0.22, 3); lane(pt(e.at), pt(e.to || e.at), [1.0, 3.6], 0.3, { cold: true }); mark({ kind: 'press', at: pt(e.at), r: 1.6, life: 0.25 }); sfx('skarp.zip', p, { v: 0.7 }); }
        else if (S === 'swing') { mark({ kind: 'sweep', who: p, j: ['hand', 1], life: 0.24, pts: [] }); zap(p, ARM(1), 0.12, { amp: 2 }); }
        else if (S === 'contact') {
          ghostOff(p);
          const Hd = handOf(p, 1), d = ang(e.dir), q = e.victim;
          const V = { x: Hd.x, y: Hd.y, z: Hd.z };
          cx.play([{ v: 'skarp.flash', n: 1 }, { v: 'skarp.spark', n: 12 }, { v: 'skarp.shard', n: 6 }], V);
          cut(V, 0, 9 * PPF, 0.2); rays(V, 7, 2.2 * PPF, 0.16);
          if (q) { zap(q, VICTIM, 0.4, { amp: 2, col: C.yellow, flick: 0.4 }); skid(pt(q), d, 1.0); tail(ballNear(q.pos), 0.7); }
          if (e.victimAt) { crawl(e.victimAt.x, e.victimAt.y, { dir: d, n: 3 }); mark({ kind: 'press', at: pt(e.victimAt), r: 3.2, life: 0.35 }); }
          shake(3, 0.18); sfx('skarp.slapHit', p, { v: 1 }); sfx('skarp.crack', p, { v: 0.9 });
        } else if (S === 'whiff' || S === 'refused') { ghostOff(p); cx.play([{ v: 'skarp.spark', n: 5 }], pt(e.at, 3)); cut(pt(handOf(p, 1)), 0, 3 * PPF, 0.14, { thin: true }); sfx('skarp.fizzle', p, { v: 0.5 }); }
        break;
      case 'skarp:thunderSwarm':
        // anticipation: current climbs both legs, a pressure dent under him; each leg of the drive: slits at three
        // heights + a burnt lane on the floor; the cut: a skid and the planted leg lit; then the ready crackle
        if (S === 'crouch') { pose(p, 'skarp.coil', e.dur || 0.1); zap(p, LEG(-1), 0.2); zap(p, LEG(1), 0.2); mark({ kind: 'press', at: A, r: 2.2, life: 0.3 }); sfx('skarp.charge', p, { v: 0.8 }); }
        else if (S === 'burst') {
          ghostOn(p, 0.22, 4);
          lane(pt(e.at), pt(e.to), [0.5, 2.4, 4.3], 0.32, { cold: e.n === 2 }); scorch(pt(e.at), pt(e.to));
          cx.play([{ v: 'skarp.flash', n: 1, z: 0.6 }, { v: 'skarp.dust', n: 2 }], A);
          crawl(A.x, A.y, { dir: ang(e.dir) + Math.PI, n: 2, len: 2.5 });
          sfx(e.n === 2 ? 'skarp.crack' : 'skarp.zip', p, { v: e.n === 2 ? 0.8 : 0.9 }); sfx('skarp.plant', p, { v: 1 });
        } else if (S === 'cut') { skid(A, ang(e.dir), 1.1); zap(p, LEG(e.side || 1), 0.16); cx.play([{ v: 'skarp.spark', n: 8, z: 0.3 }, { v: 'skarp.dust', n: 2 }], A); lane(pt(e.at), pt(e.to), [1.0, 3.6], 0.25); sfx('skarp.zip', p, { v: 0.7 }); sfx('skarp.plant', p, { v: 0.9 }); }
        else if (S === 'end') { ghostOff(p); const r = recs.get(p); if (r) r.ready = now() + 3; zap(p, ARMS, 0.2, { amp: 2 }); sfx('skarp.static', p, { v: 0.7 }); }
        break;
      case 'skarp:rumbleAndFlash': {
        const r = recs.get(p);
        if (S === 'gather') { if (r) r.ready = 0; zap(p, ARM(1), 0.18); zap(p, ARM(-1), 0.18); mark({ kind: 'knot', who: p, j: ['hand', 1], life: 0.2, r: 3, close: true }); sfx('skarp.charge', p, { v: 0.8 }); }
        else if (S === 'layup') { ghostOn(p, 0.5, 3, 0.04); const R = pt(rimAt(e.hoop)); const Hd = handOf(p, 1); if (R) bolt({ x: Hd.x, y: Hd.y, z: Hd.z }, R, { cols: COLD, w: 2 }); tail(ballNear(p.pos), 0.8, C.cyan); sfx('skarp.zip', p, { v: 0.9 }); }
        else if (S === 'shot') { const R = pt(rimAt(e.hoop)), Hd = handOf(p, 1); cut({ x: Hd.x, y: Hd.y, z: Hd.z }, 0, 4 * PPF, 0.18); rays({ x: Hd.x, y: Hd.y, z: Hd.z }, 5, 1.4 * PPF, 0.12); tail(ballNear(p.pos), 1.4); if (R) mark({ kind: 'aim', who: p, to: R, col: C.yellow, life: 0.5 }); sfx('skarp.crack', p, { v: 0.8 }); }
        else if (S === 'score') { ghostOff(p); rimStrike(pt(rimAt(e.hoop)) || A, p); }
        else if (S === 'rim' || S === 'blocked') ghostOff(p);
        break;
      }
      case 'skarp:dash':
        if (S === 'antic') { pose(p, 'skarp.coil', 0.08); zap(p, LEG(-1), 0.12); zap(p, LEG(1), 0.12); mark({ kind: 'press', at: A, r: 1.8, life: 0.25 }); sfx('skarp.charge', p, { v: 0.6 }); }
        else if (S === 'dash') {
          ghostOn(p, (e.dur || 0.28) + 0.05, 4, 0.025);
          const F = pt(e.at), T = pt(e.to);
          // the dash IS the cut: slits at knee, hip and chest the whole length of the run, the floor burnt under it
          lane(F, T, [0.5, 2.4, 4.3], 0.5, { cold: true, wide: true }); scorch(F, T, 1.5);
          rays({ x: F.x, y: F.y, z: 0.4 }, 6, 1.6 * PPF, 0.14);
          sfx('skarp.dash', p, { v: 1 }); sfx('skarp.plant', p, { v: 1 });
        } else if (S === 'end') { ghostOff(p); skid(A, ang({ x: A.x - (e.from?.x ?? A.x), y: A.y - (e.from?.y ?? A.y) }), 1.1); cx.play([{ v: 'skarp.dust', n: 3 }, { v: 'skarp.spark', n: 5 }], A); sfx('skarp.plant', p, { v: 0.8 }); }
        else if (S === 'layup') { const R = pt(rimAt(e.hoop)); const Hd = handOf(p, 1); if (R) bolt({ x: Hd.x, y: Hd.y, z: Hd.z }, R, { cols: COLD }); tail(ballNear(p.pos), 0.8, C.cyan); sfx('skarp.zip', p, { v: 0.9 }); }
        else if (S === 'score') { ghostOff(p); rimStrike(pt(rimAt(e.hoop)) || A, p); }
        break;
      case 'skarp:thunderClap':
        // anticipation: the arms thrown wide, current on both, a knot in each hand; commit: the hands slam together -
        // the flash out of their meeting point, a flat horizontal tear across his chest (the report), a pressure dent;
        // the travel: the path bolt + slits + a burnt lane; resolve: the take as a contact star at the victim's hands
        if (S === 'gather') { pose(p, 'skarp.clap', 0.26); zap(p, ARM(1), 0.14); zap(p, ARM(-1), 0.14); mark({ kind: 'knot', who: p, j: ['hand', 1], life: 0.12, r: 2 }); mark({ kind: 'knot', who: p, j: ['hand', -1], life: 0.12, r: 2 }); mark({ kind: 'press', at: A, r: 2.6, life: 0.3 }); sfx('skarp.charge', p, { v: 1 }); }
        else if (S === 'flash') {
          const a = handOf(p, 1), b = handOf(p, -1), M = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
          cx.play([{ v: 'skarp.flash', n: 1 }, { v: 'skarp.shard', n: 5 }], M);
          cut(M, 0, 8 * PPF, 0.24, { thick: true }); rays(M, 8, 1.8 * PPF, 0.14);
          cx.play([{ v: 'skarp.ring', n: 1 }], A);
          ghostOn(p, 0.25, 4, 0.02); shake(3, 0.14); sfx('skarp.handclap', p, { v: 1 }); sfx('skarp.clap', p, { v: 0.9 });
        } else if (S === 'path' && e.to) {
          const F = pt(e.at), T = pt(e.to);
          bolt({ x: F.x, y: F.y, z: 3.2 }, { x: T.x, y: T.y, z: 3.2 }, { w: 3, disp: 0.12, branches: [2, 4], stretch: 0.5, life: [0.16, 0.24] });
          lane(F, T, [1.0, 4.4], 0.45); scorch(F, T, 1.4);
          sfx('skarp.thunder', p, { v: 0.9 });
        } else if (S === 'interrupt') { const V = pt(e.victim || e.at, 3); cut(V, 0, 7 * PPF, 0.24); rays(V, 6, 1.8 * PPF, 0.14); }
        else if (S === 'take') {
          ghostOff(p);
          const q = e.victim, Hq = q ? handOf(q, 1) : pt(e.victimAt || e.at, 3), V = { x: Hq.x, y: Hq.y, z: Hq.z };
          cx.play([{ v: 'skarp.flash', n: 1 }, { v: 'skarp.spark', n: 12 }, { v: 'skarp.shard', n: 4 }], V);
          rays(V, 7, 2 * PPF, 0.16); cut(V, 0, 6 * PPF, 0.22);
          if (q) { zap(q, VICTIM, 0.3, { amp: 2 }); skid(pt(q), ang({ x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }), 0.8); }
          zap(p, ARM(1), 0.2); skid(pt(p), ang({ x: p.pos.x - (e.at?.x ?? p.pos.x), y: p.pos.y - (e.at?.y ?? p.pos.y) }), 1.0);
          shake(3, 0.16); sfx('skarp.crack', p, { v: 1 });
        } else if (S === 'whiff') { ghostOff(p); cx.play([{ v: 'skarp.spark', n: 5 }, { v: 'skarp.dust', n: 2 }], A); sfx('skarp.fizzle', p, { v: 0.6 }); }
        break;
      case 'skarp:papaya':
        // the Zone's accent: the warm current (the aura's papaya form), a warm ring on the floor, a visor slit across
        // the head at the toast; the no-look: two lines out of the head - the look away, the dashed aim to the rim
        if (S === 'on') { if (mine(p)) say(p, e.toast, [C.papayaPale, C.papaya], 8); cx.play([{ v: 'skarp.papaya', n: 1, z: 3 }, { v: 'skarp.ring', n: 1 }], A); const hd = jt(p, 'head'); if (hd) cut({ x: hd.x, y: hd.y, z: hd.z + 0.2 }, 0, 3 * PPF, 0.4, { col: C.papaya, thin: true }); zap(p, ARMS, 0.25, { col: C.papaya }); sfx('skarp.papaya', p, { v: 0.9 }); }
        else if (S === 'noLook') { pose(p, 'skarp.noLook', 0.6); mark({ kind: 'look', who: p, life: 0.7 }); cx.play([{ v: 'skarp.papaya', n: 1, z: 6 }], A); sfx('skarp.click', p, { v: 0.8 }); }
        else if (S === 'ankle') {
          const q = e.victim, V = pt(e.victimAt || e.at, 1);
          cx.play([{ v: 'skarp.papaya', n: 1 }, { v: 'skarp.spark', n: 6 }], V);
          mark({ kind: 'lock', who: p, victim: q, life: 0.5 });
          if (q) { zap(q, LEG(-1), 0.3, { col: C.papaya }); zap(q, LEG(1), 0.3, { col: C.papaya }); skid(pt(q), ang({ x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }) + 1.2, 1.0); }
          sfx('skarp.click', p, { v: 1 }); sfx('skarp.plant', p, { v: 0.7 });
        }
        break;
      default: break;
    }
  });

  // the floor: pressure rings with cracks, the white streaks, the burnt lanes, the skids, PapayaVision's warm ring
  anime.hooks.draw.ground?.push?.((c) => {
    try {
      const t = now();
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p) || !p.anime?.zone?.active) continue;
        // a rangefinder on the floor: a dashed papaya ring over a black one, four ticks stepping round it
        const k = 0.5 + 0.5 * Math.sin(t * 5), R = 1.9 + 0.2 * k, st = Math.floor(t * 4) * (TAU / 16), s0 = W2S(p.pos.x, p.pos.y, 0);
        floorRing(c, p.pos.x, p.pos.y + 0.08, R, C.black, 0.45, 3, Math.floor(t * 8));
        floorRing(c, p.pos.x, p.pos.y, R, C.papaya, 0.6 + 0.3 * k, 3, Math.floor(t * 8));
        for (let i = 0; i < 4; i++) { const a = st + i * TAU / 4, A1 = { x: s0.x + Math.cos(a) * (R - 0.35) * PPF, y: s0.y + Math.sin(a) * (R - 0.35) * PPF * 0.62 }, B1 = { x: s0.x + Math.cos(a) * (R + 0.45) * PPF, y: s0.y + Math.sin(a) * (R + 0.45) * PPF * 0.62 }; line(c, A1, B1, C.black, 0.6, 3); line(c, A1, B1, C.papayaPale, 0.95, 1); }
      }
      for (const m of marks) {
        const u = (t - m.t0) / m.life;
        if (u < 0 || u > 1) continue;
        if (m.kind === 'press' && m.at) {
          const rr = m.r * (0.4 + 0.6 * u);
          floorRing(c, m.at.x, m.at.y, rr, C.black, 0.6 * (1 - u), 0); floorRing(c, m.at.x, m.at.y, rr + 0.15, '#ffffff', 0.6 * (1 - u), 4);
          // short cracks out of the dent (the floor taking the pressure)
          const s0 = W2S(m.at.x, m.at.y, 0);
          for (let i = 0; i < 5; i++) { const a = hs(m.seed + i) * TAU, l0 = m.r * 0.25 * PPF, l1 = l0 + (0.4 + 0.6 * hs(m.seed + i + 9)) * m.r * 0.5 * PPF; const A1 = { x: s0.x + Math.cos(a) * l0, y: s0.y + Math.sin(a) * l0 * 0.62 }, B1 = { x: s0.x + Math.cos(a) * l1, y: s0.y + Math.sin(a) * l1 * 0.62 }; line(c, A1, B1, C.black, 0.6 * (1 - u), 2); line(c, A1, B1, '#ffffff', 0.5 * (1 - u), 1); }
        } else if (m.kind === 'streak' && m.from && m.to) {
          const a = W2S(m.from.x, m.from.y, 0), b = W2S(m.to.x, m.to.y, 0), kk = 1 - u;
          line(c, { x: a.x, y: a.y + 1 }, { x: b.x, y: b.y + 1 }, C.black, 0.35 * kk, m.wide ? 3 : 2);
          line(c, a, b, m.cold ? C.cyan : C.yellow, 0.5 * kk, m.wide ? 2 : 1);
          line(c, a, b, '#ffffff', 0.9 * kk, 1);
        } else if (m.kind === 'scorch' && m.from && m.to) {
          // the burnt lane: a black streak that fades slowly, a few white sparks still alive in it for a moment
          const a = W2S(m.from.x, m.from.y, 0), b = W2S(m.to.x, m.to.y, 0), kk = 1 - u;
          line(c, a, b, C.black, 0.55 * kk, 2);
          const n = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 10)), flick = Math.floor(t * 20);
          for (let i = 0; i < n; i++) { if (u > 0.5 && hs(m.seed + i) < u) continue; if (hs(m.seed + i * 7 + flick) < 0.35) continue; const w = hs(m.seed + i * 3); px(c, Math.round(a.x + (b.x - a.x) * w), Math.round(a.y + (b.y - a.y) * w) - 1, i % 3 ? '#ffffff' : C.yellow, 0.9 * kk, 1, 1); }
        } else if (m.kind === 'skid' && m.at) {
          // two short dark rubber lines behind the stop
          const d = m.dir || 0, s = W2S(m.at.x, m.at.y, 0), bx = -Math.cos(d), by = -Math.sin(d) * 0.62, nx = -by, ny = bx, L = 1.6 * PPF, kk = 1 - u;
          for (const sd of [-1, 1]) { const o = { x: s.x + nx * sd * 3, y: s.y + ny * sd * 2 }; line(c, o, { x: o.x + bx * L, y: o.y + by * L }, C.black, 0.45 * kk, 2); }
        }
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'skarp ground'); }
  });
  // the air: ink current on joints, charge knots, the tears, slit lanes, contact stars, the slap's arc, ball tails,
  // PapayaVision's aim, reticles and look lines
  anime.hooks.draw.air.push((c) => {
    try {
      const t = now(), bucket = Math.floor(t / 0.035);
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i], u = (t - m.t0) / m.life;
        if (u > 1 || u < -0.5 || (m.who && !anime.world.athletes.includes(m.who))) { marks.splice(i, 1); continue; }
        if (u < 0 || (m.who && !seen(m.who))) continue;
        switch (m.kind) {
          case 'zap': {
            // current jumping joint to joint on the drawn body, re-cut every ~35 ms, flickering off now and then
            if (hs(m.seed + bucket * 5) < (m.flick ?? 0.18)) break;
            let prev = null;
            for (let k = 0; k < m.chain.length; k++) {
              const j = jt(m.who, m.chain[k][0], m.chain[k][1]);
              if (!j) { prev = null; continue; }
              const s = W2S(j.x, j.y, j.z);
              if (prev) ink(c, jagPts(prev, s, 3, m.amp ?? 3, m.seed + k * 53 + bucket * 101), m.col || C.yellow, 1 - u * 0.7, 1, 0.55);
              prev = s;
            }
            break;
          }
          case 'knot': {
            const j = jt(m.who, m.j[0], m.j[1]); if (!j) break;
            const s = W2S(j.x, j.y, j.z), r = Math.max(1, Math.round(m.r * (m.close ? 1.6 - u : 0.7 + 0.5 * Math.sin(u * 20))));
            disc(c, s.x, s.y, r + 1, C.black, 0.85); disc(c, s.x, s.y, r, '#ffffff', 1);
            for (let k = 0; k < 4; k++) { const a = (bucket + k * 1.7 + m.seed) * 1.3, l = r + 2 + ((hs(m.seed + k + bucket) * 3) | 0); line(c, { x: s.x + Math.cos(a) * (r + 1), y: s.y + Math.sin(a) * (r + 1) }, { x: s.x + Math.cos(a) * l, y: s.y + Math.sin(a) * l }, k % 2 ? C.yellow : '#ffffff', 0.9, 1); }
            break;
          }
          case 'cut': {
            // the TEAR: opens in ~40 ms to full length - a white slit between two black lips, a flash of colour in it
            // only as it opens - the two halves slipped a pixel apart (one up, one down), then it shrinks and goes
            const s = W2S(m.at.x, m.at.y, m.at.z || 0), open = Math.min(1, u / 0.18), L = m.len * (0.35 + 0.65 * open) * (u > 0.6 ? 1 - (u - 0.6) * 1.5 : 1) / 2;
            const slip = u > 0.12 ? 1 : 0, gap = m.thin ? 1 : u < 0.4 ? (m.thick ? 3 : 2) : 1, al = u < 0.7 ? 1 : (1 - u) / 0.3;
            slit(c, { x: s.x - L, y: s.y - slip }, { x: s.x, y: s.y - slip }, gap, u < 0.14 ? m.col || C.yellow : null, al);
            slit(c, { x: s.x, y: s.y + slip }, { x: s.x + L, y: s.y + slip }, gap, u < 0.14 ? m.col || C.yellow : null, al);
            break;
          }
          case 'lane': {
            // the travel as slits at several heights (knee, hip, chest) along the real path, eaten from the back
            const kk = 1 - u, back = Math.min(1, u * 1.6);
            for (let k = 0; k < m.zs.length; k++) {
              const a = W2S(m.from.x, m.from.y, m.zs[k]), b = W2S(m.to.x, m.to.y, m.zs[k]);
              slit(c, { x: a.x + (b.x - a.x) * back, y: a.y + (b.y - a.y) * back }, b, m.wide && k === 1 ? 2 : 1, u < 0.25 ? (m.cold ? C.cyan : C.yellow) : null, kk);
            }
            break;
          }
          case 'rays': {
            // the contact star: straight ink rays out of the point, detaching and flying outward as it fades
            const s = W2S(m.at.x, m.at.y, m.at.z || 0);
            for (let k = 0; k < m.n; k++) {
              const a = m.rot + k * TAU / m.n + (hs(m.seed + k) - 0.5) * 0.5, L = m.len * (k % 2 ? 0.6 : 1) * (0.5 + 0.5 * Math.min(1, u / 0.25)), r0 = L * Math.min(0.85, u * 0.9);
              const A1 = { x: s.x + Math.cos(a) * r0, y: s.y + Math.sin(a) * r0 * 0.8 }, B1 = { x: s.x + Math.cos(a) * L, y: s.y + Math.sin(a) * L * 0.8 };
              line(c, A1, B1, C.black, 0.9 * (1 - u), 3); line(c, A1, B1, '#ffffff', 1 - u * 0.6, 1);
            }
            break;
          }
          case 'sweep': {
            // the slapping hand's arc, recorded from the real hand frame by frame: a white blade with a black edge
            const j = jt(m.who, m.j[0], m.j[1]);
            if (j && u < 0.6) { const s = W2S(j.x, j.y, j.z), L = m.pts[m.pts.length - 1]; if (!L || L.x !== s.x || L.y !== s.y) m.pts.push(s); if (m.pts.length > 10) m.pts.shift(); }
            const P = m.pts, n = P.length;
            for (let k = 1; k < n; k++) line(c, P[k - 1], P[k], C.black, 0.85 * (1 - u), 2 + Math.round(3 * k / n));
            for (let k = 1; k < n; k++) line(c, P[k - 1], P[k], '#ffffff', 1 - u, Math.max(1, Math.round(2 * k / n)));
            break;
          }
          case 'tail': {
            // a ball with current on it: its last positions joined by an ink bolt, re-cut as it flies
            const b = m.ball;
            if (!b || !(anime.balls || []).includes(b)) { m.life = 0; break; }
            if (!b.heldBy && u < 0.85) { const s = W2S(b.x, b.y, b.z || 0), L = m.pts[m.pts.length - 1]; if (!L || Math.abs(L.x - s.x) + Math.abs(L.y - s.y) > 2) m.pts.push(s); if (m.pts.length > 8) m.pts.shift(); }
            else if (m.pts.length) m.pts.shift();
            for (let k = 1; k < m.pts.length; k++) ink(c, jagPts(m.pts[k - 1], m.pts[k], 2, 2, m.seed + k * 11 + bucket * 37), m.col, (k / m.pts.length) * (1 - u * 0.5), 1);
            break;
          }
          case 'aim': { if (!m.to) break; const a = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 6), b = W2S(m.to.x, m.to.y, m.to.z || 10); line(c, a, b, m.col || C.papaya, 0.7 * (1 - u), 1, 3); reticle(c, b, 1.2 * PPF, m.col || C.papaya, 0.8 * (1 - u), t * 3); break; }
          case 'lock': { if (!m.victim) break; const v = m.victim, s = W2S(v.pos.x, v.pos.y, 3); reticle(c, s, (1.6 - 0.6 * u) * PPF, C.papaya, 0.9 * (1 - u), -t * 4); break; }
          case 'look': {
            // the no-look: a short papaya line out of the head the way he LOOKS (away), while the aim goes to the rim
            const hd = jt(m.who, 'head'); if (!hd) break;
            const f = rig(m.who).headAng ?? m.who.facing ?? 0, s = W2S(hd.x, hd.y, hd.z + 0.2), e2 = W2S(hd.x + Math.cos(f + 1.3) * 4, hd.y + Math.sin(f + 1.3) * 4, hd.z + 0.2);
            line(c, s, e2, C.black, 0.6 * (1 - u), 3); line(c, s, e2, C.papaya, 0.9 * (1 - u), 1);
            break;
          }
          default: break;
        }
      }
      // PapayaVision in his hands from the arc: the targeting line to the rim he does not look at
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p) || !p.ball || !(p.anime?.statuses || []).some((s) => s.id === NOLOOK)) continue;
        const h = layer.engine?.attackHoop?.(p), R = rimAt(h);
        if (!R) continue;
        const a = W2S(p.pos.x, p.pos.y, (p.z || 0) + 5.5), b = W2S(R.x, R.y, R.z ?? 10), k = 0.5 + 0.5 * Math.sin(t * 6);
        line(c, a, b, C.papaya, 0.25 + 0.2 * k, 1, 4);
        reticle(c, b, 0.9 * PPF, C.papayaPale, 0.5 + 0.3 * k, t * 2);
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'skarp air'); }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `skarp fx ${type}`); } });
  const offs = [
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('skarp.') && e.who?.isPlayer) sfx('skarp.fizzle', e.who, { v: 0.35 }); }),
  ];
  sync();
  return { recs, marks, off: () => { offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); marks.length = 0; } };
}
