// GENIUS sounds (request 12 §22, §32 "scanning tones, timing feedback and geometric impacts"): clean, precise, quiet -
// a rising scan, short square ticks for the timing wheel, a glassy shield, a low compressed thump for the charged pass.
// All synthesized here (fx/sfx.js helpers): original sounds only, never a voice. fx.js plays them only at positions
// the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // reading: a soft rising scan, a lock-on tick pair
  defineSfx('genius.scan', (s) => { s.sweep(500, 2600, 0.22, { gain: 0.03, q: 8 }); s.osc('sine', 1320, 1320, 0.04, { gain: 0.015, at: 0.18 }); return 0.24; });
  defineSfx('genius.lock', (s) => { s.osc('square', 1760, 1760, 0.025, { gain: 0.03 }); s.osc('square', 2349, 2349, 0.025, { gain: 0.025, at: 0.05 }); return 0.08; });
  // Target Pass: the charge hum by level, the release (a compressed thump and an air cut), the knockback
  defineSfx('genius.charge', (s) => { s.osc('sine', 220, 330, 0.25, { gain: 0.035, attack: 0.04 }); s.osc('sine', 440, 660, 0.25, { gain: 0.02, attack: 0.04 }); return 0.26; });
  defineSfx('genius.release', (s) => { s.osc('sine', 110, 55, 0.2, { gain: 0.14 }); s.noise(0.07, { type: 'highpass', f0: 3600, gain: 0.12, attack: 0.0005 }); s.sweep(3000, 900, 0.1, { gain: 0.04, q: 4 }); return 0.22; });
  defineSfx('genius.knock', (s) => { s.osc('sine', 140, 60, 0.18, { gain: 0.12 }); s.noise(0.06, { type: 'bandpass', f0: 1600, q: 2, gain: 0.1, attack: 0.001 }); return 0.2; });
  // Lockdown Target: the wheel ticks, a hit, a miss
  defineSfx('genius.tick', (s) => { s.osc('square', 1046, 1046, 0.02, { gain: 0.02 }); s.noise(0.01, { type: 'highpass', f0: 6000, gain: 0.02 }); return 0.03; });
  defineSfx('genius.hit', (s) => { s.osc('sine', 1318, 1318, 0.08, { gain: 0.04 }); s.osc('sine', 1975, 1975, 0.1, { gain: 0.03, at: 0.03 }); return 0.13; });
  defineSfx('genius.fail', (s) => { s.osc('square', 330, 220, 0.14, { gain: 0.03 }); s.noise(0.05, { type: 'lowpass', f0: 900, gain: 0.04 }); return 0.15; });
  defineSfx('genius.grab', (s) => { s.osc('sine', 660, 990, 0.08, { gain: 0.05 }); s.noise(0.04, { type: 'bandpass', f0: 2400, q: 3, gain: 0.08, attack: 0.001 }); return 0.1; });
  // Slow IQ: the low ball skip, the stun, the dribbles back
  defineSfx('genius.skip', (s) => { s.noise(0.03, { type: 'bandpass', f0: 700, q: 3, gain: 0.12, attack: 0.001 }); s.osc('sine', 180, 140, 0.05, { gain: 0.05 }); return 0.06; });
  defineSfx('genius.stun', (s) => { s.osc('triangle', 880, 440, 0.12, { gain: 0.04 }); s.noise(0.04, { type: 'highpass', f0: 4000, gain: 0.05 }); return 0.13; });
  defineSfx('genius.restore', (s) => { for (let i = 0; i < 3; i++) s.osc('sine', 1046 + i * 262, 1046 + i * 262, 0.05, { gain: 0.025, at: i * 0.05 }); return 0.2; });
  // Screen: the shield forms (glassy), a contact (a bright edge and a pressure thump), it drops
  defineSfx('genius.shield', (s) => { s.osc('sine', 1568, 1568, 0.3, { gain: 0.025, attack: 0.05 }); s.osc('sine', 1576, 1576, 0.3, { gain: 0.02, attack: 0.05 }); s.sweep(400, 1800, 0.16, { gain: 0.02, q: 6 }); return 0.32; });
  defineSfx('genius.contact', (s) => { s.osc('sine', 120, 50, 0.22, { gain: 0.14 }); s.osc('square', 1760, 1760, 0.03, { gain: 0.03 }); s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.08, attack: 0.0005 }); return 0.24; });
  defineSfx('genius.drop', (s) => { s.sweep(1600, 300, 0.18, { gain: 0.025, q: 5 }); s.osc('sine', 392, 262, 0.18, { gain: 0.015 }); return 0.2; });
  // Disable: the grid unfolding, a lock on each opponent, the fade at the end
  defineSfx('genius.grid', (s) => { for (let i = 0; i < 6; i++) s.osc('sine', 660 + i * 132, 660 + i * 132, 0.06, { gain: 0.02, at: i * 0.05 }); s.osc('sine', 82, 82, 0.5, { gain: 0.06, attack: 0.08 }); return 0.52; });
  defineSfx('genius.off', (s) => { s.sweep(1400, 200, 0.4, { gain: 0.03, q: 4 }); s.osc('sine', 330, 165, 0.4, { gain: 0.02 }); return 0.42; });
  // Decline: the read, the pull, the run past
  defineSfx('genius.read', (s) => { s.sweep(800, 2400, 0.3, { gain: 0.025, q: 8 }); s.osc('sine', 1760, 1760, 0.03, { gain: 0.02, at: 0.25 }); return 0.32; });
  defineSfx('genius.pull', (s) => { s.sweep(300, 1500, 0.16, { gain: 0.05, q: 3 }); s.osc('sine', 140, 70, 0.2, { gain: 0.12, at: 0.1 }); s.noise(0.05, { type: 'highpass', f0: 4200, gain: 0.08, at: 0.1 }); return 0.3; });
  defineSfx('genius.dash', (s) => { s.sweep(4200, 900, 0.1, { gain: 0.06, q: 4 }); s.noise(0.04, { type: 'highpass', f0: 4200, gain: 0.07, attack: 0.0005 }); return 0.11; });
  // the Zone, a refused move
  defineSfx('genius.zone', (s) => { s.osc('sine', 330, 660, 0.4, { gain: 0.03, attack: 0.06 }); s.sweep(600, 2400, 0.3, { gain: 0.02, q: 8 }); return 0.42; });
  defineSfx('genius.fizzle', (s) => { s.noise(0.08, { type: 'lowpass', f0: 1200, f1: 400, gain: 0.04, attack: 0.002 }); s.osc('square', 220, 165, 0.06, { gain: 0.015 }); return 0.1; });
}
