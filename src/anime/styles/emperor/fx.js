// EMPEROR presentation (directive 08 s.5.2, s.9; docs/anime/fx.md s.15 emperorProfile). Presentation only: it listens
// to the 'emperor:*' bus events and draws through src/anime/fx (the fx2 'emperor' / 'emperorVision' profiles, extended
// here with the Style's own marks) and three draw hooks. Nothing here is read by the sim, the AI or the rules.
//
// The look: control, not frenzy. Crimson geometry that is restrained until something is decided: a pressure disc and
// slow arcs (the profile), the predictive eye before every decision, a thin red reticle on whoever he reads, the false
// afterimage of the Drive, a red flood on the Fade's flash-step, the eye-line of the Forced Shot, the Reach ring, the
// Defense sphere's shell (and, for the athlete it targets, a grey screen), the gold crown only on successes.
// Reduced flash: the floods and the grey screen drop to a thin border.
import { PPF, HZ } from '../../../config.js';
import { LEVELS, emperorProfile } from '../../fx/index.js';
import { zoneWear } from '../../fx/zonewear.js';
import { textSprite } from '../../fx/type.js';
import { ID, PALETTE as C, DRIVE, FADE, REACH, DEFENSE, VISION } from './config.js';

const TAU = Math.PI * 2;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });

// (q14 aura, fx.md s.18) GEOMETRIC + ATMOSPHERIC: MEASURED TIME. A few small crimson points orbit low round his feet
// and move in exact steps, like the hand of a clock (step 8), a thin crimson afterimage of his real body is left where
// he was (he is always a moment ahead), a dim crimson light. No crown, no gold, no columns (those are King's); no
// squares (Judgement's). His fx2 impacts lose their flat-colour silhouette frames (request 14: a Style-shaped hit).
function q14Aura(b) {
  const impacts = {};
  for (const [k, v] of Object.entries(b.impacts || {})) impacts[k] = Array.isArray(v) ? v.filter((a) => !a.impact) : v;
  return {
    ...b, impacts,
    family: [
      { type: 'geometric', n: [3, 6], sides: 3, size: [0.05, 0.08], r: [0.85, 1.05], h: [0.05, 0.05], rings: 1, spin: 0.35, step: 8, selfSpin: 0, layout: 'orbit', converge: 0, lattice: false, fill: 0, cols: [C.white, C.scarlet, C.blood], front: 0.5 },
      { type: 'atmospheric', light: { col: C.main, r: [0.5, 1.0], k: [0.03, 0.1] }, ghost: { col: C.main, every: 0.12, life: 0.28, alpha: 0.28, minSpeed: 6 } },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.6, ability: 0.3, awakened: 0.15 },
    bendGain: 0.3,                                   // exact: it barely leans
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer;
  if (!fx || !layer) return null;
  const v2 = fx.v2 || null, PROF = v2 ? q14Aura(emperorProfile()) : null, PROFV = v2 ? emperorProfile({ vision: true }) : null;
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isEmp = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0, speed: Math.hypot(p.vel?.x || 0, p.vel?.y || 0) });
  const angOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const now = () => layer.now?.() ?? 0;
  const Q = () => fx.Q || {};
  const sfx = (name, p, o = {}) => { try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const B = (def, at, o = {}) => v2?.burst(def, at.x, at.y, at.z || 0, o);
  const recs = new Map();                 // Emperor -> { au, auV, runs, peak, peakUntil }
  const marks = [];                       // timed world marks: { kind, t0, dur, ... }
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 48) marks.shift(); };
  let screen = null;                      // { kind: 'red' | 'grey', t0, dur, who }
  const captions = [];                    // { text, t0, dur, pal }
  // EMPEROR VISION follows its wearer (directive 11): an EMPEROR gets the Vision ring beside his own aura (below); anyone
  // else gets the Vision ring alone (its wide crimson arcs and marks, the predictive eye), not EMPEROR's own aura
  const VZ = 'emperor.vision';
  const PROFZ = PROFV ? { ...PROFV, id: `${PROFV.id}.zone`, base: { outline: { ...PROFV.base.outline, thick: [0.05, 0.3], protrude: [0, 2] } }, comps: PROFV.comps.slice(-2), trail: null, react: { predict: PROFV.react.predict }, impacts: {} } : null;
  const zw = zoneWear(anime, { style: ID, name: 'emperor', looks: { [VZ]: () => PROFZ }, attach: (p, prof) => v2?.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });

  function rec(p) { let r = recs.get(p); if (!r) { r = { au: null, auV: null, runs: 0, peak: 0, peakUntil: 0 }; recs.set(p, r); } return r; }
  const peak = (r, k, dur) => { r.peak = Math.max(k, now() < r.peakUntil ? r.peak : 0); r.peakUntil = now() + dur; };
  function sync() {
    const t = now();
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isEmp(p)) { if (r) { r.au?.detach?.(); r.auV?.detach?.(); recs.delete(p); } continue; }
      r = rec(p);
      if (v2 && (!r.au || r.au.alive === false)) r.au = v2.aura(p, PROF, 'hint', { observerVisible: (q) => seen(q) });
      const st = p.anime, awake = !!st?.awaken?.active, zone = !!st?.zone?.active;
      let lv = awake ? LEVELS.awakened : zone || r.runs > 0 ? LEVELS.active : LEVELS.hint;
      if (t < r.peakUntil) lv = Math.max(lv, r.peak);
      r.au?.setLevel?.(lv);
      // Emperor Vision: the second, wider ring of marks while the Zone runs (his own Zone; another one draws its own)
      const vision = zone && st.zone.id === VZ;
      if (v2 && vision && (!r.auV || r.auV.alive === false)) r.auV = v2.aura(p, PROFV, 'active', { observerVisible: (q) => seen(q) });
      if (!vision && r.auV) { r.auV.detach?.(); r.auV = null; }
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.auV?.detach?.(); recs.delete(p); }
    for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'emperor fx sync'); } });

  const bus = layer.bus;
  const offs = [];
  const on = (type, fn) => offs.push(bus.on(type, (e) => { try { if (!e?.who || seen(e.who)) fn(e); } catch (err) { layer.report?.(err, `emperor fx ${type}`); } }));
  on('ability:start', (e) => { if (e.ab?.id?.startsWith('emperor.') && e.who) rec(e.who).runs++; });
  on('ability:end', (e) => { if (e.ab?.id?.startsWith('emperor.') && e.who && recs.has(e.who)) recs.get(e.who).runs = Math.max(0, recs.get(e.who).runs - 1); });
  const react = (p, name) => recs.get(p)?.au?.react?.(name, pt(p));
  const success = (p) => { react(p, 'success'); sfx('emperor.crown', p, { v: 0.5 }); };

  // ------------------------------------------------------------ C: the chain
  on('emperor:dribble', (e) => {
    const p = e.who, r = rec(p);
    if (e.stage === 'set') { react(p, 'predict'); if (e.victim) mark({ kind: 'reticle', who: e.victim, dur: 0.6 }); sfx('emperor.eye', p, { v: 0.7 }); }
    else if (e.stage === 'back') { peak(r, 0.8, 0.5); react(p, 'hardStop'); B('emperor.slash', pt(p, 2), { n: 3, dir: angOf(e.dir) + Math.PI }); sfx('emperor.dribble', p, { v: 0.8 }); }
    else if (e.stage === 'break' && e.victim) { const q = pt(e.victim, 1); B('emperor.shock', q, { scale: 0.8 }); B('emperor.slash', q, { n: 4, dir: q.dir }); fx.stamp?.('ANKLES', q.x, q.y, 6, { pal: [C.white, C.main], rim: C.black }); sfx('emperor.break', e.victim, { v: 0.9 }); }
    else if (e.stage === 'resist' && e.victim) fx.label?.('IMMUNE', e.victim.pos.x, e.victim.pos.y, 7, { pal: [C.white, C.blood] });
  });
  on('emperor:drive', (e) => {
    const p = e.who, r = rec(p);
    if (e.stage === 'feint') {
      // the false route: an afterimage that keeps going left while the body has already stopped
      mark({ kind: 'ghost', from: e.from, to: e.ghost, dur: 0.55, who: p });
      fx.afterimage?.(p, C.blood, { life: 0.35, alpha: 0.5 });
      sfx('emperor.feint', p, { v: 0.6 });
    } else if (e.stage === 'go') { peak(r, 0.9, DRIVE.drive); B('emperor.slash', pt(p, 2), { n: 4, dir: angOf(e.dir) + Math.PI, spread: 0.4 }); sfx('emperor.drive', p, { v: 0.8 }); }
    else if (e.stage === 'plant') { react(p, 'footPlant'); if (e.near) { react(p, 'predict'); fx.label?.("EMPEROR'S FADE", p.pos.x, p.pos.y, 8, { pal: [C.white, C.main] }); } }
  });
  on('emperor:fade', (e) => {
    const p = e.who, r = rec(p);
    if (e.stage === 'flash') {
      peak(r, 1, 0.5);
      mark({ kind: 'streak', from: e.from, to: e.to, dur: 0.3 });
      if (p === anime.player || seen(p)) screen = { kind: 'red', t0: now(), dur: FADE.redFlash, who: p };
      sfx('emperor.flash', p, { v: 0.9 });
    } else if (e.stage === 'shot') sfx('emperor.release', p, { v: 0.7 });
  });

  // ------------------------------------------------------------ V on the ball: the pass and what it converts
  on('emperor:upass', (e) => {
    const p = e.who;
    if (e.stage === 'bounce') { react(p, 'predict'); fx.ring?.(p.pos.x, p.pos.y, 0.2, { kind: 'circle', r0: 0.4, r1: 2.2, life: 0.25, w: 1, cols: [C.white, C.scarlet, C.main], layer: 'ground' }); sfx('emperor.bounce', p, { v: 0.6 }); }
    else if (e.stage === 'throw') { v2?.impact(PROF, 'pass', { ...pt(p, 4), dir: e.to ? Math.atan2(e.to.pos.y - p.pos.y, e.to.pos.x - p.pos.x) : 0 }, p); sfx('emperor.pass', p, { v: 0.9 }); }
    else if (e.stage === 'catch' && e.to) { fx.label?.(`ZONE +${Math.round((e.zone || 0) * 100)}%`, e.to.pos.x, e.to.pos.y, 8, { pal: [C.white, C.main] }); fx.moveName?.('FORCED SHOT / ULTIMATE LAYUP', { pal: [C.white, C.main], rim: C.black }); }
    else if (e.stage === 'bonus' && e.to) fx.label?.(`ZONE +${Math.round((e.zone || 0) * 100)}%`, e.to.pos.x, e.to.pos.y, 9, { pal: [C.gold, C.main] });
  });
  on('emperor:forced', (e) => {
    const p = e.who;
    if (e.stage === 'link' && e.to) { mark({ kind: 'link', a: p, b: e.to, dur: 0.5 }); react(p, 'predict'); sfx('emperor.eye', p, { v: 0.8 }); }
    else if (e.stage === 'shot' && e.to) { mark({ kind: 'link', a: p, b: e.to, dur: 0.25 }); if (!e.facing) fx.label?.('NOT FACING', e.to.pos.x, e.to.pos.y, 8, { pal: [C.white, C.blood] }); }
    else if (e.stage === 'blocked') {
      // the reverse pulse back to Emperor, then his stun
      if (e.to) mark({ kind: 'link', a: e.to, b: p, dur: 0.3, rev: true });
      B('emperor.shock', pt(p, 1), { scale: 0.6 }); fx.label?.('FORCED SHOT BLOCKED', p.pos.x, p.pos.y, 8, { pal: [C.white, C.blood] });
      sfx('emperor.punish', p, { v: 0.9 });
    }
  });
  on('emperor:ulayup', (e) => {
    const p = e.who;
    if (e.stage === 'return') { B('emperor.spark', pt(p, 3), { n: 6 }); sfx('emperor.bounce', p, { v: 0.5 }); }
    else if (e.stage === 'catch') { B('emperor.slash', pt(p, 3), { n: 3, dir: pt(p).dir }); sfx('emperor.release', p, { v: 0.6 }); }
  });

  // ------------------------------------------------------------ V without the ball: Reach, Nutmeg
  on('emperor:reach', (e) => {
    const p = e.who, r = rec(p);
    if (e.stage === 'ready') { react(p, 'predict'); sfx('emperor.stance', p, { v: 0.7 }); }
    else if (e.stage === 'stance') mark({ kind: 'reach', who: p, dur: REACH.dur, r: REACH.range });
    else if (e.stage === 'catch') {
      for (let i = marks.length - 1; i >= 0; i--) if (marks[i].kind === 'reach' && marks[i].who === p) marks.splice(i, 1);
      peak(r, 1, 0.6); v2?.impact(PROF, 'block', pt(p, 7), p); success(p);
      fx.moveName?.("EMPEROR'S REACH", { pal: [C.white, C.main], rim: C.black });
      sfx('emperor.catch', p, { v: 1 });
    }
  });
  on('emperor:nutmeg', (e) => {
    const p = e.who;
    if (e.stage === 'slip') { mark({ kind: 'streak', from: e.from, to: e.to, dur: 0.3 }); sfx('emperor.drive', p, { v: 0.7, pitch: 1.2 }); }
    else if (e.stage === 'past') { react(p, 'hardStop'); if (e.victim) fx.stamp?.('NUTMEG', e.victim.pos.x, e.victim.pos.y, 6, { pal: [C.white, C.main], rim: C.black }); }
  });

  // ------------------------------------------------------------ B: Defense, the ultimate
  on('emperor:defense', (e) => {
    const p = e.who;
    if (e.stage === 'lock') { react(p, 'predict'); if (e.victim) mark({ kind: 'reticle', who: e.victim, dur: 0.5 }); sfx('emperor.eye', p, { v: 0.9 }); }
    else if (e.stage === 'sphere' && e.sphere) {
      mark({ kind: 'sphere', x: e.sphere.x, y: e.sphere.y, r: e.sphere.r, dur: e.sphere.dur, target: e.victim });
      if (e.victim && e.victim === anime.player) screen = { kind: 'grey', t0: now(), dur: e.sphere.dur, who: e.victim };
      fx.moveName?.("EMPEROR'S DEFENSE", { pal: [C.white, C.main], rim: C.black });
      sfx('emperor.sphere', e.sphere, { v: 0.9 });
    } else if (e.stage === 'stop' && e.at) { B('emperor.shock', e.at, { scale: 0.6 }); B('emperor.frag', e.at, { n: 8 }); sfx('emperor.punish', e.at, { v: 0.7 }); }
    else if (e.stage === 'steal') { v2?.impact(PROF, 'steal', pt(p, 3), p); success(p); fx.moveName?.("EMPEROR'S DEFENSE", { pal: [C.white, C.main], rim: C.black }); sfx('emperor.catch', p, { v: 1 }); }
    else if (e.stage === 'end') { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].kind === 'sphere' && marks[i].target === e.victim) marks.splice(i, 1); if (screen?.kind === 'grey' && screen.who === e.victim) screen = null; }
  });
  on('emperor:ult', (e) => {
    const p = e.who, r = rec(p);
    if (e.stage === 'start') { peak(r, 1, 5); for (const q of e.defenders || []) mark({ kind: 'reticle', who: q, dur: 0.8 }); }
    else if (e.stage === 'release') { v2?.impact(PROF, 'steal', pt(p, 4), p); success(p); }
  });

  // ------------------------------------------------------------ the Zone, the Awakening
  on('emperor:vision', (e) => {
    const p = e.who;
    if (e.stage === 'on') { if (zw.borrowed(p)) zw.aura(p)?.react?.('predict', pt(p)); else react(p, 'predict'); fx.moveName?.('EMPEROR VISION', { pal: [C.white, C.main], rim: C.black }); sfx('emperor.heartbeat', p, { v: 0.8 }); }
    else if (e.stage === 'roll' && e.miss && e.shooter) {
      mark({ kind: 'reticle', who: e.shooter, dur: 0.6 });
      if (p === anime.player) captions.push({ text: e.caption || VISION.caption, t0: now(), dur: 1.6, pal: [C.white, C.main] });
      else if (e.shooter === anime.player) captions.push({ text: e.oppCaption || VISION.oppCaption, t0: now(), dur: 1.4, pal: [C.white, C.blood] });
      sfx('emperor.heartbeat', e.shooter, { v: 0.5 });
    }
  });
  on('zone:on', (e) => { if (e.who && e.zone?.id === VZ) v2?.impact(PROF, 'pass', pt(e.who, 2), e.who); });
  on('awaken:start', (e) => { if (e.who && isEmp(e.who)) { peak(rec(e.who), 1, 1.2); v2?.impact(PROF, 'awaken', pt(e.who), e.who); } });
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('emperor.') && e.who?.isPlayer) sfx('emperor.dull', e.who, { v: 0.35 }); });

  // ------------------------------------------------------------ the draw hooks
  const line = (ctx, a, b, col, step = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i += step) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)), Math.round(a.y + (dy * i) / (n || 1)), 1, 1);
  };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 0.55, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (dash && (i % dash) >= dash / 2) continue; const a = from + ((to - from) * i) / n; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1); }
  };
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const k = Math.min(1, (t - m.t0) / Math.max(0.01, m.dur));
        if (m.kind === 'reach' && m.who && seen(m.who)) {
          // the Reach: a red ring at its catch range, a slow rotation of ticks
          const c = W2S(m.who.pos.x, m.who.pos.y), r = m.r * PPF;
          ctx.globalAlpha = 0.7; ellipse(ctx, c.x, c.y, r, C.main, { n: 72, squash: 1 }); ctx.globalAlpha = 0.9;
          for (let i = 0; i < 6; i++) { const a = t * 0.8 + (i / 6) * TAU; ctx.fillStyle = C.scarlet; ctx.fillRect(Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * r), 2, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'sphere') {
          // the Defense sphere's floor ring (dashed: a transparent shell, an explicit area)
          const c = W2S(m.x, m.y), r = m.r * PPF;
          ctx.globalAlpha = 0.85 * (1 - k * 0.3); ellipse(ctx, c.x, c.y, r, C.main, { n: 96, dash: 4, squash: 1 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'reticle' && m.who) {
          const c = W2S(m.who.pos.x, m.who.pos.y), r = Math.round((1.6 - 0.5 * k) * PPF);
          ctx.globalAlpha = 1 - k; ellipse(ctx, c.x, c.y, r, C.scarlet, { n: 24, dash: 6, squash: 1, from: t * 2, to: t * 2 + TAU }); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'emperor ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const k = Math.min(1, (t - m.t0) / Math.max(0.01, m.dur));
        if (m.kind === 'ghost' && m.from && m.to) {
          // the false afterimage running on into the left route
          const a = W2S(m.from.x, m.from.y, 3), b = W2S(m.from.x + (m.to.x - m.from.x) * Math.min(1, k * 1.6), m.from.y + (m.to.y - m.from.y) * Math.min(1, k * 1.6), 3);
          ctx.globalAlpha = 0.6 * (1 - k); line(ctx, a, b, C.blood, 2);
          ctx.fillStyle = C.main; ctx.fillRect(b.x - 1, b.y - 6, 3, 9); ctx.fillStyle = C.blood; ctx.fillRect(b.x, b.y - 8, 1, 2);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'streak' && m.from && m.to) {
          ctx.globalAlpha = 0.8 * (1 - k); line(ctx, W2S(m.from.x, m.from.y, 3), W2S(m.to.x, m.to.y, 3), C.scarlet); ctx.globalAlpha = 1;
        } else if (m.kind === 'link' && m.a && m.b) {
          // the eye-line: Emperor's head to the receiver's, a white core in a red line
          const a = W2S(m.a.pos.x, m.a.pos.y, 6.4), b = W2S(m.b.pos.x, m.b.pos.y, 6.4);
          ctx.globalAlpha = 0.9 * (1 - k); line(ctx, a, b, m.rev ? C.blood : C.main); line(ctx, { x: a.x, y: a.y - 1 }, { x: b.x, y: b.y - 1 }, C.white, 3); ctx.globalAlpha = 1;
        } else if (m.kind === 'sphere') {
          // the shell's upper half (a dither: the bodies inside stay readable)
          const c = W2S(m.x, m.y), r = m.r * PPF, h = DEFENSE.height * HZ * PPF;
          ctx.globalAlpha = 0.45 * (1 - k * 0.3);
          for (let i = 0; i < 48; i++) { const a = Math.PI + (i / 48) * Math.PI; if (i & 1) continue; ctx.fillStyle = C.scarlet; ctx.fillRect(Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * h), 1, 1); }
          ctx.globalAlpha = 1;
        }
      }
      if (!captions.length) return;
    } catch (e) { layer.report?.(e, 'emperor air'); }
  });
  anime.hooks.draw.screen.push((ctx, W, H) => {
    try {
      const t = now(), q = Q();
      if (screen && t - screen.t0 > screen.dur) screen = null;
      if (screen) {
        const k = (t - screen.t0) / screen.dur;
        if (q.reducedFlash) { ctx.fillStyle = screen.kind === 'red' ? C.main : '#7a7a7a'; ctx.fillRect(0, 0, W, 2); ctx.fillRect(0, H - 2, W, 2); }
        else if (screen.kind === 'red') { ctx.globalAlpha = 0.28 * (1 - k); ctx.fillStyle = C.scarlet; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
        else {
          // the target's screen goes grey (the opponent's view inside Emperor's Defense)
          ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.globalAlpha = Math.min(1, k * 8) * 0.9; ctx.fillRect(0, 0, W, H); ctx.restore();
        }
      }
      for (let i = captions.length - 1; i >= 0; i--) {
        const c = captions[i], k = (t - c.t0) / c.dur;
        if (k > 1) { captions.splice(i, 1); continue; }
        const s = Math.max(1, Math.floor(Math.min(W, H) / 300)), spr = textSprite(c.text, c.pal, { slant: 0 });
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
        ctx.drawImage(spr, Math.round(W / 2 - (spr.width * s) / 2), Math.round(H * 0.14), spr.width * s, spr.height * s);
        ctx.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'emperor screen'); }
  });

  sync();
  return { recs, profile: PROF, marks, zones: zw, off: () => { offs.forEach((o) => o()); zw.off(); } };
}
