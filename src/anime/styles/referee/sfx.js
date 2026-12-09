// REFEREE sounds (request 13 s.14): a pea whistle (two close sine partials with a fast trill - original synthesis, no
// recording), a book's pages and its slap on the floor, a wooden bench knock, the sphere's thin hum, a heavy monochrome
// slam, the Technical's short whistle and low buzz. (q14 s.21 timbre family: THE GYM AND THE CALL - the pea whistle,
// sleeve snaps, shutter clicks on the cuts, soles on hardwood, the scorer's table horn.) All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

// a pea whistle: two partials ~3 kHz trilled at ~38 Hz (the pea), a breathy edge
function whistle(s, { dur = 0.3, f = 2950, gain = 0.06, at = 0, trill = 38 } = {}) {
  const a = s.osc('sine', f, f * 0.985, dur, { gain, at, attack: 0.008 });
  const b = s.osc('sine', f * 1.012, f * 0.99, dur, { gain: gain * 0.7, at, attack: 0.008 });
  s.trem(a, trill, 0.9); s.trem(b, trill * 1.03, 0.9);
  s.noise(dur, { type: 'bandpass', f0: 3200, q: 3, gain: gain * 0.6, at, attack: 0.01 });
  return at + dur;
}

export function installSfx() {
  // the whistle that opens the sphere and the call
  defineSfx('referee.whistle', (s) => whistle(s, { dur: 0.32 }) + 0.05);
  defineSfx('referee.whistleShort', (s) => whistle(s, { dur: 0.12, gain: 0.05 }) + 0.04);
  // the sphere: a thin glassy hum as it forms, a fading tick when it ends
  defineSfx('referee.sphere', (s) => { s.bell(1568, 0.5, { gain: 0.035, index: 0.6, ratio: 2, at: 0.05 }); s.osc('sine', 392, 392, 0.6, { gain: 0.05, attack: 0.15 }); return 0.65; });
  defineSfx('referee.sphereOff', (s) => { s.osc('sine', 784, 392, 0.2, { gain: 0.04 }); return 0.22; });
  // a stopped shot: the boundary flares - a hard slap and a short whistle
  defineSfx('referee.stop', (s) => { s.noise(0.04, { type: 'bandpass', f0: 1800, q: 1.6, gain: 0.45, attack: 0.0008 }); s.osc('sine', 160, 70, 0.18, { gain: 0.4 }); whistle(s, { dur: 0.14, gain: 0.05, at: 0.03 }); return 0.25; });
  // the book: pages riffled, the slap on the floor, the push-off
  defineSfx('referee.pages', (s) => { for (let i = 0; i < 6; i++) s.noise(0.025, { type: 'bandpass', f0: 3800 - i * 200, q: 2, gain: 0.12, at: i * 0.03 }); return 0.22; });
  defineSfx('referee.bookSlap', (s) => { s.noise(0.035, { type: 'bandpass', f0: 900, q: 1.4, gain: 0.5, attack: 0.0005 }); s.osc('sine', 140, 80, 0.12, { gain: 0.3 }); return 0.15; });
  defineSfx('referee.launch', (s) => { s.sweep(400, 2400, 0.22, { gain: 0.1, q: 1.6 }); s.osc('sine', 110, 60, 0.16, { gain: 0.3 }); return 0.24; });
  // the slam: a deep monochrome boom with a bright crack
  defineSfx('referee.slam', (s) => {
    s.noise(0.04, { type: 'highpass', f0: 2600, gain: 0.5, attack: 0.0005 });
    s.osc('sine', 90, 30, 0.7, { gain: 0.8, attack: 0.003 });
    s.noise(0.6, { type: 'lowpass', f0: 500, f1: 180, gain: 0.2, attack: 0.01 });
    return 0.8;
  });
  // the bench: a wooden knock as it lands, the creak as he drops, the burst off it
  defineSfx('referee.bench', (s) => { s.osc('triangle', 330, 220, 0.08, { gain: 0.2, lp: 1800 }); s.noise(0.03, { type: 'bandpass', f0: 700, q: 3, gain: 0.3 }); s.osc('square', 180, 150, 0.12, { gain: 0.03, lp: 900, at: 0.1 }); return 0.24; });
  defineSfx('referee.burst', (s) => { s.sweep(600, 2000, 0.14, { gain: 0.1, q: 1.4 }); s.noise(0.02, { type: 'bandpass', f0: 1000, q: 2.2, gain: 0.35 }); return 0.16; });
  defineSfx('referee.stun', (s) => { s.noise(0.03, { type: 'lowpass', f0: 900, gain: 0.35, attack: 0.001 }); s.bell(2093, 0.18, { gain: 0.04, index: 0.8, ratio: 2 }); return 0.2; });
  // a step of the 3-Step Shot / a cut: a squeak and a bounce, a little brighter each time
  defineSfx('referee.step', (s) => { s.osc('square', 2600, 3200, 0.06, { gain: 0.03, lp: 4200 }); s.noise(0.02, { type: 'bandpass', f0: 1000, q: 2.2, gain: 0.4, at: 0.02 }); return 0.1; });
  defineSfx('referee.release', (s) => { s.sweep(1400, 3200, 0.08, { gain: 0.08, q: 2.5 }); return 0.1; });
  defineSfx('referee.score', (s) => { whistle(s, { dur: 0.1, gain: 0.05 }); s.osc('square', 220, 220, 0.3, { gain: 0.025, lp: 1400, attack: 0.01, at: 0.14 }); s.osc('square', 277, 277, 0.3, { gain: 0.02, lp: 1400, attack: 0.01, at: 0.14 }); s.noise(0.006, { type: 'highpass', f0: 5000, gain: 0.06, attack: 0.0003, at: 0.12 }); return 0.5; });
  // TECHNICAL: the short whistle and a low buzz on the called move
  defineSfx('referee.call', (s) => { whistle(s, { dur: 0.18, gain: 0.06 }); s.osc('sawtooth', 110, 104, 0.32, { gain: 0.05, lp: 700, at: 0.16 }); return 0.5; });
  defineSfx('referee.zone', (s) => { whistle(s, { dur: 0.2, gain: 0.05 }); s.bell(1046, 0.5, { gain: 0.04, index: 0.7, ratio: 2, at: 0.15 }); return 0.6; });
  defineSfx('referee.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
