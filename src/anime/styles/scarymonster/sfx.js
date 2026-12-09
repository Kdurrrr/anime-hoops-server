// SCARY MONSTER sounds (request 12 §16): cold and predatory - a dry tick-skip for the Time Skip, a hollow energy crack
// for the revolver, a low thump at the feet for the Leg Shot, a long whistling crack for Bullet Pressure, a low
// rumbling growl-like noise swell (synth noise, no voice) for the form, a time-stop chord that drops away and a
// rewinding swell for the restore. All synthesized here (fx/sfx.js helpers): original sounds only. fx.js plays them
// only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // Time Skip: a clock-like double tick and a dry whip of air
  defineSfx('scarymonster.skip', (s) => { s.osc('square', 2400, 2200, 0.02, { gain: 0.03, lp: 4000 }); s.osc('square', 1800, 1700, 0.02, { gain: 0.03, lp: 4000, at: 0.05 }); s.noise(0.1, { type: 'bandpass', f0: 1400, f1: 600, q: 1.6, gain: 0.08, at: 0.02 }); return 0.14; });
  defineSfx('scarymonster.flick', (s) => { s.noise(0.02, { type: 'highpass', f0: 2400, gain: 0.25, attack: 0.0005 }); s.osc('triangle', 520, 260, 0.06, { gain: 0.05 }); return 0.08; });
  // the energy revolver: a hollow crack and a thin high-speed whistle
  defineSfx('scarymonster.draw', (s) => { s.osc('sine', 300, 900, 0.1, { gain: 0.04 }); s.noise(0.03, { type: 'bandpass', f0: 3000, q: 3, gain: 0.05, at: 0.06 }); return 0.12; });
  defineSfx('scarymonster.shot', (s) => {
    s.noise(0.015, { type: 'lowpass', f0: 3200, gain: 0.55, attack: 0.0003 });
    s.osc('sine', 180, 50, 0.16, { gain: 0.22 });
    s.sweep(3200, 1200, 0.2, { gain: 0.05, q: 4, at: 0.01 });
    return 0.22;
  });
  defineSfx('scarymonster.catch', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1600, q: 2, gain: 0.3, attack: 0.0006 }); s.osc('sine', 600, 900, 0.08, { gain: 0.03 }); return 0.1; });
  // Leg Shot: a low thump at the feet, then a drag (the slow)
  defineSfx('scarymonster.thump', (s) => { s.osc('sine', 110, 45, 0.2, { gain: 0.26 }); s.noise(0.06, { type: 'lowpass', f0: 700, gain: 0.12, attack: 0.002 }); return 0.22; });
  defineSfx('scarymonster.slow', (s) => { s.osc('sawtooth', 220, 110, 0.5, { gain: 0.025, lp: 900 }); return 0.5; });
  // Bullet Pressure: the long whistle, the knock off the hands, a dull miss into a dribble
  defineSfx('scarymonster.whistle', (s) => { s.sweep(4000, 900, 0.35, { gain: 0.05, q: 5 }); return 0.36; });
  defineSfx('scarymonster.knock', (s) => { s.noise(0.025, { type: 'lowpass', f0: 3000, gain: 0.45, attack: 0.0004 }); s.osc('triangle', 380, 180, 0.08, { gain: 0.06 }); return 0.1; });
  defineSfx('scarymonster.deflect', (s) => { s.noise(0.04, { type: 'bandpass', f0: 900, q: 1.4, gain: 0.12, attack: 0.001 }); s.osc('triangle', 300, 220, 0.1, { gain: 0.03 }); return 0.12; });
  // the form: a low rumbling swell (noise, never a voice), the burst; the tail's floor taps
  defineSfx('scarymonster.growl', (s) => { s.noise(0.6, { type: 'lowpass', f0: 300, f1: 160, gain: 0.16, attack: 0.15 }); s.osc('sawtooth', 55, 48, 0.6, { gain: 0.04, lp: 400, attack: 0.15 }); return 0.65; });
  defineSfx('scarymonster.burst', (s) => {
    s.noise(0.02, { type: 'lowpass', f0: 2600, gain: 0.5, attack: 0.0005 });
    s.osc('sine', 90, 30, 0.6, { gain: 0.36 });
    s.noise(0.6, { type: 'lowpass', f0: 1100, f1: 140, gain: 0.14, at: 0.02 });
    return 0.7;
  });
  defineSfx('scarymonster.tap', (s) => { s.noise(0.015, { type: 'bandpass', f0: 2200, q: 2, gain: 0.08, attack: 0.0005 }); return 0.03; });
  defineSfx('scarymonster.steal', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1800, q: 2, gain: 0.3, attack: 0.0005 }); s.osc('sine', 400, 800, 0.1, { gain: 0.05 }); return 0.12; });
  // The World: a chord that freezes and drops away; the restore: a rising rewind
  defineSfx('scarymonster.world', (s) => {
    s.osc('sine', 220, 220, 0.5, { gain: 0.08, attack: 0.01 });
    s.osc('sine', 277, 277, 0.5, { gain: 0.06, attack: 0.01 });
    s.osc('sine', 330, 330, 0.5, { gain: 0.05, attack: 0.01 });
    s.osc('sine', 110, 40, 0.8, { gain: 0.25, at: 0.3 });
    s.noise(0.5, { type: 'lowpass', f0: 1600, f1: 120, gain: 0.08, at: 0.3 });
    return 1.1;
  });
  defineSfx('scarymonster.tock', (s) => { s.osc('square', 900, 880, 0.03, { gain: 0.02, lp: 2400 }); return 0.04; });
  defineSfx('scarymonster.restore', (s) => { s.sweep(300, 2400, 0.4, { gain: 0.06, q: 2 }); s.osc('sine', 60, 120, 0.4, { gain: 0.12 }); return 0.42; });
  // the Zone: a low pulse; a pickup: a sharp tick
  defineSfx('scarymonster.zone', (s) => { s.osc('sine', 80, 120, 0.3, { gain: 0.12 }); s.noise(0.2, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.32; });
  defineSfx('scarymonster.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 700, q: 1.5, gain: 0.08, attack: 0.01 }); return 0.12; });
}
