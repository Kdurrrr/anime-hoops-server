// GOAT sounds (request 13 s.10): rhythm and confidence - crisp dribble pops, a quick light whoosh for the burst, a
// clean high swish, a warm gold chime for the sure shots, a hoof-like double thud and a bleat-free low horn swell for
// the charge (no animal sound), a soft yawn-like falling tone for the nap. All synthesized (fx/sfx.js helpers).
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the crossover: two fast dribble pops
  defineSfx('goat.cross', (s) => { s.osc('sine', 170, 90, 0.06, { gain: 0.3, attack: 0.002 }); s.osc('sine', 170, 90, 0.06, { gain: 0.25, attack: 0.002, at: 0.09 }); return 0.16; });
  // the burst: a light rising whoosh and a squeak
  defineSfx('goat.burst', (s) => { s.sweep(400, 2200, 0.22, { gain: 0.13, q: 1.4, attack: 0.01 }); s.osc('square', 2500, 3200, 0.05, { gain: 0.025, lp: 4200, at: 0.02 }); return 0.24; });
  // a knockdown: a dull body thud
  defineSfx('goat.knock', (s) => { s.osc('sine', 110, 45, 0.22, { gain: 0.5, attack: 0.002 }); s.noise(0.08, { type: 'lowpass', f0: 600, gain: 0.15 }); return 0.24; });
  // the euro steps: two squeaks
  defineSfx('goat.step', (s) => { s.osc('square', 2600, 3300, 0.045, { gain: 0.022, lp: 4200 }); return 0.06; });
  // the soft lob: an airy rising note
  defineSfx('goat.lob', (s) => { s.sweep(600, 1800, 0.25, { gain: 0.08, q: 2, attack: 0.02 }); s.bell(1319, 0.3, { gain: 0.03, index: 0.6, ratio: 2, at: 0.05 }); return 0.3; });
  // the charge: a gold pulse, then a low swelling horn tone with drumming footfalls
  defineSfx('goat.morph', (s) => { s.sweep(200, 900, 0.18, { gain: 0.14, q: 2, attack: 0.01 }); s.bell(523, 0.3, { gain: 0.05, index: 1.2, ratio: 1.5 }); return 0.3; });
  defineSfx('goat.charge', (s) => {
    s.osc('sawtooth', 70, 95, 0.8, { gain: 0.07, lp: 400, attack: 0.08 });
    for (let i = 0; i < 6; i++) s.osc('sine', 120, 60, 0.06, { gain: 0.25, attack: 0.002, at: i * 0.13 });
    return 0.85;
  });
  defineSfx('goat.ram', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1200, q: 1.5, gain: 0.5, attack: 0.0005 }); s.osc('sine', 140, 40, 0.3, { gain: 0.6, attack: 0.002 }); return 0.32; });
  defineSfx('goat.reform', (s) => { s.bell(1047, 0.4, { gain: 0.04, index: 0.8, ratio: 2 }); s.noise(0.15, { type: 'highpass', f0: 3000, gain: 0.03, attack: 0.01 }); return 0.4; });
  // the release: a crisp snap and the gold chime of a sure shot
  defineSfx('goat.release', (s) => { s.noise(0.015, { type: 'bandpass', f0: 2400, q: 3, gain: 0.3, attack: 0.0005 }); s.bell(1568, 0.5, { gain: 0.04, index: 0.9, ratio: 2, at: 0.02 }); return 0.5; });
  // the swish
  defineSfx('goat.swish', (s) => { s.noise(0.2, { type: 'bandpass', f0: 4200, f1: 2500, q: 1.2, gain: 0.09, attack: 0.01 }); return 0.22; });
  // the nap: a slow falling tone
  defineSfx('goat.nap', (s) => { s.osc('sine', 520, 260, 0.7, { gain: 0.06, attack: 0.05 }); return 0.72; });
  // Full Court Green: a rising charge, then a big bright release
  defineSfx('goat.charging', (s) => { s.sweep(200, 1600, 0.5, { gain: 0.1, q: 2.5, attack: 0.05 }); s.osc('sine', 80, 120, 0.5, { gain: 0.12, attack: 0.05 }); return 0.52; });
  defineSfx('goat.green', (s) => {
    s.noise(0.03, { type: 'bandpass', f0: 2000, q: 2, gain: 0.4, attack: 0.0005 });
    s.bell(1760, 0.8, { gain: 0.05, index: 1.1, ratio: 2, at: 0.02 });
    s.bell(2637, 0.7, { gain: 0.035, index: 0.9, ratio: 2, at: 0.08 });
    return 0.9;
  });
  // Chef's conversion: a quick upward sweep of bells
  defineSfx('goat.chef', (s) => { for (let i = 0; i < 4; i++) s.bell(1047 * (1 + i * 0.25), 0.35, { gain: 0.035, index: 0.7, ratio: 2, at: i * 0.05 }); return 0.5; });
  // a sure three counted: a warm chord
  defineSfx('goat.three', (s) => { s.bell(784, 0.7, { gain: 0.05, index: 0.8, ratio: 2 }); s.bell(988, 0.7, { gain: 0.04, index: 0.8, ratio: 2, at: 0.05 }); s.bell(1175, 0.7, { gain: 0.035, index: 0.8, ratio: 2, at: 0.1 }); return 0.8; });
  // Moon Shot: a low space hum
  defineSfx('goat.moon', (s) => { s.osc('sine', 55, 58, 1.4, { gain: 0.12, attack: 0.3 }); s.noise(1.2, { type: 'highpass', f0: 5000, gain: 0.015, attack: 0.4 }); return 1.4; });
  defineSfx('goat.whiff', (s) => { s.noise(0.12, { type: 'lowpass', f0: 700, gain: 0.06 }); return 0.14; });
}
