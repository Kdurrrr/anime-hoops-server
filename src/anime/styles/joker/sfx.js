// JOKER sounds (request 13 s.13): soft smoke hisses, a card flick, a coin-flip shimmer, a deflating fizzle, a laugh-like
// run of short pitched bursts (original synthesis: a buzzy tone through a vowel-ish band, falling - no recording), a
// squeaky toy for the duck. (q14 s.21 timbre family: THE CLUB ACT - the cackle, paper card riffles and flicks, toy
// squeaks, a slide whistle, a record scratch, a rimshot, a clown horn; the Awakening's own are live.joker.*.) All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

// a laugh-like run: n short buzzy bursts, each a little lower, through a moving band (not a voice: a toy-box cackle)
function cackle(s, { n = 5, f0 = 420, step = 0.9, gap = 0.085, gain = 0.05, at = 0 } = {}) {
  let f = f0;
  for (let i = 0; i < n; i++) {
    const t = at + i * gap;
    s.osc('sawtooth', f * 1.05, f * 0.92, 0.06, { gain, lp: 1800 - i * 120, at: t });
    s.noise(0.04, { type: 'bandpass', f0: 1100 - i * 60, q: 3, gain: gain * 1.6, at: t });
    f *= step;
  }
  return at + n * gap + 0.06;
}

export function installSfx() {
  // the smoke: a soft rising hiss as it contracts, a puff when he goes
  defineSfx('joker.smoke', (s) => { s.noise(0.32, { type: 'bandpass', f0: 700, f1: 1800, q: 1.2, gain: 0.12, attack: 0.08 }); s.osc('sine', 180, 90, 0.25, { gain: 0.12, at: 0.15 }); return 0.4; });
  defineSfx('joker.vanish', (s) => { s.noise(0.18, { type: 'highpass', f0: 2600, gain: 0.05, attack: 0.01 }); s.sweep(2400, 600, 0.16, { gain: 0.05, q: 2 }); return 0.2; });
  // the reveal: the smoke tears, a bright flash
  defineSfx('joker.reveal', (s) => { s.noise(0.06, { type: 'bandpass', f0: 2400, q: 1.5, gain: 0.35, attack: 0.001 }); s.bell(1760, 0.2, { gain: 0.05, index: 0.7, ratio: 2.01 }); return 0.24; });
  // the reformation pulse when it simply runs out
  defineSfx('joker.reform', (s) => { s.sweep(500, 1400, 0.2, { gain: 0.06, q: 2 }); return 0.22; });
  // the Wild Card: a card flick, the coin shimmer, then a catch snap or a deflating fizzle
  defineSfx('joker.flick', (s) => { s.noise(0.02, { type: 'highpass', f0: 3200, gain: 0.3, attack: 0.0005 }); s.bell(1318, 0.35, { gain: 0.04, index: 1.4, ratio: 3.5, at: 0.03 }); s.bell(1975, 0.3, { gain: 0.03, index: 1.2, ratio: 3.5, at: 0.12 }); return 0.4; });
  defineSfx('joker.catch', (s) => { s.noise(0.025, { type: 'bandpass', f0: 1300, q: 2.2, gain: 0.5, attack: 0.0005 }); s.osc('sine', 140, 70, 0.16, { gain: 0.3 }); s.bell(2093, 0.25, { gain: 0.04, index: 0.6, ratio: 2 }); return 0.28; });
  defineSfx('joker.fizzle', (s) => { s.osc('square', 520, 140, 0.35, { gain: 0.035, lp: 1200 }); s.noise(0.3, { type: 'lowpass', f0: 900, f1: 300, gain: 0.06 }); return 0.38; });
  // the laugh breaker: the duck down (a thump), the dash, the cackle
  defineSfx('joker.duck', (s) => { s.osc('sine', 130, 60, 0.12, { gain: 0.35, attack: 0.002 }); s.noise(0.04, { type: 'lowpass', f0: 600, gain: 0.2 }); return 0.14; });
  defineSfx('joker.dash', (s) => { s.sweep(500, 1700, 0.14, { gain: 0.1, q: 1.4, attack: 0.01 }); return 0.16; });
  defineSfx('joker.laugh', (s) => cackle(s, { n: 6, f0: 460, step: 0.93 }));
  defineSfx('joker.stun', (s) => { s.noise(0.03, { type: 'lowpass', f0: 900, gain: 0.35, attack: 0.001 }); s.osc('sine', 150, 70, 0.14, { gain: 0.3 }); return 0.16; });
  // the mirror: a glassy split; its pop
  defineSfx('joker.split', (s) => { s.bell(1568, 0.4, { gain: 0.05, index: 1.6, ratio: 1.5 }); s.bell(1568 * 1.006, 0.4, { gain: 0.04, index: 1.6, ratio: 1.5, at: 0.02 }); return 0.42; });
  defineSfx('joker.pop', (s) => { s.noise(0.05, { type: 'highpass', f0: 2000, gain: 0.3, attack: 0.001 }); s.bell(2349, 0.2, { gain: 0.04, index: 0.8, ratio: 2 }); return cackle(s, { n: 3, f0: 520, step: 0.92, gain: 0.035, at: 0.1 }); });
  // DUCKY: a squeaky toy (two quick pitched squeezes), the throw whoosh, the morph shimmer
  defineSfx('joker.squeak', (s) => { s.osc('square', 1500, 1900, 0.07, { gain: 0.03, lp: 3200 }); s.osc('square', 1900, 1400, 0.08, { gain: 0.03, lp: 3200, at: 0.09 }); return 0.18; });
  defineSfx('joker.throw', (s) => { s.sweep(800, 2200, 0.22, { gain: 0.07, q: 2 }); return 0.24; });
  defineSfx('joker.morph', (s) => { s.sweep(900, 3200, 0.2, { gain: 0.06, q: 3 }); s.bell(2637, 0.3, { gain: 0.04, index: 1, ratio: 2, at: 0.08 }); return 0.4; });
  defineSfx('joker.release', (s) => { s.sweep(1400, 3000, 0.08, { gain: 0.08, q: 2.5 }); s.noise(0.015, { type: 'bandpass', f0: 1600, q: 2, gain: 0.2 }); return 0.1; });
  // a score: the punchline (q14) - the deck riffled up, a rimshot under it, a wobbly carnival chord and a short cackle
  defineSfx('joker.score', (s) => {
    for (let i = 0; i < 12; i++) s.noise(0.006, { type: 'highpass', f0: 3000 + i * 110, gain: 0.06, at: i * 0.011, attack: 0.0004 });
    s.osc('sine', 190, 150, 0.1, { gain: 0.22 }); s.osc('sine', 140, 105, 0.12, { gain: 0.24, at: 0.1 }); s.noise(0.3, { type: 'highpass', f0: 6500, gain: 0.05, at: 0.21 });
    s.osc('sawtooth', 262, 247, 0.45, { gain: 0.035, lp: 1500, attack: 0.02 });
    s.osc('sawtooth', 330, 311, 0.45, { gain: 0.03, lp: 1600, attack: 0.03 });
    return Math.max(0.5, cackle(s, { n: 4, f0: 500, step: 0.92, gain: 0.035, at: 0.15 }));
  });
  // HAHA: the zone's tax tick on someone near
  defineSfx('joker.tax', (s) => { s.bell(880, 0.2, { gain: 0.035, index: 1.4, ratio: 1.41 }); return 0.22; });
  defineSfx('joker.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
