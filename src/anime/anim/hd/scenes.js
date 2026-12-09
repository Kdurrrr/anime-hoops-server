// anim/hd/scenes.js - the supers' cutscenes (Agent 12's staging, re-drawn by Agent 13 as pixel-art anime key frames;
// docs/anime/anim.md s.12). One scene per cinematic name. The PEOPLE are hero.js: the player's own look as an anime
// athlete, posed (power stance, crouch, the ball thrust at the camera, arms crossed, pointing, over the shoulder, low
// dribble, the landing, arms spread), with faces that act. Around them the anime camera language of kit.js: speed
// lines, 2-3 frame impact frames, the eye-slit cut-in, diagonal split panels, held stills with a slow push-in, smears,
// screen tone and sound-effect lettering. Everything is pixel art (the buffer, then the pixel pass).
//
// Each scene draws over the SAME clock as its cinematic: the cut times come from the cinematic's own shots (its
// subtitle, flash and title), so the logic events, the durations and the spoken lines are exactly the old ones; the
// texts are read from the shots, never retyped. Full-frame art only while the game is frozen (a cine.js cinematic or
// a timeline hold); outside a hold the scene only adds light over the court.
import { registerScene } from './render.js';
import { clamp, lerp, ease, rgba, mixHex, darker, lighter, span, keep, veil } from './core.js';
import * as S from './stage.js';
import * as K from './kit.js';
import { heroC as hero, heroPose as hp, eyeCloseUpC as eyeCloseUp, bigHandC as bigHand, heroBall } from './hero.js';
import { prng } from '../../fx/prng.js';
import { SCENE_NAMES3 } from './scenes3.js';            // (vol III: the four Awakenings; registers them)

const TAU = Math.PI * 2;
const full = (R) => R.kind === 'cine' || !!R.hold;
const txt = (R, type, i = 0) => R.all(type)[i] || null;
const at = (R, type, fb, i = 0) => txt(R, type, i)?.at ?? fb;
const lookOf = (R) => ({ number: 0, ...(R.look() || {}) });
// the player's look in manga ink: every colour to its grey (contrast pushed), for the black-and-white beats
const LOOK_COLS = ['skin', 'hair', 'eyes', 'jersey', 'trim', 'shorts', 'socks', 'shoes', 'shoeAccent', 'hat', 'headband'];
const greyOf = (c, k = 1.35) => { const [r, gg, b] = rgbOf(c), y = clamp(((0.3 * r + 0.59 * gg + 0.11 * b) / 255 - 0.5) * k + 0.5, 0, 1), v = Math.round(y * 255).toString(16).padStart(2, '0'); return `#${v}${v}${v}`; };
const rgbOf = (c) => { const h = String(c).replace('#', ''); const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.padEnd(6, '0'); return [parseInt(f.slice(0, 2), 16) || 0, parseInt(f.slice(2, 4), 16) || 0, parseInt(f.slice(4, 6), 16) || 0]; };
function monoLook(L) { const o = { ...L }; for (const k of LOOK_COLS) if (typeof o[k] === 'string' && o[k][0] === '#') o[k] = greyOf(o[k]); if (!o.skin) o.skin = '#c8c8c8'; if (!o.jersey) o.jersey = '#7a7a7a'; if (!o.hair) o.hair = '#2a2a2a'; return o; }
const CAM = { full: { x: 0, y: -50, z: 2.2 }, mid: { x: 0, y: -74, z: 3.6 }, bust: { x: 0, y: -86, z: 5.6 }, face: { x: 0, y: -92, z: 8.5 } };
const cm = (base, o = {}) => ({ ...base, ...o });
// a held still with a slow push-in (u 0..1 over the cut)
const push = (base, u, k = 0.12) => ({ ...base, z: base.z * (1 + k * ease.outCubic(u)) });
const camShake = (R, c, amp) => S.shake(c, R.t, R.fx.shake === false ? 0 : amp, R.fx.rm);
function rain(g, W, H, t, seed, kinds, n = 18, a = 1) {
  const Rn = prng(seed);
  if (a < 0.3) return;
  for (let i = 0; i < n; i++) {
    const kind = kinds[i % kinds.length], x0 = Rn() * W, sp = 50 + Rn() * 70, ph = Rn();
    const y = ((ph * (H + 40) + t * sp) % (H + 40)) - 20, x = x0 + Math.sin(t * 2 + i) * 10, rot = t * (2 + Rn() * 3) + i, fl = Math.cos(t * (4 + Rn() * 4) + i);
    if (Rn() > a + 0.2) continue;
    if (kind === 'card') S.card(g, x, y, 7, rot, fl, Rn() < 0.2 ? 'joker' : Rn() < 0.5 ? 'B' : 'A');
    else if (kind === 'bill') S.bill(g, x, y, 6, rot * 0.4, fl);
    else if (kind === 'coin') S.coin(g, x, y, 4, fl);
    else { keep(kind); S.star4(g, x, y, 3 + Rn() * 3, kind, 1); }
  }
}
function eyeCU(R, o) {
  const { g, W, H } = R;
  eyeCloseUp(g, lookOf(R), { t: R.t, ...o, x: W / 2 + (o.dx || 0), y: H / 2 + (o.dy || 0), w: W * (o.w ?? 0.8) });
}
function sub(R, i = 0, o = {}) { const s = txt(R, 'subtitle', i); if (s && R.t >= s.at && R.t < s.at + s.dur) S.pixSub(R.g, R.W, R.H, s.text, R.t - s.at, s.dur, o); }
function titleOf(R) { return txt(R, 'title') || txt(R, 'titleCard'); }
function slam(R, col, edge, o = {}) {
  const s = titleOf(R);
  if (!s || R.t < s.at) return;
  keep(col, edge, o.hi || '#ffffff', darker(col, 0.25));
  S.pixTitle(R.g, R.W, R.H, s.text, { t: R.t - s.at, col, edge, hi: o.hi || '#ffffff', rm: R.fx.rm || o.noSlam, y: o.y ?? 0.5, size: o.size, dur: o.dur });
}
function capt(R, col) {
  const s = txt(R, 'caption');
  if (s && R.t >= s.at && R.t < s.at + s.dur) { keep(col, lighter(col, 0.6)); S.pixCaption(R.g, R.W, R.H, s.text, R.t - s.at, s.dur, { y: 0.14, pal: [lighter(col, 0.6), col] }); }
}
// the aftermath over the court: the scene's last beat (the world shows underneath), a dithered tint that fades
function aftermath(R, lt, col, kinds, seed) {
  const { g, W, H } = R;
  const a = clamp(1 - lt / 0.6, 0, 1);
  keep(col);
  veil(g, 0, 0, W, H, col, 0.22 * a);
  rain(g, W, H, R.t, seed, kinds, 14, a);
  const p = R.toS(R.who, 0);
  if (p && a > 0.05) S.flame(g, p[0], p[1] + 6, 26, 26 * a + 6, R.t, col, '#ffffff', 4, 7);
}
// a flat darkening over a busy background (one alpha fill: the pixel pass snaps it to a few darker shades, no dither noise)
function dim(g, W, H, a) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = rgba('#000000', a); g.fillRect(0, 0, W, H); g.restore(); }
const flashF = (R, col, a = 1) => { keep(col); if (R.fx.rf) veil(R.g, 0, 0, R.W, R.H, col, Math.min(0.35, a)); else { R.g.fillStyle = col; R.g.fillRect(0, 0, R.W, R.H); } };

// ================================================================ JACKPOT - ALL IN (Loaded Dice): the gambler
const JP = { green: '#22e978', teal: '#2fe0a8', gold: '#ffc84d', violet: '#b040ff', pink: '#e070ff', mint: '#7fffe0', ink: '#1a0428' };
registerScene('jackpot.allIn', { keep: [], draw(R) {
  const { g, W, H, t } = R, L = lookOf(R);
  const tSub = at(R, 'subtitle', 2.3), tFl = at(R, 'flash', 2.95), end = R.dur - 0.16;
  keep(...Object.values(JP));
  S.cut(t, [
    [0, (lt, len) => {                                     // a held wide shot: the ball at the hip, a smug look; AWAKENING
      const c = push(cm(CAM.full, { y: -56, z: 2.0 }), lt / len, 0.18);
      S.arena(g, W, H, c, { led: JP.teal });
      K.F(R, c, L, hp('hold', { view: '3q', expr: { mood: 'smug' }, head: { yaw: -0.3 } }), { rim: JP.teal });
      S.pixCaption(g, W, H, 'AWAKENING', lt, 99, { y: 0.12 });
    }],
    [0.4, (lt, len) => {                                   // the ball palmed and thrust at the camera; violet ink washes in
      K.flood(g, W, H, ['#2a0a44', '#4a1478', '#7a2ad0'], W * 0.5, H * 0.45);
      inkWash(g, W, H, t, 31, JP.ink, clamp(lt / len, 0, 1));
      K.speedRad(g, W, H, W * 0.5, H * 0.46, t, '#d8a8ff', { n: 26, inner: 0.34, w: 2 });
      const c = camShake(R, push(cm(CAM.mid, { y: -70, z: 3.3, x: -2 }), lt / len, 0.22), 0.6);
      K.F(R, c, L, hp('thrust', { expr: { mood: 'grin' } }), { rim: JP.pink });
      K.sfx(g, 'ざわ…', W * 0.18, H * 0.24, { size: 26, col: '#f0e0ff', edge: JP.ink, rot: -0.2, t: lt });
      if (lt > 0.22) K.sfx(g, 'ざわ…', W * 0.84, H * 0.76, { size: 22, col: '#f0e0ff', edge: JP.ink, rot: 0.15, t: lt - 0.22 });
      S.pixCaption(g, W, H, 'AWAKENING', lt + 1, 99, { y: 0.12 });
    }],
    [0.95, (lt, len) => {                                  // the camera orbits him (front to back); cards and a die tumble
      K.flood(g, W, H, ['#0a0018', '#1a0434', '#2a0850']);
      K.speedDir(g, W, H, 0.05, t, '#5a2a90', { n: 22, w: 2 });
      const u = ease.inOutCubic(clamp(lt / len, 0, 1));
      const c = cm(CAM.mid, { y: -72, z: 3.0 + u * 0.4, r: 0.1 - u * 0.2 });
      K.F(R, c, L, hp('hold', { yaw: u * Math.PI, expr: { mood: 'smug' } }), { rim: JP.violet });
      for (let i = 0; i < 6; i++) { const uu = (lt / len) * 1.4 - i * 0.12; S.card(g, lerp(W * 1.1, -W * 0.1, uu), H * (0.2 + ((i * 37) % 60) / 100), 26 + (i % 3) * 6, uu * 6 + i, Math.cos(uu * 9 + i), i === 2 ? 'B' : 'A'); }
      S.die(g, lerp(-20, W * 0.7, lt / len), H * 0.7 - Math.sin(lt * 5) * 30, 30, lt * 7);
      S.bolt(g, W * 0.1, H * 0.1, W * 0.45, H * 0.6, t, JP.violet, { w: 2, seed: 2 });
    }],
    [1.45, (lt, len) => {                                  // the Joker: his black silhouette grinning behind the card, flames
      K.flood(g, W, H, ['#000000', '#0c0018', '#14002a'], W * 0.4, H * 0.4);
      S.flame(g, W * 0.3, H, W * 0.5, H * 0.7, t, '#8a3cff', '#e0b0ff', 6, 8);
      S.flame(g, W * 0.75, H, W * 0.4, H * 0.6, t + 1, '#30e080', '#c0ffd8', 7, 7);
      K.F(R, cm(CAM.bust, { x: 14, y: -84, z: 4.6, r: -0.08 }), L, hp('stand', { expr: { mouth: 'grin' }, head: { roll: -0.1 } }), { sil: '#06000c', eyeMode: 'slit' });
      const u = lt / len, k = 1 + u * 0.4;
      S.card(g, W * (0.66 - u * 0.1), H * 0.52, 70 * k, -0.3 + u * 0.4, Math.cos(u * 3.2), 'joker');
      S.glints(g, W, H, t, 5, { n: 6, col: '#ffffff', size: 10 });
    }],
    [1.85, (lt, len) => {                                  // over the shoulder: the bills fan in, a yellow flash
      K.flood(g, W, H, ['#0a0624', '#1e0e4a', '#3a1a7a'], W * 0.7, H * 0.5);
      streaks(g, W, H, t, '#8ab0ff');
      const c = push(cm(CAM.mid, { x: 6, y: -76, z: 3.4 }), lt / len, 0.1);
      K.F(R, c, L, hp('over', { view: 'back', expr: { mood: 'smug' } }), { rim: JP.gold });
      for (let i = 0; i < 9; i++) { const u = clamp(lt / len * 1.6 - i * 0.07, 0, 1), a = -0.9 + i * 0.22; S.bill(g, W * 0.86 + Math.cos(a) * -80 * ease.outBack(u), H * 0.66 + Math.sin(a) * 70 * ease.outBack(u), 26, a + Math.PI * 0.05, 1); }
      if (lt > len * 0.55 && lt < len * 0.55 + 0.06) flashF(R, '#fff080', 0.9);
    }],
    [tSub, (lt) => {                                       // his back: arms spread, head thrown back, green-gold fire, the line
      K.flood(g, W, H, ['#1a6a10', '#2a8a10', '#7ac828', '#c8ff40'], W / 2, H * 0.42);
      rays(g, W / 2, H * 0.42, t, '#fff060', 14, 1);
      S.flame(g, W * 0.5, H, W * 1.1, H * 0.9, t, JP.green, '#f0ff90', 8, 11);
      const c = camShake(R, { x: 0, y: -66 + lt * 4, z: 2.7 - lt * 0.25 }, 0.6);
      K.F(R, c, L, hp('spread', { view: 'back' }), { rim: '#f0ff90' });
      S.glints(g, W, H, t, 11, { n: 12, col: '#fff4a0', size: 12 });
      for (let i = 0; i < 5; i++) S.bill(g, ((i * 97 + lt * 160) % (W + 60)) - 30, H * (0.15 + i * 0.16), 12, lt * 3 + i, Math.cos(lt * 6 + i));
      sub(R, 0);
    }],
    [tFl, (lt) => K.impact(R, lt, (c) => K.F(R, cm(CAM.mid, { y: -76, z: 3.2 }), L, hp('spread', { expr: { mood: 'roar' } }), { sil: c }), { col: JP.green })],
    [tFl + 0.05, (lt) => {                                 // the gambler's grin: a black face, white slit eyes, a white crescent
      K.flood(g, W, H, ['#0a3a14', '#127a2a', '#2ab84a', '#9af060'], W / 2, H * 0.4);
      rays(g, W / 2, H * 0.4, t * 0.3, '#d8ff70', 18, 0.6);
      K.speedRad(g, W, H, W / 2, H * 0.4, t, lt < 0.2 ? '#ffffff' : '#0a3a14', { n: 22, inner: 0.5, w: 3 });
      const c = camShake(R, push({ x: 0, y: -91, z: 7.2 }, clamp(lt / 0.6, 0, 1), 0.08), lt < 0.15 ? 2 : 0);
      K.F(R, c, L, hp('stand', { expr: { mouth: 'grin' }, head: { roll: -0.06 } }), { sil: '#050308', silInk: JP.gold, eyeMode: 'slit' });
      S.glints(g, W, H, t, 13, { n: 7, col: '#ffe070', size: 16, rate: 2.2 });
      slam(R, JP.gold, '#5a3000', { y: 0.8 });
    }],
    [end, (lt) => aftermath(R, lt, JP.green, ['card', 'bill', 'card', '#ffe070'], 17)],
  ], R.dur);
} });

// ================================================================ SNIPER - TOTAL STAR ALIGNMENT: calm, inevitable
const SN = { gold: '#f2c24a', star: '#fff4c0', green: '#36e78c', night: '#05060c' };
registerScene('sniper.starAlignment', { keep: [], draw(R) {
  const { g, W, H, t } = R, L = lookOf(R);
  const tFace = 1.65, tEye = at(R, 'subtitle', 2.2, 1), tFl = at(R, 'flash', 2.9), tTi = at(R, 'title', 2.95), end = Math.min(R.dur - 0.2, tTi + 0.65);
  keep(...Object.values(SN));
  S.cut(t, [
    [0, (lt, len) => {                                     // a low angle in the dark: eyes shut, the gold beam slants down
      K.flood(g, W, H, ['#000000', '#020306', SN.night], W * 0.55, H * 0.4);
      beam(g, W, H, t, SN.gold, clamp(lt / 0.3, 0, 1));
      const c = S.camMove({ x: 4, y: -46, z: 2.3, r: 0.04 }, { x: 4, y: -52, z: 2.55, r: 0.02 }, lt / len, ease.outCubic);
      K.F(R, c, L, hp('hold', { view: '3q', expr: { brow: 'calm', mouth: 'line', eyes: 'closed' }, head: { pitch: 0.15 } }), { rim: SN.gold });
      S.star4(g, W * 0.64, H * 0.62, 8 + Math.sin(t * 9) * 3, SN.star, 1);
    }],
    [0.5, (lt, len) => {                                   // the constellation rises behind him; arms crossed, a small smile
      K.flood(g, W, H, ['#000000', '#03040a', '#080a18']);
      beam(g, W, H, t, SN.gold, 0.6);
      sigil(g, W / 2, H * (0.62 - 0.22 * ease.outCubic(lt / len)), H * 0.5, t, SN.gold, clamp(lt / 0.5, 0, 1));
      S.glints(g, W, H * 0.6, t, 21, { n: 14, col: SN.gold, size: 4, rate: 0.8 });
      const c = S.camMove({ x: 0, y: -62, z: 2.6 }, { x: 0, y: -56, z: 2.0 }, lt / len, ease.inOutCubic, t, 0.4);
      K.F(R, c, L, hp('cross', { expr: { brow: 'calm', mouth: lt > 0.4 ? 'smirk' : 'line', eyes: lt > 0.5 ? 'narrow' : 'closed' } }), { rim: SN.gold });
      sub(R, 0);
    }],
    [tFace, (lt, len) => {                                 // the calm face held under the beam, screen tone in the dark
      K.flood(g, W, H, ['#000000', SN.night]);
      sigil(g, W / 2, H * 0.4, H * 0.62, t, SN.gold, 0.45);
      g.fillStyle = SN.gold; g.beginPath(); g.moveTo(W * 0.14, 0); g.lineTo(W * 0.18, 0); g.lineTo(W * 0.42, H); g.lineTo(W * 0.38, H); g.fill();
      const c = push(cm(CAM.face, { y: -91, z: 8 }), lt / len, 0.1);
      K.F(R, c, L, hp('stand', { expr: { brow: 'calm', mouth: 'smirk', eyes: lt / len > 0.6 ? 'narrow' : 'closed' } }), { rim: SN.gold });
      K.halftone(g, 0, 0, W * 0.22, H, '#2a2414', 1); K.halftone(g, W * 0.78, 0, W * 0.22, H, '#2a2414', 1);
    }],
    [tEye, (lt, len) => {                                  // the eye: a star in the pupil, the gold reticle closing in
      g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
      eyeCU(R, { w: 0.86, sigil: 'star', col: SN.gold, open: ease.outCubic(lt / 0.25), glint: true });
      reticle(g, W / 2, H / 2, H * 0.42, t, SN.gold, lt / len);
      sub(R, 1);
    }],
    [tFl, (lt) => K.impact(R, lt, (c) => K.F(R, cm(CAM.full, { y: -55, z: 2.2 }), L, hp('point', { view: '3q' }), { sil: c }), { col: SN.gold, cy: H * 0.4 })],
    [tFl + 0.05, (lt) => {                                 // the sigil frames an empty court
      const c = S.camMove({ x: 0, y: -60, z: 1.2 }, { x: 0, y: -66, z: 1.05 }, lt / 0.6);
      S.arena(g, W, H, c, { led: SN.gold, dark: 0 });
      dim(g, W, H, 0.4);
      sigil(g, W / 2, H * 0.42, H * 0.7, t, SN.gold, 0.85);
      S.glints(g, W, H, t, 23, { n: 10, col: SN.star, size: 6 });
      slam(R, SN.gold, '#3a2600', { noSlam: true, y: 0.5 });
    }],
    [end, (lt) => aftermath(R, lt, SN.gold, [SN.gold, SN.star], 29)],
  ], R.dur);
} });

// ================================================================ LOCK - ONLY DEFENDER: grim, nothing passes
const LK = { violet: '#9a50ff', deep: '#5b28d7', magenta: '#e040fb', pink: '#ff60d0', lav: '#e2caff' };
registerScene('lock.onlyDefender', { keep: [], draw(R) {
  const { g, W, H, t } = R, L = lookOf(R);
  const tBlack = at(R, 'black', 2.1), tFl = at(R, 'flash', 2.45), end = R.dur - 0.45;
  keep(...Object.values(LK));
  S.cut(t, [
    [0, (lt, len) => {                                     // a low angle in the guard stance; grey smoke; the colour drains
      const c = S.camMove({ x: 0, y: -40, z: 2.3, r: 0.06 }, { x: 0, y: -44, z: 2.6, r: 0.02 }, lt / len);
      S.arena(g, W, H, c, { led: LK.violet });
      K.F(R, c, L, hp('guard', { expr: { mood: 'focus' } }), {});
      K.puffs(g, W, H, t, '#8a8a8a', { a: 0.8, y0: 0.78 });
      S.post(g, W, H, { mono: clamp(lt / len, 0, 1) });
    }],
    [0.55, (lt, len) => {                                  // monochrome: his black silhouette from behind, the grey figures
      K.flood(g, W, H, ['#2a2a2a', '#404040', '#5a5a5a']);
      const c = S.camMove({ x: -10, y: -62, z: 1.9 }, { x: 10, y: -64, z: 2.05 }, lt / len, ease.linear);
      S.withCam(g, W, H, c, () => {
        for (let i = -3; i <= 3; i++) if (i) hero(g, {}, hp(i % 2 ? 'stand' : 'guard', { view: '3q' }), { x: i * 30, y: 16 + Math.abs(i) * 4, s: 0.8, sil: mixHex('#8a8a8a', '#3a3a3a', Math.abs(i) / 4), face: i < 0 ? 1 : -1, t });
        hero(g, L, hp('power', { view: 'back' }), { sil: '#0a0a0a', t });
      });
      K.puffs(g, W, H, t, '#a8a8a8', { a: 0.7, y0: 0.8 });
    }],
    [1.3, (lt, len) => {                                   // he turns to face the camera, looming; chains wrap in
      K.flood(g, W, H, ['#101010', '#202020', '#3a3a3a']);
      const u = ease.inOutCubic(clamp(lt / (len * 0.6), 0, 1));
      const c = S.camMove({ x: 0, y: -66, z: 2.3 }, { x: 0, y: -74, z: 3.0 }, lt / len);
      K.F(R, c, monoLook(L), hp('loom', { yaw: Math.PI * (1 - u), expr: { brow: 'angry', mouth: 'grit', eyes: 'normal' } }), {});
      const k = ease.outCubic(clamp((lt - len * 0.4) / (len * 0.6), 0, 1));
      S.chain(g, 0, H * 0.9, W * k, H * 0.25, '#d0d0d0', 9, t * 40); S.chain(g, W, H * 0.85, W * (1 - k), H * 0.3, '#d0d0d0', 9, t * 40);
      if (u > 0.9) K.sfx(g, 'ゴゴゴ', W * 0.8, H * 0.2, { size: 24, col: '#e0e0e0', edge: '#000000', rot: 0.1 });
    }],
    [tBlack, (lt) => { g.fillStyle = '#000000'; g.fillRect(0, 0, W, H); if (lt > 0.12) S.star4(g, W * 0.55, H * 0.45, 30 * Math.sin(clamp((lt - 0.12) / 0.2, 0, 1) * Math.PI), LK.pink, 1); }],
    [tFl, (lt) => K.impact(R, lt, (c) => K.F(R, cm(CAM.full, { y: -55 }), L, hp('spread'), { sil: c }), { col: LK.violet })],
    [tFl + 0.05, (lt) => {                                 // the violet flood: flames, light bars, hex barriers, chains taut
      K.flood(g, W, H, ['#08001a', '#1a0640', '#2a0a5a', '#3e1478'], W / 2, H * 0.45);
      lightBars(g, W, H, t, LK.lav);
      const c = camShake(R, { x: 0, y: -60 - lt * 4, z: 2.45 + lt * 0.15, r: -0.05 }, lt < 0.2 ? 2 : 0.4);
      S.withCam(g, W, H, c, () => {
        S.flame(g, 0, 4, 120, 150, t, LK.magenta, '#ffd0ff', 9, 11);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t * 0.6; S.hex(g, Math.cos(a) * 62, -56 + Math.sin(a) * 30, 14, LK.lav, clamp((lt - i * 0.06) / 0.1, 0, 1), 0); }
        hero(g, L, hp('power', { expr: { mood: 'angry' } }), { glow: LK.pink, eyeMode: 'glow', rim: LK.pink, t });
      });
      S.bolt(g, W * 0.05, H * 0.2, W * 0.4, H * 0.5, t, LK.violet, { seed: 3 }); S.bolt(g, W * 0.95, H * 0.15, W * 0.62, H * 0.55, t, LK.magenta, { seed: 4 });
      S.chain(g, 0, H * 0.75, W * 0.4, H * 0.55, LK.lav, 8, t * 60); S.chain(g, W, H * 0.7, W * 0.6, H * 0.55, LK.lav, 8, t * 60);
      slam(R, LK.lav, LK.deep, { y: 0.82 });
    }],
    [end, (lt) => {                                        // the eye-slit cut-in: the pink eyes, then the court
      if (lt < 0.2) {
        K.eyeSlit(R, cm(CAM.face, { y: -92, z: 11 }), L, hp('stand', { expr: { mood: 'angry' } }), { hero: { glow: LK.pink, eyeMode: 'glow', rim: LK.pink }, bg: (gg) => K.flood(gg, W, H, ['#14002a', '#2a0a5a']), open: ease.outCubic(lt / 0.08) });
        return;
      }
      aftermath(R, lt - 0.2, LK.violet, [LK.lav, LK.magenta], 37);
    }],
  ], R.dur);
} });

// ================================================================ FLASH - I AM SPEED: cocky, faster than the eye
const FL = { gold: '#ffd23a', cyan: '#40c8f0', amber: '#f0a020', white: '#fffbe0' };
registerScene('flash.iAmSpeed', { keep: [], draw(R) {
  const { g, W, H, t } = R, L = lookOf(R), rf = R.fx.rf;
  keep(...Object.values(FL));
  const whips = R.all('whip').map((s) => s.at).sort((a, b) => a - b);
  const tStomp = at(R, 'black', 2.12), tEye = at(R, 'subtitle', 2.3), tTri = at(R, 'black', 2.8, 1), tTi = at(R, 'title', 2.88), end = R.dur - 0.14;
  const angles = [{ y: -44, z: 2.5, r: 0.18 }, { y: -52, z: 2.0, r: -0.12 }, { y: -30, z: 3.0, r: 0.25 }, { y: -58, z: 2.2, r: -0.2 }, { y: -38, z: 2.7, r: 0.1 }];
  const list = [
    [0, (lt, len) => {                                     // the face, smug; a spark at the cheek
      S.arena(g, W, H, { x: 0, y: -90, z: 7 }, { led: FL.cyan, dark: 0 });
      dim(g, W, H, 0.25);
      const c = push(cm(CAM.face, { y: -91, z: 7.4 }), lt / len, 0.1);
      K.F(R, c, L, hp('stand', { view: '3q', expr: { mood: 'smug' }, head: { yaw: -0.25 } }), { rim: FL.gold });
      if (lt > 0.15) S.bolt(g, W * 0.6, H * 0.5, W * 0.68, H * 0.42, t, FL.gold, { w: 1, branch: 0 });
    }],
    [0.45, (lt, len) => {                                  // the crouch before the dash, gold lightning off the body
      const c = S.camMove({ x: 0, y: -42, z: 2.3 }, { x: 0, y: -40, z: 2.6 }, lt / len);
      S.arena(g, W, H, c, { led: FL.cyan, dark: 0 });
      dim(g, W, H, 0.3);
      const P = hp('crouch', { view: '3q', expr: { mood: 'focus' } }); P.ball = { x: 14, y: -9 + Math.abs(Math.sin(lt * 9)) * -10, r: 1 };
      S.withCam(g, W, H, c, () => {
        hero(g, L, P, { rim: FL.gold, t });
        for (let i = 0; i < 3 + Math.floor(lt * 8); i++) { const a = i * 2.1 + t * 3; S.bolt(g, Math.cos(a) * 10, -40 + Math.sin(a) * 20, Math.cos(a) * 40, -40 + Math.sin(a) * 45, t + i, i % 3 ? FL.gold : FL.cyan, { w: 1.4, seed: i + 5, branch: 1 }); }
      });
    }],
  ];
  // the crossover burst: one cut per whip, Dutch angles, the low dribble, afterimage smears, directional speed lines
  whips.forEach((w, i) => list.push([w, (lt) => {
    const a = angles[i % angles.length], dir = i % 2 ? -1 : 1, c = camShake(R, { x: dir * -10 + lt * 30 * -dir, y: a.y, z: a.z, r: a.r }, 1.2);
    K.flood(g, W, H, ['#0a1020', '#14284a', '#1e3c6a']);
    K.speedDir(g, W, H, a.r + (dir > 0 ? 0 : Math.PI), t, FL.white, { n: 30, w: 2, seed: i });
    const P = hp('dribble', { view: '3q', expr: { mood: i % 2 ? 'smug' : 'focus' } });
    const ph = (i * 0.31 + lt) * 5.5, f = ph - Math.floor(ph), side = Math.floor(ph) % 2 ? -1 : 1;
    P.ball = { x: side * lerp(12, -12, f), y: lerp(-24, -4, Math.sin(f * Math.PI)), r: 1, spin: t * 9 };
    S.withCam(g, W, H, c, () => {
      if (!R.fx.rm) for (let k = 3; k >= 1; k--) hero(g, L, P, { x: -dir * k * 9, sil: [FL.cyan, FL.amber, FL.gold][k - 1], ball: false, t });
      arcs(g, 0, -40, 44, t, FL.gold);
      hero(g, L, P, { rim: FL.gold, face: dir, t });
    });
    S.glints(g, W, H, t, 40 + i, { n: 5, col: FL.gold, size: 9, rate: 3 });
    if (i === 1) K.sfx(g, 'シュッ', W * 0.78, H * 0.22, { size: 26, col: FL.gold, edge: '#2a1400', rot: -0.2, t: lt });
  }]));
  list.push(
    [tStomp, (lt) => {                                     // the stomp in the void: the landing, a fist on the floor, sparks
      g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
      const k = ease.outExpo(clamp(lt / 0.08, 0, 1));
      const c = camShake(R, { x: -6, y: -30, z: 3.0, r: -0.14 }, lt > 0.06 ? 2.4 : 0);
      S.withCam(g, W, H, c, () => {
        hero(g, L, blendP('stomp', 'land', k, { view: '3q' }), { rim: FL.gold, face: -1, t });
        if (lt > 0.05) fountain(g, -8, 0, lt - 0.05, FL.gold);
      });
      if (lt > 0.08 && lt < 0.14) flashF(R, '#fff2a0', 0.8);
      if (lt > 0.06) K.sfx(g, 'ドン', W * 0.74, H * 0.3, { size: 34, col: FL.gold, edge: '#000000', rot: 0.12, t: lt - 0.06 });
    }],
    [tEye, (lt) => {                                       // the eye: a bolt across the pupil, the line
      g.fillStyle = '#100a00'; g.fillRect(0, 0, W, H);
      eyeCU(R, { w: 0.84, sigil: 'bolt', col: FL.gold, gaze: -0.3 + lt * 0.4, brow: 'calm' });
      S.bolt(g, 0, H * 0.55, W, H * 0.45, t, FL.gold, { w: 2.4, seed: 9, branch: 3 });
      sub(R, 0);
    }],
    [tTri, () => { g.fillStyle = '#000000'; g.fillRect(0, 0, W, H); }],
    [tTi - 0.02, (lt) => {                                 // the afterimage triptych in a gold field
      K.flood(g, W, H, ['#c07a00', '#e0a020', '#ffd040', '#ffe680']);
      K.speedRad(g, W, H, W / 2, H / 2, t, '#ffffff', { n: 30, inner: 0.3, w: 3 });
      const k = ease.outCubic(clamp(lt / 0.18, 0, 1));
      S.withCam(g, W, H, { x: 0, y: -52, z: 1.8 }, () => {
        hero(g, L, hp('dribble', { view: '3q' }), { x: -84 * k, y: 4, s: 0.9, sil: FL.cyan, face: -1, t });
        hero(g, L, hp('crouch', { view: '3q' }), { x: 84 * k, y: 4, s: 0.9, sil: FL.amber, face: 1, t });
        hero(g, L, hp('point', { view: '3q', expr: { mood: 'smug' } }), { rim: '#ffffff', t });
      });
      slam(R, FL.gold, '#4a2a00', { y: 0.84 });
    }],
    [end, (lt) => aftermath(R, lt, FL.gold, [FL.gold, FL.cyan], 43)],
  );
  S.cut(t, list.sort((a, b) => a[0] - b[0]), R.dur);
  void rf;
} });
function blendP(a, b, u, extra = {}) { const A = hp(a, extra), B = hp(b, extra); return lerpPose(A, B, u); }
import { blend as lerpPose } from './hero.js';

// ================================================================ GIANT - NOTHING AGAINST ME: a wall, menace
const GI = { red: '#ff2a6a', crimson: '#c0103a', magenta: '#e0307a', pink: '#ff8ac0', dark: '#1a0410', eye: '#ff3050' };
registerScene('giant.nothingAgainstMe', { keep: [], draw(R) {
  const { g, W, H, t } = R, L = lookOf(R), rf = R.fx.rf;
  const tEye = at(R, 'subtitle', 1.45), tBlack = at(R, 'black', 2.0), tFl = at(R, 'flash', 2.07), tB2 = at(R, 'black', 2.95, 1), tTi = at(R, 'title', 3.02), end = R.dur - 0.16;
  keep(...Object.values(GI));
  S.cut(t, [
    [0, (lt, len) => {                                     // worm's-eye: he towers over the camera, eyes lit
      const c = S.camMove({ x: 0, y: -66, z: 2.15, r: 0.05 }, { x: 0, y: -72, z: 2.35, r: 0.02 }, lt / 0.42);
      if (lt < 0.42) {
        S.arena(g, W, H, { x: 0, y: -10, z: 1.4 }, { led: GI.red, dark: 0 });
        dim(g, W, H, 0.5);
        S.withCam(g, W, H, c, () => {
          g.save(); g.scale(1.1, 1.22);                      // (the low camera: he is taller than the frame)
          hero(g, L, hp('loom', { expr: { mood: 'cold' }, head: { pitch: 0.2 } }), { eyeMode: 'glow', glow: GI.eye, rim: GI.red, t });
          g.restore();
        });
        return;
      }
      // the landing: a fist on the floor, the floor cracking, the camera jolting
      const l2 = lt - 0.42, c2 = camShake(R, { x: 6, y: -24, z: 3.2, r: -0.06 }, l2 < 0.2 ? 3.4 : 0.5);
      S.arena(g, W, H, { ...c2, y: -20, z: 1.6 }, { led: GI.red, dark: 0 });
      dim(g, W, H, 0.45);
      S.withCam(g, W, H, c2, () => {
        floorCracks(g, -6, 0, l2 / 0.25, GI.red, 1);
        hero(g, L, hp('land', { view: '3q', expr: { mood: 'cold' } }), { eyeMode: 'glow', glow: GI.eye, rim: GI.red, face: -1, t });
      });
      if (l2 < 0.05) flashF(R, '#ffd0e0', 0.6);
      K.sfx(g, 'ズン', W * 0.22, H * 0.26, { size: 34, col: '#ffd0e0', edge: GI.dark, rot: -0.15, t: l2 });
      void len;
    }],
    [0.7, (lt, len) => {                                   // red eyes in the slit, three floods, a monochrome flash
      const i = Math.floor(lt / (len / 3)) % 3;
      const bgs = [[GI.crimson, '#6a0820'], ['#000000', '#1a0006'], ['#e8e8e8', '#9a9a9a']][i];
      K.eyeSlit(R, cm(CAM.face, { y: -92, z: 10 + i * 1.2, r: [0.06, -0.08, 0.03][i] }), L, hp('stand', { expr: { mood: 'cold' } }),
        { hero: { sil: '#0a0206', eyeMode: 'glow', glow: i === 2 ? '#ffffff' : GI.eye }, bg: (gg) => { K.flood(gg, W, H, bgs); if (i === 1) K.speedRad(gg, W, H, W / 2, H * 0.5, t, GI.red, { n: 16, inner: 0.4, w: 3 }); }, y0: 0.3 + i * 0.03, y1: 0.66 - i * 0.02 });
    }],
    [tEye, () => { g.fillStyle = '#0a0004'; g.fillRect(0, 0, W, H); eyeCU(R, { w: 0.86, sigil: 'slit', col: GI.eye, open: 0.62, brow: 'angry' }); sub(R, 0); }],
    [tBlack, () => { g.fillStyle = '#000000'; g.fillRect(0, 0, W, H); }],
    [tFl, (lt, len) => {                                   // the crushing hand: the ball squashed in his grip, the floor breaking
      K.flood(g, W, H, rf ? ['#1a0008', '#3a0818'] : ['#1a0008', '#6a1040', GI.magenta], W / 2, H * 0.55);
      if (lt < 0.07) K.impact(R, lt, null, { col: GI.red });
      const sq = ease.outCubic(clamp(lt / (len * 0.7), 0, 1));
      const c = camShake(R, { x: 0, y: 0, z: 1 }, 2.4 * (1 - lt / len));
      floorCracks(g, W / 2, H * 0.86, 0.5 + sq, '#ffb0d0', 2.2);
      g.save(); g.translate(c.sx || 0, c.sy || 0);
      bigHand(g, L, { x: W / 2, y: H * 0.36, s: 12, kind: 'spread', ball: 6.4, ballAt: 1.05, squash: sq, rim: GI.red, rot: Math.PI });
      g.restore();
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.5; S.bolt(g, W / 2 + Math.cos(a) * 80, H * 0.5 + Math.sin(a) * 70, W / 2 + Math.cos(a) * 150, H * 0.5 + Math.sin(a) * 120, t + i, GI.red, { w: 1.4, seed: i + 50, branch: 1 }); }
      K.speedRad(g, W, H, W / 2, H * 0.55, t, '#000000', { n: 16, inner: 0.55, w: 5 });
      K.sfx(g, 'メキッ', W * 0.8, H * 0.2, { size: 28, col: '#ffffff', edge: GI.dark, rot: 0.15, t: lt });
    }],
    [tB2, () => { g.fillStyle = '#000000'; g.fillRect(0, 0, W, H); }],
    [tTi - 0.02, (lt) => {                                 // the towering silhouette over the fallen
      K.flood(g, W, H, ['#200008', '#6a0820', GI.crimson], W / 2, H * 0.15);
      rays(g, W / 2, H * 0.15, t, GI.pink, 12, 0.5);
      S.withCam(g, W, H, { x: 0, y: -62, z: 1.35 + lt * 0.08 }, () => {
        for (const i of [-2, -1, 1, 2]) hero(g, {}, hp('fall', { view: '3q' }), { x: i * 58, y: 6 - Math.abs(i) * 4, s: 0.72, sil: '#4a2030', silInk: '#ff8ac0', face: i < 0 ? -1 : 1, t });
        g.save(); g.scale(1.45, 1.55); hero(g, L, hp('power', { expr: { mood: 'cold' } }), { sil: '#0c0006', eyeMode: 'glow', glow: GI.eye, t }); g.restore();
      });
      slam(R, '#ffd0e0', GI.crimson, { y: 0.84 });
    }],
    [end, (lt) => aftermath(R, lt, GI.red, [GI.pink, '#ffffff'], 47)],
  ], R.dur);
} });

// ================================================================ the template awakenings (EMPEROR, COPYCAT, PHANTOM)
// silence -> diagonal manga panels -> the eye -> flash + impact frame -> title -> caption (hold), then the court again
function awakeningScene(id, P, sig) {
  registerScene(`${id}.awakening`, { keep: [], draw(R) {
    const { g, W, H, t } = R, L = lookOf(R);
    const tM = at(R, 'manga', 0.45), tEye = at(R, 'panel', 1.15), tFl = at(R, 'flash', 1.7), tImp = at(R, 'impact', 1.85), tTi = at(R, 'title', 1.9), tCap = at(R, 'caption', 2.35);
    keep(P.col, P.light, P.flash);
    if (!full(R) && t > tTi) {                             // outside the hold: the caption over the court, light only
      aftermath(R, t - tCap, P.col, [P.light, '#ffffff'], 53);
      capt(R, P.col);
      return;
    }
    S.cut(t, [
      [0, (lt, len) => sig.open(R, L, lt, len)],
      [tM, (lt, len) => mangaPanels(R, L, lt, len, P, sig.moods)],
      [tEye, (lt, len) => sig.eye(R, L, lt, len)],
      [tFl, () => flashF(R, P.flash, 1)],
      [tImp, (lt) => K.impact(R, lt, (c) => sig.impact(R, L, c), { col: P.col })],
      [tTi + 0.06, (lt) => { sig.title(R, L, lt); slam(R, P.light, darker(P.col, 0.4), { y: 0.82 }); }],
      [tCap, (lt) => { sig.title(R, L, lt + (tCap - tTi)); slam(R, P.light, darker(P.col, 0.4), { y: 0.82 }); capt(R, P.col); }],
    ], R.dur);
  } });
}
// three diagonal manga panels slam in: the eyes, the mouth, the stance, black ink on paper with screen tone
function mangaPanels(R, L, lt, len, P, moods = ['angry', 'smug', 'cold']) {
  const { g, W, H, t } = R;
  const shot = (cam, pose, i) => (gg, w, h, l) => {
    gg.fillStyle = '#f2f0ea'; gg.fillRect(0, 0, w, h);
    K.halftone(gg, 0, 0, w, h, '#b8b4ac', 0);
    K.speedRad(gg, w, h, w * [0.25, 0.75, 0.5][i], h * [0.25, 0.25, 0.75][i], t + i, '#202020', { n: 18, inner: 0.22, w: 2, seed: i });
    K.F(R, cam, monoLook(L), pose, { glow: P.col, eyeMode: i === 0 ? 'glow' : undefined });
    void l;
  };
  K.split(R, [
    { pts: [[0, 0], [0.47, 0], [0.38, 0.5], [0, 0.53]], at: 0, from: [-1, 0], draw: shot({ x: 0, y: -92, z: 9, r: 0.08, sx: -W * 0.28, sy: -H * 0.24 }, hp('stand', { view: '3q', expr: { mood: moods[0] } }), 0) },
    { pts: [[0.5, 0], [1, 0], [1, 0.46], [0.41, 0.5]], at: len * 0.22, from: [1, 0], draw: shot({ x: 0, y: -88, z: 6, r: -0.06, sx: W * 0.24, sy: -H * 0.25 }, hp('stand', { view: '3q', expr: { mood: moods[1] }, head: { yaw: -0.5 } }), 1) },
    { pts: [[0, 0.56], [1, 0.5], [1, 1], [0, 1]], at: len * 0.44, from: [0, 1], draw: shot({ x: 0, y: -68, z: 1.9, r: 0.03, sy: H * 0.3 }, hp('cross', { expr: { mood: moods[2] } }), 2) },
  ], lt);
}
// draw, then grade the panel black-and-white with hard contrast (manga ink)
const EMP = { col: '#dc153a', light: '#fff1f2', flash: '#ff3151', gold: '#ffc951', blood: '#780d2d' };
awakeningScene('emperor', { ...EMP, moods: null }, {
  moods: ['cold', 'angry', 'cold'],
  open(R, L, lt, len) {                                  // silence: a still, grey king seen from behind as crimson creeps up
    const { g, W, H } = R;
    K.flood(g, W, H, ['#050505', '#101010', '#1a1a1a']);
    const c = push(cm(CAM.mid, { y: -70, z: 2.8 }), lt / len, 0.12);
    K.F(R, c, monoLook(L), hp('power', { view: 'back' }), {});
    keep(EMP.col); g.fillStyle = EMP.col; g.fillRect(0, Math.round(H * (1 - 0.4 * lt / len)), W, H);
  },
  eye(R, L, lt, len) {                                   // the slow imperial eye: a crown in the pupil, gold filigree
    const { g, W, H } = R;
    K.flood(g, W, H, ['#100004', '#3a0614', EMP.blood]);
    eyeCU(R, { w: 0.9, sigil: 'crown', col: '#ff3151', open: ease.inOutCubic(clamp(lt / (len * 0.8), 0, 1)), brow: 'calm' });
    filigree(g, W, H, R.t, EMP.gold, 1);
    sub(R, 0);
  },
  impact(R, L, c) { K.F(R, cm(CAM.mid, { y: -76, z: 3.0 }), L, hp('point', { view: 'front' }), { sil: c }); },
  title(R, L, lt) {                                      // arms crossed, the court kneeling round him on a red smear
    const { g, W, H, t } = R;
    K.flood(g, W, H, ['#2a0008', '#7a0a20', EMP.col], W / 2, H * 0.4);
    smear(g, W, H, t, '#ff3151');
    filigree(g, W, H, t, EMP.gold, 1);
    S.withCam(g, W, H, { x: 0, y: -62, z: 2.0 + lt * 0.05 }, () => {
      for (const i of [-2, -1, 1, 2]) hero(g, {}, hp('kneel', { view: '3q' }), { x: i * 44 + Math.sign(i) * 14, y: 18, s: 0.8, face: i < 0 ? 1 : -1, sil: '#1a0006', silInk: '#ff3151', t });
      hero(g, L, hp('cross', { expr: { mood: 'cold' } }), { glow: '#ff3151', eyeMode: 'glow', rim: EMP.gold, t });
    });
  },
});
const CC = { col: '#ffd34e', light: '#fffbea', flash: '#fff1a1', gold: '#ffd34e', others: ['#22e978', '#f2c24a', '#9a50ff', '#54d8f1', '#dc153a', '#ff2a6a'] };
awakeningScene('copycat', CC, {
  moods: ['smug', 'grin', 'focus'],
  open(R, L, lt, len) {                                  // he stares through the screen; a white cage over the eyes
    const { g, W, H } = R;
    S.arena(g, W, H, { x: 0, y: -90, z: 6 }, { led: CC.col });
    dim(g, W, H, 0.4);
    const c = push(cm(CAM.face, { y: -91, z: 8 }), lt / len, 0.1);
    K.F(R, c, L, hp('stand', { expr: { mood: 'smug' } }), { rim: CC.gold });
    cage(g, W, H, R.t);
  },
  eye(R, L, lt, len) {                                   // the mirror cracks; shards in every Style's colour; the gold eye
    const { g, W, H, t } = R;
    g.fillStyle = '#0c0a04'; g.fillRect(0, 0, W, H);
    const k = clamp(lt / (len * 0.5), 0, 1);
    if (k < 1) { K.F(R, cm(CAM.face, { y: -91, z: 8.4 }), L, hp('stand', { expr: { mood: 'grin' } }), { glow: CC.gold, eyeMode: 'glow' }); mirrorCracks(g, W, H, k); }
    else eyeCU(R, { w: 0.86, sigil: 'mirror', col: CC.gold, brow: 'smug' });
    shards(g, W, H, t, k, CC.others, L);
    if (k >= 1) S.bolt(g, W * 0.1, H * 0.2, W * 0.9, H * 0.8, t, CC.gold, { seed: 6 });
  },
  impact(R, L, c) { K.F(R, cm(CAM.mid, { y: -76, z: 3.0 }), L, hp('spread'), { sil: c }); },
  title(R, L, lt) {                                      // six reflections of him in the other Styles' colours; he looks back
    const { g, W, H, t } = R;
    K.flood(g, W, H, ['#0a0600', '#2a1c04', '#3a2a08'], W / 2, H * 0.45);
    rays(g, W / 2, H * 0.45, t, CC.gold, 16, 0.5);
    const poses = ['dribble', 'guard', 'shoot', 'point', 'power', 'crouch'];
    S.withCam(g, W, H, { x: 0, y: -55, z: 1.5 }, () => {
      CC.others.forEach((c, i) => { const a = (i / 6) * TAU + t * 0.8; hero(g, L, hp(poses[i], { view: '3q' }), { x: Math.cos(a) * 110, y: Math.sin(a) * 14, s: 0.7, sil: c, face: Math.cos(a) > 0 ? -1 : 1, t }); });
      hero(g, L, hp('over', { view: 'back', expr: { mood: 'grin' } }), { glow: CC.gold, eyeMode: 'glow', rim: CC.gold, t });
    });
    S.glints(g, W, H, t, 61, { n: 10, col: CC.light, size: 8 });
    void lt;
  },
});
const PH = { col: '#54d8f1', light: '#e6faff', flash: '#e6faff', ice: '#a7e8ff', deep: '#255b8c' };
awakeningScene('phantom', PH, {
  moods: ['cold', 'calm', 'cold'],
  open(R, L, lt, len) {                                  // the mist dome over the court; he bounces the ball, low
    const { g, W, H, t } = R;
    const c = S.camMove({ x: 0, y: -46, z: 2.0 }, { x: 0, y: -48, z: 2.2 }, lt / len, ease.linear);
    S.arena(g, W, H, c, { led: PH.col });
    dim(g, W, H, 0.4);
    const P = hp('dribble', { view: '3q', expr: { mood: 'cold' } }), f = (lt * 2.2) % 1;
    P.ball = { x: 16, y: lerp(-22, -4, Math.sin(f * Math.PI)), r: 1, spin: t * 6 };
    K.F(R, c, L, P, { rim: PH.ice });
    K.puffs(g, W, H, t, '#2a4a62', { a: 0.7, y0: 0.78, sp: 10 });
  },
  eye(R, L, lt, len) {                                   // the face dissolves into mist; an empty frame; one cyan eye
    const { g, W, H, t } = R;
    g.fillStyle = '#020810'; g.fillRect(0, 0, W, H);
    const k = clamp(lt / (len * 0.45), 0, 1);
    if (k < 1) {
      K.F(R, cm(CAM.face, { y: -91, z: 8 }), L, hp('stand', { expr: { mood: 'calm', eyes: 'closed' } }), { rim: PH.ice });
      dissolve(g, W, H, k, '#3a7a98', 71);
      K.puffs(g, W, H, t, '#16324a', { a: 0.4 + k * 0.4, y0: 0.74, sp: 10 });
    } else if (lt < len * 0.62) K.puffs(g, W, H, t, '#16324a', { a: 0.7, y0: 0.6, sp: 10 });
    else { eyeCU(R, { w: 0.5, dx: W * 0.08, sigil: 'ring', col: PH.col, skin: false, brow: false, open: ease.outCubic(clamp((lt - len * 0.62) / 0.15, 0, 1)) }); K.puffs(g, W, H, t, '#16324a', { a: 0.5, y0: 0.8, sp: 10 }); }
  },
  impact(R, L, c) { K.F(R, cm(CAM.full, { y: -50 }), L, hp('crouch', { view: '3q' }), { sil: c }); },
  title(R, L, lt) {                                      // an empty court in mist; only his outline and his eyes remain
    const { g, W, H, t } = R;
    const cam = { x: 0, y: -52, z: 1.5 };
    S.arena(g, W, H, cam, { led: PH.col });
    dim(g, W, H, 0.55);
    K.puffs(g, W, H, t, '#1e3a50', { a: 0.8, y0: 0.72, sp: 10 });
    S.withCam(g, W, H, cam, () => {
      const P = hp('guard', { expr: { mood: 'cold' } });
      g.save(); hero(g, L, P, { sil: '#0e2838', silInk: PH.ice, eyeMode: 'glow', glow: PH.col, t }); g.restore();
    });
    void lt;
  },
});

// ================================================================ drawing helpers for the scenes
function inkWash(g, W, H, t, seed, col, k) {
  const Rn = prng(seed);
  keep(col);
  g.fillStyle = col;
  for (let i = 0; i < 10; i++) {
    const x = Rn() * W, y = Rn() * H, r = (20 + Rn() * 60) * ease.outCubic(clamp(k * 1.5 - Rn() * 0.5, 0, 1));
    if (r <= 1) continue;
    g.beginPath(); for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU, rr = r * (0.7 + 0.3 * Math.sin(j * 3 + t * 2 + i)); g[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill();
  }
}
// sun rays: hard wedges, a solid colour (a is how many of them show)
function rays(g, cx, cy, t, col, n, a) {
  keep(col);
  g.fillStyle = col;
  for (let i = 0; i < n; i++) { if ((i * 7919) % 100 >= a * 100) continue; const an = (i / n) * TAU + t * 0.4, w = 0.08; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(an - w) * 900, cy + Math.sin(an - w) * 900); g.lineTo(cx + Math.cos(an + w) * 900, cy + Math.sin(an + w) * 900); g.fill(); }
}
// a slanting beam of light: hard bands (dithered edge), not a gradient
function beam(g, W, H, t, col, a) {
  if (a <= 0.05) return;
  keep(col, lighter(col, 0.5));
  const q = (x0, x1, x2, x3) => { g.beginPath(); g.moveTo(W * x0, 0); g.lineTo(W * x1, 0); g.lineTo(W * x2, H); g.lineTo(W * x3, H); g.closePath(); };
  g.save(); q(0.26, 0.44, 0.72, 0.4); g.clip(); veil(g, 0, 0, W, H, col, 0.35 * a); g.restore();
  g.save(); q(0.3, 0.4, 0.64, 0.46); g.clip(); veil(g, 0, 0, W, H, col, 0.6 * a); g.restore();
  g.fillStyle = lighter(col, 0.5); q(0.33, 0.36, 0.58, 0.53); g.fill();
  void t;
}
// the constellation sigil: rings, a star polygon, nodes joined by lines, filigree hooks
function sigil(g, cx, cy, r, t, col, a) {
  if (a <= 0.2) return;
  keep(col, '#fff4c0');
  g.save(); g.translate(cx, cy);
  g.strokeStyle = col; g.lineWidth = 1.4;
  for (const k of [0.95, 0.8, 0.42]) { g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.stroke(); }
  g.rotate(t * 0.15);
  const pts = []; for (let i = 0; i < 7; i++) { const an = (i / 7) * TAU - Math.PI / 2; pts.push([Math.cos(an) * r * 0.8, Math.sin(an) * r * 0.8]); }
  g.beginPath(); for (let i = 0; i < 7; i++) { const p = pts[(i * 3) % 7]; g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } g.closePath(); g.stroke();
  for (let i = 0; i < 28; i++) { const an = (i / 28) * TAU; g.beginPath(); g.moveTo(Math.cos(an) * r * 0.8, Math.sin(an) * r * 0.8); g.lineTo(Math.cos(an) * r * (i % 2 ? 0.86 : 0.9), Math.sin(an) * r * (i % 2 ? 0.86 : 0.9)); g.stroke(); }
  for (const p of pts) S.star4(g, p[0], p[1], 7 + Math.sin(t * 5 + p[0]) * 2, '#fff4c0', 1);
  for (let i = 0; i < 4; i++) { g.save(); g.rotate((i / 4) * TAU); g.beginPath(); g.arc(r * 0.6, 0, r * 0.14, Math.PI * 0.2, Math.PI * 1.6); g.stroke(); g.restore(); }
  g.restore();
}
function reticle(g, cx, cy, r, t, col, u) {
  g.save(); g.translate(cx, cy); g.rotate(-t * 0.3);
  g.strokeStyle = col; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, r * (1.3 - 0.3 * ease.outCubic(u)), 0, TAU); g.stroke();
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(r * 0.7, 0); g.lineTo(r * 1.25, 0); g.stroke(); }
  g.restore();
}
function streaks(g, W, H, t, col) {
  const Rn = prng(83);
  keep(col);
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const y0 = Rn() * H, a = 0.25 + Rn() * 0.3; g.strokeStyle = col; g.lineWidth = 1 + Rn() * 2; g.beginPath(); g.arc(W * (0.2 + Rn() * 0.6), y0 + H, H * (0.8 + Rn()), -Math.PI / 2 - a - t * 0.2, -Math.PI / 2 + a - t * 0.2); g.stroke(); }
  for (let i = 0; i < 16; i++) { const x = Math.round((Rn() * W + t * 30) % W), y = Math.round(Rn() * H); g.fillStyle = '#ffffff'; g.fillRect(x, y, 2, 2); }
}
function lightBars(g, W, H, t, col) {
  const Rn = prng(103 + Math.floor(t * 12));
  keep(col);
  for (let i = 0; i < 9; i++) { const x = Math.round(Rn() * W), w = Math.round(2 + Rn() * 6); veil(g, x, 0, w, H, col, 0.35 + Rn() * 0.4); }
}
function arcs(g, x, y, r, t, col) {
  g.strokeStyle = col; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const a0 = t * 9 + i * 2.1; g.lineWidth = 3 - i * 0.7; g.beginPath(); g.ellipse(x, y, r + i * 6, (r + i * 6) * 0.45, 0.2, a0, a0 + 1.4); g.stroke(); }
}
function fountain(g, x, y, lt, col) {
  const Rn = prng(113);
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI / 2 + (Rn() - 0.5) * 1.6, sp = 60 + Rn() * 120, tt = lt * (0.8 + Rn() * 0.4);
    const px = x + Math.cos(a) * sp * tt, py = y + Math.sin(a) * sp * tt + 160 * tt * tt;
    g.fillStyle = i % 3 ? col : '#ffffff'; g.fillRect(px - 1, py - 1, 2.4, 2.4 + Rn() * 3);
  }
  S.star4(g, x, y - 6, 26 * clamp(1 - lt * 3, 0, 1), '#ffffff', 1);
}
function floorCracks(g, x, y, k, col, s = 1) {
  if (k <= 0) return;
  const Rn = prng(127);
  keep(col);
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * Math.PI + (Rn() - 0.5) * 0.3, px = x, py = y;
    g.strokeStyle = S.OUT; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(px, py);
    const n = 5, len = (30 + Rn() * 50) * s * Math.min(1, k);
    for (let j = 0; j < n; j++) { a += (Rn() - 0.5) * 0.7; px += Math.cos(a) * len / n; py += Math.abs(Math.sin(a)) * len / n * 0.35; g.lineTo(px, py); }
    g.stroke(); g.strokeStyle = col; g.lineWidth = 1 * s; g.stroke();
  }
}
function filigree(g, W, H, t, col, a) {
  if (a < 0.3) return;
  keep(col);
  g.save(); g.strokeStyle = col; g.lineWidth = 1.5;
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
    g.save(); g.translate(cx, cy); g.scale(sx, sy);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(30 + i * 22, 30 + i * 6, 14 + i * 4, Math.PI * 0.9, Math.PI * 2.3 + Math.sin(t + i) * 0.1); g.stroke(); }
    g.beginPath(); g.moveTo(0, 12); g.lineTo(W * 0.3, 12); g.stroke(); g.beginPath(); g.moveTo(12, 0); g.lineTo(12, H * 0.3); g.stroke();
    S.star4(g, 12, 12, 6, col, 1);
    g.restore();
  }
  g.restore();
}
function smear(g, W, H, t, col) {
  const Rn = prng(131);
  keep(col);
  for (let i = 0; i < 7; i++) { const y = Math.round(Rn() * H), h = Math.round(6 + Rn() * 18); veil(g, -20 + Math.sin(t * 2 + i) * 20, y, W + 40, h, col, 0.4 + Rn() * 0.35); }
}
function cage(g, W, H, t) {
  g.fillStyle = '#ffffff';
  const y0 = Math.round(H * 0.34), y1 = Math.round(H * 0.56);
  g.fillRect(0, y0, W, 2); g.fillRect(0, y1, W, 2);
  for (let i = 0; i < 12; i++) { const x = Math.round((i / 12) * W + (t * 6) % (W / 12)); g.fillRect(x, y0, 2, y1 - y0); }
}
function mirrorCracks(g, W, H, k) {
  const Rn = prng(137), cx = W * 0.52, cy = H * 0.46;
  g.strokeStyle = '#ffffff'; g.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    let a = (i / 14) * TAU + Rn() * 0.3, x = cx, y = cy; const len = (40 + Rn() * W * 0.5) * k;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 4; j++) { a += (Rn() - 0.5) * 0.5; x += Math.cos(a) * len / 4; y += Math.sin(a) * len / 4; g.lineTo(x, y); }
    g.stroke();
  }
  if (k > 0.2) { g.beginPath(); g.arc(cx, cy, 30 * k, 0, TAU); g.stroke(); }
}
// mirror shards flying out, each tinted with another Style's colour and showing a sliver of his face
function shards(g, W, H, t, k, cols, L) {
  if (k < 1) return;
  keep(...cols);
  const Rn = prng(139);
  for (let i = 0; i < 12; i++) {
    const a = Rn() * TAU, sp = 40 + Rn() * 160, d = Math.min(1.2, (t * 0.9) % 1.2) * sp, x = W / 2 + Math.cos(a) * (W * 0.3 + d * 1.6), y = H / 2 + Math.sin(a) * (H * 0.36 + d), s = 14 + Rn() * 22, rot = t * (1 + Rn() * 3) + i;
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.moveTo(-s, -s * 0.4); g.lineTo(s * 0.6, -s); g.lineTo(s, s * 0.5); g.lineTo(-s * 0.3, s * 0.8); g.closePath();
    g.save(); g.clip();
    g.fillStyle = cols[i % cols.length]; g.fillRect(-s, -s, s * 2, s * 2);
    S.withCam(g, s * 2, s * 2, { x: 0, y: -92, z: 3.2 }, () => hero(g, L, hp('stand', { expr: { mood: 'smug' } }), { sil: darker(cols[i % cols.length], 0.55), t }));
    g.restore();
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.stroke();
    g.restore();
  }
}
// the figure breaks into cells from the top down; each cell lifts away as a mote of mist
function dissolve(g, W, H, k, col, seed, mote = '#a7e8ff') {
  const Rn = prng(seed), n = 1400;
  keep(col, mote);
  for (let i = 0; i < n; i++) {
    const x = Math.floor((Rn() * W) / 4) * 4, y = Math.floor((Rn() * H) / 4) * 4, th = Rn(), lim = k * (0.3 + (1 - y / H) * 1.1);
    if (th >= lim) continue;
    g.fillStyle = col; g.fillRect(x, y, 4, 4);
    const age = clamp((lim - th) * 3, 0, 1);
    if (age < 0.7) { g.fillStyle = mote; g.fillRect(Math.round(x + Math.sin(i) * 6 * age), Math.round(y - age * 30), 2, 2); }
  }
}

// ================================================================ JACKPOT - the slot (keeps the pixel machine; adds the arrival
// burst, a coin flipping past, and the result: a green-gold radial + green fire, or the red glitch and a warning sign)
registerScene('jackpot.slot', { keep: ['letterbox', 'dim', 'draw', 'draw:air', 'draw:world', 'draw:screen', 'flash', 'flood'], draw(R) {
  const { g, W, H, t } = R, ti = txt(R, 'title');
  const stop = ti ? ti.at - 0.05 : 1.9, win = !ti || /JACKPOT/i.test(ti.text || '');
  const p = R.toS(R.who, 12) || [W / 2, H * 0.4];
  keep(JP.mint, '#ffffff', '#3cff6a', '#ffd040', JP.green, '#f0ff90', '#ff2040', JP.gold, '#ff5060');
  if (t > 0.3 && t < 0.62) {                               // the machine arrives in a green-cyan burst
    const u = (t - 0.3) / 0.32;
    if (u < 0.7) K.speedRad(g, W, H, p[0], p[1], t, JP.mint, { n: 20, inner: 0.15 + u * 0.3, w: 3 });
    S.star4(g, p[0], p[1], 60 * (1 - u), '#ffffff', 1);
  }
  if (t > 0.55 && t < 1.15) { const u = (t - 0.55) / 0.6; S.coin(g, lerp(-20, W + 20, u), H * 0.7 - Math.sin(u * Math.PI) * H * 0.3, 16, Math.cos(u * 18)); }
  if (t >= stop) {
    const lt = t - stop;
    if (win) {
      if (!R.fx.rf || lt > 0.1) rays(g, p[0], p[1], t, lt < 0.5 ? '#3cff6a' : '#ffd040', 16, clamp(0.55 - lt * 0.2, 0.25, 0.55));
      K.burst(g, p[0], p[1], 20, 46 + Math.sin(t * 20) * 4, 12, '#ffd040', 5, t);
      S.flame(g, W / 2, H + 4, W * 1.1, H * 0.35 * clamp(lt / 0.3, 0, 1), t, JP.green, '#f0ff90', 9, 13);
      rain(g, W, H, t, 211, ['bill', 'coin', 'bill', '#fff4a0'], 16, 1);
      if (lt < 0.4) K.sfx(g, 'ジャラ', W * 0.2, H * 0.3, { size: 28, col: '#ffd040', edge: '#3a2000', rot: -0.2, t: lt });
    } else {
      glitch(g, W, H, t, '#ff2040', lt);
      if (lt > 0.25) warnSign(g, W / 2, H * 0.42, H * 0.22 * ease.outBack(clamp((lt - 0.25) / 0.15, 0, 1)), t);
    }
    if (ti) S.pixTitle(g, W, H, ti.text, { t: R.t - ti.at, dur: ti.dur, col: win ? JP.gold : '#ff5060', edge: win ? '#5a3000' : '#3a0008', rm: R.fx.rm, y: ti.y ?? 0.78 });
  }
} });
function glitch(g, W, H, t, col, lt) {
  const Rn = prng(223 + Math.floor(t * 15));
  for (let i = 0; i < 8; i++) { const y = Math.round(Rn() * H), h = Math.round(2 + Rn() * 10); veil(g, Rn() * -20, y, W * (0.4 + Rn() * 0.8), h, col, 0.35 + Rn() * 0.4); }
  try { g.fillStyle = col; g.font = '700 10px monospace'; g.textBaseline = 'top'; for (let i = 0; i < 10; i++) g.fillText(['25', '30', '?', '-10', '00'][(Rn() * 5) | 0], Math.round(Rn() * W), Math.round((Rn() * H + lt * 80) % H)); } catch { /* (no text) */ }
}
function warnSign(g, x, y, r, t) {
  if (r <= 1) return;
  g.save(); g.translate(x, y);
  const tri = (k) => { g.beginPath(); g.moveTo(0, -r * k); g.lineTo(r * k * 1.1, r * k * 0.8); g.lineTo(-r * k * 1.1, r * k * 0.8); g.closePath(); };
  g.fillStyle = S.OUT; tri(1.12); g.fill(); g.fillStyle = Math.floor(t * 8) % 2 ? '#ff2040' : '#ffd040'; tri(1); g.fill(); g.fillStyle = S.OUT; tri(0.72); g.fill();
  g.fillStyle = '#ff2040'; g.fillRect(-r * 0.08, -r * 0.4, r * 0.16, r * 0.62); g.fillRect(-r * 0.08, r * 0.34, r * 0.16, r * 0.16);
  g.restore();
}

// the arena layers each Style's cutscene uses, built in idle time once the page has a DOM
if (typeof document !== 'undefined' && document?.body && typeof requestIdleCallback === 'function') {
  requestIdleCallback(() => { try { S.warmArena([JP.teal, SN.gold, LK.violet, FL.cyan, GI.red, CC.col, PH.col]); } catch { /* (fine) */ } }, { timeout: 4000 });
}

export const SCENE_NAMES = ['jackpot.allIn', 'sniper.starAlignment', 'lock.onlyDefender', 'flash.iAmSpeed', 'giant.nothingAgainstMe', 'emperor.awakening', 'copycat.awakening', 'phantom.awakening', 'jackpot.slot', ...SCENE_NAMES3];
export { span, rgba, heroBall };
