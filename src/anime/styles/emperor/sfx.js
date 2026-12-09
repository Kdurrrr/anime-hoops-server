// EMPEROR sounds (directive 08 s.5.2, s.11 "Emperor"): restrained and precise - a glassy eye cue before every
// decision, a low heartbeat under the Vision, dry sharp impacts, a pressure swell, one gold bell for a success. All
// synthesized here with the fx/sfx.js helpers: original sounds only. The cue names A09's templates ask for
// (emperor.awaken.*, emperor.ult.*) are defined here too.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the predictive eye: a short glassy ping with a soft breath under it
  defineSfx('emperor.eye', (s, o = {}) => {
    const g = o.v ?? 1;
    s.bell(1760, 0.35, { gain: 0.1 * g, index: 1.2 });
    s.osc('sine', 2640, 2200, 0.08, { gain: 0.05 * g, at: 0.01 });
    s.noise(0.12, { type: 'highpass', f0: 5000, gain: 0.04 * g });
    return 0.38;
  });
  // the low, decisive dribble: a tight bounce, close
  defineSfx('emperor.dribble', (s, o = {}) => { const g = o.v ?? 1; s.osc('sine', 150, 70, 0.09, { gain: 0.45 * g }); s.noise(0.03, { type: 'bandpass', f0: 1200, q: 1.4, gain: 0.25 * g }); return 0.12; });
  defineSfx('emperor.bounce', (s, o = {}) => { const g = o.v ?? 1; s.osc('sine', 170, 80, 0.08, { gain: 0.35 * g }); s.noise(0.02, { type: 'bandpass', f0: 1400, q: 1.2, gain: 0.18 * g }); return 0.1; });
  // the ankle break: a sharp crack and a sub drop (dry, no fire)
  defineSfx('emperor.break', (s, o = {}) => {
    const g = o.v ?? 1;
    s.noise(0.02, { type: 'highpass', f0: 3600, gain: 0.35 * g, attack: 0.0006 });
    s.osc('sine', 120, 38, 0.3, { gain: 0.5 * g, at: 0.005 });
    s.osc('square', 880, 440, 0.05, { gain: 0.05 * g, lp: 3000 });
    return 0.32;
  });
  // the feint: a soft displaced whoosh (the false route)
  defineSfx('emperor.feint', (s, o = {}) => { s.sweep(900, 400, 0.18, { gain: 0.14 * (o.v ?? 1), q: 1.4 }); return 0.2; });
  // the Drive / the slip: a fast close whoosh and a shoe bite
  defineSfx('emperor.drive', (s, o = {}) => {
    const g = o.v ?? 1, k = o.pitch ?? 1;
    s.sweep(500 * k, 2200 * k, 0.2, { gain: 0.2 * g, q: 1.1 });
    s.noise(0.025, { type: 'bandpass', f0: 2600 * k, q: 3, gain: 0.12 * g, at: 0.03 });
    return 0.22;
  });
  // the Fade's flash-step: a reversed swell into a snap
  defineSfx('emperor.flash', (s, o = {}) => {
    const g = o.v ?? 1;
    s.sweep(3000, 300, 0.14, { gain: 0.22 * g, q: 1 });
    s.noise(0.015, { type: 'highpass', f0: 4000, gain: 0.3 * g, at: 0.12, attack: 0.0005 });
    s.osc('sine', 90, 50, 0.18, { gain: 0.3 * g, at: 0.12 });
    return 0.32;
  });
  // the release: a clean flick
  defineSfx('emperor.release', (s, o = {}) => { s.osc('triangle', 660, 990, 0.06, { gain: 0.08 * (o.v ?? 1) }); s.noise(0.03, { type: 'bandpass', f0: 2400, q: 2, gain: 0.1 * (o.v ?? 1) }); return 0.08; });
  // the Ultimate Pass: a compressed pop, the ball cutting air
  defineSfx('emperor.pass', (s, o = {}) => {
    const g = o.v ?? 1;
    s.osc('sine', 200, 90, 0.08, { gain: 0.45 * g });
    s.noise(0.02, { type: 'bandpass', f0: 1800, q: 1.5, gain: 0.3 * g, attack: 0.0005 });
    s.sweep(1800, 600, 0.22, { gain: 0.12 * g, q: 1.6, at: 0.03 });
    return 0.26;
  });
  // a punishment / a stop: a dull reverse thud
  defineSfx('emperor.punish', (s, o = {}) => { const g = o.v ?? 1; s.osc('sine', 70, 140, 0.16, { gain: 0.45 * g }); s.noise(0.08, { type: 'lowpass', f0: 500, gain: 0.25 * g }); return 0.18; });
  // the Reach stance settling: a low held pressure
  defineSfx('emperor.stance', (s, o = {}) => { const g = o.v ?? 1; s.osc('sine', 55, 62, 0.5, { gain: 0.2 * g, attack: 0.08 }); s.bell(880, 0.3, { gain: 0.04 * g, index: 1 }); return 0.5; });
  // a catch / a steal: a palm on leather, then the crown's small bell
  defineSfx('emperor.catch', (s, o = {}) => {
    const g = o.v ?? 1;
    s.noise(0.03, { type: 'bandpass', f0: 1100, q: 0.9, gain: 0.5 * g, attack: 0.0005 });
    s.osc('sine', 130, 60, 0.12, { gain: 0.4 * g });
    s.bell(1318, 0.5, { gain: 0.06 * g, at: 0.05, index: 1.4 });
    return 0.55;
  });
  // the Defense sphere: a sealed hum and a ring closing
  defineSfx('emperor.sphere', (s, o = {}) => {
    const g = o.v ?? 1;
    s.osc('sine', 110, 98, 0.8, { gain: 0.18 * g, attack: 0.05 });
    s.metal(660, 0.5, { gain: 0.06 * g, at: 0.02 });
    s.sweep(2400, 900, 0.3, { gain: 0.08 * g, q: 2 });
    return 0.8;
  });
  // the gold success bell (rare)
  defineSfx('emperor.crown', (s, o = {}) => { const g = o.v ?? 1; s.bell(1568, 0.7, { gain: 0.08 * g, index: 2 }); s.bell(2349, 0.5, { gain: 0.05 * g, at: 0.04, index: 1.5 }); return 0.75; });
  // Emperor Vision: a low double heartbeat
  defineSfx('emperor.heartbeat', (s, o = {}) => { const g = o.v ?? 1; s.osc('sine', 60, 42, 0.12, { gain: 0.5 * g }); s.osc('sine', 56, 40, 0.1, { gain: 0.35 * g, at: 0.22 }); return 0.35; });
  defineSfx('emperor.dull', (s, o = {}) => { s.osc('triangle', 220, 180, 0.07, { gain: 0.08 * (o.v ?? 1) }); return 0.08; });

  // A09 template cues: the Awakening (KING OF THE COURT) and the ultimate (Emperor.)
  defineSfx('emperor.awaken.silence', (s) => { s.osc('sine', 48, 44, 0.45, { gain: 0.18, attack: 0.1 }); return 0.45; });
  defineSfx('emperor.awaken.build', (s) => { s.osc('sine', 60, 120, 0.7, { gain: 0.2, attack: 0.3 }); s.sweep(200, 1600, 0.7, { gain: 0.1, q: 1 }); return 0.7; });
  defineSfx('emperor.awaken.peak', (s) => { s.bell(1760, 0.6, { gain: 0.1, index: 1.4 }); s.osc('sine', 60, 42, 0.12, { gain: 0.45, at: 0.1 }); s.osc('sine', 56, 40, 0.1, { gain: 0.35, at: 0.32 }); return 0.7; });
  defineSfx('emperor.awaken.release', (s) => { s.noise(0.03, { type: 'highpass', f0: 3000, gain: 0.35, attack: 0.0005 }); s.osc('sine', 110, 30, 0.6, { gain: 0.6 }); s.bell(1318, 0.8, { gain: 0.08, at: 0.05, index: 2 }); return 0.8; });
  defineSfx('emperor.ult.lock', (s) => { s.bell(1760, 0.4, { gain: 0.1, index: 1.2 }); s.osc('sine', 50, 46, 0.5, { gain: 0.2 }); return 0.5; });
  for (const id of ['first', 'second', 'third']) defineSfx(`emperor.ult.${id}`, (s) => { s.sweep(500, 2400, 0.16, { gain: 0.18, q: 1.1 }); return 0.18; });
  defineSfx('emperor.ult.beat', (s) => { s.noise(0.02, { type: 'highpass', f0: 3600, gain: 0.3, attack: 0.0006 }); s.osc('sine', 120, 40, 0.24, { gain: 0.45 }); return 0.26; });
  defineSfx('emperor.ult.afterimage', (s) => { s.sweep(1200, 500, 0.15, { gain: 0.1, q: 1.4 }); return 0.16; });
  defineSfx('emperor.ult.shock', (s) => { s.osc('sine', 90, 40, 0.2, { gain: 0.4 }); return 0.2; });
  defineSfx('emperor.ult.scoop', (s) => { s.osc('triangle', 520, 880, 0.12, { gain: 0.08 }); s.noise(0.05, { type: 'bandpass', f0: 2000, q: 2, gain: 0.1 }); return 0.14; });
  defineSfx('emperor.ult.score', (s) => { s.noise(0.05, { type: 'bandpass', f0: 2600, q: 1.5, gain: 0.25 }); s.bell(1568, 0.8, { gain: 0.09, at: 0.04, index: 2 }); s.bell(2349, 0.6, { gain: 0.06, at: 0.1, index: 1.5 }); return 0.85; });
}
