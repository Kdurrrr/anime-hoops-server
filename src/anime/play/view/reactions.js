// play/view/reactions.js - what the play events look and sound like (A8; directive 07 §8.6, §9.8, §10.3-10.4, §12.6,
// §14.11, §15, §16.4, §17.5, §29). Every handler runs from the view's frame hook (after the sim), on a snapshot taken
// when the event fired, and calls only fx/ and anim/ (visual poses, never gameplay poses; no hit-stop: a hit-stop
// freezes the sim clock). Each reaction is tagged with its level (levels.js) and sized by count(), which applies the
// level cap and the crowd factor.
import { ACT, EV, PROT_KIND } from '../contracts.js';
import { count, lv } from './levels.js';
import { COL, teamRamp } from './presets.js';
import { SHOT_RISE } from './poses.js';
import { PP, ballSide, runOf, phaseOf, angOf, fallVariant, onScreen } from './util.js';

const PI = Math.PI;
// A5's own events (shoot.js SHOOT_EV, finish.js FINISH_EV), by their string values so the view never loads those modules
export const A5_EV = Object.freeze({ DECIDE: 'play:shoot.decide', RELEASE: 'play:shoot.release', RIM: 'play:finish.rim' });
// a fade's drift, relative to the aim at the rim (shoot.js FADE_OFF)
const FADE_OFF = { back: PI, left: -PI / 2, right: PI / 2, forward: 0 };

export function createReactions(V) {
  const shooters = new Map();          // p -> { t0, fade, dir, released } while a shot runs (the fade read)
  const dunkers = new Map();           // p -> { t0, air, rimT } a dunk in progress (takeoff, rim, landing)
  const lastBlock = new Map();         // blocker -> sim time of the last block impact (EV.BLOCK and EV.LOOSE both report)
  let lastDunkRim = -9;

  const fx = () => V.fx(), anim = () => V.anim();
  const near = (x, y) => onScreen(V.view, x, y, 8);
  const posOf = (e, k = 'who') => e[`${k}At`] || (e[k]?.pos ? { x: e[k].pos.x, y: e[k].pos.y, z: e[k].z || 0 } : null);
  const pose = (p, name, dur, o) => { const A = anim(); if (!A || !p) return null; try { return A.pose(p, name, dur, o); } catch (err) { V.report(err, `pose ${name}`); return null; } };
  const involvesYou = (...ps) => { const y = V.you(); return !!y && ps.includes(y); };

  // ---------------------------------------------------------------- the evasive dribble (Level 1)
  function dribble(e) {
    const p = e.who; if (!p) return;
    const at = posOf(e); if (!at) return;
    const F = fx();
    if (e.phase === 'burst') {
      const ang = angOf(e.dir, p.facing ?? 0), s = ballSide(p);
      const lat = Math.sin(ang - (p.facing ?? 0));                 // + = to the athlete's right
      const kind = e.rel === 'back' ? 'back' : Math.abs(lat) < 0.38 ? 'fwd' : (lat > 0 ? 1 : -1) === s ? 'side' : 'cross';
      pose(p, 'play.burst', Math.max(0.2, (e.T || 0.45) - 0.05), { dir: ang, side: s, kind });
      V.stats.bursts++;
      if (!F || !near(at.x, at.y)) return;
      const L = lv('dribbleBurst');
      F.burst('play.streak', at.x, at.y, 0, { n: count('dribbleBurst', 4), dir: ang + PI, spread: 0.3 });
      if (L.ghosts > 0) {
        F.afterimage(p, COL.protectDim, { life: 0.24, alpha: 0.42, add: true });
        V.later(0.12, () => { if (V.alive(p)) fx()?.afterimage(p, COL.protectDim, { life: 0.2, alpha: 0.3, add: true }); });
      }
      V.sfx('play.burst', at.x, at.y, L.gain * 0.8);
    } else if (e.phase === 'plant') {
      if (!F || !near(at.x, at.y)) return;
      const ang = angOf(e.dir, p.facing ?? 0);
      F.burst('play.dust', at.x, at.y, 0, { n: count('dribblePlant', 4) });
      F.ring(at.x, at.y, 0, { kind: 'crescent', dir: ang, arc: 2.2, r0: 0.4, r1: 1.4, life: 0.22, w: 1, cols: ['#ffffff', COL.dust], layer: 'ground' });
    }
  }

  // ---------------------------------------------------------------- steals (§9.8)
  function stealTry(p) {
    const run = runOf(p, ACT.STEAL);
    const ang = Number.isFinite(run?.data?.ang) ? run.data.ang : p.facing ?? 0;
    const dur = (PP('steal.startup', p, 0.15) || 0.15) + (PP('steal.active', p, 0.2) || 0.2);
    pose(p, 'reachSteal', dur, { dir: ang });
    const F = fx();
    if (F && near(p.pos.x, p.pos.y)) F.burst('play.streak', p.pos.x + Math.cos(ang) * 0.8, p.pos.y + Math.sin(ang) * 0.8, 0, { n: count('stealTry', 2), dir: ang + PI, spread: 0.2, scale: 0.8 });
  }
  function steal(e) {
    const p = e.who, F = fx(), A = anim();
    V.stats.steals[e.result] = (V.stats.steals[e.result] || 0) + 1;
    if (e.result === 'steal') {
      const b = e.ballAt || posOf(e); if (!b) return;
      if (p) pose(p, 'play.secure', 0.25, {});
      if (e.target && A) { try { A.react.flinch(e.target, { dir: p ? Math.atan2(e.target.pos.y - p.pos.y, e.target.pos.x - p.pos.x) : 0 }); } catch (err) { V.report(err, 'flinch'); } }
      V.R.highlightBall(0.4);
      V.sfx('play.steal', b.x, b.y, lv('steal').gain);
      if (!F || !near(b.x, b.y)) return;
      F.impact({ x: b.x, y: b.y, z: b.z, dur: 0.06, flash: { r: 1.0 }, star: { r: 1.3 } });
      F.burst('play.spark', b.x, b.y, b.z, { n: count('steal', 7) });
      F.burst('play.chip', b.x, b.y, b.z, { n: count('steal', 5) });
      if (involvesYou(p, e.target)) V.impulse(Math.cos(angOf(e.dirTo, 0)) * 2, Math.sin(angOf(e.dirTo, 0)) * 2, 'steal');
    } else if (e.result === 'whiff' || e.result === 'refused') {
      // a reach that found nothing (or bounced off protection): the recovery shows an imbalance, no impact
      const run = runOf(p, ACT.STEAL), ang = Number.isFinite(run?.data?.ang) ? run.data.ang : p?.facing ?? 0;
      if (p && A) { try { A.react.stumble(p, e.result === 'whiff' ? 0.42 : 0.3, { dir: ang }); } catch (err) { V.report(err, 'stumble'); } }
      if (e.result === 'refused' && F && e.ballAt && near(e.ballAt.x, e.ballAt.y)) F.ring(e.ballAt.x, e.ballAt.y, e.ballAt.z, { kind: 'circle', r0: 0.3, r1: 1.0, life: 0.16, w: 1, cols: ['#ffffff', COL.iframe], layer: 'air' });
    } else if (e.result === 'deflect') {
      const b = e.ballAt || posOf(e); if (!b) return;
      V.sfx('play.block', b.x, b.y, 0.55);
      if (F && near(b.x, b.y)) F.burst('play.spark', b.x, b.y, b.z, { n: count('stealTry', 5) });
    }
    // 'ankle': the stealer was ankle-broken; EV.ANKLE draws it
  }
  function intercept(e) {
    const b = e.ballAt || posOf(e); if (!b) return;
    V.sfx('play.steal', b.x, b.y, lv('intercept').gain, 1.15);
    const F = fx(); if (!F || !near(b.x, b.y)) return;
    F.impact({ x: b.x, y: b.y, z: b.z, dur: 0.05, flash: { r: 0.9 } });
    F.burst('play.spark', b.x, b.y, b.z, { n: count('intercept', 6) });
  }

  // ---------------------------------------------------------------- ankle breaks (§10.3-10.4): localized, never screen-wide
  function ankle(e) {
    const p = e.who; if (!p) return;
    const at = posOf(e); if (!at) return;
    const F = fx(), A = anim();
    if (e.state === 'down') {
      V.stats.ankles++;
      const ang = e.by ? Math.atan2(at.y - e.by.pos.y, at.x - e.by.pos.x) : (p.facing ?? 0) + PI;
      const variant = fallVariant(p, ang);
      V.R.ankleOn(p, { until: V.now() + (e.dur || 2), variant, ang });
      V.sfx('play.ankle', at.x, at.y, lv('ankle').gain);
      if (!F || !near(at.x, at.y)) return;
      // the accent: a short localized impact frame (flash + a tiny inversion disc + a glint), no lines, no full frame
      F.impact({ x: at.x, y: at.y, z: 0.6, dur: 0.05, flash: { r: 1.1 }, invert: { r: 0.9 }, star: { r: 1.6 } });
      // the angular burst around the feet, thrown the way the body goes (wider for a backward fall)
      F.burst('play.shard', at.x, at.y, 0.2, { n: count('ankle', 7), dir: ang, spread: variant === 'back' ? 2.2 : variant === 'front' ? 1.2 : 1.6 });
      F.ring(at.x, at.y, 0, { kind: 'jagged', n: 7, r0: 0.3, r1: 1.6, life: 0.2, w: 1, cols: ['#ffffff', '#9fc4ff'], layer: 'ground' });
      // directional floor streaks: where the feet went
      for (let i = -1; i <= 1; i++) {
        const o = i * 0.45, nx = -Math.sin(ang) * o, ny = Math.cos(ang) * o;
        F.decal('streak', at.x + nx, at.y + ny, { r: 1.3 + (i === 0 ? 0.6 : 0), rot: ang + PI, col: '#e8e0d0', life: 0.7, alpha: 0.65, w: 1 });
      }
      // dissipating energy fragments while down
      const em = F.emitter('play.frag', p, 5, {});
      V.R.ankleEmitter(p, em);
      if (involvesYou(p, e.by)) V.impulse(Math.cos(ang) * 2, Math.sin(ang) * 1.5, 'ankle');
    } else if (e.state === 'up') {
      V.R.ankleOff(p);
      if (F && near(at.x, at.y)) F.burst('play.dust', at.x, at.y, 0, { n: count('land', 3) });
    } else if (e.state === 'resist') {
      if (A) { try { A.react.resist(p, { dir: e.by || null, dur: 0.5 }); } catch (err) { V.report(err, 'resist'); } }
      if (F && near(at.x, at.y)) F.ring(at.x, at.y, 0, { kind: 'circle', r0: 0.5, r1: 1.6, life: 0.25, w: 1, cols: ['#ffffff', '#a8a8b8'], layer: 'ground' });
    }
  }

  // ---------------------------------------------------------------- blocks (§14.11): the exact contact point
  function blockImpact(by, at, vel) {
    const t = V.now();
    if (by && t - (lastBlock.get(by) ?? -9) < 0.25) return;
    if (by) lastBlock.set(by, t);
    V.stats.blocks++;
    const F = fx(), A = anim();
    V.R.contactMark(at, 0.5);
    V.sfx('play.block', at.x, at.y, lv('block').gain);
    if (by) pose(by, 'play.swat', 0.35, { at: { x: at.x, y: at.y, z: at.z }, side: ballSide(by) });
    const victim = V.prevOwner?.();
    if (victim && victim !== by && A) { try { A.react.flinch(victim, { dir: by ? Math.atan2(victim.pos.y - by.pos.y, victim.pos.x - by.pos.x) : 0 }); } catch (err) { V.report(err, 'flinch'); } }
    if (!F || !near(at.x, at.y)) return;
    const ang = vel && (vel.vx || vel.vy) ? Math.atan2(vel.vy, vel.vx) : by ? Math.atan2(at.y - by.pos.y, at.x - by.pos.x) : 0;
    F.impact({ x: at.x, y: at.y, z: at.z, dur: 0.07, flash: { r: 1.4 }, star: { r: 1.9 }, ring: { r1: 2.2, w: 2 } });
    F.burst('play.shard', at.x, at.y, at.z, { n: count('block', 9), dir: ang, spread: 1.4 });
    F.ring(at.x, at.y, at.z, { kind: 'jagged', n: 8, r0: 0.3, r1: 1.8, life: 0.18, w: 2, cols: ['#ffffff', '#ffe6a0'], layer: 'air', squash: 1 });
    if (involvesYou(by, victim)) V.impulse(Math.cos(ang) * 3, Math.sin(ang) * 2, 'block');
  }

  // ---------------------------------------------------------------- shots, fakes, fades (§11-13, §12.6)
  function shotStart(p, args) {
    const f = args?.fade;
    shooters.set(p, { t0: V.now(), fade: !!f, dir: f ? fadeAng(p, f) : 0, released: false });
    pose(p, 'play.shotPrep', 0.9, { side: ballSide(p) });
  }
  function fakeStart(p) {
    // a shoot run turned into a fake: continue from where the prep already is (identical frames up to FAKE_TOP)
    const s = shooters.get(p), skip = s ? Math.min(SHOT_RISE, Math.max(0, V.now() - s.t0)) : 0;
    shooters.delete(p);
    pose(p, 'play.pumpFake', (PP('fake.dur', p, 0.3) || 0.3) + 0.25, { side: ballSide(p), skip });
    V.stats.fakes++;
  }
  // a fade's direction: an angle, a vector, or A5's 'back' | 'left' | 'right' | 'forward' (relative to the aim at the rim)
  function fadeAng(p, f) {
    if (typeof f !== 'string') return angOf(f, (p.facing ?? 0) + PI);
    const h = V.play.attackHoop?.(p);
    const aim = h ? Math.atan2(h.y - p.pos.y, h.x - p.pos.x) : p.facing ?? 0;
    return aim + (FADE_OFF[f] ?? PI);
  }
  function setFade(p, f) {
    const s = shooters.get(p); if (!s || !f) return;
    const was = s.fade; s.fade = true; s.dir = fadeAng(p, f);
    if (!was && s.released) pose(p, 'play.fade', 0.5, { dir: s.dir, side: ballSide(p) });
  }
  function readFade(p, s) {
    // the shot's own declaration first (A5), else the drift: moving away from the rim or sideways while shooting
    const run = runOf(p, ACT.SHOOT), d = run?.args?.fade || run?.data?.fade;
    if (d) { s.fade = true; s.dir = fadeAng(p, run?.data?.fadeDir || run?.args?.dir || d); return; }
    const v = p.vel, sp = v ? Math.hypot(v.x, v.y) : 0;
    if (sp < 3) return;
    const h = V.play.attackHoop?.(p);
    const toRim = h ? Math.atan2(h.y - p.pos.y, h.x - p.pos.x) : p.facing ?? 0;
    const va = Math.atan2(v.y, v.x), off = Math.abs(Math.atan2(Math.sin(va - toRim), Math.cos(va - toRim)));
    if (off > 1.2) { s.fade = true; s.dir = va; }
  }
  function release(p, e) {
    const s = shooters.get(p) || { t0: V.now(), fade: false, dir: 0 };
    if (!s.fade) readFade(p, s);
    s.released = true; shooters.set(p, s);
    const side = ballSide(p);
    if (s.fade) {
      pose(p, 'play.fade', 0.6, { dir: s.dir, side });
      V.stats.fades++;
      const F = fx();
      if (F && near(p.pos.x, p.pos.y)) {
        F.burst('play.streak', p.pos.x, p.pos.y, 0, { n: count('fade', 2), dir: s.dir + PI, spread: 0.2 });
        if (lv('fade').ghosts) F.afterimage(p, '#e8eef8', { life: 0.2, alpha: 0.3 });
      }
    } else if (!runOf(p, ACT.LAYUP) && !runOf(p, ACT.DUNK)) pose(p, 'play.release', 0.55, { side });
    V.R.trail(e.ball, 'shot', null);
  }

  // ---------------------------------------------------------------- finishes (§16.4, §17.5)
  function layupStart(p) {
    pose(p, 'play.layup', 0.6, { side: ballSide(p) });
    const F = fx(); if (!F || !near(p.pos.x, p.pos.y)) return;
    const v = p.vel, a = v && (v.x || v.y) ? Math.atan2(v.y, v.x) : p.facing ?? 0;
    F.burst('play.streak', p.pos.x, p.pos.y, 0, { n: count('layup', 2), dir: a + PI, spread: 0.25 });
  }
  function dunkStage(p, stage, poseOnly = false) {
    const d = dunkers.get(p) || { t0: V.now(), air: false, rimT: -9, takeoff: false };
    dunkers.set(p, d);
    const side = ballSide(p);
    if (stage === 'gather') { pose(p, 'play.dunk', 0.3, { side, stage }); return; }
    if (stage === 'rise') {
      pose(p, 'play.dunk', 0.6, { side, stage });
      if (d.takeoff) return;
      d.takeoff = true;
      const F = fx(); if (!F || !near(p.pos.x, p.pos.y)) return;
      const v = p.vel, a = v && (v.x || v.y) ? Math.atan2(v.y, v.x) : p.facing ?? 0;
      F.burst('play.puff', p.pos.x, p.pos.y, 0, { n: count('dunkTakeoff', 6) });
      F.ring(p.pos.x, p.pos.y, 0, { kind: 'ellipse', r0: 0.4, r1: 2.6, life: 0.3, w: 2, cols: ['#ffffff', COL.dust], layer: 'ground' });
      F.burst('play.streak', p.pos.x, p.pos.y, 0, { n: count('dunkTakeoff', 4), dir: a + PI, spread: 0.3 });
      V.later(0.1, () => { if (V.alive(p) && lv('dunkTakeoff').ghosts) fx()?.afterimage(p, '#ffe6b0', { life: 0.22, alpha: 0.35 }); });
      return;
    }
    // the rim frame
    pose(p, 'play.dunk', 0.35, { side, stage: 'finish' });
    if (!poseOnly) dunkRim(p, d);                 // A5's FINISH_EV.RIM is the slam itself (a blocked dunk never slams)
  }
  function dunkRim(p, d) {
    const t = V.now();
    if (d && t - d.rimT < 0.6) return;
    if (t - lastDunkRim < 0.3) return;
    if (d) d.rimT = t;
    lastDunkRim = t;
    V.stats.dunks++;
    const h = V.play.attackHoop?.(p) || nearestHoop(p.pos.x, p.pos.y);
    if (!h) return;
    const z = 10;
    V.sfx('play.dunk', h.x, h.y, lv('dunkRim').gain);
    const F = fx(); if (!F || !near(h.x, h.y)) return;
    F.impact({ x: h.x, y: h.y, z, dur: 0.06, flash: { r: 1.3 }, ring: { r1: 2.6, w: 2 } });
    F.ring(h.x, h.y, z, { kind: 'jagged', n: 9, r0: 0.6, r1: 2.8, life: 0.22, w: 2, cols: ['#ffffff', '#ffd08a'], layer: 'air', squash: 0.6 });
    F.burst('play.spark', h.x, h.y, z, { n: count('dunkRim', 8) });
    F.burst('play.net', h.x, h.y, z - 0.4, { n: count('dunkRim', 6) });
    // a controlled camera impulse: down, small, only when it's on screen
    V.impulse(0, 3, 'dunkRim');
  }
  function nearestHoop(x, y) {
    let best = null, bd = Infinity;
    for (const h of V.world.hoops || []) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h; } }
    return best;
  }
  function score(e) {
    const b = e.ballAt; if (!b) return;
    const p = e.who, h = nearestHoop(b.x, b.y);
    if (!h) return;
    const d = p && dunkers.get(p);
    if ((p && runOf(p, ACT.DUNK)) || (d && V.now() - d.t0 < 2.5) || e.kind === 'dunk') { dunkRim(p, d); return; }
    const F = fx(), on = near(h.x, h.y);
    if (e.rimHits > 0) {
      V.sfx('play.rim', h.x, h.y, lv('rimIn').gain);
      if (F && on) F.burst('play.spark', h.x, h.y, 10, { n: count('rimIn', 4) });
    } else {
      V.sfx('play.swish', h.x, h.y, lv('swish').gain);
      if (F && on) F.burst('play.net', h.x, h.y, 9.6, { n: count('swish', 5) });
    }
    if (F && on && (e.pts === 2 || e.pts === 3)) F.label(e.pts === 3 ? '+3' : '+2', h.x, h.y, 12, {});
  }

  // ---------------------------------------------------------------- passing (§15)
  function passRelease(p, e) {
    const to = e.to, ang = to?.pos ? Math.atan2(to.pos.y - p.pos.y, to.pos.x - p.pos.x) : p.facing ?? 0;
    pose(p, 'play.pass', 0.22, { dir: ang });
    V.R.trail(e.ball, 'pass', V.teamCol(p));
  }
  function catchBall(p, e) {
    const from = e.from, ang = from?.pos ? Math.atan2(from.pos.y - p.pos.y, from.pos.x - p.pos.x) : p.facing ?? 0;
    pose(p, 'play.catch', 0.18, { dir: ang });
    const F = fx(), b = e.ballAt || posOf(e);
    if (F && b && near(b.x, b.y)) F.ring(b.x, b.y, b.z || 4, { kind: 'circle', r0: 0.2, r1: 0.9, life: 0.16, w: 1, cols: ['#ffffff', V.teamCol(p) || '#ffffff'], layer: 'air', squash: 1 });
  }
  function possession(p) {
    V.R.flashOwner(p);
    const F = fx(); if (!F || !p?.pos || !near(p.pos.x, p.pos.y)) return;
    const col = V.teamCol(p) || '#ffffff';
    F.ring(p.pos.x, p.pos.y, 0, { kind: 'ellipse', r0: 0.5, r1: 2.4, life: 0.35, w: 2, cols: ['#ffffff', col], layer: 'ground' });
    F.burst('play.chip', p.pos.x, p.pos.y, 4, { n: count('possession', 4), ramp: teamRamp(col) });
  }

  // ---------------------------------------------------------------- the dispatcher
  function handle(type, e) {
    const p = e.who;
    switch (type) {
      case EV.ACT_START:
        if (!p) return;
        if (e.act === ACT.STEAL) stealTry(p);
        else if (e.act === ACT.SHOOT) shotStart(p, e.args);
        else if (e.act === ACT.PUMP_FAKE) fakeStart(p);
        else if (e.act === ACT.LAYUP) layupStart(p);
        else if (e.act === ACT.DUNK) dunkStage(p, 'gather');
        else if (e.act === ACT.JUMP && !p.ball) { pose(p, 'play.contest', (PP('jump.air', p, 0.7) || 0.7), {}); V.R.jumpCue(p); }
        return;
      case EV.ACT_PHASE:
        if (!p) return;
        if (e.act === ACT.DUNK) { if (/rise|jump|air|takeoff/.test(e.phase)) dunkStage(p, 'rise'); else if (/finish|rim|slam|dunk/.test(e.phase)) dunkStage(p, 'finish', true); }
        else if (e.act === ACT.SHOOT && /rise|release|jump|air/.test(e.phase)) { const s = shooters.get(p); if (s && !s.released) { readFade(p, s); if (s.fade) pose(p, 'play.fade', 0.7, { dir: s.dir, side: ballSide(p) }); } }
        else if (e.act === ACT.PUMP_FAKE && e.phase === 'root') V.R.rootOn(p);
        return;
      case EV.ACT_END:
        if (!p) return;
        if (e.act === ACT.SHOOT) { const s = shooters.get(p); if (s && !s.released && anim()?.currentPose(p) === 'play.shotPrep') anim().clearPose(p); shooters.delete(p); }
        else if (e.act === ACT.PUMP_FAKE) V.R.rootOff(p);
        else if (e.act === ACT.DUNK) { const d = dunkers.get(p); if (d) d.ending = true; }
        return;
      case EV.DRIBBLE: dribble(e); return;
      case EV.STEAL: steal(e); return;
      case EV.ANKLE: ankle(e); return;
      case EV.BLOCK: { const at = e.at || e.ballAt; if (at) blockImpact(p, at, e.vel || null); return; }
      case EV.LOOSE:
        if (e.why === 'block' && e.at) blockImpact(p, e.at, e.ballVel);
        else if (e.why === 'deflect' && e.at) { const F = fx(); V.sfx('play.block', e.at.x, e.at.y, 0.5); if (F && near(e.at.x, e.at.y)) F.burst('play.spark', e.at.x, e.at.y, e.at.z, { n: count('stealTry', 4) }); }
        return;
      case EV.FAKE: if (p && !runOf(p, ACT.PUMP_FAKE) && anim()?.currentPose(p) !== 'play.pumpFake') fakeStart(p); return;
      case EV.BALL_RELEASE:
        if (!p) return;
        if (e.kind === 'shot') release(p, e);
        else if (e.kind === 'pass') passRelease(p, e);
        return;
      case EV.BALL_SCORE: score(e); return;
      case A5_EV.DECIDE: if (p && e.as === 'shot' && e.fade) setFade(p, e.fade); return;
      case A5_EV.RELEASE: if (p && e.fade) setFade(p, e.fade); return;
      case A5_EV.RIM: if (p && e.ok) { const d = dunkers.get(p) || null; dunkRim(p, d); } return;
      case EV.TRANSFER: if (p && e.teamChange) { possession(p); V.stats.possessions++; } return;
      case EV.PASS_CATCH: if (p) catchBall(p, e); return;
      case EV.PASS_INTERCEPT: intercept(e); return;
      case EV.PASS_REQUEST:
        if (!p) return;
        if (e.state === 'on') { pose(p, 'play.request', Math.max(0.3, (e.until ?? V.now() + 1.2) - V.now()), { side: p.d?.hand === -1 ? -1 : 1 }); V.R.requestOn(p, e.until ?? V.now() + 1.2); }
        else { V.R.requestOff(p); if (anim()?.currentPose(p) === 'play.request') anim().clearPose(p); }
        return;
      case EV.HIGHLIGHT: V.R.highlight(p, e.target || null); return;
      case EV.PROT_OPEN: if (p) V.R.protectOn(p, e.cat, e.kind === PROT_KIND.DRIBBLE ? 'dribble' : 'iframe', e.t1 ?? V.now() + 0.5, e.source); return;
      case EV.PROT_CLOSE: if (p) V.R.protectOff(p, e.cat, e.source); return;
      default: break;
    }
  }

  // every frame: the dunker's landing (a puff when the feet come back down), stale entries cleaned
  function tick() {
    for (const [p, d] of dunkers) {
      if (!V.alive(p)) { dunkers.delete(p); continue; }
      if (!p.grounded || (p.z || 0) > 0.3) d.air = true;
      else if (d.air) {
        dunkers.delete(p);
        const F = fx(); if (F && near(p.pos.x, p.pos.y)) F.burst('play.puff', p.pos.x, p.pos.y, 0, { n: count('land', 5) });
      } else if (V.now() - d.t0 > 3) dunkers.delete(p);
    }
    for (const [p, s] of shooters) if (!V.alive(p) || V.now() - s.t0 > 3) shooters.delete(p);
  }
  function reset() { shooters.clear(); dunkers.clear(); lastBlock.clear(); lastDunkRim = -9; }
  return { handle, tick, reset, _state: { shooters, dunkers } };
}
