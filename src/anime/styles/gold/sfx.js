// GOLD sounds (directive 10 §8, §15 "GOLD: metallic precision; sharp crossover contacts; golden crystalline chimes;
// fast passing sounds; dark rhythmic accents"). All synthesized here (fx/sfx.js helpers): original sounds only. The
// dunk's metallic bells are A08's shared accent (fx/sfx.js, the 'gold' dunk variant) - not repeated here.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // a crossover: a hard dry ball contact on the floor, a tiny metallic tick on top
  defineSfx('gold.cross', (s, o = {}) => {
    const k = o.v ?? 1;
    s.osc('sine', 170, 95, 0.07, { gain: 0.2 * k });
    s.noise(0.018, { type: 'bandpass', f0: 2200, q: 5, gain: 0.32 * k, attack: 0.0005 });
    s.bell(3520, 0.09, { gain: 0.03 * k, at: 0.01, index: 1.2 });
    return 0.14;
  });
  // the spin: a tight whoosh around and a rising gold chime
  defineSfx('gold.spin', (s) => {
    s.sweep(900, 3400, 0.3, { gain: 0.12, q: 2.2, attack: 0.08 });
    s.bell(1568, 0.3, { gain: 0.04, at: 0.12, index: 0.9 });
    s.bell(2349, 0.25, { gain: 0.035, at: 0.2, index: 0.8 });
    return 0.48;
  });
  // a defender's ankles going: a low thump and a metallic crack
  defineSfx('gold.ankle', (s) => {
    s.osc('sine', 110, 55, 0.18, { gain: 0.22 });
    s.noise(0.03, { type: 'highpass', f0: 3500, gain: 0.25, attack: 0.0005 });
    s.osc('square', 1800, 600, 0.05, { gain: 0.04, lp: 5000, at: 0.005 });
    return 0.22;
  });
  // the elbow pass: a sharp knock (the elbow) and a very fast thin whistle leaving
  defineSfx('gold.elbow', (s) => {
    s.noise(0.01, { type: 'bandpass', f0: 1400, q: 3, gain: 0.4, attack: 0.0004 });
    s.sweep(6500, 2200, 0.16, { gain: 0.14, q: 7, at: 0.008 });
    s.osc('sine', 2900, 2500, 0.12, { gain: 0.02, at: 0.01 });
    return 0.2;
  });
  // the return pass: a clipped call (two quick metallic pings) and the snap back
  defineSfx('gold.return', (s) => {
    s.bell(2637, 0.08, { gain: 0.04, index: 1.0 });
    s.bell(3136, 0.08, { gain: 0.04, at: 0.06, index: 1.0 });
    s.noise(0.01, { type: 'bandpass', f0: 1800, q: 3, gain: 0.32, at: 0.1, attack: 0.0004 });
    s.sweep(5200, 1800, 0.14, { gain: 0.11, q: 6, at: 0.11 });
    return 0.3;
  });
  // the Needle's preparation: thin lines converging (a narrow rising band, a low dark swell under it)
  defineSfx('gold.needlePrep', (s) => {
    s.sweep(600, 5200, 0.22, { gain: 0.1, q: 4, attack: 0.18 });
    s.osc('sine', 82, 110, 0.22, { gain: 0.06, attack: 0.15 });
    return 0.26;
  });
  // the Needle's release: a bright crack, a needle-thin whistle, minimal turbulence
  defineSfx('gold.needle', (s) => {
    s.noise(0.008, { type: 'highpass', f0: 7000, gain: 0.5, attack: 0.0003 });
    s.osc('triangle', 4200, 3600, 0.18, { gain: 0.035, at: 0.004 });
    s.sweep(8000, 3500, 0.16, { gain: 0.12, q: 9, at: 0.004 });
    return 0.22;
  });
  // a protected pass caught: a crisp catch and a small crystalline ring
  defineSfx('gold.catchPass', (s) => { s.noise(0.014, { type: 'bandpass', f0: 1900, q: 3, gain: 0.3, attack: 0.0005 }); s.bell(2093, 0.2, { gain: 0.035, index: 0.7 }); return 0.22; });
  // the receiver's boost: a short rising gold shimmer
  defineSfx('gold.boost', (s) => { s.sweep(1200, 4200, 0.18, { gain: 0.07, q: 2 }); s.bell(2637, 0.22, { gain: 0.03, at: 0.08, index: 0.7 }); return 0.32; });
  // Pressure: a dark low push and the slap of the contact
  defineSfx('gold.pressure', (s) => {
    s.osc('sine', 70, 95, 0.22, { gain: 0.12, attack: 0.15 });
    s.noise(0.15, { type: 'lowpass', f0: 500, f1: 1400, gain: 0.08, attack: 0.12 });
    return 0.26;
  });
  defineSfx('gold.strip', (s) => {
    s.noise(0.015, { type: 'bandpass', f0: 1200, q: 2.5, gain: 0.45, attack: 0.0005 });
    s.osc('sine', 200, 120, 0.1, { gain: 0.14 });
    s.bell(3951, 0.1, { gain: 0.03, at: 0.01, index: 1.3 });
    return 0.16;
  });
  // countered: a dull deflected thud, nothing bright
  defineSfx('gold.countered', (s) => { s.osc('sine', 140, 80, 0.12, { gain: 0.12 }); s.noise(0.05, { type: 'lowpass', f0: 700, gain: 0.08 }); return 0.14; });
  // Catch: a fast pull and a gold-white absorption chime
  defineSfx('gold.catch', (s) => {
    s.sweep(3200, 700, 0.12, { gain: 0.1, q: 2.5 });
    s.noise(0.012, { type: 'bandpass', f0: 1800, q: 3, gain: 0.3, at: 0.11, attack: 0.0005 });
    s.bell(1760, 0.3, { gain: 0.045, at: 0.12, index: 0.6 });
    return 0.42;
  });
  // Chain Handles: one dribble beat - the bounce, a metallic click, a dark rhythmic accent every other beat
  defineSfx('gold.beat', (s, o = {}) => {
    s.osc('sine', 150, 90, 0.07, { gain: 0.18 });
    s.noise(0.014, { type: 'bandpass', f0: 2600, q: 5, gain: 0.25, attack: 0.0005 });
    if (o.accent) s.osc('sine', 55, 45, 0.16, { gain: 0.12, at: 0.02 });
    return 0.18;
  });
  // Drive: a slash across (a fast filtered noise sweep), a stunned man's low knock
  defineSfx('gold.slash', (s) => { s.noise(0.09, { type: 'bandpass', f0: 1500, f1: 5200, q: 3, gain: 0.18, attack: 0.004 }); s.osc('square', 900, 300, 0.05, { gain: 0.025, lp: 4000 }); return 0.12; });
  defineSfx('gold.stun', (s) => { s.osc('sine', 120, 60, 0.15, { gain: 0.16 }); s.bell(1318, 0.14, { gain: 0.03, at: 0.02, index: 1.0 }); return 0.2; });
  // Fake Drive: a forward breath, then a hard reverse yank and the plant
  defineSfx('gold.feint', (s) => { s.sweep(500, 1800, 0.18, { gain: 0.08, q: 1.5, attack: 0.1 }); return 0.2; });
  defineSfx('gold.snatch', (s) => {
    s.sweep(4800, 600, 0.18, { gain: 0.16, q: 2.5, attack: 0.004 });
    s.osc('sine', 160, 70, 0.12, { gain: 0.18, at: 0.12 });
    s.noise(0.03, { type: 'lowpass', f0: 900, gain: 0.12, at: 0.12 });
    return 0.3;
  });
  defineSfx('gold.shot', (s) => { s.noise(0.01, { type: 'bandpass', f0: 2400, q: 3, gain: 0.3, attack: 0.0004 }); s.bell(3136, 0.2, { gain: 0.04, at: 0.01, index: 0.8 }); s.sweep(4000, 2200, 0.2, { gain: 0.05, q: 5, at: 0.01 }); return 0.26; });
  // Golden Eye: the glint (a thin high ping), the lunge, the snatch and the absorption
  defineSfx('gold.glint', (s) => { s.bell(4186, 0.18, { gain: 0.04, index: 1.4 }); s.sweep(6000, 9000, 0.08, { gain: 0.04, q: 8 }); return 0.22; });
  defineSfx('gold.snatchPass', (s) => {
    s.sweep(1200, 5200, 0.12, { gain: 0.1, q: 3 });
    s.noise(0.012, { type: 'bandpass', f0: 2000, q: 3, gain: 0.35, at: 0.1, attack: 0.0005 });
    for (const [f, a] of [[2093, 0.11], [2637, 0.15], [3136, 0.19]]) s.bell(f, 0.3, { gain: 0.03, at: a, index: 0.6 });
    return 0.5;
  });
  // I'm Better: the beats (a metallic click on each fall), the gather (pressure), the boom
  defineSfx('gold.ibBeat', (s) => { s.osc('sine', 90, 50, 0.16, { gain: 0.2 }); s.noise(0.02, { type: 'highpass', f0: 4200, gain: 0.25, attack: 0.0005 }); s.bell(2793, 0.12, { gain: 0.03, at: 0.01, index: 1.1 }); return 0.2; });
  defineSfx('gold.gather', (s) => { s.osc('sine', 48, 70, 0.3, { gain: 0.16, attack: 0.25 }); s.sweep(300, 2400, 0.3, { gain: 0.08, q: 1.5, attack: 0.25 }); return 0.34; });
  defineSfx('gold.boom', (s) => {
    s.osc('sine', 62, 30, 0.7, { gain: 0.4 });
    s.noise(0.5, { type: 'lowpass', f0: 1600, f1: 120, gain: 0.25, attack: 0.002 });
    s.noise(0.02, { type: 'highpass', f0: 5000, gain: 0.3, attack: 0.0005 });
    for (const [f, a] of [[1318, 0.04], [1976, 0.08], [2637, 0.13]]) s.bell(f, 0.6, { gain: 0.035, at: a, index: 0.7 });
    return 0.9;
  });
  // ON A DIFFERENT LEVEL: metallic clicks, dark rhythmic percussion, crystalline accents, low pressure, the final hit
  defineSfx('gold.awakenBed', (s, o = {}) => {
    const d = o.dur ?? 2.2;
    s.osc('sine', 41, 52, d, { gain: 0.1, attack: d * 0.6 });
    for (let i = 0; i < 6; i++) { const t = 0.1 + i * 0.28; s.osc('sine', 120, 70, 0.08, { gain: 0.12, at: t }); s.noise(0.012, { type: 'bandpass', f0: 3000, q: 6, gain: 0.2, at: t + 0.14, attack: 0.0005 }); }
    for (const [f, a] of [[1568, 0.9], [2093, 1.2], [2637, 1.5], [3136, 1.75]]) s.bell(f, 0.5, { gain: 0.03, at: a, index: 0.6 });
    return d;
  });
  defineSfx('gold.awakenHit', (s) => {
    s.osc('sine', 55, 28, 0.8, { gain: 0.38 });
    s.noise(0.4, { type: 'lowpass', f0: 2200, f1: 150, gain: 0.22, attack: 0.002 });
    s.bell(1760, 0.7, { gain: 0.05, at: 0.02, index: 0.8 });
    s.bell(2637, 0.6, { gain: 0.04, at: 0.06, index: 0.7 });
    return 0.95;
  });
  // Gold Vision on: two clean chimes and a narrow rising band
  defineSfx('gold.zoneOn', (s) => { s.sweep(700, 3800, 0.35, { gain: 0.08, q: 3, attack: 0.25 }); s.bell(2093, 0.4, { gain: 0.04, at: 0.25, index: 0.7 }); s.bell(3136, 0.35, { gain: 0.035, at: 0.32, index: 0.6 }); return 0.7; });
  // a refusal: a short muted tick
  defineSfx('gold.fizzle', (s) => { s.noise(0.06, { type: 'lowpass', f0: 600, f1: 250, gain: 0.1, attack: 0.01 }); s.osc('sine', 440, 330, 0.06, { gain: 0.025 }); return 0.08; });
}
