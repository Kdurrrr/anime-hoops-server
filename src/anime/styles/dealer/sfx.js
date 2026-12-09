// DEALER sounds (request 12 §20): light and precise - card flicks and riffles, a soft elastic stretch and snap, a
// sly pass whisper, a high spinning whoosh, a two-note card reveal. All synthesized here (fx/sfx.js helpers):
// original sounds only, never a voice. fx.js plays them only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // cards: one flick, a riffle (the deck), a card that breaks on contact
  defineSfx('dealer.flick', (s) => { s.noise(0.03, { type: 'bandpass', f0: 4200, q: 3, gain: 0.18, attack: 0.0005 }); s.osc('triangle', 1760, 1320, 0.05, { gain: 0.03 }); return 0.06; });
  defineSfx('dealer.shuffle', (s) => { for (let i = 0; i < 6; i++) s.noise(0.018, { type: 'bandpass', f0: 3600 + i * 150, q: 4, gain: 0.1, attack: 0.0005, at: i * 0.035 }); s.osc('sine', 440, 440, 0.25, { gain: 0.015 }); return 0.26; });
  defineSfx('dealer.cardhit', (s) => { s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.25, attack: 0.0004 }); s.osc('triangle', 1320, 660, 0.12, { gain: 0.05 }); return 0.13; });
  // movement: the pull-back, a dash, the spin
  defineSfx('dealer.step', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1500, q: 2, gain: 0.08, attack: 0.001 }); s.osc('sine', 300, 220, 0.05, { gain: 0.03 }); return 0.06; });
  defineSfx('dealer.blink', (s) => { s.sweep(3000, 700, 0.14, { gain: 0.06, q: 3 }); s.osc('sine', 880, 1320, 0.06, { gain: 0.025 }); return 0.15; });
  defineSfx('dealer.spin', (s) => { s.sweep(400, 2200, 0.5, { gain: 0.05, q: 2 }); s.osc('sine', 220, 330, 0.5, { gain: 0.03, attack: 0.1 }); return 0.52; });
  defineSfx('dealer.release', (s) => { s.noise(0.04, { type: 'highpass', f0: 2600, gain: 0.12, attack: 0.001 }); s.osc('triangle', 990, 1480, 0.12, { gain: 0.04 }); return 0.14; });
  // the pass nobody saw
  defineSfx('dealer.pass', (s) => { s.sweep(1800, 4200, 0.08, { gain: 0.05, q: 5 }); s.noise(0.05, { type: 'highpass', f0: 4000, gain: 0.05, attack: 0.002 }); return 0.09; });
  // elastic: the stretch, the snap back
  defineSfx('dealer.stretch', (s) => { s.osc('sine', 180, 120, 0.35, { gain: 0.06 }); s.sweep(300, 900, 0.35, { gain: 0.03, q: 8 }); return 0.36; });
  defineSfx('dealer.snap', (s) => { s.osc('sine', 120, 520, 0.12, { gain: 0.08 }); s.noise(0.05, { type: 'bandpass', f0: 1800, q: 2, gain: 0.12, attack: 0.0005, at: 0.08 }); return 0.16; });
  // steals, stuns, a knockdown
  defineSfx('dealer.steal', (s) => { s.osc('triangle', 1320, 1760, 0.08, { gain: 0.04 }); s.noise(0.03, { type: 'highpass', f0: 3200, gain: 0.08, attack: 0.001 }); return 0.09; });
  defineSfx('dealer.stun', (s) => { s.noise(0.16, { type: 'highpass', f0: 3600, gain: 0.06, attack: 0.002 }); s.osc('triangle', 880, 740, 0.14, { gain: 0.03 }); return 0.18; });
  defineSfx('dealer.fall', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1500, gain: 0.25, attack: 0.0005 }); s.osc('sine', 110, 50, 0.25, { gain: 0.2 }); return 0.27; });
  // the Zone: the reveal, the two cards
  defineSfx('dealer.reveal', (s) => { s.noise(0.02, { type: 'bandpass', f0: 4000, q: 3, gain: 0.12, attack: 0.0005 }); s.osc('triangle', 660, 990, 0.18, { gain: 0.04, at: 0.03 }); return 0.22; });
  defineSfx('dealer.ace', (s) => { s.osc('sine', 660, 660, 0.4, { gain: 0.05 }); s.osc('sine', 990, 990, 0.4, { gain: 0.035, at: 0.05 }); return 0.45; });
  defineSfx('dealer.joker', (s) => { s.osc('sine', 330, 311, 0.45, { gain: 0.05 }); s.osc('sine', 466, 440, 0.45, { gain: 0.03, at: 0.04 }); return 0.5; });
  defineSfx('dealer.fizzle', (s) => { s.osc('sine', 330, 220, 0.12, { gain: 0.03 }); s.noise(0.05, { type: 'lowpass', f0: 900, gain: 0.03, attack: 0.002 }); return 0.13; });
}
