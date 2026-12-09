// ALIEN sounds (request 13 s.11): calm and unnatural - soft low dribble taps with a faint high shimmer, a glassy
// phase whoosh for the Shift, a deep sustained pressure tone for Dominance, a low resonant hum for The Reach and a
// crystalline tick when it blocks, a rising sci-fi tone for the Alley leap and a heavy thud with a bright ring for the
// Poster. No voices, no creature sounds. All synthesized (fx/sfx.js helpers).
// (q14 timbre family: THE THEREMIN - every lift, leap and field carries a wavering sine voice gliding between notes
// (short glides up and down round the pitch, a slow vibrato), over low craft hums; the thuds stay plain and heavy.)
import { defineSfx } from '../../fx/index.js';

// a theremin line: a sine sliding from f0 to f1 over dur, wavering (+-1.5 %) in short glides, a soft attack
const thm = (s, f0, f1, dur, o = {}) => {
  const n = Math.max(2, Math.round(dur / 0.07)), g = o.gain ?? 0.03, at = o.at || 0;
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n, w0 = i % 2 ? 1.015 : 0.985, w1 = i % 2 ? 0.985 : 1.015;
    s.osc('sine', (f0 + (f1 - f0) * u0) * w0, (f0 + (f1 - f0) * u1) * w1, dur / n + 0.02, { gain: g * (i === 0 ? 0.6 : 1), attack: i === 0 ? 0.04 : 0.008, at: at + u0 * dur });
  }
};

export function installSfx() {
  // the small dribble: a soft low tap with a shimmer
  defineSfx('alien.tap', (s) => { s.osc('sine', 140, 80, 0.07, { gain: 0.3, attack: 0.002 }); s.bell(2637, 0.15, { gain: 0.012, index: 0.5, ratio: 3, at: 0.01 }); return 0.16; });
  // the stun: a short glassy ping
  defineSfx('alien.stun', (s) => { s.bell(1760, 0.25, { gain: 0.03, index: 2.2, ratio: 1.41 }); s.osc('sine', 330, 220, 0.12, { gain: 0.08, attack: 0.003 }); return 0.26; });
  // the Shift: a phase whoosh, the air bent sideways
  defineSfx('alien.shift', (s) => { s.sweep(2400, 600, 0.22, { gain: 0.08, q: 3, attack: 0.005 }); thm(s, 880, 587, 0.2, { gain: 0.025, at: 0.02 }); return 0.26; });
  // he gets it back: a soft click up
  defineSfx('alien.recover', (s) => { s.osc('triangle', 880, 1320, 0.06, { gain: 0.05, attack: 0.003 }); thm(s, 1320, 1480, 0.14, { gain: 0.015, at: 0.02 }); return 0.16; });
  // Dominance: a deep pressure tone under a low rumble
  defineSfx('alien.press', (s) => { s.osc('sawtooth', 55, 48, 1.0, { gain: 0.07, lp: 260, attack: 0.08 }); s.osc('sine', 82, 78, 1.0, { gain: 0.16, attack: 0.06 }); return 1.05; });
  // the hops: two light squeaks
  defineSfx('alien.hop', (s) => { s.osc('square', 2400, 3100, 0.04, { gain: 0.02, lp: 4200 }); return 0.05; });
  // a finish: a fast rising whoosh
  defineSfx('alien.rise', (s) => { s.sweep(300, 2400, 0.25, { gain: 0.08, q: 1.6, attack: 0.01 }); thm(s, 440, 880, 0.28, { gain: 0.03 }); return 0.3; });
  // the dunk: a heavy rim slam with a bright ring
  defineSfx('alien.slam', (s) => { s.osc('sine', 90, 38, 0.32, { gain: 0.6, attack: 0.002 }); s.noise(0.06, { type: 'bandpass', f0: 1500, q: 1.4, gain: 0.3, attack: 0.0005 }); s.bell(1976, 0.5, { gain: 0.04, index: 1.4, ratio: 2.76, at: 0.02 }); return 0.55; });
  // The Reach: a low resonant hum (on), a soft fall (off), a crystalline tick (a block)
  defineSfx('alien.dome', (s) => { s.osc('sine', 62, 66, 1.2, { gain: 0.14, attack: 0.25 }); thm(s, 494, 587, 0.9, { gain: 0.022, at: 0.1 }); s.noise(0.8, { type: 'highpass', f0: 6000, gain: 0.01, attack: 0.3 }); return 1.25; });
  defineSfx('alien.domeOff', (s) => { s.osc('sine', 330, 120, 0.4, { gain: 0.05, attack: 0.02 }); return 0.42; });
  defineSfx('alien.reachBlock', (s) => { s.noise(0.02, { type: 'bandpass', f0: 3000, q: 3, gain: 0.3, attack: 0.0005 }); s.bell(2349, 0.4, { gain: 0.05, index: 2.5, ratio: 1.41, at: 0.005 }); s.osc('sine', 160, 70, 0.18, { gain: 0.2, attack: 0.002 }); return 0.42; });
  // the Alley leap: a rising sci-fi tone
  defineSfx('alien.leap', (s) => { thm(s, 330, 990, 0.6, { gain: 0.05 }); s.osc('sine', 110, 220, 0.6, { gain: 0.05, attack: 0.02 }); s.sweep(400, 3000, 0.5, { gain: 0.04, q: 2, attack: 0.03 }); return 0.62; });
  defineSfx('alien.pass', (s) => { s.sweep(1500, 3500, 0.12, { gain: 0.06, q: 2, attack: 0.005 }); return 0.14; });
  // the Poster: a drive whoosh, then the impact - a deep thud and a pulse through the floor
  defineSfx('alien.drive', (s) => { s.sweep(200, 1200, 0.4, { gain: 0.1, q: 1.4, attack: 0.02 }); return 0.42; });
  defineSfx('alien.quake', (s) => { s.osc('sine', 60, 28, 0.7, { gain: 0.6, attack: 0.002 }); s.noise(0.5, { type: 'lowpass', f0: 500, f1: 120, gain: 0.2, attack: 0.005 }); s.bell(1319, 0.7, { gain: 0.04, index: 1.8, ratio: 2.76, at: 0.03 }); return 0.75; });
  // the Awakening / the Zone: a slow shimmer swell
  defineSfx('alien.awaken', (s) => { s.osc('sine', 110, 116, 1.2, { gain: 0.12, attack: 0.3 }); thm(s, 523, 784, 0.5, { gain: 0.03, at: 0.15 }); thm(s, 784, 740, 0.5, { gain: 0.028, at: 0.65 }); return 1.3; });
  defineSfx('alien.zone', (s) => { s.sweep(300, 2000, 0.5, { gain: 0.06, q: 3, attack: 0.05 }); thm(s, 660, 880, 0.5, { gain: 0.028, at: 0.15 }); return 0.7; });
  defineSfx('alien.whiff', (s) => { s.noise(0.12, { type: 'lowpass', f0: 700, gain: 0.06 }); return 0.14; });
}
