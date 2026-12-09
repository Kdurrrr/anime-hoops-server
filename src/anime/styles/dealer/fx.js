// DEALER presentation (request 12 §20 "VFX"): elegant and deceptive, pink elastic energy and plain cards - never the
// emerald casino of Jackpot. The fx2 'dealer' aura (a thin magenta line, pale pink motes; awakened: a brighter pink
// outline), the WILDCARD Zone look, the 'dealer' cue handler (fx3 registry: a borrowed move keeps these effects), and
// the draw hooks: False Deal's thin pink forward false trail and the sharp magenta ribbon of the pull, one afterimage
// and a few card fragments; High Stakes' magenta spiral round the spin and a thin high arc to the rim; No-Look Deal's
// small hand flash and a narrow streak to the receiver; Deck Break's single card (a thin rectangle: pale centre,
// magenta edge, a short gold corner, a tapered trail) flying at its real target and breaking on contact; Blink Deal's
// narrow pink-purple smear and its catch flash; Final Cut's elastic is play.tether 'elastic' (fx/v4 draws it: slack,
// taut, retracting) - this file adds the stretch ripples, the snap and the pressure pulse; Card Flick's fan of cards
// to the holder; the Zone's card reveal (ACE / JOKER, the sim's draw), dark pink pressure under slowed opponents (Joker)
// and a gold-pink glint at his shooting hand (Ace). Pixel art only: no faces, figures, suits or logos. Presentation
// only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { pixelText } from '../../../render/pixelfont.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, ZONE } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const hash = (n) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return (x >>> 8) / 16777216; };

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('dealer.spark', 'spark', { colors: [C.white, C.pink, C.main], speed: [2, 6] });
  defineMat('dealer.dust', 'dust', { colors: ['#8a7a74', '#5c4e54'] });
  defineV('dealer.flash', { kind: 'flare', colors: [C.white, C.pink], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('dealer.ring', { kind: 'shock', colors: [C.pink, C.main], core: C.white, life: [0.2, 0.28], size: [0.6, 0.8], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('dealer.darkRing', { kind: 'fring', gaps: 10, colors: [C.purple, C.ink], core: C.main, life: [0.35, 0.45], size: [0.9, 1.1], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('dealer.mote', { kind: 'spark', colors: [C.pink, C.main, C.white], life: [0.25, 0.45], size: [0.012, 0.022], speed: [0.3, 0.8], up: [0.3, 1], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  // card fragments: thin pale slivers with a magenta edge
  defineV('dealer.chip', { kind: 'shard', colors: [C.white, C.pink, C.gold], edge: C.main, life: [0.2, 0.36], size: [0.03, 0.05], aspect: [0.2, 0.35], speed: [3, 7], up: [0.5, 2.5], spin: [6, 11], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('dealer.streak', { kind: 'streak', colors: [C.white, C.pink, C.purple], life: [0.08, 0.14], len: [0.6, 1.1], speed: [10, 16], dir: 'back', spread: 0.15, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the card flick on the real body: the throwing hand snaps out at chest height (visual only)
  definePose('dealer.flick', { in: 0.03, out: 0.15, dur: 0.3, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.06);
    P.twist = 0.25 * (1 - k) - 0.15 * k;
    H(P, h, 0.4 + 0.45 * k, h * 0.3, 0.4, 1, 1);
  } });
  // the High Stakes windup: the body turned, the ball carried high
  definePose('dealer.spin', { in: 0.05, out: 0.12, dur: 0.9, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.2);
    P.twist = Math.sin(t * 11) * 0.45 * k; P.crouch = 0.06 * k;
    H(P, h, 0.35, h * 0.2, 0.8 * k, 1, 1);
  } });
}

const IMPACTS = {
  flash: [{ v: 'dealer.flash', n: 1, z: 2 }, { v: 'dealer.chip', n: 3, z: 2 }],
  frag: [{ v: 'dealer.chip', n: 3, z: 1.5 }],
  stun: [{ v: 'dealer.flash', n: 1, z: CHEST }, { v: 'dealer.chip', n: 6, z: CHEST }, { v: 'dealer.ring', scale: 0.4 }],
  fall: [{ v: 'dealer.flash', n: 1, z: 1.6 }, { v: 'dealer.darkRing', scale: 0.6 }, { v: 'dealer.dust', n: 6 }, { shake: 0.4 }],
  steal: [{ v: 'dealer.flash', n: 1, z: 3 }, { v: 'dealer.ring', scale: 0.5 }, { v: 'dealer.chip', n: 4, z: 3 }],
  release: [{ v: 'dealer.flash', n: 1, z: 9 }, { v: 'dealer.mote', n: 6, z: 8 }],
  burst: [{ v: 'dealer.streak', n: 5, dir: 'with' }, { v: 'dealer.dust', n: 3 }],
  snap: [{ v: 'dealer.flash', n: 1, z: 6 }, { v: 'dealer.ring', scale: 0.9 }, { v: 'dealer.chip', n: 8, z: 6 }, { shake: 0.6 }],
  refused: [{ v: 'dealer.darkRing', scale: 0.35 }],
  awaken: [{ v: 'dealer.darkRing', scale: 1.3 }, { v: 'dealer.flash', n: 1, z: CHEST }, { v: 'dealer.chip', n: 8, z: 2 }, { shake: 0.6 }],
};
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'dealer.awake' : 'dealer.base', blend: 3, restrain: awake ? 1.15 : 1.6, style: ID, palette: C, awakened: awake,
    clocks: { fast: 5, med: 1.2, slow: 0.15, slowDepth: 0.12, expand: 0.04 },
    base: {
      outline: awake ? { cols: [C.pink, C.main, C.white], thick: [0.2, 0.45], pulse: 0.8, protrude: [1, 1.6], alpha: [0.45, 0.85], add: true }
        : { cols: [C.ink, C.purple, C.main], thick: [0.2, 0.4], pulse: 0.6, protrude: [1, 1.4], alpha: [0.3, 0.55], add: false },
      light: { col: C.main, r: [0.8, 1.1 * k], k: [0.04, 0.12] },
    },
    // (q14) aura families ORGANIC + ATMOSPHERIC: THE ELASTIC AND THE FALSE TELL. Thin pink elastic bands strung off his
    // arms - taut, slow to stretch, quick to snap back (tension high, extend slow, retract fast, pointed tips), never
    // a flame or a ring; and when he moves, a false copy of his own real body left a step behind (the deception), pale
    // pink. No motes, no tongues: the hands and the lie are the aura.
    family: [
      { type: 'organic', n: awake ? [2, 4] : [2, 3], roots: 'arms', len: [0.8, awake ? 1.4 : 1.1], thick: [2, 1], segs: 7, sway: 0.25, swayFreq: 0.7, cycle: 1.6, extend: 0.35, retract: 0.1, tension: 1.2, curl: 0.15, up: 0.2, tip: 'point', lag: 0.3, cols: [C.white, C.pink, C.main], front: 0.5 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: C.main, r: [0.7, 1.1], k: [0.03, awake ? 0.1 : 0.06] }, ghost: { col: awake ? C.pink : C.purple, every: awake ? 0.14 : 0.24, life: 0.3, alpha: awake ? 0.45 : 0.3, minSpeed: awake ? 6 : 9 }, front: 0.3 },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.9, dribble: 0.6, ability: 0.85, awakened: 0.35 },
    comps: [],
    trail: { style: 'ribbon', joint: 'hands', cols: awake ? [C.white, C.pink, C.main] : [C.pink, C.main, C.purple], core: C.white, edge: C.purple, width: 0.05, life: 0.16, minSpeed: 8, maxSpeed: 18, k: [0.12, 0.6] },
    react: { footPlant: [] },
    impacts: IMPACTS,
  };
}
function zoneProfile() {
  return {
    id: 'dealer.zone', blend: 4, restrain: 1.4, zone: true, clocks: { fast: 5, med: 1, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'dealer.mote', rate: [0.8, 2.5], at: 'ring', r: 1, z: [0.3, 2.5], clock: 'fast' },
      { type: 'ring', period: 2, n: 1, r0: 0.6, r1: [1.0, 1.25], w: 0.025, col: C.main, alpha: [0.2, 0.4] },
    ],
    impacts: { on: [{ v: 'dealer.darkRing', scale: 1 }, { v: 'dealer.mote', n: 8, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT, { impactFrames: false }); } catch (e) { layer.report?.(e, 'dealer ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, nm, at, who) => { const acts = IMPACTS[nm]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || [C.white, C.main], rim: C.ink }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : p && typeof p.x === 'number' ? { x: p.x, y: p.y } : null);
  const ghost = (p, o = {}) => { try { fx.afterimage?.(p, o.col || C.main, { life: o.life ?? 0.3, alpha: o.alpha ?? 0.35 }); } catch { /* (no snapshot) */ } };

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 80) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);
  let reveal = null;                    // the Zone's card on screen: { who, card, t0 }

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'dealer', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('dealer.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    const t = now();
    for (const m of marks) {
      // trails follow the real body while their move runs
      if ((m.kind === 'pullTrail' || m.kind === 'smear') && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 0.2) m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, t }); if (m.pts.length > 60) m.pts.shift(); }
    }
    if (reveal && t - reveal.t0 > ZONE.reveal + 1.2) reveal = null;
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'dealer fx sync'); } });

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'dealer')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage, q = e.victim;
    switch (e.type) {
      case 'dealer:false':
        if (s === 'threat') { name(p, 'FALSE DEAL'); mark({ kind: 'falseTrail', from: at0(p), dir: e.dir, dur: 0.45 }); sfx('dealer.step', p, { v: 0.6 }); }
        else if (s === 'pull') { mark({ kind: 'pullTrail', who: p, pts: [], dur: 0.8 }); ghost(p, { col: C.main, life: 0.35, alpha: 0.4 }); play(cx, 'frag', pt(p), p); sfx('dealer.step', p, { v: 0.9 }); }
        else if (s === 'end') { const m = find((x) => x.kind === 'pullTrail' && x.who === p && !x.done); if (m) { m.done = now(); m.t0 = now(); m.dur = 0.4; } }
        break;
      case 'dealer:high':
        if (s === 'spin') { name(p, 'HIGH STAKES'); pose(p, 'dealer.spin', (e.dur || 0.55) + 0.3, {}); mark({ kind: 'spiral', who: p, dur: (e.dur || 0.55) + 0.35 }); sfx('dealer.spin', p, { v: 0.8 }); }
        else if (s === 'release') { play(cx, 'release', pt(p), p); if (e.from && e.rim) mark({ kind: 'arc', from: e.from, to: e.rim, dur: (e.flight || 1.2) + 0.2, peak: 9 }); sfx('dealer.release', p, { v: 0.9 }); }
        else if (s === 'miss') sfx('dealer.fizzle', p, { v: 0.4 });
        break;
      case 'dealer:nolook':
        if (s === 'pass') { name(p, 'NO-LOOK DEAL'); play(cx, 'flash', pt(p, 1), p); if (e.mate) mark({ kind: 'nolook', from: at0(p), who: e.mate, dur: 0.4 }); sfx('dealer.pass', p, { v: 0.8 }); }
        else sfx('dealer.fizzle', p, { v: 0.4 });
        break;
      case 'dealer:deck':
        if (s === 'fwd') { name(p, 'DECK BREAK'); sfx('dealer.step', p, { v: 0.5 }); }
        else if (s === 'back' || s === 're' || s === 'side') { ghost(p, { col: C.purple, life: 0.25, alpha: 0.3 }); if (s === 're') play(cx, 'burst', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('dealer.step', p, { v: 0.6 }); }
        else if (s === 'card') { pose(p, 'dealer.flick', 0.3, {}); if (q) mark({ kind: 'card', from: { ...at0(p), z: CHEST }, who: q, dur: Math.max(0.06, e.flight || 0.2), seed: Math.round(e.at.x * 13) }); sfx('dealer.flick', p, { v: 0.9 }); }
        else if (s === 'hit') { drop((m) => m.kind === 'card' && m.who === q); if (q) { play(cx, 'stun', pt(q), q); mark({ kind: 'stunMark', who: q, dur: 1.6 }); sfx('dealer.cardhit', q, { v: 0.9 }); sfx('dealer.stun', q, { v: 0.6 }); } }
        else if (s === 'refused' || s === 'miss') { drop((m) => m.kind === 'card' && m.who === q); if (q) play(cx, 'refused', pt(q), q); sfx('dealer.fizzle', p, { v: 0.4 }); }
        break;
      case 'dealer:blink':
        if (s === 'windup') { name(p, 'BLINK DEAL'); }
        else if (s === 'dash') { mark({ kind: 'smear', who: p, pts: [], dur: 0.6 }); sfx('dealer.blink', p, { v: 0.8 }); }
        else if (s === 'steal' || s === 'snatch') { play(cx, 'steal', pt(p), p); mark({ kind: 'catchFlash', who: p, dur: 0.3 }); sfx('dealer.steal', p, { v: 1 }); }
        else if (s === 'ankle' || s === 'refused' || s === 'deflect' || s === 'miss') { if (q) play(cx, 'refused', pt(q), q); sfx('dealer.fizzle', p, { v: 0.4 }); }
        { const m = (s !== 'windup' && s !== 'dash') ? find((x) => x.kind === 'smear' && x.who === p && !x.done) : null; if (m) { m.done = now(); m.t0 = now(); m.dur = 0.35; } }
        break;
      case 'dealer:cut':
        if (s === 'set') { name(p, 'FINAL CUT', [C.white, C.main]); mark({ kind: 'ribbons', who: p, dur: 0.7 }); sfx('dealer.stretch', p, { v: 0.6 }); }
        else if (s === 'release') { play(cx, 'release', pt(p), p); sfx('dealer.release', p, { v: 1 }); }
        else if (s === 'blocked') { mark({ kind: 'tension', who: p, at: e.ball || null, dur: 0.45 }); sfx('dealer.stretch', p, { v: 1 }); }
        else if (s === 'pull') { if (e.ball) { play(cx, 'snap', { x: e.ball.x, y: e.ball.y, z: e.ball.z || 4 }, p); mark({ kind: 'pulse', at: e.ball, dur: 0.4 }); } pose(p, 'dealer.flick', 0.35, {}); sfx('dealer.snap', p, { v: 1 }); }
        else if (s === 'snap' || s === 'miss') sfx('dealer.fizzle', p, { v: 0.5 });
        break;
      case 'dealer:flick':
        if (s === 'prep') { name(p, 'CARD FLICK', [C.white, C.main]); mark({ kind: 'fan', who: p, dur: 0.45 }); sfx('dealer.shuffle', p, { v: 0.8 }); }
        else if (s === 'cards') { pose(p, 'dealer.flick', 0.3, {}); if (q) for (let i = 0; i < 3; i++) mark({ kind: 'card', from: { ...at0(p), z: CHEST + (i - 1) * 0.5 }, who: q, dur: Math.max(0.06, (e.flight || 0.3) + i * 0.04), seed: i * 31 + 7, bend: (i - 1) * 2.5 }); sfx('dealer.flick', p, { v: 1 }); }
        else if (s === 'hit') { drop((m) => m.kind === 'card' && m.who === q); if (q) { play(cx, 'stun', pt(q), q); play(cx, 'fall', pt(q), q); sfx('dealer.cardhit', q, { v: 1 }); sfx('dealer.fall', q, { v: 0.8 }); } if (e.took) { play(cx, 'steal', pt(p), p); mark({ kind: 'catchFlash', who: p, dur: 0.35 }); sfx('dealer.steal', p, { v: 0.9 }); } }
        else if (s === 'refused' || s === 'miss') { drop((m) => m.kind === 'card' && m.who === q); sfx('dealer.fizzle', p, { v: 0.4 }); }
        break;
      case 'dealer:zone':
        if (s === 'draw') {
          if (!isMine(p)) zw.aura(p);
          reveal = { who: p, card: e.card, t0: now() };
          name(p, e.card === 'ace' ? 'WILDCARD: ACE' : 'WILDCARD: JOKER', [C.white, e.card === 'ace' ? C.gold : C.main]);
          sfx('dealer.reveal', p, { v: 0.8 }); sfx(e.card === 'ace' ? 'dealer.ace' : 'dealer.joker', p, { v: 0.8 });
          drop((m) => m.kind === 'wild' && m.who === p);
          mark({ kind: 'wild', who: p, card: e.card, dur: (e.dur || 20) + 0.1 });
        } else if (s === 'off') drop((m) => m.kind === 'wild' && m.who === p);
        break;
      case 'dealer:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('dealer.')) sfx('dealer.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('dealer:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 0.55, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      if (dash && (i % dash) >= dash / 2) continue;
      const a = from + ((to - from) * i) / n;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1);
    }
  };
  const line = (ctx, a, b, col, w = 1, dash = 0) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) { if (dash && (i % dash) >= dash / 2) continue; ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w); }
  };
  // a card in screen space: a thin rectangle turned by a (its width shrinks with the turn: a spinning card), a magenta
  // edge, a pale centre, a short gold corner
  const cardPx = (ctx, x, y, a, spin) => {
    const w = Math.max(1, Math.round(Math.abs(Math.cos(spin)) * 4)), h = 6, ca = Math.cos(a), sa = Math.sin(a);
    for (let j = -h / 2; j < h / 2; j++) for (let i = -w / 2; i < w / 2; i++) {
      const X = x + i * ca - j * sa, Y = y + i * sa + j * ca, edge = i < -w / 2 + 1 || i >= w / 2 - 1 || j === -h / 2 || j === h / 2 - 1;
      px(ctx, X, Y, edge ? C.main : C.white);
    }
    px(ctx, x + (w / 2 - 1) * ca - (-h / 2) * sa, y + (w / 2 - 1) * sa + (-h / 2) * ca, C.gold);
  };
  const font = new Map();
  const label = (ctx, s, x, y, pal) => { const key = s + pal.join(); let c = font.get(key); if (!c) { c = pixelText(s, pal); font.set(key, c); if (font.size > 60) font.delete(font.keys().next().value); } ctx.drawImage(c, Math.round(x), Math.round(y)); return c.width; };

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'falseTrail' && m.from && m.dir) {
          // the false threat: a thin pink line forward that is gone almost at once
          const A = W2S(m.from.x, m.from.y, 0.4), B = W2S(m.from.x + m.dir.x * 3.2 * smooth(age / 0.12), m.from.y + m.dir.y * 3.2 * smooth(age / 0.12), 0.4);
          ctx.globalAlpha = 0.7 * (1 - u); line(ctx, A, B, C.pink, 1, 4); ctx.globalAlpha = 1;
        } else if ((m.kind === 'pullTrail' || m.kind === 'smear') && m.pts.length > 1) {
          // the pull: a sharp magenta ribbon; the blink: a narrow pink-purple smear
          const smear = m.kind === 'smear';
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? fade : 1) * clamp(1 - (t - b.t) / 0.45, 0, 1);
            if (k < 0.03) continue;
            const A = W2S(a.x, a.y, smear ? 1.2 : 0.3), B = W2S(b.x, b.y, smear ? 1.2 : 0.3);
            ctx.globalAlpha = 0.5 * k; line(ctx, A, B, smear ? C.purple : C.ink, 3);
            ctx.globalAlpha = 0.9 * k; line(ctx, A, B, smear ? C.pink : C.main, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'spiral' && m.who?.pos) {
          // High Stakes' spin: a thin magenta spiral turning round his feet, tightening
          const c = W2S(m.who.pos.x, m.who.pos.y), k = smooth(age / 0.2) * fade, rot = age * 9;
          ctx.globalAlpha = 0.85 * k;
          for (let i = 0; i < 40; i++) { const s = i / 40, a = rot + s * TAU * 1.5, r = (2.6 - 1.4 * s) * PPF * (1 - 0.3 * u); px(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.55, i % 4 ? C.main : C.pink); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'wild' && m.who?.pos && m.card === 'joker') {
          // Joker: dark pink pressure under every opponent of his (the sim slows them; this only shows it)
          const k = 0.35 * smooth(age / 0.4) * fade;
          for (const q of anime.world.athletes) {
            if (q === m.who || !q.pos || layer.engine?.sameTeam?.(q, m.who) || !seen(q)) continue;
            const c = W2S(q.pos.x, q.pos.y);
            ctx.globalAlpha = k; ellipse(ctx, c.x, c.y, 1.4 * PPF, C.purple, { n: 36 }); ellipse(ctx, c.x, c.y, 1.1 * PPF, C.main, { n: 30, dash: 4 });
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'fan' && m.who?.pos) {
          // Card Flick's preparation: three cards fanned at his hand
          const c = W2S(m.who.pos.x, m.who.pos.y, CHEST + 0.8), k = smooth(age / 0.12) * fade;
          ctx.globalAlpha = k; for (let i = 0; i < 3; i++) cardPx(ctx, c.x + 4 + i * 2, c.y - 2 + i, -0.5 + i * 0.4, 0); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'dealer ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'card' && m.from && m.who?.pos) {
          // a card in flight to its real target (it homes: the sim's hit lands when it arrives), a tapered trail
          if (!seen(m.who) && !seen(m.from)) continue;
          const to = { x: m.who.pos.x, y: m.who.pos.y, z: (m.who.z || 0) + CHEST }, k = smooth(u), side = { x: -(to.y - m.from.y), y: to.x - m.from.x }, sl = Math.hypot(side.x, side.y) || 1;
          const posAt = (s) => { const b = (m.bend || 0) * Math.sin(Math.PI * s); return W2S(m.from.x + (to.x - m.from.x) * s + (side.x / sl) * b, m.from.y + (to.y - m.from.y) * s + (side.y / sl) * b, m.from.z + (to.z - m.from.z) * s); };
          const P0 = posAt(k), a = Math.atan2(to.y - m.from.y, to.x - m.from.x);
          for (let i = 1; i <= 5; i++) { const s = Math.max(0, k - i * 0.04), Q = posAt(s); ctx.globalAlpha = 0.6 * (1 - i / 6); px(ctx, Q.x, Q.y, i < 3 ? C.pink : C.main); }
          ctx.globalAlpha = 1; cardPx(ctx, P0.x, P0.y, a, age * 18 + (m.seed || 0));
        } else if (m.kind === 'arc' && m.from && m.to) {
          // High Stakes: a thin high arc to the rim, drawn as the ball flies, then fading
          const N = 30, k = smooth(age / Math.max(0.2, m.dur - 0.2));
          ctx.globalAlpha = 0.75 * fade;
          for (let i = 0; i < N * k; i++) {
            const s = i / N, x = m.from.x + (m.to.x - m.from.x) * s, y = m.from.y + (m.to.y - m.from.y) * s, z = m.from.z + (m.to.z - m.from.z) * s + m.peak * Math.sin(Math.PI * s), c = W2S(x, y, z);
            px(ctx, c.x, c.y, i % 3 ? C.pink : C.white);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'nolook' && m.from && m.who?.pos) {
          // the no-look pass: a narrow streak to the receiver and a compact receiving burst
          const A = W2S(m.from.x, m.from.y, 3), B = W2S(m.who.pos.x, m.who.pos.y, 3), k = smooth(age / 0.12);
          ctx.globalAlpha = 0.8 * fade; line(ctx, A, { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k }, C.pink, 1, 3);
          if (k >= 1 && age < 0.3) { ellipse(ctx, B.x, B.y, 3 + age * 20, C.white, { n: 16, squash: 1 }); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'stunMark' && m.who?.pos) {
          // a compact stun: two small card slivers circling over his head
          if (!seen(m.who)) continue;
          ctx.globalAlpha = smooth(age / 0.15) * fade;
          for (let i = 0; i < 2; i++) { const a = age * 6 + i * Math.PI, c = W2S(m.who.pos.x + Math.cos(a) * 0.9, m.who.pos.y + Math.sin(a) * 0.5, (m.who.z || 0) + 6.4); px(ctx, c.x, c.y, C.white, 1, 2); px(ctx, c.x + 1, c.y, C.main, 1, 2); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'catchFlash' && m.who?.pos) {
          const c = W2S(m.who.pos.x, m.who.pos.y, 3.2);
          ctx.globalAlpha = 1 - u; ellipse(ctx, c.x, c.y, 2 + u * 7, C.white, { n: 20, squash: 1 }); ellipse(ctx, c.x, c.y, 1 + u * 5, C.pink, { n: 16, squash: 1, dash: 4 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'ribbons' && m.who?.pos) {
          // Final Cut's set: thin elastic ribbons wound round his shooting hand
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 4), k = smooth(age / 0.2) * fade;
          ctx.globalAlpha = 0.85 * k;
          for (let i = 0; i < 24; i++) { const a = age * 10 + i * 0.5, r = 3 + Math.sin(i * 0.7 + age * 6) * 1.5; px(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.6, i % 3 ? C.main : C.pink); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'tension' && m.at && m.who?.pos) {
          // the elastic at full tension: a thin white inner line and short ripples along it
          const A = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 4.5), B = W2S(m.at.x, m.at.y, m.at.z || 6);
          ctx.globalAlpha = 0.9 * fade; line(ctx, A, B, C.white, 1);
          for (let i = 1; i < 6; i++) { const s = i / 6, X = A.x + (B.x - A.x) * s, Y = A.y + (B.y - A.y) * s, o = Math.sin(age * 40 + i * 2) * 2; px(ctx, X - o, Y + o, C.pink, 2, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'pulse' && m.at) {
          // the snap: a pink pressure pulse where the ball was pulled
          const c = W2S(m.at.x, m.at.y, m.at.z || 4);
          ctx.globalAlpha = 1 - u; ellipse(ctx, c.x, c.y, 3 + u * 14, C.main, { n: 36, squash: 1 }); ellipse(ctx, c.x, c.y, 2 + u * 10, C.white, { n: 28, squash: 1, dash: 6 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'wild' && m.card === 'ace' && m.who?.pos) {
          // Ace: a gold-pink glint at his shooting hand (and the ball when he holds it)
          if (!seen(m.who)) continue;
          const c = W2S(m.who.pos.x + 0.5, m.who.pos.y, (m.who.z || 0) + 3.4), k = 0.5 + 0.5 * Math.sin(age * 5);
          ctx.globalAlpha = (0.5 + 0.4 * k) * smooth(age / 0.4) * fade;
          px(ctx, c.x, c.y - 2, C.gold); px(ctx, c.x - 1, c.y, C.pink); px(ctx, c.x + 2, c.y + 1, C.gold); if (k > 0.8) px(ctx, c.x, c.y, C.white);
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'dealer air'); }
  });

  // ------------------------------------------------------------ screen: the Zone's card reveal (the sim's own draw)
  anime.hooks.draw.screen?.push?.((ctx, W) => {
    try {
      if (!reveal || !seen(reveal.who)) return;
      const t = now() - reveal.t0, k = smooth(t / 0.15) * (1 - smooth((t - ZONE.reveal - 0.9) / 0.3));
      if (k <= 0.01) return;
      // the card turns over (its width closes and opens), then shows its face: a plain card with the word
      const flip = clamp(t / ZONE.reveal, 0, 1), wk = Math.abs(Math.cos(flip * Math.PI)), cw = 30, ch = 40, w = Math.max(2, Math.round(cw * wk));
      const x0 = Math.round(W / 2 - w / 2), y0 = 24, face = flip >= 0.5, ace = reveal.card === 'ace';
      ctx.save(); ctx.globalAlpha = k;
      px(ctx, x0, y0, face ? C.white : C.purple, w, ch);
      px(ctx, x0, y0, ace ? C.gold : C.main, w, 1); px(ctx, x0, y0 + ch - 1, ace ? C.gold : C.main, w, 1); px(ctx, x0, y0, ace ? C.gold : C.main, 1, ch); px(ctx, x0 + w - 1, y0, ace ? C.gold : C.main, 1, ch);
      if (!face) for (let j = 4; j < ch - 4; j += 4) px(ctx, x0 + 2, y0 + j, C.main, Math.max(1, w - 4), 1);
      else if (wk > 0.6) {
        const s = ace ? 'ACE' : 'JOKER', tw = label(ctx, s, -1000, -1000, [C.ink, C.pink]);
        label(ctx, s, W / 2 - tw / 2, y0 + ch / 2 - 3, ace ? [C.gold, C.ink] : [C.main, C.ink]);
        px(ctx, x0 + 3, y0 + 3, ace ? C.gold : C.main, 3, 1); px(ctx, x0 + w - 6, y0 + ch - 4, ace ? C.gold : C.main, 3, 1);
      }
      ctx.restore();
    } catch (e) { layer.report?.(e, 'dealer screen'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; reveal = null; },
  };
}
