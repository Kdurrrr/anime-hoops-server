// anim/buzzer.js - the buzzer beater (lead, directive 09 side request): a shot in the air as the clock runs out plays
// in slow motion with the camera on the ball, a punch-in on the release and on the rim, letterbox bars, a big clock,
// a heartbeat, and a title when it drops.
//
// Presentation only. The slow motion is a hooks.freeze factor (the page's own playback speed): the sim takes the same
// steps to the same result, it is only shown slower. Nothing here is read by the sim, and nothing is installed in
// Node. In a network game the playback speed is the client's own (docs/anime/MP-PLAN.md): it falls behind by the
// stretch and catches up after the final buzzer.
//
//   const bz = installBuzzer(anime)          anime = window.anime (?play=1: needs anime.playMatch)
//   bz.active() / bz.zooming() / bz.state()  for the HUD (hidden while the view is punched in) and the dev panel
//   createBuzzerLogic(cfg)                   the pure state machine (tests): step(dt, env) -> { slow, phase, ... }
//
// The trigger: the play match has a clock, and a shot is in the air while the match is 'ending' (released before
// 0:00, not judged yet) or 'live' with CFG.window seconds or less on the clock.
import * as camera from './camera.js';
import { fxSettings } from './util.js';
import { pixelText, PAL } from '../../render/pixelfont.js';
import { defineSfx, playSfx } from '../fx/sfx.js';

export const CFG = Object.freeze({
  window: 2.0,        // s of game clock: a shot released with this much or less left gets the treatment
  slowFlight: 0.36,   // playback speed while the ball flies
  slowDrop: 0.2,      // ... while it comes down on the rim
  dropMax: 2.2,       // s (real): the drop speed eases back toward the flight speed after this (a ball dancing on the rim)
  dropDist: 4.5,        // ft from the hoop (and falling) where the drop starts
  ease: 7,            // 1/s: how fast the playback speed moves to its target (real time)
  holdMade: 0.35,     // s (real) the drop speed holds after a make, before the ramp back
  titleMade: 1.9,     // s (real) the made title stays
  titleMiss: 0.9,
  releasePunch: 0.5,  // s (real) of the close-up on the shooter at the release
  maxReal: 10,        // s (real): a safety stop
  beat: 0.62,         // s (real) between heartbeats; faster in the drop
});

// (a ball carries x / y / z and vx / vy / vz; an athlete carries pos)
const bx = (b) => b.pos?.x ?? b.x ?? 0, by = (b) => b.pos?.y ?? b.y ?? 0;
const shotBall = (balls) => { for (const b of balls) if (!b.heldBy && b.shot && !b.shot.judged) return b; return null; };

// ---------------------------------------------------------------- the state machine (pure: no DOM, no camera)
// env: { match, balls, hoops, scored }   scored = a 'match:score' arrived since the last step
// phase: 'off' | 'flight' | 'drop' | 'made' | 'miss'
export function createBuzzerLogic(cfg = CFG) {
  const S = { phase: 'off', slow: 1, t: 0, tPhase: 0, ball: null, hoop: null, shooter: null, started: false, made: false, stake: null };
  const to = (ph) => { S.phase = ph; S.tPhase = 0; };
  const eligible = (m) => !!m && m.rules?.clock > 0 && !m.sudden && (m.state === 'ending' || (m.state === 'live' && m.clock <= cfg.window));
  const hoopFor = (b, hoops) => {
    let best = null, bd = Infinity;
    const px = bx(b) + (b.vel?.x ?? b.vx ?? 0) * 0.6, py = by(b) + (b.vel?.y ?? b.vy ?? 0) * 0.6;
    for (const h of hoops || []) { const d = Math.hypot(h.x - px, h.y - py); if (d < bd) { bd = d; best = h; } }
    return best;
  };
  // what the shot is worth to the game: 'win' | 'tie' | null
  const stakeOf = (m, shooter, ball) => {
    const t = shooter ? m.teamOf?.(shooter) : -1;
    if (!(t === 0 || t === 1)) return null;
    const gap = m.score[1 - t] - m.score[t];
    if (gap < 0) return null;
    const pts = ball.shot?.matchPts ?? ball.shot?.pts ?? null;
    if (gap === 0) return 'win';
    if (pts != null) return pts > gap ? 'win' : pts === gap ? 'tie' : null;
    return gap === 1 ? 'win' : gap <= 3 ? 'tie' : null;
  };
  function step(dt, env) {
    const m = env.match;
    S.started = false;
    if (S.phase === 'off') {
      const b = eligible(m) ? shotBall(env.balls) : null;
      if (!b) { S.slow = 1; return S; }
      S.ball = b; S.hoop = Number.isFinite(b.shot.hoop?.x) ? b.shot.hoop : hoopFor(b, env.hoops); S.shooter = b.shot.by || b.shot.shooter || b.lastHolder || null;
      S.stake = stakeOf(m, S.shooter, b); S.made = false; S.t = 0; S.started = true;
      to('flight');
    }
    S.t += dt; S.tPhase += dt;
    if (env.scored) S.made = true;
    let target = 1;
    if (S.phase === 'flight' || S.phase === 'drop') {
      const b = S.ball, live = b && !b.heldBy && b.shot && !b.shot.judged;
      if (S.made) to('made');
      else if (!live) to('miss');
      else if (!eligible(m) && m?.state !== 'ending') to('miss');          // (the match moved on: a block, a reset)
      else {
        if (S.phase === 'flight' && S.hoop && (b.vz ?? 0) < 0 && Math.hypot(bx(b) - S.hoop.x, by(b) - S.hoop.y) < cfg.dropDist) to('drop');
        target = S.phase === 'drop' ? (S.tPhase > cfg.dropMax ? cfg.slowFlight * 1.4 : cfg.slowDrop) : cfg.slowFlight;
      }
    }
    if (S.phase === 'made') { target = S.tPhase < cfg.holdMade ? cfg.slowDrop : 1; if (S.tPhase >= cfg.titleMade) to('off'); }
    else if (S.phase === 'miss') { if (S.made) to('made'); else { target = 1; if (S.tPhase >= cfg.titleMiss) to('off'); } }
    if (S.t > cfg.maxReal) to('off');
    if (S.phase === 'off') target = 1;
    S.slow += (target - S.slow) * Math.min(1, cfg.ease * dt);
    if (S.phase === 'off' && Math.abs(1 - S.slow) < 0.02) S.slow = 1;
    return S;
  }
  return { step, state: S, eligible };
}

// ---------------------------------------------------------------- sounds (synthesized; fx/sfx.js recipes)
defineSfx('buzzer.heart', (s) => {
  s.osc('sine', 78, 40, 0.16, { gain: 0.8 });
  s.osc('sine', 66, 36, 0.2, { gain: 0.6, at: 0.17 });
  s.noise(0.05, { type: 'lowpass', f0: 220, gain: 0.25 });
  return 0.4;
});
defineSfx('buzzer.horn', (s) => {
  s.osc('sawtooth', 233, 229, 0.95, { gain: 0.3, lp: 1800 });
  s.osc('square', 116, 115, 0.95, { gain: 0.22, lp: 900 });
  s.osc('sawtooth', 349, 345, 0.9, { gain: 0.14, lp: 2400 });
  return 1.0;
});
defineSfx('buzzer.made', (s) => {
  s.osc('sine', 130, 38, 0.5, { gain: 0.9 });
  s.noise(0.5, { type: 'bandpass', f0: 900, f1: 2600, q: 0.7, gain: 0.3, attack: 0.08 });     // the crowd coming up
  s.noise(1.4, { type: 'bandpass', f0: 1400, f1: 1900, q: 0.5, gain: 0.34, attack: 0.3, at: 0.15 });
  s.bell(1568, 0.9, { gain: 0.12, at: 0.05, index: 2 }); s.bell(2093, 0.8, { gain: 0.09, at: 0.11, index: 2 });
  return 1.7;
});
defineSfx('buzzer.miss', (s) => { s.osc('triangle', 220, 110, 0.45, { gain: 0.22 }); s.noise(0.5, { type: 'lowpass', f0: 500, gain: 0.12, attack: 0.1 }); return 0.6; });

// ---------------------------------------------------------------- the page side
export function installBuzzer(anime) {
  if (!anime || typeof document === 'undefined') return null;
  const H = anime.hooks, logic = createBuzzerLogic(CFG), S = logic.state;
  let scored = false, bars = 0, beatT = 0, horned = false, flash = 0, punched = null, enabled = true, titleT = 0;
  const off = anime.layer?.bus?.on?.('match:score', () => { scored = true; });
  // live proxies the camera can follow (camera.js reads x / y / z each frame)
  const ballPt = { get x() { return S.ball ? bx(S.ball) : 0; }, get y() { return S.ball ? by(S.ball) : 0; }, get z() { return S.ball?.z ?? 0; } };
  const rimPt = { get x() { return S.hoop?.x ?? 0; }, get y() { return S.hoop?.y ?? 0; }, z: 8.5 };
  const endCam = () => { camera.release(0.5); if (punched) { camera.punchOff(); punched = null; } };

  H.freeze.push((dt) => {
    if (!enabled) return 1;
    const m = anime.playMatch;
    const was = S.phase;
    logic.step(dt, { match: m, balls: anime.world.balls, hoops: anime.hoops, scored });
    scored = false;
    if (S.started) {
      beatT = 0; horned = false; titleT = 0;
      camera.focus(ballPt, { ease: 0.22, weight: 0.92 });
      if (S.shooter) { camera.punch(S.shooter, { k: 2, dur: CFG.releasePunch }); punched = 'release'; }
    }
    if (S.phase !== 'off') {
      if (punched === 'release' && S.tPhase > CFG.releasePunch && S.phase === 'flight') punched = null;
      if (S.phase === 'drop' && was !== 'drop') { camera.focus(rimPt, { ease: 0.3, weight: 0.95 }); camera.punch(rimPt, { k: 2 }); punched = 'rim'; }
      if (!horned && m && (m.state === 'ending' || m.clock <= 0)) { horned = true; playSfx('buzzer.horn', null, null, { v: 0.8 }); }
      if (S.phase === 'flight' || S.phase === 'drop') {
        beatT -= dt;
        if (beatT <= 0) { beatT = S.phase === 'drop' ? CFG.beat * 0.62 : CFG.beat; playSfx('buzzer.heart', null, null, { v: 0.9 }); }
      }
      if (S.phase === 'made' && was !== 'made') {
        flash = fxSettings().reducedFlash ? 0.35 : 1;
        playSfx('buzzer.made', null, null, { v: 1 });
        camera.impulse(0, 10); camera.impulse(7, -6);
      }
      if (S.phase === 'miss' && was !== 'miss') { playSfx('buzzer.miss', null, null, { v: 0.7 }); endCam(); }
      if (S.phase === 'made' && S.tPhase > CFG.holdMade + 0.25 && punched) endCam();
    } else if (was !== 'off') endCam();
    bars += ((S.phase === 'off' ? 0 : 1) - bars) * Math.min(1, 9 * dt);
    flash = Math.max(0, flash - dt * 2.6);
    if (S.phase === 'made' || S.phase === 'miss') titleT += dt;
    return S.slow;
  });

  // the overlay: after the punch-in, so it is never magnified
  const blit = (c, img, cx, y, k, a = 1) => {
    const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; c.globalAlpha = a;
    c.drawImage(img, Math.round(cx - img.width * k / 2), Math.round(y), img.width * k, img.height * k);
    c.globalAlpha = 1; c.imageSmoothingEnabled = sm;
  };
  H.post.push((c, W, Hh) => {
    if (bars < 0.01 && flash <= 0) return;
    const m = anime.playMatch, bh = Math.round(Hh * 0.115 * bars);
    // the edges go dark, the middle stays lit
    const g = c.createRadialGradient(W / 2, Hh / 2, Hh * 0.28, W / 2, Hh / 2, Hh * 0.82);
    g.addColorStop(0, 'rgba(6,8,20,0)'); g.addColorStop(1, `rgba(6,8,20,${0.62 * bars})`);
    c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    c.fillStyle = '#05060c'; c.fillRect(0, 0, W, bh); c.fillRect(0, Hh - bh, W, bh);
    if (m && S.phase !== 'off') {
      // the clock, beating with the heart
      const beat = S.phase === 'flight' || S.phase === 'drop' ? Math.max(0, beatT) / CFG.beat : 0, k = 3;
      const clk = Math.max(0, m.clock || 0).toFixed(1);
      blit(c, pixelText(clk, m.clock <= 0 ? PAL.stamp : PAL.fire, { bold: true }), W / 2, bh + 4 - Math.round(beat * 2), k);
      blit(c, pixelText(`${m.score[0]} - ${m.score[1]}`, PAL.white, { bold: true }), W / 2, bh + 4 + 11 * k, 1, 0.9);
      if ((S.phase === 'flight' || S.phase === 'drop') && S.stake && Math.floor(S.t * 5) % 2 === 0) {
        blit(c, pixelText(S.stake === 'win' ? 'FOR THE WIN' : 'FOR THE TIE', PAL.you, { bold: true }), W / 2, Hh - bh - 16, 1);
      }
      if (S.phase === 'made') {
        // the title slams in: big, then settles
        const u = Math.min(1, titleT / 0.16), kk = u < 1 ? 5 : 4, a = Math.min(1, (CFG.titleMade - S.tPhase) / 0.3);
        const img = pixelText('BUZZER BEATER!', PAL.fire, { bold: true });
        const fit = Math.max(1, Math.min(kk, Math.floor((W - 12) / img.width)));
        blit(c, img, W / 2 + (u < 1 ? 0 : Math.round(Math.sin(titleT * 60) * Math.max(0, 0.35 - titleT) * 6)), Hh / 2 - img.height * fit / 2, fit, a);
        if (S.stake === 'win') blit(c, pixelText('GAME!', PAL.you, { bold: true }), W / 2, Hh / 2 + img.height * fit / 2 + 3, 2, a);
      } else if (S.phase === 'miss') {
        blit(c, pixelText('NO GOOD', PAL.droop, { bold: true }), W / 2, Hh / 2 - 10, 2, Math.min(1, (CFG.titleMiss - S.tPhase) / 0.25));
      }
    }
    if (flash > 0) { c.fillStyle = `rgba(255,248,224,${0.85 * flash})`; c.fillRect(0, 0, W, Hh); }
  });

  const api = {
    active: () => S.phase !== 'off', zooming: () => S.phase !== 'off' && camera.camState().punching,
    state: () => ({ phase: S.phase, slow: S.slow, stake: S.stake, t: S.t }),
    set enabled(v) { enabled = !!v; if (!enabled) { S.phase = 'off'; S.slow = 1; endCam(); } }, get enabled() { return enabled; },
    dispose() { off?.(); },
  };
  anime.buzzer = api;
  return api;
}
