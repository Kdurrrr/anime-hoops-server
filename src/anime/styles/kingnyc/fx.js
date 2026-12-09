// KING OF NYC presentation (request 13 s.12 "Visual identity"; docs/anime/kingnyc.md): bright orange, royal blue, white,
// dark navy, small gold accents. Energetic city basketball: fast alternating orange / blue ribbons on the crossovers,
// white-hot contacts at the hand, sharp floor flashes on every plant, thin architectural light lines - never big
// explosions. Every move is drawn from the 'kingnyc:*' events (exact sim positions) through the cue registry; the Clash
// key prompt is the shared challenge prompt (fx/v4) plus a small directional arrow of our own; the Liberty Crown is a
// pixel prop on the real player's head (v4.registerProp). Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, CROWN } from './config.js';
import { defineV } from '../../fx/prims.js';
import { textSprite } from '../../fx/type.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './ult.js';

const HAND = 1.9, HEAD = 3.4, CHEST = 2.6;
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('kingnyc.mote', { kind: 'spark', colors: ['#ffffff', C.hot, C.orange, C.sky], core: '#ffffff', life: [0.22, 0.4], size: [0.02, 0.035], speed: [0.2, 0.5], up: [1, 2.2], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('kingnyc.spark', { kind: 'spark', colors: ['#ffffff', C.hot, C.orange, C.sky], life: [0.16, 0.32], size: [0.02, 0.04], speed: [2, 5], up: [1, 3.5], gravity: 12, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('kingnyc.frag', { kind: 'poly', sides: 4, colors: [C.hot, C.orange, C.blue, C.sky], life: [0.22, 0.4], size: [0.05, 0.1], speed: [3, 7], up: [1, 4], gravity: 16, spin: [6, 12], w: 0.015, alpha: 'fadeOut', layer: 'air' });
  defineV('kingnyc.contact', { kind: 'flare', colors: ['#ffffff', C.hot], core: '#ffffff', life: [0.07, 0.11], size: [0.22, 0.32], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('kingnyc.flash', { kind: 'flare', colors: ['#ffffff', C.hot, C.orange], core: '#ffffff', life: [0.08, 0.12], size: [0.32, 0.45], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('kingnyc.floor', { kind: 'shock', colors: ['#ffffff', C.hot, C.orange], core: '#ffffff', life: [0.14, 0.2], size: [0.45, 0.6], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kingnyc.floorB', { kind: 'shock', colors: ['#ffffff', C.sky, C.blue], core: '#ffffff', life: [0.14, 0.2], size: [0.45, 0.6], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kingnyc.pulse', { kind: 'fring', gaps: 8, colors: ['#ffffff', C.hot, C.orange, C.blue], core: '#ffffff', life: [0.3, 0.38], size: [1.2, 1.5], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kingnyc.wave', { kind: 'shock', colors: ['#ffffff', C.hot, C.orange, C.navy], core: '#ffffff', life: [0.35, 0.45], size: [2.2, 2.8], sizeCurve: 'easeOutCubic', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kingnyc.streak', { kind: 'streak', colors: ['#ffffff', C.hot, C.orange], life: [0.1, 0.18], len: [0.7, 1.2], speed: [9, 15], dir: 'with', spread: 0.15, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('kingnyc.streakB', { kind: 'streak', colors: ['#ffffff', C.sky, C.blue], life: [0.1, 0.18], len: [0.6, 1.0], speed: [8, 13], dir: 'with', spread: 0.2, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air' });
  defineV('kingnyc.skid', { kind: 'streak', colors: [C.orange, C.blue, C.navy], life: [0.16, 0.28], len: [0.3, 0.6], speed: [3, 6], dir: 'with', spread: 0.35, up: [0, 0.2], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kingnyc.rise', { kind: 'streak', colors: ['#ffffff', C.hot, C.orange], life: [0.12, 0.22], len: [0.4, 0.8], speed: [3, 6], up: [7, 11], dir: 'radial', alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('kingnyc.stun', { kind: 'fring', gaps: 4, colors: ['#ffffff', C.orange, C.blue], core: '#ffffff', life: [0.36, 0.46], size: [0.4, 0.5], w: 0.02, spin: [2, 3], alpha: 'fadeOut', layer: 'air' });
  defineV('kingnyc.dust', { kind: 'smoke', colors: ['#9a8f80', '#4b4440'], life: [0.3, 0.55], size: [0.2, 0.42], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.7], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kingnyc.glint', { kind: 'spark', colors: ['#ffffff', C.gold], core: '#ffffff', life: [0.18, 0.3], size: [0.025, 0.04], speed: [0.2, 0.6], up: [0.4, 1.2], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('kingnyc.ghost', { kind: 'afterimage', colors: [C.blue], life: [0.2, 0.3], alphaMax: 0.5 });
}

// the Liberty Crown: a pixel band with seven rays (an object: the statue's crown, not a face) - teal-blue rays with a
// white tip, a gold band, a navy edge under it; in the last five seconds it pulses
function drawCrown(c, x, y, prop, o) {
  const k = Math.max(1, Math.round((o?.PPF || 6) * (prop.w || 1.2) / 7)), col = prop.col || C.sky, col2 = prop.col2 || C.gold;
  const left = (o?.p?.anime?.statuses || []).find((s) => s.id === 'kingnyc.crown')?.left ?? 99;
  const pulse = left <= CROWN.warn ? 0.55 + 0.45 * Math.abs(Math.sin((o?.t || 0) * 10)) : 1;
  const rays = [[-3, 2], [-2, 3], [-1, 3], [0, 4], [1, 3], [2, 3], [3, 2]];
  c.fillStyle = C.navy;
  c.fillRect(Math.round(x - 4 * k) - 1, Math.round(y - k) - 1, 8 * k + 2, k + 2);
  for (const [dx, h] of rays) c.fillRect(Math.round(x + dx * k) - 1, Math.round(y - (h + 1) * k) - 1, k + 2, h * k + 2);
  c.globalAlpha = pulse;
  c.fillStyle = col;
  for (const [dx, h] of rays) c.fillRect(Math.round(x + dx * k), Math.round(y - (h + 1) * k), k, h * k);
  c.fillStyle = '#ffffff';
  for (const [dx, h] of rays) c.fillRect(Math.round(x + dx * k), Math.round(y - (h + 1) * k), k, k);
  c.globalAlpha = 1;
  c.fillStyle = col2;
  c.fillRect(Math.round(x - 4 * k), Math.round(y - k), 8 * k, k);
}

// the aura on every KING OF NYC wearer. (q14 aura, fx.md s.18) ELECTRIC on the GROUND, the THIRD RAIL: short orange
// and blue arcs crawling along the concrete round his feet (the subway under the city), and low grit kicked off the
// floor when he moves (atmospheric mist, concrete grey, close to the ground). Quiet standing, live on the dribble and
// the sprint; the shared lick tongue, the pressure disc and the ring are gone. The orange / blue foot blade stays.
function auraProfile(awake) {
  const P = {
    id: awake ? 'kingnyc.awake' : 'kingnyc', blend: 3, restrain: 1.6, style: 'kingnyc', palette: C, awakened: awake,
    clocks: { fast: 8, med: 1.4, slow: 0.12, slowDepth: 0.14, expand: 0.05 },
    base: {
      outline: { cols: [C.navy, C.orange], thick: [0.2, awake ? 0.5 : 0.35], pulse: 0.8, protrude: [1, awake ? 2 : 1], alpha: [0.35, awake ? 0.8 : 0.55], add: true },
      tongues: [],
      light: { col: C.orange, r: [0.6, awake ? 1.2 : 0.9], k: [0.04, awake ? 0.16 : 0.1] },
    },
    family: [
      { type: 'electric', n: [0, awake ? 3 : 2], regen: [0.04, 0.09], segs: 6, jag: 0.38, branches: [0, awake ? 1 : 0], branchLen: 0.3, r: 0.75, anchors: 'ground', reach: [0.45, awake ? 1.05 : 0.8], duty: [0.15, awake ? 0.6 : 0.4], crawl: 9, w: 1, pressure: 0.2, bend: 0.7, cols: ['#ffffff', C.orange, C.blue], front: 0.5 },
      { type: 'atmospheric', mist: { n: [0, awake ? 4 : 3], r: [0.35, 0.6], spread: 0.9, col: '#6f6a61', density: [0.08, 0.24], drift: 1.6, life: [0.35, 0.6], h: 0.03 }, light: { col: C.orange, r: 0.9, k: [0.02, awake ? 0.1 : 0.06] }, front: 0.4 },
    ],
    states: { idle: 0.22, walk: 0.38, sprint: 0.9, dribble: 0.8, ability: 0.55, awakened: 0.2 },
    bendGain: 1.25,                              // street-quick: it whips with every cut
    comps: [
      { type: 'emit', def: 'kingnyc.mote', rate: [0.5, awake ? 4 : 2.5], at: 'body', clock: 'med' },
    ],
    trail: { style: 'blade', joint: 'feet', cols: ['#ffffff', C.hot, C.orange, C.blue], core: '#ffffff', width: 0.16, life: 0.24, minSpeed: 6, maxSpeed: 15, k: [0.3, 1] },
    motion: {
      tear: { thr: 2.6, minSpeed: 8, every: 0.18, acts: [{ v: 'kingnyc.ghost', n: 1 }, { v: 'kingnyc.skid', n: 2 }] },
    },
    react: {
      takeoff: [{ v: 'kingnyc.floor', scale: 0.8 }, { v: 'kingnyc.dust', n: 2 }],
      land: [{ v: 'kingnyc.floor', scale: 0.9 }, { v: 'kingnyc.dust', n: 3 }],
    },
    impacts: {},
  };
  return P;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  let offProp = null;
  try { offProp = fx.v4?.registerProp?.('kingnyc.crown', drawCrown) || null; } catch { /* (no v4) */ }
  // (q14) his live ultimate overlay (ult.js): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'kingnyc ult'); }
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v.y ?? v.vy ?? 0, v.x ?? v.vx ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };

  // ------------------------------------------------------------ the aura on every KING OF NYC wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'kingnyc.liberty';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('kingnyc.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'kingnyc fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every: 0.05, life: 0.26, alpha: 0.45, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // a narrow orange thread behind the released ball (the REAL ball), stopped on the next catch
  const SHOT_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.hot, C.orange], core: '#ffffff', width: 0.05, life: 0.18, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const FLOAT_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.gold, C.orange], core: '#ffffff', width: 0.07, life: 0.3, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const ballTrail = (spec, ms) => { const ball = anime.world?.balls?.find?.((b) => !b.heldBy) || null; if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, spec); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  // the Clash: the key and its arrow, drawn over the player until the challenge ends
  const clash = new Map();      // p -> { key, t0, beat, out, tOut }

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'kingnyc:redline':
        if (S === 'cross') {
          // the white-hot contact at the ball hand, an orange (first) or blue (second) ribbon the way the ball crosses
          const dir = ang(e.dir || { x: 1, y: 0 }) + (e.side > 0 ? 0 : Math.PI);
          cx.play([{ v: 'kingnyc.contact', n: 1, z: HAND - 0.9 }, { v: e.n === 1 ? 'kingnyc.streak' : 'kingnyc.streakB', n: 3, z: HAND - 0.9 }], { ...A, dir });
          cx.play([{ v: e.n === 1 ? 'kingnyc.floor' : 'kingnyc.floorB', scale: 0.6 }], A);
          if (e.n === 1) ghostOn(p, C.blue, 0.9);
          sfx('kingnyc.cross', p, { v: 0.7 });
        } else if (S === 'plant') {
          cx.play([{ v: 'kingnyc.floor' }, { v: 'kingnyc.frag', n: 4, z: 0.3 }], A);
          for (const q of e.victims || []) cx.play([{ v: 'kingnyc.stun', n: 1, z: HEAD + 0.4 }, { v: 'kingnyc.contact', n: 1, z: CHEST }], pt(q.pos), q);
          sfx('kingnyc.squeak', p, { v: 0.7 }); if ((e.victims || []).length) sfx('kingnyc.stun', p, { v: 0.6 });
        } else if (S === 'dash') { v3.speedLines(pt(p.pos, 1.2), { dir: ang(e.dir), n: 6, col: C.orange, core: '#ffffff' }); cx.play([{ v: 'kingnyc.skid', n: 4 }], { ...A, dir: ang(e.dir) + Math.PI }); sfx('kingnyc.dash', p, { v: 0.7 }); }
        else if (S === 'release') { ghostOff(p); ballTrail(SHOT_TRAIL, 1200); sfx('kingnyc.release', p, { v: 0.6 }); }
        else if (S === 'score') { cx.play([{ v: 'kingnyc.pulse' }], A); sfx('kingnyc.score', p, { v: 0.5 }); }
        break;
      case 'kingnyc:counterStep':
        if (S === 'turn') { cx.play([{ v: 'kingnyc.floor', scale: 0.7 }], A); sfx('kingnyc.squeak', p, { v: 0.8 }); ghostOn(p, C.orange, 0.7); }
        else if (S === 'wrap') {
          // a curved orange-blue ribbon around the defender: sparks set along the arc he takes
          const c0 = e.around, s = e.side || 1;
          if (c0) for (let i = 0; i < 7; i++) {
            const a0 = Math.atan2(A.y - c0.y, A.x - c0.x), a = a0 + s * (i / 6) * Math.PI * 0.9;
            cx.play([{ v: i % 2 ? 'kingnyc.streakB' : 'kingnyc.streak', n: 1, z: 1 }], { x: c0.x + Math.cos(a) * 2.6, y: c0.y + Math.sin(a) * 2.6, z: 0, dir: a + s * Math.PI / 2 });
          }
          sfx('kingnyc.dash', p, { v: 0.6 });
        } else if (S === 'out') {
          if (e.stunned) cx.play([{ v: 'kingnyc.contact', n: 1, z: CHEST }, { v: 'kingnyc.stun', n: 1, z: HEAD + 0.4 }], pt(e.victimAt), e.victim);
          v3.speedLines(pt(p.pos, 1.2), { dir: ang(e.dir), n: 7, col: '#ffffff', core: C.orange });
          cx.play([{ v: 'kingnyc.glint', n: 4, z: 1 }], A);
          sfx('kingnyc.stun', p, { v: 0.5 });
          setTimeout(() => ghostOff(p), 300);
        }
        break;
      case 'kingnyc:clash':
        if (S === 'dash') {
          clash.set(p, { key: e.key, t0: performance.now() / 1000, beat: e.beat, out: null, tOut: 0 });
          v3.speedLines(pt(p.pos, 1.2), { dir: e.victimAt ? Math.atan2(e.victimAt.y - p.pos.y, e.victimAt.x - p.pos.x) : 0, n: 6, col: C.orange, core: C.sky });
          ghostOn(p, C.orange, 0.9);
          sfx('kingnyc.clash', p, { v: 0.6 });
        } else if (S === 'qte') {
          const r = clash.get(p); if (r) { r.out = e.outcome; r.tOut = performance.now() / 1000; }
          cx.play(e.outcome === 'success' ? [{ v: 'kingnyc.pulse', scale: 0.5 }, { v: 'kingnyc.spark', n: 6, z: CHEST }] : [{ v: 'kingnyc.frag', n: 5, z: CHEST }], A);
          sfx(e.outcome === 'success' ? 'kingnyc.hit' : 'kingnyc.miss', p, { v: 0.7 });
        } else if (S === 'steal') {
          ghostOff(p);
          cx.play([{ v: 'kingnyc.flash', n: 1, z: CHEST }, { v: 'kingnyc.spark', n: 8, z: CHEST }], A);
          v3.speedLines(pt(p.pos, 1.2), { dir: ang(e.dir), n: 8, col: '#ffffff', core: C.orange });
          sfx('kingnyc.steal', p, { v: 0.9 });
        } else if (S === 'fail') { ghostOff(p); cx.play([{ v: 'kingnyc.dust', n: 4 }, { v: 'kingnyc.frag', n: 6, z: 1 }], A); sfx('kingnyc.trip', p, { v: 0.8 }); }
        break;
      case 'kingnyc:libertyDrive':
        if (S === 'drive') { ghostOn(p, C.blue, 0.5); v3.speedLines(pt(p.pos, 1.2), { dir: ang(e.dir), n: 9, col: C.orange, core: '#ffffff' }); cx.play([{ v: 'kingnyc.floor' }, { v: 'kingnyc.skid', n: 5 }], { ...A, dir: ang(e.dir) + Math.PI }); sfx('kingnyc.dash', p, { v: 1 }); }
        else if (S === 'set') { ghostOff(p); cx.play([{ v: 'kingnyc.floorB' }, { v: 'kingnyc.glint', n: 5, z: 1 }], A); sfx('kingnyc.squeak', p, { v: 0.8 }); }
        break;
      case 'kingnyc:libertyFloater': case 'kingnyc:liberty': {
        const st = e.type === 'kingnyc:liberty' ? String(S).replace(/^float\./, '') : S, big = e.type === 'kingnyc:libertyFloater';
        if (e.type === 'kingnyc:liberty' && S === 'on') { cx.play([{ v: 'kingnyc.wave', scale: 0.5 }, { v: 'kingnyc.glint', n: 6 }], A); sfx('kingnyc.crown', p, { v: 0.4 }); break; }
        if (st === 'gather') { cx.play([{ v: 'kingnyc.contact', n: 1, z: CHEST }], A); }
        else if (st === 'hop') {
          cx.play([{ v: big ? 'kingnyc.pulse' : 'kingnyc.floor', scale: big ? 1 : 0.8 }, { v: 'kingnyc.rise', n: big ? 6 : 3 }], A);
          for (const q of e.victims || []) cx.play([{ v: 'kingnyc.contact', n: 1, z: CHEST }, { v: 'kingnyc.dust', n: 2 }], pt(q.pos), q);
          sfx('kingnyc.float', p, { v: 0.7 }); if ((e.victims || []).length) sfx('kingnyc.knock', p, { v: 0.8 });
        } else if (st === 'release') { cx.play([{ v: 'kingnyc.flash', n: 1, z: 7 }, { v: 'kingnyc.spark', n: 4, z: 7 }], A); ballTrail(FLOAT_TRAIL, 1600); sfx('kingnyc.release', p, { v: 0.7 }); }
        else if (st === 'score') { cx.play([{ v: 'kingnyc.pulse' }], A); sfx('kingnyc.score', p, { v: 0.6 }); }
        break;
      }
      case 'kingnyc:libertyCrown':
        if (S === 'on') {
          cx.play([{ v: 'kingnyc.glint', n: 10, z: HEAD + 0.8 }, { v: 'kingnyc.pulse', scale: 0.6 }], A);
          if (p === anime.player) fx.moveName?.(e.toast, { pal: ['#ffffff', C.orange], rim: C.navy });
          sfx('kingnyc.crown', p, { v: 0.8 });
        } else if (S === 'warn') {
          cx.play([{ v: 'kingnyc.glint', n: 3, z: HEAD + 0.8 }], A);
          if (p === anime.player) fx.label?.(e.toast, p.pos.x, p.pos.y, 7.5, { pal: ['#ffffff', C.orange], follow: p });
          sfx('kingnyc.tick', p, { v: 0.5 });
        } else if (S === 'off') {
          cx.play([{ v: 'kingnyc.frag', n: 6, z: HEAD + 0.6 }], A);
          if (p === anime.player && e.toast) fx.label?.(e.toast, p.pos.x, p.pos.y, 7.5, { pal: ['#d9d9d9', '#5a5a5a'], follow: p });
        }
        break;
      case 'kingnyc:clutch':
        if (S === 'hesi') { cx.play([{ v: 'kingnyc.floor', scale: 0.8 }], A); sfx('kingnyc.heart', p, { v: 0.8 }); }
        else if (S === 'bounce') {
          // precise floor flashes, one per dribble, growing
          cx.play([{ v: e.n % 2 ? 'kingnyc.floor' : 'kingnyc.floorB', scale: 0.5 + 0.2 * e.n }, { v: 'kingnyc.contact', n: 1, z: 0.4 }], A);
          sfx('kingnyc.cross', p, { v: 0.5 + 0.15 * e.n }); if (e.n === 2) sfx('kingnyc.heart', p, { v: 0.7 });
        } else if (S === 'cross') { ghostOn(p, C.orange, 0.5); cx.play([{ v: 'kingnyc.flash', n: 1, z: HAND - 0.9 }, { v: 'kingnyc.streak', n: 4, z: HAND - 0.9 }], { ...A, dir: Math.atan2(e.to.y - A.y, e.to.x - A.x) }); sfx('kingnyc.cross', p, { v: 1 }); }
        else if (S === 'ankle') {
          if (e.victimAt) cx.play([{ v: 'kingnyc.contact', n: 1, z: 0.4 }, { v: 'kingnyc.dust', n: 4 }, { v: 'kingnyc.frag', n: 6, z: 0.6 }], pt(e.victimAt), e.victim);
          cx.play([{ v: 'kingnyc.skid', n: 4 }], A);
          sfx('kingnyc.crack', p, { v: 0.9 });
        } else if (S === 'release') { ghostOff(p); cx.play([{ v: 'kingnyc.flash', n: 1, z: 7 }, { v: 'kingnyc.streak', n: 3, z: 7 }], A); ballTrail(SHOT_TRAIL, 1500); sfx('kingnyc.release', p, { v: 1 }); }
        // (q14) the make: no ring - the ultimate overlay runs the train under him; here only grit and a few glints
        else if (S === 'score') { cx.play([{ v: 'kingnyc.dust', n: 5 }, { v: 'kingnyc.glint', n: 6, z: 1 }], A); sfx('kingnyc.score', p, { v: 1 }); }
        break;
      default: break;
    }
  });

  // the Clash cue over the player: a small key frame and the arrow of that direction, a closing tick (presentation of
  // the shared challenge prompt, which fx/v4 draws as well); green on a hit, broken on a miss
  const ARROW = { W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
  anime.hooks.draw.air?.push?.((c) => {
    if (!clash.size) return;
    const tn = performance.now() / 1000;
    for (const [p, r] of [...clash]) {
      if (!anime.world.athletes.includes(p) || tn - r.t0 > 1.6 || (r.out && tn - r.tOut > 0.4)) { clash.delete(p); continue; }
      if (!seen(p)) continue;
      const X = Math.round(p.pos.x * PPF), Y = Math.round(p.pos.y * PPF - 11.2 * HZ * PPF), u = Math.max(1, Math.round(PPF / 6));
      const [ax, ay] = ARROW[r.key] || [0, -1];
      const col = r.out === 'success' ? '#9cff9c' : r.out === 'fail' ? '#7a7a7a' : C.hot;
      c.save();
      c.fillStyle = C.navy; c.fillRect(X - 6 * u, Y - 6 * u, 12 * u, 12 * u);
      c.fillStyle = col;
      for (let i = -3; i <= 3; i++) c.fillRect(X + ax * i * u, Y + ay * i * u, u, u);
      for (let i = 1; i <= 3; i++) { const bx = X + ax * (3 - i) * u, by = Y + ay * (3 - i) * u; c.fillRect(bx + ay * i * u, by + ax * i * u, u, u); c.fillRect(bx - ay * i * u, by - ax * i * u, u, u); }
      if (!r.out) {
        const k = Math.max(0, Math.min(1, (tn - r.t0) / Math.max(0.1, r.beat)));
        c.fillStyle = C.blue; c.fillRect(X - 6 * u, Y + 7 * u, Math.round(12 * u * k), u);
      }
      c.restore();
    }
  });
  // the crown's last seconds: the time left in screen space for your own King of NYC
  anime.hooks.draw.screen?.push?.((ctx, W, H) => {
    try {
      const me = anime.player;
      if (!me || !isMe(me)) return;
      const s0 = (me.anime?.statuses || []).find((s) => s.id === 'kingnyc.crown');
      if (!s0 || s0.left > CROWN.warn) return;
      const s = Math.max(1, Math.floor(Math.min(W, H) / 360));
      const spr = textSprite(`LIBERTY CROWN ${Math.max(0, Math.ceil(s0.left - 1e-9))}`, ['#ffffff', C.orange], { slant: 0, rim: C.navy });
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, Math.round(W / 2 - (spr.width * s) / 2), Math.round(H * 0.16), spr.width * s, spr.height * s);
      ctx.restore();
    } catch (e) { layer.report?.(e, 'kingnyc crown hud'); }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `kingnyc fx ${type}`); } });
  const stopTrails = () => { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); };
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('kingnyc.score', e.who, { v: 0.6 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('kingnyc.') && e.who?.isPlayer) sfx('kingnyc.whiff', e.who, { v: 0.35 }); }),
    on('play:pass.catch', () => { if (trails.size) stopTrails(); }),
  ];
  sync();
  return { recs, off: () => { offCues(); offProp?.(); ultOff?.(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); clash.clear(); } };
}
void HAND;
