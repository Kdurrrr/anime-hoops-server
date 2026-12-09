// HONORED ONE sounds (request 11 §29: "attraction tones, repulsion impacts, concentrated Purple release"): a falling
// inward hum for Blue (pulls), a hard compressed thump for Red (pushes), a rising two-tone merge and a dense release
// for Purple; a light curved whistle for the Lapse Shot; the domain's low pad. All synthesized here (fx/sfx.js helpers):
// original sounds only; the loud ones are layered, never pushed in gain.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('honoredone.blue', (s) => { s.osc('sine', 880, 220, 0.5, { gain: 0.05, attack: 0.05 }); s.osc('sine', 1320, 330, 0.5, { gain: 0.025, attack: 0.08 }); s.noise(0.45, { type: 'bandpass', f0: 3000, f1: 600, q: 2, gain: 0.03, attack: 0.05 }); return 0.5; });
  defineSfx('honoredone.red', (s) => { s.osc('sine', 140, 55, 0.25, { gain: 0.26 }); s.noise(0.12, { type: 'lowpass', f0: 1400, gain: 0.12, attack: 0.002 }); s.osc('square', 220, 110, 0.08, { gain: 0.03, lp: 1200 }); return 0.26; });
  defineSfx('honoredone.merge', (s) => { s.osc('sine', 330, 660, 0.4, { gain: 0.04, attack: 0.1 }); s.osc('sine', 494, 988, 0.4, { gain: 0.035, attack: 0.1 }); s.noise(0.4, { type: 'bandpass', f0: 800, f1: 3200, q: 1.5, gain: 0.04, attack: 0.2 }); return 0.42; });
  defineSfx('honoredone.purple', (s) => { s.osc('sine', 90, 30, 0.7, { gain: 0.34 }); s.osc('sawtooth', 180, 90, 0.4, { gain: 0.03, lp: 900 }); s.noise(0.3, { type: 'lowpass', f0: 1000, gain: 0.18, attack: 0.002 }); s.bell(1174, 0.5, { gain: 0.03, index: 2.2 }); return 0.72; });
  defineSfx('honoredone.whistle', (s) => { s.osc('sine', 900, 1500, 0.35, { gain: 0.035, attack: 0.03 }); s.osc('sine', 1350, 2250, 0.35, { gain: 0.015, attack: 0.05 }); return 0.36; });
  defineSfx('honoredone.step', (s) => { s.osc('sine', 260, 120, 0.07, { gain: 0.1 }); s.noise(0.05, { type: 'highpass', f0: 2500, gain: 0.04, attack: 0.002 }); return 0.08; });
  defineSfx('honoredone.domain', (s) => { s.osc('sine', 55, 52, 1.2, { gain: 0.08, attack: 0.3 }); s.osc('sine', 110, 104, 1.2, { gain: 0.04, attack: 0.4 }); s.bell(1760, 0.9, { gain: 0.02, index: 3 }); return 1.2; });
  defineSfx('honoredone.slam', (s) => { s.osc('sine', 75, 26, 0.8, { gain: 0.38 }); s.noise(0.4, { type: 'lowpass', f0: 900, gain: 0.22, attack: 0.002 }); s.bell(988, 0.6, { gain: 0.03, index: 2.6 }); return 0.82; });
  defineSfx('honoredone.ripple', (s) => { s.bell(2093, 0.2, { gain: 0.025, index: 1.5 }); s.osc('sine', 1600, 1200, 0.12, { gain: 0.02 }); return 0.22; });
}
