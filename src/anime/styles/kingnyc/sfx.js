// KING OF NYC sounds (request 13 s.12; q14 s.21 timbre family: THE STREET): sneaker squeals on concrete, dry leather
// bounces, a crowd you hear and never see (filtered noise with a tremolo: the "ooh", the roar), and the subway under
// the park (a low saw rumble, rail clacks in pairs). A rising whistle for the floater, a short metallic shimmer for
// the crown. All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // a crossover: a quick leather bounce and a bright snap
  defineSfx('kingnyc.cross', (s) => { s.noise(0.02, { type: 'bandpass', f0: 900, q: 2.4, gain: 0.45, attack: 0.0005 }); s.osc('sine', 160, 90, 0.07, { gain: 0.3 }); s.sweep(2200, 3600, 0.05, { gain: 0.06, q: 3, at: 0.01 }); return 0.09; });
  // a plant: the sneaker squeak
  defineSfx('kingnyc.squeak', (s) => { s.osc('square', 2600, 3300, 0.09, { gain: 0.03, lp: 4200 }); s.osc('square', 3300, 2900, 0.05, { gain: 0.02, lp: 4200, at: 0.08 }); return 0.14; });
  // the stun at the plant: a short dull hit
  defineSfx('kingnyc.stun', (s) => { s.noise(0.03, { type: 'lowpass', f0: 800, gain: 0.35, attack: 0.001 }); s.osc('sine', 140, 70, 0.14, { gain: 0.3 }); s.osc('sawtooth', 44, 38, 0.35, { gain: 0.05, lp: 150, attack: 0.02 }); return 0.36; });
  // the dash: a fast rush
  defineSfx('kingnyc.dash', (s) => { s.sweep(400, 1600, 0.16, { gain: 0.12, q: 1.2, attack: 0.01 }); return 0.18; });
  // the release: a clean whip
  defineSfx('kingnyc.release', (s) => { s.sweep(1400, 3000, 0.08, { gain: 0.08, q: 2.5 }); s.noise(0.015, { type: 'bandpass', f0: 1600, q: 2, gain: 0.2 }); return 0.1; });
  // the Clash: the approach hum and the key beeps
  defineSfx('kingnyc.clash', (s) => { s.sweep(300, 1200, 0.3, { gain: 0.1, q: 1.6, attack: 0.02 }); return 0.32; });
  defineSfx('kingnyc.hit', (s) => { s.bell(1568, 0.25, { gain: 0.07, index: 0.6, ratio: 2 }); s.noise(0.02, { type: 'bandpass', f0: 2400, q: 2, gain: 0.25 }); return 0.28; });
  defineSfx('kingnyc.miss', (s) => { s.osc('square', 260, 140, 0.22, { gain: 0.04, lp: 900 }); return 0.24; });
  // the steal: a firm slap of the ball
  defineSfx('kingnyc.steal', (s) => { s.noise(0.025, { type: 'bandpass', f0: 1300, q: 2.2, gain: 0.55, attack: 0.0005 }); s.osc('sine', 120, 60, 0.18, { gain: 0.35 }); const o = s.noise(0.35, { type: 'bandpass', f0: 700, f1: 560, q: 3, gain: 0.05, attack: 0.04, at: 0.05 }); s.trem(o, 7, 0.4); return 0.42; });
  // the trip: a scuff and a thud
  defineSfx('kingnyc.trip', (s) => { s.osc('square', 2400, 1400, 0.12, { gain: 0.025, lp: 3600 }); s.noise(0.12, { type: 'lowpass', f0: 500, gain: 0.25, at: 0.1 }); s.osc('sine', 90, 50, 0.18, { gain: 0.3, at: 0.1 }); return 0.3; });
  // the floater: a soft rising whistle
  defineSfx('kingnyc.float', (s) => { s.sweep(800, 2600, 0.35, { gain: 0.08, q: 2.2, attack: 0.03 }); return 0.36; });
  // a knockdown next to the floater: a low push
  defineSfx('kingnyc.knock', (s) => { s.osc('sine', 110, 50, 0.25, { gain: 0.45, attack: 0.002 }); s.noise(0.06, { type: 'lowpass', f0: 700, gain: 0.3 }); return 0.28; });
  // the crown: a short metallic shimmer
  defineSfx('kingnyc.crown', (s) => { s.bell(1319, 0.5, { gain: 0.05, index: 1.2, ratio: 3.01 }); s.bell(1976, 0.5, { gain: 0.035, index: 1, ratio: 2.01, at: 0.06 }); s.noise(0.3, { type: 'highpass', f0: 6000, gain: 0.02 }); return 0.6; });
  defineSfx('kingnyc.tick', (s) => { s.bell(988, 0.12, { gain: 0.04, index: 0.4, ratio: 2 }); return 0.13; });
  // the Clutch: a low heartbeat for the standoff, a crack for the ankles
  defineSfx('kingnyc.heart', (s) => { s.osc('sine', 70, 55, 0.12, { gain: 0.35 }); s.osc('sine', 66, 52, 0.1, { gain: 0.25, at: 0.16 }); return 0.28; });
  defineSfx('kingnyc.crack', (s) => { s.noise(0.03, { type: 'highpass', f0: 2600, gain: 0.5, attack: 0.0005 }); s.osc('sine', 100, 40, 0.3, { gain: 0.45 }); const o = s.noise(0.5, { type: 'bandpass', f0: 520, f1: 660, q: 3, gain: 0.07, attack: 0.12, at: 0.05 }); s.trem(o, 6, 0.4); return 0.58; });
  // a score: the park goes off (a roar with a tremolo), a boom-bap hit, the train's clacks under it
  defineSfx('kingnyc.score', (s) => {
    const r = s.noise(0.7, { type: 'bandpass', f0: 1000, q: 0.6, gain: 0.09, attack: 0.05 }); s.trem(r, 8, 0.5);
    s.osc('sine', 110, 44, 0.28, { gain: 0.35 }); s.noise(0.1, { type: 'bandpass', f0: 1900, q: 0.9, gain: 0.1, at: 0.16 });
    for (const t of [0.05, 0.12, 0.3, 0.37]) s.noise(0.012, { type: 'bandpass', f0: 2300, q: 3, gain: 0.08, at: t, attack: 0.0004 });
    s.osc('sawtooth', 42, 36, 0.6, { gain: 0.04, lp: 140, attack: 0.05 });
    return 0.75;
  });
  defineSfx('kingnyc.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
